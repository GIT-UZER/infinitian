// Grows the answer lists with open data and hand-written answers: adds what's missing to big/<question number>.json.
// Run it after tools/build.mjs (which rewrites big/) or after editing tools/brain/*.json: node tools/brain.mjs
// Safe to run again: anything already on a list is left alone. Then run: node tools/check.mjs
//   tools/brain/hand.json  written by hand, best known first
//   tools/brain/open.json  from WordNet (Princeton), wikipedia-movie-data, superhero-api and corpora, best known first
// Entries are "name=other spelling=...". New answers are spread through a list by how well known they are, so points stay fair.
import fs from 'node:fs';
import { load } from './engine.mjs';
const G = load(), { DATA, cats, squash, norm } = G, MAX = 2500;
const hand = JSON.parse(fs.readFileSync('tools/brain/hand.json')), open = JSON.parse(fs.readFileSync('tools/brain/open.json'));
const drop = JSON.parse(fs.readFileSync('tools/brain/remove.json'));   // {question: [wrong answers]}
const OK = /^[\p{Script=Latin}\p{N} '’.&-]+$/u;
const CRUDE = /dildo|masturbat|global orgasm|^prostitute|^stripper(=|$)|clitoridis/;   // got in from Wikidata
let added = 0, alt = 0; const page = fs.readFileSync('infinitian.html', 'utf8').split('\n');
const big = new Set(G.BIG);
for (const cat of cats) {
  if (!hand[cat] && !open[cat]) continue;
  const i = cats.indexOf(cat), file = `big/${i}.json`, old = (big.has(i) ? JSON.parse(fs.readFileSync(file)) : []);
  if (!Array.isArray(old)) continue;   // lists with set points are written by hand
  const no = new Set((drop[cat] || []).map(squash)), rows = old.filter(e => !CRUDE.test(e)).map((e, k) => [k / Math.max(1, old.length), e.split('=')]);
  const at = new Map();
  for (const e of DATA[cat]) for (const n of e.split('=')) at.set(squash(n), null);
  rows.forEach(r => r[1].forEach(n => { if (!at.has(squash(n))) at.set(squash(n), r) }));
  const has = n => at.has(squash(n)) || at.has(squash(n).replace(/s$/, '')) || at.has(squash(n) + 's');
  for (const [src, from, to] of [[hand[cat] || [], 0, .75], [open[cat] || [], hand[cat] ? .25 : .05, 1]]) src.forEach((e, k) => {
    const names = e.split('=').filter(n => OK.test(n) && n.length <= 40 && squash(n).length >= 2 && !no.has(squash(n)));
    if (!names.length || no.has(squash(e.split('=')[0]))) return;
    const hit = names.find(n => at.get(squash(n)));
    if (hit) {   // already there: it only gains the other spellings
      const r = at.get(squash(hit)); for (const n of names) if (!has(n) && r[1].length < 8) { r[1].push(norm(n)); at.set(squash(n), r); alt++ }
      return;
    }
    if (names.some(has)) return;
    const fresh = names.filter(n => !has(n)).map(norm); if (!fresh.length) return;
    const r = [from + (to - from) * (k + .5) / src.length, [...new Set(fresh)]]; r[1].forEach(n => at.set(squash(n), r)); rows.push(r); added++;
  });
  if (rows.length < 5) continue;
  const out = rows.map((r, k) => [r[0], k, r[1].join('=')]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(r => r[2]).slice(0, MAX);
  fs.writeFileSync(file, JSON.stringify(out)); big.add(i);
}
const b = page.findIndex(l => l.startsWith('const BIG='));
page[b] = `const BIG=new Set(${JSON.stringify([...big].sort((x, y) => x - y))});`;
fs.writeFileSync('infinitian.html', page.join('\n'));
console.log(`${added} new answers, ${alt} new spellings; ${big.size} questions have a long list`);
