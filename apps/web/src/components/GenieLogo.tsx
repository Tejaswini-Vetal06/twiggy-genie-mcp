import { useId } from 'react';

export function GenieLogo({ size = 36, className = '' }: { size?: number; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `tg-bg-${uid}`;
  const steamId = `tg-steam-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Twiggy Genie logo"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F7A623" />
          <stop offset="1" stopColor="#FFB938" />
        </linearGradient>
        <linearGradient id={steamId} x1="32" y1="10" x2="32" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#FFF4DF" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} />

      {/* Fresh lime sparkle star rising from bowl-lamp */}
      <path
        d="M32 8.5L34.1 14L39.5 16L34.1 18L32 23.5L29.9 18L24.5 16L29.9 14L32 8.5Z"
        fill="#FFFFFF"
      />
      <circle cx="45" cy="14" r="3" fill="#8CC63F" />
      <path
        d="M23 26C21 23 22 19.5 24.5 18"
        stroke={`url(#${steamId})`}
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.92"
      />
      <path
        d="M41 26C43 23 42 19.5 39.5 18"
        stroke={`url(#${steamId})`}
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.92"
      />

      {/* Food bowl + genie lamp silhouette */}
      <path
        d="M17 31C17 28.8 23.7 27 32 27C40.3 27 47 28.8 47 31"
        fill="#FFF4DF"
        opacity="0.96"
      />
      <path d="M44 35C50 34 53.5 30.5 55.5 26C53.2 27.6 50.2 28.6 47 28.8" fill="#FFF4DF" />
      <path
        d="M18 32C13 31 10.5 34.5 11.5 38.5C12.3 41.6 15.5 42.5 19 41.5"
        stroke="#FFF4DF"
        strokeWidth="3.2"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M16 32H48C48 41.4 40.8 48 32 48C23.2 48 16 41.4 16 32Z" fill="#FFFFFF" />
      <path d="M19.5 36.5H44.5" stroke="#8CC63F" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
      <path d="M25 51.5H39L36 47.5H28L25 51.5Z" fill="#161616" />
      <rect x="22" y="51.2" width="20" height="3" rx="1.5" fill="#161616" />
    </svg>
  );
}
