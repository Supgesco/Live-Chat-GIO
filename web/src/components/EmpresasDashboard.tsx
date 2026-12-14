import React, { useMemo, useState } from 'react';
import { getConclusionStatusStyle } from '@/constants/conclusionStatuses';
import { getFaseStyle } from '@/constants/fases';
import { getSectorStyle } from '@/constants/sectors';
import type {
  GioCompaniesDashboard,
  GioCompanyFilters,
  GioStats,
  PreselectedCompanyPayload,
} from '@/types';

type DashboardTab = 'visao_geral' | 'projetos_contratos' | 'municipios' | 'historico';

interface EmpresasDashboardProps {
  dashboard: GioCompaniesDashboard | null;
  fallbackStats: GioStats | null;
  loading: boolean;
  search: string;
  filteredTotal?: number;
  filters: GioCompanyFilters;
  onPatchFilters: (patch: Partial<GioCompanyFilters>) => void;
  onClearAllFilters: () => void;
  onSearchCompany: (term: string) => void;
  onJumpToResults?: () => void;
  onStartChat: (payload: PreselectedCompanyPayload) => void;
  onOpenConversation?: (conversationId: number) => void;
}

function formatCompactBrl(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return 'R$ 0';
  if (value >= 1_000_000_000) {
    return `R$ ${(value / 1_000_000_000).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} bi`;
  }
  if (value >= 1_000_000) {
    return `R$ ${(value / 1_000_000).toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} mi`;
  }
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

function pct(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.min(100, Math.round((part / whole) * 100));
}

export const EmpresasDashboard: React.FC<EmpresasDashboardProps> = ({
  dashboard,
  fallbackStats,
  loading,
  search,
  filteredTotal,
  filters,
  onPatchFilters,
  onClearAllFilters,
  onSearchCompany,
  onJumpToResults,
  onStartChat,
  onOpenConversation,
}) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>('visao_geral');
  const [collapsed, setCollapsed] = useState(false);
  const [hoveredFase, setHoveredFase] = useState<string | null>(null);
  const [munQuery, setMunQuery] = useState('');

  const kpis = dashboard?.kpis;
  const totalEmpresas = kpis?.total_empresas ?? fallbackStats?.total_empresas ?? 0;
  const totalProjetos = kpis?.total_projetos ?? fallbackStats?.total_projetos ?? 0;
  const totalContratos = kpis?.total_contratos ?? fallbackStats?.total_contratos ?? 0;
  const totalMunicipiosAtivos = kpis?.total_municipios_ativos ?? 0;
  const totalMunicipiosRj = kpis?.total_municipios_rj ?? fallbackStats?.total_municipios ?? 92;
  const chatsTotal = kpis?.chats_total ?? 0;

  const hasObrasFilter = Boolean(filters.com_obras && filters.com_obras !== 'todos');
  const hasContratosFilter = Boolean(filters.com_contratos && filters.com_contratos !== 'todos');
  const hasMunicipioFilter = Boolean(filters.municipio && filters.municipio !== 'todos');
  const hasFaseFilter = Boolean(filters.fase && filters.fase !== 'todos');
  const hasChatFilter = Boolean(
    (filters.com_chat && filters.com_chat !== 'todos') ||
      (filters.setor_chat && filters.setor_chat !== 'todos') ||
      (filters.conclusao_chat && filters.conclusao_chat !== 'todos')
  );
  const hasAnyFilter =
    Boolean(search.trim()) ||
    hasObrasFilter ||
    hasContratosFilter ||
    hasMunicipioFilter ||
    hasFaseFilter ||
    hasChatFilter;

  // Cálculo dos segmentos do gráfico de rosca SVG por fase
  const donutSegments = useMemo(() => {
    const fases = dashboard?.fases ?? [];
    const total = fases.reduce((sum, f) => sum + f.total_projetos, 0);
    if (total === 0) return { total: 0, items: [] };

    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    const items = fases.map((item) => {
      const ratio = item.total_projetos / total;
      const length = ratio * circumference;
      const style = getFaseStyle(item.fase);
      const seg = {
        ...item,
        percent: Math.round(ratio * 1000) / 10,
        hexColor: style.hexColor,
        dotClass: style.dotClass,
        dashArray: `${Math.max(1, length - 1.5)} ${circumference}`,
        dashOffset: -offset,
      };
      offset += length;
      return seg;
    });

    return { total, items };
  }, [dashboard?.fases]);

  const focusedFase = useMemo(() => {
    const targetName = hoveredFase ?? (hasFaseFilter ? filters.fase : null);
    if (!targetName) return null;
    return (
      donutSegments.items.find((i) => i.fase.toLowerCase() === targetName.toLowerCase()) ?? null
    );
  }, [donutSegments.items, hoveredFase, hasFaseFilter, filters.fase]);

  const filteredMunicipios = useMemo(() => {
    const list = dashboard?.municipios ?? [];
    const q = munQuery
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
    if (!q) return list;
    return list.filter((m) =>
      m.municipio
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .includes(q)
    );
  }, [dashboard?.municipios, munQuery]);

  const topMunicipios = (dashboard?.municipios ?? []).slice(0, 8);
  const maxMunObras = Math.max(1, ...topMunicipios.map((m) => m.total_obras));
  const topEmpresas = dashboard?.top_empresas ?? [];
  const maxEmpObras = Math.max(1, ...topEmpresas.map((e) => e.total_obras));

  const toggleFilter = <K extends keyof GioCompanyFilters>(
    key: K,
    targetValue: NonNullable<GioCompanyFilters[K]>,
    extraOnActivate?: Partial<GioCompanyFilters>
  ) => {
    const current = filters[key];
    const isSame =
      typeof current === 'string' && typeof targetValue === 'string'
        ? current.toLowerCase() === targetValue.toLowerCase()
        : current === targetValue;
    if (isSame) {
      onPatchFilters({ [key]: 'todos' } as Partial<GioCompanyFilters>);
    } else {
      onPatchFilters({
        ...extraOnActivate,
        [key]: targetValue,
      } as Partial<GioCompanyFilters>);
    }
  };

  const tabDefs: Array<{ key: DashboardTab; label: string; icon: string }> = [
    { key: 'visao_geral', label: 'Visão Geral', icon: 'bi-pie-chart-fill' },
    { key: 'projetos_contratos', label: 'Projetos & Contratos', icon: 'bi-bar-chart-steps' },
    { key: 'municipios', label: 'Municípios RJ', icon: 'bi-geo-alt-fill' },
    { key: 'historico', label: 'Histórico de Chats', icon: 'bi-clock-history' },
  ];

  const isValorHighlightActive = filters.ordenar === 'valor_desc' && filters.com_obras === 'com';

  return (
    <div className="space-y-4">
      {/* 5 Cards KPI — clique direto em qualquer card para filtrar o diretório abaixo */}
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-5">
        {/* KPI 1: Empresas Contratadas */}
        <div
          role="button"
          tabIndex={0}
          aria-pressed={!hasAnyFilter}
          onClick={onClearAllFilters}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onClearAllFilters();
            }
          }}
          title="Clique para exibir todas as empresas cadastradas (limpar filtros)"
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
                Empresas Contratadas
              </span>
              <i className="bi bi-buildings-fill text-[#005a92] dark:text-sky-400" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {totalEmpresas.toLocaleString('pt-BR')}
            </p>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {kpis
                ? `${kpis.empresas_com_obras} com obras · ${pct(kpis.empresas_com_obras, totalEmpresas)}%`
                : 'habilitadas no GIO'}
            </span>
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-gray-800">
            {!hasAnyFilter ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#005a92]/10 px-2 py-0.5 text-[10px] font-bold text-[#005a92] dark:bg-sky-500/20 dark:text-sky-300">
                <i className="bi bi-check-circle-fill text-[9px]" />
                Todas visíveis
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-[#005a92] dark:group-hover:text-sky-300">
                <i className="bi bi-arrow-counterclockwise text-[9px]" />
                Clique p/ exibir todas
              </span>
            )}
          </div>
        </div>

        {/* KPI 2: Projetos / Obras */}
        <div
          role="button"
          tabIndex={0}
          aria-pressed={hasObrasFilter}
          onClick={() => toggleFilter('com_obras', 'com', { ordenar: 'obras_desc' })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleFilter('com_obras', 'com', { ordenar: 'obras_desc' });
            }
          }}
          title="Clique para filtrar empresas com obras/projetos vinculados"
          className={`cartao-kpi group flex flex-col justify-between text-left transition cursor-pointer ${
            hasObrasFilter
              ? 'ring-2 ring-amber-500/70 bg-amber-50/40 dark:bg-amber-950/20 dark:ring-amber-400/60'
              : 'hover:ring-1 hover:ring-amber-400/40'
          }`}
          style={{ ['--cor' as string]: '#d97706' }}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Projetos / Obras
              </span>
              <i className="bi bi-cone-striped text-amber-500" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {totalProjetos.toLocaleString('pt-BR')}
            </p>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {kpis ? `${kpis.total_projetos_vinculados} vinculados a empresas` : 'base db_sgo_homo'}
            </span>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-1 border-t border-slate-100 pt-2 dark:border-gray-800">
            {hasObrasFilter ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                <i className="bi bi-funnel-fill text-[9px]" />
                {filters.com_obras === 'com' ? 'Com obras ✓' : 'Sem obras ✓'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-amber-600 dark:group-hover:text-amber-300">
                <i className="bi bi-funnel text-[9px]" />
                Clique p/ filtrar
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFilter('com_obras', 'sem');
              }}
              title="Filtrar apenas empresas sem obras vinculadas"
              className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-bold transition cursor-pointer ${
                filters.com_obras === 'sem'
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 text-slate-500 hover:bg-amber-100 hover:text-amber-800 dark:bg-gray-800 dark:text-slate-400 dark:hover:bg-amber-950/60 dark:hover:text-amber-300'
              }`}
            >
              Sem obras
            </button>
          </div>
        </div>

        {/* KPI 3: Contratos Vinculados */}
        <div
          role="button"
          tabIndex={0}
          aria-pressed={hasContratosFilter}
          onClick={() => toggleFilter('com_contratos', 'com', { ordenar: 'contratos_desc' })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleFilter('com_contratos', 'com', { ordenar: 'contratos_desc' });
            }
          }}
          title="Clique para filtrar empresas com contratos vinculados"
          className={`cartao-kpi group flex flex-col justify-between text-left transition cursor-pointer ${
            hasContratosFilter
              ? 'ring-2 ring-emerald-500/70 bg-emerald-50/40 dark:bg-emerald-950/20 dark:ring-emerald-400/60'
              : 'hover:ring-1 hover:ring-emerald-400/40'
          }`}
          style={{ ['--cor' as string]: '#198754' }}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Contratos Vinculados
              </span>
              <i className="bi bi-file-earmark-check-fill text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {totalContratos.toLocaleString('pt-BR')}
            </p>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {kpis && kpis.valor_estimado_total > 0
                ? `Est.: ${formatCompactBrl(kpis.valor_estimado_total)}`
                : 'SEIOP / SIAFE'}
            </span>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-1 border-t border-slate-100 pt-2 dark:border-gray-800">
            {hasContratosFilter ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                <i className="bi bi-funnel-fill text-[9px]" />
                {filters.com_contratos === 'com' ? 'Com contratos ✓' : 'Sem contratos ✓'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-300">
                <i className="bi bi-funnel text-[9px]" />
                Clique p/ filtrar
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFilter('com_contratos', 'sem');
              }}
              title="Filtrar apenas empresas sem contratos registrados"
              className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-bold transition cursor-pointer ${
                filters.com_contratos === 'sem'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-500 hover:bg-emerald-100 hover:text-emerald-800 dark:bg-gray-800 dark:text-slate-400 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300'
              }`}
            >
              Sem contr.
            </button>
          </div>
        </div>

        {/* KPI 4: Municípios RJ */}
        <div
          role="button"
          tabIndex={0}
          aria-pressed={hasMunicipioFilter}
          onClick={() => {
            setCollapsed(false);
            setActiveTab('municipios');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setCollapsed(false);
              setActiveTab('municipios');
            }
          }}
          title="Clique para abrir e filtrar por Municípios do Rio de Janeiro"
          className={`cartao-kpi group flex flex-col justify-between text-left transition cursor-pointer ${
            hasMunicipioFilter
              ? 'ring-2 ring-sky-500/70 bg-sky-50/40 dark:bg-sky-950/20 dark:ring-sky-400/60'
              : 'hover:ring-1 hover:ring-sky-400/40'
          }`}
          style={{ ['--cor' as string]: '#0ea5e9' }}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Municípios RJ
              </span>
              <i className="bi bi-geo-alt-fill text-sky-500" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {totalMunicipiosAtivos > 0 ? totalMunicipiosAtivos : totalMunicipiosRj}
              <span className="ml-1 text-xs font-semibold text-slate-400">
                /{totalMunicipiosRj}
              </span>
            </p>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {totalMunicipiosAtivos > 0
                ? `${pct(totalMunicipiosAtivos, totalMunicipiosRj)}% com obras contratadas`
                : 'Estado do Rio de Janeiro'}
            </span>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-1 border-t border-slate-100 pt-2 dark:border-gray-800">
            {hasMunicipioFilter ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPatchFilters({ municipio: 'todos' });
                }}
                title="Remover filtro de município"
                className="inline-flex max-w-full items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-800 hover:bg-sky-500/25 dark:bg-sky-500/20 dark:text-sky-300 cursor-pointer"
              >
                <i className="bi bi-funnel-fill shrink-0 text-[9px]" />
                <span className="truncate">{filters.municipio}</span>
                <i className="bi bi-x shrink-0 text-xs" />
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-300">
                <i className="bi bi-funnel text-[9px]" />
                Clique p/ escolher
              </span>
            )}
          </div>
        </div>

        {/* KPI 5: Histórico de Chats */}
        <div
          role="button"
          tabIndex={0}
          aria-pressed={hasChatFilter}
          onClick={() => toggleFilter('com_chat', 'com', { ordenar: 'chats_desc' })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleFilter('com_chat', 'com', { ordenar: 'chats_desc' });
            }
          }}
          title="Clique para filtrar empresas com histórico de atendimento no chat"
          className={`cartao-kpi group flex flex-col justify-between text-left transition cursor-pointer ${
            hasChatFilter
              ? 'ring-2 ring-purple-500/70 bg-purple-50/40 dark:bg-purple-950/20 dark:ring-purple-400/60'
              : 'hover:ring-1 hover:ring-purple-400/40'
          }`}
          style={{ ['--cor' as string]: '#905bc9' }}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Histórico de Chats
              </span>
              <i className="bi bi-chat-left-text-fill text-purple-600 dark:text-purple-400" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {chatsTotal.toLocaleString('pt-BR')}
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFilter('com_chat', 'ativos', { ordenar: 'chats_desc' });
                }}
                title="Filtrar apenas empresas com chat em andamento"
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                  filters.com_chat === 'ativos'
                    ? 'bg-purple-600 text-white'
                    : 'bg-purple-50 text-purple-700 hover:bg-purple-100 dark:bg-purple-950/60 dark:text-purple-300 dark:hover:bg-purple-900/60'
                }`}
              >
                {kpis?.chats_ativos ?? 0} ativos
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFilter('com_chat', 'concluidos', { ordenar: 'chats_desc' });
                }}
                title="Filtrar apenas empresas com chat concluído"
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                  filters.com_chat === 'concluidos'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-emerald-100 hover:text-emerald-800 dark:bg-gray-800 dark:text-slate-300 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300'
                }`}
              >
                {kpis?.chats_concluidos ?? 0} concl.
              </button>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between gap-1 border-t border-slate-100 pt-2 dark:border-gray-800">
            {hasChatFilter ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold text-purple-800 dark:bg-purple-500/20 dark:text-purple-300">
                <i className="bi bi-funnel-fill text-[9px]" />
                Filtro ativo ✓
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-purple-600 dark:group-hover:text-purple-300">
                <i className="bi bi-funnel text-[9px]" />
                Clique p/ filtrar
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Painel Analítico Interativo */}
      <div className="cartao-gio overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200/80 px-4 py-3.5 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#005a92]/10 text-[#005a92] dark:bg-sky-500/15 dark:text-sky-400">
              <i className="bi bi-graph-up-arrow text-sm" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Dashboard Interativo — Empresas, Obras, Contratos & Histórico
                </h2>
                {hasAnyFilter && typeof filteredTotal === 'number' && (
                  <button
                    type="button"
                    onClick={onJumpToResults}
                    title="Ir para a lista filtrada de empresas"
                    className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#005a92] transition hover:bg-sky-200 dark:bg-sky-950 dark:text-sky-300 cursor-pointer"
                  >
                    <i className="bi bi-funnel-fill text-[9px]" />
                    <span>
                      {filteredTotal} {filteredTotal === 1 ? 'empresa filtrada' : 'empresas filtradas'}
                    </span>
                    <i className="bi bi-arrow-down-short text-xs" />
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Clique direto em qualquer card, fase, município, setor ou empresa para filtrar o diretório em tempo real.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!collapsed && (
              <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 dark:border-gray-700 dark:bg-gray-800/80">
                {tabDefs.map((tab) => {
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      className={[
                        'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer',
                        active
                          ? 'bg-white text-[#005a92] shadow-2xs dark:bg-gray-900 dark:text-sky-300'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
                      ].join(' ')}
                    >
                      <i className={`bi ${tab.icon}`} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-gray-700 dark:text-slate-300 dark:hover:bg-gray-800 cursor-pointer"
            >
              <i className={`bi ${collapsed ? 'bi-chevron-down' : 'bi-chevron-up'}`} />
              <span>{collapsed ? 'Expandir' : 'Recolher'}</span>
            </button>
          </div>
        </div>

        {!collapsed && (
          <div className="p-4 sm:p-5">
            {loading && !dashboard ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="h-56 animate-pulse rounded-xl bg-slate-100 dark:bg-gray-800/70" />
                <div className="h-56 animate-pulse rounded-xl bg-slate-100 dark:bg-gray-800/70" />
              </div>
            ) : activeTab === 'visao_geral' ? (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 animate-troca-setor">
                {/* Gráfico de Rosca Interativo — Obras por Fase */}
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40 lg:col-span-6">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        Projetos por Fase no GIO
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Clique em uma fatia ou card de fase para filtrar empresas
                      </p>
                    </div>
                    {hasFaseFilter && (
                      <button
                        type="button"
                        onClick={() => onPatchFilters({ fase: 'todos' })}
                        className="rounded-lg bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-[#005a92] hover:bg-sky-200 dark:bg-sky-950 dark:text-sky-300 cursor-pointer"
                      >
                        Limpar fase ×
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col items-center gap-4 sm:flex-row">
                    {/* SVG Donut */}
                    <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
                      <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                        <circle
                          cx="70"
                          cy="70"
                          r="56"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="16"
                          className="text-slate-200/70 dark:text-gray-700/70"
                        />
                        {donutSegments.items.map((seg) => {
                          const isSelected =
                            filters.fase?.toLowerCase() === seg.fase.toLowerCase();
                          const isHovered = hoveredFase === seg.fase;
                          const dimmed =
                            (hoveredFase && !isHovered) ||
                            (hasFaseFilter && !isSelected && !hoveredFase);
                          return (
                            <circle
                              key={seg.fase}
                              cx="70"
                              cy="70"
                              r="56"
                              fill="none"
                              stroke={seg.hexColor}
                              strokeWidth={isSelected || isHovered ? 20 : 16}
                              strokeDasharray={seg.dashArray}
                              strokeDashoffset={seg.dashOffset}
                              opacity={dimmed ? 0.35 : 1}
                              className="cursor-pointer transition-all duration-200"
                              onMouseEnter={() => setHoveredFase(seg.fase)}
                              onMouseLeave={() => setHoveredFase(null)}
                              onClick={() => toggleFilter('fase', seg.fase)}
                            />
                          );
                        })}
                      </svg>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
                        <span className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                          {(focusedFase?.total_projetos ?? donutSegments.total).toLocaleString(
                            'pt-BR'
                          )}
                        </span>
                        <span className="line-clamp-2 text-[9.5px] font-bold leading-tight text-slate-500 dark:text-slate-300">
                          {focusedFase
                            ? `${focusedFase.fase} (${focusedFase.percent}%)`
                            : 'Total de Obras'}
                        </span>
                      </div>
                    </div>

                    {/* Cards clicáveis por fase */}
                    <div className="grid w-full grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {donutSegments.items.map((seg) => {
                        const isSelected =
                          filters.fase?.toLowerCase() === seg.fase.toLowerCase();
                        return (
                          <button
                            key={seg.fase}
                            type="button"
                            aria-pressed={isSelected}
                            onMouseEnter={() => setHoveredFase(seg.fase)}
                            onMouseLeave={() => setHoveredFase(null)}
                            onClick={() => toggleFilter('fase', seg.fase)}
                            className={[
                              'flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition cursor-pointer',
                              isSelected
                                ? 'border-[#005a92] bg-sky-50 font-bold text-[#005a92] ring-1 ring-[#005a92]/30 shadow-2xs dark:border-sky-400 dark:bg-sky-950/60 dark:text-sky-200'
                                : 'border-transparent bg-white/80 text-slate-700 hover:border-slate-200 hover:bg-white dark:bg-gray-900/60 dark:text-slate-300 dark:hover:border-gray-700',
                            ].join(' ')}
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              {isSelected ? (
                                <i className="bi bi-check-circle-fill shrink-0 text-[11px] text-[#005a92] dark:text-sky-400" />
                              ) : (
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: seg.hexColor }}
                                />
                              )}
                              <span className="truncate">{seg.fase}</span>
                            </span>
                            <span className="shrink-0 font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400">
                              {seg.total_projetos}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Gráfico de Barras Interativo — Top Municípios RJ */}
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40 lg:col-span-6">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        Top Municípios RJ — Obras & Empresas
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Clique em qualquer município para filtrar o diretório
                      </p>
                    </div>
                    {hasMunicipioFilter && (
                      <button
                        type="button"
                        onClick={() => onPatchFilters({ municipio: 'todos' })}
                        className="rounded-lg bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-[#005a92] hover:bg-sky-200 dark:bg-sky-950 dark:text-sky-300 cursor-pointer"
                      >
                        Limpar município ×
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {topMunicipios.map((m) => {
                      const isSelected =
                        filters.municipio?.toLowerCase() === m.municipio.toLowerCase();
                      const widthPct = Math.max(8, Math.round((m.total_obras / maxMunObras) * 100));
                      return (
                        <button
                          key={m.municipio}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => toggleFilter('municipio', m.municipio)}
                          className={`group block w-full rounded-lg border px-2.5 py-1.5 text-left transition cursor-pointer ${
                            isSelected
                              ? 'border-[#005a92] bg-sky-50 ring-1 ring-[#005a92]/30 dark:border-sky-400 dark:bg-sky-950/60'
                              : 'border-transparent hover:border-slate-200 hover:bg-white dark:hover:border-gray-700 dark:hover:bg-gray-900/60'
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                            <span className="flex items-center gap-1.5 truncate font-bold text-slate-800 dark:text-slate-100">
                              <i
                                className={`bi ${
                                  isSelected
                                    ? 'bi-check-circle-fill text-[#005a92] dark:text-sky-400'
                                    : 'bi-geo-alt-fill text-orange-500'
                                } text-[10px]`}
                              />
                              <span className="truncate">{m.municipio}</span>
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                              <strong className="text-[#005a92] dark:text-sky-400">
                                {m.total_obras}
                              </strong>{' '}
                              obras · {m.total_empresas} emp.
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-gray-700">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isSelected
                                  ? 'bg-orange-500'
                                  : 'bg-gradient-to-r from-[#005a92] to-sky-400 group-hover:from-orange-500 group-hover:to-amber-400'
                              }`}
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : activeTab === 'projetos_contratos' ? (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 animate-troca-setor">
                {/* Ranking Top Empresas por Obras & Contratos */}
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40 lg:col-span-7">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        Top 10 Empresas por Obras & Contratos
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Clique no card de qualquer empresa para filtrar o diretório (clique novamente para limpar)
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {topEmpresas.map((emp, idx) => {
                      const wPct = Math.max(10, Math.round((emp.total_obras / maxEmpObras) * 100));
                      const isCompanyFiltered =
                        search.trim().toLowerCase() === emp.nome_empresa.trim().toLowerCase();
                      return (
                        <div
                          key={emp.id_empresa}
                          role="button"
                          tabIndex={0}
                          aria-pressed={isCompanyFiltered}
                          onClick={() => onSearchCompany(isCompanyFiltered ? '' : emp.nome_empresa)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSearchCompany(isCompanyFiltered ? '' : emp.nome_empresa);
                            }
                          }}
                          className={`flex items-center gap-2.5 rounded-lg border p-2.5 transition cursor-pointer ${
                            isCompanyFiltered
                              ? 'border-[#005a92] bg-sky-50 ring-1 ring-[#005a92]/35 dark:border-sky-400 dark:bg-sky-950/60'
                              : 'border-slate-200/70 bg-white hover:border-[#005a92]/40 dark:border-gray-700/80 dark:bg-gray-900/60'
                          }`}
                        >
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono text-[10px] font-extrabold ${
                              isCompanyFiltered
                                ? 'bg-[#005a92] text-white'
                                : 'bg-slate-100 text-slate-600 dark:bg-gray-800 dark:text-slate-300'
                            }`}
                          >
                            {isCompanyFiltered ? <i className="bi bi-check-lg" /> : idx + 1}
                          </span>
                          <div className="min-w-0 flex-1 text-left">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="truncate font-bold text-slate-800 dark:text-slate-100">
                                {emp.nome_empresa}
                              </span>
                              <span className="shrink-0 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                <strong>{emp.total_obras}</strong> obras ·{' '}
                                <strong className="text-emerald-600 dark:text-emerald-400">
                                  {emp.total_contratos}
                                </strong>{' '}
                                contr.
                                {emp.valor_estimado > 0
                                  ? ` · ${formatCompactBrl(emp.valor_estimado)}`
                                  : ''}
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-gray-800">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#005a92] via-sky-500 to-emerald-500"
                                style={{ width: `${wPct}%` }}
                              />
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onStartChat({
                                gio_empresa_id: emp.id_empresa,
                                company_name: emp.nome_empresa,
                                cnpj: emp.cnpj,
                              });
                            }}
                            title={`Iniciar chat com ${emp.nome_empresa}`}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#005a92]/10 text-[#005a92] transition hover:bg-[#005a92] hover:text-white dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-600 dark:hover:text-white cursor-pointer"
                          >
                            <i className="bi bi-chat-dots-fill text-xs" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Indicadores de Cobertura e Valor Estimado (todos clicáveis) */}
                <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40 lg:col-span-5">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Cobertura da Carteira Contratual
                  </h3>

                  <button
                    type="button"
                    aria-pressed={isValorHighlightActive}
                    onClick={() => {
                      if (isValorHighlightActive) {
                        onPatchFilters({ ordenar: 'obras_desc', com_obras: 'todos' });
                      } else {
                        onPatchFilters({ com_obras: 'com', ordenar: 'valor_desc' });
                      }
                    }}
                    title="Clique para filtrar empresas com obras e ordenar pelo maior valor estimado"
                    className={`block w-full rounded-xl bg-gradient-to-br from-[#005a92] to-[#083b66] p-4 text-left text-white shadow-sm transition hover:brightness-110 cursor-pointer ${
                      isValorHighlightActive ? 'ring-2 ring-sky-300 ring-offset-2 dark:ring-offset-gray-900' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-sky-200">
                        Valor Estimado em Obras Contratadas
                      </span>
                      <span className="rounded-full bg-white/15 px-2 py-0.5 text-[9.5px] font-bold text-white">
                        {isValorHighlightActive ? 'Maior valor ✓' : 'Ordenar por valor'}
                      </span>
                    </div>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums">
                      {formatCompactBrl(kpis?.valor_estimado_total ?? 0)}
                    </p>
                    <p className="mt-1 text-[11px] text-sky-100/85">
                      Clique para filtrar e ordenar o diretório do maior para o menor volume contratado.
                    </p>
                  </button>

                  {[
                    {
                      label: 'Empresas com obras vinculadas',
                      value: kpis?.empresas_com_obras ?? 0,
                      total: totalEmpresas,
                      color: 'bg-amber-500',
                      active: filters.com_obras === 'com',
                      activeBorder: 'border-amber-500 bg-amber-50/50 dark:border-amber-400 dark:bg-amber-950/30',
                      onClick: () => toggleFilter('com_obras', 'com', { ordenar: 'obras_desc' }),
                    },
                    {
                      label: 'Empresas com contratos registrados',
                      value: kpis?.empresas_com_contratos ?? 0,
                      total: totalEmpresas,
                      color: 'bg-emerald-500',
                      active: filters.com_contratos === 'com',
                      activeBorder: 'border-emerald-500 bg-emerald-50/50 dark:border-emerald-400 dark:bg-emerald-950/30',
                      onClick: () =>
                        toggleFilter('com_contratos', 'com', { ordenar: 'contratos_desc' }),
                    },
                    {
                      label: 'Municípios RJ com obras ativas',
                      value: totalMunicipiosAtivos,
                      total: totalMunicipiosRj,
                      color: 'bg-sky-500',
                      active: hasMunicipioFilter,
                      activeBorder: 'border-sky-500 bg-sky-50/50 dark:border-sky-400 dark:bg-sky-950/30',
                      onClick: () => setActiveTab('municipios'),
                    },
                    {
                      label: 'Empresas com histórico no chat',
                      value: kpis?.empresas_com_chat ?? 0,
                      total: totalEmpresas,
                      color: 'bg-purple-500',
                      active: filters.com_chat === 'com',
                      activeBorder: 'border-purple-500 bg-purple-50/50 dark:border-purple-400 dark:bg-purple-950/30',
                      onClick: () => toggleFilter('com_chat', 'com', { ordenar: 'chats_desc' }),
                    },
                  ].map((meter) => {
                    const p = pct(meter.value, meter.total);
                    return (
                      <button
                        key={meter.label}
                        type="button"
                        aria-pressed={meter.active}
                        onClick={meter.onClick}
                        className={`block w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                          meter.active
                            ? meter.activeBorder
                            : 'border-slate-200/80 bg-white hover:border-[#005a92]/40 dark:border-gray-700 dark:bg-gray-900/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                            {meter.active && (
                              <i className="bi bi-funnel-fill text-[10px] text-[#005a92] dark:text-sky-400" />
                            )}
                            {meter.label}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-slate-900 dark:text-white">
                            {meter.value}/{meter.total} ({p}%)
                          </span>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-gray-800">
                          <div
                            className={`h-full rounded-full ${meter.color}`}
                            style={{ width: `${Math.max(p > 0 ? 4 : 0, p)}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : activeTab === 'municipios' ? (
              <div className="space-y-3 animate-troca-setor">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    <strong>{filteredMunicipios.length}</strong> município(s) com obras vinculadas
                    a empresas contratadas — clique no card de qualquer município para filtrar.
                  </p>
                  <div className="relative w-full sm:w-64">
                    <i className="bi bi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
                    <input
                      type="text"
                      value={munQuery}
                      onChange={(e) => setMunQuery(e.target.value)}
                      placeholder="Filtrar município RJ…"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                  {filteredMunicipios.map((m) => {
                    const isSelected =
                      filters.municipio?.toLowerCase() === m.municipio.toLowerCase();
                    return (
                      <button
                        key={m.municipio}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => toggleFilter('municipio', m.municipio)}
                        className={[
                          'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition cursor-pointer',
                          isSelected
                            ? 'border-[#005a92] bg-sky-50 text-[#005a92] ring-1 ring-[#005a92]/30 shadow-2xs dark:border-sky-400 dark:bg-sky-950/60 dark:text-sky-200'
                            : 'border-slate-200/80 bg-white text-slate-700 hover:border-[#005a92]/40 hover:bg-slate-50 dark:border-gray-700 dark:bg-gray-800/70 dark:text-slate-200 dark:hover:border-sky-500/40',
                        ].join(' ')}
                      >
                        <div className="min-w-0">
                          <p className="flex items-center gap-1 truncate font-bold">
                            {isSelected && (
                              <i className="bi bi-check-circle-fill shrink-0 text-[10px]" />
                            )}
                            <span className="truncate">{m.municipio}</span>
                          </p>
                          <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            {m.total_empresas} emp. · {m.total_contratos} contr.
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#005a92]/10 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#005a92] dark:bg-sky-500/15 dark:text-sky-300">
                          {m.total_obras}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 animate-troca-setor">
                {/* Distribuição por Setor + Fases de Conclusão (todos cards clicáveis) */}
                <div className="space-y-4 lg:col-span-5">
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                          Atendimentos por Setor SEIOP
                        </h3>
                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                          Clique em um setor para filtrar empresas atendidas por ele
                        </p>
                      </div>
                      {filters.setor_chat && filters.setor_chat !== 'todos' && (
                        <button
                          type="button"
                          onClick={() => onPatchFilters({ setor_chat: 'todos' })}
                          className="rounded-lg bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-[#005a92] hover:bg-sky-200 dark:bg-sky-950 dark:text-sky-300 cursor-pointer"
                        >
                          Limpar ×
                        </button>
                      )}
                    </div>
                    <div className="space-y-2">
                      {(dashboard?.historico.por_setor ?? []).map((item) => {
                        const style = getSectorStyle(item.setor);
                        const w = pct(item.total, Math.max(1, chatsTotal));
                        const isSelected = filters.setor_chat === item.setor;
                        return (
                          <button
                            key={item.setor}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() =>
                              toggleFilter('setor_chat', item.setor, { ordenar: 'chats_desc' })
                            }
                            className={`block w-full rounded-lg border px-2.5 py-2 text-left transition cursor-pointer ${
                              isSelected
                                ? 'border-[#005a92] bg-sky-50 ring-1 ring-[#005a92]/30 dark:border-sky-400 dark:bg-sky-950/60'
                                : 'border-transparent bg-white/70 hover:border-slate-200 hover:bg-white dark:bg-gray-900/50 dark:hover:border-gray-700'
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
                          Clique para filtrar empresas por status de encerramento
                        </p>
                      </div>
                      {filters.conclusao_chat && filters.conclusao_chat !== 'todos' && (
                        <button
                          type="button"
                          onClick={() => onPatchFilters({ conclusao_chat: 'todos' })}
                          className="rounded-lg bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-[#005a92] hover:bg-sky-200 dark:bg-sky-950 dark:text-sky-300 cursor-pointer"
                        >
                          Limpar ×
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(dashboard?.historico.por_conclusao ?? []).map((c) => {
                        const cs = getConclusionStatusStyle(c.key);
                        const isSelected = filters.conclusao_chat === c.key;
                        return (
                          <button
                            key={c.key}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() =>
                              toggleFilter('conclusao_chat', c.key, { ordenar: 'chats_desc' })
                            }
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition hover:opacity-90 cursor-pointer ${
                              cs.badgeClass
                            } ${isSelected ? 'ring-2 ring-[#005a92] ring-offset-1 dark:ring-sky-400 dark:ring-offset-gray-900' : ''}`}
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

                {/* Linha do Tempo — Interações Recentes */}
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40 lg:col-span-7">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      Histórico Recente de Atendimentos
                    </h3>
                    <button
                      type="button"
                      onClick={() => toggleFilter('com_chat', 'com', { ordenar: 'chats_desc' })}
                      className="text-[11px] font-bold text-[#005a92] hover:underline dark:text-sky-400 cursor-pointer"
                    >
                      {filters.com_chat === 'com'
                        ? 'Mostrando empresas com chat ✓'
                        : 'Filtrar empresas com chat'}
                    </button>
                  </div>

                  {(dashboard?.historico.recentes ?? []).length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400">
                      Nenhum atendimento registrado no chat até o momento.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {(dashboard?.historico.recentes ?? []).map((rec) => {
                        const sec = getSectorStyle(rec.current_sector);
                        const closedStyle =
                          rec.status === 'concluido'
                            ? getConclusionStatusStyle(rec.conclusion_status)
                            : null;
                        const isFilteredHere =
                          search.trim().toLowerCase() === rec.title.trim().toLowerCase();
                        return (
                          <div
                            key={rec.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => onOpenConversation?.(rec.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onOpenConversation?.(rec.id);
                              }
                            }}
                            className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-left transition hover:border-[#005a92]/40 hover:shadow-2xs dark:border-gray-700 dark:bg-gray-900/60 cursor-pointer"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                                  {rec.title}
                                </span>
                                {rec.protocol && (
                                  <span className="font-mono text-[10px] text-slate-400">
                                    {rec.protocol}
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9.5px] font-extrabold ${sec.badgeClass}`}
                                >
                                  <span className={`h-1.5 w-1.5 rounded-full ${sec.dotColor}`} />
                                  {sec.sigla}
                                </span>
                                {closedStyle ? (
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold ${closedStyle.badgeClass}`}
                                  >
                                    <i className={`bi ${closedStyle.icon}`} />
                                    {closedStyle.shortLabel}
                                  </span>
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
                            <div className="flex shrink-0 items-center gap-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSearchCompany(isFilteredHere ? '' : rec.title);
                                }}
                                title={
                                  isFilteredHere
                                    ? 'Remover filtro desta empresa'
                                    : `Filtrar diretório por ${rec.title}`
                                }
                                className={`flex h-7 w-7 items-center justify-center rounded-lg border text-[11px] transition cursor-pointer ${
                                  isFilteredHere
                                    ? 'border-[#005a92] bg-[#005a92] text-white'
                                    : 'border-slate-200 text-slate-500 hover:border-[#005a92]/40 hover:text-[#005a92] dark:border-gray-700 dark:text-slate-400 dark:hover:text-sky-300'
                                }`}
                              >
                                <i className="bi bi-funnel-fill" />
                              </button>
                              <div className="text-right">
                                <span className="block font-mono text-[10px] text-slate-400">
                                  {rec.updated_at_formatted}
                                </span>
                                <span className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-bold text-[#005a92] dark:text-sky-400">
                                  Abrir <i className="bi bi-arrow-right" />
                                </span>
                              </div>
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
        )}
      </div>
    </div>
  );
};
