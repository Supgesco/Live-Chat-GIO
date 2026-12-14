export interface FaseStyle {
  badgeClass: string;
  dotClass: string;
  hexColor: string;
}

const FASE_STYLES: Record<string, FaseStyle> = {
  // Concluída -> Verde
  CONCLUIDA: {
    badgeClass:
      'border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-800/80 dark:bg-emerald-950/75 dark:text-emerald-300',
    dotClass: 'bg-emerald-500',
    hexColor: '#10b981',
  },
  // Não Concluída -> Vermelho
  'NAO CONCLUIDA': {
    badgeClass:
      'border-red-200 bg-red-100 text-red-800 dark:border-red-800/80 dark:bg-red-950/75 dark:text-red-300',
    dotClass: 'bg-red-500',
    hexColor: '#ef4444',
  },
  // Execução -> Laranja (padrão GIO)
  EXECUCAO: {
    badgeClass:
      'border-orange-200 bg-orange-100 text-orange-800 dark:border-orange-800/80 dark:bg-orange-950/75 dark:text-orange-300',
    dotClass: 'bg-orange-500',
    hexColor: '#f97316',
  },
  // Preparação -> Azul (padrão GIO)
  PREPARACAO: {
    badgeClass:
      'border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-800/80 dark:bg-blue-950/75 dark:text-blue-300',
    dotClass: 'bg-blue-500',
    hexColor: '#3b82f6',
  },
  // Suspensa -> Amarelo / Âmbar (padrão GIO)
  SUSPENSA: {
    badgeClass:
      'border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/75 dark:text-amber-300',
    dotClass: 'bg-amber-500',
    hexColor: '#f59e0b',
  },
  // Contratação (Fase Interna) -> Roxo
  'CONTRATACAO (FASE INTERNA)': {
    badgeClass:
      'border-purple-200 bg-purple-100 text-purple-800 dark:border-purple-800/80 dark:bg-purple-950/75 dark:text-purple-300',
    dotClass: 'bg-purple-500',
    hexColor: '#a855f7',
  },
  // Contratação (Fase Externa) -> Índigo
  'CONTRATACAO (FASE EXTERNA)': {
    badgeClass:
      'border-indigo-200 bg-indigo-100 text-indigo-800 dark:border-indigo-800/80 dark:bg-indigo-950/75 dark:text-indigo-300',
    dotClass: 'bg-indigo-500',
    hexColor: '#6366f1',
  },
  // Contratação (Adjudicada) -> Fúcsia
  'CONTRATACAO (ADJUDICADA)': {
    badgeClass:
      'border-fuchsia-200 bg-fuchsia-100 text-fuchsia-800 dark:border-fuchsia-800/80 dark:bg-fuchsia-950/75 dark:text-fuchsia-300',
    dotClass: 'bg-fuchsia-500',
    hexColor: '#d946ef',
  },
  // Contratação (genérica) -> Violeta
  CONTRATACAO: {
    badgeClass:
      'border-violet-200 bg-violet-100 text-violet-800 dark:border-violet-800/80 dark:bg-violet-950/75 dark:text-violet-300',
    dotClass: 'bg-violet-500',
    hexColor: '#8b5cf6',
  },
  // Ata de Registro -> Ciano
  'ATA DE REGISTRO': {
    badgeClass:
      'border-cyan-200 bg-cyan-100 text-cyan-800 dark:border-cyan-800/80 dark:bg-cyan-950/75 dark:text-cyan-300',
    dotClass: 'bg-cyan-500',
    hexColor: '#06b6d4',
  },
  // Transferida -> Cinza Ardósia
  TRANSFERIDA: {
    badgeClass:
      'border-slate-300 bg-slate-200/80 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
    dotClass: 'bg-slate-500',
    hexColor: '#64748b',
  },
  // Pré-Projeto Aprovado -> Verde-azulado (Teal)
  'PRE-PROJETO APROVADO': {
    badgeClass:
      'border-teal-200 bg-teal-100 text-teal-800 dark:border-teal-800/80 dark:bg-teal-950/75 dark:text-teal-300',
    dotClass: 'bg-teal-500',
    hexColor: '#14b8a6',
  },
  // Em Análise / Viabilidade -> Azul Celeste (Sky)
  'EM ANALISE DE VIABILIDADE': {
    badgeClass:
      'border-sky-200 bg-sky-100 text-sky-800 dark:border-sky-800/80 dark:bg-sky-950/75 dark:text-sky-300',
    dotClass: 'bg-sky-500',
    hexColor: '#0ea5e9',
  },
  'EM ANALISE': {
    badgeClass:
      'border-sky-200 bg-sky-100 text-sky-800 dark:border-sky-800/80 dark:bg-sky-950/75 dark:text-sky-300',
    dotClass: 'bg-sky-500',
    hexColor: '#0ea5e9',
  },
  // Paralisada / Cancelada / Rescindida -> Rosa Escuro (Rose)
  PARALISADA: {
    badgeClass:
      'border-rose-200 bg-rose-100 text-rose-800 dark:border-rose-800/80 dark:bg-rose-950/75 dark:text-rose-300',
    dotClass: 'bg-rose-500',
    hexColor: '#f43f5e',
  },
  CANCELADA: {
    badgeClass:
      'border-rose-200 bg-rose-100 text-rose-800 dark:border-rose-800/80 dark:bg-rose-950/75 dark:text-rose-300',
    dotClass: 'bg-rose-500',
    hexColor: '#f43f5e',
  },
  RESCINDIDA: {
    badgeClass:
      'border-rose-200 bg-rose-100 text-rose-800 dark:border-rose-800/80 dark:bg-rose-950/75 dark:text-rose-300',
    dotClass: 'bg-rose-500',
    hexColor: '#f43f5e',
  },
};

const DEFAULT_FASE_STYLE: FaseStyle = {
  badgeClass:
    'border-zinc-200 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  dotClass: 'bg-zinc-500',
  hexColor: '#71717a',
};

function normalizeFase(fase?: string | null): string {
  return (fase ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function getFaseStyle(fase?: string | null): FaseStyle {
  const key = normalizeFase(fase);
  if (!key) return DEFAULT_FASE_STYLE;

  if (FASE_STYLES[key]) {
    return FASE_STYLES[key];
  }

  // IMPORTANTE: verificar "NAO CONCLU" ANTES de "CONCLU" para nunca pintar Não Concluída de verde
  if (key.includes('NAO CONCLU')) return FASE_STYLES['NAO CONCLUIDA'];
  if (key.includes('CONCLU')) return FASE_STYLES.CONCLUIDA;
  if (key.includes('EXECU')) return FASE_STYLES.EXECUCAO;
  if (key.includes('PREPARA')) return FASE_STYLES.PREPARACAO;
  if (key.includes('SUSPENS')) return FASE_STYLES.SUSPENSA;
  if (key.includes('FASE INTERNA')) return FASE_STYLES['CONTRATACAO (FASE INTERNA)'];
  if (key.includes('FASE EXTERNA')) return FASE_STYLES['CONTRATACAO (FASE EXTERNA)'];
  if (key.includes('ADJUDIC')) return FASE_STYLES['CONTRATACAO (ADJUDICADA)'];
  if (key.includes('CONTRATA')) return FASE_STYLES.CONTRATACAO;
  if (key.includes('ATA') || key.includes('REGISTRO')) return FASE_STYLES['ATA DE REGISTRO'];
  if (key.includes('TRANSFER')) return FASE_STYLES.TRANSFERIDA;
  if (key.includes('PRE-PROJETO')) return FASE_STYLES['PRE-PROJETO APROVADO'];
  if (key.includes('ANALISE') || key.includes('VIABILIDADE')) return FASE_STYLES['EM ANALISE'];
  if (key.includes('PARALIS') || key.includes('CANCEL') || key.includes('RESCIND')) {
    return FASE_STYLES.PARALISADA;
  }

  return DEFAULT_FASE_STYLE;
}
