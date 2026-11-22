import { notFound } from 'next/navigation';
import {
  defaultQrateStore,
  defaultDownloadsPrintStore,
  defaultEditorialStore,
  defaultAuthEngine,
  ensureFullDemoSeeded,
} from '@waims/db';
import { can, type UserRole } from '@waims/types';
import { getPanelAccess } from '../../../../components/panel/guard';
import { QrateAdminHub, type BookQrateRow, type EmployeeMember } from './qrate-admin-hub';

export const dynamic = 'force-dynamic';

export default async function QrateQueuePage() {
  await ensureFullDemoSeeded();
  const access = await getPanelAccess();
  const user = { id: access.user.id, role: access.user.role as UserRole };

  const isSuperAdmin = user.role === 'super_admin' || user.role === 'admin';
  if (!isSuperAdmin && !can(user, 'qrate.assess')) {
    notFound();
  }

  const assessments = defaultQrateStore.listAssessments();
  const printBooks = defaultDownloadsPrintStore.listAllBooks();
  const submissions = defaultEditorialStore.listSubmissions(user);
  const allUsers = defaultAuthEngine.listUsers({ pageSize: 100 }).items;

  // Find Super Admin user for auto-fallback
  const superAdminUser = allUsers.find((u: any) => u.role === 'super_admin') || {
    id: access.user.id,
    name: access.user.name ?? 'Super Admin',
  };

  // Compile full unified list of books and their Qrate status
  const rows: BookQrateRow[] = [];
  const seenBookIds = new Set<string>();

  // 1. Existing Assessments
  for (const a of assessments) {
    seenBookIds.add(a.bookId);
    const hasAssessor = Boolean(a.assessorId && a.assessorName);
    rows.push({
      bookId: a.bookId,
      assessmentId: a.assessmentId,
      bookTitle: a.bookTitle,
      authorName: a.authorId ? 'Author' : 'Anonymous',
      overallScore: a.overallScore,
      gradeBand: a.gradeBand,
      status: a.status === 'confirmed' || a.status === 'finalized' ? 'confirmed' : 'draft',
      assessorId: hasAssessor ? a.assessorId : superAdminUser.id,
      assessorName: hasAssessor ? a.assessorName : `${superAdminUser.name} (Super Admin)`,
      isAutoAssignedToSuperAdmin: !hasAssessor,
    });
  }

  // 2. Add print books not yet in assessments
  for (const b of printBooks) {
    if (!seenBookIds.has(b.bookId)) {
      seenBookIds.add(b.bookId);
      rows.push({
        bookId: b.bookId,
        bookTitle: b.title,
        authorName: b.authorName || 'Author',
        overallScore: 0,
        gradeBand: '—',
        status: 'unassessed',
        assessorId: superAdminUser.id,
        assessorName: `${superAdminUser.name} (Super Admin)`,
        isAutoAssignedToSuperAdmin: true,
      });
    }
  }

  // 3. Add approved/under-review submissions
  for (const s of submissions) {
    const pubId = s.publicationId || s.id;
    if (!seenBookIds.has(pubId)) {
      seenBookIds.add(pubId);
      rows.push({
        bookId: pubId,
        bookTitle: s.title,
        authorName: s.authorName || 'Author',
        overallScore: 0,
        gradeBand: '—',
        status: 'unassessed',
        assessorId: superAdminUser.id,
        assessorName: `${superAdminUser.name} (Super Admin)`,
        isAutoAssignedToSuperAdmin: true,
      });
    }
  }

  // Employees for workload inspection and assignment
  const staffRoles = new Set([
    'super_admin',
    'admin',
    'qrate_assessor',
    'senior_editor',
    'junior_editor',
    'proofreader',
  ]);
  const employees: EmployeeMember[] = allUsers
    .filter((u: any) => staffRoles.has(u.role))
    .map((u: any) => {
      const assignedCount = rows.filter((r) => r.assessorId === u.id).length;
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        assignedCount,
      };
    });

  return (
    <>
      <div className="p-head">
        <div>
          <h1>Qrate Quality Assessments & Editorial Delegation</h1>
          <p className="sub">
            Monitor academic rigor, assign assessments to team members, or directly evaluate manuscripts as Super Admin.
          </p>
        </div>
      </div>

      <QrateAdminHub
        initialRows={rows}
        employees={employees}
        isSuperAdmin={isSuperAdmin}
        currentUserName={access.user.name ?? 'Super Admin'}
      />
    </>
  );
}
