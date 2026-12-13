// kernel.mjs — Light in Context. Pure and total: nothing here reads a file, the clock or the network, and nothing throws.
//
// LIGHT's dictionary is the shared text LIGHT reads before it encodes anything: 4,000-odd lines the estate's public
// repositories say again and again. This kernel reads that text as a vocabulary. For every word of four letters or more
// it keeps how many dictionary lines carry the word (df) and the one line it is best remembered by (its echo). Then, given
// any passage, it finds each word the dictionary holds and returns it with that echo, so a word LIGHT already knows
// reappears, annotated, where it is read. A word in more than MAX_DF lines is boilerplate, not a meaning, and is left alone.
//
//   tokens(text)                 → [{ word, start, end }]   the words of a text (letters, lower-cased, 4 to 40 long)
//   build(dictText, wordnet?)    → { ok, lines, words, wn } | { ok:false, why }   wordnet: { words: { lemma: { n, s: [[pos, gloss], ...] } } }, the meanings, when there are any
//   lemmas(word)                 → the word and the base forms WordNet's detachment rules give it, deterministically (no exceptions list, no model)
//   senses(wn, word)             → { lemma, total, list: [{ pos, gloss }] } | null   the first lemma WordNet holds; the SENSES most common senses
//   annotate(index, passage, maxDf?) → { ok, notes, margin, stats } | { ok:false, why }   each margin entry: its meanings (or null), the best line, and up to two more
//   segments(passage, notes)     → [{ text, word?, first? }]   the passage cut into plain and marked runs
//   toHtml(segments)             → the runs as escaped HTML, each marked word in <mark>
//   escapeHtml(s)                → s with & < > " ' made safe
export const MIN_LEN = 4;
export const MAX_LEN = 40;
export const MAX_DF = 40;
export const CONTEXTS = 3;
export const SENSES = 3;
export const ECHO = 72;
export const MAX_TEXT = 200000;
export const MAX_DICT = 5000000;

const isStr = (x) => typeof x === 'string';
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
// WordNet's detachment rules (its morphy), all parts of speech at once: [ending, what replaces it]
const RULES = [['s', ''], ['ses', 's'], ['xes', 'x'], ['zes', 'z'], ['ches', 'ch'], ['shes', 'sh'], ['men', 'man'], ['ies', 'y'], ['es', 'e'], ['es', ''], ['ed', 'e'], ['ed', ''], ['ing', 'e'], ['ing', ''], ['er', ''], ['est', ''], ['er', 'e'], ['est', 'e'], ['ier', 'y'], ['iest', 'y']];

export function tokens(text) {
  if (!isStr(text)) return [];
  const out = [];
  for (const m of text.matchAll(/\p{L}+/gu)) {
    const word = m[0].toLowerCase();
    if (word.length >= MIN_LEN && word.length <= MAX_LEN) out.push({ word, start: m.index, end: m.index + m[0].length });
  }
  return out;
}

export function lemmas(word) {
  if (!isStr(word)) return [];
  const w = word.toLowerCase(), out = [w];
  for (const [suffix, by] of RULES) {
    if (!w.endsWith(suffix)) continue;
    const base = w.slice(0, w.length - suffix.length) + by;
    if (base.length < 3) continue;
    out.push(base);
    if (['ed', 'ing', 'er', 'est'].includes(suffix) && by === '' && /([^aeiou])\1$/.test(base)) out.push(base.slice(0, -1));   // stopped, running, bigger: the doubled letter goes
  }
  return [...new Set(out)];
}

export function senses(wn, word) {
  if (!isObj(wn) || !isObj(wn.words)) return null;
  for (const lemma of lemmas(word)) {
    if (!Object.prototype.hasOwnProperty.call(wn.words, lemma)) continue;
    const e = wn.words[lemma];
    const list = isObj(e) && Array.isArray(e.s) ? e.s.filter((x) => Array.isArray(x) && isStr(x[0]) && isStr(x[1]) && x[1] !== '').slice(0, SENSES).map((x) => ({ pos: x[0], gloss: x[1] })) : [];
    if (list.length > 0) return { lemma, total: Math.max(list.length, Number.isInteger(e.n) ? e.n : 0), list };
  }
  return null;
}

export function build(dict, wordnet) {
  if (!isStr(dict)) return { ok: false, why: 'the dictionary must be text' };
  if (dict.length > MAX_DICT) return { ok: false, why: 'the dictionary is too large' };
  const words = new Map();
  let lines = 0;
  dict.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (line === '') return;
    lines++;
    const toks = tokens(line), distinct = new Set(toks.map((t) => t.word));
    // a line that holds two or more different words says more about a word than a bare word does; then the shorter line wins
    const rank = (distinct.size >= 2 ? 0 : 1) * 1e7 + line.length;
    for (const w of distinct) {
      const e = words.get(w) || { df: 0, top: [] };
      e.df++;
      // the CONTEXTS best lines for the word, best first (a stable sort: of equal rank the earlier line stays first); a line's text counts once
      if (!e.top.some((t) => t.line === line)) e.top = [...e.top, { line, at: i + 1, rank }].sort((a, b) => a.rank - b.rank).slice(0, CONTEXTS);
      words.set(w, e);
    }
  });
  return { ok: true, lines, words, wn: isObj(wordnet) && isObj(wordnet.words) ? wordnet : null };
}

const valid = (ix) => ix !== null && typeof ix === 'object' && ix.ok === true && ix.words instanceof Map;

// the echo: a window of ECHO characters that holds the word (the whole line when it is that short)
function echo(line, word) {
  const at = Math.max(line.toLowerCase().indexOf(word), 0), from = Math.max(0, Math.min(at - 24, line.length - ECHO));
  return (from > 0 ? '…' : '') + line.slice(from, from + ECHO) + (from + ECHO < line.length ? '…' : '');
}

export function annotate(index, passage, maxDf) {
  if (!valid(index)) return { ok: false, why: 'there is no dictionary' };
  if (!isStr(passage)) return { ok: false, why: 'the passage must be text' };
  if (passage.length > MAX_TEXT) return { ok: false, why: 'the passage is too long' };
  const cap = Number.isInteger(maxDf) && maxDf >= 1 ? maxDf : MAX_DF;
  const toks = tokens(passage), notes = [], margin = new Map();
  let common = 0, unknown = 0;
  for (const t of toks) {
    const e = index.words.get(t.word);
    if (e === undefined) { unknown++; continue; }
    if (e.df > cap) { common++; continue; }
    const m = margin.get(t.word), first = m === undefined;
    const best = e.top[0];
    notes.push({ word: t.word, start: t.start, end: t.end, df: e.df, at: best.at, echo: echo(best.line, t.word), first });
    if (first) margin.set(t.word, { word: t.word, df: e.df, at: best.at, echo: echo(best.line, t.word), more: e.top.slice(1).map((x) => ({ at: x.at, echo: echo(x.line, t.word) })), means: senses(index.wn, t.word), count: 1 });
    else m.count++;
  }
  const marked = notes.length;
  return {
    ok: true, notes, margin: [...margin.values()],
    stats: { tokens: toks.length, marked, distinct: margin.size, meant: [...margin.values()].filter((m) => m.means !== null).length, common, unknown, pct: toks.length === 0 ? 0 : Math.round((100 * marked) / toks.length) },
  };
}

export function segments(passage, notes) {
  if (!isStr(passage)) return [];
  const ok = Array.isArray(notes) && notes.every((n, i) => n !== null && typeof n === 'object' && Number.isInteger(n.start) && Number.isInteger(n.end)
    && n.start >= (i === 0 ? 0 : notes[i - 1].end) && n.end > n.start && n.end <= passage.length);
  if (!ok) return passage === '' ? [] : [{ text: passage }];
  const out = [];
  let pos = 0;
  for (const n of notes) {
    if (n.start > pos) out.push({ text: passage.slice(pos, n.start) });
    out.push({ text: passage.slice(n.start, n.end), word: n.word, first: n.first === true });
    pos = n.end;
  }
  if (pos < passage.length) out.push({ text: passage.slice(pos) });
  return out;
}

export function escapeHtml(s) {
  let str = '';
  try { str = String(s ?? ''); } catch { return ''; }
  return str.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function toHtml(segs) {
  if (!Array.isArray(segs)) return '';
  return segs.map((s) => (s === null || typeof s !== 'object' ? '' : s.word === undefined
    ? escapeHtml(s.text)
    : `<mark class="${s.first ? 'hit first' : 'hit'}" data-w="${escapeHtml(s.word)}">${escapeHtml(s.text)}</mark>`)).join('');
}

export default { MIN_LEN, MAX_LEN, MAX_DF, CONTEXTS, SENSES, ECHO, MAX_TEXT, MAX_DICT, tokens, lemmas, senses, build, annotate, segments, toHtml, escapeHtml };
