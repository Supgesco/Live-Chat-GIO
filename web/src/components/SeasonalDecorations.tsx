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

// Posições determinísticas leves (14 partículas sutis — nunca obstruem texto ou cliques)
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

const BUNTING_COLORS_JUNINA = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#eab308'];
const BUNTING_COLORS_CARNAVAL = ['#a855f7', '#ec4899', '#f59e0b', '#10b981', '#0ea5e9', '#f43f5e'];

/**
 * Camada sutil de decoração sazonal (100% `pointer-events-none` e oculta na impressão SEIOP).
 * Adapta-se automaticamente às principais datas comemorativas do calendário.
 */
export const SeasonalDecorations: React.FC<SeasonalDecorationsProps> = ({ theme }) => {
  if (!theme) return null;

  const showBunting = theme.id === 'junina' || theme.id === 'carnaval';
  const buntingColors = theme.id === 'junina' ? BUNTING_COLORS_JUNINA : BUNTING_COLORS_CARNAVAL;
  const animClass =
    theme.animationStyle === 'fall' ? 'gio-seasonal-fall' : 'gio-seasonal-float';

  return (
    <>
      {/* Faixa superior temática ultrafina (3px) e bandeirinhas no topo */}
      <div
        aria-hidden="true"
        className="nao-imprimir pointer-events-none fixed inset-x-0 top-0 z-[45] h-5 overflow-hidden select-none"
      >
        <div
          className="absolute inset-x-0 top-0 h-[3px] opacity-90"
          style={{ background: theme.accentGradient }}
        />

        {/* Bandeirinhas discretas no topo para Festas Juninas e Carnaval */}
        {showBunting && (
          <svg
            viewBox="0 0 1200 22"
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-[2px] h-4 w-full opacity-80"
          >
            {Array.from({ length: 40 }).map((_, idx) => {
              const x = idx * 30;
              const fill = buntingColors[idx % buntingColors.length];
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

      {/* Camada de partículas no background (z-[1]: acima do fundo blueprint z-0 e atrás do chat/cards z-10) */}
      <div
        aria-hidden="true"
        className="nao-imprimir pointer-events-none fixed inset-0 z-[1] overflow-hidden select-none"
      >
        {PARTICLES.map((p, idx) => {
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
        })}
      </div>
    </>
  );
};
