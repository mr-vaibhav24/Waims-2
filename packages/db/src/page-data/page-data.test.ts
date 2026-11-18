import { describe, it, expect, beforeEach } from 'vitest';
import { PageDataService, type PageDataDataset } from './page-data-service';

const TEST_FIXTURE: PageDataDataset = {
  authors: [
    {
      id: 'auth-1',
      name: 'Prof. A. Sen',
      email: 'private-secret@uni.edu',
      role: 'author',
      title: 'Professor',
      phdStream: 'Computer Science',
      designation: 'Head of AI Lab',
      institution: 'National Tech Institute',
      academicSummary: 'Researcher in multilingual NLP.',
      photoUrl: null,
      orcidId: '0000-0002-1825-0097',
      googleScholarId: null,
      websiteUrl: null,
      joinedAt: '2026-01-10T00:00:00Z'
    }
  ],
  publications: [
    {
      id: 'pub-1',
      type: 'book',
      title: 'Multilingual AI Systems',
      subtitle: 'Hindi & English Architectures',
      hindiTitle: 'बहुभाषी एआई प्रणाली',
      description: 'Comprehensive study of bilingual models.',
      hindiDescription: null,
      slug: 'multilingual-ai-systems',
      bookType: 'common',
      theme: 'Computer Science',
      keywords: ['AI', 'NLP', 'Hindi'],
      language: 'bilingual',
      isbn: '978-93-00000-01-1',
      doi: '10.60142/waims.2026.001',
      pageCount: 220,
      capacityPages: 240,
      currentPages: 220,
      coverUrl: null,
      status: 'published',
      authorId: 'auth-1',
      publishedAt: '2026-09-01T00:00:00Z'
    },
    {
      id: 'pub-2',
      type: 'book',
      title: 'Sustainable Water Grids',
      subtitle: null,
      hindiTitle: null,
      description: 'Open anthology accepting chapters.',
      hindiDescription: null,
      slug: 'sustainable-water-grids',
      bookType: 'common',
      theme: 'Environmental Engineering',
      keywords: ['Water', 'Sustainability'],
      language: 'en',
      isbn: null,
      doi: null,
      pageCount: 80,
      capacityPages: 200,
      currentPages: 80,
      coverUrl: null,
      status: 'accepting_chapters',
      authorId: 'auth-1',
      publishedAt: '2026-10-15T00:00:00Z'
    },
    {
      id: 'pub-draft',
      type: 'book',
      title: 'Confidential Unpublished Draft',
      subtitle: null,
      hindiTitle: null,
      description: 'Should never be exposed publicly.',
      hindiDescription: null,
      slug: 'confidential-draft',
      bookType: 'individual',
      theme: 'Computer Science',
      keywords: ['Draft'],
      language: 'en',
      isbn: null,
      doi: null,
      pageCount: 40,
      capacityPages: 100,
      currentPages: 40,
      coverUrl: null,
      status: 'draft',
      authorId: 'auth-1',
      publishedAt: '2026-11-01T00:00:00Z'
    }
  ],
  chapters: [
    {
      id: 'ch-1',
      bookId: 'pub-1',
      authorId: 'auth-1',
      chapterNumber: 1,
      title: 'Tokenization for Devanagari',
      abstract: 'Overview of subword tokenizers.',
      pageCount: 28,
      wordCount: 6400,
      status: 'published'
    },
    {
      id: 'ch-draft',
      bookId: 'pub-1',
      authorId: 'auth-1',
      chapterNumber: 2,
      title: 'Hidden Draft Chapter',
      abstract: null,
      pageCount: 10,
      wordCount: 1000,
      status: 'draft'
    }
  ],
  qrateCards: [
    {
      id: 'qc-confirmed',
      publicationId: 'pub-1',
      status: 'confirmed',
      assessorId: 'assessor-1',
      confirmedAt: '2026-09-02T00:00:00Z',
      overallGrade: 'A+',
      overallScore: 91,
      dimensions: [{ dimension: 'research_depth', label: 'Research Depth', score: 92, weight: 0.2 }],
      badgeUrl: '/badges/pub-1.svg',
      verificationUrl: '/verify/qc-confirmed',
      verifiedAt: '2026-09-02T00:00:00Z'
    },
    {
      id: 'qc-unconfirmed',
      publicationId: 'pub-2',
      status: 'draft',
      assessorId: null,
      confirmedAt: null,
      overallGrade: 'A',
      overallScore: 84,
      dimensions: [],
      badgeUrl: '',
      verificationUrl: '',
      verifiedAt: ''
    }
  ],
  institutions: [
    {
      id: 'inst-1',
      name: 'National Tech Institute',
      slug: 'nti',
      city: 'Delhi',
      state: 'Delhi',
      country: 'IN',
      websiteUrl: 'https://nti.edu',
      verified: true,
      joinedAt: '2026-01-01T00:00:00Z'
    }
  ],
  submissions: [
    { id: 's1', status: 'submitted' },
    { id: 's2', status: 'accepted' }
  ]
};

describe('PageDataService (Catalog, Book Detail, Author Profile, Admin Stats)', () => {
  let service: PageDataService;

  beforeEach(() => {
    service = new PageDataService();
  });

  it('returns honest empty lists and zero stats when no database or seed is active', async () => {
    const list = await service.listCatalog({});
    expect(list.items).toEqual([]);
    expect(list.pagination.total).toBe(0);
    expect(list.sampleDataActive).toBe(false);

    const stats = await service.getAdminDashboardStats({ id: 'adm-1', role: 'admin' });
    expect(stats.publications.total).toBe(0);
    expect(stats.authors.total).toBe(0);
  });

  it('filters/sorts catalog strictly over public items, hides drafts & unconfirmed Qrate, and never exposes private author fields', async () => {
    service.setTestDataset(TEST_FIXTURE);

    // Draft excluded from catalog
    const all = await service.listCatalog({});
    expect(all.items).toHaveLength(2);
    expect(all.items.some((i) => i.slug === 'confidential-draft')).toBe(false);

    // Search + stream + language filters
    const filtered = await service.listCatalog({
      stream: 'Computer',
      language: 'bilingual',
      q: 'Devanagari'
    });
    expect(filtered.items).toHaveLength(0);

    const byHindi = await service.listCatalog({ q: 'बहुभाषी', sort: 'qrate_desc' });
    expect(byHindi.items).toHaveLength(1);
    expect(byHindi.items[0].qrate?.overallScore).toBe(91);

    // Book detail returns published chapters only & confirmed Qrate only
    const detail = await service.getCatalogBySlug('multilingual-ai-systems');
    expect(detail.chapters).toHaveLength(1);
    expect(detail.chapters[0].isPreviewFree).toBe(true);
    expect(detail.qrate?.overallGrade).toBe('A+');

    // Unconfirmed Qrate is null
    const detail2 = await service.getCatalogBySlug('sustainable-water-grids');
    expect(detail2.qrate).toBeNull();

    // Draft slug returns 404
    await expect(service.getCatalogBySlug('confidential-draft')).rejects.toThrow(/not found/i);

    // Author profile strips private email & role
    const author = await service.getPublicAuthorProfile('auth-1');
    expect(author.works).toHaveLength(2);
    expect(author.stats.confirmedQrateCount).toBe(1);
    expect(author.stats.averageQrateScore).toBe(91);
    expect(JSON.stringify(author)).not.toContain('private-secret@uni.edu');

    // Admin stats requires admin/super_admin role (A01)
    await expect(
      service.getAdminDashboardStats({ id: 'auth-1', role: 'author' })
    ).rejects.toThrow(/Only administrators/i);

    const stats = await service.getAdminDashboardStats({ id: 'sa-1', role: 'super_admin' });
    expect(stats.publications.total).toBe(3);
    expect(stats.publications.published).toBe(1);
    expect(stats.publications.acceptingChapters).toBe(1);
    expect(stats.publications.draft).toBe(1);
    expect(stats.qrate.confirmedCards).toBe(1);
    expect(stats.submissions.pending).toBe(1);
  });
});
