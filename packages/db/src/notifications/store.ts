import { randomUUID } from 'node:crypto';
import type {
  InAppNotification,
  NotificationPayload,
  NotificationPreferences,
} from '@waims/types';

export class InAppNotificationStore {
  private notifications: Map<string, InAppNotification[]> = new Map();
  private preferences: Map<string, NotificationPreferences> = new Map();

  public reset(): void {
    this.notifications.clear();
    this.preferences.clear();
  }

  public addNotification(payload: NotificationPayload): InAppNotification {
    const notif: InAppNotification = {
      id: payload.id || randomUUID(),
      userId: payload.userId,
      category: payload.category,
      event: payload.event,
      title: payload.title,
      message: payload.message,
      actionUrl: payload.actionUrl,
      actionLabel: payload.actionLabel,
      isRead: false,
      readAt: null,
      createdAt: payload.createdAt || new Date().toISOString(),
    };

    const userNotifs = this.notifications.get(payload.userId) || [];
    userNotifs.unshift(notif); // newest first
    this.notifications.set(payload.userId, userNotifs);
    return notif;
  }

  public getNotifications(userId: string, limit = 50): InAppNotification[] {
    const list = this.notifications.get(userId) || [];
    return list.slice(0, limit);
  }

  public getUnreadCount(userId: string): number {
    const list = this.notifications.get(userId) || [];
    return list.filter((n) => !n.isRead).length;
  }

  public markAsRead(notificationId: string, userId: string): boolean {
    const list = this.notifications.get(userId) || [];
    const target = list.find((n) => n.id === notificationId);
    if (target && !target.isRead) {
      target.isRead = true;
      target.readAt = new Date().toISOString();
      return true;
    }
    return false;
  }

  public markAllAsRead(userId: string): number {
    const list = this.notifications.get(userId) || [];
    let count = 0;
    const now = new Date().toISOString();
    for (const n of list) {
      if (!n.isRead) {
        n.isRead = true;
        n.readAt = now;
        count++;
      }
    }
    return count;
  }

  public getPreferences(userId: string): NotificationPreferences {
    const existing = this.preferences.get(userId);
    if (existing) return existing;

    // Default preferences: security mandatory, editorial & commerce on, marketing opt-out
    const defaults: NotificationPreferences = {
      userId,
      email: {
        security: true,
        editorial: true,
        commerce: true,
        marketing: false,
      },
      inApp: {
        security: true,
        editorial: true,
        commerce: true,
        marketing: true,
      },
      whatsapp: {
        enabled: false,
        editorial: false,
        commerce: false,
      },
    };
    this.preferences.set(userId, defaults);
    return defaults;
  }

  public updatePreferences(userId: string, updates: Partial<NotificationPreferences>): NotificationPreferences {
    const current = this.getPreferences(userId);
    const updated: NotificationPreferences = {
      ...current,
      ...updates,
      userId,
      email: {
        ...current.email,
        ...(updates.email || {}),
        security: true, // Security is always mandatory (cannot opt out)
      },
      inApp: {
        ...current.inApp,
        ...(updates.inApp || {}),
        security: true,
      },
    };
    this.preferences.set(userId, updated);
    return updated;
  }
}

export const defaultNotificationStore = new InAppNotificationStore();
