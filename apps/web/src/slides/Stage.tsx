// Scales a 1920×1080 stage into its container (letterboxed, never distorted).
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export function Stage({ children, className }: { children: ReactNode; className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const box = boxRef.current!;
    const fit = () => setScale(Math.min(box.clientWidth / 1920, box.clientHeight / 1080));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={boxRef} className={`slide-box ${className ?? ''}`}>
      <div className="slide-fit" style={{ width: 1920 * scale, height: 1080 * scale }}>
        <div className="slide-scaler" style={{ transform: `scale(${scale})` }}>{children}</div>
      </div>
    </div>
  );
}
