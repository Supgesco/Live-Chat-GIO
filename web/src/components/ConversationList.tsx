import React from 'react';
import { SelectGio, type SelectOption } from '@/components/SelectGio';
import {
  CONCLUSION_STATUS_LIST,
  getConclusionStatusStyle,
} from '@/constants/conclusionStatuses';
import { getSectorStyle } from '@/constants/sectors';
import type {
  ConclusionStatusFilter,
  Conversation,
  ConversationStatusFilter,
  FilterSectorKey,
  GioAccessContext,
  SectorCounts,
} from '@/types';

interface ConversationListProps {
  access: GioAccessContext | null;
  activeSector: FilterSectorKey;
  statusFilter: ConversationStatusFilter;
  onStatusFilterChange: (filter: ConversationStatusFilter) => void;
  conclusionFilter: ConclusionStatusFilter;
  onConclusionFilterChange: (filter: ConclusionStatusFilter) => void;
  counts: SectorCounts;
  isConcludedView?: boolean;
  conversations: Conversation[];
  activeId: number | null;
  search: string;
  onSearchChange: (val: string) => void;
  onSelect: (conv: Conversation) => void;
  onOpenNewCompany: () => void;
  loading: boolean;
  hiddenOnMobile?: boolean;
}

export const ConversationList: React.FC<ConversationListProps> = ({
  access,
  activeSector,
  statusFilter,
  onStatusFilterChange,
  conclusionFilter,
  onConclusionFilterChange,
  counts,
  isConcludedView = false,
  conversations,
  activeId,
  search,
  onSearchChange,
  onSelect,
  onOpenNewCompany,
  loading,
  hiddenOnMobile = false,
}) => {
  const isEmpresa = access?.profile === 'empresa';
  const canViewTrash = access?.permissions.can_view_trash ?? false;
  const isTrashView = statusFilter === 'lixeira';
  const effectiveConcluded = isConcludedView || statusFilter === 'concluidos';
  const canOpenChat =
    (access?.permissions.can_open_chat ?? false) && !effectiveConcluded && !isTrashView;

  const filterOptions: SelectOption[] = [
    {
      value: 'ativos',
      label: 'Todos os atendimentos',
      helper: 'Conversas abertas e em andamento',
      icon: 'bi-chat-dots',
      badge: counts.todos,
    },
    {
      value: 'aguardando',
      label: 'Aguardando resposta',
      helper: 'Aguardando retorno da equipe SEIOP',
      icon: 'bi-clock-history',
      badge: counts.aguardando,
    },
    {
      value: 'nao_lidas',
      label: 'Não lidas',
      helper: 'Conversas com mensagens ainda não visualizadas',
      icon: 'bi-envelope-exclamation',
      badge: counts.nao_lidas,
    },
    {
      value: 'concluidos',
      label: 'Chats concluídos',
      helper: 'Atendimentos encerrados para consulta',
      icon: 'bi-check-circle',
      badge: counts.concluidos,
    },
    ...(canViewTrash
      ? [
          {
            value: 'lixeira',
            label: 'Lixeira',
            helper: 'Chats inativos e conversas sem mensagens excluídas',
            icon: 'bi-trash3',
            badge: counts.lixeira,
          },
        ]
      : []),
  ];

  const conclusionFilterOptions: SelectOption[] = [
    {
      value: 'todos',
      label: 'Todas as fases de conclusão',
      helper: 'Exibir todos os atendimentos encerrados',
      icon: 'bi-layers',
    },
    ...CONCLUSION_STATUS_LIST.map((st) => ({
      value: st.key,
      label: st.label,
      helper: st.description,
      icon: st.icon,
    })),
  ];

  const emptyState = (() => {
    if (isTrashView) {
      return {
        icon: 'bi-trash3',
        iconBox:
          'border-red-100 bg-red-50 text-red-600 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400',
        title: 'A lixeira está vazia',
        desc: 'Chats inativos e conversas sem mensagens movidos pelo administrador aparecerão aqui para consulta e restauração.',
      };
    }
    if (effectiveConcluded) {
      return {
        icon: 'bi-check2-circle',
        iconBox:
          'border-emerald-100 bg-emerald-50 text-emerald-600 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-400',
        title: 'Nenhum chat concluído até o momento',
        desc: 'Os atendimentos encerrados aparecerão aqui para consulta do histórico, anexos e impressão SEIOP.',
      };
    }
    if (statusFilter === 'aguardando') {
      return {
        icon: 'bi-clock-history',
        iconBox:
          'border-amber-100 bg-amber-50 text-amber-600 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-400',
        title: 'Nenhum atendimento aguardando resposta',
        desc: 'Todas as conversas abertas neste recorte já foram respondidas.',
      };
    }
    if (statusFilter === 'nao_lidas') {
      return {
        icon: 'bi-check2-all',
        iconBox:
          'border-sky-100 bg-sky-50 text-[#005a92] dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-400',
        title: 'Nenhuma mensagem não lida',
        desc: 'Você está em dia com todas as mensagens recebidas.',
      };
    }
    return {
      icon: 'bi-inbox',
      iconBox:
        'border-sky-100 bg-sky-50 text-[#005a92] dark:border-slate-700 dark:bg-slate-800 dark:text-sky-400',
      title: isEmpresa
        ? 'Sua empresa ainda não possui atendimentos abertos'
        : 'Nenhum atendimento nesta fila',
      desc: isEmpresa
        ? 'Inicie um contato direto e privado com a equipe da SUBFISCO.'
        : 'Os atendimentos direcionados ao seu perfil aparecerão aqui.',
    };
  })();

  return (
    <aside
      className={[
        hiddenOnMobile ? 'hidden md:flex' : 'flex',
        'w-full shrink-0 flex-col border-r border-slate-200/80 bg-slate-50/40 dark:border-slate-800 dark:bg-[#0e1525]/60 md:w-72 lg:w-80 xl:w-[340px]',
      ].join(' ')}
    >
      <div className="space-y-2.5 border-b border-slate-200/70 bg-white p-3.5 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {isTrashView ? (
              <i className="bi bi-trash3-fill text-red-600 dark:text-red-400" />
            ) : effectiveConcluded ? (
              <i className="bi bi-check-circle-fill text-emerald-600 dark:text-emerald-400" />
            ) : null}
            <span>
              {isTrashView
                ? `Lixeira (${conversations.length})`
                : isConcludedView
                  ? isEmpresa
                    ? `Meus Concluídos (${conversations.length})`
                    : `Chats Concluídos (${conversations.length})`
                  : isEmpresa
                    ? `Meus Atendimentos (${conversations.length})`
                    : `Atendimentos (${conversations.length})`}
            </span>
          </span>
        </div>

        {/* Barra de busca */}
        <div className="relative">
          <i className="bi bi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={
              isEmpresa
                ? 'Buscar por protocolo, contrato ou nº automático…'
                : 'Buscar empresa, contrato ou nº automático…'
            }
            className="w-full rounded-xl border border-slate-200/80 bg-slate-50 py-2 pl-9 pr-8 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#005a92] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-slate-700/80 dark:bg-[#1a2234] dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500 dark:focus:bg-[#1a2234] dark:focus:text-slate-100 sm:text-xs"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <i className="bi bi-x-circle-fill text-xs" />
            </button>
          )}
        </div>

        {/* Filtro selecionável abaixo da busca (opção de escolha) */}
        <div className="space-y-2 pt-0.5">
          <SelectGio
            value={isConcludedView ? 'concluidos' : statusFilter}
            onChange={(val) => onStatusFilterChange(val as ConversationStatusFilter)}
            options={filterOptions}
            prefixIcon="bi-funnel"
            ariaLabel="Filtrar atendimentos"
          />

          {effectiveConcluded && (
            <SelectGio
              value={conclusionFilter}
              onChange={(val) => onConclusionFilterChange(val as ConclusionStatusFilter)}
              options={conclusionFilterOptions}
              prefixIcon="bi-flag"
              ariaLabel="Filtrar por fase de conclusão"
            />
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div
          key={`${isConcludedView ? 'concluidos' : statusFilter}-${activeSector}`}
          className={`animate-troca-setor divide-y divide-slate-100 transition-opacity duration-200 dark:divide-slate-800/70 ${
            loading && conversations.length > 0 ? 'opacity-65' : 'opacity-100'
          }`}
        >
          {loading && conversations.length === 0 ? (
            <div className="space-y-3 p-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-20 animate-pulse rounded-xl bg-slate-200/60 dark:bg-slate-800/60"
                />
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <div
                className={`mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border ${emptyState.iconBox}`}
              >
                <i className={`bi ${emptyState.icon} text-xl`} />
              </div>
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {emptyState.title}
              </h4>
              <p className="mt-1 max-w-[230px] text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                {emptyState.desc}
              </p>
              {canOpenChat && statusFilter === 'ativos' && (
                <button
                  type="button"
                  onClick={onOpenNewCompany}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#005a92] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#075f9a] cursor-pointer"
                >
                  <i className="bi bi-plus-circle-fill" />
                  {isEmpresa ? 'Iniciar Atendimento SUBFISCO' : 'Entrar em contato com empresa'}
                </button>
              )}
            </div>
          ) : (
            conversations.map((conv) => {
              const isActive = activeId === conv.id;
              const sector = getSectorStyle(conv.current_sector);
              const isClosed = conv.status === 'concluido';
              const conclusionStyle = isClosed
                ? getConclusionStatusStyle(conv.conclusion_status)
                : null;
              const isTrashed = Boolean(conv.is_trashed);
              const unread = conv.unread_count ?? 0;
              const awaiting = Boolean(conv.awaiting_reply) && !isClosed && !isTrashed;

              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onSelect(conv)}
                  className={[
                    'flex w-full items-start gap-3 border-l-[3px] p-3.5 text-left transition-all cursor-pointer',
                    isActive
                      ? 'border-[#005a92] bg-sky-50/75 dark:border-sky-400 dark:bg-sky-950/35'
                      : 'border-transparent bg-transparent hover:bg-white dark:hover:bg-slate-800/40',
                  ].join(' ')}
                >
                  <div className="relative mt-0.5 shrink-0">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-[#005a92] shadow-2xs dark:border-slate-700 dark:bg-[#1a2234] dark:text-sky-400">
                      <i className="bi bi-buildings text-base" />
                    </div>
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-[#111827] ${
                        isTrashed
                          ? 'bg-red-500'
                          : isClosed && conclusionStyle
                            ? conclusionStyle.dotClass
                            : awaiting
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                      }`}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <h3 className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                        {isEmpresa ? conv.subtitle || conv.protocol || conv.title : conv.title}
                      </h3>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {unread > 0 && (
                          <span
                            title={`${unread} mensagem(ns) não lida(s)`}
                            className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#005a92] px-1 text-[9.5px] font-extrabold text-white dark:bg-sky-500"
                          >
                            {unread}
                          </span>
                        )}
                        {conv.last_message?.time && (
                          <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                            {conv.last_message.time}
                          </span>
                        )}
                      </div>
                    </div>

                    <p
                      className={`mb-2 line-clamp-1 text-[11px] ${
                        unread > 0
                          ? 'font-semibold text-slate-800 dark:text-slate-200'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {conv.last_message?.content || conv.subtitle || 'Sem mensagens'}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[9.5px] font-extrabold ${sector.badgeClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${sector.dotColor}`} />
                          {sector.sigla}
                        </span>
                        {isTrashed && (
                          <span className="inline-flex items-center gap-0.5 rounded-md border border-red-200 bg-red-50 px-1.5 py-0.5 text-[9px] font-bold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
                            <i className="bi bi-trash3" />
                            Lixeira
                          </span>
                        )}
                        {!isTrashed && isClosed && conclusionStyle && (
                          <span
                            title={conclusionStyle.label}
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9px] font-bold ${conclusionStyle.badgeClass}`}
                          >
                            <i className={`bi ${conclusionStyle.icon}`} />
                            {conclusionStyle.shortLabel}
                          </span>
                        )}
                        {awaiting && (
                          <span className="inline-flex items-center gap-0.5 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                            <i className="bi bi-clock" />
                            Aguardando
                          </span>
                        )}
                      </div>

                      {conv.protocol && (
                        <span className="font-mono text-[9.5px] font-semibold text-slate-400 dark:text-slate-500">
                          {conv.protocol}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
};
