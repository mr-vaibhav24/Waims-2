import { describe, it, expect } from 'vitest';
import { generateTotpCode, type StoredSession, type StoredUser } from '../auth';
import {
  PostgresAuthRepository,
  type AuthPersistenceDriver,
  type LockoutStateRow
} from './auth-repository';

/**
 * Shared backing tables simulating durable Postgres rows across repository restarts.
 */
class SimulatedPostgresDriver implements AuthPersistenceDriver {
  public users = new Map<string, StoredUser>();
  public sessions = new Map<string, StoredSession>();
  public accounts = new Set<string>();
  public lockouts = new Map<string, LockoutStateRow>();

  public async findUserByEmail(email: string) {
    const key = email.toLowerCase();
    for (const u of this.users.values()) {
      if (u.email === key) return { ...u };
    }
    return null;
  }
  public async findUserById(id: string) {
    const u = this.users.get(id);
    return u ? { ...u } : null;
  }
  public async insertUser(user: Omit<StoredUser, 'createdAt'>) {
    const created: StoredUser = { ...user, email: user.email.toLowerCase(), createdAt: new Date() };
    this.users.set(created.id, created);
    return { ...created };
  }
  public async updateUser(
    id: string,
    patch: Partial<Pick<StoredUser, 'role' | 'emailVerified' | 'totpSecret' | 'twoFactorEnabled'>>
  ) {
    const existing = this.users.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch };
    this.users.set(id, updated);
    return { ...updated };
  }
  public async upsertGoogleAccount(userId: string, providerAccountId: string) {
    this.accounts.add(`${userId}:google:${providerAccountId}`);
  }
  public async insertSession(session: Omit<StoredSession, 'createdAt'>) {
    const created: StoredSession = { ...session, createdAt: new Date() };
    this.sessions.set(created.token, created);
    return { ...created };
  }
  public async findSessionByToken(token: string) {
    const s = this.sessions.get(token);
    return s ? { ...s } : null;
  }
  public async deleteSessionByToken(token: string) {
    return this.sessions.delete(token);
  }
  public async deleteSessionsByUser(userId: string) {
    let count = 0;
    for (const [k, v] of this.sessions.entries()) {
      if (v.userId === userId) {
        this.sessions.delete(k);
        count += 1;
      }
    }
    return count;
  }
  public async listActiveSessionsByUser(userId: string, now: Date) {
    return Array.from(this.sessions.values()).filter((s) => s.userId === userId && s.expiresAt > now);
  }
  public async getLoginAttempt(identifier: string) {
    return this.lockouts.get(identifier.toLowerCase()) ?? null;
  }
  public async upsertLoginAttempt(row: LockoutStateRow) {
    this.lockouts.set(row.identifier.toLowerCase(), { ...row });
  }
  public async clearLoginAttempt(identifier: string) {
    this.lockouts.delete(identifier.toLowerCase());
  }
}

describe('PostgresAuthRepository (Queue v5 Item 3 — Auth & Sessions Persistence)', () => {
  it('persists users, sessions, lockouts, and 2FA across repository restarts', async () => {
    const sharedDb = new SimulatedPostgresDriver();
    const repoBeforeRestart = new PostgresAuthRepository(sharedDb);

    // 1. Register + login author
    const { user } = await repoBeforeRestart.register({
      email: 'persist.author@waims.test',
      name: 'Persistent Scholar',
      password: 'StrongPassword123!',
      role: 'author'
    });
    const login = await repoBeforeRestart.login({
      email: 'persist.author@waims.test',
      password: 'StrongPassword123!'
    });
    expect(login.success).toBe(true);
    expect(login.sessionToken).toBeTruthy();

    // 2. Simulate full server restart with a brand-new repository instance pointing at same DB
    const repoAfterRestart = new PostgresAuthRepository(sharedDb);
    const validated = await repoAfterRestart.validateSession(login.sessionToken!);
    expect(validated?.user.id).toBe(user.id);
    expect(validated?.user.role).toBe('author');

    // 3. Revocation removes persisted session
    expect(await repoAfterRestart.revokeSession(login.sessionToken!)).toBe(true);
    expect(await repoAfterRestart.validateSession(login.sessionToken!)).toBeNull();
  });

  it('enforces persistent 5-attempt lockout, mandatory admin 2FA, and super_admin-only role changes', async () => {
    const sharedDb = new SimulatedPostgresDriver();
    const repo = new PostgresAuthRepository(sharedDb);

    const { user: admin } = await repo.register({
      email: 'persist.admin@waims.test',
      name: 'Staff Admin',
      password: 'StrongPassword123!',
      role: 'admin'
    });

    // Wrong password 5 times -> locks persistently
    for (let i = 0; i < 5; i += 1) {
      await repo.login({ email: 'persist.admin@waims.test', password: 'WrongPassword!' });
    }
    const lockedRes = await new PostgresAuthRepository(sharedDb).login({
      email: 'persist.admin@waims.test',
      password: 'StrongPassword123!'
    });
    expect(lockedRes.success).toBe(false);
    expect(lockedRes.error).toContain('locked');

    // Clear lockout and verify mandatory 2FA for admin
    await sharedDb.clearLoginAttempt('persist.admin@waims.test');
    const needs2fa = await repo.login({
      email: 'persist.admin@waims.test',
      password: 'StrongPassword123!'
    });
    expect(needs2fa.success).toBe(false);
    expect(needs2fa.requiresTwoFactor).toBe(true);

    const totp = await repo.setupUserTotp(admin.id);
    const ok2fa = await repo.login({
      email: 'persist.admin@waims.test',
      password: 'StrongPassword123!',
      totpCode: generateTotpCode(totp.secret)
    });
    expect(ok2fa.success).toBe(true);
    expect(ok2fa.user?.twoFactorVerified).toBe(true);

    // Non-super_admin cannot change roles (A01)
    await expect(
      repo.updateUserRole({ id: admin.id, role: 'admin' }, admin.id, 'super_admin')
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});
