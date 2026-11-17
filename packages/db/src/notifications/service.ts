import type { NotificationPayload } from '@waims/types';
import { defaultNotificationStore } from './store';
import { EmailChannelAdapter } from './email';
import { defaultNotificationQueue } from './queue';

export interface NotifyResult {
  success: boolean;
  channelsSent: string[];
  skippedChannels: string[];
}

export class NotificationService {
  /**
   * Unified notification dispatcher used across all WAIMS features.
   */
  public static async notify(payload: NotificationPayload): Promise<NotifyResult> {
    const prefs = defaultNotificationStore.getPreferences(payload.userId);
    const channelsSent: string[] = [];
    const skippedChannels: string[] = [];

    const requestedChannels = payload.channels || ['email', 'in_app'];

    for (const channel of requestedChannels) {
      if (channel === 'email') {
        // Security is always delivered. Other categories respect user opt-out.
        const isOptedOut =
          payload.category !== 'security' && !prefs.email[payload.category as keyof typeof prefs.email];

        if (isOptedOut) {
          skippedChannels.push('email (opted-out)');
        } else {
          // Enqueue for background sending
          defaultNotificationQueue.enqueue(payload);
          await EmailChannelAdapter.send(payload);
          channelsSent.push('email');
        }
      } else if (channel === 'in_app') {
        const isOptedOut =
          payload.category !== 'security' && !prefs.inApp[payload.category as keyof typeof prefs.inApp];

        if (isOptedOut) {
          skippedChannels.push('in_app (opted-out)');
        } else {
          defaultNotificationStore.addNotification(payload);
          channelsSent.push('in_app');
        }
      } else if (channel === 'whatsapp') {
        // Channel adapter ready for Phase 6/7
        skippedChannels.push('whatsapp (deferred-phase6)');
      }
    }

    return {
      success: channelsSent.length > 0,
      channelsSent,
      skippedChannels,
    };
  }
}

export const notify = NotificationService.notify;
