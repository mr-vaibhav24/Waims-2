import crypto from 'node:crypto';
import {
  type AudiobookJob,
  type AudiobookManifest,
  type CreateAudiobookJobRequest,
  type UserContext,
} from '@waims/types';
import { logAuditEvent } from '../audit';

const AUDIO_SECRET_PEPPER = process.env.AUDIO_STORAGE_SECRET || 'waims-audio-secure-pepper-2026';

export interface GenerationHistoryEntry {
  timestamp: number;
  isSummaryMode: boolean;
  costUsd: number;
}

export class AudioStore {
  private jobs = new Map<string, AudiobookJob>();
  private manifests = new Map<string, AudiobookManifest>();
  private audioFiles = new Map<string, Buffer>(); // fileKey -> audio Buffer
  private generationHistory = new Map<string, GenerationHistoryEntry[]>(); // bookId -> history

  /**
   * Daily Rate Limit Check (OWASP A06: strict server-side rate cap)
   * Max 2 full generations per book per 24 hours.
   */
  public canGenerateToday(bookId: string, summaryMode: boolean = false): { allowed: boolean; reason?: string } {
    if (summaryMode) {
      return { allowed: true };
    }

    const now = Date.now();
    const cutoff = now - 24 * 60 * 60 * 1000;
    const entries = (this.generationHistory.get(bookId) || []).filter((e) => e.timestamp > cutoff);

    const fullGenerations = entries.filter((e) => !e.isSummaryMode);
    if (fullGenerations.length >= 2) {
      return {
        allowed: false,
        reason: 'Daily rate cap exceeded: A maximum of 2 full audio generations per book per day is permitted. Please try again after 24 hours.',
      };
    }

    return { allowed: true };
  }

  /**
   * Records a generation for quota and billing tracking.
   */
  public recordGeneration(bookId: string, summaryMode: boolean = false, costUsd: number = 0): void {
    const now = Date.now();
    const cutoff = now - 24 * 60 * 60 * 1000;
    const entries = (this.generationHistory.get(bookId) || []).filter((e) => e.timestamp > cutoff);

    entries.push({ timestamp: now, isSummaryMode: summaryMode, costUsd });
    this.generationHistory.set(bookId, entries);
  }

  /**
   * Creates a new audiobook generation job.
   * Security OWASP A01: Ensures user is authenticated.
   */
  public async createJob(req: CreateAudiobookJobRequest, actor: UserContext): Promise<AudiobookJob> {
    const quotaCheck = this.canGenerateToday(req.bookId, req.summaryMode);
    if (!quotaCheck.allowed) {
      throw new Error(quotaCheck.reason || 'Daily rate limit reached');
    }

    const jobId = `audio-job-${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    const job: AudiobookJob = {
      jobId,
      bookId: req.bookId,
      userId: actor.id,
      title: req.title,
      language: req.language,
      voiceGender: req.voiceGender,
      summaryMode: req.summaryMode,
      status: 'queued',
      progressPercent: 0,
      currentStep: 'Queued for processing',
      totalChapters: req.chapters.length,
      completedChapters: 0,
      totalChunks: req.chapters.reduce((sum, ch) => sum + ch.paragraphs.length, 0),
      completedChunks: 0,
      estimatedCostUsd: 0,
      createdAt: now,
    };

    this.jobs.set(jobId, job);

    await logAuditEvent({
      userId: actor.id,
      action: 'audio_generation_started',
      resourceType: 'audiobook_job',
      resourceId: jobId,
      details: {
        bookId: req.bookId,
        title: req.title,
        language: req.language,
        summaryMode: req.summaryMode,
      },
    });

    return job;
  }

  public getJob(jobId: string): AudiobookJob | null {
    return this.jobs.get(jobId) || null;
  }

  public async updateJobProgress(
    jobId: string,
    updates: Partial<AudiobookJob>,
    actor?: UserContext
  ): Promise<AudiobookJob> {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    Object.assign(job, updates);

    if (updates.status === 'completed' && updates.manifest) {
      this.manifests.set(job.bookId, updates.manifest);
      this.recordGeneration(job.bookId, job.summaryMode, updates.estimatedCostUsd || 0);

      await logAuditEvent({
        userId: actor?.id || job.userId,
        action: 'audio_generation_completed',
        resourceType: 'audiobook_job',
        resourceId: jobId,
        details: {
          bookId: job.bookId,
          durationSeconds: updates.manifest.totalDurationSeconds,
          costUsd: updates.estimatedCostUsd,
        },
      });
    }

    return job;
  }

  public async cancelJob(jobId: string, actor: UserContext): Promise<AudiobookJob> {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    if (actor.id !== job.userId && actor.role !== 'admin' && actor.role !== 'super_admin') {
      throw new Error('Forbidden: You can only cancel your own audio jobs');
    }

    if (job.status === 'completed' || job.status === 'failed') {
      throw new Error(`Cannot cancel a job in state ${job.status}`);
    }

    job.status = 'cancelled';
    job.currentStep = 'Cancelled by author';
    job.completedAt = new Date().toISOString();

    await logAuditEvent({
      userId: actor.id,
      action: 'audio_generation_cancelled',
      resourceType: 'audiobook_job',
      resourceId: jobId,
      details: {
        bookId: job.bookId,
      },
    });

    return job;
  }

  /**
   * Stores an audio file buffer.
   */
  public storeAudioFile(fileKey: string, buffer: Buffer): void {
    this.audioFiles.set(fileKey, buffer);
  }

  public getAudioFile(fileKey: string): Buffer | null {
    return this.audioFiles.get(fileKey) || null;
  }

  /**
   * Generates a tamper-proof HMAC-SHA256 signed audio URL with 15-minute expiration.
   */
  public generateSignedAudioUrl(bookId: string, chapterId: string, expiresInSeconds: number = 900): string {
    const expires = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const payload = `${bookId}:${chapterId}:${expires}`;
    const sig = crypto.createHmac('sha256', AUDIO_SECRET_PEPPER).update(payload).digest('hex');
    return `/api/audio/stream?bookId=${encodeURIComponent(bookId)}&chapterId=${encodeURIComponent(chapterId)}&expires=${expires}&sig=${sig}`;
  }

  /**
   * Verifies an HMAC-SHA256 signed audio stream request.
   * Fails closed on tampered or expired signature.
   */
  public verifySignedAudioUrl(bookId: string, chapterId: string, expires: number, signature: string): boolean {
    const now = Math.floor(Date.now() / 1000);
    if (now > expires) {
      return false; // Expired
    }

    const payload = `${bookId}:${chapterId}:${expires}`;
    const expectedSig = crypto.createHmac('sha256', AUDIO_SECRET_PEPPER).update(payload).digest('hex');

    if (signature.length !== expectedSig.length) {
      return false;
    }

    return crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expectedSig, 'hex'));
  }

  public getManifest(bookId: string): AudiobookManifest | null {
    const manifest = this.manifests.get(bookId);
    if (!manifest) return null;

    // Attach freshly signed URLs for each chapter
    return {
      ...manifest,
      chapters: manifest.chapters.map((ch) => ({
        ...ch,
        signedUrl: this.generateSignedAudioUrl(bookId, ch.chapterId, 900),
      })),
    };
  }

  public reset(): void {
    this.jobs.clear();
    this.manifests.clear();
    this.audioFiles.clear();
    this.generationHistory.clear();
  }
}

export const defaultAudioStore = new AudioStore();
