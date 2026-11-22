'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useActionState } from 'react';
import { Dropdown } from '@waims/ui';
import { ArrowLeft, Check, CircleAlert, ImageUp, Palette, PartyPopper, Printer } from 'lucide-react';
import { draftStore, type Draft } from './book-editor';
import { WorkTypeGuide } from './work-type-guide';
import { pullDraft, pushDraft, type SyncDraft } from './draft-sync';
import { submitForReviewAction, type SubmitState } from '../../app/studio/actions';

/*
 * Publish flow: Details → Cover → Pricing → Review → Submit. Saves metadata with the draft on each
 * step; the final step sends the manuscript to editorial review. Listing goes live after acceptance.
 */
interface Meta {
  subtitle: string;
  description: string;
  language: string;
  category: string;
  keywords: string;
  type: 'book' | 'chapter' | 'article';
  cover?: string;
  pricing: 'free' | 'paid';
  price: string;
}
type DraftWithMeta = Draft & { meta?: Partial<Meta> };

const STEPS = ['Details', 'Cover', 'Pricing', 'Review'] as const;
const DEFAULT: Meta = {
  subtitle: '',
  description: '',
  language: 'en',
  category: 'nonfiction',
  keywords: '',
  type: 'book',
  pricing: 'free',
  price: '',
};

export function PublishFlow({ draftId }: { draftId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Resolve step from URL (?step=1 or ?step=cover)
  const resolveInitialStep = (): number => {
    const s = searchParams?.get('step');
    if (!s) return 0;
    if (s === 'cover' || s === '1') return 1;
    if (s === 'pricing' || s === '2') return 2;
    if (s === 'review' || s === '3') return 3;
    const n = Number(s);
    return isNaN(n) ? 0 : Math.max(0, Math.min(3, n));
  };

  const [draft, setDraft] = React.useState<DraftWithMeta | null | undefined>(undefined); // undefined = loading
  const [step, setStepState] = React.useState<number>(0);

  React.useEffect(() => {
    setStepState(resolveInitialStep());
  }, [searchParams]);

  const setStep = (newStep: number) => {
    const bounded = Math.max(0, Math.min(STEPS.length - 1, newStep));
    setStepState(bounded);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('step', String(bounded));
      window.history.replaceState(null, '', url.toString());
    }
  };

  const [state, action, pending] = useActionState<SubmitState, FormData>(submitForReviewAction, {
    ok: false,
    message: '',
  });

  React.useEffect(() => {
    pullDraft(draftId).then((d) => setDraft(d as DraftWithMeta | null));
  }, [draftId]);

  if (draft === undefined)
    return (
      <div
        className="mx-auto h-64 max-w-[760px] animate-pulse rounded-[14px] bg-[var(--p-surface-2)]"
        aria-busy="true"
      />
    );
  if (draft === null)
    return (
      <div className="p-card solid flex flex-col items-center gap-2 py-12 text-center">
        <p className="text-[14px] font-semibold text-ink">Draft not found on this device</p>
        <Link href="/studio/books/new" className="p-btn primary">
          Start a new book
        </Link>
      </div>
    );

  const meta: Meta = { ...DEFAULT, ...draft.meta };
  const set = (patch: Partial<Meta>) => {
    const next = { ...draft, meta: { ...meta, ...patch } };
    setDraft(next);
    const local = { ...next, updatedAt: new Date().toISOString(), dirty: true } as SyncDraft;
    if (draftStore.save(local)) void pushDraft(local);
  };
  const html = draft.chapters.map((c) => `<h2>${c.title.replace(/[<>&]/g, '')}</h2>${c.html}`).join('');
  const words = html
    .replace(/<[^>]+>/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  const checks: [string, boolean][] = [
    ['Book title', !!draft.title.trim()],
    ['Description (50+ characters)', meta.description.trim().length >= 50],
    ['At least 20 words of text', words >= 20],
    ['Price set', meta.pricing === 'free' || Number(meta.price) > 0],
  ];
  const ready = checks.every(([, ok]) => ok);

  if (state.ok)
    return (
      <div className="p-card glass mx-auto flex max-w-lg flex-col items-center gap-2 py-12 text-center">
        <PartyPopper size={30} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
        <h2 className="text-[18px] font-semibold text-ink">Submitted for review</h2>
        <p className="text-[13.5px] text-ink-2">
          An editor will read “{draft.title}”. You will see comments and the decision in Submissions. Pricing and
          listing go live after acceptance.
        </p>
        <Link href="/studio/submissions" className="p-btn primary mt-2">
          Track my submission
        </Link>
      </div>
    );

  const handleHeaderBack = () => {
    if (step > 0) {
      setStep(step - 1);
    } else {
      router.push(`/studio/books/${draftId}`);
    }
  };

  return (
    <div className="mx-auto grid max-w-[760px] gap-4">
      {/* Step-Aware Header: Going back from Review -> Pricing -> Cover -> Details -> Editor */}
      <div className="p-page-title !mb-2">
        <button
          type="button"
          onClick={handleHeaderBack}
          className="p-back"
          aria-label={step > 0 ? `Back to step ${step}: ${STEPS[step - 1]}` : 'Back to the writing editor'}
          title={step > 0 ? `Back to ${STEPS[step - 1]}` : 'Back to Editor'}
        >
          <ArrowLeft size={18} strokeWidth={1.75} />
        </button>
        <div>
          <h1 className="leading-tight">Publish</h1>
          <p className="sub">
            Step {step + 1} of 4: {STEPS[step]}
          </p>
        </div>
      </div>

      <nav aria-label="Publish steps">
        <ol className="flex items-center gap-2">
          {STEPS.map((s, i) => (
            <li key={s} className="flex flex-1 items-center gap-2">
              <button
                type="button"
                onClick={() => setStep(i)}
                aria-current={i === step ? 'step' : undefined}
                className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[13px] transition-colors hover:bg-[var(--p-surface-2)] ${
                  i === step ? 'font-semibold text-ink' : 'text-ink-2'
                }`}
              >
                <span
                  className={`grid h-6 w-6 place-items-center rounded-full text-[12px] ${
                    i < step ? 'bg-ok text-white' : i === step ? 'bg-ink text-white' : 'border border-border'
                  }`}
                >
                  {i < step ? <Check size={13} aria-hidden="true" /> : i + 1}
                </span>
                {s}
              </button>
              {i < STEPS.length - 1 && <span className="h-px flex-1 bg-[var(--p-border)]" aria-hidden="true" />}
            </li>
          ))}
        </ol>
      </nav>

      <section className="p-card solid grid gap-4">
        {step === 0 && (
          <>
            <h2 className="text-[16px] font-semibold text-ink">Book details</h2>
            <div className="p-field">
              <label htmlFor="pf-sub">Subtitle</label>
              <input
                id="pf-sub"
                className="p-input"
                maxLength={200}
                value={meta.subtitle}
                onChange={(e) => set({ subtitle: e.target.value })}
              />
            </div>
            <div className="p-field">
              <label htmlFor="pf-desc">
                Description <span className="text-ink-2">· shown on the book page and in search results</span>
              </label>
              <textarea
                id="pf-desc"
                className="p-textarea"
                rows={5}
                maxLength={4000}
                value={meta.description}
                onChange={(e) => set({ description: e.target.value })}
              />
              <span className="text-[12px] text-ink-2 tabular-nums">
                {meta.description.length}/4000 · the first 155 characters become the search snippet
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="p-field">
                <label htmlFor="pf-type">Type</label>
                <Dropdown
                  id="pf-type"
                  value={meta.type}
                  onChange={(v) => set({ type: v as Meta['type'] })}
                  options={[
                    { value: 'book', label: 'Book' },
                    { value: 'chapter', label: 'Chapter' },
                    { value: 'article', label: 'Article' },
                  ]}
                />
              </div>
              <div className="p-field">
                <label htmlFor="pf-lang">Language</label>
                <Dropdown
                  id="pf-lang"
                  value={meta.language}
                  onChange={(v) => set({ language: v })}
                  options={[
                    { value: 'en', label: 'English' },
                    { value: 'hi', label: 'Hindi' },
                    { value: 'mr', label: 'Marathi' },
                  ]}
                />
              </div>
              <div className="p-field">
                <label htmlFor="pf-cat">Category</label>
                <Dropdown
                  id="pf-cat"
                  value={meta.category}
                  onChange={(v) => set({ category: v })}
                  options={[
                    { value: 'nonfiction', label: 'Non-fiction' },
                    { value: 'fiction', label: 'Fiction' },
                    { value: 'academic', label: 'Academic' },
                    { value: 'poetry', label: 'Poetry' },
                    { value: 'children', label: 'Children' },
                  ]}
                />
              </div>
            </div>
            <WorkTypeGuide
              type={meta.type}
              words={(draft?.chapters ?? []).reduce(
                (n, c) =>
                  n +
                  (c.html ?? '')
                    .replace(/<[^>]+>/g, ' ')
                    .trim()
                    .split(/\s+/)
                    .filter(Boolean).length,
                0
              )}
            />
            <div className="p-field">
              <label htmlFor="pf-kw">
                Keywords <span className="text-ink-2">· comma separated, helps readers find the book</span>
              </label>
              <input
                id="pf-kw"
                className="p-input"
                maxLength={300}
                value={meta.keywords}
                onChange={(e) => set({ keywords: e.target.value })}
              />
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h2 className="text-[16px] font-semibold text-ink">Cover</h2>
            <div className="grid items-start gap-4 sm:grid-cols-[180px_1fr]">
              <div className="aspect-[2/3] overflow-hidden rounded-[8px] shadow-md">
                {meta.cover ? (
                  <img src={meta.cover} alt="Cover preview" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full flex-col justify-end bg-gradient-to-br from-[#0B1A45] to-[#2563EB] p-3 text-white">
                    <b className="font-read text-[15px] leading-tight">{draft.title || 'Untitled'}</b>
                    <span className="mt-1 text-[11px] opacity-80">{meta.subtitle}</span>
                  </div>
                )}
              </div>
              <div className="grid gap-2 text-[13px] text-ink-2">
                <Link
                  href={`/studio/books/${draftId}/cover?from=publish`}
                  className="p-btn primary w-fit"
                >
                  <Palette size={15} aria-hidden="true" />
                  Design in Cover Studio
                </Link>
                <label className="p-btn w-fit cursor-pointer">
                  <ImageUp size={15} aria-hidden="true" />
                  Upload a finished cover
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 2_000_000) {
                        alert('Please choose an image under 2 MB.');
                        return;
                      }
                      const r = new FileReader();
                      r.onload = () => set({ cover: String(r.result) });
                      r.readAsDataURL(f);
                    }}
                  />
                </label>
                <p>
                  JPG, PNG or WebP, 1600 × 2400 px recommended (2:3), under 2 MB. After finishing in Cover Studio, you
                  will automatically return here to complete publishing.
                </p>
                {meta.cover && (
                  <button type="button" className="p-btn plain slim w-fit" onClick={() => set({ cover: undefined })}>
                    Use generated cover
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="text-[16px] font-semibold text-ink">Pricing</h2>
            <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Pricing">
              {(['free', 'paid'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={meta.pricing === p}
                  onClick={() => set({ pricing: p })}
                  className={`p-card p-lift text-left ${meta.pricing === p ? 'ring-2 ring-[var(--p-accent)]' : 'solid'}`}
                >
                  <b className="block text-[14px] text-ink">{p === 'free' ? 'Free' : 'Paid'}</b>
                  <span className="text-[12.5px] text-ink-2">
                    {p === 'free' ? 'Anyone can read. Best for reach.' : 'Readers buy access. You earn royalties.'}
                  </span>
                </button>
              ))}
            </div>
            {meta.pricing === 'paid' && (
              <div className="p-field max-w-[220px]">
                <label htmlFor="pf-price">Price (₹, incl. GST)</label>
                <input
                  id="pf-price"
                  className="p-input"
                  inputMode="decimal"
                  value={meta.price}
                  onChange={(e) => set({ price: e.target.value.replace(/[^\d.]/g, '').slice(0, 8) })}
                />
              </div>
            )}
            <p className="text-[12.5px] text-ink-2">Qrate scores are independent of price and payment.</p>
            <Link
              href={`/studio/books/${draftId}/print`}
              className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-accent hover:underline"
            >
              <Printer size={14} aria-hidden="true" />
              Downloads & print settings
            </Link>
          </>
        )}

        {step === 3 && (
          <>
            <h2 className="text-[16px] font-semibold text-ink">Review and submit</h2>
            <ul className="p-dotlist">
              {checks.map(([k, ok]) => (
                <li key={k}>
                  <span className={`dot ${ok ? 'on' : ''}`} aria-hidden="true" />
                  <span>{k}</span>
                  <span className={ok ? 'text-ok' : 'text-warn'}>{ok ? 'Done' : 'Missing'}</span>
                </li>
              ))}
            </ul>
            <p className="text-[13px] text-ink-2">
              {draft.chapters.length} chapters · {words.toLocaleString('en-IN')} words. Your manuscript is locked as a
              version and sent to an editor; automated checks run first.
            </p>
            <form action={action} className="grid gap-2">
              <input type="hidden" name="draftId" value={draft.id} />
              <input type="hidden" name="title" value={draft.title} />
              <input type="hidden" name="publicationType" value={meta.type} />
              <input type="hidden" name="html" value={html} />
              {state.message && (
                <p role="status" className="flex items-center gap-1.5 text-[12.5px] text-danger">
                  <CircleAlert size={14} aria-hidden="true" />
                  {state.message}
                </p>
              )}
              <button type="submit" className="p-btn primary large w-fit" disabled={!ready || pending}>
                {pending ? 'Submitting…' : 'Submit for review'}
              </button>
            </form>
          </>
        )}
      </section>

      <div className="flex justify-between">
        <button
          type="button"
          className="p-btn"
          onClick={() => {
            if (step > 0) setStep(step - 1);
            else router.push(`/studio/books/${draftId}`);
          }}
        >
          {step === 0 ? '← Back to Editor' : 'Back'}
        </button>
        {step < STEPS.length - 1 && (
          <button type="button" className="p-btn primary" onClick={() => setStep(step + 1)}>
            Continue
          </button>
        )}
      </div>
    </div>
  );
}
