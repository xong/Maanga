import data from '../data/levels.json';
import { decode } from './codec';
import { best, specFor } from './generator';
import { generate, winRate } from './generator';
import { CAMPAIGN, dailyNo } from './progress';
import type { Level } from './puzzle';
const cache = new Map<string, Level>();
/** id ist die Levelnummer oder ein Datum für das Tagesbild. */
export function levelFor(id: string): Level {
  let l = cache.get(id);
  if (l) return l;
  if (id.includes('-')) {
    // Tagesbild: mittlere Schwierigkeit, alle Regeln möglich
    const no = dailyNo(id), spec = { ...specFor(100 + Number(id.slice(-2))), diff: 1, size: 22 };
    let hit: { l: Level; e: number } | null = null;
    for (let seed = 1, ok = 0; ok < 5 && seed < 300; seed++) {
      const c = generate(no, seed, spec); if (!c) continue;
      ok++; const e = Math.abs(winRate(c, 6, seed) - .5); if (!hit || e < hit.e) hit = { l: c, e };
    }
    l = hit!.l;
  } else { const n = +id; l = n <= CAMPAIGN ? decode((data as string[])[n - 1]) : best(n, 5, 6).level; }
  if (cache.size > 12) cache.clear();
  cache.set(id, l);
  return l;
}
/** Nur das fertige Bild, ohne Level zu erzeugen (Album). */
export const pictureOf = (n: number): Level => decode((data as string[])[n - 1]);
