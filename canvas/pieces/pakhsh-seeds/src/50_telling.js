// The story, told with a list of words: [[when, how loud], ...] and the moment of the loudest one. Every word takes
// seeds with it, from the side of the mouth. Then the camera: close to him, on a word closer still to the side that is
// bare already, back, and up into the sky.
const nothingSaid = () => ({ left: new Array(SEAT).fill(Infinity), burst: Infinity, bird: Infinity, home: Infinity, taken: 0 });
// a word is said now: seeds let go, each a little later than the last
function sayWord(S, now, t, seeds, r) { for (let c = Math.round(seeds); c > 0 && now.taken < SEAT; c--) now.left[S.queue[now.taken++]] = t + 0.20 * r(); }
function sayLoudest(S, now, t) { now.burst = t; now.bird = t + 0.95; for (; now.taken < SEAT; now.taken++) { const i = S.queue[now.taken]; now.left[i] = t + S.at[i].late; } }
function tellAll(S, words, burst, home = Infinity, share = 108) {
  const now = nothingSaid(), said = words.filter(w => w[0] < burst - 0.1), sum = said.reduce((a, w) => a + w[1], 0), r = rng(99);
  for (const [t, v] of said) sayWord(S, now, t, share * v / sum, r);
  sayLoudest(S, now, burst); now.home = home; return now;
}
const settled = (t, a, b) => (a < Infinity ? settle((t - a) / (b - a)) : 0);   // what never begins is never done
// T: { dur, burst, home, near: [from, to] } in seconds; cut: the time of the picture (a look a bit earlier or later must not jump over a cut)
function tellingCamera(T, t, cut = t) {
  const [a, b] = T.near || [Infinity, Infinity]; if (cut >= a - 1e-6 && cut < b - 1e-6) return [2.45 + 0.10 * (t - a), 668 + 16 * (t - a), 628 - 8 * (t - a)];
  const B = T.burst, back = settled(t, T.home + 0.1, T.dur); let z = 2.30 - 1.30 * settled(t, 0.45, 3.15) + 0.05 * settled(t, 3.2, B) - 0.07 * settled(t, B - 0.05, B + 1.3), x = 590 - 50 * settled(t, 0.5, 3.1), y = 688 + 272 * settled(t, 0.4, 3.1) - UP * settled(t, B + 0.25, B + 2.1);
  z = lerp(z, 2.30, back); x = lerp(x, 590, back); y = lerp(y, 688, back); return [z, x + 5 * Math.sin(TAU * t / T.dur), y + 4 * Math.sin(2 * TAU * t / T.dur)];
}
// how he moves: [x, y, x a moment ago (the coat follows)]
const tellingSway = (t, voice, dur = 17.8) => { const f = u => 15 * Math.sin(TAU * u / dur * 4) + 7 * Math.sin(TAU * u / dur * 9 + 1) + 9 * (voice(u - 0.12) - 0.5); return [f(t), 4 * Math.sin(TAU * t / dur * 6 + 2), f(t - 0.1)]; };
// while it listens: it comes closer, and looks up when everything has been said
function listeningCamera(now, t, level) {
  const near = [1.32 + 0.05 * level, 548, 850], far = [1.02, 540, 960], up = [0.96, 540, 530], k = settled(t, 0, 2.2), l = settled(t, now.burst + 0.25, now.burst + 2.1), m = settled(t, now.home, now.home + 2.3);
  return far.map((x, i) => lerp(lerp(lerp(x, near[i], k), up[i], l), far[i], m) + [0, 4 * Math.sin(t * 0.35), 4 * Math.sin(t * 0.7)][i]);
}
const tellingWipe = (t, burst) => (t > burst ? 2500 * settle((t - burst + 0.02) / 2.1) : -5000);   // the loudest word blows the clouds away
// the small lines round the word, sharp in red, their soft shadow in green
async function smallLines(world, top, low, faces = { family: '"Barlow Condensed"' }) {
  await Promise.all([document.fonts.load(`700 96px ${faces.family}`), document.fonts.load(`600 47px ${faces.family}`)]);
  const c = document.createElement('canvas'), u = world.H / 1920; c.width = world.W; c.height = world.H;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.translate(world.W / 2 - 540 * u, 0); g.scale(u, u); g.fillStyle = '#fff'; g.textAlign = 'left';
  g.font = `700 96px ${faces.family}`; const gap = 17, wide = [...top].reduce((a, l) => a + g.measureText(l).width + gap, -gap); let x = SKYSPOT[0] - wide / 2; for (const l of top) { g.fillText(l, x, 452); x += g.measureText(l).width + gap; }
  g.font = `600 47px ${faces.family}`; g.textAlign = 'center'; g.fillText(low, SKYSPOT[0], 1000);
  const flat = () => chipTarget(c.width, c.height, { format: gl.RGBA8 }), t = chipPicture(c), a = flat(), b = flat(), both = flat(); chipBlur(t, a, b, 16 * u);
  chipDraw(chipProgram('out vec4 o; uniform sampler2D uA, uB; void main() { ivec2 q = ivec2(gl_FragCoord.xy); o = vec4(texelFetch(uA, q, 0).r, texelFetch(uB, q, 0).r, 0, 1); }'), both, { uA: t, uB: b });
  chipFree(t, a, b, world.words); world.words = both;
}
function wordFor(name, box = [780, 372]) { const L = letterPoints(name, { family: 'Vazirmatn', box }), S = makeSeeds({ letters: L.points, rtl: L.rtl, wide: box[0] / 780 }); S.letterSize = 0.138 * L.apart / 9.3; S.word = L; return S; }
