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
  filters: GioCompanyFilters;
  onPatchFilters: (patch: Partial<GioCompanyFilters>) => void;
  onClearAllFilters: () => void;
  onSearchCompany: (term: string) => void;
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
  filters,
  onPatchFilters,
  onClearAllFilters,
  onSearchCompany,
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
    const targetName = hoveredFase ?? (filters.fase && filters.fase !== 'todos' ? filters.fase : null);
    if (!targetName) return null;
    return donutSegments.items.find((i) => i.fase.toLowerCase() === targetName.toLowerCase()) ?? null;
  }, [donutSegments.items, hoveredFase, filters.fase]);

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
    targetValue: NonNullable<GioCompanyFilters[K]>
  ) => {
    const current = filters[key];
    const nextValue = current === targetValue ? ('todos' as GioCompanyFilters[K]) : targetValue;
    onPatchFilters({ [key]: nextValue } as Partial<GioCompanyFilters>);
  };

  const tabDefs: Array<{ key: DashboardTab; label: string; icon: string }> = [
    { key: 'visao_geral', label: 'Visão Geral', icon: 'bi-pie-chart-fill' },
    { key: 'projetos_contratos', label: 'Projetos & Contratos', icon: 'bi-bar-chart-steps' },
    { key: 'municipios', label: 'Municípios RJ', icon: 'bi-geo-alt-fill' },
    { key: 'historico', label: 'Histórico de Chats', icon: 'bi-clock-history' },
  ];

  return (
    <div className="space-y-4">
      {/* 5 KPIs Interativos — clique para filtrar imediatamente o diretório abaixo */}
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-5">
        <button
          type="button"
          onClick={onClearAllFilters}
          title="Exibir todas as empresas cadastradas"
          className={`cartao-kpi text-left transition cursor-pointer ${
            !filters.com_obras &&
            !filters.com_contratos &&
            !filters.com_chat &&
            !filters.fase &&
            !filters.municipio
              ? 'ring-2 ring-[#005a92]/35 dark:ring-sky-500/40'
              : ''
          }`}
          style={{ ['--cor' as string]: '#005a92' }}
        >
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
            {kpis ? `${kpis.empresas_com_obras} com obras · ${pct(kpis.empresas_com_obras, totalEmpresas)}%` : 'habilitadas no GIO'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => toggleFilter('com_obras', 'com')}
          title="Filtrar empresas com obras/projetos vinculados"
          className={`cartao-kpi text-left transition cursor-pointer ${
            filters.com_obras === 'com' ? 'ring-2 ring-amber-500/60' : ''
          }`}
          style={{ ['--cor' as string]: '#d97706' }}
        >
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
        </button>

        <button
          type="button"
          onClick={() => toggleFilter('com_contratos', 'com')}
          title="Filtrar empresas com contratos vinculados"
          className={`cartao-kpi text-left transition cursor-pointer ${
            filters.com_contratos === 'com' ? 'ring-2 ring-emerald-500/60' : ''
          }`}
          style={{ ['--cor' as string]: '#198754' }}
        >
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
        </button>

        <button
          type="button"
          onClick={() => {
            setCollapsed(false);
            setActiveTab('municipios');
          }}
          title="Abrir distribuição interativa por Municípios RJ"
          className={`cartao-kpi text-left transition cursor-pointer ${
            filters.municipio && filters.municipio !== 'todos' ? 'ring-2 ring-sky-500/60' : ''
          }`}
          style={{ ['--cor' as string]: '#0ea5e9' }}
        >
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
        </button>

        <button
          type="button"
          onClick={() => toggleFilter('com_chat', 'com')}
          title="Filtrar empresas que já possuem histórico de atendimento no chat"
          className={`cartao-kpi text-left transition cursor-pointer ${
            filters.com_chat && filters.com_chat !== 'todos' ? 'ring-2 ring-purple-500/60' : ''
          }`}
          style={{ ['--cor' as string]: '#905bc9' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Histórico de Chats
            </span>
            <i className="bi bi-chat-left-text-fill text-purple-600 dark:text-purple-400" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {chatsTotal.toLocaleString('pt-BR')}
          </p>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {kpis
              ? `${kpis.chats_ativos} ativos · ${kpis.chats_concluidos} concluídos`
              : 'Atendimentos SUBFISCO'}
          </span>
        </button>
      </div>

      {/* Painel Analítico Interativo */}
      <div className="cartao-gio overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200/80 px-4 py-3.5 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#005a92]/10 text-[#005a92] dark:bg-sky-500/15 dark:text-sky-400">
              <i className="bi bi-graph-up-arrow text-sm" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                Dashboard Interativo — Empresas, Obras, Contratos & Histórico
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Clique em qualquer fase, município, indicador ou empresa para filtrar o diretório abaixo em tempo real.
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
                        Clique em uma fase para filtrar empresas
                      </p>
                    </div>
                    {filters.fase && filters.fase !== 'todos' && (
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
                            (filters.fase && filters.fase !== 'todos' && !isSelected && !hoveredFase);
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
                          {(focusedFase?.total_projetos ?? donutSegments.total).toLocaleString('pt-BR')}
                        </span>
                        <span className="line-clamp-2 text-[9.5px] font-bold leading-tight text-slate-500 dark:text-slate-300">
                          {focusedFase
                            ? `${focusedFase.fase} (${focusedFase.percent}%)`
                            : 'Total de Obras'}
                        </span>
                      </div>
                    </div>

                    {/* Legenda clicável */}
                    <div className="grid w-full grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {donutSegments.items.map((seg) => {
                        const isSelected =
                          filters.fase?.toLowerCase() === seg.fase.toLowerCase();
                        return (
                          <button
                            key={seg.fase}
                            type="button"
                            onMouseEnter={() => setHoveredFase(seg.fase)}
                            onMouseLeave={() => setHoveredFase(null)}
                            onClick={() => toggleFilter('fase', seg.fase)}
                            className={[
                              'flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition cursor-pointer',
                              isSelected
                                ? 'border-[#005a92] bg-sky-50 font-bold text-[#005a92] shadow-2xs dark:border-sky-400 dark:bg-sky-950/50 dark:text-sky-200'
                                : 'border-transparent bg-white/80 text-slate-700 hover:border-slate-200 hover:bg-white dark:bg-gray-900/60 dark:text-slate-300 dark:hover:border-gray-700',
                            ].join(' ')}
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: seg.hexColor }}
                              />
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
                        Clique em um município para filtrar o diretório
                      </p>
                    </div>
                    {filters.municipio && filters.municipio !== 'todos' && (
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
                          onClick={() => toggleFilter('municipio', m.municipio)}
                          className={`group block w-full rounded-lg border px-2.5 py-1.5 text-left transition cursor-pointer ${
                            isSelected
                              ? 'border-[#005a92] bg-sky-50 dark:border-sky-400 dark:bg-sky-950/50'
                              : 'border-transparent hover:border-slate-200 hover:bg-white dark:hover:border-gray-700 dark:hover:bg-gray-900/60'
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                            <span className="flex items-center gap-1.5 truncate font-bold text-slate-800 dark:text-slate-100">
                              <i className="bi bi-geo-alt-fill text-[10px] text-orange-500" />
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
                        Clique em uma empresa para localizá-la no diretório ou iniciar atendimento
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {topEmpresas.map((emp, idx) => {
                      const wPct = Math.max(10, Math.round((emp.total_obras / maxEmpObras) * 100));
                      return (
                        <div
                          key={emp.id_empresa}
                          className="flex items-center gap-2.5 rounded-lg border border-slate-200/70 bg-white p-2.5 transition hover:border-[#005a92]/40 dark:border-gray-700/80 dark:bg-gray-900/60"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-mono text-[10px] font-extrabold text-slate-600 dark:bg-gray-800 dark:text-slate-300">
                            {idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => onSearchCompany(emp.nome_empresa)}
                            className="min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="truncate font-bold text-slate-800 hover:text-[#005a92] dark:text-slate-100 dark:hover:text-sky-300">
                                {emp.nome_empresa}
                              </span>
                              <span className="shrink-0 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                <strong>{emp.total_obras}</strong> obras ·{' '}
                                <strong className="text-emerald-600 dark:text-emerald-400">
                                  {emp.total_contratos}
                                </strong>{' '}
                                contr.
                                {emp.valor_estimado > 0 ? ` · ${formatCompactBrl(emp.valor_estimado)}` : ''}
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-gray-800">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#005a92] via-sky-500 to-emerald-500"
                                style={{ width: `${wPct}%` }}
                              />
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onStartChat({
                                gio_empresa_id: emp.id_empresa,
                                company_name: emp.nome_empresa,
                                cnpj: emp.cnpj,
                              })
                            }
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

                {/* Indicadores de Cobertura e Valor Estimado */}
                <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40 lg:col-span-5">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Cobertura da Carteira Contratual
                  </h3>

                  <div className="rounded-xl bg-gradient-to-br from-[#005a92] to-[#083b66] p-4 text-white shadow-sm">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-sky-200">
                      Valor Estimado em Obras Contratadas
                    </span>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums">
                      {formatCompactBrl(kpis?.valor_estimado_total ?? 0)}
                    </p>
                    <p className="mt-1 text-[11px] text-sky-100/85">
                      Soma dos projetos com empresas vinculadas no banco oficial do GIO.
                    </p>
                  </div>

                  {[
                    {
                      label: 'Empresas com obras vinculadas',
                      value: kpis?.empresas_com_obras ?? 0,
                      total: totalEmpresas,
                      color: 'bg-amber-500',
                      onClick: () => toggleFilter('com_obras', 'com'),
                    },
                    {
                      label: 'Empresas com contratos registrados',
                      value: kpis?.empresas_com_contratos ?? 0,
                      total: totalEmpresas,
                      color: 'bg-emerald-500',
                      onClick: () => toggleFilter('com_contratos', 'com'),
                    },
                    {
                      label: 'Municípios RJ com obras ativas',
                      value: totalMunicipiosAtivos,
                      total: totalMunicipiosRj,
                      color: 'bg-sky-500',
                      onClick: () => setActiveTab('municipios'),
                    },
                    {
                      label: 'Empresas com histórico no chat',
                      value: kpis?.empresas_com_chat ?? 0,
                      total: totalEmpresas,
                      color: 'bg-purple-500',
                      onClick: () => toggleFilter('com_chat', 'com'),
                    },
                  ].map((meter) => {
                    const p = pct(meter.value, meter.total);
                    return (
                      <button
                        key={meter.label}
                        type="button"
                        onClick={meter.onClick}
                        className="block w-full rounded-xl border border-slate-200/80 bg-white p-3 text-left transition hover:border-[#005a92]/40 dark:border-gray-700 dark:bg-gray-900/60 cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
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
                    a empresas contratadas — clique para filtrar o diretório abaixo.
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
                        onClick={() => toggleFilter('municipio', m.municipio)}
                        className={[
                          'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition cursor-pointer',
                          isSelected
                            ? 'border-[#005a92] bg-sky-50 text-[#005a92] shadow-2xs dark:border-sky-400 dark:bg-sky-950/60 dark:text-sky-200'
                            : 'border-slate-200/80 bg-white text-slate-700 hover:border-[#005a92]/40 hover:bg-slate-50 dark:border-gray-700 dark:bg-gray-800/70 dark:text-slate-200 dark:hover:border-sky-500/40',
                        ].join(' ')}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold">{m.municipio}</p>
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
                {/* Distribuição por Setor + Fases de Conclusão */}
                <div className="space-y-4 lg:col-span-5">
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40">
                    <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      Atendimentos por Setor SEIOP
                    </h3>
                    <div className="space-y-2.5">
                      {(dashboard?.historico.por_setor ?? []).map((item) => {
                        const style = getSectorStyle(item.setor);
                        const w = pct(item.total, Math.max(1, chatsTotal));
                        return (
                          <div key={item.setor}>
                            <div className="mb-1 flex items-center justify-between text-[11px]">
                              <span className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
                                <span className={`h-2 w-2 rounded-full ${style.dotColor}`} />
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
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40">
                    <h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      Fases de Conclusão dos Chats
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {(dashboard?.historico.por_conclusao ?? []).map((c) => {
                        const cs = getConclusionStatusStyle(c.key);
                        return (
                          <button
                            key={c.key}
                            type="button"
                            onClick={() => toggleFilter('com_chat', 'concluidos')}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition hover:opacity-85 cursor-pointer ${cs.badgeClass}`}
                          >
                            <i className={`bi ${cs.icon}`} />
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
                      onClick={() => toggleFilter('com_chat', 'com')}
                      className="text-[11px] font-bold text-[#005a92] hover:underline dark:text-sky-400 cursor-pointer"
                    >
                      Filtrar empresas com chat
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
                        return (
                          <button
                            key={rec.id}
                            type="button"
                            onClick={() => onOpenConversation?.(rec.id)}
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
                            <div className="shrink-0 text-right">
                              <span className="block font-mono text-[10px] text-slate-400">
                                {rec.updated_at_formatted}
                              </span>
                              <span className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-bold text-[#005a92] dark:text-sky-400">
                                Abrir <i className="bi bi-arrow-right" />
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
        )}
      </div>
    </div>
  );
};
