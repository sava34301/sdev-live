// Entry to big scene 3: the four modules from slide 10, same colours.
import { lazy, Suspense, useState } from 'react';
import { useLang, useT } from '../../i18n';

const CompilerJourney = lazy(() => import('./CompilerJourney'));
const DialectAnim = lazy(() => import('./DialectAnim'));
const TimeTravel = lazy(() => import('./TimeTravel'));
const Board = lazy(() => import('./Board'));

type ModuleId = 'core' | 'dialects' | 'tools' | 'web';
const MODULES: { id: ModuleId; color: string; path: string; title: { bg: string; en: string }; body: { bg: string; en: string } }[] = [
  { id: 'core', color: 'blue', path: 'lang/ · bin/', title: { bg: 'Езиково ядро и компилатори', en: 'Language core and compilers' },
    body: { bg: '~650 файла на SDEV, компилатори за v1 и v2, WebAssembly, sdev-vm, Linux, Windows и WASI.', en: '~650 files in SDEV, compilers for v1 and v2, WebAssembly, sdev-vm, Linux, Windows and WASI.' } },
  { id: 'dialects', color: 'yellow', path: 'dialect/ · agent/', title: { bg: 'Диалекти и анализатор', en: 'Dialects and analyser' },
    body: { bg: 'Собствени ключови думи и No-Syntax анализатор, който превръща текст в код.', en: 'Your own keywords and a No-Syntax analyser that turns text into code.' } },
  { id: 'tools', color: 'green', path: 'IDE · CLI · Desktop · VS Code', title: { bg: 'Среда и инструменти', en: 'Environment and tools' },
    body: { bg: 'Редактор, справочник за 881 функции, Time-Travel дебъгер, тетрадки и класна стая.', en: 'Editor, a reference of 881 functions, Time-Travel debugger, notebooks and classroom.' } },
  { id: 'web', color: 'dark', path: 'web · hardware · ml · oce', title: { bg: 'Уеб, хардуер, ML, OCE', en: 'Web, hardware, ML, OCE' },
    body: { bg: 'Сайтове и 2D графика, 30 микроконтролера, невронни мрежи с GPU и двигателят OCE.', en: 'Websites and 2D graphics, 30 microcontrollers, GPU neural networks and the OCE engine.' } },
];

export default function Modules() {
  const t = useT();
  const { lang } = useLang();
  const [open, setOpen] = useState<ModuleId | null>(null);
  const mod = MODULES.find((m) => m.id === open);
  if (mod) {
    return (
      <div className="module-open">
        <button className="btn btn-ghost btn-small back" onClick={() => setOpen(null)}>← {lang === 'bg' ? 'Модули' : 'Modules'}</button>
        <div className={`module-head m-${mod.color}`}>
          <span className="mono">{mod.path}</span>
          <h2>{mod.title[lang]}</h2>
        </div>
        <Suspense fallback={<div className="skeleton" style={{ height: 300 }} />}>
          {open === 'core' && <CompilerJourney />}
          {open === 'dialects' && <DialectAnim />}
          {open === 'tools' && <TimeTravel />}
          {open === 'web' && <Board />}
        </Suspense>
      </div>
    );
  }
  return (
    <div className="modules">
      <p className="muted">{t('journeyIntro')}</p>
      {MODULES.map((m) => (
        <article key={m.id} className={`module m-${m.color}`}>
          <span className="mono">{m.path}</span>
          <h3>{m.title[lang]}</h3>
          <p>{m.body[lang]}</p>
          <button className="btn" onClick={() => setOpen(m.id)}>{t('lookInside')} →</button>
        </article>
      ))}
    </div>
  );
}
