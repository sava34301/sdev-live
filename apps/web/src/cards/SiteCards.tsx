// Cards built from the sdev.codes home page: editions, the v1 → v2 quick
// map, targets and links. Texts are the site's, translated to Bulgarian.
import { useEffect, useRef, useState } from 'react';
import { pick, useLang, type Localized } from '../i18n';
import { CodeBlock } from './CodeBlock';

const SITE = 'https://sdev.codes';

export const EDITIONS: { name: string; tag: Localized; body: Localized; header: string }[] = [
  { name: 'Prism v2', header: '#!sdev v2', tag: { bg: 'Препоръчан стандарт', en: 'Recommended default' },
    body: { bg: 'Започни оттук. Чист, четим английски, компилиран от самохостващия се компилатор на SDEV до WebAssembly и самостоятелни програми без libc.', en: 'Start here. Clean, indentation-friendly plain English compiled by the self-hosted sdev compiler to WebAssembly and zero-libc native binaries.' } },
  { name: 'No-Syntax', header: 'без хедър', tag: { bg: 'Без синтаксис', en: 'Syntax-free edition' },
    body: { bg: 'Без хедър и без фиксирана граматика. Пиши на обикновен английски, по навик от Python/JS или с незатворени блокове — understander.sdev превръща намерението в истински SDEV.', en: 'No header, no fixed grammar. Write in everyday English, Python/JS muscle memory, or sketchy unclosed blocks — understander.sdev turns intent into canonical sdev.' } },
  { name: 'sdev:ai', header: '!#ai', tag: { bg: 'Компактен · малко токени', en: 'Compact · low-token' },
    body: { bg: 'Еднобуквени команди и явни { } блокове, направени за езикови модели, генериране на код и бързо писане (~45% по-малко токени).', en: 'Single-character statement prefixes and explicit { } blocks designed for LLMs, code generation, and rapid terse typing (~45% fewer tokens).' } },
  { name: 'Personal Dialect', header: '#!dialect', tag: { bg: 'Собствен · детерминиран', en: 'Custom · deterministic' },
    body: { bg: 'Определи свои ключови думи, стил на блоковете и оператори в чист .dialect.sdev файл. Превежда се по точни правила направо към Prism v2.', en: 'Define your own keywords, block style, and operators in a pure .dialect.sdev file. Translates deterministically straight to Prism v2.' } },
  { name: 'Classic v1', header: '#!sdev v1', tag: { bg: 'Всичко вградено', en: 'Batteries included' },
    body: { bg: 'Изразителен синтаксис с |> вериги, ламбди, класове, 2D платно, карти и генериране на HTML.', en: 'Expressive syntax with |> pipes, lambdas, classes, 2D canvas, GIS maps, and HTML web generation built in.' } },
];

export function Editions() {
  const { lang } = useLang();
  const [open, setOpen] = useState(0);
  return (
    <div className="card editions">
      <span className="label">{lang === 'bg' ? 'Пет начина. Едно изпълнение отдолу.' : 'Five ways in. One runtime underneath.'}</span>
      {EDITIONS.map((e, i) => (
        <button key={e.name} className={`edition ${open === i ? 'on' : ''}`} onClick={() => setOpen(i)} aria-expanded={open === i}>
          <span className="edition-top"><b>{e.name}</b><span className="badge">{pick(e.tag, lang)}</span></span>
          <code className="edition-hdr">{e.header}</code>
          {open === i && <span className="edition-body">{pick(e.body, lang)}</span>}
        </button>
      ))}
    </div>
  );
}

export const ROSETTA: [string, string][] = [
  ['forge x be 10', 'set x to 10'],
  ['speak("hi")', 'say "hi"'],
  ['conjure add(a, b) :: … ;;', 'to add with a b … end'],
  ['yield a + b', 'return a + b'],
];

export function Rosetta() {
  const { lang } = useLang();
  return (
    <div className="card rosetta">
      <span className="label">V1 → PRISM V2 {lang === 'bg' ? 'бърза карта' : 'quick map'}</span>
      {ROSETTA.map(([a, b], i) => (
        <div key={a} className="rosetta-row rv-row" style={{ animationDelay: `${i * 90}ms` }}>
          <CodeBlock code={a} /><span aria-hidden="true">→</span><CodeBlock code={b} />
        </div>
      ))}
    </div>
  );
}

const TARGETS = [
  { n: '01', name: { bg: 'Браузър', en: 'Browser' }, what: { bg: 'WebAssembly seed VM, мигновен старт', en: 'WebAssembly seed VM, instant start' }, file: 'sdev-seed.wasm', url: `${SITE}/downloads/sdev-seed.wasm` },
  { n: '02', name: { bg: 'Нативен x86-64', en: 'Native x86-64' }, what: { bg: 'ELF и Windows PE програми без libc', en: 'Zero-host ELF & Windows PE binaries, no libc' }, file: 'runtime.s', url: `${SITE}/downloads/runtime.s` },
  { n: '03', name: { bg: 'Команден ред', en: 'Command line' }, what: { bg: 'Пускане, тестове, билд и публикуване от терминала', en: 'Run, test, build and publish from a terminal' }, file: 'sdev.mjs', url: `${SITE}/downloads/sdev.mjs` },
  { n: '04', name: { bg: 'VS Code', en: 'VS Code' }, what: { bg: 'Оцветяване, грешки, пускане и нативен билд', en: 'Syntax, diagnostics, run and native build' }, file: 'sdev-language.vsix', url: `${SITE}/downloads/sdev-language.vsix` },
  { n: '05', name: { bg: 'Уеб IDE', en: 'Web IDE' }, what: { bg: 'Файлове, Time-Travel дебъгер, платно и локален ИИ', en: 'Files, time-travel debugger, canvas & local AI' }, file: 'sdev.codes/ide', url: `${SITE}/ide` },
  { n: '06', name: { bg: 'Платки', en: 'Hardware boards' }, what: { bg: 'Фърмуер за Arduino и ESP32 до кода на SDEV', en: 'Arduino & ESP32 firmware alongside sdev' }, file: 'board "<id>"', url: `${SITE}/docs/hardware` },
];

export function Targets() {
  const { lang } = useLang();
  return (
    <div className="card targets">
      <span className="label">{lang === 'bg' ? 'Пиши веднъж. Пусни навсякъде.' : 'Write once. Ship it anywhere.'}</span>
      {TARGETS.map((t) => (
        <a key={t.n} className="target" href={t.url} target="_blank" rel="noopener noreferrer">
          <span className="target-n">{t.n}</span>
          <span className="target-main"><b>{pick(t.name, lang)}</b><small>{pick(t.what, lang)}</small></span>
          <code>{t.file}</code>
        </a>
      ))}
    </div>
  );
}

export const LEARN_LINKS = [
  { title: { bg: 'Отвори IDE-то', en: 'Open the IDE' }, url: `${SITE}/ide` },
  { title: 'Prism v2 (#!sdev v2)', url: `${SITE}/v2` },
  { title: 'No-Syntax & sdev:ai', url: `${SITE}/syntax-free` },
  { title: 'Dialect Studio', url: `${SITE}/dialects` },
  { title: { bg: 'Документация', en: 'Documentation' }, url: `${SITE}/docs` },
  { title: { bg: 'Книгата за sdev (BG, PDF)', en: 'Книгата за sdev (BG, PDF)' }, url: `${SITE}/sdev-book-bg.pdf` },
  { title: 'The sdev Book (EN, PDF)', url: `${SITE}/sdev-book-en.pdf` },
  { title: { bg: 'Библиотеки', en: 'Libraries' }, url: `${SITE}/libraries` },
  { title: { bg: 'Разширения', en: 'Extensions' }, url: `${SITE}/extensions` },
  { title: { bg: 'Общност', en: 'Community' }, url: `${SITE}/explore` },
  { title: { bg: 'Ръководство за самохостване', en: 'Self-hosting design guide' }, url: `${SITE}/docs/self-hosting-design-guide` },
  { title: { bg: 'Дарения за хора в нужда', en: 'Humanitarian donations' }, url: `${SITE}/donate` },
];

/** Animates a number like "10 232" or "1 024+" counting up when it scrolls into view. */
export function CountUp({ value }: { value: string }) {
  const m = /^(\D*)([\d\s]+)(\D*)$/.exec(value);
  const ref = useRef<HTMLSpanElement>(null);
  const target = m ? Number(m[2].replace(/\s/g, '')) : NaN;
  const [n, setN] = useState(Number.isFinite(target) ? 0 : NaN);
  useEffect(() => {
    if (!Number.isFinite(target) || !ref.current) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setN(target); return; }
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const dur = 900 + Math.min(700, Math.log10(target + 1) * 200);
      const tick = (t: number) => {
        const k = Math.min(1, (t - start) / dur);
        setN(Math.round(target * (1 - Math.pow(1 - k, 4))));
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(ref.current);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [target]);
  if (!m || !Number.isFinite(target)) return <span>{value}</span>;
  const grouped = m[2].includes(' ') ? n.toLocaleString('bg-BG').replace(/ /g, ' ') : String(n);
  return <span ref={ref}>{m[1]}{grouped}{m[3]}</span>;
}
