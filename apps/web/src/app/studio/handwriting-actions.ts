'use server';

import { redirect } from 'next/navigation';
import { workerFetch } from '../../lib/api-auth';
import { getStudioAccess } from '../../components/studio/guard';

/*
 * P2-T27 pen strip v2 → P2-T27b worker engine (word-level Hindi + English, top-3, Hunspell
 * rescoring, IndicXlit). Images are word crops (PNG, ≤ 1 MB each, ≤ 40 words). Returns null when
 * the worker is offline so the browser falls back to on-device recognition. Never invents text.
 */
export interface WordGuess { wordId: string; best: string; script: 'hi' | 'en'; confidence: number; candidates: { text: string; script: 'hi' | 'en'; confidence: number }[]; devanagari: string[] }
const PNG = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;

export async function recognizeWordsAction(words: { id: string; png: string }[], langHint: 'auto' | 'hi' | 'en'): Promise<WordGuess[] | null> {
  const a = await getStudioAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  const clean = words.slice(0, 40).filter((w) => /^[A-Za-z0-9_-]{1,64}$/.test(w.id) && PNG.test(w.png) && w.png.length < 1_400_000);
  if (!clean.length) return null;
  try {
    const res = await workerFetch('/handwriting/recognize-words', { words: clean.map((w) => ({ id: w.id, imageBase64: w.png.slice(w.png.indexOf(',') + 1) })), langHint });
    if (!res.ok) return null;
    const d = (await res.json()) as { words?: Array<{ wordId: string; best: string; script: 'hi' | 'en'; confidence: number; candidates?: { text: string; script: 'hi' | 'en'; confidence: number }[]; transliterationDevanagari?: string[] }> };
    if (!Array.isArray(d.words)) return null;
    return d.words.map((w) => ({
      wordId: String(w.wordId), best: String(w.best ?? ''), script: w.script === 'hi' ? 'hi' : 'en', confidence: Number(w.confidence) || 0,
      candidates: (w.candidates ?? []).slice(0, 3).map((c) => ({ text: String(c.text), script: c.script === 'hi' ? 'hi' : 'en', confidence: Number(c.confidence) || 0 })),
      devanagari: (w.transliterationDevanagari ?? []).slice(0, 3).map(String),
    }));
  } catch { return null; }
}
