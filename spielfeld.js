// Das Spielfeld nach jeder Runde: ein Rundweg mit 20 Feldern. Jeder Stern (und am Ende jeder Chip-Punkt) = ein Feld vorwärts.
import { Figur } from './figuren.js';
import { TON } from './szene.js';
import { ton } from './toene.js';
export const FELDER = 20;
const FARBE = ['#ff0080', '#0a8f3c', '#6a4cc0', '#d35400'];
// Feld 0 unten links, dann im Uhrzeigersinn außen um ein 6x6-Raster
const ort = f => f < 5 ? [0, 5 - f] : f < 10 ? [f - 5, 0] : f < 15 ? [5, f - 10] : [20 - f, 5];
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

// leute: [{id,name,fig}] (fig fehlt bei Menschen), start: {id: Punkte}, stufen: [{titel, ziel:{id:Punkte}}]
// ich = eigene Figur: die zieht man selbst (leuchtendes Feld antippen oder Figur ziehen). gilt() = false bricht ab (neues Spiel). nachStufe(i) nach jeder Stufe.
export async function spielfeld(eltern, leute, start, stufen, { ich = null, tempo = 420, gilt = () => true, nachStufe = () => {} } = {}) {
  const el = document.createElement('div'); el.id = 'spielfeld'; const punkte = { ...start };
  el.innerHTML = `<div class="weg">${Array.from({ length: FELDER }, (_, f) => { const [x, y] = ort(f); return `<div data-feld="${f}" class="feld ${f ? '' : 'startfeld'}" style="left:${x / .06}%;top:${y / .06}%;--c:${f ? TON[f % 5] : '#fff'}">${f || 'Start'}</div>`; }).join('')}
    <div class="innen"><h2></h2><ul>${leute.map(p => `<li data-id="${esc(p.id)}"><b>${esc(p.name)}</b><span></span></li>`).join('')}</ul><p></p><button type="button" class="gross" id="feldweiter" hidden>Weiter</button></div></div>`;
  const weg = el.querySelector('.weg'), steine = {}, zeile = id => el.querySelector(`li[data-id="${CSS.escape(id)}"]`);
  leute.forEach((p, i) => {
    const s = steine[p.id] = document.createElement('div'); s.className = 'stein';
    if (p.fig !== undefined) { s.figur = new Figur(p.fig, false); s.append(s.figur.el); }
    else s.innerHTML = `<div class="pueppchen" style="--c:${FARBE[i]}"><i>${esc(p.name[0])}</i></div>`;
    weg.append(s);
  });
  // Stehen mehrere auf einem Feld, werden sie kleiner und teilen es sich
  const ordne = () => { for (let f = 0; f < FELDER; f++) { const da = leute.filter(p => punkte[p.id] % FELDER === f); da.forEach((p, i) => {
    const q = steine[p.id].style, eng = da.length > 1; q.setProperty('--dx', eng ? (i % 2 ? 27 : -27) + '%' : '0%'); q.setProperty('--dy', da.length > 2 ? (i > 1 ? 22 : -24) + '%' : '0%'); q.setProperty('--g', eng ? .62 : 1); q.zIndex = 2 + i; }); } };
  const setze = id => { const [x, y] = ort(punkte[id] % FELDER), s = steine[id]; s.style.left = x / .06 + '%'; s.style.top = y / .06 + '%'; s.dataset.punkte = punkte[id]; s.classList.toggle('rum', punkte[id] >= FELDER); zeile(id).querySelector('span').textContent = punkte[id]; ordne(); };
  leute.forEach(p => setze(p.id)); eltern.append(el);
  const warte = ms => new Promise(f => setTimeout(f, ms)), text = t => { el.querySelector('p').textContent = t; };
  const hopp = async (id, bis) => { let n = 0; while (punkte[id] < bis) { punkte[id]++; setze(id); ton('schritt', n++); await warte(tempo); } };
  // Wartet, bis der Spieler ein leuchtendes Feld wählt. Gibt die Punktzahl zurück, zu der er zieht.
  const waehle = (id, ziel) => new Promise(fertig => {
    const s = steine[id], von = punkte[id], felder = [...el.querySelectorAll('.feld')], geht = new Map();
    for (let q = von + 1; q <= ziel; q++) geht.set(q % FELDER, q);
    geht.forEach((q, f) => { felder[f].classList.add('geht'); felder[f].classList.toggle('ziel', q === ziel); felder[f].onclick = () => ende(q); });
    ton('dran'); s.classList.add('meiner'); const uhr = setTimeout(() => ende(ziel), 30000); // online soll niemand ewig warten
    const ende = q => { clearTimeout(uhr); if (q === ziel && q === punkte[id]) ton('schritt', 6); felder.forEach(f => { f.classList.remove('geht', 'ziel'); f.onclick = null; }); s.classList.remove('meiner', 'gezogen'); s.style.translate = ''; s.onpointerdown = s.onpointermove = s.onpointerup = s.onpointercancel = null; fertig(q); };
    let ab = null;
    s.onpointerdown = e => { ab = [e.clientX, e.clientY]; s.setPointerCapture(e.pointerId); s.classList.add('gezogen'); };
    s.onpointermove = e => { if (ab) s.style.translate = `${e.clientX - ab[0]}px ${e.clientY - ab[1]}px`; };
    s.onpointercancel = () => { ab = null; s.style.translate = ''; s.classList.remove('gezogen'); };
    s.onpointerup = e => {
      if (!ab) return; const weit = Math.hypot(e.clientX - ab[0], e.clientY - ab[1]); s.onpointercancel(); if (weit < 10) return ende(von + 1); // Figur antippen = ein Feld
      const nah = [...geht].map(([f, q]) => { const b = felder[f].getBoundingClientRect(); return [Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) / b.width, q]; }).sort((a, b) => a[0] - b[0])[0];
      if (nah[0] < 1) { punkte[id] = nah[1]; setze(id); ende(nah[1]); }
    };
  });
  for (const [k, st] of stufen.entries()) {
    el.querySelector('h2').textContent = st.titel; await warte(700);
    let zog = false;
    for (const p of leute) {
      const plus = st.ziel[p.id] - punkte[p.id]; if (plus <= 0 || !gilt()) continue; zog = true;
      const s = steine[p.id], z = zeile(p.id); z.classList.add('zieht'); s.classList.add('zieht'); s.figur?.setze('froh'); z.querySelector('b').dataset.plus = '+' + plus;
      if (p.id === ich) while (punkte[p.id] < st.ziel[p.id]) { text(st.ziel[p.id] - punkte[p.id] > 1 ? 'Du bist dran! Zieh auf die leuchtenden Felder.' : 'Du bist dran! Zieh auf das leuchtende Feld.'); await hopp(p.id, await waehle(p.id, st.ziel[p.id])); text(''); }
      else await hopp(p.id, st.ziel[p.id]);
      await warte(500); z.classList.remove('zieht'); s.classList.remove('zieht'); s.figur?.setze('normal');
    }
    if (!zog && stufen.length === 1) el.querySelector('h2').textContent += ' Keine Sterne diesmal.';
    if (!gilt()) break; nachStufe(k); await warte(zog ? 350 : 600);
  }
  // bleibt stehen, bis man weitertippt (oder nach 20 Sekunden, falls online jemand wartet)
  if (gilt()) { const b = el.querySelector('#feldweiter'); b.hidden = false; el.classList.add('fertig'); await new Promise(f => { b.onclick = f; setTimeout(f, 20000); }); }
  el.remove();
}
