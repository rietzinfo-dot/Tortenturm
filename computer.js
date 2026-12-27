// Entscheidet für die Computergegner. Nutzt nur, was auch ein Mensch am Tisch sehen kann.
import * as R from './regeln.js';

const WERT = [1.5, 2.6, 3.8]; // ungefährer Wert eines vollen Bronze-, Silber-, Goldglases
const glasWert = (p, g) => WERT[g] * (p.glas[g].length + 1) / R.PLATZ[g] + (p.glas[g].length + 1 === R.PLATZ[g] ? 2 : 0);
const plaetze = (p, f) => [0, 1, 2].filter(g => R.passt(p, g, f));
const bestes = (l, f) => l.reduce((a, b) => f(b) > f(a) ? b : a);

export function teilWert(p, i, d) {
  const torte = [...p.torte, { t: p.offen[i], d }]; let w = R.goldAuf([torte.at(-1)]) * 1.2;
  const glas = p.glas.map(g => g.slice());
  for (const k of R.verbindungen(torte)) {
    w += k.s * 1.6 + (k.kette.length - 1) * .15;
    for (let n = 0; n < k.w; n++) {
      const g = [2, 1, 0].find(q => glas[q].length < R.PLATZ[q] && !glas[q].includes(k.f));
      if (g === undefined) w += .3; else { glas[g].push(k.f); w += .8; }
    }
  }
  return w;
}
const besteFarbe = (p, blau) => {
  const l = [0, 1, 2, 3, 4].filter(f => !blau || R.passtBlau(p, f));
  return bestes(l, f => Math.max(0, ...plaetze(p, f).map(g => glasWert(p, g))) + Math.random() * .01);
};

// Gibt den nächsten Zug für Spieler p zurück oder null, wenn er gerade nichts zu tun hat
export function naechsterZug(z, p, schlau = 1, zufall = Math.random) {
  if (z.phase === 'ende') return null;
  if (z.phase === 'aufbau') return p.hand.length ? { a: 'rein', f: p.hand[0], g: [0, 1, 2].find(g => !p.glas[g].length) } : null;
  if (z.spieler[z.dran] !== p) return null;
  if (!p.gelegt) {
    const l = p.offen.flatMap((_, i) => [{ a: 'wahl', i, d: 0 }, { a: 'wahl', i, d: 1 }]);
    return zufall() > schlau ? l[Math.floor(zufall() * l.length)] : bestes(l, m => teilWert(p, m.i, m.d));
  }
  if (p.wurf) return { a: 'wuerfeln' };
  if (p.trost) return { a: 'trost', f: besteFarbe(p, false) };
  const bunt = p.hand.filter(f => f !== R.GOLD), gold = p.hand.length - bunt.length;
  if (bunt.length) {
    const f = bestes([...new Set(bunt)], q => -plaetze(p, q).length), l = plaetze(p, f); // wer am wenigsten Platz hat, zuerst
    return { a: 'rein', f, g: !l.length ? 3 : zufall() > schlau ? l[Math.floor(zufall() * l.length)] : bestes(l, g => glasWert(p, g)) };
  }
  if (p.frei) return { a: 'nimm', f: besteFarbe(p, p.nurBlau) };
  const leer = [2, 1, 0].find(g => R.voll(p, g));
  if (leer !== undefined && (!gold || z.phase === 'gold')) return { a: 'leeren', g: leer };
  if (p.gruen.length >= 3 && (!gold || z.phase === 'gold') && [0, 1, 2].some(g => !R.voll(p, g))) return { a: 'tauschen' };
  if (gold) return { a: 'rein', f: R.GOLD, g: bestes(plaetze(p, R.GOLD), g => glasWert(p, g)) };
  return null;
}
