export type SectorKey = 'subfisco' | 'financas' | 'projetos' | 'juridico' | 'protocolo';
export type FilterSectorKey = 'todos' | SectorKey;
export type ConversationStatusFilter =
  | 'ativos'
  | 'aguardando'
  | 'nao_lidas'
  | 'concluidos'
  | 'lixeira'
  | 'todos';
export type ConclusionStatusKey =
  | 'concluido_sucesso'
  | 'semi_concluido'
  | 'nao_concluido'
  | 'encerrado_inatividade'
  | 'cancelado';
export type ConclusionStatusFilter = 'todos' | ConclusionStatusKey;
export type ActiveView = 'chat' | 'concluidos' | 'empresas' | 'obras';
export type AccessProfileType = 'admin' | 'auditor' | 'subfisco' | 'setor' | 'empresa';
export type SimProfileKey =
  | 'admin'
  | 'auditor'
  | 'subfisco'
  | 'consulta'
  | 'financas'
  | 'projetos'
  | 'juridico'
  | 'protocolo'
  | 'empresa';

export interface AccessPermissions {
  can_view_all_conversations: boolean;
  can_view_forwarded_history?: boolean;
  can_view_sector_queue: boolean;
  can_open_for_any_company: boolean;
  can_open_chat: boolean;
  can_reply: boolean;
  can_forward_sector: boolean;
  can_close_ticket: boolean;
  can_clear_conversation: boolean;
  can_clear_all: boolean;
  can_delete_inactive_conversation: boolean;
  can_view_trash: boolean;
  can_view_companies_directory: boolean;
  can_view_all_projects: boolean;
  can_view_own_projects: boolean;
  can_send_as_attendant: boolean;
  can_send_as_company: boolean;
  can_switch_sender: boolean;
}

export interface GioAccessContext {
  authenticated: boolean;
  is_active: boolean;
  is_admin: boolean;
  read_only: boolean;
  source: 'company_login' | 'sanctum_token' | 'gio_api' | 'simulation' | 'guest' | string;
  profile: AccessProfileType;
  papel_global: string | null;
  papel_grupo: string | null;
  role_label: string;
  actor_display_name: string;
  user_id: number | null;
  empresa: {
    id_empresa: number;
    nome_empresa: string;
    cnpj: string;
  } | null;
  allowed_sectors: SectorKey[];
  authorized_apps: string[];
  recursos_bloqueados: string[];
  estruturas: string[];
  simulation_enabled: boolean;
  permissions: AccessPermissions;
}

export interface SimulationState {
  profile: SimProfileKey;
  empresaId?: number;
}

export interface SectorInfo {
  id: SectorKey;
  nome: string;
  sigla: string;
  descricao: string;
}

export interface Attachment {
  id: number;
  file_name: string;
  file_type: string;
  file_size: string;
  url: string;
}

export interface ChatMessage {
  id: number;
  conversation_id: number;
  user_id: number; // 0 = Sistema/Auditoria, 1 = Atendente, 999 = Empresa
  author_name: string;
  author_role: string | null;
  content: string;
  created_at: string;
  edited_at?: string | null;
  is_edited?: boolean;
  edit_remaining_seconds?: number;
  edit_paused?: boolean;
  time: string;
  date_time: string;
  attachments: Attachment[];
}

export interface ForwardingRecord {
  id: string;
  from_sector: string;
  to_sector: SectorKey;
  date_time: string;
  attendant_name: string;
  reason: string | null;
}

export interface Conversation {
  id: number;
  type: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  obra_id: number | null;
  gio_empresa_id: number | null;
  cnpj: string | null;
  municipio: string | null;
  portal_obra_url: string | null;
  protocol: string | null;
  current_sector: SectorKey;
  status: 'triagem_subfisco' | 'encaminhado' | 'concluido' | string;
  conclusion_status?: ConclusionStatusKey | null;
  conclusion_status_label?: string | null;
  processo_sei: string | null;
  forwarding_history: ForwardingRecord[];
  unread_count?: number;
  awaiting_reply?: boolean;
  is_trashed?: boolean;
  forwarded_out_history?: boolean;
  read_only_for_viewer?: boolean;
  can_move_to_trash?: boolean;
  trash_reason?: string | null;
  deleted_at?: string | null;
  deleted_at_formatted?: string | null;
  created_at: string;
  created_at_formatted: string;
  updated_at: string;
  last_message: {
    content: string;
    author_name: string;
    time: string;
  } | null;
}

export interface SectorCounts {
  todos: number;
  subfisco: number;
  financas: number;
  projetos: number;
  juridico: number;
  protocolo: number;
  concluidos: number;
  aguardando: number;
  nao_lidas: number;
  lixeira: number;
  encaminhados_historico?: number;
  encaminhadas_total?: number;
}

export interface GioStats {
  total_empresas: number;
  total_projetos: number;
  total_contratos: number;
  total_municipios: number;
  live: boolean;
}

export interface GioSummary {
  database: {
    driver: string;
    host: string;
    database: string;
    connected: boolean;
    ping_ms: number | null;
    message: string;
  };
  api: {
    url: string;
    portal_url?: string;
    connected: boolean;
    status_code: number | null;
    message: string;
  };
  stats: GioStats;
  portal_url: string;
  is_integrated: boolean;
  environment: string;
}

export interface EcosystemApp {
  slug: string;
  sigla: string;
  nome: string;
  descricao: string;
  icone: string;
  cor_hex: string;
  url: string;
  atual: boolean;
}

export interface GioCompany {
  id_empresa: number;
  nome_empresa: string;
  cnpj_raw: string | null;
  cnpj: string;
  total_obras: number;
  total_contratos: number;
  municipios: string[];
  municipios_total?: number;
  fases?: string[];
  valor_estimado_total?: number;
  ultimo_sei: string | null;
  ultimo_contrato: string | null;
  atendimentos_count: number;
  atendimentos_ativos?: number;
  atendimentos_concluidos?: number;
  ultimo_atendimento_at?: string | null;
  setores_chat?: SectorKey[];
  conclusoes_chat?: ConclusionStatusKey[];
}

export interface GioCompanyFilters {
  municipio?: string;
  fase?: string;
  com_obras?: 'todos' | 'com' | 'sem';
  com_contratos?: 'todos' | 'com' | 'sem';
  com_chat?: 'todos' | 'com' | 'ativos' | 'concluidos' | 'sem';
  setor_chat?: 'todos' | SectorKey;
  conclusao_chat?: 'todos' | ConclusionStatusKey;
  ordenar?: 'obras_desc' | 'contratos_desc' | 'chats_desc' | 'valor_desc' | 'valor_asc' | 'nome_asc';
}

export interface GioCompaniesDashboard {
  connected: boolean;
  kpis: {
    total_empresas: number;
    empresas_com_obras: number;
    empresas_com_contratos: number;
    empresas_com_chat: number;
    total_projetos: number;
    total_projetos_vinculados: number;
    total_contratos: number;
    total_municipios_ativos: number;
    total_municipios_rj: number;
    valor_estimado_total: number;
    chats_total: number;
    chats_ativos: number;
    chats_concluidos: number;
    chats_aguardando: number;
  };
  fases: Array<{
    fase: string;
    total_projetos: number;
    projetos_com_empresa: number;
    total_empresas: number;
  }>;
  municipios: Array<{
    municipio: string;
    total_empresas: number;
    total_obras: number;
    total_contratos: number;
  }>;
  top_empresas: Array<{
    id_empresa: number;
    nome_empresa: string;
    cnpj: string;
    total_obras: number;
    total_contratos: number;
    valor_estimado: number;
    atendimentos_count: number;
  }>;
  historico: {
    por_setor: Array<{
      setor: SectorKey;
      label: string;
      total: number;
      ativos: number;
      concluidos: number;
    }>;
    por_conclusao: Array<{
      key: ConclusionStatusKey;
      label: string;
      total: number;
    }>;
    recentes: Array<{
      id: number;
      protocol: string | null;
      title: string;
      subtitle: string | null;
      gio_empresa_id: number | null;
      current_sector: SectorKey;
      status: string;
      conclusion_status: ConclusionStatusKey | null;
      messages_count: number;
      updated_at_formatted: string | null;
    }>;
  };
  filter_options: {
    municipios: string[];
    fases: string[];
  };
}

export type ChatHistoryMode = 'ativos' | 'concluidos' | 'todos';

export interface ChatHistoryItem {
  id: number;
  protocol: string | null;
  title: string;
  subtitle: string | null;
  municipio: string | null;
  processo_sei: string | null;
  gio_empresa_id: number | null;
  current_sector: SectorKey;
  status: string;
  conclusion_status: ConclusionStatusKey | null;
  is_trashed?: boolean;
  has_forwarding?: boolean;
  forwarding_count?: number;
  last_forwarding?: ForwardingRecord | null;
  forwarded_out_history?: boolean;
  read_only_for_viewer?: boolean;
  deleted_at_formatted?: string | null;
  awaiting_reply: boolean;
  unread_count: number;
  messages_count: number;
  updated_at_formatted: string | null;
  created_at_formatted: string | null;
}

export interface ChatHistoryAnalytics {
  mode?: ChatHistoryMode | 'todos';
  kpis: {
    total: number;
    ativos: number;
    aguardando: number;
    nao_lidas: number;
    concluidos: number;
    excluidos?: number;
    encaminhadas_total?: number;
    encaminhados_outros_setores?: number;
    empresas_distintas: number;
  };
  por_setor: Array<{
    setor: SectorKey;
    label: string;
    total: number;
    ativos: number;
    concluidos: number;
    excluidos?: number;
  }>;
  por_conclusao: Array<{
    key: ConclusionStatusKey;
    label: string;
    total: number;
  }>;
  recentes: ChatHistoryItem[];
  encaminhadas?: ChatHistoryItem[];
}

export interface GioProject {
  id_obra: number;
  titulo: string;
  objeto: string;
  numero_contrato: string | null;
  processo_sei: string | null;
  municipio: string | null;
  fase: string | null;
  valor_estimado: number | null;
  id_empresa?: number;
  nome_empresa?: string;
  cnpj?: string;
  portal_obra_url: string | null;
  active_conversation_id?: number | null;
  active_conversation_protocol?: string | null;
  active_conversation_sector?: SectorKey | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  per_page: number;
  last_page: number;
  connected: boolean;
}

export interface BootstrapResponse {
  access: GioAccessContext;
  conversations: Conversation[];
  counts: SectorCounts;
  sectors: Record<SectorKey, SectorInfo>;
  gio: GioSummary;
  ecosystem_apps: EcosystemApp[];
}

export interface PreselectedCompanyPayload {
  gio_empresa_id?: number;
  obra_id?: number;
  company_name: string;
  cnpj?: string;
  processo_sei?: string;
  municipio?: string;
  subject?: string;
}

export interface CompanyLoginResponse {
  token: string;
  expires_at: string;
  empresa: {
    id_empresa: number;
    nome_empresa: string;
    cnpj: string;
    email: string;
    contact_name: string | null;
  };
}

export interface CompanyFirstAccessTokenResponse {
  sent: boolean;
  sender: string;
  email: string;
  delivered_to?: string;
  empresa: {
    id_empresa: number;
    nome_empresa: string;
    cnpj: string;
  };
  expires_in_minutes: number;
  resend_cooldown_seconds: number;
  mail_driver?: string;
  dev_token?: string;
}

export interface CompanyFirstAccessVerifyResponse {
  verified: boolean;
  activation_ticket: string;
  expires_in_minutes: number;
  email: string;
  empresa: {
    id_empresa: number;
    nome_empresa: string;
    cnpj: string;
  };
}

export interface CompanyPasswordResetTokenResponse {
  sent: boolean;
  sender: string;
  email_masked: string;
  delivered_to?: string;
  empresa: {
    id_empresa: number;
    nome_empresa: string;
    cnpj: string;
  };
  expires_in_minutes: number;
  resend_cooldown_seconds: number;
  mail_driver?: string;
  dev_token?: string;
}

export interface CompanyPasswordResetVerifyResponse {
  verified: boolean;
  reset_ticket: string;
  expires_in_minutes: number;
  email_masked: string;
  empresa: {
    id_empresa: number;
    nome_empresa: string;
    cnpj: string;
  };
}

export interface CompanyPasswordResetCompleteResponse {
  reset: boolean;
  message: string;
  empresa: {
    id_empresa: number;
    nome_empresa: string;
    cnpj: string;
  };
}
