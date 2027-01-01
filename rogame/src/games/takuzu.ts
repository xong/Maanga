import type { Factory } from '../core/host';
import { C, circ, line, rect, TAU, g } from '../core/draw';
import { Cells, linesOf } from '../core/cells';
import { Csp, solve } from '../core/csp';
const f: Factory = c => {
  const r = c.rng, n = [6, 8, 8, 10][c.diff], N = n * n, L = linesOf(n, n), half = n / 2;
  const prop = (d: number[]) => { for (const l of L) { let a = 0, b = 0; for (const i of l) { if (d[i] === 1) a++; else if (d[i] === 2) b++; } if (a > half || b > half) return false; for (const [k, m] of [[a, 1], [b, 2]]) if (k === half) for (const i of l) if (d[i] === 3) d[i] = 3 - m;
      for (let k = 0; k < n - 2; k++) { const [x, y, z] = [l[k], l[k + 1], l[k + 2]], A = d[x], B = d[y], D = d[z]; if (A === B && A !== 3) { if (D === A) return false; if (D === 3) d[z] = 3 - A; } if (B === D && B !== 3 && A === 3) d[x] = 3 - B; if (A === D && A !== 3) { if (B === A) return false; if (B === 3) d[y] = 3 - A; } } }
    for (const o of [0, n]) { const s = new Set<string>(); for (let k = 0; k < n; k++) { const l = L[o + k]; if (l.every(i => d[i] !== 3)) { const q = l.map(i => d[i]).join(''); if (s.has(q)) return false; s.add(q); } } } return true; };
  const csp = (dom: number[]): Csp => ({ dom, groups: [], max: 2, prop }), sol = solve(csp(new Array(N).fill(3)), 1, 1e5, o => r.shuffle(o)).sols[0], given = sol.map(() => true); let k = N; const min = N * [.38, .3, .24, .22][c.diff];
  for (const i of r.shuffle([...given.keys()])) { if (k <= min) break; given[i] = false; const s = solve(csp(sol.map((v, j) => given[j] ? v : 3)), 2, 200); if (s.sols.length !== 1 || s.capped || s.nodes > [0, 0, 6, 30][c.diff]) given[i] = true; else k--; }
  const bad = (v: number[]) => { const b = new Set<number>(); for (const l of L) { for (let k = 0; k < n - 2; k++) if (v[l[k]] && v[l[k]] === v[l[k + 1]] && v[l[k]] === v[l[k + 2]]) { b.add(l[k]); b.add(l[k + 1]); b.add(l[k + 2]); } for (const q of [1, 2]) { const m = l.filter(i => v[i] === q); if (m.length > half) m.forEach(i => b.add(i)); } } for (const o of [0, n]) for (let a = 0; a < n; a++) for (let e = a + 1; e < n; e++) if (L[o + a].every((i, k) => v[i] && v[i] === v[L[o + e][k]])) [...L[o + a], ...L[o + e]].forEach(i => b.add(i)); return b; };
  return new Cells(c, { cols: n, rows: n, states: 3, fixed: given, start: sol.map((v, i) => given[i] ? v : 0), sol, bad, done: v => v.every(Boolean) && !bad(v).size, dragOnly: -1, cell: (i, v, x, y, s, b) => {
    if (given[i]) rect(x, y, s, s, C.dark ? '#26404d' : '#e6edf0'); if (b) rect(x, y, s, s, C.dark ? 'rgba(240,96,79,.35)' : 'rgba(216,64,47,.2)'); const a = x + s / 2, e = y + s / 2;
    if (v === 1) { circ(a, e, s * .22, '#f0a81c'); for (let k = 0; k < 8; k++) { const t = k * TAU / 8; line(a + Math.cos(t) * s * .29, e + Math.sin(t) * s * .29, a + Math.cos(t) * s * .37, e + Math.sin(t) * s * .37, '#f0a81c', s * .07); } }
    if (v === 2) { g.fillStyle = C.dark ? '#9fb8ff' : '#3f59b5'; g.beginPath(); g.arc(a, e, s * .31, .55, 4.9); g.arc(a + s * .14, e - s * .08, s * .25, 4.3, 1.05, true); g.fill(); } } });
};
export default f;
