import { describe, it, expect } from 'vitest';
import { UserRoleSchema, BookSchema, WorkerJobRequestSchema } from './index';

describe('Shared Schemas', () => {
  it('validates 9 system user roles correctly', () => {
    expect(UserRoleSchema.parse('reader')).toBe('reader');
    expect(UserRoleSchema.parse('super_admin')).toBe('super_admin');
    expect(() => UserRoleSchema.parse('invalid_role')).toThrow();
  });

  it('validates book schema with defaults', () => {
    const book = BookSchema.parse({
      id: '123e4567-e89b-12d3-a456-426614174000',
      title: 'Advances in Quantum Computing',
      slug: 'advances-quantum-computing',
      authorId: '123e4567-e89b-12d3-a456-426614174001'
    });
    expect(book.status).toBe('draft');
    expect(book.capacityPages).toBe(200);
  });

  it('validates worker job payload', () => {
    const job = WorkerJobRequestSchema.parse({
      jobId: '123e4567-e89b-12d3-a456-426614174002',
      type: 'qrate_analysis',
      payload: { manuscriptId: 'ms-101' }
    });
    expect(job.type).toBe('qrate_analysis');
  });
});

