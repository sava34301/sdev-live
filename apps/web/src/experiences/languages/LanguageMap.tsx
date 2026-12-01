// "One language, twenty-six ways to write it." — ported from the sdev.codes
// home page (sdev-org/sdev: src/components/home/DialectMap.tsx). Keywords come
// from SDEV's own lexer tables; the sample really runs in each language.
import { useEffect, useMemo, useRef, useState } from 'react';
import { KEYWORD_TABLES } from '@/lang/tools/translator';
import { useLang } from '../../i18n';
import { playSdev } from '../../sdev/client';
import type { PlayResult } from '../../sdev/types';
import { WORLD_LAND_PATH } from './worldLand';
import { highlightLine } from '../../sdev/highlight';
import { noteRun, ranLanguage } from '../../progress/progress';

export const COORDS: Record<string, [number, number]> = {
  English: [-0.13, 51.5], Spanish: [-3.7, 40.4], French: [2.35, 48.85], German: [13.4, 52.5], Portuguese: [-9.14, 38.7],
  Italian: [12.5, 41.9], Dutch: [4.9, 52.37], Russian: [37.6, 55.75], Chinese: [116.4, 39.9], Japanese: [139.7, 35.7],
  Korean: [127, 37.5], Arabic: [31.2, 30.0], Hindi: [77.2, 28.6], Turkish: [32.85, 39.9], Polish: [21, 52.2],
  Swedish: [18.07, 59.33], Norwegian: [10.75, 59.9], Danish: [12.57, 55.68], Finnish: [24.94, 60.17], Greek: [23.73, 37.98],
  Hebrew: [35.2, 31.77], Ukrainian: [30.52, 50.45], Czech: [14.42, 50.08], Romanian: [26.1, 44.43], Hungarian: [19.04, 47.5],
  Bulgarian: [23.32, 42.7],
};
const TABLES = KEYWORD_TABLES as Record<string, Record<string, string>>;
export const LANGS = ['English', ...Object.keys(TABLES)].filter((l) => COORDS[l]);
export const SHOWN = ['forge', 'be', 'speak', 'conjure', 'yield', 'ponder', 'otherwise', 'cycle', 'iterate', 'through', 'essence', 'attempt'];
export const SAMPLE = `conjure scale(x) ::\n  yield x * 2\n;;\n\nforge n be 1\ncycle n <= 3 ::\n  speak("Step " + n + " → " + scale(n))\n  n be n + 1\n;;`;
const VIEWS = { world: [0, 20, 1000, 395], europe: [425, 45, 317, 125] } as const;
type View = keyof typeof VIEWS;
export const project = ([lon, lat]: [number, number]) => [((lon + 180) / 360) * 1000, ((90 - lat) / 180) * 500];
export const BG_NAMES: Record<string, string> = {
  English: 'Английски', Spanish: 'Испански', French: 'Френски', German: 'Немски', Portuguese: 'Португалски', Italian: 'Италиански',
  Dutch: 'Нидерландски', Russian: 'Руски', Chinese: 'Китайски', Japanese: 'Японски', Korean: 'Корейски', Arabic: 'Арабски',
  Hindi: 'Хинди', Turkish: 'Турски', Polish: 'Полски', Swedish: 'Шведски', Norwegian: 'Норвежки', Danish: 'Датски', Finnish: 'Фински',
  Greek: 'Гръцки', Hebrew: 'Иврит', Ukrainian: 'Украински', Czech: 'Чешки', Romanian: 'Румънски', Hungarian: 'Унгарски', Bulgarian: 'Български',
};

export const reverseTable = (lang: string) => {
  const rev: Record<string, string> = {};
  if (lang === 'English') return rev;
  for (const [native, en] of Object.entries(TABLES[lang] ?? {})) rev[en] ??= native;
  return rev;
};
export const translateTo = (code: string, rev: Record<string, string>) =>
  code.split(/("(?:[^"\\]|\\.)*")/).map((seg, i) => (i % 2 ? seg : seg.replace(/[\p{L}_][\p{L}\p{N}_]*/gu, (w) => rev[w] ?? w))).join('');

function useViewBox(view: View) {
  const [vb, setVb] = useState<number[]>([...VIEWS.europe]);
  const from = useRef(vb);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    const b = VIEWS[view];
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min((t - start) / 700, 1);
      const e = 1 - Math.pow(1 - k, 4);
      const next = a.map((v, i) => v + (b[i] - v) * e);
      setVb(next);
      from.current = next;
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [view]);
  return vb;
}

export default function LanguageMap() {
  const { lang: ui } = useLang();
  const [lang, setLang] = useState('Bulgarian');
  const [view, setView] = useState<View>('europe');
  const [res, setRes] = useState<PlayResult | null>(null);
  const [busy, setBusy] = useState(false);
  const vb = useViewBox(view);
  const rev = useMemo(() => reverseTable(lang), [lang]);
  const code = useMemo(() => translateTo(SAMPLE, rev), [rev]);
  const natives = useMemo(() => new Set(Object.values(rev)), [rev]);
  const r = vb[2] / 140;
  const name = (l: string) => (ui === 'bg' ? BG_NAMES[l] ?? l : l);
  const choose = (l: string) => { setLang(l); setRes(null); };

  return (
    <div className="langmap">
      <div className="langmap-map dots">
        <div className="langmap-views">
          {(Object.keys(VIEWS) as View[]).map((v) => (
            <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{ui === 'bg' ? (v === 'world' ? 'Свят' : 'Европа') : v}</button>
          ))}
        </div>
        <span className="langmap-count">{LANGS.length} {ui === 'bg' ? 'езика' : 'languages'}</span>
        <svg viewBox={vb.join(' ')} preserveAspectRatio="xMidYMid meet" role="img" aria-label="map">
          <path d={WORLD_LAND_PATH} fill="color-mix(in srgb, var(--text) 8%, transparent)" stroke="color-mix(in srgb, var(--text) 25%, transparent)" strokeWidth={vb[2] / 1400} />
          {LANGS.map((l) => {
            const [x, y] = project(COORDS[l]);
            const active = l === lang;
            return (
              <g key={l} onClick={() => choose(l)} style={{ cursor: 'pointer' }}>
                <circle cx={x} cy={y} r={r * 3} fill="transparent" />
                {active && <circle cx={x} cy={y} r={r * 2.2} fill="rgba(205, 255, 41, .45)"><animate attributeName="r" values={`${r * 1.2};${r * 3};${r * 1.2}`} dur="2.4s" repeatCount="indefinite" /></circle>}
                <circle cx={x} cy={y} r={active ? r * 1.15 : r * 0.8} fill={active ? 'var(--text)' : 'var(--primary)'} stroke="var(--card)" strokeWidth={r * 0.35} />
                {active && (
                  <text x={x + r * 1.8} y={y + r * 0.6} fontSize={r * 2.4} fontFamily="Geist Mono, monospace" fill="var(--text)" style={{ paintOrder: 'stroke', stroke: 'var(--card)', strokeWidth: r * 0.8 }}>
                    {name(l)} · {l === 'English' ? 'forge' : rev.forge}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="chips scroll">
        {LANGS.map((l) => <button key={l} className={`chip ${l === lang ? 'on' : ''}`} onClick={() => choose(l)}>{name(l)}</button>)}
      </div>
      <div className="langmap-sel">
        <span className="label">{ui === 'bg' ? 'Избран' : 'Selected'}</span>
        <div className="langmap-name"><h3>{name(lang)}</h3><span>{rev.forge ?? 'forge'}</span></div>
        <dl className="kw-table">
          {SHOWN.map((k) => <div key={k}><dt>{k}</dt><dd>{rev[k] ?? k}</dd></div>)}
        </dl>
      </div>
      <div className="play-frame">
        <div className="play-bar">
          <span className="play-dots" aria-hidden="true"><i /><i /><i /></span>
          <span className="play-edition">hello-{lang.toLowerCase()}.sdev</span>
          <button className="play-run" disabled={busy} onClick={async () => { setBusy(true); const r = await playSdev(code); setRes(r); setBusy(false); if (!r.error) { ranLanguage(lang); noteRun({ ok: true }); } }}>▶ Run</button>
        </div>
        <pre className="code play-canon" dir="auto">
          {code.split('\n').map((line, n) => (
            <span className="ln" key={n}>
              {highlightLine(line).map((t, i) => (natives.has(t.text) ? <span key={i} className="t-kw">{t.text}</span> : t.kind === 'text' ? t.text : <span key={i} className={`t-${t.kind}`}>{t.text}</span>))}
              {'\n'}
            </span>
          ))}
        </pre>
        {res && (
          <div className="play-out">
            <pre className="output-lines">{res.lines.map((l, i) => <span key={i} className="ol" style={{ animationDelay: `${i * 60}ms` }}>{l}</span>)}</pre>
            {res.error ? <p className="play-err">{res.error}</p> : <p className="output-ok">✓ {res.ms.toFixed(1)} ms</p>}
          </div>
        )}
      </div>
    </div>
  );
}
