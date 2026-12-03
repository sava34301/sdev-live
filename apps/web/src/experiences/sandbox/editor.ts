// CodeMirror 6 setup for SDEV (loaded only when the sandbox opens).
import { Compartment, EditorState, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, keymap, lineNumbers, highlightActiveLine, drawSelection, type DecorationSet } from '@codemirror/view';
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

/** The SDEV language; `extra` adds words to highlight as keywords (a personal dialect). */
function makeLanguage(extra: Set<string> = new Set()) {
  return StreamLanguage.define<St>({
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
    if (w) return KEYWORDS.has(w[0]) || extra.has(w[0]) ? 'keyword' : BUILTINS.has(w[0]) ? 'function' : 'variableName';
    if (stream.match(/^(->|<=|>=|[+\-*/%<>=!→])/)) return 'operator';
    stream.next();
    return null;
  },
  languageData: { commentTokens: { line: '//' } },
  });
}
const languageSlot = new Compartment();

// Error line marker (set after a failed run, cleared on edit).
const setErrorLine = StateEffect.define<number | null>();
const errorLineField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    if (tr.docChanged) return Decoration.none;
    for (const e of tr.effects) {
      if (!e.is(setErrorLine)) continue;
      if (e.value === null || e.value < 1 || e.value > tr.state.doc.lines) return Decoration.none;
      const line = tr.state.doc.line(e.value);
      return Decoration.set([Decoration.line({ class: 'cm-error-line' }).range(line.from)]);
    }
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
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
  '.cm-error-line': { background: 'rgba(255, 90, 80, .16)', boxShadow: 'inset 3px 0 0 #FF5A50' },
}, { dark: true });

export function createEditor(parent: HTMLElement, doc: string, onChange: (code: string) => void, onRun: () => void, extraKeywords?: Set<string>): EditorView {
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
        languageSlot.of(makeLanguage(extraKeywords)),
        errorLineField,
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

/** Highlights a personal dialect's words as keywords. */
export function setKeywords(view: EditorView, words: Set<string>) {
  view.dispatch({ effects: languageSlot.reconfigure(makeLanguage(words)) });
}

/** Marks the line where the last run failed (null clears it). */
export function markErrorLine(view: EditorView, line: number | null) {
  view.dispatch({ effects: setErrorLine.of(line) });
  if (line && line <= view.state.doc.lines) view.dispatch({ effects: EditorView.scrollIntoView(view.state.doc.line(line).from, { y: 'center' }) });
}
