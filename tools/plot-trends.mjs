// Turns Google Trends CSVs into Draw the Plot rounds (writes plot-trends.json).
// 1. On trends.google.com, open a search and press the download arrow on the "Interest over time" chart.
// 2. Put the CSV in tools/trends/ and give it a name and hint in tools/trends/hints.json (key: the search term in lower case).
//    Optional per term: "show" = how many points players see before they draw the rest (default: half).
// 3. node tools/plot-trends.mjs, then bump plot-trends.json?v= in plot.html.
// A CSV comparing several terms becomes one round per term.
import fs from 'node:fs';
const DIR = 'tools/trends';
const hints = JSON.parse(fs.readFileSync(DIR + '/hints.json', 'utf8'));
const cutoff = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);   // the last two days aren't finished yet
const cells = l => l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).slice(0, -1).map(c => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'));
const title = s => s.replace(/\b\w/g, c => c.toUpperCase());
const out = [];
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.csv')).sort()) {
  const lines = fs.readFileSync(DIR + '/' + f, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
  const hi = lines.findIndex(l => /^(Day|Week|Month),/.test(l));
  if (hi < 0) { console.warn('skipped (no Day/Week/Month column):', f); continue }
  const head = cells(lines[hi]), unit = head[0].toLowerCase();
  let rows = lines.slice(hi + 1).map(cells).filter(r => /^\d{4}-\d\d/.test(r[0]));
  if (unit === 'day') rows = rows.filter(r => r[0] < cutoff);
  for (let c = 1; c < head.length; c++) {
    const m = head[c].match(/^(.*): \((.*)\)$/), term = m ? m[1] : head[c], geo = m ? m[2] : 'Worldwide';
    const raw = rows.map(r => r[c].trim() === '<1' ? 0.5 : Number(r[c]));
    if (raw.some(Number.isNaN)) { console.warn('skipped (bad numbers):', f, term); continue }
    const top = Math.max(...raw);
    if (!top) { console.warn('skipped (all zero):', f, term); continue }
    const h = hints[term.toLowerCase()] || {};
    if (!hints[term.toLowerCase()]) console.warn('no hint yet for', JSON.stringify(term.toLowerCase()), '(add it to hints.json)');
    out.push({ name: h.name || title(term), term, kind: h.kind || '', src: 'trends', geo, step: unit, start: rows[0][0],
      v: raw.map(x => Math.round(x / top * 1000) / 10), ...(h.show ? { show: h.show } : {}) });
  }
}
fs.writeFileSync('plot-trends.json', JSON.stringify({ source: 'Google Trends (search interest, downloaded by hand)', topics: out }));
console.log(out.length, 'rounds:', out.map(t => `${t.name} (${t.step}, ${t.v.length} points, from ${t.start})`).join('; '));
