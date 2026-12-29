// The world, one ray per pixel and look: four balls, a wet floor and one round lamp. Each look also takes
// another point of the lamp, so the shadows are soft for the same price as the sharp ones.
const WORLD_GLSL = `
out vec4 light;
uniform vec2 uRes, uPixel, uLens, uOnLamp;
uniform vec3 uEye, uRight, uUp, uFwd, uLamp, uLampLight;
uniform float uFocus, uLook;
uniform vec4 uBall[4];     // where it is, and how tall it stands (1: round, less: squashed)
uniform vec4 uRing[4];     // the light that runs out over the floor from a landing: x, z, radius, strength
const float R = 0.42, LAMP_R = 0.8, INF = 1e9;

// the same noise on every graphics chip: whole-number hashing, no sin()
uint pcg(uint v) { uint s = v * 747796405u + 2891336453u, w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float hash2(ivec2 p) { return float(pcg(uint(p.x) + pcg(uint(p.y)))) / 4294967295.0; }
float noise(vec2 p) {
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + ivec2(1, 0)), f.x), mix(hash2(i + ivec2(0, 1)), hash2(i + ivec2(1, 1)), f.x), f.y);
}
vec3 paint(int k) { return k == 0 ? vec3(0.95, 0.24, 0.07) : k == 1 ? vec3(0.93, 0.86, 0.70) : k == 2 ? vec3(0.02, 0.36, 0.38) : vec3(0.98, 0.62, 0.06); }

// the nearest thing on a ray: its distance; which ball (-1: the floor, -2: nothing); its normal
float hit(vec3 o, vec3 d, out int id, out vec3 n) {
  float t = INF; id = -2; n = vec3(0, 1, 0);
  if (d.y < 0.0) { t = -o.y / d.y; id = -1; }
  for (int k = 0; k < 4; k++) {
    // a squashed ball is a round one in a space of its own
    vec3 s = vec3(1.0 / sqrt(uBall[k].w), uBall[k].w, 1.0 / sqrt(uBall[k].w)) * R, a = (o - uBall[k].xyz) / s, b = d / s;
    float q = dot(b, b), h = dot(a, b), w = h * h - q * (dot(a, a) - 1.0);
    if (w < 0.0) continue;
    float u = (-h - sqrt(w)) / q;
    if (u > 1e-3 && u < t) { t = u; id = k; n = normalize((a + b * u) / s); }
  }
  return t;
}
// what a ray that hits nothing sees: a dark room, and the lamp, far brighter than white
vec3 room(vec3 o, vec3 d) {
  vec3 dir = normalize(vec3(0, 1.2, 0) - uLamp); float t = dot(uLamp - o, dir) / dot(d, dir);
  if (t > 0.0 && length(o + d * t - uLamp) < LAMP_R) return uLampLight * 0.55;
  return mix(vec3(0.030, 0.045, 0.060), vec3(0.004, 0.006, 0.010), smoothstep(-0.1, 0.7, d.y));
}
void main() {
  vec2 p = (gl_FragCoord.xy + uPixel - 0.5 * uRes) / uRes.x;
  vec3 aim = uEye + (uFwd * 1.32 + uRight * p.x + uUp * p.y) * uFocus / 1.32;
  vec3 o = uEye + uRight * uLens.x + uUp * uLens.y, d = normalize(aim - o), sum = vec3(0), through = vec3(1);
  float grain = hash2(ivec2(gl_FragCoord.xy) + ivec2(uLook * 7919.0, uLook * 104729.0));
  for (int bounce = 0; bounce < 3; bounce++) {
    int id; vec3 n; float t = hit(o, d, id, n);
    if (id == -2) { sum += through * room(o, d); break; }
    vec3 q = o + d * t, side = normalize(cross(uLamp, vec3(0, 0, 1)));
    float turn = 6.2831853 * grain;                      // the lamp's points, turned per pixel: noise, not four edges
    vec2 e = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * uOnLamp * LAMP_R;
    vec3 to = uLamp + side * e.x + vec3(0, 0, 1) * e.y - q; float far = length(to); to /= far;
    int s; vec3 m; float blocked = hit(q + n * 2e-3, to, s, m), lit = blocked < far ? 0.0 : max(dot(n, to), 0.0) / (far * far);
    vec3 colour, own = vec3(0); float shine;
    if (id < 0) {
      float wet = smoothstep(0.35, 0.7, noise(q.xz * 1.3 + 3.0));
      colour = mix(vec3(0.085, 0.082, 0.080), vec3(0.035, 0.037, 0.040), wet); shine = mix(0.03, 0.22, wet);
      n = normalize(vec3((noise(q.xz * 23.0) - 0.5) * 0.05 * (1.0 - wet), 1.0, (noise(q.zx * 23.0 + 7.0) - 0.5) * 0.05 * (1.0 - wet)));
      for (int k = 0; k < 4; k++) { float r = (length(q.xz - uRing[k].xy) - uRing[k].z) / 0.07; own += paint(k) * uRing[k].w * exp(-r * r); }
    } else { colour = paint(id); shine = 0.05; }
    // under a ball it is dark whatever the lamp does
    float open = 1.0; if (id < 0) for (int k = 0; k < 4; k++) { vec3 b = uBall[k].xyz - q; open *= 1.0 - 0.85 * R * R * R / pow(max(length(b), R), 3.0) * b.y / max(length(b), R); }
    float f = shine + (1.0 - shine) * pow(1.0 - max(dot(n, -d), 0.0), 5.0);
    sum += through * ((1.0 - f) * colour * (uLampLight * lit * 0.62 + vec3(0.05, 0.065, 0.085) * open) + own);
    through *= f; o = q + n * 2e-3; d = reflect(d, n);
    if (max(through.r, max(through.g, through.b)) < 0.01) break;
  }
  // a pixel gone wrong on one chip must not spread through the bloom (never isnan(): it is slow on a Mac)
  light = vec4(clamp(sum, 0.0, 60.0), 1.0);
}`;
// a blur in one direction; the first pass keeps only what is brighter than white
const BLUR_GLSL = `
out vec4 light; uniform sampler2D uFrom; uniform vec2 uStep, uSize; uniform float uOver;
void main() {
  vec3 s = vec3(0); float w = 0.0;
  for (int i = -6; i <= 6; i++) {
    vec3 c = texture(uFrom, (gl_FragCoord.xy + uStep * float(i)) / uSize).rgb;
    float g = exp(-float(i * i) / 14.0), most = max(max(c.r, c.g), max(c.b, 1e-4));
    s += g * c * max(most - uOver, 0.0) / most; w += g;                              // its colour stays what it was
  }
  light = vec4(s / w, 1);
}`;
// the finish: the looks divided, bloom, a tone curve, grain seeded with the frame's number
const FINISH_GLSL = `
out vec4 colour; uniform sampler2D uSum, uBloom; uniform vec2 uRes; uniform float uLooks, uFrame;
uint pcg(uint v) { uint s = v * 747796405u + 2891336453u, w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 c = (texture(uSum, uv).rgb + 0.9 * texture(uBloom, uv).rgb) / uLooks * (1.0 - 0.45 * dot(uv - 0.5, uv - 0.5));
  c = clamp(c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
  float grain = float(pcg(uint(gl_FragCoord.x) + pcg(uint(gl_FragCoord.y) + pcg(uint(uFrame))))) / 4294967295.0 - 0.5;
  colour = vec4(pow(c, vec3(1.0 / 2.2)) + grain * 0.035, 1);
}`;
