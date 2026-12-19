import { useId } from 'react';

interface ChainLockOverlayProps {
  compact?: boolean;
  label?: string;
}

/**
 * Decorative overlay showing two crossed iron chains bound by a central padlock
 * to visually seal temporarily locked features.
 */
export function ChainLockOverlay({ compact = false, label }: ChainLockOverlayProps) {
  const uid = useId().replace(/:/g, '');
  const chainPatternId = `chain-links-${uid}`;
  const bodyGradId = `padlock-body-${uid}`;
  const shackleGradId = `padlock-shackle-${uid}`;

  const lockSizeClass = compact
    ? 'w-10 h-10 drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]'
    : 'w-16 h-16 sm:w-[74px] sm:h-[74px] drop-shadow-[0_5px_10px_rgba(0,0,0,0.7)]';

  return (
    <div
      className="absolute inset-0 z-20 pointer-events-auto rounded-[inherit] overflow-hidden bg-black/40 backdrop-blur-[1.5px] flex items-center justify-center cursor-not-allowed select-none"
      role="img"
      aria-label={label ?? 'Locked'}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
      }}
      onMouseDown={(e) => {
        e.stopPropagation();
      }}
    >
      {/* Two diagonal metallic chains crossing in an X */}
      <svg
        viewBox="0 0 240 120"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id={chainPatternId}
            width="24"
            height="14"
            patternUnits="userSpaceOnUse"
          >
            {/* Outer dark outline link */}
            <rect
              x="1"
              y="2.5"
              width="14"
              height="9"
              rx="4.5"
              fill="#475569"
              stroke="#0F172A"
              strokeWidth="1.6"
            />
            <rect x="4" y="5" width="8" height="4" rx="2" fill="#0F172A" fillOpacity="0.45" />
            <path d="M4.5 4.2 H11.5" stroke="#CBD5E1" strokeWidth="1.1" strokeLinecap="round" />
            {/* Interlocking perpendicular link */}
            <rect
              x="12"
              y="5.2"
              width="12"
              height="3.6"
              rx="1.8"
              fill="#94A3B8"
              stroke="#0F172A"
              strokeWidth="1.4"
            />
            <path d="M14.5 6.4 H21.5" stroke="#F1F5F9" strokeWidth="0.9" strokeLinecap="round" />
          </pattern>
        </defs>

        {/* Chain 1: top-left to bottom-right */}
        <g transform="translate(120 60) rotate(24)">
          <rect
            x="-190"
            y="-7.5"
            width="380"
            height="15"
            fill="rgba(0,0,0,0.45)"
            transform="translate(0 3)"
          />
          <rect x="-190" y="-7" width="380" height="14" fill={`url(#${chainPatternId})`} />
        </g>

        {/* Chain 2: top-right to bottom-left */}
        <g transform="translate(120 60) rotate(-24)">
          <rect
            x="-190"
            y="-7.5"
            width="380"
            height="15"
            fill="rgba(0,0,0,0.45)"
            transform="translate(0 3)"
          />
          <rect x="-190" y="-7" width="380" height="14" fill={`url(#${chainPatternId})`} />
        </g>
      </svg>

      {/* Central padlock binding the two chains together */}
      <svg
        viewBox="0 0 64 64"
        className={`relative z-10 shrink-0 ${lockSizeClass}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={shackleGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E2E8F0" />
            <stop offset="50%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
          <linearGradient id={bodyGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FCD34D" />
            <stop offset="55%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
        </defs>

        {/* Steel shackle */}
        <path
          d="M21 29 V20 A11 11 0 0 1 43 20 V29"
          fill="none"
          stroke="#0F172A"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M21 29 V20 A11 11 0 0 1 43 20 V29"
          fill="none"
          stroke={`url(#${shackleGradId})`}
          strokeWidth="5.4"
          strokeLinecap="round"
        />
        <path
          d="M23 19 A9 9 0 0 1 32 11"
          fill="none"
          stroke="#F8FAFC"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.85"
        />

        {/* Padlock body */}
        <rect
          x="13"
          y="26"
          width="38"
          height="31"
          rx="7"
          fill={`url(#${bodyGradId})`}
          stroke="#0F172A"
          strokeWidth="3.5"
        />
        {/* Metallic bevel shine */}
        <rect
          x="17"
          y="30"
          width="30"
          height="5"
          rx="2.5"
          fill="#FEF3C7"
          opacity="0.5"
        />
        {/* Corner rivets */}
        <circle cx="19" cy="51" r="1.8" fill="#78350F" />
        <circle cx="45" cy="51" r="1.8" fill="#78350F" />

        {/* Keyhole */}
        <circle cx="32" cy="40" r="4.8" fill="#1E1B18" />
        <path d="M29.4 42.5 L34.6 42.5 L35.8 50.5 L28.2 50.5 Z" fill="#1E1B18" />
        <circle cx="31.2" cy="39" r="1.2" fill="#44403C" opacity="0.65" />
      </svg>
    </div>
  );
}
