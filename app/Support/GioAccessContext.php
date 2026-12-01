<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\Conversation;
use Illuminate\Database\Eloquent\Builder;

/**
 * Contexto imutável de acesso resolvido a partir da sessão do site base do GIO.
 * Regras aplicadas estritamente no servidor (back-end) em todos os endpoints.
 */
class GioAccessContext
{
    public const PROFILE_ADMIN = 'admin';
    public const PROFILE_SUBFISCO = 'subfisco';
    public const PROFILE_SETOR = 'setor';
    public const PROFILE_EMPRESA = 'empresa';

    /**
     * @param list<string> $allowedSectors
     * @param list<string> $authorizedAppSlugs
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
    ) {
    }

    public function isAdmin(): bool
    {
        return $this->profile === self::PROFILE_ADMIN;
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
        return $this->isAdmin() || $this->isSubfisco() || $this->isSetor();
    }

    public function canViewAllConversations(): bool
    {
        return $this->isAdmin() || $this->isSubfisco();
    }

    public function canOpenForAnyCompany(): bool
    {
        return $this->isAdmin() || $this->isSubfisco();
    }

    public function canOpenChat(): bool
    {
        return $this->isAdmin() || $this->isSubfisco() || ($this->isEmpresa() && $this->empresaId !== null);
    }

    public function canForwardSector(): bool
    {
        return $this->isStaff();
    }

    public function canCloseTicket(): bool
    {
        return $this->isStaff();
    }

    public function canClearConversation(): bool
    {
        return $this->isAdmin() || $this->isSubfisco();
    }

    public function canClearAll(): bool
    {
        return $this->isAdmin() || $this->isSubfisco();
    }

    public function canViewCompaniesDirectory(): bool
    {
        return $this->isAdmin() || $this->isSubfisco();
    }

    public function canViewAllProjects(): bool
    {
        return $this->isStaff();
    }

    public function canViewOwnProjects(): bool
    {
        return $this->isEmpresa() && $this->empresaId !== null;
    }

    public function canViewConversation(Conversation $conversation): bool
    {
        if (!$this->authenticated) {
            return false;
        }

        if ($this->isAdmin() || $this->isSubfisco()) {
            return true;
        }

        if ($this->isEmpresa()) {
            return $this->empresaId !== null
                && $conversation->gio_empresa_id !== null
                && (int) $conversation->gio_empresa_id === $this->empresaId;
        }

        if ($this->isSetor()) {
            return in_array((string) $conversation->current_sector, $this->allowedSectors, true);
        }

        return false;
    }

    /**
     * Aplica o filtro obrigatório de isolamento diretamente na query SQL.
     */
    public function applyConversationScope(Builder $query): Builder
    {
        if (!$this->authenticated) {
            return $query->whereRaw('1 = 0');
        }

        if ($this->isAdmin() || $this->isSubfisco()) {
            return $query;
        }

        if ($this->isEmpresa()) {
            if ($this->empresaId === null) {
                return $query->whereRaw('1 = 0');
            }
            return $query->where('gio_empresa_id', $this->empresaId);
        }

        if ($this->isSetor()) {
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
            'source' => $this->source,
            'profile' => $this->profile,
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
            'simulation_enabled' => $this->simulationEnabled,
            'permissions' => [
                'can_view_all_conversations' => $this->canViewAllConversations(),
                'can_view_sector_queue' => $this->isStaff(),
                'can_open_for_any_company' => $this->canOpenForAnyCompany(),
                'can_open_chat' => $this->canOpenChat(),
                'can_forward_sector' => $this->canForwardSector(),
                'can_close_ticket' => $this->canCloseTicket(),
                'can_clear_conversation' => $this->canClearConversation(),
                'can_clear_all' => $this->canClearAll(),
                'can_view_companies_directory' => $this->canViewCompaniesDirectory(),
                'can_view_all_projects' => $this->canViewAllProjects(),
                'can_view_own_projects' => $this->canViewOwnProjects(),
                'can_send_as_attendant' => $this->isStaff(),
                'can_send_as_company' => $this->isEmpresa(),
            ],
        ];
    }
}
