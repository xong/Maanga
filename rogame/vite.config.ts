import { defineConfig, type Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const walk = (d: string): string[] => existsSync(d) ? readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]) : [];
/** Service Worker mit Liste aller Dateien. Neue Inhalte ergeben eine neue Version. */
function offline(): Plugin {
  return {
    name: 'offline', apply: 'build', generateBundle(_, bundle) {
      const own = Object.keys(bundle).filter(f => f !== 'index.html' && !f.endsWith('.woff'));
      const pub = walk('public').map(f => relative('public', f).replaceAll('\\', '/'));
      const all = ['./', ...own, ...pub].map(f => f === './' ? f : './' + f);
      const hash = createHash('sha256').update(JSON.stringify(Object.values(bundle).map(b => b.type === 'chunk' ? b.code : String(b.source))) + pub.join()).digest('hex').slice(0, 12);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const V='rogame-${hash}',F=${JSON.stringify(all)};
addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('rogame-')&&n!==V).map(n=>caches.delete(n)))).then(()=>clients.claim())));
// Seiten zuerst aus dem Netz, sonst aus dem Cache. Alles andere zuerst aus dem Cache.
addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
const c=()=>caches.match(r,{ignoreVary:true,ignoreSearch:true});
if(r.mode==='navigate')e.respondWith(fetch(r).catch(async()=>await c()||caches.match('./',{ignoreVary:true})));else e.respondWith(c().then(m=>m||fetch(r)));});
` });
    },
  };
}
export default defineConfig({ define: { __KRUEMEL__: existsSync('public/kruemelvolk/index.html') }, base: './', server: { hmr: false }, build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 }, plugins: [offline()] });
