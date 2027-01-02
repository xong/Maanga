import type { Factory, Game } from '../core/host';
import { C, Grid, circ, line, nb, rect, rr, txt, g } from '../core/draw';
import { sfx } from '../core/audio';
const f: Factory = c => {
  const r = c.rng, n = [5, 6, 7, 8][c.diff], N = n * n, gr = new Grid(n, n), near = Array.from({ length: N }, (_, i) => nb(i, n, n));
  // Zufälliger Hamiltonweg: Schlangenlinie durch viele Umhängeschritte verwirbeln
  let sol = [...Array(N).keys()].map(i => Math.floor(i / n) % 2 ? Math.floor(i / n) * n + n - 1 - i % n : i); for (let t = 0; t < N * 40; t++) { if (r.chance(.5)) sol.reverse(); const e = sol[0], j = r.pick(near[e]), k = sol.indexOf(j); if (k > 1) sol = [...sol.slice(0, k).reverse(), ...sol.slice(k)]; }
  const cnt = [7, 8, 9, 9][c.diff], num = new Array(N).fill(0), cuts = [0, N - 1]; while (cuts.length < cnt) { const p = r.range(2, N - 3); if (cuts.every(q => Math.abs(q - p) > 1)) cuts.push(p); } cuts.sort((a, b) => a - b).forEach((p, k) => { num[sol[p]] = k + 1; });
  const wall = new Set<string>(), key = (a: number, b: number) => a < b ? `${a},${b}` : `${b},${a}`, pos = new Map(sol.map((x, i) => [x, i])); const wk = [0, 4, 7, 10][c.diff]; for (let t = 0; t < 400 && wall.size < wk; t++) { const a = r.int(N), b = r.pick(near[a]); if (Math.abs(pos.get(a)! - pos.get(b)!) > 1) wall.add(key(a, b)); }
  let v: number[] = [sol[0]], live = false; const last = () => v[v.length - 1], next = () => Math.max(...v.map(i => num[i])) + 1;
  const step = (i: number): boolean => { const k = v.indexOf(i); if (k >= 0) { if (k === v.length - 1) return false; v = v.slice(0, k + 1); sfx.tap(); return true; } if (!near[last()].includes(i) || wall.has(key(last(), i)) || (num[i] && num[i] !== next()) || (num[i] === cnt && v.length < N - 1)) return false; v.push(i); num[i] ? sfx.good() : sfx.tap(); if (v.length === N) c.win(); return true; };
  const go = (i: number) => { for (let t = 0; t < 2 * n && last() !== i; t++) { const a = last(); if (v.includes(i)) { step(i); return; } const dx = Math.sign(i % n - a % n), dy = Math.sign(Math.floor(i / n) - Math.floor(a / n)); if (!(dx && step(a + dx)) && !(dy && step(a + dy * n))) return; if (c.ended) return; } };
  const G: Game = { state: () => v, load: s => { v = s; }, layout: () => { gr.fit(12, 8, c.w - 24, c.h - 16, 70); },
    down: (x, y) => { const i = gr.at(x, y); if (i < 0) return; c.commit(); live = true; if (v.includes(i)) step(i); else go(i); }, move: (x, y) => { const i = gr.at(x, y); if (live && i >= 0 && i !== last()) { go(i); c.changed(); } }, up: () => { live = false; },
    key: k => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[k]; if (d && (Math.abs(d) > 1 || Math.floor((last() + d) / n) === Math.floor(last() / n))) { c.commit(); step(last() + d); } },
    hint: () => { c.commit(); let k = 0; while (k < v.length && v[k] === sol[k]) k++; if (k < v.length) { v = v.slice(0, k); return true; } for (let t = 0; t < 3 && v.length < N; t++) step(sol[v.length]); return true; },
    draw: () => { const s = gr.s; rect(gr.x, gr.y, gr.w, gr.h, C.paper); v.forEach((i, k) => rect(gr.px(i), gr.py(i), s, s, k === v.length - 1 ? C.sel : C.same)); for (let i = 1; i < n; i++) { line(gr.x + i * s, gr.y, gr.x + i * s, gr.y + gr.h, C.line, 1, 'butt'); line(gr.x, gr.y + i * s, gr.x + gr.w, gr.y + i * s, C.line, 1, 'butt'); }
      g.beginPath(); v.forEach((i, k) => k ? g.lineTo(gr.cx(i), gr.cy(i)) : g.moveTo(gr.cx(i), gr.cy(i))); g.strokeStyle = '#f0862b'; g.lineWidth = s * .42; g.lineCap = g.lineJoin = 'round'; g.stroke(); if (v.length === 1) circ(gr.cx(v[0]), gr.cy(v[0]), s * .21, '#f0862b');
      for (const w of wall) { const [a, b] = w.split(',').map(Number), h = b === a + 1, x = gr.px(b), y = gr.py(b); line(x, y, h ? x : x + s, h ? y + s : y, C.ink, Math.max(4, s * .1), 'round'); }
      num.forEach((q, i) => { if (q) { circ(gr.cx(i), gr.cy(i), s * .31, C.dark ? '#0a1419' : '#13262f'); txt(q, gr.cx(i), gr.cy(i), s * .34, '#fff', { w: 750 }); } }); rr(gr.x, gr.y, gr.w, gr.h, 3, null, C.ink, 2.5); } }; return G;
};
export default f;
