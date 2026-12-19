import * as THREE from 'three';
import { charpente, metal, V, type Barre } from './decor.ts';
import { fusion, peaux, tissus, type Siege } from './gradins.ts';
import { hasard } from './textures.ts';

/** Scène côté -X, avancée vers le milieu du terrain. */
export const SCENE = { x: -49, avant: -41.5, pointe: -12 };
/** Place debout, tout près de l'avancée. */
export const FOSSE: Siege = { rang: 1, place: 1, x: -25, y: 0.62, z: 8, nx: 1, nz: 0, libre: true };

const TEINTES = ['#0fae57', '#ffc933', '#e8323f', '#fff1d6'].map((c) => new THREE.Color(c));
const temps = { value: 0 };

/** Grand écran : rosace et barres qui battent au rythme du sabar. */
function ecranVivant(l: number, h: number, graine: number) {
  return new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, toneMapped: false, uniforms: { t: temps, asp: { value: l / h }, s: { value: graine } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float t, asp, s; varying vec2 v;
      float bruit(float x){ return fract(sin(x * 91.7 + s) * 4375.5); }
      void main(){
        if (!gl_FrontFacing) { gl_FragColor = vec4(.012, .012, .014, 1.); return; }
        vec2 p = (v - .5) * vec2(asp, 1.); float r = length(p), a = atan(p.y, p.x), coup = pow(1. - fract(t * 1.9), 3.);
        vec3 vert = vec3(.01, .42, .15), or = vec3(1., .55, .04), rouge = vec3(.8, .03, .05);
        vec3 c = mix(vert, vec3(.0, .05, .03), smoothstep(.0, 1.2, r)) * .5;
        for (float i = 0.; i < 5.; i++) {
          float R = .09 + i * .1 + .03 * sin(a * (6. + i * 2.) + t * (mod(i, 2.) * 2. - 1.) * .9) + coup * .02;
          c = mix(c, mod(i, 3.) < .5 ? or : mod(i, 3.) < 1.5 ? rouge : vec3(1., .85, .6), smoothstep(.022, .012, abs(r - R)));
        }
        float n = floor(v.x * 40.), b = .05 + .2 * bruit(n + floor(t * 7.6) * 3.) * (.5 + coup);
        if (v.y < b && fract(v.x * 40.) > .22) c = mix(rouge, or, v.y / .22) * 1.2;
        c *= .86 + .14 * sin(v.y * 900.);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
}

/** Un faisceau part de `o`, vise autour de `base` et se balance. */
interface Feu { o: THREE.Vector3; base: THREE.Vector3; phase: number; ampleur: number }

export class Concert {
  groupe = new THREE.Group();
  private feux: Feu[] = [];
  private faisceaux: THREE.InstancedMesh;
  private lampes: THREE.SpotLight[] = [];
  private tmp = new THREE.Object3D();
  private force = { value: 1 };

  constructor(places: Siege[]) {
    const g = this.groupe, noir = metal({ color: '#101113', roughness: 0.6 }), acier = metal({ color: '#5b6066', roughness: 0.5 });
    const boite = (m: THREE.Material, l: number, h: number, p: number, x: number, y: number, z: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), m); b.position.set(x, y, z); g.add(b); return b; };
    const { x, avant, pointe } = SCENE, trait = new THREE.MeshBasicMaterial({ color: '#ffd36b', toneMapped: false });

    // Plancher de protection sur la pelouse
    boite(metal({ color: '#26282b', roughness: 0.9 }), 112, 0.1, 76, 0, 0.08, 0);
    boite(noir, 15, 2, 38, x, 1, 0);
    const L = pointe - avant;
    boite(noir, L, 1.7, 4, avant + L / 2, 0.85, 0); boite(noir, 4, 1.7, 15, pointe, 0.85, 0);
    for (const s of [-1, 1]) {
      boite(trait, L - 2, 0.12, 0.08, avant + L / 2 - 1, 1.62, s * 2.02); boite(trait, 4.1, 0.12, 0.08, pointe, 1.62, s * 7.5);
      boite(trait, 0.08, 0.12, 17, avant + 0.02, 1.9, s * 10.5);
    }
    boite(trait, 0.08, 0.12, 15, pointe + 2.02, 1.62, 0);
    // Chevrons lumineux sur l'avancée
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const b = boite(trait, 0.16, 0.03, 2, avant + 2 + i * 2.9, 1.72, s * 0.8); b.rotation.y = s * 0.75; }
    // Sabars
    const bois = metal({ color: '#7a4526' }), peau = metal({ color: '#efe2c8' });
    for (let i = 0; i < 7; i++) {
      const h = 0.8 + (i % 3) * 0.25, t = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, h, 18), bois), d = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.03, 18), peau);
      t.position.set(x + 1 + Math.abs(i - 3) * 0.5, 2 + h / 2, (i - 3) * 1.5); d.position.copy(t.position).y += h / 2 + 0.02; g.add(t, d);
    }

    // Écrans et charpente
    for (const [l, h, y, z, r] of [[26, 13, 10.5, 0, 0], [10, 11, 9.2, 20.5, 0.28], [10, 11, 9.2, -20.5, -0.28]]) {
      const e = ecranVivant(l, h, z + 3); e.position.set(x - 5 + Math.abs(z) * 0.06, y, z); e.rotation.y = Math.PI / 2 + r; g.add(e);
    }
    const barres: Barre[] = [], H = 19.5;
    for (const z of [-27, 27]) for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]]) barres.push([V(avant - 3 + dx, 0, z + dz), V(avant - 3 + dx, H, z + dz), 0.09]);
    for (const X of [avant - 3.6, avant - 2.4, x - 5.5]) for (const Y of [H, H - 1.2]) barres.push([V(X, Y, -28), V(X, Y, 28), 0.09]);
    for (let z = -28; z < 28; z += 2) barres.push([V(avant - 2.4, H, z), V(avant - 2.4, H - 1.2, z + 1), 0.05], [V(avant - 2.4, H - 1.2, z + 1), V(avant - 2.4, H, z + 2), 0.05]);
    for (let z = -28; z <= 28; z += 7) barres.push([V(x - 5.5, H, z), V(avant - 2.4, H, z), 0.08]);
    g.add(charpente(barres, acier));
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) boite(noir, 1.1, 0.95, 2, avant - 1.2 + i * 0.07 - (i * i) * 0.02, 16.6 - i, s * 29.5);
    // Régie
    boite(noir, 6, 2.4, 8, 31, 1.2, 0); boite(acier, 7, 0.15, 9, 31, 5, 0);
    g.add(charpente([-1, 1].flatMap((a) => [-1, 1].map((b): Barre => [V(31 + a * 3.2, 0, b * 4.2), V(31 + a * 3.2, 5, b * 4.2), 0.08])), acier));

    g.add(this.foule(), this.telephones(places));

    // Faisceaux
    for (let i = 0; i < 22; i++) { const z = -27 + (i * 54) / 21; this.feux.push({ o: V(avant - 2.4, H - 1.3, z), base: V(0.62, i % 2 ? 0.62 : -0.22, z * 0.018), phase: i * 0.55, ampleur: 0.3 }); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; this.feux.push({ o: V(Math.cos(a) * 50, 34, Math.sin(a) * 33), base: V(-Math.cos(a) * 0.6, -1, -Math.sin(a) * 0.6), phase: i * 1.7, ampleur: 0.35 }); }
    const cone = new THREE.CylinderGeometry(0.14, 2.1, 1, 14, 1, true).translate(0, -0.5, 0);
    this.faisceaux = new THREE.InstancedMesh(cone, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, uniforms: { force: this.force },
      vertexShader: `varying float k, f; varying vec3 c;
        void main(){ vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.);
          vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * vec3(normal.x, 0., normal.z));
          k = uv.y; f = abs(dot(n, normalize(p.xyz))); c = instanceColor; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform float force; varying float k, f; varying vec3 c;
        void main(){ gl_FragColor = vec4(c * pow(k, 1.8) * f * f * .5 * force, 1.);
          #include <colorspace_fragment>
        }`,
    }), this.feux.length);
    this.faisceaux.frustumCulled = false;
    this.feux.forEach((_, i) => this.faisceaux.setColorAt(i, TEINTES[i % 4]));
    g.add(this.faisceaux);

    // Lumière de scène sur la foule et les tribunes
    for (const [c, z, puissance] of [['#ffb638', -24, 5200], ['#17c46a', 0, 4200], ['#ff3848', 24, 5200]] as [string, number, number][]) {
      const s = new THREE.SpotLight(c, puissance, 220, 0.75, 0.9, 1.45); s.position.set(avant - 2, 21, z); this.lampes.push(s); g.add(s, s.target);
    }
    this.animer(0);
  }

  /** Public debout sur la pelouse, tourné vers la scène. */
  private foule() {
    const al = hasard(21), pts: [number, number][] = [];
    for (let x = -39; x < 46; x += 0.92) for (let z = -33; z < 33; z += 0.82) {
      const X = x + al() * 0.6, Z = z + al() * 0.55;
      const avancee = X < -8.6 && Math.abs(Z) < (X > -15.5 ? 9 : 3.4), regie = X > 26 && X < 36 && Math.abs(Z) < 6, coin = Math.hypot(Math.max(Math.abs(X) - 36, 0), Math.max(Math.abs(Z) - 24, 0)) > 10;
      if (avancee || regie || coin || al() < 0.12 + Math.max(0, X) * 0.006 || Math.hypot(X - FOSSE.x, Z - FOSSE.z) < 0.75) continue;
      pts.push([X, Z]);
    }
    const corps = fusion([new THREE.CapsuleGeometry(0.19, 0.62, 4, 10).scale(1.15, 1, 0.75).translate(0, 1.02, 0), new THREE.CylinderGeometry(0.05, 0.06, 0.14, 8).translate(0, 1.52, 0)]);
    const bras = fusion([corps, ...[-1, 1].map((s) => new THREE.CapsuleGeometry(0.045, 0.5, 2, 6).rotateZ(-s * 0.22).translate(s * 0.27, 1.75, 0.05))]);
    const tete = new THREE.SphereGeometry(0.115, 10, 8).scale(1, 1.18, 1).translate(0, 1.68, 0);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
    mat.onBeforeCompile = (s) => {
      s.uniforms.uT = temps;
      s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = fract(sin(dot(instanceMatrix[3].xz, vec2(12.98, 78.23))) * 43758.5);
        transformed.y += abs(sin(uT * 5.97 + ph * 1.1)) * .13 * step(.25, ph); transformed.x += sin(uT * 1.5 + ph * 6.28) * .04 * transformed.y;`);
    };
    const brasLeves = ([x, z]: [number, number], i: number) => i % 4 === 0 && Math.hypot(x - FOSSE.x, z - FOSSE.z) > 2.6;
    const g = new THREE.Group(), leve = pts.filter(brasLeves), calme = pts.filter((p, i) => !brasLeves(p, i)), c = new THREE.Color();
    for (const [liste, geo] of [[leve, bras], [calme, corps], [pts, tete]] as [[number, number][], THREE.BufferGeometry][]) {
      const m = new THREE.InstancedMesh(geo, mat, liste.length); m.frustumCulled = false;
      liste.forEach(([x, z], i) => {
        const e = 0.94 + (Math.abs(Math.sin(x * 91 + z * 57)) * 0.12);
        this.tmp.position.set(x, 0.1, z); this.tmp.rotation.set(0, -Math.PI / 2 + Math.sin(x * 7 + z) * 0.25, 0); this.tmp.scale.setScalar(e); this.tmp.updateMatrix();
        m.setMatrixAt(i, this.tmp.matrix); m.setColorAt(i, c.set(geo === tete ? peaux[i % peaux.length] : tissus[Math.floor(al() * tissus.length)]));
      });
      g.add(m);
    }
    this.tmp.scale.setScalar(1); this.tmp.rotation.set(0, 0, 0);
    return g;
  }

  /** Téléphones levés dans les tribunes et la fosse : des points qui scintillent. */
  private telephones(places: Siege[]) {
    const al = hasard(8), p: number[] = [], ph: number[] = [];
    for (const s of places) if (al() < 0.085) { p.push(s.x, s.y + 1.35, s.z); ph.push(al()); }
    for (let i = 0; i < 700; i++) { const x = -8 + al() * 48, z = (al() - 0.5) * 60; p.push(x, 2.15, z); ph.push(al()); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('ph', new THREE.Float32BufferAttribute(ph, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { t: temps },
      vertexShader: `attribute float ph; uniform float t; varying float f;
        void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); f = .35 + .65 * pow(.5 + .5 * sin(t * (1. + ph * 2.) + ph * 40.), 2.);
          gl_PointSize = clamp(620. / -p.z, 2.2, 13.); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying float f; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .95, .84) * f * pow(max(1. - r, 0.), 1.6), 1.); }`,
    }));
    m.frustumCulled = false; return m;
  }

  animer(t: number, force = 1) {
    temps.value = t; this.force.value = force;
    const bas = new THREE.Vector3(0, -1, 0), d = new THREE.Vector3(), coup = Math.pow(1 - ((t * 0.95) % 1), 2);
    this.feux.forEach((f, i) => {
      d.copy(f.base); d.y += Math.sin(t * 0.8 + f.phase) * f.ampleur; d.z += Math.sin(t * 0.6 + f.phase * 1.4) * f.ampleur; d.normalize();
      this.tmp.position.copy(f.o); this.tmp.quaternion.setFromUnitVectors(bas, d); this.tmp.scale.set(1, i < 22 ? 95 : 42, 1); this.tmp.updateMatrix();
      this.faisceaux.setMatrixAt(i, this.tmp.matrix);
    });
    this.tmp.quaternion.identity(); this.tmp.scale.setScalar(1);
    this.faisceaux.instanceMatrix.needsUpdate = true;
    this.lampes.forEach((l, i) => { l.target.position.set(15 + Math.sin(t * 0.5 + i * 2) * 22, 4 + i * 2, Math.sin(t * 0.7 + i * 2.1) * 42); l.intensity = 4200 * force * (0.75 + coup * 0.5); });
  }
}
