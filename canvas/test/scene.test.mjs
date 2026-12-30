// Scene pieces without a browser: lib/scene.js's arithmetic (the looks, the song in loop time, the shutter),
// what the build bakes from a song pack (tools/lib/scene.mjs), and that every scene piece here is a loop of
// whole frames. What they draw is checked by the golden frames and by test/scene-render.test.mjs, in Chromium.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadLibWith, CANVAS } from './helpers.mjs';

delete process.env.KALEIDOPHONE_PIECES;
const { sceneWindow, sceneHits, sceneBake, DRUMS } = await import('../tools/lib/scene.mjs');
const { listPieces, loadPiece, loadDriver, loadSong, RunError } = await import('../tools/lib/common.mjs');
const { synthFor, synthesize } = await import('../tools/synth.mjs');
const L = loadLibWith(['core', 'scene'], ['hashOf', 'rng', 'sceneLook', 'sceneSong', 'sceneShutter', 'sceneDrums', 'outBack', 'outCubic', 'inOut', 'outExpo']);
const near = (a, b, e = 1e-9, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} is not ${b}`);

const pack = (over = {}) => ({
  fps: 100, dur: 40, bpm: 120, downbeat: 0.5, rms: Array.from({ length: 4000 }, (_, i) => i / 4000),
  events: { midi: { kick: [[2.5, 1], [3, 0.8], [4.5, 1], [10.5, 0.3]], snare: [[3.0, 0.4], [5, 0.9]], hat: [], crash: [[2.5, 1]] } }, ...over,
});

// ---------------------------------------------------------------- the lib
test('hashOf and rng: the same numbers every time, between 0 and 1, and not all alike', () => {
  assert.equal(L.hashOf(3, 7), L.hashOf(3, 7));
  assert.notEqual(L.hashOf(3, 7), L.hashOf(7, 3));
  const a = L.rng(7), b = L.rng(7), xs = Array.from({ length: 1000 }, a);
  assert.deepEqual(Array.from({ length: 1000 }, b), xs);
  assert.ok(xs.every(x => x >= 0 && x < 1));
  near(xs.reduce((p, x) => p + x, 0) / xs.length, 0.5, 0.03, 'the mean');
});

test('the four curves start at 0 and end at 1', () => {
  for (const f of ['outBack', 'outCubic', 'inOut', 'outExpo']) { near(L[f](0), 0, 1e-6, f); near(L[f](1), 1, 1e-6, f); }
  assert.ok(L.outBack(0.7) > 1, 'outBack goes past its end and settles');
});

test('sceneLook: n looks cover the pixel, the lens and the shutter evenly, for any n', () => {
  for (const n of [1, 2, 5, 14, 24, 96]) {
    const looks = Array.from({ length: n }, (_, k) => L.sceneLook(k, n));
    for (const k of ['px', 'py', 'lens', 'time']) assert.ok(looks.every(l => l[k] >= 0 && l[k] < 1), `${k}, n ${n}`);
    // on average in the middle of the pixel and of the shutter: a picture isn't shifted by its number of looks
    for (const k of ['px', 'py', 'time']) near(looks.reduce((a, l) => a + l[k], 0) / n, 0.5, n < 14 ? 0.26 : 0.1, `${k}, n ${n}:`);
  }
  const times = Array.from({ length: 16 }, (_, k) => L.sceneLook(k, 16).time).sort((a, b) => a - b);
  times.slice(1).forEach((x, i) => near(x - times[i], 1 / 16, 1 / 16 + 1e-9, 'gap'));
});

test('sceneSong: hits, beats and curves in loop time, stretched onto the piece\'s own clock', () => {
  const S = sceneBake('x', { bar: 1, bars: 2, env: ['rms'] }, pack());            // from 2.5 s, 4 s long
  const song = L.sceneSong(S), slow = L.sceneSong(S, 1.2);                        // a beat of 0.5 s and one of 0.6 s
  assert.deepEqual([...song.kick].map(h => [...h]), [[0, 1], [0.5, 0.8], [2, 1]]);
  near(song.dur, 4); near(song.period, 0.5); near(song.tempo, 120);
  near(slow.dur, 4.8); near(slow.kick[1][0], 0.6); near(slow.kick[2][0], 2.4, 1e-9, 'a hit on a beat stays on that beat:');
  near(song.beat(1.5), 3); near(song.bar(4), 2);
  assert.deepEqual([...song.strong('snare', 0.5)].map(h => [...h]), [[2.5, 0.9]]);
  assert.equal(song.last(song.kick, -1), null);
  assert.deepEqual({ ...song.last(song.kick, 1.9) }, { i: 1, t: 0.5, v: 0.8, age: 1.4 });
  near(song.pulse(song.kick, 0, 0.1), 1); near(song.pulse(song.kick, 0.1, 0.1), 0.5); assert.equal(song.pulse(song.kick, -0.5), 0);
  near(song.env('rms', 0), 250 / 4000, 2e-3); near(slow.env('rms', 4.8), 650 / 4000, 2e-3);
  assert.throws(() => song.env('bass', 0), /list it in piece\.json scene\.env/);
});

test('sceneSong.loop: the loop\'s own hits, a loop earlier and a loop later as well', () => {
  const song = L.sceneSong(sceneBake('x', { bar: 1, bars: 2 }, pack()));
  assert.deepEqual([...song.loop('kick')].map(h => h[0]), [-4, -3.5, -2, 0, 0.5, 2, 4, 4.5, 6]);
  assert.deepEqual([...song.loop('hat')], []);
});

test('the shutter: open longer in the beats scene.calm lists, softly at both ends, and nowhere else', () => {
  const S = { period: 0.5, calm: [[8, 12, 4]] };
  assert.equal(L.sceneShutter({ period: 0.5 }, 5), 1);
  for (const beat of [0, 7.9, 8, 12, 12.1, 30]) assert.equal(L.sceneShutter(S, beat * 0.5), 1, `beat ${beat}`);
  for (const beat of [8.25, 10, 11.75]) near(L.sceneShutter(S, beat * 0.5), 4, 1e-9, `beat ${beat}`);
  const soft = L.sceneShutter(S, 8.1 * 0.5); assert.ok(soft > 1 && soft < 4, `half open at first (${soft})`);
});

test('the live drums: every lap plays the loop\'s own hits, the one on its first beat too', () => {
  const at = [], param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
  const node = () => ({ gain: param, frequency: param, Q: {}, connect: x => x, start(t) { at.push(t); }, stop() {} });
  const ac = { sampleRate: 8, createGain: node, createOscillator: node, createBiquadFilter: node, createBufferSource: node, createBuffer: () => ({ getChannelData: () => [] }) };
  // a loop that is no whole number of the slices the page schedules, and a kick on either side of it
  const S = { t0: 3, dur: 4.1667, hits: { kick: [[2.9, 1], [3, 1], [3.03, 1], [5, 1], [7.16, 1], [7.1667, 1]] } }, drums = L.sceneDrums(ac, S);
  for (let k = 0; k * 0.05 < 3 * S.dur; k++) drums(k * 0.05, 100);
  const played = at.filter(t => t < 100 + 3 * S.dur - 1e-6), want = [0, 1, 2].flatMap(lap => [0, 0.03, 2, 4.16].map(u => 100 + lap * S.dur + u));
  assert.equal(played.length, want.length, `${played.map(t => (t - 100).toFixed(3)).join(' ')}`);
  played.sort((a, b) => a - b).forEach((t, i) => near(t, want[i], 1e-6, `hit ${i}:`));
});

// ---------------------------------------------------------------- the song pack
test('sceneWindow: whole bars on the song\'s grid; anything else is said in one line', () => {
  assert.deepEqual(sceneWindow('x', { bar: 4, bars: 8 }, pack()), { t0: 8.5, dur: 16, period: 0.5, bpm: 120, bar: 4, bars: 8 });
  assert.equal(sceneWindow('x', { bars: 8 }, pack()).t0, 0.5, 'bar 0 is the first downbeat');
  const bad = (scene, re, p = pack()) => assert.throws(() => sceneWindow('x', scene, p), e => e instanceof RunError && !e.message.includes('\n') && re.test(e.message));
  bad([], /must be an object/); bad({ bar: 1.5, bars: 2 }, /whole numbers/); bad({ bar: 1, bars: 0 }, /"bars" at least 1/);
  bad({ bar: 18, bars: 4 }, /bars 18 to 22 end at 44\.50 s, after the song \(40\.00 s\)/);
  bad({ bars: 2 }, /no grid/, pack({ bpm: undefined }));
  bad({ bars: 2, calm: [[4, 2, 3]] }, /"calm" lists \[from, to, times\]: beats of the loop \(0 to 8\)/); bad({ bars: 2, calm: [[0, 9, 3]] }, /"calm"/); bad({ bars: 2, calm: [[0, 4]] }, /"calm"/);
});

test('a scene starts on its first picture at any tempo: the tools\' first moment is the page\'s', async () => {
  const piece = loadPiece('template-scene'), drv = await loadDriver(piece); let up = 0;
  for (const bpm of [83, 97.3, 100, 113.7, 117, 120, 128.4, 133]) {
    const song = pack({ bpm }), page = sceneBake('x', piece.spec.scene, song), first = +drv.window(song).t0.toFixed(6);   // render.mjs's --t0
    assert.equal(first, page.t0, `${bpm} BPM: the first picture is ${(first - page.t0).toExponential(1)} s off the loop's start, and before it is the loop's end`);
    if (sceneWindow('x', piece.spec.scene, song).t0 < page.t0 - 1e-6) up++;
  }
  assert.ok(up >= 2, 'some of these grids start between two of the page\'s decimals, nearer to the later one');
});

test('sceneHits: the pack\'s drum parts; a song without any gets them from its flux, on the sixteenths', () => {
  assert.deepEqual(sceneHits(pack()).kick, [[2.5, 1], [3, 0.8], [4.5, 1], [10.5, 0.3]]);
  assert.deepEqual(Object.keys(sceneHits(pack())), DRUMS);
  const flat = () => Array(1000).fill(0), low = flat(), high = flat();
  const bump = (a, i, v) => { a[i - 1] = v / 2; a[i] = v; a[i + 1] = v / 2; };
  bump(low, 52, 0.9); bump(low, 100, 0.6); bump(low, 150, 0.1); bump(low, 200, 0.4); bump(high, 77, 0.8); bump(high, 101, 0.7); bump(high, 150, 0.3);
  const h = sceneHits({ fps: 100, dur: 10, bpm: 120, downbeat: 0.5, bflux: low, hflux: high });
  assert.deepEqual(h.kick.map(x => x.map(v => +v.toFixed(3))), [[0.5, 0.9], [1, 0.6]], 'moved onto the grid; the weak ones are no kicks');
  assert.deepEqual(h.snare.map(x => +x[0].toFixed(3)), [1], 'strong, and on two'); assert.deepEqual(h.hat.map(x => +x[0].toFixed(3)), [0.75, 1.5]);
  // a pack from `kaleidophone envelope` is quantised to whole numbers
  assert.deepEqual(sceneHits({ fps: 100, dur: 10, bpm: 120, downbeat: 0.5, quantize: 100, bflux: low.map(v => Math.round(v * 100)), hflux: flat() }).kick.length, 2);
});

test('sceneBake: a slice of the song, not the song; the pack\'s own scale is undone', () => {
  const S = sceneBake('x', { bar: 4, bars: 2, env: ['rms'], calm: [[0, 2, 3]] }, pack({ synthetic: true, quantize: 10, rms: Array(4000).fill(5) }));
  assert.equal(S.synthetic, true); assert.deepEqual(S.calm, [[0, 2, 3]]);
  assert.deepEqual(S.hits.kick, [[4.5, 1], [10.5, 0.3]], 'only the hits from two bars before the loop to one after');
  assert.ok(S.env.rms.length < 320 && S.env.rms.every(v => v === 0.5), `${S.env.rms.length} values at ${S.env.hz} Hz`);
  assert.equal(sceneBake('x', { bar: 4, bars: 2 }, pack()).calm, undefined);
  assert.throws(() => sceneBake('x', { bar: 4, bars: 2, env: ['voice'] }, pack()), /scene\.env asks for "voice"/);
});

// ---------------------------------------------------------------- the pieces
const scenes = listPieces().filter(id => loadPiece(id).spec.scene);
test('the scene pieces, the template among them', () => { assert.ok(scenes.length >= 6 && scenes.includes('template-scene'), scenes.join(', ')); });

for (const id of scenes) {
  test(`${id}: a loop of whole frames of its twin, with its covers and its gallery clip inside it`, async () => {
    const { spec, dir } = loadPiece(id), song = loadSong(synthFor(id)), w = sceneWindow(id, spec.scene, song), fps = spec.render.fps;
    near(w.dur * fps, Math.round(w.dur * fps), 1e-3, 'frames in the loop:');
    assert.equal(spec.render.webgl, true); assert.ok(Number.isInteger(spec.render.samples) && spec.render.samples >= 1);
    assert.deepEqual(spec.lib.filter(l => !['core', 'scene', 'gl', 'chip', 'hairs', 'letters', 'listen'].includes(l)), [], 'a scene piece has no 2D stage');
    for (const c of spec.covers.variants) assert.ok(c.beat >= 0 && c.beat < w.bars * 4, `cover ${c.name} at beat ${c.beat} of ${w.bars * 4}`);
    const g = spec.gallery; assert.ok(g.t0 >= w.t0 - 1e-3 && g.t0 + g.dur <= w.t0 + w.dur + 1e-2, `gallery ${g.t0} + ${g.dur} s, the loop is ${w.t0.toFixed(3)} + ${w.dur.toFixed(3)}`);
    assert.ok(!fs.existsSync(path.join(dir, 'driver.mjs')), 'the scene driver is enough');
    // told only the time, the frame's number and the looks: nothing of the song goes in per frame
    const drv = await loadDriver(loadPiece(id));
    assert.equal(drv.stateful, false);
    assert.deepEqual(drv.frame(w.t0 + 0.5, song, { fps, samples: 3 }), { t: w.t0 + 0.5, i: Math.round(0.5 * fps), n: 3 });
  });
}

test('a scene piece has a song baked in: a page built from its twin says so', async () => {
  const { buildPiece } = await import('../tools/build.mjs');
  const out = path.join(CANVAS, 'out', `scene-test-${process.pid}.html`);
  try {
    buildPiece('template-scene', { song: synthFor('template-scene'), out, quiet: true });
    const S = JSON.parse(/const SCENE = (\{.*\});/.exec(fs.readFileSync(out, 'utf8'))[1]);
    assert.equal(S.synthetic, true); assert.equal(S.t0, 4); assert.equal(S.dur, 8); assert.ok(S.hits.kick.length >= 16);
  } finally { fs.rmSync(out, { force: true }); }
});

test('a pack without drum parts still drives a scene', () => {
  const p = synthesize(JSON.parse(fs.readFileSync(path.join(CANVAS, 'pieces', 'template-scene', 'synthetic.json'), 'utf8')));
  const known = p.events.midi.kick.filter(([t]) => t >= 4 && t < 12).length; delete p.events.midi;
  const S = sceneBake('template-scene', { bar: 2, bars: 4 }, p), found = S.hits.kick.filter(([t]) => t >= 4 - 1e-6 && t < 12);
  assert.ok(found.length >= known * 0.8 && found.length <= known * 1.2, `${found.length} kicks heard, ${known} played`);
});
