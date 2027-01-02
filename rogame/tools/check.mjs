// Spielt Spiele automatisch durch: node tools/check.mjs [id,id,…] [level=3] [--shots ordner] [--size 390x780] [--dunkel]
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; const { chromium } = createRequire('/')('playwright');
const a = process.argv.slice(2), opt = n => { const i = a.indexOf('--' + n); return i < 0 ? null : a.splice(i, 2)[1]; }, shots = opt('shots'), size = (opt('size') ?? '390x780').split('x').map(Number), dk = a.includes('--dunkel');
const ids = a[0] && !a[0].startsWith('--') ? a[0].split(',') : null, L = +(a[1] ?? 3) || 3; if (shots) mkdirSync(shots, { recursive: true });
const b = await chromium.launch(), errs = []; let bad = 0;
const page = async () => { const p = await b.newPage({ viewport: { width: size[0], height: size[1] }, colorScheme: dk ? 'dark' : 'light' }); p.cur = '';
  p.on('pageerror', e => errs.push(`${p.cur}: ${e.message} ${e.stack?.split('\n')[1] ?? ''}`)); p.on('console', m => m.type() === 'error' && errs.push(`${p.cur}: ${m.text().split('\n').slice(0, 2).join(' ')}`));
  await p.goto((process.env.URL ?? 'http://localhost:5173/') + '?test'); await p.waitForFunction('window.__r'); return p; };
const p0 = await page();
const games = (await p0.evaluate(() => __r.GAMES.map(m => ({ id: m.id, kind: m.kind, n: Math.max(1, __r.diffsOf(m).length), two: !!m.two })))).filter(g => !ids || ids.includes(g.id));
const jobs = games.flatMap(g => Array.from({ length: g.n }, (_, d) => [g, d])), out = new Map();
const work = async p => { for (;;) { const j = jobs.shift(); if (!j) return; const [g, d] = j;
  const row = []; for (let lv = 1; lv <= (g.kind === 'level' ? L : 1); lv++) {
    p.cur = `${g.id} ${d}/${lv}`; const res = await p.evaluate(async ([id, d, lv]) => {
      const t0 = performance.now(), h = await __r.open(id, d, lv); if (!h) return { err: 'lädt nicht' }; const gen = Math.round(performance.now() - t0); let end = null; const old = h.onEnd; h.onEnd = r => { end = r; }; h.think = 30; window.__end = () => end;
      return { gen };
    }, [g.id, d, lv]).catch(e => ({ err: e.message.split('\n').slice(0, 3).join(' ') }));
    if (res.err) { row.push(res.err); bad++; break; }
    if (shots && lv === 1) { await p.waitForTimeout(60); await p.evaluate(() => __r.host().step(20)); await p.screenshot({ path: `${shots}/${g.id}-${d}a.png` }); }
    const run = async (from, to) => p.evaluate(async ([from, to, d]) => {
      const h = __r.host(), G = h.game; let n = from, idle = 0; const t0 = performance.now(); h.ready = true;
      while (!__end() && n < to && performance.now() - t0 < 30000) {
        if (G.auto) { G.auto(); h.step(1000 / 60); n++; }
        else if (G.hint) { if (!h.lock && !h.busy) { let ok; if (G.tick) { G.hint(); ok = true; } else ok = G.hint(); if (!ok && !h.ended) { if (++idle > 20) return { n, stuck: true }; } else idle = 0; n++; } h.step(G.tick ? 1000 / 60 : 400); }
        else return { n, none: true };
        if (n % 400 === 0) await new Promise(r => setTimeout(r));
      }
      return { n, end: __end(), score: h.score, ms: Math.round(performance.now() - t0) };
    }, [from, to, d]).catch(e => ({ n: 0, err: e.message.split('\n').slice(0, 3).join(' ') }));
    let r = await run(0, shots && lv === 1 ? (g.kind === 'level' ? 12 : 400) : 120000);
    if (shots && lv === 1) { await p.screenshot({ path: `${shots}/${g.id}-${d}b.png` }); if (!r.end && !r.stuck && !r.none) r = await run(r.n, 120000); }
    const ok = r.end && (g.kind !== 'level' || r.end.kind === 'level'); if (!ok) bad++;
    row.push(`${ok ? 'ok' : 'FEHLT'}(${res.gen}ms,${r.n}${g.kind === 'score' ? ',P' + r.score : ''}${g.kind === 'versus' && r.end ? ',' + r.end.kind : ''}${ok ? '' : ' ' + JSON.stringify(r).slice(0, 300)})`);
  }
  console.log(g.id, d, row.join(' '));
} };
await Promise.all([work(p0), ...Array.from({ length: Math.min(3, jobs.length - 1) }, async () => work(await page()))]);
if (errs.length) console.log('FEHLER:\n' + [...new Set(errs)].slice(0, 15).join('\n')); console.log(bad || errs.length ? `${bad} Läufe ohne Ende, ${errs.length} Fehler` : 'Alles in Ordnung'); await b.close(); process.exit(bad || errs.length ? 1 : 0);
