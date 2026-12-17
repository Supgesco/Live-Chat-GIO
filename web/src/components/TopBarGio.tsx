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

      {/* Enfeites de Natal no topo da barra (pattern sem distorção/recorte, atrás das letras z-[5] < z-10) */}
      {activeSeasonalTheme?.id === 'natal' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[5] overflow-hidden select-none"
        >
          <svg className="h-full w-full opacity-85" aria-hidden="true">
            <defs>
              <pattern id="gio-natal-top" width="240" height="58" patternUnits="userSpaceOnUse">
                {/* Festão verde de pinheiro ondulado */}
                <path
                  d="M0 5 Q 60 15, 120 5 T 240 5"
                  fill="none"
                  stroke="#15803d"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeOpacity="0.88"
                />
                <path
                  d="M0 5 Q 60 15, 120 5 T 240 5"
                  fill="none"
                  stroke="#22c55e"
                  strokeWidth="2.8"
                  strokeDasharray="7 5"
                  strokeLinecap="round"
                  strokeOpacity="0.82"
                />

                {/* Luzinhas pisca-pisca */}
                <circle cx="30" cy="9" r="4" fill="#facc15" fillOpacity="0.28" />
                <circle cx="30" cy="9" r="2.2" fill="#facc15" />
                <circle cx="90" cy="9" r="4" fill="#ef4444" fillOpacity="0.28" />
                <circle cx="90" cy="9" r="2.2" fill="#ef4444" />
                <circle cx="150" cy="6" r="4" fill="#38bdf8" fillOpacity="0.28" />
                <circle cx="150" cy="6" r="2.2" fill="#38bdf8" />
                <circle cx="210" cy="6" r="4" fill="#4ade80" fillOpacity="0.28" />
                <circle cx="210" cy="6" r="2.2" fill="#4ade80" />

                {/* Bola vermelha pendurada (completa, base em y=41 < 58) */}
                <line x1="56" y1="10" x2="56" y2="22" stroke="#fde047" strokeWidth="1.2" />
                <rect x="53.5" y="21" width="5" height="3.2" rx="1" fill="#fde047" />
                <circle cx="56" cy="32" r="8.5" fill="#dc2626" />
                <path d="M48.5 32 Q 56 36, 63.5 32" fill="none" stroke="#fde047" strokeWidth="1.5" />
                <circle cx="53" cy="29" r="1.9" fill="#ffffff" fillOpacity="0.4" />

                {/* Bola dourada pendurada (completa, base em y=36 < 58) */}
                <line x1="136" y1="6" x2="136" y2="17" stroke="#fde047" strokeWidth="1.2" />
                <rect x="133.5" y="16" width="5" height="3.2" rx="1" fill="#fde047" />
                <circle cx="136" cy="27" r="8" fill="#eab308" />
                <path d="M129 27 Q 136 31, 143 27" fill="none" stroke="#ffffff" strokeWidth="1.4" />
                <circle cx="133" cy="24" r="1.8" fill="#ffffff" fillOpacity="0.42" />

                {/* Bola verde pendurada (completa, base em y=42 < 58) */}
                <line x1="204" y1="6" x2="204" y2="23" stroke="#fde047" strokeWidth="1.2" />
                <rect x="201.5" y="22" width="5" height="3.2" rx="1" fill="#fde047" />
                <circle cx="204" cy="33" r="8.5" fill="#16a34a" />
                <path d="M196.5 33 Q 204 37, 211.5 33" fill="none" stroke="#fde047" strokeWidth="1.5" />
                <circle cx="201" cy="30" r="1.9" fill="#ffffff" fillOpacity="0.4" />
              </pattern>
            </defs>
            <rect width="100%" height="58" fill="url(#gio-natal-top)" />
          </svg>
        </div>
      )}

      {/* Ovos de Páscoa no topo da barra (pattern sem distorção/recorte, atrás das letras z-[5] < z-10) */}
      {activeSeasonalTheme?.id === 'pascoa' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[5] overflow-hidden select-none"
        >
          <svg className="h-full w-full opacity-85" aria-hidden="true">
            <defs>
              <pattern id="gio-pascoa-top" width="240" height="58" patternUnits="userSpaceOnUse">
                {/* Cordão pastel ondulado */}
                <path
                  d="M0 5 Q 60 13, 120 5 T 240 5"
                  fill="none"
                  stroke="#d8b4fe"
                  strokeWidth="2.2"
                  strokeDasharray="6 5"
                  strokeOpacity="0.88"
                />

                {/* Ovo 1 — Lilás (base em y=42 < 58) */}
                <line x1="40" y1="8" x2="40" y2="20" stroke="#f5d0fe" strokeWidth="1.3" />
                <ellipse cx="40" cy="31" rx="8" ry="10.5" fill="#c4b5fd" />
                <path d="M33 31 L36.5 28 L40 31 L43.5 28 L47 31" fill="none" stroke="#fde047" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="40" cy="25.5" r="1.3" fill="#ffffff" />
                <circle cx="37" cy="35.5" r="1.2" fill="#ffffff" />
                <circle cx="43" cy="35.5" r="1.2" fill="#ffffff" />

                {/* Ovo 2 — Rosa (base em y=37 < 58) */}
                <line x1="100" y1="8" x2="100" y2="16" stroke="#f5d0fe" strokeWidth="1.3" />
                <ellipse cx="100" cy="26.5" rx="7.8" ry="10" fill="#f9a8d4" />
                <path d="M93.5 26.5 L96.8 23.8 L100 26.5 L103.2 23.8 L106.5 26.5" fill="none" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="100" cy="21" r="1.3" fill="#fde047" />
                <circle cx="97" cy="31" r="1.2" fill="#fde047" />
                <circle cx="103" cy="31" r="1.2" fill="#fde047" />

                {/* Ovo 3 — Menta (base em y=43 < 58) */}
                <line x1="160" y1="6" x2="160" y2="21" stroke="#f5d0fe" strokeWidth="1.3" />
                <ellipse cx="160" cy="32" rx="8" ry="10.5" fill="#6ee7b7" />
                <path d="M153 32 L156.5 29 L160 32 L163.5 29 L167 32" fill="none" stroke="#a78bfa" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="160" cy="26.5" r="1.3" fill="#ffffff" />
                <circle cx="157" cy="36.5" r="1.2" fill="#ffffff" />
                <circle cx="163" cy="36.5" r="1.2" fill="#ffffff" />

                {/* Ovo 4 — Amarelo-creme (base em y=38 < 58) */}
                <line x1="215" y1="6" x2="215" y2="17" stroke="#f5d0fe" strokeWidth="1.3" />
                <ellipse cx="215" cy="27.5" rx="7.8" ry="10" fill="#fde68a" />
                <path d="M208.5 27.5 L211.8 24.8 L215 27.5 L218.2 24.8 L221.5 27.5" fill="none" stroke="#f472b6" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="215" cy="22" r="1.3" fill="#a855f7" />
                <circle cx="212" cy="32" r="1.2" fill="#a855f7" />
                <circle cx="218" cy="32" r="1.2" fill="#a855f7" />
              </pattern>
            </defs>
            <rect width="100%" height="58" fill="url(#gio-pascoa-top)" />
          </svg>
        </div>
      )}

      {/* Cordão dourado com estrelas penduradas e leves fogos de artifício de Ano Novo no topo (z-[5] < z-10) */}
      {activeSeasonalTheme?.id === 'ano_novo' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[5] overflow-hidden select-none"
        >
          <svg className="h-full w-full opacity-88" aria-hidden="true">
            <defs>
              <linearGradient id="gio-ny-gold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="45%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#b45309" />
              </linearGradient>

              <pattern id="gio-anonovo-top" width="300" height="58" patternUnits="userSpaceOnUse">
                {/* Corda / cordão dourado ondulado no topo (mesmo padrão dos outros temas) */}
                <path
                  d="M0 5 Q 75 14, 150 5 T 300 5"
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeOpacity="0.92"
                />
                <path
                  d="M0 5 Q 75 14, 150 5 T 300 5"
                  fill="none"
                  stroke="#fef9c3"
                  strokeWidth="1"
                  strokeDasharray="5 5"
                  strokeLinecap="round"
                  strokeOpacity="0.85"
                />

                {/* Leve fogo de artifício dourado (x=42, y=30, raio 15 => 15..45 < 58) */}
                <g transform="translate(42, 30)" opacity="0.78">
                  {Array.from({ length: 10 }).map((_, i) => {
                    const ang = (i * 36 * Math.PI) / 180;
                    const r1 = 3.2;
                    const r2 = i % 2 === 0 ? 14 : 9.5;
                    return (
                      <g key={`ny-top-fw1-${i}`}>
                        <line
                          x1={Math.cos(ang) * r1}
                          y1={Math.sin(ang) * r1}
                          x2={Math.cos(ang) * r2}
                          y2={Math.sin(ang) * r2}
                          stroke="#fbbf24"
                          strokeWidth="1.2"
                          strokeLinecap="round"
                        />
                        <circle cx={Math.cos(ang) * r2} cy={Math.sin(ang) * r2} r="1.1" fill="#fef9c3" />
                      </g>
                    );
                  })}
                  <circle cx="0" cy="0" r="2" fill="#fef08a" />
                </g>

                {/* Estrela dourada facetada média com lacinho pendurada na corda (x=108) */}
                <line x1="108" y1="8" x2="108" y2="18" stroke="#fef08a" strokeWidth="1.5" />
                <polygon points="108,18 103,15 103,21" fill="url(#gio-ny-gold)" />
                <polygon points="108,18 113,15 113,21" fill="url(#gio-ny-gold)" />
                <polygon
                  points="108,19 111.2,26 119,26 112.8,30.5 115.2,38 108,33.5 100.8,38 103.2,30.5 97,26 104.8,26"
                  fill="url(#gio-ny-gold)"
                  stroke="#fef9c3"
                  strokeWidth="0.6"
                />

                {/* Estrela dourada menor pendurada mais alta na corda (x=156) */}
                <line x1="156" y1="5.5" x2="156" y2="14" stroke="#fde68a" strokeWidth="1.4" />
                <polygon points="156,14 152,11.8 152,16.2" fill="url(#gio-ny-gold)" />
                <polygon points="156,14 160,11.8 160,16.2" fill="url(#gio-ny-gold)" />
                <polygon
                  points="156,15 158.4,20.2 164.2,20.2 159.6,23.5 161.4,29 156,25.6 150.6,29 152.4,23.5 147.8,20.2 153.6,20.2"
                  fill="url(#gio-ny-gold)"
                  stroke="#fef9c3"
                  strokeWidth="0.5"
                />

                {/* Estrela dourada grande com lacinho pendurada na corda (x=204) */}
                <line x1="204" y1="8" x2="204" y2="21" stroke="#fef08a" strokeWidth="1.6" />
                <polygon points="204,21 198,17.5 198,24.5" fill="url(#gio-ny-gold)" />
                <polygon points="204,21 210,17.5 210,24.5" fill="url(#gio-ny-gold)" />
                <polygon
                  points="204,22 208,30.5 217.5,30.5 210,36 213,45 204,39.5 195,45 198,36 190.5,30.5 200,30.5"
                  fill="url(#gio-ny-gold)"
                  stroke="#fef9c3"
                  strokeWidth="0.7"
                />

                {/* Leve fogo de artifício azul-celeste/prata (x=264, y=28, raio 13 => 15..41 < 58) */}
                <g transform="translate(264, 28)" opacity="0.75">
                  {Array.from({ length: 10 }).map((_, i) => {
                    const ang = ((i * 36 + 18) * Math.PI) / 180;
                    const r1 = 3;
                    const r2 = i % 2 === 0 ? 13 : 8.5;
                    return (
                      <g key={`ny-top-fw2-${i}`}>
                        <line
                          x1={Math.cos(ang) * r1}
                          y1={Math.sin(ang) * r1}
                          x2={Math.cos(ang) * r2}
                          y2={Math.sin(ang) * r2}
                          stroke="#38bdf8"
                          strokeWidth="1.15"
                          strokeLinecap="round"
                        />
                        <circle cx={Math.cos(ang) * r2} cy={Math.sin(ang) * r2} r="1" fill="#ffffff" />
                      </g>
                    );
                  })}
                  <circle cx="0" cy="0" r="1.9" fill="#e0f2fe" />
                </g>

                {/* Pontinhos dourados sutis */}
                <circle cx="76" cy="42" r="1.6" fill="#fef08a" fillOpacity="0.82" />
                <circle cx="156" cy="40" r="1.8" fill="#fbbf24" fillOpacity="0.8" />
                <circle cx="236" cy="18" r="1.6" fill="#fde047" fillOpacity="0.82" />
              </pattern>
            </defs>
            <rect width="100%" height="58" fill="url(#gio-anonovo-top)" />
          </svg>
        </div>
      )}

      {/* Decoração de Independência do Brasil no topo da barra (pattern sem recorte, atrás das letras z-[5] < z-10) */}
      {activeSeasonalTheme?.id === 'independencia' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[5] overflow-hidden select-none"
        >
          <svg className="h-full w-full opacity-88" aria-hidden="true">
            <defs>
              <pattern id="gio-independencia-top" width="280" height="58" patternUnits="userSpaceOnUse">
                {/* Fitas onduladas verde e amarela no topo */}
                <path
                  d="M0 4 Q 70 14, 140 4 T 280 4"
                  fill="none"
                  stroke="#16a34a"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeOpacity="0.9"
                />
                <path
                  d="M0 8 Q 70 18, 140 8 T 280 8"
                  fill="none"
                  stroke="#facc15"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeOpacity="0.92"
                />

                {/* Bandeirinha do Brasil 1 pendurada (base em y=41 < 58) */}
                <line x1="62" y1="11" x2="62" y2="21" stroke="#fde047" strokeWidth="1.2" />
                <g transform="translate(46, 21)">
                  <rect x="0" y="0" width="32" height="20" rx="2.5" fill="#16a34a" stroke="#fde047" strokeWidth="0.9" />
                  <polygon points="16,3 29,10 16,17 3,10" fill="#facc15" />
                  <circle cx="16" cy="10" r="4.4" fill="#1d4ed8" />
                  <path d="M12 9.5 Q 16 8, 20 10.5" fill="none" stroke="#ffffff" strokeWidth="1" />
                </g>

                {/* Estrela dourada central pendurada (base em y=33 < 58) */}
                <line x1="140" y1="8" x2="140" y2="19" stroke="#fde047" strokeWidth="1.2" />
                <polygon
                  points="140,16 142.3,21.5 148.2,21.5 143.5,25 145.3,30.5 140,27 134.7,30.5 136.5,25 131.8,21.5 137.7,21.5"
                  fill="#facc15"
                />

                {/* Bandeirinha do Brasil 2 pendurada (base em y=39 < 58) */}
                <line x1="218" y1="8" x2="218" y2="19" stroke="#fde047" strokeWidth="1.2" />
                <g transform="translate(202, 19)">
                  <rect x="0" y="0" width="32" height="20" rx="2.5" fill="#16a34a" stroke="#fde047" strokeWidth="0.9" />
                  <polygon points="16,3 29,10 16,17 3,10" fill="#facc15" />
                  <circle cx="16" cy="10" r="4.4" fill="#1d4ed8" />
                  <path d="M12 9.5 Q 16 8, 20 10.5" fill="none" stroke="#ffffff" strokeWidth="1" />
                </g>

                {/* Mini estrelinhas verde/amarelo/branco */}
                <circle cx="102" cy="17" r="1.8" fill="#fde047" fillOpacity="0.88" />
                <circle cx="178" cy="16" r="1.8" fill="#4ade80" fillOpacity="0.88" />
                <circle cx="264" cy="14" r="1.6" fill="#ffffff" fillOpacity="0.82" />
              </pattern>
            </defs>
            <rect width="100%" height="58" fill="url(#gio-independencia-top)" />
          </svg>
        </div>
      )}

      {/* Decoração de topo de Carnaval estilo colares de contas douradas, plumas e máscara veneziana (atrás das letras z-[5] < z-10) */}
      {activeSeasonalTheme?.id === 'carnaval' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[5] overflow-hidden select-none"
        >
          <svg className="h-full w-full opacity-90" aria-hidden="true">
            <defs>
              <radialGradient id="gio-carn-gold-bead" cx="35%" cy="30%" r="65%">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="45%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#b45309" />
              </radialGradient>
              <linearGradient id="gio-carn-mask-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#7e22ce" />
                <stop offset="55%" stopColor="#4c1d95" />
                <stop offset="100%" stopColor="#86198f" />
              </linearGradient>
              <linearGradient id="gio-carn-gold-trim" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#fde047" />
                <stop offset="50%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#fef08a" />
              </linearGradient>
              <radialGradient id="gio-carn-gem-pink" cx="35%" cy="30%" r="65%">
                <stop offset="0%" stopColor="#f9a8d4" />
                <stop offset="55%" stopColor="#ec4899" />
                <stop offset="100%" stopColor="#9d174d" />
              </radialGradient>
              <radialGradient id="gio-carn-gem-cyan" cx="35%" cy="30%" r="65%">
                <stop offset="0%" stopColor="#bae6fd" />
                <stop offset="55%" stopColor="#0ea5e9" />
                <stop offset="100%" stopColor="#0369a1" />
              </radialGradient>

              <pattern id="gio-carnaval-top" width="320" height="58" patternUnits="userSpaceOnUse">
                {/* Círculos bokeh translúcidos suaves */}
                <circle cx="42" cy="36" r="15" fill="#d946ef" fillOpacity="0.14" />
                <circle cx="272" cy="24" r="13" fill="#8b5cf6" fillOpacity="0.16" />
                <circle cx="160" cy="40" r="18" fill="#ec4899" fillOpacity="0.12" />

                {/* Fio de colar de contas douradas — Arco esquerdo (x: 0..120) */}
                <path
                  d="M0 4 Q 60 36, 120 4"
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="1"
                  strokeOpacity="0.55"
                />
                {[
                  { x: 6, y: 7 },
                  { x: 16, y: 12 },
                  { x: 26, y: 16 },
                  { x: 37, y: 19 },
                  { x: 48, y: 20.5 },
                  { x: 60, y: 21 },
                  { x: 72, y: 20.5 },
                  { x: 83, y: 19 },
                  { x: 94, y: 16 },
                  { x: 104, y: 12 },
                  { x: 114, y: 7 },
                ].map((b, i) => (
                  <circle key={`bl-${i}`} cx={b.x} cy={b.y} r="3.1" fill="url(#gio-carn-gold-bead)" />
                ))}

                {/* Segundo arco fino de contas douradas mais alto */}
                <path
                  d="M0 16 Q 58 46, 118 10"
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="0.9"
                  strokeOpacity="0.45"
                />
                {[
                  { x: 14, y: 22 },
                  { x: 30, y: 28 },
                  { x: 46, y: 31.5 },
                  { x: 62, y: 31.5 },
                  { x: 78, y: 28.5 },
                  { x: 94, y: 23 },
                  { x: 108, y: 16 },
                ].map((b, i) => (
                  <circle key={`bl2-${i}`} cx={b.x} cy={b.y} r="2.3" fill="url(#gio-carn-gold-bead)" />
                ))}

                {/* Fio de colar de contas douradas — Arco direito (x: 200..320) */}
                <path
                  d="M200 4 Q 260 36, 320 4"
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="1"
                  strokeOpacity="0.55"
                />
                {[
                  { x: 206, y: 7 },
                  { x: 216, y: 12 },
                  { x: 226, y: 16 },
                  { x: 237, y: 19 },
                  { x: 248, y: 20.5 },
                  { x: 260, y: 21 },
                  { x: 272, y: 20.5 },
                  { x: 283, y: 19 },
                  { x: 294, y: 16 },
                  { x: 304, y: 12 },
                  { x: 314, y: 7 },
                ].map((b, i) => (
                  <circle key={`br-${i}`} cx={b.x} cy={b.y} r="3.1" fill="url(#gio-carn-gold-bead)" />
                ))}

                {/* Plumas luxuosas atrás da máscara central (turquesa, dourado e magenta) */}
                <g transform="translate(160, 34)">
                  {/* Pluma esquerda turquesa */}
                  <path
                    d="M-3 -6 C-14 -14, -22 -24, -26 -30 C-15 -26, -8 -18, -1 -7 Z"
                    fill="#0ea5e9"
                    fillOpacity="0.88"
                  />
                  <path
                    d="M-4 -7 C-12 -15, -18 -22, -23 -27"
                    fill="none"
                    stroke="#7dd3fc"
                    strokeWidth="0.9"
                  />
                  {/* Pluma central dourada */}
                  <path
                    d="M0 -8 C-6 -18, -4 -28, 1 -32 C7 -26, 6 -16, 2 -8 Z"
                    fill="#fbbf24"
                    fillOpacity="0.92"
                  />
                  <path
                    d="M1 -8 C0 -17, 0 -24, 1 -30"
                    fill="none"
                    stroke="#fef9c3"
                    strokeWidth="0.9"
                  />
                  {/* Pluma direita magenta */}
                  <path
                    d="M3 -6 C14 -14, 22 -24, 26 -29 C16 -24, 9 -16, 2 -7 Z"
                    fill="#ec4899"
                    fillOpacity="0.9"
                  />
                  <path
                    d="M4 -7 C12 -14, 18 -21, 23 -26"
                    fill="none"
                    stroke="#f9a8d4"
                    strokeWidth="0.9"
                  />

                  {/* Máscara veneziana roxa com contorno dourado (completa, y: -12..18 => 22..52 < 58) */}
                  <path
                    d="M-34 -4 C-26 -14, -10 -12, -3 -6 C-1 -4, 1 -4, 3 -6 C10 -12, 26 -14, 34 -4 C36 0, 32 10, 23 14 C14 17, 6 14, 3 9 C1 7, -1 7, -3 9 C-6 14, -14 17, -23 14 C-32 10, -36 0, -34 -4 Z"
                    fill="url(#gio-carn-mask-grad)"
                    stroke="url(#gio-carn-gold-trim)"
                    strokeWidth="1.9"
                  />

                  {/* Recortes dos olhos com borda dourada */}
                  <ellipse cx="-14" cy="2" rx="8.5" ry="4.5" fill="#0c1c36" fillOpacity="0.72" stroke="#fde047" strokeWidth="1.2" />
                  <ellipse cx="14" cy="2" rx="8.5" ry="4.5" fill="#0c1c36" fillOpacity="0.72" stroke="#fde047" strokeWidth="1.2" />

                  {/* Pedrinhas turquesa laterais com aro dourado */}
                  <circle cx="-24" cy="-3.5" r="2.2" fill="url(#gio-carn-gem-cyan)" stroke="#fde047" strokeWidth="0.8" />
                  <circle cx="-18" cy="-6" r="1.9" fill="url(#gio-carn-gem-cyan)" stroke="#fde047" strokeWidth="0.8" />
                  <circle cx="18" cy="-6" r="1.9" fill="url(#gio-carn-gem-cyan)" stroke="#fde047" strokeWidth="0.8" />
                  <circle cx="24" cy="-3.5" r="2.2" fill="url(#gio-carn-gem-cyan)" stroke="#fde047" strokeWidth="0.8" />

                  {/* Gema oval magenta central com moldura dourada */}
                  <ellipse cx="0" cy="-6" rx="4.2" ry="5.5" fill="url(#gio-carn-gem-pink)" stroke="#fde047" strokeWidth="1.3" />
                  <circle cx="-1.2" cy="-7.8" r="1.1" fill="#ffffff" fillOpacity="0.8" />

                  {/* Pontinho de brilho estrela (sparkle) na borda da máscara */}
                  <polygon
                    points="26,-9 27,-6 30,-5 27,-4 26,-1 25,-4 22,-5 25,-6"
                    fill="#ffffff"
                    fillOpacity="0.92"
                  />
                </g>

                {/* Estrelinhas de brilho sutis ao lado dos colares */}
                <polygon
                  points="86,10 87,12.5 89.5,13.5 87,14.5 86,17 85,14.5 82.5,13.5 85,12.5"
                  fill="#fef08a"
                  fillOpacity="0.9"
                />
                <polygon
                  points="234,11 235,13.5 237.5,14.5 235,15.5 234,18 233,15.5 230.5,14.5 233,13.5"
                  fill="#ffffff"
                  fillOpacity="0.88"
                />
              </pattern>
            </defs>
            <rect width="100%" height="58" fill="url(#gio-carnaval-top)" />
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

        {/* Modo de Decoração Sazonal (Calendário de Feriados — pré-visualização restrita ao Admin) */}
        <SeasonalModeMenu
          mode={seasonalMode}
          activeTheme={activeSeasonalTheme}
          onChangeMode={onChangeSeasonalMode}
          variant="topbar"
          canPreviewThemes={isAdmin}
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
