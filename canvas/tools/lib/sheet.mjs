// sheet.mjs -- many stills as one labelled picture (still.mjs --sheet), so a reviewer, or an
// agent that pays by the image, looks at one file instead of twelve.

export const SHEET_MAX_W = 1600;   // wider sheets are scaled down by image viewers anyway
const PAD = 8, LABEL = 24;

// Where each of `n` stills of w x h goes: `cols` across (default: up to 4), no cell wider than
// the still itself, the whole sheet at most SHEET_MAX_W wide.
export function sheetLayout(n, w, h, cols) {
  if (!(n > 0 && w > 0 && h > 0)) throw new RangeError(`a sheet needs stills (n ${n}, ${w}x${h})`);
  const across = Math.max(1, Math.min(cols ?? 4, n));
  const cw = Math.max(1, Math.min(w, Math.floor((SHEET_MAX_W - PAD * (across + 1)) / across)));
  const ch = Math.max(1, Math.round(h * cw / w));
  const rows = Math.ceil(n / across);
  const cells = Array.from({ length: n }, (_, i) => ({
    x: PAD + (i % across) * (cw + PAD),
    y: PAD + Math.floor(i / across) * (ch + LABEL + PAD),
  }));
  return { width: PAD + across * (cw + PAD), height: PAD + rows * (ch + LABEL + PAD), cw, ch, label: LABEL, cells };
}

// The sheet as a PNG buffer, drawn in a blank page of `browser`. `stills` are {label, png: Buffer}.
export async function drawSheet(browser, stills, w, h, cols) {
  const layout = sheetLayout(stills.length, w, h, cols);
  const page = await browser.newPage();
  try {
    const url = await page.evaluate(async ({ layout, stills }) => {
      const c = document.createElement('canvas');
      c.width = layout.width; c.height = layout.height;
      const g = c.getContext('2d');
      g.fillStyle = '#222'; g.fillRect(0, 0, c.width, c.height);
      g.font = '16px ui-monospace, Menlo, Consolas, monospace'; g.textBaseline = 'middle';
      for (let i = 0; i < stills.length; i++) {
        const img = new Image(); img.src = stills[i].url; await img.decode();
        const { x, y } = layout.cells[i];
        g.drawImage(img, x, y, layout.cw, layout.ch);
        g.fillStyle = '#eee'; g.fillText(stills[i].label, x, y + layout.ch + layout.label / 2, layout.cw);
      }
      return c.toDataURL('image/png');
    }, { layout, stills: stills.map(s => ({ label: s.label, url: `data:image/png;base64,${s.png.toString('base64')}` })) });
    return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
  } finally {
    await page.close();
  }
}
