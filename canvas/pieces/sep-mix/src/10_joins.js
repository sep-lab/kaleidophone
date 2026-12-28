// The four joins and the five words: what is laid over two finished pictures, or five. Everything is in linear light and
// in pixels of a 1080 x 1920 picture, y down.
const JOIN_VS = `#version 300 es
out vec2 v; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); v = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const JOIN_FS = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D a, b, c, d, e;       // the pictures: the outgoing one and the incoming one, or the five of the words
uniform int join; uniform float q, dq; // which join, how far it is, and how far it gets while the shutter is open
uniform vec2 from, to;                 // the point the eye falls into, and the point it comes out of
uniform vec4 cut[5], cell[5]; uniform float lit[5];
const vec2 SIZE = vec2(1080.0, 1920.0), MID = vec2(540.0, 960.0);
vec3 lin(vec3 x) { return pow(x, vec3(2.2)); }
vec3 A(vec2 p) { return lin(texture(a, p / SIZE).rgb); }
vec3 B(vec2 p) { return lin(texture(b, p / SIZE).rgb); }
float sm(float x, float y, float t) { return smoothstep(x, y, t); }
float inside(float dist, float edge) { return clamp(0.5 - dist / edge, 0.0, 1.0); }   // dist: to a border, negative inside

// salt to wool: into the red ink of the title until there is nothing but red, and out of a red knot
vec2 zoomed(vec2 p, vec2 at, float scale, float centred) { return at + (p - mix(at, MID, centred)) / scale; }
vec3 dive(vec2 p) {
  vec3 s = vec3(0);
  for (int k = 0; k < 12; k++) {
    float x = q + dq * ((float(k) + 0.5) / 12.0 - 0.5);
    vec3 ink = A(zoomed(p, from, exp(4.5 * clamp(x * x * (1.9 - 0.9 * x), 0.0, 1.0)), sm(0.0, 0.8, x)));
    float out_ = clamp(2.0 - x, 0.0, 1.0);                                            // x runs from 0 to 1 going in, from 1 to 2 coming out
    vec3 knot = B(zoomed(p, to, exp(3.2 * pow(out_, 2.4)), sm(0.0, 0.7, out_)));
    s += mix(ink, knot, sm(0.86, 1.04, x));
  }
  return s / 12.0;
}
// wool to balls: the light goes down until three white knots are left. They are the three dots
const vec2 DOT[3] = vec2[3](vec2(180.0, 1066.0), vec2(310.0, 1066.0), vec2(440.0, 1066.0));
vec3 knots(vec2 p) {
  float cap = length(vec2(max(max(DOT[0].x - p.x, p.x - DOT[2].x), 0.0), p.y - DOT[0].y)), disc = 0.0;
  float light = inside(cap - (60.0 + 1500.0 * pow(1.0 - sm(0.0, 0.62, q), 2.2)), 30.0 + 260.0 * (1.0 - sm(0.0, 0.6, q)));
  for (int k = 0; k < 3; k++) disc = max(disc, inside(length(p - DOT[k]) - (47.0 + 10.0 * (1.0 - sm(0.5, 0.9, q))), 14.0));
  float m = mix(light, disc, sm(0.42, 0.72, q)) * (1.0 - sm(0.8, 1.0, q));
  return A(p + (from - to) * sm(0.0, 0.5, q)) * m + B(p) * (1.0 - m) * sm(0.4, 0.95, q);
}
// balls to bulbs: the third dot begins to glow, rises, and is the first bulb in a dark room
vec3 bulb(vec2 p) {
  float up = sm(0.1, 0.8, q), glow = sm(0.0, 0.45, q), gone = 1.0 - sm(0.66, 1.0, q), r = mix(46.0, 172.0, sm(0.25, 0.88, q)), k = sm(0.0, 0.16, q);
  vec2 off = (p - mix(from, to, up)) * vec2(1.0, 1.0 - 0.1 * sm(0.5, 1.0, q)); float dist = length(off), body = inside(dist - r, 6.0 + 26.0 * up);
  vec3 room = A(p) * (1.0 - sm(0.02, 0.52, q)), hot = mix(vec3(0.78, 0.72, 0.58), vec3(1.9, 1.25, 0.55), glow);
  vec3 halo = exp(-max(dist - r, 0.0) / (26.0 + 150.0 * up)) * vec3(0.55, 0.26, 0.075) * glow;
  return room * (1.0 - body * k) + body * hot * k * gone + halo * gone * (1.0 - body) + B(p) * sm(0.62, 0.94, q);
}
// the five words, each in its window
vec3 words(vec2 p) {
  for (int k = 0; k < 5; k++) {
    vec4 w = cell[k]; vec2 u = p - w.xy;
    if (lit[k] <= 0.0 || u.x < 0.0 || u.y < 0.0 || u.x > w.z || u.y > w.w) continue;
    vec2 r = (cut[k].xy + u / w.zw * cut[k].zw) / SIZE;
    return lin((k == 0 ? texture(a, r) : k == 1 ? texture(b, r) : k == 2 ? texture(c, r) : k == 3 ? texture(d, r) : texture(e, r)).rgb) * lit[k];
  }
  return vec3(0);
}
void main() {
  vec2 p = v * SIZE;
  if (join == 0) { o = vec4(texture(a, v).rgb, 1); return; }                          // one film, as it is
  vec3 x = join == 1 ? dive(p) : join == 2 ? knots(p) : join == 3 ? bulb(p) : words(p);
  o = vec4(pow(clamp(x, 0.0, 1.0), vec3(1.0 / 2.2)), 1);
}`;
