// The line for the graphics chip (tools/lib/gpu.mjs): never more than its slots at once, in the order they asked,
// and nobody waits for a process that is gone. Folders and process ids only: no browser, no GPU.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { CANVAS } from './helpers.mjs';
import { gpuSlot, gpuLine } from '../tools/lib/gpu.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-line-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
let n = 0;
const newLine = (slots, over = {}) => ({ dir: path.join(tmp, `line${n++}`), slots, first: false, ...over });
const sleep = ms => new Promise(r => setTimeout(r, ms));

test('gpuLine: three slots in a folder of this user\'s, unless the environment says otherwise', () => {
  const line = gpuLine({});
  assert.equal(line.slots, 3); assert.equal(line.first, false);
  assert.ok(line.dir.startsWith(os.tmpdir()), line.dir);
  assert.deepEqual(gpuLine({ KALEIDOPHONE_GPU_LINE: '/x', KALEIDOPHONE_GPU_SLOTS: '1', KALEIDOPHONE_GPU_FIRST: '1' }), { dir: '/x', slots: 1, first: true });
  for (const v of ['', 'many', '-1', '1.5']) assert.ok([0, 3].includes(gpuLine({ KALEIDOPHONE_GPU_SLOTS: v }).slots), v);
});

test('never more at once than there are slots, first come first served, and nothing left behind', async () => {
  const line = newLine(2), order = []; let now = 0, most = 0;
  await Promise.all(Array.from({ length: 6 }, async (_, k) => {
    const back = await gpuSlot(`job ${k}`, { line, poll: 5 });
    order.push(k); most = Math.max(most, ++now);
    await sleep(40); now--; back(); back();                            // giving it back twice does no harm
  }));
  assert.equal(most, 2);
  assert.deepEqual(order.slice(0, 2), [0, 1]); assert.deepEqual([...order].sort(), [0, 1, 2, 3, 4, 5]);
  assert.ok(order.indexOf(5) >= 3, `the last to ask was not among the first (${order})`);
  assert.deepEqual(fs.readdirSync(line.dir), []);
});

test('first: a still goes ahead of the films that wait', async () => {
  const line = newLine(1), order = [], back = await gpuSlot('film', { line, poll: 5 });
  const wait = [['film part', false], ['still', true]].map(async ([name, first]) => { const b = await gpuSlot(name, { line, poll: 5, first }); order.push(name); b(); });
  await sleep(40); back(); await Promise.all(wait);
  assert.deepEqual(order, ['still', 'film part']);
});

test('whoever waits is told once; without a line nobody waits', async () => {
  const line = newLine(1), back = await gpuSlot('a', { line, poll: 5 }); let told = 0;
  const other = gpuSlot('b', { line, poll: 5, onWait: () => told++ });
  await sleep(120); assert.equal(told, 1); back(); (await other)();
  assert.equal(told, 1);
  const none = newLine(0); (await gpuSlot('c', { line: none }))(); assert.ok(!fs.existsSync(none.dir));
});

test('a render that was killed holds nothing: its slot and its ticket count for nobody', async () => {
  const line = newLine(1);
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    import { gpuSlot } from ${JSON.stringify(path.join(CANVAS, 'tools', 'lib', 'gpu.mjs'))};
    const line = ${JSON.stringify(line)}; await gpuSlot('film', { line, poll: 5 }); gpuSlot('its next part', { line, poll: 5 }); console.log('in'); setInterval(() => {}, 1000);`], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => child.stdout.once('data', r));
  let mine = null; const wait = gpuSlot('mine', { line, poll: 5 }).then(b => { mine = b; });
  await sleep(100); assert.equal(mine, null, 'somebody alive holds the only slot');
  child.kill('SIGKILL'); await new Promise(r => child.once('close', r));
  await wait; assert.ok(mine); mine();
  assert.deepEqual(fs.readdirSync(line.dir), []);
});

test('while somebody else looks, nobody takes a slot: the door is what keeps two from taking the same one', async () => {
  const line = newLine(1), door = path.join(line.dir, 'door'); fs.mkdirSync(door, { recursive: true });
  let mine = null; const wait = gpuSlot('a', { line, poll: 5 }).then(b => { mine = b; });
  await sleep(150); assert.equal(mine, null, 'it went past a shut door');
  fs.rmdirSync(door); await wait; mine();
  assert.deepEqual(fs.readdirSync(line.dir), []);
});

// what waits for ever must fail, not hang: wait three seconds, then clear the way by hand
async function within(wait, clear) { let back = null; const done = wait.then(b => { back = b; }); await Promise.race([done, new Promise(r => setTimeout(r, 3000).unref())]); const inTime = !!back; clear(); await done; back(); return inTime; }

test('the line outlives a tidy-up: its folder may go while somebody waits', async () => {
  const line = newLine(1), back = await gpuSlot('a', { line, poll: 5 }), wait = gpuSlot('b', { line, poll: 5 });
  await sleep(40); fs.rmSync(line.dir, { recursive: true }); back();
  assert.ok(await within(wait, () => fs.mkdirSync(line.dir, { recursive: true })), 'every slot is free, and it waits for ever');
  assert.deepEqual(fs.readdirSync(line.dir), []);
});

test('a slot from before the machine was started is nobody\'s, though its number is in use again', async () => {
  const line = newLine(1), slot = path.join(line.dir, 'slot-0'), old = new Date(Date.now() - os.uptime() * 1000 - 60000);
  fs.mkdirSync(line.dir, { recursive: true }); fs.writeFileSync(slot, `${process.pid} a film\n`); fs.utimesSync(slot, old, old);
  assert.ok(await within(gpuSlot('a', { line, poll: 5 }), () => fs.rmSync(slot, { force: true })), 'it waits for a render of another day');
  assert.deepEqual(fs.readdirSync(line.dir), []);
});

test('a door left shut by a crash opens again', async () => {
  const line = newLine(1); fs.mkdirSync(path.join(line.dir, 'door'), { recursive: true });
  const old = new Date(Date.now() - 60000); fs.utimesSync(path.join(line.dir, 'door'), old, old);
  (await gpuSlot('a', { line, poll: 5 }))();
  assert.deepEqual(fs.readdirSync(line.dir), []);
});
