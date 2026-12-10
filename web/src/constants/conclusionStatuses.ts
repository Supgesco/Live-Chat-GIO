import type { ConclusionStatusKey } from '@/types';

export interface ConclusionStatusStyle {
  key: ConclusionStatusKey;
  label: string;
  shortLabel: string;
  description: string;
  icon: string;
  badgeClass: string;
  dotClass: string;
  bannerClass: string;
  bannerIconClass: string;
  cardActiveClass: string;
}

export const CONCLUSION_STATUS_LIST: ConclusionStatusStyle[] = [
  {
    key: 'concluido_sucesso',
    label: 'Concluído com Sucesso',
    shortLabel: 'Concluído c/ Sucesso',
    description: 'Demanda atendida integralmente e finalizada sem pendências.',
    icon: 'bi-check-circle-fill',
    badgeClass:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/80 dark:bg-emerald-950/70 dark:text-emerald-300',
    dotClass: 'bg-emerald-500',
    bannerClass:
      'border-emerald-200/70 bg-emerald-50/75 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-200',
    bannerIconClass: 'text-emerald-600 dark:text-emerald-400',
    cardActiveClass:
      'border-emerald-500 bg-emerald-50/80 ring-2 ring-emerald-500/20 dark:border-emerald-500 dark:bg-emerald-950/40',
  },
  {
    key: 'semi_concluido',
    label: 'Semi-concluído',
    shortLabel: 'Semi-concluído',
    description: 'Atendimento concluído parcialmente ou com pendências complementares.',
    icon: 'bi-pie-chart-fill',
    badgeClass:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-300',
    dotClass: 'bg-amber-500',
    bannerClass:
      'border-amber-200/80 bg-amber-50/80 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200',
    bannerIconClass: 'text-amber-600 dark:text-amber-400',
    cardActiveClass:
      'border-amber-500 bg-amber-50/80 ring-2 ring-amber-500/20 dark:border-amber-500 dark:bg-amber-950/40',
  },
  {
    key: 'nao_concluido',
    label: 'Não Concluído',
    shortLabel: 'Não Concluído',
    description: 'Encerrado sem conclusão da demanda (impedimento técnico ou documental).',
    icon: 'bi-x-circle-fill',
    badgeClass:
      'border-red-200 bg-red-50 text-red-700 dark:border-red-800/80 dark:bg-red-950/70 dark:text-red-300',
    dotClass: 'bg-red-500',
    bannerClass:
      'border-red-200/80 bg-red-50/80 text-red-800 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-200',
    bannerIconClass: 'text-red-600 dark:text-red-400',
    cardActiveClass:
      'border-red-500 bg-red-50/80 ring-2 ring-red-500/20 dark:border-red-500 dark:bg-red-950/40',
  },
  {
    key: 'encerrado_inatividade',
    label: 'Encerrado por Inatividade',
    shortLabel: 'Por Inatividade',
    description: 'Encerrado por ausência prolongada de retorno da empresa.',
    icon: 'bi-clock-history',
    badgeClass:
      'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
    dotClass: 'bg-slate-500',
    bannerClass:
      'border-slate-200 bg-slate-100/80 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200',
    bannerIconClass: 'text-slate-600 dark:text-slate-400',
    cardActiveClass:
      'border-slate-500 bg-slate-100/90 ring-2 ring-slate-500/20 dark:border-slate-400 dark:bg-slate-800/80',
  },
  {
    key: 'cancelado',
    label: 'Cancelado / Desistência',
    shortLabel: 'Cancelado',
    description: 'Solicitação cancelada pela empresa, aberta em duplicidade ou descartada.',
    icon: 'bi-slash-circle-fill',
    badgeClass:
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/80 dark:bg-rose-950/70 dark:text-rose-300',
    dotClass: 'bg-rose-500',
    bannerClass:
      'border-rose-200/80 bg-rose-50/80 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/35 dark:text-rose-200',
    bannerIconClass: 'text-rose-600 dark:text-rose-400',
    cardActiveClass:
      'border-rose-500 bg-rose-50/80 ring-2 ring-rose-500/20 dark:border-rose-500 dark:bg-rose-950/40',
  },
];

const BY_KEY: Record<ConclusionStatusKey, ConclusionStatusStyle> = CONCLUSION_STATUS_LIST.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<ConclusionStatusKey, ConclusionStatusStyle>
);

export function getConclusionStatusStyle(
  key?: ConclusionStatusKey | string | null
): ConclusionStatusStyle {
  if (key && key in BY_KEY) {
    return BY_KEY[key as ConclusionStatusKey];
  }
  return BY_KEY.concluido_sucesso;
}
