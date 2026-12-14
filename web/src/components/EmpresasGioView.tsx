import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { chatApi } from '@/api/chatApi';
import { EmpresasDashboard } from '@/components/EmpresasDashboard';
import { SelectGio, type SelectOption } from '@/components/SelectGio';
import { getConclusionStatusStyle } from '@/constants/conclusionStatuses';
import { getFaseStyle } from '@/constants/fases';
import { getSectorStyle } from '@/constants/sectors';
import type {
  GioCompaniesDashboard,
  GioCompany,
  GioCompanyFilters,
  GioStats,
  PreselectedCompanyPayload,
} from '@/types';

interface EmpresasGioViewProps {
  stats: GioStats | null;
  onStartChat: (payload: PreselectedCompanyPayload) => void;
  onOpenConversation?: (conversationId: number) => void;
}

const DEFAULT_FILTERS: GioCompanyFilters = {
  municipio: 'todos',
  fase: 'todos',
  com_obras: 'todos',
  com_contratos: 'todos',
  com_chat: 'todos',
  setor_chat: 'todos',
  conclusao_chat: 'todos',
  ordenar: 'obras_desc',
};

const OBRAS_OPTIONS: SelectOption[] = [
  { value: 'todos', label: 'Projetos / Obras: Todos', icon: 'bi-cone-striped' },
  { value: 'com', label: 'Com obras vinculadas', icon: 'bi-check2-circle' },
  { value: 'sem', label: 'Sem obras cadastradas', icon: 'bi-dash-circle' },
];

const CONTRATOS_OPTIONS: SelectOption[] = [
  { value: 'todos', label: 'Contratos: Todos', icon: 'bi-file-earmark-check' },
  { value: 'com', label: 'Com contratos vinculados', icon: 'bi-check2-circle' },
  { value: 'sem', label: 'Sem contratos registrados', icon: 'bi-dash-circle' },
];

const CHAT_OPTIONS: SelectOption[] = [
  { value: 'todos', label: 'Histórico Chat: Todos', icon: 'bi-chat-dots' },
  { value: 'com', label: 'Com histórico no chat', icon: 'bi-chat-left-text' },
  { value: 'ativos', label: 'Com chat em andamento', icon: 'bi-activity' },
  { value: 'concluidos', label: 'Com chat concluído', icon: 'bi-check-circle' },
  { value: 'sem', label: 'Sem atendimento no chat', icon: 'bi-chat-square' },
];

const SORT_OPTIONS: SelectOption[] = [
  { value: 'obras_desc', label: 'Ordenar: Mais obras', icon: 'bi-sort-down' },
  { value: 'contratos_desc', label: 'Ordenar: Mais contratos', icon: 'bi-file-earmark-check' },
  { value: 'chats_desc', label: 'Ordenar: Mais atendimentos', icon: 'bi-chat-dots' },
  { value: 'valor_desc', label: 'Ordenar: Maior valor estimado', icon: 'bi-cash-stack' },
  { value: 'nome_asc', label: 'Ordenar: Razão Social (A–Z)', icon: 'bi-sort-alpha-down' },
];

function formatCompactMoney(val?: number): string | null {
  if (!val || val <= 0) return null;
  if (val >= 1_000_000_000) {
    return `R$ ${(val / 1_000_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} bi`;
  }
  if (val >= 1_000_000) {
    return `R$ ${(val / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  }
  return val.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

export const EmpresasGioView: React.FC<EmpresasGioViewProps> = ({
  stats,
  onStartChat,
  onOpenConversation,
}) => {
  const directoryRef = useRef<HTMLDivElement | null>(null);

  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [filters, setFilters] = useState<GioCompanyFilters>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);

  const [companies, setCompanies] = useState<GioCompany[]>([]);
  const [total, setTotal] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(true);

  const [dashboard, setDashboard] = useState<GioCompaniesDashboard | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(true);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 260);
    return () => window.clearTimeout(t);
  }, [search]);

  // Carrega indicadores e opções de filtro do Dashboard Interativo
  useEffect(() => {
    let active = true;
    const loadDash = async () => {
      setLoadingDashboard(true);
      try {
        const res = await chatApi.getCompaniesDashboard();
        if (active) setDashboard(res);
      } catch {
        if (active) setDashboard(null);
      } finally {
        if (active) setLoadingDashboard(false);
      }
    };
    void loadDash();
    return () => {
      active = false;
    };
  }, []);

  // Carrega empresas paginadas com todos os filtros por tópico
  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await chatApi.listGioCompanies(debounced, page, 24, filters);
        if (!active) return;
        setCompanies(res.data);
        setTotal(res.total);
        setLastPage(res.last_page);
        setConnected(res.connected);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [debounced, page, filters]);

  const handlePatchFilters = useCallback((patch: Partial<GioCompanyFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  }, []);

  const handleToggleTopicFilter = useCallback(
    <K extends keyof GioCompanyFilters>(
      key: K,
      value: NonNullable<GioCompanyFilters[K]>,
      extraOnActivate?: Partial<GioCompanyFilters>
    ) => {
      setFilters((prev) => {
        const current = prev[key];
        const isSame =
          typeof current === 'string' && typeof value === 'string'
            ? current.toLowerCase() === value.toLowerCase()
            : current === value;
        if (isSame) {
          return { ...prev, [key]: 'todos' as GioCompanyFilters[K] };
        }
        return { ...prev, ...extraOnActivate, [key]: value };
      });
      setPage(1);
    },
    []
  );

  const handleClearAllFilters = useCallback(() => {
    setSearch('');
    setDebounced('');
    setFilters(DEFAULT_FILTERS);
    setPage(1);
  }, []);

  const handleSearchFromDashboard = useCallback((term: string) => {
    setSearch(term);
    setDebounced(term);
    setPage(1);
  }, []);

  const handleJumpToResults = useCallback(() => {
    directoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const municipioOptions: SelectOption[] = useMemo(() => {
    const list = dashboard?.filter_options.municipios ?? [];
    return [
      { value: 'todos', label: 'Município RJ: Todos', icon: 'bi-geo-alt' },
      ...list.map((m) => ({ value: m, label: m, icon: 'bi-geo-alt-fill' })),
    ];
  }, [dashboard?.filter_options.municipios]);

  const faseOptions: SelectOption[] = useMemo(() => {
    const list = dashboard?.filter_options.fases ?? [];
    return [
      { value: 'todos', label: 'Fase da Obra: Todas', icon: 'bi-flag' },
      ...list.map((f) => ({ value: f, label: f, icon: 'bi-circle-fill' })),
    ];
  }, [dashboard?.filter_options.fases]);

  const activeChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];
    if (debounced.trim()) {
      chips.push({
        key: 'q',
        label: `Empresa/Busca: "${debounced.trim()}"`,
        onRemove: () => {
          setSearch('');
          setDebounced('');
        },
      });
    }
    if (filters.com_obras && filters.com_obras !== 'todos') {
      chips.push({
        key: 'com_obras',
        label: filters.com_obras === 'com' ? 'Projetos: Com obras' : 'Projetos: Sem obras',
        onRemove: () => handlePatchFilters({ com_obras: 'todos' }),
      });
    }
    if (filters.com_contratos && filters.com_contratos !== 'todos') {
      chips.push({
        key: 'com_contratos',
        label:
          filters.com_contratos === 'com' ? 'Contratos: Vinculados' : 'Contratos: Sem contratos',
        onRemove: () => handlePatchFilters({ com_contratos: 'todos' }),
      });
    }
    if (filters.fase && filters.fase !== 'todos') {
      chips.push({
        key: 'fase',
        label: `Fase: ${filters.fase}`,
        onRemove: () => handlePatchFilters({ fase: 'todos' }),
      });
    }
    if (filters.municipio && filters.municipio !== 'todos') {
      chips.push({
        key: 'municipio',
        label: `Município: ${filters.municipio}`,
        onRemove: () => handlePatchFilters({ municipio: 'todos' }),
      });
    }
    if (filters.com_chat && filters.com_chat !== 'todos') {
      const chatLabels: Record<string, string> = {
        com: 'Histórico: Com chat',
        ativos: 'Histórico: Chat ativo',
        concluidos: 'Histórico: Chat concluído',
        sem: 'Histórico: Sem chat',
      };
      chips.push({
        key: 'com_chat',
        label: chatLabels[filters.com_chat] ?? 'Histórico',
        onRemove: () => handlePatchFilters({ com_chat: 'todos' }),
      });
    }
    if (filters.setor_chat && filters.setor_chat !== 'todos') {
      const sec = getSectorStyle(filters.setor_chat);
      chips.push({
        key: 'setor_chat',
        label: `Setor Chat: ${sec.sigla}`,
        onRemove: () => handlePatchFilters({ setor_chat: 'todos' }),
      });
    }
    if (filters.conclusao_chat && filters.conclusao_chat !== 'todos') {
      const cs = getConclusionStatusStyle(filters.conclusao_chat);
      chips.push({
        key: 'conclusao_chat',
        label: `Conclusão Chat: ${cs.shortLabel}`,
        onRemove: () => handlePatchFilters({ conclusao_chat: 'todos' }),
      });
    }
    return chips;
  }, [debounced, filters, handlePatchFilters]);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 animate-[surgir_0.35s_ease-out_both]">
      {/* Dashboard Interativo + 5 KPIs clicáveis */}
      <EmpresasDashboard
        dashboard={dashboard}
        fallbackStats={stats}
        loading={loadingDashboard}
        search={debounced}
        filteredTotal={total}
        filters={filters}
        onPatchFilters={handlePatchFilters}
        onClearAllFilters={handleClearAllFilters}
        onSearchCompany={handleSearchFromDashboard}
        onJumpToResults={handleJumpToResults}
        onStartChat={onStartChat}
        onOpenConversation={onOpenConversation}
      />

      {/* Diretório com Filtros por Tópico e Clique Direto nos Cards */}
      <div ref={directoryRef} className="cartao-gio scroll-mt-20 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Diretório de Empresas Cadastradas no GIO
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-600 dark:bg-gray-800 dark:text-slate-300">
                {total} {total === 1 ? 'empresa' : 'empresas'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Clique direto em qualquer <strong>card</strong> ou indicador (<strong>obras</strong>,{' '}
              <strong>contratos</strong>, <strong>chats</strong>, <strong>fase</strong>,{' '}
              <strong>município</strong>) para filtrar instantaneamente.
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <i className="bi bi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar razão social, CNPJ ou município…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-xs text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-slate-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500 dark:focus:bg-gray-800 dark:focus:text-slate-100"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setDebounced('');
                }}
                aria-label="Limpar busca"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <i className="bi bi-x-circle-fill text-xs" />
              </button>
            )}
          </div>
        </div>

        {/* Barra de Filtros por Tópico */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <SelectGio
            value={filters.com_obras ?? 'todos'}
            onChange={(val) =>
              handlePatchFilters({ com_obras: val as GioCompanyFilters['com_obras'] })
            }
            options={OBRAS_OPTIONS}
            ariaLabel="Filtrar por projetos e obras"
          />

          <SelectGio
            value={filters.com_contratos ?? 'todos'}
            onChange={(val) =>
              handlePatchFilters({ com_contratos: val as GioCompanyFilters['com_contratos'] })
            }
            options={CONTRATOS_OPTIONS}
            ariaLabel="Filtrar por contratos vinculados"
          />

          <SelectGio
            value={filters.fase ?? 'todos'}
            onChange={(val) => handlePatchFilters({ fase: val })}
            options={faseOptions}
            ariaLabel="Filtrar por fase da obra"
          />

          <SelectGio
            value={filters.municipio ?? 'todos'}
            onChange={(val) => handlePatchFilters({ municipio: val })}
            options={municipioOptions}
            ariaLabel="Filtrar por município RJ"
          />

          <SelectGio
            value={filters.com_chat ?? 'todos'}
            onChange={(val) =>
              handlePatchFilters({ com_chat: val as GioCompanyFilters['com_chat'] })
            }
            options={CHAT_OPTIONS}
            ariaLabel="Filtrar por histórico no chat"
          />

          <SelectGio
            value={filters.ordenar ?? 'obras_desc'}
            onChange={(val) =>
              handlePatchFilters({ ordenar: val as GioCompanyFilters['ordenar'] })
            }
            options={SORT_OPTIONS}
            ariaLabel="Ordenar empresas"
          />
        </div>

        {/* Chips de filtros ativos */}
        {activeChips.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-gray-800">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              Filtros ativos ({activeChips.length}):
            </span>
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onRemove}
                className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#005a92] transition hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300 cursor-pointer"
              >
                <span>{chip.label}</span>
                <i className="bi bi-x text-xs" />
              </button>
            ))}
            <button
              type="button"
              onClick={handleClearAllFilters}
              className="ml-1 text-[11px] font-bold text-rose-600 hover:underline dark:text-rose-400 cursor-pointer"
            >
              Limpar todos
            </button>
          </div>
        )}

        {!connected && !loading ? (
          <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <i className="bi bi-exclamation-triangle-fill mr-1.5" />
            Não foi possível conectar ao servidor PostgreSQL do GIO (`db_sgo_homo`) no momento.
            Verifique a conexão de rede SEIOP.
          </div>
        ) : loading ? (
          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-40 animate-pulse rounded-xl bg-slate-100 dark:bg-gray-800/70"
              />
            ))}
          </div>
        ) : companies.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
            <p>Nenhuma empresa encontrada para os filtros selecionados.</p>
            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#005a92] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#075f9a] cursor-pointer"
              >
                <i className="bi bi-arrow-counterclockwise" />
                <span>Limpar filtros</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              {companies.map((emp) => {
                const valorStr = formatCompactMoney(emp.valor_estimado_total);
                const isCompanySelected =
                  debounced.trim().toLowerCase() === emp.nome_empresa.trim().toLowerCase();
                const obrasTarget = emp.total_obras > 0 ? 'com' : 'sem';
                const obrasActive = filters.com_obras === obrasTarget;
                const contratosTarget = emp.total_contratos > 0 ? 'com' : 'sem';
                const contratosActive = filters.com_contratos === contratosTarget;
                const chatActive = filters.com_chat === 'com';
                const valorSortActive = filters.ordenar === 'valor_desc';

                return (
                  <div
                    key={emp.id_empresa}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isCompanySelected}
                    onClick={() =>
                      handleSearchFromDashboard(isCompanySelected ? '' : emp.nome_empresa)
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSearchFromDashboard(isCompanySelected ? '' : emp.nome_empresa);
                      }
                    }}
                    title={
                      isCompanySelected
                        ? 'Clique para remover o filtro desta empresa'
                        : 'Clique no card para filtrar por esta empresa (ou clique nos badges para filtrar por tópico)'
                    }
                    className={`group flex flex-col justify-between rounded-xl border p-4 shadow-2xs transition cursor-pointer ${
                      isCompanySelected
                        ? 'border-[#005a92] bg-sky-50/40 ring-2 ring-[#005a92]/35 dark:border-sky-400 dark:bg-sky-950/30 dark:ring-sky-400/40'
                        : 'border-slate-200/90 bg-white hover:border-[#005a92]/50 hover:shadow-md dark:border-gray-700 dark:bg-gray-800/70 dark:hover:border-sky-500/60'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                            isCompanySelected
                              ? 'bg-[#005a92] text-white'
                              : 'bg-sky-50 text-[#005a92] group-hover:bg-[#005a92]/15 dark:bg-sky-950 dark:text-sky-400'
                          }`}
                        >
                          <i
                            className={`bi ${
                              isCompanySelected ? 'bi-check-lg' : 'bi-buildings-fill'
                            } text-base`}
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleTopicFilter('com_obras', obrasTarget, {
                                ordenar: 'obras_desc',
                              });
                            }}
                            title={
                              emp.total_obras > 0
                                ? 'Filtrar empresas com obras vinculadas'
                                : 'Filtrar empresas sem obras cadastradas'
                            }
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                              obrasActive
                                ? 'bg-amber-600 text-white ring-1 ring-amber-400'
                                : 'bg-amber-50 text-amber-800 hover:bg-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/70'
                            }`}
                          >
                            {emp.total_obras} {emp.total_obras === 1 ? 'obra' : 'obras'}
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleTopicFilter('com_contratos', contratosTarget, {
                                ordenar: 'contratos_desc',
                              });
                            }}
                            title={
                              emp.total_contratos > 0
                                ? 'Filtrar empresas com contratos vinculados'
                                : 'Filtrar empresas sem contratos registrados'
                            }
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                              contratosActive
                                ? 'bg-emerald-600 text-white ring-1 ring-emerald-400'
                                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/70'
                            }`}
                          >
                            {emp.total_contratos}{' '}
                            {emp.total_contratos === 1 ? 'contrato' : 'contratos'}
                          </button>

                          {emp.atendimentos_count > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleTopicFilter('com_chat', 'com', {
                                  ordenar: 'chats_desc',
                                });
                              }}
                              title="Filtrar empresas com histórico de atendimentos no chat"
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                                chatActive
                                  ? 'bg-purple-600 text-white ring-1 ring-purple-400'
                                  : 'bg-purple-100 text-purple-800 hover:bg-purple-200 dark:bg-purple-950/70 dark:text-purple-300 dark:hover:bg-purple-900/70'
                              }`}
                            >
                              {emp.atendimentos_count} chat
                              {emp.atendimentos_count > 1 ? 's' : ''}
                            </button>
                          )}
                        </div>
                      </div>

                      <h3 className="mt-3 line-clamp-2 text-xs font-extrabold leading-snug text-slate-900 group-hover:text-[#005a92] dark:text-white dark:group-hover:text-sky-300">
                        {emp.nome_empresa}
                      </h3>

                      <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono">CNPJ: {emp.cnpj}</span>
                        {valorStr && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePatchFilters({
                                ordenar: valorSortActive ? 'obras_desc' : 'valor_desc',
                              });
                            }}
                            title="Clique para ordenar empresas pelo maior valor estimado"
                            className={`rounded-md px-1.5 py-0.5 font-mono text-[10.5px] font-bold transition cursor-pointer ${
                              valorSortActive
                                ? 'bg-[#005a92] text-white'
                                : 'text-[#005a92] hover:bg-sky-100 dark:text-sky-400 dark:hover:bg-sky-950'
                            }`}
                          >
                            {valorStr}
                          </button>
                        )}
                      </div>

                      {/* Fases das obras da empresa (clique direto para filtrar/desfiltrar) */}
                      {emp.fases && emp.fases.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {emp.fases.slice(0, 3).map((f) => {
                            const fStyle = getFaseStyle(f);
                            const faseActive = filters.fase?.toLowerCase() === f.toLowerCase();
                            return (
                              <button
                                key={f}
                                type="button"
                                aria-pressed={faseActive}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleTopicFilter('fase', f);
                                }}
                                title={
                                  faseActive
                                    ? `Remover filtro da fase ${f}`
                                    : `Filtrar empresas com obras na fase ${f}`
                                }
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] font-bold transition hover:opacity-85 cursor-pointer ${
                                  fStyle.badgeClass
                                } ${
                                  faseActive
                                    ? 'ring-2 ring-[#005a92] ring-offset-1 dark:ring-sky-400 dark:ring-offset-gray-900'
                                    : ''
                                }`}
                              >
                                {faseActive ? (
                                  <i className="bi bi-check-circle-fill text-[9px]" />
                                ) : (
                                  <span className={`h-1.5 w-1.5 rounded-full ${fStyle.dotClass}`} />
                                )}
                                <span>{f}</span>
                              </button>
                            );
                          })}
                          {emp.fases.length > 3 && (
                            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-500 dark:bg-gray-900 dark:text-slate-400">
                              +{emp.fases.length - 3}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Municípios (clique direto para filtrar/desfiltrar) */}
                      {emp.municipios.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {emp.municipios.map((mun) => {
                            const munActive =
                              filters.municipio?.toLowerCase() === mun.toLowerCase();
                            return (
                              <button
                                key={mun}
                                type="button"
                                aria-pressed={munActive}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleTopicFilter('municipio', mun);
                                }}
                                title={
                                  munActive
                                    ? `Remover filtro de ${mun}`
                                    : `Filtrar empresas em ${mun}`
                                }
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium transition cursor-pointer ${
                                  munActive
                                    ? 'bg-[#005a92] font-bold text-white shadow-2xs'
                                    : 'bg-slate-100 text-slate-600 hover:bg-sky-100 hover:text-[#005a92] dark:bg-gray-900 dark:text-slate-300 dark:hover:bg-sky-950 dark:hover:text-sky-300'
                                }`}
                              >
                                <i
                                  className={`bi ${
                                    munActive
                                      ? 'bi-check-circle-fill text-white'
                                      : 'bi-geo-alt text-orange-500'
                                  } text-[9px]`}
                                />
                                {mun}
                              </button>
                            );
                          })}
                          {(emp.municipios_total ?? emp.municipios.length) >
                            emp.municipios.length && (
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 dark:bg-gray-900">
                              +{(emp.municipios_total ?? 0) - emp.municipios.length}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-gray-700/80">
                      <span className="truncate font-mono text-[10px] text-slate-400">
                        {isCompanySelected ? (
                          <span className="font-sans font-bold text-[#005a92] dark:text-sky-400">
                            <i className="bi bi-funnel-fill mr-1 text-[9px]" />
                            Card filtrado ✓
                          </span>
                        ) : (
                          emp.ultimo_contrato || emp.ultimo_sei || `ID GIO #${emp.id_empresa}`
                        )}
                      </span>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onStartChat({
                            gio_empresa_id: emp.id_empresa,
                            company_name: emp.nome_empresa,
                            cnpj: emp.cnpj,
                            processo_sei: emp.ultimo_sei ?? emp.ultimo_contrato ?? undefined,
                            municipio: emp.municipios[0] ?? undefined,
                          });
                        }}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#005a92] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#075f9a] cursor-pointer"
                      >
                        <i className="bi bi-chat-dots-fill" />
                        <span>Iniciar Chat</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Paginação */}
            <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 text-xs dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-slate-500 dark:text-slate-400">
                Mostrando página <strong>{page}</strong> de <strong>{lastPage}</strong> ({total}{' '}
                {total === 1 ? 'empresa encontrada' : 'empresas encontradas'})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-gray-700 dark:text-slate-200 dark:hover:bg-gray-800 cursor-pointer"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={page >= lastPage}
                  onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-gray-700 dark:text-slate-200 dark:hover:bg-gray-800 cursor-pointer"
                >
                  Próxima
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
