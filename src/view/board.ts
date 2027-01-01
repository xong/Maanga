/** Zeichnet ein laufendes Rätsel und spielt die Bisse der Logik als Ameisenzug ab. */
import { COLORS } from '../core/palette';
import { Bite, Level, Puzzle, Squad } from '../core/puzzle';
import { Skin, antFrames } from './ant';

export interface ViewOptions { skin: Skin; symbols: boolean; calm: boolean; speed: number; crew: number; }
interface Pt { x: number; y: number }
interface Ant {
  bite: Bite; color: string; pts: Pt[]; cells: number[]; k: number; back: boolean;
  x: number; y: number; a: number; wait: number; ox: number; oy: number; f: number; fly: boolean;
}
interface Seat { squad: Squad; queue: Bite[]; count: number; next: number; born: number; }
interface Bit { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number; }
interface Tile { x: number; y: number; s: number; shake: number; }
const INK = '#1d2b4f';

export class BoardView {
  onTap: (col: number) => void = () => {};
  onPick: (id: number) => void = () => {};
  onSlot: (slot: number) => void = () => {};
  onBite: (color: number, key: boolean) => void = () => {};
  onIdle: () => void = () => {};
  /** Auswahlmodus für Hilfen: Schlange oder Nestplätze leuchten auf. */
  mode: 'play' | 'grab' | 'fly' = 'play';
  coach = false;
  fast = false;

  private g: CanvasRenderingContext2D;
  private pic = document.createElement('canvas');
  private frames: HTMLCanvasElement[] = []; private wings: HTMLCanvasElement[] = [];
  private vhp: Uint8Array; private light: Uint8Array; private dirty = true;
  private seats: (Seat | null)[] = [];
  private ants: Ant[] = []; private bits: Bit[] = [];
  private tiles = new Map<number, Tile>();
  private w = 0; private h = 0; private dpr = 1;
  private cell = 10; private bx = 0; private by = 0; private slotY = 0; private slotS = 50; private trayY = 0; private tile = 60; private hole: Pt = { x: 0, y: 0 };
  /** Verschiebung der hinteren Reihen, damit sich lange Schlangen ganz ansehen lassen. */
  private scroll = 0; private drag: { id: number; x: number; y: number; from: number; moved: boolean } | null = null;
  private raf = 0; private last = 0; private time = 0; private wasBusy = false;
  private ro: ResizeObserver;

  constructor(private cv: HTMLCanvasElement, private p: Puzzle, private o: ViewOptions) {
    this.g = cv.getContext('2d')!;
    this.vhp = p.hp.slice(); this.light = new Uint8Array(this.vhp.length);
    this.sync();
    this.ro = new ResizeObserver(() => this.layout()); this.ro.observe(cv);
    this.layout();
    cv.addEventListener('pointerdown', this.down);
    cv.addEventListener('pointermove', this.move); cv.addEventListener('pointerup', this.up); cv.addEventListener('pointercancel', this.up);
    this.raf = requestAnimationFrame(this.frame);
  }
  destroy(): void { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.cv.removeEventListener('pointerdown', this.down); this.cv.removeEventListener('pointermove', this.move); this.cv.removeEventListener('pointerup', this.up); this.cv.removeEventListener('pointercancel', this.up); }
  private get level(): Level { return this.p.level; }
  get busy(): boolean { return this.ants.some(a => !a.back) || this.seats.some(s => s && s.queue.length > 0); }
  get removed(): number { let t = 0, d = 0; const ice = new Set(this.level.ice); this.level.cells.forEach((c, i) => { if (c >= 0) { const n = ice.has(i) ? 2 : 1; t += n; d += n - this.vhp[i]; } }); return d / t; }

  /** Anzeige hart auf den Stand der Logik setzen, etwa nach „Zurück“. */
  sync(): void {
    this.vhp = this.p.hp.slice(); this.ants = []; this.dirty = true;
    this.seats = this.p.slots.map(s => s && { squad: s.squad, queue: [], count: s.left, next: 0, born: this.time });
  }
  growSlots(): void { this.seats.push(null); this.layout(); }
  /** Übernimmt die Bisse eines Zuges; neue Trupps bekommen einen sichtbaren Platz. */
  play(bites: Bite[], added: Squad[]): void {
    for (const s of added) {
      const i = this.seats.indexOf(null);
      const seat: Seat = { squad: s, queue: [], count: s.n, next: this.time + .12, born: this.time };
      if (i >= 0) this.seats[i] = seat; else this.seats.push(seat);
      this.tiles.delete(s.id);
    }
    for (const b of bites) this.seats.find(s => s?.squad.id === b.squad)?.queue.push(b);
    this.wasBusy = true; this.scroll = 0;
  }
  visualFree(): number { return this.seats.filter(s => !s).length; }
  shake(col: number): void { const s = this.p.front(col); const t = s && this.tiles.get(s.id); if (t) t.shake = 1; }

  // ---------- Aufbau ----------
  private layout(): void {
    const r = this.cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.dpr = Math.min(2.5, devicePixelRatio || 1);
    this.w = r.width; this.h = r.height;
    this.cv.width = Math.round(r.width * this.dpr); this.cv.height = Math.round(r.height * this.dpr);
    const n = this.level.w, inner = Math.min(this.w, 560);
    const board = Math.min(inner - 44, this.h * .53);
    this.cell = Math.floor(board / n * this.dpr) / this.dpr;
    const size = this.cell * n;
    this.bx = (this.w - size) / 2; this.by = 20;
    this.slotS = Math.min(58, (inner - 20) / Math.max(5, this.seats.length) - 8, this.h * .1);
    this.hole = { x: this.w / 2, y: this.by + size + 21 };
    this.slotY = this.by + size + 40;
    this.trayY = this.slotY + this.slotS + 20;
    const cols = this.level.cols.length;
    this.tile = Math.max(38, Math.min(70, (inner - 16) / cols - 10, (this.h - this.trayY) / 2.6));
    const a = Math.max(13, this.cell * 1.55) * this.dpr;
    this.frames = antFrames(this.o.skin, a); this.wings = antFrames(this.o.skin, a * 1.3, true);
    this.pic.width = Math.round(size * this.dpr); this.pic.height = this.pic.width; this.dirty = true;
    this.tiles.clear();
  }
  private slotPos(i: number): Pt {
    const n = this.seats.length, st = this.slotS + 8;
    return { x: this.w / 2 + (i - (n - 1) / 2) * st, y: this.slotY + this.slotS / 2 };
  }
  private tilePos(col: number, row: number): Tile {
    const n = this.level.cols.length, st = this.tile + 10;
    return { x: this.w / 2 + (col - (n - 1) / 2) * st, y: this.trayY + this.tile / 2 + (row ? this.tile * .92 + 8 + (row - 1) * (this.tile * .74 + 6) : 0), s: row ? .74 : 1, shake: 0 };
  }
  private padPt(q: number): Pt { const W = this.p.W; return { x: this.bx + (q % W - .5) * this.cell, y: this.by + (Math.floor(q / W) - .5) * this.cell }; }

  private down = (e: PointerEvent): void => {
    const r = this.cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    for (let i = 0; i < this.seats.length; i++) {
      const s = this.slotPos(i);
      if (Math.abs(x - s.x) < this.slotS / 2 + 3 && Math.abs(y - s.y) < this.slotS / 2 + 4) { this.onSlot(i); return; }
    }
    if (y < this.trayY - 6) return;
    // Vorderste Reihe reagiert sofort, dahinter entscheidet sich Tippen oder Ziehen beim Loslassen.
    if (y < this.rearTop() && this.press(x, y, 0, 1)) return;
    this.drag = { id: e.pointerId, x, y, from: this.scroll, moved: false };
    this.cv.setPointerCapture(e.pointerId);
  };
  private rearTop(): number { return this.trayY + this.tile + 4; }
  private press(x: number, y: number, from: number, to: number): boolean {
    for (let c = 0; c < this.level.cols.length; c++) {
      const q = this.p.queue(c);
      for (let row = from; row < Math.min(to, q.length); row++) {
        const t = this.tilePos(c, row), half = this.tile * t.s / 2 + 5, ty = t.y - (row ? this.scroll : 0);
        if (Math.abs(x - t.x) < half && Math.abs(y - ty) < half) {
          if (this.mode === 'grab') this.onPick(q[row].id); else this.onTap(c);
          return true;
        }
      }
    }
    return false;
  }
  private maxScroll(): number {
    const rows = Math.max(...this.level.cols.map((_, c) => this.p.queue(c).length));
    return rows < 2 ? 0 : Math.max(0, this.tilePos(0, rows - 1).y + this.tile * .37 + 10 - this.h);
  }
  private move = (e: PointerEvent): void => {
    if (!this.drag || e.pointerId !== this.drag.id) return;
    const dy = e.clientY - this.cv.getBoundingClientRect().top - this.drag.y;
    if (Math.abs(dy) > 8) this.drag.moved = true;
    if (this.drag.moved) this.scroll = Math.max(0, Math.min(this.maxScroll(), this.drag.from - dy));
  };
  private up = (e: PointerEvent): void => {
    const d = this.drag; if (!d || e.pointerId !== d.id) return;
    this.drag = null;
    if (!d.moved && e.type === 'pointerup') this.press(d.x, d.y, 1, 99);
  };
  /** Platznummer der Logik zum sichtbaren Platz. */
  logicSlot(i: number): number { const s = this.seats[i]; return s ? this.p.slots.findIndex(a => a?.squad.id === s.squad.id) : -1; }

  // ---------- Bewegung ----------
  private spawn(seat: Seat, i: number): void {
    const b = seat.queue.shift()!; seat.count--;
    const s = this.slotPos(i), fly = b.path.length === 0;
    const cells = fly ? [-1, this.p.pad(b.cell)] : [-1, ...b.path];
    const pts = cells.map(c => c < 0 ? s : this.padPt(c)), j = this.cell * .5;
    this.ants.push({ bite: b, color: COLORS[this.level.palette[seat.squad.c]].hex, pts, cells, k: 1, back: false, x: s.x, y: s.y, a: -Math.PI / 2, wait: 0, ox: (Math.random() - .5) * j, oy: (Math.random() - .5) * j, f: Math.random() * 4, fly });
  }
  private step(dt: number): void {
    const boost = (this.fast ? 2.2 : 1), v = this.cell * (10.5 + 2.4 * this.o.speed) * boost;
    const gap = .075 / (1 + .22 * this.o.crew) / boost;
    this.seats.forEach((s, i) => {
      if (!s) return;
      while (s.queue.length && this.time >= s.next) { this.spawn(s, i); s.next = Math.max(s.next + gap, this.time - .05); }
      if (s.count <= 0 && !s.queue.length) this.seats[i] = null;
    });
    for (const a of this.ants) {
      if (a.wait > 0) { a.wait -= dt * boost; continue; }
      let left = v * dt * (a.fly ? 1.5 : 1);
      while (left > 0) {
        const goal = !a.back && a.k === a.pts.length - 1;
        if (a.k < 0 || a.k >= a.pts.length) break;
        if (!a.back && !goal && a.cells[a.k] >= 0) { const c = this.p.unpad(a.cells[a.k]); if (c >= 0 && this.vhp[c] > 0) break; }
        const t = a.pts[a.k], dx = t.x + a.ox - a.x, dy = t.y + a.oy - a.y, d = Math.hypot(dx, dy);
        if (d > .01) a.a = Math.atan2(dy, dx);
        const stop = goal && !a.fly ? this.cell * .75 : 0;
        if (d - stop > left) { a.x += dx / d * left; a.y += dy / d * left; a.f += left / this.cell * 1.6; break; }
        if (d > .01) { const m = Math.max(0, d - stop) / d; a.x += dx * m; a.y += dy * m; a.f += m; }
        left -= Math.max(0, d - stop);
        if (goal) { this.hit(a); a.back = true; a.k--; a.wait = .05; if (a.cells[a.k] < 0) a.pts[a.k] = this.hole; break; }
        a.k += a.back ? -1 : 1;
        if (a.back && a.k === 0) a.pts[0] = this.hole;
      }
    }
    this.ants = this.ants.filter(a => a.k >= 0);
    for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 420 * dt; b.life -= dt; }
    this.bits = this.bits.filter(b => b.life > 0);
    const busy = this.busy;
    if (this.wasBusy && !busy) { this.wasBusy = false; this.onIdle(); }
  }
  private hit(a: Ant): void {
    const c = a.bite.cell; if (this.vhp[c]) this.vhp[c]--;
    this.dirty = true;
    this.onBite(this.level.cells[c], a.bite.key);
    if (!this.o.calm && this.bits.length < 160) {
      const q = this.padPt(this.p.pad(c));
      for (let i = 0; i < 2; i++) this.bits.push({ ...q, vx: (Math.random() - .5) * 90, vy: -40 - Math.random() * 70, life: .35, color: a.bite.gone ? a.color : '#e8f7ff', size: this.cell * .28 });
    }
  }
  confetti(): void {
    if (this.o.calm) return;
    for (let i = 0; i < 90; i++) this.bits.push({ x: this.w * Math.random(), y: this.by + Math.random() * 40, vx: (Math.random() - .5) * 220, vy: -160 * Math.random(), life: 1 + Math.random(), color: COLORS[this.level.palette[i % this.level.palette.length]].hex, size: 7 });
  }

  // ---------- Zeichnen ----------
  private frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(.05, (now - this.last) / 1000 || 0); this.last = now; this.time += dt;
    this.step(dt); this.draw(dt);
  };
  private paintPicture(): void {
    this.dirty = false;
    const g = this.pic.getContext('2d')!, n = this.level.w, c = this.cell * this.dpr, W = this.p.W;
    // Sichtbar erreichbare Steinchen bestimmen
    const seen = new Uint8Array(W * this.p.H), st = [0]; seen[0] = 1; this.light.fill(0);
    while (st.length) {
      const q = st.pop()!, x = q % W, y = Math.floor(q / W);
      for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (a < 0 || b < 0 || a >= W || b >= this.p.H) continue;
        const m = b * W + a; if (seen[m]) continue;
        const u = this.p.unpad(m);
        if (u >= 0 && this.vhp[u] > 0) { this.light[u] = 1; continue; }
        seen[m] = 1; st.push(m);
      }
    }
    g.clearRect(0, 0, this.pic.width, this.pic.height);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${c * .62}px sans-serif`;
    for (let i = 0; i < this.vhp.length; i++) {
      if (!this.vhp[i]) continue;
      const x = i % n * c, y = Math.floor(i / n) * c, col = this.level.palette[this.level.cells[i]], r = c * .2;
      g.fillStyle = COLORS[col].hex; g.beginPath(); g.roundRect(x + .5, y + .5, c - 1, c - 1, r); g.fill();
      if (this.light[i]) {
        g.fillStyle = 'rgba(255,255,255,.38)'; g.fillRect(x + r, y + c * .1, c - 2 * r, c * .14);
        g.fillStyle = 'rgba(10,20,50,.2)'; g.fillRect(x + r, y + c * .8, c - 2 * r, c * .13);
      } else { g.fillStyle = 'rgba(20,28,60,.17)'; g.fillRect(x, y, c, c); }
      if (this.vhp[i] > 1) {
        g.fillStyle = 'rgba(214,242,255,.72)'; g.beginPath(); g.roundRect(x + .5, y + .5, c - 1, c - 1, r); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, c * .08); g.beginPath(); g.moveTo(x + c * .25, y + c * .6); g.lineTo(x + c * .6, y + c * .25); g.stroke();
      }
      if (this.o.symbols) { g.fillStyle = 'kbnvzdrm'.includes(col) ? 'rgba(255,255,255,.8)' : 'rgba(20,28,60,.7)'; g.fillText(COLORS[col].sym, x + c / 2, y + c * .54); }
      if (i === this.level.key) this.keyIcon(g, x + c / 2, y + c / 2, c * 1.05);
    }
  }
  private keyIcon(g: CanvasRenderingContext2D, x: number, y: number, s: number): void {
    g.save(); g.translate(x, y); g.scale(s / 20, s / 20);
    for (const [w, c] of [[6, INK], [2.8, '#ffd23f']] as const) {
      g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round';
      g.beginPath(); g.arc(-4, 0, 3.6, 0, 7); g.moveTo(0, 0); g.lineTo(8, 0); g.moveTo(5, 0); g.lineTo(5, 3); g.moveTo(8, 0); g.lineTo(8, 3); g.stroke();
    }
    g.restore();
  }
  private lockIcon(x: number, y: number, s: number): void {
    const g = this.g; g.save(); g.translate(x, y); g.scale(s / 20, s / 20);
    g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.beginPath(); g.arc(0, -2, 4.5, Math.PI, 0); g.stroke();
    g.fillStyle = '#ffd23f'; g.beginPath(); g.roundRect(-7, -2, 14, 10, 2.5); g.fill();
    g.fillStyle = INK; g.beginPath(); g.arc(0, 3, 1.8, 0, 7); g.fill(); g.restore();
  }
  /** Trupp-Kachel: Farbe, Ameise und Anzahl. */
  private squad(s: Squad, x: number, y: number, size: number, count: number, front: boolean, inTray: boolean): void {
    const g = this.g, h = size / 2, hidden = inTray && s.hidden && !front, col = this.level.palette[s.c];
    const hex = hidden ? '#7d88a8' : COLORS[col].hex, dark = !hidden && !'kbnvzdrm'.includes(col);
    g.fillStyle = 'rgba(15,25,60,.28)'; g.beginPath(); g.roundRect(x - h, y - h + size * .08, size, size, size * .24); g.fill();
    g.fillStyle = hex; g.beginPath(); g.roundRect(x - h, y - h, size, size, size * .24); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.beginPath(); g.roundRect(x - h + 2.5, y - h + 2.5, size - 5, size - 5, size * .2); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = dark ? INK : '#fff';
    if (hidden) { g.font = `800 ${size * .56}px Grandstander, sans-serif`; g.fillText('?', x, y + size * .05); }
    else {
      const f = this.frames[0], a = size * .5;
      if (f) {
        g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(x, y - size * .17, a * .56, a * .38, 0, 0, 7); g.fill();
        g.drawImage(this.wings.length && s.id < 0 ? this.wings[0] : f, x - a / 2, y - size * .17 - a / 2, a, a);
      }
      g.fillStyle = dark ? INK : '#fff'; g.font = `800 ${size * .4}px Grandstander, sans-serif`; g.fillText(String(count), x, y + size * .27);
      if (this.o.symbols) { g.font = `700 ${size * .24}px sans-serif`; g.fillText(COLORS[col].sym, x - size * .32, y + size * .25); }
    }
    if (!inTray) return;
    if (this.p.isFrozen(s)) {
      g.fillStyle = 'rgba(200,236,255,.84)'; g.beginPath(); g.roundRect(x - h, y - h, size, size, size * .24); g.fill();
      g.strokeStyle = '#4a9ed6'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { const an = i * Math.PI / 3, r = size * .17; g.beginPath(); g.moveTo(x - Math.cos(an) * r, y - size * .17 - Math.sin(an) * r); g.lineTo(x + Math.cos(an) * r, y - size * .17 + Math.sin(an) * r); g.stroke(); }
      g.fillStyle = '#1c5f92'; g.font = `800 ${size * .38}px Grandstander, sans-serif`; g.fillText(String(s.frozen! - this.p.sent), x, y + size * .27);
      g.fillStyle = hidden ? '#7d88a8' : hex; g.beginPath(); g.arc(x + h * .68, y - h * .68, size * .11, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.stroke();
    } else if (this.p.isLocked(s)) {
      g.fillStyle = 'rgba(29,43,79,.55)'; g.beginPath(); g.roundRect(x - h, y - h, size, size, size * .24); g.fill();
      this.lockIcon(x, y - size * .04, size * .62);
    }
  }
  private draw(dt: number): void {
    const g = this.g, n = this.level.w, size = this.cell * n, d = this.dpr;
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.w, this.h);
    // Teller unter dem Bild
    const m = this.cell * .5 + 7;
    g.fillStyle = 'rgba(15,25,60,.22)'; g.beginPath(); g.roundRect(this.bx - m, this.by - m + 5, size + 2 * m, size + 2 * m, 16); g.fill();
    g.fillStyle = '#fffdf6'; g.beginPath(); g.roundRect(this.bx - m, this.by - m, size + 2 * m, size + 2 * m, 16); g.fill();
    if (this.dirty) this.paintPicture();
    g.drawImage(this.pic, this.bx, this.by, size, size);
    // Nesteingang
    g.fillStyle = '#b98352'; g.beginPath(); g.ellipse(this.hole.x, this.hole.y + 2, 34, 11, 0, 0, 7); g.fill();
    g.fillStyle = '#3a2216'; g.beginPath(); g.ellipse(this.hole.x, this.hole.y, 19, 6, 0, 0, 7); g.fill();
    // Nestplätze
    if (!this.drag && this.scroll > 0) this.scroll = Math.min(this.scroll, this.maxScroll());
    const pulse = .5 + .5 * Math.sin(this.time * 5);
    for (let i = 0; i < this.seats.length; i++) {
      const q = this.slotPos(i), h = this.slotS / 2, s = this.seats[i];
      g.fillStyle = 'rgba(20,32,75,.42)'; g.beginPath(); g.roundRect(q.x - h, q.y - h, this.slotS, this.slotS, this.slotS * .26); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.5; g.stroke();
      if (s) {
        const pop = this.o.calm ? 1 : Math.min(1, .6 + (this.time - s.born) * 3);
        this.squad(s.squad, q.x, q.y, (this.slotS - 6) * pop, s.count, true, false);
        if (this.mode === 'fly') { g.strokeStyle = `rgba(255,210,63,${.5 + pulse * .5})`; g.lineWidth = 4; g.beginPath(); g.roundRect(q.x - h, q.y - h, this.slotS, this.slotS, this.slotS * .26); g.stroke(); }
      }
    }
    // Warteschlangen
    const ease = this.o.calm ? 1 : 1 - Math.exp(-dt * 14), at = new Map<number, Tile>();
    for (let c = this.level.cols.length - 1; c >= 0; c--) {
      const q = this.p.queue(c);
      for (let row = q.length - 1; row >= 0; row--) {
        const goal = this.tilePos(c, row); if (goal.y - this.tile - this.scroll > this.h) continue;
        let t = this.tiles.get(q[row].id); if (!t) this.tiles.set(q[row].id, t = { ...goal });
        t.x += (goal.x - t.x) * ease; t.y += (goal.y - t.y) * ease; t.s += (goal.s - t.s) * ease; t.shake = Math.max(0, t.shake - dt * 3);
        at.set(q[row].id, t);
      }
    }
    const fronts = new Set(this.level.cols.map((_, c) => this.p.front(c)?.id));
    const shownY = (s: Squad, t: Tile) => t.y - (fronts.has(s.id) ? 0 : this.scroll);
    const clipRear = () => { g.save(); if (this.scroll > 0) { g.beginPath(); g.rect(0, this.rearTop(), this.w, this.h); g.clip(); } };
    clipRear();
    for (let c = 0; c < this.level.cols.length; c++) this.p.queue(c).forEach(s => {
      const a = at.get(s.id), b = s.link !== undefined ? at.get(s.link) : undefined, mate = this.p.level.cols.flat().find(o => o.id === s.link);
      if (!a || !b || !mate || s.id > s.link!) return;
      for (const [w, col] of [[9, INK], [5, '#e8b45c']] as const) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(a.x, shownY(s, a)); g.lineTo(b.x, shownY(mate, b)); g.stroke(); }
    });
    g.restore();
    for (let c = 0; c < this.level.cols.length; c++) {
      const q = this.p.queue(c);
      for (let row = q.length - 1; row >= 0; row--) {
        const s = q[row], t = at.get(s.id); if (!t) continue;
        const x = t.x + Math.sin(t.shake * 18) * 5 * t.shake, front = row === 0, y = shownY(s, t);
        if (!front) clipRear();
        g.globalAlpha = front || this.mode === 'grab' ? 1 : .8;
        const hot = this.coach && front && !this.p.blocked(c) && this.p.exposedOf(s.c) >= Math.min(4, s.n) && !this.busy;
        this.squad(s, x, y, this.tile * t.s * (hot && !this.o.calm ? 1 + pulse * .05 : 1), s.n, front, true);
        g.globalAlpha = 1;
        if (hot || this.mode === 'grab') { const k = this.tile * t.s; g.strokeStyle = `rgba(255,210,63,${.45 + pulse * .55})`; g.lineWidth = 4; g.beginPath(); g.roundRect(x - k / 2 - 2, y - k / 2 - 2, k + 4, k + 4, k * .26); g.stroke(); }
        if (s.link !== undefined) { g.fillStyle = '#e8b45c'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(x + this.tile * t.s * .4, y - this.tile * t.s * .4, 6, 0, 7); g.fill(); g.stroke(); }
        if (!front) g.restore();
      }
    }
    // Pfeil, solange unten noch Trupps verborgen sind
    if (this.maxScroll() - this.scroll > 14) {
      g.fillStyle = INK; g.beginPath(); g.roundRect(this.w - 46, this.h - 44, 36, 36, 12); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(this.w - 35, this.h - 30); g.lineTo(this.w - 28, this.h - 22); g.lineTo(this.w - 21, this.h - 30); g.stroke();
    }
    // Ameisen
    const as = Math.max(13, this.cell * 1.55);
    for (const a of this.ants) {
      const f = (a.fly ? this.wings : this.frames)[Math.floor(a.f) & 3], z = a.fly ? as * 1.3 : as;
      const co = Math.cos(a.a), si = Math.sin(a.a);
      g.setTransform(d * co, d * si, -d * si, d * co, a.x * d, a.y * d);
      g.drawImage(f, -z / 2, -z / 2, z, z);
      if (a.back) { g.fillStyle = a.bite.gone ? a.color : '#d6f2ff'; g.strokeStyle = 'rgba(20,28,60,.45)'; g.lineWidth = 1; const k = this.cell * .62; g.beginPath(); g.roundRect(z * .24, -k / 2, k, k, 2); g.fill(); g.stroke(); }
    }
    g.setTransform(d, 0, 0, d, 0, 0);
    for (const b of this.bits) { g.globalAlpha = Math.min(1, b.life * 3); g.fillStyle = b.color; g.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size); }
    g.globalAlpha = 1;
  }
}
