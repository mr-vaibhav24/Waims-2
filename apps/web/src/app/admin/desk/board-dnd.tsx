'use client';

import * as React from 'react';
import Link from 'next/link';
import type { ReviewTicketRecord } from '@waims/types';
import { AlarmClock, CircleAlert, GripVertical, Loader2 } from 'lucide-react';
import { slaState, initials, waitingLabel, WORK_TYPE } from './shared';
import { moveTicketColumnAction } from './actions';

interface BoardDnDProps {
  initialBoard: Record<string, ReviewTicketRecord[]>;
  columns: readonly (readonly [string, string])[];
}

export function BoardDnD({ initialBoard, columns }: BoardDnDProps) {
  const [board, setBoard] = React.useState<Record<string, ReviewTicketRecord[]>>(initialBoard);
  const [draggedTicket, setDraggedTicket] = React.useState<{ id: string; fromCol: string } | null>(null);
  const [dragOverCol, setDragOverCol] = React.useState<string | null>(null);
  const [isMoving, setIsMoving] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  // Sync if initialBoard updates from server
  React.useEffect(() => {
    setBoard(initialBoard);
  }, [initialBoard]);

  const handleDragStart = (e: React.DragEvent, ticket: ReviewTicketRecord, colKey: string) => {
    e.dataTransfer.setData('text/plain', ticket.id);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedTicket({ id: ticket.id, fromCol: colKey });
  };

  const handleDragOver = (e: React.DragEvent, colKey: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverCol !== colKey) {
      setDragOverCol(colKey);
    }
  };

  const handleDragLeave = (e: React.DragEvent, colKey: string) => {
    const relatedTarget = e.relatedTarget as HTMLElement | null;
    // Only reset if actually leaving the column container
    if (!relatedTarget || !e.currentTarget.contains(relatedTarget)) {
      if (dragOverCol === colKey) {
        setDragOverCol(null);
      }
    }
  };

  const handleDrop = async (e: React.DragEvent, targetCol: string) => {
    e.preventDefault();
    setDragOverCol(null);
    const ticketId = e.dataTransfer.getData('text/plain') || draggedTicket?.id;
    const fromCol = draggedTicket?.fromCol;
    setDraggedTicket(null);

    if (!ticketId || !fromCol || fromCol === targetCol) return;

    // Find the ticket object
    const ticket = board[fromCol]?.find((t) => t.id === ticketId);
    if (!ticket) return;

    // Snapshot previous board state for rollback if server rejected
    const prevBoard = { ...board };

    // Optimistically update board state
    const nextFrom = (board[fromCol] ?? []).filter((t) => t.id !== ticketId);
    const nextTarget = [{ ...ticket, column: targetCol as any }, ...(board[targetCol] ?? [])];

    setBoard({
      ...board,
      [fromCol]: nextFrom,
      [targetCol]: nextTarget,
    });

    setIsMoving(ticketId);
    setErrorMsg(null);

    try {
      const res = await moveTicketColumnAction(ticketId, targetCol);
      if (!res.ok) {
        // Rollback
        setBoard(prevBoard);
        setErrorMsg(res.message || 'Could not move ticket.');
        window.setTimeout(() => setErrorMsg(null), 4000);
      }
    } catch {
      setBoard(prevBoard);
      setErrorMsg('Failed to update ticket position.');
      window.setTimeout(() => setErrorMsg(null), 4000);
    } finally {
      setIsMoving(null);
    }
  };

  return (
    <div className="grid gap-3">
      {errorMsg && (
        <div className="p-badge danger !h-auto w-fit py-1.5 px-3">
          <CircleAlert size={14} className="mr-1 inline" />
          {errorMsg}
        </div>
      )}

      <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-4" aria-label="Editorial Board">
        {columns.map(([key, label]) => {
          const tickets = board[key] ?? [];
          const isOver = dragOverCol === key;
          return (
            <section
              key={key}
              onDragOver={(e) => handleDragOver(e, key)}
              onDragLeave={(e) => handleDragLeave(e, key)}
              onDrop={(e) => handleDrop(e, key)}
              className={`flex w-[275px] flex-none flex-col gap-2 rounded-[16px] p-2.5 transition-all duration-150 ${
                isOver
                  ? 'bg-blue-50/70 border-2 border-dashed border-blue-500 shadow-md ring-2 ring-blue-400/20'
                  : 'bg-[var(--p-surface-2)] border border-[var(--p-border)]/60'
              }`}
              aria-label={label}
            >
              <div className="flex items-center justify-between px-1.5 pt-1">
                <h2 className="text-[12px] font-bold uppercase tracking-wider text-ink-2">{label}</h2>
                <span className="p-badge !h-5 !text-[11px] font-semibold">{tickets.length}</span>
              </div>

              {/* Cards List */}
              <div className="flex flex-col gap-2 min-h-[140px]">
                {tickets.map((t) => {
                  const sla = slaState(t);
                  const isBeingMoved = isMoving === t.id;
                  return (
                    <div
                      key={t.id}
                      draggable={!isBeingMoved}
                      onDragStart={(e) => handleDragStart(e, t, key)}
                      className={`group relative rounded-[12px] bg-[var(--p-surface)] border border-[var(--p-border)] p-3 shadow-sm transition-all hover:shadow-md cursor-grab active:cursor-grabbing ${
                        isBeingMoved ? 'opacity-50 animate-pulse pointer-events-none' : ''
                      } ${sla.tone === 'danger' ? 'ring-1 ring-[var(--p-danger,#B91C1C)]/40' : ''}`}
                    >
                      <div className="flex items-center justify-between text-[11.5px] text-ink-2">
                        <div className="flex items-center gap-1.5 font-mono font-medium">
                          <GripVertical
                            size={14}
                            className="text-ink-2/40 group-hover:text-ink-2/80 transition-colors"
                            aria-hidden="true"
                          />
                          <span>{t.ticketNumber}</span>
                        </div>
                        <span className="p-badge !h-5 !text-[10.5px] font-medium">{WORK_TYPE[t.workType] ?? t.workType}</span>
                      </div>

                      <Link
                        href={`/admin/desk/${t.id}`}
                        className="mt-1.5 line-clamp-2 block text-[13.5px] font-semibold leading-snug text-ink hover:text-accent"
                      >
                        {t.title}
                      </Link>

                      <div className="mt-2.5 flex items-center gap-2 text-[12px] text-ink-2">
                        <span
                          className="grid h-6 w-6 place-items-center rounded-full bg-accent-soft text-[10.5px] font-semibold text-accent"
                          title={t.assignedEditorName ?? 'Unassigned'}
                          aria-hidden="true"
                        >
                          {initials(t.assignedEditorName)}
                        </span>
                        <span className={`truncate ${t.assignedEditorId ? '' : 'text-warn font-medium'}`}>
                          {t.assignedEditorName ?? waitingLabel(t) ?? 'Unassigned'}
                        </span>
                        {sla.label && (
                          <span className={`p-badge ${sla.tone} ml-auto !h-5 !text-[10.5px]`}>
                            {sla.tone === 'danger' ? (
                              <CircleAlert size={11} aria-hidden="true" />
                            ) : (
                              <AlarmClock size={11} aria-hidden="true" />
                            )}
                            {sla.label}
                          </span>
                        )}
                      </div>

                      {isBeingMoved && (
                        <div className="absolute inset-0 grid place-items-center rounded-[12px] bg-white/70 backdrop-blur-[1px]">
                          <Loader2 size={16} className="animate-spin text-accent" />
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Drop placeholder when hovering */}
                {isOver && (
                  <div className="flex items-center justify-center rounded-[12px] border-2 border-dashed border-blue-400 bg-blue-100/40 p-4 text-[12px] font-semibold text-blue-700 animate-in fade-in duration-150">
                    Drop ticket here
                  </div>
                )}

                {tickets.length === 0 && !isOver && (
                  <div className="flex h-24 items-center justify-center rounded-[10px] border border-dashed border-[var(--p-border)] text-[12px] text-ink-2/60">
                    No tickets
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
