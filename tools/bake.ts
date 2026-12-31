/** Berechnet die Kampagne vor. Aufruf: npm run bake (nutzt mehrere Prozesse). */
import { fork } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { best } from '../src/core/generator';
import { CAMPAIGN } from '../src/data/motifs';
import { encode } from '../src/core/codec';
import { fileURLToPath } from 'node:url';

const TOTAL = CAMPAIGN, JOBS = 4;
// Veröffentlichte Level bleiben unverändert, damit Sterne und angefangene Bilder passen. Mit --all wird alles neu berechnet.
const FILE = new URL('../src/data/levels.json', import.meta.url);
const kept: string[] = process.argv.includes('--all') ? [] : JSON.parse(readFileSync(FILE, 'utf8'));
if (process.send) {
  const job = +process.argv[2];
  for (let no = kept.length + 1; no <= TOTAL; no++) if (no % JOBS === job - 1) {
    const { level, rate } = best(no, 24, 20);
    process.send!({ no, text: encode(level), rate, diff: level.diff, squads: level.cols.flat().length, slots: level.slots });
  }
} else {
  const out: { no: number; text: string; rate: number; diff: number; squads: number; slots: number }[] = [];
  let open = JOBS;
  for (let j = 1; j <= JOBS; j++) {
    const p = fork(fileURLToPath(import.meta.url), [String(j), ...process.argv.slice(2)], { execArgv: process.execArgv });
    p.on('message', m => { out.push(m as typeof out[number]); });
    p.on('exit', code => {
      if (code) process.exit(code);
      if (--open) return;
      out.sort((a, b) => a.no - b.no);
      writeFileSync(FILE, JSON.stringify([...kept, ...out.map(o => o.text)]));
      for (const d of [0, 1, 2, 3]) {
        const r = out.filter(o => o.diff === d);
        console.log('Stufe', d, 'Level', r.length, 'Quote', (r.reduce((s, o) => s + o.rate, 0) / r.length).toFixed(2),
          'über .8:', r.filter(o => o.rate > .8).map(o => o.no).join(' '));
      }
      console.log('Trupps max', Math.max(...out.map(o => o.squads)));
    });
  }
}
