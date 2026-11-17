import { describe, it, expect } from 'vitest';
import { Button } from './button';

describe('Button component', () => {
  it('is defined and exports displayName', () => {
    expect(Button).toBeDefined();
    expect(Button.displayName).toBe('Button');
  });
});

