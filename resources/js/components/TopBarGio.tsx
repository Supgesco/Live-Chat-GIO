import React, { useEffect, useRef, useState } from 'react';
import { AlternadorApps } from '@/components/AlternadorApps';
import type { ActiveView, EcosystemApp, GioSummary } from '@/types';

interface TopBarGioProps {
  activeView: ActiveView;
  gio: GioSummary | null;
  ecosystemApps: EcosystemApp[];
  onOpenMobileMenu: () => void;
  onOpenNewCompany: () => void;
  onRefreshGioStatus: () => void;
}

const VIEW_TITLES: Record<ActiveView, string> = {
  chat: 'Atendimento Online · Empresa ⇄ SUBFISCO',
  empresas: 'Empresas Contratadas no GIO',
  obras: 'Obras & Contratos SEIOP',
};

/**
 * Barra superior azul fiel ao padrão GIO / GioConvênios (`.gio-topbar`):
 * - Gradiente institucional #005a92 -> #003d6b com textura sutil do mapa do RJ
 * - Breadcrumb "ECOSSISTEMA GIO · GIO EMPRESAS" + título da tela ativa
 * - AlternadorApps com redirecionamento funcional real para GIO, GioFinanças e GioConvênios
 * - Menu circular de perfil e diagnóstico da conexão PostgreSQL GIO
 */
export const TopBarGio: React.FC<TopBarGioProps> = ({
  activeView,
  gio,
  ecosystemApps,
  onOpenMobileMenu,
  onOpenNewCompany,
  onRefreshGioStatus,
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

  const dbConnected = gio?.database.connected ?? false;
  const apiConnected = gio?.api.connected ?? false;

  return (
    <header className="nao-imprimir gio-topbar relative overflow-visible" role="banner">
      {/* Textura sutil do mapa do Estado do Rio de Janeiro (igual ao Header.tsx do GIO) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-15 mix-blend-overlay">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: 'url("/mapa_rio_header.jpg")' }}
        />
      </div>

      {/* Lado esquerdo: Menu mobile + Brasão RJ + Breadcrumb e Título */}
      <div className="relative z-10 flex min-w-0 items-center gap-3.5">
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
          className="hidden h-9 w-auto object-contain brightness-110 sm:block"
        />

        <div className="hidden h-6 w-px bg-white/20 sm:block" />

        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="gio-topbar-crumb">ECOSSISTEMA GIO · GIO EMPRESAS</span>
          <p className="gio-topbar-heading truncate">{VIEW_TITLES[activeView]}</p>
        </div>
      </div>

      {/* Lado direito: Botão Novo Atendimento + Alternador de Apps + Avatar/Status */}
      <div className="relative z-10 flex shrink-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenNewCompany}
          className="inline-flex h-[34px] items-center gap-1.5 rounded-full bg-orange-500 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-orange-400 active:scale-[0.98] cursor-pointer"
        >
          <i className="bi bi-plus-circle-fill text-xs" />
          <span className="hidden md:inline">Empresa Entrar em Contato</span>
          <span className="md:hidden">Contato</span>
        </button>

        {/* Alternador Oficial do Ecossistema GIO com links reais funcionando */}
        <AlternadorApps apps={ecosystemApps} />

        {/* Avatar circular + Status Banco/API GIO */}
        <div className="relative" ref={ref}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="gio-topbar-avatar-btn relative"
            aria-expanded={menuOpen}
            aria-label="Status do sistema e perfil"
            title="Atendente SUBFISCO · Integração GIO"
          >
            <i className="bi bi-shield-check text-sm" />
            <span
              className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#003d6b] ${
                dbConnected ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
          </button>

          {menuOpen && (
            <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-gray-200 bg-white text-slate-800 shadow-2xl dark:border-gray-700 dark:bg-gray-900 dark:text-slate-100 animate-[surgir_0.16s_ease-out_both]">
              <div className="border-b border-gray-100 px-4 py-3 dark:border-gray-800">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Atendente SUBFISCO
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Subsecretaria de Fiscalização · SEIOP
                </p>
              </div>

              <div className="space-y-2.5 p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#005a92] dark:text-sky-400">
                    Conexão Banco & Portal GIO
                  </span>
                  <button
                    type="button"
                    onClick={onRefreshGioStatus}
                    className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-[#005a92] dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <i className="bi bi-arrow-clockwise mr-1" />
                    Atualizar
                  </button>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-gray-850">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">PostgreSQL GIO</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        dbConnected
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}
                    >
                      {dbConnected ? 'Conectado' : 'Stand-by'}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                    {gio?.database.host ?? '10.11.130.195'} · {gio?.database.database ?? 'db_sgo_homo'}
                  </p>
                  {gio?.stats.live && (
                    <p className="mt-1 text-[10.5px] font-semibold text-[#005a92] dark:text-sky-300">
                      {gio.stats.total_empresas} empresas · {gio.stats.total_projetos.toLocaleString('pt-BR')} obras
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-gray-850">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Portal & API GIO</span>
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
                  <p className="mt-1 truncate font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                    {gio?.portal_url ?? 'https://subtsi.obras.rj.gov.br'}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
