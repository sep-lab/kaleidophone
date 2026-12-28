// EMROOZ: a wall calendar on which every page is today. Eight bars: every tear is written as bar and sixteenth, st(bar, sixteenth).
(() => {
const { makeHead, EXT } = HEAD, SH = PAGE, { bake, HANDS, OX, OY, HZ, PRE, POST, FR } = SHEETS, art = PLATES;
const D = Math.PI / 180; let DUR = 16, OPEN = 1 / 68; // the loop, and how long the shutter is open
// ---------- small vector and matrix tools (column major) ----------
const V = { add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, k) => a.map((x, i) => x + (b[i] - x) * k) };
const mmul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const basis = (X, Y, Z, P, s = 1) => new Float32Array([...V.mul(X, s), 0, ...V.mul(Y, s), 0, ...V.mul(Z, s), 0, ...P, 1]);
const tr = (x, y, z) => basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [x, y, z]);
const viewOf = (R, U, F, e) => new Float32Array([R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -V.dot(R, e), -V.dot(U, e), V.dot(F, e), 1]);
// ---------- camera ----------
const TAN = Math.tan(16 * D); // half the vertical field of view
const key = (ks, t) => { let i = 0; while (i < ks.length - 2 && t > ks[i + 1][0]) i++; const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)]; const k = clamp((t - a[0]) / (b[0] - a[0] || 1)), e = (b[2] ?? ((x) => x * x * (3 - 2 * x)))(k); return a[1].map((x, j) => lerp(x, b[1][j], e)); };
const look = (yaw, pitch, roll) => { const y = yaw * D, p = pitch * D, F = V.mul([Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)], -1); let R = V.norm(V.cross(F, [0, 1, 0])), U = V.cross(R, F); const c = Math.cos(roll * D), s = Math.sin(roll * D); [R, U] = [V.add(V.mul(R, c), U, s), V.add(V.mul(U, c), R, -s)]; return { R, U, F, yaw, pitch, roll }; };
const camOf = ([tx, ty, d, yaw, pitch, roll, tz = 0.1]) => { const l = look(yaw, pitch, roll); return { ...l, eye: V.add([tx, ty, tz], l.F, -d), at: [tx, ty, tz], fd: d, ap: 0.020, tan: TAN }; };
const HOME = [0.045, -0.79, 4.18, -11, -3.5, 0];
let W, H, S, st, G = {}, worlds, falls, N = 60;
const INK = { red: [0.56, 0.035, 0.022], black: [0.020, 0.032, 0.050], green: [0.012, 0.105, 0.080] };
const PAPER = [0.83, 0.755, 0.60];

// ---------- score: which page is torn when, by which hand ----------
const ease3 = (ks, t) => { // smooth curve through [time, value], never overshooting
  const n = ks.length; if (t <= ks[0][0]) return ks[0][1]; if (t >= ks[n - 1][0]) return ks[n - 1][1]; let i = 0; while (t > ks[i + 1][0]) i++; const d = (j) => (ks[j + 1][1] - ks[j][1]) / (ks[j + 1][0] - ks[j][0]), sl = (j) => { if (j === 0 || j === n - 1) return 0; const a = d(j - 1), b = d(j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const h = ks[i + 1][0] - ks[i][0], x = (t - ks[i][0]) / h, x2 = x * x, x3 = x2 * x; return ks[i][1] * (2 * x3 - 3 * x2 + 1) + h * sl(i) * (x3 - 2 * x2 + x) + ks[i + 1][1] * (3 * x2 - 2 * x3) + h * sl(i + 1) * (x3 - x2); };
const RUN = { side: 8, sideUp: 9, up: 10 }, SWIPE = [11, 12, 13];
function score() {
  const beats = S.beats, bi = beats.findIndex((b) => Math.abs(b) < 0.03);
  st = (b, s) => { const x = b * 4 + s / 4 + bi, i = Math.floor(x); return lerp(beats[i], beats[i + 1], x - i); };
  const E = [[], [], [], [], [], [], [], []]; let yaw = 0, n = 0;
  const HD = { cx: 0, cy: -1.115, half: 0.285 };
  const page = (o = {}) => ({ seed: ++n, c1: INK[o.c ?? ['red', 'black', 'red', 'green'][n % 4]], c2: INK.black, head: HD, yaw: o.fix ? 0 : (yaw += o.dy ?? 15), mis: [(hashOf(n, 1) - 0.5) * 0.010, (hashOf(n, 2) - 0.5) * 0.012, (hashOf(n, 3) - 0.5) * 0.008], ...o });
  const ev = (w, t, h, m, rate = 1, p = {}) => E[w].push({ t, h, m, rate, page: page(p) });
  const sw = (i) => SWIPE[[0, 2, 1, 0, 1, 2, 0][i % 7]];
  const grow = (a, b, ca, cb, t0, t1) => ({ cx: 0, at: (t) => { const k = smooth(t0, t1, t); return { cx: 0, cy: lerp(ca, cb, k), half: lerp(a, b, k) }; } });
  // world 0. The hook: we land in front of a face that has come out of the page. It turns to us and bursts into pigeons
  E[0].last = { ...page({ birds: true, c: 'red', fix: true }), big: true, freq: 50, head: { cx: 0, cy: -0.80, half: 0.60 }, turn: (t) => ease3([[-0.6, -118], [0.05, -62], [st(0, 3), -14], [st(0, 5), 4]], t), amt: (t) => (t < burst() ? 1 : Math.exp(-(t - burst()) * 26)) };
  // world 1. The calm page, and how it happened. The drawing turns by itself, a new position on every second frame, whoever tears
  const spin = (from, a, to) => (t) => a + 15 * Math.max(0, Math.floor((Math.min(t, to) - from) * 15 + 0.01)), turn0 = spin(st(1, 0), -45, st(2, 0) - 0.02), small = { turn: turn0, fix: true };
  ev(1, st(0, 7), 1, 1, 1.15, { c: 'black', ...small }); ev(1, st(0, 10), RUN.side, -1, 0.95, { c: 'green', ...small }); ev(1, st(1, 0), 0, 1, 1.25, { c: 'red', ...small }); ev(1, st(1, 2), 4, -1, 1, { c: 'black', ...small });
  [10, 12, 13, 14, 16].forEach((q, i) => ev(1, st(1, q), sw(i), [1, -1, 1, -1, 1][i], 1, { c: ['red', 'green', 'black', 'red', 'black'][i], ...small, head: { cx: 0, cy: -1.110 + 0.008 * i, half: 0.292 + 0.010 * i } }));
  const y1 = turn0(9), Y = 360 * Math.round((y1 + 300) / 360), K = [[st(2, 0) - 0.05, y1], [st(2, 3), y1 + 0.40 * (Y - y1)], [st(2, 7), Y - 46], [st(2, 9.8), Y - 3], [st(2, 12), Y + 12]], live = (t) => ease3(K, t);
  ev(1, st(2, 5), RUN.side, -1, 0.9, { c: 'black', fix: true, big: true, turn: live, freq: 44, head: grow(0.355, 0.455, -1.06, -0.97, st(2, 0), st(2, 5)), amt: (t) => lerp(0.10, 0.42, smooth(st(2, 0), st(2, 5), t)) });
  ev(1, st(2, 12), 0, 1, 1.25, { c: 'red', fix: true, big: true, turn: live, freq: 50, head: grow(0.47, 0.615, -0.95, -0.80, st(2, 5), st(2, 9.6)), amt: (t) => lerp(0.48, 1.0, outBack(clamp((t - st(2, 5)) / (st(2, 9.6) - st(2, 5))), 1.2)) });
  yaw = 0; const d15 = { dy: 15 }; ev(1, st(3, 0), RUN.sideUp, -1, 0.95, { hole: 0.085, c: 'black', ...d15 }); ev(1, st(3, 3), RUN.side, 1, 0.95, { hole: 0.16, c: 'red', ...d15 }); ev(1, st(3, 7), 4, 1, 1.0, { hole: 0.26, c: 'black', ...d15 }); E[1].last = page({ hole: 0.385, flaps: true, c: 'green', ...d15 });
  // world 2: soon turns out to be a print
  yaw = -90; ev(2, st(3, 5), 1, 1, 1.1, { c: 'red', ...d15 }); ev(2, st(3, 12), 5, 1, 1.0, { c: 'black', ...d15 }); ev(2, st(4, 1), 0, -1, 1.2, { c: 'black', ...d15 }); ev(2, st(4, 8), SWIPE[0], 1, 1, { c: 'green', ...d15 }); ev(2, st(4, 14), 4, 1, 1.0, { c: 'green', ...d15 }); E[2].last = page(d15);
  // world 3: the picture of world 2 goes first. Under it are more rooms, each with a bigger calendar, until the picture is as big as the pad itself
  ev(3, st(4, 12), 2, 1, 0.85, { world: 'live', head: null, fix: true });
  [[5, 0, 4, -1, 1.0], [5, 3, RUN.side, 1, 0.9], [5, 5, RUN.sideUp, -1, 0.9], [5, 8, SWIPE[2], 1, 1]].forEach(([b, q, h, m, r], i) => { ev(3, st(b, q), h, m, r, { world: i, head: null, fix: true }); E[4 + i].last = page({ c: ['red', 'green', 'red', 'black'][i], fix: true }); E[4 + i].last.yaw = [0, 15, 30, 45][i]; });
  const tr3 = (t) => -15 * Math.max(0, Math.floor((st(6, 7.9) - t) * 15 + 0.01));
  [[5, 10], [5, 12], [5, 14], [6, 0], [6, 2], [6, 4], [6, 6], [6, 8]].forEach(([b, q], i) => ev(3, st(b, q), sw(i), [-1, 1, -1, 1, -1, 1, -1, 1][i], 1, { turn: tr3, fix: true, c: ['red', 'black', 'red', 'green', 'red', 'black', 'red', 'black'][i] }));
  ev(3, st(6, 12), 7, 1, 1.25, { turn: tr3, fix: true, c: 'red', lastPage: true });
  E[3].last = null; for (const e of E) e.sort((a, b) => a.t - b.t);
  // every big living drawing, and when it can be seen
  E[1].forEach((e, i) => { if (e.page.big) { e.page.from = E[1][i - 1].t - 0.4; e.page.to = e.t + 1.5; } }); return E;
}
const headAt = (p, e, t) => (p.head?.at ? p.head.at(Math.min(t, e ? e.t : 99)) : p.head);
const yawOf = (p, e, t) => -(p.turn ? p.turn(Math.min(p.big ? t : G.tf + G.sh, e ? e.t - 0.01 : 99)) : p.yaw); // one pose for the whole exposure
const holeOf = (p, t) => (p.birds ? (t >= burst() ? HR : 0) : p.hole ?? 0);
// how thick the pad is
const thick = (w, t) => { if (w === 0) return 0.14; if (w === 2) return 0.12; if (w !== 3) return 0.13; const E = worlds[3]; const M = E.length, e = E.filter((x) => x.t <= t).length; return e >= M ? 0 : e === M - 1 ? 0.003 : 0.004 + 0.121 * (1 - e / (M - 1)) ** 0.9; };
const LIGHTS = [{ L: [-0.80, 0.42, 0.44], key: [3.55, 3.02, 2.28] }, { L: [-0.78, 0.46, 0.45], key: [3.35, 3.10, 2.60] }, { L: [-0.62, 0.66, 0.44], key: [3.6, 2.85, 2.05] }, { L: [-0.80, 0.42, 0.44], key: [3.55, 3.02, 2.28] }, { L: [0.74, 0.50, 0.46], key: [3.2, 3.05, 2.65] }, { L: [-0.70, 0.55, 0.46], key: [3.55, 3.02, 2.28] }, { L: [-0.80, 0.42, 0.44], key: [3.6, 2.85, 2.05] }, { L: [-0.80, 0.42, 0.44], key: [3.4, 3.05, 2.5] }].map((x) => ({ ...x, L: V.norm(x.L) }));
const WALLS = [[0.52, 0.315, 0.165], [0.050, 0.140, 0.122], [0.31, 0.046, 0.032], [0.52, 0.315, 0.165], [0.050, 0.140, 0.122], [0.52, 0.315, 0.165], [0.31, 0.046, 0.032], [0.050, 0.140, 0.122]];
const HOLE = [0.0, -0.76];
const burst = () => st(0, 4), tear3 = () => st(7, 12), LAND = 0.055; // the lens goes through the wall just after frame one
// ---------- falling through ----------
const HR = 0.40; // the hole in the first pad
function makeFalls() { // o: where the inner room sits, s: its size, tc: when the inner pad should sit in the middle of the hole
  const mk = (a, b, s, t0, tb, oz, tc, zh = 0.1, shift = 0) => { const Ha = track(a, tb).eye, Hb = track(b, tb + shift).eye, z = zh + 0.02, ez = oz + s * Hb[2], kp = (Ha[2] - z) / (Ha[2] - ez), e = track(a, tc).eye, q = (zh - oz) / (e[2] - zh); return { a, b, s, t0, tb, kp, zh, shift, o: [HOLE[0] + (HOLE[0] - e[0]) * q - (a === 1 ? 0 : 0.10), HOLE[1] + (HOLE[1] - e[1]) * q + s * 0.70, oz] }; };
  return [mk(0, 1, 0.66, st(0, 11.8), st(1, 0), -2.95, st(0, 8)), mk(1, 2, 0.66, st(3, 9), st(4, 0), -2.95, st(3, 9)), , mk(3, 0, 0.66, st(7, 11.8), DUR + LAND, -2.95, st(7, 13), 0, -DUR)]; }
const fallK = (f, t, pw = 3.0) => { if (t <= f.t0) return 0; if (t < f.tb) return f.kp * ((t - f.t0) / (f.tb - f.t0)) ** pw; const u = t - f.tb, v = f.kp * pw / (f.tb - f.t0), z = 0.52, w = 15, wd = w * Math.sqrt(1 - z * z), x0 = f.kp - 1; return 1 + Math.exp(-z * w * u) * (x0 * Math.cos(wd * u) + (v * (f.shift ? 0.95 : 0.55) + z * w * x0) / wd * Math.sin(wd * u)); };
const inner = (c, f) => ({ ...c, eye: V.mul(V.sub(c.eye, f.o), 1 / f.s), fd: c.fd / f.s, ap: c.ap / f.s });
const hand = (t, a = 1) => { const w = (k, p) => Math.sin(2 * Math.PI * k * t / DUR + p); return [0.006 * a * (w(3, 0.3) + 0.6 * w(7, 1.1)), 0.006 * a * (w(4, 2.0) + 0.6 * w(9, 0.4)), 0.35 * a * (w(2, 1) + 0.5 * w(5, 2))]; };
function track(w, t) { // camera of one world, seen from inside it
  const h = hand(t), kick = 0.05 * S.pulse(S.strong('kick', 0.75), t, 0.07) * (t > 0.05 && t < DUR - 0.3 ? 1 : 0); let k;
  if (w === 0) k = key([[-0.6, [0.03, -0.79, 4.0, -14, -4.5, 0]], [st(0, 4), [0.03, -0.79, 3.50, -10, -3.5, 0]], [st(0, 6.0), [0.045, -0.78, 4.42, -11, -3.5, -1.6], outCubic], [st(0, 11.8), [0.0, -0.765, 3.30, -5, -2.0, 0.6]], [st(1, 0), [0.0, -0.76, 3.15, -5, -2.0, 0]]], t);
  else if (w === 1) k = key([[st(1, 3), HOME], [st(1, 9.5), [0.040, -0.865, 3.22, -8, -3, 0]], [st(2, 0), [0.040, -0.865, 3.12, -5, -3, 0], (x) => x], [st(2, 3), [0.036, -0.86, 3.12, 3, -2.5, 0]], [st(2, 7), [0.030, -0.82, 3.36, 11, -2, 0]], [st(2, 12), [0.030, -0.80, 3.55, -10, -4, 0]], [st(3, 4), HOME]], t);
  else if (w === 3) { const fill = [0, -0.75, 1.462 / (2 * TAN), 0, 0, 0, thick(3, 0)]; k = key([[SW(), fill], [st(4, 11), [...HOME, 0.1], inOut], [st(4, 15), [0.04, -0.795, 3.92, -12, -3.5, 0, 0.1]], [st(5, 6), [0.036, -0.785, 3.52, -7, -3, 0, 0.1]], [st(5, 13), [0.04, -0.80, 3.95, -13, -4, 0, 0.1]], [st(6, 7), [0.03, -0.80, 3.7, -15, -4, 0, 0.05]], [st(6, 12), [0.03, -0.80, 3.58, -14, -4, 0, 0.05]], [st(7, 0), [0.04, -0.79, 3.95, -10, -3, 0, 0.05], outCubic], [DUR, [...HOME, 0.1]]], t); }
  else k = HOME.slice();
  const quiet = w === 3 ? smooth(SW(), SW() + 0.5, t) : w === 2 ? 1 - smooth(SW() - 0.45, SW() - 0.1, t) : 1;
  k = k.slice(); k[0] += h[0] * quiet; k[1] += h[1] * quiet; k[5] += h[2] * quiet; k[2] -= kick * quiet; return camOf(k); }
const SW = () => st(4, 5.6); // here the world turns into a printed page
// one fall: the eye goes to the middle of the hole, through it on the bar line, and settles in front of the next pad
function fallCam(f, t) { const k = fallK(f, t), A = track(f.a, t), B = track(f.b, t + f.shift), eb = V.add(f.o, B.eye, f.s), x = clamp((t - f.t0) / (f.tb - f.t0)), q = smooth(0, 1, x); let e = V.mix(A.eye, eb, k);
  if (t < f.tb) { const w = clamp((A.eye[2] - e[2]) / (A.eye[2] - f.zh)); e[0] = lerp(A.eye[0], HOLE[0], w); e[1] = lerp(A.eye[1], HOLE[1], w); } else { const r = (k - f.kp) / (1 - f.kp); e[0] = lerp(HOLE[0], eb[0], r); e[1] = lerp(HOLE[1], eb[1], r); }
  const rl = Math.sin(Math.PI * clamp((t - f.t0) / (f.tb - f.t0 + 0.25))) * (f.a ? 8 : -8), P = V.norm(V.sub(V.add(f.o, B.at, f.s), e)), g = smooth(0, 0.6, x); // keep looking at the pad inside
  const l = look(lerp(A.yaw, Math.atan2(-P[0], -P[2]) / D, g), lerp(A.pitch, Math.asin(-P[1]) / D, g), lerp(A.roll, B.roll, q) + rl);
  return { ...A, ...l, eye: e, fd: Math.max(0.3, e[2] - f.o[2] - 0.1 * f.s), ap: lerp(0.008, 0.012, q) }; }
// which world the lens is in, and where
function view(t) { // [world, lens, time in that world]
  const loop = falls[3]; if (t < LAND) return [3, fallCam(loop, t + DUR), t + DUR];
  if (t >= SW()) return [3, t > loop.t0 ? fallCam(loop, t) : track(3, t), t];
  const w = t < falls[0].tb ? 0 : t < falls[1].tb ? 1 : 2, f = falls[w], g = w ? falls[w - 1] : loop, tg = w ? t : t + DUR;
  if (f && t > f.t0) return [w, fallCam(f, t), t];
  if (tg < g.tb + 0.9) { const c = inner(fallCam(g, tg), g), h = smooth(g.tb + 0.1, g.tb + 0.8, tg); return [w, rack({ ...c, ap: lerp(c.ap, 0.020, h) }, w, t), t]; }
  return [w, rack(track(w, t), w, t), t]; }
// when a hole has opened, the focus goes to the pad inside
function rack(c, w, t) { const f = falls[w]; if (!f || w === 3) return c; const o0 = w === 0 ? burst() + 0.12 : st(3, 7), k = smooth(o0, o0 + 0.28, t); return { ...c, fd: lerp(c.fd, c.eye[2] - f.o[2] - 0.1 * f.s, k), ap: lerp(c.ap, 0.008, k) }; }
const roll = (c, deg) => { const a = Math.cos(deg * D), b = Math.sin(deg * D); return { ...c, R: V.add(V.mul(c.R, a), c.U, b), U: V.add(V.mul(c.U, a), c.R, -b) }; };

// ---------- the flock ----------
let birds = [];
function makeBirds() {
  const R = (i, k) => hashOf(i + 1, k + 11), B = burst(), tb = st(1, 0); birds = [];
  // drawn on the page: a loose flock, heads up, none exactly alike [x, y, width, turn]
  const spots = [[-0.35, -0.145, 0.25, 26], [0.02, -0.105, 0.22, -6], [0.35, -0.135, 0.25, -30], [-0.405, -0.47, 0.19, 36], [0.405, -0.43, 0.19, -34], [-0.41, -1.13, 0.19, 24], [0.41, -1.10, 0.19, -22], [-0.33, -1.385, 0.26, 32], [0.01, -1.415, 0.22, -8], [0.34, -1.38, 0.26, -26]], leave = [5, 4, 6, 4, 4, 4, 4, 6, 5, 7]; let c = 0;
  spots.forEach(([x, y, w, rot], i) => { const core = Math.abs(y - HOLE[1]) < 0.5; birds.push({ kind: 'pigeon', i, x, y, w: w * 1.0, fly: 1.62, rot: rot * D, t: core ? B + 0.006 * c++ : st(0, leave[i]), core, end: B + 1.35, th: Math.atan2(y - HOLE[1], x || 0.01) + (R(i, 2) - 0.5) * 0.5, om: 1.7 + 1.2 * R(i, 3), rad: 0.58 + 0.20 * R(i, 4), hz: 0.40 + 0.80 * R(i, 5), f: 3.4 + 1.5 * R(i, 6), ph: 6.28 * R(i, 7), rEnd: 0.22 + 0.09 * R(i, 8), stamp: -9 }); });
  // a second handful that was cut out behind them, so the wreath is full
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + 0.4, r = 0.17; birds.push({ kind: 'pigeon', i: i + 20, x: r * Math.cos(a), y: HOLE[1] + r * 1.28 * Math.sin(a), w: 0.30 + 0.14 * R(i, 31), rot: a - 1.57, hidden: true, core: true, t: B + 0.02 + 0.012 * i, end: B + 1.35, th: a, om: 1.5 + 1.4 * R(i, 33), rad: 0.60 + 0.30 * R(i, 34), hz: 0.45 + 1.15 * R(i, 35), f: 3.5 + 1.6 * R(i, 36), ph: 6.28 * R(i, 37), rEnd: 0.21 + 0.10 * R(i, 38), stamp: 99 }); } }
function birdPos(b, t) { const u = t - b.t, z0 = 0.13, away = Math.max(0, u - 0.30), r0 = Math.hypot(b.x - HOLE[0], (b.y - HOLE[1]) / 1.28); // out of the hole, once round it, and away
  const r = lerp(r0, b.rad, 1 - Math.exp(-u * 7)) + 1.15 * away ** 1.35, th = b.th + b.om * u * (0.35 + 0.65 * smooth(0, 0.7, u)), z = z0 + 0.01 + b.hz * (1 - Math.exp(-u * 5.5)) + 0.95 * away; return [HOLE[0] + r * Math.cos(th), HOLE[1] + r * Math.sin(th) * 1.28, z]; }
function birdMat(b, t) { const u = t - b.t; if (u < 0 && b.kind === 'page') return null; const flat = u <= 0; const scaleEnd = 1;
  if (b.kind === 'pigeon' && flat) { const c = Math.cos(b.rot), s = Math.sin(b.rot); return { m: basis([c, s, 0], [-s, c, 0], [0, 0, 1], [b.x, b.y, thick(0, t) + 0.0035]), flap: [0, 0, b.w, b.w * 0.75], curl: [0, 0], flat }; }
  if (t > b.end) return null; const p = birdPos(b, t), q = birdPos(b, t + 0.02), p0 = birdPos(b, Math.max(b.t, t - 0.03)); let f = V.norm(V.sub(q, p)); const ac = V.sub(V.add(q, p0), V.mul(p, 2)); const inw = V.norm([HOLE[0] - p[0], HOLE[1] - p[1], 0]); let up = V.norm(V.add(V.add([0, 0.12, 0.85], inw, 0.55), [Math.sin(b.ph) * 0.25, Math.cos(b.ph * 2) * 0.25, 0]));
  let X = V.norm(V.cross(f, up)), Z = V.cross(X, f); let P = p; if (b.kind === 'pigeon') { const k = smooth(0, 0.16, u), c = Math.cos(b.rot), s = Math.sin(b.rot); P = V.mix([b.x, b.y, thick(0, b.t) + 0.0035], p, smooth(0, 0.09, u)); X = V.norm(V.mix([c, s, 0], X, k)); f = V.norm(V.mix([-s, c, 0], f, k)); Z = V.norm(V.cross(X, f)); f = V.cross(Z, X); }
  const g = smooth(0, 0.12, u), w = 2 * Math.PI * b.f, a = u * w + b.ph * (b.kind === 'page' ? 1 : 0) - 0.6, amp = b.kind === 'page' ? 0.62 : 0.78; const sz = b.w * scaleEnd * (b.kind === 'pigeon' ? 1 + ((b.fly ?? 1.24) - 1) * g : 1), h = b.kind === 'page' ? sz * 1.5 : sz * 0.75;
  return { m: basis(X, f, Z, P), flap: [g * (0.30 + amp * Math.sin(a)), g * (-0.35 - 1.15 * Math.sin(a - 0.95)) * 0.9 / sz * 0.5, sz, h], curl: [0, g * 0.35 * Math.sin(a - 0.6)], flat: false }; }

// ---------- drawing ----------
function headTexture(e, t) { // the big, living drawing: rendered new for each frame
  const p = e.page, slot = p.slot, y = -yawOf(p, e, t) * D, seed = Math.floor(t * 7.5) * 1.7; const g = G.head.ink(G.big[slot], undefined, { yaw: y, pitch: 0.05 + 0.05 * Math.sin(y * 2), freq: p.freq, fine: 0.62, seed, gaze: 0.12 * Math.sin(y) }); G.big[slot].mips();
  const b = G.blur; G.pBlur.use(); gl.disable(gl.BLEND); b[0].bind(); G.pBlur.set({ x: g.texs[0], d: [0.82 / 512, 0], first: 1 }); fullscreen(); G.hgt[slot].bind(); G.pBlur.set({ x: b[0].tex, d: [0, 0.82 / 512], first: 0 }); fullscreen(); }
const NOHOLE = [0, 0, 0, 0], ID = tr(0, 0, 0);
const seedOf = (p) => (p.birds || p.flaps ? 5 : p.seed);
function pageU(p, t, e) { const small = p.head && !p.big, h = holeOf(p, t), hd = headAt(p, e, t), room = p.world !== undefined; return { ...(room ? { uWorld: p.world === 'live' ? G.world : G.rooms[p.world] } : {}), uKind: room ? 1 : 0, uSeed: p.seed % 61, uC1: p.c1, uC2: p.c2, uMis: p.mis, uWordA: 1, uHead: hd ? [hd.cx, hd.cy, hd.half, 1] : [0, 0, 1, 0], uPose: small ? ((Math.round(yawOf(p, e, t) / 15) % 24) + 24) % 24 : 0, uBig: p.big ? 1 : 0, uHeadB: p.big ? G.big[p.slot] : G.big[0], uHgt: p.big ? G.hgt[p.slot] : G.hgt[0], uFlat: p.big ? 0.80 : 0, uHoleF: h ? [HOLE[0], HOLE[1], h, seedOf(p)] : NOHOLE, uHole: NOHOLE, uPics: 0, uPaperK: 1, uSpec: p.world === 'live' ? G.lit : 1, uRag: [p.seed % 61, 0, 0], uMix: 0, uGeo: 0, uRel: [0, 0, 1, 0] }; }
const plain = (p) => ({ uKind: 0, uSeed: p.seed % 61, uC1: p.c1, uC2: p.c2, uMis: p.mis, uWordA: 0, uHead: [0, 0, 1, 0], uPose: 0, uBig: 0, uHeadB: G.big[0], uHgt: G.hgt[0], uFlat: 0, uHoleF: NOHOLE, uHole: NOHOLE, uPics: 0, uPaperK: 1, uSpec: 1, uRag: [p.seed % 61, 0, 0], uMix: 0, uGeo: 0, uRel: [0, 0, 1, 0], uSim: G.sim[7], uF: 0, uMir: 1 });
function list(w, t) { // everything of one world at one moment
  const E = worlds[w], out = [], T = thick(w, t), sol = [];
  const sheet = (e, z, dy = 0, clip = 99) => { const tau = (t - e.t) * e.rate, f = Math.max(0, (tau + PRE) * HZ); if (f >= FR - 1) return; const p = e.page, u = pageU(p, t, e), pre = -HANDS[e.h].pre; if (p.amt) { const a = p.amt(t) * (1 - smooth(pre * 0.8, -0.01, tau)), hd = headAt(p, e, t); u.uRel = [hd.cx, hd.cy, hd.half, Math.max(0, a) * hd.half * 0.62]; }
    out.push({ g: p.amt ? 'fine' : 'page', clip, u: { ...u, uSim: G.sim[e.h], uF: f, uMir: e.m, uM: tr(0, dy, z), uRag: [p.seed % 61, t > e.t - 0.06 ? 1 : 0, 0] } }); };
  // sheets in the air, the one being pulled, and the first one that lies still
  let still = null, torn = -1; for (let i = 0; i < E.length; i++) { const e = E[i], tau = (t - e.t) * e.rate; if (e.t <= t) torn = i; if (tau >= POST) continue; const moving = tau > -HANDS[e.h].pre; if (tau > (HANDS[e.h].cut ?? POST)) continue; sheet(e, T - (moving ? 0 : 0.0015)); if (!moving) { still = e.page; break; } }
  if (!still && E.last) { still = E.last; out.push({ g: 'page', u: { ...pageU(still, t), uSim: G.sim[7], uF: 0, uMir: 1, uM: tr(0, 0, T - 0.0015), ...(still.birds ? { uMix: 1, uB: tr(0, -0.75, T), uFlap: [0, 0, 1, 1.5], uCurl: [0, 0] } : {}), ...(still.amt ? { uRel: [still.head.cx, still.head.cy, still.head.half, still.amt(t) * still.head.half * 0.62] } : {}) } }); if (still.amt) out[out.length - 1].g = 'fine'; }
  // stubs under the strip
  for (let q = 0; q < 2 && torn - q >= 0; q++) { const e = E[torn - q]; out.push({ g: 'page', u: { ...pageU(e.page, t, e), uRel: [0, 0, 1, 0], uHoleF: NOHOLE, uSim: G.sim[e.h], uF: 0, uMir: e.m, uM: tr(0, 0, T + 0.004 + 0.003 * q), uRag: [e.page.seed % 61, 2, -0.006 * q] } }); }
  // crumbs from the perforation
  for (let i = Math.max(0, torn - 7); i <= torn; i++) { const e = E[i], u = t - e.t; if (u > 1.1 || u < 0) continue; const n = [0, 1, 2, 3, 7].includes(e.h) ? 9 : 3; for (let c = 0; c < n; c++) { const h = (k) => hashOf(e.page.seed, c, k), g = Math.exp(-1.6 * u), v = (1 - g) / 1.6; const P = [(h(1) - 0.5) * 0.98 + (h(2) - 0.5) * 1.5 * v, -0.02 + (0.3 + 1.1 * h(3)) * v - 3.4 * u * u * (0.7 + 0.3 * g), T + 0.02 + (0.4 + 1.9 * h(4)) * v]; const a = h(5) * 6 + u * (9 + 16 * h(6)), b = h(7) * 6 + u * 13 * (h(8) - 0.5) * 2, s = 0.012 + 0.026 * h(9) ** 2; const X = [Math.cos(a), Math.sin(a), 0], Z = V.norm([-Math.sin(a) * Math.sin(b), Math.cos(a) * Math.sin(b), Math.cos(b)]); out.push({ g: 'crumb', u: { ...plain(e.page), uKind: 6, uMix: 1, uB: basis(X, V.cross(Z, X), Z, P), uFlap: [0.35, 0, s, s * (0.5 + h(10))], uCurl: [0, 0] } }); } }
  const boxT = T, boxY = 0, clip = 99;
  // the hole, the torn layers round it, and the room behind
  const crater = (hr, hs, base, z) => { const L = 5, step = Math.min(0.062, 0.024 / hr); let r = hr; for (let k = 1; k <= L; k++) { r = hr * (1 - step * k) - 0.002; out.push({ g: 'page', u: { ...base, uMix: 1, uFlap: [0, 0, 1, 1.5], uCurl: [0, 0], uB: tr(0, -0.75, z - 0.004 - 0.0105 * k), uSeed: k * 7, uWordA: 1, uC1: [INK.black, INK.red, INK.green][k % 3], uPaperK: 1 - 0.055 * k, uMis: [0.004 * k, -0.005 * k, 0.003], uHoleF: [HOLE[0] + 0.012 * Math.sin(k * 3 + hs), HOLE[1] + 0.012 * Math.cos(k * 5 + hs), r, hs + k * 0.42], uM: tr(0, 0, z - 0.004 - 0.0105 * k) } }); }
    out.push({ g: 'page', portal: true, u: { ...base, uKind: 3, uHoleF: [HOLE[0], HOLE[1], r, hs + 2], uM: tr(0, 0, z - 0.064) } }); };
  const scraps = (k, p, z, n = 34) => { for (let c = 0; c < n; c++) { const h = (q) => hashOf(c + 71, q), a = h(1) * 6.283, v = (1 - Math.exp(-2.2 * k)) / 2.2, R0 = HR * (0.3 + 0.7 * h(2)), sp = 1.0 + 3.4 * h(3), s = 0.018 + 0.070 * h(4) ** 2; const P = [HOLE[0] + Math.cos(a) * (R0 + sp * v), HOLE[1] + Math.sin(a) * (R0 + sp * v) * 1.2 - 2.0 * k * k, z + (0.8 + 3.0 * h(5)) * v]; const q = h(6) * 6 + k * (6 + 18 * h(7)), b = h(8) * 6 + k * 15 * (h(9) - 0.5) * 2, X = [Math.cos(q), Math.sin(q), 0], Z = V.norm([-Math.sin(q) * Math.sin(b), Math.cos(q) * Math.sin(b), Math.cos(b)]); out.push({ g: 'crumb', u: { ...p, uKind: 6, uMix: 1, uPad: ID, uB: basis(X, V.cross(Z, X), Z, P), uFlap: [0.5, 0, s, s * (0.5 + h(10))], uCurl: [0, 0] } }); } };
  const hr = still ? holeOf(still, t) : 0; if (hr > 0) { const hs = seedOf(still); crater(hr, hs, plain(still), T);
    const k1 = t - E[E.length - 1]?.t; if (w === 1 && still === E.last && k1 > 0) out.push({ g: 'pet', u: { ...pageU(still, t), uKind: 4, uGeo: 1, uHole: [HOLE[0], HOLE[1], hr, hs], uHoleF: NOHOLE, uPet: [11, 2.05 * outBack(clamp(k1 / 0.22), 1.6), 0.5 * Math.exp(-k1 * 3.4) + 0.05, k1 * 17], uM: tr(0, 0, T), uSim: G.sim[7], uF: 0, uMir: 1 } }); }
  if (w === 3 && t >= tear3()) { // the wall was paper too
    const k = t - tear3(), p = plain(E[0].page), open = 2.15 * outBack(clamp(k / 0.15), 1.9); crater(HR, 9, { ...p, uPad: ID }, 0.002); out.push({ g: 'pet', u: { ...p, uPad: ID, uKind: 4, uGeo: 1, uHole: [HOLE[0], HOLE[1], HR, 9], uPet: [11, open, 0.9 * Math.exp(-k * 3.4) + 0.07, k * 19], uM: tr(0, 0, 0.003) } });
    scraps(k, p, 0.03); }
  if (w === 0) { const B = burst(), u0 = plain(E.last); if (t >= B && t < B + 1.5) scraps(t - B, u0, T, 60); if (t >= B) { const k = t - B, open = 2.15 * outBack(clamp(k / 0.17), 1.9); out.push({ g: 'pet', u: { ...pageU(E.last, t), uKind: 4, uGeo: 1, uHole: [HOLE[0], HOLE[1], HR, 5], uHoleF: NOHOLE, uPet: [11, open, 0.9 * Math.exp(-k * 3.4) + 0.07, k * 19], uM: tr(0, 0, T), uSim: G.sim[7], uF: 0, uMir: 1 } }); }
    const t1 = G.tf + G.sh, tw = t1 + (t - t1) * 0.35; // a shorter exposure for the birds, so they stay ink on paper
    for (const b of birds) { const x = birdMat(b, tw), bu = { ...u0, uKind: 2, uHead: [0, 0, 1, 1], uC2: INK.black, uMix: 1, uRag: [b.i, 0, 0], uSeed: b.i }; if (b.kind === 'pigeon' && !b.hidden && t < b.t) { const a = clamp((t - b.stamp) / 0.03); if (a > 0) out.push({ g: 'bird', noShadow: true, u: { ...bu, uPics: 1, uB: x.m, uFlap: x.flap, uCurl: x.curl } }); continue; }
      if (b.kind === 'pigeon' && !b.core && t >= b.t) { const y = birdMat(b, b.t); y.m[14] = T + 0.0022; out.push({ g: 'bird', noShadow: true, u: { ...bu, uPics: 2, uB: y.m, uFlap: y.flap, uCurl: y.curl } }); }
      if (!x || tw < b.t) continue; if (b.kind === 'pigeon') out.push({ g: 'bird', u: { ...bu, uPad: ID, uB: x.m, uFlap: x.flap, uCurl: x.curl } }); else out.push({ g: 'page', u: { ...pageU(b.page, 0), uMix: 1, uB: x.m, uFlap: x.flap, uCurl: x.curl, uSim: G.sim[7], uF: 0, uMir: 1, uPad: ID, uRag: [b.i % 61, 1, 0] } }); } }
  if (w === 3) { const x = lastBird(G.tf + G.sh + (t - G.tf - G.sh) * 0.4); if (x) out.push({ g: 'bird', u: { ...plain(E[0].page), uKind: 2, uHead: [0, 0, 1, 1], uC2: INK.black, uMix: 1, uRag: [3, 0, 0], uSeed: 3, uPad: ID, uB: x.m, uFlap: x.flap, uCurl: x.curl } }); }
  // solids
  if (T > 0.0035) sol.push({ mat: 1, c: [0, -0.75 + boxY, (boxT - 0.004) / 2], h: [0.499, 0.749, (boxT - 0.004) / 2], r: 0.0008, hole: hr > 0 ? [HOLE[0], HOLE[1], hr * 1.02, 0] : NOHOLE, clip });
  sol.push({ mat: 0, c: [0, 0.030, 0.088], h: [0.528, 0.043, 0.090], r: 0.011 }, { mat: 0, c: [0, 0.088, 0.052], h: [0.062, 0.048, 0.007], r: 0.006 }, { mat: 2, c: [0, 0.098, 0.070], h: [0.021, 0.021, 0.013], r: 0.012 });
  return { paper: out, solid: sol, pad: swing(w, t) }; }
// the pad hangs on one nail: every pull makes it swing and knock against the wall. When it is only the strip, it swings longer
function swing(w, t) { const E = worlds[w]; let a = 0, b = 0; for (const e of E) { const u = t - e.t + 0.03; if (u < 0 || u > 2.4) continue; const last = e.page.lastPage, heavy = [0, 1, 2, 3, 7].includes(e.h), A = last ? 0.050 : heavy ? 0.013 : 0.0065, d = last ? 2.6 : 7, f = last ? 1.75 : 3.1; a += -e.m * A * Math.exp(-d * u) * Math.sin(6.2832 * f * u); b += (last ? 0.03 : heavy ? 0.020 : 0.009) * Math.exp(-9 * u) * Math.abs(Math.sin(6.2832 * 2.6 * u)); }
  if (w === 3 && t >= tear3()) { const u = t - tear3(); a += 0.030 * Math.exp(-4 * u) * Math.sin(6.2832 * 2.4 * u); b += 0.05 * Math.exp(-6 * u) * Math.abs(Math.sin(6.2832 * 2.0 * u)); }
  if (w === 0 && t >= burst()) { const u = t - burst(); a += 0.016 * Math.exp(-5 * u) * Math.sin(6.2832 * 2.6 * u); b += 0.035 * Math.exp(-7 * u) * Math.abs(Math.sin(6.2832 * 2.2 * u)); }
  const c = Math.cos(a), s = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), N0 = [0, 0.098, 0]; const X = [c, s, 0], Y = [-s * cb, c * cb, -sb], Z = V.cross(X, Y); const R = basis(X, Y, Z, [0, 0, 0]); return mmul(mmul(tr(...N0), R), tr(0, -N0[1], 0)); }
// one pigeon comes back over the bare wall
function lastBird(t) { const t0 = st(7, 0.5), t1 = st(7, 10), v = (t - t0) / (t1 - t0); if (v <= 0 || v >= 1) return null; const at = (v) => [lerp(1.25, -1.35, v) + 0.10 * Math.sin(v * 5), -1.10 + 1.05 * v + 0.16 * Math.sin(v * Math.PI), 0.50 + 0.22 * Math.sin(v * 3)]; const p = at(v), f = V.norm(V.sub(at(v + 0.02), p)); const X = V.norm(V.cross(f, V.norm([-0.25, 0.25, 0.9]))), Z = V.cross(X, f), a = (t - t0) * 6.2832 * 3.4; return { m: basis(X, f, Z, p), flap: [0.26 + 0.72 * Math.sin(a), (-0.35 - 1.15 * Math.sin(a - 0.95)) * 1.0, 0.46, 0.345], curl: [0, 0.3 * Math.sin(a - 0.6)] }; }
// the last run: the sun crosses the wall once a beat. Days go by, every page is today
function lightAt(w, t) { const li = LIGHTS[w]; if (w !== 3 || t < st(5, 12) || t > st(6, 8)) return { ...li, day: 0 }; const x = (t - st(5, 12)) / (st(6, 8) - st(5, 12)) * 3, a0 = Math.atan2(li.L[1], li.L[0]) / D, r = Math.hypot(li.L[0], li.L[1]); let a = x < 1 ? lerp(a0, 9, x ** 1.25) : x < 2 ? lerp(171, 9, x - 1) : lerp(171, a0, outCubic(clamp((x - 2) * 1.15))); const h = Math.min(a, 180 - a), k = smooth(4, 34, h), low = 1 - smooth(8, 46, h), base = smooth(4, 34, 180 - a0); const g = lerp(0.42, 1, k) / lerp(0.42, 1, base);
  const L = V.norm([Math.cos(a * D) * r, Math.sin(a * D) * r, li.L[2]]); const lw = 1 - smooth(8, 46, 180 - a0), c = [1, 1 - 0.30 * (low - lw), 1 - 0.55 * (low - lw)]; return { L, key: li.key.map((q, i) => q * g * c[i]), day: 1 }; }
const lookAtLight = (L, c, e, zf) => { const F = V.mul(L, -1), R = V.norm(V.cross(F, Math.abs(L[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), U = V.cross(R, F); const v = viewOf(R, U, F, V.add(c, L, zf / 2)); return mmul(new Float32Array([1 / e, 0, 0, 0, 0, 1 / e, 0, 0, 0, 0, -2 / zf, 0, 0, 0, -1, 1]), v); };
const vdc = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
function drawAll(pp, ps, L, base, sbase) { pp.use().set(base); for (const d of L.paper) { if (pp === G.pShadow && (d.noShadow || d.portal)) continue; pp.set({ uPad: L.pad, ...d.u, uClip: d.clip ?? 99 }); G.mesh[d.g].draw(); } ps.use().set({ ...sbase, uPad: L.pad }); for (const s of L.solid) { ps.set({ uC: s.c, uH: s.h, uR: s.r, uMat: s.mat, uHoleF: s.hole ?? [0, 0, 0, 0], uClipY: s.clip ?? 99 }); G.mesh.box.draw(); } }
function render(w, cam, dst, t, k, depth = 0, opt = {}) { // one world, one sample
  const L = list(w, t), f = falls[w], portal = L.paper.some((x) => x.portal); if (portal && f && depth < 2 && !(G.next && w === 3)) { G.sh += f.shift; render(f.b, inner(cam, f), G.inner[depth], t + f.shift, k, depth + 1); G.sh -= f.shift; }
  const li = lightAt(w, t), j1 = Math.sqrt((k + 0.5) / N) * 0.020, ja = k * 2.39996; const lt = V.norm(V.add(V.add(li.L, V.norm(V.cross(li.L, [0, 1, 0])), j1 * Math.cos(ja)), V.norm(V.cross(li.L, [1, 0, 0])), j1 * Math.sin(ja)));
  const u1 = (k + 0.5) / N, u2 = vdc(k + 1, 2), r = Math.sqrt(u1), z = Math.sqrt(1 - u1 * 0.96); const la = V.norm([r * Math.cos(u2 * 6.28318), r * Math.sin(u2 * 6.28318), z]); const c0 = [0, -0.78, 0.35]; const MK = lookAtLight(lt, c0, 1.95, 9), MA = lookAtLight(la, c0, 1.7, 9);
  const warm = clamp(0.5 + 0.5 * V.dot(la, li.L)); const dome = V.mix([0.23, 0.27, 0.33], [0.62, 0.50, 0.37], warm);
  gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthFunc(gl.LEQUAL);
  const stat = { uGrid: [OX - 1, OY - 1, FR], uBird: G.bird };
  for (const [m, M] of [[G.shK, MK], [G.shA, MA]]) { m.bind(); gl.clear(gl.DEPTH_BUFFER_BIT); drawAll(G.pShadow, G.pSolidS, L, { ...stat, uVP: M, uMix: 0 }, { uVP: M }); }
  // lens: a point on the aperture and a point in the pixel
  const ar = Math.sqrt((k + 0.5) / N) * cam.ap, aa = k * 2.39996 + 0.7, dx = ar * Math.cos(aa), dy = ar * Math.sin(aa), px = (vdc(k + 1, 2) - 0.5) * 1.3, py = (vdc(k + 1, 3) - 0.5) * 1.3; const ty = cam.tan * (opt.ky ?? 1), tx = (cam.tan * W / H) * (opt.kx ?? 1); const eye = V.add(V.add(cam.eye, cam.R, dx), cam.U, dy), zn = 0.03, zf = 60;
  const P = new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, -dx / (cam.fd * tx) + px * 2 / dst.w, -dy / (cam.fd * ty) + py * 2 / dst.h, -(zf + zn) / (zf - zn), -1, 0, 0, -2 * zf * zn / (zf - zn), 0]); const VP = mmul(P, viewOf(cam.R, cam.U, cam.F, eye));
  dst.bind(); gl.clearColor(0, 0, 0, G.next && w === 3 ? 0 : 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const fd = 0.055; const lit = { uShK: G.shK, uShA: G.shA, uMK: MK, uMA: MA, uL: lt, uLA: la, uKey: li.key, uDome: dome, uFloor: [0.050, 0.042, 0.036], uEye: eye, uGobo: li.day ? [0, -90, Math.PI / 2, 0.16] : [0.98, -1.72, Math.PI - 0.62, 0.16] };
  const pale = w === 3 ? 1 : 0; G.pWall.use().set({ uVP: VP, ...lit, uTex: G.wall, uWord: G.word, uTitle: G.title, uCol: WALLS[w], uC1: INK.red, uC2: INK.black, uPale: pale, uTit: w === 3 && t > st(6, 11) ? 1 : 0, uHoleF: w === 3 && t >= tear3() ? [HOLE[0], HOLE[1], HR, 9] : NOHOLE }); G.mesh.quad.draw();
  const ir = [0, 1, 2].map((i) => li.key[i] * li.L[2] + [0.56, 0.50, 0.46][i]);
  drawAll(G.pPaper, G.pSolid, L, { ...stat, uVP: VP, ...lit, uPaper: PAPER, uWord: G.word, uPap: G.pap, uHeadA: G.small, uWorld: dst === G.world ? G.pap : G.world, uIn: G.inner[Math.min(depth, 1)], uNext: G.next && w === 3 ? 1 : 0, uWorldM: [1, 1, 0, 0], uIrr: ir, uRes: [dst.w, dst.h] }, { uVP: VP, ...lit, uPaper: PAPER }); }

// Behind the last wall hangs the first calendar again, or, in a join of several films (pieces/sep-mix), whatever `set.behind`
// shows: a canvas for loop time t, asked for from the last tear on.
let behind = null;
const film = { async init({ canvas, song, dur, W: w, H: h, fps, set }) { behind = set.behind || null;
  W = w; H = h; S = song; DUR = dur; OPEN = 0.441 / fps; const lo = h < 900; // a small picture: smaller plates, fewer looks at the rooms behind
  setGL(canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false })); for (const e of ['EXT_color_buffer_float', 'OES_texture_float_linear', 'EXT_float_blend']) gl.getExtension(e);
  await Promise.all([document.fonts.load('900 100px Vazirmatn', 'امروز'), document.fonts.load('600 100px "Barlow Condensed"', 'EMROOZ'), document.fonts.load('400 100px "Space Mono"', 'S(EP)')]);
  G.head = makeHead(); G.pPaper = prog(SH.PAPER_V, SH.PAPER_F, 'paper'); G.pShadow = prog(SH.PAPER_V, SH.PAPER_SH, 'paper shadow'); G.pWall = prog(SH.WALL_V, SH.WALL_F, 'wall'); G.pSolid = prog(SH.SOLID_V, SH.SOLID_F, 'solid'); G.pSolidS = prog(SH.SOLID_V, SH.SOLID_SH, 'solid shadow'); G.pBlur = prog(FSV, SH.BLUR, 'blur'); G.pBright = prog(FSV, SH.BRIGHT, 'bright'); G.pPost = prog(FSV, SH.POST, 'post'); G.pCopy = prog(FSV, 'in vec2 v; out vec4 o; uniform sampler2D x; uniform float k; void main(){ o=vec4(texture(x,v).rgb*k,1.); }', 'copy'); G.pCopyA = prog(FSV, 'in vec2 v; out vec4 o; uniform sampler2D x; uniform float k; void main(){ o=texture(x,v)*k; }', 'copy with alpha');
  // still materials
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); G.wall = target(lo ? 1024 : 2048, lo ? 1024 : 2048, 'rgba8', { mip: true }); G.wall.bind(); prog(FSV, SH.WALLTEX, 'walltex').use(); fullscreen(); G.wall.mips(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT); aniso(gl.TEXTURE_2D);
  G.pap = target(1024, 1024, 'rgba8', { mip: true, wrap: true }); G.pap.bind(); prog(FSV, SH.PAPTEX, 'paptex').use(); fullscreen(); G.pap.mips(); aniso(gl.TEXTURE_2D);
  G.word = canvasTex(art.word(1440, 1056)); G.title = canvasTex(art.title(1376, 688)); G.bird = canvasTex(art.pigeon());
  G.small = target(lo ? 384 : 768, lo ? 384 : 768, 'rgba8', { mip: true, layers: 24 }); for (let k = 0; k < 24; k++) G.head.ink(G.small, k, { yaw: -k * 15 * D, pitch: 0.05 + 0.05 * Math.sin(-k * 30 * D), freq: 32, seed: k * 1.37, fine: 0.72 }); G.small.mips(); aniso(gl.TEXTURE_2D_ARRAY);
  G.big = [0, 1, 2, 3].map(() => target(lo ? 540 : 1080, lo ? 540 : 1080, 'rgba8', { mip: true })); G.hgt = [0, 1, 2, 3].map(() => target(512, 512, 'r16f')); G.blur = [target(512, 512, 'r16f')];
  G.shK = shadowMap(2048); G.shA = shadowMap(1024); G.samp = target(W, H, 'rgba16f', { depth: true }); G.acc = target(W, H, 'rgba16f'); G.inner = [0, 1].map(() => target(W, H, 'rgba16f', { depth: true })); G.world = target(W, Math.round(W * 1.5), 'rgba16f', { depth: true }); G.hal = [0, 1].map(() => target(W / 4 | 0, H / 4 | 0, 'rgba16f'));
  G.mesh = { page: grid(OX - 1, OY - 1), fine: grid(150, 225), pet: grid(216, 14), bird: grid(24, 10), crumb: grid(2, 1), quad: grid(1, 1), box: roundBox(5) };
  G.sim = HANDS.map((hd) => { const d = bake(hd), tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA32F, OX, OY, FR); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, OX, OY, FR, gl.RGBA, gl.FLOAT, d); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); return { tex, target: gl.TEXTURE_2D_ARRAY }; });
  G.tf = G.sh = 0; worlds = score(); falls = []; falls = makeFalls(); makeBirds(); let s = 0; for (const e of worlds[1]) if (e.page.big) e.page.slot = s++ % 3; worlds[0].last.slot = 3;
    G.rooms = [0.70, 0.80, 0.90, 0.975].map((f, i) => { const T = target(G.world.w, G.world.h, 'rgba16f'), n0 = N; T.bind(); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); N = lo ? 6 : 40; const cam = camOf([0, -0.75, 0.75 / (f * TAN), 0, 0, 0, 0.13]); for (let k = 0; k < N; k++) { render(4 + i, cam, G.world, 0, k, 1, { kx: H / W / 1.5 }); T.bind(); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); G.pCopy.use().set({ x: G.world, k: 1 / N }); fullscreen(); gl.disable(gl.BLEND); } N = n0; return T; }); },
  async frame(t, i, looks, open) {
    t = Math.min(t, DUR - 1e-4); G.tf = t; G.next = behind && t >= tear3() - 0.02 ? 1 : 0;
    if (G.next) { const c = await behind(t); G.beyond ??= target(c.width, c.height, 'rgba8'); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.beyond.tex ?? G.beyond); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); } N = t < st(1, 0) + 0.1 || t > DUR - 0.4 ? Math.round(looks * 1.6) : looks; G.lit = smooth(SW(), SW() + 0.5, t);
    for (const e of worlds[1]) if (e.page.big && t > e.page.from && t < e.page.to) headTexture(e, t);
    const t00 = t > DUR / 2 ? t - DUR : t; if (t00 > -0.7 && t00 < st(1, 0) + 0.1) headTexture({ page: worlds[0].last, t: 99 }, t00);
    G.acc.bind(); gl.clearColor(0, 0, 0, G.next ? 0 : 1); gl.clear(gl.COLOR_BUFFER_BIT);
    for (let k = 0; k < N; k++) { const ts = t + (vdc(k + 1, 5) - 0.5) * OPEN * open, [w, cam, tw] = view(ts); G.sh = tw - ts;
      if (w === 3 && tw === ts && ts < worlds[3][0].t + 1.6) { const c = track(2, Math.min(ts, 99)); render(2, c, G.world, ts, k, 1, { kx: 1 / (1.462 * W / H), ky: 1.5 / 1.462 }); }
      render(w, cam, G.samp, tw, k); G.acc.bind(); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); (G.next ? G.pCopyA : G.pCopy).use().set({ x: G.samp, k: 1 / N }); fullscreen(); gl.disable(gl.BLEND); }
    G.pBright.use(); G.hal[0].bind(); G.pBright.set({ x: G.acc, d: [5 / W, 0], th: 1.25 }); fullscreen(); G.hal[1].bind(); G.pBright.set({ x: G.hal[0], d: [0, 5 / H], th: 0 }); fullscreen();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); G.pPost.use().set({ x: G.acc, hal: G.hal[1], nx: G.next ? G.beyond : G.pap, useN: G.next ? 1 : 0, fr: i, ex: 0.56, res: W, px: [1 / W, 1 / H] }); fullscreen(); gl.finish(); } };
function roundBox(m) { const a = [], b = [], ix = [], rows = [], cols = []; for (let s = 1; s >= -1; s -= 2) for (let i = 0; i <= m; i++) rows.push([s > 0 ? i / m * Math.PI / 2 : Math.PI / 2 + i / m * Math.PI / 2, s]); for (let q = 0; q < 4; q++) for (let i = 0; i <= m; i++) cols.push([(q + i / m) * Math.PI / 2, q]); const sx = [1, -1, -1, 1], sz = [1, 1, -1, -1];
  for (const [th, sy] of rows) for (const [ph, q] of cols) { a.push(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)); b.push(sx[q], sy, sz[q]); } const n = cols.length; const caps = (r, s) => { const c = a.length / 3; a.push(0, s, 0); b.push(0, s, 0); for (let i = 0; i < n; i++) ix.push(c, r * n + i, r * n + (i + 1) % n); };
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const p = j * n + i, q = j * n + (i + 1) % n; ix.push(p, p + n, q, q, p + n, q + n); } caps(0, 1); caps(rows.length - 1, -1); return mesh([[new Float32Array(a), 3], [new Float32Array(b), 3]], new Uint32Array(ix)); }
scene({ idle: 1, live: 3, init: (x) => film.init(x), frame: (t, i, n, open) => film.frame(t, i, n, open) });
})();
