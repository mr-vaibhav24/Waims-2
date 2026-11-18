import { describe, it, expect, beforeEach } from 'vitest';
import { AudioStore } from './store';
import { defaultAuditStore } from '../audit';
import type { UserContext } from '@waims/types';

describe('P3-T02 · Audio Generation Pipeline Store & Security', () => {
  let store: AudioStore;

  const authorActor: UserContext = {
    id: 'user-author-456',
    role: 'author',
  };

  const maliciousActor: UserContext = {
    id: 'user-intruder-999',
    role: 'author',
  };

  beforeEach(() => {
    store = new AudioStore();
  });

  describe('Daily Rate Limiting (Cap of 2 Full Generations / Day)', () => {
    it('permits 2 full generations per book per day and rejects the 3rd (OWASP A06)', async () => {
      const bookId = 'book-rate-test-101';

      // First generation
      const job1 = await store.createJob(
        {
          bookId,
          title: 'Quantum Physics Vol 1',
          chapters: [{ id: 'ch1', title: 'Intro', paragraphs: ['Paragraph 1'] }],
          language: 'en',
          voiceGender: 'female',
          speakingRate: 1.0,
          summaryMode: false,
          preferredEngine: 'indic_parler',
          fallbackEngine: 'sarvam_bulbul',
        },
        authorActor
      );
      expect(job1.status).toBe('queued');

      // Complete job 1
      await store.updateJobProgress(job1.jobId, {
        status: 'completed',
        manifest: {
          bookId,
          title: 'Quantum Physics Vol 1',
          language: 'en',
          voiceGender: 'female',
          summaryMode: false,
          totalDurationSeconds: 120,
          totalChapters: 1,
          disclosureIncluded: true,
          chapters: [
            {
              chapterId: 'ch1',
              title: 'Intro',
              durationSeconds: 120,
              fileFormat: 'wav',
              sampleRate: 24000,
              totalChunks: 1,
              waveform: [0.1, 0.5, 0.2],
              hasDisclosureClip: true,
            },
          ],
          generatedAt: new Date().toISOString(),
          totalCostUsd: 0.02,
        },
      });

      // Second generation
      const job2 = await store.createJob(
        {
          bookId,
          title: 'Quantum Physics Vol 1 (Second Run)',
          chapters: [{ id: 'ch1', title: 'Intro', paragraphs: ['Paragraph 1'] }],
          language: 'en',
          voiceGender: 'female',
          speakingRate: 1.0,
          summaryMode: false,
          preferredEngine: 'indic_parler',
          fallbackEngine: 'sarvam_bulbul',
        },
        authorActor
      );
      expect(job2.status).toBe('queued');

      // Complete job 2
      await store.updateJobProgress(job2.jobId, {
        status: 'completed',
        manifest: {
          bookId,
          title: 'Quantum Physics Vol 1',
          language: 'en',
          voiceGender: 'female',
          summaryMode: false,
          totalDurationSeconds: 120,
          totalChapters: 1,
          disclosureIncluded: true,
          chapters: [],
          generatedAt: new Date().toISOString(),
          totalCostUsd: 0.02,
        },
      });

      // Third generation MUST BE REFUSED
      await expect(
        store.createJob(
          {
            bookId,
            title: 'Quantum Physics Vol 1 (Third Run)',
            chapters: [{ id: 'ch1', title: 'Intro', paragraphs: ['Paragraph 1'] }],
            language: 'en',
            voiceGender: 'female',
            speakingRate: 1.0,
            summaryMode: false,
            preferredEngine: 'indic_parler',
            fallbackEngine: 'sarvam_bulbul',
          },
          authorActor
        )
      ).rejects.toThrow(/Daily rate cap exceeded/);

      // Summary mode generation is still allowed
      const summaryJob = await store.createJob(
        {
          bookId,
          title: 'Quantum Physics Summary',
          chapters: [{ id: 'ch1', title: 'Summary', paragraphs: ['Key highlights'] }],
          language: 'en',
          voiceGender: 'female',
          speakingRate: 1.0,
          summaryMode: true,
          preferredEngine: 'indic_parler',
          fallbackEngine: 'sarvam_bulbul',
        },
        authorActor
      );
      expect(summaryJob.summaryMode).toBe(true);
      expect(summaryJob.status).toBe('queued');
    });
  });

  describe('HMAC Signed Audio URLs', () => {
    it('generates a valid 15-minute signed URL and verifies timing-safe signature', () => {
      const bookId = 'book-crypto-1';
      const chapterId = 'ch-01';

      const signedUrl = store.generateSignedAudioUrl(bookId, chapterId, 900);
      expect(signedUrl).toContain('/api/audio/stream?');

      const url = new URL(`http://localhost${signedUrl}`);
      const expires = parseInt(url.searchParams.get('expires')!, 10);
      const sig = url.searchParams.get('sig')!;

      // Valid verification
      const isValid = store.verifySignedAudioUrl(bookId, chapterId, expires, sig);
      expect(isValid).toBe(true);

      // Tampered signature must fail
      const tamperedSig = sig.slice(0, -2) + (sig.endsWith('0') ? '1' : '0');
      const isTamperedValid = store.verifySignedAudioUrl(bookId, chapterId, expires, tamperedSig);
      expect(isTamperedValid).toBe(false);

      // Expired signature must fail
      const pastExpires = Math.floor(Date.now() / 1000) - 30; // 30 seconds ago
      const isExpiredValid = store.verifySignedAudioUrl(bookId, chapterId, pastExpires, sig);
      expect(isExpiredValid).toBe(false);
    });
  });

  describe('Job Ownership & Cancellation (OWASP A01)', () => {
    it('allows author to cancel their active job but rejects unauthorized users', async () => {
      const job = await store.createJob(
        {
          bookId: 'book-own-1',
          title: 'Ownership Testing',
          chapters: [{ id: 'ch1', title: 'Intro', paragraphs: ['Content'] }],
          language: 'en',
          voiceGender: 'female',
          speakingRate: 1.0,
          summaryMode: false,
          preferredEngine: 'indic_parler',
          fallbackEngine: 'sarvam_bulbul',
        },
        authorActor
      );

      // Unauthorized user cancellation must fail
      await expect(store.cancelJob(job.jobId, maliciousActor)).rejects.toThrow(/Forbidden/);

      // Author cancellation succeeds
      const cancelled = await store.cancelJob(job.jobId, authorActor);
      expect(cancelled.status).toBe('cancelled');
    });
  });

  describe('Audit Logging Verification', () => {
    it('logs audit events for audio job lifecycle', async () => {
      const job = await store.createJob(
        {
          bookId: 'book-audit-1',
          title: 'Audit Logging Volume',
          chapters: [{ id: 'ch1', title: 'Intro', paragraphs: ['Content'] }],
          language: 'en',
          voiceGender: 'male',
          speakingRate: 1.0,
          summaryMode: false,
          preferredEngine: 'indic_parler',
          fallbackEngine: 'sarvam_bulbul',
        },
        authorActor
      );

      const audits = defaultAuditStore.query({ entityType: 'audiobook_job' });
      expect(audits.length).toBeGreaterThan(0);
      const startAudit = audits.find(
        (a) => a.action === 'audio_generation_started' && a.entityId === job.jobId
      );
      expect(startAudit).toBeDefined();
    });
  });
});
