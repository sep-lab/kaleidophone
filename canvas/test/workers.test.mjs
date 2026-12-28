// Worker identity: what a render captures doesn't depend on how many browser pages drew it.
//
// Never compare the MP4s: each worker's part is its own x264 encode, joined by stream copy, so the bytes,
// and the frames a lossy encode decodes to, change with --workers (canvas/README.md, "Variants"). The
// captures must not. Rendered lossless (--crf 0: x264's qp 0, High 4:4:4 Predictive), the decoded frames
// are exactly the captured ones, so their framemd5 compares the captures themselves.
//
// It needs Chromium and ffmpeg, so `npm test` skips it; CI runs it with KP_BROWSER_TESTS=1. The worker
// counts compared are KP_WORKER_COUNTS (default 2,4,8). A stateful piece always renders in one worker,
// so only stateless pieces are compared.
//
// A scene piece is far more work per picture on software WebGL, and every page of it sets its whole world up first:
// half a second at 180x320 from one look, by 1 and by 3 pages. And its pictures are compared as pictures, not as
// bytes: software WebGL isn't exact from one run to the next (measured with Chromium 141, EMROOZ rendered eight
// times: 1 of 48 pictures differed, in a few pixels, by at most 3 of 255). A page's history would show as something
// that moved or changed its light.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { CANVAS } from './helpers.mjs';

delete process.env.KALEIDOPHONE_PIECES;
const { listPieces, loadPiece, loadDriver } = await import('../tools/lib/common.mjs');
const { synthFor } = await import('../tools/synth.mjs');

const ON = process.env.KP_BROWSER_TESTS === '1';
const COUNTS = (process.env.KP_WORKER_COUNTS || '2,4,8').split(',').map(Number);
const FPS = 12;
const isScene = id => !!loadPiece(id).spec.scene;
const planOf = id => isScene(id)
  ? { counts: [1, 3], dur: 0.5, w: 180, h: 320, extra: ['--samples', '1', '--browser', 'cpu'] }
  : { counts: COUNTS, dur: 2, w: 270, h: 480, extra: [] };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-workers-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const run = (cmd, args) => execFileSync(cmd, args, { cwd: CANVAS, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 });

// the decoded frames, one md5 per frame, in order
const framemd5 = file => run('ffmpeg', ['-v', 'error', '-i', file, '-f', 'framemd5', '-']).split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split(',').pop().trim());

// how far two renders of a scene are apart: the mean difference of all samples, 0 to 255, and the worst picture's
function apart(a, b, w, h) {
  const raw = f => execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-pix_fmt', 'yuv420p', '-f', 'rawvideo', '-'], { maxBuffer: 256 << 20 });
  const x = raw(a), y = raw(b), size = w * h * 3 / 2, each = [];
  assert.equal(x.length, y.length);
  for (let o = 0; o < x.length; o += size) { let s = 0; for (let i = o; i < o + size; i++) s += Math.abs(x[i] - y[i]); each.push(s / size); }
  return { mean: each.reduce((p, v) => p + v, 0) / each.length, worst: Math.max(...each), each: each.map(v => +v.toFixed(3)) };
}

const stateless = [];
for (const id of listPieces()) if (!(await loadDriver(loadPiece(id))).stateful) stateless.push(id);

test('the stateless pieces are the ones compared', () => {
  assert.ok(stateless.includes('minus') && stateless.includes('template') && !stateless.includes('hamechi-manzor-dare'));
  assert.ok(COUNTS.length >= 2 && COUNTS.every(n => Number.isInteger(n) && n >= 1), `KP_WORKER_COUNTS=${process.env.KP_WORKER_COUNTS}`);
});

for (const id of stateless) {
  const { counts, dur, w, h, extra } = planOf(id), frames = FPS * dur;
  test(`${id}: ${frames} frames captured alike by ${counts.join(', ')} workers`, { skip: !ON && 'needs Chromium and ffmpeg: KP_BROWSER_TESTS=1 (CI sets it)' }, () => {
    const song = synthFor(id), t0 = loadPiece(id).spec.gallery.t0;
    const hashes = counts.map(n => {
      const out = path.join(tmp, `${id}.w${n}.mp4`);
      run(process.execPath, ['tools/render.mjs', id, '--song', song, '--t0', String(t0), '--dur', String(dur), '--fps', String(FPS),
        '--w', String(w), '--h', String(h), '--crf', '0', '--workers', String(n), '--out', out, ...extra]);
      const side = JSON.parse(fs.readFileSync(`${out}.json`, 'utf8'));
      assert.equal(side.workers, Math.min(n, frames), `${id}: rendered by ${n} pages`);
      const profile = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=profile', '-of', 'default=nw=1:nk=1', out]).trim();
      assert.equal(profile, 'High 4:4:4 Predictive', `${id}: --crf 0 must be lossless for the frames to be the captures (got ${profile})`);
      const md5 = framemd5(out);
      assert.equal(md5.length, frames, `${id}: ${n} workers decoded to ${md5.length} frames`);
      assert.ok(new Set(md5).size > 1, `${id}: every frame alike would prove nothing`);
      return md5;
    });
    if (isScene(id)) {
      const d = apart(...counts.map(n => path.join(tmp, `${id}.w${n}.mp4`)), w, h);
      assert.ok(d.worst < 0.1, `${id}: ${counts.join(' and ')} pages draw different pictures (mean difference per picture, of 255: ${d.each.join(', ')}): a page's frame depends on what that page drew before it`);
      return;
    }
    for (const [i, n] of counts.entries()) {
      const first = hashes[i].findIndex((h, k) => h !== hashes[0][k]);
      assert.equal(first, -1, `${id}: frame ${first} differs between ${counts[0]} and ${n} workers: a page's frame depends on what that page drew before it`);
    }
  });
}
