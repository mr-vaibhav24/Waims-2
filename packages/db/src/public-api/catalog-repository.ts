import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import {
  AppError,
  type PaginationMeta,
  type PublicAuthorProfile,
  type PublicAuthorsQuery,
  PublicAuthorsQuerySchema,
  type PublicCatalogItem,
  type PublicCatalogQuery,
  PublicCatalogQuerySchema,
  type PublicCatalogType,
  type PublicInstitutionProfile,
  type PublicInstitutionsQuery,
  PublicInstitutionsQuerySchema,
  type PublicQrateCard,
  type PublicQrateDimensionScore,
  type PublicQrateQuery,
  PublicQrateQuerySchema,
  type PublicSearchHit,
  type PublicSearchQuery,
  PublicSearchQuerySchema
} from '@waims/types';
import { books, articles, whitePapers } from '../schema/publications';
import { users, profiles, institutions } from '../schema/users';
import { qrateAssessments, qrateCards } from '../schema/qrate';
import { submissions } from '../schema/workflow';
import { createDbClient, type DbClient } from '../index';

export interface InternalAuthorRecord {
  id: string;
  name: string;
  email?: string; // PRIVATE - NEVER EXPOSED BY PUBLIC API
  role?: string; // PRIVATE - NEVER EXPOSED BY PUBLIC API
  title: string | null;
  phdStream: string | null;
  designation: string | null;
  institution: string | null;
  academicSummary: string | null;
  photoUrl: string | null;
  orcidId: string | null;
  googleScholarId: string | null;
  websiteUrl: string | null;
  joinedAt: string;
}

export interface InternalPublicationRecord {
  id: string;
  type: PublicCatalogType;
  title: string;
  subtitle: string | null;
  hindiTitle: string | null;
  description: string | null;
  hindiDescription: string | null;
  slug: string;
  bookType: 'common' | 'individual' | 'institutional' | null;
  theme: string | null;
  keywords: string[];
  language: 'en' | 'hi' | 'bilingual';
  isbn: string | null;
  doi: string | null;
  pageCount: number;
  coverUrl: string | null;
  status: 'draft' | 'pre_launch' | 'accepting_chapters' | 'review' | 'published' | 'archived';
  authorId: string;
  publishedAt: string;
}

export interface InternalQrateCardRecord {
  id: string;
  publicationId: string;
  status: 'draft' | 'confirmed' | 'published';
  assessorId: string | null;
  confirmedAt: string | null;
  overallGrade: 'A+++' | 'A++' | 'A+' | 'A' | 'B++' | 'B+' | 'B';
  overallScore: number;
  dimensions: PublicQrateDimensionScore[];
  badgeUrl: string;
  verificationUrl: string;
  verifiedAt: string;
}

export interface InternalInstitutionRecord {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  state: string | null;
  country: string;
  websiteUrl: string | null;
  verified: boolean;
  billingEmail?: string; // PRIVATE - NEVER EXPOSED BY PUBLIC API
  pooledQuotaRemaining?: number; // PRIVATE - NEVER EXPOSED BY PUBLIC API
  joinedAt: string;
}

export interface PublicCatalogDataset {
  authors?: InternalAuthorRecord[];
  publications?: InternalPublicationRecord[];
  qrateCards?: InternalQrateCardRecord[];
  institutions?: InternalInstitutionRecord[];
}

const VALID_GRADES = new Set(['A+++', 'A++', 'A+', 'A', 'B++', 'B+', 'B']);

const DIMENSION_LABELS: Record<PublicQrateDimensionScore['dimension'], string> = {
  research_depth: 'Research Depth',
  innovation: 'Innovation',
  social_benefit: 'Social Benefit',
  sdg_alignment: 'SDG Alignment',
  green_env: 'Green & Environment',
  energy: 'Energy Efficiency',
  academic_rigor: 'Academic Rigor',
  contributor_credibility: 'Contributor Credibility'
};

function paginate<T>(items: T[], page: number, limit: number): { data: T[]; pagination: PaginationMeta } {
  const total = items.length;
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  const start = (page - 1) * limit;
  const data = items.slice(start, start + limit);
  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1
    }
  };
}

/**
 * Strict assessor-confirmation gate for Qrate scores (QC P7-T04 #2).
 * Only assessments explicitly confirmed by a human assessor (assessorId + confirmedAt
 * + status in confirmed/published) may be exposed publicly.
 */
export function isAssessorConfirmedQrate(card: InternalQrateCardRecord | undefined): card is InternalQrateCardRecord {
  if (!card) return false;
  if (card.status !== 'confirmed' && card.status !== 'published') return false;
  if (!card.assessorId || !card.confirmedAt) return false;
  return true;
}

function parseRadarDimensions(radarJson: string): PublicQrateDimensionScore[] {
  try {
    const parsed = JSON.parse(radarJson) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is PublicQrateDimensionScore =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as Record<string, unknown>).dimension === 'string' &&
          typeof (item as Record<string, unknown>).score === 'number'
      );
    }
    if (parsed && typeof parsed === 'object') {
      const result: PublicQrateDimensionScore[] = [];
      for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
        if (key in DIMENSION_LABELS && typeof val === 'number') {
          const dim = key as PublicQrateDimensionScore['dimension'];
          result.push({
            dimension: dim,
            label: DIMENSION_LABELS[dim],
            score: val,
            weight: 1.0
          });
        }
      }
      return result;
    }
  } catch {
    // Ignore malformed JSON and return empty array
  }
  return [];
}

function normalizeLanguage(lang: string | null | undefined): 'en' | 'hi' | 'bilingual' {
  if (lang === 'hi' || lang === 'bilingual') return lang;
  return 'en';
}

function normalizeBookType(
  bt: string | null | undefined
): 'common' | 'individual' | 'institutional' | null {
  if (bt === 'common' || bt === 'individual' || bt === 'institutional') return bt;
  return null;
}

/**
 * Read real published records from PostgreSQL (P1-T01 Drizzle schema).
 * - Publications: status === 'published' only
 * - Authors: public profile columns only (email, passwordHash, totpSecret, role never selected)
 * - Institutions: verified === true only (adminId never selected)
 * - Qrate cards: assessor-confirmed (status in confirmed/published, assessorId & confirmedAt NOT NULL)
 */
export async function loadPublishedDatasetFromDb(db: DbClient): Promise<PublicCatalogDataset> {
  const [publishedBooks, publishedArticles, publishedWhitePapers, verifiedInstitutions, authorRows, confirmedQrateRows] =
    await Promise.all([
      db
        .select({
          id: books.id,
          title: books.title,
          subtitle: books.subtitle,
          hindiTitle: books.hindiTitle,
          description: books.description,
          hindiDescription: books.hindiDescription,
          keywords: books.keywords,
          slug: books.slug,
          bookType: books.bookType,
          theme: books.theme,
          currentPages: books.currentPages,
          status: books.status,
          isbn: books.isbn,
          doi: books.doi,
          language: books.language,
          coverUrl: books.coverUrl,
          authorId: books.authorId,
          updatedAt: books.updatedAt
        })
        .from(books)
        .where(eq(books.status, 'published')),

      db
        .select({
          id: articles.id,
          authorId: articles.authorId,
          title: articles.title,
          slug: articles.slug,
          summary: articles.summary,
          status: articles.status,
          updatedAt: articles.updatedAt
        })
        .from(articles)
        .where(eq(articles.status, 'published')),

      db
        .select({
          id: whitePapers.id,
          authorId: whitePapers.authorId,
          title: whitePapers.title,
          slug: whitePapers.slug,
          status: whitePapers.status,
          updatedAt: whitePapers.updatedAt
        })
        .from(whitePapers)
        .where(eq(whitePapers.status, 'published')),

      db
        .select({
          id: institutions.id,
          name: institutions.name,
          slug: institutions.slug,
          address: institutions.address,
          verified: institutions.verified,
          createdAt: institutions.createdAt
        })
        .from(institutions)
        .where(eq(institutions.verified, true)),

      db
        .select({
          id: users.id,
          name: users.name,
          joinedAt: users.createdAt,
          title: profiles.title,
          phdStream: profiles.phdStream,
          designation: profiles.designation,
          institution: profiles.institution,
          academicSummary: profiles.academicSummary,
          photoUrl: profiles.photoUrl,
          orcidId: profiles.orcidId,
          googleScholarId: profiles.googleScholarId,
          websiteUrl: profiles.websiteUrl
        })
        .from(users)
        .innerJoin(profiles, eq(profiles.userId, users.id)),

      db
        .select({
          cardId: qrateCards.id,
          publicationId: qrateCards.publicationId,
          overallGrade: qrateCards.overallGrade,
          overallScore: qrateCards.overallScore,
          radarScoresJson: qrateCards.radarScoresJson,
          badgeUrl: qrateCards.badgeUrl,
          generatedAt: qrateCards.generatedAt,
          assessmentStatus: qrateAssessments.status,
          assessorId: qrateAssessments.assessorId,
          confirmedAt: qrateAssessments.confirmedAt
        })
        .from(qrateCards)
        .innerJoin(submissions, eq(submissions.publicationId, qrateCards.publicationId))
        .innerJoin(qrateAssessments, eq(qrateAssessments.submissionId, submissions.id))
        .where(
          and(
            inArray(qrateAssessments.status, ['confirmed', 'published']),
            isNotNull(qrateAssessments.assessorId),
            isNotNull(qrateAssessments.confirmedAt)
          )
        )
    ]);

  const mappedPublications: InternalPublicationRecord[] = [
    ...publishedBooks.map((b) => ({
      id: b.id,
      type: 'book' as const,
      title: b.title,
      subtitle: b.subtitle,
      hindiTitle: b.hindiTitle,
      description: b.description,
      hindiDescription: b.hindiDescription,
      slug: b.slug,
      bookType: normalizeBookType(b.bookType),
      theme: b.theme,
      keywords: b.keywords
        ? b.keywords
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean)
        : [],
      language: normalizeLanguage(b.language),
      isbn: b.isbn,
      doi: b.doi,
      pageCount: b.currentPages,
      coverUrl: b.coverUrl,
      status: 'published' as const,
      authorId: b.authorId,
      publishedAt: b.updatedAt.toISOString()
    })),
    ...publishedArticles.map((a) => ({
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
      coverUrl: null,
      status: 'published' as const,
      authorId: a.authorId,
      publishedAt: a.updatedAt.toISOString()
    })),
    ...publishedWhitePapers.map((w) => ({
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
      coverUrl: null,
      status: 'published' as const,
      authorId: w.authorId,
      publishedAt: w.updatedAt.toISOString()
    }))
  ];

  const mappedAuthors: InternalAuthorRecord[] = authorRows.map((a) => ({
    id: a.id,
    name: a.name,
    title: a.title,
    phdStream: a.phdStream,
    designation: a.designation,
    institution: a.institution,
    academicSummary: a.academicSummary,
    photoUrl: a.photoUrl,
    orcidId: a.orcidId,
    googleScholarId: a.googleScholarId,
    websiteUrl: a.websiteUrl,
    joinedAt: a.joinedAt.toISOString()
  }));

  const mappedInstitutions: InternalInstitutionRecord[] = verifiedInstitutions.map((inst) => ({
    id: inst.id,
    name: inst.name,
    slug: inst.slug,
    city: inst.address ?? null,
    state: null,
    country: 'India',
    websiteUrl: null,
    verified: true,
    joinedAt: inst.createdAt.toISOString()
  }));

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://waims.org').replace(/\/$/, '');
  const mappedQrate: InternalQrateCardRecord[] = [];
  for (const row of confirmedQrateRows) {
    if (!VALID_GRADES.has(row.overallGrade)) continue;
    mappedQrate.push({
      id: row.cardId,
      publicationId: row.publicationId,
      status: row.assessmentStatus === 'published' ? 'published' : 'confirmed',
      assessorId: row.assessorId,
      confirmedAt: row.confirmedAt ? row.confirmedAt.toISOString() : null,
      overallGrade: row.overallGrade as InternalQrateCardRecord['overallGrade'],
      overallScore: row.overallScore,
      dimensions: parseRadarDimensions(row.radarScoresJson),
      badgeUrl: row.badgeUrl || `${appUrl}/qrate/badges/${row.publicationId}.svg`,
      verificationUrl: `${appUrl}/qrate/verify/${row.cardId}`,
      verifiedAt: (row.confirmedAt ?? row.generatedAt).toISOString()
    });
  }

  return {
    authors: mappedAuthors,
    publications: mappedPublications,
    institutions: mappedInstitutions,
    qrateCards: mappedQrate
  };
}

/**
 * Public Read-Only Repository for Catalog, Authors, Verified Institutions, and Assessor-Confirmed Qrate Cards (P7-T04-S1).
 *
 * ZERO hard-coded fictional data: starts completely empty unless backed by PostgreSQL (P1-T01 schema)
 * or explicit test fixtures passed into the constructor.
 */
export class PublicCatalogRepository {
  private authors: Map<string, InternalAuthorRecord> = new Map();
  private publications: Map<string, InternalPublicationRecord> = new Map();
  private qrateCards: Map<string, InternalQrateCardRecord> = new Map();
  private institutions: Map<string, InternalInstitutionRecord> = new Map();
  private dbClient: DbClient | null = null;
  private readonly useEnvDatabase: boolean;

  constructor(options?: PublicCatalogDataset & { db?: DbClient | null; useEnvDatabase?: boolean }) {
    this.dbClient = options?.db ?? null;
    this.useEnvDatabase = options?.useEnvDatabase ?? false;
    this.replaceDataset(options);
  }

  public replaceDataset(dataset?: PublicCatalogDataset): void {
    this.authors.clear();
    this.publications.clear();
    this.qrateCards.clear();
    this.institutions.clear();
    for (const a of dataset?.authors ?? []) this.authors.set(a.id, a);
    for (const p of dataset?.publications ?? []) this.publications.set(p.id, p);
    for (const q of dataset?.qrateCards ?? []) this.qrateCards.set(q.publicationId, q);
    for (const inst of dataset?.institutions ?? []) this.institutions.set(inst.id, inst);
  }

  /**
   * Synchronize snapshot from PostgreSQL when a database client or DATABASE_URL is configured.
   * Returns honest empty state when no database is configured in local dev/test.
   * Fails closed (503) in production if the configured database is unreachable.
   */
  public async syncFromDatabase(): Promise<void> {
    let client = this.dbClient;
    if (!client && this.useEnvDatabase) {
      const dbUrl = process.env.DATABASE_URL?.trim();
      if (!dbUrl) return;
      client = createDbClient(dbUrl);
      this.dbClient = client;
    }
    if (!client) return;

    try {
      const dataset = await loadPublishedDatasetFromDb(client);
      this.replaceDataset(dataset);
    } catch {
      if (process.env.NODE_ENV === 'production') {
        throw new AppError(
          'Public catalog database is temporarily unavailable.',
          503,
          'CATALOG_DB_UNAVAILABLE'
        );
      }
      // In non-production local dev without a running Postgres container, return empty lists honestly
    }
  }

  public async listCatalogAsync(rawQuery: PublicCatalogQuery = {}) {
    await this.syncFromDatabase();
    return this.listCatalog(rawQuery);
  }

  public async getCatalogItemAsync(idOrSlug: string) {
    await this.syncFromDatabase();
    return this.getCatalogItem(idOrSlug);
  }

  public async listAuthorsAsync(rawQuery: PublicAuthorsQuery = {}) {
    await this.syncFromDatabase();
    return this.listAuthors(rawQuery);
  }

  public async getAuthorByIdAsync(id: string) {
    await this.syncFromDatabase();
    return this.getAuthorById(id);
  }

  public async listQrateCardsAsync(rawQuery: PublicQrateQuery = {}) {
    await this.syncFromDatabase();
    return this.listQrateCards(rawQuery);
  }

  public async getQrateCardByPublicationIdAsync(publicationId: string) {
    await this.syncFromDatabase();
    return this.getQrateCardByPublicationId(publicationId);
  }

  public async listInstitutionsAsync(rawQuery: PublicInstitutionsQuery = {}) {
    await this.syncFromDatabase();
    return this.listInstitutions(rawQuery);
  }

  public async getInstitutionByIdOrSlugAsync(idOrSlug: string) {
    await this.syncFromDatabase();
    return this.getInstitutionByIdOrSlug(idOrSlug);
  }

  public async searchPublicAsync(rawQuery: PublicSearchQuery) {
    await this.syncFromDatabase();
    return this.searchPublic(rawQuery);
  }

  public listCatalog(rawQuery: PublicCatalogQuery = {}): {
    data: PublicCatalogItem[];
    pagination: PaginationMeta;
  } {
    const query = PublicCatalogQuerySchema.parse(rawQuery);
    const searchNeedle = query.q?.toLowerCase();

    let items = Array.from(this.publications.values())
      // STRICT: Never expose drafts, archived, or review-stage works
      .filter((pub) => pub.status === 'published')
      .map((pub) => this.toPublicCatalogItem(pub));

    if (searchNeedle) {
      items = items.filter((item) => {
        const haystack = [
          item.title,
          item.subtitle ?? '',
          item.hindiTitle ?? '',
          item.description ?? '',
          item.hindiDescription ?? '',
          item.theme ?? '',
          item.author.name,
          ...item.keywords
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(searchNeedle);
      });
    }

    if (query.type) {
      items = items.filter((item) => item.type === query.type);
    }

    if (query.theme) {
      const themeNeedle = query.theme.toLowerCase();
      items = items.filter((item) => (item.theme ?? '').toLowerCase().includes(themeNeedle));
    }

    if (query.language) {
      items = items.filter((item) => item.language === query.language);
    }

    if (query.authorId) {
      items = items.filter((item) => item.author.id === query.authorId);
    }

    if (query.minQrateScore !== undefined) {
      items = items.filter(
        (item) => item.qrate !== null && item.qrate.overallScore >= query.minQrateScore!
      );
    }

    items.sort((a, b) => {
      if (query.sort === 'qrate_desc') {
        return (b.qrate?.overallScore ?? -1) - (a.qrate?.overallScore ?? -1);
      }
      if (query.sort === 'title_asc') {
        return a.title.localeCompare(b.title);
      }
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });

    return paginate(items, query.page, query.limit);
  }

  public getCatalogItem(
    idOrSlug: string
  ): (PublicCatalogItem & { qrateCard: PublicQrateCard | null }) | null {
    const needle = idOrSlug.trim().toLowerCase();
    for (const pub of this.publications.values()) {
      if (pub.status !== 'published') continue;
      if (pub.id.toLowerCase() === needle || pub.slug.toLowerCase() === needle) {
        return {
          ...this.toPublicCatalogItem(pub),
          qrateCard: this.getQrateCardByPublicationId(pub.id)
        };
      }
    }
    return null;
  }

  public updateBookIdentifiers(
    idOrSlug: string,
    identifiers: { isbn?: string | null; doi?: string | null }
  ): InternalPublicationRecord | null {
    const needle = idOrSlug.trim().toLowerCase();
    for (const pub of this.publications.values()) {
      if (pub.id.toLowerCase() === needle || pub.slug.toLowerCase() === needle) {
        if (identifiers.isbn !== undefined) pub.isbn = identifiers.isbn;
        if (identifiers.doi !== undefined) pub.doi = identifiers.doi;
        this.publications.set(pub.id, pub);
        return pub;
      }
    }
    return null;
  }

  public listAuthors(rawQuery: PublicAuthorsQuery = {}): {
    data: PublicAuthorProfile[];
    pagination: PaginationMeta;
  } {
    const query = PublicAuthorsQuerySchema.parse(rawQuery);
    let profilesList = Array.from(this.authors.values()).map((a) => this.toPublicAuthorProfile(a));

    if (query.q) {
      const needle = query.q.toLowerCase();
      profilesList = profilesList.filter((p) =>
        [p.name, p.institution ?? '', p.phdStream ?? '', p.academicSummary ?? '']
          .join(' ')
          .toLowerCase()
          .includes(needle)
      );
    }

    if (query.institution) {
      const instNeedle = query.institution.toLowerCase();
      profilesList = profilesList.filter((p) =>
        (p.institution ?? '').toLowerCase().includes(instNeedle)
      );
    }

    if (query.stream) {
      const streamNeedle = query.stream.toLowerCase();
      profilesList = profilesList.filter((p) =>
        (p.phdStream ?? '').toLowerCase().includes(streamNeedle)
      );
    }

    profilesList.sort(
      (a, b) => b.publishedWorksCount - a.publishedWorksCount || a.name.localeCompare(b.name)
    );
    return paginate(profilesList, query.page, query.limit);
  }

  public getAuthorById(id: string): (PublicAuthorProfile & { works: PublicCatalogItem[] }) | null {
    const author = this.authors.get(id);
    if (!author) return null;
    const works = Array.from(this.publications.values())
      .filter((pub) => pub.status === 'published' && pub.authorId === author.id)
      .map((pub) => this.toPublicCatalogItem(pub));

    return {
      ...this.toPublicAuthorProfile(author),
      works
    };
  }

  public listQrateCards(rawQuery: PublicQrateQuery = {}): {
    data: PublicQrateCard[];
    pagination: PaginationMeta;
  } {
    const query = PublicQrateQuerySchema.parse(rawQuery);
    let cards: PublicQrateCard[] = [];

    for (const card of this.qrateCards.values()) {
      // STRICT: Only assessor-confirmed scores on published works
      if (!isAssessorConfirmedQrate(card)) continue;
      const pub = this.publications.get(card.publicationId);
      if (!pub || pub.status !== 'published') continue;
      cards.push(this.toPublicQrateCard(card, pub));
    }

    if (query.gradeBand) {
      cards = cards.filter((c) => c.overallGrade === query.gradeBand);
    }

    if (query.minScore !== undefined) {
      cards = cards.filter((c) => c.overallScore >= query.minScore!);
    }

    if (query.publicationId) {
      cards = cards.filter((c) => c.publicationId === query.publicationId);
    }

    cards.sort((a, b) => b.overallScore - a.overallScore);
    return paginate(cards, query.page, query.limit);
  }

  public getQrateCardByPublicationId(publicationId: string): PublicQrateCard | null {
    const pub = this.publications.get(publicationId);
    if (!pub || pub.status !== 'published') return null;
    const card = this.qrateCards.get(publicationId);
    if (!isAssessorConfirmedQrate(card)) return null;
    return this.toPublicQrateCard(card, pub);
  }

  public listInstitutions(rawQuery: PublicInstitutionsQuery = {}): {
    data: PublicInstitutionProfile[];
    pagination: PaginationMeta;
  } {
    const query = PublicInstitutionsQuerySchema.parse(rawQuery);
    let list = Array.from(this.institutions.values())
      // STRICT: Only expose verified public institutions
      .filter((inst) => inst.verified)
      .map((inst) => this.toPublicInstitutionProfile(inst));

    if (query.q) {
      const needle = query.q.toLowerCase();
      list = list.filter((i) =>
        [i.name, i.slug, i.city ?? '', i.state ?? '', i.country]
          .join(' ')
          .toLowerCase()
          .includes(needle)
      );
    }

    if (query.country) {
      const countryNeedle = query.country.toLowerCase();
      list = list.filter((i) => i.country.toLowerCase() === countryNeedle);
    }

    list.sort(
      (a, b) => b.publishedWorksCount - a.publishedWorksCount || a.name.localeCompare(b.name)
    );
    return paginate(list, query.page, query.limit);
  }

  public getInstitutionByIdOrSlug(
    idOrSlug: string
  ): (PublicInstitutionProfile & { works: PublicCatalogItem[]; authors: PublicAuthorProfile[] }) | null {
    const needle = idOrSlug.trim().toLowerCase();
    for (const inst of this.institutions.values()) {
      if (!inst.verified) continue;
      if (inst.id.toLowerCase() === needle || inst.slug.toLowerCase() === needle) {
        const authorsList = Array.from(this.authors.values())
          .filter((a) => (a.institution ?? '').toLowerCase() === inst.name.toLowerCase())
          .map((a) => this.toPublicAuthorProfile(a));
        const authorIds = new Set(authorsList.map((a) => a.id));
        const works = Array.from(this.publications.values())
          .filter((p) => p.status === 'published' && authorIds.has(p.authorId))
          .map((p) => this.toPublicCatalogItem(p));

        return {
          ...this.toPublicInstitutionProfile(inst),
          works,
          authors: authorsList
        };
      }
    }
    return null;
  }

  public searchPublic(rawQuery: PublicSearchQuery): {
    query: string;
    data: PublicSearchHit[];
    facets: { publications: number; authors: number; institutions: number };
    pagination: PaginationMeta;
  } {
    const query = PublicSearchQuerySchema.parse(rawQuery);
    const needle = query.q.toLowerCase();
    const hits: PublicSearchHit[] = [];

    if (query.entityType === 'all' || query.entityType === 'publication') {
      for (const pub of this.publications.values()) {
        if (pub.status !== 'published') continue;
        if (query.language && pub.language !== query.language) continue;
        const item = this.toPublicCatalogItem(pub);
        const titleMatch =
          item.title.toLowerCase().includes(needle) ||
          (item.hindiTitle ?? '').toLowerCase().includes(needle);
        const bodyMatch = [
          item.subtitle ?? '',
          item.description ?? '',
          item.hindiDescription ?? '',
          item.theme ?? '',
          item.author.name,
          ...item.keywords
        ]
          .join(' ')
          .toLowerCase()
          .includes(needle);
        if (titleMatch || bodyMatch) {
          hits.push({
            entityType: 'publication',
            id: item.id,
            title: item.title,
            subtitle: item.hindiTitle || item.subtitle || item.theme || null,
            slug: item.slug,
            language: item.language,
            qrateGrade: item.qrate?.overallGrade ?? null,
            qrateScore: item.qrate?.overallScore ?? null,
            relevanceScore: titleMatch ? 0.96 : 0.78,
            url: `/api/v1/publications/${item.slug}`
          });
        }
      }
    }

    if (query.entityType === 'all' || query.entityType === 'author') {
      for (const author of this.authors.values()) {
        const profile = this.toPublicAuthorProfile(author);
        const nameMatch = profile.name.toLowerCase().includes(needle);
        const metaMatch = [
          profile.institution ?? '',
          profile.phdStream ?? '',
          profile.academicSummary ?? ''
        ]
          .join(' ')
          .toLowerCase()
          .includes(needle);
        if (nameMatch || metaMatch) {
          hits.push({
            entityType: 'author',
            id: profile.id,
            title: profile.name,
            subtitle: profile.institution ?? profile.phdStream ?? null,
            slug: null,
            language: null,
            qrateGrade: null,
            qrateScore: profile.averageQrateScore,
            relevanceScore: nameMatch ? 0.92 : 0.72,
            url: `/api/v1/authors/${profile.id}`
          });
        }
      }
    }

    if (query.entityType === 'all' || query.entityType === 'institution') {
      for (const inst of this.institutions.values()) {
        if (!inst.verified) continue;
        const profile = this.toPublicInstitutionProfile(inst);
        const nameMatch = profile.name.toLowerCase().includes(needle);
        const metaMatch = [profile.city ?? '', profile.state ?? '', profile.country]
          .join(' ')
          .toLowerCase()
          .includes(needle);
        if (nameMatch || metaMatch) {
          hits.push({
            entityType: 'institution',
            id: profile.id,
            title: profile.name,
            subtitle: [profile.city, profile.country].filter(Boolean).join(', '),
            slug: profile.slug,
            language: null,
            qrateGrade: null,
            qrateScore: profile.averageQrateScore,
            relevanceScore: nameMatch ? 0.9 : 0.7,
            url: `/api/v1/institutions/${profile.slug}`
          });
        }
      }
    }

    hits.sort((a, b) => b.relevanceScore - a.relevanceScore || a.title.localeCompare(b.title));

    const facets = {
      publications: hits.filter((h) => h.entityType === 'publication').length,
      authors: hits.filter((h) => h.entityType === 'author').length,
      institutions: hits.filter((h) => h.entityType === 'institution').length
    };

    const paged = paginate(hits, query.page, query.limit);
    return {
      query: query.q,
      data: paged.data,
      facets,
      pagination: paged.pagination
    };
  }

  private toPublicInstitutionProfile(inst: InternalInstitutionRecord): PublicInstitutionProfile {
    const affiliatedAuthors = Array.from(this.authors.values()).filter(
      (a) => (a.institution ?? '').toLowerCase() === inst.name.toLowerCase()
    );
    const authorIds = new Set(affiliatedAuthors.map((a) => a.id));
    const publishedWorks = Array.from(this.publications.values()).filter(
      (p) => p.status === 'published' && authorIds.has(p.authorId)
    );
    const scores = publishedWorks
      .map((p) => this.qrateCards.get(p.id))
      .filter((c): c is InternalQrateCardRecord => isAssessorConfirmedQrate(c))
      .map((c) => c.overallScore);
    const avgScore =
      scores.length > 0
        ? Math.round((scores.reduce((acc, s) => acc + s, 0) / scores.length) * 100) / 100
        : null;

    // Deliberately strips private fields: billingEmail, pooledQuotaRemaining
    return {
      id: inst.id,
      name: inst.name,
      slug: inst.slug,
      city: inst.city,
      state: inst.state,
      country: inst.country,
      websiteUrl: inst.websiteUrl,
      verified: true,
      publishedWorksCount: publishedWorks.length,
      researchersCount: affiliatedAuthors.length,
      averageQrateScore: avgScore,
      joinedAt: inst.joinedAt
    };
  }

  private toPublicCatalogItem(pub: InternalPublicationRecord): PublicCatalogItem {
    const author = this.authors.get(pub.authorId);
    const qrate = this.qrateCards.get(pub.id);
    const confirmedQrate = isAssessorConfirmedQrate(qrate) ? qrate : null;
    return {
      id: pub.id,
      type: pub.type,
      title: pub.title,
      subtitle: pub.subtitle,
      hindiTitle: pub.hindiTitle,
      description: pub.description,
      hindiDescription: pub.hindiDescription,
      slug: pub.slug,
      bookType: pub.bookType,
      theme: pub.theme,
      keywords: [...pub.keywords],
      language: pub.language,
      isbn: pub.isbn,
      doi: pub.doi,
      pageCount: pub.pageCount,
      coverUrl: pub.coverUrl,
      publishedAt: pub.publishedAt,
      author: {
        id: author?.id ?? pub.authorId,
        name: author?.name ?? 'WAIMS Author',
        title: author?.title ?? null,
        institution: author?.institution ?? null,
        orcidId: author?.orcidId ?? null
      },
      qrate: confirmedQrate
        ? {
            overallGrade: confirmedQrate.overallGrade,
            overallScore: confirmedQrate.overallScore,
            badgeUrl: confirmedQrate.badgeUrl
          }
        : null
    };
  }

  private toPublicAuthorProfile(author: InternalAuthorRecord): PublicAuthorProfile {
    const publishedWorks = Array.from(this.publications.values()).filter(
      (p) => p.status === 'published' && p.authorId === author.id
    );
    const qrateScores = publishedWorks
      .map((p) => this.qrateCards.get(p.id))
      .filter((c): c is InternalQrateCardRecord => isAssessorConfirmedQrate(c))
      .map((c) => c.overallScore);

    const avgQrate =
      qrateScores.length > 0
        ? Math.round((qrateScores.reduce((acc, s) => acc + s, 0) / qrateScores.length) * 100) / 100
        : null;

    // Deliberately omits private fields: email, role
    return {
      id: author.id,
      name: author.name,
      title: author.title,
      phdStream: author.phdStream,
      designation: author.designation,
      institution: author.institution,
      academicSummary: author.academicSummary,
      photoUrl: author.photoUrl,
      orcidId: author.orcidId,
      googleScholarId: author.googleScholarId,
      websiteUrl: author.websiteUrl,
      publishedWorksCount: publishedWorks.length,
      averageQrateScore: avgQrate,
      joinedAt: author.joinedAt
    };
  }

  private toPublicQrateCard(
    card: InternalQrateCardRecord,
    pub: InternalPublicationRecord
  ): PublicQrateCard {
    return {
      id: card.id,
      publicationId: pub.id,
      publicationTitle: pub.title,
      publicationSlug: pub.slug,
      overallGrade: card.overallGrade,
      overallScore: card.overallScore,
      dimensions: card.dimensions.map((d) => ({ ...d })),
      badgeUrl: card.badgeUrl,
      verificationUrl: card.verificationUrl,
      verifiedAt: card.confirmedAt ?? card.verifiedAt
    };
  }
}

/**
 * Default repository reads live published records from PostgreSQL when DATABASE_URL is configured
 * and starts completely empty (zero invented people/books/scores) until real published rows exist.
 */
export const defaultPublicCatalogRepository = new PublicCatalogRepository({
  useEnvDatabase: process.env.NODE_ENV !== 'test'
});
