import type { Factory } from '../core/host';
import { C, line, rect, rr, txt } from '../core/draw';
import { Cells, linesOf } from '../core/cells';
import { MOTIFS } from '../data/motifs';
import { rasterize } from '../data/raster';
import { COLORS } from '../data/palette';
import { Rng, hash } from '../core/rng';
const runs = (a: boolean[]) => { const o: number[] = []; let k = 0; for (const x of [...a, false]) if (x) k++; else if (k) { o.push(k); k = 0; } return o.length ? o : [0]; };
/** Zeile lösen: 0 offen, 1 voll, 2 leer. Liefert null bei Widerspruch. */
function lineSolve(cl: number[], s: number[]): number[] | null {
  const n = s.length, K = cl[0] ? cl.length : 0, fit = (k: number, p: number) => { for (let i = p; i < p + cl[k]; i++) if (s[i] === 2) return false; return s[p + cl[k]] !== 1; };
  const memo = new Int8Array((K + 1) * (n + 2)).fill(-1), full = new Uint8Array(n), emp = new Uint8Array(n);
  const go = (k: number, p: number): boolean => { const id = k * (n + 2) + p; if (memo[id] >= 0) return memo[id] === 1; let ok = false;
    if (k === K) { ok = true; for (let i = p; i < n; i++) if (s[i] === 1) { ok = false; break; } if (ok) for (let i = p; i < n; i++) emp[i] = 1; }
    else for (let q = p; q + cl[k] <= n; q++) { if (q > p && s[q - 1] === 1) break; if (fit(k, q) && go(k + 1, Math.min(n + 1, q + cl[k] + 1))) { ok = true; for (let i = p; i < q; i++) emp[i] = 1; for (let i = q; i < q + cl[k]; i++) full[i] = 1; if (q + cl[k] < n) emp[q + cl[k]] = 1; } }
    memo[id] = ok ? 1 : 0; return ok; };
  if (!go(0, 0)) return null; return s.map((_, i) => full[i] && emp[i] ? 0 : full[i] ? 1 : 2);
}
function solvable(px: boolean[], n: number): boolean { const L = linesOf(n, n), cl = L.map(l => runs(l.map(i => px[i]))), s = new Array(n * n).fill(0); for (let ch = true; ch;) { ch = false; for (let k = 0; k < L.length; k++) { const r = lineSolve(cl[k], L[k].map(i => s[i])); if (!r) return false; r.forEach((v, j) => { if (v && !s[L[k][j]]) { s[L[k][j]] = v; ch = true; } }); } } return s.every(Boolean); }
/** Motiv so groß wie möglich rastern und mittig zuschneiden. */
function fitArt(src: string, n: number): string[] {
  for (let m = n + 6; m >= n; m--) { const a = rasterize(src, m); let x0 = m, x1 = 0, y0 = m, y1 = 0; a.forEach((v, i) => { if (v !== '.') { const x = i % m, y = Math.floor(i / m); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }); if (x1 - x0 >= n || y1 - y0 >= n) continue; const ox = Math.max(0, Math.min(m - n, Math.round((x0 + x1 + 1 - n) / 2))), oy = Math.max(0, Math.min(m - n, Math.round((y0 + y1 + 1 - n) / 2))); return Array.from({ length: n * n }, (_, i) => a[(Math.floor(i / n) + oy) * m + i % n + ox]); }
  return rasterize(src, n);
}
const f: Factory = c => {
  const n = [8, 10, 13, 15][c.diff], order = new Rng(hash('bilder' + c.diff)).shuffle([...MOTIFS.keys()]), r = c.rng; let px: boolean[] = [], art: string[] = [], name = '';
  for (let t = 0; ; t++) {
    if (t < 60) { const m = MOTIFS[order[(c.level * 7 - 7 + t) % order.length]]; art = fitArt(m.art, n); name = m.name; const light = new Set([['w', 'c', 's'], ['w', 'c', 'y', 's'], ['w', 'c', 't', 'p', 's'], []][(c.level + t) % 4]); px = art.map((a, i) => { if (a === '.') return false; if (light.has(a)) return false; const x = i % n; return !(x && art[i - 1] !== '.' && art[i - 1] !== a && (c.level + t) % 3 === 0); }); }
    else { name = 'ein Muster'; const h = Math.ceil(n / 2), a = Array.from({ length: n * h }, () => r.chance(.56)); px = Array.from({ length: n * n }, (_, i) => { const x = i % n; return a[Math.floor(i / n) * h + Math.min(x, n - 1 - x)]; }); art = px.map(b => b ? 'b' : '.'); }
    const k = px.filter(Boolean).length; if (linesOf(n, n).filter(l => !l.some(i => px[i])).length <= (t < 50 ? 1 : 3) && k > n * n * .3 && k < n * n * .78 && solvable(px, n)) break;
  }
  const L = linesOf(n, n), cl = L.map(l => runs(l.map(i => px[i]))), M = Math.max(...cl.map(x => x.length)), mg = Math.max(1.6, M * .62);
  const ok = (v: number[], k: number) => runs(L[k].map(i => v[i] === 1)).join() === cl[k].join(), wrong = (v: number[], k: number) => lineSolve(cl[k], L[k].map(i => v[i])) === null;
  let bads: boolean[] = L.map(() => false);
  const game: Cells = new Cells(c, { cols: n, rows: n, states: 3, fixed: px.map(() => false), sol: px.map(Number), straight: true, grid: false, margin: [mg, mg, 0, 0], brush: { icon: 'pen', a: 'Füllen', b: 'Kreuz' }, won: () => `Das Bild zeigt: ${name}.`,
    bad: v => { bads = L.map((_, k) => wrong(v, k)); return new Set(); }, done: v => L.every((_, k) => ok(v, k)),
    under: (gr, v) => { const s = gr.s, z = Math.min(s * .6, 17), F = game.focus; L.forEach((_, k) => { const row = k < n, q = row ? k : k - n, done = ok(v, k), hot = F >= 0 && (row ? Math.floor(F / n) : F % n) === q; if (row) rr(gr.x - mg * s, gr.y + q * s + 1, mg * s - 2, s - 2, 4, hot ? C.sel : q % 2 ? C.faint : C.paper); else rr(gr.x + q * s + 1, gr.y - mg * s, s - 2, mg * s - 2, 4, hot ? C.sel : q % 2 ? C.faint : C.paper);
        const col = bads[k] ? C.red : done ? C.line : C.ink, a = cl[k]; a.forEach((x, j) => { const o = (a.length - 1 - j) * .6 * s + s * .42; txt(x, row ? gr.x - o : gr.cx(q), row ? gr.cy(q * n) : gr.y - o, z, col, { w: 700 }); }); }); },
    cell: (i, v, x, y, s) => { if (game.finished) { const col = COLORS[art[i]]; if (col) rect(x, y, s + .5, s + .5, col.hex); return; } if (v === 1) rr(x + 1, y + 1, s - 2, s - 2, 3, C.dark ? '#cfe0e8' : '#1f3540'); if (v === 2) { const d = s * .17, a = x + s / 2, e = y + s / 2; line(a - d, e - d, a + d, e + d, C.soft, 1.6); line(a - d, e + d, a + d, e - d, C.soft, 1.6); } },
    over: gr => { if (!game.finished) for (let i = 0; i <= n; i++) { const th = i % 5 === 0 || i === n, k = th ? 2 : 1, col = th ? C.soft : C.line; line(gr.x + i * gr.s, gr.y, gr.x + i * gr.s, gr.y + gr.h, col, k, 'butt'); line(gr.x, gr.y + i * gr.s, gr.x + gr.w, gr.y + i * gr.s, col, k, 'butt'); } } });
  return game;
};
export default f;
