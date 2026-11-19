import { eq, desc } from 'drizzle-orm';
import type { EditSuggestionRecord, TicketTrailEntry } from '@waims/types';
import type { TicketAccessContext } from '../edit-log/store';
import { createDbClient, type DbClient } from '../index';
import { editSuggestions, editTrailEntries, editTicketContexts } from '../schema/lane-b-stores';

export interface EditLogPersistenceDriver {
  saveSuggestion(record: EditSuggestionRecord): Promise<EditSuggestionRecord>;
  getSuggestion(id: string): Promise<EditSuggestionRecord | null>;
  listSuggestionsByTicket(ticketId: string): Promise<EditSuggestionRecord[]>;
  saveTrailEntry(entry: TicketTrailEntry): Promise<TicketTrailEntry>;
  listTrailByTicket(ticketId: string): Promise<TicketTrailEntry[]>;
  saveContext(context: TicketAccessContext): Promise<TicketAccessContext>;
  getContext(ticketId: string): Promise<TicketAccessContext | null>;
}

export class DrizzleEditLogDriver implements EditLogPersistenceDriver {
  constructor(private readonly db: DbClient) {}

  public async saveSuggestion(record: EditSuggestionRecord): Promise<EditSuggestionRecord> {
    await this.db
      .insert(editSuggestions)
      .values({
        id: record.id,
        ticketId: record.ticketId,
        documentId: record.documentId,
        suggestedBy: record.suggestedBy,
        suggestedByName: record.suggestedByName,
        stage: record.stage,
        kind: record.kind,
        rangeStart: record.rangeStart,
        rangeEnd: record.rangeEnd,
        originalText: record.originalText,
        suggestedHtml: record.suggestedHtml,
        suggestedText: record.suggestedText,
        reason: record.reason ?? undefined,
        status: record.status,
        decidedBy: record.decidedBy ?? undefined,
        decidedAt: record.decidedAt ? new Date(record.decidedAt) : undefined,
        decisionNote: record.decisionNote ?? undefined,
        resultingVersion: record.resultingVersion ?? undefined,
        createdAt: new Date(record.createdAt),
        updatedAt: new Date(record.updatedAt),
      })
      .onConflictDoUpdate({
        target: editSuggestions.id,
        set: {
          status: record.status,
          decidedBy: record.decidedBy ?? undefined,
          decidedAt: record.decidedAt ? new Date(record.decidedAt) : undefined,
          decisionNote: record.decisionNote ?? undefined,
          resultingVersion: record.resultingVersion ?? undefined,
          updatedAt: new Date(record.updatedAt),
        },
      });

    return record;
  }

  public async getSuggestion(id: string): Promise<EditSuggestionRecord | null> {
    const rows = await this.db.select().from(editSuggestions).where(eq(editSuggestions.id, id)).limit(1);
    if (!rows || rows.length === 0) return null;
    return this.mapSuggestion(rows[0]!);
  }

  public async listSuggestionsByTicket(ticketId: string): Promise<EditSuggestionRecord[]> {
    const rows = await this.db
      .select()
      .from(editSuggestions)
      .where(eq(editSuggestions.ticketId, ticketId))
      .orderBy(desc(editSuggestions.createdAt));

    return rows.map((r) => this.mapSuggestion(r));
  }

  public async saveTrailEntry(entry: TicketTrailEntry): Promise<TicketTrailEntry> {
    await this.db.insert(editTrailEntries).values({
      id: entry.id,
      ticketId: entry.ticketId,
      type: entry.type,
      actorId: entry.actorId,
      actorName: entry.actorName,
      actorRole: entry.actorRole,
      stage: entry.stage ?? undefined,
      bodyHtml: entry.bodyHtml,
      bodyText: entry.bodyText,
      suggestionId: entry.suggestionId ?? undefined,
      createdAt: new Date(entry.createdAt),
    });
    return entry;
  }

  public async listTrailByTicket(ticketId: string): Promise<TicketTrailEntry[]> {
    const rows = await this.db
      .select()
      .from(editTrailEntries)
      .where(eq(editTrailEntries.ticketId, ticketId))
      .orderBy(desc(editTrailEntries.createdAt));

    return rows.map((r) => ({
      id: r.id,
      ticketId: r.ticketId,
      type: r.type as any,
      actorId: r.actorId,
      actorName: r.actorName,
      actorRole: r.actorRole,
      stage: r.stage as any,
      bodyHtml: r.bodyHtml,
      bodyText: r.bodyText,
      suggestionId: r.suggestionId,
      createdAt: new Date(r.createdAt).toISOString(),
    }));
  }

  public async saveContext(context: TicketAccessContext): Promise<TicketAccessContext> {
    await this.db
      .insert(editTicketContexts)
      .values({
        ticketId: context.ticketId,
        documentId: context.documentId,
        authorId: context.authorId,
        assignedEditorIds: context.assignedEditorIds,
      })
      .onConflictDoUpdate({
        target: editTicketContexts.ticketId,
        set: {
          assignedEditorIds: context.assignedEditorIds,
        },
      });
    return context;
  }

  public async getContext(ticketId: string): Promise<TicketAccessContext | null> {
    const rows = await this.db
      .select()
      .from(editTicketContexts)
      .where(eq(editTicketContexts.ticketId, ticketId))
      .limit(1);

    if (!rows || rows.length === 0) return null;
    return {
      ticketId: rows[0]!.ticketId,
      documentId: rows[0]!.documentId,
      authorId: rows[0]!.authorId,
      assignedEditorIds: rows[0]!.assignedEditorIds as string[],
    };
  }

  private mapSuggestion(row: any): EditSuggestionRecord {
    return {
      id: row.id,
      ticketId: row.ticketId,
      documentId: row.documentId,
      suggestedBy: row.suggestedBy,
      suggestedByName: row.suggestedByName,
      stage: row.stage,
      kind: row.kind,
      rangeStart: row.rangeStart,
      rangeEnd: row.rangeEnd,
      originalText: row.originalText,
      suggestedHtml: row.suggestedHtml,
      suggestedText: row.suggestedText,
      reason: row.reason,
      status: row.status,
      decidedBy: row.decidedBy,
      decidedAt: row.decidedAt ? new Date(row.decidedAt).toISOString() : null,
      decisionNote: row.decisionNote,
      resultingVersion: row.resultingVersion,
      createdAt: new Date(row.createdAt).toISOString(),
      updatedAt: new Date(row.updatedAt).toISOString(),
    };
  }
}

export class InMemoryEditLogDriver implements EditLogPersistenceDriver {
  private readonly suggestions = new Map<string, EditSuggestionRecord>();
  private readonly trails: TicketTrailEntry[] = [];
  private readonly contexts = new Map<string, TicketAccessContext>();

  public async saveSuggestion(record: EditSuggestionRecord): Promise<EditSuggestionRecord> {
    this.suggestions.set(record.id, JSON.parse(JSON.stringify(record)));
    return record;
  }

  public async getSuggestion(id: string): Promise<EditSuggestionRecord | null> {
    const s = this.suggestions.get(id);
    return s ? JSON.parse(JSON.stringify(s)) : null;
  }

  public async listSuggestionsByTicket(ticketId: string): Promise<EditSuggestionRecord[]> {
    return Array.from(this.suggestions.values())
      .filter((s) => s.ticketId === ticketId)
      .map((s) => JSON.parse(JSON.stringify(s)));
  }

  public async saveTrailEntry(entry: TicketTrailEntry): Promise<TicketTrailEntry> {
    this.trails.push(JSON.parse(JSON.stringify(entry)));
    return entry;
  }

  public async listTrailByTicket(ticketId: string): Promise<TicketTrailEntry[]> {
    return this.trails.filter((t) => t.ticketId === ticketId).map((t) => JSON.parse(JSON.stringify(t)));
  }

  public async saveContext(context: TicketAccessContext): Promise<TicketAccessContext> {
    this.contexts.set(context.ticketId, JSON.parse(JSON.stringify(context)));
    return context;
  }

  public async getContext(ticketId: string): Promise<TicketAccessContext | null> {
    const c = this.contexts.get(ticketId);
    return c ? JSON.parse(JSON.stringify(c)) : null;
  }
}

export class EditLogPgRepository {
  private readonly driver: EditLogPersistenceDriver;

  constructor(driver?: EditLogPersistenceDriver) {
    if (driver) {
      this.driver = driver;
    } else if (process.env.DATABASE_URL) {
      const db = createDbClient(process.env.DATABASE_URL);
      this.driver = new DrizzleEditLogDriver(db);
    } else {
      this.driver = new InMemoryEditLogDriver();
    }
  }

  public async saveSuggestion(rec: EditSuggestionRecord) {
    return this.driver.saveSuggestion(rec);
  }
  public async getSuggestion(id: string) {
    return this.driver.getSuggestion(id);
  }
  public async listSuggestionsByTicket(ticketId: string) {
    return this.driver.listSuggestionsByTicket(ticketId);
  }
  public async saveTrailEntry(entry: TicketTrailEntry) {
    return this.driver.saveTrailEntry(entry);
  }
  public async listTrailByTicket(ticketId: string) {
    return this.driver.listTrailByTicket(ticketId);
  }
  public async saveContext(ctx: TicketAccessContext) {
    return this.driver.saveContext(ctx);
  }
  public async getContext(ticketId: string) {
    return this.driver.getContext(ticketId);
  }
}
