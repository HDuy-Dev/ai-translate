// Synthesises the promo soundtrack (music + sound effects) into public/soundtrack.wav.
// Everything is generated here, so there is no music licence to worry about.
// Times are in video frames (30 fps) and mirror src/Main.tsx and the scenes: keep them in step when timing changes.
import { writeFileSync } from "node:fs";
import { readFileSync } from "node:fs";
import assert from "node:assert";

const SR = 44100, FPS = 30, BEAT = 0.5; // 120 BPM: one beat = 15 frames, so every scene cut lands on a beat
// MAIN_FRAMES from src/Main.tsx, e.g. "105 + 210 + ... - 5 * 15"
const TOTAL_FRAMES = Function(`return ${readFileSync(new URL("src/Main.tsx", import.meta.url), "utf8").match(/MAIN_FRAMES = ([\d +*-]+);/)[1]}`)();
const LEN = Math.ceil((TOTAL_FRAMES / FPS) * SR);
const sec = (frame) => frame / FPS;
// Scene starts (frames): each scene begins 15 frames before the previous one ends (transition overlap).
const S = { hook: 0, select: 90, video: 285, langs: 450, rewrite: 555, review: 750, sync: 885, free: 1035, outro: 1140 };
const DROP = sec(S.select), OUTRO = sec(S.outro);

let seed = 7;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const noise = () => rnd() * 2 - 1;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const TAU = Math.PI * 2;

// Buses (mono, panned at the end) ------------------------------------------------
const bus = () => new Float32Array(LEN);
const drums = bus(), bass = bus(), padL = bus(), padR = bus(), lead = bus(), sfx = bus(), verb = bus();
const duck = new Float32Array(LEN).fill(1); // kick sidechain on bass and pads

// Writes fn(t) for t in [0, dur) seconds starting at `at` seconds into buffer `b`.
function add(b, at, dur, fn, gain = 1) {
  const i0 = Math.max(0, Math.round(at * SR)), n = Math.min(Math.round(dur * SR), LEN - i0);
  for (let i = 0; i < n; i++) b[i0 + i] += fn(i / SR) * gain;
}
const lp = (fc) => { const a = 1 - Math.exp((-TAU * fc) / SR); let y = 0; return (x) => (y += a * (x - y)); };
const hp = (fc) => { const l = lp(fc); return (x) => x - l(x); };

// Instruments ---------------------------------------------------------------------
function kick(at, g = 1) {
  let ph = 0;
  add(drums, at, 0.5, (t) => { ph += (TAU * (45 + 90 * Math.exp(-t * 28))) / SR; return Math.sin(ph) * Math.exp(-t * 7) + (t < 0.004 ? noise() * 0.3 : 0); }, 0.9 * g);
  const i0 = Math.round(at * SR);
  for (let i = 0; i < 0.3 * SR && i0 + i < LEN; i++) duck[i0 + i] = Math.min(duck[i0 + i], 1 - 0.65 * Math.exp(-(i / SR) * 9));
}
function clap(at, g = 1) {
  const h = hp(900), l = lp(5000);
  add(drums, at, 0.3, (t) => l(h(noise())) * (Math.exp(-t * 18) + (t > 0.012 ? 0.6 * Math.exp(-(t - 0.012) * 60) : 0)), 0.55 * g);
  const h2 = hp(1200);
  add(verb, at, 0.3, (t) => h2(noise()) * Math.exp(-t * 14), 0.15 * g);
}
function hat(at, open, g = 1) { const h = hp(7000); add(drums, at, open ? 0.2 : 0.06, (t) => h(noise()) * Math.exp(-t * (open ? 22 : 70)), (open ? 0.16 : 0.12) * g); }
function crash(at, g = 1) { const h = hp(4500); add(drums, at, 2.2, (t) => h(noise()) * Math.exp(-t * 2.2), 0.28 * g); add(verb, at, 1.5, (t) => noise() * Math.exp(-t * 3), 0.05 * g); }
function boom(at, g = 1) { let ph = 0; add(drums, at, 1.2, (t) => { ph += (TAU * (38 + 60 * Math.exp(-t * 12))) / SR; return Math.sin(ph) * Math.exp(-t * 3.5); }, 0.8 * g); }

function saw(f, t) { const x = (f * t) % 1; return 2 * x - 1; }
function padChord(at, dur, notes, cutoff = 1900, g = 1) {
  notes.forEach((m, k) => {
    [-1, 1].forEach((side) => {
      const f = hz(m) * 2 ** ((side * (6 + k)) / 1200), l1 = lp(cutoff), l2 = lp(cutoff);
      const env = (t) => Math.min(1, t / 0.25) * Math.min(1, (dur - t) / 0.35);
      const fn = (t) => l2(l1(saw(f, t) + 0.5 * saw(f * 1.003, t + 0.1))) * env(t);
      add(side < 0 ? padL : padR, at, dur, fn, 0.045 * g);
    });
  });
}
function bassNote(at, m, dur = 0.24, g = 1) {
  const l1 = lp(420), l2 = lp(700), f = hz(m);
  add(bass, at, dur, (t) => l2(l1(saw(f, t) * 0.6 + Math.sin(TAU * f * t))) * Math.min(1, t / 0.005) * Math.exp(-t * 4) * Math.min(1, (dur - t) / 0.01), 0.55 * g);
}
function pluck(at, m, g = 1, b = lead) {
  const f = hz(m), l = lp(3200);
  const fn = (t) => l(Math.sign(Math.sin(TAU * f * t)) * 0.4 + Math.sin(TAU * f * t)) * Math.exp(-t * 9) * Math.min(1, t / 0.003);
  add(b, at, 0.5, fn, 0.16 * g);
  add(verb, at, 0.5, fn, 0.05 * g);
}
function bell(at, m, g = 1) {
  const f = hz(m), fn = (t) => [[1, 1, 3], [2.0, 0.5, 5], [3.01, 0.28, 8], [4.2, 0.15, 12]].reduce((s, [r, a, d]) => s + a * Math.sin(TAU * f * r * t) * Math.exp(-t * d), 0) * Math.min(1, t / 0.002);
  add(sfx, at, 1.4, fn, 0.22 * g);
  add(verb, at, 1.4, fn, 0.12 * g);
}

// Sound effects ------------------------------------------------------------------
function pop(at, m = 79, g = 1) { let ph = 0; const f0 = hz(m); add(sfx, at, 0.12, (t) => { ph += (TAU * f0 * (1 + 0.6 * Math.min(1, t / 0.04))) / SR; return Math.sin(ph) * Math.exp(-t * 38); }, 0.32 * g); }
function whoosh(at, dur = 0.55, g = 1) {
  let y1 = 0, y2 = 0;
  add(sfx, at, dur, (t) => {
    const p = t / dur, fc = 300 + 5000 * Math.sin(Math.PI * p) ** 2, a = 1 - Math.exp((-TAU * fc) / SR);
    y1 += a * (noise() - y1); y2 += a * (y1 - y2);
    return (y1 - y2 * 0.6) * Math.sin(Math.PI * p) ** 2;
  }, 0.55 * g);
}
function key(at, g = 1) { const h = hp(2500); const v = 0.7 + 0.3 * rnd(); add(sfx, at, 0.03, (t) => (h(noise()) + 0.5 * Math.sin(TAU * 2600 * t)) * Math.exp(-t * 180), 0.22 * g * v); }
function click(at, g = 1) { [0, 0.07].forEach((d, k) => add(sfx, at + d, 0.04, (t) => (noise() * 0.5 + Math.sin(TAU * (k ? 1900 : 1500) * t)) * Math.exp(-t * 120), 0.3 * g)); }
function rise(at, dur, g = 1) {
  let y = 0, ph = 0;
  add(sfx, at, dur, (t) => {
    const p = t / dur, a = 1 - Math.exp((-TAU * (200 + 7000 * p * p)) / SR);
    y += a * (noise() - y); ph += (TAU * (220 + 660 * p * p)) / SR;
    return (y * 0.8 + Math.sin(ph) * 0.12) * p * p;
  }, 0.4 * g);
}
function sweep(at, dur, g = 1) { let ph = 0; add(sfx, at, dur, (t) => { ph += (TAU * (500 + 500 * (t / dur))) / SR; return Math.sin(ph) * Math.sin((Math.PI * t) / dur) * 0.5; }, 0.08 * g); }

// Music --------------------------------------------------------------------------
// Am - F - C - G, one chord per bar (2 s) from the drop; the outro lands on C.
const PROG = [
  { pad: [57, 60, 64, 67], root: 45, arp: [69, 72, 76, 79] },
  { pad: [53, 57, 60, 64], root: 41, arp: [65, 69, 72, 76] },
  { pad: [55, 60, 64, 67], root: 36, arp: [67, 72, 76, 79] },
  { pad: [55, 59, 62, 67], root: 43, arp: [67, 71, 74, 79] },
];
// Intro: filtered Am pad opening up, ticking hats, a riser into the drop.
padChord(0, DROP + 0.2, [57, 60, 64, 71], 700, 1.1);
for (let t = 1.5; t < DROP; t += BEAT / 2) hat(t, false, 0.4 + 0.4 * (t / DROP));
rise(0.6, DROP - 0.6);
// Groove: drop until the outro.
for (let bar = 0; DROP + bar * 2 < OUTRO; bar++) {
  const t0 = DROP + bar * 2, c = PROG[bar % 4], end = Math.min(t0 + 2, OUTRO);
  padChord(t0, end - t0 + 0.05, c.pad);
  for (let b = 0; b < 4 && t0 + b * BEAT < OUTRO; b++) {
    const tb = t0 + b * BEAT;
    kick(tb);
    if (b % 2) clap(tb);
    hat(tb + BEAT / 2, true); hat(tb, false, 0.6);
    bassNote(tb, c.root); bassNote(tb + BEAT / 2, c.root + (b === 3 ? 12 : 0));
  }
  // Arpeggio joins at the Rewrite scene.
  if (t0 + 0.01 >= sec(S.rewrite) - 0.6) for (let s = 0; s < 16 && t0 + s * 0.125 < OUTRO; s++) pluck(t0 + s * 0.125, c.arp[[0, 1, 2, 3, 2, 1, 2, 3][s % 8]], s % 4 === 0 ? 1 : 0.7);
}
// Outro: drums stop, a big C chord rings out.
crash(OUTRO); boom(OUTRO); kick(OUTRO, 1.2);
padChord(OUTRO, sec(TOTAL_FRAMES) - OUTRO, [48, 55, 60, 64, 67, 74], 2400, 1.3);
bassNote(OUTRO, 36, 3.5, 1.2);
[72, 76, 79, 84].forEach((m, i) => pluck(OUTRO + 0.1 + i * 0.18, m, 0.9));

// Sound effects on the picture (frames from each scene's start) ---------------
const at = (scene, f) => sec(S[scene] + f);
crash(DROP, 0.8); boom(DROP, 0.7);
[S.select, S.langs, S.rewrite, S.review, S.sync, S.free, S.outro].forEach((f) => whoosh(sec(f) - 0.2));
// Hook: floating phrases pop in on a rising scale, headlines land.
[0, 5, 10, 15, 20, 25, 30].forEach((d, i) => pop(at("hook", d), [72, 74, 76, 79, 81, 84, 86][i], 0.75));
kick(at("hook", 8), 0.7); kick(at("hook", 30), 0.9);
// Select: drag, the card pops, the answer chimes.
sweep(at("select", 34), sec(36));
pop(at("select", 74), 79, 1.1);
bell(at("select", 88), 88);
// The card flips through 5 more target languages (FLIP_AT / FLIP_EVERY in Select.tsx).
for (let i = 0; i < 5; i++) pop(at("select", 110 + i * 18), [81, 83, 86, 88, 91][i], 0.7);
// Video: pointer rests on a subtitle word, the video pauses, the card pops (PAUSE_AT / CARD_AT in Video.tsx).
click(at("video", 88)); pop(at("video", 94), 79, 1.1); bell(at("video", 108), 88); pluck(at("video", 128), 84, 0.8, sfx);
// Langs: 16 tiles in a quick pentatonic run (TILE_AT / TILE_EVERY), then the highlight hops.
for (let i = 0; i < 16; i++) pluck(at("langs", 16 + i * 3), [72, 74, 76, 79, 81][i % 5] + 12 * Math.floor(i / 5) - 12, 0.6, sfx);
[68, 80, 92, 104].forEach((f, i) => pop(at("langs", f), [79, 84, 81, 86][i], 0.8));
// Rewrite: typing, the button, two results.
const typed = 33; // characters in INPUT
for (let i = 0; i < typed; i++) key(at("rewrite", 24 + (i * 42) / typed));
click(at("rewrite", 74));
pop(at("rewrite", 96), 76); pop(at("rewrite", 106), 81);
bell(at("rewrite", 120), 84, 0.6);
// Review: six word taps, then the win chime.
[30, 42, 54, 66, 78, 90].forEach((f, i) => pop(at("review", f), [72, 74, 76, 79, 81, 84][i], 0.7));
bell(at("review", 102), 88, 0.9); click(at("review", 126));
// Sync: each row lands on the next note, then the devices.
[26, 40, 54, 68, 82].forEach((f, i) => pluck(at("sync", f), [84, 86, 88, 91, 93][i], 1, sfx));
[100, 106, 112].forEach((f, i) => pop(at("sync", f), [79, 83, 86][i], 0.8));
// Free: title hit and three cards.
[14, 22, 30].forEach((f, i) => pop(at("free", f), [76, 79, 84][i]));
// Outro: CTA chime.
bell(at("outro", 30), 84, 0.9); bell(at("outro", 30) + 0.12, 91, 0.6);

// Reverb (Freeverb-style combs + allpasses), mix and write ----------------------
function reverb(input, offset) {
  const out = new Float32Array(LEN);
  for (const d0 of [1116, 1188, 1277, 1356, 1422, 1491]) {
    const d = d0 + offset, buf = new Float32Array(d); let idx = 0, filt = 0;
    for (let i = 0; i < LEN; i++) { const y = buf[idx]; filt = y * 0.6 + filt * 0.4; buf[idx] = input[i] + filt * 0.84; idx = (idx + 1) % d; out[i] += y; }
  }
  for (const d0 of [556, 441, 341]) {
    const d = d0 + offset, buf = new Float32Array(d); let idx = 0;
    for (let i = 0; i < LEN; i++) { const b = buf[idx], y = -out[i] + b; buf[idx] = out[i] + b * 0.5; idx = (idx + 1) % d; out[i] = y; }
  }
  return out;
}
const vL = reverb(verb, 0), vR = reverb(verb, 23);
// Dotted-eighth echo on the lead, ping-ponged.
const D = Math.round(0.375 * SR), eL = new Float32Array(LEN), eR = new Float32Array(LEN);
for (let i = D; i < LEN; i++) { eL[i] = 0.35 * (lead[i - D] + eR[i - D]); eR[i] = 0.35 * eL[i - D]; }

const L = new Float32Array(LEN), R = new Float32Array(LEN);
const fadeOut = (i) => Math.min(1, (LEN - i) / (1.2 * SR));
for (let i = 0; i < LEN; i++) {
  const music = drums[i] + duck[i] * (bass[i] + 0.5 * (padL[i] + padR[i])) + lead[i];
  L[i] = (music + duck[i] * padL[i] * 0.5 + eL[i] * 0.8 + 0.12 * vL[i] + sfx[i]) * fadeOut(i);
  R[i] = (music + duck[i] * padR[i] * 0.5 + eR[i] * 0.8 + 0.12 * vR[i] + sfx[i]) * fadeOut(i);
}
// Gentle soft clip (only the loudest transients bend), then normalise to -1 dBFS; render.sh sets the final loudness.
let raw = 0;
for (let i = 0; i < LEN; i++) raw = Math.max(raw, Math.abs(L[i]), Math.abs(R[i]));
const k = Math.tanh(1.4);
let peak = 0;
for (let i = 0; i < LEN; i++) { L[i] = Math.tanh((L[i] / raw) * 1.4) / k; R[i] = Math.tanh((R[i] / raw) * 1.4) / k; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const norm = 0.89 / peak;
console.log(`mix peak before limiting: ${raw.toFixed(2)}`);
const wav = Buffer.alloc(44 + LEN * 4);
wav.write("RIFF", 0); wav.writeUInt32LE(36 + LEN * 4, 4); wav.write("WAVEfmt ", 8);
wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34);
wav.write("data", 36); wav.writeUInt32LE(LEN * 4, 40);
for (let i = 0; i < LEN; i++) { wav.writeInt16LE(Math.round(L[i] * norm * 32767), 44 + i * 4); wav.writeInt16LE(Math.round(R[i] * norm * 32767), 46 + i * 4); }

assert(Number.isFinite(norm) && peak > 0.05, "soundtrack is silent or broken");
assert.equal(TOTAL_FRAMES, S.outro + 120, "scene starts in sound.mjs are out of step with src/Main.tsx");
writeFileSync(process.argv[2] || "public/soundtrack-raw.wav", wav);
console.log(`soundtrack: ${(LEN / SR).toFixed(2)} s, peak ${peak.toFixed(2)}`);
