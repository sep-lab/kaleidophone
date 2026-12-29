#!/usr/bin/env node
// doors.mjs -- two openings from one loop: a film that closes can be entered at any bar.
//
//   node tools/doors.mjs film.mp4                               every bar line of the film, measured as an opening
//   node tools/doors.mjs film.mp4 --open 16 --out film_b.mp4    the same film from beat 16 on, by stream copy
//
// For a render of a scene piece (tools/render.mjs writes film.mp4.json, and forces a keyframe at every bar
// line of the loop, so a door costs no second render and no second encode). The page's own version starts at
// the first bar; a cut for people who don't know you yet can start where the film is at its strongest.
//
// The table, per door:
//   light   the first picture's mean brightness, 0 to 255: a dark one is a black screen in daylight
//   moves   how much its first second moves, against the film's median second (1: like the rest)
//   turns   how far the picture is from the first one after three seconds, against the film's median
// It measures; it doesn't judge. Look at the pictures of the ones it marks (*: none of the three is weak).
//
// The sound goes with the picture: the sidecar's "sound" lists the two stretches of the song, in order.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { UsageError, RunError, main, onCleanup, parseArgs, helpText, firstLine, requireFfmpeg, requireFfprobe, ffmpegPath, probeVideo, timelineProblems, concatList } from './lib/common.mjs';

const SPEC = {
  usage: 'node tools/doors.mjs film.mp4 [--every beats] [--open beat --out file.mp4]',
  positional: [1, 1],
  flags: {
    every: { type: 'int', arg: 'beats', help: 'beats between the doors of the table (default 4: every bar line)' },
    open: { type: 'number', arg: 'beat', help: 'write the film from this beat of the loop on (it needs a keyframe there: a bar line has one)' },
    out: { type: 'string', arg: 'file.mp4', help: '--open: the new file' },
  },
};
export const SMALL = [72, 128]; // the size the pictures are measured at: grain is gone, a cut is not
const need = (ok, msg) => { if (!ok) throw new UsageError(msg); };
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const r6 = x => +x.toFixed(6);

// The measures of an opening at each of `doors` (frame numbers): `grey` is n pictures of `size` bytes, a loop.
export function measureDoors(grey, size, fps, doors) {
  const n = Math.floor(grey.length / size), at = k => ((k % n) + n) % n;
  const apart = (a, b) => { let s = 0; const x = at(a) * size, y = at(b) * size; for (let i = 0; i < size; i++) s += Math.abs(grey[x + i] - grey[y + i]); return s / size; };
  const steps = Array.from({ length: n }, (_, k) => apart(k, k + 1)), second = Math.max(1, Math.round(fps)), later = Math.min(n - 1, Math.round(3 * fps));
  const moved = k => { let s = 0; for (let i = 0; i < second; i++) s += steps[at(k + i)]; return s / second; };
  const every = Array.from({ length: Math.ceil(n / second) }, (_, k) => k * second);
  const usualMove = median(every.map(moved)) || 1e-9, usualTurn = median(every.map(k => apart(k, k + later))) || 1e-9;
  return doors.map(k => {
    let light = 0; for (let i = 0; i < size; i++) light += grey[at(k) * size + i];
    const d = { frame: k, light: light / size, moves: moved(k) / usualMove, turns: apart(k, k + later) / usualTurn };
    return { ...d, ok: d.light >= 40 && d.moves >= 0.9 && d.turns >= 0.9 };
  });
}

async function run() {
  const A = parseArgs(process.argv.slice(2), SPEC);
  if (A.help) { console.log(helpText(SPEC)); return; }
  const film = path.resolve(A._[0]);
  need(fs.existsSync(film), `no such file: ${A._[0]}`);
  const side = fs.existsSync(`${film}.json`) ? JSON.parse(fs.readFileSync(`${film}.json`, 'utf8')) : {};
  need(side.scene && Math.abs(side.dur - side.scene.dur) < 0.5 / side.fps && side.frames.rendered === side.frames.window,
    `${path.basename(film)} is not a whole loop of a scene piece (its sidecar ${path.basename(film)}.json says): only a film whose end is its beginning can be entered elsewhere`);
  need(!side.door, `${path.basename(film)} has been opened at another door already: use the render it was made from`);
  const { fps, scene } = side, frames = side.frames.window, beats = scene.bars * 4, beat = scene.dur / beats;
  requireFfmpeg(); requireFfprobe();
  const keyframe = b => Math.round(b * beat * fps) % frames;

  if (A.open === undefined) {
    need(!A.out, '--out goes with --open');
    const every = A.every ?? 4;
    need(every >= 1 && every <= beats, `--every must be 1 to ${beats} beats (got ${every})`);
    const [w, h] = SMALL;
    const r = spawnSync(ffmpegPath(), ['-v', 'error', '-i', film, '-vf', `scale=${w}:${h}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 });
    if (r.error || r.status !== 0) throw new RunError(`ffmpeg could not read ${path.basename(film)}: ${firstLine(String(r.stderr || r.error))}`);
    const list = Array.from({ length: Math.ceil(beats / every) }, (_, k) => k * every);
    const rows = measureDoors(r.stdout, w * h, fps, list.map(keyframe));
    console.log('  beat   film s   song s   light   moves   turns');
    rows.forEach((d, i) => console.log(`${d.ok ? '*' : ' '} ${String(list[i]).padStart(4)}   ${(d.frame / fps).toFixed(2).padStart(6)}   ${(scene.t0 + d.frame / fps).toFixed(2).padStart(6)}   ${d.light.toFixed(0).padStart(5)}   ${d.moves.toFixed(2).padStart(5)}   ${d.turns.toFixed(2).padStart(5)}`));
    return;
  }

  need(A.out, '--open writes a file: give --out');
  need(A.open > 0 && A.open < beats, `--open is a beat of the loop, after 0 and before ${beats} (got ${A.open})`);
  const out = path.resolve(A.out), k = keyframe(A.open);
  need(out !== film, '--out is the film itself: give another name');
  const { packets } = probeVideo(film), pts = packets.map(p => p.pts).sort((x, y) => x - y);
  need(packets.some(p => p.key && p.pts === pts[k]), `beat ${A.open} is frame ${k}, which is not a keyframe, so the film can't be cut there without encoding it again: render it with --keys ${k}, or open it at a bar line`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-doors-'));
  onCleanup(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const ff = args => {
    const r = spawnSync(ffmpegPath(), ['-y', '-v', 'error', ...args], { encoding: 'utf8' });
    if (r.error || r.status !== 0) throw new RunError(`ffmpeg could not cut ${path.basename(film)}: ${firstLine(String(r.stderr || r.error).trim().split('\n').pop())}`);
  };
  // two files, split at the door's keyframe by its number (a seek would have to guess its timestamp), and joined
  // the other way round
  ff(['-i', film, '-map', '0:v:0', '-c', 'copy', '-f', 'segment', '-segment_frames', String(k), '-reset_timestamps', '1', '-segment_format', 'mp4', path.join(tmp, 'half%d.mp4')]);
  const whole = path.join(tmp, 'whole.mp4');
  fs.writeFileSync(path.join(tmp, 'list.txt'), concatList([1, 0].map(n => path.join(tmp, `half${n}.mp4`))));
  ff(['-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), '-c', 'copy', '-movflags', '+faststart+write_colr', whole]);
  const after = probeVideo(whole), bad = timelineProblems(after.packets, { frames, fps, timeBase: after.params.time_base, keys: [0, frames - k] });
  if (bad.length) throw new RunError(`the film did not come out whole: ${bad[0]}`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.copyFileSync(whole, out);
  const start = r6(scene.t0 + k / fps);
  fs.writeFileSync(`${out}.json`, JSON.stringify({
    ...side, silent_start: start, door: { beat: A.open, frame: k },
    sound: [{ song_t: start, dur: r6((frames - k) / fps) }, { song_t: r6(scene.t0), dur: r6(k / fps) }],
    keys: side.keys.map(q => ({ ...q, file_frame: (q.frame - k + frames) % frames, t: r6(((q.frame - k + frames) % frames) / fps) })).sort((x, y) => x.file_frame - y.file_frame),
  }, null, 2) + '\n');
  console.log(`${path.relative(process.cwd(), out)}  ${frames} frames from beat ${A.open}: song ${start.toFixed(3)} s to the loop's end, then its start (${r6(k / fps)} s)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) await main(run);
