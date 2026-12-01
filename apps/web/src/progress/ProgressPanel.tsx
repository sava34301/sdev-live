// "Моят напредък": badges, quiz score, challenges — all personal.
import { pick, useLang } from '../i18n';
import { BADGES } from './badges';
import { useProgress } from './progress';
import { Medal } from './Medal';
import quiz from '@content/quiz.json';
import { CHALLENGES } from '../experiences/challenges/check';

export const QUIZ_COUNT = Object.keys(quiz).filter((k) => !k.startsWith('_')).length;

export default function ProgressPanel({ onChallenges }: { onChallenges?: () => void }) {
  const { lang } = useLang();
  const p = useProgress();
  const answered = Object.values(p.quiz);
  const right = answered.filter((a) => a.ok).length;
  return (
    <div className="progress-panel">
      <div className="pp-hero">
        <span className="label">§ {lang === 'bg' ? 'Моят напредък' : 'My progress'}</span>
        <div className="pp-big"><b>{p.badges.length}</b><span>/ {BADGES.length} {lang === 'bg' ? 'значки' : 'badges'}</span></div>
        <div className="ch-meter"><span style={{ width: `${(p.badges.length / BADGES.length) * 100}%` }} /></div>
      </div>
      <dl className="stats pp-stats">
        <div><dt>{lang === 'bg' ? 'Въпроси' : 'Questions'}<small>{lang === 'bg' ? 'верни отговори' : 'right answers'}</small></dt><dd>{right}/{QUIZ_COUNT}</dd></div>
        <div><dt>{lang === 'bg' ? 'Предизвикателства' : 'Challenges'}<small>{lang === 'bg' ? 'решени' : 'solved'}</small></dt><dd>{p.challenges.length}/{CHALLENGES.length}</dd></div>
        <div><dt>{lang === 'bg' ? 'Езици' : 'Languages'}<small>{lang === 'bg' ? 'на които пусна код' : 'you ran code in'}</small></dt><dd>{p.langsRun.length}/26</dd></div>
      </dl>
      {onChallenges && <button className="card card-cta" onClick={onChallenges}><span>{lang === 'bg' ? 'Към предизвикателствата' : 'To the challenges'}</span><span aria-hidden="true">→</span></button>}
      <ul className="badge-grid">
        {BADGES.map((b) => {
          const earned = p.badges.includes(b.id);
          return (
            <li key={b.id} className={earned ? 'earned' : 'locked'}>
              <Medal badge={b} earned={earned} />
              <b>{pick(b.name, lang)}</b>
              <small>{pick(b.how, lang)}</small>
            </li>
          );
        })}
      </ul>
      <p className="note">{lang === 'bg' ? 'Значките остават само на твоя телефон и се отпечатват на твоя сертификат.' : 'Badges stay on your phone only and are printed on your certificate.'}</p>
    </div>
  );
}
