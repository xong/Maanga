import type { Factory } from '../core/host';
import { C, txt } from '../core/draw';
import { Digits, cageLines, dupes, peersOf } from '../core/digits';
import { SUDOKU, fullSudoku } from '../core/sudoku';
import { cages, solve, sumRule } from '../core/csp';
const f: Factory = c => {
  const r = c.rng, sol = fullSudoku(r), sizes = [[2, 2, 3], [2, 2, 3, 3, 4], [2, 3, 3, 4, 4], [3, 3, 4, 4, 5]][c.diff];
  const cg = cages(9, 9, r, sizes, (k, i) => k.every(j => sol[j] !== sol[i])), given = new Array(81).fill(false); const own: number[] = []; cg.forEach((k, a) => k.forEach(i => { own[i] = a; }));
  const sums = cg.map(k => k.reduce((a, i) => a + sol[i], 0)), groups = [...SUDOKU, ...cg.filter(k => k.length > 1)];
  const prop = (d: number[]) => cg.every((k, a) => sumRule(d, k, sums[a]));
  for (const i of r.shuffle([...Array(81).keys()]).slice(0, [26, 10, 0, 0][c.diff])) given[i] = true;
  for (let t = 0; t < 60; t++) { const s = solve({ dom: given.map((g, i) => g ? 1 << (sol[i] - 1) : 511), groups, max: 9, prop }, 2, 600); const other = s.sols.find(x => x.some((v, i) => v !== sol[i])); if (!other && !s.capped) break; const diff = other ? sol.map((v, i) => v !== other[i] ? i : -1).filter(i => i >= 0) : given.map((g, i) => g ? -1 : i).filter(i => i >= 0); given[r.pick(diff)] = true; }
  return new Digits(c, { cols: 9, rows: 9, max: 9, sol, given, peers: peersOf(81, groups), box: [3, 3], low: true, bad: v => { const b = dupes(v, groups); cg.forEach((k, a) => { const t = k.reduce((x, i) => x + v[i], 0), full = k.every(i => v[i]); if (full ? t !== sums[a] : t >= sums[a]) k.forEach(i => v[i] && b.add(i)); }); return b; },
    over: gr => { cageLines(gr, own, 2.5, C.soft, 1.2, [3, 2.5]); cg.forEach((k, a) => txt(sums[a], gr.px(k[0]) + 4, gr.py(k[0]) + 3.5, gr.s * .27, C.ink, { a: 'left', b: 'top', w: 700 })); } });
};
export default f;
