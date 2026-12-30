// The seeds: where every one of them is. A head of them, words that take them away, a pigeon made of them, and the
// letters it leaves behind. Each flight is one formula of the time since its seed let go, so a picture needs no picture before it.
// A seed of a dandelion: its fruit, its stalk, and the hairs of its parachute, HAIRS of them in PARTS pieces each.
// An instance is where it is, which way it looks, how it is turned, how big, how open, how much sun it gets.
const SEED_VERTEX = `
layout(location = 0) in vec4 a0;   // x y z, axis x
layout(location = 1) in vec4 a1;   // axis y z, turn, size
layout(location = 2) in vec4 a2;   // open, lit, there, number
layout(location = 3) in vec4 a3;   // fruit, heart, warm, 0
uniform vec4 uCam, uLens; uniform vec3 uSun, uSunLight, uSkyLight, uCount;
${HAIR_CORNER}
float hs(uint a) { a ^= a >> 16; a *= 0x7feb352du; a ^= a >> 15; a *= 0x846ca68bu; a ^= a >> 16; return float(a >> 8) / 16777216.0; }
// uCam: zoom in pixels, middle x y, focus z.  uLens: length, blur for every unit out of focus, least blur, pixels for one of the world
void project(vec3 p, out vec2 at, out float blur, out float scale) {
  scale = uLens.x / max(uLens.x - p.z, 60.0) * uCam.x; at = uRes * 0.5 + (p.xy - uCam.yz) * scale;
  float o = uLens.y * (p.z - uCam.w) * scale; blur = sqrt(uLens.z * uLens.z + o * o);
}
void main() {
  int hairs = int(uCount.x), parts = int(uCount.y), c = gl_VertexID % 6, piece = gl_VertexID / 6;
  vec3 pos = a0.xyz, u = vec3(a0.w, a1.xy); float turn = a1.z, size = a1.w, open = a2.x, lit = a2.y, there = a2.z, fruit = a3.x; uint id = uint(a2.w);
  if (there < 0.004 || uLens.x - pos.z < 90.0) { nothing(); return; }
  vec3 t = abs(u.y) > 0.9 ? vec3(1, 0, 0) : vec3(0, 1, 0), a = normalize(cross(u, t)), b = cross(u, a);
  vec2 from, to; float s0, s1, v0, v1;
  vec3 neck = pos + u * 169.0 * size * fruit, sunny = uSunLight * lit;
  if (piece >= hairs * parts) {
    int k = piece - hairs * parts; vec3 end = pos + u * 25.0 * size * fruit;
    if (k == 3) {   // the bright heart of a small one
      if (a3.y <= 0.0) { nothing(); return; }
      project(neck, from, s0, v0); spot(c, from, sqrt(s0 * s0 + 676.0 * size * size * v0 * v0), a3.y * there, uSkyLight * 0.8 + sunny * 0.85); return;
    }
    if (fruit < 0.02) { nothing(); return; }
    project(pos, from, s0, v0); project(end, to, s1, v1); float w = 5.2 * size * v0; vec2 mid = 0.5 * (from + to); float sm = sqrt(s0 * s0 + w * w * 0.09);
    vec3 brown = vec3(0.16, 0.085, 0.04) + vec3(0.20, 0.10, 0.04) * lit;
    if (k == 0) corner(c, from, mid, sqrt(s0 * s0 + w * w * 0.05), sm, w * 0.5 * there, w * 1.5 * there, brown);
    else if (k == 1) corner(c, mid, to, sm, sqrt(s1 * s1 + w * w * 0.03), w * 1.5 * there, w * 0.35 * there, brown);
    else { vec2 n; float sn, vn; project(neck, n, sn, vn); float wb = max(size * vn, 0.5 * uLens.w); corner(c, to, n, s1, sn, wb * there, wb * 0.8 * there, uSkyLight * vec3(0.42, 0.42, 0.34) + sunny * vec3(0.50, 0.46, 0.34)); }
    return;
  }
  int f = piece / parts, m = piece % parts; uint q = id * 131u + uint(f) * 7u; float n = float(parts);
  float an = turn + 6.28318 * (float(f) + 0.55 * (hs(q) - 0.5)) / uCount.x, len = 0.84 + 0.26 * hs(q + 1u);
  vec3 d = a * cos(an) + b * sin(an);
  float along = mix(92.0, 34.0, open) * (0.86 + 0.28 * hs(q + 2u)) * size * len, out_ = mix(7.0, 78.0, open) * size * len, k0 = float(m) / n, k1 = float(m + 1) / n;
  vec3 p0 = neck + u * along * pow(k0, 1.55) + d * out_ * pow(k0, 0.93), p1 = neck + u * along * pow(k1, 1.55) + d * out_ * pow(k1, 0.93);
  project(p0, from, s0, v0); project(p1, to, s1, v1);
  float shine = dot(normalize(p1 - p0 + 1e-6), uSun); shine = 1.0 - shine * shine; float s2 = shine * shine; s2 *= s2;   // a hair shines where the sun hits it from the side
  vec3 colour = uSkyLight * (0.34 + 0.30 * lit) + sunny * (0.16 + 0.50 * shine + 0.80 * s2 * s2);
  colour *= vec3(1.0 + 0.10 * a3.z, 1.0, 1.0 - 0.16 * a3.z);
  float w = max(0.92 * size * v1, 0.40 * uLens.w) * there * uCount.z;   // fewer hairs, thicker ones
  corner(c, from, to, s0, s1, w * (1.0 - 0.55 * k0), w * (1.0 - 0.55 * k1), colour);
}`;

const SEAT = 196, HEAD = [540, 700], MOUTH = [0.72, -0.12, 0.68], SUN = [-0.52, -0.60, -0.61];
const settle = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * x * (x * (6 * x - 15) + 10); };   // softer at both ends than the lib's ease
const away = (d, m) => d[0] * m[0] + d[1] * m[1] + d[2] * m[2];
const UP = 430;                                   // how far the camera looks up in the end
const SKYSPOT = [530, 690];                       // the middle of the word on the picture
const BIRD_WAY = [[540, 1010], [660, 990], [775, 870], [765, 700], [620, 610], [300, 600], [-80, 520], [-360, 430]], BIRD_TIME = 3.9, BIRD_SIZE = 215;

function wayAt(P, u) {
  const n = P.length - 1, f = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i, p = j => P[clamp(j, 0, n)], a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
  return [0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3));
}
// directions spread evenly over a ball, but for the place where the stem is
function headSeats(n, r) {
  const all = [];
  for (let i = 0; i < n * 2; i++) { const g = i + 0.5, y = 1 - g / n, s = Math.sqrt(1 - y * y), a = Math.PI * (1 + Math.sqrt(5)) * g; if (y < 0.8) all.push([s * Math.cos(a), y, s * Math.sin(a)]); }
  const bell = () => (r() + r() + r() + r() - 2) * 1.73;
  return Array.from({ length: n }, (_, i) => { const d = all[Math.floor(i * (all.length - 1) / (n - 1))].map(x => x + bell() * 0.05), l = Math.hypot(...d); return d.map(x => x / l); });
}
// the pigeon of S(EP), the same shape as in its other five worlds: x beak, y up, z left wing
function birdPoints(n, r) {
  const make = st => {
    const l = [];
    for (let x = -0.46; x < 0.70; x += st) {
      const R = Math.max(0.165 * Math.sqrt(Math.max(0, 1 - ((x - 0.02) / 0.5) ** 2)) ** 0.8, 0.112 * Math.sqrt(Math.max(0, 1 - ((x - 0.5) / 0.135) ** 2)), x > 0.25 && x < 0.5 ? 0.096 : 0, x > 0.6 ? 0.05 * (1 - (x - 0.6) / 0.1) : 0);
      if (R <= 0.002) continue;
      const m = Math.max(1, Math.round(Math.PI * R / st)); for (const a of range(0, Math.PI, m + 1)) l.push([0, x, R * Math.sin(a) * 0.9, R * Math.cos(a)]);
    }
    for (let u = 0; u < 1.0001; u += st * 0.95) { const c = 0.40 * (1 - u ** 2.3) + 0.055, m = Math.max(1, Math.round(c / st)); for (let i = 0; i <= m; i++) for (const s of [-1, 1]) l.push([1, u, i / m, c, s]); }
    for (let q = 0.06; q < 0.46; q += st) { const m = Math.max(1, Math.round(q * 0.95 / st)); for (const a of range(-0.475, 0.475, m + 1)) l.push([2, -0.40 - q * Math.cos(a), 0.02, q * Math.sin(a) * 1.25]); }
    return l;
  };
  let st = 0.08; while (make(st).length < n) st *= 0.985;
  const l = make(st); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l.slice(0, n);
}
function birdPlace(p, beat, out) {
  if (p[0] !== 1) { out[0] = p[1]; out[1] = p[2]; out[2] = p[3]; return; }
  const u = p[1], M = 7; let y = 0.05, z = 0.10;
  for (let i = 0; i < M; i++) { const a = 0.95 * Math.sin(beat - 1.15 * (i + 0.5) / M * u) + 0.16; y += Math.sin(a) * u / M * 1.02; z += Math.cos(a) * u / M * 1.02; }
  out[0] = 0.26 + 0.13 * Math.sin(Math.PI * u * 0.85) - 0.34 * u * u - p[2] * p[3]; out[1] = y - 0.05 * p[2] * Math.cos(beat); out[2] = p[4] * z;
}

// Everything that is thrown once: who sits where, who flies how. `letters` is a list of [x, y] round the middle of the
// word, in the size of the picture; `rtl` says from which side it is written.
function makeSeeds({ letters, rtl = true, seed = 11, least = 640, wide = 1 }) {
  const r = rng(seed), n = Math.max(letters.length, least, SEAT + 60), at = Array.from({ length: n }, () => ({}));
  const shuffle = rng(seed + 3), seats = headSeats(SEAT, rng(seed + 1)), bird = birdPoints(n, rng(seed + 2)), spread = () => { const y = 2 * r() - 1, a = TAU * r(), s = Math.sqrt(1 - y * y); return [s * Math.cos(a), y, s * Math.sin(a)]; }, bell = () => (r() + r() + r() + r() - 2) * 1.73;
  const order = letters.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(shuffle() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  at.forEach((s, i) => {
    s.own = i < SEAT; s.d = s.own ? seats[i] : spread(); s.r = Array.from({ length: 8 }, r); s.ph = Array.from({ length: 6 }, () => r() * TAU);
    s.soft = [150 + 280 * r(), -330 + 260 * r(), -260 + 820 * r()]; s.softSpeed = 120 + 90 * r();             // taken by a word
    const near = r() < 0.10; s.hard = [(60 + 300 * bell()) * (near ? 1.6 : 1), -430 + 490 * r(), near ? 1000 + 650 * r() : -400 + 1020 * r()]; s.hardSpeed = 210 + 350 * r();   // taken by the loudest one
    s.late = 0.16 * r() + 0.10 * (1 - away(s.d, MOUTH)); s.bird = bird[i]; s.letter = i < order.length ? letters[order[i]] : null;
  });
  // who goes first: the side of the mouth. Thrown apart from the letters: how many points a word has depends on how a browser draws a font
  const first = rng(seed + 4), queue = at.slice(0, SEAT).map((s, i) => [-away(s.d, MOUTH) + 0.55 * first(), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  return { at, n, queue, rtl, way: BIRD_WAY.map(([x, y]) => [540 + (rtl ? 1 : -1) * wide * (x - 540), y]), rows: new Float32Array(n * 16) };
}
// when the bird has passed over x, on its way out: the moment a seed may fall into its letter
function birdPasses(S, x) {
  let best = 0, was = null, edge = S.rtl ? -1e9 : 1e9, from = 0;
  for (let i = 0; i < 140; i++) { const b = wayAt(S.way, i / 139)[0]; if (S.rtl ? b > edge : b < edge) { edge = b; from = i; } }
  for (let i = from; i < 140; i++) { const b = wayAt(S.way, i / 139)[0], t = i / 139 * BIRD_TIME; if (S.rtl ? b <= x : b >= x) { if (was === null) return t; const k = (x - was[0]) / (b - was[0]); return lerp(was[1], t, k); } was = [b, t]; best = t; }
  return best;
}

// All seeds at time t. `now` is what has happened: left[i], when seed i let go (Infinity: it sits); burst, when the
// loudest word came; bird, when the pigeon begins; home, when they come back; breathe, whether the letters swell with the voice. `voice(t)` is how loud it was at t, 0 to 1.
// Fills S.rows, those behind the coat first, and says how many they are.
function seedsAt(S, t, now, voice, sway) {
  const C = [HEAD[0] + sway[0], HEAD[1] + sway[1], 0], rot = 0.0016 * sway[0], cr = Math.cos(rot), sr = Math.sin(rot), home = now.home ?? Infinity, birdAt = now.bird ?? Infinity, o = [0, 0, 0];
  let sit = 0; for (let i = 0; i < SEAT; i++) if (now.left[i] >= t) sit++;
  let full = sit / SEAT; if (t > home) { full = 0; for (let i = 0; i < SEAT; i++) full += settle((t - home - 0.25 - S.at[i].r[6] * 0.55) / 1.15); full /= SEAT; }
  const u = (Math.min(Math.max(t, birdAt), birdAt + BIRD_TIME) - birdAt) / BIRD_TIME, flying = birdAt < Infinity && t > birdAt - 0.5;
  let a0, di = 0, wing = 0, big = 0; if (flying) { a0 = wayAt(S.way, u); const b0 = wayAt(S.way, u + 0.012); di = u < 1 ? Math.atan2(b0[1] - a0[1], b0[0] - a0[0]) : S.di || 0; S.di = di; wing = TAU * 3.1 * 0.9 * (Math.min(t, birdAt + BIRD_TIME) - birdAt); big = BIRD_SIZE * (1 + 0.12 * Math.sin(u * 3.1)); }
  const cd = Math.cos(di), sd = Math.sin(di), cp = Math.cos(1.02), sp = Math.sin(1.02), gone = S.gone ??= new Float32Array(SEAT), dirs = S.dirs ??= new Float32Array(SEAT * 3);
  const row = S.rows, back = []; let front = S.n; const put = (i, v) => row.set(v, i * 16);
  for (let i = 0; i < S.n; i++) {
    const s = S.at[i], D = s.d, d = [D[0] * cr - D[1] * sr, D[0] * sr + D[1] * cr, D[2]], left = s.own ? now.left[i] : (now.burst ?? Infinity) + s.late, tau = t - left, fl = tau > 0, q = Math.max(tau, 0), hard = left >= (now.burst ?? Infinity) - 0.01, W = hard ? s.hard : s.soft, speed = hard ? s.hardSpeed : s.softSpeed;
    const grow = t > home ? settle((t - home - 0.25 - s.r[6] * 0.55) / 1.15) : 0;
    let pos, ax, size = s.own ? 1 : 0.42 + 0.2 * s.r[1], there = s.own ? 1 : 0, fruit = 1, heart = 0;
    const breath = 8 + 15 * voice(t - 0.05 * (1 - away(d, MOUTH)) - 0.02) * (1 + 0.35 * Math.sin(s.ph[0] + t * (now.pace ?? 8))), on = [0, 1, 2].map(k => C[k] + d[k] * (28 + breath));
    if (!fl) { pos = on; ax = d; }
    else {
      const go = speed * 0.42 * (1 - Math.exp(-q / 0.42)), dr = Math.min(q, 3.4), wp = dr - 0.55 * (1 - Math.exp(-dr / 0.55)), wob = 30 * Math.min(q / 0.7, 1) * (1 + q * 0.35), w = settle(q / 1.15);
      pos = [0, 1, 2].map(k => (k < 2 ? HEAD[k] : 0) + D[k] * (36 + go) + W[k] * wp + (Math.sin(q * (1.3 + s.r[k + 1]) + s.ph[k + 1]) - Math.sin(s.ph[k + 1])) * wob); pos[1] += 9 * q ** 1.2;
      const lean = [-W[0] * 0.0011 + 0.30 * Math.sin(q * 1.7 + s.ph[4]), -1, 0.32 * Math.sin(q * 1.35 + s.ph[5]) - W[2] * 0.0004]; ax = d.map((x, k) => x * (1 - w) + lean[k] * w);
      if (!s.own) there = settle(q / 0.16);
    }
    if (flying) {
      const e1 = settle((t - birdAt + 0.15 - s.r[2] * 0.35) / 0.95); birdPlace(s.bird, wing, o);
      const x = o[0] * big, y = -(o[1] * cp - o[2] * sp) * big, z = (o[1] * sp + o[2] * cp) * big, b = [a0[0] + x * cd - y * sd, a0[1] - UP + x * sd + y * cd, 60 + z * 0.8];
      pos = pos.map((p, k) => p * (1 - e1) + b[k] * e1);
      let e2 = 0;
      if (s.letter) {
        const lx = SKYSPOT[0] + s.letter[0]; s.falls ??= Math.max(birdPasses(S, lx) - 0.30 + s.r[3] * 0.22, 1.75); e2 = settle((t - birdAt - s.falls) / 0.72);
        const hold = [lx + 2.6 * Math.sin(t * 1.6 + s.ph[1]), SKYSPOT[1] - UP + s.letter[1] + 2.6 * Math.sin(t * 1.9 + s.ph[2]), 60 + 14 * Math.sin(t * 1.2 + s.ph[3])];
        pos = pos.map((p, k) => p * (1 - e2) + hold[k] * e2); pos[1] -= 70 * Math.sin(Math.PI * e2) * (s.r[4] - 0.35);
      } else if (e1 > 0) { const lost = Math.max(0, t - birdAt - 1.9 - 1.5 * s.r[3]); pos = [pos[0] + W[0] * 0.8 * lost, pos[1] - (60 + 90 * s.r[4]) * lost, pos[2] + W[2] * 0.4 * lost]; there *= 1 - settle((lost - 2.2) / 1.4); }   // more seeds than letters need: the wind has them
      const f = Math.max(e1, e2), face = [0.35 * Math.sin(s.ph[4] + t * 0.9), -0.30 + 0.3 * Math.sin(s.ph[5] + t * 0.7), 1]; ax = ax.map((x_, k) => x_ * (1 - f) + face[k] * f);
      const small = (0.215 + 0.05 * s.r[5]) * (1 - e2) + (S.letterSize ?? 0.138) * (1 + 0.246 * s.r[5]) * e2; size = size * (1 - e1) + small * e1 * (now.breathe && e2 > 0 ? 1 + 0.30 * e2 * (voice(t - 0.0007 * Math.abs(pos[0] - SKYSPOT[0])) - 0.35) : 1); fruit *= 1 - Math.min(e1 * 1.4, 1); heart = 0.30 * e1 * (1 - e2) + 0.52 * e2;
    }
    if (grow > 0 && (fl || !s.own)) {
      const g = grow, sw = 260 * Math.sin(Math.PI * g), to = s.own ? on : [0, 1, 2].map(k => C[k] + d[k] * 20), turn = [Math.cos(s.ph[0]), Math.sin(s.ph[0]) * 0.6, Math.sin(s.ph[1])];
      pos = pos.map((p, k) => p * (1 - g) + to[k] * g + turn[k] * sw); ax = ax.map((x, k) => x * (1 - g) + d[k] * g); size = size * (1 - g) + (s.own ? 1 : 0.2) * g; fruit = fruit * (1 - g) + g; heart *= 1 - g; if (!s.own) there *= 1 - settle((g - 0.55) / 0.4); else there = Math.max(there, g);
    }
    if (S.push) { pos[0] += S.push[i * 4]; pos[1] += S.push[i * 4 + 1]; }
    const l = Math.hypot(...ax) + 1e-9; ax = ax.map(x => x / l);
    const re = [0, 1, 2].map(k => (pos[k] + ax[k] * 200 * size - C[k]) / 250), pl = away(re, SUN), rr = away(re, re), through = rr < 1.4 ? -pl + Math.sqrt(Math.max(pl * pl + 1.05 - rr, 0)) : 0, lit = Math.exp(-0.95 * Math.max(through, 0) * full);
    if (s.own) { gone[i] = fl && grow < 0.8 ? 1 : 0; dirs.set(d, i * 3); }
    const v = [pos[0], pos[1], pos[2], ax[0], ax[1], ax[2], s.ph[3] + 0.25 * Math.sin(t + s.ph[1]) * (fl ? 1 - grow : 0), size, 1, lit, there, i + 1, fruit, heart, s.r[7], 0];
    if (pos[2] + ax[2] * 150 * size > -10) put(--front, v); else { back.push(1); put(back.length - 1, v); }
  }
  return { back: back.length, all: S.n, C };
}
