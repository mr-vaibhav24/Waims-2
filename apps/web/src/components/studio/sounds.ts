'use client';

/*
 * Tiny synthesized sounds (Web Audio, no files, nothing downloaded):
 *  - keyClick: a very soft, short "tick" like a phone keyboard (three variants: key, space/enter, delete)
 *  - penDown/penMove/penUp: a soft continuous pen-on-paper glide while writing
 *  - pageTurn: paper rustle for the flip-book
 * Muted state is remembered per browser. Audio starts only after a user gesture (browser rule).
 */
const KEY = 'waims_sound_muted';
let ctx: AudioContext | null = null;
let lastKey = 0;

export function isMuted(): boolean { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } }
export function setMuted(m: boolean) { try { localStorage.setItem(KEY, m ? '1' : '0'); } catch { /* ignore */ } }

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || isMuted()) return null;
  try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); return ctx; } catch { return null; }
}

function grain(c: AudioContext, seconds: number, shape: (t: number) => number, type: BiquadFilterType, hz: number, gain: number, q = 0.8) {
  const len = Math.max(1, Math.floor(c.sampleRate * seconds));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * shape(i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(c.destination); src.start();
}

/** Soft keyboard tick (phone-keyboard style): ~10 ms, fast decay, very low volume. */
export function keyClick(kind: 'key' | 'space' | 'delete' = 'key') {
  const now = performance.now(); if (now - lastKey < 25) return; lastKey = now;
  const c = audio(); if (!c) return;
  const hz = kind === 'space' ? 1500 : kind === 'delete' ? 2100 : 2800 + Math.random() * 300;
  grain(c, 0.012, (t) => Math.pow(1 - t, 4), 'bandpass', hz, kind === 'key' ? 0.09 : 0.11, 1.4);
  // a tiny low "body" so it feels like a soft tap, not a hiss
  const o = c.createOscillator(), g = c.createGain();
  o.frequency.value = kind === 'space' ? 420 : 560; g.gain.setValueAtTime(0.018, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.03);
  o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + 0.035);
}

/*
 * Pen on paper: one continuous, soft "brushed" texture that follows the pen. Pink-ish noise through
 * gentle filters; loudness glides with pen speed (and a little with pressure), so it sounds like a
 * ball-pen gliding on paper rather than clicks. Very low volume.
 */
let pen: { src: AudioBufferSourceNode; gain: GainNode; band: BiquadFilterNode } | null = null;

function pinkNoise(c: AudioContext, seconds: number): AudioBuffer {
  const len = Math.floor(c.sampleRate * seconds), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526;
    d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
  }
  return buf;
}

export function penDown() {
  const c = audio(); if (!c || pen) return;
  const src = c.createBufferSource(); src.buffer = pinkNoise(c, 2); src.loop = true;
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700;
  const band = c.createBiquadFilter(); band.type = 'peaking'; band.frequency.value = 2200; band.Q.value = 0.7; band.gain.value = 4;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000;
  const gain = c.createGain(); gain.gain.value = 0;
  src.connect(hp).connect(band).connect(lp).connect(gain).connect(c.destination);
  src.start(0, Math.random() * 1.5);
  pen = { src, gain, band };
}

/** distance: px moved since the last event; pressure: 0..1 */
export function penMove(distance: number, pressure = 0.5) {
  if (!pen || !ctx) return;
  const speed = Math.min(1, distance / 9);
  const target = speed < 0.05 ? 0 : 0.008 + speed * 0.03 * (0.7 + pressure * 0.6);
  pen.gain.gain.setTargetAtTime(target, ctx.currentTime, 0.035);
  pen.band.frequency.setTargetAtTime(1800 + speed * 1400, ctx.currentTime, 0.05);
}

export function penUp() {
  if (!pen || !ctx) return;
  const p = pen; pen = null;
  p.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
  p.src.stop(ctx.currentTime + 0.2);
}

/** Paper page turn: a soft rising-then-falling rustle. */
export function pageTurn() {
  const c = audio(); if (!c) return;
  grain(c, 0.42, (t) => Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 1.6) * (0.7 + 0.3 * Math.random()), 'bandpass', 1800, 0.12, 0.6);
}
