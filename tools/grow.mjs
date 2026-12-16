// Grows the open-ended questions ("Something that beeps") with Gemini: asks for batches of new answers, then has each batch checked.
// Usage: GEMINI_API_KEY=... node tools/grow.mjs OUT_DIR ["only this question" ...]   then: node tools/build.mjs OUT_DIR
// Safe to stop and rerun: finished questions are skipped. Stops by itself at MAX_USD (default 1).
import fs from 'node:fs';
const [out, ...only] = process.argv.slice(2), KEY = process.env.GEMINI_API_KEY, LIMIT = +(process.env.MAX_USD || 1), GOAL = 1000, BATCH = 120;
if (!KEY || !out) { console.log('Needs GEMINI_API_KEY and an output folder.'); process.exit(1) }
const URL_ = (process.env.GEMINI_URL || 'https://generativelanguage.googleapis.com/v1beta/openai') + '/chat/completions', MODEL = 'gemini-2.5-flash-lite';
const line = fs.readFileSync('infinitian.html', 'utf8').split('\n').find(l => l.startsWith('const DATA='));
const DATA = Function('return ' + line.slice(11).split('}, ROUNDS')[0] + '}')();
// these have a fixed set of answers, so there is nothing to add
const FIXED = /^(A US state|A country|A Greek letter|A NATO|A constellation|An? (NFL|NBA|MLB|NHL) team|A Canadian|A Shakespeare|A US president|A chemical|A landlocked|A Summer Olympics|A planet|A US state capital|A European capital|A capital city|A Pixar|A Chinese zodiac|A king or queen|A Roman emperor|A moon|A Taylor Swift|A Beatles|A Studio Ghibli|A US national park)/;
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’.]/g, '').replace(/-/g, ' ').replace(/^(the|an?) /, '').replace(/\s+/g, '').replace(/s$/, '');
let usd = 0;
async function ask(prompt) {
  if (usd >= LIMIT) { console.log(`Stopped at the $${LIMIT} limit. Run it again to carry on.`); process.exit(0) }
  for (let k = 0; k < 5; k++) {
    try {
      const r = await fetch(URL_, { method: 'POST', signal: AbortSignal.timeout(90000), headers: { authorization: 'Bearer ' + KEY, 'content-type': 'application/json' }, body: JSON.stringify({ model: MODEL, temperature: 1, max_tokens: 6000, messages: [{ role: 'user', content: prompt }] }) });
      if (r.status === 400 || r.status === 401 || r.status === 403) { console.log('Gemini refused the request (' + r.status + '). Check the key.'); process.exit(1) }
      if (!r.ok) throw new Error(r.status);
      const j = await r.json(), u = j.usage || {}, o = Math.max(u.completion_tokens || 0, (u.total_tokens || 0) - (u.prompt_tokens || 0));
      usd += ((u.prompt_tokens || 0) * .1 + o * .4) / 1e6;
      return (j.choices[0].message.content || '').split('\n').map(s => s.replace(/^[\s\d.)*•-]+/, '').trim().toLowerCase()).filter(s => s.length > 1 && s.length <= 40);
    } catch (e) { await new Promise(r => setTimeout(r, 4000 * 2 ** k)) }
  }
  return null;
}
fs.mkdirSync(out, { recursive: true });
for (const cat of Object.keys(DATA)) {
  const file = `${out}/${cat}.json`;
  if (only.length ? !only.includes(cat) : FIXED.test(cat) || fs.existsSync(file)) continue;
  const seen = new Set(DATA[cat].flatMap(e => e.split('=').map(norm))), got = []; let dry = 0, broken = false;
  while (got.length < GOAL && dry < 3) {
    const known = [...DATA[cat].map(e => e.split('=')[0]), ...got];
    const fresh = await ask(`Quiz question: name "${cat}". List ${BATCH} more correct answers that are NOT in the list below. Think broadly: niche picks, specific kinds, parts, trades, hobbies, science, history, other countries. Each must be a short everyday noun or phrase (1 to 4 words) that a player might type, and truly fit the question. No near-duplicates, no made-up things, nothing rude or adult. If there are fewer correct answers left, list fewer. One per line, best known first, nothing else.\n\nAlready have: ${known.join(', ')}`);
    if (!fresh) { broken = true; break }
    const cand = fresh.filter(s => !seen.has(norm(s)) && seen.add(norm(s)));
    if (cand.length) {
      const ok = await ask(`Quiz question: name "${cat}". From the answers below, copy only those that correctly fit the question, being generous about niche picks but dropping wrong, vague, nonsense, rude or duplicate ones. One per line, same spelling, nothing else.\n\n${cand.join('\n')}`);
      if (!ok) { broken = true; break }
      const keep = new Set(ok.map(norm)), add = cand.filter(s => keep.has(norm(s))); got.push(...add);
      dry = add.length < 12 ? dry + 1 : 0;
    } else dry++;
  }
  if (broken) { console.log('skipped (service busy):', cat); continue }
  fs.writeFileSync(file, JSON.stringify(got.map(n => [n, 0, []])));
  console.log(String(got.length).padStart(4), 'new', cat, `  $${usd.toFixed(3)} so far`);
}
console.log('Done. Spent about $' + usd.toFixed(3));
