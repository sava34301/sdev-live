// CodeMirror 6 setup for SDEV (loaded only when the sandbox opens).
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine, drawSelection } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { StreamLanguage, type StringStream, HighlightStyle, syntaxHighlighting, bracketMatching, indentOnInput } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { BUILTINS, KEYWORDS } from '../../sdev/highlight';

type St = { inString: string | null };

function readString(stream: StringStream, state: St): string {
  while (!stream.eol()) {
    const ch = stream.next();
    if (ch === '\\') stream.next();
    else if (ch === state.inString) { state.inString = null; break; }
  }
  return 'string';
}

const sdevLanguage = StreamLanguage.define<St>({
  name: 'sdev',
  startState: () => ({ inString: null }),
  token(stream, state) {
    if (state.inString) return readString(stream, state);
    if (stream.eatSpace()) return null;
    if (stream.match('//') || stream.match('#')) { stream.skipToEnd(); return 'comment'; }
    const ch = stream.peek()!;
    if (ch === '"' || ch === "'") { stream.next(); state.inString = ch; return readString(stream, state); }
    if (stream.match(/^\d+(\.\d+)?/)) return 'number';
    if (stream.match('::') || stream.match(';;')) return 'punctuation';
    const w = stream.match(/^[\p{L}_][\p{L}\p{N}_]*/u) as RegExpMatchArray | null;
    if (w) return KEYWORDS.has(w[0]) ? 'keyword' : BUILTINS.has(w[0]) ? 'function' : 'variableName';
    if (stream.match(/^(->|<=|>=|[+\-*/%<>=!→])/)) return 'operator';
    stream.next();
    return null;
  },
  languageData: { commentTokens: { line: '//' } },
});

const highlight = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--c-blue)', fontWeight: '700' },
  { tag: tags.function(tags.variableName), color: 'var(--c-green-ink)' },
  { tag: tags.string, color: 'var(--c-string)' },
  { tag: tags.number, color: 'var(--c-number)' },
  { tag: tags.comment, color: 'var(--muted)', fontStyle: 'italic' },
  { tag: tags.punctuation, color: 'var(--c-blue)', fontWeight: '700' },
  { tag: tags.operator, color: 'var(--muted-strong)' },
]);

const theme = EditorView.theme({
  '&': { fontSize: '15px', background: 'var(--code-bg)', color: 'var(--text)', borderRadius: '14px' },
  '.cm-content': { fontFamily: "'JetBrains Mono', ui-monospace, monospace", padding: '12px 0', caretColor: 'var(--c-blue)' },
  '.cm-gutters': { background: 'transparent', border: 'none', color: 'var(--muted)' },
  '.cm-activeLine': { background: 'var(--active-line)' },
  '.cm-activeLineGutter': { background: 'transparent', color: 'var(--text)' },
  '&.cm-focused': { outline: '2px solid var(--c-blue)' },
  '.cm-scroller': { lineHeight: '1.6' },
});

export function createEditor(parent: HTMLElement, doc: string, onChange: (code: string) => void, onRun: () => void): EditorView {
  return new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        lineNumbers(),
        history(),
        drawSelection(),
        highlightActiveLine(),
        bracketMatching(),
        indentOnInput(),
        sdevLanguage,
        syntaxHighlighting(highlight),
        theme,
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': 'SDEV code' }),
        keymap.of([{ key: 'Mod-Enter', run: () => { onRun(); return true; } }, indentWithTab, ...defaultKeymap, ...historyKeymap]),
        EditorView.updateListener.of((u) => { if (u.docChanged) onChange(u.state.doc.toString()); }),
      ],
    }),
  });
}

export function insertText(view: EditorView, text: string) {
  const { from, to } = view.state.selection.main;
  view.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + text.length } });
  view.focus();
}

export function setDoc(view: EditorView, doc: string) {
  view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: doc } });
}
