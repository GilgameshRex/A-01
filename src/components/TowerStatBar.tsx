import { getStatGrade } from '../data/chapters';
import type { TowerStatMods } from '../types/game';

interface TowerStatBarProps {
  atk: number;
  hp: number;
  spa: number;
  rangeDisplay: string;
  labels: {
    atk: string;
    hp: string;
    spa: string;
    range: string;
  };
  statMods?: TowerStatMods;
  showGrades?: boolean;
  compact?: boolean;
}

const TEXT_OUTLINE_STYLE = {
  textShadow:
    '-1.5px -1.5px 0 #070B18, 1.5px -1.5px 0 #070B18, -1.5px 1.5px 0 #070B18, 1.5px 1.5px 0 #070B18, 0 2px 4px rgba(0,0,0,0.85)',
};

const NUM_OUTLINE_STYLE = {
  textShadow:
    '-2px -2px 0 #050814, 2px -2px 0 #050814, -2px 2px 0 #050814, 2px 2px 0 #050814, 0 -2px 0 #050814, 0 2px 0 #050814, -2px 0 0 #050814, 2px 0 0 #050814',
};

export function TowerStatBar({
  atk,
  hp,
  spa,
  rangeDisplay,
  labels,
  statMods,
  showGrades = false,
  compact = false,
}: TowerStatBarProps) {
  const iconBoxClass = compact ? 'w-9 h-9' : 'w-12 h-12 sm:w-[52px] sm:h-[52px]';
  const numSizeClass = compact ? 'text-xs' : 'text-sm sm:text-base';
  const labelSizeClass = compact ? 'text-[10px]' : 'text-[11px] sm:text-xs';

  const spaFormatted = Number.isInteger(Number(spa.toFixed(1)))
    ? `${Math.round(spa)}s`
    : `${spa.toFixed(1)}s`;

  const atkBand = statMods ? getStatGrade(statMods.atk) : null;
  const hpBand = statMods ? getStatGrade(statMods.hp) : null;
  const spaBand = statMods ? getStatGrade(statMods.spa) : null;
  const rangeBand = statMods ? getStatGrade(statMods.range) : null;

  return (
    <div
      className={`rounded-2xl bg-[#060B1E] border-2 border-[#1C284D] shadow-inner ${
        compact ? 'px-2 py-2' : 'px-3 py-2.5 sm:px-4 sm:py-3'
      }`}
    >
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5 text-center">
        {/* 1. DAMAGE / ATK */}
        <div className="flex flex-col items-center">
          <span
            className={`font-display font-extrabold tracking-tight leading-none text-[#FF6B6B] whitespace-nowrap ${labelSizeClass}`}
            style={TEXT_OUTLINE_STYLE}
          >
            {labels.atk}
          </span>
          <div className={`relative mt-1 flex items-center justify-center ${iconBoxClass}`}>
            <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-sm" aria-hidden="true">
              {/* Diagonal cartoon sword matching screenshot */}
              <path
                d="M11 11 L24 14 L46 36 L36 46 L14 24 Z"
                fill="#F8FAFC"
                stroke="#0B1120"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
              <path d="M13 13 L41 41" stroke="#CBD5E1" strokeWidth="2" />
              <path
                d="M32 48 L48 32 L52 36 L36 52 Z"
                fill="#94A3B8"
                stroke="#0B1120"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              <path
                d="M42 46 L48 40 L56 48 L50 54 Z"
                fill="#D97706"
                stroke="#0B1120"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
            </svg>
            <span
              className={`absolute font-mono-num font-black text-[#FF7676] leading-none select-none ${numSizeClass}`}
              style={NUM_OUTLINE_STYLE}
            >
              {atk}
            </span>
          </div>
          {showGrades && atkBand && (
            <span className="mt-0.5 text-[10px] font-mono-num font-bold text-rose-300">
              {atkBand.grade}
            </span>
          )}
        </div>

        {/* 2. HEALTH / HP */}
        <div className="flex flex-col items-center">
          <span
            className={`font-display font-extrabold tracking-tight leading-none text-[#6EE7B7] whitespace-nowrap ${labelSizeClass}`}
            style={TEXT_OUTLINE_STYLE}
          >
            {labels.hp}
          </span>
          <div className={`relative mt-1 flex items-center justify-center ${iconBoxClass}`}>
            <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-sm" aria-hidden="true">
              <path
                d="M32 54 C32 54 9 39 9 22 C9 14 15 9 22 9 C27 9 30.5 12 32 15.5 C33.5 12 37 9 42 9 C49 9 55 14 55 22 C55 39 32 54 32 54 Z"
                fill="#22C55E"
                stroke="#07150E"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
              <path
                d="M16 20 C16 16 19 13.5 23 13.5"
                fill="none"
                stroke="#86EFAC"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </svg>
            <span
              className={`absolute font-mono-num font-black text-[#A7F3D0] leading-none select-none -translate-y-0.5 ${numSizeClass}`}
              style={NUM_OUTLINE_STYLE}
            >
              {hp}
            </span>
          </div>
          {showGrades && hpBand && (
            <span className="mt-0.5 text-[10px] font-mono-num font-bold text-emerald-300">
              {hpBand.grade}
            </span>
          )}
        </div>

        {/* 3. SPA (Yellow Sword Starting Upper-Right with Frame-by-Frame Downward Slash Afterimages) */}
        <div className="flex flex-col items-center">
          <span
            className={`font-display font-extrabold tracking-tight leading-none text-[#FDE047] whitespace-nowrap ${labelSizeClass}`}
            style={TEXT_OUTLINE_STYLE}
          >
            {labels.spa}
          </span>
          <div className={`relative mt-1 flex items-center justify-center ${iconBoxClass}`}>
            <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-sm" aria-hidden="true">
              {/* Sweeping motion arc guide connecting upper-right start to downward swing */}
              <path
                d="M42 10 C55 21 57 41 45 55"
                fill="none"
                stroke="#FDE047"
                strokeWidth="2.4"
                strokeLinecap="round"
                opacity="0.45"
                strokeDasharray="4 4"
              />

              {/* Frame 3 (furthest downward slash afterimage) */}
              <g opacity="0.24" transform="rotate(74 12 38)">
                <path
                  d="M17 34 L15 29 L38 11 L43 10 L42 16 L22 36 Z"
                  fill="#FACC15"
                  stroke="#0B1120"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path d="M13 28 L23 38 L20 41 L10 31 Z" fill="#EAB308" />
              </g>

              {/* Frame 2 (mid-lower slash afterimage) */}
              <g opacity="0.44" transform="rotate(49 12 38)">
                <path
                  d="M17 34 L15 29 L38 11 L43 10 L42 16 L22 36 Z"
                  fill="#FDE047"
                  stroke="#0B1120"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path d="M13 28 L23 38 L20 41 L10 31 Z" fill="#EAB308" />
              </g>

              {/* Frame 1 (mid-upper slash afterimage) */}
              <g opacity="0.68" transform="rotate(24 12 38)">
                <path
                  d="M17 34 L15 29 L38 11 L43 10 L42 16 L22 36 Z"
                  fill="#FEF08A"
                  stroke="#0B1120"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path d="M13 28 L23 38 L20 41 L10 31 Z" fill="#EAB308" />
              </g>

              {/* Primary starting yellow sword pointing upper-right */}
              <g>
                {/* Blade pointing upper-right */}
                <path
                  d="M17 34 L15 29 L38 11 L43 10 L42 16 L22 36 Z"
                  fill="#FACC15"
                  stroke="#0B1120"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                {/* Blade specular ridge */}
                <path
                  d="M20 32 L39 14"
                  stroke="#FEF9C3"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                {/* Crossguard */}
                <path
                  d="M12 27 L24 39 L20 43 L8 31 Z"
                  fill="#EAB308"
                  stroke="#0B1120"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
                {/* Hilt (bottom-left) */}
                <path
                  d="M6 41 L13 34 L17 38 L10 45 Z"
                  fill="#B45309"
                  stroke="#0B1120"
                  strokeWidth="2.6"
                  strokeLinejoin="round"
                />
                <circle cx="7.5" cy="43.5" r="3" fill="#FDE047" stroke="#0B1120" strokeWidth="2.2" />
              </g>
            </svg>
            <span
              className={`absolute font-mono-num font-black text-[#FEF08A] leading-none select-none ${
                compact ? 'text-[11px]' : 'text-xs sm:text-sm'
              }`}
              style={NUM_OUTLINE_STYLE}
            >
              {spaFormatted}
            </span>
          </div>
          {showGrades && spaBand && (
            <span className="mt-0.5 text-[10px] font-mono-num font-bold text-amber-300">
              {spaBand.grade}
            </span>
          )}
        </div>

        {/* 4. RANGE (Drawn Blue Bow with Nocked Arrow) */}
        <div className="flex flex-col items-center">
          <span
            className={`font-display font-extrabold tracking-tight leading-none text-[#7DD3FC] whitespace-nowrap ${labelSizeClass}`}
            style={TEXT_OUTLINE_STYLE}
          >
            {labels.range}
          </span>
          <div className={`relative mt-1 flex items-center justify-center ${iconBoxClass}`}>
            <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-sm" aria-hidden="true">
              {/* Drawn bowstring pulled taut back toward the bottom-left */}
              <polyline
                points="22,12 15,49 52,42"
                fill="none"
                stroke="#0B1120"
                strokeWidth="4.6"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <polyline
                points="22,12 15,49 52,42"
                fill="none"
                stroke="#BAE6FD"
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* Curved blue bow limbs arching toward the top-right */}
              <path
                d="M21 11 C38 14 50 26 53 43"
                fill="none"
                stroke="#0B1120"
                strokeWidth="9.6"
                strokeLinecap="round"
              />
              <path
                d="M21 11 C38 14 50 26 53 43"
                fill="none"
                stroke="#2563EB"
                strokeWidth="5.4"
                strokeLinecap="round"
              />
              {/* Bright sky-blue rim highlight along the bow */}
              <path
                d="M24 12 C38 15 48 25 51 39"
                fill="none"
                stroke="#7DD3FC"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
              {/* Bow center grip wrap */}
              <path
                d="M36 22 L42 28"
                fill="none"
                stroke="#0B1120"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path
                d="M36 22 L42 28"
                fill="none"
                stroke="#1D4ED8"
                strokeWidth="5.2"
                strokeLinecap="round"
              />
              <path
                d="M37 23 L41 27"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2"
                strokeLinecap="round"
              />

              {/* Drawn blue arrow nocked on the string pointing top-right */}
              <g>
                {/* Fletching feathers at nock */}
                <path
                  d="M11 45 L19 45 L15 49 Z M19 53 L19 45 L15 49 Z"
                  fill="#38BDF8"
                  stroke="#0B1120"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                {/* Arrow shaft */}
                <line
                  x1="15"
                  y1="49"
                  x2="51"
                  y2="13"
                  stroke="#0B1120"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <line
                  x1="15"
                  y1="49"
                  x2="51"
                  y2="13"
                  stroke="#60A5FA"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                {/* Broadhead arrowhead */}
                <polygon
                  points="57,7 44,12 52,20"
                  fill="#93C5FD"
                  stroke="#0B1120"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
              </g>
            </svg>
            <span
              className={`absolute font-mono-num font-black text-[#E0F2FE] leading-none select-none ${numSizeClass}`}
              style={NUM_OUTLINE_STYLE}
            >
              {rangeDisplay}
            </span>
          </div>
          {showGrades && rangeBand && (
            <span className="mt-0.5 text-[10px] font-mono-num font-bold text-sky-300">
              {rangeBand.grade}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
