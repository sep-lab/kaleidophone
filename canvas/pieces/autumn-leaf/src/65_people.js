// ---- the people in the street ----------------------------------------------------------------
// A few people out on an autumn evening: crossing at the zebra, walking along the pavement, one
// with a dog. In the dance they're a troupe on the crossing -- in a line, a ring, a conga -- in step
// with the song's grid and hopping on the keys. Watched, each one just walks on from wherever the
// dance left them, the way they were going.
const FOLK = [
  { coat: [184, 84, 54], legs: [44, 44, 56], hair: [70, 46, 32], skin: [222, 176, 140], h: 1.76, hat: 'beret', scarf: [236, 196, 92], head: [0, 0, -1], v: 1.3 },
  { coat: [62, 84, 110], legs: [36, 36, 44], hair: [30, 26, 24], skin: [176, 122, 92], h: 1.82, hat: null, scarf: [196, 60, 50], head: [0, 0, 1], v: 1.4 },
  { coat: [210, 168, 92], legs: [60, 52, 48], hair: [150, 104, 60], skin: [236, 192, 160], h: 1.66, hat: null, scarf: null, head: [-1, 0, 0], v: 1.2, long: true },
  { coat: [96, 112, 74], legs: [40, 40, 40], hair: [210, 206, 196], skin: [226, 186, 156], h: 1.7, hat: 'cap', scarf: [120, 40, 60], head: [1, 0, 0], v: 1.0, dog: true },
  { coat: [150, 58, 64], legs: [30, 30, 36], hair: [40, 30, 26], skin: [200, 150, 112], h: 1.62, hat: null, scarf: [236, 228, 210], head: [0, 0, -1], v: 1.25, long: true },
  { coat: [72, 66, 80], legs: [52, 52, 64], hair: [96, 66, 40], skin: [214, 166, 126], h: 1.86, hat: 'beanie', scarf: [222, 120, 50], head: [1, 0, 0], v: 1.35 },
];
// the troupe's figures (by section), and where each dancer stands in them
function figureName(t) {
  if (t >= 271.0) t = 270.9;                                         // the outro keeps the last figure (the last look catches it)
  if (t > 189.8 && t < 198) return 'freeze';                         // the hush: poses held
  if (t > 239.3 && t < 256.2) return 'conga';                        // the peak: a conga all over the road
  return ['step', 'ring', 'sway'][sectionIdx(t) % 3];
}
function danceFigure(name, i, t) {
  const n = FOLK.length, b = G.beatOf(t);
  const lineX = CROSS.x0 + 0.45 + i * (CROSS.x1 - CROSS.x0 - 0.9) / (n - 1);
  if (name === 'freeze') return { p: [lineX, ST.roadY, 8.6 + 0.6 * (i % 2)], move: 'freeze', face: 0 };
  if (name === 'conga') {
    const u = (t * 0.07 - i * 0.045) % 1, a = u * TAU;
    return { p: [2.7 + 3.6 * Math.sin(a), ST.roadY, 9.2 + 3.4 * Math.sin(2 * a)], move: 'conga', face: Math.cos(a) > 0 ? 1 : -1 };
  }
  if (name === 'step') return { p: [lineX, ST.roadY, 8.0], move: 'step', face: 0 };
  if (name === 'ring') { const a = i / n * TAU + t * 0.5; return { p: [2.6 + 1.5 * Math.cos(a), ST.roadY, 9.2 + 1.5 * Math.sin(a)], move: 'ring', face: 0 }; }
  return { p: [lineX + 0.25 * Math.sin(b * Math.PI / 2 + i), ST.roadY, 7.4 + (i % 2) * 1.2], move: 'sway', face: 0 };
}
// when the figure changes they run to their new places (as the leaves do), never jump
const FIG_X = 1.5;
let FIGB = null;
function figureBounds() {
  const src = evAL().sections;
  if (FIGB && FIGB.src === src) return FIGB.b;
  const b = [...src.map(e => e[0]), 189.8, 198.0, 239.3, 256.2].sort((p, q) => p - q);
  FIGB = { src, b }; return b;
}
function folkForm(i, t) {
  const q = danceFigure(figureName(t), i, t);
  let tb = -1e9; for (const x of figureBounds()) { if (x <= t) tb = x; else break; }
  const u = (t - tb) / FIG_X;
  if (u >= 1) return q;
  const pn = figureName(tb - 1e-4);
  if (pn === figureName(t)) return q;
  const p = danceFigure(pn, i, t), e = easeInOut(u);
  const mv = { p: [lerp(p.p[0], q.p[0], e), lerp(p.p[1], q.p[1], e), lerp(p.p[2], q.p[2], e)], move: 'run', face: q.face, dist: t * 3.2 };
  return mv;
}
// Watched, they walk off the way each was going -- each in a lane of their own, so nobody walks
// through anybody: along the road they first step to their own distance from the kerb.
const LANE_Z = { 2: 7.6, 3: 8.7, 5: 9.8 };
function folkWalk(i, p0, tau) {
  const f = FOLK[i], d = f.head, dist = f.v * tau;
  let x = p0[0] + d[0] * dist, z = p0[2] + d[2] * dist, face = d[2] !== 0 ? (d[2] > 0 ? 0 : 2) : (d[0] > 0 ? 1 : -1);
  if (d[0] !== 0) { const dz = LANE_Z[i] - p0[2]; z = p0[2] + dz * easeInOut(Math.min(1, tau / Math.max(0.8, Math.abs(dz) / 0.9))); }   // veering into their own lane
  // the pavement turns them: towards the building they turn along it at z 1.6; away, at z 16.6
  const stop = d[2] < 0 ? 1.6 : 16.6;
  if (d[2] !== 0 && (z - stop) * d[2] > 0) { const extra = (z - stop) * d[2], sx = i % 2 ? 1 : -1; z = stop; x = x + sx * extra; face = sx; }
  return { p: [x, groundAt(z), z], move: 'walk', face, dist };
}
function folkAt(i, t) {
  const s = worldSeg(t);
  if (s.normal) return folkWalk(i, folkForm(i, s.t0).p, t - s.t0);
  const d = folkForm(i, t);
  if (s.prev && t - s.t0 < RUSH) {
    const w = folkWalk(i, folkForm(i, s.prev[0]).p, s.t0 - s.prev[0]), u = ease((t - s.t0) / RUSH);
    const z = lerp(w.p[2], d.p[2], u);
    return { p: [lerp(w.p[0], d.p[0], u), groundAt(z), z], move: 'run', face: d.face, dist: (t - s.t0) * 4 };
  }
  return d;
}
function people(t, tq, items) {
  for (let i = 0; i < FOLK.length; i++) {
    const st = folkAt(i, tq);
    if (!onScreen(st.p[0] - 0.6, st.p[1], st.p[0] + 0.6, st.p[1] + 2, st.p[2], 40) || CAM.ez - st.p[2] < 1.2) continue;
    items.push([st.p[2], () => person(FOLK[i], st, tq, i)]);
    if (FOLK[i].dog) {                                   // the dog: trotting just behind him on a walk, at his side in the dance
      const dir = st.face === -1 ? -1 : 1, walk = st.move === 'walk';
      const dp = [st.p[0] + (walk ? -0.4 * dir : 0.35), st.p[1], st.p[2] + (walk ? 0.3 : 0.55)];
      items.push([dp[2], () => dog(dp, st, tq)]);
    }
  }
}
// one person, drawn in metres at their depth: front (0), back (2) or side (1 / -1)
function person(f, st, tq, i) {
  const [x, y, z] = st.p;
  billboard(x, y, z, () => {
    const lw = px(LWz(z, 0.014, 0.7, 3.2)), ink = rgbS(PAL.ink), amb = 0.55 + 0.45 * PAL.amb;
    const coat = rgbS(mulC(f.coat, amb)), legs = rgbS(mulC(f.legs, amb)), skin = rgbS(mulC(f.skin, amb)), hair = rgbS(mulC(f.hair, amb));
    const H = f.h, hipY = H * 0.5, shY = H * 0.81, headY = H * 0.915, hr = H * 0.068;
    const b = G.beatOf(tq), kp = keysPulse(tq, 0.22) * WORLD.dance;
    let sway = 0, hop = 0, armA = [0.25, 0.25], legPh = 0, side = st.face === 1 || st.face === -1, dir = st.face === -1 ? -1 : 1;
    if (st.move === 'walk' || st.move === 'run') legPh = (st.dist || 0) / 0.72 * Math.PI;
    else if (st.move === 'step') { legPh = b * Math.PI; sway = 0.09 * Math.sin(b * Math.PI); armA = [0.6 + 0.5 * Math.sin(b * Math.PI), 0.6 - 0.5 * Math.sin(b * Math.PI)]; hop = 0.07 * kp; }
    else if (st.move === 'ring') { legPh = b * Math.PI; armA = [1.25, 1.25]; hop = 0.05 * kp; }
    else if (st.move === 'sway') { sway = 0.14 * Math.sin(b * Math.PI / 2 + i); armA = [2.3 + 0.4 * Math.sin(b * Math.PI + i), 2.3 - 0.4 * Math.sin(b * Math.PI + i)]; hop = 0.04 * kp; }
    else if (st.move === 'conga') { legPh = b * Math.PI * 1.0; armA = [1.4, 1.4]; hop = 0.06 * kp; }
    else if (st.move === 'freeze') { armA = [2.6 - (i % 3) * 0.6, 0.6 + (i % 2) * 1.6]; sway = 0.06 * (i % 2 ? 1 : -1); }
    const by = hop;
    ctx.translate(sway, by);
    // legs
    const stride = side ? 0.32 : 0.12, lift = 0.1;
    const feet = [0, 1].map(s => {
      const ph = legPh + s * Math.PI, fx = side ? dir * stride * Math.sin(ph) : (s ? 0.11 : -0.11) + 0.05 * Math.sin(ph) * (st.move === 'step' ? 1 : 0.3);
      return [fx, Math.max(0, lift * Math.cos(ph))];
    });
    for (let s = 0; s < 2; s++) {
      const hip = [side ? 0 : (s ? 0.09 : -0.09), hipY], ft = feet[s];
      const k = ik(hip[0], hip[1], ft[0], ft[1] + 0.06, H * 0.25, H * 0.25, hip[0] + (side ? dir * 0.6 : (s ? 0.3 : -0.3)), hipY - 0.2);
      stroke([hip, k.j, k.e], ink, lw * 1.9 + px(LWz(z, 0.07, 2, 30)), 1);
      stroke([hip, k.j, k.e], legs, px(LWz(z, 0.07, 2, 30)), 1);
      poly(ellPts(k.e[0] + (side ? dir * 0.04 : 0), k.e[1] - 0.03, 0.07, 0.035, 8), '#2a2624', null, 0, 1);
    }
    // coat
    const cw = 0.21, bot = f.long ? H * 0.32 : H * 0.44;
    poly([[-cw * 0.95, shY], [cw * 0.95, shY], [cw * 1.08, bot], [-cw * 1.08, bot]], coat, ink, lw, 1);
    if (f.scarf) { stroke([[-0.09, shY + 0.02], [0.09, shY + 0.02]], rgbS(mulC(f.scarf, amb)), px(LWz(z, 0.07, 2, 26)), 1); if (st.face !== 2) stroke([[0.05, shY], [0.07, shY - 0.22]], rgbS(mulC(f.scarf, amb)), px(LWz(z, 0.05, 2, 20)), 1); }
    // arms: angle from hanging (0) to straight up (pi)
    for (let s = 0; s < 2; s++) {
      const sx = s ? cw * 0.9 : -cw * 0.9, sg = s ? 1 : -1, a = armA[s] + (st.move === 'walk' ? 0.35 * Math.sin(legPh + s * Math.PI) : 0);
      const el = [sx + sg * Math.sin(a) * 0.27, shY - Math.cos(a) * 0.27], hd = [el[0] + sg * Math.sin(a * 1.1) * 0.26, el[1] - Math.cos(a * 1.1) * 0.26];
      stroke([[sx, shY - 0.02], el, hd], ink, lw * 1.9 + px(LWz(z, 0.06, 2, 26)), 1);
      stroke([[sx, shY - 0.02], el, hd], coat, px(LWz(z, 0.06, 2, 26)), 1);
      circ(hd[0], hd[1], 0.04, skin, null, 0, 8, 1);
    }
    // head
    const hy = headY;
    poly(ellPts(0, hy, hr * 0.92, hr * 1.12, 16), skin, ink, lw, 1);
    if (st.face === 2) poly(ellPts(0, hy + 0.01, hr * 0.98, hr * 1.12, 16), hair, null, 0, 1);
    else {
      poly([[-hr, hy + 0.02], [-hr * 0.8, hy + hr * 1.05], [hr * 0.8, hy + hr * 1.05], [hr, hy + 0.02], [hr * 0.6, hy + hr * 0.6], [-hr * 0.6, hy + hr * 0.6]], hair, null, 0, 1);
      if (!side) for (const s of [-1, 1]) circ(s * hr * 0.38, hy + 0.005, Math.max(0.008, hr * 0.12), ink, null, 0, 6, 1);
      else circ(dir * hr * 0.5, hy + 0.005, Math.max(0.008, hr * 0.12), ink, null, 0, 6, 1);
      if (WORLD.dance > 0.5 && !side) stroke([[-hr * 0.3, hy - hr * 0.45], [0, hy - hr * 0.6], [hr * 0.3, hy - hr * 0.45]], ink, lw * 0.8, 1);
    }
    if (f.hat === 'beret') poly(ellPts(-0.02, hy + hr * 0.95, hr * 1.15, hr * 0.42, 12), rgbS(mulC([40, 40, 48], amb)), ink, lw * 0.7, 1);
    if (f.hat === 'cap') poly([[-hr, hy + hr * 0.6], [hr, hy + hr * 0.6], [hr * 0.8, hy + hr * 1.15], [-hr * 0.8, hy + hr * 1.15]], rgbS(mulC([110, 90, 60], amb)), ink, lw * 0.7, 1);
    if (f.hat === 'beanie') poly(ellPts(0, hy + hr * 0.75, hr * 1.02, hr * 0.62, 12), rgbS(mulC([200, 70, 50], amb)), ink, lw * 0.7, 1);
  });
}
function dog(p, st, tq) {
  billboard(p[0], p[1], p[2], () => {
    const lw = px(LWz(p[2], 0.012, 0.6, 2.6)), ink = rgbS(PAL.ink), c = rgbS(mulC([170, 120, 70], 0.55 + 0.45 * PAL.amb)), dir = st.face === -1 ? -1 : 1;
    const hop = 0.06 * keysPulse(tq, 0.2) * WORLD.dance, ph = (st.dist || tq * 3) * 4;
    ctx.translate(0, hop); ctx.scale(dir, 1);
    for (const lx of [-0.18, -0.1, 0.12, 0.2]) stroke([[lx, 0.28], [lx + 0.04 * Math.sin(ph + lx * 20), 0.02]], c, lw * 2.4, 1);
    poly(ellPts(0, 0.32, 0.24, 0.09, 12), c, ink, lw, 1);
    poly(ellPts(0.27, 0.42, 0.08, 0.07, 10), c, ink, lw, 1);
    poly([[0.25, 0.47], [0.2, 0.56], [0.28, 0.5]], c, ink, lw * 0.6, 1);
    stroke([[-0.23, 0.36], [-0.32, 0.46 + 0.04 * Math.sin(tq * 14)]], c, lw * 1.8, 1);
    circ(0.3, 0.44, 0.012, ink, null, 0, 6, 1);
  });
}
