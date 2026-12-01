// Renders one 1920×1080 slide, scaled proportionally into its container
// (letterboxed, never distorted). Entrance animations replay on every change.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Slide } from './deck';

const W = 1920;
const H = 1080;
const EASE = 'cubic-bezier(0.2, 0.7, 0.2, 1)';

function reducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** "rise" with delays d1–d5…: the slide's top-level blocks enter one after another. */
function playEntrance(root: HTMLElement) {
  if (reducedMotion()) return;
  const frames = root.querySelectorAll<HTMLElement>('.slide > [data-frame-id]');
  let i = 0;
  frames.forEach((frame) => {
    const blocks = frame.querySelectorAll<HTMLElement>(':scope > [data-node-path=""] > *');
    const targets = blocks.length ? Array.from(blocks) : [frame];
    for (const el of targets) {
      const delay = Math.min(i, 6) * 70;
      el.animate(
        [{ opacity: 0, transform: 'translateY(48px)' }, { opacity: 1, transform: 'none' }],
        { duration: 380, delay, easing: EASE, fill: 'backwards' },
      );
      i++;
    }
  });
}

export function SlideView({ slide, animate = false, overlay, className }: { slide: Slide; animate?: boolean; overlay?: ReactNode; className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useLayoutEffect(() => {
    const box = boxRef.current!;
    const fit = () => setScale(Math.min(box.clientWidth / W, box.clientHeight / H));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (animate && contentRef.current) playEntrance(contentRef.current);
  }, [slide.id, animate]);

  return (
    <div ref={boxRef} className={`slide-box ${className ?? ''}`}>
      <div className="slide-fit" style={{ width: W * scale, height: H * scale }}>
        <div className="slide-scaler" style={{ transform: `scale(${scale})` }}>
          <div key={slide.id} ref={contentRef} className="slide-content" dangerouslySetInnerHTML={{ __html: slide.html }} />
          {overlay}
        </div>
      </div>
    </div>
  );
}
