import qrcode from 'qrcode-generator';
import type { Bloc, Siege } from './gradins.ts';
import type { Lieu } from './lieux.ts';
import { heureTexte } from './soleil.ts';

export const francs = (n: number) => `${String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0')}\u00a0F\u00a0CFA`;

/** Dessine le billet. Le QR code rouvre la vue depuis cette place. */
export function dessinerBillet(cv: HTMLCanvasElement, l: Lieu, b: Bloc, s: Siege, expo: string, lien: string) {
  const L = 1600, H = 660, X = 1150, c = cv.getContext('2d')!;
  cv.width = L; cv.height = H;
  const police = (g: number, t: number) => { c.font = `${g} ${t}px 'Schibsted Grotesk Variable', Arial, sans-serif`; };
  const encre = '#10261c', doux = '#5d6f66';

  c.beginPath(); c.roundRect(0, 0, L, H, 36); c.fillStyle = '#fff'; c.fill();
  c.save(); c.clip();
  c.fillStyle = b.cat.teinte; c.fillRect(0, 0, 26, H);
  c.restore();
  c.save(); c.globalCompositeOperation = 'destination-out';
  for (const y of [0, H]) { c.beginPath(); c.arc(X, y, 30, 0, 7); c.fill(); }
  c.restore();
  c.strokeStyle = '#cfd8d3'; c.lineWidth = 4; c.setLineDash([4, 16]); c.lineCap = 'round';
  c.beginPath(); c.moveTo(X, 52); c.lineTo(X, H - 48); c.stroke(); c.setLineDash([]);

  c.textBaseline = 'alphabetic'; c.fillStyle = doux; police(500, 34); c.fillText(l.nom, 90, 104);
  c.fillStyle = encre; police(800, 104); c.fillText(l.affiche, 84, 222, 1000);
  c.fillStyle = encre; police(500, 40); c.fillText(`${l.jourTexte}, ${heureTexte(l.coup)}`, 90, 292);

  const cases: [string, string][] = [['Bloc', String(b.num)], ['Rang', String(s.rang)], ['Place', String(s.place)]];
  cases.forEach(([t, v], i) => {
    const x = 90 + i * 215;
    c.fillStyle = doux; police(500, 32); c.fillText(t, x, 396);
    c.fillStyle = encre; police(800, 84); c.fillText(v, x - 3, 476);
  });
  c.fillStyle = encre; police(600, 34); c.fillText(b.tribune, 90, 566, 480);
  c.fillStyle = doux; police(500, 34);
  c.fillText(l.pleinAir ? expo : b.cat.nom, 90, 612);
  c.textAlign = 'right'; c.fillStyle = encre; police(700, 48); c.fillText(francs(b.cat.prix), X - 60, 474); c.textAlign = 'left';

  const qr = qrcode(0, 'M'); qr.addData(lien); qr.make();
  const n = qr.getModuleCount(), T = 330, q = T / n, x0 = X + (L - X - T) / 2, y0 = 92;
  c.fillStyle = encre;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) c.fillRect(x0 + x * q, y0 + y * q, q + 0.5, q + 0.5);
  c.textAlign = 'center'; police(600, 32); c.fillText('Scanne pour voir', X + (L - X) / 2, 490); c.fillText('depuis ta place', X + (L - X) / 2, 530);
  c.fillStyle = '#c0222f'; police(600, 28); c.fillText('Démo, sans valeur', X + (L - X) / 2, 596);
  c.textAlign = 'left';
}
