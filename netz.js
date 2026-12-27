// Verbindet die Handys. Jedes Gerät schickt immer den ganzen bekannten Stand (sehr klein),
// verschlüsselt mit dem Code aus dem Link. Mehrere Vermittler gleichzeitig: fällt einer aus, läuft es weiter.
/* global mqtt */
const VERMITTLER = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const enc = new TextEncoder(), dec = new TextDecoder();

export function neuerCode() {
  const z = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), b => z[b % z.length]).join('');
}
export function zusammen(a, b) {
  if (b.start && (!a.start || b.start.n > a.start.n || (b.start.n === a.start.n && b.start.seed < a.start.seed))) a.start = b.start;
  for (const [id, s] of Object.entries(b.spieler || {})) {
    const alt = a.spieler[id];
    // v zählt hoch, wenn ein Platz zwischen Mensch und Computer wechselt; die neuere Fassung gewinnt immer
    const v = (s.v || 0) - (alt?.v || 0); if (alt && v) { if (v > 0) a.spieler[id] = s; continue; }
    const passt = q => a.start && q.n === a.start.n && q.seed === a.start.seed;
    if (!alt || s.n > alt.n || (s.n === alt.n && s.seed === alt.seed && s.log.length > alt.log.length) ||
        (s.n === alt.n && s.seed !== alt.seed && passt(s) && !passt(alt))) a.spieler[id] = s;
  }
  return a;
}

export class Netz {
  constructor(code, ich, neu) {
    this.code = code; this.ich = ich; this.neu = neu;
    this.doc = { start: null, spieler: {} };
    this.gesehen = {}; this.clients = []; this.dabei = false;
    this.anruf = null; this.anrufe = {}; this.beiSignal = () => {}; this.beiAntwort = () => {};
  }
  async verbinden() {
    if (this.key || this.baut) return; this.baut = true;
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('tortenturm-thema:' + this.code)));
    this.thema = 'tt26/' + Array.from(h.slice(0, 12), b => b.toString(16).padStart(2, '0')).join('');
    const k = await crypto.subtle.digest('SHA-256', enc.encode('tortenturm-schluessel:' + this.code));
    this.key = await crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['encrypt', 'decrypt']);
    for (const url of VERMITTLER) {
      const c = mqtt.connect(url, { connectTimeout: 8000, reconnectPeriod: 2500, keepalive: 25, clean: true });
      c.on('connect', () => { c.subscribe(this.thema + '/+'); this.senden(); this.neu(); });
      c.on('close', () => this.neu());
      c.on('error', () => {});
      c.on('message', (t, d, pk) => this.empfangen(d, pk.retain));
      this.clients.push(c);
    }
    setInterval(() => this.senden(), 4000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      for (const c of this.clients) if (!c.connected) c.reconnect();
      this.senden();
    });
  }
  get verbunden() { return this.clients.some(c => c.connected); }
  da(id) { return Date.now() - (this.gesehen[id] || 0) < 13000; } // wirklich ein Mensch am anderen Handy
  online(id) { return id === this.ich || !!this.doc.spieler[id]?.bot || Date.now() - (this.gesehen[id] || 0) < 13000; }
  async senden() {
    await this.paket('/' + this.ich, { von: this.dabei ? this.ich : null, anruf: this.anruf, doc: this.doc }, this.dabei);
  }
  signal(s) { return this.paket('/s-' + this.ich, { sig: { ...s, von: this.ich } }, false); }
  // bleibt beim Vermittler liegen, falls das Kind gerade noch in WhatsApp ist
  antworten(was, name) { return this.paket('/antwort', { antwort: { was, name, nr: neuerCode() } }, true); }
  async paket(ziel, inhalt, behalten) {
    if (!this.key) return;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const klar = enc.encode(JSON.stringify(inhalt));
    const geheim = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, klar));
    const paket = new Uint8Array(12 + geheim.length); paket.set(iv); paket.set(geheim, 12);
    for (const c of this.clients) if (c.connected) c.publish(this.thema + ziel, paket, { retain: behalten });
  }
  async empfangen(daten, alt) {
    try {
      const d = new Uint8Array(daten);
      const klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, this.key, d.slice(12));
      const m = JSON.parse(dec.decode(klar));
      if (m.antwort) return this.beiAntwort(m.antwort);
      if (m.sig) { if (m.sig.an === this.ich && !alt) this.beiSignal(m.sig); return; }
      const vorher = JSON.stringify(this.doc), warOnline = m.von === this.ich || this.da(m.von);
      zusammen(this.doc, m.doc);
      if (m.von && !alt) { this.gesehen[m.von] = Date.now(); if (m.von !== this.ich) this.anrufe[m.von] = m.anruf; }
      if (JSON.stringify(this.doc) !== vorher || (m.von && !warOnline)) this.neu();
    } catch { /* fremdes oder kaputtes Paket */ }
  }
}
