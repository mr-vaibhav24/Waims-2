import crypto from 'crypto';
import type {
  ConsentPurpose,
  ConsentRecord,
} from '@waims/types';

/**
 * Resolves the DPDP IP salt from environment variables.
 * Fails closed in production if DPDP_IP_SALT is missing or shorter than 16 characters.
 */
export function resolveDpdpIpSalt(): string {
  const envSalt = process.env.DPDP_IP_SALT || process.env.CONSENT_IP_SALT;
  if (envSalt && envSalt.trim().length >= 16) {
    return envSalt.trim();
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'FATAL: DPDP_IP_SALT environment variable is required and must be at least 16 characters in production.'
    );
  }

  return 'waims_dpdp_dev_ip_salt_minimum_16_chars';
}

export class ConsentManager {
  private consentStore: Map<string, ConsentRecord[]> = new Map(); // userId -> ConsentRecord[]
  private customSalt?: string;

  constructor(customSalt?: string) {
    this.customSalt = customSalt;
  }

  /**
   * Lazy evaluation of IP salt at first use.
   */
  private get salt(): string {
    if (this.customSalt) return this.customSalt;
    return resolveDpdpIpSalt();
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

  public clear(): void {
    this.consentStore.clear();
  }
}

export const defaultConsentManager = new ConsentManager();
