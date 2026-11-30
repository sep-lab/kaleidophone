// ---- the frame -------------------------------------------------------------------------------
// How much the world is dancing at t: 0 while he watches, rushing back to 1 when he looks away.
function danceAt(tq) {
  const s = worldSeg(tq);
  if (s.normal) return 0;
  return s.prev ? ease((tq - s.t0) / RUSH) : 1;
}
// the bloom: the instrumental's psychedelic stretch, and a touch of it whenever the parts lock
function psyAt(tq) {
  const bloom = smooth(222, 231, tq) * (1 - smooth(253, 263, tq));
  return Math.max(bloom, 0.5 * lockAt(tq), 0.25 * smooth(163, 175, tq) * (1 - smooth(262, 271, tq)));
}

function draw(t, env, flags = {}) {
  // the whole canvas, every frame, whatever its shape: nothing of the last frame may show through
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#0f1016'; ctx.fillRect(0, 0, PXW, PXH);
  TEXT_BOX = null;
  if (flags.coverName) { cover(flags.coverName, flags); return null; }
  const land = PXW > PXH;
  setStage(land ? 1920 : 1080, land ? 1080 : 1920);
  frame(t, flags);
  if (flags.card != null) card(t - flags.card);
  return null;
}
// the reel's and the story's title, over their first seconds (the full film has its own, in the sky).
// Whole from the first frame -- a reel's first frame is its cover -- then gone before the card segment
// ends (3 s), so the film behind it carries on without a seam.
function card(u) {
  if (u < 0 || u > 2.95) return;
  const a = 1 - smooth(2.05, 2.85, u);
  stage();
  const cy = LAND ? VH * 0.42 : 430;                   // over the roof: both windows stay clear below it
  const g = ctx.createLinearGradient(0, cy - 260, 0, cy + 300);
  g.addColorStop(0, 'rgba(8,8,14,0)'); g.addColorStop(0.35, `rgba(8,8,14,${(0.42 * a).toFixed(3)})`); g.addColorStop(0.7, `rgba(8,8,14,${(0.42 * a).toFixed(3)})`); g.addColorStop(1, 'rgba(8,8,14,0)');
  ctx.fillStyle = g; ctx.fillRect(0, cy - 260, VW, 560);
  const fit = wordFit(TITLE, (LAND ? 0.5 : 0.72) * VW, { max: LAND ? 110 : 96, min: 60 }), h = fit.hgt;
  ctx.globalAlpha = a;
  fit.lines.forEach((str, i) => { const w = wordW(str, h), x = (VW - w) / 2; word(str, x, cy - h / 2 + i * h * 1.35, h, '#f8edd6', 5.2, 1); });
  const h2 = h * 0.36, w2 = wordW(CREDIT, h2);
  word(CREDIT, (VW - w2) / 2, cy + h * 0.5 + h * 1.35 * (fit.lines.length - 1) + 40, h2, '#f8edd6', 2.8, 1);
  ctx.globalAlpha = 1;
}
function frame(t, flags = {}) {
  const tq = G.onTwos(t), tw = worldT(tq);                 // tw: the street's clock, held from the last look
  LAST_T = tw;
  boilFrame(tq, 0.25);
  amp = 1.0;
  palAt(t);
  camAt(t, flags);
  const dance = flags.dance != null ? flags.dance : danceAt(tw), psy = flags.psy != null ? flags.psy : psyAt(tw) * dance;
  const S = sepState(t, tq);
  WORLD.dance = dance; WORLD.psy = psy; WORLD.t = t; WORLD.tq = tq;
  if (!TEXT_BOX) TEXT_BOX = titleBox(t);
  stage();
  drawSky(t, psy);
  gulls(t, tw, 'far');
  drawNeighbors(tw);
  const sway = treeSway(tw, dance);
  drawRoofStuff(t, sway);
  drawSepRoom(t, tq, S);
  drawPianoRoom(t, tq);
  drawFacade(tw, psy, dance);
  gulls(t, tw, 'perch');
  windowGlows(t);
  drawGround(tw, dance, psy);
  groundLeaves(t, tw);
  // everything standing in the street, back to front
  const items = [];
  for (const T of TREES) {
    items.push([T.z - 0.6, () => treeCrown(T, tw, sway, shedAt(tw), 'back')]);
    items.push([T.z, () => treeTrunk(T, tw, sway)]);
    items.push([T.z + 0.6, () => treeCrown(T, tw, sway, shedAt(tw), 'front')]);
  }
  items.push([LAMP.z, () => drawLamp(tw, dance)]);
  items.push([ST.walk - 0.15, () => drawCrossLights(tw, dance)]);
  people(t, tw, items);
  airLeaves(t, tq, items, tw);
  gulls(t, tw, 'near', items);
  items.sort((a, b) => a[0] - b[0]);
  for (const [, fn] of items) fn();
  stage();
  grainAll(0.06);
  titles(t);
  // in from black, out to black
  const fade = Math.max(1 - smooth(0.0, 1.4, t), smooth(DUR - 1.2, DUR - 0.15, t));
  if (fade > 0.001) { stage(); ctx.fillStyle = `rgba(6,6,10,${fade.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
  return null;
}
const WORLD = { dance: 1, psy: 0, t: 0, tq: 0 };
let TEXT_BOX = null;                       // where the lettering is this frame (stage px): gulls and leaves keep out
function treeSway(tq, dance) {
  const free = 0.35 * (fbm(tq * 0.35, 2) - 0.5) + 0.12 * Math.sin(tq * 0.9);
  const inTime = 0.55 * Math.sin(TAU * tq / (2 * G.beat)) * (0.5 + 0.8 * (instAt(tq) || 0.5)) + 0.3 * keysPulse(tq, 0.35);
  return lerp(free, inTime, dance);
}
// the trees shed through the evening
const shedAt = tq => 0.15 + 0.55 * clamp(tq / DUR);

// ---- titles: hand-lettered in the sky over the first wide shot ---------------------------------
function titleLayout() {
  const fit = wordFit(TITLE, 0.7 * Math.min(VW, LAND ? 1100 : VW), { max: LAND ? 96 : 92, min: 60 }), h = fit.hgt;
  const cy = LAND ? 150 : 330, h2 = h * (LAND ? 0.45 : 0.36), y2 = cy + h * (1.35 * (fit.lines.length - 1) + 1) + 34;
  const wMax = Math.max(...fit.lines.map(l => wordW(l, h)));
  return { fit, h, cy, h2, y2, box: [(VW - wMax) / 2 - 30, cy - 30, (VW + wMax) / 2 + 30, y2 + h2 + 30] };
}
function titleBox(t) { return t > 17.0 && t < 24.2 ? titleLayout().box : null; }
function titles(t) {
  const u = smooth(17.2, 18.6, t) * (1 - smooth(22.8, 24.0, t));
  if (u <= 0.001) return;
  stage();
  const { fit, h, cy, h2, y2 } = titleLayout();
  // a soft dark band behind the lettering, so it reads on the sunset
  const b0 = cy - 0.9 * h, b1 = y2 + h2 + 0.9 * h, g = ctx.createLinearGradient(0, b0, 0, b1), k = (LAND ? 0.34 : 0.26) * u;
  g.addColorStop(0, 'rgba(8,8,14,0)'); g.addColorStop(0.3, `rgba(8,8,14,${k.toFixed(3)})`); g.addColorStop(0.7, `rgba(8,8,14,${k.toFixed(3)})`); g.addColorStop(1, 'rgba(8,8,14,0)');
  ctx.fillStyle = g; ctx.fillRect(0, b0, VW, b1 - b0);
  ctx.globalAlpha = u;
  fit.lines.forEach((s, i) => { const w = wordW(s, h), x = (VW - w) / 2; word(s, x, cy + i * h * 1.35, h, '#f6ead2', 4.5, clamp((t - 17.2) / 1.6)); });
  const w2 = wordW(CREDIT, h2);
  word(CREDIT, (VW - w2) / 2, y2, h2, '#f6ead2', LAND ? 2.8 : 2.4, clamp((t - 18.6) / 0.9));
  ctx.globalAlpha = 1;
}

// ---- covers -----------------------------------------------------------------------------------
// One frame of the film, framed for a still, the title lettered over it. Each cover has a camera per
// shape -- S square (the stores), F 4:5 (the feed), P 9:16 (a reel's cover), L 16:9 (YouTube) -- and
// the lockup (title, credit under it) sits where every crop keeps it: on a 9:16 cover at 0.25 H, inside
// the profile grid's 3:4 and 1:1 crops; on the others at the top. Leaves and gulls keep out of it.
// The main cover is `lock`. still.mjs --cover all draws the
// squares; any other shape is still.mjs --t 0 --w W --h H --flags '{"coverName":"window"}'.
const COVERS = {
  // the whole building at the second lock, the leaves an eight-point star across it
  window: { t: 136.4, cam: {
    S: { ex: 6.0, ey: 7.4, ez: 13.5, look: [6.0, 8.85, 0.5], f: 1050 },
    F: { ex: 6.0, ey: 7.4, ez: 13.5, look: [6.0, 7.95, 0.5], f: 1050 },
    P: { ex: 6.0, ey: 8.0, ez: 11.5, look: [6.0, 9.2, 0.0], f: 1100 },
    L: { ex: 6.0, ey: 7.4, ez: 16, look: [6.0, 7.5, 0.5], f: 1100 } } },
  // his window while he talks, the leaves dancing round it (nobody's looking)
  halo: { t: 94.0, cam: {
    S: { ex: 6.0, ey: 9.2, ez: 4.0, look: [6.0, 9.8, -0.5], f: 800 },
    F: { ex: 6.0, ey: 9.2, ez: 4.0, look: [6.0, 9.0, -0.5], f: 820 },
    P: { ex: 6.0, ey: 9.5, ez: 4.0, look: [6.0, 10.2, 0.0], f: 820 },
    L: { ex: 6.0, ey: 9.2, ez: 4.0, look: [6.0, 9.5, -0.3], f: 760 } } },
  // the crossing at night, everyone in step
  street: { t: 205.5, cam: {
    S: { ex: 4.1, ey: 4.8, ez: 19.5, look: [4.1, 2.6, 4.0], f: 950 },
    F: { ex: 4.1, ey: 4.8, ez: 19.5, look: [4.1, 2.75, 4.0], f: 950 },
    P: { ex: 4.1, ey: 4.8, ez: 19.5, look: [4.1, 2.2, 4.0], f: 1150 },
    L: { ex: 4.6, ey: 4.8, ez: 20, look: [5.0, 2.8, 4.0], f: 1000 } } },
  // the main cover: the first lock -- both of them look, and the leaves run a figure of eight round them
  lock: { t: 74.6, cam: {
    S: { ex: 6.0, ey: 7.4, ez: 12, look: [6.0, 8.0, 0.6], f: 1080 },
    F: { ex: 6.0, ey: 7.4, ez: 12, look: [6.0, 7.75, 0.6], f: 1080 },
    P: { ex: 6.0, ey: 8.0, ez: 10.5, look: [5.75, 9.1, 0.0], f: 1150 },
    L: { ex: 6.0, ey: 7.4, ez: 14.5, look: [6.0, 7.5, 0.6], f: 1050 } } },
};
const coverShape = () => { const r = PXW / PXH; return Math.abs(r - 1) < 0.02 ? 'S' : r > 1.05 ? 'L' : r > 0.7 ? 'F' : 'P'; };
function cover(name, flags = {}) {
  // 'custom' (QA only): a cover framed by flags.coverT / flags.coverCam
  const c = name === 'custom' ? { t: flags.coverT, cam: { P: flags.coverCam, S: flags.coverCam, F: flags.coverCam, L: flags.coverCam }, dance: flags.dance, psy: flags.psy } : COVERS[name] || COVERS.window;
  const sh = coverShape();
  const vw = sh === 'L' ? 1920 : 1080, vh = sh === 'S' ? 1080 : sh === 'L' ? 1080 : Math.round(1080 * PXH / PXW);
  setStage(vw, vh);
  const L = coverLayout(sh);
  TEXT_BOX = Object.assign([0, L.top - 0.25 * L.h, VW, L.top + L.block + 0.25 * L.h], { cover: true });
  frame(c.t, { cam: c.cam[sh] || c.cam.S, dance: c.dance, psy: c.psy });
  coverTitle(sh, L);
}
function coverLayout(sh) {
  const tall = sh === 'P', land = sh === 'L';
  const fit = wordFit(TITLE, (land ? 0.5 : 0.78) * VW, { max: land ? 132 : 124, min: 60 }), h = fit.hgt, n = fit.lines.length;
  const h2 = h * 0.33, gap = 0.5 * h, titleH = h + (n - 1) * h * 1.35, block = titleH + gap + h2;
  const top = tall ? 0.25 * VH : land ? 0.075 * VH : 0.065 * VH;
  return { tall, land, fit, h, n, h2, gap, titleH, block, top };
}
function coverTitle(sh, L) {
  stage();
  const { tall, fit, h, h2, gap, titleH, block, top } = L;
  LAST_COVER = { shape: sh, top, bottom: top + block, h };
  // a soft dark band behind the lockup: from the top edge, or (tall) a band round it
  const b0 = tall ? top - 1.1 * h : 0, b1 = top + block + 1.0 * h;
  const g = ctx.createLinearGradient(0, b0, 0, b1);
  if (tall) { g.addColorStop(0, 'rgba(8,8,14,0)'); g.addColorStop(0.32, 'rgba(8,8,14,0.5)'); g.addColorStop(0.68, 'rgba(8,8,14,0.5)'); g.addColorStop(1, 'rgba(8,8,14,0)'); }
  else { g.addColorStop(0, 'rgba(8,8,14,0.6)'); g.addColorStop(0.55, 'rgba(8,8,14,0.4)'); g.addColorStop(1, 'rgba(8,8,14,0)'); }
  ctx.fillStyle = g; ctx.fillRect(0, b0, VW, b1 - b0);
  fit.lines.forEach((s, i) => { const w = wordW(s, h), x = (VW - w) / 2; word(s, x, top + i * h * 1.35, h, '#f8edd6', 7.2, 1); });
  const w2 = wordW(CREDIT, h2);
  word(CREDIT, (VW - w2) / 2, top + titleH + gap, h2, '#f8edd6', 3.6, 1);
}
let LAST_COVER = null;

boot({ bpm: 95, dur: DUR, draw, cover, idleT: 22.0, root: 110, downbeat: 0.005 });
