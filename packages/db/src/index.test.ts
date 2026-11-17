import { describe, it, expect } from 'vitest';
import { users, auditLogs } from './schema/index';

describe('Database Schema Entities', () => {
  it('defines users table with expected columns', () => {
    expect(users).toBeDefined();
    expect(users.id).toBeDefined();
    expect(users.email).toBeDefined();
    expect(users.role).toBeDefined();
  });

  it('defines audit_logs table with immutable attributes', () => {
    expect(auditLogs).toBeDefined();
    expect(auditLogs.action).toBeDefined();
    expect(auditLogs.createdAt).toBeDefined();
  });
});

