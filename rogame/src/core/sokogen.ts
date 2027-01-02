/** Kistenlager: Räume aus Bausteinen, Aufgaben durch Rückwärtssuche vom Ziel aus. */
import type { Rng } from './rng';
const T3 = ['.........', '#........', '##.......', '###......', '#..#..#..', '#.......#', '.#.......', '##.#.....', '....#....', '#.#......', '.......##'];
export interface Soko { W: number; H: number; wall: boolean[]; goal: number[]; box: number[]; me: number; score: number }
export type Tab = Map<string, { from: number; dir: number }>;
export function reach(w: boolean[], W: number, b: number[], p: number): { s: Uint8Array; m: number } { const s = new Uint8Array(w.length), q = [p]; s[p] = 1; let m = p; for (const i of q) { if (i < m) m = i; for (const d of [1, -1, W, -W]) { const j = i + d; if (!s[j] && !w[j] && !b.includes(j)) { s[j] = 1; q.push(j); } } } return { s, m }; }
export const sokoKey = (b: number[], m: number) => [...b].sort((x, y) => x - y).join() + ':' + m;
/** Zieht Kisten rückwärts vom Ziel weg. Die Tabelle kennt danach zu jeder Stellung den nächsten Schub. */
export function pullBack(w: boolean[], W: number, go: number[], cap: number): { tab: Tab; far: { s: number; b: number[]; p: number } } {
  const tab: Tab = new Map(), q: { b: number[]; p: number; d: number; lb: number; ld: number; ch: number }[] = []; let far = { s: -1, b: go, p: 0 };
  w.forEach((x, p) => { if (x || go.includes(p)) return; const m = reach(w, W, go, p).m, k = sokoKey(go, m); if (!tab.has(k)) { tab.set(k, { from: -1, dir: 0 }); q.push({ b: go, p: m, d: 0, lb: -1, ld: 0, ch: 0 }); } });
  for (let h = 0; h < q.length && tab.size < cap; h++) { const s = q[h], z = reach(w, W, s.b, s.p).s; for (let i = 0; i < go.length; i++) for (const d of [1, -1, W, -W]) { const a = s.b[i] + d, e = a + d; if (!z[a] || w[e] || s.b.includes(e)) continue; const nb = s.b.map((x, j) => j === i ? a : x), m = reach(w, W, nb, e).m, k = sokoKey(nb, m); if (tab.has(k)) continue; tab.set(k, { from: a, dir: -d }); const ch = s.ch + (s.lb !== i || s.ld !== d ? 1 : 0); q.push({ b: nb, p: m, d: s.d + 1, lb: i, ld: d, ch }); const sc = ch * 2 + s.d * .5 - nb.filter(x => go.includes(x)).length * 4; if (sc > far.s) far = { s: sc, b: nb, p: m }; } }
  return { tab, far };
}
export function makeSokoban(r: Rng, diff: number, tries: number, cap: number): Soko | null {
  const [BW, BH, B] = [[2, 2, 2], [2, 2, 3], [2, 3, 3], [3, 3, 4]][diff], W = BW * 3 + 2, H = BH * 3 + 2, N = W * H, D = [1, -1, W, -W]; let best: Soko | null = null;
  for (let t = 0; t < tries; t++) {
    const w: boolean[] = new Array(N).fill(true); for (let by = 0; by < BH; by++) for (let bx = 0; bx < BW; bx++) { let q = [...r.pick(T3)]; for (let k = r.int(4); k > 0; k--) q = q.map((_, i) => q[(2 - i % 3) * 3 + Math.floor(i / 3)]); q.forEach((x, i) => { w[(by * 3 + 1 + Math.floor(i / 3)) * W + bx * 3 + 1 + i % 3] = x === '#'; }); }
    for (let k = 0; k < 4; k++) for (let i = 0; i < N; i++) if (!w[i] && D.filter(d => w[i + d]).length >= 3) w[i] = true; const fl = [...Array(N).keys()].filter(i => !w[i]); if (fl.length < N * .34 || reach(w, W, [], fl[0]).s.reduce((a, x) => a + x, 0) !== fl.length) continue;
    const gs = r.shuffle([...fl]).filter(i => D.some(d => !w[i + d] && !w[i + 2 * d])); let go: number[]; if (r.chance(.6)) { const a = gs[0], md = (x: number) => Math.abs(x % W - a % W) + Math.abs(Math.floor(x / W) - Math.floor(a / W)); go = [a, ...gs.slice(1).sort((x, y) => md(x) - md(y)).slice(0, B - 1)]; } else go = gs.slice(0, B); if (go.length < B) continue;
    const { far } = pullBack(w, W, go, cap); if (far.s > (best?.score ?? 0)) best = { W, H, wall: w, goal: go, box: far.b, me: far.p, score: far.s };
  }
  return best;
}
export const packSoko = (s: Soko) => `${s.W}:` + s.wall.map((w, i) => { const g = s.goal.includes(i), b = s.box.includes(i); return w ? '#' : b ? g ? '*' : '$' : i === s.me ? g ? '+' : '@' : g ? '.' : ' '; }).join('');
export function unpackSoko(t: string): Soko { const [a, m] = t.split(':'), W = +a, f = (x: string) => [...m].map((q, i) => x.includes(q) ? i : -1).filter(i => i >= 0); return { W, H: m.length / W, wall: [...m].map(q => q === '#'), goal: f('.*+'), box: f('$*'), me: f('@+')[0], score: 0 }; }
