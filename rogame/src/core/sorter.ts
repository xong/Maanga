/** Gemeinsame Logik für Schrauben und Busse: Farben in Dreierkisten sortieren, Überzähliges belegt Zwischenplätze. */
import type { Rng } from './rng';
export interface Sort { next: number; act: { c: number; n: number }[]; buf: number[] }
export class Sorter {
  constructor(public queue: number[], public open: number, public bufMax: number) {}
  fresh(): Sort { const s: Sort = { next: 0, act: [], buf: [] }; for (let i = 0; i < this.open; i++) this.pull(s, i); return s; }
  private pull(s: Sort, i: number): void { s.act[i] = s.next < this.queue.length ? { c: this.queue[s.next++], n: 0 } : { c: -1, n: 0 }; }
  clone(s: Sort): Sort { return { next: s.next, act: s.act.map(a => ({ ...a })), buf: [...s.buf] }; }
  fits(s: Sort, c: number): boolean { return s.act.some(a => a.c === c); }
  /** false = kein Platz */
  put(s: Sort, c: number, ev?: (k: 'box' | 'buf' | 'full', i: number) => void): boolean {
    const i = s.act.findIndex(a => a.c === c); if (i < 0) { if (s.buf.length >= this.bufMax) return false; s.buf.push(c); ev?.('buf', s.buf.length - 1); return true; }
    s.act[i].n++; ev?.('box', i); for (let g = 0; g < 40; g++) { const k = s.act.findIndex(a => a.c >= 0 && a.n >= 3); if (k >= 0) { ev?.('full', k); this.pull(s, k); } const b = s.buf.findIndex(x => s.act.some(a => a.c === x && a.n < 3)); if (b >= 0) { const a = s.act.find(x => x.c === s.buf[b])!; s.buf.splice(b, 1); a.n++; } else if (k < 0) break; } return true;
  }
}
/** Farben entlang einer gültigen Reihenfolge so vergeben, dass sie mit höchstens tight Zwischenplätzen aufgeht. */
export function assign(n: number, colors: number, open: number, tight: number, stress: number, r: Rng): { queue: number[]; col: number[] } {
  const B = n / 3, queue: number[] = []; for (let i = 0; i < B; i++) { let q = r.int(colors); for (let t = 0; t < 8 && queue.slice(-open - 1).includes(q); t++) q = r.int(colors); queue.push(q); }
  const need = queue.map(() => 3), act = Array.from({ length: Math.min(open, B) }, (_, i) => i), held = queue.map(() => 0); let nx = act.length, buf = 0; const col: number[] = [];
  const roll = () => { for (let ch = true; ch;) { ch = false; for (let i = 0; i < act.length; i++) if (act[i] < B && need[act[i]] === 0) { if (nx < B) { act[i] = nx++; buf -= held[act[i]]; held[act[i]] = 0; } else act[i] = B; ch = true; if (act[i] === B) { act.splice(i, 1); } break; } } };
  for (let k = 0; k < n; k++) { const ac = new Set(act.map(a => queue[a])); let b = -1; if (buf < tight && r.chance(stress)) { const o: number[] = []; for (let j = nx; j < Math.min(B, nx + 4); j++) if (need[j] > 0 && !ac.has(queue[j]) && !o.some(z => queue[z] === queue[j]) && !queue.slice(nx, j).includes(queue[j])) o.push(j); if (o.length) { b = r.pick(o); held[b]++; buf++; } } if (b < 0) { const same = act.filter(a => need[a] > 0); b = r.pick(same); const first = act.find(a => queue[a] === queue[b] && need[a] > 0)!; b = first; } need[b]--; col.push(queue[b]); roll(); }
  return { queue, col };
}
/** Ausprobieren: erst die bekannte Lösung, dann viele zufällige Partien. Liefert den ersten Zug einer gewinnenden. */
export function search<S>(s0: S, o: { clone: (s: S) => S; moves: (s: S) => number[]; play: (s: S, m: number) => boolean; won: (s: S) => boolean; good: (s: S, m: number) => number; order?: number[] }, r: Rng, tries = 500): number {
  if (o.order) { const s = o.clone(s0); let first = -1, ok = true; for (const m of o.order) { if (!o.moves(s).includes(m)) { if (first < 0) continue; continue; } if (first < 0) first = m; if (!o.play(s, m)) { ok = false; break; } } if (ok && o.won(s)) return first; }
  const t0 = performance.now(); for (let t = 0; t < tries && performance.now() - t0 < 900; t++) { const s = o.clone(s0); let first = -1; for (;;) { if (o.won(s)) return first; const mv = o.moves(s); if (!mv.length) break; let b = -1, bs = -1e9; for (const m of mv) { const v = o.good(s, m) + r.next() * (t ? 3 : .1); if (v > bs) { bs = v; b = m; } } if (first < 0) first = b; if (!o.play(s, b)) break; } } return -1;
}
