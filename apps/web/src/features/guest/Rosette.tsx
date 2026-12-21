/** Suzani flower: twelve petals around a teal heart, from the brand book. */
export function Rosette({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <g fill="#C9A14A">
        {Array.from({ length: 12 }, (_, i) => (
          <ellipse key={i} cx="50" cy="24" rx="7" ry="18" transform={`rotate(${i * 30} 50 50)`} />
        ))}
      </g>
      <circle cx="50" cy="50" r="20" fill="#0F5E63" />
      <g fill="#F0EEE9">
        {Array.from({ length: 12 }, (_, i) => (
          <ellipse
            key={i}
            cx="50"
            cy="36"
            rx="4"
            ry="10"
            transform={`rotate(${15 + i * 30} 50 50)`}
          />
        ))}
      </g>
      <circle cx="50" cy="50" r="7" fill="#C9A14A" />
    </svg>
  );
}
