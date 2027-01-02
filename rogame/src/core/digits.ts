/** Gemeinsame Oberfläche für alle Zahlenrätsel: Feld, Notizen, Ziffernleiste, Fehleranzeige, Tipps. */
import { C, Grid, g, rect, rr, txt, line, circ } from './draw';
import type { Game, Host, Tool } from './host';
import { sfx } from './audio';
export interface DigitDef {
  cols: number; rows: number; max: number; sol: number[]; given: boolean[];
  /** Felder, die sich gegenseitig ausschließen (für Hervorhebung und Notizen) */ peers: number[][];
  /** Widersprüchliche Felder */ bad: (v: number[]) => Set<number>;
  box?: [number, number]; margin?: [number, number, number, number]; under?: (gr: Grid, v: number[]) => void; over?: (gr: Grid, v: number[], bad: Set<number>) => void;
  /** Ziffern kleiner zeichnen und nach unten rücken, wenn oben Käfigzahlen stehen */ low?: boolean;
  lines?: boolean;
}
export class Digits implements Game {
  v: number[]; n: number[]; sel = -1; note = false; gr: Grid; pad = { x: 0, y: 0, w: 0, h: 0, per: 0, rows: 1 }; bad = new Set<number>(); flash = new Map<number, number>();
  constructor(private c: Host, private d: DigitDef) { this.v = d.sol.map((x, i) => d.given[i] ? x : 0); this.n = d.sol.map(() => 0); this.gr = new Grid(d.cols, d.rows); }
  state() { return { v: this.v, n: this.n }; }
  load(s: { v: number[]; n: number[] }) { this.v = s.v; this.n = s.n; this.bad = this.d.bad(this.v); }
  layout(): void {
    const { w, h } = this.c, m = this.d.margin ?? [0, 0, 0, 0], rows = this.d.max > 7 && w < 330 ? 2 : 1, ph = Math.min(62, h * .15) * rows, big = new Grid(this.d.cols + m[0] + m[2], this.d.rows + m[1] + m[3]).fit(8, 4, w - 16, h - ph - 20, 64);
    this.gr.s = big.s; this.gr.x = big.x + m[0] * big.s; this.gr.y = big.y + m[1] * big.s;
    const per = Math.ceil(this.d.max / rows), pw = Math.min((w - 16) / per, 64); this.pad = { x: (w - pw * per) / 2, y: h - ph - 6, w: pw, h: ph / rows, per, rows };
  }
  draw(): void {
    const { d, gr, v } = this, s = gr.s, sel = this.sel, peers = sel >= 0 ? new Set(d.peers[sel]) : new Set<number>(), same = sel >= 0 ? v[sel] : 0;
    for (let i = 0; i < v.length; i++) if (d.sol[i]) { const x = gr.px(i), y = gr.py(i); rect(x, y, s, s, i === sel ? C.sel : same && v[i] === same ? C.same : peers.has(i) ? C.faint : C.paper); }
    d.under?.(gr, v);
    if (d.lines !== false) { for (let i = 0; i <= d.cols; i++) line(gr.x + i * s, gr.y, gr.x + i * s, gr.y + gr.h, d.box && i % d.box[0] === 0 ? C.ink : C.line, d.box && i % d.box[0] === 0 ? 2 : 1, 'butt'); for (let i = 0; i <= d.rows; i++) line(gr.x, gr.y + i * s, gr.x + gr.w, gr.y + i * s, d.box && i % d.box[1] === 0 ? C.ink : C.line, d.box && i % d.box[1] === 0 ? 2 : 1, 'butt'); }
    if (!d.box && d.lines !== false) rr(gr.x, gr.y, gr.w, gr.h, 2, null, C.ink, 2);
    for (let i = 0; i < v.length; i++) {
      if (!d.sol[i]) continue; const x = gr.cx(i), y = gr.cy(i) + (d.low ? s * .09 : 0);
      if (v[i]) { if (this.bad.has(i)) circ(x, y, s * .36, C.dark ? 'rgba(240,96,79,.25)' : 'rgba(216,64,47,.16)'); txt(v[i], x, y, s * (d.low ? .54 : .62), this.bad.has(i) ? C.red : d.given[i] ? C.ink : C.blue, { w: d.given[i] ? 750 : 600 }); }
      else if (this.n[i]) { const k = d.max > 6 ? 3 : d.max > 4 ? 3 : 2; for (let q = 0; q < d.max; q++) if (this.n[i] >> q & 1) txt(q + 1, gr.px(i) + s * (.2 + (q % k) * .6 / (k - 1)), gr.py(i) + s * ((d.low ? .4 : .22) + Math.floor(q / k) * (d.low ? .22 : .28)), s * (d.low ? .22 : .26), same && q + 1 === same ? C.ink : C.soft, { w: 600 }); }
    }
    d.over?.(gr, v, this.bad);
    const p = this.pad; for (let q = 0; q < d.max; q++) {
      const x = p.x + q % p.per * p.w, y = p.y + Math.floor(q / p.per) * p.h, left = d.cols === d.max ? d.max - v.filter(a => a === q + 1).length : 1;
      const on = this.note && sel >= 0 && (this.n[sel] >> q & 1); rr(x + 2, y, p.w - 4, p.h - 4, 10, on ? C.same : C.paper, this.note ? C.blue : undefined, 1.5); g.globalAlpha = left > 0 ? 1 : .25; txt(q + 1, x + p.w / 2, y + p.h * .45, Math.min(30, p.w * .72), this.note ? C.blue : C.ink); g.globalAlpha = 1;
    }
  }
  down(x: number, y: number): void {
    const p = this.pad, q = Math.floor((x - p.x) / p.w) + Math.floor((y - p.y) / p.h) * p.per; if (y >= p.y && x >= p.x && x < p.x + p.w * p.per && y < p.y + p.h * p.rows && q < this.d.max) { this.put(q + 1); return; }
    const i = this.gr.at(x, y); this.sel = i >= 0 && this.d.sol[i] ? i === this.sel ? -1 : i : -1; if (this.sel >= 0) sfx.tap(); this.c.redraw();
  }
  put(q: number): void {
    const i = this.sel; if (i < 0) { this.c.say('Wähle zuerst ein Feld.'); return; } if (this.d.given[i]) { sfx.no(); return; }
    if (this.note && !this.v[i]) { this.c.commit(); this.n[i] ^= 1 << (q - 1); sfx.tap(); return; }
    this.c.commit(); this.set(i, this.v[i] === q ? 0 : q);
  }
  private set(i: number, q: number): void {
    this.v[i] = q; this.n[i] = q ? 0 : this.n[i]; if (q) for (const j of this.d.peers[i]) this.n[j] &= ~(1 << (q - 1)); this.bad = this.d.bad(this.v); q && this.bad.has(i) ? sfx.no() : sfx.put();
    if (!this.bad.size && this.v.every((a, k) => a || !this.d.sol[k])) { this.sel = -1; this.c.win(); }
  }
  erase(): void { const i = this.sel; if (i < 0 || this.d.given[i] || (!this.v[i] && !this.n[i])) return; this.c.commit(); if (this.v[i]) this.set(i, 0); else this.n[i] = 0; }
  key(k: string): void {
    const q = +k; if (q >= 1 && q <= this.d.max) this.put(q); else if (k === 'Backspace' || k === 'Delete' || k === '0') this.erase(); else if (k === 'n') this.note = !this.note;
    const m = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -this.d.cols, ArrowDown: this.d.cols }[k]; if (m) { let i = this.sel < 0 ? 0 : this.sel + m; while (i >= 0 && i < this.v.length && !this.d.sol[i]) i += m; if (i >= 0 && i < this.v.length && (Math.abs(m) > 1 || Math.floor(i / this.d.cols) === Math.floor(this.sel / this.d.cols))) this.sel = i; }
  }
  hint(): boolean {
    const { sol, given } = this.d; let i = this.v.findIndex((x, k) => x && !given[k] && x !== sol[k]);
    if (i < 0) { const emp = this.v.map((x, k) => !x && sol[k] ? k : -1).filter(k => k >= 0); if (!emp.length) return false; i = emp.includes(this.sel) ? this.sel : emp.map(k => [k, new Set(this.d.peers[k].map(j => this.v[j]).filter(Boolean)).size]).sort((a, b) => b[1] - a[1])[0][0]; }
    this.c.commit(); this.sel = i; this.set(i, sol[i]); return true;
  }
  tools(): Tool[] { return [{ icon: 'pen', label: 'Notiz', active: this.note, on: () => { this.note = !this.note; sfx.tap(); } }, { icon: 'erase', label: 'Löschen', on: () => this.erase() }]; }
}
/** Doppelte Werte in Gruppen finden. */
export function dupes(v: number[], groups: number[][]): Set<number> { const o = new Set<number>(); for (const gp of groups) { const seen = new Map<number, number>(); for (const i of gp) if (v[i]) { const j = seen.get(v[i]); if (j !== undefined) { o.add(i); o.add(j); } else seen.set(v[i], i); } } return o; }
export function peersOf(n: number, groups: number[][]): number[][] { const p = Array.from({ length: n }, () => new Set<number>()); for (const gp of groups) for (const i of gp) for (const j of gp) if (i !== j) p[i].add(j); return p.map(s => [...s]); }
/** Käfigränder gestrichelt oder durchgezogen zeichnen. */
export function cageLines(gr: Grid, own: number[], inset: number, col: string, lw: number, dash: number[] = []): void {
  const s = gr.s, w = gr.cols, h = gr.rows; g.setLineDash(dash);
  for (let i = 0; i < own.length; i++) {
    const x = i % w, y = Math.floor(i / w), a = gr.px(i), b = gr.py(i), o = (dx: number, dy: number) => x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h && own[(y + dy) * w + x + dx] === own[i];
    const L = o(-1, 0), R = o(1, 0), T = o(0, -1), B = o(0, 1), q = inset;
    if (!T) line(a + (L && !(o(-1, -1) && L) ? 0 : L ? -q : q), b + q, a + s - (R ? (o(1, -1) ? -q : 0) : q), b + q, col, lw, 'butt');
    if (!B) line(a + (L ? (o(-1, 1) ? -q : 0) : q), b + s - q, a + s - (R ? (o(1, 1) ? -q : 0) : q), b + s - q, col, lw, 'butt');
    if (!L) line(a + q, b + (T ? (o(-1, -1) ? -q : 0) : q), a + q, b + s - (B ? (o(-1, 1) ? -q : 0) : q), col, lw, 'butt');
    if (!R) line(a + s - q, b + (T ? (o(1, -1) ? -q : 0) : q), a + s - q, b + s - (B ? (o(1, 1) ? -q : 0) : q), col, lw, 'butt');
  }
  g.setLineDash([]);
}
