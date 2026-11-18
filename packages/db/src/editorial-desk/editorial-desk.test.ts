import { describe, it, expect, beforeEach } from 'vitest';
import { defaultEditorProfileStore } from '../editor-profiles/store';
import { EditorialDeskError, defaultEditorialDeskEngine } from './engine';

describe('P2-T21 Editorial Desk Engine (Routing, COI, Dedicated POC, Load/Ties, SLA Auto-Move)', () => {
  beforeEach(() => {
    defaultEditorialDeskEngine.clear();
    defaultEditorProfileStore.clear();
  });

  it('auto-assigns respecting COI, leave, least weighted load, round-robin ties, and advances books junior -> senior', async () => {
    // Seed 3 junior editors + 1 senior editor
    await defaultEditorProfileStore.upsertProfile(
      {
        userId: 'jr-coi',
        displayName: 'Same Institution Junior',
        email: 'jrcoi@waims.org',
        tier: 'junior',
        languages: ['en'],
        weeklyCapacityPoints: 20,
        institutionId: 'inst-author-univ',
      },
      'super-1'
    );
    await defaultEditorProfileStore.upsertProfile(
      {
        userId: 'jr-1',
        displayName: 'Ram Junior',
        email: 'ram@waims.org',
        tier: 'junior',
        languages: ['en', 'hi'],
        weeklyCapacityPoints: 20,
      },
      'super-1'
    );
    await defaultEditorProfileStore.upsertProfile(
      {
        userId: 'jr-2',
        displayName: 'Shyam Junior',
        email: 'shyam@waims.org',
        tier: 'junior',
        languages: ['en', 'hi'],
        weeklyCapacityPoints: 20,
      },
      'super-1'
    );
    await defaultEditorProfileStore.upsertProfile(
      {
        userId: 'sr-1',
        displayName: 'Priya Senior',
        email: 'priya@waims.org',
        tier: 'senior',
        languages: ['en', 'hi'],
        weeklyCapacityPoints: 30,
      },
      'super-1'
    );

    const t0 = new Date('2026-12-07T09:00:00Z'); // Monday
    // Book from inst-author-univ -> must skip jr-coi (COI!), assign jr-1 (tie-breaker alpha)
    const bookTicket = await defaultEditorialDeskEngine.createTicket(
      {
        submissionId: 'sub-book-1',
        publicationId: 'pub-book-1',
        title: 'Foundations of Quantum Thermodynamics',
        workType: 'book',
        language: 'en',
        authorInstitutionId: 'inst-author-univ',
      },
      { id: 'author-1', name: 'Dr Author' },
      t0
    );

    expect(bookTicket.ticketNumber).toBe('ED-2026-000001');
    expect(bookTicket.column).toBe('junior_review');
    expect(bookTicket.assignedEditorId).toBe('jr-1');
    expect(defaultEditorProfileStore.getEditor('jr-1')?.currentLoadPoints).toBe(6);

    // Second submission goes to jr-2 (least weighted load: 0 vs 6)
    const artTicket = await defaultEditorialDeskEngine.createTicket(
      {
        submissionId: 'sub-art-1',
        publicationId: 'pub-art-1',
        title: 'Short Research Note',
        workType: 'article',
        language: 'en',
      },
      { id: 'author-2', name: 'Author Two' },
      new Date('2026-12-07T10:00:00Z')
    );
    expect(artTicket.assignedEditorId).toBe('jr-2');

    // Junior approves book -> automatically advances to senior_review & assigns sr-1!
    const afterJunior = await defaultEditorialDeskEngine.recordDecision(
      bookTicket.id,
      { decision: 'approve', note: 'Junior copy-edit complete' },
      { id: 'jr-1', role: 'junior_editor' },
      new Date('2026-12-08T10:00:00Z')
    );
    expect(afterJunior.column).toBe('senior_review');
    expect(afterJunior.assignedEditorId).toBe('sr-1');
    expect(defaultEditorProfileStore.getEditor('jr-1')?.currentLoadPoints).toBe(0);
    expect(defaultEditorProfileStore.getEditor('sr-1')?.currentLoadPoints).toBe(6);

    // Junior editor cannot approve a senior_review ticket -> 403/404
    await expect(
      defaultEditorialDeskEngine.recordDecision(
        bookTicket.id,
        { decision: 'approve' },
        { id: 'jr-1', role: 'junior_editor' }
      )
    ).rejects.toThrow(EditorialDeskError);

    // Senior approves -> final approved
    const approved = await defaultEditorialDeskEngine.recordDecision(
      bookTicket.id,
      { decision: 'approve', note: 'Final acceptance granted' },
      { id: 'sr-1', role: 'senior_editor' },
      new Date('2026-12-09T10:00:00Z')
    );
    expect(approved.column).toBe('approved');
    expect(defaultEditorProfileStore.getEditor('sr-1')?.currentLoadPoints).toBe(0);
  });

  it('honors enterprise dedicated POC editor first and auto-moves overdue tickets after 1 working day unless admin overrides', async () => {
    await defaultEditorProfileStore.upsertProfile(
      {
        userId: 'ed-dedicated',
        displayName: 'Dedicated POC',
        email: 'poc@waims.org',
        tier: 'junior',
        languages: ['en'],
        weeklyCapacityPoints: 20,
      },
      'super-1'
    );
    await defaultEditorProfileStore.upsertProfile(
      {
        userId: 'ed-backup',
        displayName: 'Backup Editor',
        email: 'backup@waims.org',
        tier: 'junior',
        languages: ['en'],
        weeklyCapacityPoints: 20,
      },
      'super-1'
    );
    await defaultEditorProfileStore.setDedicatedClient(
      'ent-acme',
      {
        clientName: 'Acme Research Press',
        clientType: 'enterprise',
        primaryEditorId: 'ed-dedicated',
        backupEditorId: 'ed-backup',
      },
      'super-1'
    );

    const start = new Date('2026-12-07T09:00:00Z'); // Monday; article SLA = 5 working days -> due Mon Dec 14 09:00Z
    const ticket = await defaultEditorialDeskEngine.createTicket(
      {
        submissionId: 'sub-ent-1',
        publicationId: 'pub-ent-1',
        title: 'Enterprise White Paper',
        workType: 'white_paper',
        language: 'en',
        clientId: 'ent-acme',
      },
      { id: 'ent-author', name: 'Enterprise Author' },
      start
    );
    expect(ticket.assignedEditorId).toBe('ed-dedicated');

    // Sweep at 85% of SLA (Fri Dec 11 12:00Z) -> warning sent
    const warnSweep = await defaultEditorialDeskEngine.runSlaSweep(new Date('2026-12-11T12:00:00Z'));
    expect(warnSweep.warningsSent).toContain(ticket.id);

    // Sweep 2 hours past due (Mon Dec 14 11:00Z) -> overdue alert, NOT moved yet (< 1 working day)
    const overdueSweep = await defaultEditorialDeskEngine.runSlaSweep(new Date('2026-12-14T11:00:00Z'));
    expect(overdueSweep.overdueAlerted).toContain(ticket.id);
    expect(overdueSweep.autoMoved).toHaveLength(0);

    // Sweep > 1 working day past due (Tue Dec 15 11:00Z) -> auto-moved to ed-backup!
    const moveSweep = await defaultEditorialDeskEngine.runSlaSweep(new Date('2026-12-15T11:00:00Z'));
    expect(moveSweep.autoMoved).toHaveLength(1);
    expect(moveSweep.autoMoved[0].fromEditorId).toBe('ed-dedicated');
    expect(moveSweep.autoMoved[0].toEditorId).toBe('ed-backup');

    // Admin reassigns with blockAutoMove=true override -> audit + reason recorded
    const reassigned = await defaultEditorialDeskEngine.reassignTicket(
      ticket.id,
      { toEditorId: 'ed-dedicated', reason: 'Client requested original POC return', blockAutoMove: true },
      { id: 'admin-1', role: 'admin' },
      new Date('2026-12-15T12:00:00Z')
    );
    expect(reassigned.assignedEditorId).toBe('ed-dedicated');
    expect(reassigned.slaAutoMoveBlockedByAdmin).toBe(true);
    expect(reassigned.history.some((h) => h.action === 'admin_override')).toBe(true);
  });
});
