import { inArray } from 'drizzle-orm';
import {
  AppError,
  CatalogPageQuerySchema,
  type AdminDashboardStatsResponse,
  type AuthorProfilePageResponse,
  type CatalogChapterPublicSummary,
  type CatalogDetailResponse,
  type CatalogListResponse,
  type CatalogPageItem,
  type CatalogPageQuery,
  type CatalogAuthorBrief,
  type InstitutionPublicProfileResponse,
  type PublicQrateCard,
  type UserRole
} from '@waims/types';
import {
  isAssessorConfirmedQrate,
  type InternalAuthorRecord,
  type InternalInstitutionRecord,
  type InternalPublicationRecord,
  type InternalQrateCardRecord
} from '../public-api/catalog-repository';
import { articles, books, chapters, whitePapers } from '../schema/publications';
import { institutionMembers, institutions, profiles, users } from '../schema/users';
import { qrateAssessments, qrateCards } from '../schema/qrate';
import { submissions } from '../schema/workflow';
import { createDbClient, type DbClient } from '../index';

export interface InternalChapterRecord {
  id: string;
  bookId: string;
  authorId: string;
  chapterNumber: number;
  title: string;
  abstract: string | null;
  pageCount: number;
  wordCount: number;
  status: 'draft' | 'submitted' | 'under_review' | 'accepted' | 'published';
}

export interface InternalBookMetaRecord extends InternalPublicationRecord {
  capacityPages?: number | null;
  currentPages?: number | null;
  isSample?: boolean;
}

export interface InternalAuthorMetaRecord extends InternalAuthorRecord {
  isSample?: boolean;
}

export interface InternalInstitutionMetaRecord extends InternalInstitutionRecord {
  type?: string | null;
  about?: string | null;
  logoUrl?: string | null;
  verifiedAt?: string | null;
  isSample?: boolean;
}

export interface InternalInstitutionMemberLink {
  institutionId: string;
  userId: string;
}

export interface InternalSubmissionStatRecord {
  id: string;
  status: string;
}

export interface PageDataDataset {
  authors?: InternalAuthorMetaRecord[];
  publications?: InternalBookMetaRecord[];
  chapters?: InternalChapterRecord[];
  qrateCards?: InternalQrateCardRecord[];
  institutions?: InternalInstitutionMetaRecord[];
  institutionMemberships?: InternalInstitutionMemberLink[];
  submissions?: InternalSubmissionStatRecord[];
  sampleDataActive?: boolean;
}

const PUBLIC_STATUSES = new Set(['published', 'accepting_chapters', 'pre_launch']);
const SAFE_INSTITUTION_SLUG = /^[a-z0-9][a-z0-9_-]{0,159}$/i;

function toAuthorBrief(author: InternalAuthorMetaRecord | undefined): CatalogAuthorBrief | null {
  if (!author) return null;
  return {
    id: author.id,
    name: author.name,
    title: author.title,
    designation: author.designation,
    institution: author.institution,
    photoUrl: author.photoUrl
  };
}

function toPublicQrateCard(
  card: InternalQrateCardRecord | undefined,
  pub: InternalBookMetaRecord
): PublicQrateCard | null {
  if (!isAssessorConfirmedQrate(card)) return null;
  return {
    id: card.id,
    publicationId: pub.id,
    publicationSlug: pub.slug,
    publicationTitle: pub.title,
    overallGrade: card.overallGrade,
    overallScore: card.overallScore,
    dimensions: card.dimensions.map((d) => ({ ...d })),
    badgeUrl: card.badgeUrl,
    verificationUrl: card.verificationUrl,
    verifiedAt: card.verifiedAt
  };
}

/**
 * Read-only Page Data Service backing Claude's storefront & admin dashboard screens:
 * - GET /api/catalog
 * - GET /api/catalog/[slug]
 * - GET /api/authors/[id]
 * - GET /api/admin/stats
 *
 * Uses real Drizzle PostgreSQL P1-T01 queries when DATABASE_URL is reachable and returns
 * honest empty lists / zero counts otherwise (zero fabricated production data).
 */
export class PageDataService {
  private testDataset: PageDataDataset | null = null;
  private devSampleProvider: (() => PageDataDataset | null) | null = null;
  private dbClient: DbClient | null = null;
  private dynamicPublications = new Map<string, InternalBookMetaRecord>();
  private dynamicAuthors = new Map<string, InternalAuthorMetaRecord>();
  private dynamicChapters = new Map<string, InternalChapterRecord[]>();

  public setTestDataset(dataset: PageDataDataset | null): void {
    this.testDataset = dataset;
  }

  public registerDevSampleProvider(provider: (() => PageDataDataset | null) | null): void {
    this.devSampleProvider = provider;
  }

  public registerDynamicPublication(params: {
    book: InternalBookMetaRecord;
    author?: InternalAuthorMetaRecord;
    chapters?: InternalChapterRecord[];
  }): void {
    this.dynamicPublications.set(params.book.id, params.book);
    if (params.author) {
      this.dynamicAuthors.set(params.author.id, params.author);
    }
    if (params.chapters && params.chapters.length > 0) {
      this.dynamicChapters.set(params.book.id, params.chapters);
    }
  }

  public clearDynamicPublications(): void {
    this.dynamicPublications.clear();
    this.dynamicAuthors.clear();
    this.dynamicChapters.clear();
  }

  private mergeDynamic(base: Required<PageDataDataset>): Required<PageDataDataset> {
    if (this.dynamicPublications.size === 0 && this.dynamicAuthors.size === 0) {
      return base;
    }
    const pubMap = new Map<string, InternalBookMetaRecord>();
    for (const p of base.publications) {
      pubMap.set(p.id, p);
    }
    for (const p of this.dynamicPublications.values()) {
      pubMap.set(p.id, p);
    }

    const authorMap = new Map<string, InternalAuthorMetaRecord>();
    for (const a of base.authors) {
      authorMap.set(a.id, a);
    }
    for (const a of this.dynamicAuthors.values()) {
      authorMap.set(a.id, a);
    }

    const chapterList = [...base.chapters];
    for (const chList of this.dynamicChapters.values()) {
      chapterList.push(...chList);
    }

    return {
      ...base,
      publications: Array.from(pubMap.values()),
      authors: Array.from(authorMap.values()),
      chapters: chapterList
    };
  }

  private getDbClient(): DbClient | null {
    const url = process.env.DATABASE_URL?.trim();
    if (!url || process.env.NODE_ENV === 'test') return null;
    if (!this.dbClient) {
      this.dbClient = createDbClient(url);
    }
    return this.dbClient;
  }

  private async loadDataset(): Promise<Required<PageDataDataset>> {
    if (this.testDataset) {
      return this.mergeDynamic({
        authors: this.testDataset.authors ?? [],
        publications: this.testDataset.publications ?? [],
        chapters: this.testDataset.chapters ?? [],
        qrateCards: this.testDataset.qrateCards ?? [],
        institutions: this.testDataset.institutions ?? [],
        institutionMemberships: this.testDataset.institutionMemberships ?? [],
        submissions: this.testDataset.submissions ?? [],
        sampleDataActive: Boolean(this.testDataset.sampleDataActive)
      });
    }

    const db = this.getDbClient();
    if (db) {
      try {
        const [
          bookRows,
          articleRows,
          wpRows,
          chapterRows,
          userRows,
          profileRows,
          instRows,
          instMemberRows,
          qCardRows,
          qAssessRows,
          subRows
        ] = await Promise.all([
          db.select().from(books),
          db.select().from(articles),
          db.select().from(whitePapers),
          db.select().from(chapters),
          db.select({ id: users.id, name: users.name, createdAt: users.createdAt }).from(users),
          db.select().from(profiles),
          db.select().from(institutions),
          db.select().from(institutionMembers),
          db.select().from(qrateCards),
          db
            .select()
            .from(qrateAssessments)
            .where(
              inArray(qrateAssessments.status, ['confirmed', 'published'])
            ),
          db.select({ id: submissions.id, publicationId: submissions.publicationId, status: submissions.status }).from(submissions)
        ]);

        if (bookRows.length > 0 || articleRows.length > 0 || wpRows.length > 0 || userRows.length > 0) {
          const profileMap = new Map(profileRows.map((p) => [p.userId, p]));

          const authorRecords: InternalAuthorMetaRecord[] = userRows.map((u) => {
            const p = profileMap.get(u.id);
            return {
              id: u.id,
              name: u.name,
              title: p?.title ?? null,
              phdStream: p?.phdStream ?? null,
              designation: p?.designation ?? null,
              institution: p?.institution ?? null,
              academicSummary: p?.academicSummary ?? null,
              photoUrl: p?.photoUrl ?? null,
              orcidId: p?.orcidId ?? null,
              googleScholarId: p?.googleScholarId ?? null,
              websiteUrl: p?.websiteUrl ?? null,
              joinedAt: u.createdAt.toISOString(),
              isSample: false
            };
          });

          const pubRecords: InternalBookMetaRecord[] = [
            ...bookRows.map((b) => ({
              id: b.id,
              type: 'book' as const,
              title: b.title,
              subtitle: b.subtitle,
              hindiTitle: b.hindiTitle,
              description: b.description,
              hindiDescription: b.hindiDescription,
              slug: b.slug,
              bookType: (b.bookType as 'common' | 'individual' | 'institutional') ?? 'common',
              theme: b.theme,
              keywords: b.keywords ? b.keywords.split(',').map((k) => k.trim()).filter(Boolean) : [],
              language: (b.language === 'hi' || b.language === 'bilingual' ? b.language : 'en') as 'en' | 'hi' | 'bilingual',
              isbn: b.isbn,
              doi: b.doi,
              pageCount: b.currentPages || b.capacityPages,
              capacityPages: b.capacityPages,
              currentPages: b.currentPages,
              coverUrl: b.coverUrl,
              status: b.status as InternalPublicationRecord['status'],
              authorId: b.authorId,
              publishedAt: b.updatedAt.toISOString(),
              isSample: false
            })),
            ...articleRows.map((a) => ({
              id: a.id,
              type: 'article' as const,
              title: a.title,
              subtitle: null,
              hindiTitle: null,
              description: a.summary,
              hindiDescription: null,
              slug: a.slug,
              bookType: null,
              theme: null,
              keywords: [],
              language: 'en' as const,
              isbn: null,
              doi: null,
              pageCount: 0,
              capacityPages: null,
              currentPages: null,
              coverUrl: null,
              status: a.status as InternalPublicationRecord['status'],
              authorId: a.authorId,
              publishedAt: a.updatedAt.toISOString(),
              isSample: false
            })),
            ...wpRows.map((w) => ({
              id: w.id,
              type: 'white_paper' as const,
              title: w.title,
              subtitle: null,
              hindiTitle: null,
              description: null,
              hindiDescription: null,
              slug: w.slug,
              bookType: null,
              theme: null,
              keywords: [],
              language: 'en' as const,
              isbn: null,
              doi: null,
              pageCount: 0,
              capacityPages: null,
              currentPages: null,
              coverUrl: null,
              status: w.status as InternalPublicationRecord['status'],
              authorId: w.authorId,
              publishedAt: w.updatedAt.toISOString(),
              isSample: false
            }))
          ];

          const chapterRecords: InternalChapterRecord[] = chapterRows.map((c, idx) => ({
            id: c.id,
            bookId: c.bookId,
            authorId: c.authorId,
            chapterNumber: c.chapterNumber ?? idx + 1,
            title: c.title,
            abstract: c.abstract,
            pageCount: c.pageCount,
            wordCount: c.wordCount,
            status: c.status as InternalChapterRecord['status']
          }));

          const subTargetMap = new Map(subRows.map((s) => [s.id, s.publicationId]));
          const confirmedByPubId = new Map<string, typeof qAssessRows[number]>();
          for (const assess of qAssessRows) {
            if (!assess.assessorId || !assess.confirmedAt) continue;
            const targetPubId = subTargetMap.get(assess.submissionId) ?? assess.submissionId;
            confirmedByPubId.set(targetPubId, assess);
          }

          const validQrateCards: InternalQrateCardRecord[] = [];
          for (const card of qCardRows) {
            const assess = confirmedByPubId.get(card.publicationId);
            if (!assess || !assess.assessorId || !assess.confirmedAt) continue;
            validQrateCards.push({
              id: card.id,
              publicationId: card.publicationId,
              status: assess.status as 'confirmed' | 'published',
              assessorId: assess.assessorId,
              confirmedAt: assess.confirmedAt.toISOString(),
              overallGrade: (card.overallGrade || assess.gradeBand || 'A') as InternalQrateCardRecord['overallGrade'],
              overallScore: Number(card.overallScore ?? assess.overallScore ?? 0),
              dimensions: [],
              badgeUrl: card.badgeUrl ?? '',
              verificationUrl: `/verify/${card.id}`,
              verifiedAt: assess.confirmedAt.toISOString()
            });
          }

          return this.mergeDynamic({
            authors: authorRecords,
            publications: pubRecords,
            chapters: chapterRecords,
            qrateCards: validQrateCards,
            institutions: instRows.map((i) => ({
              id: i.id,
              name: i.name,
              slug: i.slug,
              type: null,
              city: null,
              state: null,
              country: 'IN',
              websiteUrl: null,
              about: i.address ?? null,
              logoUrl: null,
              verified: i.verified,
              verifiedAt: i.verified ? i.createdAt.toISOString() : null,
              joinedAt: i.createdAt.toISOString(),
              isSample: false
            })),
            institutionMemberships: instMemberRows.map((m) => ({
              institutionId: m.institutionId,
              userId: m.userId
            })),
            submissions: subRows.map((s) => ({ id: s.id, status: s.status })),
            sampleDataActive: false
          });
        }
      } catch {
        // Fall through cleanly if local dev DB is offline
      }
    }

    // Opt-in dev/staging sample provider (NEVER runs in production)
    const allowSample =
      process.env.NODE_ENV !== 'production' &&
      (process.env.NODE_ENV === 'development' || process.env.WAIMS_SEED_SAMPLE_DATA === '1');
    if (allowSample && this.devSampleProvider) {
      const sample = this.devSampleProvider();
      if (sample) {
        return this.mergeDynamic({
          authors: sample.authors ?? [],
          publications: sample.publications ?? [],
          chapters: sample.chapters ?? [],
          qrateCards: sample.qrateCards ?? [],
          institutions: sample.institutions ?? [],
          institutionMemberships: sample.institutionMemberships ?? [],
          submissions: sample.submissions ?? [],
          sampleDataActive: true
        });
      }
    }

    // Honest empty default (zero fabricated production data)
    return this.mergeDynamic({
      authors: [],
      publications: [],
      chapters: [],
      qrateCards: [],
      institutions: [],
      institutionMemberships: [],
      submissions: [],
      sampleDataActive: false
    });
  }

  private mapPublication(
    pub: InternalBookMetaRecord,
    authorMap: Map<string, InternalAuthorMetaRecord>,
    qrateByPub: Map<string, InternalQrateCardRecord>
  ): CatalogPageItem {
    const primaryAuthor = toAuthorBrief(authorMap.get(pub.authorId));
    const card = qrateByPub.get(pub.id);
    const confirmed = isAssessorConfirmedQrate(card) ? card : undefined;

    return {
      id: pub.id,
      slug: pub.slug,
      type: pub.type,
      title: pub.title,
      subtitle: pub.subtitle,
      hindiTitle: pub.hindiTitle,
      description: pub.description,
      hindiDescription: pub.hindiDescription,
      bookType: pub.bookType,
      stream: pub.theme,
      theme: pub.theme,
      keywords: [...pub.keywords],
      language: pub.language,
      isbn: pub.isbn,
      doi: pub.doi,
      pageCount: pub.pageCount,
      capacityPages: pub.capacityPages ?? null,
      currentPages: pub.currentPages ?? null,
      coverUrl: pub.coverUrl,
      status: pub.status as CatalogPageItem['status'],
      publishedAt: pub.publishedAt,
      isSample: Boolean(pub.isSample),
      authors: primaryAuthor ? [primaryAuthor] : [],
      qrate: confirmed
        ? {
            overallGrade: confirmed.overallGrade,
            overallScore: confirmed.overallScore,
            badgeUrl: confirmed.badgeUrl,
            verificationUrl: confirmed.verificationUrl,
            verifiedAt: confirmed.verifiedAt
          }
        : null
    };
  }

  public async listCatalog(rawQuery: CatalogPageQuery): Promise<CatalogListResponse> {
    const parsed = CatalogPageQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues.map((i) => i.message).join('; '),
        400,
        'VALIDATION_ERROR'
      );
    }

    const q = parsed.data;
    const ds = await this.loadDataset();
    const authorMap = new Map(ds.authors.map((a) => [a.id, a]));
    const qrateByPub = new Map(
      ds.qrateCards.filter(isAssessorConfirmedQrate).map((c) => [c.publicationId, c])
    );

    const publicPubs = ds.publications.filter((p) => PUBLIC_STATUSES.has(p.status));
    const availableStreams = Array.from(
      new Set(publicPubs.map((p) => p.theme).filter((t): t is string => Boolean(t)))
    ).sort();
    const availableLanguages = Array.from(
      new Set(publicPubs.map((p) => p.language))
    ) as Array<'en' | 'hi' | 'bilingual'>;

    let filtered = publicPubs.map((p) => this.mapPublication(p, authorMap, qrateByPub));

    if (q.type) {
      filtered = filtered.filter((item) => item.type === q.type);
    }
    if (q.status) {
      filtered = filtered.filter((item) => item.status === q.status);
    }
    if (q.language) {
      filtered = filtered.filter((item) => item.language === q.language);
    }
    if (q.stream) {
      const streamLower = q.stream.toLowerCase();
      filtered = filtered.filter(
        (item) =>
          (item.stream && item.stream.toLowerCase().includes(streamLower)) ||
          item.keywords.some((k) => k.toLowerCase().includes(streamLower))
      );
    }
    if (q.q) {
      const needle = q.q.toLowerCase();
      filtered = filtered.filter((item) => {
        const haystack = [
          item.title,
          item.subtitle ?? '',
          item.hindiTitle ?? '',
          item.description ?? '',
          item.stream ?? '',
          item.keywords.join(' '),
          item.authors.map((a) => a.name).join(' ')
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(needle);
      });
    }

    filtered.sort((a, b) => {
      switch (q.sort) {
        case 'oldest':
          return Date.parse(a.publishedAt) - Date.parse(b.publishedAt);
        case 'title_asc':
          return a.title.localeCompare(b.title);
        case 'title_desc':
          return b.title.localeCompare(a.title);
        case 'qrate_desc':
          return (b.qrate?.overallScore ?? -1) - (a.qrate?.overallScore ?? -1);
        case 'newest':
        default:
          return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
      }
    });

    const total = filtered.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / q.limit);
    const start = (q.page - 1) * q.limit;
    const items = filtered.slice(start, start + q.limit);

    return {
      items,
      pagination: {
        page: q.page,
        limit: q.limit,
        total,
        totalPages,
        hasNext: q.page < totalPages,
        hasPrev: q.page > 1
      },
      filters: {
        streams: availableStreams,
        languages: availableLanguages
      },
      sampleDataActive: ds.sampleDataActive
    };
  }

  public async getCatalogBySlug(slug: string): Promise<CatalogDetailResponse> {
    const cleanSlug = slug.trim();
    const ds = await this.loadDataset();
    const pub = ds.publications.find(
      (p) => (p.slug === cleanSlug || p.id === cleanSlug) && PUBLIC_STATUSES.has(p.status)
    );
    if (!pub) {
      throw new AppError(`Publication '${cleanSlug}' not found.`, 404, 'PUBLICATION_NOT_FOUND');
    }

    const authorMap = new Map(ds.authors.map((a) => [a.id, a]));
    const qrateByPub = new Map(
      ds.qrateCards.filter(isAssessorConfirmedQrate).map((c) => [c.publicationId, c])
    );

    const item = this.mapPublication(pub, authorMap, qrateByPub);
    const pubChapters: CatalogChapterPublicSummary[] = ds.chapters
      .filter((c) => c.bookId === pub.id && (c.status === 'published' || c.status === 'accepted'))
      .sort((a, b) => a.chapterNumber - b.chapterNumber)
      .map((c, idx) => ({
        id: c.id,
        chapterNumber: c.chapterNumber,
        title: c.title,
        abstract: c.abstract,
        pageCount: c.pageCount,
        wordCount: c.wordCount,
        author: toAuthorBrief(authorMap.get(c.authorId)),
        isPreviewFree: idx === 0
      }));

    // Collect deduplicated authors (book author + chapter contributors)
    const authorIds = new Set<string>([pub.authorId]);
    for (const ch of ds.chapters) {
      if (ch.bookId === pub.id && (ch.status === 'published' || ch.status === 'accepted')) {
        authorIds.add(ch.authorId);
      }
    }
    const authors = Array.from(authorIds)
      .map((id) => toAuthorBrief(authorMap.get(id)))
      .filter((a): a is CatalogAuthorBrief => Boolean(a));

    const qrate = toPublicQrateCard(qrateByPub.get(pub.id), pub);

    return {
      item: { ...item, authors },
      chapters: pubChapters,
      authors,
      qrate,
      sampleDataActive: ds.sampleDataActive
    };
  }

  public async getPublicAuthorProfile(authorId: string): Promise<AuthorProfilePageResponse> {
    const ds = await this.loadDataset();
    const author = ds.authors.find((a) => a.id === authorId);
    if (!author) {
      throw new AppError(`Author '${authorId}' not found.`, 404, 'AUTHOR_NOT_FOUND');
    }

    const authorMap = new Map(ds.authors.map((a) => [a.id, a]));
    const qrateByPub = new Map(
      ds.qrateCards.filter(isAssessorConfirmedQrate).map((c) => [c.publicationId, c])
    );

    const authoredBookIds = new Set(
      ds.chapters
        .filter((c) => c.authorId === author.id && (c.status === 'published' || c.status === 'accepted'))
        .map((c) => c.bookId)
    );

    const works = ds.publications
      .filter(
        (p) =>
          PUBLIC_STATUSES.has(p.status) &&
          (p.authorId === author.id || authoredBookIds.has(p.id))
      )
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
      .map((p) => this.mapPublication(p, authorMap, qrateByPub));

    const confirmedScores = works
      .map((w) => w.qrate?.overallScore)
      .filter((s): s is number => typeof s === 'number');

    const averageQrateScore =
      confirmedScores.length > 0
        ? Math.round((confirmedScores.reduce((sum, s) => sum + s, 0) / confirmedScores.length) * 10) / 10
        : null;

    return {
      author: {
        id: author.id,
        name: author.name,
        title: author.title,
        designation: author.designation,
        institution: author.institution,
        photoUrl: author.photoUrl,
        phdStream: author.phdStream,
        academicSummary: author.academicSummary,
        orcidId: author.orcidId,
        googleScholarId: author.googleScholarId,
        websiteUrl: author.websiteUrl,
        joinedAt: author.joinedAt,
        isSample: Boolean(author.isSample)
      },
      works,
      stats: {
        totalPublishedWorks: works.length,
        confirmedQrateCount: confirmedScores.length,
        averageQrateScore
      },
      sampleDataActive: ds.sampleDataActive
    };
  }

  /**
   * Public verified institution profile (GET /api/institutions/public/[slug]).
   * Unverified or unknown institutions strictly return 404. Never returns emails/phones/private fields.
   */
  public async getPublicInstitutionProfile(slug: string): Promise<InstitutionPublicProfileResponse> {
    const cleanSlug = slug.trim().toLowerCase();
    if (!SAFE_INSTITUTION_SLUG.test(cleanSlug)) {
      throw new AppError('Institution not found.', 404, 'INSTITUTION_NOT_FOUND');
    }

    const ds = await this.loadDataset();
    const inst = ds.institutions.find((i) => i.slug.toLowerCase() === cleanSlug && i.verified);
    if (!inst) {
      throw new AppError('Institution not found.', 404, 'INSTITUTION_NOT_FOUND');
    }

    const authorMap = new Map(ds.authors.map((a) => [a.id, a]));
    const qrateByPub = new Map(
      ds.qrateCards.filter(isAssessorConfirmedQrate).map((c) => [c.publicationId, c])
    );

    const memberIds = new Set<string>(
      ds.institutionMemberships
        .filter((m) => m.institutionId === inst.id)
        .map((m) => m.userId)
    );

    // Also include authors whose profile institution name matches the verified institution
    const normalizedInstName = inst.name.trim().toLowerCase();
    for (const a of ds.authors) {
      if (a.institution && a.institution.trim().toLowerCase() === normalizedInstName) {
        memberIds.add(a.id);
      }
    }

    const members = Array.from(memberIds)
      .map((id) => toAuthorBrief(authorMap.get(id)))
      .filter((a): a is CatalogAuthorBrief => Boolean(a));

    const chapterBookIds = new Set(
      ds.chapters
        .filter((c) => memberIds.has(c.authorId) && (c.status === 'published' || c.status === 'accepted'))
        .map((c) => c.bookId)
    );

    const works = ds.publications
      .filter(
        (p) =>
          PUBLIC_STATUSES.has(p.status) &&
          (memberIds.has(p.authorId) || chapterBookIds.has(p.id))
      )
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
      .map((p) => this.mapPublication(p, authorMap, qrateByPub));

    return {
      institution: {
        id: inst.id,
        slug: inst.slug,
        name: inst.name,
        type: inst.type ?? null,
        city: inst.city ?? null,
        state: inst.state ?? null,
        country: inst.country ?? null,
        websiteUrl: inst.websiteUrl ?? null,
        about: inst.about ?? null,
        logoUrl: inst.logoUrl ?? null,
        verifiedAt: inst.verifiedAt ?? inst.joinedAt ?? null,
        isSample: Boolean(inst.isSample)
      },
      members,
      works,
      sampleDataActive: ds.sampleDataActive
    };
  }

  public async getAdminDashboardStats(actor: {
    id: string;
    role: UserRole;
  }): Promise<AdminDashboardStatsResponse> {
    if (actor.role !== 'admin' && actor.role !== 'super_admin') {
      throw new AppError(
        'Only administrators can access panel dashboard statistics.',
        403,
        'FORBIDDEN'
      );
    }

    const ds = await this.loadDataset();
    const pubs = ds.publications;
    const confirmedCards = ds.qrateCards.filter(isAssessorConfirmedQrate).length;
    const verifiedInsts = ds.institutions.filter((i) => i.verified).length;
    const pendingSubs = ds.submissions.filter(
      (s) => s.status === 'submitted' || s.status === 'in_review' || s.status === 'pending'
    ).length;

    return {
      publications: {
        total: pubs.length,
        published: pubs.filter((p) => p.status === 'published').length,
        acceptingChapters: pubs.filter((p) => p.status === 'accepting_chapters').length,
        preLaunch: pubs.filter((p) => p.status === 'pre_launch').length,
        inReview: pubs.filter((p) => p.status === 'review').length,
        draft: pubs.filter((p) => p.status === 'draft').length
      },
      authors: {
        total: ds.authors.length
      },
      institutions: {
        total: ds.institutions.length,
        verified: verifiedInsts,
        pending: ds.institutions.length - verifiedInsts
      },
      qrate: {
        confirmedCards
      },
      submissions: {
        total: ds.submissions.length,
        pending: pendingSubs
      },
      sampleDataActive: ds.sampleDataActive,
      generatedAt: new Date().toISOString()
    };
  }
}

const g_pageData = globalThis as unknown as { __waimsPageDataService?: PageDataService };
export const defaultPageDataService: PageDataService =
  (g_pageData.__waimsPageDataService ??= new PageDataService());
