/** Kleine Pixelbilder als Kachelmotive, aus den Krümelvolk-Motiven gerastert. */
import { MOTIFS } from '../data/motifs';
import { rasterize } from '../data/raster';
import { COLORS } from '../data/palette';
import { g } from './draw';
// Auswahl gut unterscheidbarer Motive
const NAMES = 'Apfel Banane Erdbeere Fuchs Frosch Rakete Herz Krone Fliegenpilz Tulpe Fisch Saturn Schmetterling Donut Anker Kaktus Pinguin Auto Trauben Marienkäfer Wasserball Kleeblatt Möhre Seestern Gespenst Spiegelei Biene Sonnenblume Krabbe Käse Geschenk Eistüte Heißluftballon Wecker Zitrone Kirschen Regenschirm Kürbis Schlüssel Pizza'.split(' ');
export const FACES = NAMES.map(n => MOTIFS.findIndex(m => m.name === n)).filter(i => i >= 0);
const cache = new Map<number, HTMLCanvasElement>(), P = 18;
function pic(k: number): HTMLCanvasElement { let c = cache.get(k); if (!c) { c = document.createElement('canvas'); c.width = c.height = P; const x = c.getContext('2d')!; rasterize(MOTIFS[FACES[k % FACES.length]].art, P).forEach((a, i) => { const h = COLORS[a]; if (h) { x.fillStyle = h.hex; x.fillRect(i % P, Math.floor(i / P), 1, 1); } }); cache.set(k, c); } return c; }
export function face(k: number, x: number, y: number, s: number): void { g.imageSmoothingEnabled = false; g.drawImage(pic(k), x - s / 2, y - s / 2, s, s); }
