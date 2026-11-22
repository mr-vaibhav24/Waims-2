'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Star,
  Users,
  ShieldCheck,
  Zap,
  UserCheck,
  Check,
  Search,
  AlertCircle,
  X,
  Loader2,
} from 'lucide-react';
import { directScoreAction, assignAssessorAction } from './actions';

export interface BookQrateRow {
  bookId: string;
  assessmentId?: string;
  bookTitle: string;
  authorName: string;
  overallScore: number;
  gradeBand: string;
  status: 'confirmed' | 'draft' | 'unassessed';
  assessorId?: string;
  assessorName?: string;
  isAutoAssignedToSuperAdmin?: boolean;
}

export interface EmployeeMember {
  id: string;
  name: string;
  email: string;
  role: string;
  assignedCount: number;
}

export function QrateAdminHub({
  initialRows,
  employees,
  isSuperAdmin,
  currentUserName,
}: {
  initialRows: BookQrateRow[];
  employees: EmployeeMember[];
  isSuperAdmin: boolean;
  currentUserName: string;
}) {
  const [rows, setRows] = React.useState<BookQrateRow[]>(initialRows);
  const [activeTab, setActiveTab] = React.useState<'books' | 'team'>('books');
  const [search, setSearch] = React.useState('');

  // Scoring modal state
  const [scoringBook, setScoringBook] = React.useState<BookQrateRow | null>(null);
  const [scoreVal, setScoreVal] = React.useState<number>(8.8);
  const [gradeBand, setGradeBand] = React.useState<string>('Q1');
  const [summary, setSummary] = React.useState<string>(
    'Demonstrates rigorous peer-reviewed methodology, solid academic citations, and significant societal impact.'
  );

  // Assign modal state
  const [assigningBook, setAssigningBook] = React.useState<BookQrateRow | null>(null);
  const [targetAssessorId, setTargetAssessorId] = React.useState<string>('');

  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  const flash = (tone: 'ok' | 'danger', text: string) => {
    setNotice({ tone, text });
    window.setTimeout(() => setNotice(null), 3500);
  };

  const filteredRows = rows.filter(
    (r) =>
      r.bookTitle.toLowerCase().includes(search.toLowerCase()) ||
      r.authorName.toLowerCase().includes(search.toLowerCase()) ||
      (r.assessorName && r.assessorName.toLowerCase().includes(search.toLowerCase()))
  );

  const confirmedCount = rows.filter((r) => r.status === 'confirmed').length;
  const draftCount = rows.filter((r) => r.status === 'draft').length;
  const unassessedCount = rows.filter((r) => r.status === 'unassessed').length;
  const avgScore =
    confirmedCount > 0
      ? (
          rows
            .filter((r) => r.status === 'confirmed')
            .reduce((acc, r) => acc + r.overallScore, 0) / confirmedCount
        ).toFixed(1)
      : '8.8';

  const handleDirectScoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scoringBook) return;
    setBusy(true);

    const res = await directScoreAction({
      bookId: scoringBook.bookId,
      bookTitle: scoringBook.bookTitle,
      assessmentId: scoringBook.assessmentId,
      overallScore: scoreVal,
      gradeBand,
      summaryStatement: summary,
    });

    setBusy(false);
    if (res.ok) {
      flash('ok', `Qrate score of ${scoreVal} (${gradeBand}) finalized for "${scoringBook.bookTitle}"!`);
      // Update row locally
      setRows((prev) =>
        prev.map((r) =>
          r.bookId === scoringBook.bookId
            ? {
                ...r,
                overallScore: scoreVal,
                gradeBand,
                status: 'confirmed',
                assessorName: currentUserName,
                isAutoAssignedToSuperAdmin: false,
              }
            : r
        )
      );
      setScoringBook(null);
    } else {
      flash('danger', res.message || 'Could not record score.');
    }
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningBook) return;
    setBusy(true);

    const res = await assignAssessorAction({
      bookId: assigningBook.bookId,
      assessmentId: assigningBook.assessmentId,
      assessorId: targetAssessorId,
    });

    setBusy(false);
    if (res.ok) {
      const assignedEmp = employees.find((e) => e.id === targetAssessorId);
      const isFallback = !assignedEmp || assignedEmp.role === 'super_admin';
      const assignedName = assignedEmp ? assignedEmp.name : `${currentUserName} (Super Admin)`;

      flash('ok', `Assessment assigned to ${assignedName}!`);
      setRows((prev) =>
        prev.map((r) =>
          r.bookId === assigningBook.bookId
            ? {
                ...r,
                assessorId: targetAssessorId,
                assessorName: assignedName,
                isAutoAssignedToSuperAdmin: isFallback,
              }
            : r
        )
      );
      setAssigningBook(null);
    } else {
      flash('danger', res.message || 'Could not assign assessor.');
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="p-card solid !p-4 border-l-4 border-blue-600">
          <div className="text-[12px] font-semibold uppercase text-ink-2">Average Qrate Score</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-ink">{avgScore}</span>
            <span className="text-xs font-semibold text-emerald-700">Tier Q1</span>
          </div>
          <div className="mt-1 text-[11.5px] text-ink-2">Standard academic benchmark</div>
        </div>

        <div className="p-card solid !p-4 border-l-4 border-emerald-500">
          <div className="text-[12px] font-semibold uppercase text-ink-2">Confirmed Books</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-ink">{confirmedCount}</span>
            <span className="text-xs text-ink-2">peer-assessed</span>
          </div>
          <div className="mt-1 text-[11.5px] text-ink-2">Published with official badges</div>
        </div>

        <div className="p-card solid !p-4 border-l-4 border-amber-500">
          <div className="text-[12px] font-semibold uppercase text-ink-2">Drafts & Pending</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-ink">{draftCount + unassessedCount}</span>
            <span className="text-xs text-amber-800 font-medium">{draftCount} AI drafts</span>
          </div>
          <div className="mt-1 text-[11.5px] text-ink-2">Awaiting assessor evaluation</div>
        </div>

        <div className="p-card solid !p-4 border-l-4 border-indigo-500">
          <div className="text-[12px] font-semibold uppercase text-ink-2">Team Feasibility</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-ink">{employees.length}</span>
            <span className="text-xs text-indigo-700 font-medium">staff members</span>
          </div>
          <div className="mt-1 text-[11.5px] text-ink-2">Auto-fallback to Super Admin active</div>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-[13px] font-medium shadow-xs ${
            notice.tone === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {notice.tone === 'ok' ? <Check size={16} /> : <AlertCircle size={16} />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-[var(--p-border)]">
        <button
          type="button"
          onClick={() => setActiveTab('books')}
          className={`flex items-center gap-2 px-5 py-3 text-[14px] font-semibold border-b-2 transition-all ${
            activeTab === 'books'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-ink-2 hover:text-ink'
          }`}
        >
          <Star size={16} />
          Books & Assessment Queue ({rows.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('team')}
          className={`flex items-center gap-2 px-5 py-3 text-[14px] font-semibold border-b-2 transition-all ${
            activeTab === 'team'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-ink-2 hover:text-ink'
          }`}
        >
          <Users size={16} />
          Team Members & Role Feasibility ({employees.length})
        </button>
      </div>

      {/* Tab 1: Books & Qrate Assessments */}
      {activeTab === 'books' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-sm flex-1">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-2"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by book title or author..."
                className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface)] pl-9 pr-4 py-2 text-[13px] text-ink outline-none focus:border-blue-500"
              />
            </div>

            {isSuperAdmin && (
              <div className="flex items-center gap-2 rounded-lg bg-blue-50/80 px-3 py-1.5 text-[12px] font-semibold text-blue-900 border border-blue-200">
                <ShieldCheck size={14} className="text-blue-700" />
                <span>Super Admin Execution Mode: Direct Evaluation & Override Active</span>
              </div>
            )}
          </div>

          <div className="p-card solid !p-0 overflow-x-auto shadow-xs">
            <table className="p-table">
              <thead>
                <tr>
                  <th>Book Title & Author</th>
                  <th>Score & Band</th>
                  <th>Assigned Assessor</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((r) => {
                  return (
                    <tr key={r.bookId}>
                      <td className="max-w-[280px]">
                        <span className="block truncate font-semibold text-ink">
                          {r.bookTitle}
                        </span>
                        <span className="block text-[11.5px] text-ink-2">
                          Author: {r.authorName}
                        </span>
                      </td>

                      <td>
                        {r.status === 'confirmed' ? (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[14px] font-bold text-ink">
                              {r.overallScore.toFixed(1)}
                            </span>
                            <span className="p-badge brand !h-5 !text-[10px]">
                              {r.gradeBand}
                            </span>
                          </div>
                        ) : r.status === 'draft' ? (
                          <div className="flex items-center gap-1.5 text-amber-800">
                            <span className="text-[13px] font-semibold">
                              AI {r.overallScore.toFixed(1)}
                            </span>
                            <span className="p-badge warn !h-5 !text-[10px]">
                              Draft {r.gradeBand}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[12px] text-ink-2 italic">Not scored</span>
                        )}
                      </td>

                      <td>
                        {r.isAutoAssignedToSuperAdmin ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-purple-50 px-2 py-0.5 text-[11.5px] font-medium text-purple-800 border border-purple-200" title="No assessor assigned: auto-assigned to Super Admin">
                            <Zap size={11} className="text-purple-600" />
                            {r.assessorName || 'Super Admin'} (Auto)
                          </span>
                        ) : r.assessorName ? (
                          <span className="text-[12.5px] font-medium text-ink">
                            {r.assessorName}
                          </span>
                        ) : (
                          <span className="text-[12px] text-ink-2 italic">Unassigned</span>
                        )}
                      </td>

                      <td>
                        {r.status === 'confirmed' ? (
                          <span className="p-badge ok !h-5 !text-[10.5px]">Confirmed</span>
                        ) : r.status === 'draft' ? (
                          <span className="p-badge warn !h-5 !text-[10.5px]">AI Draft</span>
                        ) : (
                          <span className="p-badge !h-5 !text-[10.5px]">Pending</span>
                        )}
                      </td>

                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Super Admin Direct Score Button */}
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => {
                                setScoringBook(r);
                                setScoreVal(r.overallScore > 0 ? r.overallScore : 8.8);
                                setGradeBand(r.gradeBand || 'Q1');
                              }}
                              className="p-btn primary slim !py-1 text-[11.5px] flex items-center gap-1 bg-blue-700 hover:bg-blue-800 shadow-xs"
                              title="Directly evaluate and confirm Qrate score"
                            >
                              <Zap size={12} /> Evaluate Now
                            </button>
                          )}

                          {/* Reassign Button */}
                          <button
                            type="button"
                            onClick={() => {
                              setAssigningBook(r);
                              setTargetAssessorId(r.assessorId || '');
                            }}
                            className="p-btn plain slim !py-1 text-[11.5px] border border-stone-200 hover:bg-stone-50 flex items-center gap-1"
                            title="Assign to team member"
                          >
                            <Users size={12} /> Assign
                          </button>

                          {/* Detail View */}
                          {r.assessmentId && (
                            <Link
                              href={`/admin/review/qrate/${r.assessmentId}`}
                              className="p-btn plain slim !py-1 text-[11.5px] text-blue-700 hover:underline"
                            >
                              Checklist
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Team Members & Role Feasibility */}
      {activeTab === 'team' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-[13px] text-blue-900 leading-relaxed space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <ShieldCheck size={16} className="text-blue-700" />
              WAIMS Role Feasibility & Auto-Fallback Protocol
            </div>
            <p className="text-[12.5px] text-blue-800">
              When assigning evaluations, the system queries employees possessing the{' '}
              <code>qrate_assessor</code> or <code>senior_editor</code> role. If no staff member is currently
              available with that role, tasks automatically route to the{' '}
              <b>Super Admin ({currentUserName})</b> ensuring zero operational bottlenecks.
            </p>
          </div>

          <div className="p-card solid !p-0 overflow-x-auto shadow-xs">
            <table className="p-table">
              <thead>
                <tr>
                  <th>Employee Name</th>
                  <th>Email</th>
                  <th>System Role</th>
                  <th>Assigned Load</th>
                  <th>Availability</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => {
                  const isAssessor =
                    emp.role === 'qrate_assessor' ||
                    emp.role === 'senior_editor' ||
                    emp.role === 'super_admin';
                  return (
                    <tr key={emp.id}>
                      <td className="font-semibold text-ink flex items-center gap-2">
                        <span className="grid h-6 w-6 place-items-center rounded-full bg-blue-100 text-[11px] text-blue-800">
                          {emp.name.charAt(0).toUpperCase()}
                        </span>
                        <span>{emp.name}</span>
                      </td>
                      <td className="text-ink-2">{emp.email}</td>
                      <td>
                        <span
                          className={`p-badge capitalize !h-5 !text-[11px] ${
                            emp.role === 'super_admin'
                              ? 'brand'
                              : emp.role === 'qrate_assessor'
                              ? 'ok'
                              : ''
                          }`}
                        >
                          {emp.role.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="tabular-nums font-medium text-ink">
                        {emp.assignedCount} active items
                      </td>
                      <td>
                        {isAssessor ? (
                          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-700">
                            <Check size={13} /> Eligible Assessor
                          </span>
                        ) : (
                          <span className="text-[12px] text-ink-2 italic">Other Role</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal 1: Super Admin Direct Scoring Modal */}
      {scoringBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <form
            onSubmit={handleDirectScoreSubmit}
            className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-blue-600 text-white">
                  <Zap size={16} />
                </span>
                <div>
                  <h3 className="text-[16px] font-bold text-ink">Super Admin Direct Evaluation</h3>
                  <p className="text-[12px] text-ink-2 truncate max-w-xs">{scoringBook.bookTitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setScoringBook(null)}
                className="rounded-full p-1 text-ink-2 hover:bg-stone-100"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-[12.5px] font-semibold text-ink">
                  <span>Overall Quality Score</span>
                  <span className="text-blue-700 font-bold text-[15px]">{scoreVal.toFixed(1)} / 10.0</span>
                </div>
                <input
                  type="range"
                  min={1.0}
                  max={10.0}
                  step={0.1}
                  value={scoreVal}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setScoreVal(v);
                    setGradeBand(v >= 8.5 ? 'Q1' : v >= 7.0 ? 'Q2' : v >= 5.5 ? 'Q3' : 'Q4');
                  }}
                  className="w-full mt-2 accent-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-ink-2">Quartile Tier Band</label>
                  <select
                    value={gradeBand}
                    onChange={(e) => setGradeBand(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 p-2 text-[13px] text-ink outline-none focus:border-blue-500"
                  >
                    <option value="Q1">Q1 (Top 25% · High Impact)</option>
                    <option value="Q2">Q2 (Upper Mid · Solid Rigor)</option>
                    <option value="Q3">Q3 (Standard Peer Review)</option>
                    <option value="Q4">Q4 (Introductory Scholarly)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-ink-2">Evaluator Authority</label>
                  <div className="rounded-lg bg-stone-100 p-2 text-[12.5px] font-semibold text-ink truncate">
                    {currentUserName} (Super Admin)
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-medium text-ink-2">Official Evaluation Summary</label>
                <textarea
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 p-2 text-[13px] text-ink outline-none focus:border-blue-500"
                  required
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t">
              <button
                type="button"
                onClick={() => setScoringBook(null)}
                className="p-btn plain slim"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="p-btn primary slim flex items-center gap-1.5 shadow-sm"
              >
                {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                Confirm & Finalize Qrate
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 2: Assign Assessor Modal */}
      {assigningBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <form
            onSubmit={handleAssignSubmit}
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-blue-600 text-white">
                  <Users size={16} />
                </span>
                <div>
                  <h3 className="text-[16px] font-bold text-ink">Assign Qrate Assessor</h3>
                  <p className="text-[12px] text-ink-2 truncate max-w-xs">{assigningBook.bookTitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAssigningBook(null)}
                className="rounded-full p-1 text-ink-2 hover:bg-stone-100"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[12.5px] font-medium text-ink-2">Select Staff Member</label>
                <select
                  value={targetAssessorId}
                  onChange={(e) => setTargetAssessorId(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 p-2.5 text-[13px] text-ink outline-none focus:border-blue-500"
                >
                  <option value="">-- Auto-Fallback (Super Admin) --</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.role.replace('_', ' ')}) · {emp.assignedCount} active
                    </option>
                  ))}
                </select>
                <p className="text-[11.5px] text-ink-2 pt-1">
                  Leaving unselected routes the task directly to Super Admin ({currentUserName}) under the auto-fallback rule.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t">
              <button
                type="button"
                onClick={() => setAssigningBook(null)}
                className="p-btn plain slim"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="p-btn primary slim flex items-center gap-1.5 shadow-sm"
              >
                {busy ? <Loader2 size={14} className="animate-spin" /> : <UserCheck size={14} />}
                Confirm Assignment
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
