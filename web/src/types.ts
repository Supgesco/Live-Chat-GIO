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
  ultimo_sei: string | null;
  ultimo_contrato: string | null;
  atendimentos_count: number;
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
