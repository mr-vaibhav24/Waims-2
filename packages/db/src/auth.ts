import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  RegisterRequest,
  LoginRequest,
  AuthResponse,
  SessionUser,
  requiresTwoFactor,
  UserRole
} from '@waims/types';

// ==========================================
// 1. Password Hashing (Scrypt + Salt)
// ==========================================

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 64, {
    N: 16384,
    r: 8,
    p: 1
  });
  return `${salt}:${derivedKey.toString('hex')}`;
}

export function verifyPassword(password: string, combinedHash: string): boolean {
  try {
    const [salt, key] = combinedHash.split(':');
    if (!salt || !key) return false;

    const keyBuffer = Buffer.from(key, 'hex');
    const derivedKey = crypto.scryptSync(password, salt, 64, {
      N: 16384,
      r: 8,
      p: 1
    });

    return crypto.timingSafeEqual(keyBuffer, derivedKey);
  } catch {
    return false;
  }
}

// ==========================================
// 2. RFC 6238 TOTP (Time-based One-Time Password)
// ==========================================

const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_CHARS[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_CHARS[(value << (5 - bits)) & 31];
  }

  return output;
}

export function base32Decode(str: string): Buffer {
  const clean = str.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_CHARS.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

export function generateTotpSecret(email: string): { secret: string; otpauthUri: string } {
  const secretBytes = crypto.randomBytes(20);
  const secret = base32Encode(secretBytes);
  const otpauthUri = `otpauth://totp/WAIMS:${encodeURIComponent(email)}?secret=${secret}&issuer=WAIMS&algorithm=SHA1&digits=6&period=30`;
  return { secret, otpauthUri };
}

export function generateTotpCode(secret: string, timeStep = Math.floor(Date.now() / 1000 / 30)): string {
  const key = base32Decode(secret);
  const buf = Buffer.alloc(8);
  buf.writeBigInt64BE(BigInt(timeStep));

  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const otp = binary % 1000000;
  return otp.toString().padStart(6, '0');
}

export function verifyTotpCode(secret: string, code: string, window = 1): boolean {
  if (!code || code.length !== 6) return false;
  const currentStep = Math.floor(Date.now() / 1000 / 30);

  for (let i = -window; i <= window; i++) {
    const expected = generateTotpCode(secret, currentStep + i);
    if (crypto.timingSafeEqual(Buffer.from(code), Buffer.from(expected))) {
      return true;
    }
  }

  return false;
}

// ==========================================
// 3. Rate Limiting & Account Lockout
// ==========================================

export interface LockoutRecord {
  failedAttempts: number;
  lockedUntil?: number;
  lastAttemptAt: number;
}

export class AccountLockoutManager {
  private records: Map<string, LockoutRecord> = new Map();
  private maxAttempts: number;
  private lockoutDurationMs: number;

  constructor(maxAttempts = 5, lockoutDurationMs = 15 * 60 * 1000) {
    this.maxAttempts = maxAttempts;
    this.lockoutDurationMs = lockoutDurationMs;
  }

  public checkLockout(identifier: string, now = Date.now()): { isLocked: boolean; remainingSeconds: number } {
    const record = this.records.get(identifier.toLowerCase());
    if (!record || !record.lockedUntil) {
      return { isLocked: false, remainingSeconds: 0 };
    }

    if (now < record.lockedUntil) {
      const remainingSeconds = Math.ceil((record.lockedUntil - now) / 1000);
      return { isLocked: true, remainingSeconds };
    }

    // Lock expired, reset
    this.records.delete(identifier.toLowerCase());
    return { isLocked: false, remainingSeconds: 0 };
  }

  public recordFailedAttempt(identifier: string, now = Date.now()): { isLocked: boolean; attempts: number; remainingSeconds: number } {
    const key = identifier.toLowerCase();
    const existing = this.records.get(key) || { failedAttempts: 0, lastAttemptAt: now };

    existing.failedAttempts += 1;
    existing.lastAttemptAt = now;

    if (existing.failedAttempts >= this.maxAttempts) {
      existing.lockedUntil = now + this.lockoutDurationMs;
      this.records.set(key, existing);
      const remainingSeconds = Math.ceil(this.lockoutDurationMs / 1000);
      return { isLocked: true, attempts: existing.failedAttempts, remainingSeconds };
    }

    this.records.set(key, existing);
    return { isLocked: false, attempts: existing.failedAttempts, remainingSeconds: 0 };
  }

  public clearFailedAttempts(identifier: string): void {
    this.records.delete(identifier.toLowerCase());
  }
}

// ==========================================
// 4. Session & Auth Repository (In-Memory Engine & Adapter)
// ==========================================

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash?: string;
  role: UserRole;
  emailVerified: boolean;
  totpSecret?: string;
  twoFactorEnabled: boolean;
  mobile?: string;
  about?: string;
  achievements?: string;
  designation?: string;
  institution?: string;
  orcidId?: string;
  googleScholarId?: string;
  websiteUrl?: string;
  createdAt: Date;
}

export interface StoredSession {
  id: string;
  userId: string;
  token: string;
  expiresAt: Date;
  ipAddress?: string;
  userAgent?: string;
  twoFactorVerified: boolean;
  createdAt: Date;
}

const SESSION_SIGN_SECRET = process.env.SESSION_SECRET || 'waims-session-secret-2026-auth-seal';

export function signSessionToken(data: { userId: string; role: string; name: string; email: string; expiresAt: number }): string {
  const payload = Buffer.from(JSON.stringify(data)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SIGN_SECRET).update(payload).digest('hex').slice(0, 32);
  return `wms_${payload}_${sig}`;
}

export function verifySignedSessionToken(token: string): { userId: string; role: string; name: string; email: string; expiresAt: number } | null {
  if (!token || !token.startsWith('wms_')) return null;
  const parts = token.slice(4).split('_');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  try {
    const expectedSig = crypto.createHmac('sha256', SESSION_SIGN_SECRET).update(payload).digest('hex').slice(0, 32);
    if (sig.length !== expectedSig.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data.expiresAt && Date.now() > data.expiresAt) return null;
    return data;
  } catch {
    return null;
  }
}

const STORAGE_DIR = path.resolve(process.cwd(), '.waims_store');
const USERS_FILE = path.join(STORAGE_DIR, 'users.json');

const DEFAULT_SYSTEM_USERS: Array<Omit<StoredUser, 'createdAt'> & { createdAt: string }> = [
  {
    id: 'user-super-admin-01',
    name: 'Vaibhav Chordia',
    email: 'vaibhav.chordia24@gmail.com',
    role: 'super_admin',
    emailVerified: true,
    twoFactorEnabled: false,
    createdAt: '2026-11-22T00:00:00.000Z',
  },
  {
    id: 'user-nexusmundi-01',
    name: 'Nexusmundi International',
    email: 'inexusmundi@gmail.com',
    role: 'author',
    emailVerified: true,
    twoFactorEnabled: false,
    createdAt: '2026-11-22T00:00:00.000Z',
  },
  {
    id: 'user-vaibhav-col-01',
    name: 'Vaibhav collection',
    email: 'vaibhavcollection29@gmail.com',
    role: 'author',
    emailVerified: true,
    twoFactorEnabled: false,
    createdAt: '2026-11-22T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'Prisha Jain',
    email: 'prisha.jain@waims.org',
    role: 'author',
    emailVerified: true,
    twoFactorEnabled: false,
    createdAt: '2026-11-22T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    name: 'Prof. Meenakshi Sundaram',
    email: 'dr.meenakshi@iisc.ac.in',
    role: 'senior_editor',
    emailVerified: true,
    twoFactorEnabled: false,
    createdAt: '2026-11-22T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Dr. K. S. Iyer',
    email: 'dr.ks.iyer@waims.org',
    role: 'junior_editor',
    emailVerified: true,
    twoFactorEnabled: false,
    createdAt: '2026-11-22T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    name: 'Prof. Rameshwar Sen',
    email: 'prof.rameshwar@waims.org',
    role: 'qrate_assessor',
    emailVerified: true,
    twoFactorEnabled: false,
    createdAt: '2026-11-22T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000005',
    name: 'Vikram Seth',
    email: 'vikram.seth@waims.org',
    role: 'proofreader',
    emailVerified: true,
    twoFactorEnabled: false,
    createdAt: '2026-11-22T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000006',
    name: 'Dr. Ananya Sengupta',
    email: 'ananya.sengupta@waims.org',
    role: 'author',
    emailVerified: true,
    twoFactorEnabled: false,
    createdAt: '2026-11-22T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000007',
    name: 'Prof. T. N. Ramanathan',
    email: 'prof.ramanathan@waims.org',
    role: 'institution_member',
    emailVerified: true,
    twoFactorEnabled: false,
    createdAt: '2026-11-22T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000008',
    name: 'Siddharth Oberoi',
    email: 'siddharth.oberoi@waims.org',
    role: 'author',
    emailVerified: true,
    twoFactorEnabled: false,
    createdAt: '2026-11-22T00:00:00.000Z',
  },
];

export class InMemoryAuthEngine {
  private users: Map<string, StoredUser> = new Map();
  private usersByEmail: Map<string, string> = new Map();
  private sessions: Map<string, StoredSession> = new Map();
  private sessionsByUser: Map<string, Set<string>> = new Map();
  private revokedTokens: Set<string> = new Set();
  public lockoutManager: AccountLockoutManager;

  constructor() {
    this.lockoutManager = new AccountLockoutManager();
    this.loadPersistedUsers();
  }

  private loadPersistedUsers(): void {
    try {
      if (fs.existsSync(USERS_FILE)) {
        const raw = fs.readFileSync(USERS_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          for (const u of parsed) {
            const user: StoredUser = {
              ...u,
              createdAt: new Date(u.createdAt || Date.now()),
            };
            this.users.set(user.id, user);
            this.usersByEmail.set(user.email.toLowerCase(), user.id);
          }
          // Ensure all default system users also exist if missing
          for (const def of DEFAULT_SYSTEM_USERS) {
            const emailKey = def.email.toLowerCase();
            if (!this.usersByEmail.has(emailKey)) {
              const u: StoredUser = { ...def, createdAt: new Date(def.createdAt) };
              this.users.set(u.id, u);
              this.usersByEmail.set(emailKey, u.id);
            }
          }
          return;
        }
      }
    } catch {
      // fallback to in-memory initialization
    }

    for (const def of DEFAULT_SYSTEM_USERS) {
      const u: StoredUser = { ...def, createdAt: new Date(def.createdAt) };
      this.users.set(u.id, u);
      this.usersByEmail.set(def.email.toLowerCase(), u.id);
    }
    this.persistUsers();
  }

  private persistUsers(): void {
    try {
      if (!fs.existsSync(STORAGE_DIR)) {
        fs.mkdirSync(STORAGE_DIR, { recursive: true });
      }
      const data = Array.from(this.users.values()).map((u) => ({
        ...u,
        createdAt: u.createdAt.toISOString(),
      }));
      fs.writeFileSync(USERS_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch {
      // ignore write errors in restricted sandboxes
    }
  }

  public register(req: RegisterRequest): { user: StoredUser } {
    const emailKey = req.email.toLowerCase();
    if (this.usersByEmail.has(emailKey)) {
      throw new Error('User with this email already exists');
    }

    const id = crypto.randomUUID();
    const passwordHash = hashPassword(req.password);
    const user: StoredUser = {
      id,
      name: req.name,
      email: emailKey,
      passwordHash,
      role: req.role || 'reader',
      emailVerified: false,
      twoFactorEnabled: false,
      createdAt: new Date()
    };

    this.users.set(id, user);
    this.usersByEmail.set(emailKey, id);
    this.persistUsers();
    return { user };
  }

  public login(
    req: LoginRequest,
    meta?: { ip?: string; userAgent?: string }
  ): AuthResponse {
    const emailKey = req.email.toLowerCase();
    const lockout = this.lockoutManager.checkLockout(emailKey);
    if (lockout.isLocked) {
      return {
        success: false,
        error: `Account is temporarily locked due to multiple failed attempts. Please try again in ${lockout.remainingSeconds} seconds.`
      };
    }

    const userId = this.usersByEmail.get(emailKey);
    if (!userId) {
      this.lockoutManager.recordFailedAttempt(emailKey);
      return { success: false, error: 'Invalid email or password' };
    }

    const user = this.users.get(userId);
    if (!user || !user.passwordHash || !verifyPassword(req.password, user.passwordHash)) {
      const fail = this.lockoutManager.recordFailedAttempt(emailKey);
      if (fail.isLocked) {
        return {
          success: false,
          error: `Too many failed login attempts. Account locked for ${fail.remainingSeconds} seconds.`
        };
      }
      return { success: false, error: 'Invalid email or password' };
    }

    // Password valid, clear lockout attempts
    this.lockoutManager.clearFailedAttempts(emailKey);

    const must2FA = user.twoFactorEnabled || requiresTwoFactor(user.role);
    let twoFactorVerified = false;

    if (must2FA) {
      if (req.totpCode && user.totpSecret) {
        if (verifyTotpCode(user.totpSecret, req.totpCode)) {
          twoFactorVerified = true;
        } else {
          return { success: false, error: 'Invalid 2FA verification code' };
        }
      }
    } else {
      twoFactorVerified = true;
    }

    // Create session (signed token persists seamlessly across server container reboots)
    const sessionId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
    const sessionToken = signSessionToken({
      userId: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
      expiresAt: expiresAt.getTime(),
    });

    const session: StoredSession = {
      id: sessionId,
      userId: user.id,
      token: sessionToken,
      expiresAt,
      ipAddress: meta?.ip,
      userAgent: meta?.userAgent,
      twoFactorVerified,
      createdAt: new Date()
    };

    this.sessions.set(sessionToken, session);
    if (!this.sessionsByUser.has(user.id)) {
      this.sessionsByUser.set(user.id, new Set());
    }
    this.sessionsByUser.get(user.id)!.add(sessionToken);

    const sessionUser: SessionUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      emailVerified: user.emailVerified,
      twoFactorEnabled: user.twoFactorEnabled,
      twoFactorVerified
    };

    return {
      success: true,
      user: sessionUser,
      sessionToken,
      requiresTwoFactor: must2FA && !twoFactorVerified
    };
  }

  public verifySession2FA(sessionToken: string, totpCode: string): AuthResponse {
    const session = this.sessions.get(sessionToken);
    if (!session || new Date() > session.expiresAt) {
      return { success: false, error: 'Invalid or expired session' };
    }

    const user = this.users.get(session.userId);
    if (!user || !user.totpSecret) {
      return { success: false, error: '2FA is not configured for this user' };
    }

    if (!verifyTotpCode(user.totpSecret, totpCode)) {
      return { success: false, error: 'Invalid 2FA code' };
    }

    session.twoFactorVerified = true;

    return {
      success: true,
      sessionToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        twoFactorEnabled: user.twoFactorEnabled,
        twoFactorVerified: true
      }
    };
  }

  public validateSession(sessionToken: string): { user: SessionUser; session: StoredSession } | null {
    if (this.revokedTokens.has(sessionToken)) {
      return null;
    }

    const session = this.sessions.get(sessionToken);
    if (session && new Date() <= session.expiresAt) {
      const user = this.users.get(session.userId);
      if (user) {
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
    }

    // Fallback: Recover from signed session token (preserves sessions across container reboots/restarts)
    const verified = verifySignedSessionToken(sessionToken);
    if (verified) {
      let user = this.users.get(verified.userId);
      if (!user) {
        user = {
          id: verified.userId,
          name: verified.name,
          email: verified.email.toLowerCase(),
          role: verified.role as UserRole,
          emailVerified: true,
          twoFactorEnabled: false,
          createdAt: new Date(),
        };
        this.users.set(user.id, user);
        this.usersByEmail.set(user.email.toLowerCase(), user.id);
      }
      const restoredSession: StoredSession = {
        id: crypto.randomUUID(),
        userId: user.id,
        token: sessionToken,
        expiresAt: new Date(verified.expiresAt),
        twoFactorVerified: true,
        createdAt: new Date(),
      };
      this.sessions.set(sessionToken, restoredSession);
      return {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          emailVerified: user.emailVerified,
          twoFactorEnabled: user.twoFactorEnabled,
          twoFactorVerified: true,
        },
        session: restoredSession,
      };
    }

    return null;
  }

  public revokeSession(sessionToken: string): boolean {
    this.revokedTokens.add(sessionToken);
    const session = this.sessions.get(sessionToken);
    if (!session) return false;

    this.sessions.delete(sessionToken);
    const userSessions = this.sessionsByUser.get(session.userId);
    if (userSessions) {
      userSessions.delete(sessionToken);
    }
    return true;
  }

  public revokeAllUserSessions(userId: string): void {
    const tokens = this.sessionsByUser.get(userId);
    if (!tokens) return;
    for (const t of Array.from(tokens)) {
      this.revokeSession(t);
    }
  }

  public listSessions(userId: string): StoredSession[] {
    const tokens = this.sessionsByUser.get(userId);
    if (!tokens) return [];

    const result: StoredSession[] = [];
    const now = new Date();
    for (const t of tokens) {
      const s = this.sessions.get(t);
      if (s && s.expiresAt > now) {
        result.push(s);
      }
    }
    return result;
  }

  public setupUserTotp(userId: string): { secret: string; otpauthUri: string } {
    const user = this.users.get(userId);
    if (!user) throw new Error('User not found');

    const totp = generateTotpSecret(user.email);
    user.totpSecret = totp.secret;
    user.twoFactorEnabled = true;
    return totp;
  }

  public handleGoogleUser(googleUser: { id: string; email: string; name: string }): AuthResponse {
    const emailKey = googleUser.email.toLowerCase();
    let user: StoredUser;

    const configuredAdmin = process.env.ADMIN_EMAIL?.toLowerCase() || process.env.ADMIN_CONTACT_EMAIL?.toLowerCase();
    const isSuperAdminEmail =
      (configuredAdmin && emailKey === configuredAdmin) ||
      emailKey === 'vaibhav.chordia24@gmail.com' ||
      emailKey.startsWith('admin@');

    const assignedRole: UserRole = isSuperAdminEmail ? 'super_admin' : 'author';

    const existingId = this.usersByEmail.get(emailKey);
    if (existingId) {
      user = this.users.get(existingId)!;
      user.emailVerified = true;
      if (isSuperAdminEmail && user.role !== 'super_admin') {
        user.role = 'super_admin';
      }
    } else {
      const id = crypto.randomUUID();
      user = {
        id,
        name: googleUser.name,
        email: emailKey,
        role: assignedRole,
        emailVerified: true,
        twoFactorEnabled: false,
        createdAt: new Date()
      };
      this.users.set(id, user);
      this.usersByEmail.set(emailKey, id);
    }
    this.persistUsers();

    // Google OAuth satisfies external multi-factor authentication
    const must2FA = user.twoFactorEnabled;
    const twoFactorVerified = true;

    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const sessionToken = signSessionToken({
      userId: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
      expiresAt: expiresAt.getTime(),
    });
    const session: StoredSession = {
      id: crypto.randomUUID(),
      userId: user.id,
      token: sessionToken,
      expiresAt,
      twoFactorVerified,
      createdAt: new Date()
    };

    this.sessions.set(sessionToken, session);
    if (!this.sessionsByUser.has(user.id)) {
      this.sessionsByUser.set(user.id, new Set());
    }
    this.sessionsByUser.get(user.id)!.add(sessionToken);

    return {
      success: true,
      sessionToken,
      requiresTwoFactor: must2FA && !twoFactorVerified,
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

  public isSessionAuthorizedForAdmin(sessionToken: string): { authorized: boolean; reason?: string } {
    const validated = this.validateSession(sessionToken);
    if (!validated) {
      return { authorized: false, reason: 'Unauthenticated session' };
    }

    const { user, session } = validated;
    if (requiresTwoFactor(user.role) && !session.twoFactorVerified) {
      return {
        authorized: false,
        reason: 'Mandatory 2FA verification required for administrative roles'
      };
    }

    return { authorized: true };
  }

  public listUsers(options: {
    page?: number;
    pageSize?: number;
    role?: UserRole;
    search?: string;
  } = {}): {
    items: Array<{
      id: string;
      name: string;
      email: string;
      role: UserRole;
      emailVerified: boolean;
      twoFactorEnabled: boolean;
      createdAt: string;
    }>;
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  } {
    const page = Math.max(1, Math.floor(options.page ?? 1));
    const pageSize = Math.min(100, Math.max(1, Math.floor(options.pageSize ?? 20)));
    const q = options.search?.trim().toLowerCase() ?? '';

    const filtered = Array.from(this.users.values())
      .filter((u) => {
        if (options.role && u.role !== options.role) return false;
        if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = (page - 1) * pageSize;
    const items = filtered.slice(start, start + pageSize).map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      emailVerified: u.emailVerified,
      twoFactorEnabled: u.twoFactorEnabled,
      createdAt: u.createdAt.toISOString(),
    }));

    return { items, total, page, pageSize, totalPages };
  }

  public updateUserRole(
    targetUserId: string,
    newRole: UserRole
  ):
    | {
        ok: true;
        previousRole: UserRole;
        user: {
          id: string;
          name: string;
          email: string;
          role: UserRole;
          emailVerified: boolean;
          twoFactorEnabled: boolean;
          createdAt: string;
        };
      }
    | { ok: false; code: 'NOT_FOUND' | 'LAST_SUPER_ADMIN' } {
    const target = this.users.get(targetUserId);
    if (!target) {
      return { ok: false, code: 'NOT_FOUND' };
    }

    if (target.role === 'super_admin' && newRole !== 'super_admin') {
      const superAdminCount = Array.from(this.users.values()).filter(
        (u) => u.role === 'super_admin'
      ).length;
      if (superAdminCount <= 1) {
        return { ok: false, code: 'LAST_SUPER_ADMIN' };
      }
    }

    const previousRole = target.role;
    target.role = newRole;
    this.persistUsers();
    return {
      ok: true,
      previousRole,
      user: {
        id: target.id,
        name: target.name,
        email: target.email,
        role: target.role,
        emailVerified: target.emailVerified,
        twoFactorEnabled: target.twoFactorEnabled,
        createdAt: target.createdAt.toISOString(),
      },
    };
  }

  public getUser(id: string): StoredUser | undefined {
    return this.users.get(id);
  }

  public updateProfile(
    userId: string,
    data: {
      name?: string;
      email?: string;
      mobile?: string;
      about?: string;
      achievements?: string;
      designation?: string;
      institution?: string;
      orcidId?: string;
      googleScholarId?: string;
      websiteUrl?: string;
    }
  ): StoredUser {
    let user = this.users.get(userId);
    if (!user) {
      // Auto-create or initialize user record
      user = {
        id: userId,
        name: data.name || 'Author',
        email: data.email || `${userId}@waims.org`,
        role: 'author',
        emailVerified: true,
        twoFactorEnabled: false,
        createdAt: new Date(),
      };
      this.users.set(userId, user);
      if (user.email) this.usersByEmail.set(user.email.toLowerCase(), userId);
    }

    if (data.name !== undefined) user.name = data.name.trim();
    if (data.email !== undefined && data.email.trim()) {
      const newEmail = data.email.trim().toLowerCase();
      if (newEmail !== user.email) {
        this.usersByEmail.delete(user.email);
        user.email = newEmail;
        this.usersByEmail.set(newEmail, user.id);
      }
    }
    if (data.mobile !== undefined) user.mobile = data.mobile.trim();
    if (data.about !== undefined) user.about = data.about.trim();
    if (data.achievements !== undefined) user.achievements = data.achievements.trim();
    if (data.designation !== undefined) user.designation = data.designation.trim();
    if (data.institution !== undefined) user.institution = data.institution.trim();
    if (data.orcidId !== undefined) user.orcidId = data.orcidId.trim();
    if (data.googleScholarId !== undefined) user.googleScholarId = data.googleScholarId.trim();
    if (data.websiteUrl !== undefined) user.websiteUrl = data.websiteUrl.trim();

    return user;
  }

  public changePassword(
    userId: string,
    currentPassword?: string,
    newPassword?: string
  ): { ok: boolean; error?: string } {
    const user = this.users.get(userId);
    if (!user) return { ok: false, error: 'User not found' };
    if (!newPassword || newPassword.length < 8) {
      return { ok: false, error: 'New password must be at least 8 characters long.' };
    }

    // If user has existing password, verify it
    if (user.passwordHash && currentPassword) {
      if (!verifyPassword(currentPassword, user.passwordHash)) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
    }

    user.passwordHash = hashPassword(newPassword);
    return { ok: true };
  }
}

const g_authEngine = globalThis as unknown as { __waimsAuthEngine?: InMemoryAuthEngine };
export const defaultAuthEngine: InMemoryAuthEngine =
  (g_authEngine.__waimsAuthEngine ??= new InMemoryAuthEngine());
