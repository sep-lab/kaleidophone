// What stands still in the picture is painted once, when the page opens: clouds, roofs with antennas, the coat.
// Outlines come from a 2D canvas, wool and folds and light from the graphics chip. No picture is loaded.

// clouds: a slow swell and, on it, puffs. A puff is a noise folded at zero, so its valleys are sharp and its hills round
const CLOUD_GLSL = `out vec4 o; uniform vec2 uRes; ${CHIP_NOISE}
void main() {
  vec2 p = gl_FragCoord.xy * 2700.0 / uRes; float puff = 0.0, a = 1.0;
  for (int k = 0; k < 6; k++) { puff += a * (1.0 - abs(wave(p / (vec2(1, 0.75) * 150.0 / exp2(float(k))) + 0.71 * float(k), 320 + k, 18 << k)) * 1.25); a *= 0.52; }
  o = vec4(0.62 * chipNoise(p, 300.0, 3, 3, 0.55, 0.62, 2700.0) + 0.52 * (puff - 0.60) / 0.80, 0, 0, 1);
}`;
// how far every point inside a shape is from its edge, in units of the world (Felzenszwalb and Huttenlocher)
function edgeDistance(inside, w, h, unit) {
  const INF = 1e9, d = new Float32Array(w * h), n = Math.max(w, h), f = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1);
  for (let i = 0; i < d.length; i++) d[i] = inside[i] >= 1 ? INF : Math.max(0, inside[i] - 0.5) ** 2;   // half-covered points know where in them the edge is
  const pass = (at, step, count) => {
    for (let i = 0; i < count; i++) f[i] = d[at + i * step];
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < count; q++) {
      let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1);
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < count; q++) { while (z[k + 1] < q) k++; d[at + q * step] = Math.min(INF, (q - v[k]) ** 2 + f[v[k]]); }
  };
  for (let x = 0; x < w; x++) pass(x, w, h);
  for (let y = 0; y < h; y++) pass(y * w, 1, w);
  for (let i = 0; i < d.length; i++) d[i] = Math.sqrt(d[i]) * unit;
  return d;
}
// a list of numbers in rows, blurred both ways
function softly(a, w, h, width) {
  const n = Math.ceil(width * 3), g = []; let sum = 0; for (let i = -n; i <= n; i++) { g.push(Math.exp(-0.5 * (i / width) ** 2)); sum += g[i + n]; }
  const pass = (from, step, count, rows, next) => { const to = new Float32Array(from.length); for (let r = 0; r < rows; r++) for (let i = 0; i < count; i++) { let s = 0; for (let k = -n; k <= n; k++) s += g[k + n] * from[r * next + clamp(i + k, 0, count - 1) * step]; to[r * next + i * step] = s / sum; } return to; };
  return pass(pass(a, 1, w, h, w), w, h, w, 1);
}
// a smooth line through points, drawn finely (natural cubic spline over the length of the way)
function throughPoints(P, count) {
  const t = [0]; for (let i = 1; i < P.length; i++) t.push(t[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const n = P.length, solve = a => {
    const m = new Array(n).fill(0), l = new Array(n).fill(1), u = new Array(n).fill(0), y = new Array(n).fill(0);
    for (let i = 1; i < n - 1; i++) { const h0 = t[i] - t[i - 1], h1 = t[i + 1] - t[i]; l[i] = 2 * (t[i + 1] - t[i - 1]) - h0 * u[i - 1]; u[i] = h1 / l[i]; y[i] = (3 * ((a[i + 1] - a[i]) / h1 - (a[i] - a[i - 1]) / h0) - h0 * y[i - 1]) / l[i]; }
    for (let i = n - 2; i > 0; i--) m[i] = y[i] - u[i] * m[i + 1];
    return s => { let i = 0; while (i < n - 2 && s > t[i + 1]) i++; const h = t[i + 1] - t[i], x = s - t[i]; return a[i] + ((a[i + 1] - a[i]) / h - h * (m[i + 1] + 2 * m[i]) / 3) * x + m[i] * x * x + (m[i + 1] - m[i]) / (3 * h) * x ** 3; };
  };
  const X = solve(P.map(p => p[0])), Y = solve(P.map(p => p[1])), out = [];
  for (let i = 0; i < count; i++) { const s = t[n - 1] * i / (count - 1); out.push([X(s), Y(s)]); }
  return out;
}
const range = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));

// The coat, seen from behind, its collar up. World x -60 to 1140, y 1000 to 2200.
const COAT_SLOPE = `out vec4 o; uniform sampler2D uShape; uniform vec2 uRes; uniform float uWhat; ${CHIP_NOISE}
float puffed(float d, float D) { float k = 1.0 - clamp(d / D, 0.0, 1.0); return sqrt(clamp(1.0 - k * k, 0.0, 1.0)) * D; }
vec2 shape(vec2 uv) {   // whole numbers of light need no steps: read by hand, in full precision
  vec2 p = uv * vec2(textureSize(uShape, 0)) - 0.5, f = fract(p); ivec2 i = ivec2(floor(p)), last = textureSize(uShape, 0) - 1;
  #define AT(x, y) texelFetch(uShape, clamp(i + ivec2(x, y), ivec2(0), last), 0).rg
  return mix(mix(AT(0, 0), AT(1, 0), f.x), mix(AT(0, 1), AT(1, 1), f.x), f.y);
}
// how high the wool stands: the back in x, the collar in y
vec2 height(vec2 uv) {
  vec2 q = uv * 1500.0, P = uv * 1200.0 + vec2(-60, 1000), s = shape(uv); float X = P.x, Y = P.y;
  float wx = chipNoise(q, 475.0, 31, 2, 0.5, 1.0) * 26.0, wy = chipNoise(q, 475.0, 32, 2, 0.5, 1.0) * 30.0, F = 0.0;
  const float f[72] = float[72](250.,1520.,1.05,230.,20.,15., 300.,1650.,1.25,300.,24.,18., 835.,1525.,2.10,230.,20.,15., 790.,1660.,1.92,310.,24.,17., 420.,1760.,1.45,330.,26.,14., 665.,1780.,1.68,330.,26.,14.,
    180.,1700.,1.42,330.,18.,16., 905.,1710.,1.72,330.,18.,16., 395.,1330.,.42,130.,17.,8., 690.,1330.,2.72,130.,17.,8., 235.,1400.,.95,120.,15.,10., 850.,1400.,2.2,120.,15.,10.);
  for (int i = 0; i < 12; i++) for (int k = 0; k < 2; k++) {
    float x0 = f[i*6] + (k == 0 ? 0.0 : f[i*6+4] * 1.5), w = f[i*6+4] * (k == 0 ? 1.0 : 0.8), c = cos(f[i*6+2]), n = sin(f[i*6+2]), u = (X + wx - x0) * c + (Y + wy - f[i*6+1]) * n, v = -(X + wx - x0) * n + (Y + wy - f[i*6+1]) * c, l = u / f[i*6+3];
    F += (k == 0 ? 1.0 : -0.7) * f[i*6+5] * exp(-(v / w) * (v / w)) * exp(-l * l * l * l);
  }
  float drape = chipNoise(q, 150.0, 33, 3, 0.5, 4.5) * smoothstep(1300.0, 1800.0, Y) * 7.0 + chipNoise(q, 87.5, 34, 3, 0.5, 1.0) * 2.6;
  float mid = X - 540.0 - 6.0 * sin(Y / 170.0), g = smoothstep(1225.0, 1260.0, Y), seam = -9.0 * exp(-(mid / 3.2) * (mid / 3.2)) * g + 4.0 * exp(-(mid / 13.0) * (mid / 13.0)) * g, arm = 0.0;
  for (int k = 0; k < 2; k++) { float xa = X - 540.0 - (k == 0 ? -1.0 : 1.0) * (322.0 + 0.045 * clamp(Y - 1500.0, 0.0, 999.0) + 5.0 * sin(Y / 90.0)); arm += (-26.0 * exp(-abs(xa / 11.0)) + 9.0 * exp(-(xa / 42.0) * (xa / 42.0))) * smoothstep(1440.0, 1560.0, Y); }
  float back = X / 430.0 - 540.0 / 430.0, neck = (X - 540.0) / 165.0, hem = (Y - (1215.0 - 30.0 * pow(abs((X - 540.0) / 150.0), 1.8))) / 2.5;
  return vec2(puffed(s.x, 185.0) * 1.05 + F * 0.8 + arm + drape + seam - back * back * 40.0, puffed(s.y, 30.0) * 0.95 + 62.0 * clamp(1.0 - neck * neck, 0.0, 1.0) + chipNoise(q, 75.0, 35, 2, 0.5, 1.0) * 2.2 - 3.0 * exp(-hem * hem));
}
float weave(vec2 uv) { vec2 q = uv * 1500.0; return sin((uv.x + uv.y) * 2325.0) * 0.5 + chipNoise(q, 3.25, 36, 2, 0.5, 1.0) * 0.9 + chipNoise(q, 11.25, 37, 2, 0.5, 1.0) * 0.4; }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, e = 1.0 / uRes; float unit = 2400.0 * e.x;
  if (uWhat < 0.5) { vec2 x = height(uv + vec2(e.x, 0)) - height(uv - vec2(e.x, 0)), y = height(uv + vec2(0, e.y)) - height(uv - vec2(0, e.y)); o = vec4(x.x, y.x, x.y, y.y) / unit; }
  else o = vec4(vec2(weave(uv + vec2(e.x, 0)) - weave(uv - vec2(e.x, 0)), weave(uv + vec2(0, e.y)) - weave(uv - vec2(0, e.y))) * 0.20 / unit, weave(uv), chipNoise(uv * 1500.0, 300.0, 38, 3, 0.5, 1.0));
}`;
const COAT_LIGHT = `out vec4 o; uniform sampler2D uSlope, uWeave, uMask; uniform vec2 uRes;
vec3 shade(vec2 slope, float occ, float weave, float patchy) {
  vec3 N = normalize(vec3(-slope, 1.0)); float sun = clamp(dot(N, vec3(-0.52, -0.60, -0.61)) + 0.03, 0.0, 1.0), wrap = pow(clamp(dot(N, vec3(-0.50, -0.70, 0.35)) * 0.62 + 0.38, 0.0, 1.0), 1.4), sky = 0.5 - 0.5 * N.y;
  vec3 wool = vec3(0.66, 0.150, 0.030) * (1.0 + 0.05 * weave) * (1.0 + 0.10 * patchy);
  return wool * (vec3(0.168, 0.2268, 0.3024) * (0.30 + 0.95 * sky) + vec3(0.0756, 0.0648, 0.0504) * (1.0 - sky) + vec3(1.0, 0.86, 0.66) * 0.52 * wrap) * occ + vec3(1.0, 0.62, 0.34) * sun * 1.65 * (0.25 + wool);
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, P = uv * 1200.0 + vec2(-60, 1000); vec4 s = texture(uSlope, uv), w = texture(uWeave, uv), m = texture(uMask, uv);
  float side = abs(P.x - 540.0), occ = 1.0 - 0.55 * exp(-clamp(P.y - (1222.0 - 26.0 * pow(side / 150.0, 1.8)), 0.0, 999.0) / 26.0) * (side < 170.0 ? 1.0 : 0.0) * exp(-clamp(side - 120.0, 0.0, 99.0) / 22.0), k = m.g;
  o = vec4(shade(s.xy + w.xy, occ, w.z, w.w) * m.r * (1.0 - k) + shade(s.zw + w.xy, 0.62 + 0.38 * smoothstep(1120.0, 1200.0, P.y), w.z, w.w) * k, m.r * (1.0 - k) + k);
}`;
function paintCoat(size) {
  const right = throughPoints([[0, 1196], [96, 1190], [150, 1207], [230, 1238], [312, 1282], [368, 1345], [402, 1450], [428, 1620], [452, 1850], [478, 2240]], 400);
  const body = [...right.map(([x, y]) => [540 - x * 1.02, y + 6 * clamp(x / 300, 0, 1)]).reverse(), ...right.map(([x, y]) => [540 + x + (x > 120 ? 8 : 0), y])];
  const th = range(-1, 1, 120), collar = [...th.map(a => [540 + a * (104 + 4 * Math.abs(a)), 1093 + 22 * (1 - Math.abs(a) ** 2.2) - 10 * a]), ...th.map(a => -a).map(a => [540 + a * (150 + 6 * a * a), 1232 - 26 * Math.abs(a) ** 1.8])];
  const fill = (points, n) => {
    const c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.beginPath();
    points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x + 60) / 1200 * n, (y - 1000) / 1200 * n)); g.closePath(); g.fill();
    const d = g.getImageData(0, 0, n, n).data, o = new Float32Array(n * n); for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3] / 255; return o;
  };
  const both = (a, b, n, full) => { const d = new Float32Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = a[i]; d[i * 4 + 1] = b[i]; } return chipFloats(d, n, n, { exact: full }); };
  const n = 600, edge = points => softly(edgeDistance(fill(points, n), n, n, 1200 / n), n, n, 2.4), shape = both(edge(body), edge(collar), n, true), mask = both(fill(body, size), fill(collar, size), size, false);
  const slope = chipTarget(size, size), weave = chipTarget(size, size), a = chipTarget(size, size), b = chipTarget(size, size), raw = chipTarget(size, size), coat = chipTarget(size, size, { mips: true });
  const wool = chipProgram(COAT_SLOPE), one = size / 1500, res = [size, size];
  chipDraw(wool, slope, { uShape: shape, uRes: res, uWhat: 0 }); chipDraw(wool, weave, { uShape: shape, uRes: res, uWhat: 1 });
  chipBlur(slope, a, b, 2.0 * one);
  chipDraw(chipProgram(COAT_LIGHT), raw, { uSlope: b, uWeave: weave, uMask: mask, uRes: res });
  chipBlur(raw, a, coat, 0.875 * one); chipMips(coat);
  chipFree(slope, weave, a, b, raw, shape, mask);
  return coat;
}

// The roofs: three rows of them, further and further away, with antennas. 1500 by 900
const ROOF_GLSL = `out vec4 o; uniform sampler2D uUnder, uMask; uniform vec2 uRes; uniform vec4 uPaint; ${CHIP_NOISE}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, p = uv * vec2(1500, 900); int k = int(uPaint.w); vec4 u = texture(uUnder, uv); float a = texture(uMask, uv).a;
  float win = smoothstep(1.0, 1.9, chipNoise(p, 9.0, 60 + k, 1, 0.5, 1.0)) * smoothstep(-0.2, 1.0, chipNoise(p, 60.0, 70 + k, 2, 0.5, 1.0));
  o = vec4(uPaint.rgb * (1.0 - 0.16 * uv.y * float(k)) * (1.0 + 0.10 * win), 1) * a; o = u * (1.0 - o.a) + o;
}`;
function paintRoofs(size = 1500, seed = 5) {
  const w = size, h = Math.round(size * 0.6), r = rng(seed), between = (a, b) => a + (b - a) * r(), one = size / 1500;
  const layer = () => chipTarget(w, h, { wrap: gl.MIRRORED_REPEAT }), paint = chipProgram(ROOF_GLSL); let under = layer(); chipClear(under);
  [[0.40, 0.53, 0.60, 300, 90, 5.5, 34], [0.255, 0.36, 0.425, 372, 120, 4.2, 26], [0.135, 0.195, 0.24, 470, 120, 3.4, 17]].forEach(([red, green, blue, base, vary, blur, count], k) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.scale(one, one); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = (2 + k) / 2;
    const line = (x0, y0, x1, y1, wide) => { g.lineWidth = wide; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    for (let x = -60; x < 1560;) {
      const wide = Math.floor(between(0.6, 1.5) * 1500 / count) + 14, top = Math.floor(base - between(-0.1, 1) * vary * 0.55);
      g.fillRect(x, top, wide, 900);
      if (r() < 0.5) g.fillRect(x + wide * between(0.1, 0.6), top - 12 - 10 * k, wide * 0.22 + 6, 30 + 10 * k);
      for (let j = Math.floor(r() * 3); j > 0; j--) {
        const ax = x + wide * between(0.08, 0.92), tall = between(38, 84) * (0.55 + 0.32 * k), q = 0.62 + 0.3 * k, l = between(26, 40) * q * (r() < 0.5 ? -1 : 1), y = top - tall + 4 * q;
        line(ax, top, ax, top - tall, (2 + k) / 2); line(ax - l * 0.3, y, ax + l, y, (1 + k) / 2);
        for (const u of range(-0.28, 0.98, 7)) line(ax + l * u, y - (9.5 - 3.2 * u) * q, ax + l * u, y + (9.5 - 3.2 * u) * q, (1 + k) / 2);
      }
      if (r() < 0.22) { g.beginPath(); g.ellipse(x + wide * between(0.2, 0.8), top - 9, 17 + 5 * k, 9 + 3 * k, -0.61, 0, TAU); g.fill(); }
      x += wide - 2;
    }
    const sharp = chipPicture(c), a = chipTarget(w, h, { format: gl.RGBA8 }), b = chipTarget(w, h, { format: gl.RGBA8 }), over = layer(); chipBlur(sharp, a, b, blur * one);
    chipDraw(paint, over, { uUnder: under, uMask: b, uRes: [w, h], uPaint: [red, green, blue, k] });
    chipFree(sharp, a, b, under); under = over;
  });
  return under;
}
function paintClouds(size) { const t = chipTarget(size, size, { wrap: gl.REPEAT, wrapY: gl.MIRRORED_REPEAT }); chipDraw(chipProgram(CLOUD_GLSL), t, { uRes: [size, size] }); return t; }
