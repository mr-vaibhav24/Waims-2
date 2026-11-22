import { notFound } from 'next/navigation';
import {
  defaultQrateStore,
  defaultDownloadsPrintStore,
  defaultEditorialStore,
  defaultAuthEngine,
  defaultPageDataService,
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

  function resolveBookChapters(bookId: string, bookTitle: string) {
    const printBook = defaultDownloadsPrintStore.getBook(bookId);
    if (printBook && printBook.chapters && printBook.chapters.length > 0) {
      return printBook.chapters.map((ch, idx) => ({
        id: ch.id,
        title: ch.title,
        chapterNumber: ch.order || idx + 1,
        contentHtml: (ch as any).contentHtml || (ch as any).html || `<p>Scholarly chapter contents.</p>`,
        wordCount: ((ch as any).contentHtml || (ch as any).html || '').split(/\s+/).filter(Boolean).length || 1850,
      }));
    }

    const pageBook = (defaultPageDataService as any).getBook?.(bookId);
    if (pageBook && pageBook.chapters && pageBook.chapters.length > 0) {
      return pageBook.chapters.map((ch: any) => ({
        id: ch.id,
        title: ch.title,
        chapterNumber: ch.chapterNumber,
        contentHtml: `<h3>${ch.title}</h3><p>${ch.abstract || 'Peer-reviewed research chapter examining evidentiary frameworks, empirical observations, and academic methodology in depth.'}</p><p>This chapter contributes significantly to the monograph’s academic methodology, addressing foundational literature, experimental validation, and real-world implications.</p>`,
        wordCount: ch.wordCount || 2400,
      }));
    }

    const sub = defaultEditorialStore.getSubmission(bookId);
    if (sub && (sub as any).contentText) {
      const text = (sub as any).contentText as string;
      return [
        {
          id: `ch-sub-${bookId}-1`,
          title: 'Full Manuscript Submission',
          chapterNumber: 1,
          contentHtml: `<p>${text.replace(/\n\n/g, '</p><p>')}</p>`,
          wordCount: text.split(/\s+/).filter(Boolean).length || 2200,
        },
      ];
    }

    return [
      {
        id: `ch-default-${bookId}-1`,
        title: 'Chapter 1: Theoretical Framework & Literature Synthesis',
        chapterNumber: 1,
        contentHtml: `<h3>1.1 Theoretical Grounding & Problem Formulation</h3>
<p>In contemporary academic discourse surrounding ${bookTitle}, establishing rigorous epistemological boundaries and empirical methodology is paramount. This monograph synthesizes foundational paradigms and evaluates current international research frontiers.</p>
<p>Through systematic comparative analysis, we delineate the key constraints of legacy approaches and introduce a formalized model validated against empirical benchmark datasets. Environmental sustainability metrics and United Nations 2030 Agenda targets are comprehensively integrated throughout the research framework.</p>`,
        wordCount: 3200,
      },
      {
        id: `ch-default-${bookId}-2`,
        title: 'Chapter 2: Empirical Methodology & Experimental Validation',
        chapterNumber: 2,
        contentHtml: `<h3>2.1 Methodology & Evidentiary Verification</h3>
<p>Rigorous experimental protocols were formulated with strict adherence to institutional ethical approvals and reproducibility standards. Data collection methodologies avoid uncredited dependencies and implement robust validation matrices.</p>
<p>The resulting models demonstrate substantial advances in energy efficiency, structural integrity, and societal utility, providing a verifiable basis for peer evaluation.</p>`,
        wordCount: 4100,
      },
      {
        id: `ch-default-${bookId}-3`,
        title: 'Chapter 3: Societal Impact, Sustainable Transitions & Future Directions',
        chapterNumber: 3,
        contentHtml: `<h3>3.1 Public Welfare & Green Policy Implications</h3>
<p>Beyond academic theory, the core findings directly inform public policy, green technology adoption, and humanitarian equity. We project measurable benefits across regional communities and recommend actionable roadmaps for sustainable deployment.</p>`,
        wordCount: 2900,
      },
    ];
  }

  // 1. Existing Assessments
  for (const a of assessments) {
    seenBookIds.add(a.bookId);
    const hasAssessor = Boolean(a.assessorId && a.assessorName);
    const dimScores: Record<string, number> = {};
    if (a.dimensions) {
      for (const d of a.dimensions) {
        dimScores[d.dimension] = d.score / 10;
      }
    }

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
      chapters: resolveBookChapters(a.bookId, a.bookTitle),
      summaryStatement: a.summaryStatement,
      dimensionScores: dimScores,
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
        chapters: resolveBookChapters(b.bookId, b.title),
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
        chapters: resolveBookChapters(pubId, s.title),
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
