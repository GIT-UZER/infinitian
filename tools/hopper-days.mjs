// Island Hopper: checks every future day's map by having Inky drive it, and writes the ones that work into hopper-core.js.
// node tools/hopper-days.mjs [years]   (only needed when the map maker or the car's driving changes, or the list runs out)
import fs from 'node:fs'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import * as C from '../hopper-core.js';
const at = i => new Date(Date.parse(C.DAY0) + i * 864e5).toISOString().slice(0, 10);
if (!isMainThread) { const out = {}; for (let i = workerData.k; i < workerData.n; i += workerData.of) for (let v = 0; v < 36; v++) { const g = C.build(C.plan(at(i), v)); let r; do r = g.next(); while (!r.done); const b = C.drive(r.value); if (b.done && b.t > C.TPS * 25 && b.t < C.TPS * 170) { out[i] = [v, b.t, r.value.kind]; break } } parentPort.postMessage(out) }
else {
  const n = Math.round((+process.argv[2] || 5) * 365.25), of = 4, t0 = Date.now(), all = Object.assign({}, ...await Promise.all([...Array(of).keys()].map(k => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { k, of, n } }).on('message', ok).on('error', no)))));
  let s = ''; const kinds = {}, times = [], tries = {}; for (let i = 0; i < n; i++) { if (!all[i]) throw new Error('no map that can be finished for ' + at(i)); const [v, t, k] = all[i]; s += v.toString(36) + Math.round(t / C.TPS * 10).toString(36).padStart(3, '0'); kinds[k] = (kinds[k] || 0) + 1; tries[v] = (tries[v] || 0) + 1; times.push(t / C.TPS) }
  const f = new URL('../hopper-core.js', import.meta.url), src = fs.readFileSync(f, 'utf8'), out = src.replace(/export const DAYS = '[^']*'/, () => `export const DAYS = '${s}'`); fs.writeFileSync(f, out); times.sort((a, b) => a - b);
  console.log(`${n} days, ${at(0)} to ${at(n - 1)}, in ${((Date.now() - t0) / 1000).toFixed(0)} s. Inky's times: ${times[0].toFixed(0)}-${times.at(-1).toFixed(0)} s, half under ${times[n >> 1].toFixed(0)} s.`, kinds, 'tries needed:', tries);
}
