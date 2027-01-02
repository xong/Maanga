import type { Factory } from '../core/host';
import { C, circ, nb, rect, rr, txt } from '../core/draw';
import { Cells } from '../core/cells';
import { solve } from '../core/csp';
const f: Factory = c => {
  const r = c.rng, n = [6, 7, 9, 10][c.diff], N = n * n, n4 = Array.from({ length: N }, (_, i) => nb(i, n, n)); let wall: boolean[] = [], num: number[] = [], lamp: boolean[] = [], see: number[][] = [];
  const view = () => { see = wall.map((w, i) => { if (w) return []; const o: number[] = []; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let x = i % n + dx, y = Math.floor(i / n) + dy; while (x >= 0 && y >= 0 && x < n && y < n && !wall[y * n + x]) { o.push(y * n + x); x += dx; y += dy; } } return o; }); };
  const test = () => solve({ dom: wall.map(w => w ? 1 : 3), groups: [], max: 2, prop: d => {
    for (let i = 0; i < N; i++) { if (d[i] === 2) for (const j of see[i]) { if (d[j] === 2) return false; d[j] &= 1; }
      if (wall[i]) { if (num[i] >= 0) { let a = 0, p = 0; for (const j of n4[i]) { if (d[j] === 2) a++; if (d[j] & 2 && !wall[j]) p++; } if (a > num[i] || p < num[i]) return false; if (a === num[i]) { for (const j of n4[i]) if (d[j] === 3) d[j] = 1; } else if (p === num[i]) for (const j of n4[i]) if (d[j] === 3) d[j] = 2; } }
      else if (!(d[i] & 2) || d[i] === 3) { let p = d[i] & 2 ? 1 : 0, u = i; for (const j of see[i]) if (d[j] & 2) { p++; u = j; if (p > 1) break; } if (!p) return false; if (p === 1 && d[u] === 3) d[u] = 2; } } return true; } }, 2, 150);
  for (let t = 0; ; t++) {
    wall = new Array(N).fill(false); for (let i = 0; i < Math.ceil(N / 2); i++) if (r.chance([.24, .23, .22, .2][c.diff])) wall[i] = wall[N - 1 - i] = true;
    view(); lamp = wall.map(() => false); const lit = wall.map(w => w); for (const i of r.shuffle([...lit.keys()])) if (!lit[i]) { lamp[i] = lit[i] = true; for (const j of see[i]) lit[j] = true; }
    num = wall.map((w, i) => w ? n4[i].filter(j => lamp[j]).length : -1); let s = test(); if (s.sols.length !== 1 || s.capped) { if (t < 3000) continue; }
    const mx = [0, 1, 6, 40][c.diff]; if (s.nodes > mx) continue; for (const i of r.shuffle(wall.map((w, i) => w ? i : -1).filter(i => i >= 0))) { const o = num[i]; num[i] = -1; if (r.chance([.5, .25, .1, 0][c.diff])) { num[i] = o; continue; } s = test(); if (s.sols.length !== 1 || s.capped || s.nodes > mx) num[i] = o; } break;
  }
  const bad = (v: number[]) => { const b = new Set<number>(); v.forEach((x, i) => { if (x === 1 && see[i].some(j => v[j] === 1)) b.add(i); if (wall[i] && num[i] >= 0) { const a = n4[i].filter(j => v[j] === 1).length, p = n4[i].filter(j => !wall[j] && v[j] !== 2).length; if (a > num[i] || p < num[i]) b.add(i); } }); return b; };
  const lit = (v: number[], i: number) => v[i] === 1 || see[i].some(j => v[j] === 1);
  return new Cells(c, { cols: n, rows: n, states: 3, fixed: wall, sol: lamp.map(Number), bad, done: v => !bad(v).size && v.every((_, i) => wall[i] ? num[i] < 0 || n4[i].filter(j => v[j] === 1).length === num[i] : lit(v, i)), dragOnly: 2,
    under: (gr, v) => v.forEach((_, i) => { if (!wall[i] && lit(v, i)) rect(gr.px(i), gr.py(i), gr.s, gr.s, C.dark ? '#5a4a14' : '#fff0a8'); }),
    cell: (i, v, x, y, s, b) => { const a = x + s / 2, e = y + s / 2; if (wall[i]) { rect(x, y, s, s, C.dark ? '#060d11' : '#22363f'); if (num[i] >= 0) txt(num[i], a, e, s * .56, b ? '#ff7f6e' : '#fff', { w: 750 }); } else if (v === 1) { circ(a, e - s * .05, s * .27, b ? C.red : '#f5b51f'); rr(a - s * .11, e + s * .2, s * .22, s * .13, 2, C.soft); } else if (v === 2) circ(a, e, s * .07, C.soft); } });
};
export default f;
