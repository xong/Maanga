/** Prüft das Katapult: Nach jedem Schuss darf kein Teil ohne Stütze liegen bleiben. Aufruf: npx tsx tools/physik.ts */
const G = globalThis as any; G.addEventListener ??= () => {}; G.localStorage ??= { getItem: () => null, setItem() {} }; G.document ??= { addEventListener() {} };
const { _b: build, _s: settle } = await import('../src/games/sling'), { World, body } = await import('../src/core/phys'), { Rng } = await import('../src/core/rng');
let lose = 0, teile = 0, unruhig = 0, schuss = 0;
for (let lv = 1; lv <= 40; lv++) for (let k = 0; k < 5; k++) {
  const w = new World(); w.bs = build(new Rng(lv * 97 + k), lv); settle(w); w.onHit = (a, b, j) => { for (const q of [a, b]) { if (!q.im || q.k === 'b') continue; const d = j * .92; if (d >= 22 && (q.hp -= d) <= 0) q.dead = true; } };
  for (let s = 0; s < 3; s++) {
    const a = -.1 + (lv * 7 + k * 13 + s * 5) % 20 / 20 * 1.1, p = 52 + (lv + s * 3 + k) % 4 * 4, x = 60 - Math.cos(a) * p, y = 226 + Math.sin(a) * p, b = body('b', x, y, 10, 0, .0042, 1e9, .5, .25); b.vx = (60 - x) * 9; b.vy = (226 - y) * 9; w.add(b); let i = 0;
    for (; i < 1680; i++) { w.step(1 / 120); w.bs = w.bs.filter(q => !q.dead && q.x < 1000 && q.x > -200 && !(q === b && (b.slp > .3 || i > 840))); if (!w.bs.includes(b) && w.still) break; } schuss++; if (i >= 1680) unruhig++;
    /* Gegenprobe: alles wecken. Was wirklich aufliegt, rührt sich nicht. */ const c = w.clone(), da = new Map(c.bs.map(q => [q.id, [q.x, q.y]])), ruht = new Set(w.bs.filter(q => q.slp > .5).map(q => q.id)); for (const q of c.bs) q.slp = 0; for (let n = 0; n < 144; n++) c.step(1 / 120); for (const q of c.bs) if (q.im && ruht.has(q.id)) { teile++; const [u, v] = da.get(q.id)!; if (Math.hypot(q.x - u, q.y - v) > 6) lose++; }
  }
}
console.log(`${schuss} Schüsse, ${teile} ruhende Teile, ${lose} ohne Halt, ${unruhig} Läufe ohne Ruhe`); process.exit(lose > teile * .002 || unruhig > 3 ? 1 : 0);
export {};
