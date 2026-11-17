import { describe, it, expect } from 'vitest';
import {
  users,
  profiles,
  institutions,
  books,
  chapters,
  submissions,
  qrateAssessments,
  qrateScores,
  orders,
  invoices,
  auditLogs,
  documentEmbeddings
} from './schema/index';
import { SEED_DATA } from './seed';

describe('WAIMS 2.0 Relational Data Model (P1-T01)', () => {
  it('defines core user & institutional entities', () => {
    expect(users.id).toBeDefined();
    expect(users.email).toBeDefined();
    expect(profiles.phdStream).toBeDefined();
    expect(profiles.orcidId).toBeDefined();
    expect(institutions.slug).toBeDefined();
  });

  it('defines multi-format publishing entities', () => {
    expect(books.capacityPages).toBeDefined();
    expect(books.currentPages).toBeDefined();
    expect(books.isbn).toBeDefined();
    expect(chapters.wordCount).toBeDefined();
    expect(chapters.contentHtml).toBeDefined();
  });

  it('defines peer review and Qrate rubric scoring schema', () => {
    expect(submissions.status).toBeDefined();
    expect(qrateAssessments.overallScore).toBeDefined();
    expect(qrateAssessments.gradeBand).toBeDefined();
    expect(qrateScores.dimension).toBeDefined();
    expect(qrateScores.evidenceQuote).toBeDefined();
  });

  it('defines Indian GST commerce and invoice schema', () => {
    expect(orders.amountInr).toBeDefined();
    expect(invoices.customerGstin).toBeDefined();
    expect(invoices.sacCode).toBeDefined();
    expect(invoices.cgst).toBeDefined();
    expect(invoices.sgst).toBeDefined();
    expect(invoices.igst).toBeDefined();
  });

  it('defines tamper-proof audit log and vector embeddings', () => {
    expect(auditLogs.action).toBeDefined();
    expect(auditLogs.createdAt).toBeDefined();
    expect(documentEmbeddings.chunkIndex).toBeDefined();
    expect(documentEmbeddings.embeddingVector).toBeDefined();
  });

  it('validates mock seed data integrity', () => {
    expect(SEED_DATA.users.length).toBeGreaterThan(0);
    expect(SEED_DATA.books[0].capacityPages).toBe(250);
    expect(SEED_DATA.plans[0].priceInr).toBe(2999);
  });
});
