import axios from 'axios';
import type {
  BootstrapResponse,
  ChatMessage,
  Conversation,
  EcosystemApp,
  FilterSectorKey,
  GioCompany,
  GioProject,
  GioSummary,
  PaginatedResponse,
  SectorCounts,
  SectorKey,
} from '@/types';

const http = axios.create({
  baseURL: '/api/v1',
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

export const chatApi = {
  async bootstrap(setor: FilterSectorKey, busca: string): Promise<BootstrapResponse> {
    const { data } = await http.get<BootstrapResponse>('/chat/bootstrap', {
      params: { setor, busca },
    });
    return data;
  },

  async listConversations(
    setor: FilterSectorKey,
    busca: string
  ): Promise<{ conversations: Conversation[]; counts: SectorCounts }> {
    const { data } = await http.get('/chat/conversations', {
      params: { setor, busca },
    });
    return data;
  },

  async getConversation(
    id: number
  ): Promise<{ conversation: Conversation; messages: ChatMessage[] }> {
    const { data } = await http.get(`/chat/conversations/${id}`);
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
    resolution_notes: string
  ): Promise<{
    conversation: Conversation;
    audit_message: ChatMessage;
    counts: SectorCounts;
  }> {
    const { data } = await http.post(`/chat/conversations/${conversationId}/close`, {
      resolution_notes,
    });
    return data;
  },

  async clearAll(): Promise<{ conversations: Conversation[]; counts: SectorCounts }> {
    const { data } = await http.post('/chat/conversations/clear');
    return data;
  },

  async getGioStatus(): Promise<{ gio: GioSummary; ecosystem_apps: EcosystemApp[] }> {
    const { data } = await http.get('/gio/status');
    return data;
  },

  async listGioCompanies(
    q: string,
    page = 1,
    perPage = 24
  ): Promise<PaginatedResponse<GioCompany>> {
    const { data } = await http.get<PaginatedResponse<GioCompany>>('/gio/companies', {
      params: { q, page, per_page: perPage },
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
