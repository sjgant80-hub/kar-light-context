// run.mjs — the sealed run. It reads every document in data/corpus/ with the kernel and writes data/run.json: one record
// per document, each flag worked out WITHOUT the kernel's own lookup (it re-reads the dictionary text itself), so a kernel
// that marked a word the dictionary does not hold, or invented an echo, would be caught here and not trusted.
//   node scripts/run.mjs        (after node scripts/seal.mjs: the run records the seal's hash)
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { build, annotate, segments } from '../kernel.mjs';

const sha = (b) => createHash('sha256').update(b).digest('hex');
if (!existsSync('SEAL.json')) { console.error('no SEAL.json: seal first (node scripts/seal.mjs)'); process.exit(1); }
const dict = readFileSync('data/dict.txt', 'utf8'), lower = dict.toLowerCase();
const docs = readdirSync('data/corpus').filter((f) => f.endsWith('.txt')).sort();
const records = docs.map((doc) => {
  const text = readFileSync(`data/corpus/${doc}`, 'utf8').replace(/\r\n/g, '\n');
  const r = annotate(build(dict), text), again = annotate(build(dict), text);
  const inDict = r.ok && r.notes.every((n) => new RegExp(`(?<![\\p{L}])${n.word}(?![\\p{L}])`, 'u').test(lower));
  const piece = (e) => dict.includes(e.replace(/^…/, '').replace(/…$/, ''));
  const echoOk = r.ok && r.notes.every((n) => piece(n.echo)) && r.margin.every((m) => m.more.every((x) => piece(x.echo)));
  const roundTrip = r.ok && segments(text, r.notes).map((s) => s.text).join('') === text;
  return { doc, tokens: r.stats.tokens, marked: r.stats.marked, distinct: r.stats.distinct, pct: r.stats.pct, inDict, echoOk, roundTrip, repeat: JSON.stringify(r) === JSON.stringify(again) };
});
writeFileSync('data/run.json', JSON.stringify({ v: 'kar-light-context-run/1', seal: sha(readFileSync('SEAL.json')), dict: sha(dict), planned: docs.length, records }, null, 1) + '\n');
writeFileSync('data/published.json', JSON.stringify({ v: 'kar-light-context-published/1', run: true }, null, 1) + '\n');
console.log(records.map((r) => `${r.doc}: ${r.marked}/${r.tokens} marked (${r.pct}%), in-dict ${r.inDict}, echo ${r.echoOk}, roundtrip ${r.roundTrip}, repeat ${r.repeat}`).join('\n'));
