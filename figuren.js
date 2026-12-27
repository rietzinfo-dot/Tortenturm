// Die Computergegner: Face-Stage-Gesichter in Verkleidung. Alle Gesichter sind auf dasselbe Feld ausgerichtet
// (320x520, Augen bei 110/250 und 210/250), darum passt jede Verkleidung auf jede Grimasse.
const STIMMUNG = { normal: ['03', '16', '01'], froh: ['06', '31', '15'], staunt: ['46', '11'], traurig: ['26', '08'], denkt: ['39', '07'], jubel: ['44', '37'] };
// Wo Augen und Nase auf jedem Foto wirklich sitzen: [Augenhöhe, Nase x, Nasenunterkante, Neigung des Mundes, Höhe des Barts]
const LAGE = { '01': [250, 150, 317, 0], '03': [250, 155, 316, 0], '06': [250, 157, 316, 0], '07': [250, 160, 311, 4], '08': [250, 160, 318, 0], 11: [250, 159, 312, 0], 15: [250, 163, 316, 0, .85], 16: [250, 158, 315, 0],
  26: [250, 158, 308, 3], 31: [250, 156, 311, 0], 37: [241, 159, 292, 0, .75], 39: [250, 147, 310, 7], 44: [232, 161, 266, 0, .68], 46: [228, 161, 263, 0, .75] };
const SCHOPF = { '07': 9, 15: 6, 26: 16, 31: 5, 37: 27, 39: 24, 44: 24, 46: 10 }; // so viel tiefer sitzt dort der Scheitel
const bildUrl = n => `gesichter/g${n}.webp`;
const stern = (x, y, r, f, extra = '') => `<path d="${Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .45 : r; return (i ? 'L' : 'M') + (x + q * Math.cos(a)).toFixed(1) + ' ' + (y + q * Math.sin(a)).toFixed(1); }).join('')}Z" fill="${f}" ${extra}/>`;
const kreise = (l, f, s = '') => l.map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${Array.isArray(f) ? f[i % f.length] : f}" ${s}/>`).join('');
// Leib und Kragen sitzen unter dem Kinn
const koerper = (f, s) => `<path d="M0 462C8 408 52 388 96 366Q160 442 224 366C268 388 312 408 320 462L326 580H-6Z" fill="${f}" stroke="${s}" stroke-width="5"/>`;
const unten = q => `<g transform="translate(0 58)">${q}</g>`;
const LOCKEN = [[42, 262, 30], [34, 215, 32], [48, 168, 34], [82, 128, 36], [126, 104, 36], [172, 98, 37], [218, 112, 36], [256, 142, 35], [282, 186, 34], [284, 232, 32], [272, 272, 28]];

export const FIGUREN = [
  { name: 'Käpt’n Krümel', farbe: '#25c9ff', schlau: .6,
    hinten: '', vorn: unten(koerper('#23406e', '#142545') + '<path d="M98 378Q160 425 222 378L214 404Q160 440 106 404Z" fill="#e8322f"/>') +
      '<g class="augen">' + '<path d="M62 188L196 226" stroke="#1c1c22" stroke-width="7"/><path d="M236 236L262 226" stroke="#1c1c22" stroke-width="7"/><path d="M178 228Q212 214 242 230Q244 276 211 282Q180 276 178 228Z" fill="#1c1c22"/>' + '</g>' +
      '<path d="M22 182Q160 128 298 182Q312 116 246 92Q160 8 74 92Q8 116 22 182Z" fill="#20222b" stroke="#ffd23e" stroke-width="7" stroke-linejoin="round"/>' +
      '<path d="M136 122H184L177 150H143Z" fill="#f98f2b"/><path d="M130 122Q128 100 146 98Q160 74 175 98Q193 101 190 122Z" fill="#fff"/><circle cx="160" cy="82" r="8" fill="#e8322f"/>',
    froh: ['Arrr, Zucker!', 'Beute!'], traurig: ['Mast- und Tortenbruch!'], denkt: ['Welcher Kurs?'], jubel: ['Der Schatz ist mein!'] },
  { name: 'Chef Sahne', farbe: '#ffd400', schlau: .7,
    hinten: '', vorn: unten(koerper('#ffffff', '#cfc6b8') + '<path d="M104 376Q160 418 216 376L188 432L160 408L132 432Z" fill="#e8322f"/>' + kreise([[112, 424, 6], [208, 424, 6]], '#8b8378')) +
      '<g fill="#fff" stroke="#d8cfc0" stroke-width="5"><path d="M68 178Q26 132 58 92Q84 58 118 76Q136 28 184 44Q208 52 212 74Q258 60 274 102Q286 142 252 178Z"/><path d="M62 172Q160 146 258 172L254 204Q160 176 66 204Z"/></g>' +
      '<g class="bart"><path d="M160 318Q136 300 112 316Q92 330 74 312Q80 348 112 344Q142 344 160 326Q178 344 208 344Q240 348 246 312Q228 330 208 316Q184 300 160 318Z" fill="#4a2a18"/></g>',
    froh: ['Délicieux!', 'Mit Sahne!'], traurig: ['Angebrannt!'], denkt: ['Eine Prise …'], jubel: ['Drei Sterne für mich!'] },
  { name: 'König Kuchen', farbe: '#a45bff', schlau: .5,
    hinten: '', vorn: unten(koerper('#c4203a', '#7d1022') + '<path d="M56 392Q100 372 110 374Q160 416 210 374Q222 372 264 392Q222 440 160 436Q98 440 56 392Z" fill="#fff"/>' + kreise([[92, 398, 5], [122, 414, 5], [160, 424, 5], [198, 414, 5], [228, 398, 5]], '#222')) +
      '<path d="M56 186L40 78L100 128L160 52L220 128L280 78L264 186Q160 152 56 186Z" fill="#ffce1f" stroke="#c98a00" stroke-width="6" stroke-linejoin="round"/>' + kreise([[40, 74, 12], [160, 48, 14], [280, 74, 12]], '#ff2e93') + kreise([[100, 150, 10], [160, 142, 13], [220, 150, 10]], ['#25c9ff', '#ff2e93', '#3ddc3d']),
    froh: ['Königlich!', 'Mehr davon!'], traurig: ['Das Volk lacht!'], denkt: ['Wir überlegen …'], jubel: ['Verneigt euch!'] },
  { name: 'Zuckerhexe', farbe: '#ff8a1f', schlau: .4,
    hinten: kreise([[44, 250, 34], [34, 300, 38], [46, 350, 38], [72, 392, 34], [276, 250, 34], [288, 300, 38], [276, 350, 38], [248, 392, 34]], ['#ff9ed6', '#ffb9e2']), vorn: unten(koerper('#5b2fb0', '#371a75') + stern(70, 418, 13, '#ffd400') + stern(250, 418, 13, '#ffd400')) +
      '<path d="M86 160Q118 70 206 -2Q196 60 236 160Z" fill="#6d3fd0" stroke="#371a75" stroke-width="5"/><path d="M84 142Q160 120 232 142L240 168Q160 142 78 168Z" fill="#ff2e93"/><path d="M14 190Q36 156 86 156Q160 138 234 156Q284 156 306 190Q160 150 14 190Z" fill="#6d3fd0" stroke="#371a75" stroke-width="5"/>' + stern(150, 104, 14, '#ffd400') + stern(186, 62, 10, '#fff') + stern(196, 112, 9, '#3dfc12'),
    froh: ['Hokuspokus!', 'Simsalazucker!'], traurig: ['Falscher Spruch!'], denkt: ['Die Kugel sagt …'], jubel: ['Alles Zauberei!'] },
  { name: 'Disco-Dieter', farbe: '#3dfc12', schlau: .3,
    hinten: '<ellipse cx="160" cy="196" rx="112" ry="92" fill="#a45bff"/>' + kreise(LOCKEN, ['#ff2e93', '#ffd400', '#25c9ff', '#a45bff', '#ff8a1f']), vorn: unten(koerper('#ff2e93', '#a80f5a') + '<path d="M112 376Q160 414 208 376L160 440Z" fill="#fff36b"/>') + '<path d="M60 178Q56 96 160 94Q264 96 260 178Q236 140 200 152Q160 128 118 152Q84 140 60 178Z" fill="#ffd400"/>' + kreise([[74, 152, 24], [106, 130, 26], [144, 122, 26], [184, 124, 26], [220, 136, 26], [250, 158, 22]], ['#25c9ff', '#a45bff', '#ff8a1f', '#ff2e93', '#ffd400', '#25c9ff']) +
      '<g class="augen"><path d="M150 248Q160 240 170 248" stroke="#fff" stroke-width="8" fill="none"/>' + [110, 210].map(x => stern(x, 254, 46, 'rgba(120,0,90,.42)', 'stroke="#fff" stroke-width="8" stroke-linejoin="round"')).join('') + '</g>',
    froh: ['Yeah, Baby!', 'Tortenfieber!'], traurig: ['Falscher Takt!'], denkt: ['Hmm, der Groove …'], jubel: ['Disco!'] },
  { name: 'Prof. Streusel', farbe: '#ff5a4d', schlau: .8,
    hinten: `<g fill="#f4f4f4" stroke="#cfd3da" stroke-width="4" stroke-linejoin="round"><path d="M78 160L34 132L46 172L4 172L32 204L-4 226L30 240L6 276L48 274L62 306L84 270Z"/><path d="M242 160L286 132L274 172L316 172L288 204L324 226L290 240L314 276L272 274L258 306L236 270Z"/></g>`,
    vorn: unten(koerper('#f7f7f7', '#c3cad4') + '<path d="M112 376L132 440H188L208 376Q160 412 112 376Z" fill="#8fd0ff"/><path d="M160 408L122 388V428ZM160 408L198 388V428Z" fill="#e8322f"/><circle cx="160" cy="408" r="8" fill="#a5131a"/>') + '<g class="schopf"><path d="M118 132Q134 88 152 124Q160 78 172 124Q190 90 202 134Q160 112 118 132Z" fill="#f4f4f4" stroke="#cfd3da" stroke-width="4"/></g>' +
      '<g class="augen" fill="rgba(210,240,255,.28)" stroke="#23262e" stroke-width="8"><circle cx="110" cy="252" r="38"/><circle cx="210" cy="252" r="38"/><path d="M148 246Q160 238 172 246M72 244L48 236M248 244L272 236" fill="none"/></g>',
    froh: ['Heureka!', 'Genau berechnet!'], traurig: ['Rechenfehler!'], denkt: ['Wurzel aus Torte …'], jubel: ['Wissenschaft siegt!'] }
];

// Bilder früh laden, damit beim Wechsel nichts blitzt
export function vorladen() { for (const n of new Set(Object.values(STIMMUNG).flat())) { const b = new Image(); b.src = bildUrl(n); vorrat.push(b); } }
const vorrat = [];

export class Figur {
  constructor(nr, blase = true) {
    this.f = FIGUREN[nr % FIGUREN.length]; const e = this.el = document.createElement('div'); e.className = 'figur'; e.style.setProperty('--neon', this.f.farbe);
    const svg = (k, q) => `<svg class="${k}" viewBox="0 0 320 520" aria-hidden="true">${q}</svg>`;
    e.innerHTML = `<div class="kopf">${svg('hinten', this.f.hinten)}<img alt="">${svg('vorn', this.f.vorn)}</div>${blase ? '<span class="blase" hidden></span>' : ''}`;
    e.setAttribute('role', 'img'); e.setAttribute('aria-label', this.f.name);
    this.grund = 'normal'; this.setze('normal');
  }
  setze(s) { const l = STIMMUNG[s]; this.el.dataset.s = s; this.foto(l[Math.floor(Math.random() * l.length)]); }
  foto(n) { // Gesicht wechseln und Brille, Klappe, Bart passend mitsetzen
    const [a, x, y, w, h = 1] = LAGE[n]; this.el.querySelector('.schopf')?.setAttribute('transform', `translate(0 ${SCHOPF[n] || 0})`); this.el.querySelector('img').src = bildUrl(n);
    this.el.querySelector('.augen')?.setAttribute('transform', `translate(0 ${a - 250})`); this.el.querySelector('.bart')?.setAttribute('transform', `translate(${x} ${y + 3}) rotate(${w}) scale(${h < 1 ? .9 : 1} ${h}) translate(-160 -318)`);
  }
  ruhe(s) { if (this.grund === s) return; this.grund = s; if (!this.uhr) this.setze(s); }
  zeige(s, ms = 2400, spruch = true) {
    this.setze(s); clearTimeout(this.uhr);
    const b = this.el.querySelector('.blase'), t = spruch && this.f[s];
    if (b) { b.hidden = !t; if (t) b.textContent = t[Math.floor(Math.random() * t.length)]; }
    this.uhr = setTimeout(() => { this.uhr = 0; if (b) b.hidden = true; this.setze(this.grund); }, ms);
  }
}
