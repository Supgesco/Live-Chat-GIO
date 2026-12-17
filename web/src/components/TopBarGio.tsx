import React, { useEffect, useRef, useState } from 'react';
import { AlternadorApps } from '@/components/AlternadorApps';
import { SeasonalModeMenu } from '@/components/SeasonalModeMenu';
import type { SeasonalMode, SeasonalThemeConfig } from '@/constants/seasonalThemes';
import type {
  ActiveView,
  EcosystemApp,
  GioAccessContext,
  GioSummary,
  SimulationState,
} from '@/types';

interface TopBarGioProps {
  access: GioAccessContext | null;
  activeView: ActiveView;
  gio: GioSummary | null;
  ecosystemApps: EcosystemApp[];
  simulation: SimulationState;
  seasonalMode: SeasonalMode;
  activeSeasonalTheme: SeasonalThemeConfig | null;
  onChangeSeasonalMode: (next: SeasonalMode) => void;
  onChangeSimulation: (next: SimulationState) => void;
  onOpenMobileMenu: () => void;
  onOpenNewCompany: () => void;
  onRefreshGioStatus: () => void;
  onOpenCompanyLogin?: () => void;
  onLogout?: () => void;
}

const SIM_PRESETS: Array<{ label: string; badge: string; state: SimulationState }> = [
  { label: 'Administrador do Sistema (Acesso Total)', badge: 'ADMIN', state: { profile: 'admin' } },
  { label: 'Atendente SUBFISCO (Triagem)', badge: 'SUBFISCO', state: { profile: 'subfisco' } },
  {
    label: 'Empresa: MARENGE ENGENHARIA',
    badge: 'EMPRESA',
    state: { profile: 'empresa', empresaId: 75 },
  },
  {
    label: 'Empresa: ENEX CONSTRUÇÕES',
    badge: 'EMPRESA',
    state: { profile: 'empresa', empresaId: 52 },
  },
  {
    label: 'Empresa: CONSTRUTORA AXIAL',
    badge: 'EMPRESA',
    state: { profile: 'empresa', empresaId: 33 },
  },
  { label: 'Setor Finanças (SUBFIN)', badge: 'SETOR', state: { profile: 'financas' } },
  { label: 'Setor Projetos (SUBPROJ)', badge: 'SETOR', state: { profile: 'projetos' } },
  { label: 'Auditor-Geral (Somente Leitura)', badge: 'AUDITOR', state: { profile: 'auditor' } },
  { label: 'Consulta SUBFISCO (Somente Leitura)', badge: 'CONSULTA', state: { profile: 'consulta' } },
];

export const TopBarGio: React.FC<TopBarGioProps> = ({
  access,
  activeView,
  gio,
  ecosystemApps,
  simulation,
  seasonalMode,
  activeSeasonalTheme,
  onChangeSeasonalMode,
  onChangeSimulation,
  onOpenMobileMenu,
  onOpenNewCompany,
  onRefreshGioStatus,
  onOpenCompanyLogin,
  onLogout,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const isEmpresa = access?.profile === 'empresa';
  const isAdmin = access?.is_admin ?? false;
  const canOpenChat = access?.permissions.can_open_chat ?? false;
  const dbConnected = gio?.database.connected ?? false;
  const apiConnected = gio?.api.connected ?? false;

  const heading = (() => {
    if (isEmpresa) {
      return activeView === 'concluidos'
        ? `Meus Chats Concluídos · ${access?.empresa?.nome_empresa ?? 'Empresa'}`
        : `Meus Atendimentos · ${access?.empresa?.nome_empresa ?? 'Empresa'}`;
    }
    if (activeView === 'concluidos') {
      return access?.profile === 'setor'
        ? `Chats Concluídos · ${access.role_label}`
        : 'Chats Concluídos · Histórico de Atendimentos';
    }
    if (activeView === 'empresas') return 'Empresas Contratadas no GIO';
    if (activeView === 'obras') return 'Obras & Contratos SEIOP';
    if (access?.profile === 'setor') return `Fila Setorial · ${access.role_label}`;
    return 'Atendimento Online · Empresa ⇄ SUBFISCO';
  })();

  const isSameSim = (preset: SimulationState) =>
    preset.profile === simulation.profile &&
    (preset.profile !== 'empresa' || preset.empresaId === (simulation.empresaId ?? 75));

  return (
    <header className="nao-imprimir gio-topbar relative overflow-visible" role="banner">
      {/* Textura sutil do mapa do Estado do Rio de Janeiro */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-15 mix-blend-overlay">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: 'url("/mapa_rio_header.jpg")' }}
        />
      </div>

      {/* Bandeirinhas elaboradas de Carnaval no topo da barra, atrás das letras e botões (z-[5] < z-10) */}
      {activeSeasonalTheme?.id === 'carnaval' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-[5] h-9 overflow-hidden select-none"
        >
          <svg
            viewBox="0 0 1200 34"
            preserveAspectRatio="xMidYMin slice"
            className="absolute inset-x-0 top-0 h-9 w-full opacity-80"
          >
            {/* Cordão dourado em arcos suaves */}
            <path
              d="M0 3 Q 75 9, 150 3 T 300 3 T 450 3 T 600 3 T 750 3 T 900 3 T 1050 3 T 1200 3"
              fill="none"
              stroke="#fde047"
              strokeWidth="1.6"
              strokeOpacity="0.9"
            />

            {/* Bandeirinhas festivas elaboradas (cauda de andorinha + borda dourada + brilho interno + pingente) */}
            {Array.from({ length: 30 }).map((_, idx) => {
              const x = idx * 40;
              const palette = [
                { fill: '#a855f7', trim: '#fde047', gem: '#38bdf8' },
                { fill: '#ec4899', trim: '#fef08a', gem: '#facc15' },
                { fill: '#f59e0b', trim: '#ffffff', gem: '#ec4899' },
                { fill: '#10b981', trim: '#fde047', gem: '#ffffff' },
                { fill: '#0ea5e9', trim: '#fde047', gem: '#f472b6' },
                { fill: '#f43f5e', trim: '#fef08a', gem: '#34d399' },
              ];
              const { fill, trim, gem } = palette[idx % palette.length];
              const isSwallowtail = idx % 2 === 0;
              const topY = 4 + ((idx % 3 === 1) ? 2 : 0);

              return (
                <g key={`tb-flag-${idx}`}>
                  {isSwallowtail ? (
                    <>
                      {/* Bandeirinha com corte em cauda de andorinha */}
                      <polygon
                        points={`${x + 3},${topY} ${x + 37},${topY} ${x + 34},${topY + 23} ${x + 20},${topY + 17} ${x + 6},${topY + 23}`}
                        fill={fill}
                        fillOpacity="0.82"
                        stroke={trim}
                        strokeWidth="1.1"
                        strokeOpacity="0.85"
                      />
                      {/* Losango brilhante central */}
                      <polygon
                        points={`${x + 20},${topY + 5} ${x + 24},${topY + 10} ${x + 20},${topY + 15} ${x + 16},${topY + 10}`}
                        fill={gem}
                        fillOpacity="0.9"
                      />
                    </>
                  ) : (
                    <>
                      {/* Bandeirinha pontiaguda com barra dourada e pingente */}
                      <polygon
                        points={`${x + 4},${topY} ${x + 36},${topY} ${x + 20},${topY + 24}`}
                        fill={fill}
                        fillOpacity="0.82"
                        stroke={trim}
                        strokeWidth="1.1"
                        strokeOpacity="0.85"
                      />
                      <line
                        x1={x + 9}
                        y1={topY + 6}
                        x2={x + 31}
                        y2={topY + 6}
                        stroke={trim}
                        strokeWidth="1.2"
                        strokeOpacity="0.75"
                      />
                      <circle cx={x + 20} cy={topY + 13} r="2.3" fill={gem} fillOpacity="0.92" />
                      <circle cx={x + 20} cy={topY + 25.5} r="2" fill="#fde047" fillOpacity="0.92" />
                    </>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Lado esquerdo */}
      <div className="relative z-10 flex min-w-0 flex-1 items-center gap-2 sm:gap-3.5">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menu lateral"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white transition hover:bg-white/20 lg:hidden cursor-pointer"
        >
          <i className="bi bi-list text-lg" />
        </button>

        <img
          src="/assets/govlogo.png"
          alt="Governo do Estado do Rio de Janeiro"
          className="hidden h-9 w-auto object-contain brightness-110 md:block"
        />

        <div className="hidden h-6 w-px bg-white/20 md:block" />

        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <span className="gio-topbar-crumb truncate">
              <span className="hidden sm:inline">ECOSSISTEMA GIO · </span>GIO EMPRESAS
            </span>
            {access && (
              <span className="hidden rounded-full border border-white/25 bg-white/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sky-100 sm:inline">
                {access.role_label}
              </span>
            )}
          </div>
          <p className="gio-topbar-heading truncate">{heading}</p>
        </div>
      </div>

      {/* Lado direito */}
      <div className="relative z-10 flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        {canOpenChat && (
          <button
            type="button"
            onClick={onOpenNewCompany}
            title={isEmpresa ? 'Novo Atendimento SUBFISCO' : 'Entrar em contato com empresa'}
            className="inline-flex h-[34px] items-center gap-1.5 rounded-full bg-orange-500 px-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-orange-400 active:scale-[0.98] sm:px-3.5 cursor-pointer"
          >
            <i className="bi bi-plus-circle-fill text-xs" />
            <span className="hidden md:inline">
              {isEmpresa ? 'Novo Atendimento SUBFISCO' : 'Entrar em contato com empresa'}
            </span>
            <span className="hidden sm:inline md:hidden">Novo</span>
          </button>
        )}

        {/* Modo de Decoração Sazonal (Calendário de Feriados) */}
        <SeasonalModeMenu
          mode={seasonalMode}
          activeTheme={activeSeasonalTheme}
          onChangeMode={onChangeSeasonalMode}
          variant="topbar"
        />

        {/* Alternador Oficial do Ecossistema GIO (filtrado pelos acessos do usuário) */}
        <AlternadorApps apps={ecosystemApps} />

        {/* Avatar + Controle de Acesso / Simulação + Diagnóstico GIO */}
        <div className="relative" ref={ref}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="gio-topbar-avatar-btn relative"
            aria-expanded={menuOpen}
            aria-label="Perfil de acesso e status GIO"
            title={`${access?.actor_display_name ?? 'Sessão GIO'} · ${access?.role_label ?? ''}`}
          >
            <i className={`bi ${isEmpresa ? 'bi-buildings-fill' : 'bi-shield-check'} text-sm`} />
            <span
              className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#003d6b] ${
                dbConnected ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
          </button>

          {menuOpen && (
            <div className="fixed left-3 right-3 top-[64px] z-50 max-h-[calc(100dvh-76px)] overflow-y-auto rounded-2xl border border-gray-200 bg-white text-slate-800 shadow-2xl dark:border-gray-700 dark:bg-gray-900 dark:text-slate-100 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[340px] sm:max-h-[calc(100dvh-90px)] animate-[surgir_0.16s_ease-out_both]">
              {/* Identidade atual e resumo do Filtro de Acesso GIO */}
              <div className="border-b border-gray-100 px-4 py-3 dark:border-gray-800">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    {access?.actor_display_name}
                  </p>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase ${
                      isAdmin
                        ? 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300'
                        : 'bg-sky-100 text-[#005a92] dark:bg-sky-950 dark:text-sky-300'
                    }`}
                  >
                    {isAdmin ? 'Admin · Ativo' : access?.profile}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {access?.role_label}
                  {access?.empresa?.cnpj ? ` · CNPJ ${access.empresa.cnpj}` : ''}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Status: {access?.is_active ? 'Ativo' : 'Inativo'}
                  </span>
                  {isAdmin ? (
                    <span className="rounded-md bg-orange-50 px-2 py-0.5 font-semibold text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">
                      Todas as funções liberadas
                    </span>
                  ) : access?.read_only ? (
                    <span className="rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                      Somente Leitura
                    </span>
                  ) : isEmpresa ? (
                    <span className="rounded-md bg-sky-50 px-2 py-0.5 font-semibold text-[#005a92] dark:bg-sky-950/60 dark:text-sky-300">
                      Apenas próprios chats SUBFISCO
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Simulador de Perfis GIO (disponível apenas em homologação/local) */}
              {access?.simulation_enabled && access.source === 'simulation' && (
                <div className="border-b border-gray-100 p-3 dark:border-gray-800">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                      Testar Perfil de Acesso GIO
                    </span>
                    <span className="text-[9.5px] font-semibold text-slate-400">
                      Homologação
                    </span>
                  </div>
                  <div className="space-y-1">
                    {SIM_PRESETS.map((preset) => {
                      const active = isSameSim(preset.state);
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            onChangeSimulation(preset.state);
                            setMenuOpen(false);
                          }}
                          className={[
                            'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11.5px] transition cursor-pointer',
                            active
                              ? 'bg-[#005a92] font-bold text-white'
                              : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-gray-800',
                          ].join(' ')}
                        >
                          <span className="truncate">{preset.label}</span>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-extrabold ${
                              active
                                ? 'bg-white/20 text-white'
                                : 'bg-slate-200/80 text-slate-600 dark:bg-gray-700 dark:text-slate-300'
                            }`}
                          >
                            {preset.badge}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {onOpenCompanyLogin && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenCompanyLogin();
                      }}
                      className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-[11px] font-bold text-orange-700 transition hover:bg-orange-100 dark:border-orange-900/60 dark:bg-orange-950/40 dark:text-orange-300 dark:hover:bg-orange-950/70 cursor-pointer"
                    >
                      <i className="bi bi-box-arrow-in-right" />
                      <span>Abrir Tela de Login (Empresas)</span>
                    </button>
                  )}
                </div>
              )}

              {/* Status da conexão GIO (restrito a servidores internos — empresas não acessam o portal GIO) */}
              {!isEmpresa && (
                <div className="space-y-2 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#005a92] dark:text-sky-400">
                      Integração GIO (SEIOP)
                    </span>
                    <button
                      type="button"
                      onClick={onRefreshGioStatus}
                      className="rounded-lg px-2 py-0.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-[#005a92] dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <i className="bi bi-arrow-clockwise mr-1" />
                      Testar
                    </button>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-[11px] dark:border-slate-800 dark:bg-gray-850">
                    <span className="font-semibold">Banco GIO ({gio?.database.database ?? 'db_sgo_homo'})</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        dbConnected
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}
                    >
                      {dbConnected ? 'Online' : 'Stand-by'}
                    </span>
                  </div>

                  {gio?.portal_url ? (
                    <a
                      href={`${gio.portal_url.replace(/\/+$/, '')}/visao-executiva`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-[11px] transition hover:border-sky-200 hover:bg-sky-50/70 dark:border-slate-800 dark:bg-gray-850 dark:hover:border-sky-800 dark:hover:bg-sky-950/40"
                    >
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#005a92] dark:text-sky-300">
                        <span>Portal Base GIO</span>
                        <i className="bi bi-box-arrow-up-right text-[10px]" />
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          apiConnected
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {apiConnected ? 'Online' : 'Stand-by'}
                      </span>
                    </a>
                  ) : (
                    <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-[11px] dark:border-slate-800 dark:bg-gray-850">
                      <span className="font-semibold">Portal Base GIO</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          apiConnected
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {apiConnected ? 'Online' : 'Stand-by'}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Opção Sair (padrão MenuUsuario oficial do GIO — sempre disponível) */}
              {onLogout && (
                <div className="border-t border-gray-100 p-1.5 dark:border-gray-800">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                    role="menuitem"
                  >
                    <i className="bi bi-box-arrow-right text-sm" />
                    <span>Sair</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
