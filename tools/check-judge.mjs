// Runs the real worker.js with a pretend AI, pretend Wikipedia and an in-memory database: node tools/check-judge.mjs
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import worker, { AnswerBook } from '../worker.js';
let bad = 0; const ok = (c, w) => { console.log(c ? 'ok  ' : 'FAIL', w); if (!c) bad++ };
const db = new DatabaseSync(':memory:');
const sql = { exec(q, ...a) { const st = db.prepare(q), rows = /^\s*(select)/i.test(q) ? st.all(...a) : (st.run(...a), []); return { toArray: () => rows, one: () => rows[0], [Symbol.iterator]: () => rows[Symbol.iterator]() } } };
let alarm = null; const state = { storage: { sql, getAlarm: async () => alarm, setAlarm: async t => { alarm = t } } };
let asked = [], wiki = 'ok', site = 'down';
const env = { ALLOWED_ORIGIN: 'https://x', KV: { get: async k => k === 'approved' ? JSON.stringify({ 'A shark': [{ n: 'Atlantic Ocean=Atlantic', p: 80 }, { n: 'Mud shark', p: 80 }], 'Something that can float on water': [{ n: "Somebody's body", p: 90 }] }) : null },
  // a judge that believes the notes, and otherwise says yes to everything
  AI: { run: async (m, o) => { const items = JSON.parse(o.messages[1].content); asked.push(...items); return { response: JSON.stringify(items.map(i => ({ id: i.id, valid: !/spiders/.test((i.notes || [])[0]), name: i.answer, aliases: ['penis'], obscurity: 50 }))) } } } };
const book = new AnswerBook(state, env);
env.ANSWERS = { idFromName: () => 1, get: () => ({ fetch: (u, i) => book.fetch(new Request(u, i)) }) };
globalThis.caches = { default: { match: async () => null, put: async () => {} } };
globalThis.fetch = async (u, o) => {
  // the game's own site: the files in this folder, or an outage
  const SITE = 'https://logdegret.github.io/infinitian/';
  if (String(u).startsWith(SITE)) { if (site === 'down') return new Response('', { status: 503 }); return new Response(fs.readFileSync(String(u).slice(SITE.length))) }
  if (!String(u).startsWith('https://en.wikipedia.org/')) throw new Error('unexpected fetch ' + u);
  if (wiki === 'slow') return new Promise((_, no) => o.signal.addEventListener('abort', () => no(o.signal.reason)));
  if (wiki === 'down') return new Response('', { status: 503 });
  const q = new URL(u).searchParams.get('gsrsearch');
  return Response.json({ query: { pages: q === 'tarantula' ? [{ title: 'Tarantula hawk', index: 2, description: 'Common name for two genera of wasps' }, { title: 'Tarantula', index: 1, description: 'Family of spiders' }] : [{ title: q, index: 1, description: 'Something else' }] } });
};
const check = async (c, a) => { const r = await worker.fetch(new Request('https://w/check', { method: 'POST', headers: { origin: 'https://x' }, body: JSON.stringify({ c, a, u: 'testplayer1' }) }), env); return r.status === 200 ? r.json() : r.status };
const list = async () => (await worker.fetch(new Request('https://w/answers.json'), env)).json();
let l = await list();
ok(!l['A shark'].some(x => /Atlantic/.test(x.n)) && l['A shark'].some(x => x.n === 'Mud shark'), 'wrong answers already saved are hidden, right ones stay');
ok(!(l['Something that can float on water'] || []).length, 'blocked answers already saved are hidden');
ok((await check('An insect', 'tarantula')).valid === false && !asked.length, 'a known wrong answer is refused without asking the AI');
WRONG_OFF: { asked = []; const r = await check('A bird', 'tarantula'); ok(r.valid === false && asked[0].notes[0] === 'Tarantula: Family of spiders', 'the AI is shown what Wikipedia says, best match first') }
asked = []; ok((await check('Something that beeps', 'smoke alarm')).valid === true && !asked[0].notes, 'opinion questions skip Wikipedia');
asked = []; ok((await check('Something that beeps', 'smoke alarm')).valid === true && !asked.length, 'the same answer is never asked twice');
asked = []; ok((await check('A tool', 'cocaine')).valid === false && !asked.length, 'crude or drug answers never reach the AI or the list');
l = await list(); ok(!/penis/.test(JSON.stringify(l)), 'a crude spelling suggested by the AI is dropped');
for (const w of ['down', 'slow']) { wiki = w; asked = []; const t = Date.now(), r = await check('A tool', 'gizmo ' + w); ok(r.valid === true && !asked[0].notes && Date.now() - t < 2000, `Wikipedia ${w}: the AI still judges alone (${Date.now() - t} ms)`) }
// ---- the answer engine goes before the AI (above, the site was "down", so everything reached the AI) ----
wiki = 'ok'; site = 'ok';
const free = async (c, a, name, what) => { asked = []; const r = await check(c, a); ok(r.valid === true && r.by === 'engine' && r.name.toLowerCase() === name.toLowerCase() && !asked.length, `${what}: "${a}" (${r.p} points, no AI)`) };
await free('A tree', 'Bristlecone Pine', 'bristlecone pine', 'engine knows a listed answer');
await free('A lake', 'lake superiors', 'Superior', 'engine knows it with "lake" and a plural');
await free('A shark', 'mud sharks', 'Mud shark', 'engine knows an answer approved earlier');
book.save({ k: 'k:A bird|penguin', c: 'A bird', v: { valid: false, v: 2 }, names: [] });
await free('A bird', 'penguin', 'penguin', 'a listed answer beats an old AI "no"');
asked = []; { const r = await check('A tree', 'zorbly wood'); ok(asked.length === 1 && !r.by, 'only an answer the engine does not know reaches the AI') }
// the catch-up check
asked = [];
for (const [c, a] of [['A tree', 'oak'], ['A tree', 'flumph wood']]) await book.fetch(new Request('https://w/', { method: 'POST', body: JSON.stringify({ op: 'miss', k: `k:${c}|${a}`, c, a }) }));
await book.alarm();
ok(asked.length === 1 && asked[0].answer === 'flumph wood', 'catch-up: the engine settles what it can, the AI gets the rest');
{ const s = await (await worker.fetch(new Request('https://w/judge-stats'), env)).json(); ok(s.engine === 6 && s.waiting === 0, `judge-stats counts what the engine settled (${JSON.stringify(s)})`) }
console.log(bad ? bad + ' problems' : 'All good'); process.exit(bad ? 1 : 0);
