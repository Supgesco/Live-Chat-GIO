import React from 'react';
import { BotaoTema } from '@/components/BotaoTema';
import type { ActiveView, FilterSectorKey, GioStats, SectorCounts } from '@/types';

interface SidebarGioProps {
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
}

const SECTOR_ITEMS: Array<{
  key: FilterSectorKey;
  label: string;
  icon: string;
}> = [
  { key: 'todos', label: 'Todos os Setores', icon: 'bi-inboxes-fill' },
  { key: 'subfisco', label: 'SUBFISCO (Entrada)', icon: 'bi-shield-check' },
  { key: 'financas', label: 'Finanças (SUBFIN)', icon: 'bi-cash-stack' },
  { key: 'projetos', label: 'Projetos (SUBPROJ)', icon: 'bi-rulers' },
  { key: 'juridico', label: 'Jurídico (ASJUR)', icon: 'bi-file-earmark-text-fill' },
  { key: 'protocolo', label: 'Protocolo', icon: 'bi-clipboard-check-fill' },
];

/**
 * Moldura lateral fiel ao padrão GIO / GioConvênios:
 * - Logo GIO + marca "EMP" com barra laranja (#f59e0b)
 * - Itens ativos e hover com destaque laranja oficial GIO (bg-orange-500/80 text-white)
 * - BotaoTema com View Transitions API
 */
export const SidebarGio: React.FC<SidebarGioProps> = ({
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
}) => {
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
          'nao-imprimir z-[60] flex h-screen shrink-0 flex-col border-r transition-all duration-200',
          'lg:sticky lg:top-0 lg:translate-x-0',
          collapsed ? 'lg:w-16' : 'lg:w-64',
          'fixed inset-y-0 left-0 w-64',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          'border-gray-200 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200',
        ].join(' ')}
      >
        {/* Cabeçalho da Sidebar: Logo GIO + EMPRESAS (mesmo estilo do CONV do GioConvênios) */}
        <div className="flex h-20 items-center justify-between px-3">
          {!collapsed && (
            <button
              type="button"
              onClick={() => onSelectView('chat')}
              className="flex min-w-0 flex-1 items-end gap-1.5 px-2 text-left cursor-pointer"
            >
              <img
                src="/assets/LogoGio.png"
                alt="GIO Empresas"
                className="block h-10 w-auto object-contain dark:hidden"
              />
              <img
                src="/assets/LogoGioBranca.png"
                alt="GIO Empresas"
                className="hidden h-10 w-auto object-contain dark:block"
              />
              <span
                aria-hidden="true"
                className="relative select-none text-[1.15rem] font-extrabold leading-none tracking-[0.01em] text-[#0b3d91] dark:text-white"
              >
                EMP
                <span className="absolute -left-0.5 top-[58%] h-[3px] w-[0.75rem] bg-[#f59e0b] dark:bg-white" />
              </span>
            </button>
          )}

          {/* Desktop: recolher / expandir */}
          {collapsed ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expandir menu"
              aria-label="Expandir menu"
              className="mx-auto hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg lg:flex cursor-pointer"
            >
              <img
                src={darkMode ? '/assets/O-GIOBranca.png' : '/assets/O-GIO.png'}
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

          {/* Mobile: fechar */}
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

        {/* Navegação principal */}
        <nav aria-label="Menu GIO Empresas" className="flex-1 space-y-5 overflow-y-auto p-3">
          {/* Seção 1: Telas do GIO Empresas */}
          <div>
            {!collapsed && (
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                GIO Empresas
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
                  title={collapsed ? 'Atendimento Online' : undefined}
                  className={navBtnClass(activeView === 'chat')}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                      <i className="bi bi-chat-dots-fill text-base" />
                    </span>
                    <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>
                      Atendimento Online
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

              <li>
                <button
                  type="button"
                  onClick={() => {
                    onSelectView('obras');
                    onCloseMobile();
                  }}
                  title={collapsed ? 'Obras e Contratos' : undefined}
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
            </ul>
          </div>

          {/* Seção 2: Filas de Triagem por Setor SEIOP */}
          <div>
            {!collapsed && (
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                Filas por Setor
              </p>
            )}
            <ul className="space-y-1">
              {SECTOR_ITEMS.map((item) => {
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
                        'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer',
                        isActive
                          ? 'bg-[#005a92] text-white dark:bg-[#075f9a]'
                          : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-white',
                        collapsed ? 'lg:justify-center lg:px-0' : 'justify-between',
                      ].join(' ')}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                          <i className={`bi ${item.icon} text-sm`} />
                        </span>
                        <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>
                          {item.label}
                        </span>
                      </div>
                      {!collapsed && count > 0 && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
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
        </nav>

        {/* Área inferior: BotaoTema (View Transitions GIO) + Atendente SUBFISCO */}
        <div className="space-y-1.5 border-t border-gray-200 p-3 dark:border-gray-700">
          <BotaoTema expandida={!collapsed} modoEscuro={darkMode} onTrocar={onSetDarkMode} />

          {!collapsed && (
            <div className="flex items-center gap-2.5 rounded-lg border border-gray-200/80 bg-gray-50 px-3 py-2 dark:border-gray-700 dark:bg-gray-800/70">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#005a92]/10 text-[#005a92] dark:bg-sky-500/20 dark:text-sky-300">
                <i className="bi bi-shield-check text-xs" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold leading-tight text-gray-800 dark:text-gray-100">
                  Atendente SUBFISCO
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  SEIOP · Fiscalização
                </p>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
