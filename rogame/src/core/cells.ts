/** Gemeinsame Oberfläche für Rätsel, bei denen Felder zwischen Zuständen wechseln. 0 = leer. */
import { C, Grid, line, rect, rr } from './draw';
import type { Game, Host, Tool } from './host';
import { sfx } from './audio';
export interface CellDef {
  cols: number; rows: number; states: number; fixed: boolean[]; start?: number[];
  /** Zielzustand je Feld; 0 = bleibt leer oder markiert */ sol: number[];
  bad: (v: number[]) => Set<number>; done: (v: number[]) => boolean;
  cell: (i: number, v: number, x: number, y: number, s: number, bad: boolean) => void;
  margin?: [number, number, number, number]; under?: (gr: Grid, v: number[], bad: Set<number>) => void; over?: (gr: Grid, v: number[], bad: Set<number>) => void;
  /** Ziehen malt nur diesen Zustand (sonst den gerade gesetzten) */ dragOnly?: number; lines?: boolean; grid?: boolean;
  brush?: { icon: 'pen' | 'close'; a: string; b: string }; won?: () => string; straight?: boolean; max?: number; /** Folgezustand je Zustand, sonst reihum */ cycle?: number[];
}
export class Cells implements Game {
  v: number[]; gr: Grid; bad = new Set<number>(); private from = -1; private put = 0; private orig = 0; private last = -1; private axis = 0; brush = 1; focus = -1; finished = false;
  constructor(private c: Host, private d: CellDef) { this.v = d.start ? [...d.start] : d.fixed.map(() => 0); this.gr = new Grid(d.cols, d.rows); }
  state() { return this.v; } load(s: number[]) { this.v = s; this.bad = this.d.bad(s); this.finished = false; }
  layout(): void { const m = this.d.margin ?? [0, 0, 0, 0], { w, h } = this.c, b = new Grid(this.d.cols + m[0] + m[2], this.d.rows + m[1] + m[3]); b.fit(8, 4, w - 16, h - 12, this.d.max ?? 64); const s = Math.min((w - 16) / (this.d.cols + m[0] + m[2]), (h - 12) / (this.d.rows + m[1] + m[3]), this.d.max ?? 64); this.gr.s = Math.floor(s); this.gr.x = Math.round((w - this.gr.s * (this.d.cols + m[0] + m[2])) / 2 + m[0] * this.gr.s); this.gr.y = Math.round((h - this.gr.s * (this.d.rows + m[1] + m[3])) / 2 + m[1] * this.gr.s); }
  draw(): void {
    const { d, gr, v } = this, s = gr.s; rect(gr.x, gr.y, gr.w, gr.h, C.paper); d.under?.(gr, v, this.bad);
    for (let i = 0; i < v.length; i++) d.cell(i, v[i], gr.px(i), gr.py(i), s, this.bad.has(i));
    if (d.grid !== false) { for (let i = 1; i < d.cols; i++) line(gr.x + i * s, gr.y, gr.x + i * s, gr.y + gr.h, C.line, 1, 'butt'); for (let i = 1; i < d.rows; i++) line(gr.x, gr.y + i * s, gr.x + gr.w, gr.y + i * s, C.line, 1, 'butt'); rr(gr.x, gr.y, gr.w, gr.h, 2, null, C.ink, 2); }
    d.over?.(gr, v, this.bad);
  }
  down(x: number, y: number): void {
    const i = this.gr.at(x, y); if (i < 0 || this.d.fixed[i]) { if (i >= 0) sfx.no(); return; }
    this.from = this.last = i; this.axis = 0; this.orig = this.v[i]; this.put = this.d.brush ? this.v[i] ? 0 : this.brush : this.d.cycle ? this.d.cycle[this.v[i]] : (this.v[i] + 1) % this.d.states; this.c.commit(); this.set(i, this.put); this.focus = i;
  }
  move(x: number, y: number): void {
    if (this.from < 0) return; let i = this.gr.at(x, y); if (i < 0 || i === this.last) return; const w = this.d.cols;
    if (this.d.straight) { const dx = Math.abs(i % w - this.from % w), dy = Math.abs(Math.floor(i / w) - Math.floor(this.from / w)); if (!this.axis) this.axis = dx >= dy ? 1 : 2; i = this.axis === 1 ? Math.floor(this.from / w) * w + i % w : Math.floor(i / w) * w + this.from % w; }
    const a = this.last; this.last = this.focus = i; if (this.d.dragOnly !== undefined && this.put !== this.d.dragOnly && this.put !== 0) return;
    // Übersprungene Felder bei schnellem Ziehen mitnehmen
    const ax = a % w, ay = Math.floor(a / w), bx = i % w, by = Math.floor(i / w), n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
    for (let k = 1; k <= n; k++) { const j = Math.round(ay + (by - ay) * k / n) * w + Math.round(ax + (bx - ax) * k / n); if (!this.d.fixed[j] && this.v[j] === this.orig && this.v[j] !== this.put) this.set(j, this.put); }
  }
  up(): void { this.from = -1; this.focus = -1; this.check(); }
  private set(i: number, q: number): void { this.v[i] = q; this.bad = this.d.bad(this.v); q === 1 && this.bad.has(i) ? sfx.no() : q ? sfx.put() : sfx.tap(); this.c.changed(); }
  private check(): void { if (!this.c.ended && this.d.done(this.v)) { this.finished = true; this.c.win(this.d.won?.()); } }
  hint(): boolean {
    const { sol, fixed } = this.d; let i = this.v.findIndex((q, k) => !fixed[k] && q > 0 && (sol[k] ? q !== sol[k] : q === 1)); if (i < 0) { const m = this.v.map((q, k) => !fixed[k] && sol[k] && q !== sol[k] ? k : -1).filter(k => k >= 0); if (!m.length) return false; i = m[Math.floor(Math.random() * m.length)]; }
    this.c.commit(); this.set(i, sol[i] || (this.d.states > 2 ? 2 : 0)); this.focus = i; this.c.after(900, () => { this.focus = -1; }); this.check(); return true;
  }
  tools(): Tool[] { const b = this.d.brush; return b ? [{ icon: 'pen', label: b.a, active: this.brush === 1, on: () => { this.brush = 1; sfx.tap(); } }, { icon: 'close', label: b.b, active: this.brush === 2, on: () => { this.brush = 2; sfx.tap(); } }] : []; }
}
/** Alle Zeilen und Spalten eines Rasters als Indexlisten. */
export const linesOf = (w: number, h: number): number[][] => [...Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => y * w + x)), ...Array.from({ length: w }, (_, x) => Array.from({ length: h }, (_, y) => y * w + x))];
/** Zusammenhängende Flächen. */
export function comps(n: number, near: (i: number) => number[], inn: (i: number) => boolean): number[][] { const seen = new Uint8Array(n), o: number[][] = []; for (let s = 0; s < n; s++) { if (seen[s] || !inn(s)) continue; const q = [s]; seen[s] = 1; for (let k = 0; k < q.length; k++) for (const j of near(q[k])) if (!seen[j] && inn(j)) { seen[j] = 1; q.push(j); } o.push(q); } return o; }
