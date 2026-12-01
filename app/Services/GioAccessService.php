<?php

declare(strict_types=1);

namespace App\Services;

use App\Support\GioAccessContext;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Resolve o perfil de acesso do usuário a partir do site base do GIO:
 * 1. Valida o token Sanctum real emitido pelo GIO (via db_sgo_homo.personal_access_tokens ou /api/eu/acesso).
 * 2. Aplica hierarquia de papéis do GIO (administrador_sistema, auditor_geral, titular_estrutura,
 *    SUBFISCO, setores SUBFIN/SUBPROJ/ASJUR/PROTOCOLO e Empresa Contratada).
 * 3. Em homologação/local com GIO_ACCESS_SIMULATION=true, permite testar os perfis via cabeçalhos de simulação.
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

        // 1. Tenta autenticar via token Sanctum real vindo do site base do GIO
        $token = $request->bearerToken() ?: (string) $request->query('token', '');
        if ($token !== '') {
            $ctx = $this->resolveFromSanctumToken($token, $simulationEnabled);
            if ($ctx !== null) {
                return $ctx;
            }
        }

        // 2. Modo simulação controlado (somente habilitado quando GIO_ACCESS_SIMULATION=true)
        if ($simulationEnabled) {
            return $this->resolveSimulation($request);
        }

        // 3. Sem sessão válida do site base do GIO -> não autenticado (API retorna 401)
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
            authorizedAppSlugs: ['gio', 'empresas'],
            simulationEnabled: false,
        );
    }

    /**
     * Valida o token Sanctum diretamente na tabela personal_access_tokens do GIO (somente leitura)
     * e resolve o papel/grupo/empresa do usuário na base oficial.
     */
    protected function resolveFromSanctumToken(string $plainTextToken, bool $simulationEnabled): ?GioAccessContext
    {
        // 1a. Validação criptográfica direta na tabela personal_access_tokens do PostgreSQL do GIO
        if ($this->gioService->checkDatabaseStatus()['connected']) {
            try {
                $userId = $this->validateSanctumTokenInGioDb($plainTextToken);
                if ($userId !== null) {
                    return $this->buildContextFromGioUserId($userId, $simulationEnabled);
                }
            } catch (Exception $e) {
                Log::warning('Falha ao validar token Sanctum no banco GIO: ' . $e->getMessage());
            }
        }

        // 1b. Fallback via API /eu/acesso do site base do GIO
        return $this->resolveViaGioApiEndpoint($plainTextToken, $simulationEnabled);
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

        if (!$user || (property_exists($user, 'is_active') && !$user->is_active)) {
            return null;
        }

        return (int) $user->id;
    }

    /**
     * Constrói o contexto exato de acesso a partir das tabelas oficiais de RBAC do GIO.
     */
    protected function buildContextFromGioUserId(int $userId, bool $simulationEnabled): GioAccessContext
    {
        $conn = DB::connection('gio');

        // 1. Papel Global (administrador_sistema, auditor_geral, titular_estrutura)
        $globalRole = $conn->table('usuario_papel_global as upg')
            ->join('role as r', 'r.id_role', '=', 'upg.id_role')
            ->where('upg.id_usuario', $userId)
            ->value('r.slug');

        $isTitular = $conn->table('estrutura')
            ->where('id_titular', $userId)
            ->where('ativo', true)
            ->exists();

        if (in_array($globalRole, ['administrador_sistema', 'auditor_geral', 'titular_estrutura'], true) || $isTitular) {
            return new GioAccessContext(
                authenticated: true,
                source: 'sanctum_token',
                profile: GioAccessContext::PROFILE_ADMIN,
                roleLabel: 'Administrador / Gestão GIO',
                actorDisplayName: 'Gestão GIO',
                userId: $userId,
                empresaId: null,
                empresaNome: null,
                empresaCnpj: null,
                allowedSectors: self::ALL_SECTORS,
                authorizedAppSlugs: ['gio', 'giofin', 'convenios', 'empresas'],
                simulationEnabled: $simulationEnabled,
            );
        }

        // 2. Vínculo com Empresa Contratada (empresa.id_usuario)
        $empresa = $conn->table('empresa')
            ->where('id_usuario', $userId)
            ->select('id_empresa', 'nome_empresa', 'cnpj')
            ->first();

        // 3. Vínculos de Grupos e Estruturas internas da SEIOP
        $grupos = $conn->table('grupo_membro as gm')
            ->join('grupo as g', 'g.id_grupo', '=', 'gm.id_grupo')
            ->leftJoin('estrutura as e', 'e.id_estrutura', '=', 'g.id_estrutura')
            ->where('gm.id_usuario', $userId)
            ->select('g.nome as grupo_nome', 'g.visualizacao', 'e.nome as estrutura_nome')
            ->get();

        // Se o usuário pertence a uma empresa e NÃO pertence a grupos internos de fiscalização -> Empresa isolada
        if ($empresa && $grupos->isEmpty()) {
            $nome = trim((string) $empresa->nome_empresa);
            return new GioAccessContext(
                authenticated: true,
                source: 'sanctum_token',
                profile: GioAccessContext::PROFILE_EMPRESA,
                roleLabel: 'Empresa Contratada',
                actorDisplayName: $nome,
                userId: $userId,
                empresaId: (int) $empresa->id_empresa,
                empresaNome: $nome,
                empresaCnpj: GioIntegrationService::formatCnpj($empresa->cnpj),
                allowedSectors: [],
                authorizedAppSlugs: ['gio', 'empresas'],
                simulationEnabled: $simulationEnabled,
            );
        }

        // Mapeamento dos grupos do GIO para os setores do GIO Empresas
        $detectedSectors = [];
        $apps = ['gio', 'empresas'];
        $hasSubfisco = false;

        foreach ($grupos as $g) {
            $gName = mb_strtoupper(trim((string) $g->grupo_nome));
            $eName = mb_strtoupper(trim((string) ($g->estrutura_nome ?? '')));
            $vis = mb_strtolower(trim((string) ($g->visualizacao ?? '')));

            if (in_array($vis, ['giofin', 'ambos'], true)) {
                $apps[] = 'giofin';
            }

            if (
                str_contains($gName, 'SUBFISCO') ||
                str_contains($gName, 'FISCAL') ||
                str_contains($gName, 'SUBEXEC') ||
                $gName === 'SEIOP' ||
                str_contains($gName, 'GABINETE') ||
                $eName === 'COMITE'
            ) {
                $hasSubfisco = true;
            }
            if (str_contains($gName, 'SUBFIN') || str_contains($gName, 'FINAN') || str_contains($gName, 'GIOFIN') || $vis === 'giofin') {
                $detectedSectors[] = 'financas';
            }
            if (str_contains($gName, 'SUBPROJ') || str_contains($gName, 'PROJET') || str_contains($eName, 'SUBPROJ')) {
                $detectedSectors[] = 'projetos';
            }
            if (str_contains($gName, 'ASJUR') || str_contains($gName, 'JURID') || str_contains($gName, 'CONVEN')) {
                $detectedSectors[] = 'juridico';
                $apps[] = 'convenios';
            }
            if (str_contains($gName, 'PROTOCOLO') || str_contains($eName, 'PROTOCOLO')) {
                $detectedSectors[] = 'protocolo';
            }
        }

        $apps = array_values(array_unique($apps));

        if ($hasSubfisco) {
            return new GioAccessContext(
                authenticated: true,
                source: 'sanctum_token',
                profile: GioAccessContext::PROFILE_SUBFISCO,
                roleLabel: 'Atendente SUBFISCO',
                actorDisplayName: 'Atendente SUBFISCO',
                userId: $userId,
                empresaId: null,
                empresaNome: null,
                empresaCnpj: null,
                allowedSectors: self::ALL_SECTORS,
                authorizedAppSlugs: array_values(array_unique([...$apps, 'giofin', 'convenios'])),
                simulationEnabled: $simulationEnabled,
            );
        }

        $detectedSectors = array_values(array_unique($detectedSectors));
        if (!empty($detectedSectors)) {
            $label = count($detectedSectors) === 1
                ? 'Setor ' . strtoupper($detectedSectors[0])
                : 'Atendimento Setorial SEIOP';

            return new GioAccessContext(
                authenticated: true,
                source: 'sanctum_token',
                profile: GioAccessContext::PROFILE_SETOR,
                roleLabel: $label,
                actorDisplayName: $label,
                userId: $userId,
                empresaId: null,
                empresaNome: null,
                empresaCnpj: null,
                allowedSectors: $detectedSectors,
                authorizedAppSlugs: $apps,
                simulationEnabled: $simulationEnabled,
            );
        }

        // Fallback seguro: menor privilégio (se tiver empresa vinculada, restringe à empresa; senão, setor vazio sem vazamento)
        if ($empresa) {
            $nome = trim((string) $empresa->nome_empresa);
            return new GioAccessContext(
                authenticated: true,
                source: 'sanctum_token',
                profile: GioAccessContext::PROFILE_EMPRESA,
                roleLabel: 'Empresa Contratada',
                actorDisplayName: $nome,
                userId: $userId,
                empresaId: (int) $empresa->id_empresa,
                empresaNome: $nome,
                empresaCnpj: GioIntegrationService::formatCnpj($empresa->cnpj),
                allowedSectors: [],
                authorizedAppSlugs: ['gio', 'empresas'],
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
            authorizedAppSlugs: ['gio', 'empresas'],
            simulationEnabled: $simulationEnabled,
        );
    }

    /**
     * Fallback via endpoint GET /api/eu/acesso do site base do GIO caso o banco não esteja acessível.
     */
    protected function resolveViaGioApiEndpoint(string $token, bool $simulationEnabled): ?GioAccessContext
    {
        try {
            $apiUrl = rtrim((string) config('services.gio.api_url', ''), '/');
            if ($apiUrl === '') {
                return null;
            }
            $res = Http::timeout(3)
                ->withoutVerifying()
                ->withToken($token)
                ->acceptJson()
                ->get("{$apiUrl}/eu/acesso");

            if (!$res->successful()) {
                return null;
            }

            $data = $res->json('data', $res->json());
            $papelGlobal = $data['papel_global'] ?? null;
            $apps = array_map(fn ($a) => (string) ($a['slug'] ?? ''), $data['aplicacoes_autorizadas'] ?? []);
            $apps = array_values(array_unique(array_filter([...$apps, 'empresas'])));
            $userId = isset($data['usuario']['id']) ? (int) $data['usuario']['id'] : null;

            if (in_array($papelGlobal, ['administrador_sistema', 'auditor_geral', 'titular_estrutura'], true)) {
                return new GioAccessContext(
                    authenticated: true,
                    source: 'gio_api',
                    profile: GioAccessContext::PROFILE_ADMIN,
                    roleLabel: 'Administrador GIO',
                    actorDisplayName: 'Gestão GIO',
                    userId: $userId,
                    empresaId: null,
                    empresaNome: null,
                    empresaCnpj: null,
                    allowedSectors: self::ALL_SECTORS,
                    authorizedAppSlugs: $apps,
                    simulationEnabled: $simulationEnabled,
                );
            }

            $perfis = $data['perfis_fluxo_demanda'] ?? [];
            if (!empty($perfis['subexec']) || !empty($perfis['gabinete'])) {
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
                    authorizedAppSlugs: $apps,
                    simulationEnabled: $simulationEnabled,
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
            );
        } catch (Exception $e) {
            Log::info('Fallback /eu/acesso indisponível: ' . $e->getMessage());
            return null;
        }
    }

    /**
     * Simulação controlada de perfis de acesso do GIO (somente ambiente local/homologação).
     */
    protected function resolveSimulation(Request $request): GioAccessContext
    {
        $rawProfile = mb_strtolower(trim((string) ($request->header('X-GIO-Sim-Profile') ?: $request->query('sim_profile', 'subfisco'))));
        $simEmpresaId = (int) ($request->header('X-GIO-Sim-Empresa-Id') ?: $request->query('sim_empresa_id', 0));

        if ($rawProfile === 'empresa') {
            $empresaId = $simEmpresaId > 0 ? $simEmpresaId : 75;
            $empresaInfo = $this->lookupEmpresaInfo($empresaId);

            return new GioAccessContext(
                authenticated: true,
                source: 'simulation',
                profile: GioAccessContext::PROFILE_EMPRESA,
                roleLabel: 'Empresa Contratada',
                actorDisplayName: $empresaInfo['nome_empresa'],
                userId: 9000 + $empresaInfo['id_empresa'],
                empresaId: $empresaInfo['id_empresa'],
                empresaNome: $empresaInfo['nome_empresa'],
                empresaCnpj: $empresaInfo['cnpj'],
                allowedSectors: [],
                authorizedAppSlugs: ['gio', 'empresas'],
                simulationEnabled: true,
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
            );
        }

        if ($rawProfile === 'admin') {
            return new GioAccessContext(
                authenticated: true,
                source: 'simulation',
                profile: GioAccessContext::PROFILE_ADMIN,
                roleLabel: 'Administrador GIO',
                actorDisplayName: 'Gestão GIO',
                userId: 1,
                empresaId: null,
                empresaNome: null,
                empresaCnpj: null,
                allowedSectors: self::ALL_SECTORS,
                authorizedAppSlugs: ['gio', 'giofin', 'convenios', 'empresas'],
                simulationEnabled: true,
            );
        }

        // Padrão local: Triagem SUBFISCO
        return new GioAccessContext(
            authenticated: true,
            source: 'simulation',
            profile: GioAccessContext::PROFILE_SUBFISCO,
            roleLabel: 'Atendente SUBFISCO',
            actorDisplayName: 'Atendente SUBFISCO',
            userId: 1,
            empresaId: null,
            empresaNome: null,
            empresaCnpj: null,
            allowedSectors: self::ALL_SECTORS,
            authorizedAppSlugs: ['gio', 'giofin', 'convenios', 'empresas'],
            simulationEnabled: true,
        );
    }

    /**
     * Busca dados oficiais da empresa no banco do GIO (somente leitura), com fallback seguro em testes isolados.
     */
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
        ];

        return $fallbacks[$empresaId] ?? [
            'id_empresa' => $empresaId,
            'nome_empresa' => "Empresa GIO #{$empresaId}",
            'cnpj' => 'Não informado',
        ];
    }
}
