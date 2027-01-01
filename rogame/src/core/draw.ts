/** Zeichenhilfen. Es läuft immer nur ein Spiel, deshalb ist die Zeichenfläche hier zentral hinterlegt. */
export let g: CanvasRenderingContext2D; export const setG = (x: CanvasRenderingContext2D) => { g = x; };
const LIGHT = { dark: false, bg: '#e3ebee', paper: '#ffffff', ink: '#13262f', soft: '#5b707b', line: '#b9c8cf', faint: '#eef3f5', sel: '#ffe08a', same: '#dcebff', blue: '#2b6cdf', red: '#d8402f', green: '#178a5a', orange: '#e8772e', yellow: '#f5bf2c', purple: '#7a50d6', pink: '#d93a77', wood: '#d9a566', woodD: '#8a5a34', shade: 'rgba(19,38,47,.16)' };
const DARK: typeof LIGHT = { dark: true, bg: '#0f1c22', paper: '#1d2f38', ink: '#eef5f7', soft: '#9db2bc', line: '#3c535f', faint: '#172830', sel: '#8a6a17', same: '#27455f', blue: '#5b94f5', red: '#f0604f', green: '#3bb47d', orange: '#f28e4c', yellow: '#f7cb4d', purple: '#a080f0', pink: '#f0669a', wood: '#a97a45', woodD: '#5e3c20', shade: 'rgba(0,0,0,.4)' };
export let C = LIGHT; export const setDark = (d: boolean) => { C = d ? DARK : LIGHT; };
/** Spielfarben: gut unterscheidbar, für beide Farbschemata. */
export const PAL = ['#e0452f', '#2f78e0', '#f5bb1f', '#27a35f', '#9050dd', '#f2853a', '#27b6c4', '#e65a9c', '#8b5e3c', '#93c83e', '#54647d', '#f4a8b8'];
/** Formzeichen je Farbe, damit Farben nicht das einzige Merkmal sind. */
export const SYM = ['●', '■', '▲', '◆', '★', '✚', '⬟', '♥', '◐', '▼', '✖', '☾'];
export const TAU = Math.PI * 2;
export const FONT = "'Bricolage Grotesque Variable',system-ui,sans-serif";
export const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const ease = (p: number) => 1 - (1 - p) ** 3;
export const bounce = (p: number) => { const c = 1.5; return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2; };
export function rect(x: number, y: number, w: number, h: number, f: string): void { g.fillStyle = f; g.fillRect(x, y, w, h); }
export function rr(x: number, y: number, w: number, h: number, r: number, f?: string | null, s?: string, lw = 2): void {
  g.beginPath(); g.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, Math.min(r, w / 2, h / 2)));
  if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw; g.stroke(); }
}
export function circ(x: number, y: number, r: number, f?: string | null, s?: string, lw = 2): void {
  g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw; g.stroke(); }
}
export function line(x1: number, y1: number, x2: number, y2: number, s: string, lw = 2, cap: CanvasLineCap = 'round'): void { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = s; g.lineWidth = lw; g.lineCap = cap; g.stroke(); }
export function poly(pts: number[], f?: string | null, s?: string, lw = 2, close = true): void {
  g.beginPath(); for (let i = 0; i < pts.length; i += 2) i ? g.lineTo(pts[i], pts[i + 1]) : g.moveTo(pts[i], pts[i + 1]); if (close) g.closePath();
  if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
}
export function txt(t: string | number, x: number, y: number, size: number, f = C.ink, o: { w?: number; a?: CanvasTextAlign; max?: number; b?: CanvasTextBaseline } = {}): void {
  g.font = `${o.w ?? 700} ${size}px ${FONT}`; g.textAlign = o.a ?? 'center'; g.textBaseline = o.b ?? 'middle'; g.fillStyle = f;
  if (o.max) { const m = g.measureText(String(t)).width; if (m > o.max) g.font = `${o.w ?? 700} ${size * o.max / m}px ${FONT}`; }
  g.fillText(String(t), x, y + (o.b ? 0 : size * .04));
}
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16), t = k < 0 ? 0 : 255, a = Math.abs(k), f = (v: number) => Math.round(v + (t - v) * a);
  return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`;
}
export const alpha = (hex: string, a: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
/** Spielstein mit Kante unten. */
export function tile(x: number, y: number, s: number, f: string, h = s, r = s * .2): void { rr(x, y, s, h, r, shade(f, -.28)); rr(x, y, s, h - Math.max(2, s * .08), r, f); }
export function ball(x: number, y: number, r: number, f: string): void { circ(x, y, r, shade(f, -.25)); circ(x, y - r * .06, r * .93, f); g.globalAlpha *= .45; circ(x - r * .32, y - r * .38, r * .22, '#fff'); g.globalAlpha /= .45; }
export function star(x: number, y: number, r: number, f: string, n = 5, k = .45): void { const p: number[] = []; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * k : r; p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); } poly(p, f); }
export function at(x: number, y: number, rot: number, s: number, f: () => void): void { g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); f(); g.restore(); }
export function wrap(t: string, x: number, y: number, size: number, width: number, f = C.ink): number {
  g.font = `600 ${size}px ${FONT}`; let l = '', n = 0; for (const w of t.split(' ')) { if (l && g.measureText(l + ' ' + w).width > width) { txt(l, x, y + n++ * size * 1.3, size, f, { w: 600 }); g.font = `600 ${size}px ${FONT}`; l = w; } else l = l ? l + ' ' + w : w; }
  txt(l, x, y + n++ * size * 1.3, size, f, { w: 600 }); return n;
}
/** Raster, das in einen Bereich eingepasst wird. */
export class Grid {
  x = 0; y = 0; s = 0;
  constructor(public cols: number, public rows: number) {}
  fit(x: number, y: number, w: number, h: number, max = 72): this { this.s = Math.floor(Math.min(w / this.cols, h / this.rows, max)); this.x = Math.round(x + (w - this.s * this.cols) / 2); this.y = Math.round(y + (h - this.s * this.rows) / 2); return this; }
  at(px: number, py: number): number { const c = Math.floor((px - this.x) / this.s), r = Math.floor((py - this.y) / this.s); return c < 0 || r < 0 || c >= this.cols || r >= this.rows ? -1 : r * this.cols + c; }
  px(i: number): number { return this.x + i % this.cols * this.s; } py(i: number): number { return this.y + Math.floor(i / this.cols) * this.s; }
  cx(i: number): number { return this.px(i) + this.s / 2; } cy(i: number): number { return this.py(i) + this.s / 2; }
  get w(): number { return this.cols * this.s; } get h(): number { return this.rows * this.s; }
}
/** Nachbarn im Raster: 4er oder 8er Umgebung. */
export function nb(i: number, w: number, h: number, diag = false): number[] {
  const x = i % w, y = Math.floor(i / w), o: number[] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && (diag || !dx || !dy) && x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h) o.push((y + dy) * w + x + dx);
  return o;
}
