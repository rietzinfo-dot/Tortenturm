// Töne: freie Aufnahmen (CC0, siehe toene/QUELLEN.txt) und selbst gerechnete kurze Klänge
const NAMEN = ['yeah', 'combo', 'makellos', 'gewonnen', 'finale', 'levelup', 'powerup', 'schuetteln', 'wurf', 'muenze', 'muenzen', 'heben', 'legen'];
const LAUT = { yeah: .8, combo: .75, makellos: .8, gewonnen: .8, finale: .7, levelup: .7, powerup: .7, schuetteln: .5, wurf: .6, muenze: .5, muenzen: .5, heben: .35, legen: .6 };
let ac, summe, aus = false, leise = false; const puffer = {};
export const protokoll = []; // die letzten Töne, für die Tests
export const istAus = () => aus;
export function schalte(a) { aus = a; pegel(); }
export function imAnruf(j) { if (leise !== j) { leise = j; pegel(); } } // im Videoanruf leiser, damit man sich versteht
const pegel = () => { if (summe) summe.gain.value = aus ? 0 : leise ? .3 : .8; };
function wecken() { // Handys erlauben Ton erst nach der ersten Berührung
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); summe = ac.createGain(); summe.connect(ac.destination); pegel();
    for (const n of NAMEN) fetch(`toene/${n}.mp3`).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { puffer[n] = b; }).catch(() => {});
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
for (const e of ['pointerup', 'keydown', 'click']) addEventListener(e, wecken, true);
function klang(f, ab, dauer, { form = 'triangle', laut = .25, bis = f } = {}) {
  const t = ac.currentTime + ab, o = ac.createOscillator(), g = ac.createGain(); o.type = form; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(bis, t + dauer);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(laut, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dauer); o.connect(g).connect(summe); o.start(t); o.stop(t + dauer + .02);
}
const TONLEITER = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
const KLANG = {
  dran: () => { klang(659, 0, .14); klang(988, .11, .26); },
  plopp: n => klang(TONLEITER[n % 5] * .5, 0, .13, { form: 'sine', laut: .4, bis: TONLEITER[n % 5] }),
  schritt: n => klang(TONLEITER[Math.min(n, 9)], 0, .13, { form: 'square', laut: .07 }),
  bums: () => klang(150, 0, .22, { form: 'sine', laut: .6, bis: 48 }),
  glitzer: () => [0, 2, 4, 5, 7].forEach((i, k) => klang(TONLEITER[i] * 1.5, k * .055, .22, { laut: .12 })),
  schade: () => { klang(392, 0, .2, { laut: .2 }); klang(311, .17, .34, { laut: .2 }); },
  nein: () => klang(196, 0, .16, { form: 'square', laut: .07, bis: 150 })
};
export function ton(n, wert = 0, ab = 0) {
  protokoll.push(n); if (protokoll.length > 400) protokoll.shift();
  if (aus || !ac || ac.state !== 'running') return;
  if (ab) return void setTimeout(() => { spiele(n, wert); }, ab);
  spiele(n, wert);
}
function spiele(n, wert) {
  if (aus) return; if (KLANG[n]) return KLANG[n](wert);
  if (!puffer[n]) return; const q = ac.createBufferSource(), g = ac.createGain(); q.buffer = puffer[n]; g.gain.value = LAUT[n]; q.connect(g).connect(summe); q.start();
}
