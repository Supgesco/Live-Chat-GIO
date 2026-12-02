import React from 'react';
import { getSectorStyle } from '@/constants/sectors';
import type { Conversation, FilterSectorKey, GioAccessContext } from '@/types';

interface ConversationListProps {
  access: GioAccessContext | null;
  activeSector: FilterSectorKey;
  isConcludedView?: boolean;
  conversations: Conversation[];
  activeId: number | null;
  search: string;
  onSearchChange: (val: string) => void;
  onSelect: (conv: Conversation) => void;
  onOpenNewCompany: () => void;
  onClearAll: () => void;
  loading: boolean;
}

export const ConversationList: React.FC<ConversationListProps> = ({
  access,
  activeSector,
  isConcludedView = false,
  conversations,
  activeId,
  search,
  onSearchChange,
  onSelect,
  onOpenNewCompany,
  onClearAll,
  loading,
}) => {
  const isEmpresa = access?.profile === 'empresa';
  const canClearAll = (access?.permissions.can_clear_all ?? false) && !isConcludedView;
  const canOpenChat = (access?.permissions.can_open_chat ?? false) && !isConcludedView;

  return (
    <aside className="flex w-full shrink-0 flex-col border-r border-slate-200/80 bg-slate-50/40 dark:border-slate-800 dark:bg-[#0e1525]/60 sm:w-80 md:w-[340px]">
      <div className="space-y-2.5 border-b border-slate-200/70 bg-white p-3.5 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {isConcludedView && <i className="bi bi-check-circle-fill text-emerald-600 dark:text-emerald-400" />}
            <span>
              {isConcludedView
                ? isEmpresa
                  ? `Meus Concluídos (${conversations.length})`
                  : `Chats Concluídos (${conversations.length})`
                : isEmpresa
                  ? `Meus Atendimentos (${conversations.length})`
                  : `Atendimentos (${conversations.length})`}
            </span>
          </span>
          {canClearAll && conversations.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              title="Limpar todos os atendimentos (SUBFISCO / Administrador)"
              className="rounded-lg border border-red-200/80 px-2 py-1 text-[10.5px] font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40 cursor-pointer"
            >
              <i className="bi bi-trash3 mr-1" />
              Limpar
            </button>
          )}
        </div>

        <div className="relative">
          <i className="bi bi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={
              isEmpresa
                ? 'Buscar por protocolo, contrato ou SEI…'
                : 'Buscar empresa, contrato ou SEI…'
            }
            className="w-full rounded-xl border border-slate-200/80 bg-slate-50 py-2 pl-9 pr-8 text-xs text-slate-900 placeholder-slate-400 transition focus:border-[#005a92] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-slate-700/80 dark:bg-[#1a2234] dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500 dark:focus:bg-[#1a2234] dark:focus:text-slate-100"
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
      </div>

      <div className="flex-1 overflow-y-auto">
        <div
          key={`${isConcludedView ? 'concluidos' : 'ativos'}-${activeSector}`}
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
              className={`mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border ${
                isConcludedView
                  ? 'border-emerald-100 bg-emerald-50 text-emerald-600 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-400'
                  : 'border-sky-100 bg-sky-50 text-[#005a92] dark:border-slate-700 dark:bg-slate-800 dark:text-sky-400'
              }`}
            >
              <i className={`bi ${isConcludedView ? 'bi-check2-circle' : 'bi-inbox'} text-xl`} />
            </div>
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
              {isConcludedView
                ? 'Nenhum chat concluído até o momento'
                : isEmpresa
                  ? 'Sua empresa ainda não possui atendimentos abertos'
                  : 'Nenhum atendimento nesta fila'}
            </h4>
            <p className="mt-1 max-w-[230px] text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {isConcludedView
                ? 'Os atendimentos encerrados aparecerão aqui para consulta do histórico, anexos e impressão SEIOP.'
                : isEmpresa
                  ? 'Inicie um contato direto e privado com a equipe da SUBFISCO.'
                  : 'Os atendimentos direcionados ao seu perfil aparecerão aqui.'}
            </p>
            {canOpenChat && (
              <button
                type="button"
                onClick={onOpenNewCompany}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#005a92] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#075f9a] cursor-pointer"
              >
                <i className="bi bi-plus-circle-fill" />
                {isEmpresa ? 'Iniciar Atendimento SUBFISCO' : 'Empresa Entrar em Contato'}
              </button>
            )}
          </div>
        ) : (
          conversations.map((conv) => {
            const isActive = activeId === conv.id;
            const sector = getSectorStyle(conv.current_sector);
            const isClosed = conv.status === 'concluido';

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
                      isClosed ? 'bg-slate-400' : 'bg-emerald-500'
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <h3 className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                      {isEmpresa ? conv.subtitle || conv.protocol || conv.title : conv.title}
                    </h3>
                    {conv.last_message?.time && (
                      <span className="shrink-0 text-[10px] font-medium text-slate-400 dark:text-slate-500">
                        {conv.last_message.time}
                      </span>
                    )}
                  </div>

                  <p className="mb-2 line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {conv.last_message?.content || conv.subtitle || 'Sem mensagens'}
                  </p>

                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[9.5px] font-extrabold ${sector.badgeClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${sector.dotColor}`} />
                      {sector.sigla}
                    </span>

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
