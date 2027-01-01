/** Belohnungen, Preise und Erfolge. */
import type { Save } from './save';
export { CAMPAIGN, BONUS } from '../data/motifs';
import { BONUS, CAMPAIGN } from '../data/motifs';
export const reward = (diff: number, stars: number, first: boolean) => first ? [8, 15, 28, 45][diff] + stars * 3 : 4;
export const starsFor = (undos: number, helps: number) => helps + undos === 0 ? 3 : helps + undos <= 2 ? 2 : 1;
/** So oft darf man je Level einen Zug zurücknehmen und Hilfen einsetzen. */
export const MAX_UNDO = 3, MAX_HELP = 2;
export const BOOSTER = {
  slot: { name: 'Zusatzplatz', price: 50, text: 'Ein weiterer Nestplatz für dieses Level.' },
  grab: { name: 'Greifer', price: 50, text: 'Holt einen beliebigen Trupp aus der Schlange, auch von ganz hinten.' },
  fly: { name: 'Flugameisen', price: 70, text: 'Ein wartender Trupp fliegt los und holt seine Steinchen sogar von innen.' },
} as const;
export type Booster = keyof typeof BOOSTER;
export const MAX_UP = 6;
export const upgradePrice = (lvl: number) => 60 + lvl * 60;
export const CLOTHS = [
  { id: 'karo', name: 'Picknickdecke', price: 0 }, { id: 'wiese', name: 'Blumenwiese', price: 120 },
  { id: 'holz', name: 'Holztisch', price: 180 }, { id: 'nacht', name: 'Sternennacht', price: 260 },
];
export const doneCount = (s: Save) => Object.keys(s.stars).length;
export const starCount = (s: Save) => Object.values(s.stars).reduce((a, b) => a + b, 0);
/** Nächstes ungelöstes Level. */
export function current(s: Save): number { let n = 1; while (s.stars[n]) n++; return n; }
interface Goal { id: string; name: string; text: string; goal: number; prize: number; value: (s: Save) => number; }
const series = (id: string, unit: string, value: Goal['value'], steps: [number, string, number][]): Goal[] =>
  steps.map(([goal, name, prize]) => ({ id: id + goal, name, text: `${goal.toLocaleString('de-DE')} ${unit}`, goal, prize, value }));
export const GOALS: Goal[] = [
  ...series('l', 'Level geschafft', doneCount, [[5, 'Erste Krümel', 20], [25, 'Fleißiges Volk', 50], [80, 'Album Nummer eins', 120], [160, 'Halbe Ewigkeit', 200], [240, 'Königin der Bilder', 400], [365, 'Ein Bild für jeden Tag', 500], [490, 'Lebenswerk', 800]]),
  ...series('s', 'Sterne gesammelt', starCount, [[30, 'Sternenstaub', 30], [150, 'Sternenhimmel', 100], [450, 'Milchstraße', 250], [1200, 'Ferne Galaxien', 600]]),
  ...series('p', 'Steinchen getragen', s => s.stats.pixels, [[2000, 'Kleine Lasten', 25], [20000, 'Schwertransport', 80], [80000, 'Berge versetzt', 200]]),
  ...series('f', 'Level mit drei Sternen', s => s.stats.perfect, [[10, 'Sauber geplant', 40], [60, 'Meisterplan', 150]]),
  ...series('d', 'Tagesbilder gelöst', s => Object.keys(s.daily).length, [[3, 'Guten Morgen', 30], [14, 'Zwei Wochen', 100], [50, 'Stammgast', 250]]),
];
export const claimable = (s: Save) => GOALS.filter(g => g.value(s) >= g.goal && !s.claimed.includes(g.id));
/** Lokales Datum als JJJJ-MM-TT. */
export function today(d = new Date()): string { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
/** Jeder Tag bekommt eines der Meisterbilder. */
export function dailyNo(date: string): number {
  const days = Math.round(Date.parse(date + 'T00:00:00Z') / 864e5);
  return CAMPAIGN + 1 + (days * 37) % BONUS;
}
