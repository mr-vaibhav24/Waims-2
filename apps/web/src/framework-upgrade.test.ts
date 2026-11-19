import { describe, it, expect } from 'vitest';
import rootPkg from '../../../package.json';
import webPkg from '../package.json';
import typesPkg from '../../../packages/types/package.json';

describe('Framework & Dependency Upgrades (S9)', () => {
  it('pins turbo to latest stable 2.11.x', () => {
    expect(rootPkg.devDependencies.turbo).toBe('2.11.13');
  });

  it('keeps zod on compatible 3.x line to preserve schema defaults and inference', () => {
    expect(webPkg.dependencies.zod).toMatch(/^\^?3\./);
    expect(typesPkg.dependencies.zod).toMatch(/^\^?3\./);
  });

  it('verifies non-breaking UI and helper upgrades', () => {
    expect(webPkg.dependencies['perfect-freehand']).toBe('1.2.3');
    expect(webPkg.dependencies['lucide-react']).toMatch(/^\^1\./);
  });

  it('ensures React 19 consistency in web workspace', () => {
    expect(webPkg.dependencies.react).toBe('^19.0.0');
    expect(webPkg.dependencies['react-dom']).toBe('^19.0.0');
  });
});
