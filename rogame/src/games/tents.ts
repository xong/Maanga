import type { Factory } from '../core/host';
import { C, circ, nb, poly, rect, rr, txt } from '../core/draw';
import { Cells, linesOf } from '../core/cells';
import { solve } from '../core/csp';
const f: Factory = c => {
  const r = c.rng, n = [6, 8, 10, 11][c.diff], N = n * n, want = Math.floor(N * .2), L = linesOf(n, n), n8 = Array.from({ length: N }, (_, i) => nb(i, n, n, true)), n4 = Array.from({ length: N }, (_, i) => nb(i, n, n));
  const match = (T: number[], trees: number[]) => { const own = new Map<number, number>(); const go = (t: number, seen: Set<number>): boolean => n4[t].some(x => { if (!T.includes(x) || seen.has(x)) return false; seen.add(x); const o = own.get(x); if (o === undefined || go(o, seen)) { own.set(x, t); return true; } return false; }); return trees.every(t => go(t, new Set())); };
  let tree: boolean[] = [], tent: boolean[] = [], clue: number[] = [];
  for (let t = 0; ; t++) {
    tree = new Array(N).fill(false); tent = new Array(N).fill(false); let k = 0;
    for (const i of r.shuffle([...tree.keys()])) { if (k >= want) break; if (tree[i] || tent[i] || n8[i].some(j => tent[j])) continue; const o = n4[i].filter(j => !tree[j] && !tent[j]); if (!o.length) continue; tent[i] = true; tree[r.pick(o)] = true; k++; }
    clue = L.map(l => l.filter(i => tent[i]).length); const trees = tree.map((x, i) => x ? i : -1).filter(i => i >= 0);
    const s = solve({ dom: tree.map((x, i) => x || !n4[i].some(j => tree[j]) ? 1 : 3), groups: [], max: 2, prop: d => {
      for (let i = 0; i < N; i++) if (d[i] === 2) for (const j of n8[i]) { if (d[j] === 2) return false; d[j] &= 1; }
      for (let k = 0; k < L.length; k++) { let a = 0, p = 0; for (const i of L[k]) { if (d[i] === 2) a++; if (d[i] & 2) p++; } if (a > clue[k] || p < clue[k]) return false; if (a === clue[k]) { for (const i of L[k]) if (d[i] === 3) d[i] = 1; } else if (p === clue[k]) for (const i of L[k]) if (d[i] === 3) d[i] = 2; }
      for (const e of trees) { let p = 0, u = -1; for (const j of n4[e]) if (d[j] & 2) { p++; u = j; } if (!p) return false; if (p === 1 && d[u] === 3) d[u] = 2; }
      return d.includes(3) || match(d.map((m, i) => m === 2 ? i : -1).filter(i => i >= 0), trees); } }, 2, 120);
    if (s.sols.length === 1 && !s.capped && (t > 80 || (s.nodes >= [0, 0, 1, 3][c.diff] && s.nodes <= [0, 1, 30, 99][c.diff]))) break;
  }
  const trees = tree.map((x, i) => x ? i : -1).filter(i => i >= 0), bad = (v: number[]) => { const b = new Set<number>(); v.forEach((x, i) => { if (x === 1 && (n8[i].some(j => v[j] === 1) || !n4[i].some(j => tree[j]))) b.add(i); }); L.forEach((l, k) => { const T = l.filter(i => v[i] === 1); if (T.length > clue[k]) T.forEach(i => b.add(i)); }); return b; };
  const done = (v: number[]) => { const T = v.map((x, i) => x === 1 ? i : -1).filter(i => i >= 0); return T.length === trees.length && !bad(v).size && L.every((l, k) => l.filter(i => v[i] === 1).length === clue[k]) && match(T, trees); };
  return new Cells(c, { cols: n, rows: n, states: 3, fixed: tree, sol: tent.map(Number), bad, done, cycle: [1, 2, 0], dragOnly: 2, margin: [.9, .9, .1, .1], cell: (i, v, x, y, s, b) => {
    const a = x + s / 2, e = y + s / 2; if (v === 2 || tree[i]) rect(x, y, s, s, C.dark ? '#24452f' : '#d8efcf');
    if (tree[i]) { rr(a - s * .06, e + s * .12, s * .12, s * .26, 2, '#8a5a34'); circ(a, e - s * .08, s * .27, '#2f8f4e'); circ(a - s * .09, e - s * .15, s * .09, '#57b56f'); }
    if (v === 2) circ(a, e, s * .06, C.dark ? '#5f9a70' : '#8cc39a'); if (v === 1) { poly([a, e - s * .3, a + s * .36, e + s * .28, a - s * .36, e + s * .28], b ? C.red : '#f2a51c'); poly([a, e - s * .02, a + s * .14, e + s * .28, a - s * .14, e + s * .28], '#5d3a10'); } },
    under: (gr, v) => L.forEach((l, k) => { const T = l.filter(i => v[i] === 1).length, row = k < n, s = gr.s; txt(clue[k], row ? gr.x - s * .45 : gr.cx(k - n), row ? gr.y + (k + .5) * s : gr.y - s * .45, s * .44, T > clue[k] ? C.red : T === clue[k] ? C.line : C.ink, { w: 750 }); }) });
};
export default f;
