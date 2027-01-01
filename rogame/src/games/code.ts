import type { Factory, Game } from '../core/host';
import { C, PAL, SYM, ball, circ, rr, txt } from '../core/draw';
import { sfx } from '../core/audio';
const f: Factory = c => {
  const [n, k, tries] = [[4, 5, 9], [4, 6, 8], [5, 7, 9], [5, 8, 8]][c.diff], sol = Array.from({ length: n }, () => c.rng.int(k)); let rows: number[][] = [], cur: number[] = new Array(n).fill(-1), sel = 0, sure: number[] = [];
  const score = (a: number[], b: number[]) => { const p = a.filter((x, i) => x === b[i]).length; let s = 0; for (let q = 0; q < k; q++) s += Math.min(a.filter(x => x === q).length, b.filter(x => x === q).length); return [p, s - p]; };
  let L = { s: 0, x: 0, y: 0, rh: 0, py: 0, pw: 0 }; const full = () => cur.every(x => x >= 0);
  const submit = () => { if (!full()) { c.say('Fülle erst alle Plätze.'); sfx.no(); return; } c.commit(); rows.push(cur); const [p] = score(cur, sol); cur = cur.map((x, i) => sure.includes(i) ? x : -1); sel = Math.max(0, cur.indexOf(-1)); sfx.put(); if (p === n) c.win(`Geknackt im ${rows.length}. Versuch.`); else if (rows.length >= tries) c.fail('Der Code steht oben.'); };
  const put = (q: number) => { c.changed(); cur[sel] = q; sfx.tap(); const e = cur.indexOf(-1); if (e >= 0) sel = cur.indexOf(-1, sel) >= 0 ? cur.indexOf(-1, sel) : e; };
  const peg = (x: number, y: number, r: number, q: number) => { if (q < 0) circ(x, y, r, C.faint, C.line, 2); else { ball(x, y, r, PAL[q]); txt(SYM[q], x, y, r * .85, 'rgba(0,0,0,.35)'); } };
  const G: Game = {
    start: () => c.status(`${tries} Versuche, ${k} Farben`), state: () => ({ rows, cur, sel, sure }), load: s => { rows = s.rows; cur = s.cur; sel = s.sel; sure = s.sure; },
    layout: () => { const py = c.h - 70, rh = Math.min(58, (py - 14) / (tries + (c.ended ? 1 : 0))); L = { s: Math.min(50, (c.w - 110) / n, rh), x: 0, y: Math.max(4, (py - 14 - rh * tries) / 2), rh, py, pw: Math.min(56, (c.w - 16) / k) }; L.x = (c.w - L.s * n - 84) / 2; },
    down: (x, y) => { if (y > L.py) { const q = Math.floor((x - (c.w - L.pw * k) / 2) / L.pw); if (q >= 0 && q < k) put(q); return; } const row = Math.floor((y - L.y) / L.rh), i = Math.floor((x - L.x) / L.s); if (row === rows.length) { if (i >= 0 && i < n) { if (sel === i && cur[i] >= 0) { c.changed(); cur[i] = -1; } sel = i; sfx.tap(); } else if (i >= n) submit(); } else if (row < rows.length && row >= 0 && i >= 0 && i < n) { put(rows[row][i]); } },
    hint: () => { const i = sol.findIndex((q, j) => !sure.includes(j) || cur[j] !== q); if (i < 0) { submit(); return true; } c.commit(); sure.push(i); cur[i] = sol[i]; const e = cur.indexOf(-1); sel = e < 0 ? i : e; return true; },
    draw: () => { const { s, x, y, rh } = L; for (let t = 0; t < tries; t++) { const yy = y + t * rh + rh / 2, now = t === rows.length, v = rows[t] ?? (now ? cur : []); rr(x - 10, yy - rh / 2 + 2, s * n + 98, rh - 4, 12, now ? C.paper : t < rows.length ? C.faint : undefined, now ? C.ink : undefined, 2); if (t > rows.length) { for (let i = 0; i < n; i++) circ(x + (i + .5) * s, yy, s * .1, C.line); continue; } for (let i = 0; i < n; i++) { if (now && i === sel) circ(x + (i + .5) * s, yy, s * .46, C.sel); peg(x + (i + .5) * s, yy, s * .36, v[i]); }
        const X = x + n * s + 12; if (now) { rr(X, yy - 18, 66, 36, 11, full() ? C.green : C.line); txt('Prüfen', X + 33, yy, 16, full() ? '#fff' : C.soft); } else { const [p, q] = score(rows[t], sol); for (let i = 0; i < n; i++) { const a = X + 10 + i % 3 * 20, b = yy + (n > 3 ? (i < 3 ? -9 : 9) : 0); if (i < p) circ(a, b, 7, C.ink); else if (i < p + q) circ(a, b, 5.5, null, C.ink, 3); else circ(a, b, 2.5, C.line); } } }
      if (c.ended && rows.length && score(rows[rows.length - 1], sol)[0] < n) { rr(c.w / 2 - n * 26 - 14, 2, n * 52 + 28, 58, 14, C.ink); sol.forEach((q, i) => peg(c.w / 2 + (i - (n - 1) / 2) * 52, 31, 20, q)); }
      for (let q = 0; q < k; q++) peg((c.w - L.pw * k) / 2 + (q + .5) * L.pw, L.py + 32, L.pw * .41, q); },
  }; return G;
};
export default f;
