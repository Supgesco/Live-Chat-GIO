import React, { useEffect, useMemo, useState } from 'react';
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

type HistoryStatusFilter = 'todos' | 'ativos' | 'aguardando' | 'nao_lidas' | 'concluidos';

interface ChatHistoryPanelProps {
  access: GioAccessContext | null;
  counts: SectorCounts;
  onOpenConversation: (conversationId: number) => void;
}

function pct(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.min(100, Math.round((part / whole) * 100));
}

export const ChatHistoryPanel: React.FC<ChatHistoryPanelProps> = ({
  access,
  counts,
  onOpenConversation,
}) => {
  const isEmpresa = access?.profile === 'empresa';

  const [data, setData] = useState<ChatHistoryAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<HistoryStatusFilter>('todos');
  const [sectorFilter, setSectorFilter] = useState<'todos' | SectorKey>('todos');
  const [conclusionFilter, setConclusionFilter] = useState<'todos' | ConclusionStatusKey>('todos');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await chatApi.getChatHistoryAnalytics();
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
  ]);

  const clearAll = () => {
    setStatusFilter('todos');
    setSectorFilter('todos');
    setConclusionFilter('todos');
    setQuery('');
  };

  const toggleStatus = (target: HistoryStatusFilter) => {
    setStatusFilter((prev) => {
      const next = prev === target ? 'todos' : target;
      if (next !== 'concluidos' && next !== 'todos') {
        setConclusionFilter('todos');
      }
      return next;
    });
  };

  const toggleSector = (target: SectorKey) => {
    setSectorFilter((prev) => (prev === target ? 'todos' : target));
  };

  const toggleConclusion = (target: ConclusionStatusKey) => {
    setConclusionFilter((prev) => {
      const next = prev === target ? 'todos' : target;
      if (next !== 'todos') {
        setStatusFilter('concluidos');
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
      const isClosed = item.status === 'concluido';
      if (statusFilter === 'ativos' && isClosed) return false;
      if (statusFilter === 'concluidos' && !isClosed) return false;
      if (statusFilter === 'aguardando' && !item.awaiting_reply) return false;
      if (statusFilter === 'nao_lidas' && item.unread_count <= 0) return false;

      if (sectorFilter !== 'todos' && item.current_sector !== sectorFilter) return false;

      if (conclusionFilter !== 'todos') {
        if (!isClosed) return false;
        const val = item.conclusion_status ?? 'concluido_sucesso';
        if (val !== conclusionFilter) return false;
      }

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

  const kpis = data?.kpis;
  const totalChats = kpis?.total ?? counts.todos + counts.concluidos;
  const ativos = kpis?.ativos ?? counts.todos;
  const aguardando = kpis?.aguardando ?? counts.aguardando;
  const naoLidas = kpis?.nao_lidas ?? counts.nao_lidas;
  const concluidos = kpis?.concluidos ?? counts.concluidos;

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

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-4 px-3 pb-4 pt-1 sm:px-0 sm:pb-0 sm:pt-0 animate-[surgir_0.28s_ease-out_both]">
      {/* 4 Cards KPI Clicáveis — clique direto para filtrar o histórico abaixo */}
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Total de Chats */}
        <div
          role="button"
          tabIndex={0}
          aria-pressed={!hasAnyFilter}
          onClick={clearAll}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              clearAll();
            }
          }}
          title="Clique para exibir todo o histórico de chats"
          className={`cartao-kpi group flex flex-col justify-between text-left transition cursor-pointer ${
            !hasAnyFilter
              ? 'ring-2 ring-[#005a92]/50 bg-sky-50/40 dark:bg-sky-950/20 dark:ring-sky-400/50'
              : 'hover:ring-1 hover:ring-[#005a92]/30'
          }`}
          style={{ ['--cor' as string]: '#005a92' }}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isEmpresa ? 'Total de Meus Chats' : 'Histórico de Chats'}
              </span>
              <i className="bi bi-chat-left-text-fill text-[#005a92] dark:text-sky-400" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {totalChats.toLocaleString('pt-BR')}
            </p>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {isEmpresa
                ? 'Atendimentos da sua empresa'
                : `${kpis?.empresas_distintas ?? 0} empresa(s) atendida(s)`}
            </span>
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-gray-800">
            {!hasAnyFilter ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#005a92]/10 px-2 py-0.5 text-[10px] font-bold text-[#005a92] dark:bg-sky-500/20 dark:text-sky-300">
                <i className="bi bi-check-circle-fill text-[9px]" />
                Todos visíveis
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-[#005a92] dark:group-hover:text-sky-300">
                <i className="bi bi-arrow-counterclockwise text-[9px]" />
                Clique p/ exibir todos
              </span>
            )}
          </div>
        </div>

        {/* Card 2: Em Andamento */}
        <div
          role="button"
          tabIndex={0}
          aria-pressed={statusFilter === 'ativos' || statusFilter === 'nao_lidas'}
          onClick={() => toggleStatus('ativos')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleStatus('ativos');
            }
          }}
          title="Clique para filtrar atendimentos em andamento"
          className={`cartao-kpi group flex flex-col justify-between text-left transition cursor-pointer ${
            statusFilter === 'ativos' || statusFilter === 'nao_lidas'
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
              {pct(ativos, totalChats)}% do total de conversas
            </span>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-1 border-t border-slate-100 pt-2 dark:border-gray-800">
            {statusFilter === 'ativos' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-300">
                <i className="bi bi-funnel-fill text-[9px]" />
                Ativos ✓
              </span>
            ) : statusFilter === 'nao_lidas' ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setStatusFilter('todos');
                }}
                title="Limpar filtro de não lidas"
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 transition hover:text-sky-600 dark:hover:text-sky-300 cursor-pointer"
              >
                <i className="bi bi-x-circle text-[10px]" />
                Limpar
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-300">
                <i className="bi bi-funnel text-[9px]" />
                Clique p/ filtrar
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleStatus('nao_lidas');
              }}
              title={
                statusFilter === 'nao_lidas'
                  ? 'Remover filtro de não lidas'
                  : 'Filtrar apenas chats com mensagens não lidas'
              }
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[9.5px] font-bold transition cursor-pointer ${
                statusFilter === 'nao_lidas'
                  ? 'bg-[#005a92] text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-sky-100 hover:text-[#005a92] dark:bg-gray-800 dark:text-slate-300 dark:hover:bg-sky-950/60 dark:hover:text-sky-300'
              }`}
            >
              {statusFilter === 'nao_lidas' && <i className="bi bi-funnel-fill text-[8.5px]" />}
              <span>
                {naoLidas} não lida{naoLidas === 1 ? '' : 's'}
                {statusFilter === 'nao_lidas' ? ' ✓' : ''}
              </span>
            </button>
          </div>
        </div>

        {/* Card 3: Aguardando Resposta */}
        <div
          role="button"
          tabIndex={0}
          aria-pressed={statusFilter === 'aguardando'}
          onClick={() => toggleStatus('aguardando')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleStatus('aguardando');
            }
          }}
          title="Clique para filtrar chats aguardando resposta"
          className={`cartao-kpi group flex flex-col justify-between text-left transition cursor-pointer ${
            statusFilter === 'aguardando'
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
              Pendentes de retorno técnico
            </span>
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-gray-800">
            {statusFilter === 'aguardando' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                <i className="bi bi-funnel-fill text-[9px]" />
                Filtro ativo ✓
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-amber-600 dark:group-hover:text-amber-300">
                <i className="bi bi-funnel text-[9px]" />
                Clique p/ filtrar
              </span>
            )}
          </div>
        </div>

        {/* Card 4: Chats Concluídos */}
        <div
          role="button"
          tabIndex={0}
          aria-pressed={statusFilter === 'concluidos'}
          onClick={() => toggleStatus('concluidos')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleStatus('concluidos');
            }
          }}
          title="Clique para filtrar chats concluídos"
          className={`cartao-kpi group flex flex-col justify-between text-left transition cursor-pointer ${
            statusFilter === 'concluidos'
              ? 'ring-2 ring-emerald-500/70 bg-emerald-50/40 dark:bg-emerald-950/20 dark:ring-emerald-400/60'
              : 'hover:ring-1 hover:ring-emerald-400/40'
          }`}
          style={{ ['--cor' as string]: '#198754' }}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Chats Concluídos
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
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-gray-800">
            {statusFilter === 'concluidos' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                <i className="bi bi-funnel-fill text-[9px]" />
                Filtro ativo ✓
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-300">
                <i className="bi bi-funnel text-[9px]" />
                Clique p/ filtrar
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Painel Principal do Histórico de Chats */}
      <div className="cartao-gio p-4 sm:p-5">
        {loading && !data ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-gray-800/70 lg:col-span-5" />
            <div className="h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-gray-800/70 lg:col-span-7" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Coluna Esquerda: Setores SEIOP + Fases de Conclusão */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      Atendimentos por Setor SEIOP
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
                    const w = pct(item.total, Math.max(1, totalChats));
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
                            <strong>{item.total}</strong> ({item.ativos} ativos ·{' '}
                            {item.concluidos} concl.)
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

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      Fases de Conclusão dos Chats
                    </h3>
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                      Clique para filtrar por status de encerramento
                    </p>
                  </div>
                  {conclusionFilter !== 'todos' && (
                    <button
                      type="button"
                      onClick={() => setConclusionFilter('todos')}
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
                </div>
              </div>
            </div>

            {/* Coluna Direita: Linha do Tempo Interativa */}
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
                    Clique em um atendimento para abrir a conversa ou nos badges para filtrar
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
                    const isClosed = rec.status === 'concluido';
                    const closedStyle = isClosed
                      ? getConclusionStatusStyle(rec.conclusion_status)
                      : null;

                    return (
                      <div
                        key={rec.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => onOpenConversation(rec.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onOpenConversation(rec.id);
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
                            {rec.unread_count > 0 && (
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

                            {closedStyle ? (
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
                                  toggleStatus('aguardando');
                                }}
                                title="Filtrar chats aguardando resposta"
                                className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-700 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300 cursor-pointer"
                              >
                                <i className="bi bi-clock" />
                                Aguardando
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleStatus('ativos');
                                }}
                                title="Filtrar chats em andamento"
                                className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[9.5px] font-bold text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300 cursor-pointer"
                              >
                                Em andamento
                              </button>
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
