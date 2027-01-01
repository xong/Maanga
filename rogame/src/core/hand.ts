/** Handkarten unten auffächern; bei vielen Karten in zwei Reihen. */
import { card } from './cards';
/** Auf großen Bildschirmen alles auf dem Tisch größer zeichnen */
export const zoom = (w: number, h: number) => Math.max(1, Math.min(1.8, Math.min(w, h) / 440));
export interface Fan { w: number; h: number; at: (i: number) => [number, number]; hit: (x: number, y: number) => number }
export function fan(n: number, W: number, bottom: number, max = 66): Fan {
  const two = n > 9, per = two ? Math.ceil(n / 2) : n, w = Math.min(max, (W - 12) / Math.min(per, 6.2)), h = w * 1.42, pos = (i: number): [number, number] => { const r = two && i >= per ? 1 : 0, k = r ? n - per : Math.min(per, n), j = r ? i - per : i, dx = Math.min(w + 3, (W - 12 - w) / Math.max(1, k - 1)); return [W / 2 - (w + dx * (k - 1)) / 2 + j * dx, bottom - h - (two && !r ? h * .62 : 0)]; };
  return { w, h, at: pos, hit: (x, y) => { for (let i = n - 1; i >= 0; i--) { const [a, b] = pos(i); if (x >= a && x <= a + w && y >= b - 14 && y <= b + h) return i; } return -1; } };
}
/** Verdeckte Karten eines Mitspielers */
export function backs(n: number, x: number, y: number, w: number, span = 90): void { const dx = Math.min(w * .5, (span - w) / Math.max(1, n - 1)); for (let i = 0; i < n; i++) card(0, x - (w + dx * (n - 1)) / 2 + i * dx, y, w, w * 1.42, { down: true }); }
