import assert from 'node:assert/strict';
import { test } from 'node:test';
import { auSoleil, direction, exposition, heureTexte, soleil, type Ouverture } from '../src/soleil.ts';
import { dedans, longueur, point, type Trace } from '../src/trace.ts';

const LAT = 14.7323, LON = -17.201, AXE = 350.5;
const trace: Trace = { sx: 46.5, sz: 28, r: 14 };
const toit: Ouverture = { trace, d: 2, y: 38 };
const dir = (h: number) => direction(soleil('2027-04-03', h, LAT, LON), AXE);

test('à midi solaire, le soleil culmine à 90° - latitude + déclinaison', () => {
  // Équinoxe : déclinaison proche de 0, midi solaire vers 13 h 16 TU à Dakar
  const s = soleil('2027-03-20', 13.27, LAT, LON);
  assert.ok(Math.abs(s.altitude - (90 - LAT)) < 0.6, `altitude ${s.altitude}`);
  assert.ok(Math.abs(s.azimut - 180) < 4, `azimut ${s.azimut}`);
});

test("à l'équinoxe, le soleil se couche plein ouest, douze heures après son lever", () => {
  let lever = 0, coucher = 0;
  for (let h = 4; h < 22; h += 1 / 60) {
    const a = soleil('2027-03-20', h, LAT, LON).altitude, b = soleil('2027-03-20', h + 1 / 60, LAT, LON).altitude;
    if (a < 0 && b >= 0) lever = h;
    if (a >= 0 && b < 0) coucher = h;
  }
  assert.ok(Math.abs(coucher - lever - 12) < 0.1);
  assert.ok(Math.abs(soleil('2027-03-20', coucher, LAT, LON).azimut - 270) < 1.5);
});

test('en fin de journée, le soleil est du côté ouest du stade (-Z)', () => assert.ok(dir(17)[2] < -0.5));

test("la tribune ouest est à l'ombre, la tribune est au soleil à 17 h", () => {
  assert.equal(auSoleil([0, 6, -50], dir(17), toit), false);
  assert.equal(auSoleil([0, 6, 50], dir(17), toit), true);
  assert.equal(exposition([0, 6, -50], toit, dir, 17, 19).texte, "À l'ombre tout le match");
  assert.match(exposition([0, 6, 50], toit, dir, 17, 19).texte, /^Au soleil/);
});

test('personne au soleil la nuit', () => assert.equal(auSoleil([0, 0, 0], dir(21), toit), false));

test('le tracé est continu et chaque rang est à la bonne distance', () => {
  for (const d of [0, 10, 40]) for (let seg = 0; seg < 8; seg++) {
    const fin = point(trace, seg, 1, d), suite = point(trace, (seg + 1) % 8, 0, d);
    assert.ok(Math.hypot(fin.x - suite.x, fin.z - suite.z) < 1e-9, `segment ${seg}`);
    const m = point(trace, seg, 0.5, d);
    assert.ok(dedans(trace, m.x, m.z, d + 0.01) && !dedans(trace, m.x, m.z, d - 0.01));
    assert.ok(longueur(trace, seg, d) > 0);
  }
});

test('heures en français', () => { assert.equal(heureTexte(17), '17 h'); assert.equal(heureTexte(18 + 1 / 12), '18 h 05'); });
