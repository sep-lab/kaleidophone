// TEMPLATE · SCENE: copy this folder to start a scene piece. Four balls, one for each beat of the bar. Every kick
// is a landing, and a ball that is to land on a kick has to jump two and a half beats before it: the hits are known
// ahead, so nothing here reacts to the music. It is there on time.
//
// Times are the piece's own: a beat takes 0.5 s here whatever the song's tempo is ("beat" below).
const BEAT = 0.5, FLIGHT = 2.5 * BEAT, GRAVITY = 15.5, RADIUS = 0.42;
let programs, sum, bloom, landings, snares, loopDur, pictures;

// ball k between its landings: [its height, how tall it stands, the seconds since it landed]
function ball(k, t) {
  const mine = landings[k];
  let i = -1; while (i + 1 < mine.length && mine[i + 1] <= t) i++;
  const since = i < 0 ? 9 : t - mine[i], next = i + 1 < mine.length ? mine[i + 1] - t : 9, up = FLIGHT - next;
  if (up > 0 && since > 0.12) return [0.5 * GRAVITY * up * next, 1 + 0.12 * Math.min(1, 6 * Math.abs(up / FLIGHT - 0.5)), since];
  // it is squashed, settles, and crouches before it jumps. The squash takes 40 ms to come: a pose that changes at
  // once is there twice in one picture, before and after, because the shutter is open across the hit
  const squash = 0.5 * smooth(0, 0.04, since) * Math.exp(-since / 0.08) * Math.cos(since * 22) + 0.22 * smooth(0.14, 0, -up);
  return [0, 1 - squash, since];
}

function world(t) {
  const balls = new Float32Array(16), rings = new Float32Array(16);
  for (let k = 0; k < 4; k++) {
    const x = (k - 1.5) * 0.95, z = (k % 2) * 0.55 - 0.2, [height, tall, since] = ball(k, t);
    balls.set([x, height + RADIUS * tall, z, tall], k * 4);
    rings.set([x, z, 0.35 + 3.4 * since, 1.6 * Math.exp(-since / 0.2)], k * 4);
  }
  // the camera goes round once in a loop, so its last place is its first
  const a = TAU * t / loopDur, eye = [0.8 * Math.sin(a), 1.7 + 0.3 * Math.cos(a), -5.6], look = [0, 1.75, 0];
  const f = [0, 1, 2].map(j => look[j] - eye[j]), l = Math.hypot(...f), fwd = f.map(x => x / l);
  const s = Math.hypot(fwd[2], fwd[0]), right = [fwd[2] / s, 0, -fwd[0] / s];
  const up = [fwd[1] * right[2] - fwd[2] * right[1], fwd[2] * right[0] - fwd[0] * right[2], fwd[0] * right[1] - fwd[1] * right[0]];
  const flare = 1.1 * pulseOf(t);
  return { uBall: balls, uRing: rings, uEye: eye, uRight: right, uUp: up, uFwd: fwd, uFocus: l, uLamp: [-2.6, 5.2, -1.6], uLampLight: [32 + 20 * flare, 27 + 11 * flare, 20 + 5 * flare] };
}
const pulseOf = t => snares.reduce((p, at) => (at <= t ? Math.max(p, 0.5 ** ((t - at) / 0.07)) : p), 0);

scene({
  beat: BEAT, idle: 1.2, live: 4,
  init({ canvas, song, dur, W, H, fps }) {
    chipOpen(canvas);
    programs = { world: chipProgram(WORLD_GLSL), blur: chipProgram(BLUR_GLSL), finish: chipProgram(FINISH_GLSL) };
    const w = Math.ceil(W / 4), h = Math.ceil(H / 4);
    sum = chipTarget(W, H); bloom = [chipTarget(w, h), chipTarget(w, h)];
    // song.loop: the loop's own hits, and again before and after it, so what lands on its first beat is
    // already falling at its end
    const kicks = song.loop('kick').map(x => x[0]);
    landings = [0, 1, 2, 3].map(k => kicks.filter(t => ((Math.round(t / BEAT) % 4) + 4) % 4 === k));
    snares = song.loop('snare').map(x => x[0]); loopDur = dur; pictures = fps;
  },
  // the picture of loop time t: n looks, each at its own moment of the open shutter (`open` of them long), its own
  // point of the pixel, of the lens and of the lamp, added up and divided
  frame(t, i, n, open) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, sum.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let k = 0; k < n; k++) {
      const s = sceneLook(k, n), lens = 0.035 * s.lens;
      chipDraw(programs.world, sum, { ...world(t + (s.time - 0.5) * 0.5 * open / pictures), uRes: [sum.w, sum.h], uLook: i * 97 + k,
        uPixel: [s.px - 0.5, s.py - 0.5], uLens: [lens * Math.cos(s.angle), lens * Math.sin(s.angle)], uOnLamp: [s.lens * Math.cos(s.angle * 1.7), s.lens * Math.sin(s.angle * 1.7)] });
    }
    gl.disable(gl.BLEND);
    const size = [bloom[0].w, bloom[0].h];
    chipDraw(programs.blur, bloom[0], { uFrom: sum, uSize: size, uStep: [1.6, 0], uOver: n });
    chipDraw(programs.blur, bloom[1], { uFrom: bloom[0], uSize: size, uStep: [0, 1.6], uOver: 0 });
    chipDraw(programs.finish, null, { uSum: sum, uBloom: bloom[1], uRes: [sum.w, sum.h], uLooks: n, uFrame: i });
  },
});
