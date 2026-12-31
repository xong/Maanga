/** Spielstand im localStorage. Alles bleibt auf dem Gerät. */
export type Move = ['s', number] | ['g', number] | ['f', number] | ['+'] | ['u'];
export interface Save {
  v: 1;
  stars: Record<number, number>;          // Level → beste Sterne
  sugar: number;
  boosters: { slot: number; grab: number; fly: number };
  speed: number; crew: number;            // dauerhafte Ausbaustufen
  skins: string[]; skin: string;
  cloths: string[]; cloth: string;
  daily: Record<string, number>;          // Datum → Sterne
  stats: { pixels: number; squads: number; perfect: number };
  claimed: string[];
  seen: string[];
  opt: { sound: boolean; music: boolean; vibrate: boolean; symbols: boolean; calm: boolean; fast: boolean };
  run: { id: string; sig?: number; moves: Move[]; undos: number; helps: number } | null;
}
const KEY = 'kruemelvolk';
export const fresh = (): Save => ({
  v: 1, stars: {}, sugar: 60, boosters: { slot: 2, grab: 2, fly: 1 }, speed: 0, crew: 0,
  skins: ['wald'], skin: 'wald', cloths: ['karo'], cloth: 'karo', daily: {},
  stats: { pixels: 0, squads: 0, perfect: 0 }, claimed: [], seen: [],
  opt: { sound: true, music: false, vibrate: true, symbols: false, calm: false, fast: false }, run: null,
});
export function parse(text: string | null): Save | null {
  try {
    const d = JSON.parse(text ?? 'null');
    if (!d || d.v !== 1 || typeof d.sugar !== 'number' || typeof d.stars !== 'object') return null;
    const f = fresh();
    return { ...f, ...d, boosters: { ...f.boosters, ...d.boosters }, stats: { ...f.stats, ...d.stats }, opt: { ...f.opt, ...d.opt } };
  } catch { return null; }
}
let store: Save = fresh();
export function load(): Save {
  try { store = parse(localStorage.getItem(KEY)) ?? fresh(); } catch { store = fresh(); }
  return store;
}
export function persist(): void { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* privater Modus */ } }
export function replace(s: Save): void { store = s; persist(); }
