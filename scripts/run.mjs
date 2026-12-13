// run.mjs — the sealed run. It reads every document in data/corpus/ with the kernel and writes data/run.json: one record
// per document, each flag worked out WITHOUT the kernel's own lookup (it re-reads the dictionary text itself), so a kernel
// that marked a word the dictionary does not hold, or invented an echo, would be caught here and not trusted.
//   node scripts/run.mjs        (after node scripts/seal.mjs: the run records the seal's hash)
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { build, annotate, segments } from '../kernel.mjs';
const WN = JSON.parse(readFileSync('data/wordnet.json', 'utf8'));
const held = new Map(Object.entries(WN.words).map(([lemma, e]) => [lemma, new Set(e.s.map((x) => x[1]))]));   // every gloss, by lemma, as the file holds it

const sha = (b) => createHash('sha256').update(b).digest('hex');
if (!existsSync('SEAL.json')) { console.error('no SEAL.json: seal first (node scripts/seal.mjs)'); process.exit(1); }
const dict = readFileSync('data/dict.txt', 'utf8'), lower = dict.toLowerCase();
const docs = readdirSync('data/corpus').filter((f) => f.endsWith('.txt')).sort();
const records = docs.map((doc) => {
  const text = readFileSync(`data/corpus/${doc}`, 'utf8').replace(/\r\n/g, '\n');
  const r = annotate(build(dict, WN), text), again = annotate(build(dict, WN), text);
  const inDict = r.ok && r.notes.every((n) => new RegExp(`(?<![\\p{L}])${n.word}(?![\\p{L}])`, 'u').test(lower));
  const piece = (e) => dict.includes(e.replace(/^…/, '').replace(/…$/, ''));
  const echoOk = r.ok && r.notes.every((n) => piece(n.echo)) && r.margin.every((m) => m.more.every((x) => piece(x.echo)));
  const roundTrip = r.ok && segments(text, r.notes).map((s) => s.text).join('') === text;
  // a meaning is shown only as a gloss the file holds for the lemma it names, and that lemma is the word or one of its base forms
  const base = (w, l) => { let n = 0; while (n < l.length && n < w.length && l[n] === w[n]) n++; return n >= l.length - 1; };   // the lemma and the word share all but at most the last letter of the lemma
  const meansOk = r.ok && r.margin.every((m) => m.means === null || (held.has(m.means.lemma) && base(m.word, m.means.lemma) && m.means.list.length > 0 && m.means.list.every((s) => held.get(m.means.lemma).has(s.gloss))));
  return { doc, tokens: r.stats.tokens, marked: r.stats.marked, distinct: r.stats.distinct, meant: r.stats.meant, pct: r.stats.pct, inDict, echoOk, meansOk, roundTrip, repeat: JSON.stringify(r) === JSON.stringify(again) };
});
writeFileSync('data/run.json', JSON.stringify({ v: 'kar-light-context-run/1', seal: sha(readFileSync('SEAL.json')), dict: sha(dict), planned: docs.length, records }, null, 1) + '\n');
writeFileSync('data/published.json', JSON.stringify({ v: 'kar-light-context-published/1', run: true }, null, 1) + '\n');
console.log(records.map((r) => `${r.doc}: ${r.marked}/${r.tokens} marked (${r.pct}%), in-dict ${r.inDict}, echo ${r.echoOk}, roundtrip ${r.roundTrip}, repeat ${r.repeat}`).join('\n'));
