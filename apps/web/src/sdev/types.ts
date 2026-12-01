// Data shared by the worker, the sandbox and the compiler journey. The
// journey animation depends only on this format (spec option A or B).

export interface SdevErrorInfo { message: string; line?: number; column?: number }

export interface RunResult {
  ok: boolean;
  output: string[];
  truncated: boolean;
  error?: SdevErrorInfo;
  timeout?: boolean;
  ms?: number;
}

export type TokenClass = 'KEYWORD' | 'NAME' | 'STRING' | 'NUMBER' | 'OPERATOR' | 'PUNCT';
export interface JToken { text: string; cls: TokenClass; type: string; line: number; column: number }

export interface JNode {
  id: string;
  label: string;
  kind: 'root' | 'stmt' | 'func' | 'op' | 'call' | 'lit' | 'name';
  type: string;
  depth: number;
  children: JNode[];
}

export interface JInstr {
  /** Function key: 'main', 'main.0', … */
  fn: string;
  ip: number;
  op: string;
  operand: string;
  /** AST node that generated this instruction. */
  node?: string;
  /** Source line (0 for generated code such as HALT). */
  line?: number;
  /** Set on the first instruction of a function body. */
  header?: string;
}

export interface JStep { fn: string; ip: number; stack: string[]; vars: Record<string, string>; out?: string }

export interface JourneyData {
  source: string;
  /** Code after the dialect stage (English keywords). */
  code: string;
  dialect: { language: string; translated: string; pairs: { from: string; to: string }[] } | null;
  tokens: JToken[];
  tree: JNode | null;
  instructions: JInstr[];
  steps: JStep[];
  traceComplete: boolean;
  output: string[];
  error?: SdevErrorInfo & { stage: 'lexer' | 'parser' | 'compiler' | 'run' };
}

// ---- Playground (all editions, like the sdev.codes home page) -------------
export type Edition = 'v1' | 'v2' | 'nosyntax' | 'ai';
export interface GfxCommand { type: string; [key: string]: unknown }
export interface PlayNote { line: number; from: string; to: string; why: string }
export interface PlayResult {
  lines: string[];
  commands: GfxCommand[];
  error?: string;
  ms: number;
  edition: Edition;
  /** The canonical sdev the understander read (No-Syntax / sdev:ai). */
  canonical: string | null;
  changed: boolean;
  notes: PlayNote[];
  /** Arduino C++ generated from a `board` block, if any. */
  ino?: string | null;
  board?: string | null;
  timeout?: boolean;
}
