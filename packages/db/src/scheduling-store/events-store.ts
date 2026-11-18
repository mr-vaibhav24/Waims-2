import crypto from 'node:crypto';
import {
  CreateEventCategorySchema,
  CreatePublicEventSchema,
  UpdatePublicEventSchema,
  type CreateEventCategoryInput,
  type CreatePublicEventInput,
  type PublicEventCategory,
  type PublicEventRecord,
  type UpdatePublicEventInput,
} from '@waims/types';

export class SchedulingStoreError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'SchedulingStoreError';
    this.code = code;
    this.status = status;
  }
}

function slugifyCategory(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120) || 'category';
}

export class PublicEventStore {
  private readonly eventsBySlug = new Map<string, PublicEventRecord>();

  public listPublicUpcoming(now: Date = new Date()): PublicEventRecord[] {
    const nowMs = now.getTime();
    return Array.from(this.eventsBySlug.values())
      .filter((ev) => ev.status === 'published' && Date.parse(ev.endsAt) >= nowMs)
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  }

  public listAllForStaff(): PublicEventRecord[] {
    return Array.from(this.eventsBySlug.values()).sort(
      (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)
    );
  }

  public getBySlug(slug: string, isStaff: boolean): PublicEventRecord | null {
    const ev = this.eventsBySlug.get(slug.trim().toLowerCase());
    if (!ev) return null;
    if (!isStaff && ev.status !== 'published') return null;
    return ev;
  }

  public create(input: CreatePublicEventInput, actorId: string): PublicEventRecord {
    const parsed = CreatePublicEventSchema.parse(input);
    if (Date.parse(parsed.endsAt) <= Date.parse(parsed.startsAt)) {
      throw new SchedulingStoreError('INVALID_WINDOW', 'Event end time must be after start time', 400);
    }
    if (this.eventsBySlug.has(parsed.slug)) {
      throw new SchedulingStoreError('SLUG_EXISTS', 'An event with this slug already exists', 409);
    }

    const now = new Date().toISOString();
    const record: PublicEventRecord = {
      id: crypto.randomUUID(),
      slug: parsed.slug,
      title: parsed.title,
      summary: parsed.summary,
      description: parsed.description,
      format: parsed.format,
      status: parsed.status,
      startsAt: parsed.startsAt,
      endsAt: parsed.endsAt,
      timezone: parsed.timezone,
      locationName: parsed.locationName ?? null,
      locationUrl: parsed.locationUrl ?? null,
      registrationUrl: parsed.registrationUrl ?? null,
      organizerName: parsed.organizerName,
      categories: [],
      createdBy: actorId,
      createdAt: now,
      updatedAt: now,
    };
    this.eventsBySlug.set(record.slug, record);
    return record;
  }

  public updateBySlug(slug: string, patch: UpdatePublicEventInput): PublicEventRecord | null {
    const key = slug.trim().toLowerCase();
    const existing = this.eventsBySlug.get(key);
    if (!existing) return null;

    const parsed = UpdatePublicEventSchema.parse(patch);
    const nextStart = parsed.startsAt ?? existing.startsAt;
    const nextEnd = parsed.endsAt ?? existing.endsAt;
    if (Date.parse(nextEnd) <= Date.parse(nextStart)) {
      throw new SchedulingStoreError('INVALID_WINDOW', 'Event end time must be after start time', 400);
    }

    const updated: PublicEventRecord = {
      ...existing,
      title: parsed.title ?? existing.title,
      summary: parsed.summary ?? existing.summary,
      description: parsed.description ?? existing.description,
      format: parsed.format ?? existing.format,
      status: parsed.status ?? existing.status,
      startsAt: nextStart,
      endsAt: nextEnd,
      timezone: parsed.timezone ?? existing.timezone,
      locationName: parsed.locationName !== undefined ? parsed.locationName : existing.locationName,
      locationUrl: parsed.locationUrl !== undefined ? parsed.locationUrl : existing.locationUrl,
      registrationUrl:
        parsed.registrationUrl !== undefined ? parsed.registrationUrl : existing.registrationUrl,
      organizerName: parsed.organizerName ?? existing.organizerName,
      updatedAt: new Date().toISOString(),
    };
    this.eventsBySlug.set(key, updated);
    return updated;
  }

  public publishBySlug(slug: string): PublicEventRecord | null {
    const key = slug.trim().toLowerCase();
    const existing = this.eventsBySlug.get(key);
    if (!existing) return null;
    if (existing.status === 'closed') {
      throw new SchedulingStoreError('EVENT_CLOSED', 'Cannot publish a closed event', 409);
    }
    const updated: PublicEventRecord = {
      ...existing,
      status: 'published',
      updatedAt: new Date().toISOString(),
    };
    this.eventsBySlug.set(key, updated);
    return updated;
  }

  public closeBySlug(slug: string): PublicEventRecord | null {
    const key = slug.trim().toLowerCase();
    const existing = this.eventsBySlug.get(key);
    if (!existing) return null;
    const updated: PublicEventRecord = {
      ...existing,
      status: 'closed',
      updatedAt: new Date().toISOString(),
    };
    this.eventsBySlug.set(key, updated);
    return updated;
  }

  public listCategories(slug: string, isStaff: boolean): PublicEventCategory[] | null {
    const ev = this.getBySlug(slug, isStaff);
    if (!ev) return null;
    return [...ev.categories];
  }

  public addCategory(slug: string, input: CreateEventCategoryInput): PublicEventCategory | null {
    const key = slug.trim().toLowerCase();
    const existing = this.eventsBySlug.get(key);
    if (!existing) return null;

    const parsed = CreateEventCategorySchema.parse(input);
    const catSlug = parsed.slug ?? slugifyCategory(parsed.name);
    if (existing.categories.some((c) => c.slug === catSlug)) {
      throw new SchedulingStoreError(
        'CATEGORY_EXISTS',
        'A category with this slug already exists on this event',
        409
      );
    }

    const category: PublicEventCategory = {
      id: crypto.randomUUID(),
      name: parsed.name,
      slug: catSlug,
      description: parsed.description ?? null,
      minQrateGrade: parsed.minQrateGrade ?? null,
      maxNominees: parsed.maxNominees ?? null,
      createdAt: new Date().toISOString(),
    };
    const updated: PublicEventRecord = {
      ...existing,
      categories: [...existing.categories, category],
      updatedAt: new Date().toISOString(),
    };
    this.eventsBySlug.set(key, updated);
    return category;
  }

  public clear(): void {
    this.eventsBySlug.clear();
  }
}

const g_events = globalThis as unknown as { __waimsPublicEventStore?: PublicEventStore };
export const defaultPublicEventStore: PublicEventStore =
  (g_events.__waimsPublicEventStore ??= new PublicEventStore());
