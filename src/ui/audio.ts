/** Alle Klänge entstehen live per WebAudio, es gibt keine Audiodateien. */
let ctx: AudioContext | null = null, master: GainNode, music: number | null = null, lastPop = 0;
let soundOn = true, musicOn = false;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];

function ac(): AudioContext | null {
  if (!ctx) {
    try { ctx = new AudioContext(); } catch { return null; }
    master = ctx.createGain(); master.gain.value = .5; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
  return ctx;
}
function tone(f: number, at: number, dur: number, vol: number, type: OscillatorType = 'sine', to = f): void {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + .02);
}
const note = (n: number, base = 262) => base * 2 ** (n / 12);
export const sfx = {
  bite(c: number) { const n = performance.now(); if (!soundOn || n - lastPop < 38) return; lastPop = n; tone(note(SCALE[c % 8], 420), 0, .07, .09, 'triangle', note(SCALE[c % 8], 620)); },
  send() { if (soundOn) { tone(300, 0, .12, .2, 'triangle', 520); tone(450, .05, .12, .14, 'triangle', 700); } },
  no() { if (soundOn) tone(190, 0, .16, .2, 'triangle', 130); },
  tap() { if (soundOn) tone(520, 0, .06, .12, 'triangle', 420); },
  key() { if (soundOn) [0, 4, 7, 12].forEach((n, i) => tone(note(n, 660), i * .06, .25, .14)); },
  win() { if (soundOn) [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => tone(note(n, 392), i * .09, .5, .2, 'triangle')); },
  lose() { if (soundOn) [7, 4, 0].forEach((n, i) => tone(note(n, 220), i * .16, .35, .18, 'triangle')); },
};
function bar(): void {
  if (!ctx || document.hidden) return;
  const root = [0, 5, 9, 7][Math.floor(Math.random() * 4)];
  tone(note(root, 131), 0, 3.4, .1);
  for (let i = 0; i < 8; i++) if (Math.random() < .55) tone(note(root + SCALE[Math.floor(Math.random() * 6)], 262), i * .42, .9, .06, 'triangle');
}
export function setAudio(s: boolean, m: boolean): void {
  soundOn = s; musicOn = m;
  if (m && music === null && ctx) { bar(); music = window.setInterval(bar, 3400); }
  if (!m && music !== null) { clearInterval(music); music = null; }
}
// Browser erlauben Ton erst nach der ersten Berührung.
addEventListener('pointerdown', () => { ac(); setAudio(soundOn, musicOn); });
document.addEventListener('visibilitychange', () => { if (ctx) void (document.hidden ? ctx.suspend() : ctx.resume()); });
