'use strict';
/* ============================================================================
   kaleidophone canvas lib -- photo.js
   A photograph as the material. When he loves a photograph, build the video out
   of the photograph, not out of line-art (WAKE ME UP BEFORE I CHANGE AGAIN v2,
   2026-10-24: the line-art droste was rejected, the film strip made of his own
   scan shipped). Needs: core.js, live.js.

   The scan is inlined by the build -- `node tools/build.mjs <piece> --photo scan.jpg`
   (render.mjs and still.mjs take --photo too) bakes `const PHOTO = "data:..."`
   ahead of the lib. The built page then holds the photograph: it is a render,
   and like every render it never enters the repository (canvas/dist and out/
   are ignored; CI refuses media). Without --photo, PHOTO is null and photo.js
   develops a synthetic negative of its own (a slit of light in a dark frame,
   grain, a leak at the edge), so the templates and CI never need a real one.

   Every picture a photo piece draws is a print: a crop of the scan, at a size,
   in a darkroom version (a per-channel LUT), made once at init and cached as a
   canvas. The light in the scan is measured once (photoLight), so a piece can
   treat it as a fixed point: zoom about it, crop to it, burn from it.

   boot({ ..., ready: PHX.ready }) holds __ready until the scan is decoded.
   ============================================================================ */

const PHX = { img: null, w: 0, h: 0, prints: {}, ready: null, light: null, synthetic: false };
PHX.ready = new Promise(res => {
  const url = typeof PHOTO === 'string' && PHOTO ? PHOTO : null;
  if (!url) { photoSynthetic(); res(); return; }
  const im = new Image();
  im.onload = () => { PHX.img = im; PHX.w = im.naturalWidth; PHX.h = im.naturalHeight; res(); };
  im.onerror = () => { console.error('the photograph did not decode: developing the synthetic negative instead'); photoSynthetic(); res(); };
  im.src = url;
});

// The synthetic negative: 1600x1200, a vertical slit of warm light a little left of centre, its glow
// falling off as light does (1 / (1 + (d / r)^2)), a light leak burning in from the right edge, film
// grain from the hash, a vignette. Seeded: the same picture on every machine.
function photoSynthetic() {
  const w = 1600, h = 1200, c = mkCanvas(w, h), x = c.getContext('2d', { alpha: false, willReadFrequently: true });
  const im = x.createImageData(w, h), d = im.data;
  const sx = 0.46 * w, sy = 0.52 * h, sw = 0.012 * w, sh = 0.30 * h;
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
    const dx = Math.max(0, Math.abs(i - sx) - sw) / (0.05 * w), dy = Math.max(0, Math.abs(y - sy) - sh) / (0.08 * h);
    const slit = 1 / (1 + (dx * dx + dy * dy) * 6);
    const core = Math.abs(i - sx) < sw && Math.abs(y - sy) < sh ? 1 : 0;
    const leak = Math.pow(clamp((i - 0.82 * w) / (0.18 * w)), 2) * (0.6 + 0.4 * Math.sin(y / h * 5.1 + 1.3));
    const vx = i / w - 0.5, vy = y / h - 0.5, vig = 1 - 1.6 * (vx * vx + vy * vy);
    const g = (HS(i + w * y, 7) - 0.5) * 0.06;
    const L = clamp((0.035 + 0.9 * slit + core) * vig + g);
    const o = 4 * (i + w * y);
    d[o] = 255 * clamp(L * 1.08 + 0.55 * leak);
    d[o + 1] = 255 * clamp(L * 0.92 + 0.22 * leak);
    d[o + 2] = 255 * clamp(L * 0.74 + 0.05 * leak);
    d[o + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  PHX.img = c; PHX.w = w; PHX.h = h; PHX.synthetic = true;
}

// The light in the scan, measured once on a 160 px copy: the centroid of its brightest 0.5 % (the
// core), and how far the light carries (the radius at which the mean brightness falls to half of
// the core's, and to a tenth). Fractions of the scan: { x, y, core, half, glow }.
function photoLight() {
  if (PHX.light) return PHX.light;
  const sw = 160, sh = Math.max(1, Math.round(160 * PHX.h / PHX.w));
  const c = mkCanvas(sw, sh), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(PHX.img, 0, 0, sw, sh);
  const d = x.getImageData(0, 0, sw, sh).data, n = sw * sh, lum = new Float32Array(n);
  for (let i = 0; i < n; i++) lum[i] = (0.2126 * d[4 * i] + 0.7152 * d[4 * i + 1] + 0.0722 * d[4 * i + 2]) / 255;
  const sorted = Float32Array.from(lum).sort(), thr = sorted[Math.floor(0.995 * (n - 1))];
  let cx = 0, cy = 0, m = 0;
  for (let i = 0; i < n; i++) if (lum[i] >= thr) { const wgt = lum[i]; cx += (i % sw) * wgt; cy += Math.floor(i / sw) * wgt; m += wgt; }
  cx = m ? cx / m : sw / 2; cy = m ? cy / m : sh / 2;
  // mean brightness in rings about the centroid
  const R = Math.ceil(Math.hypot(sw, sh)), ring = new Float64Array(R), cnt = new Float64Array(R);
  for (let i = 0; i < n; i++) { const r = Math.floor(Math.hypot(i % sw - cx, Math.floor(i / sw) - cy)); ring[r] += lum[i]; cnt[r]++; }
  const at = r => cnt[r] ? ring[r] / cnt[r] : 0, peak = at(0) || thr;
  let half = 1, glow = 1;
  for (let r = 1; r < R; r++) { if (half === 1 && at(r) < 0.5 * peak) half = r; if (at(r) < 0.1 * peak) { glow = r; break; } }
  return (PHX.light = { x: cx / sw, y: cy / sh, core: Math.max(1, half / 3) / sh, half: half / sh, glow: Math.max(glow, half + 1) / sh });
}

// Crops, in the scan's pixels: 'v' 9:16 about the light (full height), 'l' 3:2 landscape about the
// light (full width), 'z' a tight 3:2 on the light (the same negative, printed closer), 'all' the frame.
function photoCrop(kind) {
  const w = PHX.w, h = PHX.h, L = photoLight(), lx = L.x * w, ly = L.y * h;
  if (kind === 'all') return { x: 0, y: 0, w, h };
  if (kind === 'v') { const cw = Math.min(w, h * 9 / 16), ch = cw * 16 / 9; return { x: clamp(lx - cw / 2, 0, w - cw), y: clamp(ly - ch / 2, 0, h - ch), w: cw, h: ch }; }
  if (kind === 'z') { const cw = w * 0.42, ch = cw * 2 / 3; return { x: clamp(lx - cw / 2, 0, w - cw), y: clamp(ly - ch * 0.55, 0, h - ch), w: cw, h: ch }; }
  const ch = Math.min(h, w * 2 / 3), cw = ch * 3 / 2;
  return { x: clamp(lx - cw / 2, 0, w - cw), y: clamp(ly - ch / 2, 0, h - ch), w: cw, h: ch };
}
// where the light sits in a print of that crop, in the print's pixels
function photoLightIn(kind, pw, ph) {
  const r = photoCrop(kind), L = photoLight(), sx = pw / r.w, sy = ph / r.h;
  return { x: (L.x * PHX.w - r.x) * sx, y: (L.y * PHX.h - r.y) * sy, core: L.core * PHX.h * sy, half: L.half * PHX.h * sy, glow: L.glow * PHX.h * sy };
}

// The darkroom: one LUT per channel per version, over a soft print curve (lifted blacks, rolled-off
// whites). pos, dark, bright, neg (the orange-mask negative), sol (Sabattier), cold, hot, xpro
// (cross-processed: cyan shadows, yellow lights), fog (light-struck: a roll's first frames), hi (only
// the light, warm: what a feedback loop injects), flip (pos, mirrored).
const PHOTO_VERSIONS = ['pos', 'dark', 'bright', 'neg', 'sol', 'cold', 'hot', 'xpro', 'fog', 'hi', 'flip'];
const PHOTO_CURVE = (() => { const g = new Float32Array(256); for (let v = 0; v < 256; v++) { const u = clamp((v - 14) / 236); g[v] = 255 * (u < 0.5 ? 0.5 * Math.pow(2 * u, 1.18) : 1 - 0.5 * Math.pow(2 - 2 * u, 1.12)); } return g; })();
function photoLut(fx) {
  const L = [new Uint8ClampedArray(256), new Uint8ClampedArray(256), new Uint8ClampedArray(256)];
  for (let v0 = 0; v0 < 256; v0++) {
    const v = PHOTO_CURVE[v0], u = v / 255; let r = v, g = v, b = v;
    if (fx === 'dark') { r = g = b = Math.pow(u, 1.35) * 255 * 0.78; }
    else if (fx === 'bright') { r = g = b = Math.pow(u, 0.72) * 255 * 1.12; }
    else if (fx === 'neg') { r = (255 - v) * 0.96 + 8; g = (255 - v) * 0.72; b = (255 - v) * 0.42; }
    else if (fx === 'sol') { r = g = b = Math.max(0, v < 118 ? v * 1.25 : 255 - (v - 118) * 1.55); }
    else if (fx === 'cold') { r = v * 0.62; g = v * 0.86 + 2; b = v * 1.16 + 12; }
    else if (fx === 'hot') { r = v * 1.55 + 12; g = v * 1.15; b = v * 0.72; }
    else if (fx === 'xpro') { const k = u * u; r = v * (0.62 + 0.55 * k) + 4; g = v * (0.9 + 0.2 * k); b = v * (1.25 - 0.6 * k) + 10; }
    else if (fx === 'fog') { r = v * 0.35 + 150; g = v * 0.3 + 60; b = v * 0.25 + 18; }
    else if (fx === 'hi') { const y = Math.max(0, v - 96) * 2.1; r = y; g = y * 0.92; b = y * 0.78; }
    L[0][v0] = r; L[1][v0] = g; L[2][v0] = b;
  }
  return L;
}
// A print: crop `kind` at pw x ph, version fx, cached by all four.
function photoPrint(kind, fx, pw, ph) {
  pw = Math.max(1, Math.round(pw)); ph = Math.max(1, Math.round(ph));
  const key = `${kind}:${fx}:${pw}x${ph}`; if (PHX.prints[key]) return PHX.prints[key];
  const c = mkCanvas(pw, ph), x = c.getContext('2d', { alpha: false, willReadFrequently: true });
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  const r = photoCrop(kind);
  x.save(); if (fx === 'flip') { x.translate(pw, 0); x.scale(-1, 1); }
  x.drawImage(PHX.img, r.x, r.y, r.w, r.h, 0, 0, pw, ph); x.restore();
  const im = x.getImageData(0, 0, pw, ph), d = im.data, L = photoLut(fx === 'flip' ? 'pos' : fx);
  for (let i = 0; i < d.length; i += 4) { d[i] = L[0][d[i]]; d[i + 1] = L[1][d[i + 1]]; d[i + 2] = L[2][d[i + 2]]; }
  x.putImageData(im, 0, 0);
  return (PHX.prints[key] = c);
}
// Which version the k-th picture gets: the song's heat (0..1) weights the darkroom; the plain
// positive leads when the song is cold. `salt` gives another, independent deal.
function photoVersion(k, heat, salt = 0) {
  const w = { pos: 3.2 - 1.6 * heat, dark: 0.8, bright: 0.3 + 0.3 * heat, neg: 0.04 + 0.6 * heat * heat, cold: 0.12 + 0.3 * heat, hot: 0.1 + 0.7 * heat, flip: 0.6 + 0.4 * heat };
  const r = HS(k, 41 + salt), names = Object.keys(w);
  let tot = 0; for (const n of names) tot += w[n];
  let acc = 0; for (const n of names) { acc += w[n] / tot; if (r < acc) return n; }
  return 'pos';
}

// Song-relative heat, for a track whose rms is flat (a mastered, dense song reads "loud" all through):
// (mid + high + air) / 3 + rms / 3, smoothed over +-1.5 s, then mapped between the song's OWN 8th and
// 97th percentiles. Computed once from the pack at __init; photoHeat(t) reads it.
const PHOTO_HEAT = { a: null, fps: 100 };
function photoHeatInit(pack) {
  if (!pack || !pack.rms) return;
  const n = pack.rms.length, fps = pack.fps || 100, raw = new Float32Array(n);
  const k = key => pack[key] || pack.rms;
  for (let i = 0; i < n; i++) raw[i] = (k('mid')[i] + k('high')[i] + k('air')[i]) / 3 + pack.rms[i] / 3;
  const w = Math.round(1.5 * fps), cs = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) cs[i + 1] = cs[i] + raw[i];
  const heat = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - w), b = Math.min(n, i + w + 1); heat[i] = (cs[b] - cs[a]) / (b - a); }
  const s = Float32Array.from(heat).sort(), lo = s[Math.floor(0.08 * (n - 1))], hi = s[Math.floor(0.97 * (n - 1))];
  for (let i = 0; i < n; i++) heat[i] = clamp((heat[i] - lo) / (hi - lo || 1));
  PHOTO_HEAT.a = heat; PHOTO_HEAT.fps = fps;
}
function photoHeat(t) {
  const a = PHOTO_HEAT.a; if (!a) return 0.5;
  const x = clamp(t * PHOTO_HEAT.fps, 0, a.length - 1), i = Math.floor(x), f = x - i;
  return a[i] + (a[Math.min(a.length - 1, i + 1)] - a[i]) * f;
}
