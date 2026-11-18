import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildContextualHeader,
  chunkDocument,
  computeDenseEmbedding,
  computeSparseWeights,
  cosineSimilarity,
  RagIndexStore,
  RagHybridRetriever,
  seedEvaluationCorpus,
  runEvaluationBenchmark,
  EVAL_DATASET,
} from './index';
import type { RagChunk } from '@waims/types';

describe('P7-T01 RAG Index & Hybrid Vector Retrieval', () => {
  describe('Contextual Retrieval Chunker (P7-T01-S1)', () => {
    it('generates English contextual headers correctly', () => {
      const header = buildContextualHeader({
        bookTitle: 'Quantum Horizons',
        chapterNumber: 2,
        chapterTitle: 'Wave Functions',
        authorName: 'Dr. C. Raman',
        sectionTitle: 'Superposition',
        language: 'en',
      });

      expect(header).toContain('[Book: "Quantum Horizons"');
      expect(header).toContain('Chapter 2: Wave Functions');
      expect(header).toContain('Author: Dr. C. Raman');
      expect(header).toContain('Section: "Superposition"');
    });

    it('generates Hindi contextual headers in Devanagari', () => {
      const header = buildContextualHeader({
        bookTitle: 'वैदिक गणित के रहस्य',
        chapterNumber: 1,
        chapterTitle: 'निखिलं सूत्र',
        authorName: 'आचार्य शर्मा',
        sectionTitle: 'गुणा विधि',
        language: 'hi',
      });

      expect(header).toContain('[पुस्तक: "वैदिक गणित के रहस्य"');
      expect(header).toContain('अध्याय 1: निखिलं सूत्र');
      expect(header).toContain('लेखक: आचार्य शर्मा');
      expect(header).toContain('अनुभाग: "गुणा विधि"');
    });

    it('chunks text by paragraph boundaries and respects Devanagari dandas', () => {
      const sampleHindi = `
## प्रस्तावना
वैदिक खगोलशास्त्र भारतीय विज्ञान का अभिन्न अंग है। इसमें सूर्य और चंद्र ग्रहण की सटीक गणना की जाती है।
ग्रहों की कक्षाएं और उनके परिभ्रमण काल को गणितीय तालिकाओं में दर्ज किया गया है।

## मुख्य भाग
सूर्य सिद्धांत में ज्यामितीय त्रिकोणमिति के नियम दिए गए हैं। यह नियम आधुनिक खगोल विज्ञान से अद्भुत सामंजस्य रखते हैं।
      `.trim();

      const chunks = chunkDocument({
        entityId: '00000000-0000-0000-0000-000000000001',
        bookId: '00000000-0000-0000-0000-000000000002',
        bookTitle: 'वैदिक खगोलशास्त्र',
        chapterNumber: 1,
        chapterTitle: 'ग्रह गणना',
        authorId: '00000000-0000-0000-0000-000000000003',
        authorName: 'आचार्य शर्मा',
        language: 'hi',
        content: sampleHindi,
      });

      expect(chunks.length).toBeGreaterThan(0);
      expect(chunks[0].contextHeader).toContain('वैदिक खगोलशास्त्र');
      expect(chunks[0].fullText).toContain(chunks[0].contextHeader);
      expect(chunks[0].language).toBe('hi');
      expect(chunks[0].aiOptIn).toBe(true);
    });
  });

  describe('BGE-M3 Multilingual Embeddings (P7-T01-S1)', () => {
    it('computes unit-normalized dense embeddings', () => {
      const text = 'Precision drip irrigation conserves groundwater and increases crop yield.';
      const vec = computeDenseEmbedding(text, 1024);

      expect(vec.length).toBe(1024);
      let normSq = 0;
      for (const val of vec) normSq += val * val;
      expect(Math.abs(Math.sqrt(normSq) - 1.0)).toBeLessThan(1e-4);
    });

    it('exhibits high cosine similarity for semantically close phrases', () => {
      const text1 = 'Artificial intelligence models in natural language processing.';
      const text2 = 'Machine learning systems for natural language understanding.';
      const text3 = 'Traditional recipes for making Bengali sweets and desserts.';

      const v1 = computeDenseEmbedding(text1);
      const v2 = computeDenseEmbedding(text2);
      const v3 = computeDenseEmbedding(text3);

      const sim12 = cosineSimilarity(v1, v2);
      const sim13 = cosineSimilarity(v1, v3);

      expect(sim12).toBeGreaterThan(sim13);
    });

    it('computes sparse lexical weights for English and Hindi', () => {
      const weightsEn = computeSparseWeights('Artificial intelligence and neural network architecture');
      expect(weightsEn['intelligence']).toBeGreaterThan(0);
      expect(weightsEn['architecture']).toBeGreaterThan(0);

      const weightsHi = computeSparseWeights('वैदिक खगोलशास्त्र और सूर्य ग्रहण की गणना');
      expect(weightsHi['खगोलशास्त्र']).toBeGreaterThan(0);
      expect(weightsHi['ग्रहण']).toBeGreaterThan(0);
    });
  });

  describe('Hybrid Retrieval & RRF Fusion (P7-T01-S2)', () => {
    let retriever: RagHybridRetriever;

    beforeEach(() => {
      retriever = new RagHybridRetriever(new RagIndexStore());
    });

    it('retrieves relevant citations combining dense and sparse scores', () => {
      const chunks: RagChunk[] = [
        {
          id: '11111111-1111-1111-1111-111111111111',
          entityType: 'chapter',
          entityId: '22222222-2222-2222-2222-222222222222',
          bookId: '33333333-3333-3333-3333-333333333333',
          bookTitle: 'UPI Architecture & Scalability',
          chapterId: '44444444-4444-4444-4444-444444444444',
          chapterTitle: 'Cryptographic Security in UPI',
          authorId: '55555555-5555-5555-5555-555555555555',
          authorName: 'N. Murthy',
          language: 'en',
          chunkIndex: 0,
          pageNumber: 15,
          sectionTitle: 'Hardware Security Modules',
          content: 'The Unified Payments Interface UPI uses dual factor authentication with secure MPIN and device fingerprinting to prevent fraud in real time.',
          contextHeader: '[Book: "UPI Architecture" | Chapter: Cryptographic Security | Author: N. Murthy]',
          fullText: '[Book: "UPI Architecture" | Chapter: Cryptographic Security | Author: N. Murthy]\n\nThe Unified Payments Interface UPI uses dual factor authentication with secure MPIN and device fingerprinting to prevent fraud in real time.',
          accessLevel: 'free',
          aiOptIn: true,
        },
        {
          id: '66666666-6666-6666-6666-666666666666',
          entityType: 'chapter',
          entityId: '77777777-7777-7777-7777-777777777777',
          bookId: '88888888-8888-8888-8888-888888888888',
          bookTitle: 'Traditional Silk Weaving',
          chapterId: '99999999-9999-9999-9999-999999999999',
          chapterTitle: 'Varanasi Brocade',
          authorId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
          authorName: 'R. Kant',
          language: 'en',
          chunkIndex: 0,
          pageNumber: 42,
          sectionTitle: 'Zari Embroidery',
          content: 'Banarasi silk sarees are woven on pit looms using silver and gold zari threads in floral patterns.',
          contextHeader: '[Book: "Traditional Silk Weaving" | Author: R. Kant]',
          fullText: '[Book: "Traditional Silk Weaving" | Author: R. Kant]\n\nBanarasi silk sarees are woven on pit looms using silver and gold zari threads in floral patterns.',
          accessLevel: 'free',
          aiOptIn: true,
        },
      ];

      retriever.getStore().bulkIndexChunks(chunks);

      const res = retriever.retrieve({
        query: 'What cryptographic authentication does UPI payments use?',
        limit: 5,
      });

      expect(res.citations.length).toBeGreaterThan(0);
      expect(res.citations[0].bookTitle).toBe('UPI Architecture & Scalability');
      expect(res.citations[0].snippet).toContain('Unified Payments Interface UPI');
      expect(res.citations[0].score).toBeGreaterThan(0);
    });
  });

  describe('Author Opt-In Policy Filter (P7-T01-S3)', () => {
    it('strictly excludes opted-out works from being indexed or returned', () => {
      const store = new RagIndexStore();
      const retriever = new RagHybridRetriever(store);

      const optedOutChunk: RagChunk = {
        id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        entityType: 'chapter',
        entityId: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
        bookId: 'dddddddd-dddd-dddd-dddd-dddddddddddd',
        bookTitle: 'Proprietary Research (Opted Out)',
        chapterTitle: 'Confidential Methods',
        authorId: 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
        authorName: 'Private Researcher',
        language: 'en',
        chunkIndex: 0,
        content: 'Confidential experimental formula that the author chose to opt out from AI indexing.',
        contextHeader: '[Book: "Proprietary Research" | Author: Private Researcher]',
        fullText: '[Book: "Proprietary Research" | Author: Private Researcher]\n\nConfidential experimental formula that the author chose to opt out from AI indexing.',
        accessLevel: 'free',
        aiOptIn: false, // AUTHOR OPTED OUT
      };

      const indexed = store.indexChunk(optedOutChunk);
      expect(indexed).toBe(false);
      expect(store.count()).toBe(0);

      const res = retriever.retrieve({
        query: 'Confidential experimental formula',
      });
      expect(res.citations.length).toBe(0);
    });

    it('purges existing chunks if author revokes AI opt-in later', () => {
      const store = new RagIndexStore();
      const retriever = new RagHybridRetriever(store);
      const bookId = '12345678-1234-1234-1234-123456789abc';

      const chunk: RagChunk = {
        id: '23456789-2345-2345-2345-23456789abcd',
        entityType: 'chapter',
        entityId: '3456789a-3456-3456-3456-3456789abcde',
        bookId,
        bookTitle: 'Revocable Book',
        authorId: '456789ab-4567-4567-4567-456789abcdef',
        authorName: 'Author A',
        language: 'en',
        chunkIndex: 0,
        content: 'Published content indexed initially.',
        contextHeader: '[Book: "Revocable Book"]',
        fullText: '[Book: "Revocable Book"]\n\nPublished content indexed initially.',
        accessLevel: 'free',
        aiOptIn: true,
      };

      store.indexChunk(chunk);
      expect(store.count()).toBe(1);

      // Author revokes consent:
      const deleted = store.deleteByBookId(bookId);
      expect(deleted).toBe(1);
      expect(store.count()).toBe(0);

      const res = retriever.retrieve({ query: 'Published content' });
      expect(res.citations.length).toBe(0);
    });
  });

  describe('OWASP A01 Paywall & Access Control (P7-T01-S3)', () => {
    it('restricts paid content to verified members only', () => {
      const store = new RagIndexStore();
      const retriever = new RagHybridRetriever(store);

      const paidChunk: RagChunk = {
        id: 'paid-chunk-01-uuid-000000000001',
        entityType: 'chapter',
        entityId: 'paid-entity-01-uuid-000000000001',
        bookId: 'paid-book-01-uuid-000000000001',
        bookTitle: 'Premium Advanced Treatise',
        chapterTitle: 'Secret Chapter',
        authorId: 'paid-author-01-uuid-000000000001',
        authorName: 'Dr. Scholar',
        language: 'en',
        chunkIndex: 0,
        content: 'Exclusive proprietary academic synthesis available only to paying members.',
        contextHeader: '[Book: "Premium Advanced Treatise"]',
        fullText: '[Book: "Premium Advanced Treatise"]\n\nExclusive proprietary academic synthesis available only to paying members.',
        accessLevel: 'paid', // PAID CONTENT
        aiOptIn: true,
      };

      store.indexChunk(paidChunk);

      // 1. Non-member query (isMember: false) -> MUST BE EMPTY
      const nonMemberRes = retriever.retrieve({
        query: 'Exclusive proprietary academic synthesis',
        isMember: false,
      });
      expect(nonMemberRes.citations.length).toBe(0);

      // 2. Member query (isMember: true) -> ALLOWED
      const memberRes = retriever.retrieve({
        query: 'Exclusive proprietary academic synthesis',
        isMember: true,
      });
      expect(memberRes.citations.length).toBe(1);
      expect(memberRes.citations[0].bookTitle).toBe('Premium Advanced Treatise');
    });
  });

  describe('Evaluation Benchmark Suite (P7-T01-S4)', () => {
    it('seeds evaluation corpus and achieves recall@5 >= 0.8 on 50 bilingual Q&A pairs', () => {
      const retriever = new RagHybridRetriever();
      const chunksCount = seedEvaluationCorpus(retriever);

      expect(chunksCount).toBeGreaterThanOrEqual(25);
      expect(EVAL_DATASET.length).toBe(50);

      const report = runEvaluationBenchmark(retriever, EVAL_DATASET);

      console.log(`[RAG Eval Benchmark] Total Queries: ${report.totalQueries}`);
      console.log(`[RAG Eval Benchmark] Recall@1: ${(report.recallAt1 * 100).toFixed(1)}%`);
      console.log(`[RAG Eval Benchmark] Recall@3: ${(report.recallAt3 * 100).toFixed(1)}%`);
      console.log(`[RAG Eval Benchmark] Recall@5: ${(report.recallAt5 * 100).toFixed(1)}%`);
      console.log(`[RAG Eval Benchmark] MRR: ${report.mrr}`);

      // Acceptance criterion: recall@5 >= 0.8
      expect(report.recallAt5).toBeGreaterThanOrEqual(0.8);
      expect(report.passed).toBe(true);
    }, 30_000); // heavy benchmark: allow time when the full suite runs in parallel
  });
});

