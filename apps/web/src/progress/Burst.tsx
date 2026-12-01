// A small confetti burst (pure CSS, respects reduced motion).
export function Burst({ n = 16 }: { n?: number }) {
  return (
    <span className="burst" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ '--a': `${(360 / n) * i}deg`, '--dist': `${46 + (i % 3) * 18}px` } as React.CSSProperties} />
      ))}
    </span>
  );
}
