'use client';

import { useState, useEffect, useActionState, useTransition } from 'react';
import Link from 'next/link';
import {
  CalendarCheck2,
  CalendarX2,
  FileText,
  Clock,
  Sparkles,
  Globe,
  GraduationCap,
  Building,
  CheckCircle,
  Download,
} from 'lucide-react';
import {
  bookAction,
  getSlotsAction,
  type BookState,
  type Slot,
} from '../../app/(site)/services/booking-actions';

export interface ConsultationCategory {
  id: string;
  type: string;
  title: string;
  description: string;
  duration: string;
  defaultPrice: string;
  isFreeByDefault: boolean;
  icon: typeof FileText;
}

const CATEGORIES: ConsultationCategory[] = [
  {
    id: 'cat-raw-fine',
    type: 'raw_to_fine',
    title: 'Raw-to-Fine Pre-Assessment',
    description: 'Expert appraisal of your DOCX/PDF manuscript: editorial readiness, citation standards, and fixed quote.',
    duration: '30 mins',
    defaultPrice: 'Free',
    isFreeByDefault: true,
    icon: FileText,
  },
  {
    id: 'cat-web-dev',
    type: 'website_development',
    title: 'Website & Author Brand',
    description: 'Architecting your personalized author showcase, institution portal, or research group website.',
    duration: '30 mins',
    defaultPrice: 'Free',
    isFreeByDefault: true,
    icon: Globe,
  },
  {
    id: 'cat-scholar',
    type: 'publishing_consultation',
    title: 'Scholar & Editorial Consultation',
    description: 'Direct 1-on-1 strategy with senior WAIMS editors on book launch, Qrate scoring, and open access.',
    duration: '30 mins',
    defaultPrice: 'Fee on request',
    isFreeByDefault: false,
    icon: GraduationCap,
  },
  {
    id: 'cat-inst-demo',
    type: 'institution_demo',
    title: 'Institution & Library Demo',
    description: 'Walkthrough of university portals, faculty submission workflows, and NAAC/NIRF reporting.',
    duration: '30 mins',
    defaultPrice: 'Free',
    isFreeByDefault: true,
    icon: Building,
  },
];

const dayKey = (iso: string, tz: string) =>
  new Date(iso).toLocaleDateString('en-IN', {
    timeZone: tz,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

const timeOf = (iso: string, tz: string) =>
  new Date(iso).toLocaleTimeString('en-IN', {
    timeZone: tz,
    hour: 'numeric',
    minute: '2-digit',
  });

interface UnifiedBookingFormProps {
  initialType?: string;
  next?: string;
}

export function UnifiedBookingForm({ initialType = 'raw_to_fine', next = '/book' }: UnifiedBookingFormProps) {
  const [selectedType, setSelectedType] = useState<string>(initialType);
  const [timezone, setTimezone] = useState<string>('Asia/Kolkata');
  const [slotsData, setSlotsData] = useState<{
    slots: Slot[];
    signedIn: boolean;
    hostId: string;
    isFree: boolean;
  } | null>(null);
  const [selectedDay, setSelectedDay] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [notes, setNotes] = useState('');
  const [fileRef, setFileRef] = useState('');
  const [isPending, startTransition] = useTransition();

  const [state, formAction, formPending] = useActionState<BookState, FormData>(bookAction, {
    ok: false,
    message: '',
  });

  // Fetch slots whenever type or timezone changes
  useEffect(() => {
    let active = true;
    startTransition(async () => {
      try {
        const data = await getSlotsAction(selectedType, timezone);
        if (active) {
          setSlotsData(data);
          const firstDay = data.slots[0] ? dayKey(data.slots[0].startUtc, timezone) : '';
          setSelectedDay(firstDay);
          setSelectedSlot(null);
        }
      } catch {
        if (active) {
          setSlotsData({ slots: [], signedIn: false, hostId: 'default', isFree: true });
        }
      }
    });
    return () => {
      active = false;
    };
  }, [selectedType, timezone]);

  const activeCategory = CATEGORIES.find((c) => c.type === selectedType) || CATEGORIES[0]!;
  const isFreeCall = activeCategory.isFreeByDefault || slotsData?.isFree;

  if (state.ok) {
    return (
      <div className="p-card solid flex flex-col items-center gap-4 py-12 text-center">
        <div className="grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
          <CalendarCheck2 size={32} />
        </div>
        <div>
          <h2 className="text-[20px] font-bold text-ink">Session Confirmed!</h2>
          <p className="mt-1.5 max-w-md text-[14px] text-ink-2 leading-relaxed">
            {state.message}
          </p>
        </div>

        {state.icsContent && (
          <a
            href={`data:text/calendar;charset=utf8,${encodeURIComponent(state.icsContent)}`}
            download="waims-consultation.ics"
            className="p-btn primary slim mt-2 inline-flex items-center gap-2 text-[13px]"
          >
            <Download size={15} />
            Download Calendar Invite (.ics)
          </a>
        )}

        <div className="mt-4 flex gap-3">
          <Link href="/studio" className="p-btn">
            Go to Author Studio
          </Link>
          <Link href="/" className="p-btn plain">
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  const days = slotsData ? [...new Set(slotsData.slots.map((s) => dayKey(s.startUtc, timezone)))] : [];
  const times = slotsData ? slotsData.slots.filter((s) => dayKey(s.startUtc, timezone) === selectedDay) : [];

  return (
    <form action={formAction} className="p-card solid flex flex-col gap-6 p-6">
      <input type="hidden" name="type" value={selectedType} />
      <input type="hidden" name="timezone" value={timezone} />
      <input type="hidden" name="startUtc" value={selectedSlot?.startUtc ?? ''} />
      <input type="hidden" name="fileRef" value={fileRef} />

      {/* Step 1: Service Category Selection */}
      <div>
        <label className="block text-[13px] font-semibold text-ink mb-2.5">
          1. Select Consultation Focus
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isSelected = cat.type === selectedType;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedType(cat.type)}
                className={`flex flex-col text-left rounded-[12px] p-4 transition-all border ${
                  isSelected
                    ? 'border-accent bg-accent-soft/40 shadow-sm ring-1 ring-accent'
                    : 'border-[var(--p-border)] bg-[var(--p-surface)] hover:bg-[var(--p-hover)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-[14px] font-bold text-ink">
                    <Icon size={16} className={isSelected ? 'text-accent' : 'text-ink-2'} />
                    {cat.title}
                  </span>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-3">
                    {cat.duration}
                  </span>
                </div>
                <p className="mt-1 text-[12.5px] text-ink-2 leading-relaxed">
                  {cat.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Promo Pricing Banner */}
      <div className="rounded-[12px] border border-emerald-300/60 bg-emerald-50/70 p-3.5 dark:border-emerald-800/40 dark:bg-emerald-950/20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-emerald-600 dark:text-emerald-400" />
            <span className="text-[13px] font-bold text-emerald-800 dark:text-emerald-300">
              {isFreeCall ? 'Your first call is free' : 'Standard Consultation'}
            </span>
          </div>
          <span className="font-mono text-[13px] font-bold text-emerald-700 dark:text-emerald-300">
            {isFreeCall ? '₹0 (Free)' : 'Fee confirmed before the call'}
          </span>
        </div>
        <p className="mt-1 text-[12px] text-emerald-700/90 dark:text-emerald-400/90">
          Rule: 1 free consultation per customer for each service domain. Subsequent sessions are billed at standard academic consultation rates.
        </p>
      </div>

      {/* Step 2: Timezone & Slot Picker */}
      <div className="flex flex-col gap-4 border-t border-[var(--p-border)] pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="text-[13px] font-semibold text-ink">
            2. Choose Date &amp; Time
          </label>
          <div className="flex items-center gap-2 text-[12px]">
            <Clock size={13} className="text-ink-2" />
            <span className="text-ink-2">Timezone:</span>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="rounded-[6px] border border-[var(--p-border)] bg-[var(--p-surface)] px-2 py-1 text-[12px] text-ink focus:border-accent focus:outline-none"
            >
              <option value="Asia/Kolkata">Asia/Kolkata (IST · UTC+5:30)</option>
              <option value="UTC">UTC (Universal Time)</option>
              <option value="America/New_York">America/New_York (EST)</option>
              <option value="Europe/London">Europe/London (GMT)</option>
            </select>
          </div>
        </div>

        {isPending || !slotsData ? (
          <div className="h-32 animate-pulse rounded-[12px] bg-slate-100 dark:bg-slate-800" />
        ) : slotsData.slots.length === 0 ? (
          <div className="rounded-[12px] border border-[var(--p-border)] p-6 text-center">
            <CalendarX2 size={24} className="mx-auto text-ink-2 mb-2" />
            <p className="text-[13.5px] font-semibold text-ink">No open slots in the next 14 days</p>
            <p className="text-[12px] text-ink-2 mt-1">Our editors will arrange a custom session for you.</p>
            <Link href="/contact?topic=consultation" className="p-btn primary slim mt-3 inline-block">
              Request Manual Slot
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {/* Days row */}
            <div>
              <p className="text-[12px] font-medium text-ink-2 mb-1.5">Select Day:</p>
              <div className="flex gap-2 overflow-x-auto pb-1" role="radiogroup">
                {days.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setSelectedDay(d);
                      setSelectedSlot(null);
                    }}
                    className={`whitespace-nowrap rounded-[10px] px-3 py-1.5 text-[12.5px] font-medium transition-all ${
                      d === selectedDay
                        ? 'bg-ink text-[var(--p-surface)] shadow-sm'
                        : 'border border-[var(--p-border)] bg-[var(--p-surface)] text-ink hover:bg-[var(--p-hover)]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            {/* Time chips */}
            <div>
              <p className="text-[12px] font-medium text-ink-2 mb-1.5">Select Time:</p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6" role="radiogroup">
                {times.map((s) => {
                  const isSelected = selectedSlot?.startUtc === s.startUtc;
                  return (
                    <button
                      key={s.startUtc}
                      type="button"
                      onClick={() => setSelectedSlot(s)}
                      className={`rounded-[8px] py-2 text-center font-mono text-[12.5px] font-semibold transition-all ${
                        isSelected
                          ? 'bg-accent text-white shadow-sm ring-1 ring-accent'
                          : 'border border-[var(--p-border)] bg-[var(--p-surface)] text-ink hover:bg-[var(--p-hover)]'
                      }`}
                    >
                      {timeOf(s.startUtc, timezone)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Step 3: Pre-call Form & Document Link */}
      <div className="flex flex-col gap-3 border-t border-[var(--p-border)] pt-5">
        <label className="text-[13px] font-semibold text-ink">
          3. Pre-call Brief &amp; Document Reference
        </label>
        <div>
          <label htmlFor="booking-notes" className="block text-[12px] font-medium text-ink-2">
            What would you like to discuss or accomplish?
          </label>
          <textarea
            id="booking-notes"
            name="notes"
            rows={3}
            maxLength={1000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Discussing peer review feedback on Chapter 3, assessing word count cuts, or setting up institutional faculty accounts..."
            className="mt-1 w-full rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface)] p-3 text-[13px] text-ink focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="booking-file" className="block text-[12px] font-medium text-ink-2">
            Manuscript Link / File Reference <span className="font-normal text-ink-3">(optional)</span>
          </label>
          <input
            id="booking-file"
            type="text"
            value={fileRef}
            onChange={(e) => setFileRef(e.target.value)}
            placeholder="Google Drive, Dropbox, Box link or manuscript title..."
            className="mt-1 w-full rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface)] px-3 py-2 text-[13px] text-ink focus:border-accent focus:outline-none"
          />
          <p className="mt-1 text-[11.5px] text-ink-3">
            Your materials are protected under WAIMS confidentiality agreements and DPDP Act compliance.
          </p>
        </div>
      </div>

      {/* Submit Action */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--p-border)] pt-4">
        <div>
          {state.message && (
            <p role="alert" className="text-[13px] text-red-600 dark:text-red-400">
              {state.message}
              {state.signIn && (
                <> · <Link className="text-accent underline font-semibold" href={`/login?next=${encodeURIComponent(next)}`}>Sign in here</Link></>
              )}
            </p>
          )}
          {!slotsData?.signedIn && !state.message && (
            <p className="text-[12.5px] text-ink-2">
              You will be authenticated or prompted to sign in to confirm your session.
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={!selectedSlot || formPending}
          className="p-btn primary inline-flex items-center gap-2 text-[14px] disabled:opacity-50"
        >
          <CheckCircle size={16} />
          {formPending
            ? 'Confirming…'
            : selectedSlot
            ? `Confirm Booking (${timeOf(selectedSlot.startUtc, timezone)})`
            : 'Select a Time Slot'}
        </button>
      </div>
    </form>
  );
}
