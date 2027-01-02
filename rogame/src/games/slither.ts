import type { Factory, Game } from '../core/host';
import { C, circ, line, nb, rect, txt } from '../core/draw';
import { solve } from '../core/csp';
import { comps } from '../core/cells';
import { sfx } from '../core/audio';
const f: Factory = c => {
  const r = c.rng, n = [5, 6, 7, 8][c.diff], N = n * n, V = (n + 1) * (n + 1), HE = n * (n + 1), E = HE * 2; // erst waagerechte, dann senkrechte Kanten
  const hE = (x: number, y: number) => y * n + x, vE = (x: number, y: number) => HE + y * (n + 1) + x, ends = Array.from({ length: E }, (_, e) => { if (e < HE) { const y = Math.floor(e / n), x = e % n; return [y * (n + 1) + x, y * (n + 1) + x + 1]; } const k = e - HE; return [k, k + n + 1]; });
  const cell = Array.from({ length: N }, (_, i) => { const x = i % n, y = Math.floor(i / n); return [hE(x, y), hE(x, y + 1), vE(x, y), vE(x + 1, y)]; }), inc: number[][] = Array.from({ length: V }, () => []); ends.forEach(([a, b], e) => { inc[a].push(e); inc[b].push(e); });
  let clue: number[] = [], on: boolean[] = [];
  const test = (cl: number[]) => solve({ dom: new Array(E).fill(3), groups: [], max: 2, prop: d => {
    for (let i = 0; i < N; i++) { if (cl[i] < 0) continue; let a = 0, p = 0; for (const e of cell[i]) { if (d[e] === 2) a++; if (d[e] & 2) p++; } if (a > cl[i] || p < cl[i]) return false; if (a === cl[i]) { for (const e of cell[i]) if (d[e] === 3) d[e] = 1; } else if (p === cl[i]) for (const e of cell[i]) if (d[e] === 3) d[e] = 2; }
    for (let v = 0; v < V; v++) { let a = 0, p = 0; for (const e of inc[v]) { if (d[e] === 2) a++; if (d[e] & 2) p++; } if (a > 2 || (a === 1 && p === 1)) return false; if (a === 2 || p === 1) { for (const e of inc[v]) if (d[e] === 3) d[e] = 1; } else if (a === 1 && p === 2) for (const e of inc[v]) if (d[e] === 3) d[e] = 2; }
    const par = Array.from({ length: V }, (_, i) => i), find = (x: number): number => par[x] === x ? x : par[x] = find(par[x]); let loop = 0, lines = 0; for (let e = 0; e < E; e++) if (d[e] === 2) { lines++; const a = find(ends[e][0]), b = find(ends[e][1]); if (a === b) loop++; else par[a] = b; }
    if (loop > 1) return false; if (loop === 1) { const roots = new Set<number>(); for (let e = 0; e < E; e++) if (d[e] === 2) roots.add(find(ends[e][0])); if (roots.size > 1) return false; for (let e = 0; e < E; e++) if (d[e] === 3) d[e] = 1; }
    else if (lines) for (let e = 0; e < E; e++) if (d[e] === 3 && find(ends[e][0]) === find(ends[e][1])) { // schlösse die Schleife: nur erlaubt, wenn sonst alles passt
      const one = new Set<number>(); for (let q = 0; q < E; q++) if (d[q] === 2) one.add(find(ends[q][0])); let fine = one.size === 1; if (fine) for (let i = 0; i < N; i++) if (cl[i] >= 0) { let a = 0; for (const q of cell[i]) if (d[q] === 2 || q === e) a++; if (a !== cl[i]) { fine = false; break; } } if (!fine) d[e] = 1; }
    return true; } }, 2, [0, 4, 25, 60][c.diff] + 1);
  for (;;) {
    const inn = new Array(N).fill(false), n4 = (i: number) => nb(i, n, n); inn[r.int(N)] = true; const size = Math.floor(N * (.5 + r.next() * .12)); let k = 1;
    for (let t = 0; t < 4000 && k < size; t++) { const i = r.int(N); if (inn[i]) continue; const a = n4(i).filter(j => inn[j]).length; if (!a || (a > 1 && r.chance(.75))) continue; inn[i] = true; const x = i % n, y = Math.floor(i / n); let ok = true;
      for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; if (inn[Y * n + X] && !inn[y * n + X] && !inn[Y * n + x]) ok = false; }
      if (ok) ok = comps(N, n4, j => !inn[j]).every(q => q.some(j => j % n === 0 || j % n === n - 1 || j < n || j >= N - n)); if (ok) k++; else inn[i] = false; }
    on = new Array(E).fill(false); cell.forEach((q, i) => { if (inn[i]) q.forEach(e => { on[e] = !on[e]; }); });
    clue = cell.map(q => q.filter(e => on[e]).length); let s = test(clue); if (s.sols.length !== 1 || s.capped) continue; let cnt = N; const min = N * [.62, .55, .46, .42][c.diff]; for (const i of r.shuffle([...clue.keys()])) { if (cnt <= min) break; const o = clue[i]; clue[i] = -1; s = test(clue); if (s.sols.length !== 1 || s.capped) clue[i] = o; else cnt--; } break;
  }
  let v: number[] = new Array(E).fill(0), X = 0, Y = 0, S = 0, from = -1, moved = false, d0: [number, number] = [0, 0], did = false;
  const deg = (q: number) => inc[q].filter(e => v[e] === 1).length, px = (q: number): [number, number] => [X + q % (n + 1) * S, Y + Math.floor(q / (n + 1)) * S];
  const check = () => { const L = v.map((x, e) => x === 1 ? e : -1).filter(e => e >= 0); if (!L.length || clue.some((k, i) => k >= 0 && cell[i].filter(e => v[e] === 1).length !== k)) return; for (let q = 0; q < V; q++) if (deg(q) !== 0 && deg(q) !== 2) return; const seen = new Set([L[0]]), st = [L[0]]; while (st.length) for (const q of ends[st.pop()!]) for (const e of inc[q]) if (v[e] === 1 && !seen.has(e)) { seen.add(e); st.push(e); } if (seen.size === L.length) c.win(); };
  const vert = (x: number, y: number) => { const a = Math.round((x - X) / S), b = Math.round((y - Y) / S); return a < 0 || b < 0 || a > n || b > n ? -1 : b * (n + 1) + a; };
  const edge = (x: number, y: number) => { let b = -1, bd = S * .6; for (let e = 0; e < E; e++) { const [p, q] = [px(ends[e][0]), px(ends[e][1])], d = Math.hypot(x - (p[0] + q[0]) / 2, y - (p[1] + q[1]) / 2); if (d < bd) { bd = d; b = e; } } return b; };
  const G: Game = {
    state: () => v, load: s => { v = s; }, layout: () => { S = Math.floor(Math.min((c.w - 50) / n, (c.h - 40) / n, 70)); X = Math.round((c.w - S * n) / 2); Y = Math.round((c.h - S * n) / 2); },
    down: (x, y) => { d0 = [x, y]; from = vert(x, y); moved = false; did = false; },
    move: (x, y) => { if (from < 0) return; if (Math.hypot(x - d0[0], y - d0[1]) > S * .45) moved = true; if (!moved) return; const t = vert(x, y); if (t < 0 || t === from) return; const [a, b] = px(t); if (Math.hypot(x - a, y - b) > S * .42) return; const e = inc[from].find(q => ends[q].includes(t)); if (e !== undefined) { if (!did) c.commit(); did = true; v[e] = v[e] === 1 ? 0 : 1; sfx.put(); c.changed(); } from = t; },
    up: (x, y) => { if (!moved) { const e = edge(x, y); if (e >= 0) { c.commit(); v[e] = (v[e] + 1) % 3; v[e] ? sfx.put() : sfx.tap(); } } from = -1; check(); },
    hint: () => { let e = v.findIndex((x, i) => x && (x === 1) !== on[i]); if (e < 0) { const m = on.map((o, i) => o && v[i] !== 1 ? i : -1).filter(i => i >= 0); if (!m.length) return false; e = m.find(i => ends[i].some(q => deg(q) === 1)) ?? m[0]; } c.commit(); v[e] = on[e] ? 1 : 0; check(); return true; },
    draw: () => { rect(X - 12, Y - 12, S * n + 24, S * n + 24, C.paper);
      for (let i = 0; i < N; i++) if (clue[i] >= 0) { const a = cell[i].filter(e => v[e] === 1).length, x = cell[i].filter(e => v[e] === 2).length; txt(clue[i], X + (i % n + .5) * S, Y + (Math.floor(i / n) + .5) * S, S * .46, a > clue[i] || 4 - x < clue[i] ? C.red : a === clue[i] ? C.line : C.ink, { w: 700 }); }
      for (let e = 0; e < E; e++) { const [a, b] = [px(ends[e][0]), px(ends[e][1])]; if (v[e] === 1) line(a[0], a[1], b[0], b[1], ends[e].some(q => deg(q) > 2) ? C.red : C.blue, Math.max(4, S * .1)); else { if (!v[e]) line(a[0], a[1], b[0], b[1], C.faint, 2); else { const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, d = S * .08; line(x - d, y - d, x + d, y + d, C.soft, 1.6); line(x - d, y + d, x + d, y - d, C.soft, 1.6); } } }
      for (let q = 0; q < V; q++) { const [a, b] = px(q); circ(a, b, 3, C.soft); } },
  };
  return G;
};
export default f;
