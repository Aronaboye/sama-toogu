import * as THREE from 'three';
import { halo } from './textures.ts';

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
