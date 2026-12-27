// Zuckerwürfel und Sterne lösen sich von den verbundenen Feldern der Torte und fliegen im Bogen zum Spieler
import { verbindungen } from './regeln.js';
export const FALL = 950, JUBEL = 1550; // erst fällt das Tortenteil, dann kommen Wort und Ton, erst danach fliegen die Stücke
const TAKT = 150, DAUER = 700, STERNTAKT = 420, STERNDAUER = 1500;
const sternStart = w => w ? (w - 1) * TAKT + 450 : 0; // Sterne kommen nach den Würfeln und einzeln, damit jeder sie sieht
const warte = ms => new Promise(f => setTimeout(f, ms));
export const ruhig = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
// Alle Stücke der Verbindungen: Würfel in derselben Reihenfolge wie in der Hand, Sterne danach. platz = [Schicht, x, Höhe 0..1]
export function stuecke(torte) {
  const w = [], s = [];
  for (const v of verbindungen(torte)) for (const { e, s: q } of v.kette) for (let i = 0; i < q.s + q.w; i++) (i < q.s ? s : w).push({ f: i < q.s ? 's' : v.f, platz: [e, q.x + q.b / 2, (i + 1) / (q.s + q.w + 1)] });
  return [...w.map((q, nr) => ({ ...q, nr })), ...s.map((q, nr) => ({ ...q, nr }))];
}
export const flugzeit = (w, s = 0, vorher = 0) => ruhig() ? 0 : FALL + vorher + Math.max(w ? (w - 1) * TAKT + DAUER + 80 : 0, s ? sternStart(w) + (s - 1) * STERNTAKT + STERNDAUER + 80 : 0);
const flieger = (eltern, html, g, art) => { const d = document.createElement('div'); d.className = art; d.innerHTML = html; d.setAttribute('aria-hidden', 'true'); d.style.width = d.style.height = g + 'px'; eltern.append(d); return d; };
// Ein Stern steigt groß auf, leuchtet kurz in der Mitte und fliegt dann zur Karte des Spielers
export async function sternflug(eltern, html, a, b, nr = 0, art = 'flieger') {
  if (ruhig()) return;
  const d = flieger(eltern, html, b.g, art), auf = 74 / b.g, m = { x: innerWidth / 2 + (nr % 3 - 1) * 26, y: Math.max(b.y + 110, a.y - 70) }, bei = (p, s, w) => `translate(${p.x - b.g / 2}px,${p.y - b.g / 2}px) scale(${s}) rotate(${w}deg)`;
  d.animate([{ transform: bei(a, a.g / b.g, 0), easing: 'cubic-bezier(.2,.8,.3,1)' }, { transform: bei(m, auf, 200), offset: .36 }, { transform: bei(m, auf * 1.12, 216), offset: .5 }, { transform: bei(m, auf, 224), offset: .62, easing: 'cubic-bezier(.5,0,.7,1)' }, { transform: bei(b, 1, 360) }], { duration: STERNDAUER, fill: 'both' });
  await warte(STERNDAUER); d.remove();
}
// Ein Stein hüpft im Bogen von einer Stelle zur anderen (Hand → Glas, Farbwahl → Hand, Tauschglas → Mitte)
export async function hopp(eltern, html, a, b, dauer = 520, hoch = 60) {
  const d = flieger(eltern, html, b.g, 'huepfer'), n = 12, my = Math.min(a.y, b.y) - hoch;
  d.animate(Array.from({ length: n + 1 }, (_, k) => { const t = k / n, u = 1 - t; return { transform: `translate(${u * u * a.x + 2 * u * t * (a.x + b.x) / 2 + t * t * b.x - b.g / 2}px,${u * u * a.y + 2 * u * t * my + t * t * b.y - b.g / 2}px) scale(${u * a.g / b.g + t + Math.sin(Math.PI * t) * .35})` }; }), { duration: dauer, easing: 'ease-in-out', fill: 'both' });
  await warte(dauer); d.remove();
}
// von(stück) und nach(stück) geben {x, y, g} auf dem Bildschirm (g = Größe), gilt() = false bricht ab
export async function fliege(eltern, liste, { bild, von, nach, gelandet, gilt, vorher = 0 }) {
  if (ruhig()) { liste.forEach(gelandet); return; }
  await warte(FALL + vorher);
  await Promise.all(liste.map(async (q, i) => {
    const stern = q.f === 's', w = liste.length - liste.filter(k => k.f === 's').length;
    await warte(stern ? sternStart(w) + q.nr * STERNTAKT : i * TAKT); if (!gilt()) return;
    if (stern) { await sternflug(eltern, bild('s'), von(q), nach(q), q.nr); if (gilt()) gelandet(q); return; }
    const a = von(q), b = nach(q), d = flieger(eltern, bild(q.f), b.g, 'flieger');
    const mx = (a.x + b.x) / 2 + (i % 2 ? 50 : -50), my = Math.min(a.y, b.y) - 70, n = 14; // Scheitel des Bogens
    d.animate(Array.from({ length: n + 1 }, (_, k) => { const t = k / n, u = 1 - t, x = u * u * a.x + 2 * u * t * mx + t * t * b.x, y = u * u * a.y + 2 * u * t * my + t * t * b.y, g = u * a.g / b.g + t + Math.sin(Math.PI * t) * .7; return { transform: `translate(${x - b.g / 2}px,${y - b.g / 2}px) scale(${g}) rotate(${360 * t}deg)` }; }), { duration: DAUER, easing: 'cubic-bezier(.4,.1,.6,1)', fill: 'both' });
    await warte(DAUER); d.remove(); if (gilt()) gelandet(q);
  }));
}
