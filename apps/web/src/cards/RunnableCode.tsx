// A code card with a "Run" button (available once the sandbox is unlocked).
import { useState } from 'react';
import { useT } from '../i18n';
import { CodeBlock } from './CodeBlock';
import { runSdev } from '../sdev/client';
import type { RunResult } from '../sdev/types';
import { OutputPanel } from '../experiences/sandbox/OutputPanel';
import { noteRun } from '../progress/progress';

export function RunnableCode({ code }: { code: string }) {
  const t = useT();
  const [res, setRes] = useState<RunResult | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="runnable">
      <CodeBlock code={code} />
      <button className="btn btn-run" disabled={busy} onClick={async () => {
        setBusy(true);
        const r = await runSdev(code);
        setRes(r);
        noteRun({ ok: r.ok });
        setBusy(false);
      }}>▶ {busy ? t('running') : t('run')}</button>
      {res && <OutputPanel result={res} />}
    </div>
  );
}
