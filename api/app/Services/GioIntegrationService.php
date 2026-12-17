<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Conversation;
use App\Support\GioAccessContext;
use Exception;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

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
     * Lista paginada e filtrável por tópico de TODAS as empresas cadastradas no banco PostgreSQL do GIO (somente leitura).
     *
     * @param array{
     *   municipio?: string,
     *   fase?: string,
     *   com_obras?: string,
     *   com_contratos?: string,
     *   com_chat?: string,
     *   ordenar?: string
     * } $filters
     */
    public function listCompanies(
        string $search = '',
        int $page = 1,
        int $perPage = 24,
        array $filters = [],
        ?GioAccessContext $ctx = null
    ): array {
        $search = trim($search);
        $page = max(1, $page);
        $perPage = min(500, max(6, $perPage));

        $municipioFilter = trim((string) ($filters['municipio'] ?? ''));
        $faseFilter = trim((string) ($filters['fase'] ?? ''));
        $comObras = trim((string) ($filters['com_obras'] ?? 'todos'));
        $comContratos = trim((string) ($filters['com_contratos'] ?? 'todos'));
        $comChat = trim((string) ($filters['com_chat'] ?? 'todos'));
        $setorChat = mb_strtolower(trim((string) ($filters['setor_chat'] ?? 'todos')));
        $conclusaoChat = mb_strtolower(trim((string) ($filters['conclusao_chat'] ?? 'todos')));
        $ordenar = trim((string) ($filters['ordenar'] ?? 'nome_asc'));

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
            // Contadores locais de atendimentos por empresa (respeitando escopo do perfil autenticado)
            $chatRows = Conversation::query()
                ->whereNotNull('gio_empresa_id')
                ->get(['id', 'gio_empresa_id', 'status', 'current_sector', 'conclusion_status', 'forwarding_history', 'updated_at']);

            if ($ctx !== null && !$ctx->canViewAllConversations()) {
                $chatRows = $chatRows
                    ->filter(fn (Conversation $c) => $ctx->canViewConversation($c))
                    ->values();
            }

            $chatMetaById = [];
            foreach ($chatRows as $cr) {
                $cid = (int) $cr->gio_empresa_id;
                if (!isset($chatMetaById[$cid])) {
                    $chatMetaById[$cid] = [
                        'total' => 0,
                        'ativos' => 0,
                        'concluidos' => 0,
                        'last_chat_at' => null,
                        'setores' => [],
                        'conclusoes' => [],
                    ];
                }
                $chatMetaById[$cid]['total']++;
                $isClosed = $cr->status === 'concluido';
                if ($isClosed) {
                    $chatMetaById[$cid]['concluidos']++;
                    $cKey = mb_strtolower(trim((string) ($cr->conclusion_status ?: 'concluido_sucesso')));
                    $chatMetaById[$cid]['conclusoes'][$cKey] = true;
                } else {
                    $chatMetaById[$cid]['ativos']++;
                }
                $sKey = mb_strtolower(trim((string) ($cr->current_sector ?: 'subfisco')));
                $chatMetaById[$cid]['setores'][$sKey] = true;
                $ts = $cr->updated_at ? (string) $cr->updated_at : null;
                if ($ts !== null && ($chatMetaById[$cid]['last_chat_at'] === null || $ts > $chatMetaById[$cid]['last_chat_at'])) {
                    $chatMetaById[$cid]['last_chat_at'] = $ts;
                }
            }

            $rows = DB::connection('gio')
                ->table('empresa as e')
                ->leftJoin('projetos_seiop as p', 'p.id_empresa', '=', 'e.id_empresa')
                ->leftJoin('municipio as m', 'm.id_municipio', '=', 'p.id_municipio')
                ->leftJoin('fases as f', 'f.id_fase', '=', 'p.id_fases')
                ->select([
                    'e.id_empresa',
                    'e.nome_empresa',
                    'e.cnpj',
                    DB::raw('COUNT(DISTINCT p.id_obra) as total_obras'),
                    DB::raw("COUNT(DISTINCT NULLIF(TRIM(COALESCE(p.numero_contrato, '')), '')) as total_contratos"),
                    DB::raw("STRING_AGG(DISTINCT m.cidade, '||') as municipios"),
                    DB::raw("STRING_AGG(DISTINCT f.fase_processo, '||') as fases"),
                    DB::raw('COALESCE(SUM(COALESCE(p.valor_contrato_estimado, 0)), 0) as valor_estimado_total'),
                    DB::raw('MAX(p.sei_referencia) as ultimo_sei'),
                    DB::raw('MAX(p.numero_contrato) as ultimo_contrato'),
                ])
                ->groupBy('e.id_empresa', 'e.nome_empresa', 'e.cnpj')
                ->get();

            $searchLower = mb_strtolower($search);
            $searchDigits = preg_replace('/\D+/', '', $search) ?? '';
            $municipioLower = mb_strtolower($municipioFilter);
            $faseLower = mb_strtolower($faseFilter);

            $mapped = $rows->map(function ($row) use ($chatMetaById) {
                $id = (int) $row->id_empresa;
                $allMunicipios = $row->municipios
                    ? array_values(array_filter(array_map('trim', explode('||', (string) $row->municipios))))
                    : [];
                sort($allMunicipios, SORT_NATURAL | SORT_FLAG_CASE);

                $allFases = $row->fases
                    ? array_values(array_filter(array_map('trim', explode('||', (string) $row->fases))))
                    : [];
                sort($allFases, SORT_NATURAL | SORT_FLAG_CASE);

                $chatMeta = $chatMetaById[$id] ?? [
                    'total' => 0,
                    'ativos' => 0,
                    'concluidos' => 0,
                    'last_chat_at' => null,
                    'setores' => [],
                    'conclusoes' => [],
                ];

                return [
                    'id_empresa' => $id,
                    'nome_empresa' => trim((string) $row->nome_empresa),
                    'cnpj_raw' => $row->cnpj,
                    'cnpj' => self::formatCnpj($row->cnpj),
                    'total_obras' => (int) $row->total_obras,
                    'total_contratos' => (int) $row->total_contratos,
                    'municipios' => $allMunicipios,
                    'fases' => $allFases,
                    'valor_estimado_total' => (float) ($row->valor_estimado_total ?? 0),
                    'ultimo_sei' => $row->ultimo_sei ? trim((string) $row->ultimo_sei) : null,
                    'ultimo_contrato' => $row->ultimo_contrato ? trim((string) $row->ultimo_contrato) : null,
                    'atendimentos_count' => $chatMeta['total'],
                    'atendimentos_ativos' => $chatMeta['ativos'],
                    'atendimentos_concluidos' => $chatMeta['concluidos'],
                    'ultimo_atendimento_at' => $chatMeta['last_chat_at'],
                    'setores_chat' => array_keys($chatMeta['setores']),
                    'conclusoes_chat' => array_keys($chatMeta['conclusoes']),
                ];
            });

            // Aplica filtros por tópico
            $filtered = $mapped->filter(function (array $emp) use (
                $searchLower,
                $searchDigits,
                $municipioLower,
                $faseLower,
                $comObras,
                $comContratos,
                $comChat,
                $setorChat,
                $conclusaoChat
            ): bool {
                if ($searchLower !== '') {
                    $nameMatch = str_contains(mb_strtolower($emp['nome_empresa']), $searchLower);
                    $cnpjClean = preg_replace('/\D+/', '', (string) ($emp['cnpj_raw'] ?? $emp['cnpj'])) ?? '';
                    $cnpjMatch = ($searchDigits !== '' && str_contains($cnpjClean, $searchDigits))
                        || str_contains(mb_strtolower($emp['cnpj']), $searchLower);
                    $munMatch = false;
                    foreach ($emp['municipios'] as $m) {
                        if (str_contains(mb_strtolower($m), $searchLower)) {
                            $munMatch = true;
                            break;
                        }
                    }
                    if (!$nameMatch && !$cnpjMatch && !$munMatch) {
                        return false;
                    }
                }

                if ($municipioLower !== '' && $municipioLower !== 'todos') {
                    $hasMun = false;
                    foreach ($emp['municipios'] as $m) {
                        if (mb_strtolower($m) === $municipioLower) {
                            $hasMun = true;
                            break;
                        }
                    }
                    if (!$hasMun) {
                        return false;
                    }
                }

                if ($faseLower !== '' && $faseLower !== 'todos') {
                    $hasFase = false;
                    foreach ($emp['fases'] as $f) {
                        if (mb_strtolower($f) === $faseLower) {
                            $hasFase = true;
                            break;
                        }
                    }
                    if (!$hasFase) {
                        return false;
                    }
                }

                if ($comObras === 'com' && $emp['total_obras'] <= 0) {
                    return false;
                }
                if ($comObras === 'sem' && $emp['total_obras'] > 0) {
                    return false;
                }

                if ($comContratos === 'com' && $emp['total_contratos'] <= 0) {
                    return false;
                }
                if ($comContratos === 'sem' && $emp['total_contratos'] > 0) {
                    return false;
                }

                if ($comChat === 'com' && $emp['atendimentos_count'] <= 0) {
                    return false;
                }
                if ($comChat === 'ativos' && $emp['atendimentos_ativos'] <= 0) {
                    return false;
                }
                if ($comChat === 'concluidos' && $emp['atendimentos_concluidos'] <= 0) {
                    return false;
                }
                if ($comChat === 'sem' && $emp['atendimentos_count'] > 0) {
                    return false;
                }

                if ($setorChat !== '' && $setorChat !== 'todos') {
                    if (!in_array($setorChat, $emp['setores_chat'] ?? [], true)) {
                        return false;
                    }
                }

                if ($conclusaoChat !== '' && $conclusaoChat !== 'todos') {
                    if (!in_array($conclusaoChat, $emp['conclusoes_chat'] ?? [], true)) {
                        return false;
                    }
                }

                return true;
            })->values();

            // Ordenação selecionada (padrão: ordem alfabética A–Z por razão social)
            $sorted = $filtered->sort(function (array $a, array $b) use ($ordenar): int {
                $cmpName = strnatcasecmp(
                    $this->normalizeForSearch((string) $a['nome_empresa']),
                    $this->normalizeForSearch((string) $b['nome_empresa'])
                );

                return match ($ordenar) {
                    'obras_desc' => ($b['total_obras'] <=> $a['total_obras'])
                        ?: ($b['total_contratos'] <=> $a['total_contratos'])
                        ?: $cmpName,
                    'contratos_desc' => ($b['total_contratos'] <=> $a['total_contratos'])
                        ?: ($b['total_obras'] <=> $a['total_obras'])
                        ?: $cmpName,
                    'chats_desc' => ($b['atendimentos_count'] <=> $a['atendimentos_count'])
                        ?: ($b['atendimentos_ativos'] <=> $a['atendimentos_ativos'])
                        ?: ($b['total_obras'] <=> $a['total_obras'])
                        ?: $cmpName,
                    'valor_desc' => ($b['valor_estimado_total'] <=> $a['valor_estimado_total'])
                        ?: ($b['total_obras'] <=> $a['total_obras'])
                        ?: $cmpName,
                    'valor_asc' => (($a['valor_estimado_total'] <= 0 ? 1 : 0) <=> ($b['valor_estimado_total'] <= 0 ? 1 : 0))
                        ?: ($a['valor_estimado_total'] <=> $b['valor_estimado_total'])
                        ?: ($a['total_obras'] <=> $b['total_obras'])
                        ?: $cmpName,
                    default => $cmpName,
                };
            })->values();

            $total = $sorted->count();
            $sliced = $sorted
                ->slice(($page - 1) * $perPage, $perPage)
                ->map(function (array $emp) {
                    // Limita exibição direta nos cards sem perder busca
                    $emp['municipios_total'] = count($emp['municipios']);
                    $emp['municipios'] = array_slice($emp['municipios'], 0, 5);
                    return $emp;
                })
                ->values()
                ->all();

            return [
                'data' => $sliced,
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
     * Retorna indicadores agregados para o Dashboard Interativo da aba "Empresas do GIO"
     * combinando dados somente leitura do PostgreSQL GIO + histórico local de chats.
     */
    public function getCompaniesDashboardAnalytics(?GioAccessContext $ctx = null): array
    {
        $db = $this->checkDatabaseStatus();
        $gioData = $db['connected']
            ? Cache::remember('gio_companies_dashboard_v1', 120, function () {
                try {
                    $conn = DB::connection('gio');

                    $totalEmpresas = (int) $conn->table('empresa')->count();
                    $totalProjetos = (int) $conn->table('projetos_seiop')->count();
                    $totalProjetosVinculados = (int) $conn->table('projetos_seiop')->whereNotNull('id_empresa')->count();
                    $totalContratos = (int) $conn->table('projeto_contrato')->count();
                    $totalMunicipiosRj = (int) $conn->table('municipio')->count();

                    $empStats = $conn->table('empresa as e')
                        ->leftJoin('projetos_seiop as p', 'p.id_empresa', '=', 'e.id_empresa')
                        ->select([
                            'e.id_empresa',
                            'e.nome_empresa',
                            'e.cnpj',
                            DB::raw('COUNT(DISTINCT p.id_obra) as total_obras'),
                            DB::raw("COUNT(DISTINCT NULLIF(TRIM(COALESCE(p.numero_contrato, '')), '')) as total_contratos"),
                            DB::raw('COALESCE(SUM(COALESCE(p.valor_contrato_estimado, 0)), 0) as valor_estimado'),
                        ])
                        ->groupBy('e.id_empresa', 'e.nome_empresa', 'e.cnpj')
                        ->get();

                    $empresasComObras = $empStats->filter(fn ($r) => (int) $r->total_obras > 0)->count();
                    $empresasComContratos = $empStats->filter(fn ($r) => (int) $r->total_contratos > 0)->count();
                    $valorEstimadoTotal = (float) $empStats->sum(fn ($r) => (float) ($r->valor_estimado ?? 0));

                    $topEmpresas = $empStats
                        ->sortByDesc(fn ($r) => [(int) $r->total_obras, (int) $r->total_contratos])
                        ->take(10)
                        ->map(fn ($r) => [
                            'id_empresa' => (int) $r->id_empresa,
                            'nome_empresa' => trim((string) $r->nome_empresa),
                            'cnpj' => self::formatCnpj($r->cnpj),
                            'total_obras' => (int) $r->total_obras,
                            'total_contratos' => (int) $r->total_contratos,
                            'valor_estimado' => (float) ($r->valor_estimado ?? 0),
                        ])
                        ->values()
                        ->all();

                    $fases = $conn->table('projetos_seiop as p')
                        ->leftJoin('fases as f', 'f.id_fase', '=', 'p.id_fases')
                        ->select([
                            DB::raw("COALESCE(NULLIF(TRIM(f.fase_processo), ''), 'EM ACOMPANHAMENTO') as fase"),
                            DB::raw('COUNT(DISTINCT p.id_obra) as total_projetos'),
                            DB::raw('COUNT(DISTINCT CASE WHEN p.id_empresa IS NOT NULL THEN p.id_obra END) as projetos_com_empresa'),
                            DB::raw('COUNT(DISTINCT p.id_empresa) as total_empresas'),
                        ])
                        ->groupBy(DB::raw("COALESCE(NULLIF(TRIM(f.fase_processo), ''), 'EM ACOMPANHAMENTO')"))
                        ->orderByDesc('total_projetos')
                        ->get()
                        ->map(fn ($r) => [
                            'fase' => trim((string) $r->fase),
                            'total_projetos' => (int) $r->total_projetos,
                            'projetos_com_empresa' => (int) $r->projetos_com_empresa,
                            'total_empresas' => (int) $r->total_empresas,
                        ])
                        ->values()
                        ->all();

                    $municipios = $conn->table('projetos_seiop as p')
                        ->join('municipio as m', 'm.id_municipio', '=', 'p.id_municipio')
                        ->whereNotNull('p.id_empresa')
                        ->select([
                            'm.cidade as municipio',
                            DB::raw('COUNT(DISTINCT p.id_empresa) as total_empresas'),
                            DB::raw('COUNT(DISTINCT p.id_obra) as total_obras'),
                            DB::raw("COUNT(DISTINCT NULLIF(TRIM(COALESCE(p.numero_contrato, '')), '')) as total_contratos"),
                        ])
                        ->groupBy('m.cidade')
                        ->orderByDesc('total_obras')
                        ->orderBy('m.cidade')
                        ->get()
                        ->map(fn ($r) => [
                            'municipio' => trim((string) $r->municipio),
                            'total_empresas' => (int) $r->total_empresas,
                            'total_obras' => (int) $r->total_obras,
                            'total_contratos' => (int) $r->total_contratos,
                        ])
                        ->values()
                        ->all();

                    $filterMunicipios = array_values(array_map(fn ($m) => $m['municipio'], $municipios));
                    sort($filterMunicipios, SORT_NATURAL | SORT_FLAG_CASE);

                    $filterFases = $conn->table('fases')
                        ->orderBy('fase_processo')
                        ->pluck('fase_processo')
                        ->map(fn ($f) => trim((string) $f))
                        ->filter()
                        ->unique()
                        ->values()
                        ->all();

                    return [
                        'connected' => true,
                        'total_empresas' => $totalEmpresas,
                        'empresas_com_obras' => $empresasComObras,
                        'empresas_com_contratos' => $empresasComContratos,
                        'total_projetos' => $totalProjetos,
                        'total_projetos_vinculados' => $totalProjetosVinculados,
                        'total_contratos' => $totalContratos,
                        'total_municipios_ativos' => count($municipios),
                        'total_municipios_rj' => $totalMunicipiosRj ?: 92,
                        'valor_estimado_total' => $valorEstimadoTotal,
                        'fases' => $fases,
                        'municipios' => $municipios,
                        'top_empresas' => $topEmpresas,
                        'filter_options' => [
                            'municipios' => $filterMunicipios,
                            'fases' => $filterFases,
                        ],
                    ];
                } catch (Exception $e) {
                    Log::warning('Erro ao montar dashboard de empresas GIO: ' . $e->getMessage());
                    return null;
                }
            })
            : null;

        // Métricas locais ao vivo de histórico de atendimentos (respeitando o escopo do perfil autenticado)
        $allConvs = Conversation::withCount('messages')
            ->with(['messages' => fn ($q) => $q->orderByDesc('id')->limit(5)])
            ->latest('updated_at')
            ->get();

        if ($ctx !== null && !$ctx->canViewAllConversations()) {
            $allConvs = $allConvs
                ->filter(fn (Conversation $c) => $ctx->canViewConversation($c))
                ->values();
        }

        $chatCountByEmpresa = $allConvs
            ->whereNotNull('gio_empresa_id')
            ->groupBy('gio_empresa_id')
            ->map(fn ($g) => $g->count())
            ->all();

        $empresasComChat = count($chatCountByEmpresa);
        $chatsTotal = $allConvs->count();
        $chatsConcluidos = $allConvs->where('status', 'concluido')->count();
        $chatsAtivos = $chatsTotal - $chatsConcluidos;
        $chatsAguardando = $allConvs
            ->filter(function (Conversation $c): bool {
                if ($c->status === 'concluido') {
                    return false;
                }
                foreach ($c->messages as $m) {
                    if ((int) $m->user_id !== 0) {
                        return (int) $m->user_id === 999;
                    }
                }
                return false;
            })
            ->count();

        $sectorLabels = [
            'financas' => 'Finanças',
            'juridico' => 'Jurídico',
            'projetos' => 'Projetos',
            'protocolo' => 'Protocolo',
            'subfisco' => 'SUBFISCO',
        ];
        $porSetor = [];
        foreach ($sectorLabels as $sKey => $sLabel) {
            $subset = $allConvs->filter(fn (Conversation $c) => ($c->current_sector ?: 'subfisco') === $sKey);
            $cCount = $subset->where('status', 'concluido')->count();
            $porSetor[] = [
                'setor' => $sKey,
                'label' => $sLabel,
                'total' => $subset->count(),
                'ativos' => $subset->count() - $cCount,
                'concluidos' => $cCount,
            ];
        }

        $conclusionLabels = [
            'concluido_sucesso' => 'Concluído com Sucesso',
            'semi_concluido' => 'Semi-concluído',
            'nao_concluido' => 'Não Concluído',
            'encerrado_inatividade' => 'Encerrado por Inatividade',
            'cancelado' => 'Cancelado / Desistência',
        ];
        $concluidasList = $allConvs->where('status', 'concluido');
        $porConclusao = [];
        foreach ($conclusionLabels as $cKey => $cLabel) {
            $cnt = $concluidasList->filter(function (Conversation $c) use ($cKey): bool {
                $val = $c->conclusion_status ?: 'concluido_sucesso';
                return $val === $cKey;
            })->count();
            $porConclusao[] = [
                'key' => $cKey,
                'label' => $cLabel,
                'total' => $cnt,
            ];
        }

        $recentes = $allConvs->take(8)->map(fn (Conversation $c) => [
            'id' => (int) $c->id,
            'protocol' => $c->protocol,
            'title' => $c->title,
            'subtitle' => $c->subtitle,
            'gio_empresa_id' => $c->gio_empresa_id,
            'current_sector' => $c->current_sector ?: 'subfisco',
            'status' => $c->status ?: 'triagem_subfisco',
            'conclusion_status' => $c->status === 'concluido' ? ($c->conclusion_status ?: 'concluido_sucesso') : null,
            'messages_count' => (int) ($c->messages_count ?? 0),
            'updated_at_formatted' => $c->updated_at?->format('d/m/Y H:i'),
        ])->values()->all();

        $topEmpresas = array_map(function (array $e) use ($chatCountByEmpresa) {
            $e['atendimentos_count'] = (int) ($chatCountByEmpresa[$e['id_empresa']] ?? 0);
            return $e;
        }, $gioData['top_empresas'] ?? []);

        return [
            'connected' => (bool) ($gioData['connected'] ?? false),
            'kpis' => [
                'total_empresas' => (int) ($gioData['total_empresas'] ?? 0),
                'empresas_com_obras' => (int) ($gioData['empresas_com_obras'] ?? 0),
                'empresas_com_contratos' => (int) ($gioData['empresas_com_contratos'] ?? 0),
                'empresas_com_chat' => $empresasComChat,
                'total_projetos' => (int) ($gioData['total_projetos'] ?? 0),
                'total_projetos_vinculados' => (int) ($gioData['total_projetos_vinculados'] ?? 0),
                'total_contratos' => (int) ($gioData['total_contratos'] ?? 0),
                'total_municipios_ativos' => (int) ($gioData['total_municipios_ativos'] ?? 0),
                'total_municipios_rj' => (int) ($gioData['total_municipios_rj'] ?? 92),
                'valor_estimado_total' => (float) ($gioData['valor_estimado_total'] ?? 0),
                'chats_total' => $chatsTotal,
                'chats_ativos' => $chatsAtivos,
                'chats_concluidos' => $chatsConcluidos,
                'chats_aguardando' => $chatsAguardando,
            ],
            'fases' => $gioData['fases'] ?? [],
            'municipios' => $gioData['municipios'] ?? [],
            'top_empresas' => $topEmpresas,
            'historico' => [
                'por_setor' => $porSetor,
                'por_conclusao' => $porConclusao,
                'recentes' => $recentes,
            ],
            'filter_options' => $gioData['filter_options'] ?? [
                'municipios' => [],
                'fases' => [],
            ],
        ];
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
                ->orderByRaw("LOWER(TRIM(COALESCE(NULLIF(p.nome, ''), p.objeto, ''))) ASC")
                ->orderBy('p.id_obra')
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
                ->orderByRaw("LOWER(TRIM(COALESCE(e.nome_empresa, ''))) ASC")
                ->orderByRaw("LOWER(TRIM(COALESCE(NULLIF(p.nome, ''), p.objeto, ''))) ASC")
                ->orderBy('p.id_obra')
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
     * Localiza uma empresa cadastrada no GIO a partir dos 14 dígitos do CNPJ (somente leitura),
     * incluindo o e-mail corporativo vinculado em `empresa.id_usuario -> users.email` quando houver.
     *
     * @return array{id_empresa: int, nome_empresa: string, cnpj: string, cnpj_digits: string, registered_email: string|null}|null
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
                ->table('empresa as e')
                ->leftJoin('users as u', 'u.id', '=', 'e.id_usuario')
                ->whereRaw("regexp_replace(coalesce(e.cnpj, ''), '\\D', '', 'g') = ?", [$digits])
                ->select([
                    'e.id_empresa',
                    'e.nome_empresa',
                    'e.cnpj',
                    'u.email as registered_email',
                ])
                ->first();

            if (!$row) {
                return null;
            }

            $registeredEmail = mb_strtolower(trim((string) ($row->registered_email ?? '')));

            return [
                'id_empresa' => (int) $row->id_empresa,
                'nome_empresa' => trim((string) $row->nome_empresa),
                'cnpj' => self::formatCnpj($row->cnpj),
                'cnpj_digits' => $digits,
                'registered_email' => $registeredEmail !== '' ? $registeredEmail : null,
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

    protected function normalizeForSearch(string $value): string
    {
        return Str::ascii(mb_strtolower(trim($value)));
    }
}
