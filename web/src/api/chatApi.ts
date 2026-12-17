import axios from 'axios';
import type {
  BootstrapResponse,
  ChatMessage,
  CompanyLoginResponse,
  ConclusionStatusFilter,
  ConclusionStatusKey,
  Conversation,
  ConversationStatusFilter,
  EcosystemApp,
  FilterSectorKey,
  GioAccessContext,
  GioCompaniesDashboard,
  GioCompany,
  GioCompanyFilters,
  GioProject,
  GioSummary,
  PaginatedResponse,
  SectorCounts,
  SectorKey,
  SimProfileKey,
  SimulationState,
} from '@/types';

const SIM_STORAGE_KEY = 'gio_empresas_sim_profile';
const TOKEN_STORAGE_KEY = 'token';
const VALID_SIM_PROFILES: SimProfileKey[] = [
  'admin',
  'auditor',
  'subfisco',
  'consulta',
  'financas',
  'projetos',
  'juridico',
  'protocolo',
  'empresa',
];

/**
 * Captura token Sanctum passado via redirecionamento do site base do GIO (?token=...)
 * ou perfil de homologação por aba (?sim_profile=empresa&sim_empresa_id=75),
 * removendo os parâmetros sensíveis da URL imediatamente.
 */
export function captureRedirectToken(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    let dirty = false;

    const urlToken = url.searchParams.get('token');
    if (urlToken) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, urlToken);
      url.searchParams.delete('token');
      dirty = true;
    }

    const simProfile = url.searchParams.get('sim_profile')?.toLowerCase() as SimProfileKey | undefined;
    if (simProfile && VALID_SIM_PROFILES.includes(simProfile)) {
      const empIdRaw = url.searchParams.get('sim_empresa_id');
      const empresaId = empIdRaw && /^\d+$/.test(empIdRaw) ? Number(empIdRaw) : undefined;
      const nextSim: SimulationState =
        simProfile === 'empresa' ? { profile: 'empresa', empresaId: empresaId ?? 75 } : { profile: simProfile };
      sessionStorage.setItem(SIM_STORAGE_KEY, JSON.stringify(nextSim));
      url.searchParams.delete('sim_profile');
      url.searchParams.delete('sim_empresa_id');
      dirty = true;
    }

    if (dirty) {
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // Ignora caso URL não seja manipulável
  }
}

export function getGioToken(): string | null {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem(TOKEN_STORAGE_KEY) || localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function saveAuthToken(token: string, persist = false): void {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  if (persist) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function clearGioToken(): void {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export function loadSimulationState(): SimulationState {
  if (typeof window === 'undefined') return { profile: 'admin' };
  try {
    const raw = sessionStorage.getItem(SIM_STORAGE_KEY) || localStorage.getItem(SIM_STORAGE_KEY);
    if (!raw) return { profile: 'admin' };
    const parsed = JSON.parse(raw) as SimulationState;
    return parsed?.profile ? parsed : { profile: 'admin' };
  } catch {
    return { profile: 'admin' };
  }
}

export function saveSimulationState(sim: SimulationState): void {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(SIM_STORAGE_KEY, JSON.stringify(sim));
}

export function extractApiError(err: unknown, fallback = 'Não foi possível concluir a solicitação.'): string {
  if (axios.isAxiosError(err)) {
    const msg = (err.response?.data as { message?: string } | undefined)?.message;
    if (typeof msg === 'string' && msg.trim() !== '') {
      return msg;
    }
  }
  return fallback;
}

const API_ORIGIN = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

/**
 * Monta URL autenticada de anexo (preservando token ou simulação ativa).
 */
export function buildAttachmentUrl(baseUrl: string): string {
  const token = getGioToken();
  const sim = loadSimulationState();
  const resolvedBase = /^https?:\/\//i.test(baseUrl) ? baseUrl : `${API_ORIGIN}${baseUrl}`;
  const sep = resolvedBase.includes('?') ? '&' : '?';
  if (token) {
    return `${resolvedBase}${sep}token=${encodeURIComponent(token)}`;
  }
  const params = new URLSearchParams({ sim_profile: sim.profile });
  if (sim.profile === 'empresa' && sim.empresaId) {
    params.set('sim_empresa_id', String(sim.empresaId));
  }
  return `${resolvedBase}${sep}${params.toString()}`;
}

const http = axios.create({
  baseURL: `${API_ORIGIN}/api/v1`,
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

// Interceptor: injeta automaticamente o token real do GIO (e X-Simular-Usuario-Id se ativo) ou headers de simulação em homologação
http.interceptors.request.use((config) => {
  const token = getGioToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
    const simUserId = sessionStorage.getItem('sgo_simular_usuario_id');
    if (simUserId && /^\d+$/.test(simUserId)) {
      config.headers['X-Simular-Usuario-Id'] = simUserId;
    }
  } else {
    const sim = loadSimulationState();
    config.headers['X-GIO-Sim-Profile'] = sim.profile;
    if (sim.profile === 'empresa' && sim.empresaId) {
      config.headers['X-GIO-Sim-Empresa-Id'] = String(sim.empresaId);
    }
  }
  return config;
});

export const chatApi = {
  async companyLogin(
    identifier: string,
    password: string,
    remember = true
  ): Promise<CompanyLoginResponse> {
    const { data } = await http.post<CompanyLoginResponse>('/auth/company/login', {
      identifier,
      password,
      remember,
    });
    return data;
  },

  async companyRequestFirstAccessToken(payload: {
    cnpj: string;
    email: string;
  }): Promise<import('@/types').CompanyFirstAccessTokenResponse> {
    const { data } = await http.post<import('@/types').CompanyFirstAccessTokenResponse>(
      '/auth/company/first-access/request-token',
      payload
    );
    return data;
  },

  async companyVerifyFirstAccessToken(payload: {
    cnpj: string;
    email: string;
    token: string;
  }): Promise<import('@/types').CompanyFirstAccessVerifyResponse> {
    const { data } = await http.post<import('@/types').CompanyFirstAccessVerifyResponse>(
      '/auth/company/first-access/verify-token',
      payload
    );
    return data;
  },

  async companyCompleteFirstAccess(payload: {
    cnpj: string;
    email: string;
    token?: string;
    activation_ticket?: string;
    password: string;
    password_confirmation: string;
  }): Promise<CompanyLoginResponse> {
    const { data } = await http.post<CompanyLoginResponse>(
      '/auth/company/first-access/complete',
      payload
    );
    return data;
  },

  async companyRequestPasswordResetToken(payload: {
    identifier: string;
  }): Promise<import('@/types').CompanyPasswordResetTokenResponse> {
    const { data } = await http.post<import('@/types').CompanyPasswordResetTokenResponse>(
      '/auth/company/forgot-password/request-token',
      payload
    );
    return data;
  },

  async companyVerifyPasswordResetToken(payload: {
    identifier: string;
    token: string;
  }): Promise<import('@/types').CompanyPasswordResetVerifyResponse> {
    const { data } = await http.post<import('@/types').CompanyPasswordResetVerifyResponse>(
      '/auth/company/forgot-password/verify-token',
      payload
    );
    return data;
  },

  async companyResetPassword(payload: {
    reset_ticket: string;
    password: string;
    password_confirmation: string;
  }): Promise<import('@/types').CompanyPasswordResetCompleteResponse> {
    const { data } = await http.post<import('@/types').CompanyPasswordResetCompleteResponse>(
      '/auth/company/forgot-password/reset',
      payload
    );
    return data;
  },

  async companyLogout(): Promise<void> {
    try {
      await http.post('/auth/company/logout');
    } catch {
      // Limpa sessão local mesmo se a API não responder
    }
  },

  async bootstrap(
    setor: FilterSectorKey,
    busca: string,
    status: ConversationStatusFilter = 'ativos',
    conclusionStatus: ConclusionStatusFilter = 'todos'
  ): Promise<BootstrapResponse> {
    const { data } = await http.get<BootstrapResponse>('/chat/bootstrap', {
      params: {
        setor,
        busca,
        status,
        ...(conclusionStatus !== 'todos' ? { conclusion_status: conclusionStatus } : {}),
      },
    });
    return data;
  },

  async listConversations(
    setor: FilterSectorKey,
    busca: string,
    status: ConversationStatusFilter = 'ativos',
    conclusionStatus: ConclusionStatusFilter = 'todos'
  ): Promise<{ conversations: Conversation[]; counts: SectorCounts }> {
    const { data } = await http.get('/chat/conversations', {
      params: {
        setor,
        busca,
        status,
        ...(conclusionStatus !== 'todos' ? { conclusion_status: conclusionStatus } : {}),
      },
    });
    return data;
  },

  async getConversation(
    id: number,
    markRead = true
  ): Promise<{ conversation: Conversation; messages: ChatMessage[]; counts?: SectorCounts }> {
    const { data } = await http.get(`/chat/conversations/${id}`, {
      params: { mark_read: markRead ? 1 : 0 },
    });
    return data;
  },

  async getChatHistoryAnalytics(
    mode: import('@/types').ChatHistoryMode = 'todos'
  ): Promise<import('@/types').ChatHistoryAnalytics> {
    const { data } = await http.get<import('@/types').ChatHistoryAnalytics>(
      '/chat/history-analytics',
      { params: { mode } }
    );
    return data;
  },

  async companyIntake(formData: FormData): Promise<{
    conversation: Conversation;
    messages: ChatMessage[];
    counts: SectorCounts;
  }> {
    const { data } = await http.post('/chat/company-intake', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  async sendMessage(
    conversationId: number,
    formData: FormData
  ): Promise<{ message: ChatMessage; conversation: Conversation }> {
    const { data } = await http.post(`/chat/conversations/${conversationId}/messages`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  async startEditMessage(
    conversationId: number,
    messageId: number
  ): Promise<{ editing: boolean; message_id: number; remaining_seconds: number }> {
    const { data } = await http.post(
      `/chat/conversations/${conversationId}/messages/${messageId}/start-edit`
    );
    return data;
  },

  async cancelEditMessage(
    conversationId: number,
    messageId: number
  ): Promise<{ editing: boolean; message_id: number; remaining_seconds: number }> {
    const { data } = await http.post(
      `/chat/conversations/${conversationId}/messages/${messageId}/cancel-edit`
    );
    return data;
  },

  async updateMessage(
    conversationId: number,
    messageId: number,
    content: string
  ): Promise<{ message: ChatMessage; conversation: Conversation; counts: SectorCounts }> {
    const { data } = await http.patch(`/chat/conversations/${conversationId}/messages/${messageId}`, {
      content,
    });
    return data;
  },

  async deleteMessage(
    conversationId: number,
    messageId: number
  ): Promise<{ deleted: boolean; message_id: number; conversation: Conversation; counts: SectorCounts }> {
    const { data } = await http.delete(
      `/chat/conversations/${conversationId}/messages/${messageId}`
    );
    return data;
  },

  async forwardSector(
    conversationId: number,
    target_sector: SectorKey,
    reason: string
  ): Promise<{
    conversation: Conversation;
    audit_message: ChatMessage;
    counts: SectorCounts;
  }> {
    const { data } = await http.post(`/chat/conversations/${conversationId}/forward`, {
      target_sector,
      reason,
    });
    return data;
  },

  async closeTicket(
    conversationId: number,
    resolution_notes: string,
    conclusion_status: ConclusionStatusKey = 'concluido_sucesso'
  ): Promise<{
    conversation: Conversation;
    audit_message: ChatMessage;
    counts: SectorCounts;
  }> {
    const { data } = await http.post(`/chat/conversations/${conversationId}/close`, {
      resolution_notes,
      conclusion_status,
    });
    return data;
  },

  async trashConversation(conversationId: number): Promise<{
    trashed: boolean;
    conversation_id: number;
    reason?: string;
    counts: SectorCounts;
  }> {
    const { data } = await http.delete(`/chat/conversations/${conversationId}`);
    return data;
  },

  async restoreConversation(conversationId: number): Promise<{
    restored: boolean;
    conversation: Conversation;
    messages: ChatMessage[];
    counts: SectorCounts;
  }> {
    const { data } = await http.post(`/chat/conversations/${conversationId}/restore`);
    return data;
  },

  async getGioStatus(): Promise<{
    access: GioAccessContext;
    gio: GioSummary;
    ecosystem_apps: EcosystemApp[];
  }> {
    const { data } = await http.get('/gio/status');
    return data;
  },

  async getCompaniesDashboard(): Promise<GioCompaniesDashboard> {
    const { data } = await http.get<GioCompaniesDashboard>('/gio/companies/dashboard');
    return data;
  },

  async listGioCompanies(
    q: string,
    page = 1,
    perPage = 24,
    filters: GioCompanyFilters = {}
  ): Promise<PaginatedResponse<GioCompany>> {
    const params: Record<string, string | number> = { q, page, per_page: perPage };
    if (filters.municipio && filters.municipio !== 'todos') params.municipio = filters.municipio;
    if (filters.fase && filters.fase !== 'todos') params.fase = filters.fase;
    if (filters.com_obras && filters.com_obras !== 'todos') params.com_obras = filters.com_obras;
    if (filters.com_contratos && filters.com_contratos !== 'todos') {
      params.com_contratos = filters.com_contratos;
    }
    if (filters.com_chat && filters.com_chat !== 'todos') params.com_chat = filters.com_chat;
    if (filters.setor_chat && filters.setor_chat !== 'todos') params.setor_chat = filters.setor_chat;
    if (filters.conclusao_chat && filters.conclusao_chat !== 'todos') {
      params.conclusao_chat = filters.conclusao_chat;
    }
    if (filters.ordenar) params.ordenar = filters.ordenar;

    const { data } = await http.get<PaginatedResponse<GioCompany>>('/gio/companies', {
      params,
    });
    return data;
  },

  async getCompanyProjects(empresaId: number): Promise<GioProject[]> {
    const { data } = await http.get<{ projects: GioProject[] }>(
      `/gio/companies/${empresaId}/projects`
    );
    return data.projects ?? [];
  },

  async listGioProjects(
    q: string,
    page = 1,
    perPage = 20
  ): Promise<PaginatedResponse<GioProject>> {
    const { data } = await http.get<PaginatedResponse<GioProject>>('/gio/projects', {
      params: { q, page, per_page: perPage },
    });
    return data;
  },
};
