// tools/film.mjs and tools/doors.mjs without a browser: how a film is cut into parts, which parts a --redo
// means, what an opening measures, and the requests both refuse. The films themselves: test/scene-render.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { CANVAS } from './helpers.mjs';
import { filmParts, partsIn } from '../tools/film.mjs';
import { measureDoors } from '../tools/doors.mjs';
import { synthFor } from '../tools/synth.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-film-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const song = synthFor('template-scene');
function refused(tool, args, re) {
  const r = spawnSync(process.execPath, [path.join(CANVAS, 'tools', tool), ...args], { cwd: CANVAS, encoding: 'utf8', timeout: 60000 }), err = r.stderr.trim();
  assert.equal(r.status, 2, `${tool} ${args.join(' ')}: exit ${r.status}\n${err}`);
  assert.equal(err.split('\n').length, 1, err); assert.match(err, re);
}

test('filmParts: every frame once, the last part as long as what is left', () => {
  assert.deepEqual(filmParts(250, 100), [{ k: 0, a: 0, b: 100 }, { k: 1, a: 100, b: 200 }, { k: 2, a: 200, b: 250 }]);
  assert.deepEqual(filmParts(5, 100), [{ k: 0, a: 0, b: 5 }]);
  assert.equal(filmParts(300, 100).length, 3);
});

test('partsIn: the parts that have a frame in those seconds, and no others', () => {
  const parts = filmParts(2400, 300);                                 // 80 s at 30 a second, 10 s each
  assert.deepEqual(partsIn('12-15', parts, 30), [1]);
  assert.deepEqual(partsIn('10-20', parts, 30), [1], 'it ends where part 2 begins');
  assert.deepEqual(partsIn('9.9-20.1', parts, 30), [0, 1, 2]);
  assert.deepEqual(partsIn('45, 5-6', parts, 30), [0, 4]);
  assert.deepEqual(partsIn('all', parts, 30), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(partsIn('200-300', parts, 30), []);
  for (const bad of ['', '5-3', 'x', '4-4']) assert.throws(() => partsIn(bad, parts, 30), /--redo takes seconds of the film/, bad);
});

test('film: what it can\'t do is refused before anything is drawn', () => {
  const out = path.join(tmp, 'x.mp4');
  refused('film.mjs', ['template-scene', '--song', song], /--out is required/);
  refused('film.mjs', ['hamechi-manzor-dare', '--song', synthFor('hamechi-manzor-dare'), '--out', out], /hamechi-manzor-dare is stateful: every part would replay the film/);
  refused('film.mjs', ['template-scene', '--song', song, '--out', out, '--part', '0'], /--part must be positive/);
  refused('film.mjs', ['template-scene', '--song', song, '--out', out, '--redo', '9-2'], /--redo takes seconds/);
  refused('film.mjs', ['template-scene', '--song', song, '--out', out, '--keys', '3'], /unknown flag --keys/);
  assert.deepEqual(fs.readdirSync(tmp), []);
});

test('film: parts of another film, or of another version of the piece, are never mixed in', () => {
  const out = path.join(tmp, 'y.mp4'), dir = path.join(tmp, 'y.parts'); fs.mkdirSync(dir);
  const plan = { piece: 'template-scene', t0: 4, fps: 30, frames: 240, size: 300 };
  const env = { ...process.env, PATH: process.env.PATH };
  const run = book => { fs.writeFileSync(path.join(dir, 'film.json'), JSON.stringify(book)); return spawnSync(process.execPath, [path.join(CANVAS, 'tools', 'film.mjs'), 'template-scene', '--song', song, '--out', out], { cwd: CANVAS, encoding: 'utf8', env, timeout: 60000 }); };
  const ffmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
  if (!ffmpeg) return;                                                 // it asks for ffmpeg first
  assert.match(run({ ...plan, frames: 7200, parts: {} }).stderr, /holds the parts of another film \(template-scene, 7200 frames at 30 fps from 4 s, 300 a part\)/);
  fs.writeFileSync(path.join(dir, '0000.mp4'), 'a part');
  const r = run({ ...plan, parts: { 0: 'drawn from another page' } });
  assert.equal(r.status, 2); assert.match(r.stderr, /has changed since 1 of the 1 parts were drawn: --redo all, or --redo 40-60/);
});

test('measureDoors: brightness, movement and change, against the film\'s own', () => {
  // ten "seconds" of ten pictures of four pixels: still and dark, then moving and bright
  const pics = Array.from({ length: 100 }, (_, i) => (i < 50 ? [5, 5, 5, 5 + (i % 2)] : [100 + (i * 37) % 60, 100 + (i * 53) % 60, 100, 100])).flat();
  const [dark, bright] = measureDoors(Uint8Array.from(pics), 4, 10, [0, 50]);
  assert.ok(dark.light < 10 && bright.light > 95); assert.ok(bright.moves > dark.moves * 5);
  assert.equal(dark.ok, false);
  const same = Uint8Array.from(Array.from({ length: 100 }, (_, i) => [90 + (i * 7) % 20, 90, 90, 90]).flat());
  for (const d of measureDoors(same, 4, 10, [0, 20, 40])) { assert.ok(Math.abs(d.moves - 1) < 0.35, `${d.moves}`); assert.equal(d.light > 40, true); }
});

test('doors: only a whole loop of a scene piece has any', () => {
  refused('doors.mjs', [path.join(tmp, 'none.mp4')], /no such file/);
  const f = path.join(tmp, 'z.mp4'); fs.writeFileSync(f, '');
  refused('doors.mjs', [f], /is not a whole loop of a scene piece/);
  const side = { fps: 30, dur: 8, scene: { bar: 2, bars: 4, t0: 4, dur: 8 }, frames: { window: 240, rendered: 240 } };
  fs.writeFileSync(`${f}.json`, JSON.stringify({ ...side, dur: 6 })); refused('doors.mjs', [f], /not a whole loop/);
  fs.writeFileSync(`${f}.json`, JSON.stringify({ ...side, door: { beat: 8, frame: 120 } })); refused('doors.mjs', [f], /opened at another door already/);
});
