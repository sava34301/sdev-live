// Pieces of the sdev.codes hero: headline with a serif-italic accent and a
// lime block cursor, the "forge" marquee, the stats rows.
import { pick, useLang, type Localized } from '../i18n';
import { CountUp } from '../cards/SiteCards';

/** "forge" in the 25 keyword languages — the ticker under the sdev.codes hero. */
const FORGE: [string, string][] = [
  ['forjar', 'Spanish'], ['forger', 'French'], ['schmieden', 'German'], ['forjar', 'Portuguese'], ['forgiare', 'Italian'],
  ['smeden', 'Dutch'], ['ковать', 'Russian'], ['铸造', 'Chinese'], ['鍛造', 'Japanese'], ['단조', 'Korean'], ['صنع', 'Arabic'],
  ['गढ़ना', 'Hindi'], ['dövmek', 'Turkish'], ['kuć', 'Polish'], ['smida', 'Swedish'], ['smi', 'Norwegian'], ['smede', 'Danish'],
  ['takoa', 'Finnish'], ['σφυρηλατώ', 'Greek'], ['לחשל', 'Hebrew'], ['кувати', 'Ukrainian'], ['kovat', 'Czech'], ['forja', 'Romanian'],
  ['kovácsol', 'Hungarian'], ['изкова', 'Bulgarian'],
];

export function Marquee() {
  const items = [...FORGE, ...FORGE];
  return (
    <div className="marquee" aria-label="forge in 25 languages">
      <div className="marquee-track">
        {items.map(([w, l], i) => (
          <span key={i} className="marquee-item" aria-hidden={i >= FORGE.length}><b>{w}</b><span>{l}</span><i>/</i></span>
        ))}
      </div>
    </div>
  );
}

/** Headline in mask-up lines; the last line is the serif-italic accent with the lime cursor. */
export function HeroTitle({ lines, accent }: { lines: string[]; accent: string }) {
  return (
    <h1 className="display hero-title">
      {lines.map((l, i) => <span key={i} className="mask-line"><span style={{ '--d': `${i * 90}ms` } as React.CSSProperties}>{l}</span></span>)}
      <span className="mask-line"><span style={{ '--d': `${lines.length * 90}ms` } as React.CSSProperties}><span className="serif-i">{accent}</span><span className="lime-block" aria-hidden="true" /></span></span>
    </h1>
  );
}

export const STATS: { label: Localized; sub: Localized; value: string }[] = [
  { label: { bg: 'Езика за ключовите думи', en: 'Keyword languages' }, sub: { bg: 'пиши SDEV на своя език', en: 'write sdev in your own language' }, value: '26' },
  { label: { bg: 'Функции в справочника', en: 'Functions in the reference' }, sub: { bg: 'с проверка на грешки', en: 'with error checking' }, value: '881' },
  { label: { bg: 'Вида микроконтролери', en: 'Kinds of microcontrollers' }, sub: { bg: 'Arduino, ESP32, Pico', en: 'Arduino, ESP32, Pico' }, value: '30' },
  { label: { bg: 'Проверки на самокомпилирането', en: 'Self-compile checks' }, sub: { bg: 'побайтово еднакво', en: 'byte-identical' }, value: '88' },
];

export function Stats() {
  const { lang } = useLang();
  return (
    <dl className="stats">
      {STATS.map((s) => (
        <div key={s.value}>
          <dt>{pick(s.label, lang)}<small>{pick(s.sub, lang)}</small></dt>
          <dd><CountUp value={s.value} /></dd>
        </div>
      ))}
    </dl>
  );
}

/** Splits a title so its last words get the serif-italic accent (like the site's h2s). */
export function AccentTitle({ text, className }: { text: string; className?: string }) {
  const m = /^(.*?[,.]\s+)(.+)$/.exec(text) ?? /^(.*\s)(\S+)$/.exec(text);
  return (
    <h1 className={`display ${className ?? ''}`}>
      {m ? <>{m[1]}<span className="serif-i">{m[2]}</span></> : text}
    </h1>
  );
}
