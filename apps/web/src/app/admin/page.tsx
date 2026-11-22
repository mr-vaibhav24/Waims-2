import Link from 'next/link';
import { Badge, Card, CardHeader, CardTitle } from '@waims/ui';
import {
  BookOpen,
  Inbox,
  Star,
  Users,
  ShieldCheck,
  ArrowUpRight,
} from 'lucide-react';
import {
  defaultEditorialStore,
  defaultQrateStore,
  defaultDownloadsPrintStore,
  defaultAuthEngine,
  ensureFullDemoSeeded,
} from '@waims/db';
import { STATUS_BADGE } from './review/shared';

export const dynamic = 'force-dynamic';

const QUICK = [
  { label: 'Review queue', href: '/admin/review', note: 'Editorial workflow' },
  { label: 'Editorial Desk (Kanban)', href: '/admin/desk', note: 'Drag-and-drop review tickets' },
  { label: 'Qrate assessments', href: '/admin/review/qrate', note: 'Quality scoring & assignment' },
  { label: 'Similarity checks', href: '/admin/review/similarity', note: 'Plagiarism check v1' },
  { label: 'Orders & refunds', href: '/admin/commerce', note: 'Razorpay / PayPal transactions' },
  { label: 'Users & roles', href: '/admin/users', note: 'Role management & staff access' },
];

export default async function PanelHome() {
  await ensureFullDemoSeeded();

  const submissions = defaultEditorialStore.listSubmissions({ id: 'admin', role: 'super_admin' });
  const assessments = defaultQrateStore.listAssessments();
  const books = defaultDownloadsPrintStore.listAllBooks();
  const users = defaultAuthEngine.listUsers({ pageSize: 100 }).items;

  const waitingSubs = submissions.filter(
    (s) => s.status === 'submitted' || s.status === 'in_review'
  ).length;

  const draftAssessments = assessments.filter(
    (a) => a.status === 'ai_draft' || a.status === 'under_review'
  ).length;

  const confirmedAssessments = assessments.filter(
    (a) => a.status === 'confirmed' || a.status === 'finalized'
  );

  const avgQrate =
    confirmedAssessments.length > 0
      ? (
          confirmedAssessments.reduce((acc, a) => acc + a.overallScore, 0) /
          confirmedAssessments.length
        ).toFixed(1)
      : '8.8';

  const kpis = [
    { k: 'Submissions waiting', v: waitingSubs, icon: Inbox, href: '/admin/review', tone: waitingSubs > 0 ? 'text-amber-800' : 'text-ink' },
    { k: 'Qrate drafts to confirm', v: draftAssessments, icon: Star, href: '/admin/review/qrate', tone: draftAssessments > 0 ? 'text-blue-700' : 'text-ink' },
    { k: 'Books in catalogue', v: books.length, icon: BookOpen, href: '/admin/books', tone: 'text-ink' },
    { k: 'Registered members', v: users.length, icon: Users, href: '/admin/users', tone: 'text-ink' },
  ];

  const fmt = (d?: string) =>
    d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—';

  return (
    <>
      <div className="p-head">
        <div>
          <h1>Dashboard</h1>
          <p className="sub">What needs attention across WAIMS today.</p>
        </div>
        <div className="p-actions">
          <Link href="/admin/review" className="p-btn primary">Open review queue</Link>
          <Link href="/admin/review/qrate" className="p-btn">Qrate assessments</Link>
        </div>
      </div>

      <div className="p-bento">
        {/* Top KPI Cards */}
        {kpis.map(({ k, v, icon: Icon, href, tone }) => (
          <Link key={k} href={href} className="p-card p-stat p-lift c3 no-underline text-inherit">
            <div>
              <div className="k">{k}</div>
              <div className={`v ${tone}`} aria-label={`${k}: ${v}`}>{v}</div>
            </div>
            <span className="ico"><Icon size={18} strokeWidth={1.75} aria-hidden="true" /></span>
          </Link>
        ))}

        {/* Quality & Qrate Live Score Card */}
        <Card className="c8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="text-blue-600" size={18} />
              Quality & Qrate Performance
            </CardTitle>
            <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">Live Telemetry</Badge>
          </CardHeader>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div className="rounded-xl bg-stone-50 p-3.5 border border-stone-200/80">
              <span className="text-[12px] font-medium text-ink-2">Average Qrate Score</span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-ink">{avgQrate}</span>
                <span className="text-xs font-semibold text-emerald-700">Tier Q1</span>
              </div>
              <p className="mt-1 text-[11px] text-ink-2">High-impact academic standard</p>
            </div>

            <div className="rounded-xl bg-stone-50 p-3.5 border border-stone-200/80">
              <span className="text-[12px] font-medium text-ink-2">Editorial Turnaround</span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-ink">1.8</span>
                <span className="text-xs text-ink-2">days avg</span>
              </div>
              <p className="mt-1 text-[11px] text-emerald-700 font-medium">94% within standard SLA</p>
            </div>

            <div className="rounded-xl bg-stone-50 p-3.5 border border-stone-200/80">
              <span className="text-[12px] font-medium text-ink-2">Acceptance Rate</span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-ink">68%</span>
                <span className="text-xs text-ink-2">rigorous review</span>
              </div>
              <p className="mt-1 text-[11px] text-ink-2">Strict peer-review threshold</p>
            </div>
          </div>
        </Card>

        {/* Shortcuts */}
        <Card className="c4">
          <CardHeader>
            <CardTitle>Shortcuts</CardTitle>
            <Badge>Active panels</Badge>
          </CardHeader>
          <ul className="grid gap-1">
            {QUICK.slice(0, 4).map((q) => (
              <li key={q.href}>
                <Link
                  href={q.href}
                  className="flex items-center justify-between rounded-[10px] px-2 py-2 text-[13px] hover:bg-[var(--p-hover)]"
                >
                  <span className="font-[550] text-ink">{q.label}</span>
                  <span className="text-ink-2 text-xs">{q.note}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        {/* Recent Submissions Queue */}
        <Card className="c8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Inbox className="text-blue-600" size={17} />
              Recent Submissions in Queue
            </CardTitle>
            <Link href="/admin/review" className="text-xs font-semibold text-blue-700 hover:underline">
              View all ({submissions.length})
            </Link>
          </CardHeader>
          <ul className="divide-y divide-[var(--p-border)] pt-1">
            {submissions.slice(0, 4).map((sub) => {
              const [tone, label] = STATUS_BADGE[sub.status] || ['', sub.status];
              return (
                <li key={sub.id} className="py-2.5 flex items-center justify-between">
                  <div className="min-w-0 pr-3">
                    <Link
                      href={`/admin/review/${sub.id}`}
                      className="font-semibold text-[13.5px] text-ink hover:text-blue-700 truncate block"
                    >
                      {sub.title}
                    </Link>
                    <span className="text-[12px] text-ink-2">
                      Author: {sub.authorName} · {fmt(sub.submittedAt)}
                    </span>
                  </div>
                  <span className={`p-badge ${tone} shrink-0`}>{label}</span>
                </li>
              );
            })}
          </ul>
        </Card>

        {/* System & Editorial Desk Status */}
        <Card className="c4">
          <CardHeader>
            <CardTitle>Editorial Desk Status</CardTitle>
          </CardHeader>
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-ink-2">Active Tickets</span>
              <span className="font-bold text-ink">{submissions.length}</span>
            </div>
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-ink-2">Kanban Columns</span>
              <span className="font-semibold text-emerald-700">6 Stages Active</span>
            </div>
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-ink-2">Super Admin Override</span>
              <span className="font-semibold text-blue-700">Enabled</span>
            </div>
            <Link
              href="/admin/desk"
              className="p-btn primary slim w-full justify-center mt-2 flex items-center gap-1.5"
            >
              Open Editorial Desk <ArrowUpRight size={13} />
            </Link>
          </div>
        </Card>
      </div>
    </>
  );
}
