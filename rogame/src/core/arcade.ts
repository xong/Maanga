/** Gemeinsames für Echtzeitspiele: feste Spielwelt, Wischgesten, Leben, aufsteigende Punkte. */
import type { Host } from './host';
import { FONT, circ, g, rr, txt } from './draw';
/** Spielwelt mit eigener Größe, die in die Zeichenfläche eingepasst wird. */
export class View {
  s = 1; x = 0; y = 0; w: number; h: number;
  /** Breite vw, Höhe passt sich beim Start zwischen min und max an den Bildschirm an. */
  constructor(private c: Host, vw: number, min: number, max: number) { this.w = vw; this.h = Math.round(Math.min(max, Math.max(min, (c.h - 8) / (c.w - 8) * vw))); this.fit(); }
  fit(): void { this.s = Math.min((this.c.w - 8) / this.w, (this.c.h - 8) / this.h); this.x = (this.c.w - this.w * this.s) / 2; this.y = (this.c.h - this.h * this.s) / 2; }
  to(x: number, y: number): [number, number] { return [(x - this.x) / this.s, (y - this.y) / this.s]; }
  burst(x: number, y: number, f?: string, n?: number, v?: number): void { this.c.burst(this.x + x * this.s, this.y + y * this.s, f, n, v); }
  draw(bg: string | CanvasGradient, f: () => void): void { g.save(); g.beginPath(); g.roundRect(this.x, this.y, this.w * this.s, this.h * this.s, 14); g.clip(); g.translate(this.x, this.y); g.scale(this.s, this.s); g.fillStyle = bg; g.fillRect(0, 0, this.w, this.h); f(); g.restore(); }
}
export const sky = (h: number, ...c: string[]): CanvasGradient => { const q = g.createLinearGradient(0, 0, 0, h); c.forEach((k, i) => q.addColorStop(i / (c.length - 1), k)); return q; };
/** Wischen: meldet die Richtung sofort, auch mehrere in einer Bewegung. 0 rechts, 1 unten, 2 links, 3 oben */
export class Swipe {
  private o: [number, number] | null = null; private m = false; constructor(private dir: (d: number) => void, private tap?: () => void, private d = 20, private off?: () => void) {}
  down(x: number, y: number): void { this.o = [x, y]; this.m = false; }
  move(x: number, y: number): void { if (!this.o) return; const a = x - this.o[0], b = y - this.o[1]; if (Math.max(Math.abs(a), Math.abs(b)) < this.d) return; this.m = true; this.o = [x, y]; this.dir(Math.abs(a) > Math.abs(b) ? (a > 0 ? 0 : 2) : b > 0 ? 1 : 3); }
  up(): void { if (this.o && !this.m) this.tap?.(); this.o = null; this.off?.(); }
}
export const KEYDIR: Record<string, number> = { ArrowRight: 0, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 3, d: 0, s: 1, a: 2, w: 3 }; export const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
export function heart(x: number, y: number, s: number, f: string): void { g.beginPath(); g.moveTo(x, y + s * .45); g.bezierCurveTo(x - s * .75, y - s * .05, x - s * .45, y - s * .6, x, y - s * .2); g.bezierCurveTo(x + s * .45, y - s * .6, x + s * .75, y - s * .05, x, y + s * .45); g.fillStyle = f; g.fill(); }
export const lives = (n: number, x: number, y: number, f = '#ff5b4a') => { for (let i = 0; i < n; i++) heart(x + i * 19, y, 17, f); };
/** Kurze Texte, die aufsteigen und verblassen */
export class Pops { private l: { x: number; y: number; t: number; s: string; f: string; z: number }[] = []; add(x: number, y: number, s: string | number, f = '#fff', z = 16): void { this.l.push({ x, y, t: 0, s: String(s), f, z }); } tick(dt: number): void { for (const p of this.l) { p.t += dt; p.y -= 34 * dt; } this.l = this.l.filter(p => p.t < .9); } draw(): void { for (const p of this.l) { g.globalAlpha = Math.min(1, (.9 - p.t) * 3); g.font = `800 ${p.z}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3.5; g.strokeText(p.s, p.x, p.y); g.fillStyle = p.f; g.fillText(p.s, p.x, p.y); } g.globalAlpha = 1; } }
/** Großer Hinweis in der Mitte, z. B. „Welle 3“ */
export class Banner { t = 0; s = ''; show(s: string, t = 1.5): void { this.s = s; this.t = t; } tick(dt: number): void { this.t = Math.max(0, this.t - dt); } draw(x: number, y: number, z = 26): void { if (!this.t) return; g.globalAlpha = Math.min(1, this.t * 3); g.font = `800 ${z}px ${FONT}`; const w = g.measureText(this.s).width; rr(x - w / 2 - 20, y - z, w + 40, z * 2, z, 'rgba(8,20,28,.72)'); txt(this.s, x, y, z, '#fff', { w: 800 }); g.globalAlpha = 1; } }
/** Abstand Punkt–Rechteck: liefert Auftreffnormale oder null */
export function hitRect(x: number, y: number, r: number, a: number, b: number, w: number, h: number): [number, number, number] | null { const q = Math.max(a, Math.min(x, a + w)), z = Math.max(b, Math.min(y, b + h)), dx = x - q, dy = y - z, d = Math.hypot(dx, dy); if (d > r) return null; if (d > 1e-6) return [dx / d, dy / d, r - d]; const l = [x - a, a + w - x, y - b, b + h - y], m = Math.min(...l), k = l.indexOf(m); return [k === 0 ? -1 : k === 1 ? 1 : 0, k === 2 ? -1 : k === 3 ? 1 : 0, r + m]; }
void circ;
