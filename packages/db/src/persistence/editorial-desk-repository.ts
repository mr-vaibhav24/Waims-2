import { eq, desc } from 'drizzle-orm';
import type { ReviewTicketRecord } from '@waims/types';
import { createDbClient, type DbClient } from '../index';
import { editorialDeskTickets } from '../schema/lane-b-stores';

export interface EditorialDeskPersistenceDriver {
  saveTicket(ticket: ReviewTicketRecord): Promise<ReviewTicketRecord>;
  getTicket(id: string): Promise<ReviewTicketRecord | null>;
  listTickets(): Promise<ReviewTicketRecord[]>;
  deleteTicket(id: string): Promise<boolean>;
}

export class DrizzleEditorialDeskDriver implements EditorialDeskPersistenceDriver {
  constructor(private readonly db: DbClient) {}

  public async saveTicket(ticket: ReviewTicketRecord): Promise<ReviewTicketRecord> {
    await this.db
      .insert(editorialDeskTickets)
      .values({
        id: ticket.id,
        ticketNumber: ticket.ticketNumber,
        submissionId: ticket.submissionId,
        publicationId: ticket.publicationId,
        title: ticket.title,
        workType: ticket.workType,
        language: ticket.language,
        stream: ticket.stream,
        authorId: ticket.authorId,
        authorName: ticket.authorName,
        authorInstitutionId: ticket.authorInstitutionId,
        clientId: ticket.clientId,
        weightPoints: ticket.weightPoints,
        column: ticket.column,
        stages: ticket.stages,
        currentStageIndex: ticket.currentStageIndex,
        currentStage: ticket.currentStage ?? undefined,
        assignedEditorId: ticket.assignedEditorId ?? undefined,
        assignedEditorName: ticket.assignedEditorName ?? undefined,
        dueAt: ticket.dueAt ? new Date(ticket.dueAt) : undefined,
        stageStartedAt: ticket.stageStartedAt ? new Date(ticket.stageStartedAt) : undefined,
        slaWarningSentAt: ticket.slaWarningSentAt ? new Date(ticket.slaWarningSentAt) : undefined,
        slaOverdueAt: ticket.slaOverdueAt ? new Date(ticket.slaOverdueAt) : undefined,
        slaAutoMoveBlockedByAdmin: ticket.slaAutoMoveBlockedByAdmin,
        history: ticket.history,
        createdAt: new Date(ticket.createdAt),
        updatedAt: new Date(ticket.updatedAt),
      })
      .onConflictDoUpdate({
        target: editorialDeskTickets.id,
        set: {
          title: ticket.title,
          column: ticket.column,
          currentStageIndex: ticket.currentStageIndex,
          currentStage: ticket.currentStage ?? undefined,
          assignedEditorId: ticket.assignedEditorId ?? undefined,
          assignedEditorName: ticket.assignedEditorName ?? undefined,
          dueAt: ticket.dueAt ? new Date(ticket.dueAt) : undefined,
          stageStartedAt: ticket.stageStartedAt ? new Date(ticket.stageStartedAt) : undefined,
          slaWarningSentAt: ticket.slaWarningSentAt ? new Date(ticket.slaWarningSentAt) : undefined,
          slaOverdueAt: ticket.slaOverdueAt ? new Date(ticket.slaOverdueAt) : undefined,
          slaAutoMoveBlockedByAdmin: ticket.slaAutoMoveBlockedByAdmin,
          history: ticket.history,
          updatedAt: new Date(ticket.updatedAt),
        },
      });

    return ticket;
  }

  public async getTicket(id: string): Promise<ReviewTicketRecord | null> {
    const rows = await this.db
      .select()
      .from(editorialDeskTickets)
      .where(eq(editorialDeskTickets.id, id))
      .limit(1);

    if (!rows || rows.length === 0) return null;
    return this.mapRow(rows[0]!);
  }

  public async listTickets(): Promise<ReviewTicketRecord[]> {
    const rows = await this.db
      .select()
      .from(editorialDeskTickets)
      .orderBy(desc(editorialDeskTickets.updatedAt));

    return rows.map((r) => this.mapRow(r));
  }

  public async deleteTicket(id: string): Promise<boolean> {
    const res = await this.db.delete(editorialDeskTickets).where(eq(editorialDeskTickets.id, id));
    return (res as any)?.count > 0 || true;
  }

  private mapRow(row: any): ReviewTicketRecord {
    return {
      id: row.id,
      ticketNumber: row.ticketNumber,
      submissionId: row.submissionId,
      publicationId: row.publicationId,
      title: row.title,
      workType: row.workType,
      language: row.language,
      stream: row.stream,
      authorId: row.authorId,
      authorName: row.authorName,
      authorInstitutionId: row.authorInstitutionId,
      clientId: row.clientId,
      weightPoints: row.weightPoints,
      column: row.column,
      stages: row.stages,
      currentStageIndex: row.currentStageIndex,
      currentStage: row.currentStage,
      assignedEditorId: row.assignedEditorId,
      assignedEditorName: row.assignedEditorName,
      dueAt: row.dueAt ? new Date(row.dueAt).toISOString() : null,
      stageStartedAt: row.stageStartedAt ? new Date(row.stageStartedAt).toISOString() : null,
      slaWarningSentAt: row.slaWarningSentAt ? new Date(row.slaWarningSentAt).toISOString() : null,
      slaOverdueAt: row.slaOverdueAt ? new Date(row.slaOverdueAt).toISOString() : null,
      slaAutoMoveBlockedByAdmin: row.slaAutoMoveBlockedByAdmin,
      history: row.history ?? [],
      createdAt: new Date(row.createdAt).toISOString(),
      updatedAt: new Date(row.updatedAt).toISOString(),
    };
  }
}

export class InMemoryEditorialDeskDriver implements EditorialDeskPersistenceDriver {
  private readonly store = new Map<string, ReviewTicketRecord>();

  public async saveTicket(ticket: ReviewTicketRecord): Promise<ReviewTicketRecord> {
    this.store.set(ticket.id, JSON.parse(JSON.stringify(ticket)));
    return ticket;
  }

  public async getTicket(id: string): Promise<ReviewTicketRecord | null> {
    const t = this.store.get(id);
    return t ? JSON.parse(JSON.stringify(t)) : null;
  }

  public async listTickets(): Promise<ReviewTicketRecord[]> {
    return Array.from(this.store.values()).map((t) => JSON.parse(JSON.stringify(t)));
  }

  public async deleteTicket(id: string): Promise<boolean> {
    return this.store.delete(id);
  }
}

export class EditorialDeskPgRepository {
  private readonly driver: EditorialDeskPersistenceDriver;

  constructor(driver?: EditorialDeskPersistenceDriver) {
    if (driver) {
      this.driver = driver;
    } else if (process.env.DATABASE_URL) {
      const db = createDbClient(process.env.DATABASE_URL);
      this.driver = new DrizzleEditorialDeskDriver(db);
    } else {
      this.driver = new InMemoryEditorialDeskDriver();
    }
  }

  public async save(ticket: ReviewTicketRecord) {
    return this.driver.saveTicket(ticket);
  }

  public async get(id: string) {
    return this.driver.getTicket(id);
  }

  public async list() {
    return this.driver.listTickets();
  }

  public async delete(id: string) {
    return this.driver.deleteTicket(id);
  }
}
