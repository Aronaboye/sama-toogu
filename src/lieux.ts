import * as THREE from 'three';
import { charpente, halos, metal, V, Voile, type Barre } from './decor.ts';
import { Concert, FOSSE, SCENE } from './concert.ts';
import { geoSiege, Gradins, type Bloc, type Categorie, type Siege } from './gradins.ts';
import type { Ouverture } from './soleil.ts';
import { bandeau, ecran, facade, hasard, lettres, membrane, parquet, pelouse } from './textures.ts';
import { balayerEllipse, balayerTrace, point, type Trace } from './trace.ts';

export interface Lieu {
  id: 'stade' | 'arena' | 'concert'; nom: string; affiche: string; jour: string; jourTexte: string; coup: number; fin: number;
  pleinAir: boolean; lat: number; lon: number;
  /** Azimut de l'axe X du lieu, en degrés. */
  axe: number;
  groupe: THREE.Group; gradins: Gradins; ouverture: Ouverture;
  recul: number; plongee: [bas: number, haut: number]; centre: THREE.Vector3;
  toit(k: number): void; nuit(n: number): void;
  /** Loge, fosse : des places à part, choisies directement. */
  speciales: Bloc[];
  /** Distance d'une place à la scène, en mètres. Présent pour un concert seulement. */
  scene?(s: Siege): number;
  /** `force` : intensité des effets, de 0 à 1. */
  animer?(t: number, force: number): void;
}

/** Place à part : un seul point de vue et une zone cliquable sur la maquette. */
function speciale(nom: string, tribune: string, prix: number, siege: Siege, zone: THREE.BufferGeometry): Bloc {
  const dalle = new THREE.Mesh(zone, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false, side: DOUBLE, toneMapped: false }));
  dalle.renderOrder = 5;
  const b: Bloc = {
    nom, num: 0, niveau: 0, seg: 0, tribune, cat: { nom, prix }, sieges: [siege], libres: 1, couleurs: [], simple: new THREE.InstancedMesh(zone, undefined, 0), dalle,
    centre: V(siege.x, siege.y, siege.z), normale: V(siege.nx, 0, siege.nz), largeur: 1, hauteur: 1, ombre: '', abrite: true,
  };
  dalle.userData.bloc = b; return b;
}

const VERT = '#0b8a43', JAUNE = '#f5b71c', ROUGE = '#cf2230';
const DOUBLE = THREE.DoubleSide;

// Prix fictifs, en francs CFA
const CAT: Record<'un' | 'deux' | 'trois', Categorie> = {
  un: { nom: 'Catégorie 1', prix: 15000 },
  deux: { nom: 'Catégorie 2', prix: 7500 },
  trois: { nom: 'Catégorie 3', prix: 3000 },
};

/** Bandeau lumineux continu : `l` est la longueur d'un motif en mètres. */
function ruban(trace: Trace, d: number, y0: number, y1: number, l: number, map: THREE.Texture) {
  const g = balayerTrace(trace, [[d, y0], [d, y1]]), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / l, uv.getY(i) / (y1 - y0));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, side: DOUBLE, toneMapped: false }));
}

export function stade(concert = false): Lieu {
  const trace: Trace = { sx: 46.5, sz: 28, r: 14 };
  const gainde = lettres('GAINDE', 0.3, 0.74), douzieme = lettres('DOUZIEME', 0.42, 0.84);
  const gradins = new Gradins({
    trace, pas: 0.512, decoupe: [6, 3, 3],
    niveaux: [
      { centaine: 100, rangs: 28, d0: 0, y0: 1.6, giron: 0.8, marche: 0.37, sortie: [17, 21] },
      { centaine: 200, rangs: 27, d0: 24, y0: 16, giron: 0.8, marche: 0.5, sortie: [3, 7] },
    ],
    tribune: (seg) => ['Tribune est', 'Virage sud-est', 'Tribune sud', 'Virage sud-ouest', 'Tribune ouest', 'Virage nord-ouest', 'Tribune nord', 'Virage nord-est'][seg],
    categorie: (n, seg, m) => (seg % 4 === 0 && n === 0 && Math.abs(m - 0.5) < 0.34 ? CAT.un : seg % 4 === 0 || n === 0 ? CAT.deux : CAT.trois),
    // Relevé sur photos : bas jaune, haut rouge à l'est et vert à l'ouest, bouts orangés
    couleur(n, seg, s, v, a) {
      if (seg === 0 && (n === 0 ? gainde(s, v) : douzieme(s, v))) return VERT;
      if (n === 0) {
        const rouge = 0.85 * (seg % 4 === 0 ? 0 : seg % 4 === 2 ? 1 : seg % 4 === 1 ? s : 1 - s);
        return a < rouge * 0.75 ? '#e0531f' : a < rouge ? '#ef8a1d' : JAUNE;
      }
      const vert = seg === 4 ? 1 : seg === 3 ? s : seg === 5 ? 1 - s : 0;
      return a < vert * 1.3 - 0.15 ? VERT : ROUGE;
    },
  });
  const g = new THREE.Group();
  g.add(gradins.groupe);

  const abords = new THREE.Mesh(new THREE.PlaneGeometry(123, 86).rotateX(-Math.PI / 2), metal({ color: '#426e3a', roughness: 1 }));
  abords.position.y = 0.02; abords.receiveShadow = true;
  const gazon = new THREE.Mesh(new THREE.PlaneGeometry(121, 84).rotateX(-Math.PI / 2), metal({ map: pelouse(), roughness: 1 }));
  gazon.position.y = 0.06; gazon.receiveShadow = true;
  g.add(abords, gazon);

  // Buts
  const montants: Barre[] = [], filet: THREE.Vector3[] = [];
  for (const s of [-1, 1]) {
    const x = 52.5 * s, f = 54.6 * s;
    montants.push([V(x, 0, -3.66), V(x, 2.44, -3.66), 0.07], [V(x, 0, 3.66), V(x, 2.44, 3.66), 0.07], [V(x, 2.44, -3.66), V(x, 2.44, 3.66), 0.07]);
    for (let i = 0; i <= 24; i++) { const z = -3.66 + i * 0.305; filet.push(V(x, 2.44, z), V(f, 2, z), V(f, 2, z), V(f, 0, z)); }
    for (let i = 0; i <= 8; i++) { const y = i * 0.25; filet.push(V(f, y, -3.66), V(f, y, 3.66), V(x, y, -3.66), V(f, y, -3.66), V(x, y, 3.66), V(f, y, 3.66)); }
  }
  g.add(charpente(montants, metal({ color: '#ffffff', roughness: 0.4 })),
    new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(filet), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45 })));

  // Panneaux du bord de terrain, bandeau lumineux et loges entre les deux niveaux
  const led = new THREE.MeshBasicMaterial({ map: bandeau(concert ? 'Concert' : 'Diamniadio', '#0b5f33', '#ffffff'), side: DOUBLE, toneMapped: false });
  for (const [l, x, z, a] of [[110, 0, 39.5, Math.PI], [110, 0, -39.5, 0], [76, -58, 0, Math.PI / 2], [76, 58, 0, -Math.PI / 2]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(l, 0.95), led);
    p.position.set(x, 0.55, z); p.rotation.y = a; g.add(p);
  }
  const loges = new THREE.MeshStandardMaterial({ color: '#1d2328', emissive: '#ffcf8a', emissiveIntensity: 0.1, roughness: 0.2, side: DOUBLE });
  g.add(ruban(trace, 23.6, 14.6, 15.5, 29, concert ? bandeau('Diamniadio', '#f5b71c', '#171a20') : bandeau('Stade Abdoulaye Wade', '#1d3f8f', '#ffffff')),
    new THREE.Mesh(balayerTrace(trace, [[23.7, 12.8], [23.7, 17]]), metal({ color: '#3b3a37', side: DOUBLE })),
    new THREE.Mesh(balayerTrace(trace, [[25.5, 11.6], [25.5, 15]]), loges));

  // L'ombre du toit reste portée même quand la maquette est ouverte
  const profilToit: [number, number][] = [[2, 38], [14, 39.4], [61, 37.5]];
  const invisible = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: DOUBLE });
  for (const p of [profilToit, [[62, 0], [62, 37.5]] as [number, number][]]) {
    const m = new THREE.Mesh(balayerTrace(trace, p), invisible);
    m.castShadow = true; g.add(m);
  }

  // Toit : membrane, couronne translucide, charpente, projecteurs, écrans
  const toit = new THREE.Group(), voile = new Voile();
  const peau = membrane(), matToit = metal({ map: peau, emissiveMap: peau, emissive: '#d9b48a', side: DOUBLE });
  toit.add(new THREE.Mesh(balayerTrace(trace, profilToit.slice(1), 1, 24), matToit),
    new THREE.Mesh(balayerTrace(trace, profilToit.slice(0, 2), 1, 24), metal({ color: '#d8cdbb', side: DOUBLE, opacity: 0.8, transparent: true })));
  const haut = (d: number) => (d < 14 ? 38 + ((d - 2) / 12) * 1.4 : 39.4 - ((d - 14) / 47) * 1.9) - 0.15;
  const bas = (d: number) => haut(d) - 0.9 - Math.sin(((d - 2) / 59) * Math.PI) * 3.4;
  const barres: Barre[] = [], projos: THREE.Vector3[] = [], anneaux: THREE.Vector3[][] = [[], [], []], N = 9;
  for (let seg = 0; seg < 8; seg++) {
    const n = seg % 4 === 2 ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const P = (d: number, y: number) => { const p = point(trace, seg, i / n, d); return V(p.x, y, p.z); };
      for (let k = 0; k < N; k++) {
        const d0 = 2 + (59 * k) / N, d1 = 2 + (59 * (k + 1)) / N;
        barres.push([P(d0, haut(d0)), P(d1, haut(d1)), 0.16], [P(d0, bas(d0)), P(d1, bas(d1)), 0.18],
          k % 2 ? [P(d0, haut(d0)), P(d1, bas(d1)), 0.1] : [P(d0, bas(d0)), P(d1, haut(d1)), 0.1]);
      }
      anneaux[0].push(P(2, 37)); anneaux[1].push(P(22, bas(22))); anneaux[2].push(P(42, bas(42)));
      if (i % 2 === 0) projos.push(P(4, 36.6));
    }
  }
  for (const a of anneaux) a.forEach((p, i) => barres.push([p, a[(i + 1) % a.length], 0.15]));
  const lueurs = halos(projos, 9), lampe = new THREE.MeshBasicMaterial({ color: '#fffaf0', toneMapped: false });
  toit.add(charpente(barres, metal({ color: '#cbb491', roughness: 0.8 })), lueurs);
  for (const p of projos) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 1.4), lampe); m.position.copy(p); toit.add(m); }
  const matEcran = new THREE.MeshBasicMaterial({ map: ecran('SÉNÉGAL', 'MALI', 'Match fictif'), toneMapped: false });
  if (!concert) for (const s of [5, 1]) {
    const p = point(trace, s, 0.5, 16), m = new THREE.Mesh(new THREE.PlaneGeometry(13, 6.5), matEcran);
    m.position.set(p.x, 33, p.z); m.lookAt(0, 22, 0); toit.add(m);
  }
  voile.add(toit); g.add(toit);

  // Façade, éclairée la nuit aux couleurs du pays
  const profilFacade: [number, number][] = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16; profilFacade.push([57 + Math.sin((0.12 + t * 0.8) * Math.PI) * 9.5, 4 + t * 33.5]); }
  const geoF = balayerTrace(trace, profilFacade, 10, 24), pos = geoF.attributes.position, col: number[] = [], c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const a = Math.abs(Math.atan2(pos.getX(i) * 0.8, Math.abs(pos.getZ(i)))), y = (pos.getY(i) - 4) / 33.5;
    c.set(a < 0.3 ? ROUGE : a < 0.85 ? '#f0a512' : VERT).multiplyScalar(1.15 - y * 0.85);
    col.push(c.r, c.g, c.b);
  }
  const geoL = geoF.clone().scale(1.002, 1, 1.002);
  geoL.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const matLueur = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: DOUBLE });
  const matFacade = metal({ map: facade(), side: DOUBLE });
  const pieds: Barre[] = [];
  for (let seg = 0; seg < 8; seg++) for (let i = 0; i < 8; i++) { const p = point(trace, seg, i / 8, 57); pieds.push([V(p.x, 0, p.z), V(p.x, 8, p.z), 0.5]); }
  g.add(new THREE.Mesh(geoF, matFacade), new THREE.Mesh(geoL, matLueur), charpente(pieds, metal({ color: '#a59c8f' })));

  // Loge : un balcon vitré au-dessus du dernier rang de la tribune ouest
  const balcon = new THREE.Group(), zl = -(trace.sz + trace.r), ml = 20;
  const boite = (m: THREE.Material, l: number, h: number, p: number, x: number, y: number, d: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), m); b.position.set(x, y, zl - d); b.receiveShadow = true; balcon.add(b); };
  const bois = metal({ color: '#6d4a30', roughness: 0.6 });
  boite(bois, ml * 2, 0.25, 4, 0, 13, 21.6);
  boite(metal({ color: '#dfe9ea', transparent: true, opacity: 0.16, roughness: 0.05 }), ml * 2, 0.62, 0.04, 0, 13.45, 19.7);
  boite(metal({ color: '#d9d5cb', roughness: 0.4 }), ml * 2, 0.05, 0.08, 0, 13.78, 19.7);
  for (let i = 0; i < 12; i++) boite(bois, 0.5, 0.5, 0.5, -ml + 2.4 + i * 3.2, 13.35, 21.1);
  const cuir = new THREE.InstancedMesh(geoSiege, metal({ color: '#26292e', roughness: 0.45, side: DOUBLE }), 24), o = new THREE.Object3D();
  for (let i = 0; i < 24; i++) { o.position.set(-ml + 1.65 + Math.floor(i / 2) * 3.2 + (i % 2) * 1.5, 13.1, zl - 21.3); o.scale.set(1.7, 1.25, 1.4); o.updateMatrix(); cuir.setMatrixAt(i, o.matrix); }
  balcon.add(cuir); g.add(balcon);
  const loge = speciale('Loge', 'Tribune ouest, balcon', 100000, { rang: 1, place: 1, x: -1.95, y: 13.2, z: zl - 21.2, nx: 0, nz: -1, libre: true },
    new THREE.PlaneGeometry(ml * 2, 5).rotateX(-1.1).translate(0, 15, zl - 21));

  const spectacle = concert ? new Concert(gradins.blocs.flatMap((b) => b.sieges)) : null;
  const speciales = [loge], fosse = speciale('Fosse', 'Debout, devant la scène', 25000, FOSSE, new THREE.PlaneGeometry(50, 64).rotateX(-Math.PI / 2).translate(-14, 2.3, 0));
  if (spectacle) { g.add(spectacle.groupe); speciales.push(fosse); }
  for (const s of speciales) g.add(s.dalle);
  const distance = (s: Siege) => Math.hypot(s.x - SCENE.avant, s.z, s.y);

  let ouvert = 1;
  return {
    id: concert ? 'concert' : 'stade', nom: 'Stade Abdoulaye Wade', affiche: concert ? 'Grand concert' : 'Sénégal – Mali',
    ...(concert ? { jour: '2027-04-10', jourTexte: 'Samedi 10 avril 2027', coup: 21, fin: 23 } : { jour: '2027-04-03', jourTexte: 'Samedi 3 avril 2027', coup: 17, fin: 19 }),
    speciales, scene: concert ? distance : undefined, animer: spectacle ? (t, f) => spectacle.animer(t, f) : undefined,
    pleinAir: true, lat: 14.7323, lon: -17.201, axe: 350.5, groupe: g, gradins, ouverture: { trace, d: 2, y: 38 }, recul: 400, plongee: [0.58, 0.26], centre: concert ? V(SCENE.x, 7, 0) : V(0, 0, 0),
    toit(k) { ouvert = k; voile.regler(k, 60); },
    nuit(n) {
      matLueur.opacity = n * 0.8;
      matFacade.color.setScalar(1 - n * 0.75);
      matToit.emissiveIntensity = 0.42 - n * 0.36;
      loges.emissiveIntensity = 0.1 + n * 0.9;
      const feux = concert ? 0.12 : n;
      lueurs.material.userData.op = feux; lueurs.material.opacity = feux * ouvert;
    },
  };
}

export function arena(): Lieu {
  const trace: Trace = { sx: 12, sz: 6, r: 10 };
  const gradins = new Gradins({
    trace, pas: 0.485, decoupe: [3, 3, 2],
    niveaux: [
      { centaine: 100, rangs: 18, d0: 0, y0: 0.9, giron: 0.85, marche: 0.4, sortie: [11, 14] },
      { centaine: 200, rangs: 20, d0: 17.5, y0: 11.6, giron: 0.85, marche: 0.52, sortie: [2, 5] },
    ],
    tribune: (seg) => ['Côté rouge', 'Angle rouge-jaune', 'Bout jaune', 'Angle jaune-vert', 'Côté vert', 'Angle vert-jaune', 'Bout jaune', 'Angle jaune-rouge'][seg],
    categorie: (n, seg) => (n === 0 && seg % 4 === 0 ? CAT.un : n === 0 ? CAT.deux : CAT.trois),
    // Relevé sur photos : un côté rouge, un côté vert, les bouts jaunes
    couleur(_n, seg, s) {
      if (seg % 4 === 2) return JAUNE;
      if (seg === 0) return ROUGE;
      if (seg === 4) return VERT;
      const versCote = seg === 1 || seg === 5 ? 1 - s : s;
      return versCote < 0.5 ? JAUNE : seg === 1 || seg === 7 ? ROUGE : VERT;
    },
  });
  const g = new THREE.Group();
  g.add(gradins.groupe);
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(44, 32).rotateX(-Math.PI / 2), metal({ map: parquet(), roughness: 0.35 }));
  sol.position.y = 0.05; sol.receiveShadow = true; g.add(sol);
  const dalle = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2).scale(74, 1, 59), metal({ color: '#5a5f60' }));
  dalle.receiveShadow = true; g.add(dalle);

  // Paniers
  const sombre = metal({ color: '#2a2f33' }), orange = metal({ color: '#e8601c' });
  for (const s of [-1, 1]) {
    const p = new THREE.Group();
    const planche = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.05, 1.8), metal({ color: '#ffffff', transparent: true, opacity: 0.55, roughness: 0.1 }));
    planche.position.set(12.8, 3.42, 0);
    const cercle = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.02, 8, 24).rotateX(Math.PI / 2), orange);
    cercle.position.set(12.42, 3.05, 0);
    const filet = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.13, 0.42, 12, 3, true), new THREE.MeshBasicMaterial({ color: '#fff', wireframe: true, transparent: true, opacity: 0.6 }));
    filet.position.set(12.42, 2.83, 0);
    p.add(charpente([[V(16.6, 0, 0), V(16.2, 3.2, 0), 0.16], [V(16.2, 3.2, 0), V(12.9, 3.4, 0), 0.09], [V(16.5, 1.6, 0), V(13.6, 3.3, 0), 0.06]], sombre), planche, cercle, filet);
    if (s < 0) p.rotation.y = Math.PI;
    g.add(p);
  }

  const paroi = (profil: [number, number][], color: string) => g.add(new THREE.Mesh(balayerTrace(trace, profil), metal({ color, side: DOUBLE })));
  g.add(ruban(trace, 17.1, 10, 11, 32, bandeau('Dakar Arena', '#b01722', '#ffffff')));
  paroi([[17.2, 9.4], [17.2, 12.6]], '#1b1e20');
  paroi([[-0.12, 0], [-0.12, 1.8]], '#0c6b3c');
  paroi([[15.5, 6.9], [18.5, 7], [18.5, 11]], '#24282a');
  paroi([[34.5, 21], [34.5, 30.5]], '#59605f');

  // Plafond, projecteurs et écran central
  const plafond = new THREE.Group(), voile = new Voile();
  const dome = new THREE.Mesh(balayerEllipse(0.01, 0.01, [[76, 31], [60, 34], [35, 36.5], [0, 38]], 96).scale(1, 1, 0.81), metal({ color: '#d9c3a6', side: DOUBLE }));
  const dessous = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(Math.PI / 2).scale(1, 1, 0.9), metal({ color: '#0d1012' }));
  dessous.position.y = 30.4;
  const barres: Barre[] = [], feux: THREE.Vector3[] = [];
  for (let i = -5; i <= 5; i++) {
    barres.push([V(-46, 29.2, i * 8), V(46, 29.2, i * 8), 0.16], [V(i * 8.4, 28.4, -42), V(i * 8.4, 28.4, 42), 0.16]);
    for (let k = -4; k <= 4; k++) if (Math.abs(i) < 5) feux.push(V(i * 8.4, 27.8, k * 6));
  }
  const matEcran = new THREE.MeshBasicMaterial({ map: ecran('SÉNÉGAL', 'ANGOLA', 'Match fictif'), toneMapped: false });
  const caisse = new THREE.Mesh(new THREE.BoxGeometry(7, 5, 7), metal({ color: '#15191b' }));
  caisse.position.y = 18;
  plafond.add(dome, dessous, charpente(barres, metal({ color: '#4c5357' })), halos(feux, 3.2), caisse,
    charpente([-3, 3].flatMap((x) => [-3, 3].map((z): Barre => [V(x, 20, z), V(x, 29, z), 0.05])), sombre));
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.5), matEcran), a = (i * Math.PI) / 2;
    f.rotation.y = a; f.position.set(Math.sin(a) * 3.52, 18, Math.cos(a) * 3.52); plafond.add(f);
  }
  voile.add(plafond); g.add(plafond);

  // Façade vitrée et ses losanges colorés
  const verre = metal({ color: '#eef3f0', emissive: '#f3fff6', emissiveIntensity: 0.75, transparent: true, opacity: 0.45, side: DOUBLE, depthWrite: false });
  g.add(new THREE.Mesh(balayerEllipse(74, 59, [[0, 5.5], [2, 12], [2.6, 20], [1.6, 28], [0, 32]]), verre),
    new THREE.Mesh(balayerEllipse(74, 59, [[0, 5.4], [7, 5.4], [7, 4.2], [0, 4.2]]), metal({ color: '#f4f4f0', side: DOUBLE })));
  const losange = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(
    [0, -1, 0, 0, 0, 1, -1, 0, 0, 0, -1, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, -1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 1, 0, 0], 3));
  losange.computeVertexNormals();
  const bandes = [[9, 3.4, 1.9], [15.8, 3.4, 2.5], [22.6, 3.4, 2.5], [28.6, 2.5, 1.4]], N = 110;
  const ailettes = new THREE.InstancedMesh(losange, metal({ roughness: 0.5, side: DOUBLE }), bandes.length * N);
  const c = new THREE.Color(), r = hasard(12), o = new THREE.Object3D();
  let i = 0;
  bandes.forEach(([y, h, dd], k) => {
    for (let j = 0; j < N; j++) {
      const t = ((j + (k % 2) * 0.5) / N) * Math.PI * 2, f = 0.5 + 0.5 * Math.sin(t * 3 + k), a = r();
      o.position.set((74 + dd) * Math.cos(t), y, (59 + dd) * Math.sin(t));
      o.rotation.y = Math.atan2(Math.cos(t) / 74, Math.sin(t) / 59);
      o.scale.set(0.9 + f * 1.25, h, 0.7 + f * 0.7);
      o.updateMatrix();
      ailettes.setMatrixAt(i, o.matrix);
      ailettes.setColorAt(i++, c.set(k === 3 || a > 0.3 + f * 0.6 ? '#f7f7f3' : a < 0.1 ? ROUGE : a < 0.3 ? '#b7cf2e' : VERT));
    }
  });
  const poteaux: Barre[] = [];
  for (let k = 0; k < 36; k++) { const t = (k / 36) * Math.PI * 2, x = 79 * Math.cos(t), z = 64 * Math.sin(t); poteaux.push([V(x, 0, z), V(x, 4.3, z), 0.4]); }
  g.add(ailettes, charpente(poteaux, metal({ color: '#f4f4f0' })));

  return {
    id: 'arena', nom: 'Dakar Arena', affiche: 'Sénégal – Angola', jour: '2027-04-04', jourTexte: 'Dimanche 4 avril 2027', coup: 20, fin: 22,
    pleinAir: false, lat: 14.7338, lon: -17.2125, axe: 40, groupe: g, gradins, ouverture: { trace, d: 0, y: 30 }, recul: 262, plongee: [0.28, 0.24], centre: V(0, 1.5, 0),
    speciales: [],
    toit(k) { voile.regler(k, 45); dessous.visible = k > 0.6; },
    nuit() {},
  };
}
