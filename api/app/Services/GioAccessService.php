<?php

declare(strict_types=1);

namespace App\Services;

use App\Http\Controllers\CompanyAuthController;
use App\Models\CompanySession;
use App\Support\GioAccessContext;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Resolve o perfil de acesso aplicando o MESMO filtro de restrição do site base do GIO (sgo):
 * 1. Valida o token Sanctum real emitido pelo GIO (db_sgo_homo.personal_access_tokens) e users.is_active = true.
 * 2. Suporta X-Simular-Usuario-Id exclusivamente quando o token real pertence a um administrador_sistema (não-produção).
 * 3. Aplica hierarquia oficial do GIO:
 *    - usuario_papel_global × role (`administrador_sistema` = acesso total irrestrito; `auditor_geral` = somente leitura)
 *    - estrutura.id_titular (com estrutura.ativo = true)
 *    - empresa.id_usuario (isolamento total para empresas cadastradas: apenas contato SUBFISCO e próprios chats)
 *    - grupo_membro × grupo (ativo) × estrutura (ativo) × role (chefe/gestor_equipe/gestor_projetos vs consulta)
 *    - grupo_aplicacao / grupo.visualizacao × aplicacao + membro_bloqueio × recurso
 * 4. Fallback via GET /api/eu/acesso do site base do GIO.
 * 5. Simulação controlada em homologação/local somente quando GIO_ACCESS_SIMULATION=true.
 */
class GioAccessService
{
    public const ALL_SECTORS = ['subfisco', 'financas', 'projetos', 'juridico', 'protocolo'];

    public function __construct(
        protected GioIntegrationService $gioService
    ) {
    }

    public function resolve(Request $request): GioAccessContext
    {
        $simulationEnabled = (bool) config('services.gio.access_simulation', false);

        // 1. Autenticação via sessão própria da empresa (tela de login GIO Empresas — token `gioemp_...`)
        $token = $request->bearerToken() ?: (string) $request->query('token', '');
        if ($token !== '' && str_starts_with($token, CompanyAuthController::TOKEN_PREFIX)) {
            $companyCtx = $this->resolveFromCompanySessionToken($token);
            if ($companyCtx !== null) {
                return $companyCtx;
            }

            // Token `gioemp_` inválido ou expirado: não cai em simulação de admin
            return $this->makeGuestContext();
        }

        // 2. Autenticação real via token Sanctum vindo do site base do GIO
        if ($token !== '') {
            $ctx = $this->resolveFromSanctumToken($token, $request, $simulationEnabled);
            if ($ctx !== null) {
                return $ctx;
            }
        }

        // 3. Simulação controlada (somente habilitada quando GIO_ACCESS_SIMULATION=true)
        if ($simulationEnabled) {
            return $this->resolveSimulation($request);
        }

        // 4. Sem sessão válida -> 401 Unauthorized
        return $this->makeGuestContext();
    }

    protected function makeGuestContext(): GioAccessContext
    {
        return new GioAccessContext(
            authenticated: false,
            source: 'guest',
            profile: GioAccessContext::PROFILE_EMPRESA,
            roleLabel: 'Acesso não autenticado',
            actorDisplayName: 'Visitante',
            userId: null,
            empresaId: null,
            empresaNome: null,
            empresaCnpj: null,
            allowedSectors: [],
            authorizedAppSlugs: ['empresas'],
            simulationEnabled: false,
            isActive: false,
            canWrite: false,
        );
    }

    protected function resolveFromCompanySessionToken(string $plainTextToken): ?GioAccessContext
    {
        try {
            $hash = hash('sha256', $plainTextToken);
            $session = CompanySession::with('account')
                ->where('token_hash', $hash)
                ->first();

            if (!$session || !$session->account || !$session->account->is_active) {
                return null;
            }

            if ($session->expires_at !== null && $session->expires_at->isPast()) {
                $session->delete();
                return null;
            }

            if ($session->last_used_at === null || $session->last_used_at->lt(now()->subMinutes(5))) {
                $session->forceFill(['last_used_at' => now()])->save();
            }

            $account = $session->account;

            return $this->makeEmpresaContext(
                userId: 900000 + (int) $account->id,
                empresaId: (int) $account->gio_empresa_id,
                empresaNome: $account->company_name,
                empresaCnpj: GioIntegrationService::formatCnpj($account->cnpj_digits),
                source: 'company_login',
                simulationEnabled: false,
            );
        } catch (Exception $e) {
            Log::warning('Falha ao validar token de sessão da empresa: ' . $e->getMessage());
            return null;
        }
    }

    protected function resolveFromSanctumToken(
        string $plainTextToken,
        Request $request,
        bool $simulationEnabled
    ): ?GioAccessContext {
        // 1a. Validação criptográfica direta no PostgreSQL do GIO (somente leitura)
        if ($this->gioService->checkDatabaseStatus()['connected']) {
            try {
                $userId = $this->validateSanctumTokenInGioDb($plainTextToken);
                if ($userId !== null) {
                    // Espelha SubstituirUsuarioSimulado do GIO: só administrador_sistema pode usar X-Simular-Usuario-Id fora de produção
                    $effectiveUserId = $this->resolveImpersonatedUserId($userId, $request);
                    return $this->buildContextFromGioUserId($effectiveUserId, $simulationEnabled);
                }
            } catch (Exception $e) {
                Log::warning('Falha ao validar token Sanctum no banco GIO: ' . $e->getMessage());
            }
        }

        // 1b. Fallback via endpoint oficial GET /api/eu/acesso do site base do GIO
        return $this->resolveViaGioApiEndpoint($plainTextToken, $request, $simulationEnabled);
    }

    protected function validateSanctumTokenInGioDb(string $token): ?int
    {
        if (!str_contains($token, '|')) {
            $hash = hash('sha256', $token);
            $record = DB::connection('gio')
                ->table('personal_access_tokens')
                ->where('token', $hash)
                ->first();
        } else {
            [$idPart, $secretPart] = explode('|', $token, 2);
            if (!ctype_digit($idPart) || $secretPart === '') {
                return null;
            }
            $record = DB::connection('gio')
                ->table('personal_access_tokens')
                ->where('id', (int) $idPart)
                ->first();

            if (!$record || !hash_equals((string) $record->token, hash('sha256', $secretPart))) {
                return null;
            }
        }

        if (!$record) {
            return null;
        }

        if (!empty($record->expires_at) && strtotime((string) $record->expires_at) < time()) {
            return null;
        }

        $user = DB::connection('gio')
            ->table('users')
            ->where('id', (int) $record->tokenable_id)
            ->first();

        // Filtro obrigatório de status do GIO: conta precisa estar ativa (is_active = true)
        if (!$user || (property_exists($user, 'is_active') && !$user->is_active)) {
            return null;
        }

        return (int) $user->id;
    }

    /**
     * Espelha SubstituirUsuarioSimulado do GIO: permite `X-Simular-Usuario-Id`
     * apenas fora de produção e somente se o usuário autenticado for `administrador_sistema`.
     */
    protected function resolveImpersonatedUserId(int $realUserId, Request $request): int
    {
        if (app()->isProduction()) {
            return $realUserId;
        }

        $simHeader = $request->header('X-Simular-Usuario-Id');
        if (!$simHeader || !ctype_digit((string) $simHeader)) {
            return $realUserId;
        }

        $targetId = (int) $simHeader;
        if ($targetId === $realUserId) {
            return $realUserId;
        }

        $conn = DB::connection('gio');
        $realGlobalRole = $conn->table('usuario_papel_global as upg')
            ->join('role as r', 'r.id_role', '=', 'upg.id_role')
            ->where('upg.id_usuario', $realUserId)
            ->value('r.slug');

        if ($realGlobalRole !== GioAccessContext::GLOBAL_ADMIN) {
            return $realUserId;
        }

        $targetActive = $conn->table('users')
            ->where('id', $targetId)
            ->where('is_active', true)
            ->exists();

        return $targetActive ? $targetId : $realUserId;
    }

    /**
     * Constrói o contexto exato de acesso replicando GestaoAcessoService + EcossistemaService + AcessoProjetoService do GIO.
     */
    protected function buildContextFromGioUserId(int $userId, bool $simulationEnabled): GioAccessContext
    {
        $conn = DB::connection('gio');

        // 1. Papel Global (usuario_papel_global × role)
        $globalRole = $conn->table('usuario_papel_global as upg')
            ->join('role as r', 'r.id_role', '=', 'upg.id_role')
            ->where('upg.id_usuario', $userId)
            ->value('r.slug');

        $allActiveAppSlugs = $this->getAllActiveAppSlugs();

        // 1a. ADMINISTRADOR DO SISTEMA -> acesso total irrestrito a TODAS as funções do site
        if ($globalRole === GioAccessContext::GLOBAL_ADMIN) {
            return new GioAccessContext(
                authenticated: true,
                source: 'sanctum_token',
                profile: GioAccessContext::PROFILE_ADMIN,
                roleLabel: 'Administrador do Sistema',
                actorDisplayName: 'Administrador GIO',
                userId: $userId,
                empresaId: null,
                empresaNome: null,
                empresaCnpj: null,
                allowedSectors: self::ALL_SECTORS,
                authorizedAppSlugs: $allActiveAppSlugs,
                simulationEnabled: $simulationEnabled,
                isActive: true,
                papelGlobal: GioAccessContext::GLOBAL_ADMIN,
                papelGrupo: null,
                canWrite: true,
                recursosBloqueados: [],
                estruturas: ['Todas as Estruturas'],
                allowedGroupIds: null,
            );
        }

        // 1b. AUDITOR-GERAL -> vê o sistema inteiro em modo SOMENTE LEITURA (regra exata do GIO)
        if ($globalRole === GioAccessContext::GLOBAL_AUDITOR) {
            return new GioAccessContext(
                authenticated: true,
                source: 'sanctum_token',
                profile: GioAccessContext::PROFILE_AUDITOR,
                roleLabel: 'Auditor-Geral (Somente Leitura)',
                actorDisplayName: 'Auditoria Geral GIO',
                userId: $userId,
                empresaId: null,
                empresaNome: null,
                empresaCnpj: null,
                allowedSectors: self::ALL_SECTORS,
                authorizedAppSlugs: $allActiveAppSlugs,
                simulationEnabled: $simulationEnabled,
                isActive: true,
                papelGlobal: GioAccessContext::GLOBAL_AUDITOR,
                papelGrupo: null,
                canWrite: false,
                recursosBloqueados: [],
                estruturas: ['Todas as Estruturas'],
                allowedGroupIds: null,
            );
        }

        // 2. Titularidade de Estrutura ativa (estrutura.id_titular)
        $estruturaTitular = $conn->table('estrutura')
            ->where('id_titular', $userId)
            ->where('ativo', true)
            ->select('id_estrutura', 'nome')
            ->first();

        $ehTitular = $globalRole === GioAccessContext::GLOBAL_TITULAR || $estruturaTitular !== null;

        // 3. Vínculo com Empresa Cadastrada no GIO (empresa.id_usuario)
        $empresa = $conn->table('empresa')
            ->where('id_usuario', $userId)
            ->select('id_empresa', 'nome_empresa', 'cnpj')
            ->first();

        // 4. Grupos ATIVOS e Estruturas ATIVAS do usuário (com papel de grupo em role)
        $vinculos = $conn->table('grupo_membro as gm')
            ->join('grupo as g', 'g.id_grupo', '=', 'gm.id_grupo')
            ->join('estrutura as e', 'e.id_estrutura', '=', 'g.id_estrutura')
            ->leftJoin('role as r', 'r.id_role', '=', 'gm.id_role')
            ->where('gm.id_usuario', $userId)
            ->where('g.ativo', true)
            ->where('e.ativo', true)
            ->select(
                'gm.id as id_grupo_membro',
                'g.id_grupo',
                'g.id_grupo_pai',
                'g.nome as grupo_nome',
                'g.visualizacao',
                'e.id_estrutura',
                'e.nome as estrutura_nome',
                'r.slug as role_slug',
                'r.peso as role_peso',
            )
            ->get();

        // Se a conta está vinculada a uma Empresa e não possui vínculo ativo interno na SEIOP -> Empresa isolada
        if ($empresa && $vinculos->isEmpty() && !$ehTitular) {
            return $this->makeEmpresaContext(
                userId: $userId,
                empresaId: (int) $empresa->id_empresa,
                empresaNome: trim((string) $empresa->nome_empresa),
                empresaCnpj: GioIntegrationService::formatCnpj($empresa->cnpj),
                source: 'sanctum_token',
                simulationEnabled: $simulationEnabled,
            );
        }

        // 5. Bloqueios granulares do membro (membro_bloqueio × recurso) — idêntico a GestaoAcessoService
        $membroIds = $vinculos->pluck('id_grupo_membro')->map(fn ($id) => (int) $id)->all();
        $recursosBloqueados = [];
        if (!$ehTitular && !empty($membroIds)) {
            $recursosBloqueados = $conn->table('membro_bloqueio as mb')
                ->join('recurso as rec', 'rec.id_recurso', '=', 'mb.id_recurso')
                ->whereIn('mb.id_grupo_membro', $membroIds)
                ->pluck('rec.chave')
                ->unique()
                ->values()
                ->all();
        }

        // 6. Papel de grupo efetivo (`chefe` > `gestor_equipe` > `gestor_projetos` > `consulta`)
        // Em GIO, `consulta` é somente leitura (`Role::permiteEditar() === false`)
        $highestRole = $vinculos
            ->filter(fn ($v) => !empty($v->role_slug))
            ->sortByDesc(fn ($v) => (int) ($v->role_peso ?? 0))
            ->first();
        $papelGrupo = $highestRole ? (string) $highestRole->role_slug : null;
        $canWrite = $ehTitular || ($papelGrupo !== null && $papelGrupo !== GioAccessContext::ROLE_CONSULTA);

        // 7. Aplicações autorizadas via pivot `grupo_aplicacao` (fallback `grupo.visualizacao`) menos `membro_bloqueio`
        $authorizedApps = $this->resolveAuthorizedAppSlugs(
            $vinculos->all(),
            $ehTitular,
            $recursosBloqueados
        );

        // 8. Árvore de grupos para escopo de projetos (AcessoProjetoService) e detecção de setor SEIOP
        $allowedGroupIds = $this->resolveAllowedGroupIds(
            $vinculos->pluck('id_grupo')->map(fn ($id) => (int) $id)->all(),
            $estruturaTitular ? (int) $estruturaTitular->id_estrutura : null
        );

        $estruturas = $vinculos->pluck('estrutura_nome')->filter()->map(fn ($n) => trim((string) $n))->unique()->values()->all();
        if ($estruturaTitular) {
            $estruturas = array_values(array_unique([...$estruturas, trim((string) $estruturaTitular->nome)]));
        }

        $detectedSectors = [];
        $hasSubfisco = false;
        $ehComite = false;

        if ($estruturaTitular) {
            $eTit = mb_strtoupper(trim((string) $estruturaTitular->nome));
            if ($eTit === 'SEIOP') {
                $hasSubfisco = true;
            } elseif ($eTit === 'COMITE' || $eTit === 'COMITÊ') {
                $ehComite = true;
                $hasSubfisco = true;
            }
        }

        foreach ($vinculos as $v) {
            $gName = mb_strtoupper(trim((string) $v->grupo_nome));
            $eName = mb_strtoupper(trim((string) $v->estrutura_nome));

            if ($eName === 'COMITE' || $eName === 'COMITÊ') {
                $ehComite = true;
                $hasSubfisco = true;
            }
            if (
                str_contains($gName, 'SUBFISCO') ||
                str_contains($gName, 'FISCAL') ||
                str_contains($gName, 'SUBEXEC') ||
                $gName === 'SEIOP' ||
                str_contains($gName, 'GABINETE') ||
                str_contains($gName, 'SUBTSI') ||
                str_contains($gName, 'SUSSI')
            ) {
                $hasSubfisco = true;
            }
            if (
                str_contains($gName, 'SUBFIN') ||
                str_contains($gName, 'FINAN') ||
                str_contains($gName, 'GIOFIN') ||
                (in_array('giofin', $authorizedApps, true) && !in_array('gio', $authorizedApps, true))
            ) {
                $detectedSectors[] = 'financas';
            }
            if (
                str_contains($gName, 'SUBPROJ') ||
                str_contains($gName, 'PROJET') ||
                str_contains($gName, 'SUPPESO') ||
                str_contains($gName, 'SUPENCO')
            ) {
                $detectedSectors[] = 'projetos';
            }
            if (
                str_contains($gName, 'ASJUR') ||
                str_contains($gName, 'JURID') ||
                str_contains($gName, 'CONVEN') ||
                (in_array('convenios', $authorizedApps, true) && !in_array('gio', $authorizedApps, true))
            ) {
                $detectedSectors[] = 'juridico';
            }
            if (str_contains($gName, 'PROTOCOLO')) {
                $detectedSectors[] = 'protocolo';
            }
        }

        if ($hasSubfisco) {
            if (!in_array('gio', $authorizedApps, true)) {
                array_unshift($authorizedApps, 'gio');
            }
            $roleLabel = $ehTitular
                ? 'Titular da Estrutura · SUBFISCO'
                : ($canWrite ? 'Atendente SUBFISCO' : 'Consulta SUBFISCO (Somente Leitura)');

            return new GioAccessContext(
                authenticated: true,
                source: 'sanctum_token',
                profile: GioAccessContext::PROFILE_SUBFISCO,
                roleLabel: $roleLabel,
                actorDisplayName: $canWrite ? 'Atendente SUBFISCO' : 'Consulta SUBFISCO',
                userId: $userId,
                empresaId: null,
                empresaNome: null,
                empresaCnpj: null,
                allowedSectors: self::ALL_SECTORS,
                authorizedAppSlugs: $authorizedApps,
                simulationEnabled: $simulationEnabled,
                isActive: true,
                papelGlobal: $ehTitular ? GioAccessContext::GLOBAL_TITULAR : null,
                papelGrupo: $papelGrupo,
                canWrite: $canWrite,
                recursosBloqueados: $recursosBloqueados,
                estruturas: $estruturas,
                allowedGroupIds: $ehComite ? null : $allowedGroupIds,
            );
        }

        $detectedSectors = array_values(array_unique($detectedSectors));
        if (!empty($detectedSectors)) {
            $baseLabel = count($detectedSectors) === 1
                ? 'Setor ' . strtoupper($detectedSectors[0])
                : 'Atendimento Setorial SEIOP';

            return new GioAccessContext(
                authenticated: true,
                source: 'sanctum_token',
                profile: GioAccessContext::PROFILE_SETOR,
                roleLabel: $canWrite ? $baseLabel : "{$baseLabel} (Somente Leitura)",
                actorDisplayName: $canWrite ? "Atendente ({$baseLabel})" : "Consulta ({$baseLabel})",
                userId: $userId,
                empresaId: null,
                empresaNome: null,
                empresaCnpj: null,
                allowedSectors: $detectedSectors,
                authorizedAppSlugs: $authorizedApps,
                simulationEnabled: $simulationEnabled,
                isActive: true,
                papelGlobal: $ehTitular ? GioAccessContext::GLOBAL_TITULAR : null,
                papelGrupo: $papelGrupo,
                canWrite: $canWrite,
                recursosBloqueados: $recursosBloqueados,
                estruturas: $estruturas,
                allowedGroupIds: $allowedGroupIds,
            );
        }

        // Fallback seguro de menor privilégio: se houver vínculo de empresa, restringe à empresa; senão, setor vazio sem vazamento
        if ($empresa) {
            return $this->makeEmpresaContext(
                userId: $userId,
                empresaId: (int) $empresa->id_empresa,
                empresaNome: trim((string) $empresa->nome_empresa),
                empresaCnpj: GioIntegrationService::formatCnpj($empresa->cnpj),
                source: 'sanctum_token',
                simulationEnabled: $simulationEnabled,
            );
        }

        return new GioAccessContext(
            authenticated: true,
            source: 'sanctum_token',
            profile: GioAccessContext::PROFILE_SETOR,
            roleLabel: 'Consulta Restrita GIO',
            actorDisplayName: 'Usuário GIO',
            userId: $userId,
            empresaId: null,
            empresaNome: null,
            empresaCnpj: null,
            allowedSectors: [],
            authorizedAppSlugs: $authorizedApps,
            simulationEnabled: $simulationEnabled,
            isActive: true,
            papelGlobal: null,
            papelGrupo: $papelGrupo,
            canWrite: false,
            recursosBloqueados: $recursosBloqueados,
            estruturas: $estruturas,
            allowedGroupIds: $allowedGroupIds,
        );
    }

    /**
     * Espelha EcossistemaService::aplicacoesAutorizadas() do GIO:
     * lê o pivot `grupo_aplicacao`, usa `grupo.visualizacao` apenas quando não há pivot,
     * e remove apps cujo `recurso_chave_raiz` esteja em `membro_bloqueio`.
     *
     * @param list<object> $vinculos
     * @param list<string> $recursosBloqueados
     * @return list<string>
     */
    protected function resolveAuthorizedAppSlugs(array $vinculos, bool $ehTitular, array $recursosBloqueados): array
    {
        $conn = DB::connection('gio');
        $appsTable = $conn->table('aplicacao')
            ->where('ativo', true)
            ->orderBy('ordem')
            ->get(['id_aplicacao', 'slug', 'recurso_chave_raiz']);

        $slugById = $appsTable->pluck('slug', 'id_aplicacao')->all();
        $raizBySlug = $appsTable->pluck('recurso_chave_raiz', 'slug')->all();

        $grupoIds = array_values(array_unique(array_map(fn ($v) => (int) $v->id_grupo, $vinculos)));
        $pivotMap = [];
        if (!empty($grupoIds)) {
            $pivotRows = $conn->table('grupo_aplicacao')
                ->whereIn('id_grupo', $grupoIds)
                ->get(['id_grupo', 'id_aplicacao']);
            foreach ($pivotRows as $row) {
                $slug = $slugById[$row->id_aplicacao] ?? null;
                if ($slug !== null) {
                    $pivotMap[(int) $row->id_grupo][] = (string) $slug;
                }
            }
        }

        $allowed = [];
        foreach ($vinculos as $v) {
            $gid = (int) $v->id_grupo;
            if (!empty($pivotMap[$gid])) {
                $allowed = array_merge($allowed, $pivotMap[$gid]);
            } else {
                $vis = mb_strtolower(trim((string) ($v->visualizacao ?? 'ambos')));
                $fallbackSlugs = match ($vis) {
                    'gio' => ['gio'],
                    'giofin' => ['giofin'],
                    'outras' => [],
                    default => ['gio', 'giofin'],
                };
                $allowed = array_merge($allowed, $fallbackSlugs);
            }
        }

        if ($ehTitular) {
            $allowed[] = 'gio';
        }

        $allowed = array_values(array_unique($allowed));

        // Remove módulos bloqueados por `membro_bloqueio` (ex.: modulo_giofin, modulo_convenios)
        if (!$ehTitular && !empty($recursosBloqueados)) {
            $allowed = array_values(array_filter($allowed, function (string $slug) use ($raizBySlug, $recursosBloqueados): bool {
                $raiz = $raizBySlug[$slug] ?? null;
                if (is_string($raiz) && str_starts_with($raiz, 'modulo_') && in_array($raiz, $recursosBloqueados, true)) {
                    return false;
                }
                if ($slug === 'giofin' && in_array('modulo_giofin', $recursosBloqueados, true)) {
                    return false;
                }
                return true;
            }));
        }

        if (!in_array('empresas', $allowed, true)) {
            $allowed[] = 'empresas';
        }

        return $allowed;
    }

    /**
     * Espelha AcessoProjetoService::gruposCobertosPorVinculo() + gruposDaEstruturaTitular():
     * inclui os grupos ativos do usuário e seus descendentes via id_grupo_pai.
     *
     * @param list<int> $directGroupIds
     * @return list<int>
     */
    protected function resolveAllowedGroupIds(array $directGroupIds, ?int $titularEstruturaId): array
    {
        $allGroups = DB::connection('gio')
            ->table('grupo')
            ->where('ativo', true)
            ->get(['id_grupo', 'id_grupo_pai', 'id_estrutura']);

        $childrenByParent = [];
        $result = [];

        foreach ($allGroups as $g) {
            $gid = (int) $g->id_grupo;
            $parent = $g->id_grupo_pai !== null ? (int) $g->id_grupo_pai : null;
            if ($parent !== null) {
                $childrenByParent[$parent][] = $gid;
            }
            if ($titularEstruturaId !== null && (int) $g->id_estrutura === $titularEstruturaId) {
                $result[$gid] = true;
            }
        }

        $queue = $directGroupIds;
        while (!empty($queue)) {
            $current = array_shift($queue);
            if (isset($result[$current])) {
                continue;
            }
            $result[$current] = true;
            foreach ($childrenByParent[$current] ?? [] as $childId) {
                if (!isset($result[$childId])) {
                    $queue[] = $childId;
                }
            }
        }

        return array_keys($result);
    }

    /**
     * @return list<string>
     */
    protected function getAllActiveAppSlugs(): array
    {
        try {
            $slugs = DB::connection('gio')
                ->table('aplicacao')
                ->where('ativo', true)
                ->orderBy('ordem')
                ->pluck('slug')
                ->map(fn ($s) => (string) $s)
                ->all();
            return array_values(array_unique([...$slugs, 'empresas']));
        } catch (Exception) {
            return ['gio', 'giofin', 'convenios', 'empresas'];
        }
    }

    /**
     * Fallback via endpoint GET /api/eu/acesso do site base do GIO caso o PostgreSQL esteja inacessível.
     */
    protected function resolveViaGioApiEndpoint(
        string $token,
        Request $request,
        bool $simulationEnabled
    ): ?GioAccessContext {
        try {
            $apiUrl = rtrim((string) config('services.gio.api_url', ''), '/');
            if ($apiUrl === '') {
                return null;
            }

            $http = Http::timeout(3)
                ->withoutVerifying()
                ->withToken($token)
                ->acceptJson();

            $simHeader = $request->header('X-Simular-Usuario-Id');
            if ($simHeader && ctype_digit((string) $simHeader) && !app()->isProduction()) {
                $http = $http->withHeaders(['X-Simular-Usuario-Id' => (string) $simHeader]);
            }

            $res = $http->get("{$apiUrl}/eu/acesso");
            if (!$res->successful()) {
                return null;
            }

            $data = $res->json('data', $res->json());
            $papelGlobal = $data['papel_global'] ?? null;
            $bloqueados = array_values(array_map('strval', $data['recursos_bloqueados'] ?? []));
            $estruturas = array_values(array_filter(array_map(
                fn ($e) => (string) ($e['nome'] ?? ''),
                $data['estruturas_disponiveis'] ?? []
            )));
            $apps = array_map(fn ($a) => (string) ($a['slug'] ?? ''), $data['aplicacoes_autorizadas'] ?? []);
            $apps = array_values(array_unique(array_filter([...$apps, 'empresas'])));
            $userId = isset($data['usuario']['id']) ? (int) $data['usuario']['id'] : null;

            if ($papelGlobal === GioAccessContext::GLOBAL_ADMIN) {
                $adminApps = array_values(array_unique(['gio', ...$apps, 'empresas']));
                return new GioAccessContext(
                    authenticated: true,
                    source: 'gio_api',
                    profile: GioAccessContext::PROFILE_ADMIN,
                    roleLabel: 'Administrador do Sistema',
                    actorDisplayName: 'Administrador GIO',
                    userId: $userId,
                    empresaId: null,
                    empresaNome: null,
                    empresaCnpj: null,
                    allowedSectors: self::ALL_SECTORS,
                    authorizedAppSlugs: $adminApps,
                    simulationEnabled: $simulationEnabled,
                    isActive: true,
                    papelGlobal: GioAccessContext::GLOBAL_ADMIN,
                    papelGrupo: null,
                    canWrite: true,
                    recursosBloqueados: [],
                    estruturas: $estruturas ?: ['Todas as Estruturas'],
                    allowedGroupIds: null,
                );
            }

            if ($papelGlobal === GioAccessContext::GLOBAL_AUDITOR) {
                return new GioAccessContext(
                    authenticated: true,
                    source: 'gio_api',
                    profile: GioAccessContext::PROFILE_AUDITOR,
                    roleLabel: 'Auditor-Geral (Somente Leitura)',
                    actorDisplayName: 'Auditoria Geral GIO',
                    userId: $userId,
                    empresaId: null,
                    empresaNome: null,
                    empresaCnpj: null,
                    allowedSectors: self::ALL_SECTORS,
                    authorizedAppSlugs: $apps,
                    simulationEnabled: $simulationEnabled,
                    isActive: true,
                    papelGlobal: GioAccessContext::GLOBAL_AUDITOR,
                    papelGrupo: null,
                    canWrite: false,
                    recursosBloqueados: [],
                    estruturas: $estruturas ?: ['Todas as Estruturas'],
                    allowedGroupIds: null,
                );
            }

            $perfis = $data['perfis_fluxo_demanda'] ?? [];
            if (!empty($perfis['subexec']) || !empty($perfis['gabinete']) || !empty($data['eh_estrutura_comite'])) {
                $subfiscoApps = array_values(array_unique(['gio', ...$apps, 'empresas']));
                return new GioAccessContext(
                    authenticated: true,
                    source: 'gio_api',
                    profile: GioAccessContext::PROFILE_SUBFISCO,
                    roleLabel: 'Atendente SUBFISCO',
                    actorDisplayName: 'Atendente SUBFISCO',
                    userId: $userId,
                    empresaId: null,
                    empresaNome: null,
                    empresaCnpj: null,
                    allowedSectors: self::ALL_SECTORS,
                    authorizedAppSlugs: $subfiscoApps,
                    simulationEnabled: $simulationEnabled,
                    isActive: true,
                    papelGlobal: $papelGlobal,
                    papelGrupo: null,
                    canWrite: true,
                    recursosBloqueados: $bloqueados,
                    estruturas: $estruturas,
                );
            }

            $sectors = [];
            if (!empty($data['eh_giofin'])) {
                $sectors[] = 'financas';
            }
            if (!empty($perfis['subproj'])) {
                $sectors[] = 'projetos';
            }
            if (!empty($perfis['protocolo'])) {
                $sectors[] = 'protocolo';
            }
            if (!empty($data['eh_convenios'])) {
                $sectors[] = 'juridico';
            }

            return new GioAccessContext(
                authenticated: true,
                source: 'gio_api',
                profile: GioAccessContext::PROFILE_SETOR,
                roleLabel: !empty($sectors) ? 'Setor ' . strtoupper($sectors[0]) : 'Usuário GIO',
                actorDisplayName: !empty($sectors) ? 'Atendente (' . strtoupper($sectors[0]) . ')' : 'Usuário GIO',
                userId: $userId,
                empresaId: null,
                empresaNome: null,
                empresaCnpj: null,
                allowedSectors: $sectors,
                authorizedAppSlugs: $apps,
                simulationEnabled: $simulationEnabled,
                isActive: true,
                papelGlobal: $papelGlobal,
                papelGrupo: null,
                canWrite: !empty($sectors),
                recursosBloqueados: $bloqueados,
                estruturas: $estruturas,
            );
        } catch (Exception $e) {
            Log::info('Fallback /eu/acesso indisponível: ' . $e->getMessage());
            return null;
        }
    }

    /**
     * Simulação controlada dos perfis oficiais do GIO (somente local/homologação).
     */
    protected function resolveSimulation(Request $request): GioAccessContext
    {
        $rawProfile = mb_strtolower(trim((string) ($request->header('X-GIO-Sim-Profile') ?: $request->query('sim_profile', 'admin'))));
        $simEmpresaId = (int) ($request->header('X-GIO-Sim-Empresa-Id') ?: $request->query('sim_empresa_id', 0));

        if ($rawProfile === 'empresa') {
            $empresaId = $simEmpresaId > 0 ? $simEmpresaId : 75;
            $empresaInfo = $this->lookupEmpresaInfo($empresaId);

            return $this->makeEmpresaContext(
                userId: 9000 + $empresaInfo['id_empresa'],
                empresaId: $empresaInfo['id_empresa'],
                empresaNome: $empresaInfo['nome_empresa'],
                empresaCnpj: $empresaInfo['cnpj'],
                source: 'simulation',
                simulationEnabled: true,
            );
        }

        if ($rawProfile === 'auditor') {
            return new GioAccessContext(
                authenticated: true,
                source: 'simulation',
                profile: GioAccessContext::PROFILE_AUDITOR,
                roleLabel: 'Auditor-Geral (Somente Leitura)',
                actorDisplayName: 'Auditoria Geral GIO',
                userId: 3,
                empresaId: null,
                empresaNome: null,
                empresaCnpj: null,
                allowedSectors: self::ALL_SECTORS,
                authorizedAppSlugs: ['gio', 'giofin', 'convenios', 'empresas'],
                simulationEnabled: true,
                isActive: true,
                papelGlobal: GioAccessContext::GLOBAL_AUDITOR,
                papelGrupo: null,
                canWrite: false,
                recursosBloqueados: [],
                estruturas: ['Todas as Estruturas'],
                allowedGroupIds: null,
            );
        }

        if ($rawProfile === 'consulta') {
            return new GioAccessContext(
                authenticated: true,
                source: 'simulation',
                profile: GioAccessContext::PROFILE_SUBFISCO,
                roleLabel: 'Consulta SUBFISCO (Somente Leitura)',
                actorDisplayName: 'Consulta SUBFISCO',
                userId: 4,
                empresaId: null,
                empresaNome: null,
                empresaCnpj: null,
                allowedSectors: self::ALL_SECTORS,
                authorizedAppSlugs: ['gio', 'empresas'],
                simulationEnabled: true,
                isActive: true,
                papelGlobal: null,
                papelGrupo: GioAccessContext::ROLE_CONSULTA,
                canWrite: false,
                recursosBloqueados: ['modulo_giofin', 'modulo_convenios'],
                estruturas: ['SEIOP'],
                allowedGroupIds: null,
            );
        }

        if (in_array($rawProfile, ['financas', 'projetos', 'juridico', 'protocolo'], true)) {
            $labels = [
                'financas' => 'Setor de Finanças (SUBFIN)',
                'projetos' => 'Projetos e Prazos (SUBPROJ)',
                'juridico' => 'Assessoria Jurídica (ASJUR)',
                'protocolo' => 'Protocolo e Cadastro',
            ];
            $appSlugs = match ($rawProfile) {
                'financas' => ['gio', 'giofin', 'empresas'],
                'juridico' => ['gio', 'convenios', 'empresas'],
                default => ['gio', 'empresas'],
            };
            $blocked = match ($rawProfile) {
                'financas' => ['modulo_convenios'],
                'juridico' => ['modulo_giofin'],
                default => ['modulo_giofin', 'modulo_convenios'],
            };

            return new GioAccessContext(
                authenticated: true,
                source: 'simulation',
                profile: GioAccessContext::PROFILE_SETOR,
                roleLabel: $labels[$rawProfile],
                actorDisplayName: 'Atendente (' . strtoupper($rawProfile) . ')',
                userId: 2,
                empresaId: null,
                empresaNome: null,
                empresaCnpj: null,
                allowedSectors: [$rawProfile],
                authorizedAppSlugs: $appSlugs,
                simulationEnabled: true,
                isActive: true,
                papelGlobal: null,
                papelGrupo: 'gestor_projetos',
                canWrite: true,
                recursosBloqueados: $blocked,
                estruturas: ['SEIOP'],
                allowedGroupIds: null,
            );
        }

        if ($rawProfile === 'subfisco') {
            return new GioAccessContext(
                authenticated: true,
                source: 'simulation',
                profile: GioAccessContext::PROFILE_SUBFISCO,
                roleLabel: 'Atendente SUBFISCO',
                actorDisplayName: 'Atendente SUBFISCO',
                userId: 5,
                empresaId: null,
                empresaNome: null,
                empresaCnpj: null,
                allowedSectors: self::ALL_SECTORS,
                authorizedAppSlugs: ['gio', 'giofin', 'convenios', 'empresas'],
                simulationEnabled: true,
                isActive: true,
                papelGlobal: null,
                papelGrupo: 'chefe',
                canWrite: true,
                recursosBloqueados: [],
                estruturas: ['SEIOP'],
                allowedGroupIds: null,
            );
        }

        // Padrão homologação: Administrador do Sistema (mostra todas as funções do site)
        return new GioAccessContext(
            authenticated: true,
            source: 'simulation',
            profile: GioAccessContext::PROFILE_ADMIN,
            roleLabel: 'Administrador do Sistema',
            actorDisplayName: 'Administrador GIO',
            userId: 1,
            empresaId: null,
            empresaNome: null,
            empresaCnpj: null,
            allowedSectors: self::ALL_SECTORS,
            authorizedAppSlugs: ['gio', 'giofin', 'convenios', 'empresas'],
            simulationEnabled: true,
            isActive: true,
            papelGlobal: GioAccessContext::GLOBAL_ADMIN,
            papelGrupo: null,
            canWrite: true,
            recursosBloqueados: [],
            estruturas: ['Todas as Estruturas'],
            allowedGroupIds: null,
        );
    }

    protected function makeEmpresaContext(
        int $userId,
        int $empresaId,
        string $empresaNome,
        string $empresaCnpj,
        string $source,
        bool $simulationEnabled
    ): GioAccessContext {
        return new GioAccessContext(
            authenticated: true,
            source: $source,
            profile: GioAccessContext::PROFILE_EMPRESA,
            roleLabel: 'Empresa Cadastrada',
            actorDisplayName: $empresaNome,
            userId: $userId,
            empresaId: $empresaId,
            empresaNome: $empresaNome,
            empresaCnpj: $empresaCnpj,
            allowedSectors: [],
            authorizedAppSlugs: ['empresas'],
            simulationEnabled: $simulationEnabled,
            isActive: true,
            papelGlobal: null,
            papelGrupo: null,
            canWrite: true,
            recursosBloqueados: ['modulo_giofin', 'modulo_convenios'],
            estruturas: ['Empresa Contratada'],
            allowedGroupIds: [],
        );
    }

    protected function lookupEmpresaInfo(int $empresaId): array
    {
        if ($this->gioService->checkDatabaseStatus()['connected']) {
            try {
                $row = DB::connection('gio')
                    ->table('empresa')
                    ->where('id_empresa', $empresaId)
                    ->select('id_empresa', 'nome_empresa', 'cnpj')
                    ->first();

                if ($row) {
                    return [
                        'id_empresa' => (int) $row->id_empresa,
                        'nome_empresa' => trim((string) $row->nome_empresa),
                        'cnpj' => GioIntegrationService::formatCnpj($row->cnpj),
                    ];
                }
            } catch (Exception $e) {
                Log::info("Lookup empresa {$empresaId} fallback: " . $e->getMessage());
            }
        }

        $fallbacks = [
            75 => [
                'id_empresa' => 75,
                'nome_empresa' => 'MARENGE ENGENHARIA CONSTRUCOES E SERVICOS LTDA',
                'cnpj' => '19.304.206/0001-33',
            ],
            52 => [
                'id_empresa' => 52,
                'nome_empresa' => 'ENEX CONSTRUÇÕES LTDA',
                'cnpj' => '03.647.469/0001-05',
            ],
            33 => [
                'id_empresa' => 33,
                'nome_empresa' => 'CONSTRUTORA AXIAL LTDA',
                'cnpj' => '00.000.000/0001-33',
            ],
        ];

        return $fallbacks[$empresaId] ?? [
            'id_empresa' => $empresaId,
            'nome_empresa' => "Empresa GIO #{$empresaId}",
            'cnpj' => 'Não informado',
        ];
    }
}
