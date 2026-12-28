const CHAT = (() => {
// The chat: wallpaper with the old messages (lies on the back plane), the header and the input bar (always on top, always calm), the word.
const MSG = [ // out: mine. y as in frame one, before any scrolling. The last two get sent while we are away
  { id: 'C', out: 0, x: 60, y: 430, w: 372, h: 104, lines: [[4, 5]] },
  { id: 'A', out: 1, x: 520, y: 566, w: 500, h: 104, lines: [[5, 2, 4]] },
  { id: 'B', out: 1, x: 452, y: 698, w: 568, h: 168, lines: [[3, 6, 4], [6, 3]] },
  { id: 'D', out: 1, x: 786, y: 894, w: 234, h: 104, lines: [[3]] },
  { id: 'E', out: 1, x: 846, y: 1026, w: 174, h: 104, lines: [[1]] },
];
const step = 29, gap = 20, pad = 46;
const BUL = MSG.map((b) => { const p = []; b.lines.forEach((l, j) => { let x = b.x + pad; const y = b.y + (b.lines.length === 1 ? b.h / 2 : 56 + j * 56); l.forEach((n) => { for (let i = 0; i < n; i++) { p.push([x, y]); x += step; } x += gap; }); }); return p; });
const rr = (g, x, y, w, h, r, small) => { g.beginPath(); g.roundRect(x, y, w, h, small === 'l' ? [r, r, r, r * 0.32] : small === 'r' ? [r, r, r * 0.32, r] : r); };
function chat(W, H, TOP, FLOOR) {
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, wall = mk(), plane = mk(), ui = mk(), dust = mk();
  { const g = wall.getContext('2d'); g.fillStyle = '#1f1b19'; g.fillRect(0, 0, W, H); let q = g.createRadialGradient(W * 0.2, H * 0.28, 60, W * 0.3, H * 0.4, H * 0.75); q.addColorStop(0, '#50463f'); q.addColorStop(0.5, '#3a332e'); q.addColorStop(1, '#241f1c'); g.fillStyle = q; g.fillRect(0, 0, W, H);
    // a wallpaper of tiny threes, barely there
    const r = rng(5); for (let j = 0, y = 60; y < H - 20; y += 62, j++) for (let x = 60 + (j % 2) * 58; x < W - 50; x += 116) { const a = (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.7; g.fillStyle = `rgba(232,220,200,${0.045 + r() * 0.03})`; for (let k = -1; k < 2; k++) { g.beginPath(); g.arc(x + Math.cos(a) * k * 13, y + Math.sin(a) * k * 13, 3.1, 0, 7); g.fill(); } } }
  { const g = dust.getContext('2d'), r = rng(77); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.lineCap = 'round'; for (let i = 0; i < 190; i++) { const x = r() * W, y = r() * H, a = 0.1 + r() ** 3 * 0.8; g.strokeStyle = g.fillStyle = `rgba(255,255,255,${a})`; if (r() < 0.86) { g.beginPath(); g.arc(x, y, 0.5 + r() * 1.3, 0, 7); g.fill(); } else { g.lineWidth = 0.7 + r() * 0.7; g.beginPath(); g.moveTo(x, y); const b = r() * 7, l = 10 + r() * 42; g.quadraticCurveTo(x + Math.cos(b) * l * 0.5 + r() * 14, y + Math.sin(b) * l * 0.5, x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke(); } } }
  let keyP = '', keyU = '';
  return { dust, plane, ui,
    /** s: list of [message, shift up, pop 0..1, bullets still in it, seen, jolt x, jolt y, turn, squash] */
    drawPlane(s) { const k = JSON.stringify(s); if (k === keyP) return false; keyP = k; const g = plane.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(wall, 0, 0);
      for (const [i, up, pop, full, seen, jx, jy, ro, sq] of s) { const b = MSG[i]; if (pop <= 0.01 || b.y - up > H || b.y + b.h - up < -40) continue; g.save(); const ax = b.out ? b.x + b.w : b.x, ay = b.y + b.h; g.translate(ax, ay - up); g.scale(pop, pop); g.translate(-ax, -ay); g.translate(b.x + b.w / 2 + jx, b.y + b.h / 2 + jy); g.rotate(ro); g.scale(1 + sq, 1 - sq); g.translate(-b.x - b.w / 2, -b.y - b.h / 2);
        g.shadowColor = 'rgba(8,5,4,.55)'; g.shadowBlur = 26; g.shadowOffsetX = 8; g.shadowOffsetY = 12; const q = g.createLinearGradient(b.x, b.y, b.x + b.w * 0.4, b.y + b.h); if (b.out) { q.addColorStop(0, '#efe6d5'); q.addColorStop(1, '#d6cab5'); } else { q.addColorStop(0, '#6d6259'); q.addColorStop(1, '#594f47'); } g.fillStyle = q; rr(g, b.x, b.y, b.w, b.h, 52, b.out ? 'r' : 'l'); g.fill(); g.shadowColor = 'transparent';
        g.lineWidth = 1.6; const e = g.createLinearGradient(b.x, b.y, b.x + b.w * 0.2, b.y + b.h); e.addColorStop(0, b.out ? 'rgba(255,253,246,.95)' : 'rgba(255,240,220,.28)'); e.addColorStop(0.55, 'rgba(255,255,255,0)'); e.addColorStop(1, 'rgba(40,20,10,.25)'); g.strokeStyle = e; rr(g, b.x + 0.8, b.y + 0.8, b.w - 1.6, b.h - 1.6, 51, b.out ? 'r' : 'l'); g.stroke();
        if (full) { g.fillStyle = b.out ? '#1d1917' : '#d9cdb8'; for (const [x, y] of BUL[i]) { g.beginPath(); g.arc(x, y, 10.5, 0, 7); g.fill(); } }
        if (b.out) { g.strokeStyle = '#5c5148'; g.lineWidth = 4; g.lineCap = g.lineJoin = 'round'; const x = b.x + b.w - 62, y = b.y + b.h - 36; for (let n = 0; n < (seen ? 2 : 1); n++) { g.beginPath(); g.moveTo(x + n * 13, y); g.lineTo(x + 8 + n * 13, y + 8); g.lineTo(x + 24 + n * 13, y - 10); g.stroke(); } }
        g.restore(); } return true; },
    drawUI(s) { const k = JSON.stringify(s); if (k === keyU) return false; keyU = k; const g = ui.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); const ink = '#ece2d0', dim = '#9c9085'; g.lineCap = g.lineJoin = 'round';
      g.save(); g.translate(0, 8); g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); g.moveTo(86, 284); g.lineTo(68, 306); g.lineTo(86, 328); g.stroke();
      // the picture of the contact: an empty disc
      let q = g.createLinearGradient(130, 260, 215, 350); q.addColorStop(0, '#6d625a'); q.addColorStop(1, '#3c3530'); g.fillStyle = q; g.beginPath(); g.arc(172, 306, 43, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,240,220,.22)'; g.lineWidth = 1.5; g.stroke();
      // the name: two brackets that never move. S, E and P get typed around them. Below: still typing, or who it was
      g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.direction = 'ltr'; g.fillStyle = ink; g.font = '700 52px Vazirmatn'; const x0 = 240, y0 = 306, wS = g.measureText('S').width + 1, wB = g.measureText('(').width, wE = g.measureText('E').width, wP = g.measureText('P').width;
      g.fillText('(', x0 + wS, y0); g.fillText(')', x0 + wS + wB + wE + wP + 3, y0); if (s.typed > 0) g.fillText('S', x0, y0); if (s.typed > 1) g.fillText('E', x0 + wS + wB + 1, y0); if (s.typed > 2) g.fillText('P', x0 + wS + wB + wE + 2, y0);
      if (s.who > 0) { g.globalAlpha = s.who; g.font = '400 32px Vazirmatn'; g.fillStyle = '#d6cbb9'; g.fillText('Sep The Concept', x0 + 1, 350); g.globalAlpha = 1; } else if (s.st) for (let i = 0; i < 3; i++) { g.fillStyle = `rgba(236,226,208,${s.st[i]})`; g.beginPath(); g.arc(x0 + wS + 9 + i * 21, 341 - 5 * (s.st[i] - 0.3), 5.6, 0, 7); g.fill(); }
      // camera and phone, own drawing
      g.strokeStyle = ink; g.lineWidth = 5; g.beginPath(); g.roundRect(770, 288, 48, 37, 10); g.stroke(); g.beginPath(); g.moveTo(828, 301); g.lineTo(844, 291); g.lineTo(844, 322); g.lineTo(828, 312); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(900, 289); g.quadraticCurveTo(902, 322, 935, 325); g.lineTo(939, 312); g.lineTo(925, 305); g.lineTo(919, 311); g.quadraticCurveTo(911, 307, 908, 299); g.lineTo(914, 293); g.lineTo(909, 283); g.closePath(); g.stroke();
      g.restore();
      // input bar
      const cy = FLOOR + 84; g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); g.moveTo(66, cy); g.lineTo(98, cy); g.moveTo(82, cy - 16); g.lineTo(82, cy + 16); g.stroke();
      g.fillStyle = 'rgba(20,16,14,.55)'; g.strokeStyle = 'rgba(236,226,208,.26)'; g.lineWidth = 2; g.beginPath(); g.roundRect(136, cy - 47, 780, 94, 47); g.fill(); g.stroke(); if (s.cur) { g.fillStyle = ink; g.fillRect(180, cy - 24, 4.5, 48); }
      g.strokeStyle = ink; g.lineWidth = 5; g.beginPath(); g.roundRect(971, cy - 30, 26, 42, 13); g.stroke(); g.beginPath(); g.arc(984, cy - 5, 24, 0.25, Math.PI - 0.25); g.stroke(); g.beginPath(); g.moveTo(984, cy + 20); g.lineTo(984, cy + 31); g.stroke();
      return true; } };
}
/** The word: where its three dots sit, and a distance field of everything else. */
function word(px) {
  const w = 760, h = 420, k = 2, cx = 380, base = 280, c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const g = c.getContext('2d', { willReadFrequently: true }); g.scale(k, k);
  const read = (f) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; f(); const d = g.getImageData(0, 0, w * k, h * k).data, o = new Uint8Array(w * h * k * k); for (let i = 0; i < o.length; i++) o[i] = d[i * 4] > 127 ? 1 : 0; return o; };
  const fa = read(() => { g.font = `900 ${px}px Vazirmatn`; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('شاید', cx, base); }), la = read(() => { g.font = '700 40px Vazirmatn'; g.direction = 'ltr'; g.textAlign = 'left'; g.letterSpacing = '13px'; g.fillText('SHAYAD', cx + 0.934 * px - g.measureText('SHAYAD').width + 13, base + 0.155 * px + 15); g.letterSpacing = '0px'; });
  // keep the two big strokes, drop all five dots of the font: ours are balls, on the same places, a little larger and further apart
  const X = w * k, Y = h * k, lab = new Int32Array(X * Y), comp = []; for (let s = 0; s < X * Y; s++) if (fa[s] && !lab[s]) { const id = comp.length + 1, st = [s]; lab[s] = id; let n = 0; while (st.length) { const p = st.pop(); n++; for (const q of [p - 1, p + 1, p - X, p + X]) if (q >= 0 && q < X * Y && fa[q] && !lab[q]) { lab[q] = id; st.push(q); } } comp.push({ id, n }); }
  const big = Math.max(...comp.map((q) => q.n)), small = comp.filter((q) => q.n < big * 0.2), del = new Set(small.map((q) => q.id)); for (let i = 0; i < fa.length; i++) if (del.has(lab[i])) fa[i] = 0;
  const P = (x, y, r) => ({ x: cx + x * px, y: base + y * px, r: r * px }), sheen = [P(0.603, -0.760, 0.09), P(0.727, -0.546, 0.09), P(0.479, -0.546, 0.09)], yeh = [P(-0.238, 0.157, 0.084), P(-0.448, 0.157, 0.084)];
  const edt = (m) => { const INF = 1e12, f = new Float64Array(X * Y); for (let i = 0; i < f.length; i++) f[i] = m[i] ? 0 : INF; const line = (get, set, n) => { const v = new Int32Array(n), z = new Float64Array(n + 1), a = new Float64Array(n); for (let i = 0; i < n; i++) a[i] = get(i); let q = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let i = 1; i < n; i++) { let s; do { const r = v[q]; s = (a[i] + i * i - a[r] - r * r) / (2 * i - 2 * r); } while (s <= z[q] && --q > -1); q++; v[q] = i; z[q] = s; z[q + 1] = INF; } q = 0; for (let i = 0; i < n; i++) { while (z[q + 1] < i) q++; set(i, (i - v[q]) ** 2 + a[v[q]]); } }; for (let x = 0; x < X; x++) line((i) => f[x + i * X], (i, u) => { f[x + i * X] = u; }, Y); for (let y = 0; y < Y; y++) line((i) => f[y * X + i], (i, u) => { f[y * X + i] = u; }, X); return f; };
  const sdf = (m) => { const a = edt(m), b = edt(m.map((v) => 1 - v)); return a.map((v, i) => (Math.sqrt(v) - Math.sqrt(b[i])) / k); }, A = sdf(fa), Bq = sdf(la), d = new Float32Array(w * h * 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * k * X + x * k; d[(y * w + x) * 2] = clamp((A[p] + A[p + 1] + A[p + X] + A[p + X + 1]) / 4, -60, 60); d[(y * w + x) * 2 + 1] = clamp((Bq[p] + Bq[p + 1] + Bq[p + X] + Bq[p + X + 1]) / 4, -60, 60); }
  return { w, h, d, dots: sheen, yeh, strokes: comp.length - small.length };
}
return { MSG, BUL, chat, word };
})();
