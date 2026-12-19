import * as THREE from 'three';

function toile(l: number, h: number, dessin: (c: CanvasRenderingContext2D) => void, couleur = true) {
  const cv = document.createElement('canvas');
  cv.width = l; cv.height = h;
  dessin(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  if (couleur) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const POLICE = "'Schibsted Grotesk Variable', Arial, sans-serif";

export function hasard(graine: number) {
  let a = graine | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pelouse de 121 x 84 m, lignes réglementaires d'un terrain de 105 x 68 m. */
export function pelouse() {
  const L = 121, H = 84, e = 18;
  return toile(L * e, H * e, (c) => {
    c.scale(e, e);
    c.fillStyle = '#2f7d32'; c.fillRect(0, 0, L, H);
    for (let i = 0; i < 20; i++) { c.fillStyle = i % 2 ? '#3f9a3c' : '#348a35'; c.fillRect(L / 2 - 52.5 + i * 5.25, 8, 5.25, 68); }
    const r = hasard(4);
    for (let i = 0; i < 26000; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,190,.05)' : 'rgba(0,30,0,.07)'; c.fillRect(r() * L, r() * H, 0.25, 0.12); }
    c.translate(L / 2, H / 2);
    c.strokeStyle = c.fillStyle = '#f4f8f0'; c.lineWidth = 0.16;
    c.strokeRect(-52.5, -34, 105, 68);
    c.beginPath(); c.moveTo(0, -34); c.lineTo(0, 34); c.stroke();
    c.beginPath(); c.arc(0, 0, 9.15, 0, 7); c.stroke();
    c.beginPath(); c.arc(0, 0, 0.25, 0, 7); c.fill();
    for (const s of [-1, 1]) {
      c.save(); c.scale(s, 1);
      c.strokeRect(36, -20.16, 16.5, 40.32); c.strokeRect(47, -9.16, 5.5, 18.32);
      c.beginPath(); c.arc(41.5, 0, 0.2, 0, 7); c.fill();
      c.beginPath(); c.arc(41.5, 0, 9.15, Math.PI - 0.927, Math.PI + 0.927); c.stroke();
      for (const t of [-1, 1]) { c.beginPath(); c.arc(52.5, 34 * t, 1, t > 0 ? Math.PI : Math.PI / 2, t > 0 ? Math.PI * 1.5 : Math.PI); c.stroke(); }
      c.restore();
    }
  });
}

/** Parquet de 44 x 32 m, terrain de basket FIBA de 28 x 15 m. */
export function parquet() {
  const L = 44, H = 32, e = 44;
  return toile(L * e, H * e, (c) => {
    c.scale(e, e);
    c.fillStyle = '#26302d'; c.fillRect(0, 0, L, H);
    c.translate(L / 2, H / 2);
    c.fillStyle = '#0c6b3c'; c.fillRect(-16.5, -10, 33, 20);
    const r = hasard(9);
    for (let x = -14; x < 14; x += 1.4) for (let z = -7.5; z < 7.5; z += 0.15) {
      const k = r() * 16;
      c.fillStyle = `rgb(${214 + k},${166 + k},${108 + k})`; c.fillRect(x, z, 1.41, 0.16);
    }
    c.strokeStyle = '#fff'; c.lineWidth = 0.06;
    c.strokeRect(-14, -7.5, 28, 15);
    c.beginPath(); c.moveTo(0, -7.5); c.lineTo(0, 7.5); c.stroke();
    c.beginPath(); c.arc(0, 0, 1.8, 0, 7); c.fillStyle = '#0c6b3c'; c.fill(); c.stroke();
    for (const s of [-1, 1]) {
      c.save(); c.scale(s, 1);
      c.fillStyle = '#0c6b3c'; c.fillRect(8.2, -2.45, 5.8, 4.9); c.strokeRect(8.2, -2.45, 5.8, 4.9);
      c.beginPath(); c.arc(8.2, 0, 1.8, Math.PI / 2, Math.PI * 1.5); c.stroke();
      const a = Math.asin(6.6 / 6.75);
      c.beginPath(); c.moveTo(14, -6.6); c.lineTo(12.425 - 6.75 * Math.cos(a), -6.6);
      c.arc(12.425, 0, 6.75, Math.PI + a, Math.PI - a, true); c.lineTo(14, 6.6); c.stroke();
      c.restore();
    }
  });
}

/** Panneaux métalliques de la façade, comme des écailles. Une tuile couvre 8 x 8 m. */
export function facade() {
  const t = toile(512, 512, (c) => {
    const r = hasard(2);
    c.fillStyle = '#8d857b'; c.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
      const k = r() * 26, X = x * 128 + (y % 2) * 64, g = c.createLinearGradient(0, y * 64, 0, y * 64 + 60);
      g.addColorStop(0, `rgb(${214 + k},${207 + k},${196 + k})`); g.addColorStop(1, `rgb(${176 + k},${168 + k},${157 + k})`);
      c.fillStyle = g;
      for (const dx of [0, -512]) c.fillRect(X + dx + 2, y * 64 + 2, 124, 56);
    }
    c.fillStyle = 'rgba(60,50,40,.16)';
    for (let y = 6; y < 512; y += 8) for (let x = 4; x < 512; x += 8) c.fillRect(x, y, 3, 3);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 8, 1 / 8);
  return t;
}

export function membrane() {
  const t = toile(256, 64, (c) => {
    c.fillStyle = '#d9c6ad'; c.fillRect(0, 0, 256, 64);
    const g = c.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, 'rgba(90,60,35,.5)'); g.addColorStop(0.08, 'rgba(255,245,230,.4)'); g.addColorStop(0.5, 'rgba(120,90,60,.12)'); g.addColorStop(1, 'rgba(90,60,35,.5)');
    c.fillStyle = g; c.fillRect(0, 0, 256, 64);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 6, 1 / 6);
  return t;
}

export function bandeau(texte: string, fond: string, encre: string) {
  const t = toile(2048, 64, (c) => {
    c.fillStyle = fond; c.fillRect(0, 0, 2048, 64);
    c.fillStyle = encre; c.font = `700 40px ${POLICE}`; c.textBaseline = 'middle'; c.textAlign = 'center';
    for (let i = 0; i < 4; i++) c.fillText(texte, 256 + i * 512, 34);
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function ecran(a: string, b: string, sous: string) {
  return toile(1024, 512, (c) => {
    c.fillStyle = '#06281a'; c.fillRect(0, 0, 1024, 512);
    c.textAlign = 'center'; c.fillStyle = '#fff';
    c.font = `700 88px ${POLICE}`; c.fillText(a, 270, 170, 460); c.fillText(b, 754, 170, 460);
    c.font = `800 190px ${POLICE}`; c.fillText('0', 270, 370); c.fillText('0', 754, 370);
    c.fillStyle = '#f7b718'; c.font = `600 50px ${POLICE}`; c.fillText(sous, 512, 465);
  });
}

export function halo() {
  return toile(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.15, 'rgba(255,250,235,.75)'); g.addColorStop(0.45, 'rgba(255,240,210,.14)'); g.addColorStop(1, 'rgba(255,240,210,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
}

/** Lettres formées par les sièges : renvoie vrai si la place (abscisse 0..1, hauteur 0..1) est dans une lettre. */
export function lettres(texte: string, bas: number, haut: number): (u: number, v: number) => boolean {
  const L = 1200, H = 160, cv = document.createElement('canvas');
  cv.width = L; cv.height = H;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = '900 100px Arial, sans-serif';
  const h = (haut - bas) * H, pasL = (L * 0.94) / texte.length;
  [...texte].forEach((ch, i) => {
    const m = c.measureText(ch), accent = ch !== ch.normalize('NFD')[0];
    c.save();
    c.translate(L * 0.03 + pasL * (i + 0.5), H * (1 - bas));
    c.scale(Math.min((pasL * 0.66) / m.width, 2.1), h / (accent ? m.actualBoundingBoxAscent : 72));
    c.fillText(ch, 0, 0);
    c.restore();
  });
  const d = c.getImageData(0, 0, L, H).data;
  return (u, v) => {
    const x = Math.floor(u * L), y = Math.floor((1 - v) * H);
    return x >= 0 && x < L && y >= 0 && y < H && d[(y * L + x) * 4 + 3] > 120;
  };
}
