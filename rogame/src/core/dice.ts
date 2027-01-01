import { circ, at, rr } from './draw';
const P: [number, number][][] = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
/** Würfel mit Mittelpunkt x, y und Kantenlänge s */
export function die(n: number, x: number, y: number, s: number, o: { rot?: number; f?: string; hot?: boolean; dim?: boolean; ring?: string } = {}): void { at(x, y, o.rot ?? 0, s, () => { rr(-.5, -.45, 1, 1, .2, 'rgba(0,0,0,.28)'); rr(-.5, -.5, 1, 1, .2, o.f ?? (o.hot ? '#ffe08a' : o.dim ? '#c9ced0' : '#fffefb'), o.ring ?? '#9fb0b8', o.ring ? .07 : .03); for (const [a, b] of P[n] ?? []) circ(a * .25, b * .25, .1, '#16262e'); }); }
