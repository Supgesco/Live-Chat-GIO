<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Conversation;
use Exception;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class GioIntegrationService
{
    protected string $portalUrl;
    protected string $apiUrl;
    protected int $apiTimeout;

    public function __construct()
    {
        $this->portalUrl = rtrim((string) config('services.gio.portal_url', env('GIO_PORTAL_URL', 'https://subtsi.obras.rj.gov.br')), '/');
        $this->apiUrl = rtrim((string) config('services.gio.api_url', env('GIO_API_URL', 'https://subtsi.obras.rj.gov.br/api')), '/');
        $this->apiTimeout = min(3, max(1, (int) env('GIO_API_TIMEOUT', 3)));
    }

    /**
     * Formata CNPJ cru (14 dígitos) para XX.XXX.XXX/XXXX-XX.
     */
    public static function formatCnpj(?string $cnpj): string
    {
        if (!$cnpj) {
            return 'Não informado';
        }
        $digits = preg_replace('/\D+/', '', $cnpj) ?? '';
        if (strlen($digits) === 14) {
            return substr($digits, 0, 2) . '.' .
                substr($digits, 2, 3) . '.' .
                substr($digits, 5, 3) . '/' .
                substr($digits, 8, 4) . '-' .
                substr($digits, 12, 2);
        }
        return trim($cnpj);
    }

    /**
     * Sonda TCP rápida para evitar bloqueio longo fora da rede VPN SEIOP.
     */
    protected function isTcpReachable(string $host, int $port, float $timeoutSeconds = 0.8): bool
    {
        $errno = 0;
        $errstr = '';
        $socket = @fsockopen($host, $port, $errno, $errstr, $timeoutSeconds);
        if (is_resource($socket)) {
            fclose($socket);
            return true;
        }
        return false;
    }

    /**
     * Testa conexão somente leitura ao Banco PostgreSQL do GIO (db_sgo_homo).
     */
    public function checkDatabaseStatus(): array
    {
        $host = (string) config('database.connections.gio.host', '10.11.130.195');
        $port = (int) config('database.connections.gio.port', 5432);
        $database = (string) config('database.connections.gio.database', 'db_sgo_homo');

        if (!$this->isTcpReachable($host, $port, 0.8)) {
            return [
                'driver' => 'pgsql',
                'host' => $host,
                'database' => $database,
                'connected' => false,
                'ping_ms' => null,
                'message' => 'Servidor de banco de dados em stand-by (verifique rede SEIOP).',
            ];
        }

        try {
            $start = microtime(true);
            DB::connection('gio')->select('SELECT 1 as ping');
            $duration = round((microtime(true) - $start) * 1000, 1);

            return [
                'driver' => 'pgsql',
                'host' => $host,
                'database' => $database,
                'connected' => true,
                'ping_ms' => $duration,
                'message' => "Conectado ao PostgreSQL GIO ({$database}) em {$duration}ms",
            ];
        } catch (Exception $e) {
            return [
                'driver' => 'pgsql',
                'host' => $host,
                'database' => $database,
                'connected' => false,
                'ping_ms' => null,
                'message' => 'Falha ao autenticar no PostgreSQL GIO.',
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Testa disponibilidade do portal / API do GIO.
     */
    public function checkApiStatus(): array
    {
        $parsed = parse_url($this->portalUrl);
        $host = $parsed['host'] ?? 'subtsi.obras.rj.gov.br';
        $port = $parsed['port'] ?? (($parsed['scheme'] ?? 'https') === 'https' ? 443 : 80);

        if (!$this->isTcpReachable($host, (int) $port, 0.8)) {
            return [
                'url' => $this->apiUrl,
                'portal_url' => $this->portalUrl,
                'connected' => false,
                'status_code' => null,
                'message' => 'Portal/API do GIO indisponível (' . $this->portalUrl . ').',
            ];
        }

        try {
            $response = Http::timeout($this->apiTimeout)->withoutVerifying()->head($this->portalUrl);
            if ($response->successful() || $response->status() === 302 || $response->status() === 401) {
                return [
                    'url' => $this->apiUrl,
                    'portal_url' => $this->portalUrl,
                    'connected' => true,
                    'status_code' => $response->status(),
                    'message' => 'Portal e API do GIO online.',
                ];
            }

            return [
                'url' => $this->apiUrl,
                'portal_url' => $this->portalUrl,
                'connected' => false,
                'status_code' => $response->status(),
                'message' => 'Portal GIO respondeu status ' . $response->status(),
            ];
        } catch (Exception $e) {
            return [
                'url' => $this->apiUrl,
                'portal_url' => $this->portalUrl,
                'connected' => false,
                'status_code' => null,
                'message' => 'API do GIO indisponível no momento.',
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Estatísticas agregadas somente leitura do banco do GIO.
     */
    public function getOverviewStats(): array
    {
        return Cache::remember('gio_overview_stats', 180, function () {
            $db = $this->checkDatabaseStatus();
            if (!$db['connected']) {
                return [
                    'total_empresas' => 0,
                    'total_projetos' => 0,
                    'total_contratos' => 0,
                    'total_municipios' => 0,
                    'live' => false,
                ];
            }

            try {
                return [
                    'total_empresas' => (int) DB::connection('gio')->table('empresa')->count(),
                    'total_projetos' => (int) DB::connection('gio')->table('projetos_seiop')->count(),
                    'total_contratos' => (int) DB::connection('gio')->table('projeto_contrato')->count(),
                    'total_municipios' => (int) DB::connection('gio')->table('municipio')->count(),
                    'live' => true,
                ];
            } catch (Exception $e) {
                Log::warning('Erro ao ler estatísticas do GIO: ' . $e->getMessage());
                return [
                    'total_empresas' => 0,
                    'total_projetos' => 0,
                    'total_contratos' => 0,
                    'total_municipios' => 0,
                    'live' => false,
                ];
            }
        });
    }

    /**
     * Lista oficial de aplicações do Ecossistema GIO com redirecionamento funcional real.
     */
    public function getEcosystemApps(): array
    {
        $fallback = [
            [
                'slug' => 'gio',
                'sigla' => 'GIO',
                'nome' => 'Gio',
                'descricao' => 'Acompanhamento integrado de obras, projetos e demandas',
                'icone' => '/assets/O-GIO.png',
                'cor_hex' => '#2563eb',
                'url' => $this->portalUrl . '/visao-executiva',
                'atual' => false,
            ],
            [
                'slug' => 'giofin',
                'sigla' => 'GIOFINANÇAS',
                'nome' => 'GioFinanças',
                'descricao' => 'Execução orçamentária, financeira e contratos SIAFE',
                'icone' => '/assets/O-GIOFIN.png',
                'cor_hex' => '#d97706',
                'url' => $this->portalUrl . '/giofinancas',
                'atual' => false,
            ],
            [
                'slug' => 'convenios',
                'sigla' => 'CONVÊNIOS',
                'nome' => 'GioConvênios',
                'descricao' => 'Gestão e monitoramento integrado de convênios municipais e estaduais',
                'icone' => '/assets/O-CONVENIOS.png',
                'cor_hex' => '#059669',
                'url' => $this->portalUrl . '/gioconvenios',
                'atual' => false,
            ],
        ];

        $apps = Cache::remember('gio_ecosystem_apps', 300, function () use ($fallback) {
            $db = $this->checkDatabaseStatus();
            if (!$db['connected']) {
                return $fallback;
            }

            try {
                $rows = DB::connection('gio')
                    ->table('aplicacao')
                    ->where('ativo', 1)
                    ->orderBy('ordem')
                    ->get();

                if ($rows->isEmpty()) {
                    return $fallback;
                }

                $iconMap = [
                    'gio' => '/assets/O-GIO.png',
                    'giofin' => '/assets/O-GIOFIN.png',
                    'convenios' => '/assets/O-CONVENIOS.png',
                ];
                $siglaMap = [
                    'gio' => 'GIO',
                    'giofin' => 'GIOFINANÇAS',
                    'convenios' => 'CONVÊNIOS',
                ];

                return $rows->map(function ($row) use ($iconMap, $siglaMap) {
                    $slug = (string) $row->slug;
                    $route = '/' . ltrim((string) ($row->rota_inicial ?: $row->url_base ?: ''), '/');

                    return [
                        'slug' => $slug,
                        'sigla' => $siglaMap[$slug] ?? strtoupper($slug),
                        'nome' => (string) $row->nome,
                        'descricao' => (string) ($row->descricao ?? ''),
                        'icone' => $iconMap[$slug] ?? '/assets/O-GIO.png',
                        'cor_hex' => (string) ($row->cor_tema ?: '#005a92'),
                        'url' => $this->portalUrl . $route,
                        'atual' => false,
                    ];
                })->values()->all();
            } catch (Exception $e) {
                Log::warning('Erro ao ler aplicacao do GIO: ' . $e->getMessage());
                return $fallback;
            }
        });

        // Inclui a aplicação atual: GIO Empresas
        $apps[] = [
            'slug' => 'empresas',
            'sigla' => 'GIO EMPRESAS',
            'nome' => 'GIO Empresas',
            'descricao' => 'Portal de atendimento online entre empresas contratadas e a SUBFISCO',
            'icone' => '/assets/O-EMPRESAS.svg',
            'cor_hex' => '#005a92',
            'url' => '/',
            'atual' => true,
        ];

        return $apps;
    }

    /**
     * Resumo unificado da integração GIO (DB + API + Estatísticas).
     */
    public function getIntegrationSummary(bool $forceRefresh = false): array
    {
        if ($forceRefresh) {
            Cache::forget('gio_integration_summary');
            Cache::forget('gio_overview_stats');
            Cache::forget('gio_ecosystem_apps');
        }

        return Cache::remember('gio_integration_summary', 60, function () {
            $db = $this->checkDatabaseStatus();
            $api = $this->checkApiStatus();
            $stats = $this->getOverviewStats();

            return [
                'database' => $db,
                'api' => $api,
                'stats' => $stats,
                'portal_url' => $this->portalUrl,
                'is_integrated' => $db['connected'] || $api['connected'],
                'environment' => env('APP_ENV', 'local'),
            ];
        });
    }

    /**
     * Lista paginada e filtrável de TODAS as empresas cadastradas no banco PostgreSQL do GIO (somente leitura).
     */
    public function listCompanies(string $search = '', int $page = 1, int $perPage = 24): array
    {
        $search = trim($search);
        $page = max(1, $page);
        $perPage = min(500, max(6, $perPage));

        $db = $this->checkDatabaseStatus();
        if (!$db['connected']) {
            return [
                'data' => [],
                'total' => 0,
                'page' => $page,
                'per_page' => $perPage,
                'last_page' => 1,
                'connected' => false,
            ];
        }

        try {
            $baseQuery = DB::connection('gio')->table('empresa as e');

            if ($search !== '') {
                $digits = preg_replace('/\D+/', '', $search) ?? '';
                $baseQuery->where(function ($q) use ($search, $digits) {
                    $q->where('e.nome_empresa', 'ilike', "%{$search}%");
                    if ($digits !== '') {
                        $q->orWhere('e.cnpj', 'ilike', "%{$digits}%");
                    } else {
                        $q->orWhere('e.cnpj', 'ilike', "%{$search}%");
                    }
                });
            }

            $total = (int) (clone $baseQuery)->count();

            $rows = $baseQuery
                ->leftJoin('projetos_seiop as p', 'p.id_empresa', '=', 'e.id_empresa')
                ->leftJoin('municipio as m', 'm.id_municipio', '=', 'p.id_municipio')
                ->select([
                    'e.id_empresa',
                    'e.nome_empresa',
                    'e.cnpj',
                    DB::raw('COUNT(DISTINCT p.id_obra) as total_obras'),
                    DB::raw("COUNT(DISTINCT NULLIF(TRIM(COALESCE(p.numero_contrato, '')), '')) as total_contratos"),
                    DB::raw("STRING_AGG(DISTINCT m.cidade, ', ') as municipios"),
                    DB::raw('MAX(p.sei_referencia) as ultimo_sei'),
                    DB::raw('MAX(p.numero_contrato) as ultimo_contrato'),
                ])
                ->groupBy('e.id_empresa', 'e.nome_empresa', 'e.cnpj')
                ->orderByDesc('total_obras')
                ->orderBy('e.nome_empresa')
                ->offset(($page - 1) * $perPage)
                ->limit($perPage)
                ->get();

            // Conta atendimentos locais no chat por empresa do GIO
            $empresaIds = $rows->pluck('id_empresa')->all();
            $chatCountsById = Conversation::whereIn('gio_empresa_id', $empresaIds)
                ->select('gio_empresa_id', DB::raw('COUNT(*) as total'))
                ->groupBy('gio_empresa_id')
                ->pluck('total', 'gio_empresa_id')
                ->all();

            $data = $rows->map(function ($row) use ($chatCountsById) {
                $id = (int) $row->id_empresa;
                $municipiosList = $row->municipios
                    ? array_slice(array_filter(array_map('trim', explode(',', (string) $row->municipios))), 0, 4)
                    : [];

                return [
                    'id_empresa' => $id,
                    'nome_empresa' => trim((string) $row->nome_empresa),
                    'cnpj_raw' => $row->cnpj,
                    'cnpj' => self::formatCnpj($row->cnpj),
                    'total_obras' => (int) $row->total_obras,
                    'total_contratos' => (int) $row->total_contratos,
                    'municipios' => $municipiosList,
                    'ultimo_sei' => $row->ultimo_sei ? trim((string) $row->ultimo_sei) : null,
                    'ultimo_contrato' => $row->ultimo_contrato ? trim((string) $row->ultimo_contrato) : null,
                    'atendimentos_count' => (int) ($chatCountsById[$id] ?? 0),
                ];
            })->values()->all();

            return [
                'data' => $data,
                'total' => $total,
                'page' => $page,
                'per_page' => $perPage,
                'last_page' => max(1, (int) ceil($total / $perPage)),
                'connected' => true,
            ];
        } catch (Exception $e) {
            Log::warning('Erro ao listar empresas do GIO: ' . $e->getMessage());
            return [
                'data' => [],
                'total' => 0,
                'page' => $page,
                'per_page' => $perPage,
                'last_page' => 1,
                'connected' => false,
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Busca rápida de empresas do GIO para o seletor/autocomplete do chat.
     */
    public function searchCompanies(string $term = '', int $limit = 15): array
    {
        $result = $this->listCompanies($term, 1, $limit);
        return $result['data'];
    }

    /**
     * Retorna todas as obras e contratos reais de uma empresa cadastrada no GIO (somente leitura).
     */
    public function getCompanyProjects(int $empresaId): array
    {
        $db = $this->checkDatabaseStatus();
        if (!$db['connected']) {
            return [];
        }

        try {
            $rows = DB::connection('gio')
                ->table('projetos_seiop as p')
                ->leftJoin('municipio as m', 'm.id_municipio', '=', 'p.id_municipio')
                ->leftJoin('fases as f', 'f.id_fase', '=', 'p.id_fases')
                ->where('p.id_empresa', $empresaId)
                ->select([
                    'p.id_obra',
                    'p.nome',
                    'p.objeto',
                    'p.sei_referencia',
                    'p.processo_sei_contratacao',
                    'p.numero_contrato',
                    'p.valor_contrato_estimado',
                    'm.cidade as municipio',
                    'f.fase_processo as fase',
                ])
                ->orderByDesc('p.id_obra')
                ->limit(50)
                ->get();

            return $rows->map(fn ($r) => [
                'id_obra' => (int) $r->id_obra,
                'titulo' => trim((string) ($r->nome ?: $r->objeto ?: "Obra #{$r->id_obra}")),
                'objeto' => trim((string) ($r->objeto ?: $r->nome ?: '')),
                'numero_contrato' => $r->numero_contrato ? trim((string) $r->numero_contrato) : null,
                'processo_sei' => trim((string) ($r->sei_referencia ?: $r->processo_sei_contratacao ?: '')) ?: null,
                'municipio' => $r->municipio ? trim((string) $r->municipio) : null,
                'fase' => $r->fase ? trim((string) $r->fase) : null,
                'valor_estimado' => $r->valor_contrato_estimado !== null ? (float) $r->valor_contrato_estimado : null,
                'portal_obra_url' => $this->portalUrl . '/projetos/' . $r->id_obra,
            ])->values()->all();
        } catch (Exception $e) {
            Log::warning("Erro ao buscar obras da empresa {$empresaId}: " . $e->getMessage());
            return [];
        }
    }

    /**
     * Lista paginada de obras & contratos do GIO com a empresa contratada vinculada (somente leitura).
     * Espelha AcessoProjetoService::aplicarEscopo() do GIO quando $allowedGroupIds !== null.
     *
     * @param list<int>|null $allowedGroupIds
     */
    public function listProjects(
        string $search = '',
        int $page = 1,
        int $perPage = 20,
        ?int $onlyEmpresaId = null,
        ?array $allowedGroupIds = null,
        ?int $gioUserId = null
    ): array {
        $search = trim($search);
        $page = max(1, $page);
        $perPage = min(50, max(5, $perPage));

        $db = $this->checkDatabaseStatus();
        if (!$db['connected']) {
            return [
                'data' => [],
                'total' => 0,
                'page' => $page,
                'per_page' => $perPage,
                'last_page' => 1,
                'connected' => false,
            ];
        }

        try {
            $query = DB::connection('gio')
                ->table('projetos_seiop as p')
                ->join('empresa as e', 'e.id_empresa', '=', 'p.id_empresa')
                ->leftJoin('municipio as m', 'm.id_municipio', '=', 'p.id_municipio')
                ->leftJoin('fases as f', 'f.id_fase', '=', 'p.id_fases');

            if ($onlyEmpresaId !== null) {
                $query->where('p.id_empresa', $onlyEmpresaId);
            }

            if ($allowedGroupIds !== null) {
                $groupIds = empty($allowedGroupIds) ? [-1] : array_map('intval', $allowedGroupIds);
                $query->where(function ($q) use ($groupIds, $gioUserId) {
                    $q->whereIn('p.id_obra', function ($sub) use ($groupIds) {
                        $sub->from('projeto_grupo')
                            ->select('id_obra')
                            ->where('status', 'aceito')
                            ->whereIn('id_grupo', $groupIds);
                    });
                    if ($gioUserId !== null) {
                        $q->orWhereIn('p.id_obra', function ($sub) use ($gioUserId) {
                            $sub->from('projeto_usuario')
                                ->select('id_obra')
                                ->where('id_usuario', $gioUserId);
                        });
                    }
                });
            }

            if ($search !== '') {
                $query->where(function ($q) use ($search) {
                    $q->where('e.nome_empresa', 'ilike', "%{$search}%")
                        ->orWhere('p.objeto', 'ilike', "%{$search}%")
                        ->orWhere('p.nome', 'ilike', "%{$search}%")
                        ->orWhere('p.numero_contrato', 'ilike', "%{$search}%")
                        ->orWhere('p.sei_referencia', 'ilike', "%{$search}%")
                        ->orWhere('m.cidade', 'ilike', "%{$search}%");
                });
            }

            $total = (int) (clone $query)->count();

            $rows = $query
                ->select([
                    'p.id_obra',
                    'p.nome',
                    'p.objeto',
                    'p.sei_referencia',
                    'p.processo_sei_contratacao',
                    'p.numero_contrato',
                    'p.valor_contrato_estimado',
                    'e.id_empresa',
                    'e.nome_empresa',
                    'e.cnpj',
                    'm.cidade as municipio',
                    'f.fase_processo as fase',
                ])
                ->orderByDesc('p.id_obra')
                ->offset(($page - 1) * $perPage)
                ->limit($perPage)
                ->get();

            $data = $rows->map(fn ($r) => [
                'id_obra' => (int) $r->id_obra,
                'titulo' => trim((string) ($r->nome ?: $r->objeto ?: "Obra #{$r->id_obra}")),
                'objeto' => trim((string) ($r->objeto ?: '')),
                'numero_contrato' => $r->numero_contrato ? trim((string) $r->numero_contrato) : null,
                'processo_sei' => trim((string) ($r->sei_referencia ?: $r->processo_sei_contratacao ?: '')) ?: null,
                'municipio' => $r->municipio ? trim((string) $r->municipio) : null,
                'fase' => $r->fase ? trim((string) $r->fase) : null,
                'valor_estimado' => $r->valor_contrato_estimado !== null ? (float) $r->valor_contrato_estimado : null,
                'id_empresa' => (int) $r->id_empresa,
                'nome_empresa' => trim((string) $r->nome_empresa),
                'cnpj' => self::formatCnpj($r->cnpj),
                'portal_obra_url' => $this->portalUrl . '/projetos/' . $r->id_obra,
            ])->values()->all();

            return [
                'data' => $data,
                'total' => $total,
                'page' => $page,
                'per_page' => $perPage,
                'last_page' => max(1, (int) ceil($total / $perPage)),
                'connected' => true,
            ];
        } catch (Exception $e) {
            Log::warning('Erro ao listar projetos do GIO: ' . $e->getMessage());
            return [
                'data' => [],
                'total' => 0,
                'page' => $page,
                'per_page' => $perPage,
                'last_page' => 1,
                'connected' => false,
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Localiza uma empresa cadastrada no GIO a partir dos 14 dígitos do CNPJ (somente leitura).
     *
     * @return array{id_empresa: int, nome_empresa: string, cnpj: string, cnpj_digits: string}|null
     */
    public function findCompanyByCnpj(string $cnpjDigits): ?array
    {
        $digits = preg_replace('/\D+/', '', $cnpjDigits) ?? '';
        if (strlen($digits) !== 14) {
            return null;
        }

        if (!$this->checkDatabaseStatus()['connected']) {
            return null;
        }

        try {
            $row = DB::connection('gio')
                ->table('empresa')
                ->whereRaw("regexp_replace(coalesce(cnpj, ''), '\\D', '', 'g') = ?", [$digits])
                ->select('id_empresa', 'nome_empresa', 'cnpj')
                ->first();

            if (!$row) {
                return null;
            }

            return [
                'id_empresa' => (int) $row->id_empresa,
                'nome_empresa' => trim((string) $row->nome_empresa),
                'cnpj' => self::formatCnpj($row->cnpj),
                'cnpj_digits' => $digits,
            ];
        } catch (Exception $e) {
            Log::warning("Falha ao buscar empresa por CNPJ {$digits} no GIO: " . $e->getMessage());
            return null;
        }
    }

    /**
     * Verifica se uma obra pertence à empresa especificada no banco do GIO.
     */
    public function projectBelongsToCompany(int $obraId, int $empresaId): bool
    {
        if (!$this->checkDatabaseStatus()['connected']) {
            return true;
        }

        try {
            return DB::connection('gio')
                ->table('projetos_seiop')
                ->where('id_obra', $obraId)
                ->where('id_empresa', $empresaId)
                ->exists();
        } catch (Exception $e) {
            Log::warning("Falha ao validar vínculo obra {$obraId} / empresa {$empresaId}: " . $e->getMessage());
            return false;
        }
    }

    /**
     * Mantém busca de contratos compatível para autocompletar por SEI ou número.
     *
     * @param list<int>|null $allowedGroupIds
     */
    public function searchContracts(
        string $term,
        ?int $onlyEmpresaId = null,
        ?array $allowedGroupIds = null,
        ?int $gioUserId = null
    ): array {
        $term = trim($term);
        if ($term === '') {
            return [];
        }

        $projects = $this->listProjects($term, 1, 10, $onlyEmpresaId, $allowedGroupIds, $gioUserId);
        if (!empty($projects['data'])) {
            return array_map(fn ($p) => [
                'id_obra' => $p['id_obra'],
                'id_empresa' => $p['id_empresa'],
                'numero_contrato' => $p['numero_contrato'] ?: "Obra #{$p['id_obra']}",
                'processo_sei' => $p['processo_sei'] ?: 'Não informado',
                'objeto' => $p['objeto'],
                'empresa_padrao' => $p['nome_empresa'],
                'cnpj' => $p['cnpj'],
                'municipio' => $p['municipio'],
                'origem' => 'Banco GIO (db_sgo_homo)',
            ], $projects['data']);
        }

        return [];
    }
}
