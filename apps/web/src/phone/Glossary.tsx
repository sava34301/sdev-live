// "Речник": short explanations of the words used in the talk.
import { useMemo, useState } from 'react';
import { useLang } from '../i18n';
import data from '@content/glossary.json';

interface Term { term: string; en: string; bg: string; enText: string }
const TERMS = (data as { terms: Term[] }).terms;

export default function Glossary() {
  const { lang } = useLang();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return TERMS.filter((t) => !s || [t.term, t.en, t.bg, t.enText].some((x) => x.toLowerCase().includes(s)));
  }, [q]);
  return (
    <div className="glossary">
      <input className="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={lang === 'bg' ? 'Търси дума — напр. лексер' : 'Search — e.g. lexer'} aria-label="search" />
      <dl>
        {list.map((t, i) => (
          <div key={t.term} className="gl-item" style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
            <dt>{lang === 'bg' ? t.term : t.en}{lang === 'bg' && t.en !== t.term && <small>{t.en}</small>}</dt>
            <dd>{lang === 'bg' ? t.bg : t.enText}</dd>
          </div>
        ))}
      </dl>
      {list.length === 0 && <p className="muted center">—</p>}
    </div>
  );
}

/** A few glossary entries inline (used by pushed "glossary" cards). */
export function GlossaryTerms({ terms }: { terms: string[] }) {
  const { lang } = useLang();
  const list = terms.map((t) => TERMS.find((x) => x.term === t || x.en === t)).filter((x): x is Term => !!x);
  return (
    <dl className="glossary-inline">
      {list.map((t) => (
        <div key={t.term} className="gl-item">
          <dt>{lang === 'bg' ? t.term : t.en}</dt>
          <dd>{lang === 'bg' ? t.bg : t.enText}</dd>
        </div>
      ))}
    </dl>
  );
}
