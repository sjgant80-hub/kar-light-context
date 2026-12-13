// make-wordnet.mjs — data/wordnet.json and WORDNET-LICENSE.txt, from the Princeton WordNet 3.0 database files (WNdb-3.0.tar.gz).
// The page shows a meaning for a word only if WordNet holds one; every meaning is WordNet's own gloss, word for word (its usage
// examples are left off). Only the words this page can mark, and the base forms the kernel's detachment rules give them, are kept,
// so the file stays small. For each word the senses are ordered by how often WordNet's own corpus tagged them (index.sense), then
// noun, verb, adjective, adverb, then WordNet's own sense number; the three first are kept, with the total.
// Deterministic: the same input is always the same output. It reads the downloaded database; the page never fetches anything.
//   node scripts/make-wordnet.mjs <dict-folder> [<tarball>]     e.g. node scripts/make-wordnet.mjs ../_wn/ex/dict ../_wn/raw/WNdb-3.0.tar.gz
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tokens, lemmas, SENSES } from '../kernel.mjs';

export const POS = { 1: 'n', 2: 'v', 3: 'a', 4: 'r', 5: 'a' };
const FILES = { n: 'data.noun', v: 'data.verb', a: 'data.adj', r: 'data.adv' };
const ORDER = { n: 0, v: 1, a: 2, r: 3 };

// gloss(rest) → the definition: what follows "|", without its usage examples ('; "..."')
export const gloss = (rest) => {
  const d = String(rest).trim(), at = d.search(/;\s*"/);
  return (at < 0 ? d : d.slice(0, at)).trim();
};
// the license header at the top of every WordNet data file, without its line numbers
export function licence(dataNoun) {
  return dataNoun.split('\n').slice(0, 29).map((l) => l.replace(/^\s{0,2}\d+\s?/, '').replace(/\s+$/, '')).join('\n').trim() + '\n';
}
export function build(dictDir, vocab, tarball) {
  const cand = new Set();
  for (const w of vocab) for (const l of lemmas(w)) if (/^[a-z]+$/.test(l)) cand.add(l);
  const by = new Map();   // lemma -> [{ pos, off, cnt, num }]
  for (const line of readFileSync(`${dictDir}/index.sense`, 'latin1').split('\n')) {
    const p = line.split(' ');
    if (p.length < 4) continue;
    const [key, off, num, cnt] = p, lemma = key.split('%')[0], pos = POS[key.split('%')[1].split(':')[0]];
    if (!cand.has(lemma) || !pos) continue;
    if (!by.has(lemma)) by.set(lemma, []);
    by.get(lemma).push({ pos, off, cnt: Number(cnt), num: Number(num) });
  }
  const need = { n: new Set(), v: new Set(), a: new Set(), r: new Set() };
  const ranked = new Map();
  for (const [lemma, s] of by) {
    s.sort((x, y) => y.cnt - x.cnt || ORDER[x.pos] - ORDER[y.pos] || x.num - y.num);
    ranked.set(lemma, s);
    for (const x of s.slice(0, SENSES)) need[x.pos].add(x.off);
  }
  const text = {};
  for (const pos of Object.keys(FILES)) {
    text[pos] = new Map();
    for (const line of readFileSync(`${dictDir}/${FILES[pos]}`, 'latin1').split('\n')) {
      const off = line.slice(0, 8);
      if (need[pos].has(off) && line[8] === ' ') text[pos].set(off, gloss(line.slice(line.indexOf('|') + 1)));
    }
  }
  const words = {};
  for (const lemma of [...ranked.keys()].sort()) {
    const s = ranked.get(lemma), top = s.slice(0, SENSES).map((x) => [x.pos, text[x.pos].get(x.off)]).filter((x) => x[1]);
    if (top.length) words[lemma] = { n: s.length, s: top };
  }
  return { words, sha: tarball && existsSync(tarball) ? createHash('sha256').update(readFileSync(tarball)).digest('hex') : null };
}
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('/make-wordnet.mjs')) {
  const dir = process.argv[2], tar = process.argv[3];
  if (!dir || !existsSync(`${dir}/index.sense`)) { console.error('usage: node scripts/make-wordnet.mjs <WordNet dict folder> [<WNdb-3.0.tar.gz>]'); process.exit(1); }
  const vocab = new Set(tokens(readFileSync('data/dict.txt', 'utf8')).map((t) => t.word));
  const r = build(dir, vocab, tar), lic = licence(readFileSync(`${dir}/data.noun`, 'latin1'));
  writeFileSync('WORDNET-LICENSE.txt', 'WordNet 3.0 licence, as it heads every file of the WordNet database (https://wordnet.princeton.edu/license-and-commercial-use).\n' + 'The meanings on this page are taken from that database, in part and unchanged but for the removal of usage examples.\n\n' + lic);
  writeFileSync('data/wordnet.json', JSON.stringify({ v: 'kar-light-context-wordnet/1', source: 'Princeton WordNet 3.0, WNdb-3.0.tar.gz from https://wordnetcode.princeton.edu/3.0/', tarballSha256: r.sha, notice: 'WordNet 3.0 Copyright 2006 by Princeton University. All rights reserved. Used under the WordNet licence (see WORDNET-LICENSE.txt).', words: r.words }) + '\n');
  console.log(`data/wordnet.json: ${Object.keys(r.words).length} lemmas for ${vocab.size} dictionary words`);
}
