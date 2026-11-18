import type { Metadata } from 'next';
import Link from 'next/link';
import { Clock, MessageSquare, ShieldCheck } from 'lucide-react';
import { ContactForm } from './contact-form';
import { breadcrumbs, JsonLd, SITE_URL } from '../../../components/site/json-ld';

export const metadata: Metadata = {
  title: 'Contact WAIMS',
  description: 'Ask about publishing, Raw to Fine report finishing, consultations, websites or institution partnerships. We reply by email.',
  alternates: { canonical: '/contact' },
};

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const { topic = 'general' } = await searchParams;
  return (
    <section className="pub-sec !pt-8" aria-labelledby="contact-h">
      <div className="grid gap-8 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <span className="eyebrow">Contact</span>
          <h1 id="contact-h" className="mt-2 text-[clamp(28px,3.6vw,40px)] font-bold tracking-tight text-ink">Talk to the WAIMS team</h1>
          <p className="mt-3 max-w-md text-[15px] leading-relaxed text-ink-2">Tell us what you are working on. For publishing your own book you can also start straight away in the <Link href="/studio" className="text-accent hover:underline">author studio</Link>.</p>
          <ul className="mt-6 grid gap-3">
            {[[MessageSquare, 'One form for every question', 'Choose a topic so the right person replies.'], [Clock, 'Reply by email', 'We answer every message from a real person.'], [ShieldCheck, 'Private by default', 'Your details are used only to reply to you.']].map(([I, t, d]) => {
              const Icon = I as typeof Clock;
              return <li key={t as string} className="flex gap-3"><span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-accent-soft text-accent"><Icon size={17} aria-hidden="true" /></span><span><b className="block text-[14px] text-ink">{t as string}</b><span className="text-[13px] text-ink-2">{d as string}</span></span></li>;
            })}
          </ul>
        </div>
        <ContactForm topic={topic} />
      </div>
      <JsonLd data={[{ '@context': 'https://schema.org', '@type': 'ContactPage', name: 'Contact WAIMS', url: `${SITE_URL}/contact` }, breadcrumbs([['Home', '/'], ['Contact', '/contact']])]} />
    </section>
  );
}
