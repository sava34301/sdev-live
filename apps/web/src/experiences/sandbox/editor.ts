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
    if (stream.sol() && (stream.match('#!') || stream.match('!#'))) { stream.skipToEnd(); return 'meta'; }
    if (stream.match('//') || stream.match('#')) { stream.skipToEnd(); return 'comment'; }
    const ch = stream.peek()!;
    if (ch === '"' || ch === "'") { stream.next(); state.inString = ch; return readString(stream, state); }
    if (stream.match(/^\d+(\.\d+)?/)) return 'number';
    if (stream.match('::') || stream.match(';;') || stream.match('|>')) return 'punctuation';
    const w = stream.match(/^[\p{L}_][\p{L}\p{N}_]*/u) as RegExpMatchArray | null;
    if (w) return KEYWORDS.has(w[0]) ? 'keyword' : BUILTINS.has(w[0]) ? 'function' : 'variableName';
    if (stream.match(/^(->|<=|>=|[+\-*/%<>=!→])/)) return 'operator';
    stream.next();
    return null;
  },
  languageData: { commentTokens: { line: '//' } },
});

// The sdev.codes editor palette (src/components/home/SdevCode.tsx).
const highlight = HighlightStyle.define([
  { tag: tags.keyword, color: '#3DDC97', fontWeight: '500' },
  { tag: tags.function(tags.variableName), color: '#F4F1EA' },
  { tag: tags.variableName, color: '#CFD6D2' },
  { tag: tags.string, color: '#E9C46A' },
  { tag: tags.number, color: '#8FD3FF' },
  { tag: tags.comment, color: '#7D8783', fontStyle: 'italic' },
  { tag: tags.meta, color: '#CDFF29', fontWeight: '600' },
  { tag: tags.punctuation, color: '#CDFF29' },
  { tag: tags.operator, color: '#CDFF29' },
]);

const theme = EditorView.theme({
  '&': { fontSize: '14px', background: '#0E1010', color: '#CFD6D2', borderRadius: '14px' },
  '.cm-content': { fontFamily: "'JetBrains Mono', ui-monospace, monospace", padding: '12px 0', caretColor: '#CDFF29' },
  '.cm-cursor': { borderLeftColor: '#CDFF29', borderLeftWidth: '2px' },
  '.cm-gutters': { background: 'transparent', border: 'none', color: '#5D6662' },
  '.cm-activeLine': { background: 'rgba(205, 255, 41, .06)' },
  '.cm-activeLineGutter': { background: 'transparent', color: '#CDFF29' },
  '&.cm-focused': { outline: 'none' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': { background: 'rgba(205, 255, 41, .25) !important' },
  '.cm-matchingBracket': { background: 'rgba(205, 255, 41, .2)', color: '#fff' },
  '.cm-scroller': { lineHeight: '1.65' },
}, { dark: true });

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
