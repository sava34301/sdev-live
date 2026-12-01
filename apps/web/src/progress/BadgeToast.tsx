// "New badge!" toast — slides down, small burst, goes away by itself.
import { useEffect } from 'react';
import { pick, useLang } from '../i18n';
import { badgeById } from './badges';
import { dismissFresh, useProgress } from './progress';
import { Medal } from './Medal';
import { Burst } from './Burst';

export function BadgeToast() {
  const { lang } = useLang();
  const { fresh } = useProgress();
  const id = fresh[fresh.length - 1];
  useEffect(() => {
    if (!id) return;
    const t = window.setTimeout(() => dismissFresh(id), 3200);
    return () => window.clearTimeout(t);
  }, [id]);
  if (!id) return null;
  const b = badgeById(id);
  return (
    <div className="badge-toast" key={id} role="status" onClick={() => dismissFresh(id)}>
      <span className="bt-medal"><Medal badge={b} size={48} /><Burst n={12} /></span>
      <span className="bt-text"><span className="label">{lang === 'bg' ? 'Нова значка' : 'New badge'}</span><b>{pick(b.name, lang)}</b><small>{pick(b.how, lang)}</small></span>
    </div>
  );
}
