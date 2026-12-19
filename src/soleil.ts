import { dedans, type Trace } from './trace.ts';

const RAD = Math.PI / 180;

/** Position du soleil (formules simplifiées de l'almanach, précision d'environ un degré). Dakar est à l'heure UTC. */
export function soleil(jour: string, heure: number, lat: number, lon: number): { altitude: number; azimut: number } {
  const j = (Date.parse(`${jour}T00:00:00Z`) / 86400000) + heure / 24 - 10957.5;
  const L = (280.46 + 0.9856474 * j) % 360;
  const g = ((357.528 + 0.9856003 * j) % 360) * RAD;
  const l = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const eps = (23.439 - 0.0000004 * j) * RAD;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(l), Math.cos(l));
  const dec = Math.asin(Math.sin(eps) * Math.sin(l));
  const gmst = (280.46062 + 360.98564737 * j) % 360;
  const ah = (gmst + lon) * RAD - ra;
  const f = lat * RAD;
  const alt = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(ah));
  const az = Math.atan2(-Math.sin(ah), Math.tan(dec) * Math.cos(f) - Math.sin(f) * Math.cos(ah));
  return { altitude: alt / RAD, azimut: (az / RAD + 360) % 360 };
}

/** Direction vers le soleil dans le repère du lieu. `axe` est l'azimut de +X ; +Z est 90° plus à l'est. */
export function direction(s: { altitude: number; azimut: number }, axe: number): [number, number, number] {
  const a = (s.azimut - axe) * RAD, h = s.altitude * RAD;
  return [Math.cos(a) * Math.cos(h), Math.sin(h), Math.sin(a) * Math.cos(h)];
}

export interface Ouverture { trace: Trace; d: number; y: number }

/** Une place est au soleil si le rayon vers le soleil sort par l'ouverture du toit. */
export function auSoleil(p: [number, number, number], dir: [number, number, number], o: Ouverture): boolean {
  if (dir[1] < 0.01) return false;
  const k = (o.y - p[1]) / dir[1];
  return dedans(o.trace, p[0] + dir[0] * k, p[2] + dir[2] * k, o.d);
}

export function heureTexte(h: number): string {
  const m = Math.round(h * 60);
  return `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`;
}

export interface Expo { debut: boolean; fin: boolean; minutes: number; texte: string }

/** Exposition d'une place sur la durée du match, par pas de 5 minutes. */
export function exposition(p: [number, number, number], o: Ouverture, dirA: (h: number) => [number, number, number], debut: number, fin: number): Expo {
  const pas: [number, boolean][] = [];
  for (let m = 0; m <= (fin - debut) * 60 + 0.01; m += 5) pas.push([debut + m / 60, auSoleil(p, dirA(debut + m / 60), o)]);
  const minutes = pas.filter((x) => x[1]).length * 5;
  const a = pas[0][1], b = pas[pas.length - 1][1];
  const texte = minutes === 0 ? "À l'ombre tout le match"
    : minutes === pas.length * 5 ? 'Au soleil tout le match'
    : a ? `Au soleil jusqu'à ${heureTexte(pas.find((x) => !x[1])![0])}`
    : `À l'ombre jusqu'à ${heureTexte(pas.find((x) => x[1])![0])}`;
  return { debut: a, fin: b, minutes, texte };
}
