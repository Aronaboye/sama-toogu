import * as THREE from 'three';
import type { Bloc, Siege } from './gradins.ts';
import type { Lieu } from './lieux.ts';
import { direction, soleil } from './soleil.ts';

export type Vue = { type: 'maquette' } | { type: 'bloc'; bloc: Bloc } | { type: 'place'; bloc: Bloc; siege: Siege };
/** Caméra qui tourne autour d'une cible : angle et hauteur en radians, distance en mètres. */
interface Orbite { cible: THREE.Vector3; angle: number; haut: number; dist: number }
interface Pose { pos: THREE.Vector3; q: THREE.Quaternion; fov: number; orbite?: Orbite }

const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const borne = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);
const doux = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const HAUT = new THREE.Vector3(0, 1, 0);

/** Couleurs du ciel selon la hauteur du soleil. */
const CIELS: [number, string, string, string, number][] = [
  // hauteur, zénith, horizon, soleil, intensité du soleil
  [-14, '#04091c', '#16204a', '#8fa4ff', 0],
  [-6, '#0b1640', '#5b3d6e', '#ff8a5c', 0],
  [0, '#27407f', '#f08d55', '#ff7a3c', 0.5],
  [7, '#3f74b8', '#fbc27e', '#ffb066', 2.2],
  [18, '#3f8ace', '#f3dcb4', '#ffdcae', 3],
  [40, '#3286d3', '#d7e9ee', '#fff2dd', 3.3],
];

export class Scene {
  rendu: THREE.WebGLRenderer;
  camera = new THREE.PerspectiveCamera(40, 1, 0.2, 2400);
  private scene = new THREE.Scene();
  private astre = new THREE.DirectionalLight('#fff', 3);
  private ciel = new THREE.HemisphereLight('#cfe4ff', '#8a7358', 1);
  private projecteurs = [new THREE.DirectionalLight('#f4f7ff', 0), new THREE.DirectionalLight('#f4f7ff', 0)];
  private terre: THREE.Mesh<THREE.BufferGeometry, THREE.ShadowMaterial>;
  private glisse = 0;
  private voute: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  /** Vrai quand la maquette est sur fond clair : les textes passent alors en sombre. */
  fondClair = true;
  lieu!: Lieu;
  vue: Vue = { type: 'maquette' };
  heure = 17;
  /** Angles de la maquette, puis regard depuis la place. */
  theta = -1.15; phi = 0.86; zoom = 1; lacet = 0; tangage = 0; focale = 1;
  touche = false;
  pixels = 1.75;
  /** Place prise par la barre du bas et par le titre du haut, en pixels. */
  decalageBas = 0; decalageHaut = 0;
  private depart?: Pose; private avance = 1; private duree = 1; private bosse = 0;
  private toitActuel = 1; private toitVise = 1; private toitVitesse = 0.8;
  private pleinVise = 0;
  private detailPos = new THREE.Vector3(1e9, 0, 0);
  surArrivee?: () => void;
  private horloge = 0; private sage = 0;

  constructor(toile: HTMLCanvasElement) {
    this.rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' });
    this.rendu.toneMapping = THREE.ACESFilmicToneMapping;
    this.rendu.toneMappingExposure = 1.05;
    this.rendu.shadowMap.enabled = true;
    this.rendu.shadowMap.type = THREE.PCFShadowMap;
    this.rendu.shadowMap.autoUpdate = false;
    const c = this.astre.shadow.camera;
    c.left = c.bottom = -150; c.right = c.top = 150; c.near = 50; c.far = 900;
    const taille = innerWidth < 800 ? 2048 : 4096;
    this.astre.shadow.mapSize.set(taille, taille);
    this.astre.shadow.bias = -0.0006; this.astre.shadow.normalBias = 0.35;
    this.astre.castShadow = true;
    this.projecteurs[0].position.set(60, 90, 40); this.projecteurs[1].position.set(-60, 90, -40);
    this.voute = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { fond: { value: new THREE.Color() }, haut: { value: new THREE.Color() }, bas: { value: new THREE.Color() }, lueur: { value: new THREE.Color() }, dir: { value: new THREE.Vector3() }, force: { value: 1 } },
      vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 fond, haut, bas, lueur, dir; uniform float force; varying vec3 v;
        void main(){ vec3 n = normalize(v); float h = clamp(n.y, 0., 1.);
          vec3 c = mix(bas, haut, pow(smoothstep(0., .75, h), .6));
          float s = max(dot(n, dir), 0.);
          c += lueur * force * (pow(s, 9.) * .3 + pow(s, 900.) * 3.);
          c = mix(fond, c, smoothstep(-.01, .06, n.y));
          gl_FragColor = vec4(c, 1.); #include <colorspace_fragment>
        }`.replace(' #include', '\n#include'),
    }));
    const terre = this.terre = new THREE.Mesh(new THREE.CircleGeometry(700, 64).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.16 }));
    terre.position.y = -0.3; terre.receiveShadow = true;
    this.scene.add(this.astre, this.astre.target, this.ciel, ...this.projecteurs, this.voute, terre);
    addEventListener('resize', () => this.cadrer());
    this.cadrer();
  }

  cadrer() {
    const l = innerWidth, h = innerHeight;
    this.rendu.setPixelRatio(Math.min(devicePixelRatio, this.pixels));
    this.rendu.setSize(l, h);
    this.camera.aspect = l / h;
  }

  charger(l: Lieu) {
    if (this.lieu) this.scene.remove(this.lieu.groupe);
    this.lieu = l; this.scene.add(l.groupe);
    this.vue = { type: 'maquette' }; this.depart = undefined; this.avance = 1; this.zoom = 1; this.theta = l.scene ? 0.35 : -1.15; this.phi = l.scene ? 0.95 : 0.86;
    l.gradins.remplissage.value = this.pleinVise = l.scene ? 1 : 0; l.gradins.publicVisible(!!l.scene);
    this.detailPos.set(1e9, 0, 0); l.gradins.niveauDeDetail(this.detailPos, 1);
    this.toitActuel = calme ? 0 : 1; this.toitVise = 0; this.toitVitesse = 0.45;
    l.toit(this.toitActuel);
    this.lumiere(this.heure);
  }

  directionSoleil(h: number) {
    const l = this.lieu;
    return direction(soleil(l.jour, h, l.lat, l.lon), l.axe);
  }

  lumiere(h: number) {
    this.heure = h;
    const l = this.lieu, s = soleil(l.jour, h, l.lat, l.lon), alt = l.pleinAir ? s.altitude : -14;
    const x = borne(alt, CIELS[0][0], CIELS[CIELS.length - 1][0]);
    let i = 0; while (i < CIELS.length - 2 && x > CIELS[i + 1][0]) i++;
    const a = CIELS[i], b = CIELS[i + 1], k = (x - a[0]) / (b[0] - a[0]), m = (n: 1 | 2 | 3) => new THREE.Color(a[n]).lerp(new THREE.Color(b[n]), k);
    const dir = new THREE.Vector3(...direction(s, l.axe)), u = this.voute.material.uniforms;
    u.haut.value.copy(m(1)); u.bas.value.copy(m(2)); u.lueur.value.copy(m(3)); u.dir.value.copy(dir);
    u.force.value = borne((alt + 8) / 10, 0, 1);
    this.astre.color.copy(m(3)); this.astre.intensity = a[4] + (b[4] - a[4]) * k;
    this.astre.position.copy(dir).multiplyScalar(420);
    const nuit = 1 - borne((alt + 2) / 12, 0, 1);
    this.ciel.color.copy(m(1)).lerp(new THREE.Color('#ffffff'), 0.55); this.ciel.groundColor.set('#a08566');
    this.ciel.intensity = l.pleinAir ? 2.1 - nuit * 1.6 : 1.25;
    if (l.scene) this.ciel.intensity = 0.42;
    for (const p of this.projecteurs) p.intensity = l.scene ? 0.16 : l.pleinAir ? nuit * 1.3 : 1.5;
    // Fond uni de la maquette : gris clair le jour, carbone la nuit
    const soir = borne((alt + 5) / 15, 0, 1);
    u.fond.value.set('#171a20').lerp(new THREE.Color('#eeeeee'), soir);
    this.fondClair = soir > 0.45;
    // Soleil rasant : l'ombre portée sortirait de la zone calculée, on l'efface peu à peu
    this.terre.material.opacity = 0.16 * borne((alt - 8) / 14, 0, 1);
    l.nuit(nuit);
    this.rendu.shadowMap.needsUpdate = true;
  }

  aller(v: Vue, duree = 2.4) {
    this.depart = { pos: this.camera.position.clone(), q: this.camera.quaternion.clone(), fov: this.camera.fov, orbite: this.arrive ? this.pose().orbite : undefined };
    const avant = this.vue.type;
    this.vue = v; this.avance = calme ? 1 : 0; this.duree = duree;
    this.bosse = avant === 'maquette' || v.type === 'maquette' ? 0 : v.type === 'place' ? 5 : 3;
    this.lacet = this.tangage = 0; this.focale = 1;
    this.toitVise = v.type === 'maquette' ? 0 : 1; this.toitVitesse = v.type === 'maquette' ? 1.2 : avant === 'maquette' ? 0.36 : 0.7;
    if (calme) { this.toitActuel = this.toitVise; this.lieu.toit(this.toitActuel); this.appliquer(); this.surArrivee?.(); }
  }

  get arrive() { return this.avance >= 1; }

  remplir(oui: boolean) { this.lieu.gradins.publicVisible(true); this.pleinVise = oui ? 1 : 0; }

  private pose(): Pose {
    const v = this.vue, asp = this.camera.aspect, pos = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4();
    if (v.type === 'maquette') {
      const d = this.lieu.recul * this.zoom * Math.max(1.2, 1.2 / asp);
      pos.set(Math.cos(this.theta) * Math.sin(this.phi), Math.cos(this.phi), Math.sin(this.theta) * Math.sin(this.phi)).multiplyScalar(d);
      const cible = new THREE.Vector3(0, 0, 0);
      m.lookAt(pos, cible, HAUT);
      return { pos, q: q.setFromRotationMatrix(m), fov: 34, orbite: { cible, angle: this.theta, haut: Math.PI / 2 - this.phi, dist: d } };
    }
    if (v.type === 'bloc') {
      const b = v.bloc, d = Math.max(b.hauteur * 1.3, (b.largeur * 1.3) / asp) / 0.768 * this.zoom;
      const dir = b.normale.clone().multiplyScalar(-1).add(new THREE.Vector3(0, this.lieu.plongee[b.niveau], 0)).normalize();
      dir.applyAxisAngle(HAUT, this.lacet);
      pos.copy(b.centre).addScaledVector(dir, d);
      m.lookAt(pos, b.centre, HAUT);
      return { pos, q: q.setFromRotationMatrix(m), fov: 42, orbite: { cible: b.centre, angle: Math.atan2(dir.z, dir.x), haut: Math.asin(dir.y), dist: d } };
    }
    const s = v.siege;
    pos.set(s.x, s.y + 1.28, s.z);
    m.lookAt(pos, this.lieu.centre, HAUT);
    const e = new THREE.Euler().setFromRotationMatrix(m, 'YXZ');
    e.y += this.lacet; e.x = borne(e.x + this.tangage, -1.2, 1.2); e.z = 0;
    return { pos, q: q.setFromEuler(e), fov: borne((asp < 1 ? 72 : 56) * this.focale, 18, 80) };
  }

  private appliquer() {
    const p = this.pose(), cam = this.camera;
    if (this.depart && this.avance < 1) {
      const t = doux(this.avance), a = this.depart.orbite, b = p.orbite;
      if (a && b) {
        // Entre la maquette et un bloc, on tourne autour du stade sans jamais le perdre de vue
        const tour = THREE.MathUtils.euclideanModulo(b.angle - a.angle + Math.PI, 2 * Math.PI) - Math.PI;
        const angle = a.angle + tour * t, haut = a.haut + (b.haut - a.haut) * t + Math.sin(Math.PI * t) * 0.12, dist = a.dist * (b.dist / a.dist) ** t;
        const cible = a.cible.clone().lerp(b.cible, t);
        cam.position.set(Math.cos(angle) * Math.cos(haut), Math.sin(haut), Math.sin(angle) * Math.cos(haut)).multiplyScalar(dist).add(cible);
        cam.up.copy(HAUT); cam.lookAt(cible);
      } else {
        cam.position.lerpVectors(this.depart.pos, p.pos, t).y += Math.sin(Math.PI * t) * this.bosse;
        cam.quaternion.slerpQuaternions(this.depart.q, p.q, t);
      }
      cam.fov = this.depart.fov + (p.fov - this.depart.fov) * t;
    } else { cam.position.copy(p.pos); cam.quaternion.copy(p.q); cam.fov = p.fov; }
    // De loin, on recule le plan proche : sinon le terrain et le sol se confondent
    cam.near = Math.max(0.2, (cam.position.length() - 190) * 0.5);
    cam.setViewOffset(innerWidth, innerHeight, 0, this.glisse, innerWidth, innerHeight);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }

  /** Avance l'animation de `dt` secondes puis dessine. */
  image(dt: number) {
    if (this.avance < 1) {
      this.avance = Math.min(1, this.avance + dt / this.duree);
      if (this.avance === 1) this.surArrivee?.();
    }
    if (!calme) this.horloge += dt;
    if (this.lieu.animer) {
      // Dans un bloc, on baisse les effets pour bien voir les sièges
      const vise = this.vue.type === 'bloc' ? 1 : 0; this.sage += (vise - this.sage) * Math.min(1, dt * 2.5);
      this.lieu.animer(this.horloge, 1 - this.sage * 0.88); this.ciel.intensity = 0.42 + this.sage * 1.1; for (const p of this.projecteurs) p.intensity = 0.16 + this.sage * 0.8;
    }
    if (this.vue.type === 'maquette' && !this.touche && !calme) this.theta += dt * 0.035;
    if (this.toitActuel !== this.toitVise) {
      const s = Math.sign(this.toitVise - this.toitActuel);
      this.toitActuel = borne(this.toitActuel + s * dt * this.toitVitesse, 0, 1);
      this.lieu.toit(doux(this.toitActuel));
    }
    const r = this.lieu.gradins.remplissage;
    if (r.value !== this.pleinVise) {
      r.value = borne(r.value + Math.sign(this.pleinVise - r.value) * dt * (calme ? 100 : 0.42), 0, 1);
      if (r.value === 0) this.lieu.gradins.publicVisible(false);
    }
    const g = this.vue.type === 'place' ? 0 : (this.decalageBas - (this.vue.type === 'maquette' ? this.decalageHaut : 0)) / 2;
    this.glisse = this.arrive ? g : this.glisse + (g - this.glisse) * Math.min(1, dt * 4);
    this.appliquer();
    if (this.camera.position.distanceToSquared(this.detailPos) > 4) {
      this.detailPos.copy(this.camera.position);
      this.lieu.gradins.niveauDeDetail(this.detailPos, this.vue.type === 'maquette' && this.arrive ? 0 : 34);
    }
    this.voute.position.copy(this.camera.position);
    this.rendu.render(this.scene, this.camera);
  }

  ajouter(o: THREE.Object3D) { this.scene.add(o); }
}
