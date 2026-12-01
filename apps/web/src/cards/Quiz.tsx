// "Провери се" — one personal question per slide. Nothing is sent anywhere.
import { pick, useLang, type Localized } from '../i18n';
import quiz from '@content/quiz.json';
import { answerQuiz, useProgress } from '../progress/progress';
import { Burst } from '../progress/Burst';
import { QUIZ_COUNT } from '../progress/ProgressPanel';

interface Q { q: Localized; options: Localized[]; answer: number; why: Localized }
const QUIZ = quiz as unknown as Record<string, Q>;
export const hasQuiz = (slide: string) => !!QUIZ[slide] && !slide.startsWith('_');

export function QuizCard({ slide }: { slide: string }) {
  const { lang } = useLang();
  const p = useProgress();
  const q = QUIZ[slide];
  if (!q) return null;
  const done = p.quiz[slide];
  return (
    <div className={`card quiz ${done ? (done.ok ? 'right' : 'wrong') : ''}`}>
      <span className="label">§ {lang === 'bg' ? 'Провери се' : 'Quick check'}</span>
      <h3>{pick(q.q, lang)}</h3>
      <div className="quiz-opts">
        {q.options.map((o, i) => {
          const state = !done ? '' : i === q.answer ? 'is-right' : i === done.pick ? 'is-wrong' : 'is-dim';
          return (
            <button key={i} disabled={!!done} className={`quiz-opt ${state}`} onClick={() => answerQuiz(slide, i, i === q.answer, QUIZ_COUNT)}>
              <span className="quiz-letter">{'АБВГ'[i]}</span>
              <span>{pick(o, lang)}</span>
              {done && i === q.answer && <span className="quiz-mark">✓</span>}
              {done && i === done.pick && i !== q.answer && <span className="quiz-mark">✕</span>}
            </button>
          );
        })}
      </div>
      {done && (
        <div className="quiz-why">
          {done.ok && <Burst n={14} />}
          <b>{done.ok ? (lang === 'bg' ? 'Вярно!' : 'Right!') : (lang === 'bg' ? 'Почти.' : 'Almost.')}</b> {pick(q.why, lang)}
        </div>
      )}
    </div>
  );
}
