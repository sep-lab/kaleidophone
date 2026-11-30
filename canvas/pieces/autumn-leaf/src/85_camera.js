// ---- the camera's path -----------------------------------------------------------------------
// Named set-ups (eye, the point it centres on, focal length), and for each frame shape a list of
// [time, set-up(, 'cut')]: the camera arrives at each set-up at its time and glides between them
// (eased; distance and focal length in log space, so a push reads even); 'cut' jumps there. A slow
// drift keeps it alive. Overridable for stills with flags.cam.
const SHOTS_P = {
  desk:   { ex: 5.6, ey: 9.42, ez: 0.5, look: [5.68, 8.52, -0.8], f: 1150 },
  desk2:  { ex: 6.2, ey: 9.25, ez: 0.55, look: [6.12, 8.5, -0.85], f: 1100 },
  ash:    { ex: 5.45, ey: 8.92, ez: 0.12, look: [5.45, 8.28, -0.7], f: 1400 },
  sepC:   { ex: 6.02, ey: 8.98, ez: 1.5, look: [5.94, 8.78, -1.2], f: 1750 },
  sep:    { ex: 6.0, ey: 9.0, ez: 3.7, look: [6.0, 8.95, -0.6], f: 1600 },
  sepW:   { ex: 6.0, ey: 8.9, ez: 7.6, look: [6.0, 8.75, 0], f: 1550 },
  piano:  { ex: 6.0, ey: 5.95, ez: 2.9, look: [6.0, 5.45, -1.2], f: 1500 },
  pianoW: { ex: 6.0, ey: 6.2, ez: 7.4, look: [6.0, 5.7, 0], f: 1500 },
  both:   { ex: 6.0, ey: 7.4, ez: 9.6, look: [6.0, 7.45, 0], f: 1600 },
  wide:   { ex: 5.4, ey: 6.6, ez: 22, look: [5.5, 6.2, 0], f: 1480 },
  roof:   { ex: 6.0, ey: 9.6, ez: 21, look: [6.0, 15.6, 0], f: 1350 },
  street: { ex: 4.4, ey: 3.6, ez: 21, look: [4.3, 1.9, 0], f: 1480 },
  cross:  { ex: 4.1, ey: 4.6, ez: 18.5, look: [4.1, 0.0, 6.0], f: 1500 },
  sky:    { ex: 6.0, ey: 9.5, ez: 21, look: [6.0, 15.0, 0], f: 1300 },
  high:   { ex: 5.6, ey: 17, ez: 27, look: [5.4, 5.6, 2], f: 1260 },
  tree:   { ex: 7.4, ey: 9.4, ez: 11.0, look: [8.2, 9.5, 1.0], f: 1450 },
};
const SHOTS_L = {
  desk:   { ex: 5.9, ey: 9.4, ez: 0.55, look: [5.95, 8.5, -0.82], f: 1000 },
  desk2:  { ex: 6.2, ey: 9.3, ez: 0.62, look: [6.2, 8.52, -0.85], f: 900 },
  ash:    { ex: 5.5, ey: 8.95, ez: 0.22, look: [5.5, 8.32, -0.72], f: 1100 },
  sepC:   { ex: 6.0, ey: 8.96, ez: 1.6, look: [5.92, 8.78, -1.2], f: 1250 },
  sep:    { ex: 6.0, ey: 9.0, ez: 3.3, look: [6.0, 8.95, -0.6], f: 1150 },
  sepW:   { ex: 6.0, ey: 8.9, ez: 7.6, look: [6.3, 8.85, 0], f: 1150 },
  piano:  { ex: 6.0, ey: 5.95, ez: 3.2, look: [6.0, 5.6, -1.2], f: 1150 },
  pianoW: { ex: 6.0, ey: 6.2, ez: 7.4, look: [6.4, 5.9, 0], f: 1150 },
  both:   { ex: 6.0, ey: 7.4, ez: 12.5, look: [6.2, 7.5, 0], f: 1200 },
  wide:   { ex: 6.0, ey: 6.0, ez: 25, look: [6.2, 5.0, 1.0], f: 1250 },          // low enough to keep the crossing's people whole
  roof:   { ex: 6.0, ey: 9.6, ez: 23, look: [6.3, 14.2, 0], f: 1080 },
  street: { ex: 4.6, ey: 3.8, ez: 21, look: [5.2, 2.8, 0], f: 1250 },
  cross:  { ex: 4.1, ey: 4.6, ez: 18.5, look: [4.6, 0.8, 6.0], f: 1250 },
  sky:    { ex: 6.0, ey: 9.5, ez: 22, look: [6.2, 13.6, 0], f: 1080 },
  high:   { ex: 6.0, ey: 14, ez: 28, look: [6.0, 6.2, 3.0], f: 1120 },
  tree:   { ex: 7.6, ey: 9.4, ez: 12.0, look: [8.4, 9.4, 1.0], f: 1100 },
};
for (const S of [SHOTS_P, SHOTS_L]) for (const k in S) S[k] = lookAt(S[k]);
// [t, set-up(, 'cut')]: arrive at t. The same set-up twice is a hold.
const PATH = [
  [0, 'desk'], [3.4, 'desk'], [8.6, 'sep'], [11.6, 'sep'], [15.2, 'sepW'], [19.0, 'roof'], [22.6, 'roof'], [26.0, 'wide'],
  [29.4, 'sep'], [37.2, 'sep'], [40.8, 'both'], [42.6, 'both'], [46.4, 'wide'], [48.8, 'wide'],
  [51.4, 'desk2'], [54.6, 'desk2'], [58.4, 'cross'], [63.5, 'street'], [67.2, 'sepW'], [71.0, 'sepW'],
  [73.6, 'both'], [80.2, 'both'], [82.6, 'piano'], [86.0, 'piano'], [89.0, 'sepC'], [97.2, 'sepC'],
  [100.6, 'wide'], [105.8, 'wide'], [109.0, 'cross'], [115.6, 'street'], [119.6, 'sepW'], [125.2, 'sep'],
  [130.2, 'sep'], [134.0, 'both'], [137.8, 'both'], [140.8, 'wide'], [141.6, 'wide'], [144.4, 'tree'], [150.2, 'tree'],
  [152.2, 'desk2'], [155.2, 'desk2'], [157.4, 'sep'], [162.6, 'sep'], [168.6, 'wide'], [176.0, 'high'],
  [184.0, 'high'], [187.6, 'wide'], [190.8, 'sep'], [194.0, 'sep'], [196.6, 'cross'], [200.2, 'cross'], [212.0, 'street'], [218.8, 'pianoW'],
  [224.0, 'pianoW'], [229.0, 'wide'], [235.6, 'sky'], [241.0, 'high'], [249.0, 'wide'], [254.2, 'both'],
  [260.0, 'both'], [266.0, 'sepW'], [271.0, 'sep'], [274.0, 'sep'],
];
function camAt(t, flags) {
  const SH = LAND ? SHOTS_L : SHOTS_P;
  if (flags && flags.cam) { const c = typeof flags.cam === 'string' ? SH[flags.cam] : lookAt(flags.cam); camSet(c); return; }
  let i = 0; while (i < PATH.length - 1 && t >= PATH[i + 1][0]) i++;
  const [ta, a] = PATH[i], nx = PATH[Math.min(i + 1, PATH.length - 1)], [tb, b] = nx;
  let c;
  if (t >= PATH[PATH.length - 1][0] || nx[2] === 'cut') c = { ...SH[t >= PATH[PATH.length - 1][0] ? PATH[PATH.length - 1][1] : a] };
  else {
    // staged: pulling out, the distance leads and the sideways move follows; pushing in, the reverse --
    // so the eye never slides along the facade close enough to pass through a wall or a floor
    const v = clamp((t - ta) / (tb - ta || 1)), A = SH[a], B = SH[b], out = B.ez > A.ez, span = Math.abs(Math.log(B.ez / A.ez)) > 0.7;
    const uz = easeInOut(span ? (out ? clamp(v / 0.6) : clamp((v - 0.4) / 0.6)) : v);
    const uxy = easeInOut(span ? (out ? clamp((v - 0.3) / 0.7) : clamp(v / 0.7)) : v);
    c = {};
    for (const k of ['ex', 'ey', 'tx', 'ty']) c[k] = lerp(A[k], B[k], uxy);
    c.ez = Math.exp(lerp(Math.log(A.ez), Math.log(B.ez), uz));
    c.f = Math.exp(lerp(Math.log(A.f), Math.log(B.f), uz));
  }
  const lf = leafCam(t);                                                  // the finale: follow the leaf
  if (lf) { const k = lf.k; for (const key of ['ex', 'ey', 'tx', 'ty']) c[key] = lerp(c[key], lf[key], k); c.ez = Math.exp(lerp(Math.log(c.ez), Math.log(lf.ez), k)); c.f = lerp(c.f, lf.f, k); }
  // drift: a slow hand-held breath, smaller the closer we are
  const d = 0.004 * c.ez;
  c.tx += d * (fbm(t * 0.11, 3) - 0.5); c.ty += d * (fbm(t * 0.09, 7) - 0.5); c.ex += d * 0.5 * (fbm(t * 0.07, 11) - 0.5);
  camSet(c);
}
