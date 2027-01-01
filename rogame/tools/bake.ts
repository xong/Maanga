// Rechnet knifflige Level vor: npx tsx tools/bake.ts unblock|sokoban stufe [anzahl]. Ergebnis nach stdout, eine Zeile je Level.
import { Rng, hash } from '../src/core/rng';
import { pack, tryOne } from '../src/core/unblockgen';
import { makeSokoban, packSoko } from '../src/core/sokogen';
const [kind, ds, ns, sd] = process.argv.slice(2), d = +ds, n = +(ns ?? 120), r = new Rng(hash(kind + d + (sd ?? ''))), out: [number, string][] = [], seen = new Set<string>(), t0 = Date.now();
while (out.length < n * 1.25 && Date.now() - t0 < 100000) {
  if (kind === 'unblock') { const [lo, hi, c] = [[5, 10, 8], [11, 18, 10], [19, 28, 11], [27, 60, 12]][d], q = tryOne(r, lo, hi, c + r.int(3)); if (q) { const s = pack(q.cars, q.pos, q.d); if (!seen.has(s)) { seen.add(s); out.push([q.d, s]); } } }
  else { const q = makeSokoban(r, d, [6, 14, 10, 7][d], [6000, 12000, 16000, 22000][d]); if (q && q.score >= [8, 18, 30, 42][d]) { const s = packSoko(q); if (!seen.has(s)) { seen.add(s); out.push([q.score, s]); } } }
}
out.sort((a, b) => a[0] - b[0]); const cut = out.slice(-n); console.error(kind, d, out.length, 'gefunden,', cut[0]?.[0], 'bis', cut[cut.length - 1]?.[0], Math.round((Date.now() - t0) / 1000) + 's'); console.log(cut.map(x => x[1]).join('\n'));
