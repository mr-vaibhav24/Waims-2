import type { NotificationPayload } from '@waims/types';
import { defaultNotificationStore } from './store';
import { EmailChannelAdapter } from './email';
import { defaultNotificationQueue } from './queue';
import { WhatsAppChannelAdapter } from './whatsapp';

export interface NotifyResult {
  success: boolean;
  channelsSent: string[];
  skippedChannels: string[];
}

export class NotificationService {
  /**
   * Unified notification dispatcher used across all WAIMS features.
   */
  public static async notify(
    payload: NotificationPayload,
    options?: { nowMs?: number }
  ): Promise<NotifyResult> {
    const prefs = defaultNotificationStore.getPreferences(payload.userId);
    const channelsSent: string[] = [];
    const skippedChannels: string[] = [];

    const requestedChannels = payload.channels || ['email', 'in_app'];
    let emailAlreadySent = false;

    for (const channel of requestedChannels) {
      if (channel === 'email') {
        // Security is always delivered. Other categories respect user opt-out.
        const isOptedOut =
          payload.category !== 'security' && !prefs.email[payload.category as keyof typeof prefs.email];

        if (isOptedOut) {
          skippedChannels.push('email (opted-out)');
        } else {
          defaultNotificationQueue.enqueue(payload);
          await EmailChannelAdapter.send(payload);
          channelsSent.push('email');
          emailAlreadySent = true;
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
        const waRes = await WhatsAppChannelAdapter.send(payload, { nowMs: options?.nowMs });
        if (waRes.sent) {
          channelsSent.push('whatsapp');
        } else {
          skippedChannels.push(`whatsapp (${waRes.reason ?? 'skipped'})`);
          // P6-T06 acceptance criterion: automatic fallback to email if WhatsApp fails / deferred
          if (!emailAlreadySent) {
            defaultNotificationQueue.enqueue(payload);
            await EmailChannelAdapter.send(payload);
            channelsSent.push('email (whatsapp-fallback)');
            emailAlreadySent = true;
          }
        }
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
