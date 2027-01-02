import type { Factory, Game } from '../core/host';
import { C, Grid, PAL, clamp, g, poly, rect, rr, shade } from '../core/draw';
import { sfx } from '../core/audio';
import { encode, explore, occ, unpack } from '../core/unblockgen';
import { PARK } from '../data/levels';
const f: Factory = c => {
  const L = PARK[c.diff], { cars, pos: init, d: min } = unpack(L[(c.level - 1) % L.length]), flip = Math.floor((c.level - 1) / L.length) % 2 === 1, gr = new Grid(6, 6); let info: ReturnType<typeof explore> = null;
  let v = [...init], moves = 0, dr = -1, off = 0, g0 = 0, lim: [number, number] = [0, 0], out = 0; const stat = () => c.status(`${moves} ${moves === 1 ? 'Zug' : 'Züge'}, möglich in ${min + 1}`);
  const check = () => { if (v[0] === 4) { c.anim(420, p => { out = p * p * 4; }, () => c.win(`In ${moves + 1} Zügen gelöst. Möglich sind ${min + 1}.`)); sfx.good(); } };
  const G: Game = { start: stat, state: () => ({ v, moves }), load: s => { v = s.v; moves = s.moves; out = 0; stat(); }, layout: () => { gr.fit(14, 8, c.w - 42, c.h - 24, 72); },
    down: (x, y) => { if (flip) y = gr.y * 2 + gr.h - y; const i = gr.at(x, y); if (i < 0) return; dr = occ(cars, v)![i]; if (dr < 0) return; const k = cars[dr], o = occ(cars, v)!, cell = (e: number) => k.h ? k.q * 6 + e : e * 6 + k.q; let a = v[dr], b = v[dr]; while (a > 0 && o[cell(a - 1)] < 0) a--; while (b + k.l < 6 && o[cell(b + k.l)] < 0) b++; lim = [a, b]; g0 = k.h ? x : y; off = 0; sfx.tap(); },
    move: (x, y) => { if (flip) y = gr.y * 2 + gr.h - y; if (dr >= 0) off = clamp(((cars[dr].h ? x : y) - g0) / gr.s, lim[0] - v[dr], lim[1] - v[dr]); },
    up: () => { if (dr < 0) return; const to = Math.round(v[dr] + off), k = dr; dr = -1; off = 0; if (to !== v[k]) { c.commit(); v[k] = to; moves++; sfx.slide(); stat(); check(); } },
    hint: () => { info ??= explore(cars, v, 60000); if (!info) return false; const d = info.dist[info.idx.get(encode(v)) ?? -1]; if (!(d > 0)) return false;
      for (let i = 0; i < cars.length; i++) for (let a = 0; a + cars[i].l <= 6; a++) { const q = [...v]; q[i] = a; if (a === v[i] || info.dist[info.idx.get(encode(q)) ?? -1] !== d - 1) continue; const o = occ(cars, v)!, k = cars[i]; let ok = true; for (let e = Math.min(a, v[i]); e < Math.max(a, v[i]) + k.l; e++) { const z = o[k.h ? k.q * 6 + e : e * 6 + k.q]; if (z >= 0 && z !== i) ok = false; } if (!ok) continue; c.commit(); v = q; moves++; stat(); sfx.slide(); check(); return true; } return false; },
    draw: () => { const s = gr.s; g.save(); if (flip) { g.translate(0, gr.y * 2 + gr.h); g.scale(1, -1); } rr(gr.x - 9, gr.y - 9, gr.w + 18, gr.h + 18, 12, C.dark ? '#3c535f' : '#7d929d'); rect(gr.x, gr.y, gr.w, gr.h, C.dark ? '#16262e' : '#d3dde1'); rect(gr.x + gr.w, gr.y + 2 * s, 12, s, C.dark ? '#16262e' : '#d3dde1'); for (let i = 0; i < 36; i++) rr(gr.px(i) + 2, gr.py(i) + 2, s - 4, s - 4, 5, C.dark ? '#1b2e37' : '#e3eaed'); poly([gr.x + gr.w + 13, gr.y + 2.3 * s, gr.x + gr.w + 24, gr.y + 2.5 * s, gr.x + gr.w + 13, gr.y + 2.7 * s], C.red);
      cars.forEach((k, i) => { const p = v[i] + (i === dr ? off : 0) + (i ? 0 : out), x = gr.x + (k.h ? p : k.q) * s, y = gr.y + (k.h ? k.q : p) * s, w = k.h ? k.l * s : s, h = k.h ? s : k.l * s, col = i ? [PAL[1], PAL[2], PAL[3], PAL[4], PAL[6], PAL[8], PAL[10], '#c9d4d9', PAL[9]][(i - 1) % 9] : '#e0452f'; rr(x + 4, y + 4, w - 8, h - 8, s * .2, shade(col, -.3)); rr(x + 4, y + 4, w - 8, h - 11, s * .2, col); const g1 = 'rgba(15,30,38,.75)'; if (k.h) { rr(x + w * .62, y + s * .2, s * .2, s * .56, 4, g1); rr(x + w * .2, y + s * .24, s * .14, s * .48, 4, g1); } else { rr(x + s * .2, y + h * .2, s * .58, s * .2, 4, g1); rr(x + s * .24, y + h * .72, s * .5, s * .14, 4, g1); } }); g.restore(); } }; return G;
};
export default f;
