import type { SectorKey } from '@/types';

export interface SectorStyle {
  id: SectorKey;
  nome: string;
  sigla: string;
  descricao: string;
  icon: string;
  iconColor: string;
  badgeClass: string;
  dotColor: string;
}

export const SECTOR_ORDER: SectorKey[] = [
  'financas',
  'juridico',
  'projetos',
  'protocolo',
  'subfisco',
];

export const SECTOR_STYLES: Record<SectorKey, SectorStyle> = {
  financas: {
    id: 'financas',
    nome: 'Setor de Finanças',
    sigla: 'SUBFIN / GioFin',
    descricao: 'Saldo de empenho, liquidação de medições, pagamentos e SIAFE.',
    icon: 'bi-cash-stack',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    badgeClass:
      'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/80',
    dotColor: 'bg-emerald-500',
  },
  juridico: {
    id: 'juridico',
    nome: 'Assessoria Jurídica',
    sigla: 'ASJUR',
    descricao: 'Minutas contratuais, reajustes, TAC e pareceres jurídicos.',
    icon: 'bi-file-earmark-text',
    iconColor: 'text-purple-600 dark:text-purple-400',
    badgeClass:
      'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/70 dark:text-purple-300 dark:border-purple-800/80',
    dotColor: 'bg-purple-500',
  },
  projetos: {
    id: 'projetos',
    nome: 'Projetos e Prazos',
    sigla: 'SUBPROJ',
    descricao: 'Projetos executivos, cronogramas e termos aditivos de prazo.',
    icon: 'bi-rulers',
    iconColor: 'text-amber-600 dark:text-amber-400',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
    dotColor: 'bg-amber-500',
  },
  protocolo: {
    id: 'protocolo',
    nome: 'Protocolo e Cadastro',
    sigla: 'PROTOCOLO',
    descricao: 'Credenciamento de empresas, certidões e processos SEI.',
    icon: 'bi-clipboard-check',
    iconColor: 'text-slate-600 dark:text-slate-400',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dotColor: 'bg-slate-500',
  },
  subfisco: {
    id: 'subfisco',
    nome: 'SUBFISCO',
    sigla: 'SUBFISCO',
    descricao: 'Porta de entrada obrigatória de empresas. Triagem técnica e fiscalização.',
    icon: 'bi-shield-check',
    iconColor: 'text-sky-600 dark:text-sky-400',
    badgeClass:
      'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800/80',
    dotColor: 'bg-sky-500',
  },
};

export function getSectorStyle(key: string): SectorStyle {
  return SECTOR_STYLES[(key as SectorKey)] ?? SECTOR_STYLES.subfisco;
}
