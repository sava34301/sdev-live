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
  assert.equal(sanitizeState({ ...s, slideIndex: 3 })?.slide, 'pillars');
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
