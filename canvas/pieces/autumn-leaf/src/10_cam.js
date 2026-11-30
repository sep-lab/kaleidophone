// ---- the stage and the camera ---------------------------------------------------------------
// One world, in metres: x along the facade (the building is 0..12), y up from the pavement, z out of
// the facade towards the viewer (rooms are z < 0, the street is z 4.5..14.5). The camera is a pinhole
// with a shift lens (verticals stay vertical, like an architectural photograph): eye (ex, ey, ez),
// the facade point it is centred on (tx, ty), focal length f in stage px. The film is 9:16 or 16:9:
// the same world with its own camera path for each (VW x VH stage units, KS device px per unit).
let VW = 1080, VH = 1920, KS = 1, LAND = false;
function setStage(vw, vh) { VW = vw; VH = vh; KS = PXW / VW; LAND = vw > vh; }
function stage() {
  ctx.setTransform(KS, 0, 0, KS, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash([]); ctx.shadowBlur = 0;
}
const CAM = { ex: 6, ey: 6.5, ez: 22, tx: 6, ty: 6, f: 1500, kx: 0, ky: 0 };
function camSet(c) {
  Object.assign(CAM, c);
  CAM.kx = (CAM.tx - CAM.ex) / CAM.ez; CAM.ky = (CAM.ty - CAM.ey) / CAM.ez;
}
// a set-up written as eye + the point to centre on (any depth) -> the shift lens's facade point
function lookAt(o) {
  if (!o.look) return o;
  const [lx, ly, lz] = o.look, k = o.ez / (o.ez - lz);
  return { ex: o.ex, ey: o.ey, ez: o.ez, f: o.f, tx: o.ex + (lx - o.ex) * k, ty: o.ey + (ly - o.ey) * k };
}
const tooNear = (z, near = 0.6) => CAM.ez - z < near;
function P(x, y, z) {
  const d = Math.max(0.04, CAM.ez - z);
  return [VW / 2 + CAM.f * ((x - CAM.ex) / d - CAM.kx), VH / 2 - CAM.f * ((y - CAM.ey) / d - CAM.ky)];
}
const SC = z => CAM.f / Math.max(0.04, CAM.ez - z);       // stage px per metre at depth z
// line width for something at depth z: w metres wide, clamped to what reads on a phone
const LWz = (z, w = 0.02, lo = 0.8, hi = 4.2) => clamp(w * SC(z), lo, hi);
// is the projected box (x0..x1, y0..y1 at depth z) on screen at all?
function onScreen(x0, y0, x1, y1, z, pad = 40) {
  const a = P(x0, y1, z), b = P(x1, y0, z);
  return b[0] > -pad && a[0] < VW + pad && b[1] > -pad && a[1] < VH + pad && CAM.ez - z > 0.05;
}

// ---- drawing in the world: project, then draw with ink.js (boiled, on twos) --------------
const rgbS = (c, a = 1) => a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mixC = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const mulC = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
function hexC(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
// a world rect on the plane z, as a boiled quad
function wrect(x0, y0, x1, y1, z, fill, inkC, lw) {
  poly([P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)], fill ? rgbS(fill) : null, inkC ? rgbS(inkC) : null, lw || LWz(z), 1);
}
// unboiled flat fill of a world polygon (big areas: walls, sky, road)
function wfill(pts, fill, a = 1) {
  ctx.beginPath(); for (let i = 0; i < pts.length; i++) { const p = P(...pts[i]); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
  ctx.closePath(); ctx.fillStyle = rgbS(fill, a); ctx.fill();
}
function wline(pts, inkC, lw, a = 1) {
  const q = pts.map(p => P(...p));
  if (a < 1) ctx.globalAlpha = a;
  stroke(q, rgbS(inkC), lw, 1);
  if (a < 1) ctx.globalAlpha = 1;
}
// a 2D drawing placed in the world: origin at world (x, y, z), 1 unit = 1 metre, y up
function billboard(x, y, z, fn) {
  const p = P(x, y, z), s = SC(z);
  ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(s, -s);
  // inside fn: draw in metres, y up. ink.js strokes take px widths: px(m) converts.
  const a0 = amp; amp = a0 / s; BB.s = s;
  try { fn(); } finally { amp = a0; ctx.restore(); }
}
const BB = { s: 1 };
const px = w => w / BB.s;                 // a stage-px width, inside a billboard

// ---- grain: the ink.js tiles, over the whole stage whatever its shape ----------------------
function grainAll(alpha) {
  if (!INK_GRAINS.length) for (let g = 0; g < 3; g++) INK_GRAINS.push(noiseTile(256, 101 + g, 60, `ink-grain-${g}`));
  const pat = ctx.createPattern(INK_GRAINS[((seed % 3) + 3) % 3], 'repeat');      // (seed is negative before t = 0)
  ctx.save(); stage(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = alpha;
  ctx.translate((seed * 37) % 256, (seed * 91) % 256); ctx.fillStyle = pat; ctx.fillRect(-256, -256, VW + 512, VH + 512); ctx.restore();
}
