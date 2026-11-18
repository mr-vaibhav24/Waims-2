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
 * Pen on paper (ball-pen): a dry, soft friction texture that follows the pen.
 *  - friction: noise through a band around 3 kHz (paper fibres) + a little low "body"
 *  - paper grain: a slow random modulator wobbles the level, so it never sounds like hiss
 *  - touch-down: a tiny soft tap when the pen meets the paper
 *  - turns: a faint tick on sharp direction changes (letters have corners)
 * Loudness glides with speed and pressure; silent when the pen stops. Very low volume.
 */
let pen: { src: AudioBufferSourceNode; grain: AudioBufferSourceNode; gain: GainNode; band: BiquadFilterNode } | null = null;
let lastAngle: number | null = null;
let lastTick = 0;

function noiseBuffer(c: AudioContext, seconds: number, colour: 'white' | 'pink' | 'slow'): AudioBuffer {
  const len = Math.floor(c.sampleRate * seconds), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, v = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (colour === 'white') d[i] = w;
    else if (colour === 'pink') { b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
    else { if (i % 700 === 0) v = Math.random(); d[i] = v; } // stepped random, smoothed later: paper grain
  }
  return buf;
}

function tap(c: AudioContext, hz: number, level: number, ms: number) {
  const src = c.createBufferSource(); src.buffer = noiseBuffer(c, ms / 1000, 'white');
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = 1.6;
  const g = c.createGain(); const t = c.currentTime;
  g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  src.connect(f).connect(g).connect(c.destination); src.start();
}

export function penDown() {
  const c = audio(); if (!c || pen) return;
  lastAngle = null;
  tap(c, 1800, 0.035, 18); // touch-down
  const src = c.createBufferSource(); src.buffer = noiseBuffer(c, 2, 'pink'); src.loop = true;
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
  const band = c.createBiquadFilter(); band.type = 'peaking'; band.frequency.value = 3000; band.Q.value = 1.1; band.gain.value = 6;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
  const gain = c.createGain(); gain.gain.value = 0;
  // paper grain: slow random modulator on a second gain stage (±35%)
  const grain = c.createBufferSource(); grain.buffer = noiseBuffer(c, 1.3, 'slow'); grain.loop = true;
  const smooth = c.createBiquadFilter(); smooth.type = 'lowpass'; smooth.frequency.value = 40;
  const depth = c.createGain(); depth.gain.value = 0.35;
  const texture = c.createGain(); texture.gain.value = 0.65;
  grain.connect(smooth).connect(depth).connect(texture.gain);
  src.connect(hp).connect(band).connect(lp).connect(texture).connect(gain).connect(c.destination);
  src.start(0, Math.random() * 1.5); grain.start();
  pen = { src, grain, gain, band };
}

/** dx, dy: pen movement since the last event (px); pressure 0..1 */
export function penMove(dx: number, dy: number, pressure = 0.5) {
  if (!pen || !ctx) return;
  const dist = Math.hypot(dx, dy);
  const speed = Math.min(1, dist / 8);
  const target = speed < 0.06 ? 0 : (0.006 + speed * 0.022) * (0.75 + pressure * 0.5);
  pen.gain.gain.setTargetAtTime(target, ctx.currentTime, 0.025);
  pen.band.frequency.setTargetAtTime(2600 + speed * 1200, ctx.currentTime, 0.04);
  if (dist > 2) {
    const a = Math.atan2(dy, dx);
    if (lastAngle !== null) {
      let turn = Math.abs(a - lastAngle); if (turn > Math.PI) turn = 2 * Math.PI - turn;
      const now = performance.now();
      if (turn > 1.6 && now - lastTick > 70) { lastTick = now; tap(ctx, 2400, 0.012, 10); } // corner tick
    }
    lastAngle = a;
  }
}

export function penUp() {
  if (!pen || !ctx) return;
  const p = pen; pen = null;
  p.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
  p.src.stop(ctx.currentTime + 0.15); p.grain.stop(ctx.currentTime + 0.15);
}

/** Paper page turn: a soft rising-then-falling rustle. */
export function pageTurn() {
  const c = audio(); if (!c) return;
  grain(c, 0.42, (t) => Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 1.6) * (0.7 + 0.3 * Math.random()), 'bandpass', 1800, 0.12, 0.6);
}
