// The world of PAKHSH: a man whose head is a dandelion, in an orange coat, over the roofs. He speaks, and what he says
// flies away. This file draws one picture of it; 90_main.js says what happens when.
const SKY_GLSL = `out vec4 o; uniform sampler2D uCloud, uVoice; uniform vec2 uRes, uHead; uniform vec4 uCam; uniform float uDrift, uWipe, uBack, uRise;
float ss(float a, float b, float x) { return smoothstep(a, b, x); }
void main() {
  // the picture is 1920 units high, whatever its shape; y down
  vec2 q = vec2((gl_FragCoord.x - 0.5 * uRes.x) * 1920.0 / uRes.y, (0.5 * uRes.y - gl_FragCoord.y) * 1920.0 / uRes.y);
  float z = uCam.x, zz = pow(z, 0.42), v; vec2 off = vec2((uCam.y - 540.0) * 0.22, (uCam.z - 960.0) * 0.42), p = q / zz + off, h = q - uHead; v = p.y;
  float far = length(h * vec2(1.0, 1.04)) / pow(z, 0.6), loud = texelFetch(uVoice, ivec2(min(int(far / 980.0 * 100.0 + 0.5), 511), 0), 0).r;
  float ring = (loud - 0.45) * exp(-far / 1900.0) * ss(90.0, 330.0, far) * (1.0 - uBack) * uRise; vec2 way = far > 1.0 ? normalize(h) : vec2(0); p += 26.0 * ring * way;
  #define CLOUD(d) texture(uCloud, ((p + d) * vec2(0.92, 1.02) + vec2(1350.0 + uDrift, 1420.0)) / 2700.0).r
  float band = 0.55 * exp(-pow((v - 430.0) / 330.0, 2.0)) + 0.22 * exp(-pow((v + 700.0) / 300.0, 2.0)) - 0.50 * exp(-pow(far / 470.0, 2.0)) - 0.16;
  #define DEEP(a) ss(0.05, 1.55, (a) + band * 1.55 + ring * 2.1)
  float a = CLOUD(vec2(0)), wipe = 1.0 - (1.0 - ss(uWipe - 420.0, uWipe + 20.0, far + 60.0 * a)) * (1.0 - uBack); wipe = 0.05 + 0.95 * wipe;
  float c = DEEP(a) * wipe, c2 = DEEP(CLOUD(vec2(-26, -34))), c3 = DEEP(CLOUD(vec2(-60, -74))), li = exp(-1.15 * c2 - 0.9 * c3), y = clamp((v + 960.0) / 1920.0, 0.0, 1.0);
  const vec3 top = vec3(0.030, 0.150, 0.375), mid = vec3(0.105, 0.335, 0.565), low = vec3(0.47, 0.66, 0.74);
  vec3 blue = y < 0.5 ? top + (mid - top) * pow(y / 0.5, 0.9) : mid + (low - mid) * pow((y - 0.5) / 0.5, 1.25);
  vec3 sun = exp(-length(q + vec2(740.0, 1080.0)) / 480.0) * vec3(0.60, 0.516, 0.36);
  vec3 cloud = vec3(1.02, 0.98, 0.90) * (0.30 + 0.86 * li) + vec3(0.30, 0.40, 0.54) * 0.52 * (1.0 - li);
  o = vec4(blue * (1.0 - c * 0.93) + cloud * c * 0.93 + sun, 1);
}`;
const TOGETHER_GLSL = `out vec4 o; uniform sampler2D uSky, uRoofs, uCoat, uBack, uSolid, uFront; uniform vec2 uRes, uShift; uniform vec4 uRoofsAt, uCoatAt;
vec4 soft(sampler2D s, vec2 uv) {   // a small picture made large without steps (bicubic from four looks)
  vec2 size = vec2(textureSize(s, 0)), p = uv * size - 0.5, i = floor(p), f = p - i, f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3, a = w0 + w1, b = w2 + w3;
  vec2 u0 = (i - 0.5 + w1 / a) / size, u1 = (i + 1.5 + w3 / b) / size;
  return a.y * (a.x * texture(s, u0) + b.x * texture(s, vec2(u1.x, u0.y))) + b.y * (a.x * texture(s, vec2(u0.x, u1.y)) + b.x * texture(s, u1));
}
${HAIR_OVER}
vec4 flat_(sampler2D s, vec4 at, vec2 p, bool wide) { vec2 u = (p - at.xy) / at.zw; if (u.y < 0.0 || u.y > 1.0 || (!wide && (u.x < 0.0 || u.x > 1.0))) return vec4(0); return texture(s, u); }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y); vec3 c = soft(uSky, uv).rgb;
  vec4 r = flat_(uRoofs, uRoofsAt, p, true); if (p.y > uRoofsAt.y + uRoofsAt.w) r = texture(uRoofs, vec2((p.x - uRoofsAt.x) / uRoofsAt.z, 0.999));
  c = c * (1.0 - r.a) + r.rgb;
  c = hairOver(c, texture(uBack, uv), 1.0); c = hairOver(c, texture(uSolid, uv), 1.9);
  vec4 k = flat_(uCoat, uCoatAt, p, false); c = c * (1.0 - k.a) + k.rgb;
  o = vec4(hairOver(c, texture(uFront, uv), 1.0), 1);
}`;
// the bare ball the seeds sat on, with a pit for each of them. A line's worth of light and density, like all the rest
const BALL_VERTEX = `uniform vec4 uBall; uniform vec2 uRes; out vec2 vN; void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; vN = c * 1.12; vec2 p = uBall.xy + vN * uBall.z; gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0, 1); }`;
const BALL_FRAGMENT = `in vec2 vN; out vec4 light; uniform sampler2D uSeats; uniform vec3 uSun, uSunLight, uSkyLight; uniform vec4 uBall;
void main() {
  float q = dot(vN, vN); if (q > 1.2) discard; vec3 n = vec3(vN, sqrt(max(0.0, 1.0 - q))); float pit = 0.0;
  for (int i = 0; i < ${SEAT}; i++) { float c = dot(texelFetch(uSeats, ivec2(i, 0), 0).xyz, n); pit = max(pit, clamp((c - 0.985) / 0.00675, 0.0, 1.0)); }
  float lm = max(0.0, n.x * uSun.x + n.y * uSun.y + n.z * 0.15), up = 0.5 - 0.5 * vN.y, al = 1.0 - 0.62 * pit; vec3 c = vec3(0.62, 0.60, 0.42) * al * (uSkyLight * (0.4 + 0.6 * up) + uSunLight * lm * 0.9);
  float edge = 1.4 / uBall.z, cover = 4.0 * (1.0 - smoothstep(1.0 - edge, 1.0 + edge, sqrt(q))); light = vec4(c * cover, cover);
}`;
const BLUR_GLSL = `out vec4 o; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uWidth, uOver;
void main() { vec2 size = vec2(textureSize(uFrom, 0)), uv = gl_FragCoord.xy; vec3 s = vec3(0); float w = 0.0, d = max(1.0, uWidth / 5.0);
  for (int i = -13; i <= 13; i++) { float x = float(i) * d, g = exp(-0.5 * x * x / (uWidth * uWidth)); s += g * max(texture(uFrom, (uv + uStep * x) / size).rgb - uOver, 0.0); w += g; } o = vec4(s / w, 1); }`;
const SMALLER_GLSL = `out vec4 o; uniform sampler2D uFrom; uniform vec2 uRes; uniform float uLooks; void main() { vec2 e = 1.0 / vec2(textureSize(uFrom, 0)), uv = gl_FragCoord.xy / uRes; vec3 s = vec3(0); for (int i = 0; i < 4; i++) s += max(texture(uFrom, uv + e * (vec2(i & 1, i >> 1) * 2.0 - 1.0)).rgb / uLooks - 0.85, 0.0); o = vec4(s * 0.25, 1); }`;
// developed: glow, darker corners, the small lines, a film's tone curve and its grain
const DEVELOP_GLSL = `out vec4 o; uniform sampler2D uSum, uGlow, uHalo, uWords; uniform vec2 uRes; uniform float uLooks, uFrame, uShown, uGrain;
uint pcg(uint v) { uint s = v * 747796405u + 2891336453u, w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float bell(uvec2 p) { uint h = pcg(p.x + pcg(p.y + pcg(uint(uFrame) + 9u))); return (float(h & 1023u) + float((h >> 10u) & 1023u) + float((h >> 20u) & 1023u) - 1534.5) / 512.0; }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, m = uv - 0.5; vec3 x = texture(uSum, uv).rgb / uLooks;
  if (uShown > 0.0) { vec2 t = texture(uWords, vec2(uv.x, 1.0 - uv.y)).rg; x *= 1.0 - 0.24 * uShown * min(t.g * 2.2, 1.0); x = x * (1.0 - uShown * t.r) + uShown * t.r * vec3(1.5, 1.46, 1.36); }
  x += texture(uGlow, uv).rgb * 0.10 + texture(uHalo, uv).rgb * 0.10; x *= 1.0 - 0.40 * (m.x * m.x * 1.3 * min(1.0, uRes.x / uRes.y * 1.8) + m.y * m.y * 1.1);
  x = max(x, 0.0) * 1.06; x = clamp(x * (2.0582 * x + 0.03) / (x * (1.9926 * x + 0.59) + 0.14), 0.0, 1.0); x = pow(x, vec3(1.0 / 2.2));
  vec2 g = gl_FragCoord.xy * 0.5 * 1080.0 / min(uRes.x, 1080.0); uvec2 i = uvec2(g); vec2 f = fract(g);
  float n = mix(mix(bell(i), bell(i + uvec2(1, 0)), f.x), mix(bell(i + uvec2(0, 1)), bell(i + uvec2(1, 1)), f.x), f.y) * 0.013 + bell(uvec2(gl_FragCoord.xy) + 7000u) * 0.006;
  o = vec4(x + n * uGrain * (1.1 - x), 1);
}`;

function openWorld({ W, H, quality = 1 }) {
  const wanted = Math.min(1500, Math.round(1500 * quality / 100) * 100), P = {
    sky: chipProgram(SKY_GLSL), together: chipProgram(TOGETHER_GLSL), seed: chipProgram(HAIR_FRAGMENT, SEED_VERTEX), line: chipProgram(HAIR_FRAGMENT, HAIR_LINES), ball: chipProgram(BALL_FRAGMENT, BALL_VERTEX),
    blur: chipProgram(BLUR_GLSL), smaller: chipProgram(SMALLER_GLSL), develop: chipProgram(DEVELOP_GLSL),
  };
  const art = { cloud: paintClouds(wanted > 1000 ? 1350 : 1024), coat: paintCoat(wanted), roofs: paintRoofs(wanted) }, rows = chipRows(16), lines = chipRows(12);
  const w = { W, H, unit: H / 1920, words: null }; let T = null;
  const voices = new Float32Array(512); let voiceTex = null, seatTex = null; const strands = new Float32Array(400 * 12);
  w.resize = (nw, nh) => {
    if (T) chipFree(T.sky, T.back, T.solid, T.front, T.sum, T.small, T.a, T.b, T.c); w.W = nw; w.H = nh; w.unit = nh / 1920;
    const q = Math.max(1, Math.round(w.unit * 3)), s = [Math.ceil(nw / q), Math.ceil(nh / q)], h = [Math.ceil(nw / 4), Math.ceil(nh / 4)];
    T = { sky: chipTarget(...s), back: chipTarget(nw, nh), solid: chipTarget(nw, nh), front: chipTarget(nw, nh), sum: chipTarget(nw, nh), small: chipTarget(...h), a: chipTarget(...h), b: chipTarget(...h), c: chipTarget(...h) };
  };
  w.resize(W, H);
  // the stem, the small leaves under the head
  const strandsAt = (C, cam) => {
    const z = cam[0], X = x => w.W / 2 + (x - cam[1]) * z, Y = y => w.H / 2 + (y - cam[2]) * z, u = w.unit; let n = 0;
    const put = (x0, y0, s0, x1, y1, s1, w0, w1, r, g, b, gain) => { strands.set([X(x0), Y(y0), s0, X(x1), Y(y1), s1, w0, w1, r, g, b, gain], n++ * 12); };
    const way = range(0, 1, 26).map(k => [C[0] + (546 - C[0]) * k + 13 * Math.sin(k * 3.1), C[1] + 22 + (1170 - C[1] - 22) * k]), side = way.map((_, i) => { const a = way[Math.max(0, i - 1)], b = way[Math.min(25, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    for (let k = 0; k < 11; k++) {
      const o = (k - 5) / 5, sun = 0.10 + 0.95 * clamp(o * 0.95, 0, 1) ** 1.6, c = [1.0, 1.18, 0.52].map((v, i) => 0.30 * (SKYLIGHT[i] * (0.55 + 0.35 * (1 - Math.abs(o))) + SUNLIGHT[i] * sun * 0.8) * v), at = i => { const hw = (9.6 + 2.2 * i / 25) * o; return [way[i][0] + side[i][0] * hw, way[i][1] + side[i][1] * hw]; }, s = 0.9 * z + 0.2 * u;
      for (let i = 0; i < 25; i++) { const a = at(i), b = at(i + 1); put(a[0], a[1], s, b[0], b[1], s, 3.2 * z, 3.2 * z, ...c, 1); }
    }
    for (let k = 0; k < 13; k++) {
      const a = TAU * k / 13 + 0.2, ca = Math.cos(a), sa = Math.sin(a), len = 62 * (0.85 + 0.3 * ((k * 7) % 5) / 5), g = 0.62 + (ca < 0 ? 0.38 : 0) + (sa > 0 ? 0.15 : 0), at = i => { const s = i / 5; return [C[0] + ca * (26 + 34 * s - 10 * s * s), C[1] + 20 + len * (s * 0.35 + 0.65 * s * s) + 6 * sa]; };
      for (let i = 0; i < 5; i++) { const p = at(i), q = at(i + 1), wide = (8.5 * (1 - (i / 5) ** 2) + 0.8) * z; put(p[0], p[1], z, q[0], q[1], 0.8 * z, wide, wide * 0.8, 0.20 * g, 0.33 * g, 0.115 * g, 1.6); }
    }
    return n;
  };
  // one look at the world. cam: [zoom, x, y] in units of the world; v: { t, seeds, now, voice, sway, drift, wipe, back, rise }: rise and back
  // let the rings of his voice come into the clouds and go out of them again, 0 to 1
  w.look = (cam, v) => {
    const u = w.unit, z = cam[0] * u, px = [z, cam[1], cam[2]], centre = w.W / 2 / u;
    for (let i = 0; i < 512; i++) voices[i] = v.voice(v.t - i / 100); voiceTex = chipFloats(voices, 512, 1, { into: voiceTex });
    const head = [(540 - cam[1]) * cam[0], (700 - cam[2]) * cam[0]];
    chipDraw(P.sky, T.sky, { uCloud: art.cloud, uVoice: voiceTex, uRes: [T.sky.w, T.sky.h], uHead: head, uCam: [...cam, 0], uDrift: v.drift, uWipe: v.wipe, uBack: v.back || 0, uRise: v.rise ?? 1 });
    const { back, all, C } = seedsAt(v.seeds, v.t, v.now, v.voice, v.sway), size = [w.W, w.H];
    rows.fill(v.seeds.rows, all); chipAdd(true);
    const hairs = v.hairs || (cam[0] > 1.3 ? 30 : 26), parts = v.parts || 4, corners = (hairs * parts + 4) * 6, uniforms = { uRes: size, uCam: [z, cam[1], cam[2], cam[0] > 1.4 ? 120 : 60], uLens: [2200, 0.0088, 0.60 * Math.max(u, 0.7), u], uSun: SUN, uSunLight: SUNLIGHT, uSkyLight: SKYLIGHT, uCount: [hairs, parts, (cam[0] > 1.3 ? 30 : 26) / hairs] };
    chipClear(T.back); chipUse(P.seed, T.back, uniforms); rows.draw(corners, 0, back);
    chipClear(T.front); chipUse(P.seed, T.front, uniforms); rows.draw(corners, back, all - back);
    chipClear(T.solid); lines.fill(strands, strandsAt(C, px)); chipUse(P.line, T.solid, { uRes: size }); lines.draw(6, 0, 340);
    const seats = v.seeds.seatRows ??= new Float32Array(SEAT * 4); for (let i = 0; i < SEAT; i++) seats.set(v.seeds.dirs.subarray(i * 3, i * 3 + 3), i * 4); seatTex = chipFloats(seats, SEAT, 1, { into: seatTex });
    chipUse(P.ball, T.solid, { uBall: [w.W / 2 + (C[0] - cam[1]) * z, w.H / 2 + (C[1] - cam[2]) * z, 30 * z, 0], uRes: size, uSeats: seatTex, uSun: SUN, uSunLight: SUNLIGHT, uSkyLight: SKYLIGHT }); chipCorners(gl.TRIANGLE_STRIP, 4);
    const zr = cam[0] ** 0.7 * u, rx = 540 + (cam[1] - 540) * 0.8, ry = 960 + (cam[2] - 960) * 0.86;
    chipDraw(P.together, T.sum, { uSky: T.sky, uRoofs: art.roofs, uCoat: art.coat, uBack: T.back, uSolid: T.solid, uFront: T.front, uRes: size,
      uRoofsAt: [w.W / 2 + (540 - 750 - rx) * zr, w.H / 2 + (1560 - 372 - ry) * zr, 1500 * zr, 900 * zr], uCoatAt: [w.W / 2 + (-60 + v.sway[2] * 0.10 - cam[1]) * z, w.H / 2 + (1000 - 3 * v.voice(v.t) - cam[2]) * z, 1200 * z, 1200 * z] });
    chipAdd(false);
  };
  w.begin = () => chipClear(T.sum);
  w.develop = (looks, frame, shown = 0, grain = 1, target = null) => {
    const h = [T.small.w, T.small.h], u = w.unit; chipDraw(P.smaller, T.small, { uFrom: T.sum, uRes: h, uLooks: looks });
    chipDraw(P.blur, T.a, { uFrom: T.small, uStep: [1, 0], uWidth: 5 * u, uOver: 0 }); chipDraw(P.blur, T.b, { uFrom: T.a, uStep: [0, 1], uWidth: 5 * u, uOver: 0 });
    chipDraw(P.blur, T.a, { uFrom: T.small, uStep: [1, 0], uWidth: 22 * u, uOver: 0 }); chipDraw(P.blur, T.c, { uFrom: T.a, uStep: [0, 1], uWidth: 22 * u, uOver: 0 });
    w.words ??= chipFloats(new Float32Array(4), 1, 1);
    chipDraw(P.develop, target, { uSum: T.sum, uGlow: T.b, uHalo: T.c, uWords: w.words, uRes: [w.W, w.H], uLooks: looks, uFrame: frame, uShown: shown, uGrain: grain });
  };
  return w;
}
