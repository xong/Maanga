// Lösbare Startwerte suchen: npx tsx tools/seeds.ts k1|k3|c|p3|p2|p1 [Anzahl]
import { dealC, dealK, dealP, solveC, solveK, solveP } from '../src/core/solitaire';
const [k, n = '200', from = '1'] = process.argv.slice(2), o: number[] = [], t0 = Date.now(); let tried = 0; for (let s = +from; o.length < +n && Date.now() - t0 < 85000; s++) { tried++; const r = k === 'k1' ? solveK(dealK(s, 1), 3000) : k === 'k3' ? solveK(dealK(s, 3), 4000) : k === 'c' ? solveC(dealC(s), 6000) : solveP(dealP(s, +k[1]), 40000); if (r) o.push(s); }
console.error(k, o.length, 'von', tried, Date.now() - t0 + 'ms'); console.log(`${k}:${o.join()}`);
