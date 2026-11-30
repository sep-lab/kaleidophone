// ---- gulls -----------------------------------------------------------------------------------
// City gulls. In the dance the four flying ones loop together over the roof, wingbeats in time;
// watched, they just glide off wherever they were heading. Two sit on the balustrade and bob in the
// dance, sit still when watched.
const GULLS = 4;
function gullDance(i, t) {
  const a = t * 0.55 + i * TAU / GULLS, sec = sectionIdx(t);
  const R = 4.2 + (sec % 2) * 1.6, cy = 19.5 + 1.2 * Math.sin(t * 0.3);
  return { p: [6 + Math.cos(a) * R, cy + Math.sin(a * 2) * 0.8, 1.5 + Math.sin(a) * 2.6], dir: -Math.sin(a) > 0 ? 1 : -1, flap: G.beatOf(t) * Math.PI * 2, bank: Math.cos(a) * 0.3 };
}
function gullGlide(i, p0, tau) {
  const dir = i % 2 ? 1 : -1;
  return { p: [p0[0] + dir * 3.2 * tau, p0[1] + 0.6 * Math.sin(tau * 0.8 + i), p0[2] - 0.4 * tau], dir, flap: tau * 3.0 + i, bank: 0, glide: true };
}
function gullAt(i, t) {
  const s = worldSeg(t);
  if (s.normal) return gullGlide(i, gullDance(i, s.t0).p, t - s.t0);
  const d = gullDance(i, t);
  if (s.prev && t - s.t0 < RUSH) {
    const g = gullGlide(i, gullDance(i, s.prev[0]).p, s.t0 - s.prev[0]), u = ease((t - s.t0) / RUSH);
    return { p: [lerp(g.p[0], d.p[0], u), lerp(g.p[1], d.p[1], u), lerp(g.p[2], d.p[2], u)], dir: d.dir, flap: t * 14, bank: 0 };
  }
  return d;
}
function gulls(t, tq, pass, items) {
  if (pass === 'perch') {
    for (const [x, ph] of [[3.6, 0], [8.2, 1.7]]) {
      const hop = WORLD.dance * 0.06 * Math.abs(Math.sin(G.beatOf(tq) * Math.PI + ph));
      if (clearOfText([x, BLD.roof + 0.12 + hop, 0.3])) gull([x, BLD.roof + 0.12 + hop, 0.3], ph > 1 ? -1 : 1, 0, 0, tq, true);
    }
    return;
  }
  for (let i = 0; i < GULLS; i++) {
    const g = gullAt(i, tq), z = g.p[2];
    const far = z < 0.4;
    if ((pass === 'far') !== far) continue;
    if (!onScreen(g.p[0] - 1, g.p[1] - 1, g.p[0] + 1, g.p[1] + 1, z, 60) || !clearOfText(g.p)) continue;
    const fl = g.glide ? 0.25 * Math.sin(g.flap * 0.5) : Math.sin(g.flap);
    if (far) gull(g.p, g.dir, fl, g.bank, tq, false);
    else items.push([z, () => gull(g.p, g.dir, fl, g.bank, tq, false)]);
  }
}
function gull(p, dir, flap, bank, tq, perched) {
  billboard(p[0], p[1], p[2], () => {
    const s = BB.s, lw = Math.max(px(0.7), px(LWz(p[2], 0.01, 0.6, 2.4))), ink = rgbS(PAL.ink);
    const white = rgbS(mixC([246, 244, 238], PAL.skyLow, 0.12 + 0.3 * PAL.night)), grey = rgbS(mixC([168, 176, 186], PAL.skyMid, 0.2));
    ctx.scale(dir, 1); ctx.rotate(bank * 0.4);
    if (perched) {
      poly(ellPts(0, 0.17, 0.2, 0.11, 14, 0.15), white, ink, lw, 1);
      poly([[-0.12, 0.22], [0.12, 0.2], [-0.05, 0.12], [-0.32, 0.14]], grey, ink, lw * 0.8, 1);
      circ(0.19, 0.31, 0.065, white, ink, lw, 10, 1);
      poly([[0.24, 0.31], [0.34, 0.29], [0.24, 0.28]], '#e8b830', null, 0, 1);
      circ(0.21, 0.33, 0.012, '#141414', null, 0, 6, 1);
      stroke([[0.0, 0.07], [0.0, 0.0]], '#d89a50', lw, 1); stroke([[0.05, 0.07], [0.05, 0.0]], '#d89a50', lw, 1);
      return;
    }
    const w = 0.75, up = flap * 0.55;
    for (const side of [-1, 1]) {                                            // far wing then body then near wing
      if (side === 1) { poly(ellPts(0, 0, 0.26, 0.075, 12), white, ink, lw, 1); circ(0.24, 0.05, 0.055, white, ink, lw, 10, 1); poly([[0.29, 0.05], [0.37, 0.035], [0.29, 0.03]], '#e8b830', null, 0, 1); poly([[-0.22, 0.0], [-0.36, 0.04], [-0.36, -0.04]], white, ink, lw * 0.8, 1); }
      const tip = [-0.05, side * 0 + w * Math.sin(up) * (side === 1 ? 1 : 0.7)], elb = [0.02, 0.35 * Math.sin(up + 0.5) * (side === 1 ? 1 : 0.7)];
      const k = side === 1 ? 1 : 0.85;
      poly([[0.08, 0.02], [elb[0], elb[1] + 0.03], [tip[0] - 0.25 * k, tip[1]], [elb[0] - 0.12, elb[1] - 0.05], [-0.1, 0.0]], grey, ink, lw * 0.8, 1);
      poly([[tip[0] - 0.25 * k, tip[1]], [tip[0] - 0.13 * k, tip[1] - 0.06], [tip[0] - 0.05, tip[1] - 0.02]], '#1d1d20', null, 0, 1);
    }
  });
}
// the lettering (the sky title, a cover's lockup) stays clear of gulls, and a cover's top edge cuts none
function clearOfText(p) {
  if (!TEXT_BOX) return true;
  const q = P(p[0], p[1], p[2]), m = 0.9 * SC(p[2]);
  if (TEXT_BOX.cover && q[1] < m + 20) return false;
  return !(q[0] > TEXT_BOX[0] - m && q[0] < TEXT_BOX[2] + m && q[1] > TEXT_BOX[1] - m && q[1] < TEXT_BOX[3] + m);
}
