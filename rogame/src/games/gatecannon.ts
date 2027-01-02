import type { Factory, Game, Tool } from '../core/host';
import { C, TAU, at, circ, clamp, g, line, poly, rr, shade, star, txt } from '../core/draw';
import { Banner, Pops, View, sky } from '../core/arcade';
import { Feld, Karte, bild, feld, gx, hindernisse, karteAn, karten, sterne, stoss, torfarbe, tore, wert } from '../core/gates';
import { Rng, hash } from '../core/rng';
import { sfx, buzz } from '../core/audio';

const ENDLOS = 3, KY = 588, V = 360, CAP = 420, BW = 40, BH = 25, X0 = 0, Y0 = 52;
/** Kugel: m merkt sich, durch welche Tore sie schon kam, d ist ihr Schaden */
interface B { x: number; y: number; vx: number; vy: number; d: number; r: number; m: number; t: number }
interface Bl { x: number; y: number; hp: number; mx: number; k: number; fl: number }
interface Sv { et: number; am: number; up: number[]; gr: number; used: number }
const kurz = (n: number) => n >= 1e4 ? Math.round(n / 1e3) + 'k' : n >= 1e3 ? (n / 1e3).toFixed(1).replace('.', ',') + 'k' : String(Math.ceil(n));
const kugel = (x: number, y: number, r: number) => { circ(x, y, r, '#2f3a42'); circ(x - r * .3, y - r * .3, r * .3, '#a5b3bd'); };
const UP: Karte[] = [
  { n: 'Munitionskiste', i: '35 Kugeln extra, sofort', c: '#b7791f', z: () => { rr(-18, -10, 36, 24, 4, '#a8733c', '#6b4526', 2); for (const x of [-10, 0, 10]) kugel(x, -11, 6); } },
  { n: 'Doppelrohr', i: 'jeder Schuss kann zwei Kugeln bringen', c: '#2b8de0', z: () => { for (const s of [-8, 8]) { rr(s - 6, -18, 12, 32, 4, '#55636e'); kugel(s, -20, 5); } } },
  { n: 'Schwere Kugeln', i: 'jede Kugel macht 50 % mehr Schaden', c: '#64748b', z: () => kugel(0, 0, 18) },
  { n: 'Breite Tore', i: 'gute Tore werden 20 % breiter', c: '#1f9a5a', z: () => { rr(-22, -9, 44, 18, 4, '#1f9a5a', '#fff', 1.5); txt('×3', 0, 0, 14, '#fff', { w: 800 }); } },
  { n: 'Riesenkugel', i: 'eine zusätzliche je Etappe', c: '#e0452f', z: () => { circ(0, 0, 21, '#e0452f', '#7a1c10', 2.5); star(0, 0, 11, '#ffd23f'); } },
  { n: 'Sprungnetz', i: 'zurückfallende Kugeln fliegen noch einmal', c: '#9050dd', z: () => { line(-20, 8, 20, 8, '#9050dd', 5); poly([-12, -4, -4, 4, 6, -14], null, '#9050dd', 3, false); kugel(8, -16, 5); } },
];

const f: Factory = c => {
  const v = new View(c, 360, 640, 640), D = c.diff, endl = D === ENDLOS, NE = [3, 4, 5, 1e9][D], ban = new Banner(), pops = new Pops();
  let et = 1, am = [70, 60, 55, 60][D], up = [0, 0, 0, 0, 0, 0], gr = 1, used = 0, fe!: Feld, bl: Bl[] = [], bs: B[] = [], x = 180, hold = false, cd = 0, T = 0, over = 0, won = false, wahl: number[] | null = null, snd = 0, shake = 0, rueck = 0, idle = 0, sv: Sv, heat = 0, fx: { x: number; y: number; t: number; r: number }[] = [];
  const schwer = () => (endl ? et * 1.1 : Math.min(9, (c.level - 1) * .45) + et) + [0, 1, 2.5, 0][D];
  /** Etappe aufbauen: Die Festung ist so stark, dass der Vorrat nur mit guten Toren reicht */
  const auf = () => {
    const z = new Rng(hash(`k${c.seed}/${et}`)), n = schwer(); fe = feld(z, n, 1 + up[3] * .2); bl = []; bs = []; fx = []; const rows = 3 + (n > 3 ? 1 : 0) + (n > 7 ? 1 : 0), kerne = n < 3 ? 1 : n < 8 ? 2 : 3, ks = z.shuffle([1, 2, 3, 4, 5, 6, 7]).filter((_, i, a) => i === a.findIndex(q => q === a[i])).slice(0, kerne), ges = [50, 46, 42, 46][D] * Math.pow(fe.best, .9) * [.7, .88, 1.05, .85][D] * (endl ? 1.14 ** et : 1 + et * .12) * (1 + up[1] * .45) * (1 + up[2] * .35), form = z.int(3); let w = 0;
    for (let y = 0; y < rows; y++) for (let a = 0; a < 9; a++) { const kern = y === 0 && ks.includes(a); if (!kern && (form === 1 && y === rows - 1 && a % 2 || form === 2 && y > 0 && Math.abs(a - 4) < y - rows + 3 || z.chance(.08))) continue; const k = kern ? 1 : 0, m = kern ? 3.4 : z.range(7, 13) / 10; w += m; bl.push({ x: X0 + a * BW, y: Y0 + y * BH, hp: m, mx: m, k, fl: 0 }); } for (const b of bl) b.hp = b.mx = Math.max(1, Math.round(b.hp * ges / w)); sv = { et, am, up: [...up], gr, used }; idle = 0; stat();
  }, stat = () => c.status(endl ? `Etappe ${et}` : `Etappe ${et} von ${NE}`), kern = () => bl.filter(b => b.k).length;
  const schuss = (gross = false) => { const n = gross ? 1 : c.rng.next() < up[1] * .5 - Math.floor(up[1] * .5) ? Math.floor(up[1] * .5) + 2 : Math.floor(up[1] * .5) + 1, d = 1 + up[2] * .5; for (let i = 0; i < n; i++) bs.push({ x: x + (i - (n - 1) / 2) * 13, y: KY - 34, vx: 0, vy: -V, d: gross ? d * 12 : d, r: gross ? 13 : 5.5, m: 0, t: 0 }); rueck = 1; if (gross) { gr--; sfx.boom(); buzz(25); } else { am--; used++; if (T - snd > .06) { snd = T; sfx.shot(); } } c.refresh(); };
  const naechste = () => { if (!endl && et >= NE) { won = true; over = 1; ban.show('Festung gefallen!', 1); return; } const z = new Rng(hash(`u${c.seed}/${et}`)); wahl = z.shuffle([0, 1, 2, 3, 4, 5].filter(k => !(k === 5 && up[5]) && !(k === 3 && up[3] > 2) && !(k === 1 && up[1] > 3))).slice(0, 3); hold = false; bs = []; sfx.win(); c.refresh(); }, nimm = (i: number) => { const k = wahl![i]; up[k]++; if (k === 0) am += 35; if (endl) c.add(1); wahl = null; et++; am += [46, 42, 38, 42][D]; gr = Math.min(5, gr + 1 + (k === 4 ? 1 : 0)) + 0; if (k !== 4 && up[4]) gr = Math.min(5, gr + up[4]); auf(); sfx.good(); ban.show(`Etappe ${et}`, 1.1); c.refresh(); c.changed(); };

  const G: Game = {
    instant: true, layout: () => v.fit(), start: () => stat(), state: () => sv, load: (s: Sv) => { ({ et, am, gr, used } = s); up = [...s.up]; auf(); },
    tools: (): Tool[] => [{ icon: 'bomb', label: 'Riesenkugel', count: gr || undefined, off: !gr || !!wahl || !!over, on: () => { if (gr && !wahl && !over) { schuss(true); c.changed(); } } }],
    down: (a, b) => { if (over) return; const [p, q] = v.to(a, b); if (wahl) { const i = karteAn(p, q, wahl.length); if (i >= 0) nimm(i); return; } hold = true; x = clamp(p, 24, 336); }, move: a => { if (hold) x = clamp(v.to(a, 0)[0], 24, 336); }, up: () => { hold = false; },
    key: k => { if (wahl && +k >= 1 && +k <= wahl.length) nimm(+k - 1); else if (k === 'Enter' && gr && !wahl && !over) schuss(true); },
    tick: d0 => {
      T += d0; ban.tick(d0); pops.tick(d0); shake = Math.max(0, shake - d0); rueck = Math.max(0, rueck - d0 * 7); if (wahl) return; if (over) { over -= d0; flug(d0); if (over <= 0) { if (won) c.win(`${sterne(am >= 40 ? 3 : am >= 15 ? 2 : 1)}  ${NE} Festungen gestürmt, ${am} Kugeln übrig.`); else endl ? c.over(`Du hast ${c.score} ${c.score === 1 ? 'Festung' : 'Festungen'} gestürmt.`) : c.fail(`Die Munition ist leer, in Etappe ${et} ${kern() === 1 ? 'steht noch ein Kern' : `stehen noch ${kern()} Kerne`}.`); } return; }
      const s = (c.held('ArrowRight', 'd') ? 1 : 0) - (c.held('ArrowLeft', 'a') ? 1 : 0); if (s) x = clamp(x + s * 260 * d0, 24, 336); cd -= d0; if ((hold || c.held(' ', 'ArrowUp')) && cd <= 0 && am > 0) { cd = .135; schuss(); c.changed(); } heat += d0; flug(d0); if (!kern()) { naechste(); return; } if (!am && !gr && !bs.length) { idle += d0; if (idle > .5) { over = .9; sfx.no(); ban.show('Munition leer', 1); } } else idle = 0;
    },
    auto: () => { if (over) return; if (wahl) { nimm([1, 2, 0, 4, 3, 5].map(k => wahl!.indexOf(k)).find(i => i >= 0) ?? 0); return; } let b = 0, bw = -1; const ziel = bl.filter(q => q.k); for (let p = 30; p <= 330; p += 10) { const w = wert(fe, T, p, V, KY - 34) - Math.min(...ziel.map(q => Math.abs(q.x + 20 - p))) * .004 - Math.abs(p - x) * .01; if (w > bw) { bw = w; b = p; } } x += clamp(b - x, -7, 7); hold = wert(fe, T, x, V, KY - 34) >= fe.best * (.75 - heat * .05); if (hold) heat = Math.max(0, heat - .05); if (gr && wert(fe, T, x, V, KY - 34) >= fe.best * .9) schuss(true); },
    draw: () => v.draw(sky(640, ...C.dark ? ['#1a2740', '#22405a'] : ['#8ec9ef', '#d9f0fb']), () => {
      g.save(); if (shake && !c.calm) g.translate(Math.sin(T * 90) * shake * 9, Math.cos(T * 70) * shake * 7); rr(-10, 36, 380, bl.length ? 14 : 14, 0, C.dark ? '#3a4656' : '#7b8896'); for (let i = 0; i < 10; i++) rr(i * 40 - 10, 26, 22, 14, 2, C.dark ? '#3a4656' : '#7b8896');
      for (const b of bl) { const h = b.hp / b.mx, k = b.k ? '#f0b429' : ['#e07b56', '#c9956b', '#a9b2ba'][(b.x / 40 + b.y) % 3 | 0], f0 = b.fl > 0 ? '#fff' : shade(k, C.dark ? -.15 : 0); rr(b.x + 1, b.y + 1, BW - 2, BH - 2, 4, shade(k, -.35)); rr(b.x + 1, b.y + 1, BW - 2, BH - 5, 4, f0); if (h < .6) line(b.x + 8, b.y + 3, b.x + 14, b.y + BH - 6, 'rgba(0,0,0,.35)', 1.5); if (h < .3) line(b.x + 28, b.y + 3, b.x + 22, b.y + BH - 6, 'rgba(0,0,0,.35)', 1.5); if (b.k) { poly([b.x + 4, b.y + 17, b.x + 3, b.y + 7, b.x + 7, b.y + 11, b.x + 10, b.y + 5, b.x + 13, b.y + 11, b.x + 17, b.y + 7, b.x + 16, b.y + 17], '#7a3fd0', '#fff', 1); txt(kurz(b.hp), b.x + 28, b.y + 11.5, 12, '#3a2a00', { w: 800, max: 20 }); } else txt(kurz(b.hp), b.x + BW / 2, b.y + 11.5, 13, '#fff', { w: 800, max: 34 }); }
      tore(fe, T); hindernisse(fe, T); if (hold && am && !wahl) { g.globalAlpha = .35; g.setLineDash([3, 9]); line(x, KY - 40, x, 180, C.dark ? '#fff' : '#1c3a50', 2); g.setLineDash([]); g.globalAlpha = 1; }
      for (const b of bs) { const k = b.r > 9 ? 2 : b.d > 1.6 ? 1 : 0; bild('kg' + k + C.dark, 14, b.x, b.y, () => { circ(0, 0, 13, [C.dark ? '#dfe7ee' : '#2f3a42', C.dark ? '#b78cf5' : '#6a35b8', '#d23c26'][k]); circ(-4, -4, 4, '#fff'); if (k === 2) star(1, 1, 7, '#ffd23f'); }, b.r / 13 * (1 + Math.min(.6, Math.log2(Math.max(1, b.d)) * (k === 2 ? 0 : .1)))); } for (const e of fx) { g.globalAlpha = 1 - e.t / .25; circ(e.x, e.y, e.r + e.t * 70, null, '#fff', 2.5); g.globalAlpha = 1; }
      g.fillStyle = C.dark ? '#2c5228' : '#6fb046'; g.fillRect(-10, KY + 16, 380, 60); g.fillStyle = C.dark ? '#3b6a35' : '#8ed05c'; g.fillRect(-10, KY + 16, 380, 7); if (up[5]) { for (let i = 0; i < 18; i++) line(i * 20, KY + 12, i * 20 + 20, KY + 12, i % 2 ? '#9050dd' : '#b98aef', 4); }
      at(x, KY, 0, 1, () => { const q = rueck * 6; rr(-28, 14, 56, 12, 6, 'rgba(0,0,0,.25)'); const n = Math.min(3, 1 + Math.ceil(up[1] * .5)); for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 15; rr(a - 9, -38 + q, 18, 42, 6, '#3f4d57'); rr(a - 11, -40 + q, 22, 9, 4, '#5d6d79'); rr(a - 5, -30 + q, 4, 26, 2, 'rgba(255,255,255,.2)'); } rr(-24, -4, 48, 22, 9, '#c0392b', '#7a1c10', 2); for (const s of [-1, 1]) { circ(s * 20, 17, 10, '#6b4526', '#3a2413', 2.5); circ(s * 20, 17, 3, '#ffd23f'); } txt(am, 0, 7, 15, am < 12 ? '#ffd23f' : '#fff', { w: 800, max: 38 }); }); g.restore();
      rr(0, 0, 360, 30, 0, C.dark ? '#0f1b21' : '#22343d'); kugel(18, 15, 8); txt(am, 32, 15, 17, am < 12 ? '#ff9a7a' : '#fff', { a: 'left', w: 800 }); const kn = bl.filter(b => b.k); txt(kn.length ? `${kn.length === 1 ? 'Kern' : 'Kerne'}: ${kn.map(b => kurz(b.hp)).join(', ')}` : '', 348, 15, 14, '#ffd968', { a: 'right', max: 180 }); if (bs.length > 1) txt(`${bs.length} unterwegs`, 84, 15, 13, '#b9cdd6', { a: 'left', w: 600 });
      if (!used && !wahl && et === 1) { rr(40, 536, 280, 0, 0); rr(36, 520, 288, 28, 14, 'rgba(8,20,28,.72)'); txt('Halten zum Schießen, ziehen zum Zielen', 180, 534, 14, '#fff', { max: 270 }); } pops.draw(); ban.draw(180, 200, 24); if (wahl) karten(wahl.map(k => UP[k]), T, `Etappe ${et} geschafft!`);
    }),
  };
  const flug = (d0: number) => {
    let l = d0; for (const b of bl) b.fl -= d0; for (const e of fx) e.t += d0; fx = fx.filter(e => e.t < .25); while (l > 1e-6) {
      const dt = Math.min(1 / 90, l); l -= dt; const neu: B[] = [], n0 = bs.length;
      for (const b of bs) {
        const y0 = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt; if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); } else if (b.x > 360 - b.r) { b.x = 360 - b.r; b.vx = -Math.abs(b.vx); }
        if (b.vy < 0) fe.gates.forEach((q, i) => { if (b.m >> i & 1 || !(y0 >= q.y && b.y < q.y) || Math.abs(gx(q, T) - b.x) > q.w / 2 + 2) return; b.m |= 1 << i; q.fl = 1; if (q.m === .5) { if (b.r > 9) b.d *= .5; else if (c.rng.chance(.5)) b.d = 0; return; } if (q.m < 0) { b.d *= 2; return; } if (n0 + neu.length + q.m > CAP) { b.d *= q.m; return; } for (let j = 1; j < q.m; j++) { const a = (c.rng.next() - .5) * .3; neu.push({ x: b.x + (c.rng.next() - .5) * 14, y: b.y + j * 4, vx: b.vx + V * a, vy: b.vy, d: b.d, r: b.r, m: b.m, t: 0 }); } if (T - snd > .07) { snd = T; sfx.pop(q.m * 2); } });
        for (const q of fe.bars) { const s = stoss(q, T, b.x, b.y, b.r); if (!s) continue; const vn = b.vx * s[0] + b.vy * s[1]; b.x += s[0] * s[2]; b.y += s[1] * s[2]; if (vn < 0) { b.vx -= 2 * vn * s[0]; b.vy -= 2 * vn * s[1]; if (Math.abs(b.vy) < 90) b.vy = b.vy < 0 ? -90 : 90; } }
        if (b.y < Y0 + BH * 6) for (const q of bl) { if (q.hp <= 0 || b.x < q.x - 1 || b.x > q.x + BW + 1 || b.y - b.r > q.y + BH || b.y + b.r < q.y) continue; const m = Math.min(b.d, q.hp); q.hp -= m; b.d -= m; q.fl = .05; if (q.hp <= .01) { q.hp = 0; v.burst(q.x + 20, q.y + 12, q.k ? '#ffd23f' : '#c9956b', q.k ? 26 : 7, q.k ? 220 : 110); fx.push({ x: q.x + 20, y: q.y + 12, t: 0, r: q.k ? 20 : 8 }); if (q.k) { sfx.boom(); buzz(40); shake = .3; pops.add(q.x + 20, q.y + 30, 'Kern zerstört!', '#ffd23f', 17); } else if (T - snd > .05) { snd = T; sfx.hit(); } } if (b.d <= .01) { b.d = 0; break; } }
        if (b.y < 50 + b.r && b.vy < 0) { /* hinter der Mauer prallen Kugeln quer ab, meist in Richtung eines Kerns */ b.y = 50 + b.r; const zi = bl.find(q => q.k && q.hp > 0), a = (.95 + c.rng.next() * .48) * (zi && c.rng.chance(.75) ? Math.sign(zi.x + 20 - b.x) || 1 : c.rng.chance(.5) ? 1 : -1); b.vx = Math.sin(a) * V; b.vy = Math.cos(a) * V; } if (b.y > KY + 20) { if (up[5] && b.t >= 0 && b.vy > 0) { b.vy = -V; b.t = -1e9; b.m = 0; b.y = KY + 10; } else b.d = 0; } if (b.t > 9) b.d = 0;
      } bs = bs.concat(neu).filter(b => b.d > 0); bl = bl.filter(b => b.hp > 0);
    }
  }; void TAU; void torfarbe; void heat; auf(); return G;
};
export default f;
