// "Покажи превода": each line of your dialect above its English SDEV, with a
// drawn line connecting every one of your words to the word it becomes.
import { useLayoutEffect, useRef, useState } from 'react';
import { ENGLISH, pieces, type Words } from './dialect';

export function TranslationLines({ code, words }: { code: string; words: Words }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<{ d: string; slot: string }[]>([]);
  const mineLines = code.split('\n');

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const draw = () => {
      const b = box.getBoundingClientRect();
      const out: { d: string; slot: string }[] = [];
      box.querySelectorAll<HTMLElement>('[data-from]').forEach((from) => {
        const to = box.querySelector<HTMLElement>(`[data-to="${from.dataset.from}"]`);
        if (!to) return;
        const f = from.getBoundingClientRect();
        const t = to.getBoundingClientRect();
        const x1 = f.left + f.width / 2 - b.left + box.scrollLeft;
        const y1 = f.bottom - b.top;
        const x2 = t.left + t.width / 2 - b.left + box.scrollLeft;
        const y2 = t.top - b.top;
        const my = (y1 + y2) / 2;
        out.push({ d: `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`, slot: from.dataset.slot ?? '' });
      });
      setPaths(out);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(box);
    return () => ro.disconnect();
  }, [code, words]);

  let k = 0;
  return (
    <div className="tr-lines code" ref={boxRef}>
      <svg className="tr-svg" aria-hidden="true">
        {paths.map((p, i) => <path key={i} d={p.d} className={`s-${p.slot}`} style={{ animationDelay: `${i * 60}ms` }} />)}
      </svg>
      {mineLines.map((line, n) => {
        const mine = pieces(line, words);
        const en = pieces(line, words).map((p) => (p.slot ? { text: ENGLISH[p.slot], slot: p.slot } : p));
        const ids = mine.map((p) => (p.slot ? `w${k++}` : ''));
        return (
          <div key={n} className="tr-pair">
            <div className="tr-row mine">{mine.map((p, i) => (p.slot ? <span key={i} data-from={ids[i]} data-slot={p.slot} className={`kw-slot s-${p.slot}`}>{p.text}</span> : <span key={i}>{p.text}</span>))}</div>
            <div className="tr-row en">{en.map((p, i) => (p.slot ? <span key={i} data-to={ids[i]} className={`kw-slot s-${p.slot}`}>{p.text}</span> : <span key={i}>{p.text}</span>))}</div>
          </div>
        );
      })}
    </div>
  );
}
