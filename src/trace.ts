import * as THREE from 'three';

/**
 * Tracé d'une enceinte : un rectangle aux coins arrondis.
 * `d` est la distance vers l'extérieur depuis le premier rang.
 * X suit la longueur du terrain, Z sa largeur.
 */
export interface Trace { sx: number; sz: number; r: number }
export interface Point { x: number; z: number; nx: number; nz: number }

const Q = Math.PI / 2;

export const estVirage = (seg: number) => seg % 2 === 1;

/** Huit segments : côté +Z, virage, côté -X, virage, côté -Z, virage, côté +X, virage. `s` va de gauche à droite vu du terrain. */
export function point(tr: Trace, seg: number, s: number, d: number): Point {
  const R = tr.r + d;
  switch (seg) {
    case 0: return { x: tr.sx * (1 - 2 * s), z: tr.sz + R, nx: 0, nz: 1 };
    case 2: return { x: -tr.sx - R, z: tr.sz * (1 - 2 * s), nx: -1, nz: 0 };
    case 4: return { x: tr.sx * (2 * s - 1), z: -tr.sz - R, nx: 0, nz: -1 };
    case 6: return { x: tr.sx + R, z: tr.sz * (2 * s - 1), nx: 1, nz: 0 };
  }
  const k = (seg - 1) / 2;
  const a = Q * (k + 1 + s);
  const cx = k === 0 || k === 1 ? -tr.sx : tr.sx;
  const cz = k === 0 || k === 3 ? tr.sz : -tr.sz;
  const nx = Math.cos(a), nz = Math.sin(a);
  return { x: cx + R * nx, z: cz + R * nz, nx, nz };
}

export function longueur(tr: Trace, seg: number, d: number): number {
  if (estVirage(seg)) return Q * (tr.r + d);
  return 2 * (seg % 4 === 0 ? tr.sx : tr.sz);
}

export function dedans(tr: Trace, x: number, z: number, d: number): boolean {
  const qx = Math.max(Math.abs(x) - tr.sx, 0), qz = Math.max(Math.abs(z) - tr.sz, 0);
  return Math.hypot(qx, qz) < tr.r + d;
}

export function echantillons(nCote: number, nVirage: number): [number, number][] {
  const out: [number, number][] = [];
  for (let seg = 0; seg < 8; seg++) {
    const n = estVirage(seg) ? nVirage : nCote;
    for (let i = 0; i < n; i++) out.push([seg, i / n]);
  }
  out.push([0, 0]);
  return out;
}

/** Balaye un profil [distance, hauteur] le long d'un contour. Les UV sont en mètres. */
export function balayer(contour: (i: number, d: number) => { x: number; z: number }, n: number, profil: [number, number][]): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [];
  const v = [0];
  for (let j = 1; j < profil.length; j++) v.push(v[j - 1] + Math.hypot(profil[j][0] - profil[j - 1][0], profil[j][1] - profil[j - 1][1]));
  const dm = profil[0][0];
  let u = 0;
  for (let i = 0; i < n - 1; i++) {
    const m0 = contour(i, dm), m1 = contour(i + 1, dm);
    const u1 = u + Math.hypot(m1.x - m0.x, m1.z - m0.z);
    for (let j = 0; j < profil.length - 1; j++) {
      const [d0, y0] = profil[j], [d1, y1] = profil[j + 1];
      const a = contour(i, d0), b = contour(i + 1, d0), c = contour(i + 1, d1), e = contour(i, d1);
      pos.push(a.x, y0, a.z, b.x, y0, b.z, c.x, y1, c.z, a.x, y0, a.z, c.x, y1, c.z, e.x, y1, e.z);
      uv.push(u, v[j], u1, v[j], u1, v[j + 1], u, v[j], u1, v[j + 1], u, v[j + 1]);
    }
    u = u1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export function balayerTrace(tr: Trace, profil: [number, number][], nCote = 1, nVirage = 14) {
  const e = echantillons(nCote, nVirage);
  return balayer((i, d) => point(tr, e[i][0], e[i][1], d), e.length, profil);
}

export function balayerEllipse(a: number, b: number, profil: [number, number][], n = 120) {
  return balayer((i, d) => {
    const t = (i / n) * Math.PI * 2;
    return { x: (a + d) * Math.cos(t), z: (b + d) * Math.sin(t) };
  }, n + 1, profil);
}
