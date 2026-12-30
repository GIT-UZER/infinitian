// Island Hopper: the day's map and the car, with no graphics, so the page, the server and tools/hopper-days.mjs all share it.
// Everything comes from the date: same day, same map for everyone. No AI and no downloads are involved.
export const TPS = 120;          // physics steps a second; times are counted in steps
export const GHOST_EVERY = 12;   // a ghost is one snapshot every this many steps
export const GOAL_R = 7;
export const MAPS = 4;             // goes up when the map maker changes, so times from different maps never share a board
export const BOARD = MAPS + 'd';      // the letter goes up when the car drives differently, for the same reason

export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
export function hashStr(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return h >>> 0 }
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) };

function noise(seed) {
  const r = mulberry(seed), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]] }
  const perm = new Uint8Array(512), vals = new Float64Array(256);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; for (let i = 0; i < 256; i++) vals[i] = r();
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, xf = a * a * (3 - 2 * a), yf = b * b * (3 - 2 * b);
    const v = (i, j) => vals[perm[(xi + i & 255) + perm[yi + j & 255]]];
    return lerp(lerp(v(0, 0), v(1, 0), xf), lerp(v(0, 1), v(1, 1), xf), yf);
  };
  const fbm = (x, y, o) => { let s = 0, a = 1, n = 0; for (let i = 0; i < o; i++) { s += n2(x, y) * a; n += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 5.7 } return s / n };
  return { n2, fbm };
}

// ---------- the plan of a map: islands, the way through them, start and goal ----------
export const BIOMES = ['meadow', 'desert', 'snow', 'autumn', 'tropic'];
// the big themed worlds, each with a castle, fort, ice palace or temple the road runs straight through. A map can also be two of them: 'sands+frost'
export const WORLDS = ['sands', 'lava', 'frost', 'jungle'];
// a map's world in a link, a pool's name or a setting: one letter each, two for a mixed map, none for the old mix of looks
export const worldName = w => [...(w || '')].map(c => WORLDS.find(n => n[0] === c)).join('+');
const PAIRS = ['sf', 'fs', 'lj', 'jl', 'lf', 'fl', 'sj', 'js'];
export const mixOf = no => PAIRS[no % PAIRS.length];   // which two worlds a mixed map has comes from its number
// usually one of the four worlds, sometimes two, and now and then the old islands
export const anyWorld = x => x < .19 ? 's' : x < .38 ? 'l' : x < .57 ? 'f' : x < .76 ? 'j' : x < .88 ? 'm' : '';
export const NEWDAY = '2026-12-24';   // the first daily map with the big worlds
export const worldOf = day => { if (day < NEWDAY) return ''; const h = hashStr('hopper-world:' + day), w = anyWorld(h % 1000 / 1000); return w === 'm' ? mixOf(h >>> 12) : w };
export const daily = (day, variant = dayInfo(day).variant) => { const P = day >= SEEDDAY ? seeded6('Hopper ' + day, variant, undefined, day < ENDDAY) : plan(day, variant, '', worldName(worldOf(day))); P.old = day < ENDDAY; return P };
export const numbered = (level, no, w = '') => plan(no, 0, level, worldName(w === 'm' ? mixOf(no) : w));
export const KINDS = { dots: 'Hundreds of tiny islands', isles: 'Scattered islands', big: 'Big islands', mixed: 'Big and small islands' };
// ---------- maps from a seed: any words become one big number, and every part of the number decides one thing about the map ----------
// The theme isn't in the number: the same seed with another theme is the same map in other colours, with other things standing in the same places.
// days before ENDDAY are driven with the car they were made for, and keep their leaderboards
export const boardOf = day => /^\d{4}-\d\d-\d\d$/.test(day) && day < ENDDAY ? MAPS + 'c' : BOARD;
export const ENDDAY = '2026-12-31';   // from this daily map on, and on every map from a seed, a corkscrew is the way to the finish. Earlier days keep theirs in the middle, with their times
export const SEEDDAY = '2026-12-26';   // the first daily map from a seed (made by v6, further down)
export const SEEDV = 5;
export const GENES = [['shape', 6, 'Shape'], ['hills', 6, 'Hills'], ['land', 4, 'Big landform'], ['season', 2, 'Season'], ['road', 6, 'Road'], ['pieces', 6, 'Pieces'], ['nature', 6, 'Trees, rocks and flowers']];
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'], SHAPES = ['Round', 'Star', 'Clover', 'Square', 'Crescent', 'Ragged'], HILLS = ['Rolling', 'Sharp ridges', 'Terraces', 'Lonely knolls', 'Long waves'];
export const THEMES = { g: 'meadow', d: 'desert', t: 'tropic', u: 'dusk', s: 'sands', l: 'lava', f: 'frost', j: 'jungle' };
export const tidySeed = t => String(t ?? '').normalize('NFC').replace(/[^\p{L}\p{N}\p{P}\p{S} ]/gu, ' ').replace(/ +/g, ' ').trim().slice(0, 40).trim();
const stir = h => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ h >>> 16) >>> 0 };
export function dna(text, variant = 0) {
  const t = tidySeed(text).toLowerCase() + (variant ? '#' + variant : ''); let num = ''; for (let i = 0; i < 4; i++) num += String(stir(hashStr(i + ':hopper-seed:' + t)) % 1e9).padStart(9, '0');
  const G = { num, text: tidySeed(text), variant }; let at = 0; for (const [k, n] of GENES) { G[k] = +num.slice(at, at + n); at += n } return G;
}
// v6: the number also decides how hard the map is, its wonders and its shortcuts, so a seed is all there is to choose. 45 digits
export const GENES6 = [['level', 3, 'Difficulty'], ['shape', 6, 'Shape'], ['hills', 6, 'Hills'], ['land', 4, 'Big landform'], ['season', 2, 'Season and theme'], ['road', 6, 'Road'], ['wonders', 6, 'Wonders'], ['cuts', 3, 'Shortcuts'], ['pieces', 5, 'Pieces'], ['nature', 4, 'Trees, rocks and flowers']];
export function dna6(text, variant = 0) {
  const t = tidySeed(text).toLowerCase(), of = t => { let num = ''; for (let i = 0; i < 5; i++) num += String(stir(hashStr(i + ':hopper-six:' + t)) % 1e9).padStart(9, '0'); return num }, base = of(t);
  // another try at the same seed keeps how hard it is, its season and its theme
  const num = variant ? (o => base.slice(0, 3) + o.slice(3, 19) + base.slice(19, 21) + o.slice(21))(of(t + '#' + variant)) : base, G = { v: 6, num, text: tidySeed(text), variant }; let at = 0; for (const [k, n] of GENES6) { G[k] = +num.slice(at, at + n); at += n } G.lv = G.level < 260 ? 'e' : G.level < 540 ? 'n' : G.level < 790 ? 'h' : 'x'; return G;
}
export const seeded6 = (text, variant = 0, level, mid = false) => { const G = dna6(text, variant); G.mid = mid; const P = plan(text, variant, level || G.lv, themeOf(G), G); P.season = SEASONS[G.season % 4]; P.land5 = landOf(G); return P };
// the numbers handed out: any of three billion, each a map of its own
export const SEEDS6 = 3e9, number6 = (x = Math.random()) => String(Math.floor(x * SEEDS6));
// maps for parties, all driven beforehand by tools/hopper-six.mjs: which version of each seed, and how busy v6 maps usually are
export const POOL6 = '000000000000000020000000000000010000100300200000000000001000110000000001100110000000000001000000010001000000100000001000010000000100010000000000000000001010000000020001000000001000000000001000100000000000010001010010';
export const SPREAD6 = { e: [26.5, 34.4, 37.9, 41, 45, 49.5, 55.9, 61.2, 65.7, 70.3, 88.6], n: [31.6, 41.2, 46.6, 50.5, 61.4, 66, 70.4, 74.2, 81.9, 87.5, 106], h: [34, 43.6, 49.9, 54, 56.2, 60, 63.7, 70.1, 73.7, 83.4, 95.1], x: [26.1, 31, 32.7, 33.3, 35.3, 36.9, 38.3, 39.1, 41.6, 45.9, 47.4], p: [14.7, 24.4, 27.2, 29.5, 32, 34.9, 37.1, 39.1, 41.6, 45.8, 57.1] };
export const party6 = x => { let i = Math.floor(x * POOL6.length); while (POOL6[i] === '_') i = (i + 1) % POOL6.length; return i };
export const landOf = G => { const v = G.land % 100; return v < 34 ? 'cliff' : v < 68 ? 'mountain' : v < 80 ? 'crater' : 'none' };
export const LANDS = { cliff: 'A cliff in the middle', mountain: 'A big mountain', crater: 'A giant crater', none: 'None this time' };
export const themeOf = G => THEMES['gdtusflj'[(G.season / 4 | 0) % 8]];   // the theme a seed gets when nobody picks one
export const seeded = (text, level = '', theme = '', variant = 0) => { const G = dna(text, variant), P = plan(text, variant, level, THEMES[theme] || themeOf(G), G); P.season = SEASONS[G.season % 4]; P.land5 = landOf(G); return P };
// the seeds random mode and parties hand out: seven digits each
export const numberOf = (level, i) => String(1e6 + stir(hashStr(i + ':hopper-number:' + level)) % 9e6);
// seeds that are known to be finishable, one character each: which version of it
export const POOL5 = { e: '00000100010000000000001010020000210000000000100010000000100001000100000000000001000100100100000000000000010000001000000000010000000000000000000010000000000010000001110100001000000010000110000001000110', n: '06110000012000310202010208113001022463210320020033020032210113022101020031000100201300001001000122110003200101300013000030021010001030404101112011020000012101010030262101000310031000002100011100124000', h: '40110000000110001100212000101410100011121100000001110700110010010010510000000540110052400100264032402101010100010100112010100201000120302020001001040100212000011030113220010001200000000000211100020101', x: '00000000010000000000000000000000001000000100000000000000001000000000000001000000000100000000000000000010000000000000000000000000000000000000000000000000000000000001000001000000000000000000000000010000', p: '01002200001000000000000000010000000101000000000000200000010200000000010000000001100100000000000100000000210100001000001110000101100000001000000010100100030001000000100010000001100000000112000100000000' };
export const SCORES5 = { e: '282m2r0n0q2e1x1r2o0a1h171s1a281y0j1p072n081m041u2c0y0c251e0f2f251m200k0q0o0x1j06222h0w0f0c232017292i230o2j07070g1421010i0r2n2j0j1v2j1x2h1x1e0n092i0k2110102o081k27230c282h2n111a0u161r192k101i10031c1l102k1j1y2j2a130j2i1p0f070z0r0r0j2b1m1o0o1u2s1i130a171a1k0k221o070o13272h0j0t250m0a190a0y0o071021171x1j1d0r040t17132j2h2m182g1w2b1x1w0a0n1t03111d1k102k050j1z0b2b1e2d170v2c0o1b1j27092m1s291i1f291o0h1v1c0f', n: '210n2f1i16111o060u1u2a1n1r0k0a1w0f0g1x0w112i0a2d1o0p03152i1k1o262j2n1p1e192n06111i0a012l162j2f0z0e0l0d0x0s0k1a28240z2s0c0y0i1m1d2g1a0r090a0v0e0x0e2807170h281i2j0z1b2p1b231r202h051k2g2e2b1a202f0h1l2i0p2a1t0q101y0s1i0c2r240j0a1r011h2n1008260t250d0y1q0k0z2k0718101b1z0q2m201p1e1p231y011d1l1n1409071v2k062a282m2j201f0q0n0c0n091e0q220k1o1q23081b1l1o191f0m282a1y12201i2e2j2p0x1b0u0y062c020b0e0s2928171p2d2r', h: '2d111s1w290q091o0g281s090j231u0n2614160k271x0g29052e2j2i0z151e140p2d0c180p0k0i12230n1w0c0g221c2n140s0l1d1m1s1g2l2h2b2n1y0u1h2c2h280u2o102s160g190z1f182d2a0k0m0d1i1y1g210p1h2o0b081d0s190a1n0m1z232q0g1c2r1e2l21122a1i132k1l0d0h070205181q0q140o0u071t0z1v03050r05201t0j151m150w2d1l2r04141w2b0o081l2j062j1312260f2r1j011s2q1u1z0b0w1s2c220l2f1g2l101s1a09051b2a1a1w26240k0p131g2i0a112g1d2l2l022p1v1g1z2705200k', x: '2l0o2i2i0o231q0v0f1h1a262i1i121e021e0v142n1e291l2i170w0s0i0e1l1w23250j0q021z0v2i0t130m222d0d25252p1q0j162i0g091s0a0y240l2n2l141o081x1b0y1l2i2o2k2c1e0p1y2c0z2i0a1a0w072m0n2d1z1r122n1d1h0y1v0m0r1h1s0h1g010c150j2f2g12120f1v1c0a2n091n0j250g0d2d06131b0u1o1k080i0y1f1d0k1o182o20191y0n2e2k0l042s151p2j2f030s1w280m0u2c0b1m2c2c052115190f1y0y030p03210h071s0g0r1c2i2908151u1f09141r1t1q1w1i272j1e1l2510080r282f2i', p: '20191016090j0x2j2d1d0z210j1x0i2s1c0d1f1x1d1v1v2d220i072l2d2j1e1y270p0v0v2m1g1f110g0a16241u081d0j0u1w1n0e2k2e0t1w2601160914230a2p1w0m2o0z141x1r271p1e1b0l2g060x0x290c1d2j1t071m0b0n0x2o1w2j0e242m030n22260u2l0w2m20170p0a1f0u1g2c0m040o1q0728281w1a1t1g292s0k1v1z0c0x110a2r080g070o092j040r291529140j2a2n1i1o190q1g0w1m1y0u2e1d1e2k081h29082e1d2f0h2i0t0u0u0q231k07251y282e260c0t17061o07240x1t111j1b1g2a0j2c2j0s' };
export const DAYS6 = '00mi00br00q700bo00rj00lb10eh00g1009b10fq00f010h500ty00b600bd00go30oy00m200g600cq00jp00d000h200ly00m410rs10ru00j300cb30cn10mk00fr00gu00ro00qd00le00nr00r400js00en00er00rb10i320x600eb10f100cj10jk00os10qs00mu00q700vw00ff00nb00m710cg20qw00f600or10p600rs00p600o600g420br30co00bi00g700p6008j00g800lk00cf10ra10dl00eo10dc00d720dp00jh00c900cx00l400gg00pd10vz20lv00pk00rk00c800lb10on20tr10py00kg00uf00cz10fd00og00lj00a600z000oi00r800em00kq00fi00ee00rk00dw00l500lt00dv20n810lm10e300br10jn00ew10gj00lh00lc10n600of00ey20tw10ss00ih00bc00jh00n510nd00dc00bc00eg00jz00h800o300fj00bi10tw10vh00l220lq00np00jw10ey00dy00dh00hd00lh00da00nd00ie00l400po10go10z100p200e600d000ih00u700bo00g100gs00nu00sv00mv00ug00fh00kw00fe10av10m420ly00bj20dx00ki00jv10sx00qd00w510m500mg10g300fn10ku00hm00ln00pd00er00l300hz10hj20dk209n00l310p700n300pa00dr10f910p700en00dj20x800mq10kv00mc00bv00eg00o900hc10hi00hj00lm00ch00lm00cl00ib20my00av00gh00no00q810mw00u510iy00di00i510jc00k500kl00cp00hj00f000cq00en00t000i310u710k100hv20ca00qd00jh00qb00qt00l400mw00dj00g600h600gz00ds00ds00h400eo00j800uf00m320qb00i200mo00oe00i800i700ht00mc00sb10bw00fd00if00ev00ie10a800fa00gr10li00o930rb00b000dv00dp20nj00eh00hm00ti00xh10ea009k00eo00bv00n700jz00te00ui10q310ew00l230ld20st00pu00l910rz00bt20ho00x100my00pd30p700im40n110k200cw00gh20gz00mk00bh00fg00n700o800no00dw00m100nr00im00gk10f020sy00f400hi20gl30n710c910mz10nl00pk30vj00hr00lg00jy00qc00hf00dq10lr00og00c600c400cm00pg00hf00db00fm10rn00ku00fs00od00k210mw00gt00ki10k700pf00f620c600p230ou00g400j000dd10mo20bm00b000aq40h800cs00gj00ca10mi00jc00or10ep00cf00ps20hg10l610k910ii00nc30ng00kk00dn10fb00dt00fe10q600m500m930sw00fv10e900iy00le00qj10hu10jy10cp00a400dv00md20sw10yc00a000k100lu00ei20mf00l300gk00m300gu00y610b800ta00j200xy00fc00co00d610kj00vp00er00j300ch00my00bf10dz10fp10eu00iz20to10f800j910iq00jj00ix00lg30md00n500dm00js00mn00q700by00kg00eq00pp10me00ft00ed00i410db10hl00f500m710cs00dp00lf00qz10kn00e400bx00iw00mx00hn00j300dl00ly00wz00h600gs00gz10pi00mo20wh00p400cg00mk00w100oe00qb00o800me00ut00ps00c300b300pg00lj10bf00bt00c800qq10sg20mh00cu00ou00gt00bj10h900ek00ds011m20mh00c3008q00re00mi00el20c300e940dg10c500kk00ew20l800en00km00xa10vt10dg20fx10h100gb20kr00bc10gq00pq00eh00ip00ei00rt00l300bg00f500j010mn00lg10du20oh00qu00uk00nh00ax10p330eb10mo00gv10kb00j400q410fo00ef00ly20g100go00fl00dz00gg00gu00ok00vf00ti00fh00fk00k110et00ga10b300kq00ld30kk10d300c500s800lz10hy00lq00aw00ic00de00wl00v120na00ce30it00hh00du00jh00n900bi009h10ea00nd10uq00fm009v00td00pn00sx00ok10ib00f800hk00kn00d200pw109y00lt00h910k820hz20bz00cr00p020n300cp00jo10i910gx00br00nv10jt00e600cl10dz00px00ew10mp10ie00s500p700qq20lw00ce00eu10b500lo10pp00s000f100nz00e110eg00dd00na00jy00mg10hr00ij00hb00h000fv10cy00i400ej20u420kt00i900lo00qn00q600tm10lw30h810e800fy00or10dw00hf10su20p000bx30ny10fo00ql00nj00dv10nt10o310kq009q00ci10dk00nq00bc00wb00u600mo00ca00e010hc00fp10pm00my00gs00jj00pl10nl00ie10iw00k520gu00ep00b100kx10ml00aq10mh00oe30hs00i600di00bb00va00qx00st';
export const genesOf = P => { const G = P.G; let at = 0; const say = { shape: SHAPES[G.shape % 6] + ' islands', hills: HILLS[G.hills % 5], land: LANDS[P.isl.some(i => i.big) ? P.land5 : 'none'], season: P.season[0].toUpperCase() + P.season.slice(1), road: P.ways.length - 1 ? `${P.ways.length - 1} side road${P.ways.length > 2 ? 's' : ''}` : 'One road' }; if (G.v === 6) { say.level = { e: 'Easy', n: 'Normal', h: 'Hard', x: 'Extreme' }[P.level] || ''; say.wonders = P.isl.filter(i => i.set).map(i => WONDERS[i.set.kind]).join(' and ') || 'None' } return (G.v === 6 ? GENES6 : GENES).map(([k, n, name]) => { const d = G.num.slice(at, at + n); at += n; return [k, d, name, say[k] || ''] }) };
export const mapOf = (level, i, theme) => { const n = POOL5[level].length; let k = i % n; while (POOL5[level][k] === '_') k = (k + 1) % n; return seeded(numberOf(level, k), level === 'd' ? '' : level, theme, parseInt(POOL5[level][k], 36)) };
export const seedLike = (level, want, x) => { const l = [...POOL5[level]].map((c, i) => [c === '_' ? 1e9 : want === null ? 0 : Math.abs(parseInt(SCORES5[level].slice(i * 2, i * 2 + 2), 36) - want), i]).filter(a => a[0] < 1e9).sort((a, b) => a[0] - b[0] || a[1] - b[1]); return l[Math.floor(x * (want === null ? l.length : 12))][1] };
export const known5 = (text, level) => { const t = tidySeed(text).toLowerCase(), p = POOL5[level] || ''; for (let i = 0; i < p.length; i++) if (p[i] !== '_' && numberOf(level, i).toLowerCase() === t) return parseInt(p[i], 36); return -1 };

// level: '' for the daily map, 'e' easy, 'n' normal, 'h' hard, 'x' extreme, 'p' the shorter ones for a party
// gap: metres of water between islands; size: how big islands are; hill: how high; steep: the steepest road; bridge: how often a gap gets one;
// far: how long the way is; kinds: where scattered islands end and big ones begin
const NORMAL = { gap: [9, 19], size: 1, hill: 1, steep: .6, bridge: .17, kinds: [.42, .72] };
const LEVELS = { e: { gap: [7, 11.5], size: 1.2, hill: .5, steep: .32, bridge: .4, far: [620, 1200], kinds: [.2, .62] }, h: { gap: [12, 21], size: .85, hill: 1.3, steep: .62, bridge: .04, far: [1100, 2500], kinds: [.56, .74] } };
const levelOf = l => LEVELS[l] || NORMAL;
export function plan(day, variant = 0, level = '', world = '', G = null) {
  const seed = G ? G.num.slice(0, 9) | 0 : hashStr('island-hopper:' + level + day + ':' + variant + (world && ':' + world)), themes = world ? world.split('+') : null, rnd = (a, b) => a + r() * (b - a); let r = mulberry(G ? stir(G.shape + 1) : seed);
  const k = r(), V = levelOf(level), [ga, gb] = V.gap, dots = level === 'x', kind = dots ? 'dots' : k < V.kinds[0] ? 'isles' : k < V.kinds[1] ? 'big' : 'mixed', look = dots ? (r() < .55 ? 'dusk' : BIOMES[r() * BIOMES.length | 0]) : BIOMES[r() * BIOMES.length | 0];
  const biome = themes ? themes[0] : look, forts = themes && !dots && (!G || G.land % 7 < 4), lone = G && !dots && landOf(G) !== 'none' ? (G.land / 100 | 0) % 2 ? 3 : 1 : 0;
  const target = dots ? 520 + r() * 420 : V.far ? rnd(...V.far) : level === 'p' ? 650 + r() * 450 : 900 + Math.pow(r(), 1.2) * 1900;   // how far it is: some days a sprint, some days a journey
  const size = () => dots ? rnd(14, 24) : V.size * (kind === 'isles' ? rnd(34, 66) : kind === 'big' ? rnd(125, 205) : r() < .45 ? rnd(110, 170) : rnd(34, 64));
  const six = G?.v === 6, WS = six ? pickWonders(G, level) : null, end = WS?.end, far = WS ? Math.max(Math.max(0, ...WS.keys()) + 2, level === 'p' ? 0 : 8) : 0, castle = WS && [...WS.values()].some(w => w.kind === 'castle'); const isl = [], hook = six ? hooks(G, dots) : null; let a = rnd(0, 6.283), len = 0;
  const r0 = dots ? 30 : kind === 'isles' ? 44 : 75;
  isl.push({ x: -Math.sin(a) * r0 * .5, z: -Math.cos(a) * r0 * .5, r: r0, e: 3.2, main: true, a });
  while ((len < target || isl.length < far) && isl.length < 40) {
    const p = isl[isl.length - 1]; let ok = null;
    for (let t = 0; t < 14 && !ok; t++) {
      const set = WS?.get(isl.length), fort = forts && !set && !castle && (isl.length === 2 || isl.length === 5) && !(six && isl.length === 2), na = p.fort || p.set ? p.a + rnd(-1, 1) * t * .02 : hook && t < 9 && hook[isl.length] ? p.a + hook[isl.length] * rnd(.72, 1.12) : p.a + rnd(-1, 1) * (.75 + t * .06), rr = set ? set.need : fort ? rnd(74, 98) : lone && isl.length === lone ? rnd(104, 142) : size(), d = p.r + rr + (dots ? rnd(6, 11) : rnd(ga, gb)), x = p.x - Math.sin(na) * d, z = p.z - Math.cos(na) * d;
      if (isl.every((q, i) => i === isl.length - 1 || Math.hypot(q.x - x, q.z - z) > q.r + rr + (dots ? 7 : 34))) ok = { x, z, r: rr, e: clamp(p.e + rnd(-1.4, 1.4), 2.6, 6.5), main: true, a: na, fort }; if (ok && set) ok.set = set;
    }
    if (!ok) break;
    p.out = ok.a; len += Math.hypot(ok.x - p.x, ok.z - p.z); isl.push(ok);
  }
  // a corkscrew is the last island: nothing else comes near it, so the only way to the finish is up and around
  if (end) { if (isl.at(-1).set) delete isl.at(-1).set; for (let t = 0; t < 40; t++) { const p = isl.at(-1), na = p.a + rnd(-1, 1) * (.3 + t * .05), rr = end.need, d = p.r + rr + (dots ? rnd(6, 11) : rnd(ga, gb)), x = p.x - Math.sin(na) * d, z = p.z - Math.cos(na) * d; if (!isl.every((q, i) => i === isl.length - 1 || Math.hypot(q.x - x, q.z - z) > q.r + rr + ALONE)) continue; p.out = na; isl.push({ x, z, r: rr, e: clamp(p.e + rnd(-1.4, 1.4), 2.6, 6.5), main: true, a: na, set: end }); break } }
  const main = isl.length, last = isl[main - 1], lonely = (x, z, R) => !last.set?.end || Math.hypot(last.x - x, last.z - z) > last.r + R + ALONE; if (last.set && !last.set.end) delete last.set; if (G) r = mulberry(stir(G.road + 2e6));   // from here on it's the road's part of the number
  // side routes: chains of islands that leave the main way and join it again further on, with roads of their own
  const sides = [], ang = (p, q) => Math.atan2(-(q.x - p.x), -(q.z - p.z)), dist = (p, q) => Math.hypot(q.x - p.x, q.z - p.z);
  const ssize = () => dots ? rnd(13, 23) : kind === 'isles' ? rnd(28, 54) : kind === 'big' ? rnd(48, 105) : rnd(30, 82);
  for (let i = 0; i < main - 2 && sides.length < 5;) {
    if (isl[i].fort || isl[i].set) { i++; continue }
    let got = null, j = 0;
    for (let t = 0; t < 90 && !got; t++) {
      j = Math.min(main - 1, i + 2 + (r() * 3 | 0)); if (isl[j].fort || isl[j].set || level === 'x' && isl.slice(i, j).some(q => q.set) || isl.slice(i, j).some(q => q.set?.kind === 'loop')) continue; const T = isl[j], s = t & 1 ? 1 : -1, ch = []; let c = isl[i], len = 0, way = 0; for (let k = i; k < j; k++) way += dist(isl[k], isl[k + 1]);
      for (let q = 0; q < 9; q++) {
        const g = dist(c, T) - c.r - T.r, aT = ang(c, T); if (ch.length && g >= 7 && g <= 20) { len += dist(c, T); if (len > way * .62 && len < way * 1.4) got = ch; break } if (g < 7) break;
        let rr = ssize(), a = aT + s * (ch.length ? rnd(-.15, .75) : rnd(.6, 1.4)), gap = dots ? rnd(6, 11) : rnd(ga, gb - 1); if (ch.length && g < 2 * rr + 40) { gap = Math.min(13, g * .2); rr = (g - 2 * gap) / 2; a = aT; if (rr < (dots ? 12 : 18)) break }
        const d = c.r + rr + gap, n = { x: c.x - Math.sin(a) * d, z: c.z - Math.cos(a) * d, r: rr, e: clamp(c.e + rnd(-1.2, 1.2), 2.6, 6.5), a };
        if (!lonely(n.x, n.z, rr) || !isl.every(o => o === c || dist(o, n) > o.r + rr + (o === T ? 7 : dots ? 6 : 15)) || !ch.every(o => o === c || dist(o, n) > o.r + rr + (dots ? 6 : 15))) break;
        len += dist(c, n); ch.push(n); c = n;
      }
    }
    if (got) { const from = isl.length; isl.push(...got); sides.push({ i, j, seq: [...Array(i + 1).keys(), ...got.map((_, k) => from + k), ...Array.from({ length: main - j }, (_, k) => j + k)] }); i = r() < .5 ? j - 1 : j } else i++;
  }
  const roads = isl.length, cutsPlan = six ? pickCuts(G, isl, main, sides, level) : null, planned = isl.length;
  // small extra islands, for shortcuts only some people will spot
  for (let i = 0, want = Math.ceil(main * (kind === 'big' ? 1.5 : .9)); i < want * 6 && isl.length < planned + want; i++) {
    const p = isl[r() * roads | 0], rr = rnd(16, 38), an = rnd(0, 6.283), d = p.r + rr + rnd(9, 18), x = p.x - Math.sin(an) * d, z = p.z - Math.cos(an) * d;
    if (lonely(x, z, rr) && isl.every(q => Math.hypot(q.x - x, q.z - z) > q.r + rr + 7)) isl.push({ x, z, r: rr, e: clamp(p.e + rnd(-1, 1.5), 2.6, 7), a: an });
  }
  // extreme maps: tiny islands everywhere, so you pick your own way, and a few mountains out at sea
  if (dots) for (let t = 0, n = 0; t < 2600 && n < 170; t++) {
    const p = isl[r() * isl.length | 0], big = n < 3, rr = big ? rnd(46, 72) : rnd(9, 19), an = rnd(0, 6.283), d = p.r + rr + (big ? rnd(30, 60) : rnd(6, 13)), x = p.x - Math.sin(an) * d, z = p.z - Math.cos(an) * d;
    if (lonely(x, z, rr) && isl.every(q => { const e = Math.hypot(q.x - x, q.z - z); return e > q.r + rr + (big ? 14 : 5.5) }) && Math.hypot(x, z) > rr + 8) { isl.push({ x, z, r: rr, e: clamp(p.e + rnd(-1, 1.2), 2.6, 7), a: an }); n++ }
  }
  const [ex, ez] = last.set ? spotOf(last)(0, last.set.end) : [], goal = last.set ? { x: ex, z: ez } : { x: last.x - Math.sin(last.a) * last.r * .3, z: last.z - Math.cos(last.a) * last.r * .3 };
  // the way: control points, straight where it crosses water, wandering across the bigger islands
  for (const p of isl) { p.mid = rnd(-.5, .5) * p.r; if (p.fort || p.set) p.mid = 0 }
  // the big landform goes on the biggest island in the middle of the way, and the road goes around it
  let big = -1; if (lone) { for (let i = 1; i < main - 1; i++) if (!isl[i].fort && !isl[i].set && isl[i].r > 88 && (big < 0 || isl[i].r > isl[big].r)) big = i; if (big > 0) { const p = isl[big]; p.big = landOf(G); if (p.big !== 'cliff') p.mid = (G.land & 1 ? 1 : -1) * p.r * .46 } }
  // two worlds on one map: the second one starts about halfway
  if (themes) isl.forEach((p, i) => { let q = i; if (i >= main) { let d = 1e9; for (let k = 0; k < main; k++) { const e = dist(isl[k], p) - isl[k].r; if (e < d) { d = e; q = k } } } p.b = themes[1] && q >= Math.ceil(main / 2) ? 1 : 0 });
  const wayOf = seq => through(isl, seq, goal);
  const ways = [wayOf([...Array(main).keys()]), ...sides.map(q => wayOf(q.seq))], path = ways[0];
  const yaw = Math.atan2(-(path[4][0]), -(path[4][1]));
  if (G) for (const [q, seq] of [[...Array(main).keys()], ...sides.map(q => q.seq)].entries()) seq.forEach((k, i) => { const p = isl[k], d = p.doors ||= []; if (i) { const A = ang(isl[seq[i - 1]], p); d.push(Math.atan2(Math.cos(A), Math.sin(A))) } if (i < seq.length - 1) { const O = ang(p, isl[seq[i + 1]]); d.push(Math.atan2(-Math.cos(O), -Math.sin(O))) } if (p.r > 55) d.push(Math.atan2(-Math.sin(p.a) * p.mid, Math.cos(p.a) * p.mid)) });
  return { ...(six ? { cutsPlan, bad: isl.filter(q => q.set).length < WS.size + !!end } : {}), G, day, variant, seed, kind, biome, themes: themes || [biome], world, isl, main, roads, goal, path, ways, yaw, level, rnd: r };
}

// a road from the start through these islands to the goal
function through(isl, seq, goal) {
  const ang = (p, q) => Math.atan2(-(q.x - p.x), -(q.z - p.z));
  let cp = [[0, 0]]; const m = seq.length, runs = [];
  for (let i = 0; i < m; i++) {
    const p = isl[seq[i]], A = i ? ang(isl[seq[i - 1]], p) : 0, O = i < m - 1 ? ang(p, isl[seq[i + 1]]) : 0, ld = p.set?.end ? 4 : Math.min(20, p.r * .5);   // the ramp of a last corkscrew starts just inside its island
    if (i) cp.push([p.x + Math.sin(A) * p.r, p.z + Math.cos(A) * p.r], [p.x + Math.sin(A) * (p.r - ld), p.z + Math.cos(A) * (p.r - ld)]);
    if (p.set && i && (i < m - 1 || p.set.end)) { const at = spotOf(p), W = p.set.way; cp.push(at(W[0][0], W[0][1])); runs.push(cp, [seq[i], W.map(q => [...at(q[0], q[1]), q[2], q[3]])]); cp = [at(W.at(-1)[0], W.at(-1)[1])] }
    else if (p.r > 55 && i && i < m - 1) cp.push([p.x + Math.cos(p.a) * p.mid, p.z - Math.sin(p.a) * p.mid]);
    if (i < m - 1) cp.push([p.x - Math.sin(O) * (p.r - ld), p.z - Math.cos(O) * (p.r - ld)], [p.x - Math.sin(O) * p.r, p.z - Math.cos(O) * p.r]);
  }
  cp.push([goal.x, goal.z]); runs.push(cp);
  const path = []; let px = null, pz = 0; if (runs.length > 1) path.way = [];
  for (const run of runs) if (typeof run[0] === 'number') for (const [x, z, h, how] of run[1]) { if (px !== null && Math.hypot(x - px, z - pz) < .7) continue; path.way[path.length] = [how, h, run[0]]; path.push([x, z]); px = x; pz = z } else { const cp = run; for (let i = 0; i < cp.length - 1; i++) {
    const A = cp[Math.max(0, i - 1)], B = cp[i], C = cp[i + 1], D = cp[Math.min(cp.length - 1, i + 2)], n = Math.max(2, Math.ceil(Math.hypot(C[0] - B[0], C[1] - B[1]) / 1.5));
    // tangents scaled by the distance, so uneven points don't make loops
    const L = Math.hypot(C[0] - B[0], C[1] - B[1]), tan = (P, Q) => { const d = Math.hypot(Q[0] - P[0], Q[1] - P[1]) || 1; return [(Q[0] - P[0]) / d * L, (Q[1] - P[1]) / d * L] }, t1 = tan(A, C), t2 = tan(B, D);
    for (let j = 0; j < n; j++) {
      const t = j / n, t2_ = t * t, t3 = t2_ * t, h = [2 * t3 - 3 * t2_ + 1, t3 - 2 * t2_ + t, -2 * t3 + 3 * t2_, t3 - t2_];
      const x = h[0] * B[0] + h[1] * t1[0] + h[2] * C[0] + h[3] * t2[0], z = h[0] * B[1] + h[1] * t1[1] + h[2] * C[1] + h[3] * t2[1];
      if (px === null || Math.hypot(x - px, z - pz) >= 1.5) { path.push([x, z]); px = x; pz = z }
    }
  } }
  path.push([goal.x, goal.z]); return path;
}

// ---------- maps made by players in the editor (hopper-edit.js) ----------
// {b: look, s: seed, i: [[x, z, radius, hills 0-3], ...], n: how many of those the road goes through, in order, t: [[thing, x, z, turn], ...]}
export const THINGS = ['ramp', 'house', 'barn', 'mill', 'light', 'tower', 'tent', 'oak', 'pine', 'palm', 'cactus', 'rock', 'well', 'hay', 'snowman'];
export const LOOKS = [...BIOMES, 'dusk', ...WORLDS], GAP = [6, 42];
// a design with everything out of bounds taken out, or null when it isn't one. The server uses this too, so nothing odd is ever stored
export function tidy(d) {
  const num = (v, a, b, q = 10) => typeof v === 'number' && v >= a && v <= b ? Math.round(v * q) / q : NaN;
  if (!d || !LOOKS.includes(d.b) || !Array.isArray(d.i) || d.i.length < 2 || d.i.length > 40 || !Number.isInteger(d.n) || d.n < 2 || d.n > d.i.length || !Array.isArray(d.t) || d.t.length > 80) return null;
  const i = d.i.map(a => Array.isArray(a) ? [num(a[0], -1900, 1900), num(a[1], -1900, 1900), num(a[2], 14, 180), num(a[3], 0, 3, 1)] : [NaN]), t = d.t.map(a => Array.isArray(a) && THINGS.includes(a[0]) ? [a[0], num(a[1], -2000, 2000), num(a[2], -2000, 2000), num(a[3], -7, 7, 100)] : [NaN]);
  if (i.flat().some(Number.isNaN) || t.some(a => a.length < 4 || a.slice(1).some(Number.isNaN))) return null;
  return { b: d.b, s: (d.s >>> 0) % 1e9, i, n: d.n, t };
}
// what still has to change before a design can be driven: [the island, why]
export function trouble(d) {
  const out = [], gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) - a[2] - b[2]; let area = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  d.i.forEach((p, k) => { area += p[2] * p[2] * 3.14; x0 = Math.min(x0, p[0] - p[2]); x1 = Math.max(x1, p[0] + p[2]); z0 = Math.min(z0, p[1] - p[2]); z1 = Math.max(z1, p[1] + p[2]);
    for (let q = 0; q < k; q++) if (gap(p, d.i[q]) < GAP[0] - .2) out.push([k, 'Two islands are too close together.']); if (k && k < d.n && gap(p, d.i[k - 1]) > GAP[1] + .2) out.push([k, "There's too much water between two islands on the road."]) });
  if (d.i[0][2] < 28) out.push([0, 'The first island has to be bigger, so there is room for the start.']); if (d.i[d.n - 1][2] < 20) out.push([d.n - 1, 'The last island has to be bigger, so there is room for the goal.']);
  if (area > 520000) out.push([-1, "That's too much land. Make some islands smaller."]); if ((x1 - x0 + 60) * (z1 - z0 + 60) > 3.6e6) out.push([-1, 'The islands are spread too far apart.']);
  return out;
}
export function custom(d) {
  const [a, b] = d.i, yaw = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])), ox = a[0] + Math.sin(yaw) * a[2] * .5, oz = a[1] + Math.cos(yaw) * a[2] * .5, r = mulberry(d.s ^ 0x77f1), rnd = (p, q) => p + r() * (q - p);   // the start is the middle of the world
  const isl = d.i.map(([x, z, R, up], k) => ({ x: x - ox, z: z - oz, r: R, e: rnd(3, 4.8), up, main: k < d.n, a: yaw })), main = d.n;
  for (let k = 1; k < main; k++) isl[k].a = Math.atan2(-(isl[k].x - isl[k - 1].x), -(isl[k].z - isl[k - 1].z)); for (const p of isl) p.mid = rnd(-.45, .45) * p.r;
  const last = isl[main - 1], goal = { x: last.x - Math.sin(last.a) * last.r * .3, z: last.z - Math.cos(last.a) * last.r * .3 }, path = through(isl, [...Array(main).keys()], goal);
  return { day: 'made', variant: 0, seed: d.s, kind: 'isles', biome: d.b, themes: [d.b], isl, main, roads: isl.length, goal, path, ways: [path], yaw: Math.atan2(-path[4][0], -path[4][1]), level: 'c', rnd: r, ox, oz, extra: d.t.map(([k, x, z, t]) => [k, x - ox, z - oz, t]) };
}

// ---------- the ground ----------
export const STEP = 3;
export const GRASS = 0, SAND = 1, ROAD = 2, ROCK = 3, ICE = 4, MUD = 5, WOOD = 6;
// how each kind of ground drives: [grip, drag, engine]
const FEEL = [[1, .16, 1], [.72, .42, .88], [1.12, .05, 1.08], [1.05, .12, 1], [.38, .03, .8], [.62, .75, .8], [1.05, .05, 1.05]];
export const GROUNDS = ['Grass', 'Sand', 'Dirt road', 'Rock', 'Ice', 'Mud', 'Wood'];

// a generator, so a slow computer can build the map in small steps behind the loading screen
export function* build(P) {
  const G = P.G; let r = mulberry(G ? stir(G.hills + 4e6) : P.seed ^ 0x9e3779b9); const { n2, fbm } = noise(G ? stir(G.hills + 5e6) : P.seed ^ 0x51ab), rnd = (a, b) => a + r() * (b - a), { isl, path } = P, V = levelOf(P.level);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const i of isl) { x0 = Math.min(x0, i.x - i.r * 1.3); x1 = Math.max(x1, i.x + i.r * 1.3); z0 = Math.min(z0, i.z - i.r * 1.3); z1 = Math.max(z1, i.z + i.r * 1.3) }
  x0 = Math.floor(x0 / STEP - 6) * STEP; z0 = Math.floor(z0 / STEP - 6) * STEP;
  const NX = Math.ceil((x1 - x0) / STEP) + 7, NZ = Math.ceil((z1 - z0) / STEP) + 7, N = NX * NZ;
  const H = new Float32Array(N).fill(-9), IN = new Float32Array(N).fill(-99), SF = new Uint8Array(N), RD = new Float32Array(N).fill(99), BI = new Uint8Array(N), theme = i => P.themes[i.b | 0];
  for (const i of isl) { i.hill = i.r > 100 ? rnd(36, 66) : i.r > 55 ? rnd(24, 42) : i.r > 30 ? rnd(12, 26) : rnd(2, 9); i.hill *= V.hill; i.flat = r() < .1; if (i.up !== undefined) { i.hill *= [.12, .55, 1, 1.5][i.up]; i.flat = false } if (i.fort) { i.hill *= .5; i.flat = false } if (i.set) { i.hill *= .3; i.y = i.e + 2.4 } if (i.stone) i.hill = 1; if (G) { i.hill *= .55 + (G.hills % 997) / 997 * .85; if (i.big) i.hill *= i.big === 'cliff' ? .4 : .5 } }
  const style = G ? G.hills % 5 : 0, shape = G ? G.shape % 6 : 0;
  // inside: metres from the shore, wobbled so no island is a circle
  const inside = (i, x, z) => (shape && i.r > 30 && !i.set && i !== isl[0] && i !== isl[P.main - 1] ? i.r * rim(i, Math.atan2(z - i.z, x - i.x), shape) : i.r) - Math.hypot(x - i.x, z - i.z) - (fbm(x * .03 + 9, z * .03 + 4, 3) - .5) * Math.min(i.set ? 16 : i.stone ? 5 : 34, i.r * .75);
  for (const i of isl) {
    const T = theme(i), R = i.r * 1.3 + 9, a0 = Math.max(0, Math.floor((i.x - R - x0) / STEP)), a1 = Math.min(NX - 1, Math.ceil((i.x + R - x0) / STEP)), b0 = Math.max(0, Math.floor((i.z - R - z0) / STEP)), b1 = Math.min(NZ - 1, Math.ceil((i.z + R - z0) / STEP));
    for (let b = b0; b <= b1; b++) {
      for (let a = a0; a <= a1; a++) {
        const x = x0 + a * STEP, z = z0 + b * STEP, t = inside(i, x, z), k = b * NX + a; if (t < -9) continue;
        const up = smooth((t - 9) / Math.min(48, i.r * .7)), hill = i.flat ? .25 : 1;
        let h = -9 + (9 + i.e) * smooth((t + 5) / 8) + up * hill * i.hill * (style ? swell(style, fbm(x * .0155 + 31, z * .0155 + 8, 4), x, z) : Math.pow(fbm(x * .0155 + 31, z * .0155 + 8, 4), 1.7) * 1.75) + smooth(t / 12) * (n2(x * .09, z * .09) - .5) * 1.1;
        if (G) { if (i.big) h = bigLand(i, x, z, t, h, n2, fbm, P) } else if (T === 'sands') h += up * (1 - Math.abs(Math.sin(x * .052 + z * .021 + fbm(x * .012, z * .012, 2) * 7))) * 5.5;   // dunes
        else if (T === 'lava') h += up * Math.abs(n2(x * .05 + 80, z * .05) - .5) * 9;   // jagged rock
        if (h > H[k]) H[k] = h; if (t > IN[k]) { IN[k] = t; BI[k] = i.b | 0 }
      }
      if (!(b & 3)) yield;
    }
  }
  // the road: level along the way, right up to the edge of each island
  // landforms: craters, ringed hills, long ridges and ponds, so big islands have places to remember
  const pts = P.ways.flat().filter((_, i) => i % 4 === 0), clear = (x, z) => { let d = 1e9; for (const p of pts) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return d }, forms = [], LK = new Uint8Array(N);
  for (const i of isl) { if (i.r < 46 || i.big || i.set) continue;
    for (let q = 0, want = Math.round(i.r * i.r / 2600), got = 0; q < want * 9 && got < want; q++) { if (q % 24 === 23) yield;
      const an = rnd(0, 6.283), D = Math.sqrt(r()) * i.r * .8, x = i.x + Math.cos(an) * D, z = i.z + Math.sin(an) * D, kind = pickOne(r, G ? FORMS5 : FORMS[theme(i)] || ['crater', 'rings', 'ridge', 'ridge', 'pond']), R = kind === 'volcano' ? rnd(26, Math.max(27, Math.min(44, i.r * .45))) : kind === 'lake' ? rnd(12, 24) : kind === 'ridge' ? rnd(24, i.r * .55) : kind === 'pond' ? rnd(8, 17) : rnd(17, Math.min(44, i.r * .36)), c = clear(x, z);
      if (inside(i, x, z) < (kind === 'ridge' ? 14 : R + 7) || c < (kind === 'pond' ? R + 15 : kind === 'ridge' ? 0 : R * .75) || forms.some(f => Math.hypot(f.x - x, f.z - z) < f.R + R + 4)) continue;
      if (i.fort && Math.hypot(x - i.x, z - i.z) < R + 46) continue;
      const f = { kind, x, z, R, b: i.b | 0, up: kind === 'volcano' ? rnd(26, 40) : kind === 'crater' ? rnd(6, 13) : kind === 'rings' ? rnd(14, 28) : rnd(5, 10), a: rnd(0, 3.14), base: 0 }; f.c = Math.cos(f.a); f.s = Math.sin(f.a); f.base = H[clamp(Math.round((z - z0) / STEP), 0, NZ - 1) * NX + clamp(Math.round((x - x0) / STEP), 0, NX - 1)]; forms.push(f); got++;
      const E = R + 24, a0 = Math.max(0, Math.floor((x - E - x0) / STEP)), a1 = Math.min(NX - 1, Math.ceil((x + E - x0) / STEP)), b0 = Math.max(0, Math.floor((z - E - z0) / STEP)), b1 = Math.min(NZ - 1, Math.ceil((z + E - z0) / STEP));
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const k = b * NX + a, dx = x0 + a * STEP - x, dz = z0 + b * STEP - z, w = (n2(dx * .06 + x, dz * .06) - .5) * 7, d = Math.hypot(dx, dz) + w; if (IN[k] < 3) continue; const shore = smooth((IN[k] - 3) / 9);
        if (kind === 'crater') { const rim = Math.exp(-(((d - R) / 5.5) ** 2)), floor = 1 - smooth((d - R + 13) / 10); H[k] = lerp(H[k], Math.max(f.base - f.up * .5, i.e), floor * .85) + rim * f.up * shore }
        else if (kind === 'rings') { const u = clamp(1 - d / R, 0, 1) * 4, s = Math.floor(u); H[k] += (s + smooth((u - s) / .42)) / 5 * f.up * shore }
        else if (kind === 'ridge') { const l = dx * f.c + dz * f.s, q = -dx * f.s + dz * f.c + w * .6; H[k] += f.up * (1 - smooth((Math.abs(l) - R + 9) / 9)) * (1 - smooth((Math.abs(q) - 2.5) / 5.5)) * shore }
        else if (kind === 'volcano') { const u = clamp(1 - d / R, 0, 1); H[k] += f.up * shore * (u < .78 ? smooth(u / .78 * .5) * 2 : 1 - smooth((u - .78) / .1) * .3) }
        else if (kind === 'lake') { H[k] = lerp(H[k], Math.max(i.e, f.base), (1 - smooth((d - R + 2) / 20)) * shore); if (d < R - 1.5) LK[k] = 1 }
        else { const o = d - R; H[k] = lerp(H[k], i.e * .7, 1 - smooth(o / 22)); if (o < 0) H[k] = lerp(H[k], -4, smooth(-o / 5)); if (o < 6) IN[k] = Math.min(IN[k], o) } }
    } yield }
  const at = (x, z) => clamp(Math.round((z - z0) / STEP), 0, NZ - 1) * NX + clamp(Math.round((x - x0) / STEP), 0, NX - 1), routes = [];
  const isAt = (x, z) => { let best = -99, e = 3; for (const i of isl) { if (Math.abs(x - i.x) > i.r * 1.4 || Math.abs(z - i.z) > i.r * 1.4) continue; const t = inside(i, x, z); if (t > best) { best = t; e = i.e } } return [best, e] };
  for (const path of P.ways) {
    const n = path.length, py = new Float32Array(n), land = new Uint8Array(n), own = new Uint8Array(n).fill(1), join = new Array(n);
    for (let i = 0; i < n; i++) { const [t, e] = isAt(...path[i]); land[i] = t > 1 ? 1 : 0; py[i] = Math.max(e, H[at(...path[i])]) }
    for (let i = 0; i < 6; i++) land[i] = 1; const way = path.way; if (way) for (let i = 0; i < n; i++) if (way[i]) { land[i] = way[i][0] ? 0 : 1; py[i] = isl[way[i][2]].y + way[i][1] }
    for (let i = 0; i < n;) { if (!land[i]) { i++; continue } let j = i; while (j < n && land[j]) j++;   // even out each stretch of land
      const s = py.slice(i, j); for (let k = i; k < j; k++) { let sum = 0, c = 0; for (let q = Math.max(i, k - 9); q <= Math.min(j - 1, k + 9); q++) { sum += s[q - i]; c++ } py[k] = sum / c }
      // steep, but never steeper than the jeep can climb, and level where it meets the water, for the jumps
      const lim = k => .06 + V.steep * Math.min(1, Math.min(k - i, j - 1 - k) / 16); for (let k = i + 1; k < j; k++) py[k] = Math.min(py[k], py[k - 1] + lim(k)); for (let k = j - 2; k >= i; k--) py[k] = Math.min(py[k], py[k + 1] + lim(k));
      // level all the way through a fort
      if (P.isl.some(q => q.fort)) for (const q of isl) if (q.fort) { let a = -1, b = -1, lo = 1e9; for (let k = i; k < j; k++) if (Math.hypot(path[k][0] - q.x, path[k][1] - q.z) < 31) { if (a < 0) a = k; b = k; lo = Math.min(lo, py[k]) } if (a < 0) continue; q.y = Math.min(q.y ?? 1e9, lo); for (let k = a; k <= b; k++) py[k] = lo; for (let k = b + 1; k < j; k++) py[k] = Math.min(py[k], py[k - 1] + lim(k)); for (let k = a - 1; k >= i; k--) py[k] = Math.min(py[k], py[k + 1] + lim(k)) }
      if (way) for (const q of isl) if (q.set) { let a = -1, b = -1; for (let k = i; k < j; k++) if (Math.hypot(path[k][0] - q.x, path[k][1] - q.z) < q.set.need - 17 || way[k]?.[2] === isl.indexOf(q)) { if (a < 0) a = k; b = k } if (a < 0) continue; for (let k = a; k <= b; k++) py[k] = q.y; for (let k = b + 1; k < j; k++) py[k] = clamp(py[k], py[k - 1] - .3, py[k - 1] + lim(k)); for (let k = a - 1; k >= i; k--) py[k] = clamp(py[k], py[k + 1] - .3, py[k + 1] + lim(k)) }
      i = j }
    // where a side road splits off or joins, it takes the height of the road that's already there
    if (routes.length) { for (let i = 0; i < n; i++) { if (i % 150 === 149) yield; let d = 30, h = 0, w = null; for (const o of routes) for (let k = 0; k < o.path.length; k++) { const ax = o.path[k][0] - path[i][0]; if (ax > d || ax < -d) continue; const e = Math.hypot(ax, o.path[k][1] - path[i][1]); if (e < d) { d = e; h = o.py[k]; w = [o, k] } } if (d < 12) join[i] = w; if (d < 1.2) own[i] = 0; if (d < 30 && !way?.[i]) py[i] = lerp(h, py[i], smooth((d - 1) / 28)) } }
    routes.push({ path, py, land, own, join, gaps: [] }); yield;
  }
  yield; if (G) r = mulberry(stir(G.pieces + 6e6)); const set = G ? pickPieces(P, routes, r) : [];   // from here on it's the pieces' part of the number
  for (const p of set) if (PIECES[p.id].kind === 'roll') { const { py } = routes[p.route], q = PIECES[p.id]; for (let k = p.a; k <= p.b; k++) { const t = (k - p.a) / (p.b - p.a); py[k] = Math.max(Math.min(py[k], 2.4), py[k] + q.up * (.5 - .5 * Math.cos(6.2832 * q.n * t)) * Math.min(1, 4 * q.n * t, 4 * q.n * (1 - t))) } }
  const RY = new Float32Array(N), END = new Uint8Array(N), HALF = 5;
  for (const { path, py, land, own } of routes) for (let i = 0; i < path.length; i++) if (land[i] && own[i]) {
    if (i % 100 === 99) yield; const [x, z] = path[i], A = path[Math.max(0, i - 2)], B = path[Math.min(path.length - 1, i + 2)], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, c = Math.ceil(24 / STEP), a = Math.round((x - x0) / STEP), b = Math.round((z - z0) / STEP);
    for (let q = b - c; q <= b + c; q++) for (let p = a - c; p <= a + c; p++) if (p >= 0 && q >= 0 && p < NX && q < NZ) { const d = Math.hypot(x0 + p * STEP - x, z0 + q * STEP - z), k = q * NX + p; if (d < 8.6 && Math.abs((x0 + p * STEP - x) * ux + (z0 + q * STEP - z) * uz) < 3.4) END[k] = 1; if (d < RD[k]) { RD[k] = d; RY[k] = py[i] } }
  }
  yield; for (let k = 0; k < N; k++) if (RD[k] < 24 && (IN[k] > -2.5 || END[k])) { H[k] = lerp(H[k], RY[k], 1 - smooth((RD[k] - HALF - (END[k] ? 3 : .5)) / 17)); if (END[k]) IN[k] = Math.max(IN[k], .5) }   // the whole width of a road reaches the water's edge
  yield;
  // where two roads meet, or a road turns sharply up, the ground under them is smoothed out, so it can't come up through the road
  const near = []; for (let k = 0; k < N; k++) if (RD[k] < 10.5 && IN[k] > 1) near.push(k); const soft = new Float32Array(near.length);
  for (let t = 0; t < 5; t++) { near.forEach((k, i) => { soft[i] = (H[k] * 4 + H[k - 1] + H[k + 1] + H[k - NX] + H[k + NX]) / 8 }); near.forEach((k, i) => { if (Math.min(H[k - 1], H[k + 1], H[k - NX], H[k + NX]) > 0) H[k] = soft[i] }); yield }
  // the start and the goal stand on level ground
  const FL = new Uint8Array(N), M0 = { x0, z0, NX, NZ, H, IN, RD, FL }; pad(M0, 0, 0, height(M0, 0, 0), 9, 9); for (const q of isl) if (q.fort) q.fort = fortAt(M0, P, q, routes);
  let bad = !!P.bad; for (const q of isl) if (q.set) { const at = spotOf(q); for (const [u, v, R] of q.set.pads) pad(M0, ...at(u, v), q.y, R, 13); for (const [u, v, R] of q.set.pads) for (let a = 0; a < 12; a++) { const [x, z] = at(u + Math.cos(a * .5236) * R * .85, v + Math.sin(a * .5236) * R * .85); if (Math.abs(height(M0, x, z) - q.y) > 1.2) bad = true }
    if (q.set.kind === 'volcano') cone(M0, q, at) }
  pad(M0, P.goal.x, P.goal.z, height(M0, P.goal.x, P.goal.z), GOAL_R + 2.5, 9);
  // what the ground is made of
  const Bs = P.themes, cones = isl.filter(q => q.set?.kind === 'volcano');
  for (let b = 0; b < NZ; b++) { for (let a = 0; a < NX; a++) {
    const k = b * NX + a; if (H[k] < -4) continue; const x = x0 + a * STEP, z = z0 + b * STEP;
    const sl = Math.hypot(H[k + (a < NX - 1 ? 1 : 0)] - H[k - (a ? 1 : 0)], H[k + (b < NZ - 1 ? NX : 0)] - H[k - (b ? NX : 0)]) / (2 * STEP), m = fbm(x * .021 + 70, z * .021 + 30, 3), B = LIKE[Bs[BI[k]]] || Bs[BI[k]];
    let s = B === 'desert' ? SAND : GRASS;
    if (B === 'desert') { if (m > .6) s = GRASS; else if (m < .36) s = ROCK } else if (B === 'snow') { if (m > .59) s = ICE; else if (m < .35) s = ROCK } else if (B === 'tropic') { if (m > .56) s = SAND; else if (m < .33) s = MUD } else if (m > .62) s = MUD; else if (m < .33) s = SAND;
    if (IN[k] < 6 && B !== 'snow') s = SAND;
    if (Bs[BI[k]] === 'lava') s = m > .6 ? MUD : m < .46 ? ROCK : GRASS;
    if (sl > .62) s = ROCK; if (LK[k]) s = !G || Bs[0] === 'frost' || P.season === 'winter' ? ICE : B === 'desert' ? SAND : MUD;
    if (cones.length && cones.some(q => { const d = Math.hypot(x - q.lx, z - q.lz); return d < q.set.out - 1 })) s = ROCK; if (RD[k] < HALF) s = ROAD;
    SF[k] = s;
  } if (!(b & 7)) yield }

  const M = { ...P, x0, z0, NX, NZ, H, IN, SF, RD, FL, BI, routes, py: routes[0].py, land: routes[0].land, gaps: routes[0].gaps, forms, decks: [], props: [], bins: new Map(), pieces: set }, known = []; if (bad) M.messy = true;
  for (const p of set) if (PIECES[p.id].kind === 'strip') strip(M, routes[p.route], p);
  // crossings: short gaps are left to the jump, wider ones get a ramp, and the widest (and a few others) a bridge
  for (const { path, py, land, gaps } of routes) for (let i = 1, n = path.length; i < n - 1; i++) if (land[i - 1] && !land[i] && !path.way?.[i]) {
    let j = i; while (j < n && !land[j]) j++; if (j >= n) break;
    let e = i - 1, f = j; while (e > 0 && height(M, ...path[e]) < py[i - 1] - .45) e--; while (f < n - 1 && height(M, ...path[f]) < py[j] - .45) f++;
    const [ax, az] = path[e], [bx, bz] = path[f], w = Math.hypot(bx - ax, bz - az), ya = py[e], yb = py[f], yaw = Math.atan2(-(bx - ax), -(bz - az)), g = { from: e, to: f, w, how: 'jump' }, dx = (bx - ax) / w, dz = (bz - az) / w;
    const same = known.find(o => Math.hypot(o.ax - ax, o.az - az) < 7 && Math.hypot(o.bx - bx, o.bz - bz) < 9); if (same) g.how = same.how;
    else if (w > 27 || (w > 12 && r() < V.bridge)) { g.how = 'bridge'; M.decks.push({ kind: 'bridge', x: (ax + bx) / 2, z: (az + bz) / 2, yaw, hw: 2.7, hl: w / 2 + 2.2, y0: ya + .12, y1: yb + .12 }) }
    else if (w > 13.5 || yb > ya + 1.2) { g.how = 'ramp'; const l = 11; M.decks.push({ kind: 'ramp', x: ax - dx * (l / 2 - 1), z: az - dz * (l / 2 - 1), yaw, hw: 3.6, hl: l / 2, y0: height(M, ax - dx * (l - 1), az - dz * (l - 1)) - .05, y1: ya + 1.5 + Math.max(0, w - 15) * .07 }) }
    if (g.how !== 'jump' && !same) { const D = M.decks.at(-1), hit = M.decks.slice(0, -1).filter(o => cross(o, D)); D.gap = g; if (hit.length) { if (D.kind === 'ramp') { M.decks.pop(); g.how = 'jump' } else { for (const o of hit) if (o.kind === 'ramp') { M.decks.splice(M.decks.indexOf(o), 1); o.gap.how = 'jump' } else M.messy = true } } }
    if (!same) known.push({ ax, az, bx, bz, how: g.how }); gaps.push(g); i = j;
  }
  if (G) { bridges(M, r); if (G.v === 6) { const was = M.decks.slice(); yield* raiseWonders(M); if (M.decks.some(d => d.kind === 'way' && was.some(o => Math.hypot(o.x - d.x, o.z - d.z) < o.hl + d.hl + 6 && cross(o, d)))) M.messy = true; layCuts(M, isAt) } for (const p of set) if (DECKED.has(PIECES[p.id].kind)) p.gone = !lay5(M, routes[p.route], p); M.pieces = set.filter(p => !p.gone); yield }
  // more ramps, off the road: they fling you towards the extra islands
  for (const q of isl.slice(P.roads)) { if (q.stone) continue;
    let p = null, d = 1e9; for (const m of isl) if (m !== q) { const e = Math.hypot(m.x - q.x, m.z - q.z) - m.r; if (e < d) { d = e; p = m } }
    if (r() < (P.kind === 'dots' ? .9 : .3)) continue; const w = Math.hypot(q.x - p.x, q.z - p.z), dx = (q.x - p.x) / w, dz = (q.z - p.z) / w; let s = Math.max(0, p.r * .4); while (s < w && isAt(p.x + dx * s, p.z + dz * s)[0] > 2) s += 1.5;
    const ex = p.x + dx * (s - 2), ez = p.z + dz * (s - 2), l = 10; if (RD[at(ex - dx * 5, ez - dz * 5)] < 9 || s < 9) continue;
    M.decks.push({ kind: 'ramp', x: ex - dx * (l / 2 - 1), z: ez - dz * (l / 2 - 1), yaw: Math.atan2(-dx, -dz), hw: 3.2, hl: l / 2, y0: height(M, ex - dx * (l - 1), ez - dz * (l - 1)) - .05, y1: height(M, ex, ez) + 1.9 });
    if (M.decks.slice(0, -1).some(o => cross(o, M.decks.at(-1)))) M.decks.pop();
  }
  // ramps a player put down
  M.refused = []; M.put = {}; (P.extra || []).forEach(([k, x, z, yaw], n) => { if (k !== 'ramp') return; const l = 11, dx = -Math.sin(yaw), dz = -Math.cos(yaw), d = { kind: 'ramp', x, z, yaw, hw: 3.6, hl: l / 2, y0: 0, y1: 0 }, rear = [-3.6, 0, 3.6].map(q => height(M, x - dx * l / 2 - dz * q, z - dz * l / 2 + dx * q)); d.y0 = Math.max(...rear) - .05; d.y1 = Math.max(d.y0 + 1.2, height(M, x + dx * l / 2, z + dz * l / 2)) + 1.7;
    if (d.y0 - Math.min(...rear) > 1.1 || Math.min(d.y0, height(M, x, z), d.y1 - 3) < .6 || d.y1 - d.y0 > 6.5 || Math.hypot(x, z) < 13 || Math.hypot(x - P.goal.x, z - P.goal.z) < 15 || M.decks.some(o => cross(o, d))) M.refused.push(n); else M.decks.push(d) });
  yield;
  // the ground under a ramp or a bridge stays below its planks
  for (const d of M.decks) { const c = Math.cos(d.yaw), n = Math.sin(d.yaw), R = d.hl + d.hw + 8, ramp = d.kind === 'ramp'; if (d.bank) { under5(M, d); continue }
    for (let b = Math.max(1, Math.floor((d.z - R - z0) / STEP)); b <= Math.min(NZ - 2, (d.z + R - z0) / STEP); b++) for (let a = Math.max(1, Math.floor((d.x - R - x0) / STEP)); a <= Math.min(NX - 2, (d.x + R - x0) / STEP); a++) {
      const dx = x0 + a * STEP - d.x, dz = z0 + b * STEP - d.z, f = -(dx * n + dz * c), q = Math.abs(dx * c - dz * n), k = b * NX + a; if (q > d.hw + 4.4 || f > d.hl + 4.4 || f < -d.hl - (ramp ? 7 : 4.4)) continue;
      const y = d.y0 + (d.y1 - d.y0) * (clamp(f, -d.hl, d.hl) + d.hl) / (2 * d.hl); H[k] = Math.min(H[k], y - .14 + (ramp ? Math.max(0, -d.hl - f) * .2 : 0));   // behind a ramp the ground comes down to its foot in a gentle slope
      FL[k] = 1 } }
  if (G) { r = mulberry(stir(G.nature + 7e6)); binDecks(M) }
  yield* decorate(M, r, rnd, fbm);
  M.score = scoreOf(busy(M), (G ? G.v === 6 ? SPREAD6 : SPREAD5 : SPREAD)[M.level || 'd']);
  M.start = { x: 0, y: height(M, 0, 0) + 1.24, z: 0, yaw: P.yaw };
  M.goal = { ...P.goal, y: height(M, P.goal.x, P.goal.z) };
  return M;
}

// what each world's ground is most like, and what its hills and hollows are
const LIKE = { sands: 'desert', lava: 'dusk', frost: 'snow', jungle: 'tropic' };
const FORMS = { sands: ['rings', 'rings', 'ridge', 'crater'], lava: ['volcano', 'crater', 'pond', 'pond', 'ridge'], frost: ['lake', 'lake', 'ridge', 'rings'], jungle: ['pond', 'pond', 'rings', 'ridge'] };
// a level place for a fort in the middle of its island, or null when the road there isn't straight or the shore is too close
function fortAt(M, P, q, routes) {
  const c = Math.cos(q.a), s = Math.sin(q.a), spot = (u, v) => [q.x + c * u - s * v, q.z - s * u - c * v];   // u to the right of the road, v along it
  for (const [L, W] of [[22, 20], [16, 16]]) {
    const R = Math.hypot(L, W) + 3; let ok = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [1, 0], [-1, 0]].every(([a, b]) => { const [x, z] = spot(a * (W + 5), b * (L + 5)), i = Math.round((x - M.x0) / STEP), j = Math.round((z - M.z0) / STEP); return i > 0 && j > 0 && i < M.NX && j < M.NZ && M.IN[j * M.NX + i] > 5 });
    if (Math.hypot(q.x, q.z) < R + 24 || Math.hypot(q.x - P.goal.x, q.z - P.goal.z) < R + 24) ok = false;
    for (const { path, land } of routes) for (let i = 0; i < path.length && ok; i++) { const dx = path[i][0] - q.x, dz = path[i][1] - q.z; if (Math.hypot(dx, dz) > R + 6) continue; if (!land[i] || Math.abs(dx * c - dz * s) > 1.1) ok = false }
    if (ok) { pad(M, q.x, q.z, q.y, R, 15); return { x: q.x, z: q.z, y: q.y, yaw: q.a, L, W, b: q.b | 0 } }
  }
  return null;
}
// level ground around a spot, eased into what's around it. Roads, shores and ground that's already level keep their height
function pad(M, x, z, y, R, fall, guard) {
  const { x0, z0, NX, NZ, H, IN, RD, FL, SF } = M, E = R + fall, dirt = M.biome === 'desert' ? SAND : GRASS;
  for (let b = Math.max(0, Math.floor((z - E - z0) / STEP)); b <= Math.min(NZ - 1, (z + E - z0) / STEP); b++) for (let a = Math.max(0, Math.floor((x - E - x0) / STEP)); a <= Math.min(NX - 1, (x + E - x0) / STEP); a++) {
    const k = b * NX + a; if (FL[k]) continue; const d = Math.hypot(x0 + a * STEP - x, z0 + b * STEP - z); let w = (1 - smooth((d - R) / fall)) * smooth(guard ? (IN[k] - .5) / 3.5 : (IN[k] + 2) / 2.5); if (guard) w *= smooth((RD[k] - 5.5) / 3.5); if (w <= 0) continue;
    H[k] = lerp(H[k], y, w); if (d < R + 2.2) { FL[k] = 1; if (SF && SF[k] === ROCK) SF[k] = dirt } }
}
// do two ramps or bridges cut into each other?
function cross(p, q) { for (const [a, b] of [[p, q], [q, p]]) { const c = Math.cos(a.yaw), s = Math.sin(a.yaw), C = Math.cos(b.yaw), S = Math.sin(b.yaw); for (let f = -1; f <= 1; f += .1) for (let w = -1; w <= 1; w += .5) { const x = a.x - s * f * a.hl + c * w * a.hw - b.x, z = a.z - c * f * a.hl - s * w * a.hw - b.z; if (Math.abs(x * S + z * C) < b.hl + 1 && Math.abs(x * C - z * S) < b.hw + 1) return true } } return false }

// ---------- map score, 1 to 100: how much there is to do on the way, next to other maps of the same difficulty ----------
// jumps, side roads, climbs, bends and landmarks. SPREAD holds how busy maps usually are: one tenth of them fall between each pair of numbers (from tools/hopper-days.mjs)
export const SPREAD = { d: [13.1, 21.8, 25.9, 30.1, 33.8, 37.2, 40.4, 43.8, 47.1, 51.4, 75.2], e: [10.8, 16.6, 19, 20.8, 22.5, 23.5, 24.4, 25.5, 26.5, 28.2, 33.3], n: [12.7, 23.9, 28.8, 32.6, 36.4, 39.5, 42.8, 46, 49.3, 55, 75.3], h: [17.3, 24.2, 27.4, 30.5, 33.4, 37.1, 40.8, 44.5, 48.8, 53.6, 68.6], x: [15.3, 20, 21.2, 22.9, 24.5, 26.3, 27.5, 28.6, 29.7, 31.5, 35.7], p: [10.3, 16.1, 18.7, 20.6, 22.3, 24.1, 26, 28.3, 30, 33.6, 42.8] };
export const SPREAD5 = { d: [20.5, 31.4, 36.3, 41.3, 45.9, 49.9, 54.5, 58.2, 62.2, 68.7, 98.6], e: [11.8, 18.1, 22, 24.3, 25.7, 27.4, 29.1, 31.1, 33, 37.1, 46.8], n: [20.7, 28.3, 34.8, 40.2, 45.2, 49, 53.1, 58.3, 62.4, 68.6, 84.3], h: [20.1, 31.2, 36.6, 39.6, 43.4, 46.4, 50.1, 53.2, 57.7, 64.4, 77.8], x: [17.5, 22.5, 24.7, 26.1, 27.5, 29, 30, 31.4, 32.8, 34.7, 38.8], p: [13.3, 18.4, 21.1, 23.1, 25.3, 26.2, 28.1, 29.9, 31.8, 35, 51.1] };
export function busy(M) { const { path, py, land, gaps } = M.routes[0]; let up = 0, turn = 0; for (let i = 8; i < path.length; i += 8) { if (land[i] && land[i - 8]) up += Math.abs(py[i] - py[i - 8]); if (i > 15) { let d = Math.atan2(path[i][0] - path[i - 8][0], path[i][1] - path[i - 8][1]) - Math.atan2(path[i - 8][0] - path[i - 16][0], path[i - 8][1] - path[i - 16][1]); d -= Math.round(d / 6.2832) * 6.2832; turn += Math.abs(d) } }
  return gaps.filter(g => g.how !== 'bridge').length + (M.routes.length - 1) * 2 + up / 14 + turn / 3 + Math.min(12, M.forms.length * .25) + (M.G ? M.pieces.length * .4 : 0) + (M.wonders ? M.wonders.length * 5 + M.cuts.length * 2 : 0) }
export function scoreOf(b, S) { if (!S) return 50; let i = 0; while (i < 9 && b > S[i + 1]) i++; return clamp(Math.round((i + clamp((b - S[i]) / (S[i + 1] - S[i] || 1), 0, 1)) * 10), 1, 100) }

// ---------- the road's surface: a strip laid on the ground, cut finer wherever the ground under it isn't even, so no grass comes through ----------
const ROADW = [-4.7, -4.2, -2.5, -1.2, 1.2, 2.5, 4.2, 4.7], LIFT = .13;
export function* ribbon(M, quad) {
  const on = (x, z) => [x, height(M, x, z) + LIFT, z], mix = (p, q, t) => lerp(p, q, t);
  // one piece of road, cut into sixteen where the ground under it is uneven, so the ground never shows through
  const lay = (a, b, c, d, k, drop = 0) => {
        const at = (u, v) => [mix(mix(a[0], b[0], u), mix(c[0], d[0], u), v), mix(mix(a[2], b[2], u), mix(c[2], d[2], u), v)], low = (u, v) => height(M, ...at(u, v)) > (u + v <= 1 ? a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v : d[1] + (c[1] - d[1]) * (1 - u) + (b[1] - d[1]) * (1 - v)) - .05;
        if (low(.5, .5) || low(.25, .5) || low(.75, .5) || low(.5, .25) || low(.5, .75)) { for (let u = 0; u < 4; u++) for (let v = 0; v < 4; v++) { const q = [on(...at(u / 4, v / 4)), on(...at((u + 1) / 4, v / 4)), on(...at(u / 4, (v + 1) / 4)), on(...at((u + 1) / 4, (v + 1) / 4))]; for (const o of q) o[1] -= drop; const m = height(M, (q[1][0] + q[2][0]) / 2, (q[1][2] + q[2][2]) / 2) - (q[1][1] + q[2][1]) / 2; if (m > .3) continue; if (m > -.03) for (const o of q) o[1] += m + .04; quad(...q, k) } } else quad(a, b, c, d, k)
  };
  for (const { path, land, own, join } of M.routes) { const n = path.length,
    // where another road already lies, this one runs just underneath it, so two strips never flicker through each other
    under = (i, x, z) => { const j = join?.[i]; if (!j) return 9; const [o, k] = j; let d = 9; for (let q = Math.max(0, k - 8); q <= Math.min(o.path.length - 1, k + 8); q++) if (o.land[q]) d = Math.min(d, Math.hypot(o.path[q][0] - x, o.path[q][1] - z)); return d };
    // the first road starts with a round end behind the start line
    if (M.routes[0].path === path) { const l = Math.hypot(path[2][0], path[2][1]) || 1, ux = path[2][0] / l, uz = path[2][1] / l, row = t => { const w = Math.sqrt(1 - t * t); return ROADW.map(q => on(-ux * 4.7 * t - uz * q * w, -uz * 4.7 * t + ux * q * w)) }; let a = row(0); for (const t of [.35, .62, .82, .95, 1]) { const b = row(t); for (let k = 0; k < 7; k++) lay(b[k], b[k + 1], a[k], a[k + 1], k); a = b } }
    const edge = i => { const p = path[Math.max(0, i - 2)], q = path[Math.min(n - 1, i + 2)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l; return ROADW.map(w => { const e = on(path[i][0] + nx * w, path[i][1] + nz * w); if (join?.[i]) e[1] -= .045; return e }) };
    let last = null; for (let i = 0; i < n; i++) { if (i % 80 === 79) yield; const e = land[i] && (own[i] || own[Math.min(n - 1, i + 3)] || own[Math.max(0, i - 3)]) ? edge(i) : null;
      if (e && last) for (let k = 0; k < 7; k++) { const a = last[k], b = last[k + 1], c = e[k], d = e[k + 1]; if (Math.min(a[1], b[1], c[1], d[1]) < .4) continue; if (join?.[i] && under(i, (b[0] + c[0]) / 2, (b[2] + c[2]) / 2) < 3) continue;
        lay(a, b, c, d, k, join?.[i] ? .045 : 0) }
      last = e } }
}

// the height of the drawn triangles, so the wheels sit on exactly what you see
export function height(M, x, z) {
  const fx = (x - M.x0) / STEP, fz = (z - M.z0) / STEP; if (!(fx >= 0 && fz >= 0 && fx < M.NX - 1 && fz < M.NZ - 1)) return -9;
  const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * M.NX + i, a = M.H[k], b = M.H[k + 1], c = M.H[k + M.NX], d = M.H[k + M.NX + 1];
  return tx + tz <= 1 ? a + (b - a) * tx + (c - a) * tz : d + (c - d) * (1 - tx) + (b - d) * (1 - tz);
}

// ---------- decoration: houses, trees, flowers, fences, poles... Solid things also get a collider ----------
// solid: [radius, height] at size 1; a house is a box [half width, half depth, height]
const SOLID = { pine: [.34, 7], oak: [.38, 6], palm: [.32, 7], cactus: [.5, 3.4], dead: [.4, 4], rock: [1.15, 1.7], well: [1.2, 2.4], hay: [.85, 1.3], barrel: [.5, 1.2], pole: [.36, 7], snowman: [.8, 2.4], crate: [.6, 1.1], sign: [.2, 1.6], lamp: [.2, 3], stump: [.42, .9], obelisk: [.95, 10], column: [.62, 5], crystal: [1.25, 4], vent: [1.7, 2.4], giant: [1.15, 13], idol: [1.15, 4.6], bastion: [2.5, 9], post: [1.35, 8], brazier: [.5, 1.6] };
// small things don't stop the car: it knocks them over and drives on (hopper.js shows them fly)
export const LOOSE = new Set(['cactus', 'dead', 'rock', 'hay', 'barrel', 'pole', 'snowman', 'crate', 'sign', 'lamp', 'stump', 'fence', 'brazier']);
export const BOXES = { house: [3.4, 2.8, 5.4], barn: [4.2, 5.4, 7], mill: [2.4, 2.4, 10], light: [2.1, 2.1, 14], tent: [1.7, 1.9, 2], tower: [1.8, 1.8, 8], pyramid: [7.2, 7.2, 3], keep: [4.4, 4.4, 15], wall: [.85, 2.55, 5.2] };
// stepped buildings are several boxes, one on top of another: [half width, half depth, height]
const STEPS = { pyramid: [[7.2, 7.2, 3], [5, 5, 6], [2.8, 2.8, 9.5]] };
// how much room each thing takes up as it's drawn, leaves, roofs and sails included (radius at size 1). No two may share any of it.
const SPAN = { house: 5.15, barn: 7.2, mill: 5.2, light: 2.9, tent: 3.3, tower: 2.9, pine: 1.62, oak: 2.1, palm: 3.05, cactus: 1.1, dead: 1.5, rock: 1.55, well: 1.3, hay: .98, barrel: .47, crate: .7, pole: .55, snowman: .85, bush: 1, sign: .68, lamp: .35, stump: .48, shard: .5, grass: .32, flowers: .68, lavender: .42, mushroom: .62, pebbles: .48, bones: .57, leaves: .64, fern: .95, shell: .52, reeds: .52, obelisk: 1.5, column: 1.2, crystal: 1.75, vent: 2.3, giant: 4.6, idol: 1.75, pyramid: 10.4, keep: 6.8, brazier: .7, boat: 2.6, buoy: 1, searock: 2.9, sail: 4.2, trawler: 4.8, stack: 4.6, searocks: 3.8 };
// how wide it is where it meets the ground: it stands on the lowest point under that, so nothing hangs in the air on a slope
const FOOT = { pine: .32, oak: .36, palm: .3, cactus: .45, dead: .32, rock: .7, well: 1.2, hay: .95, barrel: .46, crate: .7, pole: .45, snowman: .7, bush: .4, stump: .46, sign: .3, lamp: .3, obelisk: 1.35, column: .9, crystal: 1, vent: 1.6, giant: 1, idol: 1.6, brazier: .5 };
const TREES = { meadow: ['oak', 'oak', 'pine'], desert: ['cactus', 'cactus', 'dead'], snow: ['pine', 'pine', 'dead'], autumn: ['oak', 'pine', 'oak'], tropic: ['palm', 'palm', 'oak'], dusk: ['oak', 'pine', 'dead'], sands: ['palm', 'cactus', 'cactus', 'dead', 'column'], lava: ['dead', 'dead', 'vent', 'column'], frost: ['pine', 'pine', 'crystal', 'dead'], jungle: ['palm', 'oak', 'palm', 'giant', 'oak'] };
// what people built in each world: the first building on an island, and the rest
const BUILT = { sands: [['pyramid', 'obelisk', 'house', 'pyramid'], ['house', 'house', 'tent', 'tower']], lava: [['obelisk', 'tower', 'obelisk'], ['house', 'tower', 'tent']], frost: [['house', 'light', 'tower'], ['house', 'house', 'barn', 'tent']], jungle: [['pyramid', 'idol', 'house', 'pyramid'], ['house', 'house', 'tent', 'tower']] };
function* decorate(M, r, rnd, fbm) {
  const { isl, props, biome, NX, NZ } = M, cells = new Map(), CELL = 17;
  // a value from the grid at any spot, not only at its corners
  const read = (A, x, z) => { const fx = clamp((x - M.x0) / STEP, 0, NX - 1.01), fz = clamp((z - M.z0) / STEP, 0, NZ - 1.01), i = fx | 0, j = fz | 0, k = j * NX + i, u = fx - i, v = fz - j; return lerp(lerp(A[k], A[k + 1], u), lerp(A[k + NX], A[k + NX + 1], u), v) };
  // which of the map's worlds a spot belongs to
  const worldAt = (x, z) => M.themes[1] ? M.BI[clamp(Math.round((z - M.z0) / STEP), 0, NZ - 1) * NX + clamp(Math.round((x - M.x0) / STEP), 0, NX - 1)] : 0;
  const claim = (x, z, R) => { const k = Math.floor(x / CELL) * 4096 + Math.floor(z / CELL); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push([x, z, R]) };
  const open = (x, z, R) => { const a = Math.floor(x / CELL), b = Math.floor(z / CELL); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const l = cells.get(i * 4096 + j); if (l) for (const q of l) { const dx = q[0] - x, dz = q[1] - z, d = q[2] + R; if (dx * dx + dz * dz < d * d) return false } } return true };
  // room for something R wide: on land, off the road, away from ramps, bridges, the start and the goal, and touching nothing
  const free = (x, z, R, shore = 2.5, road = 5.5) => {
    if (Math.hypot(x, z) < 11 + R || Math.hypot(x - M.goal.x, z - M.goal.z) < 11 + R || read(M.IN, x, z) < shore + R || read(M.RD, x, z) < road + R || !open(x, z, R)) return false;
    for (const d of M.decks) { const ax = x - d.x, az = z - d.z, far = d.hl + R + 34; if (ax > far || ax < -far || az > far || az < -far) continue; const c = Math.cos(d.yaw), s = Math.sin(d.yaw), f = -(ax * s + az * c), q = Math.abs(ax * c - az * s); if (q < d.hw + R + .6 && f < d.hl + R + 2 && f > -d.hl - R - (d.kind === 'ramp' ? 30 : 2)) return false }   // with a clear run-up to every ramp
    return true;
  };
  // the lowest and highest ground around a spot
  const span = (x, z, R) => { let lo = 1e9, hi = -1e9; for (let i = 0; i < 9; i++) { const q = i ? R : 0, h = height(M, x + Math.cos(i * .7854) * q, z + Math.sin(i * .7854) * q); if (h < lo) lo = h; if (h > hi) hi = h } return [lo, hi] };
  const put = (k, x, z, s, yaw = rnd(0, 6.283), extra) => { const p = { k, x, y: 0, z, s, yaw, v: r(), b: worldAt(x, z), ...extra }; props.push(p); return p };
  const bin = (h, R) => { for (let a = Math.floor((h.x - R - 3) / 12); a <= Math.floor((h.x + R + 3) / 12); a++) for (let q = Math.floor((h.z - R - 3) / 12); q <= Math.floor((h.z + R + 3) / 12); q++) { const key = a * 4096 + q; let l = M.bins.get(key); if (!l) M.bins.set(key, l = []); l.push(h) } };
  M.loose = new Map(); const solid = p => { if (LOOSE.has(p.k)) { const key = Math.floor(p.x / 12) * 4096 + Math.floor(p.z / 12), l = M.loose.get(key); l ? l.push(p) : M.loose.set(key, [p]); return } if (STEPS[p.k]) { for (const [w, d, h] of STEPS[p.k]) bin(p.hit = { box: true, x: p.x, z: p.z, c: Math.cos(p.yaw), s: Math.sin(p.yaw), hw: w * p.s, hd: d * p.s, top: p.y + h * p.s }, Math.hypot(w, d) * p.s); return } const b = BOXES[p.k], c = SOLID[p.k]; if (b) bin(p.hit = { box: true, x: p.x, z: p.z, c: Math.cos(p.yaw), s: Math.sin(p.yaw), hw: b[0] * p.s, hd: b[1] * p.s, top: p.y + b[2] * p.s }, Math.hypot(b[0], b[1]) * p.s); else if (c) bin(p.hit = { x: p.x, z: p.z, r: c[0] * p.s, top: p.y + c[1] * p.s }, c[0] * p.s) };
  // one thing, if there's room for it and the ground is even enough: false when there isn't
  const place = (k, x, z, s, even = .8, shore, yaw, hang = 1.5) => { const R = SPAN[k] * s; if (!free(x, z, R, shore)) return false; const F = (FOOT[k] || .2) * s, [lo, hi] = span(x, z, Math.max(F, .5)); if (hi - lo > even * 2 * Math.max(F, .5)) return false;
    if (R > 1.4 && span(x, z, R * .8)[1] - lo > hang * s) return false;   // a hillside would cut into its leaves
    const p = put(k, x, z, s, yaw); p.y = F > .25 ? lo + .08 : height(M, x, z); claim(x, z, R); solid(p); return p };
  // a building goes on ground that's made level for it first
  const build = (k, x, z, s, yaw, slope = 5.5) => { const b = BOXES[k], wide = Math.hypot(b[0], b[1]) * s, R = SPAN[k] * s; if (!free(x, z, R, 4) || read(M.RD, x, z) < 9.2 + wide || read(M.IN, x, z) < 4.5 + wide) return false;
    const [lo, hi] = span(x, z, wide + 2); if (hi - lo > slope || lo < 1.2) return false; const y = (lo + hi) / 2; pad(M, x, z, y, wide + 1.6, 7, true); const [a, c] = span(x, z, wide); if (c - a > .3) return false;
    const p = put(k, x, z, s, yaw); p.y = a + .05; claim(x, z, R); solid(p); return p };
  // things on both sides of the start and goal lines
  M.gates = [{ x: -Math.sin(M.yaw) * 3.4, z: -Math.cos(M.yaw) * 3.4, yaw: M.yaw, w: 6.1 }, { x: M.goal.x, z: M.goal.z, yaw: isl[M.main - 1].a, w: 6.4 }];
  for (const g of M.gates) for (const e of [-1, 1]) { const x = g.x + Math.cos(g.yaw) * g.w * e, z = g.z - Math.sin(g.yaw) * g.w * e; bin({ x, z, r: .4, top: height(M, x, z) + 7 }, .4) }
  // forts: a gatehouse at each end of the road through them, walls, a tower on every corner, and a keep and a few things in the yard
  M.forts = isl.map(i => i.fort).filter(f => f && f.L);
  for (const f of M.forts) { const c = Math.cos(f.yaw), s = Math.sin(f.yaw), at = (u, v) => [f.x + c * u - s * v, f.z - s * u - c * v], add = (k, u, v, S = 1, turn = 0) => { const [x, z] = at(u, v), p = put(k, x, z, S, f.yaw + turn, { part: true, y: f.y, b: f.b }); solid(p); return p }, { L, W } = f, Q = Math.PI / 2;
    for (const e of [-1, 1]) {
      add('arch', 0, L * e); for (const q of [-1, 1]) { add('post', 6.7 * q, L * e); add('bastion', W * q, L * e) }
      const span = W - 6.7, n = Math.max(1, Math.round((span - 3) / 5)); for (let i = 0; i < n; i++) for (const q of [-1, 1]) add('wall', q * (6.7 + (span - 1.1) / 2 + (i - (n - 1) / 2) * 5.15), L * e, 1, Q);
      const m = Math.round((L * 2 - 4) / 5); for (let i = 0; i < m; i++) add('wall', W * e, (i - (m - 1) / 2) * 5.15);
    }
    const side = r() < .5 ? 1 : -1; add('keep', side * (W - 6.4), 0, L > 20 ? 1 : .8);
    for (const v of [-L * .55, L * .55]) for (const q of [-1, 1]) add('brazier', q * 6.6, v);
    for (const [k, u, v] of [['barrel', -W + 3, L - 5], ['crate', -W + 3, L - 7], ['barrel', -W + 4.3, L - 5.6], ['crate', W - 3, 5 - L], ['well', -(W - 6), 0], ['barrel', -W + 3, 5 - L]]) add(k, side * u, v);
    for (let u = -W - 4; u <= W + 4; u += 6) for (let v = -L - 4; v <= L + 4; v += 6) claim(...at(u, v), 4.4) }
  for (const w of M.wonders || []) { const at = spotOf({ x: w.x, z: w.z, a: w.yaw }); for (const [u, v] of w.set.walls || []) claim(...at(u, v), 4.6); for (const [u, v, R] of w.set.pads) for (let a = -R; a <= R; a += 6) for (let b = -R; b <= R; b += 6) if (a * a + b * b < R * R) claim(...at(u + a, v + b), 4.4) }
  for (const w of M.cuts || []) { const c = Math.cos(w.yaw), s = Math.sin(w.yaw); for (let f = -14; f <= 20; f += 4) claim(w.x - s * f, w.z - c * f, 4.5); let A = M.isl[w.i]; for (const B of w.n ? [...isl.slice(w.to, w.to + w.n), isl[w.j]] : []) { const d = Math.hypot(B.x - A.x, B.z - A.z); for (let t = B.stone ? 0 : d - B.r - 6; t < d - (B.stone ? 0 : B.r * .5); t += 4) if (t > A.r - 4 || A.stone) claim(A.x + (B.x - A.x) / d * t, A.z + (B.z - A.z) / d * t, 4) ; A = B } }
  if (M.G) return yield* nature5(M, r, rnd, fbm, { read, claim, open, free, span, put, bin, solid });
  // what a player put down comes before everything else
  const mine = []; for (const big of [true, false]) (M.extra || []).forEach(([k, x, z, yaw], n) => { if (k === 'ramp' || !!BOXES[k] !== big) return; let p = null, at;   // where it was put, or else the nearest spot with room
    for (const d of [0, 2, 4, 6, 9, 12]) { for (let a = 0; a < (d ? 8 : 1) && !p; a++) { at = [x + Math.cos(a * .785) * d, z + Math.sin(a * .785) * d]; p = big ? build(k, ...at, 1, yaw, 8.5) : place(k, ...at, 1.1, 1.6, 2, yaw, 4) } if (p) break }
    if (!p) M.refused.push(n); else { M.put[n] = at; if (!big) mine.push(p) } });
  // buildings first, on every island, because they change the ground: a landmark each, and more on the bigger ones
  const homes = [];
  for (const i of isl) { const T = M.themes[i.b | 0], built = BUILT[T];
    if (i.r < 30 && isl.length > 90 && r() < .6) continue;   // on extreme maps most tiny islands stay clear to drive on
    const want = Math.max(1, Math.round(i.r * i.r / 560)), first = built ? pickOne(r, i.r > 34 ? built[0] : built[1]) : i.r > 40 ? pickOne(r, ['mill', 'barn', 'house', 'tower']) : pickOne(r, ['house', 'light', 'tent', 'tower', 'house']);
    // little towns on some of the big ones
    if (i.r > 85 && !i.fort && r() < .7) for (let q = 0; q < 24; q++) { const a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * .7, X = i.x + Math.cos(a) * d, Z = i.z + Math.sin(a) * d, [lo, hi] = span(X, Z, 16); if (hi - lo > 8 || lo < 1.5) continue;
      const t = rnd(0, 1.57); for (let u = -3; u <= 3; u++) for (let v = -3; v <= 3; v++) { if (u * u + v * v > 10 || r() < .12) continue; const x = X + u * 14 * Math.cos(t) + v * 13.5 * Math.sin(t), z = Z - u * 14 * Math.sin(t) + v * 13.5 * Math.cos(t), p = build('house', x, z, rnd(.9, 1.05), t + (r() * 4 | 0) * Math.PI / 2); if (p) homes.push(p) } break }
    for (let t = 0, got = 0; t < want * 18 && got < want; t++) {
      const kind = got ? pickOne(r, built ? built[1] : biome === 'desert' ? ['house', 'tent', 'tower', 'house'] : ['house', 'house', 'house', 'barn', 'tent']) : t > want * 9 ? 'tent' : first, a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * .9, p = !BOXES[kind] ? place(kind, i.x + Math.cos(a) * d, i.z + Math.sin(a) * d, rnd(.95, 1.25), .28, 4) : build(kind, i.x + Math.cos(a) * d, i.z + Math.sin(a) * d, rnd(.92, 1.1), (r() * 8 | 0) * .7854); if (p) { homes.push(p); got++; if (!BOXES[kind]) mine.push(p) }
    }
    yield;
  }
  // buildings may have changed the ground next to a player's trees
  for (const p of mine) { const F = (FOOT[p.k] || .2) * p.s, y = F > .25 ? span(p.x, p.z, Math.max(F, .5))[0] + .08 : height(M, p.x, p.z); if (p.hit) p.hit.top += y - p.y; p.y = y }
  // on their own, arches also stand over the road here and there
  if (M.world) for (const { path, land, own } of M.routes) for (let i = 60, n = path.length; i < n - 50; i++) { if (i % 90 || r() < .35) continue; let ok = true; for (let q = i - 16; q <= i + 16 && ok; q++) if (!land[q] || !own[q]) ok = false; const [x, z] = path[i]; if (!ok || Math.hypot(x, z) < 40 || Math.hypot(x - M.goal.x, z - M.goal.z) < 45 || M.forts.some(f => Math.hypot(f.x - x, f.z - z) < 55) || M.decks.some(d => Math.hypot(d.x - x, d.z - z) < d.hl + 34)) continue;
    const A = path[i - 4], B = path[i + 4], yaw = Math.atan2(-(B[0] - A[0]), -(B[1] - A[1])), C = Math.cos(yaw), S = Math.sin(yaw), ends = [-1, 1].map(q => [x + C * 6.7 * q, z - S * 6.7 * q]), hs = ends.map(e => span(...e, 1.4)); if (Math.max(hs[0][1], hs[1][1]) - Math.min(hs[0][0], hs[1][0]) > 1 || ends.some(([a, b]) => !open(a, b, 2.2) || read(M.RD, a, b) < 6.2 || read(M.IN, a, b) < 4)) continue;
    const y = Math.min(hs[0][0], hs[1][0]) + .05, o = { part: true, y, b: worldAt(x, z) }; put('arch', x, z, 1, yaw, o); for (const [a, b] of ends) { solid(put('post', a, b, 1, yaw, o)); claim(a, b, 2.2) } claim(x, z, 5) }
  // along the road: poles with lamps, and fences whose ends meet
  for (const { path, land, own } of M.routes) for (let i = 8, n = path.length; i < n - 6; i++) if (land[i] && own[i] && land[i - 5] && land[Math.min(n - 1, i + 5)]) {
    if (i % 40 === 0) yield; const side = (i / 40 | 0) % 2 ? 1 : -1, off = (j, e) => { const p = path[j - 2], q = path[j + 2], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [path[j][0] - (q[1] - p[1]) / l * e, path[j][1] + (q[0] - p[0]) / l * e] }, yaw = Math.atan2(-(path[i + 1][0] - path[i][0]), -(path[i + 1][1] - path[i][1]));
    if (i % 17 === 0) place('pole', ...off(i, side * 7.2), 1, .5, 2.5, yaw + (side > 0 ? 0 : Math.PI));
    else if (i % 2 === 0 && (i / 26 | 0) % 3 === 1) { const A = off(i - 1, -side * 6.9), B = off(i + 1, -side * 6.9), l = Math.hypot(B[0] - A[0], B[1] - A[1]), ya = height(M, ...A), yb = height(M, ...B), x = (A[0] + B[0]) / 2, z = (A[1] + B[1]) / 2;
      if (Math.abs(l - 3) < .3 && Math.abs(yb - ya) < 1.1 && Math.abs(height(M, x, z) - (ya + yb) / 2) < .12 && [A, [x, z], B].every(q => free(q[0], q[1], .12, 2.5, 5.6))) { const p = put('fence', x, z, 1, Math.atan2(-(B[0] - A[0]), -(B[1] - A[1])), { tilt: Math.atan2(yb - ya, l), ends: [A, B] }); p.y = (ya + yb) / 2; solid(p) } }
  }
  for (const p of props) if (p.ends) { for (const [x, z] of [...p.ends, [p.x, p.z]]) claim(x, z, .8); delete p.ends }
  // a garden: things people leave around a house
  for (const h of homes) for (let q = 0; q < 8; q++) { const a = rnd(0, 6.283), e = SPAN[h.k] * h.s + rnd(1, 4.5); place(pickOne(r, ['barrel', 'bush', 'flowers', 'hay', 'crate', 'sign', 'lamp', (LIKE[M.themes[h.b]] || M.themes[h.b]) === 'snow' ? 'snowman' : 'well']), h.x + Math.cos(a) * e, h.z + Math.sin(a) * e, rnd(.85, 1.15), .3) }
  yield;
  // woods and rocks, thicker in some places than others
  for (const i of isl) {
    const area = 3.14 * i.r * i.r, nT = area / (isl.length > 90 && i.r < 30 ? 200 : 62);
    for (let t = 0; t < nT; t++) { if (t % 60 === 59) yield;
      const a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * 1.05, x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d; if (fbm(x * .03 + 200, z * .03 + 90, 2) < .43 && r() < .7) continue;
      const k = r() < .16 ? 'rock' : pickOne(r, TREES[M.themes[i.b | 0]]); place(k, x, z, k === 'rock' ? rnd(.6, 1.9) : rnd(.75, 1.35));
    }
    // ground cover: soft things you can drive through
    const cover = { meadow: ['grass', 'grass', 'flowers', 'lavender', 'mushroom', 'bush', 'reeds'], desert: ['grass', 'pebbles', 'pebbles', 'bush', 'bones', 'flowers'], snow: ['pebbles', 'grass', 'bush', 'reeds', 'stump'], autumn: ['grass', 'mushroom', 'mushroom', 'leaves', 'bush', 'stump', 'flowers'], tropic: ['grass', 'flowers', 'fern', 'fern', 'shell', 'bush', 'flowers'], dusk: ['grass', 'mushroom', 'mushroom', 'lavender', 'bush', 'pebbles'] , sands: ['grass', 'pebbles', 'pebbles', 'bones', 'bush', 'flowers'], lava: ['pebbles', 'pebbles', 'bones', 'stump', 'grass'], frost: ['pebbles', 'grass', 'bush', 'shard', 'shard'], jungle: ['fern', 'fern', 'fern', 'grass', 'flowers', 'bush', 'mushroom'] }[M.themes[i.b | 0]];
    for (let t = 0, nC = area / (i.r > 90 ? 15 : 9); t < nC; t++) { if (t % 250 === 249) yield; const a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * 1.08; place(pickOne(r, cover), i.x + Math.cos(a) * d, i.z + Math.sin(a) * d, rnd(.7, 1.35), .7, 1.2) }
    yield;
  }
  // small stones and grass at the edge of the road
  for (const { path, land, own } of M.routes) for (let i = 10, n = path.length; i < n - 6; i += 4) if (land[i] && own[i]) { if (i % 200 === 10) yield; const s = r() < .5 ? 1 : -1, dx = path[i + 1][0] - path[i][0], dz = path[i + 1][1] - path[i][1], l = Math.hypot(dx, dz) || 1, e = s * rnd(5.7, 7.2); place(pickOne(r, ['pebbles', 'grass', 'flowers', 'grass']), path[i][0] - dz / l * e, path[i][1] + dx / l * e, rnd(.7, 1.1), .7, 1.2) }
  // out at sea: boats, buoys and rocks, clear of the land, of each other and of every way across
  const lane = []; for (const { path } of M.routes) for (let i = 0; i < path.length; i += 4) lane.push(path[i]);
  for (let i = 0; i < 40 + isl.length * 1.5; i++) { if (i % 20 === 19) yield; const q = isl[r() * isl.length | 0], a = rnd(0, 6.283), d = q.r * 1.2 + rnd(10, 60), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d, k = pickOne(r, ['boat', 'buoy', 'searock', 'searock', 'boat']), s = rnd(.8, 1.5), R = SPAN[k] * s;
    if (span(x, z, R + 2)[1] > -5 || !open(x, z, R + 1) || lane.some(p => Math.hypot(p[0] - x, p[1] - z) < R + 9) || M.decks.some(e => Math.hypot(e.x - x, e.z - z) < e.hl + R + 12)) continue; put(k, x, z, s); claim(x, z, R) }
}

// ---------- seed maps: the shapes, the big landforms, the pieces along the road, and what grows ----------
// how far out the shore is in each direction, 1 for a plain circle. Never pulled in where a road comes ashore
function rim(i, a, shape) {
  const w = a - i.a; let d = shape === 1 ? Math.pow(.5 - .5 * Math.cos(5 * w), 1.4) : shape === 2 ? Math.pow(.5 - .5 * Math.cos(3 * w), 2) : shape === 3 ? (1 - .7071 / Math.max(Math.abs(Math.cos(w)), Math.abs(Math.sin(w)))) * 2.6 : shape === 4 ? Math.exp(-((Math.atan2(Math.sin(w), Math.cos(w)) / .55) ** 2)) * 1.25 : .5 + .3 * Math.sin(7 * w) + .2 * Math.sin(11 * w + 1);
  d = clamp(d, 0, 1.25); let door = 0; for (const q of i.out6 ? [...i.doors, ...i.out6] : i.doors || []) { const e = Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))); if (e < .85) door = Math.max(door, smooth((.85 - e) / .45)) } return 1 - .32 * d * (1 - door);
}
const swell = (style, n, x, z) => style === 1 ? Math.pow(1 - Math.abs(2 * n - 1), 2.6) * .85 : style === 2 ? (() => { const t = Math.pow(n, 1.5) * 1.7 * 5, f = Math.floor(t); return (f + smooth((t - f) / .4)) / 5 })() : style === 3 ? Math.max(0, n - .5) * 3.4 : Math.pow(n, 1.6) * .9 + (.5 + .5 * Math.sin(x * .045 + z * .02 + n * 7)) * .28;
function bigLand(i, x, z, t, h, n2, fbm, P) {
  const dx = x - i.x, dz = z - i.z, side = P.G.land & 1 ? -1 : 1, shore = smooth((t - 6) / 16);
  if (i.big === 'cliff') { const a = i.a + (P.G.land % 13 - 6) * .06, s = -(dx * Math.sin(a) + dz * Math.cos(a)) * side + (fbm(x * .02 + 50, z * .02, 3) - .5) * 34; return h + 17 * smooth(s / 7 + .5) * shore }
  const X = i.x + Math.cos(i.a) * side * i.r * .3 - x, Z = i.z - Math.sin(i.a) * side * i.r * .3 - z, R = i.r * .6, d = Math.hypot(X, Z) + (fbm(x * .03, z * .03, 3) - .5) * 20;
  if (i.big === 'crater') { const E = R * .66; return lerp(h, Math.max(i.e * .9, 3), (1 - smooth((d - E + 14) / 13)) * shore) + 24 * Math.exp(-(((d - E) / 9) ** 2)) * shore }
  const u = clamp(1 - d / R, 0, 1); return h + (Math.pow(u, 1.35) * 78 + u * (1 - Math.abs(2 * n2(x * .05, z * .05) - 1)) * 14) * shore;
}
const FORMS5 = ['crater', 'rings', 'ridge', 'ridge', 'pond', 'lake', 'volcano'];

// The pieces. Each is a name and what it is; the road picks from all of them, and only takes one where there's room and the road is straight or level enough.
// kick: ramps (len, up, hw wide, at: where across the road, n in a row)   fly: a raised road (up, hw, at)   bank: a wall to ride on (deg, wide, len, at)
// roll: the road itself goes up and down (n times, up)   strip: another surface   arch: things to drive through   junk: things to knock over   town: buildings   row: lines along the road   over: bridges
const mid = [0], left = [-3.4], right = [3.4], both = [-3.4, 3.4], K = (name, len, up, hw, at, n = 1, gap = 26) => ({ name, kind: 'kick', len, up, hw, at, n, gap }), W = (name, deg, wide, len, at) => ({ name, kind: 'bank', deg, wide, len, at }), Y = (name, up, hw, at, len) => ({ name, kind: 'fly', up, hw, at, len }), O = (name, n, up, wave) => ({ name, kind: 'roll', n, up, len: n * wave });
export const PIECES = [
  K('Kicker', 9, 1.3, 3.4, mid), K('Big kicker', 12, 2.2, 3.6, mid), K('Mega ramp', 15, 3.4, 3.8, mid), K('Tiny hop', 6, .8, 3.2, mid), K('Steep kicker', 7, 1.9, 3.4, mid), K('Long launch', 18, 2.6, 3.6, mid), K('Left kicker', 9, 1.5, 1.7, left), K('Right kicker', 9, 1.5, 1.7, right), K('Twin kickers', 9, 1.5, 1.7, both), K('Left launch', 13, 2.6, 1.7, left), K('Right launch', 13, 2.6, 1.7, right), K('Twin launch', 13, 2.6, 1.7, both),
  K('Double hop', 7, .9, 3.4, mid, 2, 24), K('Triple hop', 7, .9, 3.4, mid, 3, 24), K('Left double', 8, 1.3, 1.7, left, 2, 22), K('Right double', 8, 1.3, 1.7, right, 2, 22), K('Twin double', 8, 1.3, 1.7, both, 2, 22), K('Twin triple', 7, 1, 1.7, both, 3, 20), K('Left triple', 7, 1.1, 1.7, left, 3, 20), K('Right triple', 7, 1.1, 1.7, right, 3, 20), K('Needle ramp', 11, 1.7, 1.6, mid), K('Barn door ramp', 10, 1.6, 4.2, mid),
  O('Speed bumps', 4, .45, 13), O('Rollers', 4, .9, 19), O('Big rollers', 3, 1.6, 27), O('Camel hump', 1, 3.2, 42), O('Two humps', 2, 2.2, 33), O('Long swell', 2, 2.6, 48), O('Dip', 1, -2, 36), O('Double dip', 2, -1.6, 32), O('Washboard', 7, .35, 12), O('Whale back', 1, 4.4, 60), O('Little hump', 1, 1.4, 24), O('Three dips', 3, -1.2, 27), O('Rolling waves', 5, 1.1, 24), O('Deep hollow', 1, -3.4, 54),
  W('Left wall ride', 45, 4.2, 48, [-1]), W('Right wall ride', 45, 4.2, 48, [1]), W('Half-pipe', 45, 4, 48, [-1, 1]), W('Long left wall', 45, 4.4, 90, [-1]), W('Long right wall', 45, 4.4, 90, [1]), W('Long half-pipe', 42, 4, 84, [-1, 1]), W('Left bank', 28, 4.6, 60, [-1]), W('Right bank', 28, 4.6, 60, [1]), W('Bobsled run', 30, 4.4, 84, [-1, 1]), W('Steep left wall', 52, 4, 42, [-1]), W('Steep right wall', 52, 4, 42, [1]), W('Steep half-pipe', 50, 3.6, 42, [-1, 1]), W('High left wall', 47, 5.8, 60, [-1]), W('High right wall', 47, 5.8, 60, [1]), W('Stadium', 40, 6, 60, [-1, 1]), W('Left gutter', 36, 2.8, 66, [-1]), W('Right gutter', 36, 2.8, 66, [1]), W('Twin gutters', 36, 2.8, 66, [-1, 1]),
  Y('Tabletop', 1.6, 3.4, mid, 30), Y('Long table', 1.6, 3.4, mid, 48), Y('Flyover', 3, 3.2, mid, 48), Y('High flyover', 4, 3.2, mid, 60), Y('Balance beam', 1.6, 1.7, mid, 36), Y('High beam', 2.8, 1.8, mid, 48), Y('Left deck', 1.7, 1.7, left, 36), Y('Right deck', 1.7, 1.7, right, 36), Y('Twin decks', 1.7, 1.7, both, 36), Y('Boardwalk', .5, 3.6, mid, 42), Y('Left loft', 2.8, 1.7, left, 48), Y('Right loft', 2.8, 1.7, right, 48),
  ...[['Lone arch', 1, 1], ['Double arch', 2, 14], ['Triple arch', 3, 14], ['Arch tunnel', 6, 5], ['Long tunnel', 10, 5], ['Arch avenue', 4, 21], ['Grand gate', 2, 5], ['Royal road', 5, 18], ['Short tunnel', 4, 5], ['Arch parade', 7, 12], ['Old aqueduct', 8, 7], ['Triumph gate', 3, 5]].map(([name, n, gap]) => ({ name, kind: 'arch', n, gap, len: Math.max(6, (n - 1) * gap + 4) })),
  ...[['Barrel slalom', 'barrel', 's', 7], ['Hay slalom', 'hay', 's', 6], ['Crate slalom', 'crate', 's', 7], ['Barrel wall', 'barrel', 'w', 1], ['Hay wall', 'hay', 'w', 1], ['Crate wall', 'crate', 'w', 1], ['Double crate wall', 'crate', 'w', 2], ['Double hay wall', 'hay', 'w', 2], ['Bowling', 'barrel', 'b', 4], ['Snowman bowling', 'snowman', 'b', 4], ['Sign slalom', 'sign', 's', 8], ['Lamp slalom', 'lamp', 's', 7], ['Triple barrel wall', 'barrel', 'w', 3], ['Hay maze', 'hay', 'm', 8]].map(([name, thing, how, n]) => ({ name, kind: 'junk', thing, how, n, len: how === 's' ? n * 9 : how === 'm' ? n * 6 : how === 'b' ? 10 : n * 12 })),
  ...[['Village', 'hhhhhh', 3], ['One-street village', 'hhhh', 1], ['Long village', 'hhhhhhhhhh', 3], ['Farm', 'bhy', 1], ['Big farm', 'bhbyyh', 3], ['Mill hill', 'mhm', 1], ['Watch post', 'tt', 3], ['Tower street', 'tttttt', 3], ['Camp', 'cccc', 3], ['Big camp', 'cccccccc', 3], ['Hamlet', 'hhy', 3], ['Market street', 'chchch', 3], ['Church and houses', 'hthhth', 3], ['Old mills', 'mmmm', 3], ['Farm village', 'hbhhbh', 3], ['Lookout', 't', 1]].map(([name, plan, sides]) => ({ name, kind: 'town', plan, sides, len: Math.ceil(plan.length / (sides === 3 ? 2 : 1)) * 17 })),
  ...[['Tree avenue', 'tree', 9, 8], ['Long tree avenue', 'tree', 18, 8], ['Lamp road', 'lamp', 9, 9], ['Lamp mile', 'lamp', 16, 9], ['Column road', 'post', 8, 9], ['Temple road', 'post', 14, 8], ['Rock garden', 'rock', 10, 6], ['Flower mile', 'bed', 26, 3], ['Hedge road', 'hedge', 24, 2.6], ['Barrel road', 'barrel', 14, 5]].map(([name, thing, n, gap]) => ({ name, kind: 'row', thing, n, gap, len: n * gap })),
  ...[['Mud bath', MUD, 24], ['Long mud', MUD, 45], ['Ice patch', ICE, 27], ['Ice road', ICE, 54], ['Sand trap', SAND, 36], ['Cobbles', ROCK, 60]].map(([name, s, len]) => ({ name, kind: 'strip', s, len })),
  { name: 'Plank bridge', kind: 'over', hw: 2.7, up: 0 }, { name: 'Wide bridge', kind: 'over', hw: 4, up: 0 }, { name: 'Narrow bridge', kind: 'over', hw: 1.9, up: 0 }, { name: 'Humpback bridge', kind: 'over', hw: 2.9, up: 1.6 }, { name: 'High bridge', kind: 'over', hw: 3.2, up: 3 }];
const DECKED = new Set(['kick', 'fly', 'bank']), OVER = PIECES.flatMap((p, i) => p.kind === 'over' ? [i] : []);
// how straight and how level the road has to be, how much of it after the piece, in metres
const NEED = { kick: [.34, 28, .2], fly: [.26, 20, .18], bank: [1.1, 14, .3], roll: [.8, 12, .3], strip: [.6, 10, .3], arch: [.8, 12, .3], junk: [.8, 10, .3], town: [.8, 10, .3], row: [2, 8, .5] };
const SHARE = { kick: 1.25, roll: .8, bank: 1.7, fly: 1, arch: .7, junk: .8, town: 1.3, row: .7, strip: .55 };
const PER = {}; for (const p of PIECES) PER[p.kind] = (PER[p.kind] || 0) + 1;
// points on a road aren't evenly spaced, so everything is measured in metres along it
const along = R => { if (!R.cum) { const { path } = R, c = R.cum = new Float32Array(path.length); for (let i = 1; i < path.length; i++) c[i] = c[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]) } return R.cum };
const ahead = (R, k, m) => { const c = along(R), to = c[k] + m; let i = k; if (m >= 0) while (i < c.length - 1 && c[i] < to) i++; else while (i > 0 && c[i] > to) i--; return i };
function pickPieces(P, routes, r) {
  const out = [], used = new Map(), kinds = {}, forts = P.isl.filter(i => i.fort), sets = P.isl.filter(i => i.set), first = [];
  routes.forEach((R, ri) => { const { path, land, own, join, py } = R, cum = along(R), n = path.length, head = new Float32Array(n), ok = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const a = path[Math.max(0, i - 3)], b = path[Math.min(n - 1, i + 3)]; head[i] = Math.atan2(b[0] - a[0], b[1] - a[1]); const [x, z] = path[i]; ok[i] = land[i] && own[i] && !join[i] && Math.hypot(x, z) > 34 && Math.hypot(x - P.goal.x, z - P.goal.z) > 40 && !forts.some(f => Math.hypot(f.x - x, f.z - z) < 62) && !sets.some(f => Math.hypot(f.x - x, f.z - z) < f.set.need + 4) ? 1 : 0 }
    // well clear of every other road
    routes.forEach((o, oi) => { if (oi === ri) return; for (let i = 0; i < n; i += 2) if (ok[i]) for (let k = 0; k < o.path.length; k += 4) { const dx = o.path[k][0] - path[i][0], dz = o.path[k][1] - path[i][1]; if (dx * dx + dz * dz < 484 && o.own[k] && (oi < ri || !o.join[k] || true)) { ok[i] = 0; if (i + 1 < n) ok[i + 1] = 0; break } } });
    let i = 0, from = 0; while (i < n - 5) {
      if (!ok[i]) { i++; from = i; continue } if (cum[i] - cum[from] < 13) { i++; continue } let e = i; while (e < n && ok[e]) e++; const room = cum[e - 1] - cum[i]; if (room < 22) { i = e; continue }
      const list = []; let sum = 0; let lo = head[i], hi = head[i]; const bend = [0], rise = [0]; let was = head[i]; for (let k = i + 1; k < e; k++) { let d = head[k] - was; d -= Math.round(d / 6.2832) * 6.2832; was += d; lo = Math.min(lo, was); hi = Math.max(hi, was); bend.push(hi - lo); const q = Math.max(i, k - 5); rise.push(Math.max(rise[k - i - 1], Math.abs(py[k] - py[q]) / Math.max(6, cum[k] - cum[q]))) }
      PIECES.forEach((p, id) => { if (p.kind === 'over') return; const [turn, after, slope] = NEED[p.kind], L = p.kind === 'kick' ? p.len + (p.n - 1) * p.gap : p.len; if (L + after > room) return; if (bend[Math.min(ahead(R, i, p.kind === 'kick' ? L + after : L) - i, bend.length - 1)] > turn || rise[Math.min(ahead(R, i, L) - i, rise.length - 1)] > slope) return;
        const w = SHARE[p.kind] / (1 + 1.6 * (kinds[p.kind] || 0) + 8 * (used.get(id) || 0)) / Math.sqrt(PER[p.kind] / 12) * (.5 + L / 45 + (p.kind === 'kick' ? p.n * .5 : 0)); sum += w;   // the ones that need a lot of room come first where there is room
        list.push([sum, id, L]) });
      const x = r() * sum, skip = r(); if (!list.length) { i += 5; continue } const [, id, L] = list.find(a => a[0] > x) || list.at(-1); const a = i, b = Math.min(e - 1, ahead(R, i, L)); used.set(id, (used.get(id) || 0) + 1); kinds[PIECES[id].kind] = (kinds[PIECES[id].kind] || 0) + 1; out.push({ id, route: ri, a, b });
      i = ahead(R, b, 11 + skip * 24 + (PIECES[id].kind === 'kick' ? 24 : 0)); if (i <= b) break; let c = b; while (c < i) if (!ok[c++]) from = c;
    } });
  return out;
}
// a spot beside the road at point k: [x, z, the road's direction]
const beside = (path, k, off) => { const a = path[Math.max(0, k - 2)], b = path[Math.min(path.length - 1, k + 2)], yaw = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])); return [path[k][0] + Math.cos(yaw) * off, path[k][1] - Math.sin(yaw) * off, yaw] };
function strip(M, { path }, p) { const s = PIECES[p.id].s; for (let k = p.a; k <= p.b; k++) for (let v = -5; v <= 5; v += 1.6) { const [x, z] = beside(path, k, v), i = Math.round((x - M.x0) / STEP), j = Math.round((z - M.z0) / STEP), q = j * M.NX + i; if (M.RD[q] < 5) M.SF[q] = s } }
function lay5(M, R, p) {
  const q = PIECES[p.id], { path } = R, add = [], cap = v => { R.cap ||= new Float32Array(path.length); for (let k = p.a; k <= p.b; k++) R.cap[k] = v };
  if (q.kind === 'kick') for (let c = 0; c < q.n; c++) { const k = ahead(R, p.a, c * q.gap + q.len / 2); for (const off of q.at) { const [x, z, yaw] = beside(path, k, off), dx = -Math.sin(yaw), dz = -Math.cos(yaw), l = q.len / 2, y0 = height(M, x - dx * l, z - dz * l) - .05; add.push({ kind: 'ramp', x, z, yaw, hw: q.hw, hl: l, y0, y1: Math.max(y0, height(M, x + dx * l, z + dz * l)) + q.up }) } }
  else if (q.kind === 'fly') { const m = Math.max(9, q.up * 4.6), ks = [p.a, ahead(R, p.a, m), ahead(R, p.b, -m), p.b]; for (const off of q.at) { const P4 = ks.map((k, i) => { const [x, z] = beside(path, k, off); return [x, height(M, x, z) + (i % 3 ? q.up : -.05), z] }); for (let i = 0; i < 3; i++) { const A = P4[i], B = P4[i + 1], w = Math.hypot(B[0] - A[0], B[2] - A[2]), g = (B[1] - A[1]) / w, o = i === 1 ? .15 : 0; if (w < 5) return false; add.push({ kind: 'deck', x: (A[0] + B[0]) / 2, z: (A[2] + B[2]) / 2, yaw: Math.atan2(-(B[0] - A[0]), -(B[2] - A[2])), hw: q.hw, hl: w / 2 + o, y0: A[1] - g * o, y1: B[1] + g * o, end: i }) } } }
  else { const n = Math.max(4, Math.round(q.len / 6)), at = c => ahead(R, p.a, c * q.len / n); for (const side of q.at) for (let c = 0; c < n; c++) { const k = at(c), k2 = at(c + 1), deg = q.deg * Math.min(1, (Math.min(c, n - 1 - c) + 1) / 3), b = Math.tan(deg * Math.PI / 180), hw = q.wide * Math.cos(deg * Math.PI / 180) / 2, A = beside(path, k, side * 3), B = beside(path, k2, side * 3), ya = height(M, A[0], A[1]), yb = height(M, B[0], B[1]), w = Math.hypot(B[0] - A[0], B[1] - A[1]), yaw = Math.atan2(-(B[0] - A[0]), -(B[1] - A[1])), rise = b * hw - .02;
      if (w < 3) return false; const g = (yb - ya) / w, o = .35; add.push({ kind: 'bank', x: (A[0] + B[0]) / 2 + Math.cos(yaw) * side * hw, z: (A[1] + B[1]) / 2 - Math.sin(yaw) * side * hw, yaw, hw, hl: w / 2 + o, y0: ya + rise - g * o, y1: yb + rise + g * o, bank: side * b, low: Math.min(ya, yb) - .16 }) } }
  for (const d of add) { d.piece = p; if (Math.min(d.y0, d.y1) < 1.2 && !d.bank || M.decks.some(o => o.piece !== p && Math.hypot(o.x - d.x, o.z - d.z) < o.hl + d.hl + 8 && cross(o, d))) return false }
  // nothing may stick out over the water
  if (add.some(d => { const i = Math.round((d.x - M.x0) / STEP), j = Math.round((d.z - M.z0) / STEP); return M.IN[j * M.NX + i] < 5 + d.hw })) return false;
  if (q.kind !== 'bank' && q.at[0] === 0) cap(q.kind === 'fly' ? 15 : q.up > 2 ? 15 : 19); M.decks.push(...add); return true;
}
// a wall stands on posts: the ground under it stays at the foot of it, and behind it below its top edge
function under5(M, d) { const { x0, z0, NX, NZ, H, FL } = M, c = Math.cos(d.yaw), n = Math.sin(d.yaw), R = d.hl + d.hw + 8, side = Math.sign(d.bank), top = Math.min(d.y0, d.y1) + Math.abs(d.bank) * d.hw - .7;
  for (let b = Math.max(1, Math.floor((d.z - R - z0) / STEP)); b <= Math.min(NZ - 2, (d.z + R - z0) / STEP); b++) for (let a = Math.max(1, Math.floor((d.x - R - x0) / STEP)); a <= Math.min(NX - 2, (d.x + R - x0) / STEP); a++) { const dx = x0 + a * STEP - d.x, dz = z0 + b * STEP - d.z, f = -(dx * n + dz * c), s = (dx * c - dz * n) * side, k = b * NX + a; if (Math.abs(f) > d.hl + 4.3 || s < -d.hw - 2.4 || s > d.hw + 5) continue; const y = d.y0 + (d.y1 - d.y0) * (clamp(f, -d.hl, d.hl) + d.hl) / (2 * d.hl) - Math.abs(d.bank) * d.hw; H[k] = Math.min(H[k], s < d.hw + .8 ? y - (s < -d.hw - .2 ? .05 : .16) : Math.max(y - .16, top)); FL[k] = 1 } }
// every bridge on the way gets a style of its own
function bridges(M, r) { const out = []; for (const d of M.decks) { if (d.kind !== 'bridge') { out.push(d); continue } const id = OVER[r() * OVER.length | 0], q = PIECES[id], p = { id, route: 0, over: true }; d.hw = q.hw; d.piece = p; M.pieces.push(p); if (!q.up || d.hl < 9) { out.push(d); continue }
  const m = (d.y0 + d.y1) / 2 + Math.min(q.up, d.hl * .16), dx = -Math.sin(d.yaw) * d.hl / 2, dz = -Math.cos(d.yaw) * d.hl / 2; out.push({ ...d, x: d.x - dx, z: d.z - dz, hl: d.hl / 2 + .1, y1: m }, { ...d, x: d.x + dx, z: d.z + dz, hl: d.hl / 2 + .1, y0: m }) } M.decks.length = 0; M.decks.push(...out) }
function binDecks(M) { M.dbin = new Map(); for (const d of M.decks) { const R = d.hl + d.hw + 1; for (let a = Math.floor((d.x - R) / 24); a <= Math.floor((d.x + R) / 24); a++) for (let b = Math.floor((d.z - R) / 24); b <= Math.floor((d.z + R) / 24); b++) { const k = a * 4096 + b, l = M.dbin.get(k); l ? l.push(d) : M.dbin.set(k, [d]) } } }

// What stands where: every spot has a size, and the theme only decides which thing of that size stands there. So another theme is the same map.
// role: [room it needs, how wide its foot is]
const ROLE = { small: [1.75, .86], tree: [2.1, .86], tall: [3.1, 1.1], rock: [1.55, .7], home: [5.15, 4.42], barn: [7.2, 6.84], mill: [5.2, 3.4], tower: [2.95, 2.98], camp: [3.3, 2.56], shrub: [1, .4], bit: [.7, .2] };
const SAME = { meadow: { small: ['pine', 'pine', 'oak'], tree: ['oak', 'oak', 'pine'], tall: ['oak', 'pine'], tower: ['tower', 'light'], mill: 'mill', barn: 'barn', shrub: 'bush', bit: ['grass', 'grass', 'flowers', 'lavender', 'mushroom', 'pebbles'] },
  desert: { small: ['cactus', 'cactus', 'dead'], tree: ['cactus', 'dead', 'cactus'], tall: ['palm', 'cactus'], tower: ['tower', 'tower'], mill: 'mill', barn: 'barn', shrub: 'bush', bit: ['grass', 'pebbles', 'pebbles', 'bones', 'flowers', 'grass'] }, tropic: { small: ['pine', 'oak', 'oak'], tree: ['oak', 'oak', 'oak'], tall: ['palm', 'palm'], tower: ['light', 'tower'], mill: 'mill', barn: 'barn', shrub: 'bush', bit: ['grass', 'flowers', 'shell', 'flowers', 'mushroom', 'grass'] }, dusk: { small: ['pine', 'dead', 'pine'], tree: ['oak', 'pine', 'dead'], tall: ['oak', 'dead'], tower: ['light', 'tower'], mill: 'mill', barn: 'barn', shrub: 'bush', bit: ['grass', 'mushroom', 'lavender', 'pebbles', 'mushroom', 'grass'] },
  sands: { small: ['cactus', 'column', 'dead'], tree: ['cactus', 'dead', 'column'], tall: ['palm', 'palm'], tower: ['tower', 'obelisk'], mill: 'tower', barn: 'pyramid', shrub: 'bush', bit: ['grass', 'pebbles', 'pebbles', 'bones', 'flowers', 'grass'] }, lava: { small: ['dead', 'column', 'dead'], tree: ['dead', 'dead', 'column'], tall: ['vent', 'dead'], tower: ['obelisk', 'tower'], mill: 'tower', barn: 'house', shrub: 'stump', bit: ['pebbles', 'pebbles', 'bones', 'grass', 'bones', 'pebbles'] },
  frost: { small: ['pine', 'pine', 'dead'], tree: ['pine', 'crystal', 'pine'], tall: ['pine', 'crystal'], tower: ['light', 'tower'], mill: 'light', barn: 'barn', shrub: 'bush', bit: ['pebbles', 'grass', 'shard', 'shard', 'pebbles', 'grass'] }, jungle: { small: ['oak', 'column', 'oak'], tree: ['oak', 'oak', 'palm'], tall: ['palm', 'giant'], tower: ['idol', 'obelisk'], mill: 'tower', barn: 'pyramid', shrub: 'fern', bit: ['fern', 'grass', 'flowers', 'mushroom', 'fern', 'flowers'] } };
function* nature5(M, r, rnd, fbm, { read, claim, open, free, span, put, solid }) {
  const T = SAME[M.themes[0]] || SAME.meadow, { isl } = M, wild = !M.G.mid;   // since ENDDAY trees and rocks stand in a few woods, with open ground between them to drive on
  const kindOf = (role, v) => { const k = role === 'rock' ? 'rock' : role === 'home' ? 'house' : role === 'camp' ? 'tent' : T[role]; return Array.isArray(k) ? k[v * k.length | 0] : k };
  // one thing in its spot, no matter what it is
  const spot = (role, x, z, s, even = .8, shore = 2.5, thing) => { const [R0, F0] = ROLE[role], R = R0 * s, F = Math.max(.5, F0 * s, (thing && FOOT[thing] || 0) * s), v = r(), yaw = rnd(0, 6.283); if (!free(x, z, R, shore)) return null; const [lo, hi] = span(x, z, F); if (hi - lo > even * 2 * F || R > 1.4 && span(x, z, R * .8)[1] - lo > 1.5 * s) return null;
    const k = thing || kindOf(role, v), p = put(k, x, z, s * Math.min(1.25, R0 / SPAN[k]), yaw); p.y = lo + (F0 > .25 ? .08 : 0); claim(x, z, R); solid(p); return p };
  const raise = (role, x, z, s, yaw, slope = 5.5, road = 9.2, extra) => { const [R0, W0] = ROLE[role], wide = W0 * s, R = R0 * s, v = r(); if (!free(x, z, R, 4) || read(M.RD, x, z) < road + wide || read(M.IN, x, z) < 4.5 + wide) return null; const [lo, hi] = span(x, z, wide + 2); if (hi - lo > slope || lo < 1.2) return null; const y = (lo + hi) / 2; pad(M, x, z, y, wide + 1.6, 7, true); const [a, c] = span(x, z, wide); if (c - a > .3) return null;
    const k = kindOf(role, v), p = put(k, x, z, s * Math.min(1, R0 / SPAN[k], BOXES[k] ? W0 / Math.hypot(BOXES[k][0], BOXES[k][1]) : 1), yaw, role === 'home' ? extra : undefined); p.y = a + .05; claim(x, z, R); solid(p); homes.push([x, z, R]); return p };
  const homes = [], newer = wild && !/sands|lava|jungle|frost/.test(M.themes[0]) && M.G.nature % 5 < 3 ? { new: true } : undefined;   // on about half the maps the villages are modern
  // the pieces along the road: buildings first, because they change the ground
  for (const p of M.pieces) { const q = PIECES[p.id]; if (q.kind !== 'town') continue; const { path } = M.routes[p.route]; let n = 0; [...q.plan].forEach((c, i) => { const role = { h: 'home', b: 'barn', m: 'mill', t: 'tower', c: 'camp', y: 'home' }[c], two = q.sides === 3, side = two ? i % 2 ? 1 : -1 : p.a % 2 ? 1 : -1, k = ahead(M.routes[p.route], p.a, ((two ? i >> 1 : i) + .5) * 17), w = ROLE[role][1]; if (k >= path.length) return;
      for (const more of [0, 3, 7]) { const [x, z, yaw] = beside(path, k, side * (9.9 + w + more)); if (raise(role, x, z, 1, Math.atan2(-side * Math.cos(yaw), side * Math.sin(yaw)), 9, undefined, newer)) { n++; break } } }); if (n < Math.min(2, q.plan.length)) p.gone = true; yield }
  // a landmark and a few homes on every island, a small town on some of the big ones
  for (const i of isl) { if (i.r < 30 && isl.length > 90 && r() < .6) continue; const want = Math.max(1, Math.round(i.r * i.r / (wild ? 1500 : 700))), q0 = r();
    if (i.r > 85 && !i.fort && !i.big && !i.set && r() < (wild ? .8 : .55)) for (let q = 0; q < 24; q++) { const a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * .7, X = i.x + Math.cos(a) * d, Z = i.z + Math.sin(a) * d, [lo, hi] = span(X, Z, 16); if (hi - lo > 8 || lo < 1.5) continue; const t = rnd(0, 1.57); for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) raise('home', X + u * 14 * Math.cos(t) + v * 13.5 * Math.sin(t), Z - u * 14 * Math.sin(t) + v * 13.5 * Math.cos(t), 1, t + (r() * 4 | 0) * Math.PI / 2, 5.5, 9.2, newer); break }
    for (let t = 0, got = 0; t < want * 14 && got < want; t++) { const x = r(), role = !got && t < want * 7 ? (i.r > 40 ? ['barn', 'mill', 'tower'][q0 * 3 | 0] : ['tower', 'home', 'camp'][q0 * 3 | 0]) : x < .6 ? 'home' : x < .75 ? 'camp' : x < .9 ? 'tower' : 'barn', a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * .9; if (raise(role, i.x + Math.cos(a) * d, i.z + Math.sin(a) * d, 1, (r() * 8 | 0) * .7854, 5.5, 9.2, newer)) got++ } yield }
  for (const p of M.pieces) { const q = PIECES[p.id]; if (p.over || p.gone) continue; const R = M.routes[p.route], { path } = R;
    if (q.kind === 'arch') { let n = 0; for (let i = 0; i < q.n; i++) { const k = ahead(R, p.a, 1 + i * q.gap); if (k > p.b) break; const [x, z, yaw] = beside(path, k, 0), ends = [-6.7, 6.7].map(o => beside(path, k, o)), hs = ends.map(e => span(e[0], e[1], 1.4)); if (Math.max(hs[0][1], hs[1][1]) - Math.min(hs[0][0], hs[1][0]) > 1.6 || ends.some(e => !open(e[0], e[1], 1.6) || read(M.IN, e[0], e[1]) < 4)) continue;
        const o = { part: true, y: Math.min(hs[0][0], hs[1][0]) + .05, b: 0, piece: 1 }; put('arch', x, z, 1, yaw, o); for (const e of ends) solid(put('post', e[0], e[1], 1, yaw, o)); n++; p.ends = [...(p.ends || []), ...ends] } for (const e of p.ends || []) claim(e[0], e[1], 2.2); if (!n) p.gone = true }
    else if (q.kind === 'junk') { const lay = (m, off) => { const k = ahead(R, p.a, m); if (k > p.b || k < 1) return; const t = (R.cum[p.a] + m - R.cum[k]) / Math.max(.1, R.cum[k] - R.cum[k - 1]), [x0, z0, yaw] = beside(path, k, off), x = x0 + (path[k][0] - path[k - 1][0]) * t, z = z0 + (path[k][1] - path[k - 1][1]) * t, y = height(M, x, z) + .1; solid(put(q.thing, x, z, 1, yaw, { y, piece: 1 })) };
      if (q.how === 's') for (let i = 0; i < q.n; i++) lay(i * 9 + 3, i % 2 ? 1.7 : -1.7); else if (q.how === 'w') for (let i = 0; i < q.n; i++) for (let o = -3.4; o <= 3.5; o += 1.7) lay(i * 12 + 4, o * (q.thing === 'hay' ? 1.15 : 1)); else if (q.how === 'b') for (let i = 0; i < q.n; i++) for (let o = 0; o <= i; o++) lay(1 + i * 2.2, (o - i / 2) * 1.9); else for (let i = 0; i < q.n; i++) for (const o of [-3.2, -1.1, 1.1, 3.2]) if (r() < .5) lay(i * 6 + 1, o) }
    else if (q.kind === 'row') for (let i = 0; i < q.n; i++) for (const s of [-1, 1]) { const k = ahead(R, p.a, i * q.gap), big = q.thing === 'tree', [x, z] = beside(path, Math.min(k, p.b), s * (big ? 8.4 : 7.4)); q.thing === 'post' ? spot('small', x, z, .9, 1, 2.5, 'column') : big ? spot('tree', x, z, 1, 1) : q.thing === 'lamp' || q.thing === 'barrel' ? spot('shrub', x, z, 1, 1.2, 2.5, q.thing) : q.thing === 'rock' ? spot('rock', x, z, .85, 1.2) : q.thing === 'hedge' ? spot('shrub', x, z, 1, 1.2) : spot('bit', x, z, 1, 1.2, 2.5, 'flowers') }
    yield }
  M.pieces = M.pieces.filter(p => !p.gone);
  for (const [x, z, R] of homes) for (let q = 0; q < 6; q++) { const a = rnd(0, 6.283), e = R + rnd(1.1, 4.5), v = r(); spot('shrub', x + Math.cos(a) * e, z + Math.sin(a) * e, 1, .4, 2.5, ['barrel', 'crate', 'hay', 'sign', 'lamp', 'flowers', 'barrel', 'bush'][v * 8 | 0]) }
  yield;
  // wooden fences beside some stretches of road. They break when you hit them
  if (wild) { const ends = []; for (const { path, land, own } of M.routes) for (let i = 8, n = path.length, on = false; i < n - 6; i += 2) { if (i % 24 === 8) { on = r() < .3; yield } if (!on || !land[i] || !own[i] || !land[i - 5] || !land[Math.min(n - 1, i + 5)]) continue; const side = (i / 72 | 0) % 2 ? 1 : -1, off = j => { const a = path[j - 2], b = path[j + 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [path[j][0] - (b[1] - a[1]) / l * side * 6.9, path[j][1] + (b[0] - a[0]) / l * side * 6.9] }, A = off(i - 1), B = off(i + 1), l = Math.hypot(B[0] - A[0], B[1] - A[1]), ya = height(M, ...A), yb = height(M, ...B), x = (A[0] + B[0]) / 2, z = (A[1] + B[1]) / 2;
    if (Math.abs(l - 3) < .3 && Math.abs(yb - ya) < 1.1 && Math.abs(height(M, x, z) - (ya + yb) / 2) < .12 && [A, [x, z], B].every(q => free(q[0], q[1], .12, 2.5, 5.6))) { const p = put('fence', x, z, 1, Math.atan2(-(B[0] - A[0]), -(B[1] - A[1])), { tilt: Math.atan2(yb - ya, l) }); p.y = (ya + yb) / 2; solid(p); ends.push(A, [x, z], B) } } for (const [x, z] of ends) claim(x, z, .8) }
  // every tree, rock and flower
  for (const i of isl) { const area = 3.14 * i.r * i.r, tiny = isl.length > 90 && i.r < 30, nT = area / (tiny ? wild ? 320 : 200 : wild ? 150 : 66);
    for (let t = 0; t < nT; t++) { if (t % 60 === 59) yield; const a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * 1.05, x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d, w = r(), v = r(), s = rnd(.75, 1.3); if (fbm(x * .03 + 200, z * .03 + 90, 2) < (wild ? .52 : .43) && w < (wild ? .94 : .7)) continue; spot(v < .15 ? 'rock' : v < .45 ? 'small' : v < .85 ? 'tree' : 'tall', x, z, s) }
    for (let t = 0, nC = area / (i.r > 90 ? 16 : 10); t < nC; t++) { if (t % 250 === 249) yield; const a = rnd(0, 6.283), d = Math.sqrt(r()) * i.r * 1.08, v = r(); spot(v < .14 ? 'shrub' : 'bit', i.x + Math.cos(a) * d, i.z + Math.sin(a) * d, rnd(.75, 1.3), .7, 1.2) } yield }
  const lane = []; for (const { path } of M.routes) for (let i = 0; i < path.length; i += 4) lane.push(path[i]);
  for (let i = 0; i < (wild ? 110 + isl.length * 3 : 40 + isl.length * 1.5); i++) { if (i % 20 === 19) yield; const q = isl[r() * isl.length | 0], a = rnd(0, 6.283), d = q.r * 1.2 + rnd(10, 60), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d, k = pickOne(r, wild ? ['boat', 'buoy', 'sail', 'sail', 'trawler', 'stack', 'searocks', 'searocks', 'searock'] : ['boat', 'buoy', 'searock', 'searock', 'boat']), s = rnd(.8, 1.5), R = SPAN[k] * s; if (span(x, z, R + 2)[1] > -5 || !open(x, z, R + 1) || lane.some(p => Math.hypot(p[0] - x, p[1] - z) < R + 9) || M.decks.some(e => Math.hypot(e.x - x, e.z - z) < e.hl + R + 12)) continue; put(k, x, z, s); claim(x, z, R) }
}
const pickOne = (r, a) => a[r() * a.length | 0];

// ---------- v6: wonders, the huge things the road goes through, up or over, and shortcuts nobody built a road to ----------
// Everything about a wonder is measured from the middle of its island, with v along the road and u to the right of it. h is metres above the level ground there.
// way: the road through it, [u, v, h, how]: 0 on the ground, 1 on a deck, 2 in the air
export const WONDERS = { spiral: 'Spiral climb', corkscrew: 'Corkscrew drop', castle: 'Giant castle', colossus: 'Colossus', head: 'Giant head', hand: 'Giant hand', loop: 'Loop-the-loop', volcano: 'Volcano jump', cave: 'Crystal cave', stones: 'Sky stones', coaster: 'Rollercoaster' };
const ODDS = { spiral: 1.6, corkscrew: 1, castle: 1.7, colossus: 1, head: .9, hand: .9, loop: 1.4, volcano: 1, cave: .8, stones: .9, coaster: 1.1 };
function pickWonders(G, level) {
  const r = mulberry(stir(G.wonders + 8e6)), want = level === 'x' || level === 'h' ? 2 : level === 'p' ? 1 : 1 + (r() < (level === 'e' ? .35 : .6) ? 1 : 0), out = new Map(), left = Object.keys(ODDS); let at = 2 + (r() * 2 | 0);
  for (let i = 0; i < want; i++) { let sum = 0, x = r(); for (const k of left) sum += ODDS[k]; x *= sum; let kind = left[0]; for (const k of left) { x -= ODDS[k]; if (x <= 0) { kind = k; break } } if (level === 'x' && !i) kind = 'spiral'; left.splice(left.indexOf(kind), 1); if (kind === 'corkscrew' && !G.mid) { out.end = wonder(kind, level, r, true); continue } out.set(at, wonder(kind, level, r)); at += 2 + (r() * 2 | 0) }
  return out;
}
// a loop's track, t from 0 to 1: f metres on from where it's entered, h up, s to the right, and which way it points. It comes down further on than it went up
export const LOOP_W = 2.5, GATE = 6.4, WALL = 8, ALONE = 45; const LANE = 3;
export const loopPos = (R, g, side, t) => { const q = t * 6.28319, df = g + 6.28319 * R * Math.cos(q), dh = 6.28319 * R * Math.sin(q), a = Math.atan2(dh, df); return { f: g * t + R * Math.sin(q), h: R - R * Math.cos(q), s: side * LANE * (2 * smooth(t) - 1), a: a < -1e-9 ? a + 6.28319 : a, l: Math.hypot(df, dh) } };
function wonder(kind, level, r, end = false) {
  const L = { e: 0, n: 1, h: 2, x: 3 }[level] ?? 1, rnd = (a, b) => a + r() * (b - a), way = [], dir = r() < .5 ? -1 : 1, look = r() * 1000 | 0, W = { kind, dir, look, L, way, hw: [3.6, 3.2, 2.9, 2.45][L], rail: [1, 1, .6, .5][L], pads: [], solid: [], loops: [], lava: null };
  let u = 0, v = 0, a = 0, h = 0; const put = how => way.push([u, v, h, how]), start = V => { v = V; put(0) };
  const go = (len, up = 0, how = 1) => { const n = Math.max(1, Math.round(len / 1.5)); for (let i = 0; i < n; i++) { u += Math.sin(a) * len / n; v += Math.cos(a) * len / n; h += up / n; put(how) } };
  const turn = (R, q, up = 0, how = 1) => { const n = Math.max(2, Math.round(Math.abs(q) * R / 1.5)), s = 2 * R * Math.sin(Math.abs(q) / n / 2); for (let i = 0; i < n; i++) { a += q / n / 2; u += Math.sin(a) * s; v += Math.cos(a) * s; a += q / n / 2; h += up / n; put(how) } };
  const leap = (len, down = h) => { const h0 = h; go(len, -down, 2); h = h0 - down };
  const box = (U, V, hw, hd, y0, y1, q = 0) => W.solid.push({ u: U, v: V, hw, hd, y0, y1, a: q }), post = (U, V, R, y0, y1) => W.solid.push({ u: U, v: V, r: R, y0, y1 });
  if (kind === 'spiral') { const R = W.R = [19, 17, 15.5, 14.5][L] + rnd(0, 2.5), n = W.n = L === 0 ? 1 : L === 3 ? 2 + (r() < .5 ? 1 : 0) : r() < .75 ? 2 : 1, per = W.per = rnd(5.8, 7.2), v0 = W.v0 = -14; start(v0 - 18); go(12, 0, 0); go(6, .5); turn(R, dir * 6.28319 * n, per * n - .5); W.H = h; go(8); go(7, 1.3); W.top = v; leap(24 + 5 * n);
    post(dir * R, v0, W.core = R - W.hw - (L > 1 ? 3 : 1.2), 0, W.H + 1.5); W.need = Math.max(2 * R + W.hw + 20, 64); W.pads = [[dir * R, v0, R + W.hw + 4], [0, v0 - 18, 11], [0, 24, 15]] }
  // at the end of a map: a wall right across the island, a ramp over it, and the finish at the bottom of the drop. The sides are solid all the way down
  else if (kind === 'corkscrew' && end) { const R = W.R = [18, 16.5, 15, 14][L] + rnd(0, 2), n = W.n = L > 1 ? 2 : r() < .5 ? 1 : 2, per = W.per = rnd(5.8, 6.6), H = W.H = per * n, run = H / .3, flat = R + W.hw + 6, A = 12 + run + 3 + flat, far = Math.ceil(Math.sqrt((R + W.hw + GOAL_R + 3) ** 2 - R * R)), B = far + 15, v0 = W.v0 = (A - B) / 2; W.rail = 1; W.guard = 5; start(v0 - A); go(6, 0, 0); go(6, .5); go(run - 3, H - .5); go(flat + 6); turn(R, dir * 6.28319 * n, -H); go(8, 0, 0); W.end = v0 + far; W.bar = v0 - R - W.hw - 3.5; W.core = R - W.hw - 1.2; post(dir * R, v0, W.core, 0, H + 1); W.need = (A + B) / 2 + 8;
    W.pads = [[dir * R, v0, R + W.hw + 4], [0, W.end, 14], [0, v0 + far / 2, 11]]; for (let V = v0 - A + 4; V < v0; V += 10) W.pads.push([0, V, 12]) }
  else if (kind === 'corkscrew') { const R = W.R = [18, 16.5, 15, 14][L] + rnd(0, 2), n = W.n = L > 1 ? 2 : r() < .5 ? 1 : 2, per = W.per = rnd(5.8, 6.6), H = W.H = per * n, run = H / .3, v0 = W.v0 = 6; start(v0 - run - 12); go(6, 0, 0); go(6, .5); go(run - 3, H - .5); go(3); turn(R, dir * 6.28319 * n, -H); go(8, 0, 0); W.core = R - W.hw - 1.2; post(dir * R, v0, W.core, 0, H + 1); W.need = Math.max(2 * R + W.hw + 20, run + 26); W.pads = [[dir * R, v0, R + W.hw + 4], [0, v0 - run / 2, run / 2 + 9]] }
  else if (kind === 'castle') { const H = W.H = rnd(7.4, 9.6), run = W.run = H / .31, d = dir, T = 8.5; W.v1 = -46; W.w = rnd(25, 31); start(-54); go(18, 0, 0); turn(T, d * Math.PI / 2, 0, 0); go(2, 0, 0); turn(T, -d * Math.PI / 2, 0, 0); go(run, H); turn(T, -d * Math.PI / 2); go(2); turn(T, d * Math.PI / 2); W.v2 = v - T - 1; go(6); go(6, 1.1); W.top = v; leap(24);
    const w = W.w, b = W.v2, f = W.v1, wall = H - .9; for (const s of [-1, 1]) { box(s * w, (b + f) / 2, 1.3, (b - f) / 2, 0, wall); box(s * (w + 7) / 2, f, (w - 7) / 2, 1.3, 0, wall); for (const V of [f, b]) post(s * w, V, 3.6, 0, H + 6); post(s * 8.4, f, 3, 0, H + 9) } box(0, b, w, 1.3, 0, wall); W.kv = (b + f) / 2 - 2; W.ku = -d * (w - 10); W.kh = rnd(19, 32); box(W.ku, W.kv, 5.5, 5.5, 0, W.kh); W.need = Math.max(b + 58, 84); W.pads = [[0, (b + f) / 2, Math.hypot(w, (b - f) / 2) + 5], [0, W.top + 24, 14], [0, f - 14, 11]] }
  else if (kind === 'colossus') { const s = W.s = rnd(1, 1.75); start(-30); go(60, 0, 0); for (const q of [-1, 1]) box(q * 8.6 * Math.sqrt(s), 0, 2.6 * s, 3.4 * s, 0, 14 * s); W.need = 56; W.pads = [[0, 0, 24], [0, -24, 10], [0, 24, 10]] }
  else if (kind === 'head') { const s = W.s = rnd(1, 1.6); start(-30); go(60, 0, 0); for (const q of [-1, 1]) box(q * (5.4 + 3.2 * s), 0, 3.2 * s, 9 * s, 0, 30 * s); W.need = 56; W.pads = [[0, 0, 22], [0, -24, 10], [0, 24, 10]] }
  else if (kind === 'hand') { const H = W.H = rnd(7.5, 11), run = W.run = H / .3; start(-run - 14); go(6, 0, 0); go(run, H); go(9); go(6, 1.4); W.top = v; leap(26); for (const q of [-1, 1]) for (let i = 0; i < 2; i++) post(q * (W.hw + 2), W.top - 12 + i * 6.5, 1.3, H - 2, H + 8); W.need = Math.max(run + 26, 64); W.pads = [[0, -run / 2 - 4, run / 2 + 9], [0, 26, 17], [0, 6, 13]] }
  // big loops in a row. A wall right across the island has a gap for each loop only, and everything that comes through the gap goes around it
  else if (kind === 'loop') { const n = W.n = L === 0 ? 1 : Math.min(2, 1 + (r() * 3 | 0)), R = W.R = 13.5 + (rnd(6.6, 9.4) - 6.6) * 1.45, g = W.g = R * 1.05, gap = g + R + 8, T = (n - 1) * gap + g; start(-T / 2 - 26); go(T + 56, 0, 0); W.need = Math.max(T / 2 + 47, 64);
    for (let i = 0; i < n; i++) { const v = i * gap - T / 2, side = i % 2 ? -dir : dir; W.loops.push([v, R, side, g]); for (const s of [-1, 1]) post(s * 7.4, v + g / 2, .7, 0, 2 * R + 2); for (let k = 0; k < 56; k++) { const t = (k + .5) / 56, a = loopPos(R, g, side, t); if (t > .07 && t < .93 && a.h < 9) box(a.s, v + a.f, LOOP_W, .9, a.h + 2, a.h + .9) } }
    for (let V = -T / 2 - 20; V <= T / 2 + 27; V += 10) W.pads.push([0, V, 13]) }
  else if (kind === 'volcano') { const H = W.H = rnd(7, 9.5), run = W.run = H / .31, g = W.gap = [13, 15, 17, 19][L]; start(-run - g / 2 - 12); go(6, 0, 0); go(run + 6, H); W.top = v; h -= 1.6; go(g, 0, 2); go(run, -(H - 1.6)); go(6, 0, 0); W.need = run + g / 2 + 27; W.pads = [[0, -run / 2 - g / 2, run / 2 + 8], [0, run / 2 + g / 2, run / 2 + 8], [0, 0, 30]]; W.lava = { u: 0, v: W.top + g / 2, r: g / 2 + 1, y: 1.4 }; W.out = g / 2 + run * .76; W.lip = g / 2 + 2.6 }
  else if (kind === 'cave') { const len = W.len = rnd(34, 56); start(-len / 2 - 12); go(len + 24, 0, 0); for (const q of [-1, 1]) box(q * 11, 0, 4.4, len / 2, 0, 16); W.need = Math.max(len / 2 + 28, 56); W.pads = [[0, 0, len / 2 + 5], [0, -len / 2 - 6, 9], [0, len / 2 + 6, 9]] }
  else if (kind === 'stones') { const H = W.H = rnd(6, 10), run = W.run = H / .3, n = W.n = 2 + (r() * 2 | 0), g = W.gap = [8, 9.5, 11, 12][L], l = 13; W.at = []; const all = run + n * (g + l) + g + 8; start(-all / 2 - 14); go(6, 0, 0); go(run, H); go(5); for (let i = 0; i < n; i++) { go(g, 0, 2); W.at.push(v + l / 2); go(l) } W.top = v; leap(24); W.need = all / 2 + 38; W.pads = []; for (let V = -all / 2 - 8; V < all / 2 + 22; V += 9) W.pads.push([0, V, 14]) }
  else { const amp = rnd(2.2, 3.4), H = W.H = amp * 2 + 1.5, q = rnd(.45, .8), R = 20, n = 2 + (r() * 2 | 0); start(-62); go(6, 0, 0); go(H / .3, H); go(4); const from = way.length; turn(R, dir * q); for (let i = 0; i < n; i++) { turn(R, -dir * 2 * q); if (i < n - 1) turn(R, dir * 2 * q) } if (n % 2) turn(R, dir * q); else turn(R, dir * q); go(4); const to = way.length, waves = Math.max(2, Math.round((to - from) * 1.5 / 34)); for (let i = from; i < to; i++) way[i][2] -= amp * (1 - Math.cos((i - from) / (to - 1 - from) * 6.28319 * waves)); go(H / .3, -H); go(6, 0, 0);
    // put it in the middle: the way in and the way out are both on the road's line only when it ends where it began
    const e = way.at(-1), half = (e[1] + way[0][1]) / 2; for (const p of way) p[1] -= half; W.off = e[0]; W.need = (e[1] - way[0][1]) / 2 + 20; W.pads = []; for (let i = 0; i < way.length; i += 7) W.pads.push([way[i][0], way[i][1], 12]); W.hw = Math.max(W.hw, 2.9); W.rail = 1; W.cap = 14 }
  return W;
}
// from a wonder's own directions to the map's
const spotOf = q => { const c = Math.cos(q.a), s = Math.sin(q.a); return (u, v) => [q.x + c * u - s * v, q.z - s * u - c * v] };
// the way goes around bays, so there's something to cut across: which islands turn, and to which side
function hooks(G, dots) { const r = mulberry(stir(G.cuts + 1e7)), out = []; let i = 1 + (r() * 2 | 0), s = r() < .5 ? -1 : 1; while (i < 40) { const n = (dots ? 4 : 3) + (r() * 2 | 0); for (let k = 0; k < n; k++) out[i + 1 + k] = s; i += n + 2; s = -s } return out }
// shortcuts: from one island straight to a later one, over water no road crosses. A giant ramp, a thin beam, a broken bridge or a line of small islands
export const CUTS = { jump: 'Mega jump', beam: 'Balance beam', broken: 'Broken bridge', stones: 'Stepping islands' };
function pickCuts(G, isl, main, sides, level) {
  const r = mulberry(stir(G.cuts + 9e6)), D = (p, q) => Math.hypot(q.x - p.x, q.z - p.z), line = (p, q, o) => { const dx = q.x - p.x, dz = q.z - p.z, l = dx * dx + dz * dz, t = clamp(((o.x - p.x) * dx + (o.z - p.z) * dz) / l, 0, 1); return Math.hypot(p.x + dx * t - o.x, p.z + dz * t - o.z) }, list = [], out = [], roads = [];
  for (let i = 0; i < main - 1; i++) roads.push([i, i + 1]); for (const q of sides) for (let i = 1; i < q.seq.length; i++) if (q.seq[i] >= main || q.seq[i - 1] >= main) roads.push([q.seq[i - 1], q.seq[i]]);
  for (let i = 0; i < main - 2; i++) for (let j = i + 2; j <= Math.min(main - 1, i + 7); j++) { const p = isl[i], q = isl[j]; if (p.fort || p.set || isl.slice(i, j + 1).some(o => o.set?.kind === 'loop' || o.set?.end)) continue; let way = 0; for (let k = i; k < j; k++) { way += D(isl[k], isl[k + 1]) * 1.1; const W = k > i && isl[k].set?.way; if (W) way += Math.max(0, W.length * 1.45 - Math.abs(W.at(-1)[1] - W[0][1])) } const d = D(p, q), g = d - p.r - q.r; if (g < 9 || g > 230 || way - d < 8) continue;
    const near = isl.reduce((m, o, k) => k === i || k === j ? m : Math.min(m, line(p, q, o) - o.r), 1e9); list.push([(way - d) * (.6 + r() * .8), i, j, g, near, way]) }
  list.sort((a, b) => b[0] - a[0]); const want = 1 + (r() * 3 | 0), open = (s, i, j) => !isl.some(o => o.set?.end && D(o, s) < o.r + s.r + ALONE) && !roads.some(([a, b]) => line(isl[a], isl[b], s) < s.r + 8) && !isl.some((o, k) => D(o, s) < o.r + s.r + (k === i || k === j ? 3 : 8));
  for (const [, i, j, g, near, way] of list) { if (out.length >= want) break; if (out.some(c => i < c.j && c.i < j)) continue; const p = isl[i], q = isl[j], d = D(p, q), dx = (q.x - p.x) / d, dz = (q.z - p.z) / d, x = r(); let add = null, kind = near < 5 ? 'stones' : g <= 27 ? (x < .7 ? 'jump' : 'beam') : g <= 58 ? (x < .4 ? 'beam' : x < .75 ? 'broken' : 'stones') : 'stones', save = way - d;
    // a line of small islands may swing out around whatever is in the way
    if (kind === 'stones') { const w = { e: 8, n: 9, h: 10, x: 11 }[level] || 9, flip = r() < .5 ? 1 : -1; for (const k of [0, .1, -.1, .2, -.2, .3, -.3, .42, -.42, .58, -.58, .75, -.75]) { const bow = k * flip * d, pt = t => [p.x + dx * d * t - dz * bow * 4 * t * (1 - t), p.z + dz * d * t + dx * bow * 4 * t * (1 - t)], cum = [0]; for (let n = 1; n <= 80; n++) { const A = pt((n - 1) / 80), B = pt(n / 80); cum.push(cum[n - 1] + Math.hypot(B[0] - A[0], B[1] - A[1])) } const L = cum[80], G2 = L - p.r - q.r; if (way - L < 6) continue;
        const l = []; let n = Math.max(1, Math.round((G2 - w) / (w + 25))), rr = (G2 - w * (n + 1)) / (2 * n); if (rr > 21) rr = (G2 - w * (++n + 1)) / (2 * n); if (rr < 7.5) continue; for (let m = 0; m < n; m++) { const at = p.r + w + rr + m * (2 * rr + w); let z = 0; while (cum[z] < at) z++; const [X, Z] = pt(z / 80); l.push({ x: X, z: Z, r: rr, e: 3.4, a: Math.atan2(-dx, -dz), stone: true }) } if (!l.every(s => open(s, i, j))) continue; add = l; save = way - L; break } if (!add) continue } else add = [];
    const to = add[0] || q, e = D(p, to), c = { i, j, kind, save: Math.round(save), dx: (to.x - p.x) / e, dz: (to.z - p.z) / e, to: add.length ? isl.length : j }; out.push(c); const end = add.at(-1) || p; (p.out6 ||= []).push(Math.atan2(c.dz, c.dx)); (q.out6 ||= []).push(Math.atan2(end.z - q.z, end.x - q.x)); isl.push(...add); c.n = add.length }
  return out;
}
// the decks of a wonder, laid along its way, and everything solid about it
function* raiseWonders(M) {
  const seen = new Set(), dead = [], block = (o, R) => { for (let a = Math.floor((o.x - R - 3) / 12); a <= Math.floor((o.x + R + 3) / 12); a++) for (let b = Math.floor((o.z - R - 3) / 12); b <= Math.floor((o.z + R + 3) / 12); b++) { const k = a * 4096 + b, l = M.bins.get(k); l ? l.push(o) : M.bins.set(k, [o]) } };
  M.wonders = []; M.loops = []; M.lava = [];
  for (const R of M.routes) { const { path } = R, way = path.way; if (!way) continue; R.cap ||= new Float32Array(path.length);
    for (let i = 0; i < path.length;) { if (!way[i]) { i++; continue } let j = i; const q = M.isl[way[i][2]]; while (j < path.length && way[j] && way[j][2] === way[i][2]) j++; const S = q.set, piece = { wonder: S.kind };
      for (let k = i; k < j; k++) if (way[k][0] === 2) { let e = k; while (e < j && way[e][0] === 2) e++; const how = e < j && way[e][0] === 1 ? 'jump' : 'fly'; R.gaps.push({ from: k - 1, to: e, w: Math.hypot(path[e][0] - path[k - 1][0], path[e][1] - path[k - 1][1]), how }); k = e }
      if (S.cap) for (let k = i; k < j; k++) R.cap[k] = S.cap;
      if (!seen.has(q)) { seen.add(q); let run = 0;
        for (let k = i; k < j;) { if (way[k][0] !== 1) { k++; continue } let e = k; while (e < j && way[e][0] === 1) e++; k = Math.max(i, k - 1); e--;   // one run of deck, from the point before it
          if (way[k][0] === 2) k++; for (let a = k; a < e;) { const b = Math.min(e, a + 3), p0 = path[a], p1 = path[b], w = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), ya = q.y + way[a][1], yb = q.y + way[b][1], g = (yb - ya) / w, o = .5, yaw = Math.atan2(-(p1[0] - p0[0]), -(p1[1] - p0[1])); if (w < .5) break;
            const d = { kind: 'way', x: (p0[0] + p1[0]) / 2, z: (p0[1] + p1[1]) / 2, yaw, hw: S.hw, hl: w / 2 + o, y0: ya - g * o, y1: yb + g * o, piece, first: a === k, last: b === e }; if (a === k && way[k][1] < .1) { d.y0 -= .05 } d.rail = [-1, 1].filter(s => { const f = run % 9 / 9; return (way[a][1] > 1.6 || way[b][1] > 1.6) && (S.rail === 1 || f < S.rail || (S.kind === 'spiral' || S.kind === 'corkscrew') && s === S.dir) }); run++; M.decks.push(d);
            const c = Math.cos(yaw), s = Math.sin(yaw); for (const t of d.rail) { const X = d.x + c * t * (d.hw + .1), Z = d.z - s * t * (d.hw + .1); dead.push([{ box: true, x: X, z: Z, c, s, hw: .14, hd: d.hl - (S.guard ? 0 : .3), top: Math.max(ya, yb) + (S.guard || .95), bot: Math.min(ya, yb) - .6 }, d.hl]) } a = b }
          k = e + 1 }
        const at = spotOf(q); for (const o of S.solid) { const [x, z] = at(o.u, o.v), y = { top: q.y + o.y1, bot: q.y + o.y0 - 3 }; if (o.r) dead.push([{ x, z, r: o.r, ...y }, o.r]); else dead.push([{ box: true, x, z, c: Math.cos(q.a + o.a), s: Math.sin(q.a + o.a), hw: o.hw, hd: o.hd, ...y }, Math.hypot(o.hw, o.hd)]) }
        S.walls = []; for (const [v, R0, side, g] of S.loops) { const [x, z] = at(0, v); M.loops.push({ x, z, y: q.y, R: R0, side, g, yaw: q.a, s: Math.sin(q.a), c: Math.cos(q.a) });
          // the wall follows the ground, out into the sea on both sides
          for (const e of [-1, 1]) for (let u = GATE + 2.5, wet = 0; wet < 3 && u < q.r + 34; u += 5) { const [X, Z] = at(e * u, v); if (M.isl.some(o => o !== q && Math.hypot(o.x - X, o.z - Z) < o.r + 3)) break; const hs = [-2.5, 0, 2.5].map(d => height(M, ...at(e * (u + d), v))), top = Math.max(q.y, ...hs) + WALL, low = Math.min(...hs); if (Math.max(...hs) < .3) wet++; S.walls.push([e * u, v, top - q.y, Math.max(-9, low - 2) - q.y]); dead.push([{ box: true, x: X, z: Z, c: Math.cos(q.a), s: Math.sin(q.a), hw: 2.5, hd: 1.2, top, bot: low - 4 }, 2.8]) } }
        // a corkscrew's wall runs under its own ramp as well
        if (S.bar !== undefined) for (const e of [0, -1, 1]) for (let w = e ? 2.5 : S.hw + .3, u = e ? S.hw + 2.8 : 0, wet = 0; wet < 3 && u < q.r + 34; u += 5) { const [X, Z] = at(e * u, S.bar), hs = [-w, 0, w].map(d => height(M, ...at(e * u + d, S.bar))), low = Math.min(...hs), top = !e ? q.y + S.H - 1.4 : Math.max(q.y, ...hs) + (u < 14 ? Math.max(WALL, S.H + S.guard) : WALL); if (Math.max(...hs) < .3) wet++; S.walls.push([e * u, S.bar, top - q.y, Math.max(-9, low - 2) - q.y, w * 2]); dead.push([{ box: true, x: X, z: Z, c: Math.cos(q.a), s: Math.sin(q.a), hw: w, hd: 1.2, top, bot: low - 4 }, w + .3]); if (!e) break }
        if (S.lava) { const [x, z] = at(S.lava.u, S.lava.v); M.lava.push({ x, z, r: S.lava.r, y: q.y + S.lava.y }) }
        M.wonders.push({ kind: S.kind, name: WONDERS[S.kind], x: q.x, z: q.z, y: q.y, yaw: q.a, set: S }) }
      i = j }
    R.gaps.sort((a, b) => a.from - b.from); yield }
  for (const [o, R] of dead) block(o, R);
}
function layCuts(M, isAt) {
  M.cuts = []; for (const c of M.cutsPlan || []) { const p = M.isl[c.i], q = M.isl[c.to], { dx, dz } = c, D = Math.hypot(q.x - p.x, q.z - p.z), yaw = Math.atan2(-dx, -dz), on = t => [p.x + dx * t, p.z + dz * t]; let s = p.r * .4, e = D - q.r * .4; while (s < D && isAt(...on(s))[0] > 1.5) s += .75; while (e > 0 && isAt(...on(e))[0] > 1.5) e -= .75; const g = e - s; if (g < 4) continue;
    const add = [], [ex, ez] = on(s - 1), [fx, fz] = on(e + 1), ya = height(M, ex, ez), yb = height(M, fx, fz); if (ya < 1 || yb < 1) continue; let ramp = null;
    if (c.kind === 'beam' || c.kind === 'broken' && g < 26) add.push({ kind: 'bridge', beam: true, x: (ex + fx) / 2, z: (ez + fz) / 2, yaw, hw: 1.6, hl: (g + 2) / 2 + 2, y0: ya + .12, y1: yb + .12 });
    else if (c.kind === 'broken') { const l = (g + 2 - 13) / 2; for (const t of [0, 1]) { const m = t ? e + 1 - l / 2 + 1 : s - 1 + l / 2 - 1, [x, z] = on(m); add.push({ kind: 'bridge', beam: true, x, z, yaw, hw: 2.4, hl: l / 2 + 1, y0: t ? yb + 1 : ya + .1, y1: t ? yb + .1 : ya + 2.2 }) } }
    else { const l = c.kind === 'jump' ? 15 : 10, [x, z] = on(s - l / 2), [bx, bz] = on(s - l + 1); ramp = { kind: 'ramp', x, z, yaw, hw: 3.8, hl: l / 2, y0: height(M, bx, bz) - .05, y1: height(M, ...on(s - 1)) + (c.kind === 'jump' ? 3.2 + Math.max(0, g - 18) * .13 : 1.8) }; add.push(ramp) }
    // from each small island to the next: a ramp where the gap is wide
    let far = false; if (c.n) { const l = [...M.isl.slice(c.to, c.to + c.n), M.isl[c.j]]; if (g > 31) far = true; for (let k = 0; k + 1 < l.length && !far; k++) { const A = l[k], B = l[k + 1], d = Math.hypot(B.x - A.x, B.z - A.z), X = (B.x - A.x) / d, Z = (B.z - A.z) / d, o = t => [A.x + X * t, A.z + Z * t]; let a = 0, b = Math.min(d, d - B.r * .4); while (a < d && isAt(...o(a))[0] > 1.5) a += .75; while (b > 0 && isAt(...o(b))[0] > 1.5) b -= .75; const w = b - a; if (w > 27) far = true; else if (w > 13 && a > 6) { const h = 8, [x, z] = o(a - h / 2); add.push({ kind: 'ramp', x, z, yaw: Math.atan2(-X, -Z), hw: 3.2, hl: h / 2, y0: height(M, ...o(a - h + .5)) - .05, y1: height(M, ...o(a - 1)) + 1.2 + (w - 13) * .1 }) } } } if (far) continue;
    if (add.some(d => M.decks.some(o => Math.hypot(o.x - d.x, o.z - d.z) < o.hl + d.hl + 8 && cross(o, d)))) continue;
    // not on top of a road: it has to be found, not driven into
    if (ramp && M.routes.some(R => R.path.some((a, k) => R.land[k] && k % 2 === 0 && Math.hypot(a[0] - ramp.x, a[1] - ramp.z) < 7))) continue;
    for (const d of add) d.piece = c; M.decks.push(...add); const [x, z] = on(s - (ramp ? 17 : 4)); M.cuts.push({ kind: c.kind, name: CUTS[c.kind], x, z, y: height(M, x, z), yaw, save: c.save, i: c.i, j: c.j, to: c.to, n: c.n, ex, ez, ey: ya, fx, fz, fy: yb }) }
}
// how a v6 map is measured for the page
export function statsOf(M) { const R = M.routes[0]; let m = 0; for (let i = 1; i < R.path.length; i++) m += Math.hypot(R.path[i][0] - R.path[i - 1][0], R.path[i][1] - R.path[i - 1][1]); return { length: Math.round(m), jumps: R.gaps.filter(g => g.how === 'jump' || g.how === 'ramp').length, ways: M.routes.length, wonders: (M.wonders || []).map(w => w.name), cuts: (M.cuts || []).map(c => c.name) } }
// the cone of a volcano the road jumps across, with a pool inside
function cone(M, q, at) {
  const { x0, z0, NX, NZ, H } = M, S = q.set, [X, Z] = at(S.lava.u, S.lava.v), E = S.out; q.lx = X; q.lz = Z;
  for (let b = Math.max(0, Math.floor((Z - E - z0) / STEP)); b <= Math.min(NZ - 1, (Z + E - z0) / STEP); b++) for (let a = Math.max(0, Math.floor((X - E - x0) / STEP)); a <= Math.min(NX - 1, (X + E - x0) / STEP); a++) { const d = Math.hypot(x0 + a * STEP - X, z0 + b * STEP - Z), k = b * NX + a; H[k] = Math.max(H[k] - 0, q.y + (d > S.lip ? (S.H - 1) * Math.pow(clamp(1 - (d - S.lip) / (S.out - S.lip), 0, 1), 1.15) : (S.H - 1) * smooth((d - S.lip + 5) / 5))) }
}

// ---------- the car ----------
// A springy box on four wheels. x right, y up, z back; it drives towards -z. It can only jump while it's touching the ground.
const G = 24, REST = .5, WR = .58, WX = 1.02, WY = -.3, WZ = 1.42, KS = 33, CS = 6.5;
const WHEELS = [[-WX, -WZ], [WX, -WZ], [-WX, WZ], [WX, WZ]];
const CORNERS = []; for (const x of [-.95, .95]) for (const y of [-.42, 1.02]) for (const z of [-2, 2]) CORNERS.push([x, y, z * (y > 0 ? .62 : 1)]);
// a jump is as high as ever, but gravity is lighter until the car lands, so it lasts longer and carries further
const FLOAT = .56;
export const JUMP = 10.2 * Math.sqrt(FLOAT), VMAX = 36, PULL = 5.4;
// how fast the car can go on each kind of ground. The extra push that gets it moving fades to nothing there, so it picks up sooner but never goes faster
const TOP = FEEL.map(f => { let a = 5, b = VMAX; for (let i = 0; i < 40; i++) { const v = (a + b) / 2; PULL * f[2] * (1 - Math.pow(v / VMAX, 2.4)) > v * f[1] * .25 + .00048 * v * v ? a = v : b = v } return a });
// How it handles. OLD is the car of the daily maps before ENDDAY, so their times stay fair. The newer one is heavier (it takes longer to turn in and to stop turning, sinks more on its
// springs), it grips in corners, and the engine makes up for most of a hill. Top speed and jumps are the same.
// loose: going sideways faster than the first number (landing side on, say) knocks the newer car off its grip. It slides with the third number's share of it until it's slower sideways than the second.
// Steering alone never gets there, and the handbrake has its own slide
const OLD = { turn: 7, yaw: 6.5, rear: 2.7, side: 13, hill: 0, ks: KS, cs: CS, bounce: 1.15, roll: .036, most: 46, loose: null }, NEW = { turn: 5.4, yaw: 4.6, rear: 2.7, side: 13, hill: 1, ks: 29, cs: 6.6, bounce: 1.06, roll: .026, most: 46, loose: [10, 2.5, .3] };
export function newCar(M) {
  const s = M.start, c = { x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, qx: 0, qy: Math.sin(s.yaw / 2), qz: 0, qw: Math.cos(s.yaw / 2), steer: 0, t: 0, on: 4, touch: false, can: true, left: true, jt: -999, held: false, hop: false, gas0: 0, ask: 0, brk: 0, roof: 0, surf: 2, slip: 0, loose: 0, comp: [.13, .13, .13, .13], spin: 0, last: 0, zip: 0, ev: 0, done: false, wet: false, rl: 0, rq: 0, rv: 0, rs: 0, ry: 0 };
  return c;
}
export const EV = { jump: 1, land: 2, bump: 4, splash: 8, goal: 16, zip: 32 };
const hit = { y: 0, nx: 0, ny: 1, nz: 0, s: 0 };
function ground(M, x, y, z) {
  const fx = (x - M.x0) / STEP, fz = (z - M.z0) / STEP; hit.y = -9; hit.nx = hit.nz = 0; hit.ny = 1; hit.s = SAND;
  if (fx >= 0 && fz >= 0 && fx < M.NX - 1 && fz < M.NZ - 1) {
    const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * M.NX + i, a = M.H[k], b = M.H[k + 1], c = M.H[k + M.NX], d = M.H[k + M.NX + 1]; let gx, gz;
    if (tx + tz <= 1) { gx = b - a; gz = c - a; hit.y = a + gx * tx + gz * tz } else { gx = d - c; gz = d - b; hit.y = d - gx * (1 - tx) - gz * (1 - tz) }
    gx /= STEP; gz /= STEP; const l = 1 / Math.sqrt(gx * gx + gz * gz + 1); hit.nx = -gx * l; hit.ny = l; hit.nz = -gz * l; hit.s = M.SF[k + (tx > .5 ? 1 : 0) + (tz > .5 ? M.NX : 0)];
  }
  for (const d of M.dbin ? M.dbin.get(Math.floor(x / 24) * 4096 + Math.floor(z / 24)) || NODECK : M.decks) {
    const ax = x - d.x, az = z - d.z; if (ax > d.hl + 4 || ax < -d.hl - 4 || az > d.hl + 4 || az < -d.hl - 4) continue;
    if (d.c === undefined) { d.c = Math.cos(d.yaw); d.s = Math.sin(d.yaw); d.g = (d.y1 - d.y0) / (2 * d.hl) }
    const f = -(ax * d.s + az * d.c), s = ax * d.c - az * d.s; if (f > d.hl || f < -d.hl || s > d.hw || s < -d.hw) continue;
    if (d.bank) { const h = d.y0 + d.g * (f + d.hl) + d.bank * s; if (h > hit.y && y > h - 1) { const l = 1 / Math.sqrt(1 + d.g * d.g + d.bank * d.bank); hit.y = h; hit.nx = (d.s * d.g - d.c * d.bank) * l; hit.ny = l; hit.nz = (d.c * d.g + d.s * d.bank) * l; hit.s = WOOD } continue }
    const h = d.y0 + d.g * (f + d.hl); if (h > hit.y && y > h - .75) { const l = 1 / Math.sqrt(1 + d.g * d.g); hit.y = h; hit.nx = d.s * d.g * l; hit.ny = l; hit.nz = d.c * d.g * l; hit.s = WOOD }
  }
  return hit;
}
const NODECK = [];
export const groundAt = (M, x, y, z) => ground(M, x, y, z);
const INV = [.8, .62, 1.15];   // how easily it turns about its own x, y and z
// Two moves for players: swerving from side to side builds up a push that gets the car to its top speed sooner (never past it), and a jump made with
// the nose down, off a slope or straight out of a landing, throws the car forward. The robot that proves the maps doesn't have them, so no map needs them.
const SWERVE = 3, LAUNCH = 11, FASTEST = 44;
// inp: gas -1..1, steer -1 (left)..1, tilt -1..1, jump, slide (handbrake), moves (true for a player)
export function step(c, inp, M) {
  c.ev = 0; if (c.done || c.wet) return c; if (c.rl) return ride(c, M);
  const dt = 1 / TPS, { qx, qy, qz, qw } = c, K = M.old ? OLD : NEW;
  const m00 = 1 - 2 * (qy * qy + qz * qz), m01 = 2 * (qx * qy - qz * qw), m02 = 2 * (qx * qz + qy * qw), m10 = 2 * (qx * qy + qz * qw), m11 = 1 - 2 * (qx * qx + qz * qz), m12 = 2 * (qy * qz - qx * qw), m20 = 2 * (qx * qz - qy * qw), m21 = 2 * (qy * qz + qx * qw), m22 = 1 - 2 * (qx * qx + qy * qy);
  let ax = 0, ay = c.hop ? -G * FLOAT : -G, az = 0, tx = 0, ty = 0, tz = 0;
  const push = (px, py, pz, fx, fy, fz) => { ax += fx; ay += fy; az += fz; tx += py * fz - pz * fy; ty += pz * fx - px * fz; tz += px * fy - py * fx };
  const fwd = -(c.vx * m02 + c.vy * m12 + c.vz * m22), speed = Math.sqrt(c.vx * c.vx + c.vy * c.vy + c.vz * c.vz), was = c.on;
  const st = c.steer; c.steer += clamp(inp.steer - c.steer, -dt * K.turn, dt * K.turn);
  if (inp.moves) c.zip = clamp(c.zip - dt * .75 + (was > 1 && inp.gas > 0 && fwd > 2 ? Math.abs(c.steer - st) * .42 : 0), 0, 1);
  const lock = c.steer * (.56 / (1 + Math.abs(fwd) * .055)), cs = Math.cos(lock), sn = Math.sin(lock);
  c.brk = inp.gas < 0 ? Math.min(1, c.brk + dt * 6) : 0;   // the brakes bite over a moment, not all at once
  if (K.loose) { const side = Math.abs(c.vx * m00 + c.vy * m10 + c.vz * m20); c.loose = !was ? 0 : inp.slide ? 2 : side > K.loose[c.loose ? 1 : 0] ? c.loose || 1 : 0 }   // 1: knocked loose. 2: a handbrake slide, which gets its grip back as soon as the handbrake is let go
  const grips = f => c.loose === 1 ? Math.min(f, Math.max(.26, f * K.loose[2])) : f;
  c.on = 0; c.touch = false; let slip = 0, ux0 = 0, uy0 = 0, uz0 = 0;
  for (let i = 0; i < 4; i++) {
    const w = WHEELS[i], px = m00 * w[0] + m01 * WY + m02 * w[1], py = m10 * w[0] + m11 * WY + m12 * w[1], pz = m20 * w[0] + m21 * WY + m22 * w[1]; c.comp[i] = 0; if (m11 < .15) continue;
    let l = REST + WR, g = null; for (let q = 0; q < 2; q++) { g = ground(M, c.x + px - m01 * l, c.y + py - m11 * (l - WR), c.z + pz - m21 * l); l = clamp((c.y + py - g.y) / m11, -.4, REST + WR + .4) }
    const comp = REST + WR - l; if (comp <= 0) continue;
    c.on++; c.comp[i] = Math.min(comp, REST + .1); c.surf = g.s; const feel = FEEL[g.s], { nx, ny, nz } = g; ux0 += nx; uy0 += ny; uz0 += nz;
    // where the tyre touches, and how that point moves
    const rx = px - m01 * l, ry = py - m11 * l, rz = pz - m21 * l, ux = c.vx + c.wy * rz - c.wz * ry, uy = c.vy + c.wz * rx - c.wx * rz, uz = c.vz + c.wx * ry - c.wy * rx, vn = ux * nx + uy * ny + uz * nz;
    // springs soak up a bump and give little of it back, so the car settles instead of bouncing
    let N = K.ks * comp - K.cs * vn * (vn > 0 ? 1.9 : .8) + (comp > .46 ? (comp - .46) * (vn > 0 ? 39 : 130) : 0); if (N < 0) N = 0; if (N > 90) N = 90;
    push(px, py, pz, nx * N, ny * N, nz * N);
    // forwards and sideways along the ground
    let hx = -m02, hy = -m12, hz = -m22; if (i < 2) { const X = m00 * sn, Y = m10 * sn, Z = m20 * sn; hx = hx * cs + X; hy = hy * cs + Y; hz = hz * cs + Z }
    const dn = hx * nx + hy * ny + hz * nz; hx -= dn * nx; hy -= dn * ny; hz -= dn * nz; const hl = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1; hx /= hl; hy /= hl; hz /= hl;
    const sx = hy * nz - hz * ny, sy = hz * nx - hx * nz, sz = hx * ny - hy * nx, vf = ux * hx + uy * hy + uz * hz, vs = ux * sx + uy * sy + uz * sz;
    const load = Math.min(N, 13), rear = i > 1, grip = grips(feel[0]) * (rear ? (inp.slide ? .42 : K.rear) : inp.slide ? 1.62 : 2.5) * load;
    let fs = -vs * (inp.slide ? 6.5 : rear ? K.side : 13); if (fs > grip) { slip += 1; fs = grip } else if (fs < -grip) { slip += 1; fs = -grip }
    let ff = -vf * feel[1] * (inp.gas ? .25 : .15);
    if (inp.gas > 0) ff += vf < -1 ? 9 : PULL * feel[2] * inp.gas * (Math.max(0, 1 - Math.pow(Math.max(0, vf) / VMAX, 2.4)) + (.9 + SWERVE * c.zip) * Math.max(0, 1 - (vf / TOP[g.s]) ** 2)); else if (inp.gas < 0) ff += vf > 1.5 ? -4.8 * Math.min(1, feel[0] + .15) * c.brk : -3.4 * Math.max(0, 1 + vf / 13); else ff -= vf * K.roll;
    if (inp.gas > 0 && hy > 0 && vf > -1) ff += K.hill * inp.gas * hy * G / 4;   // up a hill
    if (inp.slide && rear) ff -= clamp(vf, -1, 1) * 2.2 * feel[0];
    // held up near the middle of the car, so quick turns lean it instead of rolling it over
    const ky = -.12; push(px - m01 * l * .1, ky, pz - m21 * l * .1, sx * fs + hx * ff, sy * fs + hy * ff, sz * fs + hz * ff);
  }
  c.slip = slip / 4;
  if (c.on > 1) { // help the nose go where it's steered. Normally it turns only as fast as the tyres can follow, so the car grips; a slide lets it swing further
    const most = inp.slide ? 3.1 / (1 + Math.max(0, speed - 14) * .018) : Math.min(2.35, K.most * Math.min(1, FEEL[c.surf][0]) / Math.max(8, speed)), want = -c.steer * clamp(fwd / 7, -1, 1) * most, have = c.wx * m01 + c.wy * m11 + c.wz * m21, a = (want - have) * (inp.slide ? 5 : K.yaw) * Math.min(1, FEEL[c.surf][0] + .25); tx += m01 * a; ty += m11 * a; tz += m21 * a;
    if (speed > 8) ay -= Math.min(5, speed * .12) * m11;   // pressed to the ground at speed
  }
  // just off the ground without a jump, over a bump or a crest: it is drawn back down, so it follows the ground instead of skipping over it
  if (c.on) c.last = c.t; else if (!c.hop && c.t - c.last < TPS * .18 && c.vy < 3.5) ay -= 12;
  // hard to tip: with wheels down, the car is pulled flat to the ground under it, harder the fewer wheels are holding it
  if (c.on) { const l = Math.sqrt(ux0 * ux0 + uy0 * uy0 + uz0 * uz0) || 1, x = ux0 / l, y = uy0 / l, z = uz0 / l, cx = m11 * z - m21 * y, cy = m21 * x - m01 * z, cz = m01 * y - m11 * x, r = cx * m02 + cy * m12 + cz * m22, k = c.on < 3 ? 48 : 28, wr = (c.wx * m02 + c.wy * m12 + c.wz * m22) * 5; tx += m02 * (r * k - wr); ty += m12 * (r * k - wr); tz += m22 * (r * k - wr) }
  // body against the ground: bumper, roof and corners
  let imp = 0, dig = 0;
  for (const p of CORNERS) {
    const px = m00 * p[0] + m01 * p[1] + m02 * p[2], py = m10 * p[0] + m11 * p[1] + m12 * p[2], pz = m20 * p[0] + m21 * p[1] + m22 * p[2], g = ground(M, c.x + px, c.y + py + .3, c.z + pz), pen = (g.y - c.y - py) * g.ny; if (pen <= 0) continue;
    c.touch = true; const ux = c.vx + c.wy * pz - c.wz * py, uy = c.vy + c.wz * px - c.wx * pz, uz = c.vz + c.wx * py - c.wy * px, { nx, ny, nz } = g, vn = ux * nx + uy * ny + uz * nz; if (-vn > imp) imp = -vn;
    const N = Math.max(0, Math.min(pen, .5) * 200 - vn * (vn > 0 ? 22 : 13)), tX = ux - vn * nx, tY = uy - vn * ny, tZ = uz - vn * nz, tl = Math.sqrt(tX * tX + tY * tY + tZ * tZ) || 1, f = Math.min(N * .2, tl * 5) / tl; if (K.hill && p[2] < 0 && ny < .9 && ny > .48 && speed < 15 && inp.gas > 0 && -(nx * m02 + nz * m22) < 0) dig = Math.max(dig, 1 - ny); push(px, py, pz, nx * N - tX * f, ny * N - tY * f, nz * N - tZ * f);
  }
  // the bumper against a steep bank: it lifts its nose and climbs on, where it used to stop dead
  if (dig) { const v = 10 + 30 * dig; ay += G * .9 + 14 * dig; ax -= m02 * v; az -= m22 * v; tx += m00 * 26; ty += m10 * 26; tz += m20 * 26 }
  if (c.on) c.touch = true;
  // wheels down: soak up leftover rocking and rolling, so a landing settles instead of bucking
  if (c.on) { const sp = c.wx * m01 + c.wy * m11 + c.wz * m21, k = c.on * 1.3; tx -= (c.wx - sp * m01) * k; ty -= (c.wy - sp * m11) * k; tz -= (c.wz - sp * m21) * k }
  // it can jump only while a wheel or the body is on the ground, and has to have left the ground since the last jump
  if (!c.touch) c.left = true; else if (c.left) c.hop = false; c.can = c.touch && (c.left || c.t - c.jt > TPS * .3);
  if (c.on) c.gas0 = inp.gas;
  if (inp.jump && !c.held) c.ask = TPS * .1; c.held = !!inp.jump;   // pressed a moment before landing still counts
  if (!c.on) { // in the air: Q and E tilt, steering turns, and it slowly levels itself.
    // W tips the nose down and S lifts it, once pressed in the air: gas still held from the ground only nudges it, so a normal jump stays flat
    if (inp.gas !== c.gas0) c.gas0 = 2; const tip = c.gas0 === 2 ? inp.gas : 0
    const T = inp.tilt * 11, Y = -c.steer * 3.2, Pp = -(tip ? tip * 9 : inp.gas * .8); tx += m02 * -T + m01 * Y + m00 * Pp; ty += m12 * -T + m11 * Y + m10 * Pp; tz += m22 * -T + m21 * Y + m20 * Pp;
    const lv = inp.tilt || tip ? 0 : 8; tx += m21 * lv * -1; tz += m01 * lv;
    const dr = 1.9; tx -= c.wx * dr; ty -= c.wy * dr; tz -= c.wz * dr;
  }
  if (c.ask > 0) { c.ask--; if (c.can) { c.vx += m01 * JUMP * .25; c.vy = Math.max(c.vy, 0) * .5 + JUMP; c.vz += m21 * JUMP * .25; c.can = false; c.left = false; c.hop = true; c.ask = 0; c.jt = c.t; c.ev |= EV.jump;
    const nose = inp.moves ? clamp((m12 - .12) / .38, 0, 1) : 0, l = Math.hypot(m02, m22); if (nose > 0 && l > .2) { const X = -m02 / l, Z = -m22 / l, v = c.vx * X + c.vz * Z, add = clamp(FASTEST - v, 0, LAUNCH * nose); c.vx += X * add; c.vz += Z * add; if (nose > .25) c.ev |= EV.zip } } }
  // turn it: torque in the car's own directions, then back to the world
  const bx = (m00 * tx + m10 * ty + m20 * tz) * INV[0], by = (m01 * tx + m11 * ty + m21 * tz) * INV[1], bz = (m02 * tx + m12 * ty + m22 * tz) * INV[2];
  c.wx += (m00 * bx + m01 * by + m02 * bz) * dt; c.wy += (m10 * bx + m11 * by + m12 * bz) * dt; c.wz += (m20 * bx + m21 * by + m22 * bz) * dt;
  const wl = Math.sqrt(c.wx * c.wx + c.wy * c.wy + c.wz * c.wz); if (wl > 9) { const k = 9 / wl; c.wx *= k; c.wy *= k; c.wz *= k }
  c.vx += ax * dt; c.vy += ay * dt; c.vz += az * dt; const ad = 1 - .0016 * speed * dt * 1.2; c.vx *= ad; c.vz *= ad;
  c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
  // trees, rocks and houses: the car is three balls in a row
  const list = M.bins.get(Math.floor(c.x / 12) * 4096 + Math.floor(c.z / 12));
  if (list) for (const o of list) { if (c.y - .55 > o.top || c.y + 1 < o.bot) continue; for (let q = -1; q <= 1; q++) {
    const cx = c.x + m02 * q * 1.15, cz = c.z + m22 * q * 1.15; let nx, nz, d;
    if (o.box) { const lx = cx - o.x, lz = cz - o.z, u = lx * o.c - lz * o.s, v = lx * o.s + lz * o.c, cu = clamp(u, -o.hw, o.hw), cv = clamp(v, -o.hd, o.hd); let du = u - cu, dv = v - cv; d = Math.hypot(du, dv);
      if (d > 1) continue; if (d < 1e-6) { const eu = o.hw - Math.abs(u), ev = o.hd - Math.abs(v); if (eu < ev) { du = Math.sign(u) || 1; dv = 0; d = -eu } else { du = 0; dv = Math.sign(v) || 1; d = -ev } } else { du /= d; dv /= d } nx = du * o.c + dv * o.s; nz = -du * o.s + dv * o.c; d = 1 - d }
    else { nx = cx - o.x; nz = cz - o.z; const l = Math.hypot(nx, nz) || 1e-6; d = 1 + o.r - l; if (d <= 0) continue; nx /= l; nz /= l }
    c.x += nx * d; c.z += nz * d; const vn = c.vx * nx + c.vz * nz; if (vn < 0) { c.vx -= nx * vn * K.bounce; c.vz -= nz * vn * K.bounce; c.wy += (nx * m22 - nz * m02) * q * vn * -.06; if (-vn > imp) imp = -vn }
  } }
  if (imp > 5) c.ev |= EV.bump;
  // turn by the spin
  const hx = c.wx * dt * .5, hy = c.wy * dt * .5, hz = c.wz * dt * .5; let nX = qx + hx * qw + hy * qz - hz * qy, nY = qy + hy * qw + hz * qx - hx * qz, nZ = qz + hz * qw + hx * qy - hy * qx, nW = qw - hx * qx - hy * qy - hz * qz; const ql = 1 / Math.sqrt(nX * nX + nY * nY + nZ * nZ + nW * nW);
  c.qx = nX * ql; c.qy = nY * ql; c.qz = nZ * ql; c.qw = nW * ql;
  // stuck on its roof or side: it rolls back onto its wheels
  if (c.touch && !c.on && speed < 4) { if (++c.roof > TPS * .7) { const yaw = Math.atan2(m02, m22); c.qx = c.qz = 0; c.qy = Math.sin(yaw / 2); c.qw = Math.cos(yaw / 2); c.y += 1.3; c.wx = c.wy = c.wz = 0; c.vy = 2; c.roof = 0 } } else c.roof = 0;
  if (!was && c.on) c.ev |= EV.land;
  c.spin += fwd * dt / WR; c.t++;
  if (M.loops) loopIn(c, M);
  if (M.lava) for (const l of M.lava) if (c.y < l.y + .9 && Math.hypot(c.x - l.x, c.z - l.z) < l.r) { c.wet = c.hot = true; c.ev |= EV.splash }
  if (c.y < .25 && height(M, c.x, c.z) < .6) { c.wet = true; c.ev |= EV.splash }
  const gx = c.x - M.goal.x, gz = c.z - M.goal.z; if (gx * gx + gz * gz < GOAL_R * GOAL_R && c.y < M.goal.y + 9) { c.done = true; c.ev |= EV.goal }
  return c;
}

// a loop: whatever comes through its gate is carried all the way around. Over the top it eases off a little, and it comes out faster than it went in
const RIDE = .95;
function loopIn(c, M) {
  for (let i = 0; i < M.loops.length; i++) { const l = M.loops[i], dx = c.x - l.x, dz = c.z - l.z, f = -(dx * l.s + dz * l.c), s = dx * l.c - dz * l.s, v = -(c.vx * l.s + c.vz * l.c); if (f < 0 || f > 1.2 || v < .5 || Math.abs(s) > GATE + 1 || c.y > l.y + WALL + 2 || f - v / TPS >= .02) continue;
    c.rl = i + 1; c.rq = 0; c.rv = Math.max(v, 24); c.rs = s; c.ry = c.y - l.y - RIDE; c.hop = false; c.ev |= EV.zip; return }
}
function ride(c, M) {
  const l = M.loops[c.rl - 1], dt = 1 / TPS, out = Math.min(FASTEST, Math.max(c.rv, 29) + 4), now = t => lerp(c.rv, out, smooth(t)) * (.86 + .14 * Math.cos(t * 6.28319)); c.rq = Math.min(1, c.rq + now(c.rq) * dt / loopPos(l.R, l.g, l.side, c.rq).l);
  const t = c.rq, p = loopPos(l.R, l.g, l.side, t), k = smooth(t * 5), s = lerp(c.rs, p.s, k), f = p.f - Math.sin(p.a) * RIDE, y = l.y + p.h + Math.cos(p.a) * RIDE + c.ry * (1 - k), x = l.x + l.c * s - l.s * f, z = l.z - l.s * s - l.c * f;
  c.vx = (x - c.x) * TPS; c.vy = (y - c.y) * TPS; c.vz = (z - c.z) * TPS; c.x = x; c.y = y; c.z = z; const a = Math.sin(l.yaw / 2), b = Math.cos(l.yaw / 2), sq = Math.sin(p.a / 2), cq = Math.cos(p.a / 2); c.qx = b * sq; c.qy = a * cq; c.qz = -a * sq; c.qw = b * cq;
  c.on = 4; c.touch = c.left = c.can = true; c.last = c.t; c.surf = WOOD; c.slip = 0; c.loose = 0; c.comp = [.13, .13, .13, .13]; c.wx = c.wy = c.wz = 0; c.spin += Math.hypot(c.vx, c.vy, c.vz) * dt / WR; c.t++;
  if (t >= 1) { c.rl = 0; c.vx = -l.s * out; c.vz = -l.c * out; c.vy = 0; c.ev |= EV.zip } return c;
}

// ---------- Inky at the wheel: follows the road, to prove a map can be finished and to give everyone a ghost to race ----------
// styles: [how far ahead it looks, how fast it takes corners, how late it jumps]
const STYLES = [[.32, 15, .07], [.24, 10, .05], [.4, 12, .1], [.2, 7, .03], [.28, 20, .12], [.34, 6, .07]];
export function driver(M, R = M.routes[0], [AHEAD, CORNER, EARLY] = STYLES[0]) {
  const { path, land } = R, n = path.length; let at = 0;
  const jumps = R.gaps.filter(g => g.how !== 'bridge' && g.how !== 'fly'), cur = new Float32Array(n), top = new Float32Array(n);
  for (let i = 6; i < n - 6; i++) { const a = Math.atan2(path[i][0] - path[i - 6][0], path[i][1] - path[i - 6][1]), b = Math.atan2(path[i + 6][0] - path[i][0], path[i + 6][1] - path[i][1]); let d = Math.abs(a - b); if (d > Math.PI) d = 2 * Math.PI - d; cur[i] = d / 9; if (land[i - 6] && land[i + 6]) top[i] = Math.max(0, (2 * R.py[i] - R.py[i - 6] - R.py[i + 6]) / 81) }
  return c => {
    let best = 1e9; for (let i = Math.max(0, at - 5); i < Math.min(n, at + 40); i++) { const d = Math.hypot(path[i][0] - c.x, path[i][1] - c.z); if (d < best) { best = d; at = i } }
    const v = Math.hypot(c.vx, c.vz), look = Math.min(n - 1, at + Math.round((6 + v * AHEAD) / 1.5)), dx = path[look][0] - c.x, dz = path[look][1] - c.z, fx = -2 * (c.qx * c.qz + c.qy * c.qw), fz = -(1 - 2 * (c.qx * c.qx + c.qy * c.qy));
    let a = Math.atan2(dx, dz) - Math.atan2(fx, fz); while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
    let want = 40; for (let i = at; i < Math.min(n, at + 34); i++) { const k = cur[i], h = top[i]; if (h > .004) want = Math.min(want, Math.sqrt(24 / (h + k * 1.5) + Math.max(0, i - at - 2) * 1.5 * 14)); if (k > .004) want = Math.min(want, Math.sqrt(CORNER / k + Math.max(0, i - at - 4) * 1.5 * 16)) }
    if (R.cap) for (let i = at; i < Math.min(n, at + 14); i++) if (R.cap[i]) want = Math.min(want, R.cap[i] + Math.max(0, i - at) * .9);
    let jump = false; const j = jumps.find(g => g.to > at); if (j) { const d = (j.from - at) * 1.5; if (d < 30 && at <= j.from + 1) want = Math.max(want, 17); if (d <= Math.max(1.5, v * EARLY) && at >= j.from - 4 && c.on) jump = true }
    return { gas: !c.on ? 0 : v < want - 1 ? 1 : v > want + 3 ? -1 : .3, steer: clamp(-a * 2.6, -1, 1), tilt: 0, jump, slide: false };
  };
}
// a generator too: Inky's drive is worked out a little at a time
export function* driving(M, R = M.routes[0], max = TPS * 200, styles = STYLES.length) { let r; for (const st of STYLES.slice(0, styles)) { const c = newCar(M), d = driver(M, R, st), log = []; while (!c.done && !c.wet && c.t < max) { if (c.t % GHOST_EVERY === 0) snap(c, log); step(c, d(c), M); if (c.t % 240 === 0) yield } snap(c, log); r = { t: c.t, done: c.done, wet: c.wet, x: c.x, z: c.z, ghost: log }; if (c.done) break } return r }
export function drive(M, R, max) { const g = driving(M, R, max); let q; do q = g.next(); while (!q.done); return q.value }

// ---------- ghosts: x, y, z and the way it's turned, five small numbers a snapshot ----------
export function snap(c, log) { const s = c.qw < 0 ? -1 : 1, b = v => Math.round(v * s * 127) & 255; log.push(clamp(Math.round(c.x * 16), -32767, 32767), clamp(Math.round(c.y * 64), -32767, 32767), clamp(Math.round(c.z * 16), -32767, 32767), (b(c.qx) | b(c.qy) << 8) << 16 >> 16, (b(c.qz) | b(c.qw) << 8) << 16 >> 16) }
// is this ghost a drive that could have happened? It starts at the start, ends at the goal, and never moves faster than a car can
export function plausible(g, t, goal) {
  const n = g.length / 5; if (n !== Math.floor(n) || Math.abs(n - (Math.floor((t - 1) / GHOST_EVERY) + 2)) > 1 || n < 20) return false;
  if (Math.hypot(g[0], g[2]) / 16 > 2) return false; const e = (n - 1) * 5; if (Math.hypot(g[e] / 16 - goal.x, g[e + 2] / 16 - goal.z) > GOAL_R + 1.5) return false;
  for (let i = 5; i < g.length; i += 5) if (Math.hypot(g[i] - g[i - 5], g[i + 2] - g[i - 3]) / 16 > 6.2 || g[i + 1] < -64 * 4 || g[i + 1] > 64 * 260) return false;
  return true;
}

// ---------- which version of a day's map is used: worked out beforehand by tools/hopper-days.mjs, so every map is known to be finishable ----------
// each day is [version digit][Inky's time in tenths of a second, 3 characters, base 36]
export const DAY0 = '2026-12-21';
export const DAYS = '20iv00mj10jc00hn30mt00it00lr00n000pv00nv10jb30hu00io20g110m600rk00rr00ec30i510kj00qk40d700dh10lm20a510ta20f820gc10ak00lr10lj00br10b750ci00hm10fd20ll00ms00j800jp20o920xg20cc40ku00lx00op00s460lb30lv30wz20ce00lm10g320hj30qc10l440d100i510nj40ev00on20it10mb00pf20gp20rc30m000ol20fm00dh00dr70e530l310ab10dw00pi40ae00gm90lo00vg60ma30ib50jc00q120ju00ez00ri50af70j800q210ii10hj00ld70nv10gk00cr10vw40h840c600nq60d140jr10j400q920oa10pp00lc10ep20fq30fo30w650nj30q410c800hy00gu10gy00rj00fg50ib20pr00g800x820q310pz40h010ou20fl00de20h020d610j500nb10lx30ew00dr009g30km00eg10hz20e120t700t230q170eg20hm00jeb0j520in30ja10j520gt30mp20gj00dt00ps10e600k900iu00hw00ll90ig30jo00rb10df30oq20eb30hp10oi00b300ni30qm00nn30gq40mo70srb0nl40i7a0l000l900ms00c520fz20mx10fn20jf40mv10e610rv00fp30le20d210bq00f500nd10nj60fg10hx10o420lo00q700iz00rn20nb00vn60r420th70l000h500il20n110cj60tv00m910nn00ve10hg10l730fe30m170is50ri50lw10kp30i210ow00p400lb00is00ru00ix10fy00h840ha90el30k210ft30si00cr60of10h400i360ni20ey40hd00r120eb10hc30fr20cx10os10kp20jc20pf009s40kw10t950d540fh30s2f0uw40fr00dj10fr30r600k820jz00ic10f500mt70wf00nc00jh40ht10e430l800o910dy10eu50jb40ki20j110mg00m360rd20iz20hj60aq50mo00jb00eq40me00hf10ld10mj10io10gr00gz40sm00cu20jg30b210f000ou00fu10ne40d900d820qn00b950dl00jz10er30c500fd60kw20ch00l740kh00ge60f320nr00ra20i230nz10d210ur40oig0oi20qc00jx00fb00ms50hv10pt10pj30h600bx90og20lc00eq10vc00vw20qi10i920c900g320k100kh00iv20l810gz00ip20ni10pp30kj40g620ch00kf00gt00tp10cx10r260bp10eg20iz20dk30cf10nq10j010cx00oj00hn00ep809x00hl10l010md20jj10jb60s200q340tz00ea20hy30ip40df60fy30pn00uq20o400jn00iy00oe00mx10ax50jh20l910ig30ie10g310n110jl20ii30rs30ks00ln00bk30fa10ne10cs00ow70d010kn60fl10eq10dj10dn20ig00v110qm20ex10hb20mr30j710jl40et20gw00st00lh10jr20e400mv40c000ji10et00lo10o700ni30r630j320jb40en00ap30kz50ic00v020q130rj20mq10am40lq30ht00wh00c310ex20dh00px10iw20lh10t360lv00ed00jc00q430mc00g920kn60do20en60fm30jw10op10o800kz00q300ek00m300hv20gb00n800et30bw30oe00xh70nb20ie60le00mm10fg60iz20sd00i410h900gs30hr00vm00mr20fu00bl00sz10ud00ij00mu10ir00h300jo30m800bw20kg10de70dq00kj10ej00dr00f610gn40gn00hf10hz00q110c550ju20gb10bd00l610tq10p500dq10d640sy60lq20hd00t800iq30lg00pm10mu40ct00m920le00jt10g820ew10dq10oa30lu20br10jn00kz20c820d330ks20dy20pk10cp00ga10kp40d330om40nd00fy50cu30gu40gw20iu10vr10ly10dd20mr00h530qa20h330v820kj00te40m410o620lm10po40gv30my00gk00vy20ff20iq00jc40id00ja10m800i270hn30jf10ts20g730g020c810cu60fw30gw00ey50it00k750ok20q200bh00oj00ck40i810lp60l910ix20en00nq00mh70k920c200ll10g520gs10o540e180cv70je90kw50jy00gj20sb50rx10k220pw60t100pu30g740sx30cy20fd10ho20j200fm10j710bk10hk20q900j510da20mg10l600cj10ufa0lc20dq00uz40ic20e010b610or00or00la10f130n020fn10hd20pm10kl10a580du60gf30gd20hm00h000cv20eq30ad00m700ev10f400m200gs00as50e700e210cx30ec10q610fq00i130pn20kf10e810sh00mt30c940md10or40h880gv30me00tu10h160fn20ca10q620qb30fb30cv10ho40dl10rf20wf10t110m210gc40ij30qq50j150bx20dg00ox80ds40io40fj00t740s410ng20pp20co10gj20dp20pr00j150a800ma10gt10d120g630av10ez30n920gz40en10k600jr10lk40pt20oc10lk00rt00ql00mh10gg30up50tk30l810h600ls20kw10si20x1a0rn00ls00hg40dc00jx30tc20kt00jg00d660gg30nr00ph50d590mi70cy00kc809n00j610dk20aq10rj40gh10w720bf00mk30d960s600wb00rg10gy20hv20gw30es40sy30i000si50id20ay10fl00cz20ub10cp20lo90gq10m920jr40ka40d000kk30jq10h410m910hp20eq10q800ih70cj10d120p000eo20gg10qf10kp00cq10ss20oc00rz20w020g420uf00pd10jt30bt50mi30m610j810l930f700ma20mk20ct10px00nt30ip10vz00i100gm40jx10f810th00fh00fu40bx00vn00ez10kp20js30om10dd00cx00dx30i110iq00fe10gu00ev00on00cw00lj00qh10la10iv20g400mh20p510o700k020gl00q810me10kn00n620in00gl80gm00qq40ed00fd00g450qn10te00jr00r010ka00fj20ni50lt10e330x520ox00cd10dm50cu00kf50eh00h910pa30ds20is10ds10nw40nd20fe00be00si20g970e910l910ej10fr10hw10nl10hg10m320nc00g610pw00pc00lh00g630o100du20ph00jt30hd40iv00ed40eo10mq00bh20bg10ex90de00hr00p360on00dy00jm10jo30ja10ry40jcc0na10i800m400vz00dx00ga00ip00ls20na20hq00pu00n800yb50gf10ln20jk30fwc0bl40jp10c930ds10iw00ly10pd10am10kh00q010i600df00d610h930iu00cx20jc40px30o900i710lm40ct10oc10i610cl00ji20jm10sm20js20d150nu20fe00bi10rk20l300j900cg30m700iz00d500qe20g310cj40ly00bo00e700gf10o910gf40gi30bn00cg00fw00ii10l500u510l200kg10k710l000cl20pz00fo00it10ud10db50j470pl20v100ed00ln40i600ka10hl00h420fi10gy50ky50c120tb00fd20kl00p730ub70iu00j950pb20c400p610tp00ig00en30fp20bs00i710k910eh30lu30j100m110fg30bt30m820j130hf30lgg0b400a420ji20ng10pl80lu10hy60rv20lp50ii20id30e400gq00o900g300if10cs00fl70ds20c300fj00dj20n150bx50ib20cv10qd40si00k320h050nc00ko00at00mt00jd00lb10lb40ih20q100kw00kg00r140qg20vj10kj00re00fi00m530fm10kj10fm10ds00qc00ho00gp60fc00sw20j400h320cz10h240lv10f020d500jma0gx10mb00hr00e8009t00kw20gn00q130gw30kr00dj00nx00li20ih00pw10sr80i410k220qt00c900nb30nj10lu00i220lr20lg00oa20gq10pj10eh10lu20bk20g810hr10o100g610m320gc10hx00g540op40hr10e120oj10me00m900ru20hp20ow10d900m310c500u400hq00p300o910b500ii10ed00mi30s620rd40kd20o110n110sl20ok20n640hp20cg00rm00nc00j640e000id00go00hk60u510l600hj10ry00h000is00om00e630my10lb20bj00cr10sa20m220bj00ju10po00lb10j300p200du20gw10lz20k210ly00d210cr30hd00fj10iw10ia10ny20kg40dd30g300mb00jp20d560rw10n540ai00n900bk00jm00jm50oh10c710jk10gz00l810ja20d660mp30ht40fk20hh00kn00hr00o100b460qx20mf20lq20n100ip00c400ey00d820mt10u200gm50lq20v320pr30dh10ig40m020gh00ju00iu00iy00ib00s840t300hi30ec00cr20gd00bv00r340n4a0p400dr40ct60iz60s300cz00in00aq00em30lr20jwa0ai00u910oq10ih00im40dz70gq20dc00c900g750vn109n40ko20p430ey00dr20nn70e600p430ej00kg10gz20mm10ao60bc40npc0id00gr00mk00ru10pa00fl00kr30fh30h020jf00oa00e710mx20ko30mv60he00w110nl10n830nv20i710pk30nm20az00cw10fp20j110mp10sj50hn10my20ti70l800lv10ox20mw60fk00lb40e600ha00nh20oi50d120kp30nc00dt00fi10ek30ed30ct00cy10g930c510d750ki10ho30rp20d300mk30o400bm00km10fs00q030ho50ey10n600qq10br00bi30do10g020ov10rq10pi20lp20eo10gh30j920sv10ph70mn20od20js00tm10fg00ge20mo00nm10ko00nx70dg20an00ft10o640o400wu00gp00i100mw40pl30dr00c810lz10is00iy00jb10h320k510h020c300cn20gg20q500ru00jy10p510nw70lw10k200kp50mn30au10w700fb00cy80k270rl10r000bz20ia10cr10d500r540qe30o820d520qm00ds00ed20e820fg20ez10qu20a010ot00kg00jp00uo00jt10qf10fm50gy40ga20q200mc00mh00h320lo20ef10fg50el20qo20jm00l340mt00sv10o510qg20ch20kf10dp20i110k210fg00j040hs10dq00d400ea20ls40sm20dx30qe40mv10l410gq00f910on30qq00jf10iu00mi30fe10ec00ng00k320f110m710ky10l200jj00hn00no00rb00kq00b100l320ez10asd0ay20h130s420j1a0rh10r930rp10br20i720ld10p250h710cg10gd00f720s900nc20my10e800my00hz10ch30e210u400k220qf40sr00i010gu00c650pc20eg00in00h600j200j510fc10on10o510h100ap10uq10ft90dd10kl20di00nr30io00jj40oi00ic00ex60v420s600ie00f130iq00b2c0cm20e420da30ja30j910in30cx30rp20kk10ju10l710lh00r430l710dq10nq60hi20mw00g640he20oj10jy20ay40ln20hd00hv10dt00c500uv10jf10jf00md20nw00o800vt80j020cn00rt00hi10g700rx30be40d770j240hh00m790o340g220ar40i900fg80nl30hu00ny20h640fe10k840so00ru00v410lv70go20i810lc10go10it60o960d120fn40kw00op00dk60cd30m630p640mv20uh00km00dj10fi00hr40cb30fd10f900lf30ff00ul30ec20h630t070lp00m700gl00e210gz40db10g100hl60i740ep00n530p200n420i710cv40pi10mz20k860ok10ph00in00ji00fo60cy00dp009h00jg00o600oo10fp20g930kz10pe10t600pa30l600gf20p510r200hi00oh10hee0gx20qb10nj10c500qy60kz00jg10po40ck10mx20dk20h510n420lf00dp00md30qe00iq20qw30f880rx30lo30klc0nu00ld00by30ly60it30s570h150lq00mc20i020gw00ph50k620pj20l240eb60ha10c410h020dw00ev50fy20iv00ix10iu20gu00io00kx50ku10da30bg30dd00hh20i770h200hs40ks20pp60rx10hd20dl30nm00j510dc10so30u130ee30qw20gi00ge10k000la30nj20f300ds60d040nn00l400mn';
export function dayInfo(day) { const six = day >= SEEDDAY, i = Math.round((Date.parse(day) - Date.parse(six ? SEEDDAY : DAY0)) / 864e5) * 4, s = i >= 0 ? (six ? DAYS6 : DAYS).slice(i, i + 4) : ''; return s ? { variant: parseInt(s[0], 36), par: parseInt(s.slice(1), 36) / 10 } : { variant: 0, par: 0 } }
// ---------- numbered maps, for random mode and parties. Any number makes a map; the ones below are known to be finishable (one character each) ----------
export const POOL = { 'e': '0010000010000000000000000010000100000000001000010100200000001100000001000020100000000000000000000000000000100000000000001000001000000000000000000100000021000004010000100000000000000000000200000020000000020101001100000000000000000001001000000000100000000000001000000100000001001000001010100001000000000000010000010000000000000000000000000000000000001012000100000000010000000000100001000001100010000000', 'n': '015a02001091120100020011023000033030525221121710407301123331520800010032070051812014340210116004317001203022121120600001111d2000102630002220b25001021205060703035101d12065112133500500323400210320001001319023022411111751357a0221700200401400223101000413190122400912114020330440230007046001070350190001021520120023130900001135040010001240204511011041444113031111203301203033132152003050018042011302010200', 'h': '41142e704410362312b2611041152210514102x0c39201006o857091412e020143306239048402610311b2538460b30632226520279830410400j010d340622a82189642e100245k264100ih0634111f64255530713327006120446130379dhd365413150399000a10404032420171035b34010472bb341a76225422aa10a360260016116r623300721160a95417dg080426730fc212001920d101b5q010334522131335c313121b727693605a43043102201944372c22270h077342j731b33b2b0025102501u830', 'x': '0010100000010000001000110000100011000000000012000000021000000001000101200000000100010011020000000120000000000102000100001111000000000100010000000000100000000200000000010000001010000000000010000000000102000000000000100000000001000000000010200000000000000100000000000000001100000011000000100000000100100001000001010000001000101120210000110100000000100000110000000000010100000000000120100000100000000000', 'p': '0010000000201100110000000100100000011002000012021111130010030200000000100000000010000000011010100120000000001120001002000100000300001010000111000200000103111000000010001001002100020200000000000200001010100000001100000000001100001012000000010100000002201000010030000001101203011100100110001101000001111002301000301210210000000000140300000101020110100010301201002313000111101001000000100001101010010000', 'e-s': '000000100000000000000000000000000000000001020000000000000000', 'e-l': '000000000001000000010000110000000000000000120000000000000000', 'e-f': '000000000000000000000010000000100100000000100010000000000000', 'e-j': '000000100000000000000001000000000000000200000000000000000000', 'e-m': '000000001001000000000000000000000000000000000000000000000000', 'n-s': '014122141002000002011011301071000300020120121141000010100001', 'n-l': '100100000310015130300150101002011116300013413400000100021210', 'n-f': '002012014200300200041140401012130211105010000300100400002002', 'n-j': '001000031000021210110011000101250010141010001010050010000400', 'n-m': '101010141012402220002001003166461000011402210020211310400001', 'h-s': '010100250010101001010100011035121000000150110040502010021000', 'h-l': '010302211204220103104311000200332013061023001000010312100053', 'h-f': '260110100003201120010357001521020023522016012200030352000110', 'h-j': '145002202412412200020144403011400010000010304001020202017113', 'h-m': '010115022511112234002130202012015022032121401032000001450011', 'x-s': '000000100000010000000000000000000000000010000000000000000000', 'x-l': '000001000100000000000000000000000000000000000000000000000000', 'x-f': '000000000000100000000000010100000000000001010000000000000000', 'x-j': '000100000000000010000000000000000010001000000000000000000000', 'x-m': '000000000000000000000000000010000100001000000000100000000000', 'p-s': '020000000000000100000010010000000000000100001000000000010000', 'p-l': '000000101000201000000000000010100001000000001000001001000000', 'p-f': '000000000010001000100000020010000000000020000000001020000000', 'p-j': '000010000010000000000000010000000000100110102000101001000000', 'p-m': '000000000001000101001001010000000000000000001000100000000000' };
// a '_' in the pool is a place where no clean map was found: the next one is used instead
export const mapNo = (level, k, v = parseInt(POOL[level][k], 36)) => v !== v ? mapNo(level, (k + 1) % POOL[level].length) : hashStr('hopper-map:' + level + k) % 27000000 * 36 + v;
export const anyMap = (level, x) => mapNo(level, Math.min(POOL[level].length - 1, Math.floor(x * POOL[level].length)));
// the score of every map in the pool, two characters each, so a map can be picked by its score: one of the closest to what was asked for
export const SCORES = { 'e': '0b2j2i0h12232d061y1z060f1i0j13170u1m1j231k0i0d0f2s1a2i1p0a1o1d0k291g2n2i13170i1m1k1k110j1g0i2k2i0h1p060t1i110u1c2j2o0l261l1f29071z180z210x0p0m2b070q0k141l0s092i1a271k0l0a152e28071a281w0y0n1d2i0i1v2e051x1w1r0k0p0x281r28231x2j0k2r0w2h081r250506092m1p1m12151c1u2b2r2m2i251o2q2e1e0n2m192h1t0t0v1d17161g292s091v0q242n211b0a0r0q28092j0f0z1a2k1y24090q1q0y061v1i051d0k1e0r251i2m0z1y2i2c1j0z080i121v2d1m092j1z0u0l1c2j2s0c0r2j2f0p2k0q210s0k0m1d1115241810101t281j19011a160x0n0c0h1n1m1i1j0v1u2m1v0f1j1v0z1r2b0x132a0a2o10212o1q1x1e16090f0s1y1q0x1j24102617091p1p130v1r24271d230i22182i0l1y2j062n0k0h2b2q2f1w0a1e291n0j270h1o0s0p2f232a2j010r1p200i1h2b020r2j2606120u1a1b1l1y0c280n09131o0z1r0d202m0l1v150a1u2k0e0813060l0t0b270e2d2j1z0x1p0g0g2f082a2e0z1d1929071e0l29211v2e0r081h0w2g2m090e1m0q0h0y1x2l1o1b091a2k1725082f0n', 'n': '200d1h090l1s0h2f131n250l1j27091j1y0x1a16230e2b2711031f1j291u1i1m2h2j1606140u0h251z152i0m2j090p2l0g1d0h1g0g0m16251q0k220y0g252e201a170l131t0z1n071s0p1f0i0u0c0m1e0u212m1p1u19060s1x100p070n282322242n1o122d0i0j0a150v0u2c2i2k1q120o2s0w0v210o0q2j0z2g2f2k0x1d2b132i111m2f2d1l1p1u172c2f1p2o1f0q12182d1y0m100m1y0a170516291q061q292f1r1l0a0n2i0d2k1d2e1c1h2g091r0c1a0i2e0a1211080d191l0x2o0v0f0e291b06091k271b232d0a0m0d2k200a2208150m20101l2i1e170l1b2b232q13252l1w09010o1q1y141d0r0m0f1g1u06091j2j2k1k102n1w1e2k221x19241j1v2h180e1d161k1n1n0m1r1e23280f262e0b1m1i1o0825160o0s250x2o0h1k1u1i2m19061e2j1w2l221o2j0a0n0c1e091y1j0e1a29090i2i0g082k0t2e28082h282j0t1g0g1z2h0a22091a261l2j251p08120c0h1306122b0h0z05270r1u23180i291v0f070e1a060p1e1w2n0z0o200d2s1w091b131o2m102h2m2h1p0b140v2c0n2i18281q0c2j0w0k0n082c0l2m1w03122j1u', 'h': '2e0i23280k0c172l0p101f2g041f0h2q221u211a0l0b061m1u081z2j1e0p04212i0d2k0z211u1x0o1x261t2c1q0v1r1w0k0h0a12170o0v2r0n031e2108131s011x0c251u0q2r120c081y2k27150o1p212k1u291s1l0u191a1s2s222l2j1k1k190e2b1l2l2c2p0x2b1r0f2m0j091z2l0i2o230g0r0x1e1e2m1808110e180a0i0n2g1d0w1w070b1c121r2h1h0s2h1f180v2e1i0u1m260v15111y0a29072i1k1t0i1s101o1i201d0h1c052i251c1h292c0k292e25151s1o0y0h0m0k1n1q2a2f1g2o182o1g0d0r0108230809081o1l042l280w151q26111v2o0d2m0m061f0h1t091e2a1o1g2c0q08161q0h182i0e1a291z11010m182j1s1w142a0b12100o1h1l1x0d2n0a0g2k0m0r1h2416081z2j042d041m14220r0t0w0s1p0h0r2r0c2d1k1c0q202n0x2m0w0k132a1l2l1x1b0r212m2b0v120x231f1m182j1s0k0f1a2r1d1n2c1l1o2l29102i1l1j0i2h0p141i0e091b0x2a262r2c082527161q2d231o0q271t08151009120o0e0n0s1h0x262025290y2c040f182j200m1m1325030o050m180n20090e2l0p0912082d2l160a062b0t0h29', 'x': '261z1b1e072a0c2d14121u0v1616081b2f2a2k280e1n1q2d14212n2j290a2f0a0v0l091c0g2i2h2a2e1a091e0w20181h1o1l080a1j0y1d140p0k0k0w1n18270c0r2j1b1y1f1g2j1d2i0p2e0v251s1v2n0v1j1t2i2l1x1s2r0p1u0g210e1v0i2m1o0x1p0y260x102k2b2m21021n1f08210i122j182d2a2i0j0n181w0p0u1q2a200q0n0g052j1j030z1u1f252a1o2j2d082j0j1w1j2a0g1l1h230n0i2q0p0g09152h0q100718081d2k0u01211y0v1y2i1m0k1l2j1r0n1h2g23280y090d1h2i1l031l121p1l2e0l1s1t0p081o120a1u231f2j2h0i1e1y120o26220o0h072a0t1e2f1i2l0s2h1c1m2j160z2k0d1p131t0c2415162i23091s2m1d2m1e052j1y0c1s2m0k1f060r022c1w0u2b141p162a0i0n030r0u211y040n071c0b2i0k0b2m020q142d1907080f2h03090c09100o0e161720261x132l0t1o131j250p142i041v1q0k2j072i1f090p190i1y1z2j0w281b1a2a2l11272e090j1i0n2h0k1t05122f2s280r0z0g0x1l180d0s1r0x0k281q1n0l2j0w0t1n181b1o1o020i0b21090p1z1z1z1x2f0t17181o2l10191m161o1h0n162n', 'p': '1a2n1p092l030h1b091w2i0z2j1b121o2k0w0c2n0i1p2b0y0d0f201q181i162009220418181e0y2k0a21280s152s1613261n280w0u170k0g090710060s1e01122a1w0m1k2l0s2i0e0n1h2j271y260m0q1h0s20050g11110e12060r1m0o19172j0a0w2h090l2120061h0a2d1826140s0n0l130g2i0y1g0h0w0g192o032m0x271n0v09132j2j2d1i151t01171l1n1k2d0k0e1v0i2h110g0y291r1o0u091008092m20181f0p2e1x0f2g0f13171z220h2l0y0a270g1l1g2j0l211q2h190o2a2b0v090h1o0o181f1e280d111w2m072o0r1q1n072b220h03201m1d0f1u0b0a1e0a0w2k0v17090a0m2k112i1v0g240o0c09081s1g171f1r1n0w1r0i1c0x2q2925260r1b0g18090m2d2f2p150l252m1m1x060m1n1h1k1s0w1j0l0x2n271v2d072f0l0r0q2g2j2a2m2028090l280s2911222f1u1v2e0l1q070k29201h2i1c1m1z0l1d1w051x2f2e2j0d1v031t2l24151x0s1q2j192f2a1t212j2j0j280f2i1d1w2c1o1f1f2k13121t142b212m1i2n1w0p082n1w1k0m1n131z132a1l0r292n081n040s1o1a0h1z0j0b2l20281k1q17150j1a1m1y24', 'e-s': '141b0a0i0g0g03052b0s1l1k0s05092i080n030c090c2i0401182b0j0s2a0m0h05091i030u1k2m2d091s0n0h080e0e020q1p1109080s041u0m0g2c05', 'e-l': '210m0x0d01260p2a02010n1e1w0o0306190s2l090c082j0i07012j08021i0w0k0b0q0s092n0e01122l2d0v112f0h1n0x0i0j0710152k090e2i0d0108', 'e-f': '110w1w0i1i0f06290c2m21220h0f190r280a06090h09080t010z0z0t0r0d0m0m0f12140i140l090a132f0s132j2c0d1z1q0k1r0y0k2m050l0f2f0b29', 'e-j': '151t0b0m09011f0h27051p1l1d2h091p1k23240h1x0t26050k0m270s060t0i0v011t0e010z0e1d16290a0i270a1908290g2e2h1j1l2610010i15050d', 'e-m': '0209220a1z11282c1g0m0t182b1x010u2e0a06090z050n0e1a2h0l05110h0h1201012b070d070e1a0k2a041f070y0s0v080z2i0u01060i1i0x0k170b', 'n-s': '1v1j05032b0u1n0o1l2f0h0g0c181s251o1e08202g0k0d1c06071l1t0v0k020f1b061r0i0r20011m2m07281e0h2a0b040y0u2a0a0k10062b09240d1i', 'n-l': '100m0l2f1i1z1e0g1t0c0j161p270d1l170j1v0j2h0z0i0x1f2j252310190l0r0x190i0n1c111r1m0o1o0t2d0b1z2l0h03022f0x2e1d0u1p0s032l1y', 'n-f': '0w0f271v1k0l1f1f2m0p0f070x1o0w080v2k0t240o221i1y101m0w1q1s1w0z1l2a0w0m1h0b081d1n0m060h1g1r0k091s282j2b0p0i1v1l09162l0805', 'n-j': '0n0l2j0y0c0r0a0e181r262k1c291h140v1127090t0r1a1p11072d1m2c0q0x2j27011k2b090t231u0s100o1f1107082j0z2l0w0d1s2g271u08292a1q', 'n-m': '1o0s1u1h2a1h1117042i012d0k0j0a270c0p091s0l1u2k0w151a292c1g0w2f02240d292d111w251n0n180o1m0q1r0h280o0j2k0y0a0g0m1o07182d18', 'h-s': '0k0k0e1q23102j1o04070g0g0v0p1g291a2d0y1l141n061n0i1s010j0n1y1107010e150l172p230107060y2f0v0y2o091e1v1e2j1a030u0m0i01161k', 'h-l': '181n0p161g031b1w070e200c222j271a1d1i0a0r0h1c271g1k28191d1m142f1d1j1u060k041w1f0u0f2m1o1r1j170m071u0o061l031v14100j1u2f1c', 'h-f': '010t281w1v18181p1d101s1f21201715080j1g142k04250o0d1l072c0908021m1909060q0p13130w0n2a1d18050s081s0u2j011l2m012219030o010l', 'h-j': '1918250w0x0n1j2j1n0e04171d2m2a101q2r0z1x1u1v2l1b0f200a141z1w0g1e1l060t1n1n102d1l1y0117242o0d19111d2a2j2f160x2f1x1r270w03', 'h-m': '0k0s1f2h0v0r0l100h1f09271z1x2g220l05091h241b1c0j081020151f05190n1m2i0o22051f1p1v092l0t0k281c1p041f14111k1r0m0d022508071o', 'x-s': '1f112l0e15091b291o0g0s1b1a092b1o2b1d242j24290q15042e0a29031a011i282j0h0v2h2g2j091e1n2j0n0v1f2m2i110p211f2f111u0y18051612', 'x-l': '091e110n16232k2k132o1g0t150k0n0f0e1j1d1i272f251i1i221e011v1g0p0b1t080t1b2b2a1t18120l1a0118052j1v2g18080h051v0b2a0y12080q', 'x-f': '081x2e0w2i2o0w1j131b0j0u1d2m2k0m291a1y0k0o0y0t2b0x220v1k1o09192n250t0306272d2h07051b0s2n211m06162a0m1m1l0k1g22272k0a1e1e', 'x-j': '1c1b0n070c1m1q1q0w1u2k0x0r29091g050d2m1a280l0j132k0g012d2h131i1h0g161r2g0k202f1y261y1h0u0a0x1o1i1d092i0p0y0y2p1f2h070608', 'x-m': '2i0e1t11152h1m1n1n0h1z102714060m0b0l2f060t2f2k2k252n1r01130h181c03100b182l12091d1c0r1v2k1f1d2e222b0m082a14110k2j2b021a0l', 'p-s': '01081e0m2l031o221h1p0l2a2j1e091r0b11060p1j151v0a020g1o1s062h100c2j0e1p0y1j1u0g04050m2q1o080t020p0115070i1a1z18010e0f0707', 'p-l': '2i0k1x0z0u0q021k060w042h0f06030e0j170309040j2j0t1w120e1m0e1v0b1k080t1e1o0z1c0f1f2i011o0b070a0q090g0c071o0c04281u0y0t0n2l', 'p-f': '051o0e0v0r01141415141x2a09051q0b1b0908232008031n0e1v170e03030b0q1c251105051v1f062h1p1m0a010n0506062b0f1g091p071z1w1k0k0t', 'p-j': '1z280h2d0f230h0y06270l0j0q1a1t2c0d0p2909121u0n231x1x1r1w140o0b18051p1r01040g251p200q1g0h1z0d090927100b100m1w0g1608071304', 'p-m': '080i292l1n01012h2f1m0w1f0819112e1j210k1h0610060y0c1h191c0o0502030j042f0k1e1g11031707070a0a0e050a0i041e0308150x2k1s1w1b0j' };
export function mapLike(level, want, x) { const s = SCORES[level], l = [...POOL[level]].map((_, i) => [Math.abs(parseInt(s.slice(i * 2, i * 2 + 2), 36) - want), i]).filter(a => POOL[level][a[1]] !== '_').sort((a, b) => a[0] - b[0] || a[1] - b[1]); return mapNo(level, l[Math.floor(x * (l.length > 200 ? 20 : 5))][1]) }
export const goalOf = day => daily(day).goal;
