// Hopper's seed maps: has Inky drive every road of every future day's map, and of a list of number seeds for random mode and parties, looks for anything
// that clips, and writes down which version of each seed is finishable and clean, into hopper-core.js.
// node tools/hopper-seeds.mjs [days] [seeds of each difficulty]   (only needed when the seed map maker or the car's driving changes, or the days run out)
import fs from 'node:fs'; import os from 'node:os'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import * as C from '../hopper-core.js'; import { clips } from './hopper-clips.mjs';
const at = i => new Date(Date.parse(C.SEEDDAY) + i * 864e5).toISOString().slice(0, 10), LEVELS = ['e', 'n', 'h', 'x', 'p'];
// [least and most seconds for Inky's best way, fewest side roads, fewest pieces]
const LIMIT = { '': [25, 170, 2, 14], e: [22, 110, 1, 6], n: [25, 170, 2, 10], h: [30, 170, 1, 8], x: [14, 90, 2, 2], p: [18, 90, 1, 6] };
function test(P, lv) {
  const [lo, hi, sides, few] = LIMIT[lv]; if (P.ways.length - 1 < sides || P.isl.some(i => Math.max(Math.abs(i.x), Math.abs(i.z)) + i.r * 1.3 > 2030)) return null;   // ghosts can only be written down within 2 km of the start
  const g = C.build(P); let r; do r = g.next(); while (!r.done); const M = r.value; if (M.messy || M.pieces.length < few) return null; let b = null;
  for (const R of M.routes) { const q = C.drive(M, R); if (!q.done) return null; if (!b || q.t < b.t) b = q }
  return b.t > C.TPS * lo && b.t < C.TPS * hi && !Object.keys(clips(M).T).length ? [b.t, C.busy(M), M.pieces.map(p => p.id)] : null;
}
if (!isMainThread) {
  const next = new Int32Array(workerData.next), out = {};
  for (let j; (j = Atomics.add(next, 0, 1)) < workerData.jobs.length;) { const [lv, i] = workerData.jobs[j], had = lv ? parseInt(C.POOL5[lv]?.[i] ?? '0', 36) || 0 : C.dayInfo(at(i)).variant;   // the version used until now goes first, so maps change only when they have to
    for (const v of [...new Set([had, ...Array(36).keys()])]) { const r = test(lv ? C.seeded(C.numberOf(lv, i), lv, '', v) : C.daily(at(i), v), lv); if (r) { out[lv + i] = [v, ...r]; break } } }
  parentPort.postMessage(out);
} else {
  const n = +process.argv[2] || 730, m = +process.argv[3] || 200, jobs = [...Array(n).keys()].map(i => ['', i]); for (const lv of LEVELS) for (let i = 0; i < m; i++) jobs.push([lv, i]);
  const of = Math.max(2, Math.min(8, os.cpus().length - 4)), t0 = Date.now(), next = new SharedArrayBuffer(4), all = Object.assign({}, ...await Promise.all([...Array(of)].map(() => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { jobs, next } }).on('message', ok).on('error', no)))));
  const S = {}, seen = new Set(); for (const lv of ['', ...LEVELS]) { const N = lv ? m : n, a = [...Array(N).keys()].map(i => all[lv + i]), ok = a.filter(Boolean); if (!lv && ok.length < N || ok.length < N * .9) throw new Error(`only ${ok.length} of ${N} can be finished: ${lv || 'days'}`); for (const v of ok) v[3].forEach(id => seen.add(id));
    const b = ok.map(v => v[2]).sort((x, y) => x - y), t = ok.map(v => v[1] / C.TPS).sort((x, y) => x - y); S[lv || 'd'] = [...Array(11).keys()].map(i => +b[Math.round(i / 10 * (b.length - 1))].toFixed(1)); console.log(lv || 'days', `${ok.length} of ${N}, Inky ${t[0].toFixed(0)}-${t.at(-1).toFixed(0)} s, first try ${ok.filter(v => !v[0]).length}, most tries ${Math.max(...ok.map(v => v[0])) + 1}`) }
  const str = o => '{ ' + Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(', ') + ' }', each = f => str(Object.fromEntries(LEVELS.map(lv => [lv, `'${[...Array(m).keys()].map(i => f(all[lv + i], lv)).join('')}'`])));
  const days = [...Array(n).keys()].map(i => all[i][0].toString(36) + Math.round(all[i][1] / C.TPS * 10).toString(36).padStart(3, '0')).join(''), f = new URL('../hopper-core.js', import.meta.url); let src = fs.readFileSync(f, 'utf8');
  for (const [re, to] of [[/export const DAYS5 = '[^']*'/, `export const DAYS5 = '${days}'`], [/export const POOL5 = \{[^}]*\}/, 'export const POOL5 = ' + each(v => v ? v[0].toString(36) : '_')], [/export const SCORES5 = \{[^}]*\}/, 'export const SCORES5 = ' + each((v, lv) => (v ? C.scoreOf(v[2], S[lv]) : 0).toString(36).padStart(2, '0'))], [/export const SPREAD5 = \{[^}]*\}/, 'export const SPREAD5 = ' + str(Object.fromEntries(Object.entries(S).map(([k, v]) => [k, `[${v.join(', ')}]`])))]]) { if (!re.test(src)) throw new Error('nowhere to write ' + re); src = src.replace(re, () => to) }
  fs.writeFileSync(f, src); console.log(`${seen.size} of ${C.PIECES.length} pieces used, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
