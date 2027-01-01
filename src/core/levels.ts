import data from '../data/levels.json';
import { decode } from './codec';
import { BONUS, CAMPAIGN, dailyNo } from './progress';
import type { Level } from './puzzle';
/** Kampagne und danach die Meisterbilder, die sich ab Level 671 wiederholen. */
export function pictureOf(no: number): Level {
  return decode((data as string[])[no <= CAMPAIGN ? no - 1 : CAMPAIGN + (no - CAMPAIGN - 1) % BONUS]);
}
/** id ist die Levelnummer oder ein Datum für das Tagesbild. */
export const levelFor = (id: string): Level => pictureOf(id.includes('-') ? dailyNo(id) : +id);
