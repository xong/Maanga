import type { Level, Squad } from './puzzle';
/**
 * Kompakte Textform eines Levels:
 * name|breite|plätze|stufe|palette|zellen (Farbbuchstabe + Anzahl)|eis|schlüssel|spalten
 * Trupp: farbe anzahl, danach h=verdeckt, f<n>=gefroren, k=Schloss, l<id>=Seil; Trupps sind ihrer id nach benannt.
 */
export function encode(l: Level): string {
  let rle = '';
  for (let i = 0; i < l.cells.length;) {
    let j = i; while (l.cells[j] === l.cells[i] && j < l.cells.length) j++;
    rle += (l.cells[i] < 0 ? '.' : l.palette[l.cells[i]]) + (j - i > 1 ? j - i : ''); i = j;
  }
  const cols = l.cols.map(c => c.map(s => `${s.id}:${s.c}:${s.n}${s.hidden ? 'h' : ''}${s.lock ? 'k' : ''}${s.frozen ? 'f' + s.frozen : ''}${s.link !== undefined ? 'l' + s.link : ''}`).join(',')).join(';');
  return [l.name, l.w, l.slots, l.diff, l.palette.join(''), rle, [...l.ice].sort((a, b) => a - b).join(','), l.key, cols].join('|');
}
export function decode(text: string): Level {
  const [name, w, slots, diff, pal, rle, ice, key, cols] = text.split('|');
  const palette = [...pal], cells: number[] = [];
  for (const m of rle.matchAll(/([a-z.])(\d*)/g)) for (let i = 0; i < +(m[2] || 1); i++) cells.push(palette.indexOf(m[1]));
  return {
    name, w: +w, h: cells.length / +w, slots: +slots, diff: +diff, palette, cells,
    ice: ice ? ice.split(',').map(Number) : [], key: +key,
    cols: cols.split(';').map(c => c.split(',').filter(Boolean).map(t => {
      const m = /^(\d+):(\d+):(\d+)(h?)(k?)(?:f(\d+))?(?:l(\d+))?$/.exec(t)!;
      const s: Squad = { id: +m[1], c: +m[2], n: +m[3] };
      if (m[4]) s.hidden = true;
      if (m[5]) s.lock = true;
      if (m[6]) s.frozen = +m[6];
      if (m[7]) s.link = +m[7];
      return s;
    })),
  };
}
