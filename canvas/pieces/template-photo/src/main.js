// ============================================================================
//  TEMPLATE · PHOTO -- a piece made of one photograph starts here.
//  Copy canvas/pieces/template-photo/ to canvas/pieces/<your-piece>/, rename (piece.json, template.html),
//  then build it with the scan: node tools/build.mjs <your-piece> --photo scan.jpg (render.mjs and
//  still.mjs take --photo too). The built page holds the photograph: never commit it.
//  The contract, as every piece: a pure function of time and the song (a frame's look, its print, its
//  burn are functions of t), the grid first, one draw for live, render and cover.
//  Three engines over the same prints (lib/photo.js), chosen by the variant axis "engine":
//    strip   the scan as frames on a roll of film through a gate; the claw pulls one frame down per
//            beat (all the motion in the first fifth of the beat, a hold after) and runs free when hot
//    melt    the light sinks through the picture: each column's spans brighter than this frame's
//            threshold sorted dark to bright, downward -- from the print, from scratch, every frame
//    window  a photographic droste into the light: nested prints, each feathered into the one outside
// ============================================================================
const G = makeGrid({ bpm: 120, downbeat: 0, beatsPerBar: 4 });
const DUR = 16.0;
const VARIANTS = { engine: { at: 0, options: ['strip', 'melt', 'window'], default: 'strip' } };
const INK = { bg: '#0b0907', film: '#1a120b', rebate: '#2a1c10' };

// ---------------------------------------------------------------- the strip
// One film frame per beat. The frame number at time t: whole frames for the beats gone by, plus the
// pull-down of this one -- a claw moves the film in the first 20 % of the beat and holds it after.
// When the song is hot the claw lets go and the film runs at a steady rate (free = 1): both curves go
// 0 -> 1 over the beat, so the blend is continuous on every beat line.
function stripPos(t) {
  const b = Math.max(0, G.beatOf(t)), k = Math.floor(b), u = b - k;
  const free = smooth(0.62, 0.9, photoHeat(G.bt(k / G.beatsPerBar)));
  return k + lerp(ease(clamp(u / 0.2)), u, free);
}
const FRAME = { w: 900, h: 600, gap: 84 };              // a film frame (3:2) and the bar between frames
function drawStrip(t, env, wide) {
  const pos = stripPos(t), pitch = FRAME.h + FRAME.gap, heat = photoHeat(t);
  const scale = wide ? 0.62 : 1.22, cx = W / 2, cy = H / 2;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
  // the film base, its rebates and sprocket holes
  const sw = FRAME.w + 260, top = -H / scale, bot = H / scale;
  ctx.fillStyle = INK.film; ctx.fillRect(-sw / 2, top, sw, bot - top);
  const frac = pos - Math.floor(pos);
  for (let i = -4; i <= 4; i++) {
    const k = Math.floor(pos) + i, y = (i - frac) * pitch - FRAME.h / 2;
    // the k-th frame: a print in the darkroom version the song's heat deals it
    const fx = photoVersion(k, photoHeat(G.bt(Math.max(0, k) / G.beatsPerBar)));
    ctx.drawImage(photoPrint('l', fx, FRAME.w, FRAME.h), -FRAME.w / 2, y, FRAME.w, FRAME.h);
    ctx.fillStyle = INK.rebate;
    for (let s = 0; s < 4; s++) {
      const hy = y - FRAME.gap / 2 + s * pitch / 4 - 14;
      for (const hx of [-sw / 2 + 34, sw / 2 - 74]) { ctx.fillStyle = '#05040a'; ctx.fillRect(hx, hy, 40, 28); }
    }
  }
  ctx.restore();
  // the gate: dark around the aperture, the lamp behind it (its brightness with the music)
  const lamp = 0.55 + 0.45 * (env.rms || 0);
  ctx.save();
  ctx.fillStyle = `rgba(11,9,7,${wide ? 0.0 : 0.9})`;
  const aw = FRAME.w * scale, ah = FRAME.h * scale;
  if (!wide) {
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(cx - aw / 2, cy - ah / 2, aw, ah); ctx.fill('evenodd');
  }
  ctx.globalCompositeOperation = 'multiply';
  const v = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(aw, ah) * 0.75);
  v.addColorStop(0, `rgba(255,248,236,${lamp})`); v.addColorStop(1, `rgba(60,40,24,${lamp})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  return { frame: Math.floor(pos), heat: +heat.toFixed(2) };
}

// ---------------------------------------------------------------- the melt
const MELTX = { data: {}, c: null, x: null, im: null, tmp: null };
function meltSource(fx) {
  if (MELTX.data[fx]) return MELTX.data[fx];
  const c = photoPrint('v', fx, 1080, 1920), d = c.getContext('2d').getImageData(0, 0, 1080, 1920).data;
  const lum = new Uint8Array(1080 * 1920);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) lum[j] = (d[i] * 54 + d[i + 1] * 183 + d[i + 2] * 19) >> 8;
  return (MELTX.data[fx] = { d, lum });
}
// p: how far this fall has run, 0..1; k: which fall (seeds the columns' delays and jitter)
function meltFrame(fx, p, k) {
  const W0 = 1080, H0 = 1920, src = meltSource(fx);
  if (!MELTX.c) {
    MELTX.c = mkCanvas(W0, H0); MELTX.x = MELTX.c.getContext('2d', { alpha: false, willReadFrequently: true }); MELTX.im = MELTX.x.createImageData(W0, H0);
    MELTX.tmp = { r: new Uint8Array(H0), g: new Uint8Array(H0), b: new Uint8Array(H0), l: new Uint8Array(H0), cnt: new Int32Array(257) };
  }
  const out = MELTX.im.data, lum = src.lum, { r, g, b, l, cnt } = MELTX.tmp;
  out.set(src.d);
  const L = photoLightIn('v', W0, H0);
  for (let x = 0; x < W0; x++) {
    // each column starts running at its own moment of the fall, columns near the light first
    const near = 1 - Math.min(1, Math.abs(x - L.x) / (W0 / 2));
    const delay = (0.04 + 0.5 * HS(x, k * 3 + 1)) * (1 - 0.7 * near);
    if (p <= delay) continue;
    const q = ease((p - delay) / (1 - delay));
    const thr = Math.round(lerp(205, 5, q) + (HS(x, k * 3 + 2) - 0.5) * 30 * (1 - q));
    let y = 0;
    while (y < H0) {
      if (lum[y * W0 + x] <= thr) { y++; continue; }
      let y1 = y; while (y1 < H0 && lum[y1 * W0 + x] > thr) y1++;
      const n = y1 - y;
      if (n > 3) {                                     // a counting sort of the span by luminance
        cnt.fill(0);
        for (let i = 0; i < n; i++) { const o = ((y + i) * W0 + x) * 4; r[i] = out[o]; g[i] = out[o + 1]; b[i] = out[o + 2]; const lv = lum[(y + i) * W0 + x]; l[i] = lv; cnt[lv + 1]++; }
        for (let i = 0; i < 256; i++) cnt[i + 1] += cnt[i];
        for (let i = 0; i < n; i++) { const pos = cnt[l[i]]++; const o = ((y + pos) * W0 + x) * 4; out[o] = r[i]; out[o + 1] = g[i]; out[o + 2] = b[i]; }
      }
      y = y1;
    }
  }
  MELTX.x.putImageData(MELTX.im, 0, 0);
  return MELTX.c;
}
function drawMelt(t) {
  const fallLen = 4 * G.bar, f = Math.max(0, t - G.downbeat) / fallLen, k = Math.floor(f), p = f - k;
  const fx = photoVersion(k, photoHeat(G.bt(4 * k)), 9);
  ctx.drawImage(meltFrame(fx, clamp(p * 1.08), k), 0, 0, W, H);
  return { fall: k, p: +p.toFixed(3), fx };
}

// ---------------------------------------------------------------- the window
// A level every two bars. Level i is the print scaled by K^-(i - z) about the light, feathered into
// the level outside it with a soft mask; drawn from the outside in, down to a level smaller than a pixel.
function drawWindow(t) {
  const K = 3.4, z = Math.max(0, t) / (2 * G.bar), zi = Math.floor(z), zf = z - zi;
  const L = photoLightIn('v', W, H);
  const level = i => photoPrint('v', photoVersion(zi + i, photoHeat(t), 5), W, H);
  for (let i = 0; i < 8; i++) {
    const s = Math.pow(K, zf - i);                     // the scale of level i on screen
    if (s * W < 1) break;
    const img = level(i);
    ctx.save();
    ctx.translate(L.x, L.y); ctx.scale(s, s); ctx.translate(-L.x, -L.y);
    if (i === 0) ctx.drawImage(img, 0, 0, W, H);
    else {
      // the feather: a circle about the light, as wide as its half-bright radius in the print outside,
      // held inside the frame (a mask's radius must be measured: one too big feathers nothing)
      const r = clamp(L.half * K, 120, 0.42 * W);
      const m = mkCanvas(W, H), mx = m.getContext('2d');
      mx.drawImage(img, 0, 0, W, H);
      mx.globalCompositeOperation = 'destination-in';
      const gr = mx.createRadialGradient(L.x, L.y, 0.25 * r, L.x, L.y, r);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      mx.fillStyle = gr; mx.fillRect(0, 0, W, H);
      ctx.drawImage(m, 0, 0);
    }
    ctx.restore();
  }
  return { level: zi, z: +zf.toFixed(3) };
}

// ---------------------------------------------------------------- grain and the frame
const GRAINS = [];
function grain(t, a) {
  if (!GRAINS.length) for (let i = 0; i < 4; i++) GRAINS.push(noiseTile(256, 31 + i, 70, `photo-grain-${i}`));
  const n = Math.floor(t * 24 + 1e-6);
  overlayTile(ctx, GRAINS[n % 4], W, H, HS(n, 1) * 256, HS(n, 2) * 256, a, 'overlay');
}

function draw(t, env, flags = {}) {
  t = ((t % DUR) + DUR) % DUR;
  const engine = (flags.variant && flags.variant.engine) || VARIANTS.engine.default;
  base(); ctx.fillStyle = INK.bg; ctx.fillRect(0, 0, W, H);
  let info;
  if (engine === 'melt') info = drawMelt(t);
  else if (engine === 'window') info = drawWindow(t);
  else info = drawStrip(t, env, Math.floor(Math.max(0, G.barOf(t))) % 4 === 3);
  base(); grain(t, 0.08 + 0.05 * (env.rms || 0));
  return { engine, ...info, synthetic: PHX.synthetic };
}

function cover(name) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = INK.bg; ctx.fillRect(0, 0, PXW, PXH);
  coverCrop(0.22);
  if (name === 'print') ctx.drawImage(photoPrint('v', 'pos', W, H), 0, 0, W, H);
  else drawStrip(6.4, { rms: 0.6 }, true);
  base(); grain(0, 0.06);
}

boot({ bpm: G.bpm, dur: DUR, draw, cover, idleT: 2.0, root: 110, variants: VARIANTS, ready: PHX.ready, init: photoHeatInit });
