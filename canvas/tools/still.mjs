#!/usr/bin/env node
// still.mjs -- lossless PNG stills: QA frames at chosen times, or the piece's covers.
//
//   node tools/still.mjs <piece> --song pack.json --t 12.5,30,60 [--w 540 --h 960] [--out dir] [--qa]
//                                  [--flags '{"noSpots":true}'] [--card --t0 51] [--html file.html]
//                                  [--variant ending=lamp]   (a piece with "variants"; named <piece>.ending-lamp_<t>.png)
//   node tools/still.mjs <piece> --song pack.json --cover main,drift [--size 3000] [--out dir]
//   node tools/still.mjs <piece> --song pack.json --cover all
//
// --sheet also draws them all onto one labelled PNG (<prefix>_sheet.png, --cols across) and
// prints only that: one picture to look at instead of one per time.
//
// --qa draws every declared body<->furniture contact on the frame and prints the worst one
// (pieces built on the rig v2 contact log; see docs/TECHNIQUES.md, "contact QA").
// PNG, not JPEG: stills are for judging, and covers are deliverables. They go in --out, by default
// canvas/out/stills/ (git ignores canvas/out/, wherever the command is run from).
//
// Like render.mjs, the piece is built from its source with THIS song pack first (--html to open
// another file), and a page error or a request for anything but a local file fails the run
// (--allow-page-errors to keep going). A stateful piece has no "frame at t" without its history,
// so each of its stills gets a fresh page that warms up into t: `--t 60,70` gives the same t=70
// as `--t 70` alone. On a graphics chip that renders are using, stills go to the head of the line
// (tools/lib/gpu.mjs): somebody is waiting for them.
import fs from 'node:fs';
import path from 'node:path';
import {
  CANVAS, UsageError, RunError, main, onCleanup, parseArgs, helpText, firstLine, loadPiece, loadDriver, loadSong,
  launch, openPiece, assertPageOk, buildForRun, pieceVariants, resolveVariant, variantTag, withVariant, BROWSERS, browserKind, capture, chipLost, throughResets, initPage,
} from './lib/common.mjs';
import { drawSheet } from './lib/sheet.mjs';
import { gpuSlot } from './lib/gpu.mjs';

// where stills go without --out: inside canvas/out/, which git ignores (never the folder the command runs in)
const STILLS = path.join(CANVAS, 'out', 'stills');

const SPEC = {
  usage: 'node tools/still.mjs <piece> --song pack.json (--t t1,t2,... | --cover name,...|all) [flags]',
  positional: [1, 1],
  flags: {
    song: { type: 'string', arg: 'pack.json', help: 'the song pack that drives the piece (required)' },
    t: { type: 'numbers', arg: 's,s,...', help: 'stills at these song times (seconds)' },
    cover: { type: 'optional', arg: 'name,...|all', help: 'the piece\'s covers instead (bare --cover = all)' },
    size: { type: 'int', arg: 'px', help: 'cover width (height keeps the cover\'s aspect; default: piece.json)' },
    w: { type: 'int', arg: 'px', help: 'still width (default 540)' },
    h: { type: 'int', arg: 'px', help: 'still height (default: 16:9 portrait of --w)' },
    out: { type: 'string', arg: 'dir', help: 'where the PNGs go (default canvas/out/stills, which git ignores)' },
    prefix: { type: 'string', help: 'file name prefix for --t stills (default: the piece id, and the --variant asked for)' },
    sheet: { type: 'bool', help: 'also every still on one labelled PNG, <prefix>_sheet.png; only it is listed' },
    cols: { type: 'int', arg: 'n', help: 'stills across the --sheet (default: up to 4)' },
    samples: { type: 'int', arg: 'n', help: 'a scene piece: looks per picture (default: piece.json render.samples)' },
    qa: { type: 'bool', help: 'draw the rig\'s contact log on the frame and print the worst contact' },
    flags: { type: 'json', arg: '{...}', help: 'extra per-frame flags, as JSON' },
    variant: { type: 'list', repeat: true, arg: 'axis=option', help: 'a piece with "variants": the option to draw on that axis (default: piece.json\'s)' },
    card: { type: 'bool', help: 'the piece\'s signature card (with --t0: the window it opens)' },
    t0: { type: 'number', arg: 's', help: 'the window start the card belongs to (default 0)' },
    fps: { type: 'number', help: 'frame rate the piece is timed at (default: piece.json, else 24)' },
    mode: { type: 'string', choices: ['reel', 'story', 'none'], help: 'stateful pieces: which cards to draw (default none)' },
    seed: { type: 'number', help: 'the piece\'s seed (default: the driver\'s)' },
    html: { type: 'string', arg: 'file.html', help: 'open this HTML instead of building the piece now' },
    'allow-page-errors': { type: 'bool', help: 'keep going when the page throws or requests anything but a local file' },
    photo: { type: 'string', arg: 'scan.jpg', help: 'a photo piece: the scan to build it with (default: its synthetic negative)' },
    browser: { type: 'string', choices: BROWSERS, help: 'a WebGL piece: gpu, cpu (SwiftShader) or auto (gpu on macOS; default)' },
  },
};

const need = (ok, msg) => { if (!ok) throw new UsageError(msg); };

await main(async () => {
  const A = parseArgs(process.argv.slice(2), SPEC);
  if (A.help) { console.log(helpText(SPEC)); return; }
  const id = A._[0];
  const piece = loadPiece(id);
  const drv = await loadDriver(piece);
  need(A.song, `--song is required: the song pack to draw from (usage: ${SPEC.usage})`);
  const pack = loadSong(A.song);
  const variants = pieceVariants(piece);
  const flags = A.flags ?? {};
  need(flags && typeof flags === 'object' && !Array.isArray(flags), '--flags must be a JSON object, e.g. \'{"noSpots":true}\'');
  need(!Object.hasOwn(flags, 'variant'), '--flags can\'t set "variant": choose an option with --variant axis=option');
  const { choice, given } = resolveVariant(id, variants, A.variant || []);
  need(A.cover || A.t, 'give --t t1,t2,... or --cover name,...|all');
  need(!(A.cover && A.t), 'give --t or --cover, not both');
  need(!(A.cover && (A.variant || []).length), '--variant is for --t stills: a cover is drawn by its name (--cover)');
  const allowPageErrors = !!A['allow-page-errors'];
  need(A.samples === undefined || (drv.window && A.samples >= 1), drv.window ? `--samples must be at least 1 (got ${A.samples})` : `--samples is a scene piece's quality (piece.json "scene"), and ${id} isn't one`);
  // a scene piece draws a picture from n looks, inside a shutter that is part of a frame
  const looks = drv.window ? { samples: A.samples ?? +((piece.spec.render || {}).samples || 8), asked: A.samples !== undefined, fps: A.fps ?? +((piece.spec.render || {}).fps || 30), flags } : {};
  need(A.cols === undefined || (A.sheet && A.cols > 0), '--cols is how many stills go across a --sheet: a positive number');
  const sheet = [];                                               // {label, png, w, h} per still, for --sheet

  let covers, cw, ch, times, w, h, opts;
  if (A.cover) {
    const C = piece.spec.covers;
    need(C, `${id} has no "covers" in piece.json`);
    const all = C.variants.map(v => v.name);
    const names = A.cover === true || A.cover === 'all' ? all : String(A.cover).split(',').map(s => s.trim());
    for (const n of names) need(all.includes(n), `${id}: no cover "${n}" (have: ${all.join(', ')})`);
    covers = names.map(n => C.variants.find(v => v.name === n));
    need(A.size === undefined || A.size > 0, `--size must be positive (got ${A.size})`);
    [cw, ch] = A.size ? [A.size, Math.round(A.size * C.size[1] / C.size[0])] : C.size;
  } else {
    times = A.t;
    for (const t of times) need(t >= 0, `--t ${t}: song time can't be negative`);
    w = A.w ?? 540; h = A.h ?? Math.round(w * 16 / 9);
    need(w > 0 && h > 0, `--w and --h must be positive (got ${w}x${h})`);
    const fps = A.fps ?? +((piece.spec.render || {}).fps || 24);
    need(fps > 0, `--fps must be positive (got ${fps})`);
    need((A.t0 ?? 0) >= 0, `--t0 is song time and can't be negative (got ${A.t0})`);
    opts = { t0: A.t0 ?? 0, dur: 1, fps, w, h, card: !!A.card, mode: A.mode || 'none', flags, variant: choice, ...looks };
  }
  // stills of an option asked for carry it in their names, so two options' stills never overwrite each other
  const tag = variantTag(variants, given), prefix = tag ? `${id}.${tag}` : id;
  const outDir = A.out ? path.resolve(A.out) : STILLS;
  need(!fs.existsSync(outDir) || fs.statSync(outDir).isDirectory(), `${A.out ? `--out ${A.out}` : outDir} is a file: give a folder`);

  const { file: html } = await buildForRun(piece, A.song, A.html, { photo: A.photo });
  fs.mkdirSync(outDir, { recursive: true });
  const kind = browserKind(A.browser, !!(piece.spec.render || {}).webgl);
  const giveBack = kind === 'gpu' ? await gpuSlot(`${id}, stills`, { first: true, onWait: () => console.log(`${id}: waiting for the graphics chip`) }) : () => {};
  onCleanup(giveBack);
  let browser = await launch([], { kind });
  onCleanup(() => browser.close());
  // a WebGL piece's still, drawn again when the system took the graphics chip back under it (a stateful piece's isn't:
  // its history went with the page)
  const again = (what, page, fn) => throughResets(async reset => { if (reset && !browser.isConnected()) browser = await launch([], { kind }); return await fn(reset); },
    async e => kind !== 'canvas2d' && !drv.stateful && await chipLost(page(), drv.canvasSelector, e),
    () => { console.warn(`warning: ${id}: the graphics chip was reset at ${what}: drawing it again on a fresh page`); page()?.close().catch(() => { /* gone with it */ }); });

  async function png(page, file, label) {
    const bytes = await capture(page, drv.canvasSelector);
    fs.writeFileSync(file, bytes);
    if (A.sheet) sheet.push({ label, png: bytes });
    return file;
  }
  const guard = async (what, fn) => {
    try { return await fn(); } catch (e) {
      if (e instanceof RunError || e instanceof UsageError) throw e;
      throw new RunError(`${id}: ${what} failed: ${firstLine(e.message)}`);
    }
  };

  if (covers) {
    const C = piece.spec.covers;
    for (const variant of covers) {
      const name = variant.name;
      const query = C.mode === 'cover' && drv.coverQuery ? drv.coverQuery({ size: cw }) : drv.query({ w: cw, h: ch, seed: A.seed });
      let page;
      await again(`cover "${name}"`, () => page, async () => {
        page = await openPiece(browser, html, query, { width: 1080, height: 1920 }, { allowPageErrors });
        await guard(`cover "${name}"`, async () => {
          await drv.init(page, pack, { ...looks });
          const T = Date.now();
          await drv.cover(page, name, variant, pack, variant, looks);
          assertPageOk(page, `${id}: cover "${name}"`);
          const f = await png(page, path.join(outDir, `${id}_cover_${name}_${cw}.png`), name);
          if (!A.sheet) console.log(`${path.relative(process.cwd(), f)}  ${Date.now() - T} ms`);
        });
      });
      await page.close();
    }
  } else {
    const query = { ...drv.query({ w, h, seed: A.seed }), ...(A.qa ? { qa: 1 } : {}) };
    const viewport = { width: Math.min(w, 1080), height: Math.min(h, 1920) };
    const open = async () => {
      const page = await openPiece(browser, html, query, viewport, { allowPageErrors });
      try {
        await guard('init', () => initPage(drv, page, pack, opts, kind !== 'canvas2d'));
        assertPageOk(page, `${id}: init`);
      } catch (e) { page.close().catch(() => { /* already gone */ }); throw e; }
      return page;
    };
    // stateless: one page draws every t. Stateful: a fresh page per t (see the header).
    let page = null;
    for (const t of times) {
      const [res, f] = await again(`t ${t}`, () => page, async reset => {
        let drawn;
        if (drv.stateful) {
          page = await open();
          // a stateful piece has no "frame at t" without its history: warm up into it
          const o = { ...opts, t0: t, dur: 0.05 };
          if (drv.plan) drv.plan(pack, { ...o, snap: false });
          const wn = Math.round((drv.warmup || 3) * o.fps);
          for (let i = -wn; i <= 0; i++) drawn = await guard(`t ${t}`, () => drv.draw(page, withVariant(drv.frame(t + i / o.fps, pack, o), choice)));
        } else {
          if (reset || !page) page = await open();
          drawn = await guard(`t ${t}`, () => drv.draw(page, withVariant(drv.frame(t, pack, opts), choice)));
        }
        assertPageOk(page, `${id}: t ${t}`);
        return [drawn, await png(page, path.join(outDir, `${A.prefix || prefix}_${t.toFixed(3)}.png`), `t ${t.toFixed(3)}`)];
      });
      const qa = res && res.contacts ? res.contacts : null;
      if (!A.sheet || (A.qa && qa)) console.log(`${path.relative(process.cwd(), f)}${qa ? '  contacts ' + JSON.stringify(qa) : ''}`);
      if (drv.stateful) { await page.close(); page = null; }
    }
    if (page) await page.close();
  }
  if (A.sheet) {
    const [sw, sh] = covers ? [cw, ch] : [w, h];
    const file = path.join(outDir, `${A.prefix || prefix}_${covers ? 'covers_' : ''}sheet.png`);
    fs.writeFileSync(file, await guard('the sheet', () => drawSheet(browser, sheet, sw, sh, A.cols)));
    console.log(`${path.relative(process.cwd(), file)}  ${sheet.length} stills`);
  }
  await browser.close();
});
