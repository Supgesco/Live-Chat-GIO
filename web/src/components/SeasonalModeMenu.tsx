import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  detectCalendarSeasonalTheme,
  SEASONAL_THEME_LIST,
  SEASONAL_THEMES,
  type SeasonalMode,
  type SeasonalThemeConfig,
} from '@/constants/seasonalThemes';

interface SeasonalModeMenuProps {
  mode: SeasonalMode;
  activeTheme: SeasonalThemeConfig | null;
  onChangeMode: (next: SeasonalMode) => void;
  variant?: 'topbar' | 'login';
  canPreviewThemes?: boolean;
}

export const SeasonalModeMenu: React.FC<SeasonalModeMenuProps> = ({
  mode,
  activeTheme,
  onChangeMode,
  variant = 'topbar',
  canPreviewThemes = false,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const calendarTheme = useMemo(() => {
    const id = detectCalendarSeasonalTheme();
    return id ? SEASONAL_THEMES[id] : null;
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const heightClass = variant === 'login' ? 'h-9' : 'h-[34px]';
  const buttonTooltip = activeTheme
    ? `Decoração sazonal: ${activeTheme.greeting}${mode === 'auto' ? ' (Calendário)' : ''}`
    : mode === 'off'
      ? 'Decoração sazonal desativada'
      : 'Decoração sazonal automática (Calendário)';

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Modo de decoração sazonal"
        title={buttonTooltip}
        className={[
          'inline-flex items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition backdrop-blur-sm cursor-pointer',
          heightClass,
          activeTheme
            ? `${activeTheme.badgeClass} hover:brightness-110`
            : 'border-white/20 bg-white/10 text-white/90 hover:bg-white/20',
        ].join(' ')}
      >
        <i
          className={`bi ${activeTheme ? activeTheme.icon : 'bi-calendar-heart'} text-xs leading-none`}
          aria-hidden="true"
        />
        <span className={variant === 'login' ? 'hidden sm:inline' : 'hidden xl:inline'}>
          {activeTheme ? activeTheme.name : mode === 'off' ? 'Sem tema' : 'Calendário'}
        </span>
        <i
          className={`bi bi-chevron-down text-[9px] opacity-80 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          className="fixed left-3 right-3 top-[64px] z-50 max-h-[calc(100dvh-76px)] overflow-y-auto rounded-2xl border border-gray-200 bg-white text-slate-800 shadow-2xl dark:border-gray-700 dark:bg-gray-900 dark:text-slate-100 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[290px] sm:max-h-[calc(100dvh-90px)] animate-[surgir_0.16s_ease-out_both]"
        >
          <div className="border-b border-gray-100 px-3.5 py-2.5 dark:border-gray-800">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Decoração Sazonal
              </p>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-gray-800 dark:text-slate-300">
                {activeTheme ? activeTheme.name : 'Padrão'}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {activeTheme
                ? activeTheme.greeting
                : 'Acompanha automaticamente as datas festivas do calendário.'}
            </p>
          </div>

          <div className="space-y-1 p-2">
            <button
              type="button"
              role="menuitemradio"
              aria-checked={mode === 'auto'}
              onClick={() => {
                onChangeMode('auto');
                setOpen(false);
              }}
              className={[
                'flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition cursor-pointer',
                mode === 'auto'
                  ? 'bg-sky-50 text-[#005a92] dark:bg-sky-950/60 dark:text-sky-300'
                  : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-gray-800/80',
              ].join(' ')}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-[#005a92] dark:bg-sky-900/50 dark:text-sky-300">
                  <i className="bi bi-calendar-check text-xs" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold">Automático (Calendário)</p>
                  <p className="truncate text-[10.5px] text-slate-500 dark:text-slate-400">
                    {calendarTheme
                      ? `Ativo hoje: ${calendarTheme.name}`
                      : 'Nenhum feriado ativo hoje'}
                  </p>
                </div>
              </div>
              {mode === 'auto' && <i className="bi bi-check-lg shrink-0 text-sm" />}
            </button>

            <button
              type="button"
              role="menuitemradio"
              aria-checked={mode === 'off'}
              onClick={() => {
                onChangeMode('off');
                setOpen(false);
              }}
              className={[
                'flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition cursor-pointer',
                mode === 'off'
                  ? 'bg-slate-100 text-slate-900 dark:bg-gray-800 dark:text-white'
                  : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-gray-800/80',
              ].join(' ')}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-gray-800 dark:text-slate-400">
                  <i className="bi bi-slash-circle text-xs" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold">Desativado</p>
                  <p className="truncate text-[10.5px] text-slate-500 dark:text-slate-400">
                    Manter apenas o visual padrão GIO
                  </p>
                </div>
              </div>
              {mode === 'off' && <i className="bi bi-check-lg shrink-0 text-sm" />}
            </button>
          </div>

          {canPreviewThemes && (
            <>
              <div className="border-t border-gray-100 px-3.5 pb-1 pt-2 dark:border-gray-800">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Pré-visualizar feriados
                </p>
              </div>

              <div className="space-y-0.5 p-2 pt-1">
                {SEASONAL_THEME_LIST.map((theme) => {
                  const selected = mode === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onClick={() => {
                        onChangeMode(theme.id);
                        setOpen(false);
                      }}
                      className={[
                        'flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left transition cursor-pointer',
                        selected
                          ? 'bg-sky-50 text-[#005a92] dark:bg-sky-950/60 dark:text-sky-300'
                          : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-gray-800/80',
                      ].join(' ')}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white shadow-2xs"
                          style={{ backgroundImage: theme.accentGradient }}
                        >
                          <i className={`bi ${theme.icon} text-xs drop-shadow-xs`} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold">{theme.name}</p>
                          <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                            {theme.periodLabel}
                          </p>
                        </div>
                      </div>
                      {selected && <i className="bi bi-check-lg shrink-0 text-sm" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
