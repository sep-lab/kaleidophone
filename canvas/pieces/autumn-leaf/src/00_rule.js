// ============================================================================
//  AUTUMN LEAF -- Project 5, 2026.
//  One building at dusk, seen from a window across the street. Upstairs a man talks into a
//  microphone; downstairs a man plays the piano with his eyes closed. They never meet.
//
//  THE RULE: the world dances only when nobody is looking.
//   * Leaves fly in formation, the trees sway in time, the gulls loop, the people on the
//     crossing move in step -- for as long as nobody watches.
//   * When he turns to the window, it snaps back to ordinary: leaves just fall, people just walk.
//     It carries on from wherever the dance left it, so each time things are somewhere they
//     couldn't have got to. When he looks away, everything rushes back into the dance.
//   * The piano player's eyes are closed, so the world dances for him the whole time.
//   * When their two parts lock, both look at once -- and, for once, it doesn't stop.
//   * The cigarette left on the ashtray is the clock: lit in the first frame, its ash grows the
//     whole song and falls on the last note. The ashtray already holds one butt per release.
//
//  Everything is a pure function of time and the song pack (docs/TECHNIQUES.md #30). The
//  schedule -- when he looks, when the parts lock -- comes from the vocal take (pauses, lines),
//  baked from the private pack as AL (piece.json "bake"); no words are in this file.
// ============================================================================
const TITLE = 'AUTUMN LEAF', CREDIT = 'PROJECT 5';
const DUR = 286.42;
const G = makeGrid({ bpm: 95, downbeat: 0.005, beatsPerBar: 4 });
const AL0 = { look: [], lock: [], pianoOpen: [], peek: [], keys: [], speech: [], final: [[DUR - 1.6, 1]], sections: [] };
const REACT = 0.12;          // his eyes reach the window this long after his head starts to turn
const RUSH = 0.9;            // seconds for the world to rush back into formation when he looks away
const LIGHT_AT = 0.4;        // the cigarette is lit here (s)
const BUTTS = 14;            // one per release before this one

// the events: the pack's (render, cover), else the baked ones (live), else none
let EVCACHE = null;
function evAL() {
  const e = (EV.events && EV.events.al) || (typeof AL !== 'undefined' && AL) || AL0;
  if (EVCACHE && EVCACHE.src === e) return EVCACHE;
  const get = k => Array.isArray(e[k]) ? e[k] : (AL0[k] || []);
  const S = { src: e, look: get('look'), lock: get('lock'), pianoOpen: get('pianoOpen'), peek: get('peek'),
    keys: get('keys'), speech: get('speech'), sections: get('sections') };
  S.final = (get('final')[0] || [DUR - 1.6])[0];
  S.watch = buildWatch(S);
  EVCACHE = S; return S;
}
// When the world is watched: his looks minus the locks (both look: it doesn't stop), plus the peek.
function buildWatch(S) {
  const W = [];
  for (const [a, , b] of S.look) {
    let segs = [[a + REACT, b + 0.05]];
    for (const [la, , lb] of S.lock) segs = segs.flatMap(([x, y]) => (lb <= x || la >= y) ? [[x, y]] : [[x, la], [lb + REACT, y]].filter(([p, q]) => q - p > 0.08));
    W.push(...segs);
  }
  for (const [a, , b] of S.peek) W.push([a + REACT, b]);
  W.sort((p, q) => p[0] - q[0]);
  const M = [];
  for (const w of W) { if (M.length && w[0] <= M[M.length - 1][1] + 0.02) M[M.length - 1][1] = Math.max(M[M.length - 1][1], w[1]); else M.push(w.slice()); }
  return M;
}
// The world's state at t: { normal: bool, t0: when this stretch began, prev: the watch before a dance }.
function worldSeg(t) {
  const W = evAL().watch;
  let prev = null;
  for (const w of W) {
    if (t < w[0]) break;
    if (t < w[1]) return { normal: true, t0: w[0], t1: w[1] };
    prev = w;
  }
  return prev ? { normal: false, t0: prev[1], prev } : { normal: false, t0: -1e9, prev: null };
}
// spans helpers
function spanAt(list, t) { for (const e of list) if (t >= e[0] && t < e[2]) return e; return null; }
// a smooth 0..1 for being inside any span of the list, with its own in and out times
function spanSmooth(list, t, tin = 0.25, tout = 0.3) {
  let v = 0;
  for (const [a, , b] of list) {
    if (t < a - 0.01 || t > b + tout + 0.01) continue;
    v = Math.max(v, Math.min(ease((t - a) / tin), 1 - ease((t - b) / tout)));
  }
  return v;
}
const lockAt = t => spanSmooth(evAL().lock, t, 0.6, 1.0);
// the piece's sections, for the dance's figures: index of the section t is in
function sectionIdx(t) { const s = evAL().sections; let i = 0; while (i < s.length && t >= s[i][0]) i++; return i; }
// The music, read a drawing ahead: the picture is drawn on twos (a new drawing every 1/12 s), so a
// reaction read at the drawing's own time would land 0-83 ms after the sound. Read at the end of the
// drawing's hold, it lands 0-83 ms before it -- where a hit drawing belongs.
const MUSIC_LEAD = 1 / 12;
// the instrumental's hits (keys), as an envelope and as a step counter
function keysPulse(t, d = 0.18) { return evPulse(evAL().keys, t + MUSIC_LEAD, 0.01, d); }
function keysCount(t) { return evNth(evAL().keys, t + MUSIC_LEAD); }
// his voice and the instrument's level: the pack's envelopes; live (a dropped track, no pack), the
// page's own vocal and level estimates
const voxAt = t => (ENV.pack && ENV.pack.vox) ? envAt('vox', t + MUSIC_LEAD) : clamp(1.4 * (ENV.now.voc || 0));
const instAt = t => (ENV.pack && ENV.pack.inst) ? envAt('inst', t + MUSIC_LEAD) : clamp(2.2 * (ENV.now.rms || 0));

// ---- the story's own times (s): what he does, besides talking and looking ----
const STORY = {
  light: [0.0, 2.9],          // the lighter, the cigarette lit, put down on the ashtray, hands back
  phones: [5.4, 7.6],          // headphones from his neck onto his ears
  sip1: [15.6, 18.4],          // a sip of tea before he starts
  lean: [21.0, 22.9],          // he leans into the mic
  papers: [50.6, 54.8],        // a hand on the papers
  sip2: [77.6, 79.6],
  phonesOff: [159.9, 161.8],   // after his last line: headphones off, back onto his neck
  leanBack: [161.6, 163.4],    // he sits back and closes his eyes
  open: [271.5, 272.3],        // the last look
  leafLand: [282.6, 283.4],    // the leaf comes to rest beside the ashtray
};
const EYES_SHUT = [163.0, 271.55];   // his eyes are closed through the instrumental (but for the peek)
// The last look catches the world dancing, and it stops dead: from here the street's clock is held
// (leaves hang where they were, people mid-step, gulls mid-wingbeat). Only he, the piano, the smoke,
// the camera and one leaf go on.
const FREEZE = STORY.open[0] + REACT;
const worldT = t => Math.min(t, FREEZE - 1e-4);
