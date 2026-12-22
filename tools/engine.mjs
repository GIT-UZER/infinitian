// The game's own answer matcher and lists, loaded from infinitian.html so tools test exactly what players use.
import fs from 'node:fs';
export function load(root = './', { extra = false } = {}) {
  const L = fs.readFileSync(root + 'infinitian.html', 'utf8').split('\n'), find = s => L.find(l => l.startsWith(s));
  const DATA = JSON.parse(find('const DATA=').slice(11).split('}, ROUNDS')[0] + '}'), cats = Object.keys(DATA);
  const BIG = new Set(JSON.parse(find('const BIG=').match(/\[[^\]]*\]/)[0]));
  const NO_JUDGE = new Set(JSON.parse(find('const NO_JUDGE=').match(/\[.*\]/)[0]));
  const longPts = Function(find('const longPts=') + ';return longPts')();
  const LONG = {}, EXTRA = {};
  for (const i of BIG) {
    const l = JSON.parse(fs.readFileSync(`${root}big/${i}.json`));
    LONG[cats[i]] = Array.isArray(l) ? l.map((n, k) => ({ names: n.split('='), pts: longPts(k / l.length) })) : Object.entries(l).flatMap(([p, ns]) => ns.map(n => ({ names: n.split('='), pts: +p })));
  }
  if (extra) for (const [c, l] of Object.entries(JSON.parse(fs.readFileSync(root + 'answers.json')))) if (DATA[c]) EXTRA[c] = l.map(x => ({ n: x.n, p: x.p }));
  const code = L.slice(L.indexOf('/*MATCH-START*/'), L.indexOf('/*MATCH-END*/')).join('\n');
  const M = Function('DATA', 'BIG', 'LONG', 'EXTRA', 'NO_JUDGE', 'fix', code + ';return {match,find,squash,norm,dist}')(DATA, BIG, LONG, EXTRA, NO_JUDGE, x => x);
  return { DATA, BIG, LONG, EXTRA, NO_JUDGE, cats, ...M };
}
