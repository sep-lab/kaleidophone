// ---- the building ----------------------------------------------------------------------------
// A city street front: an ochre facade with a stone ground floor, balconies on the first floor,
// a band of eight-point stars in the stucco between the floors and another under the cornice, a
// balustrade with keyhole openings on the roof, two TV aerials and a chimney.
const BLD = { f1: 4.2, f2: 7.5, f3: 10.8, top: 14.1, corn: 14.55, roof: 15.6 };
const OPEN = [
  { k: 'piano', x0: 4.85, x1: 7.15, y0: 4.25, y1: 7.0, bal: true },
  { k: 'side', id: 1, x0: 1.05, x1: 2.45, y0: 4.25, y1: 6.85, bal: true },
  { k: 'side', id: 2, x0: 9.55, x1: 10.95, y0: 4.25, y1: 6.85, bal: true },
  { k: 'sep', x0: 5.0, x1: 7.0, y0: 8.15, y1: 10.45 },
  { k: 'side', id: 3, x0: 1.05, x1: 2.45, y0: 8.1, y1: 10.25 },
  { k: 'side', id: 4, x0: 9.55, x1: 10.95, y0: 8.1, y1: 10.25 },
  { k: 'side', id: 5, x0: 1.05, x1: 2.45, y0: 11.4, y1: 13.4 },
  { k: 'side', id: 6, x0: 5.1, x1: 6.9, y0: 11.4, y1: 13.4 },
  { k: 'side', id: 7, x0: 9.55, x1: 10.95, y0: 11.4, y1: 13.4 },
  { k: 'shop', id: 8, x0: 0.7, x1: 3.9, y0: 0.0, y1: 3.3 },
  { k: 'door', id: 9, x0: 5.25, x1: 6.75, y0: 0.0, y1: 3.35 },
  { k: 'cafe', id: 10, x0: 8.1, x1: 11.3, y0: 0.0, y1: 3.15 },
];
const WSEP = OPEN[3], WPIANO = OPEN[0];
const REVEAL = 0.34;                      // wall thickness at the openings

// The neighbours' windows: who is home when (a dark window, a lamp, a TV), and in the dance the lit
// ones pulse with the keys like a light organ.
const SIDE = {
  1: { shut: 0.55, lit: [[176, 400]], tint: [252, 206, 130] },
  2: { shut: 1.0, lit: [] },
  3: { shut: 0.0, lit: [[0, 400]], tint: [240, 170, 110], curtain: true },
  4: { shut: 0.35, lit: [[148, 244]], tint: [255, 214, 150] },
  5: { shut: 0.2, lit: [[198, 400]], tint: [130, 170, 255], tv: true },
  6: { shut: 0.0, lit: [[104, 400]], tint: [255, 200, 128], curtain: true },
  7: { shut: 0.8, lit: [[60, 150]], tint: [250, 190, 120] },
};

function quadP(x0, y0, x1, y1, z) { return [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)]; }
function pathQuad(q, path) { path.moveTo(q[0][0], q[0][1]); for (let i = 1; i < 4; i++) path.lineTo(q[i][0], q[i][1]); path.closePath(); }
function fillQ(q, c, a = 1) { ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); for (let i = 1; i < q.length; i++) ctx.lineTo(q[i][0], q[i][1]); ctx.closePath(); ctx.fillStyle = rgbS(c, a); ctx.fill(); }

// the street wall either side, simpler: plain stucco, rows of shuttered windows
function drawNeighbors(t) {
  const blocks = [
    { x0: -15, x1: -0.02, h: 13.1, c: [184, 150, 140], seed: 3 },
    { x0: 12.02, x1: 27, h: 16.8, c: [206, 182, 128], seed: 5 },
  ];
  for (const b of blocks) {
    if (!onScreen(b.x0, 0, b.x1, b.h + 2, 0, 200)) continue;
    const c = mixC(mulC(b.c, PAL.amb), PAL.wallSh, 0.25);
    fillQ(quadP(b.x0, 0, b.x1, b.h, 0), c);
    fillQ(quadP(b.x0, 0, b.x1, 4.0, 0), mulC(c, 0.82));
    wrect(b.x0, b.h, b.x1, b.h + 0.35, 0, mulC(c, 1.08), PAL.ink, LWz(0, 0.015));
    const nx = Math.floor((b.x1 - b.x0) / 2.6);
    for (let i = 0; i < nx; i++) for (let fl = 0; fl < 4; fl++) {
      const x = b.x0 + 0.9 + i * 2.6, y = 4.6 + fl * 3.15;
      if (y + 2 > b.h) continue;
      const h = hsh(b.seed * 31 + i, fl), lit = hsh(b.seed + i * 7, fl * 3) < 0.28 && t > 60 + 120 * h;
      const glassC = lit ? mixC(PAL.lit, [255, 230, 190], 0.2) : PAL.glass;
      wrect(x, y, x + 1.1, y + 1.9, 0, glassC, PAL.ink, LWz(0, 0.014));
      const sh = clamp(hsh(b.seed + 5, i * 13 + fl) * 1.3);
      if (sh > 0.08) wrect(x, y + 1.9 * (1 - sh), x + 1.1, y + 1.9, 0, mixC(PAL.shutter, c, 0.35), PAL.ink, LWz(0, 0.01));
    }
  }
}

// aerials and the chimney, behind the balustrade
function drawRoofStuff(t, sway) {
  const ink = PAL.ink, lw = LWz(-2, 0.012, 0.7, 2.2);
  for (const [x, z, h] of [[2.9, -2.4, 3.1], [9.3, -3.2, 2.6]]) {
    const top = BLD.roof + h, w = 0.05 * Math.sin(sway + x);
    wline([[x, BLD.roof - 0.4, z], [x + w, top, z]], ink, lw);
    for (let k = 0; k < 4; k++) {
      const y = top - 0.25 - k * 0.42, L = 0.85 - 0.12 * k;
      wline([[x - L / 2 + w, y, z], [x + L / 2 + w, y + 0.06, z]], ink, lw * 0.85);
      for (let e = 0; e < 5; e++) { const ex = x - L / 2 + w + L * e / 4; wline([[ex, y - 0.09, z], [ex, y + 0.12, z]], ink, lw * 0.6); }
    }
    wline([[x + w, top - 0.3, z], [x + 2.4, BLD.roof - 0.1, z + 1.6]], ink, lw * 0.5, 0.6);
  }
  // chimney
  const cx = 10.7, cz = -1.6;
  wrect(cx - 0.45, BLD.roof - 0.3, cx + 0.45, BLD.roof + 1.15, cz, mixC(PAL.wallSh, [150, 90, 70], 0.4), ink, LWz(cz, 0.014));
  wrect(cx - 0.55, BLD.roof + 1.15, cx + 0.55, BLD.roof + 1.32, cz, PAL.trim, ink, LWz(cz, 0.014));
}

// The facade. Rooms are drawn first and show through the openings (holes in the wall's fill).
function drawFacade(t, psy, dance) {
  const ink = PAL.ink, lw = LWz(0, 0.016), lwT = LWz(0, 0.011);
  // the wall, floors 1-3, with its windows cut out
  const wall = new Path2D(); pathQuad(quadP(0, BLD.f1, 12, BLD.top, 0), wall);
  for (const o of OPEN) if (o.y0 >= BLD.f1 - 0.1) pathQuad(quadP(o.x0, o.y0, o.x1, o.y1, 0), wall);
  ctx.fillStyle = rgbS(PAL.wall); ctx.fill(wall, 'evenodd');
  // the stone ground floor
  const plinth = new Path2D(); pathQuad(quadP(0, 0, 12, BLD.f1, 0), plinth);
  for (const o of OPEN) if (o.y0 < BLD.f1 - 0.1) pathQuad(quadP(o.x0, o.y0, o.x1, o.y1, 0), plinth);
  ctx.fillStyle = rgbS(PAL.stone); ctx.fill(plinth, 'evenodd');
  for (let k = 1; k < 6; k++) { const y = k * 0.7; wline([[0, y, 0], [0.7, y, 0]], mulC(PAL.stone, 0.75), lwT); wline([[3.9, y, 0], [5.25, y, 0]], mulC(PAL.stone, 0.75), lwT); wline([[6.75, y, 0], [8.1, y, 0]], mulC(PAL.stone, 0.75), lwT); wline([[11.3, y, 0], [12, y, 0]], mulC(PAL.stone, 0.75), lwT); }
  // weathering: a few patches of bare render, lighter, like the street in the photo
  for (let k = 0; k < 9; k++) {
    const x = 0.6 + 10.8 * hsh(k, 41), y = 4.6 + 9 * hsh(k, 43), w = 0.4 + 0.9 * hsh(k, 45), h = 0.2 + 0.4 * hsh(k, 47);
    if (OPEN.some(o => x + w > o.x0 - 0.2 && x < o.x1 + 0.2 && y + h > o.y0 - 0.2 && y < o.y1 + 0.2)) continue;
    poly([P(x, y, 0), P(x + w, y + 0.06, 0), P(x + w * 0.92, y + h, 0), P(x + 0.1, y + h * 0.9, 0)], rgbS(mixC(PAL.wall, PAL.trim, 0.45)), null, 0, 1);
  }
  // floor lines (the slabs)
  for (const y of [BLD.f1, BLD.f2, BLD.f3]) { wrect(0, y - 0.07, 12, y + 0.07, 0, mulC(PAL.wall, 0.9), null); wline([[0, y - 0.07, 0], [12, y - 0.07, 0]], ink, lwT, 0.7); }
  wline([[0, 0, 0], [0, BLD.top, 0]], ink, lw); wline([[12, 0, 0], [12, BLD.top, 0]], ink, lw);

  // the openings: reveals, frames, glass, shutters -- each clipped to its own hole in the wall, so the
  // far reveal and the set-back glass never spill onto the facade from an off-axis camera
  for (const o of OPEN) {
    const inWall = o.k !== 'shop' && o.k !== 'door' && o.k !== 'cafe';
    if (inWall) { const hole = new Path2D(); pathQuad(quadP(o.x0, o.y0, o.x1, o.y1, 0), hole); ctx.save(); ctx.clip(hole); }
    drawOpening(o, t, dance, psy);
    if (inWall) {                                                        // the frame line, whole again (the clip halved it)
      ctx.restore();
      const open = o.k === 'sep' || o.k === 'piano';                     // their sill / threshold carries the bottom edge
      wline(open ? [[o.x0, o.y0, 0], [o.x0, o.y1, 0], [o.x1, o.y1, 0], [o.x1, o.y0, 0]] : [[o.x0, o.y0, 0], [o.x0, o.y1, 0], [o.x1, o.y1, 0], [o.x1, o.y0, 0], [o.x0, o.y0, 0]], ink, lw);
    }
  }
  // the stars in the stucco
  frieze(7.73, 0.2, t, psy); frieze(13.83, 0.17, t, psy);
  // cornice and balustrade
  const cz = 0.42;
  fillQ([P(-0.1, BLD.top, 0), P(12.1, BLD.top, 0), P(12.1, BLD.top, cz), P(-0.1, BLD.top, cz)], mulC(PAL.wallSh, 0.8));
  wrect(-0.12, BLD.top, 12.12, BLD.corn, cz, PAL.trim, ink, lw);
  for (let k = 0; k < 40; k++) { const x = -0.05 + k * 0.31; wrect(x, BLD.top + 0.02, x + 0.13, BLD.top + 0.16, cz, mulC(PAL.trim, 0.82), null); }
  balustrade(t, psy);
  // balconies on the first floor
  for (const o of OPEN) if (o.bal) balcony(o, t);
  // the sill under his window, and a pot of something that was red in summer
  wrect(WSEP.x0 - 0.12, WSEP.y0 - 0.12, WSEP.x1 + 0.12, WSEP.y0, 0.16, PAL.trim, ink, lw);
  fillQ([P(WSEP.x0 - 0.12, WSEP.y0, 0), P(WSEP.x1 + 0.12, WSEP.y0, 0), P(WSEP.x1 + 0.12, WSEP.y0, 0.16), P(WSEP.x0 - 0.12, WSEP.y0, 0.16)], mixC(PAL.trim, [255, 255, 255], 0.15));
  potOnSill(t);
}

function drawOpening(o, t, dance, psy) {
  const ink = PAL.ink, lw = LWz(0, 0.016), z1 = -REVEAL;
  // reveals: the wall's thickness, lit by the room for the two open windows
  const lit = o.k === 'sep' || o.k === 'piano';
  const rc = lit ? mixC(PAL.wallSh, PAL.litDeep, 0.45) : mulC(PAL.wallSh, 0.85);
  const reveals = [
    [P(o.x0, o.y0, 0), P(o.x0, o.y1, 0), P(o.x0, o.y1, z1), P(o.x0, o.y0, z1)],
    [P(o.x1, o.y0, 0), P(o.x1, o.y1, 0), P(o.x1, o.y1, z1), P(o.x1, o.y0, z1)],
    [P(o.x0, o.y1, 0), P(o.x1, o.y1, 0), P(o.x1, o.y1, z1), P(o.x0, o.y1, z1)],
  ];
  if (o.k === 'sep' || o.k === 'piano') {
    for (const q of reveals) fillQ(q, rc);
    // the roller shutter's box under the lintel, rolled all the way up
    wrect(o.x0, o.y1 - 0.16, o.x1, o.y1, -0.06, mixC(PAL.shutter, PAL.wallSh, 0.3), ink, LWz(0, 0.012));
    for (let k = 1; k < 3; k++) wline([[o.x0, o.y1 - 0.16 + 0.05 * k, -0.06], [o.x1, o.y1 - 0.16 + 0.05 * k, -0.06]], ink, LWz(0, 0.008), 0.5);
    wline([[o.x0, o.y0, 0], [o.x0, o.y1, 0], [o.x1, o.y1, 0], [o.x1, o.y0, 0]], ink, lw);
    return;
  }
  if (o.k === 'shop' || o.k === 'door' || o.k === 'cafe') return groundOpening(o, t, dance, psy);
  // a neighbour's window: set back, glass or a lamp behind a curtain, a shutter part-way down
  for (const q of reveals) fillQ(q, rc);
  const s = SIDE[o.id], zg = -0.3;
  let on = s.lit.some(([a, b]) => t >= a && t < b) ? 1 : 0;
  if (on && dance > 0.01 && psy > 0.02) on = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(keysCount(t) * 1.7 + o.id * 2.1));   // the light organ
  const glassC = mixC(PAL.glass, s.tint || PAL.lit, on * (s.tv ? 0.55 + 0.25 * vnoise(t * 7, o.id) : 0.85));
  wrect(o.x0, o.y0, o.x1, o.y1, zg, glassC, ink, LWz(zg, 0.012));
  if (s.curtain) { const cc = mixC(glassC, [255, 240, 220], 0.25 * on); wrect(o.x0 + 0.05, o.y0 + 0.05, o.x0 + 0.42, o.y1 - 0.05, zg + 0.01, cc, null); wrect(o.x1 - 0.42, o.y0 + 0.05, o.x1 - 0.05, o.y1 - 0.05, zg + 0.01, cc, null); }
  if (!on) { // the sky in the glass
    poly([P(o.x0 + 0.1, o.y1 - 0.2, zg), P(o.x0 + 0.45, o.y1 - 0.05, zg), P(o.x0 + 0.1, o.y0 + 0.6, zg)], rgbS(mixC(PAL.glass, PAL.skyMid, 0.35)), null, 0, 1);
  }
  const mx = (o.x0 + o.x1) / 2;
  wline([[mx, o.y0, zg], [mx, o.y1, zg]], ink, LWz(zg, 0.014));
  wline([[o.x0, o.y0 + (o.y1 - o.y0) * 0.72, zg], [o.x1, o.y0 + (o.y1 - o.y0) * 0.72, zg]], ink, LWz(zg, 0.012));
  if (s.shut > 0.02) {                                                 // the persiana: slats from the top
    const yb = o.y1 - (o.y1 - o.y0) * s.shut;
    wrect(o.x0, yb, o.x1, o.y1, -0.06, mixC(PAL.shutter, PAL.wall, 0.15), ink, LWz(0, 0.012));
    for (let y = yb + 0.09; y < o.y1 - 0.02; y += 0.09) wline([[o.x0, y, -0.06], [o.x1, y, -0.06]], mulC(PAL.shutter, 0.6), LWz(0, 0.006), 0.8);
  }
  wline([[o.x0, o.y0, 0], [o.x0, o.y1, 0], [o.x1, o.y1, 0], [o.x1, o.y0, 0], [o.x0, o.y0, 0]], ink, lw);
}

function groundOpening(o, t, dance, psy) {
  const ink = PAL.ink, lw = LWz(0, 0.016), zg = -0.25;
  if (o.k === 'door') {
    wrect(o.x0, o.y0, o.x1, o.y1, zg, [92, 58, 40], ink, LWz(zg, 0.016));
    const mx = (o.x0 + o.x1) / 2;
    wline([[mx, 0, zg], [mx, 2.95, zg]], ink, LWz(zg, 0.014));
    for (const [a, b] of [[o.x0 + 0.12, mx - 0.1], [mx + 0.1, o.x1 - 0.12]]) for (const [c, d] of [[0.25, 1.35], [1.55, 2.8]]) wrect(a, c, b, d, zg, [104, 68, 48], ink, LWz(zg, 0.01));
    wrect(o.x0, 2.95, o.x1, o.y1, zg, mixC(PAL.glass, PAL.lit, 0.35), ink, LWz(zg, 0.012));
    for (let k = 0; k < 7; k++) { const a = Math.PI * k / 6; wline([[mx, 2.97, zg], [mx + Math.cos(a) * 0.7, 2.97 + Math.sin(a) * 0.36, zg]], ink, LWz(zg, 0.006), 0.8); }
    circ(...P(mx - 0.08, 1.45, zg), Math.max(1, 0.035 * SC(zg)), '#c9a24a', null, 0, 8, 1);
    circ(...P(mx + 0.08, 1.45, zg), Math.max(1, 0.035 * SC(zg)), '#c9a24a', null, 0, 8, 1);
    return;
  }
  if (o.k === 'shop') {                                    // a rolled-down metal shutter with a tag on it
    wrect(o.x0, o.y0, o.x1, o.y1, -0.05, mixC([128, 130, 134], PAL.stone, 0.3), ink, lw);
    for (let y = 0.12; y < o.y1; y += 0.11) wline([[o.x0, y, -0.05], [o.x1, y, -0.05]], [96, 98, 104], LWz(0, 0.006), 0.7);
    const h = 0.95, x = o.x0 + 0.55, y = 0.85;
    billboard(x, y, -0.04, () => {
      ctx.save(); ctx.scale(1, -1);
      word('P5', 0, -h, h, '#d4508c', px(LWz(0, 0.05, 2, 6)), 1);
      ctx.restore();
    });
    return;
  }
  // the café: still open, warm, a striped awning
  const on = 1;
  wrect(o.x0, o.y0, o.x1, o.y1, zg, mixC(PAL.glass, [255, 196, 120], 0.75 * on), ink, LWz(zg, 0.014));
  wrect(o.x0 + 0.2, 0, o.x1 - 0.2, 1.05, zg - 0.6, [86, 56, 44], null);                     // the counter
  for (let k = 0; k < 4; k++) { const cx = o.x0 + 0.7 + k * 0.62; circ(...P(cx, 1.22, zg - 0.7), 0.09 * SC(zg - 0.7), '#efe6d2', rgbS(ink), LWz(zg, 0.008), 10, 1); }
  wline([[o.x0 + 1.6, 0, zg], [o.x0 + 1.6, o.y1, zg]], ink, LWz(zg, 0.016));
  // awning
  const az = 1.05, ay0 = 3.25, ay1 = 3.95;
  for (let k = 0; k < 8; k++) {
    const xa = o.x0 - 0.2 + k * (o.x1 - o.x0 + 0.4) / 8, xb = xa + (o.x1 - o.x0 + 0.4) / 8;
    poly([P(xa, ay1, 0), P(xb, ay1, 0), P(xb, ay0, az), P(xa, ay0, az)], k % 2 ? '#efe1c8' : '#c4562e', rgbS(ink), LWz(az, 0.008), 1);
  }
  // the sign: hand-lettered
  billboard(o.x0 + 0.5, 3.98, 0.0, () => { ctx.save(); ctx.scale(1, -1); word('CAFE', 0, -0.3 - 0.02, 0.3, '#f6e7c6', px(LWz(0, 0.03, 1.4, 4)), 1); ctx.restore(); });
}

// eight-point stars in the stucco: two squares, one turned 45 degrees -- they turn in the bloom
function frieze(yc, r, t, psy) {
  const ink = PAL.ink, lw = LWz(0, 0.01, 0.6, 2.4), c = mixC(PAL.trim, PAL.wall, 0.25), sh = mulC(PAL.wall, 0.72);
  wrect(0, yc - r - 0.07, 12, yc + r + 0.07, 0, mixC(PAL.wall, PAL.trim, 0.18), null);
  wline([[0, yc - r - 0.07, 0], [12, yc - r - 0.07, 0]], sh, lw); wline([[0, yc + r + 0.07, 0], [12, yc + r + 0.07, 0]], sh, lw);
  for (let k = 0; k < 22; k++) {
    const x = 0.35 + k * 0.55;
    if (!onScreen(x - r, yc - r, x + r, yc + r, 0, 10)) continue;
    const a0 = psy * (t * 0.7 + k * 0.35) + psy * 0.6 * keysPulse(t - 0.02 * k);
    const col = psy > 0.02 ? mixC(c, hsl2rgb((k * 0.07 + t * 0.05) % 1, 0.7, 0.62), psy) : c;
    for (const off of [0, Math.PI / 4]) {
      const pts = []; for (let i = 0; i < 4; i++) { const a = a0 + off + i * Math.PI / 2 + Math.PI / 4; pts.push(P(x + Math.cos(a) * r, yc + Math.sin(a) * r, 0)); }
      const shd = pts.map(p => [p[0] + 0.012 * SC(0), p[1] + 0.012 * SC(0)]);
      poly(shd, null, rgbS(sh), lw, 1); poly(pts, null, rgbS(col), lw, 1);
    }
    circ(...P(x, yc, 0), Math.max(0.8, 0.035 * SC(0)), rgbS(col), null, 0, 8, 1);
  }
}

// the balustrade with keyhole openings (the sky shows through them), posts every three metres
function balustrade(t, psy) {
  const ink = PAL.ink, z = 0.32, y0 = BLD.corn, y1 = BLD.roof, lw = LWz(z, 0.014);
  const band = new Path2D(); pathQuad(quadP(-0.1, y0, 12.1, y1, z), band);
  const holes = [];
  for (let k = 0; k < 22; k++) {
    const x = 0.32 + k * 0.54; if (k % 6 === 5) continue;
    const pts = [];
    const r = 0.11, cx = x, cy = y0 + 0.66;
    pts.push([cx - 0.05, y0 + 0.16]); pts.push([cx + 0.05, y0 + 0.16]); pts.push([cx + 0.06, cy - 0.08]);
    for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + 0.55 + i / 10 * (2 * Math.PI - 1.1); pts.push([cx + Math.cos(a) * r * -1, cy + Math.sin(a) * -r]); }
    pts.push([cx - 0.06, cy - 0.08]);
    holes.push(pts);
    const hp = pts.map(p => P(p[0], p[1], z)); band.moveTo(hp[0][0], hp[0][1]); for (let i = 1; i < hp.length; i++) band.lineTo(hp[i][0], hp[i][1]); band.closePath();
  }
  ctx.fillStyle = rgbS(mixC(PAL.trim, PAL.wall, 0.35)); ctx.fill(band, 'evenodd');
  for (const h of holes) poly(h.map(p => P(p[0], p[1], z)), null, rgbS(mulC(PAL.wallSh, 0.8)), lw * 0.7, 1);
  wrect(-0.15, y1, 12.15, y1 + 0.12, z, PAL.trim, ink, lw);
  wline([[-0.1, y0, z], [12.1, y0, z]], ink, lw);
  for (let k = 0; k < 5; k++) { const x = -0.1 + k * 3.05; wrect(x - 0.1, y0, x + 0.22, y1 + 0.18, z + 0.02, PAL.trim, ink, lw); }
}

// a balcony: slab, its edge, a wrought-iron railing with a band of curls
function balcony(o, t) {
  const ink = PAL.ink, d = o.k === 'piano' ? 0.62 : 0.45, x0 = o.x0 - 0.18, x1 = o.x1 + 0.18, y = BLD.f1, lw = LWz(d, 0.012, 0.7, 3);
  fillQ([P(x0, y, 0), P(x1, y, 0), P(x1, y, d), P(x0, y, d)], mixC(PAL.trim, PAL.wallSh, 0.4));
  wrect(x0, y - 0.13, x1, y, d, PAL.trim, ink, LWz(d, 0.014));
  fillQ([P(x0, y - 0.13, d), P(x1, y - 0.13, d), P(x1, y - 0.13, 0), P(x0, y - 0.13, 0)], mulC(PAL.wallSh, 0.7));
  const top = y + 0.98, rz = d - 0.04, iron = [40, 34, 36];
  wline([[x0, top, 0], [x0, top, rz], [x1, top, rz], [x1, top, 0]], iron, lw * 1.4);
  wline([[x0, y + 0.06, rz], [x1, y + 0.06, rz]], iron, lw);
  wline([[x0, top - 0.2, rz], [x1, top - 0.2, rz]], iron, lw * 0.8);
  for (let x = x0; x <= x1 + 1e-6; x += 0.115) wline([[x, y + 0.06, rz], [x, top, rz]], iron, lw * 0.75);
  for (let x = x0 + 0.115; x < x1 - 0.05; x += 0.23) {                    // the curls under the rail
    const pts = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU * 0.85; pts.push([x + 0.055 * Math.cos(a) * (1 - i / 14), top - 0.1 + 0.055 * Math.sin(a) * (1 - i / 14), rz]); }
    wline(pts, iron, lw * 0.6);
  }
  for (const xs of [x0, x1]) for (let zz = 0.12; zz < rz; zz += 0.14) wline([[xs, y + 0.06, zz], [xs, top, zz]], iron, lw * 0.6);
}

function potOnSill(t) {
  const x = WSEP.x0 + 0.28, z = 0.08, y = WSEP.y0;
  const fade = clamp((CAM.ez - z - 1.1) / 0.5);                 // close to the lens it fades, never blinks out
  if (fade <= 0) return;
  if (fade < 1) ctx.globalAlpha = fade;
  billboard(x, y, z, () => {
    const lw = px(LWz(z, 0.012, 0.7, 3));
    poly([[-0.13, 0], [0.13, 0], [0.16, 0.2], [-0.16, 0.2]], '#b0563a', rgbS(PAL.ink), lw, 1);
    for (let k = 0; k < 7; k++) {
      const a = -0.9 + k * 0.3 + 0.05 * Math.sin(t * 0.8 + k), L = 0.25 + 0.12 * hsh(k, 5);
      stroke([[0, 0.18], [Math.sin(a) * L * 0.5, 0.18 + L * 0.6], [Math.sin(a) * L, 0.18 + L * Math.cos(a)]], '#6a6a3a', lw * 0.8, 1);
      circ(Math.sin(a) * L, 0.18 + L * Math.cos(a), 0.035, k % 3 ? '#9c3a2a' : '#c7864a', null, 0, 8, 1);
    }
  });
  ctx.globalAlpha = 1;
}

// light from the two lit rooms onto the wall, the sill and the balcony, as the street darkens
function windowGlows(t, vox) {
  const k = clamp(0.25 + 1.1 * PAL.night), lk = lockAt(t);
  for (const o of [WSEP, WPIANO]) {
    const c = P((o.x0 + o.x1) / 2, o.y0 + 0.5, 0.2), r = (1.9 + 1.2 * lk) * SC(0.2);
    glow(c[0], c[1], r, `rgba(255,190,110,${(0.22 * k + 0.22 * lk).toFixed(3)})`);
  }
}
