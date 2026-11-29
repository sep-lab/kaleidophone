// ============================================================================
//  TEMPLATE · SHADER -- a WebGL piece starts here.
//  Copy canvas/pieces/template-shader/ to canvas/pieces/<your-piece>/ and keep the contract:
//    * a pure function of time and the song: every uniform below is computed from t, the envelope and
//      the song's events -- nothing carried between frames, so workers split any window;
//    * the grid first (makeGrid): windows on the downbeat, lamps on the snare, the curl every two bars;
//    * one draw function for live, render and cover: the GL canvas is blitted onto live.js's stage.
//  piece.json "render": {"webgl": true} renders it on the GPU (render.mjs --browser gpu, the default on
//  a Mac; SwiftShader elsewhere, which is what CI has: slow, but the same picture).
// ============================================================================
const G = makeGrid({ bpm: 120, downbeat: 0, beatsPerBar: 4 });
const DUR = 16.0;
const SPEED = 1.6;                   // metres a second: a walk
const VARIANTS = { ending: { at: 14.0, options: ['droste', 'lightsout'], default: 'droste' } };
const SHUTTER = 0.5 / 24;            // a 180-degree shutter at 24 fps
const SUB = { render: 4, cover: 12, live: 1 };
const TITLE = 'NIGHT STREET';

function programs() {
  return {
    world: glProgram('world', GLSL_LIB + GLSL_DROSTE + WORLD_GLSL),
    fx: glProgram('fx', GLSL_LIB + WORLD_GLSL, { FXPASS: true }),
  };
}

// The camera: walking down the middle of the street, a slow sway, a breath on the kick. One spline
// through keys would do for a one-take camera; glLookAt's up hint and fallback keep the basis whole
// wherever the path looks straight up or down.
function cameraAt(t, kick) {
  const z = t * SPEED;
  const eye = [0.5 * Math.sin(t * 0.35), 1.65 + 0.04 * Math.sin(t * 2 * Math.PI / G.beat) - 0.05 * kick, z];
  const target = glV.add(eye, [0.15 * Math.sin(t * 0.21), -0.06, 1]);
  return { eye, cam: glLookAt(eye, target, [0, 1, 0], 0.02 * Math.sin(t * 0.5)) };
}

// Everything the world pass needs at song time t (a sub-frame's own time: the motion blur sees each moment).
function uniformsAt(t, env, ending) {
  const kicks = evList(EV, 'midi.kick'), snares = evList(EV, 'midi.snare');
  const kick = kicks.length ? evPulse(kicks, t, 0, 0.25) : clamp(2 * (env.bflux || 0) - 1);
  const snare = snares.length ? evPulse(snares, t, 0, 0.15) : clamp(2 * (env.hflux || 0) - 1);
  const bar = Math.max(0, G.barOf(t)), beat = G.beatOf(t);
  // every two bars the street curls up and lets go on the next downbeat: a fast rise, a snap back
  const ph = ((t - G.bt(0)) / (2 * G.bar)) % 1;
  const curl = bar >= 1 && bar < 7 ? Math.pow(Math.sin(Math.PI * Math.min(1, ph / 0.92)), 2) * (ph < 0.92 ? 1 : 0) : 0;
  // the windows go dark in batches on each downbeat: a sixteenth more of them per bar
  const dark = 0.25 + 0.06 * Math.floor(bar);
  const end = VARIANTS.ending.at;
  const lightsOut = ending === 'lightsout' && t >= end ? 1 + Math.floor((t - end) / G.beat * 2) : 0;
  const droste = ending === 'droste' && t >= end;
  const { eye, cam } = cameraAt(t, kick);
  return {
    uT: t, uKick: kick, uSnare: snare, uDark: Math.min(0.95, dark + (lightsOut ? 0.15 * lightsOut : 0)), uCurl: curl,
    uLampsOut: lightsOut, uDroste: droste ? 1 : 0, uDrosteZ: droste ? ease(clamp((t - end) / (DUR - end))) * 2.0 : 0,
    uRms: env.rms || 0, uEye: eye, uCam: cam.m,
  };
}

function frame(t, env, ending, sub) {
  glStage(PXW, PXH);
  const P = programs(), res = [PXW, PXH];
  // the world, sub frames inside the shutter, colour and hit distance at once (MRT), summed
  const acc = glAccumulate('world', PXW, PXH, sub, SHUTTER,
    (dt, i, T) => glDraw(P.world, { ...uniformsAt(t + dt, env, ending), uRes: res }, T, { blend: 'add' }), { count: 2 });
  // the effects pass reads both, divides once, and writes the GL canvas
  const u = uniformsAt(t, env, ending);
  glDraw(P.fx, { ...u, uRes: res, uTex: { tex: acc.tex[0], unit: 0 }, uDist: { tex: acc.tex[1], unit: 1 }, uN: sub,
    uFrame: Math.round(t * 24), uDrain: ending === 'lightsout' && t > VARIANTS.ending.at ? 0.6 : 0.15 * (1 - (env.rms || 0)) }, null);
  glBlit();
}

// the title, in ink over the GL frame: written on through the first bar, gone by the second
function title(t) {
  if (t >= G.bar) return;
  base();
  const fit = wordFit(TITLE, 0.7 * W, { max: 92, min: 64 }), h = fit.hgt, w = wordW(fit.lines[0], h);
  boilFrame(G.onTwos(t), 0.2);
  const u = clamp(t / (0.6 * G.bar)), fade = 1 - smooth(0.75 * G.bar, G.bar, t);
  ctx.globalAlpha = fade;
  word(fit.lines[0], (W - w) / 2, 780, h, '#efe6d2', LW(1.2 * h / 92), u);
  ctx.globalAlpha = 1;
}

function draw(t, env, flags = {}) {
  t = ((t % DUR) + DUR) % DUR;
  const ending = (flags.variant && flags.variant.ending) || VARIANTS.ending.default;
  frame(t, env, ending, MODE === 'live' ? SUB.live : SUB.render);
  title(t);
  return { renderer: GLX.renderer };
}

function cover(name) {
  const env = { rms: 0.5, bflux: 0, hflux: 0 };
  if (name === 'curl') frame(5.6, env, 'droste', SUB.cover);
  else frame(2.3, env, 'droste', SUB.cover);
}

boot({ bpm: G.bpm, dur: DUR, draw, cover, idleT: 2.3, root: 110, variants: VARIANTS });
