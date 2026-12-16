// Adds questions that open in every mode right away (no Daily Dive date): node tools/add.mjs tools/new-YYYY-MM-DD.txt
// Same file format as tools/daily.mjs (question | answers, most obvious first). They go on the end of DATA in infinitian.html
// and CATEGORIES in worker.js. Then push the site and deploy the worker.
import fs from 'node:fs';
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, 'and').replace(/['’.]/g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(/^the /, '');
const lines = fs.readFileSync('infinitian.html', 'utf8').split('\n'), at = lines.findIndex(l => l.startsWith('const DATA='));
const cut = lines[at].indexOf('}, ROUNDS'), D = Function('return ' + lines[at].slice(11, cut + 1))();
const qs = fs.readFileSync(process.argv[2], 'utf8').split('\n').filter(l => l.trim() && l[0] !== '#');
let total = 0;
for (const l of qs) {
  const i = l.indexOf(' | '), q = l.slice(0, i).trim(), seen = new Set(), out = [];
  if (i < 0 || D[q]) throw Error('no answers, or already there: ' + l.slice(0, 80));
  for (const e of l.slice(i + 3).split(',')) {
    const names = e.split('=').map(x => x.trim()).filter(n => n && !seen.has(norm(n)) && seen.add(norm(n)));
    if (names.length) out.push(names.join('='));
  }
  D[q] = out; total += out.length;
}
lines[at] = 'const DATA=' + JSON.stringify(D) + lines[at].slice(cut + 1);
fs.writeFileSync('infinitian.html', lines.join('\n'));
const w = fs.readFileSync('worker.js', 'utf8').split('\n'), c = w.findIndex(l => l.startsWith('const CATEGORIES ='));
w[c] = 'const CATEGORIES = ' + JSON.stringify(Object.keys(D)).replace(/","/g, '", "') + w[c].slice(w[c].lastIndexOf(']') + 1);
fs.writeFileSync('worker.js', w.join('\n'));
console.log(`${qs.length} questions, ${total} answers; ${Object.keys(D).length} questions in all`);
