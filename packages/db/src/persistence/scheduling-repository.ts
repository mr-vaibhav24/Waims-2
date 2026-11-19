import { eq, desc } from 'drizzle-orm';
import type { BookingRecord, PublicEventRecord, PublicEventCategory } from '@waims/types';
import { createDbClient, type DbClient } from '../index';
import { schedulingBookings, publicEvents, publicEventCategories } from '../schema/lane-b-stores';

export interface SchedulingPersistenceDriver {
  saveBooking(booking: BookingRecord): Promise<BookingRecord>;
  getBooking(id: string): Promise<BookingRecord | null>;
  listBookingsByHost(hostId: string): Promise<BookingRecord[]>;
  saveEvent(event: PublicEventRecord): Promise<PublicEventRecord>;
  getEventBySlug(slug: string): Promise<PublicEventRecord | null>;
  listEvents(): Promise<PublicEventRecord[]>;
  saveCategory(cat: PublicEventCategory): Promise<PublicEventCategory>;
  listCategories(): Promise<PublicEventCategory[]>;
}

export class DrizzleSchedulingDriver implements SchedulingPersistenceDriver {
  constructor(private readonly db: DbClient) {}

  public async saveBooking(b: BookingRecord): Promise<BookingRecord> {
    await this.db
      .insert(schedulingBookings)
      .values({
        id: b.id,
        hostId: b.hostId,
        guestId: b.guestId,
        guestEmail: b.guestEmail,
        guestName: b.guestName,
        type: b.type,
        status: b.status,
        startUtc: new Date(b.startUtc),
        endUtc: new Date(b.endUtc),
        hostTimezone: b.hostTimezone,
        guestTimezone: b.guestTimezone,
        notes: b.notes ?? undefined,
        meetingLink: b.meetingLink ?? undefined,
        meetingProvider: b.meetingProvider,
        calendarEventId: b.calendarEventId ?? undefined,
        icsContent: b.icsContent,
        reminders: b.reminders,
        cancelReason: b.cancelReason ?? undefined,
        createdAt: new Date(b.createdAt),
        updatedAt: new Date(b.updatedAt),
      })
      .onConflictDoUpdate({
        target: schedulingBookings.id,
        set: {
          status: b.status,
          startUtc: new Date(b.startUtc),
          endUtc: new Date(b.endUtc),
          notes: b.notes ?? undefined,
          meetingLink: b.meetingLink ?? undefined,
          meetingProvider: b.meetingProvider,
          calendarEventId: b.calendarEventId ?? undefined,
          icsContent: b.icsContent,
          reminders: b.reminders,
          cancelReason: b.cancelReason ?? undefined,
          updatedAt: new Date(b.updatedAt),
        },
      });

    return b;
  }

  public async getBooking(id: string): Promise<BookingRecord | null> {
    const rows = await this.db.select().from(schedulingBookings).where(eq(schedulingBookings.id, id)).limit(1);
    if (!rows || rows.length === 0) return null;
    return this.mapBooking(rows[0]!);
  }

  public async listBookingsByHost(hostId: string): Promise<BookingRecord[]> {
    const rows = await this.db
      .select()
      .from(schedulingBookings)
      .where(eq(schedulingBookings.hostId, hostId))
      .orderBy(desc(schedulingBookings.startUtc));

    return rows.map((r) => this.mapBooking(r));
  }

  public async saveEvent(e: PublicEventRecord): Promise<PublicEventRecord> {
    await this.db
      .insert(publicEvents)
      .values({
        slug: e.slug,
        id: e.id,
        title: e.title,
        summary: e.summary,
        description: e.description,
        format: e.format,
        status: e.status,
        startsAt: new Date(e.startsAt),
        endsAt: new Date(e.endsAt),
        timezone: e.timezone,
        locationName: e.locationName ?? undefined,
        locationUrl: e.locationUrl ?? undefined,
        registrationUrl: e.registrationUrl ?? undefined,
        organizerName: e.organizerName,
        categories: e.categories,
        createdBy: e.createdBy,
        createdAt: new Date(e.createdAt),
        updatedAt: new Date(e.updatedAt),
      })
      .onConflictDoUpdate({
        target: publicEvents.slug,
        set: {
          id: e.id,
          title: e.title,
          summary: e.summary,
          description: e.description,
          format: e.format,
          status: e.status,
          startsAt: new Date(e.startsAt),
          endsAt: new Date(e.endsAt),
          timezone: e.timezone,
          locationName: e.locationName ?? undefined,
          locationUrl: e.locationUrl ?? undefined,
          registrationUrl: e.registrationUrl ?? undefined,
          organizerName: e.organizerName,
          categories: e.categories,
          createdBy: e.createdBy,
          updatedAt: new Date(e.updatedAt),
        },
      });

    return e;
  }

  public async getEventBySlug(slug: string): Promise<PublicEventRecord | null> {
    const rows = await this.db.select().from(publicEvents).where(eq(publicEvents.slug, slug)).limit(1);
    if (!rows || rows.length === 0) return null;
    return this.mapEvent(rows[0]!);
  }

  public async listEvents(): Promise<PublicEventRecord[]> {
    const rows = await this.db.select().from(publicEvents).orderBy(desc(publicEvents.startsAt));
    return rows.map((r) => this.mapEvent(r));
  }

  public async saveCategory(c: PublicEventCategory): Promise<PublicEventCategory> {
    await this.db
      .insert(publicEventCategories)
      .values({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description ?? undefined,
        minQrateGrade: c.minQrateGrade ?? undefined,
        maxNominees: c.maxNominees ?? undefined,
        createdAt: new Date(c.createdAt),
      })
      .onConflictDoUpdate({
        target: publicEventCategories.slug,
        set: {
          name: c.name,
          description: c.description ?? undefined,
          minQrateGrade: c.minQrateGrade ?? undefined,
          maxNominees: c.maxNominees ?? undefined,
        },
      });

    return c;
  }

  public async listCategories(): Promise<PublicEventCategory[]> {
    const rows = await this.db.select().from(publicEventCategories).orderBy(desc(publicEventCategories.createdAt));
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      description: r.description,
      minQrateGrade: r.minQrateGrade as any,
      maxNominees: r.maxNominees,
      createdAt: new Date(r.createdAt).toISOString(),
    }));
  }

  private mapBooking(r: any): BookingRecord {
    return {
      id: r.id,
      hostId: r.hostId,
      guestId: r.guestId,
      guestEmail: r.guestEmail,
      guestName: r.guestName,
      type: r.type,
      status: r.status,
      startUtc: new Date(r.startUtc).toISOString(),
      endUtc: new Date(r.endUtc).toISOString(),
      hostTimezone: r.hostTimezone,
      guestTimezone: r.guestTimezone,
      notes: r.notes,
      meetingLink: r.meetingLink,
      meetingProvider: r.meetingProvider,
      calendarEventId: r.calendarEventId,
      icsContent: r.icsContent,
      reminders: r.reminders ?? [],
      cancelReason: r.cancelReason,
      createdAt: new Date(r.createdAt).toISOString(),
      updatedAt: new Date(r.updatedAt).toISOString(),
    };
  }

  private mapEvent(r: any): PublicEventRecord {
    return {
      id: r.id,
      slug: r.slug,
      title: r.title,
      summary: r.summary,
      description: r.description,
      format: r.format,
      status: r.status,
      startsAt: new Date(r.startsAt).toISOString(),
      endsAt: new Date(r.endsAt).toISOString(),
      timezone: r.timezone,
      locationName: r.locationName,
      locationUrl: r.locationUrl,
      registrationUrl: r.registrationUrl,
      organizerName: r.organizerName,
      categories: r.categories ?? [],
      createdBy: r.createdBy,
      createdAt: new Date(r.createdAt).toISOString(),
      updatedAt: new Date(r.updatedAt).toISOString(),
    };
  }
}

export class InMemorySchedulingDriver implements SchedulingPersistenceDriver {
  private readonly bookings = new Map<string, BookingRecord>();
  private readonly events = new Map<string, PublicEventRecord>();
  private readonly categories = new Map<string, PublicEventCategory>();

  public async saveBooking(b: BookingRecord): Promise<BookingRecord> {
    this.bookings.set(b.id, JSON.parse(JSON.stringify(b)));
    return b;
  }
  public async getBooking(id: string): Promise<BookingRecord | null> {
    const b = this.bookings.get(id);
    return b ? JSON.parse(JSON.stringify(b)) : null;
  }
  public async listBookingsByHost(hostId: string): Promise<BookingRecord[]> {
    return Array.from(this.bookings.values())
      .filter((b) => b.hostId === hostId)
      .map((b) => JSON.parse(JSON.stringify(b)));
  }
  public async saveEvent(e: PublicEventRecord): Promise<PublicEventRecord> {
    this.events.set(e.slug, JSON.parse(JSON.stringify(e)));
    return e;
  }
  public async getEventBySlug(slug: string): Promise<PublicEventRecord | null> {
    const e = this.events.get(slug);
    return e ? JSON.parse(JSON.stringify(e)) : null;
  }
  public async listEvents(): Promise<PublicEventRecord[]> {
    return Array.from(this.events.values()).map((e) => JSON.parse(JSON.stringify(e)));
  }
  public async saveCategory(c: PublicEventCategory): Promise<PublicEventCategory> {
    this.categories.set(c.slug, JSON.parse(JSON.stringify(c)));
    return c;
  }
  public async listCategories(): Promise<PublicEventCategory[]> {
    return Array.from(this.categories.values()).map((c) => JSON.parse(JSON.stringify(c)));
  }
}

export class SchedulingPgRepository {
  private readonly driver: SchedulingPersistenceDriver;

  constructor(driver?: SchedulingPersistenceDriver) {
    if (driver) {
      this.driver = driver;
    } else if (process.env.DATABASE_URL) {
      const db = createDbClient(process.env.DATABASE_URL);
      this.driver = new DrizzleSchedulingDriver(db);
    } else {
      this.driver = new InMemorySchedulingDriver();
    }
  }

  public async saveBooking(b: BookingRecord) {
    return this.driver.saveBooking(b);
  }
  public async getBooking(id: string) {
    return this.driver.getBooking(id);
  }
  public async listBookings(hostId: string) {
    return this.driver.listBookingsByHost(hostId);
  }
  public async saveEvent(e: PublicEventRecord) {
    return this.driver.saveEvent(e);
  }
  public async getEvent(slug: string) {
    return this.driver.getEventBySlug(slug);
  }
  public async listEvents() {
    return this.driver.listEvents();
  }
  public async saveCategory(c: PublicEventCategory) {
    return this.driver.saveCategory(c);
  }
  public async listCategories() {
    return this.driver.listCategories();
  }
}
