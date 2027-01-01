import type { Factory } from '../core/host';
import { C, poly } from '../core/draw';
import { Digits, dupes, peersOf } from '../core/digits';
import { latin, latinSquare, low, solve } from '../core/csp';
const f: Factory = c => {
  const r = c.rng, n = [4, 5, 6, 7][c.diff], G = latin(n), sol = latinSquare(n, r), N = n * n; let lt: [number, number][] = []; // [kleiner, größer]
  for (let i = 0; i < N; i++) for (const j of [i % n < n - 1 ? i + 1 : -1, i + n < N ? i + n : -1]) if (j >= 0) lt.push(sol[i] < sol[j] ? [i, j] : [j, i]);
  lt = r.shuffle(lt).slice(0, Math.floor(lt.length * .62)); const given = new Array(N).fill(false); r.shuffle([...given.keys()]).slice(0, n + 2).forEach(i => { given[i] = true; });
  const hi = (m: number) => 31 - Math.clz32(m), test = (l: [number, number][], gv: boolean[]) => solve({ dom: sol.map((v, i) => gv[i] ? 1 << (v - 1) : (1 << n) - 1), groups: G, max: n, prop: d => l.every(([a, b]) => { d[a] &= (1 << hi(d[b])) - 1; if (!d[a]) return false; d[b] &= ~((1 << (low(d[a]) + 1)) - 1); return !!d[b]; }) }, 2, 300);
  for (let t = 0; t < 30; t++) { const s = test(lt, given); const o = s.sols.find(x => x.some((v, i) => v !== sol[i])); if (!o && !s.capped) break; given[r.pick(sol.map((v, i) => (o ? v !== o[i] : !given[i]) ? i : -1).filter(i => i >= 0))] = true; }
  const one = (l: [number, number][], gv: boolean[]) => { const s = test(l, gv); return s.sols.length === 1 && !s.capped && s.nodes <= [0, 0, 3, 30][c.diff]; };
  for (const i of r.shuffle([...given.keys()])) if (given[i]) { given[i] = false; if (!one(lt, given)) given[i] = true; }
  for (const e of r.shuffle([...lt]).slice(0, Math.floor(lt.length * [.2, .5, .8, 1][c.diff]))) { const k = lt.filter(x => x !== e); if (one(k, given)) lt = k; }
  return new Digits(c, { cols: n, rows: n, max: n, sol, given, peers: peersOf(N, G), bad: v => { const b = dupes(v, G); for (const [x, y] of lt) if (v[x] && v[y] && v[x] >= v[y]) { b.add(x); b.add(y); } return b; },
    over: gr => { for (const [a, b] of lt) { const x = (gr.cx(a) + gr.cx(b)) / 2, y = (gr.cy(a) + gr.cy(b)) / 2, dx = Math.sign(gr.cx(a) - gr.cx(b)), dy = Math.sign(gr.cy(a) - gr.cy(b)), q = gr.s * .11, p = [x - dx * q + dy * q * 1.4, y - dy * q + dx * q * 1.4, x + dx * q, y + dy * q, x - dx * q - dy * q * 1.4, y - dy * q - dx * q * 1.4]; poly(p, C.paper, C.paper, 7); poly(p, null, C.orange, 3, false); } } });
};
export default f;
