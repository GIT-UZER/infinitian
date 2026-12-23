// Island Hopper: checks every future day's map, and a pool of numbered maps for random mode and parties, by having Inky drive every road
// on them and looking for anything that clips, and writes the ones that are finishable and clean into hopper-core.js, with their scores.
// node tools/hopper-days.mjs [years]   or   node tools/hopper-days.mjs worlds   to do only the random maps of the big worlds   (only needed when the map maker or the car's driving changes, or the list runs out)
import fs from 'node:fs'; import os from 'node:os'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import * as C from '../hopper-core.js'; import { clips } from './hopper-clips.mjs';
const at = i => new Date(Date.parse(C.DAY0) + i * 864e5).toISOString().slice(0, 10), POOLS = { e: 400, n: 400, h: 400, x: 400, p: 400 }; for (const l of 'enhxp') for (const w of 'slfjm') POOLS[l + '-' + w] = 60;   // and the big worlds, one letter each ('m' is two worlds on one map)
// [least and most seconds for Inky's best way, fewest side roads]
const LIMIT = { '': [25, 170, 2], e: [22, 110, 1], n: [25, 170, 2], h: [30, 170, 2], x: [16, 90, 2], p: [20, 75, 1] };
function test(P, lv) {
  const [lo, hi, sides] = LIMIT[lv.split('-')[0]]; if (P.ways.length - 1 < sides || P.isl.some(i => Math.max(Math.abs(i.x), Math.abs(i.z)) + i.r * 1.3 > 2030)) return null;   // ghosts can only be written down within 2 km of the start
  const g = C.build(P); let r; do r = g.next(); while (!r.done); const M = r.value; if (M.messy || P.world && P.level !== 'x' && !M.forts.length) return null; let b = null;
  for (const R of M.routes) { const q = C.drive(M, R); if (!q.done) return null; if (!b || q.t < b.t) b = q }
  return b.t > C.TPS * lo && b.t < C.TPS * hi && !Object.keys(clips(M).T).length ? [b.t, P.kind, P.ways.length - 1, C.busy(M)] : null;
}
if (!isMainThread) {   // (a slot where nothing passes is left out)
  // every worker takes the next job when it's free
  const next = new Int32Array(workerData.next), out = {};
  for (let j; (j = Atomics.add(next, 0, 1)) < workerData.jobs.length;) { const [lv, i] = workerData.jobs[j]; const had = lv ? parseInt(C.POOL[lv]?.[i] ?? '0', 36) : C.dayInfo(at(i)).variant;   // the version used until now goes first, so maps change only when they have to
    for (const v of [...new Set([had || 0, ...Array(36).keys()])]) { const r = test(lv ? C.numbered(lv.split('-')[0], C.mapNo(lv, i, v), lv.split('-')[1]) : C.daily(at(i), v), lv); if (r) { out[lv + i] = [v, ...r]; break } } }
  parentPort.postMessage(out);
} else {
  if (process.argv[2] === 'worlds') {
    const keys = Object.keys(POOLS).filter(k => k.includes('-')), jobs = keys.flatMap(k => [...Array(POOLS[k]).keys()].map(i => [k, i])), next = new SharedArrayBuffer(4), all = Object.assign({}, ...await Promise.all([...Array(Math.max(2, Math.min(6, os.cpus().length - 3)))].map(() => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { jobs, next } }).on('message', ok).on('error', no)))));
    const pool = { ...C.POOL }, scores = { ...C.SCORES }; for (const k of keys) { const a = [...Array(POOLS[k]).keys()].map(i => all[k + i]); pool[k] = a.map(v => v?.[0].toString(36) ?? '_').join(''); scores[k] = a.map(v => (v ? C.scoreOf(v[4], C.SPREAD[k[0]]) : 0).toString(36).padStart(2, '0')).join(''); console.log(k, pool[k]) }
    const w = o => '{ ' + Object.entries(o).map(([k, v]) => `'${k}': '${v}'`).join(', ') + ' }', f = new URL('../hopper-core.js', import.meta.url); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/export const POOL = \{[^}]*\}/, () => 'export const POOL = ' + w(pool)).replace(/export const SCORES = \{[^}]*\}/, () => 'export const SCORES = ' + w(scores))); process.exit()
  }
  const n = Math.round((+process.argv[2] || 5) * 365.25), jobs = [...Array(n).keys()].map(i => ['', i]); for (const lv in POOLS) for (let i = 0; i < POOLS[lv]; i++) jobs.push([lv, i]);
  const of = Math.max(2, Math.min(6, os.cpus().length - 3)), t0 = Date.now(), next = new SharedArrayBuffer(4), all = Object.assign({}, ...await Promise.all([...Array(of)].map(() => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { jobs, next } }).on('message', ok).on('error', no)))));
  const report = (name, lv, n) => { const kinds = {}, sides = {}, tries = {}, times = []; for (let i = 0; i < n; i++) { const a = all[lv + i]; if (!a) { if (!lv) throw new Error('no map that can be finished for ' + name + ' ' + i); console.log('nothing for', lv, i); continue } kinds[a[2]] = (kinds[a[2]] || 0) + 1; sides[a[3]] = (sides[a[3]] || 0) + 1; tries[a[0]] = (tries[a[0]] || 0) + 1; times.push(a[1] / C.TPS) } times.sort((a, b) => a - b); console.log(`${name}: ${n} maps. Inky's best: ${times[0].toFixed(0)}-${times.at(-1).toFixed(0)} s, half under ${times[times.length >> 1].toFixed(0)} s.`, kinds, 'side roads:', sides, 'tries:', tries) };
  report('daily, ' + at(0) + ' to ' + at(n - 1), '', n); for (const lv in POOLS) report(lv, lv, POOLS[lv]);
  let s = ''; for (let i = 0; i < n; i++) s += all[i][0].toString(36) + Math.round(all[i][1] / C.TPS * 10).toString(36).padStart(3, '0');
  const pool = Object.keys(POOLS).map(lv => `'${lv}': '${[...Array(POOLS[lv]).keys()].map(i => all[lv + i]?.[0].toString(36) ?? '_').join('')}'`).join(', ');
  // how busy maps of each kind usually are, in ten equal shares, and from that every map's score
  const S = {}; for (const lv of ['', 'e', 'n', 'h', 'x', 'p']) { const b = [...Array(lv ? POOLS[lv] : n).keys()].map(i => all[lv + i]?.[4]).filter(v => v !== undefined).sort((x, y) => x - y); S[lv || 'd'] = [...Array(11).keys()].map(i => +b[Math.round(i / 10 * (b.length - 1))].toFixed(1)) }
  const spread = Object.entries(S).map(([k, v]) => `${k}: [${v.join(', ')}]`).join(', '), scores = Object.keys(POOLS).map(lv => `'${lv}': '${[...Array(POOLS[lv]).keys()].map(i => (all[lv + i] ? C.scoreOf(all[lv + i][4], S[lv.split('-')[0]]) : 0).toString(36).padStart(2, '0')).join('')}'`).join(', ');
  const f = new URL('../hopper-core.js', import.meta.url), src = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, src.replace(/export const DAYS = '[^']*'/, () => `export const DAYS = '${s}'`).replace(/export const POOL = \{[^}]*\}/, () => `export const POOL = { ${pool} }`).replace(/export const SCORES = \{[^}]*\}/, () => `export const SCORES = { ${scores} }`).replace(/export const SPREAD = \{[^}]*\}/, () => `export const SPREAD = { ${spread} }`));
  console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s');
}
