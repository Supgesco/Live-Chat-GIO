import React from 'react';
import type { SeasonalThemeConfig } from '@/constants/seasonalThemes';

interface SeasonalDecorationsProps {
  theme: SeasonalThemeConfig | null;
}

interface ParticleSpec {
  left: string;
  size: string;
  duration: string;
  delay: string;
  opacity: number;
  symbolIdx: number;
  colorIdx: number;
}

interface ConfettiSpec {
  left: string;
  width: number;
  height: number;
  shape: 'rect' | 'circle' | 'diamond' | 'strip';
  color: string;
  duration: string;
  delay: string;
  opacity: number;
}

interface SequinSpec {
  left: string;
  top: string;
  size: number;
  color: string;
  accent: string;
  duration: string;
  delay: string;
}

interface StreamerSpec {
  left: string;
  color: string;
  width: number;
  duration: string;
  delay: string;
  opacity: number;
}

interface MaskSpec {
  left?: string;
  right?: string;
  top?: string;
  bottom?: string;
  width: number;
  primary: string;
  secondary: string;
  feather: string;
  gem: string;
  duration: string;
  delay: string;
  opacity: number;
  flip?: boolean;
}

// Posições determinísticas leves (14 partículas sutis para demais feriados)
const PARTICLES: ParticleSpec[] = [
  { left: '4%', size: '12px', duration: '14s', delay: '0s', opacity: 0.42, symbolIdx: 0, colorIdx: 0 },
  { left: '11%', size: '10px', duration: '18s', delay: '-4s', opacity: 0.34, symbolIdx: 1, colorIdx: 1 },
  { left: '19%', size: '13px', duration: '16s', delay: '-9s', opacity: 0.4, symbolIdx: 2, colorIdx: 2 },
  { left: '27%', size: '9px', duration: '20s', delay: '-2s', opacity: 0.3, symbolIdx: 3, colorIdx: 3 },
  { left: '35%', size: '12px', duration: '15s', delay: '-11s', opacity: 0.38, symbolIdx: 0, colorIdx: 1 },
  { left: '44%', size: '11px', duration: '19s', delay: '-6s', opacity: 0.32, symbolIdx: 1, colorIdx: 2 },
  { left: '53%', size: '13px', duration: '17s', delay: '-13s', opacity: 0.4, symbolIdx: 2, colorIdx: 0 },
  { left: '61%', size: '10px', duration: '21s', delay: '-3s', opacity: 0.3, symbolIdx: 3, colorIdx: 1 },
  { left: '69%', size: '12px', duration: '15s', delay: '-8s', opacity: 0.38, symbolIdx: 0, colorIdx: 3 },
  { left: '77%', size: '11px', duration: '18s', delay: '-12s', opacity: 0.34, symbolIdx: 1, colorIdx: 0 },
  { left: '84%', size: '13px', duration: '16s', delay: '-5s', opacity: 0.4, symbolIdx: 2, colorIdx: 2 },
  { left: '91%', size: '10px', duration: '19s', delay: '-10s', opacity: 0.32, symbolIdx: 3, colorIdx: 1 },
  { left: '96%', size: '12px', duration: '14s', delay: '-7s', opacity: 0.36, symbolIdx: 0, colorIdx: 2 },
  { left: '48%', size: '9px', duration: '22s', delay: '-15s', opacity: 0.28, symbolIdx: 2, colorIdx: 3 },
];

// Elementos carnavalescos detalhados: confetes 3D, lantejoulas cintilantes, serpentinas e máscaras
const CARNAVAL_CONFETTI: ConfettiSpec[] = [
  { left: '3%', width: 9, height: 5, shape: 'rect', color: '#ec4899', duration: '12s', delay: '0s', opacity: 0.62 },
  { left: '8%', width: 7, height: 7, shape: 'circle', color: '#facc15', duration: '15s', delay: '-3s', opacity: 0.58 },
  { left: '13%', width: 11, height: 4, shape: 'strip', color: '#a855f7', duration: '13.5s', delay: '-7s', opacity: 0.6 },
  { left: '18%', width: 8, height: 8, shape: 'diamond', color: '#10b981', duration: '16s', delay: '-2s', opacity: 0.55 },
  { left: '23%', width: 10, height: 5, shape: 'rect', color: '#0ea5e9', duration: '14s', delay: '-9s', opacity: 0.6 },
  { left: '29%', width: 6, height: 6, shape: 'circle', color: '#f97316', duration: '17s', delay: '-5s', opacity: 0.54 },
  { left: '34%', width: 12, height: 4, shape: 'strip', color: '#f43f5e', duration: '12.5s', delay: '-11s', opacity: 0.6 },
  { left: '40%', width: 8, height: 8, shape: 'diamond', color: '#eab308', duration: '15.5s', delay: '-1s', opacity: 0.56 },
  { left: '46%', width: 9, height: 5, shape: 'rect', color: '#8b5cf6', duration: '13s', delay: '-8s', opacity: 0.58 },
  { left: '51%', width: 7, height: 7, shape: 'circle', color: '#06b6d4', duration: '18s', delay: '-4s', opacity: 0.52 },
  { left: '57%', width: 11, height: 4, shape: 'strip', color: '#ec4899', duration: '14.5s', delay: '-10s', opacity: 0.6 },
  { left: '62%', width: 8, height: 8, shape: 'diamond', color: '#22c55e', duration: '16.5s', delay: '-6s', opacity: 0.55 },
  { left: '68%', width: 10, height: 5, shape: 'rect', color: '#f59e0b', duration: '12.8s', delay: '-12s', opacity: 0.62 },
  { left: '73%', width: 6, height: 6, shape: 'circle', color: '#c084fc', duration: '17.5s', delay: '-2.5s', opacity: 0.56 },
  { left: '79%', width: 12, height: 4, shape: 'strip', color: '#38bdf8', duration: '13.8s', delay: '-7.5s', opacity: 0.58 },
  { left: '84%', width: 8, height: 8, shape: 'diamond', color: '#f472b6', duration: '15.2s', delay: '-4.5s', opacity: 0.6 },
  { left: '89%', width: 9, height: 5, shape: 'rect', color: '#10b981', duration: '14.2s', delay: '-9.5s', opacity: 0.56 },
  { left: '94%', width: 7, height: 7, shape: 'circle', color: '#facc15', duration: '16.2s', delay: '-1.5s', opacity: 0.6 },
  { left: '97%', width: 10, height: 4, shape: 'strip', color: '#a855f7', duration: '13.2s', delay: '-6.5s', opacity: 0.56 },
];

const CARNAVAL_SEQUINS: SequinSpec[] = [
  { left: '6%', top: '18%', size: 12, color: '#facc15', accent: '#fef08a', duration: '3.2s', delay: '0s' },
  { left: '15%', top: '34%', size: 10, color: '#ec4899', accent: '#fbcfe8', duration: '4.1s', delay: '-1.2s' },
  { left: '22%', top: '76%', size: 13, color: '#a855f7', accent: '#e9d5ff', duration: '3.6s', delay: '-0.8s' },
  { left: '31%', top: '22%', size: 9, color: '#10b981', accent: '#a7f3d0', duration: '4.4s', delay: '-2.1s' },
  { left: '42%', top: '86%', size: 11, color: '#38bdf8', accent: '#bae6fd', duration: '3.8s', delay: '-1.6s' },
  { left: '54%', top: '16%', size: 10, color: '#f97316', accent: '#fed7aa', duration: '3.4s', delay: '-0.5s' },
  { left: '66%', top: '82%', size: 12, color: '#f43f5e', accent: '#fecdd3', duration: '4.2s', delay: '-2.6s' },
  { left: '75%', top: '28%', size: 11, color: '#eab308', accent: '#fef9c3', duration: '3.5s', delay: '-1.1s' },
  { left: '83%', top: '64%', size: 13, color: '#c084fc', accent: '#f3e8ff', duration: '3.9s', delay: '-1.9s' },
  { left: '92%', top: '20%', size: 11, color: '#06b6d4', accent: '#cffafe', duration: '3.3s', delay: '-0.4s' },
  { left: '95%', top: '48%', size: 10, color: '#ec4899', accent: '#fce7f3', duration: '4.0s', delay: '-2.3s' },
  { left: '8%', top: '62%', size: 11, color: '#22c55e', accent: '#bbf7d0', duration: '3.7s', delay: '-1.4s' },
  { left: '48%', top: '44%', size: 9, color: '#facc15', accent: '#fef9c3', duration: '4.5s', delay: '-2.9s' },
  { left: '88%', top: '88%', size: 12, color: '#f59e0b', accent: '#fde68a', duration: '3.1s', delay: '-0.9s' },
];

const CARNAVAL_STREAMERS: StreamerSpec[] = [
  { left: '9%', color: '#ec4899', width: 20, duration: '17s', delay: '-2s', opacity: 0.45 },
  { left: '25%', color: '#facc15', width: 18, duration: '20s', delay: '-9s', opacity: 0.42 },
  { left: '44%', color: '#a855f7', width: 22, duration: '18.5s', delay: '-5s', opacity: 0.4 },
  { left: '63%', color: '#10b981', width: 18, duration: '21s', delay: '-13s', opacity: 0.42 },
  { left: '81%', color: '#0ea5e9', width: 20, duration: '16.5s', delay: '-7s', opacity: 0.45 },
  { left: '93%', color: '#f97316', width: 18, duration: '19s', delay: '-11s', opacity: 0.42 },
];

const CARNAVAL_MASKS: MaskSpec[] = [
  {
    left: '2.5%',
    top: '14%',
    width: 118,
    primary: '#a855f7',
    secondary: '#facc15',
    feather: '#ec4899',
    gem: '#38bdf8',
    duration: '8.5s',
    delay: '0s',
    opacity: 0.24,
  },
  {
    right: '2.5%',
    top: '18%',
    width: 124,
    primary: '#ec4899',
    secondary: '#fbbf24',
    feather: '#10b981',
    gem: '#fde047',
    duration: '9.5s',
    delay: '-3s',
    opacity: 0.24,
    flip: true,
  },
  {
    left: '3%',
    bottom: '8%',
    width: 112,
    primary: '#0ea5e9',
    secondary: '#f59e0b',
    feather: '#a855f7',
    gem: '#f472b6',
    duration: '10s',
    delay: '-5s',
    opacity: 0.22,
  },
  {
    right: '3%',
    bottom: '7%',
    width: 116,
    primary: '#10b981',
    secondary: '#facc15',
    feather: '#f43f5e',
    gem: '#c084fc',
    duration: '9s',
    delay: '-2s',
    opacity: 0.22,
    flip: true,
  },
];

const BUNTING_COLORS_JUNINA = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#eab308'];
const BUNTING_COLORS_CARNAVAL = ['#a855f7', '#ec4899', '#f59e0b', '#10b981', '#0ea5e9', '#f43f5e'];

const CarnivalMaskSvg: React.FC<{ mask: MaskSpec }> = ({ mask }) => (
  <svg
    viewBox="0 0 180 115"
    width={mask.width}
    height={Math.round(mask.width * 0.64)}
    className="drop-shadow-sm"
    style={{ transform: mask.flip ? 'scaleX(-1)' : undefined }}
  >
    {/* Plumas carnavalescas estilizadas */}
    <path
      d="M84 44 C70 16, 48 6, 36 14 C48 22, 62 32, 74 48 Z"
      fill={mask.feather}
      fillOpacity="0.72"
    />
    <path
      d="M90 42 C88 12, 76 2, 68 8 C74 18, 80 30, 84 45 Z"
      fill={mask.secondary}
      fillOpacity="0.8"
    />
    <path
      d="M96 44 C112 16, 134 8, 146 16 C132 24, 118 33, 106 48 Z"
      fill={mask.gem}
      fillOpacity="0.72"
    />

    {/* Corpo principal da máscara veneziana */}
    <path
      d="M18 52 C32 34, 62 34, 82 46 C87 49, 93 49, 98 46 C118 34, 148 34, 162 52 C166 58, 162 74, 148 82 C132 90, 112 88, 98 76 C93 72, 87 72, 82 76 C68 88, 48 90, 32 82 C18 74, 14 58, 18 52 Z"
      fill={mask.primary}
      stroke={mask.secondary}
      strokeWidth="3.2"
    />

    {/* Arabescos dourados */}
    <path
      d="M28 58 C42 46, 58 46, 74 54 M152 58 C138 46, 122 46, 106 54"
      fill="none"
      stroke={mask.secondary}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeOpacity="0.9"
    />
    <path
      d="M34 74 C48 80, 62 78, 74 70 M146 74 C132 80, 118 78, 106 70"
      fill="none"
      stroke="#ffffff"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeOpacity="0.55"
    />

    {/* Aberturas dos olhos */}
    <ellipse cx="58" cy="61" rx="16" ry="9" fill="#0f172a" fillOpacity="0.55" stroke={mask.secondary} strokeWidth="2" />
    <ellipse cx="122" cy="61" rx="16" ry="9" fill="#0f172a" fillOpacity="0.55" stroke={mask.secondary} strokeWidth="2" />

    {/* Gema central e mini lantejoulas na máscara */}
    <polygon points="90,41 96,50 90,59 84,50" fill={mask.gem} stroke="#ffffff" strokeWidth="1.4" />
    <circle cx="34" cy="54" r="2.2" fill={mask.secondary} />
    <circle cx="146" cy="54" r="2.2" fill={mask.secondary} />
    <circle cx="90" cy="67" r="2.2" fill="#ffffff" fillOpacity="0.85" />
  </svg>
);

const CarnivalStreamerSvg: React.FC<{ color: string; width: number }> = ({ color, width }) => (
  <svg viewBox="0 0 28 72" width={width} height={Math.round(width * 2.5)} fill="none">
    <path
      d="M14 2 C24 10, 4 18, 14 26 C24 34, 4 42, 14 50 C24 58, 6 64, 16 70"
      stroke={color}
      strokeWidth="3.2"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Camada sutil de decoração sazonal (100% `pointer-events-none` e oculta na impressão SEIOP).
 * Partículas, lantejoulas, confetes e máscaras ficam no background (`z-[1]`), atrás do chat e cards.
 */
export const SeasonalDecorations: React.FC<SeasonalDecorationsProps> = ({ theme }) => {
  if (!theme) return null;

  const isCarnaval = theme.id === 'carnaval';
  const showBunting = theme.id === 'junina' || isCarnaval;
  const buntingColors = theme.id === 'junina' ? BUNTING_COLORS_JUNINA : BUNTING_COLORS_CARNAVAL;
  const animClass =
    theme.animationStyle === 'fall' ? 'gio-seasonal-fall' : 'gio-seasonal-float';

  return (
    <>
      {/* Faixa superior temática ultrafina (3px) e detalhe festivo no topo */}
      <div
        aria-hidden="true"
        className={`nao-imprimir pointer-events-none fixed inset-x-0 top-0 z-[45] overflow-hidden select-none ${
          isCarnaval ? 'h-7' : 'h-5'
        }`}
      >
        <div
          className="absolute inset-x-0 top-0 h-[3px] opacity-95"
          style={{ background: theme.accentGradient }}
        />

        {/* Bandeirinhas discretas no topo para Festas Juninas e Carnaval */}
        {showBunting && (
          <svg
            viewBox="0 0 1200 26"
            preserveAspectRatio="none"
            className={`absolute inset-x-0 top-[2px] w-full ${
              isCarnaval ? 'h-5 opacity-85' : 'h-4 opacity-80'
            }`}
          >
            {Array.from({ length: 40 }).map((_, idx) => {
              const x = idx * 30;
              const fill = buntingColors[idx % buntingColors.length];
              return (
                <g key={idx}>
                  <polygon
                    points={`${x},0 ${x + 30},0 ${x + 15},${isCarnaval ? 19 : 18}`}
                    fill={fill}
                    fillOpacity="0.72"
                  />
                  {isCarnaval && (
                    <circle
                      cx={x + 15}
                      cy={9}
                      r="2.2"
                      fill="#fef08a"
                      fillOpacity="0.88"
                    />
                  )}
                </g>
              );
            })}
            {/* Serpentina dourada sutil ligando as bandeirinhas no Carnaval */}
            {isCarnaval && (
              <path
                d="M0 4 Q 60 15, 120 4 T 240 4 T 360 4 T 480 4 T 600 4 T 720 4 T 840 4 T 960 4 T 1080 4 T 1200 4"
                fill="none"
                stroke="#fde047"
                strokeWidth="1.4"
                strokeOpacity="0.75"
              />
            )}
          </svg>
        )}
      </div>

      {/* Camada de elementos no background (z-[1]: acima do fundo blueprint z-0 e atrás do chat/cards z-10) */}
      <div
        aria-hidden="true"
        className="nao-imprimir pointer-events-none fixed inset-0 z-[1] overflow-hidden select-none"
      >
        {isCarnaval ? (
          <>
            {/* Máscaras carnavalescas venezianas nos cantos do background */}
            {CARNAVAL_MASKS.map((mask, idx) => (
              <div
                key={`mask-${idx}`}
                className="gio-carnaval-mask absolute"
                style={{
                  left: mask.left,
                  right: mask.right,
                  top: mask.top,
                  bottom: mask.bottom,
                  opacity: mask.opacity,
                  animationDuration: mask.duration,
                  animationDelay: mask.delay,
                }}
              >
                <CarnivalMaskSvg mask={mask} />
              </div>
            ))}

            {/* Lantejoulas cintilantes espalhadas no background */}
            {CARNAVAL_SEQUINS.map((seq, idx) => (
              <span
                key={`sequin-${idx}`}
                className="gio-carnaval-sequin absolute rounded-full"
                style={{
                  left: seq.left,
                  top: seq.top,
                  width: `${seq.size}px`,
                  height: `${seq.size}px`,
                  background: `radial-gradient(circle at 32% 32%, #ffffff 0%, ${seq.accent} 34%, ${seq.color} 78%, rgba(0,0,0,0.22) 100%)`,
                  boxShadow: `0 0 8px ${seq.color}88, inset 0 0 2px rgba(255,255,255,0.9)`,
                  animationDuration: seq.duration,
                  animationDelay: seq.delay,
                }}
              >
                {/* Micro furo central característico de lantejoula */}
                <span
                  className="absolute left-1/2 top-1/2 h-[2.5px] w-[2.5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-900/35"
                />
              </span>
            ))}

            {/* Serpentinas encaracoladas caindo suavemente */}
            {CARNAVAL_STREAMERS.map((st, idx) => (
              <span
                key={`streamer-${idx}`}
                className="gio-seasonal-fall absolute top-0"
                style={{
                  left: st.left,
                  opacity: st.opacity,
                  animationDuration: st.duration,
                  animationDelay: st.delay,
                }}
              >
                <CarnivalStreamerSvg color={st.color} width={st.width} />
              </span>
            ))}

            {/* Confetes coloridos com giro 3D */}
            {CARNAVAL_CONFETTI.map((conf, idx) => (
              <span
                key={`confetti-${idx}`}
                className="gio-carnaval-confetti absolute top-0"
                style={{
                  left: conf.left,
                  width: `${conf.width}px`,
                  height: `${conf.height}px`,
                  backgroundColor: conf.color,
                  opacity: conf.opacity,
                  borderRadius:
                    conf.shape === 'circle'
                      ? '9999px'
                      : conf.shape === 'strip'
                        ? '2px'
                        : '1.5px',
                  clipPath:
                    conf.shape === 'diamond'
                      ? 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)'
                      : undefined,
                  boxShadow: `0 1px 4px ${conf.color}55`,
                  animationDuration: conf.duration,
                  animationDelay: conf.delay,
                }}
              />
            ))}
          </>
        ) : (
          /* Partículas leves para demais feriados (Natal, Ano Novo, Páscoa, Festas Juninas, 7 de Setembro) */
          PARTICLES.map((p, idx) => {
            const symbol = theme.particleSymbols[p.symbolIdx % theme.particleSymbols.length];
            const color = theme.particleColors[p.colorIdx % theme.particleColors.length];
            return (
              <span
                key={idx}
                className={`${animClass} absolute top-0`}
                style={{
                  left: p.left,
                  fontSize: p.size,
                  color,
                  opacity: p.opacity,
                  animationDuration: p.duration,
                  animationDelay: p.delay,
                  textShadow: '0 1px 4px rgba(0, 0, 0, 0.2)',
                }}
              >
                {symbol}
              </span>
            );
          })
        )}
      </div>
    </>
  );
};
