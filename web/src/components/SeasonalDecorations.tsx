import React from 'react';
import type { SeasonalThemeConfig } from '@/constants/seasonalThemes';
import {
  BrazilRibbonSvg,
  CarnivalMaskSvg,
  ChristmasGiftSvg,
  ChristmasOrnamentSvg,
  ChristmasTopGarlandSvg,
  ChristmasTreeSvg,
  EasterBunnySvg,
  EasterEggSvg,
  EasterTopGarlandSvg,
  FireworkBurstSvg,
  JuninaBalloonSvg,
  JuninaBonfireSvg,
  JuninaBrideSvg,
  JuninaCornSvg,
  JuninaStrawHatSvg,
  NewYearBalloonSvg,
  NewYearTopStreamersSvg,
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

const CARNAVAL_HANGING_SPIRALS = [
  { x: 45, width: 34, loops: 4, loopHeight: 28, front: '#34d399', back: '#047857', duration: '7.5s', delay: '0s' },
  { x: 160, width: 42, loops: 4, loopHeight: 32, front: '#fbbf24', back: '#d97706', duration: '8.2s', delay: '-2s' },
  { x: 300, width: 46, loops: 5, loopHeight: 30, front: '#f97316', back: '#c2410c', duration: '9.0s', delay: '-4s' },
  { x: 465, width: 52, loops: 4, loopHeight: 34, front: '#4ade80', back: '#15803d', duration: '8.6s', delay: '-1.2s' },
  { x: 645, width: 38, loops: 4, loopHeight: 29, front: '#fb7185', back: '#be123c', duration: '7.8s', delay: '-3.4s' },
  { x: 810, width: 44, loops: 5, loopHeight: 30, front: '#fbbf24', back: '#b45309', duration: '8.8s', delay: '-0.8s' },
  { x: 965, width: 40, loops: 4, loopHeight: 31, front: '#2dd4bf', back: '#0f766e', duration: '8.0s', delay: '-2.7s' },
  { x: 1125, width: 44, loops: 4, loopHeight: 30, front: '#f97316', back: '#c2410c', duration: '9.2s', delay: '-5s' },
];

const CARNAVAL_THIN_RIBBONS = [
  { x: 98, height: 155, color: '#14b8a6' },
  { x: 230, height: 145, color: '#f43f5e' },
  { x: 378, height: 165, color: '#facc15' },
  { x: 560, height: 140, color: '#f59e0b' },
  { x: 725, height: 170, color: '#2dd4bf' },
  { x: 890, height: 150, color: '#fb7185' },
  { x: 1050, height: 160, color: '#4ade80' },
];

const CARNAVAL_TOP_STARS = [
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

const CARNAVAL_TOP_DOTS = [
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

const CARNAVAL_STREAMERS = [
  { left: '9%', color: '#ec4899', width: 20, duration: '17s', delay: '-2s', opacity: 0.45 },
  { left: '25%', color: '#facc15', width: 18, duration: '20s', delay: '-9s', opacity: 0.42 },
  { left: '44%', color: '#a855f7', width: 22, duration: '18.5s', delay: '-5s', opacity: 0.4 },
  { left: '63%', color: '#10b981', width: 18, duration: '21s', delay: '-13s', opacity: 0.42 },
  { left: '81%', color: '#0ea5e9', width: 20, duration: '16.5s', delay: '-7s', opacity: 0.45 },
  { left: '93%', color: '#f97316', width: 18, duration: '19s', delay: '-11s', opacity: 0.42 },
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
  { left: '12%', top: '24%', size: 58, color: '#fbbf24', duration: '3.6s', delay: '0s' },
  { left: '34%', top: '72%', size: 50, color: '#38bdf8', duration: '4.2s', delay: '-1.5s' },
  { left: '66%', top: '22%', size: 62, color: '#fde047', duration: '3.8s', delay: '-0.9s' },
  { left: '84%', top: '68%', size: 54, color: '#f59e0b', duration: '4.0s', delay: '-2.2s' },
];

const NEW_YEAR_SEQUINS: SequinSpec[] = [
  { left: '8%', top: '52%', size: 11, color: '#fbbf24', accent: '#fef9c3', duration: '3.0s', delay: '0s' },
  { left: '25%', top: '34%', size: 10, color: '#e2e8f0', accent: '#ffffff', duration: '3.6s', delay: '-1.2s' },
  { left: '48%', top: '80%', size: 12, color: '#f59e0b', accent: '#fef08a', duration: '3.3s', delay: '-0.6s' },
  { left: '72%', top: '48%', size: 10, color: '#38bdf8', accent: '#e0f2fe', duration: '3.9s', delay: '-1.8s' },
  { left: '93%', top: '30%', size: 12, color: '#fde047', accent: '#ffffff', duration: '3.1s', delay: '-0.9s' },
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
        <span className="absolute left-1/2 top-1/2 h-[2.5px] w-[2.5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-900/35" />
      </span>
    ))}
  </>
);

const CarnivalTopStreamersSvg: React.FC = () => (
  <svg
    viewBox="0 0 1200 185"
    preserveAspectRatio="xMidYMin slice"
    className="pointer-events-none absolute inset-x-0 top-0 h-[145px] w-full opacity-75 sm:h-[175px]"
  >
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
                <path
                  d={`M ${sp.x + half} ${yMid} C ${sp.x + half} ${yMid + 8}, ${sp.x - half} ${y1 - 6}, ${sp.x - half} ${y1} L ${sp.x - half} ${y1 + ribbonThickness} C ${sp.x - half} ${y1 + ribbonThickness - 6}, ${sp.x + half} ${yMid + ribbonThickness + 8}, ${sp.x + half} ${yMid + ribbonThickness} Z`}
                  fill={sp.back}
                  fillOpacity="0.86"
                />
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

    {CARNAVAL_TOP_STARS.map((st, idx) => (
      <polygon
        key={`star-${idx}`}
        points="0,-10 2.9,-3.2 10,-3.2 4.3,1.2 6.4,8.2 0,4 -6.4,8.2 -4.3,1.2 -10,-3.2 -2.9,-3.2"
        fill={st.color}
        fillOpacity="0.9"
        transform={`translate(${st.x}, ${st.y}) scale(${st.scale})`}
      />
    ))}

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

/**
 * Camada de decoração sazonal detalhada (100% `pointer-events-none` e oculta na impressão SEIOP).
 * Todos os elementos visuais ficam estritamente no background (`z-[1]`), atrás do chat e dos cards.
 */
export const SeasonalDecorations: React.FC<SeasonalDecorationsProps> = ({ theme }) => {
  if (!theme) return null;

  return (
    <>
      {/* Detalhe discreto na borda superior: bandeirinhas (Festas Juninas) ou serpentinas (Carnaval) */}
      {theme.id === 'junina' && (
        <div
          aria-hidden="true"
          className="nao-imprimir pointer-events-none fixed inset-x-0 top-0 z-[45] h-5 overflow-hidden select-none"
        >
          <svg
            viewBox="0 0 1200 22"
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-0 h-4 w-full opacity-80"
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
        </div>
      )}

      {theme.id === 'carnaval' && (
        <div
          aria-hidden="true"
          className="nao-imprimir pointer-events-none fixed inset-x-0 top-0 z-[45] h-8 overflow-hidden select-none"
        >
          <svg
            viewBox="0 0 1200 32"
            preserveAspectRatio="xMidYMin slice"
            className="absolute inset-x-0 top-0 h-8 w-full opacity-90"
          >
            {/* Serpentinas espirais e onduladas penduradas da borda superior */}
            {Array.from({ length: 24 }).map((_, idx) => {
              const x = 22 + idx * 50;
              const palette = [
                { front: '#fbbf24', back: '#d97706' },
                { front: '#f97316', back: '#c2410c' },
                { front: '#34d399', back: '#047857' },
                { front: '#ec4899', back: '#be185d' },
                { front: '#38bdf8', back: '#0369a1' },
                { front: '#a855f7', back: '#7e22ce' },
              ];
              const { front, back } = palette[idx % palette.length];
              const isSpiral = idx % 2 === 0;
              if (isSpiral) {
                return (
                  <g key={`top-serp-${idx}`}>
                    <path
                      d={`M ${x - 7} 0 C ${x - 7} 4, ${x + 7} 6, ${x + 7} 9 L ${x + 7} 13 C ${x + 7} 10, ${x - 7} 8, ${x - 7} 4 Z`}
                      fill={front}
                    />
                    <path
                      d={`M ${x + 7} 9 C ${x + 7} 13, ${x - 7} 15, ${x - 7} 18 L ${x - 7} 22 C ${x - 7} 19, ${x + 7} 17, ${x + 7} 13 Z`}
                      fill={back}
                      fillOpacity="0.88"
                    />
                    <path
                      d={`M ${x - 7} 18 C ${x - 7} 22, ${x + 6} 24, ${x + 6} 27 L ${x + 6} 30 C ${x + 6} 27, ${x - 7} 25, ${x - 7} 22 Z`}
                      fill={front}
                    />
                  </g>
                );
              }
              return (
                <path
                  key={`top-serp-${idx}`}
                  d={`M ${x} 0 C ${x + 9} 7, ${x - 9} 14, ${x + 6} 21 C ${x - 5} 25, ${x + 4} 28, ${x} 31`}
                  fill="none"
                  stroke={front}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeOpacity="0.9"
                />
              );
            })}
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
          <ChristmasTopGarlandSvg />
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
          <NewYearTopStreamersSvg />
          <SequinLayer items={NEW_YEAR_SEQUINS} prefix="ny-seq" />

          {NEW_YEAR_FIREWORKS.map((fw, idx) => (
            <div
              key={`fw-${idx}`}
              className="gio-carnaval-sequin absolute"
              style={{
                left: fw.left,
                top: fw.top,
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
              className="gio-seasonal-float absolute top-0"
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

          <ConfettiLayer items={NEW_YEAR_CONFETTI} prefix="ny-conf" />
        </>
      )}

      {/* ======================== CARNAVAL ======================== */}
      {theme.id === 'carnaval' && (
        <>
          <CarnivalTopStreamersSvg />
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
              <StreamerSvg color={st.color} width={st.width} />
            </span>
          ))}

          <ConfettiLayer items={CARNAVAL_CONFETTI} prefix="carn-conf" />
        </>
      )}

      {/* ======================== PÁSCOA ======================== */}
      {theme.id === 'pascoa' && (
        <>
          <EasterTopGarlandSvg />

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
              className="gio-seasonal-float absolute top-0"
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

          <ConfettiLayer items={INDEPENDENCIA_CONFETTI} prefix="ind-conf" />
        </>
      )}
      </div>
    </>
  );
};
