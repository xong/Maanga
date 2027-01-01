import { describe, expect, it } from 'vitest';
import data from '../src/data/levels.json';
import { decode, encode } from '../src/core/codec';
import { generate } from '../src/core/generator';
import { botRate } from '../src/core/bots';
import { Level, Puzzle } from '../src/core/puzzle';
import { MOTIFS, motifFor, pageName } from '../src/data/motifs';
import { fresh, parse } from '../src/core/save';
import { current, dailyNo, starsFor } from '../src/core/progress';
import { levelFor } from '../src/core/levels';

const levels = (data as string[]).map(decode);
/** Die Trupp-ids sind die Lösungsreihenfolge des Generators. */
function solve(l: Level): Puzzle {
  const p = new Puzzle(l, false);
  l.cols.flat().sort((a, b) => a.id - b.id).forEach(s => {
    if (p.taken.has(s.id)) return;
    const col = l.cols.findIndex(c => c.includes(s));
    expect(p.front(col)?.id).toBe(s.id); expect(p.blocked(col)).toBeNull(); p.send(col);
  });
  return p;
}
const tiny = (cells: number[], cols: Level['cols'], extra: Partial<Level> = {}): Level => ({ name: 't', w: 3, h: 3, palette: ['r', 'b'], cells, ice: [], key: -1, cols, slots: 2, diff: 0, ...extra });

describe('Kampagne', () => {
  it('hat 490 und 180 weitere lösbare Level mit stimmigen Truppgrößen', () => {
    expect(levels.length).toBe(670);
    for (const l of levels) {
      l.palette.forEach((_, c) => {
        const need = l.cells.filter(v => v === c).length + l.ice.filter(i => l.cells[i] === c).length;
        expect(l.cols.flat().filter(s => s.c === c).reduce((a, s) => a + s.n, 0)).toBe(need);
      });
      expect(solve(l).won).toBe(true);
    }
  });
  it('fordert vorausplanende Testspieler', () => {
    const rate = (d: number) => { const l = levels.filter((v, i) => i > 30 && v.diff === d).slice(0, 12); return l.reduce((a, v, i) => a + botRate(v, 2, 6, i), 0) / l.length; };
    expect(rate(1)).toBeLessThan(.85); expect(rate(2)).toBeLessThan(.5); expect(rate(3)).toBeLessThan(.25);
  }, 60000);
  it('übersteht Kodieren und Dekodieren', () => { for (const t of data as string[]) expect(encode(decode(t))).toBe(t); });
  it('erzeugt Endloslevel und Tagesbilder lösbar', () => {
    for (const id of ['491', '671', '5000', '2027-01-01', '2027-02-28']) expect(solve(levelFor(id)).won).toBe(true);
    expect(dailyNo('2027-01-01')).not.toBe(dailyNo('2027-01-02'));
    expect(encode(generate(99, 3)!)).toBe(encode(generate(99, 3)!));
  });
});
it('Album und Kampagne nennen dieselben Motive', () => {
  expect(MOTIFS.length).toBe(180); expect(new Set(MOTIFS.map(m => m.name)).size).toBe(180);
  levels.forEach((l, i) => expect(l.name).toBe(motifFor(i + 1).motif.name));
  const pages = Array.from({ length: 49 }, (_, i) => pageName(i));
  expect(new Set(pages).size).toBe(49); expect([pages[0], pages[24], pages[48]]).toEqual(['Obstgarten', 'Unter Wasser', 'Musikzimmer III']);
});
describe('Regeln', () => {
  const ring = [0, 0, 0, 0, 1, 0, 0, 0, 0];
  it('lässt eingeschlossene Farben warten und räumt danach auf', () => {
    const p = new Puzzle(tiny(ring, [[{ id: 0, c: 1, n: 1 }], [{ id: 1, c: 0, n: 8 }]]));
    expect(p.send(0)).toHaveLength(0); expect(p.freeSlots()).toBe(1);
    expect(p.send(1)).toHaveLength(9); expect(p.won).toBe(true);
  });
  it('erkennt, wenn nichts mehr geht, und nimmt Züge zurück', () => {
    const p = new Puzzle(tiny(ring, [[{ id: 0, c: 1, n: 1 }, { id: 1, c: 0, n: 8 }]], { slots: 1 }));
    p.send(0); expect(p.stuck).toBe(true);
    expect(p.undo()).toBe(true); expect(p.stuck).toBe(false); expect(p.queue(0)).toHaveLength(2);
    p.send(0); p.addSlot(); expect(p.stuck).toBe(false); p.send(0); expect(p.won).toBe(true);
  });
  it('Flugameisen holen von innen, Greifer von hinten', () => {
    const p = new Puzzle(tiny(ring, [[{ id: 0, c: 1, n: 1 }, { id: 1, c: 0, n: 8 }]], { slots: 1 }));
    p.send(0); expect(p.fly(0)).toHaveLength(1); expect(p.freeSlots()).toBe(1);
    const q = new Puzzle(tiny(ring, [[{ id: 0, c: 1, n: 1 }, { id: 1, c: 0, n: 8 }]]));
    expect(q.grab(1)).toHaveLength(8); expect(q.front(0)?.id).toBe(0); q.send(0); expect(q.won).toBe(true);
  });
  it('Eis zählt doppelt, Schloss, Frost und Seil sperren', () => {
    const p = new Puzzle(tiny(ring, [[{ id: 0, c: 0, n: 9 }], [{ id: 1, c: 1, n: 1, lock: true }]], { ice: [0], key: 8 }));
    expect(p.blocked(1)).toBe('locked'); p.send(0); expect(p.blocked(1)).toBeNull();
    const f = new Puzzle(tiny(ring, [[{ id: 0, c: 0, n: 8 }], [{ id: 1, c: 1, n: 1, frozen: 1 }]]));
    expect(f.blocked(1)).toBe('frozen'); f.send(0); expect(f.blocked(1)).toBeNull();
    const l = new Puzzle(tiny(ring, [[{ id: 0, c: 0, n: 8, link: 1 }], [{ id: 1, c: 1, n: 1, link: 0 }]]));
    l.send(1); expect(l.won).toBe(true);
  });
  it('Wege führen nur über freie Felder', () => {
    for (const l of levels.filter((_, i) => i % 30 === 7)) {
      const p = new Puzzle(l), hp = p.hp.slice();
      for (let k = 0; k < 90 && p.moves().length; k++) for (const b of p.send(p.moves()[k % p.moves().length])) {
        for (const q of b.path.slice(0, -1)) { const c = p.unpad(q); if (c >= 0) expect(hp[c]).toBe(0); }
        hp[b.cell]--;
      }
    }
  });
});
it('Spielstand: ungültige Daten werden verworfen, alte ergänzt', () => {
  expect(parse('kaputt')).toBeNull(); expect(parse('{"v":2}')).toBeNull();
  const s = fresh(); s.stars[1] = 3; expect(current(parse(JSON.stringify(s))!)).toBe(2);
  expect([starsFor(0, 0), starsFor(1, 0), starsFor(1, 2)]).toEqual([3, 2, 1]);
});
