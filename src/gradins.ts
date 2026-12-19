import * as THREE from 'three';
import { balayerTrace, estVirage, longueur, point, type Trace } from './trace.ts';
import { hasard } from './textures.ts';

export interface Niveau {
  centaine: number; rangs: number; d0: number; y0: number; giron: number; marche: number;
  /** Premier et dernier rang coupés par la sortie au milieu du bloc. */
  sortie: [number, number];
}
export interface Categorie { nom: string; prix: number }
export interface Siege { rang: number; place: number; x: number; y: number; z: number; nx: number; nz: number; libre: boolean }
export interface Bloc {
  /** Place hors gradins (loge, fosse) : un nom au lieu d'un numéro, et un seul point de vue. */
  nom?: string;
  num: number; niveau: number; seg: number; tribune: string; cat: Categorie;
  sieges: Siege[]; libres: number; couleurs: THREE.Color[];
  simple: THREE.InstancedMesh; detail?: THREE.InstancedMesh; public?: THREE.InstancedMesh[];
  dalle: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  centre: THREE.Vector3; normale: THREE.Vector3; largeur: number; hauteur: number; ombre: string; abrite: boolean;
}
export interface PlanGradins {
  trace: Trace; niveaux: Niveau[]; decoupe: [cote: number, virage: number, bout: number]; pas: number;
  tribune(seg: number): string;
  categorie(niveau: number, seg: number, milieu: number): Categorie;
  couleur(niveau: number, seg: number, s: number, v: number, alea: number): string;
}

const ALLEE = 1.2;
const matSiege = new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide });
const matBeton = new THREE.MeshStandardMaterial({ color: '#b9b4aa', roughness: 0.95, side: THREE.DoubleSide });
const matAllee = new THREE.MeshStandardMaterial({ color: '#d9d5cb', roughness: 0.9 });
const matSortie = new THREE.MeshStandardMaterial({ color: '#f2b61c', roughness: 0.6 });
const matTrou = new THREE.MeshStandardMaterial({ color: '#171512', roughness: 1 });

export function fusion(gs: THREE.BufferGeometry[]) {
  const pos: number[] = [], nor: number[] = [];
  for (const g0 of gs) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...(g.attributes.position.array as Float32Array));
    nor.push(...(g.attributes.normal.array as Float32Array));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Siège vu de loin : deux plans. L'avant est vers +Z. */
const geoSimple = fusion([
  new THREE.PlaneGeometry(0.46, 0.44).rotateX(-Math.PI / 2).translate(0, 0.42, 0.04),
  new THREE.PlaneGeometry(0.46, 0.44).rotateX(-0.2).translate(0, 0.64, -0.2),
]);

/** Siège vu de près : coque arrondie. */
export const geoSiege = (() => {
  const forme = (l: number, h: number, r: number) => {
    const f = new THREE.Shape(), x = l / 2;
    f.moveTo(-x, 0).lineTo(x, 0).lineTo(x, h - r).quadraticCurveTo(x, h, x - r, h).lineTo(-x + r, h).quadraticCurveTo(-x, h, -x, h - r).lineTo(-x, 0);
    return f;
  };
  const o = { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 4 };
  return fusion([
    new THREE.ExtrudeGeometry(forme(0.43, 0.42, 0.12), o).rotateX(-0.2).translate(0, 0.43, -0.2),
    new THREE.ExtrudeGeometry(forme(0.43, 0.4, 0.07), o).rotateX(Math.PI / 2 - 0.08).translate(0, 0.43, -0.16),
    new THREE.BoxGeometry(0.08, 0.4, 0.2).translate(0, 0.2, -0.05),
  ]);
})();

const geoCorps = fusion([
  new THREE.CylinderGeometry(0.15, 0.2, 0.56, 6).scale(1.15, 1, 0.8).translate(0, 0.74, -0.06),
  new THREE.BoxGeometry(0.34, 0.15, 0.42).translate(0, 0.52, 0.16),
]);
const geoTete = new THREE.SphereGeometry(0.115, 7, 5).scale(1, 1.15, 1).translate(0, 1.18, -0.04);
/** Voisins immédiats : formes plus fines. */
const geoCorpsPres = fusion([
  new THREE.CapsuleGeometry(0.17, 0.3, 8, 20).scale(1.2, 1, 0.75).translate(0, 0.76, -0.06),
  new THREE.CapsuleGeometry(0.055, 0.34, 6, 12).rotateZ(0.16).translate(0.235, 0.77, -0.03),
  new THREE.CapsuleGeometry(0.055, 0.34, 6, 12).rotateZ(-0.16).translate(-0.235, 0.77, -0.03),
  new THREE.CapsuleGeometry(0.08, 0.36, 6, 12).rotateX(Math.PI / 2).translate(0.1, 0.52, 0.14),
  new THREE.CapsuleGeometry(0.08, 0.36, 6, 12).rotateX(Math.PI / 2).translate(-0.1, 0.52, 0.14),
]);
const geoTetePres = fusion([
  new THREE.SphereGeometry(0.102, 24, 18).scale(0.92, 1.18, 1).translate(0, 1.2, -0.04),
  new THREE.CylinderGeometry(0.05, 0.06, 0.12, 14).translate(0, 1.07, -0.05),
  new THREE.SphereGeometry(0.024, 10, 8).scale(0.6, 1.3, 1).translate(0.096, 1.2, -0.04),
  new THREE.SphereGeometry(0.024, 10, 8).scale(0.6, 1.3, 1).translate(-0.096, 1.2, -0.04),
]);

export const tissus = ['#ffffff', '#ffffff', '#ffffff', '#f4f1e8', '#0b8a43', '#0b8a43', '#f7c21e', '#d3242b', '#1f2d46', '#262626', '#5aa7c9', '#c96f2f'];
export const peaux = ['#3a2318', '#4a2e1f', '#2c1a12', '#573623'];

const tmp = new THREE.Object3D();
function poser(m: THREE.InstancedMesh, i: number, s: Siege, dy = 0) {
  tmp.position.set(s.x, s.y + dy, s.z);
  tmp.rotation.set(0, Math.atan2(-s.nx, -s.nz), 0);
  tmp.updateMatrix();
  m.setMatrixAt(i, tmp.matrix);
}

export class Gradins {
  groupe = new THREE.Group();
  blocs: Bloc[] = [];
  plan: PlanGradins;
  /** 0 = tribunes vides, 1 = remplies. Lu par le matériau du public. */
  remplissage = { value: 0 };
  private matPublic = new THREE.MeshStandardMaterial({ roughness: 0.85 });

  constructor(plan: PlanGradins) {
    this.plan = plan;
    this.matPublic.onBeforeCompile = (s) => {
      s.uniforms.uPlein = this.remplissage;
      s.vertexShader = 'uniform float uPlein;\n' + s.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float rang = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
        float k = smoothstep(rang * .8, rang * .8 + .2, uPlein);
        transformed *= k; transformed.y += k * (1. - k) * 1.2;`);
    };
    this.blocsEtSieges();
    this.beton();
  }

  private decoupe(seg: number) {
    const [cote, virage, bout] = this.plan.decoupe;
    return estVirage(seg) ? virage : seg % 4 === 0 ? cote : bout;
  }

  private blocsEtSieges() {
    this.plan.niveaux.forEach((niv, n) => {
      let num = niv.centaine;
      for (let seg = 0; seg < 8; seg++) {
        const nb = this.decoupe(seg);
        for (let b = 0; b < nb; b++) this.bloc(niv, n, ++num, seg, b / nb, (b + 1) / nb);
      }
    });
  }

  private bloc(niv: Niveau, n: number, num: number, seg: number, s0: number, s1: number) {
    const { trace, pas } = this.plan;
    const milieu = (s0 + s1) / 2, alea = hasard(num * 7919), taux = 0.2 + alea() * 0.4;
    const sieges: Siege[] = [], couleurs: THREE.Color[] = [];
    for (let r = 0; r < niv.rangs; r++) {
      const d = niv.d0 + (r + 0.4) * niv.giron, L = longueur(trace, seg, d), l = L * (s1 - s0);
      const utile = l - ALLEE, k = Math.floor(utile / pas);
      let place = 0, pris = alea() < taux;
      for (let i = 0; i < k; i++) {
        const m = ALLEE / 2 + ((i + 0.5) * utile) / k;
        if (r >= niv.sortie[0] - 1 && r <= niv.sortie[1] && Math.abs(m - l / 2) < 1.75) continue;
        if (alea() < 0.45) pris = alea() < taux;
        const s = s0 + m / L, p = point(trace, seg, s, d);
        sieges.push({ rang: r + 1, place: ++place, x: p.x, y: niv.y0 + r * niv.marche, z: p.z, nx: p.nx, nz: p.nz, libre: !pris });
        couleurs.push(new THREE.Color(this.plan.couleur(n, seg, s, (r + 0.5) / niv.rangs, alea())));
      }
    }
    const simple = new THREE.InstancedMesh(geoSimple, matSiege, sieges.length);
    sieges.forEach((s, i) => { poser(simple, i, s); simple.setColorAt(i, couleurs[i]); });
    simple.receiveShadow = true;
    simple.computeBoundingSphere();

    const dm = niv.d0 + (niv.rangs * niv.giron) / 2, pm = point(trace, seg, milieu, dm);
    const bloc: Bloc = {
      num, niveau: n, seg, sieges, couleurs, simple,
      tribune: this.plan.tribune(seg), cat: this.plan.categorie(n, seg, milieu),
      libres: sieges.filter((s) => s.libre).length, dalle: this.dalle(niv, seg, s0, s1),
      centre: new THREE.Vector3(pm.x, niv.y0 + (niv.rangs * niv.marche) / 2, pm.z), normale: new THREE.Vector3(pm.nx, 0, pm.nz),
      largeur: longueur(trace, seg, dm) * (s1 - s0), hauteur: niv.rangs * Math.hypot(niv.giron, niv.marche), ombre: '', abrite: true,
    };
    bloc.dalle.userData.bloc = bloc;
    this.blocs.push(bloc);
    this.groupe.add(simple, bloc.dalle);
    this.sortie(niv, seg, milieu);
  }

  /** Surface inclinée posée sur le bloc : sert au survol et au clic. */
  private dalle(niv: Niveau, seg: number, s0: number, s1: number) {
    const n = estVirage(seg) ? 6 : 1, pos: number[] = [], idx: number[] = [];
    const d1 = niv.d0 + niv.rangs * niv.giron, y1 = niv.y0 + niv.rangs * niv.marche;
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n, a = point(this.plan.trace, seg, s, niv.d0), b = point(this.plan.trace, seg, s, d1);
      pos.push(a.x, niv.y0 + 1.1, a.z, b.x, y1 + 1.1, b.z);
      if (i < n) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    m.renderOrder = 5;
    return m;
  }

  private sortie(niv: Niveau, seg: number, s: number) {
    const [r0, r1] = niv.sortie, d0 = niv.d0 + r0 * niv.giron, d1 = niv.d0 + (r1 + 1) * niv.giron;
    const p = point(this.plan.trace, seg, s, (d0 + d1) / 2), y0 = niv.y0 + r0 * niv.marche;
    const haut = (r1 - r0 + 1) * niv.marche + 1, prof = d1 - d0, g = new THREE.Group();
    const boite = (m: THREE.Material, l: number, h: number, pr: number, x: number, y: number, z: number) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(l, h, pr), m);
      b.position.set(x, y, z); b.receiveShadow = true; g.add(b);
    };
    boite(matTrou, 2.2, haut - 1.1, 0.1, 0, (haut - 1.1) / 2, -prof / 2 + 0.3);
    // Murets latéraux : ils suivent la pente pour ne pas couper la vue
    const muret = new THREE.Shape([new THREE.Vector2(-prof / 2, 0), new THREE.Vector2(prof / 2, 0), new THREE.Vector2(prof / 2, haut), new THREE.Vector2(-prof / 2, 0.9)]);
    const geo = new THREE.ExtrudeGeometry(muret, { depth: 0.14, bevelEnabled: false }).rotateY(Math.PI / 2);
    for (const x of [-1.27, 1.13]) { const m = new THREE.Mesh(geo, matSortie); m.position.x = x; m.receiveShadow = true; g.add(m); }
    boite(matSortie, 2.54, 1, 0.14, 0, haut - 0.5, -prof / 2);
    g.position.set(p.x, y0, p.z);
    g.rotation.y = Math.atan2(-p.nx, -p.nz);
    this.groupe.add(g);
  }

  private beton() {
    const { trace, niveaux } = this.plan;
    const marches: [number, number, number, number][] = [];
    for (const niv of niveaux) {
      const profil: [number, number][] = [[niv.d0, niv.y0 - 1]];
      for (let r = 0; r < niv.rangs; r++) {
        const y = niv.y0 + r * niv.marche;
        profil.push([niv.d0 + r * niv.giron, y], [niv.d0 + (r + 1) * niv.giron, y]);
        for (let seg = 0; seg < 8; seg++) for (let b = 0; b < this.decoupe(seg); b++) for (const demi of [0, 1]) {
          const p = point(trace, seg, b / this.decoupe(seg), niv.d0 + (r + 0.25 + demi * 0.5) * niv.giron);
          marches.push([p.x, y + 0.03 + (demi * niv.marche) / 2, p.z, Math.atan2(-p.nx, -p.nz)]);
        }
      }
      profil.push([niv.d0 + niv.rangs * niv.giron, niv.y0 + niv.rangs * niv.marche + 1]);
      const m = new THREE.Mesh(balayerTrace(trace, profil), matBeton);
      m.receiveShadow = true;
      this.groupe.add(m);
    }
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.12, niveaux[0].giron * 0.5), matAllee, marches.length);
    marches.forEach(([x, y, z, a], i) => { tmp.position.set(x, y, z); tmp.rotation.set(0, a, 0); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); });
    m.receiveShadow = true;
    this.groupe.add(m);
  }

  /** Près de la caméra, les sièges prennent leur vraie forme. */
  niveauDeDetail(oeil: THREE.Vector3, rayon: number) {
    for (const b of this.blocs) {
      const s = b.simple.boundingSphere!, pres = s.center.distanceTo(oeil) - s.radius < rayon;
      if (pres && !b.detail) {
        b.detail = new THREE.InstancedMesh(geoSiege, matSiege, b.sieges.length);
        b.detail.instanceMatrix = b.simple.instanceMatrix;
        b.detail.instanceColor = b.simple.instanceColor;
        b.detail.receiveShadow = true;
        this.groupe.add(b.detail);
      }
      if (b.detail) b.detail.visible = pres;
      b.simple.visible = !pres;
    }
  }

  /** Dans le bloc choisi, les places déjà prises passent en gris clair. */
  montrerPrises(b: Bloc, oui: boolean) {
    const gris = new THREE.Color('#e9ebe8');
    if (b.nom) return;
    b.sieges.forEach((s, i) => b.simple.setColorAt(i, oui && !s.libre ? gris : b.couleurs[i]));
    b.simple.instanceColor!.needsUpdate = true;
  }

  creerPublic(sauf?: Siege) {
    const c = new THREE.Color();
    for (const b of this.blocs) {
      for (const m of b.public ?? []) { this.groupe.remove(m); m.dispose(); }
      b.public = [];
      const alea = hasard(b.num), qui = b.sieges.filter((s) => s !== sauf && (!s.libre || alea() < 0.75));
      const voisin = (s: Siege) => !!sauf && Math.hypot(s.x - sauf.x, s.y - sauf.y, s.z - sauf.z) < 9;
      for (const [groupe, gc, gt] of [[qui.filter((s) => !voisin(s)), geoCorps, geoTete], [qui.filter(voisin), geoCorpsPres, geoTetePres]] as const) {
        if (!groupe.length) continue;
        const corps = new THREE.InstancedMesh(gc, this.matPublic, groupe.length), tetes = new THREE.InstancedMesh(gt, this.matPublic, groupe.length);
        groupe.forEach((s, i) => {
          const dy = (alea() - 0.5) * 0.1;
          poser(corps, i, s, dy); poser(tetes, i, s, dy);
          corps.setColorAt(i, c.set(tissus[Math.floor(alea() * tissus.length)]));
          tetes.setColorAt(i, c.set(peaux[Math.floor(alea() * peaux.length)]));
        });
        corps.receiveShadow = tetes.receiveShadow = true;
        b.public.push(corps, tetes);
        this.groupe.add(corps, tetes);
      }
    }
  }

  publicVisible(oui: boolean, sauf?: Bloc) { for (const b of this.blocs) b.public?.forEach((m) => (m.visible = oui && b !== sauf)); }
  get places() { return this.blocs.reduce((n, b) => n + b.sieges.length, 0); }
}
