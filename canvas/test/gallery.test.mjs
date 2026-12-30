// The gallery takes over from the last one what hasn't changed: all of a piece's pictures or none, only if they were made
// from the same, and only if they arrive as they were. The last test draws a piece, so it needs Chromium and ffmpeg:
// `npm test` skips it; CI runs it with KP_BROWSER_TESTS=1.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { keep, lastEntries, madeFrom, sha256 } from '../tools/lib/last.mjs';
import { CANVAS } from './helpers.mjs';

const skip = process.env.KP_BROWSER_TESTS !== '1' && 'needs Chromium and ffmpeg: KP_BROWSER_TESTS=1 (CI sets it)';
const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'kp-last-'));
const files = { clip: 'gallery/x.webp', poster: 'gallery/x.jpg', cover: 'gallery/x-cover.jpg' };

function lastGallery(from = 'abc') { // a gallery with one piece, x
  const dir = folder(); fs.mkdirSync(path.join(dir, 'gallery'));
  for (const [k, f] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), `the ${k} of x`);
  const entry = { id: 'x', from, sha256: Object.fromEntries(Object.entries(files).map(([k, f]) => [k, sha256(fs.readFileSync(path.join(dir, f)))])) };
  fs.writeFileSync(path.join(dir, 'gallery', 'manifest.json'), JSON.stringify([entry]));
  return { dir, entry };
}
const written = out => (fs.existsSync(path.join(out, 'gallery')) ? fs.readdirSync(path.join(out, 'gallery')).sort() : []);

test('what the pictures are made from is one number: any order of the parts, but every byte of them', () => {
  const a = madeFrom({ page: Buffer.from('<html>'), entry: { t0: 1 }, draw: 1 });
  assert.equal(madeFrom({ draw: 1, entry: { t0: 1 }, page: Buffer.from('<html>') }), a);
  for (const other of [{ page: Buffer.from('<html> ') }, { entry: { t0: 1.5 } }, { draw: 2 }]) assert.notEqual(madeFrom({ page: Buffer.from('<html>'), entry: { t0: 1 }, draw: 1, ...other }), a);
});

test('a piece that has not changed is taken over, every picture of it', async () => {
  const { dir } = lastGallery(), out = folder(), before = await lastEntries(dir);
  assert.equal(await keep(dir, before.get('x'), 'abc', files, out), true);
  for (const f of Object.values(files)) assert.deepEqual(fs.readFileSync(path.join(out, f)), fs.readFileSync(path.join(dir, f)));
});

test('nothing is taken over that was made from something else, is missing or did not arrive as it was', async () => {
  const cases = {
    'made from something else': () => ({ from: 'another' }),
    'a new picture is wanted': () => ({ want: { ...files, extra: 'gallery/x-2.jpg' } }),
    'a file is gone': dir => { fs.rmSync(path.join(dir, files.cover)); },
    'a file is not what the manifest says': dir => { fs.appendFileSync(path.join(dir, files.clip), '.'); },
    'an older manifest, without sha256': (dir, entry) => { delete entry.sha256; },
    'a piece the last gallery did not have': () => ({ gone: true }),
  };
  for (const [name, change] of Object.entries(cases)) {
    const { dir, entry } = lastGallery(), out = folder(), c = change(dir, entry) ?? {};
    assert.equal(await keep(dir, c.gone ? undefined : entry, c.from ?? 'abc', c.want ?? files, out), false, name);
    assert.deepEqual(written(out), [], `${name}: nothing half done`);
  }
});

test('from a published site; a site that is not there just means that everything is drawn', async () => {
  const { dir, entry } = lastGallery(), out = folder();
  const server = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.replace('/site/', ''))); if (fs.existsSync(f)) r.end(fs.readFileSync(f)); else { r.statusCode = 404; r.end(); } });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${server.address().port}/site/`;
  try {
    assert.deepEqual([...(await lastEntries(url)).keys()], ['x']);
    assert.equal(await keep(url, entry, 'abc', files, out), true); assert.equal(written(out).length, 3);
    fs.rmSync(path.join(dir, files.poster)); assert.equal(await keep(url, entry, 'abc', files, folder()), false);
  } finally { server.close(); server.closeAllConnections?.(); }
  assert.equal((await lastEntries(url)).size, 0); assert.equal((await lastEntries(null)).size, 0); assert.equal((await lastEntries(folder())).size, 0);
});

test('gallery.mjs draws a piece once and takes it over the next time', { skip }, () => {
  const a = folder(), b = folder(), run = (...more) => { const r = spawnSync(process.execPath, ['tools/gallery.mjs', '--only', 'minus', ...more], { cwd: CANVAS, encoding: 'utf8', timeout: 240000 }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
  assert.match(run('--out', a, '--fresh'), /^minus: webp \d+ KB/m);
  const again = run('--out', b, '--last', a);
  assert.match(again, /^minus: taken over from the last gallery$/m); assert.doesNotMatch(again, /webp \d+ KB/);
  const [x, y] = [a, b].map(d => JSON.parse(fs.readFileSync(path.join(d, 'gallery', 'manifest.json'), 'utf8'))); assert.deepEqual(y, x);
  for (const f of [x[0].clip, x[0].poster, 'pieces/minus.html', 'index.html']) assert.deepEqual(fs.readFileSync(path.join(b, f)), fs.readFileSync(path.join(a, f)), f);
  assert.match(run('--out', b, '--last', a, '--w', '180'), /^minus: webp \d+ KB/m, 'another size is another picture');
});
