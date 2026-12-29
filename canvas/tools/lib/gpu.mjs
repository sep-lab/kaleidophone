// gpu.mjs -- several renders, one graphics chip: the line they stand in.
//
// A page that draws a WebGL piece can keep the whole chip busy by itself. Start enough of them and the
// system takes the chip back (macOS resets a GPU that hasn't answered for a few seconds), and then every
// WebGL page loses its context at once, in every browser. So a page asks here first: at most three draw
// at a time, whoever asked first goes first, and every render of this user on this machine stands in the
// same line, whatever folder or checkout it was started from. A long film is drawn in parts
// (tools/film.mjs), so the others get in after every part. render.mjs draws a picture again on a fresh
// page when the chip is lost all the same.
//
//   KALEIDOPHONE_GPU_SLOTS=1   pages at a time (default 3; 0: no line)
//   KALEIDOPHONE_GPU_FIRST=1   to the head of the line: for something you are waiting for, not for a film
//   KALEIDOPHONE_GPU_LINE=dir  another line (the tests use one of their own)
//
// Only --browser gpu stands in line: SwiftShader draws on the CPU.
//
// The line is a folder of small files. ticket-...: somebody waiting. slot-<k>: somebody drawing. Each
// holds its owner's process id, and one whose owner is gone counts for nothing, so a render that was
// killed leaves nothing to clean up. Whoever looks holds the door (mkdir: it works for one process and
// fails for the others), so two never take the same slot.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const STUCK_MS = 5000; // a look takes a millisecond: a door held this long belongs to nobody
let asked = 0;

const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const drop = file => fs.rmSync(file, { recursive: true, force: true });
const age = file => { try { return Date.now() - fs.statSync(file).mtimeMs; } catch { return 0; } };
// is the owner of this ticket or slot gone? (a file that names nobody yet is being written; one from before the
// machine was last started names somebody else by now)
function gone(file) {
  let pid = 0;
  try { pid = parseInt(fs.readFileSync(file, 'utf8'), 10) || 0; } catch { return true; }
  return pid ? !alive(pid) || age(file) > os.uptime() * 1000 : age(file) > STUCK_MS;
}

export function gpuLine(env = process.env) {
  const n = env.KALEIDOPHONE_GPU_SLOTS === undefined ? 3 : Number(env.KALEIDOPHONE_GPU_SLOTS);
  return {
    dir: env.KALEIDOPHONE_GPU_LINE || path.join(os.tmpdir(), `kaleidophone-gpu-${process.getuid ? process.getuid() : 'line'}`),
    slots: Number.isInteger(n) && n >= 0 ? n : 3,
    first: ['1', 'true', 'yes'].includes(String(env.KALEIDOPHONE_GPU_FIRST || '').toLowerCase()),
  };
}

// Waits for a slot; returns the function that gives it back (harmless to call twice).
//   label   what is being drawn, for the message and for whoever looks into the folder
//   first   to the head of the line (KALEIDOPHONE_GPU_FIRST does it for a whole command)
//   onWait  called once, when it can't start at once
export async function gpuSlot(label = '', { first, onWait, line = gpuLine(), poll = 250 } = {}) {
  if (line.slots === 0) return () => {};
  fs.mkdirSync(line.dir, { recursive: true });
  const note = `${process.pid} ${label}\n`, door = path.join(line.dir, 'door');
  const name = ['ticket', first ?? line.first ? 0 : 1, String(Date.now()).padStart(15, '0'), String(process.pid).padStart(10, '0'), String(asked++).padStart(6, '0')].join('-');
  const ticket = path.join(line.dir, name);
  fs.writeFileSync(ticket, note);
  // one look at the line, with the door held: a slot's file, or null
  const look = () => {
    try { fs.mkdirSync(door); } catch (e) {
      if (e.code === 'ENOENT') fs.mkdirSync(line.dir, { recursive: true }); // the whole folder was tidied away
      else if (age(door) > STUCK_MS) drop(door);
      return null;
    }
    try {
      const here = fs.readdirSync(line.dir).filter(f => /^(ticket|slot)-/.test(f)).filter(f => !gone(path.join(line.dir, f)) || drop(path.join(line.dir, f)));
      const at = here.filter(f => f.startsWith('ticket-')).sort().indexOf(name);
      if (at < 0) { fs.writeFileSync(ticket, note); return null; } // somebody tidied the folder up
      const free = Array.from({ length: line.slots }, (_, k) => `slot-${k}`).filter(f => !here.includes(f));
      if (at >= free.length) return null;
      const slot = path.join(line.dir, free[0]);
      fs.writeFileSync(slot, note);
      return slot;
    } finally { drop(door); }
  };
  try {
    for (let tries = 1; ; tries++) {
      const slot = look();
      if (slot) {
        let given = false;
        return () => { if (!given) { given = true; drop(slot); } };
      }
      if (tries === 3) onWait?.();
      await new Promise(r => setTimeout(r, poll * (1 + Math.random())));
    }
  } finally { drop(ticket); }
}
