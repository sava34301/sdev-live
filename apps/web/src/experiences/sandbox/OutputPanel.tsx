import { useT, type TKey } from '../../i18n';
import type { RunResult } from '../../sdev/types';
import { MAX_OUTPUT } from './limits';

export function hintFor(message: string): TKey {
  if (/infinite loop|iterations exceeded|recursion/i.test(message)) return 'tooLong';
  if (/Unexpected token|Expected|expected/.test(message)) return 'hintUnexpected';
  if (/Undefined variable|not defined|Unknown/.test(message)) return 'hintUndefined';
  if (/Unterminated string|string/i.test(message)) return 'hintString';
  return 'hintGeneric';
}

export function OutputPanel({ result }: { result: RunResult }) {
  const t = useT();
  return (
    <div className="output" role="status" aria-live="polite">
      <div className="output-head">{t('output')}{typeof result.ms === 'number' && <span className="ms">{Math.round(result.ms)} ms</span>}</div>
      {result.output.length > 0 && <pre className="output-lines">{result.output.map((l, i) => <span key={i} className="ol" style={{ animationDelay: `${Math.min(i, 20) * 40}ms` }}>{l}</span>)}</pre>}
      {result.ok && result.output.length === 0 && <p className="muted">{t('noOutput')}</p>}
      {result.truncated && <p className="muted">{t('outputCut', { n: MAX_OUTPUT })}</p>}
      {result.timeout && <p className="output-error">{t('tooLong')}</p>}
      {result.error && (
        <div className="output-error">
          <strong>{result.error.line ? t('errorOnLine', { line: result.error.line }) : t('error')}</strong>
          <code>{result.error.message}</code>
          <span>{t(hintFor(result.error.message))}</span>
        </div>
      )}
    </div>
  );
}
