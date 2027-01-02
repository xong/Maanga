/** Gemeinsames der beiden Tor-Spiele: Vervielfacher-Tore, Hindernisse, Bonuskarten zwischen den Etappen. */
import { C, TAU, alpha, at, circ, clamp, g, line, rr, setG, shade, star, txt } from './draw';
import type { Rng } from './rng';

/** m: Faktor (2, 3, 4), .5 halbiert, -2 verdoppelt die Stärke. Bewegt sich um a Punkte hin und her. */
export interface Gate { x: number; y: number; w: number; m: number; a: number; v: number; ph: number; fl: number }
/** k 0: runder Puffer, 1: drehender Balken, 2: gleitende Platte */
export interface Bar { k: number; x: number; y: number; r: number; a: number; v: number; ph: number }
export interface Feld { gates: Gate[]; bars: Bar[]; best: number }
export const ROWS = [474, 378, 282];

export const gx = (q: Gate, T: number) => q.x + q.a * Math.sin(T * q.v + q.ph), bx = (b: Bar, T: number) => b.k === 1 ? b.x : b.x + b.a * Math.sin(T * b.v + b.ph);
/** n: wie weit das Spiel fortgeschritten ist, bestimmt Tempo und Hindernisse. wide: Torbreite in Prozent */
export function feld(z: Rng, n: number, wide = 1, platte = true): Feld {
  const gates: Gate[] = [], bars: Bar[] = []; let best = 1; const sp = 1 + Math.min(.9, n * .05), add = (x: number, y: number, w: number, m: number, a = 0, v = 1, ph = 0) => gates.push({ x, y, w: m > 1 || m < 0 ? Math.min(168, w * wide) : w, m, a, v: v * sp, ph, fl: 0 });
  ROWS.forEach((y, i) => {
    const art = n < 2 ? [0, 1, 0][i] : z.int(5), s = z.chance(.5) ? 1 : -1, ph = z.next() * TAU, hi = i === 2 ? 3 : z.chance(.35 + n * .02) ? 3 : 2;
    if (art === 0) { add(180 - s * 85, y, 150, 2); add(180 + s * 85, y, 150, n < 2 ? 2 : .5); best *= 2; }
    else if (art === 1) { add(180, y, 92, hi, 125, .9, ph); best *= hi; }
    else if (art === 2) { add(180 - 88, y, 84, hi, 44, .8, ph); add(180 + 88, y, 84, .5, 44, .8, ph); best *= hi; }
    else if (art === 3) { add(66, y, 88, s > 0 ? 2 : .5); add(180, y, 88, s > 0 ? .5 : 3); add(294, y, 88, s > 0 ? 3 : 2); best *= 3; }
    else { add(180, y, 62, 4, 138, 1.15, ph); best *= 3.4; if (n > 4 && z.chance(.5)) add(180, y - 26, 62, .5, 138, 1.15, ph + Math.PI); }
  });
  if (n > 2 && z.chance(.45)) { const q = z.pick(gates.filter(o => o.m === 2 && !o.a)) as Gate | undefined; if (q) q.m = -2; }
  const m = Math.min(4, Math.floor(n * .4)); for (let i = 0; i < m; i++) { const y = ROWS[i % 2] - 48, t = z.int(3); if (t === 0) bars.push({ k: 0, x: z.range(70, 290), y, r: z.range(13, 18), a: 0, v: 0, ph: 0 }); else if (t === 1) bars.push({ k: 1, x: z.range(80, 280), y, r: z.range(30, 42), a: 0, v: (1.1 + n * .03) * (z.chance(.5) ? 1 : -1), ph: z.next() * 3 }); else bars.push({ k: 0, x: 180, y, r: 15, a: z.range(70, 130), v: .9 * sp, ph: z.next() * TAU }); }
  if (platte && n > 3) bars.push({ k: 2, x: 180, y: 226, r: Math.min(62, 34 + n * 1.5), a: 110, v: .8 * sp, ph: z.next() * TAU }); const o = { gates, bars, best };
  /* Was wirklich erreichbar ist: bester gerader Schuss zu vielen Zeitpunkten, davon das obere Viertel */ const w: number[] = []; for (let t = 0; t < 30; t += .3) { let m2 = 0; for (let x = 30; x <= 330; x += 12) m2 = Math.max(m2, wert(o, t, x, 360, 554)); w.push(m2); } o.best = Math.max(1.5, w.sort((a, b) => a - b)[75]); return o;
}
const NAME = (m: number) => m === .5 ? '÷2' : m < 0 ? 'stark' : '×' + m;
export const torfarbe = (m: number) => m === .5 ? '#e0452f' : m < 0 ? '#9050dd' : m === 2 ? '#2b8de0' : m === 3 ? '#1f9a5a' : '#e39a00';
export function tore(f: Feld, T: number): void {
  for (const q of f.gates) { const x = gx(q, T), c = torfarbe(q.m), h = 30; q.fl = Math.max(0, q.fl - .04); rr(x - q.w / 2, q.y - h / 2, q.w, h, 6, alpha(c, .5 + q.fl * .4), 'rgba(255,255,255,.85)', 1.8); for (const s of [-1, 1]) { rr(x + s * q.w / 2 - 4, q.y - h / 2 - 5, 8, h + 9, 3, shade(c, -.25), '#fff', 1.2); } txt(NAME(q.m), x, q.y, q.m < 0 ? 16 : 21 + q.fl * 4, '#fff', { w: 800, max: q.w - 14 }); }
}
export function hindernisse(f: Feld, T: number): void {
  for (const b of f.bars) { const x = bx(b, T); if (b.k === 0) { circ(x + 1, b.y + 3, b.r, 'rgba(0,0,0,.2)'); circ(x, b.y, b.r, '#e86f9a', '#8f2c52', 2); circ(x, b.y, b.r * .55, '#ffd1e0'); } else if (b.k === 1) at(x, b.y, T * b.v + b.ph, 1, () => { rr(-b.r, -4, b.r * 2, 11, 5, 'rgba(0,0,0,.2)'); rr(-b.r, -5.5, b.r * 2, 11, 5, '#f2a03d', '#94540f', 1.8); circ(0, 0, 4, '#94540f'); }); else { rr(x - b.r, b.y - 3, b.r * 2, 12, 5, 'rgba(0,0,0,.2)'); rr(x - b.r, b.y - 6, b.r * 2, 12, 5, '#9aa7b3', '#4c5a66', 2); for (const s of [-1, 1]) circ(x + s * (b.r - 9), b.y, 2.5, '#4c5a66'); } }
}
/** Trifft ein Kreis ein Hindernis? Liefert die Auftreffrichtung und die Eindringtiefe. */
export function stoss(b: Bar, T: number, x: number, y: number, r: number): [number, number, number] | null {
  const X = bx(b, T); let dx = x - X, dy = y - b.y; if (b.k === 0) { const d = Math.hypot(dx, dy) || 1; return d < b.r + r ? [dx / d, dy / d, b.r + r - d] : null; }
  const a = b.k === 1 ? T * b.v + b.ph : 0, c = Math.cos(a), s = Math.sin(a), q = clamp(dx * c + dy * s, -b.r + 4, b.r - 4); dx -= q * c; dy -= q * s; const d = Math.hypot(dx, dy) || 1; return d < r + 5.5 ? [dx / d, dy / d, r + 5.5 - d] : null;
}
/** Bester Ort für den Testspieler: Faktor, den ein gerader Schuss ab x jetzt bekäme */
export const wert = (f: Feld, T: number, x: number, v: number, y0: number): number => { let p = 1; for (const q of f.gates) if (Math.abs(gx(q, T + (y0 - q.y) / v) - x) < q.w / 2 - 6) p *= Math.abs(q.m); for (const b of f.bars) { const t = T + (y0 - b.y) / v; if (Math.abs(bx(b, t) - x) < b.r + 6) p *= .4; } return p; };

/** Bonuskarten zwischen den Etappen */
export interface Karte { n: string; i: string; c: string; z: (x: number, y: number) => void }
export function karten(l: Karte[], T: number, titel: string): void { g.fillStyle = 'rgba(8,18,28,.72)'; g.fillRect(0, 0, 360, 700); txt(titel, 180, 128, 23, '#fff', { w: 800, max: 330 }); txt('Wähle eine Verstärkung', 180, 158, 15, '#ffd23f'); l.forEach((k, i) => { const y = 184 + i * 104; rr(28, y + 3, 304, 94, 15, 'rgba(0,0,0,.35)'); rr(28, y, 304, 94, 15, C.paper, k.c, 3); circ(78, y + 47, 29, alpha(k.c, .2)); at(78, y + 47, 0, 1 + Math.sin(T * 3 + i) * .04, () => k.z(0, 0)); const w = k.i.split(' '), z = ['', '']; for (const q of w) z[z[1] || (z[0] + q).length > 25 ? 1 : 0] += q + ' '; const o = z[1] ? 8 : 0; txt(k.n, 120, y + 33 - o, 18, C.ink, { a: 'left', w: 800, max: 200 }); txt(z[0].trim(), 120, y + 60 - o, 14, C.soft, { a: 'left', w: 600, max: 204 }); txt(z[1].trim(), 120, y + 78 - o, 14, C.soft, { a: 'left', w: 600, max: 204 }); }); }
export const karteAn = (a: number, b: number, n: number): number => { const i = Math.floor((b - 184) / 104); return a > 28 && a < 332 && i >= 0 && i < n && b - 184 - i * 104 < 97 ? i : -1; };
/** Zeichnet etwas einmal in ein kleines Bild, damit hunderte Figuren flüssig bleiben */
const BILD = new Map<string, HTMLCanvasElement>();
export function bild(key: string, r: number, x: number, y: number, f: () => void, s = 1): void { let b = BILD.get(key); if (!b) { b = document.createElement('canvas'); b.width = b.height = Math.ceil(r * 8); const alt = g, k = b.getContext('2d')!; k.scale(4, 4); k.translate(r, r); setG(k); f(); setG(alt); BILD.set(key, b); } const q = r * s; g.drawImage(b, x - q, y - q, q * 2, q * 2); }
export const sterne = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n); void line; void star;
