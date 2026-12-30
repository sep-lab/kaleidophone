'use strict';
/* ============================================================================
   kaleidophone canvas lib -- hairs.js
   Thin soft lines on the graphics chip, as a lens sees hairs: fluff, grass,
   eyelashes, rain, thread. Needs: core.js, chip.js

   A line is a box round it, and every point of the box knows how much of itself
   the line covers: the width of the hair times two bell curves, one across, one
   along (docs/TECHNIQUES.md, "Hairs, exactly as wide as they are"). So a hair a
   third of a pixel wide is a third as dense and not a pixel wide, a hair out of
   focus gets softer and not fatter, and nothing sparkles when it moves.

   Lines are added up as light and density, in any order, into a target of their
   own, and laid over the picture at the end: light through exp(-density), which
   is what a cloud of them does (hairOver).

     const P = chipProgram(HAIR_FRAGMENT, HAIR_LINES), rows = chipRows(12);
     rows.fill(data, n);                     // a row: x y blur, x y blur, width width, r g b, gain (pixels, y down)
     chipClear(layer); chipAdd(true); chipUse(P, layer, { uRes: [W, H] }); rows.draw(6, 0, n); chipAdd(false);
     // and in the program that puts the picture together, with HAIR_OVER in front:
     //   colour = hairOver(colour, texture(uLayer, uv), 1.0);

   Lines that come out of a formula instead of a list: write a vertex shader with
   HAIR_CORNER in it that ends in corner(...), six corners a line.
   ============================================================================ */
const HAIR_FRAGMENT = `
in vec2 vAt; flat in vec3 vEnds; flat in vec2 vWide; flat in vec3 vColour; out vec4 light;
float erf_(float x) { float a = abs(x), t = 1.0 / (1.0 + a * (0.278393 + a * (0.230389 + a * (0.000972 + a * 0.078108)))); t *= t; return sign(x) * (1.0 - t * t); }
void main() {
  float k = clamp(vAt.x / max(vEnds.x, 1e-3), 0.0, 1.0), s = mix(vEnds.y, vEnds.z, k), w = mix(vWide.x, vWide.y, k), q = 0.70710678 / s;
  float cover = w * 0.39894228 / s * exp(-0.5 * vAt.y * vAt.y / (s * s)) * 0.5 * (erf_(vAt.x * q) - erf_((vAt.x - vEnds.x) * q));
  light = vec4(vColour * cover, cover);
}`;
// corner c (0 to 5) of the box round the line from a to b, blurred by s0 and s1 (never under 0.5), w0 and w1 wide
const HAIR_CORNER = `
out vec2 vAt; flat out vec3 vEnds; flat out vec2 vWide; flat out vec3 vColour;
uniform vec2 uRes;
void corner(int c, vec2 a, vec2 b, float s0, float s1, float w0, float w1, vec3 colour) {
  vec2 d = b - a; float len = length(d); d = len > 1e-4 ? d / len : vec2(1, 0);
  float e = 2.9 * max(s0, s1) + 0.5; bool far = c == 1 || c == 2 || c == 4, up = c == 2 || c == 4 || c == 5;
  vAt = vec2(far ? len + e : -e, up ? e : -e); vEnds = vec3(len, s0, s1); vWide = vec2(w0, w1); vColour = colour;
  vec2 p = a + d * vAt.x + vec2(-d.y, d.x) * vAt.y;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
}
// a round soft spot, as dense as \`dense\` in its middle
void spot(int c, vec2 at, float s, float dense, vec3 colour) { corner(c, at, at + vec2(0.01, 0), s, s, dense * 628.32 * s * s, dense * 628.32 * s * s, colour); }
void nothing() { gl_Position = vec4(2, 2, 2, 1); vAt = vec2(0); vEnds = vec3(1); vWide = vec2(0); vColour = vec3(0); }`;
const HAIR_LINES = `
layout(location = 0) in vec4 a0; layout(location = 1) in vec4 a1; layout(location = 2) in vec4 a2;
${HAIR_CORNER}
void main() { corner(gl_VertexID, a0.xy, vec2(a0.w, a1.x), a0.z, a1.y, a1.z * a2.w, a1.w * a2.w, a2.xyz); }`;
const HAIR_OVER = 'vec3 hairOver(vec3 under, vec4 d, float gain) { float a = d.a * gain; if (a < 1e-5) return under; float t = exp(-a); return under * t + d.rgb * (1.0 - t) / d.a; }';
