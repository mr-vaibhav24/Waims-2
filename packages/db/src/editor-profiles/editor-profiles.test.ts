import { describe, it, expect, beforeEach } from 'vitest';
import { isEditorCurrentlyAvailable } from '@waims/types';
import { EditorProfileError, defaultEditorProfileStore } from './store';

describe('P2-T22 Editor Roles & Profiles Store', () => {
  beforeEach(() => {
    defaultEditorProfileStore.clear();
  });

  it('creates junior & senior editor profiles, marks editors on leave unavailable, and protects the last senior editor', async () => {
    const senior = await defaultEditorProfileStore.upsertProfile(
      {
        userId: 'ed-senior-1',
        displayName: 'Meera Nair',
        email: 'meera@waims.org',
        tier: 'senior',
        languages: ['en', 'hi'],
        streams: ['Physics', 'Mathematics'],
        weeklyCapacityPoints: 25,
      },
      'super-admin-1'
    );
    expect(senior.tier).toBe('senior');
    expect(isEditorCurrentlyAvailable(senior)).toBe(true);

    const futureLeave = new Date(Date.now() + 3 * 86_400_000).toISOString();
    const juniorOnLeave = await defaultEditorProfileStore.upsertProfile(
      {
        userId: 'ed-junior-1',
        displayName: 'Rohan Verma',
        email: 'rohan@waims.org',
        tier: 'junior',
        languages: ['hi'],
        streams: ['Literature'],
        weeklyCapacityPoints: 15,
        status: 'available',
        leaveUntil: futureLeave,
      },
      'super-admin-1'
    );
    expect(juniorOnLeave.status).toBe('on_leave');
    expect(isEditorCurrentlyAvailable(juniorOnLeave)).toBe(false);

    // Filtering availableOnly excludes the editor on leave
    const available = defaultEditorProfileStore.listEditors({ availableOnly: true });
    expect(available.map((e) => e.userId)).toEqual(['ed-senior-1']);

    // Cannot demote the last senior editor -> 409 LAST_SENIOR_EDITOR
    await expect(
      defaultEditorProfileStore.patchProfile('ed-senior-1', { tier: 'junior' }, 'super-admin-1')
    ).rejects.toThrow(EditorProfileError);

    // Adding a second senior editor allows demoting the first
    await defaultEditorProfileStore.upsertProfile(
      {
        userId: 'ed-senior-2',
        displayName: 'Suresh Iyer',
        email: 'suresh@waims.org',
        tier: 'senior',
        languages: ['en'],
        weeklyCapacityPoints: 20,
      },
      'super-admin-1'
    );
    const demoted = await defaultEditorProfileStore.patchProfile(
      'ed-senior-1',
      { tier: 'junior' },
      'super-admin-1'
    );
    expect(demoted?.tier).toBe('junior');
  });

  it('tracks turnaround/decision stats and dedicated enterprise/institution client POCs', async () => {
    await defaultEditorProfileStore.upsertProfile(
      {
        userId: 'ed-primary',
        displayName: 'Kavita Rao',
        email: 'kavita@waims.org',
        tier: 'senior',
        languages: ['en', 'hi'],
        weeklyCapacityPoints: 30,
      },
      'super-admin-1'
    );
    await defaultEditorProfileStore.upsertProfile(
      {
        userId: 'ed-backup',
        displayName: 'Arjun Mehta',
        email: 'arjun@waims.org',
        tier: 'junior',
        languages: ['en'],
        weeklyCapacityPoints: 20,
      },
      'super-admin-1'
    );

    const mapping = await defaultEditorProfileStore.setDedicatedClient(
      'inst-iit-delhi',
      {
        clientName: 'IIT Delhi Press',
        clientType: 'institution',
        primaryEditorId: 'ed-primary',
        backupEditorId: 'ed-backup',
      },
      'super-admin-1'
    );
    expect(mapping.primaryEditorId).toBe('ed-primary');
    expect(mapping.backupEditorId).toBe('ed-backup');

    defaultEditorProfileStore.recordReviewOutcome('ed-primary', 'approved', 12);
    defaultEditorProfileStore.recordReviewOutcome('ed-primary', 'changes_requested', 24);
    const stats = defaultEditorProfileStore.getEditor('ed-primary');
    expect(stats?.approvalsCount).toBe(1);
    expect(stats?.changesRequestedCount).toBe(1);
    expect(stats?.avgTurnaroundHours).toBe(18);
  });
});
