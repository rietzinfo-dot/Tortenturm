import * as R from './regeln.js';
import { Netz, neuerCode } from './netz.js';
import { Anruf } from './anruf.js';
import { Szene, maleTeil, TON } from './szene.js';
import { FIGUREN, Figur, vorladen } from './figuren.js';
import { spielfeld } from './spielfeld.js';
import { naechsterZug, teilWert } from './computer.js';
import { konfetti } from './konfetti.js';
import { fliege, stuecke, flugzeit, ruhig, FALL, JUBEL, sternflug, hopp } from './flug.js';
import { ton, FANFARE, schalte, istAus, imAnruf, protokoll } from './toene.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ort = k => k.replace(/^tt-(?!name|gegner)/, 't3-'); // t3: neue Zugfolge, alte Spielstände passen nicht mehr dazu
const lies = k => { try { return JSON.parse(localStorage.getItem(ort(k))); } catch { return null; } };
const merke = (k, v) => { try { localStorage.setItem(ort(k), JSON.stringify(v)); } catch { /* privates Fenster */ } };

let netz, szene, anruf, ich, code, z = null, spielKey = '', gesehen = 0, fokusKey = '';
let auswahl = { key: '', i: null, d: [0, 0] }, handWahl = 0, ersterEsser = null, auswertung = 0, auswertungLaeuft = false;

// ---------- Einstieg ----------
const adresse = h => { try { history.replaceState(null, '', h || location.pathname + location.search); } catch { /* Vorschau */ } };
const spielLink = () => location.href.split('#')[0] + '#' + code;
let buehneUhr = 0;
// ---------- App auf dem Handy: einmal laden, danach läuft alles ohne Internet ----------
// Allein spielen geht nur in der App. Wer eingeladen ist, spielt sofort im Browser mit. (Eingebettete Vorschau und Tests zählen als App.)
let anbieten = null, fertigInstalliert = false;
const alsApp = window.__alsApp || window.top !== window || navigator.standalone || ['standalone', 'fullscreen', 'minimal-ui'].some(m => matchMedia(`(display-mode:${m})`).matches);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {}); // in der Vorschau nicht möglich
addEventListener('beforeinstallprompt', e => { e.preventDefault(); anbieten = e; appWeg(); });
addEventListener('appinstalled', installiert);
let zuUhr = 0;
function installiert() { // Seite schließt sich von selbst. Lässt der Browser das nicht zu, bleibt nur der Hinweis auf die App stehen
  anbieten = null; fertigInstalliert = true; clearTimeout(zuUhr); if (!$('weg')) return; appWeg();
  zuUhr = setTimeout(() => window.close(), 1800);
}
const TEILEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4M7 10H5v11h14V10h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function installieren() {
  document.body.classList.remove('ichdran'); $('start').className = 'neon';
  $('start').innerHTML = `<div class="show"><div class="strahlen"></div><h1>Torten&shy;turm</h1><button type="button" id="papakopf" aria-label="Gesicht wechseln"></button></div>
    <form class="tafel" id="einbau"><div id="weg" aria-live="polite"></div><a class="recht" href="impressum.html">Impressum und Datenschutz</a></form>`;
  $('einbau').onsubmit = e => e.preventDefault(); show(); appWeg();
  navigator.getInstalledRelatedApps?.().then(l => { if (l.length) { fertigInstalliert = true; appWeg(); } }).catch(() => {});
}
function appWeg(getippt) {
  const w = $('weg'); if (!w) return;
  const apfel = /iPhone|iPad|iPod/.test(navigator.userAgent) || ('standalone' in navigator && navigator.maxTouchPoints > 1), handy = apfel || navigator.maxTouchPoints > 0;
  if (fertigInstalliert) w.innerHTML = '<h2>Tortenturm ist auf deinem Handy!</h2><p>Geh auf deinen Startbildschirm und tippe auf das pinke Bild mit dem Gesicht.</p>';
  else if (apfel) w.innerHTML = `<h2>Hol dir das Spiel aufs iPhone</h2><ol><li>Tippe auf Teilen ${TEILEN}<small>Nicht zu sehen? Dann zuerst auf ⋯ tippen.</small></li><li>Wähle „Zum Home-Bildschirm“</li><li>Tippe auf „Hinzufügen“</li><li>Öffne das pinke Bild einmal mit Internet</li></ol>`;
  else if (lies('tt-versucht')) {
    w.innerHTML = '<h2>Ist das pinke Bild da?</h2><p>Dann tippe auf deinem Startbildschirm darauf.</p><p>Dein Handy wollte die App nicht? Macht nichts, spiel einfach hier.</p><button type="button" class="gross" id="ohneapp">Hier spielen</button>';
    $('ohneapp').onclick = () => { merke('tt-ohneapp', true); startseite(); };
  }
  else if (!handy && !anbieten) w.innerHTML = '<h2>Tortenturm ist ein Handyspiel</h2><p>Öffne diesen Link auf deinem Handy.</p>';
  else {
    w.innerHTML = `<h2>Hol dir das Spiel aufs Handy</h2><button type="button" class="gross" id="holen">App installieren</button>${getippt && !anbieten ? '<p>Dein Handy braucht noch einen Moment. Wenn der Knopf wackelt, tippe noch einmal.</p><p>So geht es auch: Tippe oben rechts auf ⋮ und dann auf „App installieren“ oder „Zum Startbildschirm hinzufügen“.</p><p>Schon installiert? Dann tippe auf deinem Handy auf das pinke Bild mit dem Gesicht.</p>' : '<p>Kostenlos. Danach spielst du auch ohne Internet.</p>'}`;
    $('holen').classList.toggle('bereit', !!anbieten);
    $('holen').onclick = async () => {
      if (!anbieten) return appWeg(true);
      const a = anbieten; anbieten = null; a.prompt(); const { outcome } = await a.userChoice;
      if (outcome !== 'accepted') return appWeg(true);
      w.innerHTML = '<h2>Wird installiert …</h2><p>Gleich findest du Tortenturm auf deinem Handy: das pinke Bild mit dem Gesicht.</p>';
      // Ob es geklappt hat, meldet nur „appinstalled“. Kommt nichts, hat das Handy die App abgelehnt: dann geht es ohne App weiter.
      zuUhr = setTimeout(() => { merke('tt-versucht', true); appWeg(); }, window.__wartezeit || 12000);
    };
  }
}
function startseite() {
  document.body.classList.remove('ichdran');
  const h = location.hash.slice(1);
  code = h.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const alt = code && lies('tt-' + code);
  if (!alsApp && !lies('tt-ohneapp') && (!code || alt?.chef)) return installieren(); // ohne Einladung nur mit App (oder wenn das Handy die App nicht annimmt)
  vorladen();
  if (alt) return beitreten(alt.name, alt.id, alt.chef, alt);
  const letzter = !code && lies('tt-letztes'), da = letzter && lies('tt-' + letzter), stand = da && lies('tt-stand-' + letzter);
  const n = lies('tt-gegner') || 2;
  $('start').className = 'neon';
  $('start').innerHTML = `<div class="show"><div class="strahlen"></div><h1>Torten&shy;turm</h1><button type="button" id="papakopf" aria-label="Gesicht wechseln"></button></div>
    <form class="tafel">${code ? '<p>Du bist eingeladen. Dein Platz ist frei!</p>' : ''}
    <input id="name" maxlength="14" autocomplete="off" placeholder="Wie heißt du?" aria-label="Dein Name" required value="${esc(lies('tt-name') || '')}">
    ${code ? '<button class="gross">Mitspielen</button><div class="zwei"><button type="button" data-ant="gleich">Komme gleich</button><button type="button" data-ant="nein">Keine Zeit</button></div><p id="antwort" role="status"></p>' : `<fieldset><legend>Mitspieler</legend>${[1, 2, 3].map(i => `<label><input type="radio" name="gegner" value="${i}" ${i === n ? 'checked' : ''}><span>${i}</span></label>`).join('')}</fieldset>
    <button class="gross">Losspielen</button>
    ${stand?.start && !stand.fertig ? '<div class="zwei"><button type="button" id="weiter">Weiterspielen</button></div>' : ''}`}<a class="recht" href="impressum.html">Impressum und Datenschutz</a></form>`;
  show();
  const los = solo => {
    const name = $('name').value.trim(); if (!name) { $('name').focus(); return $('name').reportValidity(); }
    merke('tt-name', name); const chef = !code; if (chef) { code = neuerCode(); adresse('#' + code); }
    let gegner = 0; if (solo) { gegner = +$('start').querySelector('[name=gegner]:checked').value; merke('tt-gegner', gegner); }
    beitreten(name, neuerCode().slice(0, 8), chef, { netz: !solo, video: !solo }, gegner);
  };
  $('start').querySelector('form').onsubmit = e => { e.preventDefault(); los(!code); };
  $('start').querySelectorAll('[data-ant]').forEach(b => b.onclick = () => antworten(b.dataset.ant));
  if ($('weiter')) $('weiter').onclick = () => { code = letzter; adresse('#' + code); beitreten(da.name, da.id, da.chef, da); };
}
// Eingeladen, aber keine Zeit: Bescheid geben, ohne mitzuspielen
let bote;
async function antworten(was) {
  const t = $('antwort'); t.textContent = 'Wird abgeschickt …';
  if (!bote) { bote = new Netz(code, neuerCode().slice(0, 8), () => {}); await bote.verbinden(); }
  for (let i = 0; i < 48 && !bote.verbunden; i++) await new Promise(f => setTimeout(f, 250));
  if (!bote.verbunden) { t.textContent = 'Keine Verbindung. Bitte noch einmal tippen.'; return; }
  await new Promise(f => setTimeout(f, 600)); // auch dem zweiten Vermittler Zeit geben
  await bote.antworten(was, $('name').value.trim().slice(0, 14)); t.textContent = was === 'nein' ? 'Bescheid ist raus. Vielleicht klappt es beim nächsten Mal!' : 'Bescheid ist raus. Tippe auf „Mitspielen“, sobald du da bist.';
}
// Face Stage: Papa ohne Verkleidung, dann im Wechsel die Figuren. Antippen = nächstes Gesicht
function show() {
  const k = $('papakopf'), start = $('start'), ruhig = matchMedia('(prefers-reduced-motion:reduce)').matches; let i = 0;
  const reihe = [...FIGUREN.keys()].sort(() => Math.random() - .5);
  const naechstes = () => {
    clearTimeout(buehneUhr); if (!k.isConnected) return;
    const echt = i % 4 === 0;
    if (echt) { k.innerHTML = '<img class="echt" src="gesichter/start.webp" alt="">'; start.classList.toggle('gruen', i % 8 === 4); }
    else { const f = new Figur(reihe[(i - 1 - Math.floor(i / 4)) % reihe.length], false); f.setze(['jubel', 'froh', 'staunt'][i % 3]); k.replaceChildren(f.el); }
    i++; buehneUhr = setTimeout(naechstes, (echt ? 2600 : 950) * (ruhig ? 3 : 1));
  };
  k.onclick = naechstes; naechstes();
}
async function beitreten(name, id, chef, wie = {}, gegner = 0) {
  clearTimeout(buehneUhr); $('start').className = ''; $('start').dataset.h = ''; $('start').innerHTML = '';
  ich = id; meins = { name, id, chef, netz: wie.netz !== false, video: wie.video !== false }; sichern(); merke('tt-letztes', code);
  netz = new Netz(code, ich, aktualisieren);
  const doc = lies('tt-stand-' + code); if (doc) netz.doc = doc;
  netz.doc.spieler[ich] ??= { name, chef, n: 0, seed: 0, log: [] };
  netz.dabei = true; netz.beiAntwort = antwortDa;
  anruf = new Anruf(netz, () => kopf()); window.__anruf = anruf;
  if (gegner) { const f = freieFiguren(); for (let i = 0; i < gegner; i++) computerDazu(f[i]); const reihe = Object.keys(netz.doc.spieler); starten(reihe, reihe[Math.floor(Math.random() * reihe.length)]); }
  else aktualisieren();
  navigator.wakeLock?.request('screen').catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); });
  if (meins.netz) { await netz.verbinden(); if (meins.video) anrufen(); }
}
let meins;
const sichern = () => merke('tt-' + code, meins);

// ---------- Computergegner ----------
function freieFiguren() { const weg = Object.values(netz.doc.spieler).filter(s => s.bot).map(s => s.fig); return [...FIGUREN.keys()].filter(i => !weg.includes(i)).sort(() => Math.random() - .5); }
function computerDazu(fig) { netz.doc.spieler['C' + neuerCode().slice(0, 7)] = { name: FIGUREN[fig].name, fig, bot: true, n: 0, seed: 0, log: [] }; }
let denkt = 0;
// Nur das Handy, das das Spiel eröffnet hat, zieht für die Computer. Alle anderen bekommen die Züge geschickt.
function computerSpielt() {
  clearTimeout(denkt); denkt = 0;
  if (!z || tafel || !netz.doc.spieler[ich]?.chef) return;
  const dran = z.spieler.find(p => netz.doc.spieler[p.id]?.bot && naechsterZug(z, p, 1, () => 0)); if (!dran) return;
  const ms = rollt || flug || halt || unterwegs.size ? 300 : z.phase === 'aufbau' ? 250 : !dran.gelegt ? 1300 + Math.random() * 600 : dran.wurf ? 1300 : dran.hand.length ? 420 : 800;
  denkt = setTimeout(() => {
    if (rollt || flug || halt || unterwegs.size) return computerSpielt();
    const s = netz.doc.spieler[dran.id], p = z?.spieler.find(q => q.id === dran.id); if (!p || !s?.bot) return;
    const a = naechsterZug(z, p, FIGUREN[s.fig].schlau); if (a) ziehe(dran.id, a);
  }, ms);
}
// Kommt ein Mensch dazu, übernimmt er den Platz und die Torte eines Computers.
function plaetzeVergeben() {
  const { start, spieler } = netz.doc; if (!start || !spieler[ich]?.chef) return;
  for (const [id, s] of Object.entries(spieler)) {
    if (!netz.da(id)) continue;
    if (s.bot) { spieler[id] = { ...s, name: s.mensch || s.name, bot: false, v: (s.v || 0) + 1 }; hinweis(`${name(id)} ist wieder da!`); netz.senden(); continue; }
    if (start.reihe.includes(id) || Object.values(spieler).some(q => q.fuer === id)) continue;
    const frei = start.reihe.find(q => spieler[q]?.bot && !spieler[q].mensch); if (!frei) continue;
    spieler[frei] = { ...spieler[frei], name: s.name, mensch: s.name, bot: false, fuer: id, v: (spieler[frei].v || 0) + 1 };
    clearTimeout(rufUhr); rufStand = ''; netz.senden();
    hinweis(`${s.name} ist da und spielt mit!`);
  }
}
function computerUebernimmt(id) {
  const s = netz.doc.spieler[id], fig = s.fig ?? freieFiguren()[0];
  netz.doc.spieler[id] = { ...s, mensch: s.mensch || s.name, name: FIGUREN[fig].name, fig, bot: true, v: (s.v || 0) + 1 };
  netz.senden(); aktualisieren();
}

// ---------- Einladen ----------
let rufStand = '', rufUhr = 0;
function dialog(html) { schliessen(); const d = document.createElement('div'); d.id = 'dialog'; d.innerHTML = `<div class="tafel">${html}</div>`; d.onclick = e => { if (e.target === d) schliessen(); }; $('app').append(d); return d; }
const schliessen = () => $('dialog')?.remove();
function onlineGehen() { if (!meins.netz) { meins.netz = true; meins.video = false; sichern(); } netz.verbinden(); }
const einladung = () => 'https://wa.me/?text=' + encodeURIComponent('Hast du Zeit für eine Runde Tortenturm? ' + spielLink());
function eingeladen() { // WhatsApp geht über den Link selbst auf, hier nur die Verbindung vorbereiten
  onlineGehen(); rufStand = 'Eingeladen'; clearTimeout(rufUhr); setTimeout(kopf, 50);
  hinweis('Wähle in WhatsApp aus, wen du einlädst. Danach spiel ruhig weiter!');
  rufUhr = setTimeout(() => { rufStand = ''; kopf(); hinweis('Noch keine Antwort. Deine Mitspieler spielen weiter mit dir!'); }, 300000);
}
function antwortDa({ was, nr, name }) {
  if (!meins.chef || meins.antwort === nr) return; meins.antwort = nr; sichern();
  const wer = name || 'Dein Besuch'; clearTimeout(rufUhr); rufStand = was === 'gleich' ? 'Kommt gleich!' : ''; kopf();
  hinweis(was === 'gleich' ? `${wer} kommt gleich! Spiel schon mal weiter.` : `${wer} hat gerade keine Zeit. Deine Mitspieler spielen weiter mit dir!`);
}
async function teilen(url, text, knopf) {
  try { if (navigator.share) { await navigator.share({ title: 'Tortenturm', text, url }); return true; } } catch (e) { if (e.name === 'AbortError') return false; }
  try { await navigator.clipboard.writeText(url); knopf.textContent = 'Link ist kopiert'; }
  catch { const f = document.createElement('input'); f.readOnly = true; f.value = url; f.setAttribute('aria-label', 'Link zum Kopieren'); knopf.after(f); f.select(); }
  return false;
}
function warteraum() {
  kopf();
  const alle = Object.entries(netz.doc.spieler), da = alle.filter(([id]) => netz.online(id)).slice(0, 4);
  const chef = netz.doc.spieler[ich].chef, st = netz.doc.start;
  const platz = st && Object.entries(netz.doc.spieler).find(([, s]) => s.fuer === ich); // das Spiel hat uns einen Platz gegeben
  if (platz) { merke('tt-stand-' + code, netz.doc); meins.id = platz[0]; meins.chef = false; sichern(); netz.dabei = false; return location.reload(); }
  let h = '<div><h1>Tortenturm</h1>';
  if (st && st.reihe.some(id => netz.doc.spieler[id]?.bot)) h += '<p>Das Spiel läuft schon. Gleich bekommst du die Torte von einem Computer-Mitspieler.</p><p class="klein">Dauert es länger? Dann ist das Spiel auf dem anderen Handy gerade nicht offen.</p>';
  else if (st) { // Spiel läuft, dieses Gerät gehört noch zu keinem Spieler
    h += '<p>Das Spiel läuft schon. Wer bist du?</p><ul class="leute">' + st.reihe.map(id =>
      `<li><button type="button" data-als="${id}" ${netz.online(id) ? 'disabled' : ''}><b>${esc(netz.doc.spieler[id]?.name || '?')}</b><span>${netz.online(id) ? 'spielt gerade' : 'weiterspielen'}</span></button></li>`).join('') + '</ul>';
  } else {
    if (!da.some(([id]) => id === ersterEsser)) ersterEsser = da[0][0];
    h += `<p>${chef ? 'Schick den Link an deine Mitspieler. Sobald alle da sind, kann es losgehen.' : 'Du bist dabei. Gleich geht es los.'}</p>`;
    if (chef) h += '<button class="gross zweit" id="teilen" type="button">Link verschicken</button><p style="margin:14px 0 8px"><b>Wer hat zuletzt ein Stück Torte gegessen?</b><br>Antippen, diese Person fängt an.</p>';
    h += '<ul class="leute">' + da.map(([id, s]) => `<li><button type="button" data-esser="${id}" class="${chef && id === ersterEsser ? 'an' : ''}" ${chef ? '' : 'disabled'}><b>${esc(s.name)}${id === ich ? ' (du)' : ''}</b><span>${chef && id === ersterEsser ? 'fängt an' : 'ist da'}</span></button></li>`).join('') + '</ul>';
    if (chef && da.length < 4) h += '<button class="gross zweit" id="dazu" type="button">Computer-Mitspieler dazu</button>';
    if (chef) h += `<button class="gross" id="los" type="button" ${da.length < 2 ? 'disabled' : ''}>${da.length < 2 ? 'Warte auf Mitspieler' : `Zu ${['zweit', 'dritt', 'viert'][da.length - 2]} losspielen`}</button>`;
  }
  if (!netz.verbunden) h += '<p class="klein">Verbindung wird aufgebaut …</p>';
  h += '</div>';
  if ($('start').dataset.h === h) return;
  $('start').dataset.h = h; $('start').innerHTML = h; $('start').hidden = false;
  $('start').querySelectorAll('[data-esser]').forEach(b => b.onclick = () => { ersterEsser = b.dataset.esser; warteraum(); });
  $('start').querySelectorAll('[data-als]').forEach(b => b.onclick = () => { const s = netz.doc.spieler[b.dataset.als]; merke('tt-' + code, { name: s.name, id: b.dataset.als, chef: s.chef }); location.reload(); });
  if ($('teilen')) $('teilen').onclick = () => teilen(spielLink(), 'Spiel mit mir Tortenturm!', $('teilen'));
  if ($('dazu')) $('dazu').onclick = () => { computerDazu(freieFiguren()[0]); aktualisieren(); netz.senden(); };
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
  plaetzeVergeben();
  if (spieler[ich].chef) for (const id of start.reihe) { const s = spieler[id]; if (s?.bot && (s.n !== start.n || s.seed !== start.seed)) Object.assign(s, { n: start.n, seed: start.seed, log: [] }); }
  const key = start.n + '-' + start.seed;
  const mein = spieler[ich];
  if (!mein.bot && (mein.n !== start.n || mein.seed !== start.seed)) { Object.assign(mein, { n: start.n, seed: start.seed, log: [] }); netz.senden(); }
  merke('tt-stand-' + code, netz.doc);
  const listen = {};
  for (const id of start.reihe) { const s = spieler[id]; listen[id] = s && s.n === start.n && s.seed === start.seed ? s.log : []; }
  const alt = z; z = R.nachspielen(start, listen);
  if (z.phase === 'ende' && !netz.doc.fertig) { netz.doc.fertig = true; merke('tt-stand-' + code, netz.doc); } else if (z.phase !== 'ende') netz.doc.fertig = false;
  $('start').hidden = true; $('start').dataset.h = '';
  const neu = key !== spielKey;
  if (neu) { spielKey = key; gesehen = z.ereignisse.length; fokusKey = ''; flug = null; auswertung = 0; auswertungLaeuft = false; koenige = []; halt = null; unterwegs.clear(); wurfSterne = {}; } else steine(alt);
  if (!szene) { szene = new Szene($('buehne'), $('app')); szene.fokus = ich; const kopfhoehe = () => { const o = $('oben'), h = getComputedStyle(o).position === 'absolute' ? o.offsetHeight : 0; $('app').style.setProperty('--oben', h + 'px'); szene.oben = h; szene.groesse(); }; new ResizeObserver(kopfhoehe).observe($('oben')); kopfhoehe(); szene.beiModus = modusGeaendert; window.__szene = szene; }
  const fertig = z.phase === 'ende' && auswertung >= 4;
  szene.zeige(z.spieler.map(p => ({ id: p.id, name: name(p.id), torte: p.torte, krone: fertig && sieger().includes(p.id) })), neu);
  for (; gesehen < z.ereignisse.length; gesehen++) melde(z.ereignisse[gesehen]);
  const aktiv = z.phase === 'legen' || z.phase === 'gold' ? z.spieler[z.dran].id : z.phase === 'ende' ? null : ich;
  const fk = z.phase + z.runde + aktiv;
  if (fk !== fokusKey) {
    const warIch = fokusKey.endsWith(ich); fokusKey = fk; handWahl = 0;
    if ((aktiv === ich && !flug) || neu) szene.schaue(ich); // zurück zur eigenen Torte
    if (aktiv === ich && !warIch && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(60);
  }
  if (z.phase === 'ende' && !auswertungLaeuft) {
    auswertungLaeuft = true;
    endwertung();
  }
  kopf(); brett(); computerSpielt();
}
const tu = a => !netz.doc.spieler[ich].bot && ziehe(ich, a);
function ziehe(wer, a) {
  const log = netz.doc.spieler[wer].log; log.push(a);
  const { start, spieler } = netz.doc, l = {};
  for (const id of start.reihe) { const s = spieler[id]; l[id] = s && s.n === start.n && s.seed === start.seed ? s.log : []; }
  if (R.nachspielen(start, l).pos[wer] !== log.length) { log.pop(); return false; }
  aktualisieren(); netz.senden(); return true;
}
function melde(e) {
  const du = e.id === ich, n = e.id && (du ? 'Du' : name(e.id)), v = (a, b) => du ? a : b;
  let t = ''; const wort = e.typ === 'gelegt' && lob(e), vorher = wort ? JUBEL : 0; mimik(e); toenen(e, wort); if (e.typ === 'gelegt') { halt = null; schlange.length = 0; document.querySelectorAll('#meldungen .meldung:not(.hinweis)').forEach(q => q.remove()); fliegen(e, vorher); } // freie Sicht auf das fallende Teil
  if (e.sterne) rundenfeld(e);
  if (e.typ === 'wurf') return void wuerfeln(e);
  if (e.typ === 'gelegt') {
    const teile = []; if (e.w.length) teile.push(e.w.length + (e.w.length === 1 ? ' Zuckerwürfel' : ' Zuckerwürfel')); if (e.s) teile.push(e.s + (e.s === 1 ? ' Stern' : ' Sterne'));
    t = teile.length ? `${n} ${v('bekommst', 'bekommt')} ${teile.join(' und ')}` : `Nichts verbunden: Trostwürfel für ${du ? 'dich' : n}`;
  } else if (e.typ === 'chip') t = `${n} ${v('bekommst', 'bekommt')} einen ${['Bronze', 'Silber', 'Gold'][e.art]}-Chip`;
  else if (e.typ === 'runde') t = `Runde ${e.n} von ${R.RUNDEN}`;
  else if (e.typ === 'goldphase') t = 'Alle Torten sind fertig. Jetzt kommen die goldenen Zuckerwürfel!';
  else if (e.typ === 'gold') t = `${n} ${v('hast', 'hat')} ${e.n || 'keine'} goldene${e.n === 1 ? 'n' : ''} Zuckerwürfel auf der Torte`;
  if (!t) return;
  const zeigen = () => { schlange.push(t); if (!meldungLaeuft) naechsteMeldung(); };
  if (e.typ === 'gelegt') setTimeout(zeigen, flugzeit(e.w.length, e.s, vorher)); else zeigen(); // erst fliegen lassen, dann sagen, was es gab
}
// immer nur eine Meldung, damit die oberste Tortenschicht frei bleibt
const schlange = []; let meldungLaeuft = false;
function naechsteMeldung() {
  if (rollt || tafel) { meldungLaeuft = true; return void setTimeout(naechsteMeldung, 300); }
  const t = schlange.shift(); meldungLaeuft = t !== undefined; if (!meldungLaeuft) return;
  const d = document.createElement('div'); d.className = 'meldung'; d.textContent = t; $('meldungen').append(d);
  setTimeout(() => { d.remove(); naechsteMeldung(); }, schlange.length ? 1300 : 2200);
}

// ---------- Würfel ----------
let rollt = 0, wurfSchlange = Promise.resolve();
const STERN = '<svg class="w" viewBox="-12 -12 24 24"><path d="M0-11 3.2-3.6 11-3.2 5 2 7 10 0 5.6-7 10-5 2-11-3.2-3.2-3.6Z" fill="#ffc400" stroke="#8a5a00" stroke-width="1.4" stroke-linejoin="round"/></svg>';
const SEITE = () => [wuerfelBild(1), wuerfelBild(1) + wuerfelBild(0), wuerfelBild(R.GOLD), STERN, STERN + STERN, '<svg class="w" viewBox="-12 -12 24 24"><circle r="10" fill="#c8703a" stroke="#6d3414" stroke-width="1.8"/><circle r="6.4" fill="none" stroke="#ffd9b8" stroke-width="1.6"/></svg>'];
const DREH = [[0, 0], [0, -90], [0, 180], [0, 90], [-90, 0], [90, 0]]; // so steht der Würfel, wenn diese Seite vorn liegt
const wuerfelHtml = () => `<div class="wuerfel">${SEITE().map((q, i) => `<div class="s${i}">${q}</div>`).join('')}</div>`;
function wuerfeln(e) {
  rollt++; if (e.w === 3 || e.w === 4) wurfSterne[e.id] = (wurfSterne[e.id] || 0) + e.w - 2;
  wurfSchlange = wurfSchlange.then(() => new Promise(fertig => {
    const d = document.createElement('div'); d.className = 'wurf'; d.innerHTML = `<div class="flug">${wuerfelHtml()}</div><p>${e.id === ich ? 'Du würfelst' : esc(name(e.id)) + ' würfelt'} …</p>`; $('buehne').append(d);
    const w = d.querySelector('.wuerfel'), [x, y] = DREH[e.w], schnell = matchMedia('(prefers-reduced-motion:reduce)').matches;
    ton('schuetteln'); if (!schnell) w.animate([{ transform: `rotateX(${x + 900}deg) rotateY(${y - 1080}deg)` }, { transform: `rotateX(${x}deg) rotateY(${y}deg)` }], { duration: 1500, easing: 'cubic-bezier(.15,.7,.25,1)' });
    w.style.transform = `rotateX(${x}deg) rotateY(${y}deg)`;
    setTimeout(() => { d.querySelector('p').textContent = R.WUERFEL[e.w] + '!'; d.classList.add('liegt'); ton('wurf'); navigator.userActivation?.hasBeenActive && navigator.vibrate?.(40); if (e.w === 3 || e.w === 4) setTimeout(() => sterneVomWurf(e, d), 500); }, schnell ? 100 : 1500);
    setTimeout(() => { d.remove(); rollt--; if (z) { brett(); computerSpielt(); } fertig(); }, 2700);
  }));
}
// ---------- Zuckerwürfel fliegen von der Torte in die Leiste ----------
let flug = null; // { id, da: gelandete Würfel, sterne: noch unterwegs }
const spring = b => b?.animate([{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], { duration: 260 });
const karteVon = id => [...$('oben').children].find(q => q.dataset.id === id);
const mitteVon = (b, g) => { const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, g: g || r.width }; };
function plusStern(id, nr) { // angekommen: die Karte zählt sichtbar hoch
  const k = karteVon(id); if (!k) return; ton('schritt', 5 + nr);
  k.querySelector('.pkt')?.animate([{ scale: 1 }, { scale: 1.7 }, { scale: 1 }], { duration: 420 });
  const m = mitteVon(k), d = document.createElement('div'); d.className = 'plus'; d.textContent = '+1 ★'; d.style.left = m.x + 'px'; d.style.top = k.getBoundingClientRect().bottom - 34 + 'px'; $('app').append(d); setTimeout(() => d.remove(), 1100);
}
// Auch gewürfelte Sterne fliegen vom Würfel zur Karte
let wurfSterne = {};
async function sterneVomWurf(e, d) {
  const a = mitteVon(d.querySelector('.wuerfel'), 40), key = spielKey;
  await Promise.all(Array.from({ length: e.w - 2 }, async (_, nr) => {
    await new Promise(f => setTimeout(f, nr * 420)); if (key !== spielKey || !z) return;
    await sternflug($('app'), STERN, a, mitteVon(karteVon(e.id)?.querySelector('.pkt') || $('oben'), 26), nr, 'flieger wurfstern'); if (key !== spielKey || !z) return;
    wurfSterne[e.id]--; kopf(); plusStern(e.id, nr);
  }));
}
// ---------- Steine hüpfen sichtbar in die Gläser, auch beim Tauschen ----------
let halt = null; const unterwegs = new Set(); // halt: so lange bleibt der Spieler zu sehen, dessen Stein noch hüpft
function steine(alt) { // vergleicht den alten mit dem neuen Stand; das Bedienfeld zeigt noch den alten
  const el = $('brett'), p = z.spieler.find(q => q.id === el.dataset.wem), v = alt?.spieler.find(q => q.id === p?.id); if (!p || !v || ruhig() || tafel || flug) return;
  const g = [...p.glas, p.gruen].findIndex((q, i) => q.length === [...v.glas, v.gruen][i].length + 1), t = v.gruen.length - p.gruen.length === 3, genommen = p.hand.length === v.hand.length + 1 && p.frei < v.frei;
  const weg = z.phase === 'ende' || (z.phase !== 'aufbau' && (z.spieler[z.dran] !== p || (!p.gelegt && v.gelegt))) || (alt.phase === 'aufbau' && z.phase !== 'aufbau');
  const key = spielKey, wahl = f => el.querySelector(`[data-nimm="${f}"] svg`), mitte = () => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 82, g: 34 }; };
  const halte = (text, ms) => { const h = halt = { id: p.id, text }; setTimeout(() => { if (halt !== h) return; halt = null; if (z && key === spielKey) { kopf(); brett(); computerSpielt(); } }, ms); };
  if (t) { // drei Steine verschmelzen zu einem neuen
    const von = [...el.querySelectorAll('[data-g="3"] .in i svg')].slice(0, 3).map(q => mitteVon(q)), ziel = mitte(); if (von.length < 3) return;
    halte('3 Steine gegen 1 neuen!', 1150); von.forEach((a, i) => setTimeout(() => { ton('plopp', i); hopp($('app'), wuerfelBild(v.gruen[i]), a, ziel, 560, 30); }, i * 130));
    setTimeout(() => { if (key !== spielKey) return; const d = document.createElement('div'); d.className = 'funke'; d.style.left = ziel.x + 'px'; d.style.top = ziel.y + 'px'; $('app').append(d); ton('schritt', 7); setTimeout(() => d.remove(), 520); }, 790);
    return;
  }
  if (g >= 0) {
    const f = (g < 3 ? p.glas[g] : p.gruen).at(-1), k = (g < 3 ? p.glas[g] : p.gruen).length - 1, i = v.hand.indexOf(f), a = i >= 0 ? el.querySelector(`.reihe [data-platz="${i}"] svg`) : wahl(f), von = a ? mitteVon(a) : mitte(), platz = `${p.id}-${g}-${k}`;
    unterwegs.add(platz); if (weg) halte(g < 3 ? `Ab ins ${R.CHIPNAME[g]}-Glas!` : 'Ab ins Tauschglas!', 1000);
    requestAnimationFrame(async () => { // das neue Bedienfeld steht jetzt
      const ziel = $('brett').querySelector(`[data-steck="${platz}"]`); if (ziel) await hopp($('app'), wuerfelBild(f), von, mitteVon(ziel)); unterwegs.delete(platz);
      const da = $('brett').querySelector(`[data-steck="${platz}"]`); da?.classList.remove('kommt'); spring(da);
    });
  } else if (genommen) {
    const a = wahl(p.hand[0]), von = a ? mitteVon(a) : mitte(), platz = p.id + '-hand'; unterwegs.add(platz);
    requestAnimationFrame(async () => { const ziel = $('brett').querySelector('.reihe [data-platz="0"] svg'); if (ziel) await hopp($('app'), wuerfelBild(p.hand[0]), von, mitteVon(ziel), 380, 34); unterwegs.delete(platz); const da = $('brett').querySelector('.reihe [data-platz="0"]'); da?.classList.remove('kommt'); spring(da); });
  }
}
async function fliegen(e, vorher) {
  const p = z.spieler.find(q => q.id === e.id), alle = z.ereignisse, nr = alle.slice(0, alle.indexOf(e) + 1).filter(q => q.typ === 'gelegt' && q.id === e.id).length;
  const l = stuecke(p.torte.slice(0, nr + 1)), f = flug = { id: e.id, da: 0, sterne: e.s }, karte = () => [...$('oben').children].find(q => q.dataset.id === e.id);
  if (szene.modus === 'normal') szene.schaue(e.id); // die Torte zeigen, auf die gelegt wird
  const mitte = (b, g) => { const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, g: g || r.width }; };
  await fliege($('app'), l, {
    vorher,
    gilt: () => flug === f && !!z, bild: q => q === 's' ? STERN : wuerfelBild(q), von: q => szene.stelle(e.id, q.platz),
    nach: q => { const b = q.f !== 's' && $('brett').querySelector(`.reihe [data-platz="${q.nr}"] svg`); return b ? mitte(b) : mitte(karte()?.querySelector('.pkt') || $('oben'), 26); },
    gelandet: q => {
      if (q.f === 's') { f.sterne--; kopf(); plusStern(e.id, q.nr); return; }
      f.da++; const b = $('brett').querySelector(`.reihe [data-platz="${q.nr}"]`); b?.classList.remove('kommt'); spring(b); ton('plopp', q.nr);
    }
  });
  if (flug !== f) return; flug = null; if (!z) return;
  if (z.phase !== 'ende' && !tafel && (z.phase === 'aufbau' || z.spieler[z.dran].id === ich) && szene.modus === 'normal') szene.schaue(ich);
  kopf(); brett(); computerSpielt();
}
// ---------- Spielfeld nach jeder Runde ----------
let tafel = 0; // solange es zu sehen ist, wartet das Spiel auf diesem Handy
const leute = () => z.spieler.map(p => { const s = netz.doc.spieler[p.id]; return { id: p.id, name: name(p.id), fig: s?.bot ? s.fig : undefined }; });
const alsZiel = l => Object.fromEntries(z.spieler.map((p, i) => [p.id, l[i]]));
function zeigeFeld(start, stufen, wie) {
  const key = spielKey; tafel++;
  wurfSchlange = wurfSchlange.then(async () => {
    try { await new Promise(f => setTimeout(f, 900)); while (flug && key === spielKey) await new Promise(f => setTimeout(f, 100)); if (z && key === spielKey) await spielfeld($('app'), leute(), start, stufen, { ...wie, ich, gilt: () => key === spielKey }); }
    finally { tafel--; if (z && key === spielKey) { wie?.schluss?.(); brett(); computerSpielt(); } }
  });
}
function rundenfeld(e) { // vorher = Stand nach der letzten Runde
  const alle = z.ereignisse.filter(q => q.sterne), vor = alle[alle.indexOf(e) - 1]?.sterne || z.spieler.map(() => 0);
  zeigeFeld(alsZiel(vor), [{ titel: `Runde ${e.typ === 'runde' ? e.n - 1 : R.RUNDEN} geschafft! Jeder Stern ist ein Feld.`, ziel: alsZiel(e.sterne) }], { schluss: () => { if (e.n === R.RUNDEN) ton('finale'); } });
}
let koenige = []; // wer am Ende die Krone trägt
function endwertung() {
  const vor = z.ereignisse.filter(q => q.sterne).at(-1).sterne, bis = a => alsZiel(z.spieler.map(p => R.punkte(p, a))), extra = z.spieler.some((p, i) => p.sterne > vor[i]);
  const stufen = [['Bronze-Chips', 0], ['Silber-Chips', 1], ['Gold-Chips', 2]].map(([titel, a]) => ({ titel, ziel: bis(a) })); if (extra) stufen.unshift({ titel: 'Noch mehr Sterne', ziel: bis(-1) });
  zeigeFeld(alsZiel(vor), stufen, { tempo: 280, nachStufe: k => { auswertung = k + (extra ? 0 : 1); aktualisieren(); }, schluss: () => { auswertung = 4; const s = koenige = sieger(); aktualisieren(); ton('fanfare'); setTimeout(() => z?.phase === 'ende' && ton('yeah'), FANFARE); szene.schaue(s.includes(ich) ? ich : s[0], true); kopf(); const key = spielKey, bis = Date.now() + 40000; konfetti($('buehne'), () => z && key === spielKey && Date.now() < bis); } });
}
// ---------- Töne und Jubelwörter ----------
function jubel(wort, klang, farbe) {
  ton(klang); $('buehne').querySelector('.jubel')?.remove();
  const d = document.createElement('div'); d.className = 'jubel'; d.style.setProperty('--j', farbe); d.textContent = wort; d.setAttribute('aria-hidden', 'true'); $('buehne').append(d); setTimeout(() => d.remove(), JUBEL + 50);
}
// Welches Jubelwort bekommt dieser Zug? Nur für den eigenen Zug
function lob(e) { const n = e.w.length + e.s * 2; return e.id !== ich ? null : n >= 7 ? ['Combo!', 'combo', '#ff0080'] : n >= 5 ? ['Oh yeah!', 'yeah', '#ff6a00'] : n >= 3 && bestes ? ['Level up!', 'levelup', '#0a8f3c'] : null; }
function toenen(e, wort) {
  const du = e.id === ich;
  if (e.typ === 'gelegt') {
    ton('bums', 0, 330); ton('legen', 0, 330); if (!du) return; bestes = false;
    const key = spielKey; setTimeout(() => { if (!z || key !== spielKey) return; if (wort) jubel(...wort); else ton(e.w.length + e.s ? 'glitzer' : 'schade'); }, ruhig() ? 0 : FALL - 100);
  } else if (e.typ === 'chip') { ton(du ? 'muenzen' : 'muenze'); if (du) ton('glitzer', 0, 120); if (du && e.art === 2) setTimeout(() => jubel('Power up!', 'powerup', '#b57b00'), 400); }
}
// ---------- Mimik der Computergegner ----------
const figuren = {};
function mimik(e) {
  const f = netz.doc.spieler[e.id]?.bot && figuren[e.id];
  if (f) {
    if (e.typ === 'gelegt') f.zeige(!e.w.length && !e.s ? 'traurig' : e.w.length + e.s * 2 >= 4 ? 'froh' : 'denkt', 2400, e.w.length + e.s * 2 >= 4 || (!e.w.length && !e.s));
    else if (e.typ === 'wurf') f.zeige('staunt', 2600, false);
    else if (e.typ === 'chip') f.zeige('froh', 2000, Math.random() < .5);
  } else if (e.typ === 'gelegt' && e.w.length + e.s * 2 >= 4) { // Mensch hat Glück: einer staunt
    const l = Object.entries(figuren).filter(([id]) => netz.doc.spieler[id]?.bot); if (l.length) l[Math.floor(Math.random() * l.length)][1].zeige('staunt', 2000, false);
  }
}

// ---------- Anzeige ----------
const wuerfelBild = f => `<svg class="w" viewBox="-12 -12 24 24" role="img" aria-label="${f === R.GOLD ? 'Gold' : R.FARBEN[f]}"><path d="M10 0 5 8.7H-5L-10 0-5-8.7H5Z" fill="${TON[f]}" stroke="#5a2b22" stroke-width="1.6" stroke-linejoin="round"/><path d="M-5.5-5 1-6-2 0Z" fill="#fff" opacity=".6"/></svg>`;
// Karten oben: Gesicht, Name, Punkte. Die Karten bleiben stehen, sonst würde das Video flackern.
let kartenIds = ''; const rufKnopf = document.createElement('a'); rufKnopf.id = 'ruf'; rufKnopf.target = '_blank'; rufKnopf.rel = 'noopener';
function kopf() {
  const ids = z ? z.spieler.map(p => p.id) : Object.keys(netz.doc.spieler).filter(id => netz.online(id)).slice(0, 4);
  const muster = ids.map(id => id + (netz.doc.spieler[id]?.bot ? 'c' : 'm')).join();
  if (muster !== kartenIds) {
    kartenIds = muster; $('oben').replaceChildren(...ids.map(id => {
      const b = document.createElement('div'); b.tabIndex = 0; b.className = 'sp'; b.setAttribute('role', 'group'); b.onkeydown = e => { if (e.key === 'Enter' && e.target === b) b.click(); }; b.dataset.id = id;
      b.innerHTML = '<div class="gesicht"><em></em></div><div class="info"><b></b><span class="pkt"></span></div>';
      const s = netz.doc.spieler[id];
      if (s?.bot) { b.firstChild.prepend((figuren[id] ??= new Figur(s.fig)).el); b.firstChild.style.setProperty('--fb', FIGUREN[s.fig].farbe); }
      else { delete figuren[id]; const a = document.createElement('span'); a.className = 'anfang'; a.textContent = s?.name[0] || '?'; b.firstChild.prepend(a); if (anruf) a.after(anruf.element(id)); }
      b.onclick = () => { if (z) { szene.schaue(id, z.phase === 'ende'); kopf(); } }; return b;
    }));
  }
  const menschen = ids.filter(id => !netz.doc.spieler[id]?.bot && netz.online(id)).length;
  ids.forEach((id, i) => {
    const b = $('oben').children[i], p = z?.spieler[i], on = netz.online(id);
    const bot = netz.doc.spieler[id]?.bot;
    if (anruf && !bot && !b.querySelector('video')) b.querySelector('.anfang').after(anruf.element(id));
    const dran = p && ((z.phase === 'legen' || z.phase === 'gold') ? z.dran === i : z.phase === 'aufbau' && p.hand.length > 0);
    b.classList.toggle('dran', !!dran); b.classList.toggle('weg', !on); b.classList.toggle('koenig', !!z && koenige.includes(id)); b.classList.toggle('gezeigt', !!z && szene?.fokus === id);
    b.querySelector('b').textContent = name(id);
    b.querySelector('.pkt').innerHTML = !p ? '' : `★${p.sterne - (flug?.id === id ? flug.sterne : 0) - (wurfSterne[id] || 0)} ` + [0, 1, 2].map(a => { const k = p.chips.filter(q => q.art === a).length; return k ? `<i style="color:${['#a5501f', '#66727c', '#946a00'][a]}">●${k}</i>` : ''; }).join(' ');
    if (bot) { b.querySelector('em').textContent = ''; const f = figuren[id]; f.ruhe(z?.phase === 'ende' && auswertung >= 4 ? (sieger().includes(id) ? 'jubel' : 'traurig') : dran ? 'denkt' : 'normal'); return; }
    b.querySelector('video')?.classList.toggle('leer', !b.querySelector('video').videoWidth);
    const st = anruf ? anruf.status(id) : 'aus', v = b.querySelector('video');
    b.querySelector('em').textContent = !on ? 'offline' : st === 'sucht' ? 'verbindet …' : st === 'gesperrt' ? 'Netz sperrt Video' : st === 'ton' ? 'nur Ton' : st === 'aus' ? (menschen > 1 ? 'kein Video' : '') : v && !v.videoWidth ? 'nur Ton' : '';
  });
  const chef = !!netz.doc.spieler[ich]?.chef, bots = ids.some(id => netz.doc.spieler[id]?.bot);
  document.body.classList.toggle('anruf', !!anruf?.an || bots); imAnruf(!!anruf?.an && menschen > 1);
  // „Einladen“ sitzt im Fenster des Mitspielers, dessen Platz der Besuch bekommt
  const frei = z && chef && (netz.doc.start.reihe.find(id => netz.doc.spieler[id]?.bot && !netz.doc.spieler[id].mensch) || ids.find(id => netz.doc.spieler[id]?.bot));
  const ort = frei && $('oben').children[ids.indexOf(frei)]?.querySelector('.gesicht');
  if (!ort) rufKnopf.remove(); else if (rufKnopf.parentNode !== ort) ort.append(rufKnopf);
  rufKnopf.href = einladung(); const rt = rufStand || 'Einladen'; if (rufKnopf.textContent !== rt) rufKnopf.textContent = rt; rufKnopf.classList.toggle('wartet', !!rufStand);
  $('telefon').hidden = !anruf?.an && menschen < 2; $('telefon').classList.toggle('lockt', !anruf?.an && menschen > 1);
  const weg = z && chef && ids.find(id => !netz.online(id)); $('ersatz').hidden = !weg; if (weg) { $('ersatz').textContent = `Computer spielt für ${name(weg)}`; $('ersatz').onclick = () => computerUebernimmt(weg); }
  $('mikro').textContent = anruf?.stumm ? 'Mikro ist aus' : 'Mikro an'; $('mikro').hidden = !anruf?.an;
  $('telefon').textContent = anruf?.an ? 'Auflegen' : 'Video an';
}
async function anrufen() {
  meins.video = true; sichern();
  if (!await anruf.starten()) hinweis('Kamera und Mikrofon sind gesperrt. Bitte im Browser erlauben und „Auflegen“, dann „Video an“ tippen.');
}
function hinweis(t) { $('meldungen').querySelector('.hinweis')?.remove(); const d = document.createElement('div'); d.className = 'meldung hinweis'; d.textContent = t; $('meldungen').append(d); setTimeout(() => d.remove(), 7000); }
const tonKnopf = () => { $('ton').textContent = istAus() ? '🔇' : '🔊'; $('ton').setAttribute('aria-label', istAus() ? 'Töne einschalten' : 'Töne ausschalten'); };
schalte(!!lies('tt-name-ton-aus')); tonKnopf(); $('ton').onclick = () => { schalte(!istAus()); merke('tt-name-ton-aus', istAus()); tonKnopf(); ton('dran'); };
$('mikro').onclick = () => anruf?.stummschalten();
rufKnopf.onclick = e => { e.stopPropagation(); eingeladen(); };
$('heim').onclick = () => { dialog('<h2>Zurück zum Start?</h2><p>Dein Spiel bleibt gespeichert. Mit „Weiterspielen“ geht es dort weiter.</p><button type="button" class="gross" id="ja">Zum Start</button><button type="button" class="leise" id="zu">Hier bleiben</button>'); $('zu').onclick = schliessen; $('ja').onclick = heim; };
function heim() { adresse(''); location.reload(); }
$('telefon').onclick = () => { if (anruf?.an) anruf.beenden(); else if (anruf) anrufen(); };
const stein = (p, g, k, f) => { const s = `${p.id}-${g}-${k}`; return `<i data-steck="${s}" class="${unterwegs.has(s) ? 'kommt' : ''}">${wuerfelBild(f)}</i>`; };
function glaeser(p, meins) {
  $('brett').dataset.wem = p.id;
  const f = p.hand[handWahl];
  const legbar = g => meins && f !== undefined && !p.trost && (z.phase === 'aufbau' ? !p.glas[g]?.length && g < 3 : g < 3 ? R.passt(p, g, f) : f !== R.GOLD && !R.passtBlau(p, f));
  const ruhe = meins && p.gelegt && !p.frei && !p.trost && !p.wurf && (!p.hand.length || (z.phase === 'gold' && p.hand.every(q => q === R.GOLD)));
  let h = '<div class="glaeser">';
  for (let g = 0; g < 3; g++) {
    const leer = ruhe && R.voll(p, g);
    h += `<button type="button" class="glas ${legbar(g) || leer ? 'geht' : ''}" data-g="${g}" ${leer ? 'data-leer' : ''}><div class="in">${p.glas[g].map((q, k) => stein(p, g, k, q)).join('')}${'<i class="leer"></i>'.repeat(R.PLATZ[g] - p.glas[g].length)}</div>${leer ? 'Leeren!' : R.CHIPNAME[g] + '<br>' + ['1–2', '2–3', '2–4'][g]}</button>`;
  }
  const tausch = ruhe && p.gruen.length >= 3 && [0, 1, 2].some(g => !R.voll(p, g));
  h += `<button type="button" class="glas tausch ${legbar(3) || tausch ? 'geht' : ''}" data-g="3" ${tausch ? 'data-tausch' : ''}><div class="in">${p.gruen.map((q, k) => stein(p, 3, k, q)).join('')}</div>${tausch ? 'Tauschen!' : legbar(3) ? 'Hier<br>hinein!' : '3 gegen 1<br>tauschen'}</button></div>`;
  return h;
}
const farbwahl = (p, blau) => '<div class="reihe">' + R.FARBEN.map((n, f) => `<button type="button" class="zw" data-nimm="${f}" aria-label="${n}" ${blau && !R.passtBlau(p, f) ? 'disabled' : ''}>${wuerfelBild(f)}</button>`).join('') + '</div>';

// Ein Teil antippen: es schwebt. Dann auf die Torte ziehen (oder die Torte antippen)
let zieht = null, gezogen = 0, bestes = false;
function nimm(i) {
  const p = z?.spieler.find(q => q.id === ich); if (tafel || Date.now() - gezogen < 400 || z?.phase !== 'legen' || z.spieler[z.dran] !== p || p.gelegt) return;
  const w = p.offen.flatMap((_, k) => [teilWert(p, k, 0), teilWert(p, k, 1)]), meins = teilWert(p, i, auswahl.d[i]); // war es die beste Wahl?
  bestes = w.length > 2 && meins >= Math.max(...w) && meins > Math.min(...w) + .5; auswahl.i = null; tu({ a: 'wahl', i, d: auswahl.d[i] });
}
function ziehen(e, knopf) {
  if (zieht || tafel || e.button) return;
  const i = +knopf.dataset.teil, k = knopf.getBoundingClientRect(), bild = knopf.querySelector('canvas'), x0 = e.clientX, y0 = e.clientY, nr = e.pointerId; let geist = null;
  ton('heben'); $('brett').querySelectorAll('.schwebt').forEach(q => q.classList.remove('schwebt')); knopf.classList.add('schwebt'); auswahl.i = i;
  const ueber = q => { const b = $('buehne').getBoundingClientRect(); return q.clientY < b.bottom && q.clientY > b.top && q.clientX > b.left && q.clientX < b.right; };
  const bewege = q => {
    if (q.pointerId !== nr) return;
    if (!geist) {
      if (Math.hypot(q.clientX - x0, q.clientY - y0) < 9) return;
      geist = document.createElement('canvas'); geist.id = 'geist'; geist.width = bild.width; geist.height = bild.height; geist.getContext('2d').drawImage(bild, 0, 0);
      geist.style.width = k.width * .8 + 'px'; $('app').append(geist); knopf.style.opacity = .3;
    }
    geist.style.transform = `translate(${q.clientX - k.width * .4}px,${q.clientY - k.height * 1.1}px) rotate(-3deg)`; $('buehne').classList.toggle('ziel', ueber(q));
  };
  const ende = q => {
    if (q.pointerId !== nr) return;
    for (const [n, f] of [['pointermove', bewege], ['pointerup', ende], ['pointercancel', ende]]) removeEventListener(n, f);
    const drauf = geist && q.type === 'pointerup' && ueber(q); geist?.remove(); $('buehne').classList.remove('ziel');
    const war = geist; setTimeout(() => { zieht = null; if (drauf) nimm(i); if (war) gezogen = Date.now(); if (z) brett(); }, 0); // erst der Klick, dann neu zeichnen
    if (war && !drauf) gezogen = Date.now();
  };
  zieht = true; addEventListener('pointermove', bewege); addEventListener('pointerup', ende); addEventListener('pointercancel', ende);
}
function warumNicht(p, g) { // falsches Glas angetippt: sagen, woran es liegt
  const f = p.hand[handWahl]; if (z.phase === 'aufbau' || z.spieler[z.dran] !== p || !p.gelegt || p.trost || p.frei || f === undefined) return;
  const F = R.FARBEN[f]; ton('nein');
  hinweis(g === 3 ? (f === R.GOLD ? 'Gold darf nicht ins grüne Glas.' : `${F} passt noch in ein blaues Glas. Die passenden leuchten.`)
    : R.voll(p, g) ? `Das Glas ist voll.${R.passtBlau(p, f) ? '' : ' Leg den Stein ins grüne Tauschglas.'}` : `${F} ist in diesem Glas schon drin.${R.passtBlau(p, f) ? '' : ' Leg den Stein ins grüne Tauschglas.'}`);
}
// Eigene Chips als Münzen, immer ganz unten
let muenzStand = '', dranTon = '';
function muenzen(p) {
  const el = $('muenzen'), l = z.phase === 'ende' ? [] : p.chips.map((c, i) => [c, i]).sort((a, b) => a[0].art - b[0].art), key = spielKey + l.length; el.hidden = !l.length;
  if (key === muenzStand) return; const neu = key.startsWith(spielKey) && muenzStand.startsWith(spielKey) ? p.chips.length - 1 : -1; muenzStand = key;
  el.innerHTML = '<span>Deine Münzen</span><div>' + l.map(([c, i]) => `<b class="muenze m${c.art} ${i === neu ? 'neu' : ''}" role="img" aria-label="${R.CHIPNAME[c.art]} ${c.w}">${c.w}</b>`).join('') + '</div>';
}
function brett() {
  if (zieht) return; // während des Ziehens nichts austauschen
  const p = z.spieler.find(q => q.id === ich), el = $('brett');
  // Wer dran ist, braucht Platz für die eigene Torte: oben werden die Karten flach
  document.body.classList.toggle('ichdran', !tafel && (z.phase === 'legen' || z.phase === 'gold') && z.spieler[z.dran] === p && (!flug || flug.id === ich));
  let h = '', teile = [];
  if (rollt && z.spieler[z.dran]?.id === ich && z.phase !== 'ende') { el.innerHTML = '<h2>Der Würfel rollt …</h2>' + glaeser(p, false); return; }
  const kommt = (q, i) => (flug?.id === q.id && i >= flug.da) || (i === 0 && unterwegs.has(q.id + '-hand')) ? 'kommt' : ''; // noch in der Luft
  const noch = halt && z.spieler.find(q => q.id === halt.id);
  if (noch) { el.innerHTML = `<h2>${halt.text}</h2><div class="reihe"></div>` + glaeser(noch, false); muenzen(p); return; }
  const handReihe = () => '<div class="reihe">' + p.hand.map((f, i) => `<button type="button" class="zw ${i === handWahl && !flug ? 'an' : ''} ${kommt(p, i)}" data-platz="${i}" data-hand="${i}">${wuerfelBild(f)}</button>`).join('') + '</div>';
  if (handWahl >= p.hand.length) handWahl = 0;
  const fehlt = q => z.spieler.filter(q).map(s => esc(name(s.id))).join(' und ');
  if (z.phase === 'aufbau') {
    h = p.hand.length ? '<h2>Lege in jedes leuchtende Glas einen Zuckerwürfel</h2>' + handReihe() : `<h2>Warte auf ${fehlt(s => s.hand.length)}</h2>`;
    h += glaeser(p, true);
  } else if (z.phase === 'legen' && z.spieler[z.dran] === p && !p.gelegt) {
    const key = spielKey + z.runde; if (auswahl.key !== key) auswahl = { key, i: null, d: [0, 0] };
    h = `<h2 class="knapp">${auswahl.i !== null ? 'Jetzt zieh es auf die Torte!' : p.offen.length > 1 ? 'Du bist dran! Such dir ein Teil aus' : 'Du bist dran! Nimm dein letztes Teil'}</h2>`;
    p.offen.forEach((t, i) => {
      teile.push({ t, d: auswahl.d[i] });
      h += `<div class="teil"><button type="button" class="karte ${auswahl.i === i ? 'schwebt' : ''}" data-teil="${i}" aria-label="Tortenteil ${i + 1}"><canvas width="690" height="114"></canvas></button><button type="button" class="drehen" data-dreh="${i}">Drehen</button></div>`;
    });
    h += glaeser(p, false);
  } else if (z.phase === 'ende') h = tabelle();
  else {
    const a = z.spieler[z.dran];
    if (a !== p) {
      h = `<h2>${esc(name(a.id))} ist dran</h2>`;
      h += `<div class="reihe fremd">${a.hand.map((f, i) => `<span class="zw ${kommt(a, i)}" data-platz="${i}">${wuerfelBild(f)}</span>`).join('')}</div>` + glaeser(a, false);
    } else if (flug?.id === ich) h = `<h2>${p.hand.length ? 'Gleich kommen deine Zuckerwürfel!' : 'Mal sehen, was es gibt …'}</h2>` + (p.hand.length ? handReihe() : '') + glaeser(p, false);
    else if (p.wurf) h = `<h2>Goldglas voll! Du darfst würfeln.</h2><button type="button" id="wuerfeln" aria-label="Würfeln"><span>${wuerfelHtml()}</span>Tippe auf den Würfel!</button>` + glaeser(p, false);
    else if (p.trost) h = '<h2>Nichts verbunden. Nimm dir einen Trostwürfel fürs grüne Glas.</h2>' + farbwahl(p, false) + glaeser(p, false);
    else if (p.frei && !p.hand.some(f => f !== R.GOLD)) h = `<h2>Such dir ${p.frei === 2 ? 'zwei Farben' : 'eine Farbe'} aus</h2>` + farbwahl(p, p.nurBlau) + glaeser(p, false);
    else if (p.hand.length) h = `<h2>${p.hand[handWahl] === R.GOLD && [0, 1, 2].every(g => R.voll(p, g)) ? 'Leere zuerst ein volles Glas' : p.hand[handWahl] !== R.GOLD && !R.passtBlau(p, p.hand[handWahl]) ? `${R.FARBEN[p.hand[handWahl]]} passt in kein blaues Glas mehr. Leg den Stein ins leuchtende Tauschglas!` : 'Tippe auf ein leuchtendes Glas'}</h2>` + handReihe() + glaeser(p, true);
    else h = `<h2>${[0, 1, 2].some(g => R.voll(p, g)) ? 'Ein Glas ist voll. Tippe es an!' : 'Drei Steine im Tauschglas: Tippe es an und tausche sie gegen einen neuen!'}</h2>` + glaeser(p, true);
  }
  el.innerHTML = h; muenzen(p);
  // Wer dran ist, sieht gelb und leicht wackelnd, was zu tun ist
  const tun = !tafel && (z.phase === 'aufbau' ? p.hand.length > 0 : z.phase !== 'ende' && z.spieler[z.dran] === p); el.querySelector('h2')?.classList.toggle('tun', tun);
  const dk = spielKey + z.runde + z.phase; if (tun && z.phase !== 'aufbau' && dranTon !== dk) { dranTon = dk; ton('dran'); }
  el.querySelectorAll('.teil canvas').forEach((c, i) => maleTeil(c, R.gedreht(R.TEILE[teile[i].t], teile[i].d), true));
  const an = (s, f) => el.querySelectorAll(s).forEach(b => b.onclick = () => f(b.dataset, b));
  el.querySelectorAll('[data-teil]').forEach(b => { b.onpointerdown = e => ziehen(e, b); b.onclick = e => { if (e.detail) return; const i = +b.dataset.teil; if (auswahl.i === i) nimm(i); else { auswahl.i = i; brett(); $('brett').querySelector(`[data-teil="${i}"]`)?.focus(); } }; }); // Tastatur: einmal wählen, nochmal legen
  an('[data-dreh]', d => { auswahl.d[+d.dreh] ^= 1; auswahl.i = +d.dreh; brett(); });
  an('#wuerfeln', () => tu({ a: 'wuerfeln' }));
  an('#ende', heim);
  an('#nochmal', () => { const r = netz.doc.start.reihe; starten(r, r[0]); });
  an('[data-hand]', d => { handWahl = +d.hand; brett(); });
  an('[data-nimm]', d => tu({ a: p.trost ? 'trost' : 'nimm', f: +d.nimm }));
  el.querySelectorAll('.glas:not(.geht)').forEach(b => b.onclick = () => warumNicht(p, +b.dataset.g));
  an('.glas.geht', d => {
    if ('leer' in d) tu({ a: 'leeren', g: +d.g });
    else if ('tausch' in d) tu({ a: 'tauschen' });
    else { const f = p.hand[handWahl]; handWahl = 0; ton('plopp', p.glas[d.g]?.length || p.gruen.length); tu({ a: 'rein', f, g: +d.g }); }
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
    `</table>${fertig ? '<button type="button" class="gross" id="nochmal">Noch eine Runde</button><button type="button" class="leise" id="ende">Zum Start</button>' : ''}`;
}

// Schwebt ein Teil, reicht auch ein Tipp auf die Torte
let tipp = null;
$('buehne').addEventListener('pointerdown', e => { tipp = e.target.closest('button') ? null : [e.clientX, e.clientY, Date.now()]; });
$('buehne').addEventListener('pointerup', e => { if (tipp && auswahl.i !== null && Date.now() - tipp[2] < 350 && Math.hypot(e.clientX - tipp[0], e.clientY - tipp[1]) < 10) nimm(auswahl.i); tipp = null; });

// ---------- Torten im Zimmer ----------
function modusGeaendert() {
  const m = szene.modus, b = document.body;
  if (m === 'normal' && anruf?.raum) anruf.kameraZurueck();
  b.classList.toggle('ar', m === 'ar'); b.classList.toggle('kamera', m === 'kamera');
  $('raum').hidden = m !== 'normal'; $('raus').hidden = m === 'normal';
  $('neuhin').hidden = m === 'normal' || (m === 'ar' && !szene.steht);
  $('arhilfe')?.remove();
  if (m === 'ar' && !szene.steht) {
    const d = document.createElement('div'); d.id = 'arhilfe'; d.className = 'meldung';
    d.textContent = szene.gefunden ? 'Tippe ins Bild, um deine Torte hinzustellen' : 'Bewege das Handy langsam über Tisch oder Boden'; $('meldungen').prepend(d);
  }
}
$('neuhin').onclick = () => szene.neuHinstellen();
$('raus').onclick = () => szene.beenden();
// Sagen, woran es wirklich liegt: Vorschau, fehlende Erlaubnis, belegt oder keine Kamera
function kameraGrund(f) {
  const regel = document.permissionsPolicy || document.featurePolicy;
  if (!navigator.mediaDevices || (regel?.allowsFeature && !regel.allowsFeature('camera')) || (f?.name === 'NotAllowedError' && window.top !== window)) return 'In der Vorschau ist die Kamera gesperrt. In der App auf dem Handy geht es.';
  if (f?.name === 'NotAllowedError') return 'Das Spiel darf die Kamera noch nicht benutzen. Erlaube sie in den Einstellungen vom Browser für diese Seite.';
  if (f?.name === 'NotFoundError') return 'An diesem Gerät habe ich keine Kamera gefunden.';
  return 'Die Kamera ist gerade belegt. Schließe andere Apps mit Kamera und tippe noch einmal.';
}
$('raum').onclick = async () => {
  const ar = await szene.kannAR();
  await anruf?.kameraFrei(); // ein Handy kann meist nur eine Kamera gleichzeitig benutzen, der Ton läuft weiter
  if (ar) { try { return await szene.starteAR(); } catch { /* weiter mit der einfachen Kamera-Ansicht */ } }
  try { await szene.starteKamera(); if (anruf?.an) await anruf.zeige(szene.raumBild()); }
  catch (f) { hinweis(kameraGrund(f)); await anruf?.kameraZurueck(); }
};
for (const id of ['oben', 'brett', 'werkzeug']) $(id).addEventListener('beforexrselect', e => e.preventDefault());
setInterval(() => { if (!netz) return; if (z) kopf(); else warteraum(); }, 5000);
window.__spiel = { get z() { return z; }, get ich() { return ich; }, get tafel() { return tafel; }, get koenige() { return koenige; }, toene: protokoll, tu };
startseite();
