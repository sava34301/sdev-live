import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { play } from '../apps/web/src/sdev/playground';
import { ALL_EXAMPLES as SITE_EXAMPLES } from '../apps/web/src/experiences/playground/examples';

// The seed VM is fetched from /wasm/sdev-seed.wasm in the browser.
const realFetch = globalThis.fetch;
globalThis.fetch = (async (url: string | URL) => {
  if (String(url).endsWith('sdev-seed.wasm')) return new Response(fs.readFileSync('apps/web/public/wasm/sdev-seed.wasm'));
  return realFetch(url);
}) as typeof fetch;

test('every sdev.codes example runs without errors', async () => {
  for (const ex of SITE_EXAMPLES) {
    const r = await play(ex.code);
    assert.equal(r.error, undefined, `${ex.file}: ${r.error}`);
    assert.ok(r.lines.length > 0 || r.commands.length > 0 || !!r.ino, `${ex.file} produced nothing`);
  }
});

test('No-Syntax: free text is understood and runs', async () => {
  const r = await play('output Hello\nname1 will be Twenty\nterminal name1');
  assert.equal(r.edition, 'nosyntax');
  assert.deepEqual(r.lines, ['Hello', '20']);
});

test('Prism v2 runs on the seed VM (slide 5 example)', async () => {
  const r = await play('#!sdev v2\nto greet with name\n  return "Hi, " + name\nend\nsay greet("Ana")');
  assert.equal(r.error, undefined);
  assert.deepEqual(r.lines, ['Hi, Ana']);
});

test('board blocks become Arduino C++', async () => {
  const r = await play('board "uno" {\n  conjure setup() {\n    pin 13 be output\n  }\n  conjure loop() {\n    pin 13 write high\n    wait 500\n    pin 13 write low\n    wait 500\n  }\n}');
  assert.match(r.ino ?? '', /pinMode\(13, OUTPUT\)/);
  assert.match(r.ino ?? '', /digitalWrite\(13, HIGH\)/);
});

test('the 26-language sample runs in every language', async () => {
  const { LANGS, SAMPLE, reverseTable, translateTo } = await import('../apps/web/src/experiences/languages/LanguageMap');
  assert.equal(LANGS.length, 26);
  const failed: string[] = [];
  for (const l of LANGS) {
    const r = await play(translateTo(SAMPLE, reverseTable(l)));
    if (r.error || r.lines.join('|') !== 'Step 1 → 2|Step 2 → 4|Step 3 → 6') failed.push(`${l}: ${r.error ?? r.lines.join('|')}`);
  }
  assert.deepEqual(failed, []);
});

test('Bulgarian Prism v2: translated word by word and run on the seed VM', async () => {
  const { translatePrism } = await import('../apps/web/src/sdev/engine');
  const { PRISM_BG } = await import('../apps/web/src/experiences/journey/DialectAnim');
  const expected = [['Здравей, Ана'], ['2', '4', '6'], ['горещо']];
  for (const [k, ex] of PRISM_BG.entries()) {
    const t = translatePrism(ex.code);
    assert.equal(t.language, 'Bulgarian');
    assert.ok(t.pairs.length >= 2, `pairs for ${ex.code}`);
    assert.ok(/\b(set|say|while|if|end)\b/.test(t.translated), t.translated);
    const r = await play(`#!sdev v2\n${ex.code}`);
    assert.equal(r.error, undefined, ex.code);
    assert.deepEqual(r.lines, expected[k]);
  }
});

test('journey with a personal dialect shows the dialect stage', async () => {
  const { buildJourney } = await import('../apps/web/src/sdev/engine');
  const j = buildJourney('магия greet(who) :: върни "Hello, " + who + "!" ;;\nвикни(greet("Ada"))', { 'магия': 'conjure', 'върни': 'yield', 'викни': 'speak' });
  assert.equal(j.dialect?.pairs.length, 3);
  assert.deepEqual(j.output, ['Hello, Ada!']);
});
