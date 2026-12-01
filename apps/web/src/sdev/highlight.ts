// Lightweight SDEV highlighter (English + Bulgarian keywords), shared by the
// static code cards and the CodeMirror editor. Word lists come from SDEV's
// own keyword tables (vendor/sdev/src/lang/core/keywords.ts and the
// Bulgarian table in tools/translator.ts).

export const KEYWORDS = new Set([
  // English (v1 Classic + common aliases)
  'forge', 'let', 'var', 'conjure', 'func', 'def', 'class', 'extend', 'extends', 'be', 'ponder', 'if', 'otherwise', 'else',
  'elif', 'cycle', 'while', 'iterate', 'for', 'through', 'in', 'within', 'foreach', 'yield', 'return', 'yeet', 'break',
  'skip', 'continue', 'attempt', 'try', 'rescue', 'catch', 'finally', 'summon', 'import', 'use', 'from', 'lambda', 'new',
  'self', 'super', 'async', 'await', 'yep', 'true', 'nope', 'false', 'none', 'null', 'also', 'and', 'either', 'or',
  'not', 'equals', 'is', 'board',
  // Prism v2
  'set', 'to', 'say', 'end', 'with', 'fn', 'repeat', 'times', 'kind', 'make', 'capture', 'call', 'throw', 'use', 'shape',
  // Bulgarian
  'изкова', 'изковай', 'създай', 'нека', 'бъде', 'извикай', 'функция', 'върни', 'обмисли', 'ако', 'иначе', 'цикъл',
  'докато', 'повтаряй', 'обходи', 'през', 'вътре', 'прекъсни', 'спри', 'прескочи', 'продължи', 'клас', 'опитай',
  'хвани', 'също', 'или', 'не', 'равно', 'вярно', 'невярно', 'истина', 'лъжа', 'нищо', 'внеси', 'използвай',
]);

export const BUILTINS = new Set([
  'speak', 'кажи', 'покажи', 'изведи', 'отпечатай', 'measure', 'sift', 'each', 'morph', 'clone', 'ground', 'canvas',
  'clear', 'turtle', 'pencolor', 'penwidth', 'forward', 'right', 'left', 'hue', 'page', 'theme', 'markdown', 'endpage',
  'pin', 'wait', 'serial', 'output', 'write', 'high', 'low', 'print', 'console', 'std', 'cout', 'include', 'int', 'main',
]);

export type TokKind = 'kw' | 'fn' | 'str' | 'num' | 'com' | 'hdr' | 'op' | 'punct' | 'text';
export interface Tok { kind: TokKind; text: string }

const WORD = /^[\p{L}_][\p{L}\p{N}_]*/u;

export function highlightLine(line: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  const push = (kind: TokKind, text: string) => {
    const last = out[out.length - 1];
    if (last && last.kind === kind && kind === 'text') last.text += text;
    else out.push({ kind, text });
  };
  while (i < line.length) {
    const rest = line.slice(i);
    if (i === 0 && (rest.startsWith('#!') || rest.startsWith('!#'))) {
      push('hdr', rest);
      break;
    }
    if (rest.startsWith('//') || (rest.startsWith('#') && !rest.startsWith('#include'))) {
      push('com', rest);
      break;
    }
    const ch = line[i];
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < line.length && line[j] !== ch) j += line[j] === '\\' ? 2 : 1;
      push('str', line.slice(i, j + 1));
      i = j + 1;
      continue;
    }
    const num = /^\d+(\.\d+)?/.exec(rest);
    if (num) {
      push('num', num[0]);
      i += num[0].length;
      continue;
    }
    const w = WORD.exec(rest);
    if (w) {
      const word = w[0];
      push(KEYWORDS.has(word) ? 'kw' : BUILTINS.has(word) ? 'fn' : 'text', word);
      i += word.length;
      continue;
    }
    if (rest.startsWith('::') || rest.startsWith(';;') || rest.startsWith('|>')) {
      push('punct', rest.slice(0, 2));
      i += 2;
      continue;
    }
    if (rest.startsWith('->') || rest.startsWith('<=') || rest.startsWith('>=') || rest.startsWith('→')) {
      push('op', rest.slice(0, rest.startsWith('→') ? 1 : 2));
      i += rest.startsWith('→') ? 1 : 2;
      continue;
    }
    if ('+-*/%<>=!'.includes(ch)) {
      push('op', ch);
      i++;
      continue;
    }
    push('text', ch);
    i++;
  }
  return out;
}
