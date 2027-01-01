import type { Factory } from '../core/host';
import { C, line, nb, poly, rect, rr, shade } from '../core/draw';
import { Cells, linesOf } from '../core/cells';
import { solve } from '../core/csp';
const COL = ['#f2a65e', '#8fb8f0', '#a7d58a', '#f2d35c', '#c8a2ec', '#f08d84', '#85d3d0', '#d8c3a0', '#f2a9cf', '#b3bcc6'];
export function crown(x: number, y: number, s: number, f: string): void { poly([x - s * .3, y + s * .2, x - s * .36, y - s * .18, x - s * .14, y - s * .02, x, y - s * .3, x + s * .14, y - s * .02, x + s * .36, y - s * .18, x + s * .3, y + s * .2], f); rr(x - s * .3, y + s * .24, s * .6, s * .09, 2, f); }
const f: Factory = c => {
  const r = c.rng, n = [6, 7, 8, 9][c.diff], N = n * n, L = linesOf(n, n), near8 = Array.from({ length: N }, (_, i) => nb(i, n, n, true)), near = Array.from({ length: N }, (_, i) => nb(i, n, n)); let own: number[] = [], q: number[] = [];
  const count = () => { const R: number[][] = Array.from({ length: n }, () => []); own.forEach((o, i) => R[o].push(i)); const G = [...L, ...R];
    return solve({ dom: new Array(N).fill(3), groups: [], max: 2, prop: d => { for (let i = 0; i < N; i++) if (d[i] === 2) for (const j of near8[i]) { if (d[j] === 2) return false; d[j] &= 1; } for (const l of G) { let k = 0, p = 0, u = -1; for (const i of l) { if (d[i] === 2) k++; if (d[i] & 2) { p++; u = i; } } if (!p || k > 1) return false; if (k) { for (const i of l) if (d[i] === 3) d[i] = 1; } else if (p === 1) d[u] = 2; } return true; } }, 2, 300); };
  for (let t = 0; ; t++) {
    const col: number[] = []; const rec = (y: number): boolean => y === n || r.shuffle([...Array(n).keys()]).some(x => { if (col.includes(x) || (y && Math.abs(col[y - 1] - x) < 2)) return false; col[y] = x; if (rec(y + 1)) return true; col.length = y; return false; }); rec(0);
    q = col.map((x, y) => y * n + x); own = new Array(N).fill(-1); q.forEach((i, k) => { own[i] = k; });
    // Flächen ungleich wachsen lassen: kleine Flächen geben den Einstieg
    const wt = q.map(() => .15 + r.next() ** 2 * 3); for (;;) { const fr: [number, number][] = []; own.forEach((o, i) => { if (o < 0) for (const j of near[i]) if (own[j] >= 0) fr.push([i, own[j]]); }); if (!fr.length) break; let s = fr.reduce((a, e) => a + wt[e[1]], 0) * r.next(); const e = fr.find(z => (s -= wt[z[1]]) <= 0) ?? fr[0]; own[e[0]] = e[1]; }
    let ok = false, nodes = 0; for (let k = 0; k < 60; k++) {
      const s = count(); const o = s.sols.find(x => x.some((v, i) => v === 2 && !q.includes(i))); if (!o && !s.capped) { ok = true; nodes = s.nodes; break; } if (!o) break;
      const cand = r.shuffle(o.map((v, i) => v === 2 && !q.includes(i) ? i : -1).filter(i => i >= 0)); let moved = false;
      for (const i of cand) { const to = r.shuffle(near[i].map(j => own[j]).filter(x => x !== own[i])); if (!to.length) continue; const old = own[i]; own[i] = to[0]; const st = [q[old]], seen = new Set(st); while (st.length) for (const j of near[st.pop()!]) if (own[j] === old && !seen.has(j)) { seen.add(j); st.push(j); } if (seen.size === own.filter(x => x === old).length) { moved = true; break; } own[i] = old; }
      if (!moved) break;
    }
    if (ok && (t > 60 || (c.diff < 2 ? nodes <= c.diff : nodes >= c.diff - 1))) break;
  }
  const sol = own.map((_, i) => q.includes(i) ? 1 : 0), perm = r.shuffle([...Array(COL.length).keys()]);
  const bad = (v: number[]) => { const b = new Set<number>(), Q = v.map((x, i) => x === 1 ? i : -1).filter(i => i >= 0); for (const a of Q) for (const e of Q) if (a !== e && (a % n === e % n || Math.floor(a / n) === Math.floor(e / n) || own[a] === own[e] || near8[a].includes(e))) b.add(a); return b; };
  // Reihenfolge beim Tippen: leer, Kreuz, Krone
  return new Cells(c, { cols: n, rows: n, states: 3, fixed: own.map(() => false), sol, bad, done: v => v.filter(x => x === 1).length === n && !bad(v).size, grid: false, dragOnly: 2, cycle: [2, 0, 1], cell: (i, v, x, y, s, b) => {
    const k = COL[perm[own[i]]]; rect(x, y, s, s, C.dark ? shade(k, -.35) : k); const a = x + s / 2, e = y + s / 2; if (v === 2) { const d = s * .12; line(a - d, e - d, a + d, e + d, 'rgba(19,38,47,.55)', 2); line(a - d, e + d, a + d, e - d, 'rgba(19,38,47,.55)', 2); } if (v === 1) crown(a, e, s, b ? '#c2170a' : '#13262f'); },
    over: gr => { const s = gr.s; for (let i = 0; i < N; i++) { const x = gr.px(i), y = gr.py(i), R = i % n < n - 1, D = i + n < N; if (R) line(x + s, y, x + s, y + s, own[i] !== own[i + 1] ? '#13262f' : 'rgba(19,38,47,.18)', own[i] !== own[i + 1] ? 2.5 : 1, 'butt'); if (D) line(x, y + s, x + s, y + s, own[i] !== own[i + n] ? '#13262f' : 'rgba(19,38,47,.18)', own[i] !== own[i + n] ? 2.5 : 1, 'butt'); } rr(gr.x, gr.y, gr.w, gr.h, 3, null, '#13262f', 3); } });
};
export default f;
