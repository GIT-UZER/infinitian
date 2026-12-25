// Snowdown: outfits (looks only, they never change the skiing) and the coins that buy them.
// A look is one number, so it fits in a party message and beside a ghost: colour + 10 x hat + 100 x skis + 1000 x scarf.
export const COLORS = [['Red', '#e5383b', '#ff8f8f'], ['Blue', '#3f8cff', '#9cc6ff'], ['Yellow', '#ffc02e', '#ffe796'], ['Green', '#43b85c', '#a2e6ae'], ['Pink', '#ff6fb0', '#ffbfdc'], ['Purple', '#8d63e8', '#cbb4ff'], ['Orange', '#ff8a34', '#ffc797'], ['Teal', '#2bb8b0', '#9be8e2'], ['White', '#eef2fb', '#ffffff'], ['Midnight', '#3a3f63', '#7d84b5']];
export const HATS = [['Beanie', 0], ['Headband', 60], ['Santa hat', 100], ['Top hat', 180], ['Antlers', 220], ['Propeller cap', 300], ['Penguin hood', 420], ['Crown', 800]];
export const SKIS = [['Classic', 0, '#2b2f55', '#ffffff'], ['Lime', 60, '#9be12f', '#1f3b1a'], ['Candy cane', 140, '#ffffff', '#e5383b'], ['Lava', 220, '#2a1420', '#ff6a2b'], ['Ice', 300, '#a9f1ff', '#3aa7ff'], ['Gold', 700, '#ffcf3f', '#a86b00']];
export const SCARVES = [['No scarf', 0, ''], ['Gold scarf', 40, '#ffc93c'], ['Mint scarf', 80, '#7fe3d2'], ['Striped scarf', 160, '#ffffff']];
export const SETS = [['hat', HATS, 10], ['ski', SKIS, 100], ['scarf', SCARVES, 1000]], LOOKS = 4000;
export const readLook = n => { n = Number.isInteger(n) && n >= 0 && n < LOOKS ? n : 0; return { color: n % 10, hat: Math.floor(n / 10) % 10 % HATS.length, ski: Math.floor(n / 100) % 10 % SKIS.length, scarf: Math.floor(n / 1000) % SCARVES.length } };
export const lookNo = l => l.color + l.hat * 10 + l.ski * 100 + l.scarf * 1000;
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} };
export const wallet = {
  get coins() { return Math.max(0, get('snow-coins', 0) | 0) }, add(n) { put('snow-coins', this.coins + Math.round(n)) },
  owns(kind, i) { const s = SETS.find(s => s[0] === kind); return !s[1][i][1] || get('snow-own', []).includes(kind + i) },
  buy(kind, i) { const cost = SETS.find(s => s[0] === kind)[1][i][1]; if (this.owns(kind, i)) return true; if (this.coins < cost) return false; put('snow-coins', this.coins - cost); put('snow-own', [...get('snow-own', []), kind + i]); return true },
  get look() { return readLook(get('snow-look', 0)) }, wear(l) { put('snow-look', lookNo(l)) },
};
// what a run pays: finishing, gates, tricks, clean skiing, and once a day a bonus
export function pay(c, day, best) { const l = [['Finished', 15]]; if (c.coins) l.push(['Gates', Math.min(20, c.coins)]); if (c.score) l.push(['Tricks', Math.min(40, Math.max(2, Math.round(c.score / 25)))]); if (!c.crashes) l.push(['No crashes', 10]); if (best) l.push(['Best time', 10]); if (get('snow-paid', '') !== day) { put('snow-paid', day); l.push(['First run today', 30]) } const n = l.reduce((a, b) => a + b[1], 0); wallet.add(n); return { n, l } }
