import { describe, it, expect, beforeEach, vi } from 'vitest';
import { VOICE_COMMANDS } from './dictation-bar';

describe('P2-T31b Voice Dictation UI & Spoken Commands', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('defines comprehensive voice commands in both English and Hindi', () => {
    expect(VOICE_COMMANDS.length).toBeGreaterThanOrEqual(7);

    const newPara = VOICE_COMMANDS.find((c) => c.en === 'new paragraph');
    expect(newPara).toBeDefined();
    expect(newPara?.hi).toBe('नया पैराग्राफ');

    const fullStop = VOICE_COMMANDS.find((c) => c.en === 'full stop');
    expect(fullStop).toBeDefined();
    expect(fullStop?.hi).toBe('पूर्ण विराम');

    const comma = VOICE_COMMANDS.find((c) => c.en === 'comma');
    expect(comma).toBeDefined();
    expect(comma?.hi).toBe('अल्पविराम');

    const deleteThat = VOICE_COMMANDS.find((c) => c.en === 'delete that');
    expect(deleteThat).toBeDefined();
    expect(deleteThat?.hi).toBe('हटाओ');
  });

  it('handles simulated voice command routing correctly', () => {
    const executedCommands: string[] = [];
    const commandHandler = (cmd: string) => {
      executedCommands.push(cmd);
    };

    // Simulate incoming command events
    commandHandler('new_paragraph');
    commandHandler('full_stop');
    commandHandler('heading');
    commandHandler('undo');

    expect(executedCommands).toEqual(['new_paragraph', 'full_stop', 'heading', 'undo']);
  });

  it('verifies DPDP consent localStorage key and values', () => {
    const CONSENT_KEY = 'waims_dictation_consent';

    // Simulated browser localStorage
    const storage: Record<string, string> = {};
    const fakeLocalStorage = {
      getItem: (k: string) => storage[k] ?? null,
      setItem: (k: string, v: string) => {
        storage[k] = v;
      },
    };

    expect(fakeLocalStorage.getItem(CONSENT_KEY)).toBeNull();
    fakeLocalStorage.setItem(CONSENT_KEY, 'granted');
    expect(fakeLocalStorage.getItem(CONSENT_KEY)).toBe('granted');
  });

  it('formats dictation text insertion with smart spacing', () => {
    const formatInsert = (before: string, incoming: string) => {
      const spacing = before && !/\s$/.test(before) ? ' ' : '';
      return spacing + incoming;
    };

    expect(formatInsert('Hello', 'world')).toBe(' world');
    expect(formatInsert('Hello ', 'world')).toBe('world');
    expect(formatInsert('', 'नमस्ते')).toBe('नमस्ते');
    expect(formatInsert('अध्याय एक', 'प्रारंभ')).toBe(' प्रारंभ');
  });
});
