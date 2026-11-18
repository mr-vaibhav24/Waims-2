'use client';

/*
 * Tiny synthesized sounds (Web Audio, no files, nothing downloaded):
 *  - keyClick: a very soft, short "tick" like a phone keyboard (three variants: key, space/enter, delete)
 *  - penStroke: a light pen-on-paper grain while writing with a pen/stylus
 *  - pageTurn: paper rustle for the flip-book
 * Muted state is remembered per browser. Audio starts only after a user gesture (browser rule).
 */
const KEY = 'waims_sound_muted';
let ctx: AudioContext | null = null;
let lastKey = 0, lastPen = 0;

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

/** Pen-on-paper grain; call while the pen moves (throttled). Louder for faster strokes. */
export function penStroke(speed = 1) {
  const now = performance.now(); if (now - lastPen < 38) return; lastPen = now;
  const c = audio(); if (!c) return;
  grain(c, 0.045, (t) => Math.sin(Math.PI * t), 'bandpass', 3200 + Math.random() * 1200, Math.min(0.06, 0.02 + speed * 0.012), 1.1);
}

/** Paper page turn: a soft rising-then-falling rustle. */
export function pageTurn() {
  const c = audio(); if (!c) return;
  grain(c, 0.42, (t) => Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 1.6) * (0.7 + 0.3 * Math.random()), 'bandpass', 1800, 0.12, 0.6);
}
