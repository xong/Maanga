import type { Factory, Game } from '../core/host';
import { C, Grid, circ, line, nb, poly, rect, rr, txt } from '../core/draw';
import { sfx, buzz } from '../core/audio';
const NUM = ['', '#2b6cdf', '#178a5a', '#d8402f', '#5b3bb5', '#a34a12', '#0f8f9c', '#333', '#777'];
/** Sichere und verminte Nachbarn aus offenen Zahlen ableiten (Einzelregel, Teilmengenregel, Restzahl). */
function deduce(W: number, H: number, near: number[][], open: boolean[], num: number[], mk: (0 | 1 | 2)[], total: number): boolean {
  let ch = false; type E = { s: Set<number>; k: number }; const eq: E[] = [];
  for (let i = 0; i < W * H; i++) if (open[i] && num[i] > 0) { const s = near[i].filter(j => !open[j] && !mk[j]), k = num[i] - near[i].filter(j => mk[j] === 1).length; if (s.length) eq.push({ s: new Set(s), k }); }
  const use = (e: E) => { if (e.k === 0) { e.s.forEach(j => { mk[j] = 2; }); return true; } if (e.k === e.s.size) { e.s.forEach(j => { mk[j] = 1; }); return true; } return false; };
  for (const e of eq) if ([...e.s].every(j => !mk[j]) && use(e)) ch = true; if (ch) return true;
  for (const a of eq) for (const b of eq) if (a !== b && a.s.size < b.s.size && [...a.s].every(j => b.s.has(j)) && use({ s: new Set([...b.s].filter(j => !a.s.has(j))), k: b.k - a.k })) return true;
  for (const a of eq) for (const b of eq) { if (a === b) continue; const only = [...a.s].filter(j => !b.s.has(j)); if (only.length && only.length < a.s.size && a.k - b.k === only.length) { only.forEach(j => { mk[j] = 1; }); b.s.forEach(j => { if (!a.s.has(j)) mk[j] = 2; }); return true; } }
  const rest = [...Array(W * H).keys()].filter(j => !open[j] && !mk[j]), left = total - mk.filter(x => x === 1).length; if (rest.length && (left === 0 || left === rest.length)) { rest.forEach(j => { mk[j] = left ? 1 : 2; }); return true; }
  return false;
}
const f: Factory = c => {
  const r = c.rng, [W, H, M] = [[8, 11, 13], [10, 14, 25], [11, 16, 36], [12, 18, 48]][c.diff], N = W * H, near = Array.from({ length: N }, (_, i) => nb(i, W, H, true)), st = Math.floor(H / 2) * W + Math.floor(W / 2), safe = new Set([st, ...near[st]]);
  let mine: boolean[] = [], num: number[] = []; const calc = () => { num = mine.map((m, i) => m ? -1 : near[i].filter(j => mine[j]).length); };
  const flood = (o: boolean[], i: number): number => { let k = 0; const q = [i]; while (q.length) { const x = q.pop()!; if (o[x]) continue; o[x] = true; k++; if (num[x] === 0) q.push(...near[x].filter(j => !o[j])); } return k; };
  for (let t = 0; t < 30; t++) {
    mine = new Array(N).fill(false); r.shuffle([...Array(N).keys()].filter(i => !safe.has(i))).slice(0, M).forEach(i => { mine[i] = true; }); let ok = false;
    // Bleibt die Logik stecken, wandert eine Mine vom Rand des offenen Gebiets ins Unbekannte
    for (let g = 0; g < 250 && !ok; g++) { calc(); const o = new Array(N).fill(false), mk: (0 | 1 | 2)[] = new Array(N).fill(0); flood(o, st); while (deduce(W, H, near, o, num, mk, M)) mk.forEach((m, i) => { if (m === 2 && !o[i]) flood(o, i); });
      if (o.filter(Boolean).length === N - M) { ok = true; break; } const un = [...Array(N).keys()].filter(i => !o[i] && !mk[i]), fr = un.filter(i => near[i].some(j => o[j])), a = r.shuffle(fr.filter(i => mine[i]))[0] ?? r.shuffle(un.filter(i => mine[i]))[0], b = r.shuffle([...Array(N).keys()].filter(i => !mine[i] && !safe.has(i) && (!o[i] || g % 3 === 2)))[0]; if (a === undefined || b === undefined) break; mine[a] = false; mine[b] = true; }
    if (ok) break;
  }
  calc(); let open: boolean[] = new Array(N).fill(false), flag: boolean[] = new Array(N).fill(false), boom = -1, mode = false, press = -1, held = false, tok = 0; const gr = new Grid(W, H); flood(open, st);
  const stat = () => c.status(`${M - flag.filter(Boolean).length} Minen übrig`);
  const reveal = (i: number) => { if (open[i] || flag[i]) return; if (mine[i]) { boom = i; sfx.boom(); buzz(80); c.burst(gr.cx(i), gr.cy(i), C.red, 26); c.fail('Das war eine Mine.'); return; } const k = flood(open, i); k > 4 ? sfx.good() : sfx.put(); c.changed(); if (open.filter(Boolean).length === N - M) { mine.forEach((m, j) => { if (m) flag[j] = true; }); stat(); c.win(); } };
  const tap = (i: number, alt: boolean) => {
    if (open[i]) { if (num[i] > 0 && near[i].filter(j => flag[j]).length === num[i]) { const q = near[i].filter(j => !open[j] && !flag[j]); if (q.length) { c.commit(); for (const j of q) { if (c.ended) return; reveal(j); } } } return; }
    if (alt) { c.commit(); flag[i] = !flag[i]; sfx.put(); buzz(15); stat(); } else if (flag[i]) c.say('Hier steckt eine Fahne.'); else { c.commit(); reveal(i); } };
  const G: Game = {
    start: stat, state: () => ({ o: open, f: flag }), load: s => { open = s.o; flag = s.f; stat(); }, layout: () => { gr.fit(6, 2, c.w - 12, c.h - 8, 52); },
    down: (x, y) => { press = gr.at(x, y); held = false; const t = ++tok; if (press >= 0) c.after(330, () => { if (t === tok && press >= 0 && !open[press]) { held = true; tap(press, !mode); } }); },
    move: (x, y) => { if (press >= 0 && gr.at(x, y) !== press) press = -1; }, up: () => { tok++; if (press >= 0 && !held) tap(press, mode); press = -1; },
    hint: () => { const w = flag.findIndex((x, i) => x && !mine[i]); c.commit(); if (w >= 0) { flag[w] = false; stat(); return true; } const mk: (0 | 1 | 2)[] = new Array(N).fill(0); while (!mk.includes(2) && deduce(W, H, near, open, num, mk, M)); const i = mk.indexOf(2) >= 0 ? mk.indexOf(2) : open.findIndex((o, j) => !o && !mine[j]); if (i < 0) return false; c.burst(gr.cx(i), gr.cy(i), C.green); reveal(i); return true; },
    tools: () => [{ icon: 'flag', label: 'Fahne', active: mode, on: () => { mode = !mode; sfx.tap(); } }],
    draw: () => { const s = gr.s; for (let i = 0; i < N; i++) { const x = gr.px(i), y = gr.py(i), a = x + s / 2, e = y + s / 2;
      if (open[i]) { rect(x + .5, y + .5, s - 1, s - 1, C.paper); if (num[i] > 0) txt(num[i], a, e, s * .6, C.dark ? ['', '#7fb0ff', '#5fd39a', '#ff8273', '#b79bff', '#f0a06a', '#5fd6e2', '#eee', '#bbb'][num[i]] : NUM[num[i]], { w: 780 }); }
      else { rr(x + 1, y + 1, s - 2, s - 2, s * .16, i === press ? C.sel : C.dark ? '#35505d' : '#9fb9c6'); rr(x + 1, y + 1, s - 2, s - 5, s * .16, i === press ? C.sel : C.dark ? '#40606f' : '#b5cad4'); }
      if (c.ended && mine[i] && !flag[i]) { if (i === boom) rect(x, y, s, s, C.red); circ(a, e, s * .24, '#16262e'); for (let k = 0; k < 4; k++) { const q = k * Math.PI / 4, d = s * .34; line(a - Math.cos(q) * d, e - Math.sin(q) * d, a + Math.cos(q) * d, e + Math.sin(q) * d, '#16262e', 2); } }
      if (flag[i]) { line(a - s * .12, e - s * .28, a - s * .12, e + s * .28, '#16262e', 2); poly([a - s * .12, e - s * .3, a + s * .26, e - s * .13, a - s * .12, e + s * .04], C.red); if (boom >= 0 && !mine[i]) line(x + 4, y + 4, x + s - 4, y + s - 4, C.ink, 2); } } },
  };
  return G;
};
export default f;
