// The account behind the level editor: sign up, log in, and talk to the server's /club. Used by hopper-edit.js and hopper.js.
// Your password never leaves this device: it's turned into a key first, slowly on purpose, so it can't be guessed from what's sent.
const API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:8787' : 'https://deepcut-answers.logankao99.workers.dev';
const get = () => { try { return JSON.parse(localStorage.getItem('hop-account')) } catch { return null } };
export const account = () => { const a = get(); return a && /^[0-9a-f]{64}$/.test(a.token) ? a : null };
const hold = a => { try { a ? localStorage.setItem('hop-account', JSON.stringify(a)) : localStorage.removeItem('hop-account') } catch {} };
const hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join(''), bytes = s => new TextEncoder().encode(s);
async function keyOf(name, pass) { const k = await crypto.subtle.importKey('raw', bytes(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes('infinitian:' + name.toLowerCase()), iterations: 210000 }, k, 256)) }
export async function ask(op, body = {}) {
  const r = await fetch(API + '/club', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ op, ...body, ...(account() && !['signup', 'login', 'reset'].includes(op) ? { token: account().token } : {}) }), signal: AbortSignal.timeout(12000) });
  if (r.status === 401) { hold(null); return { no: 'Please log in again.', out: true } } if (r.status === 429) return { no: 'Too many tries from this network. Wait a while, then try again.' }; if (!r.ok) throw new Error(r.status);
  const j = await r.json(); if (j.out) hold(null); return j;
}
// op: signup, login or reset (with the recovery code). Gives {name}, plus {code} when there's a new recovery code to write down, or {no: why}
export async function enter(op, name, pass, code = '') {
  if (!/^[A-Za-z0-9_]{3,14}$/.test(name)) return { no: 'Usernames are 3 to 14 letters, numbers or _.' }; if (pass.length < 8) return { no: 'Use a password of at least 8 characters.' }; if (pass.toLowerCase().includes(name.toLowerCase())) return { no: "Don't put your username in your password." };
  const tidy = code.toLowerCase().replace(/[^0-9a-f]/g, ''); if (op === 'reset' && tidy.length !== 16) return { no: 'The recovery code has 16 letters and numbers.' };
  const r = await ask(op, { name, key: await keyOf(name, pass), ...(op === 'reset' ? { code: hex(await crypto.subtle.digest('SHA-256', bytes('recover:' + tidy))) } : {}) }); if (r.token) hold({ name: r.name, token: r.token }); return r;
}
export async function logout() { try { await ask('logout') } catch {} hold(null) }
export async function leave(pass) { const r = await ask('leave', { key: await keyOf(account().name, pass) }); if (r.ok) hold(null); return r }
export async function list(sort) { const r = await fetch(API + '/club?sort=' + sort, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(r.status); return (await r.json()).maps }
export async function map(code) { const r = await fetch(API + '/club?map=' + code, { signal: AbortSignal.timeout(9000) }); if (r.status === 404 || r.status === 400) return null; if (!r.ok) throw new Error(r.status); return r.json() }
// the drive that proved your map becomes the first time on its board, so there's a ghost to race from the start
export async function firstTime(code, run, v) { let id, l = []; try { id = JSON.parse(localStorage.getItem('hop-id')); l = JSON.parse(localStorage.getItem('hop-maps')) || []; localStorage.setItem('hop-maps', JSON.stringify([{ k: 'c' + code, v, t: run.t, g: run.g, ks: run.ks }, ...l].slice(0, 12))) } catch {} if (id) try { await fetch(API + '/hopper', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ v, day: 'm-' + code, id, name: account()?.name || 'Driver', t: run.t, g: run.g, ks: run.ks || '' }), signal: AbortSignal.timeout(9000) }) } catch {} }
// the maps you're working on are kept on this device; a map's test drive counts only for exactly the map that was driven
export const drafts = () => { try { const l = JSON.parse(localStorage.getItem('hop-drafts')); return Array.isArray(l) ? l : [] } catch { return [] } };
export function saveDraft(x) { const l = [x, ...drafts().filter(d => d.id !== x.id)].slice(0, 20); try { localStorage.setItem('hop-drafts', JSON.stringify(l)); return true } catch { return false } }
export const dropDraft = id => localStorage.setItem('hop-drafts', JSON.stringify(drafts().filter(d => d.id !== id)));
export const mark = d => JSON.stringify([d.b, d.s, d.i, d.n, d.t, 'b']);
