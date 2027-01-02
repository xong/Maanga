/** Gemeinsames für Brettspiele: Spielerleiste, Spielsteine, Anzeige, wer dran ist. */
import type { Host } from './host';
import { C, circ, g, rr, shade, txt } from './draw';
export const TOP = 56;
export const who = (c: Host, p: number) => c.two ? `Spieler ${p + 1}` : p ? 'Computer' : 'Du';
export const turnText = (c: Host, p: number) => c.two ? `Spieler ${p + 1} ist dran` : p ? 'Computer ist dran' : 'Du bist dran';
/** Leiste oben: beide Seiten mit Farbe und Punktestand, der Aktive ist hervorgehoben. */
export function seats(c: Host, turn: number, cols: [string, string], score?: [string | number, string | number]): void { const w = Math.min(190, c.w / 2 - 10); for (const p of [0, 1]) { const x = c.w / 2 + (p ? 5 : -w - 5), on = p === turn && !c.ended; rr(x, 6, w, 42, 12, on ? C.paper : C.faint, on ? C.orange : C.line, on ? 2.5 : 1); disc(x + 23, 27, 11.5, cols[p]); txt(who(c, p), x + 42, 27, 15, on ? C.ink : C.soft, { a: 'left', max: w - (score ? 84 : 52) }); if (score) txt(score[p], x + w - 12, 27, 19, C.ink, { a: 'right', w: 800 }); } }
export function disc(x: number, y: number, r: number, f: string): void { circ(x, y + r * .1, r, shade(f, f[1] < '4' ? .28 : -.3)); circ(x, y - r * .03, r, f); g.globalAlpha *= .35; circ(x, y - r * .03, r * .7, null, f[1] < '4' ? '#fff' : '#000', Math.max(1, r * .07)); g.globalAlpha /= .35; }
export const BLACK = '#22313a', WHITE = '#fbf8ef', RED = '#dd4330', YEL = '#f5bb1f', BLUE = '#2f78e0';
/** Ergebnis melden */
export const finish = (c: Host, w: number, t = '') => c.anim(c.calm ? 300 : 700, () => {}, () => c.result(w, t));
