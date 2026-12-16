// Adds a batch of Daily Dive questions: node tools/daily.mjs tools/daily-YYYY-MM-DD.txt
// The date in the file name is the first day; the file needs 7 questions per day. They go on the end of DATA in
// infinitian.html and CATEGORIES in worker.js, and the batch is added to SCHED. Then push the site and deploy the worker.
import fs from 'node:fs';
const file = process.argv[2], first = file.match(/(\d{4}-\d\d-\d\d)\.txt$/)[1], DAY = 7;
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, 'and').replace(/['’.]/g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(/^the /, '');
const lines = fs.readFileSync('infinitian.html', 'utf8').split('\n'), at = lines.findIndex(l => l.startsWith('const DATA='));
const cut = lines[at].indexOf('}, ROUNDS'), D = Function('return ' + lines[at].slice(11, cut + 1))();
const start = Object.keys(D).length, qs = fs.readFileSync(file, 'utf8').split('\n').filter(l => l.trim() && l[0] !== '#');
if (!qs.length || qs.length % DAY) throw Error(`${qs.length} questions is not a whole number of days`);
let total = 0;
for (const l of qs) {
  const i = l.indexOf(' | '), q = l.slice(0, i).trim(), seen = new Set(), out = [];
  if (i < 0 || D[q]) throw Error('no answers, or already there: ' + l.slice(0, 80));
  for (const e of l.slice(i + 3).split(',')) {
    const names = e.split('=').map(x => x.trim()).filter(n => n && !seen.has(norm(n)) && seen.add(norm(n)));
    if (names.length) out.push(names.join('='));
  }
  if (out.length < 40) console.log('short list:', out.length, q);
  D[q] = out; total += out.length;
}
lines[at] = 'const DATA=' + JSON.stringify(D) + lines[at].slice(cut + 1);
const sched = lines.findIndex(l => l.startsWith('const SCHED=['));
lines[sched] = lines[sched].replace(/\];/, (lines[sched].includes('[]') ? '' : ',') + JSON.stringify([first, start, qs.length / DAY]) + '];');
fs.writeFileSync('infinitian.html', lines.join('\n'));
const w = fs.readFileSync('worker.js', 'utf8').split('\n'), c = w.findIndex(l => l.startsWith('const CATEGORIES ='));
w[c] = 'const CATEGORIES = ' + JSON.stringify(Object.keys(D)).replace(/","/g, '", "') + w[c].slice(w[c].lastIndexOf(']') + 1);
fs.writeFileSync('worker.js', w.join('\n'));
console.log(`${qs.length} questions, ${total} answers, ${qs.length / DAY} days from ${first}; ${Object.keys(D).length} questions in all`);
