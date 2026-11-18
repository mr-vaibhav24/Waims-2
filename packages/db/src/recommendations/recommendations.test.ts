import { describe, it, expect, beforeEach } from 'vitest';
import {
  RecommendationsEngine,
  computeMoreLikeThis,
  computeCoAuthorRecommendations,
  computeForYouFeed,
  assignVariant,
  ABTestingFramework,
  type CatalogBook,
} from './index';
function computeDenseEmbedding(text: string, dim = 64): number[] {
  const vec = new Array<number>(dim).fill(0);
  const tokens = text.toLowerCase().split(/\W+/).filter(Boolean);
  for (const tok of tokens) {
    let h = 2166136261;
    for (let i = 0; i < tok.length; i++) {
      h ^= tok.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    vec[Math.abs(h) % dim] += 1;
  }
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

describe('P7-T03 Recommendations Engine ("More Like This", Co-Author, "For You")', () => {
  // Test Catalog Fixtures
  const solarBook: CatalogBook = {
    bookId: 'book-solar',
    title: 'Renewable Solar Energy Systems',
    subtitle: 'Photovoltaic Design & Grid Integration',
    authorId: 'auth-01',
    authorName: 'Dr. Ramesh Sharma',
    coAuthorIds: ['auth-co-01'],
    coAuthorNames: ['Dr. Ananya Roy'],
    theme: 'Energy Engineering',
    embedding: computeDenseEmbedding('solar photovoltaic energy grid integration clean power renewable'),
    status: 'published',
    aiOptIn: true,
  };

  const windBook: CatalogBook = {
    bookId: 'book-wind',
    title: 'Wind Turbines & Microgrids',
    subtitle: 'Aerodynamics and Power Generation',
    authorId: 'auth-co-01', // Co-author of Dr. Sharma!
    authorName: 'Dr. Ananya Roy',
    theme: 'Energy Engineering',
    embedding: computeDenseEmbedding('wind turbine aerodynamic energy microgrid renewable power generator'),
    status: 'published',
    aiOptIn: true,
  };

  const astronomyBook: CatalogBook = {
    bookId: 'book-astronomy',
    title: 'Vedic Astronomy and Ephemerides',
    authorId: 'auth-02',
    authorName: 'Prof. K. S. Somayaji',
    theme: 'Ancient Sciences',
    embedding: computeDenseEmbedding('vedic astronomy planetary orbits celestial mathematics eclipse'),
    status: 'published',
    aiOptIn: true,
    editorialSpotlight: true,
  };

  const ayurvedaBook: CatalogBook = {
    bookId: 'book-ayurveda',
    title: 'Principles of Charaka Samhita',
    authorId: 'auth-03',
    authorName: 'Dr. Priya Namboodiri',
    theme: 'Ancient Sciences',
    embedding: computeDenseEmbedding('charaka samhita ayurveda tridosha vata pitta kapha herbal medicine'),
    status: 'published',
    aiOptIn: true,
    editorialSpotlight: true,
  };

  const draftBook: CatalogBook = {
    bookId: 'book-draft',
    title: 'Unpublished Quantum Computing Manuscript',
    authorId: 'auth-04',
    authorName: 'Secret Author',
    theme: 'Computer Science',
    embedding: computeDenseEmbedding('quantum computing qubits entanglement algorithms'),
    status: 'draft', // Draft!
    aiOptIn: true,
  };

  const optedOutBook: CatalogBook = {
    bookId: 'book-opted-out',
    title: 'Proprietary Solar Battery Patents',
    authorId: 'auth-01',
    authorName: 'Dr. Ramesh Sharma',
    theme: 'Energy Engineering',
    embedding: computeDenseEmbedding('solar battery lithium storage proprietary patent'),
    status: 'published',
    aiOptIn: false, // Opted out of AI & recs!
  };

  const testCatalog: CatalogBook[] = [
    solarBook,
    windBook,
    astronomyBook,
    ayurvedaBook,
    draftBook,
    optedOutBook,
  ];

  let engine: RecommendationsEngine;

  beforeEach(() => {
    engine = new RecommendationsEngine(testCatalog);
  });

  describe('Content-Based Recommendations (P7-T03-S1)', () => {
    it('computes "more like this" vector similarity recommendations', () => {
      const recs = computeMoreLikeThis(solarBook, testCatalog, 5);

      expect(recs.length).toBeGreaterThan(0);
      // Wind turbine book in Energy Engineering should have highest semantic similarity
      expect(recs[0].bookId).toBe('book-wind');
      expect(recs[0].recType).toBe('more_like_this');
      expect(recs[0].score).toBeGreaterThan(0.3);
    });

    it('strictly excludes unpublished and opted-out titles', () => {
      const recs = computeMoreLikeThis(solarBook, testCatalog, 10);

      const returnedIds = recs.map((r) => r.bookId);
      expect(returnedIds).not.toContain('book-draft');
      expect(returnedIds).not.toContain('book-opted-out');
    });

    it('finds co-author recommendations', () => {
      const recs = computeCoAuthorRecommendations(solarBook, testCatalog, 5);

      expect(recs.length).toBeGreaterThan(0);
      expect(recs[0].bookId).toBe('book-wind');
      expect(recs[0].authorName).toBe('Dr. Ananya Roy');
      expect(recs[0].recType).toBe('co_author');
    });

    it('returns empty list if target book is unpublished or opted out', () => {
      expect(computeMoreLikeThis(draftBook, testCatalog, 5)).toEqual([]);
      expect(computeMoreLikeThis(optedOutBook, testCatalog, 5)).toEqual([]);
    });
  });

  describe('Signals Pipeline & "For You" Feed (P7-T03-S2)', () => {
    it('provides cold-start safe recommendations with editorial spotlight titles', () => {
      const feed = computeForYouFeed({
        catalog: testCatalog,
        userSignals: [], // No history!
        limit: 4,
      });

      expect(feed.isColdStart).toBe(true);
      expect(feed.items.length).toBeGreaterThan(0);

      // Must include editorial spotlight books
      const hasEditorial = feed.items.some((item) => item.isEditorial === true);
      expect(hasEditorial).toBe(true);

      // Must not include draft or opted-out books
      const returnedIds = feed.items.map((i) => i.bookId);
      expect(returnedIds).not.toContain('book-draft');
      expect(returnedIds).not.toContain('book-opted-out');
    });

    it('personalizes recommendations based on user engagement signals', () => {
      const feed = computeForYouFeed({
        userId: 'user-ancient-reader',
        catalog: testCatalog,
        userSignals: [
          {
            bookId: 'book-astronomy',
            readingMinutes: 45,
            chaptersCompleted: 3,
            liked: true,
            lastInteractedAt: new Date(),
          },
          {
            bookId: 'book-astronomy',
            readingMinutes: 30,
            chaptersCompleted: 2,
            liked: false,
            lastInteractedAt: new Date(),
          },
        ],
        limit: 4,
      });

      expect(feed.isColdStart).toBe(false);
      // Ayurveda book shares the "Ancient Sciences" theme and should be prioritized
      const ayurvedaItem = feed.items.find((i) => i.bookId === 'book-ayurveda');
      expect(ayurvedaItem).toBeDefined();
      expect(ayurvedaItem?.reason).toContain('Ancient Sciences');
    });

    it('enforces DPDP privacy consent: falls back to cold-start when consent is false', () => {
      const feed = computeForYouFeed({
        userId: 'user-private',
        catalog: testCatalog,
        dpdpConsent: false, // User opted out of behavioral tracking!
        userSignals: [
          {
            bookId: 'book-solar',
            readingMinutes: 120,
            chaptersCompleted: 8,
            liked: true,
            lastInteractedAt: new Date(),
          },
          {
            bookId: 'book-wind',
            readingMinutes: 60,
            chaptersCompleted: 4,
            liked: true,
            lastInteractedAt: new Date(),
          },
        ],
        limit: 4,
      });

      // Signals must be ignored, falling back to cold-start editorial feed
      expect(feed.isColdStart).toBe(true);
      expect(feed.items.some((i) => i.recType === 'editorial')).toBe(true);
    });

    it('guarantees at least one editorial spotlight pick is mixed in', () => {
      const feed = computeForYouFeed({
        userId: 'user-solar',
        catalog: testCatalog,
        userSignals: [
          { bookId: 'book-solar', readingMinutes: 30, chaptersCompleted: 2, lastInteractedAt: new Date() },
          { bookId: 'book-wind', readingMinutes: 30, chaptersCompleted: 2, lastInteractedAt: new Date() },
        ],
        includeEditorial: true,
        limit: 4,
      });

      const editorialItems = feed.items.filter((i) => i.isEditorial);
      expect(editorialItems.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('A/B Testing Framework & Metrics (P7-T03-S3)', () => {
    it('deterministically hashes users into variants', () => {
      const v1 = assignVariant('user-alpha-123');
      const v2 = assignVariant('user-alpha-123');
      expect(v1).toBe(v2);

      const variants = new Set(['user-1', 'user-2', 'user-3', 'user-4', 'user-5', 'user-6'].map(assignVariant));
      expect(variants.size).toBe(2); // Should cover both variant_A and variant_B
    });

    it('logs impressions, clicks and computes CTR metrics', () => {
      const framework = new ABTestingFramework();

      // Log 100 impressions and 15 clicks for Variant A
      for (let i = 0; i < 100; i++) {
        framework.logEvent({
          eventType: 'impression',
          bookId: 'book-solar',
          variant: 'variant_A',
          position: 0,
        });
      }
      for (let i = 0; i < 15; i++) {
        framework.logEvent({
          eventType: 'click',
          bookId: 'book-solar',
          variant: 'variant_A',
          position: 0,
        });
      }

      // Log 100 impressions and 25 clicks for Variant B
      for (let i = 0; i < 100; i++) {
        framework.logEvent({
          eventType: 'impression',
          bookId: 'book-wind',
          variant: 'variant_B',
          position: 0,
        });
      }
      for (let i = 0; i < 25; i++) {
        framework.logEvent({
          eventType: 'click',
          bookId: 'book-wind',
          variant: 'variant_B',
          position: 0,
        });
      }

      const stats = framework.getStats();

      expect(stats.variantA.impressions).toBe(100);
      expect(stats.variantA.clicks).toBe(15);
      expect(stats.variantA.ctr).toBe(0.15);

      expect(stats.variantB.impressions).toBe(100);
      expect(stats.variantB.clicks).toBe(25);
      expect(stats.variantB.ctr).toBe(0.25);

      expect(stats.totalEvents).toBe(240);
      expect(stats.topRecommendedBooks.length).toBe(2);
      expect(stats.topRecommendedBooks[0].count).toBe(25);
    });

    it('end-to-end engine serves feeds and aggregates admin stats', () => {
      // Seed user reading signal
      engine.registerUserSignal('user-reader-42', {
        bookId: 'book-solar',
        readingMinutes: 50,
        chaptersCompleted: 3,
        liked: true,
        lastInteractedAt: new Date(),
      });
      engine.registerUserSignal('user-reader-42', {
        bookId: 'book-wind',
        readingMinutes: 30,
        chaptersCompleted: 2,
        liked: true,
        lastInteractedAt: new Date(),
      });

      // Request feed with variant_A
      const feedA = engine.getFeed({
        userId: 'user-reader-42',
        bookId: 'book-solar',
        variant: 'variant_A',
      });
      expect(feedA.variant).toBe('variant_A');
      expect(feedA.items.length).toBeGreaterThan(0);

      // Request feed with variant_B
      const feedB = engine.getFeed({
        userId: 'user-reader-42',
        variant: 'variant_B',
      });
      expect(feedB.variant).toBe('variant_B');
      expect(feedB.items.length).toBeGreaterThan(0);

      // Track impressions and clicks
      engine.trackEvent({
        eventType: 'impression',
        bookId: 'book-wind',
        variant: 'variant_A',
        position: 0,
      });
      engine.trackEvent({
        eventType: 'click',
        bookId: 'book-wind',
        variant: 'variant_A',
        position: 0,
      });

      const adminStats = engine.getAdminStats();
      expect(adminStats.totalEvents).toBe(2);
      expect(adminStats.topRecommendedBooks[0].title).toBe('Wind Turbines & Microgrids');
    });
  });
});
