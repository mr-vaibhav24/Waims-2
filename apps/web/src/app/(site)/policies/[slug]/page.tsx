import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { POLICIES, policyBySlug } from '../../../../content/policies';

/* P1-T13 policy pages. Content lives in src/content/policies.ts. Calm reading layout (focus surface). */
export function generateStaticParams() {
  return POLICIES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = policyBySlug((await params).slug);
  return p ? { title: p.title, openGraph: { title: p.title, description: p.summary }, description: p.summary, alternates: { canonical: `/policies/${p.slug}` } } : {};
}

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const policy = policyBySlug((await params).slug);
  if (!policy) notFound();
  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[220px_1fr]">
      <nav aria-label="Policies" className="lg:sticky lg:top-20 lg:self-start">
        <ul className="flex flex-wrap gap-1 lg:flex-col">
          {POLICIES.map((p) => (
            <li key={p.slug}>
              <Link href={`/policies/${p.slug}`} aria-current={p.slug === policy.slug ? 'page' : undefined}
                className={`block rounded-[10px] px-3 py-2 text-[13.5px] ${p.slug === policy.slug ? 'bg-[var(--p-hover)] font-semibold text-ink' : 'text-ink-2 hover:bg-[var(--p-hover)] hover:text-ink'}`}>
                {p.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <article className="p-card solid !p-6 sm:!p-8">
        {policy.draft && (
          <p className="mb-5 rounded-[10px] bg-warn-bg px-3 py-2 text-[12.5px] text-warn">
            Draft for review: items marked [TO CONFIRM] will be finalised before launch.
          </p>
        )}
        <h1 className="text-[clamp(24px,3vw,32px)] font-bold tracking-tight text-ink">{policy.title}</h1>
        <p className="mt-2 text-[15px] text-ink-2">{policy.summary}</p>
        <p className="mt-1 text-[12px] text-ink-2">Last updated {new Date(policy.updated).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <div className="mt-6 flex flex-col gap-6">
          {policy.sections.map((s) => (
            <section key={s.heading}>
              <h2 className="mb-2 text-[17px] font-semibold text-ink">{s.heading}</h2>
              {s.body.map((para, i) => (
                <p key={i} className="mb-2 font-read text-[15.5px] leading-[1.75] text-ink">{para}</p>
              ))}
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
