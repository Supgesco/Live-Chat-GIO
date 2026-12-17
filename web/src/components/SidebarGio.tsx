import React from 'react';
import { BotaoTema } from '@/components/BotaoTema';
import { SeasonalLogoBadge } from '@/components/SeasonalSvgs';
import type { SeasonalThemeConfig } from '@/constants/seasonalThemes';
import type {
  ActiveView,
  FilterSectorKey,
  GioAccessContext,
  GioStats,
  SectorCounts,
} from '@/types';

interface SidebarGioProps {
  access: GioAccessContext | null;
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  activeSector: FilterSectorKey;
  onSelectSector: (sector: FilterSectorKey) => void;
  counts: SectorCounts;
  gioStats: GioStats | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  darkMode: boolean;
  onSetDarkMode: (dark: boolean) => void;
  activeSeasonalTheme?: SeasonalThemeConfig | null;
  onLogout?: () => void;
}

const SECTOR_ITEMS: Array<{
  key: FilterSectorKey;
  label: string;
  icon: string;
}> = [
  { key: 'todos', label: 'Todos os Setores', icon: 'bi-inboxes-fill' },
  { key: 'financas', label: 'Finanças (SUBFIN)', icon: 'bi-cash-stack' },
  { key: 'juridico', label: 'Jurídico (ASJUR)', icon: 'bi-file-earmark-text-fill' },
  { key: 'projetos', label: 'Projetos (SUBPROJ)', icon: 'bi-rulers' },
  { key: 'protocolo', label: 'Protocolo', icon: 'bi-clipboard-check-fill' },
  { key: 'subfisco', label: 'SUBFISCO (Entrada)', icon: 'bi-shield-check' },
];

/**
 * Sidebar fiel ao padrão GIO / GioConvênios com adaptação estrita ao perfil de acesso:
 * - Empresa: vê apenas "Meus Atendimentos" e "Minhas Obras" (zero filas de setores ou outras empresas).
 * - Setor (SUBFIN/SUBPROJ/ASJUR/Protocolo): vê apenas a fila do próprio setor + Obras.
 * - SUBFISCO / Admin: visão completa de triagem, diretório de empresas e filas.
 */
export const SidebarGio: React.FC<SidebarGioProps> = ({
  access,
  activeView,
  onSelectView,
  activeSector,
  onSelectSector,
  counts,
  gioStats,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  darkMode,
  onSetDarkMode,
  activeSeasonalTheme = null,
  onLogout,
}) => {
  const isEmpresa = access?.profile === 'empresa';
  const isAdmin = access?.is_admin ?? false;
  const canViewDirectory = access?.permissions.can_view_companies_directory ?? false;
  const canViewProjects = access?.permissions.can_view_all_projects ?? false;
  const canViewSectorQueue = access?.permissions.can_view_sector_queue ?? false;
  const canViewAllConversations = access?.permissions.can_view_all_conversations ?? false;

  const visibleSectorItems = SECTOR_ITEMS.filter((item) => {
    if (!canViewSectorQueue) return false;
    if (canViewAllConversations) return true;
    if (item.key === 'todos') return false;
    return access?.allowed_sectors.includes(item.key) ?? false;
  });

  const navBtnClass = (isActive: boolean) =>
    [
      'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer',
      'focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400',
      isActive
        ? 'bg-orange-500/80 text-white shadow-xs'
        : 'text-gray-600 hover:bg-orange-500/80 hover:text-white dark:text-gray-300 dark:hover:bg-orange-500/80 dark:hover:text-white',
      collapsed ? 'lg:justify-center lg:px-0' : 'justify-between',
    ].join(' ');

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Fechar menu"
          onClick={onCloseMobile}
          className="nao-imprimir fixed inset-0 z-50 bg-black/25 lg:hidden"
        />
      )}

      <aside
        className={[
          'nao-imprimir z-[60] flex h-dvh shrink-0 flex-col border-r transition-all duration-200',
          'lg:sticky lg:top-0 lg:translate-x-0',
          collapsed ? 'lg:w-16' : 'lg:w-64',
          'fixed inset-y-0 left-0 w-64 max-w-[85vw]',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          'border-gray-200 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200',
        ].join(' ')}
      >
        {/* Cabeçalho da Sidebar: padrão exato GIO / GIO FIN / GIO CONV (h-25 = 100px) */}
        <div className="flex h-25 items-center justify-between px-3">
          {!collapsed && (
            <button
              type="button"
              onClick={() => {
                onSelectView('chat');
                onCloseMobile();
              }}
              className="flex min-w-0 flex-1 items-end gap-1 px-2 text-left cursor-pointer"
            >
              <div className="relative inline-flex shrink-0">
                <img
                  src="/assets/LogoGioEmpresas.svg?v=3"
                  alt="GIO Empresas"
                  className="block h-10 w-auto object-contain dark:hidden"
                />
                <img
                  src="/assets/LogoGioEmpresasBranca.svg?v=3"
                  alt="GIO Empresas"
                  className="hidden h-10 w-auto object-contain dark:block"
                />
                {activeSeasonalTheme && (
                  <span className="pointer-events-none absolute -top-2.5 right-0.5 z-10">
                    <SeasonalLogoBadge themeId={activeSeasonalTheme.id} size={23} />
                  </span>
                )}
              </div>
              {/* "EMP" no padrão exato de fonte, tamanho e alinhamento do GIO CONV / GIO FIN */}
              <span
                aria-hidden="true"
                className="relative select-none text-[1.55rem] font-extrabold leading-none tracking-[0.02em] text-[#0b3d91] dark:text-white"
              >
                EMP
                <span className="absolute left-0 top-[47%] h-[3.2px] w-[0.74rem] bg-[#f59e0b] dark:bg-white" />
              </span>
            </button>
          )}

          {collapsed ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expandir menu"
              aria-label="Expandir menu"
              className="mx-auto hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg lg:flex cursor-pointer"
            >
              <img
                src={darkMode ? '/assets/O-EMPRESAS-branca.svg' : '/assets/O-EMPRESAS.svg'}
                alt="GIO Empresas"
                className="h-8 w-8 object-contain"
              />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Recolher menu"
              aria-label="Recolher menu"
              className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white lg:flex cursor-pointer"
            >
              <i className="bi bi-list text-lg" />
            </button>
          )}

          <button
            type="button"
            onClick={onCloseMobile}
            title="Fechar menu"
            aria-label="Fechar menu"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white lg:hidden cursor-pointer"
          >
            <i className="bi bi-x-lg" />
          </button>
        </div>

        {/* Navegação principal filtrada pelo perfil de acesso */}
        <nav aria-label="Menu GIO Empresas" className="flex-1 space-y-5 overflow-y-auto p-3">
          <div>
            {!collapsed && (
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                {isEmpresa ? 'Portal da Empresa' : 'GIO Empresas'}
              </p>
            )}
            <ul className="space-y-1">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onSelectView('chat');
                    onCloseMobile();
                  }}
                  title={collapsed ? (isEmpresa ? 'Meus Atendimentos' : 'Atendimento Online') : undefined}
                  className={navBtnClass(activeView === 'chat')}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                      <i className="bi bi-chat-dots-fill text-base" />
                    </span>
                    <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>
                      {isEmpresa ? 'Meus Atendimentos' : 'Atendimento Online'}
                    </span>
                  </div>
                  {!collapsed && counts.todos > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                        activeView === 'chat'
                          ? 'bg-white/25 text-white'
                          : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200'
                      }`}
                    >
                      {counts.todos}
                    </span>
                  )}
                </button>
              </li>

              {/* Aba de visualização de Chats Concluídos (filtrada pelo perfil de acesso do GIO) */}
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onSelectView('concluidos');
                    onCloseMobile();
                  }}
                  title={collapsed ? 'Chats Concluídos' : undefined}
                  className={navBtnClass(activeView === 'concluidos')}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                      <i className="bi bi-check-circle-fill text-base" />
                    </span>
                    <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>
                      Chats Concluídos
                    </span>
                  </div>
                  {!collapsed && counts.concluidos > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                        activeView === 'concluidos'
                          ? 'bg-white/25 text-white'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}
                    >
                      {counts.concluidos}
                    </span>
                  )}
                </button>
              </li>

              {/* Diretório de Empresas: exclusivo para SUBFISCO e Admin */}
              {canViewDirectory && (
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectView('empresas');
                      onCloseMobile();
                    }}
                    title={collapsed ? 'Empresas do GIO' : undefined}
                    className={navBtnClass(activeView === 'empresas')}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                        <i className="bi bi-buildings-fill text-base" />
                      </span>
                      <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>
                        Empresas do GIO
                      </span>
                    </div>
                    {!collapsed && gioStats && gioStats.total_empresas > 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                          activeView === 'empresas'
                            ? 'bg-white/25 text-white'
                            : 'bg-sky-100 text-[#005a92] dark:bg-sky-950 dark:text-sky-300'
                        }`}
                      >
                        {gioStats.total_empresas}
                      </span>
                    )}
                  </button>
                </li>
              )}

              {/* Obras & Contratos: exclusivo para perfis internos (bloqueado para empresas cadastradas) */}
              {canViewProjects && (
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectView('obras');
                      onCloseMobile();
                    }}
                    title={collapsed ? 'Obras & Contratos' : undefined}
                    className={navBtnClass(activeView === 'obras')}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                        <i className="bi bi-cone-striped text-base" />
                      </span>
                      <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>
                        Obras & Contratos
                      </span>
                    </div>
                    {!collapsed && gioStats && gioStats.total_projetos > 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                          activeView === 'obras'
                            ? 'bg-white/25 text-white'
                            : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200'
                        }`}
                      >
                        {gioStats.total_projetos.toLocaleString('pt-BR')}
                      </span>
                    )}
                  </button>
                </li>
              )}
            </ul>
          </div>

          {/* Filas por Setor: visível apenas para servidores (SUBFISCO, Admin ou Setores autorizados) */}
          {visibleSectorItems.length > 0 && (
            <div>
              {!collapsed && (
                <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                  Filas por Setor
                </p>
              )}
              <ul className="space-y-1">
                {visibleSectorItems.map((item) => {
                  const isActive = activeView === 'chat' && activeSector === item.key;
                  const count = counts[item.key] ?? 0;
                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSector(item.key);
                          onSelectView('chat');
                          onCloseMobile();
                        }}
                        title={collapsed ? `${item.label} (${count})` : undefined}
                        className={[
                          'group relative flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-all duration-200 ease-out cursor-pointer',
                          isActive
                            ? 'bg-[#005a92] text-white shadow-xs translate-x-0.5 dark:bg-[#075f9a]'
                            : 'text-gray-600 hover:translate-x-0.5 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-white',
                          collapsed ? 'lg:justify-center lg:px-0 lg:translate-x-0 lg:hover:translate-x-0' : 'justify-between',
                        ].join(' ')}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center transition-transform duration-200 group-hover:scale-105">
                            <i className={`bi ${item.icon} text-sm`} />
                          </span>
                          <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>
                            {item.label}
                          </span>
                        </div>
                        {!collapsed && count > 0 && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums transition-colors duration-200 ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                            }`}
                          >
                            {count}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Aviso de privacidade para perfil Empresa */}
          {isEmpresa && !collapsed && (
            <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 p-3 text-[11px] leading-relaxed text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200">
              <div className="mb-1 flex items-center gap-1.5 font-bold">
                <i className="bi bi-lock-fill text-[#005a92] dark:text-sky-400" />
                <span>Acesso Restrito à Empresa</span>
              </div>
              Sua empresa entra em contato diretamente com a <strong>SUBFISCO</strong>, acompanha
              encaminhamentos entre setores e visualiza exclusivamente os próprios chats abertos.
            </div>
          )}
        </nav>

        {/* Rodapé da Sidebar: Tema + Perfil Autenticado + Sair (padrão oficial GIO) */}
        <div className="space-y-2 border-t border-gray-200 p-3 dark:border-gray-700">
          <BotaoTema expandida={!collapsed} modoEscuro={darkMode} onTrocar={onSetDarkMode} />

          {!collapsed && (
            <div className="flex items-center gap-2.5 rounded-xl border border-gray-200/80 bg-gray-50 px-3 py-2 dark:border-gray-700 dark:bg-gray-800/70">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  isAdmin
                    ? 'bg-orange-500/15 text-orange-600 dark:bg-orange-500/20 dark:text-orange-300'
                    : 'bg-[#005a92]/10 text-[#005a92] dark:bg-sky-500/20 dark:text-sky-300'
                }`}
              >
                <i
                  className={`bi ${
                    isEmpresa
                      ? 'bi-buildings-fill'
                      : isAdmin
                        ? 'bi-shield-fill-check'
                        : 'bi-shield-check'
                  } text-xs`}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold leading-tight text-gray-800 dark:text-gray-100">
                  {access?.actor_display_name || 'Administrador GIO'}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  <span className="truncate">
                    {isAdmin ? 'Admin · Acesso Total' : access?.role_label || 'SEIOP'}
                  </span>
                </p>
              </div>
            </div>
          )}

          {onLogout && (
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onLogout();
              }}
              title={collapsed ? 'Sair' : undefined}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer ${
                collapsed ? 'lg:justify-center lg:px-0' : ''
              }`}
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                <i className="bi bi-box-arrow-right text-base" />
              </span>
              <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>Sair</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
};
