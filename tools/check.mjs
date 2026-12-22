// Tests the answer engine exactly as players get it: node tools/check.mjs   (run before every push that touches answers or matching)
import fs from 'node:fs';
import { load } from './engine.mjs';
import { blocked, tidyEntry } from '../blocked.js';
const G = load(), G2 = load('./', { extra: true }); let bad = 0;
const ok = (cond, what) => { if (!cond) { bad++; console.log('FAIL', what) } };
const says = (c, typed, name, how) => { const r = G.match(c, typed); ok(r && G.squash(r.name) === G.squash(name) && (how === undefined || !!r.fixed === how), `${c}: "${typed}" should be ${name}, got ${r ? r.name + (r.fixed ? ' (suggested)' : '') : 'nothing'}`) };
const not = (c, typed, name) => { const r = G.match(c, typed); ok(!r || G.squash(r.name) !== G.squash(name), `${c}: "${typed}" must not become ${name}`) };
// typed right: counts at once
for (const [c, t, n] of [['A country in Africa', 'kenya', 'Kenya'], ['A lake', 'superior', 'Lake Superior'], ['A tree', 'bristlecone pine', 'Bristlecone Pine'], ['A famous poet', 'neruda', 'Pablo Neruda'], ['A Korean dish', 'gimbap', 'Kimbap'], ['A Spanish dish', 'pulpo', 'Octopus']]) { const r = G.match(c, t); ok(r && !r.fixed, `${c}: "${t}" should count at once`) }
// slips: suggested, never scored on their own
for (const [c, t, n] of [['A US state', 'missisipi', 'Mississippi'], ['A US state', 'south decoda', 'South Dakota'], ['A Mexican dish', 'kwesadilla', 'Quesadilla'], ['A shark', 'magladon', 'Megalodon'], ['A mythical creature', 'cracken', 'Kraken'], ['A dessert', 'trimiusu', 'Tiramisu'], ['A dinosaur', 'brontasorus', 'Brontosaurus'], ['A dog breed', 'german', 'German Shepherd'], ['A rock band', 'beatles band', 'The Beatles']]) says(c, t, n, true);
// a real word isn't a slip for something else
not('Something that can be folded', 'hair', 'Chair'); not('A breakfast food', 'fries', 'Fried Eggs'); not('A landform or natural feature', 'wave', 'Cave');
ok(!G.match('A US state', 'banana'), 'banana is not a state'); ok(!G.match('A planet or dwarf planet', 'xyzzy'), 'xyzzy is not a planet');
// every answer on every list finds itself, and is worth something
let n = 0; const T = [];
for (const c of G.cats) for (const e of [...G.DATA[c].map(x => x.split('=')[0]), ...(G.LONG[c] || []).map(x => x.names[0])]) { n++; if (!G.squash(e) || /^a a /i.test(e)) continue; const r = G.find(c, e, true); if (!r || !(r.pts > 0)) ok(false, `${c}: "${e}" does not find itself`) }
for (const c of G.cats) { G.match(c, 'zzqx warmup'); for (const w of ['mountan rainger', 'qwesadila', 'a very odd thing', 'penguin']) { const t = performance.now(); G.match(c, w); T.push(performance.now() - t) } }
T.sort((a, b) => a - b); const p = q => T[Math.floor(q * (T.length - 1))].toFixed(2);
ok(+p(.99) < 60, `lookups too slow: 99% within ${p(.99)} ms`);
// the shared list
const ans = JSON.parse(fs.readFileSync('answers.json')); for (const c in ans) for (const x of ans[c]) ok(tidyEntry(c, x.n) === x.n, `answers.json: "${x.n}" is blocked or wrong (${c})`);
for (const s of ["Somebody's body", 'penis', 'cocaine', 'slaves']) ok(blocked(s, 'A tool'), `should block ${s}`);
for (const s of ['sperm whale', 'Moby Dick', 'pussy willow', 'chicken breast', 'body', 'peacock', 'Sussex', 'grape', 'cockroach', 'title', 'Scunthorpe', 'cumin', 'shitake', "Rosemary's Baby"]) ok(!blocked(s, 'A tool'), `should allow ${s}`);
ok(!blocked('vagina', 'A human organ'), 'anatomy is fine for body questions');
// the server reads the page with these patterns; if they stop matching, daily scores break
const html = fs.readFileSync('infinitian.html', 'utf8'); ok(/const BIG=new Set\((\[[^\]]*\])\)/.test(html) && /const SET=(\{.*?\});/.test(html) && html.split('\n').some(l => l.startsWith('const DATA=')), 'worker.js can still read the page');
console.log(`${n} answers, ${G.cats.length} questions, ${G.BIG.size} with a long list. Lookups: half within ${p(.5)} ms, 99% within ${p(.99)} ms, slowest ${p(1)} ms`);
console.log(bad ? `${bad} problems` : 'All good'); process.exit(bad ? 1 : 0);
