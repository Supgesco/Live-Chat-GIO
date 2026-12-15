<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\Conversation;
use App\Models\ConversationParticipant;
use App\Models\Message;
use App\Models\MessageAttachment;
use App\Services\ContentModerationService;
use App\Services\GioAccessService;
use App\Services\GioIntegrationService;
use App\Services\HtmlSanitizerService;
use App\Support\GioAccessContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ChatApiController extends Controller
{
    public const MESSAGE_EDIT_WINDOW_SECONDS = 30;
    public const INACTIVE_CONVERSATION_DAYS = 7;

    public const SECTORS = [
        'subfisco' => [
            'id' => 'subfisco',
            'nome' => 'SUBFISCO',
            'sigla' => 'SUBFISCO',
            'descricao' => 'Porta de entrada obrigatória de empresas. Triagem de fiscalização e canteiro.',
        ],
        'financas' => [
            'id' => 'financas',
            'nome' => 'Setor de Finanças',
            'sigla' => 'SUBFIN / GioFin',
            'descricao' => 'Análise de saldo, faturamento de medições, pagamentos, liquidação e SIAFE.',
        ],
        'projetos' => [
            'id' => 'projetos',
            'nome' => 'Projetos e Prazos',
            'sigla' => 'SUBPROJ',
            'descricao' => 'Projetos executivos, termos aditivos de prazo e compatibilização técnica.',
        ],
        'juridico' => [
            'id' => 'juridico',
            'nome' => 'Assessoria Jurídica e Convênios',
            'sigla' => 'ASJUR',
            'descricao' => 'Minutas contratuais, reajustes, TAC e pareceres jurídicos.',
        ],
        'protocolo' => [
            'id' => 'protocolo',
            'nome' => 'Protocolo e Cadastro',
            'sigla' => 'PROTOCOLO',
            'descricao' => 'Credenciamento, certidões e processos SEI.',
        ],
    ];

    public const CONCLUSION_STATUSES = [
        'concluido_sucesso' => [
            'key' => 'concluido_sucesso',
            'label' => 'Concluído com Sucesso',
            'short_label' => 'Concluído c/ Sucesso',
            'description' => 'Demanda atendida integralmente e finalizada sem pendências.',
        ],
        'semi_concluido' => [
            'key' => 'semi_concluido',
            'label' => 'Semi-concluído',
            'short_label' => 'Semi-concluído',
            'description' => 'Atendimento concluído parcialmente ou com pendências complementares.',
        ],
        'nao_concluido' => [
            'key' => 'nao_concluido',
            'label' => 'Não Concluído',
            'short_label' => 'Não Concluído',
            'description' => 'Encerrado sem conclusão da demanda (impedimento técnico ou documental).',
        ],
        'encerrado_inatividade' => [
            'key' => 'encerrado_inatividade',
            'label' => 'Encerrado por Inatividade',
            'short_label' => 'Por Inatividade',
            'description' => 'Encerrado por ausência prolongada de retorno da empresa.',
        ],
        'cancelado' => [
            'key' => 'cancelado',
            'label' => 'Cancelado / Desistência',
            'short_label' => 'Cancelado',
            'description' => 'Solicitação cancelada pela empresa, aberta em duplicidade ou descartada.',
        ],
    ];

    public function __construct(
        protected GioIntegrationService $gioService,
        protected GioAccessService $accessService,
        protected ContentModerationService $moderation,
        protected HtmlSanitizerService $htmlSanitizer,
    ) {
    }

    protected function moderationBlockedResponse(): JsonResponse
    {
        return response()->json([
            'message' => ContentModerationService::BLOCKED_MESSAGE,
        ], 422);
    }

    protected function unauthorizedResponse(): JsonResponse
    {
        $portalUrl = rtrim((string) config('services.gio.portal_url', env('GIO_PORTAL_URL', 'https://subtsi.obras.rj.gov.br')), '/');

        return response()->json([
            'message' => 'Sessão do GIO necessária. Acesse o GIO Empresas a partir do site base do GIO.',
            'login_url' => "{$portalUrl}/login",
        ], 401);
    }

    protected function forbiddenResponse(string $message): JsonResponse
    {
        return response()->json(['message' => $message], 403);
    }

    /**
     * Retorna estado inicial consolidado para a SPA React, já filtrado pelo perfil de acesso do GIO.
     */
    public function bootstrap(Request $request): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }

        $filtroSetor = (string) $request->query('setor', 'todos');
        $busca = trim((string) $request->query('busca', ''));
        $filtroStatus = (string) $request->query('status', 'ativos');
        $filtroConclusao = trim((string) $request->query('conclusion_status', ''));

        $conversations = $this->queryConversations($ctx, $filtroSetor, $busca, $filtroStatus, $filtroConclusao);
        $gioSummary = $this->buildScopedGioSummary($ctx, false);

        $allApps = $this->gioService->getEcosystemApps();
        $authorizedApps = array_values(array_filter(
            $allApps,
            fn (array $app) => in_array($app['slug'], $ctx->authorizedAppSlugs, true)
        ));

        return response()->json([
            'access' => $ctx->toArray(),
            'conversations' => $conversations,
            'counts' => $this->sectorCounts($ctx),
            'sectors' => self::SECTORS,
            'conclusion_statuses' => self::CONCLUSION_STATUSES,
            'gio' => $gioSummary,
            'ecosystem_apps' => $authorizedApps,
        ]);
    }

    /**
     * Lista atendimentos respeitando o isolamento de empresa/setor resolvido no servidor.
     */
    public function index(Request $request): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }

        $filtroSetor = (string) $request->query('setor', 'todos');
        $busca = trim((string) $request->query('busca', ''));
        $filtroStatus = (string) $request->query('status', 'ativos');
        $filtroConclusao = trim((string) $request->query('conclusion_status', ''));

        return response()->json([
            'conversations' => $this->queryConversations($ctx, $filtroSetor, $busca, $filtroStatus, $filtroConclusao),
            'counts' => $this->sectorCounts($ctx),
        ]);
    }

    /**
     * Painel analítico do Histórico de Chats nas abas de Atendimento Online (`mode=ativos`)
     * e Chats Concluídos (`mode=concluidos`, incluindo arquivados e excluídos/lixeira para Admin),
     * respeitando rigorosamente o isolamento de empresa e setor do usuário autenticado.
     */
    public function chatHistoryAnalytics(Request $request): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }

        $mode = mb_strtolower(trim((string) $request->query('mode', 'todos')));
        if (!in_array($mode, ['ativos', 'concluidos', 'todos'], true)) {
            $mode = 'todos';
        }

        $relations = [
            'messages' => fn ($q) => $q->select('id', 'conversation_id', 'user_id')->orderByDesc('id'),
            'participants:id,conversation_id,user_id,last_read_message_id',
        ];

        $ownScoped = $this->fetchOwnSectorHistoryConversations($ctx, $relations, $mode);
        $forwardedOut = $this->fetchForwardedOutHistoryConversations($ctx, $relations, $mode);

        $total = $ownScoped->count();
        $concluidos = 0;
        $excluidos = 0;
        $ativos = 0;
        $aguardando = 0;
        $naoLidas = 0;
        $empresasSet = [];

        $items = [];
        foreach ($ownScoped as $c) {
            $isTrashed = $c->trashed();
            $isClosed = $c->status === 'concluido';
            $awaiting = !$isTrashed && $this->isAwaitingReply($c);
            $unread = !$isTrashed ? $this->computeUnreadCount($c, $ctx) : 0;

            if ($isTrashed) {
                $excluidos++;
            } elseif ($isClosed) {
                $concluidos++;
            } else {
                $ativos++;
            }
            if ($awaiting) {
                $aguardando++;
            }
            if ($unread > 0) {
                $naoLidas++;
            }
            if ($c->gio_empresa_id !== null) {
                $empresasSet[(int) $c->gio_empresa_id] = true;
            } elseif ($c->title) {
                $empresasSet[mb_strtolower(trim((string) $c->title))] = true;
            }

            if (count($items) < 60) {
                $items[] = $this->serializeHistoryItem($c, $ctx, false, $awaiting, $unread);
            }
        }

        // Lista dedicada da aba "Conversas Encaminhadas": conversas do próprio escopo com histórico
        // de encaminhamento + conversas encaminhadas pelo setor logado para outros setores (somente leitura).
        $forwardedPool = $ownScoped
            ->filter(fn (Conversation $c) => !$c->trashed() && is_array($c->forwarding_history) && count($c->forwarding_history) > 0)
            ->concat($forwardedOut)
            ->unique('id')
            ->sortByDesc(fn (Conversation $c) => ($c->updated_at ?? $c->created_at)?->getTimestamp() ?? 0)
            ->values();

        $encaminhadosTotal = $forwardedPool->count();
        $encaminhadosOutrosSetores = $forwardedOut->count();
        $encaminhadasItems = [];
        foreach ($forwardedPool->take(60) as $c) {
            $isForwardedHistory = $ctx->isForwardedOutHistory($c);
            $awaiting = !$isForwardedHistory && $this->isAwaitingReply($c);
            $unread = !$isForwardedHistory ? $this->computeUnreadCount($c, $ctx) : 0;
            $encaminhadasItems[] = $this->serializeHistoryItem($c, $ctx, $isForwardedHistory, $awaiting, $unread);
        }

        $sectorLabels = [
            'subfisco' => 'SUBFISCO',
            'financas' => 'Finanças',
            'projetos' => 'Projetos',
            'juridico' => 'Jurídico',
            'protocolo' => 'Protocolo',
        ];
        // Histórico Geral exibe apenas o(s) setor(es) do usuário logado (Admin/Auditor/Empresa veem todos)
        $visibleSectors = ($ctx->canViewAllConversations() || $ctx->isEmpresa())
            ? $sectorLabels
            : array_intersect_key($sectorLabels, array_flip($ctx->allowedSectors));

        $porSetor = [];
        foreach ($visibleSectors as $sKey => $sLabel) {
            $subset = $ownScoped->filter(fn (Conversation $c) => ($c->current_sector ?: 'subfisco') === $sKey);
            $trashedCount = $subset->filter(fn (Conversation $c) => $c->trashed())->count();
            $cCount = $subset->filter(fn (Conversation $c) => !$c->trashed() && $c->status === 'concluido')->count();
            $porSetor[] = [
                'setor' => $sKey,
                'label' => $sLabel,
                'total' => $subset->count(),
                'ativos' => $subset->count() - $cCount - $trashedCount,
                'concluidos' => $cCount,
                'excluidos' => $trashedCount,
            ];
        }

        $porConclusao = [];
        if ($mode !== 'ativos') {
            $concluidasList = $ownScoped->filter(fn (Conversation $c) => !$c->trashed() && $c->status === 'concluido');
            foreach (self::CONCLUSION_STATUSES as $cKey => $meta) {
                $cnt = $concluidasList->filter(function (Conversation $c) use ($cKey): bool {
                    $val = $c->conclusion_status ?: 'concluido_sucesso';
                    return $val === $cKey;
                })->count();
                $porConclusao[] = [
                    'key' => $cKey,
                    'label' => $meta['label'],
                    'total' => $cnt,
                ];
            }
        }

        return response()->json([
            'mode' => $mode,
            'kpis' => [
                'total' => $total,
                'ativos' => $ativos,
                'aguardando' => $aguardando,
                'nao_lidas' => $naoLidas,
                'concluidos' => $concluidos,
                'excluidos' => $excluidos,
                'encaminhadas_total' => $encaminhadosTotal,
                'encaminhados_outros_setores' => $encaminhadosOutrosSetores,
                'empresas_distintas' => count($empresasSet),
            ],
            'por_setor' => $porSetor,
            'por_conclusao' => $porConclusao,
            'recentes' => $items,
            'encaminhadas' => $encaminhadasItems,
        ]);
    }

    /**
     * Conversas do Histórico Geral: estritamente do escopo/setor logado (`applyConversationScope`),
     * somando a lixeira apenas para Administradores.
     *
     * @param array<string, mixed> $relations
     * @return Collection<int, Conversation>
     */
    protected function fetchOwnSectorHistoryConversations(
        GioAccessContext $ctx,
        array $relations,
        string $mode
    ): Collection {
        $query = Conversation::withCount('messages')
            ->with($relations)
            ->latest('updated_at');

        if ($mode === 'ativos') {
            $query->where(function ($q) {
                $q->whereNull('status')->orWhere('status', '!=', 'concluido');
            });
            return $ctx->applyConversationScope($query)->get();
        }

        if ($mode === 'concluidos') {
            $query->where('status', 'concluido');
        }

        $regular = $ctx->applyConversationScope($query)->get();

        $trashed = $ctx->canViewTrash()
            ? Conversation::onlyTrashed()
                ->withCount('messages')
                ->with($relations)
                ->latest('deleted_at')
                ->get()
            : collect();

        return $regular
            ->concat($trashed)
            ->sortByDesc(fn (Conversation $c) => ($c->deleted_at ?? $c->updated_at ?? $c->created_at)?->getTimestamp() ?? 0)
            ->values();
    }

    /**
     * Conversas encaminhadas pelo setor logado para outros setores (exclusivas da aba "Conversas Encaminhadas").
     *
     * @param array<string, mixed> $relations
     * @return Collection<int, Conversation>
     */
    protected function fetchForwardedOutHistoryConversations(
        GioAccessContext $ctx,
        array $relations,
        string $mode
    ): Collection {
        if (!$ctx->canViewForwardedHistory()) {
            return collect();
        }

        $query = Conversation::withCount('messages')
            ->with($relations)
            ->whereNotIn('current_sector', $ctx->allowedSectors)
            ->whereNotNull('forwarding_history')
            ->where('forwarding_history', '!=', '[]')
            ->latest('updated_at');

        if ($mode === 'ativos') {
            $query->where(function ($q) {
                $q->whereNull('status')->orWhere('status', '!=', 'concluido');
            });
        } elseif ($mode === 'concluidos') {
            $query->where('status', 'concluido');
        }

        return $query->get()
            ->filter(fn (Conversation $c) => $ctx->isForwardedOutHistory($c))
            ->values();
    }

    /**
     * @return array<string, mixed>
     */
    protected function serializeHistoryItem(
        Conversation $c,
        GioAccessContext $ctx,
        bool $isForwardedHistory,
        bool $awaiting,
        int $unread
    ): array {
        $isTrashed = $c->trashed();
        $isClosed = $c->status === 'concluido';
        $sanitizedForwarding = $this->sanitizeForwardingHistory($c, $ctx);
        $forwardingCount = count($sanitizedForwarding);

        return [
            'id' => (int) $c->id,
            'protocol' => $c->protocol,
            'title' => (string) $c->title,
            'subtitle' => $c->subtitle,
            'municipio' => $c->municipio,
            'processo_sei' => $c->processo_sei,
            'gio_empresa_id' => $c->gio_empresa_id ? (int) $c->gio_empresa_id : null,
            'current_sector' => (string) ($c->current_sector ?: 'subfisco'),
            'status' => (string) ($c->status ?: 'triagem_subfisco'),
            'conclusion_status' => $isClosed ? ($c->conclusion_status ?: 'concluido_sucesso') : null,
            'is_trashed' => $isTrashed,
            'has_forwarding' => $forwardingCount > 0,
            'forwarding_count' => $forwardingCount,
            'last_forwarding' => $forwardingCount > 0 ? $sanitizedForwarding[$forwardingCount - 1] : null,
            'forwarded_out_history' => $isForwardedHistory,
            'read_only_for_viewer' => $ctx->isConversationReadOnly($c),
            'deleted_at_formatted' => $c->deleted_at?->format('d/m/Y H:i'),
            'awaiting_reply' => $awaiting,
            'unread_count' => $unread,
            'messages_count' => (int) ($c->messages_count ?? 0),
            'updated_at_formatted' => ($c->deleted_at ?? $c->updated_at)?->format('d/m/Y H:i'),
            'created_at_formatted' => $c->created_at?->format('d/m/Y H:i'),
        ];
    }

    /**
     * Retorna detalhes e mensagens de um atendimento somente se o usuário tiver acesso a ele.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }

        $conversation = Conversation::withTrashed()->findOrFail($id);
        if ($conversation->trashed() && !$ctx->canViewTrash()) {
            return $this->forbiddenResponse(
                'Acesso negado: apenas administradores podem visualizar atendimentos na lixeira.'
            );
        }
        if (!$ctx->canViewConversation($conversation)) {
            return $this->forbiddenResponse(
                'Acesso negado: você não tem permissão para visualizar este atendimento.'
            );
        }

        $messages = Message::with('attachments')
            ->where('conversation_id', $conversation->id)
            ->oldest()
            ->get();

        if (!$conversation->trashed() && !$ctx->isForwardedOutHistory($conversation) && $request->boolean('mark_read', true)) {
            $maxMsgId = $messages->max('id');
            $this->markConversationRead($conversation, $ctx, $maxMsgId ? (int) $maxMsgId : null);
        }

        $conversation->load(['messages' => fn ($q) => $q->orderByDesc('id'), 'participants']);

        return response()->json([
            'conversation' => $this->serializeConversation($conversation, $ctx),
            'messages' => $messages->map(fn (Message $m) => $this->serializeMessage($m, $ctx, $conversation))->values(),
            'counts' => $this->sectorCounts($ctx),
        ]);
    }

    /**
     * Abertura de atendimento (sempre entra na SUBFISCO).
     * Para perfil Empresa, trava obrigatoriamente na própria empresa autenticada e valida posse da obra.
     */
    public function companyIntake(Request $request): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }
        if (!$ctx->canOpenChat()) {
            return $this->forbiddenResponse(
                'Seu perfil setorial não pode abrir novos atendimentos em nome de empresas.'
            );
        }

        $rules = [
            'obra_id' => 'nullable|integer',
            'processo_sei' => 'nullable|string|max:160',
            'municipio' => 'nullable|string|max:120',
            'contact_person' => 'nullable|string|max:150',
            'subject' => 'nullable|string|max:200',
            'message' => 'required|string|max:5000',
            'attachment' => 'nullable|file|max:25600',
        ];

        if ($ctx->canOpenForAnyCompany()) {
            $rules['gio_empresa_id'] = 'nullable|integer';
            $rules['company_name'] = 'required|string|max:255';
            $rules['cnpj'] = 'nullable|string|max:30';
        }

        $validated = $request->validate($rules);

        $rawInitialMsg = (string) ($validated['message'] ?? '');
        $plainInitialMsg = $this->htmlSanitizer->toPlainText($rawInitialMsg);

        if ($this->moderation->hasOffensiveContent(
            $rawInitialMsg,
            $plainInitialMsg,
            $validated['subject'] ?? null,
            $validated['contact_person'] ?? null,
        )) {
            return $this->moderationBlockedResponse();
        }

        $sanitizedInitialMsg = $this->htmlSanitizer->sanitize($rawInitialMsg);
        if ($plainInitialMsg === '' && $sanitizedInitialMsg === '') {
            return response()->json(['message' => 'Informe a mensagem inicial do atendimento.'], 422);
        }

        if ($ctx->isEmpresa()) {
            // Trava 100% no servidor para a empresa da sessão — ignora qualquer tentativa de fraude no payload
            $gioEmpresaId = $ctx->empresaId;
            $companyName = (string) $ctx->empresaNome;
            $cnpjFormatted = (string) ($ctx->empresaCnpj ?: 'Não informado');

            if (!empty($validated['obra_id']) && $gioEmpresaId !== null) {
                if (!$this->gioService->projectBelongsToCompany((int) $validated['obra_id'], $gioEmpresaId)) {
                    return $this->forbiddenResponse(
                        'A obra selecionada não está vinculada à sua empresa no GIO.'
                    );
                }
            }
        } else {
            $gioEmpresaId = $validated['gio_empresa_id'] ?? null;
            $companyName = (string) $validated['company_name'];
            $cnpjFormatted = !empty($validated['cnpj'])
                ? GioIntegrationService::formatCnpj($validated['cnpj'])
                : 'Não informado';
        }

        $openedByEmpresa = $ctx->isEmpresa();
        $protocol = 'EMP-' . date('Y') . '-' . str_pad((string) random_int(10000, 99999), 5, '0', STR_PAD_LEFT);
        $contactPerson = $openedByEmpresa
            ? (trim((string) ($validated['contact_person'] ?? '')) ?: 'Representante')
            : '';
        $subject = trim((string) ($validated['subject'] ?? '')) ?: 'Atendimento Online';
        $municipio = trim((string) ($validated['municipio'] ?? ''));

        $processoSei = trim((string) ($validated['processo_sei'] ?? '')) ?: null;

        $descParts = [
            'CNPJ: ' . $cnpjFormatted,
            'Contrato/Nº Automático: ' . ($processoSei ?: 'Não informado'),
        ];
        if ($municipio !== '') {
            $descParts[] = 'Município: ' . $municipio;
        }

        $conversation = Conversation::create([
            'type' => !empty($validated['obra_id']) ? 'obra' : 'direta',
            'title' => $companyName,
            'subtitle' => $contactPerson !== '' ? "{$contactPerson} • {$subject}" : $subject,
            'description' => implode(' | ', $descParts),
            'obra_id' => $validated['obra_id'] ?? null,
            'gio_empresa_id' => $gioEmpresaId,
            'cnpj' => $cnpjFormatted !== 'Não informado' ? $cnpjFormatted : null,
            'municipio' => $municipio !== '' ? $municipio : null,
            'protocol' => $protocol,
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
            'processo_sei' => $processoSei,
            'forwarding_history' => [],
        ]);

        Message::create([
            'conversation_id' => $conversation->id,
            'user_id' => 0,
            'author_name' => 'GIO Empresas — Sistema de Atendimento',
            'author_role' => 'Sistema',
            'content' => $openedByEmpresa
                ? "Protocolo #{$protocol} gerado.\nO primeiro contato da empresa {$companyName} foi recebido pela SUBFISCO. A equipe realizará a triagem inicial e prestará as orientações técnicas ou encaminhará ao setor competente (Finanças, Projetos, Jurídico ou Protocolo)."
                : "Protocolo #{$protocol} gerado.\nAtendimento iniciado pela equipe SUBFISCO com a empresa {$companyName}. O canal está aberto para acompanhamento técnico e encaminhamento entre setores da SEIOP.",
        ]);

        $initialMsg = Message::create([
            'conversation_id' => $conversation->id,
            'user_id' => $openedByEmpresa ? 999 : 1,
            'author_name' => $openedByEmpresa ? "{$contactPerson} ({$companyName})" : 'Atendente (SUBFISCO)',
            'author_role' => $openedByEmpresa ? 'Empresa Contratada' : 'SUBFISCO',
            'content' => $sanitizedInitialMsg,
        ]);

        if ($request->hasFile('attachment')) {
            $this->storeAttachment($initialMsg, $request->file('attachment'));
        }

        // O criador já leu a mensagem inicial que acabou de abrir
        $this->markConversationRead($conversation, $ctx, (int) $initialMsg->id);

        $messages = Message::with('attachments')
            ->where('conversation_id', $conversation->id)
            ->oldest()
            ->get()
            ->map(fn (Message $m) => $this->serializeMessage($m, $ctx));

        $freshConversation = $conversation->fresh(['messages' => fn ($q) => $q->orderByDesc('id'), 'participants']);

        return response()->json([
            'conversation' => $this->serializeConversation($freshConversation, $ctx),
            'messages' => $messages,
            'counts' => $this->sectorCounts($ctx),
        ], 201);
    }

    /**
     * Envia mensagem no atendimento respeitando o papel do remetente (Empresa nunca personifica Atendente).
     */
    public function sendMessage(Request $request, int $id): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }

        $conversation = Conversation::findOrFail($id);
        if (!$ctx->canReply() || !$ctx->canOperateConversation($conversation)) {
            return $this->forbiddenResponse(
                $ctx->isForwardedOutHistory($conversation)
                    ? 'Este atendimento foi encaminhado para outro setor e está disponível apenas para consulta no histórico.'
                    : ($ctx->isReadOnly()
                        ? 'Acesso somente leitura: seu perfil no GIO não permite enviar mensagens.'
                        : 'Acesso negado: você não tem permissão para enviar mensagens neste atendimento.')
            );
        }

        if ($conversation->status === 'concluido') {
            return response()->json([
                'message' => 'Este atendimento já foi concluído e está disponível apenas para visualização.',
            ], 422);
        }

        $validated = $request->validate([
            'content' => 'nullable|string|max:5000',
            'as_company' => 'nullable|boolean',
            'attachment' => 'nullable|file|max:25600',
        ]);

        $rawContent = trim((string) ($validated['content'] ?? ''));
        $sanitizedContent = $rawContent !== '' ? $this->htmlSanitizer->sanitize($rawContent) : '';
        $plainContent = $rawContent !== '' ? $this->htmlSanitizer->toPlainText($rawContent) : '';

        if ($sanitizedContent === '' && !$request->hasFile('attachment')) {
            return response()->json(['message' => 'Informe uma mensagem ou anexe um arquivo.'], 422);
        }

        if ($this->moderation->hasOffensiveContent($rawContent, $plainContent)) {
            return $this->moderationBlockedResponse();
        }

        $setor = strtoupper((string) $conversation->current_sector);

        // Regra estrita de identidade:
        // - Empresa SEMPRE envia como Empresa
        // - Admin / SUBFISCO / Setor SEMPRE envia como Atendente do setor
        $asCompany = $ctx->isEmpresa();

        if ($asCompany) {
            $authorName = $conversation->subtitle
                ? trim(explode('•', $conversation->subtitle)[0]) . " ({$conversation->title})"
                : $conversation->title;
            $authorRole = 'Empresa Contratada';
            $userId = 999;
        } else {
            $authorName = "Atendente ({$setor})";
            $authorRole = $setor;
            $userId = 1;
        }

        $message = Message::create([
            'conversation_id' => $conversation->id,
            'user_id' => $userId,
            'author_name' => $authorName,
            'author_role' => $authorRole,
            'content' => $sanitizedContent
                ?: ($asCompany ? 'Documento enviado pela empresa.' : 'Arquivo enviado pelo atendente.'),
        ]);

        if ($request->hasFile('attachment')) {
            $this->storeAttachment($message, $request->file('attachment'));
        }

        $conversation->touch();
        $this->markConversationRead($conversation, $ctx, (int) $message->id);
        $message->load('attachments');
        $freshConversation = $conversation->fresh(['messages' => fn ($q) => $q->orderByDesc('id'), 'participants']);

        return response()->json([
            'message' => $this->serializeMessage($message, $ctx),
            'conversation' => $this->serializeConversation($freshConversation, $ctx),
        ], 201);
    }

    /**
     * Inicia a edição de uma mensagem dentro dos 30s e PAUSA o cronômetro até o usuário concluir ou cancelar.
     */
    public function startEditMessage(Request $request, int $id, int $messageId): JsonResponse
    {
        $resolved = $this->resolveMutableMessage($request, $id, $messageId, true);
        if ($resolved instanceof JsonResponse) {
            return $resolved;
        }

        ['ctx' => $ctx, 'message' => $message] = $resolved;
        $userId = (int) ($ctx->userId ?? 0);
        $activeKey = $this->editActiveCacheKey((int) $message->id, $userId);
        $existing = Cache::get($activeKey);

        if (is_array($existing)) {
            return response()->json([
                'editing' => true,
                'message_id' => (int) $message->id,
                'remaining_seconds' => (int) ($existing['remaining_at_start'] ?? 0),
            ]);
        }

        $window = $this->getRemainingEditWindow($message, $userId);
        $remaining = (int) $window['remaining'];

        Cache::put($activeKey, [
            'started_at' => now()->timestamp,
            'remaining_at_start' => $remaining,
        ], 1800);

        return response()->json([
            'editing' => true,
            'message_id' => (int) $message->id,
            'remaining_seconds' => $remaining,
        ]);
    }

    /**
     * Cancela a edição ativa e retoma o cronômetro de onde havia parado.
     */
    public function cancelEditMessage(Request $request, int $id, int $messageId): JsonResponse
    {
        $resolved = $this->resolveMutableMessage($request, $id, $messageId, true, false);
        if ($resolved instanceof JsonResponse) {
            return $resolved;
        }

        ['ctx' => $ctx, 'message' => $message] = $resolved;
        $userId = (int) ($ctx->userId ?? 0);
        $this->finishEditSession((int) $message->id, $userId);
        $window = $this->getRemainingEditWindow($message, $userId);

        return response()->json([
            'editing' => false,
            'message_id' => (int) $message->id,
            'remaining_seconds' => (int) $window['remaining'],
        ]);
    }

    /**
     * Salva edição da mensagem individual (se iniciada dentro dos 30s, aceita mesmo após pausa longa)
     * e retoma o cronômetro de onde parou após concluir.
     */
    public function updateMessage(Request $request, int $id, int $messageId): JsonResponse
    {
        $resolved = $this->resolveMutableMessage($request, $id, $messageId, true);
        if ($resolved instanceof JsonResponse) {
            return $resolved;
        }

        ['ctx' => $ctx, 'conversation' => $conversation, 'message' => $message] = $resolved;

        $validated = $request->validate([
            'content' => 'required|string|max:5000',
        ]);

        $rawNewContent = trim((string) $validated['content']);
        $plainNewContent = $this->htmlSanitizer->toPlainText($rawNewContent);
        $newContent = $this->htmlSanitizer->sanitize($rawNewContent);
        if ($newContent === '') {
            return response()->json(['message' => 'Informe o texto da mensagem.'], 422);
        }

        if ($this->moderation->hasOffensiveContent($rawNewContent, $plainNewContent)) {
            return $this->moderationBlockedResponse();
        }

        $message->update([
            'content' => $newContent,
            'edited_at' => now(),
        ]);

        $userId = (int) ($ctx->userId ?? 0);
        $this->finishEditSession((int) $message->id, $userId);

        $message->load('attachments');
        $freshConversation = $conversation->fresh(['messages' => fn ($q) => $q->orderByDesc('id'), 'participants']);

        return response()->json([
            'message' => $this->serializeMessage($message, $ctx),
            'conversation' => $this->serializeConversation($freshConversation, $ctx),
            'counts' => $this->sectorCounts($ctx),
        ]);
    }

    /**
     * Exclui uma mensagem individual do próprio remetente dentro do tempo restante dos 30 segundos.
     */
    public function deleteMessage(Request $request, int $id, int $messageId): JsonResponse
    {
        $resolved = $this->resolveMutableMessage($request, $id, $messageId, true);
        if ($resolved instanceof JsonResponse) {
            return $resolved;
        }

        ['ctx' => $ctx, 'conversation' => $conversation, 'message' => $message] = $resolved;

        $deletedId = (int) $message->id;
        $userId = (int) ($ctx->userId ?? 0);
        Cache::forget($this->editActiveCacheKey($deletedId, $userId));
        Cache::forget($this->editPausedCacheKey($deletedId));

        MessageAttachment::where('message_id', $deletedId)->delete();
        $message->forceDelete();

        $conversation->touch();
        $freshConversation = $conversation->fresh(['messages' => fn ($q) => $q->orderByDesc('id'), 'participants']);

        return response()->json([
            'deleted' => true,
            'message_id' => $deletedId,
            'conversation' => $this->serializeConversation($freshConversation, $ctx),
            'counts' => $this->sectorCounts($ctx),
        ]);
    }

    /**
     * Valida autenticação, permissão, autoria e prazo de 30s (com suporte a pausa ativa durante edição).
     *
     * @return JsonResponse|array{ctx: GioAccessContext, conversation: Conversation, message: Message}
     */
    protected function resolveMutableMessage(
        Request $request,
        int $conversationId,
        int $messageId,
        bool $allowActiveEditSession = false,
        bool $enforceWindow = true
    ): JsonResponse|array {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }

        $conversation = Conversation::findOrFail($conversationId);
        if (!$ctx->canReply() || !$ctx->canOperateConversation($conversation)) {
            return $this->forbiddenResponse(
                'Acesso negado: você não tem permissão para alterar mensagens neste atendimento.'
            );
        }

        if ($conversation->status === 'concluido') {
            return response()->json([
                'message' => 'Este atendimento já foi concluído e não permite alterações em mensagens.',
            ], 422);
        }

        $message = Message::where('conversation_id', $conversation->id)->findOrFail($messageId);
        $msgUserId = (int) $message->user_id;

        if ($msgUserId === 0) {
            return $this->forbiddenResponse('Registros de auditoria do sistema não podem ser editados ou excluídos.');
        }

        $isOwner = $ctx->isEmpresa() ? $msgUserId === 999 : $msgUserId === 1;
        if (!$isOwner) {
            return $this->forbiddenResponse('Você só pode editar ou excluir suas próprias mensagens.');
        }

        if ($enforceWindow) {
            $userId = (int) ($ctx->userId ?? 0);
            $hasActiveSession = $allowActiveEditSession && is_array(Cache::get($this->editActiveCacheKey((int) $message->id, $userId)));
            if (!$hasActiveSession) {
                $window = $this->getRemainingEditWindow($message, $userId);
                if ($window['remaining'] <= 0) {
                    return response()->json([
                        'message' => 'O prazo de 30 segundos para editar ou excluir esta mensagem já expirou.',
                    ], 422);
                }
            }
        }

        return [
            'ctx' => $ctx,
            'conversation' => $conversation,
            'message' => $message,
        ];
    }

    protected function editActiveCacheKey(int $messageId, int $userId): string
    {
        return "gio_msg_edit_active:{$messageId}:{$userId}";
    }

    protected function editPausedCacheKey(int $messageId): string
    {
        return "gio_msg_edit_paused:{$messageId}";
    }

    /**
     * @return array{remaining: int, paused: bool}
     */
    protected function getRemainingEditWindow(Message $message, ?int $userId = null): array
    {
        if ($userId !== null) {
            $active = Cache::get($this->editActiveCacheKey((int) $message->id, $userId));
            if (is_array($active)) {
                return [
                    'remaining' => max(0, (int) ($active['remaining_at_start'] ?? 0)),
                    'paused' => true,
                ];
            }
        }

        $pausedTotal = (int) Cache::get($this->editPausedCacheKey((int) $message->id), 0);
        $rawElapsed = $message->created_at ? max(0, now()->timestamp - $message->created_at->timestamp) : 999;
        $effectiveElapsed = max(0, $rawElapsed - $pausedTotal);
        $remaining = max(0, self::MESSAGE_EDIT_WINDOW_SECONDS - $effectiveElapsed);

        return [
            'remaining' => $remaining,
            'paused' => false,
        ];
    }

    protected function finishEditSession(int $messageId, int $userId): void
    {
        $active = Cache::pull($this->editActiveCacheKey($messageId, $userId));
        if (!is_array($active)) {
            return;
        }

        $startedAt = (int) ($active['started_at'] ?? now()->timestamp);
        $delta = max(0, now()->timestamp - $startedAt);
        $pausedKey = $this->editPausedCacheKey($messageId);
        $accumulated = (int) Cache::get($pausedKey, 0) + $delta;
        Cache::put($pausedKey, $accumulated, 3600);
    }

    /**
     * Encaminha atendimento entre setores SEIOP (bloqueado para Empresas).
     */
    public function forwardSector(Request $request, int $id): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }

        $conversation = Conversation::findOrFail($id);
        if (!$ctx->canForwardSector() || !$ctx->canOperateConversation($conversation)) {
            return $this->forbiddenResponse(
                $ctx->isForwardedOutHistory($conversation)
                    ? 'Este atendimento já foi encaminhado para outro setor e está disponível apenas para consulta no histórico.'
                    : 'Acesso negado: apenas servidores autorizados do setor responsável podem encaminhar este atendimento.'
            );
        }

        $validated = $request->validate([
            'target_sector' => 'required|string|in:subfisco,financas,projetos,juridico,protocolo',
            'reason' => 'required|string|max:1000',
        ]);

        if ($this->moderation->hasOffensiveContent($validated['reason'])) {
            return $this->moderationBlockedResponse();
        }

        $origem = strtoupper((string) $conversation->current_sector);
        $destinoNome = self::SECTORS[$validated['target_sector']]['nome'] ?? strtoupper($validated['target_sector']);

        $history = $conversation->forwarding_history ?: [];
        $history[] = [
            'id' => 'enc-' . time(),
            'from_sector' => $origem,
            'to_sector' => $validated['target_sector'],
            'date_time' => date('d/m/Y H:i'),
            'attendant_name' => "Atendente {$origem}",
            'reason' => $validated['reason'],
        ];

        $conversation->update([
            'current_sector' => $validated['target_sector'],
            'status' => 'encaminhado',
            'forwarding_history' => $history,
        ]);

        $auditMsg = Message::create([
            'conversation_id' => $conversation->id,
            'user_id' => 0,
            'author_name' => 'GIO Empresas',
            'author_role' => 'Auditoria SEIOP',
            'content' => "Atendimento transferido pela {$origem} para {$destinoNome}.\nMotivo: \"{$validated['reason']}\"",
        ]);

        $this->markConversationRead($conversation, $ctx, (int) $auditMsg->id);
        $freshConversation = $conversation->fresh(['messages' => fn ($q) => $q->orderByDesc('id'), 'participants']);

        return response()->json([
            'conversation' => $this->serializeConversation($freshConversation, $ctx),
            'audit_message' => $this->serializeMessage($auditMsg, $ctx, $freshConversation),
            'counts' => $this->sectorCounts($ctx),
        ]);
    }

    /**
     * Encerra / conclui atendimento (bloqueado para Empresas).
     */
    public function closeTicket(Request $request, int $id): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }

        $conversation = Conversation::findOrFail($id);
        if (!$ctx->canCloseTicket() || !$ctx->canOperateConversation($conversation)) {
            return $this->forbiddenResponse(
                $ctx->isForwardedOutHistory($conversation)
                    ? 'Este atendimento já foi encaminhado para outro setor e não pode ser concluído fora do setor responsável.'
                    : 'Acesso negado: apenas servidores autorizados do setor responsável podem concluir este atendimento.'
            );
        }

        $validated = $request->validate([
            'resolution_notes' => 'nullable|string|max:1000',
            'conclusion_status' => 'nullable|string|in:' . implode(',', array_keys(self::CONCLUSION_STATUSES)),
        ]);

        if ($this->moderation->hasOffensiveContent($validated['resolution_notes'] ?? null)) {
            return $this->moderationBlockedResponse();
        }

        $setor = strtoupper((string) $conversation->current_sector);
        $conclusionStatus = (string) ($validated['conclusion_status'] ?? 'concluido_sucesso');
        if (!isset(self::CONCLUSION_STATUSES[$conclusionStatus])) {
            $conclusionStatus = 'concluido_sucesso';
        }
        $conclusionLabel = self::CONCLUSION_STATUSES[$conclusionStatus]['label'];
        $notes = trim((string) ($validated['resolution_notes'] ?? ''))
            ?: 'Demanda atendida e orientações prestadas à empresa contratada.';

        $conversation->update([
            'status' => 'concluido',
            'conclusion_status' => $conclusionStatus,
        ]);

        $auditMsg = Message::create([
            'conversation_id' => $conversation->id,
            'user_id' => 0,
            'author_name' => 'GIO Empresas',
            'author_role' => 'Auditoria SEIOP',
            'content' => "Atendimento concluído pelo setor {$setor} — Status: {$conclusionLabel}.\nDespacho final: {$notes}",
        ]);

        $this->markConversationRead($conversation, $ctx, (int) $auditMsg->id);
        $freshConversation = $conversation->fresh(['messages' => fn ($q) => $q->orderByDesc('id'), 'participants']);

        return response()->json([
            'conversation' => $this->serializeConversation($freshConversation, $ctx),
            'audit_message' => $this->serializeMessage($auditMsg, $ctx, $freshConversation),
            'counts' => $this->sectorCounts($ctx),
        ]);
    }

    /**
     * Move um chat inativo (concluído ou sem movimentação) ou conversa sem mensagens para a Lixeira (Admin).
     */
    public function trashConversation(Request $request, int $id): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }
        if (!$ctx->canDeleteInactiveConversation()) {
            return $this->forbiddenResponse(
                'Acesso negado: apenas administradores podem mover chats inativos ou sem mensagens para a lixeira.'
            );
        }

        $conversation = Conversation::with(['messages' => fn ($q) => $q->orderByDesc('id')])->findOrFail($id);
        $eligibility = $this->evaluateTrashEligibility($conversation);
        if (!$eligibility['eligible']) {
            return response()->json([
                'message' => 'Apenas chats inativos (concluídos ou sem movimentação) e conversas sem mensagens podem ser movidos para a lixeira.',
            ], 422);
        }

        $conversation->delete();

        return response()->json([
            'trashed' => true,
            'conversation_id' => $conversation->id,
            'reason' => $eligibility['reason'],
            'counts' => $this->sectorCounts($ctx),
        ]);
    }

    /**
     * Restaura uma conversa da Lixeira para a fila original (exclusivo para Admin).
     */
    public function restoreConversation(Request $request, int $id): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }
        if (!$ctx->canDeleteInactiveConversation()) {
            return $this->forbiddenResponse(
                'Acesso negado: apenas administradores podem restaurar atendimentos da lixeira.'
            );
        }

        $conversation = Conversation::onlyTrashed()->findOrFail($id);
        $conversation->restore();

        $messages = Message::with('attachments')
            ->where('conversation_id', $conversation->id)
            ->oldest()
            ->get();
        $freshConversation = $conversation->fresh(['messages' => fn ($q) => $q->orderByDesc('id'), 'participants']);

        return response()->json([
            'restored' => true,
            'conversation' => $this->serializeConversation($freshConversation, $ctx),
            'messages' => $messages->map(fn (Message $m) => $this->serializeMessage($m, $ctx, $freshConversation))->values(),
            'counts' => $this->sectorCounts($ctx),
        ]);
    }

    /**
     * Exclusão permanente desativada para preservar o histórico oficial dos atendimentos.
     */
    public function forceDeleteConversation(Request $request, int $id): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }

        return $this->forbiddenResponse(
            'A opção de excluir permanentemente foi desativada para preservar o histórico oficial dos atendimentos.'
        );
    }

    /**
     * Opção de limpar conversa desativada para preservar o histórico oficial dos atendimentos.
     */
    public function clearConversation(Request $request, int $id): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }

        return $this->forbiddenResponse(
            'A opção de limpar conversa foi desativada para preservar o histórico oficial dos atendimentos.'
        );
    }

    /**
     * Exclusão em massa de conversas desativada para preservar o histórico de protocolos.
     */
    public function clearAll(Request $request): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }

        return $this->forbiddenResponse(
            'A exclusão de conversas inteiras está desativada para preservar o histórico dos atendimentos.'
        );
    }

    /**
     * Status da conexão com o PostgreSQL e API do GIO.
     */
    public function gioStatus(Request $request): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }

        $allApps = $this->gioService->getEcosystemApps();
        $authorizedApps = array_values(array_filter(
            $allApps,
            fn (array $app) => in_array($app['slug'], $ctx->authorizedAppSlugs, true)
        ));

        return response()->json([
            'access' => $ctx->toArray(),
            'gio' => $this->buildScopedGioSummary($ctx, true),
            'ecosystem_apps' => $authorizedApps,
        ]);
    }

    /**
     * Retorna resumo de integração GIO mascarando métricas globais para o perfil Empresa.
     */
    protected function buildScopedGioSummary(GioAccessContext $ctx, bool $forceRefresh = false): array
    {
        $gioSummary = $this->gioService->getIntegrationSummary($forceRefresh);

        if ($ctx->isEmpresa()) {
            $ownProjectsCount = $ctx->empresaId
                ? count($this->gioService->getCompanyProjects($ctx->empresaId))
                : 0;
            $gioSummary['portal_url'] = '';
            $gioSummary['api']['portal_url'] = '';
            $gioSummary['api']['url'] = '';
            $gioSummary['database']['host'] = '';
            $gioSummary['database']['database'] = '';
            $gioSummary['stats'] = [
                'total_empresas' => 1,
                'total_projetos' => $ownProjectsCount,
                'total_contratos' => $ownProjectsCount,
                'total_municipios' => 0,
                'live' => $gioSummary['database']['connected'],
            ];
        }

        return $gioSummary;
    }

    /**
     * Lista paginada e filtrável por tópico de empresas do GIO (restrito a SUBFISCO, Auditor e Admin).
     */
    public function gioCompanies(Request $request): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }
        if (!$ctx->canViewCompaniesDirectory()) {
            return $this->forbiddenResponse(
                'Acesso restrito: empresas não podem visualizar o cadastro ou atendimentos de outras empresas.'
            );
        }

        $search = (string) $request->query('q', '');
        $page = max(1, (int) $request->query('page', 1));
        $perPage = min(500, max(6, (int) $request->query('per_page', 24)));
        $filters = [
            'municipio' => (string) $request->query('municipio', ''),
            'fase' => (string) $request->query('fase', ''),
            'com_obras' => (string) $request->query('com_obras', 'todos'),
            'com_contratos' => (string) $request->query('com_contratos', 'todos'),
            'com_chat' => (string) $request->query('com_chat', 'todos'),
            'setor_chat' => (string) $request->query('setor_chat', 'todos'),
            'conclusao_chat' => (string) $request->query('conclusao_chat', 'todos'),
            'ordenar' => (string) $request->query('ordenar', 'obras_desc'),
        ];

        return response()->json($this->gioService->listCompanies($search, $page, $perPage, $filters, $ctx));
    }

    /**
     * Dashboard interativo consolidado da aba "Empresas do GIO" (restrito a SUBFISCO, Auditor e Admin).
     */
    public function gioCompaniesDashboard(Request $request): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }
        if (!$ctx->canViewCompaniesDirectory()) {
            return $this->forbiddenResponse(
                'Acesso restrito: apenas servidores autorizados podem acessar o painel analítico de empresas.'
            );
        }

        return response()->json($this->gioService->getCompaniesDashboardAnalytics($ctx));
    }

    /**
     * Obras e contratos vinculados a uma empresa do GIO (Empresa só acessa o próprio ID).
     */
    public function gioCompanyProjects(Request $request, int $empresaId): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }
        if ($ctx->isEmpresa() && $ctx->empresaId !== $empresaId) {
            return $this->forbiddenResponse(
                'Acesso negado: sua empresa só pode consultar obras vinculadas ao próprio cadastro.'
            );
        }

        $projects = $this->gioService->getCompanyProjects($empresaId);
        if ($ctx->isEmpresa()) {
            $projects = array_map(function (array $p) {
                $p['portal_obra_url'] = null;
                return $p;
            }, $projects);
        }

        return response()->json([
            'projects' => $projects,
        ]);
    }

    /**
     * Lista paginada de obras & contratos do GIO (restrito a servidores internos; aplica escopo de grupos do GIO).
     */
    public function gioProjects(Request $request): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }
        if (!$ctx->canViewAllProjects()) {
            return $this->forbiddenResponse(
                'Acesso restrito: empresas cadastradas utilizam exclusivamente o canal de atendimento com a SUBFISCO.'
            );
        }

        $search = (string) $request->query('q', '');
        $page = max(1, (int) $request->query('page', 1));
        $perPage = min(50, max(5, (int) $request->query('per_page', 20)));

        $result = $this->gioService->listProjects(
            $search,
            $page,
            $perPage,
            null,
            $ctx->allowedGroupIds,
            $ctx->userId,
        );

        $result['data'] = $this->attachActiveConversationsToProjects($result['data'] ?? [], $ctx);

        return response()->json($result);
    }

    /**
     * Anexa informações de chat em andamento (ativo, não concluído e não excluído)
     * apenas às obras/contratos que realmente possuem atendimento aberto no escopo do usuário.
     *
     * @param list<array<string, mixed>> $projects
     * @return list<array<string, mixed>>
     */
    protected function attachActiveConversationsToProjects(array $projects, GioAccessContext $ctx): array
    {
        if (empty($projects)) {
            return [];
        }

        $obraIds = array_values(array_unique(array_filter(
            array_map(fn (array $p) => isset($p['id_obra']) ? (int) $p['id_obra'] : null, $projects)
        )));
        $empresaIds = array_values(array_unique(array_filter(
            array_map(fn (array $p) => isset($p['id_empresa']) ? (int) $p['id_empresa'] : null, $projects)
        )));

        $activeQuery = $ctx->applyConversationScope(
            Conversation::query()
                ->where(function ($q) {
                    $q->whereNull('status')->orWhere('status', '!=', 'concluido');
                })
                ->where(function ($q) use ($obraIds, $empresaIds) {
                    if (!empty($obraIds)) {
                        $q->whereIn('obra_id', $obraIds);
                    }
                    if (!empty($empresaIds)) {
                        $q->orWhere(function ($sub) use ($empresaIds) {
                            $sub->whereNull('obra_id')
                                ->whereIn('gio_empresa_id', $empresaIds)
                                ->whereNotNull('processo_sei');
                        });
                    }
                })
                ->latest('updated_at')
        );

        $activeConversations = $activeQuery->get([
            'id',
            'obra_id',
            'gio_empresa_id',
            'processo_sei',
            'protocol',
            'current_sector',
        ]);

        $byObraId = [];
        $byEmpresaSei = [];
        foreach ($activeConversations as $conv) {
            if ($conv->obra_id !== null && !isset($byObraId[(int) $conv->obra_id])) {
                $byObraId[(int) $conv->obra_id] = $conv;
            }
            if ($conv->gio_empresa_id !== null && $conv->processo_sei) {
                $seiNorm = mb_strtolower(trim((string) $conv->processo_sei));
                $empKey = (int) $conv->gio_empresa_id;
                if ($seiNorm !== '') {
                    $byEmpresaSei[$empKey][$seiNorm] ??= $conv;
                }
            }
        }

        return array_map(function (array $project) use ($byObraId, $byEmpresaSei) {
            $obraId = isset($project['id_obra']) ? (int) $project['id_obra'] : null;
            $empresaId = isset($project['id_empresa']) ? (int) $project['id_empresa'] : null;

            $matched = ($obraId !== null && isset($byObraId[$obraId])) ? $byObraId[$obraId] : null;

            if ($matched === null && $empresaId !== null && isset($byEmpresaSei[$empresaId])) {
                $sei = mb_strtolower(trim((string) ($project['processo_sei'] ?? '')));
                $contrato = mb_strtolower(trim((string) ($project['numero_contrato'] ?? '')));
                foreach ($byEmpresaSei[$empresaId] as $convSei => $conv) {
                    if (
                        ($sei !== '' && (str_contains($convSei, $sei) || str_contains($sei, $convSei))) ||
                        ($contrato !== '' && str_contains($convSei, $contrato))
                    ) {
                        $matched = $conv;
                        break;
                    }
                }
            }

            $project['active_conversation_id'] = $matched ? (int) $matched->id : null;
            $project['active_conversation_protocol'] = $matched?->protocol;
            $project['active_conversation_sector'] = $matched?->current_sector;

            return $project;
        }, $projects);
    }

    /**
     * Busca contratos do GIO (restrito a servidores internos; aplica escopo de grupos do GIO).
     */
    public function gioContracts(Request $request): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }
        if (!$ctx->canViewAllProjects()) {
            return $this->forbiddenResponse(
                'Acesso restrito: empresas cadastradas utilizam exclusivamente o canal de atendimento com a SUBFISCO.'
            );
        }

        $term = (string) $request->query('q', '');

        return response()->json([
            'results' => array_values($this->gioService->searchContracts(
                $term,
                null,
                $ctx->allowedGroupIds,
                $ctx->userId,
            )),
        ]);
    }

    /**
     * Visualização/download seguro de anexo — exige permissão sobre o atendimento dono do arquivo.
     */
    public function downloadAttachment(Request $request, int $id): BinaryFileResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            abort(401, 'Sessão GIO necessária para acessar anexos.');
        }

        $attachment = MessageAttachment::with('message.conversation')->findOrFail($id);
        $conversation = $attachment->message?->conversation;

        if (!$conversation || !$ctx->canViewConversation($conversation)) {
            abort(403, 'Acesso negado: você não tem permissão para acessar este anexo.');
        }

        $fullPath = storage_path('app/public/' . $attachment->file_path);
        if (!file_exists($fullPath)) {
            abort(404, 'Arquivo não localizado no servidor.');
        }

        return response()->file($fullPath, [
            'Content-Disposition' => 'inline; filename="' . $attachment->file_name . '"',
        ]);
    }

    protected function queryConversations(
        GioAccessContext $ctx,
        string $filtroSetor,
        string $busca,
        string $filtroStatus = 'ativos',
        string $filtroConclusao = ''
    ): array {
        if ($filtroStatus === 'lixeira') {
            if (!$ctx->canViewTrash()) {
                return [];
            }

            $query = Conversation::onlyTrashed()->with([
                'messages' => fn ($q) => $q->orderByDesc('id'),
                'participants',
            ])->latest('deleted_at');
        } else {
            $query = Conversation::with([
                'messages' => fn ($q) => $q->orderByDesc('id'),
                'participants',
            ])->latest('updated_at');

            // Aplica isolamento obrigatório de empresa / setor
            $ctx->applyConversationScope($query);

            if ($filtroStatus === 'concluidos') {
                $query->where('status', 'concluido');
                if ($filtroConclusao !== '' && $filtroConclusao !== 'todos' && isset(self::CONCLUSION_STATUSES[$filtroConclusao])) {
                    if ($filtroConclusao === 'concluido_sucesso') {
                        $query->where(function ($q) {
                            $q->where('conclusion_status', 'concluido_sucesso')
                                ->orWhereNull('conclusion_status');
                        });
                    } else {
                        $query->where('conclusion_status', $filtroConclusao);
                    }
                }
            } elseif ($filtroStatus === 'ativos' || $filtroStatus === 'aguardando') {
                $query->where(function ($q) {
                    $q->whereNull('status')->orWhere('status', '!=', 'concluido');
                });
            }
        }

        if ($filtroSetor !== '' && $filtroSetor !== 'todos' && $filtroStatus !== 'lixeira') {
            $query->where('current_sector', $filtroSetor);
        }

        if ($busca !== '') {
            $query->where(function ($q) use ($busca) {
                $q->where('title', 'like', "%{$busca}%")
                    ->orWhere('subtitle', 'like', "%{$busca}%")
                    ->orWhere('protocol', 'like', "%{$busca}%")
                    ->orWhere('processo_sei', 'like', "%{$busca}%")
                    ->orWhere('cnpj', 'like', "%{$busca}%")
                    ->orWhere('municipio', 'like', "%{$busca}%");
            });
        }

        $collection = $query->get();

        if ($filtroStatus === 'aguardando') {
            $collection = $collection->filter(fn (Conversation $c) => $this->isAwaitingReply($c));
        } elseif ($filtroStatus === 'nao_lidas') {
            $collection = $collection->filter(fn (Conversation $c) => $this->computeUnreadCount($c, $ctx) > 0);
        }

        return $collection
            ->map(fn (Conversation $c) => $this->serializeConversation($c, $ctx))
            ->values()
            ->all();
    }

    protected function sectorCounts(GioAccessContext $ctx): array
    {
        $scoped = $ctx->applyConversationScope(
            Conversation::with([
                'messages' => fn ($q) => $q->select('id', 'conversation_id', 'user_id')->orderByDesc('id'),
                'participants:id,conversation_id,user_id,last_read_message_id',
            ])
        )->get();

        $encaminhadosHistorico = 0;
        if ($ctx->canViewForwardedHistory()) {
            $encaminhadosHistorico = Conversation::query()
                ->whereNotIn('current_sector', $ctx->allowedSectors)
                ->whereNotNull('forwarding_history')
                ->where('forwarding_history', '!=', '[]')
                ->get(['id', 'current_sector', 'forwarding_history'])
                ->filter(fn (Conversation $c) => $ctx->isForwardedOutHistory($c))
                ->count();
        }

        $encaminhadasNoEscopo = $scoped
            ->filter(fn (Conversation $c) => is_array($c->forwarding_history) && count($c->forwarding_history) > 0)
            ->count();

        $counts = [
            'todos' => 0,
            'subfisco' => 0,
            'financas' => 0,
            'projetos' => 0,
            'juridico' => 0,
            'protocolo' => 0,
            'concluidos' => 0,
            'aguardando' => 0,
            'nao_lidas' => 0,
            'lixeira' => $ctx->canViewTrash() ? Conversation::onlyTrashed()->count() : 0,
            'encaminhados_historico' => $encaminhadosHistorico,
            'encaminhadas_total' => $encaminhadasNoEscopo + $encaminhadosHistorico,
        ];

        foreach ($scoped as $conv) {
            if ($this->computeUnreadCount($conv, $ctx) > 0) {
                $counts['nao_lidas']++;
            }

            if ($conv->status === 'concluido') {
                $counts['concluidos']++;
                continue;
            }

            $counts['todos']++;
            $sector = (string) ($conv->current_sector ?: 'subfisco');
            if (array_key_exists($sector, $counts)) {
                $counts[$sector]++;
            }

            if ($this->isAwaitingReply($conv)) {
                $counts['aguardando']++;
            }
        }

        return $counts;
    }

    protected function markConversationRead(Conversation $conversation, GioAccessContext $ctx, ?int $maxMessageId = null): void
    {
        if ($ctx->userId === null) {
            return;
        }

        if ($maxMessageId === null) {
            $maxMessageId = (int) (Message::where('conversation_id', $conversation->id)->max('id') ?? 0);
        }

        ConversationParticipant::updateOrCreate(
            [
                'conversation_id' => $conversation->id,
                'user_id' => $ctx->userId,
            ],
            [
                'role' => $ctx->profile,
                'last_read_at' => now(),
                'last_read_message_id' => $maxMessageId,
            ]
        );
    }

    protected function computeUnreadCount(Conversation $c, GioAccessContext $ctx): int
    {
        if ($ctx->userId === null) {
            return 0;
        }

        $participants = $c->relationLoaded('participants')
            ? $c->participants
            : $c->participants()->get();

        $participant = $participants->firstWhere('user_id', $ctx->userId);
        $lastReadId = (int) ($participant?->last_read_message_id ?? 0);

        $messages = $c->relationLoaded('messages')
            ? $c->messages
            : $c->messages()->orderByDesc('id')->get();

        $unread = 0;
        foreach ($messages as $m) {
            if ((int) $m->id <= $lastReadId) {
                continue;
            }

            $msgUserId = (int) $m->user_id;
            if ($ctx->isEmpresa()) {
                // Para empresa: respostas da equipe (1) ou registros de auditoria/encaminhamento após leitura anterior
                if ($msgUserId === 1 || ($msgUserId === 0 && $lastReadId > 0)) {
                    $unread++;
                }
            } else {
                // Para equipe SEIOP: mensagens enviadas pela empresa (999) ainda não lidas
                if ($msgUserId === 999) {
                    $unread++;
                }
            }
        }

        return $unread;
    }

    protected function isAwaitingReply(Conversation $c): bool
    {
        if ($c->status === 'concluido') {
            return false;
        }

        $messages = $c->relationLoaded('messages')
            ? $c->messages
            : $c->messages()->orderByDesc('id')->get();

        foreach ($messages as $m) {
            if ((int) $m->user_id !== 0) {
                return (int) $m->user_id === 999;
            }
        }

        return false;
    }

    /**
     * Verifica se o atendimento é elegível para envio à Lixeira pelo Administrador:
     * - Conversas sem mensagens de participantes (vazias ou apenas banner de sistema);
     * - Chats inativos (concluídos ou sem movimentação há mais de INACTIVE_CONVERSATION_DAYS dias).
     *
     * @return array{eligible: bool, reason: ?string}
     */
    protected function evaluateTrashEligibility(Conversation $c): array
    {
        $messages = $c->relationLoaded('messages')
            ? $c->messages
            : $c->messages()->orderByDesc('id')->get();

        $hasRealMessage = $messages->contains(fn (Message $m) => (int) $m->user_id !== 0);
        if (!$hasRealMessage) {
            return ['eligible' => true, 'reason' => 'Conversa sem mensagens'];
        }

        if ($c->status === 'concluido') {
            return ['eligible' => true, 'reason' => 'Chat inativo (concluído)'];
        }

        $lastMsg = $messages->first();
        $lastActivity = $lastMsg?->created_at ?? $c->updated_at ?? $c->created_at;
        if ($lastActivity && $lastActivity->lte(now()->subDays(self::INACTIVE_CONVERSATION_DAYS))) {
            return [
                'eligible' => true,
                'reason' => 'Chat inativo (sem movimentação há mais de ' . self::INACTIVE_CONVERSATION_DAYS . ' dias)',
            ];
        }

        return ['eligible' => false, 'reason' => null];
    }

    /**
     * Identifica o setor destino de uma mensagem de auditoria de transferência.
     */
    protected function resolveForwardingAuditTargetSector(Message $m, ?Conversation $conversation = null): ?string
    {
        if ((int) $m->user_id !== 0) {
            return null;
        }

        $content = (string) $m->content;
        if (!preg_match('/Atendimento transferido\b/i', $content)) {
            return null;
        }

        $firstLine = strtok($content, "\r\n") ?: $content;
        $lowerLine = mb_strtolower($firstLine);

        foreach (self::SECTORS as $key => $info) {
            $nomeLower = mb_strtolower($info['nome']);
            if (
                str_contains($lowerLine, "para {$nomeLower}") ||
                str_contains($lowerLine, "para o setor {$key}") ||
                str_contains($lowerLine, "para {$key}")
            ) {
                return $key;
            }
        }

        return $conversation?->current_sector ? strtolower((string) $conversation->current_sector) : null;
    }

    /**
     * Oculta a linha "Motivo: ..." nas mensagens de transferência para empresas e setores não responsáveis.
     */
    protected function sanitizeMessageContent(
        Message $m,
        ?GioAccessContext $ctx = null,
        ?Conversation $conversation = null
    ): string {
        $content = (string) $m->content;
        $targetSector = $this->resolveForwardingAuditTargetSector($m, $conversation);

        if ($targetSector === null) {
            return $content;
        }

        if ($ctx !== null && $ctx->canViewForwardingReason($targetSector)) {
            return $content;
        }

        $cleaned = preg_replace('/\r?\n\s*Motivo:.*$/s', '', $content);

        return trim($cleaned !== null ? $cleaned : $content);
    }

    /**
     * Filtra o campo `reason` da trilha de encaminhamentos para aparecer apenas ao setor responsável e administradores.
     *
     * @return list<array<string, mixed>>
     */
    protected function sanitizeForwardingHistory(Conversation $c, ?GioAccessContext $ctx = null): array
    {
        $rawHistory = is_array($c->forwarding_history) ? $c->forwarding_history : [];

        return array_values(array_map(function ($entry) use ($c, $ctx) {
            if (!is_array($entry)) {
                return $entry;
            }

            $targetSector = strtolower(trim((string) ($entry['to_sector'] ?? $c->current_sector ?? '')));
            if ($ctx === null || !$ctx->canViewForwardingReason($targetSector)) {
                $entry['reason'] = null;
            }

            return $entry;
        }, $rawHistory));
    }

    protected function serializeConversation(Conversation $c, ?GioAccessContext $ctx = null): array
    {
        $lastMessage = $c->relationLoaded('messages') ? $c->messages->first() : $c->messages()->orderByDesc('id')->first();
        $portalUrl = rtrim((string) config('services.gio.portal_url', env('GIO_PORTAL_URL', 'https://subtsi.obras.rj.gov.br')), '/');
        $isTrashed = $c->trashed();
        $trashEval = (!$isTrashed && $ctx?->canDeleteInactiveConversation())
            ? $this->evaluateTrashEligibility($c)
            : ['eligible' => false, 'reason' => null];
        $conclusionStatusKey = $c->status === 'concluido'
            ? (($c->conclusion_status && isset(self::CONCLUSION_STATUSES[$c->conclusion_status]))
                ? (string) $c->conclusion_status
                : 'concluido_sucesso')
            : null;
        $conclusionStatusLabel = $conclusionStatusKey !== null
            ? self::CONCLUSION_STATUSES[$conclusionStatusKey]['label']
            : null;

        return [
            'id' => $c->id,
            'type' => $c->type,
            'title' => $c->title,
            'subtitle' => $c->subtitle,
            'description' => $c->description,
            'obra_id' => $c->obra_id,
            'gio_empresa_id' => $c->gio_empresa_id,
            'cnpj' => $c->cnpj,
            'municipio' => $c->municipio,
            'portal_obra_url' => ($c->obra_id && !$ctx?->isEmpresa()) ? "{$portalUrl}/projetos/{$c->obra_id}" : null,
            'protocol' => $c->protocol,
            'current_sector' => $c->current_sector ?: 'subfisco',
            'status' => $c->status ?: 'triagem_subfisco',
            'conclusion_status' => $conclusionStatusKey,
            'conclusion_status_label' => $conclusionStatusLabel,
            'processo_sei' => $c->processo_sei,
            'forwarding_history' => $this->sanitizeForwardingHistory($c, $ctx),
            'unread_count' => ($ctx && !$isTrashed && !$ctx->isForwardedOutHistory($c)) ? $this->computeUnreadCount($c, $ctx) : 0,
            'awaiting_reply' => !$isTrashed && !($ctx?->isForwardedOutHistory($c) ?? false) && $this->isAwaitingReply($c),
            'is_trashed' => $isTrashed,
            'forwarded_out_history' => $ctx ? $ctx->isForwardedOutHistory($c) : false,
            'read_only_for_viewer' => $ctx ? $ctx->isConversationReadOnly($c) : false,
            'can_move_to_trash' => $trashEval['eligible'],
            'trash_reason' => $trashEval['reason'],
            'deleted_at' => $c->deleted_at?->toIso8601String(),
            'deleted_at_formatted' => $c->deleted_at?->format('d/m/Y H:i'),
            'created_at' => $c->created_at?->toIso8601String(),
            'created_at_formatted' => $c->created_at?->format('d/m/Y H:i'),
            'updated_at' => $c->updated_at?->toIso8601String(),
            'last_message' => $lastMessage ? [
                'content' => $this->htmlSanitizer->toPlainText($this->sanitizeMessageContent($lastMessage, $ctx, $c)),
                'author_name' => $lastMessage->author_name,
                'time' => $lastMessage->created_at?->format('H:i'),
            ] : null,
        ];
    }

    protected function serializeMessage(
        Message $m,
        ?GioAccessContext $ctx = null,
        ?Conversation $conversation = null
    ): array {
        $window = $this->getRemainingEditWindow($m, $ctx?->userId);

        return [
            'id' => $m->id,
            'conversation_id' => $m->conversation_id,
            'user_id' => (int) $m->user_id,
            'author_name' => $m->author_name,
            'author_role' => $m->author_role,
            'content' => $this->sanitizeMessageContent($m, $ctx, $conversation),
            'created_at' => $m->created_at?->toIso8601String(),
            'edited_at' => $m->edited_at?->toIso8601String(),
            'is_edited' => $m->edited_at !== null,
            'edit_remaining_seconds' => $window['remaining'],
            'edit_paused' => $window['paused'],
            'time' => $m->created_at?->format('H:i'),
            'date_time' => $m->created_at?->format('d/m/Y H:i'),
            'attachments' => $m->attachments->map(fn (MessageAttachment $a) => [
                'id' => $a->id,
                'file_name' => $a->file_name,
                'file_type' => $a->file_type,
                'file_size' => $a->file_size,
                'url' => route('chat.attachment.download', $a->id),
            ])->values()->all(),
        ];
    }

    protected function storeAttachment(Message $message, $file): void
    {
        $fileName = $file->getClientOriginalName();
        $fileSize = round($file->getSize() / 1024, 1) . ' KB';
        $path = $file->store('chat_attachments', 'public');

        $message->attachments()->create([
            'file_name' => $fileName,
            'file_type' => $file->getClientOriginalExtension(),
            'file_size' => $fileSize,
            'file_path' => $path,
        ]);
    }
}
