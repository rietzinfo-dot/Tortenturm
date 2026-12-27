// Zuckerwürfel und Sterne lösen sich von den verbundenen Feldern der Torte und fliegen im Bogen zum Spieler
import { verbindungen } from './regeln.js';
export const FALL = 950, JUBEL = 1550; // erst fällt das Tortenteil, dann kommen Wort und Ton, erst danach fliegen die Stücke
const TAKT = 150, DAUER = 700;
const warte = ms => new Promise(f => setTimeout(f, ms));
export const ruhig = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
// Alle Stücke der Verbindungen: Würfel in derselben Reihenfolge wie in der Hand, Sterne danach. platz = [Schicht, x, Höhe 0..1]
export function stuecke(torte) {
  const w = [], s = [];
  for (const v of verbindungen(torte)) for (const { e, s: q } of v.kette) for (let i = 0; i < q.s + q.w; i++) (i < q.s ? s : w).push({ f: i < q.s ? 's' : v.f, platz: [e, q.x + q.b / 2, (i + 1) / (q.s + q.w + 1)] });
  return [...w.map((q, nr) => ({ ...q, nr })), ...s.map((q, nr) => ({ ...q, nr }))];
}
export const flugzeit = (n, vorher = 0) => ruhig() ? 0 : FALL + vorher + (n ? (n - 1) * TAKT + DAUER + 80 : 0);
// von(stück) und nach(stück) geben {x, y, g} auf dem Bildschirm (g = Größe), gilt() = false bricht ab
export async function fliege(eltern, liste, { bild, von, nach, gelandet, gilt, vorher = 0 }) {
  if (ruhig()) { liste.forEach(gelandet); return; }
  await warte(FALL + vorher);
  await Promise.all(liste.map(async (q, i) => {
    await warte(i * TAKT); if (!gilt()) return;
    const a = von(q), b = nach(q), d = document.createElement('div'); d.className = 'flieger'; d.innerHTML = bild(q.f); d.setAttribute('aria-hidden', 'true');
    d.style.width = d.style.height = b.g + 'px'; eltern.append(d);
    const mx = (a.x + b.x) / 2 + (i % 2 ? 50 : -50), my = Math.min(a.y, b.y) - 70, n = 14; // Scheitel des Bogens
    d.animate(Array.from({ length: n + 1 }, (_, k) => { const t = k / n, u = 1 - t, x = u * u * a.x + 2 * u * t * mx + t * t * b.x, y = u * u * a.y + 2 * u * t * my + t * t * b.y, g = u * a.g / b.g + t + Math.sin(Math.PI * t) * .7; return { transform: `translate(${x - b.g / 2}px,${y - b.g / 2}px) scale(${g}) rotate(${360 * t}deg)` }; }), { duration: DAUER, easing: 'cubic-bezier(.4,.1,.6,1)', fill: 'both' });
    await warte(DAUER); d.remove(); if (gilt()) gelandet(q);
  }));
}
