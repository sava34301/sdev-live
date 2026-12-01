// The "Live" deck: the same 15 slides (texts and speaker notes from the Claude
// Slides export), redesigned in the sdev.codes style, with live parts that
// really run on the presenter's laptop — the SDEV engine in a Web Worker.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import config from '@content/config.json';
import { playSdev } from '../sdev/client';
import type { PlayResult } from '../sdev/types';
import { CodeBlock } from '../cards/CodeBlock';
import { canvasSize, drawCommands } from '../cards/canvasDraw';
import { QrCode } from '../slides/QrCode';
import { ALL_EXAMPLES } from '../experiences/playground/examples';
import { WORLD_LAND_PATH } from '../experiences/languages/worldLand';
import { COORDS, LANGS, SHOWN, project, reverseTable } from '../experiences/languages/LanguageMap';
import './live-deck.css';

const TOTAL = 15;
const d = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

// ---- Live runs (cached per code, so revisiting a slide is instant) ----------
const runs = new Map<string, Promise<PlayResult>>();
function useRun(code: string, enabled = true): PlayResult | null {
  const [r, setR] = useState<PlayResult | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    if (!runs.has(code)) runs.set(code, playSdev(code));
    runs.get(code)!.then((x) => { if (alive) setR(x); });
    return () => { alive = false; };
  }, [code, enabled]);
  return r;
}

function LiveCanvas({ result, className }: { result: PlayResult | null; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!result?.commands.length || !ref.current) return;
    const s = canvasSize(result.commands);
    ref.current.width = s.width;
    ref.current.height = s.height;
    drawCommands(ref.current, result.commands);
  }, [result]);
  return <canvas ref={ref} className={`ld-canvas ${result?.commands.length ? 'in' : ''} ${className ?? ''}`} />;
}

function Out({ result, delay = 0 }: { result: PlayResult | null; delay?: number }) {
  if (!result) return <div className="ld-out wait">▍</div>;
  return (
    <div className="ld-out">
      {result.lines.map((l, i) => <div key={i} className="ld-line" style={d(delay + i * 260)}>› {l}</div>)}
      {result.error && <div className="ld-line err" style={d(delay)}>{result.error}</div>}
      {!result.error && <div className="ld-ok" style={d(delay + result.lines.length * 260)}>✓ {result.ms.toFixed(1)} ms</div>}
    </div>
  );
}

function Count({ to, delay = 0, group = false }: { to: number; delay?: number; group?: boolean }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now() + delay;
    const dur = 1400;
    const tick = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - start) / dur));
      setN(Math.round(to * (1 - Math.pow(1 - k, 4))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, delay]);
  return <>{group ? n.toLocaleString('bg-BG').replace(/ /g, ' ') : n}</>;
}

// ---- Chrome ---------------------------------------------------------------
function Frame({ n, label, right, tone = 'paper', children }: { n: number; label: string; right?: string; tone?: 'paper' | 'ink' | 'lime'; children: ReactNode }) {
  return (
    <div className={`ld-slide tone-${tone}`}>
      <header className="ld-eyebrow">
        <span className="ld-label">§{String(n - 1).padStart(2, '0')} — {label}</span>
        {right && <span className="ld-label">{right}</span>}
      </header>
      {children}
      <footer className="ld-foot">
        <span className="ld-logo"><i>S.</i>sdev</span>
        <span className="ld-label">{String(n).padStart(2, '0')} / {TOTAL}</span>
      </footer>
    </div>
  );
}

function H({ children, size = 128, className }: { children: ReactNode; size?: number; className?: string }) {
  return <h1 className={`ld-h ${className ?? ''}`} style={{ fontSize: size }}>{children}</h1>;
}
const Ser = ({ children }: { children: ReactNode }) => <span className="ld-serif">{children}</span>;
const Line = ({ i, children }: { i: number; children: ReactNode }) => <span className="ld-mask"><span style={d(i * 110)}>{children}</span></span>;

// ---- Slides ---------------------------------------------------------------
const FORGE = ['forjar', 'forger', 'schmieden', 'forgiare', 'smeden', 'ковать', '铸造', '鍛造', '단조', 'dövmek', 'kuć', 'smida', 'σφυρηλατώ', 'кувати', 'kovat', 'forja', 'kovácsol', 'изкова'];

function Cover() {
  return (
    <div className="ld-slide tone-paper ld-cover">
      <header className="ld-eyebrow">
        <span className="ld-logo big"><i>S.</i>sdev</span>
        <span className="ld-pill">Национален есенен турнир по ИТ „Джон Атанасов“</span>
      </header>
      <div className="ld-cover-main">
        <H size={176}>
          <Line i={0}>Пиши код</Line>
          <Line i={1}>така, както</Line>
          <Line i={2}><Ser>говориш.</Ser><span className="ld-cursor" /></Line>
        </H>
        <div className="ld-qr-card ldrv" style={d(500)}>
          <QrCode text={config.publicUrl.toUpperCase()} size={300} dark="#13161B" light="#FFFFFF" />
          <span className="ld-label">Пробвай на телефона</span>
          <b>{config.qrText}</b>
        </div>
      </div>
      <p className="ld-sub ldrv" style={d(380)}>Езикът за програмиране, който разбира и български.</p>
      <div className="ld-ticker"><div className="ld-ticker-track">{[...FORGE, ...FORGE].map((w, i) => <span key={i}>{w}<i>/</i></span>)}</div></div>
      <footer className="ld-foot"><span className="ld-who">Сава Миланов · VII а клас</span><span className="ld-label">ПМГ „Христо Смирненски“, гр. Перник</span></footer>
    </div>
  );
}

const HELLO = [
  { n: '01', lang: 'HTML+CSS', what: 'за сайт', code: '<p>Здравей</p>' },
  { n: '02', lang: 'JavaScript', what: 'за логика', code: 'console.log("Здравей");' },
  { n: '03', lang: 'C++', what: 'за платки', code: '#include <iostream>\nint main() {\n  std::cout << "Здравей";\n}' },
  { n: '04', lang: 'Python', what: 'за данни', code: 'print("Здравей")' },
];
function Problem() {
  const r = useRun('speak("Здравей")');
  return (
    <Frame n={2} label="Проблемът днес">
      <H size={120}><Line i={0}>Пет езика за <Ser>една идея?</Ser></Line></H>
      <div className="ld-grid4">
        {HELLO.map((h, i) => (
          <div key={h.n} className="ld-card ldrv" style={d(250 + i * 120)}>
            <span className="ld-label">{h.n} · {h.what}</span>
            <b className="ld-strike">{h.lang}</b>
            <CodeBlock code={h.code} />
          </div>
        ))}
      </div>
      <div className="ld-answer ldrv" style={d(900)}>
        <span className="ld-chip">Scratch</span>
        <span>Помага в началото, но бързо удря таван и не води до истински проекти.</span>
        <span className="ld-sdev"><CodeBlock code={'speak("Здравей")'} /><Out result={r} delay={1300} /></span>
      </div>
    </Frame>
  );
}

function Idea() {
  const canvas = useRun(ALL_EXAMPLES.find((e) => e.id === 'canvas')!.code);
  const pipe = useRun(ALL_EXAMPLES.find((e) => e.id === 'pipe')!.code);
  const blink = useRun(ALL_EXAMPLES.find((e) => e.id === 'blink')!.code);
  return (
    <Frame n={3} label="Отговорът SDEV" tone="lime">
      <H size={116}><Line i={0}>Един език. <Ser>Една среда.</Ser></Line></H>
      <div className="ld-grid4 tall">
        <div className="ld-card ldrv" style={d(300)}><span className="ld-label">01</span><b>Сайтове</b><small>страници и приложения</small><CodeBlock code={'#!sdev v2\nset _ to page("Hello Web")\nset html to endpage()'} /></div>
        <div className="ld-card ink ldrv" style={d(420)}><span className="ld-label">02 · на живо</span><b>Игри</b><small>2D графика и карти</small><LiveCanvas result={canvas} /></div>
        <div className="ld-card ldrv" style={d(540)}><span className="ld-label">03 · на живо</span><b>Данни</b><small>машинно обучение</small><CodeBlock code={'suites\n  |> sift(s -> s.pct >= 95)\n  |> each(…)'} /><Out result={pipe} delay={900} /></div>
        <div className="ld-card ink ldrv" style={d(660)}><span className="ld-label">04 · на живо</span><b>Платки</b><small>Arduino, ESP32, Pico</small><pre className="ld-cpp">{blink?.ino?.split('\n').filter((l) => /pinMode|digitalWrite|delay/.test(l)).slice(0, 4).join('\n') ?? '▍'}</pre></div>
      </div>
    </Frame>
  );
}

function Pillars() {
  const P = [
    { n: '01', t: 'Достъпно начало', b: 'Classic v1 и Prism v2. Пиши на 26 говорими езика, в собствен диалект или свободно, без фиксиран синтаксис.' },
    { n: '02', t: 'Един език за всичко', b: 'Уеб, прозоречни и графични приложения, карти, класна стая на живо и 30 вида микроконтролери.' },
    { n: '03', t: 'Инженерна мощ', b: 'Самохостващ се компилатор, написан на SDEV, превежда кода до WebAssembly или програми за Linux и Windows.' },
  ];
  return (
    <Frame n={4} label="Какво е SDEV" right="три стълба">
      <H size={120}><Line i={0}>Три стълба <Ser>на проекта.</Ser></Line></H>
      <div className="ld-cols3">
        {P.map((p, i) => (
          <div key={p.n} className="ld-pillar ldrv" style={d(250 + i * 160)}>
            <span className="ld-big-n">{p.n}</span>
            <b>{p.t}</b>
            <p>{p.b}</p>
          </div>
        ))}
      </div>
    </Frame>
  );
}

function Editions() {
  const v2 = useRun('#!sdev v2\nto greet with name\n  return "Hi, " + name\nend\nsay greet("Ana")');
  const ns = useRun('output Hello\nname1 will be Twenty\nterminal name1');
  const bg = useRun('изкова n бъде 1\nцикъл n <= 3 ::\n  кажи(n)\n  n бъде n + 1\n;;');
  return (
    <Frame n={5} label="Езикът" right="+ sdev:ai (!#ai) и Classic v1">
      <H size={100}><Line i={0}>Три начина <Ser>да пишеш.</Ser></Line></H>
      <div className="ld-cols3">
        <div className="ld-ed ldrv" style={d(250)}>
          <span className="ld-label">PRISM V2 · #!sdev v2</span><b>Обикновен английски</b>
          <p>Без скоби и точка и запетая. Компилира се до WebAssembly и x86-64.</p>
          <div className="ld-term"><CodeBlock code={'to greet with name\n  return "Hi, " + name\nend\nsay greet("Ana")'} /><Out result={v2} delay={1100} /></div>
        </div>
        <div className="ld-ed ldrv" style={d(400)}>
          <span className="ld-label">NO-SYNTAX · без хедър</span><b>Пиши каквото мислиш</b>
          <p>Свободен текст или навици от Python и JS — SDEV го превръща в истински код, локално.</p>
          <div className="ld-term"><CodeBlock code={'output Hello\nname1 will be Twenty\nterminal name1'} /><Out result={ns} delay={1300} /></div>
          <div className="ld-tags"><span className="ld-chip lime">asWritten()</span><small>работещ код никога не се пренаписва</small></div>
          <div className="ld-tags"><span className="ld-chip">WebGPU</span><small>по желание — локален ИИ в браузъра</small></div>
        </div>
        <div className="ld-ed ldrv" style={d(550)}>
          <span className="ld-label">DIALECTS · #!dialect</span><b>26 езика + твой диалект</b>
          <p>Превежда се към Prism v2 по точни правила — без ИИ.</p>
          <ul className="ld-map">{[['forge', 'изкова'], ['speak', 'кажи'], ['cycle', 'цикъл']].map(([a, b], i) => <li key={a} style={d(900 + i * 220)}><code>{a}</code><span>→</span><b>{b}</b></li>)}</ul>
          <div className="ld-term"><Out result={bg} delay={1700} /></div>
        </div>
      </div>
    </Frame>
  );
}

function Numbers() {
  const N = [
    { v: 26, l: 'говорими езика за ключовите думи' },
    { v: 881, l: 'функции в справочника на средата' },
    { v: 30, l: 'вида микроконтролери — Arduino, ESP32, Pico' },
    { v: 10232, l: 'библиотеки в каталога за хардуер', g: true },
    { v: 1024, l: 'файла, около 650 — на самия SDEV', plus: true, g: true },
    { v: 88, l: 'автоматични теста на компилатора' },
  ];
  return (
    <Frame n={6} label="Мащабът в числа">
      <H size={120}><Line i={0}>SDEV <Ser>в числа.</Ser></Line></H>
      <div className="ld-nums">
        {N.map((x, i) => (
          <div key={x.l} className="ld-num ldrv" style={d(200 + i * 110)}>
            <b><Count to={x.v} delay={300 + i * 110} group={x.g} />{x.plus ? '+' : ''}</b>
            <span>{x.l}</span>
          </div>
        ))}
      </div>
    </Frame>
  );
}

function Code() {
  const en = 'conjure greet(who) ::\n  yield "Hello, " + who + "!"\n;;\nforge team be ["Ada", "Linus"]\niterate name through team ::\n  speak(greet(name))\n;;';
  const bg = 'извикай scale(x) ::\n  върни x * 2\n;;\nизкова n бъде 1\nцикъл n <= 3 ::\n  кажи("Step " + n + " → " + scale(n))\n  n бъде n + 1\n;;';
  const r1 = useRun(en);
  const r2 = useRun(bg);
  return (
    <Frame n={7} label="Кодът" tone="ink">
      <H size={104}><Line i={0}>Една идея, <Ser>два езика.</Ser></Line></H>
      <div className="ld-cols2">
        <div className="ld-editor ldrv" style={d(250)}><div className="ld-tab">main.sdev — английски</div><CodeBlock code={en} /><Out result={r1} delay={1200} /></div>
        <div className="ld-editor ldrv" style={d(400)}><div className="ld-tab">hello-bulgarian.sdev — български</div><CodeBlock code={bg} /><Out result={r2} delay={1700} /></div>
      </div>
      <div className="ld-keys ldrv" style={d(900)}><kbd>Ctrl</kbd>+<kbd className="press">Enter</kbd><span>истински резултат — изпълнен току-що от SDEV на този лаптоп</span></div>
    </Frame>
  );
}

function Ide() {
  const F = [['Time-Travel дебъгер', 'връща програмата стъпка назад'], ['Класна стая на живо', 'учител и ученици в реално време'], ['Тетрадки и Scratchpad', 'код, смесен с обяснения'], ['881 функции', 'справочник и проверка на грешки'], ['Desktop, CLI, VS Code', 'и извън браузъра']];
  return (
    <Frame n={8} label="Средата" right="sdev.codes · без инсталация">
      <H size={112}><Line i={0}>Една среда <Ser>за всичко.</Ser></Line></H>
      <div className="ld-ide">
        <div className="ld-browser ldrv" style={d(250)}><div className="ld-browser-bar"><i /><i /><i /><span>sdev.codes/ide</span></div><img src="/media/ide.png" alt="" /></div>
        <ol className="ld-feat">{F.map(([a, b], i) => <li key={a} className="ldrv" style={d(400 + i * 120)}><span>{i + 1}</span><b>{a}</b><small>{b}</small></li>)}</ol>
      </div>
    </Frame>
  );
}

function Dialects() {
  const langs = useMemo(() => ['Bulgarian', ...LANGS.filter((l) => l !== 'Bulgarian' && l !== 'English')], []);
  const [i, setI] = useState(0);
  useEffect(() => { const id = window.setInterval(() => setI((x) => (x + 1) % langs.length), 1800); return () => window.clearInterval(id); }, [langs]);
  const lang = langs[i];
  const rev = reverseTable(lang);
  const vb = [425, 45, 317, 125];
  const r = vb[2] / 140;
  return (
    <Frame n={9} label="Диалектите" right="Dialect Studio">
      <div className="ld-dia">
        <div>
          <H size={112}><Line i={0}>Преименувай</Line><Line i={1}><Ser>всяка дума.</Ser></Line></H>
          <ol className="ld-feat small">
            {[['26 езика, вградени', 'forge → изкова, speak → кажи'], ['Твой собствен диалект', 'ключови думи, блокове, оператори'], ['Точен превод — без ИИ', 'всеки диалект става Prism v2'], ['Кодов анализатор', 'свободен текст → работещ код, с локален ИИ']].map(([a, b], k) => <li key={a} className="ldrv" style={d(300 + k * 120)}><span>{k + 1}</span><b>{a}</b><small>{b}</small></li>)}
          </ol>
        </div>
        <div className="ld-mapcard ldrv" style={d(300)}>
          <svg viewBox={vb.join(' ')} className="ld-world">
            <path d={WORLD_LAND_PATH} fill="rgba(19,22,27,.07)" stroke="rgba(19,22,27,.25)" strokeWidth={vb[2] / 1400} />
            {LANGS.map((l) => {
              const [x, y] = project(COORDS[l]);
              const on = l === lang;
              return <g key={l}>{on && <circle cx={x} cy={y} r={r * 2.4} fill="rgba(205,255,41,.55)"><animate attributeName="r" values={`${r};${r * 3.2};${r}`} dur="1.8s" repeatCount="indefinite" /></circle>}<circle cx={x} cy={y} r={on ? r * 1.2 : r * 0.75} fill={on ? '#13161B' : '#0A714E'} stroke="#fff" strokeWidth={r * 0.3} /></g>;
            })}
          </svg>
          <div className="ld-kw" key={lang}>
            <div className="ld-kw-head"><span className="ld-label">{lang}</span><b>{rev.forge ?? 'forge'}</b></div>
            <dl>{SHOWN.slice(0, 8).map((k) => <div key={k}><dt>{k}</dt><dd>{rev[k] ?? k}</dd></div>)}</dl>
          </div>
        </div>
      </div>
    </Frame>
  );
}

function Architecture() {
  const M = [
    { p: 'lang/ · bin/', t: 'Езиково ядро и компилатори', b: '~650 файла на SDEV, компилатори за v1 и v2, WebAssembly, sdev-vm, Linux, Windows и WASI.', c: 'ink' },
    { p: 'dialect/ · agent/', t: 'Диалекти и анализатор', b: 'Собствени ключови думи и No-Syntax анализатор, който превръща текст в код.', c: 'lime' },
    { p: 'IDE · CLI · Desktop · VS Code', t: 'Среда и инструменти', b: 'Редактор, справочник за 881 функции, Time-Travel дебъгер, тетрадки и класна стая.', c: 'green' },
    { p: 'web · hardware · ml · oce', t: 'Уеб, хардуер, ML, OCE', b: 'Сайтове и 2D графика, 30 микроконтролера, невронни мрежи с GPU и двигателят OCE.', c: 'card' },
  ];
  return (
    <Frame n={10} label="Архитектура" right="четири модула">
      <H size={112}><Line i={0}>Четири модула. <Ser>Една система.</Ser></Line></H>
      <div className="ld-mods">
        {M.map((m, i) => <div key={m.t} className={`ld-mod m-${m.c} ldrv`} style={d(250 + i * 140)}><span className="ld-label">{m.p}</span><b>{m.t}</b><p>{m.b}</p></div>)}
        <div className="ld-hub ldrv" style={d(900)}><i>S.</i></div>
      </div>
    </Frame>
  );
}

function Compiler() {
  const S = [['ЕТАП 0', 'sdev-seed.wasm', 'семенна VM на WebAssembly Text'], ['ЕТАП 1', 'sdev build compiler.sdev', 'компилира собствения си код'], ['ЕТАП 2', './stage1 compiler.sdev', 'новият компилатор го прави отново'], ['ПРОВЕРКА', 'cmp stage1 stage2', 'идентични — всеки байт']];
  return (
    <Frame n={11} label="Под капака" right="self-hosting" tone="ink">
      <div className="ld-comp">
        <div>
          <H size={120}><Line i={0}>Компилира</Line><Line i={1}><Ser>сам себе си.</Ser></Line></H>
          <p className="ld-p ldrv" style={d(300)}>Компилаторът е написан на SDEV. При всяка промяна се компилира два пъти и резултатите се сравняват байт по байт.</p>
          <div className="ld-88 ldrv" style={d(500)}><b><Count to={88} delay={2600} /></b><span>автоматични проверки — всички минават</span></div>
        </div>
        <ol className="ld-stages">
          {S.map(([a, b, c], i) => <li key={a} className={`ldrv ${i === 3 ? 'ok' : ''}`} style={d(500 + i * 450)}><span className="ld-label">{a}</span><code>{b}</code><small>{c}</small></li>)}
          <li className="ld-targets ldrv" style={d(2400)}>→ WebAssembly · Linux · Windows .exe · WASI 0.2</li>
        </ol>
      </div>
    </Frame>
  );
}

function Hardware() {
  const oce = useRun(ALL_EXAMPLES.find((e) => e.id === 'oce-ball')!.code);
  const law = oce?.lines.join('\n').split('\n').find((l) => /vel_z \+= -/.test(l));
  return (
    <Frame n={12} label="Отвъд екрана" right="хардуер · ML · OCE">
      <H size={112}><Line i={0}>Хардуер, ML <Ser>и OCE.</Ser></Line></H>
      <div className="ld-hw">
        <div className="ld-card ldrv" style={d(250)}><span className="ld-big-n">30</span><b>Микроконтролери</b><p>Arduino, ESP32, Pico и още. 10 232 библиотеки, симулатор и качване направо от браузъра.</p><div className="ld-led"><i /><code>pin 13 write high</code></div></div>
        <div className="ld-card ldrv" style={d(400)}><span className="ld-big-n">GPU</span><b>Невронни мрежи</b><p>Библиотека за машинно обучение с автоматично диференциране и ускорение през WebGPU.</p><div className="ld-nn">{Array.from({ length: 12 }, (_, i) => <i key={i} style={d(i * 120)} />)}</div></div>
        <div className="ld-card ink ldrv" style={d(550)}><span className="ld-big-n lime">64 KB</span><b>Каузален двигател OCE</b><p>Открива закони без обучение — например сам извежда закона за гравитацията от падаща топка.</p><LiveCanvas result={oce} className="small" />{law && <code className="ld-law">{law.replace(/^law \d+ \[confidence \d+\]: /, '')}</code>}</div>
      </div>
    </Frame>
  );
}

function Challenges() {
  const C = [['Самохостващ се компилатор', 'Двуетапно самокомпилиране до побайтово еднакъв резултат, проверено с 88 теста.'], ['Без външни инструменти', 'Директни програми за Linux и Windows — без C/C++ компилатори и чужди библиотеки.'], ['Защита на кода', 'Работещ код никога не се пренаписва; хардуерните блокове се четат отделно.'], ['Еднакво поведение', 'Агент проверява 209 възможности в браузъра и нативно; тежкото се зарежда при нужда.']];
  return (
    <Frame n={13} label="Сложност и как е решена">
      <H size={112}><Line i={0}>Четири <Ser>предизвикателства.</Ser></Line></H>
      <div className="ld-grid2">{C.map(([a, b], i) => <div key={a} className="ld-ch ldrv" style={d(250 + i * 140)}><span className="ld-big-n">{i + 1}</span><div><b>{a}</b><p>{b}</p></div></div>)}</div>
    </Frame>
  );
}

function Results() {
  const R = [['Работеща екосистема', 'уеб и десктоп IDE, CLI, VS Code'], ['Две пълни книги', 'BG и EN — над 13 600 реда'], ['Сайт на 5 езика', 'светла и тъмна тема, дарения']];
  return (
    <Frame n={14} label="Резултатът и какво следва">
      <H size={120}><Line i={0}>Резултат <Ser>и развитие.</Ser></Line></H>
      <ol className="ld-feat big">
        {R.map(([a, b], i) => <li key={a} className="ldrv" style={d(250 + i * 140)}><span>{i + 1}</span><b>{a}</b><small>{b}</small></li>)}
        <li className="ldrv next" style={d(750)}><span>→</span><b>Следва: ARM64</b><small>и нови виртуални сензори</small></li>
      </ol>
    </Frame>
  );
}

function Thanks() {
  return (
    <div className="ld-slide tone-lime ld-thanks">
      <header className="ld-eyebrow"><span className="ld-logo big"><i>S.</i>sdev</span><span className="ld-pill">15 · Край</span></header>
      <div className="ld-thanks-main">
        <div>
          <H size={250}><Line i={0}><Ser>Благодаря!</Ser></Line></H>
          <div className="ld-thanks-row ldrv" style={d(400)}><span className="ld-chip ink">Въпроси?</span><span className="ld-chip">sdev.codes</span></div>
        </div>
        <div className="ld-qr-card big ldrv" style={d(300)}>
          <QrCode text={config.publicUrl.toUpperCase()} size={380} dark="#13161B" light="#FFFFFF" />
          <span className="ld-label">материали и сертификат</span>
          <b>{config.qrText}</b>
        </div>
      </div>
      <footer className="ld-foot"><span className="ld-who">Сава Миланов · VII а клас</span><span className="ld-label">ПМГ „Христо Смирненски“, гр. Перник · s.milanov2024@pmg-pernik.com</span></footer>
    </div>
  );
}

const SLIDES = [Cover, Problem, Idea, Pillars, Editions, Numbers, Code, Ide, Dialects, Architecture, Compiler, Hardware, Challenges, Results, Thanks];

/** One Live-deck slide on a 1920×1080 canvas (the caller scales it). */
export function LiveSlide({ index }: { index: number }) {
  const S = SLIDES[index] ?? Cover;
  return <S key={index} />;
}
