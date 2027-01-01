// Bildschirmfotos: node tools/shot.mjs <ausgabe.png> <js-ausdruck> [breite] [höhe] [hell|dunkel]
import { createRequire } from 'node:module'; const { chromium } = createRequire('/')('playwright');
const [out, js, w = 390, h = 780, th = 'light'] = process.argv.slice(2);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: +w, height: +h }, colorScheme: th === 'dunkel' ? 'dark' : 'light', deviceScaleFactor: 1 });
p.on('pageerror', e => console.log('FEHLER', e.message)); p.on('console', m => m.type() === 'error' && console.log('LOG', m.text()));
await p.goto((process.env.URL ?? 'http://localhost:5173/') + '?test'); await p.waitForFunction('window.__r'); console.log(await p.evaluate(`(async()=>{${js}})()`)); await p.waitForTimeout(300); await p.screenshot({ path: out }); await b.close();
