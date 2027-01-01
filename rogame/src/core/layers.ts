/** Gestapelte Kacheln auf halbem Raster: Frei ist, worauf nichts liegt. */
import type { Rng } from './rng';
export interface Slab { x: number; y: number; z: number }
/** Spiegelsymmetrischer Aufbau mit n Kacheln, Breite und Höhe in ganzen Kacheln. */
export function pile(r: Rng, n: number, W: number, H: number, maxZ: number, full: boolean): Slab[] {
  const out: Slab[] = [], at = (z: number) => out.filter(s => s.z === z), hit = (a: Slab, x: number, y: number) => Math.abs(a.x - x) < 2 && Math.abs(a.y - y) < 2;
  const sup = (x: number, y: number, z: number) => { let k = 0; for (const a of at(z - 1)) if (hit(a, x, y)) k += (2 - Math.abs(a.x - x)) * (2 - Math.abs(a.y - y)); return k; };
  for (let z = 0; z < maxZ && out.length < n; z++) {
    const ox = z % 2 && r.chance(.7) ? 1 : 0, oy = z % 2 && r.chance(.7) ? 1 : 0, w = W * 2 - 2, cut = r.int(3), cand: [number, number][] = [], cx = (W * 2 - 2) / 2, cy = (H * 2 - 2) / 2;
    for (let y = oy; y <= H * 2 - 2; y += 2) for (let x = ox; x <= w / 2; x += 2) { const e = Math.abs(x - cx) / cx + Math.abs(y - cy) / cy; if (!z && cut === 1 && e > 1.6) continue; if (!z && cut === 2 && y > 2 && y < H * 2 - 4 && x < 2 && (y >> 1) % 3 === 0) continue; if (z && e > 1.95 - z * .28) continue; cand.push([x, y]); }
    r.shuffle(cand); if (!z) cand.sort(() => 0); const lim = z ? Math.ceil(cand.length * (.55 + r.next() * .35)) : cand.length; let c = 0;
    for (const [x, y] of cand) { if (c >= lim || out.length >= n) break; const mx = w - x, two = mx !== x; if (z && (sup(x, y, z) < (full ? 4 : 2) || (two && sup(mx, y, z) < (full ? 4 : 2)))) continue; if (at(z).some(a => hit(a, x, y) || hit(a, mx, y)) || (two && Math.abs(mx - x) < 2)) continue; out.push({ x, y, z }); if (two && out.length < n) out.push({ x: mx, y, z }); c++; }
  }
  return out.sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);
}
export const coverOf = (s: Slab[]) => s.map(a => s.map((b, j) => b.z > a.z && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2 ? j : -1).filter(j => j >= 0));
