/** Kleine Pixelbilder als Kachelmotive, aus den Krümelvolk-Motiven gerastert. */
import { MOTIFS } from '../data/motifs';
import { rasterize } from '../data/raster';
import { COLORS } from '../data/palette';
import { g } from './draw';
// Auswahl gut unterscheidbarer Motive
const NAMES = 'Apfel Banane Erdbeere Fuchs Frosch Rakete Herz Krone Fliegenpilz Tulpe Fisch Saturn Schmetterling Donut Anker Kaktus Pinguin Auto Trauben Marienkäfer Wasserball Kleeblatt Möhre Seestern Tannenbaum Blatt Eule Biene Sonnenblume Krabbe Käse Geschenk Eistüte Heißluftballon Wecker Zitrone Kirschen Regenschirm Kürbis Schlüssel Pizza'.split(' ');
export const FACES = NAMES.map(n => MOTIFS.findIndex(m => m.name === n)).filter(i => i >= 0);
const cache = new Map<number, HTMLCanvasElement>(), P = 18;
function pic(k: number): HTMLCanvasElement {
  let c = cache.get(k); if (c) return c; const a = rasterize(MOTIFS[FACES[k % FACES.length]].art, P), on = a.map((v, i) => COLORS[v] ? i : -1).filter(i => i >= 0), xs = on.map(i => i % P), ys = on.map(i => Math.floor(i / P));
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1, n = Math.max(w, h), dx = (n - w) >> 1, dy = (n - h) >> 1; // Leerränder abschneiden, damit alle gleich groß wirken
  c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!; on.forEach(i => { x.fillStyle = COLORS[a[i]]!.hex; x.fillRect(i % P - x0 + dx, Math.floor(i / P) - y0 + dy, 1, 1); }); cache.set(k, c); return c;
}
export function face(k: number, x: number, y: number, s: number): void { g.imageSmoothingEnabled = false; g.drawImage(pic(k), x - s / 2, y - s / 2, s, s); }
