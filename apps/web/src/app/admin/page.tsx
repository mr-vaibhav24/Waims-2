import Link from 'next/link';
import { Badge, Card, CardHeader, CardTitle } from '@waims/ui';
import { BookOpen, Inbox, Star, Users } from 'lucide-react';

/*
 * P1-T11 panel home. Bento KPI layout from the style guide. Numbers show "—" until the stats API
 * exists (antigravity queue: page data APIs); we never show invented figures.
 */
const KPIS = [
  { k: 'Submissions waiting', icon: Inbox, href: '/admin/review' },
  { k: 'Qrate drafts to confirm', icon: Star, href: '/admin/review/qrate' },
  { k: 'Books in progress', icon: BookOpen, href: '/admin/books' },
  { k: 'New members this week', icon: Users, href: '/admin/users' },
];

const QUICK = [
  { label: 'Review queue', href: '/admin/review', note: 'Editorial workflow (P2-T13)' },
  { label: 'Similarity checks', href: '/admin/review/similarity', note: 'Plagiarism check v1 (P2-T14)' },
  { label: 'Institutions', href: '/admin/institutions', note: 'Onboarding & quotas (P4-T01)' },
  { label: 'Users & roles', href: '/admin/users', note: 'Role management (P1-T03)' },
];

export default function PanelHome() {
  return (
    <>
      <div className="p-head">
        <div>
          <h1>Dashboard</h1>
          <p className="sub">What needs attention across WAIMS today.</p>
        </div>
        <div className="p-actions">
          <Link href="/admin/review" className="p-btn primary">Open review queue</Link>
        </div>
      </div>

      <div className="p-bento">
        {KPIS.map(({ k, icon: Icon, href }) => (
          <Link key={k} href={href} className="p-card p-stat p-lift c3 no-underline text-inherit">
            <div>
              <div className="k">{k}</div>
              <div className="v" aria-label={`${k}: not connected yet`}>—</div>
            </div>
            <span className="ico"><Icon size={18} strokeWidth={1.75} aria-hidden="true" /></span>
          </Link>
        ))}

        <Card className="c8">
          <CardHeader>
            <CardTitle>Shortcuts</CardTitle>
            <Badge>Live screens</Badge>
          </CardHeader>
          <ul className="grid gap-1">
            {QUICK.map((q) => (
              <li key={q.href}>
                <Link href={q.href} className="flex items-center justify-between rounded-[10px] px-2 py-2 text-[13px] hover:bg-[var(--p-hover)]">
                  <span className="font-[550] text-ink">{q.label}</span>
                  <span className="text-ink-2">{q.note}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="c4">
          <CardHeader><CardTitle>Data status</CardTitle></CardHeader>
          <p className="text-[13px] text-ink-2">
            Counts appear here once the dashboard stats API is connected. Until then they show “—” instead of made-up numbers.
          </p>
        </Card>
      </div>
    </>
  );
}
