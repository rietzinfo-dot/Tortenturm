// Videoanruf im Spiel: direkte, verschlüsselte Verbindung zwischen den Handys (WebRTC).
// Die Kontaktaufnahme läuft über dieselben verschlüsselten Nachrichten wie das Spiel.
import { RELAIS } from './relais.js';
const EIS = [...RELAIS, { urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const kennung = () => Math.random().toString(36).slice(2, 10);

export class Anruf {
  constructor(netz, beiNeu) {
    this.netz = netz; this.beiNeu = beiNeu; this.an = false; this.leitung = {}; this.video = {}; this.versuche = {}; this.fragen = new Set();
    this.ton = null; this.bild = null; this.stumm = false; this.ohneBild = false; this.raum = false;
    netz.beiSignal = s => this.signal(s).catch(e => console.warn('Anruf', e.message));
    addEventListener('pointerdown', () => { for (const v of Object.values(this.video)) if (v.paused && v.srcObject) v.play().catch(() => {}); });
    setInterval(() => this.pruefen(), 2000);
  }
  element(id) {
    if (!this.video[id]) {
      const v = this.video[id] = document.createElement('video');
      v.autoplay = v.playsInline = true; v.setAttribute('playsinline', ''); v.muted = id === this.netz.ich; v.onresize = () => this.beiNeu();
    }
    return this.video[id];
  }
  async starten() {
    const bild = { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 20 } };
    const ton = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    const hole = c => navigator.mediaDevices.getUserMedia(c).catch(() => null);
    const s = await hole({ video: bild, audio: ton }) || await hole({ audio: ton }) || await hole({ video: bild });
    this.bildWunsch = bild; this.ton = s?.getAudioTracks()[0] || null; this.bild = s?.getVideoTracks()[0] || null;
    if (this.ton) this.ton.enabled = !this.stumm;
    this.an = true; this.netz.anruf = kennung(); this.eigenes(); this.netz.senden(); this.beiNeu();
    return !!s;
  }
  beenden() {
    this.an = false; this.versuche = {}; this.netz.anruf = null; this.ton?.stop(); this.bild?.stop(); this.ton = this.bild = null;
    for (const id of Object.keys(this.leitung)) this.trennen(id);
    this.eigenes(); this.netz.senden(); this.beiNeu();
  }
  stummschalten() { this.stumm = !this.stumm; if (this.ton) this.ton.enabled = !this.stumm; this.beiNeu(); }
  eigenes() {
    const v = this.element(this.netz.ich); v.srcObject = this.bild ? new MediaStream([this.bild]) : null;
    v.classList.toggle('spiegel', !this.raum); if (this.bild) v.play().catch(() => {});
  }
  // Andere Bildquelle senden, ohne den Anruf zu unterbrechen. null = nur Ton
  async zeige(spur) {
    if (this.bild && this.bild !== spur) this.bild.stop();
    this.bild = spur;
    for (const l of Object.values(this.leitung)) await l.vid?.sender.replaceTrack(spur).catch(() => {});
    this.eigenes(); this.beiNeu();
  }
  // Vor der Zimmeransicht die Selfie-Kamera freigeben, danach wiederholen. Der Ton läuft durch.
  async kameraFrei() { this.raum = true; if (this.an) await this.zeige(null); }
  async kameraZurueck() {
    this.raum = false; if (!this.an) return;
    for (let i = 0; i < 4 && !this.raum; i++) {
      const s = await navigator.mediaDevices.getUserMedia({ video: this.bildWunsch }).catch(() => null);
      if (s) { const t = s.getVideoTracks()[0]; if (this.raum || !this.an) t.stop(); else await this.zeige(t); return; }
      await new Promise(r => setTimeout(r, 700));
    }
  }
  trennen(id) { const l = this.leitung[id]; if (!l) return; l.pc.onconnectionstatechange = null; l.pc.close(); delete this.leitung[id]; if (this.video[id]) this.video[id].srcObject = null; }
  status(id) {
    if (id === this.netz.ich) return this.an ? (this.bild ? 'bild' : 'ton') : 'aus';
    if (!this.netz.anrufe[id]) return 'aus';
    return this.leitung[id]?.pc.connectionState === 'connected' ? 'bild' : this.versuche[id] > 2 ? 'gesperrt' : 'sucht'; // zwei Versuche gescheitert: ehrlich sagen, im Hintergrund weiter probieren
  }
  pruefen() {
    if (!this.an) return;
    for (const id of Object.keys(this.leitung)) if (!this.netz.online(id) && this.leitung[id].pc.connectionState !== 'connected') this.trennen(id);
    for (const [id, sitzung] of Object.entries(this.netz.anrufe)) {
      const l = this.leitung[id];
      if (l && !sitzung) { this.trennen(id); this.beiNeu(); continue; }
      if (!sitzung || !this.netz.online(id) || !(this.netz.ich < id)) continue; // genau eine Seite ruft an
      const tot = l && (l.sitzung !== sitzung || l.pc.connectionState === 'failed' || (l.pc.connectionState !== 'connected' && Date.now() - l.seit > 14000));
      if (!l || tot) this.rufe(id, sitzung);
    }
  }
  neu(id, sitzung, versuch) {
    this.trennen(id); this.versuche[id] = (this.versuche[id] || 0) + 1;
    const pc = new RTCPeerConnection({ iceServers: EIS });
    const l = this.leitung[id] = { pc, sitzung, versuch, seit: Date.now() }, strom = new MediaStream();
    pc.ontrack = e => { strom.addTrack(e.track); const v = this.element(id); if (v.srcObject !== strom) v.srcObject = strom; v.play().catch(() => {}); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'connected') { this.versuche[id] = 0; this.sparen(l); } if (pc.connectionState === 'disconnected') l.seit = Date.now(); this.beiNeu(); };
    return l;
  }
  async sparen(l) { // mobile Daten schonen: höchstens 250 kbit/s Bild je Mitspieler
    const p = l.vid?.sender.getParameters(); if (!p?.encodings?.length) return;
    p.encodings[0].maxBitrate = 250000; await l.vid.sender.setParameters(p).catch(() => {});
  }
  async fertig(pc) { // alle Verbindungswege sammeln, dann in einer Nachricht schicken
    if (pc.iceGatheringState !== 'complete') await new Promise(r => {
      let t = setTimeout(r, 2500);
      pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } });
      // Steht der Weg über den Vermittlungsserver, sind die direkten Wege längst dabei: nur noch kurz auf Nachzügler warten
      pc.addEventListener('icecandidate', e => { if (e.candidate?.type === 'relay') { clearTimeout(t); t = setTimeout(r, 500); } });
    });
    return pc.localDescription.sdp;
  }
  async rufe(id, sitzung) {
    const l = this.neu(id, sitzung, kennung());
    l.aud = l.pc.addTransceiver(this.ton || 'audio', { direction: 'sendrecv' });
    l.vid = l.pc.addTransceiver(this.bild || 'video', { direction: 'sendrecv' });
    await l.pc.setLocalDescription(await l.pc.createOffer());
    const sdp = await this.fertig(l.pc);
    if (this.leitung[id] === l) this.netz.signal({ an: id, art: 'frage', versuch: l.versuch, sitzung: this.netz.anruf, sdp });
  }
  async signal(s) {
    if (!this.an) return;
    if (s.art === 'frage') {
      if (this.fragen.has(s.versuch)) return; this.fragen.add(s.versuch); // kam über einen langsameren Vermittler nochmal, darf eine neuere Leitung nicht abreißen
      const l = this.neu(s.von, s.sitzung, s.versuch);
      await l.pc.setRemoteDescription({ type: 'offer', sdp: s.sdp });
      [l.aud, l.vid] = l.pc.getTransceivers();
      l.aud.direction = l.vid.direction = 'sendrecv';
      await l.aud.sender.replaceTrack(this.ton); await l.vid.sender.replaceTrack(this.bild);
      await l.pc.setLocalDescription(await l.pc.createAnswer());
      const sdp = await this.fertig(l.pc);
      if (this.leitung[s.von] === l) this.netz.signal({ an: s.von, art: 'antwort', versuch: s.versuch, sdp });
    } else if (s.art === 'antwort') {
      const l = this.leitung[s.von];
      if (l?.versuch === s.versuch && l.pc.signalingState === 'have-local-offer') await l.pc.setRemoteDescription({ type: 'answer', sdp: s.sdp });
    }
  }
}
