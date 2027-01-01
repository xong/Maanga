/**
 * Baut Level so, dass sie garantiert lösbar sind: Zuerst wird das Bild mit
 * passend zugeschnittenen Trupps einmal komplett abgetragen. Diese Reihenfolge
 * wird dann auf die Spalten verteilt und zur Sicherheit noch einmal nachgespielt.
 */
import { botRate } from './bots';
import { harden } from './harden';
import { motifFor } from '../data/motifs';
import { Level, Puzzle, Squad } from './puzzle';
import { rasterize } from './raster';
import { Rng } from './rng';

export interface Spec {
  size: number; cols: number; slots: number; lo: number; hi: number;
  wait: number; hidden: number; frozen: number; links: number; ice: number; lock: boolean;
  diff: number; style: number;
  /** Schattenrand für flache Motive, gibt dem Bild Tiefe und mehr Farben. */
  shade?: boolean;
  /** Farben im Hintergrundmuster und Kantenlänge seiner Felder. */
  mosaic?: number; tile?: number;
  /** So viele Plätze lässt die Musterlösung beim Parken frei; kleiner ist enger. */
  tight?: number;
}

/** Einführung neuer Regeln, zugleich Text der Hinweise im Spiel. */
export const INTRO = { hidden: 8, ice: 13, frozen: 18, link: 24, lock: 32 } as const;

/**
 * Schwierigkeitsverlauf: Nach kurzer Einführung ist schon „Mittel“ nur mit Planung zu schaffen.
 * Jedes 5. Level ist schwer, jedes 10. sehr schwer, danach folgt ein etwas leichteres.
 */
export function specFor(no: number): Spec {
  const t = Math.min(1, no / 200), ten = no % 10;
  const diff = no <= 3 ? 0 : no === 5 ? 1 : no === 10 ? 2 : ten === 0 ? 3 : ten === 5 ? 2 : 1;
  const size = no <= 2 ? 14 : no <= 6 ? 16 : no <= 12 ? 18 : no <= 25 ? 20 : no <= 60 ? 22 : no <= 150 ? 24 : 26;
  const on = (from: number, every: number) => no === from || (no > from && no % every === from % every);
  return {
    size, diff,
    slots: no <= 5 ? 5 : no <= 20 ? 4 : 3 + no % 3,
    cols: no <= 5 ? 3 : 3 + (no >> 1) % 3 - (no < 30 && (no >> 1) % 3 === 2 ? 1 : 0),
    lo: 8, hi: Math.round(18 + 10 * t), wait: no <= 3 ? .1 : .9, tight: no <= 3 ? 2 : 1,
    hidden: on(INTRO.hidden, 3) ? Math.round(2 + 4 * t + diff) : 0,
    ice: on(INTRO.ice, 4) ? 10 + Math.round(20 * t) : 0,
    frozen: on(INTRO.frozen, 4) ? 2 + Math.round(2 * t) : 0,
    links: on(INTRO.link, 5) ? 1 + Math.round(2 * t) : 0,
    lock: on(INTRO.lock, 6),
    style: no <= 2 ? 0 : no < 12 ? 1 : 1 + no % 6,
    shade: no >= 8,
  };
}

/** Dunklere oder hellere Nachbarfarbe für den Schattenrand. */
const TONE: Record<string, string> = { r: 'm', o: 'r', y: 'o', g: 'd', d: 'n', b: 'n', s: 'b', n: 'k', v: 'n', p: 'm', m: 'v', t: 'z', z: 'k', e: 'n', a: 'd', c: 't', l: 'g', w: 'e', k: 'n' };

function paint(no: number, spec: Spec, rng: Rng): { name: string; grid: string[] } {
  const { motif, round } = motifFor(no), n = spec.size;
  const grid = rasterize(motif.art, n);
  const used = new Set(grid);
  const bg = motif.bg[round % motif.bg.length];
  if (spec.shade && used.size < 8) {
    // Große Flächen bekommen unten rechts einen Schatten, bis genug Farben im Bild sind.
    const count = (c: string) => grid.reduce((a, g) => a + (g === c ? 1 : 0), 0);
    const src = [...grid];
    for (const c of [...used].filter(c => c !== '.').sort((a, b) => count(b) - count(a)).slice(0, 8 - used.size)) {
      const tone = TONE[c]; if (used.has(tone) || count(c) < 24) continue;
      const shade = src.map((g, i) => {
        if (g !== c) return false;
        const x = i % n, y = Math.floor(i / n);
        return [1, 2, 3].some(k => x + k >= n || y + k >= n || src[i + k * n + k] !== c);
      });
      const hit = shade.filter(Boolean).length;
      if (hit < 6 || hit > count(c) * .6) continue;
      used.add(tone); shade.forEach((v, i) => { if (v) grid[i] = tone; });
    }
  }
  if (spec.style > 0) {
    const pool = [...new Set([bg, ...motif.bg, 'c', 's', 'l', 'n', 'e', 'p', 't'])].filter(c => c === bg || !used.has(c));
    // Mosaike mit vielen kleinen Feldern verzahnen die Farben und sind deshalb schwerer als Flächen.
    const many = Math.min(pool.length, spec.mosaic ?? 2), k = spec.tile ?? 4;
    for (let i = 0; i < grid.length; i++) if (grid[i] === '.') {
      const x = i % n, y = Math.floor(i / n), u = Math.floor(x / k), v = Math.floor(y / k);
      const at = [0, 0, u + v, Math.floor((x + y) / k), u + 2 * v, (u ^ v) + v, u * v + u][spec.style] ?? 0;
      grid[i] = pool[at % many];
    }
  }
  // Winzige Farbflecken gehen in der häufigsten Nachbarfarbe auf.
  for (const c of new Set(grid)) {
    if (c === '.' || grid.filter(g => g === c).length >= 3) continue;
    grid.forEach((g, i) => {
      if (g !== c) return;
      const nb = [i - 1, i + 1, i - n, i + n].map(j => grid[j]).filter(v => v && v !== '.' && v !== c);
      grid[i] = nb.length ? rng.pick(nb) : '.';
    });
  }
  return { name: motif.name, grid };
}

export function generate(no: number, seed: number, spec = specFor(no), steps = 0, strict = true): Level | null {
  const rng = new Rng(no * 7919 + seed * 104729);
  const { name, grid } = paint(no, spec, rng);
  const palette = [...new Set(grid)].filter(c => c !== '.');
  const cells = grid.map(c => palette.indexOf(c));
  const solid = cells.map((c, i) => c < 0 ? -1 : i).filter(i => i >= 0);
  const ice: number[] = [];
  if (spec.ice) {
    // Eis liegt als zusammenhängende Fläche im Bild.
    const center = rng.pick(solid), n = spec.size;
    const d = (i: number) => (i % n - center % n) ** 2 + (Math.floor(i / n) - Math.floor(center / n)) ** 2;
    ice.push(...[...solid].sort((a, b) => d(a) - d(b) || a - b).slice(0, spec.ice));
  }
  // Weniger Nestplätze sind der stärkste Hebel für die Schwierigkeit.
  const slots = no < 12 ? spec.slots : rng.range(3, 4), width = no < 12 ? spec.cols : rng.chance(.8) ? 3 : 4;
  const base: Level = { name, w: spec.size, h: spec.size, palette, cells, ice, key: -1, cols: [], slots, diff: spec.diff };

  // 1. Lösung konstruieren
  const sim = new Puzzle(base, false), seq: Squad[] = [];
  while (!sim.won) {
    if (seq.length > 90) return null;
    const need = palette.map((_, c) => {
      let v = 0;
      for (let i = 0; i < cells.length; i++) if (cells[i] === c) v += sim.hp[i];
      for (const a of sim.slots) if (a?.squad.c === c) v -= a.left;
      return v;
    });
    const free = sim.freeSlots(), open = need.map((_, c) => c).filter(c => need[c] > 0);
    const size = (c: number) => { const n = rng.range(spec.lo, spec.hi); return need[c] - n < spec.lo ? need[c] : n; };
    const closed = open.filter(c => sim.exposedOf(c) === 0);
    let s: Squad;
    if (free > (spec.tight ?? 2) && closed.length && rng.chance(spec.wait)) {
      const c = rng.pick(closed);
      s = { id: seq.length, c, n: Math.min(size(c), spec.hi) };
    } else {
      const eats = open.map(c => {
        const t = sim.clone(), all = { id: 999, c, n: need[c] };
        t.inject(all);
        return { c, n: need[c] - (t.slots.find(a => a?.squad.id === 999)?.left ?? 0) };
      }).filter(e => e.n > 0);
      if (!eats.length) return null;
      const good = eats.filter(e => e.n >= Math.min(spec.lo, need[e.c]));
      const e = good.length ? rng.pick(good) : eats.reduce((a, b) => b.n > a.n ? b : a);
      let n = Math.min(size(e.c), spec.hi + spec.lo);
      if (n > e.n && (free <= (spec.tight ?? 2) || !rng.chance(spec.wait))) n = e.n;
      s = { id: seq.length, c: e.c, n };
    }
    seq.push(s);
    sim.inject(s);
  }

  // 2. Auf Spalten verteilen
  const cols: Squad[][] = Array.from({ length: width }, () => []);
  const colOf: number[] = [];
  for (const s of seq) {
    const min = Math.min(...cols.map(c => c.length));
    const k = rng.pick(cols.map((_, i) => i).filter(i => cols[i].length <= min + 2));
    cols[k].push(s); colOf.push(k);
  }
  const level: Level = { ...base, cols };
  const replay = (onBite?: (cell: number, step: number) => void): boolean => {
    const p = new Puzzle(level, !!onBite);
    for (let i = 0; i < seq.length; i++) {
      if (p.taken.has(i)) continue;
      if (p.front(colOf[i])?.id !== i || p.blocked(colOf[i])) return false;
      p.send(colOf[i]).forEach(b => { if (b.gone) onBite?.(b.cell, i); });
    }
    return p.won;
  };
  if (!replay()) return null;

  // 3. Umsortieren, bis auch vorausplanende Testspieler scheitern
  if (steps > 0) {
    const hard = harden(level, rng, steps, spec.diff, strict);
    if (!hard) return null;
    level.cols = hard.cols;
    seq.splice(0, seq.length, ...hard.cols.flat().sort((a, b) => a.id - b.id));
    seq.forEach((s, i) => { colOf[i] = hard.cols.findIndex(c => c.includes(s)); });
    cols.splice(0, cols.length, ...hard.cols);
    if (!replay()) return null;
  }

  // 4. Besonderheiten, jede wird nur behalten, wenn die Lösung noch aufgeht
  const tryOut = (apply: () => void, revert: () => void): boolean => { apply(); if (replay()) return true; revert(); return false; };
  const plain = () => rng.shuffle(seq.filter(s => !s.hidden && !s.frozen && s.link === undefined && !s.lock));
  let links = spec.links;
  for (const a of plain()) {
    if (!links) break;
    const b = seq[a.id + 1];
    if (!b || a.id < 2 || a.link !== undefined || b.link !== undefined || colOf[a.id] === colOf[b.id]) continue;
    // Nur nebeneinanderliegende Spalten, damit das Seil gut sichtbar ist.
    if (Math.abs(colOf[a.id] - colOf[b.id]) !== 1) continue;
    if (tryOut(() => { a.link = b.id; b.link = a.id; }, () => { delete a.link; delete b.link; })) links--;
  }
  if (links === spec.links && links > 0) return null;
  if (spec.lock) {
    const when = new Map<number, number>();
    replay((cell, step) => when.set(cell, step));
    const target = plain().find(s => s.id > seq.length * .35 && s.id < seq.length * .85);
    const keys = target ? solid.filter(i => when.get(i)! < target.id && when.get(i)! > target.id * .4) : [];
    if (!target || !keys.length) return null;
    level.key = rng.pick(keys);
    if (!tryOut(() => { target.lock = true; }, () => { delete target.lock; })) return null;
  }
  plain().filter(s => s.id > 3).slice(0, spec.frozen).forEach(s => { s.frozen = Math.max(2, s.id - rng.int(3)); });
  const fronts = new Set(cols.map(c => c[0]?.id));
  plain().filter(s => !fronts.has(s.id)).slice(0, spec.hidden).forEach(s => { s.hidden = true; });
  return replay() ? level : null;
}

/** Höchstens so oft sollen Testspieler gewinnen: blindes Tippen, Spielen nach Gefühl, zwei Züge Planung. */
type Rates = [number, number, number];
const GOAL: Rates[] = [[1, 1, 1], [.05, .35, .6], [.02, .15, .3], [.01, .05, .08]];
const EARLY: Rates = [.25, .6, .95];
export interface Rated { level: Level; r: Rates; }
/** Abstand vom Ziel. Zu leicht zählt voll, zu schwer für die Stufe nur halb: lösbar sind alle. */
export function miss(no: number, r: number[], spec = specFor(no)): number {
  const goal = spec.diff === 1 && no < 12 ? EARLY : GOAL[spec.diff];
  const off = (i: number) => r[i] > goal[i] ? r[i] - goal[i] : (goal[i] - r[i]) / 2;
  return 3 * Math.max(0, r[0] - goal[0]) + off(1) + 2 * off(2);
}
/** Sucht unter mehreren Startwerten das Level, das der Zielschwierigkeit am nächsten kommt. */
export function best(no: number, seconds: number, from = 1, spec = specFor(no)): Rated {
  const start = Date.now();
  let hit: Rated | null = null, err = 99;
  for (let seed = from; !hit || Date.now() - start < seconds * 1000; seed++) {
    if (seed > from + 600) { if (hit) break; throw new Error('Kein Level für ' + no); }
    const level = generate(no, seed, spec, spec.diff === 0 ? 0 : 1200, !!hit || seed < from + 20);
    if (!level) continue;
    const r: Rates = [botRate(level, 0, 120, seed), botRate(level, 1, 24, seed), botRate(level, 2, 12, seed)];
    const e = miss(no, r, spec);
    if (e < err) { err = e; hit = { level, r }; }
    if (spec.diff === 0 || err < .22) break;
  }
  // Die angezeigte Stufe richtet sich nach der Messung, nicht nach dem Wunsch.
  const { level, r } = hit!;
  level.diff = r[2] <= .17 && r[0] < .05 ? 3 : r[2] <= .42 ? 2 : r[1] >= .8 && r[2] >= .9 ? 0 : 1;
  return hit!;
}
