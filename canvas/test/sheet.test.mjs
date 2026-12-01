// still.mjs --sheet: where the stills go on the one picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHEET_MAX_W, sheetLayout } from '../tools/lib/sheet.mjs';

test('a sheet fits its width, keeps the aspect and never overlaps a cell', () => {
  for (const [n, w, h, cols] of [[1, 540, 960], [3, 540, 960], [12, 540, 960], [7, 3000, 3000, 7], [5, 100, 50, 2]]) {
    const l = sheetLayout(n, w, h, cols);
    assert.ok(l.width <= SHEET_MAX_W, `${n}: ${l.width}`);
    assert.ok(l.cw <= w);
    assert.ok(Math.abs(l.ch - h * l.cw / w) <= 0.5);
    assert.equal(l.cells.length, n);
    for (const c of l.cells) assert.ok(c.x + l.cw <= l.width && c.y + l.ch + l.label <= l.height);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = l.cells[i], b = l.cells[j];
      assert.ok(Math.abs(a.x - b.x) >= l.cw || Math.abs(a.y - b.y) >= l.ch + l.label, `cells ${i} and ${j} overlap`);
    }
  }
});

test('--cols is respected up to the number of stills', () => {
  assert.equal(new Set(sheetLayout(6, 540, 960, 3).cells.map(c => c.x)).size, 3);
  assert.equal(new Set(sheetLayout(2, 540, 960, 9).cells.map(c => c.x)).size, 2);
  assert.throws(() => sheetLayout(0, 540, 960), RangeError);
});
