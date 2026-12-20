// Reine Spielregeln, ohne Bildschirm und ohne Netz.
// Jedes Handy rechnet aus Startwert + Zuglisten aller Spieler denselben Spielstand aus.

export const FARBEN = ['Blau', 'Rosa', 'Grün', 'Lila', 'Orange'];
export const GOLD = 5;
export const BREITE = 46;            // Rasterbreite eines Tortenteils
export const PLATZ = [3, 4, 5];      // Würfel je blauem Glas
export const RUNDEN = 7;
export const WUERFEL = ['1 Zuckerwürfel', '2 Zuckerwürfel', '1 goldener Zuckerwürfel', '1 Stern', '2 Sterne', '1 Bronze-Chip'];
export const CHIPNAME = ['Bronze', 'Silber', 'Gold'];

export function zufall(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function mischen(liste, r) {
  const l = liste.slice();
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}

// Teil: { streifen:[{f,x,b,w,s}], gold:[x] }  w = Zuckerwürfel, s = Sterne
function baueTeil(r, art, goldAnzahl) {
  const breit = () => 8 + Math.floor(r() * 3);
  const muster = { A: 'BBMMS', B: 'BBMSS', C: 'BBMMM', D: 'BMMMS', T: 'MMMMM' }[art].split('');
  const farben = mischen([0, 1, 2, 3, 4], r);
  const arten = mischen(muster, r);
  let sternFrei = art === 'C' ? 0 : 1;
  const st = arten.map((m, i) => {
    const o = { f: farben[i], b: m === 'B' ? breit() : m === 'M' ? 6 : 3, w: 0, s: 0 };
    if (m === 'M') o.w = 1;
    if (m === 'S') { if (sternFrei && r() < 0.65) { o.w = 1; o.s = 1; sternFrei = 0; } else o.w = 2; }
    return o;
  });
  if (art === 'T') { const o = st[Math.floor(r() * 5)]; o.w = 0; o.s = 1; }
  // Teigränder: außen mindestens 3, der Rest verteilt sich zufällig
  const luecke = [3, 0, 0, 0, 0, 3];
  let rest = BREITE - 6 - st.reduce((a, o) => a + o.b, 0);
  const goldPlatz = [];
  for (let i = 0; i < goldAnzahl && rest >= 1; i++) {
    const k = r() < 0.5 ? 0 : 5;
    const ziel = goldPlatz.includes(k) ? 5 - k : k;
    luecke[ziel] += 1; rest -= 1; goldPlatz.push(ziel);
  }
  while (rest > 0) { luecke[Math.floor(r() * 6)]++; rest--; }
  let x = 0; const gold = [];
  for (let i = 0; i < 6; i++) {
    if (goldPlatz.includes(i)) gold.push(x + luecke[i] / 2);
    x += luecke[i];
    if (i < 5) { st[i].x = x; x += st[i].b; }
  }
  return { streifen: st, gold };
}
const teileZufall = zufall(24122026);
export const TEILE = Array.from({ length: 40 }, (_, i) =>
  baueTeil(teileZufall, 'ABCD'[i % 4], i % 4 === 2 ? 1 : (i % 8 === 3 ? 1 : 0)));
export const STARTTEILE = Array.from({ length: 4 }, () => {
  const t = baueTeil(teileZufall, 'T', 1);
  t.start = mischen([0, 1, 2, 3, 4], teileZufall).slice(0, 3);
  return t;
});

export function gedreht(teil, d) {
  if (!d) return teil;
  return {
    streifen: teil.streifen.map(s => ({ ...s, x: BREITE - s.x - s.b })).reverse(),
    gold: teil.gold.map(x => BREITE - x)
  };
}
export const lage = (e) => gedreht(e.start ? STARTTEILE[e.t] : TEILE[e.t], e.d);

// Verbindungen des obersten Teils: jede Farbe kommt je Teil genau einmal vor
export function verbindungen(torte) {
  const oben = torte.length - 1, erg = [];
  for (const s of lage(torte[oben]).streifen) {
    const kette = [{ e: oben, s }];
    let cur = s;
    for (let e = oben - 1; e >= 0; e--) {
      const u = lage(torte[e]).streifen.find(q => q.f === cur.f);
      if (!(Math.min(cur.x + cur.b, u.x + u.b) > Math.max(cur.x, u.x))) break; // Ecke an Ecke zählt nicht
      kette.push({ e, s: u }); cur = u;
    }
    if (kette.length > 1) erg.push({
      f: s.f, kette,
      w: kette.reduce((a, k) => a + k.s.w, 0), s: kette.reduce((a, k) => a + k.s.s, 0)
    });
  }
  return erg;
}
export const goldAuf = torte => torte.reduce((a, e) => a + lage(e).gold.length, 0);

export function neuesSpiel(start) {
  const r = zufall(start.seed);
  const stapel = mischen(TEILE.map((_, i) => i), r);
  const st = mischen([0, 1, 2, 3], r);
  const haelfte = (a, b) => Array.from({ length: 22 }, (_, i) => i < 11 ? a : b);
  const z = {
    phase: 'aufbau', runde: 1, dran: 0, ereignisse: [],
    chips: [mischen(haelfte(1, 2), r), mischen(haelfte(2, 3), r),
      mischen(Array.from({ length: 22 }, (_, i) => i < 7 ? 2 : i < 15 ? 3 : 4), r)],
    wuerfe: Array.from({ length: 200 }, () => Math.floor(r() * 6)), wurfNr: 0,
    spieler: start.reihe.map((id, i) => {
      const t = stapel.splice(0, RUNDEN);
      return {
        id, torte: [{ t: st[i], d: 0, start: true }], offen: t.slice(0, 2), stapel: t.slice(2),
        glas: [[], [], []], gruen: [], hand: STARTTEILE[st[i]].start.slice(),
        frei: 0, nurBlau: false, trost: false, wurf: false, gelegt: false, wahl: null, sterne: 0, chips: []
      };
    })
  };
  return z;
}

export const voll = (p, g) => p.glas[g].length >= PLATZ[g];
export const passt = (p, g, f) => !voll(p, g) && (f === GOLD || !p.glas[g].includes(f));
export const passtBlau = (p, f) => [0, 1, 2].some(g => passt(p, g, f));
const istDran = (z, p) => (z.phase === 'legen' || z.phase === 'gold') && z.spieler[z.dran] === p;

function chip(z, p, art) {
  const w = z.chips[art].pop();
  if (w === undefined) return;
  p.chips.push({ art, w });
  z.ereignisse.push({ typ: 'chip', id: p.id, art });
}
function weiter(z) {
  for (;;) {
    if (z.phase === 'aufbau') {
      if (z.spieler.some(p => p.hand.length)) return;
      z.phase = 'wahl';
    }
    if (z.phase === 'wahl') {
      if (z.spieler.some(p => !p.wahl)) return;
      z.phase = 'legen'; z.dran = 0;
      return;
    }
    if (z.phase === 'ende') return;
    const p = z.spieler[z.dran];
    if (!p.gelegt || p.hand.length || p.frei || p.trost || p.wurf || p.gruen.length >= 3 || [0, 1, 2].some(g => voll(p, g))) return;
    z.dran++;
    if (z.dran < z.spieler.length) { if (z.phase === 'gold') goldNehmen(z); continue; }
    if (z.phase === 'gold') { z.phase = 'ende'; z.ereignisse.push({ typ: 'ende' }); return; }
    if (z.runde === RUNDEN) {
      z.phase = 'gold'; z.dran = 0; z.ereignisse.push({ typ: 'goldphase' }); goldNehmen(z); continue;
    }
    // Übriges Teil nach links weitergeben, dann nachziehen
    const rest = z.spieler.map(q => q.offen[0]);
    const n = z.spieler.length;
    z.spieler.forEach((q, i) => {
      q.offen = [rest[(i + n - 1) % n]];
      if (q.stapel.length) q.offen.push(q.stapel.shift());
      q.wahl = null; q.gelegt = false;
    });
    z.runde++; z.dran = 0; z.phase = 'wahl';
    z.ereignisse.push({ typ: 'runde', n: z.runde });
  }
}
function goldNehmen(z) {
  const p = z.spieler[z.dran], n = goldAuf(p.torte);
  p.hand = Array(n).fill(GOLD);
  z.ereignisse.push({ typ: 'gold', id: p.id, n });
}

// Führt einen Zug aus. false = Zug ist (noch) nicht erlaubt, Spielstand bleibt unverändert.
export function zug(z, id, a) {
  const p = z.spieler.find(q => q.id === id);
  if (!p) return false;
  const ok = schritt(z, p, a);
  if (ok) weiter(z);
  return ok;
}
function schritt(z, p, a) {
  if (z.phase === 'aufbau') {
    const i = p.hand.indexOf(a.f);
    if (a.a !== 'rein' || i < 0 || !(a.g >= 0 && a.g < 3) || p.glas[a.g].length) return false;
    p.hand.splice(i, 1); p.glas[a.g].push(a.f); return true;
  }
  if (a.a === 'wahl') {
    if (z.phase !== 'wahl' || p.wahl || !(a.i >= 0 && a.i < p.offen.length)) return false;
    p.wahl = { i: a.i, d: a.d ? 1 : 0 }; return true;
  }
  if (!istDran(z, p)) return false;
  if (a.a === 'legen') {
    if (p.gelegt) return false;
    const t = p.offen.splice(p.wahl.i, 1)[0];
    p.torte.push({ t, d: p.wahl.d }); p.gelegt = true;
    const v = verbindungen(p.torte);
    let sterne = 0;
    for (const k of v) { for (let i = 0; i < k.w; i++) p.hand.push(k.f); sterne += k.s; }
    p.sterne += sterne;
    if (!p.hand.length && !sterne) p.trost = true;
    z.ereignisse.push({ typ: 'gelegt', id: p.id, w: p.hand.slice(), s: sterne });
    return true;
  }
  if (!p.gelegt) return false;
  switch (a.a) {
    case 'rein': {
      const i = p.hand.indexOf(a.f);
      if (i < 0) return false;
      if (a.g === 3) {
        if (a.f === GOLD || passtBlau(p, a.f)) return false;
        p.gruen.push(a.f);
      } else {
        if (!(a.g >= 0 && a.g < 3) || !passt(p, a.g, a.f)) return false;
        p.glas[a.g].push(a.f);
      }
      p.hand.splice(i, 1); return true;
    }
    case 'nimm':
      if (!p.frei || p.hand.some(f => f !== GOLD) || !(a.f >= 0 && a.f < GOLD)) return false;
      if (p.nurBlau && !passtBlau(p, a.f)) return false;
      p.frei--; p.nurBlau = false; p.hand.unshift(a.f); return true;
    case 'trost':
      if (!p.trost || !(a.f >= 0 && a.f < GOLD)) return false;
      p.trost = false; p.gruen.push(a.f); return true;
    case 'leeren': {
      const fertig = !p.hand.length || (z.phase === 'gold' && p.hand.every(f => f === GOLD));
      if (!fertig || p.frei || p.trost || p.wurf || !(a.g >= 0 && a.g < 3) || !voll(p, a.g)) return false;
      p.glas[a.g] = []; chip(z, p, a.g); if (a.g === 2) p.wurf = true;
      return true;
    }
    case 'tauschen': {
      const fertig = !p.hand.length || (z.phase === 'gold' && p.hand.every(f => f === GOLD));
      if (!fertig || p.frei || p.trost || p.wurf || p.gruen.length < 3 || [0, 1, 2].every(g => voll(p, g))) return false;
      p.gruen.splice(0, 3); p.frei = 1; p.nurBlau = true; return true;
    }
    case 'wuerfeln': {
      if (!p.wurf) return false;
      p.wurf = false;
      const w = z.wuerfe[z.wurfNr++ % z.wuerfe.length];
      z.ereignisse.push({ typ: 'wurf', id: p.id, w });
      if (w < 2) p.frei = w + 1;
      else if (w === 2) p.hand.push(GOLD);
      else if (w < 5) p.sterne += w - 2;
      else chip(z, p, 0);
      return true;
    }
  }
  return false;
}

// Spielt alle Zuglisten ab. Die Reihenfolge, in der Nachrichten ankommen, ist egal.
export function nachspielen(start, listen) {
  const z = neuesSpiel(start), pos = {};
  let bewegt = true;
  while (bewegt) {
    bewegt = false;
    for (const id of start.reihe) {
      const l = listen[id] || [];
      pos[id] ??= 0;
      while (pos[id] < l.length && zug(z, id, l[pos[id]])) { pos[id]++; bewegt = true; }
    }
  }
  z.pos = pos;
  return z;
}
export function punkte(p, bisArt = 2) {
  return p.sterne + p.chips.filter(c => c.art <= bisArt).reduce((a, c) => a + c.w, 0);
}
