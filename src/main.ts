import '@fontsource-variable/schibsted-grotesk';
import './style.css';
import * as THREE from 'three';
import { dessinerBillet, francs } from './billet.ts';
import { geoSiege, type Bloc, type Siege } from './gradins.ts';
import { arena, stade, type Lieu } from './lieux.ts';
import { Scene } from './scene.ts';
import { exposition, heureTexte } from './soleil.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const toile = $<HTMLCanvasElement>('toile'), bulle = $('bulle'), curseur = $<HTMLInputElement>('heure'), billet = $<HTMLDialogElement>('billet');

await Promise.all([700, 800].map((g) => document.fonts.load(`${g} 40px 'Schibsted Grotesk Variable'`)));
const scene = new Scene(toile), lieux = new Map<string, Lieu>();

const repere = new THREE.Mesh(geoSiege, new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
repere.scale.setScalar(1.14); repere.visible = false; scene.ajouter(repere);

// `?film` : l'horloge est pilotée image par image par outils/film.mjs
const film = new URLSearchParams(location.search).has('film');
let survol: Bloc | null = null, siegeVise: Siege | null = null, filtreOmbre = false;

const expo = (s: Siege) => {
  const l = scene.lieu;
  return exposition([s.x, s.y + 1, s.z], l.ouverture, (h) => scene.directionSoleil(h), l.coup, l.fin);
};

// ---------- Lieu ----------
function ouvrirLieu(id: string) {
  let l = lieux.get(id);
  if (!l) lieux.set(id, (l = id === 'arena' ? arena() : stade()));
  if (scene.vue.type !== 'maquette') scene.lieu.gradins.montrerPrises(scene.vue.bloc, false);
  curseur.value = String(l.coup); scene.heure = l.coup;
  scene.charger(l);
  if (l.pleinAir) for (const b of l.gradins.blocs) {
    if (b.ombre) continue;
    const ech = b.sieges.filter((_, i) => i % 37 === 0).map((s) => expo(s));
    b.abrite = ech.filter((e) => e.minutes === 0).length > ech.length * 0.85;
    b.ombre = b.abrite ? "À l'ombre" : ech.filter((e) => e.minutes > 60).length > ech.length / 2 ? 'Au soleil' : 'Soleil une partie du match';
  }
  $('affiche').textContent = l.affiche; $('date').textContent = `${l.jourTexte}, ${heureTexte(l.coup)}`;
  document.querySelectorAll<HTMLElement>('[data-lieu]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lieu === id)));
  const min = +curseur.min, plage = +curseur.max - min;
  $('plage').style.cssText = `left:${((l.coup - min) / plage) * 100}%;width:${((l.fin - l.coup) / plage) * 100}%`;
  $('blocHeure').hidden = !l.pleinAir;
  filtreOmbre = false; $('ombre').setAttribute('aria-pressed', 'false');
  $('remplir').setAttribute('aria-pressed', 'false');
  panneau(false); remplirListe(); teinterBlocs(); ecrire();
}

// ---------- Textes du socle ----------
function ecrire() {
  const v = scene.vue, l = scene.lieu, maq = v.type === 'maquette', pl = v.type === 'place';
  $('titre').textContent = maq ? 'Choisis ton bloc' : v.type === 'bloc' ? `Bloc ${v.bloc.num}` : `Rang ${v.siege.rang}, place ${v.siege.place}`;
  $('sous').textContent = maq ? `${l.capacite} à Diamniadio` : v.type === 'bloc' ? `${v.bloc.tribune}, ${v.bloc.libres} places libres à ${francs(v.bloc.cat.prix)}` : `Bloc ${v.bloc.num}, ${v.bloc.tribune.toLowerCase()}`;
  $('retour').hidden = maq;
  $('ombre').hidden = !maq || !l.pleinAir; $('liste').hidden = !maq;
  $('remplir').hidden = !pl; $('prendre').hidden = !pl;
  $('remplir').textContent = $('remplir').getAttribute('aria-pressed') === 'true' ? 'Vider les tribunes' : 'Remplir les tribunes';
  if (v.type === 'place') $('prendre').textContent = `Prendre cette place, ${francs(v.bloc.cat.prix)}`;
  $('heureTexte').textContent = heureTexte(scene.heure);
  const e = $('expo');
  if (v.type === 'place') e.innerHTML = `<b>${expo(v.siege).texte}</b>`;
  else e.textContent = v.type === 'bloc' ? v.bloc.ombre : 'En jaune : la durée du match';
  requestAnimationFrame(() => (scene.decalageBas = innerHeight - $('socle').getBoundingClientRect().top));
}

function lien() {
  const v = scene.vue, base = film ? 'https://aronaboye.github.io/sama-toogu/' : location.href.split('#')[0];
  return v.type === 'place' ? `${base}#${scene.lieu.id}/${v.bloc.num}/${v.siege.rang}/${v.siege.place}` : base;
}

// ---------- Déplacements ----------
function versBloc(b: Bloc) {
  const v = scene.vue;
  if (v.type !== 'maquette' && v.bloc !== b) scene.lieu.gradins.montrerPrises(v.bloc, false);
  scene.lieu.gradins.montrerPrises(b, true);
  scene.zoom = 1; scene.aller({ type: 'bloc', bloc: b }, v.type === 'place' ? 1.8 : 2.4);
  if ($('remplir').getAttribute('aria-pressed') === 'true') { scene.remplir(false); $('remplir').setAttribute('aria-pressed', 'false'); }
  panneau(false); viser(null); teinterBlocs(); ecrire();
  history.replaceState(null, '', location.pathname + location.search);
}
function versPlace(b: Bloc, s: Siege) {
  scene.aller({ type: 'place', bloc: b, siege: s }, 2.6);
  scene.lieu.gradins.montrerPrises(b, false);
  viser(null); ecrire(); history.replaceState(null, '', '#' + lien().split('#')[1]);
}
function versMaquette() {
  if (scene.vue.type !== 'maquette') scene.lieu.gradins.montrerPrises(scene.vue.bloc, false);
  scene.zoom = 1; scene.aller({ type: 'maquette' }, 2.2);
  viser(null); ecrire();
}
scene.surArrivee = () => teinterBlocs();

// ---------- Survol ----------
function teinterBlocs() {
  const maq = scene.vue.type === 'maquette';
  for (const b of scene.lieu.gradins.blocs) {
    const m = b.dalle.material, cache = maq && filtreOmbre && !b.abrite;
    m.color.set(cache ? '#ffe9ae' : '#ffffff');
    m.opacity = !maq ? 0 : b === survol ? 0.6 : cache ? 0.82 : 0;
    b.dalle.visible = maq;
  }
}
function viser(b: Bloc | null, s: Siege | null = null) {
  if (b !== survol) { survol = b; teinterBlocs(); }
  siegeVise = s; repere.visible = !!s;
  if (s) { repere.position.set(s.x, s.y + 0.01, s.z); repere.rotation.y = Math.atan2(-s.nx, -s.nz); }
  toile.classList.toggle('vise', Boolean(b ?? s));
  if (!b && !s) bulle.hidden = true;
}
function montrerBulle(x: number, y: number, gras: string, texte: string) {
  bulle.hidden = false;
  bulle.innerHTML = `<b>${gras}</b>${texte}`;
  const r = bulle.getBoundingClientRect();
  bulle.style.transform = `translate(${Math.min(Math.max(x - r.width / 2, 8), innerWidth - r.width - 8)}px, ${Math.max(y - r.height - 18, 8)}px)`;
}

const rayon = new THREE.Raycaster(), p3 = new THREE.Vector3();
function regarder(x: number, y: number) {
  const v = scene.vue;
  if (!scene.arrive || v.type === 'place') return viser(null);
  if (v.type === 'maquette') {
    rayon.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), scene.camera);
    const b = rayon.intersectObjects(scene.lieu.gradins.blocs.map((b) => b.dalle))[0]?.object.userData.bloc as Bloc | undefined;
    viser(b ?? null);
    if (b) montrerBulle(x, y, `Bloc ${b.num}, ${francs(b.cat.prix)}`, scene.lieu.pleinAir ? b.ombre : b.tribune);
    return;
  }
  let mieux: Siege | null = null, dMin = 26;
  for (const s of v.bloc.sieges) {
    p3.set(s.x, s.y + 0.55, s.z).project(scene.camera);
    const d = Math.hypot(((p3.x + 1) / 2) * innerWidth - x, ((1 - p3.y) / 2) * innerHeight - y);
    if (d < dMin) { dMin = d; mieux = s; }
  }
  viser(null, mieux?.libre ? mieux : null);
  if (mieux) montrerBulle(x, y, `Rang ${mieux.rang}, place ${mieux.place}`, mieux.libre ? (scene.lieu.pleinAir ? expo(mieux).texte : francs(v.bloc.cat.prix)) : 'Déjà prise');
}

// ---------- Souris, doigts, clavier ----------
const doigts = new Map<number, { x: number; y: number }>();
let glisse = 0, ecart = 0;
toile.addEventListener('pointerdown', (e) => { toile.setPointerCapture(e.pointerId); doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); glisse = 0; ecart = 0; });
toile.addEventListener('pointermove', (e) => {
  const d = doigts.get(e.pointerId);
  if (!d) { if (e.pointerType === 'mouse') regarder(e.clientX, e.clientY); return; }
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  d.x = e.clientX; d.y = e.clientY;
  if (doigts.size === 2) {
    const [a, b] = [...doigts.values()], n = Math.hypot(a.x - b.x, a.y - b.y);
    if (ecart) zoomer(ecart / n);
    ecart = n; glisse = 99; return;
  }
  glisse += Math.abs(dx) + Math.abs(dy);
  if (glisse < 6) return;
  toile.classList.add('tire'); viser(null); tourner(dx, dy);
});
for (const t of ['pointerup', 'pointercancel'] as const) toile.addEventListener(t, (e) => {
  doigts.delete(e.pointerId); toile.classList.remove('tire');
  if (t === 'pointerup' && glisse < 6) { regarder(e.clientX, e.clientY); choisir(); }
});
toile.addEventListener('pointerleave', () => viser(null));
toile.addEventListener('wheel', (e) => { e.preventDefault(); zoomer(Math.exp(e.deltaY * 0.0011)); }, { passive: false });

function choisir() {
  const v = scene.vue;
  if (v.type === 'maquette' && survol) versBloc(survol);
  else if (v.type === 'bloc' && siegeVise) versPlace(v.bloc, siegeVise);
}
function tourner(dx: number, dy: number) {
  const borne = THREE.MathUtils.clamp;
  if (scene.vue.type === 'maquette') { scene.touche = true; scene.theta += dx * 0.005; scene.phi = borne(scene.phi - dy * 0.004, 0.15, 1.42); }
  else if (scene.vue.type === 'bloc') scene.lacet = borne(scene.lacet - dx * 0.002, -0.6, 0.6);
  else { const k = scene.camera.fov / innerHeight * 0.0175; scene.lacet += dx * k; scene.tangage = borne(scene.tangage + dy * k, -0.8, 1); }
}
function zoomer(k: number) {
  const borne = THREE.MathUtils.clamp;
  if (scene.vue.type === 'place') scene.focale = borne(scene.focale * k, 0.35, 1.4);
  else scene.zoom = borne(scene.zoom * k, scene.vue.type === 'bloc' ? 0.55 : 0.5, 1.3);
}
addEventListener('keydown', (e) => {
  if (billet.open || (e.target as HTMLElement).matches('input')) return;
  const f: Record<string, [number, number]> = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 30], ArrowDown: [0, -30] };
  if (f[e.key] && $('panneau').hidden) { e.preventDefault(); tourner(...f[e.key]); }
  if (e.key === 'Escape') { if (!$('panneau').hidden) panneau(false); else if (scene.vue.type !== 'maquette') $('retour').click(); }
});

// ---------- Liste des blocs ----------
function panneau(oui: boolean) { $('panneau').hidden = !oui; $('liste').setAttribute('aria-expanded', String(oui)); }
function remplirListe() {
  const groupes = new Map<string, Bloc[]>(), l = scene.lieu;
  for (const b of l.gradins.blocs) if (!filtreOmbre || b.abrite) groupes.set(b.tribune, [...(groupes.get(b.tribune) ?? []), b]);
  $('blocs').replaceChildren(...[...groupes].flatMap(([nom, bs]) => {
    const h = document.createElement('h3'); h.textContent = nom;
    return [h, ...bs.map((b) => {
      const x = document.createElement('button');
      x.innerHTML = `<i style="background:${b.cat.teinte}"></i><span>Bloc ${b.num}</span><small>${b.libres} places libres${l.pleinAir ? `, ${b.ombre.toLowerCase()}` : ''}</small><em>${francs(b.cat.prix)}</em>`;
      x.onclick = () => versBloc(b);
      x.onpointerenter = x.onfocus = () => { survol = b; teinterBlocs(); };
      return x;
    })];
  }));
}

// ---------- Boutons ----------
document.querySelectorAll<HTMLElement>('[data-lieu]').forEach((b) => (b.onclick = () => ouvrirLieu(b.dataset.lieu!)));
$('retour').onclick = () => { const v = scene.vue; if (v.type === 'place') versBloc(v.bloc); else versMaquette(); };
$('liste').onclick = () => panneau(!!$('panneau').hidden);
$('fermerListe').onclick = () => { panneau(false); $('liste').focus(); };
$('ombre').onclick = () => { filtreOmbre = !filtreOmbre; $('ombre').setAttribute('aria-pressed', String(filtreOmbre)); teinterBlocs(); remplirListe(); };
$('remplir').onclick = () => {
  const oui = $('remplir').getAttribute('aria-pressed') !== 'true', v = scene.vue;
  if (oui && v.type === 'place') scene.lieu.gradins.creerPublic(v.siege);
  scene.remplir(oui); $('remplir').setAttribute('aria-pressed', String(oui)); ecrire();
};
curseur.oninput = () => { scene.lumiere(+curseur.value); ecrire(); };
$('prendre').onclick = () => {
  const v = scene.vue; if (v.type !== 'place') return;
  const d = $<HTMLCanvasElement>('dessin');
  dessinerBillet(d, scene.lieu, v.bloc, v.siege, expo(v.siege).texte, lien());
  d.setAttribute('aria-label', `${scene.lieu.affiche}, bloc ${v.bloc.num}, rang ${v.siege.rang}, place ${v.siege.place}. Billet de démonstration, sans valeur.`);
  $('copier').textContent = 'Copier le lien de ma vue';
  billet.showModal();
};
$('fermer').onclick = () => billet.close();
$('copier').onclick = async () => {
  try { await navigator.clipboard.writeText(lien()); $('copier').textContent = 'Lien copié'; }
  catch { $('copier').textContent = "Copie refusée : prends l'adresse de la page"; }
};
$('telecharger').onclick = () => {
  const a = document.createElement('a');
  a.href = $<HTMLCanvasElement>('dessin').toDataURL('image/png'); a.download = 'sama-toogu-billet-demo.png'; a.click();
};
addEventListener('resize', () => ecrire());

// ---------- Démarrage ----------
function depuisLien(): boolean {
  const [id, num, rang, place] = location.hash.slice(1).split('/');
  if (id !== 'stade' && id !== 'arena') return false;
  ouvrirLieu(id);
  const b = scene.lieu.gradins.blocs.find((b) => b.num === +num), s = b?.sieges.find((s) => s.rang === +rang && s.place === +place);
  if (b && s) { scene.image(0); versPlace(b, s); }
  return true;
}
if (!depuisLien()) ouvrirLieu('stade');

if (film) {
  scene.pixels = 2; scene.cadrer();
  Object.assign(window, { film: { scene, image: (dt: number) => scene.image(dt) } });
} else {
  let avant = performance.now();
  scene.rendu.setAnimationLoop((t) => { scene.image(THREE.MathUtils.clamp((t - avant) / 1000, 0, 0.05)); avant = t; });
}
