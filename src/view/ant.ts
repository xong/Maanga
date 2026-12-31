/** Ameisen-Sprites, einmal vorgezeichnet und danach nur noch gedreht kopiert. */
export interface Skin { id: string; name: string; body: string; shine: string; price: number; extra?: 'leaf' | 'hat' | 'glow'; }
export const SKINS: Skin[] = [
  { id: 'wald', name: 'Waldameise', body: '#4a2a1c', shine: '#9c5a35', price: 0 },
  { id: 'feuer', name: 'Feuerameise', body: '#a8271c', shine: '#f08a5c', price: 150 },
  { id: 'blatt', name: 'Blattschneider', body: '#2f5a2c', shine: '#8fc25a', price: 250, extra: 'leaf' },
  { id: 'nacht', name: 'Glühameise', body: '#20264f', shine: '#ffe36e', price: 350, extra: 'glow' },
  { id: 'fest', name: 'Festameise', body: '#6b2d7e', shine: '#d99bea', price: 450, extra: 'hat' },
  { id: 'gold', name: 'Goldameise', body: '#b97a0a', shine: '#ffe48a', price: 800 },
];
/** Zeichnet eine nach rechts laufende Ameise in ein Quadrat der Kantenlänge s. */
export function drawAnt(g: CanvasRenderingContext2D, s: number, skin: Skin, step: number, wings = false): void {
  g.save(); g.translate(s / 2, s / 2); g.scale(s / 40, s / 40);
  if (skin.extra === 'glow') { g.fillStyle = 'rgba(255,227,110,.35)'; g.beginPath(); g.arc(-9, 0, 11, 0, 7); g.fill(); }
  g.strokeStyle = skin.body; g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const sw = Math.sin(step * Math.PI + i * 2.1 + (side > 0 ? Math.PI : 0)) * 3.2, x = (i - 1) * 4;
    g.beginPath(); g.moveTo(x, side * 2); g.lineTo(x + (i - 1) * 3 + sw * .5, side * 8); g.lineTo(x + (i - 1) * 6 + sw, side * 13); g.stroke();
  }
  g.lineWidth = 1.5;
  for (const side of [-1, 1]) { g.beginPath(); g.moveTo(13, side * 2); g.lineTo(16, side * 6); g.lineTo(19.5, side * 5); g.stroke(); }
  if (wings) { g.fillStyle = 'rgba(255,255,255,.75)'; for (const side of [-1, 1]) { g.beginPath(); g.ellipse(-4, side * 8, 10, 4.5, side * -.5, 0, 7); g.fill(); } }
  g.fillStyle = skin.body;
  for (const [x, rx, ry] of [[-9.5, 7.5, 6], [1, 4.5, 3.6], [10, 5.2, 5]]) { g.beginPath(); g.ellipse(x, 0, rx, ry, 0, 0, 7); g.fill(); }
  g.fillStyle = skin.shine; g.globalAlpha = .75;
  g.beginPath(); g.ellipse(-10.5, -2, 3.8, 1.9, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(9.5, -1.8, 2.2, 1.2, 0, 0, 7); g.fill();
  g.globalAlpha = 1;
  if (skin.extra === 'leaf') { g.fillStyle = '#8fd14f'; g.beginPath(); g.ellipse(-9, 0, 5, 2.6, .5, 0, 7); g.fill(); }
  if (skin.extra === 'hat') { g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(7, -4.5); g.lineTo(13, -4.5); g.lineTo(10, -13); g.fill(); g.fillStyle = '#ff5d8f'; g.beginPath(); g.arc(10, -13, 2, 0, 7); g.fill(); }
  g.restore();
}
export function antFrames(skin: Skin, px: number, wings = false): HTMLCanvasElement[] {
  return [0, .5, 1, 1.5].map(f => {
    const c = document.createElement('canvas'); c.width = c.height = Math.max(8, Math.ceil(px));
    drawAnt(c.getContext('2d')!, c.width, skin, f, wings); return c;
  });
}
