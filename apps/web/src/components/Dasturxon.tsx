const LINE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.4,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** Uzbek teapot with the cotton-boll ("paxta") pattern. Drawn in a 100 × 90 box. */
function TeapotArt() {
  return (
    <g>
      <path
        d="M24 54c0-17 12-26 28-26s28 9 28 26c0 13-8 22-16 25H40c-8-3-16-12-16-25z"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <path d="M24 54c0-17 12-26 28-26s28 9 28 26c0 13-8 22-16 25H40c-8-3-16-12-16-25z" />
      <path d="M39 30c1-7 6-10 13-10s12 3 13 10M52 20v-3" />
      <circle cx="52" cy="13" r="3.6" fill="currentColor" />
      <path d="M25 47C15 45 14 34 5 31c1 16 8 29 22 34" />
      <path d="M78 43c17-6 21 21-3 27" />
      <path d="M41 79l-2 5h26l-2-5" />
      {/* Cotton boll */}
      <circle cx="52" cy="47" r="5.4" />
      <circle cx="44.6" cy="54" r="5.4" />
      <circle cx="59.4" cy="54" r="5.4" />
      <path d="M52 71V58M52 66c-6 0-10-2-12-6M52 66c6 0 10-2 12-6" />
    </g>
  );
}

function BowlArt() {
  return (
    <g>
      <path d="M2 4h42c0 14-8 22-15 25H17C10 26 2 18 2 4z" fill="currentColor" fillOpacity={0.14} />
      <path d="M2 4h42c0 14-8 22-15 25H17C10 26 2 18 2 4zM16 29l-1 4h16l-1-4" />
      <path d="M5 13l4.5-4 4.5 4 4.5-4 4.5 4 4.5-4 4.5 4 4.5-4 4 4" strokeWidth={1.8} />
    </g>
  );
}

/** A choynak and piyola: the small mark beside headings. */
export function TeaSet({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 150 90" className={className} aria-hidden {...LINE}>
      <TeapotArt />
      <g transform="translate(102 51)">
        <BowlArt />
      </g>
    </svg>
  );
}

/** A laid table: teapot, a lagan of plov with steam, tandir bread and a tea bowl. */
export function Dasturxon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 330 160" className={className} aria-hidden {...LINE}>
      <g transform="translate(0 56)">
        <TeapotArt />
      </g>
      {/* Lagan of plov */}
      <g>
        <path d="M116 112c8-26 26-40 50-40s42 14 50 40z" fill="currentColor" fillOpacity={0.14} />
        <path d="M116 112c8-26 26-40 50-40s42 14 50 40" />
        <path d="M100 112h132c-4 16-22 27-44 28h-44c-22-1-40-12-44-28z" />
        <path d="M112 122l8-5 8 5 8-5 8 5 8-5 8 5 8-5 8 5 8-5 8 5 8-5 8 5 8-5" strokeWidth={1.8} />
        <path d="M150 140l-2 4h36l-2-4" />
        {/* Rice, carrot and meat */}
        <path
          d="M140 98l7-3M154 88l7 3M172 86l6-4M188 100l7-2M164 103l8-1M178 94l5 4M148 106l5-3M200 107l5-1"
          strokeWidth={2}
        />
        <path d="M156 78c-2-7 4-11 10-11s12 4 10 11c-3 4-17 4-20 0zM166 67v-5M161 79V70M171 79V70" />
        <path
          d="M150 50c-6-7 6-12 0-20M166 46c-6-7 6-12 0-20M182 50c-6-7 6-12 0-20"
          opacity={0.7}
        />
      </g>
      {/* Tandir bread */}
      <g>
        <circle cx="276" cy="78" r="29" fill="currentColor" fillOpacity={0.14} />
        <circle cx="276" cy="78" r="29" />
        <circle cx="276" cy="78" r="18" />
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d="M276 73V65" transform={`rotate(${i * 45} 276 78)`} />
        ))}
        <circle cx="276" cy="78" r="1.6" fill="currentColor" />
      </g>
      <g transform="translate(252 111)">
        <BowlArt />
      </g>
    </svg>
  );
}
