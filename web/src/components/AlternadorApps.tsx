import React, { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowUpRight, Check, ChevronDown } from 'lucide-react';
import type { EcosystemApp } from '@/types';

interface AlternadorAppsProps {
  apps: EcosystemApp[];
}

const PILULA =
  'group inline-flex shrink-0 items-center h-[34px] min-h-[34px] rounded-full border border-white/[0.24] bg-white/10 py-[2px] pl-[4px] pr-[10px] gap-[8px] text-white shadow-[0_2px_8px_rgba(0,0,0,0.08)] backdrop-blur-[12px] select-none transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-px hover:border-white/[0.40] hover:bg-white/[0.18] hover:shadow-[0_4px_14px_rgba(0,0,0,0.16)] active:translate-y-0 cursor-pointer';

/**
 * Alternador oficial do Ecossistema GIO (padrão sgo/web/src/features/ecossistema/AlternadorApps.tsx).
 * Redireciona diretamente para as aplicações reais do Ecossistema GIO.
 */
export const AlternadorApps: React.FC<AlternadorAppsProps> = ({ apps }) => {
  const [menuAberto, setMenuAberto] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuAberto) return;
    const clicouFora = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuAberto(false);
      }
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuAberto(false);
    };
    document.addEventListener('mousedown', clicouFora);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', clicouFora);
      document.removeEventListener('keydown', tecla);
    };
  }, [menuAberto]);

  const atual = apps.find((a) => a.atual) ?? {
    slug: 'empresas',
    sigla: 'GIO EMPRESAS',
    nome: 'GIO Empresas',
    descricao: 'Atendimento online às empresas contratadas',
    icone: '/assets/O-EMPRESAS.svg',
    cor_hex: '#005a92',
    url: '/',
    atual: true,
  };

  const hasOtherApps = apps.some((a) => !a.atual);

  if (!hasOtherApps) {
    return (
      <div
        title="GIO Empresas — Portal de Atendimento"
        className="inline-flex h-[34px] min-h-[34px] shrink-0 select-none items-center gap-[8px] rounded-full border border-white/[0.24] bg-white/10 py-[2px] pl-[4px] pr-[10px] text-white backdrop-blur-[12px]"
      >
        <span className="flex h-[25px] w-[25px] shrink-0 items-center justify-center rounded-full bg-white shadow-[0_1.5px_4px_rgba(0,0,0,0.18)]">
          <img src={atual.icone} alt="" className="block h-[19px] w-[19px] object-contain" />
        </span>
        <span className="hidden whitespace-nowrap text-[13px] font-bold leading-none tracking-[0.01em] text-white sm:inline">
          {atual.nome}
        </span>
      </div>
    );
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setMenuAberto((prev) => !prev)}
        title="Ecossistema GIO — Acessar outras aplicações"
        aria-label="Menu de Aplicações do Ecossistema GIO"
        aria-expanded={menuAberto}
        aria-haspopup="true"
        className={PILULA}
      >
        <span className="flex h-[25px] w-[25px] shrink-0 items-center justify-center rounded-full bg-white shadow-[0_1.5px_4px_rgba(0,0,0,0.18)] transition-transform duration-200 ease-out group-hover:scale-105">
          <img src={atual.icone} alt="" className="block h-[19px] w-[19px] object-contain" />
        </span>
        <span className="hidden whitespace-nowrap text-[13px] font-bold leading-none tracking-[0.01em] text-white sm:inline">
          {atual.nome}
        </span>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={`shrink-0 text-[#dbeafe]/80 transition-transform duration-200 group-hover:text-white ${
            menuAberto ? 'rotate-180 text-white' : ''
          }`}
        />
      </button>

      {menuAberto && (
        <div className="fixed left-3 right-3 top-[64px] z-50 max-h-[calc(100dvh-76px)] overflow-y-auto rounded-xl border border-gray-200 bg-white p-2 shadow-2xl dark:border-gray-700 dark:bg-gray-800 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80 animate-[surgir_0.16s_ease-out_both]">
          <div className="border-b border-gray-200 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-gray-700 dark:text-slate-300">
            Ecossistema GIO
          </div>

          <div className="mt-1 flex flex-col gap-1">
            {apps.map((app) => {
              const estilo = { '--eco-cor': app.cor_hex } as CSSProperties;

              if (app.atual) {
                return (
                  <button
                    key={app.slug}
                    type="button"
                    style={estilo}
                    onClick={() => setMenuAberto(false)}
                    className="flex w-full cursor-default items-center gap-3 rounded-lg bg-[color-mix(in_srgb,var(--eco-cor)_10%,transparent)] p-2.5 text-left shadow-[inset_3px_0_0_var(--eco-cor)] dark:bg-[color-mix(in_srgb,var(--eco-cor)_24%,transparent)]"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--eco-cor)_12%,white)] ring-1 ring-inset ring-[color-mix(in_srgb,var(--eco-cor)_25%,transparent)] dark:bg-white">
                      <img src={app.icone} alt="" className="h-6 w-6 object-contain" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-bold text-[var(--eco-cor)] dark:text-sky-300">
                        {app.nome}
                      </div>
                      <div className="line-clamp-2 text-[11px] leading-snug text-slate-500 dark:text-slate-300">
                        {app.descricao}
                      </div>
                    </div>
                    <Check
                      size={15}
                      strokeWidth={2.5}
                      aria-label="aplicação atual"
                      className="shrink-0 text-[var(--eco-cor)] dark:text-sky-300"
                    />
                  </button>
                );
              }

              return (
                <a
                  key={app.slug}
                  href={app.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={estilo}
                  onClick={() => setMenuAberto(false)}
                  className="group/item flex w-full cursor-pointer items-center gap-3 rounded-lg p-2.5 text-left no-underline transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/60"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--eco-cor)_12%,white)] ring-1 ring-inset ring-[color-mix(in_srgb,var(--eco-cor)_25%,transparent)] dark:bg-white">
                    <img src={app.icone} alt="" className="h-6 w-6 object-contain" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-bold text-gray-900 dark:text-white">
                      {app.nome}
                    </div>
                    <div className="line-clamp-2 text-[11px] leading-snug text-slate-500 dark:text-slate-300">
                      {app.descricao}
                    </div>
                  </div>
                  <ArrowUpRight
                    size={14}
                    aria-hidden="true"
                    className="shrink-0 text-slate-400 transition-transform group-hover/item:translate-x-[1px] group-hover/item:-translate-y-[1px] group-hover/item:text-[var(--eco-cor)] dark:group-hover/item:text-white"
                  />
                </a>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
