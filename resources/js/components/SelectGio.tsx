import React, { useEffect, useRef, useState } from 'react';

export interface SelectOption {
  value: string;
  label: string;
  helper?: string;
}

interface SelectGioProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
}

/**
 * Caixa de seleção estilizada padrão GIO com contraste invertido garantido:
 * - No modo escuro: lista com fundo claro (branco) e letras escuras.
 * - No modo claro: lista com fundo escuro (slate-900) e letras claras (brancas).
 */
export const SelectGio: React.FC<SelectGioProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Selecione uma opção…',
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
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-900 transition focus:border-[#005a92] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-100 dark:focus:border-sky-500 dark:focus:bg-gray-800 dark:focus:text-slate-100 cursor-pointer"
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <i
          className={`bi bi-chevron-down shrink-0 text-[11px] text-slate-600 transition-transform duration-150 dark:text-slate-300 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 z-50 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-1.5 text-white shadow-2xl ring-1 ring-black/20 dark:border-slate-200 dark:bg-white dark:text-slate-900 dark:ring-black/10 animate-[surgir_0.14s_ease-out_both]"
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
                      ? 'bg-[#005a92] font-bold text-white dark:bg-[#eff6ff] dark:text-[#005a92]'
                      : 'font-medium text-white hover:bg-slate-800 dark:text-slate-900 dark:hover:bg-slate-100',
                  ].join(' ')}
                >
                  <div className="min-w-0 flex-1">
                    <span className="block truncate">{opt.label}</span>
                    {opt.helper && (
                      <span
                        className={`mt-0.5 block truncate text-[10.5px] font-normal ${
                          isSelected
                            ? 'text-sky-100 dark:text-[#005a92]/80'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      >
                        {opt.helper}
                      </span>
                    )}
                  </div>
                  {isSelected && (
                    <i className="bi bi-check-lg shrink-0 text-sm text-white dark:text-[#005a92]" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
