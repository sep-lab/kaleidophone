// last.mjs -- what the last gallery already has.
//
// A finished piece's clip is the same every time it is drawn, and drawing them all takes CI the better part of an hour. So the
// gallery's manifest says, for every piece, what its pictures were made from ("from") and what they are ("sha256"), and the
// next gallery takes over whatever would come out the same. Only what is new or has changed is drawn.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const sha256 = data => crypto.createHash('sha256').update(data).digest('hex');

/** One file of the last gallery: from a folder, or from a published site. null when it isn't there or can't be had. */
export async function readLast(last, file) {
  try {
    if (!/^https?:/.test(last)) return fs.readFileSync(path.join(last, file));
    const r = await fetch(new URL(file, last), { cache: 'no-store', signal: AbortSignal.timeout(30_000) });
    return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  } catch { return null; }
}

/** The last manifest as a Map from a piece to its entry. Empty when there is none, or it can't be read. */
export async function lastEntries(last) {
  if (!last) return new Map();
  try { return new Map(JSON.parse(await readLast(last, 'gallery/manifest.json')).map(e => [e.id, e])); } catch { return new Map(); }
}

/** What a piece's pictures are made from, as one number: its page (its code, the library, and a scene's song), its synthetic
 *  song, its gallery entry, the size, and `draw`, which gallery.mjs raises when it makes clips in another way. That the
 *  renderer still draws a frozen piece the same is what its golden frames are for. */
export const madeFrom = parts => sha256(Object.keys(parts).sort().map(k => `${k}:${sha256(Buffer.isBuffer(parts[k]) ? parts[k] : JSON.stringify(parts[k]))}`).join('\n'));

/** Takes a piece's pictures over from the last gallery, if they were made from the same and arrive as they were.
 *  files: { clip, poster, cover? }, paths inside a gallery. All of them or none: true when they are in `out` now. */
export async function keep(last, entry, from, files, out) {
  if (!last || !entry || entry.from !== from || !entry.sha256) return false;
  const got = [];
  for (const [k, file] of Object.entries(files)) {
    const data = await readLast(last, file);
    if (!data || sha256(data) !== entry.sha256[k]) return false;
    got.push([file, data]);
  }
  for (const [file, data] of got) { fs.mkdirSync(path.dirname(path.join(out, file)), { recursive: true }); fs.writeFileSync(path.join(out, file), data); }
  return true;
}
