import { defineConfig, type Plugin } from 'vite';
import { createHash } from 'node:crypto';

/** Service Worker mit Liste aller gebauten Dateien; neue Inhalte ergeben eine neue Version. */
function offline(): Plugin {
  return {
    name: 'offline', apply: 'build', generateBundle(_, bundle) {
      const files = Object.keys(bundle).filter(f => !f.endsWith('.woff')).map(f => './' + f);
      const all = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', ...files.filter(f => f !== './index.html')];
      const hash = createHash('sha256').update(JSON.stringify(Object.values(bundle).map(b => b.type === 'chunk' ? b.code : String(b.source)))).digest('hex').slice(0, 12);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const V='kruemelvolk-${hash}',F=${JSON.stringify(all)};
addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('kruemelvolk-')&&n!==V).map(n=>caches.delete(n)))).then(()=>clients.claim())));
// Seite: erst Netz, dann Cache. Alles andere hat einen Hash im Namen und kommt aus dem Cache.
addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
if(r.mode==='navigate')e.respondWith(fetch(r).catch(()=>caches.match('./',{ignoreVary:true})));else e.respondWith(caches.match(r,{ignoreVary:true}).then(m=>m||fetch(r)));});
` });
    },
  };
}
export default defineConfig({ base: './', build: { target: 'es2020', assetsInlineLimit: 0 }, plugins: [offline()] });
