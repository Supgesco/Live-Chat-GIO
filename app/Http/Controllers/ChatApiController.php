<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\Conversation;
use App\Models\Message;
use App\Models\MessageAttachment;
use App\Services\GioAccessService;
use App\Services\GioIntegrationService;
use App\Support\GioAccessContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ChatApiController extends Controller
{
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

    public function __construct(
        protected GioIntegrationService $gioService,
        protected GioAccessService $accessService,
    ) {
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

        $conversations = $this->queryConversations($ctx, $filtroSetor, $busca, $filtroStatus);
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

        return response()->json([
            'conversations' => $this->queryConversations($ctx, $filtroSetor, $busca, $filtroStatus),
            'counts' => $this->sectorCounts($ctx),
        ]);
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

        $conversation = Conversation::findOrFail($id);
        if (!$ctx->canViewConversation($conversation)) {
            return $this->forbiddenResponse(
                'Acesso negado: você não tem permissão para visualizar este atendimento.'
            );
        }

        $messages = Message::with('attachments')
            ->where('conversation_id', $conversation->id)
            ->oldest()
            ->get()
            ->map(fn (Message $m) => $this->serializeMessage($m));

        return response()->json([
            'conversation' => $this->serializeConversation($conversation),
            'messages' => $messages,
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

        $protocol = 'EMP-' . date('Y') . '-' . str_pad((string) random_int(10000, 99999), 5, '0', STR_PAD_LEFT);
        $contactPerson = trim((string) ($validated['contact_person'] ?? '')) ?: 'Representante';
        $subject = trim((string) ($validated['subject'] ?? '')) ?: 'Atendimento Online';
        $municipio = trim((string) ($validated['municipio'] ?? ''));

        $processoSei = trim((string) ($validated['processo_sei'] ?? '')) ?: null;

        $descParts = [
            'CNPJ: ' . $cnpjFormatted,
            'SEI/Contrato: ' . ($processoSei ?: 'Não informado'),
        ];
        if ($municipio !== '') {
            $descParts[] = 'Município: ' . $municipio;
        }

        $conversation = Conversation::create([
            'type' => !empty($validated['obra_id']) ? 'obra' : 'direta',
            'title' => $companyName,
            'subtitle' => "{$contactPerson} • {$subject}",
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
            'content' => "Protocolo #{$protocol} gerado.\nO primeiro contato da empresa {$companyName} foi recebido pela SUBFISCO. A equipe realizará a triagem inicial e prestará as orientações técnicas ou encaminhará ao setor competente (Finanças, Projetos, Jurídico ou Protocolo).",
        ]);

        $companyMsg = Message::create([
            'conversation_id' => $conversation->id,
            'user_id' => 999,
            'author_name' => "{$contactPerson} ({$companyName})",
            'author_role' => 'Empresa Contratada',
            'content' => $validated['message'],
        ]);

        if ($request->hasFile('attachment')) {
            $this->storeAttachment($companyMsg, $request->file('attachment'));
        }

        $messages = Message::with('attachments')
            ->where('conversation_id', $conversation->id)
            ->oldest()
            ->get()
            ->map(fn (Message $m) => $this->serializeMessage($m));

        return response()->json([
            'conversation' => $this->serializeConversation($conversation->fresh()),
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
        if (!$ctx->canReply() || !$ctx->canViewConversation($conversation)) {
            return $this->forbiddenResponse(
                $ctx->isReadOnly()
                    ? 'Acesso somente leitura: seu perfil no GIO não permite enviar mensagens.'
                    : 'Acesso negado: você não tem permissão para enviar mensagens neste atendimento.'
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

        if (empty(trim((string) ($validated['content'] ?? ''))) && !$request->hasFile('attachment')) {
            return response()->json(['message' => 'Informe uma mensagem ou anexe um arquivo.'], 422);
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
            'content' => trim((string) ($validated['content'] ?? ''))
                ?: ($asCompany ? 'Documento enviado pela empresa.' : 'Arquivo enviado pelo atendente.'),
        ]);

        if ($request->hasFile('attachment')) {
            $this->storeAttachment($message, $request->file('attachment'));
        }

        $conversation->touch();
        $message->load('attachments');

        return response()->json([
            'message' => $this->serializeMessage($message),
            'conversation' => $this->serializeConversation($conversation->fresh()),
        ], 201);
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
        if (!$ctx->canForwardSector() || !$ctx->canViewConversation($conversation)) {
            return $this->forbiddenResponse(
                'Acesso negado: apenas servidores autorizados da SEIOP podem encaminhar atendimentos entre setores.'
            );
        }

        $validated = $request->validate([
            'target_sector' => 'required|string|in:subfisco,financas,projetos,juridico,protocolo',
            'reason' => 'required|string|max:1000',
        ]);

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

        return response()->json([
            'conversation' => $this->serializeConversation($conversation->fresh()),
            'audit_message' => $this->serializeMessage($auditMsg),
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
        if (!$ctx->canCloseTicket() || !$ctx->canViewConversation($conversation)) {
            return $this->forbiddenResponse(
                'Acesso negado: apenas servidores autorizados podem concluir atendimentos.'
            );
        }

        $validated = $request->validate([
            'resolution_notes' => 'nullable|string|max:1000',
        ]);

        $setor = strtoupper((string) $conversation->current_sector);
        $notes = trim((string) ($validated['resolution_notes'] ?? ''))
            ?: 'Demanda atendida e orientações prestadas à empresa contratada.';

        $conversation->update([
            'status' => 'concluido',
        ]);

        $auditMsg = Message::create([
            'conversation_id' => $conversation->id,
            'user_id' => 0,
            'author_name' => 'GIO Empresas',
            'author_role' => 'Auditoria SEIOP',
            'content' => "Atendimento concluído pelo setor {$setor}.\nDespacho final: {$notes}",
        ]);

        return response()->json([
            'conversation' => $this->serializeConversation($conversation->fresh()),
            'audit_message' => $this->serializeMessage($auditMsg),
            'counts' => $this->sectorCounts($ctx),
        ]);
    }

    /**
     * Limpa uma conversa específica (mensagens ou exclusão completa).
     * Permitido exclusivamente para SUBFISCO e Administrador GIO.
     */
    public function clearConversation(Request $request, int $id): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }

        $conversation = Conversation::findOrFail($id);
        if (!$ctx->canClearConversation() || !$ctx->canViewConversation($conversation)) {
            return $this->forbiddenResponse(
                'Acesso negado: apenas a SUBFISCO ou administradores do GIO podem limpar conversas.'
            );
        }

        $validated = $request->validate([
            'mode' => 'nullable|string|in:messages,delete',
        ]);
        $mode = (string) ($validated['mode'] ?? 'messages');

        $messageIds = Message::withTrashed()
            ->where('conversation_id', $conversation->id)
            ->pluck('id');

        if ($messageIds->isNotEmpty()) {
            MessageAttachment::whereIn('message_id', $messageIds)->delete();
            Message::withTrashed()->where('conversation_id', $conversation->id)->forceDelete();
        }

        if ($mode === 'delete') {
            $conversationId = $conversation->id;
            $conversation->forceDelete();

            return response()->json([
                'mode' => 'delete',
                'deleted' => true,
                'conversation_id' => $conversationId,
                'conversation' => null,
                'messages' => [],
                'counts' => $this->sectorCounts($ctx),
            ]);
        }

        $conversation->touch();

        return response()->json([
            'mode' => 'messages',
            'deleted' => false,
            'conversation_id' => $conversation->id,
            'conversation' => $this->serializeConversation($conversation->fresh()),
            'messages' => [],
            'counts' => $this->sectorCounts($ctx),
        ]);
    }

    /**
     * Limpa todos os atendimentos (permitido exclusivamente para SUBFISCO e Administrador GIO).
     */
    public function clearAll(Request $request): JsonResponse
    {
        $ctx = $this->accessService->resolve($request);
        if (!$ctx->authenticated) {
            return $this->unauthorizedResponse();
        }
        if (!$ctx->canClearAll()) {
            return $this->forbiddenResponse(
                'Acesso negado: apenas a SUBFISCO ou administradores do GIO podem limpar atendimentos.'
            );
        }

        MessageAttachment::truncate();
        Message::truncate();
        Conversation::truncate();

        return response()->json([
            'conversations' => [],
            'counts' => $this->sectorCounts($ctx),
        ]);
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
     * Lista paginada de empresas do GIO (restrito a SUBFISCO e Admin — bloqueado para Empresas).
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
        $perPage = min(100, max(6, (int) $request->query('per_page', 24)));

        return response()->json($this->gioService->listCompanies($search, $page, $perPage));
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

        return response()->json([
            'projects' => $this->gioService->getCompanyProjects($empresaId),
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

        return response()->json($this->gioService->listProjects(
            $search,
            $page,
            $perPage,
            null,
            $ctx->allowedGroupIds,
            $ctx->userId,
        ));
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
        string $filtroStatus = 'ativos'
    ): array {
        $query = Conversation::with(['messages' => fn ($q) => $q->latest()->limit(1)])->latest('updated_at');

        // Aplica isolamento obrigatório de empresa / setor
        $ctx->applyConversationScope($query);

        if ($filtroStatus === 'concluidos') {
            $query->where('status', 'concluido');
        } elseif ($filtroStatus === 'ativos') {
            $query->where(function ($q) {
                $q->whereNull('status')->orWhere('status', '!=', 'concluido');
            });
        }

        if ($filtroSetor !== '' && $filtroSetor !== 'todos') {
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

        return $query->get()
            ->map(fn (Conversation $c) => $this->serializeConversation($c))
            ->values()
            ->all();
    }

    protected function sectorCounts(GioAccessContext $ctx): array
    {
        $ativos = fn () => $ctx->applyConversationScope(Conversation::query())
            ->where(function ($q) {
                $q->whereNull('status')->orWhere('status', '!=', 'concluido');
            });
        $concluidos = fn () => $ctx->applyConversationScope(Conversation::query())
            ->where('status', 'concluido');

        return [
            'todos' => $ativos()->count(),
            'subfisco' => $ativos()->where('current_sector', 'subfisco')->count(),
            'financas' => $ativos()->where('current_sector', 'financas')->count(),
            'projetos' => $ativos()->where('current_sector', 'projetos')->count(),
            'juridico' => $ativos()->where('current_sector', 'juridico')->count(),
            'protocolo' => $ativos()->where('current_sector', 'protocolo')->count(),
            'concluidos' => $concluidos()->count(),
        ];
    }

    protected function serializeConversation(Conversation $c): array
    {
        $lastMessage = $c->relationLoaded('messages') ? $c->messages->first() : $c->messages()->latest()->first();
        $portalUrl = rtrim((string) config('services.gio.portal_url', env('GIO_PORTAL_URL', 'https://subtsi.obras.rj.gov.br')), '/');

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
            'portal_obra_url' => $c->obra_id ? "{$portalUrl}/projetos/{$c->obra_id}" : null,
            'protocol' => $c->protocol,
            'current_sector' => $c->current_sector ?: 'subfisco',
            'status' => $c->status ?: 'triagem_subfisco',
            'processo_sei' => $c->processo_sei,
            'forwarding_history' => $c->forwarding_history ?: [],
            'created_at' => $c->created_at?->toIso8601String(),
            'created_at_formatted' => $c->created_at?->format('d/m/Y H:i'),
            'updated_at' => $c->updated_at?->toIso8601String(),
            'last_message' => $lastMessage ? [
                'content' => $lastMessage->content,
                'author_name' => $lastMessage->author_name,
                'time' => $lastMessage->created_at?->format('H:i'),
            ] : null,
        ];
    }

    protected function serializeMessage(Message $m): array
    {
        return [
            'id' => $m->id,
            'conversation_id' => $m->conversation_id,
            'user_id' => (int) $m->user_id,
            'author_name' => $m->author_name,
            'author_role' => $m->author_role,
            'content' => $m->content,
            'created_at' => $m->created_at?->toIso8601String(),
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
