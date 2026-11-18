'use server';

import { redirect } from 'next/navigation';
import { GrammarService } from '@waims/db';
import { CheckTextRequestSchema, CheckTextResponseSchema, type GrammarIssue } from '@waims/types';
import { workerFetch } from '../../lib/api-auth';
import { getStudioAccess } from '../../components/studio/guard';

/* Grammar & spelling for the studio editor (P2-T09 engine): worker first, in-process rules as fallback. */
async function user() {
  const a = await getStudioAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  return a.user.id;
}

export async function checkGrammarAction(text: string, language: 'en' | 'hi' | 'auto' = 'auto'): Promise<{ ok: boolean; issues: GrammarIssue[] }> {
  const uid = await user();
  const parsed = CheckTextRequestSchema.safeParse({ text: String(text ?? '').slice(0, 20000), language });
  if (!parsed.success) return { ok: false, issues: [] };
  const ignoredWords = GrammarService.getIgnoredWords(uid).slice(0, 500);
  try {
    const res = await workerFetch('/grammar/check', { ...parsed.data, ignoredWords });
    if (res.ok) { const d = CheckTextResponseSchema.safeParse(await res.json()); if (d.success) return { ok: true, issues: d.data.issues }; }
  } catch { /* worker offline: use the built-in rules */ }
  try {
    return { ok: true, issues: GrammarService.checkText({ ...parsed.data, ignoredWords }, uid).issues };
  } catch { return { ok: false, issues: [] }; }
}

export async function ignoreWordAction(word: string): Promise<boolean> {
  const uid = await user();
  const w = String(word ?? '').trim().slice(0, 64);
  return w ? GrammarService.ignoreWord(uid, w) : false;
}
