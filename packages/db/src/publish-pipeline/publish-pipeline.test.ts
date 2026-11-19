import { describe, it, expect, beforeEach } from 'vitest';
import { defaultEditorialDeskEngine } from '../editorial-desk/engine';
import { defaultDownloadsPrintStore } from '../downloads-print/engine';
import { defaultPageDataService } from '../page-data/page-data-service';
import { defaultPublishPipelineService } from './engine';

describe('PublishPipelineService (P2-T19)', () => {
  beforeEach(() => {
    defaultPageDataService.clearDynamicPublications();
  });

  it('rejects publishing when editorial ticket is not approved', async () => {
    await defaultEditorialDeskEngine.createTicket(
      {
        submissionId: 'sub-test-pending',
        publicationId: 'pub-test-pending',
        title: 'Pending Book Title',
        workType: 'book',
        language: 'en',
      },
      { id: 'author-101', name: 'Dr. Scholar' }
    );

    await expect(
      defaultPublishPipelineService.publishApprovedBook(
        {
          submissionId: 'sub-test-pending',
          publicationId: 'pub-test-pending',
          title: 'Pending Book Title',
          authorId: 'author-101',
          authorName: 'Dr. Scholar',
          allowDownload: true,
          chapters: [{ id: 'ch-1', title: 'Chapter 1' }],
        },
        { id: 'author-101', role: 'author' }
      )
    ).rejects.toThrowError();
  });

  it('successfully publishes an approved book, registers certificate, downloads, and catalog', async () => {
    // 1. Create and approve ticket in editorial desk
    const ticket = await defaultEditorialDeskEngine.createTicket(
      {
        submissionId: 'sub-test-approved',
        publicationId: 'pub-test-approved',
        title: 'Quantum Physics in Ancient India',
        workType: 'book',
        language: 'en',
      },
      { id: 'author-202', name: 'Prof. Aryan Sharma' }
    );

    // Advance stages to final approval using admin override
    const adminActor = { id: 'admin-qc', role: 'admin' };
    await defaultEditorialDeskEngine.recordDecision(
      ticket.id,
      { decision: 'approve', note: 'Junior review pass' },
      adminActor
    );

    const approvedTicket = await defaultEditorialDeskEngine.recordDecision(
      ticket.id,
      { decision: 'approve', note: 'Senior final acceptance' },
      adminActor
    );

    expect(approvedTicket.column).toBe('approved');

    // 2. Publish via PublishPipeline
    const result = await defaultPublishPipelineService.publishApprovedBook(
      {
        submissionId: 'sub-test-approved',
        title: 'Quantum Physics in Ancient India',
        slug: 'quantum-physics-ancient-india',
        authorId: 'author-202',
        authorName: 'Prof. Aryan Sharma',
        authorEmail: 'aryan@example.org',
        allowDownload: true,
        isPaid: false,
        chapters: [
          { id: 'ch-1', title: 'Introduction', pageCount: 15, html: '<p>Intro content</p>' },
          { id: 'ch-2', title: 'Vedic Atomism', pageCount: 25, html: '<p>Atomism content</p>' },
        ],
      },
      { id: 'author-202', role: 'author' }
    );

    expect(result.success).toBe(true);
    expect(result.status).toBe('published');
    expect(result.certificateRegNo).toMatch(/^WAIMS-\d{4}-BK-[A-Z0-9]+$/);
    expect(result.slug).toBe('quantum-physics-ancient-india');

    // 3. Verify public catalog includes published book
    const catalog = await defaultPageDataService.listCatalog({ limit: 50 });
    const catalogItem = catalog.items.find((p) => p.slug === 'quantum-physics-ancient-india');
    expect(catalogItem).toBeDefined();
    expect(catalogItem?.title).toBe('Quantum Physics in Ancient India');

    const detail = await defaultPageDataService.getCatalogBySlug('quantum-physics-ancient-india');
    expect(detail).toBeDefined();
    expect(detail.item.title).toBe('Quantum Physics in Ancient India');
    expect(detail.chapters.length).toBe(2);

    // 4. Verify Downloads & Print store registration (F7 / R1)
    const bookEntry = defaultDownloadsPrintStore.getBook(result.publicationId);
    expect(bookEntry).toBeDefined();
    expect(bookEntry?.title).toBe('Quantum Physics in Ancient India');
    expect(bookEntry?.allowDownload).toBe(true);

    const options = defaultDownloadsPrintStore.listReaderDownloadOptions(
      result.publicationId,
      { id: 'author-202', name: 'Prof. Aryan Sharma', email: 'aryan@example.org', role: 'author' }
    );
    expect(options.length).toBe(3);
    expect(options.map((o) => o.format)).toEqual(['pdf_single', 'pdf_spread', 'epub']);
  });
});
