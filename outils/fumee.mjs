// Parcours complet en conditions réelles : node outils/fumee.mjs [adresse]. Échoue à la moindre erreur.
import { chromium } from 'playwright-core';
const base = process.argv[2] ?? 'http://localhost:4330/';
const nav = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11'] });
const p = await nav.newPage({ viewport: { width: 1440, height: 810 } }), erreurs = [];
p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
const titre = async (t) => { if ((await p.textContent('#titre')) !== t) erreurs.push(`titre attendu : ${t}, lu : ${await p.textContent('#titre')}`); };
await p.goto(`${base}#stade/103/15/11`); await p.waitForTimeout(4500); await titre('Rang 15, place 11');
await p.click('#remplir'); await p.waitForTimeout(3000);
await p.click('#prendre'); await p.waitForTimeout(800); await p.click('#fermer');
await p.click('#retour'); await p.waitForTimeout(2500); await titre('Bloc 103');
await p.click('#retour'); await p.waitForTimeout(2800); await titre('Choisis ton bloc');
await p.click('#ombre'); await p.click('[data-lieu=arena]'); await p.waitForTimeout(3500);
await p.click('#liste'); await p.click('#blocs button:has-text("Bloc 204")'); await p.waitForTimeout(3000); await titre('Bloc 204');
// Une place peut être prise : on essaie quelques points
for (const x of [640, 680, 760, 800, 840]) { if (/^Rang/.test(await p.textContent('#titre'))) break; await p.mouse.click(x, 330); await p.waitForTimeout(300); }
if (!/^Rang/.test(await p.textContent('#titre'))) erreurs.push('aucun siège choisi au clic');
await nav.close();
console.log(erreurs.length ? erreurs.slice(0, 5) : 'Parcours complet sans erreur'); process.exit(erreurs.length ? 1 : 0);
