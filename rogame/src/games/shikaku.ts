import type { Factory, Game } from '../core/host';
import { C, Grid, PAL, alpha, line, rect, rr, shade, txt } from '../core/draw';
import { sfx } from '../core/audio';
type R = [number, number, number, number];
const f: Factory = c => {
  const r = c.rng, [W, H, mx] = [[5, 6, 6], [7, 8, 8], [8, 10, 10], [10, 13, 12]][c.diff], N = W * H; let num: number[] = [], sol: R[] = [];
  const cells = ([x, y, w, h]: R) => { const o: number[] = []; for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) o.push(b * W + a); return o; };
  const count = (): { n: number; nodes: number } => {
    const cl = num.map((v, i) => v ? i : -1).filter(i => i >= 0), cand = cl.map(i => { const o: number[][] = [], X = i % W, Y = Math.floor(i / W); for (let w = 1; w <= num[i]; w++) if (num[i] % w === 0) { const h = num[i] / w; for (let x = Math.max(0, X - w + 1); x <= X && x + w <= W; x++) for (let y = Math.max(0, Y - h + 1); y <= Y && y + h <= H; y++) { const q = cells([x, y, w, h]); if (q.filter(j => num[j]).length === 1) o.push(q); } } return o; });
    let n = 0, nodes = 0; const rec = (cs: number[][][]) => { if (n > 1 || nodes > 400) return;
      for (let ch = true; ch;) { ch = false; const own = new Int16Array(N).fill(-1); for (let k = 0; k < cs.length; k++) for (const q of cs[k]) for (const i of q) own[i] = own[i] === -1 || own[i] === k ? k : -2; for (let i = 0; i < N; i++) { if (own[i] === -1) return; if (own[i] >= 0) { const k = own[i], s = cs[k].filter(q => q.includes(i)); if (s.length < cs[k].length) { cs[k] = s; ch = true; } } }
        for (let k = 0; k < cs.length; k++) { if (!cs[k].length) return; if (cs[k].length === 1) { const t = new Set(cs[k][0]); for (let j = 0; j < cs.length; j++) if (j !== k) { const s = cs[j].filter(q => !q.some(i => t.has(i))); if (s.length < cs[j].length) { cs[j] = s; ch = true; if (!s.length) return; } } } } }
      let b = -1; cs.forEach((q, k) => { if (q.length > 1 && (b < 0 || q.length < cs[b].length)) b = k; }); if (b < 0) { n++; return; } nodes++; for (const q of cs[b]) { const d = cs.map(x => x); d[b] = [q]; rec(d); } }; rec(cand); return { n: nodes > 400 ? 9 : n, nodes }; };
  for (let t = 0; ; t++) {
    const own = new Array(N).fill(-1); sol = []; for (let i = 0; i < N; i++) { if (own[i] >= 0) continue; const X = i % W, Y = Math.floor(i / W), o: R[] = []; for (let w = 1; X + w <= W && own[i + w - 1] < 0; w++) for (let h = 1; h * w <= mx && Y + h <= H; h++) if (w * h > 1) o.push([X, Y, w, h]); const ok = o.filter(q => cells(q).every(j => own[j] < 0)); const q = ok.length ? r.pick(ok.sort((a, b) => b[2] * b[3] - a[2] * a[3]).slice(0, Math.ceil(ok.length * .7))) : [X, Y, 1, 1] as R; cells(q).forEach(j => { own[j] = sol.length; }); sol.push(q); }
    if (sol.filter(q => q[2] * q[3] === 1).length > 1) continue; num = new Array(N).fill(0); for (const q of sol) num[r.pick(cells(q))] = q[2] * q[3]; const s = count(); if (s.n === 1 && (t > 500 || s.nodes >= [0, 0, 1, 2][c.diff])) break;
  }
  let v: R[] = [], drag: R | null = null, a = -1; const gr = new Grid(W, H);
  const good = (q: R) => { const n = cells(q).filter(i => num[i]); return n.length === 1 && num[n[0]] === q[2] * q[3]; }, put = (q: R) => { const s = new Set(cells(q)); v = v.filter(o => !cells(o).some(i => s.has(i))); v.push(q); }, check = () => { if (v.every(good) && v.reduce((x, q) => x + q[2] * q[3], 0) === N) c.win(); };
  const span = (i: number, j: number): R => { const x = Math.min(i % W, j % W), y = Math.min(Math.floor(i / W), Math.floor(j / W)); return [x, y, Math.abs(i % W - j % W) + 1, Math.abs(Math.floor(i / W) - Math.floor(j / W)) + 1]; };
  const box = (q: R, k: number, live = false) => { const s = gr.s, x = gr.x + q[0] * s, y = gr.y + q[1] * s, ok = good(q), col = PAL[k % 10]; rr(x + 2, y + 2, q[2] * s - 4, q[3] * s - 4, 8, live ? alpha('#5b94f5', .35) : ok ? alpha(col, C.dark ? .5 : .32) : alpha('#8899a2', .25), live ? C.blue : ok ? shade(col, C.dark ? .2 : -.15) : C.soft, 2.5); if (live) { const t = q[2] * q[3]; txt(t, x + q[2] * s / 2, y - 16 < 4 ? y + q[3] * s + 14 : y - 14, 20, C.blue); } };
  const G: Game = {
    state: () => v, load: s => { v = s; }, layout: () => { gr.fit(10, 22, c.w - 20, c.h - 40, 64); },
    down: (x, y) => { a = gr.at(x, y); if (a >= 0) drag = span(a, a); }, move: (x, y) => { if (a < 0) return; const j = gr.at(Math.max(gr.x, Math.min(gr.x + gr.w - 1, x)), Math.max(gr.y, Math.min(gr.y + gr.h - 1, y))); const n = span(a, j); if (drag && n.join() !== drag.join()) sfx.tap(); drag = n; },
    up: () => { if (!drag) return; const q = drag, one = q[2] * q[3] === 1, i = a; drag = null; a = -1; const o = v.find(z => cells(z).includes(i)); c.commit(); if (one && o) { v = v.filter(z => z !== o); sfx.tap(); return; } if (one && num[i] !== 1) return; put(q); good(q) ? sfx.put() : sfx.tap(); check(); },
    hint: () => { const q = sol.find(s => !v.some(o => o.join() === s.join())); if (!q) return false; c.commit(); put(q); check(); return true; },
    draw: () => { rect(gr.x, gr.y, gr.w, gr.h, C.paper); for (let i = 1; i < W; i++) line(gr.x + i * gr.s, gr.y, gr.x + i * gr.s, gr.y + gr.h, C.line, 1, 'butt'); for (let i = 1; i < H; i++) line(gr.x, gr.y + i * gr.s, gr.x + gr.w, gr.y + i * gr.s, C.line, 1, 'butt'); v.forEach(q => box(q, q[0] * 3 + q[1] * 5)); if (drag) box(drag, 0, true); num.forEach((n, i) => { if (n) txt(n, gr.cx(i), gr.cy(i), gr.s * .46, C.ink, { w: 750 }); }); rr(gr.x, gr.y, gr.w, gr.h, 3, null, C.ink, 2); },
  }; return G;
};
export default f;
