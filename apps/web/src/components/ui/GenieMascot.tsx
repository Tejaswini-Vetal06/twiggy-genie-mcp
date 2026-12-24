export function GenieMascot({
  size = 88,
  animated = true,
  mood = 'happy',
  className = '',
}: {
  size?: number;
  animated?: boolean;
  mood?: 'happy' | 'waving' | 'thinking';
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${animated ? 'animate-genie-float' : ''} ${className}`}
      aria-label="Twiggy Genie Mascot"
    >
      <defs>
        <linearGradient id="gm-body" x1="28" y1="20" x2="92" y2="104" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF884D" />
          <stop offset="1" stopColor="#FF6B2C" />
        </linearGradient>
        <linearGradient id="gm-glow" x1="60" y1="6" x2="60" y2="112" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF1E8" />
          <stop offset="1" stopColor="#FFD2B8" />
        </linearGradient>
      </defs>

      {/* Soft aura circle */}
      <circle cx="60" cy="60" r="52" fill="url(#gm-glow)" opacity="0.65" />

      {/* Sparkles */}
      <path d="M22 30L24 35L29 37L24 39L22 44L20 39L15 37L20 35L22 30Z" fill="#FF6B2C" />
      <path d="M97 26L98.5 30L102.5 31.5L98.5 33L97 37L95.5 33L91.5 31.5L95.5 30L97 26Z" fill="#FF6B2C" />

      {/* Lamp base */}
      <path d="M40 94H80L72 104H48L40 94Z" fill="#242424" />
      <ellipse cx="60" cy="94" rx="22" ry="5" fill="#FF6B2C" />
      {/* Lamp swirl tail */}
      <path
        d="M60 93C60 85 51 81 51 74C51 69 69 69 69 74C69 81 60 85 60 93Z"
        fill="#FFD2B8"
      />

      {/* Genie chef-genie torso & head */}
      <rect x="33" y="34" width="54" height="46" rx="25" fill="url(#gm-body)" />

      {/* Turban / Toque crown with jewel */}
      <path
        d="M36 39C36 25 46.5 18 60 18C73.5 18 84 25 84 39H36Z"
        fill="#FFFFFF"
        stroke="#FFD2B8"
        strokeWidth="2.5"
      />
      <path d="M60 11L62.5 16.5L68 19L62.5 21.5L60 27L57.5 21.5L52 19L57.5 16.5L60 11Z" fill="#FF6B2C" />
      <circle cx="60" cy="30" r="4" fill="#FF6B2C" />

      {/* Friendly face */}
      <rect x="41" y="42" width="38" height="26" rx="13" fill="#FFFDFC" />
      {mood === 'thinking' ? (
        <>
          <circle cx="52" cy="54" r="3" fill="#242424" />
          <path d="M65 54H71" stroke="#242424" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M56 61.5C58.5 60.5 62 60.5 64 62" stroke="#FF6B2C" strokeWidth="2.4" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="51" cy="53" r="3" fill="#242424" />
          <circle cx="69" cy="53" r="3" fill="#242424" />
          <circle cx="46.5" cy="57.5" r="2.6" fill="#FFD2B8" />
          <circle cx="73.5" cy="57.5" r="2.6" fill="#FFD2B8" />
          <path
            d="M54 59.5C56 63 64 63 66 59.5"
            stroke="#FF6B2C"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </>
      )}

      {/* Serving bowl / waving hand */}
      {mood === 'waving' ? (
        <path
          d="M87 56C94 52 99 45 96 39"
          stroke="#FF6B2C"
          strokeWidth="6"
          strokeLinecap="round"
        />
      ) : (
        <g transform="translate(81, 61)">
          <path d="M0 4H22C22 10 17 15 11 15C5 15 0 10 0 4Z" fill="#FFFFFF" stroke="#242424" strokeWidth="2" />
          <path d="M5 1C6 -2 10 -2 11 1" stroke="#22A06B" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
