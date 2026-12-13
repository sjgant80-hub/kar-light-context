import { test } from 'node:test';
import assert from 'node:assert/strict';
import K, * as N from './kernel.mjs';

const DICT = [
  'pension ceiling',            // 1
  '',                           // 2 (blank: skipped, but counts as a line number)
  '  alarm   ',                 // 3 (bare word)
  'alarm indication visible at all layers', // 4
  'alarm',                      // 5
  'the pension',                // 6
  'x'.repeat(5) + ' tail',      // 7
].join('\n');
const ix = N.build(DICT);

test('constants are pinned', () => {
  assert.deepEqual([N.MIN_LEN, N.MAX_LEN, N.MAX_DF, N.CONTEXTS, N.SENSES, N.ECHO, N.MAX_TEXT, N.MAX_DICT], [4, 40, 40, 3, 3, 72, 200000, 5000000]);
  assert.deepEqual(Object.keys(K), ['MIN_LEN', 'MAX_LEN', 'MAX_DF', 'CONTEXTS', 'SENSES', 'ECHO', 'MAX_TEXT', 'MAX_DICT', 'tokens', 'lemmas', 'senses', 'build', 'annotate', 'segments', 'toHtml', 'escapeHtml']);
});

test('tokens: letters only, lower-cased, 4 to 40 long, with exact offsets', () => {
  assert.deepEqual(N.tokens('Cat, ALARMS; a pension-ceiling.'), [
    { word: 'alarms', start: 5, end: 11 }, { word: 'pension', start: 15, end: 22 }, { word: 'ceiling', start: 23, end: 30 }]);
  assert.deepEqual(N.tokens('abc abcd'), [{ word: 'abcd', start: 4, end: 8 }]);
  assert.equal(N.tokens('a'.repeat(40)).length, 1);
  assert.equal(N.tokens('a'.repeat(41)).length, 0);
  assert.deepEqual(N.tokens('naïve über'), [{ word: 'naïve', start: 0, end: 5 }, { word: 'über', start: 6, end: 10 }]);
  assert.deepEqual(N.tokens('abc1defg'), [{ word: 'defg', start: 4, end: 8 }]);
  for (const bad of [null, undefined, 5, {}, [], () => 1]) assert.deepEqual(N.tokens(bad), []);
});

test('build: counts lines, document frequency, and picks the echo line', () => {
  assert.equal(ix.ok, true); assert.equal(ix.lines, 6);
  assert.deepEqual([...ix.words.keys()].sort(), ['alarm', 'all', 'ceiling', 'indication', 'layers', 'pension', 'visible', 'xxxxx', 'tail'].filter((w) => w.length >= 4).sort());
  const p = ix.words.get('pension'); assert.equal(p.df, 2);
  assert.deepEqual(p.top, [{ line: 'pension ceiling', at: 1, rank: 15 }, { line: 'the pension', at: 6, rank: 1e7 + 11 }]);   // 'the' is under four letters: a bare word
  const a = ix.words.get('alarm'); assert.equal(a.df, 3);
  assert.deepEqual(a.top.map((t) => [t.at, t.line]), [[4, 'alarm indication visible at all layers'], [3, 'alarm'], [5, 'alarm']].slice(0, 0).concat([[4, 'alarm indication visible at all layers'], [3, 'alarm']]));   // a line with two words beats a bare word, though longer; 'alarm' twice is one line
  assert.equal(ix.words.get('tail').top[0].line, 'xxxxx tail');
});

test('build: the shorter of two rich lines wins, and the earlier of equal ones', () => {
  const t = N.build('zebra stripes here\nzebra stripe\nzebra stripe\nzebra stripe and more');
  const e = t.words.get('zebra'); assert.equal(e.df, 4); assert.deepEqual(e.top.map((x) => [x.at, x.line]), [[2, 'zebra stripe'], [1, 'zebra stripes here'], [4, 'zebra stripe and more']]);
  assert.equal(N.build('  \r\nonly\r\nonly words\r\n').lines, 2);
  assert.equal(N.build('only\r\nonly words').words.get('only').top[0].line, 'only words');
  assert.equal(N.build('').lines, 0); assert.equal(N.build('').words.size, 0);
  assert.equal(N.build('abc').words.size, 0);
  assert.equal(N.build('word\nword\nword').words.get('word').df, 3);
  assert.equal(N.build('word word word').words.get('word').df, 1, 'df counts lines, not repeats');
  assert.equal(N.build('word word word').words.get('word').top[0].rank, 1e7 + 14, 'a repeated word is one word, so the line is bare');
  assert.equal(N.build('word other').words.get('word').top[0].rank, 10, 'two different words make a rich line');
  assert.deepEqual(N.build('word\nword\nword').words.get('word').top.map((t) => t.at), [1], 'the same text is one context');
  assert.deepEqual(N.build('word alpha\nword beta gamma\nword delta epsilon zeta\nword omega sigma').words.get('word').top.map((t) => t.at), [1, 2, 4], 'only the best three, best first');
  assert.equal(N.build('word alpha\nword beta gamma\nword delta epsilon zeta\nword omega sigma').words.get('word').df, 4, 'df still counts every line');
  assert.deepEqual(N.build('word aaaaa bbbbb ccccc\nword dddd eeee\nword ffff gggg').words.get('word').top.map((t) => t.at), [2, 3, 1], 'a later, better line comes in ahead; equal ranks keep their order');
  assert.deepEqual(N.build('word aaaaa\nword bbbbb\nword ccccc\nword ddddd').words.get('word').top.map((t) => t.at), [1, 2, 3], 'a fourth line of equal rank does not displace the earlier three');
});

test('build: refuses what is not a dictionary', () => {
  for (const bad of [null, undefined, 1, {}, [], true]) assert.deepEqual(N.build(bad), { ok: false, why: 'the dictionary must be text' });
  assert.deepEqual(N.build('x'.repeat(N.MAX_DICT + 1)), { ok: false, why: 'the dictionary is too large' });
  assert.equal(N.build('x'.repeat(N.MAX_DICT)).ok, true);
});

test('annotate: marks known words with their echo, once in the margin', () => {
  const r = N.annotate(ix, 'The Pension and the alarm. PENSION again');
  assert.equal(r.ok, true);
  assert.deepEqual(r.notes.map((n) => [n.word, n.start, n.end, n.df, n.at, n.echo, n.first]), [
    ['pension', 4, 11, 2, 1, 'pension ceiling', true],
    ['alarm', 20, 25, 3, 4, 'alarm indication visible at all layers', true],
    ['pension', 27, 34, 2, 1, 'pension ceiling', false]]);
  assert.deepEqual(r.margin, [
    { word: 'pension', df: 2, at: 1, echo: 'pension ceiling', more: [{ at: 6, echo: 'the pension' }], means: null, count: 2 },
    { word: 'alarm', df: 3, at: 4, echo: 'alarm indication visible at all layers', more: [{ at: 3, echo: 'alarm' }], means: null, count: 1 }]);
  assert.deepEqual(r.stats, { tokens: 4, marked: 3, distinct: 2, meant: 0, common: 0, unknown: 1, pct: 75 });
});

test('annotate: the common-word cap, and what counts as known', () => {
  assert.equal(N.annotate(ix, 'alarm', 2).stats.common, 1);           // df 3 > cap 2
  assert.equal(N.annotate(ix, 'alarm', 2).notes.length, 0);
  assert.equal(N.annotate(ix, 'alarm', 3).notes.length, 1);           // df 3 = cap 3 is kept
  assert.equal(N.annotate(ix, 'alarm', 3).stats.common, 0);
  for (const bad of [0, -1, 1.5, NaN, '3', null, undefined, Infinity]) assert.equal(N.annotate(ix, 'alarm', bad).notes.length, 1, String(bad));
  assert.equal(N.annotate(ix, 'alarm', 1).stats.common, 1);
  const big = N.build(Array.from({ length: 41 }, () => 'common word').join('\n') + '\n' + Array.from({ length: 40 }, () => 'border word').join('\n'));
  const r = N.annotate(big, 'common border');
  assert.deepEqual(r.notes.map((n) => n.word), ['border']); assert.equal(r.stats.common, 1);   // df 41 left alone, df 40 kept
});

test('annotate: empty and unmatched passages, and the percentage rounds', () => {
  assert.deepEqual(N.annotate(ix, '').stats, { tokens: 0, marked: 0, distinct: 0, meant: 0, common: 0, unknown: 0, pct: 0 });
  assert.deepEqual(N.annotate(ix, 'nothing known here').stats, { tokens: 3, marked: 0, distinct: 0, meant: 0, common: 0, unknown: 3, pct: 0 });
  assert.equal(N.annotate(ix, 'pension nope nope').stats.pct, 33);
  assert.equal(N.annotate(ix, 'pension pension nope').stats.pct, 67);
  assert.equal(N.annotate(ix, 'pension').stats.pct, 100);
});

test('annotate: the echo is a window when the line is long', () => {
  const long = 'a'.repeat(50) + ' needle ' + 'b'.repeat(60);
  const lx = N.build(long);
  const e = N.annotate(lx, 'needle').notes[0].echo;
  assert.equal(e.length, N.ECHO + 2); assert.ok(e.startsWith('…') && e.endsWith('…') && e.includes('needle'));
  assert.equal(e, '…' + long.slice(long.indexOf('needle') - 24, long.indexOf('needle') - 24 + 72) + '…');
  const head = N.build('needle ' + 'b'.repeat(100));
  assert.equal(N.annotate(head, 'needle').notes[0].echo, 'needle ' + 'b'.repeat(65) + '…');
  const tail = N.build('b'.repeat(100) + ' needle');
  assert.equal(N.annotate(tail, 'needle').notes[0].echo, '…' + ('b'.repeat(100) + ' needle').slice(-72));
  const exact = 'needle ' + 'c'.repeat(65);                              // exactly 72 long: whole
  assert.equal(exact.length, 72); assert.equal(N.annotate(N.build(exact), 'needle').notes[0].echo, exact);
  const over = exact + 'c';                                              // 73: windowed
  assert.equal(N.annotate(N.build(over), 'needle').notes[0].echo, over.slice(0, 72) + '…');
  const upper = N.build('Pad ' + 'x'.repeat(80) + ' NEEDLE ' + 'y'.repeat(10));
  assert.ok(N.annotate(upper, 'needle').notes[0].echo.includes('NEEDLE'));
});

test('annotate: a margin entry carries up to two more contexts, each windowed like the first', () => {
  const long = ('needle ' + 'abcde '.repeat(20)).trim();
  const d = N.build('needle alpha\n' + long + '\nneedle bbbbb ccccc ddddd');
  const m = N.annotate(d, 'needle').margin[0];
  assert.deepEqual(m.more, [{ at: 3, echo: 'needle bbbbb ccccc ddddd' }, { at: 2, echo: long.slice(0, 72) + '…' }]);
  assert.equal(m.echo, 'needle alpha'); assert.equal(m.df, 3);
  assert.deepEqual(N.annotate(N.build('needle only here'), 'needle').margin[0].more, []);
  assert.equal(N.annotate(d, 'needle needle').margin[0].count, 2);
});

const WN = { words: {
  alarm: { n: 6, s: [['n', 'fear resulting from the awareness of danger'], ['n', 'a device that signals'], ['v', 'fill with apprehension'], ['v', 'a fourth sense']] },
  pension: { n: 2, s: [['n', 'a regular payment'], ['v', 'grant a pension to']] },
  log: { n: 9, s: [['n', 'a written record']] },
  stop: { n: 1, s: [['v', 'cease']] },
  bad1: { n: 1, s: [['n', '']] }, bad2: { n: 1, s: 'x' }, bad3: 5, bad4: { n: 1, s: [[1, 'x'], null, ['n']] },
  odd: { n: 'many', s: [['a', 'strange']] }, few: { n: 1, s: [['n', 'one'], ['n', 'two']] },
} };

test('lemmas: the word first, then the base forms the detachment rules give, once each', () => {
  assert.deepEqual(N.lemmas('Alarms'), ['alarms', 'alarm']);
  assert.deepEqual(N.lemmas('buses'), ['buses', 'buse', 'bus']);
  assert.deepEqual(N.lemmas('churches'), ['churches', 'churche', 'church']);
  assert.deepEqual(N.lemmas('boxes'), ['boxes', 'boxe', 'box']);
  assert.deepEqual(N.lemmas('quizzes'), ['quizzes', 'quizze', 'quizz']);
  assert.deepEqual(N.lemmas('dishes'), ['dishes', 'dishe', 'dish']);
  assert.deepEqual(N.lemmas('women'), ['women', 'woman']);
  assert.deepEqual(N.lemmas('cities'), ['cities', 'citie', 'city', 'citi']);
  assert.deepEqual(N.lemmas('stopped'), ['stopped', 'stoppe', 'stopp', 'stop']);
  assert.deepEqual(N.lemmas('running'), ['running', 'runne', 'runn', 'run']);
  assert.deepEqual(N.lemmas('making'), ['making', 'make', 'mak']);
  assert.deepEqual(N.lemmas('bigger'), ['bigger', 'bigg', 'big', 'bigge']);
  assert.deepEqual(N.lemmas('biggest'), ['biggest', 'bigg', 'big', 'bigge']);
  assert.deepEqual(N.lemmas('happiest'), ['happiest', 'happi', 'happie', 'happy']);
  assert.deepEqual(N.lemmas('happier'), ['happier', 'happi', 'happie', 'happy']);
  assert.deepEqual(N.lemmas('mice'), ['mice']);
  assert.deepEqual(N.lemmas('as'), ['as']); assert.deepEqual(N.lemmas('bus'), ['bus']); assert.deepEqual(N.lemmas('ass'), ['ass']);
  assert.deepEqual(N.lemmas('abs'), ['abs']);       // a base shorter than three letters is not a word
  assert.deepEqual(N.lemmas('gas'), ['gas']); assert.deepEqual(N.lemmas('buss'), ['buss', 'bus']);
  assert.deepEqual(N.lemmas('seed'), ['seed', 'see']);
  assert.deepEqual(N.lemmas('ring'), ['ring']);
  for (const bad of [null, undefined, 5, {}, []]) assert.deepEqual(N.lemmas(bad), []);
});

test('senses: the first lemma WordNet holds, its most common senses, and the total', () => {
  assert.deepEqual(N.senses(WN, 'alarm'), { lemma: 'alarm', total: 6, list: [{ pos: 'n', gloss: 'fear resulting from the awareness of danger' }, { pos: 'n', gloss: 'a device that signals' }, { pos: 'v', gloss: 'fill with apprehension' }] });
  assert.equal(N.senses(WN, 'alarms').lemma, 'alarm');
  assert.deepEqual(N.senses(WN, 'logged'), { lemma: 'log', total: 9, list: [{ pos: 'n', gloss: 'a written record' }] });
  assert.equal(N.senses(WN, 'stopped').lemma, 'stop');
  assert.equal(N.senses(WN, 'unknown'), null); assert.equal(N.senses(WN, ''), null);
  assert.equal(N.senses(WN, 'constructor'), null); assert.equal(N.senses(WN, '__proto__'), null); assert.equal(N.senses(WN, 'hasownproperty'), null);
  for (const w of ['bad1', 'bad2', 'bad3', 'bad4']) assert.equal(N.senses(WN, w), null, w);
  assert.deepEqual(N.senses(WN, 'odd'), { lemma: 'odd', total: 1, list: [{ pos: 'a', gloss: 'strange' }] });
  assert.deepEqual(N.senses(WN, 'few'), { lemma: 'few', total: 2, list: [{ pos: 'n', gloss: 'one' }, { pos: 'n', gloss: 'two' }] });
  assert.equal(N.senses({ words: { zero: { n: 0, s: [['n', 'a'], ['n', 'b']] } } }, 'zero').total, 2, 'a total below the senses shown is the senses shown');
  assert.equal(N.senses({ words: { zero: { n: 2, s: [['n', 'a'], ['n', 'b']] } } }, 'zero').total, 2);
  assert.equal(N.senses({ words: { zero: { n: 1.5, s: [['n', 'a']] } } }, 'zero').total, 1);
  for (const bad of [null, undefined, 5, 'x', [], {}, { words: null }, { words: [] }, { words: 'x' }]) assert.equal(N.senses(bad, 'alarm'), null);
  for (const bad of [null, undefined, 5, {}, []]) assert.equal(N.senses(WN, bad), null);
});

test('build and annotate: meanings lead when WordNet holds the word, the concordance stays', () => {
  const d = N.build('alarm bell\nthe pension\nlogged event', WN);
  assert.equal(d.wn, WN);
  for (const bad of [undefined, null, 5, 'x', [], {}, { words: null }, { words: [] }]) assert.equal(N.build('alarm bell', bad).wn, null);
  const r = N.annotate(d, 'Alarms and pension, logged. Nothing known: event.');
  const by = Object.fromEntries(r.margin.map((m) => [m.word, m]));
  assert.equal(by.pension.means.lemma, 'pension'); assert.equal(by.logged.means.lemma, 'log'); assert.equal(by.logged.echo, 'logged event');
  assert.equal(by.event.means, null); assert.equal(by.event.echo, 'logged event');
  assert.equal(r.margin.find((m) => m.word === 'alarms'), undefined, 'alarms is not a dictionary word, only alarm is');
  assert.equal(r.stats.meant, 2); assert.equal(r.stats.distinct, 3);
  const none = N.annotate(N.build('alarm bell'), 'alarm bell');
  assert.equal(none.margin[0].means, null); assert.equal(none.stats.meant, 0);
  const again = N.annotate(d, 'pension pension pension');
  assert.equal(again.margin.length, 1); assert.equal(again.margin[0].means.total, 2);
});

test('annotate: refuses what it cannot read', () => {
  for (const bad of [null, undefined, {}, { ok: true }, { ok: true, words: {} }, { ok: false, words: new Map() }, [], 'x', 3]) assert.deepEqual(N.annotate(bad, 'pension'), { ok: false, why: 'there is no dictionary' });
  for (const bad of [null, undefined, 5, {}, [], ['pension']]) assert.deepEqual(N.annotate(ix, bad), { ok: false, why: 'the passage must be text' });
  assert.deepEqual(N.annotate(ix, 'x'.repeat(N.MAX_TEXT + 1)), { ok: false, why: 'the passage is too long' });
  assert.equal(N.annotate(ix, 'x'.repeat(N.MAX_TEXT)).ok, true);
});

test('annotate is deterministic and never touches the dictionary', () => {
  const before = JSON.stringify([...ix.words]);
  const a = N.annotate(ix, 'pension alarm pension'), b = N.annotate(ix, 'pension alarm pension');
  assert.deepEqual(a, b); assert.equal(JSON.stringify([...ix.words]), before);
  const p = N.annotate(ix, 'constructor __proto__ toString hasOwnProperty');
  assert.equal(p.ok, true); assert.equal(p.notes.length, 0);
});

test('segments: the passage cut into plain and marked runs, and joined back whole', () => {
  const text = 'The Pension and the alarm. PENSION again';
  const s = N.segments(text, N.annotate(ix, text).notes);
  assert.deepEqual(s, [{ text: 'The ' }, { text: 'Pension', word: 'pension', first: true }, { text: ' and the ' }, { text: 'alarm', word: 'alarm', first: true },
    { text: '. ' }, { text: 'PENSION', word: 'pension', first: false }, { text: ' again' }]);
  assert.equal(s.map((x) => x.text).join(''), text);
  assert.deepEqual(N.segments('abcd', [{ start: 0, end: 4, word: 'abcd', first: true }]), [{ text: 'abcd', word: 'abcd', first: true }]);
  assert.deepEqual(N.segments('abcd', [{ start: 0, end: 2, word: 'x' }, { start: 2, end: 4, word: 'y', first: 'yes' }]), [{ text: 'ab', word: 'x', first: false }, { text: 'cd', word: 'y', first: false }]);
  assert.deepEqual(N.segments('abcd', []), [{ text: 'abcd' }]);
  assert.deepEqual(N.segments('', []), []);
  assert.deepEqual(N.segments('', null), []);
  assert.deepEqual(N.segments('abcd', null), [{ text: 'abcd' }]);
});

test('segments: notes that do not fit the passage are ignored, never trusted', () => {
  const t = 'abcdef', whole = [{ text: t }];
  for (const bad of [[{ start: 3, end: 5 }, { start: 0, end: 2 }], [{ start: 0, end: 3 }, { start: 2, end: 5 }], [{ start: 2, end: 2 }], [{ start: 0, end: 7 }], [{ start: -1, end: 2 }],
    [{ start: 0.5, end: 2 }], [{ start: 0, end: 2.5 }], [null], [7], [{}], 'x', {}, [{ start: 0, end: 3 }, null], [{ start: '0', end: 3 }]]) {
    assert.deepEqual(N.segments(t, bad), whole, JSON.stringify(bad));
  }
  assert.deepEqual(N.segments(t, [{ start: 0, end: 6, word: 'w' }]).length, 1);          // end = length is allowed
  assert.deepEqual(N.segments(t, [{ start: 0, end: 3, word: 'a' }, { start: 3, end: 6, word: 'b' }]).length, 2);   // touching notes are allowed
  for (const bad of [null, undefined, 5, {}, []]) assert.deepEqual(N.segments(bad, []), []);
});

test('toHtml: marks the words and escapes everything else', () => {
  assert.equal(N.toHtml([{ text: 'a <b> & "c" \'d\' ' }, { text: 'Word', word: 'word', first: true }, { text: 'x', word: 'w"<', first: false }]),
    'a &lt;b&gt; &amp; &quot;c&quot; &#39;d&#39; <mark class="hit first" data-w="word">Word</mark><mark class="hit" data-w="w&quot;&lt;">x</mark>');
  assert.equal(N.toHtml([]), '');
  for (const bad of [null, undefined, 'x', 5, {}]) assert.equal(N.toHtml(bad), '');
  assert.equal(N.toHtml([null, 7, { text: 'ok' }, undefined]), 'ok');
  assert.equal(N.toHtml([{ text: '<script>' }]), '&lt;script&gt;');
  assert.equal(N.toHtml([{}]), '');
});

test('escapeHtml', () => {
  assert.equal(N.escapeHtml('<>&"\''), '&lt;&gt;&amp;&quot;&#39;');
  assert.equal(N.escapeHtml('plain'), 'plain'); assert.equal(N.escapeHtml(null), ''); assert.equal(N.escapeHtml(undefined), ''); assert.equal(N.escapeHtml(5), '5');
});

test('fuzz: no input throws, and the result is always shaped', () => {
  const junk = [null, undefined, 0, -1, NaN, 1e999, '', ' ', '\u0000', '\ud800', '😀😀', 'a'.repeat(1000), {}, [], [[]], { ok: true, words: new Map() }, () => 1, Symbol.iterator.description, true, new Map(), { toString() { throw new Error('x'); } }, { start: 1 }];
  const fns = [N.tokens, N.build, N.annotate, N.segments, N.toHtml, N.escapeHtml];
  for (const f of fns) for (const a of junk) for (const b of junk) for (const c of [undefined, 3, 'x']) assert.doesNotThrow(() => f(a, b, c), `${f.name}`);
  for (const a of junk) for (const b of junk) {
    const r = N.annotate(a, b); assert.equal(typeof r.ok, 'boolean');
    if (!r.ok) assert.equal(typeof r.why, 'string');
  }
  const m = (s) => { let x = 12345; return () => (x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; };
  const rnd = m(), alpha = 'ab cd.é\n<>"\' ';
  for (let i = 0; i < 300; i++) {
    const t = Array.from({ length: Math.floor(rnd() * 60) }, () => alpha[Math.floor(rnd() * alpha.length)]).join('');
    const d = N.build(t), r = N.annotate(d, t);
    assert.equal(d.ok, true); assert.equal(r.ok, true);
    assert.equal(N.segments(t, r.notes).map((s) => s.text).join(''), t, 'the runs rebuild the passage');
    assert.ok(!/<(?!mark|\/mark)/.test(N.toHtml(N.segments(t, r.notes))), 'no raw tag survives');
  }
});
