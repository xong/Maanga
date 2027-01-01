import type { Factory } from '../core/host';
import { C, txt } from '../core/draw';
import { Digits, dupes, peersOf } from '../core/digits';
import { latin, latinSquare, solve } from '../core/csp';
const seen = (a: number[]) => { let m = 0, k = 0; for (const x of a) if (x > m) { m = x; k++; } return k; };
const f: Factory = c => {
  const r = c.rng, n = [4, 5, 6, 6][c.diff], G = latin(n), sol = latinSquare(n, r), N = n * n;
  const lines: number[][] = []; for (let a = 0; a < n; a++) lines.push(G[a * 2], G[a * 2 + 1]);
  const clue = lines.flatMap(l => { const v = l.map(i => sol[i]); return [seen(v), seen([...v].reverse())]; });
  const perms: number[][] = []; const rec = (p: number[], u: number) => { if (p.length === n) { perms.push([...p, seen(p), seen([...p].reverse())]); return; } for (let x = 1; x <= n; x++) if (!(u >> x & 1)) { p.push(x); rec(p, u | 1 << x); p.pop(); } }; rec([], 0);
  const by = new Map<string, number[][]>(), set = (a: number, b: number) => { const k = a + ',' + b; if (!by.has(k)) by.set(k, perms.filter(p => (!a || p[n] === a) && (!b || p[n + 1] === b))); return by.get(k)!; };
  const given = new Array(N).fill(false), test = (cl: number[]) => solve({ dom: sol.map((v, i) => given[i] ? 1 << (v - 1) : (1 << n) - 1), groups: G, max: n, prop: d => lines.every((l, k) => { const a = cl[k * 2], b = cl[k * 2 + 1]; if (!a && !b) return true; const sup = new Array(n).fill(0); for (const p of set(a, b)) { let ok = true; for (let j = 0; j < n; j++) if (!(d[l[j]] >> (p[j] - 1) & 1)) { ok = false; break; } if (ok) for (let j = 0; j < n; j++) sup[j] |= 1 << (p[j] - 1); } for (let j = 0; j < n; j++) { d[l[j]] &= sup[j]; if (!d[l[j]]) return false; } return true; }) }, 2, 60);
  for (let t = 0; t < 20; t++) { const s = test(clue), o = s.sols.find(x => x.some((v, i) => v !== sol[i])); if (!o) break; given[r.pick(sol.map((v, i) => v !== o[i] ? i : -1).filter(i => i >= 0))] = true; }
  let left = [n * 4, n * 3, n * 2 + 2, n + 3][c.diff], cnt = clue.length; for (const i of r.shuffle([...clue.keys()])) { if (cnt <= left) break; const o = clue[i]; clue[i] = 0; const s = test(clue); if (s.sols.length !== 1 || s.capped || s.nodes > [0, 0, 1, 20][c.diff]) clue[i] = o; else cnt--; }
  const wrong = (v: number[], k: number, e: number) => { const l = lines[k].map(i => v[i]); return clue[k * 2 + e] > 0 && l.every(Boolean) && seen(e ? l.reverse() : l) !== clue[k * 2 + e]; };
  return new Digits(c, { cols: n, rows: n, max: n, sol, given, peers: peersOf(N, G), margin: [1, 1, 1, 1], bad: v => { const b = dupes(v, G); lines.forEach((l, k) => { if (wrong(v, k, 0) || wrong(v, k, 1)) l.forEach(i => b.add(i)); }); return b; },
    under: (gr, v) => lines.forEach((l, k) => [0, 1].forEach(e => { const q = clue[k * 2 + e]; if (!q) return; const i = l[e ? n - 1 : 0], row = k % 2 === 0, s = gr.s, d = (e ? 1 : -1) * s * .88; txt(q, gr.cx(i) + (row ? d : 0), gr.cy(i) + (row ? 0 : d), s * .46, wrong(v, k, e) ? C.red : C.orange, { w: 800 }); })) });
};
export default f;
