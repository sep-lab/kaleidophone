// ---- the leaves ------------------------------------------------------------------------------
// The dancers that show the rule best. In the dance they fly in figures -- a slow helix, a wave
// across the facade, a figure of eight between the two windows, an eight-point star when the parts
// lock, a fountain, a storm -- and wink together on the keys. Watched, each just falls from where it
// was, flutters, and lies on the pavement; unwatched again, they all lift back into the figure.
// One leaf never stops: in the last look it is the only thing still dancing (THE leaf, below).
const NLEAF = 150;
const LEAF_COLS = [[206, 74, 40], [226, 120, 44], [240, 176, 64], [196, 150, 60], [150, 74, 36], [222, 96, 54], [244, 200, 92]];
const FORMS = [                                   // the figures follow what the camera is looking at
  [0, 'halo'], [19.0, 'ring'], [29.0, 'halo'], [37.2, 'wave'], [49.4, 'halo'], [56.0, 'fountain'], [66.0, 'halo'],
  [72.2, 'river'], [76.5, 'phalo'], [88.0, 'halo'], [97.4, 'spiral'], [107.6, 'fountain'], [118.8, 'halo'],
  [131.2, 'star'], [140.6, 'ring'], [143.6, 'drift'], [151.6, 'halo'], [167.0, 'ring'], [178.0, 'spiral'],
  [189.8, 'hang'], [198.0, 'fountain'], [217.6, 'phalo'], [227.0, 'star'], [240.0, 'storm'], [253.4, 'river'],
  [265.0, 'halo'],
];
const FORM_X = 1.8;                         // seconds to cross over from one figure to the next
const LF = {
  phalo(i, t) {
    const a = t * 0.45 + i * TAU / NLEAF * 3, r = 1.35 + 0.25 * Math.sin(i * 1.7);
    return [6 + Math.cos(a) * r * 1.2, 5.75 + Math.sin(a) * r * 0.85, 1.6 + 0.5 * Math.sin(a * 2 + i)];
  },
  halo(i, t) {
    const a = t * 0.5 + i * TAU / NLEAF * 3, r = 1.3 + 0.25 * Math.sin(i * 1.7);
    return [6 + Math.cos(a) * r * 1.15, 9.25 + Math.sin(a) * r * 0.85, 1.2 + 0.5 * Math.sin(a * 2 + i)];
  },
  drift(i, t) {
    const T = TREES[i % 2], s = T.x < 6 ? 1 : -1, a = t * 0.32 + i * 2.39, r = 1.4 + 1.6 * hsh(i, 3);
    return [T.x + s * (0.8 + Math.cos(a) * r * 0.8), 6.4 + 5 * hsh(i, 5) + 0.7 * Math.sin(t * 0.7 + i), T.z - 0.6 + Math.sin(a) * r * 0.5];
  },
  ring(i, t) {
    const n = i / NLEAF, a = t * 0.42 + n * TAU * 3.0, y = 4.4 + 7.4 * n + 0.35 * Math.sin(t * 1.2 + i);
    const r = 3.9 + 0.35 * (instAt(t) || 0.5) + 0.25 * keysPulse(t, 0.4);
    return [6 + Math.cos(a) * r, y, 2.1 + Math.sin(a) * 1.5];
  },
  wave(i, t) {
    const rows = 5, row = i % rows, col = Math.floor(i / rows), nc = Math.ceil(NLEAF / rows), x = -1.5 + 15 * col / (nc - 1);
    return [x, 4.9 + row * 1.55 + 0.75 * Math.sin(x * 0.85 - t * 2.0 + row * 0.9), 1.2 + 0.35 * row];
  },
  spiral(i, t) {
    const n = i / NLEAF, a = n * TAU * 4 + t * 0.55, r = 0.4 + 4.6 * Math.sqrt(n);
    return [6 + Math.cos(a) * r, 7.6 + Math.sin(a) * r * 0.92, 2.4 + 0.3 * Math.sin(a * 2)];
  },
  river(i, t) {
    const a = ((i / NLEAF) + t * 0.055) % 1 * TAU;
    return [6 + 2.3 * Math.sin(2 * a), 7.35 + 2.15 * Math.sin(a), 1.05 + 0.35 * Math.cos(a)];
  },
  star(i, t) {
    const u = (i + 0.5) / NLEAF, k = keysPulse(t, 0.35), R = 4.0 * (1 + 0.07 * k), r = R * 0.52, s = u * 16, j = Math.floor(s), f = s - j;
    const rot = t * 0.22, a0 = j * TAU / 16 + rot, a1 = (j + 1) * TAU / 16 + rot, r0 = j % 2 ? r : R, r1 = (j + 1) % 2 ? r : R;
    return [6 + lerp(Math.cos(a0) * r0, Math.cos(a1) * r1, f), 7.6 + lerp(Math.sin(a0) * r0, Math.sin(a1) * r1, f), 2.2];
  },
  fountain(i, t) {
    const per = 2.6, ph = (t / per + hsh(i, 7)) % 1, tau = ph * per, v0 = 7.4 + 1.6 * hsh(i, 9), g = 5.5;
    const ang = hsh(i, 11) * TAU;
    return [2.6 + Math.cos(ang) * 1.7 * ph, Math.max(0.1, v0 * tau - 0.5 * g * tau * tau), 9.2 + Math.sin(ang) * 2.4 * ph];
  },
  hang(i, t) {
    return [-0.5 + 13 * hsh(i, 13), 3.6 + 9.5 * hsh(i, 15) + 0.08 * Math.sin(t * 0.6 + i), 0.9 + 4.5 * hsh(i, 17)];
  },
  storm(i, t) {
    const n = i / NLEAF, a = t * 1.5 + i * 0.71, r = 1.4 + 4.6 * hsh(i, 19), y = 0.6 + 13 * ((hsh(i, 21) + t * 0.07) % 1);
    return [6 + Math.cos(a) * r, y, 3.0 + Math.sin(a) * r * 0.55];
  },
};
function formAt(t) {
  let i = 0; while (i < FORMS.length - 1 && t >= FORMS[i + 1][0]) i++;
  const prev = i ? FORMS[i - 1][1] : FORMS[0][1], u = i ? ease((t - FORMS[i][0]) / FORM_X) : 1;
  return [prev, FORMS[i][1], u];
}
function leafDance(i, t) {
  const [a, b, u] = formAt(t);
  const q = LF[b](i, t);
  if (u >= 1) return q;
  const p = LF[a](i, t);
  return [lerp(p[0], q[0], u), lerp(p[1], q[1], u) + 0.6 * Math.sin(Math.PI * u), lerp(p[2], q[2], u)];
}
const groundAt = z => (z > ST.walk + 0.1 && z < ST.road1) ? ST.roadY : 0;
// falling from p0 for tau seconds: a flutter down to the pavement, then lying still
function leafFall(i, p0, tau) {
  const v = 0.7 + 0.4 * hsh(i, 61), w = 0.2 + 0.2 * hsh(i, 63), ph = 6 * hsh(i, 65);
  const g = groundAt(p0[2]), tl = Math.max(0, (p0[1] - g) / v), tt = Math.min(tau, tl);
  return [p0[0] + 0.32 * (Math.sin(2.1 * tt + ph) - Math.sin(ph)) + w * tt, Math.max(g + 0.004, p0[1] - v * tt), p0[2] + 0.22 * (Math.sin(1.6 * tt + ph * 2) - Math.sin(ph * 2)) + 0.05 * tt, tau >= tl];
}
function leafPos(i, t) {
  const s = worldSeg(t);
  if (s.normal) return leafFall(i, leafDance(i, s.t0), t - s.t0);
  const d = leafDance(i, t);
  if (s.prev && t - s.t0 < RUSH) {
    const pn = leafFall(i, leafDance(i, s.prev[0]), s.t0 - s.prev[0]), u = ease((t - s.t0) / RUSH);
    return [lerp(pn[0], d[0], u), lerp(pn[1], d[1], u) + 0.9 * Math.sin(Math.PI * u), lerp(pn[2], d[2], u), false];
  }
  return [d[0], d[1], d[2], false];
}
// a plane leaf: five lobes, a stalk, a vein; it tumbles (flip) and turns (rot)
// a plane leaf: five pointed lobes (the top one longest), sinuses between, the stalk at the bottom
const LEAF_SHAPE = (() => {
  const tips = [[-150, 0.62], [-112, 0.92], [-90, 1.0], [-68, 0.92], [-30, 0.62]].map(([a, r]) => [rad(a), r]);
  const pts = [[0, 0.32]];
  pts.push([Math.cos(rad(160)) * 0.42, -Math.sin(rad(160)) * 0.42 * -1 + 0.0]);
  for (let k = 0; k < tips.length; k++) {
    const [a, r] = tips[k];
    pts.push([Math.cos(a - 0.12) * r * 0.78, Math.sin(a - 0.12) * r * 0.78]);
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    pts.push([Math.cos(a + 0.12) * r * 0.78, Math.sin(a + 0.12) * r * 0.78]);
    if (k < tips.length - 1) { const am = (a + tips[k + 1][0]) / 2; pts.push([Math.cos(am) * 0.42, Math.sin(am) * 0.42]); }
  }
  pts.push([Math.cos(rad(20)) * 0.42, Math.sin(rad(20)) * 0.42]);
  return pts.map(([x, y]) => [x, y + 0.08]);
})();
function drawLeaf(p, size, rot, flip, col, lying) {
  const s = size * SC(p[2]);
  const c = P(p[0], p[1], p[2]);
  if (s < 2.2) { ctx.fillStyle = rgbS(col); ctx.fillRect(c[0] - 1, c[1] - 1, 2, 2); return; }
  const cr = Math.cos(rot), sr = Math.sin(rot), fx = lying ? 1 : Math.max(0.16, Math.abs(flip)), fy = lying ? clamp(Math.sin(Math.atan2(CAM.ey - p[1], CAM.ez - p[2])), 0.15, 1) : 1;
  const pts = LEAF_SHAPE.map(([x, y]) => { const X = x * s * fx, Y = y * s; return [c[0] + (X * cr - Y * sr), c[1] + (X * sr + Y * cr) * fy]; });
  const shade = flip < 0 && !lying ? mulC(col, 0.78) : col;
  poly(pts, rgbS(shade), rgbS(mulC(col, 0.5)), clamp(s * 0.035, 0.6, 3.2), 1);
  if (s > 7) {
    const a = [c[0] - sr * s * 0.3 * fx, c[1] + cr * s * 0.3 * fy], b = [c[0] + sr * s * 0.75, c[1] - cr * s * 0.75 * fy];
    stroke([a, b], rgbS(mulC(col, 0.6)), clamp(s * 0.03, 0.5, 2.6), 1);
    if (s > 30) for (const ang of [-0.9, 0.9]) stroke([[lerp(a[0], b[0], 0.3), lerp(a[1], b[1], 0.3)], [lerp(a[0], b[0], 0.3) + Math.sin(rot + ang) * s * 0.5 * fx, lerp(a[1], b[1], 0.3) - Math.cos(rot + ang) * s * 0.5 * fy]], rgbS(mulC(col, 0.62)), clamp(s * 0.02, 0.5, 2), 1);
  }
}
function starThread(tq) {
  const [a, b, u] = formAt(tq), on = (b === 'star' ? u : a === 'star' ? 1 - u : 0) * WORLD.dance;
  if (on < 0.02) return;
  const k = keysPulse(tq, 0.35), R = 4.0 * (1 + 0.07 * k), r = R * 0.52, rot = tq * 0.22, pts = [];
  for (let j = 0; j <= 16; j++) { const a2 = j * TAU / 16 + rot, rr = j % 2 ? r : R; pts.push(P(6 + Math.cos(a2) * rr, 7.6 + Math.sin(a2) * rr, 2.2)); }
  const w = Math.max(2.2, 0.022 * SC(2.2));                                  // a thread you can see on a phone
  ctx.globalAlpha = 0.45 * on; stroke(pts, 'rgb(255,226,170)', w, 1); ctx.globalAlpha = 0.14 * on; stroke(pts, 'rgb(255,226,170)', w * 4, 1); ctx.globalAlpha = 1;
}
// tq: the frame's time (THE leaf); tw: the street's (held from the last look on)
function airLeaves(t, tq, items, tw = tq) {
  const amb = 0.6 + 0.4 * PAL.amb, psy = WORLD.psy;
  items.push([2.2, () => starThread(tw)]);
  for (let i = 0; i < NLEAF; i++) {
    const p = leafPos(i, tw);
    if (p[3]) continue;                                                     // on the ground: drawn with the carpet
    if (!onScreen(p[0] - 0.2, p[1] - 0.2, p[0] + 0.2, p[1] + 0.2, p[2], 30)) continue;
    // near the lens a leaf fades out rather than vanishing in one frame
    const d = CAM.ez - p[2], fade = clamp((d - 0.5) / 0.7);
    if (fade <= 0) continue;
    if (TEXT_BOX && TEXT_BOX.cover && inBox(P(p[0], p[1], p[2]), TEXT_BOX)) continue;   // a cover keeps its lettering clear
    let col = mulC(LEAF_COLS[i % LEAF_COLS.length], amb);
    if (psy > 0.02) col = mixC(col, hsl2rgb((0.8 + 0.1 * Math.sin(i * 1.3 + tw * 0.4)) % 1, 0.62, 0.56), 0.45 * psy);   // the bloom turns them
    const size = 0.07 + 0.06 * hsh(i, 31);
    const k = keysPulse(tw - 0.004 * i, 0.25) * WORLD.dance;
    const rot = tw * (0.8 + 1.6 * hsh(i, 33)) * (hsh(i, 35) < 0.5 ? -1 : 1) + i, flip = Math.cos(tw * (2 + 2.5 * hsh(i, 37)) + i * 1.3 + 3 * k);
    items.push([p[2], () => { if (fade < 1) ctx.globalAlpha = fade; drawLeaf(p, size * (1 + 0.25 * k), rot, flip, col, false); ctx.globalAlpha = 1; }]);
  }
  theLeaf(t, tq, items);
}
const inBox = (q, b) => q[0] > b[0] && q[0] < b[2] && q[1] > b[1] && q[1] < b[3];
// the carpet: what has already fallen, more of it as the evening goes; plus the dancers lying down
function groundLeaves(t, tq) {
  const amb = 0.55 + 0.45 * PAL.amb, n = Math.floor(90 + 160 * clamp(tq / DUR));
  for (let k = 0; k < n; k++) {
    const gutter = k % 3 === 0;
    const x = -3 + 18 * hsh(k, 71), z = gutter ? ST.walk - 0.05 - 0.3 * hsh(k, 73) : 0.3 + (ST.walk - 0.6) * hsh(k, 75);
    if (!onScreen(x - 0.2, 0, x + 0.2, 0.01, z, 20)) continue;
    drawLeaf([x, 0.004, z], 0.08 + 0.05 * hsh(k, 77), TAU * hsh(k, 79), 1, mulC(LEAF_COLS[k % LEAF_COLS.length], amb * 0.9), true);
  }
  for (let i = 0; i < NLEAF; i++) {
    const p = leafPos(i, tq);
    if (!p[3]) continue;
    if (!onScreen(p[0] - 0.2, p[1], p[0] + 0.2, p[1] + 0.01, p[2], 20)) continue;
    drawLeaf(p, 0.07 + 0.06 * hsh(i, 31), TAU * hsh(i, 39), 1, mulC(LEAF_COLS[i % LEAF_COLS.length], amb), true);
  }
}

// ---- THE leaf: in the last look it keeps dancing when nothing else does ---------------------
// From the right-hand tree, down past the piano's window, up again (it shouldn't be able to) to
// his window, in, and down beside the ashtray -- where it keeps turning till the end.
const THE = {
  t0: 272.6, land: STORY.leafLand[0], rest: STORY.leafLand[1],
  path: [[272.6, [10.6, 10.6, 2.6]], [274.4, [9.2, 8.6, 2.2]], [276.0, [7.6, 6.9, 1.5]], [277.6, [6.4, 5.9, 1.1]], [279.0, [5.4, 6.6, 1.0]],
    [280.4, [5.6, 8.4, 0.8]], [281.6, [6.0, 9.25, 0.35]], [282.4, [5.75, 8.75, -0.25]], [282.6, [5.62, 8.5, -0.5]]],
};
function catmull(path, t) {
  let i = 0; while (i < path.length - 2 && t >= path[i + 1][0]) i++;
  const [ta, a] = path[i], [tb, b] = path[i + 1], u = clamp((t - ta) / (tb - ta));
  const p0 = path[Math.max(0, i - 1)][1], p3 = path[Math.min(path.length - 1, i + 2)][1];
  const f = (k) => { const P0 = p0[k], P1 = a[k], P2 = b[k], P3 = p3[k]; return 0.5 * ((2 * P1) + (-P0 + P2) * u + (2 * P0 - 5 * P1 + 4 * P2 - P3) * u * u + (-P0 + 3 * P1 - 3 * P2 + P3) * u * u * u); };
  return [f(0), f(1), f(2)];
}
function thePos(tq) {
  if (tq < THE.t0) return null;
  const restP = [ASH.x - 0.2, DESK.y + 0.006, ASH.z + 0.12];          // beside the ashtray, on the window's side
  if (tq >= THE.land) { const u = ease((tq - THE.land) / (THE.rest - THE.land)); const a = catmull(THE.path, THE.land); return [lerp(a[0], restP[0], u), lerp(a[1], restP[1], u), lerp(a[2], restP[2], u), u >= 1]; }
  return [...catmull(THE.path, tq), false];
}
function theLeaf(t, tq, items) {
  const p = thePos(tq); if (!p) return;
  const col = [222, 58, 30], size = 0.15;
  const lying = p[3];
  const rot = lying ? 0.4 + (tq - THE.rest) * 0.35 : tq * 2.2, flip = lying ? 1 : Math.cos(tq * 3.1);
  const glowK = lying ? 0.3 : 0.55;
  const draw = () => {
    const c = P(p[0], p[1], p[2]); glow(c[0], c[1], 0.3 * SC(p[2]), `rgba(255,170,90,${glowK})`);
    drawLeaf(p, size, rot, flip, col, lying);
  };
  if (p[2] >= -0.3) items.push([p[2], draw]);
}
// inside the room: drawn with his desk (clipped to the window)
function theLeafRoom(t, tq) {
  const p = thePos(tq); if (!p || p[2] >= -0.3) return;
  const lying = p[3], rot = lying ? 0.4 + (tq - THE.rest) * 0.35 : tq * 2.2, flip = lying ? 1 : Math.cos(tq * 3.1);
  const c = P(p[0], p[1], p[2]); glow(c[0], c[1], 0.25 * SC(p[2]), 'rgba(255,170,90,0.25)');
  drawLeaf(p, 0.15, rot, flip, [222, 58, 30], lying);
}
// the camera in the finale: with the leaf, then down to the desk
function leafCam(t) {
  if (t < 273.6) return null;
  const k = ease((t - 273.6) / 1.6);
  const follow = tt => { const p = catmull(THE.path, Math.max(THE.t0, tt + 0.35));
    return lookAt(LAND ? { ex: p[0] + 0.5, ey: p[1] + 0.4, ez: p[2] + 3.6, look: [p[0] - 0.1, p[1], p[2]], f: 1100 }
      : { ex: p[0] + 0.2, ey: p[1] + 0.35, ez: p[2] + 3.1, look: [p[0], p[1] + 0.1, p[2]], f: 1300 }); };
  if (t < 281.8) return { k, ...follow(t) };
  const SH = LAND ? SHOTS_L : SHOTS_P;
  if (t >= 283.6) {                                                         // in to the ashtray for the last note
    const u2 = easeInOut((t - 283.6) / 0.9), d0 = SH.desk, d1 = SH.ash, o2 = { k: 1 };
    for (const key of ['ex', 'ey', 'tx', 'ty', 'f']) o2[key] = lerp(d0[key], d1[key], u2);
    o2.ez = Math.exp(lerp(Math.log(d0.ez), Math.log(d1.ez), u2));
    return o2;
  }
  const d = SH.desk, a = follow(281.8), u = easeInOut((t - 281.8) / 1.8), o = { k: 1 };
  for (const key of ['ex', 'ey', 'tx', 'ty', 'f']) o[key] = lerp(a[key], d[key], u);
  o.ez = Math.exp(lerp(Math.log(a.ez), Math.log(d.ez), u));
  return o;
}
