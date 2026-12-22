// Copies the judge's approved answers from the server into answers.json on the site (run daily by .github/workflows/answers.yml).
// The game loads this file too, so approved answers still count when the server is down, and git keeps a record of each new one.
// Usage: node tools/answers.mjs
import fs from 'node:fs';
import { tidyEntry } from '../blocked.js';
const API = 'https://deepcut-answers.logankao99.workers.dev';
const line = fs.readFileSync('infinitian.html', 'utf8').split('\n').find(l => l.startsWith('const DATA='));
const cats = Object.keys(Function('return ' + line.slice(11).split('}, ROUNDS')[0] + '}')());
const r = await fetch(API + '/answers.json?fresh=' + Date.now(), { signal: AbortSignal.timeout(30000) });
if (!r.ok) throw new Error('server said ' + r.status);
const got = await r.json();
const old = fs.existsSync('answers.json') ? JSON.parse(fs.readFileSync('answers.json', 'utf8')) : {};
const ok = x => x && typeof x.n === 'string' && x.n.length <= 200 && Number.isFinite(x.p);
// blocked and wrong answers (blocked.js) are dropped from both sides, so they can't come back
const tidy = c => x => { const n = ok(x) ? tidyEntry(c, x.n) : null; return n ? [{ n, p: x.p }] : [] };
const out = {};
let total = 0, added = 0;
for (const c of cats) {
  // keep anything already in the file, then add the server's new ones (the server never removes answers)
  const list = [...(old[c] || []), ...(got[c] || [])].flatMap(tidy(c)), seen = new Set(), keep = [];
  for (const x of list) { const k = x.n.toLowerCase(); if (!seen.has(k)) { seen.add(k); keep.push({ n: x.n, p: Math.round(x.p) }) } }
  if (keep.length) { out[c] = keep; total += keep.length; added += keep.length - (old[c] || []).flatMap(tidy(c)).length }
}
if (total < Object.entries(old).flatMap(([c, l]) => l.flatMap(tidy(c))).length * .98) throw new Error('fewer answers than before; not saving');
// one line per question, so each day's change is easy to read in git
fs.writeFileSync('answers.json', '{\n' + Object.entries(out).map(([c, l]) => JSON.stringify(c) + ': ' + JSON.stringify(l)).join(',\n') + '\n}\n');
console.log(`answers.json: ${total} answers in ${Object.keys(out).length} questions, ${added} new`);
