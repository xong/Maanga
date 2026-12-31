/**
 * Baut Level so, dass sie garantiert lösbar sind: Zuerst wird das Bild mit
 * passend zugeschnittenen Trupps einmal komplett abgetragen. Diese Reihenfolge
 * wird dann auf die Spalten verteilt und zur Sicherheit noch einmal nachgespielt.
 */
import { MOTIFS } from '../data/motifs';
import { Level, Puzzle, Squad } from './puzzle';
import { rasterize } from './raster';
import { Rng } from './rng';

export interface Spec {
  size: number; cols: number; slots: number; lo: number; hi: number;
  wait: number; hidden: number; frozen: number; links: number; ice: number; lock: boolean;
  diff: number; style: number;
}

/** Einführung neuer Regeln, zugleich Text der Hinweise im Spiel. */
export const INTRO = { hidden: 11, ice: 21, frozen: 31, link: 46, lock: 61 } as const;

/** Schwierigkeitsverlauf: jedes 5. Level schwer, jedes 10. sehr schwer, danach Erholung. */
export function specFor(no: number): Spec {
  const t = Math.min(1, no / 240), ten = no % 10;
  const diff = no <= 5 ? 0 : ten === 0 ? 3 : ten === 5 ? 2 : ten === 1 || ten === 6 ? 0 : 1;
  const size = no <= 3 ? 14 : no <= 10 ? 16 : no <= 25 ? 18 : no <= 50 ? 20 : no <= 100 ? 22 : no <= 170 ? 24 : 26;
  const on = (from: number, every: number) => no === from || (no > from && no % every === from % every);
  return {
    size, diff, slots: 5,
    cols: no <= 3 ? 3 : diff === 3 && no > 30 ? 5 : no <= 40 ? 3 : 4,
    lo: 8, hi: Math.round(20 + 16 * t),
    wait: [.12, .4, .6, .75][diff],
    hidden: on(INTRO.hidden, 3) ? Math.round(2 + 4 * t + diff) : 0,
    ice: on(INTRO.ice, 4) ? 10 + Math.round(20 * t) : 0,
    frozen: on(INTRO.frozen, 4) ? 2 + Math.round(2 * t) : 0,
    links: on(INTRO.link, 5) ? 1 + Math.round(2 * t) : 0,
    lock: on(INTRO.lock, 6),
    style: no <= 4 ? 0 : no <= 80 ? (diff < 2 && no % 4 === 0 ? 0 : diff === 3 ? 2 : 1) : 1 + (no % 5),
  };
}

function paint(no: number, spec: Spec, rng: Rng): { name: string; grid: string[] } {
  const motif = MOTIFS[(no - 1) % MOTIFS.length], n = spec.size;
  const grid = rasterize(motif.art, n);
  const round = Math.floor((no - 1) / MOTIFS.length);
  const used = new Set(grid);
  const bg = motif.bg[round % motif.bg.length];
  const alt = [...motif.bg, 'c', 's', 'l', 'n', 'e'].find(c => c !== bg && !used.has(c)) ?? 'w';
  if (spec.style > 0) for (let i = 0; i < grid.length; i++) if (grid[i] === '.') {
    const x = i % n, y = Math.floor(i / n), edge = Math.min(x, y, n - 1 - x, n - 1 - y);
    const second = [false, false, (x >> 2) + (y >> 2) & 1, edge < 2, ((x + y) >> 2) & 1, y > n * .62][spec.style];
    grid[i] = second ? alt : bg;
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

export function generate(no: number, seed: number, spec = specFor(no)): Level | null {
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
  const slots = spec.slots - (spec.diff === 0 ? 0 : spec.diff === 1 ? rng.int(2) : no < 15 ? 1 : rng.int(3));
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
    if (free > 2 && closed.length && rng.chance(spec.wait)) {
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
      if (n > e.n && (free <= 2 || !rng.chance(spec.wait))) n = e.n;
      s = { id: seq.length, c: e.c, n };
    }
    seq.push(s);
    sim.inject(s);
  }

  // 2. Auf Spalten verteilen
  const cols: Squad[][] = Array.from({ length: spec.cols }, () => []);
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

  // 3. Besonderheiten, jede wird nur behalten, wenn die Lösung noch aufgeht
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

/** Anteil gewonnener Partien eines Spielers, der nur grob auf passende Farben achtet. */
export function winRate(level: Level, runs: number, seed: number): number {
  const rng = new Rng(seed); let won = 0;
  for (let r = 0; r < runs; r++) {
    const p = new Puzzle(level, false);
    for (;;) {
      const mv = p.moves();
      if (!mv.length) break;
      const good = mv.filter(c => p.exposedOf(p.front(c)!.c) >= Math.min(6, p.front(c)!.n));
      p.send(good.length && rng.chance(.8) ? rng.pick(good) : rng.pick(mv));
    }
    if (p.won) won++;
  }
  return won / runs;
}

const TARGET = [.85, .55, .3, .12];
/** Sucht unter mehreren Startwerten das Level, das der Zielschwierigkeit am nächsten kommt. */
export function best(no: number, tries: number, runs: number): { level: Level; rate: number } {
  const spec = specFor(no); let hit: { level: Level; rate: number } | null = null;
  for (let seed = 1; seed <= tries || !hit; seed++) {
    if (seed > tries + 200) throw new Error('Kein Level für ' + no);
    const level = generate(no, seed, spec);
    if (!level) continue;
    const rate = winRate(level, runs, seed);
    if (!hit || Math.abs(rate - TARGET[spec.diff]) < Math.abs(hit.rate - TARGET[spec.diff])) hit = { level, rate };
    if (Math.abs(hit.rate - TARGET[spec.diff]) < .06) break;
  }
  return hit;
}
