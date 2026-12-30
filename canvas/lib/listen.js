'use strict';
/* ============================================================================
   kaleidophone canvas lib -- listen.js
   A piece that listens. A microphone or a finger becomes what a song pack is for
   a render: how loud it was at any moment, and a list of hits, here the words.
   Needs: core.js

     const ear = new Ear();
     ear.hear(t, rms);        // once a picture: the time, and the loudness of the last few hundredths of a second
     ear.voice(t)             // 0 to 1, how loud it was at t, up to five seconds back
     ear.words                // [[t, strength], ...], the same form as song.kick
     ear.shout                // when somebody shouted, or Infinity

   So the contract holds: a picture is a function of the time and of what was
   heard, and the piece that draws a song's words draws yours. The score is only
   written while you speak (docs/TECHNIQUES.md, "The score can be written live").

   The sound itself is looked at in the moment and thrown away. Nothing is kept,
   nothing leaves the page: a piece makes no request, and this file has none.

   "Loud" is relative. What the room does most of the time is quiet, and how
   loud this voice usually speaks is learned while it speaks; a word is a rise
   out of the quiet, a shout is well over the usual. That works for a whisper
   next to the microphone and for a room full of people.
   ============================================================================ */
class Ear {
  constructor() { this.floor = 0.2; this.speech = 0.62; this.line = new Float32Array(512); this.forget(); }
  forget() { this.words = []; this.shout = Infinity; this.level = this.low = this.top = this.loudFor = this.spoken = 0; this.falling = true; this.last = -9; this.at = -1; this.t = null; this.line.fill(0); return this; }
  // gives the word that has just begun, [t, strength], or null
  hear(t, rms) {
    const raw = clamp((20 * Math.log10(rms + 1e-6) + 58) / 46), dt = clamp(this.t === null ? 0.016 : t - this.t, 0.001, 0.1), soon = tau => 1 - Math.exp(-dt / tau); this.t = t;
    this.floor += soon(raw < this.floor ? 0.15 : 9) * (raw - this.floor); if (raw > this.floor + 0.16) this.speech += soon(0.9) * (raw - this.speech);
    const top = Math.max(this.floor + 0.34, this.speech + 0.16), x = clamp((raw - this.floor - 0.05) / (top - this.floor - 0.05));
    this.level += soon(x > this.level ? 0.018 : 0.10) * (x - this.level); if (this.level > 0.3) this.spoken += dt;
    const n = this.line.length, to = Math.floor(t * 100); for (let i = Math.max(this.at + 1, to - n + 1, 0); i <= to; i++) this.line[i % n] = this.level; this.at = Math.max(this.at, to);
    // a shout: well over how this voice has been speaking, or loud whoever speaks; for more than a tenth of a second
    this.loudFor = raw > 0.93 || (this.words.length > 2 && raw > this.speech + 0.13 && raw > this.floor + 0.36) ? this.loudFor + dt : 0; if (this.loudFor > 0.12 && this.shout === Infinity) this.shout = t;
    // a word is a rise; before the next one it has to have fallen, a little at least, or it is the same word
    if (!this.falling) { this.top = Math.max(this.top, this.level); if (this.level < this.top - 0.14) { this.falling = true; this.low = this.level; } return null; }
    this.low = Math.min(this.low, this.level);
    if (this.level < this.low + 0.16 || this.level < 0.24 || t - this.last < 0.14) return null;
    this.falling = false; this.top = this.level; this.last = t; const w = [t, clamp(0.2 + 0.75 * x + 0.4 * (raw - this.floor), 0.4, 1.35)]; this.words.push(w); return w;
  }
  voice(t) {
    const n = this.line.length, x = t * 100, i = Math.floor(x); if (this.at < 0 || i < 0 || i < this.at - n + 2) return 0;
    if (i >= this.at) return this.line[this.at % n]; return lerp(this.line[i % n], this.line[(i + 1) % n], x - i);
  }
}
// A finger speaks too: the loudness of somebody who has been held for `u` seconds. Four words a second, each louder than
// the last, and after `until` seconds a shout. Below 0 (nobody is held) it is the quiet of a room.
const fingerVoice = (u, until = 2.6) => (u < 0 ? 0.0015 : 0.02 + (0.05 + 0.09 * Math.min(u / until, 1)) * Math.exp(-((((u * 3.6) % 1 - 0.3) / 0.2) ** 2)) + (u > until ? 0.5 : 0));
// Opens the microphone (the browser asks the person first; call it from a click). rms() is how loud it is now, close() lets go
async function openMicrophone(context) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
  const from = context.createMediaStreamSource(stream), look = context.createAnalyser(); look.fftSize = 1024; from.connect(look);
  const now = new Float32Array(look.fftSize), recent = Math.min(now.length, Math.round(context.sampleRate * 0.016));
  return { rms() { look.getFloatTimeDomainData(now); let s = 0; for (let i = now.length - recent; i < now.length; i++) s += now[i] * now[i]; return Math.sqrt(s / recent); }, close() { from.disconnect(); for (const t of stream.getTracks()) t.stop(); } };
}
