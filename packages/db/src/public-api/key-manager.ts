import crypto from 'node:crypto';
import {
  API_KEY_TIER_LIMITS,
  type ApiKeyEnvironment,
  type ApiKeyScope,
  type ApiKeyStatus,
  type ApiKeySummary,
  type ApiKeyTier,
  type ApiKeyVerificationResult,
  AppError,
  CreateApiKeyRequestSchema,
  type CreateApiKeyRequest,
  type CreateApiKeyResponse,
  SlidingWindowRateLimiter,
  type UserContext,
  can
} from '@waims/types';
import { defaultAuditStore, type InMemoryAuditStore } from '../audit';

export const API_KEY_FORMAT_REGEX = /^waims_(live|test)_[0-9a-f]{64}$/;

export interface StoredApiKeyRecord {
  id: string;
  ownerId: string;
  institutionId: string | null;
  name: string;
  keyPrefix: string;
  keyHash: string;
  lastFour: string;
  environment: ApiKeyEnvironment;
  scopes: ApiKeyScope[];
  tier: ApiKeyTier;
  rateLimitPerMinute: number;
  status: ApiKeyStatus;
  requestCount: number;
  lastUsedAt: Date | null;
  lastUsedIp: string | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  revokedBy: string | null;
  revokeReason: string | null;
  createdAt: Date;
}

export interface ApiKeyUsageEntry {
  endpoint: string;
  method: string;
  statusCode: number;
  latencyMs: number;
  ipAddress?: string;
  timestamp: string;
}

export interface ApiKeyUsageStats {
  apiKeyId: string;
  totalRequests: number;
  lastUsedAt: string | null;
  rateLimitPerMinute: number;
  recentCalls: ApiKeyUsageEntry[];
  statusBreakdown: Record<string, number>;
}

/**
 * Generate a 256-bit cryptographically secure WAIMS API key.
 * Format: waims_<live|test>_<64 hex chars>
 */
export function generateRawApiKey(environment: ApiKeyEnvironment = 'live'): {
  plaintextKey: string;
  keyPrefix: string;
  lastFour: string;
} {
  const randomHex = crypto.randomBytes(32).toString('hex');
  const plaintextKey = `waims_${environment}_${randomHex}`;
  const keyPrefix = plaintextKey.slice(0, `waims_${environment}_`.length + 8);
  const lastFour = randomHex.slice(-4);
  return { plaintextKey, keyPrefix, lastFour };
}

/**
 * Per-process ephemeral CSPRNG pepper used ONLY in local development/test
 * when WAIMS_API_KEY_PEPPER is unset. Production MUST configure WAIMS_API_KEY_PEPPER (32+ chars).
 */
let devEphemeralPepper: string | null = null;

export function resolveApiKeyPepper(explicitPepper?: string): string {
  if (explicitPepper !== undefined) {
    const trimmed = explicitPepper.trim();
    if (!trimmed) {
      throw new AppError('API key pepper must not be empty.', 500, 'INVALID_PEPPER_CONFIG', false);
    }
    return trimmed;
  }

  const envPepper = process.env.WAIMS_API_KEY_PEPPER?.trim();
  if (envPepper) {
    if (process.env.NODE_ENV === 'production' && envPepper.length < 32) {
      throw new AppError(
        'WAIMS_API_KEY_PEPPER must be at least 32 characters in production.',
        500,
        'INVALID_PEPPER_CONFIG',
        false
      );
    }
    return envPepper;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new AppError(
      'WAIMS_API_KEY_PEPPER environment variable (32+ chars) is required in production.',
      500,
      'MISSING_PEPPER_CONFIG',
      false
    );
  }

  if (!devEphemeralPepper) {
    devEphemeralPepper = crypto.randomBytes(32).toString('hex');
  }
  return devEphemeralPepper;
}

/**
 * Cryptographically hash an API key using HMAC-SHA256.
 * Plaintext keys are NEVER stored in the database.
 */
export function hashApiKey(rawKey: string, pepper?: string): string {
  const secretPepper = resolveApiKeyPepper(pepper);
  return crypto.createHmac('sha256', secretPepper).update(rawKey, 'utf8').digest('hex');
}

/**
 * Constant-time verification of a plaintext API key against a stored hex digest.
 */
export function verifyApiKeyHash(rawKey: string, storedHash: string, pepper?: string): boolean {
  // Resolve pepper outside try/catch so production misconfiguration fails loudly instead of silently returning false
  const secretPepper = resolveApiKeyPepper(pepper);
  try {
    const computed = Buffer.from(hashApiKey(rawKey, secretPepper), 'hex');
    const expected = Buffer.from(storedHash, 'hex');
    if (computed.length !== expected.length || computed.length === 0) {
      return false;
    }
    return crypto.timingSafeEqual(computed, expected);
  } catch {
    return false;
  }
}

export function maskApiKey(keyPrefix: string, lastFour: string): string {
  return `${keyPrefix}...${lastFour}`;
}

function toSummary(record: StoredApiKeyRecord): ApiKeySummary {
  return {
    id: record.id,
    ownerId: record.ownerId,
    institutionId: record.institutionId,
    name: record.name,
    keyPrefix: record.keyPrefix,
    lastFour: record.lastFour,
    environment: record.environment,
    scopes: [...record.scopes],
    tier: record.tier,
    rateLimitPerMinute: record.rateLimitPerMinute,
    status: record.status,
    requestCount: record.requestCount,
    lastUsedAt: record.lastUsedAt ? record.lastUsedAt.toISOString() : null,
    expiresAt: record.expiresAt ? record.expiresAt.toISOString() : null,
    revokedAt: record.revokedAt ? record.revokedAt.toISOString() : null,
    revokeReason: record.revokeReason,
    createdAt: record.createdAt.toISOString()
  };
}

export interface ApiKeyManagerOptions {
  pepper?: string;
  auditStore?: InMemoryAuditStore;
  rateLimitWindowMs?: number;
}

/**
 * WAIMS 2.0 Public REST API Key Manager (P7-T04-S2)
 * Handles RBAC-governed key creation, SHA-256 HMAC hashing, constant-time verification,
 * per-key sliding-window rate limiting, atomic rotation, revocation, and audit logging.
 */
export class ApiKeyManager {
  private records: Map<string, StoredApiKeyRecord> = new Map();
  private prefixIndex: Map<string, Set<string>> = new Map();
  private limiters: Map<string, SlidingWindowRateLimiter> = new Map();
  private usageLogs: Map<string, ApiKeyUsageEntry[]> = new Map();
  private readonly pepper?: string;
  private readonly auditStore: InMemoryAuditStore;
  private readonly rateLimitWindowMs: number;

  constructor(options: ApiKeyManagerOptions = {}) {
    this.pepper = options.pepper;
    this.auditStore = options.auditStore ?? defaultAuditStore;
    this.rateLimitWindowMs = options.rateLimitWindowMs ?? 60_000;
  }

  /**
   * Create a new API key. Plaintext is returned ONCE and never stored.
   */
  public createKey(
    actor: UserContext | null | undefined,
    rawInput: CreateApiKeyRequest,
    meta?: { ipAddress?: string; userAgent?: string }
  ): CreateApiKeyResponse {
    if (!actor) {
      throw new AppError('Authentication required to create API keys.', 401, 'UNAUTHORIZED');
    }

    if (!can(actor, 'api_keys.manage.own')) {
      throw new AppError(
        `Role '${actor.role}' is not permitted to create Public API keys.`,
        403,
        'FORBIDDEN'
      );
    }

    const parsed = CreateApiKeyRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues.map((i) => i.message).join('; '),
        400,
        'VALIDATION_ERROR'
      );
    }

    const input = parsed.data;
    const isAdmin = can(actor, 'api_keys.manage.any');

    // Enforce tier elevation rules: only admins/super_admins can mint enterprise keys
    if (input.tier === 'enterprise' && !isAdmin) {
      throw new AppError(
        'Only platform administrators may provision enterprise-tier API keys.',
        403,
        'FORBIDDEN_TIER'
      );
    }

    if (
      input.tier === 'institution' &&
      !isAdmin &&
      actor.role !== 'institution_admin'
    ) {
      throw new AppError(
        'Institution-tier API keys require an institution_admin or admin role.',
        403,
        'FORBIDDEN_TIER'
      );
    }

    const tierConfig = API_KEY_TIER_LIMITS[input.tier];

    // Enforce active key count cap per user (admins bypass cap)
    if (!isAdmin) {
      const activeOwned = Array.from(this.records.values()).filter(
        (r) => r.ownerId === actor.id && r.status === 'active'
      ).length;
      if (activeOwned >= tierConfig.maxKeysPerUser) {
        throw new AppError(
          `Active API key limit reached (${tierConfig.maxKeysPerUser} keys for ${input.tier} tier). Revoke an unused key first.`,
          400,
          'KEY_QUOTA_EXCEEDED'
        );
      }
    }

    // Non-admins cannot exceed their tier's default rate limit
    const requestedRate = input.rateLimitPerMinute ?? tierConfig.rateLimitPerMinute;
    if (!isAdmin && requestedRate > tierConfig.rateLimitPerMinute) {
      throw new AppError(
        `Requested rate limit (${requestedRate}/min) exceeds ${input.tier} tier maximum (${tierConfig.rateLimitPerMinute}/min).`,
        403,
        'RATE_LIMIT_CAP_EXCEEDED'
      );
    }

    const { plaintextKey, keyPrefix, lastFour } = generateRawApiKey(input.environment);
    const keyHash = hashApiKey(plaintextKey, this.pepper);
    const now = new Date();
    const expiresAt =
      input.expiresInDays != null
        ? new Date(now.getTime() + input.expiresInDays * 24 * 60 * 60 * 1000)
        : null;

    const record: StoredApiKeyRecord = {
      id: crypto.randomUUID(),
      ownerId: actor.id,
      institutionId: actor.institutionId ?? null,
      name: input.name,
      keyPrefix,
      keyHash,
      lastFour,
      environment: input.environment,
      scopes: input.scopes,
      tier: input.tier,
      rateLimitPerMinute: requestedRate,
      status: 'active',
      requestCount: 0,
      lastUsedAt: null,
      lastUsedIp: null,
      expiresAt,
      revokedAt: null,
      revokedBy: null,
      revokeReason: null,
      createdAt: now
    };

    this.insertRecord(record);

    this.auditStore.append({
      actorId: actor.id,
      action: 'api_key_created',
      entityType: 'api_key',
      entityId: record.id,
      metadata: {
        name: record.name,
        keyPrefix: record.keyPrefix,
        environment: record.environment,
        tier: record.tier,
        scopes: record.scopes,
        rateLimitPerMinute: record.rateLimitPerMinute
      },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent
    });

    return {
      apiKey: toSummary(record),
      plaintextKey,
      warning:
        'Store this API key securely now. For your security, the full key cannot be retrieved again after this response.'
    };
  }

  /**
   * Authenticate, authorize (scope check), and rate-limit an incoming API key.
   */
  public verifyKey(
    rawKey: string | null | undefined,
    options?: {
      requiredScope?: ApiKeyScope;
      ipAddress?: string;
      now?: number;
    }
  ): ApiKeyVerificationResult {
    if (!rawKey || !rawKey.trim()) {
      return {
        valid: false,
        errorCode: 'API_KEY_MISSING',
        errorMessage: 'Missing API key. Supply via X-API-Key header or Authorization: Bearer <key>.',
        httpStatus: 401
      };
    }

    const trimmed = rawKey.trim();
    if (!API_KEY_FORMAT_REGEX.test(trimmed)) {
      return {
        valid: false,
        errorCode: 'API_KEY_MALFORMED',
        errorMessage: 'Malformed API key format. Expected waims_<live|test>_<64-hex>.',
        httpStatus: 401
      };
    }

    const envSegment = trimmed.startsWith('waims_test_') ? 'waims_test_' : 'waims_live_';
    const prefix = trimmed.slice(0, envSegment.length + 8);
    const candidateIds = this.prefixIndex.get(prefix);

    let matched: StoredApiKeyRecord | undefined;
    if (candidateIds) {
      for (const id of candidateIds) {
        const candidate = this.records.get(id);
        if (candidate && verifyApiKeyHash(trimmed, candidate.keyHash, this.pepper)) {
          matched = candidate;
          break;
        }
      }
    }

    if (!matched) {
      return {
        valid: false,
        errorCode: 'API_KEY_INVALID',
        errorMessage: 'Invalid API key.',
        httpStatus: 401
      };
    }

    if (matched.status === 'revoked') {
      return {
        valid: false,
        errorCode: 'API_KEY_REVOKED',
        errorMessage: 'This API key has been revoked.',
        httpStatus: 401
      };
    }

    const nowMs = options?.now ?? Date.now();
    if (matched.expiresAt && matched.expiresAt.getTime() <= nowMs) {
      matched.status = 'expired';
      return {
        valid: false,
        errorCode: 'API_KEY_EXPIRED',
        errorMessage: 'This API key has expired. Rotate or generate a new key.',
        httpStatus: 401
      };
    }

    // Scope check (deny-by-default)
    if (options?.requiredScope && !matched.scopes.includes(options.requiredScope)) {
      return {
        valid: false,
        apiKey: toSummary(matched),
        errorCode: 'INSUFFICIENT_SCOPE',
        errorMessage: `API key lacks required scope '${options.requiredScope}'.`,
        httpStatus: 403
      };
    }

    // Per-key sliding-window rate limit check
    const limiter = this.getOrCreateLimiter(matched);
    const rl = limiter.check(matched.id, nowMs);
    const rateLimit = {
      limit: matched.rateLimitPerMinute,
      remaining: rl.remaining,
      resetInSeconds: Math.max(1, Math.ceil(rl.resetMs / 1000))
    };

    if (!rl.allowed) {
      return {
        valid: false,
        apiKey: toSummary(matched),
        rateLimit,
        errorCode: 'RATE_LIMIT_EXCEEDED',
        errorMessage: `Rate limit exceeded (${matched.rateLimitPerMinute} requests/min). Retry after ${rateLimit.resetInSeconds}s.`,
        httpStatus: 429
      };
    }

    // Update usage counters
    matched.requestCount += 1;
    matched.lastUsedAt = new Date(nowMs);
    if (options?.ipAddress) {
      matched.lastUsedIp = options.ipAddress;
    }

    return {
      valid: true,
      apiKey: toSummary(matched),
      rateLimit
    };
  }

  /**
   * Record endpoint usage telemetry for an authenticated key.
   */
  public recordUsage(
    apiKeyId: string,
    entry: Omit<ApiKeyUsageEntry, 'timestamp'>
  ): void {
    const existing = this.usageLogs.get(apiKeyId) ?? [];
    existing.push({
      ...entry,
      timestamp: new Date().toISOString()
    });
    // Keep last 500 calls in memory per key
    if (existing.length > 500) {
      existing.splice(0, existing.length - 500);
    }
    this.usageLogs.set(apiKeyId, existing);
  }

  /**
   * List API keys visible to the actor (own keys for users; all keys for admins).
   */
  public listKeys(
    actor: UserContext | null | undefined,
    filter?: { ownerId?: string; status?: ApiKeyStatus }
  ): ApiKeySummary[] {
    if (!actor) {
      throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
    }

    const canManageAny = can(actor, 'api_keys.manage.any');
    const canManageOwn = can(actor, 'api_keys.manage.own');
    if (!canManageOwn && !canManageAny) {
      throw new AppError(
        `Role '${actor.role}' cannot access API keys.`,
        403,
        'FORBIDDEN'
      );
    }

    const nowMs = Date.now();
    const results: ApiKeySummary[] = [];

    for (const record of this.records.values()) {
      // Auto-sync expiration state on read
      if (record.status === 'active' && record.expiresAt && record.expiresAt.getTime() <= nowMs) {
        record.status = 'expired';
      }

      if (!canManageAny && record.ownerId !== actor.id) {
        continue;
      }
      if (filter?.ownerId && record.ownerId !== filter.ownerId) {
        continue;
      }
      if (filter?.status && record.status !== filter.status) {
        continue;
      }

      results.push(toSummary(record));
    }

    return results.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  /**
   * Retrieve a single API key summary with strict ownership/RBAC enforcement.
   */
  public getKeyById(actor: UserContext | null | undefined, keyId: string): ApiKeySummary {
    const record = this.requireAuthorizedRecord(actor, keyId);
    return toSummary(record);
  }

  /**
   * Retrieve usage statistics for a key (ownership/RBAC enforced).
   */
  public getUsageStats(actor: UserContext | null | undefined, keyId: string): ApiKeyUsageStats {
    const record = this.requireAuthorizedRecord(actor, keyId);
    const logs = this.usageLogs.get(keyId) ?? [];
    const statusBreakdown: Record<string, number> = {};
    for (const entry of logs) {
      const bucket = `${Math.floor(entry.statusCode / 100)}xx`;
      statusBreakdown[bucket] = (statusBreakdown[bucket] ?? 0) + 1;
    }
    return {
      apiKeyId: record.id,
      totalRequests: record.requestCount,
      lastUsedAt: record.lastUsedAt ? record.lastUsedAt.toISOString() : null,
      rateLimitPerMinute: record.rateLimitPerMinute,
      recentCalls: logs.slice(-25).reverse(),
      statusBreakdown
    };
  }

  /**
   * Revoke an API key immediately. Revoked keys fail authentication on the next request.
   */
  public revokeKey(
    actor: UserContext | null | undefined,
    keyId: string,
    reason?: string,
    meta?: { ipAddress?: string; userAgent?: string }
  ): ApiKeySummary {
    const record = this.requireAuthorizedRecord(actor, keyId);

    if (record.status === 'revoked') {
      return toSummary(record);
    }

    record.status = 'revoked';
    record.revokedAt = new Date();
    record.revokedBy = actor!.id;
    record.revokeReason = reason?.trim() || 'Revoked by user';

    this.auditStore.append({
      actorId: actor!.id,
      action: 'api_key_revoked',
      entityType: 'api_key',
      entityId: record.id,
      metadata: {
        name: record.name,
        keyPrefix: record.keyPrefix,
        reason: record.revokeReason
      },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent
    });

    return toSummary(record);
  }

  /**
   * Atomically rotate an API key: provisions a replacement with identical scopes/tier
   * and immediately revokes the previous key.
   */
  public rotateKey(
    actor: UserContext | null | undefined,
    keyId: string,
    meta?: { ipAddress?: string; userAgent?: string }
  ): CreateApiKeyResponse & { rotatedFromKeyId: string } {
    const existing = this.requireAuthorizedRecord(actor, keyId);
    if (existing.status === 'revoked') {
      throw new AppError('Cannot rotate an already revoked API key.', 400, 'KEY_ALREADY_REVOKED');
    }

    const { plaintextKey, keyPrefix, lastFour } = generateRawApiKey(existing.environment);
    const keyHash = hashApiKey(plaintextKey, this.pepper);
    const now = new Date();

    // Preserve remaining expiration window if original had an expiry
    let nextExpiresAt: Date | null = null;
    if (existing.expiresAt) {
      const originalLifetimeMs = existing.expiresAt.getTime() - existing.createdAt.getTime();
      if (originalLifetimeMs > 0) {
        nextExpiresAt = new Date(now.getTime() + originalLifetimeMs);
      }
    }

    const replacement: StoredApiKeyRecord = {
      id: crypto.randomUUID(),
      ownerId: existing.ownerId,
      institutionId: existing.institutionId,
      name: existing.name,
      keyPrefix,
      keyHash,
      lastFour,
      environment: existing.environment,
      scopes: [...existing.scopes],
      tier: existing.tier,
      rateLimitPerMinute: existing.rateLimitPerMinute,
      status: 'active',
      requestCount: 0,
      lastUsedAt: null,
      lastUsedIp: null,
      expiresAt: nextExpiresAt,
      revokedAt: null,
      revokedBy: null,
      revokeReason: null,
      createdAt: now
    };

    // Revoke previous key immediately
    existing.status = 'revoked';
    existing.revokedAt = now;
    existing.revokedBy = actor!.id;
    existing.revokeReason = `Rotated to ${replacement.id}`;

    this.insertRecord(replacement);

    this.auditStore.append({
      actorId: actor!.id,
      action: 'api_key_rotated',
      entityType: 'api_key',
      entityId: replacement.id,
      metadata: {
        previousKeyId: existing.id,
        previousPrefix: existing.keyPrefix,
        newPrefix: replacement.keyPrefix,
        name: replacement.name
      },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent
    });

    return {
      rotatedFromKeyId: existing.id,
      apiKey: toSummary(replacement),
      plaintextKey,
      warning:
        'Your previous API key has been revoked immediately. Store this replacement key securely now — it will not be shown again.'
    };
  }

  /**
   * Internal helper strictly for inspecting stored hashes in security tests.
   */
  public _getStoredRecordForTesting(keyId: string): StoredApiKeyRecord | undefined {
    return this.records.get(keyId);
  }

  private requireAuthorizedRecord(
    actor: UserContext | null | undefined,
    keyId: string
  ): StoredApiKeyRecord {
    if (!actor) {
      throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
    }

    const record = this.records.get(keyId);
    if (!record) {
      throw new AppError('API key not found.', 404, 'API_KEY_NOT_FOUND');
    }

    const allowed =
      can(actor, 'api_keys.manage.any') ||
      can(actor, 'api_keys.manage.own', { ownerId: record.ownerId });

    if (!allowed) {
      throw new AppError(
        'Forbidden: You do not have permission to access or modify this API key.',
        403,
        'FORBIDDEN'
      );
    }

    return record;
  }

  private insertRecord(record: StoredApiKeyRecord): void {
    this.records.set(record.id, record);
    let bucket = this.prefixIndex.get(record.keyPrefix);
    if (!bucket) {
      bucket = new Set<string>();
      this.prefixIndex.set(record.keyPrefix, bucket);
    }
    bucket.add(record.id);
  }

  private getOrCreateLimiter(record: StoredApiKeyRecord): SlidingWindowRateLimiter {
    let limiter = this.limiters.get(record.id);
    if (!limiter) {
      limiter = new SlidingWindowRateLimiter({
        windowMs: this.rateLimitWindowMs,
        maxRequests: record.rateLimitPerMinute
      });
      this.limiters.set(record.id, limiter);
    }
    return limiter;
  }
}

export const defaultApiKeyManager = new ApiKeyManager();
