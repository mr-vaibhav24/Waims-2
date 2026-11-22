'use client';

import * as React from 'react';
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
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  CheckCircle2,
  Award,
  Globe,
  Leaf,
  FileText,
} from 'lucide-react';
import { directScoreAction, assignAssessorAction } from './actions';

export interface BookChapterData {
  id: string;
  title: string;
  chapterNumber: number;
  contentHtml: string;
  wordCount: number;
}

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
  chapters?: BookChapterData[];
  summaryStatement?: string;
  dimensionScores?: Record<string, number>;
}

export interface EmployeeMember {
  id: string;
  name: string;
  email: string;
  role: string;
  assignedCount: number;
}

// 7 WAIMS Qrate Dimensions & Rubric Pointers
interface ChecklistPointer {
  id: string;
  dimensionKey: string;
  dimensionTitle: string;
  dimensionWeight: number; // e.g. 0.25
  pointerTitle: string;
  description: string;
  sdgTag?: string;
}

const CHECKLIST_POINTERS: ChecklistPointer[] = [
  // 1. Research Depth (25%)
  {
    id: 'rd_1',
    dimensionKey: 'research_depth',
    dimensionTitle: 'Research Depth & Academic Rigor',
    dimensionWeight: 0.25,
    pointerTitle: 'Epistemological Grounding & Literature Synthesis',
    description: 'Contextualizes findings within foundational and frontier scholarly literature with rigorous theoretical definitions.',
  },
  {
    id: 'rd_2',
    dimensionKey: 'research_depth',
    dimensionTitle: 'Research Depth & Academic Rigor',
    dimensionWeight: 0.25,
    pointerTitle: 'Evidentiary Framework & Primary Source Rigor',
    description: 'Empirical data, citations, and archival/laboratory sources are methodologically sound and cross-verified.',
  },
  // 2. Innovation & Originality (20%)
  {
    id: 'inn_1',
    dimensionKey: 'innovation',
    dimensionTitle: 'Originality & Conceptual Innovation',
    dimensionWeight: 0.2,
    pointerTitle: 'Novelty of Hypothesis & Conceptual Breakthrough',
    description: 'Presents distinct intellectual paradigms beyond existing incremental literature.',
  },
  {
    id: 'inn_2',
    dimensionKey: 'innovation',
    dimensionTitle: 'Originality & Conceptual Innovation',
    dimensionWeight: 0.2,
    pointerTitle: 'Methodological Reproducibility & Practical Formulation',
    description: 'Procedures, algorithmic models, or analytical frameworks can be audited or independently replicated.',
  },
  // 3. Societal Benefit (15%)
  {
    id: 'sb_1',
    dimensionKey: 'social_benefit',
    dimensionTitle: 'Societal & Humanitarian Benefit',
    dimensionWeight: 0.15,
    pointerTitle: 'Inclusive Reach & Regional Cultural Empowerment',
    description: 'Addresses underserved communities, vernacular preservation, or bridges global knowledge disparities.',
  },
  {
    id: 'sb_2',
    dimensionKey: 'social_benefit',
    dimensionTitle: 'Societal & Humanitarian Benefit',
    dimensionWeight: 0.15,
    pointerTitle: 'Policy Relevance & Public Welfare Translation',
    description: 'Delivers actionable insights applicable by civic planners, educators, or healthcare practitioners.',
  },
  // 4. UN SDG Alignment (10%)
  {
    id: 'sdg_1',
    dimensionKey: 'un_sdg_alignment',
    dimensionTitle: 'UN Sustainable Development Goals (SDG)',
    dimensionWeight: 0.1,
    pointerTitle: 'SDG Target Mapping & Metric Precision',
    description: 'Explicitly measures progress against UN SDG targets (e.g. SDG 3 Health, SDG 4 Education, SDG 9 Innovation).',
    sdgTag: 'UN SDG 3, 4, 9, 11, 16',
  },
  {
    id: 'sdg_2',
    dimensionKey: 'un_sdg_alignment',
    dimensionTitle: 'UN Sustainable Development Goals (SDG)',
    dimensionWeight: 0.1,
    pointerTitle: 'Socio-Economic Development Impact',
    description: 'Quantifies long-term resilience, poverty mitigation, and equitable institutional capacity.',
    sdgTag: 'SDG Socio-Economic Lens',
  },
  // 5. Green Environment & Marks (10%)
  {
    id: 'env_1',
    dimensionKey: 'green_environment',
    dimensionTitle: 'Green Marks & Ecological Sustainability',
    dimensionWeight: 0.1,
    pointerTitle: 'Ecological Footprint & Environmental Safeguards',
    description: 'Evaluates environmental impact, biodiversity conservation, and net-zero alignment.',
    sdgTag: 'Green Marks / SDG 13, 14, 15',
  },
  {
    id: 'env_2',
    dimensionKey: 'green_environment',
    dimensionTitle: 'Green Marks & Ecological Sustainability',
    dimensionWeight: 0.1,
    pointerTitle: 'Circular Economy & Resource Preservation',
    description: 'Promotes non-polluting lifecycle principles, waste reduction, and regenerative materials.',
    sdgTag: 'SDG 12 Circularity',
  },
  // 6. Clean Energy & Resources (10%)
  {
    id: 'en_1',
    dimensionKey: 'energy_lens',
    dimensionTitle: 'Clean Energy & Resource Efficiency',
    dimensionWeight: 0.1,
    pointerTitle: 'Low-Carbon Transition & Sustainable Power',
    description: 'Explores renewable integration, smart grids, energy conservation, or zero-emission alternatives.',
    sdgTag: 'SDG 7 Clean Energy',
  },
  {
    id: 'en_2',
    dimensionKey: 'energy_lens',
    dimensionTitle: 'Clean Energy & Resource Efficiency',
    dimensionWeight: 0.1,
    pointerTitle: 'Energy Efficiency & Scalable Technology',
    description: 'Demonstrates scalable thermodynamic or operational efficiency gains over fossil-reliant systems.',
    sdgTag: 'SDG 9 Clean Tech',
  },
  // 7. Academic Ethics & Governance (10%)
  {
    id: 'gov_1',
    dimensionKey: 'governance_academic',
    dimensionTitle: 'Academic Ethics & Governance',
    dimensionWeight: 0.1,
    pointerTitle: 'Ethical Disclosure & Conflict of Interest Transparency',
    description: 'Explicit declarations of funding sources, ethical clearances, data rights, and unbiased integrity.',
  },
  {
    id: 'gov_2',
    dimensionKey: 'governance_academic',
    dimensionTitle: 'Academic Ethics & Governance',
    dimensionWeight: 0.1,
    pointerTitle: 'Peer Accountability & Plagiarism Clearance',
    description: 'Manuscript demonstrates zero uncredited plagiarism, authentic authorship, and stringent peer ethics.',
  },
];

type RatingOption = 'poor' | 'average' | 'good' | 'best' | 'excellent' | 'na';

const RATING_VALUES: Record<RatingOption, { score: number; label: string; badgeClass: string }> = {
  poor: { score: 2.0, label: 'Poor', badgeClass: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300' },
  average: { score: 5.0, label: 'Average', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300' },
  good: { score: 7.5, label: 'Good', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300' },
  best: { score: 9.0, label: 'Best', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300' },
  excellent: { score: 10.0, label: 'Excellent', badgeClass: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300' },
  na: { score: 0, label: 'N/A', badgeClass: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400' },
};

function calculateQrateFromChecklist(answers: Record<string, RatingOption>) {
  const dimMap: Record<string, { totalScore: number; count: number; weight: number; title: string }> = {};

  for (const ptr of CHECKLIST_POINTERS) {
    if (!dimMap[ptr.dimensionKey]) {
      dimMap[ptr.dimensionKey] = { totalScore: 0, count: 0, weight: ptr.dimensionWeight, title: ptr.dimensionTitle };
    }
    const val = answers[ptr.id] || 'best'; // default to 'best' if unrated
    if (val !== 'na') {
      dimMap[ptr.dimensionKey].totalScore += RATING_VALUES[val].score;
      dimMap[ptr.dimensionKey].count += 1;
    }
  }

  let weightedSum = 0;
  let totalEffectiveWeight = 0;
  const dimensionAverages: Record<string, number> = {};

  for (const [key, info] of Object.entries(dimMap)) {
    const avg = info.count > 0 ? info.totalScore / info.count : 8.5;
    dimensionAverages[key] = Math.round(avg * 10) / 10;
    weightedSum += avg * info.weight;
    totalEffectiveWeight += info.weight;
  }

  const overall = totalEffectiveWeight > 0 ? weightedSum / totalEffectiveWeight : 8.8;
  const roundedOverall = Math.round(overall * 10) / 10;

  // Determine Quartile Tier
  let tier = 'Q1';
  let tierDescription = 'Top 25% (High Impact)';
  if (roundedOverall >= 9.0) {
    tier = 'Q1';
    tierDescription = 'Top 25% (High Impact & Global Rigor)';
  } else if (roundedOverall >= 7.5) {
    tier = 'Q2';
    tierDescription = 'Top 50% (Strong Academic Standing)';
  } else if (roundedOverall >= 5.0) {
    tier = 'Q3';
    tierDescription = 'Standard Peer Review Standing';
  } else {
    tier = 'Q4';
    tierDescription = 'Foundational / Requires Editorial Revision';
  }

  return {
    overallScore: roundedOverall,
    tier,
    tierDescription,
    dimensionAverages,
  };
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

  // Interactive Live Evaluation Console State
  const [evaluatingBook, setEvaluatingBook] = React.useState<BookQrateRow | null>(null);
  const [activeChapterIndex, setActiveChapterIndex] = React.useState(0);
  const [readerMode, setReaderMode] = React.useState<'scroll' | 'flip'>('scroll');
  const [fontSize, setFontSize] = React.useState<'sm' | 'base' | 'lg'>('base');
  const [flipPageIndex, setFlipPageIndex] = React.useState(0);

  // Rubric Checklist state: pointerId -> RatingOption
  const [checklistAnswers, setChecklistAnswers] = React.useState<Record<string, RatingOption>>({});
  const [customSummary, setCustomSummary] = React.useState('');

  // Re-assign Modal state
  const [assigningBook, setAssigningBook] = React.useState<BookQrateRow | null>(null);
  const [targetAssessorId, setTargetAssessorId] = React.useState<string>('');

  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  const flash = (tone: 'ok' | 'danger', text: string) => {
    setNotice({ tone, text });
    window.setTimeout(() => setNotice(null), 4000);
  };

  // Open the Checklist evaluation drawer/modal
  const openEvaluationConsole = (book: BookQrateRow) => {
    setEvaluatingBook(book);
    setActiveChapterIndex(0);
    setFlipPageIndex(0);

    // Initialize checklist ratings: if book already has dimensionScores, seed them nicely
    const initialAnswers: Record<string, RatingOption> = {};
    for (const ptr of CHECKLIST_POINTERS) {
      if (book.dimensionScores && book.dimensionScores[ptr.dimensionKey]) {
        const sc = book.dimensionScores[ptr.dimensionKey];
        if (sc >= 9.5) initialAnswers[ptr.id] = 'excellent';
        else if (sc >= 8.5) initialAnswers[ptr.id] = 'best';
        else if (sc >= 7.0) initialAnswers[ptr.id] = 'good';
        else if (sc >= 4.5) initialAnswers[ptr.id] = 'average';
        else initialAnswers[ptr.id] = 'poor';
      } else {
        // High quality default for demonstration
        initialAnswers[ptr.id] = ptr.id.includes('1') ? 'best' : 'good';
      }
    }
    setChecklistAnswers(initialAnswers);
    setCustomSummary(
      book.summaryStatement ||
        `Verified according to WAIMS academic rubric. Strong scholarly grounding, sustainable UN SDG alignment, and reproducible empirical evidence.`
    );
  };

  const closeEvaluationConsole = () => {
    setEvaluatingBook(null);
  };

  // Live Score calculations from checklist
  const currentCalculation = React.useMemo(() => {
    return calculateQrateFromChecklist(checklistAnswers);
  }, [checklistAnswers]);

  const handlePointerRate = (pointerId: string, rating: RatingOption) => {
    setChecklistAnswers((prev) => ({
      ...prev,
      [pointerId]: rating,
    }));
  };

  // Split chapter content into simulated pages for "Flip" mode
  const currentChapter = evaluatingBook?.chapters?.[activeChapterIndex];
  const flipPages = React.useMemo(() => {
    if (!currentChapter?.contentHtml) return ['<p>No manuscript content available.</p>'];
    const paragraphs = currentChapter.contentHtml.split('</p>');
    const pages: string[] = [];
    let currentChunk = '';
    paragraphs.forEach((p, idx) => {
      if (!p.trim()) return;
      currentChunk += p + '</p>';
      if (idx % 2 === 1 || idx === paragraphs.length - 1) {
        pages.push(currentChunk);
        currentChunk = '';
      }
    });
    return pages.length > 0 ? pages : [currentChapter.contentHtml];
  }, [currentChapter]);

  // Finalize Qrate from Checklist
  const handleFinalizeEvaluation = async () => {
    if (!evaluatingBook) return;
    setBusy(true);

    const strengths: string[] = [];
    const recommendations: string[] = [];

    // Synthesize strengths from highest scoring dimensions
    Object.entries(currentCalculation.dimensionAverages).forEach(([dim, sc]) => {
      if (sc >= 8.5) {
        if (dim === 'research_depth') strengths.push('Exemplary epistemological rigor and deep citation framework.');
        if (dim === 'innovation') strengths.push('High conceptual novelty and reproducible methodological design.');
        if (dim === 'social_benefit') strengths.push('Substantial societal benefit, community empowerment, and public welfare impact.');
        if (dim === 'un_sdg_alignment') strengths.push('Precise alignment with United Nations Sustainable Development Goals.');
        if (dim === 'green_environment') strengths.push('Outstanding environmental safeguards and circular sustainability practices.');
        if (dim === 'energy_lens') strengths.push('Demonstrates clean energy efficiency and low-carbon transition innovation.');
        if (dim === 'governance_academic') strengths.push('Flawless academic ethics, clear governance, and zero uncredited plagiarism.');
      } else if (sc < 6.0) {
        if (dim === 'research_depth') recommendations.push('Expand comparative analysis with contemporary international literature.');
        if (dim === 'innovation') recommendations.push('Clarify distinct conceptual novelty beyond standard existing paradigms.');
        if (dim === 'green_environment') recommendations.push('Incorporate detailed ecological footprint and life-cycle reduction data.');
        if (dim === 'un_sdg_alignment') recommendations.push('Formalize measurable targets against UN SDG indicator metrics.');
      }
    });

    if (strengths.length === 0) strengths.push('Meets standard academic peer-review criteria.');
    if (recommendations.length === 0) recommendations.push('Proceed with public digital catalog release and verifiable certificate issuance.');

    const res = await directScoreAction({
      bookId: evaluatingBook.bookId,
      bookTitle: evaluatingBook.bookTitle,
      assessmentId: evaluatingBook.assessmentId,
      overallScore: currentCalculation.overallScore,
      gradeBand: currentCalculation.tier,
      summaryStatement: customSummary,
      dimensionScores: currentCalculation.dimensionAverages,
      checkpointAnswers: checklistAnswers,
      strengths,
      recommendations,
    });

    setBusy(false);
    if (!res.ok) {
      flash('danger', res.message || 'Failed to finalize Qrate assessment.');
      return;
    }

    setRows((prev) =>
      prev.map((r) => {
        if (r.bookId === evaluatingBook.bookId) {
          return {
            ...r,
            overallScore: currentCalculation.overallScore,
            gradeBand: currentCalculation.tier,
            status: 'confirmed',
            assessorName: `${currentUserName} (${isSuperAdmin ? 'Super Admin' : 'Assessor'})`,
            dimensionScores: currentCalculation.dimensionAverages,
            summaryStatement: customSummary,
          };
        }
        return r;
      })
    );

    flash('ok', `Qrate Score ${currentCalculation.overallScore} (${currentCalculation.tier}) finalized for "${evaluatingBook.bookTitle}"!`);
    closeEvaluationConsole();
  };

  // Re-assign Assessor handler
  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningBook) return;
    setBusy(true);

    const res = await assignAssessorAction({
      bookId: assigningBook.bookId,
      assessmentId: assigningBook.assessmentId,
      assessorId: targetAssessorId || undefined,
    });

    setBusy(false);
    if (!res.ok) {
      flash('danger', res.message || 'Failed to update assignment.');
      return;
    }

    const assignedEmployee = employees.find((e) => e.id === targetAssessorId);
    const newAssessorName = assignedEmployee ? assignedEmployee.name : `${currentUserName} (Super Admin - Fallback)`;

    setRows((prev) =>
      prev.map((r) => {
        if (r.bookId === assigningBook.bookId) {
          return {
            ...r,
            assessorId: targetAssessorId || undefined,
            assessorName: newAssessorName,
            isAutoAssignedToSuperAdmin: !targetAssessorId,
          };
        }
        return r;
      })
    );

    flash('ok', `Assigned "${assigningBook.bookTitle}" to ${newAssessorName}.`);
    setAssigningBook(null);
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

  return (
    <div className="space-y-6">
      {notice && (
        <div
          className={`flex items-center gap-3 p-4 rounded-xl border text-sm font-medium ${
            notice.tone === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800'
              : 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/30 dark:text-red-300 dark:border-red-800'
          }`}
        >
          {notice.tone === 'ok' ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" /> : <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Average Qrate Score</div>
            <div className="text-2xl font-bold mt-1 text-slate-900 dark:text-white flex items-center gap-2">
              {avgScore} <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200">Tier Q1</span>
            </div>
            <div className="text-xs text-slate-400 mt-0.5">Standard academic benchmark</div>
          </div>
          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl text-amber-600">
            <Star className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Confirmed Books</div>
            <div className="text-2xl font-bold mt-1 text-slate-900 dark:text-white">{confirmedCount} books</div>
            <div className="text-xs text-slate-400 mt-0.5">Published with official badges</div>
          </div>
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl text-emerald-600">
            <Award className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Drafts & Pending</div>
            <div className="text-2xl font-bold mt-1 text-slate-900 dark:text-white">{draftCount + unassessedCount} awaiting</div>
            <div className="text-xs text-slate-400 mt-0.5">{draftCount} AI drafts, {unassessedCount} pending</div>
          </div>
          <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-xl text-blue-600">
            <Sparkles className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Team Feasibility</div>
            <div className="text-2xl font-bold mt-1 text-slate-900 dark:text-white">{employees.length} staff members</div>
            <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">Auto-fallback to Super Admin active</div>
          </div>
          <div className="p-3 bg-purple-50 dark:bg-purple-950/40 rounded-xl text-purple-600">
            <Users className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab('books')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors flex items-center gap-2 ${
              activeTab === 'books'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Books & Assessment Queue ({rows.length})
          </button>
          <button
            onClick={() => setActiveTab('team')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors flex items-center gap-2 ${
              activeTab === 'team'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            Employee Workload & Roles ({employees.length})
          </button>
        </div>

        {isSuperAdmin && (
          <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
            <ShieldCheck className="w-4 h-4" />
            Super Admin Execution Mode: Direct Evaluation & Override Active
          </div>
        )}
      </div>

      {/* Tab Content 1: Books Queue */}
      {activeTab === 'books' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search by book title or author..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-2">
              Showing {filteredRows.length} manuscripts
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3.5 px-4">Book Title & Author</th>
                  <th className="py-3.5 px-4">Assessor / Feasibility</th>
                  <th className="py-3.5 px-4">Qrate Score</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {filteredRows.map((row) => (
                  <tr key={row.bookId} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-4 px-4 font-medium text-slate-900 dark:text-white max-w-xs">
                      <div className="truncate font-semibold text-base">{row.bookTitle}</div>
                      <div className="text-xs text-slate-400">Author: {row.authorName}</div>
                      {row.chapters && row.chapters.length > 0 && (
                        <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5 flex items-center gap-1">
                          <BookOpen className="w-3 h-3" /> {row.chapters.length} chapters available for live reader
                        </div>
                      )}
                    </td>

                    <td className="py-4 px-4">
                      <div className="flex flex-col gap-1">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 text-blue-500" />
                          {row.assessorName || 'Unassigned'}
                        </div>
                        {row.isAutoAssignedToSuperAdmin && (
                          <span className="inline-flex items-center text-[11px] text-purple-700 dark:text-purple-300 font-medium bg-purple-50 dark:bg-purple-950/40 px-2 py-0.5 rounded-full border border-purple-200 dark:border-purple-800 w-fit">
                            Auto-fallback: Super Admin
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      {row.status === 'confirmed' || row.status === 'draft' ? (
                        <div className="flex items-center gap-2">
                          <div className="font-bold text-slate-900 dark:text-white text-base">
                            {row.overallScore.toFixed(1)}
                          </div>
                          <span className="px-2 py-0.5 text-xs font-bold rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200">
                            {row.gradeBand}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-xs italic">Not scored</span>
                      )}
                    </td>

                    <td className="py-4 px-4">
                      {row.status === 'confirmed' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                          <Check className="w-3 h-3" /> Confirmed
                        </span>
                      ) : row.status === 'draft' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                          AI Draft
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700">
                          Pending
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-4 text-right space-x-2">
                      <button
                        onClick={() => openEvaluationConsole(row)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Checklist & Live View
                      </button>

                      {isSuperAdmin && (
                        <button
                          onClick={() => {
                            setAssigningBook(row);
                            setTargetAssessorId(row.assessorId || '');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition-colors"
                        >
                          <Users className="w-3.5 h-3.5" />
                          Assign
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab Content 2: Team Workload */}
      {activeTab === 'team' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Editorial & Assessor Workload</h2>
              <p className="text-xs text-slate-500">
                Staff members authorized to assess manuscripts. If a role is missing or unassigned, tasks automatically assign to Super Admin.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {employees.map((emp) => (
              <div
                key={emp.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">{emp.name}</span>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-200 capitalize">
                      {emp.role.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-1">{emp.email}</div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-500">Currently Assigned:</span>
                  <span className="font-bold text-slate-900 dark:text-white px-2 py-0.5 rounded bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600">
                    {emp.assignedCount} books
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SPLIT-SCREEN LIVE EVALUATION CONSOLE (LIVE VIEW + CHECKLIST) */}
      {evaluatingBook && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-950 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-7xl h-[94vh] flex flex-col overflow-hidden">
            {/* Top Bar */}
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-emerald-600 text-white">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate max-w-md sm:max-w-xl">
                      {evaluatingBook.bookTitle}
                    </h2>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 font-semibold border border-purple-200 dark:border-purple-800">
                      Author: {evaluatingBook.authorName}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                    <span>Evaluator Authority: <strong className="text-slate-800 dark:text-slate-200">{currentUserName} ({isSuperAdmin ? 'Super Admin' : 'Assessor'})</strong></span>
                    <span>•</span>
                    <span className="text-emerald-600 font-medium">Split-Screen Live View & Checklist</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {/* Live Floating Score Pill */}
                <div className="hidden sm:flex items-center gap-2 bg-white dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                  <div className="text-xs text-slate-500">Live Qrate:</div>
                  <div className="text-base font-extrabold text-emerald-600">{currentCalculation.overallScore} / 10</div>
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    {currentCalculation.tier}
                  </span>
                </div>

                <button
                  onClick={closeEvaluationConsole}
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 dark:hover:text-white dark:hover:bg-slate-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Split Screen Workspace */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
              {/* LEFT COLUMN: LIVE MANUSCRIPT READER (SCROLL OR FLIP) */}
              <div className="lg:col-span-6 border-r border-slate-200 dark:border-slate-800 flex flex-col bg-slate-50/60 dark:bg-slate-900/40 overflow-hidden">
                {/* Reader Toolbar */}
                <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 text-xs">
                  {/* Chapter Selector */}
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-500">Chapter:</span>
                    <select
                      value={activeChapterIndex}
                      onChange={(e) => {
                        setActiveChapterIndex(Number(e.target.value));
                        setFlipPageIndex(0);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium focus:outline-none"
                    >
                      {evaluatingBook.chapters?.map((ch, idx) => (
                        <option key={ch.id} value={idx}>
                          {ch.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Mode & Font Controls */}
                  <div className="flex items-center gap-2">
                    {/* Mode Toggle: Scroll vs Flip */}
                    <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                      <button
                        onClick={() => setReaderMode('scroll')}
                        className={`px-2 py-1 rounded-md font-medium transition-colors ${
                          readerMode === 'scroll'
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                        }`}
                        title="Continuous Scroll Mode"
                      >
                        Scroll View
                      </button>
                      <button
                        onClick={() => setReaderMode('flip')}
                        className={`px-2 py-1 rounded-md font-medium transition-colors ${
                          readerMode === 'flip'
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                        }`}
                        title="Page Flip / Page-by-Page Mode"
                      >
                        Book Flip Mode
                      </button>
                    </div>

                    {/* Font Size */}
                    <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
                      <button
                        onClick={() => setFontSize('sm')}
                        className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${fontSize === 'sm' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-500'}`}
                      >
                        A-
                      </button>
                      <button
                        onClick={() => setFontSize('base')}
                        className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${fontSize === 'base' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-500'}`}
                      >
                        A
                      </button>
                      <button
                        onClick={() => setFontSize('lg')}
                        className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${fontSize === 'lg' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-500'}`}
                      >
                        A+
                      </button>
                    </div>
                  </div>
                </div>

                {/* Reader Viewport */}
                <div className="flex-1 overflow-y-auto p-6 sm:p-8">
                  {readerMode === 'scroll' ? (
                    <div
                      className={`max-w-2xl mx-auto prose dark:prose-invert leading-relaxed ${
                        fontSize === 'sm' ? 'text-xs' : fontSize === 'lg' ? 'text-base' : 'text-sm'
                      }`}
                    >
                      <div className="mb-4 pb-3 border-b border-slate-200 dark:border-slate-800">
                        <span className="text-xs uppercase font-semibold text-emerald-600 dark:text-emerald-400">
                          Live Manuscript Preview
                        </span>
                        <h1 className="text-xl font-bold mt-1 text-slate-900 dark:text-white">
                          {currentChapter?.title || 'Chapter 1'}
                        </h1>
                        <div className="text-xs text-slate-400 mt-1">
                          Approx. {currentChapter?.wordCount || 2400} words • Peer review stream
                        </div>
                      </div>

                      <div
                        className="space-y-4 text-slate-700 dark:text-slate-300"
                        dangerouslySetInnerHTML={{
                          __html: currentChapter?.contentHtml || '<p>Manuscript contents loading...</p>',
                        }}
                      />
                    </div>
                  ) : (
                    /* Page Flip Mode */
                    <div className="max-w-2xl mx-auto h-full flex flex-col justify-between">
                      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-md flex-1 overflow-y-auto">
                        <div className="flex items-center justify-between text-xs text-slate-400 mb-4 pb-2 border-b border-slate-100 dark:border-slate-800">
                          <span className="font-semibold text-slate-600 dark:text-slate-300">{currentChapter?.title}</span>
                          <span>
                            Page {flipPageIndex + 1} of {flipPages.length}
                          </span>
                        </div>

                        <div
                          className={`prose dark:prose-invert leading-relaxed space-y-4 text-slate-800 dark:text-slate-200 ${
                            fontSize === 'sm' ? 'text-xs' : fontSize === 'lg' ? 'text-base' : 'text-sm'
                          }`}
                          dangerouslySetInnerHTML={{
                            __html: flipPages[flipPageIndex] || '<p>Page end.</p>',
                          }}
                        />
                      </div>

                      {/* Flip Navigation Bar */}
                      <div className="flex items-center justify-between pt-4 mt-2">
                        <button
                          disabled={flipPageIndex === 0}
                          onClick={() => setFlipPageIndex((p) => Math.max(0, p - 1))}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 disabled:opacity-40 flex items-center gap-1 hover:bg-slate-50 transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" /> Previous Page
                        </button>

                        <div className="text-xs text-slate-500 font-medium">
                          Flip or read with keyboard arrow keys
                        </div>

                        <button
                          disabled={flipPageIndex >= flipPages.length - 1}
                          onClick={() => setFlipPageIndex((p) => Math.min(flipPages.length - 1, p + 1))}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 disabled:opacity-40 flex items-center gap-1 hover:bg-slate-50 transition-colors"
                        >
                          Next Page <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT COLUMN: INTERACTIVE QRATE CHECKLIST & REAL-TIME AGGREGATION */}
              <div className="lg:col-span-6 flex flex-col bg-white dark:bg-slate-950 overflow-hidden">
                {/* Score Summary Header Card */}
                <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-br from-emerald-50/50 via-white to-blue-50/30 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        Evaluated Score & Quartile
                      </div>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                          {currentCalculation.overallScore}
                        </span>
                        <span className="text-sm font-semibold text-slate-400">/ 10.0</span>
                        <span className="ml-2 px-2.5 py-0.5 rounded-md text-xs font-bold bg-emerald-600 text-white shadow-xs">
                          {currentCalculation.tier}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{currentCalculation.tierDescription}</div>
                    </div>

                    <div className="text-right">
                      <div className="text-xs text-slate-400">Rubric Progress</div>
                      <div className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                        {Object.keys(checklistAnswers).length} / {CHECKLIST_POINTERS.length} rated
                      </div>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden mt-3">
                    <div
                      className="bg-emerald-500 h-full transition-all duration-300 rounded-full"
                      style={{ width: `${(currentCalculation.overallScore / 10) * 100}%` }}
                    />
                  </div>
                </div>

                {/* Checklist Pointers List */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
                  {/* Group pointers by dimension */}
                  {Array.from(new Set(CHECKLIST_POINTERS.map((p) => p.dimensionKey))).map((dimKey) => {
                    const group = CHECKLIST_POINTERS.filter((p) => p.dimensionKey === dimKey);
                    const dimTitle = group[0].dimensionTitle;
                    const dimWeight = Math.round(group[0].dimensionWeight * 100);
                    const avgScore = currentCalculation.dimensionAverages[dimKey] ?? 8.5;

                    return (
                      <div
                        key={dimKey}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 p-4 space-y-4"
                      >
                        <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
                          <div className="flex items-center gap-2">
                            {dimKey === 'un_sdg_alignment' ? (
                              <Globe className="w-4 h-4 text-blue-600" />
                            ) : dimKey === 'green_environment' ? (
                              <Leaf className="w-4 h-4 text-emerald-600" />
                            ) : dimKey === 'energy_lens' ? (
                              <Zap className="w-4 h-4 text-amber-500" />
                            ) : (
                              <Star className="w-4 h-4 text-purple-600" />
                            )}
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{dimTitle}</h3>
                            <span className="text-[11px] font-semibold text-slate-400 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                              Weight {dimWeight}%
                            </span>
                          </div>
                          <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                            {avgScore.toFixed(1)} / 10.0
                          </div>
                        </div>

                        {/* Pointers inside this dimension */}
                        <div className="space-y-4">
                          {group.map((ptr) => {
                            const currentVal = checklistAnswers[ptr.id] || 'best';

                            return (
                              <div key={ptr.id} className="space-y-2 bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200/60 dark:border-slate-800/80">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                      {ptr.pointerTitle}
                                      {ptr.sdgTag && (
                                        <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                          {ptr.sdgTag}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{ptr.description}</p>
                                  </div>
                                </div>

                                {/* Category Rating Options */}
                                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                  {(['poor', 'average', 'good', 'best', 'excellent', 'na'] as RatingOption[]).map((opt) => {
                                    const meta = RATING_VALUES[opt];
                                    const isSelected = currentVal === opt;

                                    return (
                                      <button
                                        key={opt}
                                        type="button"
                                        onClick={() => handlePointerRate(ptr.id, opt)}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                                          isSelected
                                            ? `${meta.badgeClass} ring-2 ring-emerald-500 shadow-xs font-bold scale-[1.02]`
                                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100'
                                        }`}
                                      >
                                        {meta.label} {opt !== 'na' && `(${meta.score})`}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}

                  {/* Official Evaluation Summary Box */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-slate-50/50 dark:bg-slate-900/50 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-emerald-600" />
                        Official Assessor Synthesis & Recommendation
                      </label>
                      <span className="text-[11px] text-slate-400">Included on official certificate</span>
                    </div>
                    <textarea
                      rows={3}
                      value={customSummary}
                      onChange={(e) => setCustomSummary(e.target.value)}
                      className="w-full text-xs p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 leading-relaxed"
                      placeholder="Write the official editorial rationale and evaluation summary..."
                    />
                  </div>
                </div>

                {/* Drawer Footer Actions */}
                <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={closeEvaluationConsole}
                    className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    Cancel
                  </button>

                  <div className="flex items-center gap-3">
                    <div className="text-xs text-right hidden sm:block">
                      <div className="font-bold text-slate-900 dark:text-white">
                        Final Score: {currentCalculation.overallScore} / 10.0
                      </div>
                      <div className="text-[11px] text-emerald-600">Tier {currentCalculation.tier} Confirmed</div>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleFinalizeEvaluation}
                      className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
                    >
                      {busy ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Finalizing Assessment...
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4" /> Finalize & Publish Qrate Score
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RE-ASSIGN ASSESSOR MODAL */}
      {assigningBook && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-slate-900 dark:text-white">Assign Evaluation Duty</h3>
              </div>
              <button
                onClick={() => setAssigningBook(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 mb-4">
              Select an assessor or editor for <strong className="text-slate-800 dark:text-slate-200">"{assigningBook.bookTitle}"</strong>.
              If left blank or if the user is unassigned, evaluation automatically falls back to Super Admin.
            </p>

            <form onSubmit={handleAssignSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Assignee
                </label>
                <select
                  value={targetAssessorId}
                  onChange={(e) => setTargetAssessorId(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Auto-fallback to Super Admin ({currentUserName})</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.role.replace('_', ' ')}) - {emp.assignedCount} currently assigned
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssigningBook(null)}
                  className="px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-colors flex items-center gap-1.5 disabled:opacity-50"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserCheck className="w-3.5 h-3.5" />}
                  Confirm Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
