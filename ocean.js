// The home page's ocean moves as you scroll. img/ocean-bg.png is the picture without the moving pieces, and img/ocean-parts.png
// holds each piece at its own place on the same 360 x 1432 map, so a piece drawn without an offset is exactly where the art has it.
// If this can't run, or the visitor asked for less motion, the page keeps the full still picture (img/ocean.png).
(() => {
const calm = matchMedia('(prefers-reduced-motion:reduce)'), MW = 360, MH = 1432;
const BUBBLES = [[52,170,1],[10,184,1],[264,193,1],[314,196,1],[333,219,1],[288,231,1],[284,233,1],[214,241,1],[186,252,1],[329,256,1],[19,258,2],[35,265,1],[274,266,1],[190,269,1],[274,273,1],[73,274,1],[312,289,2],[242,295,1],[87,300,1],[256,303,1],[285,306,1],[90,324,1],[118,324,1],[165,324,2],[41,340,2],[76,346,1],[31,365,1],[127,365,1],[132,368,1],[30,393,1],[25,396,1],[325,398,1],[52,402,2],[14,427,1],[356,437,1],[229,464,1],[270,475,1],[292,485,1],[247,489,1],[300,503,1],[325,510,1],[100,515,1],[56,518,1],[342,525,1],[336,528,1],[236,533,1],[270,540,1],[74,599,1],[278,599,1],[70,610,1],[106,621,1],[328,647,1],[30,650,2],[276,651,1],[98,654,1],[55,661,1],[49,664,1],[310,664,1],[214,672,2],[353,676,1],[206,677,1],[192,696,1],[218,701,1],[43,702,1],[297,704,1],[253,730,1],[250,731,1],[334,750,2],[248,751,1],[173,752,1],[58,764,1],[150,950,2],[146,982,1],[116,989,1],[197,993,1],[242,994,1],[232,999,1],[107,1005,1],[60,1015,2],[75,1033,1],[180,1036,2],[235,1049,1],[126,1059,1],[202,1076,2],[160,1078,2],[249,1079,2],[349,1132,2],[272,1156,1],[353,1158,1],[280,1163,1],[205,1164,1],[312,1181,1],[285,1188,1],[331,1193,2],[295,1201,2],[248,1205,1],[242,1235,1],[247,1241,1],[245,1270,1],[233,1298,2],[64,1309,1],[174,1313,1],[242,1315,1],[92,1317,1],[43,1344,1],[31,1350,1],[20,801,1],[48,867,2],[112,921,1],[170,829,1],[178,911,2],[236,793,1],[146,785,1],[90,931,1],[214,831,1]], WAVES = [[2,10],[21,7],[45,5],[60,11],[102,11],[145,9],[161,10],[202,11],[244,11],[265,5],[288,6],[303,11],[345,11]], GLINTS = [[0,6],[55,21],[125,21],[195,20],[265,20],[334,21]];
const FISH = [[40,336,18,12,1],[206,484,18,12,-1],[60,560,18,12,-1],[18,662,18,12,1],[250,736,18,12,-1],[22,1022,18,12,1],[334,1066,18,12,1],[40,620,9,6,1],[56,626,9,6,1],[326,1312,18,12,1]];
const BALL = [[91,436],[86,430],[82,413],[79,399],[76,389],[73,386],[69,388],[66,397],[63,411],[60,428],[54,435]];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sin = Math.sin, part = (q, a, b) => clamp((q - a) / (b - a)), ease = p => 1 - (1 - p) ** 3;
const $ = s => document.querySelector(s), bg = new Image(), parts = new Image();
let views = [], on = false, due = 0;

// each view is a canvas over one picture: the whole map on a computer, one scene of it on a phone
function setup() {
  const add = (box, x, y, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;image-rendering:pixelated;pointer-events:none'; views.push({ c, g: c.getContext('2d'), x, y, w, h }); return c };
  const pic = $('.desk main > img'); pic.after(add(pic, 0, 0, MW, MH));
  document.querySelectorAll('.phone .oc').forEach(e => { const s = e.style, k = MW / parseFloat(s.backgroundSize), p = s.backgroundPosition.split(' ').map(v => Math.round(-parseFloat(v) * k));
    s.position = 'relative'; e.append(add(e, p[0], p[1], Math.round(100 * k), Math.round(parseFloat(s.height) * k))) });
}

function paint(v, vh) {
  const b = v.c.getBoundingClientRect(); if (!b.height || b.bottom < -50 || b.top > vh + 50) return;
  const g = v.g, k = b.height / v.h, top = Math.max(v.y, v.y - b.top / k - 80), end = Math.min(v.y + v.h, v.y + (vh - b.top) / k + 80);
  // q: where a spot on the map is on the screen, 0 at the bottom edge and 1 at the top. All the motion comes from it
  const q = y => 1 - (b.top + (y - v.y) * k) / vh, S = clamp(scrollY / vh, 0, 2), near = (y, h) => y < end && y + h > top;
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h) };
  const D = (x, y, w, h, dx = 0, dy = 0, sx = x, sy = y) => { if (w > 0 && h > 0) g.drawImage(parts, sx, sy, w, h, Math.round(x + dx), Math.round(y + dy), w, h) };
  const hop = (t, n = 6) => -Math.abs(sin(t)) * n;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, Math.floor(top - v.y), v.w, Math.ceil(end - top)); g.setTransform(1, 0, 0, 1, -v.x, -v.y);

  // bubbles rise past everything, each at its own speed
  BUBBLES.forEach(([x, y, n], i) => { if (!near(y - 60, 120)) return; const yy = y - (q(y) - .5) * (24 + i % 5 * 14); if (yy > 158) R(x + sin(q(y) * 9 + i) * 2, yy, n, n, '#bdeeff') });

  if (near(0, 320)) {
    D(296, 18, 61, 25, -S * 70); D(2, 59, 31, 13, -S * 40);
    const set = Math.round(S * 34); D(270, 110, 61, 40 - set, 0, set);
    for (let i = 0; i < 7; i++) if (40 - set > i * 4) D(262, 155 + i * 4, 68, 2, sin(S * 14 + i * 1.3) * 3);
    GLINTS.forEach(([x, w], i) => R(x + sin(S * 8 + i) * 5, 156, w, 1, '#7fe8dc'));
    const bob = Math.round(sin(S * 12) * 2), hook = Math.round(-46 + part(q(257), 0, .75) * 62);
    D(196, 115, 60, 38, 0, bob); R(254, 114 + bob, 1, 137 + hook - bob, '#fff'); D(244, 250, 14, 15, 0, hook);
    WAVES.forEach(([x, w], i) => R(x + sin(S * 10 + i) * 4, 149, w, 2, i % 2 ? '#fff' : '#eafff6'));
    const t = q(240) * 9, a = sin(t) * 5, dots = clamp(Math.floor(q(220) * 8) - 1, 0, 3);
    D(176, 210, 39, 20, 0, a); for (let i = dots; i < 3; i++) R(186 + i * 8, 216 + Math.round(a), 4, 4, '#fff'); D(196, 232, 28, 28, 0, a);
    D(292, 214, 28, 28, sin(t * .7) * 8, sin(t + 1) * 6); D(300, 272, 28, 28, sin(t * .6 + 2) * 9, sin(t + 2) * 6); D(214, 284, 29, 28, sin(t * .8 + 4) * -5, sin(t + 3) * 6);
  }
  // (the one beside Geo Dive's words stays out of them)
  FISH.forEach(([x, y, w, h, way], i) => near(y, h) && D(x, y, w, h, way * (q(y) - .5) * (w < 10 ? 150 : y === 560 ? 40 : 220), sin(q(y) * 10 + i) * 3));

  if (near(360, 90)) {   // Deep Golf: the swing, then the ball flies to the flag and leaves its trail
    const s = q(415), p = part(s, .3, .72) * (BALL.length - 1), swing = s < .3 ? part(s, .15, .28) * 7 : 7 - part(s, .3, .34) * 12, i = Math.min(BALL.length - 2, Math.floor(p)), f = p - i;
    for (let x = 0; x < 31; x++) D(52 + x, 373, 1, 24, 0, sin(s * 26 - x * .22) * x / 31 * 3);
    for (let n = 1; n < BALL.length - 1; n++) if (p >= n + .3) R(BALL[n][0], BALL[n][1], 3, 3, '#fff');
    D(128, 398, 42, 42, 0, p > 0 ? hop(p * 1.2, 5) : 0); D(100, 411, 20, 28, swing);
    if (p < BALL.length - 1) D(88, 433, 6, 6, BALL[i][0] + (BALL[i + 1][0] - BALL[i][0]) * f - 91, BALL[i][1] + (BALL[i + 1][1] - BALL[i][1]) * f - 436);
  }
  if (near(440, 200)) {  // Geo Dive: the pin drops onto the globe
    const s = q(550), drift = (s - .5) * -14, p = part(s, .12, .45), fall = (1 - p * p) * 27, bounce = p < 1 ? 0 : Math.abs(sin(part(s, .45, .6) * Math.PI * 2)) * (1 - part(s, .45, .6)) * 9;
    D(236, 494, 100, 116, 0, drift); D(262, 494, 40, 52, 0, drift - fall - bounce, 4, 494);
  }
  if (near(640, 90)) {   // Island Hopper: up the ramp, over the gap and through the goal
    const dx = -72 + part(q(700), .15, .8) * 142, up = v => 32 * (v / 70) ** 2;
    [[60,70],[55,66],[50,72],[63,62],[46,64],[56,60]].forEach(([x, y], i) => { const a = dx + 34 - i * 5; if (a > 0 && a < 80) R(x, 632 + y - a * .3, 3, 3, '#fff') });
    D(74, 652, 68, 42, dx, clamp(up(dx), 0, 32));
  }
  if (near(790, 130)) {  // Snowdown: Inky races down the slope, and the octopus behind throws a snowball at Inky's hat
    // (the slope drops 1 for every 3 across, so skiers move in threes to stay on the snow)
    const s = q(850), run = lag => Math.round((78 - 90 * ease(part(s, .12 + lag, .74 + lag))) / 3) * 3, a = run(0), b = run(.03), snow = x => 883 - (x - 222) / 3;
    D(302, 805, 48, 58, b, -b / 3); D(234, 827, 50, 52, a, -a / 3);
    if (a > -12) [[24,-6],[29,-10],[33,-7],[36,-13],[40,-9],[31,-15]].forEach(([x, y], i) => { const n = (i * 5 + Math.round(s * 60)) % 18; R(260 + a + 22 + n, snow(282 + a + n) + y * n / 18 - 2, 3, 3, '#fff') });
    const t = part(s, .42, .56), x0 = 304 + b, y0 = snow(326 + b) - 30, x1 = 264 + a, y1 = snow(260 + a) - 40;
    if (t > 0 && t < 1) R(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sin(t * Math.PI) * 14, 4, 4, '#fff');
    const hit = part(s, .56, .66); if (hit > 0 && hit < 1) for (let i = 0; i < 6; i++) R(x1 + (i - 2.5) * 7 * hit, y1 - sin(hit * Math.PI) * (6 + i % 3 * 4) + hit * 8, 2, 2, '#fff');
  }
  if (near(948, 90)) {   // Arch Strike: the missile leaves the barrel, climbs through the arch and dives
    const p = part(q(990), .22, .78), at = t => [238 + t * 66, 1009 - 78 * t * (1 - t) - t * 3], [x, y] = at(p), kick = p > 0 && p < .2 ? -sin(p / .2 * Math.PI) * 4 : 0;
    if (p > 0) for (let i = 1; i < 8; i++) { const t = p - i * .075; if (t > 0) { const [a, c] = at(t); R(a, c, i < 5 ? 3 : 2, i < 5 ? 3 : 2, '#fff') } }
    if (p > 0) D(282, 986, 22, 13, x - 282, y - 992); D(200, 996, 43, 28, kick); D(316, 996, 43, 28, 0, p > .8 ? hop((p - .8) * 16, 3) : 0);
  }
  if (near(1028, 140)) {  // Infinite Wordle: the letters slide in one by one, then hop
    const s = q(1128);
    for (let i = 0; i < 4; i++) { const p = ease(part(s, .16 + (3 - i) * .06, .36 + (3 - i) * .06)); D(20 + 31 * i, 1130, 30, 30, (p - 1) * 150) }
    for (let i = 0; i < 5; i++) { const p = ease(part(s, .06 + (4 - i) * .05, .26 + (4 - i) * .05)); D(4 + 31 * i, 1094, 30, 30, (p - 1) * 170, hop(part(s, .56 + i * .04, .72 + i * .04) * Math.PI, 5)) }
    D(146, 1134, 28, 28, 0, hop(part(s, .42, .8) * Math.PI * 3, 9));
  }
  if (near(1183, 110)) { // Draw the Plot: the line draws itself
    const s = q(1238), a = part(s, .15, .42), e = part(s, .45, .78);
    D(196, 1196, Math.round(66 * a), 86); if (a === 1) { D(262, 1196, 11, 86); D(273, 1196, Math.round(61 * e), 42); D(273, 1238, 3, 14) }
    D(299, 1239, 30, 31, 0, sin(s * 11) * 6);
  }
  if (near(1268, 164)) { // Erk-Phone: it rings, the notes float up and everyone hops
    const s = q(1358), t = s * 16; [[20,1312,18,21],[122,1316,18,21],[140,1356,12,14],[12,1362,12,14]].forEach(([x, y, w, h], i) => D(x, y, w, h, sin(t * .5 + i * 2) * 5, (.45 - s) * (34 + i * 12)));
    D(72, 1362, 38, 46); D(40, 1334, 70, 30, sin(t * 3) * 1.4, hop(t, 2));
    [[2,1392,14,28],[184,1396,14,24],[324,1372,14,48],[338,1388,16,32]].forEach(([x, y, w, h], i) => { for (let j = 0; j < h; j += 2) D(x, y + j, w, 2, sin(t * .6 + i + j * .12) * (1 - j / h) * 4) });
    [20, 110, 146].forEach((x, i) => D(x, 1390, 28, 28, 0, hop(t * .7 + i * 1.1, 6)));
  }
}

// words slide in from their own side (never past the page's edge) and are still by the time they are a quarter of the way up the screen
const deskText = [...document.querySelectorAll('.desk section')], phoneText = [...document.querySelectorAll('.phone section > div:not(.oc)')], big = $('.desk main > img[alt="Inky sinking"]'), title = $('.desk h1').parentNode;
function words(vh) {
  const wide = innerWidth > 900, left = document.documentElement.scrollHeight - vh - scrollY;
  (wide ? deskText : phoneText).forEach((e, i) => { const p = left < 4 ? 1 : ease(part(1 - e.getBoundingClientRect().top / vh, 0, .25)), side = wide ? (parseFloat(e.style.left) > 50 ? 1 : -1) : (i % 2 ? 1 : -1);
    e.style.transform = p === 1 ? '' : `translateX(${Math.round((1 - p) * (wide ? innerWidth * .055 : 15)) * side}px)` });
  if (wide) { const px = innerWidth / MW, S = scrollY / vh; big.style.translate = `0 ${Math.round(clamp(S, 0, 1) * 44) * px}px`; title.style.translate = `0 ${Math.round(clamp(S) * 12) * px}px` }
}
function draw() { due = 0; if (!on) return; const vh = innerHeight; for (const v of views) paint(v, vh); words(vh) }
const ask = () => { if (!due) due = requestAnimationFrame(draw) };

function apply() {
  on = !calm.matches; if (on && !views.length) setup();
  $('.desk main > img').src = on ? bg.src : 'img/ocean.png?v=2'; document.body.classList.toggle('moving', on); views.forEach(v => v.c.hidden = !on);
  if (on) draw(); else { [...deskText, ...phoneText].forEach(e => e.style.transform = ''); big.style.translate = title.style.translate = '' }
}
bg.src = 'img/ocean-bg.png?v=2'; parts.src = 'img/ocean-parts.png?v=2';
Promise.all([bg.decode(), parts.decode()]).then(() => { apply(); calm.addEventListener('change', apply); addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask) }).catch(() => {});
})();
