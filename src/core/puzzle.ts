/**
 * Regeln des Bilderrätsels, ohne jede Darstellung.
 *
 * Ein Trupp wird auf einen Nestplatz geschickt und holt Steinchen seiner Farbe,
 * solange welche von außen erreichbar sind. Die Logik löst jeden Zug sofort bis
 * zum Stillstand auf und liefert die Bisse als Ereignisliste, die Anzeige spielt
 * sie danach ab. So hängt der Ausgang nie von der Animationsgeschwindigkeit ab.
 */
export interface Squad {
  id: number;
  c: number;        // Farbindex
  n: number;        // Zahl der Ameisen
  hidden?: boolean; // Farbe erst sichtbar, wenn der Trupp vorn steht
  frozen?: number;  // taut auf, sobald so viele Trupps losgeschickt wurden
  link?: number;    // id des Partners, beide starten gemeinsam
  lock?: boolean;   // braucht den Schlüssel aus dem Bild
}
export interface Level {
  name: string;
  w: number; h: number;
  palette: string[];    // Farbbuchstaben
  cells: number[];      // -1 leer, sonst Farbindex
  ice: number[];        // Zellen, die zwei Bisse brauchen
  key: number;          // Zelle mit Schlüssel oder -1
  cols: Squad[][];
  slots: number;
  diff: number;         // 0 leicht, 1 mittel, 2 schwer, 3 sehr schwer
}
export interface Active { squad: Squad; left: number; }
export interface Bite {
  squad: number; cell: number; gone: boolean; key: boolean;
  /** Weg in Randkoordinaten (Index im um 1 erweiterten Raster), vom Nest zum Ziel. */
  path: number[];
}
interface Snapshot {
  hp: Uint8Array; dist: Int16Array; near: Int16Array; heads: number[]; slots: (Active | null)[];
  order: number[]; sent: number; left: number; keyFound: boolean; taken: number[];
}
const FAR = 30000;

export class Puzzle {
  readonly W: number; readonly H: number;
  hp: Uint8Array;
  /** Laufweg von der unteren Außenkante durch freie Felder, FAR = nicht erreichbar. */
  dist: Int16Array;
  heads: number[];
  taken = new Set<number>();
  slots: (Active | null)[];
  order: number[] = [];
  sent = 0; left = 0; keyFound = false;
  private history: Snapshot[] = [];

  /** Zellen je Farbe (von unten nach oben) und ihre Randkoordinaten, spart viel Sucharbeit. */
  private byColor: number[][]; private pads: Int32Array;
  /** Nachbarn und Zellen zu Randkoordinaten, einmal berechnet und von Kopien geteilt. */
  private nb: number[][]; private cellAt: Int32Array;
  /** Laufweg bis neben ein Steinchen, FAR = noch eingeschlossen. Wird beim Freilegen mitgeführt. */
  private near: Int16Array;

  constructor(readonly level: Level, private readonly record = true) {
    const { w, h } = level;
    this.W = w + 2; this.H = h + 2;
    this.byColor = level.palette.map(() => []);
    for (let i = w * h - 1; i >= 0; i--) if (level.cells[i] >= 0) this.byColor[level.cells[i]].push(i);
    this.pads = Int32Array.from({ length: w * h }, (_, i) => (Math.floor(i / w) + 1) * this.W + (i % w) + 1);
    this.cellAt = new Int32Array(this.W * this.H).fill(-1);
    this.pads.forEach((q, i) => { this.cellAt[q] = i; });
    this.nb = Array.from(this.cellAt, (_, q) => this.adjacent(q));
    this.near = new Int16Array(w * h).fill(FAR);
    this.hp = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) this.hp[i] = level.cells[i] < 0 ? 0 : 1;
    for (const i of level.ice) if (this.hp[i]) this.hp[i] = 2;
    for (const v of this.hp) this.left += v;
    this.heads = level.cols.map(() => 0);
    this.slots = new Array(level.slots).fill(null);
    this.dist = new Int16Array(this.W * this.H).fill(FAR);
    const queue: number[] = [];
    for (let x = 0; x < this.W; x++) { const i = (this.H - 1) * this.W + x; this.dist[i] = 0; queue.push(i); }
    this.relax(queue);
  }

  pad(cell: number): number { return this.pads[cell]; }
  /** Zelle zum erweiterten Index oder -1 für den Rand. */
  unpad(p: number): number { return this.cellAt[p]; }
  private free(p: number): boolean { const c = this.cellAt[p]; return c < 0 || this.hp[c] === 0; }
  private neighbours(p: number): number[] { return this.nb[p]; }
  private adjacent(p: number): number[] {
    const x = p % this.W, r: number[] = [];
    if (x > 0) r.push(p - 1);
    if (x < this.W - 1) r.push(p + 1);
    if (p >= this.W) r.push(p - this.W);
    if (p < this.W * (this.H - 1)) r.push(p + this.W);
    return r;
  }
  private relax(queue: number[]): void {
    for (let q = 0; q < queue.length; q++) {
      const p = queue[q], d = this.dist[p] + 1;
      for (const n of this.nb[p]) {
        const c = this.cellAt[n];
        if (c >= 0 && this.hp[c] > 0) { if (this.near[c] >= d) this.near[c] = d - 1; }
        else if (this.dist[n] > d) { this.dist[n] = d; queue.push(n); }
      }
    }
  }
  exposed(cell: number): boolean { return this.hp[cell] > 0 && this.near[cell] < FAR; }
  exposedOf(c: number): number {
    let n = 0;
    for (const i of this.byColor[c]) if (this.near[i] < FAR && this.hp[i] > 0) n++;
    return n;
  }

  /** Vorderster Trupp einer Spalte; herausgegriffene Trupps werden übersprungen. */
  front(col: number): Squad | null { return this.level.cols[col][this.heads[col]] ?? null; }
  queue(col: number): Squad[] { return this.level.cols[col].slice(this.heads[col]).filter(s => !this.taken.has(s.id)); }
  freeSlots(): number { return this.slots.filter(s => !s).length; }
  isFrozen(s: Squad): boolean { return (s.frozen ?? 0) > this.sent; }
  isLocked(s: Squad): boolean { return !!s.lock && !this.keyFound; }
  private partnerCol(s: Squad): number {
    return s.link === undefined || this.taken.has(s.link) ? -1 : this.level.cols.findIndex(c => c.some(o => o.id === s.link));
  }
  /** Warum ein Trupp nicht losgeschickt werden kann, oder null, wenn es geht. */
  blocked(col: number): 'empty' | 'frozen' | 'locked' | 'link' | 'full' | null {
    const s = this.front(col);
    if (!s) return 'empty';
    if (this.isFrozen(s)) return 'frozen';
    if (this.isLocked(s)) return 'locked';
    const pc = this.partnerCol(s);
    if (pc >= 0) {
      const p = this.front(pc);
      if (!p || p.id !== s.link || this.isFrozen(p) || this.isLocked(p)) return 'link';
      return this.freeSlots() < 2 ? 'full' : null;
    }
    return this.freeSlots() < 1 ? 'full' : null;
  }
  moves(): number[] { return this.heads.map((_, i) => i).filter(i => !this.blocked(i)); }
  get won(): boolean { return this.left === 0; }
  get stuck(): boolean { return !this.won && this.moves().length === 0; }

  private advance(col: number): void {
    const c = this.level.cols[col];
    while (this.heads[col] < c.length && this.taken.has(c[this.heads[col]].id)) this.heads[col]++;
  }
  private seat(s: Squad): void {
    this.taken.add(s.id);
    this.slots[this.slots.indexOf(null)] = { squad: s, left: s.n };
    this.order.push(s.id); this.sent++;
  }
  send(col: number): Bite[] {
    if (this.blocked(col)) return [];
    this.save();
    const s = this.front(col)!, pc = this.partnerCol(s);
    this.seat(s); this.advance(col);
    if (pc >= 0) { this.seat(this.front(pc)!); this.advance(pc); }
    return this.resolve();
  }
  /** Hilfe „Greifer“: beliebigen freien Trupp aus der Schlange holen. */
  grab(id: number): Bite[] {
    const col = this.level.cols.findIndex(c => c.some(s => s.id === id));
    const s = this.level.cols[col]?.find(o => o.id === id);
    if (!s || this.taken.has(id) || !this.freeSlots()) return [];
    this.save(); this.seat(s); this.advance(col);
    return this.resolve();
  }
  /** Hilfe „Flugameisen“: ein wartender Trupp holt seine Steinchen auch von innen. */
  fly(slot: number): Bite[] {
    const a = this.slots[slot];
    if (!a) return [];
    this.save();
    const out: Bite[] = [], cells = this.level.cells;
    for (let i = cells.length - 1; i >= 0 && a.left > 0; i--)
      while (cells[i] === a.squad.c && this.hp[i] > 0 && a.left > 0) out.push(this.bite(a, i, []));
    this.release();
    return out.concat(this.resolve());
  }
  /** Nur für den Generator: Trupp ohne Warteschlange einsetzen. */
  inject(s: Squad): Bite[] { this.seat(s); return this.resolve(); }
  clone(): Puzzle {
    const p = Object.create(Puzzle.prototype) as Puzzle;
    return Object.assign(p, this, {
      hp: this.hp.slice(), dist: this.dist.slice(), near: this.near.slice(), heads: [...this.heads], taken: new Set(this.taken),
      slots: this.slots.map(s => s && { ...s }), order: [...this.order], history: [],
    });
  }
  addSlot(): void { this.slots.push(null); }

  private bite(a: Active, cell: number, path: number[]): Bite {
    a.left--; this.left--;
    const gone = --this.hp[cell] === 0;
    let key = false;
    if (gone) {
      const p = this.pad(cell);
      this.dist[p] = FAR;
      for (const n of this.neighbours(p)) if (this.free(n) && this.dist[n] < FAR) this.dist[p] = Math.min(this.dist[p], this.dist[n] + 1);
      if (this.dist[p] < FAR) this.relax([p]);
      if (cell === this.level.key) { this.keyFound = true; key = true; }
    }
    return { squad: a.squad.id, cell, gone, key, path };
  }
  private nearest(c: number): number {
    let best = -1, bd = FAR;
    for (const i of this.byColor[c]) if (this.near[i] < bd && this.hp[i] > 0) { bd = this.near[i]; best = i; }
    return best;
  }
  private trace(cell: number): number[] {
    const start = this.pad(cell); let p = -1;
    for (const n of this.neighbours(start)) if (this.dist[n] < FAR && (p < 0 || this.dist[n] < this.dist[p])) p = n;
    const path = [start];
    while (p >= 0) {
      path.push(p);
      if (this.dist[p] === 0) break;
      p = this.neighbours(p).find(n => this.dist[n] === this.dist[p] - 1) ?? -1;
    }
    return path.reverse();
  }
  private release(): void {
    this.slots.forEach((s, i) => { if (s && s.left === 0) { this.order = this.order.filter(o => o !== s.squad.id); this.slots[i] = null; } });
  }
  /** Reihum je ein Biss pro Trupp, bis sich nichts mehr bewegt. */
  private resolve(): Bite[] {
    const out: Bite[] = [];
    for (let moved = true; moved;) {
      moved = false;
      for (const id of this.order) {
        const a = this.slots.find(s => s?.squad.id === id);
        if (!a || a.left === 0) continue;
        const cell = this.nearest(a.squad.c);
        if (cell < 0) continue;
        const b = this.bite(a, cell, this.record ? this.trace(cell) : []);
        if (this.record) out.push(b);
        moved = true;
      }
    }
    this.release();
    return out;
  }

  private save(): void {
    if (!this.record) return;
    this.history.push({
      hp: this.hp.slice(), dist: this.dist.slice(), near: this.near.slice(), heads: [...this.heads],
      slots: this.slots.map(s => s && { ...s }), order: [...this.order],
      sent: this.sent, left: this.left, keyFound: this.keyFound, taken: [...this.taken],
    });
  }
  get canUndo(): boolean { return this.history.length > 0; }
  /** Nimmt den letzten Zug zurück. Ein Zusatzplatz bleibt dabei erhalten. */
  undo(): boolean {
    const s = this.history.pop();
    if (!s) return false;
    const size = this.slots.length;
    Object.assign(this, { hp: s.hp, dist: s.dist, near: s.near, heads: s.heads, slots: s.slots, order: s.order, sent: s.sent, left: s.left, keyFound: s.keyFound });
    this.taken = new Set(s.taken);
    while (this.slots.length < size) this.slots.push(null);
    return true;
  }
}
