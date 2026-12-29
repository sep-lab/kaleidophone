// S(EP), the mix: five films, whole, and four joins where one becomes the next, picture to picture. Then the five words.
//
// The films are the pieces beside this one (piece.json "uses"), and none of them knows about it. Each was made to a song
// of its own; here all five play to one song at one tempo, because their cues are written on a score clock.
//   paper to salt    the wall was paper too, and what is behind it is the next film (its own first beat, backwards)
//   salt to wool     into the red ink of the title, and out of a red knot
//   wool to balls    the light goes down until three white knots are left
//   balls to bulbs   the third dot begins to glow, and rises
(() => {
const PLAY = [['emrooz-pad', 0], ['naboodam-salt', 8], ['farda-carpet', 19], ['shayad-dots', 27], ['nabasham-bulbs', 37]], CODA = 47; // the bar each film starts at
const [PAPER, SALT, WOOL, BALLS, BULBS] = PLAY.map(p => p[0]), LOOKS = 30; // at 30 looks every film gets as many as it was made with
const INTO_INK = 0.33, OUT_OF_KNOT = 0.36, LIGHT_DOWN = 0.43, DOT_RISES = 0.53; // seconds; the last is half a frame longer than its way up to the bar line
// the words: [film, the bar of it that is seen, how fast it goes on, what is cut out of it, where it hangs], in pixels of 1080 x 1920
const WORDS = [
  [PAPER, 5.25, 0.55, [78, 210, 860, 892], [542, 0, 538, 558]], [SALT, 10.30, 0.3, [130, 160, 700, 726], [0, 0, 538, 558]],
  [WOOL, 7.15, 0.25, [240, 790, 600, 575], [542, 562, 538, 516]], [BALLS, 7.95, 0.6, [20, 660, 800, 770], [0, 562, 538, 516]],
  [BULBS, 8.83, 0.5, [240, 312, 808, 628], [0, 1082, 1080, 838]]];
let gl, prog, tex, size, bar, open;

// ---------------------------------------------------------------- the five stages, each opened when it is first needed
async function stage(id) {
  if (!open.has(id)) {
    const film = scenePart(id, PLAY.find(p => p[0] === id)[1], { ...size, samples: 1, set: id === PAPER ? { behind: saltBehind } : {} });
    open.set(id, film); await film.init();
  }
  return open.get(id);
}
let now = { i: 0, n: 1 };
const looks = (id, share = 1) => Math.max(1, Math.round(now.n * share * USES[id].samples / LOOKS));
// the picture of a film, t seconds after it started
async function picture(id, t, share) { const s = await stage(id); await s.draw(clamp(t, 0, s.dur - 1e-4), now.i, looks(id, share)); return s.canvas; }
// what EMROOZ's last hole shows: the salt, falling towards the lens. It is the first beat of that film, mirrored at the bar line
const saltBehind = t => picture(SALT, 8 * bar - t, 0.6);

// ---------------------------------------------------------------- the screen
const load = (unit, canvas) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex[unit]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas); };
const u = name => gl.getUniformLocation(prog, name);
function show(join, q = 0, dq = 0, from = [0, 0], to = [0, 0]) {
  gl.viewport(0, 0, size.W, size.H); gl.uniform1i(u('join'), join); gl.uniform1f(u('q'), q); gl.uniform1f(u('dq'), dq); gl.uniform2f(u('from'), ...from); gl.uniform2f(u('to'), ...to);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

scene({
  idle: 194, live: 1,
  async init({ canvas, song, W, H, fps, live }) {
    size = { W, H, fps }; bar = 4 * song.period; open = new Map();
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
    prog = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, JOIN_VS], [gl.FRAGMENT_SHADER, JOIN_FS]]) {
      const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'a shader did not compile'); gl.attachShader(prog, s);
    }
    gl.linkProgram(prog); gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray());
    tex = ['a', 'b', 'c', 'd', 'e'].map((name, k) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u(name), k);
      for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); return t;
    });
    WORDS.forEach(([, , , cut, cell], k) => { gl.uniform4f(u(`cut[${k}]`), ...cut); gl.uniform4f(u(`cell[${k}]`), ...cell); });
    if (live) for (const [id] of PLAY) await stage(id); // a page that plays can't stop to build a world
  },
  async frame(t, i, n) {
    now = { i, n };
    const at = k => t - PLAY[k][1] * bar, step = 0.5 / size.fps; // seconds since film k began; how far the shutter goes
    const coda = t - CODA * bar;
    if (coda >= 0) { // the words, one on every beat
      for (let k = 0; k < 5; k++) {
        const s = coda - k * bar / 4, [id, from, speed] = WORDS[k];
        gl.uniform1f(u(`lit[${k}]`), s < -1e-6 ? 0 : 1 + 1.5 * Math.exp(-s / 0.055));
        if (s >= -1e-6) { const c = await picture(id, from * bar + s * speed, 0.5); load(k, c); }
      }
      return show(4);
    }
    if (at(4) >= DOT_RISES - 0.5) { load(0, await picture(BULBS, at(4))); return show(0); }
    if (at(4) >= -0.5) { // before the bar line the room is as dark as at its end
      load(0, await picture(BALLS, at(3))); load(1, await picture(BULBS, at(4) < 0 ? 1e9 : at(4)));
      return show(3, (at(4) + 0.5) / DOT_RISES, 0, [440, 1066], [420, 582]);
    }
    if (at(3) >= 0) { load(0, await picture(BALLS, at(3))); return show(0); }
    if (at(2) >= OUT_OF_KNOT) {
      // the carpet hangs still for a bar, and there it runs a little faster, to be at its last picture when the light goes down
      const own = at(2) + LIGHT_DOWN * smooth(6.6 * bar, 7.4 * bar, at(2)), q = 1 + at(3) / LIGHT_DOWN;
      load(0, await picture(WOOL, own));
      if (q <= 0) return show(0);
      load(1, await picture(BALLS, 0));                                  // the chat's first picture, its three dots at rest until the bar line
      return show(2, q, 0, [390, 790], [180, 1066]);                     // the first of the three white knots, and the first dot
    }
    if (at(2) >= -INTO_INK) {
      load(0, await picture(SALT, at(1))); load(1, await picture(WOOL, at(2)));
      return show(1, at(2) < 0 ? 1 + at(2) / INTO_INK : 1 + at(2) / OUT_OF_KNOT, step / INTO_INK, [619, 502], [460, 516]); // the bowl of the ن, and a knot in the top row
    }
    const k = at(1) >= 0 ? 1 : 0;
    load(0, await picture(PLAY[k][0], at(k))); show(0);
  },
});
})();
