<?php

declare(strict_types=1);

namespace App\Services;

use App\Events\MessageSent;
use App\Events\UserTyping;
use App\Models\Conversation;
use App\Models\Message;
use Illuminate\Database\Eloquent\Collection;

class ChatService
{
    public function getConversationsForUser(int $userId): Collection
    {
        return Conversation::with(['participants', 'messages' => fn($q) => $q->latest()->limit(1)])
            ->latest('updated_at')
            ->get();
    }

    public function getMessages(int $conversationId, int $limit = 50): Collection
    {
        return Message::with('attachments')
            ->where('conversation_id', $conversationId)
            ->latest()
            ->limit($limit)
            ->get()
            ->reverse()
            ->values();
    }

    public function sendMessage(
        int $conversationId,
        int $userId,
        string $authorName,
        ?string $authorRole,
        string $content,
        array $attachments = []
    ): Message {
        $message = Message::create([
            'conversation_id' => $conversationId,
            'user_id' => $userId,
            'author_name' => $authorName,
            'author_role' => $authorRole,
            'content' => $content,
        ]);

        foreach ($attachments as $attachment) {
            $message->attachments()->create($attachment);
        }

        $message->load('attachments');

        // Dispara evento em tempo real via Reverb
        broadcast(new MessageSent($message))->toOthers();

        return $message;
    }

    public function broadcastTyping(int $conversationId, int $userId, string $userName): void
    {
        broadcast(new UserTyping($conversationId, $userId, $userName))->toOthers();
    }

    /**
     * Entrada online de nova empresa. Obrigatoriamente direcionada ao Setor de Finanças.
     */
    public function companyIntake(array $data): Conversation
    {
        $protocol = 'EMP-' . date('Y') . '-' . str_pad((string) random_int(10000, 99999), 5, '0', STR_PAD_LEFT);

        $conversation = Conversation::create([
            'type' => 'direta',
            'title' => $data['company_name'],
            'subtitle' => ($data['contact_person'] ?? 'Representante') . ' • ' . ($data['subject'] ?? 'Atendimento Online'),
            'description' => 'CNPJ: ' . ($data['cnpj'] ?? 'Não informado') . ' | Contrato/Nº Automático: ' . ($data['processo_sei'] ?? 'Não informado'),
            'protocol' => $protocol,
            'current_sector' => 'subfisco',
            'status' => 'triagem_subfisco',
            'processo_sei' => $data['processo_sei'] ?? null,
            'forwarding_history' => [],
        ]);

        // Mensagem de sistema da triagem da SUBFISCO
        Message::create([
            'conversation_id' => $conversation->id,
            'user_id' => 0,
            'author_name' => 'GIO - Sistema de Atendimento',
            'author_role' => 'Sistema',
            'content' => "🏛️ Protocolo #{$protocol} gerado.\nO primeiro contato da empresa {$data['company_name']} foi recebido pela SUBFISCO. A equipe realizará a triagem inicial e prestará as orientações técnicas ou encaminhará ao setor competente (Finanças, Projetos, Jurídico).",
        ]);

        // Primeira mensagem enviada pela empresa
        $firstMessage = Message::create([
            'conversation_id' => $conversation->id,
            'user_id' => 999,
            'author_name' => ($data['contact_person'] ?? 'Representante') . ' (' . $data['company_name'] . ')',
            'author_role' => 'Empresa Contratada / Fornecedor',
            'content' => $data['message'],
        ]);

        broadcast(new MessageSent($firstMessage))->toOthers();

        return $conversation->load('messages');
    }

    /**
     * Encaminha o atendimento para outro setor com registro de auditoria e motivo.
     */
    public function forwardSector(int $conversationId, string $targetSector, string $reason, string $attendantName): Conversation
    {
        $conversation = Conversation::findOrFail($conversationId);
        $previousSector = $conversation->current_sector;

        $history = $conversation->forwarding_history ?? [];
        $history[] = [
            'id' => 'enc-' . time(),
            'from_sector' => $previousSector,
            'to_sector' => $targetSector,
            'date_time' => date('d/m/Y H:i'),
            'attendant_name' => $attendantName,
            'reason' => $reason,
        ];

        $conversation->update([
            'current_sector' => $targetSector,
            'status' => 'encaminhado',
            'forwarding_history' => $history,
        ]);

        // Registra mensagem de auditoria no chat
        $sysMessage = Message::create([
            'conversation_id' => $conversation->id,
            'user_id' => 0,
            'author_name' => 'Sistema GIO',
            'author_role' => 'Auditoria',
            'content' => "🔄 Atendimento transferido por {$attendantName} ({$previousSector}) para o setor {$targetSector}.\nMotivo: \"{$reason}\"",
        ]);

        broadcast(new MessageSent($sysMessage))->toOthers();

        return $conversation;
    }
}
