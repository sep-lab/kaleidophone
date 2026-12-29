'use strict';
/* ============================================================================
   kaleidophone canvas lib -- gl.js
   The shader engine: WebGL2 fragment programs under the same contract as every
   canvas piece. The GL canvas is an offscreen canvas the size of the stage; a
   piece draws it with GLSL and blits it onto live.js's 2D stage (glBlit), so
   live / render / cover mode, the safe frame (?qa=1), the capture and the
   harness are the ones every other piece uses. Nothing here keeps state between
   frames that the picture depends on: a frame is a pure function of t.

   What the raymarched release taught (DIR SHODE, 2026-11; docs/TECHNIQUES.md #86-#93):
   - Render a WebGL piece on the GPU: piece.json "render": {"webgl": true} makes
     render.mjs / still.mjs start new headless Chromium on ANGLE/Metal on a Mac
     (--browser gpu), SwiftShader elsewhere (--browser cpu, what CI has).
   - Never isnan()/isinf() in a shader on ANGLE/Metal: the whole program loses
     fast-math (measured 7x slower). Guard 0/0 where it happens instead.
   - Code merely reachable from the march costs on every pixel, even where nothing
     of it is on screen (bisected: 5x). Split heavy effects into a second program:
     the world pass writes colour + hit distance (MRT, glTarget(..., {count: 2})),
     the effects pass reads both. One source, two programs: `#define FXPASS`.
   - A heavy per-pixel struct (a pose, a rig) goes into a uniform block computed
     once per frame in JS, not in the shader.
   - Motion blur is sub-frames: glAccumulate() draws n moments inside the shutter
     into a float target, additively, and divides once.
   - A one-take camera needs explicit up hints and a degeneracy guard (glLookAt):
     a spline through 20+ keys passes straight up or down somewhere.
   - A droste in a raymarcher: remap each pixel's ray through the levels BEFORE
     marching (GLSL_DROSTE), so every level is sharp -- not a texture zoom.

   Usage (a piece's main):
     const P = glProgram('world', GLSL_LIB + MY_WORLD_GLSL);
     function draw(t, env, flags) {
       glStage(PXW, PXH);
       const tex = glAccumulate(4, 0.5 / 24, dt => glDraw(P, { uT: t + dt, uRes: [PXW, PXH] }, glTarget('w', PXW, PXH)));
       glDraw(glProgram('post', GLSL_LIB + POST), { uTex: { tex, unit: 0 }, uN: 4 }, null);
       glBlit();
     }
   ============================================================================ */

const GLX = { c: null, gl: null, w: 0, h: 0, progs: new Map(), targets: new Map(), vao: null, renderer: '' };

// The GL canvas, at the stage's pixel size; created on first use (live.js has the 2D one).
function glStage(w, h) {
  if (!GLX.gl) {
    GLX.c = document.createElement('canvas');
    // preserveDrawingBuffer: the blit onto the 2D stage may come after the browser composites
    const gl = GLX.c.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('this browser has no WebGL2 (render a WebGL piece with --browser gpu or cpu)');
    GLX.gl = gl;
    gl.getExtension('EXT_color_buffer_float');
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    GLX.renderer = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    GLX.vao = gl.createVertexArray();          // the full-screen triangle needs no buffer: gl_VertexID
  }
  if (GLX.w !== w || GLX.h !== h) { GLX.c.width = GLX.w = w; GLX.c.height = GLX.h = h; }
  return GLX.gl;
}

const GL_VS = `#version 300 es
out vec2 vUV;
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUV = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

// A fragment program: `src` is GLSL ES 3.00 without the #version line; `defines` become #define lines.
// Compile errors are reported with the line of `src` they point at.
function glProgram(name, src, defines = {}) {
  const key = name + '|' + JSON.stringify(defines);
  const hit = GLX.progs.get(key); if (hit) return hit;
  const gl = GLX.gl; if (!gl) throw new Error('glProgram before glStage');
  const head = '#version 300 es\nprecision highp float;\nprecision highp int;\n' +
    Object.entries(defines).map(([k, v]) => `#define ${k} ${v === true ? '' : v}`).join('\n') + '\n';
  const offset = head.split('\n').length - 1;
  const sh = (type, text) => {
    const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s) || '';
      const fixed = log.replace(/ERROR: 0:(\d+)/g, (m, l) => `ERROR: ${name}:${Math.max(1, +l - offset)}`);
      throw new Error(`the ${name} shader did not compile:\n${fixed}`);
    }
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, GL_VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, head + src));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(`the ${name} program did not link: ${gl.getProgramInfoLog(prog)}`);
  const P = { name, prog, loc: new Map() };
  GLX.progs.set(key, P);
  return P;
}

// An offscreen target: `count` colour attachments (MRT), RGBA16F where the GPU can render to floats.
function glTarget(name, w, h, { float = true, count = 1 } = {}) {
  const gl = GLX.gl, key = name;
  let T = GLX.targets.get(key);
  if (T && T.w === w && T.h === h && T.count === count) return T;
  if (T) { gl.deleteFramebuffer(T.fb); T.tex.forEach(t => gl.deleteTexture(t)); }
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  const tex = [];
  for (let i = 0; i < count; i++) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
    tex.push(t);
  }
  gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!ok) throw new Error(`the ${name} target (${w}x${h}, ${count} x ${float ? 'RGBA16F' : 'RGBA8'}) is incomplete on ${GLX.renderer}`);
  T = { name, fb, tex, w, h, count };
  GLX.targets.set(key, T);
  return T;
}

// Uniforms by value: a number -> float, a boolean -> int, [x,y(,z(,w))] -> vecN, a 9- or 16-long
// Float32Array -> mat3 / mat4, an array of [x,y,z] -> vec3[] (declare it uX[N]), {tex, unit} -> sampler2D.
function glUniforms(P, u) {
  const gl = GLX.gl;
  for (const [k, v] of Object.entries(u)) {
    let loc = P.loc.get(k);
    if (loc === undefined) { loc = gl.getUniformLocation(P.prog, Array.isArray(v) && Array.isArray(v[0]) ? k + '[0]' : k); P.loc.set(k, loc); }
    if (loc === null) continue;                       // declared but unused: the compiler dropped it
    if (typeof v === 'number') gl.uniform1f(loc, v);
    else if (typeof v === 'boolean') gl.uniform1i(loc, v ? 1 : 0);
    else if (v && v.tex) { gl.activeTexture(gl.TEXTURE0 + (v.unit || 0)); gl.bindTexture(gl.TEXTURE_2D, v.tex); gl.uniform1i(loc, v.unit || 0); }
    else if (v instanceof Float32Array && v.length === 9) gl.uniformMatrix3fv(loc, false, v);
    else if (v instanceof Float32Array && v.length === 16) gl.uniformMatrix4fv(loc, false, v);
    else if (Array.isArray(v) && Array.isArray(v[0])) gl.uniform3fv(loc, new Float32Array(v.flat()));
    else if (Array.isArray(v)) gl[`uniform${v.length}fv`](loc, v);
    else throw new Error(`uniform ${k}: can't send ${typeof v}`);
  }
}

// One full-screen pass of program P into `target` (null: the GL canvas). blend 'add' accumulates.
function glDraw(P, u, target = null, { blend = 'none', clear = false } = {}) {
  const gl = GLX.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
  gl.viewport(0, 0, target ? target.w : GLX.w, target ? target.h : GLX.h);
  if (clear) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  if (blend === 'add') { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); } else gl.disable(gl.BLEND);
  gl.useProgram(P.prog);
  glUniforms(P, u);
  gl.bindVertexArray(GLX.vao);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disable(gl.BLEND);
}

// The moments a frame's shutter sees: n sub-frame offsets (seconds) spread evenly over `shutter`
// seconds centred on the frame's time (a 180-degree shutter at 24 fps: shutter = 0.5 / 24).
function glShutter(n, shutter) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(n === 1 ? 0 : ((i + 0.5) / n - 0.5) * shutter);
  return out;
}

// Motion blur: n sub-frames drawn additively into a float target by drawSub(dt, i, target), each
// with its own offset. Returns the target; a resolve pass divides by n (uN) once.
function glAccumulate(name, w, h, n, shutter, drawSub, { count = 1 } = {}) {
  const T = glTarget(name, w, h, { float: true, count });
  const gl = GLX.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  glShutter(n, shutter).forEach((dt, i) => drawSub(dt, i, T));
  return T;
}

// The GL canvas onto live.js's 2D stage, pixel for pixel (call it last; afterDraw() adds the QA frame).
// A context the system took back draws nothing: that is an error, never a blank picture (render.mjs
// draws it again on a fresh page).
function glBlit() {
  if (GLX.gl.isContextLost()) throw new Error('the graphics chip was reset');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(GLX.c, 0, 0, PXW, PXH);
  ctx.imageSmoothingEnabled = true;
}

// ---------------------------------------------------------------- the camera, in JS (once per frame)
const glV = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u],
};

// A camera basis looking from eye at target, rolled by `roll` radians, as a mat3 for GLSL (columns:
// right, up, forward). `up` is a hint: when forward runs (nearly) along it -- a crane straight up, a
// dive straight down -- the previous key's right vector, or `fallbackUp`, takes over, so the basis
// never collapses. Returns { m: Float32Array(9), right, up, fwd, degenerate }.
function glLookAt(eye, target, up = [0, 1, 0], roll = 0, fallbackUp = [0, 0, 1]) {
  const fwd = glV.norm(glV.sub(target, eye));
  let right = glV.cross(fwd, up), degenerate = false;
  if (glV.len(right) < 1e-3) { right = glV.cross(fwd, fallbackUp); degenerate = true; }
  right = glV.norm(right);
  let u = glV.cross(right, fwd);
  if (roll) {
    const c = Math.cos(roll), s = Math.sin(roll);
    const r2 = glV.add(glV.mul(right, c), glV.mul(u, s)), u2 = glV.sub(glV.mul(u, c), glV.mul(right, s));
    right = r2; u = u2;
  }
  return { m: new Float32Array([...right, ...u, ...fwd]), right, up: u, fwd, degenerate };
}

// A C1 path through keys [{t, p: [x,y,z]}, ...] (t ascending): a Catmull-Rom spline in time, with the
// tangent at each key from its neighbours' times, so uneven spacing doesn't overshoot. Held past the ends.
function glSpline(keys, t) {
  const n = keys.length;
  if (t <= keys[0].t) return keys[0].p.slice();
  if (t >= keys[n - 1].t) return keys[n - 1].p.slice();
  let i = 0; while (i < n - 2 && keys[i + 1].t <= t) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
  const h = k2.t - k1.t, u = (t - k1.t) / h, u2 = u * u, u3 = u2 * u;
  const tan = (a, b, dt) => dt > 0 ? glV.mul(glV.sub(b.p, a.p), h / dt) : [0, 0, 0];
  const m1 = tan(k0, k2, k2.t - k0.t), m2 = tan(k1, k3, k3.t - k1.t);
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  return [0, 1, 2].map(j => h00 * k1.p[j] + h10 * m1[j] + h01 * k2.p[j] + h11 * m2[j]);
}

// ---------------------------------------------------------------- GLSL
// Hashes and noise that are the same on every GPU (integer hashing, no sin()-fract hash, which loses
// precision differently per vendor), SDF primitives, and a filmic curve.
const GLSL_LIB = `
uint glPcg(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float hash11(float x) { return float(glPcg(floatBitsToUint(x))) / 4294967295.0; }
float hash21(vec2 p) { return float(glPcg(floatBitsToUint(p.x) ^ glPcg(floatBitsToUint(p.y)))) / 4294967295.0; }
float hash31(vec3 p) { return float(glPcg(floatBitsToUint(p.x) ^ glPcg(floatBitsToUint(p.y) ^ glPcg(floatBitsToUint(p.z))))) / 4294967295.0; }
float ihash(int a, int b) { return float(glPcg(uint(a) * 1597334677u ^ glPcg(uint(b)))) / 4294967295.0; }
float vnoise2(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1, 0)), c = hash21(i + vec2(0, 1)), d = hash21(i + vec2(1, 1));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm2(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise2(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float sdSphere(vec3 p, float r) { return length(p) - r; }
float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float sdCapsule(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
// cell index and the point in its cell, for repeating along one axis every s (call it before an SDF)
float glRepeat(inout float x, float s) { float c = floor(x / s + 0.5); x -= c * s; return c; }
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
// grain hashed on the frame's index and the pixel: the same frame gets the same grain, in any worker
float glGrain(vec2 px, float frame) { return ihash(int(px.x) + 4099 * int(px.y), int(frame)) - 0.5; }
`;

// The droste, before the march: map a screen point (centred, y up, units of the frame's half height)
// into the level of a self-similar zoom by `k` per level that has turned `turns` of a level since the
// start (fractional: the zoom's phase), rotating `spin` radians per level. Returns the point in the
// current level's own frame (xy) and the level it is in (z, an integer; 0 = the outermost). March
// that point's ray as usual: every level is drawn by the scene itself, so every level is sharp.
const GLSL_DROSTE = `
vec3 glDroste(vec2 p, vec2 centre, float k, float turns, float spin) {
  vec2 d = p - centre;
  float r = max(length(d), 1e-6), a = atan(d.y, d.x);
  float L = log(k);
  float lr = log(r) + fract(turns) * L;            // zoom in by k^phase
  float level = floor(-lr / L + 1.0);              // how many levels deep this pixel is
  lr += (level - 1.0) * L;
  a += (level - 1.0 + fract(turns)) * spin;
  return vec3(centre + exp(lr) * vec2(cos(a), sin(a)), level + floor(turns));
}
`;
