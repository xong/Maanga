/**
 * Berechnet alle Level vor. Aufruf: npm run bake (nutzt mehrere Prozesse, dauert rund eine Stunde).
 * Fertige Level landen sofort in .bake.jsonl, ein abgebrochener Lauf macht dort weiter.
 * Für eine vollständige Neuberechnung diese Datei vorher löschen.
 */
import { fork } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { encode } from '../src/core/codec';
import { best, miss } from '../src/core/generator';
import { BONUS, CAMPAIGN } from '../src/data/motifs';

interface Row { no: number; text: string; r: number[]; diff: number }
/** --improve <Sekunden> <Startwert> sucht für Level, die ihr Ziel verfehlen, nach besseren Fassungen. */
const at = process.argv.indexOf('--improve'), IMPROVE = at > 0, SECONDS = IMPROVE ? +process.argv[at + 1] : 15, SEED = IMPROVE ? +process.argv[at + 2] : 1;
const JOBS = 4, TOTAL = CAMPAIGN + BONUS, CACHE = new URL('../.bake.jsonl', import.meta.url);
if (process.send) {
  process.on('message', (no: number) => {
    const { level, r } = best(no, SECONDS, SEED);
    process.send!({ no, text: encode(level), r, diff: level.diff } satisfies Row);
  });
} else {
  const rows = new Map<number, Row>();
  if (existsSync(CACHE)) for (const l of readFileSync(CACHE, 'utf8').split('\n')) if (l) { const r = JSON.parse(l) as Row; rows.set(r.no, r); }
  const todo = Array.from({ length: TOTAL }, (_, i) => i + 1).filter(n => !rows.has(n));
  if (IMPROVE) todo.push(...[...rows.values()].map(o => ({ no: o.no, e: miss(o.no, o.r) })).filter(o => o.no > 3 && o.e > .3).sort((a, b) => b.e - a.e).map(o => o.no));
  const finish = () => {
    const out = Array.from({ length: TOTAL }, (_, i) => rows.get(i + 1)!);
    writeFileSync(new URL('../src/data/levels.json', import.meta.url), JSON.stringify(out.map(o => o.text)));
    for (const d of [0, 1, 2, 3]) {
      const r = out.filter(o => o.diff === d), avg = (f: (o: Row) => number) => (r.reduce((s, o) => s + f(o), 0) / (r.length || 1)).toFixed(2);
      console.log('Stufe', d, 'Level', r.length, 'blind', avg(o => o.r[0]), 'nach Gefühl', avg(o => o.r[1]), 'geplant', avg(o => o.r[2]));
    }
  };
  let open = Math.min(JOBS, todo.length);
  if (!open) finish();
  for (let j = open; j > 0; j--) {
    const p = fork(fileURLToPath(import.meta.url), process.argv.slice(2), { execArgv: process.execArgv });
    const next = () => { const n = todo.shift(); if (n) p.send(n); else { p.kill(); if (--open === 0) finish(); } };
    p.on('message', m => { const r = m as Row, old = rows.get(r.no); if (!old || miss(r.no, r.r) < miss(r.no, old.r)) { rows.set(r.no, r); appendFileSync(CACHE, JSON.stringify(r) + '\n'); } next(); });
    p.on('exit', c => { if (c) { console.error('Prozess abgebrochen', c); process.exit(1); } });
    next();
  }
}
