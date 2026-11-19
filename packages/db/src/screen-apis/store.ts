import crypto from 'node:crypto';
import type {
  AudioAddon,
  BookReview,
  AudioBadge,
  ProfileBuilderData,
  ProfileBuilderVersion,
  PressRelease,
  PressReleaseStatus,
  CopyrightRegistration,
  PeriodicalIssue,
  CallForPapers,
  SubmitReviewInput,
  ChapterReviewAction,
  InstitutionResearchMetrics,
  ResearchPublicationRecord,
  BroadcastMediaRecord,
  SaveBroadcastMediaInput,
  OrderPressReleaseInput,
  UpdateCopyrightTrackingInput,
  CreatePeriodicalIssueInput,
  CreateCallForPapersInput,
} from '@waims/types';
import { validateProfileBuilderGuardrails, generateNewsArticleJsonLd } from '@waims/types';

export class ScreenApisStore {
  private audioAddons = new Map<string, AudioAddon[]>();
  private reviews = new Map<string, BookReview[]>();
  private audioBadges = new Map<string, AudioBadge>();
  private chapterReviewHistory: Array<{
    institutionId: string;
    chapterId: string;
    action: string;
    newOrder?: number;
    feedback?: string;
    auditedAt: string;
  }> = [];
  private profileBuilders = new Map<string, ProfileBuilderData>();
  private profileBuilderVersions = new Map<string, ProfileBuilderVersion[]>();
  private researchPublications = new Map<string, ResearchPublicationRecord[]>();
  private broadcastMedia = new Map<string, BroadcastMediaRecord>();
  private pressReleases: PressRelease[] = [];
  private copyrights = new Map<string, CopyrightRegistration>();
  private issues = new Map<string, PeriodicalIssue[]>();
  private cfps = new Map<string, CallForPapers[]>();

  public clear(): void {
    this.audioAddons.clear();
    this.reviews.clear();
    this.audioBadges.clear();
    this.chapterReviewHistory = [];
    this.profileBuilders.clear();
    this.profileBuilderVersions.clear();
    this.researchPublications.clear();
    this.broadcastMedia.clear();
    this.pressReleases = [];
    this.copyrights.clear();
    this.issues.clear();
    this.cfps.clear();
  }

  // P3-T05 Audio Add-ons
  public getAudioAddons(bookId: string): AudioAddon[] {
    if (!this.audioAddons.has(bookId)) {
      this.audioAddons.set(bookId, [
        {
          id: `addon-${bookId}-ai`,
          bookId,
          name: 'AI Neural Narration (ElevenLabs / Azure HD)',
          type: 'ai_narration',
          price: 2999,
          currency: 'INR',
          status: 'available',
        },
        {
          id: `addon-${bookId}-human`,
          bookId,
          name: 'Studio Human Narration (Voice Artist)',
          type: 'human_narration',
          price: 14999,
          currency: 'INR',
          status: 'available',
        },
        {
          id: `addon-${bookId}-sync`,
          bookId,
          name: 'Karaoke Read-Along Word Alignment',
          type: 'read_along_sync',
          price: 1499,
          currency: 'INR',
          status: 'available',
        },
      ]);
    }
    return this.audioAddons.get(bookId)!;
  }

  public orderAudioAddon(bookId: string, addonType: string): AudioAddon {
    const list = this.getAudioAddons(bookId);
    const item = list.find((a) => a.type === addonType);
    if (!item) {
      throw new Error('ADDON_NOT_FOUND');
    }
    item.status = 'ordered';
    return item;
  }

  // P3-T07 Reviews & Ratings
  public getBookReviews(bookId: string): {
    reviews: BookReview[];
    averageRating: number;
    totalCount: number;
  } {
    const list = (this.reviews.get(bookId) || []).filter((r) => r.status === 'approved');
    const totalCount = list.length;
    const averageRating = totalCount
      ? Number((list.reduce((acc, r) => acc + r.rating, 0) / totalCount).toFixed(1))
      : 0;
    return { reviews: list, averageRating, totalCount };
  }

  public submitReview(
    bookId: string,
    userId: string,
    userName: string,
    input: SubmitReviewInput,
  ): BookReview {
    const list = this.reviews.get(bookId) || [];
    const item: BookReview = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      bookId,
      userId,
      userName,
      rating: input.rating,
      title: input.title,
      body: input.body,
      verifiedReader: true,
      helpfulVotes: 0,
      reportedCount: 0,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    list.push(item);
    this.reviews.set(bookId, list);
    return item;
  }

  public moderateReview(reviewId: string, action: 'approved' | 'rejected'): BookReview | null {
    for (const [, list] of this.reviews.entries()) {
      const found = list.find((r) => r.id === reviewId);
      if (found) {
        found.status = action;
        return found;
      }
    }
    return null;
  }

  public listPendingReviews(): BookReview[] {
    const pending: BookReview[] = [];
    for (const [, list] of this.reviews.entries()) {
      pending.push(...list.filter((r) => r.status === 'pending'));
    }
    return pending;
  }

  // P3-T08 Audio Badges
  public getAudioBadge(bookId: string): AudioBadge {
    return (
      this.audioBadges.get(bookId) ?? {
        bookId,
        hasAudio: false,
      }
    );
  }

  public setAudioBadge(badge: AudioBadge): AudioBadge {
    this.audioBadges.set(badge.bookId, badge);
    return badge;
  }

  // P4-T04 Chapter Review Action
  public reviewChapterAction(institutionId: string, action: ChapterReviewAction) {
    const entry = {
      institutionId,
      chapterId: action.chapterId,
      action: action.action,
      newOrder: action.newOrder,
      feedback: action.feedback,
      auditedAt: new Date().toISOString(),
    };
    this.chapterReviewHistory.push(entry);
    return {
      ok: true,
      institutionId,
      action: action.action,
      chapterId: action.chapterId,
      historyCount: this.chapterReviewHistory.filter((h) => h.institutionId === institutionId).length,
      auditedAt: entry.auditedAt,
    };
  }

  public getChapterReviewHistory(institutionId: string) {
    return this.chapterReviewHistory.filter((h) => h.institutionId === institutionId);
  }

  // P4-T06 Profile Builder Data, Guardrails & Versioning
  public getProfileBuilderData(institutionId: string): ProfileBuilderData | null {
    return this.profileBuilders.get(institutionId) ?? null;
  }

  public saveProfileBuilderData(data: ProfileBuilderData): ProfileBuilderData {
    const guardrailCheck = validateProfileBuilderGuardrails(data.puckBlocks);
    if (!guardrailCheck.valid) {
      throw new Error(`GUARDRAIL_VIOLATION: ${guardrailCheck.errors.join('; ')}`);
    }

    const existing = this.profileBuilders.get(data.institutionId);
    const updated: ProfileBuilderData = {
      ...data,
      versions: existing?.versions ?? data.versions ?? [],
    };
    this.profileBuilders.set(data.institutionId, updated);
    return updated;
  }

  public publishProfileBuilder(
    institutionId: string,
    options?: { publishedBy?: string; changelog?: string },
  ): ProfileBuilderData {
    const current = this.profileBuilders.get(institutionId);
    if (!current) {
      throw new Error('PROFILE_BUILDER_NOT_FOUND');
    }

    const guardrailCheck = validateProfileBuilderGuardrails(current.puckBlocks);
    if (!guardrailCheck.valid) {
      throw new Error(`GUARDRAIL_VIOLATION: ${guardrailCheck.errors.join('; ')}`);
    }

    const newVersionNum = current.version + 1;
    const versionRecord: ProfileBuilderVersion = {
      version: current.version,
      puckBlocks: current.puckBlocks,
      publishedAt: new Date().toISOString(),
      publishedBy: options?.publishedBy || 'admin',
      changelog: options?.changelog || `Published version ${current.version}`,
    };

    const versions = this.profileBuilderVersions.get(institutionId) ?? [];
    versions.push(versionRecord);
    this.profileBuilderVersions.set(institutionId, versions);

    const publishedData: ProfileBuilderData = {
      ...current,
      version: newVersionNum,
      published: true,
      versions,
      updatedAt: new Date().toISOString(),
    };
    this.profileBuilders.set(institutionId, publishedData);
    return publishedData;
  }

  public getProfileBuilderVersions(institutionId: string): ProfileBuilderVersion[] {
    return this.profileBuilderVersions.get(institutionId) ?? [];
  }

  public rollbackProfileBuilder(institutionId: string, targetVersion: number): ProfileBuilderData {
    const current = this.profileBuilders.get(institutionId);
    if (!current) {
      throw new Error('PROFILE_BUILDER_NOT_FOUND');
    }
    const versions = this.profileBuilderVersions.get(institutionId) ?? [];
    const target = versions.find((v) => v.version === targetVersion);
    if (!target) {
      throw new Error('VERSION_NOT_FOUND');
    }

    const restored: ProfileBuilderData = {
      ...current,
      puckBlocks: target.puckBlocks,
      version: current.version + 1,
      updatedAt: new Date().toISOString(),
    };
    this.profileBuilders.set(institutionId, restored);
    return restored;
  }

  // P4-T07 Research Dashboard Metrics & NAAC/NIRF Exports
  public getInstitutionResearchMetrics(institutionId: string): InstitutionResearchMetrics {
    const pubs = this.getInstitutionPublications(institutionId);
    const totalPubs = pubs.length;
    const totalCitations = pubs.reduce((sum, p) => sum + (p.citations || 0), 0);
    const avgQrate = totalPubs
      ? Number((pubs.reduce((sum, p) => sum + p.qrateScore, 0) / totalPubs).toFixed(1))
      : 0;
    const openAccessCount = pubs.filter((p) => p.openAccess).length;
    const openAccessRatio = totalPubs ? Number((openAccessCount / totalPubs).toFixed(2)) : 0;

    const deptMap: Record<string, number> = {};
    const yearMap: Record<number, number> = {};
    const qrateDist: Record<string, number> = {};

    for (const p of pubs) {
      deptMap[p.department] = (deptMap[p.department] || 0) + 1;
      yearMap[p.year] = (yearMap[p.year] || 0) + 1;
      qrateDist[p.qrateBand] = (qrateDist[p.qrateBand] || 0) + 1;
    }

    const byDepartment = Object.entries(deptMap).map(([department, count]) => ({ department, count }));
    const byYear = Object.entries(yearMap)
      .map(([year, count]) => ({ year: Number(year), count }))
      .sort((a, b) => b.year - a.year);

    return {
      institutionId,
      institutionName: `Institution ${institutionId}`,
      totalPublications: totalPubs,
      totalCitations,
      averageQrateScore: avgQrate,
      openAccessCount,
      openAccessRatio,
      facultyScholarsCount: Math.max(12, totalPubs * 3),
      activeProjectsCount: Math.max(4, totalPubs),
      byDepartment,
      byYear,
      qrateDistribution: qrateDist,
      generatedAt: new Date().toISOString(),
    };
  }

  public getInstitutionPublications(institutionId: string): ResearchPublicationRecord[] {
    if (!this.researchPublications.has(institutionId)) {
      this.researchPublications.set(institutionId, [
        {
          id: `pub-${institutionId}-1`,
          title: 'Quantum Key Distribution in Urban Heterogeneous Topologies',
          authors: ['Dr. V. Sharma', 'Prof. A. Ray'],
          department: 'Computer Science & Engineering',
          publicationType: 'monograph',
          identifier: '978-93-98765-43-2',
          doi: '10.1000/182/cs-qkd-2026',
          year: 2026,
          qrateScore: 94.5,
          qrateBand: 'A+++',
          openAccess: true,
          citations: 18,
        },
        {
          id: `pub-${institutionId}-2`,
          title: 'Bio-inspired Algorithmic Models for Agronomic Pest Prediction',
          authors: ['Dr. P. Deshmukh', 'K. Sen'],
          department: 'Biotechnology',
          publicationType: 'article',
          identifier: '2345-6789',
          doi: '10.1000/182/bt-bio-2025',
          year: 2025,
          qrateScore: 89.0,
          qrateBand: 'A+',
          openAccess: true,
          citations: 42,
        },
        {
          id: `pub-${institutionId}-3`,
          title: 'Contemporary Linguistics and Multimodal Corpus Preservation',
          authors: ['Prof. N. Kulkarni'],
          department: 'Humanities & Social Sciences',
          publicationType: 'book',
          identifier: '978-93-98765-11-1',
          doi: '10.1000/182/hss-ling-2024',
          year: 2024,
          qrateScore: 82.5,
          qrateBand: 'A',
          openAccess: false,
          citations: 9,
        },
      ]);
    }
    return this.researchPublications.get(institutionId)!;
  }

  public getInstitutionResearchExport(institutionId: string): string {
    const pubs = this.getInstitutionPublications(institutionId);
    const headers = [
      'Sl No',
      'Title',
      'Authors',
      'Department',
      'Publication Type',
      'Identifier',
      'DOI',
      'Year',
      'Qrate Score',
      'Qrate Band',
      'Open Access',
      'Citations',
    ];

    const escapeCsv = (val: string | number | boolean) => {
      const str = String(val);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const rows = pubs.map((p, idx) => [
      idx + 1,
      escapeCsv(p.title),
      escapeCsv(p.authors.join('; ')),
      escapeCsv(p.department),
      escapeCsv(p.publicationType),
      escapeCsv(p.identifier),
      escapeCsv(p.doi || 'N/A'),
      p.year,
      p.qrateScore,
      escapeCsv(p.qrateBand),
      p.openAccess ? 'Yes' : 'No',
      p.citations,
    ]);

    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }

  // P5-T04 Broadcast Media Upload & Audio Summary
  public getBroadcastMedia(broadcastId: string): BroadcastMediaRecord | null {
    return this.broadcastMedia.get(broadcastId) ?? null;
  }

  public saveBroadcastMedia(
    broadcastId: string,
    input: SaveBroadcastMediaInput,
    uploadedBy = 'media_team',
  ): BroadcastMediaRecord {
    const existing = this.broadcastMedia.get(broadcastId);
    const item: BroadcastMediaRecord = {
      id: existing?.id || `bcast-med-${crypto.randomUUID().slice(0, 8)}`,
      broadcastId,
      videoUrl: input.videoUrl,
      youtubeUrl: input.youtubeUrl,
      durationSeconds: input.durationSeconds,
      transcript: input.transcript,
      chapters: input.chapters,
      audioSummaryUrl: input.audioSummaryUrl,
      audioSummaryDurationSeconds: input.audioSummaryDurationSeconds,
      keyTakeaways: input.keyTakeaways,
      uploadedBy,
      status: input.status,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.broadcastMedia.set(broadcastId, item);
    return item;
  }

  // P5-T09 Press Releases
  public getPressReleases(filters?: { bookId?: string; status?: string }): PressRelease[] {
    let list = [...this.pressReleases];
    if (filters?.bookId) {
      list = list.filter((p) => p.bookId === filters.bookId);
    }
    if (filters?.status) {
      list = list.filter((p) => p.status === filters.status);
    }
    return list;
  }

  public getPressReleaseById(
    id: string,
    baseUrl = 'https://waims.org',
  ): (PressRelease & { newsArticleJsonLd?: Record<string, unknown> }) | null {
    const pr = this.pressReleases.find((p) => p.id === id);
    if (!pr) return null;
    return {
      ...pr,
      newsArticleJsonLd: generateNewsArticleJsonLd(pr, `${baseUrl}/newsroom/releases/${pr.id}`),
    };
  }

  public createPressRelease(input: Omit<PressRelease, 'id' | 'createdAt'>): PressRelease {
    const item: PressRelease = {
      id: `pr-${crypto.randomUUID().slice(0, 8)}`,
      ...input,
      createdAt: new Date().toISOString(),
    };
    this.pressReleases.push(item);
    return item;
  }

  public orderPressRelease(input: OrderPressReleaseInput): PressRelease {
    const item: PressRelease = {
      id: `pr-${crypto.randomUUID().slice(0, 8)}`,
      bookId: input.bookId,
      headline: input.headline,
      body: input.body,
      targetOutlets: input.targetOutlets,
      status: 'ordered',
      createdAt: new Date().toISOString(),
    };
    this.pressReleases.push(item);
    return item;
  }

  public updatePressReleaseStatus(
    id: string,
    status: PressReleaseStatus,
    options?: { editorNotes?: string; reviewedBy?: string },
  ): PressRelease | null {
    const pr = this.pressReleases.find((p) => p.id === id);
    if (!pr) return null;
    pr.status = status;
    if (options?.editorNotes) pr.editorNotes = options.editorNotes;
    if (options?.reviewedBy) pr.reviewedBy = options.reviewedBy;
    pr.updatedAt = new Date().toISOString();
    return pr;
  }

  // P6-T05 Copyright Registration
  public getCopyright(bookId: string): CopyrightRegistration | null {
    return this.copyrights.get(bookId) ?? null;
  }

  public submitCopyright(bookId: string, diaryNumber?: string): CopyrightRegistration {
    const assignedDiary =
      diaryNumber || `IN-ROC-${Math.floor(100000 + Math.random() * 900000)}/2026-CO`;
    const item: CopyrightRegistration = {
      id: `cr-${bookId}`,
      bookId,
      diaryNumber: assignedDiary,
      status: 'submitted',
      filedAt: new Date().toISOString(),
      documentsChecklist: {
        authorNoc: true,
        manuscriptCopy: true,
        idProof: true,
        powerOfAttorney: true,
      },
      trackingHistory: [
        {
          status: 'submitted',
          timestamp: new Date().toISOString(),
          notes: 'Application submitted with verified document package.',
          updatedBy: 'system',
        },
      ],
      disclaimer: 'WAIMS assists with registration; all copyright remains exclusively with the author.',
      updatedAt: new Date().toISOString(),
    };
    this.copyrights.set(bookId, item);
    return item;
  }

  public updateCopyrightTracking(
    bookId: string,
    updates: UpdateCopyrightTrackingInput,
    actor = 'admin',
  ): CopyrightRegistration | null {
    const reg = this.copyrights.get(bookId);
    if (!reg) return null;

    reg.status = updates.status;
    if (updates.diaryNumber) reg.diaryNumber = updates.diaryNumber;
    if (updates.certificateUrl) reg.certificateUrl = updates.certificateUrl;
    if (updates.statusNotes) reg.statusNotes = updates.statusNotes;
    if (updates.documentsChecklist) {
      reg.documentsChecklist = {
        ...reg.documentsChecklist,
        ...updates.documentsChecklist,
      };
    }
    reg.trackingHistory.push({
      status: updates.status,
      timestamp: new Date().toISOString(),
      notes: updates.statusNotes,
      updatedBy: actor,
    });
    reg.updatedAt = new Date().toISOString();
    return reg;
  }

  // P7-T09 Periodical Issues & CFP
  public getPeriodicalIssues(periodicalId: string): PeriodicalIssue[] {
    return this.issues.get(periodicalId) ?? [];
  }

  public addPeriodicalIssue(issue: PeriodicalIssue): PeriodicalIssue {
    const current = this.issues.get(issue.periodicalId) ?? [];
    current.push(issue);
    this.issues.set(issue.periodicalId, current);
    return issue;
  }

  public createPeriodicalIssue(
    periodicalId: string,
    input: CreatePeriodicalIssueInput,
  ): PeriodicalIssue {
    const issue: PeriodicalIssue = {
      id: `iss-${crypto.randomUUID().slice(0, 8)}`,
      periodicalId,
      volume: input.volume,
      issueNumber: input.issueNumber,
      title: input.title,
      theme: input.theme,
      publicationDate: input.publicationDate,
      issn: input.issn,
      articlesCount: input.articles.length,
      articles: input.articles,
      status: input.status,
    };
    return this.addPeriodicalIssue(issue);
  }

  public getCallForPapers(periodicalId: string): CallForPapers[] {
    return this.cfps.get(periodicalId) ?? [];
  }

  public addCallForPapers(cfp: CallForPapers): CallForPapers {
    const current = this.cfps.get(cfp.periodicalId) ?? [];
    current.push(cfp);
    this.cfps.set(cfp.periodicalId, current);
    return cfp;
  }

  public createCallForPapers(
    periodicalId: string,
    input: CreateCallForPapersInput,
  ): CallForPapers {
    const item: CallForPapers = {
      id: `cfp-${crypto.randomUUID().slice(0, 8)}`,
      periodicalId,
      title: input.title,
      description: input.description,
      topics: input.topics,
      deadline: input.deadline,
      submissionGuidelines: input.submissionGuidelines,
      guestEditors: input.guestEditors,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    return this.addCallForPapers(item);
  }
}

declare global {
  var __screenApisStore: ScreenApisStore | undefined;
}

export const defaultScreenApisStore = (globalThis.__screenApisStore ??= new ScreenApisStore());
