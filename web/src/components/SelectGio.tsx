import React, { useEffect, useRef, useState } from 'react';

export interface SelectOption {
  value: string;
  label: string;
  helper?: string;
  icon?: string;
  badge?: number;
}

interface SelectGioProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  prefixIcon?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Caixa de seleção estilizada padrão GIO:
 * Lista de opções com fundo branco e texto escuro de alto contraste no modo claro e no modo escuro.
 */
export const SelectGio: React.FC<SelectGioProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Selecione uma opção…',
  prefixIcon,
  ariaLabel,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const selected = options.find((o) => o.value === value);

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-900 transition focus:border-[#005a92] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-100 dark:focus:border-sky-500 dark:focus:bg-gray-800 dark:focus:text-slate-100 cursor-pointer"
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {(selected?.icon || prefixIcon) && (
            <i
              className={`bi ${selected?.icon || prefixIcon} shrink-0 text-xs text-[#005a92] dark:text-sky-400`}
            />
          )}
          <span className="truncate font-semibold">{selected ? selected.label : placeholder}</span>
          {typeof selected?.badge === 'number' && selected.badge > 0 && (
            <span className="shrink-0 rounded-full bg-[#005a92]/10 px-1.5 py-px text-[10px] font-extrabold tabular-nums text-[#005a92] dark:bg-sky-500/20 dark:text-sky-300">
              {selected.badge}
            </span>
          )}
        </span>
        <i
          className={`bi bi-chevron-down shrink-0 text-[11px] text-slate-600 transition-transform duration-150 dark:text-slate-300 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 z-50 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 text-slate-900 shadow-2xl ring-1 ring-black/10 animate-[surgir_0.14s_ease-out_both]"
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={[
                    'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors cursor-pointer',
                    isSelected
                      ? 'bg-[#eff6ff] font-bold text-[#005a92]'
                      : 'font-medium text-slate-900 hover:bg-slate-100',
                  ].join(' ')}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2">
                    {opt.icon && (
                      <i
                        className={`bi ${opt.icon} mt-0.5 shrink-0 text-xs ${
                          isSelected ? 'text-[#005a92]' : 'text-slate-500'
                        }`}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <span className="block truncate">{opt.label}</span>
                      {opt.helper && (
                        <span
                          className={`mt-0.5 block truncate text-[10.5px] font-normal ${
                            isSelected ? 'text-[#005a92]/80' : 'text-slate-600'
                          }`}
                        >
                          {opt.helper}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {typeof opt.badge === 'number' && opt.badge > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-px text-[10px] font-extrabold tabular-nums ${
                          isSelected
                            ? 'bg-[#005a92] text-white'
                            : 'bg-slate-200/90 text-slate-700'
                        }`}
                      >
                        {opt.badge}
                      </span>
                    )}
                    {isSelected && (
                      <i className="bi bi-check-lg shrink-0 text-sm text-[#005a92]" />
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
