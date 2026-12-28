const PLATES = (() => {
// The plates: the word, the title, the pigeon.
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
/** امروز, filling a w x h plate, a little taller than the font draws it, like wood type. */
function word(w, h, tall = 1.3) { const [c, g] = cv(w, h); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.font = '900 400px Vazirmatn'; const m = g.measureText('امروز'), bw = m.actualBoundingBoxRight + m.actualBoundingBoxLeft, bh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent; const k = Math.min(w * 0.93 / bw, h * 0.95 / (bh * tall)); g.setTransform(k, 0, 0, k * tall, w / 2 - k * (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, h / 2 + k * tall * (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); g.fillText('امروز', 0, 0); return c; }
function title(w, h) { const [c, g] = cv(w, h); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const put = (s, y, px, sp, f) => { g.font = `600 ${px}px ${f}`; g.letterSpacing = sp + 'px'; g.fillText(s, w / 2 + sp / 2, y); };
  put('EMROOZ', h * 0.29, h * 0.31, h * 0.115, '"Barlow Condensed"'); put('S(EP)', h * 0.495, h * 0.142, h * 0.018, '"Space Mono"'); put('Sep The Concept', h * 0.665, h * 0.142, 0, '"Space Mono"'); return c; }
/** A pigeon from above, wings open. R = ink, G = the scrap it is torn out with. Head up. */
function pigeon(w = 1024, h = 768) { const [c, g] = cv(w, h), R = rng(7); const S = h / 768; const shape = (p) => { // half outline, mirrored
    p.moveTo(0, -300); p.bezierCurveTo(26, -300, 44, -276, 42, -246); p.bezierCurveTo(41, -222, 52, -206, 70, -190); p.bezierCurveTo(130, -226, 214, -236, 292, -196); p.bezierCurveTo(372, -154, 436, -76, 470, 34); p.bezierCurveTo(440, 20, 424, 22, 404, 40); p.bezierCurveTo(388, 26, 366, 30, 350, 56); p.bezierCurveTo(330, 40, 306, 46, 290, 72); p.bezierCurveTo(262, 52, 214, 50, 180, 62); p.bezierCurveTo(134, 66, 98, 60, 78, 52); p.bezierCurveTo(70, 96, 58, 128, 52, 150); p.bezierCurveTo(84, 200, 104, 246, 112, 306); p.bezierCurveTo(74, 322, 36, 328, 0, 328); };
  const path = () => { const p = new Path2D(); shape(p); const q = new Path2D(); q.addPath(p); q.addPath(p, new DOMMatrix([-1, 0, 0, 1, 0, 0])); return q; };
  const full = path(); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.setTransform(S, 0, 0, S, w / 2, h / 2 + 4 * S);
  g.globalCompositeOperation = 'lighter'; g.fillStyle = g.strokeStyle = '#0f0'; g.lineJoin = 'round'; g.fill(full); g.filter = 'blur(9px)'; g.lineWidth = 34; g.stroke(full); g.filter = 'none'; g.fill(full);
  // ink
  g.strokeStyle = g.fillStyle = '#f00'; g.lineCap = 'round'; const st = (pts, a, b, c = 1.2) => { // a stroke that swells: a at the start, b in the middle, c at the end
    const n = 26, P = (t) => { const [p0, p1, p2, p3] = pts, m = 1 - t; return [0, 1].map((i) => m * m * m * p0[i] + 3 * m * m * t * p1[i] + 3 * m * t * t * p2[i] + t * t * t * p3[i]); }; for (let i = 0; i < n; i++) { const t = i / n, A = P(t), B = P((i + 1) / n), w = t < 0.5 ? a + (b - a) * Math.sin(Math.PI * t) : c + (b - c) * Math.sin(Math.PI * t); g.lineWidth = Math.max(1.2, w * (0.88 + 0.24 * R())); g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.stroke(); } };
  for (const m of [1, -1]) { const X = (p) => p.map(([x, y]) => [x * m, y]), heavy = m > 0 ? 1.4 : 0.9;
    // contour
    st(X([[70, -190], [130, -226], [214, -236], [292, -196]]), 8, 16 * heavy, 8); st(X([[292, -196], [372, -154], [436, -76], [470, 34]]), 9, 20 * heavy, 9); st(X([[78, 52], [70, 96], [58, 128], [52, 150]]), 7, 10 * heavy, 6); st(X([[52, 150], [84, 200], [104, 246], [112, 306]]), 7, 12 * heavy, 6);
    // the long outer feathers are dark, with a light slit between them
    const tips = [[468, 30], [438, 22], [404, 40], [372, 32], [348, 56], [316, 48], [288, 72]], roots = [[392, -120], [372, -128], [350, -132], [326, -134], [302, -134], [278, -132], [254, -128]];
    tips.forEach(([x, y], i) => { const [rx, ry] = roots[i]; st(X([[rx, ry], [rx + (x - rx) * 0.45, ry + (y - ry) * 0.2], [x - 4, y - 70], [x - 6, y - 6]]), 8, 23, 9); });
    // inner feathers: fine lines
    for (let i = 0; i < 10; i++) { const x = 262 - i * 20, y = 62 + 5 * Math.sin(i * 1.7) - (i > 7 ? 6 : 0); st(X([[x, y], [x - 3, y - 26], [x - 5, y - 44], [x - 6, y - 58]]), 4, 8 * heavy, 2); }
    // the two bars every town pigeon has
    st(X([[84, 6], [140, -20], [200, -26], [262, -12]]), 20, 32, 16); st(X([[84, -56], [130, -82], [186, -90], [240, -80]]), 16, 27, 12);
    for (let i = 0; i < 13; i++) { const a = i / 12; st(X([[88 + a * 178, -128 - 44 * Math.sin(a * 2.3 + 0.2)], [94 + a * 178, -120 - 42 * Math.sin(a * 2.3 + 0.2)], [98 + a * 182, -112 - 40 * Math.sin(a * 2.3 + 0.2)], [100 + a * 184, -104 - 38 * Math.sin(a * 2.3 + 0.2)]]), 3, 8 * heavy, 2); }
    // tail: ribs and the dark band
    for (let i = 0; i < 4; i++) { const x = 14 + i * 26; st(X([[x * 0.5 + 6, 176], [x * 0.6 + 8, 206], [x * 0.85, 236], [x * 0.95, 262]]), 3, 8, 3); } st(X([[0, 292], [40, 294], [74, 290], [106, 280]]), 40, 40, 32);
    // back: strokes along the spine
    for (let i = 0; i < 6; i++) st(X([[10 + 7 * i, -150 + i * 10], [16 + 7 * i, -100], [14 + 6 * i, -20], [8 + 5 * i, 60 + i * 12]]), 3, m > 0 ? 10 : 5, 2); }
  g.beginPath(); g.moveTo(0, -302); g.bezierCurveTo(38, -300, 46, -262, 42, -240); g.bezierCurveTo(44, -210, 70, -196, 72, -170); g.bezierCurveTo(50, -140, 20, -150, 0, -128); g.bezierCurveTo(-20, -150, -50, -140, -72, -170); g.bezierCurveTo(-70, -196, -44, -210, -42, -240); g.bezierCurveTo(-46, -262, -38, -300, 0, -302); g.fill(); g.beginPath(); g.moveTo(-9, -296); g.lineTo(0, -330); g.lineTo(9, -296); g.fill();
  g.globalCompositeOperation = 'source-over'; return c; }
return { word, title, pigeon };
})();
