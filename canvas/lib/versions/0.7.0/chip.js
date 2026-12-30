'use strict';
/* ============================================================================
   kaleidophone canvas lib -- chip.js
   The few WebGL2 calls every scene piece needs, once: a program, a texture, a
   float target, "draw this over the whole picture", "draw these many small
   things". For a piece that draws its whole picture on the graphics chip
   (lib/scene.js); the 2D stage's shader engine is gl.js. Needs: core.js

   init({ canvas }) { chipOpen(canvas); P = chipProgram(FRAGMENT); sum = chipTarget(W, H); }
   frame()          { chipDraw(P, sum, { uTime: t, uSize: [W, H], uPicture: texture }); }

   - `gl` is the context, once chipOpen has been called.
   - A uniform is a number, an array of 2 to 4 numbers, a Float32Array (an array
     of vec4) or a texture. One the program doesn't use is passed over.
   - Float targets are 16 bit: every phone can draw into them, blend in them and
     read them smoothly. 32 bit ones it can only read, point by point (chipFloats):
     so a height is turned into a slope in the shader, never written as a height.
   - A target's picture stands on its feet (y up); chipPicture's lies as the 2D
     canvas had it (y down).
   ============================================================================ */
let gl = null;
function chipOpen(canvas) {
  // preserveDrawingBuffer: the renderer reads the picture back after it was drawn
  gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('this browser has no WebGL2');
  for (const x of ['EXT_color_buffer_float', 'EXT_color_buffer_half_float']) gl.getExtension(x);   // targets that hold more light than white
  return gl;
}

// one triangle that covers the picture, made of nothing: gl_VertexID
const CHIP_WHOLE = 'void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }';
function chipProgram(fragment, vertex = CHIP_WHOLE) {
  const shader = (type, text) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n${text}`);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'a shader did not compile');
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, shader(gl.VERTEX_SHADER, vertex));
  gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'a program did not link');
  return { p, at: {} };
}

function chipSet(tex, min, mag, wrapX, wrapY = wrapX) {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, wrapX], [gl.TEXTURE_WRAP_T, wrapY]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
}
// something to draw into: light, more than white, 16 bits a colour. mips: also in all smaller sizes (chipMips fills them)
function chipTarget(w, h, { format = gl.RGBA16F, wrap = gl.CLAMP_TO_EDGE, wrapY = wrap, mips = false } = {}) {
  const t = { tex: gl.createTexture(), fb: gl.createFramebuffer(), w, h };
  chipSet(t.tex, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, gl.LINEAR, wrap, wrapY);
  gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, format, w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
  return t;
}
function chipMips(t) { gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.generateMipmap(gl.TEXTURE_2D); return t; }
// a picture made on a 2D canvas
function chipPicture(source) {
  const t = { tex: gl.createTexture(), w: source.width, h: source.height };
  chipSet(t.tex, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  return t;
}
// numbers to look up, one or four a point. exact: all 32 bits, to be read with texelFetch; otherwise 16, read smoothly
function chipFloats(data, w, h, { exact = true, into = null } = {}) {
  const t = into || { tex: gl.createTexture(), w, h }, four = data.length === w * h * 4, near = exact ? gl.NEAREST : gl.LINEAR;
  chipSet(t.tex, near, near, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, four ? (exact ? gl.RGBA32F : gl.RGBA16F) : exact ? gl.R32F : gl.R16F, w, h, 0, four ? gl.RGBA : gl.RED, gl.FLOAT, data);
  return t;
}
function chipFree(...list) { for (const t of list) if (t) { gl.deleteTexture(t.tex); if (t.fb) gl.deleteFramebuffer(t.fb); } }

// make `program` the one that draws into `target` (null: the canvas)
function chipUse(program, target, uniforms) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
  gl.viewport(0, 0, target ? target.w : gl.canvas.width, target ? target.h : gl.canvas.height);
  gl.useProgram(program.p);
  let unit = 0;
  for (const [name, v] of Object.entries(uniforms)) {
    const at = program.at[name] ??= { it: gl.getUniformLocation(program.p, name) };
    if (at.it === null) continue;
    if (v.tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex); gl.uniform1i(at.it, unit++); }
    else if (v instanceof Float32Array) gl.uniform4fv(at.it, v);
    else if (Array.isArray(v)) gl[`uniform${v.length}f`](at.it, ...v);
    else gl.uniform1f(at.it, v);
  }
  gl.activeTexture(gl.TEXTURE0);
}
let chipNothing = null;     // draws that need no numbers: gl_VertexID says which corner it is
function chipCorners(kind, n) { gl.bindVertexArray(chipNothing ??= gl.createVertexArray()); gl.drawArrays(kind, 0, n); }
function chipDraw(program, target, uniforms) { chipUse(program, target, uniforms); chipCorners(gl.TRIANGLES, 3); }
function chipClear(target) { gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
// what is drawn from here on is added to what is there (true), or takes its place (false)
function chipAdd(on) { if (on) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); } else gl.disable(gl.BLEND); }

// Many small things in one draw: a row of `floats` numbers for each (a multiple of four, read as attributes 0, 1, 2 ...
// of vec4), `corners` corners each. fill once a picture, then draw any run of the rows.
function chipRows(floats) {
  const buffer = gl.createBuffer(), vao = gl.createVertexArray(), groups = floats / 4;
  const use = first => { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); for (let k = 0; k < groups; k++) gl.vertexAttribPointer(k, 4, gl.FLOAT, false, floats * 4, (first * floats + k * 4) * 4); };
  use(0); for (let k = 0; k < groups; k++) { gl.enableVertexAttribArray(k); gl.vertexAttribDivisor(k, 1); }
  gl.bindVertexArray(null);
  return {
    fill(data, rows) { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, rows * floats), gl.DYNAMIC_DRAW); },
    draw(corners, first, rows) { if (rows > 0) { use(first); gl.drawArraysInstanced(gl.TRIANGLES, 0, corners, rows); } },
  };
}

// a soft blur, one way at a time: chipBlur(from, a, b, width in points) leaves it in b
const CHIP_BLUR = `out vec4 o; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uWidth;
void main() { ivec2 q = ivec2(gl_FragCoord.xy), last = textureSize(uFrom, 0) - 1; vec4 s = vec4(0); float w = 0.0; int n = int(ceil(uWidth * 2.6));
  for (int i = -n; i <= n; i++) { float g = exp(-0.5 * float(i * i) / (uWidth * uWidth)); s += g * texelFetch(uFrom, clamp(q + ivec2(uStep) * i, ivec2(0), last), 0); w += g; } o = s / w; }`;
let chipSoft = null;
function chipBlur(from, a, b, width) { chipSoft ??= chipProgram(CHIP_BLUR); chipDraw(chipSoft, a, { uFrom: from, uStep: [1, 0], uWidth: width }); chipDraw(chipSoft, b, { uFrom: a, uStep: [0, 1], uWidth: width }); return b; }

// The same noise on every graphics chip: whole-number hashing, no sin(). chipNoise(p, cell, seed, octaves, gain, tall) is
// smooth, about 0, about 1 strong; `width` (not 0): it begins again after so many units to the side, so a sky has no edge.
const CHIP_NOISE = `
uint pcg(uint v) { uint s = v * 747796405u + 2891336453u, w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float bell(ivec2 p, int seed) { uint h = pcg(uint(p.x + 4096) + pcg(uint(p.y + 4096) + pcg(uint(seed)))); return (float(h & 1023u) + float((h >> 10u) & 1023u) + float((h >> 20u) & 1023u) - 1534.5) / 512.0; }
vec4 cubic(float f) { float g = 1.0 - f; return vec4(-0.75 * f * g * g, 1.0 + f * f * (1.25 * f - 2.25), f * (0.75 + f * (1.5 - 1.25 * f)), -0.75 * f * f * g); }
float wave(vec2 p, int seed, int around) {
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p); vec4 x = cubic(f.x), y = cubic(f.y); float s = 0.0;
  ivec4 c = i.x + ivec4(-1, 0, 1, 2); if (around > 0) c = ((c % around) + around) % around;
  for (int k = 0; k < 4; k++) { int r = i.y + k - 1; s += y[k] * (x.x * bell(ivec2(c.x, r), seed) + x.y * bell(ivec2(c.y, r), seed) + x.z * bell(ivec2(c.z, r), seed) + x.w * bell(ivec2(c.w, r), seed)); }
  return s;
}
float chipNoise(vec2 p, float cell, int seed, int octaves, float gain, float tall, float width) {
  float o = 0.0, a = 1.0, s = 0.0;
  for (int k = 0; k < octaves; k++) { float c = cell / exp2(float(k)); if (c < 1.2) break; o += a * wave(p / vec2(c, c * tall) + 1.37 * float(k + 1), seed * 16 + k, int(width / c + 0.5)); s += a * a; a *= gain; }
  return o / sqrt(s);
}
float chipNoise(vec2 p, float cell, int seed, int octaves, float gain, float tall) { return chipNoise(p, cell, seed, octaves, gain, tall, 0.0); }`;
