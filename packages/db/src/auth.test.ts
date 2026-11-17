import { describe, it, expect, beforeEach } from 'vitest';
import {
  hashPassword,
  verifyPassword,
  base32Encode,
  base32Decode,
  generateTotpSecret,
  generateTotpCode,
  verifyTotpCode,
  AccountLockoutManager,
  InMemoryAuthEngine
} from './auth';

describe('P1-T02 Authentication Engine', () => {
  describe('Password Hashing & Verification (Scrypt)', () => {
    it('hashes passwords with salt and verifies successfully', () => {
      const password = 'SuperSecret123!';
      const hash = hashPassword(password);

      expect(hash).toContain(':');
      expect(verifyPassword(password, hash)).toBe(true);
      expect(verifyPassword('WrongPassword', hash)).toBe(false);
      expect(verifyPassword('', hash)).toBe(false);
    });

    it('rejects malformed password hashes gracefully', () => {
      expect(verifyPassword('test', 'malformed-no-salt')).toBe(false);
      expect(verifyPassword('test', '')).toBe(false);
    });
  });

  describe('RFC 6238 TOTP (Base32 & HMAC-SHA1)', () => {
    it('encodes and decodes Base32 buffers', () => {
      const buf = Buffer.from('WAIMS-2026-TEST');
      const encoded = base32Encode(buf);
      const decoded = base32Decode(encoded);
      expect(decoded.toString()).toBe('WAIMS-2026-TEST');
    });

    it('generates TOTP secret and valid otpauth URI', () => {
      const email = 'scholar@waims.org';
      const { secret, otpauthUri } = generateTotpSecret(email);

      expect(secret.length).toBeGreaterThanOrEqual(16);
      expect(otpauthUri).toContain('otpauth://totp/WAIMS:scholar%40waims.org');
      expect(otpauthUri).toContain(`secret=${secret}`);
    });

    it('generates and verifies 6-digit TOTP codes', () => {
      const { secret } = generateTotpSecret('test@test.org');
      const code = generateTotpCode(secret);

      expect(code).toMatch(/^\d{6}$/);
      expect(verifyTotpCode(secret, code)).toBe(true);
      expect(verifyTotpCode(secret, '000000')).toBe(false);
      expect(verifyTotpCode(secret, '12345')).toBe(false);
    });
  });

  describe('Account Lockout & Rate Limiting', () => {
    it('locks account after 5 failed attempts for 15 minutes', () => {
      const lockout = new AccountLockoutManager(5, 900000);
      const email = 'target@university.edu';

      expect(lockout.checkLockout(email).isLocked).toBe(false);

      for (let i = 1; i <= 4; i++) {
        const res = lockout.recordFailedAttempt(email);
        expect(res.isLocked).toBe(false);
        expect(res.attempts).toBe(i);
      }

      const lockRes = lockout.recordFailedAttempt(email);
      expect(lockRes.isLocked).toBe(true);
      expect(lockRes.remainingSeconds).toBeGreaterThan(800);

      expect(lockout.checkLockout(email).isLocked).toBe(true);

      // Clearing failed attempts unlocks
      lockout.clearFailedAttempts(email);
      expect(lockout.checkLockout(email).isLocked).toBe(false);
    });
  });

  describe('InMemoryAuthEngine & Admin 2FA Enforcement', () => {
    let auth: InMemoryAuthEngine;

    beforeEach(() => {
      auth = new InMemoryAuthEngine();
    });

    it('registers user and allows login with valid credentials', () => {
      const { user } = auth.register({
        name: 'Dr. Jane Smith',
        email: 'jane@academic.org',
        password: 'ValidPassword123!',
        role: 'author'
      });

      expect(user.id).toBeDefined();
      expect(user.email).toBe('jane@academic.org');

      const loginRes = auth.login({
        email: 'jane@academic.org',
        password: 'ValidPassword123!'
      });

      expect(loginRes.success).toBe(true);
      expect(loginRes.sessionToken).toBeDefined();
      expect(loginRes.user?.email).toBe('jane@academic.org');
      expect(loginRes.requiresTwoFactor).toBe(false);
    });

    it('rejects duplicate email registrations', () => {
      auth.register({
        name: 'First User',
        email: 'duplicate@test.org',
        password: 'Password123!',
        role: 'reader'
      });

      expect(() => {
        auth.register({
          name: 'Second User',
          email: 'duplicate@test.org',
          password: 'Password123!',
          role: 'reader'
        });
      }).toThrow('User with this email already exists');
    });

    it('locks out user after repeated bad password attempts', () => {
      auth.register({
        name: 'Lockout Target',
        email: 'lockout@test.org',
        password: 'CorrectPassword1!',
        role: 'reader'
      });

      for (let i = 0; i < 5; i++) {
        const fail = auth.login({
          email: 'lockout@test.org',
          password: 'WrongPassword'
        });
        expect(fail.success).toBe(false);
      }

      const lockedLogin = auth.login({
        email: 'lockout@test.org',
        password: 'CorrectPassword1!'
      });

      expect(lockedLogin.success).toBe(false);
      expect(lockedLogin.error).toContain('Account is temporarily locked');
    });

    it('provisions Google OAuth users and creates active sessions', () => {
      const res = auth.handleGoogleUser({
        id: 'google-sub-12345',
        email: 'google.user@gmail.com',
        name: 'Google Researcher'
      });

      expect(res.success).toBe(true);
      expect(res.user?.email).toBe('google.user@gmail.com');
      expect(res.user?.emailVerified).toBe(true);
      expect(res.sessionToken).toBeDefined();
    });

    it('enforces mandatory 2FA on administrative roles', () => {
      // Register an admin user
      const { user } = auth.register({
        name: 'Chief Admin',
        email: 'admin@waims.org',
        password: 'AdminPassword123!',
        role: 'admin'
      });

      // Configure TOTP for admin
      const totp = auth.setupUserTotp(user.id);

      // Sign in without TOTP code
      const loginWithout2FA = auth.login({
        email: 'admin@waims.org',
        password: 'AdminPassword123!'
      });

      expect(loginWithout2FA.success).toBe(true);
      expect(loginWithout2FA.requiresTwoFactor).toBe(true);

      const token = loginWithout2FA.sessionToken!;
      const authCheck1 = auth.isSessionAuthorizedForAdmin(token);
      expect(authCheck1.authorized).toBe(false);
      expect(authCheck1.reason).toContain('Mandatory 2FA verification required');

      // Verify 2FA with valid TOTP code
      const validCode = generateTotpCode(totp.secret);
      const verifyRes = auth.verifySession2FA(token, validCode);
      expect(verifyRes.success).toBe(true);

      const authCheck2 = auth.isSessionAuthorizedForAdmin(token);
      expect(authCheck2.authorized).toBe(true);
    });

    it('revokes sessions and lists active sessions correctly', () => {
      const { user } = auth.register({
        name: 'Session Test',
        email: 'session@test.org',
        password: 'Password123!',
        role: 'reader'
      });

      const s1 = auth.login({ email: 'session@test.org', password: 'Password123!' });
      const s2 = auth.login({ email: 'session@test.org', password: 'Password123!' });

      const sessions = auth.listSessions(user.id);
      expect(sessions.length).toBe(2);

      // Revoke s1
      auth.revokeSession(s1.sessionToken!);
      expect(auth.validateSession(s1.sessionToken!)).toBeNull();
      expect(auth.validateSession(s2.sessionToken!)).toBeDefined();

      const remaining = auth.listSessions(user.id);
      expect(remaining.length).toBe(1);
    });
  });
});
