// Skis hundreds of mountains to check that every one can be finished: node tools/snowdown-seeds.mjs [how many seeds] [how many days]
import * as C from '../snowdown-core.js';
const n = +process.argv[2] || 200, days = +process.argv[3] || 60, seeds = [...Array(n)].map((_, i) => String(1000 + i * 7919)), t0 = Date.now(), day = Date.parse('2026-12-24'); for (let i = 0; i < days; i++) seeds.push('day ' + new Date(day + i * 86400e3).toISOString().slice(0, 10));
const bad = [], T = [], kinds = {}, why = {}; let crashes = 0, slow = 0;
for (const s of seeds) {
  const M = C.build(s), c = C.newSkier(M), log = []; let stuck = 0, top = 0;
  while (!c.done && c.t < C.TPS * 240) { if (c.t % C.GHOST_EVERY === 0) C.snap(c, log); C.step(M, c, C.bot(M, c)); top = Math.max(top, C.speed(c)); for (const e of c.ev) if (e[0] === 'crash') why[e[1]] = (why[e[1]] || 0) + 1; c.ev.length = 0; if (!Number.isFinite(c.x + c.d + c.y)) { stuck = 1; break } }
  C.snap(c, log); for (const q of M.secs) kinds[q.k] = (kinds[q.k] || 0) + 1; crashes += c.crashes; T.push(c.t / C.TPS); slow = Math.max(slow, top);
  if (!c.done || stuck) bad.push([s, 'not finished at ' + Math.round(c.d) + ' of ' + M.len]); else if (!C.plausible(Int16Array.from(log), c.t, s)) bad.push([s, 'the server would refuse this run']); else if (c.crashes > 2) bad.push([s, c.crashes + ' crashes']);
}
T.sort((a, b) => a - b); console.log(`${seeds.length} mountains in ${((Date.now() - t0) / 1000).toFixed(1)} s. Times ${T[0].toFixed(1)} / ${T[T.length >> 1].toFixed(1)} / ${T.at(-1).toFixed(1)} s, fastest ${slow.toFixed(1)} m/s, ${crashes} crashes`, why); console.log(kinds); console.log(bad.length ? bad : 'all fine'); process.exit(bad.length ? 1 : 0);
