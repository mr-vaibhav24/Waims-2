import Link from 'next/link';

/*
 * Temporary home page: an index of the screens that exist so far, so the team can click through
 * work in progress. It is replaced by the real home page in P1-T06 (after the app shell, P1-T05).
 */
type Route = { href: string; label: string; ticket: string };

const GROUPS: { title: string; note: string; routes: Route[] }[] = [
  {
    title: 'Design',
    note: 'Shared UI kit every page is built from (P0-T10)',
    routes: [{ href: '/dev/ui', label: 'UI kit showcase (light / dark)', ticket: 'P0-T10' }],
  },
  {
    title: 'Account',
    note: 'Login and sign-up screens (P1-T02)',
    routes: [
      { href: '/login', label: 'Log in', ticket: 'P1-T02' },
      { href: '/register', label: 'Create account', ticket: 'P1-T02' },
      { href: '/forgot-password', label: 'Forgot password', ticket: 'P1-T02' },
      { href: '/verify-2fa', label: 'Two-factor check', ticket: 'P1-T02' },
      { href: '/notifications', label: 'Notification centre', ticket: 'P1-T15' },
    ],
  },
  {
    title: 'Buy',
    note: 'Plans, GST and checkout (P2-T18)',
    routes: [
      { href: '/pricing', label: 'Pricing plans', ticket: 'P2-T18' },
      { href: '/checkout?plan=individual_author', label: 'Checkout', ticket: 'P2-T18' },
    ],
  },
  {
    title: 'Author tools (demo book)',
    note: 'Editor helpers on a sample book id',
    routes: [
      { href: '/admin/books/demo-book/import', label: 'Import Word / PDF', ticket: 'P2-T05' },
      { href: '/admin/books/demo-book/editor/ai-assist', label: 'AI writing assistant', ticket: 'P2-T08' },
      { href: '/admin/books/demo-book/editor/grammar', label: 'Grammar & spelling', ticket: 'P2-T09' },
      { href: '/admin/books/demo-book/preview', label: 'Page preview', ticket: 'P2-T10' },
    ],
  },
  {
    title: 'Admin & review',
    note: 'Staff screens',
    routes: [
      { href: '/admin/users', label: 'Users & roles', ticket: 'P1-T03' },
      { href: '/admin/institutions', label: 'Institutions', ticket: 'P4-T01' },
      { href: '/admin/review/similarity', label: 'Similarity check', ticket: 'P2-T14' },
      { href: '/admin/review/translation/demo-book', label: 'Translation review', ticket: 'P6-T04' },
    ],
  },
];

export default function HomePage() {
  return (
    <main className="max-w-5xl mx-auto px-6 py-12">
      <header className="mb-10">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">WAIMS 2.0 · development build</p>
        <h1 className="text-3xl font-bold tracking-tight text-gray-900 mb-3">Screens built so far</h1>
        <p className="text-gray-600 max-w-2xl">
          This page lists every screen that exists today. Most features are back-end only for now; the real home,
          catalog and dashboards arrive with the app shell (P1-T05) and the page tickets after it.
          Progress: <a className="text-blue-700 underline" href="http://localhost:4321/admin/dev/roadmap/">roadmap</a>.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {GROUPS.map((g) => (
          <section key={g.title} className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="font-semibold text-gray-900">{g.title}</h2>
            <p className="text-sm text-gray-500 mb-3">{g.note}</p>
            <ul className="divide-y divide-gray-100">
              {g.routes.map((r) => (
                <li key={r.href}>
                  <Link href={r.href} className="flex items-center justify-between py-2 text-sm text-gray-800 hover:text-blue-700">
                    <span>{r.label}</span>
                    <span className="text-xs text-gray-400">{r.ticket}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
