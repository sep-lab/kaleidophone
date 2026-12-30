// The parts of a scene piece that listens, without a browser: the ear (lib/listen.js), the points of a word
// (lib/letters.js), and PAKHSH's own arithmetic, which is a function of a time and a list of words and of nothing
// else. What it draws is held by its thumbs; that its loop closes and that it hears, by scene-render.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { loadLibWith, CANVAS } from './helpers.mjs';

const near = (a, b, e = 1e-9, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} is not ${b}`);
const L = loadLibWith(['core', 'letters', 'listen'], ['Ear', 'fingerVoice', 'throwDarts', 'dartSpacing', 'letterRtl']);

// ---------------------------------------------------------------- the ear
const db = v => 10 ** (v / 20);
// what an ear makes of a recording: [[from, to, dB], ...] in a room of `room` dB, sixty looks a second
function listen(spoken, { until = 8, room = -62, ear = new L.Ear() } = {}) {
  for (let i = 0; i / 60 < until; i++) {
    const t = i / 60, w = spoken.find(([a, b]) => t >= a && t < b), k = w ? Math.sin(Math.PI * (t - w[0]) / (w[1] - w[0])) ** 0.6 : 0;
    ear.hear(t, db(room) + (w ? db(w[2]) * k : 0));
  }
  return ear;
}
const words = [[1, 1.3], [1.6, 1.9], [2.4, 2.7], [3.1, 3.5], [4, 4.3]];

test('the ear hears one word for every word, where it begins', () => {
  const ear = listen(words.map(([a, b]) => [a, b, -26]));
  assert.equal(ear.words.length, words.length, JSON.stringify(ear.words));
  ear.words.forEach(([t, v], i) => { assert.ok(t >= words[i][0] && t < words[i][0] + 0.12, `word ${i} at ${t}, said at ${words[i][0]}`); assert.ok(v >= 0.4 && v <= 1.35); });
  assert.equal(ear.shout, Infinity);
});

test('loud is relative: a whisper and somebody close to the microphone say the same words', () => {
  for (const [voice, room] of [[-40, -66], [-26, -60], [-18, -45]]) assert.equal(listen(words.map(([a, b]) => [a, b, voice]), { room }).words.length, words.length, `${voice} dB in a room of ${room} dB`);
});

test('a quiet room says nothing, and neither does a steady hum', () => {
  assert.deepEqual([...listen([]).words], []);
  assert.ok(listen([], { room: -38 }).words.length <= 1, 'the hum itself may count as one beginning');
});

test('a shout is well over how this voice has been speaking, and it takes a tenth of a second', () => {
  const ear = listen([...words.map(([a, b]) => [a, b, -30]), [5, 5.7, -14]]);
  assert.ok(ear.shout > 5.1 && ear.shout < 5.5, `the shout at ${ear.shout}`);
  assert.equal(listen([...words.map(([a, b]) => [a, b, -30]), [5, 5.05, -14]]).shout, Infinity, 'a click is no shout');
  assert.ok(listen([[1, 1.8, -6]]).shout < 1.6, 'very loud is a shout whoever speaks');
});

test('the ear remembers five seconds of how loud it was, and forgets when it is told to', () => {
  const ear = listen([[1, 1.4, -24]], { until: 2 });
  assert.ok(ear.voice(1.25) > 0.6 && ear.voice(0.8) < 0.1, `${ear.voice(1.25)}, ${ear.voice(0.8)}`);
  near(ear.voice(1.985), ear.level, 0.02); assert.equal(ear.voice(-1), 0);
  listen([], { until: 9, ear }); assert.equal(ear.voice(1.25), 0, 'out of its memory');
  ear.forget(); assert.deepEqual([[...ear.words], ear.shout, ear.voice(8.9)], [[], Infinity, 0]);
});

test('a held piece speaks: some words, each louder, then a shout; nobody held, nothing said', () => {
  const ear = new L.Ear(); for (let i = 0; i < 60 * 5; i++) { const t = i / 60; ear.hear(t, L.fingerVoice(t < 1 ? -1 : t - 1)); }
  const before = ear.words.filter(w => w[0] < 3.6); assert.ok(before.length >= 6 && before.length <= 11, `${before.length} words`);
  assert.ok(ear.shout > 3.5 && ear.shout < 4, `the shout at ${ear.shout}`);
  const still = new L.Ear(); for (let i = 0; i < 300; i++) still.hear(i / 60, L.fingerVoice(-1)); assert.equal(still.words.length, 0);
});

// ---------------------------------------------------------------- the points of a word
test('darts keep their distance, fill the shape, stay in it, and fall the same way every time', () => {
  const w = 200, h = 120, inside = (x, y) => (x - 100) ** 2 / 90 ** 2 + (y - 60) ** 2 / 50 ** 2 < 1, marked = new Uint8Array(w * h); let area = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inside(x + 0.5, y + 0.5)) { marked[y * w + x] = 1; area++; }
  const p = L.throwDarts(marked, w, h, 8);
  assert.deepEqual(L.throwDarts(marked, w, h, 8).map(a => [...a]), p.map(a => [...a])); assert.notDeepEqual([...L.throwDarts(marked, w, h, 8, 6)[0]], [...p[0]]);
  assert.ok(p.length > area / 64 * 0.65 && p.length < area / 64 * 0.75, `${p.length} darts on ${area} points`);
  for (let i = 0; i < p.length; i++) { assert.ok(marked[Math.floor(p[i][1]) * w + Math.floor(p[i][0])]); for (let j = 0; j < i; j++) assert.ok(Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]) >= 8); }
});

test('a word gets as many points as it needs: a long name not too many, a short one enough', () => {
  assert.equal(L.dartSpacing(50000, 9.3, 260, 1150), 9.3);
  const n = (area, d) => 0.7 * area / (d * d);
  near(n(200000, L.dartSpacing(200000, 9.3, 260, 1150)), 1150, 1e-6); near(n(20000, L.dartSpacing(20000, 9.3, 260, 1150)), 260, 1e-6);
  near(L.dartSpacing(10, 9.3, 260, 1150), 9.3 * 0.6, 1e-9, 'not closer than that');
});

test('which end a word begins at', () => { for (const [t, rtl] of [['پخش', true], ['سلام world', true], ['Leila', false], ['Łukasz 12', false]]) assert.equal(L.letterRtl(t), rtl, t); });

// ---------------------------------------------------------------- PAKHSH: a story is a list of words
const src = f => fs.readFileSync(path.join(CANVAS, 'pieces', 'pakhsh-seeds', 'src', f), 'utf8');
const ctx = vm.createContext({ Math, console, Float32Array });
vm.runInContext(['core', 'scene', 'letters'].map(f => fs.readFileSync(path.join(CANVAS, 'lib', `${f}.js`), 'utf8')).join('\n') + '\nconst HAIR_CORNER = "", HAIR_OVER = "";\nconst range = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));\n' + src('30_seeds.js') + '\n' + src('40_world.js') + '\n' + src('50_telling.js')
  + '\n;globalThis.__p = { SEAT, SKYSPOT, UP, makeSeeds, seedsAt, tellAll, nothingSaid, sayWord, sayLoudest, tellingCamera, tellingSway, birdPasses, LIGHTS, lightAt };', ctx);
const P = ctx.__p, letters = Array.from({ length: 700 }, (_, i) => [-390 + 780 * ((i * 0.618) % 1), -150 + 300 * ((i * 0.382) % 1)]);
const table = (S, t, now, voice = () => 0) => { const n = P.seedsAt(S, t, now, voice, [0, 0, 0]); const by = new Map(); for (let k = 0; k < S.n; k++) { const r = S.rows.slice(k * 16, k * 16 + 16); by.set(r[11], r); } return { ...n, by }; };

test('every word takes seeds, the louder the more, and the loudest takes all that are left', () => {
  const S = P.makeSeeds({ letters }), now = P.tellAll(S, [[1, 0.5], [2, 1], [3, 0.5]], 5);
  const at = (a, b) => now.left.filter(t => t >= a && t < b).length;
  assert.deepEqual([at(1, 1.3), at(2, 2.3), at(3, 3.3)], [27, 54, 27]); assert.equal(at(5, 5.4), P.SEAT - 108); assert.equal(now.bird, 5.95);
  const none = P.nothingSaid(); assert.ok(none.left.every(t => t === Infinity)); P.sayLoudest(S, none, 1); assert.ok(none.left.every(t => t < 1.4));
});

test('who flies first, and where to, is the same whatever a browser makes of the letters', () => {
  const A = P.makeSeeds({ letters }), B = P.makeSeeds({ letters: letters.slice(3) }); assert.deepEqual([...A.queue], [...B.queue]);
  const now = P.tellAll(A, [[1, 0.5], [2, 1]], 5), a = table(A, 3.5, now).by, b = table(B, 3.5, P.tellAll(B, [[1, 0.5], [2, 1]], 5)).by;
  for (let i = 1; i <= P.SEAT; i++) assert.deepEqual([...a.get(i)], [...b.get(i)], `seed ${i}`);
});

test('a picture of the seeds needs no picture before it: the same time and the same words, the same rows', () => {
  const S = P.makeSeeds({ letters }), now = P.tellAll(S, [[0.5, 1], [1.5, 0.7]], 3, 10), a = [2.4, 4.1, 5.5, 8, 10.9].map(t => [...table(S, t, now).by.values()].flat());
  const T = P.makeSeeds({ letters }), b = [10.9, 8, 5.5, 4.1, 2.4].map(t => [...table(T, t, now).by.values()].flat()).reverse();
  a.forEach((rows, i) => rows.forEach((r, k) => assert.deepEqual([...r], [...b[i][k]], `time ${i}, seed ${k}`)));
});

test('what flies is where it was a moment ago: no seed jumps, not when it lets go, not into the bird or a letter, not home', () => {
  const S = P.makeSeeds({ letters }), now = P.tellAll(S, [[0.5, 1], [1.5, 0.7]], 3, 10); let was = null;
  for (let t = 0; t < 13; t += 1 / 60) {
    const { by } = table(S, t, now);
    if (was) for (const [id, r] of by) { const w = was.get(id); if (r[10] < 0.05 || w[10] < 0.05) continue; const d = Math.hypot(r[0] - w[0], r[1] - w[1]); assert.ok(d < 75, `seed ${id} moves ${d.toFixed(0)} at ${t.toFixed(2)} s`); assert.ok([...r].every(Number.isFinite), `seed ${id} at ${t}`); }
    was = by;
  }
});

test('the pigeon writes from the end the word is read from, and every seed ends in its letter', () => {
  for (const rtl of [true, false]) {
    const S = P.makeSeeds({ letters, rtl }), first = P.birdPasses(S, rtl ? 760 : 320), last = P.birdPasses(S, rtl ? 150 : 930); assert.ok(first < last, `rtl ${rtl}: ${first}, ${last}`);
    const now = P.tellAll(S, [], 1), { by } = table(S, 8, now); let far = 0;
    S.at.forEach((s, i) => { if (s.letter) { const r = by.get(i + 1); far = Math.max(far, Math.hypot(r[0] - P.SKYSPOT[0] - s.letter[0], r[1] - P.SKYSPOT[1] + P.UP - s.letter[1])); } });
    assert.ok(far < 5, `a seed is ${far} away from its place`);
  }
});

test('the camera is where it began when what he said has come back', () => {
  const T = { dur: 20, burst: 10, home: 17.5, near: [6, 8] }, a = P.tellingCamera(T, 0), b = P.tellingCamera(T, 20); a.forEach((x, i) => near(x, b[i], 1e-9));
  assert.ok(P.tellingCamera({ dur: 20, burst: Infinity, home: Infinity }, 5).every(Number.isFinite), 'nothing loud has been said yet');
});

test('any hour has its light: noon is the film, midnight has stars, and nothing jumps in a whole day', () => {
  const flat = l => Object.values(l).flat(), noon = P.lightAt(13); assert.deepEqual([...noon.sun], [1.34, 1.16, 0.9]); assert.deepEqual([[...noon.coat], [...noon.roofs], noon.stars, noon.windows], [[1, 1, 1], [1, 1, 1], 0, 0]);
  for (const row of P.LIGHTS) assert.equal(row.length, 36, `the row of ${row[0]} h`); assert.equal(P.lightAt(0).stars, 1); assert.deepEqual(flat(P.lightAt(27)), flat(P.lightAt(3)));
  let was = flat(P.lightAt(0)); for (let h = 0.02; h < 24.01; h += 0.02) { const now = flat(P.lightAt(h)); now.forEach((x, i) => assert.ok(Math.abs(x - was[i]) < (i > 11 && i < 15 ? 25 : 0.03), `number ${i} jumps at ${h.toFixed(2)} h`)); was = now; }   // 12 to 14: where the glow is
});
