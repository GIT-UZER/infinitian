// Builds the themed Infinitians (minecrafinian.html, cheminian.html, aerospacian.html, englinian.html) from infinitian.html,
// with each theme's questions from themes/<theme>.json (made by tools/themes.py). Run it again after changing infinitian.html
// so the themes pick the change up: node tools/theme-build.mjs
// A themed page plays like Infinitian (daily dive, infinite, stats) but with no server: no AI judge, no shared scoreboard,
// no Fishing Spree or Deep Golf. Its bests and stats are kept apart from Infinitian's.
import fs from 'node:fs';
const SRC = {
  minecraft: 'Answers from the <a href="https://minecraft.wiki/">Minecraft Wiki</a> (CC BY-NC-SA). Not an official Minecraft product; not approved by or associated with Mojang or Microsoft.',
  chemistry: 'Answers from <a href="https://www.wikidata.org/">Wikidata</a> and <a href="https://en.wikipedia.org/">Wikipedia</a> (CC BY-SA).',
  aerospace: 'Answers from <a href="https://www.wikidata.org/">Wikidata</a> and <a href="https://en.wikipedia.org/">Wikipedia</a> (CC BY-SA).',
  english: 'Answers from <a href="https://www.datamuse.com/api/">Datamuse</a> and <a href="https://www.wikidata.org/">Wikidata</a>.',
};
const THEMES = [
  { id: 'minecraft', file: 'minecrafinian.html', a: 'MINECRAF', b: 'INIAN', name: 'Minecrafinian', blurb: 'Infinitian, all Minecraft: blocks, mobs, biomes, enchantments, commands and more.', color: '#7ee081' },
  { id: 'chemistry', file: 'cheminian.html', a: 'CHEM', b: 'INIAN', name: 'Cheminian', blurb: 'Infinitian for chemistry: elements, compounds, acids, lab equipment, famous chemists.', color: '#c58bff' },
  { id: 'aerospace', file: 'aerospacian.html', a: 'AEROSPAC', b: 'IAN', name: 'Aerospacian', blurb: 'Infinitian for flight and space: aircraft, rockets, astronauts, spacecraft, stars.', color: '#7fd8ff' },
  { id: 'english', file: 'englinian.html', a: 'ENGL', b: 'INIAN', name: 'Englinian', blurb: 'Infinitian for words: synonyms, rhymes, parts of speech, literary devices, Shakespeare.', color: '#ffb347' },
];
const MAX = 3000, ART_V = 3;   // bump ART_V when theme-art.js changes   // answers kept per question
const src = fs.readFileSync('infinitian.html', 'utf8'), lines = src.split('\n');
const at = lines.findIndex(l => l.startsWith('const DATA=')), bigAt = lines.findIndex(l => l.startsWith('const BIG='));
const DATA = Function('return ' + lines[at].slice(11).split('}, ROUNDS')[0] + '}')(), cats = Object.keys(DATA);
const BIG = new Set(JSON.parse(lines[bigAt].match(/\[[^\]]*\]/)[0]));
// one of Infinitian's own questions, with its long list after it, best known first
function reuse(q) {
  const i = cats.indexOf(q); if (i < 0) throw new Error('no such question in infinitian.html: ' + q);
  let long = [];
  if (BIG.has(i) && fs.existsSync(`big/${i}.json`)) {
    const l = JSON.parse(fs.readFileSync(`big/${i}.json`));
    long = Array.isArray(l) ? l : Object.entries(l).sort((a, b) => a[0] - b[0]).flatMap(([, n]) => n);
  }
  return [...DATA[q], ...long];
}
const key = s => s.split('=')[0].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const one = (old, now, what) => { if (!src.includes(old)) throw new Error('infinitian.html changed: could not find ' + what); return now };

for (const t of THEMES) {
  if (!fs.existsSync(`themes/${t.id}.json`)) { console.log(`${t.file}: no themes/${t.id}.json yet (run tools/themes.py)`); continue }
  const raw = JSON.parse(fs.readFileSync(`themes/${t.id}.json`)), data = {};
  for (const [q, v] of Object.entries(raw)) {
    const seen = new Set();
    data[q] = (v.reuse ? reuse(v.reuse) : v).filter(n => { const k = key(n); return k && !seen.has(k) && seen.add(k) }).slice(0, MAX).map(n => n.toLowerCase());
    if (data[q].length < 3) { console.log(`  ${t.name}: skipping "${q}" (only ${data[q].length} answers)`); delete data[q] }
  }
  let page = src;
  const swap = (old, now, what = old.slice(0, 40)) => { one(old, now, what); page = page.split(old).join(now) };
  page = page.replace(lines[at], 'const DATA=' + JSON.stringify(data) + ', ROUNDS=7, SECS=25, $=id=>document.getElementById(id), app=$(\'app\');');
  page = page.replace(lines[bigAt], 'const BIG=new Set([]);');
  page = page.replace(/^const API='[^']*'/m, "const API=''");   // no server: no AI judge, no shared answers or scoreboard
  page = page.replace(/^const SCHED=.*$/m, 'const SCHED=[];');
  swap('isOpen=c=>OPEN.test(c)', 'isOpen=c=>false');
  // every question counts as having its full list, so an answer that isn't on it is just "not on the list"
  page = page.replace(/^const NO_JUDGE=new Set\(.*\);$/m, 'const NO_JUDGE={has:()=>true};');
  page = page.replace(/^const JAPI=[^,]*,/m, "const JAPI='',");
  swap('<h1>INFINI<span>TIAN</span></h1>', `<h1>${t.a}<span>${t.b}</span></h1>`);
  page = page.replace(/<title>[^<]*<\/title>/, `<title>${t.name} — rarest answer wins</title>`);
  // its own bests, stats and daily dive, apart from Infinitian's (the browser's random code and nickname stay shared)
  swap("const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};",
    `const SP=k=>/^dc-(oid|nick|muted|lite|slow)$/.test(k)?k:'${t.id}:'+k;\nconst store={get(k,d){try{return JSON.parse(localStorage.getItem(SP(k)))??d}catch{return d}},set(k,v){try{localStorage.setItem(SP(k),JSON.stringify(v))}catch{}}};`);
  swap(`if(!d){box.innerHTML="<small>Couldn't reach the scoreboard, so there's no comparison right now.</small>";return}`,
    `if(!d){box.innerHTML="<small>The daily scoreboard is only in the main Infinitian.</small>";return}`);
  // no judge here, so no in-browser AI model to download either
  page = page.replace(/<script src="local-judge\.js[^"]*"[^>]*><\/script>/, '');
  swap("const share=`🐙 Infinitian ${", "const share=`🐙 " + t.name + " ${");
  // themed daily dives stay off Infinitian's shared daily scoreboard
  swap("try{const r=await fetch(API2+'/daily'", "if(API)try{const r=await fetch(API2+'/daily'");
  // where the answers came from, at the bottom of the menu
  swap('<button type="button" id="litebtn" class="blankbtn">', `<p class="src">${SRC[t.id]}</p><button type="button" id="litebtn" class="blankbtn">`);
  // parties and golf need the server's question lists, so they stay in Infinitian
  // its own world instead of the ocean (theme-art.js), and for Aerospacian the dive is a climb
  swap('</head>', `<script>window.THEME_ID='${t.id}'</script><script src="theme-art.js?v=${ART_V}"></script></head>`);
  if (t.id === 'aerospace') {
    for (const [a, b] of [['the deeper you sink', 'the higher you fly'], ['Diving in…', 'Lifting off…'], ['the deeper we go', 'the higher we go'], ['<div class="chip">DEPTH<b>', '<div class="chip">ALTITUDE<b>']]) swap(a, b);
    // the gauge fills upwards
    swap('</head>', '<style>#gauge{transform:scaleY(-1)}#gauge b,#gauge span{transform:scaleY(-1) translateY(50%)}</style></head>');
  }
  // a longer name than INFINITIAN, so the title shrinks to fit a phone
  const len = (t.a + t.b).length;
  swap('</head>', `<style>#spreego,#golfgo{display:none!important}h1{font-size:clamp(2rem,${Math.min(13, 130 / len).toFixed(1)}vw,5.5rem)}.src{font-size:.7rem;opacity:.75;margin:14px 4px;line-height:1.4}#side .src a{display:inline;padding:0;border:0;margin:0;background:none;box-shadow:none;font:inherit;text-decoration:underline;color:inherit}</style></head>`);
  swap('<a href="infinitian.html" aria-current="page">Infinitian</a>', '<a href="infinitian.html">Infinitian</a>');
  swap(`<a href="${t.file}">${t.name}</a>`, `<a href="${t.file}" aria-current="page">${t.name}</a>`, 'its menu link (run once to add the menu links)');
  fs.writeFileSync(t.file, page);
  console.log(`${t.file}: ${Object.keys(data).length} questions, ${Object.values(data).reduce((s, l) => s + l.length, 0)} answers, ${Math.round(page.length / 1024)} KB`);
}
