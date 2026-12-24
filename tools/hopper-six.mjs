// Hopper's v6 maps: has Inky drive a list of party seeds and writes down which version of each can be finished and is clean, and how busy maps of each
// difficulty usually are, for the map score, into hopper-core.js. It also says how often a seed works on the first try.
// node tools/hopper-six.mjs [party seeds] [seeds to measure]   (only needed when the v6 map maker or the car's driving changes)
import fs from 'node:fs'; import os from 'node:os'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import * as C from '../hopper-core.js'; import { clips } from './hopper-clips.mjs';
const make = P => { const g = C.build(P); let r; do r = g.next(); while (!r.done); return r.value };
if (!isMainThread) {
  const next = new Int32Array(workerData.next), out = [], bad = {};
  for (let j; (j = Atomics.add(next, 0, 1)) < workerData.jobs.length;) { const [kind, i] = workerData.jobs[j];
    for (let v = 0; v < 20; v++) { const P = kind === 'p' ? C.seeded6(C.numberOf('p', i), v, 'p') : C.seeded6(C.number6((i + .37) / workerData.n), v), M = make(P); if (M.messy) continue; const q = C.drive(M, M.routes[0], C.TPS * 200); if (!q.done || kind === 'p' && q.t > C.TPS * 100) continue; const T = clips(M).T; if (kind === 'p' && Object.keys(T).length) continue; if (kind !== 'p') for (const k in T) bad[k] = (bad[k] || 0) + 1; out.push([kind, i, v, C.busy(M), P.level, q.t / C.TPS]); break } }
  parentPort.postMessage([out, bad]);
} else {
  const m = +process.argv[2] || 200, n = +process.argv[3] || 600, jobs = []; for (let i = 0; i < m; i++) jobs.push(['p', i]); for (let i = 0; i < n; i++) jobs.push(['s', i]); const next = new SharedArrayBuffer(4), t0 = Date.now(), of = Math.max(2, Math.min(8, os.cpus().length - 4));
  const got = await Promise.all([...Array(of)].map(() => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { jobs, next, n } }).on('message', ok).on('error', no)))), all = got.flatMap(g => g[0]), bad = {}; for (const [, b] of got) for (const k in b) bad[k] = (bad[k] || 0) + b[k];
  const party = Object.fromEntries(all.filter(a => a[0] === 'p').map(a => [a[1], a[2].toString(36)])), pool = [...Array(m).keys()].map(i => party[i] ?? '_').join(''), S = {}; for (const lv of ['e', 'n', 'h', 'x', 'p']) { const b = all.filter(a => a[4] === lv).map(a => a[3]).sort((x, y) => x - y); S[lv] = [...Array(11).keys()].map(i => +b[Math.round(i / 10 * (b.length - 1))].toFixed(1)) }
  const s = all.filter(a => a[0] === 's'); console.log(`${s.length} of ${n} seeds can be finished, ${s.filter(a => !a[2]).length} on the first try, most tries ${Math.max(...s.map(a => a[2])) + 1}, longest ${Math.max(...s.map(a => a[5])).toFixed(0)} s; party maps ${[...pool].filter(c => c !== '_').length} of ${m}`, bad);
  if (s.length < n * .99) throw new Error('too many seeds that can\'t be finished'); const f = new URL('../hopper-core.js', import.meta.url); let src = fs.readFileSync(f, 'utf8'); src = src.replace(/export const POOL6 = '[^']*'/, `export const POOL6 = '${pool}'`).replace(/export const SPREAD6 = \{[^}]*\}/, 'export const SPREAD6 = ' + JSON.stringify(S).replace(/"/g, '').replace(/([:,])/g, '$1 ').replace('{', '{ ').replace('}', ' }')); fs.writeFileSync(f, src); console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s');
}
