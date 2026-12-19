import * as THREE from 'three';
import { fusion } from './gradins.ts';
import { halo, hasard } from './textures.ts';

export const metal = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.7, ...o });
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export type Barre = [THREE.Vector3, THREE.Vector3, number];

/** Objets qui s'effacent ensemble quand on ouvre la maquette. */
export class Voile {
  private mats: THREE.Material[] = [];
  private objets: THREE.Object3D[] = [];
  add(o: THREE.Object3D) {
    this.objets.push(o);
    o.traverse((x) => {
      const m = (x as THREE.Mesh).material as THREE.Material | undefined;
      if (m && !this.mats.includes(m)) { m.userData.op ??= m.opacity; m.userData.transparent = m.transparent; this.mats.push(m); }
    });
  }
  regler(k: number, lever: number) {
    for (const o of this.objets) { o.visible = k > 0.01; o.position.y = (1 - k) * lever; }
    for (const m of this.mats) {
      m.opacity = m.userData.op * k;
      const t = m.userData.transparent || k < 0.999;
      if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; }
    }
  }
}

const tmp = new THREE.Object3D(), axeY = V(0, 1, 0);

/** Barres de charpente : une seule géométrie, une instance par barre. */
export function charpente(barres: Barre[], mat: THREE.Material) {
  const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), mat, barres.length), dir = V(0, 0, 0);
  barres.forEach(([a, b, r], i) => {
    dir.subVectors(b, a);
    const l = dir.length();
    tmp.position.addVectors(a, b).multiplyScalar(0.5);
    tmp.quaternion.setFromUnitVectors(axeY, dir.normalize());
    tmp.scale.set(r, l, r);
    tmp.updateMatrix();
    m.setMatrixAt(i, tmp.matrix);
  });
  tmp.scale.set(1, 1, 1);
  m.computeBoundingSphere();
  return m;
}

export function halos(pts: THREE.Vector3[], taille: number) {
  return new THREE.Points(new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.PointsMaterial({ map: halo(), size: taille, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#fff4dd', fog: false }));
}

export function joueurs(positions: [number, number][], rayonBallon: number, maillots: [string, string], amplitude: number) {
  const n = positions.length, c = new THREE.Color();
  const bras = (s: number) => new THREE.CapsuleGeometry(0.055, 0.5, 4, 8).rotateZ(s * 0.28).translate(s * 0.28, 1.2, 0);
  const jambe = (s: number) => new THREE.CylinderGeometry(0.1, 0.06, 0.86, 8).rotateX(s * -0.28).translate(s * 0.09, 0.43, s * 0.1);
  const corps = new THREE.InstancedMesh(fusion([new THREE.CapsuleGeometry(0.17, 0.36, 4, 10).scale(1.15, 1, 0.75).translate(0, 1.22, 0), bras(1), bras(-1)]), metal({}), n);
  const jambes = new THREE.InstancedMesh(fusion([jambe(1), jambe(-1), new THREE.CylinderGeometry(0.18, 0.21, 0.3, 10).translate(0, 0.84, 0)]), metal({}), n);
  const tetes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.115, 12, 9).translate(0, 1.74, 0), metal({ color: '#3a2318' }), n);
  positions.forEach((_, i) => { c.set(maillots[i < n / 2 ? 0 : 1]); corps.setColorAt(i, c); jambes.setColorAt(i, c); });
  const groupe = new THREE.Group(), tous = [corps, jambes, tetes];
  for (const m of tous) { m.frustumCulled = false; groupe.add(m); }
  const ballon = new THREE.Mesh(new THREE.SphereGeometry(rayonBallon, 16, 12), metal({ color: amplitude > 2 ? '#ffffff' : '#d9681d' }));
  groupe.add(ballon);
  const ou = (i: number, t: number): [number, number] => {
    const [x, z] = positions[i];
    return [x + Math.sin(t * 0.31 + i * 1.7) * amplitude + Math.sin(t * 0.13) * amplitude * 1.4, z + Math.cos(t * 0.27 + i * 2.3) * amplitude * 0.8];
  };
  const bouger = (t: number) => {
    positions.forEach((_, i) => {
      const [x, z] = ou(i, t), [x1, z1] = ou(i, t + 0.1);
      tmp.position.set(x, Math.abs(Math.sin(t * 6 + i)) * 0.05, z);
      tmp.rotation.set(0, Math.atan2(x1 - x, z1 - z), 0);
      tmp.updateMatrix();
      for (const m of tous) m.setMatrixAt(i, tmp.matrix);
    });
    for (const m of tous) m.instanceMatrix.needsUpdate = true;
    const passe = t / 1.8, k = Math.floor(passe), f = Math.min((passe - k) * 1.5, 1), e = f * f * (3 - 2 * f);
    const de = ou((k * 7) % n, t), vers = ou(((k + 1) * 7) % n, t);
    ballon.position.set(de[0] + (vers[0] - de[0]) * e, rayonBallon + Math.sin(e * Math.PI) * amplitude, de[1] + (vers[1] - de[1]) * e + 0.4);
  };
  bouger(0);
  return { groupe, bouger };
}

export const matEsplanade = metal({ color: '#d3bfa3', roughness: 1 });
export function esplanade(rayon: number, graine: number, ellipse: number) {
  const g = new THREE.Group();
  const sol = new THREE.Mesh(new THREE.CircleGeometry(rayon, 80).rotateX(-Math.PI / 2).scale(1, 1, ellipse), matEsplanade);
  sol.position.y = -0.1; sol.receiveShadow = true;
  const r = hasard(graine), n = 220, c = new THREE.Color();
  const cimes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), metal({ roughness: 1, flatShading: true }), n);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = rayon * (1.08 + r() * 1.3), t = 1.8 + r() * 3;
    tmp.position.set(Math.cos(a) * d, t * 0.75, Math.sin(a) * d * 0.92);
    tmp.rotation.set(0, r() * 6, 0); tmp.scale.set(t, t * 0.85, t); tmp.updateMatrix();
    cimes.setMatrixAt(i, tmp.matrix);
    cimes.setColorAt(i, c.setHSL(0.24 + r() * 0.08, 0.32, 0.24 + r() * 0.1));
  }
  tmp.scale.set(1, 1, 1);
  cimes.castShadow = true;
  g.add(sol, cimes);
  return g;
}
