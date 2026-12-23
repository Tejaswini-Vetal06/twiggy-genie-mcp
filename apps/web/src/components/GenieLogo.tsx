export function GenieLogo({ size = 36, className = '' }: { size?: number; className?: string }) {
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
        <linearGradient id="tg-bg" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E0531F" />
          <stop offset="1" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id="tg-steam" x1="32" y1="10" x2="32" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF8EB" />
          <stop offset="1" stopColor="#FFE1B8" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#tg-bg)" />

      {/* Sparkle star from rising steam */}
      <path
        d="M32 9L33.9 14.1L39 16L33.9 17.9L32 23L30.1 17.9L25 16L30.1 14.1L32 9Z"
        fill="#FFFBEB"
      />
      {/* Gentle steam curls */}
      <path
        d="M23 26C21 23 22 19.5 24.5 18"
        stroke="url(#tg-steam)"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.9"
      />
      <path
        d="M41 26C43 23 42 19.5 39.5 18"
        stroke="url(#tg-steam)"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.9"
      />

      {/* Food bowl + genie lamp silhouette */}
      {/* Lamp lid / dome rim */}
      <path
        d="M17 31C17 28.8 23.7 27 32 27C40.3 27 47 28.8 47 31"
        fill="#FFF6E8"
        opacity="0.96"
      />
      {/* Lamp spout curving up on the right */}
      <path
        d="M44 35C50 34 53.5 30.5 55.5 26C53.2 27.6 50.2 28.6 47 28.8"
        fill="#FFF6E8"
      />
      {/* Lamp handle loop on the left */}
      <path
        d="M18 32C13 31 10.5 34.5 11.5 38.5C12.3 41.6 15.5 42.5 19 41.5"
        stroke="#FFF6E8"
        strokeWidth="3.2"
        strokeLinecap="round"
        fill="none"
      />
      {/* Main bowl body */}
      <path
        d="M16 32H48C48 41.4 40.8 48 32 48C23.2 48 16 41.4 16 32Z"
        fill="#FFFBF5"
      />
      {/* Subtle chili-orange bowl accent stripe */}
      <path
        d="M19.5 36.5H44.5"
        stroke="#E0531F"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.35"
      />
      {/* Pedestal base */}
      <path
        d="M25 51.5H39L36 47.5H28L25 51.5Z"
        fill="#FFF6E8"
      />
      <rect x="22" y="51.2" width="20" height="3" rx="1.5" fill="#FFFBF5" />
    </svg>
  );
}
