import type { Factory } from '../core/host';
import { C, txt } from '../core/draw';
import { Digits, cageLines, dupes, peersOf } from '../core/digits';
import { cage, cages, latin, latinSquare, solve } from '../core/csp';
const f: Factory = c => {
  const r = c.rng, n = [4, 5, 6, 7][c.diff], G = latin(n), given = new Array(n * n).fill(false); const P = peersOf(n * n, G), ps = P.map(p => new Set(p));
  for (let t = 0; ; t++) {
    const sol = latinSquare(n, r), cg = cages(n, n, r, [[1, 2, 2, 3], [2, 2, 3], [2, 2, 3, 3], [2, 3, 3, 4]][c.diff]), own: number[] = []; cg.forEach((k, a) => k.forEach(i => { own[i] = a; }));
    const ops = cg.map(k => { const v = k.map(i => sol[i]); if (k.length === 1) return ['', v[0]] as const; if (k.length === 2) { const [a, b] = [Math.max(...v), Math.min(...v)]; if (a % b === 0 && r.chance(.6)) return ['÷', a / b] as const; if (r.chance(.55)) return ['−', a - b] as const; } const pr = v.reduce((a, b) => a * b, 1); return r.chance(.5) && pr < 400 ? ['×', pr] as const : ['+', v.reduce((a, b) => a + b, 0)] as const; });
    const ok = (a: number, v: number[]) => { const [o, z] = ops[a]; return o === '' ? v[0] === z : o === '+' ? v.reduce((x, y) => x + y, 0) === z : o === '×' ? v.reduce((x, y) => x * y, 1) === z : o === '−' ? Math.abs(v[0] - v[1]) === z : Math.max(v[0], v[1]) / Math.min(v[0], v[1]) === z; };
    const s = solve({ dom: sol.map(() => (1 << n) - 1), groups: G, max: n, prop: d => cg.every((k, a) => cage(d, k, v => ok(a, v), undefined, (i, j) => ps[i].has(j))) }, 2, 200);
    if ((s.sols.length !== 1 || s.capped) && t < 300) continue; if (c.diff >= 2 && s.nodes < c.diff - 1 && t < 60) continue;
    return new Digits(c, { cols: n, rows: n, max: n, sol, given, peers: P, low: true, bad: v => { const b = dupes(v, G); cg.forEach((k, a) => { if (k.every(i => v[i]) && !ok(a, k.map(i => v[i]))) k.forEach(i => b.add(i)); }); return b; },
      over: gr => { cageLines(gr, own, 0, C.ink, 2.6); cg.forEach((k, a) => txt(ops[a][1] + ops[a][0], gr.px(k[0]) + 5, gr.py(k[0]) + 5, gr.s * .25, C.ink, { a: 'left', b: 'top', w: 750 })); } });
  }
};
export default f;
