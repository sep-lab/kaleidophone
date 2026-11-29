// ============================================================================
//  TEMPLATE · SHADER -- the world, in GLSL.
//  One source, two programs (lib/gl.js): the world pass marches the street and writes colour and the
//  hit distance to two targets at once (MRT); the effects pass (#define FXPASS) reads both, so snow
//  falls behind the houses without the march ever paying for it. Keep heavy effects out of the march:
//  code merely reachable from it costs on every pixel (DIR SHODE, measured 5x).
//  Never isnan()/isinf() here: on a Mac (ANGLE/Metal) the whole program loses fast-math (7x slower).
// ============================================================================
const WORLD_GLSL = `
in vec2 vUV;
uniform vec2 uRes;
uniform float uT, uKick, uSnare, uDark, uCurl, uLampsOut, uDroste, uDrosteZ, uRms;
uniform vec3 uEye;
uniform mat3 uCam;
#ifndef FXPASS
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oDist;
#else
out vec4 oCol;
uniform sampler2D uTex, uDist;
uniform float uN, uFrame, uDrain;
#endif

const float CELL = 4.0;      // a house every 4 m along the street
const float LAMP = 8.0;      // a lamp every 8 m, both sides
const float FAR = 90.0;

// The street curls up around the walker: space bent by a quadratic in x. A bent SDF is no longer a true
// distance, so the march steps 0.7 of it.
vec3 bend(vec3 p) { p.y -= uCurl * 0.045 * p.x * p.x; return p; }

float houseCell(vec3 p, out vec2 id) {
  vec3 q = p; float side = q.x < 0.0 ? -1.0 : 1.0; q.x = abs(q.x);
  float c = glRepeat(q.z, CELL);
  float h = 3.0 + 5.0 * hash21(vec2(c, side));
  id = vec2(c, side);
  return sdBox(q - vec3(8.0, h, 0.0), vec3(2.0, h, 1.85));
}
float lampCell(vec3 p, out float lid) {
  vec3 q = p; float side = q.x < 0.0 ? 0.0 : 1.0; q.x = abs(q.x);
  float c = glRepeat(q.z, LAMP);
  lid = c * 2.0 + side;
  float pole = sdCapsule(q, vec3(4.2, 0.0, 0.0), vec3(4.2, 4.3, 0.0), 0.07);
  float arm = sdCapsule(q, vec3(4.2, 4.3, 0.0), vec3(3.6, 4.45, 0.0), 0.05);
  float bulb = sdSphere(q - vec3(3.6, 4.3, 0.0), 0.2);
  return min(min(pole, arm), bulb);
}
// 0 ground, 1 house, 2 lamp
float map(vec3 p, out int mat, out vec2 id) {
  p = bend(p);
  float g = p.y, lid; vec2 hid;
  float h = houseCell(p, hid), l = lampCell(p, lid);
  mat = 0; id = vec2(0.0); float d = g;
  if (h < d) { d = h; mat = 1; id = hid; }
  if (l < d) { d = l; mat = 2; id = vec2(lid, 0.0); }
  return d;
}
float mapD(vec3 p) { int m; vec2 i; return map(p, m, i); }
vec3 normalAt(vec3 p) {
  const vec2 e = vec2(0.002, 0.0);
  return normalize(vec3(mapD(p + e.xyy) - mapD(p - e.xyy), mapD(p + e.yxy) - mapD(p - e.yxy), mapD(p + e.yyx) - mapD(p - e.yyx)));
}
// a lamp is out once the lights-out ending has reached it: farthest first, one per beat
float lampOn(float lid) {
  if (uLampsOut <= 0.0) return 1.0;
  float rank = floor(lid / 2.0) - floor(uEye.z / LAMP);    // 0 = the lamp beside you, 7 = far down the street
  return rank < 8.0 - uLampsOut ? 1.0 : 0.0;
}
// light from the lamps on a point: the two nearest along the street on each side
vec3 lampLight(vec3 p, vec3 n) {
  vec3 L = vec3(0.0);
  float c0 = floor(p.z / LAMP + 0.5);
  for (int k = -1; k <= 1; k++) for (int s = 0; s < 2; s++) {
    float c = c0 + float(k), side = s == 0 ? -1.0 : 1.0;
    vec3 lp = vec3(side * 3.6, 4.3, c * LAMP);
    vec3 dl = lp - p; float r2 = dot(dl, dl);
    float on = lampOn(c * 2.0 + float(s));
    float flare = 0.75 + 0.9 * uSnare;
    L += on * flare * vec3(1.0, 0.72, 0.42) * max(0.0, dot(n, dl * inversesqrt(r2))) * 9.0 / (1.0 + r2);
  }
  return L;
}
vec3 windows(vec3 p, vec2 id, vec3 n) {
  if (abs(n.x) < 0.5) return vec3(0.0);                    // only the faces toward the street
  vec2 w = vec2(p.z * 1.1, p.y * 0.9);
  vec2 cell = floor(w), f = fract(w);
  float pane = step(0.22, f.x) * step(f.x, 0.78) * step(0.25, f.y) * step(f.y, 0.8) * step(0.6, p.y);
  float lit = step(uDark, ihash(int(cell.x) + 97 * int(cell.y), int(id.x * 2.0 + id.y)));
  vec3 warm = mix(vec3(1.0, 0.62, 0.3), vec3(0.9, 0.85, 0.7), ihash(int(cell.y), int(id.x)));
  return pane * lit * warm * 1.6;
}
vec3 sky(vec3 rd) {
  float h = clamp(rd.y, 0.0, 1.0);
  vec3 c = mix(vec3(0.035, 0.03, 0.05), vec3(0.008, 0.01, 0.025), pow(h, 0.5));
  vec2 s = floor(rd.xz / max(rd.y, 0.05) * 60.0);
  c += step(0.9975, hash21(s)) * vec3(0.8) * h;
  return c;
}

#ifndef FXPASS
void main() {
  vec2 px = vUV * uRes;
  vec2 p = (px - 0.5 * uRes) / (0.5 * uRes.y);             // centred, y up, the frame's half height = 1
  float level = 0.0;
  if (uDroste > 0.5) {
    // the droste: remap the screen point into the current level before marching, so the level is drawn
    // by the scene itself. The portal is the street's far end, where the road meets the sky.
    vec3 d = glDroste(p, vec2(0.0, 0.08), 3.2, uDrosteZ, 0.35);
    p = d.xy; level = d.z;
  }
  vec3 rd = normalize(uCam * vec3(p * 0.62, 1.0));
  vec3 ro = uEye;
  float t = 0.0; int mat = -1; vec2 id = vec2(0.0);
  for (int i = 0; i < 96; i++) {
    int m; vec2 hid;
    float d = map(ro + rd * t, m, hid);
    if (d < 0.0015 * t) { mat = m; id = hid; break; }
    t += 0.7 * d;
    if (t > FAR) break;
  }
  vec3 col;
  if (mat < 0) { col = sky(rd); t = FAR; }
  else {
    vec3 pos = ro + rd * t, n = normalAt(pos);
    vec3 moon = normalize(vec3(-0.4, 0.8, 0.3));
    vec3 base = mat == 0 ? vec3(0.05, 0.05, 0.055) : mat == 1 ? vec3(0.09, 0.075, 0.07) : vec3(0.02);
    col = base * (0.06 + 0.25 * max(0.0, dot(n, moon))) + base * lampLight(bend(pos), n);
    if (mat == 1) col += windows(bend(pos), id, n);
    if (mat == 2 && bend(pos).y > 4.05) col += lampOn(id.x) * vec3(4.0, 2.9, 1.7) * (0.8 + 1.2 * uSnare);
    // wet road: the lamps' pools, a little brighter where it is glossy
    if (mat == 0) col += 0.35 * base * lampLight(bend(pos) + vec3(0.0, 0.4, 0.0), vec3(0.0, 1.0, 0.0));
    col = mix(col, sky(rd) * 1.4 + vec3(0.02, 0.018, 0.025), 1.0 - exp(-0.022 * t));
  }
  col *= 1.0 - 0.08 * level * step(0.5, uDroste);           // the deeper levels a touch darker
  oCol = vec4(col, 1.0);
  oDist = vec4(t / FAR, 0.0, 0.0, 1.0);
}
#else
// The effects pass: the accumulated sub-frames, averaged; snow the houses hide (its depth against the
// world's hit distance); the tone curve; a vignette; grain hashed on the frame number.
void main() {
  vec2 px = vUV * uRes;
  vec3 col = texture(uTex, vUV).rgb / uN;
  float dist = texture(uDist, vUV).r / uN * FAR;
  vec2 q = px / uRes.y;
  for (int l = 0; l < 3; l++) {
    float depth = 6.0 + 9.0 * float(l), sc = 26.0 + 22.0 * float(l);
    vec2 g = q * sc + vec2(0.35 * sin(uT * 0.4 + float(l)), uT * (1.6 - 0.35 * float(l)));
    vec2 c = floor(g), f = fract(g) - 0.5;
    float h = hash21(c + float(l) * 17.0);
    vec2 o = vec2(hash21(c + 3.1) - 0.5, hash21(c + 7.7) - 0.5) * 0.6;
    float flake = smoothstep(0.09, 0.0, length(f - o)) * step(0.72, h) * step(depth, dist);
    col += flake * vec3(0.55, 0.56, 0.6) * (0.6 - 0.15 * float(l));
  }
  col = aces(col * 1.35);
  float grey = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, vec3(grey), uDrain);
  vec2 v = vUV - 0.5; col *= 1.0 - 0.9 * dot(v, v);
  col += 0.035 * glGrain(px, uFrame);
  oCol = vec4(clamp(col, 0.0, 1.0), 1.0);
}
#endif
`;
