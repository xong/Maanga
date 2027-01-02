import type { Factory, Game } from '../core/host';
import { C, Grid, circ, ease, g, line, rr } from '../core/draw';
import { sfx, buzz } from '../core/audio';
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]; // oben rechts unten links = Bit 0..3
const rot = (m: number, k: number) => { for (; k > 0; k--) m = (m << 1 | m >> 3) & 15; return m; };
const f: Factory = c => {
  const r = c.rng, [W, H] = [[5, 6], [7, 9], [8, 11], [9, 13]][c.diff], N = W * H, wrap = c.diff === 3, src = Math.floor(H / 2) * W + Math.floor(W / 2), gr = new Grid(W, H);
  const to = (i: number, d: number) => { let x = i % W + DX[d], y = Math.floor(i / W) + DY[d]; if (wrap) { x = (x + W) % W; y = (y + H) % H; } return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; };
  const sol = new Array(N).fill(0), seen = new Set([src]), act = [src]; while (seen.size < N) { const k = r.chance(.6) ? act.length - 1 : r.int(act.length), i = act[k], o = [0, 1, 2, 3].filter(d => { const j = to(i, d); return j >= 0 && !seen.has(j) && !(sol[i] === 7 || sol[i] === 11 || sol[i] === 13 || sol[i] === 14); }); if (!o.length) { act.splice(k, 1); if (!act.length) { act.push(...[...seen].filter(q => [0, 1, 2, 3].some(d => { const j = to(q, d); return j >= 0 && !seen.has(j); }))); if (act.every(q => [7, 11, 13, 14].includes(sol[q]))) { sol.fill(0); seen.clear(); seen.add(src); act.length = 0; act.push(src); } } continue; } const d = r.pick(o), j = to(i, d); sol[i] |= 1 << d; sol[j] |= 1 << (d + 2) % 4; seen.add(j); act.push(j); }
  let v = sol.map(m => rot(m, r.int(4))), lock: boolean[] = sol.map(() => false), spin = new Map<number, number>(), lit = new Set<number>(), press = -1, tok = 0, held = false, moves = 0;
  const flow = () => { lit = new Set([src]); const q = [src]; for (const i of q) for (let d = 0; d < 4; d++) if (v[i] >> d & 1) { const j = to(i, d); if (j >= 0 && v[j] >> (d + 2) % 4 & 1 && !lit.has(j)) { lit.add(j); q.push(j); } } }; flow();
  const check = () => { if (lit.size === N && v.every((m, i) => [0, 1, 2, 3].every(d => !(m >> d & 1) || (to(i, d) >= 0 && v[to(i, d)] >> (d + 2) % 4 & 1)))) c.win(); };
  const turn = (i: number, k = 1) => { c.commit(); moves++; v[i] = rot(v[i], k); const before = lit.size; flow(); lit.size > before ? sfx.put() : sfx.tap(); spin.set(i, k); c.anim(130, p => { spin.set(i, k * (1 - ease(p))); if (p >= 1) spin.delete(i); }, undefined, false); check(); };
  const G: Game = {
    state: () => ({ v, l: lock }), load: s => { v = s.v; lock = s.l; flow(); }, layout: () => { gr.fit(8, 4, c.w - 16, c.h - 10, 64); },
    down: (x, y) => { press = gr.at(x, y); held = false; const t = ++tok; if (press >= 0) c.after(380, () => { if (t === tok && press >= 0) { held = true; lock[press] = !lock[press]; buzz(15); sfx.tap(); c.changed(); } }); },
    move: (x, y) => { if (gr.at(x, y) !== press) press = -1; }, up: () => { tok++; if (press >= 0 && !held) lock[press] ? (sfx.no(), c.say('Gesperrt. Lange drücken zum Entsperren.')) : turn(press); press = -1; },
    hint: () => { const i = [...lit].find(k => v[k] !== sol[k]) ?? v.findIndex((m, k) => m !== sol[k]); if (i < 0) return false; let k = 1; while (rot(v[i], k) !== sol[i]) k++; lock[i] = true; turn(i, k); return true; },
    draw: () => { const s = gr.s; for (let i = 0; i < N; i++) { const x = gr.px(i), y = gr.py(i); rr(x + 1, y + 1, s - 2, s - 2, 5, lock[i] ? (C.dark ? '#2f4550' : '#cfdadf') : C.paper); }
      for (let i = 0; i < N; i++) { const a = gr.cx(i), b = gr.cy(i), on = lit.has(i), col = on ? '#2f8fe0' : C.dark ? '#6d8590' : '#8fa3ad', w = s * .2; g.save(); g.translate(a, b); g.rotate(-(spin.get(i) ?? 0) * Math.PI / 2); for (let d = 0; d < 4; d++) if (v[i] >> d & 1) line(0, 0, DX[d] * s / 2, DY[d] * s / 2, col, w, 'butt'); circ(0, 0, w / 2, col); const end = [1, 2, 4, 8].includes(v[i]); if (i === src) rr(-s * .24, -s * .24, s * .48, s * .48, 5, '#f2a51c', C.ink, 2); else if (end) circ(0, 0, s * .22, on ? '#8fd0ff' : C.paper, col, 3); g.restore(); } if (wrap) rr(gr.x - 2, gr.y - 2, gr.w + 4, gr.h + 4, 6, null, C.soft, 1); },
  }; if (wrap) G.start = () => c.status('Leitungen laufen über den Rand weiter'); return G;
};
export default f;
