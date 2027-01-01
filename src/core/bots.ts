/**
 * Simulierte Spieler, mit denen die Schwierigkeit eines Levels gemessen wird.
 * Jede Partie bekommt zufällige Vorlieben. Sonst würden die Level nur eine
 * bestimmte Denkweise austricksen und wären für alle anderen leicht.
 */
import { Level, Puzzle } from './puzzle';
import { Rng } from './rng';

interface Taste { free: number; ready: number; wait: number; done: number; noise: number }
const taste = (r: Rng): Taste => ({ free: 1 + r.next() * 3, ready: r.next() * 2.5, wait: r.next() * 2, done: r.next() * .02, noise: .3 + r.next() * 1.5 });

function score(p: Puzzle, t: Taste): number {
  if (p.won) return 1e6;
  const mv = p.moves();
  if (!mv.length) return -1e6;
  let ready = 0;
  for (const c of mv) { const s = p.front(c)!; ready += Math.min(1, p.exposedOf(s.c) / s.n); }
  const waiting = p.slots.reduce((a, s) => a + (s ? s.left / s.squad.n : 0), 0);
  return p.freeSlots() * t.free + ready * t.ready - waiting * t.wait - p.left * t.done;
}
function look(p: Puzzle, depth: number, t: Taste): number {
  if (depth === 0 || p.won) return score(p, t);
  const mv = p.moves();
  if (!mv.length) return -1e6;
  let best = -1e9;
  for (const c of mv) { const q = p.clone(); q.send(c); best = Math.max(best, look(q, depth - 1, t)); }
  return best;
}
/**
 * Spielt eine Partie. depth 0 tippt zufällig, 1 spielt nach Gefühl, ab 2 wird vorausgeplant.
 * Ergebnis: Fortschritt 0 bis 1 bei Niederlage, sonst 1 plus mittlerer Anteil freier Plätze.
 */
export function play(level: Level, depth: number, rng: Rng): number {
  const p = new Puzzle(level, false), total = p.left, t = taste(rng);
  let air = 0, n = 0;
  for (;;) {
    const mv = p.moves();
    if (!mv.length) return p.won ? 1 + air / (n || 1) / p.slots.length : 1 - p.left / total;
    let pick = rng.pick(mv), best = -1e9;
    if (depth > 0 && mv.length > 1) for (const c of mv) {
      const q = p.clone(); q.send(c);
      const v = look(q, depth - 1, t) + rng.next() * t.noise;
      if (v > best) { best = v; pick = c; }
    }
    p.send(pick); air += p.freeSlots(); n++;
  }
}
export function botRate(level: Level, depth: number, runs: number, seed: number): number {
  const rng = new Rng(seed); let won = 0;
  for (let i = 0; i < runs; i++) if (play(level, depth, rng) >= 1) won++;
  return won / runs;
}
