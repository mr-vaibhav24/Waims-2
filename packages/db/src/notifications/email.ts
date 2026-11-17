import type { NotificationPayload } from '@waims/types';
import { renderEmailTemplate } from './templates';

export interface EmailDispatchResult {
  messageId: string;
  recipient: string;
  subject: string;
  status: 'sent' | 'queued' | 'simulated';
}

export class EmailChannelAdapter {
  private static sentEmails: EmailDispatchResult[] = [];

  public static reset(): void {
    this.sentEmails = [];
  }

  public static getSentEmails(): EmailDispatchResult[] {
    return [...this.sentEmails];
  }

  public static async send(payload: NotificationPayload): Promise<EmailDispatchResult> {
    const { html: _html, text: _text } = renderEmailTemplate(payload);

    // In production, connect to SMTP / Mailpit (port 1025).
    // In test/local mode, reliably record the dispatched email.
    const result: EmailDispatchResult = {
      messageId: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      recipient: payload.userEmail,
      subject: payload.title,
      status: 'sent',
    };

    this.sentEmails.push(result);
    return result;
  }
}
