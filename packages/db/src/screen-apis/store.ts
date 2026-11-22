import crypto from 'node:crypto';
import type {
  AudioAddon,
  BookReview,
  AudioBadge,
  ProfileBuilderData,
  PressRelease,
  CopyrightRegistration,
  PeriodicalIssue,
  CallForPapers,
  SubmitReviewInput,
  ChapterReviewAction,
  InstitutionResearchPublication,
  InstitutionResearchSummary,
  Periodical,
  PublishedBroadcastEpisode,
  UploadBroadcastMediaRequest,
} from '@waims/types';

export class ScreenApisStore {
  private cleared = false;
  private audioAddons = new Map<string, AudioAddon[]>();
  private reviews = new Map<string, BookReview[]>();
  private audioBadges = new Map<string, AudioBadge>();
  private profileBuilders = new Map<string, ProfileBuilderData>();
  private pressReleases: PressRelease[] = [];
  private copyrights = new Map<string, CopyrightRegistration>();
  private periodicals: Periodical[] = [];
  private issues = new Map<string, PeriodicalIssue[]>();
  private cfps = new Map<string, CallForPapers[]>();
  private researchPublications = new Map<string, InstitutionResearchPublication[]>();
  private broadcasts: PublishedBroadcastEpisode[] = [];
  private chapterQueues = new Map<string, Array<{
    id: string;
    bookId: string;
    bookTitle: string;
    chapterNumber: number;
    title: string;
    authorName: string;
    authorEmail: string;
    wordCount: number;
    pageCount: number;
    status: 'pending' | 'approved' | 'revision_requested' | 'trimmed';
    submittedAt: string;
    abstract?: string;
    contentSnippet?: string;
  }>>();

  public clear(): void {
    this.cleared = false;
    this.audioAddons.clear();
    this.reviews.clear();
    this.audioBadges.clear();
    this.profileBuilders.clear();
    this.pressReleases = [];
    this.copyrights.clear();
    this.periodicals = [];
    this.issues.clear();
    this.cfps.clear();
    this.researchPublications.clear();
    this.broadcasts = [];
    this.chapterQueues.clear();
    this.chapterReviewHistory = [];
  }

  public ensureSeeded(): void {
    this.cleared = false;
    this.getPressReleases();
    this.getPeriodicals();
    this.getBroadcastEpisodes();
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
    options?: { authorId?: string; isVerifiedReader?: boolean }
  ): BookReview {
    // P3-T07: Authors cannot review their own work
    if (options?.authorId && options.authorId === userId) {
      throw new Error('SELF_REVIEW_PROHIBITED');
    }

    const review: BookReview = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      bookId,
      userId,
      userName,
      rating: input.rating,
      title: input.title,
      body: input.body,
      verifiedReader: options?.isVerifiedReader ?? true,
      helpfulVotes: 0,
      reportedCount: 0,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    const current = this.reviews.get(bookId) || [];
    current.push(review);
    this.reviews.set(bookId, current);
    return review;
  }

  public voteReviewHelpful(reviewId: string): BookReview | null {
    for (const list of this.reviews.values()) {
      const r = list.find((item) => item.id === reviewId);
      if (r) {
        r.helpfulVotes = (r.helpfulVotes || 0) + 1;
        return r;
      }
    }
    return null;
  }

  public reportReview(reviewId: string): BookReview | null {
    for (const list of this.reviews.values()) {
      const r = list.find((item) => item.id === reviewId);
      if (r) {
        r.reportedCount = (r.reportedCount || 0) + 1;
        // Automatically hide and require re-moderation after 3 reports
        if (r.reportedCount >= 3) {
          r.status = 'pending';
        }
        return r;
      }
    }
    return null;
  }

  public addAuthorReply(
    reviewId: string,
    authorName: string,
    body: string
  ): BookReview | null {
    for (const list of this.reviews.values()) {
      const r = list.find((item) => item.id === reviewId);
      if (r) {
        r.authorReply = {
          authorName,
          body,
          repliedAt: new Date().toISOString(),
        };
        return r;
      }
    }
    return null;
  }

  public listPendingReviews(): BookReview[] {
    const all: BookReview[] = [];
    for (const list of this.reviews.values()) {
      all.push(...list.filter((r) => r.status === 'pending' || (r.reportedCount ?? 0) > 0));
    }
    return all;
  }

  public moderateReview(
    reviewId: string,
    status: 'approved' | 'rejected' | 'pending' | 'deleted'
  ): BookReview | null {
    for (const [bookId, list] of this.reviews.entries()) {
      const idx = list.findIndex((item) => item.id === reviewId);
      if (idx !== -1) {
        if (status === 'deleted') {
          const removed = list.splice(idx, 1)[0];
          this.reviews.set(bookId, list);
          return removed;
        }
        const r = list[idx];
        r.status = status;
        return r;
      }
    }
    return null;
  }

  public getReviewJsonLd(bookId: string, bookTitle: string) {
    const { reviews, averageRating, totalCount } = this.getBookReviews(bookId);
    return {
      '@context': 'https://schema.org',
      '@type': 'Book',
      name: bookTitle,
      ...(totalCount > 0
        ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: averageRating,
            reviewCount: totalCount,
            bestRating: 5,
            worstRating: 1,
          },
          review: reviews.map((r) => ({
            '@type': 'Review',
            reviewRating: {
              '@type': 'Rating',
              ratingValue: r.rating,
              bestRating: 5,
            },
            author: {
              '@type': 'Person',
              name: r.userName,
            },
            reviewBody: r.body,
            datePublished: r.createdAt.slice(0, 10),
          })),
        }
        : {}),
    };
  }

  // P3-T08 Audio Badges
  public getAudioBadge(bookId: string): AudioBadge {
    return this.audioBadges.get(bookId) || { bookId, hasAudio: false };
  }

  public setAudioBadge(badge: AudioBadge): void {
    this.audioBadges.set(badge.bookId, badge);
  }

  public listAudioBadges(filters?: { language?: string; stream?: string; maxDuration?: number }): AudioBadge[] {
    let list = Array.from(this.audioBadges.values());
    if (filters?.language) {
      list = list.filter((b) => !b.language || b.language === filters.language);
    }
    if (filters?.stream) {
      list = list.filter((b) => !b.stream || b.stream.toLowerCase() === filters.stream?.toLowerCase());
    }
    if (filters?.maxDuration) {
      list = list.filter((b) => (b.durationMinutes ?? 0) <= filters.maxDuration!);
    }
    return list;
  }

  // P4-T04 Institution Review Action
  private chapterReviewHistory: Array<{
    institutionId: string;
    chapterId: string;
    action: string;
    newOrder?: number;
    feedback?: string;
    auditedAt: string;
  }> = [];

  public getInstitutionChapters(institutionId: string) {
    let list = this.chapterQueues.get(institutionId);
    if (!list) {
      list = [
        {
          id: 'chap-101',
          bookId: 'book-team-1',
          bookTitle: 'Interdisciplinary Advances in Computational Linguistics',
          chapterNumber: 1,
          title: 'Foundational Syntax Trees and Formal Grammars',
          authorName: 'Dr. Priya Nair',
          authorEmail: 'priya.nair@institution.edu',
          wordCount: 4200,
          pageCount: 14,
          status: 'pending',
          submittedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
          abstract: 'An investigation into syntactic transformations and context-free grammars for modern NLP parsers.',
          contentSnippet: 'Recent developments in parsing algorithms necessitate a renewed formalization of syntactic dependencies...',
        },
        {
          id: 'chap-102',
          bookId: 'book-team-1',
          bookTitle: 'Interdisciplinary Advances in Computational Linguistics',
          chapterNumber: 2,
          title: 'Semantic Vector Spaces and Neural Embeddings',
          authorName: 'Prof. Ramesh Kulkarni',
          authorEmail: 'ramesh.k@institution.edu',
          wordCount: 5100,
          pageCount: 17,
          status: 'pending',
          submittedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
          abstract: 'Analyzing geometric properties of dense embedding spaces across multi-lingual corpora.',
          contentSnippet: 'Vector representations of lexical units capture subtle relational analogies across disparate languages...',
        },
        {
          id: 'chap-103',
          bookId: 'book-team-1',
          bookTitle: 'Interdisciplinary Advances in Computational Linguistics',
          chapterNumber: 3,
          title: 'Ethical Implications in Automated Speech Recognition',
          authorName: 'Dr. Kavita Bansal',
          authorEmail: 'kavita.b@institution.edu',
          wordCount: 3800,
          pageCount: 12,
          status: 'pending',
          submittedAt: new Date(Date.now() - 86400000 * 1).toISOString(),
          abstract: 'Addressing regional dialect bias and privacy safeguards in edge speech processing pipelines.',
          contentSnippet: 'Speech recognition deployments in multilingual territories face significant parity challenges...',
        },
      ];
      this.chapterQueues.set(institutionId, list);
    }
    return list;
  }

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

    // Update queue state
    const queue = this.getInstitutionChapters(institutionId);
    const target = queue.find((c) => c.id === action.chapterId);
    if (target) {
      if (action.action === 'approve') {
        target.status = 'approved';
      } else if (action.action === 'request_revision') {
        target.status = 'revision_requested';
      } else if (action.action === 'trim') {
        target.status = 'trimmed';
      } else if (action.action === 'reorder' && action.newOrder != null) {
        target.chapterNumber = action.newOrder;
        queue.sort((a, b) => a.chapterNumber - b.chapterNumber);
      }
    }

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

  // P4-T06 Profile Builder Data
  public getProfileBuilderData(institutionId: string): ProfileBuilderData | null {
    return this.profileBuilders.get(institutionId) ?? null;
  }

  public saveProfileBuilderData(data: ProfileBuilderData): ProfileBuilderData {
    this.profileBuilders.set(data.institutionId, data);
    return data;
  }

  // P5-T09 Press Releases
  public getPressReleases(): PressRelease[] {
    if (this.pressReleases.length === 0 && !this.cleared) {
      this.pressReleases = [
        {
          id: 'pr-waims-monograph-2026',
          bookId: 'book-indic-linguistics-01',
          headline: 'WAIMS Academic Press Announces 2026 National Monograph Awards in Indic Linguistics',
          body: 'New Delhi, India — WAIMS Academic Press today announced the recipients of the 2026 National Monograph Awards, recognising breakthrough scholarship in computational morphology and Devanagari lexicography. The awarded titles will be released across digital open-access and archival print editions with persistent DOI registrations.',
          targetOutlets: ['Press Trust of India', 'ANI Education', 'The Hindu Higher Education', 'Dainik Jagran'],
          status: 'distributed',
          createdAt: new Date('2026-11-15T10:00:00Z').toISOString(),
        },
        {
          id: 'pr-open-access-charter',
          bookId: 'book-environment-clean-water',
          headline: 'Interdisciplinary Scholarly Consortium Adopts WAIMS Open-Access Digital Repository Standards',
          body: 'Bengaluru, India — Over twenty leading university research cells have officially adopted WAIMS digital distribution protocols, implementing cross-platform DOI indexing, NAAC Criterion 3.4 automated reporting, and DPDP-compliant research distribution across Indian higher education institutions.',
          targetOutlets: ['National Science Wire', 'EdexLive', 'Education Times'],
          status: 'distributed',
          createdAt: new Date('2026-11-18T14:30:00Z').toISOString(),
        },
        {
          id: 'pr-neural-audiobooks-launch',
          bookId: 'book-vedic-math-foundations',
          headline: 'Neural Audio Sync Engine Expands Bilingual Scholarly Publishing in Hindi and English',
          body: 'New Delhi, India — In a pioneering leap for accessible scholarly publishing, WAIMS has released its acoustic energy DTW forced-alignment audio engine, enabling synchronized verbatim audiobooks for academic research monographs with strict mathematical notation vocalization.',
          targetOutlets: ['TechWire India', 'Prasar Bharati News Service', 'Deccan Herald'],
          status: 'distributed',
          createdAt: new Date('2026-11-20T09:15:00Z').toISOString(),
        },
      ];
    }
    return [...this.pressReleases];
  }

  public getPressReleaseById(id: string): PressRelease | null {
    const list = this.getPressReleases();
    return list.find((p) => p.id === id) ?? null;
  }

  public updatePressReleaseStatus(id: string, status: 'draft' | 'ordered' | 'distributed'): PressRelease | null {
    const list = this.getPressReleases();
    const item = list.find((p) => p.id === id);
    if (!item) return null;
    item.status = status;
    return item;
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

  // P6-T05 Copyright Registration
  public getCopyright(bookId: string): CopyrightRegistration | null {
    return this.copyrights.get(bookId) ?? null;
  }

  public submitCopyright(bookId: string, diaryNumber?: string): CopyrightRegistration {
    const item: CopyrightRegistration = {
      id: `cr-${bookId}`,
      bookId,
      diaryNumber: diaryNumber || `IN-ROC-${Math.floor(100000 + Math.random() * 900000)}/2026-CO`,
      status: 'submitted',
      filedAt: new Date().toISOString(),
    };
    this.copyrights.set(bookId, item);
    return item;
  }

  // P7-T09 Periodical Issues & CFP
  public getPeriodicals(): Periodical[] {
    if (this.periodicals.length === 0 && !this.cleared) {
      this.periodicals = [
        {
          id: 'journal-indic-linguistics',
          title: 'WAIMS Journal of Indic Computational Linguistics',
          type: 'journal',
          issn: '2582-7413',
          frequency: 'Quarterly (March, June, September, December)',
          description: 'Premier peer-reviewed international scholarly journal dedicated to formal syntax, Devanagari speech processing, acoustic alignment, and morphological parsing for Indian languages.',
          editorialBoard: ['Prof. Ananya Sharma (IIT Kanpur)', 'Prof. R. K. Verma (JNU)', 'Dr. Sudhir Patel (IIIT Hyderabad)'],
          currentVolume: 4,
          latestIssue: 1,
        },
        {
          id: 'journal-environmental-sciences',
          title: 'WAIMS Journal of Environmental & Water Sciences',
          type: 'journal',
          issn: '2583-9128',
          frequency: 'Biannual (May & November)',
          description: 'Archival research periodical publishing breakthrough empirical studies in watershed hydrology, nano-filtration, clean potable water systems, and carbon accounting.',
          editorialBoard: ['Prof. S. N. Mukherjee (TERI)', 'Dr. Meera Nambiar (IISc)', 'Dr. Arvind Swaminathan (IIT Madras)'],
          currentVolume: 2,
          latestIssue: 1,
        },
        {
          id: 'magazine-academic-letters',
          title: 'WAIMS Academic Letters & Scholarly Review',
          type: 'magazine',
          issn: '2584-0192',
          frequency: 'Bimonthly Magazine',
          description: 'Critiques, commentary, open-access policy analysis, and longform interviews with researchers across Indian higher education institutions.',
          editorialBoard: ['Dr. Vikram Sengupta (Editor-in-Chief)', 'Kavita Menon (Managing Editor)'],
          currentVolume: 1,
          latestIssue: 3,
        },
      ];
    }
    return [...this.periodicals];
  }

  public getPeriodicalById(id: string): Periodical | null {
    return this.getPeriodicals().find((p) => p.id === id) ?? null;
  }

  public getPeriodicalIssues(periodicalId: string): PeriodicalIssue[] {
    if (!this.issues.has(periodicalId) && !this.cleared) {
      if (periodicalId === 'journal-indic-linguistics') {
        this.issues.set(periodicalId, [
          {
            id: 'issue-jicl-v4-i1',
            periodicalId,
            volume: 4,
            issueNumber: 1,
            title: 'Devanagari Speech Processing & Phonetic Alignment Algorithms',
            publicationDate: '2026-01-15',
            articlesCount: 8,
          },
          {
            id: 'issue-jicl-v3-i4',
            periodicalId,
            volume: 3,
            issueNumber: 4,
            title: 'Bilingual Syntactic Parsing and Low-Resource Dialectal Modeling',
            publicationDate: '2025-10-20',
            articlesCount: 10,
          },
          {
            id: 'issue-jicl-v3-i3',
            periodicalId,
            volume: 3,
            issueNumber: 3,
            title: 'Paninian Grammar Formalisms in Modern Natural Language Understanding',
            publicationDate: '2025-07-10',
            articlesCount: 7,
          },
        ]);
      } else if (periodicalId === 'journal-environmental-sciences') {
        this.issues.set(periodicalId, [
          {
            id: 'issue-jews-v2-i1',
            periodicalId,
            volume: 2,
            issueNumber: 1,
            title: 'Nanostructured Composites for High-Efficiency Groundwater Remediation',
            publicationDate: '2025-11-25',
            articlesCount: 12,
          },
          {
            id: 'issue-jews-v1-i1',
            periodicalId,
            volume: 1,
            issueNumber: 1,
            title: 'Inaugural Volume: Himalayan Watershed Dynamics and Glacial Melting',
            publicationDate: '2024-11-15',
            articlesCount: 9,
          },
        ]);
      } else if (periodicalId === 'magazine-academic-letters') {
        this.issues.set(periodicalId, [
          {
            id: `issue-${periodicalId}-v1-i1`,
            periodicalId,
            volume: 1,
            issueNumber: 1,
            title: 'Foundational Issue & Scholarly Essays',
            publicationDate: '2025-12-01',
            articlesCount: 6,
          },
        ]);
      }
    }
    return this.issues.get(periodicalId) ?? [];
  }

  public addPeriodicalIssue(issue: PeriodicalIssue): PeriodicalIssue {
    const current = this.issues.get(issue.periodicalId) ?? [];
    current.push(issue);
    this.issues.set(issue.periodicalId, current);
    return issue;
  }

  public getCallForPapers(periodicalId: string): CallForPapers[] {
    if (!this.cfps.has(periodicalId) && !this.cleared) {
      if (periodicalId === 'journal-indic-linguistics') {
        this.cfps.set(periodicalId, [
          {
            id: 'cfp-indic-2027-special',
            periodicalId,
            title: 'Special Issue on Neural Machine Translation & Low-Resource Indic Dialects',
            description: 'We invite original research papers addressing zero-shot translation, subword tokenization optimizations, and syntactic transfer across Indian languages.',
            topics: ['Machine Translation', 'Indic Tokenization', 'Speech Synthesis', 'Corpus Linguistics'],
            deadline: '2027-01-30',
            status: 'open',
          },
        ]);
      } else if (periodicalId === 'journal-environmental-sciences') {
        this.cfps.set(periodicalId, [
          {
            id: 'cfp-water-2027',
            periodicalId,
            title: 'Advances in Solar-Assisted Desalination and Industrial Effluent Treatment',
            description: 'Submissions wanted on novel membrane designs, sustainable water recycling, and life-cycle ecological assessments for arid zone applications.',
            topics: ['Solar Desalination', 'Effluent Recycling', 'Polymer Membranes', 'Environmental Policy'],
            deadline: '2027-03-31',
            status: 'open',
          },
        ]);
      } else if (periodicalId === 'magazine-academic-letters') {
        this.cfps.set(periodicalId, [
          {
            id: `cfp-${periodicalId}-general`,
            periodicalId,
            title: 'General Call for Scholarly Essays and Review Articles',
            description: 'Open submissions accepted for upcoming volume on academic integrity and open-access publishing models in higher education.',
            topics: ['Academic Integrity', 'Open Science', 'Peer Review Reform'],
            deadline: '2026-12-31',
            status: 'open',
          },
        ]);
      }
    }
    return this.cfps.get(periodicalId) ?? [];
  }

  public getAllCallForPapers(): Array<CallForPapers & { periodicalTitle: string; issn: string }> {
    const periodicals = this.getPeriodicals();
    const result: Array<CallForPapers & { periodicalTitle: string; issn: string }> = [];
    for (const p of periodicals) {
      const calls = this.getCallForPapers(p.id);
      for (const c of calls) {
        result.push({
          ...c,
          periodicalTitle: p.title,
          issn: p.issn,
        });
      }
    }
    return result;
  }

  public addCallForPapers(cfp: CallForPapers): CallForPapers {
    const current = this.cfps.get(cfp.periodicalId) ?? [];
    current.push(cfp);
    this.cfps.set(cfp.periodicalId, current);
    return cfp;
  }

  // P4-T07 Institution Research & NAAC/NIRF Output
  public getInstitutionResearch(
    institutionId: string,
    filters: { department?: string; year?: number; type?: string } = {}
  ): { summary: InstitutionResearchSummary; publications: InstitutionResearchPublication[] } {
    let list = this.researchPublications.get(institutionId);
    if (!list) {
      list = [
        {
          id: 'res-pub-001',
          institutionId,
          title: 'Deep Multi-lingual Sequence Models for Indic Scripts',
          authors: ['Dr. Ramesh Kulkarni', 'Prof. Arvind Sharma'],
          department: 'Computer Science & Engineering',
          year: 2025,
          type: 'monograph',
          isbn: '978-93-5493-102-1',
          doi: '10.5555/waims.2025.indic.001',
          qrateGrade: 'A+',
          publisher: 'WAIMS Academic Press',
          views: 1420,
          reads: 890,
          listenMinutes: 320,
          citationCount: 14,
          publishedAt: '2025-03-15T00:00:00.000Z',
        },
        {
          id: 'res-pub-002',
          institutionId,
          title: 'Nanostructured Composites for High-Efficiency Water Filtration',
          authors: ['Dr. Meera Swaminathan', 'Dr. Anand Verma'],
          department: 'Chemical Engineering',
          year: 2025,
          type: 'book',
          isbn: '978-93-5493-103-8',
          doi: '10.5555/waims.2025.nano.002',
          qrateGrade: 'A+',
          publisher: 'WAIMS Academic Press',
          views: 980,
          reads: 610,
          listenMinutes: 140,
          citationCount: 8,
          publishedAt: '2025-06-20T00:00:00.000Z',
        },
        {
          id: 'res-pub-003',
          institutionId,
          title: 'Contemporary Agrarian Economics and Climate Adaptation in Central India',
          authors: ['Prof. Sunita Deshmukh'],
          department: 'Economics & Rural Development',
          year: 2024,
          type: 'edited_volume',
          isbn: '978-93-5493-104-5',
          doi: '10.5555/waims.2024.agri.003',
          qrateGrade: 'A',
          publisher: 'WAIMS Academic Press',
          views: 2100,
          reads: 1350,
          listenMinutes: 480,
          citationCount: 22,
          publishedAt: '2024-11-10T00:00:00.000Z',
        },
        {
          id: 'res-pub-004',
          institutionId,
          title: 'Quantum Algorithms for Discrete Optimization in Grid Computing',
          authors: ['Dr. Rajeshwari Patel', 'Dr. Alok Sen'],
          department: 'Computer Science & Engineering',
          year: 2024,
          type: 'conference_proceeding',
          isbn: '978-93-5493-105-2',
          doi: '10.5555/waims.2024.quantum.004',
          qrateGrade: 'A',
          publisher: 'WAIMS Academic Press',
          views: 740,
          reads: 420,
          listenMinutes: 90,
          citationCount: 6,
          publishedAt: '2024-08-05T00:00:00.000Z',
        },
        {
          id: 'res-pub-005',
          institutionId,
          title: 'Post-Colonial Historiography in Regional Indian Literature',
          authors: ['Dr. Kavita Bansal'],
          department: 'Humanities & Social Sciences',
          year: 2023,
          type: 'book',
          isbn: '978-93-5493-106-9',
          doi: '10.5555/waims.2023.history.005',
          qrateGrade: 'B',
          publisher: 'WAIMS Academic Press',
          views: 1150,
          reads: 710,
          listenMinutes: 210,
          citationCount: 11,
          publishedAt: '2023-04-12T00:00:00.000Z',
        },
      ];
      this.researchPublications.set(institutionId, list);
    }

    const allDepts = Array.from(new Set(list.map((p) => p.department))).sort();
    const allYears = Array.from(new Set(list.map((p) => p.year))).sort((a, b) => b - a);

    const filtered = list.filter((p) => {
      if (filters.department && p.department !== filters.department) return false;
      if (filters.year && p.year !== filters.year) return false;
      if (filters.type && p.type !== filters.type) return false;
      return true;
    });

    const activeScholars = new Set(filtered.flatMap((p) => p.authors)).size;
    const qrateDistribution: { 'A+': number; 'A': number; 'B': number; 'Pending': number } = {
      'A+': 0,
      'A': 0,
      'B': 0,
      'Pending': 0,
    };
    let totalViews = 0;
    let totalReads = 0;
    let totalListenMinutes = 0;
    let isbnCount = 0;
    let doiCount = 0;

    for (const p of filtered) {
      qrateDistribution[p.qrateGrade] = (qrateDistribution[p.qrateGrade] || 0) + 1;
      totalViews += p.views;
      totalReads += p.reads;
      totalListenMinutes += p.listenMinutes;
      if (p.isbn) isbnCount++;
      if (p.doi) doiCount++;
    }

    const summary: InstitutionResearchSummary = {
      institutionId,
      totalPublications: filtered.length,
      isbnCount,
      doiCount,
      activeScholars,
      qrateDistribution,
      totalViews,
      totalReads,
      totalListenMinutes,
      departments: allDepts,
      years: allYears,
    };

    return { summary, publications: filtered };
  }

  public getInstitutionResearchCsv(
    institutionId: string,
    format: 'naac' | 'nirf' | 'general' = 'general'
  ): string {
    const { publications } = this.getInstitutionResearch(institutionId);
    if (format === 'naac') {
      const header = 'Sl No,Title of Paper / Book,Authors,Department,Year of Publication,ISBN / ISSN,Publisher,DOI / Web Link,Qrate Grade';
      const rows = publications.map((p, idx) => {
        const authors = `"${p.authors.join('; ')}"`;
        const title = `"${p.title.replace(/"/g, '""')}"`;
        return `${idx + 1},${title},${authors},"${p.department}",${p.year},"${p.isbn ?? ''}","${p.publisher}","https://doi.org/${p.doi ?? ''}",${p.qrateGrade}`;
      });
      return [header, ...rows].join('\r\n');
    }

    if (format === 'nirf') {
      const header = 'Sl No,Title,Faculty Authors,Department,Year,Publication Type,Identifier (ISBN/DOI),Citations,Total Read Count';
      const rows = publications.map((p, idx) => {
        const idStr = p.doi ? `DOI: ${p.doi}` : p.isbn ? `ISBN: ${p.isbn}` : 'N/A';
        return `${idx + 1},"${p.title.replace(/"/g, '""')}","${p.authors.join(', ')}","${p.department}",${p.year},"${p.type}","${idStr}",${p.citationCount},${p.reads}`;
      });
      return [header, ...rows].join('\r\n');
    }

    const header = 'ID,Title,Authors,Department,Year,Type,ISBN,DOI,Qrate Grade,Views,Reads,Listen Minutes,Citations';
    const rows = publications.map((p) => {
      return `"${p.id}","${p.title.replace(/"/g, '""')}","${p.authors.join('; ')}","${p.department}",${p.year},"${p.type}","${p.isbn ?? ''}","${p.doi ?? ''}",${p.qrateGrade},${p.views},${p.reads},${p.listenMinutes},${p.citationCount}`;
    });
    return [header, ...rows].join('\r\n');
  }

  // P5-T04: Broadcast Publishing (Portal + YouTube) & Audio Summary
  public getBroadcastEpisodes(): PublishedBroadcastEpisode[] {
    if (this.broadcasts.length === 0 && !this.cleared) {
      this.broadcasts = [
        {
          id: 'broadcast-ep-01',
          slug: 'indic-nlp-speech-conformer-breakthrough',
          title: 'Breakthroughs in Indic Speech Models & Phonetic Alignment',
          description:
            'In-depth academic interview with Prof. Ananya Sharma on the evolution of AI4Bharat IndicConformer 600M, low-resource speech recognition, and phonetic alignment for 22 scheduled Indian languages.',
          youtubeId: 'M7lc1UVf-VE',
          audioUrl: '/audio/samples/broadcast-indic-nlp.mp3',
          audioSummary:
            'Prof. Sharma breaks down the transition from standard transformer architectures to hybrid CTC/Conformer acoustic models. Key breakthroughs include sub-word Devanagari tokenization, real-time factor optimizations under 0.3 on commodity CPUs, and the crucial role of curated consensual speech datasets.',
          keyTakeaways: [
            'IndicConformer achieves 8.2% WER on standard Devanagari benchmark corpora.',
            'In-RAM acoustic processing maintains zero-disk privacy guarantees under DPDP 2023.',
            'Hybrid CTC decoder cuts latency by 45% compared to autoregressive seq2seq models.',
            'Open-access preprint and replication weights available through WAIMS Academic Press.',
          ],
          durationMinutes: 42,
          publishedAt: '2026-02-10T14:30:00.000Z',
          authorId: 'author-ananya-sharma',
          authorName: 'Prof. Ananya Sharma',
          authorDesignation: 'Chair of Computational Linguistics, IIT Kanpur',
          publicationId: 'book-indic-nlp-2025',
          publicationTitle: 'Deep Multi-lingual Sequence Models for Indic Scripts',
          qrateScore: 94,
          tags: ['AI & Speech', 'Linguistics', 'Open Science', 'Qrate A+'],
          chapters: [
            { title: 'Introduction & Research Motivation', timestamp: '00:00', seconds: 0 },
            { title: 'The Low-Resource Challenge in Indian Languages', timestamp: '06:15', seconds: 375 },
            { title: 'Conformer CTC Architecture & Latency Tuning', timestamp: '15:40', seconds: 940 },
            { title: 'Zero-Disk Audio Buffer Safety for Privacy', timestamp: '27:10', seconds: 1630 },
            { title: 'Peer-Review & Open Access Monograph Release', timestamp: '36:45', seconds: 2205 },
          ],
          transcript: `[00:00] Host: Welcome to WAIMS Academic Broadcasts. Today we are joined by Prof. Ananya Sharma from IIT Kanpur, author of the award-winning monograph "Deep Multi-lingual Sequence Models for Indic Scripts".
[06:15] Prof. Sharma: When we started evaluating open-source speech engines, the standard Whisper models struggled on mixed Hindi-English colloquial sentences. Phonetic alignment in Devanagari requires acoustic models trained specifically on Indian accents and morpho-syntactic nuances.
[15:40] Prof. Sharma: By adopting the IndicConformer with int8 CPU quantization, we brought the Real-Time Factor down to 0.28, meaning a 10-second audio clip processes in under three seconds without GPU hardware.
[27:10] Host: How does this align with the Digital Personal Data Protection Act?
[28:00] Prof. Sharma: Audio waveforms are strictly buffered in volatile RAM and destroyed immediately after utterance finalization. Nothing hits persistent storage.
[36:45] Host: The complete monograph is now indexed with DOI and available for open study on WAIMS. Thank you Prof. Sharma for this illuminating discussion.`,
          viewsCount: 3840,
        },
        {
          id: 'broadcast-ep-02',
          slug: 'water-nanotech-clean-potable-systems',
          title: 'Nanostructured Composites for Rural Water Purification',
          description:
            'Dr. Meera Swaminathan discusses sustainable nanostructured filtration membranes deployed across drought-prone regions in Central India, achieving 99.4% heavy metal filtration at near-zero energy cost.',
          youtubeId: 'kJQP7kiw5Fk',
          audioUrl: '/audio/samples/broadcast-water-nanotech.mp3',
          audioSummary:
            'Dr. Swaminathan describes the chemical synthesis of bio-derived graphene oxide nanocomposites. The research addresses arsenic and fluoride contamination in groundwater, offering a gravity-fed filtration unit that operates without electricity.',
          keyTakeaways: [
            'Field trials across 12 villages demonstrated 99.4% arsenic remediation.',
            'Gravity-fed design requires zero grid power, ideal for rural off-grid communities.',
            'Cost per 1,000 liters reduced to under ₹4 including cartridge replacement.',
            'Published in WAIMS Environmental & Water Sciences monograph series.',
          ],
          durationMinutes: 35,
          publishedAt: '2026-03-01T11:00:00.000Z',
          authorId: 'author-meera-swaminathan',
          authorName: 'Dr. Meera Swaminathan',
          authorDesignation: 'Senior Scientist, Water Technology Centre, IISc Bangalore',
          publicationId: 'book-water-nanotech-2025',
          publicationTitle: 'Nanostructured Composites for High-Efficiency Water Filtration',
          qrateScore: 91,
          tags: ['Nanotechnology', 'Clean Water', 'Rural Development', 'Qrate A+'],
          chapters: [
            { title: 'The Groundwater Crisis in Central India', timestamp: '00:00', seconds: 0 },
            { title: 'Synthesis of Graphene Oxide Membranes', timestamp: '08:20', seconds: 500 },
            { title: 'Gravity-Fed Filtration Unit Deployment', timestamp: '18:50', seconds: 1130 },
            { title: 'Institutional Collaboration & Future Patents', timestamp: '29:10', seconds: 1750 },
          ],
          transcript: `[00:00] Host: Welcome to WAIMS Scholar Spotlight. Today Dr. Meera Swaminathan joins us to discuss her groundbreaking work on potable water filtration.
[08:20] Dr. Swaminathan: Ground water across multiple districts suffers from excessive fluoride and heavy metal toxicity. Conventional reverse osmosis wastes up to sixty percent of feed water.
[18:50] Dr. Swaminathan: Our nanocomposite membrane relies solely on hydrostatic gravity head. The filtration cartridges can be manufactured locally using agricultural biomass carbonization.
[29:10] Host: This publication has received Qrate A+ certification and full NIRF RPC attribution. We encourage scholars to review the full paper on WAIMS.`,
          viewsCount: 2410,
        },
      ];
    }
    return [...this.broadcasts];
  }

  public getBroadcastEpisodeById(id: string): PublishedBroadcastEpisode | null {
    return this.getBroadcastEpisodes().find((b) => b.id === id || b.slug === id) ?? null;
  }

  public uploadBroadcastMedia(input: UploadBroadcastMediaRequest): PublishedBroadcastEpisode {
    const list = this.getBroadcastEpisodes();
    const episode: PublishedBroadcastEpisode = {
      id: `broadcast-${crypto.randomUUID()}`,
      slug: input.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      title: input.title,
      description: input.description,
      youtubeId: input.youtubeId,
      audioUrl: input.audioUrl || undefined,
      audioSummary: input.audioSummary || undefined,
      keyTakeaways: input.keyTakeaways,
      durationMinutes: input.durationMinutes,
      publishedAt: new Date().toISOString(),
      authorId: input.authorId,
      authorName: input.authorName,
      authorDesignation: input.authorDesignation,
      publicationId: input.publicationId,
      publicationTitle: input.publicationTitle,
      qrateScore: input.qrateScore,
      tags: input.tags,
      chapters: input.chapters,
      transcript: input.transcript,
      viewsCount: 1,
    };
    list.unshift(episode);
    this.broadcasts = list;
    return episode;
  }
}

declare global {
  var __screenApisStore: ScreenApisStore | undefined;
}

export const defaultScreenApisStore = (globalThis.__screenApisStore ??= new ScreenApisStore());
