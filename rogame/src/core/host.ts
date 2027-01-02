/** Läuft um jedes Spiel herum: Zeichenfläche, Eingaben, Zeit, Spielstand, Rückgängig, Tipps und Ergebnis. */
import { Rng, hash } from './rng';
import { Run, gs, loadRun, persist, save, saveRun, today } from './save';
import { buzz, sfx } from './audio';
import { C, TAU, clamp, circ, rect, rr, setG, txt, g, PAL } from './draw';
import { IconName, el, icon } from './dom';
import type { Meta } from './registry';

export interface Tool { icon: IconName; label: string; on: () => void; active?: boolean; count?: number | string; off?: boolean }
export interface Game {
  layout(): void; draw(): void;
  /** Echtzeitspiele: dt in Sekunden, höchstens 1/30. */
  tick?(dt: number): void;
  down?(x: number, y: number, id: number): void; move?(x: number, y: number, id: number): void; up?(x: number, y: number, id: number): void;
  /** Mehrere Finger gleichzeitig zulassen; id unterscheidet sie. */
  multi?: boolean;
  /** Läuft zwar in Echtzeit, wartet aber ohnehin auf den ersten Zug: kein Startschild */
  instant?: boolean;
  key?(k: string): void;
  state?(): unknown; load?(s: any): void;
  /** Wird nach Erzeugen oder Laden einmal aufgerufen. */
  start?(): void;
  /** Führt einen richtigen Zug aus. Liefert false, wenn keiner bekannt ist. Dient auch dem automatischen Durchspielen. */
  hint?(): boolean;
  /** Spielt im Test selbst einen Schritt. */
  auto?(): void;
  tools?(): Tool[];
}
export type Factory = (c: Host) => Game;
interface Anim { t: number; ms: number; f: (p: number) => void; done?: () => void; block: boolean }
export interface Result { kind: 'level' | 'over' | 'win' | 'lose' | 'draw'; title: string; text: string; best?: boolean }

export class Host {
  w = 0; h = 0; rng: Rng; score = 0; hints = 0; time = 0; ended = false; lock = 0; paused = false; ready = true;
  /** Für Tests: Rechenzeit für Computergegner in ms */
  think = 500;
  private cv = el('canvas', { attrs: { 'aria-label': 'Spielfeld' } }); private box: HTMLElement; private game!: Game;
  private anims: Anim[] = []; private timers: { t: number; f: () => void }[] = []; private dirty = true; private raf = 0; private last = 0; private clock = 0;
  private hist: string[] = []; private touched = false; private saveAt = 0; private ro: ResizeObserver; private ptr = -1; private ptrs = new Set<number>();
  /** Gerade gedrückte Tasten, für Echtzeitspiele am Rechner */
  keys = new Set<string>(); held(...k: string[]): boolean { return k.some(x => this.keys.has(x)); }
  private parts: { x: number; y: number; vx: number; vy: number; r: number; c: string; t: number }[] = [];
  readonly toolbar = el('div', { class: 'tools' }); readonly statusEl = el('div', { class: 'status', attrs: { role: 'status' } });
  onEnd: (r: Result) => void = () => {}; onScore: () => void = () => {};

  constructor(readonly meta: Meta, readonly diff: number, readonly mode: string, readonly level: number, public seed: number, parent: HTMLElement, readonly manual = false) {
    this.rng = new Rng(seed); this.box = el('div', { class: 'stage' }, this.cv); parent.append(this.statusEl, this.box, this.toolbar);
    this.ro = new ResizeObserver(() => this.resize());
  }
  get calm(): boolean { return save.opt.calm; }
  get two(): boolean { return this.mode === '2p'; }

  begin(f: Factory, run: Run | null): void {
    setG(this.cv.getContext('2d')!); this.size();
    this.game = f(this);
    if (run && this.game.load) { try { this.game.load(run.state); this.score = run.score; this.hints = run.hints; this.time = run.time; this.hist = run.hist; this.rng.s = run.rs; this.touched = true; } catch { this.rng = new Rng(this.seed); this.game = f(this); this.score = 0; this.hist = []; } }
    this.ready = !this.game.tick || !!this.game.instant; 
    this.game.layout(); this.refresh(); this.onScore(); this.game.start?.();
    const c = this.cv;
    c.addEventListener('pointerdown', e => { if (!this.game.multi && this.ptr !== -1 && e.pointerId !== this.ptr) return; e.preventDefault(); this.ptr = e.pointerId; this.ptrs.add(e.pointerId); try { c.setPointerCapture(e.pointerId); } catch { /* schon losgelassen */ } const p = this.pos(e); this.input('down', p[0], p[1], e.pointerId); });
    c.addEventListener('pointermove', e => { if (this.ptrs.has(e.pointerId) || (this.ptr === -1 && e.pointerType === 'mouse' && this.meta.hover)) { const p = this.pos(e); this.input('move', p[0], p[1], e.pointerId); } });
    const end = (e: PointerEvent) => { if (!this.ptrs.delete(e.pointerId)) return; if (e.pointerId === this.ptr) this.ptr = -1; const p = this.pos(e); this.input('up', p[0], p[1], e.pointerId); };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    addEventListener('keydown', this.onKey); addEventListener('keyup', this.offKey); addEventListener('blur', this.blur); document.addEventListener('visibilitychange', this.onHide); addEventListener('pagehide', this.onHide);
    this.ro.observe(this.box);
    if (!this.manual) { this.last = performance.now(); const loop = (t: number) => { this.raf = requestAnimationFrame(loop); const dt = Math.min(100, t - this.last); this.last = t; this.step(dt); }; this.raf = requestAnimationFrame(loop); }
    else this.step(0);
  }
  close(): void {
    this.store(); cancelAnimationFrame(this.raf); this.ro.disconnect(); removeEventListener('keydown', this.onKey); removeEventListener('keyup', this.offKey); removeEventListener('blur', this.blur); document.removeEventListener('visibilitychange', this.onHide); removeEventListener('pagehide', this.onHide);
    this.timers = []; this.anims = []; this.ended = true;
  }
  private pos(e: PointerEvent): [number, number] { const r = this.cv.getBoundingClientRect(); return [(e.clientX - r.left) * this.w / r.width, (e.clientY - r.top) * this.h / r.height]; }
  input(k: 'down' | 'move' | 'up', x: number, y: number, id = 1): void {
    if (this.ended || this.paused) return;
    if (!this.ready) { if (k !== 'down') return; this.ready = true; }
    if (this.lock || (this.anims.some(a => a.block) && k === 'down')) return;
    this.game[k]?.(x, y, id); this.dirty = true;
  }
  private onKey = (e: KeyboardEvent) => {
    if (this.ended || document.querySelector('.veil') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.paused) return;
    if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
    if (this.lock || this.anims.some(a => a.block)) return;
    if (this.game.tick) { this.keys.add(e.key); if (e.repeat) return; } this.key(e.key);
  };
  private offKey = (e: KeyboardEvent) => { this.keys.delete(e.key); };
  private blur = () => { this.keys.clear(); };
  key(k: string): void { if (!this.ready) { this.ready = true; } this.game.key?.(k); this.dirty = true; }
  private onHide = () => { if (document.hidden) { this.store(); if (this.game.tick && this.ready && !this.ended) this.pause(); } };
  /** Echtzeitspiel anhalten, bis getippt wird. */
  pause(): void {
    if (this.paused || this.ended) return; this.paused = true;
    const v = el('button', { class: 'pausev', on: () => { v.remove(); this.paused = false; this.last = performance.now(); } }, icon('play', true), 'Weiterspielen'); this.box.append(v);
  }
  private size(): void { const r = this.box.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1); this.w = Math.max(1, r.width); this.h = Math.max(1, r.height); this.cv.width = Math.round(this.w * d); this.cv.height = Math.round(this.h * d); this.cv.style.width = this.w + 'px'; this.cv.style.height = this.h + 'px'; }
  private resize(): void { const r = this.box.getBoundingClientRect(); if (Math.abs(r.width - this.w) < .5 && Math.abs(r.height - this.h) < .5) return; this.size(); this.game.layout(); this.dirty = true; this.paint(); }

  /** Zeit um dt Millisekunden weiterstellen. */
  step(dt: number): void {
    if (!this.paused) {
      const live = this.game.tick && this.ready && !this.ended;
      if (!this.ended) this.time += dt;
      this.clock += dt;
      const due = this.timers.filter(t => t.t <= this.clock); if (due.length) { this.timers = this.timers.filter(t => t.t > this.clock); for (const t of due) t.f(); this.dirty = true; }
      if (this.anims.length) { const run = this.anims; this.anims = []; const keep: Anim[] = []; for (const a of run) { a.t += dt; const p = Math.min(1, a.t / a.ms); a.f(p); if (p < 1) keep.push(a); else a.done?.(); } this.anims = [...keep, ...this.anims]; this.dirty = true; }
      if (live) { let left = dt / 1000; while (left > 1e-6 && !this.ended) { const s = Math.min(1 / 60, left); this.game.tick!(s); left -= s; } this.dirty = true; }
      if (this.parts.length) { for (const p of this.parts) { p.t -= dt / 1000; p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000; p.vy += 500 * dt / 1000; } this.parts = this.parts.filter(p => p.t > 0); this.dirty = true; }
      if (this.saveAt && this.clock > this.saveAt) this.store();
    }
    if (this.dirty) this.paint();
  }
  private paint(): void {
    this.dirty = false; const d = this.cv.width / this.w; g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = 1; rect(0, 0, this.w, this.h, C.bg); this.game.draw();
    for (const p of this.parts) { g.globalAlpha = clamp(p.t * 2, 0, 1); circ(p.x, p.y, p.r, p.c); } g.globalAlpha = 1;
    if (!this.ready) { const y = this.h * .5; rr(this.w / 2 - 104, y - 25, 208, 50, 25, '#13262f', 'rgba(255,255,255,.35)', 1.5); txt('Tippen zum Start', this.w / 2, y, 19, '#ffd23f', { w: 780 }); }
  }
  redraw(): void { this.dirty = true; }
  get busy(): boolean { return this.anims.some(a => a.block); }
  anim(ms: number, f: (p: number) => void, done?: () => void, block = true): void { f(0); this.anims.push({ t: 0, ms: this.calm ? ms * .6 : ms, f, done, block }); this.dirty = true; }
  after(ms: number, f: () => void): void { this.timers.push({ t: this.clock + ms, f: () => { if (!this.ended) f(); } }); }
  burst(x: number, y: number, c = PAL[2], n = 10, v = 160): void { if (this.calm) n = Math.ceil(n / 4); for (let i = 0; i < n && this.parts.length < 300; i++) { const a = Math.random() * TAU, q = v * (.3 + Math.random() * .7); this.parts.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - v * .4, r: 2 + Math.random() * 3, c, t: .35 + Math.random() * .4 }); } }

  /** Vor jedem Zug aufrufen: merkt den Stand für „Zurück“ und zum Weiterspielen. */
  commit(): void { if (this.game.state && this.game.load) { this.hist.push(this.snap()); if (this.hist.length > 200) this.hist.shift(); } this.changed(); }
  /** Wie commit, aber mit einem schon gemerkten Stand (JSON). */
  commitWith(j: string): void { this.hist.push(`[${j},${this.rng.s},${this.score}]`); if (this.hist.length > 200) this.hist.shift(); this.changed(); }
  /** Änderung ohne eigenen Zurück-Schritt. */
  changed(): void { this.touched = true; this.saveAt = this.clock + 400; this.dirty = true; this.refreshSoon(); }
  private snap(): string { return JSON.stringify([this.game.state!(), this.rng.s, this.score]); }
  /** Es gibt etwas zu verlieren */ get begun(): boolean { return this.touched; }
  get canUndo(): boolean { return this.hist.length > 0 && this.meta.undo !== false; }
  undo(): void {
    if (!this.canUndo || this.lock || this.ended) return; const [s, r, sc] = JSON.parse(this.hist.pop()!);
    this.anims = []; this.timers = []; this.game.load!(s); this.rng.s = r; this.score = sc; this.onScore(); this.changed(); sfx.tap(); this.refresh();
  }
  hint(): boolean {
    if (!this.game.hint || this.lock || this.ended || this.busy) return false; const ok = this.game.hint();
    if (ok) { this.hints++; this.changed(); sfx.good(); } else if (!this.ended) { this.say('Gerade gibt es keinen Tipp.'); sfx.no(); } return ok;
  }
  private store(): void { this.saveAt = 0; if (this.manual) return; if (this.game.state && this.game.load && this.touched && !this.ended) { try { saveRun(this.meta.id, { diff: this.diff, mode: this.mode, level: this.level, seed: this.seed, score: this.score, hints: this.hints, rs: this.rng.s, time: this.time, state: this.game.state(), hist: this.hist.slice(-40) }); } catch { /* nicht speicherbar */ } } }

  private soon = false;
  private refreshSoon(): void { if (this.soon) return; this.soon = true; queueMicrotask(() => { this.soon = false; if (!this.ended) this.refresh(); }); }
  /** Werkzeugleiste neu aufbauen. */
  refresh(): void {
    const t: Tool[] = [...(this.game.tools?.() ?? [])];
    if (this.game.load && this.game.state && this.meta.undo !== false) t.unshift({ icon: 'undo', label: 'Zurück', on: () => this.undo(), off: !this.hist.length });
    if (this.game.hint && this.meta.hint !== false) t.push({ icon: 'bulb', label: 'Tipp', on: () => this.hint() });
    this.toolbar.replaceChildren(...t.map(x => el('button', { class: 'tool' + (x.active ? ' on' : ''), disabled: x.off, on: () => { if (!this.ended && !this.paused) { x.on(); this.dirty = true; this.refreshSoon(); } }, attrs: x.active === undefined ? {} : { 'aria-pressed': String(x.active) } }, icon(x.icon), x.label, x.count !== undefined && el('em', {}, String(x.count)))));
    this.toolbar.style.display = t.length ? '' : 'none';
  }
  status(t: string): void { if (this.statusEl.textContent !== t) this.statusEl.textContent = t; }
  say(t: string): void { this.box.querySelector('.say')?.remove(); const e = el('div', { class: 'say' }, t); this.box.append(e); setTimeout(() => e.remove(), 2200); }
  add(n: number): void { this.score += n; this.onScore(); }
  /** Gegner denkt kurz nach, Eingaben sind so lange gesperrt. */
  ai(f: () => void, ms = 380): void { this.lock++; this.status('Gegner überlegt …'); this.timers.push({ t: this.clock + ms, f: () => { this.lock--; if (!this.ended) f(); } }); }

  /** Rätsel gelöst. */
  win(text = ''): void {
    if (this.ended) return; const s = gs(this.meta.id); this.finish(); s.wins++; if (s.lv[this.diff] === this.level) s.lv[this.diff]++;
    const k = `t${this.diff}`, sec = Math.round(this.time / 1000), rec = !this.hints && (!s.best[k] || sec < s.best[k]); if (rec) s.best[k] = sec; persist();
    sfx.win(); buzz([20, 40, 30]); for (let i = 0; i < 6; i++) this.burst(this.w * (.15 + Math.random() * .7), this.h * (.2 + Math.random() * .3), PAL[i], 14, 260);
    const time = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    this.onEnd({ kind: 'level', title: 'Geschafft!', text: text || `${time} Minuten, ${this.hints ? `${this.hints} ${this.hints === 1 ? 'Tipp' : 'Tipps'}` : 'ohne Tipp'}.${rec && s.wins > 1 ? ' Neue Bestzeit!' : ''}` });
  }
  /** Rätsel verloren, gleiches Level noch einmal. */
  fail(text: string): void { if (this.ended) return; this.finish(); persist(); sfx.lose(); buzz(60); this.onEnd({ kind: 'lose', title: 'Leider nicht', text }); }
  /** Punktespiel vorbei. */
  over(text = '', title = 'Vorbei'): void {
    if (this.ended) return; const s = gs(this.meta.id); this.finish(); const k = `s${this.diff}`, rec = this.score > (s.best[k] ?? 0); if (rec) s.best[k] = this.score; persist(); rec ? sfx.win() : sfx.lose(); buzz(50);
    this.onEnd({ kind: 'over', title: rec ? 'Neuer Rekord!' : title, text: text, best: rec });
  }
  /** Ergebnis gegen Computer oder zu zweit. winner: 0 = du oder Spieler 1, 1 = Gegner oder Spieler 2, -1 = unentschieden */
  result(winner: number, text = ''): void {
    if (this.ended) return; const s = gs(this.meta.id); this.finish(); if (winner === 0 && !this.two) { s.wins++; s.best[`w${this.diff}`] = (s.best[`w${this.diff}`] ?? 0) + 1; } persist();
    winner === 1 && !this.two ? sfx.lose() : sfx.win(); buzz(40);
    this.onEnd({ kind: winner < 0 ? 'draw' : winner === 0 || this.two ? 'win' : 'lose', title: winner < 0 ? 'Unentschieden' : this.two ? `Spieler ${winner + 1} gewinnt` : winner ? 'Verloren' : 'Gewonnen!', text });
  }
  private finish(): void {
    this.ended = true; this.refresh(); gs(this.meta.id).plays++; if (!this.manual) saveRun(this.meta.id, null);
    const d = save.daily[today()] ??= []; if (!d.includes(this.meta.id)) d.push(this.meta.id); for (const k of Object.keys(save.daily).sort().slice(0, -30)) delete save.daily[k];
  }
}
export const levelSeed = (id: string, diff: number, level: number) => hash(`${id}/${diff}/${level}`);
export { loadRun };
