import type { Factory, Game } from '../core/host';
import { C, circ, line, txt } from '../core/draw';
import { low, solve } from '../core/csp';
import { sfx } from '../core/audio';
const f: Factory = c => {
  const r = c.rng, [W, H, K] = [[6, 7, 9], [7, 9, 15], [8, 11, 22], [9, 12, 30]][c.diff]; let isl: [number, number][] = [], need: number[] = [], pair: [number, number][] = [], sol: number[] = [], cross: number[][] = [], at: number[][] = [];
  const test = () => solve({ dom: pair.map(() => 7), groups: [], max: 3, prop: d => { // Ziffer 1..3 = 0..2 Brücken
    for (let e = 0; e < d.length; e++) if (!(d[e] & 1)) for (const x of cross[e]) { d[x] &= 1; if (!d[x]) return false; }
    for (let i = 0; i < isl.length; i++) { let mn = 0, mx = 0; for (const e of at[i]) { mn += low(d[e]); mx += 31 - Math.clz32(d[e]); } if (mn > need[i] || mx < need[i]) return false; for (const e of at[i]) { const a = low(d[e]), b = 31 - Math.clz32(d[e]), lo = need[i] - (mx - b), hi = need[i] - (mn - a); let m = 0; for (let k = a; k <= b; k++) if (k >= lo && k <= hi) m |= 1 << k; d[e] &= m; if (!d[e]) return false; mn += low(d[e]) - a; mx += 31 - Math.clz32(d[e]) - b; } }
    const seen = new Set([0]), st = [0]; while (st.length) { const i = st.pop()!; for (const e of at[i]) if (d[e] > 1) { const j = pair[e][0] === i ? pair[e][1] : pair[e][0]; if (!seen.has(j)) { seen.add(j); st.push(j); } } } return seen.size === isl.length; } }, 2, 200);
  for (let t = 0; ; t++) {
    const grid = new Array(W * H).fill(0), br = new Map<string, number>(); isl = [[r.int(W), r.int(H)]]; grid[isl[0][1] * W + isl[0][0]] = 1;
    for (let g = 0; g < 600 && isl.length < K; g++) { const a = r.int(isl.length), [x, y] = isl[a], [dx, dy] = r.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]), L = r.range(2, 4 + (g > 200 ? 2 : 0)), X = x + dx * L, Y = y + dy * L; if (X < 0 || Y < 0 || X >= W || Y >= H || grid[Y * W + X]) continue; let ok = true; for (let k = 1; k < L; k++) if (grid[(y + dy * k) * W + x + dx * k]) ok = false; if (!ok || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => X + p >= 0 && X + p < W && Y + q >= 0 && Y + q < H && grid[(Y + q) * W + X + p] === 1)) continue; for (let k = 1; k < L; k++) grid[(y + dy * k) * W + x + dx * k] = 2; grid[Y * W + X] = 1; isl.push([X, Y]); br.set([a, isl.length - 1].join(), r.chance(.45) ? 2 : 1); }
    if (isl.length < K * .85) continue; pair = []; const id = new Map(isl.map(([x, y], i) => [y * W + x, i]));
    isl.forEach(([x, y], i) => { for (const [dx, dy] of [[1, 0], [0, 1]]) { let X = x + dx, Y = y + dy; while (X < W && Y < H) { const j = id.get(Y * W + X); if (j !== undefined) { pair.push([i, j]); break; } X += dx; Y += dy; } } });
    sol = pair.map(([a, b]) => br.get([a, b].join()) ?? br.get([b, a].join()) ?? 0); cross = pair.map(([a, b]) => pair.map(([p, q], k) => { const h1 = isl[a][1] === isl[b][1], h2 = isl[p][1] === isl[q][1]; if (h1 === h2) return -1; const [h, v] = h1 ? [[a, b], [p, q]] : [[p, q], [a, b]]; return isl[h[0]][0] < isl[v[0]][0] && isl[v[0]][0] < isl[h[1]][0] && isl[v[0]][1] < isl[h[0]][1] && isl[h[0]][1] < isl[v[1]][1] ? k : -1; }).filter(k => k >= 0));
    // Zusätzliche Brücken schließen Kreise und machen es kniffliger
    for (const e of r.shuffle([...pair.keys()])) if (!sol[e] && r.chance(.35) && !cross[e].some(x => sol[x])) sol[e] = r.chance(.3) ? 2 : 1;
    need = isl.map((_, i) => pair.reduce((a, p, e) => a + (p.includes(i) ? sol[e] : 0), 0)); at = isl.map((_, i) => pair.map((p, e) => p.includes(i) ? e : -1).filter(e => e >= 0)); const s = test(); if (s.sols.length === 1 && !s.capped && (t > 300 || (s.nodes >= [0, 0, 1, 3][c.diff] && s.nodes <= [0, 2, 40, 200][c.diff]))) break;
  }
  let v: number[] = pair.map(() => 0), S = 0, X = 0, Y = 0, sel = -1, hover = -1; const p = (i: number): [number, number] => [X + (isl[i][0] + .5) * S, Y + (isl[i][1] + .5) * S], sum = (i: number) => at[i].reduce((a, e) => a + v[e], 0);
  const hit = (x: number, y: number) => { let b = -1, bd = S * .62; isl.forEach((_, i) => { const [a, e] = p(i), d = Math.hypot(a - x, e - y); if (d < bd) { bd = d; b = i; } }); return b; };
  const check = () => { if (isl.some((_, i) => sum(i) !== need[i])) return; const seen = new Set([0]), st = [0]; while (st.length) { const i = st.pop()!; for (const e of at[i]) if (v[e]) { const j = pair[e][0] === i ? pair[e][1] : pair[e][0]; if (!seen.has(j)) { seen.add(j); st.push(j); } } } if (seen.size === isl.length) c.win(); else c.say('Alle Inseln müssen zusammenhängen.'); };
  const turn = (e: number) => { if (!v[e] && cross[e].some(x => v[x])) { sfx.no(); c.say('Hier kreuzt schon eine Brücke.'); return; } c.commit(); v[e] = (v[e] + 1) % 3; v[e] ? sfx.put() : sfx.tap(); check(); };
  const toward = (i: number, x: number, y: number) => { const [a, b] = p(i), dx = x - a, dy = y - b; if (Math.hypot(dx, dy) < S * .55) return -1; const h = Math.abs(dx) > Math.abs(dy); return at[i].find(e => { const j = pair[e][0] === i ? pair[e][1] : pair[e][0], [u, w] = p(j); return h ? w === b && Math.sign(u - a) === Math.sign(dx) : u === a && Math.sign(w - b) === Math.sign(dy); }) ?? -1; };
  const G: Game = {
    state: () => v, load: s => { v = s; }, layout: () => { S = Math.floor(Math.min((c.w - 12) / W, (c.h - 8) / H, 66)); X = Math.round((c.w - S * W) / 2); Y = Math.round((c.h - S * H) / 2); },
    down: (x, y) => { sel = hit(x, y); hover = -1; if (sel < 0) { let b = -1, bd = S * .4; pair.forEach(([a, q], e) => { const [x1, y1] = p(a), [x2, y2] = p(q), d = x1 === x2 ? (y > y1 && y < y2 ? Math.abs(x - x1) : 99) : x > x1 && x < x2 ? Math.abs(y - y1) : 99; if (d < bd || (d === bd && v[e])) { bd = d; b = e; } }); if (b >= 0) turn(b); } },
    move: (x, y) => { if (sel >= 0) hover = toward(sel, x, y); }, up: (x, y) => { if (sel >= 0) { const e = toward(sel, x, y); if (e >= 0) turn(e); } sel = hover = -1; },
    hint: () => { let e = v.findIndex((x, i) => x > sol[i]); if (e < 0) e = v.findIndex((x, i) => x < sol[i]); if (e < 0) return false; c.commit(); v[e] = sol[e]; check(); return true; },
    draw: () => { if (hover >= 0) { const [a, b] = pair[hover], [x1, y1] = p(a), [x2, y2] = p(b); line(x1, y1, x2, y2, C.sel, S * .36); }
      pair.forEach(([a, b], e) => { const [x1, y1] = p(a), [x2, y2] = p(b), o = v[e] === 2 ? S * .09 : 0, h = y1 === y2; if (v[e]) { line(x1 + (h ? 0 : o), y1 + (h ? o : 0), x2 + (h ? 0 : o), y2 + (h ? o : 0), C.blue, S * .08); if (o) line(x1 - (h ? 0 : o), y1 - (h ? o : 0), x2 - (h ? 0 : o), y2 - (h ? o : 0), C.blue, S * .08); } });
      isl.forEach((_, i) => { const [a, b] = p(i), k = sum(i), full = k === need[i]; circ(a, b, S * .4, i === sel ? C.sel : full ? (C.dark ? '#1d4a35' : '#cdebd8') : C.paper, k > need[i] ? C.red : full ? C.green : C.ink, 2); txt(need[i], a, b, S * .42, k > need[i] ? C.red : C.ink, { w: 750 }); }); },
  };
  return G;
};
export default f;
