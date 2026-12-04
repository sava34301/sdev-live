import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkName, isRude } from '../apps/web/src/shared/names';
import { initialState, sanitizeState } from '../apps/web/src/shared/state';
import { BULGARIAN, ENGLISH, PROGRAM, translate, validate } from '../apps/web/src/experiences/dialect/dialect';
import { runProgram } from '../apps/web/src/sdev/engine';

test('names: real names pass, rude ones do not', () => {
  for (const ok of ['Мария Иванова-Петрова', 'Ребека', 'Charles Dickens', 'Курт Шибилев', 'Hitoshi Matsushita', "O'Neil", 'Ана']) {
    assert.equal(checkName(ok), null, ok);
  }
  for (const bad of ['f u c k', 'путка', 'Ivan shithead', 'хуй']) assert.ok(isRude(bad), bad);
  assert.equal(checkName(''), 'empty');
  assert.equal(checkName('x'.repeat(41)), 'long');
  assert.equal(checkName('<script>'), 'chars');
});

test('state: sanitize accepts valid and rejects broken input', () => {
  const s = initialState('t');
  assert.deepEqual(sanitizeState(JSON.parse(JSON.stringify(s))), s);
  assert.equal(sanitizeState({ ...s, slideIndex: 99 }), null);
  assert.equal(sanitizeState({ ...s, status: 'hacked' }), null);
  assert.equal(sanitizeState({ ...s, unlocked: { sandbox: 'yes' } }), null);
  assert.equal(sanitizeState({ ...s, slideIndex: 3 })?.slide, 'editions');
});

test('dialect: validation rules', () => {
  assert.deepEqual(validate(BULGARIAN), {});
  assert.deepEqual(validate(ENGLISH), {});
  assert.equal(validate({ ...BULGARIAN, be: 'изкова' }).be, 'invalidDuplicate');
  assert.equal(validate({ ...BULGARIAN, be: 'team' }).be, 'invalidReserved');
  assert.equal(validate({ ...BULGARIAN, be: 'speak' }).be, 'invalidReserved');
  assert.equal(validate({ ...BULGARIAN, be: '' }).be, 'invalidEmpty');
  assert.equal(validate({ ...BULGARIAN, be: 'a'.repeat(21) }).be, 'invalidLong');
  assert.equal(validate({ ...BULGARIAN, be: 'a-b' }).be, 'invalidChars');
});

test('dialect: a custom dialect round-trips and runs', () => {
  const words = { ...BULGARIAN, forge: 'пирон', speak: 'викни', conjure: 'магия' };
  const mine = translate(PROGRAM, ENGLISH, words);
  assert.match(mine, /пирон team/);
  assert.equal(translate(mine, words, ENGLISH), PROGRAM);
  assert.deepEqual(runProgram(translate(mine, words, ENGLISH)).output, ['Hello, Ada!', 'Hello, Linus!']);
});

test('challenges: every solution passes and every starter fails, with the real SDEV', async () => {
  const { CHALLENGES, codeToRun, verdict } = await import('../apps/web/src/experiences/challenges/check');
  const { play } = await import('../apps/web/src/sdev/playground');
  assert.ok(CHALLENGES.length >= 7);
  for (const c of CHALLENGES) {
    const good = verdict(c, c.solution, await play(codeToRun(c, c.solution)));
    assert.ok(good.ok, `${c.id} solution: ${JSON.stringify(good)}`);
    const bad = verdict(c, c.starter, await play(codeToRun(c, c.starter)));
    assert.ok(!bad.ok, `${c.id} starter should not pass`);
  }
});

test('quiz: every question has a valid answer and bilingual text', async () => {
  const quiz = (await import('../content/quiz.json')).default as Record<string, { q: { bg: string; en: string }; options: unknown[]; answer: number }>;
  const scenes = (await import('../content/scenes.json')).default as Record<string, unknown>;
  for (const [k, q] of Object.entries(quiz)) {
    if (k.startsWith('_')) continue;
    assert.ok(k in scenes, `quiz for unknown slide ${k}`);
    assert.ok(q.answer >= 0 && q.answer < q.options.length, k);
    assert.ok(q.q.bg && q.q.en, k);
  }
});

test('state: the deck choice survives sanitizing, unknown values fall back to the original', () => {
  const s = initialState('t');
  assert.equal(sanitizeState({ ...s, deck: 'live' })?.deck, 'live');
  assert.equal(sanitizeState({ ...s, deck: 'evil' })?.deck, 'original');
  assert.equal(s.deck, 'original');
});

test('push.json: only bonus material, every reference resolves', async () => {
  const push = (await import('../content/push.json')).default as Record<string, Array<Record<string, unknown>>>;
  const scenes = (await import('../content/scenes.json')).default as Record<string, Array<Record<string, unknown>>>;
  const glossary = (await import('../content/glossary.json')).default as { terms: { term: string }[] };
  const { CHALLENGES } = await import('../apps/web/src/experiences/challenges/check');
  const { ALL_EXAMPLES } = await import('../apps/web/src/experiences/playground/examples');
  const known = new Set(['text', 'image', 'gallery', 'video', 'codeCompare', 'code', 'link', 'facts', 'expandable', 'playground', 'challenge', 'glossary', 'timeTravel', 'board', 'oceSensor']);
  const sceneCards = new Set(Object.entries(scenes).filter(([k]) => !k.startsWith('_')).flatMap(([, v]) => v.map((c) => JSON.stringify(c))));
  for (const [src, cards] of Object.entries(push)) {
    if (src.startsWith('_')) continue;
    assert.ok(src === 'general' || src in scenes, `unknown slide ${src}`);
    for (const c of cards) {
      assert.ok(known.has(String(c.type)), `${src}: type ${c.type}`);
      assert.ok(!sceneCards.has(JSON.stringify(c)), `${src}: card already in the scene`);
      if (c.type === 'challenge') assert.ok(CHALLENGES.some((x) => x.id === c.id), `${src}: challenge ${c.id}`);
      if (c.type === 'glossary') for (const t of c.terms as string[]) assert.ok(glossary.terms.some((g) => g.term === t), `${src}: term ${t}`);
      if (c.type === 'playground') for (const id of c.examples as string[]) assert.ok(ALL_EXAMPLES.some((e) => e.id === id), `${src}: example ${id}`);
    }
  }
});

test('Time-Travel programs trace completely and match the interpreter', async () => {
  const { buildJourney } = await import('../apps/web/src/sdev/engine');
  const { TT_PROGRAMS } = await import('../apps/web/src/experiences/journey/TimeTravel');
  for (const p of TT_PROGRAMS) {
    const j = buildJourney(p.code);
    assert.ok(j.traceComplete, p.code);
    assert.deepEqual(j.steps.filter((s) => s.out !== undefined).map((s) => s.out), j.output);
  }
});

test('state: the projector before the start defaults to "starting soon"', () => {
  const s = initialState('t');
  assert.equal(s.preshow, 'soon');
  assert.equal(sanitizeState({ ...s, preshow: 'blank' })?.preshow, 'blank');
  assert.equal(sanitizeState({ ...s, preshow: 'cover' })?.preshow, 'cover');
  assert.equal(sanitizeState({ ...s, preshow: 'evil' })?.preshow, 'soon');
  const { preshow: _, ...old } = s;
  assert.equal(sanitizeState(old)?.preshow, 'soon');
});

test('notes: only known slides, length capped, broken input rejected', async () => {
  const { sanitizeNotes, NOTE_MAX } = await import('../apps/web/src/shared/state');
  const n = sanitizeNotes({ updatedAt: 5, text: { code: 'Моята бележка', nope: 'x', idea: 'a'.repeat(NOTE_MAX + 50), problem: 42 } });
  assert.deepEqual(Object.keys(n!.text).sort(), ['code', 'idea']);
  assert.equal(n!.text.idea!.length, NOTE_MAX);
  assert.equal(sanitizeNotes({ text: {} }), null);
  assert.equal(sanitizeNotes('x'), null);
});
