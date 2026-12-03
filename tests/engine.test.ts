import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildJourney, runProgram } from '../apps/web/src/sdev/engine';
import { EXAMPLES } from '../apps/web/src/experiences/sandbox/examples';
import { JOURNEY_EXAMPLES } from '../apps/web/src/experiences/journey/examples';
import scenes from '../content/scenes.json';

test('slide 7 examples run with the real SDEV interpreter', () => {
  assert.deepEqual(runProgram(EXAMPLES[0].code).output, ['Hello, Ada!', 'Hello, Linus!']);
  assert.deepEqual(runProgram(EXAMPLES[1].code).output, ['Step 1 → 2', 'Step 2 → 4', 'Step 3 → 6']);
});

test('every runnable v1 code sample in scenes.json runs without errors', () => {
  const samples: string[] = [];
  const visit = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(visit);
    else if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      if (typeof o.code === 'string') samples.push(o.code);
      Object.values(o).forEach(visit);
    }
  };
  visit(scenes);
  // Not runnable here: other languages (HTML/JS/C++/Python), Prism v2 (runs on the
  // seed VM), No-Syntax (needs the analyser), boards, canvas graphics.
  const skip = (c: string) => /#!sdev v2|^board |canvas\(|<p>|console\.log|#include|print\(|^output /m.test(c);
  const runnable = samples.filter((c) => !skip(c));
  // Most scene code now lives in playground examples (tested in playground.test.ts).
  assert.ok(runnable.length >= 1, `found ${runnable.length}`);
  for (const code of runnable) {
    const r = runProgram(code);
    assert.ok(r.ok, `failed: ${code}\n${r.error?.message}`);
  }
});

test('output is capped at 500 lines', () => {
  const r = runProgram('forge i be 0\ncycle i < 2000 ::\n  speak(i)\n  i be i + 1\n;;');
  assert.equal(r.output.length, 500);
  assert.equal(r.truncated, true);
});

test('errors carry a line number', () => {
  const r = runProgram('speak(1)\nforge x be (2 +');
  assert.equal(r.ok, false);
  assert.equal(r.error?.line, 2);
});

test('the three journey examples go through every stage (EN and BG)', () => {
  for (const ex of JOURNEY_EXAMPLES) {
    for (const src of [ex.en, ex.bg]) {
      const j = buildJourney(src);
      assert.equal(j.error, undefined, src);
      assert.ok(j.tokens.length > 3);
      assert.ok(j.tree && j.tree.children.length > 0);
      assert.ok(j.instructions.length > 3);
      assert.ok(j.traceComplete, `trace incomplete for ${src}`);
      const traced = j.steps.filter((s) => s.out !== undefined).map((s) => s.out);
      assert.deepEqual(traced, j.output, 'visual VM output must equal the real interpreter output');
      if (src === ex.bg) assert.equal(j.dialect?.language, 'Bulgarian');
    }
  }
});

test('a broken line reports the stage where it breaks', () => {
  assert.equal(buildJourney('speak(1 +').error?.stage, 'parser');
  assert.equal(buildJourney('speak(nobody)').error?.stage, 'run');
});
