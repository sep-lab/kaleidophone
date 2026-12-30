// PAKHSH: broadcast, and spread, and played. A man whose head is a dandelion speaks. Every word takes seeds with it,
// from the side of his mouth, and the loudest takes them all. They are a pigeon for the length of a breath, the
// pigeon writes the word, and then what he said comes back to him: the last picture is the first.
//
// The words are the hits of the song. Or they are yours: the piece listens (lib/listen.js), and then every word you
// say is a hit, and a shout is the loudest one. Times are the piece's own, a beat takes 0.5 s here.
const BEAT = 0.5, LOUDEST = 20 * BEAT, RETURN = 35 * BEAT, NEAR = [12 * BEAT, 16 * BEAT];
let world, seeds, story, spoken, pictures, loopDur, hour;

// a voice made of its words: how loud he is at time t
const voiceOf = words => t => {
  let v = 0; for (let k = evBisect(words, t) - 1, j = 0; k >= 0 && j < 4; k--, j++) { const age = t - words[k][0]; v = Math.max(v, words[k][1] * smooth(0, 0.05, age) * Math.exp(-Math.max(0, age - 0.05) / 0.17)); }
  return Math.min(1, v);
};
// what an ear has heard so far, as the same story: a word takes the more seeds the louder it is, and the loudest is a
// shout, or the word after which there would hardly be any left
function heardStory(ear) {
  const now = nothingSaid(), r = rng(99); let loudest = ear.shout;
  for (const [t, v] of ear.words) { if (t >= loudest) break; if (now.taken > 132) { loudest = t; break; } sayWord(seeds, now, t, 5 + 11 * v, r); }
  if (loudest < Infinity) { sayLoudest(seeds, now, loudest); now.home = loudest + 8; }
  return now;
}

scene({
  beat: BEAT, idle: 5, live: 2, hears: true,
  async init({ canvas, song, dur, W, H, fps, set }) {
    const word = String(set.word || 'پخش').slice(0, 40); hour = +(set.hour ?? 13);   // --flags '{"word": "...", "hour": 21}'
    await document.fonts.load('900 60px Vazirmatn', word);
    chipOpen(canvas); world = openWorld({ W, H, quality: H < 900 ? 0.6 : 1 }); await smallLines(world, 'PAKHSH', 'S(EP), Sep The Concept');
    seeds = wordFor(word); pictures = fps; loopDur = dur;
    const words = [...song.kick, ...song.snare].filter(h => h[0] > -1e-6 && h[0] < LOUDEST + 1e-6 && h[1] > 0.4).sort((a, b) => a[0] - b[0]);
    story = tellAll(seeds, words, LOUDEST, RETURN); spoken = voiceOf(words);
    story.pace = TAU * Math.round(8 * dur / TAU) / dur;   // what trembles, trembles a whole number of times in the loop
  },
  frame(t, i, n, open, ear) {
    const now = ear ? heardStory(ear) : story, voice = ear ? u => ear.voice(u) : spoken, dur = ear ? 20 : loopDur, burst = now.burst, over = now.home + 2.6;
    const camera = ear ? u => listeningCamera(now, u, ear.level) : u => tellingCamera({ dur, burst, home: RETURN, near: NEAR }, u, t);
    world.begin();
    for (let k = 0; k < n; k++) {
      const u = t + (sceneLook(k, n).time - 0.5) * 0.55 * open / pictures;
      world.look(camera(u), { t: u, seeds, now, voice, sway: tellingSway(u, voice, dur), drift: 34 * Math.sin(TAU * u / dur), wipe: tellingWipe(u, burst), back: settled(u, now.home - 0.2, ear ? over - 0.2 : dur), rise: ear ? 1 : smooth(-0.02, 0.5, u), hour });
    }
    world.develop(n, i, settled(t, burst + 2.65, burst + 3.35) * (1 - settled(t, now.home - 0.35, now.home + 0.1)));
    return ear ? t > over : false;
  },
});
