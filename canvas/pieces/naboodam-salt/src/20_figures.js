// Every state of the salt, computed once when the page opens: how dense the grains lie -> the grains -> a match between the
// states -> small piles. Skin units: the drum has radius 1, y points up. Nothing here is loaded and nothing is random.
const FIGURES = (() => {
const TAU2 = 2 * Math.PI, F = 512; // F: the grid the skin's motion is kept on
// ---------- the skin's own figures: a round membrane driven at one pitch, Bessel functions of one wave number, several angular orders at once
const FIELDS = {
  c8a: [17, [[0, 1], [8, 1.25]], 0], c10: [29, [[0, 1], [10, 1.2]], Math.PI / 2], c12: [30, [[4, 1], [12, 1]], 0], c6: [36, [[0, 0.7], [6, 1], [12, 1], [18, 0.7]], Math.PI / 6],
  c8b: [26, [[0, 0.8], [8, 1.2], [16, 0.8]], 0], c8c: [44, [[0, 1], [8, 1.2], [16, 1], [24, 1]], 0], c24: [44, [[0, 1], [12, 1.4], [24, 1]], 0], c8d: [54, [[0, 1], [8, 1.2], [16, 1], [24, 1], [32, 1]], Math.PI / 8], c4: [11, [[0, 1], [4, 1]], Math.PI / 4],
};
// J0(x) .. JM(x), by Miller's recurrence from above, which is stable where the upward one is not
function bessel(M, x) {
  const out = new Float64Array(M + 1); if (x < 1e-9) { out[0] = 1; return out; }
  let n = 2 * Math.ceil((Math.max(M, x) + 18 + Math.sqrt(40 * Math.max(M, x))) / 2), a = 0, b = 1e-300, sum = 0;
  for (; n > 0; n--) { const c = (2 * n / x) * b - a; a = b; b = c; if (Math.abs(b) > 1e200) { a *= 1e-200; b *= 1e-200; sum *= 1e-200; for (let i = 0; i <= M; i++) out[i] *= 1e-200; } if (n - 1 <= M) out[n - 1] = b; if ((n - 1) % 2 === 0) sum += (n - 1 ? 2 : 1) * b; }
  for (let i = 0; i <= M; i++) out[i] /= sum; return out;
}
function field(k, terms, rot = 0) {
  const NR = 1600, R = 1.45, M = Math.max(...terms.map((t) => t[0])), f = terms.map(() => new Float64Array(NR + 1)), w = terms.map(() => 0); let area = 0;
  for (let i = 0; i <= NR; i++) { const r = R * i / NR, J = bessel(M, k * r); terms.forEach(([m], j) => { f[j][i] = J[m]; if (r < 1) w[j] += J[m] ** 2 * r; }); if (r < 1) area += r; }
  terms.forEach(([, a], j) => { const s = a / Math.sqrt(w[j] / area); for (let i = 0; i <= NR; i++) f[j][i] *= s; });
  const u = new Float32Array(F * F); let e = 0, n = 0;
  for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) { const X = (x + 0.5) / F * 2 - 1, Y = 1 - (y + 0.5) / F * 2, r = Math.hypot(X, Y), th = Math.atan2(Y, X) - rot, q = r / R * NR, i = Math.min(NR - 1, q | 0), g = q - i; let v = 0; for (let j = 0; j < terms.length; j++) v += (f[j][i] + (f[j][i + 1] - f[j][i]) * g) * Math.cos(terms[j][0] * th); u[y * F + x] = v; if (r < 1) { e += v * v; n++; } }
  const s = 1 / Math.sqrt(e / n); for (let i = 0; i < u.length; i++) u[i] *= s; return u;
}
// ---------- the same note with somebody standing on the skin: the wave equation, held still under his outline, driven at the rim by the figure's own motion, until it has settled
function bent(u0, k, man, G, lo) {
  const n = lo ? 160 : 256, h = 2 / n, c = 0.68, w = 2 * Math.asin(c * Math.sin(k * h / 2)), d = 0.006 * w; let a = new Float32Array(n * n), b = new Float32Array(n * n), kind = new Uint8Array(n * n), rim = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = (x + 0.5) * h - 1, Y = 1 - (y + 0.5) * h, r = Math.hypot(X, Y), i = y * n + x, M = at(man, G, X, Y) > 0.4, u = at(u0, F, X, Y); kind[i] = M ? 0 : r < 0.985 && x && y && x < n - 1 && y < n - 1 ? 1 : 2; a[i] = M ? 0 : u; b[i] = M ? 0 : u * Math.cos(w); if (kind[i] === 2) rim.push(i, u); }
  const free = []; for (let i = 0; i < n * n; i++) if (kind[i] === 1) free.push(i); const at1 = Int32Array.from(free), turns = Math.round((lo ? 700 : 1300) * w / TAU2), steps = Math.round(turns * TAU2 / w), q = c * c, p = 1 / (1 + d), m = 1 - d;
  for (let s = 1; s <= steps; s++) { const drive = Math.cos(w * s); for (let j = 0; j < at1.length; j++) { const i = at1[j]; b[i] = (2 * a[i] - m * b[i] + q * (a[i - 1] + a[i + 1] + a[i - n] + a[i + n] - 4 * a[i])) * p; } for (let j = 0; j < rim.length; j += 2) b[rim[j]] = rim[j + 1] * drive; [a, b] = [b, a]; }
  let e = 0, N = 0; for (const i of free) { e += a[i] * a[i]; N++; } const z = 1 / Math.sqrt(e / N), o = new Float32Array(F * F); for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) o[y * F + x] = z * at(a, n, (x + 0.5) / F * 2 - 1, 1 - (y + 0.5) / F * 2); return o;
}
// a value of a square map at skin position (X, Y), between its cells
function at(a, n, X, Y) { const x = Math.min(n - 1.001, Math.max(0, (X + 1) * n / 2 - 0.5)), y = Math.min(n - 1.001, Math.max(0, (1 - Y) * n / 2 - 0.5)), i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * n + i; return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + n] * (1 - u) + a[k + n + 1] * u) * v; }

// ---------- silhouettes and the window, all drawn from numbers
function makeDraw(G) {
  const c = document.createElement('canvas'); c.width = c.height = G; const g = c.getContext('2d', { willReadFrequently: true });
  // what f paints, 0 to 1. Inside f: skin units, y up
  const map = (f) => { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, G, G); g.setTransform(G / 2, 0, 0, -G / 2, G / 2, G / 2); g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.lineCap = 'round'; f(); const d = g.getImageData(0, 0, G, G).data, o = new Float32Array(G * G); for (let i = 0; i < o.length; i++) o[i] = d[i * 4] / 255; return o; };
  const path = (P, close = true) => { g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath(); };
  const fill = (P) => { path(P); g.fill(); }, line = (P, w, close = false) => { path(P, close); g.lineWidth = w; g.stroke(); }, disc = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }, oval = (x, y, rx, ry, a) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
  const mask = (P) => map(() => fill(P)), stroke = (P, w) => map(() => line(P, w)); return { map, fill, line, disc, oval, mask, stroke };
}
// a closed curve through the points, with the tangents of a centripetal Catmull-Rom spline
function curve(P, n = 14) { const o = [], m = P.length, D = (a, b) => Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5, 1e-4); for (let i = 0; i < m; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map((k) => P[(i + k + m) % m]), t1 = D(a, b), t2 = t1 + D(b, c), t3 = t2 + D(c, d); for (let j = 0; j < n; j++) { const t = t1 + (t2 - t1) * j / n; o.push([0, 1].map((q) => { const A = ((t1 - t) * a[q] + t * b[q]) / t1, B = ((t2 - t) * b[q] + (t - t1) * c[q]) / (t2 - t1), C = ((t3 - t) * c[q] + (t - t2) * d[q]) / (t3 - t2), E = ((t2 - t) * A + t * B) / t2, H = ((t3 - t) * B + (t - t1) * C) / (t3 - t1); return ((t2 - t) * E + (t - t1) * H) / (t2 - t1); })); } } return o; }
// a head of loose curls: a soft mass of ovals [x, y, rx, ry, angle], small rings and hooks along its edge
function hair(dr, blobs, sc, n, keep, seed) {
  const r = rng(seed); for (const b of blobs) dr.oval(...b); const E = [];
  blobs.forEach(([x, y, rx, ry, a], j) => { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 160; i++) { const t = i / 160 * TAU2, u = rx * Math.cos(t), v = ry * Math.sin(t), X = x + u * c - v * s, Y = y + u * s + v * c; if (blobs.some(([p, q, w, h, b], k) => { if (k === j) return false; const e = Math.cos(b), f = Math.sin(b), dx = X - p, dy = Y - q; return ((dx * e + dy * f) / w) ** 2 + ((dy * e - dx * f) / h) ** 2 < 1; })) continue; let nx = Math.cos(t) / rx, ny = Math.sin(t) / ry; const l = Math.hypot(nx, ny); nx /= l; ny /= l; E.push([X, Y, nx * c - ny * s, nx * s + ny * c]); } });
  const mx = E.reduce((q, p) => q + p[0], 0) / E.length, my = E.reduce((q, p) => q + p[1], 0) / E.length; E.sort((p, q) => Math.atan2(p[1] - my, p[0] - mx) - Math.atan2(q[1] - my, q[0] - mx));
  for (let k = 0; k < n; k++) { const i = Math.floor((k + r() * 0.9) / n * E.length) % E.length, [x, y, nx, ny] = E[i], q = [r(), r(), r(), r(), r(), r(), r(), r()]; if (!keep(x, y)) continue; const lump = 0.5 + 0.5 * Math.sin(i / E.length * 18.85 + 1.3) * Math.sin(i / E.length * 43.98 + 0.4), R = sc * (0.40 + 0.75 * q[0] + 0.75 * Math.max(0, lump)), o = R * (q[1] * 0.8 - 0.35 + 0.55 * lump); dr.disc(x + nx * o, y + ny * o, R);
    if (q[2] < 0.55) { const a0 = q[3] * 6.28, turn = (4 + 2.5 * q[4]) * (q[5] < 0.5 ? 1 : -1), f = R * (0.5 + 0.7 * q[6]), X = x + nx * f, Y = y + ny * f, P = []; for (let j = 0; j < 26; j++) { const s = j / 25, w = R * (1.15 - 0.55 * s), b = a0 + turn * s; P.push([X + w * Math.cos(b) + nx * R * s * 0.8, Y + w * Math.sin(b) + ny * R * s * 0.8]); } dr.line(P, sc * 0.30); } }
}
const place = (P, cx, cy, h, flip = 1) => P.map(([x, y]) => [cx + h * x * flip, cy + h * y]), ovals = (H, cx, cy, h, flip) => H.map(([x, y, rx, ry, a]) => [cx + h * x * flip, cy + h * y, rx * h, ry * h, a * flip]);
// the whole man: weight on one straight leg, the other relaxed, one hand in the trouser pocket. cy: the ground, h: his height
function standing(dr, cx, cy, h) { const f = (P) => dr.fill(place(curve(P), cx, cy, h)), poly = (P) => dr.fill(place(P, cx, cy, h)); return dr.map(() => {
  f([[-.106, .470], [-.107, .40], [-.103, .32], [-.097, .24], [-.093, .16], [-.092, .09], [-.092, .040], [-.022, .040], [-.021, .10], [-.020, .18], [-.017, .26], [-.012, .33], [-.004, .385], [.02, .47]]);
  f([[-.02, .470], [-.004, .385], [.004, .33], [.014, .26], [.023, .18], [.030, .10], [.034, .040], [.104, .040], [.105, .09], [.105, .16], [.106, .24], [.107, .29], [.104, .36], [.097, .42], [.094, .470]]);
  poly([[-.10, .47], [.092, .47], [.085, .392], [-.004, .385], [-.10, .392]]);
  f([[-.093, .050], [-.097, .030], [-.110, .013], [-.113, .002], [-.098, -.004], [-.050, -.004], [-.022, 0], [-.019, .018], [-.021, .050]]); f([[.032, .050], [.032, .020], [.036, .002], [.060, -.004], [.110, -.006], [.139, -.002], [.141, .009], [.122, .022], [.106, .036], [.103, .050]]);
  f([[-.040, .846], [-.052, .832], [-.088, .815], [-.120, .796], [-.134, .768], [-.134, .72], [-.124, .65], [-.116, .58], [-.114, .52], [-.119, .465], [-.124, .428], [-.112, .421], [-.06, .418], [-.004, .424], [.05, .428], [.098, .434], [.108, .441], [.103, .49], [.098, .55], [.098, .62], [.105, .69], [.115, .75], [.116, .785], [.100, .812], [.060, .832], [.026, .846], [.016, .858], [-.030, .858]]);
  f([[-.110, .805], [-.138, .782], [-.151, .735], [-.158, .675], [-.163, .620], [-.169, .565], [-.172, .515], [-.171, .488], [-.176, .468], [-.178, .445], [-.174, .420], [-.166, .402], [-.157, .397], [-.151, .408], [-.149, .428], [-.143, .436], [-.139, .450], [-.142, .470], [-.143, .492], [-.140, .530], [-.134, .580], [-.128, .635], [-.120, .70], [-.108, .74]]);
  f([[.094, .812], [.122, .792], [.140, .748], [.151, .700], [.164, .648], [.176, .606], [.174, .584], [.157, .556], [.137, .522], [.120, .488], [.106, .462], [.088, .470], [.088, .500], [.104, .530], [.121, .562], [.131, .592], [.131, .612], [.122, .650], [.112, .700], [.096, .75]]);
  poly([[-.036, .880], [.018, .876], [.022, .838], [-.044, .838]]); f([[-.038, .905], [-.036, .876], [-.022, .856], [-.002, .846], [.014, .845], [.022, .852], [.028, .866], [.033, .882], [.0355, .893], [.0385, .900], [.036, .908], [.0365, .922], [.036, .940], [.020, .965], [-.020, .965]]);
  hair(dr, ovals([[-.020, .955, .050, .034, .15], [-.050, .925, .027, .044, .10], [-.054, .885, .020, .034, -.15], [.016, .965, .034, .024, -.35], [-.010, .982, .034, .018, .2], [.031, .947, .012, .015, 0], [-.044, .862, .013, .018, .2], [-.064, .910, .013, .024, .1]], cx, cy, h, 1), .0100 * h, 70, (x, y) => { const X = (x - cx) / h, Y = (y - cy) / h; return Y > .85 && !(X > .005 && Y < .925) && !(X > -.03 && Y < .88); }, 3); }); }
// head and shoulders from the side. cy: the chin, h: chin to brow
function profile(dr, cx, cy, h) { return dr.map(() => {
  dr.fill(place(curve([[.33, .98], [.405, .88], [.432, .78], [.440, .70], [.432, .645], [.415, .605], [.428, .56], [.470, .49], [.520, .420], [.533, .392], [.518, .368], [.478, .352], [.462, .338], [.470, .305], [.482, .275], [.474, .250], [.450, .236], [.466, .214], [.470, .185], [.452, .158], [.428, .138], [.428, .105], [.436, .065], [.425, .020], [.385, -.012], [.32, -.022], [.24, -.012], [.165, .005], [.125, -.02], [.115, -.09], [.12, -.18], [.135, -.27], [.16, -.36],
    [.24, -.44], [.38, -.54], [.50, -.70], [.57, -.92], [.60, -1.2], [.64, -1.6], [.65, -2.3], [-1.0, -2.3], [-.97, -1.6], [-.93, -1.2], [-.88, -.90], [-.78, -.66], [-.62, -.48], [-.46, -.36], [-.36, -.24], [-.33, -.08], [-.36, .1], [-.42, .3], [-.42, .6], [-.3, .85], [0, 1.05]]), cx, cy, h));
  hair(dr, ovals([[-.02, .92, .40, .27, .1], [-.30, .70, .27, .34, 0], [-.40, .40, .21, .30, .1], [-.38, .12, .17, .20, .2], [.20, .98, .22, .17, -.4], [-.12, 1.05, .28, .16, 0], [-.06, .62, .24, .26, 0], [.30, .88, .10, .10, 0]], cx, cy, h, 1), .066 * h, 120, (x, y) => { const X = (x - cx) / h, Y = (y - cy) / h; return !(X > .30 && Y < .84) && !(X > -.05 && Y < .5); }, 5); }); }
// closer, from the hips up, turned three quarters
function waist(dr, cx, cy, h, flip, seed) { return dr.map(() => {
  dr.fill(place(curve([[.20, 1.0], [.33, .90], [.375, .78], [.382, .68], [.366, .60], [.372, .54], [.392, .46], [.402, .405], [.378, .365], [.360, .345], [.372, .295], [.374, .255], [.352, .235], [.364, .195], [.350, .150], [.342, .10], [.318, .035], [.25, -.015], [.16, -.02], [.05, .03], [-.10, .14], [-.20, .30], [-.26, .6], [-.1, .95]]), cx, cy, h, flip));
  dr.fill(place(curve([[-.22, .16], [-.235, -.05], [-.27, -.20], [-.40, -.29], [-.66, -.38], [-.86, -.52], [-.98, -.75], [-1.05, -1.1], [-1.10, -1.55], [-1.12, -2.1], [-1.10, -2.7], [-1.08, -3.4], [.86, -3.4], [.88, -2.8], [.93, -2.2], [.97, -1.75], [.95, -1.30], [.87, -.90], [.76, -.62], [.58, -.44], [.36, -.32], [.22, -.23], [.17, -.12], [.17, .10]]), cx, cy, h, flip));
  hair(dr, ovals([[-.03, .90, .36, .27, 0], [-.27, .66, .22, .33, .1], [-.29, .33, .17, .27, .1], [.18, .93, .22, .18, -.3], [.30, .79, .10, .13, 0], [-.08, 1.05, .25, .15, 0], [-.10, .6, .22, .3, 0], [-.27, .08, .13, .15, .2]], cx, cy, h, flip), .062 * h, 130, (x, y) => { const X = (x - cx) * flip / h, Y = (y - cy) / h; return !(X > .20 && Y < .74) && !(X > -.14 && Y < .6); }, seed); }); }
// a four-centred arch: half width w, springing at y0 + hs, its point hp above that
function arch(cx, y0, w, hs, hp) { const r = .42 * w, q = [], R = []; for (let i = 0; i < 30; i++) { const a = 58 * Math.PI / 180 * i / 29; q.push([w - r + r * Math.cos(a), r * Math.sin(a)]); } const e = q[29], a = 58 * Math.PI / 180, c = [e[0] - Math.sin(a) * e[0] * .40 + .10 * w, e[1] + Math.cos(a) * e[0] * .40 + .02 * w]; for (let i = 1; i < 60; i++) { const s = i / 59; q.push([(1 - s) ** 2 * e[0] + 2 * s * (1 - s) * c[0], (1 - s) ** 2 * e[1] + 2 * s * (1 - s) * c[1] + s * s * hp]); } for (const [x, y] of q) R.push([cx + x, y + y0 + hs]); const L = q.slice(0, -1).reverse().map(([x, y]) => [cx - x, y + y0 + hs]); return [[cx + w, y0], ...R, ...L, [cx - w, y0]]; }
// eight-pointed stars and crosses on one square lattice of period a, in lines of width w
function girih(dr, a, w, ox, oy) { const n = Math.floor(2 / a) + 3, r = a / 2, ri = r * Math.cos(Math.PI / 4) / Math.cos(Math.PI / 8), q = r * .36; return dr.map(() => { for (let i = -Math.ceil(n / 2); i <= n / 2; i++) for (let j = -Math.ceil(n / 2); j <= n / 2; j++) { const X = ox + i * a, Y = oy + j * a; if (Math.abs(X) > 1.1 || Math.abs(Y) > 1.1) continue; const S = [], O = []; for (let k = 0; k < 16; k++) S.push([X + (k % 2 ? ri : r) * Math.cos(k * Math.PI / 8), Y + (k % 2 ? ri : r) * Math.sin(k * Math.PI / 8)]); dr.line(S, w, true); for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4 + Math.PI / 8; O.push([X + q * Math.cos(t), Y + q * Math.sin(t)]); dr.line([[X + q * Math.cos(t), Y + q * Math.sin(t)], [X + ri * Math.cos(t), Y + ri * Math.sin(t)]], w * .85); } dr.line(O, w * .85, true); } }); }

function make(N, w, h, G, lo) {
  const dr = makeDraw(G), P2 = G * G, X = new Float32Array(P2), Y = new Float32Array(P2), IN = new Float32Array(P2); for (let i = 0; i < P2; i++) { X[i] = ((i % G) + .5) / G * 2 - 1; Y[i] = 1 - (Math.floor(i / G) + .5) / G * 2; IN[i] = Math.hypot(X[i], Y[i]) < .972 ? 1 : 0; }
  const each = (f) => { const o = new Float32Array(P2); for (let i = 0; i < P2; i++) o[i] = f(i); return o; }, up = (a) => each((i) => at(a, F, X[i], Y[i]));
  const soft = (a, s) => { const q = Math.max(.35, s * G / 2), R = Math.ceil(q * 3), k = []; let S = 0; for (let i = -R; i <= R; i++) { k.push(Math.exp(-i * i / (2 * q * q))); S += k[i + R]; } let b = a; for (const st of [1, G]) { const o = new Float32Array(P2); for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const c = st === 1 ? x : y, i = y * G + x; let v = 0; for (let j = -R; j <= R; j++) { const p = c + j < 0 ? -c : c + j >= G ? G - 1 - c : j; v += k[j + R] * b[i + p * st]; } o[i] = v / S; } b = o; } return b; };
  // grow, then shrink: closes the gaps between his legs, so that salt can lie there
  const reach = (a, R, big) => { let b = a; for (const st of [1, G]) { const o = new Float32Array(P2); for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const c = st === 1 ? x : y, i = y * G + x; let v = big ? 0 : 1; for (let j = Math.max(-R, -c); j <= Math.min(R, G - 1 - c); j++) { const q = b[i + j * st]; if (big ? q > v : q < v) v = q; } o[i] = v; } b = o; } return b; };
  const U = {}; for (const n in FIELDS) U[n] = field(...FIELDS[n]);
  const rf = up(field(74, [[0, .6], [8, 1], [16, 1], [24, 1], [32, 1], [40, 1]])), RIP = each((i) => .58 + .92 * Math.exp(-((rf[i] / .45) ** 2))); // the light is not flat: fine ripples, an octave up
  const m1 = standing(dr, 0, -.62, .85), pr = profile(dr, -.06, -.10, .46), wa = waist(dr, .02, 0, .30, 1, 9), wb = waist(dr, -.02, 0, .30, -1, 12);
  const rimOf = (man, q) => { const s = soft(man, q * .5); return each((i) => clamp(s[i] - man[i]) * (1 - man[i])); }, out = (man, i) => 1 - clamp(man[i] * 1.02);
  // the orosi: a double arch, a star lattice above and at the sides, an open door full of light, light on the floor
  const win = (man, { y0 = -.62, w = .355, hs = .86, hp = .33, a = .158, floor = true, z = 1, span = true, dh = [.72, .24] } = {}) => {
    const P = arch(0, y0, w, hs, hp), A = dr.mask(P), Ai = dr.mask(arch(0, y0, w - .022 * z, hs, hp - .016 * z)), dw = w * .66, dA = arch(0, y0, dw, ...dh), door = dr.mask(dA), lat = girih(dr, a, .0074 * z, 0, y0 + hs + .012), edge = dr.stroke(dA, .009 * z), ox = w + .075 * z, top = y0 + hs + hp + .075 * z, f1 = dr.stroke([[-ox, y0], [-ox, top], [ox, top], [ox, y0]], .0085 * z), q = .022 * z, I2 = [[-ox + q, y0], [-ox + q, top - q], [ox - q, top - q], [ox - q, y0]], f2 = dr.stroke(I2, .004 * z);
    const sp = span ? { in: dr.mask(I2), arch: dr.mask(arch(0, y0, w + .012 * z, hs, hp + .01 * z)), lat: girih(dr, a * .5, .0046 * z, 0, y0 + hs + .012) } : null, shadow = floor && man ? soft(each((i) => { const Yg = -1.25 * (Y[i] - y0) + y0, Xg = X[i] - .22 * (y0 - Y[i]); return Math.abs(Xg) < 1 && Math.abs(Yg) < 1 ? at(man, G, Xg, Yg) : 0; }), .004) : null;
    return each((i) => { let D = clamp(Ai[i] - door[i]) * (.10 + 1.15 * lat[i]) + clamp(A[i] - Ai[i]) * 1.6 + edge[i] * 1.2; const glow = .62 + .38 * Math.exp(-(((Y[i] - (y0 + hs * .62)) / (.55 * z)) ** 2 + (X[i] / (.30 * z)) ** 2)); D = D * (1 - door[i]) + door[i] * glow * RIP[i]; D += f1[i] * 1.2 + f2[i] * .9; if (sp && Y[i] > y0) D += clamp(sp.in[i] - sp.arch[i]) * sp.lat[i] * .75;
      if (floor && Y[i] < y0) { const k = clamp((y0 - Y[i]) / (.34 * z)); if (k < 1) D += clamp((dw * (1 + 1.1 * k) - Math.abs(X[i] + .10 * k)) / .02) * Math.exp(-2.3 * k) * (shadow ? 1 - clamp(shadow[i] * 1.1) : 1) * .75 * RIP[i]; } return D * (man ? out(man, i) : 1) * IN[i]; }); };
  const D = {}, KEEP = {}; for (const n in U) { const u = up(U[n]), W = n === 'c8a' || n === 'c4' ? .15 : .13; D[n] = each((i) => (Math.exp(-((u[i] / W) ** 2)) + .004) * IN[i]); } // grains stay where the skin moves less than their weight allows
  D.win_man = win(m1); D.win_empty = win(null); const WK = { y0: -1.05, w: .60, hs: 1.28, hp: .46, a: .22, floor: false, z: 1.35, span: false, dh: [1.27, .34] }; D.waist = win(wa, WK); D.waist2 = win(wb, WK);
  const R = Math.round(.044 * G / 2), shut = reach(reach(m1, R, true), R, false), gap = each((i) => (Y[i] < .05 ? clamp(shut[i] - m1[i]) : 0)), r1 = rimOf(m1, .008), r2 = rimOf(pr, .008), r3 = rimOf(pr, .010);
  for (const [n, man, mk] of [['c12', m1, 'm_'], ['c24', m1, 'm_'], ['c8c', pr, 'p_'], ['c8d', pr, 'p_'], ['c12', pr, 'p_']]) { const u = up(bent(U[n], FIELDS[n][0], man, G, lo)), r = mk === 'm_' ? r1 : r2; D[mk + n] = each((i) => (Math.max(Math.exp(-((u[i] / .14) ** 2)) + .004, mk === 'm_' ? .8 * gap[i] : 0) * out(man, i) + 1.3 * r[i]) * IN[i]); }
  D.p_light = each((i) => ((Math.exp(-((Math.hypot(X[i], Y[i] - .05) / .66) ** 4)) * .9 * RIP[i] + .02) * out(pr, i) + r3[i] * .5) * IN[i]);
  Object.assign(KEEP, { win_man: m1, waist: wa, waist2: wb, m_c12: m1, m_c24: m1, p_c8c: pr, p_c8d: pr, p_c12: pr, p_light: pr });

  // ---------- grains
  const r = rng(11), norm = () => Math.sqrt(-2 * Math.log(1 - r() * .99999)) * Math.cos(TAU2 * r()), names = Object.keys(D), figs = new Uint16Array(names.length * N * 4), size = new Float32Array(N), S = lo ? 2.1 : 1; for (let i = 0; i < N; i++) size[i] = S * clamp(.00178 * Math.exp(.36 * norm()), .0008, .0050);
  const C = .0018 * S, M = Math.ceil(2.2 / C) + 4, nb = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]], idx = new Int32Array(N), order = Int32Array.from({ length: N }, (_, i) => i); for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
  names.forEach((name, f) => {
    const d = D[name], px = new Float32Array(N), py = new Float32Array(N); let sum = 0; for (let i = 0; i < P2; i++) sum += d[i];
    let c = 0, cell = -1; for (let i = 0; i < N; i++) { const v = (i + r()) / N * sum; while (c < v && cell < P2 - 1) c += d[++cell]; const q = Math.max(0, cell); px[i] = ((q % G) + r()) / G * 2 - 1; py[i] = 1 - (Math.floor(q / G) + r()) / G * 2; const e = Math.hypot(px[i], py[i]); if (e > .965) { px[i] *= .965 / e; py[i] *= .965 / e; } }
    // slot j of every state holds neighbouring grains, so the same slot is a short trip: halves by y, by x, by y ...
    for (let i = 0; i < N; i++) idx[i] = i; const split = (a, b, ax) => { if ((b - a) % 2 || b - a < 2) return; const m = (a + b) >> 1, k = ax ? py : px; let lo2 = a, hi = b - 1; while (lo2 < hi) { const p = k[idx[(lo2 + hi) >> 1]]; let i = lo2, j = hi; while (i <= j) { while (k[idx[i]] < p) i++; while (k[idx[j]] > p) j--; if (i <= j) { const t = idx[i]; idx[i++] = idx[j]; idx[j--] = t; } } if (m <= j) hi = j; else if (m >= i) lo2 = i; else break; } split(a, m, 1 - ax); split(m, b, 1 - ax); }; split(0, N, 1);
    // dropped one after the other: a grain on a steep place rolls to its lowest neighbour, never into him
    const H = new Float32Array(M * M), man = KEEP[name], o = f * N * 4; for (let q = 0; q < N; q++) { const s = order[q], g = idx[s]; let x = px[g], y = py[g], i = Math.floor((x + 1.1) / C), j = Math.floor((y + 1.1) / C); for (let it = 0; it < 5; it++) { let best = H[j * M + i], bj = -1; for (let k = 0; k < 8; k++) { const [a, b] = nb[k], e = H[clamp(j + b, 0, M - 1) * M + clamp(i + a, 0, M - 1)] + (k < 4 ? .55 : .75) * C; if (e < best && !(man && at(man, G, x + a * C, y + b * C) > .35)) { best = e; bj = k; } } if (bj < 0) break; i += nb[bj][0]; j += nb[bj][1]; x += nb[bj][0] * C; y += nb[bj][1] * C; }
      const k = j * M + i, e = H[k]; H[k] = e + size[s] * .72; const O = o + s * 4; figs[O] = Math.round((x + 1.1) / 2.2 * 65535); figs[O + 1] = Math.round((y + 1.1) / 2.2 * 65535); figs[O + 2] = clamp(Math.round((e + size[s] * .5) / .1 * 65535), 0, 65535); figs[O + 3] = e > .0004 ? 65535 : 0; }
  });
  const fields = new Float32Array(F * F * Object.keys(U).length); Object.values(U).forEach((u, i) => fields.set(u.map((v) => clamp(v, -4, 4)), i * F * F));
  // what is left of him on the empty skin: a thin dust of salt where the light was, nothing where he stood
  const hole = soft(pr, .004), dust = soft(each((i) => Math.min(D.p_light[i], 1.2) / 1.2), .002), trace = new Uint8Array(P2); for (let i = 0; i < P2; i++) trace[i] = 255 * clamp(dust[i] * (1 - clamp(hole[i] * 1.08)));
  return { w, h, n: N, G, F, figs: Object.fromEntries(names.map((n, i) => [n, { i }])), fieldNames: Object.keys(U), grains: figs, size, fields, trace };
}
return { make };
})();
