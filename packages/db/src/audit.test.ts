import { describe, it, expect } from 'vitest';
import { InMemoryAuditStore } from './audit';
import { StructuredLogger, AlertEngine } from '@waims/types';

describe('Audit Logging & Telemetry Engine (P1-T04)', () => {
  it('appends and queries audit records without tampering', () => {
    const store = new InMemoryAuditStore();
    
    store.append({
      actorId: 'user-admin-1',
      action: 'role_change',
      entityType: 'user',
      entityId: 'user-author-2',
      metadata: { previousRole: 'reader', newRole: 'author' }
    });

    store.append({
      actorId: 'editor-1',
      action: 'editorial_decision',
      entityType: 'submission',
      entityId: 'sub-101',
      metadata: { decision: 'accepted' }
    });

    expect(store.count()).toBe(2);

    const roleChanges = store.query({ action: 'role_change' });
    expect(roleChanges.length).toBe(1);
    expect(roleChanges[0].entityId).toBe('user-author-2');
  });

  it('formats structured JSON logs with request IDs', () => {
    const logger = new StructuredLogger('waims-web');
    const log = logger.info('User completed book chapter checkout', { bookId: 'b-1' }, 'req-abc-123');

    expect(log.level).toBe('info');
    expect(log.requestId).toBe('req-abc-123');
    expect(log.context?.service).toBe('waims-web');
    expect(log.context?.bookId).toBe('b-1');
  });

  it('triggers critical security alert upon repeated failed logins', () => {
    const engine = new AlertEngine();
    const attackerIp = '198.51.100.4';

    for (let i = 0; i < 4; i++) {
      expect(engine.registerFailedLogin(attackerIp, 5)).toBeNull();
    }

    const alert = engine.registerFailedLogin(attackerIp, 5);
    expect(alert).not.toBeNull();
    expect(alert?.alertType).toBe('BRUTE_FORCE_LOGIN');
    expect(alert?.severity).toBe('critical');
    expect(engine.getAlerts().length).toBe(1);
  });

  it('triggers critical alert on payment amount inconsistency', () => {
    const engine = new AlertEngine();
    const alert = engine.checkPaymentConsistency(2999, 1999, 'ord-999');

    expect(alert).not.toBeNull();
    expect(alert?.alertType).toBe('PAYMENT_AMOUNT_MISMATCH');
  });
});
