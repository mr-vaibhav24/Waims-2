import { describe, it, expect, beforeEach } from 'vitest';
import {
  BroadcastRequestEngine,
  checkBroadcastEligibility,
  type BroadcastActor
} from './broadcast-engine';
import { InMemoryAuditStore } from '../audit';
import { EmailChannelAdapter } from '../notifications/email';
import { AppError } from '@waims/types';

const AUTHOR: BroadcastActor = { id: 'author-1', role: 'author', email: 'author@uni.edu', name: 'Dr. R. Bose' };
const OTHER_AUTHOR: BroadcastActor = { id: 'author-2', role: 'author', email: 'other@uni.edu', name: 'Other' };
const MEDIA_TEAM: BroadcastActor = { id: 'media-1', role: 'broadcast_media', email: 'media@waims.org', name: 'Media Producer' };

describe('P5-T02 Broadcast Requests, Qrate Gating & AI Question Generation', () => {
  let auditStore: InMemoryAuditStore;
  let engine: BroadcastRequestEngine;

  beforeEach(() => {
    auditStore = new InMemoryAuditStore();
    engine = new BroadcastRequestEngine(auditStore);
    EmailChannelAdapter.reset();
  });

  it('rejects ineligible authors (low Qrate or unconfirmed Qrate) with actionable guidance', async () => {
    const low = checkBroadcastEligibility({
      qrateBand: 'B+',
      qrateScore: 72,
      assessorConfirmed: true
    });
    expect(low.eligible).toBe(false);
    expect(low.improvementGuidance.length).toBeGreaterThanOrEqual(2);

    await expect(
      engine.createRequest(AUTHOR, {
        publicationId: 'pub-1',
        publicationTitle: 'Low Qrate Paper',
        publicationSummary: 'A summary longer than twenty characters for validation.',
        qrateBand: 'B+',
        qrateScore: 72,
        qrateAssessorConfirmed: true,
        topic: 'Robotics',
        preferredFormat: 'online',
        availabilityNotes: 'Weekdays after 4pm IST'
      })
    ).rejects.toThrow(/not eligible/i);

    await expect(
      engine.createRequest(AUTHOR, {
        publicationId: 'pub-2',
        publicationTitle: 'Unconfirmed High Paper',
        publicationSummary: 'A summary longer than twenty characters for validation.',
        qrateBand: 'A+',
        qrateScore: 91,
        qrateAssessorConfirmed: false,
        topic: 'Robotics',
        preferredFormat: 'online',
        availabilityNotes: 'Weekdays after 4pm IST'
      })
    ).rejects.toThrow(/assessor confirmation/i);
  });

  it('fails closed (503) when AI Gateway is unavailable and supports full versioned questions + media-only pipeline', async () => {
    const created = await engine.createRequest(AUTHOR, {
      publicationId: 'pub-10',
      publicationTitle: 'Coastal Flood Resilience Modeling',
      publicationSummary:
        'Hydrodynamic simulations and community early-warning protocols across eastern Indian river deltas.',
      qrateBand: 'A+',
      qrateScore: 90,
      qrateAssessorConfirmed: true,
      topic: 'Coastal Climate Adaptation',
      preferredFormat: 'studio',
      language: 'en',
      availabilityNotes: 'Tuesdays and Thursdays, 11am-3pm IST'
    });
    expect(created.stage).toBe('new');

    // Other author receives 404 for private request (A01 non-enumeration); author cannot advance media pipeline (A01)
    expect(() => engine.getRequest(OTHER_AUTHOR, created.id)).toThrow(/not found/i);
    await expect(
      engine.advanceStage(AUTHOR, created.id, { stage: 'prep_meeting' })
    ).rejects.toThrow(/media team/i);

    // Fail-closed AI gateway check (503)
    engine.setAiGatewayCaller(async () => {
      throw new AppError('AI Gateway unavailable', 503, 'AI_GATEWAY_UNAVAILABLE');
    });
    await expect(engine.generateQuestions(MEDIA_TEAM, created.id)).rejects.toThrow(/unavailable/i);

    // Working AI gateway returns 12 questions (XML data-framed prompt verified)
    let capturedUserData = '';
    engine.setAiGatewayCaller(async ({ userData }) => {
      capturedUserData = userData;
      return Array.from({ length: 12 }, (_, i) => `Interview question #${i + 1} on coastal resilience?`);
    });
    const gen = await engine.generateQuestions(MEDIA_TEAM, created.id);
    expect(capturedUserData).toContain('<publication_data>');
    expect(gen.version.version).toBe(1);
    expect(gen.version.questions).toHaveLength(12);

    // Media team edits questions -> creates v2 preserving v1 history
    const edited = engine.editQuestions(MEDIA_TEAM, created.id, {
      questions: Array.from({ length: 10 }, (_, i) => `Curated studio question #${i + 1}?`),
      notes: 'Tightened for 25-minute studio slot'
    });
    expect(edited.version.version).toBe(2);
    expect(edited.request.questionVersions).toHaveLength(2);

    // Pipeline progression notifies author at every state change
    await engine.advanceStage(MEDIA_TEAM, created.id, { stage: 'prep_meeting' });
    await engine.advanceStage(MEDIA_TEAM, created.id, {
      stage: 'scheduled',
      scheduledBookingId: 'bk-prep-1'
    });
    await engine.advanceStage(MEDIA_TEAM, created.id, { stage: 'recorded' });
    const published = await engine.advanceStage(MEDIA_TEAM, created.id, { stage: 'published' });

    expect(published.stage).toBe('published');
    expect(published.scheduledBookingId).toBe('bk-prep-1');
    expect(EmailChannelAdapter.getSentEmails()).toHaveLength(5);
    expect(auditStore.query({ action: 'broadcast_stage_changed' })).toHaveLength(4);
  });
});
