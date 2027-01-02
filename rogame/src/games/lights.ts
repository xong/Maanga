import type { Factory, Game } from '../core/host';
import { C, Grid, ease, nb, rr } from '../core/draw';
import { sfx } from '../core/audio';
const f: Factory = c => {
  const r = c.rng, n = [3, 4, 5, 6][c.diff], N = n * n, gr = new Grid(n, n), hit = Array.from({ length: N }, (_, i) => [i, ...nb(i, n, n)]);
  /** Kleinste Lösung über das Gleichungssystem modulo 2 (Spalten als Paare aus je 18 Bit). */
  const solveIt = (on: boolean[]): number[] | null => { const A = hit.map((h, i) => { const row = new Array(N + 1).fill(0); h.forEach(j => { row[j] = 1; }); row[N] = on[i] ? 1 : 0; return row; }), piv: number[] = []; let q = 0; for (let col = 0; col < N; col++) { const p = A.findIndex((a, k) => k >= q && a[col]); if (p < 0) continue; [A[q], A[p]] = [A[p], A[q]]; for (let k = 0; k < N; k++) if (k !== q && A[k][col]) for (let j = 0; j <= N; j++) A[k][j] ^= A[q][j]; piv.push(col); q++; } if (A.slice(q).some(a => a[N])) return null; const free = [...Array(N).keys()].filter(k => !piv.includes(k)); let best: number[] | null = null; for (let m = 0; m < 1 << free.length; m++) { const x = new Array(N).fill(0); free.forEach((k, j) => { x[k] = m >> j & 1; }); piv.forEach((k, j) => { x[k] = A[j][N]; free.forEach(z => { x[k] ^= A[j][z] & x[z]; }); }); const s = x.map((a, k) => a ? k : -1).filter(k => k >= 0); if (!best || s.length < best.length) best = s; } return best; };
  let on: boolean[] = [], min = 0, used = 0, glow: number[] = []; const want = [3, 5, 8, 12][c.diff] + Math.min(4, Math.floor(c.level / 12));
  const flip = (i: number) => hit[i].forEach(j => { on[j] = !on[j]; });
  for (let t = 0; ; t++) { on = new Array(N).fill(false); r.shuffle([...Array(N).keys()]).slice(0, Math.min(N - 1, want + 1)).forEach(flip); min = solveIt(on)!.length; if (min >= Math.min(want, [5, 7, 15, 36][c.diff]) - (t > 200 ? 2 : 0) && on.some(Boolean)) break; }
  glow = on.map(Number); const stat = () => c.status(`${used} ${used === 1 ? 'Zug' : 'Züge'}, möglich in ${min}`);
  const press = (i: number) => { c.commit(); flip(i); used++; sfx.put(); const a = [...glow]; c.anim(160, p => { on.forEach((o, k) => { glow[k] = a[k] + ((o ? 1 : 0) - a[k]) * ease(p); }); }, undefined, false); stat(); if (on.every(o => !o)) c.win(used <= min ? `Perfekt: ${used} Züge, weniger geht nicht.` : `Gelöst in ${used} Zügen. Möglich sind ${min}.`); };
  const G: Game = { start: stat, state: () => ({ on, used }), load: s => { on = s.on; used = s.used; glow = on.map(Number); stat(); }, layout: () => { gr.fit(20, 10, c.w - 40, c.h - 20, 110); }, down: (x, y) => { const i = gr.at(x, y); if (i >= 0) press(i); }, hint: () => { const s = solveIt(on); if (!s?.length) return false; press(s[0]); return true; },
    draw: () => { const s = gr.s; on.forEach((_, i) => { const x = gr.px(i) + s * .06, y = gr.py(i) + s * .06, w = s * .88; rr(x, y, w, w, s * .2, C.dark ? '#26404d' : '#54707d'); if (glow[i] > .02) { const k = glow[i]; rr(x + w * (1 - k) / 2, y + w * (1 - k) / 2, w * k, w * k, s * .2, '#ffcb2e'); rr(x + w * .2, y + w * .16, w * .6 * k, w * .12, s * .06, 'rgba(255,255,255,.6)'); } }); } }; return G;
};
export default f;
