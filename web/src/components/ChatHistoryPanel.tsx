import React, { useEffect, useMemo, useRef, useState } from 'react';
import { chatApi } from '@/api/chatApi';
import { getConclusionStatusStyle } from '@/constants/conclusionStatuses';
import { getSectorStyle } from '@/constants/sectors';
import type {
  ChatHistoryAnalytics,
  ConclusionStatusKey,
  GioAccessContext,
  SectorCounts,
  SectorKey,
} from '@/types';

type HistoryStatusFilter =
  | 'todos'
  | 'ativos'
  | 'aguardando'
  | 'nao_lidas'
  | 'concluidos'
  | 'excluidos';
type ForwardedSectionFilter = 'todas' | 'enviadas' | 'ativas' | 'concluidas';
type HistoryKpiMenu = 'total' | 'andamento' | 'concluidos' | 'excluidos' | null;

interface ChatHistoryPanelProps {
  section?: 'historico' | 'encaminhadas';
  access: GioAccessContext | null;
  counts: SectorCounts;
  onOpenConversation: (conversationId: number, isClosed?: boolean, isTrashed?: boolean) => void;
}

function pct(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.min(100, Math.round((part / whole) * 100));
}

export const ChatHistoryPanel: React.FC<ChatHistoryPanelProps> = ({
  section = 'historico',
  access,
  counts,
  onOpenConversation,
}) => {
  const isEmpresa = access?.profile === 'empresa';
  const canViewTrash = access?.permissions.can_view_trash ?? false;

  const [data, setData] = useState<ChatHistoryAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<HistoryStatusFilter>('todos');
  const [sectorFilter, setSectorFilter] = useState<'todos' | SectorKey>('todos');
  const [conclusionFilter, setConclusionFilter] = useState<'todos' | ConclusionStatusKey>('todos');
  const [forwardedFilter, setForwardedFilter] = useState<ForwardedSectionFilter>('todas');
  const [forwardedTargetSector, setForwardedTargetSector] = useState<'todos' | SectorKey>('todos');
  const [forwardedQuery, setForwardedQuery] = useState('');
  const [query, setQuery] = useState('');
  const [openMenu, setOpenMenu] = useState<HistoryKpiMenu>(null);
  const kpiGridRef = useRef<HTMLDivElement | null>(null);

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
        const res = await chatApi.getChatHistoryAnalytics('todos');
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
    access?.profile,
    access?.empresa?.id_empresa,
    counts.todos,
    counts.concluidos,
    counts.aguardando,
    counts.nao_lidas,
    counts.lixeira,
    counts.encaminhados_historico,
    counts.encaminhadas_total,
  ]);

  const clearAll = () => {
    setStatusFilter('todos');
    setSectorFilter('todos');
    setConclusionFilter('todos');
    setQuery('');
  };

  const toggleSector = (target: SectorKey) => {
    setSectorFilter((prev) => (prev === target ? 'todos' : target));
  };

  const toggleConclusion = (target: ConclusionStatusKey) => {
    const next = conclusionFilter === target ? 'todos' : target;
    setConclusionFilter(next);
    if (next !== 'todos' && statusFilter !== 'todos' && statusFilter !== 'concluidos') {
      setStatusFilter('todos');
    }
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

      if (statusFilter === 'ativos' && (isClosed || isTrashed)) return false;
      if (statusFilter === 'aguardando' && (isClosed || isTrashed || !item.awaiting_reply)) {
        return false;
      }
      if (statusFilter === 'nao_lidas' && (isClosed || isTrashed || item.unread_count <= 0)) {
        return false;
      }
      if (statusFilter === 'concluidos' && (isTrashed || !isClosed)) return false;
      if (statusFilter === 'excluidos' && !isTrashed) return false;

      if (conclusionFilter !== 'todos') {
        if (isTrashed || !isClosed) return false;
        const val = item.conclusion_status ?? 'concluido_sucesso';
        if (val !== conclusionFilter) return false;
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
  }, [data?.recentes, statusFilter, sectorFilter, conclusionFilter, query]);

  const forwardedOutAll = useMemo(() => {
    const raw =
      data?.encaminhadas ?? (data?.recentes ?? []).filter((item) => Boolean(item.has_forwarding));
    return raw.filter((item) => Boolean(item.forwarded_out_history));
  }, [data?.encaminhadas, data?.recentes]);

  const forwardedTargetSectorOptions = useMemo(() => {
    const allOrder: SectorKey[] = ['subfisco', 'financas', 'projetos', 'juridico', 'protocolo'];
    const ownSectors = access?.allowed_sectors ?? [];
    const targetKeys =
      ownSectors.length > 0 && !(access?.permissions.can_view_all_conversations ?? false)
        ? allOrder.filter((s) => !ownSectors.includes(s))
        : allOrder;

    return targetKeys.map((key) => {
      const style = getSectorStyle(key);
      const count = forwardedOutAll.filter((item) => item.current_sector === key).length;
      return {
        key,
        label: style.sigla,
        fullLabel: style.nome,
        dotColor: style.dotColor,
        badgeClass: style.badgeClass,
        count,
      };
    });
  }, [access?.allowed_sectors, access?.permissions.can_view_all_conversations, forwardedOutAll]);

  const forwardedItems = useMemo(() => {
    const raw =
      data?.encaminhadas ?? (data?.recentes ?? []).filter((item) => Boolean(item.has_forwarding));
    const q = forwardedQuery
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

    return raw.filter((item) => {
      const isClosed = item.status === 'concluido';
      if (forwardedFilter === 'enviadas') {
        if (!item.forwarded_out_history) return false;
        if (forwardedTargetSector !== 'todos' && item.current_sector !== forwardedTargetSector) {
          return false;
        }
      }
      if (forwardedFilter === 'ativas' && (isClosed || item.is_trashed)) return false;
      if (forwardedFilter === 'concluidas' && (!isClosed || item.is_trashed)) return false;
      if (q) {
        const hay = [
          item.title,
          item.subtitle ?? '',
          item.protocol ?? '',
          item.processo_sei ?? '',
          item.municipio ?? '',
          item.last_forwarding?.from_sector ?? '',
          item.current_sector ?? '',
        ]
          .join(' ')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.encaminhadas, data?.recentes, forwardedFilter, forwardedTargetSector, forwardedQuery]);

  const totalForwarded =
    data?.kpis?.encaminhadas_total ??
    (data?.encaminhadas?.length ??
      (data?.recentes ?? []).filter((item) => Boolean(item.has_forwarding)).length);
  const totalForwardedOut = data?.kpis?.encaminhados_outros_setores ?? 0;

  const kpis = data?.kpis;
  const ativos = kpis?.ativos ?? counts.todos;
  const aguardando = kpis?.aguardando ?? counts.aguardando;
  const naoLidas = kpis?.nao_lidas ?? counts.nao_lidas;
  const concluidos = kpis?.concluidos ?? counts.concluidos;
  const excluidos = kpis?.excluidos ?? (canViewTrash ? counts.lixeira : 0);
  const totalChats = kpis?.total ?? ativos + concluidos + excluidos;

  const hasAnyFilter =
    statusFilter !== 'todos' ||
    sectorFilter !== 'todos' ||
    conclusionFilter !== 'todos' ||
    query.trim() !== '';

  const activeChips: Array<{ key: string; label: string; onRemove: () => void }> = [];
  if (statusFilter !== 'todos') {
    const labels: Record<HistoryStatusFilter, string> = {
      todos: 'Todos',
      ativos: 'Status: Em andamento',
      aguardando: 'Status: Aguardando resposta',
      nao_lidas: 'Status: Não lidas',
      concluidos: 'Status: Concluídos',
      excluidos: 'Status: Excluídos / Lixeira',
    };
    activeChips.push({
      key: 'status',
      label: labels[statusFilter],
      onRemove: () => {
        setStatusFilter('todos');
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
  if (conclusionFilter !== 'todos') {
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

  const isAndamentoActive =
    statusFilter === 'ativos' || statusFilter === 'aguardando' || statusFilter === 'nao_lidas';

  if (section === 'encaminhadas') {
    return (
      <div className="mx-auto w-full max-w-[1600px] space-y-4 px-3 pb-4 pt-1 sm:px-0 sm:pb-0 sm:pt-0 animate-[surgir_0.28s_ease-out_both]">
        <div className="cartao-gio p-4 sm:p-5">
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
                  <i className="bi bi-arrow-left-right text-xs" />
                </span>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Conversas Encaminhadas
                </h3>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                  {forwardedItems.length}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {isEmpresa
                  ? 'Atendimentos da sua empresa que foram encaminhados entre setores da SEIOP.'
                  : 'Histórico de conversas encaminhadas entre setores no seu escopo — clique para consultar.'}
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="relative w-full sm:w-64">
                <i className="bi bi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
                <input
                  type="text"
                  value={forwardedQuery}
                  onChange={(e) => setForwardedQuery(e.target.value)}
                  placeholder={
                    isEmpresa
                      ? 'Buscar protocolo, setor…'
                      : 'Buscar empresa, protocolo, setor…'
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-gray-700 dark:bg-gray-900 dark:text-slate-100"
                />
                {forwardedQuery && (
                  <button
                    type="button"
                    onClick={() => setForwardedQuery('')}
                    aria-label="Limpar busca"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <i className="bi bi-x-circle-fill text-xs" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'todas', label: 'Todas', count: totalForwarded },
                    ...(totalForwardedOut > 0
                      ? [{ key: 'enviadas', label: 'Enviadas a outros setores', count: totalForwardedOut }]
                      : []),
                    { key: 'ativas', label: 'Em andamento', count: null },
                    { key: 'concluidas', label: 'Concluídas', count: null },
                  ] as Array<{ key: ForwardedSectionFilter; label: string; count: number | null }>
                ).map((opt) => {
                  const active = forwardedFilter === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        setForwardedFilter(opt.key);
                        if (opt.key !== 'enviadas') {
                          setForwardedTargetSector('todos');
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition cursor-pointer ${
                        active
                          ? 'border-indigo-500 bg-indigo-600 text-white shadow-2xs dark:border-indigo-400 dark:bg-indigo-500'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700 dark:border-gray-700 dark:bg-gray-900 dark:text-slate-300 dark:hover:border-indigo-500/60 dark:hover:text-indigo-300'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {opt.count !== null && (
                        <span
                          className={`rounded-full px-1.5 py-0.2 font-mono text-[9.5px] ${
                            active
                              ? 'bg-white/20 text-white'
                              : 'bg-slate-100 text-slate-500 dark:bg-gray-800 dark:text-slate-300'
                          }`}
                        >
                          {opt.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Filtro por setor de destino quando "Enviadas a outros setores" está ativo */}
          {forwardedFilter === 'enviadas' && (
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200/70 bg-indigo-50/50 px-3 py-2.5 dark:border-indigo-900/60 dark:bg-indigo-950/25 animate-troca-setor">
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                <i className="bi bi-funnel-fill text-[10px]" />
                <span>Setor destino:</span>
              </span>

              <button
                type="button"
                aria-pressed={forwardedTargetSector === 'todos'}
                onClick={() => setForwardedTargetSector('todos')}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition cursor-pointer ${
                  forwardedTargetSector === 'todos'
                    ? 'border-[#005a92] bg-[#005a92] text-white shadow-2xs dark:border-sky-500 dark:bg-sky-600'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-[#005a92]/40 hover:text-[#005a92] dark:border-gray-700 dark:bg-gray-900 dark:text-slate-300 dark:hover:border-sky-500/50 dark:hover:text-sky-300'
                }`}
              >
                <span>Todos os setores</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 font-mono text-[9.5px] ${
                    forwardedTargetSector === 'todos'
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-500 dark:bg-gray-800 dark:text-slate-300'
                  }`}
                >
                  {forwardedOutAll.length}
                </span>
              </button>

              {forwardedTargetSectorOptions.map((secOpt) => {
                const isSelected = forwardedTargetSector === secOpt.key;
                const isDimmed = forwardedTargetSector !== 'todos' && !isSelected;
                return (
                  <button
                    key={secOpt.key}
                    type="button"
                    aria-pressed={isSelected}
                    title={`Filtrar enviadas para ${secOpt.fullLabel} (${secOpt.count})`}
                    onClick={() =>
                      setForwardedTargetSector((prev) => (prev === secOpt.key ? 'todos' : secOpt.key))
                    }
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition-[opacity,box-shadow,filter] duration-150 cursor-pointer ${secOpt.badgeClass} ${
                      isSelected
                        ? 'ring-2 ring-inset ring-current/45 shadow-2xs'
                        : isDimmed
                          ? 'opacity-55 hover:opacity-100'
                          : 'hover:brightness-95 dark:hover:brightness-110'
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${secOpt.dotColor}`} />
                    <span>{secOpt.label}</span>
                    <span className="rounded-full bg-black/5 px-1.5 py-0.2 font-mono text-[9.5px] font-extrabold tabular-nums dark:bg-white/10">
                      {secOpt.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {loading && !data ? (
            <div className="h-40 animate-pulse rounded-xl bg-slate-100 dark:bg-gray-800/70" />
          ) : forwardedItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 py-12 text-center text-xs text-slate-400 dark:border-gray-800 dark:bg-gray-800/30">
              <i className="bi bi-arrow-left-right mb-2 text-2xl opacity-50" />
              <p>Nenhuma conversa encaminhada encontrada para o filtro selecionado.</p>
              {(forwardedFilter !== 'todas' ||
                forwardedTargetSector !== 'todos' ||
                forwardedQuery.trim() !== '') && (
                <button
                  type="button"
                  onClick={() => {
                    setForwardedFilter('todas');
                    setForwardedTargetSector('todos');
                    setForwardedQuery('');
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#005a92] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#075f9a] cursor-pointer"
                >
                  <i className="bi bi-arrow-counterclockwise" />
                  <span>Limpar filtros</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {forwardedItems.map((rec) => {
                const targetSec = getSectorStyle(rec.current_sector);
                const lastFwd = rec.last_forwarding;
                const originKey = (lastFwd?.from_sector || 'subfisco').toLowerCase();
                const originSec = getSectorStyle(originKey);
                const isTrashed = Boolean(rec.is_trashed);
                const isClosed = rec.status === 'concluido';
                const closedStyle =
                  !isTrashed && isClosed ? getConclusionStatusStyle(rec.conclusion_status) : null;

                return (
                  <button
                    key={`fwd-${rec.id}`}
                    type="button"
                    onClick={() => onOpenConversation(rec.id, isClosed, isTrashed)}
                    className="flex w-full flex-col justify-between gap-2 rounded-xl border border-slate-200/80 bg-white p-3.5 text-left transition hover:border-indigo-400/70 hover:shadow-xs dark:border-gray-700 dark:bg-gray-900/70 dark:hover:border-indigo-500/60 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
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
                        </div>
                        {!isEmpresa && rec.subtitle && (
                          <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {rec.subtitle}
                            {rec.municipio ? ` · ${rec.municipio}` : ''}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-slate-400">
                        {lastFwd?.date_time || rec.updated_at_formatted}
                      </span>
                    </div>

                    {/* Trilha de encaminhamento: Origem -> Destino */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9.5px] font-extrabold ${originSec.badgeClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${originSec.dotColor}`} />
                        {originSec.sigla}
                      </span>
                      <i className="bi bi-arrow-right text-[10px] text-slate-400" />
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9.5px] font-extrabold ${targetSec.badgeClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${targetSec.dotColor}`} />
                        {targetSec.sigla}
                      </span>

                      {(rec.forwarding_count ?? 1) > 1 && (
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-slate-500 dark:bg-gray-800 dark:text-slate-300">
                          {rec.forwarding_count}x
                        </span>
                      )}

                      {rec.forwarded_out_history && !isTrashed && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[9.5px] font-bold text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300">
                          <i className="bi bi-eye" />
                          Somente leitura
                        </span>
                      )}

                      {closedStyle ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold ${closedStyle.badgeClass}`}
                        >
                          <i className={`bi ${closedStyle.icon}`} />
                          {closedStyle.shortLabel}
                        </span>
                      ) : !isTrashed ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[9.5px] font-bold text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                          Em andamento
                        </span>
                      ) : null}
                    </div>

                    {lastFwd?.reason && (
                      <p className="line-clamp-2 rounded-lg border border-slate-100 bg-slate-50/80 px-2.5 py-1.5 text-[10.5px] italic text-slate-600 dark:border-gray-800 dark:bg-gray-800/60 dark:text-slate-300">
                        “{lastFwd.reason}”
                      </p>
                    )}

                    <div className="flex items-center justify-between border-t border-slate-100 pt-1.5 text-[10px] dark:border-gray-800">
                      <span className="text-slate-400">{rec.messages_count} msg(s)</span>
                      <span className="inline-flex items-center gap-1 font-bold text-indigo-600 dark:text-indigo-400">
                        {rec.forwarded_out_history ? 'Ver histórico' : 'Abrir chat'}
                        <i className="bi bi-arrow-right" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-4 px-3 pb-4 pt-1 sm:px-0 sm:pb-0 sm:pt-0 animate-[surgir_0.28s_ease-out_both]">
      {/* Cards KPI com Card Flutuante de Opções (Ativos + Concluídos + Excluídos unificados) */}
      <div
        ref={kpiGridRef}
        className={`grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 ${
          canViewTrash ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
        }`}
      >
        {/* Card 1: Histórico Geral + Setor SEIOP */}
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
                  {isEmpresa ? 'Total de Meus Chats' : 'Histórico Geral'}
                </span>
                <i className="bi bi-chat-left-text-fill text-[#005a92] dark:text-sky-400" />
              </div>
              <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {totalChats.toLocaleString('pt-BR')}
              </p>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {isEmpresa
                  ? 'Todos os atendimentos da empresa'
                  : (kpis?.encaminhados_outros_setores ?? 0) > 0
                    ? `${kpis?.empresas_distintas ?? 0} empresa(s) · ${kpis?.encaminhados_outros_setores} encaminhado(s)`
                    : `${kpis?.empresas_distintas ?? 0} empresa(s) no histórico`}
              </span>
            </div>
            <div className="mt-2.5 flex min-h-[28px] items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-gray-800">
              {!hasAnyFilter ? (
                <span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#005a92]/10 px-2 py-0.5 text-[10px] font-bold text-[#005a92] dark:bg-sky-500/20 dark:text-sky-300">
                  <i className="bi bi-check-circle-fill shrink-0 text-[9px]" />
                  <span className="truncate">Todos visíveis</span>
                </span>
              ) : sectorFilter !== 'todos' ? (
                <span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#005a92]/10 px-2 py-0.5 text-[10px] font-bold text-[#005a92] dark:bg-sky-500/20 dark:text-sky-300">
                  <i className="bi bi-funnel-fill shrink-0 text-[9px]" />
                  <span className="truncate">{getSectorStyle(sectorFilter).sigla}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 whitespace-nowrap py-0.5 text-[10px] font-semibold text-slate-400 group-hover:text-[#005a92] dark:group-hover:text-sky-300">
                  <i className="bi bi-sliders2 shrink-0 text-[9.5px]" />
                  <span>Filtrar por setor</span>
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
                Histórico de Atendimentos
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

        {/* Card 2: Em Andamento (Ativos, Aguardando, Não lidas) */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={openMenu === 'andamento'}
            aria-haspopup="menu"
            onClick={() => setOpenMenu((prev) => (prev === 'andamento' ? null : 'andamento'))}
            title="Abrir opções de filtro de atendimentos em andamento"
            className={`cartao-kpi group flex h-full w-full flex-col justify-between text-left transition cursor-pointer ${
              openMenu === 'andamento' || isAndamentoActive
                ? 'ring-2 ring-sky-500/70 bg-sky-50/40 dark:bg-sky-950/20 dark:ring-sky-400/60'
                : 'hover:ring-1 hover:ring-sky-400/40'
            }`}
            style={{ ['--cor' as string]: '#0ea5e9' }}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Em Andamento
                </span>
                <i className="bi bi-activity text-sky-500" />
              </div>
              <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {ativos.toLocaleString('pt-BR')}
              </p>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {aguardando} aguardando · {naoLidas} não lida{naoLidas === 1 ? '' : 's'}
              </span>
            </div>
            <div className="mt-2.5 flex min-h-[28px] items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-gray-800">
              {isAndamentoActive ? (
                <span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-300">
                  <i className="bi bi-funnel-fill shrink-0 text-[9px]" />
                  <span className="truncate">
                    {statusFilter === 'aguardando'
                      ? 'Aguardando'
                      : statusFilter === 'nao_lidas'
                        ? 'Não lidas'
                        : 'Em andamento'}
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 whitespace-nowrap py-0.5 text-[10px] font-semibold text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-300">
                  <i className="bi bi-funnel shrink-0 text-[9px]" />
                  <span>Filtrar ativos</span>
                </span>
              )}
              <i
                className={`bi bi-chevron-down text-[11px] text-slate-400 transition-transform duration-200 ${
                  openMenu === 'andamento' ? 'rotate-180 text-sky-600 dark:text-sky-400' : ''
                }`}
              />
            </div>
          </button>

          {openMenu === 'andamento' && (
            <div
              role="menu"
              className="absolute left-0 top-full z-40 mt-2 w-full min-w-[252px] overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-[#111827] animate-[surgir_0.16s_ease-out_both]"
            >
              <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Atendimentos em Andamento
              </div>
              {(
                [
                  {
                    value: 'ativos',
                    label: 'Todos em andamento',
                    icon: 'bi-activity',
                    count: ativos,
                  },
                  {
                    value: 'aguardando',
                    label: 'Aguardando resposta',
                    icon: 'bi-clock-history',
                    count: aguardando,
                  },
                  {
                    value: 'nao_lidas',
                    label: 'Com mensagens não lidas',
                    icon: 'bi-envelope-exclamation',
                    count: naoLidas,
                  },
                ] as const
              ).map((opt) => {
                const active = statusFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setStatusFilter(active ? 'todos' : opt.value);
                      setConclusionFilter('todos');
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

        {/* Card 3: Concluídos / Arquivados */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={openMenu === 'concluidos'}
            aria-haspopup="menu"
            onClick={() => setOpenMenu((prev) => (prev === 'concluidos' ? null : 'concluidos'))}
            title="Abrir opções de filtro de chats concluídos e arquivados"
            className={`cartao-kpi group flex h-full w-full flex-col justify-between text-left transition cursor-pointer ${
              openMenu === 'concluidos' ||
              statusFilter === 'concluidos' ||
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
                {pct(concluidos, totalChats)}% encerrados no histórico
              </span>
            </div>
            <div className="mt-2.5 flex min-h-[28px] items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-gray-800">
              {conclusionFilter !== 'todos' ? (
                <span className="inline-flex min-w-0 max-w-[calc(100%-22px)] items-center gap-1 overflow-hidden whitespace-nowrap rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                  <i className="bi bi-funnel-fill shrink-0 text-[9px]" />
                  <span className="truncate">
                    {getConclusionStatusStyle(conclusionFilter).shortLabel}
                  </span>
                </span>
              ) : statusFilter === 'concluidos' ? (
                <span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                  <i className="bi bi-funnel-fill shrink-0 text-[9px]" />
                  <span className="truncate">Concluídos</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 whitespace-nowrap py-0.5 text-[10px] font-semibold text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-300">
                  <i className="bi bi-funnel shrink-0 text-[9px]" />
                  <span>Filtrar concluídos</span>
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
              className={`absolute left-0 top-full z-40 mt-2 w-full min-w-[260px] overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-[#111827] animate-[surgir_0.16s_ease-out_both] ${
                !canViewTrash ? 'lg:left-auto lg:right-0' : ''
              }`}
            >
              <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Chats Concluídos / Arquivados
              </div>
              {(
                [
                  {
                    value: 'todos',
                    label: 'Exibir todo o histórico',
                    icon: 'bi-layers',
                    count: totalChats,
                  },
                  {
                    value: 'concluidos',
                    label: 'Todos os concluídos',
                    icon: 'bi-check-circle-fill',
                    count: concluidos,
                  },
                ] as const
              ).map((opt) => {
                const active = statusFilter === opt.value && conclusionFilter === 'todos';
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setStatusFilter(opt.value);
                      setConclusionFilter('todos');
                      setOpenMenu(null);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                      active
                        ? 'bg-emerald-50 font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <i
                        className={`bi ${opt.icon} text-[11px] ${
                          opt.value === 'concluidos' ? 'text-emerald-600 dark:text-emerald-400' : ''
                        }`}
                      />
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
                openMenu === 'excluidos' || statusFilter === 'excluidos'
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
              <div className="mt-2.5 flex min-h-[28px] items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-gray-800">
                {statusFilter === 'excluidos' ? (
                  <span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-800 dark:bg-rose-500/20 dark:text-rose-300">
                    <i className="bi bi-funnel-fill shrink-0 text-[9px]" />
                    <span className="truncate">Lixeira</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap py-0.5 text-[10px] font-semibold text-slate-400 group-hover:text-rose-600 dark:group-hover:text-rose-300">
                    <i className="bi bi-funnel shrink-0 text-[9px]" />
                    <span>Filtrar lixeira</span>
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
                className="absolute left-0 top-full z-40 mt-2 w-full min-w-[238px] overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-[#111827] lg:left-auto lg:right-0 animate-[surgir_0.16s_ease-out_both]"
              >
                <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Chats na Lixeira
                </div>
                {(
                  [
                    {
                      value: 'todos',
                      label: 'Exibir todo o histórico',
                      icon: 'bi-layers',
                      count: totalChats,
                    },
                    {
                      value: 'excluidos',
                      label: 'Apenas excluídos (Lixeira)',
                      icon: 'bi-trash3',
                      count: excluidos,
                    },
                  ] as const
                ).map((opt) => {
                  const active = statusFilter === opt.value && conclusionFilter === 'todos';
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setStatusFilter(opt.value);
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

      {/* Painel Principal do Histórico Unificado */}
      <div className="cartao-gio p-4 sm:p-5">
        {loading && !data ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-gray-800/70 lg:col-span-5" />
            <div className="h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-gray-800/70 lg:col-span-7" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Coluna Esquerda: Resumo Visual Informativo */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40">
                <div className="mb-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Distribuição por Setor SEIOP
                  </h3>
                  <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                    Resumo quantitativo de ativos, concluídos{canViewTrash ? ' e excluídos' : ''}
                  </p>
                </div>
                <div className="space-y-2.5">
                  {(data?.por_setor ?? []).map((item) => {
                    const style = getSectorStyle(item.setor);
                    const w = pct(item.total, Math.max(1, totalChats));
                    const isSelected = sectorFilter === item.setor;
                    return (
                      <div
                        key={item.setor}
                        className={`rounded-lg border px-2.5 py-2 ${
                          isSelected
                            ? 'border-[#005a92]/40 bg-sky-50/60 dark:border-sky-400/40 dark:bg-sky-950/35'
                            : 'border-transparent bg-white/80 dark:bg-gray-900/60'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between text-[11px]">
                          <span className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
                            <span className={`h-2 w-2 rounded-full ${style.dotColor}`} />
                            {item.label}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            <strong>{item.total}</strong> ({item.ativos} at. · {item.concluidos}{' '}
                            concl.{canViewTrash && (item.excluidos ?? 0) > 0 ? ` · ${item.excluidos} excl.` : ''})
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-gray-700">
                          <div
                            className={`h-full rounded-full ${style.dotColor}`}
                            style={{ width: `${Math.max(item.total > 0 ? 6 : 0, w)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40">
                <div className="mb-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="min-w-0 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      Resumo por Fase de Conclusão
                    </h3>
                    <button
                      type="button"
                      onClick={() => setConclusionFilter('todos')}
                      tabIndex={conclusionFilter !== 'todos' ? 0 : -1}
                      aria-hidden={conclusionFilter === 'todos'}
                      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-700 transition-opacity duration-150 hover:bg-slate-300 dark:bg-gray-700 dark:text-slate-200 dark:hover:bg-gray-600 ${
                        conclusionFilter !== 'todos'
                          ? 'opacity-100 cursor-pointer'
                          : 'pointer-events-none select-none opacity-0'
                      }`}
                    >
                      <span>Limpar</span>
                      <i className="bi bi-x text-xs leading-none" />
                    </button>
                  </div>
                  <p className="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
                    Clique em uma fase para filtrar os concluídos
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  {(data?.por_conclusao ?? []).map((c) => {
                    const cs = getConclusionStatusStyle(c.key);
                    const isSelected = conclusionFilter === c.key;
                    const isDimmed = conclusionFilter !== 'todos' && !isSelected;
                    return (
                      <button
                        key={c.key}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => toggleConclusion(c.key)}
                        title={
                          isSelected
                            ? `Remover filtro "${cs.label}"`
                            : `Filtrar por "${cs.label}" (${c.total})`
                        }
                        className={`flex min-w-0 items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-[11px] font-bold transition-[opacity,box-shadow,filter] duration-150 cursor-pointer ${cs.badgeClass} ${
                          isSelected
                            ? 'ring-2 ring-inset ring-current/45 shadow-xs'
                            : isDimmed
                              ? 'opacity-55 hover:opacity-100'
                              : 'hover:brightness-95 dark:hover:brightness-110'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <i className={`bi ${cs.icon} shrink-0 text-xs`} aria-hidden="true" />
                          <span className="truncate">{cs.shortLabel}</span>
                        </span>
                        <span className="shrink-0 rounded-full bg-black/5 px-1.5 py-0.5 font-mono text-[10px] font-extrabold tabular-nums dark:bg-white/10">
                          {c.total}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Coluna Direita: Linha do Tempo Completa */}
            <div className="flex flex-col rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40 lg:col-span-7">
              <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      Linha do Tempo de Atendimentos
                    </h3>
                    <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600 shadow-2xs dark:bg-gray-900 dark:text-slate-300">
                      {filteredItems.length}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                    Atendimentos em andamento, concluídos{canViewTrash ? ' e excluídos na lixeira' : ''} — clique para abrir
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
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#005a92] transition hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300 cursor-pointer"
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
                  <p>Nenhum atendimento encontrado no histórico para os filtros selecionados.</p>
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
                      <button
                        key={`${isTrashed ? 'trash' : 'conv'}-${rec.id}`}
                        type="button"
                        onClick={() => onOpenConversation(rec.id, isClosed, isTrashed)}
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
                            {!isClosed && !isTrashed && rec.unread_count > 0 && (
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
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9.5px] font-extrabold ${sec.badgeClass}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${sec.dotColor}`} />
                              {sec.sigla}
                            </span>

                            {isTrashed ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[9.5px] font-bold text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
                                <i className="bi bi-trash3" />
                                Excluído / Lixeira
                              </span>
                            ) : closedStyle ? (
                              <span
                                className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold ${closedStyle.badgeClass}`}
                              >
                                <i className={`bi ${closedStyle.icon}`} />
                                {closedStyle.shortLabel}
                              </span>
                            ) : rec.awaiting_reply ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-700 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                                <i className="bi bi-clock" />
                                Aguardando
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[9.5px] font-bold text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                                Em andamento
                              </span>
                            )}

                            {rec.forwarded_out_history && !isTrashed && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[9.5px] font-bold text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300">
                                <i className="bi bi-arrow-up-right-circle" />
                                Encaminhado · Somente leitura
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
                            {rec.forwarded_out_history ? 'Ver histórico' : 'Abrir chat'}{' '}
                            <i className="bi bi-arrow-right" />
                          </span>
                        </div>
                      </button>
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
