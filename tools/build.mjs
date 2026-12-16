// Turns raw lists into the files the game loads, one per question: big/<question number>.json = ["name=other spelling", ...], best known first.
// Usage: node tools/build.mjs RAW_DIR   (RAW_DIR has "<question>.json" files holding [[name, fame, [aliases]], ...])
import fs from 'node:fs';
const dir = process.argv[2], page = fs.readFileSync('infinitian.html', 'utf8').split('\n');
const at = page.findIndex(l => l.startsWith('const DATA=')), bigAt = page.findIndex(l => l.startsWith('const BIG='));
const DATA = Function('return ' + page[at].slice(11).split('}, ROUNDS')[0] + '}')(), cats = Object.keys(DATA), MAX = 1200;
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, 'and').replace(/['’.]/g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(/^the /, '');
const sq = s => norm(s).replace(/^(a|an) /, '').replace(/ /g, '');
const OK = /^[\p{Script=Latin}\p{N} '’.&-]+$/u, RUDE = /\b(fuck|shit|cunt|nigg|fag|rape|porn|sex|penis|vagina|whore|slut|bitch|cock|dick|nazi|hitler|cannabis|marijuana|cocaine|heroin|opium|striptease|erotic|sexual|hentai|negro|genocide|massacre|holocaust)/i;
const good = s => s.length >= 2 && s.length <= 40 && OK.test(s) && /\p{L}{2}/u.test(s) && !/^Q\d+$/.test(s) && !RUDE.test(s);
// everyday short forms: "Ford Motor Company" -> "Ford", "Boston, Massachusetts" -> "Boston"
const tail = /\s+(inc|ltd|limited|llc|plc|corp|corporation|co|company|group|holdings?|s\.?p\.?a|s\.?a|ag|gmbh|se|nv|motors?|motor company|motor corporation|automobiles?|automobile company|automotive|vehicles|cars|motorcycles)\.?$/i;
const tidy = s => s.replace(/\s*\(.*?\)/g, '').split(',')[0].replace(/ (pdo|pgi|aop|dop)$/i, '').trim();
// "Comté cheese" can be typed as "comté"; same word list as match() in infinitian.html
const KIND = /^(lake|mount|mt|river|fc|ac|as|ss|sc|cf|afc)\s+|\s+(national park and preserve|national park|shepherd dog|pepper|cheese|bread|shark|cloud|dance|pasta|ocean|sea|desert|river|lake|mountain|island|islands|city|cake|pie|tea|coffee|soda|candy|cereal|sandwich|language|soup|sauce|shoe|whale|dolphin|airlines?|airways|day|f\.?c\.?|dog|cat|horse)$/i;
const PEOPLE = /painter|composer|philosopher|scientist|explorer|soccer player/;
const REMOVE = { 'A rapper': ['George Floyd'],
  // famous for something else; Wikidata lists them because they played once
  'A famous basketball player': ['Michael Clarke Duncan', 'Michael Crichton', 'Nick Nolte', 'Mahershala Ali', 'Caitlyn Jenner', 'George Floyd', 'Jim Thorpe', 'Jackie Joyner-Kersee', 'Pete Hegseth', 'Tom Selleck', 'Paul Robeson', 'J. Cole', 'Marion Jones', 'Kane', 'Jim Brown', 'Paul Wight', '2 Chainz', 'Avery Brundage', 'Rafer Johnson', 'Kevin Nash', 'Edi Rama'],
  'A famous tennis player': ['George VI', 'Diego Forlán', 'Paolo Maldini', 'Gustaf V of Sweden', 'Paul-Henri Spaak', 'Pompeu Fabra', 'Andy Murray Bartoli'] };
const HAND = JSON.parse(fs.readFileSync('tools/hand.json'));   // written by hand, mixed in through the first two thirds
// patterns and length limits for lists that are wrong in places
const CAP = { 'A piece of furniture': 250, 'An item of clothing': 350, 'A type of hat': 500, 'A religion': 500, 'A gemstone': 120, 'A type of shoe': 250 };
const WRONG = { 'A sport': /\d{4}|league|liga|association|federation|premiership|^hunger$|grand prix|championship|olympic|cup$/i, 'A winter sport': /\d|cup$|water ski/i, 'A water sport': /\d|arno/i, 'A soccer club': /national| (b|c|ii)$/i, 'An item of clothing': /medal|cross|order|jubilee|ribbon|decoration|award|knights|tattoo/i, 'A holiday': /\d/, 'A job': /armed forces|general staff/i, 'A language': /mediawiki/i, 'A religion': /prayer|liturgy|church of|council|hail mary|^ghost$|^theology$|spirituality/i, 'A musical instrument': /microphone|speaker|multimedia|gunshot|phonograph|headphone|^top$/i, 'An aircraft': /^(airplane|helicopter)s?$/i, 'A clothing brand': /^fashion$/i };
const CHEESE = fs.existsSync(`${dir}/A cheese.json`) ? new Set(JSON.parse(fs.readFileSync(`${dir}/A cheese.json`)).map(x => x[0])) : new Set();
const have = [];
fs.mkdirSync('big', { recursive: true });
// lists with set points ({"85": [...]}) are written by hand: keep them
for (const f of fs.readdirSync('big')) if (Array.isArray(JSON.parse(fs.readFileSync('big/' + f)))) fs.unlinkSync('big/' + f); else have.push(parseInt(f));
cats.forEach((cat, i) => {
  const file = `${dir}/${cat}.json`; if (have.includes(i) || !fs.existsSync(file)) return;
  const taken = new Set(DATA[cat].flatMap(e => e.split('=').map(sq))), out = [];
  const generic = new Set(cat.replace(/\(.*\)/, '').split(/ or | of | in the /).map(w => sq(w.replace(/^(type of|famous|piece of|item of|classic|classical) /i, '').replace(/^(an?|the) (type of |famous |piece of |item of |classical? )?/i, ''))));
  for (const [raw, , alts] of JSON.parse(fs.readFileSync(file))) {
    const name = tidy(raw); if (!good(name) || generic.has(sq(name)) || (REMOVE[cat] || []).includes(name) || (WRONG[cat] && WRONG[cat].test(raw)) || (/drink or/.test(cat) && CHEESE.has(raw))) continue;
    const names = [name]; let s = name;
    if (/brand|airline|company|app|chain/.test(cat)) while (tail.test(s)) names.push(s = s.replace(tail, ''));
    const short = name.replace(KIND, ''); if (short !== name && sq(short).length >= 3 && !/ movie| film|novel/.test(cat)) names.push(short);
    const last = PEOPLE.test(cat) && name.includes(' ') ? name.split(' ').pop() : '';
    if (sq(last).length >= 4) names.push(last);
    names.push(...alts.map(tidy).filter(a => good(a) && sq(a).length >= 4).slice(0, 12));
    if (names.slice(0, 1).concat(PEOPLE.test(cat) ? [] : names.slice(1)).some(n => DATA[cat].some(e => e.split('=').some(m => sq(m) === sq(n)))) || taken.has(sq(name))) { names.forEach(n => taken.add(sq(n))); continue }
    const uniq = []; for (const n of names) if (sq(n).length > 1 && !taken.has(sq(n))) { taken.add(sq(n)); uniq.push(norm(n)) }
    if (uniq.length) out.push(uniq.slice(0, 5).join('='));
    if (out.length >= (CAP[cat] || MAX)) break;
  }
  const mine = (HAND[cat] || []).filter(e => !DATA[cat].some(d => d.split('=').some(m => e.split('=').some(n => sq(n) === sq(m)))));
  if (mine.length) {
    const names = new Set(mine.flatMap(e => e.split('=').map(sq))), rest = out.filter(e => !e.split('=').some(n => names.has(sq(n)))), step = Math.max(1, Math.floor(rest.length * .66 / mine.length));
    out.length = 0; rest.forEach((e, k) => { if (k % step === 0 && mine.length) out.push(mine.shift()); out.push(e) }); out.push(...mine); out.length = Math.min(out.length, MAX);
  }
  if (out.length < 5) return;
  fs.writeFileSync(`big/${i}.json`, JSON.stringify(out)); have.push(i);
  console.log(String(DATA[cat].length).padStart(4), '+', String(out.length).padStart(4), cat);
});
if (bigAt < 0) throw 'infinitian.html has no "const BIG=" line';
page[bigAt] = `const BIG=new Set(${JSON.stringify(have.sort((a, b) => a - b))});`;
fs.writeFileSync('infinitian.html', page.join('\n'));
console.log(have.length, 'questions');
