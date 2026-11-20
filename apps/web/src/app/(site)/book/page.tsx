import type { Metadata } from 'next';
import Link from 'next/link';
import { Calendar, ShieldCheck, Video, Clock } from 'lucide-react';
import { UnifiedBookingForm } from '../../../components/consultations/unified-booking-form';
import { breadcrumbs, JsonLd, SITE_URL } from '../../../components/site/json-ld';

export const metadata: Metadata = {
  title: 'Book a Consultation · WAIMS',
  description: 'Schedule a 1-on-1 consultation with WAIMS academic editors, technology architects, and institutional coordinators.',
  alternates: { canonical: '/book' },
};

type SP = Promise<{ type?: string }>;

export default async function UnifiedBookingPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const initialType = sp.type || 'raw_to_fine';

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-4 text-[12.5px] text-ink-2">
        <Link href="/" className="hover:text-ink">Home</Link> / <span>Services</span> / <span className="text-ink">Book Consultation</span>
      </nav>

      {/* Hero section */}
      <header className="mb-8 text-center sm:text-left">
        <span className="p-badge brand inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider mb-2">
          WAIMS Advisory Services
        </span>
        <h1 className="text-[clamp(28px,4vw,40px)] font-bold tracking-tight text-ink">
          Schedule a Strategy Consultation
        </h1>
        <p className="mt-2 max-w-2xl text-[15px] text-ink-2 leading-relaxed">
          Book online advisory sessions with senior academic editors, technical leads, and institutional specialists. Every client receives their first session free per domain.
        </p>

        {/* Value pills */}
        <div className="mt-5 flex flex-wrap items-center gap-4 text-[13px] text-ink-2">
          <div className="flex items-center gap-1.5">
            <Video size={16} className="text-accent" />
            <span>Google Meet video link</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock size={16} className="text-accent" />
            <span>Calendar invite (.ics) synced</span>
          </div>
          <div className="flex items-center gap-1.5">
            <ShieldCheck size={16} className="text-accent" />
            <span>DPDP Act &amp; NDA protected</span>
          </div>
        </div>
      </header>

      {/* Booking Form Component */}
      <UnifiedBookingForm initialType={initialType} next="/book" />

      {/* FAQ Section */}
      <section className="mt-12 rounded-[16px] border border-[var(--p-border)] bg-[var(--p-surface)] p-6">
        <h2 className="text-[17px] font-bold text-ink mb-4 flex items-center gap-2">
          <Calendar size={18} />
          Frequently Asked Questions
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 text-[13px]">
          <div>
            <h3 className="font-semibold text-ink">How does the &ldquo;First Call Free&rdquo; rule work?</h3>
            <p className="mt-1 text-ink-2 leading-relaxed">
              Every customer is entitled to one complimentary advisory call per service domain (e.g. one free Raw-to-Fine pre-assessment, one free website consultation). Later calls in the same area are paid; our team confirms the fee with you before the call.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-ink">What should I prepare prior to the session?</h3>
            <p className="mt-1 text-ink-2 leading-relaxed">
              Having your draft manuscript (DOCX/PDF), target journal/book specifications, or website requirements ready helps our editors provide concrete recommendations.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-ink">Can I reschedule or cancel?</h3>
            <p className="mt-1 text-ink-2 leading-relaxed">
              Yes, you can reschedule or cancel up to 2 hours before your scheduled time via the link in your confirmation email or through your Author Studio.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-ink">Are sessions confidential?</h3>
            <p className="mt-1 text-ink-2 leading-relaxed">
              All discussions and uploaded documents are strictly protected under mutual non-disclosure terms and compliant with India&apos;s DPDP Act.
            </p>
          </div>
        </div>
      </section>

      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'Service',
            name: 'WAIMS Academic Consultation',
            provider: { '@type': 'Organization', name: 'WAIMS', url: SITE_URL },
            areaServed: 'IN',
            url: `${SITE_URL}/book`,
          },
          breadcrumbs([
            ['Home', '/'],
            ['Services', '/services'],
            ['Book Consultation', '/book'],
          ]),
        ]}
      />
    </div>
  );
}
