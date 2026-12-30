// Scene pieces, rendered: a lost graphics chip costs nothing but time, a film drawn in parts is the film drawn
// in one go, and a loop opened at another bar holds the same pictures. Lossless renders (--crf 0), so the
// decoded frames are the captures (test/workers.test.mjs says why the MP4s themselves are never compared).
//
// It needs Chromium and ffmpeg, so `npm test` skips it; CI runs it with KP_BROWSER_TESTS=1, on software WebGL.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { CANVAS } from './helpers.mjs';
import { synthesize } from '../tools/synth.mjs';

const ON = process.env.KP_BROWSER_TESTS === '1', skip = !ON && 'needs Chromium and ffmpeg: KP_BROWSER_TESTS=1 (CI sets it)';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-scene-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const tool = (name, args, env = {}) => {
  const r = spawnSync(process.execPath, [path.join(CANVAS, 'tools', name), ...args], { cwd: CANVAS, encoding: 'utf8', env: { ...process.env, ...env }, timeout: 300000 });
  return { code: r.status, out: r.stdout, err: r.stderr };
};
const framemd5 = file => spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'framemd5', '-'], { encoding: 'utf8', maxBuffer: 64 << 20 }).stdout.split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split(',').pop().trim());
const side = file => JSON.parse(fs.readFileSync(`${file}.json`, 'utf8'));

// ---------------------------------------------------------------- the chip is taken back
// A piece of our own, in a folder of our own. Its driver loses the page's WebGL context once, just before frame 3 or
// while the page is still building its world, the way a system that resets the GPU does (WEBGL_lose_context is made
// for this).
const pieces = path.join(tmp, 'pieces'), dir = path.join(pieces, 'lost');
fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
fs.writeFileSync(path.join(dir, 'piece.json'), JSON.stringify({
  title: 'LOST', artist: 'test', year: 2026, template: 'template.html', src: 'src', lib: ['core', 'scene'], scene: { bar: 0, bars: 1 },
  grid: { bpm: 120, downbeat: 0, dur: 8 }, render: { webgl: true, fps: 12, w: 64, h: 96, samples: 1, workers: 2 }, gallery: { role: 'template' },
}));
fs.writeFileSync(path.join(dir, 'template.html'), '<!doctype html><meta charset="utf-8"><title>LOST</title><canvas id="c"></canvas><script>\n/*__JS__*/\n</script>\n');
fs.writeFileSync(path.join(dir, 'src', '10_main.js'), `let gl = null;
scene({
  init({ canvas }) { gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true }); },
  frame(t, i) { gl.clearColor(t / 2, (i % 5) / 5, 0.5, 1); gl.clear(gl.COLOR_BUFFER_BIT); },
});
`);
fs.writeFileSync(path.join(dir, 'driver.mjs'), `const at = process.env.KP_LOSE;
let lost = !at;
const lose = async page => { lost = true; await page.evaluate(() => document.getElementById('c').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()); };
export default {
  async init(page, pack, opts) {
    await page.evaluate(o => window.__init(o), { fps: opts.fps, samples: opts.samples });
    if (at === 'init' && !lost) { await lose(page); throw new Error('a shader did not compile'); }
  },
  async draw(page, p) {
    if (at === 'frame' && p.i === 3 && !lost) await lose(page);
    await page.evaluate(q => window.__frame(q), p);
  },
};
`);
const pack = path.join(tmp, 'lost.songpack.json');
fs.writeFileSync(pack, JSON.stringify(synthesize({ seed: 1, fps: 100, dur: 8, bpm: 120, downbeat: 0, sections: [{ from: 0, kick: 'all' }] })));
const args = out => ['lost', '--song', pack, '--crf', '0', '--browser', 'cpu', '--out', out];

test('a render whose graphics chip is reset draws that picture again and comes out the same', { skip }, () => {
  const a = path.join(tmp, 'whole.mp4'), b = path.join(tmp, 'reset.mp4');
  const calm = tool('render.mjs', args(a), { KALEIDOPHONE_PIECES: pieces }); assert.equal(calm.code, 0, calm.err);
  const want = framemd5(a); assert.equal(want.length, 24); assert.ok(new Set(want).size > 12, 'the frames differ from each other');
  assert.equal(side(a).tools.resets, 0);
  for (const [when, said] of [['frame', /the graphics chip was reset at frame 3: drawing it again on a fresh page/], ['init', /the graphics chip was reset at frame \d+: drawing it again on a fresh page/]]) {
    const hit = tool('render.mjs', args(b), { KALEIDOPHONE_PIECES: pieces, KP_LOSE: when }); assert.equal(hit.code, 0, hit.err);
    assert.match(hit.err, said); assert.equal(side(b).tools.resets, 1, when);
    assert.deepEqual(framemd5(b), want, when);
  }
  // a still too, whose page is lost before it has drawn anything
  const still = tool('still.mjs', ['lost', '--song', pack, '--t', '0.5', '--browser', 'cpu', '--out', tmp], { KALEIDOPHONE_PIECES: pieces, KP_LOSE: 'init' }); assert.equal(still.code, 0, still.err);
  assert.match(still.err, /the graphics chip was reset at t 0.5: drawing it again on a fresh page/); assert.ok(fs.existsSync(path.join(tmp, 'lost_0.500.png')));
});

test('a piece that is broken, not unlucky, still fails at once', { skip }, () => {
  const src = path.join(dir, 'src', '10_main.js'), good = fs.readFileSync(src, 'utf8');
  try {
    fs.writeFileSync(src, good.replace('gl.clearColor(', 'if (i === 4) throw new Error("no such thing"); gl.clearColor('));
    const T = Date.now(), r = tool('render.mjs', args(path.join(tmp, 'broken.mp4')), { KALEIDOPHONE_PIECES: pieces });
    assert.equal(r.code, 1); assert.match(r.err, /frame 4 .* failed: .*no such thing/); assert.ok(!/again/.test(r.err));
    assert.ok(Date.now() - T < 30000, 'no waiting for a chip that is fine');
  } finally { fs.writeFileSync(src, good); }
});

// ---------------------------------------------------------------- a film in parts, a loop with two doors
test('a film drawn in parts is the film; stopped, it goes on; a loop opens at another bar without a new picture', { skip }, () => {
  const song = path.join(tmp, 'template-scene.songpack.json'), small = ['--w', '96', '--h', '160', '--fps', '12', '--samples', '1', '--crf', '0', '--browser', 'cpu', '--workers', '2'];
  fs.writeFileSync(song, JSON.stringify(synthesize(JSON.parse(fs.readFileSync(path.join(CANVAS, 'pieces', 'template-scene', 'synthetic.json'), 'utf8')))));
  const whole = path.join(tmp, 'scene.mp4'), film = path.join(tmp, 'film.mp4');
  let r = tool('render.mjs', ['template-scene', '--song', song, ...small, '--out', whole]); assert.equal(r.code, 0, r.err);
  const want = framemd5(whole); assert.equal(want.length, 96);
  assert.deepEqual(side(whole).keys.map(k => k.frame), [0, 24, 48, 72], 'a keyframe at every bar line');
  r = tool('film.mjs', ['template-scene', '--song', song, ...small, '--part', '3', '--out', film]); assert.equal(r.code, 0, r.err);
  assert.match(r.out, /96 frames in 3 parts, 3 to draw/); assert.deepEqual(framemd5(film), want);
  assert.deepEqual(side(film).frames, { window: 96, from: 0, to: 96, rendered: 96 });
  // one part is lost: only that one is drawn again
  fs.rmSync(path.join(tmp, 'film.parts', '0001.mp4'));
  r = tool('film.mjs', ['template-scene', '--song', song, ...small, '--part', '3', '--out', film]); assert.equal(r.code, 0, r.err);
  assert.match(r.out, /3 parts, 1 to draw/); assert.deepEqual(framemd5(film), want);
  // another quality is another film, unless it is asked for
  const other = [...small]; other[other.indexOf('--samples') + 1] = '2';
  r = tool('film.mjs', ['template-scene', '--song', song, ...other, '--part', '3', '--out', film]); assert.equal(r.code, 2); assert.match(r.err, /has changed since 3 of the 3 parts were drawn/);
  // --redo 4: the part with second 4 in it is drawn again as it is now, and the other two stay
  r = tool('film.mjs', ['template-scene', '--song', song, ...other, '--part', '3', '--out', film, '--redo', '4']); assert.equal(r.code, 0, r.err); assert.match(r.out, /3 parts, 1 to draw/);
  const mended = framemd5(film); assert.equal(side(film).film.versions, 2);
  assert.deepEqual([...mended.slice(0, 36), ...mended.slice(72)], [...want.slice(0, 36), ...want.slice(72)]);
  assert.ok(mended.slice(36, 72).every((h, i) => h !== want[36 + i]), 'every picture of that part is from two looks now');
  // at another size it would be two films in one file
  other[other.indexOf('--w') + 1] = '108';
  r = tool('film.mjs', ['template-scene', '--song', song, ...other, '--part', '3', '--out', film, '--redo', '4']); assert.equal(r.code, 2); assert.match(r.err, /the parts that would stay are 96x160 and this command draws 108x160/);

  const second = path.join(tmp, 'scene_b.mp4');
  r = tool('doors.mjs', [whole]); assert.equal(r.code, 0, r.err); assert.equal(r.out.trim().split('\n').length, 5, 'a head and four bars');
  r = tool('doors.mjs', [whole, '--open', '8', '--out', second]); assert.equal(r.code, 0, r.err);
  assert.deepEqual(framemd5(second), [...want.slice(48), ...want.slice(0, 48)]);
  assert.deepEqual(side(second).sound, [{ song_t: 8, dur: 4 }, { song_t: 4, dur: 4 }]);
  r = tool('doors.mjs', [whole, '--open', '5', '--out', second]); assert.equal(r.code, 2); assert.match(r.err, /frame 30, which is not a keyframe/);
});

// ---------------------------------------------------------------- a piece that listens
test('PAKHSH hears: a voice takes the seeds off his head and silence leaves them; and his loop closes', { skip }, async () => {
  const { launch, openPiece } = await import('../tools/lib/common.mjs'), { releasePage } = await import('../tools/golden.mjs');
  const { file } = releasePage('pakhsh-seeds', path.join(tmp, 'pakhsh-seeds.html')), browser = await launch([], { kind: 'cpu' });
  try {
    const page = await openPiece(browser, file, 'render=1&w=216&h=384', { width: 216, height: 384 });
    const got = await page.evaluate(async () => {
      const cv = document.querySelector('canvas'), g = Object.assign(document.createElement('canvas'), { width: 54, height: 96 }).getContext('2d', { willReadFrequently: true });
      const look = () => { g.drawImage(cv, 0, 0, 54, 96); return g.getImageData(0, 0, 54, 96).data; };
      const apart = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
      // how white a part of it is: under the word there is his head, or nothing but sky
      const white = (d, x0, y0, x1, y1) => { let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * 54 + x) * 4; if (d[i] > 165) n++; } return n / (x1 - x0) / (y1 - y0); };
      await window.__init({ fps: 30, samples: 1 });
      const at = async t => { await window.__frame({ t: piece.t0 + t, i: 0, n: 1 }); return look(); };
      const first = await at(0), next = await at(1 / 30), last = await at(piece.dur - 1 / 30);
      const hear = async (voice, t) => { const ear = new Ear(); for (let k = 0; k / 60 <= t; k++) ear.hear(k / 60, voice(k / 60)); const told = await window.__hear(t, 0, 1, ear), d = look(); return { said: ear.words.length, shout: ear.shout, head: white(d, 20, 44, 34, 48), told }; };
      const speaks = t => fingerVoice(t < 0.5 ? -1 : t - 0.5);
      return { step: apart(first, next), seam: apart(last, first), quiet: await hear(() => 0.0015, 6), spoken: await hear(speaks, 8), end: await hear(speaks, 16) };
    });
    assert.ok(got.step > 0.05 && got.seam < 1.6 * got.step + 0.1, `from the last picture to the first ${got.seam.toFixed(3)}, from the first to the second ${got.step.toFixed(3)}`);
    assert.equal(got.quiet.said, 0); assert.ok(got.spoken.said >= 5 && got.spoken.shout < 4, JSON.stringify(got.spoken));
    assert.ok(got.quiet.head > 0.8 && got.spoken.head < 0.2, `white where the head is: ${got.quiet.head.toFixed(2)} in silence, ${got.spoken.head.toFixed(2)} when everything has been said`);
    assert.deepEqual([got.quiet.told, got.spoken.told, got.end.told], [false, false, true], 'the story ends when what he said has come back');
  } finally { await browser.close(); }
});
