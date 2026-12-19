// Captures de contrôle : node outils/vue.mjs <dossier>
import { chromium } from 'playwright-core';
const dossier = process.argv[2] ?? 'videos';
const nav = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await nav.newPage({ viewport: { width: 1440, height: 810 } });
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 600)));
p.on('pageerror', (e) => console.log('ERREUR', e.message));
const avancer = (s) => p.evaluate((s) => { for (let i = 0; i < s * 10; i++) film.image(0.1); }, s);
const photo = async (n) => { await p.evaluate(() => film.image(0)); await p.screenshot({ path: `${dossier}/${n}.png` }); };
for (const id of ['stade', 'arena']) {
  await p.goto(`http://localhost:4330/?film#${id}`); await p.reload();
  await p.waitForFunction(() => window.film?.scene.lieu);
  if (id === 'stade') console.log(await p.evaluate(() => film.scene.rendu.getContext().getParameter(film.scene.rendu.getContext().getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? 7937)));
  console.log(id, 'places', await p.evaluate(() => film.scene.lieu.gradins.places));
  await photo(`${id}-0`);
  await avancer(5); await photo(`${id}-1`);
  await p.click('#liste'); await p.click(`#blocs button:has-text("Bloc ${id === 'stade' ? 103 : 102}")`);
  await avancer(4); await photo(`${id}-2`);
  const n = await p.evaluate((id) => { const b = film.scene.vue.bloc; const s = b.sieges.filter((s) => s.rang === (id === 'stade' ? 15 : 8) && s.libre)[4]; return [b.num, s.rang, s.place]; }, id);
  await p.goto(`http://localhost:4330/?film#${id}/${n.join('/')}`); await p.reload(); await p.waitForFunction(() => window.film?.scene.lieu);
  await avancer(4); await photo(`${id}-3`);
  await p.click('#remplir'); await avancer(4); await photo(`${id}-4`);
  await p.click('#prendre'); await p.waitForTimeout(900); await photo(`${id}-5`);
}
const heure = (h) => p.evaluate((h) => { const r = document.getElementById('heure'); r.value = h; r.dispatchEvent(new Event('input')); }, h);
await p.goto('http://localhost:4330/?film'); await p.reload(); await p.waitForFunction(() => window.film?.scene.lieu);
await avancer(5); await p.click('#ombre'); await p.mouse.move(700, 250); await photo('x-0');
await p.click('#ombre'); await heure(18.75); await photo('x-1');
await heure(20.5); await photo('x-2');
await p.click('#liste'); await p.click('#blocs button:has-text("Bloc 219")'); await avancer(4); await p.mouse.move(700, 350); await photo('x-3');
await p.mouse.click(700, 350); await avancer(4); await photo('x-4');
await heure(18.6); await p.evaluate(() => { film.scene.lacet = 0.9; film.scene.tangage = 0.15; }); await photo('x-5');
await p.setViewportSize({ width: 390, height: 844 }); await p.goto('http://localhost:4330/?film'); await p.reload(); await p.waitForFunction(() => window.film?.scene.lieu);
await avancer(5); await photo('m-0');
await p.click('#liste'); await photo('m-1'); await p.click('#blocs button:has-text("Bloc 103")'); await avancer(4); await photo('m-2');
await p.mouse.click(190, 350); await avancer(4); await photo('m-3');
await p.click('#prendre'); await p.waitForTimeout(900); await photo('m-4');
await p.goto('http://localhost:4330/?film#arena'); await p.reload(); await p.waitForFunction(() => window.film?.scene.lieu); await avancer(5); await photo('m-5');
await nav.close();
