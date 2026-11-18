import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  AppError,
  CreateWebhookSubscriptionRequestSchema,
  UpdateWebhookSubscriptionRequestSchema,
  type CreateWebhookSubscriptionRequest,
  type PartnerWebhookEventType,
  type PartnerWebhookSubscription,
  type UpdateWebhookSubscriptionRequest,
  type UserRole,
  type WebhookDeliveryAttempt,
  type WebhookDeliveryRecord,
  type WebhookEventEnvelope
} from '@waims/types';
import { defaultAuditStore, type InMemoryAuditStore } from '../audit';

export interface WebhookActor {
  id: string;
  role: UserRole;
}

const SENSITIVE_KEY_PATTERN = /(secret|password|passwd|token|apikey|api_key|privatekey|private_key|authorization|cookie)/i;

const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^\[::1\]$/,
  /^fc00:/i,
  /^fe80:/i,
  /\.local$/i,
  /\.internal$/i
];

/**
 * Validates partner webhook target URLs against SSRF (HTTPS only; blocks loopback & RFC1918/metadata IPs).
 */
export function assertSafeWebhookTargetUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new AppError('Webhook targetUrl must be a valid URL.', 400, 'INVALID_WEBHOOK_URL');
  }

  if (parsed.protocol !== 'https:') {
    throw new AppError('Webhook targetUrl must use HTTPS.', 400, 'HTTPS_REQUIRED');
  }
  if (parsed.username || parsed.password) {
    throw new AppError('Webhook targetUrl must not embed credentials.', 400, 'CREDENTIALS_IN_URL');
  }

  const host = parsed.hostname.toLowerCase();
  if (BLOCKED_HOST_PATTERNS.some((re) => re.test(host))) {
    throw new AppError(
      'Webhook targetUrl cannot point to loopback, private network, or link-local addresses.',
      400,
      'SSRF_BLOCKED'
    );
  }

  return parsed.toString();
}

/**
 * Recursively strips any secret/token/password keys from webhook payloads (OWASP A10).
 */
export function sanitizeWebhookPayload(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sanitizeWebhookPayload);
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) continue;
      clean[key] = sanitizeWebhookPayload(val);
    }
    return clean;
  }
  return value;
}

/**
 * Computes the HMAC-SHA256 `X-WAIMS-Signature` header (`t=<unixSec>,v1=<hex>`).
 */
export function signWaimsWebhookPayload(
  rawBody: string,
  secret: string,
  timestampSec = Math.floor(Date.now() / 1000)
): string {
  const sig = createHmac('sha256', secret)
    .update(`${timestampSec}.${rawBody}`, 'utf8')
    .digest('hex');
  return `t=${timestampSec},v1=${sig}`;
}

/**
 * Documented partner verification helper for `X-WAIMS-Signature`.
 * Uses constant-time timingSafeEqual and enforces replay timestamp tolerance (default 300s).
 */
export function verifyWaimsWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  secret: string,
  options?: { toleranceSec?: number; nowSec?: number }
): { valid: boolean; reason?: string } {
  const parts = Object.fromEntries(
    signatureHeader
      .split(',')
      .map((kv) => kv.trim().split('='))
      .filter((pair): pair is [string, string] => pair.length === 2)
  );
  const ts = Number(parts.t);
  const providedHex = parts.v1;
  if (!Number.isFinite(ts) || !providedHex || providedHex.length !== 64) {
    return { valid: false, reason: 'malformed_header' };
  }

  const nowSec = options?.nowSec ?? Math.floor(Date.now() / 1000);
  const toleranceSec = options?.toleranceSec ?? 300;
  if (Math.abs(nowSec - ts) > toleranceSec) {
    return { valid: false, reason: 'timestamp_out_of_tolerance' };
  }

  const expectedHex = createHmac('sha256', secret)
    .update(`${ts}.${rawBody}`, 'utf8')
    .digest('hex');

  const a = Buffer.from(providedHex, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { valid: false, reason: 'signature_mismatch' };
  }

  return { valid: true };
}

interface StoredSubscription extends PartnerWebhookSubscription {
  secret: string;
}

function toPublicSubscription(sub: StoredSubscription): PartnerWebhookSubscription {
  const { secret: _secret, ...pub } = sub;
  return { ...pub, events: [...pub.events] };
}

function isPlatformAdmin(role: UserRole): boolean {
  return role === 'admin' || role === 'super_admin';
}

/**
 * Partner Webhooks Engine with HMAC-SHA256 Signing, Retries, Dead-Letter Queue & Replay (P7-T05).
 * Starts completely empty (no fabricated subscriptions).
 */
export class PartnerWebhookEngine {
  private subscriptions: Map<string, StoredSubscription> = new Map();
  private deliveries: Map<string, WebhookDeliveryRecord> = new Map();
  private fetchImpl: typeof fetch = fetch;
  private retryDelaysMs: number[] = [0, 50, 150];
  private readonly auditStore: InMemoryAuditStore;

  constructor(auditStore: InMemoryAuditStore = defaultAuditStore) {
    this.auditStore = auditStore;
  }

  public setFetchImpl(fn: typeof fetch): void {
    this.fetchImpl = fn;
  }

  public setRetryDelaysMs(delays: number[]): void {
    this.retryDelaysMs = delays;
  }

  public reset(): void {
    this.subscriptions.clear();
    this.deliveries.clear();
    this.fetchImpl = fetch;
    this.retryDelaysMs = [0, 50, 150];
  }

  private assertOwnerOrAdmin(actor: WebhookActor, ownerId: string): void {
    if (actor.id === ownerId || isPlatformAdmin(actor.role)) return;
    throw new AppError('You do not have permission to access this webhook subscription.', 403, 'FORBIDDEN');
  }

  public createSubscription(
    actor: WebhookActor,
    rawInput: CreateWebhookSubscriptionRequest,
    meta?: { ipAddress?: string }
  ): { subscription: PartnerWebhookSubscription; signingSecret: string } {
    const parsed = CreateWebhookSubscriptionRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues.map((i) => i.message).join('; '), 400, 'VALIDATION_ERROR');
    }

    const input = parsed.data;
    const safeUrl = assertSafeWebhookTargetUrl(input.targetUrl);
    const signingSecret = `whsec_${randomBytes(32).toString('hex')}`;
    const nowIso = new Date().toISOString();

    const stored: StoredSubscription = {
      id: randomUUID(),
      ownerId: actor.id,
      name: input.name,
      targetUrl: safeUrl,
      events: Array.from(new Set(input.events)),
      secret: signingSecret,
      secretPreview: `${signingSecret.slice(0, 12)}...${signingSecret.slice(-4)}`,
      isActive: true,
      maxRetries: input.maxRetries,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    this.subscriptions.set(stored.id, stored);

    this.auditStore.append({
      actorId: actor.id,
      action: 'webhook_subscription_created',
      entityType: 'webhook_subscription',
      entityId: stored.id,
      metadata: { targetUrl: stored.targetUrl, events: stored.events },
      ipAddress: meta?.ipAddress
    });

    return {
      subscription: toPublicSubscription(stored),
      signingSecret
    };
  }

  public listSubscriptions(actor: WebhookActor): PartnerWebhookSubscription[] {
    return Array.from(this.subscriptions.values())
      .filter((s) => isPlatformAdmin(actor.role) || s.ownerId === actor.id)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map(toPublicSubscription);
  }

  public getSubscription(actor: WebhookActor, id: string): PartnerWebhookSubscription {
    const sub = this.subscriptions.get(id);
    if (!sub) {
      throw new AppError(`Webhook subscription '${id}' not found.`, 404, 'WEBHOOK_NOT_FOUND');
    }
    this.assertOwnerOrAdmin(actor, sub.ownerId);
    return toPublicSubscription(sub);
  }

  public updateSubscription(
    actor: WebhookActor,
    id: string,
    rawInput: UpdateWebhookSubscriptionRequest
  ): PartnerWebhookSubscription {
    const sub = this.subscriptions.get(id);
    if (!sub) {
      throw new AppError(`Webhook subscription '${id}' not found.`, 404, 'WEBHOOK_NOT_FOUND');
    }
    this.assertOwnerOrAdmin(actor, sub.ownerId);

    const parsed = UpdateWebhookSubscriptionRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues.map((i) => i.message).join('; '), 400, 'VALIDATION_ERROR');
    }

    const input = parsed.data;
    if (input.name !== undefined) sub.name = input.name;
    if (input.targetUrl !== undefined) sub.targetUrl = assertSafeWebhookTargetUrl(input.targetUrl);
    if (input.events !== undefined) sub.events = Array.from(new Set(input.events));
    if (input.isActive !== undefined) sub.isActive = input.isActive;
    sub.updatedAt = new Date().toISOString();

    return toPublicSubscription(sub);
  }

  public deleteSubscription(actor: WebhookActor, id: string, meta?: { ipAddress?: string }): void {
    const sub = this.subscriptions.get(id);
    if (!sub) {
      throw new AppError(`Webhook subscription '${id}' not found.`, 404, 'WEBHOOK_NOT_FOUND');
    }
    this.assertOwnerOrAdmin(actor, sub.ownerId);
    this.subscriptions.delete(id);

    this.auditStore.append({
      actorId: actor.id,
      action: 'webhook_subscription_deleted',
      entityType: 'webhook_subscription',
      entityId: id,
      ipAddress: meta?.ipAddress
    });
  }

  private async executeDelivery(
    sub: StoredSubscription,
    delivery: WebhookDeliveryRecord
  ): Promise<WebhookDeliveryRecord> {
    const rawBody = JSON.stringify(delivery.envelope);
    const maxAttempts = Math.max(1, sub.maxRetries);

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const delay = this.retryDelaysMs[attempt - 1] ?? 0;
      if (attempt > 1 && delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }

      const timestampSec = Math.floor(Date.now() / 1000);
      const signature = signWaimsWebhookPayload(rawBody, sub.secret, timestampSec);
      const attemptedAt = new Date().toISOString();

      try {
        const res = await this.fetchImpl(sub.targetUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-WAIMS-Event': delivery.event,
            'X-WAIMS-Delivery': delivery.id,
            'X-WAIMS-Signature': signature
          },
          body: rawBody,
          signal: AbortSignal.timeout(5_000)
        });

        const entry: WebhookDeliveryAttempt = {
          attempt: delivery.attempts.length + 1,
          attemptedAt,
          httpStatus: res.status,
          succeeded: res.ok,
          errorCode: res.ok ? undefined : `HTTP_${res.status}`
        };
        delivery.attempts.push(entry);
        delivery.lastHttpStatus = res.status;

        if (res.ok) {
          delivery.status = 'delivered';
          delivery.deliveredAt = attemptedAt;
          return structuredClone(delivery);
        }
        delivery.status = 'retrying';
      } catch {
        delivery.attempts.push({
          attempt: delivery.attempts.length + 1,
          attemptedAt,
          httpStatus: null,
          succeeded: false,
          errorCode: 'NETWORK_ERROR'
        });
        delivery.lastHttpStatus = null;
        delivery.status = 'retrying';
      }
    }

    delivery.status = 'dead_letter';
    delivery.deadLetteredAt = new Date().toISOString();
    return structuredClone(delivery);
  }

  /**
   * Emits a WAIMS domain event to all active subscribed partner endpoints with HMAC signing & retries.
   */
  public async dispatchEvent(
    event: PartnerWebhookEventType,
    data: Record<string, unknown>
  ): Promise<WebhookDeliveryRecord[]> {
    const sanitizedData = sanitizeWebhookPayload(data) as Record<string, unknown>;
    const targets = Array.from(this.subscriptions.values()).filter(
      (s) => s.isActive && s.events.includes(event)
    );

    const results: WebhookDeliveryRecord[] = [];
    for (const sub of targets) {
      const nowIso = new Date().toISOString();
      const deliveryId = randomUUID();
      const envelope: WebhookEventEnvelope = {
        id: deliveryId,
        event,
        apiVersion: '2026-11',
        createdAt: nowIso,
        data: sanitizedData
      };

      const delivery: WebhookDeliveryRecord = {
        id: deliveryId,
        subscriptionId: sub.id,
        ownerId: sub.ownerId,
        event,
        targetUrl: sub.targetUrl,
        envelope,
        status: 'pending',
        attempts: [],
        lastHttpStatus: null,
        createdAt: nowIso,
        deliveredAt: null,
        deadLetteredAt: null
      };

      this.deliveries.set(delivery.id, delivery);
      const outcome = await this.executeDelivery(sub, delivery);
      results.push(outcome);
    }

    return results;
  }

  public listDeliveries(
    actor: WebhookActor,
    subscriptionId: string,
    filter?: { status?: WebhookDeliveryRecord['status'] }
  ): WebhookDeliveryRecord[] {
    const sub = this.subscriptions.get(subscriptionId);
    if (!sub) {
      throw new AppError(`Webhook subscription '${subscriptionId}' not found.`, 404, 'WEBHOOK_NOT_FOUND');
    }
    this.assertOwnerOrAdmin(actor, sub.ownerId);

    return Array.from(this.deliveries.values())
      .filter(
        (d) =>
          d.subscriptionId === subscriptionId &&
          (!filter?.status || d.status === filter.status)
      )
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((d) => structuredClone(d));
  }

  public async replayDelivery(
    actor: WebhookActor,
    subscriptionId: string,
    deliveryId: string,
    meta?: { ipAddress?: string }
  ): Promise<WebhookDeliveryRecord> {
    const sub = this.subscriptions.get(subscriptionId);
    if (!sub) {
      throw new AppError(`Webhook subscription '${subscriptionId}' not found.`, 404, 'WEBHOOK_NOT_FOUND');
    }
    this.assertOwnerOrAdmin(actor, sub.ownerId);

    const delivery = this.deliveries.get(deliveryId);
    if (!delivery || delivery.subscriptionId !== subscriptionId) {
      throw new AppError(`Delivery '${deliveryId}' not found for this subscription.`, 404, 'DELIVERY_NOT_FOUND');
    }

    this.auditStore.append({
      actorId: actor.id,
      action: 'webhook_delivery_replayed',
      entityType: 'webhook_delivery',
      entityId: deliveryId,
      metadata: { subscriptionId },
      ipAddress: meta?.ipAddress
    });

    return this.executeDelivery(sub, delivery);
  }
}

export const defaultWebhookEngine = new PartnerWebhookEngine();
