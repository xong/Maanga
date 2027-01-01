/** Fingersteuerung für fallende Steine: ziehen verschiebt, tippen dreht, wischen nach unten lässt fallen. */
export class Pad {
  private o: [number, number] | null = null; private t = 0; private moved = false; private ly = 0; private vy = 0; private lt = 0; cell = 30;
  constructor(private on: { side: (d: number) => void; turn: () => void; soft: () => void; hard: () => void }) {}
  down(x: number, y: number): void { this.o = [x, y]; this.t = performance.now(); this.moved = false; this.ly = y; this.lt = this.t; this.vy = 0; }
  move(x: number, y: number): void {
    if (!this.o) return; const u = this.cell * .92, n = performance.now(); if (n > this.lt) { this.vy = this.vy * .5 + (y - this.ly) / (n - this.lt) * .5; this.ly = y; this.lt = n; }
    while (Math.abs(x - this.o[0]) > u) { const d = Math.sign(x - this.o[0]); this.o[0] += d * u; this.o[1] = y; this.moved = true; this.on.side(d); }
    while (y - this.o[1] > u && this.vy < .9) { this.o[1] += u; this.moved = true; this.on.soft(); }
  }
  up(x: number, y: number): void { if (!this.o) return; const dx = x - this.o[0], dy = y - this.o[1]; if (dy > this.cell * 1.1 && dy > Math.abs(dx) * 1.3 && this.vy > .35) this.on.hard(); else if (!this.moved && Math.hypot(dx, dy) < 16 && performance.now() - this.t < 400) this.on.turn(); this.o = null; }
  drop(): void { this.o = null; }
}
