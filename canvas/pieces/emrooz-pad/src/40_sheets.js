const SHEETS = (() => {
// Paper torn off a pad: position based dynamics on a 17 x 25 sheet, baked to 33 x 49 points at 90 frames a second.
// Sheet space: x -0.5..0.5, y 0 (tear line) down to -1.5, z towards the viewer. Time 0 = the moment it tears.
const NX = 17, NY = 25, OX = 33, OY = 49, HZ = 90, PRE = 0.40, POST = 1.75, FR = Math.round((PRE + POST) * HZ) + 1;
const rest = (u, v) => { const c = Math.max(0, v - 0.72) / 0.28; return [u - 0.5, -1.5 * v, 0.003 + 0.030 * c * c * (0.35 + 1.1 * (Math.abs(u - 0.5) * 2) ** 2.5)]; };
/** o: grab [u,v], c1 where the hand is when it tears, V pull velocity, pre peel time, rel release time, from: side the tear starts (-1 left, 1 right, 0 middle), g gravity, spin */
function bake(o) {
  const n = NX * NY, p = new Float32Array(n * 3), q = new Float32Array(n * 3), vel = new Float32Array(n * 3), w = new Float32Array(n).fill(1), id = (i, j) => j * NX + i;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) p.set(rest(i / (NX - 1), j / (NY - 1)), id(i, j) * 3);
  const cons = []; const add = (a, b, al) => { const L = Math.hypot((a % NX - b % NX) / (NX - 1), ((a / NX | 0) - (b / NX | 0)) * 1.5 / (NY - 1)); cons.push([a, b, L, al]); };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { if (i + 1 < NX) add(id(i, j), id(i + 1, j), 0); if (j + 1 < NY) add(id(i, j), id(i, j + 1), 0); if (i + 1 < NX && j + 1 < NY) { add(id(i, j), id(i + 1, j + 1), 2e-8); add(id(i + 1, j), id(i, j + 1), 2e-8); }
    const B = o.bend ?? 3.5e-6; if (i + 2 < NX) add(id(i, j), id(i + 2, j), B); if (j + 2 < NY) add(id(i, j), id(i, j + 2), B); if (i + 4 < NX) add(id(i, j), id(i + 4, j), B * 3); if (j + 4 < NY) add(id(i, j), id(i, j + 4), B * 3); if (i + 2 < NX && j + 2 < NY) { add(id(i, j), id(i + 2, j + 2), B * 2); add(id(i + 2, j), id(i, j + 2), B * 2); } }
  const m = cons.length, ca = new Uint16Array(m), cb = new Uint16Array(m), cl = new Float32Array(m), cc = new Float32Array(m); cons.forEach((c, i) => { [ca[i], cb[i], cl[i], cc[i]] = c; });
  const gu = o.grab[0] * (NX - 1), gv = o.grab[1] * (NY - 1), held = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const d = Math.hypot(i - gu, j - gv); if (d < 2.3) held.push([id(i, j), (i - gu) / (NX - 1), -(j - gv) * 1.5 / (NY - 1)]); }
  const r0 = rest(o.grab[0], o.grab[1]), pre = Math.min(o.pre, PRE), ax = o.axis ?? [1, 0, 0], g = o.g ?? 11, ka = o.air ?? 7;
  const hand = (t) => { const k = Math.min(1, Math.max(0, (t + pre) / pre)), e = k * k * (3 - 2 * k); const c = r0.map((x, a) => x + (o.c1[a] - x) * e); c[2] += 0.16 * Math.sin(Math.PI * e) * (o.lift ?? 1); const rp = o.ramp ?? 0.05, ts = o.ramp ? -0.03 : -0.02; if (t > ts) { const s = t - ts, d = s < rp ? s * s / (2 * rp) : s - rp / 2; for (let a = 0; a < 3; a++) c[a] += o.V[a] * d; } return [c, e * (o.turn ?? 1.9) + Math.max(0, t) * (o.spin ?? 6)]; };
  const S = 12, h = 1 / (HZ * S), out = new Float32Array(FR * OX * OY * 4), torn = new Uint8Array(NX), sd = o.seed ?? 1;
  const save = (f) => { const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); const P = (i, j, a) => { const ii = i < 0 ? 0 : i >= NX ? NX - 1 : i, jj = j < 0 ? 0 : j >= NY ? NY - 1 : j; let v = p[(jj * NX + ii) * 3 + a]; if (ii !== i) v = 2 * v - p[(jj * NX + (2 * ii - i)) * 3 + a]; else if (jj !== j) v = 2 * v - p[((2 * jj - j) * NX + ii) * 3 + a]; return v; };
    for (let j = 0; j < OY; j++) for (let i = 0; i < OX; i++) { const x = i / (OX - 1) * (NX - 1), y = j / (OY - 1) * (NY - 1), i0 = Math.min(NX - 2, x | 0), j0 = Math.min(NY - 2, y | 0), tx = x - i0, ty = y - j0, k = ((f * OY + j) * OX + i) * 4; for (let a = 0; a < 3; a++) { const r = []; for (let b = -1; b < 3; b++) r.push(cr(P(i0 - 1, j0 + b, a), P(i0, j0 + b, a), P(i0 + 1, j0 + b, a), P(i0 + 2, j0 + b, a), tx)); out[k + a] = cr(r[0], r[1], r[2], r[3], ty); } out[k + 3] = 1; } };
  let t = -PRE; save(0); let fr = 1, held2 = true;
  for (; fr < FR; fr++) { for (let s = 0; s < S; s++) { t += h; if (t < -pre) continue;
      const rel = o.rel ?? 0.16; held2 = t < rel; const [hc, ang] = hand(t);
      // forces
      for (let i = 0; i < n * 3; i += 3) { vel[i + 1] -= g * h; }
      for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = id(i, j) * 3, b = id(i + 1, j) * 3, c = id(i, j + 1) * 3, d = id(i + 1, j + 1) * 3; const ux = p[d] - p[a], uy = p[d + 1] - p[a + 1], uz = p[d + 2] - p[a + 2], vx = p[c] - p[b], vy = p[c + 1] - p[b + 1], vz = p[c + 2] - p[b + 2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) + 1e-9; nx /= l; ny /= l; nz /= l;
        const wx = (vel[a] + vel[b] + vel[c] + vel[d]) / 4, wy = (vel[a + 1] + vel[b + 1] + vel[c + 1] + vel[d + 1]) / 4, wz = (vel[a + 2] + vel[b + 2] + vel[c + 2] + vel[d + 2]) / 4; let vn = wx * nx + wy * ny + wz * nz; const f = -ka * vn * (0.6 + 0.35 * Math.abs(vn)) * h * 0.25, F = Math.max(-1.2, Math.min(1.2, f)); for (const e of [a, b, c, d]) { vel[e] += F * nx; vel[e + 1] += F * ny; vel[e + 2] += F * nz; } }
      // tear: runs from one side, sooner where it is pulled hard
      for (let i = 0; i < NX; i++) { const u = i / (NX - 1), k = o.from < 0 ? u : o.from > 0 ? 1 - u : Math.abs(u - 0.5) * 2; if (!torn[i] && t > -0.035 + (o.tear ?? 0.075) * k + 0.008 * (hashOf(sd, i) - 0.5)) torn[i] = 1; }
      for (let i = 0; i < n; i++) w[i] = 1; for (let i = 0; i < NX; i++) if (!torn[i]) w[i] = 0; if (held2) for (const x of held) w[x[0]] = 0;
      for (let i = 0; i < n; i++) { const k = i * 3; for (let a = 0; a < 3; a++) { q[k + a] = p[k + a]; if (w[i]) p[k + a] += vel[k + a] * h; } }
      if (held2) { const c = Math.cos(ang), sn = Math.sin(ang); for (const [i, dx, dy] of held) { const k = i * 3; const x = [dx, dy, 0], d = ax[0] * dx + ax[1] * dy, cx = [-ax[2] * dy + 0 * ax[1], ax[2] * dx, ax[0] * dy - ax[1] * dx]; for (let a = 0; a < 3; a++) { const T = hc[a] + x[a] * c + cx[a] * sn + ax[a] * d * (1 - c); p[k + a] += (T - p[k + a]) * Math.min(1, 0.25 + (t + pre) * 8); } } }
      for (let it = 0; it < 2; it++) for (let kk = 0; kk < m; kk++) { const e = it ? m - 1 - kk : kk; const a = ca[e], b = cb[e], wa = w[a], wb = w[b], ws = wa + wb; if (!ws) continue; const i = a * 3, j = b * 3, dx = p[i] - p[j], dy = p[i + 1] - p[j + 1], dz = p[i + 2] - p[j + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9, C = l - cl[e]; const s2 = -C / (ws + cc[e] / (h * h)) / l; p[i] += wa * s2 * dx; p[i + 1] += wa * s2 * dy; p[i + 2] += wa * s2 * dz; p[j] -= wb * s2 * dx; p[j + 1] -= wb * s2 * dy; p[j + 2] -= wb * s2 * dz; }
      for (let i = 0; i < n; i++) { const k = i * 3, onpad = p[k + 1] > -1.52 && Math.abs(p[k]) < 0.52; const zf = onpad ? 0.003 : -0.12; if (w[i] && p[k + 2] < zf && q[k + 2] > -0.05) p[k + 2] = zf; }
      const dm = Math.exp(-0.35 * h); for (let i = 0; i < n * 3; i++) vel[i] = (p[i] - q[i]) / h * dm;
    } save(fr); }
  return out;
}
// The hands. Each is also used mirrored.
const HANDS = [
  { name: 'corner out', grab: [0.97, 0.98], c1: [0.30, -0.86, 0.66], V: [4.2, -2.4, 3.2], pre: 0.34, from: 1, axis: [0.75, 0.66, 0], turn: -2.2, spin: -7, rel: 0.17, seed: 1 },
  { name: 'straight down', grab: [0.62, 0.99], c1: [0.10, -1.02, 0.62], V: [0.8, -6.2, 2.6], pre: 0.30, from: 1, axis: [1, 0, 0], turn: -1.7, spin: 4, rel: 0.14, seed: 2 },
  { name: 'across', grab: [0.97, 0.97], c1: [-0.16, -0.80, 0.52], V: [-6.0, 1.4, 2.5], pre: 0.36, from: 1, axis: [0.55, 0.83, 0], turn: -2.8, spin: -8, rel: 0.17, seed: 3 },
  { name: 'up and over', cut: 0.62, g: 6, grab: [0.40, 0.99], c1: [0.06, -0.44, 0.74], V: [0.9, 9.0, 2.2], pre: 0.26, from: -1, axis: [1, 0, 0], turn: -2.4, spin: -9, rel: 0.13, seed: 4 },
  { name: 'fast side', grab: [0.95, 0.90], c1: [0.42, -1.16, 0.38], V: [7.0, -0.6, 2.2], pre: 0.14, from: 1, axis: [0.3, 0.95, 0], turn: -1.2, spin: -10, rel: 0.12, seed: 5, tear: 0.05 },
  { name: 'fast down', grab: [0.70, 0.98], c1: [0.20, -1.26, 0.34], V: [1.8, -7.5, 2.2], pre: 0.13, from: 1, axis: [1, 0, 0], turn: -1.2, spin: 6, rel: 0.11, seed: 6, tear: 0.05 },
  { name: 'fast up', cut: 0.5, grab: [0.60, 0.97], c1: [0.04, -0.98, 0.56], V: [1.6, 8.2, 2.4], pre: 0.15, from: -1, axis: [1, 0, 0], turn: -1.9, spin: -12, rel: 0.12, seed: 7, tear: 0.05 },
  { name: 'at the lens', grab: [0.5, 0.98], c1: [0.02, -0.92, 0.80], V: [0.5, 0.9, 7.2], pre: 0.34, from: 0, axis: [1, 0, 0], turn: -1.7, spin: -3, rel: 0.22, seed: 8 },
  // the run: hardly any peeling, gone to the side or upwards in two or three frames, so the drawing below stays free
  { name: 'run side', grab: [0.97, 0.80], c1: [0.485, -1.18, 0.09], V: [16, 1.0, 1.6], pre: 0.055, from: 1, axis: [0, 1, 0], turn: -0.5, spin: -9, rel: 0.09, seed: 9, tear: 0.026, ramp: 0.03, lift: 0.3 },
  { name: 'run side up', cut: 0.7, grab: [0.93, 0.96], c1: [0.42, -1.39, 0.13], V: [12, 11, 2.4], pre: 0.06, from: 1, axis: [0.7, 0.7, 0], turn: -0.7, spin: -10, rel: 0.09, seed: 10, tear: 0.028, ramp: 0.03, lift: 0.3 },
  { name: 'run up', cut: 0.42, grab: [0.62, 0.98], c1: [0.11, -1.36, 0.17], V: [4.5, 16, 2.6], pre: 0.06, from: -1, axis: [1, 0, 0], turn: -1.0, spin: -11, rel: 0.09, seed: 11, tear: 0.028, ramp: 0.03, lift: 0.3 },
  // swiped off flat: no tilt, hardly a shadow. For the fast runs, so that they do not flicker
  { name: 'swipe', cut: 0.6, g: 5, grab: [0.985, 0.55], c1: [0.487, -0.83, 0.035], V: [17, 0.8, 0.7], pre: 0.05, from: 1, axis: [0, 1, 0], turn: -0.12, spin: -1.5, rel: 0.09, seed: 12, tear: 0.022, ramp: 0.03, lift: 0.05 },
  { name: 'swipe down', cut: 0.6, g: 5, grab: [0.97, 0.94], c1: [0.474, -1.415, 0.04], V: [12, -10, 0.9], pre: 0.05, from: 1, axis: [0.6, 0.8, 0], turn: -0.12, spin: -1.5, rel: 0.09, seed: 13, tear: 0.022, ramp: 0.03, lift: 0.05 },
  { name: 'swipe up', cut: 0.6, g: 5, grab: [0.97, 0.90], c1: [0.474, -1.355, 0.04], V: [13, 8, 0.9], pre: 0.05, from: 1, axis: [0.7, 0.7, 0], turn: -0.12, spin: -1.5, rel: 0.09, seed: 14, tear: 0.022, ramp: 0.03, lift: 0.05 },
];
return { bake, HANDS, OX, OY, HZ, PRE, POST, FR };
})();
