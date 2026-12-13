// app.js — the page. The kernels above it are this build's gated code, inlined byte for byte; the house kit draws.
// Every number in the receipts is worked out here from data/run.json by src/claims.mjs. With no run, it says "sealing now".
// The margin is worked out by KERNEL (kernel.mjs) over DICT_TEXT, the dictionary text embedded in this page. Nothing is sent anywhere.
const $ = (id) => document.getElementById(id);
const esc = (s) => KERNEL.escapeHtml(s);
const getJSON = async (p) => { try { const r = await fetch(p); return r.ok ? await r.json() : null; } catch { return null; } };
const SEALING = '<span class="tag gd">sealing now</span>';
const S = { run: null, verdicts: [], crystal: null, index: null, last: null };

const SAMPLES = {
  note: 'Every alarm in the plant is logged with its tag, its severity and the operator who acknowledged it. The pension report shows each customer ledger entry, the invoice total and the remaining balance. Please check the license, the manifest and the registry before you deploy the build to the sovereign node. Every alarm must be actionable.',
  gettysburg: 'Four score and seven years ago our fathers brought forth on this continent, a new nation, conceived in Liberty, and dedicated to the proposition that all men are created equal. Now we are engaged in a great civil war, testing whether that nation, or any nation so conceived and so dedicated, can long endure.',
  licence: 'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software.',
};

function render() {
  S.verdicts = CLAIMS.verdicts(S.run);
  const rc = CLAIMS.receipts(S.run);
  $('receipts').innerHTML = rc.length ? rc.map((r) => `<div class="stat reveal"><div class="n"><span class="was">${esc(r.was)}</span><span class="arrow">→</span><span class="now">${esc(r.now)}</span></div><div class="lab">${esc(r.label)}</div><a class="src" href="data/run.json">receipt: the recorded run ↗</a></div>`).join('') : `<div class="stat reveal"><div class="n"><span class="wait">—</span></div><div class="lab">The first sealed run. ${SEALING}</div></div>`;
  $('claimStack').innerHTML = S.verdicts.map((v) => `<div class="srow ${v.pass === false ? 'red' : v.pass === null ? 'gold' : ''}"><div class="d">${v.id}</div><div class="nm"><b>${esc(v.name)}</b><span>${esc(v.result)}</span>${v.pass === true ? '<span class="tag cy">pass</span>' : v.pass === false ? '<span class="tag rd">fail · kept</span>' : SEALING}</div></div>`).join('');
  const n = (p) => S.verdicts.filter((v) => v.pass === p).length;
  $('facet').innerHTML = S.run ? `${n(true)} claims passed · ${n(false)} failed and kept · point at a face` : 'Sealing now · the gold faces are its claims';
  if (S.crystal) S.crystal.setFaces(Array.from({ length: 32 }, (_, i) => (S.verdicts[i] ? (S.verdicts[i].pass === true ? 1 : S.verdicts[i].pass === false ? 3 : 2) : 0)));
}
function rejudge() {
  const again = CLAIMS.verdicts(S.run);
  $('rejudgeOut').innerHTML = S.run ? `<span class="pass">Judged again here.</span> ${again.map((v) => `${v.id} ${v.pass === true ? 'pass' : v.pass === false ? 'FAIL' : 'pending'}`).join(', ')}` : 'There is no recorded run yet: every claim is pending.';
}

// the tool: the passage in the box, read by the kernel, written back as marks and a margin
function maxDf() { const v = Number($('maxdf').value); return Number.isInteger(v) && v >= 1 ? v : undefined; }
const POS = { n: 'noun', v: 'verb', a: 'adj.', r: 'adv.' };
// the meanings lead: WordNet's own senses for the word (or its base form), most common first, with how many it has
function means(m) {
  if (!m.means) return '<div class="mean none">No WordNet meaning for this word; its dictionary lines are below.</div>';
  const w = m.means, via = w.lemma !== m.word ? ` (as “${esc(w.lemma)}”)` : '';
  return `<div class="mean"><span class="src">WordNet${via}${w.total > w.list.length ? ` · ${w.list.length} of ${w.total} senses` : ''}</span>${w.list.map((s) => `<div class="sense"><i>${esc(POS[s.pos] || s.pos)}</i> ${esc(s.gloss)}</div>`).join('')}</div>`;
}
function annotateNow() {
  const text = $('text').value, r = KERNEL.annotate(S.index, text, maxDf());
  S.last = r;
  if (!r.ok) { $('stats').textContent = r.why; $('passage').innerHTML = ''; $('margin').innerHTML = ''; return r; }
  const st = r.stats;
  $('stats').textContent = st.tokens === 0 ? 'No words of four letters or more yet.' : `${st.marked} of ${st.tokens} words marked (${st.pct}%) · ${st.distinct} distinct in the margin, ${st.meant} with a WordNet meaning · ${st.common} too common to mark · ${st.unknown} not in the dictionary`;
  $('passage').innerHTML = KERNEL.toHtml(KERNEL.segments(text, r.notes));
  $('margin').innerHTML = r.margin.length
    ? r.margin.map((m) => `<div class="mrow" data-w="${esc(m.word)}" tabindex="0" role="button" aria-label="Show ${esc(m.word)} in the passage"><b>${esc(m.word)}</b><span class="df">${m.count > 1 ? `${m.count}× here · ` : ''}in ${m.df} dictionary ${m.df === 1 ? 'line' : 'lines'}</span>${means(m)}<div class="echo">${esc(m.echo)} <span class="at">· line ${m.at}</span></div>${m.more.map((x) => `<div class="echo more">also: ${esc(x.echo)} <span class="at">· line ${x.at}</span></div>`).join('')}</div>`).join('')
    : `<p class="empty">${st.tokens === 0 ? 'The margin fills as you type.' : 'None of these words is in the dictionary. Try the technical sample.'}</p>`;
  return r;
}
function lightUp(word) {
  document.querySelectorAll('mark.hit.on, .mrow.on').forEach((e) => e.classList.remove('on'));
  document.querySelectorAll(`[data-w="${word}"]`).forEach((e) => e.classList.add('on'));
}
function pick(e) {
  const t = e.target && e.target.closest ? e.target.closest('[data-w]') : null;
  if (t) lightUp(t.dataset.w);
}
function loadSample() { $('text').value = SAMPLES[$('sample').value] || ''; annotateNow(); }
function clearAll() { $('text').value = ''; annotateNow(); $('text').focus(); }
async function copyMargin() {
  const rows = (S.last && S.last.ok ? S.last.margin : []).map((m) => [m.word, m.means ? m.means.list.map((s) => `(${s.pos}) ${s.gloss}`).join(' | ') : '', m.df, m.at, m.echo, ...m.more.map((x) => x.echo)].join('\t')).join('\n');
  if (rows === '') { $('stats').textContent = 'The margin is empty: nothing to copy.'; return; }
  try { await navigator.clipboard.writeText('word\tWordNet meanings\tlines\tline no.\techo\n' + rows); $('stats').textContent = `Copied ${S.last.margin.length} margin entries (tab-separated).`; }
  catch { $('stats').textContent = 'This browser would not let the page copy. Select the margin and copy it by hand.'; }
}

// how it works: the kernel is run on a fixed sentence and each step is written down
function trace() {
  const sentence = 'Every alarm is logged by the operator, with a timestamp.', toks = KERNEL.tokens(sentence), r = KERNEL.annotate(S.index, sentence);
  const hit = new Map(r.margin.map((m) => [m.word, m]));
  $('trace').innerHTML = `<table><tr><th>Step</th><th>What the kernel did with “${esc(sentence)}”</th></tr>
<tr><td>1 Index</td><td>${S.index.lines} dictionary lines → ${S.index.words.size} distinct words of four letters or more.</td></tr>
<tr><td>2 Cut</td><td>${toks.map((t) => `<code>${esc(t.word)}</code> @${t.start}–${t.end}`).join(', ')}</td></tr>
<tr><td>3 Look up</td><td>${toks.map((t) => `<code>${esc(t.word)}</code> ${S.index.words.has(t.word) ? `held in ${S.index.words.get(t.word).df} lines` : 'not held'}`).join('; ')}</td></tr>
<tr><td>4 Filter</td><td>${r.stats.common} too common (over ${KERNEL.MAX_DF} lines) · ${r.stats.unknown} not in the dictionary · ${r.stats.marked} kept.</td></tr>
<tr><td>5 Echo</td><td>${[...hit.values()].map((m) => `<code>${esc(m.word)}</code> → ${esc(m.echo)}`).join('<br>') || 'nothing marked'}</td></tr></table>`;
}

const ready = (async () => {
  S.index = KERNEL.build(DICT_TEXT, WORDNET);
  const embedded = typeof RUN_EMBED === 'undefined' ? null : RUN_EMBED;   // used only when the page cannot fetch its own files (opened from disk)
  const published = (await getJSON('data/published.json')) || (embedded && embedded.published);
  S.run = published && published.run ? (await getJSON('data/run.json')) || (embedded && embedded.run) || null : null;   // asked for only when it is on file
  render();
  $('rejudge').addEventListener('click', rejudge);
  $('loadSample').addEventListener('click', loadSample);
  $('clear').addEventListener('click', clearAll);
  $('copy').addEventListener('click', copyMargin);
  $('text').addEventListener('input', annotateNow);
  $('maxdf').addEventListener('input', annotateNow);
  $('passage').addEventListener('click', pick);
  $('margin').addEventListener('click', pick);
  $('margin').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(e); } });
  $('text').value = SAMPLES.note;
  annotateNow(); trace();
  S.crystal = CRYSTAL.mount($('crystal'), { energy: 0.9 });
  if (S.crystal) { render(); S.crystal.onHover((i) => { const v = S.verdicts[i]; if (v) $('facet').innerHTML = `<b>${v.id} ${esc(v.name)}</b> · ${v.pass === true ? 'pass' : v.pass === false ? 'FAIL, kept' : 'sealing now'} · ${esc(v.result)}`; }); HOUSE.bindScroll(S.crystal, 0.9); }
  HOUSE.reveal(document); HOUSE.light(document);
  if (typeof navigator !== 'undefined' && navigator.serviceWorker && typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
window.__build = { ready, S, render, rejudge, annotateNow, loadSample };
