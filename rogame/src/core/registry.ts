/** Alle Spiele mit Namen, Kurzbeschreibung, Regeln und Symbol. Die Spiele selbst werden erst beim Öffnen geladen. */
export type Cat = 'logik' | 'tueftel' | 'kombi' | 'karten' | 'brett' | 'geschick';
export const CATS: Record<Cat, { name: string; color: string }> = {
  logik: { name: 'Logik', color: '#2b6cdf' }, tueftel: { name: 'Tüfteln', color: '#dd6a1c' }, kombi: { name: 'Kombinieren', color: '#cf3570' },
  karten: { name: 'Karten und Würfel', color: '#16845a' }, brett: { name: 'Brettspiele', color: '#8a5631' }, geschick: { name: 'Geschick', color: '#6a45d1' },
};
/** level = Rätsel mit Leveln, score = Punktejagd, versus = gegen Computer oder zu zweit */
export type Kind = 'level' | 'score' | 'versus';
export interface Meta {
  id: string; name: string; cat: Cat; kind: Kind; goal: string; rules: string[]; icon: string; also?: string;
  /** Namen der Stufen; leer = keine Auswahl */ diffs?: string[]; /** zu zweit spielbar */ two?: boolean; undo?: boolean; hint?: boolean; hover?: boolean;
  /** Nummer der Stufe, die endlos läuft und Punkte statt Level zählt */ endless?: number;
}
export const DIFFS: Record<Kind, string[]> = { level: ['Leicht', 'Mittel', 'Schwer', 'Experte'], score: [], versus: ['Leicht', 'Mittel', 'Stark', 'Meister'] };
export const diffsOf = (m: Meta) => m.diffs ?? DIFFS[m.kind];
/** Art einer Runde in einer bestimmten Stufe */
export const kindOf = (m: Meta, d: number): Kind => m.endless === d ? 'score' : m.kind;
import { LIST } from './list';
export const GAMES: Meta[] = LIST;
export const byId = new Map(GAMES.map(m => [m.id, m]));
const MODS = import.meta.glob('../games/*.ts');
export const loadGame = async (id: string) => { const f = MODS[`../games/${id}.ts`]; if (!f) throw new Error(`Spiel ${id} fehlt`); return ((await f()) as { default: import('./host').Factory }).default; };
