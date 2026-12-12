import type { MatildaMood } from '../types/browser';

interface MatildaMascotProps {
  mood: MatildaMood;
  size?: number;
}

export function MatildaMascot({ mood, size = 60 }: MatildaMascotProps) {
  return (
    <svg
      className="matilda-svg shrink-0 overflow-visible"
      width={size}
      height={size}
      viewBox="0 0 120 120"
      data-mood={mood}
      role="img"
      aria-label={`Matilda mascot (${mood})`}
    >
      <g className="matilda-thinking-dots">
        <circle className="matilda-dot-1" cx="44" cy="10" r="4" fill="#f472b6" />
        <circle className="matilda-dot-2" cx="60" cy="8" r="4.5" fill="#c084fc" />
        <circle className="matilda-dot-3" cx="76" cy="10" r="4" fill="#f472b6" />
      </g>

      <g className="matilda-happy-sparkles" fill="#fde047">
        <path d="M18 26 L20 20 L22 26 L28 28 L22 30 L20 36 L18 30 L12 28 Z" />
        <path d="M100 22 L102 17 L104 22 L109 24 L104 26 L102 31 L100 26 L95 24 Z" />
      </g>

      {/* Back hair (purple bob) */}
      <path
        d="M24 64 C22 34, 40 20, 60 20 C80 20, 98 34, 96 64 C98 86, 92 98, 82 100 L38 100 C28 98, 22 86, 24 64 Z"
        fill="#6d28d9"
      />

      {/* Collar / shoulders */}
      <path d="M36 102 C36 92, 84 92, 84 102 L90 116 L30 116 Z" fill="#3b1d6e" />
      <path d="M48 96 L60 107 L72 96 Z" fill="#f472b6" />

      {/* Neck & face */}
      <rect x="53" y="84" width="14" height="14" rx="6" fill="#ffe4d6" />
      <path
        d="M32 54 C32 34, 88 34, 88 54 C88 76, 75 91, 60 91 C45 91, 32 76, 32 54 Z"
        fill="#ffe8dc"
      />

      {/* Soft blush */}
      <ellipse cx="42" cy="69" rx="6.5" ry="3.5" fill="#f472b6" opacity="0.45" />
      <ellipse cx="78" cy="69" rx="6.5" ry="3.5" fill="#f472b6" opacity="0.45" />

      {/* Open sparkling eyes */}
      <g className="matilda-open-eyes">
        <ellipse cx="46" cy="59" rx="7" ry="8.5" fill="#ffffff" />
        <ellipse cx="46.5" cy="60" rx="5.2" ry="6.8" fill="#5b21b6" />
        <circle cx="46.5" cy="61" r="2.8" fill="#1e1b4b" />
        <circle cx="44" cy="56.5" r="2.2" fill="#ffffff" />
        <circle cx="49" cy="63.5" r="1.1" fill="#f9a8d4" />
        <path
          d="M38.5 53 Q46 49 53.5 53"
          stroke="#2e1065"
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
        />

        <ellipse cx="74" cy="59" rx="7" ry="8.5" fill="#ffffff" />
        <ellipse cx="73.5" cy="60" rx="5.2" ry="6.8" fill="#5b21b6" />
        <circle cx="73.5" cy="61" r="2.8" fill="#1e1b4b" />
        <circle cx="71" cy="56.5" r="2.2" fill="#ffffff" />
        <circle cx="76" cy="63.5" r="1.1" fill="#f9a8d4" />
        <path
          d="M66.5 53 Q74 49 81.5 53"
          stroke="#2e1065"
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
        />
      </g>

      {/* Happy curved eyes */}
      <g
        className="matilda-happy-eyes"
        stroke="#2e1065"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      >
        <path d="M39 60 Q46 51 53 60" />
        <path d="M67 60 Q74 51 81 60" />
      </g>

      {/* Mouth */}
      <path
        d="M55 77 Q60 82 65 77"
        stroke="#be185d"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />

      {/* Purple bob bangs & side locks */}
      <path
        d="M27 56 C27 30, 44 19, 60 19 C76 19, 93 30, 93 56 C91 44, 83 38, 76 47 C72 37, 64 36, 60 47 C56 36, 48 37, 44 47 C37 38, 29 44, 27 56 Z"
        fill="#8b5cf6"
      />
      <path d="M25 52 C23 68, 26 84, 33 93 C32 78, 32 65, 34 52 Z" fill="#7c3aed" />
      <path d="M95 52 C97 68, 94 84, 87 93 C88 78, 88 65, 86 52 Z" fill="#7c3aed" />
      <path
        d="M40 31 Q60 24 80 31"
        stroke="#c4b5fd"
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
        opacity="0.65"
      />

      {/* Pink hair clip with "и" */}
      <g transform="translate(74, 24) rotate(12)">
        <rect
          x="0"
          y="0"
          width="22"
          height="16"
          rx="6"
          fill="#ec4899"
          stroke="#fbcfe8"
          strokeWidth="1.5"
        />
        <text
          x="11"
          y="12"
          textAnchor="middle"
          fontFamily="Plus Jakarta Sans, sans-serif"
          fontSize="11"
          fontWeight="700"
          fill="#ffffff"
        >
          и
        </text>
      </g>
    </svg>
  );
}
