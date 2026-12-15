import React, { useEffect, useMemo, useRef, useState } from 'react';
import { chatApi } from '@/api/chatApi';
import { getConclusionStatusStyle } from '@/constants/conclusionStatuses';
import { getSectorStyle } from '@/constants/sectors';
import type {
  ChatHistoryAnalytics,
  ChatHistoryMode,
  ConclusionStatusKey,
  GioAccessContext,
  SectorCounts,
  SectorKey,
} from '@/types';

type ActiveHistoryFilter = 'todos' | 'aguardando' | 'nao_lidas';
type ConcludedHistoryFilter = 'todos' | 'concluidos' | 'excluidos';
type HistoryKpiMenu =
  | 'total'
  | 'aguardando'
  | 'nao_lidas'
  | 'concluidos'
  | 'sucesso'
  | 'excluidos'
  | null;

interface ChatHistoryPanelProps {
  mode: ChatHistoryMode;
  access: GioAccessContext | null;
  counts: SectorCounts;
  onOpenConversation: (conversationId: number, isClosed?: boolean, isTrashed?: boolean) => void;
}

function pct(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.min(100, Math.round((part / whole) * 100));
}

export const ChatHistoryPanel: React.FC<ChatHistoryPanelProps> = ({
  mode,
  access,
  counts,
  onOpenConversation,
}) => {
  const isEmpresa = access?.profile === 'empresa';
  const canViewTrash = access?.permissions.can_view_trash ?? false;
  const isConcludedMode = mode === 'concluidos';

  const [data, setData] = useState<ChatHistoryAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<ActiveHistoryFilter>('todos');
  const [concludedFilter, setConcludedFilter] = useState<ConcludedHistoryFilter>('todos');
  const [sectorFilter, setSectorFilter] = useState<'todos' | SectorKey>('todos');
  const [conclusionFilter, setConclusionFilter] = useState<'todos' | ConclusionStatusKey>('todos');
  const [query, setQuery] = useState('');
  const [openMenu, setOpenMenu] = useState<HistoryKpiMenu>(null);
  const kpiGridRef = useRef<HTMLDivElement | null>(null);

  // Reseta filtros locais sempre que alternar entre modo Atendimento Online e Chats Concluídos
  useEffect(() => {
    setActiveFilter('todos');
    setConcludedFilter('todos');
    setSectorFilter('todos');
    setConclusionFilter('todos');
    setQuery('');
    setOpenMenu(null);
  }, [mode]);

  useEffect(() => {
    if (!openMenu) return;
    const onOutside = (e: MouseEvent) => {
      if (kpiGridRef.current && !kpiGridRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await chatApi.getChatHistoryAnalytics(mode);
        if (active) setData(res);
      } catch {
        if (active) setData(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [
    mode,
    access?.profile,
    access?.empresa?.id_empresa,
    counts.todos,
    counts.concluidos,
    counts.aguardando,
    counts.nao_lidas,
    counts.lixeira,
  ]);

  const clearAll = () => {
    setActiveFilter('todos');
    setConcludedFilter('todos');
    setSectorFilter('todos');
    setConclusionFilter('todos');
    setQuery('');
  };

  const toggleSector = (target: SectorKey) => {
    setSectorFilter((prev) => (prev === target ? 'todos' : target));
  };

  const toggleConclusion = (target: ConclusionStatusKey) => {
    setConclusionFilter((prev) => {
      const next = prev === target ? 'todos' : target;
      if (next !== 'todos') {
        setConcludedFilter('concluidos');
      }
      return next;
    });
  };

  const filteredItems = useMemo(() => {
    const list = data?.recentes ?? [];
    const q = query
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

    return list.filter((item) => {
      const isTrashed = Boolean(item.is_trashed);
      const isClosed = item.status === 'concluido';

      if (!isConcludedMode) {
        if (isClosed || isTrashed) return false;
        if (activeFilter === 'aguardando' && !item.awaiting_reply) return false;
        if (activeFilter === 'nao_lidas' && item.unread_count <= 0) return false;
      } else {
        if (concludedFilter === 'concluidos' && (isTrashed || !isClosed)) return false;
        if (concludedFilter === 'excluidos' && !isTrashed) return false;
        if (conclusionFilter !== 'todos') {
          if (isTrashed || !isClosed) return false;
          const val = item.conclusion_status ?? 'concluido_sucesso';
          if (val !== conclusionFilter) return false;
        }
      }

      if (sectorFilter !== 'todos' && item.current_sector !== sectorFilter) return false;

      if (q) {
        const hay = [
          item.title,
          item.subtitle ?? '',
          item.protocol ?? '',
          item.processo_sei ?? '',
          item.municipio ?? '',
        ]
          .join(' ')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [
    data?.recentes,
    isConcludedMode,
    activeFilter,
    concludedFilter,
    sectorFilter,
    conclusionFilter,
    query,
  ]);

  const kpis = data?.kpis;
  const ativos = kpis?.ativos ?? counts.todos;
  const aguardando = kpis?.aguardando ?? counts.aguardando;
  const naoLidas = kpis?.nao_lidas ?? counts.nao_lidas;
  const concluidos = kpis?.concluidos ?? counts.concluidos;
  const excluidos = kpis?.excluidos ?? (canViewTrash ? counts.lixeira : 0);
  const totalInView = isConcludedMode ? (kpis?.total ?? concluidos + excluidos) : (kpis?.total ?? ativos);

  const sucessoCount =
    (data?.por_conclusao ?? []).find((c) => c.key === 'concluido_sucesso')?.total ?? 0;

  const hasAnyFilter =
    sectorFilter !== 'todos' ||
    query.trim() !== '' ||
    (!isConcludedMode
      ? activeFilter !== 'todos'
      : concludedFilter !== 'todos' || conclusionFilter !== 'todos');

  const activeChips: Array<{ key: string; label: string; onRemove: () => void }> = [];
  if (!isConcludedMode && activeFilter !== 'todos') {
    activeChips.push({
      key: 'activeFilter',
      label: activeFilter === 'aguardando' ? 'Status: Aguardando resposta' : 'Status: Não lidas',
      onRemove: () => setActiveFilter('todos'),
    });
  }
  if (isConcludedMode && concludedFilter !== 'todos') {
    activeChips.push({
      key: 'concludedFilter',
      label:
        concludedFilter === 'excluidos'
          ? 'Origem: Excluídos / Lixeira'
          : 'Origem: Concluídos / Arquivados',
      onRemove: () => {
        setConcludedFilter('todos');
        setConclusionFilter('todos');
      },
    });
  }
  if (sectorFilter !== 'todos') {
    activeChips.push({
      key: 'sector',
      label: `Setor: ${getSectorStyle(sectorFilter).sigla}`,
      onRemove: () => setSectorFilter('todos'),
    });
  }
  if (isConcludedMode && conclusionFilter !== 'todos') {
    activeChips.push({
      key: 'conclusion',
      label: `Conclusão: ${getConclusionStatusStyle(conclusionFilter).shortLabel}`,
      onRemove: () => setConclusionFilter('todos'),
    });
  }
  if (query.trim()) {
    activeChips.push({
      key: 'q',
      label: `Busca: "${query.trim()}"`,
      onRemove: () => setQuery(''),
    });
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-4 px-3 pb-4 pt-1 sm:px-0 sm:pb-0 sm:pt-0 animate-[surgir_0.28s_ease-out_both]">
      {/* Cards KPI com Card Flutuante de Opções */}
      {!isConcludedMode ? (
        /* MODO ATENDIMENTO ONLINE — somente atendimentos ativos/gerais (sem concluídos) */
        <div ref={kpiGridRef} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* Card 1: Atendimentos em Andamento */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={openMenu === 'total'}
              aria-haspopup="menu"
              onClick={() => setOpenMenu((prev) => (prev === 'total' ? null : 'total'))}
              title="Abrir opções de filtro geral e por setor"
              className={`cartao-kpi group flex h-full w-full flex-col justify-between text-left transition cursor-pointer ${
                openMenu === 'total' || !hasAnyFilter
                  ? 'ring-2 ring-[#005a92]/50 bg-sky-50/40 dark:bg-sky-950/20 dark:ring-sky-400/50'
                  : 'hover:ring-1 hover:ring-[#005a92]/30'
              }`}
              style={{ ['--cor' as string]: '#005a92' }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {isEmpresa ? 'Meus Atendimentos Ativos' : 'Atendimentos em Andamento'}
                  </span>
                  <i className="bi bi-chat-dots-fill text-[#005a92] dark:text-sky-400" />
                </div>
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {ativos.toLocaleString('pt-BR')}
                </p>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEmpresa
                    ? 'Conversas abertas com a SEIOP'
                    : `${kpis?.empresas_distintas ?? 0} empresa(s) em atendimento`}
                </span>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-gray-800">
                {!hasAnyFilter ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#005a92]/10 px-2 py-0.5 text-[10px] font-bold text-[#005a92] dark:bg-sky-500/20 dark:text-sky-300">
                    <i className="bi bi-check-circle-fill text-[9px]" />
                    Todos ativos
                  </span>
                ) : sectorFilter !== 'todos' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#005a92]/10 px-2 py-0.5 text-[10px] font-bold text-[#005a92] dark:bg-sky-500/20 dark:text-sky-300">
                    <i className="bi bi-funnel-fill text-[9px]" />
                    {getSectorStyle(sectorFilter).sigla}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-[#005a92] dark:group-hover:text-sky-300">
                    <i className="bi bi-sliders2 text-[9.5px]" />
                    Opções de filtro
                  </span>
                )}
                <i
                  className={`bi bi-chevron-down text-[11px] text-slate-400 transition-transform duration-200 ${
                    openMenu === 'total' ? 'rotate-180 text-[#005a92] dark:text-sky-400' : ''
                  }`}
                />
              </div>
            </button>

            {openMenu === 'total' && (
              <div
                role="menu"
                className="absolute left-0 top-full z-40 mt-2 w-full min-w-[248px] overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-[#111827] animate-[surgir_0.16s_ease-out_both]"
              >
                <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Atendimentos Gerais (Ativos)
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    clearAll();
                    setOpenMenu(null);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                    !hasAnyFilter
                      ? 'bg-sky-50 font-bold text-[#005a92] dark:bg-sky-950/60 dark:text-sky-300'
                      : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <i className="bi bi-grid-fill text-[11px]" />
                    <span>Exibir todos ativos (limpar filtros)</span>
                  </span>
                  {!hasAnyFilter && <i className="bi bi-check-lg text-xs" />}
                </button>

                {(data?.por_setor ?? []).length > 0 && (
                  <>
                    <div className="my-1.5 border-t border-slate-100 dark:border-slate-800" />
                    <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Filtrar por Setor SEIOP
                    </p>
                    {(data?.por_setor ?? []).map((item) => {
                      const style = getSectorStyle(item.setor);
                      const active = sectorFilter === item.setor;
                      return (
                        <button
                          key={item.setor}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            toggleSector(item.setor);
                            setOpenMenu(null);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                            active
                              ? 'bg-sky-50 font-bold text-[#005a92] dark:bg-sky-950/60 dark:text-sky-300'
                              : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span className={`h-2 w-2 rounded-full ${style.dotColor}`} />
                            <span>{item.label}</span>
                          </span>
                          <span className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            <span>{item.total}</span>
                            {active && (
                              <i className="bi bi-check-lg text-[#005a92] dark:text-sky-300" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Card 2: Aguardando Resposta */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={openMenu === 'aguardando'}
              aria-haspopup="menu"
              onClick={() => setOpenMenu((prev) => (prev === 'aguardando' ? null : 'aguardando'))}
              title="Abrir opções de filtro de chats aguardando resposta"
              className={`cartao-kpi group flex h-full w-full flex-col justify-between text-left transition cursor-pointer ${
                openMenu === 'aguardando' || activeFilter === 'aguardando'
                  ? 'ring-2 ring-amber-500/70 bg-amber-50/40 dark:bg-amber-950/20 dark:ring-amber-400/60'
                  : 'hover:ring-1 hover:ring-amber-400/40'
              }`}
              style={{ ['--cor' as string]: '#d97706' }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Aguardando Resposta
                  </span>
                  <i className="bi bi-clock-history text-amber-500" />
                </div>
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {aguardando.toLocaleString('pt-BR')}
                </p>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {pct(aguardando, ativos)}% dos atendimentos ativos
                </span>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-gray-800">
                {activeFilter === 'aguardando' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                    <i className="bi bi-funnel-fill text-[9px]" />
                    Aguardando
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-amber-600 dark:group-hover:text-amber-300">
                    <i className="bi bi-funnel text-[9px]" />
                    Filtrar opções
                  </span>
                )}
                <i
                  className={`bi bi-chevron-down text-[11px] text-slate-400 transition-transform duration-200 ${
                    openMenu === 'aguardando' ? 'rotate-180 text-amber-600 dark:text-amber-400' : ''
                  }`}
                />
              </div>
            </button>

            {openMenu === 'aguardando' && (
              <div
                role="menu"
                className="absolute left-0 top-full z-40 mt-2 w-full min-w-[238px] overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-[#111827] animate-[surgir_0.16s_ease-out_both]"
              >
                <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Pendências de Retorno
                </div>
                {(
                  [
                    {
                      value: 'todos',
                      label: 'Todos os ativos',
                      icon: 'bi-layers',
                      count: ativos,
                    },
                    {
                      value: 'aguardando',
                      label: 'Apenas aguardando resposta',
                      icon: 'bi-clock-history',
                      count: aguardando,
                    },
                  ] as const
                ).map((opt) => {
                  const active = activeFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActiveFilter(opt.value);
                        setOpenMenu(null);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                        active
                          ? 'bg-amber-50 font-bold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                          : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <i className={`bi ${opt.icon} text-[11px]`} />
                        <span>{opt.label}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="rounded-full bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                          {opt.count}
                        </span>
                        {active && <i className="bi bi-check-lg text-xs" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Card 3: Mensagens Não Lidas */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={openMenu === 'nao_lidas'}
              aria-haspopup="menu"
              onClick={() => setOpenMenu((prev) => (prev === 'nao_lidas' ? null : 'nao_lidas'))}
              title="Abrir opções de filtro de mensagens não lidas"
              className={`cartao-kpi group flex h-full w-full flex-col justify-between text-left transition cursor-pointer ${
                openMenu === 'nao_lidas' || activeFilter === 'nao_lidas'
                  ? 'ring-2 ring-sky-500/70 bg-sky-50/40 dark:bg-sky-950/20 dark:ring-sky-400/60'
                  : 'hover:ring-1 hover:ring-sky-400/40'
              }`}
              style={{ ['--cor' as string]: '#0ea5e9' }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Mensagens Não Lidas
                  </span>
                  <i className="bi bi-envelope-exclamation-fill text-sky-500" />
                </div>
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {naoLidas.toLocaleString('pt-BR')}
                </p>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Conversas com novas interações
                </span>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-gray-800">
                {activeFilter === 'nao_lidas' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-300">
                    <i className="bi bi-funnel-fill text-[9px]" />
                    Não lidas
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-300">
                    <i className="bi bi-funnel text-[9px]" />
                    Filtrar opções
                  </span>
                )}
                <i
                  className={`bi bi-chevron-down text-[11px] text-slate-400 transition-transform duration-200 ${
                    openMenu === 'nao_lidas' ? 'rotate-180 text-sky-600 dark:text-sky-400' : ''
                  }`}
                />
              </div>
            </button>

            {openMenu === 'nao_lidas' && (
              <div
                role="menu"
                className="absolute left-0 top-full z-40 mt-2 w-full min-w-[242px] overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-[#111827] lg:left-auto lg:right-0 animate-[surgir_0.16s_ease-out_both]"
              >
                <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Status de Leitura
                </div>
                {(
                  [
                    {
                      value: 'todos',
                      label: 'Todos os ativos',
                      icon: 'bi-layers',
                      count: ativos,
                    },
                    {
                      value: 'nao_lidas',
                      label: 'Apenas com mensagens não lidas',
                      icon: 'bi-envelope-exclamation',
                      count: naoLidas,
                    },
                  ] as const
                ).map((opt) => {
                  const active = activeFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActiveFilter(opt.value);
                        setOpenMenu(null);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                        active
                          ? 'bg-sky-50 font-bold text-[#005a92] dark:bg-sky-950/60 dark:text-sky-300'
                          : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <i className={`bi ${opt.icon} text-[11px]`} />
                        <span>{opt.label}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="rounded-full bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                          {opt.count}
                        </span>
                        {active && <i className="bi bi-check-lg text-xs" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* MODO CHATS CONCLUÍDOS — concluídos, arquivados e excluídos (lixeira) */
        <div
          ref={kpiGridRef}
          className={`grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 ${
            canViewTrash ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
          }`}
        >
          {/* Card 1: Total Encerrados / Arquivo */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={openMenu === 'total'}
              aria-haspopup="menu"
              onClick={() => setOpenMenu((prev) => (prev === 'total' ? null : 'total'))}
              title="Abrir opções de filtro geral e por setor"
              className={`cartao-kpi group flex h-full w-full flex-col justify-between text-left transition cursor-pointer ${
                openMenu === 'total' || !hasAnyFilter
                  ? 'ring-2 ring-[#005a92]/50 bg-sky-50/40 dark:bg-sky-950/20 dark:ring-sky-400/50'
                  : 'hover:ring-1 hover:ring-[#005a92]/30'
              }`}
              style={{ ['--cor' as string]: '#005a92' }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {canViewTrash ? 'Total Encerrados / Arquivo' : 'Total Concluídos'}
                  </span>
                  <i className="bi bi-archive-fill text-[#005a92] dark:text-sky-400" />
                </div>
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {totalInView.toLocaleString('pt-BR')}
                </p>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEmpresa
                    ? 'Histórico encerrado da sua empresa'
                    : `${kpis?.empresas_distintas ?? 0} empresa(s) no histórico`}
                </span>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-gray-800">
                {!hasAnyFilter ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#005a92]/10 px-2 py-0.5 text-[10px] font-bold text-[#005a92] dark:bg-sky-500/20 dark:text-sky-300">
                    <i className="bi bi-check-circle-fill text-[9px]" />
                    Todos visíveis
                  </span>
                ) : sectorFilter !== 'todos' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#005a92]/10 px-2 py-0.5 text-[10px] font-bold text-[#005a92] dark:bg-sky-500/20 dark:text-sky-300">
                    <i className="bi bi-funnel-fill text-[9px]" />
                    {getSectorStyle(sectorFilter).sigla}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-[#005a92] dark:group-hover:text-sky-300">
                    <i className="bi bi-sliders2 text-[9.5px]" />
                    Opções de filtro
                  </span>
                )}
                <i
                  className={`bi bi-chevron-down text-[11px] text-slate-400 transition-transform duration-200 ${
                    openMenu === 'total' ? 'rotate-180 text-[#005a92] dark:text-sky-400' : ''
                  }`}
                />
              </div>
            </button>

            {openMenu === 'total' && (
              <div
                role="menu"
                className="absolute left-0 top-full z-40 mt-2 w-full min-w-[248px] overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-[#111827] animate-[surgir_0.16s_ease-out_both]"
              >
                <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Histórico de Encerrados
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    clearAll();
                    setOpenMenu(null);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                    !hasAnyFilter
                      ? 'bg-sky-50 font-bold text-[#005a92] dark:bg-sky-950/60 dark:text-sky-300'
                      : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <i className="bi bi-grid-fill text-[11px]" />
                    <span>Exibir todos (limpar filtros)</span>
                  </span>
                  {!hasAnyFilter && <i className="bi bi-check-lg text-xs" />}
                </button>

                {(data?.por_setor ?? []).length > 0 && (
                  <>
                    <div className="my-1.5 border-t border-slate-100 dark:border-slate-800" />
                    <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Filtrar por Setor SEIOP
                    </p>
                    {(data?.por_setor ?? []).map((item) => {
                      const style = getSectorStyle(item.setor);
                      const active = sectorFilter === item.setor;
                      return (
                        <button
                          key={item.setor}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            toggleSector(item.setor);
                            setOpenMenu(null);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                            active
                              ? 'bg-sky-50 font-bold text-[#005a92] dark:bg-sky-950/60 dark:text-sky-300'
                              : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span className={`h-2 w-2 rounded-full ${style.dotColor}`} />
                            <span>{item.label}</span>
                          </span>
                          <span className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            <span>{item.total}</span>
                            {active && (
                              <i className="bi bi-check-lg text-[#005a92] dark:text-sky-300" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Card 2: Chats Concluídos / Arquivados */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={openMenu === 'concluidos'}
              aria-haspopup="menu"
              onClick={() => setOpenMenu((prev) => (prev === 'concluidos' ? null : 'concluidos'))}
              title="Abrir opções de filtro de chats concluídos e fases de encerramento"
              className={`cartao-kpi group flex h-full w-full flex-col justify-between text-left transition cursor-pointer ${
                openMenu === 'concluidos' ||
                concludedFilter === 'concluidos' ||
                conclusionFilter !== 'todos'
                  ? 'ring-2 ring-emerald-500/70 bg-emerald-50/40 dark:bg-emerald-950/20 dark:ring-emerald-400/60'
                  : 'hover:ring-1 hover:ring-emerald-400/40'
              }`}
              style={{ ['--cor' as string]: '#198754' }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Concluídos / Arquivados
                  </span>
                  <i className="bi bi-check-circle-fill text-emerald-600 dark:text-emerald-400" />
                </div>
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {concluidos.toLocaleString('pt-BR')}
                </p>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {pct(concluidos, totalInView)}% do histórico encerrado
                </span>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-gray-800">
                {conclusionFilter !== 'todos' ? (
                  <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                    <i className="bi bi-funnel-fill shrink-0 text-[9px]" />
                    <span className="truncate">
                      {getConclusionStatusStyle(conclusionFilter).shortLabel}
                    </span>
                  </span>
                ) : concludedFilter === 'concluidos' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                    <i className="bi bi-funnel-fill text-[9px]" />
                    Concluídos
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-300">
                    <i className="bi bi-funnel text-[9px]" />
                    Filtrar por fase
                  </span>
                )}
                <i
                  className={`bi bi-chevron-down shrink-0 text-[11px] text-slate-400 transition-transform duration-200 ${
                    openMenu === 'concluidos'
                      ? 'rotate-180 text-emerald-600 dark:text-emerald-400'
                      : ''
                  }`}
                />
              </div>
            </button>

            {openMenu === 'concluidos' && (
              <div
                role="menu"
                className="absolute left-0 top-full z-40 mt-2 w-full min-w-[260px] overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-[#111827] animate-[surgir_0.16s_ease-out_both]"
              >
                <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Chats Concluídos / Arquivados
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setConcludedFilter('concluidos');
                    setConclusionFilter('todos');
                    setOpenMenu(null);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                    concludedFilter === 'concluidos' && conclusionFilter === 'todos'
                      ? 'bg-emerald-50 font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <i className="bi bi-check-circle-fill text-[11px] text-emerald-600 dark:text-emerald-400" />
                    <span>Todos os concluídos</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="rounded-full bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                      {concluidos}
                    </span>
                    {concludedFilter === 'concluidos' && conclusionFilter === 'todos' && (
                      <i className="bi bi-check-lg text-xs" />
                    )}
                  </span>
                </button>

                {(data?.por_conclusao ?? []).length > 0 && (
                  <>
                    <div className="my-1.5 border-t border-slate-100 dark:border-slate-800" />
                    <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Por Fase de Conclusão
                    </p>
                    {(data?.por_conclusao ?? []).map((c) => {
                      const cs = getConclusionStatusStyle(c.key);
                      const active = conclusionFilter === c.key;
                      return (
                        <button
                          key={c.key}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            toggleConclusion(c.key);
                            setOpenMenu(null);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11.5px] transition cursor-pointer ${
                            active
                              ? 'bg-emerald-50 font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span className={`h-2 w-2 shrink-0 rounded-full ${cs.dotClass}`} />
                            <span className="truncate">{cs.shortLabel}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            <span>{c.total}</span>
                            {active && (
                              <i className="bi bi-check-lg text-emerald-700 dark:text-emerald-300" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Card 3: Concluídos com Sucesso */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={openMenu === 'sucesso'}
              aria-haspopup="menu"
              onClick={() => setOpenMenu((prev) => (prev === 'sucesso' ? null : 'sucesso'))}
              title="Abrir opções rápidas de resultado de conclusão"
              className={`cartao-kpi group flex h-full w-full flex-col justify-between text-left transition cursor-pointer ${
                openMenu === 'sucesso' || conclusionFilter === 'concluido_sucesso'
                  ? 'ring-2 ring-teal-500/70 bg-teal-50/40 dark:bg-teal-950/20 dark:ring-teal-400/60'
                  : 'hover:ring-1 hover:ring-teal-400/40'
              }`}
              style={{ ['--cor' as string]: '#0d9488' }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Concluídos c/ Sucesso
                  </span>
                  <i className="bi bi-patch-check-fill text-teal-600 dark:text-teal-400" />
                </div>
                <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {sucessoCount.toLocaleString('pt-BR')}
                </p>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {pct(sucessoCount, concluidos)}% dos chats concluídos
                </span>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-gray-800">
                {conclusionFilter === 'concluido_sucesso' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/15 px-2 py-0.5 text-[10px] font-bold text-teal-800 dark:bg-teal-500/20 dark:text-teal-300">
                    <i className="bi bi-funnel-fill text-[9px]" />
                    Com sucesso
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-teal-600 dark:group-hover:text-teal-300">
                    <i className="bi bi-funnel text-[9px]" />
                    Filtrar resultado
                  </span>
                )}
                <i
                  className={`bi bi-chevron-down text-[11px] text-slate-400 transition-transform duration-200 ${
                    openMenu === 'sucesso' ? 'rotate-180 text-teal-600 dark:text-teal-400' : ''
                  }`}
                />
              </div>
            </button>

            {openMenu === 'sucesso' && (
              <div
                role="menu"
                className="absolute left-0 top-full z-40 mt-2 w-full min-w-[244px] overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-[#111827] animate-[surgir_0.16s_ease-out_both]"
              >
                <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Resultado do Encerramento
                </div>
                {(['concluido_sucesso', 'semi_concluido', 'nao_concluido'] as const).map((k) => {
                  const cs = getConclusionStatusStyle(k);
                  const count =
                    (data?.por_conclusao ?? []).find((c) => c.key === k)?.total ?? 0;
                  const active = conclusionFilter === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        toggleConclusion(k);
                        setOpenMenu(null);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                        active
                          ? 'bg-teal-50 font-bold text-teal-800 dark:bg-teal-950/50 dark:text-teal-300'
                          : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${cs.dotClass}`} />
                        <span>{cs.shortLabel}</span>
                      </span>
                      <span className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        <span>{count}</span>
                        {active && <i className="bi bi-check-lg text-xs" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Card 4 (Admin): Excluídos / Lixeira */}
          {canViewTrash && (
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === 'excluidos'}
                aria-haspopup="menu"
                onClick={() => setOpenMenu((prev) => (prev === 'excluidos' ? null : 'excluidos'))}
                title="Abrir opções de filtro de chats excluídos na lixeira"
                className={`cartao-kpi group flex h-full w-full flex-col justify-between text-left transition cursor-pointer ${
                  openMenu === 'excluidos' || concludedFilter === 'excluidos'
                    ? 'ring-2 ring-rose-500/70 bg-rose-50/40 dark:bg-rose-950/20 dark:ring-rose-400/60'
                    : 'hover:ring-1 hover:ring-rose-400/40'
                }`}
                style={{ ['--cor' as string]: '#dc3545' }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Excluídos / Lixeira
                    </span>
                    <i className="bi bi-trash3-fill text-rose-500" />
                  </div>
                  <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {excluidos.toLocaleString('pt-BR')}
                  </p>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Preservados para auditoria e restauração
                  </span>
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-gray-800">
                  {concludedFilter === 'excluidos' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-800 dark:bg-rose-500/20 dark:text-rose-300">
                      <i className="bi bi-funnel-fill text-[9px]" />
                      Lixeira
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-rose-600 dark:group-hover:text-rose-300">
                      <i className="bi bi-funnel text-[9px]" />
                      Filtrar opções
                    </span>
                  )}
                  <i
                    className={`bi bi-chevron-down text-[11px] text-slate-400 transition-transform duration-200 ${
                      openMenu === 'excluidos' ? 'rotate-180 text-rose-600 dark:text-rose-400' : ''
                    }`}
                  />
                </div>
              </button>

              {openMenu === 'excluidos' && (
                <div
                  role="menu"
                  className="absolute left-0 top-full z-40 mt-2 w-full min-w-[244px] overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-[#111827] lg:left-auto lg:right-0 animate-[surgir_0.16s_ease-out_both]"
                >
                  <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Origem no Arquivo
                  </div>
                  {(
                    [
                      {
                        value: 'todos',
                        label: 'Concluídos e excluídos',
                        icon: 'bi-layers',
                        count: totalInView,
                      },
                      {
                        value: 'excluidos',
                        label: 'Apenas excluídos (Lixeira)',
                        icon: 'bi-trash3',
                        count: excluidos,
                      },
                      {
                        value: 'concluidos',
                        label: 'Apenas concluídos / arquivados',
                        icon: 'bi-check-circle',
                        count: concluidos,
                      },
                    ] as const
                  ).map((opt) => {
                    const active = concludedFilter === opt.value && conclusionFilter === 'todos';
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setConcludedFilter(opt.value);
                          setConclusionFilter('todos');
                          setOpenMenu(null);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                          active
                            ? 'bg-rose-50 font-bold text-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
                            : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <i className={`bi ${opt.icon} text-[11px]`} />
                          <span>{opt.label}</span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="rounded-full bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                            {opt.count}
                          </span>
                          {active && <i className="bi bi-check-lg text-xs" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Painel Principal do Histórico */}
      <div className="cartao-gio p-4 sm:p-5">
        {loading && !data ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-gray-800/70 lg:col-span-5" />
            <div className="h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-gray-800/70 lg:col-span-7" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Coluna Esquerda */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      {isConcludedMode
                        ? 'Encerrados & Excluídos por Setor'
                        : 'Atendimentos Ativos por Setor SEIOP'}
                    </h3>
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                      Clique direto em um setor para filtrar o histórico
                    </p>
                  </div>
                  {sectorFilter !== 'todos' && (
                    <button
                      type="button"
                      onClick={() => setSectorFilter('todos')}
                      className="rounded-lg bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-[#005a92] hover:bg-sky-200 dark:bg-sky-950 dark:text-sky-300 cursor-pointer"
                    >
                      Limpar ×
                    </button>
                  )}
                </div>
                <div className="space-y-2">
                  {(data?.por_setor ?? []).map((item) => {
                    const style = getSectorStyle(item.setor);
                    const w = pct(item.total, Math.max(1, totalInView));
                    const isSelected = sectorFilter === item.setor;
                    return (
                      <button
                        key={item.setor}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => toggleSector(item.setor)}
                        className={`block w-full rounded-lg border px-2.5 py-2 text-left transition cursor-pointer ${
                          isSelected
                            ? 'border-[#005a92] bg-sky-50 ring-1 ring-[#005a92]/30 dark:border-sky-400 dark:bg-sky-950/60'
                            : 'border-transparent bg-white/80 hover:border-slate-200 hover:bg-white dark:bg-gray-900/60 dark:hover:border-gray-700'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between text-[11px]">
                          <span className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
                            {isSelected ? (
                              <i className="bi bi-check-circle-fill text-[10px] text-[#005a92] dark:text-sky-400" />
                            ) : (
                              <span className={`h-2 w-2 rounded-full ${style.dotColor}`} />
                            )}
                            {item.label}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            {isConcludedMode ? (
                              <>
                                <strong>{item.total}</strong> ({item.concluidos} concl.
                                {canViewTrash ? ` · ${item.excluidos ?? 0} excl.` : ''})
                              </>
                            ) : (
                              <>
                                <strong>{item.total}</strong> ativo{item.total === 1 ? '' : 's'}
                              </>
                            )}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-gray-700">
                          <div
                            className={`h-full rounded-full ${style.dotColor}`}
                            style={{ width: `${Math.max(item.total > 0 ? 6 : 0, w)}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Fases de Conclusão + Lixeira — exibido SOMENTE na aba Chats Concluídos */}
              {isConcludedMode && (
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        Fases de Conclusão & Lixeira
                      </h3>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                        Clique para filtrar por status de encerramento ou exclusão
                      </p>
                    </div>
                    {(conclusionFilter !== 'todos' || concludedFilter === 'excluidos') && (
                      <button
                        type="button"
                        onClick={() => {
                          setConclusionFilter('todos');
                          setConcludedFilter('todos');
                        }}
                        className="rounded-lg bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-[#005a92] hover:bg-sky-200 dark:bg-sky-950 dark:text-sky-300 cursor-pointer"
                      >
                        Limpar ×
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(data?.por_conclusao ?? []).map((c) => {
                      const cs = getConclusionStatusStyle(c.key);
                      const isSelected = conclusionFilter === c.key;
                      return (
                        <button
                          key={c.key}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => toggleConclusion(c.key)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition hover:opacity-90 cursor-pointer ${
                            cs.badgeClass
                          } ${
                            isSelected
                              ? 'ring-2 ring-[#005a92] ring-offset-1 dark:ring-sky-400 dark:ring-offset-gray-900'
                              : ''
                          }`}
                        >
                          <i className={`bi ${isSelected ? 'bi-check-circle-fill' : cs.icon}`} />
                          <span>{cs.shortLabel}:</span>
                          <span className="font-mono">{c.total}</span>
                        </button>
                      );
                    })}
                    {canViewTrash && (
                      <button
                        type="button"
                        aria-pressed={concludedFilter === 'excluidos'}
                        onClick={() => {
                          setConclusionFilter('todos');
                          setConcludedFilter((prev) => (prev === 'excluidos' ? 'todos' : 'excluidos'));
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10.5px] font-bold text-rose-700 transition hover:opacity-90 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-300 cursor-pointer ${
                          concludedFilter === 'excluidos'
                            ? 'ring-2 ring-rose-500 ring-offset-1 dark:ring-offset-gray-900'
                            : ''
                        }`}
                      >
                        <i
                          className={`bi ${
                            concludedFilter === 'excluidos' ? 'bi-check-circle-fill' : 'bi-trash3'
                          }`}
                        />
                        <span>Excluídos (Lixeira):</span>
                        <span className="font-mono">{excluidos}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Coluna Direita: Linha do Tempo Interativa */}
            <div className="flex flex-col rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40 lg:col-span-7">
              <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      {isConcludedMode
                        ? 'Histórico — Concluídos, Arquivados & Excluídos'
                        : 'Histórico — Atendimentos Gerais em Andamento'}
                    </h3>
                    <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600 shadow-2xs dark:bg-gray-900 dark:text-slate-300">
                      {filteredItems.length}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                    {isConcludedMode
                      ? 'Somente conversas encerradas, arquivadas ou movidas para a lixeira'
                      : 'Somente atendimentos gerais em andamento (conversas concluídas ficam na aba Chats Concluídos)'}
                  </p>
                </div>

                <div className="relative w-full sm:w-64">
                  <i className="bi bi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      isEmpresa
                        ? 'Buscar protocolo, contrato…'
                        : 'Buscar empresa, protocolo, município…'
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-gray-700 dark:bg-gray-900 dark:text-slate-100"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Limpar busca"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <i className="bi bi-x-circle-fill text-xs" />
                    </button>
                  )}
                </div>
              </div>

              {activeChips.length > 0 && (
                <div className="mb-3 flex flex-wrap items-center gap-1.5 border-b border-slate-200/70 pb-2.5 dark:border-gray-700/70">
                  {activeChips.map((chip) => (
                    <button
                      key={chip.key}
                      type="button"
                      onClick={chip.onRemove}
                      className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#005a92] transition hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300 cursor-pointer"
                    >
                      <span>{chip.label}</span>
                      <i className="bi bi-x text-xs" />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={clearAll}
                    className="ml-1 text-[10.5px] font-bold text-rose-600 hover:underline dark:text-rose-400 cursor-pointer"
                  >
                    Limpar todos
                  </button>
                </div>
              )}

              {filteredItems.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center py-12 text-center text-xs text-slate-400">
                  <i className="bi bi-clock-history mb-2 text-2xl opacity-50" />
                  <p>
                    {isConcludedMode
                      ? 'Nenhum chat concluído, arquivado ou excluído encontrado para os filtros selecionados.'
                      : 'Nenhum atendimento ativo encontrado para os filtros selecionados.'}
                  </p>
                  {hasAnyFilter && (
                    <button
                      type="button"
                      onClick={clearAll}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#005a92] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#075f9a] cursor-pointer"
                    >
                      <i className="bi bi-arrow-counterclockwise" />
                      <span>Limpar filtros</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
                  {filteredItems.map((rec) => {
                    const sec = getSectorStyle(rec.current_sector);
                    const isTrashed = Boolean(rec.is_trashed);
                    const isClosed = rec.status === 'concluido';
                    const closedStyle =
                      !isTrashed && isClosed
                        ? getConclusionStatusStyle(rec.conclusion_status)
                        : null;

                    return (
                      <div
                        key={`${isTrashed ? 'trash' : 'conv'}-${rec.id}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => onOpenConversation(rec.id, isClosed, isTrashed)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onOpenConversation(rec.id, isClosed, isTrashed);
                          }
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-left transition hover:border-[#005a92]/50 hover:shadow-xs dark:border-gray-700 dark:bg-gray-900/70 dark:hover:border-sky-500/50 cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                              {isEmpresa ? rec.subtitle || rec.protocol || rec.title : rec.title}
                            </span>
                            {rec.protocol && (
                              <span className="font-mono text-[10px] text-slate-400">
                                {rec.protocol}
                              </span>
                            )}
                            {!isConcludedMode && rec.unread_count > 0 && (
                              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#005a92] px-1 text-[9.5px] font-extrabold text-white dark:bg-sky-500">
                                {rec.unread_count}
                              </span>
                            )}
                          </div>

                          {!isEmpresa && rec.subtitle && (
                            <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {rec.subtitle}
                              {rec.municipio ? ` · ${rec.municipio}` : ''}
                            </p>
                          )}

                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSector(rec.current_sector);
                              }}
                              title={`Filtrar histórico pelo setor ${sec.sigla}`}
                              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9.5px] font-extrabold transition hover:opacity-80 cursor-pointer ${sec.badgeClass}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${sec.dotColor}`} />
                              {sec.sigla}
                            </button>

                            {isTrashed ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConclusionFilter('todos');
                                  setConcludedFilter((prev) =>
                                    prev === 'excluidos' ? 'todos' : 'excluidos'
                                  );
                                }}
                                title="Filtrar chats excluídos (Lixeira)"
                                className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[9.5px] font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300 cursor-pointer"
                              >
                                <i className="bi bi-trash3" />
                                Excluído / Lixeira
                              </button>
                            ) : closedStyle ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleConclusion(rec.conclusion_status ?? 'concluido_sucesso');
                                }}
                                title={`Filtrar por ${closedStyle.label}`}
                                className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold transition hover:opacity-80 cursor-pointer ${closedStyle.badgeClass}`}
                              >
                                <i className={`bi ${closedStyle.icon}`} />
                                {closedStyle.shortLabel}
                              </button>
                            ) : rec.awaiting_reply ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveFilter((prev) =>
                                    prev === 'aguardando' ? 'todos' : 'aguardando'
                                  );
                                }}
                                title="Filtrar chats aguardando resposta"
                                className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-700 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300 cursor-pointer"
                              >
                                <i className="bi bi-clock" />
                                Aguardando
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[9.5px] font-bold text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                                Em andamento
                              </span>
                            )}

                            <span className="text-[10px] text-slate-400">
                              {rec.messages_count} msg(s)
                            </span>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <span className="block font-mono text-[10px] text-slate-400">
                            {rec.updated_at_formatted}
                          </span>
                          <span className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-bold text-[#005a92] dark:text-sky-400">
                            Abrir chat <i className="bi bi-arrow-right" />
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
