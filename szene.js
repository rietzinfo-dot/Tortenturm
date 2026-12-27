// 3D-Torten: normale Ansicht, echtes AR (Android/ARCore) und Kamera-Ansicht als Ersatz (z. B. iPhone)
import * as THREE from 'three';
import { OrbitControls } from './OrbitControls.js';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js';
import { BREITE, GOLD, lage, verbindungen } from './regeln.js';

export const TON = ['#9fd0f5', '#f25cb0', '#86d13f', '#6a4cc0', '#f98f2b', '#f2b90f'];
const TEIG = '#fbe08a', RAND = '#f6bf62';
const B = 0.24, H = 0.04, T = 0.11, FUSS = 0.075;

// Malt ein Tortenteil; wird für die Karten unten UND als Oberfläche der 3D-Torte benutzt
export function maleTeil(cv, teil, symbole) {
  const c = cv.getContext('2d', { willReadFrequently: true }), w = cv.width, h = cv.height, u = w / BREITE; // im normalen Speicher: den Grafikspeicher leert das Handy, wenn das Spiel im Hintergrund ist
  c.fillStyle = TEIG; c.fillRect(0, 0, w, h);
  c.fillStyle = RAND; c.fillRect(0, 0, u * 2.4, h); c.fillRect(w - u * 2.4, 0, u * 2.4, h);
  for (const s of teil.streifen) {
    c.fillStyle = TON[s.f]; c.fillRect(s.x * u, 0, s.b * u, h);
    c.fillStyle = 'rgba(0,0,0,.10)'; c.fillRect(s.x * u, 0, Math.max(1, u * .12), h); c.fillRect((s.x + s.b) * u - u * .12, 0, Math.max(1, u * .12), h);
  }
  let z = 17;
  for (let i = 0; i < 130; i++) { // Krümel
    z = (z * 16807) % 2147483647; const x = z % w; z = (z * 16807) % 2147483647; const y = z % h;
    c.fillStyle = i % 2 ? 'rgba(255,255,255,.22)' : 'rgba(90,40,0,.10)';
    c.beginPath(); c.arc(x, y, u * (.12 + (i % 5) * .05), 0, 7); c.fill();
  }
  c.fillStyle = '#5a1b22';
  for (const x of [u * .9, w - u * 1.9]) for (const y of [-h * .12, h * .88]) { c.beginPath(); c.roundRect(x, y, u, h * .24, u * .5); c.fill(); }
  if (!symbole) return;
  for (const s of teil.streifen) {
    const l = [...Array(s.s).fill('s'), ...Array(s.w).fill('w')];
    l.forEach((a, i) => symbol(c, (s.x + s.b / 2) * u, h * (i + 1) / (l.length + 1), u * 1.25, a === 's' ? 's' : s.f));
  }
  for (const x of teil.gold) symbol(c, x * u, h / 2, u * 1.3, GOLD);
}
function symbol(c, x, y, r, a) {
  c.save(); c.translate(x, y); c.lineJoin = 'round'; c.beginPath();
  if (a === 's') for (let i = 0; i < 10; i++) { const q = i % 2 ? r * .55 : r * 1.2, w = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(Math.cos(w) * q, Math.sin(w) * q); }
  else for (let i = 0; i < 6; i++) { const w = i * Math.PI / 3; c.lineTo(Math.cos(w) * r, Math.sin(w) * r); }
  c.closePath(); c.fillStyle = a === 's' ? '#fffbe8' : TON[a]; c.strokeStyle = a === 's' ? '#b4561c' : '#fff'; c.lineWidth = r * .32; c.stroke(); c.fill();
  if (a !== 's') { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.moveTo(-r * .55, -r * .5); c.lineTo(r * .1, -r * .6); c.lineTo(-r * .2, 0); c.closePath(); c.fill(); }
  c.restore();
}

const geoWuerfel = new THREE.IcosahedronGeometry(0.0062, 0);
const sternForm = new THREE.Shape();
for (let i = 0; i < 10; i++) { const q = i % 2 ? .0038 : .0085, w = Math.PI / 2 + i * Math.PI / 5; sternForm[i ? 'lineTo' : 'moveTo'](Math.cos(w) * q, Math.sin(w) * q); }
const geoStern = new THREE.ExtrudeGeometry(sternForm, { depth: .003, bevelEnabled: true, bevelSize: .001, bevelThickness: .001, bevelSegments: 1 });
const matWuerfel = TON.map((t, i) => new THREE.MeshStandardMaterial({ color: t, roughness: .25, metalness: i === GOLD ? .55 : 0, flatShading: true, emissive: t, emissiveIntensity: .25 }));
const matStern = new THREE.MeshStandardMaterial({ color: '#fff6cf', emissive: '#ffcf4a', emissiveIntensity: .35, roughness: .5 });
const geoHof = new THREE.CircleGeometry(.0088, 6), matHof = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const matSahne = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: .7 });
const weltX = x => (x / BREITE - .5) * B;

function baueTeil3D(e) {
  const teil = lage(e), g = new THREE.Group();
  const cv = document.createElement('canvas'); cv.width = 736; cv.height = 128; maleTeil(cv, teil, false);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const hinten = tex.clone(); hinten.wrapS = THREE.RepeatWrapping; hinten.repeat.x = -1; hinten.offset.x = 1;
  const m = t => new THREE.MeshStandardMaterial({ map: t, roughness: .85 });
  const seite = new THREE.MeshStandardMaterial({ color: RAND, roughness: .9 }), vorn = m(tex);
  const k = new THREE.Mesh(new RoundedBoxGeometry(B, H, T, 3, .004), [seite, seite, vorn, vorn, vorn, m(hinten)]);
  g.add(k);
  const setze = (geo, mat, x, y) => { for (const v of [1, -1]) { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, v * (T / 2 + .0015)); if (v < 0) q.rotation.y = Math.PI; g.add(q); if (geo === geoWuerfel) { const o = new THREE.Mesh(geoHof, matHof); o.position.set(x, y, v * (T / 2 + .0006)); if (v < 0) o.rotation.y = Math.PI; g.add(o); } } };
  for (const s of teil.streifen) {
    const l = [...Array(s.s).fill('s'), ...Array(s.w).fill('w')];
    l.forEach((a, i) => setze(a === 's' ? geoStern : geoWuerfel, a === 's' ? matStern : matWuerfel[s.f], weltX(s.x + s.b / 2), H / 2 - H * (i + 1) / (l.length + 1)));
  }
  for (const x of teil.gold) setze(geoWuerfel, matWuerfel[GOLD], weltX(x), 0);
  g.userData.frisch = () => { maleTeil(cv, teil, false); tex.needsUpdate = hinten.needsUpdate = true; };
  g.userData.frei = () => { k.geometry.dispose(); k.material.forEach(q => q.dispose()); tex.dispose(); hinten.dispose(); };
  return g;
}
function schild(text) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 112; const c = cv.getContext('2d', { willReadFrequently: true });
  const male = () => {
  c.clearRect(0, 0, 512, 112); c.fillStyle = '#fffdf6'; c.strokeStyle = '#8b2f3c'; c.lineWidth = 8; c.beginPath(); c.roundRect(6, 6, 500, 100, 46); c.fill(); c.stroke();
  c.fillStyle = '#6d1f2c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 62px system-ui, sans-serif'; c.fillText(text, 256, 60, 450);
  };
  male();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(.16, .035), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
  m.userData.frisch = () => { male(); t.needsUpdate = true; }; return m;
}
// Goldene Krone mit bunten Kugeln, Unterkante bei y = 0
function krone3D() {
  const g = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: '#ffc61a', roughness: .3, metalness: .15, side: THREE.DoubleSide, emissive: '#a86a00', emissiveIntensity: .35 }), N = 8, r = .046;
  const reif = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.06, r, .03, 40, 1, true), gold); reif.position.y = .015; g.add(reif);
  const samt = new THREE.Mesh(new THREE.SphereGeometry(r * .94, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ff0080', roughness: .8 })); samt.position.y = .012; samt.scale.y = .7; g.add(samt);
  const zacke = new THREE.ConeGeometry(.0185, .036, 4), kugel = new THREE.SphereGeometry(.0068, 14, 10), stein = new THREE.SphereGeometry(.0058, 12, 8);
  const bunt = ['#ff0080', '#22c55e', '#29a8ff', '#8a4dff'].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .25 }));
  for (let i = 0; i < N; i++) {
    const w = i / N * Math.PI * 2, x = Math.sin(w) * r * 1.05, z = Math.cos(w) * r * 1.05;
    const q = new THREE.Mesh(zacke, gold); q.position.set(x, .046, z); q.rotation.y = w; q.scale.z = .4; g.add(q);
    const k = new THREE.Mesh(kugel, bunt[i % 4]); k.position.set(x, .067, z); g.add(k);
    const e = new THREE.Mesh(stein, bunt[(i + 2) % 4]); e.position.set(x * 1.01, .015, z * 1.01); g.add(e);
  }
  return g;
}
const fussProfil = [[0, 0], [.075, 0], [.078, .006], [.04, .014], [.026, .03], [.026, .045], [.05, .058], [.15, .062], [.155, .07], [.15, .075], [0, .075]].map(p => new THREE.Vector2(...p));

export class Szene {
  constructor(buehne, overlay) {
    this.buehne = buehne; this.overlay = overlay; this.oben = 0; this.torten = {}; this.fokus = null; this.modus = 'normal'; this.beiModus = () => {};
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = THREE.NoToneMapping; r.xr.enabled = true;
    buehne.prepend(r.domElement);
    this.s = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(38, 1, .01, 30); this.cam.position.set(0, .5, 1.4);
    this.s.add(new THREE.HemisphereLight('#ffffff', '#ffe2bd', 2.1));
    const l = new THREE.DirectionalLight('#fff4e0', 1.5); l.position.set(.8, 2, 1.6); this.s.add(l);
    const l2 = new THREE.DirectionalLight('#ffffff', .6); l2.position.set(-.8, 1, -1.6); this.s.add(l2);
    this.welt = new THREE.Group(); this.s.add(this.welt);
    this.tisch = new THREE.Mesh(new THREE.CylinderGeometry(.85, .85, .03, 72), new THREE.MeshStandardMaterial({ color: '#e9b98a', roughness: .8 }));
    this.tisch.position.y = -.0155; this.welt.add(this.tisch);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.07, .09, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f25cb0' }));
    this.ring.matrixAutoUpdate = false; this.ring.visible = false; this.s.add(this.ring);
    this.orbit = new OrbitControls(this.cam, r.domElement);
    Object.assign(this.orbit, { enablePan: false, enableDamping: true, minDistance: .35, maxDistance: 4, maxPolarAngle: 1.53 });
    this.ziel = null; this.orbit.addEventListener('start', () => { this.ziel = null; });
    this.uhr = new THREE.Clock(); this.anim = [];
    new ResizeObserver(() => this.groesse()).observe(buehne); this.groesse();
    r.setAnimationLoop((t, f) => this.bild(f));
    // Zurück aus WhatsApp oder nach einem Grafik-Aussetzer: alle gemalten Bilder neu auftragen, sonst werden Schichten schwarz
    r.domElement.addEventListener('webglcontextrestored', () => this.auffrischen());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.auffrischen(); }); addEventListener('pageshow', () => this.auffrischen());
    this.gesten();
  }
  groesse() {
    if (this.r.xr.isPresenting) return;
    const w = this.buehne.clientWidth || 1, h = this.buehne.clientHeight || 1;
    // Die Bühne reicht hinter die Mitspielerfenster. Gerechnet wird mit der freien Höhe darunter, gezeichnet wird bis ganz oben
    const frei = this.frei = Math.max(120, h - this.oben);
    this.r.setSize(w, h); this.cam.aspect = w / frei; this.cam.setViewOffset(w, frei, 0, frei - h, w, h);
    if (this.modus === 'normal') this.schaue(this.fokus, this.ganz);
    this.r.render(this.s, this.cam); // sofort neu zeichnen, sonst ist die Torte beim Größenwechsel kurz weg
  }
  auffrischen() { for (const t of Object.values(this.torten)) { t.teile.forEach(q => q.userData.frisch()); t.schild?.userData.frisch(); } }
  leeren() { for (const t of Object.values(this.torten)) { t.teile.forEach(q => q.userData.frei()); this.welt.remove(t.g); } this.torten = {}; }
  // liste: [{id,name,torte,krone}]
  zeige(liste, sofort) {
    const ids = liste.map(p => p.id).join();
    if (ids !== this.ids || liste.some(p => this.torten[p.id] && this.torten[p.id].teile.length > p.torte.length)) { this.leeren(); this.ids = ids; sofort = true; }
    let gewachsen = false;
    liste.forEach(p => {
      let t = this.torten[p.id];
      if (!t) {
        t = this.torten[p.id] = { g: new THREE.Group(), teile: [] };
        t.g.visible = p.id === this.fokus; // es ist immer nur eine Torte zu sehen
        t.g.add(new THREE.Mesh(new THREE.LatheGeometry(fussProfil, 48), new THREE.MeshStandardMaterial({ color: '#5fc3c9', roughness: .35 })));
        
        const sch = new THREE.Mesh(new THREE.CircleGeometry(.13, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .13, depthWrite: false }));
        sch.position.y = .001; t.g.add(sch);
        this.welt.add(t.g);
      }
      if (t.name !== p.name) { // auch, wenn jemand die Torte übernimmt
        if (t.schild) { t.g.remove(t.schild); t.schild.geometry.dispose(); t.schild.material.map.dispose(); t.schild.material.dispose(); }
        const n = t.schild = schild(p.name); n.position.set(0, .022, .083); n.rotation.x = -.25; t.g.add(n); t.name = p.name;
      }
      while (t.teile.length < p.torte.length) {
        const e = t.teile.length, q = baueTeil3D(p.torte[e]), y = FUSS + H * (e + .5);
        q.position.y = y; t.g.add(q); t.teile.push(q); if (p.id === this.fokus) gewachsen = true;
        if (!sofort && e > 0) {
          q.position.y = y + .35; this.lauf(.8, k => { q.position.y = y + .35 * (1 - sprung(k)); q.rotation.z = .16 * Math.max(0, 1 - k * 2.75); }); // schwebt schräg heran und setzt gerade auf
          this.leuchte(t, p.torte.slice(0, e + 1));
        }
      }
      if (p.krone && !t.krone) {
        const k = t.krone = new THREE.Group();
        const sockel = new THREE.Mesh(new RoundedBoxGeometry(B, .014, T, 2, .006), matSahne); k.add(sockel);
        for (let j = 0; j < 7; j++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.012, 14, 10), matSahne); b.position.set((j - 3) * .034, .012, .03); k.add(b); const b2 = b.clone(); b2.position.z = -.03; k.add(b2); }
        const st = krone3D(); st.position.y = .016; k.add(st); t.stern = st;
        const y = FUSS + H * p.torte.length + .007; t.g.add(k);
        this.lauf(1.1, q => { k.position.y = y + .4 * (1 - sprung(q)); });
      }
    });
    if (gewachsen) this.schaue(this.fokus);
  }
  // Wo ein Feld der Torte auf dem Bildschirm liegt: platz = [Schicht, x, Höhe 0..1]
  stelle(id, [e, x, h]) {
    const r = this.buehne.getBoundingClientRect(), t = this.torten[id]; if (!t || this.modus === 'ar') return { x: r.left + r.width / 2, y: r.top + r.height / 2, g: 20 };
    this.cam.updateMatrixWorld(); t.g.updateWorldMatrix(true, false);
    const p = t.g.localToWorld(new THREE.Vector3(weltX(x), FUSS + H * (e + 1 - h), T / 2)), q = p.clone().add(new THREE.Vector3(0, .0124, 0)); p.project(this.cam); q.project(this.cam);
    const rand = (v, a, b) => Math.min(b, Math.max(a, v)); return { x: r.left + rand((p.x + 1) / 2, .03, .97) * r.width, y: r.top + rand((1 - p.y) / 2, .03, .97) * r.height, g: rand((q.y - p.y) / 2 * r.height, 10, 40) };
  }
  leuchte(t, torte) {
    for (const v of verbindungen(torte)) for (const { e, s } of v.kette) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(s.b / BREITE * B + .002, H + .001, T + .004), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false }));
      m.position.set(weltX(s.x + s.b / 2), FUSS + H * (e + .5), 0); t.g.add(m);
      this.lauf(3, k => { m.material.opacity = k < .25 ? 0 : .6 * Math.abs(Math.sin((k - .25) * Math.PI * 4)); }, () => { t.g.remove(m); m.geometry.dispose(); m.material.dispose(); });
    }
  }
  lauf(dauer, f, ende) { f(0); this.anim.push({ t: 0, ab: performance.now(), dauer, f, ende }); }
  // Zeigt eine Torte. Im Spiel folgt die Kamera den obersten Schichten, ganz = komplette Torte
  schaue(id, ganz = false) {
    this.fokus = id; this.ganz = ganz;
    for (const [k, t] of Object.entries(this.torten)) t.g.visible = k === id;
    const oben = (this.torten[id]?.teile.length || 1) * H + FUSS + (ganz ? .15 : .012);
    const luft = Math.max(.5, 1 - 84 / (this.frei || 400)), v = Math.tan(this.cam.fov * Math.PI / 360), breit = B * .535 / v / this.cam.aspect;
    // So groß wie möglich: die Torte füllt die ganze Breite, dazu so viele Schichten, wie dann in die Höhe passen, mindestens drei (soweit vorhanden)
    const hoch = ganz ? oben : Math.min(oben, Math.max(H * Math.min(3, this.torten[id]?.teile.length || 1) + .03, breit * 2 * v * luft));
    const d = Math.max(hoch / 2 / v / luft, breit) + T / 2;
    const c = new THREE.Vector3(0, oben - hoch / 2, 0);
    this.ziel = { c, p: c.clone().add(new THREE.Vector3(0, d * .13, d)) };
  }
  bild(frame) {
    const dt = Math.min(this.uhr.getDelta(), .05); // Abläufe folgen der echten Zeit, auch wenn das Handy ruckelt: Töne und Würfel hängen daran
    for (const a of this.anim.slice()) { a.t = (performance.now() - a.ab) / 1000 / a.dauer; a.f(Math.min(a.t, 1)); if (a.t >= 1) { this.anim.splice(this.anim.indexOf(a), 1); a.ende?.(); } }
    for (const t of Object.values(this.torten)) { if (t.stern) t.stern.rotation.y += dt * 1.1; }
    if (this.modus === 'normal') {
      if (this.ziel) {
        const k = 1 - Math.exp(-dt * 5); this.orbit.target.lerp(this.ziel.c, k); this.cam.position.lerp(this.ziel.p, k);
        if (this.cam.position.distanceTo(this.ziel.p) < .002) this.ziel = null;
      }
      this.orbit.update();
    } else if (this.modus === 'ar' && frame && this.suche && !this.steht) {
      const h = frame.getHitTestResults(this.suche)[0];
      this.ring.visible = !!h;
      if (h) { this.ring.matrix.fromArray(h.getPose(this.r.xr.getReferenceSpace()).transform.matrix); if (!this.gefunden) { this.gefunden = true; this.beiModus(); } }
    } else if (this.modus === 'kamera' && this.lage) this.kameraLage();
    this.r.render(this.s, this.cam);
    if (this.misch && this.modus === 'kamera') this.mischen();
  }
  async kannAR() { try { return !!(await navigator.xr?.isSessionSupported('immersive-ar')); } catch { return false; } }
  async starteAR() {
    const session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay'], domOverlay: { root: this.overlay } });
    this.r.xr.setReferenceSpaceType('local'); await this.r.xr.setSession(session);
    this.modus = 'ar'; this.tisch.visible = false; this.welt.visible = false; this.steht = false; this.gefunden = false;
    session.requestReferenceSpace('viewer').then(v => session.requestHitTestSource({ space: v })).then(s => { this.suche = s; });
    session.addEventListener('select', () => {
      if (this.steht || !this.ring.visible) return;
      this.welt.position.setFromMatrixPosition(this.ring.matrix);
      const c = this.r.xr.getCamera().position; this.welt.rotation.y = Math.atan2(c.x - this.welt.position.x, c.z - this.welt.position.z);
      this.welt.visible = true; this.steht = true; this.ring.visible = false; this.beiModus();
    });
    session.addEventListener('end', () => { this.suche = null; this.ring.visible = false; this.zurueck(); });
    this.beiModus();
  }
  neuHinstellen() {
    if (this.modus === 'ar') { this.steht = false; this.gefunden = false; this.welt.visible = false; } else this.kameraNeu = true;
    this.beiModus();
  }
  async starteKamera() {
    const D = window.DeviceOrientationEvent;
    if (D?.requestPermission) { try { await D.requestPermission(); } catch { /* ohne Bewegung weiter */ } }
    const hole = () => navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    // Manche Handys geben die Kamera erst nach einem Moment wieder frei: dann noch einmal versuchen
    this.strom = await hole().catch(async f => { if (!['NotReadableError', 'AbortError'].includes(f.name)) throw f; await new Promise(r => setTimeout(r, 900)); return hole(); });
    const v = this.video = document.createElement('video'); Object.assign(v, { srcObject: this.strom, playsInline: true, muted: true, autoplay: true }); v.className = 'kamerabild';
    this.buehne.prepend(v); v.play().catch(() => {});
    this.modus = 'kamera'; this.orbit.enabled = false; this.tisch.visible = false; this.kameraNeu = true; this.lage = { alpha: 0, beta: 75, gamma: 0 };
    this.horcher = e => { if (e.beta !== null) this.lage = e; }; addEventListener('deviceorientation', this.horcher);
    this.cam.position.set(0, 0, 0); this.cam.fov = 55; this.cam.updateProjectionMatrix(); this.beiModus();
  }
  // Was die anderen im Anruf sehen, während die Torten im Zimmer stehen: Zimmer + Torten
  raumBild() {
    const c = document.createElement('canvas'); c.width = 360; c.height = Math.round(360 * this.buehne.clientHeight / this.buehne.clientWidth / 2) * 2;
    this.misch = c.getContext('2d'); return c.captureStream(15).getVideoTracks()[0];
  }
  mischen() {
    const jetzt = performance.now(); if (jetzt - (this.mischZeit || 0) < 60) return; this.mischZeit = jetzt;
    const c = this.misch, w = c.canvas.width, h = c.canvas.height, v = this.video;
    if (v?.videoWidth) { const k = Math.max(w / v.videoWidth, h / v.videoHeight); c.drawImage(v, (w - v.videoWidth * k) / 2, (h - v.videoHeight * k) / 2, v.videoWidth * k, v.videoHeight * k); }
    c.drawImage(this.r.domElement, 0, 0, w, h);
  }
  kameraLage() {
    const g = THREE.MathUtils.degToRad, o = g(screen.orientation?.angle || 0);
    this.cam.quaternion.setFromEuler(new THREE.Euler(g(this.lage.beta), g(this.lage.alpha || 0), -g(this.lage.gamma), 'YXZ'))
      .multiply(new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -o));
    if (this.kameraNeu) {
      this.kameraNeu = false; const v = new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion); v.y = 0; v.normalize();
      this.welt.position.copy(v.multiplyScalar(.95)); this.welt.position.y = -.3; this.welt.rotation.y = Math.atan2(-this.welt.position.x, -this.welt.position.z);
    }
  }
  beenden() { if (this.modus === 'ar') this.r.xr.getSession()?.end(); else this.zurueck(); }
  zurueck() {
    this.misch = null;
    if (this.strom) { this.strom.getTracks().forEach(t => t.stop()); this.strom = null; this.video.remove(); removeEventListener('deviceorientation', this.horcher); }
    this.modus = 'normal'; this.orbit.enabled = true; this.tisch.visible = this.welt.visible = true;
    this.welt.position.set(0, 0, 0); this.welt.rotation.y = 0; this.welt.scale.setScalar(1);
    this.cam.fov = 38; this.cam.up.set(0, 1, 0); this.cam.position.set(0, .5, 1.4); this.cam.scale.set(1, 1, 1);
    setTimeout(() => { this.groesse(); this.schaue(this.fokus); this.beiModus(); }, 60);
  }
  gesten() { // zwei Finger: Größe und Drehung der Torten im Zimmer
    let s = null; const m = e => { const [a, b] = e.touches, x = b.clientX - a.clientX, y = b.clientY - a.clientY; return [Math.hypot(x, y), Math.atan2(y, x)]; };
    this.buehne.addEventListener('touchstart', e => { if (this.modus !== 'normal' && e.touches.length === 2) s = [...m(e), this.welt.scale.x, this.welt.rotation.y]; }, { passive: true });
    this.buehne.addEventListener('touchmove', e => {
      if (!s || e.touches.length !== 2) return; const [l, w] = m(e);
      this.welt.scale.setScalar(Math.min(5, Math.max(.3, s[2] * l / s[0]))); this.welt.rotation.y = s[3] - (w - s[1]);
    }, { passive: true });
    this.buehne.addEventListener('touchend', () => { s = null; });
  }
}
function sprung(k) { // weich aufsetzen mit kleinem Hüpfer
  const n = 7.5625, d = 2.75;
  if (k < 1 / d) return n * k * k; if (k < 2 / d) return n * (k -= 1.5 / d) * k + .75;
  if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + .9375; return n * (k -= 2.625 / d) * k + .984375;
}
