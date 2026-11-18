import crypto from 'crypto';
import type {
  ConsentPurpose,
  ConsentRecord,
} from '@waims/types';

export class ConsentManager {
  private consentStore: Map<string, ConsentRecord[]> = new Map(); // userId -> ConsentRecord[]
  private salt: string;

  constructor(salt = 'waims_dpdp_salt_2026') {
    this.salt = salt;
  }

  public hashIp(ip: string): string {
    return crypto.createHash('sha256').update(ip + this.salt).digest('hex').slice(0, 16);
  }

  /**
   * Records a verifiable consent event for a specified purpose.
   */
  public recordConsent(
    userId: string,
    purpose: ConsentPurpose,
    consented: boolean,
    ip: string,
    options: {
      noticeVersion?: string;
      parentalConsent?: boolean;
    } = {}
  ): ConsentRecord {
    const existing = this.consentStore.get(userId) || [];
    const now = new Date().toISOString();

    const record: ConsentRecord = {
      id: `cons_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      userId,
      purpose,
      consented,
      timestamp: now,
      ipAddressHash: this.hashIp(ip),
      noticeVersion: options.noticeVersion || 'v1.0-2026',
      parentalConsent: options.parentalConsent ?? false,
      withdrawnAt: consented ? null : now,
    };

    // Filter out previous record for the same purpose and append new state
    const filtered = existing.filter((c) => c.purpose !== purpose);
    filtered.push(record);
    this.consentStore.set(userId, filtered);

    return record;
  }

  /**
   * Withdraws consent for a specified purpose.
   */
  public withdrawConsent(userId: string, purpose: ConsentPurpose, ip: string): ConsentRecord {
    return this.recordConsent(userId, purpose, false, ip);
  }

  /**
   * Checks whether valid, active consent exists for a user and purpose.
   */
  public hasConsent(userId: string, purpose: ConsentPurpose): boolean {
    const userConsents = this.consentStore.get(userId);
    if (!userConsents) return false;
    const match = userConsents.find((c) => c.purpose === purpose);
    return Boolean(match && match.consented && !match.withdrawnAt);
  }

  /**
   * Retrieves all consent records for a user.
   */
  public getUserConsents(userId: string): ConsentRecord[] {
    return this.consentStore.get(userId) || [];
  }
}

