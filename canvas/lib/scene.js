'use strict';
/* ============================================================================
   kaleidophone canvas lib -- scene.js
   The stage for a scene piece: one that draws a whole scene on the graphics
   chip itself -- geometry, shadow maps, a ray tracer, several looks per picture
   -- instead of drawing on a 2D canvas. It stands where live.js stands for the
   other pieces: a scene piece's "lib" is ["core", "scene"]. Needs: core.js

   The contract is one call, at the end of the piece's last module:

     scene({
       beat: 0.5,                     optional: the piece's own clock (below)
       async init({ canvas, song, dur, W, H, fps, samples, set, live }) { ... },
       frame(t, i, n, open, ear) { ... },  draw the picture of loop time t: frame number i, from n looks
       hears: true,                   optional: the piece can listen (below)
     });

   - The film is a LOOP: a whole number of bars of the song, "scene": {"bar", "bars"} in
     piece.json. t runs from 0 to dur and the picture at dur is the picture at 0.
   - The same t gives the same picture: no clock, no Math.random (hashOf and rng are here),
     nothing kept from the frame before. Whatever is slow -- a simulation, a baked texture --
     is computed once, in init. Then any page can draw any frame.
   - The hits are known ahead: song.kick, .snare, .hat, .crash = [[time, strength], ...] in loop
     time, from the song pack, so a thing can start falling before the hit it lands on.
     song.loop('kick') is the loop's own hits and the same again before and after it: what lands
     on the first beat is already falling at the end.
   - n, "looks per picture", is the one quality dial (piece.json render.samples, --samples):
     n moments inside the open shutter, each with the camera moved inside the pixel and the lens,
     added up in a float target (sceneLook has the points). A draft and CI take 1 to 4 looks, a
     film 14 to 96.
   - open: how many times longer than usual the shutter is open, 1 but for the beats piece.json
     lists in scene.calm: [[24, 28, 4]] opens it four times as long from beat 24 to beat 28. A
     passage that flashes more than three times a second is a passage with too short a shutter;
     the stage takes as many more looks there, so it is the same picture over a longer time.
   - beat: the seconds one beat takes on the clock the piece was choreographed on. The stage
     stretches that clock onto the song's grid, so times written on the grid of a 0.5 s beat stay
     on the grid of any song (docs/TECHNIQUES.md, "a score clock"). Without it: loop seconds.

   - hears: a piece that lists "listen" in its lib can be spoken to on its live page: hold it and
     it speaks, or press M and speak into the microphone. frame then gets an Ear as well, and the
     words heard so far instead of the song's hits; t is the seconds since it began to listen. It
     is the same picture of the same score, only the score is being written. frame returns true
     when its story is told: the ear forgets, and it begins again.

   Modes, off the URL, as every piece: live (click: the loop, with the song pack's drums played
   by a small synthesiser), ?render=1 (tools/render.mjs and still.mjs). A dropped track can't
   drive a scene piece: it needs its hits before they are heard.
   ============================================================================ */

// ---------------------------------------------------------------- small helpers, no state
// (clamp, lerp and smooth are core.js's.) These four take k in 0..1 and don't clamp it: outBack goes past 1 and settles
const outBack = (k, s = 1.7) => 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2;
const outCubic = k => 1 - (1 - k) ** 3;
const inOut = k => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const outExpo = k => (k >= 1 ? 1 : 1 - 2 ** (-10 * k));
// hashOf(1), hashOf(3, 7): the same number every time, 0 to 1, for any number of arguments
const hashOf = (...n) => {
  let h = 2166136261;
  for (const x of n) { h ^= Math.floor(x * 65536) | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; h = Math.imul(h, 1274126177); h ^= h >>> 16; }
  return (h >>> 0) / 4294967296;
};
// rng(7): a seeded generator, for things made once in init
const rng = seed => {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
// the i-th of n looks: a point in the pixel, one on the lens and a moment in the shutter, all in [0, 1), well
// spread for any n (the R2 sequence for the pixel, the golden angle for the lens, base 2 for the time)
const sceneLook = (i, n) => {
  let k = i + 1, f = 1, r = 0;
  while (k > 0) { f /= 2; r += f * (k % 2); k = Math.floor(k / 2); }
  return { px: (0.5 + i * 0.7548776662466927) % 1, py: (0.5 + i * 0.5698402909980532) % 1, lens: Math.sqrt((i + 0.5) / n), angle: i * 2.399963229728653, time: r };
};

// ---------------------------------------------------------------- the song, in loop time
// S is what the build baked from the song pack (tools/lib/scene.mjs): the window, its hits, the curves the piece
// asked for. rate turns song seconds into the piece's clock.
function sceneSong(S, rate = 1) {
  const cut = l => (l || []).map(([t, v]) => [(t - S.t0) * rate, v]);
  const lists = { kick: cut(S.hits.kick), snare: cut(S.hits.snare), hat: cut(S.hits.hat), crash: cut(S.hits.crash) };
  const per = S.period * rate, dur = S.dur * rate, beats = [], bars = [];
  for (let k = -8; k * per < dur + 4 * per + 1e-9; k++) { beats.push(k * per); if (k % 4 === 0) bars.push(k * per); }
  const last = (l, t) => { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if ((l[m][0] ?? l[m]) <= t + 1e-6) a = m + 1; else b = m; } return a - 1; };
  return {
    ...lists, beats, bars, period: per, dur, tempo: 60 / per,
    // the strong hits only: song.strong('snare', 0.5)
    strong: (k, min = 0.5) => lists[k].filter(x => x[1] >= min),
    // the loop's own hits, and the same a loop earlier and a loop later: a film that repeats has no hits but these
    loop: k => { const own = lists[k].filter(x => x[0] > -1e-6 && x[0] < dur - 1e-6); return [-dur, 0, dur].flatMap(o => own.map(([t, v]) => [t + o, v])); },
    // the last hit at or before t: { i, t, v, age }, or null
    last: (l, t) => { const i = last(l, t); return i < 0 ? null : { i, t: l[i][0] ?? l[i], v: l[i][1] ?? 1, age: t - (l[i][0] ?? l[i]) }; },
    // the hits as a decaying pulse, 0 to 1, halved every `half` seconds
    pulse: (l, t, half = 0.08) => { let p = 0; for (let i = last(l, t), k = i; k >= 0 && k > i - 4; k--) p = Math.max(p, (l[k][1] ?? 1) * 0.5 ** ((t - (l[k][0] ?? l[k])) / half)); return p; },
    // where t is in beats, and in bars, from the loop's first
    beat: t => t / per, bar: t => t / (4 * per),
    // a loudness curve of the song pack, 0 to about 1 (piece.json scene.env names the ones to bake)
    env: (k, t) => { const e = S.env[k]; if (!e) throw new Error(`song.env("${k}"): list it in piece.json scene.env`); const x = clamp((t / rate + S.t0 - S.env.from) * S.env.hz, 0, e.length - 1), i = Math.floor(x); return lerp(e[i], e[i + 1] ?? e[i], x - i); },
  };
}

// ---------------------------------------------------------------- the stage
/* global SCENE */
function sceneFind() { return document.getElementById('c'); }
// how many times longer than usual the shutter is open, t seconds into the loop: S.calm = [[from, to, times], ...] in
// beats, over a quarter of a beat at either end
function sceneShutter(S, t) {
  let open = 1;
  for (const [a, b, times] of S.calm || []) { const x = t / S.period; open = Math.max(open, 1 + (times - 1) * smooth(0, 0.25, Math.min(x - a, b - x))); }
  return open;
}
function sceneOpen(piece, S, canvas, { W, H, fps, samples, set = {}, live = false }) {
  const rate = piece.beat ? piece.beat / S.period : 1, song = sceneSong(S, rate), dur = song.dur;
  canvas.width = W; canvas.height = H;
  return {
    canvas, song, dur, rate, t0: S.t0,
    // fps goes in as pictures per second of the piece's own clock, so "half a frame of shutter" stays half a frame
    init: () => piece.init({ canvas, song, dur, W, H, fps: fps / rate, samples, set, live }),
    // seconds of the loop (not wrapped), the frame number, the looks
    async draw(t, i, n = samples) {
      const open = sceneShutter(S, t);
      await piece.frame(t * rate, i, Math.max(1, Math.round(n * open)), open);
      // the system may take the chip back (several films at once): never show a picture that wasn't drawn.
      // tools/render.mjs knows this message, and draws the picture again on a fresh page
      const gl = canvas.getContext('webgl2');
      if (gl && gl.isContextLost()) throw new Error('the graphics chip was reset');
    },
    // the picture of what an ear has heard by now, t seconds since it began to listen
    hear: (t, i, n, ear) => piece.frame(t, i, n, 1, ear),
  };
}
// A piece inside a piece: the join of several (piece.json "uses", pieces/sep-mix). The build puts each piece it
// uses into the page whole, closed in a function of its own; USES[id] is what that piece handed to scene(), with
// its bars and its looks. This opens one on a canvas of its own, to play from bar `bar` of this loop on. It gets
// this song's hits at this song's tempo, and its score clock does the rest.
/* global USES */
function scenePart(id, bar, { W, H, fps, samples, set }) {
  const u = USES[id], at = SCENE.t0 + bar * 4 * SCENE.period;
  if (!u) throw new Error(`scenePart("${id}"): list it in piece.json "uses" (there: ${Object.keys(USES).join(', ')})`);
  return sceneOpen(u, { ...SCENE, t0: at, dur: u.bars * 4 * SCENE.period, bar: SCENE.bar + bar, bars: u.bars, calm: u.calm }, document.createElement('canvas'), { W, H, fps, samples: samples || u.samples, set });
}

function scene(piece) {
  if (typeof SCENE === 'undefined') throw new Error('scene.js: no song baked into this page (piece.json needs "scene": {"bar", "bars"}, and the build a song pack)');
  const Q = new URLSearchParams(location.search), canvas = sceneFind();
  const wrap = t => { const u = t % SCENE.dur; return u < 0 ? u + SCENE.dur : u; };
  window.piece = { t0: SCENE.t0, dur: SCENE.dur, bars: SCENE.bars };
  if (Q.get('render') !== '1') { scenePlay(piece, canvas); return; }
  let stage = null;
  window.__init = async (o = {}) => {
    await document.fonts.ready;
    stage = sceneOpen(piece, SCENE, canvas, { W: +Q.get('w') || 1080, H: +Q.get('h') || 1920, fps: o.fps || 30, samples: o.samples || 8, set: o.set || {} });
    await stage.init();
    await document.fonts.ready;
  };
  // p.t: song seconds; or p.beat: beats into the loop (covers). p.i: the frame number, which seeds the grain
  window.__frame = async p => {
    if (!stage) throw new Error('__frame before __init');
    const t = wrap(p.beat !== undefined ? p.beat * SCENE.period : p.t - SCENE.t0);
    await stage.draw(t, p.i || 0, p.n);
  };
  // the picture of what an ear has heard by now, t seconds since it began: what somebody said once can be drawn again, as big as a film
  if (piece.hears) window.__hear = (t, i, n, ear) => stage.hear(t, i, n, ear);
  window.__ready = true;
}

// ---------------------------------------------------------------- live: the loop, and the drums it is drawn to
/* global Ear, fingerVoice, openMicrophone */
function scenePlay(piece, canvas) {
  const hint = document.getElementById('hint'), say = s => { if (hint) { hint.textContent = s; hint.classList.toggle('off', !s); } };
  const title = hint ? hint.textContent : '', h = Math.min(1280, Math.round(innerHeight * Math.min(2, devicePixelRatio || 1) / 2) * 2), w = Math.round(h * 9 / 32) * 2;
  const hears = piece.hears && typeof Ear !== 'undefined', how = hears ? 'click to play, hold to speak for it, M to speak yourself' : 'click to play';
  let stage = null, ac = null, start = 0, on = false, n = piece.live || 2, slow = 0, i = 0, next = 0, drums = null, ear = null, since = 0, held = -1, mic = null, hold = 0;
  canvas.style.height = '100vh'; canvas.style.width = 'auto';
  const seconds = () => performance.now() / 1000;
  const boot = async () => {
    say(`${title}  drawing the scene…`);
    await new Promise(r => setTimeout(r, 30));
    try { stage = sceneOpen(piece, SCENE, canvas, { W: w, H: h, fps: 30, samples: n, live: true }); await stage.init(); await stage.draw(((piece.idle || 0) * SCENE.period) % SCENE.dur, 0, 4); say(`${title}  ${how}`); } catch (e) { say(`${title}  this browser could not draw it: ${e.message.slice(0, 120)}`); throw e; }
  };
  const loop = async () => {
    if (!on && !ear) return;
    const t0 = performance.now();
    if (ear) {
      const t = seconds() - since; ear.hear(t, mic ? mic.rms() : fingerVoice(held < 0 ? -1 : t - held));
      if (await stage.hear(t, i++, n, ear)) { ear.forget(); since = seconds(); held = -1; }
    } else {
      const now = ac.currentTime - (ac.outputLatency || 0) - start;
      while (next < now + 0.25) { drums(next, start); next += 0.05; }
      await stage.draw(((now % SCENE.dur) + SCENE.dur) % SCENE.dur, i++, n);
    }
    // as many looks as this machine draws in time
    slow = slow * 0.8 + (performance.now() - t0) * 0.2;
    if (slow > 34 && n > 1) { n--; slow = 24; } else if (slow < 12 && n < 12) { n++; slow = 20; }
    requestAnimationFrame(loop);
  };
  const quiet = () => { if (ac && on) ac.suspend(); on = false; };
  const hush = () => { ear = null; held = -1; if (mic) mic.close(); mic = null; };
  const play = () => {
    if (!stage) return;
    if (ear) { hush(); say(`${title}  ${how}`); return; }
    if (!ac) ac = new AudioContext();
    if (!drums) { drums = sceneDrums(ac, SCENE); start = ac.currentTime + 0.12; next = 0; }
    on = !on;
    if (on) { ac.resume(); say(''); requestAnimationFrame(loop); } else { ac.suspend(); say(`${title}  ${how}`); }
  };
  // held: the piece begins to listen, to a finger; `mic` is a microphone that somebody has said yes to
  const listen = () => { if (ear) return; quiet(); ear = new Ear(); since = seconds(); say(''); requestAnimationFrame(loop); };
  if (!hears) addEventListener('click', play);
  else {
    addEventListener('pointerdown', () => { if (!stage) return; clearTimeout(hold); hold = setTimeout(() => { hold = 0; listen(); if (!mic) held = seconds() - since; }, 220); });
    addEventListener('pointerup', () => { if (hold) { clearTimeout(hold); hold = 0; play(); } held = -1; });
    addEventListener('keydown', async e => {
      if (!stage || (e.key !== 'm' && e.key !== 'M') || mic) return;
      try { ac ||= new AudioContext(); if (on) quiet(); await ac.resume(); const m = await openMicrophone(ac); listen(); mic = m; say('Say something. Nothing is kept, nothing is sent.'); setTimeout(() => mic === m && say(''), 4000); } catch { say(`${title}  no microphone: hold it instead`); }
    });
  }
  boot();
}
// the song pack's hits as sound: a sine that falls, filtered noise. For a page that has no song in it
function sceneDrums(ac, S) {
  const out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination);
  const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = noise.getChannelData(0), r = rng(3);
  for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
  const burst = (at, v, type, f, q, len) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(0.0008, at + len); s.connect(b).connect(g).connect(out); s.start(at, hashOf(at) * 0.5, len + 0.02); };
  const play = {
    kick(at, v) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(130, at); o.frequency.exponentialRampToValueAtTime(44, at + 0.1); g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(0.0008, at + 0.32); o.connect(g).connect(out); o.start(at); o.stop(at + 0.34); },
    snare(at, v) { burst(at, v * 0.55, 'bandpass', 1900, 0.7, 0.17); }, hat(at, v) { burst(at, v * 0.16, 'highpass', 7500, 0.7, 0.05); }, crash(at, v) { burst(at, v * 0.2, 'highpass', 4200, 0.5, 1.1); },
  };
  // schedules every hit of the 50 ms slice that starts `slice` seconds after `start`: this lap's, and where the slice
  // goes over the seam, the next lap's first ones
  return (slice, start) => { const lap = Math.floor((slice + 1e-9) / S.dur) * S.dur, a = slice - lap; for (const k in play) for (const [t, v] of S.hits[k] || []) { const u = t - S.t0; if (u > -1e-6 && u < S.dur - 1e-6) for (const at of [u, u + S.dur]) if (at >= a - 1e-9 && at < a + 0.05 - 1e-9) play[k](start + lap + at, v); } };
}
