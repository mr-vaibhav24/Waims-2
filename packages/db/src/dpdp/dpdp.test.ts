import { describe, it, expect } from 'vitest';
import {
  ConsentManager,
  DataPrincipalRightsEngine,
  RetentionJobManager,
  DataBreachReporter,
  resolveDpdpIpSalt,
} from './index';

describe('P8-T04 DPDP Compliance Pass (May 2027 Obligations)', () => {
  describe('P8-T04-S1: Verifiable Consent Manager & Purpose Limitation', () => {
    it('resolves salt from env and fails closed in production', () => {
      const origEnv = process.env.NODE_ENV;
      const origSalt = process.env.DPDP_IP_SALT;

      try {
        process.env.NODE_ENV = 'production';
        delete process.env.DPDP_IP_SALT;
        delete process.env.CONSENT_IP_SALT;
        expect(() => resolveDpdpIpSalt()).toThrow(/FATAL: DPDP_IP_SALT/);

        process.env.DPDP_IP_SALT = 'super_secret_production_salt_2026';
        expect(resolveDpdpIpSalt()).toBe('super_secret_production_salt_2026');
      } finally {
        process.env.NODE_ENV = origEnv;
        if (origSalt) process.env.DPDP_IP_SALT = origSalt;
        else delete process.env.DPDP_IP_SALT;
      }
    });

    it('records consent with salted IP hash, timestamp, and purpose limitation', () => {
      const manager = new ConsentManager('test_salt_123');
      const rec = manager.recordConsent(
        'usr_01',
        'ai_features',
        true,
        '192.168.1.100',
        { noticeVersion: 'v1.0-2026', parentalConsent: false }
      );

      expect(rec.userId).toBe('usr_01');
      expect(rec.purpose).toBe('ai_features');
      expect(rec.consented).toBe(true);
      expect(rec.withdrawnAt).toBeNull();
      expect(rec.ipAddressHash).toBeDefined();
      expect(rec.ipAddressHash).not.toContain('192.168'); // Hashed

      expect(manager.hasConsent('usr_01', 'ai_features')).toBe(true);
      expect(manager.hasConsent('usr_01', 'newsletters_updates')).toBe(false);
    });

    it('records withdrawal of consent and cascades immediate revocation', () => {
      const manager = new ConsentManager();
      manager.recordConsent('usr_02', 'ai_features', true, '10.0.0.1');
      expect(manager.hasConsent('usr_02', 'ai_features')).toBe(true);

      const withdrawn = manager.withdrawConsent('usr_02', 'ai_features', '10.0.0.1');
      expect(withdrawn.consented).toBe(false);
      expect(withdrawn.withdrawnAt).toBeDefined();
      expect(manager.hasConsent('usr_02', 'ai_features')).toBe(false);
    });

    it('supports parental consent verification for minors under 18', () => {
      const manager = new ConsentManager();
      const rec = manager.recordConsent(
        'usr_minor_01',
        'academic_publishing',
        true,
        '127.0.0.1',
        { parentalConsent: true }
      );
      expect(rec.parentalConsent).toBe(true);
    });
  });

  describe('P8-T04-S2: Data-Principal Rights & Retention Jobs', () => {
    it('fulfills Right to Access by delivering an itemized summary of personal data', () => {
      const engine = new DataPrincipalRightsEngine();
      const req = engine.submitRequest('usr_10', 'author@waims.org', 'access', 'Request my complete personal data');
      expect(req.status).toBe('pending');

      const fulfilled = engine.fulfillAccessRequest(req.id, {
        userId: 'usr_10',
        name: 'Dr. Ramesh Sharma',
        email: 'author@waims.org',
        role: 'author',
        publishedBooks: ['Renewable Energy Systems'],
        readingTelemetryMinutes: 450,
      });

      expect(fulfilled.status).toBe('fulfilled');
      expect(fulfilled.exportPayload).toBeDefined();
      expect(fulfilled.exportPayload?.dataPrincipal.name).toBe('Dr. Ramesh Sharma');
      expect(fulfilled.exportPayload?.publishingRecord.titlesAuthored).toContain('Renewable Energy Systems');
    });

    it('fulfills Right to Erasure / be forgotten and produces a cryptographically verifiable audit tombstone', () => {
      const engine = new DataPrincipalRightsEngine();
      const req = engine.submitRequest('usr_99', 'user@waims.org', 'erasure', 'Delete all my account and personal data');

      let scrubbedUser = '';
      const fulfilled = engine.fulfillErasureRequest(req.id, (uid) => {
        scrubbedUser = uid;
      });

      expect(scrubbedUser).toBe('usr_99');
      expect(fulfilled.status).toBe('fulfilled');
      expect(fulfilled.auditTombstone).toBeDefined();
      expect(fulfilled.auditTombstone?.length).toBe(64); // SHA-256 hex string
    });

    it('fulfills Right to Correction and logs corrections', () => {
      const engine = new DataPrincipalRightsEngine();
      const req = engine.submitRequest('usr_corr_1', 'user@waims.org', 'correction', 'Fix surname typo');
      const fulfilled = engine.fulfillCorrectionRequest(req.id, { name: 'Dr. Jane Doe', affiliation: 'IIT Delhi' });
      expect(fulfilled.status).toBe('fulfilled');
      expect(fulfilled.details).toContain('Dr. Jane Doe');
    });

    it('manages staff queue with status updates and filtering', () => {
      const engine = new DataPrincipalRightsEngine();
      const r1 = engine.submitRequest('usr_1', 'u1@waims.org', 'access', 'Access data');
      const r2 = engine.submitRequest('usr_2', 'u2@waims.org', 'erasure', 'Erase data');

      expect(engine.listPendingRequests()).toHaveLength(2);

      engine.updateRequestStatus(r1.id, 'in_progress', 'Assigned to compliance officer');
      expect(engine.getRequest(r1.id)?.status).toBe('in_progress');

      engine.updateRequestStatus(r1.id, 'fulfilled', 'Delivered export archive');
      expect(engine.getRequest(r1.id)?.status).toBe('fulfilled');

      const remainingPending = engine.listPendingRequests();
      expect(remainingPending).toHaveLength(1);
      expect(remainingPending[0].id).toBe(r2.id);

      const user1Reqs = engine.listUserRequests('usr_1');
      expect(user1Reqs).toHaveLength(1);
      expect(user1Reqs[0].status).toBe('fulfilled');
    });

    it('executes automated retention runs according to statutory thresholds', () => {
      const manager = new RetentionJobManager();
      const policies = manager.getPolicies();
      expect(policies.length).toBe(3);

      const oldDate = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(); // 40 days old
      const recentDate = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(); // 5 days old

      const sessionRecords = [
        { id: 'sess_1', createdAt: oldDate },
        { id: 'sess_2', createdAt: recentDate },
      ];

      const res = manager.executeRetentionRun('ret_sessions', sessionRecords);
      expect(res.affectedIds).toEqual(['sess_1']);
      expect(res.policy.recordsPurgedCount).toBe(1);
    });
  });

  describe('P8-T04-S3: 72-Hour Breach Runbook & DPO Grievance Redressal', () => {
    it('generates DPBI & CERT-In compliant breach notification payloads', () => {
      const reporter = new DataBreachReporter();
      const report = reporter.generateBreachReport({
        severity: 'high',
        affectedPrincipalsCount: 250,
        dataCategories: ['Email', 'Author Affiliations'],
        containmentAction: 'API tokens rotated and vulnerable route patched',
        remedialMeasures: 'Mandated password reset and 2FA re-verification',
      });

      expect(report.incidentId).toMatch(/^INC-2026-[A-F0-9]{6}$/);
      expect(report.severity).toBe('high');
      expect(report.affectedPrincipalsCount).toBe(250);
      expect(report.dpbiNotified).toBe(true);
      expect(report.certInNotified).toBe(true);
      expect(report.usersNotified).toBe(true);
    });

    it('generates bilingual data principal breach notice in English and Hindi', () => {
      const reporter = new DataBreachReporter();
      const letter = reporter.generatePrincipalNotification({
        principalName: 'Vaibhav Chordia',
        incidentId: 'INC-2026-TEST01',
        compromisedCategories: ['Email address'],
        recommendedAction: 'Reset your password and enable two-factor authentication.',
      });

      expect(letter.english).toContain('Section 8(6) of the Digital Personal Data Protection Act, 2023');
      expect(letter.english).toContain('Vaibhav Chordia');
      expect(letter.hindi).toContain('डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम, 2023');
      expect(letter.hindi).toContain('Vaibhav Chordia');
    });
  });
});
