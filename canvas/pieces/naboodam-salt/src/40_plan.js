// What happens when. Eleven bars, in seconds of the piece's own clock: a beat is 0.48 s, so .96 is two beats and every state of the salt changes on a beat or between two.
// A state: [time, figure, strength, { spread: how slowly the hit runs outwards, crawl: seconds the grains take to creep there, tail: how rare the high flyers, kind }]
// c.. are the drum's own figures. m_ and p_ are the same notes with a man standing on the skin: he breaks the symmetry. When he goes, it heals.
const PLAN = (() => {
const states = [
  [-0.96, 'c8c', 0], [0, 'c8b', .22, { tail: .85 }], [.96, 'c10', .9, { spread: .16 }],
  [1.92, 'win_man', .8], [2.88, 'win_empty', .5, { crawl: .40 }], [3.84, 'p_light', .7],
  [4.8, 'c24', 3.2, { tail: .97 }], [5.76, 'c6', 3.0, { tail: .97 }], [6.72, 'c8d', .9],
  [7.68, 'waist', .8], [8.64, 'waist2', .4, { crawl: .46 }],
  [9.6, 'c8a', .16, { tail: .75 }], [10.56, 'c8b', .22, { spread: .16, tail: .85 }],
  [12.24, 'm_c12', .85], [13.2, 'c12', .8], [13.68, 'm_c24', .75], [14.4, 'c24', .9, { spread: .16 }],
  [15.36, 'p_c8c', .12, { tail: .7 }], [16.32, 'p_c8d', .4, { crawl: .34 }], [17.28, 'p_c12', .4, { crawl: .40 }], [17.76, 'c8d', .9], [18.24, 'p_light', .7],
  [19.2, 'c4', 1.2, { kind: 2 }],
].map(([t, f, s, o]) => ({ t, f, s, ...o }));
const on = states.filter((s) => s.s > 0), cur = (t) => states.findLast((s) => s.t <= t).f;
const plan = {
  dur: 44 * .48, samples: 40, shutter: .40, states, kicks: [], skinHits: [], shake: [],
  fieldFor: { win_man: 'c4', win_empty: 'c4', waist: 'c8a', waist2: 'c8a', m_c12: 'c12', m_c24: 'c24', p_c8c: 'c8c', p_c8d: 'c8d', p_c12: 'c12', p_light: 'c8b' },
  shots: [
    // from a few crystals to the whole drum in one breath
    { t0: 0, t1: 1.92, shutter: .16, samples: 72, hero: [[.018, -.3135, .0052, .014], [.0295, -.302, .0036, .018], [.004, -.306, .0030, .020]], keys: [{ k: 0, vh: .118, tilt: 58, az: 14, x: .012, y: -.296, roll: -3, fov: 34, ap: .0017 }, { k: .10, vh: .130, tilt: 57, az: 11, x: .011, y: -.294, roll: -3, fov: 34, ap: .0019, e: 'lin' }, { k: .56, vh: 2.5, tilt: 20, az: -2, x: 0, y: 0, roll: -5, fov: 30, ap: .028, e: 'io' }, { k: 1, vh: 3.86, tilt: 9, az: -10, roll: -13, fov: 30, ap: .045, e: 'out' }] },
    { t0: 1.92, t1: 3.84, keys: [{ k: 0, vh: 1.86, tilt: 14, y: -.05, ap: .02 }, { k: 1, vh: 1.20, tilt: 18, y: -.12, ap: .02, e: 's' }] },
    { t0: 3.84, t1: 4.8, keys: [{ k: 0, vh: 1.52, tilt: 12, y: .06, x: -.02, roll: 4 }, { k: 1, vh: 1.24, tilt: 14, y: .11, x: .0, roll: 0, e: 's' }] },
    { t0: 4.8, t1: 6.72, shutter: .32, keys: [{ k: 0, vh: 2.05, tilt: 71, az: 24, ap: .03, y: .10, z: .30, fov: 34 }, { k: 1, vh: 2.75, tilt: 57, az: -4, ap: .034, y: .04, z: .22, fov: 34, e: 's' }] },
    { t0: 6.72, t1: 7.68, keys: [{ k: 0, vh: 1.35, tilt: 26, az: 24, roll: 7, ap: .024 }, { k: 1, vh: 1.62, tilt: 14, az: 6, roll: 0, ap: .022, e: 'out' }] },
    { t0: 7.68, t1: 9.6, keys: [{ k: 0, vh: 1.62, tilt: 10, y: -.10, roll: 3 }, { k: 1, vh: 1.10, tilt: 14, y: .08, x: .0, roll: -2, e: 's' }] },
    { t0: 9.6, t1: 12.24, shutter: .2, samples: 72, hero: [[-.005, -.262, .0090, .020], [.030, -.232, .0062, .030], [-.036, -.236, .0055, .034], [.012, -.215, .0046, .030]], keys: [{ k: 0, vh: .165, tilt: 60, az: -34, x: .0, y: -.255, ap: .0026, fov: 34 }, { k: .60, vh: .25, tilt: 53, az: -12, x: .004, y: -.243, ap: .0038, fov: 34, e: 'lin' }, { k: 1, vh: 1.45, tilt: 14, az: 0, x: 0, y: -.12, ap: .022, fov: 28, e: 'io' }] },
    { t0: 12.24, t1: 15.36, keys: [{ k: 0, vh: 1.42, tilt: 14, y: -.16 }, { k: .43, vh: 1.62, tilt: 24, az: 14, y: -.14, e: 's' }, { k: 1, vh: 1.9, tilt: 10, az: -8, y: 0, e: 's' }] },
    { t0: 15.36, t1: 19.2, shutter: .2, samples: 64, hero: [[.176, .052, .0050, .018], [.187, .066, .0040, .024]], keys: [{ k: 0, vh: .15, tilt: 52, az: -52, x: .172, y: .055, fov: 34, ap: .0018 }, { k: .24, vh: .21, tilt: 46, az: -36, x: .165, y: .05, fov: 34, ap: .0026, e: 'lin' }, { k: .50, vh: 1.66, tilt: 12, az: 0, x: 0, y: .0, ap: .022, e: 'io' }, { k: 1, vh: 1.32, tilt: 12, y: .08, x: .02, ap: .022, e: 's' }] },
    { t0: 19.2, t1: 21.12, keys: [{ k: 0, vh: 1.40, tilt: 10, y: .08, ap: .03 }, { k: .40, vh: 1.84, tilt: 5, y: .185, ap: .018, e: 'out' }, { k: 1, vh: 1.80, tilt: 5, y: .185, ap: .018, e: 's' }] },
  ],
  // lamp x y z strength size; two keys closer than 15 ms are a cut
  lamp: [[0, [-1.75, 1.05, .78, 7.2, .10]], [.362, [-1.75, 1.05, .78, 7.2, .10]], [1.137, [-1.8, 1.2, 1.25, 8.2, .12]], [1.913, [-1.8, 1.2, 1.25, 8.2, .12]], [1.92, [-1.75, 1.05, .78, 7.2, .10]], [3.835, [-1.75, 1.05, .78, 7.2, .10]], [3.84, [-1.7, 1.1, .75, 5.4, .10]], [4.796, [-1.7, 1.1, .75, 5.4, .10]], [4.8, [-1.5, 2.0, .85, 12.0, .12]], [6.712, [-1.6, 1.9, .95, 12.0, .12]], [6.72, [-1.75, 1.05, .78, 7.2, .10]], [10.55, [-1.75, 1.05, .70, 6.8, .10]], [10.56, [-1.7, 1.1, .62, 4.4, .10]], [11.638, [-1.7, 1.1, .62, 3.4, .10]], [12.235, [-1.75, 1.05, .74, 4.4, .10]], [12.245, [-1.75, 1.05, .78, 7.0, .10]], [15.352, [-1.75, 1.05, .78, 6.8, .10]], [15.36, [-1.6, 1.3, .72, 5.2, .10]], [19.197, [-1.7, 1.1, .75, 5.2, .10]], [19.292, [-1.75, 1.10, 1.20, 7.4, .10]]],
  pool: [[0, [0, 0, 1.15, .30]]],
  red: [[0, [0, 0, .75, 0]], [3.835, [-.05, -.05, .85, 0]], [3.84, [-.05, -.05, .85, .17]], [4.796, [-.05, -.05, .85, .17]], [4.8, [0, 0, .85, 0]], [10.55, [0, -.2, .9, 0]], [10.56, [0, -.2, .9, .105]], [11.743, [0, -.1, .9, .085]], [12.235, [0, -.1, .8, .03]], [12.245, [0, -.1, .8, 0]], [15.352, [-.05, -.05, .85, 0]], [15.36, [-.05, -.05, .85, .15]], [17.255, [-.05, -.05, .85, .16]], [19.197, [-.05, -.05, .85, .19]], [19.313, [0, 0, .8, 0]]],
  redHits: [[3.84, .14], [4.32, .09], [4.56, .12], [10.56, .10], [10.8, .08], [11.04, .06], [11.52, .08], [12.72, .08], [13.92, .06], [14.4, .09], [15.84, .08], [16.32, .10], [16.8, .09], [17.76, .15], [18.24, .15], [18.72, .12], [18.96, .06]],
  exposure: [[0, [1.12, .8]]], ink: [[19.218, [0, 0]], [19.239, [1, 1]]], inkAt: [-.036, .678, .505], inkTilt: -.035, fall: [20.88, .4, -.03, 1],
  stamp(g, w) { // the maker's stamp, w = .5 of a radius
    g.lineJoin = 'round'; const T = (s, f, size, y, ls, sw) => { g.font = f.includes('Vaz') ? `900 ${w * size}px Vazirmatn` : `400 ${w * size}px ${f}`; g.letterSpacing = `${w * ls}px`; g.fillText(s, w / 2, w * y); if (sw) { g.lineWidth = w * sw; g.strokeText(s, w / 2, w * y); } };
    T('(NA)BOODAM', '"Playfair Display"', .145, .335, .012, .005); g.direction = 'rtl'; T('(ن)بودم', 'Vazirmatn', .235, .565, 0, 0); g.direction = 'ltr'; T('S(EP), Sep The Concept', '"Playfair Display"', .066, .70, .006, .003);
  },
};
// the song's other drums only shake the salt: the kicks and snares that change no state, and the hats between them. In the two bars of the third state everything stays in the air
plan.listen = (song) => {
  const near = (t) => on.some((s) => Math.abs(s.t - t) < .06), high = (t) => t > 10 * .48 && t < 14 * .48;
  plan.kicks = [...song.kick.map(([t, v]) => [t, v * (high(t) ? 1.9 : .75)]), ...song.hat.filter(([t]) => !song.kick.some((k) => Math.abs(k[0] - t) < .06)).map(([t, v]) => [t, v * (high(t) ? 1.4 : .5)])].filter(([t]) => t >= 0 && !near(t)).sort((a, b) => a[0] - b[0]);
  plan.skinHits = [...on.map((s) => [s.t, s.crawl ? s.s * .5 : Math.min(s.s, 1.2), s.f]), ...plan.kicks.map(([t, v]) => [t, Math.min(v, 1) * .38, cur(t)])].sort((a, b) => a[0] - b[0]);
  plan.shake = [...on.map((s) => [s.t, Math.min(1, s.s + .2)]), ...plan.kicks.map(([t, v]) => [t, Math.min(v, 1) * .3])];
};
return plan;
})();
