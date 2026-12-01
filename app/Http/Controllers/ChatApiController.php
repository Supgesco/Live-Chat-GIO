<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\Conversation;
use App\Models\Message;
use App\Models\MessageAttachment;
use App\Services\GioIntegrationService;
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
        protected GioIntegrationService $gioService
    ) {
    }

    /**
     * Retorna estado inicial consolidado para a SPA React (conversas, contagens, setores, status GIO e apps do ecossistema).
     */
    public function bootstrap(Request $request): JsonResponse
    {
        $filtroSetor = (string) $request->query('setor', 'todos');
        $busca = trim((string) $request->query('busca', ''));

        $conversations = $this->queryConversations($filtroSetor, $busca);

        return response()->json([
            'conversations' => $conversations,
            'counts' => $this->sectorCounts(),
            'sectors' => self::SECTORS,
            'gio' => $this->gioService->getIntegrationSummary(),
            'ecosystem_apps' => $this->gioService->getEcosystemApps(),
        ]);
    }

    /**
     * Lista atendimentos com filtro por setor e termo de busca.
     */
    public function index(Request $request): JsonResponse
    {
        $filtroSetor = (string) $request->query('setor', 'todos');
        $busca = trim((string) $request->query('busca', ''));

        return response()->json([
            'conversations' => $this->queryConversations($filtroSetor, $busca),
            'counts' => $this->sectorCounts(),
        ]);
    }

    /**
     * Retorna detalhes de um atendimento e todas as suas mensagens com anexos.
     */
    public function show(int $id): JsonResponse
    {
        $conversation = Conversation::findOrFail($id);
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
     * Empresa cadastrada no GIO entra em contato online -> Ponto de entrada obrigatório SUBFISCO.
     */
    public function companyIntake(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'gio_empresa_id' => 'nullable|integer',
            'obra_id' => 'nullable|integer',
            'company_name' => 'required|string|max:255',
            'cnpj' => 'nullable|string|max:30',
            'processo_sei' => 'nullable|string|max:160',
            'municipio' => 'nullable|string|max:120',
            'contact_person' => 'nullable|string|max:150',
            'subject' => 'nullable|string|max:200',
            'message' => 'required|string|max:5000',
            'attachment' => 'nullable|file|max:25600',
        ]);

        $protocol = 'EMP-' . date('Y') . '-' . str_pad((string) random_int(10000, 99999), 5, '0', STR_PAD_LEFT);
        $contactPerson = trim((string) ($validated['contact_person'] ?? '')) ?: 'Representante';
        $subject = trim((string) ($validated['subject'] ?? '')) ?: 'Atendimento Online';
        $cnpjFormatted = !empty($validated['cnpj']) ? GioIntegrationService::formatCnpj($validated['cnpj']) : 'Não informado';
        $municipio = trim((string) ($validated['municipio'] ?? ''));

        $descParts = [
            'CNPJ: ' . $cnpjFormatted,
            'SEI/Contrato: ' . ($validated['processo_sei'] ?: 'Não informado'),
        ];
        if ($municipio !== '') {
            $descParts[] = 'Município: ' . $municipio;
        }

        $conversation = Conversation::create([
            'type' => !empty($validated['obra_id']) ? 'obra' : 'direta',
            'title' => $validated['company_name'],
            'subtitle' => "{$contactPerson} • {$subject}",
            'description' => implode(' | ', $descParts),
            'obra_id' => $validated['obra_id'] ?? null,
            'gio_empresa_id' => $validated['gio_empresa_id'] ?? null,
            'cnpj' => !empty($validated['cnpj']) ? $cnpjFormatted : null,
            'municipio' => $municipio !== '' ? $municipio : null,
            'protocol' => $protocol,
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
            'processo_sei' => $validated['processo_sei'] ?: null,
            'forwarding_history' => [],
        ]);

        Message::create([
            'conversation_id' => $conversation->id,
            'user_id' => 0,
            'author_name' => 'GIO Empresas — Sistema de Atendimento',
            'author_role' => 'Sistema',
            'content' => "Protocolo #{$protocol} gerado.\nO primeiro contato da empresa {$validated['company_name']} foi recebido pela SUBFISCO. A equipe realizará a triagem inicial e prestará as orientações técnicas ou encaminhará ao setor competente (Finanças, Projetos, Jurídico ou Protocolo).",
        ]);

        $companyMsg = Message::create([
            'conversation_id' => $conversation->id,
            'user_id' => 999,
            'author_name' => "{$contactPerson} ({$validated['company_name']})",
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
            'counts' => $this->sectorCounts(),
        ], 201);
    }

    /**
     * Envia mensagem no atendimento (como Atendente do setor atual ou como Empresa Contratada).
     */
    public function sendMessage(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'content' => 'nullable|string|max:5000',
            'as_company' => 'nullable|boolean',
            'attachment' => 'nullable|file|max:25600',
        ]);

        if (empty(trim((string) ($validated['content'] ?? ''))) && !$request->hasFile('attachment')) {
            return response()->json(['message' => 'Informe uma mensagem ou anexe um arquivo.'], 422);
        }

        $conversation = Conversation::findOrFail($id);
        $setor = strtoupper($conversation->current_sector);
        $asCompany = $request->boolean('as_company');

        if ($asCompany) {
            $authorName = $conversation->subtitle ? trim(explode('•', $conversation->subtitle)[0]) : $conversation->title;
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
            'content' => trim((string) ($validated['content'] ?? '')) ?: ($asCompany ? 'Documento enviado pela empresa.' : 'Arquivo enviado pelo atendente.'),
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
     * Encaminha atendimento da SUBFISCO (ou setor atual) para outro setor SEIOP com trilha de auditoria.
     */
    public function forwardSector(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'target_sector' => 'required|string|in:subfisco,financas,projetos,juridico,protocolo',
            'reason' => 'required|string|max:1000',
        ]);

        $conversation = Conversation::findOrFail($id);
        $origem = strtoupper($conversation->current_sector);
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
            'counts' => $this->sectorCounts(),
        ]);
    }

    /**
     * Encerra / conclui atendimento registrando despacho final na auditoria.
     */
    public function closeTicket(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'resolution_notes' => 'nullable|string|max:1000',
        ]);

        $conversation = Conversation::findOrFail($id);
        $setor = strtoupper($conversation->current_sector);
        $notes = trim((string) ($validated['resolution_notes'] ?? '')) ?: 'Demanda atendida e orientações prestadas à empresa contratada.';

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
            'counts' => $this->sectorCounts(),
        ]);
    }

    /**
     * Limpa atendimentos para reinício de testes.
     */
    public function clearAll(): JsonResponse
    {
        MessageAttachment::truncate();
        Message::truncate();
        Conversation::truncate();

        return response()->json([
            'conversations' => [],
            'counts' => $this->sectorCounts(),
        ]);
    }

    /**
     * Status da conexão com o PostgreSQL e API do GIO.
     */
    public function gioStatus(): JsonResponse
    {
        return response()->json([
            'gio' => $this->gioService->getIntegrationSummary(true),
            'ecosystem_apps' => $this->gioService->getEcosystemApps(),
        ]);
    }

    /**
     * Lista paginada de TODAS as empresas cadastradas no GIO (db_sgo_homo.empresa).
     */
    public function gioCompanies(Request $request): JsonResponse
    {
        $search = (string) $request->query('q', '');
        $page = max(1, (int) $request->query('page', 1));
        $perPage = min(100, max(6, (int) $request->query('per_page', 24)));

        return response()->json($this->gioService->listCompanies($search, $page, $perPage));
    }

    /**
     * Obras e contratos vinculados a uma empresa específica do GIO.
     */
    public function gioCompanyProjects(int $empresaId): JsonResponse
    {
        return response()->json([
            'projects' => $this->gioService->getCompanyProjects($empresaId),
        ]);
    }

    /**
     * Lista paginada de obras & contratos do GIO (projetos_seiop + empresa + municipio + fases).
     */
    public function gioProjects(Request $request): JsonResponse
    {
        $search = (string) $request->query('q', '');
        $page = max(1, (int) $request->query('page', 1));
        $perPage = min(50, max(5, (int) $request->query('per_page', 20)));

        return response()->json($this->gioService->listProjects($search, $page, $perPage));
    }

    /**
     * Busca contratos e obras do GIO para preenchimento rápido.
     */
    public function gioContracts(Request $request): JsonResponse
    {
        $term = (string) $request->query('q', '');

        return response()->json([
            'results' => array_values($this->gioService->searchContracts($term)),
        ]);
    }

    /**
     * Visualização/download seguro de anexo.
     */
    public function downloadAttachment(int $id): BinaryFileResponse
    {
        $attachment = MessageAttachment::findOrFail($id);
        $fullPath = storage_path('app/public/' . $attachment->file_path);

        if (!file_exists($fullPath)) {
            abort(404, 'Arquivo não localizado no servidor.');
        }

        return response()->file($fullPath, [
            'Content-Disposition' => 'inline; filename="' . $attachment->file_name . '"',
        ]);
    }

    protected function queryConversations(string $filtroSetor, string $busca): array
    {
        $query = Conversation::with(['messages' => fn ($q) => $q->latest()->limit(1)])->latest('updated_at');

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

    protected function sectorCounts(): array
    {
        return [
            'todos' => Conversation::count(),
            'subfisco' => Conversation::where('current_sector', 'subfisco')->count(),
            'financas' => Conversation::where('current_sector', 'financas')->count(),
            'projetos' => Conversation::where('current_sector', 'projetos')->count(),
            'juridico' => Conversation::where('current_sector', 'juridico')->count(),
            'protocolo' => Conversation::where('current_sector', 'protocolo')->count(),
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
