<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\Conversation;
use Illuminate\Database\Eloquent\Builder;

/**
 * Contexto imutável de acesso resolvido pelo mesmo filtro de restrição do site base do GIO:
 * - users.is_active (status ativo da conta)
 * - usuario_papel_global × role (administrador_sistema, auditor_geral, titular_estrutura)
 * - grupo_membro × role (chefe, gestor_equipe, gestor_projetos, consulta) em grupos/estruturas ativas
 * - grupo_aplicacao / grupo.visualizacao + membro_bloqueio × recurso
 * - empresa (id_empresa / id_usuario) para isolamento estrito de empresas contratadas
 */
class GioAccessContext
{
    public const PROFILE_ADMIN = 'admin';
    public const PROFILE_AUDITOR = 'auditor';
    public const PROFILE_SUBFISCO = 'subfisco';
    public const PROFILE_SETOR = 'setor';
    public const PROFILE_EMPRESA = 'empresa';

    public const GLOBAL_ADMIN = 'administrador_sistema';
    public const GLOBAL_AUDITOR = 'auditor_geral';
    public const GLOBAL_TITULAR = 'titular_estrutura';

    public const ROLE_CONSULTA = 'consulta';

    /**
     * @param list<string> $allowedSectors
     * @param list<string> $authorizedAppSlugs
     * @param list<string> $recursosBloqueados
     * @param list<string> $estruturas
     * @param list<int>|null $allowedGroupIds null = sem recorte (Admin/Auditor/Comitê)
     */
    public function __construct(
        public readonly bool $authenticated,
        public readonly string $source,
        public readonly string $profile,
        public readonly string $roleLabel,
        public readonly string $actorDisplayName,
        public readonly ?int $userId,
        public readonly ?int $empresaId,
        public readonly ?string $empresaNome,
        public readonly ?string $empresaCnpj,
        public readonly array $allowedSectors,
        public readonly array $authorizedAppSlugs,
        public readonly bool $simulationEnabled,
        public readonly bool $isActive = true,
        public readonly ?string $papelGlobal = null,
        public readonly ?string $papelGrupo = null,
        public readonly bool $canWrite = true,
        public readonly array $recursosBloqueados = [],
        public readonly array $estruturas = [],
        public readonly ?array $allowedGroupIds = null,
    ) {
    }

    /**
     * Somente contas ATIVAS com papel global `administrador_sistema` possuem status e permissão
     * de Administrador do GIO (acesso integral a todas as funções do site).
     */
    public function isAdmin(): bool
    {
        return $this->authenticated
            && $this->isActive
            && $this->profile === self::PROFILE_ADMIN
            && $this->papelGlobal === self::GLOBAL_ADMIN;
    }

    public function isAuditor(): bool
    {
        return $this->profile === self::PROFILE_AUDITOR;
    }

    public function isSubfisco(): bool
    {
        return $this->profile === self::PROFILE_SUBFISCO;
    }

    public function isSetor(): bool
    {
        return $this->profile === self::PROFILE_SETOR;
    }

    public function isEmpresa(): bool
    {
        return $this->profile === self::PROFILE_EMPRESA;
    }

    public function isStaff(): bool
    {
        return $this->isAdmin() || $this->isAuditor() || $this->isSubfisco() || $this->isSetor();
    }

    public function isReadOnly(): bool
    {
        if ($this->isAdmin()) {
            return false;
        }
        return !$this->canWrite || $this->isAuditor() || $this->papelGrupo === self::ROLE_CONSULTA;
    }

    public function canViewAllConversations(): bool
    {
        return $this->isAdmin() || $this->isAuditor();
    }

    /**
     * Cada setor (SUBFISCO, Finanças, Projetos, Jurídico, Protocolo) pode consultar no histórico
     * em modo somente leitura as conversas que o próprio setor encaminhou para outros setores SEIOP,
     * sem ter acesso operacional à fila ativa de outros setores.
     */
    public function canViewForwardedHistory(): bool
    {
        return $this->authenticated
            && $this->isActive
            && ($this->isSubfisco() || ($this->isSetor() && !empty($this->allowedSectors)));
    }

    public function isForwardedOutHistory(Conversation $conversation): bool
    {
        if (!$this->canViewForwardedHistory()) {
            return false;
        }

        $currentSector = strtolower(trim((string) ($conversation->current_sector ?: 'subfisco')));
        if (in_array($currentSector, $this->allowedSectors, true)) {
            return false;
        }

        $history = is_array($conversation->forwarding_history) ? $conversation->forwarding_history : [];
        foreach ($history as $entry) {
            if (!is_array($entry)) {
                continue;
            }
            $fromSector = strtolower(trim((string) ($entry['from_sector'] ?? '')));
            if ($fromSector !== '' && in_array($fromSector, $this->allowedSectors, true)) {
                return true;
            }
        }

        return false;
    }

    public function canOpenForAnyCompany(): bool
    {
        if ($this->isAdmin()) {
            return true;
        }
        return $this->isSubfisco() && !$this->isReadOnly();
    }

    public function canOpenChat(): bool
    {
        if ($this->isAdmin()) {
            return true;
        }
        if ($this->isEmpresa()) {
            return $this->isActive && $this->empresaId !== null;
        }
        return $this->isSubfisco() && !$this->isReadOnly();
    }

    public function canReply(): bool
    {
        if (!$this->authenticated || !$this->isActive) {
            return false;
        }
        if ($this->isAdmin()) {
            return true;
        }
        if ($this->isEmpresa()) {
            return $this->empresaId !== null;
        }
        return ($this->isSubfisco() || $this->isSetor()) && !$this->isReadOnly();
    }

    public function canForwardSector(): bool
    {
        if ($this->isAdmin()) {
            return true;
        }
        return ($this->isSubfisco() || $this->isSetor()) && !$this->isReadOnly();
    }

    public function canCloseTicket(): bool
    {
        if ($this->isAdmin()) {
            return true;
        }
        return ($this->isSubfisco() || $this->isSetor()) && !$this->isReadOnly();
    }

    public function canClearConversation(): bool
    {
        return false;
    }

    public function canClearAll(): bool
    {
        return false;
    }

    /**
     * Somente Administrador do Sistema (ativo) pode mover chats inativos / conversas sem mensagens para a Lixeira
     * e gerenciar a Lixeira (visualizar, restaurar ou excluir definitivamente).
     */
    public function canDeleteInactiveConversation(): bool
    {
        return $this->isAdmin();
    }

    public function canViewTrash(): bool
    {
        return $this->isAdmin();
    }

    /**
     * Motivo de transferência de atendimento é visível APENAS para:
     * - Administradores do Sistema (ativos);
     * - Servidores do setor responsável pelo destino/atendimento.
     * Empresas, perfis somente leitura e setores não responsáveis NÃO visualizam o motivo.
     */
    public function canViewForwardingReason(string $responsibleSector): bool
    {
        if (!$this->authenticated || !$this->isActive) {
            return false;
        }

        if ($this->isAdmin()) {
            return true;
        }

        if ($this->isEmpresa() || $this->isAuditor() || $this->isReadOnly()) {
            return false;
        }

        $sector = strtolower(trim($responsibleSector));
        if ($sector === '') {
            return false;
        }

        if ($this->isSubfisco()) {
            return $sector === 'subfisco';
        }

        if ($this->isSetor()) {
            return in_array($sector, $this->allowedSectors, true);
        }

        return false;
    }

    public function canViewCompaniesDirectory(): bool
    {
        return $this->isAdmin() || $this->isAuditor() || $this->isSubfisco();
    }

    public function canViewAllProjects(): bool
    {
        return $this->isAdmin() || $this->isAuditor() || $this->isSubfisco() || $this->isSetor();
    }

    public function canViewOwnProjects(): bool
    {
        return false;
    }

    public function canLookupOwnCompanyProjects(): bool
    {
        return $this->isEmpresa() && $this->isActive && $this->empresaId !== null;
    }

    public function hasResourceBlocked(string $chave): bool
    {
        if ($this->isAdmin() || $this->isAuditor() || $this->papelGlobal === self::GLOBAL_TITULAR) {
            return false;
        }
        return in_array($chave, $this->recursosBloqueados, true);
    }

    public function canViewConversation(Conversation $conversation): bool
    {
        if (!$this->authenticated || !$this->isActive) {
            return false;
        }

        if ($this->isAdmin() || $this->isAuditor()) {
            return true;
        }

        // Empresa visualiza APENAS conversas/chats abertos referentes à própria empresa,
        // inclusive após encaminhamento pela SUBFISCO para outros setores SEIOP.
        if ($this->isEmpresa()) {
            return $this->empresaId !== null
                && $conversation->gio_empresa_id !== null
                && (int) $conversation->gio_empresa_id === $this->empresaId;
        }

        $currentSector = strtolower(trim((string) ($conversation->current_sector ?: 'subfisco')));

        if ($this->isSubfisco() || $this->isSetor()) {
            return in_array($currentSector, $this->allowedSectors, true)
                || $this->isForwardedOutHistory($conversation);
        }

        return false;
    }

    /**
     * Verifica se o usuário tem permissão operacional (responder, editar, encaminhar ou concluir)
     * sobre esta conversa específica. Conversas encaminhadas pela SUBFISCO para outros setores
     * permanecem estritamente somente leitura para a SUBFISCO.
     */
    public function canOperateConversation(Conversation $conversation): bool
    {
        if (!$this->authenticated || !$this->isActive) {
            return false;
        }

        if ($this->isAdmin()) {
            return true;
        }

        if ($this->isEmpresa()) {
            return $this->empresaId !== null
                && $conversation->gio_empresa_id !== null
                && (int) $conversation->gio_empresa_id === $this->empresaId;
        }

        if ($this->isReadOnly()) {
            return false;
        }

        $currentSector = strtolower(trim((string) ($conversation->current_sector ?: 'subfisco')));

        if ($this->isSubfisco() || $this->isSetor()) {
            return in_array($currentSector, $this->allowedSectors, true);
        }

        return false;
    }

    public function isConversationReadOnly(Conversation $conversation): bool
    {
        return !$this->canOperateConversation($conversation);
    }

    /**
     * Aplica o filtro obrigatório de isolamento da fila ativa diretamente na query SQL.
     * SUBFISCO vê apenas a fila `subfisco`, e cada setor vê apenas o próprio setor.
     */
    public function applyConversationScope(Builder $query): Builder
    {
        if (!$this->authenticated || !$this->isActive) {
            return $query->whereRaw('1 = 0');
        }

        if ($this->isAdmin() || $this->isAuditor()) {
            return $query;
        }

        if ($this->isEmpresa()) {
            if ($this->empresaId === null) {
                return $query->whereRaw('1 = 0');
            }
            return $query->where('gio_empresa_id', $this->empresaId);
        }

        if ($this->isSubfisco() || $this->isSetor()) {
            if (empty($this->allowedSectors)) {
                return $query->whereRaw('1 = 0');
            }
            return $query->whereIn('current_sector', $this->allowedSectors);
        }

        return $query->whereRaw('1 = 0');
    }

    public function toArray(): array
    {
        return [
            'authenticated' => $this->authenticated,
            'is_active' => $this->isActive,
            'is_admin' => $this->isAdmin(),
            'read_only' => $this->isReadOnly(),
            'source' => $this->source,
            'profile' => $this->profile,
            'papel_global' => $this->papelGlobal,
            'papel_grupo' => $this->papelGrupo,
            'role_label' => $this->roleLabel,
            'actor_display_name' => $this->actorDisplayName,
            'user_id' => $this->userId,
            'empresa' => $this->empresaId ? [
                'id_empresa' => $this->empresaId,
                'nome_empresa' => $this->empresaNome,
                'cnpj' => $this->empresaCnpj,
            ] : null,
            'allowed_sectors' => $this->allowedSectors,
            'authorized_apps' => $this->authorizedAppSlugs,
            'recursos_bloqueados' => $this->recursosBloqueados,
            'estruturas' => $this->estruturas,
            'simulation_enabled' => $this->simulationEnabled,
            'permissions' => [
                'can_view_all_conversations' => $this->canViewAllConversations(),
                'can_view_forwarded_history' => $this->canViewForwardedHistory(),
                'can_view_sector_queue' => $this->isStaff(),
                'can_open_for_any_company' => $this->canOpenForAnyCompany(),
                'can_open_chat' => $this->canOpenChat(),
                'can_reply' => $this->canReply(),
                'can_forward_sector' => $this->canForwardSector(),
                'can_close_ticket' => $this->canCloseTicket(),
                'can_clear_conversation' => $this->canClearConversation(),
                'can_clear_all' => $this->canClearAll(),
                'can_delete_inactive_conversation' => $this->canDeleteInactiveConversation(),
                'can_view_trash' => $this->canViewTrash(),
                'can_view_companies_directory' => $this->canViewCompaniesDirectory(),
                'can_view_all_projects' => $this->canViewAllProjects(),
                'can_view_own_projects' => $this->canViewOwnProjects(),
                'can_send_as_attendant' => ($this->isAdmin() || $this->isSubfisco() || $this->isSetor()) && !$this->isReadOnly(),
                'can_send_as_company' => $this->isEmpresa(),
                'can_switch_sender' => false,
            ],
        ];
    }
}
