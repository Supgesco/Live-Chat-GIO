import React from 'react';
import type { SeasonalThemeId } from '@/constants/seasonalThemes';

/* ============================================================================
 * MINI DECORAÇÃO NA LOGO — Todos os temas no mesmo viewBox="0 0 254 116" do
 * LogoGioEmpresas.svg (centro do "O" em 199, 58; borda externa em raio 54.4;
 * apoio em raio 58, acima da linha central do "O", levemente caído à direita).
 * ========================================================================== */

export const SeasonalLogoBadge: React.FC<{
  themeId: SeasonalThemeId | null | undefined;
  size?: number;
}> = ({ themeId }) => {
  if (!themeId) return null;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 254 116"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible select-none drop-shadow-[0_1.5px_2.5px_rgba(15,23,42,0.34)]"
    >
      {/* ======================== NATAL ======================== */}
      {themeId === 'natal' && (
        <>
          <defs>
            <radialGradient id="gio-santa-hat-red" cx="34%" cy="26%" r="74%">
              <stop offset="0%" stopColor="#fb7185" />
              <stop offset="38%" stopColor="#e11d48" />
              <stop offset="82%" stopColor="#be123c" />
              <stop offset="100%" stopColor="#881337" />
            </radialGradient>
            <linearGradient id="gio-santa-hat-fur" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="55%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
          </defs>

          <path
            d="M 192 -1 C 204 -32, 242 -33, 260 -9 C 266 -1, 267 8, 262 16 C 251 14, 228 7, 192 -1 Z"
            fill="url(#gio-santa-hat-red)"
            stroke="#9f1239"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M 204 -12 C 215 -24, 234 -25, 248 -14"
            fill="none"
            stroke="#fecdd3"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeOpacity="0.65"
          />
          <path
            d="M 236 -9 C 246 -5, 253 1, 257 9"
            fill="none"
            stroke="#881337"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeOpacity="0.38"
          />
          <path
            d="M 190.9 0.6 A 58 58 0 0 1 250.2 30.8"
            fill="none"
            stroke="#94a3b8"
            strokeWidth="17.5"
            strokeLinecap="round"
            strokeOpacity="0.58"
          />
          <path
            d="M 190.9 0.6 A 58 58 0 0 1 250.2 30.8"
            fill="none"
            stroke="url(#gio-santa-hat-fur)"
            strokeWidth="14.5"
            strokeLinecap="round"
          />
          <path
            d="M 190.9 0.6 A 58 58 0 0 1 250.2 30.8"
            fill="none"
            stroke="#ffffff"
            strokeWidth="6.8"
            strokeLinecap="round"
            strokeOpacity="0.92"
          />
          <circle
            cx="265"
            cy="13"
            r="10.2"
            fill="url(#gio-santa-hat-fur)"
            stroke="#94a3b8"
            strokeWidth="2.2"
          />
          <circle cx="262" cy="10" r="3.4" fill="#ffffff" fillOpacity="0.95" />
        </>
      )}

      {/* ======================== ANO NOVO ======================== */}
      {themeId === 'ano_novo' && (
        <>
          <defs>
            <linearGradient id="gio-ny-hat-gold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="45%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>

          {/* Chapeuzinho de festa dourado inclinado sobre o arco superior direito do "O" */}
          <g transform="translate(226, 9) rotate(28)">
            <path
              d="M -26 6 L 0 -42 L 26 6 Q 0 14, -26 6 Z"
              fill="url(#gio-ny-hat-gold)"
              stroke="#92400e"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M -17 -10 Q 0 -4, 17 -10" fill="none" stroke="#fef9c3" strokeWidth="4" strokeLinecap="round" />
            <path d="M -10 -24 Q 0 -19, 10 -24" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" strokeOpacity="0.85" />
            <path
              d="M -28 6 Q 0 15, 28 6"
              fill="none"
              stroke="#94a3b8"
              strokeWidth="10"
              strokeLinecap="round"
              strokeOpacity="0.55"
            />
            <path
              d="M -28 6 Q 0 15, 28 6"
              fill="none"
              stroke="#f8fafc"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            <polygon
              points="0,-54 3.4,-45.5 12.5,-45.5 5.2,-40 8,-31.5 0,-36.8 -8,-31.5 -5.2,-40 -12.5,-45.5 -3.4,-45.5"
              fill="#fde047"
              stroke="#b45309"
              strokeWidth="1.8"
            />
          </g>
        </>
      )}

      {/* ======================== CARNAVAL ======================== */}
      {themeId === 'carnaval' && (
        <>
          <defs>
            <linearGradient id="gio-carn-logo-purple" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#7e22ce" />
              <stop offset="55%" stopColor="#4c1d95" />
              <stop offset="100%" stopColor="#86198f" />
            </linearGradient>
          </defs>

          {/* Máscara veneziana com plumas apoiada no arco superior direito do "O" */}
          <g transform="translate(228, 7) rotate(26)">
            <path d="M -4 -8 C -18 -26, -32 -30, -34 -18 C -24 -14, -14 -10, -4 -5 Z" fill="#0ea5e9" stroke="#0369a1" strokeWidth="1.2" />
            <path d="M 0 -10 C -6 -30, 6 -36, 10 -24 C 8 -18, 5 -13, 2 -8 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="1.2" />
            <path d="M 4 -8 C 18 -26, 32 -28, 34 -16 C 24 -13, 14 -9, 4 -5 Z" fill="#ec4899" stroke="#9d174d" strokeWidth="1.2" />
            <path
              d="M -34 -3 C -24 -15, -10 -13, -3 -6 C -1 -4, 1 -4, 3 -6 C 10 -13, 24 -15, 34 -3 C 36 3, 31 13, 22 16 C 13 18, 6 14, 3 9 C 1 7, -1 7, -3 9 C -6 14, -13 18, -22 16 C -31 13, -36 3, -34 -3 Z"
              fill="url(#gio-carn-logo-purple)"
              stroke="#fde047"
              strokeWidth="3.2"
            />
            <ellipse cx="-14" cy="3" rx="8.5" ry="4.8" fill="#0f172a" stroke="#fde047" strokeWidth="1.8" />
            <ellipse cx="14" cy="3" rx="8.5" ry="4.8" fill="#0f172a" stroke="#fde047" strokeWidth="1.8" />
            <ellipse cx="0" cy="-6" rx="5.2" ry="6.6" fill="#ec4899" stroke="#fde047" strokeWidth="2" />
            <circle cx="-1.5" cy="-8" r="1.5" fill="#ffffff" fillOpacity="0.9" />
          </g>
        </>
      )}

      {/* ======================== PÁSCOA ======================== */}
      {themeId === 'pascoa' && (
        <g transform="translate(226, 8) rotate(26)">
          <ellipse
            cx="-12"
            cy="-20"
            rx="10"
            ry="25"
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="2.6"
            transform="rotate(-14 -12 -20)"
          />
          <ellipse
            cx="-12"
            cy="-19"
            rx="5"
            ry="16.5"
            fill="#f9a8d4"
            transform="rotate(-14 -12 -19)"
          />
          <ellipse
            cx="12"
            cy="-20"
            rx="10"
            ry="25"
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="2.6"
            transform="rotate(14 12 -20)"
          />
          <ellipse
            cx="12"
            cy="-19"
            rx="5"
            ry="16.5"
            fill="#f9a8d4"
            transform="rotate(14 12 -19)"
          />
          <polygon points="0,4 -11,-2 -11,10" fill="#a855f7" stroke="#7e22ce" strokeWidth="1.4" />
          <polygon points="0,4 11,-2 11,10" fill="#a855f7" stroke="#7e22ce" strokeWidth="1.4" />
          <circle cx="0" cy="4" r="3.8" fill="#fde047" stroke="#b45309" strokeWidth="1.2" />
        </g>
      )}

      {/* ======================== FESTAS JUNINAS ======================== */}
      {themeId === 'junina' && (
        <g transform="translate(226, 10) rotate(26)">
          <path
            d="M -22 2 C -20 -24, -12 -28, 0 -28 C 12 -28, 20 -24, 22 2 Z"
            fill="#f59e0b"
            stroke="#b45309"
            strokeWidth="2.2"
          />
          <path d="M -18 -12 Q 0 -17, 18 -12" fill="none" stroke="#b45309" strokeWidth="1.8" strokeDasharray="5 4" />
          <path d="M -22 -4 Q 0 2, 22 -4 L 22 3 Q 0 9, -22 3 Z" fill="#dc2626" />
          <path
            d="M -38 4 Q 0 18, 38 4 Q 0 10, -38 4 Z"
            fill="#fbbf24"
            stroke="#b45309"
            strokeWidth="2.2"
          />
          <path
            d="M -36 5 Q 0 16, 36 5"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx="16" cy="-1" r="4.5" fill="#fef08a" stroke="#b45309" strokeWidth="1.2" />
        </g>
      )}

      {/* ======================== INDEPENDÊNCIA ======================== */}
      {themeId === 'independencia' && (
        <g transform="translate(228, 4) rotate(24)">
          <rect
            x="-26"
            y="-18"
            width="52"
            height="34"
            rx="6"
            fill="#16a34a"
            stroke="#fde047"
            strokeWidth="2.4"
          />
          <polygon points="0,-13 20,-1 0,11 -20,-1" fill="#facc15" />
          <circle cx="0" cy="-1" r="7.5" fill="#1d4ed8" />
          <path d="M -6.8 -2 Q 0 -4.5, 6.8 0" fill="none" stroke="#ffffff" strokeWidth="1.8" />
        </g>
      )}
    </svg>
  );
};

/* ============================================================================
 * CARNAVAL SVGs
 * ========================================================================== */

export interface CarnivalMaskVisual {
  width: number;
  primary: string;
  secondary: string;
  feather: string;
  gem: string;
  flip?: boolean;
}

export const CarnivalMaskSvg: React.FC<{ mask: CarnivalMaskVisual }> = ({ mask }) => (
  <svg
    viewBox="0 0 180 115"
    width={mask.width}
    height={Math.round(mask.width * 0.64)}
    className="drop-shadow-sm"
    style={{ transform: mask.flip ? 'scaleX(-1)' : undefined }}
  >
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
    <path
      d="M18 52 C32 34, 62 34, 82 46 C87 49, 93 49, 98 46 C118 34, 148 34, 162 52 C166 58, 162 74, 148 82 C132 90, 112 88, 98 76 C93 72, 87 72, 82 76 C68 88, 48 90, 32 82 C18 74, 14 58, 18 52 Z"
      fill={mask.primary}
      stroke={mask.secondary}
      strokeWidth="3.2"
    />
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
    <ellipse cx="58" cy="61" rx="16" ry="9" fill="#0f172a" fillOpacity="0.55" stroke={mask.secondary} strokeWidth="2" />
    <ellipse cx="122" cy="61" rx="16" ry="9" fill="#0f172a" fillOpacity="0.55" stroke={mask.secondary} strokeWidth="2" />
    <polygon points="90,41 96,50 90,59 84,50" fill={mask.gem} stroke="#ffffff" strokeWidth="1.4" />
    <circle cx="34" cy="54" r="2.2" fill={mask.secondary} />
    <circle cx="146" cy="54" r="2.2" fill={mask.secondary} />
    <circle cx="90" cy="67" r="2.2" fill="#ffffff" fillOpacity="0.85" />
  </svg>
);

export const StreamerSvg: React.FC<{ color: string; width: number }> = ({ color, width }) => (
  <svg viewBox="0 0 28 72" width={width} height={Math.round(width * 2.5)} fill="none">
    <path
      d="M14 2 C24 10, 4 18, 14 26 C24 34, 4 42, 14 50 C24 58, 6 64, 16 70"
      stroke={color}
      strokeWidth="3.2"
      strokeLinecap="round"
    />
  </svg>
);

export const CarnivalPassistaSvg: React.FC<{
  size: number;
  featherPrimary: string;
  featherSecondary: string;
  costumeColor: string;
}> = ({ size, featherPrimary, featherSecondary, costumeColor }) => (
  <svg viewBox="0 0 88 96" width={size} height={Math.round(size * 1.09)} className="drop-shadow-xs">
    {/* Costeiro de plumas em leque atrás da passista */}
    <path d="M44 46 C24 22, 8 24, 10 38 C16 44, 30 46, 44 48 Z" fill={featherPrimary} fillOpacity="0.82" />
    <path d="M44 46 C64 22, 80 24, 78 38 C72 44, 58 46, 44 48 Z" fill={featherPrimary} fillOpacity="0.82" />
    <path d="M44 44 C26 10, 16 8, 22 24 C28 32, 36 40, 44 46 Z" fill={featherSecondary} fillOpacity="0.88" />
    <path d="M44 44 C62 10, 72 8, 66 24 C60 32, 52 40, 44 46 Z" fill={featherSecondary} fillOpacity="0.88" />
    <path d="M44 42 C38 8, 50 8, 44 42 Z" fill="#facc15" fillOpacity="0.92" />

    {/* Coroa / esplendor dourado na cabeça */}
    <path d="M36 27 L40 18 L44 24 L48 18 L52 27 Z" fill="#facc15" />
    <circle cx="44" cy="24" r="2" fill="#ec4899" />

    {/* Cabeça e pescoço */}
    <circle cx="44" cy="33" r="6.5" fill="#9a5b32" />
    {/* Braços abertos em pose de samba */}
    <path
      d="M44 43 C34 41, 24 35, 18 28 M44 43 C54 41, 64 35, 70 28"
      fill="none"
      stroke="#9a5b32"
      strokeWidth="3.8"
      strokeLinecap="round"
    />
    {/* Biquíni / fantasia brilhante */}
    <path d="M38 42 L50 42 L47 52 L41 52 Z" fill={costumeColor} stroke="#facc15" strokeWidth="1.2" />
    <path d="M37 54 L51 54 L44 63 Z" fill={costumeColor} stroke="#facc15" strokeWidth="1.2" />
    {/* Pernas em passo de samba */}
    <path
      d="M41 61 C37 72, 33 80, 29 88 M47 61 C51 70, 56 76, 52 88"
      fill="none"
      stroke="#9a5b32"
      strokeWidth="4"
      strokeLinecap="round"
    />
    {/* Sandálias douradas */}
    <circle cx="29" cy="89" r="2.6" fill="#facc15" />
    <circle cx="52" cy="89" r="2.6" fill="#facc15" />
  </svg>
);

export const CarnivalSambistaSvg: React.FC<{
  size: number;
  accentColor: string;
  pantsColor: string;
}> = ({ size, accentColor, pantsColor }) => (
  <svg viewBox="0 0 84 96" width={size} height={Math.round(size * 1.14)} className="drop-shadow-xs">
    {/* Chapéu Panamá branco com fita colorida */}
    <ellipse cx="40" cy="24" rx="18" ry="4.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
    <path d="M29 23 C30 13, 35 11, 40 12 C45 11, 50 13, 51 23 Z" fill="#f8fafc" />
    <path d="M29 20 Q 40 23, 51 20 L 51 23 Q 40 26, 29 23 Z" fill={accentColor} />

    {/* Cabeça */}
    <circle cx="40" cy="31" r="6.5" fill="#8d5524" />

    {/* Camisa festiva listrada */}
    <path d="M31 39 C31 37, 49 37, 49 39 L51 59 L29 59 Z" fill="#ffffff" />
    <path d="M31 44 H49 M30 49 H50 M30 54 H50" stroke={accentColor} strokeWidth="2.4" />

    {/* Braços: esquerdo na cintura/ritmo, direito erguendo pandeiro */}
    <path
      d="M31 41 C23 45, 20 51, 26 55 M49 41 C57 38, 62 33, 66 28"
      fill="none"
      stroke="#8d5524"
      strokeWidth="3.8"
      strokeLinecap="round"
    />

    {/* Pandeiro dourado na mão direita */}
    <circle cx="70" cy="24" r="9" fill="#fef3c7" stroke="#f59e0b" strokeWidth="3" />
    <circle cx="70" cy="15.5" r="1.8" fill="#fde047" />
    <circle cx="78.5" cy="24" r="1.8" fill="#fde047" />
    <circle cx="70" cy="32.5" r="1.8" fill="#fde047" />
    <circle cx="61.5" cy="24" r="1.8" fill="#fde047" />

    {/* Calça social branca/colorida em passo de samba */}
    <path
      d="M35 59 C33 70, 29 79, 25 88 M45 59 C49 69, 55 76, 53 88"
      fill="none"
      stroke={pantsColor}
      strokeWidth="6"
      strokeLinecap="round"
    />
    {/* Sapatos bicolor */}
    <ellipse cx="24" cy="89" rx="4.5" ry="2.6" fill="#0f172a" />
    <ellipse cx="54" cy="89" rx="4.5" ry="2.6" fill="#0f172a" />
  </svg>
);

/* ============================================================================
 * NATAL SVGs — Papai Noel, Pinheiro, Bola de Natal, Presente, Guirlanda Topo
 * ========================================================================== */

export const SantaSvg: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 80 86" width={size} height={Math.round(size * 1.07)} className="drop-shadow-xs">
    {/* Gorro vermelho */}
    <path d="M18 36 C20 12, 42 4, 62 18 C54 22, 52 28, 56 36 Z" fill="#dc2626" />
    <circle cx="65" cy="20" r="6" fill="#ffffff" />
    {/* Aba branca do gorro */}
    <rect x="14" y="31" width="46" height="10" rx="5" fill="#ffffff" />
    {/* Rosto */}
    <circle cx="37" cy="48" r="14" fill="#fed7aa" />
    {/* Olhos e bochechas */}
    <circle cx="32" cy="46" r="2" fill="#1e293b" />
    <circle cx="42" cy="46" r="2" fill="#1e293b" />
    <circle cx="27" cy="50" r="2.6" fill="#fb7185" fillOpacity="0.6" />
    <circle cx="47" cy="50" r="2.6" fill="#fb7185" fillOpacity="0.6" />
    {/* Nariz */}
    <circle cx="37" cy="49.5" r="2.8" fill="#ef4444" />
    {/* Barba fofa */}
    <path
      d="M21 51 C21 69, 30 78, 37 78 C44 78, 53 69, 53 51 C48 56, 42 54, 37 54 C32 54, 26 56, 21 51 Z"
      fill="#ffffff"
    />
    {/* Bigode */}
    <path
      d="M37 53 C32 51, 26 53, 25 57 C30 58, 35 56, 37 54 C39 56, 44 58, 49 57 C48 53, 42 51, 37 53 Z"
      fill="#f8fafc"
      stroke="#e2e8f0"
      strokeWidth="0.8"
    />
  </svg>
);

export const ChristmasTreeSvg: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 76 92" width={size} height={Math.round(size * 1.2)}>
    {/* Estrela dourada */}
    <polygon
      points="38,2 40.8,9 48,9 42.2,13.5 44.4,20.5 38,16.2 31.6,20.5 33.8,13.5 28,9 35.2,9"
      fill="#facc15"
    />
    {/* Copa em camadas */}
    <polygon points="38,15 56,40 20,40" fill="#16a34a" />
    <polygon points="38,31 62,60 14,60" fill="#15803d" />
    <polygon points="38,48 68,78 8,78" fill="#166534" />
    {/* Tronco */}
    <rect x="33" y="78" width="10" height="11" rx="2" fill="#92400e" />
    {/* Bolinhas decorativas */}
    <circle cx="34" cy="34" r="3" fill="#ef4444" />
    <circle cx="45" cy="46" r="3" fill="#facc15" />
    <circle cx="29" cy="54" r="3" fill="#38bdf8" />
    <circle cx="48" cy="67" r="3.2" fill="#ef4444" />
    <circle cx="26" cy="70" r="3.2" fill="#facc15" />
    <circle cx="38" cy="60" r="2.8" fill="#f472b6" />
  </svg>
);

export const ChristmasGiftSvg: React.FC<{ size: number; boxColor: string; ribbonColor: string }> = ({
  size,
  boxColor,
  ribbonColor,
}) => (
  <svg viewBox="0 0 64 68" width={size} height={Math.round(size * 1.06)}>
    {/* Laço */}
    <path
      d="M32 18 C24 6, 12 10, 18 18 C22 21, 28 20, 32 18 Z M32 18 C40 6, 52 10, 46 18 C42 21, 36 20, 32 18 Z"
      fill={ribbonColor}
    />
    {/* Tampa */}
    <rect x="8" y="18" width="48" height="11" rx="3" fill={boxColor} />
    {/* Caixa */}
    <rect x="11" y="29" width="42" height="33" rx="3" fill={boxColor} fillOpacity="0.92" />
    {/* Fita vertical e horizontal */}
    <rect x="28" y="18" width="8" height="44" fill={ribbonColor} />
    <rect x="11" y="42" width="42" height="7" fill={ribbonColor} />
  </svg>
);

export const ChristmasOrnamentSvg: React.FC<{ size: number; color: string; accent: string }> = ({
  size,
  color,
  accent,
}) => (
  <svg viewBox="0 0 56 68" width={size} height={Math.round(size * 1.2)}>
    <circle cx="28" cy="6" r="4" fill="none" stroke="#facc15" strokeWidth="2.2" />
    <rect x="22" y="10" width="12" height="7" rx="2" fill="#facc15" />
    <circle cx="28" cy="40" r="22" fill={color} />
    <path d="M9 36 Q 28 46, 47 36" fill="none" stroke={accent} strokeWidth="3" strokeOpacity="0.9" />
    <path d="M10 45 Q 28 54, 46 45" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeOpacity="0.65" />
    <ellipse cx="20" cy="30" rx="4.5" ry="7" fill="#ffffff" fillOpacity="0.32" transform="rotate(-24 20 30)" />
  </svg>
);

export const ChristmasTopGarlandSvg: React.FC = () => {
  const ornaments = [
    { x: 95, len: 52, color: '#dc2626', accent: '#fde047' },
    { x: 245, len: 38, color: '#f59e0b', accent: '#ffffff' },
    { x: 405, len: 56, color: '#16a34a', accent: '#fde047' },
    { x: 585, len: 42, color: '#dc2626', accent: '#ffffff' },
    { x: 760, len: 54, color: '#eab308', accent: '#dc2626' },
    { x: 930, len: 40, color: '#dc2626', accent: '#fde047' },
    { x: 1095, len: 52, color: '#16a34a', accent: '#ffffff' },
  ];

  const bulbs = [
    { x: 45, y: 18, c: '#facc15' },
    { x: 145, y: 26, c: '#ef4444' },
    { x: 205, y: 16, c: '#38bdf8' },
    { x: 310, y: 26, c: '#facc15' },
    { x: 370, y: 15, c: '#ef4444' },
    { x: 475, y: 27, c: '#4ade80' },
    { x: 540, y: 17, c: '#facc15' },
    { x: 655, y: 26, c: '#ef4444' },
    { x: 720, y: 16, c: '#38bdf8' },
    { x: 835, y: 26, c: '#facc15' },
    { x: 895, y: 16, c: '#ef4444' },
    { x: 1015, y: 26, c: '#4ade80' },
    { x: 1145, y: 20, c: '#facc15' },
  ];

  return (
    <svg
      viewBox="0 0 1200 135"
      preserveAspectRatio="xMidYMin slice"
      className="pointer-events-none absolute inset-x-0 top-0 h-[105px] w-full opacity-75 sm:h-[130px]"
    >
      {/* Festão verde ondulado de pinheiro */}
      <path
        d="M-10 8 Q 90 36, 190 12 T 390 12 T 590 12 T 790 12 T 990 12 T 1210 12"
        fill="none"
        stroke="#15803d"
        strokeWidth="12"
        strokeLinecap="round"
        strokeOpacity="0.8"
      />
      <path
        d="M-10 8 Q 90 36, 190 12 T 390 12 T 590 12 T 790 12 T 990 12 T 1210 12"
        fill="none"
        stroke="#22c55e"
        strokeWidth="5"
        strokeDasharray="10 8"
        strokeLinecap="round"
        strokeOpacity="0.7"
      />

      {/* Luzinhas pisca-pisca ao longo do festão */}
      {bulbs.map((b, idx) => (
        <g key={`bulb-${idx}`}>
          <circle cx={b.x} cy={b.y} r="7" fill={b.c} fillOpacity="0.28" />
          <circle cx={b.x} cy={b.y} r="3.6" fill={b.c} />
        </g>
      ))}

      {/* Bolas de Natal penduradas */}
      {ornaments.map((o, idx) => (
        <g
          key={`orn-${idx}`}
          className="gio-carnaval-mask"
          style={{
            transformOrigin: `${o.x}px 12px`,
            animationDuration: `${7 + (idx % 3)}s`,
            animationDelay: `-${idx * 1.1}s`,
          }}
        >
          <line x1={o.x} y1="12" x2={o.x} y2={o.len} stroke="#facc15" strokeWidth="1.6" strokeOpacity="0.85" />
          <rect x={o.x - 4} y={o.len - 2} width="8" height="5" rx="1.5" fill="#facc15" />
          <circle cx={o.x} cy={o.len + 15} r="14" fill={o.color} />
          <path
            d={`M ${o.x - 12} ${o.len + 15} Q ${o.x} ${o.len + 22}, ${o.x + 12} ${o.len + 15}`}
            fill="none"
            stroke={o.accent}
            strokeWidth="2.2"
          />
          <circle cx={o.x - 5} cy={o.len + 10} r="3" fill="#ffffff" fillOpacity="0.35" />
        </g>
      ))}
    </svg>
  );
};

/* ============================================================================
 * ANO NOVO SVGs — Balões Dourados/Champanhe, Fogos/Estrelas, Serpentinas Topo
 * ========================================================================== */

export const NewYearBalloonSvg: React.FC<{
  size: number;
  color: string;
  highlight: string;
}> = ({ size, color, highlight }) => (
  <svg viewBox="0 0 64 106" width={size} height={Math.round(size * 1.65)}>
    {/* Fio ondulado */}
    <path
      d="M32 66 C26 76, 38 84, 30 94 C27 98, 33 102, 32 105"
      fill="none"
      stroke="#fde68a"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeOpacity="0.8"
    />
    {/* Nó */}
    <polygon points="28,66 36,66 32,61" fill={color} />
    {/* Corpo do balão */}
    <ellipse cx="32" cy="34" rx="23" ry="29" fill={color} />
    {/* Reflexo metálico */}
    <ellipse cx="22" cy="23" rx="6" ry="11" fill={highlight} fillOpacity="0.52" transform="rotate(-18 22 23)" />
    {/* Brilho estrela no balão */}
    <polygon
      points="40,36 41.5,40 45.5,41.5 41.5,43 40,47 38.5,43 34.5,41.5 38.5,40"
      fill="#ffffff"
      fillOpacity="0.78"
    />
  </svg>
);

export const FireworkBurstSvg: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg viewBox="0 0 80 80" width={size} height={size}>
    {Array.from({ length: 12 }).map((_, idx) => {
      const angle = (idx * 30 * Math.PI) / 180;
      const x1 = 40 + Math.cos(angle) * 10;
      const y1 = 40 + Math.sin(angle) * 10;
      const x2 = 40 + Math.cos(angle) * 32;
      const y2 = 40 + Math.sin(angle) * 32;
      return (
        <g key={idx}>
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx={x2} cy={y2} r="2.2" fill="#ffffff" />
        </g>
      );
    })}
    <circle cx="40" cy="40" r="4.5" fill="#fef08a" />
  </svg>
);

export const NewYearChampagneSvg: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 64 96" width={size} height={Math.round(size * 1.5)}>
    {/* Espuma e borbulhas saindo da garrafa */}
    <circle cx="32" cy="8" r="3" fill="#fef08a" />
    <circle cx="24" cy="14" r="2.2" fill="#ffffff" />
    <circle cx="41" cy="13" r="2.4" fill="#fde047" />
    <circle cx="32" cy="17" r="2" fill="#ffffff" />
    {/* Gargalo com folha dourada */}
    <rect x="27" y="21" width="10" height="17" rx="2" fill="#eab308" />
    <rect x="26" y="20" width="12" height="4" rx="1.5" fill="#fde047" />
    {/* Corpo da garrafa verde-esmeralda escuro */}
    <path
      d="M27 37 C22 43, 18 50, 18 58 L18 87 C18 90, 20 92, 23 92 L41 92 C44 92, 46 90, 46 87 L46 58 C46 50, 42 43, 37 37 Z"
      fill="#065f46"
      stroke="#10b981"
      strokeWidth="1.2"
    />
    {/* Rótulo dourado elegante */}
    <rect x="21" y="57" width="22" height="19" rx="2.5" fill="#fbbf24" />
    <rect x="23" y="59" width="18" height="15" rx="1.5" fill="#fef3c7" fillOpacity="0.85" />
    <polygon points="32,62 33.4,65.2 36.8,65.2 34,67.2 35,70.5 32,68.5 29,70.5 30,67.2 27.2,65.2 30.6,65.2" fill="#d97706" />
    {/* Reflexo de vidro */}
    <path d="M22 52 C22 46, 25 42, 27 40" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.45" />
  </svg>
);

export const NewYearGlassSvg: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 54 88" width={size} height={Math.round(size * 1.62)}>
    {/* Borbulhas */}
    <circle cx="24" cy="11" r="2" fill="#fef08a" />
    <circle cx="31" cy="7" r="2.2" fill="#ffffff" />
    <circle cx="28" cy="16" r="1.6" fill="#fde047" />
    {/* Taça flauta */}
    <path
      d="M16 18 L38 18 L34 48 C33 54, 21 54, 20 48 Z"
      fill="#e2e8f0"
      fillOpacity="0.35"
      stroke="#f8fafc"
      strokeWidth="1.8"
    />
    {/* Espumante dourado dentro */}
    <path d="M18 28 L36 28 L33.5 47 C32.5 52, 21.5 52, 20.5 47 Z" fill="#fbbf24" fillOpacity="0.88" />
    <ellipse cx="27" cy="28" rx="9" ry="2.2" fill="#fef08a" />
    {/* Haste e base */}
    <line x1="27" y1="53" x2="27" y2="79" stroke="#f8fafc" strokeWidth="2.4" strokeLinecap="round" />
    <ellipse cx="27" cy="80" rx="12" ry="3.2" fill="#fde68a" stroke="#f8fafc" strokeWidth="1.2" />
  </svg>
);

export const NewYearTopStreamersSvg: React.FC = () => {
  const spirals = [
    { x: 65, w: 36, loops: 4, front: '#fbbf24', back: '#b45309' },
    { x: 220, w: 42, loops: 4, front: '#e2e8f0', back: '#94a3b8' },
    { x: 390, w: 38, loops: 4, front: '#fde047', back: '#ca8a04' },
    { x: 590, w: 44, loops: 4, front: '#f59e0b', back: '#92400e' },
    { x: 785, w: 38, loops: 4, front: '#f8fafc', back: '#94a3b8' },
    { x: 965, w: 42, loops: 4, front: '#fbbf24', back: '#b45309' },
    { x: 1135, w: 36, loops: 4, front: '#38bdf8', back: '#0369a1' },
  ];

  const stars = [
    { x: 140, y: 54, s: 0.9, c: '#fde047' },
    { x: 305, y: 78, s: 0.72, c: '#ffffff' },
    { x: 495, y: 46, s: 0.95, c: '#fbbf24' },
    { x: 690, y: 82, s: 0.78, c: '#bae6fd' },
    { x: 875, y: 50, s: 0.88, c: '#fde047' },
    { x: 1055, y: 74, s: 0.76, c: '#ffffff' },
  ];

  return (
    <svg
      viewBox="0 0 1200 165"
      preserveAspectRatio="xMidYMin slice"
      className="pointer-events-none absolute inset-x-0 top-0 h-[125px] w-full opacity-75 sm:h-[155px]"
    >
      {spirals.map((sp, idx) => {
        const half = sp.w / 2;
        const lh = 28;
        const thick = 8;
        return (
          <g
            key={`ny-sp-${idx}`}
            className="gio-carnaval-mask"
            style={{
              transformOrigin: `${sp.x}px 0px`,
              animationDuration: `${8 + (idx % 3)}s`,
              animationDelay: `-${idx * 1.3}s`,
            }}
          >
            {Array.from({ length: sp.loops }).map((_, lIdx) => {
              const y0 = -6 + lIdx * lh;
              const yMid = y0 + lh * 0.5;
              const y1 = y0 + lh;
              return (
                <g key={lIdx}>
                  <path
                    d={`M ${sp.x + half} ${yMid} C ${sp.x + half} ${yMid + 7}, ${sp.x - half} ${y1 - 6}, ${sp.x - half} ${y1} L ${sp.x - half} ${y1 + thick} C ${sp.x - half} ${y1 + thick - 6}, ${sp.x + half} ${yMid + thick + 7}, ${sp.x + half} ${yMid + thick} Z`}
                    fill={sp.back}
                    fillOpacity="0.82"
                  />
                  <path
                    d={`M ${sp.x - half} ${y0} C ${sp.x - half} ${y0 + 7}, ${sp.x + half} ${yMid - 7}, ${sp.x + half} ${yMid} L ${sp.x + half} ${yMid + thick} C ${sp.x + half} ${yMid + thick - 7}, ${sp.x - half} ${y0 + thick + 7}, ${sp.x - half} ${y0 + thick} Z`}
                    fill={sp.front}
                    fillOpacity="0.94"
                  />
                </g>
              );
            })}
          </g>
        );
      })}
      {stars.map((st, idx) => (
        <polygon
          key={`ny-st-${idx}`}
          points="0,-10 2.9,-3.2 10,-3.2 4.3,1.2 6.4,8.2 0,4 -6.4,8.2 -4.3,1.2 -10,-3.2 -2.9,-3.2"
          fill={st.c}
          fillOpacity="0.92"
          transform={`translate(${st.x}, ${st.y}) scale(${st.s})`}
        />
      ))}
    </svg>
  );
};

/* ============================================================================
 * PÁSCOA SVGs — Ovos de Páscoa Decorados, Coelhinhos e Festão Pastel no Topo
 * ========================================================================== */

export const EasterEggSvg: React.FC<{
  size: number;
  base: string;
  stripe: string;
  dot: string;
}> = ({ size, base, stripe, dot }) => (
  <svg viewBox="0 0 58 72" width={size} height={Math.round(size * 1.24)}>
    <path
      d="M29 4 C43 4, 53 24, 53 43 C53 59, 43 68, 29 68 C15 68, 5 59, 5 43 C5 24, 15 4, 29 4 Z"
      fill={base}
    />
    {/* Faixa zigue-zague central */}
    <path
      d="M7 39 L14 33 L21 39 L29 33 L37 39 L44 33 L51 39"
      fill="none"
      stroke={stripe}
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Faixa inferior */}
    <path d="M10 52 Q 29 58, 48 52" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeOpacity="0.8" />
    {/* Bolinhas decorativas */}
    <circle cx="29" cy="19" r="3.2" fill={dot} />
    <circle cx="19" cy="25" r="2.6" fill={dot} />
    <circle cx="39" cy="25" r="2.6" fill={dot} />
    <circle cx="22" cy="48" r="2.4" fill={dot} />
    <circle cx="36" cy="48" r="2.4" fill={dot} />
  </svg>
);

export const EasterBunnySvg: React.FC<{ size: number; earInner: string; bowColor: string }> = ({
  size,
  earInner,
  bowColor,
}) => (
  <svg viewBox="0 0 74 88" width={size} height={Math.round(size * 1.18)}>
    {/* Orelhas longas */}
    <ellipse cx="26" cy="24" rx="7.5" ry="20" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.4" transform="rotate(-10 26 24)" />
    <ellipse cx="26" cy="25" rx="3.8" ry="13" fill={earInner} transform="rotate(-10 26 25)" />
    <ellipse cx="48" cy="24" rx="7.5" ry="20" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.4" transform="rotate(10 48 24)" />
    <ellipse cx="48" cy="25" rx="3.8" ry="13" fill={earInner} transform="rotate(10 48 25)" />
    {/* Cabeça */}
    <circle cx="37" cy="54" r="20" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.4" />
    {/* Olhos e bochechas */}
    <circle cx="30" cy="51" r="2.4" fill="#334155" />
    <circle cx="44" cy="51" r="2.4" fill="#334155" />
    <circle cx="24" cy="56" r="3" fill="#f9a8d4" fillOpacity="0.65" />
    <circle cx="50" cy="56" r="3" fill="#f9a8d4" fillOpacity="0.65" />
    {/* Narizinho e boca */}
    <polygon points="34,55 40,55 37,59" fill="#f472b6" />
    <path d="M33 61 Q 37 64, 41 61" fill="none" stroke="#64748b" strokeWidth="1.5" strokeLinecap="round" />
    {/* Lacinho */}
    <polygon points="37,74 28,69 28,79" fill={bowColor} />
    <polygon points="37,74 46,69 46,79" fill={bowColor} />
    <circle cx="37" cy="74" r="2.8" fill="#ffffff" />
  </svg>
);

export const EasterTopGarlandSvg: React.FC = () => {
  const hangingEggs = [
    { x: 100, len: 46, base: '#c4b5fd', stripe: '#fde047' },
    { x: 260, len: 36, base: '#f9a8d4', stripe: '#ffffff' },
    { x: 430, len: 50, base: '#6ee7b7', stripe: '#a78bfa' },
    { x: 600, len: 38, base: '#fde68a', stripe: '#f472b6' },
    { x: 775, len: 48, base: '#93c5fd', stripe: '#fde047' },
    { x: 945, len: 36, base: '#f9a8d4', stripe: '#6ee7b7' },
    { x: 1105, len: 46, base: '#c4b5fd', stripe: '#ffffff' },
  ];

  return (
    <svg
      viewBox="0 0 1200 130"
      preserveAspectRatio="xMidYMin slice"
      className="pointer-events-none absolute inset-x-0 top-0 h-[100px] w-full opacity-75 sm:h-[125px]"
    >
      <path
        d="M-10 10 Q 100 32, 200 12 T 400 12 T 600 12 T 800 12 T 1000 12 T 1210 12"
        fill="none"
        stroke="#c084fc"
        strokeWidth="3"
        strokeDasharray="8 6"
        strokeOpacity="0.7"
      />
      {hangingEggs.map((egg, idx) => (
        <g
          key={`hegg-${idx}`}
          className="gio-carnaval-mask"
          style={{
            transformOrigin: `${egg.x}px 12px`,
            animationDuration: `${7.5 + (idx % 3)}s`,
            animationDelay: `-${idx * 1.2}s`,
          }}
        >
          <line x1={egg.x} y1="12" x2={egg.x} y2={egg.len} stroke="#d8b4fe" strokeWidth="1.6" />
          <ellipse cx={egg.x} cy={egg.len + 15} rx="12" ry="15" fill={egg.base} />
          <path
            d={`M ${egg.x - 10} ${egg.len + 15} L ${egg.x - 5} ${egg.len + 11} L ${egg.x} ${egg.len + 15} L ${egg.x + 5} ${egg.len + 11} L ${egg.x + 10} ${egg.len + 15}`}
            fill="none"
            stroke={egg.stripe}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      ))}
    </svg>
  );
};

/* ============================================================================
 * FESTAS JUNINAS & INDEPENDÊNCIA SVGs
 * ========================================================================== */

export const JuninaBalloonSvg: React.FC<{
  size: number;
  c1: string;
  c2: string;
  c3: string;
}> = ({ size, c1, c2, c3 }) => (
  <svg viewBox="0 0 60 88" width={size} height={Math.round(size * 1.46)}>
    {/* Corpo do balão junino */}
    <polygon points="30,4 54,34 30,66 6,34" fill={c1} />
    <polygon points="30,4 42,34 30,66 18,34" fill={c2} />
    <polygon points="6,34 54,34 30,46" fill={c3} fillOpacity="0.75" />
    {/* Cauda de fitinhas */}
    <line x1="25" y1="66" x2="22" y2="84" stroke={c1} strokeWidth="2.2" strokeLinecap="round" />
    <line x1="30" y1="66" x2="30" y2="86" stroke={c2} strokeWidth="2.2" strokeLinecap="round" />
    <line x1="35" y1="66" x2="38" y2="84" stroke={c3} strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const JuninaBonfireSvg: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 72 80" width={size} height={Math.round(size * 1.1)}>
    {/* Faíscas */}
    <circle cx="22" cy="14" r="2.2" fill="#fde047" />
    <circle cx="52" cy="18" r="2" fill="#fb923c" />
    <circle cx="38" cy="8" r="2.4" fill="#fef08a" />
    {/* Chama externa vermelha/laranja */}
    <path
      d="M36 12 C48 26, 58 38, 52 54 C48 61, 24 61, 20 54 C14 38, 24 26, 36 12 Z"
      fill="#ef4444"
    />
    {/* Chama média laranja */}
    <path
      d="M36 22 C44 33, 50 42, 46 54 C42 59, 30 59, 26 54 C22 42, 28 33, 36 22 Z"
      fill="#f97316"
    />
    {/* Chama interna amarela */}
    <path
      d="M36 33 C41 40, 43 47, 40 54 C38 57, 34 57, 32 54 C29 47, 31 40, 36 33 Z"
      fill="#fde047"
    />
    {/* Lenhas cruzadas */}
    <rect x="12" y="57" width="48" height="8" rx="4" fill="#92400e" transform="rotate(14 36 61)" />
    <rect x="12" y="57" width="48" height="8" rx="4" fill="#78350f" transform="rotate(-14 36 61)" />
    <circle cx="15" cy="64" r="2.5" fill="#d97706" fillOpacity="0.6" />
    <circle cx="57" cy="64" r="2.5" fill="#d97706" fillOpacity="0.6" />
  </svg>
);

export const JuninaStrawHatSvg: React.FC<{ size: number; ribbonColor: string }> = ({
  size,
  ribbonColor,
}) => (
  <svg viewBox="0 0 88 58" width={size} height={Math.round(size * 0.66)}>
    {/* Aba larga de palha */}
    <ellipse cx="44" cy="40" rx="40" ry="12" fill="#f59e0b" />
    <ellipse cx="44" cy="39" rx="36" ry="9" fill="#fbbf24" />
    {/* Copa do chapéu */}
    <path d="M24 37 C25 14, 32 10, 44 10 C56 10, 63 14, 64 37 Z" fill="#f59e0b" />
    {/* Linhas sutis de palha trançada */}
    <path d="M27 24 Q 44 20, 61 24" fill="none" stroke="#d97706" strokeWidth="1.4" strokeDasharray="4 3" />
    <path d="M29 17 Q 44 14, 59 17" fill="none" stroke="#d97706" strokeWidth="1.2" strokeDasharray="4 3" />
    {/* Fita colorida e detalhe lateral */}
    <path d="M24 32 Q 44 37, 64 32 L 64 38 Q 44 43, 24 38 Z" fill={ribbonColor} />
    <circle cx="58" cy="35" r="3.5" fill="#fef08a" />
  </svg>
);

export const JuninaBrideSvg: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 78 88" width={size} height={Math.round(size * 1.12)}>
    {/* Véu branco da noivinha */}
    <path
      d="M16 32 C10 52, 10 72, 18 82 L60 82 C68 72, 68 52, 62 32 C56 16, 22 16, 16 32 Z"
      fill="#f8fafc"
      fillOpacity="0.92"
      stroke="#e2e8f0"
      strokeWidth="1.4"
    />
    {/* Maria-chiquinha / trancinhas */}
    <circle cx="19" cy="48" r="8" fill="#78350f" />
    <circle cx="59" cy="48" r="8" fill="#78350f" />
    {/* Lacinhos vermelhos nas trancinhas */}
    <circle cx="22" cy="42" r="3.2" fill="#ef4444" />
    <circle cx="56" cy="42" r="3.2" fill="#ef4444" />
    {/* Cabelo superior */}
    <path d="M21 44 C21 24, 57 24, 57 44 Z" fill="#78350f" />
    {/* Rosto */}
    <circle cx="39" cy="47" r="16" fill="#fed7aa" />
    {/* Franja */}
    <path d="M24 41 Q 32 33, 39 39 Q 46 33, 54 41 C52 30, 26 30, 24 41 Z" fill="#78350f" />
    {/* Olhos, bochechas pintadas e sorriso */}
    <circle cx="33" cy="47" r="2" fill="#1e293b" />
    <circle cx="45" cy="47" r="2" fill="#1e293b" />
    <circle cx="28" cy="51" r="3" fill="#fb7185" fillOpacity="0.65" />
    <circle cx="50" cy="51" r="3" fill="#fb7185" fillOpacity="0.65" />
    <path d="M35 54 Q 39 58, 43 54" fill="none" stroke="#be123c" strokeWidth="1.6" strokeLinecap="round" />
    {/* Coroa de florzinhas juninas no véu */}
    <circle cx="29" cy="24" r="4" fill="#f472b6" />
    <circle cx="39" cy="21" r="4.5" fill="#facc15" />
    <circle cx="49" cy="24" r="4" fill="#34d399" />
    {/* Detalhe do vestido branco com renda */}
    <path d="M26 65 L52 65 L58 82 L20 82 Z" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.2" />
    <path d="M32 68 L39 73 L46 68" fill="none" stroke="#f472b6" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const JuninaCornSvg: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 58 76" width={size} height={Math.round(size * 1.3)}>
    {/* Espiga dourada */}
    <ellipse cx="29" cy="30" rx="13" ry="23" fill="#facc15" />
    {/* Grãos */}
    <path d="M21 20 H37 M19 28 H39 M20 36 H38 M23 44 H35" stroke="#eab308" strokeWidth="1.6" strokeDasharray="3 3" />
    <line x1="25" y1="12" x2="25" y2="46" stroke="#eab308" strokeWidth="1.2" strokeOpacity="0.7" />
    <line x1="33" y1="12" x2="33" y2="46" stroke="#eab308" strokeWidth="1.2" strokeOpacity="0.7" />
    {/* Palhas verdes */}
    <path d="M29 66 C14 58, 8 42, 13 28 C18 38, 22 48, 29 56 Z" fill="#16a34a" />
    <path d="M29 66 C44 58, 50 42, 45 28 C40 38, 36 48, 29 56 Z" fill="#22c55e" />
    <path d="M24 58 L34 58 L31 71 L27 71 Z" fill="#15803d" />
  </svg>
);

export const BrazilRibbonSvg: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 68 48" width={size} height={Math.round(size * 0.7)}>
    <rect x="4" y="6" width="60" height="36" rx="5" fill="#16a34a" />
    <polygon points="34,11 58,24 34,37 10,24" fill="#facc15" />
    <circle cx="34" cy="24" r="8.5" fill="#1d4ed8" />
    <path d="M26 23 Q 34 20, 42 25" fill="none" stroke="#ffffff" strokeWidth="1.8" />
  </svg>
);
