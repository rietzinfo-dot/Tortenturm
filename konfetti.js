// Buntes Konfetti hinter der Torte: eine eigene Fläche, die unter dem 3D-Bild liegt. solange() = false lässt den Rest auslaufen.
const FARBEN = ['#ff0080', '#39ff14', '#ffe100', '#29c5ff', '#a259ff', '#ff6a00'];
export function konfetti(buehne, solange) {
  buehne.querySelector('.konfetti')?.remove(); if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.className = 'konfetti'; c.setAttribute('aria-hidden', 'true'); buehne.prepend(c);
  const neu = oben => ({ x: Math.random(), y: oben ? -.05 - Math.random() * .1 : -Math.random(), v: .22 + Math.random() * .25, b: 6 + Math.random() * 7, h: 9 + Math.random() * 8, f: FARBEN[Math.random() * 6 | 0], p: Math.random() * 7, w: 2 + Math.random() * 4, rund: Math.random() < .25 });
  let l = Array.from({ length: 90 }, () => neu(false)), alt = performance.now();
  const bild = t => {
    if (!c.isConnected) return; const dt = Math.min((t - alt) / 1000, .05); alt = t;
    const w = buehne.clientWidth, h = buehne.clientHeight, d = Math.min(devicePixelRatio, 2); if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); const an = solange();
    l = l.map(q => { q.y += q.v * dt; q.p += q.w * dt; return q.y > 1.05 ? an && neu(true) : q.y < -.02 && !an ? false : q; }).filter(Boolean);
    for (const q of l) { x.save(); x.translate(q.x * w + Math.sin(q.p) * 14, q.y * h); x.rotate(q.p * .7); x.scale(1, Math.cos(q.p * 1.7)); x.fillStyle = q.f; if (q.rund) { x.beginPath(); x.arc(0, 0, q.b / 2, 0, 7); x.fill(); } else x.fillRect(-q.b / 2, -q.h / 2, q.b, q.h); x.restore(); }
    if (l.length) requestAnimationFrame(bild); else c.remove();
  };
  requestAnimationFrame(bild);
}
