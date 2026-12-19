// Vidéos courtes, une idée chacune : node outils/courts.mjs vertical|horizontal [scénario…]
// Le serveur doit tourner (npm run dev). Résultat dans videos/courts/.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const format = process.argv[2] ?? 'vertical', vertical = format === 'vertical', voulus = process.argv.slice(3);
const IPS = 30, taille = vertical ? { width: 540, height: 960 } : { width: 1280, height: 720 }, L = taille.width, H = taille.height;
const doux = (t) => t * t * (3 - 2 * t);
mkdirSync('videos/courts', { recursive: true });

/** Ouvre la page, prépare l'enregistrement et renvoie les gestes disponibles. */
async function tournage(nav, nom, titre, hash) {
  const p = await nav.newPage({ viewport: taille, deviceScaleFactor: vertical ? 2 : 1.5 });
  p.on('pageerror', (e) => console.log(nom, 'ERREUR', e.message));
  await p.goto(`http://localhost:4330/?film${hash}`);
  await p.waitForFunction(() => window.film?.scene.lieu);
  // Le titre ne bouge pas de toute la vidéo : on comprend l'idée sans le son
  await p.addStyleTag({ content: `
    #hero { visibility: hidden; }
    #accroche { position: fixed; z-index: 2147483647; left: 50%; top: ${vertical ? 80 : 72}px; transform: translateX(-50%); background: #fff; color: #171a20; font-weight: 500; font-size: ${vertical ? 28 : 28}px; line-height: 1.25; padding: 12px 20px; border-radius: 4px; text-align: center; width: max-content; white-space: pre; border: 0; margin: 0; inset-block-end: auto; inset-inline-end: auto; }
    #doigt { position: fixed; z-index: 2147483647; width: 30px; height: 30px; margin: -15px; border-radius: 50%; background: rgb(255 255 255 / .6); border: 2px solid #171a20; padding: 0; inset: 0 auto auto 0; }
    #accroche, #fin, #doigt { pointer-events: none; }
    #fin { position: fixed; inset: 0; z-index: 2147483646; background: #fff; color: #5c5e62; display: grid; place-content: center; justify-items: center; gap: 12px; text-align: center; opacity: 0; width: 100%; height: 100%; max-width: none; max-height: none; border: 0; font-size: 22px; line-height: 30px; }
    #fin b { font-size: 40px; line-height: 48px; font-weight: 500; color: #171a20; }
  ` });
  await p.evaluate((titre) => {
    for (const id of ['fin', 'accroche', 'doigt']) { const d = document.createElement('div'); d.id = id; d.popover = 'manual'; document.body.append(d); d.showPopover(); }
    document.getElementById('fin').innerHTML = '<b>Arona Boye</b><span>Vois ta place avant de payer</span><span>Démo non officielle</span>';
    document.getElementById('accroche').textContent = titre;
  }, vertical ? titre : titre.replace('\n', ' '));

  const sortie = `videos/courts/${nom}-${format}.mp4`;
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(IPS), '-c:v', 'mjpeg', '-i', '-', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-shortest',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-maxrate', '9M', '-bufsize', '18M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-movflags', '+faststart', sortie], { stdio: ['pipe', 'inherit', 'inherit'] });
  let n = 0, souris = [L * 0.5, H * 0.66];
  const image = async () => {
    await p.evaluate(([dt, x, y]) => {
      document.getElementById('doigt').style.transform = `translate(${x}px, ${y}px) scale(${window.appui ? 0.75 : 1})`;
      for (const a of document.getAnimations()) { a.pause(); a.currentTime = Number(a.currentTime ?? 0) + dt * 1000; }
      film.image(dt);
    }, [1 / IPS, ...souris]);
    const j = await p.screenshot({ type: 'jpeg', quality: 94 });
    if (!ff.stdin.write(j)) await new Promise((r) => ff.stdin.once('drain', r));
    n++;
  };
  const g = {
    p, sauter: (s) => p.evaluate((s) => { for (let i = 0; i < s * 10; i++) film.image(0.1); }, s),
    async attendre(s, parImage) { const N = Math.round(s * IPS); for (let i = 1; i <= N; i++) { if (parImage) await parImage(doux(i / N)); await image(); } },
    async aller([x, y], s = 0.6) { const [x0, y0] = souris; await g.attendre(s, async (t) => { souris = [x0 + (x - x0) * t, y0 + (y - y0) * t]; await p.mouse.move(...souris); }); },
    async appuyer() { await p.evaluate(() => (window.appui = true)); await g.attendre(0.1); await p.mouse.click(...souris); await p.evaluate(() => (window.appui = false)); await g.attendre(0.1); },
    async bouton(sel, s = 0.5) { const b = await p.locator(sel).first().boundingBox(); await g.aller([b.x + b.width / 2, b.y + b.height / 2], s); await g.appuyer(); },
    /** Bloc (numéro) ou place à part (nom) sur la maquette. */
    viser: (qui) => p.evaluate((qui) => {
      const l = film.scene.lieu, b = [...l.speciales, ...l.gradins.blocs].find((b) => (b.nom ?? b.num) === qui), v = b.centre.clone(); v.y += 1.5; v.project(film.scene.camera);
      return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
    }, qui),
    siege: (rang, place) => p.evaluate(([rang, place]) => {
      const sc = film.scene, l = sc.vue.bloc.sieges.filter((s) => s.rang === rang && s.libre).sort((a, b) => Math.abs(a.place - place) - Math.abs(b.place - place))[0];
      const v = sc.camera.position.clone().set(l.x, l.y + 0.55, l.z).project(sc.camera);
      return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
    }, [rang, place]),
    async regarder(dx, dy, s) { await p.mouse.move(...souris); await p.mouse.down(); const [x0, y0] = souris; await g.attendre(s, async (t) => { souris = [x0 + dx * t, y0 + dy * t]; await p.mouse.move(...souris); }); await p.mouse.up(); },
    async heure(a, s) {
      const b = await p.locator('#heure').boundingBox(), de = await p.$eval('#heure', (e) => +e.value), x = (h) => b.x + 11 + ((h - 15) / 6) * (b.width - 22), y = b.y + b.height / 2;
      await g.aller([x(de), y], 0.4);
      await g.attendre(s, async (t) => { const h = de + (a - de) * t; souris = [x(h), y]; await p.evaluate((h) => { const r = document.getElementById('heure'); r.value = h; r.dispatchEvent(new Event('input')); }, h); });
    },
    /** Depuis la liste : ouvre le panneau et choisit. */
    async liste(texte) { await g.bouton('#liste', 0.5); await g.attendre(0.3); const x = p.locator(`#blocs button:has-text("${texte}")`).first(); await x.scrollIntoViewIfNeeded(); const b = await x.boundingBox(); await g.aller([b.x + b.width * 0.4, b.y + b.height / 2], 0.5); await g.appuyer(); },
    async fin() {
      await p.evaluate(() => { for (const id of ['doigt', 'accroche']) document.getElementById(id).style.display = 'none'; });
      await g.attendre(0.3, (t) => p.evaluate((t) => (document.getElementById('fin').style.opacity = t), t)); await g.attendre(1.5);
      ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await p.close(); console.log(sortie, (n / IPS).toFixed(1), 's');
    },
  };
  return g;
}

const scenarios = {
  concert: ['Vois le concert\navant de payer', '#concert', async (g) => {
    await g.sauter(2.5); await g.attendre(1.6);
    await g.aller(await g.viser(103), 0.6); await g.appuyer(); await g.attendre(2.5);
    await g.aller(await g.siege(16, 12), 0.5); await g.attendre(0.3); await g.appuyer(); await g.attendre(4);
    await g.bouton('#retour', 0.4); await g.attendre(1.6); await g.bouton('#retour', 0.2); await g.attendre(2);
    await g.liste('Fosse'); await g.attendre(5);
  }],
  comparer: ['Place à 3 000 F\nou loge à 100 000 F ?', '#stade', async (g) => {
    await g.sauter(2.5); await g.attendre(0.6);
    await g.liste('Bloc 208'); await g.attendre(2.4);
    await g.aller(await g.siege(20, 12), 0.5); await g.appuyer(); await g.attendre(3.4);
    await g.bouton('#retour', 0.4); await g.attendre(1.5); await g.bouton('#retour', 0.2); await g.attendre(1.8);
    await g.liste('Loge'); await g.attendre(3.4); await g.bouton('#remplir', 0.4); await g.attendre(2.6);
  }],
  ombre: ['Match à 17 h :\nsoleil ou ombre ?', '#stade', async (g) => {
    await g.sauter(2.5); await g.attendre(0.8);
    await g.aller(await g.viser(103), 0.5); await g.attendre(0.9);
    await g.bouton('#ombre', 0.5); await g.attendre(1.2); await g.heure(18.6, 2.4); await g.heure(17, 0.9); await g.bouton('#ombre', 0.4);
    await g.aller(await g.viser(103), 0.5); await g.appuyer(); await g.attendre(2.4);
    await g.aller(await g.siege(16, 12), 0.5); await g.attendre(0.8); await g.appuyer(); await g.attendre(2.7);
    await g.heure(18.8, 3); await g.attendre(0.8);
  }],
  nuit: ['Le stade, du jour\nà la nuit', '#stade', async (g) => {
    await g.sauter(2.5); await g.heure(20.6, 4.2); await g.attendre(1.2); await g.heure(16.5, 1.2);
    await g.liste('Bloc 118'); await g.attendre(2.4); await g.aller(await g.siege(16, 12), 0.5); await g.appuyer(); await g.attendre(2.7);
    await g.bouton('#remplir', 0.4); await g.attendre(1.6); await g.heure(20.6, 3.6); await g.attendre(1);
  }],
  arena: ['Dakar Arena,\nvue de ton siège', '#arena', async (g) => {
    await g.attendre(2.6);
    await g.aller(await g.viser(113), 0.5); await g.appuyer(); await g.attendre(2.4);
    await g.aller(await g.siege(6, 8), 0.5); await g.appuyer(); await g.attendre(2.8);
    await g.bouton('#remplir', 0.4); await g.attendre(2.4);
    await g.aller([L * 0.7, H * 0.4], 0.3); await g.regarder(-L * 0.45, 0, 1.1); await g.regarder(L * 0.7, 0, 1.4); await g.attendre(0.4);
  }],
  billet: ['Ce billet te montre\nta place', '#concert', async (g) => {
    await g.sauter(2.5); await g.attendre(0.6);
    await g.liste('Loge'); await g.attendre(3.6);
    await g.bouton('#prendre', 0.5);
    await g.p.evaluate(() => { for (const id of ['accroche', 'doigt']) { const d = document.getElementById(id); d.hidePopover(); d.showPopover(); } });
    await g.attendre(0.8); const b = await g.p.locator('#dessin').boundingBox(); await g.aller([b.x + b.width * 0.84, b.y + b.height * 0.4], 0.6); await g.attendre(2);
    await g.p.evaluate(() => document.getElementById('billet').close()); await g.attendre(0.3);
    await g.aller([L * 0.35, H * 0.45], 0.4); await g.regarder(L * 0.4, 0, 1.2); await g.regarder(-L * 0.5, 0, 1.3); await g.attendre(0.6);
  }],
};

const nav = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [nom, [titre, hash, jouer]] of Object.entries(scenarios)) {
  if (voulus.length && !voulus.includes(nom)) continue;
  const g = await tournage(nav, nom, titre, hash); await jouer(g); await g.fin();
}
await nav.close();
