import { useLang, type Lang } from '../i18n';

export function LangSwitch({ big }: { big?: boolean }) {
  const { lang, setLang } = useLang();
  return (
    <div className={`lang-switch ${big ? 'big' : ''}`} role="radiogroup" aria-label="Език / Language">
      {(['bg', 'en'] as Lang[]).map((l) => (
        <button key={l} role="radio" aria-checked={lang === l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
