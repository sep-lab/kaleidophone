'use strict';
/* ============================================================================
   kaleidophone canvas lib -- letters.js
   Any word as points: for things that gather into letters. Needs: core.js

     const w = letterPoints('پخش', { family: 'Vazirmatn', weight: 900, box: [780, 372] });
     w.points   [[x, y], ...] round the middle of the box, none nearer to another than w.apart
     w.rtl      true when the word is written from right to left: which end to begin at
     w.lines    how a longer name was broken

   The word is written on a 2D canvas, so the browser joins Persian and Arabic
   letters and turns them round; then points are thrown at it until none fits
   any more (dart throwing), which is what even fluff, sand or a crowd needs. A
   font has to be loaded before (await document.fonts.load(...)).
   ============================================================================ */
// a word in as many lines as let it stand biggest in the box
function letterLayout(text, { family, weight = 900, box = [780, 372], gap = 34, most = 4 }) {
  const g = document.createElement('canvas').getContext('2d'), words = text.trim().split(/\s+/); g.font = `${weight} 200px ${family}`;
  const measure = lines => {
    const m = lines.map(l => g.measureText(l)), wide = Math.max(1, ...m.map(x => x.actualBoundingBoxLeft + x.actualBoundingBoxRight)), at = []; let y = 0;
    for (const x of m) { y += x.actualBoundingBoxAscent; at.push(y); y += x.actualBoundingBoxDescent + gap; }
    return { lines, m, at, tall: y - gap, k: Math.min(box[0] / wide, box[1] / Math.max(1, y - gap), 3.2) };
  };
  let best = null;
  const split = (from, lines) => {
    if (from === words.length) { const l = measure(lines); if (!best || l.k > best.k * 1.06) best = l; return; }
    if (lines.length < most) for (let to = from + 1; to <= words.length; to++) split(to, [...lines, words.slice(from, to).join(' ')]);
  };
  split(0, []); return best;
}
const letterRtl = text => /[\u0590-\u08ff\ufb1d-\ufefc]/.test(text);
// points in the marked cells of a w by h picture, at least `apart` from each other, in the order they were thrown
function throwDarts(marked, w, h, apart, seed = 5) {
  const r = mulberry32(seed), inside = []; for (let i = 0; i < w * h; i++) if (marked[i]) inside.push(i);
  for (let i = inside.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), a = inside[i]; inside[i] = inside[j]; inside[j] = a; }
  const cols = Math.ceil(w / apart) + 3, grid = new Map(), keep = [];
  for (const i of inside) {
    const x = i % w + r(), y = Math.floor(i / w) + r(), cx = Math.floor(x / apart) + 1, cy = Math.floor(y / apart) + 1; let free = true;
    for (let k = -1; k <= 1 && free; k++) for (let l = -1; l <= 1 && free; l++) for (const a of grid.get((cy + k) * cols + cx + l) || []) if ((x - a[0]) ** 2 + (y - a[1]) ** 2 < apart * apart) { free = false; break; }
    if (!free) continue;
    const c = cy * cols + cx, p = [x, y]; keep.push(p); if (grid.has(c)) grid.get(c).push(p); else grid.set(c, [p]);
  }
  return keep;
}
// how far apart, so that an area gets as many points as fit at `apart`, but not more than `most` nor many fewer than `least`
function dartSpacing(area, apart, least, most) {
  const n = 0.7 * area / (apart * apart);   // what darts come to when no more fit (measured)
  return n > most ? apart * Math.sqrt(n / most) : n < least ? apart * Math.max(0.6, Math.sqrt(n / least)) : apart;
}
function letterPoints(text, { family = 'sans-serif', weight = 900, box = [780, 372], apart = 9.3, least = 260, most = 1150, seed = 5 } = {}) {
  const l = letterLayout(text, { family, weight, box }), c = document.createElement('canvas'), w = c.width = Math.ceil(box[0] + 40), h = c.height = Math.ceil(l.tall * l.k + 60);
  const g = c.getContext('2d', { willReadFrequently: true }); g.font = `${weight} ${200 * l.k}px ${family}`; g.fillStyle = '#fff';
  l.lines.forEach((line, i) => { const m = l.m[i], wide = (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) * l.k; g.fillText(line, w / 2 - wide / 2 + m.actualBoundingBoxLeft * l.k, 30 + l.at[i] * l.k); });
  const d = g.getImageData(0, 0, w, h).data, marked = new Uint8Array(w * h); let area = 0; for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 127) { marked[i] = 1; area++; }
  const rad = dartSpacing(area, apart, least, most);
  return { points: throwDarts(marked, w, h, rad, seed).map(([x, y]) => [x - w / 2, y - h / 2]), apart: rad, rtl: letterRtl(text), lines: l.lines, height: h - 60 };
}
