// (Fandom wikis were tried for characters in Dec 2026: the lists were mostly junk, so Wikidata's are used.)
// Long answer lists from free data sources other than Wikidata (see tools/wikidata.py for that one).
// Writes the same raw files: OUT_DIR/<question>.json = [[name, fame, [other names]], ...], best known first.
// Usage: node tools/sources.mjs OUT_DIR SOURCE ["only this question" ...]      SOURCE: gbif | musicbrainz | wikipedia | geonames
// Then check the files by hand, copy the good ones into tools/raw (node tools/sources.mjs merge OUT_DIR mixes them with lists already
// there) and run: node tools/build.mjs tools/raw
// Credits for these sources are on credits.html.
import fs from 'node:fs';
const UA = { 'user-agent': 'quiz-list-builder/1.0' };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function get(url, type = 'json') {
  for (let k = 0; k < 5; k++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(60000) });
      if (r.status === 429 || r.status >= 500) { await wait(3000 * 2 ** k); continue }
      if (!r.ok) throw new Error(r.status + ' ' + url);
      return type === 'json' ? r.json() : type === 'text' ? r.text() : Buffer.from(await r.arrayBuffer());
    } catch (e) { if (k === 4) throw e; await wait(3000 * 2 ** k) }
  }
  throw new Error('gave up: ' + url);
}
// run f over xs, n at a time
async function pool(xs, n, f) { const out = []; let i = 0; await Promise.all(Array(n).fill(0).map(async () => { while (i < xs.length) { const j = i++; out[j] = await f(xs[j], j) } })); return out }
const tidy = s => s.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
const nkey = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

// ---- GBIF: species, most often recorded first (a fair stand-in for how well known they are), by English name. CC0 / CC BY.
const GBIF = {   // question: [GBIF taxon keys]
  'A reptile': [11592253, 11418114, 11493978], 'An insect': [216], 'A snake': [11205692],
  'A bird of prey': [7191147, 7191407, 1450], 'A mushroom': [1499, 1063],
};
async function gbif(cat) {
  const counts = new Map();
  for (const key of GBIF[cat]) {
    const d = await get(`https://api.gbif.org/v1/occurrence/search?taxonKey=${key}&facet=speciesKey&facetLimit=2500&limit=0`);
    for (const c of d.facets[0]?.counts || []) counts.set(c.name, (counts.get(c.name) || 0) + c.count);
  }
  const keys = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2500);
  const rows = await pool(keys, 6, async ([key, n]) => {
    const v = await get(`https://api.gbif.org/v1/species/${key}/vernacularNames?limit=200`).catch(() => null);
    const eng = (v?.results || []).filter(x => x.language === 'eng').map(x => tidy(x.vernacularName)).filter(Boolean);
    // the name most sources agree on comes first
    const tally = new Map(); for (const e of eng) { const k = nkey(e); tally.set(k, [(tally.get(k)?.[0] || 0) + 1, tally.get(k)?.[1] || e]) }
    const names = [...tally.values()].sort((a, b) => b[0] - a[0]).map(x => x[1]);
    return names.length ? [names[0], n, names.slice(1, 6)] : null;
  });
  return rows.filter(Boolean);
}

// ---- MusicBrainz: an artist's songs, ranked by how many of their official releases include them. CC0. One request a second.
const MB = { 'A Beatles song': 'b10bbbfc-cf9e-42e0-be17-e2c3e1d2600d', 'A Taylor Swift song': '20244d07-534f-4eff-b4d4-930878889970' };
async function musicbrainz(cat) {
  const seen = new Map();
  for (let off = 0; ; off += 100) {
    const d = await get(`https://musicbrainz.org/ws/2/release?artist=${MB[cat]}&status=official&inc=recordings&fmt=json&limit=100&offset=${off}`); await wait(1100);
    for (const rel of d.releases) {
      const here = new Set();
      for (const m of rel.media || []) for (const t of m.tracks || []) {
        const name = tidy(t.title.replace(/\s*[-–]\s*(remaster(ed)?|mono|stereo|live|demo|take|version|mix|remix|single|edit|acoustic|instrumental|taylor's version|from the vault).*$/i, '').replace(/\s*\[.*?\]/g, ''));
        const k = nkey(name); if (!k || here.has(k)) continue; here.add(k);
        seen.set(k, [seen.get(k)?.[0] || name, (seen.get(k)?.[1] || 0) + 1]);
      }
    }
    if (off + 100 >= d['release-count'] || off >= 1500) break;
  }
  return [...seen.values()].filter(([n]) => !/medley|interview|dialogue|speech|^untitled|^intro$|^outro$/i.test(n)).sort((a, b) => b[1] - a[1]).map(([n, c]) => [n, c, []]);
}

// ---- Wikipedia "List of ..." pages: the pages linked from list rows and tables, ranked by how many Wikipedias have them. CC BY-SA.
const WP = {   // question: [list pages, words a linked page's title must not have]
  'A Thai dish': [['List of Thai dishes'], /cuisine|thailand|language|province|district|^list/i],
  'A Korean dish': [['List of Korean dishes'], /cuisine|korea|language|dynasty|^list/i],
  'A French dish': [['List of French dishes'], /cuisine|france|region|^list|department/i],
  'A Spanish dish': [['List of Spanish dishes'], /cuisine|spain|region|^list|province/i],
  'A Greek dish': [['List of Greek dishes'], /cuisine|greece|region|^list/i],
  'A dinosaur': [['List of dinosaur genera'], /^list|period|formation|epoch|^dinosaur$/i],
  'A famous poet': [['List of poets from the United States', 'List of English-language poets', 'List of poets'], /^list|poetry|literature|language|award/i],
  'A famous inventor': [['List of inventors'], /^list|invention|patent/i],
  'A Disney animated movie': [['List of Walt Disney Animation Studios films'], /^list|studios|company|walt disney$|renaissance|era/i],
  'A tool': [['List of hand tools', 'List of timber framing tools', 'List of woodworking tools'], /^list|tool$|tools$/i],
  'A kitchen item': [['List of food preparation utensils', 'List of cooking vessels'], /^list|utensil$|cookware$/i],
};
async function wikipedia(cat) {
  const [pages, bad] = WP[cat], titles = new Set();
  for (const p of pages) {
    const d = await get(`https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(p)}&prop=wikitext&format=json&formatversion=2&redirects=1`).catch(() => null);
    if (!d?.parse) { console.log('  no page:', p); continue }
    // only the first link of each list row ("* ...") or table row (the cell after "|-"): that's the thing itself;
    // later links in the row are ingredients, regions and so on
    let fresh = false;
    for (const line of d.parse.wikitext.split('\n')) {
      if (/^\s*\|-/.test(line)) { fresh = true; continue }
      const row = /^\s*[*#]/.test(line), cell = /^\s*[|!]/.test(line) && !/^\s*\|\s*(style|class|colspan|rowspan)=/.test(line) && !/^\s*\{?\|\}/.test(line);
      if (!row && !(cell && fresh)) continue;
      if (cell) fresh = false;
      const m = line.replace(/\[\[(File|Image|Category):[^\]]*\]\]/gi, '').match(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/);
      if (!m) continue;
      const t = m[1].trim(); if (/^(Template|Help|Wikipedia|wikt|w):/i.test(t) || bad.test(t)) continue; titles.add(t);
    }
  }
  // how many Wikipedias each page is in (a good measure of fame), from Wikidata
  const list = [...titles], rows = [];
  for (let i = 0; i < list.length; i += 50) {
    const d = await get(`https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(list.slice(i, i + 50).join('|'))}&prop=langlinkscount|pageprops|redirects&ppprop=disambiguation&redirects=1&format=json&formatversion=2`).catch(() => null);
    for (const p of d?.query?.pages || []) if (!p.missing && !p.pageprops) rows.push([tidy(p.title), p.langlinkscount || 0, (p.redirects || []).map(r => tidy(r.title)).filter(r => r.length <= 40).slice(0, 4)]);
    await wait(200);
  }
  const uniq = new Map(); for (const r of rows) if (!uniq.has(nkey(r[0])) && (!WP_KEEP[cat] || WP_KEEP[cat].test(r[0]))) uniq.set(nkey(r[0]), r);
  return [...uniq.values()].sort((a, b) => b[1] - a[1]);
}
// a pattern each answer must fit, for lists that link to other things too
const WP_KEEP = { 'A dinosaur': /^[A-Z][a-z]+(saurus|don|raptor|ops|mimus|nychus|ceratops|titan|venator|lophus|rex|pteryx|suchus|rhinus|cephale|phus|tops|nykus|odon|mimus|lestes|pelta|tholus|ia|ius|ax|osaurus|us|a|is|x|ensis)$/ };

// ---- GeoNames: cities with 15,000+ people, biggest first. CC BY. One download (cities15000.zip, about 3 MB).
const GEO = { 'A city in Canada': 'CA', 'A city in Australia': 'AU', 'A city in Italy': 'IT', 'A city in Germany': 'DE', 'A city in France': 'FR',
  'A city in Spain': 'ES', 'A city in Mexico': 'MX', 'A city in Brazil': 'BR', 'A city in India': 'IN', 'A city in China': 'CN', 'A city in the UK': 'GB' };
let geoRows = null;
async function geonames(cat) {
  if (!geoRows) {
    const zip = 'tools/raw/cities15000.zip';
    if (!fs.existsSync(zip)) fs.writeFileSync(zip, await get('https://download.geonames.org/export/dump/cities15000.zip', 'buffer'));
    const { execFileSync } = await import('node:child_process');
    geoRows = execFileSync('unzip', ['-p', zip, 'cities15000.txt'], { maxBuffer: 1 << 28 }).toString().split('\n').map(l => l.split('\t'));
  }
  const ok = s => /^[\p{Script=Latin} '’.-]+$/u.test(s) && s.length <= 40;
  // PPLX is a district of a bigger city (Brooklyn, Etobicoke), so those are left out
  return geoRows.filter(r => r[8] === GEO[cat] && /^PPL/.test(r[7] || '') && r[7] !== 'PPLX' && (ok(r[1]) || ok(r[2]))).sort((a, b) => +b[14] - +a[14])
    .map(r => { const name = ok(r[1]) ? r[1] : r[2]; return [name, +r[14], [r[2]].filter(n => n !== name && ok(n))] });
}

// ---- merge: mixes each file in OUT_DIR into the list of the same name in tools/raw, taking turns, so both sources' best come first
function merge(dir) {
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) {
    const add = JSON.parse(fs.readFileSync(`${dir}/${f}`)), to = `tools/raw/${f}`;
    const old = fs.existsSync(to) ? JSON.parse(fs.readFileSync(to)) : [], out = [], seen = new Set();
    for (let i = 0; i < Math.max(old.length, add.length); i++) for (const r of [old[i], add[i]]) if (r && !seen.has(nkey(r[0]))) { seen.add(nkey(r[0])); out.push(r) }
    fs.writeFileSync(to, JSON.stringify(out)); console.log(`${f}: ${old.length} + ${add.length} -> ${out.length}`);
  }
}

const [out, src, ...only] = process.argv.slice(2);
if (out === 'merge') merge(src);
else {
  const S = { gbif: [GBIF, gbif], musicbrainz: [MB, musicbrainz], wikipedia: [WP, wikipedia], geonames: [GEO, geonames] }[src];
  if (!S) { console.log('Usage: node tools/sources.mjs OUT_DIR gbif|musicbrainz|wikipedia|geonames ["question" ...]'); process.exit(1) }
  fs.mkdirSync(out, { recursive: true });
  for (const cat of Object.keys(S[0])) {
    if (only.length && !only.includes(cat)) continue;
    try {
      const rows = await S[1](cat); fs.writeFileSync(`${out}/${cat}.json`, JSON.stringify(rows));
      const show = rows.slice(0, 20).concat(rows.slice(rows.length / 2, rows.length / 2 + 6), rows.slice(-4)).map(r => r[0]);
      console.log(`${rows.length} ${cat} :: ${show.join(', ')}`);
    } catch (e) { console.log('FAILED', cat, String(e).slice(0, 150)) }
  }
}
