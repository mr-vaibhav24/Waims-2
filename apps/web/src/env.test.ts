import { describe, it, expect } from 'vitest';
import { env } from './env';

describe('Web Environment Configuration', () => {
  it('loads valid environment variables', () => {
    expect(env.NODE_ENV).toBeDefined();
    expect(env.DATABASE_URL).toContain('postgresql://');
    expect(env.NEXT_PUBLIC_APP_URL).toBeDefined();
  });
});

