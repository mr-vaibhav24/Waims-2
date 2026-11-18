import crypto from 'node:crypto';
import {
  AddTrailEntrySchema,
  BulkDecideSuggestionsSchema,
  CreateEditSuggestionSchema,
  DecideSuggestionSchema,
  sanitizeHtml,
  type AddTrailEntryInput,
  type BulkDecideSuggestionsInput,
  type CreateEditSuggestionInput,
  type DecideSuggestionInput,
  type EditSuggestionRecord,
  type TicketTrailEntry,
} from '@waims/types';
import { computeWordDiff } from '../history/diff';
import { createDefaultDocument } from '../history/prosemirror';
import { defaultDocumentHistoryStore, type DocumentHistoryStore } from '../history/store';
import { NotificationService } from '../notifications';

export class EditLogError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'EditLogError';
    this.code = code;
    this.status = status;
  }
}

export interface TicketAccessContext {
  ticketId: string;
  documentId: string;
  authorId: string;
  assignedEditorIds: string[];
}

export interface EditLogActor {
  id: string;
  name: string;
  role: string;
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function applySuggestionToText(
  baseText: string,
  suggestion: Pick<EditSuggestionRecord, 'kind' | 'rangeStart' | 'rangeEnd' | 'originalText' | 'suggestedText'>
): string {
  const start = Math.max(0, Math.min(baseText.length, suggestion.rangeStart));
  const end = Math.max(start, Math.min(baseText.length, suggestion.rangeEnd));

  if (
    suggestion.originalText &&
    baseText.slice(start, end) !== suggestion.originalText &&
    baseText.includes(suggestion.originalText)
  ) {
    const replacement = suggestion.kind === 'delete' ? '' : suggestion.suggestedText;
    return baseText.replace(suggestion.originalText, replacement);
  }

  if (suggestion.kind === 'insert') {
    return baseText.slice(0, start) + suggestion.suggestedText + baseText.slice(start);
  }
  if (suggestion.kind === 'delete') {
    return baseText.slice(0, start) + baseText.slice(end);
  }
  return baseText.slice(0, start) + suggestion.suggestedText + baseText.slice(end);
}

export class EditLogStore {
  private readonly contexts = new Map<string, TicketAccessContext>();
  private readonly suggestionsByTicket = new Map<string, EditSuggestionRecord[]>();
  private readonly trailByTicket = new Map<string, TicketTrailEntry[]>();
  private readonly historyStore: DocumentHistoryStore;

  constructor(historyStore: DocumentHistoryStore = defaultDocumentHistoryStore) {
    this.historyStore = historyStore;
  }

  public registerTicketContext(ctx: TicketAccessContext): TicketAccessContext {
    const existing = this.contexts.get(ctx.ticketId);
    const merged: TicketAccessContext = {
      ticketId: ctx.ticketId,
      documentId: ctx.documentId,
      authorId: ctx.authorId,
      assignedEditorIds: Array.from(
        new Set([...(existing?.assignedEditorIds ?? []), ...ctx.assignedEditorIds])
      ),
    };
    this.contexts.set(ctx.ticketId, merged);
    return merged;
  }

  public getTicketContext(ticketId: string): TicketAccessContext | null {
    return this.contexts.get(ticketId) ?? null;
  }

  private assertCanAccess(ticketId: string, actor: EditLogActor): TicketAccessContext {
    const ctx = this.contexts.get(ticketId);
    const isAdmin = actor.role === 'admin' || actor.role === 'super_admin';
    if (!ctx) {
      throw new EditLogError('TICKET_NOT_FOUND', 'Review ticket not found', 404);
    }
    if (
      !isAdmin &&
      ctx.authorId !== actor.id &&
      !ctx.assignedEditorIds.includes(actor.id)
    ) {
      throw new EditLogError('TICKET_NOT_FOUND', 'Review ticket not found', 404);
    }
    return ctx;
  }

  public async createSuggestion(
    ticketId: string,
    input: CreateEditSuggestionInput,
    actor: EditLogActor
  ): Promise<EditSuggestionRecord> {
    const parsed = CreateEditSuggestionSchema.parse(input);
    if (parsed.rangeEnd < parsed.rangeStart) {
      throw new EditLogError('INVALID_RANGE', 'rangeEnd must be >= rangeStart', 400);
    }

    let ctx = this.contexts.get(ticketId);
    const isAdmin = actor.role === 'admin' || actor.role === 'super_admin';
    if (!ctx) {
      if (!parsed.authorId) {
        throw new EditLogError('TICKET_NOT_FOUND', 'Review ticket context not registered', 404);
      }
      ctx = this.registerTicketContext({
        ticketId,
        documentId: parsed.documentId,
        authorId: parsed.authorId,
        assignedEditorIds: parsed.assignedEditorIds?.length
          ? parsed.assignedEditorIds
          : actor.id !== parsed.authorId
            ? [actor.id]
            : [],
      });
    } else if (
      !isAdmin &&
      ctx.authorId !== actor.id &&
      !ctx.assignedEditorIds.includes(actor.id)
    ) {
      throw new EditLogError('TICKET_NOT_FOUND', 'Review ticket not found', 404);
    }

    const cleanHtml = sanitizeHtml(parsed.suggestedHtml);
    const cleanText = stripTags(cleanHtml);
    const now = new Date().toISOString();

    const record: EditSuggestionRecord = {
      id: crypto.randomUUID(),
      ticketId,
      documentId: ctx.documentId,
      suggestedBy: actor.id,
      suggestedByName: actor.name,
      stage: parsed.stage,
      kind: parsed.kind,
      rangeStart: parsed.rangeStart,
      rangeEnd: parsed.rangeEnd,
      originalText: parsed.originalText,
      suggestedHtml: cleanHtml,
      suggestedText: cleanText,
      reason: parsed.reason ?? null,
      status: 'pending',
      decidedBy: null,
      decidedAt: null,
      decisionNote: null,
      resultingVersion: null,
      createdAt: now,
      updatedAt: now,
    };

    const list = this.suggestionsByTicket.get(ticketId) ?? [];
    list.push(record);
    this.suggestionsByTicket.set(ticketId, list);

    const trail = this.trailByTicket.get(ticketId) ?? [];
    trail.push({
      id: crypto.randomUUID(),
      ticketId,
      type: 'suggestion',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      stage: parsed.stage,
      bodyHtml: cleanHtml || sanitizeHtml(parsed.reason ?? `Suggested ${parsed.kind}`),
      bodyText: cleanText || parsed.reason || `Suggested ${parsed.kind}`,
      suggestionId: record.id,
      createdAt: now,
    });
    this.trailByTicket.set(ticketId, trail);

    return record;
  }

  public listSuggestions(ticketId: string, actor: EditLogActor): EditSuggestionRecord[] {
    this.assertCanAccess(ticketId, actor);
    return [...(this.suggestionsByTicket.get(ticketId) ?? [])];
  }

  public async decideSuggestion(
    ticketId: string,
    suggestionId: string,
    input: DecideSuggestionInput,
    actor: EditLogActor
  ): Promise<{ suggestion: EditSuggestionRecord; newVersion: number | null }> {
    const ctx = this.assertCanAccess(ticketId, actor);
    const isAdmin = actor.role === 'admin' || actor.role === 'super_admin';
    if (!isAdmin && ctx.authorId !== actor.id) {
      throw new EditLogError(
        'FORBIDDEN',
        'Only the manuscript author or an admin may accept or reject suggestions',
        403
      );
    }

    const parsed = DecideSuggestionSchema.parse(input);
    const list = this.suggestionsByTicket.get(ticketId) ?? [];
    const idx = list.findIndex((s) => s.id === suggestionId);
    if (idx === -1) {
      throw new EditLogError('SUGGESTION_NOT_FOUND', 'Suggestion not found', 404);
    }

    const existing = list[idx];
    if (existing.status !== 'pending') {
      throw new EditLogError('ALREADY_DECIDED', 'Suggestion has already been decided', 409);
    }

    const now = new Date().toISOString();
    let resultingVersion: number | null = null;

    if (parsed.decision === 'accept') {
      const doc = this.historyStore.getOrCreateDocument(
        ctx.documentId,
        'chapter',
        'Manuscript Draft',
        existing.originalText,
        { id: ctx.authorId, name: actor.name, role: actor.role }
      );
      const nextText = applySuggestionToText(doc.contentText, existing);
      const nextJson = createDefaultDocument(doc.title, nextText);
      const snapshot = await this.historyStore.createSnapshot({
        documentId: ctx.documentId,
        entityType: doc.entityType,
        trigger: 'manual',
        title: `Accepted suggestion (${existing.kind})`,
        contentJson: nextJson,
        contentText: nextText,
        user: { id: actor.id, name: actor.name, role: actor.role },
      });
      resultingVersion = snapshot.version;
    }

    const updated: EditSuggestionRecord = {
      ...existing,
      status: parsed.decision === 'accept' ? 'accepted' : 'rejected',
      decidedBy: actor.id,
      decidedAt: now,
      decisionNote: parsed.note ?? null,
      resultingVersion,
      updatedAt: now,
    };
    list[idx] = updated;
    this.suggestionsByTicket.set(ticketId, list);

    const trail = this.trailByTicket.get(ticketId) ?? [];
    const summaryText =
      parsed.decision === 'accept'
        ? `Accepted suggestion${resultingVersion ? ` (created v${resultingVersion})` : ''}`
        : `Rejected suggestion${parsed.note ? `: ${parsed.note}` : ''}`;
    trail.push({
      id: crypto.randomUUID(),
      ticketId,
      type: 'decision',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      stage: existing.stage,
      bodyHtml: sanitizeHtml(`<p>${summaryText}</p>`),
      bodyText: summaryText,
      suggestionId: updated.id,
      createdAt: now,
    });
    this.trailByTicket.set(ticketId, trail);

    return { suggestion: updated, newVersion: resultingVersion };
  }

  public async decideAllSuggestions(
    ticketId: string,
    input: BulkDecideSuggestionsInput,
    actor: EditLogActor
  ): Promise<{ decided: EditSuggestionRecord[]; newVersion: number | null }> {
    const ctx = this.assertCanAccess(ticketId, actor);
    const isAdmin = actor.role === 'admin' || actor.role === 'super_admin';
    if (!isAdmin && ctx.authorId !== actor.id) {
      throw new EditLogError(
        'FORBIDDEN',
        'Only the manuscript author or an admin may accept or reject suggestions',
        403
      );
    }

    const parsed = BulkDecideSuggestionsSchema.parse(input);
    const list = this.suggestionsByTicket.get(ticketId) ?? [];
    const targetSet = parsed.suggestionIds ? new Set(parsed.suggestionIds) : null;
    const targets = list.filter(
      (s) => s.status === 'pending' && (!targetSet || targetSet.has(s.id))
    );
    if (targets.length === 0) {
      return { decided: [], newVersion: null };
    }

    const now = new Date().toISOString();
    let newVersion: number | null = null;

    if (parsed.decision === 'accept') {
      const doc = this.historyStore.getOrCreateDocument(
        ctx.documentId,
        'chapter',
        'Manuscript Draft',
        '',
        { id: ctx.authorId, name: actor.name, role: actor.role }
      );
      let nextText = doc.contentText;
      for (const s of targets) {
        nextText = applySuggestionToText(nextText, s);
      }
      const nextJson = createDefaultDocument(doc.title, nextText);
      const snapshot = await this.historyStore.createSnapshot({
        documentId: ctx.documentId,
        entityType: doc.entityType,
        trigger: 'manual',
        title: `Accepted ${targets.length} editorial suggestions`,
        contentJson: nextJson,
        contentText: nextText,
        user: { id: actor.id, name: actor.name, role: actor.role },
      });
      newVersion = snapshot.version;
    }

    const decided: EditSuggestionRecord[] = [];
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (!targets.includes(s)) continue;
      const upd: EditSuggestionRecord = {
        ...s,
        status: parsed.decision === 'accept' ? 'accepted' : 'rejected',
        decidedBy: actor.id,
        decidedAt: now,
        decisionNote: parsed.note ?? null,
        resultingVersion: newVersion,
        updatedAt: now,
      };
      list[i] = upd;
      decided.push(upd);
    }
    this.suggestionsByTicket.set(ticketId, list);

    const trail = this.trailByTicket.get(ticketId) ?? [];
    const msg = `${parsed.decision === 'accept' ? 'Accepted' : 'Rejected'} ${decided.length} suggestions`;
    trail.push({
      id: crypto.randomUUID(),
      ticketId,
      type: 'decision',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      stage: targets[0]?.stage ?? null,
      bodyHtml: sanitizeHtml(`<p>${msg}</p>`),
      bodyText: msg,
      suggestionId: null,
      createdAt: now,
    });
    this.trailByTicket.set(ticketId, trail);

    return { decided, newVersion };
  }

  public listTrail(ticketId: string, actor: EditLogActor): TicketTrailEntry[] {
    this.assertCanAccess(ticketId, actor);
    return [...(this.trailByTicket.get(ticketId) ?? [])];
  }

  public async addTrailEntry(
    ticketId: string,
    input: AddTrailEntryInput,
    actor: EditLogActor
  ): Promise<TicketTrailEntry> {
    const ctx = this.assertCanAccess(ticketId, actor);
    const parsed = AddTrailEntrySchema.parse(input);
    const cleanHtml = sanitizeHtml(parsed.bodyHtml);
    const cleanText = stripTags(cleanHtml);
    const now = new Date().toISOString();

    const entry: TicketTrailEntry = {
      id: crypto.randomUUID(),
      ticketId,
      type: parsed.type,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      stage: parsed.stage ?? (parsed.type === 'counter_suggestion' ? 'author_counter' : null),
      bodyHtml: cleanHtml,
      bodyText: cleanText,
      suggestionId: parsed.suggestionId ?? null,
      createdAt: now,
    };

    const trail = this.trailByTicket.get(ticketId) ?? [];
    trail.push(entry);
    this.trailByTicket.set(ticketId, trail);

    // Notify assigned editor(s) when the author replies or posts a counter-suggestion
    if (actor.id === ctx.authorId && ctx.assignedEditorIds.length > 0) {
      for (const editorId of ctx.assignedEditorIds) {
        await NotificationService.notify({
          userId: editorId,
          userEmail: `${editorId}@waims.org`,
          userName: 'Assigned Editor',
          event: 'editorial.status_changed',
          category: 'editorial',
          title:
            parsed.type === 'counter_suggestion'
              ? `Author Counter-Suggestion on Ticket ${ticketId}`
              : `New Author Reply on Ticket ${ticketId}`,
          message: cleanText.slice(0, 280),
          actionUrl: `/admin/review/${ticketId}`,
        });
      }
    }

    return entry;
  }

  public diffVersions(
    ticketId: string,
    fromVersion: number,
    toVersion: number,
    actor: EditLogActor
  ) {
    const ctx = this.assertCanAccess(ticketId, actor);
    const snapshots = this.historyStore.listSnapshots(ctx.documentId);
    const fromSnap = snapshots.find((s) => s.version === fromVersion);
    const toSnap = snapshots.find((s) => s.version === toVersion);
    if (!fromSnap || !toSnap) {
      throw new EditLogError('VERSION_NOT_FOUND', 'Requested document version not found', 404);
    }

    const diff = computeWordDiff(fromSnap.contentText, toSnap.contentText);
    return {
      ticketId,
      documentId: ctx.documentId,
      fromVersion: fromSnap.version,
      toVersion: toSnap.version,
      fromText: fromSnap.contentText,
      toText: toSnap.contentText,
      ...diff,
    };
  }

  public clear(): void {
    this.contexts.clear();
    this.suggestionsByTicket.clear();
    this.trailByTicket.clear();
  }
}

const g_editLog = globalThis as unknown as { __waimsEditLogStore?: EditLogStore };
export const defaultEditLogStore: EditLogStore =
  (g_editLog.__waimsEditLogStore ??= new EditLogStore(defaultDocumentHistoryStore));
