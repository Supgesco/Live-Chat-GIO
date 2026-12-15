export type SeasonalThemeId =
  | 'natal'
  | 'ano_novo'
  | 'carnaval'
  | 'pascoa'
  | 'junina'
  | 'independencia';

export type SeasonalMode = 'auto' | 'off' | SeasonalThemeId;

export interface SeasonalThemeConfig {
  id: SeasonalThemeId;
  name: string;
  greeting: string;
  periodLabel: string;
  icon: string;
  accentGradient: string;
  badgeClass: string;
  particleSymbols: string[];
  particleColors: string[];
  animationStyle: 'fall' | 'float';
}

export const SEASONAL_STORAGE_KEY = 'gio_empresas_seasonal_mode';

export const SEASONAL_THEMES: Record<SeasonalThemeId, SeasonalThemeConfig> = {
  ano_novo: {
    id: 'ano_novo',
    name: 'Ano Novo',
    greeting: 'Feliz Ano Novo!',
    periodLabel: '29 dez – 6 jan',
    icon: 'bi-stars',
    accentGradient: 'linear-gradient(90deg, #f59e0b 0%, #fde68a 35%, #38bdf8 70%, #f59e0b 100%)',
    badgeClass: 'bg-amber-400/20 text-amber-100 border-amber-300/40',
    particleSymbols: ['✦', '✧', '★', '•'],
    particleColors: ['#fde68a', '#fbbf24', '#bae6fd', '#ffffff'],
    animationStyle: 'float',
  },
  carnaval: {
    id: 'carnaval',
    name: 'Carnaval',
    greeting: 'Bom Carnaval!',
    periodLabel: 'Data móvel (fev/mar)',
    icon: 'bi-music-note-beamed',
    accentGradient:
      'linear-gradient(90deg, #a855f7 0%, #ec4899 28%, #f59e0b 55%, #10b981 80%, #0ea5e9 100%)',
    badgeClass: 'bg-fuchsia-400/20 text-fuchsia-100 border-fuchsia-300/40',
    particleSymbols: ['●', '◆', '▲', '✦'],
    particleColors: ['#c084fc', '#f472b6', '#fbbf24', '#34d399', '#38bdf8'],
    animationStyle: 'fall',
  },
  pascoa: {
    id: 'pascoa',
    name: 'Páscoa',
    greeting: 'Feliz Páscoa!',
    periodLabel: 'Semana Santa (mar/abr)',
    icon: 'bi-flower1',
    accentGradient: 'linear-gradient(90deg, #a78bfa 0%, #f9a8d4 35%, #fde68a 70%, #6ee7b7 100%)',
    badgeClass: 'bg-violet-400/20 text-violet-100 border-violet-300/40',
    particleSymbols: ['✿', '❀', '✦', '•'],
    particleColors: ['#c4b5fd', '#f9a8d4', '#fde68a', '#6ee7b7'],
    animationStyle: 'float',
  },
  junina: {
    id: 'junina',
    name: 'Festas Juninas',
    greeting: 'Boas Festas Juninas!',
    periodLabel: '10 jun – 30 jun',
    icon: 'bi-fire',
    accentGradient: 'linear-gradient(90deg, #ef4444 0%, #f59e0b 33%, #10b981 66%, #3b82f6 100%)',
    badgeClass: 'bg-orange-400/20 text-orange-100 border-orange-300/40',
    particleSymbols: ['◆', '★', '✦', '•'],
    particleColors: ['#f87171', '#fbbf24', '#34d399', '#60a5fa'],
    animationStyle: 'float',
  },
  independencia: {
    id: 'independencia',
    name: 'Independência do Brasil',
    greeting: '7 de Setembro · Brasil',
    periodLabel: '5 set – 8 set',
    icon: 'bi-flag-fill',
    accentGradient: 'linear-gradient(90deg, #16a34a 0%, #facc15 50%, #1d4ed8 100%)',
    badgeClass: 'bg-emerald-400/20 text-emerald-100 border-emerald-300/40',
    particleSymbols: ['★', '◆', '•'],
    particleColors: ['#22c55e', '#facc15', '#3b82f6'],
    animationStyle: 'float',
  },
  natal: {
    id: 'natal',
    name: 'Natal',
    greeting: 'Feliz Natal & Boas Festas!',
    periodLabel: '1 dez – 28 dez',
    icon: 'bi-snow2',
    accentGradient: 'linear-gradient(90deg, #dc2626 0%, #16a34a 35%, #f59e0b 68%, #dc2626 100%)',
    badgeClass: 'bg-red-500/25 text-amber-100 border-amber-300/40',
    particleSymbols: ['❄', '❅', '✦', '•'],
    particleColors: ['#e0f2fe', '#ffffff', '#fde68a', '#bae6fd'],
    animationStyle: 'fall',
  },
};

export const SEASONAL_THEME_LIST: SeasonalThemeConfig[] = [
  SEASONAL_THEMES.natal,
  SEASONAL_THEMES.ano_novo,
  SEASONAL_THEMES.carnaval,
  SEASONAL_THEMES.pascoa,
  SEASONAL_THEMES.junina,
  SEASONAL_THEMES.independencia,
];

/**
 * Calcula o Domingo de Páscoa para qualquer ano gregoriano (algoritmo Meeus/Jones/Butcher).
 */
export function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3 = Março, 4 = Abril
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function addDays(base: Date, days: number): Date {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

function isWithinDateRange(target: Date, start: Date, end: Date): boolean {
  const t = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const s = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
  const e = new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime();
  return t >= s && t <= e;
}

/**
 * Detecta automaticamente a festa/feriado ativo para a data informada (padrão: hoje).
 */
export function detectCalendarSeasonalTheme(now: Date = new Date()): SeasonalThemeId | null {
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 1..12
  const day = now.getDate();

  // Ano Novo: 29 dez a 6 jan
  if ((month === 12 && day >= 29) || (month === 1 && day <= 6)) {
    return 'ano_novo';
  }

  // Natal: 1 dez a 28 dez
  if (month === 12 && day >= 1 && day <= 28) {
    return 'natal';
  }

  // Datas móveis (Carnaval e Páscoa)
  const easter = getEasterSunday(year);
  const carnavalStart = addDays(easter, -51); // Sexta de Carnaval
  const carnavalEnd = addDays(easter, -46); // Quarta-feira de Cinzas
  if (isWithinDateRange(now, carnavalStart, carnavalEnd)) {
    return 'carnaval';
  }

  const pascoaStart = addDays(easter, -7); // Domingo de Ramos
  const pascoaEnd = addDays(easter, 1); // Segunda pós-Páscoa
  if (isWithinDateRange(now, pascoaStart, pascoaEnd)) {
    return 'pascoa';
  }

  // Festas Juninas: 10 jun a 30 jun
  if (month === 6 && day >= 10 && day <= 30) {
    return 'junina';
  }

  // Independência do Brasil: 5 set a 8 set
  if (month === 9 && day >= 5 && day <= 8) {
    return 'independencia';
  }

  return null;
}

export function loadSeasonalMode(): SeasonalMode {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = localStorage.getItem(SEASONAL_STORAGE_KEY);
    if (
      raw === 'auto' ||
      raw === 'off' ||
      (raw && raw in SEASONAL_THEMES)
    ) {
      return raw as SeasonalMode;
    }
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

export function saveSeasonalMode(mode: SeasonalMode): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SEASONAL_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

export function resolveActiveSeasonalTheme(
  mode: SeasonalMode,
  now: Date = new Date()
): SeasonalThemeConfig | null {
  if (mode === 'off') return null;
  const id = mode === 'auto' ? detectCalendarSeasonalTheme(now) : mode;
  return id ? SEASONAL_THEMES[id] : null;
}
