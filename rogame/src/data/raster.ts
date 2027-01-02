/**
 * Wandelt eine kurze Zeichenbeschreibung in ein Raster um.
 * Koordinaten laufen von -1 bis 1, y zeigt nach unten. Befehle, durch ; getrennt:
 *   e x y rx ry farbe [drehung]   Ellipse
 *   r x0 y0 x1 y1 farbe           Rechteck
 *   p farbe x y x y ...           Vieleck
 *   l x1 y1 x2 y2 breite farbe    Linie mit runden Enden
 * Ein = davor zeichnet die Form zusätzlich gespiegelt.
 */
type Hit = (x: number, y: number) => boolean;
interface Shape { col: string; hit: Hit; }

function shape(cmd: string): Shape {
  const t = cmd.trim().split(/\s+/), k = t[0];
  if (k === 'p') {
    const pts: [number, number][] = [];
    for (let i = 2; i + 1 < t.length; i += 2) pts.push([+t[i], +t[i + 1]]);
    return { col: t[1], hit: (x, y) => {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    } };
  }
  const a = +t[1], b = +t[2], c = +t[3], d = +t[4];
  if (k === 'e') {
    const an = (+(t[6] ?? 0)) * Math.PI / 180, co = Math.cos(an), si = Math.sin(an);
    return { col: t[5], hit: (x, y) => {
      const u = (x - a) * co + (y - b) * si, v = (y - b) * co - (x - a) * si;
      return u * u / (c * c) + v * v / (d * d) <= 1;
    } };
  }
  if (k === 'r') return { col: t[5], hit: (x, y) => x >= a && x <= c && y >= b && y <= d };
  if (k === 'l') {
    const w = +t[5] / 2, dx = c - a, dy = d - b, len = dx * dx + dy * dy || 1;
    return { col: t[6], hit: (x, y) => {
      const f = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / len));
      return (x - a - f * dx) ** 2 + (y - b - f * dy) ** 2 <= w * w;
    } };
  }
  throw new Error('Unbekannter Zeichenbefehl: ' + cmd);
}

export function rasterize(src: string, size: number): string[] {
  const shapes: Shape[] = [];
  for (const raw of src.split(';')) {
    const cmd = raw.trim();
    if (!cmd) continue;
    const s = shape(cmd.replace(/^=/, ''));
    shapes.push(s);
    if (cmd[0] === '=') shapes.push({ col: s.col, hit: (x, y) => s.hit(-x, y) });
  }
  const out: string[] = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + .5) / size * 2 - 1, v = (y + .5) / size * 2 - 1;
    let c = '.';
    for (const s of shapes) if (s.hit(u, v)) c = s.col;
    out.push(c);
  }
  return out;
}
