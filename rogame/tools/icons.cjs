// Erzeugt alle App-Symbole aus tools/icon.svg (braucht Playwright).
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const root = path.join(__dirname, '..'), svg = fs.readFileSync(path.join(__dirname, 'icon.svg'), 'utf8');
  const b = await chromium.launch(), p = await b.newPage();
  const shot = async (file, n, radius) => { await p.setViewportSize({ width: n, height: n }); await p.setContent(`<style>*{margin:0}body{background:transparent}svg{display:block;width:${n}px;height:${n}px;border-radius:${radius}px}</style>${svg}`); await p.screenshot({ path: path.join(root, file), omitBackground: true }); };
  await shot('public/icon-192.png', 192, 40); await shot('public/icon-512.png', 512, 108);
  await shot('public/icon-maskable-512.png', 512, 0); await shot('public/apple-touch-icon.png', 180, 0);
  const res = 'android/app/src/main/res/';
  await shot(res + 'mipmap-xxxhdpi/ic_launcher.png', 192, 40); await shot(res + 'mipmap-xhdpi/ic_launcher.png', 96, 20);
  await shot(res + 'drawable/ic_full.png', 432, 0);
  await b.close();
})();
