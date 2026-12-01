import { highlightLine } from '../sdev/highlight';

export function CodeBlock({ code, className }: { code: string; className?: string }) {
  return (
    <pre className={`code ${className ?? ''}`}>
      <code>
        {code.split('\n').map((line, n) => (
          <span className="ln" key={n}>
            {highlightLine(line).map((t, i) => (t.kind === 'text' ? t.text : <span key={i} className={`t-${t.kind}`}>{t.text}</span>))}
            {'\n'}
          </span>
        ))}
      </code>
    </pre>
  );
}
