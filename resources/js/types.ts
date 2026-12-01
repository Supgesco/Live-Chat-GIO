export type SectorKey = 'subfisco' | 'financas' | 'projetos' | 'juridico' | 'protocolo';
export type FilterSectorKey = 'todos' | SectorKey;
export type ActiveView = 'chat' | 'empresas' | 'obras';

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
  reason: string;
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
  processo_sei: string | null;
  forwarding_history: ForwardingRecord[];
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
  portal_obra_url: string;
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
