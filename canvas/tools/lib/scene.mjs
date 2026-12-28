// scene.mjs -- what the tools know about a scene piece (canvas/lib/scene.js): which bars of the song it
// is, and what of the song pack its page needs.
//
// piece.json "scene": {"bar": 8, "bars": 8, "env": ["rms"]}
//   bar, bars   the loop: `bars` whole bars from the bar line `bar` (0: the song's first downbeat)
//   env         the envelopes song.env() reads (none by default)
//   calm        [[from, to, times], ...]: from beat `from` of the loop to beat `to`, a shutter open `times` as long
//
// The page is a pure function of what is baked here, so a render is of the song pack it was built
// with and of nothing else. A page built with a real song's pack holds a slice of it: a render,
// never committed (docs/decisions/0007).
import { RunError } from './common.mjs';

const isInt = x => Number.isInteger(x) && x >= 0;
const r4 = x => +x.toFixed(4), r3 = x => +x.toFixed(3);

// The loop in song seconds, on the pack's grid.
export function sceneWindow(id, scene, pack) {
  const bad = msg => new RunError(`${id}: piece.json "scene": ${msg}`);
  if (!scene || typeof scene !== 'object' || Array.isArray(scene)) throw bad('must be an object: {"bar": 8, "bars": 8}');
  const { bar = 0, bars, calm = [] } = scene;
  if (!isInt(bar) || !isInt(bars) || bars < 1) throw bad(`"bar" and "bars" are whole numbers, "bars" at least 1 (got ${JSON.stringify(bar)}, ${JSON.stringify(bars)})`);
  if (!Array.isArray(calm) || !calm.every(c => Array.isArray(c) && c.length === 3 && c.every(Number.isFinite) && c[0] >= 0 && c[1] > c[0] && c[1] <= bars * 4 && c[2] >= 1 && c[2] <= 16)) {
    throw bad(`"calm" lists [from, to, times]: beats of the loop (0 to ${bars * 4}) and how many times as long the shutter is open there, 1 to 16 (got ${JSON.stringify(calm)})`);
  }
  const period = pack.period || 60 / pack.bpm;
  if (!(period > 0) || !Number.isFinite(pack.downbeat)) throw new RunError(`${id}: this song pack has no grid (bpm and downbeat): make it with \`kaleidophone envelope\``);
  const t0 = pack.downbeat + bar * 4 * period, dur = bars * 4 * period;
  if (t0 + dur > pack.dur + 0.02) throw new RunError(`${id}: bars ${bar} to ${bar + bars} end at ${(t0 + dur).toFixed(2)} s, after the song (${pack.dur.toFixed(2)} s)`);
  return { t0, dur, period, bpm: 60 / period, bar, bars };
}

// The drums: the pack's MIDI parts (a Session's, or a synthetic twin's). A song that has none gets a stand-in
// from its flux envelopes: the strong peaks of the low band are kicks, those of the high band on two and four
// snares, its others hats, each moved onto the sixteenth it is within 45 ms of. Good enough to choreograph to;
// for a part of your own, put it into the pack's events.midi as [[seconds, strength], ...].
export const DRUMS = ['kick', 'snare', 'hat', 'crash'];
export function sceneHits(pack) {
  const midi = (pack.events || {}).midi || {};
  if (DRUMS.some(k => (midi[k] || []).length)) return Object.fromEntries(DRUMS.map(k => [k, (midi[k] || []).map(([t, v = 1]) => [t, v])]));
  const beat = pack.period || 60 / pack.bpm, six = beat / 4;
  const snap = t => { const u = pack.downbeat + Math.round((t - pack.downbeat) / six) * six; return Math.abs(u - t) < 0.045 ? u : t; };
  // the peaks of an envelope, the bigger one of two within `wait` seconds, and none much weaker than the strong ones
  const peaks = (key, floor, wait) => {
    const a = pack[key] || [], q = pack.quantize || 1, out = [];
    for (let i = 3; i < a.length - 3; i++) {
      const v = a[i] / q;
      if (v < floor || a[i] < a[i - 1] || a[i] <= a[i + 1] || a[i] < a[i - 3] || a[i] < a[i + 3]) continue;
      const t = i / pack.fps, prev = out[out.length - 1];
      if (prev && t - prev[0] < wait) { if (v > prev[1]) out[out.length - 1] = [t, v]; } else out.push([t, v]);
    }
    const strong = out.map(p => p[1]).sort((x, y) => x - y)[Math.floor(out.length * 0.9)] || 0;
    return out.filter(p => p[1] >= 0.55 * strong || key !== 'bflux').map(([t, v]) => [snap(t), Math.min(1, v)]);
  };
  const high = peaks('hflux', 0.18, 0.09), backbeat = t => { const b = (t - pack.downbeat) / beat; return Math.abs(b - Math.round(b)) < 1e-6 && Math.abs(Math.round(b)) % 2 === 1; };
  const snare = ([t, v]) => v >= 0.5 && backbeat(t);
  return { kick: peaks('bflux', 0.35, 0.16), snare: high.filter(snare), hat: high.filter(h => !snare(h)), crash: [] };
}

// What the build bakes into the page as SCENE.
export function sceneBake(id, scene, pack) {
  const w = sceneWindow(id, scene, pack), a = w.t0 - 8 * w.period, b = w.t0 + w.dur + 4 * w.period;
  const hits = sceneHits(pack), env = { hz: pack.fps / 2, from: 0 };
  const k0 = Math.max(0, Math.floor((w.t0 - 1) * pack.fps / 2)), k1 = Math.ceil((w.t0 + w.dur + 1) * pack.fps / 2);
  env.from = r4(k0 / env.hz);
  for (const k of scene.env || []) {
    if (!Array.isArray(pack[k])) throw new RunError(`${id}: piece.json scene.env asks for "${k}", which this song pack does not have`);
    env[k] = [];
    for (let i = k0; i <= k1; i++) env[k].push(r3((pack[k][i * 2] ?? pack[k][pack[k].length - 1]) / (pack.quantize || 1)));
  }
  return {
    t0: r4(w.t0), dur: +w.dur.toFixed(6), period: +w.period.toFixed(6), bar: w.bar, bars: w.bars, synthetic: !!pack.synthetic,
    ...(scene.calm && scene.calm.length ? { calm: scene.calm } : {}),
    hits: Object.fromEntries(DRUMS.map(k => [k, hits[k].filter(([t]) => t > a - 1e-6 && t < b).map(([t, v]) => [r4(t), r3(v)])])), env,
  };
}
