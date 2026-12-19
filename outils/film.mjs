// Filme la démo image par image : node outils/film.mjs vertical | horizontal
// Le serveur doit tourner (npm run dev). Résultat dans videos/.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const format = process.argv[2] ?? 'vertical', vertical = format === 'vertical';
const IPS = 30, taille = vertical ? { width: 540, height: 960 } : { width: 1280, height: 720 }, echelle = vertical ? 2 : 1.5;
mkdirSync('videos', { recursive: true });

const nav = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await nav.newPage({ viewport: taille, deviceScaleFactor: echelle });
p.on('pageerror', (e) => console.log('ERREUR', e.message));
await p.goto('http://localhost:4330/?film');
await p.waitForFunction(() => window.film?.scene.lieu);
await p.addStyleTag({ content: `
  #legende { position: fixed; z-index: 2147483647; left: 50%; top: ${vertical ? 128 : 92}px; transform: translateX(-50%); background: #10261c; color: #fff; font-weight: 800; font-size: ${vertical ? 25 : 26}px; letter-spacing: -.02em; line-height: 1.15; padding: 11px 18px; border-radius: 12px; text-align: center; width: max-content; max-width: ${vertical ? 516 : 900}px; white-space: nowrap; border: 0; margin: 0; inset-block-end: auto; inset-inline-end: auto; }
  #doigt { position: fixed; z-index: 2147483647; left: 0; top: 0; width: 34px; height: 34px; margin: -17px; border-radius: 50%; background: rgb(255 255 255 / .55); border: 2.5px solid #10261c; padding: 0; pointer-events: none; inset: 0 auto auto 0; }
  #legende, #fin { pointer-events: none; }
  #fin { position: fixed; inset: 0; z-index: 2147483646; background: #0b8a43; color: #fff; display: grid; place-content: center; justify-items: center; gap: 14px; text-align: center; opacity: 0; width: 100%; height: 100%; max-width: none; max-height: none; border: 0; }
  #fin svg { width: 110px; fill: #0b8a43; } #fin rect { fill: #fff; } #fin b { font-size: 58px; font-weight: 800; letter-spacing: -.03em; } #fin span { font-size: 22px; font-weight: 500; line-height: 1.35; }
` });
await p.evaluate(() => {
  for (const id of ['fin', 'legende', 'doigt']) { const d = document.createElement('div'); d.id = id; d.popover = 'manual'; document.body.append(d); d.showPopover(); }
  document.getElementById('fin').innerHTML = `${document.querySelector('.marque svg').outerHTML}<b>Sama Toogu</b><span>Stade Abdoulaye Wade et Dakar Arena en 3D</span><span>Projet indépendant, code ouvert sur GitHub</span>`;
  window.souris = [innerWidth * 0.5, innerHeight * 0.62];
});

const sortie = `videos/sama-toogu-${format}.mp4`;
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(IPS), '-c:v', 'mjpeg', '-i', '-', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-shortest',
  '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-movflags', '+faststart', sortie], { stdio: ['pipe', 'inherit', 'inherit'] });

let n = 0, souris = await p.evaluate(() => window.souris);
async function image() {
  await p.evaluate(([dt, x, y]) => {
    document.getElementById('doigt').style.transform = `translate(${x}px, ${y}px) scale(${window.appui ? 0.75 : 1})`;
    for (const a of document.getAnimations()) { a.pause(); a.currentTime = Number(a.currentTime ?? 0) + dt * 1000; }
    film.image(dt);
  }, [1 / IPS, ...souris]);
  const j = await p.screenshot({ type: 'jpeg', quality: 95 });
  if (!ff.stdin.write(j)) await new Promise((r) => ff.stdin.once('drain', r));
  n++;
}
const doux = (t) => t * t * (3 - 2 * t);
async function attendre(s, parImage) { const N = Math.round(s * IPS); for (let i = 1; i <= N; i++) { if (parImage) await parImage(doux(i / N)); await image(); } }
async function aller(x, y, s = 0.7) {
  const [x0, y0] = souris;
  await attendre(s, async (t) => { souris = [x0 + (x - x0) * t, y0 + (y - y0) * t]; await p.mouse.move(...souris); });
}
async function appuyer() {
  await p.evaluate(() => (window.appui = true)); await attendre(0.1);
  await p.mouse.click(...souris);
  await p.evaluate(() => (window.appui = false)); await attendre(0.1);
}
async function bouton(sel, s = 0.6) { const b = await p.locator(sel).boundingBox(); await aller(b.x + b.width / 2, b.y + b.height / 2, s); await appuyer(); }
const dire = (t) => p.evaluate((t) => { const l = document.getElementById('legende'); l.textContent = t; l.style.visibility = t ? 'visible' : 'hidden'; }, t);
const ecran = (num) => p.evaluate((num) => {
  const b = film.scene.lieu.gradins.blocs.find((b) => b.num === num), v = b.centre.clone(); v.y += 1; v.project(film.scene.camera);
  return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
}, num);
const siege = (rang, place) => p.evaluate(([rang, place]) => {
  const sc = film.scene, l = sc.vue.bloc.sieges.filter((s) => s.rang === rang && s.libre).sort((a, b) => Math.abs(a.place - place) - Math.abs(b.place - place))[0];
  const v = sc.camera.position.clone().set(l.x, l.y + 0.55, l.z).project(sc.camera);
  return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
}, [rang, place]);
async function heure(de, a, s) {
  const b = await p.locator('#heure').boundingBox(), x = (h) => b.x + 11 + ((h - 15) / 6) * (b.width - 22), y = b.y + b.height / 2;
  await aller(x(de), y, 0.5);
  await attendre(s, async (t) => {
    const h = de + (a - de) * t; souris = [x(h), y];
    await p.evaluate((h) => { const r = document.getElementById('heure'); r.value = h; r.dispatchEvent(new Event('input')); }, h);
  });
}
async function regarder(dx, dy, s) {
  await p.mouse.move(...souris); await p.mouse.down(); const [x0, y0] = souris;
  await attendre(s, async (t) => { souris = [x0 + dx * t, y0 + dy * t]; await p.mouse.move(...souris); });
  await p.mouse.up();
}
const L = taille.width, H = taille.height;

// 1. Le toit s'ouvre
await dire("Vois ta place avant d'acheter ton billet");
await attendre(2.3);
// 2. Les blocs et leur prix
await aller(...(await ecran(103)), 0.7); await attendre(0.4);
await dire("Quels blocs restent à l'ombre ?");
await bouton('#ombre', 0.6); await attendre(0.8);
await aller(...(await ecran(118)), 0.5);
await aller(...(await ecran(118)), 0.1); await appuyer();
// 3. Le bloc, puis le siège
await dire('Choisis ton siège');
await attendre(2.3);
await aller(...(await siege(16, 14)), 0.6); await attendre(0.4); await appuyer();
await dire('Et regarde le terrain depuis ta place');
await attendre(2.7);
// 4. Regarder autour
await aller(L * 0.6, H * 0.42, 0.3);
await regarder(-L * 0.42, vertical ? 14 : 20, 1.0); await regarder(L * 0.72, -10, 1.4); await regarder(-L * 0.3, -4, 0.7);
// 5. Le public, puis la nuit
await dire('Remplis les tribunes');
await bouton('#remplir', 0.5); await attendre(2.4);
await dire('Fais tomber la nuit sur Diamniadio');
await heure(17, 20.5, 2.6); await attendre(0.4);
// 6. Le billet
await dire('Le QR du billet rouvre ta vue');
await bouton('#prendre', 0.6);
// Le billet passe au-dessus de tout : on remet la légende et le curseur devant
await p.evaluate(() => { for (const id of ['legende', 'doigt']) { const d = document.getElementById(id); d.hidePopover(); d.showPopover(); } });
await attendre(2.6);
await p.evaluate(() => document.getElementById('billet').close());
// 7. Dakar Arena
await dire('Et aussi Dakar Arena');
await bouton('[data-lieu=arena]', 0.6); await attendre(2.3);
await aller(...(await ecran(113)), 0.5); await appuyer(); await attendre(2.2);
await aller(...(await siege(9, 8)), 0.4); await appuyer(); await attendre(2.6);
await bouton('#remplir', 0.4); await attendre(1.9);
// 8. Fin
await dire('');
await p.evaluate(() => (document.getElementById('doigt').style.display = 'none'));
await attendre(0.35, (t) => p.evaluate((t) => (document.getElementById('fin').style.opacity = t), t));
await attendre(2.2);

ff.stdin.end(); await new Promise((r) => ff.on('close', r));
await nav.close();
console.log(sortie, (n / IPS).toFixed(1), 's');
