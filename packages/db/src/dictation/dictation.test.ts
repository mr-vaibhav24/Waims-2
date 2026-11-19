import { describe, expect, it } from 'vitest';
import { createDictationToken, verifyDictationToken } from './token';

describe('Dictation Token Service (P2-T31)', () => {
  it('creates and verifies a valid short-lived dictation token', () => {
    const token = createDictationToken('author-123', 'project-abc', 60);
    expect(token).toBeDefined();
    expect(token.split(':')).toHaveLength(4);

    const result = verifyDictationToken(token);
    expect(result.valid).toBe(true);
    expect(result.userId).toBe('author-123');
    expect(result.projectId).toBe('project-abc');
    expect(result.expired).toBe(false);
  });

  it('rejects tampered tokens', () => {
    const token = createDictationToken('author-123', 'project-abc', 60);
    const tampered = token.replace('author-123', 'author-999');
    const result = verifyDictationToken(tampered);
    expect(result.valid).toBe(false);
  });

  it('detects expired tokens', () => {
    // Expire immediately with negative TTL
    const token = createDictationToken('author-123', 'project-abc', -5);
    const result = verifyDictationToken(token);
    expect(result.valid).toBe(false);
    expect(result.expired).toBe(true);
    expect(result.userId).toBe('author-123');
  });

  it('rejects malformed token strings', () => {
    expect(verifyDictationToken('')).toEqual({ valid: false });
    expect(verifyDictationToken('invalid-token')).toEqual({ valid: false });
    expect(verifyDictationToken('a:b:c')).toEqual({ valid: false });
  });
});
