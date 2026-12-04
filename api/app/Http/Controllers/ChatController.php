<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Services\ChatService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ChatController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected ChatService $chatService
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $userId = (int) ($request->user()?->id ?? 1);
        $conversations = $this->chatService->getConversationsForUser($userId);

        return $this->successResponse($conversations, 'Atendimentos recuperados com sucesso');
    }

    public function messages(int $id): JsonResponse
    {
        $messages = $this->chatService->getMessages($id);

        return $this->successResponse($messages, 'Mensagens recuperadas com sucesso');
    }

    public function sendMessage(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'content' => 'required|string|max:5000',
            'attachments' => 'nullable|array',
        ]);

        $user = $request->user();
        $userId = (int) ($user?->id ?? 1);
        $authorName = (string) ($user?->name ?? 'Atendente SUBFISCO');
        $authorRole = (string) ($user?->role ?? 'SUBFISCO');

        $message = $this->chatService->sendMessage(
            conversationId: $id,
            userId: $userId,
            authorName: $authorName,
            authorRole: $authorRole,
            content: $validated['content'],
            attachments: $validated['attachments'] ?? []
        );

        return $this->successResponse($message, 'Mensagem enviada com sucesso', 201);
    }

    public function typing(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $userId = (int) ($user?->id ?? 1);
        $userName = (string) ($user?->name ?? 'Atendente SUBFISCO');

        $this->chatService->broadcastTyping($id, $userId, $userName);

        return $this->successResponse(null, 'Evento de digitação transmitido');
    }

    /**
     * Entrada online de nova empresa (porta de entrada pública para empresas contratadas - SUBFISCO).
     */
    public function companyIntake(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'company_name' => 'required|string|max:255',
            'cnpj' => 'nullable|string|max:30',
            'processo_sei' => 'nullable|string|max:100',
            'contact_person' => 'nullable|string|max:150',
            'subject' => 'nullable|string|max:200',
            'message' => 'required|string|max:5000',
        ]);

        $conversation = $this->chatService->companyIntake($validated);

        return $this->successResponse($conversation, 'Atendimento iniciado com sucesso na SUBFISCO', 201);
    }

    /**
     * Encaminhamento do atendimento da SUBFISCO para outro setor (Finanças, Projetos, Jurídico, etc.).
     */
    public function forwardSector(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'target_sector' => 'required|string|in:subfisco,financas,projetos,juridico,protocolo',
            'reason' => 'required|string|max:1000',
        ]);

        $attendantName = (string) ($request->user()?->name ?? 'Atendente SUBFISCO');

        $conversation = $this->chatService->forwardSector(
            conversationId: $id,
            targetSector: $validated['target_sector'],
            reason: $validated['reason'],
            attendantName: $attendantName
        );

        return $this->successResponse($conversation, 'Atendimento encaminhado com sucesso');
    }
}
