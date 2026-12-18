import React from 'react';
import type { SeasonalThemeConfig } from '@/constants/seasonalThemes';
import {
  BrazilRibbonSvg,
  CarnivalMaskSvg,
  CarnivalPassistaSvg,
  CarnivalSambistaSvg,
  ChristmasGiftSvg,
  ChristmasOrnamentSvg,
  ChristmasTreeSvg,
  EasterBunnySvg,
  EasterEggSvg,
  FireworkBurstSvg,
  JuninaBalloonSvg,
  JuninaBonfireSvg,
  JuninaBrideSvg,
  JuninaCornSvg,
  JuninaStrawHatSvg,
  NewYearBalloonSvg,
  NewYearChampagneSvg,
  NewYearGlassSvg,
  SantaSvg,
  StreamerSvg,
  type CarnivalMaskVisual,
} from '@/components/SeasonalSvgs';

interface SeasonalDecorationsProps {
  theme: SeasonalThemeConfig | null;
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

interface MaskSpec extends CarnivalMaskVisual {
  left: string;
  duration: string;
  delay: string;
  opacity: number;
}

const BUNTING_COLORS_JUNINA = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#eab308'];

/* ============================================================================
 * CONFIGURAÇÕES — CARNAVAL
 * ========================================================================== */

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

const CARNAVAL_DANCERS: Array<{
  kind: 'passista' | 'sambista';
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  c1: string;
  c2: string;
  c3?: string;
}> = [
  { kind: 'passista', left: '12%', size: 52, duration: '22s', delay: '-4s', opacity: 0.44, c1: '#ec4899', c2: '#a855f7', c3: '#f43f5e' },
  { kind: 'sambista', left: '30%', size: 50, duration: '24s', delay: '-13s', opacity: 0.44, c1: '#ef4444', c2: '#f8fafc' },
  { kind: 'passista', left: '49%', size: 54, duration: '21s', delay: '-8s', opacity: 0.44, c1: '#10b981', c2: '#0ea5e9', c3: '#f59e0b' },
  { kind: 'sambista', left: '68%', size: 52, duration: '23s', delay: '-17s', opacity: 0.44, c1: '#0ea5e9', c2: '#fef3c7' },
  { kind: 'passista', left: '84%', size: 50, duration: '20s', delay: '-10s', opacity: 0.44, c1: '#f97316', c2: '#ec4899', c3: '#a855f7' },
  { kind: 'sambista', left: '95%', size: 48, duration: '25s', delay: '-2s', opacity: 0.42, c1: '#16a34a', c2: '#f8fafc' },
];

const CARNAVAL_MASKS: MaskSpec[] = [
  { left: '6%', width: 58, primary: '#a855f7', secondary: '#facc15', feather: '#ec4899', gem: '#38bdf8', duration: '19s', delay: '-2s', opacity: 0.42 },
  { left: '22%', width: 48, primary: '#ec4899', secondary: '#fbbf24', feather: '#10b981', gem: '#fde047', duration: '23s', delay: '-11s', opacity: 0.38, flip: true },
  { left: '39%', width: 54, primary: '#f97316', secondary: '#fde047', feather: '#a855f7', gem: '#2dd4bf', duration: '21s', delay: '-6s', opacity: 0.4 },
  { left: '58%', width: 50, primary: '#10b981', secondary: '#facc15', feather: '#f43f5e', gem: '#c084fc', duration: '24s', delay: '-16s', opacity: 0.38, flip: true },
  { left: '76%', width: 60, primary: '#0ea5e9', secondary: '#f59e0b', feather: '#ec4899', gem: '#fde047', duration: '20s', delay: '-9s', opacity: 0.42 },
  { left: '90%', width: 52, primary: '#c026d3', secondary: '#fbbf24', feather: '#34d399', gem: '#38bdf8', duration: '22s', delay: '-14s', opacity: 0.4, flip: true },
];

/* ============================================================================
 * CONFIGURAÇÕES — NATAL
 * ========================================================================== */

const NATAL_SNOWFLAKES = [
  { left: '4%', size: '14px', duration: '14s', delay: '0s', opacity: 0.5, symbol: '❄', color: '#e0f2fe' },
  { left: '12%', size: '11px', duration: '18s', delay: '-4s', opacity: 0.42, symbol: '❅', color: '#ffffff' },
  { left: '21%', size: '15px', duration: '16s', delay: '-9s', opacity: 0.48, symbol: '❄', color: '#bae6fd' },
  { left: '31%', size: '10px', duration: '20s', delay: '-2s', opacity: 0.38, symbol: '✦', color: '#fde68a' },
  { left: '42%', size: '13px', duration: '15s', delay: '-11s', opacity: 0.45, symbol: '❅', color: '#e0f2fe' },
  { left: '53%', size: '15px', duration: '17s', delay: '-6s', opacity: 0.5, symbol: '❄', color: '#ffffff' },
  { left: '64%', size: '11px', duration: '21s', delay: '-13s', opacity: 0.4, symbol: '✦', color: '#fde68a' },
  { left: '74%', size: '14px', duration: '15.5s', delay: '-3s', opacity: 0.46, symbol: '❄', color: '#bae6fd' },
  { left: '84%', size: '12px', duration: '18.5s', delay: '-8s', opacity: 0.44, symbol: '❅', color: '#ffffff' },
  { left: '94%', size: '14px', duration: '14.5s', delay: '-12s', opacity: 0.48, symbol: '❄', color: '#e0f2fe' },
];

const NATAL_FALLING_ITEMS: Array<{
  kind: 'santa' | 'tree' | 'gift' | 'ornament';
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  c1?: string;
  c2?: string;
}> = [
  { kind: 'santa', left: '7%', size: 46, duration: '21s', delay: '-2s', opacity: 0.48 },
  { kind: 'tree', left: '18%', size: 40, duration: '24s', delay: '-12s', opacity: 0.44 },
  { kind: 'gift', left: '28%', size: 36, duration: '19s', delay: '-6s', opacity: 0.46, c1: '#dc2626', c2: '#facc15' },
  { kind: 'ornament', left: '38%', size: 34, duration: '22s', delay: '-15s', opacity: 0.45, c1: '#dc2626', c2: '#fde047' },
  { kind: 'santa', left: '50%', size: 48, duration: '23s', delay: '-9s', opacity: 0.46 },
  { kind: 'gift', left: '61%', size: 36, duration: '20s', delay: '-17s', opacity: 0.45, c1: '#16a34a', c2: '#facc15' },
  { kind: 'tree', left: '72%', size: 42, duration: '25s', delay: '-4s', opacity: 0.44 },
  { kind: 'ornament', left: '83%', size: 34, duration: '19.5s', delay: '-11s', opacity: 0.46, c1: '#eab308', c2: '#dc2626' },
  { kind: 'santa', left: '91%', size: 44, duration: '22s', delay: '-16s', opacity: 0.46 },
];

const NATAL_SPARKLES: SequinSpec[] = [
  { left: '9%', top: '24%', size: 10, color: '#facc15', accent: '#fef9c3', duration: '3.4s', delay: '0s' },
  { left: '26%', top: '68%', size: 9, color: '#ef4444', accent: '#fecaca', duration: '4.0s', delay: '-1.3s' },
  { left: '47%', top: '30%', size: 11, color: '#fde047', accent: '#ffffff', duration: '3.2s', delay: '-0.7s' },
  { left: '68%', top: '74%', size: 10, color: '#22c55e', accent: '#bbf7d0', duration: '3.8s', delay: '-2.0s' },
  { left: '88%', top: '38%', size: 11, color: '#facc15', accent: '#fef9c3', duration: '3.5s', delay: '-1.1s' },
];

/* ============================================================================
 * CONFIGURAÇÕES — ANO NOVO
 * ========================================================================== */

const NEW_YEAR_CONFETTI: ConfettiSpec[] = [
  { left: '4%', width: 9, height: 5, shape: 'rect', color: '#fbbf24', duration: '13s', delay: '0s', opacity: 0.65 },
  { left: '10%', width: 7, height: 7, shape: 'circle', color: '#fef08a', duration: '16s', delay: '-4s', opacity: 0.6 },
  { left: '16%', width: 11, height: 4, shape: 'strip', color: '#e2e8f0', duration: '14s', delay: '-8s', opacity: 0.58 },
  { left: '23%', width: 8, height: 8, shape: 'diamond', color: '#f59e0b', duration: '15.5s', delay: '-2s', opacity: 0.62 },
  { left: '30%', width: 10, height: 5, shape: 'rect', color: '#fde047', duration: '13.5s', delay: '-10s', opacity: 0.64 },
  { left: '37%', width: 7, height: 7, shape: 'circle', color: '#bae6fd', duration: '17s', delay: '-5s', opacity: 0.55 },
  { left: '45%', width: 12, height: 4, shape: 'strip', color: '#fbbf24', duration: '12.8s', delay: '-12s', opacity: 0.62 },
  { left: '53%', width: 8, height: 8, shape: 'diamond', color: '#f8fafc', duration: '16.5s', delay: '-1.5s', opacity: 0.6 },
  { left: '61%', width: 9, height: 5, shape: 'rect', color: '#eab308', duration: '14.2s', delay: '-7s', opacity: 0.64 },
  { left: '69%', width: 7, height: 7, shape: 'circle', color: '#fef08a', duration: '17.5s', delay: '-3.5s', opacity: 0.58 },
  { left: '77%', width: 11, height: 4, shape: 'strip', color: '#38bdf8', duration: '13.8s', delay: '-9.5s', opacity: 0.55 },
  { left: '85%', width: 8, height: 8, shape: 'diamond', color: '#fbbf24', duration: '15s', delay: '-6s', opacity: 0.64 },
  { left: '92%', width: 10, height: 5, shape: 'rect', color: '#f8fafc', duration: '14.5s', delay: '-11s', opacity: 0.6 },
  { left: '97%', width: 7, height: 7, shape: 'circle', color: '#f59e0b', duration: '16.2s', delay: '-2.5s', opacity: 0.62 },
];

const NEW_YEAR_BALLOONS = [
  { left: '6%', size: 42, color: '#f59e0b', highlight: '#fef9c3', duration: '22s', delay: '-3s', opacity: 0.45 },
  { left: '21%', size: 36, color: '#e2e8f0', highlight: '#ffffff', duration: '25s', delay: '-12s', opacity: 0.42 },
  { left: '38%', size: 44, color: '#eab308', highlight: '#fef08a', duration: '21s', delay: '-7s', opacity: 0.46 },
  { left: '58%', size: 38, color: '#38bdf8', highlight: '#e0f2fe', duration: '24s', delay: '-16s', opacity: 0.4 },
  { left: '76%', size: 46, color: '#fbbf24', highlight: '#ffffff', duration: '20s', delay: '-5s', opacity: 0.46 },
  { left: '90%', size: 38, color: '#cbd5e1', highlight: '#ffffff', duration: '23s', delay: '-14s', opacity: 0.42 },
];

const NEW_YEAR_FIREWORKS = [
  { left: '7%', size: 54, color: '#fbbf24', duration: '19s', delay: '-2s', opacity: 0.45 },
  { left: '21%', size: 48, color: '#38bdf8', duration: '22s', delay: '-9s', opacity: 0.42 },
  { left: '36%', size: 52, color: '#fde047', duration: '20s', delay: '-15s', opacity: 0.44 },
  { left: '50%', size: 50, color: '#f8fafc', duration: '23s', delay: '-5s', opacity: 0.42 },
  { left: '65%', size: 56, color: '#f59e0b', duration: '18.5s', delay: '-12s', opacity: 0.45 },
  { left: '78%', size: 48, color: '#38bdf8', duration: '21.5s', delay: '-7s', opacity: 0.42 },
  { left: '88%', size: 52, color: '#fde047', duration: '19.5s', delay: '-16s', opacity: 0.44 },
  { left: '94%', size: 46, color: '#fbbf24', duration: '22.5s', delay: '-11s', opacity: 0.42 },
];

const NEW_YEAR_SEQUINS: SequinSpec[] = [
  { left: '8%', top: '52%', size: 11, color: '#fbbf24', accent: '#fef9c3', duration: '3.0s', delay: '0s' },
  { left: '25%', top: '34%', size: 10, color: '#e2e8f0', accent: '#ffffff', duration: '3.6s', delay: '-1.2s' },
  { left: '48%', top: '80%', size: 12, color: '#f59e0b', accent: '#fef08a', duration: '3.3s', delay: '-0.6s' },
  { left: '72%', top: '48%', size: 10, color: '#38bdf8', accent: '#e0f2fe', duration: '3.9s', delay: '-1.8s' },
  { left: '93%', top: '30%', size: 12, color: '#fde047', accent: '#ffffff', duration: '3.1s', delay: '-0.9s' },
];

const NEW_YEAR_FALLING_ITEMS: Array<{
  kind: 'champagne' | 'glass' | 'streamer';
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  color?: string;
}> = [
  { kind: 'champagne', left: '11%', size: 38, duration: '21s', delay: '-3s', opacity: 0.46 },
  { kind: 'streamer', left: '19%', size: 18, duration: '17s', delay: '-8s', opacity: 0.55, color: '#fbbf24' },
  { kind: 'glass', left: '31%', size: 32, duration: '22s', delay: '-12s', opacity: 0.46 },
  { kind: 'streamer', left: '44%', size: 16, duration: '18.5s', delay: '-5s', opacity: 0.52, color: '#e2e8f0' },
  { kind: 'champagne', left: '56%', size: 40, duration: '23s', delay: '-15s', opacity: 0.46 },
  { kind: 'streamer', left: '68%', size: 18, duration: '16.5s', delay: '-10s', opacity: 0.55, color: '#fde047' },
  { kind: 'glass', left: '79%', size: 34, duration: '20s', delay: '-6s', opacity: 0.46 },
  { kind: 'streamer', left: '89%', size: 16, duration: '19s', delay: '-13s', opacity: 0.52, color: '#fbbf24' },
];

/* ============================================================================
 * CONFIGURAÇÕES — PÁSCOA
 * ========================================================================== */

const EASTER_CONFETTI: ConfettiSpec[] = [
  { left: '5%', width: 9, height: 5, shape: 'rect', color: '#c4b5fd', duration: '14s', delay: '0s', opacity: 0.6 },
  { left: '13%', width: 7, height: 7, shape: 'circle', color: '#f9a8d4', duration: '16s', delay: '-4s', opacity: 0.58 },
  { left: '22%', width: 10, height: 4, shape: 'strip', color: '#6ee7b7', duration: '15s', delay: '-8s', opacity: 0.56 },
  { left: '31%', width: 8, height: 8, shape: 'diamond', color: '#fde68a', duration: '17s', delay: '-2s', opacity: 0.6 },
  { left: '41%', width: 9, height: 5, shape: 'rect', color: '#93c5fd', duration: '13.5s', delay: '-10s', opacity: 0.58 },
  { left: '51%', width: 7, height: 7, shape: 'circle', color: '#f9a8d4', duration: '16.5s', delay: '-5s', opacity: 0.6 },
  { left: '61%', width: 11, height: 4, shape: 'strip', color: '#c4b5fd', duration: '14.5s', delay: '-11s', opacity: 0.56 },
  { left: '71%', width: 8, height: 8, shape: 'diamond', color: '#6ee7b7', duration: '15.8s', delay: '-3s', opacity: 0.58 },
  { left: '81%', width: 9, height: 5, shape: 'rect', color: '#fde68a', duration: '14.2s', delay: '-9s', opacity: 0.6 },
  { left: '91%', width: 7, height: 7, shape: 'circle', color: '#a78bfa', duration: '16.2s', delay: '-6s', opacity: 0.58 },
];

const EASTER_FALLING_ITEMS: Array<{
  kind: 'egg' | 'bunny';
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  c1: string;
  c2: string;
  c3?: string;
}> = [
  { kind: 'egg', left: '7%', size: 36, duration: '20s', delay: '-2s', opacity: 0.48, c1: '#c4b5fd', c2: '#fde047', c3: '#ffffff' },
  { kind: 'bunny', left: '19%', size: 44, duration: '23s', delay: '-11s', opacity: 0.46, c1: '#f9a8d4', c2: '#a855f7' },
  { kind: 'egg', left: '32%', size: 34, duration: '19s', delay: '-6s', opacity: 0.46, c1: '#f9a8d4', c2: '#ffffff', c3: '#fde047' },
  { kind: 'egg', left: '46%', size: 38, duration: '22s', delay: '-15s', opacity: 0.48, c1: '#6ee7b7', c2: '#a78bfa', c3: '#ffffff' },
  { kind: 'bunny', left: '60%', size: 46, duration: '24s', delay: '-8s', opacity: 0.46, c1: '#fda4af', c2: '#38bdf8' },
  { kind: 'egg', left: '74%', size: 36, duration: '21s', delay: '-14s', opacity: 0.46, c1: '#fde68a', c2: '#f472b6', c3: '#a855f7' },
  { kind: 'bunny', left: '88%', size: 42, duration: '22.5s', delay: '-4s', opacity: 0.46, c1: '#fbcfe8', c2: '#10b981' },
];

/* ============================================================================
 * CONFIGURAÇÕES — FESTAS JUNINAS & INDEPENDÊNCIA
 * ========================================================================== */

const JUNINA_BALLOONS = [
  { left: '8%', size: 40, c1: '#ef4444', c2: '#facc15', c3: '#3b82f6', duration: '22s', delay: '-2s', opacity: 0.44 },
  { left: '26%', size: 36, c1: '#10b981', c2: '#f59e0b', c3: '#ec4899', duration: '25s', delay: '-12s', opacity: 0.42 },
  { left: '52%', size: 42, c1: '#3b82f6', c2: '#ef4444', c3: '#facc15', duration: '21s', delay: '-7s', opacity: 0.44 },
  { left: '76%', size: 38, c1: '#f97316', c2: '#10b981', c3: '#eab308', duration: '24s', delay: '-16s', opacity: 0.42 },
  { left: '91%', size: 36, c1: '#ec4899', c2: '#facc15', c3: '#0ea5e9', duration: '23s', delay: '-9s', opacity: 0.42 },
];

const JUNINA_FALLING_ITEMS: Array<{
  kind: 'bonfire' | 'bride' | 'hat' | 'corn';
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  ribbonColor?: string;
}> = [
  { kind: 'bonfire', left: '5%', size: 42, duration: '21s', delay: '-3s', opacity: 0.46 },
  { kind: 'hat', left: '16%', size: 48, duration: '19s', delay: '-10s', opacity: 0.46, ribbonColor: '#ef4444' },
  { kind: 'bride', left: '29%', size: 46, duration: '23s', delay: '-5s', opacity: 0.46 },
  { kind: 'corn', left: '41%', size: 36, duration: '20s', delay: '-14s', opacity: 0.44 },
  { kind: 'bonfire', left: '55%', size: 44, duration: '22s', delay: '-8s', opacity: 0.46 },
  { kind: 'hat', left: '67%', size: 46, duration: '20.5s', delay: '-16s', opacity: 0.46, ribbonColor: '#16a34a' },
  { kind: 'bride', left: '80%', size: 44, duration: '24s', delay: '-12s', opacity: 0.46 },
  { kind: 'corn', left: '92%', size: 36, duration: '19.5s', delay: '-6s', opacity: 0.44 },
];

const JUNINA_SPARKS: SequinSpec[] = [
  { left: '12%', top: '30%', size: 10, color: '#f97316', accent: '#fef08a', duration: '3.2s', delay: '0s' },
  { left: '34%', top: '74%', size: 9, color: '#facc15', accent: '#ffffff', duration: '3.8s', delay: '-1.4s' },
  { left: '58%', top: '26%', size: 11, color: '#ef4444', accent: '#fed7aa', duration: '3.4s', delay: '-0.8s' },
  { left: '82%', top: '68%', size: 10, color: '#f59e0b', accent: '#fef9c3', duration: '3.6s', delay: '-2.1s' },
];

const JUNINA_CONFETTI: ConfettiSpec[] = [
  { left: '6%', width: 9, height: 5, shape: 'rect', color: '#ef4444', duration: '14s', delay: '0s', opacity: 0.56 },
  { left: '19%', width: 8, height: 8, shape: 'diamond', color: '#f59e0b', duration: '16s', delay: '-5s', opacity: 0.55 },
  { left: '34%', width: 7, height: 7, shape: 'circle', color: '#10b981', duration: '15s', delay: '-9s', opacity: 0.56 },
  { left: '49%', width: 10, height: 4, shape: 'strip', color: '#3b82f6', duration: '13.5s', delay: '-3s', opacity: 0.55 },
  { left: '64%', width: 8, height: 8, shape: 'diamond', color: '#ec4899', duration: '16.5s', delay: '-11s', opacity: 0.55 },
  { left: '79%', width: 9, height: 5, shape: 'rect', color: '#eab308', duration: '14.5s', delay: '-7s', opacity: 0.56 },
  { left: '93%', width: 7, height: 7, shape: 'circle', color: '#ef4444', duration: '15.5s', delay: '-2s', opacity: 0.55 },
];

const INDEPENDENCIA_CONFETTI: ConfettiSpec[] = [
  { left: '6%', width: 10, height: 5, shape: 'rect', color: '#16a34a', duration: '13.5s', delay: '0s', opacity: 0.6 },
  { left: '15%', width: 8, height: 8, shape: 'diamond', color: '#facc15', duration: '15.5s', delay: '-4s', opacity: 0.6 },
  { left: '26%', width: 7, height: 7, shape: 'circle', color: '#1d4ed8', duration: '16.5s', delay: '-8s', opacity: 0.58 },
  { left: '38%', width: 11, height: 4, shape: 'strip', color: '#22c55e', duration: '14s', delay: '-2s', opacity: 0.6 },
  { left: '50%', width: 8, height: 8, shape: 'diamond', color: '#facc15', duration: '15s', delay: '-10s', opacity: 0.6 },
  { left: '62%', width: 9, height: 5, shape: 'rect', color: '#2563eb', duration: '14.5s', delay: '-6s', opacity: 0.58 },
  { left: '75%', width: 7, height: 7, shape: 'circle', color: '#16a34a', duration: '16s', delay: '-12s', opacity: 0.6 },
  { left: '87%', width: 11, height: 4, shape: 'strip', color: '#facc15', duration: '13.8s', delay: '-3s', opacity: 0.6 },
  { left: '95%', width: 8, height: 8, shape: 'diamond', color: '#1d4ed8', duration: '15.2s', delay: '-9s', opacity: 0.58 },
];

const INDEPENDENCIA_FLAGS = [
  { left: '12%', size: 42, duration: '21s', delay: '-3s', opacity: 0.42 },
  { left: '36%', size: 38, duration: '24s', delay: '-13s', opacity: 0.4 },
  { left: '64%', size: 44, duration: '22s', delay: '-8s', opacity: 0.42 },
  { left: '86%', size: 40, duration: '23s', delay: '-16s', opacity: 0.4 },
];

const INDEPENDENCIA_BALLOONS = [
  { left: '6%', size: 38, color: '#16a34a', highlight: '#86efac', duration: '20s', delay: '-1s', opacity: 0.45 },
  { left: '23%', size: 42, color: '#eab308', highlight: '#fef9c3', duration: '23s', delay: '-10s', opacity: 0.45 },
  { left: '46%', size: 36, color: '#16a34a', highlight: '#bbf7d0', duration: '21.5s', delay: '-6s', opacity: 0.44 },
  { left: '57%', size: 44, color: '#facc15', highlight: '#ffffff', duration: '24s', delay: '-15s', opacity: 0.45 },
  { left: '75%', size: 38, color: '#15803d', highlight: '#86efac', duration: '19.5s', delay: '-12s', opacity: 0.45 },
  { left: '92%', size: 40, color: '#eab308', highlight: '#fef08a', duration: '22.5s', delay: '-4s', opacity: 0.45 },
];

/* ============================================================================
 * HELPERS DE RENDERIZAÇÃO
 * ========================================================================== */

const ConfettiLayer: React.FC<{ items: ConfettiSpec[]; prefix: string }> = ({ items, prefix }) => (
  <>
    {items.map((conf, idx) => (
      <span
        key={`${prefix}-${idx}`}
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
);

const SequinLayer: React.FC<{ items: SequinSpec[]; prefix: string }> = ({ items, prefix }) => (
  <>
    {items.map((seq, idx) => (
      <span
        key={`${prefix}-${idx}`}
        className="gio-seasonal-fall absolute top-0 rounded-full"
        style={{
          left: seq.left,
          width: `${seq.size}px`,
          height: `${seq.size}px`,
          opacity: 0.62,
          background: `radial-gradient(circle at 32% 32%, #ffffff 0%, ${seq.accent} 34%, ${seq.color} 78%, rgba(0,0,0,0.22) 100%)`,
          boxShadow: `0 0 8px ${seq.color}88, inset 0 0 2px rgba(255,255,255,0.9)`,
          animationDuration: `${14 + (idx % 6) * 1.6}s`,
          animationDelay: `-${(idx * 2.3) % 16}s`,
        }}
      >
        <span className="absolute left-1/2 top-1/2 h-[2.5px] w-[2.5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-900/35" />
      </span>
    ))}
  </>
);

/**
 * Camada de decoração sazonal detalhada (100% `pointer-events-none` e oculta na impressão SEIOP).
 * Todos os elementos visuais ficam estritamente no background (`z-[1]`), atrás do chat e dos cards.
 */
export const SeasonalDecorations: React.FC<SeasonalDecorationsProps> = ({ theme }) => {
  if (!theme) return null;

  return (
    <>
      {/* Bandeirinhas juninas no topo da tela apenas para Festas Juninas */}
      {theme.id === 'junina' && (
        <div
          aria-hidden="true"
          className="nao-imprimir pointer-events-none fixed inset-x-0 top-0 z-[45] h-10 overflow-hidden select-none"
        >
          <svg className="h-full w-full opacity-90" aria-hidden="true">
            <defs>
              <pattern id="gio-junina-top" width="216" height="40" patternUnits="userSpaceOnUse">
                {/* Cordão junino levemente curvado */}
                <path
                  d="M0 3 Q 54 8, 108 3 T 216 3"
                  fill="none"
                  stroke="#fef08a"
                  strokeWidth="1.6"
                  strokeOpacity="0.85"
                />
                {BUNTING_COLORS_JUNINA.map((fill, idx) => {
                  const x = idx * 36;
                  const topY = 4 + (idx % 3 === 1 ? 2 : 0);
                  return (
                    <polygon
                      key={idx}
                      points={`${x + 2},${topY} ${x + 34},${topY} ${x + 32},${topY + 29} ${x + 18},${topY + 21} ${x + 4},${topY + 29}`}
                      fill={fill}
                      fillOpacity="0.86"
                      stroke="#ffffff"
                      strokeWidth="0.9"
                      strokeOpacity="0.45"
                    />
                  );
                })}
              </pattern>
            </defs>
            <rect width="100%" height="40" fill="url(#gio-junina-top)" />
          </svg>
        </div>
      )}

      <div
        aria-hidden="true"
        className="nao-imprimir pointer-events-none fixed inset-0 z-[1] overflow-hidden select-none"
      >
      {/* Faixa superior temática ultrafina (3px) no background */}
      <div
        className="absolute inset-x-0 top-0 h-[3px] opacity-90"
        style={{ background: theme.accentGradient }}
      />

      {/* ======================== NATAL ======================== */}
      {theme.id === 'natal' && (
        <>
          <SequinLayer items={NATAL_SPARKLES} prefix="natal-spark" />

          {NATAL_FALLING_ITEMS.map((item, idx) => (
            <div
              key={`natal-item-${idx}`}
              className="gio-seasonal-fall absolute top-0"
              style={{
                left: item.left,
                opacity: item.opacity,
                animationDuration: item.duration,
                animationDelay: item.delay,
              }}
            >
              {item.kind === 'santa' && <SantaSvg size={item.size} />}
              {item.kind === 'tree' && <ChristmasTreeSvg size={item.size} />}
              {item.kind === 'gift' && (
                <ChristmasGiftSvg
                  size={item.size}
                  boxColor={item.c1 ?? '#dc2626'}
                  ribbonColor={item.c2 ?? '#facc15'}
                />
              )}
              {item.kind === 'ornament' && (
                <ChristmasOrnamentSvg
                  size={item.size}
                  color={item.c1 ?? '#dc2626'}
                  accent={item.c2 ?? '#fde047'}
                />
              )}
            </div>
          ))}

          {NATAL_SNOWFLAKES.map((sf, idx) => (
            <span
              key={`snow-${idx}`}
              className="gio-seasonal-fall absolute top-0"
              style={{
                left: sf.left,
                fontSize: sf.size,
                color: sf.color,
                opacity: sf.opacity,
                animationDuration: sf.duration,
                animationDelay: sf.delay,
                textShadow: '0 1px 4px rgba(0, 0, 0, 0.2)',
              }}
            >
              {sf.symbol}
            </span>
          ))}
        </>
      )}

      {/* ======================== ANO NOVO ======================== */}
      {theme.id === 'ano_novo' && (
        <>
          <SequinLayer items={NEW_YEAR_SEQUINS} prefix="ny-seq" />

          {NEW_YEAR_FIREWORKS.map((fw, idx) => (
            <div
              key={`fw-${idx}`}
              className="gio-seasonal-fall absolute top-0"
              style={{
                left: fw.left,
                opacity: fw.opacity,
                animationDuration: fw.duration,
                animationDelay: fw.delay,
              }}
            >
              <FireworkBurstSvg size={fw.size} color={fw.color} />
            </div>
          ))}

          {NEW_YEAR_BALLOONS.map((b, idx) => (
            <div
              key={`ny-balloon-${idx}`}
              className="gio-seasonal-fall absolute top-0"
              style={{
                left: b.left,
                opacity: b.opacity,
                animationDuration: b.duration,
                animationDelay: b.delay,
              }}
            >
              <NewYearBalloonSvg size={b.size} color={b.color} highlight={b.highlight} />
            </div>
          ))}

          {NEW_YEAR_FALLING_ITEMS.map((item, idx) => (
            <div
              key={`ny-fall-${idx}`}
              className="gio-seasonal-fall absolute top-0"
              style={{
                left: item.left,
                opacity: item.opacity,
                animationDuration: item.duration,
                animationDelay: item.delay,
              }}
            >
              {item.kind === 'champagne' && <NewYearChampagneSvg size={item.size} />}
              {item.kind === 'glass' && <NewYearGlassSvg size={item.size} />}
              {item.kind === 'streamer' && (
                <StreamerSvg color={item.color ?? '#fbbf24'} width={item.size} />
              )}
            </div>
          ))}

          <ConfettiLayer items={NEW_YEAR_CONFETTI} prefix="ny-conf" />
        </>
      )}

      {/* ======================== CARNAVAL ======================== */}
      {theme.id === 'carnaval' && (
        <>
          <SequinLayer items={CARNAVAL_SEQUINS} prefix="carn-seq" />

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

          {CARNAVAL_DANCERS.map((dancer, idx) => (
            <div
              key={`dancer-${idx}`}
              className="gio-seasonal-fall absolute top-0"
              style={{
                left: dancer.left,
                opacity: dancer.opacity,
                animationDuration: dancer.duration,
                animationDelay: dancer.delay,
              }}
            >
              {dancer.kind === 'passista' ? (
                <CarnivalPassistaSvg
                  size={dancer.size}
                  featherPrimary={dancer.c1}
                  featherSecondary={dancer.c2}
                  costumeColor={dancer.c3 ?? '#ec4899'}
                />
              ) : (
                <CarnivalSambistaSvg
                  size={dancer.size}
                  accentColor={dancer.c1}
                  pantsColor={dancer.c2}
                />
              )}
            </div>
          ))}

          <ConfettiLayer items={CARNAVAL_CONFETTI} prefix="carn-conf" />
        </>
      )}

      {/* ======================== PÁSCOA ======================== */}
      {theme.id === 'pascoa' && (
        <>
          {EASTER_FALLING_ITEMS.map((item, idx) => (
            <div
              key={`easter-item-${idx}`}
              className="gio-seasonal-fall absolute top-0"
              style={{
                left: item.left,
                opacity: item.opacity,
                animationDuration: item.duration,
                animationDelay: item.delay,
              }}
            >
              {item.kind === 'egg' ? (
                <EasterEggSvg
                  size={item.size}
                  base={item.c1}
                  stripe={item.c2}
                  dot={item.c3 ?? '#ffffff'}
                />
              ) : (
                <EasterBunnySvg size={item.size} earInner={item.c1} bowColor={item.c2} />
              )}
            </div>
          ))}

          <ConfettiLayer items={EASTER_CONFETTI} prefix="easter-conf" />
        </>
      )}

      {/* ======================== FESTAS JUNINAS ======================== */}
      {theme.id === 'junina' && (
        <>
          <SequinLayer items={JUNINA_SPARKS} prefix="junina-spark" />

          {JUNINA_BALLOONS.map((b, idx) => (
            <div
              key={`junina-balloon-${idx}`}
              className="gio-seasonal-fall absolute top-0"
              style={{
                left: b.left,
                opacity: b.opacity,
                animationDuration: b.duration,
                animationDelay: b.delay,
              }}
            >
              <JuninaBalloonSvg size={b.size} c1={b.c1} c2={b.c2} c3={b.c3} />
            </div>
          ))}

          {JUNINA_FALLING_ITEMS.map((item, idx) => (
            <div
              key={`junina-item-${idx}`}
              className="gio-seasonal-fall absolute top-0"
              style={{
                left: item.left,
                opacity: item.opacity,
                animationDuration: item.duration,
                animationDelay: item.delay,
              }}
            >
              {item.kind === 'bonfire' && <JuninaBonfireSvg size={item.size} />}
              {item.kind === 'bride' && <JuninaBrideSvg size={item.size} />}
              {item.kind === 'hat' && (
                <JuninaStrawHatSvg size={item.size} ribbonColor={item.ribbonColor ?? '#ef4444'} />
              )}
              {item.kind === 'corn' && <JuninaCornSvg size={item.size} />}
            </div>
          ))}

          <ConfettiLayer items={JUNINA_CONFETTI} prefix="junina-conf" />
        </>
      )}

      {/* ======================== INDEPENDÊNCIA ======================== */}
      {theme.id === 'independencia' && (
        <>
          {INDEPENDENCIA_FLAGS.map((flag, idx) => (
            <div
              key={`ind-flag-${idx}`}
              className="gio-seasonal-fall absolute top-0"
              style={{
                left: flag.left,
                opacity: flag.opacity,
                animationDuration: flag.duration,
                animationDelay: flag.delay,
              }}
            >
              <BrazilRibbonSvg size={flag.size} />
            </div>
          ))}

          {INDEPENDENCIA_BALLOONS.map((b, idx) => (
            <div
              key={`ind-balloon-${idx}`}
              className="gio-seasonal-fall absolute top-0"
              style={{
                left: b.left,
                opacity: b.opacity,
                animationDuration: b.duration,
                animationDelay: b.delay,
              }}
            >
              <NewYearBalloonSvg size={b.size} color={b.color} highlight={b.highlight} />
            </div>
          ))}

          <ConfettiLayer items={INDEPENDENCIA_CONFETTI} prefix="ind-conf" />
        </>
      )}
      </div>
    </>
  );
};
