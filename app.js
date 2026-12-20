import * as R from './regeln.js';
import { Netz, neuerCode } from './netz.js';
import { Anruf } from './anruf.js';
import { Szene, maleTeil, TON } from './szene.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const lies = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const merke = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privates Fenster */ } };

let netz, szene, anruf, ich, code, z = null, spielKey = '', gesehen = 0, fokusKey = '';
let auswahl = { key: '', i: null, d: [0, 0] }, handWahl = 0, ersterEsser = null, auswertung = 0, auswertungLaeuft = false;

// ---------- Einstieg ----------
function startseite() {
  code = location.hash.slice(1).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const alt = code && lies('tt-' + code);
  if (alt) return beitreten(alt.name, alt.id, alt.chef);
  $('start').innerHTML = `<div><h1>Tortenturm</h1><p>${code ? 'Du bist eingeladen. Wie heißt du?' : 'Wie heißt du?'}</p>
    <form><input id="name" maxlength="14" autocomplete="off" placeholder="Dein Name" aria-label="Dein Name" required value="${esc(lies('tt-name') || '')}">
    <button class="gross">${code ? 'Mitspielen' : 'Neues Spiel'}</button></form></div>`;
  $('start').querySelector('form').onsubmit = e => {
    e.preventDefault(); const name = $('name').value.trim(); if (!name) return;
    const chef = !code; if (chef) { code = neuerCode(); history.replaceState(null, '', '#' + code); }
    merke('tt-name', name); beitreten(name, neuerCode().slice(0, 8), chef);
  };
}
async function beitreten(name, id, chef) {
  ich = id; merke('tt-' + code, { name, id, chef });
  netz = new Netz(code, ich, aktualisieren);
  const doc = lies('tt-stand-' + code); if (doc) netz.doc = doc;
  netz.doc.spieler[ich] ??= { name, chef, n: 0, seed: 0, log: [] };
  netz.dabei = true;
  aktualisieren();
  anruf = new Anruf(netz, () => kopf()); window.__anruf = anruf;
  await netz.verbinden();
  anrufen();
  navigator.wakeLock?.request('screen').catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); });
}
function warteraum() {
  kopf();
  const alle = Object.entries(netz.doc.spieler), da = alle.filter(([id]) => netz.online(id)).slice(0, 4);
  const chef = netz.doc.spieler[ich].chef, st = netz.doc.start;
  let h = '<div><h1>Tortenturm</h1>';
  if (st) { // Spiel läuft, dieses Gerät gehört noch zu keinem Spieler
    h += '<p>Das Spiel läuft schon. Wer bist du?</p><ul class="leute">' + st.reihe.map(id =>
      `<li><button type="button" data-als="${id}" ${netz.online(id) ? 'disabled' : ''}><b>${esc(netz.doc.spieler[id]?.name || '?')}</b><span>${netz.online(id) ? 'spielt gerade' : 'weiterspielen'}</span></button></li>`).join('') + '</ul>';
  } else {
    if (!da.some(([id]) => id === ersterEsser)) ersterEsser = da[0][0];
    h += `<p>${chef ? 'Schick den Link an deine Mitspieler. Sobald alle da sind, kann es losgehen.' : 'Du bist dabei. Gleich geht es los.'}</p>`;
    if (chef) h += '<button class="gross zweit" id="teilen" type="button">Link verschicken</button><p style="margin:14px 0 8px"><b>Wer hat zuletzt ein Stück Torte gegessen?</b><br>Antippen, diese Person fängt an.</p>';
    h += '<ul class="leute">' + da.map(([id, s]) => `<li><button type="button" data-esser="${id}" class="${chef && id === ersterEsser ? 'an' : ''}" ${chef ? '' : 'disabled'}><b>${esc(s.name)}${id === ich ? ' (du)' : ''}</b><span>${chef && id === ersterEsser ? 'fängt an' : 'ist da'}</span></button></li>`).join('') + '</ul>';
    if (chef) h += `<button class="gross" id="los" type="button" ${da.length < 2 ? 'disabled' : ''}>${da.length < 2 ? 'Warte auf Mitspieler' : `Spiel mit ${da.length} Personen starten`}</button>`;
  }
  if (!netz.verbunden) h += '<p class="klein">Verbindung wird aufgebaut …</p>';
  h += '</div>';
  if ($('start').dataset.h === h) return;
  $('start').dataset.h = h; $('start').innerHTML = h; $('start').hidden = false;
  $('start').querySelectorAll('[data-esser]').forEach(b => b.onclick = () => { ersterEsser = b.dataset.esser; warteraum(); });
  $('start').querySelectorAll('[data-als]').forEach(b => b.onclick = () => { const s = netz.doc.spieler[b.dataset.als]; merke('tt-' + code, { name: s.name, id: b.dataset.als, chef: s.chef }); location.reload(); });
  if ($('teilen')) $('teilen').onclick = async () => {
    const url = location.href;
    try { if (navigator.share) return await navigator.share({ title: 'Tortenturm', text: 'Spiel mit mir Tortenturm!', url }); await navigator.clipboard.writeText(url); $('teilen').textContent = 'Link ist kopiert'; }
    catch (e) { if (e.name !== 'AbortError') prompt('Diesen Link verschicken:', url); }
  };
  if ($('los')) $('los').onclick = () => starten(da.map(d => d[0]), ersterEsser);
}
function starten(reihe, erster) {
  const k = reihe.indexOf(erster), n = (netz.doc.start?.n || 0) + 1;
  netz.doc.start = { n, seed: crypto.getRandomValues(new Uint32Array(1))[0], reihe: [...reihe.slice(k), ...reihe.slice(0, k)] };
  aktualisieren(); netz.senden();
}

// ---------- Spielstand ----------
const name = id => netz.doc.spieler[id]?.name || '?';
function aktualisieren() {
  const { start, spieler } = netz.doc;
  if (!start || !start.reihe.includes(ich)) { z = null; return warteraum(); }
  const key = start.n + '-' + start.seed;
  const mein = spieler[ich];
  if (mein.n !== start.n || mein.seed !== start.seed) { Object.assign(mein, { n: start.n, seed: start.seed, log: [] }); netz.senden(); }
  merke('tt-stand-' + code, netz.doc);
  const listen = {};
  for (const id of start.reihe) { const s = spieler[id]; listen[id] = s && s.n === start.n && s.seed === start.seed ? s.log : []; }
  z = R.nachspielen(start, listen);
  $('start').hidden = true; $('start').dataset.h = '';
  const neu = key !== spielKey;
  if (neu) { spielKey = key; gesehen = z.ereignisse.length; fokusKey = ''; auswertung = 0; auswertungLaeuft = false; }
  if (!szene) { szene = new Szene($('buehne'), $('app')); szene.beiModus = modusGeaendert; window.__szene = szene; }
  const fertig = z.phase === 'ende' && auswertung >= 4;
  szene.zeige(z.spieler.map(p => ({ id: p.id, name: name(p.id), torte: p.torte, krone: fertig && sieger().includes(p.id) })), neu);
  for (; gesehen < z.ereignisse.length; gesehen++) melde(z.ereignisse[gesehen]);
  const aktiv = z.phase === 'legen' || z.phase === 'gold' ? z.spieler[z.dran].id : z.phase === 'ende' ? null : ich;
  const fk = z.phase + z.runde + aktiv;
  if (fk !== fokusKey) {
    const warIch = fokusKey.endsWith(ich); fokusKey = fk; handWahl = 0;
    // kurz stehen lassen, damit man das Aufleuchten der letzten Torte noch sieht
    setTimeout(() => szene.schaue(aktiv), neu ? 0 : 1300);
    if (aktiv === ich && !warIch && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(60);
  }
  if (z.phase === 'ende' && !auswertungLaeuft) {
    auswertungLaeuft = true;
    const t = () => { auswertung++; aktualisieren(); if (auswertung < 4) setTimeout(t, 1700); }; setTimeout(t, 1500);
  }
  kopf(); brett();
}
function tu(a) {
  const log = netz.doc.spieler[ich].log; log.push(a);
  const { start, spieler } = netz.doc, l = {};
  for (const id of start.reihe) { const s = spieler[id]; l[id] = s && s.n === start.n && s.seed === start.seed ? s.log : []; }
  if (R.nachspielen(start, l).pos[ich] !== log.length) { log.pop(); return false; }
  aktualisieren(); netz.senden(); return true;
}
function melde(e) {
  const du = e.id === ich, n = e.id && (du ? 'Du' : name(e.id)), v = (a, b) => du ? a : b;
  let t = '';
  if (e.typ === 'gelegt') {
    const teile = []; if (e.w.length) teile.push(e.w.length + (e.w.length === 1 ? ' Zuckerwürfel' : ' Zuckerwürfel')); if (e.s) teile.push(e.s + (e.s === 1 ? ' Stern' : ' Sterne'));
    t = teile.length ? `${n} ${v('bekommst', 'bekommt')} ${teile.join(' und ')}` : `Nichts verbunden: Trostwürfel für ${du ? 'dich' : n}`;
    szene.schaue(e.id);
  } else if (e.typ === 'chip') t = `${n} ${v('bekommst', 'bekommt')} einen ${['Bronze', 'Silber', 'Gold'][e.art]}-Chip`;
  else if (e.typ === 'wurf') t = `${n} ${v('würfelst', 'würfelt')}: ${R.WUERFEL[e.w]}`;
  else if (e.typ === 'runde') t = `Runde ${e.n} von ${R.RUNDEN}`;
  else if (e.typ === 'goldphase') t = 'Alle Torten sind fertig. Jetzt kommen die goldenen Zuckerwürfel!';
  else if (e.typ === 'gold') t = `${n} ${v('hast', 'hat')} ${e.n || 'keine'} goldene${e.n === 1 ? 'n' : ''} Zuckerwürfel auf der Torte`;
  if (!t) return;
  schlange.push(t); if (!meldungLaeuft) naechsteMeldung();
}
// immer nur eine Meldung, damit die oberste Tortenschicht frei bleibt
const schlange = []; let meldungLaeuft = false;
function naechsteMeldung() {
  const t = schlange.shift(); meldungLaeuft = t !== undefined; if (!meldungLaeuft) return;
  const d = document.createElement('div'); d.className = 'meldung'; d.textContent = t; $('meldungen').append(d);
  setTimeout(() => { d.remove(); naechsteMeldung(); }, schlange.length ? 1300 : 2200);
}

// ---------- Anzeige ----------
const wuerfelBild = f => `<svg class="w" viewBox="-12 -12 24 24" role="img" aria-label="${f === R.GOLD ? 'Gold' : R.FARBEN[f]}"><path d="M10 0 5 8.7H-5L-10 0-5-8.7H5Z" fill="${TON[f]}" stroke="#5a2b22" stroke-width="1.6" stroke-linejoin="round"/><path d="M-5.5-5 1-6-2 0Z" fill="#fff" opacity=".6"/></svg>`;
// Karten oben: Gesicht, Name, Punkte. Die Karten bleiben stehen, sonst würde das Video flackern.
let kartenIds = '';
function kopf() {
  const ids = z ? z.spieler.map(p => p.id) : Object.keys(netz.doc.spieler).filter(id => netz.online(id)).slice(0, 4);
  if (ids.join() !== kartenIds) {
    kartenIds = ids.join(); $('oben').replaceChildren(...ids.map(id => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'sp'; b.dataset.id = id;
      b.innerHTML = '<div class="gesicht"><em></em></div><div class="info"><b></b><span class="pkt"></span></div>';
      if (anruf) b.firstChild.prepend(anruf.element(id));
      b.onclick = () => { if (z) szene.schaue(id); }; return b;
    }));
  }
  ids.forEach((id, i) => {
    const b = $('oben').children[i], p = z?.spieler[i], on = netz.online(id);
    if (anruf && !b.querySelector('video')) b.firstChild.prepend(anruf.element(id));
    const dran = p && ((z.phase === 'legen' || z.phase === 'gold') ? z.dran === i : z.phase === 'wahl' ? !p.wahl : z.phase === 'aufbau' && p.hand.length > 0);
    b.classList.toggle('dran', !!dran); b.classList.toggle('weg', !on);
    b.querySelector('b').textContent = name(id);
    b.querySelector('.pkt').innerHTML = !p ? '' : `★${p.sterne} ` + [0, 1, 2].map(a => { const k = p.chips.filter(q => q.art === a).length; return k ? `<i style="color:${['#a5501f', '#66727c', '#946a00'][a]}">●${k}</i>` : ''; }).join(' ');
    const st = anruf ? anruf.status(id) : 'aus', v = b.querySelector('video');
    b.querySelector('em').textContent = !on ? 'offline' : st === 'sucht' ? 'verbindet …' : st === 'ton' ? 'nur Ton' : st === 'aus' ? 'kein Video' : v && !v.videoWidth ? 'nur Ton' : '';
  });
  document.body.classList.toggle('anruf', !!anruf?.an);
  $('mikro').textContent = anruf?.stumm ? 'Mikro ist aus' : 'Mikro an'; $('mikro').hidden = !anruf?.an;
  $('telefon').textContent = anruf?.an ? 'Auflegen' : 'Video an';
}
async function anrufen() {
  if (!await anruf.starten()) hinweis('Kamera und Mikrofon sind gesperrt. Bitte im Browser erlauben und „Auflegen“, dann „Video an“ tippen.');
}
function hinweis(t) { const d = document.createElement('div'); d.className = 'meldung'; d.textContent = t; $('meldungen').append(d); setTimeout(() => d.remove(), 7000); }
$('mikro').onclick = () => anruf?.stummschalten();
$('telefon').onclick = () => { if (anruf?.an) anruf.beenden(); else if (anruf) anrufen(); };
function glaeser(p, meins) {
  const f = p.hand[handWahl];
  const legbar = g => meins && f !== undefined && !p.trost && (z.phase === 'aufbau' ? !p.glas[g]?.length && g < 3 : g < 3 ? R.passt(p, g, f) : f !== R.GOLD && !R.passtBlau(p, f));
  const ruhe = meins && p.gelegt && !p.frei && !p.trost && !p.wurf && (!p.hand.length || (z.phase === 'gold' && p.hand.every(q => q === R.GOLD)));
  let h = '<div class="glaeser">';
  for (let g = 0; g < 3; g++) {
    const leer = ruhe && R.voll(p, g);
    h += `<button type="button" class="glas ${legbar(g) || leer ? 'geht' : ''}" data-g="${g}" ${leer ? 'data-leer' : ''}><div class="in">${p.glas[g].map(q => `<i>${wuerfelBild(q)}</i>`).join('')}${'<i class="leer"></i>'.repeat(R.PLATZ[g] - p.glas[g].length)}</div>${leer ? 'Leeren!' : R.CHIPNAME[g] + '<br>' + ['1–2', '2–3', '2–4'][g]}</button>`;
  }
  const tausch = ruhe && p.gruen.length >= 3 && [0, 1, 2].some(g => !R.voll(p, g));
  h += `<button type="button" class="glas tausch ${legbar(3) || tausch ? 'geht' : ''}" data-g="3" ${tausch ? 'data-tausch' : ''}><div class="in">${p.gruen.map(q => `<i>${wuerfelBild(q)}</i>`).join('')}</div>${tausch ? 'Tauschen!' : '3 gegen 1<br>tauschen'}</button></div>`;
  return h;
}
const farbwahl = (p, blau) => '<div class="reihe">' + R.FARBEN.map((n, f) => `<button type="button" class="zw" data-nimm="${f}" aria-label="${n}" ${blau && !R.passtBlau(p, f) ? 'disabled' : ''}>${wuerfelBild(f)}</button>`).join('') + '</div>';

function brett() {
  const p = z.spieler.find(q => q.id === ich), el = $('brett');
  let h = '', teile = [];
  const handReihe = () => '<div class="reihe">' + p.hand.map((f, i) => `<button type="button" class="zw ${i === handWahl ? 'an' : ''}" data-hand="${i}">${wuerfelBild(f)}</button>`).join('') + '</div>';
  if (handWahl >= p.hand.length) handWahl = 0;
  const fehlt = q => z.spieler.filter(q).map(s => esc(name(s.id))).join(' und ');
  if (z.phase === 'aufbau') {
    h = p.hand.length ? '<h2>Lege in jedes blaue Glas einen Zuckerwürfel</h2>' + handReihe() : `<h2>Warte auf ${fehlt(s => s.hand.length)}</h2>`;
    h += glaeser(p, true);
  } else if (z.phase === 'wahl') {
    const key = spielKey + z.runde; if (auswahl.key !== key) auswahl = { key, i: p.offen.length === 1 ? 0 : null, d: [0, 0] };
    if (p.wahl) { auswahl.i = p.wahl.i; auswahl.d[p.wahl.i] = p.wahl.d; }
    h = `<h2>${p.wahl ? `Gewählt. Warte auf ${fehlt(s => !s.wahl)}` : `Runde ${z.runde} von ${R.RUNDEN}: ${p.offen.length > 1 ? 'Wähle ein Tortenteil' : 'Dein letztes Tortenteil'}`}</h2>`;
    p.offen.forEach((t, i) => {
      teile.push({ t, d: auswahl.d[i] });
      h += `<div class="teil"><button type="button" class="karte ${auswahl.i === i ? 'an' : ''}" data-teil="${i}" aria-label="Tortenteil ${i + 1}"><canvas width="690" height="114"></canvas></button>${p.wahl ? '' : `<button type="button" class="drehen" data-dreh="${i}">Drehen</button>`}</div>`;
    });
    if (!p.wahl) h += `<button type="button" class="gross" id="nehmen" ${auswahl.i === null ? 'disabled' : ''}>Dieses Teil nehmen</button>`;
    h += glaeser(p, false);
  } else if (z.phase === 'ende') h = tabelle();
  else {
    const a = z.spieler[z.dran];
    if (a !== p) {
      h = `<h2>${esc(name(a.id))} ist dran</h2>`;
      if (p.wahl && !p.gelegt) { teile.push({ t: p.offen[p.wahl.i], d: p.wahl.d }); h += '<p class="klein" style="margin:0 0 5px">Dein gewähltes Teil:</p><div class="teil"><div class="karte"><canvas width="690" height="114"></canvas></div></div>'; }
      h += glaeser(a, false) + `<p class="klein">Das sind die Gläser von ${esc(name(a.id))}.</p>`;
    } else if (!p.gelegt) {
      teile.push({ t: p.offen[p.wahl.i], d: p.wahl.d });
      h = '<h2>Du bist dran!</h2><div class="teil"><div class="karte"><canvas width="690" height="114"></canvas></div></div><button type="button" class="gross" id="legen">Auf die Torte setzen</button>' + glaeser(p, false);
    } else if (p.wurf) h = '<h2>Gold! Du darfst würfeln.</h2><button type="button" class="gross" id="wuerfeln">Würfeln</button>' + glaeser(p, false);
    else if (p.trost) h = '<h2>Nichts verbunden. Nimm dir einen Trostwürfel fürs grüne Glas.</h2>' + farbwahl(p, false) + glaeser(p, false);
    else if (p.frei && !p.hand.some(f => f !== R.GOLD)) h = `<h2>Such dir ${p.frei === 2 ? 'zwei Farben' : 'eine Farbe'} aus</h2>` + farbwahl(p, p.nurBlau) + glaeser(p, false);
    else if (p.hand.length) h = `<h2>${p.hand[handWahl] === R.GOLD && [0, 1, 2].every(g => R.voll(p, g)) ? 'Leere zuerst ein volles Glas' : 'Lege deine Zuckerwürfel in die Gläser'}</h2>` + handReihe() + glaeser(p, true);
    else h = `<h2>${[0, 1, 2].some(g => R.voll(p, g)) ? 'Ein Glas ist voll. Tippe es an!' : 'Tausche 3 Würfel gegen einen neuen'}</h2>` + glaeser(p, true);
  }
  if (p.chips.length && z.phase !== 'ende') h += `<p class="klein">Deine Chips (nur du siehst sie): ${p.chips.map(c => R.CHIPNAME[c.art] + ' ' + c.w).join(', ')}</p>`;
  el.innerHTML = h;
  el.querySelectorAll('.teil canvas').forEach((c, i) => maleTeil(c, R.gedreht(R.TEILE[teile[i].t], teile[i].d), true));
  const an = (s, f) => el.querySelectorAll(s).forEach(b => b.onclick = () => f(b.dataset, b));
  an('[data-teil]', d => { if (!p.wahl) { auswahl.i = +d.teil; brett(); } });
  an('[data-dreh]', d => { auswahl.d[+d.dreh] ^= 1; auswahl.i = +d.dreh; brett(); });
  an('#nehmen', () => tu({ a: 'wahl', i: auswahl.i, d: auswahl.d[auswahl.i] }));
  an('#legen', () => tu({ a: 'legen' }));
  an('#wuerfeln', () => tu({ a: 'wuerfeln' }));
  an('#nochmal', () => { const r = netz.doc.start.reihe; starten(r, r[0]); });
  an('[data-hand]', d => { handWahl = +d.hand; brett(); });
  an('[data-nimm]', d => tu({ a: p.trost ? 'trost' : 'nimm', f: +d.nimm }));
  an('.glas.geht', d => {
    if ('leer' in d) tu({ a: 'leeren', g: +d.g });
    else if ('tausch' in d) tu({ a: 'tauschen' });
    else { const f = p.hand[handWahl]; handWahl = 0; tu({ a: 'rein', f, g: +d.g }); }
  });
}
function sieger() { const m = Math.max(...z.spieler.map(p => R.punkte(p))); return z.spieler.filter(p => R.punkte(p) === m).map(p => p.id); }
function tabelle() {
  const fertig = auswertung >= 4, s = sieger();
  const namen = s.map(id => id === ich ? 'Du' : esc(name(id)));
  const titel = !fertig ? 'Die Punkte werden gezählt …' : s.length > 1 ? `Gleichstand: ${namen.join(' und ')} gewinnen!` : s[0] === ich ? 'Du gewinnst! Deine Torte bekommt die Krone.' : `${namen[0]} gewinnt und bekommt die Krone!`;
  const w = (p, a) => p.chips.filter(c => c.art === a).reduce((x, c) => x + c.w, 0);
  return `<h2>${titel}</h2><table><tr><th>Name</th><th>Sterne</th><th>Bronze</th><th>Silber</th><th>Gold</th><th>Punkte</th></tr>` + z.spieler.map(p =>
    `<tr class="${fertig && s.includes(p.id) ? 'sieg' : ''}"><td>${esc(name(p.id))}</td><td>${p.sterne}</td>${[0, 1, 2].map(a => `<td>${auswertung > a ? w(p, a) : '·'}</td>`).join('')}<td>${R.punkte(p, auswertung - 1)}</td></tr>`).join('') +
    `</table>${fertig ? '<button type="button" class="gross" id="nochmal">Noch eine Runde</button>' : ''}`;
}

// ---------- Torten im Zimmer ----------
function modusGeaendert() {
  const m = szene.modus, b = document.body;
  if (m === 'normal' && anruf?.raum) anruf.kameraZurueck();
  b.classList.toggle('ar', m === 'ar'); b.classList.toggle('kamera', m === 'kamera');
  $('raum').hidden = $('alle').hidden = m !== 'normal'; $('raus').hidden = m === 'normal';
  $('neuhin').hidden = m === 'normal' || (m === 'ar' && !szene.steht);
  $('arhilfe')?.remove();
  if (m === 'ar' && !szene.steht) {
    const d = document.createElement('div'); d.id = 'arhilfe'; d.className = 'meldung';
    d.textContent = szene.gefunden ? 'Tippe ins Bild, um die Torten hinzustellen' : 'Bewege das Handy langsam über Tisch oder Boden'; $('meldungen').prepend(d);
  }
}
$('alle').onclick = () => szene?.schaue(null);
$('neuhin').onclick = () => szene.neuHinstellen();
$('raus').onclick = () => szene.beenden();
$('raum').onclick = async () => {
  const ar = await szene.kannAR();
  await anruf?.kameraFrei(); // ein Handy kann meist nur eine Kamera gleichzeitig benutzen, der Ton läuft weiter
  if (ar) { try { return await szene.starteAR(); } catch { /* weiter mit der einfachen Kamera-Ansicht */ } }
  try { await szene.starteKamera(); if (anruf?.an) await anruf.zeige(szene.raumBild()); }
  catch { hinweis('Die Kamera ist gerade nicht frei. Bitte andere Videoanrufe beenden.'); await anruf?.kameraZurueck(); }
};
for (const id of ['oben', 'brett', 'werkzeug']) $(id).addEventListener('beforexrselect', e => e.preventDefault());
setInterval(() => { if (!netz) return; if (z) kopf(); else warteraum(); }, 5000);
window.__spiel = { get z() { return z; }, get ich() { return ich; }, tu };
startseite();
