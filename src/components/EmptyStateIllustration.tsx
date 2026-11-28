import { useId } from 'react';

export type EmptyIllustrationKind =
  | 'manual-aqi'
  | 'forecast-manual'
  | 'tracker-empty'
  | 'tracker-done-empty'
  | 'tracker-all-done'
  | 'chat-welcome'
  | 'community-empty';

interface EmptyStateIllustrationProps {
  kind: EmptyIllustrationKind;
  className?: string;
}

/**
 * Cohesive editorial SVG illustrations for every CleanBreath empty state.
 * Designed around CleanBreath's emerald, sky, amber, and violet tokens for light & dark themes.
 */
export function EmptyStateIllustration({
  kind,
  className = 'w-28 h-24',
}: EmptyStateIllustrationProps) {
  const uid = useId().replace(/:/g, '');

  if (kind === 'chat-welcome') {
    return (
      <svg
        viewBox="0 0 140 112"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-bg`} x1="18" y1="14" x2="122" y2="96" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.24" />
          </linearGradient>
          <linearGradient id={`${uid}-bubble`} x1="28" y1="22" x2="112" y2="86" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <ellipse cx="70" cy="60" rx="54" ry="38" fill={`url(#${uid}-bg)`} />
        {/* Floating secondary cloud bubble */}
        <rect x="82" y="20" width="38" height="24" rx="12" fill="#A78BFA" fillOpacity="0.25" stroke="#A78BFA" strokeOpacity="0.55" strokeWidth="1.5" />
        <circle cx="95" cy="32" r="2.2" fill="#A78BFA" />
        <circle cx="102" cy="32" r="2.2" fill="#38BDF8" />
        <circle cx="109" cy="32" r="2.2" fill="#34D399" />
        {/* Main clean-air chat bubble */}
        <path
          d="M28 46C28 34.954 36.954 26 48 26H86C97.046 26 106 34.954 106 46V64C106 75.046 97.046 84 86 84H55L38 96V84C32.477 84 28 79.523 28 74V46Z"
          fill={`url(#${uid}-bubble)`}
          fillOpacity="0.18"
          stroke={`url(#${uid}-bubble)`}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Breeze lines + leaf inside bubble */}
        <path d="M44 50H70C74 50 77 47 77 43.5C77 40 74 37.5 70.5 37.5C68 37.5 66 39 65.5 41" stroke="#34D399" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M42 61H78C82 61 85 64 85 67.5C85 71 82 73.5 78.5 73.5C76 73.5 74 72 73.5 70" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M94 42C86 43 80 48 79 56C87 55.5 93.5 50.5 94 42Z" fill="#34D399" />
      </svg>
    );
  }

  if (kind === 'community-empty') {
    return (
      <svg
        viewBox="0 0 160 112"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-sky`} x1="20" y1="14" x2="140" y2="96" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#34D399" stopOpacity="0.26" />
          </linearGradient>
          <linearGradient id={`${uid}-arc`} x1="24" y1="68" x2="136" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FBBF24" />
            <stop offset="50%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <ellipse cx="80" cy="64" rx="64" ry="38" fill={`url(#${uid}-sky)`} />
        {/* Clearing sky rainbow/breeze arc */}
        <path d="M26 62C38 28 74 16 112 28C122 31 130 37 136 44" stroke={`url(#${uid}-arc)`} strokeWidth="2.4" strokeLinecap="round" strokeDasharray="5 5" />
        {/* Left apartment block */}
        <rect x="30" y="54" width="28" height="42" rx="6" fill="#38BDF8" fillOpacity="0.22" stroke="#38BDF8" strokeWidth="1.8" />
        <rect x="36" y="62" width="5" height="6" rx="1.5" fill="#38BDF8" />
        <rect x="47" y="62" width="5" height="6" rx="1.5" fill="#38BDF8" />
        <rect x="36" y="74" width="5" height="6" rx="1.5" fill="#34D399" />
        <rect x="47" y="74" width="5" height="6" rx="1.5" fill="#34D399" />
        {/* Center community tower */}
        <rect x="64" y="40" width="32" height="56" rx="7" fill="#34D399" fillOpacity="0.24" stroke="#34D399" strokeWidth="2" />
        <rect x="71" y="49" width="6" height="7" rx="1.5" fill="#34D399" />
        <rect x="83" y="49" width="6" height="7" rx="1.5" fill="#34D399" />
        <rect x="71" y="62" width="6" height="7" rx="1.5" fill="#38BDF8" />
        <rect x="83" y="62" width="6" height="7" rx="1.5" fill="#38BDF8" />
        <rect x="76" y="78" width="8" height="18" rx="3" fill="#34D399" fillOpacity="0.55" />
        {/* Right neighbourhood house + tree */}
        <path d="M104 68L117 56L130 68V96H104V68Z" fill="#A78BFA" fillOpacity="0.22" stroke="#A78BFA" strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="113" y="78" width="8" height="18" rx="2.5" fill="#A78BFA" fillOpacity="0.5" />
        {/* Green tree canopy */}
        <circle cx="137" cy="75" r="10" fill="#34D399" fillOpacity="0.45" stroke="#34D399" strokeWidth="1.6" />
        <path d="M137 83V96" stroke="#34D399" strokeWidth="2" strokeLinecap="round" />
        {/* Ground baseline */}
        <path d="M22 96H142" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === 'tracker-all-done') {
    return (
      <svg
        viewBox="0 0 140 112"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-ring`} x1="34" y1="22" x2="106" y2="92" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <circle cx="70" cy="56" r="42" fill="#34D399" fillOpacity="0.14" />
        <circle cx="70" cy="56" r="32" fill="#34D399" fillOpacity="0.16" stroke={`url(#${uid}-ring)`} strokeWidth="2.5" />
        <path d="M55 56.5L65.5 67L86 45.5" stroke={`url(#${uid}-ring)`} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        {/* Sun & sparkle rays */}
        <circle cx="110" cy="28" r="5" fill="#FBBF24" fillOpacity="0.85" />
        <circle cx="28" cy="36" r="3.5" fill="#38BDF8" fillOpacity="0.75" />
        <circle cx="114" cy="76" r="3" fill="#A78BFA" fillOpacity="0.75" />
        <path d="M32 76C36 73 41 72 45 73" stroke="#34D399" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === 'tracker-done-empty' || kind === 'tracker-empty') {
    return (
      <svg
        viewBox="0 0 140 112"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-card`} x1="34" y1="18" x2="106" y2="96" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <ellipse cx="70" cy="60" rx="52" ry="38" fill="#34D399" fillOpacity="0.14" />
        {/* Checklist card */}
        <rect x="38" y="18" width="64" height="78" rx="14" fill="#38BDF8" fillOpacity="0.12" stroke={`url(#${uid}-card)`} strokeWidth="2" />
        <rect x="54" y="12" width="32" height="11" rx="5.5" fill={`url(#${uid}-card)`} />
        {/* Row 1 checked */}
        <circle cx="53" cy="41" r="6" fill="#34D399" fillOpacity="0.28" stroke="#34D399" strokeWidth="1.6" />
        <path d="M50.5 41L52.3 42.8L55.8 39" stroke="#34D399" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="64" y="38" width="26" height="6" rx="3" fill="#34D399" fillOpacity="0.5" />
        {/* Row 2 pending */}
        <circle cx="53" cy="59" r="6" stroke="#38BDF8" strokeOpacity="0.6" strokeWidth="1.6" strokeDasharray="3 2" />
        <rect x="64" y="56" width="22" height="6" rx="3" fill="#38BDF8" fillOpacity="0.35" />
        {/* Row 3 pending */}
        <circle cx="53" cy="77" r="6" stroke="#A78BFA" strokeOpacity="0.6" strokeWidth="1.6" strokeDasharray="3 2" />
        <rect x="64" y="74" width="18" height="6" rx="3" fill="#A78BFA" fillOpacity="0.35" />
        {/* Sprouting leaf accent */}
        <path d="M112 40C104 41 99 46 98 53C105 53 111 48 112 40Z" fill="#34D399" />
      </svg>
    );
  }

  if (kind === 'forecast-manual') {
    return (
      <svg
        viewBox="0 0 96 76"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <ellipse cx="48" cy="40" rx="38" ry="26" fill="#38BDF8" fillOpacity="0.14" />
        <circle cx="44" cy="38" r="20" fill="#38BDF8" fillOpacity="0.14" stroke="#38BDF8" strokeWidth="2" />
        <path d="M44 27V38L52 43" stroke="#34D399" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M62 28H78C81 28 83 26 83 23.5C83 21 81 19 78.5 19" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
        <path d="M60 48H75" stroke="#34D399" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  // Default: 'manual-aqi' (skyline + air dial clearing haze)
  return (
    <svg
      viewBox="0 0 150 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-dial`} x1="36" y1="74" x2="114" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="55%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#FB7185" />
        </linearGradient>
      </defs>
      <ellipse cx="75" cy="60" rx="58" ry="38" fill="#38BDF8" fillOpacity="0.14" />
      {/* Semi-circular AQI dial */}
      <path d="M37 74A38 38 0 0 1 113 74" stroke={`url(#${uid}-dial)`} strokeWidth="6" strokeLinecap="round" />
      <path d="M75 74L92 50" stroke="#34D399" strokeWidth="3" strokeLinecap="round" />
      <circle cx="75" cy="74" r="5" fill="#34D399" />
      {/* Breeze clouds */}
      <path d="M22 44H42" stroke="#38BDF8" strokeOpacity="0.65" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M108 38H128" stroke="#34D399" strokeOpacity="0.65" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M26 88H124" stroke="currentColor" strokeOpacity="0.18" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
