#!/usr/bin/env node
// film.mjs -- a long film, drawn in parts: stop it, go on, draw a few seconds again.
//
//   node tools/film.mjs <piece> --song pack.json --t0 0 --dur 240 --out film.mp4 [--part 10]
//        [--fps --w --h --samples --workers --crf --tune --q --browser --flags --variant --seed: render.mjs's own]
//   node tools/film.mjs <the same command> --redo 40-60,120-130    those seconds of the film again, after a change
//   node tools/film.mjs <the same command> --redo all
//
// Every part is one render.mjs (--from, --to) into <out stem>.parts/, kept there. Run the command again after
// anything went wrong and it goes on with the parts that are missing; a part that fails is tried twice more.
// Between two parts the graphics chip is free for whoever waits for it (tools/lib/gpu.mjs). When all are
// there they are joined by stream copy, and the film is checked: every frame, once, one frame apart.
//
// A film is of one piece, one song and one setting. The parts remember what they were drawn from -- the page, the
// song, piece.json's settings, the flags (versionOf): if any of it has changed since, the command stops and says
// so, and --redo is how you say which seconds the change touches. The rest stays as it was drawn.
//
// Stateless pieces only: a stateful one would replay its whole history for every part (render it in one go).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import {
  CANVAS, UsageError, RunError, main, onCleanup, parseArgs, helpText, firstLine, loadPiece, loadDriver, loadSong,
  requireFfmpeg, ffmpegPath, hasFfprobe, probeVideo, timelineProblems, concatList,
} from './lib/common.mjs';
import { buildPiece } from './build.mjs';

const TRIES = 3;
// what goes on to render.mjs as it came: that is where it is checked
const PASSED = ['fps', 'w', 'h', 'samples', 'workers', 'crf', 'tune', 'q', 'browser', 'flags', 'variant', 'seed'];
const SPEC = {
  usage: 'node tools/film.mjs <piece> --song pack.json --out film.mp4 [--t0 s] [--dur s] [--part s] [--redo a-b,...|all] [render flags]',
  positional: [1, 1],
  flags: {
    song: { type: 'string', arg: 'pack.json', help: 'the song pack that drives the piece (required)' },
    out: { type: 'string', arg: 'film.mp4', help: 'the silent film (required); its parts are kept in <out stem>.parts/' },
    t0: { type: 'number', arg: 's', help: 'where the film starts, song seconds (default 0, a scene piece: its loop)' },
    dur: { type: 'number', arg: 's', help: 'its length (default: to the song\'s end, a scene piece: its loop)' },
    part: { type: 'number', arg: 's', help: 'seconds per part (default 10)' },
    redo: { type: 'string', arg: 'a-b,...|all', help: 'draw these seconds of the film again (whole parts), keep the rest' },
    ...Object.fromEntries(PASSED.map(k => [k, { type: k === 'variant' ? 'list' : 'string', repeat: k === 'variant', help: 'as render.mjs --' + k }])),
  },
};

const need = (ok, msg) => { if (!ok) throw new UsageError(msg); };
const r6 = x => +x.toFixed(6);

// The film's frames, cut into parts of `size` frames: [{ k, a, b }], the last as long as what is left.
export function filmParts(frames, size) {
  return Array.from({ length: Math.ceil(frames / size) }, (_, k) => ({ k, a: k * size, b: Math.min(frames, (k + 1) * size) }));
}

// "40-60,120" -> which parts have a frame in those seconds of the film (120: the part that second is in)
export function partsIn(ranges, parts, fps) {
  if (ranges === 'all') return parts.map(p => p.k);
  const end = parts.at(-1).b;
  const spans = String(ranges).split(',').map(r => {
    const m = /^\s*(\d+(?:\.\d+)?)(?:-(\d+(?:\.\d+)?))?\s*$/.exec(r), a = m && +m[1], b = m && (m[2] === undefined ? a + 1 / fps : +m[2]);
    need(m && b > a, `--redo takes seconds of the film, a-b, or all (got "${r}")`);
    need(a * fps < end, `--redo ${r.trim()} is past the end: the film is ${r6(end / fps)} s long, and --redo counts from its first picture, not the song's`);
    return [a * fps, b * fps];
  });
  return parts.filter(p => spans.some(([a, b]) => a < p.b && b > p.a)).map(p => p.k);
}

// What a part was drawn from, as one hash: the page, the flags, and what neither of them holds -- the song of a piece
// that isn't a scene (it is told the music picture by picture), piece.json's settings, a driver of the piece's own.
// Not the number of workers: it changes how a part is encoded, not what is on it.
export function versionOf({ page, song, piece, flags }) {
  const own = path.join(piece.dir, 'driver.mjs'), { scene, render, variants } = piece.spec, h = crypto.createHash('sha256');
  for (const x of [fs.readFileSync(page), scene ? '' : fs.readFileSync(song), JSON.stringify([{ ...render, workers: 0 }, variants ?? null]), fs.existsSync(own) ? fs.readFileSync(own) : '', JSON.stringify(flags)]) h.update(x).update('\0');
  return h.digest('hex');
}

async function film() {
  const A = parseArgs(process.argv.slice(2), SPEC);
  if (A.help) { console.log(helpText(SPEC)); return; }
  const id = A._[0], piece = loadPiece(id), drv = await loadDriver(piece);
  need(A.song, `--song is required (usage: ${SPEC.usage})`);
  need(A.out, '--out is required: the film\'s file');
  need(!drv.stateful, `${id} is stateful: every part would replay the film from its start. Render it in one go (render.mjs)`);
  const pack = loadSong(A.song), loop = drv.window ? drv.window(pack) : null;
  const fps = +(A.fps ?? (piece.spec.render || {}).fps ?? 24);
  need(fps > 0, `--fps must be positive (got ${A.fps})`);
  const t0 = A.t0 ?? (loop ? r6(loop.t0) : 0), dur = A.dur ?? r6((loop ? loop.t0 + loop.dur : pack.dur) - t0);
  need(t0 >= 0 && dur > 0, `the film starts at ${t0} s and is ${dur} s long: give --t0 and --dur inside the song`);
  need(A.part === undefined || A.part > 0, `--part must be positive (got ${A.part})`);
  const frames = Math.round(dur * fps), size = Math.max(1, Math.round((A.part ?? 10) * fps));
  need(frames >= 1, `--dur ${dur} is less than one frame at ${fps} fps`);
  const parts = filmParts(frames, size), again = A.redo === undefined ? [] : partsIn(A.redo, parts, fps);
  requireFfmpeg();

  const out = path.resolve(A.out), stem = out.slice(0, out.length - path.extname(out).length), dir = `${stem}.parts`, book = path.join(dir, 'film.json');
  need(!fs.existsSync(dir) || fs.statSync(dir).isDirectory(), `${dir} is in the way: the parts go into a folder of that name`);
  fs.mkdirSync(dir, { recursive: true });
  // one page for all the parts, so a file changed halfway can't get into the second half alone; and it is this run's
  // own, so the same command given again meanwhile can't change it either
  const page = path.join(dir, `page.${process.pid}.html`);
  onCleanup(() => fs.rmSync(page, { force: true }));
  buildPiece(id, { song: A.song, out: page, quiet: true });
  const flags = PASSED.filter(k => A[k] !== undefined).flatMap(k => [`--${k}`, String(A[k])]);
  const version = () => versionOf({ page, song: A.song, piece: loadPiece(id), flags: PASSED.filter(k => k !== 'workers').map(k => A[k] ?? null) }), drawn = version();
  const plan = { piece: id, t0: r6(t0), fps, frames, size };
  const old = fs.existsSync(book) ? JSON.parse(fs.readFileSync(book, 'utf8')) : { ...plan, parts: {} };
  need(Object.keys(plan).every(k => old[k] === plan[k]), `${path.basename(dir)} holds the parts of another film (${old.piece}, ${old.frames} frames at ${old.fps} fps from ${old.t0} s, ${old.size} a part): give --out another name`);
  const note = { ...plan, parts: { ...old.parts } }, fileOf = p => path.join(dir, `${String(p.k).padStart(4, '0')}.mp4`);
  const has = p => note.parts[p.k] && fs.existsSync(fileOf(p));
  const other = parts.filter(p => has(p) && note.parts[p.k] !== drawn && !again.includes(p.k));
  need(!other.length || A.redo !== undefined, `the piece, the song or a setting has changed since ${other.length} of the ${parts.length} parts were drawn: --redo all, or --redo 40-60 for the seconds the change touches (the rest stays as it is)`);
  const todo = parts.filter(p => again.includes(p.k) || !has(p)), T = Date.now();
  // the parts are joined as they are, so those that stay must have the size this command draws
  const { w = 1080, h = 1920 } = piece.spec.render || {}, now = `${+(A.w ?? w)}x${+(A.h ?? h)}`;
  const stay = parts.filter(p => !todo.includes(p)).map(p => `${fileOf(p)}.json`).filter(f => fs.existsSync(f)).map(f => JSON.parse(fs.readFileSync(f, 'utf8')).size).map(s => `${s.w}x${s.h}`).find(s => s !== now);
  need(!stay, `the parts that would stay are ${stay} and this command draws ${now}: a film has one size (--redo all draws it all again)`);
  console.log(`${id}: ${(frames / fps).toFixed(2)} s, ${frames} frames in ${parts.length} parts, ${todo.length} to draw`);

  let child = null;
  onCleanup(() => { if (child && child.exitCode === null) child.kill('SIGTERM'); });
  const render = p => new Promise((resolve, reject) => {
    child = spawn(process.execPath, [path.join(CANVAS, 'tools', 'render.mjs'), id, '--song', A.song, '--html', page, '--t0', String(t0), '--dur', String(dur),
      '--from', String(p.a), '--to', String(p.b), '--out', fileOf(p), ...flags], { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    child.stderr.on('data', d => { err = (err + d).slice(-4000); });
    child.stdout.on('data', d => { for (const l of String(d).split('\n')) if (/waiting for the graphics chip/.test(l)) console.log(l); });
    child.on('error', reject);
    child.on('close', code => (code === 0 ? resolve() : reject(Object.assign(new RunError(firstLine(err.trim().split('\n').pop()) || `render.mjs exited ${code}`), { asked: code === 2 }))));
  });
  for (const [n, p] of todo.entries()) {
    for (let go = 1; ; go++) {
      try { await render(p); break; } catch (e) {
        // exit 2: render.mjs refused the request, and would again
        if (e.asked || go === TRIES) throw new RunError(`part ${p.k + 1} of ${parts.length} (${(p.a / fps).toFixed(1)} to ${(p.b / fps).toFixed(1)} s): ${e.message.replace(/^kaleidophone-canvas: /, '')}${n ? ` -- ${n} new part${n > 1 ? 's are' : ' is'} done: run the command again to go on` : ''}`);
        console.warn(`warning: part ${p.k + 1}, try ${go} of ${TRIES}: ${e.message}`);
        await new Promise(r => setTimeout(r, 5000 * go));
      }
    }
    // render.mjs reads the song, piece.json and the driver for every part: did one of them change since the first?
    const same = version() === drawn;
    if (same) note.parts[p.k] = drawn; else delete note.parts[p.k];
    fs.writeFileSync(`${book}.new`, JSON.stringify(note, null, 1) + '\n');
    fs.renameSync(`${book}.new`, book);
    if (!same) throw new RunError(`the song, piece.json or the driver changed while part ${p.k + 1} was drawn, so it doesn't count: run the command again`);
    const each = (Date.now() - T) / 1000 / (n + 1), left = todo.length - n - 1;
    console.log(`part ${p.k + 1} of ${parts.length} (${(p.a / fps).toFixed(1)} to ${(p.b / fps).toFixed(1)} s)${left ? `, ${left} to go, about ${Math.ceil(each * left / 60)} min` : ''}`);
  }

  // joined by stream copy next to the film, then moved over it: it is the old one or the whole new one
  const list = path.join(dir, 'list.txt'), joined = path.join(dir, `joined${path.extname(out) || '.mp4'}`);
  fs.writeFileSync(list, concatList(parts.map(fileOf)));
  const ff = spawnSync(ffmpegPath(), ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart+write_colr', joined], { encoding: 'utf8' });
  if (ff.error || ff.status !== 0) throw new RunError(`ffmpeg could not join the parts: ${firstLine((ff.stderr || '').trim().split('\n').pop() || (ff.error && ff.error.message))}`);
  if (hasFfprobe()) {
    const { params, packets } = probeVideo(joined);
    const bad = timelineProblems(packets, { frames, fps, timeBase: params.time_base, keys: parts.map(p => p.a) });
    if (bad.length) throw new RunError(`the joined film is not whole: ${bad[0]}. The parts were kept in ${path.basename(dir)}`);
  }
  fs.renameSync(joined, out);
  const side = JSON.parse(fs.readFileSync(`${fileOf(parts[0])}.json`, 'utf8'));
  fs.writeFileSync(`${out}.json`, JSON.stringify({
    ...side, html: 'built from the piece\'s source with this song', silent_start: r6(t0), frames: { window: frames, from: 0, to: frames, rendered: frames },
    keys: parts.map(p => ({ frame: p.a, file_frame: p.a, t: r6(p.a / fps), song_t: r6(t0 + p.a / fps) })),
    film: { parts: parts.length, part_s: r6(size / fps), versions: new Set(parts.map(p => note.parts[p.k])).size },
  }, null, 2) + '\n');
  console.log(`DONE ${out}  ${frames} frames in ${((Date.now() - T) / 1000).toFixed(0)}s  + ${path.basename(out)}.json (the parts stay in ${path.basename(dir)}/ for --redo)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) await main(film);
