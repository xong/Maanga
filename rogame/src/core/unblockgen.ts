/** Ausparken: Stellungen erzeugen und vollständig durchsuchen. Auto 0 ist das rote, waagerecht in Reihe 2. */
import type { Rng } from './rng';
export type Car = { h: boolean; l: number; q: number };
/** Besetzte Felder; null bei Überschneidung */
export function occ(cs: Car[], p: number[]): Int8Array | null { const o = new Int8Array(36).fill(-1); for (let i = 0; i < cs.length; i++) { const k = cs[i]; for (let j = 0; j < k.l; j++) { const x = k.h ? k.q * 6 + p[i] + j : (p[i] + j) * 6 + k.q; if (o[x] >= 0) return null; o[x] = i; } } return o; }
/** Alle erreichbaren Stellungen mit Abstand zum Ziel. Schlüssel: Zahl zur Basis 5. */
export function explore(cs: Car[], start: number[], cap: number): { keys: number[]; dist: Int32Array; idx: Map<number, number> } | null {
  const K = cs.length, P: number[] = [1]; for (let i = 1; i < K; i++) P.push(P[i - 1] * 5); const enc = (p: number[]) => p.reduce((a, x, i) => a + x * P[i], 0), keys = [enc(start)], idx = new Map([[keys[0], 0]]), adj: number[][] = []; const o = new Int8Array(36), p = new Array(K);
  const dec = (k: number) => { for (let i = 0; i < K; i++) { p[i] = k % 5; k = (k - p[i]) / 5; } };
  for (let s = 0; s < keys.length; s++) { dec(keys[s]); o.fill(-1); for (let i = 0; i < K; i++) { const k = cs[i], b = k.h ? k.q * 6 + p[i] : p[i] * 6 + k.q, d = k.h ? 1 : 6; for (let j = 0; j < k.l; j++) o[b + j * d] = i; } const a: number[] = []; adj.push(a);
    for (let i = 0; i < K; i++) { const k = cs[i], b0 = k.h ? k.q * 6 : k.q, d = k.h ? 1 : 6; for (let x = p[i] - 1; x >= 0 && o[b0 + x * d] < 0; x--) a.push(add(keys[s] + (x - p[i]) * P[i])); for (let x = p[i] + 1; x + k.l <= 6 && o[b0 + (x + k.l - 1) * d] < 0; x++) a.push(add(keys[s] + (x - p[i]) * P[i])); }
    if (keys.length > cap) return null; }
  function add(k: number): number { let i = idx.get(k); if (i === undefined) { i = keys.length; keys.push(k); idx.set(k, i); } return i; }
  const dist = new Int32Array(keys.length).fill(-1), q: number[] = []; keys.forEach((k, i) => { if (k % 5 === 4) { dist[i] = 0; q.push(i); } }); for (const i of q) for (const j of adj[i]) if (dist[j] < 0) { dist[j] = dist[i] + 1; q.push(j); }
  return { keys, dist, idx };
}
export const decode = (k: number, n: number) => Array.from({ length: n }, () => { const x = k % 5; k = (k - x) / 5; return x; });
export const encode = (p: number[]) => p.reduceRight((a, x) => a * 5 + x, 0);
export function tryOne(r: Rng, lo: number, hi: number, cnt: number): { cars: Car[]; pos: number[]; d: number } | null {
  const cs: Car[] = [{ h: true, l: 2, q: 2 }], p = [r.int(3)]; for (let k = 0; k < 80 && cs.length < cnt; k++) { const car = { h: r.chance(.42), l: r.chance(.7) ? 2 : 3, q: r.int(6) }; if (car.h && car.q === 2) continue; cs.push(car); p.push(r.int(7 - car.l)); if (!occ(cs, p)) { cs.pop(); p.pop(); } }
  const e = explore(cs, p, 30000); if (!e) return null; let b = -1; e.dist.forEach((d, i) => { if (d >= lo && d <= hi && (b < 0 || d > e.dist[b])) b = i; }); return b < 0 ? null : { cars: cs, pos: decode(e.keys[b], cs.length), d: e.dist[b] };
}
/** Text: je Auto ein Zeichen für Ausrichtung+Länge+Reihe und eine Ziffer für die Lage */
export const pack = (cs: Car[], p: number[], d: number) => cs.map((k, i) => String.fromCharCode(97 + (k.h ? 0 : 12) + (k.l - 2) * 6 + k.q) + p[i]).join('') + '=' + d;
export function unpack(s: string): { cars: Car[]; pos: number[]; d: number } { const [a, d] = s.split('='), cars: Car[] = [], pos: number[] = []; for (let i = 0; i < a.length; i += 2) { const v = a.charCodeAt(i) - 97; cars.push({ h: v < 12, l: 2 + Math.floor(v % 12 / 6), q: v % 6 }); pos.push(+a[i + 1]); } return { cars, pos, d: +d }; }
