// ---- light: one evening in 4:46 --------------------------------------------------------------
// Golden hour as the piano starts, dusk while he talks, blue hour when he stops, night for the dance.
// Flat colours throughout (no gradients but light): the sky is posterised into bands.
const PALK = [
  { t: 0,   skyTop: [70, 92, 130], skyMid: [226, 146, 104], skyLow: [250, 200, 128], sun: 1,
    wall: [210, 156, 104], wallSh: [168, 114, 80], trim: [232, 202, 156], stone: [168, 152, 132], shutter: [78, 104, 80],
    glass: [92, 104, 118], road: [96, 88, 90], walk: [178, 160, 136], curb: [150, 140, 128], ink: [38, 28, 24], amb: 1.0, lamp: 0 },
  { t: 112, skyTop: [40, 52, 98], skyMid: [156, 92, 120], skyLow: [236, 142, 98], sun: 0.55,
    wall: [178, 126, 94], wallSh: [138, 96, 76], trim: [204, 170, 136], stone: [138, 124, 112], shutter: [64, 86, 72],
    glass: [70, 76, 98], road: [78, 72, 80], walk: [146, 130, 116], curb: [124, 114, 108], ink: [34, 26, 26], amb: 0.85, lamp: 0.35 },
  { t: 180, skyTop: [24, 32, 70], skyMid: [58, 68, 116], skyLow: [132, 106, 142], sun: 0.1,
    wall: [118, 96, 100], wallSh: [88, 72, 82], trim: [146, 126, 128], stone: [96, 88, 92], shutter: [48, 64, 62],
    glass: [42, 50, 76], road: [52, 50, 62], walk: [98, 90, 96], curb: [84, 78, 86], ink: [26, 22, 28], amb: 0.62, lamp: 0.85 },
  { t: 246, skyTop: [12, 16, 38], skyMid: [24, 32, 62], skyLow: [58, 52, 82], sun: 0,
    wall: [82, 68, 76], wallSh: [60, 50, 60], trim: [104, 90, 98], stone: [68, 62, 70], shutter: [36, 48, 50],
    glass: [26, 32, 54], road: [38, 38, 50], walk: [72, 66, 74], curb: [62, 58, 66], ink: [20, 18, 24], amb: 0.48, lamp: 1 },
  { t: 999, skyTop: [12, 16, 38], skyMid: [24, 32, 62], skyLow: [58, 52, 82], sun: 0,
    wall: [82, 68, 76], wallSh: [60, 50, 60], trim: [104, 90, 98], stone: [68, 62, 70], shutter: [36, 48, 50],
    glass: [26, 32, 54], road: [38, 38, 50], walk: [72, 66, 74], curb: [62, 58, 66], ink: [20, 18, 24], amb: 0.48, lamp: 1 },
];
const PAL = {};
function palAt(t) {
  let i = 0; while (i < PALK.length - 2 && t >= PALK[i + 1].t) i++;
  const a = PALK[i], b = PALK[i + 1], u = easeInOut(clamp((t - a.t) / (b.t - a.t)));
  for (const k in a) {
    if (k === 't') continue;
    PAL[k] = Array.isArray(a[k]) ? mixC(a[k], b[k], u) : lerp(a[k], b[k], u);
  }
  PAL.lit = [250, 196, 110];         // a lamp-lit room: the same all evening, so it wins as the street darkens
  PAL.litDeep = [214, 140, 70];
  PAL.night = 1 - PAL.amb;           // 0 at golden hour, ~0.5 at night
  PAL.warmK = lerp(0.6, 0.3, clamp(PAL.night * 2));
  return PAL;
}

// the sky: bands by elevation above the horizon (where the eye's height meets infinity)
const SKY_BANDS = [0, 2.5, 5.5, 9, 13, 18, 24, 31, 40, 52, 90];
function drawSky(t, psy) {
  const yh = VH / 2 + CAM.f * CAM.ky;                                  // the horizon on screen
  const Y = deg => yh - CAM.f * Math.tan(rad(Math.min(deg, 80)));
  ctx.fillStyle = rgbS(PAL.skyTop); ctx.fillRect(0, 0, VW, VH);
  for (let i = SKY_BANDS.length - 2; i >= 0; i--) {
    const u = (i + 0.5) / (SKY_BANDS.length - 1);
    const m = PAL.warmK;
    let c = u < m ? mixC(PAL.skyLow, PAL.skyMid, u / m) : mixC(PAL.skyMid, PAL.skyTop, Math.pow((u - m) / (1 - m), 0.8));
    if (psy > 0) {                                                     // the bloom: the bands' hues turn, band by band
      const h = 0.72 + 0.22 * Math.sin(t * 0.35 + i * 0.7), k = psy * 0.62;    // magenta to violet to blue, slowly turning
      c = mixC(c, hsl2rgb(h % 1, 0.45, 0.2 + 0.04 * i / SKY_BANDS.length), k);
    }
    const y0 = Y(SKY_BANDS[i + 1]), y1 = i ? Y(SKY_BANDS[i]) : VH;
    if (y1 < 0 || y0 > VH) continue;
    ctx.fillStyle = rgbS(c); ctx.fillRect(0, y0, VW, y1 - y0 + 1);
  }
  // long thin clouds, lit from below at golden hour, grey later
  for (let k = 0; k < 6; k++) {
    const el = 6 + 4.5 * k + 3 * hsh(k, 3), az = -40 + 80 * hsh(k, 7) + t * 0.05 * (0.6 + hsh(k, 9)), len = 14 + 18 * hsh(k, 11);
    const yc = Y(el), xc = VW / 2 + CAM.f * Math.tan(rad(az)) * 0.35 - CAM.f * CAM.kx * 0.02;
    const L = CAM.f * Math.tan(rad(len)) * 0.35, th = 6 + 10 * hsh(k, 13);
    const lit = clamp(PAL.sun * 1.2), c = mixC(mixC(PAL.skyMid, [255, 214, 170], 0.55 * lit), [255, 255, 255], 0.06);
    ctx.fillStyle = rgbS(c, 0.55 * (1 - 0.6 * PAL.night)); ctx.beginPath();
    ctx.ellipse(xc, yc, L, th, -0.02, 0, TAU); ctx.fill();
  }
  // the moon comes up as it gets dark; a few stars once it's night
  const mo = smooth(120, 175, t);
  if (mo > 0) {
    const mx = VW * (LAND ? 0.2 : 0.22) - CAM.f * CAM.kx * 0.03, my = Y(34 + 6 * (1 - mo));
    glow(mx, my, 90, `rgba(250,236,200,${(0.16 * mo).toFixed(3)})`);
    // a crescent: the disc's outer arc between the two discs' crossing points, back along the inner
    // disc's arc (never painted over in a sky colour)
    if (!(TEXT_BOX && TEXT_BOX.cover && my < 70)) { ctx.fillStyle = rgbS([246, 236, 206], mo); ctx.fill(crescent(mx, my, 17, mx + 7, my - 4, 15.5)); }
  }
  const st = smooth(185, 230, t);
  if (st > 0) for (let k = 0; k < 40; k++) {
    const sx = hsh(k, 21) * VW, sy = Y(14 + 60 * hsh(k, 23));
    if (sy < 0 || sy > VH) continue;
    const tw = 0.6 + 0.4 * Math.sin(t * (1.3 + hsh(k, 27)) + k), r = 1.1 + 1.3 * hsh(k, 29) + psy * 1.5 * keysPulse(t - 0.03 * k);
    ctx.fillStyle = rgbS([236, 232, 214], st * tw * (0.45 + 0.4 * hsh(k, 25)));
    ctx.fillRect(sx - r / 2, sy - r / 2, r, r);
  }
}
function hsl2rgb(h, s, l) {
  const f = n => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [255 * f(0), 255 * f(8), 255 * f(4)];
}

// the region of disc 1 outside disc 2, as one path (no fill rule needed)
function crescent(x1, y1, r1, x2, y2, r2) {
  const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy), a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const bx = x1 + a * dx / d, by = y1 + a * dy / d, p1 = [bx - dy / d * h, by + dx / d * h], p2 = [bx + dy / d * h, by - dx / d * h];
  const ang = (cx, cy, p) => Math.atan2(p[1] - cy, p[0] - cx), mid = (a0, a1) => a0 + ((a1 - a0 + 2 * TAU) % TAU) / 2;
  const a1 = ang(x1, y1, p1), a2 = ang(x1, y1, p2), b1 = ang(x2, y2, p1), b2 = ang(x2, y2, p2);
  const ma = mid(a1, a2), outerCw = Math.hypot(x1 + Math.cos(ma) * r1 - x2, y1 + Math.sin(ma) * r1 - y2) > r2;      // that way round misses disc 2
  const mb = mid(b2, b1), innerCw = Math.hypot(x2 + Math.cos(mb) * r2 - x1, y2 + Math.sin(mb) * r2 - y1) < r1;     // that way round lies inside disc 1
  const path = new Path2D();
  path.arc(x1, y1, r1, a1, a2, !outerCw);
  path.arc(x2, y2, r2, b2, b1, !innerCw);
  path.closePath();
  return path;
}
