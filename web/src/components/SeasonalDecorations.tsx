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
  left: string;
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
    left: '6%',
    width: 58,
    primary: '#a855f7',
    secondary: '#facc15',
    feather: '#ec4899',
    gem: '#38bdf8',
    duration: '19s',
    delay: '-2s',
    opacity: 0.42,
  },
  {
    left: '22%',
    width: 48,
    primary: '#ec4899',
    secondary: '#fbbf24',
    feather: '#10b981',
    gem: '#fde047',
    duration: '23s',
    delay: '-11s',
    opacity: 0.38,
    flip: true,
  },
  {
    left: '39%',
    width: 54,
    primary: '#f97316',
    secondary: '#fde047',
    feather: '#a855f7',
    gem: '#2dd4bf',
    duration: '21s',
    delay: '-6s',
    opacity: 0.4,
  },
  {
    left: '58%',
    width: 50,
    primary: '#10b981',
    secondary: '#facc15',
    feather: '#f43f5e',
    gem: '#c084fc',
    duration: '24s',
    delay: '-16s',
    opacity: 0.38,
    flip: true,
  },
  {
    left: '76%',
    width: 60,
    primary: '#0ea5e9',
    secondary: '#f59e0b',
    feather: '#ec4899',
    gem: '#fde047',
    duration: '20s',
    delay: '-9s',
    opacity: 0.42,
  },
  {
    left: '90%',
    width: 52,
    primary: '#c026d3',
    secondary: '#fbbf24',
    feather: '#34d399',
    gem: '#38bdf8',
    duration: '22s',
    delay: '-14s',
    opacity: 0.4,
    flip: true,
  },
];

const BUNTING_COLORS_JUNINA = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#eab308'];

interface HangingSpiralSpec {
  x: number;
  width: number;
  loops: number;
  loopHeight: number;
  front: string;
  back: string;
  duration: string;
  delay: string;
}

const CARNAVAL_HANGING_SPIRALS: HangingSpiralSpec[] = [
  { x: 45, width: 34, loops: 4, loopHeight: 28, front: '#34d399', back: '#047857', duration: '7.5s', delay: '0s' },
  { x: 160, width: 42, loops: 4, loopHeight: 32, front: '#fbbf24', back: '#d97706', duration: '8.2s', delay: '-2s' },
  { x: 300, width: 46, loops: 5, loopHeight: 30, front: '#f97316', back: '#c2410c', duration: '9.0s', delay: '-4s' },
  { x: 465, width: 52, loops: 4, loopHeight: 34, front: '#4ade80', back: '#15803d', duration: '8.6s', delay: '-1.2s' },
  { x: 645, width: 38, loops: 4, loopHeight: 29, front: '#fb7185', back: '#be123c', duration: '7.8s', delay: '-3.4s' },
  { x: 810, width: 44, loops: 5, loopHeight: 30, front: '#fbbf24', back: '#b45309', duration: '8.8s', delay: '-0.8s' },
  { x: 965, width: 40, loops: 4, loopHeight: 31, front: '#2dd4bf', back: '#0f766e', duration: '8.0s', delay: '-2.7s' },
  { x: 1125, width: 44, loops: 4, loopHeight: 30, front: '#f97316', back: '#c2410c', duration: '9.2s', delay: '-5s' },
];

const CARNAVAL_THIN_RIBBONS: Array<{ x: number; height: number; color: string }> = [
  { x: 98, height: 155, color: '#14b8a6' },
  { x: 230, height: 145, color: '#f43f5e' },
  { x: 378, height: 165, color: '#facc15' },
  { x: 560, height: 140, color: '#f59e0b' },
  { x: 725, height: 170, color: '#2dd4bf' },
  { x: 890, height: 150, color: '#fb7185' },
  { x: 1050, height: 160, color: '#4ade80' },
];

const CARNAVAL_TOP_STARS: Array<{ x: number; y: number; scale: number; color: string }> = [
  { x: 82, y: 72, scale: 0.9, color: '#fbbf24' },
  { x: 126, y: 34, scale: 0.65, color: '#34d399' },
  { x: 245, y: 108, scale: 0.85, color: '#fbbf24' },
  { x: 392, y: 58, scale: 0.72, color: '#4ade80' },
  { x: 552, y: 92, scale: 0.95, color: '#fbbf24' },
  { x: 690, y: 42, scale: 0.68, color: '#f97316' },
  { x: 775, y: 114, scale: 0.88, color: '#fbbf24' },
  { x: 925, y: 66, scale: 0.7, color: '#34d399' },
  { x: 1072, y: 98, scale: 0.86, color: '#fb7185' },
  { x: 1168, y: 52, scale: 0.75, color: '#fbbf24' },
];

const CARNAVAL_TOP_DOTS: Array<{
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rot: number;
  color: string;
}> = [
  { cx: 22, cy: 38, rx: 4, ry: 3, rot: 25, color: '#f97316' },
  { cx: 118, cy: 112, rx: 5, ry: 3, rot: -20, color: '#fbbf24' },
  { cx: 205, cy: 48, rx: 3.5, ry: 3.5, rot: 0, color: '#2dd4bf' },
  { cx: 280, cy: 132, rx: 6, ry: 3.5, rot: 18, color: '#fb7185' },
  { cx: 356, cy: 96, rx: 4, ry: 4, rot: 0, color: '#fbbf24' },
  { cx: 432, cy: 36, rx: 5, ry: 3, rot: -30, color: '#f97316' },
  { cx: 522, cy: 126, rx: 6, ry: 3.8, rot: 22, color: '#4ade80' },
  { cx: 610, cy: 62, rx: 4, ry: 3, rot: -15, color: '#2dd4bf' },
  { cx: 698, cy: 118, rx: 5.5, ry: 3.2, rot: 28, color: '#fbbf24' },
  { cx: 858, cy: 44, rx: 4, ry: 4, rot: 0, color: '#f97316' },
  { cx: 942, cy: 128, rx: 6, ry: 3.5, rot: -24, color: '#4ade80' },
  { cx: 1018, cy: 56, rx: 4.5, ry: 3, rot: 14, color: '#fbbf24' },
  { cx: 1102, cy: 122, rx: 5, ry: 3.5, rot: -18, color: '#2dd4bf' },
];

/**
 * Cortina superior de serpentinas espirais 3D, fitas onduladas, estrelinhas e confetes
 * inspirada em serpentinas carnavalescas penduradas do topo (renderizada no background `z-[1]`).
 */
const CarnivalTopStreamersSvg: React.FC = () => (
  <svg
    viewBox="0 0 1200 185"
    preserveAspectRatio="xMidYMin slice"
    className="pointer-events-none absolute inset-x-0 top-0 h-[145px] w-full opacity-75 sm:h-[175px]"
  >
    {/* Fitas finas sinuosas ao fundo */}
    {CARNAVAL_THIN_RIBBONS.map((r, idx) => (
      <path
        key={`thin-${idx}`}
        d={`M ${r.x} -6 C ${r.x + 22} ${r.height * 0.16}, ${r.x - 22} ${r.height * 0.32}, ${r.x + 12} ${r.height * 0.5} C ${r.x - 20} ${r.height * 0.68}, ${r.x + 18} ${r.height * 0.84}, ${r.x - 6} ${r.height}`}
        fill="none"
        stroke={r.color}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeOpacity="0.82"
      />
    ))}

    {/* Serpentinas espirais 3D largas penduradas do topo */}
    {CARNAVAL_HANGING_SPIRALS.map((sp, idx) => {
      const half = sp.width / 2;
      const ribbonThickness = Math.max(7, Math.round(sp.width * 0.22));
      return (
        <g
          key={`spiral-${idx}`}
          className="gio-carnaval-mask"
          style={{
            transformOrigin: `${sp.x}px 0px`,
            animationDuration: sp.duration,
            animationDelay: sp.delay,
          }}
        >
          {Array.from({ length: sp.loops }).map((_, loopIdx) => {
            const y0 = -6 + loopIdx * sp.loopHeight;
            const yMid = y0 + sp.loopHeight * 0.5;
            const y1 = y0 + sp.loopHeight;
            return (
              <g key={loopIdx}>
                {/* Face traseira (sombra da dobra da serpentina) */}
                <path
                  d={`M ${sp.x + half} ${yMid} C ${sp.x + half} ${yMid + 8}, ${sp.x - half} ${y1 - 6}, ${sp.x - half} ${y1} L ${sp.x - half} ${y1 + ribbonThickness} C ${sp.x - half} ${y1 + ribbonThickness - 6}, ${sp.x + half} ${yMid + ribbonThickness + 8}, ${sp.x + half} ${yMid + ribbonThickness} Z`}
                  fill={sp.back}
                  fillOpacity="0.86"
                />
                {/* Face frontal (fita vibrante inclinada) */}
                <path
                  d={`M ${sp.x - half} ${y0} C ${sp.x - half} ${y0 + 7}, ${sp.x + half} ${yMid - 7}, ${sp.x + half} ${yMid} L ${sp.x + half} ${yMid + ribbonThickness} C ${sp.x + half} ${yMid + ribbonThickness - 7}, ${sp.x - half} ${y0 + ribbonThickness + 7}, ${sp.x - half} ${y0 + ribbonThickness} Z`}
                  fill={sp.front}
                  fillOpacity="0.95"
                />
              </g>
            );
          })}
        </g>
      );
    })}

    {/* Estrelinhas festivas espalhadas entre as serpentinas */}
    {CARNAVAL_TOP_STARS.map((st, idx) => (
      <polygon
        key={`star-${idx}`}
        points="0,-10 2.9,-3.2 10,-3.2 4.3,1.2 6.4,8.2 0,4 -6.4,8.2 -4.3,1.2 -10,-3.2 -2.9,-3.2"
        fill={st.color}
        fillOpacity="0.9"
        transform={`translate(${st.x}, ${st.y}) scale(${st.scale})`}
      />
    ))}

    {/* Confetes ovais e bolinhas */}
    {CARNAVAL_TOP_DOTS.map((d, idx) => (
      <ellipse
        key={`dot-${idx}`}
        cx={d.cx}
        cy={d.cy}
        rx={d.rx}
        ry={d.ry}
        fill={d.color}
        fillOpacity="0.88"
        transform={`rotate(${d.rot} ${d.cx} ${d.cy})`}
      />
    ))}
  </svg>
);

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
  const showJuninaBunting = theme.id === 'junina';
  const animClass =
    theme.animationStyle === 'fall' ? 'gio-seasonal-fall' : 'gio-seasonal-float';

  return (
    <>
      {/* Faixa superior temática ultrafina (3px) e bandeirinhas apenas em Festas Juninas */}
      <div
        aria-hidden="true"
        className="nao-imprimir pointer-events-none fixed inset-x-0 top-0 z-[45] h-5 overflow-hidden select-none"
      >
        <div
          className="absolute inset-x-0 top-0 h-[3px] opacity-95"
          style={{ background: theme.accentGradient }}
        />

        {/* Bandeirinhas discretas no topo para Festas Juninas */}
        {showJuninaBunting && (
          <svg
            viewBox="0 0 1200 22"
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-[2px] h-4 w-full opacity-80"
          >
            {Array.from({ length: 40 }).map((_, idx) => {
              const x = idx * 30;
              const fill = BUNTING_COLORS_JUNINA[idx % BUNTING_COLORS_JUNINA.length];
              return (
                <polygon
                  key={idx}
                  points={`${x},0 ${x + 30},0 ${x + 15},18`}
                  fill={fill}
                  fillOpacity="0.72"
                />
              );
            })}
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
            {/* Serpentinas espirais 3D penduradas do topo com estrelinhas e confetes */}
            <CarnivalTopStreamersSvg />
            {/* Máscaras carnavalescas venezianas caindo suavemente junto aos confetes e serpentinas */}
            {CARNAVAL_MASKS.map((mask, idx) => (
              <div
                key={`mask-${idx}`}
                className="gio-seasonal-fall absolute top-0"
                style={{
                  left: mask.left,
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
