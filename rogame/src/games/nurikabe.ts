import type { Factory } from '../core/host';
import { C, circ, nb, rect, rr, txt } from '../core/draw';
import { Cells, comps } from '../core/cells';
import { solve } from '../core/csp';
const f: Factory = c => {
  const r = c.rng, n = [5, 6, 7, 8][c.diff], N = n * n, mx = [4, 5, 6, 6][c.diff], n4 = Array.from({ length: N }, (_, i) => nb(i, n, n)), blocks: number[][] = []; for (let i = 0; i < N; i++) if (i % n < n - 1 && i + n < N) blocks.push([i, i + 1, i + n, i + n + 1]);
  let num: number[] = [], sea: boolean[] = [];
  // Kandidaten: 1 = Wasser, 2 = Land
  const prop = (d: number[]): boolean => {
    for (const b of blocks) { let s = 0, u = -1; for (const i of b) if (d[i] === 1) s++; else u = i; if (s === 4) return false; if (s === 3) { if (!(d[u] & 2)) return false; d[u] = 2; } }
    const id = new Int16Array(N).fill(-1), L = comps(N, i => n4[i], i => d[i] === 2), nu = L.map(q => { let x = 0; for (const i of q) if (num[i]) { if (x) x = -1; else x = num[i]; } return x; });
    for (let k = 0; k < L.length; k++) { if (nu[k] < 0 || (nu[k] && L[k].length > nu[k])) return false; for (const i of L[k]) id[i] = k; if (nu[k] && L[k].length === nu[k]) for (const i of L[k]) for (const j of n4[i]) if (d[j] === 3) d[j] = 1; }
    const reach = new Uint8Array(N);
    for (let k = 0; k < L.length; k++) { if (!nu[k]) continue; const left = nu[k] - L[k].length, dist = new Int16Array(N).fill(-1), q = [...L[k]]; for (const i of q) { dist[i] = 0; reach[i] = 1; } let tot = 0;
      for (let h = 0; h < q.length; h++) { const i = q[h]; tot++; if (dist[i] >= left) continue; for (const j of n4[i]) { if (dist[j] >= 0 || d[j] === 1) continue; if (id[j] >= 0 && nu[id[j]] && id[j] !== k) continue; if (n4[j].some(z => id[z] >= 0 && id[z] !== k && nu[id[z]])) continue; dist[j] = dist[i] + 1; reach[j] = 1; q.push(j); } } if (tot < nu[k]) return false; }
    for (let i = 0; i < N; i++) if (!reach[i]) { if (d[i] === 2) return false; d[i] = 1; }
    const S = comps(N, i => n4[i], i => (d[i] & 1) === 1); let w = 0; for (const q of S) if (q.some(i => d[i] === 1)) w++; if (w > 1) return false; if (w === 1 && S.length > 1) for (const q of S) if (!q.some(i => d[i] === 1)) for (const i of q) d[i] = 2;
    return true;
  };
  for (let t = 0; ; t++) {
    sea = new Array(N).fill(true); let ok = true;
    for (let g = 0; g < 200; g++) { const b = blocks.filter(q => q.every(i => sea[i])); if (!b.length) break; const i = r.pick(r.pick(b)); sea[i] = false; const lk = comps(N, x => n4[x], x => !sea[x]).find(q => q.includes(i))!; if (lk.length > mx || comps(N, x => n4[x], x => sea[x]).length > 1) { sea[i] = true; if (g > 150) { ok = false; break; } } }
    if (!ok || blocks.some(q => q.every(i => sea[i]))) continue; const isl = comps(N, x => n4[x], x => !sea[x]); if (isl.filter(q => q.length === 1).length > 2 + c.diff) continue;
    for (let k = 0; k < 4; k++) { num = new Array(N).fill(0); for (const q of isl) num[r.pick(q)] = q.length; const s = solve({ dom: num.map(x => x ? 2 : 3), groups: [], max: 2, prop }, 2, 40); if (s.sols.length === 1 && !s.capped && (t > 400 || s.nodes >= [0, 0, 1, 2][c.diff])) { ok = false; break; } } if (!ok) break;
  }
  const near = (i: number) => n4[i], sol = sea.map(s => s ? 1 : 0), bad = (v: number[]) => { const b = new Set<number>(); for (const q of blocks) if (q.every(i => v[i] === 1)) q.forEach(i => b.add(i)); for (const q of comps(N, near, i => v[i] !== 1)) { const s = q.filter(i => num[i]); if (s.length === 1 && q.length < num[s[0]]) b.add(s[0]); if (!s.length && q.length > 0 && q.every(i => n4[i].every(j => v[j] === 1 || q.includes(j)))) q.forEach(i => v[i] === 2 && b.add(i)); } return b; };
  const done = (v: number[]) => { if (blocks.some(q => q.every(i => v[i] === 1)) || comps(N, near, i => v[i] === 1).length !== 1) return false; return comps(N, near, i => v[i] !== 1).every(q => { const s = q.filter(i => num[i]); return s.length === 1 && num[s[0]] === q.length; }); };
  return new Cells(c, { cols: n, rows: n, states: 3, fixed: num.map(Boolean), sol, bad, done, cell: (i, v, x, y, s, b) => {
    const a = x + s / 2, e = y + s / 2; if (v === 1) { rect(x, y, s, s, b ? '#a04a6a' : '#2f78d0'); rr(x + s * .22, y + s * .44, s * .24, s * .06, 3, 'rgba(255,255,255,.35)'); rr(x + s * .54, y + s * .56, s * .24, s * .06, 3, 'rgba(255,255,255,.35)'); } else if (v === 2) { rect(x, y, s, s, C.dark ? '#4b4427' : '#fbf0cd'); circ(a, e, s * .08, C.soft); } if (num[i]) { rect(x, y, s, s, C.dark ? '#4b4427' : '#fbf0cd'); txt(num[i], a, e, s * .56, b ? C.red : C.ink, { w: 750 }); } } });
};
export default f;
