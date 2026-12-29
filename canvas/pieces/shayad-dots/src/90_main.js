// SHAYAD: somebody is typing. Three dots play the kick, the snare and the hi-hat, get bored of waiting and take the phone with them. Then the answer: maybe.
(() => {
const { TOP, FLOOR } = WORLD, W = 1080, H = 1920; // the phone's own pixels, whatever size the picture is
let R, C, S, fps = 30, grain = 0.075;
scene({
  beat: 0.5, idle: 20, live: 2,
  async init(o) {
    fps = o.fps; grain = +(o.set.grain ?? grain);
    await Promise.all([['400 50px Vazirmatn', 'S'], ['700 50px Vazirmatn', 'S(EP)'], ['900 50px Vazirmatn', 'شاید']].map(([a, b]) => document.fonts.load(a, b)));
    C = CHAT.chat(W, H, TOP, FLOOR); S = WORLD.build(o.song, W, H);
    const w = CHAT.word(300); if (w.strokes !== 2) throw new Error('the word has ' + w.strokes + ' strokes, not two: another font?');
    Object.assign(S.wordInfo, { dots: w.dots, yeh: w.yeh, w: w.w, h: w.h });
    R = TRACER.tracer(o.canvas, W, H, o.W, o.H); R.word(w.d, w.w, w.h); R.dust(C.dust);
  },
  frame(t, i, n, times) {
    const u = S.flatUI(t), open = 0.46 * times / fps;
    if (C.drawPlane(u.plane)) R.plane(C.plane);
    if (C.drawUI(u.ui)) R.ui(C.ui);
    R.begin();
    for (let k = 0; k < n; k++) R.pass(S.state(t === 0 ? 0 : clamp(t + ((k + 0.5) / n - 0.5) * open, 0, 19.9999)), i * 64 + k + 1); // n looks inside the open shutter
    R.end({ uTime: i, uTop: TOP, uFloor: FLOOR, uGrain: grain, uSheen: 1 });
  },
});
})();
