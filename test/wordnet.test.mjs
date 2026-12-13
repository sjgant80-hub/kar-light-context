import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gloss, licence, POS } from '../scripts/make-wordnet.mjs';
import { build, annotate, senses } from '../kernel.mjs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const wn = JSON.parse(read('data/wordnet.json')), html = read('index.html');

test('make-wordnet: a gloss is the definition without its usage examples', () => {
  assert.equal(gloss(' fear resulting from the awareness of danger  '), 'fear resulting from the awareness of danger');
  assert.equal(gloss(' to do a thing; "he did it"; "so did she" '), 'to do a thing');
  assert.equal(gloss('one; two senses in one gloss'), 'one; two senses in one gloss');
  assert.deepEqual(POS, { 1: 'n', 2: 'v', 3: 'a', 4: 'r', 5: 'a' });
  const header = Array.from({ length: 29 }, (_, i) => `${String(i + 1).padStart(3)} line ${i + 1}  `).join('\n') + '\n00001740 03 n 01 entity';
  assert.equal(licence(header).trimEnd().split('\n').length, 29); assert.match(licence(header), /^line 1\nline 2/);
});

test('the WordNet data: credited, sourced, shaped, and nothing but definitions', () => {
  assert.match(wn.source, /Princeton WordNet 3\.0/); assert.match(wn.tarballSha256, /^[0-9a-f]{64}$/); assert.match(wn.notice, /Copyright 2006 by Princeton University/);
  const keys = Object.keys(wn.words);
  assert.ok(keys.length > 1500);
  for (const k of keys) {
    const e = wn.words[k];
    assert.match(k, /^[a-z]+$/); assert.ok(e.s.length >= 1 && e.s.length <= 3 && Number.isInteger(e.n) && e.n >= e.s.length, k);
    for (const [pos, g] of e.s) { assert.ok('nvar'.includes(pos) && pos.length === 1, k); assert.ok(typeof g === 'string' && g.length > 3 && !/;\s*"/.test(g), `${k}: ${g}`); }
  }
  assert.equal(wn.words.alarm.s[0][1], 'fear resulting from the awareness of danger');
  assert.equal(wn.words.log.s[0][0], 'n');
});

test('the licence travels with the data and with the page', () => {
  const lic = read('WORDNET-LICENSE.txt');
  for (const s of ['Princeton University', 'WordNet 3.0 Copyright 2006 by Princeton University', 'PROVIDED "AS IS"', 'Permission to use, copy, modify and distribute']) assert.ok(lic.includes(s), s);
  const body = html.slice(html.indexOf('<body>'), html.indexOf('<script type="module">'));
  assert.ok(body.includes('Princeton WordNet 3.0') && body.includes('WORDNET-LICENSE.txt') && body.includes('wordnet.princeton.edu'));
});

test('the page really carries the meanings: a real passage gets real glosses, and the rest fall back', () => {
  const dict = read('data/dict.txt'), ix = build(dict, wn);
  const r = annotate(ix, 'Every alarm in the plant is logged with its tag, its severity and the operator who acknowledged it. The pension report shows each customer ledger entry. Please check the manifest and the registry before you deploy the build to the sovereign node. Run the tests and the jobs.');
  const by = Object.fromEntries(r.margin.map((m) => [m.word, m]));
  assert.equal(by.alarm.means.list[0].gloss, 'fear resulting from the awareness of danger');
  assert.equal(by.tests.means.lemma, 'test'); assert.equal(by.jobs.means.lemma, 'job'); assert.equal(by.pension.means.lemma, 'pension');
  assert.ok(r.stats.meant >= 12 && r.stats.meant <= r.stats.distinct, `${r.stats.meant} of ${r.stats.distinct}`);
  for (const m of r.margin) assert.ok(m.echo.length > 0, m.word + ' keeps its dictionary line');
  assert.equal(senses(wn, 'zzzzqqq'), null);
  assert.ok(html.includes('const WORDNET = ') && html.includes('fear resulting from the awareness of danger'));
});
