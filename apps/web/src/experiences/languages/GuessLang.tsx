// "Познай езика": a SDEV keyword in another language — which language is it?
// Words come from SDEV's own keyword tables.
import { useMemo, useState } from 'react';
import { useLang } from '../../i18n';
import { award } from '../../progress/progress';
import { Burst } from '../../progress/Burst';
import { LANGS, reverseTable, BG_NAMES } from './LanguageMap';

const ROUNDS = 8;
const WORDS = ['forge', 'speak', 'cycle', 'conjure', 'ponder', 'yield'];
const HINT: Record<string, { bg: string; en: string }> = {
  forge: { bg: 'създай променлива', en: 'create a variable' }, speak: { bg: 'изведи текст', en: 'print text' },
  cycle: { bg: 'повтаряй', en: 'repeat' }, conjure: { bg: 'дефинирай функция', en: 'define a function' },
  ponder: { bg: 'ако', en: 'if' }, yield: { bg: 'върни', en: 'return' },
};

function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

function makeRound() {
  const pool = LANGS.filter((l) => l !== 'English');
  const lang = pool[Math.floor(Math.random() * pool.length)];
  const kw = WORDS[Math.floor(Math.random() * WORDS.length)];
  const word = reverseTable(lang)[kw] ?? kw;
  const options = shuffle([lang, ...shuffle(pool.filter((l) => l !== lang)).slice(0, 3)]);
  return { lang, kw, word, options };
}

export default function GuessLang() {
  const { lang: ui } = useLang();
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [seed, setSeed] = useState(0);
  const r = useMemo(makeRound, [round, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const name = (l: string) => (ui === 'bg' ? BG_NAMES[l] ?? l : l);
  const over = round >= ROUNDS;

  const choose = (l: string) => {
    if (picked) return;
    setPicked(l);
    const ok = l === r.lang;
    const next = score + (ok ? 1 : 0);
    if (ok) setScore(next);
    try { navigator.vibrate?.(ok ? 15 : [10, 30, 10]); } catch { /* ignore */ }
    window.setTimeout(() => {
      setPicked(null);
      setRound(round + 1);
      if (round + 1 >= ROUNDS && next >= 6) award('linguist');
    }, 1100);
  };

  if (over) {
    return (
      <div className="card guess">
        <span className="label">§ {ui === 'bg' ? 'Познай езика' : 'Guess the language'}</span>
        <div className="guess-final">{score >= 6 && <Burst />}<b>{score}</b><span>/ {ROUNDS}</span></div>
        <p className="prose">{score >= 6 ? (ui === 'bg' ? 'Истински лингвист!' : 'A true linguist!') : ui === 'bg' ? 'Опитай пак — думите са от истинските таблици на SDEV.' : 'Try again — the words come from SDEV’s real tables.'}</p>
        <button className="btn btn-primary" onClick={() => { setRound(0); setScore(0); setSeed(seed + 1); }}>{ui === 'bg' ? 'Още веднъж' : 'Play again'}</button>
      </div>
    );
  }
  return (
    <div className="card guess">
      <div className="guess-top"><span className="label">§ {ui === 'bg' ? 'Познай езика' : 'Guess the language'}</span><span className="label">{round + 1}/{ROUNDS} · ★ {score}</span></div>
      <div className="guess-word" key={`${round}-${seed}`} dir="auto">{r.word}</div>
      <p className="guess-q">{ui === 'bg' ? `Това е SDEV за „${r.kw}“ (${HINT[r.kw].bg}). На кой език?` : `This is SDEV for “${r.kw}” (${HINT[r.kw].en}). Which language?`}</p>
      <div className="quiz-opts two">
        {r.options.map((l) => (
          <button key={l} className={`quiz-opt ${picked ? (l === r.lang ? 'is-right' : l === picked ? 'is-wrong' : 'is-dim') : ''}`} onClick={() => choose(l)}>
            <span>{name(l)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
