import type { Factory } from '../core/host';
import { C, line, rect, txt } from '../core/draw';
import { Digits, dupes, peersOf } from '../core/digits';
import { solve, sumRule } from '../core/csp';
const f: Factory = c => {
  const r = c.rng, n = [6, 7, 8, 9][c.diff], N = n * n, want = [3, 2, 0, 0][c.diff]; let best: { sol: number[]; given: boolean[]; runs: number[][]; k: number } | null = null;
  for (let u = 0, t = 0; u < 3000 && t < 40; u++) {
    // Punktsymmetrisches Muster, jede Gruppe hat 2 bis 5 (Experte 7) Felder
    const open = new Array(N).fill(true), sym = (i: number) => { const x = i % n, y = Math.floor(i / n); return (n - y) * n + (n - x); }; for (let i = 0; i < n; i++) open[i] = open[i * n] = false;
    const inner = [...Array(N).keys()].filter(i => open[i]); for (const i of r.shuffle([...inner]).slice(0, Math.floor(inner.length * [.17, .15, .13, .12][c.diff]))) { open[i] = false; open[sym(i)] = false; }
    const runsOf = () => { const o: number[][] = []; for (const [a, b] of [[1, n], [n, 1]]) for (let k = 1; k < n; k++) { let q: number[] = []; for (let j = 1; j <= n; j++) { const i = k * b + j * a; if (j < n && open[i]) q.push(i); else { if (q.length) o.push(q); q = []; } } } return o; };
    let runs = runsOf(); const mx = [4, 5, 6, 7][c.diff]; for (let g = 0; g < 40; g++) { const bad = runs.find(q => q.length === 1 || q.length > mx); if (!bad) break; const i = bad.length === 1 ? bad[0] : bad[Math.floor(bad.length / 2)]; open[i] = open[sym(i)] = false; runs = runsOf(); }
    const cells = inner.filter(i => open[i]); if (runs.some(q => q.length === 1 || q.length > mx) || cells.length < inner.length * .5) continue;
    const seen = new Set([cells[0]]), st = [cells[0]]; while (st.length) { const i = st.pop()!; for (const j of [i - 1, i + 1, i - n, i + n]) if (open[j] && !seen.has(j)) { seen.add(j); st.push(j); } } if (seen.size < cells.length) continue;
    t++; const ix = new Map(cells.map((i, k) => [i, k])), R = runs.map(q => q.map(i => ix.get(i)!));
    // Belegung mit vielen sehr kleinen oder großen Summen macht das Rätsel eindeutig
    const fill = solve({ dom: cells.map(() => 511), groups: R, max: 9 }, 1, 4000, o => { const s = r.shuffle(o); return r.chance(.8) ? s.sort((a, b) => Math.abs(b - 4) - Math.abs(a - 4)) : s; }).sols[0]; if (!fill) continue;
    const sums = R.map(q => q.reduce((a, i) => a + fill[i], 0)), gv = cells.map(() => false);
    const pr = (d: number[]) => R.every((q, a) => sumRule(d, q, sums[a]));
    let k = 0; for (; k < 14; k++) { const s = solve({ dom: fill.map((v, i) => gv[i] ? 1 << (v - 1) : 511), groups: R, max: 9, prop: pr }, 2, 250), o = s.sols.find(x => x.some((v, i) => v !== fill[i])); if (!o && !s.capped) break; const ch = fill.map((v, i) => (o ? v !== o[i] : !gv[i]) ? i : -1).filter(i => i >= 0); gv[r.pick(ch)] = true; }
    if (!best || k < best.k) { const sol = new Array(N).fill(0), given = new Array(N).fill(false); cells.forEach((i, j) => { sol[i] = fill[j]; given[i] = gv[j]; }); best = { sol, given, runs, k }; }
    if (best.k <= want && t > 3 || (t > 25 && best.k < 6)) break;
  }
  const { sol, given, runs } = best!, sums = runs.map(q => q.reduce((a, i) => a + sol[i], 0)), total = (v: number[], q: number[]) => q.reduce((a, i) => a + v[i], 0);
  const over = (v: number[], k: number) => { const t = total(v, runs[k]); return runs[k].every(i => v[i]) ? t !== sums[k] : t >= sums[k]; };
  return new Digits(c, { cols: n, rows: n, max: 9, sol, given, peers: peersOf(N, runs), lines: false, bad: v => { const b = dupes(v, runs); runs.forEach((q, k) => { if (over(v, k)) q.forEach(i => v[i] && b.add(i)); }); return b; },
    under: (gr, v) => { const s = gr.s; for (let i = 0; i < N; i++) { const x = gr.px(i), y = gr.py(i); if (!sol[i]) { rect(x, y, s, s, C.dark ? '#0a1419' : '#2a4150'); } }
      runs.forEach((q, k) => { const h = q[1] === q[0] + 1, i = h ? q[0] - 1 : q[0] - n, x = gr.px(i), y = gr.py(i); line(x + 2, y + 2, x + s - 2, y + s - 2, 'rgba(255,255,255,.35)', 1); const done = q.every(j => v[j]); txt(sums[k], x + s * (h ? .7 : .3), y + s * (h ? .3 : .72), s * .32, over(v, k) ? '#ff8f80' : done ? '#7f98a5' : '#fff', { w: 700 }); });
      for (let a = 0; a <= n; a++) { line(gr.x + a * s, gr.y, gr.x + a * s, gr.y + gr.h, C.line, 1, 'butt'); line(gr.x, gr.y + a * s, gr.x + gr.w, gr.y + a * s, C.line, 1, 'butt'); } } });
};
export default f;
