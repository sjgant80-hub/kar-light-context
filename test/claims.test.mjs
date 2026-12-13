import { test } from 'node:test';
import assert from 'node:assert/strict';
import K from '../src/claims.mjs';

const rec = (o = {}) => ({ doc: 'd', tokens: 100, marked: 10, distinct: 6, meant: 4, inDict: true, echoOk: true, meansOk: true, roundTrip: true, repeat: true, ...o });
const run = (records, planned) => ({ planned: planned ?? records.length, records });

test('with no run every claim is pending: never passed, never failed, by default', () => {
  for (const bad of [null, undefined, 7, 'x', {}, [], { records: [] }, { planned: 3 }, { planned: 0, records: [] }, { planned: 1.5, records: [rec()] }, { planned: -1, records: [] }, { planned: 1, records: 'x' }]) {
    assert.deepEqual(K.verdicts(bad).map((v) => v.pass), [null, null, null, null, null, null, null], JSON.stringify(bad)); assert.deepEqual(K.receipts(bad), []);
    for (const v of K.verdicts(bad)) assert.equal(v.result, 'the run has not been made');
  }
  assert.deepEqual(K.verdicts(null).map((v) => [v.id, v.name, v.bar]), K.CLAIMS.map((c) => [c.id, c.name, c.bar]));
  assert.deepEqual(K.CLAIMS.map((c) => c.id), ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7']);
});

test('a whole, good run passes every claim, with the counts in the result', () => {
  const good = run([rec(), rec(), rec()]);
  assert.deepEqual(K.verdicts(good).map((v) => [v.id, v.pass, v.result]), [
    ['C1', true, '3 of 3 documents have a record'], ['C2', true, '3 of 3 documents mark only dictionary words'], ['C3', true, '3 of 3 documents echo only dictionary text'],
    ['C4', true, '3 of 3 documents come back whole'], ['C5', true, '3 of 3 documents read the same twice'], ['C6', true, '3 of 3 documents have a marked word'], ['C7', true, '3 of 3 documents show only WordNet definitions']]);
});

test('each claim fails on its own flag only, and stays failed', () => {
  const ids = ['C2', 'C3', 'C4', 'C5'], keys = ['inDict', 'echoOk', 'roundTrip', 'repeat'];
  keys.forEach((k, i) => {
    const v = K.verdicts(run([rec(), rec({ [k]: false })]));
    assert.deepEqual(v.map((x) => x.pass), v.map((x) => x.id === ids[i] ? false : true), k);
    assert.match(v[i + 1].result, /^1 of 2 /);
    for (const odd of ['yes', 1, null, undefined]) assert.equal(K.verdicts(run([rec({ [k]: odd })]))[i + 1].pass, false, `${k}=${odd}`);
  });
  assert.deepEqual(K.verdicts(run([rec(), rec()], 3))[0], { id: 'C1', name: 'The run is whole', bar: 'every document the seal fixed has a record in the run', pass: false, result: '2 of 3 documents have a record' });
  assert.equal(K.verdicts(run([rec(), rec()], 1))[0].pass, false, 'more records than planned is not whole');
  const c7 = K.verdicts(run([rec(), rec({ meansOk: false })]))[6];
  assert.deepEqual([c7.id, c7.pass, c7.result], ['C7', false, '1 of 2 documents show only WordNet definitions']);
  for (const odd of ['yes', 1, null, undefined]) assert.equal(K.verdicts(run([rec({ meansOk: odd })]))[6].pass, false, 'meansOk=' + odd);
  assert.deepEqual(K.verdicts(run([rec({ meansOk: false })])).map((v) => v.pass), [true, true, true, true, true, true, false]);
});

test('C6: a marked word needs a whole number of at least one', () => {
  for (const odd of [0, -1, 1.5, '3', null, undefined, NaN]) assert.equal(K.verdicts(run([rec({ marked: odd })]))[5].pass, false, String(odd));
  assert.equal(K.verdicts(run([rec({ marked: 1 })]))[5].pass, true);
  assert.equal(K.verdicts(run([rec(), rec({ marked: 0 })]))[5].result, '1 of 2 documents have a marked word');
});

test('junk records fail, never throw', () => {
  assert.doesNotThrow(() => K.verdicts(run([null, 7, 'x', {}, []])));
  assert.deepEqual(K.verdicts(run([null, 7])).map((v) => v.pass), [true, false, false, false, false, false, false]);
  assert.doesNotThrow(() => K.receipts(run([null, 7, 'x'])));
  const trap = { get inDict() { throw new Error('x'); } };
  assert.doesNotThrow(() => K.verdicts(run([trap]))); assert.equal(K.verdicts(run([trap]))[1].pass, false);
});

test('receipts: the page\'s numbers are counts of the run', () => {
  assert.deepEqual(K.receipts(run([rec({ tokens: 100, marked: 10, distinct: 6, meant: 3 }), rec({ tokens: 50, marked: 5, distinct: 4, meant: 2, repeat: false }), rec({ tokens: 25, marked: 1, distinct: 1, meant: 1 })])), [
    { was: '175', now: '16', label: 'words read, then words marked, across 3 real documents' },
    { was: '16', now: '11', label: 'marks, then distinct words in the margin' },
    { was: '11', now: '6', label: 'words in the margin, then words with a WordNet meaning' },
    { was: '3', now: '2', label: 'documents read, then documents that passed every check' }]);
  assert.deepEqual(K.receipts(run([rec({ tokens: 'x', marked: -1, distinct: 1.5, meant: 'x' })])).map((r) => [r.was, r.now]), [['0', '0'], ['0', '0'], ['0', '0'], ['1', '1']]);
  for (const k of ['inDict', 'echoOk', 'meansOk', 'roundTrip', 'repeat']) assert.equal(K.receipts(run([rec({ [k]: false })]))[3].now, '0', k);
});
