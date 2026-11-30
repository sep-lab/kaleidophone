// ---- the two rooms ---------------------------------------------------------------------------
// Upstairs (second floor): his room. A desk under the open window; a microphone on an arm from the
// left with a pop filter; the ashtray with fourteen butts and one cigarette burning; a glass of tea
// on a saucer, a sugar cube; papers covered in writing; an interface; a lamp. On the wall a setar.
// Downstairs (first floor): he sits facing the open balcony door, an electric piano in front of him
// (its back to the window, a little synth on top), a plant, a floor lamp. He plays with his eyes closed.
// The rooms are boxes seen through their openings (clipped to them); the people and things in them
// are drawings placed at their depth (billboard), so the camera can come right up to the desk.
const ROOM = {
  sep: { o: WSEP, x0: 3.7, x1: 8.3, floor: BLD.f2, ceil: BLD.f2 + 3.2, back: -3.7,
    wall: [178, 112, 86], side: [150, 92, 72], floorC: [92, 60, 44], ceilC: [196, 150, 112] },
  piano: { o: WPIANO, x0: 3.4, x1: 8.6, floor: BLD.f1, ceil: BLD.f1 + 3.2, back: -3.6,
    wall: [52, 88, 92], side: [42, 72, 78], floorC: [104, 74, 52], ceilC: [118, 132, 124] },
};
// where things are (m)
const DESK = { x0: 4.55, x1: 7.45, y: BLD.f2 + 0.74, z0: -0.38, z1: -1.02 };
const SEP = { x: 6.0, seatY: BLD.f2 + 0.47, z: -1.22 };
const ASH = { x: 5.5, z: -0.72 };                 // within easy reach of his left hand
const TEA = { x: 6.62, z: -0.58 };
const PAPERS = { x: 6.42, z: -0.82 };
const MIC = { x: 5.66, y: BLD.f2 + 1.36, z: -0.74 };
const KEYS = { x0: 5.36, x1: 6.64, y: BLD.f1 + 0.84, zF: -0.94, zB: -0.79, back: -0.42 };   // keys' front edge (his side), their far end, the instrument's back (the window's side)
const PIA = { x: 6.0, seatY: BLD.f1 + 0.5, z: -1.32 };
const SKIN_SEP = [214, 160, 122], SKIN_PIA = [236, 190, 152];
const HAIR_SEP = [40, 30, 26], HAIR_PIA = [206, 164, 96];

function roomClip(o) { const q = quadP(o.x0, o.y0, o.x1, o.y1, 0); ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(q[i][0], q[i][1]); ctx.closePath(); ctx.clip(); }
function roomBox(R, warm) {
  const { x0, x1, floor, ceil, back } = R, ink = PAL.ink;
  const L = (c, k = 1) => mixC(c, PAL.litDeep, 0.18 * warm);
  fillQ(quadP(x0, floor, x1, ceil, back), L(R.wall));
  fillQ([P(x0, floor, 0), P(x0, ceil, 0), P(x0, ceil, back), P(x0, floor, back)], L(R.side));
  fillQ([P(x1, floor, 0), P(x1, ceil, 0), P(x1, ceil, back), P(x1, floor, back)], L(R.side));
  fillQ([P(x0, floor, 0), P(x1, floor, 0), P(x1, floor, back), P(x0, floor, back)], L(R.floorC));
  fillQ([P(x0, ceil, 0), P(x1, ceil, 0), P(x1, ceil, back), P(x0, ceil, back)], L(R.ceilC));
  for (const x of [x0, x1]) wline([[x, floor, back], [x, ceil, back]], ink, LWz(back, 0.012), 0.6);
  wline([[x0, floor, back], [x1, floor, back]], ink, LWz(back, 0.012), 0.6);
}

// ======================= his room ==========================================================
function drawSepRoom(t, tq, S) {
  if (!onScreen(WSEP.x0, WSEP.y0, WSEP.x1, WSEP.y1, 0, 30)) return;
  const R = ROOM.sep, ink = PAL.ink;
  ctx.save(); roomClip(WSEP);
  roomBox(R, 1);
  // the lamp's light on the back wall
  const lp = P(4.75, BLD.f2 + 1.6, R.back + 0.02); glow(lp[0], lp[1], 1.7 * SC(R.back), 'rgba(255,214,150,0.55)');
  // on the wall: a setar, a shelf with records and a film camera, two prints
  setarOnWall(5.15, BLD.f2 + 1.25, R.back + 0.05);
  wrect(6.55, BLD.f2 + 1.75, 7.9, BLD.f2 + 1.79, R.back + 0.12, [118, 80, 54], ink, LWz(R.back, 0.012));
  for (let k = 0; k < 9; k++) { const x = 6.62 + k * 0.075; wrect(x, BLD.f2 + 1.79, x + 0.055, BLD.f2 + 2.1 - 0.05 * hsh(k, 3), R.back + 0.15, hsl2rgb(hsh(k, 7), 0.35, 0.35 + 0.15 * hsh(k, 9)), ink, LWz(R.back, 0.006)); }
  wrect(7.4, BLD.f2 + 1.79, 7.66, BLD.f2 + 1.95, R.back + 0.16, [50, 48, 48], ink, LWz(R.back, 0.008));
  circ(...P(7.53, BLD.f2 + 1.87, R.back + 0.17), 0.05 * SC(R.back), '#8c8c8c', rgbS(ink), LWz(R.back, 0.006), 10, 1);
  wrect(6.7, BLD.f2 + 2.3, 7.25, BLD.f2 + 2.72, R.back + 0.05, [226, 214, 190], ink, LWz(R.back, 0.01));
  wrect(6.76, BLD.f2 + 2.36, 7.19, BLD.f2 + 2.62, R.back + 0.06, [196, 120, 70], null);
  wrect(7.35, BLD.f2 + 2.25, 7.75, BLD.f2 + 2.55, R.back + 0.05, [222, 210, 184], ink, LWz(R.back, 0.01));
  wrect(7.4, BLD.f2 + 2.3, 7.7, BLD.f2 + 2.5, R.back + 0.06, [70, 96, 120], null);
  // the lamp
  deskLamp(4.78, DESK.y, -0.98);
  // the chair's back, him, the desk, his arms on it, the things on it, the mic in front of him
  sepChairAndBody(t, tq, S);
  deskTop(t, tq, S);
  sepArms(t, tq, S, 'desk');
  deskThings(t, tq, S);
  theLeafRoom(t, tq);
  sepArms(t, tq, S, 'front');
  micArm(t, tq, S);
  smokeAndSteam(t, tq, S);
  ctx.restore();
}

function setarOnWall(x, y, z) {
  billboard(x, y, z, () => {
    const lw = px(LWz(z, 0.01, 0.6, 2.5)), wood = '#7b4a2a', ink = rgbS(PAL.ink);
    ctx.save(); ctx.rotate(-0.12);
    poly(ellPts(0, -0.32, 0.11, 0.13, 18), wood, ink, lw, 1);                     // the bowl
    poly(rectPts(-0.018, -0.2, 0.036, 0.78), '#5e3a22', ink, lw, 1);               // the long neck
    for (let k = 0; k < 9; k++) stroke([[-0.02, -0.12 + k * 0.07], [0.02, -0.12 + k * 0.07]], '#d8c39a', lw * 0.5, 1);
    poly(rectPts(-0.03, 0.56, 0.06, 0.1), '#4a2c18', ink, lw, 1);
    for (let k = 0; k < 4; k++) circ(-0.04 + (k % 2) * 0.08, 0.6 + 0.03 * k, 0.012, '#d8c39a', null, 0, 6, 1);
    stroke([[0, -0.42], [0, 0.6]], '#efe4cc', lw * 0.35, 1);
    circ(0, -0.33, 0.035, '#3a2416', null, 0, 10, 1);
    ctx.restore();
  });
}
function deskLamp(x, y, z) {
  billboard(x, y, z, () => {
    const lw = px(LWz(z, 0.012, 0.7, 3)), ink = rgbS(PAL.ink);
    poly(ellPts(0, 0.01, 0.08, 0.02, 12), '#3a3532', ink, lw, 1);
    stroke([[0, 0.02], [0.06, 0.32], [0.2, 0.42]], '#3a3532', lw * 1.6, 1);
    poly([[0.12, 0.47], [0.3, 0.5], [0.33, 0.36], [0.16, 0.33]], '#2f2b2a', ink, lw, 1);
    circ(0.25, 0.36, 0.035, '#fff2c8', null, 0, 10, 1);
  });
  const p = P(x + 0.24, y + 0.33, z + 0.05);
  glow(p[0], p[1], 0.9 * SC(z), 'rgba(255,226,170,0.5)');
}

// ---- his state at t: where he looks, his eyes, his mouth, what his hands are doing ----------
function sepState(t, tq) {
  const A = evAL();
  const look = spanSmooth(A.look, tq, 0.22, 0.28);
  const S = { look, lean: 0, back: 0, phones: 1, act: null, u: 0 };
  // headphones: round his neck before 5.4 s and after 161.8 s
  S.phones = ease((tq - STORY.phones[0]) / (STORY.phones[1] - STORY.phones[0])) * (1 - ease((tq - STORY.phonesOff[0]) / (STORY.phonesOff[1] - STORY.phonesOff[0])));
  S.lean = 0.5 * step(tq, STORY.lean[0], STORY.lean[1]) * (1 - step(tq, STORY.phonesOff[0], STORY.leanBack[0] + 0.4)) + 0.22 * voxAt(tq) * (tq < 160 ? 1 : 0);
  S.back = step(tq, STORY.leanBack[0], STORY.leanBack[1]) * (1 - step(tq, STORY.open[0] - 0.2, STORY.open[1] + 0.8));
  // reaching for the ashtray or the glass, he leans in
  const bump = (a, b, c, d) => step(tq, a, b) * (1 - step(tq, c, d));
  S.lean += 1.0 * bump(1.4, 2.0, 2.4, 2.9);
  for (const k of ['sip1', 'sip2']) { const [a, b] = STORY[k], L = b - a; S.lean += 0.8 * bump(a, a + 0.2 * L, a + 0.8 * L, b); }
  for (const k of ['light', 'phones', 'sip1', 'papers', 'sip2', 'phonesOff']) {
    const [a, b] = STORY[k]; if (tq >= a && tq < b) { S.act = k; S.u = (tq - a) / (b - a); }
  }
  // eyes: shut through the instrumental (one eye peeks), blinks otherwise
  const pk = spanSmooth(A.peek, tq, 0.15, 0.2);
  const shut = tq >= EYES_SHUT[0] && tq < EYES_SHUT[1] ? 1 - pk * 0 : 0;
  S.eyesShut = shut; S.peek = shut ? pk : 0;
  const bi = Math.floor(tq / 3.7), bt = tq - bi * 3.7 - 2.6 * hsh(bi, 77);
  const nearLook = A.look.some(([a0, , b0]) => Math.abs(tq - a0) < 0.6 || Math.abs(tq - b0) < 0.4);
  S.blink = !shut && !nearLook && bt > 0 && bt < 0.13;
  // talking: his own envelope, while he faces the mic
  S.mouth = voxAt(tq) * (1 - 0.15 * look);
  // where he looks: the mic (left, down a little), out of the window (at us), the leaf at the end
  S.yaw = lerp(-0.78, 0.0, look) + 0.05 * Math.sin(tq * 0.7);
  S.gaze = [lerp(-0.85, 0, look), lerp(-0.25, 0.05, look)];
  S.nod = 0.012 * voxAt(tq) * Math.sin(tq * 9.0);
  const land = step(tq, STORY.leafLand[0] - 0.4, STORY.leafLand[1]);
  if (land > 0) { S.yaw = lerp(S.yaw, -0.32, land); S.gaze = [lerp(S.gaze[0], -0.6, land), lerp(S.gaze[1], -0.9, land)]; S.tilt = 0.12 * land; }
  if (S.back > 0) { S.yaw = lerp(S.yaw, 0.05 * Math.sin(tq * 0.9), S.back); S.tilt = (S.tilt || 0) + S.back * (0.1 + 0.06 * Math.sin(tq * 0.8)); }
  return S;
}

function sepAnchor(S) {
  // head centre and shoulders, in metres; leaning forward brings him towards the mic
  const z = SEP.z + 0.16 * S.lean - 0.22 * S.back, y = SEP.seatY + 0.86 - 0.05 * S.lean - 0.06 * S.back;
  return { x: SEP.x + 0.02 * S.back, y, z, sh: y - 0.27 };
}

function sepChairAndBody(t, tq, S) {
  const a = sepAnchor(S), ink = rgbS(PAL.ink), zc = -1.5 - 0.22 * S.back;
  billboard(SEP.x, SEP.seatY, zc, () => {                              // the chair's back
    const lw = px(LWz(zc, 0.012, 0.7, 3));
    poly(rrPts(-0.24, 0.08, 0.48, 0.52, 0.05), '#5a3b2a', ink, lw, 1);
    stroke([[-0.2, 0.12], [-0.2, 0.55]], '#6e4a34', lw * 0.6, 1); stroke([[0.2, 0.12], [0.2, 0.55]], '#6e4a34', lw * 0.6, 1);
  });
  billboard(a.x, a.sh, a.z, () => {                                     // torso: a dark green jumper
    const lw = px(LWz(a.z, 0.014, 0.8, 3.4));
    const sw = 0.25, jumper = mixC([70, 86, 60], PAL.litDeep, 0.15);
    poly([[-sw, -0.02], [-sw * 0.96, -0.5], [sw * 0.96, -0.5], [sw, -0.02], [sw * 0.55, 0.06], [-sw * 0.55, 0.06]], rgbS(jumper), ink, lw, 1);
    poly([[-0.058, 0.2], [0.058, 0.2], [0.066, 0.0], [-0.066, 0.0]], rgbS(mixC(SKIN_SEP, [0, 0, 0], 0.12)), null, 0, 1);   // neck, up under the beard
    poly(ellPts(0, 0.045, 0.075, 0.03, 12), null, ink, lw * 0.7, 1);                                                   // collar
    if (S.phones <= 0.02) headphonesNeck(lw);
  });
  billboard(a.x, a.y, a.z + 0.02, () => headSep(S, a));
}

function headphonesNeck(lw) {
  const ink = rgbS(PAL.ink);
  stroke([[-0.12, 0.03], [-0.1, 0.1], [0.1, 0.1], [0.12, 0.03]], '#222', lw * 1.2, 1);
  poly(ellPts(-0.12, 0.0, 0.045, 0.055, 12), '#262424', ink, lw, 1);
  poly(ellPts(0.12, 0.0, 0.045, 0.055, 12), '#262424', ink, lw, 1);
}

// His head, front view, turned by yaw (-1 his right / screen left .. 1). Dark curls, a beard.
function headSep(S, a) {
  const r = 0.098, yaw = S.yaw, sy = Math.sin(yaw), lw = px(LWz(a.z, 0.012, 0.8, 3.2)) / 1.2, ink = rgbS(PAL.ink);
  ctx.save(); ctx.translate(0, (S.nod || 0) + 0.025); if (S.tilt) ctx.rotate(-S.tilt * 0.6); ctx.scale(1.2, 1.2);
  const hairC = rgbS(HAIR_SEP), skin = rgbS(mixC(SKIN_SEP, PAL.lit, 0.12)), shade = rgbS(mulC(SKIN_SEP, 0.78));
  // curls behind the head
  for (let k = 0; k < 22; k++) {
    const ang = Math.PI * (0.02 + 0.96 * k / 21), rr = r * (1.06 + 0.07 * hsh(k, 3));
    circ(Math.cos(ang) * rr * 1.04 - sy * 0.012, Math.sin(ang) * rr * 0.98 + 0.012, 0.03 + 0.012 * hsh(k, 5), hairC, null, 0, 9, 1);
  }
  // the headphones' band while the cups travel between his neck and his ears: behind his head, so it
  // never crosses his face; its top rises from the back of his neck to over his head
  if (S.phones > 0.02 && S.phones < 0.98) {
    const y = lerp((-0.27 - 0.025) / 1.2, -0.012, S.phones), w = lerp(0.12 / 1.2, r * 1.04, S.phones), top = lerp(-0.1625, r * 1.73, S.phones);
    stroke([[-w, y], [-w * 0.95, lerp(y, top, 0.62)], [-w * 0.32, top], [w * 0.32, top], [w * 0.95, lerp(y, top, 0.62)], [w, y]], '#242222', lw * 2.2, 1);
  }
  // ears
  if (S.phones < 0.98) for (const s of [-1, 1]) poly(ellPts(s * r * (0.98 - 0.15 * s * sy), -0.01, 0.022, 0.035, 10), skin, ink, lw * 0.7, 1);
  // face
  const fw = r * (1 - 0.06 * Math.abs(sy));
  poly(ellPts(sy * 0.012, -0.005, fw, r * 1.16, 26), skin, ink, lw, 1);
  // beard: sideburns down round the jaw, the chin; a gap where the mouth is
  const cx = sy * r * 0.5, m = S.mouth || 0;
  const beard = [];
  for (let i = 0; i <= 16; i++) { const ang = Math.PI * (1.02 + 0.96 * i / 16); beard.push([sy * 0.012 + Math.cos(ang) * fw * 1.02, -0.005 + Math.sin(ang) * r * 1.2]); }
  beard.push([sy * 0.012 + fw * 0.98, 0.0], [cx + fw * 0.55, -0.04], [cx + 0.03, -0.035], [cx - 0.03, -0.035], [cx - fw * 0.55, -0.04], [sy * 0.012 - fw * 0.98, 0.0]);
  poly(beard, hairC, null, 0, 1);
  // mouth: opens with his voice
  const mh = 0.006 + 0.03 * clamp(m * 1.3);
  poly(ellPts(cx, -0.066, 0.03 - 0.008 * Math.abs(sy), mh, 12), '#5a2a26', null, 0, 1);
  poly([[cx - 0.045, -0.046], [cx, -0.04], [cx + 0.045, -0.046], [cx + 0.04, -0.056], [cx, -0.05], [cx - 0.04, -0.056]], hairC, null, 0, 1);   // moustache
  // nose
  stroke([[cx + 0.004, 0.03], [cx + 0.012 + 0.012 * sy, -0.012], [cx - 0.008, -0.02]], rgbS(mulC(SKIN_SEP, 0.6)), lw * 0.8, 1);
  // eyes and brows
  for (const s of [-1, 1]) {
    const ex = cx + s * 0.04 * (1 - 0.25 * s * sy), ey = 0.022;
    stroke([[ex - 0.022, ey + 0.03], [ex, ey + 0.036], [ex + 0.022, ey + 0.028]], hairC, lw * 1.6, 1);
    const shut = S.blink || (S.eyesShut && !(S.peek > 0.5 && s === 1));
    if (shut) stroke([[ex - 0.016, ey - 0.002], [ex, ey - 0.008], [ex + 0.016, ey - 0.002]], ink, lw * 0.9, 1);
    else {
      poly(ellPts(ex, ey, 0.017, 0.011, 12), '#f4ecdc', null, 0, 1);
      circ(ex + S.gaze[0] * 0.008, ey + S.gaze[1] * 0.006, 0.0075, '#1c1410', null, 0, 8, 1);
    }
  }
  // the hair on top: curls over the forehead
  for (let k = 0; k < 15; k++) {
    const u = k / 14, ang = Math.PI * (0.08 + 0.84 * u), rr = r * (0.92 + 0.1 * hsh(k, 11));
    circ(Math.cos(ang) * rr - sy * 0.01, Math.sin(ang) * rr * 0.9 + 0.035, 0.028 + 0.01 * hsh(k, 13), hairC, null, 0, 9, 1);
  }
  for (let k = 0; k < 8; k++) { const ang = Math.PI * (0.2 + 0.6 * k / 7); circ(Math.cos(ang) * r * 0.7 - sy * 0.01, 0.07 + Math.sin(ang) * 0.03, 0.026, hairC, null, 0, 9, 1); }
  for (let k = 0; k < 10; k++) { const ang = Math.PI * (0.12 + 0.76 * k / 9); const x = Math.cos(ang) * r * 1.0, y = Math.sin(ang) * r * 0.95 + 0.03; stroke([[x - 0.012, y], [x, y + 0.012], [x + 0.012, y]], 'rgba(255,230,200,0.18)', lw * 0.7, 1); }
  // headphones on his ears
  if (S.phones > 0.02 && S.phones < 0.98) {                                 // in his hands, between his neck and his ears
    const y = lerp((-0.27 - 0.025) / 1.2, -0.012, S.phones), w = lerp(0.12 / 1.2, r * 1.04, S.phones);
    for (const s of [-1, 1]) { poly(ellPts(s * w, y - 0.01, 0.035, 0.052, 14), '#2a2828', ink, lw, 1); }
  }
  if (S.phones >= 0.98) {
    stroke([[-r * 1.02, 0.0], [-r * 0.9, 0.12], [-0.03, 0.17], [0.03, 0.17], [r * 0.9, 0.12], [r * 1.02, 0.0]], '#242222', lw * 2.2, 1);
    for (const s of [-1, 1]) { const ox = s * (r * 1.02) - sy * 0.012 * s; poly(ellPts(ox, -0.012, 0.035, 0.052, 14), '#2a2828', ink, lw, 1); poly(ellPts(ox + s * 0.01, -0.012, 0.016, 0.03, 10), '#4a4646', null, 0, 1); }
  }
  ctx.restore();
}

// the desk top, seen from above the sill
function deskTop(t, tq, S) {
  const ink = PAL.ink, d = DESK;
  fillQ([P(d.x0, d.y, d.z0), P(d.x1, d.y, d.z0), P(d.x1, d.y, d.z1), P(d.x0, d.y, d.z1)], mixC([150, 104, 66], PAL.lit, 0.1));
  wline([[d.x0, d.y, d.z0], [d.x1, d.y, d.z0]], ink, LWz(d.z0, 0.012), 0.9);
  for (let k = 1; k < 5; k++) { const z = lerp(d.z0, d.z1, k / 5); wline([[d.x0, d.y, z], [d.x1, d.y, z]], [126, 86, 56], LWz(z, 0.004, 0.5, 1.2), 0.5); }
  wrect(d.x0, d.y - 0.04, d.x1, d.y, d.z0, [120, 82, 54], ink, LWz(d.z0, 0.012));
}

// his hands: a pair of world points each frame, from what he is doing. Every act leaves from the
// resting pose and comes back to it (nothing jumps), and things change hands at one moment only.
const CIG_DOWN = STORY.light[0] + 2.3;          // the cigarette goes from his fingers into the notch
const LIGHTER_DOWN = STORY.light[0] + 2.2;      // the lighter is put down on the desk
const LIGHTER_SPOT = [6.02, BLD.f2 + 0.74, -0.66];
const lerp3 = (p, q, u) => [lerp(p[0], q[0], u), lerp(p[1], q[1], u), lerp(p[2], q[2], u)];
function sipPhase(u) {                           // a sip: reach, lift, drink, put down, let go
  return u < 0.2 ? { k: 'reach', u: u / 0.2 } : u < 0.45 ? { k: 'lift', u: (u - 0.2) / 0.25 } : u < 0.6 ? { k: 'drink', u: (u - 0.45) / 0.15 }
    : u < 0.8 ? { k: 'down', u: (u - 0.6) / 0.2 } : { k: 'back', u: (u - 0.8) / 0.2 };
}
function sepHands(t, tq, S) {
  const a = sepAnchor(S), y = DESK.y + 0.03;
  const restL = [5.86, y, -0.7];
  let restR = [6.14, y, -0.72];
  const g = 0.03 * voxAt(tq) * Math.sin(tq * 3.1);
  restR = [restR[0] + g, restR[1] + Math.abs(g) * 2, restR[2]];
  let L = restL, R = restR;
  const u = S.u;
  switch (S.act) {
    case 'light': {
      // the cigarette in his left hand, the lighter in his right, lit over the desk in front of him;
      // then the cigarette into the ashtray's notch, the lighter down on the desk, and back to rest
      const tl = tq - STORY.light[0];
      const near = [5.8, DESK.y + 0.17, -0.8], flame = [5.9, DESK.y + 0.14, -0.78];
      const notch = [ASH.x + 0.11, DESK.y + 0.035, ASH.z], down = [LIGHTER_SPOT[0], DESK.y + 0.035, LIGHTER_SPOT[2]];
      L = tl < 1.6 ? near : tl < 2.3 ? lerp3(near, notch, easeInOut((tl - 1.6) / 0.7)) : lerp3(notch, restL, easeInOut((tl - 2.3) / 0.6));
      R = tl < 1.6 ? flame : tl < 2.2 ? lerp3(flame, down, easeInOut((tl - 1.6) / 0.6)) : lerp3(down, restR, easeInOut((tl - 2.2) / 0.6));
      break;
    }
    case 'phones': case 'phonesOff': {
      const k = Math.min(1, 2.2 * Math.sin(Math.PI * clamp(u))), hy = lerp(a.sh + 0.0, a.y - 0.012, S.phones);
      L = [lerp(L[0], a.x - 0.145, k), lerp(L[1], hy, k), lerp(L[2], a.z + 0.02, k)];
      R = [lerp(R[0], a.x + 0.145, k), lerp(R[1], hy, k), lerp(R[2], a.z + 0.02, k)];
      break;
    }
    case 'sip1': case 'sip2': {
      const grip = [TEA.x - 0.035, DESK.y + 0.06, TEA.z], mouth = [a.x + 0.06, a.y - 0.1, a.z + 0.12], ph = sipPhase(clamp(u));
      R = ph.k === 'reach' ? lerp3(restR, grip, easeInOut(ph.u)) : ph.k === 'lift' ? lerp3(grip, mouth, easeInOut(ph.u)) : ph.k === 'drink' ? mouth
        : ph.k === 'down' ? lerp3(mouth, grip, easeInOut(ph.u)) : lerp3(grip, restR, easeInOut(ph.u));
      break;
    }
    case 'papers': { const k = Math.sin(Math.PI * clamp(u)); R = lerp3(R, [PAPERS.x, DESK.y + 0.03, PAPERS.z + 0.04], k); break; }
  }
  // sitting back: his hands rest on the desk's far edge
  if (S.back > 0) { L = lerp3(L, [5.82, DESK.y + 0.03, DESK.z1 + 0.07], S.back); R = lerp3(R, [6.18, DESK.y + 0.03, DESK.z1 + 0.07], S.back); }
  return { L, R, a };
}

// An arm in the world: shoulder s, the hand's target h (m), upper arm L1, forearm-to-palm L2; the elbow
// bends towards pole (a direction). Solved in 3D, then drawn in perspective, so an arm reaching
// towards the lens is foreshortened, not stretched. A target out of reach stops the hand at full reach.
function ik3(s, h, L1, L2, pole) {
  let dx = h[0] - s[0], dy = h[1] - s[1], dz = h[2] - s[2], d = Math.hypot(dx, dy, dz) || 1e-6;
  const maxR = (L1 + L2) * 0.998;
  if (d > maxR) { const k = maxR / d; dx *= k; dy *= k; dz *= k; d = maxR; }
  const e = [dx / d, dy / d, dz / d], a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), r = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  let p = pole.slice(); const pe = p[0] * e[0] + p[1] * e[1] + p[2] * e[2];
  p = [p[0] - pe * e[0], p[1] - pe * e[1], p[2] - pe * e[2]]; const pl = Math.hypot(p[0], p[1], p[2]) || 1;
  return { e: [s[0] + e[0] * a + p[0] / pl * r, s[1] + e[1] * a + p[1] / pl * r, s[2] + e[2] * a + p[2] / pl * r], h: [s[0] + dx, s[1] + dy, s[2] + dz] };
}
// an arm drawn from its 3D joints: both outlines first, then both sleeves, each segment as thick as
// its own depth makes it
function arm3(s, e, h, cloth, wm) {
  const ps = P(...s), pe = P(...e), ph = P(...h), ink = rgbS(PAL.ink);
  const w1 = clamp(wm * SC((s[2] + e[2]) / 2), 3, 80), w2 = clamp(wm * SC((e[2] + h[2]) / 2), 3, 80), o = LWz(s[2], 0.012, 0.8, 3) * 2;
  ctx.lineCap = 'round';
  stroke([ps, pe], ink, w1 + o, 1); stroke([pe, ph], ink, w2 + o, 1);
  stroke([ps, pe], cloth, w1, 1); stroke([pe, ph], cloth, w2, 1);
  return ph;
}
// arms in two passes: those resting behind the desk's front things, and the reaching ones in front
function sepArms(t, tq, S, pass) {
  const H = sepHands(t, tq, S), a = H.a;
  const reach = S.act === 'sip1' || S.act === 'sip2' || S.act === 'phones' || S.act === 'phonesOff' || S.act === 'light' || S.act === 'papers';
  if ((pass === 'front') !== reach) return;
  const jumper = rgbS(mixC([70, 86, 60], PAL.litDeep, 0.15)), ink = rgbS(PAL.ink), skin = rgbS(mixC(SKIN_SEP, PAL.lit, 0.12));
  const tl = tq - STORY.light[0];
  for (const [side, hand] of [[-1, H.L], [1, H.R]]) {
    const sh3 = [a.x + side * 0.22, a.sh - 0.04, a.z + 0.02];
    const phonesAct = S.act === 'phones' || S.act === 'phonesOff';
    const pole = phonesAct ? [side * 1.0, 0.25, -0.3] : [side * 0.55, -1.0, -0.35];      // elbows out and down (up and out, to his ears)
    const j = ik3(sh3, hand, 0.3, 0.37, pole);
    const hp = arm3(sh3, j.e, j.h, jumper, 0.085), k = { e: hp };
    const hr = 0.045 * SC(j.h[2]);
    poly(ellPts(k.e[0], k.e[1], hr, hr * 0.8, 12), skin, ink, LWz(a.z, 0.01, 0.7, 2.6), 1);
    if (S.act === 'light' && side === 1 && tq < LIGHTER_DOWN) lighterAndFlame(k.e, hr, tq, tl > 0.31 && tl < 1.6);
    // the cigarette: ember towards the flame while it's lit, turned round on the way to the notch
    if (S.act === 'light' && side === -1 && tq < CIG_DOWN) cigInHand(k.e, hr, tq, Math.PI * easeInOut((tl - 1.6) / 0.7));
    if ((S.act === 'sip1' || S.act === 'sip2') && side === 1 && glassHeld(S)) teaGlass(k.e[0], k.e[1] - hr * 0.2, SC(j.h[2]), true);
  }
}
const glassHeld = S => (S.act === 'sip1' || S.act === 'sip2') && S.u >= 0.2 && S.u < 0.8;
function cigInHand(p, hr, tq, turn) {
  // between finger and thumb; the tip lights at LIGHT_AT + 0.5. turn: 0 ember right (to the flame), pi left
  const L = hr * 2.1, dx = Math.cos(turn), dy = -0.35 * Math.sin(turn);
  const a = [p[0] + dx * hr * 0.5, p[1] - hr * 0.2], b = [a[0] + dx * L * 0.26, a[1] + dy * L * 0.26 - L * 0.02], c = [a[0] + dx * L, a[1] + dy * L - L * 0.08];
  const lw = Math.max(1, hr * 0.22);
  stroke([a, b], '#d9a464', lw, 1); stroke([b, c], '#f2eee6', lw, 1);
  if (tq >= LIGHT_AT + 0.5) { glow(c[0], c[1], lw * 3, 'rgba(255,110,40,0.6)'); circ(c[0], c[1], lw * 0.55, '#ff8a3a', null, 0, 8, 1); }
}
function lighterAndFlame(p, hr, tq, flameOn) {
  poly(rrPts(p[0] - hr * 0.5, p[1] - hr * 0.4, hr * 0.8, hr * 1.6, hr * 0.2), '#f2c230', rgbS(PAL.ink), Math.max(0.8, hr * 0.08), 1);
  if (flameOn) {
    const f = 1 + 0.15 * Math.sin(tq * 40), fx = p[0] - hr * 0.1, fy = p[1] - hr * 0.55;
    glow(fx, fy - hr * 0.6, hr * 3.5, 'rgba(255,200,110,0.45)');
    poly([[fx - hr * 0.22, fy], [fx, fy - hr * 1.2 * f], [fx + hr * 0.22, fy]], '#ffd36a', null, 0, 1);
    poly([[fx - hr * 0.1, fy], [fx, fy - hr * 0.6 * f], [fx + hr * 0.1, fy]], '#fff4d0', null, 0, 1);
  }
}

// the things on the desk: papers, interface, ashtray (with the clock in it), tea, lighter
function deskThings(t, tq, S) {
  const ink = PAL.ink, y = DESK.y;
  // papers: a stack, covered in his writing
  billboardFlat(PAPERS.x, y + 0.004, PAPERS.z, 0.0, (k) => {
    for (let s = 0; s < 4; s++) {
      const o = 0.01 * s, a = 0.06 * (s - 1.5);
      ctx.save(); ctx.rotate(a);
      poly(rectPts(-0.11 + o, -0.15 + o, 0.21, 0.3), '#efe6d4', rgbS(ink), px(LWz(PAPERS.z, 0.008, 0.6, 2)), 1);
      ctx.restore();
    }
    for (let l = 0; l < 13; l++) { const yy = -0.12 + l * 0.021, w = 0.15 - 0.06 * hsh(l, 3); const pts = []; for (let i = 0; i <= 8; i++) pts.push([-0.075 + w * i / 8, yy + 0.003 * Math.sin(i * 2.3 + l)]); stroke(pts, '#3c3a58', px(LWz(PAPERS.z, 0.003, 0.5, 1.2)), 1); }
  });
  // the interface, a pen
  wrect(6.95, y, 7.3, y + 0.05, -0.92, [52, 52, 58], ink, LWz(-0.92, 0.008));
  for (let k = 0; k < 2; k++) circ(...P(7.03 + k * 0.1, y + 0.025, -0.9), 0.014 * SC(-0.9), '#c8c0b0', null, 0, 8, 1);
  wline([[6.2, y + 0.003, -0.72], [6.36, y + 0.003, -0.64]], [40, 60, 120], LWz(-0.7, 0.01, 0.8, 4));
  // the ashtray, the butts, the cigarette and its ash
  ashtray(t, tq);
  // tea on its saucer, a sugar cube; the glass is in his hand when he sips
  billboardFlat(TEA.x, y + 0.003, TEA.z, 0.0, () => { poly(ellPts(0, 0, 0.075, 0.075, 18), '#e9e1d2', rgbS(ink), px(LWz(TEA.z, 0.008, 0.6, 2.2)), 1); });
  if (!glassHeld(S)) { const p = P(TEA.x, y + 0.012, TEA.z); teaGlass(p[0], p[1], SC(TEA.z), false); }
  wrect(TEA.x + 0.08, y, TEA.x + 0.11, y + 0.025, TEA.z + 0.02, [246, 242, 232], ink, LWz(TEA.z, 0.006));
  // the lighter, where he put it down once the cigarette was lit
  if (tq >= LIGHTER_DOWN) { const [lx, , lz] = LIGHTER_SPOT; wrect(lx - 0.015, y, lx + 0.015, y + 0.018, lz, [242, 194, 48], ink, LWz(lz, 0.006)); }
}
// a drawing lying on a horizontal surface (y = up), squashed by the view from above
function billboardFlat(x, y, z, rot, fn) {
  const p = P(x, y, z), s = SC(z);
  const elev = Math.atan2(CAM.ey - y, CAM.ez - z), squash = clamp(Math.sin(elev), 0.08, 1);
  ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(s, s * squash); ctx.rotate(rot);
  const a0 = amp; amp = a0 / s; BB.s = s;
  try { fn(); } finally { amp = a0; ctx.restore(); }
}
function teaGlass(x, y, s, held) {
  // an estekan: a small tulip-waisted glass, amber tea, a gold rim
  const w = 0.032 * s, h = 0.085 * s, lw = Math.max(0.7, 0.006 * s), ink = rgbS(PAL.ink);
  const pts = [[x - w, y - h], [x - w * 0.8, y - h * 0.55], [x - w * 0.62, y - h * 0.4], [x - w * 0.86, y], [x + w * 0.86, y], [x + w * 0.62, y - h * 0.4], [x + w * 0.8, y - h * 0.55], [x + w, y - h]];
  poly(pts, 'rgba(240,236,226,0.35)', ink, lw, 1);
  const tea = [[x - w * 0.9, y - h * 0.82], [x - w * 0.8, y - h * 0.55], [x - w * 0.62, y - h * 0.4], [x - w * 0.84, y - h * 0.03], [x + w * 0.84, y - h * 0.03], [x + w * 0.62, y - h * 0.4], [x + w * 0.8, y - h * 0.55], [x + w * 0.9, y - h * 0.82]];
  poly(tea, '#a8521e', null, 0, 1);
  stroke([[x - w, y - h], [x + w, y - h]], '#d9b24a', lw * 1.4, 1);
  stroke([[x - w * 0.5, y - h * 0.75], [x - w * 0.55, y - h * 0.2]], 'rgba(255,255,255,0.5)', lw, 1);
}

// The ashtray: a glass dish, fourteen butts, and the cigarette on its notch -- the clock.
// Lit at LIGHT_AT, put down at 2.4 s; the burn moves 50 mm back over the song, the ash column stays
// on until the last note, then drops.
function cigState(tq) {
  const A = evAL(), fin = A.final;
  const down = CIG_DOWN, tm = tq + MUSIC_LEAD;
  const burn = clamp((tq - down) / (fin - down));                 // 0..1 over the song
  const fall = tm >= fin ? clamp((tm - fin) / 0.4) : 0;
  return { lit: tq >= LIGHT_AT + 0.5, down: tq >= down, burn, fall, fin };
}
function ashtray(t, tq) {
  const ink = rgbS(PAL.ink), x = ASH.x, z = ASH.z, y = DESK.y, s = SC(z);
  billboardFlat(x, y + 0.002, z, 0, () => {
    const lw = px(LWz(z, 0.008, 0.6, 2.4));
    poly(ellPts(0, 0, 0.1, 0.1, 22), '#b8c4c4', ink, lw, 1);
    poly(ellPts(0, 0, 0.078, 0.078, 22), '#8e9a9c', ink, lw * 0.7, 1);
    poly(ellPts(0, 0, 0.07, 0.07, 18), '#6e6a66', null, 0, 1);                       // old ash
    for (let k = 0; k < BUTTS; k++) {                                                // the butts: one per release
      const a = hsh(k, 41) * TAU, r = 0.055 * Math.sqrt(hsh(k, 43)), x0 = Math.cos(a) * r, y0 = Math.sin(a) * r, ang = hsh(k, 47) * TAU;
      ctx.save(); ctx.translate(x0, y0); ctx.rotate(ang);
      poly(rectPts(-0.016, -0.0035, 0.022, 0.007), '#d9a464', null, 0, 1);
      poly(rectPts(0.006, -0.0035, 0.012, 0.007), '#ece6da', null, 0, 1);
      poly(rectPts(0.016, -0.004, 0.006, 0.008), '#3a3634', null, 0, 1);
      ctx.restore();
    }
    for (const a of [0, 2.1, 4.2]) poly(ellPts(Math.cos(a) * 0.092, Math.sin(a) * 0.092, 0.012, 0.008, 8, a), '#9aa6a6', null, 0, 1);   // notches
  });
  const C = cigState(tq);
  if (tq < CIG_DOWN) return;                                   // still in his hand
  cigarette(x + 0.092, y + 0.012, z, C, tq);
}
// The cigarette rests in the notch: the filter outside, over the desk; the lit end over the dish,
// where its ash builds into a long grey column and, on the last note, drops into the dish.
function cigarette(x0, y0, z, C, tq) {
  const filt = 0.022, tob = 0.062;
  const left = tob - 0.05 * C.burn, ashL = 0.05 * C.burn;
  const dir = [-0.97, 0.0], dz = -0.24;                          // from the notch into the dish (and a little away)
  const at = d => P(x0 + dir[0] * d, y0 + 0.006, z + dz * d);
  const s = SC(z), lw = Math.max(1.2, 0.0078 * s);
  const f0 = at(-filt), f1 = at(0), c = at(left);
  ctx.lineCap = 'butt';
  stroke([f0, f1], '#d9a464', lw, 1); stroke([f1, c], '#f3efe7', lw, 1);
  stroke([[lerp(f0[0], f1[0], 0.15), f0[1]], [lerp(f0[0], f1[0], 0.15), f0[1]]], '#c88a48', lw, 1);
  ctx.lineCap = 'round';
  const glowK = 0.6 + 0.4 * Math.sin(tq * 2.3) * Math.sin(tq * 3.7);
  // the ash: a soft grey column, drooping a little as it grows. On the last note it breaks off the
  // ember (a gap, a tilt: the first drawing shows it), then drops onto the dish's floor and stays there
  const fl = (y0 + 0.006) - (DESK.y + 0.005);                      // how far it has to fall
  if (C.fall < 1) {
    const brk = clamp(C.fall / 0.2), drop = fl * easeIn(clamp((C.fall - 0.12) / 0.88)), gap = 0.004 * Math.min(1, brk * 2), pts = [];
    for (let i = 0; i <= 8; i++) {
      const uu = i / 8, d = left + gap + ashL * uu;
      const q = P(x0 + dir[0] * d, y0 + 0.006 - 0.004 * uu * uu - drop - 0.012 * brk * uu, z + dz * d);
      pts.push(q);
    }
    if (ashL > 0.002) {
      stroke(pts, '#5f5b57', lw * 1.32, 1); stroke(pts, '#9b9792', lw * 1.12, 1);
      for (let i = 1; i < 8; i += 2) { const q = pts[i]; stroke([[q[0] - lw * 0.15, q[1] - lw * 0.5], [q[0] + lw * 0.1, q[1] + lw * 0.5]], '#7d7974', lw * 0.25, 1); }
      stroke([pts[0], pts[8]].map((q, i) => [q[0], q[1] - lw * 0.35]), 'rgba(220,216,208,0.6)', lw * 0.25, 1);
    }
  } else {
    // landed: a little heap on the dish, under where the column was
    const d = left + 0.004 + ashL * 0.5, q = P(x0 + dir[0] * d, DESK.y + 0.005, z + dz * d);
    poly(ellPts(q[0], q[1], 0.022 * s, 0.007 * s, 12), '#8f8b86', '#5f5b57', Math.max(0.6, lw * 0.15), 1);
  }
  if (C.lit) {
    glow(c[0], c[1], lw * 3.2, `rgba(255,110,40,${(0.32 + 0.3 * glowK).toFixed(3)})`);
    circ(c[0], c[1], lw * 0.55, `rgb(255,${(110 + 60 * glowK) | 0},50)`, null, 0, 8, 1);
  }
  CIG_TIP = c;
}
let CIG_TIP = null;

// smoke from the ember, steam from the tea (it rises with his voice). Each strand is one line, fading
// upwards along its length (a gradient), so it reads as smoke, not as a string of beads.
function fadeStroke(pts, rgb, a0, lw) {
  const p0 = pts[0], p1 = pts[pts.length - 1], g = ctx.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
  g.addColorStop(0, `rgba(${rgb},${a0.toFixed(3)})`); g.addColorStop(0.55, `rgba(${rgb},${(a0 * 0.45).toFixed(3)})`); g.addColorStop(1, `rgba(${rgb},0)`);
  stroke(pts, g, lw, 1);
}
function smokeAndSteam(t, tq, S) {
  const C = cigState(tq);
  if (CIG_TIP && C.lit && tq >= CIG_DOWN) {
    const s = SC(ASH.z), [x0, y0] = CIG_TIP;
    for (let st = 0; st < 2; st++) {
      const pts = [];
      for (let i = 0; i < 26; i++) {
        const h = i * 0.016, w = 0.006 * i + 0.02 * Math.sin(t * 0.9 - i * 0.35) * (i / 26) + 0.012 * Math.sin(t * 2.1 - i * 0.6) * (i / 26);
        const o = st ? 0.006 * Math.sin(t * 1.3 + i * 0.4) * (i / 26) : 0;
        pts.push([x0 + (w + o) * s, y0 - h * s]);
      }
      fadeStroke(pts, '220,220,228', st ? 0.22 : 0.42, Math.max(0.8, 0.006 * s));
    }
  }
  if (!glassHeld(S)) {
    const v = clamp(0.25 + 1.2 * voxAt(tq)), s = SC(TEA.z), b = P(TEA.x, DESK.y + 0.1, TEA.z);
    for (let w = 0; w < 3; w++) {
      const pts = []; for (let i = 0; i < 14; i++) { const h = i * 0.012 * (0.6 + 0.6 * v); pts.push([b[0] + (w - 1) * 0.012 * s + 0.012 * s * Math.sin(t * 1.7 + i * 0.5 + w * 2), b[1] - h * s]); }
      fadeStroke(pts, '236,232,226', 0.45 * v, Math.max(0.7, 0.0045 * s));
    }
  }
}

// the microphone on its arm, a pop filter in front of his mouth
function micArm(t, tq, S) {
  const ink = PAL.ink, base = [DESK.x0 + 0.05, DESK.y, -0.9], elbow = [4.9, DESK.y + 0.62, -0.95], m = [MIC.x, MIC.y, MIC.z];
  wline([base, [base[0], base[1] + 0.12, base[2]], elbow, [m[0] - 0.08, m[1] + 0.06, m[2]]], [40, 40, 44], LWz(-0.9, 0.02, 1.2, 7));
  wline([[base[0] + 0.03, base[1] + 0.1, base[2]], [elbow[0] + 0.05, elbow[1] - 0.12, elbow[2]]], [70, 70, 74], LWz(-0.9, 0.008, 0.6, 3), 0.8);
  billboard(m[0], m[1], m[2], () => {
    const lw = px(LWz(MIC.z, 0.01, 0.7, 3)), inkC = rgbS(ink);
    poly(rrPts(-0.04, -0.11, 0.08, 0.2, 0.035), '#4a4848', inkC, lw, 1);
    for (let k = 0; k < 6; k++) stroke([[-0.035, -0.02 + k * 0.016], [0.035, -0.02 + k * 0.016]], '#77736e', lw * 0.5, 1);
    poly(rrPts(-0.025, -0.15, 0.05, 0.05, 0.01), '#2c2a2a', inkC, lw, 1);
  });
  // the pop filter: a ring of mesh between the mic and his mouth
  const a = sepAnchor(S), pf = [lerp(m[0], a.x, 0.38), lerp(m[1], a.y - 0.05, 0.4), lerp(m[2], a.z, 0.3)];
  wline([[m[0] - 0.02, m[1] + 0.1, m[2]], [pf[0] - 0.05, pf[1] + 0.08, pf[2]]], [30, 30, 30], LWz(pf[2], 0.006, 0.6, 2.4));
  const c = P(...pf), r = 0.075 * SC(pf[2]);
  ctx.fillStyle = 'rgba(20,20,24,0.28)'; ctx.beginPath(); ctx.ellipse(c[0], c[1], r * 0.55, r, 0, 0, TAU); ctx.fill();
  poly(ellPts(c[0], c[1], r * 0.55, r, 18), null, '#1e1e20', LWz(pf[2], 0.008, 0.8, 3), 1);
}

// ======================= the piano room ====================================================
function drawPianoRoom(t, tq) {
  if (!onScreen(WPIANO.x0, WPIANO.y0, WPIANO.x1, WPIANO.y1, 0, 30)) return;
  const R = ROOM.piano, ink = PAL.ink;
  ctx.save(); roomClip(WPIANO);
  roomBox(R, 0.8);
  const lp = P(7.7, BLD.f1 + 1.7, R.back + 0.3); glow(lp[0], lp[1], 1.6 * SC(R.back), 'rgba(255,206,140,0.45)');
  // a print, a shelf of records, a plant, a floor lamp
  wrect(4.3, BLD.f1 + 1.55, 5.2, BLD.f1 + 2.3, R.back + 0.05, [230, 220, 200], ink, LWz(R.back, 0.01));
  wrect(4.38, BLD.f1 + 1.63, 5.12, BLD.f1 + 2.22, R.back + 0.06, [212, 92, 60], null);
  circ(...P(4.75, BLD.f1 + 1.92, R.back + 0.07), 0.16 * SC(R.back), '#efc86a', null, 0, 16, 1);
  for (let k = 0; k < 14; k++) { const x = 6.5 + k * 0.07; wrect(x, BLD.f1, x + 0.05, BLD.f1 + 0.32 + 0.04 * hsh(k, 5), R.back + 0.25, hsl2rgb(hsh(k, 17), 0.3, 0.3 + 0.2 * hsh(k, 19)), ink, LWz(R.back, 0.006)); }
  plant(3.95, BLD.f1, -2.4, t);
  floorLamp(7.75, BLD.f1, -2.2);
  const S = pianoState(t, tq), H = pianoHandsAt(tq, S);
  S.hits = H.hits;
  // back to front, as seen from the window: him, the keys, his hands, the instrument's top and back
  pianoGuy(t, tq, S);
  pianoKeys(t, tq, S);
  pianoHands(t, tq, S, H);
  pianoBody(t, tq, S);
  ctx.restore();
}
function plant(x, y, z, t) {
  billboard(x, y, z, () => {
    const lw = px(LWz(z, 0.01, 0.6, 2.4)), ink = rgbS(PAL.ink);
    poly([[-0.17, 0], [0.17, 0], [0.2, 0.32], [-0.2, 0.32]], '#b5603a', ink, lw, 1);
    for (let k = 0; k < 9; k++) {
      const a = -1.1 + k * 0.27 + 0.03 * Math.sin(t * 0.6 + k), L = 0.5 + 0.35 * hsh(k, 3);
      const tip = [Math.sin(a) * L, 0.32 + Math.cos(a) * L];
      stroke([[0, 0.3], [tip[0] * 0.5, 0.32 + (tip[1] - 0.32) * 0.6], tip], '#3d5a32', lw, 1);
      poly(ellPts(tip[0], tip[1], 0.13, 0.08, 12, a + Math.PI / 2), '#4f7a3e', ink, lw * 0.7, 1);
    }
  });
}
function floorLamp(x, y, z) {
  billboard(x, y, z, () => {
    const lw = px(LWz(z, 0.012, 0.6, 2.6)), ink = rgbS(PAL.ink);
    stroke([[0, 0], [0, 1.55]], '#2c2a28', lw * 1.3, 1);
    poly(ellPts(0, 0.01, 0.14, 0.03, 12), '#2c2a28', ink, lw, 1);
    poly([[-0.2, 1.5], [0.2, 1.5], [0.13, 1.78], [-0.13, 1.78]], '#efdcb0', ink, lw, 1);
  });
}

function pianoState(t, tq) {
  const A = evAL();
  const open = spanSmooth(A.pianoOpen, tq, 0.35, 0.45);
  const S = { open };
  const sway = keysPulse(tq, 0.4);
  S.sway = 0.05 * Math.sin(tq * 1.3) + 0.03 * sway * Math.sin(keysCount(tq) * 1.9);
  S.tilt = 0.12 * Math.sin(tq * 0.55) * (1 - open) + 0.05;
  S.yaw = lerp(0.25 + 0.1 * Math.sin(tq * 0.4), 0.0, open);
  S.smile = open;
  const bi = Math.floor(tq / 4.3), bt = tq - bi * 4.3 - 3 * hsh(bi, 91);
  S.blink = open > 0.5 && bt > 0 && bt < 0.13;
  return S;
}
function pianoGuy(t, tq, S) {
  const z = PIA.z, sh = PIA.seatY + 0.6, ink = rgbS(PAL.ink);
  billboard(PIA.x + S.sway * 0.4, sh, z, () => {
    const lw = px(LWz(z, 0.014, 0.8, 3.4)), tee = rgbS([128, 130, 132]), card = rgbS([184, 138, 62]);
    ctx.save(); ctx.rotate(-S.sway * 0.4);
    poly([[-0.24, -0.02], [-0.23, -0.55], [0.23, -0.55], [0.24, -0.02], [0.13, 0.06], [-0.13, 0.06]], tee, ink, lw, 1);
    poly([[-0.24, -0.02], [-0.23, -0.55], [-0.08, -0.55], [-0.06, 0.04], [-0.13, 0.06]], card, ink, lw, 1);   // the cardigan, open
    poly([[0.24, -0.02], [0.23, -0.55], [0.08, -0.55], [0.06, 0.04], [0.13, 0.06]], card, ink, lw, 1);
    for (let k = 0; k < 4; k++) circ(-0.07, -0.08 - k * 0.11, 0.008, '#4a3418', null, 0, 6, 1);
    poly([[-0.06, 0.07], [0.06, 0.07], [0.045, 0.0], [-0.045, 0.0]], rgbS(mulC(SKIN_PIA, 0.85)), null, 0, 1);
    ctx.restore();
  });
  billboard(PIA.x + S.sway, sh + 0.28, z + 0.02, () => headPiano(S, z));
}
// Blond, straight, parted in the middle, down to his shoulders; eyes closed unless the parts lock --
// then he opens them wide and lifts his head towards the window above.
function headPiano(S, z) {
  const r = 0.094, sy = Math.sin(S.yaw), lw = px(LWz(z, 0.012, 0.8, 3.2)) / 1.2, ink = rgbS(PAL.ink);
  const hair = rgbS(mixC(HAIR_PIA, PAL.lit, 0.15)), hairD = rgbS(mulC(HAIR_PIA, 0.72)), skin = rgbS(mixC(SKIN_PIA, PAL.lit, 0.1));
  const lift = S.open;
  ctx.save(); ctx.translate(0, 0.02 + 0.025 * lift); ctx.rotate(-S.tilt); ctx.scale(1.2, 1.2);
  // the hair behind his head and neck, falling to his shoulders
  const bh = [];
  for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; bh.push([Math.cos(a) * r * 1.16, 0.02 + Math.sin(a) * r * 1.1]); }
  bh.push([-r * 1.2, -0.08], [-r * 1.25, -0.18], [-r * 1.16, -0.235], [-r * 0.8, -0.25], [r * 0.8, -0.25], [r * 1.16, -0.235], [r * 1.25, -0.18], [r * 1.2, -0.08]);
  poly(bh, hairD, null, 0, 1);
  poly(ellPts(sy * 0.012, -0.01, r * (1 - 0.06 * Math.abs(sy)), r * 1.17, 24), skin, ink, lw, 1);
  const cx = sy * r * 0.5;
  // eyes: closed arcs; open (wide, looking up) with a smile when the parts lock
  for (const s of [-1, 1]) {
    const ex = cx + s * 0.039 * (1 - 0.25 * s * sy), ey = 0.016;
    stroke([[ex - 0.02, ey + 0.028 + 0.008 * lift], [ex, ey + 0.035 + 0.01 * lift], [ex + 0.02, ey + 0.027 + 0.008 * lift]], hairD, lw * 1.2, 1);
    if (S.open < 0.5 || S.blink) stroke([[ex - 0.016, ey], [ex, ey - 0.008], [ex + 0.016, ey]], ink, lw * 0.9, 1);
    else { poly(ellPts(ex, ey, 0.02, 0.0135, 12), '#f8f2e6', ink, lw * 0.5, 1); circ(ex, ey + 0.004, 0.0085, '#3b5a78', null, 0, 8, 1); circ(ex, ey + 0.004, 0.0045, '#141418', null, 0, 6, 1); }
  }
  stroke([[cx + 0.004, 0.025], [cx + 0.01 + 0.012 * sy, -0.018], [cx - 0.008, -0.026]], rgbS(mulC(SKIN_PIA, 0.65)), lw * 0.8, 1);
  const sm = S.smile;
  stroke([[cx - 0.03, -0.066 + 0.006 * sm], [cx, -0.072 - 0.006 * sm], [cx + 0.03, -0.066 + 0.006 * sm]], '#8a4a40', lw * 1.0, 1);
  stroke([[cx - 0.035, -0.052], [cx + 0.035, -0.052]], rgbS(mixC(HAIR_PIA, SKIN_PIA, 0.5)), lw * 0.6, 1);   // a faint moustache
  // the hair in front: parted in the middle, falling either side of his face to his shoulders
  for (const s of [-1, 1]) {
    poly([[0.004 * s + cx * 0.3, r * 1.18], [s * r * 0.55, r * 1.1], [s * r * 1.08, r * 0.55], [s * r * 1.18, -0.04], [s * r * 1.2, -0.17], [s * r * 1.1, -0.23], [s * r * 0.94, -0.2], [s * r * 0.9, -0.08], [s * r * 0.82, r * 0.35], [s * r * 0.3, r * 0.82], [0.006 * s + cx * 0.3, r * 0.95]], hair, ink, lw * 0.8, 1);
    for (let k = 0; k < 4; k++) stroke([[s * (0.015 + k * 0.022), r * 1.12 - k * 0.006], [s * (r * 0.5 + k * 0.012), r * 0.8 - k * 0.04], [s * (r * 0.98 + k * 0.004), -0.1 - k * 0.025]], hairD, lw * 0.5, 1);
  }
  ctx.restore();
}

// The electric piano: its keys on his side, the black ones at their far end; a flat top running to
// its back, which faces the window (a silver edge, a red name strip); a little synth on top, at the
// back, its lights facing the window and flickering on the keys.
function pianoKeys(t, tq, S) {
  const k = KEYS, y = k.y, n = 52, hit = S.hits || [];
  for (const [xa, xb] of [[k.x0 - 0.08, k.x0], [k.x1, k.x1 + 0.08]]) fillQ([P(xa, y + 0.004, k.zF), P(xb, y + 0.004, k.zF), P(xb, y + 0.004, k.zB), P(xa, y + 0.004, k.zB)], [36, 34, 36]);
  for (let i = 0; i < n; i++) {
    const x0 = lerp(k.x0, k.x1, i / n), x1 = lerp(k.x0, k.x1, (i + 1) / n), down = hit.includes(i) ? 0.006 : 0;
    fillQ([P(x0, y - down, k.zF), P(x1, y - down, k.zF), P(x1, y - down, k.zB), P(x0, y - down, k.zB)], down ? [206, 196, 178] : [242, 236, 222]);
    wline([[x0, y, k.zF], [x0, y, k.zB]], [120, 116, 108], LWz(k.zF, 0.002, 0.4, 1.1), 0.8);
    const b = i % 7;
    if (b !== 2 && b !== 6) fillQ([P(x1 - 0.008, y + 0.008, k.zB), P(x1 + 0.008, y + 0.008, k.zB), P(x1 + 0.008, y + 0.008, k.zB - 0.09), P(x1 - 0.008, y + 0.008, k.zB - 0.09)], [24, 22, 24]);
  }
  wline([[k.x0, y, k.zF], [k.x1, y, k.zF]], [110, 104, 96], LWz(k.zF, 0.004, 0.5, 1.4), 0.9);
}
function pianoBody(t, tq, S) {
  const k = KEYS, ink = PAL.ink, y = k.y;
  fillQ([P(k.x0 - 0.08, y + 0.004, k.zB), P(k.x1 + 0.08, y + 0.004, k.zB), P(k.x1 + 0.08, y + 0.004, k.back), P(k.x0 - 0.08, y + 0.004, k.back)], [30, 28, 30]);
  for (const x of [k.x0, k.x1]) wline([[x, y - 0.12, k.back - 0.05], [x, BLD.f1, k.back - 0.05]], [30, 28, 30], LWz(k.back, 0.025, 1, 6));
  wrect(k.x0 - 0.08, y - 0.12, k.x1 + 0.08, y + 0.004, k.back, [36, 34, 36], ink, LWz(k.back, 0.012));
  wline([[k.x0 - 0.08, y + 0.004, k.back + 0.002], [k.x1 + 0.08, y + 0.004, k.back + 0.002]], [196, 196, 200], LWz(k.back, 0.01, 0.8, 4));
  wrect(k.x0 + 0.72, y - 0.1, k.x0 + 0.98, y - 0.04, k.back + 0.003, [178, 44, 40], null);
  const z0 = k.back - 0.04, z1 = k.back - 0.24, sy = y + 0.004, h = 0.045;
  fillQ([P(5.55, sy + h, z0), P(6.45, sy + h, z0), P(6.45, sy + h, z1), P(5.55, sy + h, z1)], [56, 56, 62]);
  wrect(5.55, sy, 6.45, sy + h, z0, [44, 44, 48], ink, LWz(z0, 0.008));
  for (let i = 0; i < 10; i++) { const x = 5.62 + i * 0.082, on = keysPulse(tq - i * 0.02, 0.25); wrect(x, sy + 0.012, x + 0.022, sy + 0.033, z0 + 0.003, mixC([120, 30, 26], [255, 96, 60], on), null); }
}
// his hands on the keys: on each note one of them presses somewhere new (left low, right high)
function pianoHandsAt(tq, S) {
  const A = evAL(), tm = tq + MUSIC_LEAD, i = evLast(A.keys, tm);
  const nl = i >= 0 ? i : 0, hL = Math.floor(nl / 2) * 2, hR = Math.floor((nl + 1) / 2) * 2 - 1;
  const kx = idx => lerp(KEYS.x0 + 0.25, KEYS.x1 - 0.25, idx);
  const pl = kx(0.12 + 0.3 * hsh(Math.max(0, hL), 5)), pr = kx(0.52 + 0.4 * hsh(Math.max(0, hR), 9));
  const since = i >= 0 ? tm - A.keys[i][0] : 9, press = Math.exp(-since / 0.12);
  const key = x => Math.min(51, Math.floor((x - KEYS.x0) / (KEYS.x1 - KEYS.x0) * 52));
  const hits = i >= 0 && press > 0.15 ? [key(i % 2 === 0 ? pl : pr)] : [];   // the key under the hand that just played
  return { i, pl, pr, press, hits };
}
function pianoHands(t, tq, S, H) {
  const { i, pl, pr, press } = H, z = KEYS.zF + 0.08, y = KEYS.y + 0.02;
  const ink = rgbS(PAL.ink), skin = rgbS(mixC(SKIN_PIA, PAL.lit, 0.1)), sleeve = rgbS([184, 138, 62]);
  const sh = PIA.seatY + 0.55;
  for (const [side, x, dn] of [[-1, pl, (i % 2 === 0) ? press : 0], [1, pr, (i % 2 === 1) ? press : 0]]) {
    const sh3 = [PIA.x + side * 0.21 + S.sway, sh, PIA.z], j = ik3(sh3, [x, y + 0.03 - 0.012 * dn, z], 0.3, 0.35, [side * 0.7, -0.6, -0.4]);
    const kk = { e: arm3(sh3, j.e, j.h, sleeve, 0.08) };
    const hr = 0.045 * SC(j.h[2]);
    poly(ellPts(kk.e[0], kk.e[1], hr * 1.1, hr * 0.7, 12), skin, ink, LWz(z, 0.01, 0.7, 2.6), 1);
    for (let f = 0; f < 4; f++) stroke([[kk.e[0] - hr * 0.8 + f * hr * 0.52, kk.e[1] + hr * 0.4], [kk.e[0] - hr * 0.85 + f * hr * 0.55, kk.e[1] + hr * (0.9 + 0.3 * dn * (f % 2))]], skin, Math.max(0.8, hr * 0.32), 1);
  }
}
