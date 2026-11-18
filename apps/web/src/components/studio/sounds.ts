'use client';

/*
 * Tiny synthesized sounds (Web Audio, no files): a soft pen stroke while typing and a paper
 * rustle on page turn. Muted state is remembered per browser. Never plays before a user gesture.
 */
const KEY = 'waims_sound_muted';
let ctx: AudioContext | null = null;
let last = 0;

export function isMuted(): boolean { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } }
export function setMuted(m: boolean) { try { localStorage.setItem(KEY, m ? '1' : '0'); } catch { /* ignore */ } }

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || isMuted()) return null;
  try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); return ctx; } catch { return null; }
}

function noise(c: AudioContext, seconds: number, shape: (t: number) => number, filterHz: number, gain: number, q = 0.8) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * shape(i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filterHz; f.Q.value = q;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(c.destination); src.start();
}

/** Short pen-on-paper scratch; throttled so fast typing stays gentle. */
export function penStroke() {
  const now = performance.now(); if (now - last < 45) return; last = now;
  const c = audio(); if (!c) return;
  noise(c, 0.05 + Math.random() * 0.03, (t) => Math.sin(Math.PI * t) * (0.6 + Math.random() * 0.4), 2600 + Math.random() * 1400, 0.05, 1.2);
}

/** Paper page turn: a soft rising-then-falling rustle. */
export function pageTurn() {
  const c = audio(); if (!c) return;
  noise(c, 0.42, (t) => Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 1.6) * (0.7 + 0.3 * Math.random()), 1800, 0.12, 0.6);
}
