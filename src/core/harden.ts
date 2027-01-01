/**
 * Macht ein lösbares Level gezielt schwerer: Trupps werden so umsortiert, dass
 * naheliegende Züge in die Enge führen. Eine nachgespielte Musterlösung bleibt
 * dabei immer erhalten, die Trupp-ids sind deren Reihenfolge.
 */
import { play } from './bots';
import { Level, Puzzle, Squad } from './puzzle';
import { Rng } from './rng';

interface Plan { order: Squad[]; col: number[] }   // col[i] gehört zu order[i]
export function build(base: Level, p: Plan): Level {
  const cols: Squad[][] = base.cols.map(() => []);
  p.order.forEach((s, i) => cols[p.col[i]].push({ id: i, c: s.c, n: s.n }));
  return { ...base, cols };
}
function solvable(l: Level, p: Plan): boolean {
  if (l.cols.some(c => !c.length)) return false;
  const z = new Puzzle(l, false);
  for (const c of p.col) { if (z.blocked(c)) return false; z.send(c); }
  return z.won;
}
type Mix = readonly [depth: number, runs: number][];
/** Kleiner ist schwerer: verlorene Partien zählen mit ihrem Fortschritt, gewonnene über 1. */
function ease(l: Level, mix: Mix, rng: Rng, limit = Infinity): number {
  const total = mix.reduce((a, m) => a + m[1], 0);
  let sum = 0;
  for (const [depth, runs] of mix) for (let i = 0; i < runs; i++) {
    sum += play(l, depth, rng);
    // Sobald das bisher beste Ergebnis nicht mehr erreichbar ist, lohnt kein weiteres Spiel.
    if (sum > limit * total) return sum / total;
  }
  return sum / total;
}
/** Drei Runden: gegen zufälliges Tippen, gegen Spielen nach Gefühl, gegen Vorausplanen. */
const ROUNDS: Mix[] = [[[0, 24]], [[1, 6], [0, 8]], [[2, 4], [1, 2], [0, 6]]];
const REFRESH = 40;
/** Je Stufe, ab welchem Wert eine Runde als geschafft gilt. */
const AIM: number[][] = [[1, 1.3, 1.5], [.5, .68, .78], [.42, .52, .6], [.35, .42, .45]];
export function harden(level: Level, rng: Rng, steps: number, diff: number, strict = true): Level | null {
  const cols = level.cols.length;
  const order = level.cols.flat().sort((a, b) => a.id - b.id);
  let plan: Plan = { order, col: order.map(s => level.cols.findIndex(c => c.includes(s))) };
  let best = build(level, plan);
  const mutate = (): { l: Level; next: Plan } | null => {
    const next: Plan = { order: [...plan.order], col: [...plan.col] };
    for (let m = rng.range(1, 3); m > 0; m--) {
      const i = rng.int(next.order.length);
      const roll = rng.next();
      if (roll < .4) next.col[i] = rng.int(cols);
      else if (roll < .6) {
        // Ameisen zwischen zwei Trupps gleicher Farbe verschieben: So bleiben eher Reste im Nest sitzen.
        const a = next.order[i], same = next.order.map((_, j) => j).filter(j => j !== i && next.order[j].c === a.c);
        if (!same.length) continue;
        const j = rng.pick(same), b = next.order[j], d = rng.range(1, 8);
        if (b.n - d < 4 || a.n + d > 40) continue;
        next.order[i] = { ...a, n: a.n + d }; next.order[j] = { ...b, n: b.n - d };
      }
      else {
        const j = Math.max(0, Math.min(next.order.length - 1, i + rng.range(-9, 9)));
        const [s] = next.order.splice(i, 1), [c] = next.col.splice(i, 1);
        next.order.splice(j, 0, s); next.col.splice(j, 0, c);
      }
    }
    const len = next.col.reduce((a, c) => { a[c]++; return a; }, new Array<number>(cols).fill(0));
    if (Math.max(...len) - Math.min(...len) > 3) return null;
    const l = build(level, next);
    return solvable(l, next) ? { l, next } : null;
  };
  for (let r = 0; r < ROUNDS.length; r++) {
    // Alle Kandidaten treten gegen dieselben Partien an, das macht den Vergleich rauschfrei.
    // Regelmäßig neue Partien verhindern, dass nur gegen diese wenigen optimiert wird.
    let games = rng.int(1e9), value = ease(best, ROUNDS[r], new Rng(games)), met = 0;
    for (let k = 1; k <= steps && met < 2; k++) {
      if (k % REFRESH === 0 || value <= AIM[diff][r]) {
        games = rng.int(1e9); value = ease(best, ROUNDS[r], new Rng(games));
        // Erst wenn das Ziel auch gegen frische Partien hält, ist die Runde geschafft.
        met = value <= AIM[diff][r] ? met + 1 : 0;
      }
      const m = mutate(); if (!m) continue;
      const v = ease(m.l, ROUNDS[r], new Rng(games), value);
      if (v <= value) { plan = m.next; best = m.l; value = v; }
    }
    // Zu gutmütige Grundlage: lieber mit anderem Startwert neu beginnen.
    if (strict && diff > 0 && r === 0 && value > .85) return null;
  }
  return best;
}
