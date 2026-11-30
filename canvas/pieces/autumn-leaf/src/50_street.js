// ---- the street ------------------------------------------------------------------------------
// The pavement in front of the building (z 0..4.3, panot tiles), the kerb, the road (z 4.45..14.4)
// with its zebra crossing, the far pavement under the camera. Two plane trees with their mottled
// bark, a street lamp, the crossing's lights.
const ST = { walk: 4.3, road0: 4.45, road1: 14.4, roadY: -0.14, far: 14.55 };
const CROSS = { x0: 2.3, x1: 5.9, z0: 4.75, z1: 14.1 };
const TREES = [
  { x: 0.25, z: 2.55, h: 3.6, crown: [[-1.2, 8.6, -0.6, 2.4], [0.9, 9.8, 0.4, 2.6], [-0.4, 11.6, 0.1, 2.1], [1.7, 7.3, 0.9, 1.6], [-2.2, 10.4, -0.2, 1.8]], seed: 1 },
  { x: 11.8, z: 2.55, h: 3.7, crown: [[1.1, 8.8, -0.5, 2.4], [-0.9, 9.9, 0.4, 2.5], [0.3, 11.7, 0.0, 2.2], [-1.7, 7.5, 0.8, 1.6], [2.1, 10.6, -0.3, 1.8]], seed: 2 },
];
const LAMP = { x: 7.6, z: 4.25, top: 6.3, hx: 7.6, hz: 5.35, hy: 6.05 };       // between the door and the café, clear of its sign

function drawGround(t, dance, psy) {
  const ink = PAL.ink;
  // far pavement, road, kerbs, near pavement (unboiled flats)
  wfill([[-30, 0, ST.far], [40, 0, ST.far], [40, 0, 40], [-30, 0, 40]], PAL.walk);
  wfill([[-30, ST.roadY, ST.road0], [40, ST.roadY, ST.road0], [40, ST.roadY, ST.road1], [-30, ST.roadY, ST.road1]], PAL.road);
  wfill([[-30, ST.roadY, ST.road1], [40, ST.roadY, ST.road1], [40, 0, ST.far], [-30, 0, ST.far]], PAL.curb);
  wfill([[-30, 0, 0], [40, 0, 0], [40, 0, ST.walk], [-30, 0, ST.walk]], PAL.walk);
  wfill([[-30, 0, ST.walk], [40, 0, ST.walk], [40, ST.roadY, ST.road0], [-30, ST.roadY, ST.road0]], PAL.curb);
  wline([[-30, 0, ST.walk], [40, 0, ST.walk]], ink, LWz(ST.walk, 0.012), 0.8);
  wline([[-30, ST.roadY, ST.road0], [40, ST.roadY, ST.road0]], ink, LWz(ST.road0, 0.01), 0.6);
  // panot: the square tiles of the pavement, and their four-leaf flowers near the camera
  const tc = mulC(PAL.walk, 0.86);
  for (let z = 0.4; z < ST.walk; z += 0.4) wline([[-16, 0, z], [28, 0, z]], tc, LWz(z, 0.004, 0.4, 1.2), 0.7);
  for (let x = -16; x < 28; x += 0.4) { if (!onScreen(x, 0, x, 0, ST.walk, 10) && !onScreen(x, 0, x, 0, 0, 10)) continue; wline([[x, 0, 0], [x, 0, ST.walk]], tc, LWz(2, 0.004, 0.4, 1.2), 0.7); }
  if (SC(ST.walk) > 160) for (let x = -4; x < 16; x += 0.4) for (let z = 0.2; z < ST.walk; z += 0.4) {
    if (!onScreen(x, 0, x + 0.4, 0, z, 0)) continue;
    for (const [dx, dz] of [[0.07, 0], [-0.07, 0], [0, 0.07], [0, -0.07]]) { const p = P(x + 0.2 + dx, 0, z + dz); circ(p[0], p[1], 0.035 * SC(z), rgbS(tc), null, 0, 8, 1); }
  }
  // the zebra crossing: bars across the walking direction; in the dance they light up in turn
  for (let k = 0; ; k++) {
    const z0 = CROSS.z0 + k * 1.0, z1 = z0 + 0.5; if (z1 > CROSS.z1) break;
    let c = mixC([232, 228, 214], PAL.road, 0.12 + 0.4 * PAL.night);
    if (dance > 0.01) { const on = keysPulse(LAST_T - 0.06 * k, 0.3); c = mixC(c, [255, 236, 190], 0.5 * on * dance * (0.4 + psy)); }
    wfill([[CROSS.x0, ST.roadY, z0], [CROSS.x1, ST.roadY, z0], [CROSS.x1, ST.roadY, z1], [CROSS.x0, ST.roadY, z1]], c);
  }
  // lane paint: a dashed centre line
  for (let x = -30; x < 40; x += 3) { if (x + 1.5 > CROSS.x0 - 1 && x < CROSS.x1 + 1) continue; wfill([[x, ST.roadY, 9.35], [x + 1.5, ST.roadY, 9.35], [x + 1.5, ST.roadY, 9.5], [x, ST.roadY, 9.5]], mixC([226, 220, 200], PAL.road, 0.35)); }
  // tree pits
  for (const T of TREES) {
    const q = [[T.x - 0.6, 0, T.z - 0.6], [T.x + 0.6, 0, T.z - 0.6], [T.x + 0.6, 0, T.z + 0.6], [T.x - 0.6, 0, T.z + 0.6]];
    wfill(q, mulC(PAL.walk, 0.55)); wline([...q, q[0]], ink, LWz(T.z, 0.008, 0.5, 2), 0.7);
  }
  // the lamp's pool of light on the road at night (it breathes with the music in the dance)
  const lk = PAL.lamp * (1 + 0.25 * dance * keysPulse(LAST_T, 0.3));
  if (lk > 0.02 && CAM.ez - (LAMP.hz + 0.4) > 1.5) { const c = P(LAMP.hx, ST.roadY, LAMP.hz + 0.4), r = 3.4 * SC(LAMP.hz + 0.4); ctx.save(); ctx.translate(c[0], c[1]); ctx.scale(1, 0.32); glow(0, 0, r, `rgba(255,206,130,${(0.32 * lk).toFixed(3)})`); ctx.restore(); }
}
let LAST_T = 0;

// a plane tree: bark in patches of cream and olive, branches up into the crown, the crown in clumps
function treeTrunk(T, t, sw) {
  const ink = PAL.ink, z = T.z, lw = LWz(z, 0.016, 0.8, 3.6);
  const bark = [[198, 190, 160], [140, 136, 104], [110, 104, 86], [176, 162, 128]].map(c => mulC(c, 0.55 + 0.45 * PAL.amb));
  const pts = [[T.x - 0.2, 0, z], [T.x - 0.16, T.h, z], [T.x + 0.16, T.h, z], [T.x + 0.21, 0, z]];
  poly(pts.map(p => P(...p)), rgbS(bark[1]), rgbS(ink), lw, 1);
  for (let k = 0; k < 14; k++) {
    const y = 0.25 + (T.h - 0.4) * hsh(T.seed * 17 + k, 3), x = T.x - 0.13 + 0.26 * hsh(T.seed * 19 + k, 5), w = 0.06 + 0.07 * hsh(k, 7), h = 0.12 + 0.2 * hsh(k, 9);
    poly([P(x, y, z + 0.01), P(x + w, y + 0.03, z + 0.01), P(x + w * 0.8, y + h, z + 0.01), P(x - 0.02, y + h * 0.8, z + 0.01)], rgbS(bark[k % 4]), null, 0, 1);
  }
  // branches: forked, swaying with the crown
  for (let b = 0; b < 5; b++) {
    const c = T.crown[b], tip = [T.x + c[0] * 0.7 + sw * (c[1] - T.h) * 0.06, c[1] - 0.6, z + c[2] * 0.6];
    const mid = [T.x + c[0] * 0.25, T.h + (c[1] - T.h) * 0.4, z + c[2] * 0.2];
    wline([[T.x + (b - 2) * 0.03, T.h - 0.1, z], mid, tip], bark[1], LWz(z, 0.07 * (1 - b * 0.1), 1, 14));
    wline([mid, [tip[0] + 0.6 * (hsh(b, T.seed) - 0.5), tip[1] + 0.8, tip[2]]], bark[2], LWz(z, 0.035, 0.8, 7));
  }
}
// The crown's clumps of leaves. How full it is follows the evening (it sheds), and how it moves
// follows the rule: an even swing in time with the keys in the dance, a loose breeze when watched.
// The crown: each clump a dark mass with leaves layered over it, lighter towards the top and the
// front. It thins as the evening goes (shed). It moves by the rule: in the dance the whole crown swings
// in time and the leaves shiver together on the keys; watched, a loose breeze.
// The crown: each clump a warm mass covered in big stylised leaves, darker at the back and below,
// lighter at the top and front. It thins as the evening goes (shed). It moves by the rule: in the dance
// the whole crown swings in time and its leaves shiver together on the keys; watched, a loose breeze.
function treeCrown(T, t, sw, shed, layer) {
  const amb = 0.62 + 0.38 * PAL.amb;
  const pal = [[234, 170, 60], [214, 126, 44], [246, 204, 96], [190, 140, 60], [176, 92, 44], [224, 104, 50]].map(c => mulC(c, amb));
  const base = mulC([170, 104, 46], amb * 0.92), deep = mulC([120, 70, 36], amb * 0.9);
  const shiver = WORLD.dance * keysPulse(LAST_T, 0.25);
  T.crown.forEach((c, i) => {
    if ((c[2] > 0.2) !== (layer === 'front')) return;
    const cx = T.x + c[0] + sw * (c[1] - T.h) * 0.06, cy = c[1], cz = T.z + c[2], R = c[3] * (1 - 0.14 * shed);
    // culled by the clump's whole reach (its leaves stand out past R and come forward of cz), and faded
    // out near the lens, so a clump never blinks at the frame's edge
    const reach = R * 1.02 + 0.6;                                     // tested at its nearest and its farthest depth
    if (!onScreen(cx - reach, cy - reach, cx + reach, cy + reach, cz + 0.5, 80) && !onScreen(cx - reach, cy - reach, cx + reach, cy + reach, cz - 0.4, 80)) return;
    const near = clamp((CAM.ez - (cz + 0.5) - 1.4) / 2.0);           // gone before the lens is inside it
    if (near <= 0) return;
    if (near < 1) ctx.globalAlpha = near;
    for (let k = 0; k < 5; k++) {                                         // the warm mass under the leaves
      const a = k / 5 * TAU + i * 1.3, p = P(cx + Math.cos(a) * R * 0.38, cy + Math.sin(a) * R * 0.26, cz - 0.3), r = R * (0.5 + 0.08 * hsh(k, i)) * SC(cz - 0.3);
      ctx.fillStyle = rgbS(k % 2 ? base : deep); ctx.beginPath(); ctx.ellipse(p[0], p[1], r, r * 0.8, 0, 0, TAU); ctx.fill();
    }
    const n = 96;
    for (let k = 0; k < n; k++) {
      if (hsh(T.seed * 101 + i * 31 + k, 61) < shed * 0.5) continue;
      const a = hsh(T.seed * 7 + i * 13, k) * TAU, rr = R * Math.pow(hsh(T.seed + i, k * 3), 0.6) * 1.02;
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.8, z = cz - 0.4 + 0.9 * (k / n);
      const up = clamp((y - (cy - R)) / (2 * R)), col = mixC(pal[(i * 3 + k) % pal.length], deep, 0.38 * (1 - up) * (1 - k / n));
      const flut = 0.25 * Math.sin(LAST_T * (1.3 + hsh(k, i)) + k) * (1 - WORLD.dance) + 0.5 * shiver * Math.sin(k);
      drawLeaf([x, y, z], 0.3 + 0.18 * hsh(k, i * 7), hsh(k, i) * TAU + flut, 0.8 + 0.2 * Math.cos(k + flut), col, false);
    }
    ctx.globalAlpha = 1;
  });
}
function drawLamp(t, dance) {
  const ink = PAL.ink, L = LAMP, iron = [40, 42, 44];
  // a camera flying low past it (the finale) never sees the lamp from inside its own glow
  const near = clamp((CAM.ez - L.hz - 0.8) / 1.0);
  if (near <= 0 || CAM.ez - L.z < 0.6) return;
  ctx.globalAlpha = near;
  wline([[L.x, 0, L.z], [L.x, L.top, L.z], [L.x + 0.05, L.top + 0.25, L.z + 0.3], [L.hx, L.hy + 0.5, L.hz]], iron, LWz(L.z, 0.06, 1.2, 9));
  wline([[L.x - 0.12, 0, L.z], [L.x + 0.12, 0, L.z]], iron, LWz(L.z, 0.08, 1.2, 9));
  const on = PAL.lamp * (1 + 0.3 * dance * keysPulse(t, 0.3));
  billboard(L.hx, L.hy, L.hz, () => {
    const lw = px(LWz(L.hz, 0.012, 0.7, 3));
    poly([[-0.2, 0.42], [0.2, 0.42], [0.14, 0.0], [-0.14, 0.0]], rgbS(mixC([60, 60, 62], [255, 226, 160], clamp(on))), rgbS(ink), lw, 1);
    poly([[-0.26, 0.42], [0.26, 0.42], [0, 0.62]], '#2c2e30', rgbS(ink), lw, 1);
  });
  if (on > 0.02) { const p = P(L.hx, L.hy + 0.2, L.hz); glow(p[0], p[1], 1.6 * SC(L.hz), `rgba(255,214,150,${(0.5 * clamp(on) * near).toFixed(3)})`); }
  ctx.globalAlpha = 1;
}
// the crossing lights: a little man, red or green; in the dance he blinks on the keys
function drawCrossLights(t, dance, watched) {
  for (const [x, z] of [[CROSS.x0 - 0.35, ST.walk - 0.15]]) {
    wline([[x, 0, z], [x, 2.9, z]], [52, 54, 58], LWz(z, 0.05, 1, 7));
    const cyc = (t % 24) / 24, green = cyc < 0.45;
    const blink = dance > 0.5 && keysPulse(t, 0.12) > 0.4;
    billboard(x, 2.9, z, () => {
      const lw = px(LWz(z, 0.01, 0.6, 2.4));
      poly(rectPts(-0.13, 0, 0.26, 0.55), '#26282c', rgbS(PAL.ink), lw, 1);
      const r = blink ? !green : green;
      circ(0, 0.4, 0.07, r ? '#3a1414' : '#ff3a2a', null, 0, 10, 1);
      circ(0, 0.15, 0.07, r ? '#3cff7a' : '#143a1c', null, 0, 10, 1);
    });
  }
}
