import crypto from 'node:crypto';
import { and, eq, gt } from 'drizzle-orm';
import {
  AppError,
  requiresTwoFactor,
  type AuthResponse,
  type LoginRequest,
  type RegisterRequest,
  type UserRole
} from '@waims/types';
import {
  generateTotpSecret,
  hashPassword,
  verifyPassword,
  verifyTotpCode,
  type StoredSession,
  type StoredUser
} from '../auth';
import { logAuditEvent } from '../audit';
import { createDbClient, type DbClient } from '../index';
import { accounts, loginAttempts, sessions } from '../schema/auth';
import { users } from '../schema/users';

export interface LockoutStateRow {
  identifier: string;
  failedAttempts: number;
  lockedUntil: Date | null;
  lastAttemptAt: Date;
}

export interface AuthPersistenceDriver {
  findUserByEmail(email: string): Promise<StoredUser | null>;
  findUserById(id: string): Promise<StoredUser | null>;
  insertUser(user: Omit<StoredUser, 'createdAt'>): Promise<StoredUser>;
  updateUser(
    id: string,
    patch: Partial<Pick<StoredUser, 'role' | 'emailVerified' | 'totpSecret' | 'twoFactorEnabled'>>
  ): Promise<StoredUser | null>;
  upsertGoogleAccount(userId: string, providerAccountId: string): Promise<void>;
  insertSession(session: Omit<StoredSession, 'createdAt'>): Promise<StoredSession>;
  findSessionByToken(token: string): Promise<StoredSession | null>;
  deleteSessionByToken(token: string): Promise<boolean>;
  deleteSessionsByUser(userId: string): Promise<number>;
  listActiveSessionsByUser(userId: string, now: Date): Promise<StoredSession[]>;
  getLoginAttempt(identifier: string): Promise<LockoutStateRow | null>;
  upsertLoginAttempt(row: LockoutStateRow): Promise<void>;
  clearLoginAttempt(identifier: string): Promise<void>;
}

/**
 * Real PostgreSQL + Drizzle ORM driver for Auth & Sessions (Queue v5 Item 3).
 * Persists users, sessions, OAuth accounts, and login lockout state across restarts.
 */
export class DrizzleAuthPersistenceDriver implements AuthPersistenceDriver {
  constructor(private readonly db: DbClient) {}

  public async findUserByEmail(email: string): Promise<StoredUser | null> {
    const rows = await this.db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);
    const row = rows[0];
    return row ? this.mapUser(row) : null;
  }

  public async findUserById(id: string): Promise<StoredUser | null> {
    const rows = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    const row = rows[0];
    return row ? this.mapUser(row) : null;
  }

  public async insertUser(user: Omit<StoredUser, 'createdAt'>): Promise<StoredUser> {
    const rows = await this.db
      .insert(users)
      .values({
        id: user.id,
        name: user.name,
        email: user.email.toLowerCase(),
        passwordHash: user.passwordHash ?? null,
        role: user.role,
        emailVerified: user.emailVerified,
        totpSecret: user.totpSecret ?? null,
        twoFactorEnabled: user.twoFactorEnabled
      })
      .returning();
    return this.mapUser(rows[0]!);
  }

  public async updateUser(
    id: string,
    patch: Partial<Pick<StoredUser, 'role' | 'emailVerified' | 'totpSecret' | 'twoFactorEnabled'>>
  ): Promise<StoredUser | null> {
    const rows = await this.db
      .update(users)
      .set({
        ...(patch.role !== undefined ? { role: patch.role } : {}),
        ...(patch.emailVerified !== undefined ? { emailVerified: patch.emailVerified } : {}),
        ...(patch.totpSecret !== undefined ? { totpSecret: patch.totpSecret } : {}),
        ...(patch.twoFactorEnabled !== undefined ? { twoFactorEnabled: patch.twoFactorEnabled } : {}),
        updatedAt: new Date()
      })
      .where(eq(users.id, id))
      .returning();
    return rows[0] ? this.mapUser(rows[0]) : null;
  }

  public async upsertGoogleAccount(userId: string, providerAccountId: string): Promise<void> {
    const existing = await this.db
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.provider, 'google'), eq(accounts.providerAccountId, providerAccountId)))
      .limit(1);
    if (existing.length === 0) {
      await this.db.insert(accounts).values({
        userId,
        provider: 'google',
        providerAccountId
      });
    }
  }

  public async insertSession(session: Omit<StoredSession, 'createdAt'>): Promise<StoredSession> {
    const rows = await this.db
      .insert(sessions)
      .values({
        id: session.id,
        userId: session.userId,
        token: session.token,
        expiresAt: session.expiresAt,
        ipAddress: session.ipAddress ?? null,
        userAgent: session.userAgent ?? null,
        twoFactorVerified: session.twoFactorVerified
      })
      .returning();
    return this.mapSession(rows[0]!);
  }

  public async findSessionByToken(token: string): Promise<StoredSession | null> {
    const rows = await this.db.select().from(sessions).where(eq(sessions.token, token)).limit(1);
    return rows[0] ? this.mapSession(rows[0]) : null;
  }

  public async deleteSessionByToken(token: string): Promise<boolean> {
    const deleted = await this.db
      .delete(sessions)
      .where(eq(sessions.token, token))
      .returning({ id: sessions.id });
    return deleted.length > 0;
  }

  public async deleteSessionsByUser(userId: string): Promise<number> {
    const deleted = await this.db
      .delete(sessions)
      .where(eq(sessions.userId, userId))
      .returning({ id: sessions.id });
    return deleted.length;
  }

  public async listActiveSessionsByUser(userId: string, now: Date): Promise<StoredSession[]> {
    const rows = await this.db
      .select()
      .from(sessions)
      .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, now)));
    return rows.map((r) => this.mapSession(r));
  }

  public async getLoginAttempt(identifier: string): Promise<LockoutStateRow | null> {
    const rows = await this.db
      .select()
      .from(loginAttempts)
      .where(eq(loginAttempts.identifier, identifier.toLowerCase()))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    return {
      identifier: row.identifier,
      failedAttempts: row.failedAttempts,
      lockedUntil: row.lockedUntil,
      lastAttemptAt: row.lastAttemptAt
    };
  }

  public async upsertLoginAttempt(row: LockoutStateRow): Promise<void> {
    const key = row.identifier.toLowerCase();
    const existing = await this.getLoginAttempt(key);
    if (existing) {
      await this.db
        .update(loginAttempts)
        .set({
          failedAttempts: row.failedAttempts,
          lockedUntil: row.lockedUntil,
          lastAttemptAt: row.lastAttemptAt
        })
        .where(eq(loginAttempts.identifier, key));
    } else {
      await this.db.insert(loginAttempts).values({
        identifier: key,
        failedAttempts: row.failedAttempts,
        lockedUntil: row.lockedUntil,
        lastAttemptAt: row.lastAttemptAt
      });
    }
  }

  public async clearLoginAttempt(identifier: string): Promise<void> {
    await this.db.delete(loginAttempts).where(eq(loginAttempts.identifier, identifier.toLowerCase()));
  }

  private mapUser(row: typeof users.$inferSelect): StoredUser {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      passwordHash: row.passwordHash ?? undefined,
      role: row.role as UserRole,
      emailVerified: row.emailVerified,
      totpSecret: row.totpSecret ?? undefined,
      twoFactorEnabled: row.twoFactorEnabled,
      createdAt: row.createdAt
    };
  }

  private mapSession(row: typeof sessions.$inferSelect): StoredSession {
    return {
      id: row.id,
      userId: row.userId,
      token: row.token,
      expiresAt: row.expiresAt,
      ipAddress: row.ipAddress ?? undefined,
      userAgent: row.userAgent ?? undefined,
      twoFactorVerified: row.twoFactorVerified,
      createdAt: row.createdAt
    };
  }
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Persistent Auth & Session Repository (replaces ephemeral in-memory Maps with PostgreSQL via Drizzle).
 * Preserves OWASP A07 guarantees: scrypt hashing, timing-safe verify, 5-attempt lockout, mandatory staff 2FA.
 */
export class PostgresAuthRepository {
  constructor(private readonly driver: AuthPersistenceDriver) {}

  public async register(req: RegisterRequest): Promise<{ user: StoredUser }> {
    const emailKey = req.email.trim().toLowerCase();
    const existing = await this.driver.findUserByEmail(emailKey);
    if (existing) {
      throw new AppError('User with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const user = await this.driver.insertUser({
      id: crypto.randomUUID(),
      name: req.name.trim(),
      email: emailKey,
      passwordHash: hashPassword(req.password),
      role: req.role || 'reader',
      emailVerified: false,
      twoFactorEnabled: false
    });

    return { user };
  }

  public async login(
    req: LoginRequest,
    meta?: { ip?: string; userAgent?: string }
  ): Promise<AuthResponse> {
    const emailKey = req.email.trim().toLowerCase();
    const now = new Date();

    const attempt = await this.driver.getLoginAttempt(emailKey);
    if (attempt?.lockedUntil && attempt.lockedUntil > now) {
      const remainingSeconds = Math.ceil((attempt.lockedUntil.getTime() - now.getTime()) / 1000);
      return {
        success: false,
        error: `Account is temporarily locked due to multiple failed attempts. Please try again in ${remainingSeconds} seconds.`
      };
    }

    const user = await this.driver.findUserByEmail(emailKey);
    if (!user || !user.passwordHash || !verifyPassword(req.password, user.passwordHash)) {
      const nextCount = (attempt?.failedAttempts ?? 0) + 1;
      const lockedUntil = nextCount >= MAX_FAILED_ATTEMPTS ? new Date(now.getTime() + LOCKOUT_MS) : null;
      await this.driver.upsertLoginAttempt({
        identifier: emailKey,
        failedAttempts: nextCount,
        lockedUntil,
        lastAttemptAt: now
      });

      if (lockedUntil) {
        return {
          success: false,
          error: `Too many failed login attempts. Account locked for ${Math.ceil(LOCKOUT_MS / 1000)} seconds.`
        };
      }
      return { success: false, error: 'Invalid email or password' };
    }

    await this.driver.clearLoginAttempt(emailKey);

    const must2FA = user.twoFactorEnabled || requiresTwoFactor(user.role);
    let twoFactorVerified = false;

    if (must2FA) {
      if (req.totpCode && user.totpSecret) {
        if (verifyTotpCode(user.totpSecret, req.totpCode)) {
          twoFactorVerified = true;
        } else {
          return { success: false, requiresTwoFactor: true, error: 'Invalid two-factor authentication code' };
        }
      } else {
        return {
          success: false,
          requiresTwoFactor: true,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            emailVerified: user.emailVerified,
            twoFactorEnabled: user.twoFactorEnabled,
            twoFactorVerified: false
          }
        };
      }
    }

    const token = crypto.randomBytes(32).toString('hex');
    await this.driver.insertSession({
      id: crypto.randomUUID(),
      userId: user.id,
      token,
      expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
      ipAddress: meta?.ip,
      userAgent: meta?.userAgent,
      twoFactorVerified
    });

    return {
      success: true,
      sessionToken: token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        twoFactorEnabled: user.twoFactorEnabled,
        twoFactorVerified
      }
    };
  }

  public async validateSession(
    sessionToken: string
  ): Promise<{ user: NonNullable<AuthResponse['user']>; session: StoredSession } | null> {
    if (!sessionToken) return null;
    const session = await this.driver.findSessionByToken(sessionToken);
    if (!session) return null;
    if (new Date() > session.expiresAt) {
      await this.driver.deleteSessionByToken(sessionToken);
      return null;
    }

    const user = await this.driver.findUserById(session.userId);
    if (!user) return null;

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        twoFactorEnabled: user.twoFactorEnabled,
        twoFactorVerified: session.twoFactorVerified
      },
      session
    };
  }

  public async revokeSession(sessionToken: string): Promise<boolean> {
    return this.driver.deleteSessionByToken(sessionToken);
  }

  public async revokeAllUserSessions(userId: string): Promise<number> {
    return this.driver.deleteSessionsByUser(userId);
  }

  public async listSessions(userId: string): Promise<StoredSession[]> {
    return this.driver.listActiveSessionsByUser(userId, new Date());
  }

  public async setupUserTotp(userId: string): Promise<{ secret: string; otpauthUri: string }> {
    const user = await this.driver.findUserById(userId);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    const totp = generateTotpSecret(user.email);
    await this.driver.updateUser(userId, { totpSecret: totp.secret, twoFactorEnabled: true });
    return totp;
  }

  public async handleGoogleUser(googleUser: {
    id: string;
    email: string;
    name: string;
  }): Promise<AuthResponse> {
    const emailKey = googleUser.email.trim().toLowerCase();
    let user = await this.driver.findUserByEmail(emailKey);
    if (user) {
      if (!user.emailVerified) {
        user = (await this.driver.updateUser(user.id, { emailVerified: true })) ?? user;
      }
    } else {
      user = await this.driver.insertUser({
        id: crypto.randomUUID(),
        name: googleUser.name.trim(),
        email: emailKey,
        role: 'reader',
        emailVerified: true,
        twoFactorEnabled: false
      });
    }

    await this.driver.upsertGoogleAccount(user.id, googleUser.id);

    const token = crypto.randomBytes(32).toString('hex');
    await this.driver.insertSession({
      id: crypto.randomUUID(),
      userId: user.id,
      token,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      twoFactorVerified: !requiresTwoFactor(user.role)
    });

    return {
      success: true,
      sessionToken: token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        twoFactorEnabled: user.twoFactorEnabled,
        twoFactorVerified: !requiresTwoFactor(user.role)
      }
    };
  }

  public async updateUserRole(
    actor: { id: string; role: UserRole },
    targetUserId: string,
    newRole: UserRole
  ): Promise<StoredUser> {
    if (actor.role !== 'super_admin') {
      throw new AppError('Forbidden: only Super Admin can change user roles', 403, 'FORBIDDEN');
    }

    const updated = await this.driver.updateUser(targetUserId, { role: newRole });
    if (!updated) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    await logAuditEvent({
      userId: actor.id,
      action: 'role_change',
      resourceType: 'user',
      resourceId: targetUserId,
      details: { newRole }
    });

    return updated;
  }
}

export function createPostgresAuthRepository(connectionString?: string): PostgresAuthRepository {
  const url = (connectionString ?? process.env.DATABASE_URL)?.trim();
  if (!url) {
    throw new AppError('DATABASE_URL is required for PostgreSQL auth persistence', 500, 'MISSING_DATABASE_URL');
  }
  const db = createDbClient(url);
  return new PostgresAuthRepository(new DrizzleAuthPersistenceDriver(db));
}
