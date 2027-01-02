/** Alle Klänge entstehen live per WebAudio. */
import { save } from './save';
let ctx: AudioContext | null = null, out: GainNode, noiseBuf: AudioBuffer | null = null;
function ac(): AudioContext | null {
  if (!ctx) { try { ctx = new AudioContext(); } catch { return null; } out = ctx.createGain(); out.gain.value = .45; out.connect(ctx.destination); }
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
  return ctx;
}
let muted = false; export const mute = (m: boolean) => { muted = m; };
export function tone(f: number, dur = .12, vol = .2, type: OscillatorType = 'triangle', to = f, at = 0): void {
  if (!save.opt.sound || muted) return; const c = ac(); if (!c || c.state !== 'running') return;
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
}
export function noise(dur = .15, vol = .2, freq = 1200): void {
  if (!save.opt.sound || muted) return; const c = ac(); if (!c || c.state !== 'running') return;
  if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), t = c.currentTime;
  s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + dur);
}
const N = (n: number, b = 392) => b * 2 ** (n / 12), SC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
export const sfx = {
  tap: () => tone(540, .05, .12, 'triangle', 430), put: () => tone(300, .08, .2, 'triangle', 420), no: () => tone(180, .14, .2, 'triangle', 125),
  pop: (n = 0) => tone(N(SC[Math.min(10, n)]), .12, .18, 'triangle', N(SC[Math.min(10, n)]) * 1.3), good: () => [0, 7].forEach((n, i) => tone(N(n, 523), .16, .15, 'triangle', N(n, 523), i * .07)),
  slide: () => noise(.07, .1, 900), hit: () => tone(220, .07, .22, 'square', 140), boom: () => { noise(.35, .35, 700); tone(120, .3, .25, 'sine', 40); },
  shot: () => tone(880, .09, .1, 'square', 320), jump: () => tone(300, .14, .16, 'triangle', 620), coin: () => { tone(988, .07, .13, 'triangle'); tone(1319, .16, .13, 'triangle', 1319, .06); },
  win: () => [0, 4, 7, 12, 16].forEach((n, i) => tone(N(n), .4, .2, 'triangle', N(n), i * .09)), lose: () => [7, 3, 0].forEach((n, i) => tone(N(n, 220), .3, .18, 'triangle', N(n, 220), i * .15)),
  note: (n: number, d = .35) => tone(N(n, 262), d, .25, 'triangle'),
};
export const buzz = (p: number | number[] = 10) => { if (save.opt.vibrate && !muted) navigator.vibrate?.(p); };
addEventListener('pointerdown', () => { if (save.opt.sound) ac(); });
document.addEventListener('visibilitychange', () => { if (ctx) void (document.hidden ? ctx.suspend() : ctx.resume()); });
