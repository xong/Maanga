/** Kleiner Löser für Zahlenrätsel: Kandidaten als Bitmasken, Ausschluss und Rückverfolgung. Bit 0 = Ziffer 1. */
export interface Csp { dom: number[]; groups: number[][]; max: number; /** zusätzliche Regeln; streicht Kandidaten, false = Widerspruch */ prop?: (d: number[]) => boolean }
export const pop = (m: number) => { m -= (m >> 1) & 0x55555555; m = (m & 0x33333333) + ((m >> 2) & 0x33333333); return (((m + (m >> 4)) & 0x0f0f0f0f) * 0x01010101) >> 24; };
export const low = (m: number) => 31 - Math.clz32(m & -m);
export function propagate(c: Csp, d: number[], hidden = true): boolean {
  const all = (1 << c.max) - 1;
  for (;;) {
    let ch = false;
    for (const g of c.groups) {
      let once = 0, twice = 0, fixed = 0;
      for (const i of g) { const m = d[i]; if (!m) return false; if (!(m & (m - 1))) { if (fixed & m) return false; fixed |= m; } }
      for (const i of g) { let m = d[i]; if (m & (m - 1)) { if (m & fixed) { m &= ~fixed; if (!m) return false; d[i] = m; ch = true; } } twice |= once & m; once |= m; }
      if (g.length === c.max) { if (once !== all) return false; if (hidden) { const one = once & ~twice & ~fixed; if (one) for (const i of g) { const m = d[i] & one; if (m && d[i] !== m) { if (m & (m - 1)) return false; d[i] = m; ch = true; } } } }
    }
    if (ch) continue;
    if (c.prop) { let a = 0; for (let i = 0; i < d.length; i++) a += pop(d[i]); if (!c.prop(d)) return false; let b = 0; for (let i = 0; i < d.length; i++) { if (!d[i]) return false; b += pop(d[i]); } if (a !== b) continue; }
    return true;
  }
}
/** Sucht bis zu limit Lösungen. nodes zeigt, wie viel geraten werden musste. */
export function solve(c: Csp, limit = 2, maxNodes = 4000, pick?: (opts: number[]) => number[]): { sols: number[][]; nodes: number; capped: boolean } {
  const sols: number[][] = []; let nodes = 0;
  const rec = (d: number[]) => {
    if (sols.length >= limit || nodes > maxNodes) return; if (!propagate(c, d)) return;
    let b = -1, bn = 99; for (let i = 0; i < d.length; i++) { const n = pop(d[i]); if (n > 1 && n < bn) { bn = n; b = i; if (n === 2) break; } }
    if (b < 0) { sols.push(d.map(m => low(m) + 1)); return; }
    nodes++; let o: number[] = []; for (let m = d[b]; m; m &= m - 1) o.push(low(m)); if (pick) o = pick(o);
    for (const v of o) { const e = d.slice(); e[b] = 1 << v; rec(e); if (sols.length >= limit || nodes > maxNodes) return; }
  };
  rec(c.dom.slice()); return { sols, nodes, capped: nodes > maxNodes };
}
/** Käfig: alle Belegungen durchgehen und nur gestützte Kandidaten behalten. end prüft die volle Belegung, mid darf früh abbrechen. */
export function cage(d: number[], cells: number[], end: (v: number[]) => boolean, mid?: (v: number[], k: number) => boolean, distinct?: (i: number, j: number) => boolean): boolean {
  const n = cells.length, sup = new Array(n).fill(0), v: number[] = []; let any = false;
  const rec = (k: number): boolean => {
    if (k === n) return end(v); let ok = false;
    for (let m = d[cells[k]]; m; m &= m - 1) { const x = low(m) + 1; if (distinct) { let bad = false; for (let j = 0; j < k; j++) if (v[j] === x && distinct(cells[j], cells[k])) { bad = true; break; } if (bad) continue; } v[k] = x; if (mid && !mid(v, k + 1)) continue; if (rec(k + 1)) { sup[k] |= 1 << (x - 1); ok = true; } }
    v.length = k; return ok;
  };
  any = rec(0); if (!any) return false; for (let k = 0; k < n; k++) d[cells[k]] = sup[k] & d[cells[k]]; return true;
}
export const latin = (n: number): number[][] => { const g: number[][] = []; for (let a = 0; a < n; a++) { const r: number[] = [], c: number[] = []; for (let b = 0; b < n; b++) { r.push(a * n + b); c.push(b * n + a); } g.push(r, c); } return g; };
/** Zufälliges lateinisches Quadrat. */
export function latinSquare(n: number, rng: { shuffle<T>(a: T[]): T[] }): number[] {
  const c: Csp = { dom: new Array(n * n).fill((1 << n) - 1), groups: latin(n), max: n };
  for (const v of rng.shuffle([...Array(n).keys()]).entries()) c.dom[v[0]] = 1 << v[1];
  return solve(c, 1, 1e5, o => rng.shuffle(o)).sols[0];
}
/** Zerlegt ein Feld in zusammenhängende Käfige mit Größen aus sizes. ok prüft, ob eine Zelle dazu darf. */
export function cages(w: number, h: number, rng: { shuffle<T>(a: T[]): T[]; pick<T>(a: readonly T[]): T }, sizes: number[], ok: (cage: number[], i: number) => boolean = () => true): number[][] {
  const own = new Array(w * h).fill(-1), out: number[][] = [], near = (i: number) => { const x = i % w, o: number[] = []; if (x) o.push(i - 1); if (x < w - 1) o.push(i + 1); if (i >= w) o.push(i - w); if (i < w * (h - 1)) o.push(i + w); return o; };
  for (const s of rng.shuffle([...own.keys()])) {
    if (own[s] >= 0) continue; const k = out.length, g = [s]; own[s] = k; const t = rng.pick(sizes);
    while (g.length < t) { const f = rng.shuffle([...new Set(g.flatMap(near))].filter(i => own[i] < 0 && ok(g, i))); if (!f.length) break; own[f[0]] = k; g.push(f[0]); }
    out.push(g.sort((a, b) => a - b));
  }
  return out;
}
/** Kombinationen verschiedener Ziffern 1 bis 9 als Maske, nach Länge und Summe. */
const COMB: number[][][] = Array.from({ length: 10 }, () => Array.from({ length: 46 }, () => [])); for (let m = 1; m < 512; m++) { let t = 0; for (let v = 0; v < 9; v++) if (m >> v & 1) t += v + 1; COMB[pop(m)][t].push(m); }
/** Schnelle Summenregel für Gruppen mit lauter verschiedenen Ziffern. */
export function sumRule(d: number[], cells: number[], sum: number): boolean {
  let fixed = 0, all = 0, can = 0; for (const i of cells) { all |= d[i]; if (!(d[i] & (d[i] - 1))) fixed |= d[i]; }
  for (const m of COMB[cells.length][sum]) { if ((m & fixed) !== fixed || (m & all) !== m) continue; let ok = true; for (const i of cells) if (!(d[i] & m)) { ok = false; break; } if (ok) can |= m; }
  for (const i of cells) if (!(d[i] &= can)) return false; return true;
}
