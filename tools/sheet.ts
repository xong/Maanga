/** Kontaktbogen aller Motive als HTML (nur zur Sichtprüfung). */
import { writeFileSync } from 'node:fs';
import { MOTIFS } from '../src/data/motifs';
import { rasterize } from '../src/core/raster';
import { COLORS } from '../src/core/palette';
const size = +(process.argv[2] ?? 22);
const px = 5, from = +(process.argv[3] ?? 0);
writeFileSync('/tmp/sheet.html', '<body style="margin:4px;background:#ccc;font:11px sans-serif;display:grid;grid-template-columns:repeat(10,1fr);gap:4px">' + MOTIFS.slice(from).map(m => {
  const r = rasterize(m.art, size);
  return `<div><svg width=${size * px} height=${size * px} style="background:${COLORS[m.bg[0]].hex}">` + r.map((c, i) => c === '.' ? '' : `<rect x=${i % size * px} y=${Math.floor(i / size) * px} width=${px} height=${px} fill="${COLORS[c].hex}"/>`).join('') + `</svg><br>${m.name}</div>`;
}).join(''));
