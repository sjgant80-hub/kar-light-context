// claims.mjs — this build's claims, each a verdict worked out from the recorded run and nothing else. A claim with
// no run behind it is PENDING (pass: null): never passed, never failed, by default. The bars are written here BEFORE
// the run, then sealed (node scripts/seal.mjs): the seal freezes this file and kernel.mjs.
//
//   CLAIMS                the claims, each with its bar in words and the field of a record that rules on it
//   verdicts(run)         → [{ id, name, bar, pass, result }]
//   receipts(run)         → the page's receipts: [{ was, now, label }], or [] while nothing is measured
// A run is { planned, records: [{ doc, tokens, marked, distinct, meant, inDict, echoOk, meansOk, roundTrip, repeat }] }, one record
// per document, each flag worked out by scripts/run.mjs WITHOUT the kernel's own lookup (it re-reads the dictionary text).
// Pure and total.
const get = (o, k) => { try { return o == null ? undefined : o[k]; } catch { return undefined; } };
const count = (x) => Math.max(0, Number.isInteger(x) ? x : 0);   // a whole number of at least zero, else zero

const flag = (key, noun) => (run) => {
  const n = run.records.filter((r) => get(r, key) === true).length;
  return { pass: n === run.records.length, result: `${n} of ${run.records.length} documents ${noun}` };
};

export const CLAIMS = [
  { id: 'C1', name: 'The run is whole', bar: 'every document the seal fixed has a record in the run',
    test: (run) => ({ pass: run.records.length === run.planned, result: `${run.records.length} of ${run.planned} documents have a record` }) },
  { id: 'C2', name: 'Only dictionary words are marked', bar: 'in every document, every marked word is a word the dictionary holds, checked against the dictionary text itself', test: flag('inDict', 'mark only dictionary words') },
  { id: 'C3', name: 'Every echo is the dictionary\'s own text', bar: 'in every document, every echo is a piece of a dictionary line, character for character', test: flag('echoOk', 'echo only dictionary text') },
  { id: 'C4', name: 'The passage comes back whole', bar: 'in every document, the marked and plain runs joined are the passage, character for character', test: flag('roundTrip', 'come back whole') },
  { id: 'C5', name: 'Same text, same margin', bar: 'in every document, reading it twice gives the identical result', test: flag('repeat', 'read the same twice') },
  { id: 'C6', name: 'The margin is never empty', bar: 'every document has at least one marked word',
    test: (run) => { const n = run.records.filter((r) => count(get(r, 'marked')) >= 1).length; return { pass: n === run.records.length, result: `${n} of ${run.records.length} documents have a marked word` }; } },
  { id: 'C7', name: 'Every meaning is WordNet\'s own', bar: 'in every document, every meaning shown is, character for character, a definition WordNet holds for that word or its base form', test: flag('meansOk', 'show only WordNet definitions') },
];

const whole = (run) => Array.isArray(get(run, 'records')) && count(get(run, 'planned')) > 0;

export function verdicts(run) {
  return CLAIMS.map((c) => {
    const r = whole(run) ? c.test(run) : { pass: null, result: 'the run has not been made' };
    return { id: c.id, name: c.name, bar: c.bar, pass: r.pass, result: r.result };
  });
}

export function receipts(run) {
  if (!whole(run)) return [];
  const sum = (k) => run.records.reduce((a, r) => a + count(get(r, k)), 0);
  return [
    { was: String(sum('tokens')), now: String(sum('marked')), label: `words read, then words marked, across ${run.records.length} real documents` },
    { was: String(sum('marked')), now: String(sum('distinct')), label: 'marks, then distinct words in the margin' },
    { was: String(sum('distinct')), now: String(sum('meant')), label: 'words in the margin, then words with a WordNet meaning' },
    { was: String(run.records.length), now: String(run.records.filter((r) => ['inDict', 'echoOk', 'meansOk', 'roundTrip', 'repeat'].every((k) => get(r, k) === true)).length), label: 'documents read, then documents that passed every check' },
  ];
}

export default { CLAIMS, verdicts, receipts };
