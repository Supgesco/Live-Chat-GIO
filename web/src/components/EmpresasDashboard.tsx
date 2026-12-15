import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getFaseStyle } from '@/constants/fases';
import type {
  GioCompaniesDashboard,
  GioCompanyFilters,
  GioStats,
  PreselectedCompanyPayload,
} from '@/types';

type DashboardTab = 'visao_geral' | 'projetos_contratos' | 'municipios';
type KpiMenuKey = 'empresas' | 'obras' | 'contratos' | 'municipios' | null;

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
}) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>('visao_geral');
  const [collapsed, setCollapsed] = useState(false);
  const [hoveredFase, setHoveredFase] = useState<string | null>(null);
  const [munQuery, setMunQuery] = useState('');
  const [openMenu, setOpenMenu] = useState<KpiMenuKey>(null);
  const [kpiMunQuery, setKpiMunQuery] = useState('');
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

  const kpis = dashboard?.kpis;
  const totalEmpresas = kpis?.total_empresas ?? fallbackStats?.total_empresas ?? 0;
  const totalProjetos = kpis?.total_projetos ?? fallbackStats?.total_projetos ?? 0;
  const totalContratos = kpis?.total_contratos ?? fallbackStats?.total_contratos ?? 0;
  const totalMunicipiosAtivos = kpis?.total_municipios_ativos ?? 0;
  const totalMunicipiosRj = kpis?.total_municipios_rj ?? fallbackStats?.total_municipios ?? 92;

  const hasObrasFilter = Boolean(filters.com_obras && filters.com_obras !== 'todos');
  const hasContratosFilter = Boolean(filters.com_contratos && filters.com_contratos !== 'todos');
  const hasMunicipioFilter = Boolean(filters.municipio && filters.municipio !== 'todos');
  const hasFaseFilter = Boolean(filters.fase && filters.fase !== 'todos');
  const hasAnyFilter =
    Boolean(search.trim()) ||
    hasObrasFilter ||
    hasContratosFilter ||
    hasMunicipioFilter ||
    hasFaseFilter;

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

  const filteredKpiMunicipios = useMemo(() => {
    const list = dashboard?.municipios ?? [];
    const q = kpiMunQuery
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
  }, [dashboard?.municipios, kpiMunQuery]);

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
  ];

  const isValorHighlightActive = filters.ordenar === 'valor_desc' && filters.com_obras === 'com';
  const empresasComObras = kpis?.empresas_com_obras ?? 0;
  const empresasSemObras = Math.max(0, totalEmpresas - empresasComObras);
  const empresasComContratos = kpis?.empresas_com_contratos ?? 0;
  const empresasSemContratos = Math.max(0, totalEmpresas - empresasComContratos);

  const toggleMenu = (key: Exclude<KpiMenuKey, null>) => {
    setOpenMenu((prev) => {
      const next = prev === key ? null : key;
      if (next === 'municipios') setKpiMunQuery('');
      return next;
    });
  };

  return (
    <div className="space-y-4">
      {/* 4 Cards KPI — clique abre um card flutuante de opções de filtro */}
      <div
        ref={kpiGridRef}
        className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4"
      >
        {/* KPI 1: Empresas Contratadas */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={openMenu === 'empresas'}
            aria-haspopup="menu"
            onClick={() => toggleMenu('empresas')}
            title="Abrir opções de filtro e ordenação de empresas"
            className={`cartao-kpi group flex h-full w-full flex-col justify-between text-left transition cursor-pointer ${
              openMenu === 'empresas' || !hasAnyFilter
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
                  ? `${empresasComObras} com obras · ${pct(empresasComObras, totalEmpresas)}%`
                  : 'habilitadas no GIO'}
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-gray-800">
              {!hasAnyFilter ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#005a92]/10 px-2 py-0.5 text-[10px] font-bold text-[#005a92] dark:bg-sky-500/20 dark:text-sky-300">
                  <i className="bi bi-check-circle-fill text-[9px]" />
                  Todas visíveis
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 group-hover:text-[#005a92] dark:text-slate-400 dark:group-hover:text-sky-300">
                  <i className="bi bi-sliders2 text-[9.5px]" />
                  Opções de filtro
                </span>
              )}
              <i
                className={`bi bi-chevron-down text-[11px] text-slate-400 transition-transform duration-200 ${
                  openMenu === 'empresas' ? 'rotate-180 text-[#005a92] dark:text-sky-400' : ''
                }`}
              />
            </div>
          </button>

          {openMenu === 'empresas' && (
            <div
              role="menu"
              className="absolute left-0 top-full z-40 mt-2 w-full min-w-[248px] overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-[#111827] animate-[surgir_0.16s_ease-out_both]"
            >
              <div className="flex items-center justify-between px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                <span>Empresas Contratadas</span>
                <span className="font-mono">{totalEmpresas}</span>
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClearAllFilters();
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
                  <span>Exibir todas (limpar filtros)</span>
                </span>
                {!hasAnyFilter && <i className="bi bi-check-lg text-xs" />}
              </button>

              <div className="my-1.5 border-t border-slate-100 dark:border-slate-800" />
              <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Ordenar diretório
              </p>

              {(
                [
                  { value: 'nome_asc', label: 'Razão Social (A–Z)', icon: 'bi-sort-alpha-down' },
                  { value: 'obras_desc', label: 'Mais obras vinculadas', icon: 'bi-cone-striped' },
                  {
                    value: 'contratos_desc',
                    label: 'Mais contratos',
                    icon: 'bi-file-earmark-check',
                  },
                  { value: 'valor_desc', label: 'Maior valor estimado', icon: 'bi-sort-numeric-down-alt' },
                  { value: 'valor_asc', label: 'Menor valor estimado', icon: 'bi-sort-numeric-down' },
                ] as const
              ).map((opt) => {
                const active = (filters.ordenar ?? 'nome_asc') === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onPatchFilters({ ordenar: opt.value });
                      setOpenMenu(null);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                      active
                        ? 'bg-sky-50 font-bold text-[#005a92] dark:bg-sky-950/60 dark:text-sky-300'
                        : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <i className={`bi ${opt.icon} text-[11px] opacity-80`} />
                      <span>{opt.label}</span>
                    </span>
                    {active && <i className="bi bi-check-lg text-xs" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* KPI 2: Projetos / Obras */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={openMenu === 'obras'}
            aria-haspopup="menu"
            onClick={() => toggleMenu('obras')}
            title="Abrir card de opções de filtro de Projetos / Obras"
            className={`cartao-kpi group flex h-full w-full flex-col justify-between text-left transition cursor-pointer ${
              openMenu === 'obras' || hasObrasFilter || hasFaseFilter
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
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-gray-800">
              {hasObrasFilter || hasFaseFilter ? (
                <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                  <i className="bi bi-funnel-fill shrink-0 text-[9px]" />
                  <span className="truncate">
                    {hasFaseFilter
                      ? filters.fase
                      : filters.com_obras === 'com'
                        ? 'Com obras'
                        : 'Sem obras'}
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-amber-600 dark:group-hover:text-amber-300">
                  <i className="bi bi-funnel text-[9px]" />
                  Filtrar opções
                </span>
              )}
              <i
                className={`bi bi-chevron-down shrink-0 text-[11px] text-slate-400 transition-transform duration-200 ${
                  openMenu === 'obras' ? 'rotate-180 text-amber-600 dark:text-amber-400' : ''
                }`}
              />
            </div>
          </button>

          {openMenu === 'obras' && (
            <div
              role="menu"
              className="absolute left-0 top-full z-40 mt-2 w-full min-w-[260px] overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-[#111827] animate-[surgir_0.16s_ease-out_both]"
            >
              <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Filtrar por Projetos / Obras
              </div>

              {(
                [
                  {
                    value: 'todos',
                    label: 'Todos (com e sem obras)',
                    icon: 'bi-layers',
                    count: totalEmpresas,
                  },
                  {
                    value: 'com',
                    label: 'Com obras vinculadas',
                    icon: 'bi-check2-circle',
                    count: empresasComObras,
                  },
                  {
                    value: 'sem',
                    label: 'Sem obras cadastradas',
                    icon: 'bi-dash-circle',
                    count: empresasSemObras,
                  },
                ] as const
              ).map((opt) => {
                const active = (filters.com_obras ?? 'todos') === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onPatchFilters({
                        com_obras: opt.value,
                        ...(opt.value === 'com' ? { ordenar: 'obras_desc' } : {}),
                        ...(opt.value === 'sem' ? { fase: 'todos' } : {}),
                      });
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

              {donutSegments.items.length > 0 && (
                <>
                  <div className="my-1.5 border-t border-slate-100 dark:border-slate-800" />
                  <div className="flex items-center justify-between px-2.5 pb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Por Fase da Obra
                    </span>
                    {hasFaseFilter && (
                      <button
                        type="button"
                        onClick={() => {
                          onPatchFilters({ fase: 'todos' });
                          setOpenMenu(null);
                        }}
                        className="text-[10px] font-bold text-amber-700 hover:underline dark:text-amber-300 cursor-pointer"
                      >
                        Limpar fase
                      </button>
                    )}
                  </div>
                  <div className="max-h-44 space-y-0.5 overflow-y-auto pr-0.5">
                    {donutSegments.items.map((seg) => {
                      const active = filters.fase?.toLowerCase() === seg.fase.toLowerCase();
                      return (
                        <button
                          key={seg.fase}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            toggleFilter('fase', seg.fase);
                            setOpenMenu(null);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11.5px] transition cursor-pointer ${
                            active
                              ? 'bg-sky-50 font-bold text-[#005a92] dark:bg-sky-950/60 dark:text-sky-300'
                              : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: seg.hexColor }}
                            />
                            <span className="truncate">{seg.fase}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            <span>{seg.total_projetos}</span>
                            {active && <i className="bi bi-check-lg text-[#005a92] dark:text-sky-300" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* KPI 3: Contratos Vinculados */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={openMenu === 'contratos'}
            aria-haspopup="menu"
            onClick={() => toggleMenu('contratos')}
            title="Abrir card de opções de filtro de Contratos Vinculados"
            className={`cartao-kpi group flex h-full w-full flex-col justify-between text-left transition cursor-pointer ${
              openMenu === 'contratos' || hasContratosFilter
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
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-gray-800">
              {hasContratosFilter ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                  <i className="bi bi-funnel-fill text-[9px]" />
                  {filters.com_contratos === 'com' ? 'Com contratos' : 'Sem contratos'}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-300">
                  <i className="bi bi-funnel text-[9px]" />
                  Filtrar opções
                </span>
              )}
              <i
                className={`bi bi-chevron-down text-[11px] text-slate-400 transition-transform duration-200 ${
                  openMenu === 'contratos'
                    ? 'rotate-180 text-emerald-600 dark:text-emerald-400'
                    : ''
                }`}
              />
            </div>
          </button>

          {openMenu === 'contratos' && (
            <div
              role="menu"
              className="absolute left-0 top-full z-40 mt-2 w-full min-w-[252px] overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-[#111827] animate-[surgir_0.16s_ease-out_both]"
            >
              <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Filtrar por Contratos
              </div>

              {(
                [
                  {
                    value: 'todos',
                    label: 'Todos os contratos',
                    icon: 'bi-layers',
                    count: totalEmpresas,
                  },
                  {
                    value: 'com',
                    label: 'Com contratos vinculados',
                    icon: 'bi-check2-circle',
                    count: empresasComContratos,
                  },
                  {
                    value: 'sem',
                    label: 'Sem contratos registrados',
                    icon: 'bi-dash-circle',
                    count: empresasSemContratos,
                  },
                ] as const
              ).map((opt) => {
                const active = (filters.com_contratos ?? 'todos') === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onPatchFilters({
                        com_contratos: opt.value,
                        ...(opt.value === 'com' ? { ordenar: 'contratos_desc' } : {}),
                      });
                      setOpenMenu(null);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                      active
                        ? 'bg-emerald-50 font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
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

              <div className="my-1.5 border-t border-slate-100 dark:border-slate-800" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onPatchFilters({
                    com_contratos: 'com',
                    ordenar: filters.ordenar === 'valor_desc' ? 'contratos_desc' : 'valor_desc',
                  });
                  setOpenMenu(null);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                  filters.ordenar === 'valor_desc'
                    ? 'bg-sky-50 font-bold text-[#005a92] dark:bg-sky-950/60 dark:text-sky-300'
                    : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                }`}
              >
                <span className="flex items-center gap-2">
                  <i className="bi bi-cash-stack text-[11px]" />
                  <span>Ordenar por maior valor estimado</span>
                </span>
                {filters.ordenar === 'valor_desc' && <i className="bi bi-check-lg text-xs" />}
              </button>
            </div>
          )}
        </div>

        {/* KPI 4: Municípios RJ */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={openMenu === 'municipios'}
            aria-haspopup="menu"
            onClick={() => toggleMenu('municipios')}
            title="Abrir card de opções de Municípios do Rio de Janeiro"
            className={`cartao-kpi group flex h-full w-full flex-col justify-between text-left transition cursor-pointer ${
              openMenu === 'municipios' || hasMunicipioFilter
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
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-gray-800">
              {hasMunicipioFilter ? (
                <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-300">
                  <i className="bi bi-funnel-fill shrink-0 text-[9px]" />
                  <span className="truncate">{filters.municipio}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-300">
                  <i className="bi bi-funnel text-[9px]" />
                  Escolher município
                </span>
              )}
              <i
                className={`bi bi-chevron-down shrink-0 text-[11px] text-slate-400 transition-transform duration-200 ${
                  openMenu === 'municipios' ? 'rotate-180 text-sky-600 dark:text-sky-400' : ''
                }`}
              />
            </div>
          </button>

          {openMenu === 'municipios' && (
            <div
              role="menu"
              className="absolute left-0 top-full z-40 mt-2 w-full min-w-[268px] overflow-hidden rounded-2xl border border-slate-200/95 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-[#111827] lg:left-auto lg:right-0 animate-[surgir_0.16s_ease-out_both]"
            >
              <div className="mb-1.5 flex items-center justify-between px-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                <span>Filtrar por Município RJ</span>
                <span className="font-mono">{totalMunicipiosAtivos}</span>
              </div>

              <div className="relative mb-1.5">
                <i className="bi bi-search pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400" />
                <input
                  type="text"
                  value={kpiMunQuery}
                  onChange={(e) => setKpiMunQuery(e.target.value)}
                  placeholder="Buscar município…"
                  autoFocus
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-[#005a92] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onPatchFilters({ municipio: 'todos' });
                  setOpenMenu(null);
                }}
                className={`mb-1 flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                  !hasMunicipioFilter
                    ? 'bg-sky-50 font-bold text-[#005a92] dark:bg-sky-950/60 dark:text-sky-300'
                    : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                }`}
              >
                <span className="flex items-center gap-2">
                  <i className="bi bi-geo-alt text-[11px]" />
                  <span>Todos os municípios</span>
                </span>
                {!hasMunicipioFilter && <i className="bi bi-check-lg text-xs" />}
              </button>

              <div className="max-h-56 space-y-0.5 overflow-y-auto pr-0.5">
                {filteredKpiMunicipios.length === 0 ? (
                  <p className="py-4 text-center text-[11px] text-slate-400">
                    Nenhum município encontrado.
                  </p>
                ) : (
                  filteredKpiMunicipios.map((m) => {
                    const active = filters.municipio?.toLowerCase() === m.municipio.toLowerCase();
                    return (
                      <button
                        key={m.municipio}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          toggleFilter('municipio', m.municipio);
                          setOpenMenu(null);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                          active
                            ? 'bg-sky-50 font-bold text-[#005a92] dark:bg-sky-950/60 dark:text-sky-300'
                            : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        <span className="truncate">{m.municipio}</span>
                        <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                          <span>{m.total_obras} obr.</span>
                          {active && <i className="bi bi-check-lg text-[#005a92] dark:text-sky-300" />}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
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
                  Dashboard Interativo — Empresas, Obras, Contratos & Municípios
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
                Clique direto em qualquer card, fase, município ou empresa para filtrar o diretório em tempo real.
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

                  <div
                    className={`rounded-xl bg-gradient-to-br from-[#005a92] to-[#083b66] p-4 text-left text-white shadow-sm transition ${
                      isValorHighlightActive || filters.ordenar === 'valor_asc'
                        ? 'ring-2 ring-sky-300 ring-offset-2 dark:ring-offset-gray-900'
                        : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-sky-200">
                        Valor Estimado em Obras Contratadas
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-pressed={isValorHighlightActive}
                          onClick={() => {
                            if (isValorHighlightActive) {
                              onPatchFilters({ ordenar: 'nome_asc', com_obras: 'todos' });
                            } else {
                              onPatchFilters({ com_obras: 'com', ordenar: 'valor_desc' });
                            }
                          }}
                          title="Ordenar do maior para o menor valor estimado"
                          className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[9.5px] font-bold transition cursor-pointer ${
                            isValorHighlightActive
                              ? 'bg-white text-[#083b66] shadow-2xs'
                              : 'bg-white/15 text-white hover:bg-white/25'
                          }`}
                        >
                          <i className="bi bi-arrow-down-short text-xs leading-none" />
                          <span>Maior valor</span>
                        </button>
                        <button
                          type="button"
                          aria-pressed={filters.ordenar === 'valor_asc'}
                          onClick={() => {
                            if (filters.ordenar === 'valor_asc') {
                              onPatchFilters({ ordenar: 'nome_asc', com_obras: 'todos' });
                            } else {
                              onPatchFilters({ com_obras: 'com', ordenar: 'valor_asc' });
                            }
                          }}
                          title="Ordenar do menor para o maior valor estimado"
                          className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[9.5px] font-bold transition cursor-pointer ${
                            filters.ordenar === 'valor_asc'
                              ? 'bg-white text-[#083b66] shadow-2xs'
                              : 'bg-white/15 text-white hover:bg-white/25'
                          }`}
                        >
                          <i className="bi bi-arrow-up-short text-xs leading-none" />
                          <span>Menor valor</span>
                        </button>
                      </div>
                    </div>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums">
                      {formatCompactBrl(kpis?.valor_estimado_total ?? 0)}
                    </p>
                    <p className="mt-1 text-[11px] text-sky-100/85">
                      Escolha <strong>Maior valor</strong> ou <strong>Menor valor</strong> para
                      ordenar o diretório pelo volume contratado.
                    </p>
                  </div>

                  {[
                    {
                      label: 'Empresas com obras vinculadas',
                      value: kpis?.empresas_com_obras ?? 0,
                      total: totalEmpresas,
                      color: 'bg-amber-500',
                      active: filters.com_obras === 'com',
                      activeBorder:
                        'border-amber-500 bg-amber-50/50 dark:border-amber-400 dark:bg-amber-950/30',
                      onClick: () => toggleFilter('com_obras', 'com', { ordenar: 'obras_desc' }),
                    },
                    {
                      label: 'Empresas com contratos registrados',
                      value: kpis?.empresas_com_contratos ?? 0,
                      total: totalEmpresas,
                      color: 'bg-emerald-500',
                      active: filters.com_contratos === 'com',
                      activeBorder:
                        'border-emerald-500 bg-emerald-50/50 dark:border-emerald-400 dark:bg-emerald-950/30',
                      onClick: () =>
                        toggleFilter('com_contratos', 'com', { ordenar: 'contratos_desc' }),
                    },
                    {
                      label: 'Municípios RJ com obras ativas',
                      value: totalMunicipiosAtivos,
                      total: totalMunicipiosRj,
                      color: 'bg-sky-500',
                      active: hasMunicipioFilter,
                      activeBorder:
                        'border-sky-500 bg-sky-50/50 dark:border-sky-400 dark:bg-sky-950/30',
                      onClick: () => setActiveTab('municipios'),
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
            ) : (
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
            )}
          </div>
        )}
      </div>
    </div>
  );
};
