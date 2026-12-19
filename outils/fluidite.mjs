// Mesure les images par seconde en conditions réelles : node outils/fluidite.mjs
import { chromium } from 'playwright-core';
const nav = await chromium.launch({ channel: 'chrome', headless: false });
const p = await nav.newPage({ viewport: { width: 1440, height: 810 } });
const ips = () => p.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 3000 ? requestAnimationFrame(f) : r(Math.round(n / 3)); }; f(); }));
await p.goto('http://localhost:4330/'); await p.waitForTimeout(4000); console.log('maquette', await ips());
await p.goto('http://localhost:4330/#stade/118/16/14'); await p.reload(); await p.waitForTimeout(6000); console.log('place', await ips());
await p.click('#remplir'); await p.waitForTimeout(4000); console.log('tribunes pleines', await ips());
await nav.close();
