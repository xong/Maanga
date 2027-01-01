/** Sudoku erzeugen und nach nötiger Lösungstechnik einstufen. */
import { Csp, propagate, solve, pop } from './csp';
import type { Rng } from './rng';
const U: number[][] = []; for (let a = 0; a < 9; a++) { const r: number[] = [], c: number[] = [], b: number[] = []; for (let k = 0; k < 9; k++) { r.push(a * 9 + k); c.push(k * 9 + a); b.push((Math.floor(a / 3) * 3 + Math.floor(k / 3)) * 9 + a % 3 * 3 + k % 3); } U.push(r, c, b); }
export const SUDOKU = U;
export function fullSudoku(rng: Rng): number[] { return solve({ dom: new Array(81).fill(511), groups: U, max: 9 }, 1, 1e5, o => rng.shuffle(o)).sols[0]; }
/** Streicht über Zeiger und nackte Paare. */
function pairs(d: number[]): boolean {
  let ch = false;
  for (const a of U) for (const b of U) { if (a === b) continue; const x = a.filter(i => b.includes(i)); if (x.length < 2) continue; for (let v = 0; v < 9; v++) { const m = 1 << v; if (!x.some(i => d[i] & m)) continue; if (a.every(i => x.includes(i) || !(d[i] & m))) for (const i of b) if (!x.includes(i) && d[i] & m) { d[i] &= ~m; ch = true; } } }
  for (const a of U) for (const i of a) if (pop(d[i]) === 2) { const j = a.find(k => k > i && d[k] === d[i]); if (j !== undefined) for (const k of a) if (k !== i && k !== j && d[k] & d[i]) { d[k] &= ~d[i]; ch = true; } }
  return ch;
}
/** 1 = nur Einzelkandidaten, 2 = Paare und Zeiger, 3 = mehr nötig */
export function rate(puz: number[]): number {
  const c: Csp = { dom: puz.map(v => v ? 1 << (v - 1) : 511), groups: U, max: 9 }, d = c.dom.slice(); let r = 1;
  for (;;) { if (!propagate(c, d)) return 9; if (d.every(m => pop(m) === 1)) return r; r = 2; if (!pairs(d)) return 3; }
}
const dig = (sol: number[], rng: Rng, min: number, ok: (p: number[]) => boolean) => { const p = [...sol]; let n = 81; for (const i of rng.shuffle([...Array(41).keys()])) { if (n <= min) break; const j = 80 - i, a = p[i], b = p[j]; p[i] = p[j] = 0; if (ok(p)) n -= i === j ? 1 : 2; else { p[i] = a; p[j] = b; } } return p; };
const unique = (p: number[]) => solve({ dom: p.map(v => v ? 1 << (v - 1) : 511), groups: U, max: 9 }, 2, 3000).sols.length === 1;
export function makeSudoku(rng: Rng, diff: number): { sol: number[]; puz: number[] } {
  let best: { sol: number[]; puz: number[] } | null = null;
  for (let t = 0; t < 40; t++) {
    const sol = fullSudoku(rng), puz = diff === 0 ? dig(sol, rng, 38, p => rate(p) === 1) : diff === 1 ? dig(sol, rng, 28, p => rate(p) === 1) : dig(sol, rng, 23, unique), r = rate(puz);
    if (diff < 2 || r === diff) return { sol, puz }; if (!best || r > rate(best.puz)) best = { sol, puz };
  }
  return best!;
}
