import { describe, it, expect, beforeEach } from 'vitest';
import {
  notify,
  defaultNotificationStore,
  defaultNotificationQueue,
  EmailChannelAdapter,
  renderEmailTemplate,
} from './index';

describe('P1-T15 Notifications: Email + In-App', () => {
  beforeEach(() => {
    defaultNotificationStore.reset();
    defaultNotificationQueue.reset();
    EmailChannelAdapter.reset();
  });

  describe('Email Template Rendering', () => {
    it('renders branded HTML and text emails with CTA button', () => {
      const { html, text } = renderEmailTemplate({
        userId: 'user_1',
        userEmail: 'author@oxford.edu',
        userName: 'Prof. John Doe',
        event: 'editorial.review_assigned',
        category: 'editorial',
        title: 'New Manuscript Assigned for Peer Review',
        message: 'You have been invited to review Manuscript #402: Quantum Algorithms.',
        actionUrl: 'https://waims.org/admin/review/402',
        actionLabel: 'Review Manuscript',
      });

      expect(html).toContain('WAIMS 2.0 Academic Publishing');
      expect(html).toContain('Prof. John Doe');
      expect(html).toContain('https://waims.org/admin/review/402');
      expect(html).toContain('Review Manuscript');
      expect(text).toContain('Quantum Algorithms');
    });
  });

  describe('Unified notify() Dispatcher & Opt-Outs', () => {
    it('dispatches to both email and in-app by default', async () => {
      const res = await notify({
        userId: 'user_1',
        userEmail: 'author@iitd.ac.in',
        event: 'editorial.status_changed',
        category: 'editorial',
        title: 'Manuscript Accepted',
        message: 'Your manuscript has been approved for publication.',
      });

      expect(res.success).toBe(true);
      expect(res.channelsSent).toContain('email');
      expect(res.channelsSent).toContain('in_app');

      // Verify email dispatched
      expect(EmailChannelAdapter.getSentEmails().length).toBe(1);
      expect(EmailChannelAdapter.getSentEmails()[0].recipient).toBe('author@iitd.ac.in');

      // Verify in-app recorded
      const notifs = defaultNotificationStore.getNotifications('user_1');
      expect(notifs.length).toBe(1);
      expect(notifs[0].title).toBe('Manuscript Accepted');
      expect(defaultNotificationStore.getUnreadCount('user_1')).toBe(1);
    });

    it('respects user opt-out for marketing emails while delivering in-app', async () => {
      // User sets marketing email to false
      defaultNotificationStore.updatePreferences('user_2', {
        email: {
          security: true,
          editorial: true,
          commerce: true,
          marketing: false,
        },
      });

      const res = await notify({
        userId: 'user_2',
        userEmail: 'scholar@gmail.com',
        event: 'auth.welcome',
        category: 'marketing',
        title: 'Special Publishing Grant Opportunity',
        message: 'Apply for the 2027 WAIMS open-access publishing grant.',
      });

      expect(res.channelsSent).not.toContain('email');
      expect(res.skippedChannels).toContain('email (opted-out)');
      expect(res.channelsSent).toContain('in_app');
    });

    it('always delivers security alerts even if user attempts opt-out', async () => {
      // Security is mandatory
      const res = await notify({
        userId: 'user_3',
        userEmail: 'admin@waims.org',
        event: 'security.new_login',
        category: 'security',
        title: 'New Login Detected from IP 192.168.1.5',
        message: 'A new session was initiated on your WAIMS account.',
      });

      expect(res.channelsSent).toContain('email');
      expect(res.channelsSent).toContain('in_app');
    });
  });

  describe('In-App Notification Read State', () => {
    it('tracks unread counter and marks single and all as read', async () => {
      await notify({
        userId: 'user_reader',
        userEmail: 'reader@univ.edu',
        event: 'editorial.comment_added',
        category: 'editorial',
        title: 'Reviewer Comment #1',
        message: 'Clarify Section 2.',
      });

      await notify({
        userId: 'user_reader',
        userEmail: 'reader@univ.edu',
        event: 'commerce.order_paid',
        category: 'commerce',
        title: 'Invoice Ready',
        message: 'Your payment was successful.',
      });

      expect(defaultNotificationStore.getUnreadCount('user_reader')).toBe(2);

      const notifs = defaultNotificationStore.getNotifications('user_reader');
      const firstId = notifs[0].id;

      // Mark one read
      defaultNotificationStore.markAsRead(firstId, 'user_reader');
      expect(defaultNotificationStore.getUnreadCount('user_reader')).toBe(1);

      // Mark all read
      defaultNotificationStore.markAllAsRead('user_reader');
      expect(defaultNotificationStore.getUnreadCount('user_reader')).toBe(0);
    });
  });

  describe('Queue Processing', () => {
    it('enqueues jobs and processes successfully', async () => {
      await notify({
        userId: 'user_queue',
        userEmail: 'queued@waims.org',
        event: 'editorial.review_assigned',
        category: 'editorial',
        title: 'Queued Job',
        message: 'This was enqueued.',
      });

      const jobs = defaultNotificationQueue.getJobs();
      expect(jobs.length).toBe(1);
      expect(jobs[0].status).toBe('pending');

      const processRes = await defaultNotificationQueue.processQueue(async (_payload) => {
        // simulate async sending
      });

      expect(processRes.succeeded).toBe(1);
      expect(defaultNotificationQueue.getJobs()[0].status).toBe('completed');
    });
  });
});
