// Runs SDEV code with the real SDEV implementation (vendored from
// github.com/sdev-org/sdev, see vendor/sdev/SOURCE.json) and turns one line of
// code into the data the compiler journey animates. Pure functions: used by
// the Web Worker in the browser and by the tests in Node.
import { Lexer } from '../../../../vendor/sdev/src/lang/core/lexer';
import { Parser } from '../../../../vendor/sdev/src/lang/core/parser';
import { Interpreter } from '../../../../vendor/sdev/src/lang/runtime/interpreter';
import { Compiler } from '../../../../vendor/sdev/src/lang/runtime/compiler';
import { KEYWORDS, TokenType, type Token } from '../../../../vendor/sdev/src/lang/core/tokens';
import { translateSource, KEYWORD_TABLES } from '../../../../vendor/sdev/src/lang/tools/translator';
import type { FunctionDef, Instruction } from '../../../../vendor/sdev/src/lang/runtime/bytecode';
import type { JourneyData, JNode, JToken, JInstr, JStep, RunResult, SdevErrorInfo, TokenClass } from './types';

export const MAX_OUTPUT_LINES = 500;

class OutputLimit extends Error {}

function errorInfo(e: unknown): SdevErrorInfo {
  const err = e as { message?: string; line?: number; column?: number };
  const raw = String(err?.message ?? e);
  const m = /^\[line (\d+)(?:, col (\d+))?\]\s*/.exec(raw);
  return {
    message: m ? raw.slice(m[0].length) : raw,
    line: typeof err?.line === 'number' ? err.line : m ? Number(m[1]) : undefined,
    column: typeof err?.column === 'number' ? err.column : m?.[2] ? Number(m[2]) : undefined,
  };
}

/** Runs a program with SDEV's interpreter (v1 Classic + 26-language keywords). */
export function runProgram(code: string): RunResult {
  const output: string[] = [];
  let truncated = false;
  const started = performance.now();
  try {
    const ast = new Parser(new Lexer(code).tokenize()).parse();
    const interp = new Interpreter((line: string) => {
      for (const l of String(line).split('\n')) {
        if (output.length >= MAX_OUTPUT_LINES) {
          truncated = true;
          throw new OutputLimit();
        }
        output.push(l);
      }
    });
    interp.interpret(ast);
    return { ok: true, output, truncated, ms: performance.now() - started };
  } catch (e) {
    if (e instanceof OutputLimit || truncated) return { ok: true, output, truncated: true, ms: performance.now() - started };
    return { ok: false, output, truncated, error: errorInfo(e), ms: performance.now() - started };
  }
}

// ---- Dialect stage ---------------------------------------------------------

/** Translates spoken-language keywords to English SDEV, word by word. */
export function translateKeywords(code: string): JourneyData['dialect'] {
  const { translated, detectedLanguage } = translateSource(code, 'auto', { target: 'v1' });
  if (!detectedLanguage || translated === code) return null;
  const table = (KEYWORD_TABLES as Record<string, Record<string, string>>)[detectedLanguage] ?? {};
  const pairs: { from: string; to: string }[] = [];
  const seen = new Set<string>();
  for (const w of code.match(/[\p{L}_][\p{L}\p{N}_]*/gu) ?? []) {
    const to = table[w] ?? table[w.toLowerCase()];
    if (to && !seen.has(w)) {
      seen.add(w);
      pairs.push({ from: w, to });
    }
  }
  return { language: detectedLanguage, translated, pairs };
}

// ---- Lexer stage -----------------------------------------------------------

const KEYWORD_TYPES = new Set<string>(Object.values(KEYWORDS));
const OPERATORS = new Set(['PLUS', 'MINUS', 'STAR', 'SLASH', 'PERCENT', 'POWER', 'EQ', 'EQEQ', 'NEQ', 'LT', 'GT', 'LTE', 'GTE', 'ARROW', 'ASSIGN', 'DOT', 'PIPE']);

function tokenClass(t: Token): TokenClass {
  const type = String(t.type);
  if (type === 'STRING' || type === 'FSTRING') return 'STRING';
  if (type === 'NUMBER') return 'NUMBER';
  if (type === 'IDENTIFIER') return 'NAME';
  if (KEYWORD_TYPES.has(type)) return 'KEYWORD';
  if (OPERATORS.has(type) || /^[+\-*/%<>=!]+$/.test(String(t.value))) return 'OPERATOR';
  return 'PUNCT';
}

// ---- Parser stage ----------------------------------------------------------

type Ast = { type: string; [k: string]: unknown };
const isNode = (v: unknown): v is Ast => !!v && typeof v === 'object' && typeof (v as Ast).type === 'string';

function label(n: Ast): { label: string; kind: JNode['kind'] } {
  switch (n.type) {
    case 'Program': return { label: 'Program', kind: 'root' };
    case 'LetStatement': return { label: `forge ${n.name}`, kind: 'stmt' };
    case 'AssignStatement': return { label: `${n.name} be`, kind: 'stmt' };
    case 'FuncDeclaration': return { label: `conjure ${n.name}(${(n.params as string[]).join(', ')})`, kind: 'func' };
    case 'LambdaExpr': return { label: `${(n.params as string[]).join(', ')} ->`, kind: 'func' };
    case 'ReturnStatement': return { label: 'yield', kind: 'stmt' };
    case 'WhileStatement': return { label: 'cycle', kind: 'stmt' };
    case 'ForEachStatement': return { label: `iterate ${n.variable}`, kind: 'stmt' };
    case 'IfStatement': return { label: 'ponder', kind: 'stmt' };
    case 'BinaryExpr': return { label: String(n.operator), kind: 'op' };
    case 'UnaryExpr': return { label: String(n.operator), kind: 'op' };
    case 'CallExpr': return { label: 'call ( )', kind: 'call' };
    case 'NumberLiteral': return { label: String(n.value), kind: 'lit' };
    case 'StringLiteral': return { label: JSON.stringify(n.value), kind: 'lit' };
    case 'BooleanLiteral': return { label: String(n.value), kind: 'lit' };
    case 'NullLiteral': return { label: 'nothing', kind: 'lit' };
    case 'Identifier': return { label: String(n.name), kind: 'name' };
    case 'ArrayLiteral': return { label: '[ ]', kind: 'lit' };
    default: return { label: n.type, kind: 'stmt' };
  }
}

function childNodes(n: Ast): Ast[] {
  const ordered: Record<string, string[]> = {
    BinaryExpr: ['left', 'right'], CallExpr: ['callee', 'args'], LetStatement: ['value'], AssignStatement: ['value'],
    FuncDeclaration: ['body'], ReturnStatement: ['value'], WhileStatement: ['condition', 'body'],
    ForEachStatement: ['iterable', 'body'], IfStatement: ['condition', 'thenBranch', 'elseBranch'], LambdaExpr: ['body'],
  };
  const keys = ordered[n.type] ?? Object.keys(n).filter((k) => k !== 'type' && k !== 'line' && k !== 'column');
  const out: Ast[] = [];
  for (const k of keys) {
    const v = n[k];
    const add = (x: unknown) => {
      if (!isNode(x)) return;
      // Blocks and expression statements are plumbing: show their contents.
      if (x.type === 'BlockStatement') (x.statements as unknown[]).forEach(add);
      else if (x.type === 'ExpressionStatement') add(x.expression);
      else out.push(x);
    };
    if (Array.isArray(v)) v.forEach(add);
    else add(v);
  }
  return out;
}

function buildTree(root: Ast): { tree: JNode; byAst: Map<Ast, JNode> } {
  let k = 0;
  const byAst = new Map<Ast, JNode>();
  const conv = (n: Ast, depth: number): JNode => {
    const { label: l, kind } = label(n);
    const node: JNode = { id: `n${k++}`, label: l, kind, type: n.type, depth, children: [] };
    byAst.set(n, node);
    node.children = childNodes(n).map((c) => conv(c, depth + 1));
    return node;
  };
  return { tree: conv(root, 0), byAst };
}

function postorder(n: JNode, out: JNode[] = [], skipBodiesOf?: Set<string>): JNode[] {
  if (!skipBodiesOf?.has(n.id)) for (const c of n.children) postorder(c, out, skipBodiesOf);
  out.push(n);
  return out;
}

// ---- Compiler stage --------------------------------------------------------

const OP_FOR: Record<string, string> = {
  '+': 'ADD', '-': 'SUB', '*': 'MUL', '/': 'DIV', '%': 'MOD', '**': 'POW', '<': 'LT', '>': 'GT', '<=': 'LTE', '>=': 'GTE',
  equals: 'EQ', '==': 'EQ', '!=': 'NEQ', differs: 'NEQ', also: 'AND', and: 'AND', either: 'OR', or: 'OR',
};

function matches(ins: Instruction, n: JNode, ast: Ast): boolean {
  const op = String(ins.op);
  switch (op) {
    case 'PUSH_NUM': return n.type === 'NumberLiteral' && ast.value === ins.operand;
    case 'PUSH_STR': return n.type === 'StringLiteral' && ast.value === ins.operand;
    case 'PUSH_BOOL': return n.type === 'BooleanLiteral';
    case 'LOAD': return n.type === 'Identifier' && ast.name === ins.operand;
    case 'DEFINE': return n.type === 'LetStatement' && ast.name === ins.operand;
    case 'STORE': return n.type === 'AssignStatement' && ast.name === ins.operand;
    case 'CALL': return n.type === 'CallExpr';
    case 'MAKE_FUNC': return n.type === 'FuncDeclaration' || n.type === 'LambdaExpr';
    case 'MAKE_LIST': return n.type === 'ArrayLiteral';
    case 'RETURN': return n.type === 'ReturnStatement';
    default: return n.type === 'BinaryExpr' && OP_FOR[String(ast.operator)] === op;
  }
}

/** Attributes each real instruction to the AST node that produced it. */
function attribute(code: Instruction[], order: JNode[], astOf: Map<JNode, Ast>): (JNode | undefined)[] {
  let p = 0;
  let prev: JNode | undefined;
  return code.map((ins) => {
    for (let j = p; j < order.length; j++) {
      if (matches(ins, order[j], astOf.get(order[j])!)) {
        p = j + 1;
        prev = order[j];
        return order[j];
      }
    }
    // `conjure f` compiles to MAKE_FUNC + DEFINE f: both belong to the declaration.
    const owner = String(ins.op) === 'DEFINE' && prev?.type === 'FuncDeclaration' ? prev : undefined;
    prev = undefined;
    return owner;
  });
}

// ---- Run stage (visual stack machine over the real instructions) -----------

type V = number | string | boolean | null | V[] | { fn: FunctionDef } | { builtin: string };

function show(v: V): string {
  if (v === null) return 'nothing';
  if (Array.isArray(v)) return `[${v.map(show).join(', ')}]`;
  if (typeof v === 'object') return 'fn' in v ? `<conjure ${v.fn.name}>` : `<${v.builtin}>`;
  if (typeof v === 'boolean') return v ? 'yep' : 'nope';
  return String(v);
}
function showOnStack(v: V): string {
  return typeof v === 'string' ? JSON.stringify(v) : show(v);
}
const truthy = (v: V) => !(v === null || v === false || v === 0 || v === '');

function trace(entry: FunctionDef, limit = 300): { steps: JStep[]; complete: boolean } {
  const steps: JStep[] = [];
  const stack: V[] = [];
  const globals = new Map<string, V>();
  type Frame = { def: FunctionDef; ip: number; vars: Map<string, V>; key: string };
  const frames: Frame[] = [{ def: entry, ip: 0, vars: globals, key: 'main' }];
  const fnKeys = new Map<FunctionDef, string>();
  const keyOf = (def: FunctionDef, parentKey: string, i: number) => {
    if (!fnKeys.has(def)) fnKeys.set(def, `${parentKey}.${i}`);
    return fnKeys.get(def)!;
  };
  const lookup = (name: string): V => {
    for (let i = frames.length - 1; i >= 0; i--) if (frames[i].vars.has(name)) return frames[i].vars.get(name)!;
    if (globals.has(name)) return globals.get(name)!;
    return { builtin: name };
  };
  while (frames.length && steps.length < limit) {
    const f = frames[frames.length - 1];
    const ins = f.def.code[f.ip];
    if (!ins) return { steps, complete: false };
    const op = String(ins.op);
    let out: string | undefined;
    f.ip++;
    const snapshot = (): JStep => {
      const vars: Record<string, string> = {};
      for (const [k, v] of globals) if (!(typeof v === 'object' && v && 'fn' in v)) vars[k] = show(v);
      const top = frames[frames.length - 1];
      if (top && top.vars !== globals) for (const [k, v] of top.vars) vars[k] = show(v);
      return { fn: f.key, ip: f.ip - 1, stack: stack.map(showOnStack), vars, out };
    };
    const bin = (fn: (a: V, b: V) => V) => { const b = stack.pop()!; const a = stack.pop()!; stack.push(fn(a, b)); };
    switch (op) {
      case 'PUSH_NUM': case 'PUSH_STR': case 'PUSH_BOOL': stack.push(ins.operand as V); break;
      case 'PUSH_NULL': stack.push(null); break;
      case 'POP': stack.pop(); break;
      case 'LOAD': stack.push(lookup(String(ins.operand))); break;
      case 'DEFINE': case 'STORE': f.vars.set(String(ins.operand), stack.pop()!); break;
      case 'ADD': bin((a, b) => (typeof a === 'number' && typeof b === 'number' ? a + b : show(a) + show(b))); break;
      case 'SUB': bin((a, b) => (a as number) - (b as number)); break;
      case 'MUL': bin((a, b) => (a as number) * (b as number)); break;
      case 'DIV': bin((a, b) => (a as number) / (b as number)); break;
      case 'MOD': bin((a, b) => (a as number) % (b as number)); break;
      case 'LT': bin((a, b) => (a as number) < (b as number)); break;
      case 'GT': bin((a, b) => (a as number) > (b as number)); break;
      case 'LTE': bin((a, b) => (a as number) <= (b as number)); break;
      case 'GTE': bin((a, b) => (a as number) >= (b as number)); break;
      case 'EQ': bin((a, b) => show(a) === show(b)); break;
      case 'NEQ': bin((a, b) => show(a) !== show(b)); break;
      case 'JUMP': f.ip = ins.operand as number; break;
      case 'JUMP_IF_FALSE': if (!truthy(stack.pop()!)) f.ip = ins.operand as number; break;
      case 'JUMP_IF_TRUE': if (truthy(stack.pop()!)) f.ip = ins.operand as number; break;
      case 'MAKE_LIST': { const n = ins.operand as number; stack.push(stack.splice(stack.length - n, n)); break; }
      case 'MAKE_FUNC': {
        const def = f.def.functions[ins.operand as number];
        keyOf(def, f.key, ins.operand as number);
        stack.push({ fn: def });
        break;
      }
      case 'CALL': {
        const n = ins.operand as number;
        const args = stack.splice(stack.length - n, n);
        const callee = stack.pop()!;
        if (callee && typeof callee === 'object' && 'fn' in callee) {
          const vars = new Map<string, V>();
          callee.fn.params.forEach((p, i) => vars.set(p, args[i] ?? null));
          frames.push({ def: callee.fn, ip: 0, vars, key: fnKeys.get(callee.fn)! });
        } else if (callee && typeof callee === 'object' && 'builtin' in callee && (callee.builtin === 'speak' || callee.builtin === 'say')) {
          out = args.map(show).join(' ');
          stack.push(null);
        } else {
          // Other built-ins are not animated; the real output is shown instead.
          steps.push(snapshot());
          return { steps, complete: false };
        }
        break;
      }
      case 'RETURN': {
        const v = stack.pop() ?? null;
        frames.pop();
        stack.push(v);
        break;
      }
      case 'HALT': frames.length = 0; break;
      default:
        steps.push(snapshot());
        return { steps, complete: false };
    }
    steps.push(snapshot());
  }
  return { steps, complete: frames.length === 0 };
}

// ---- Putting it together ---------------------------------------------------

/** Replaces a personal dialect's words with English SDEV (exact, token by token). */
function translateCustom(source: string, words: Record<string, string>): JourneyData['dialect'] {
  const pairs: { from: string; to: string }[] = [];
  const seen = new Set<string>();
  const translated = source.split(/("(?:[^"\\]|\\.)*")/).map((seg, i) => (i % 2 ? seg : seg.replace(/[\p{L}_][\p{L}\p{N}_]*/gu, (w) => {
    const to = words[w];
    if (!to) return w;
    if (!seen.has(w)) { seen.add(w); pairs.push({ from: w, to }); }
    return to;
  }))).join('');
  return pairs.length ? { language: 'dialect', translated, pairs } : null;
}

/** Spoken-language Prism v2 (e.g. Bulgarian) → canonical Prism v2, word by word. */
export function translatePrism(source: string): { translated: string; language: string | null; pairs: { from: string; to: string }[] } {
  const { translated, detectedLanguage } = translateSource(source, 'auto', { target: 'v2' });
  const words = (t: string) => t.split(/("(?:[^"\\]|\\.)*")/).filter((_, i) => i % 2 === 0).join(' ').match(/[\p{L}_][\p{L}\p{N}_]*/gu) ?? [];
  const a = words(source);
  const b = words(translated);
  const pairs: { from: string; to: string }[] = [];
  if (a.length === b.length) {
    const seen = new Set<string>();
    a.forEach((w, i) => { if (w !== b[i] && !seen.has(w)) { seen.add(w); pairs.push({ from: w, to: b[i] }); } });
  }
  return { translated, language: detectedLanguage, pairs };
}

export function buildJourney(source: string, custom?: Record<string, string>): JourneyData {
  const dialect = custom ? translateCustom(source, custom) : translateKeywords(source);
  const code = dialect?.translated ?? source;
  const data: JourneyData = { source, code, dialect, tokens: [], tree: null, instructions: [], steps: [], traceComplete: false, output: [] };

  let tokens: Token[];
  try {
    tokens = new Lexer(code, { translate: false }).tokenize();
  } catch (e) {
    data.error = { stage: 'lexer', ...errorInfo(e) };
    return data;
  }
  data.tokens = tokens
    .filter((t) => t.type !== TokenType.EOF && String(t.type) !== 'NEWLINE')
    .map((t): JToken => ({ text: String(t.type) === 'STRING' ? JSON.stringify(t.value) : String(t.value), cls: tokenClass(t), type: String(t.type), line: t.line, column: t.column }));

  let ast: Ast;
  try {
    ast = new Parser(tokens).parse() as unknown as Ast;
  } catch (e) {
    data.error = { stage: 'parser', ...errorInfo(e) };
    return data;
  }
  const { tree, byAst } = buildTree(ast);
  data.tree = tree;
  const astOf = new Map<JNode, Ast>();
  for (const [a, n] of byAst) astOf.set(n, a);

  let entry: FunctionDef;
  try {
    entry = new Compiler().compile(ast as never).entry;
  } catch (e) {
    data.error = { stage: 'compiler', ...errorInfo(e) };
    return data;
  }

  // Main program: nodes outside function bodies; each function: its own body.
  const funcNodes = new Set<string>();
  const walk = (n: JNode) => { if (n.type === 'FuncDeclaration' || n.type === 'LambdaExpr') funcNodes.add(n.id); n.children.forEach(walk); };
  walk(tree);
  const emit = (def: FunctionDef, key: string, order: JNode[], title: string | null) => {
    const owners = attribute(def.code, order, astOf);
    def.code.forEach((ins, ip) => {
      const item: JInstr = { fn: key, ip, op: String(ins.op), operand: ins.operand === undefined ? '' : String(ins.operand), node: owners[ip]?.id, line: ins.line };
      if (ip === 0 && title) item.header = title;
      data.instructions.push(item);
    });
    def.functions.forEach((sub, i) => {
      const owner = owners.find((o, ip) => o && String(def.code[ip].op) === 'MAKE_FUNC' && def.code[ip].operand === i);
      const body = owner ? owner.children.flatMap((c) => postorder(c, [], funcNodes)) : [];
      emit(sub, `${key}.${i}`, body, sub.name || '<lambda>');
    });
  };
  emit(entry, 'main', postorder(tree, [], funcNodes).filter((n) => n.type !== 'Program'), null);

  const t = trace(entry);
  data.steps = t.steps;
  data.traceComplete = t.complete;

  const run = runProgram(code);
  data.output = run.output;
  if (!run.ok && run.error) data.error = { stage: 'run', ...run.error };
  return data;
}
