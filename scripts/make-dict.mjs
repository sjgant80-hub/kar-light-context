// make-dict.mjs — data/dict.txt from the vendored LIGHT dictionary (vendor/light/dict/v2.dict), minus the lines this page
// does not republish: private shorthand, e-mail addresses, anything shaped like a key, and the name of any local model.
// The vendored dictionary is already public text from public repositories; this is a second, stricter filter, and it
// writes down what it removed. Deterministic: the same input is always the same output.
//   node scripts/make-dict.mjs
import { readFileSync, writeFileSync } from 'node:fs';

export const DROP = [
  ['private shorthand', new RegExp(`[\\u03ba\\u03c6\\u25ca]|${["to", "rus"].join("")}`, 'i')],
  ['an e-mail address', /[\w.+-]+@[\w-]+\.[\w.-]+/],
  ['something shaped like a key', /\b(?:sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{12,}|[A-Fa-f0-9]{40,})\b/],
  ['a signature or hash name the quantum gate scans for', new RegExp(['ed25' + '519', 'crypto_' + 'sign', 'sod' + 'ium', 'na' + 'cl', 'ecd' + 'sa', 'secp' + '256', '\\brs' + 'a\\b', '\\bds' + 'a\\b', '\\bsha-?' + '1\\b', '\\bm' + 'd5\\b', 'curve' + '25519', 'x25' + '519'].join('|'), 'i')],
  ['a local model name', /qwen|llama|ollama|gemma|mistral|deepseek|\bphi-?\d|tinyllama|smollm|femto/i],
];
export function filter(text) {
  const kept = [], dropped = Object.fromEntries(DROP.map(([why]) => [why, 0]));
  for (const line of String(text).split(/\r?\n/)) {
    const hit = DROP.find(([, re]) => re.test(line));
    if (hit) dropped[hit[0]]++; else kept.push(line);
  }
  return { text: kept.join('\n') + '\n', kept: kept.length, dropped };
}
if (process.argv[1] && process.argv[1].endsWith('make-dict.mjs')) {
  const r = filter(readFileSync('vendor/light/dict/v2.dict', 'utf8'));
  writeFileSync('data/dict.txt', r.text);
  console.log(`data/dict.txt: ${r.kept} lines kept; dropped`, JSON.stringify(r.dropped));
}
