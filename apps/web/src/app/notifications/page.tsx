'use client';

import React, { useState, useEffect } from 'react';
import type { InAppNotification, NotificationPreferences } from '@waims/types';

export default function NotificationsPage() {
  const userId = 'user_author_1';
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeTab, setActiveTab] = useState<'all' | 'unread' | 'preferences'>('all');
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('all');

  const fetchNotifications = async () => {
    try {
      const res = await fetch(`/api/notifications?userId=${userId}`);
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // Mock local fallback
    }
  };

  const fetchPreferences = async () => {
    try {
      const res = await fetch(`/api/notifications/preferences?userId=${userId}`);
      if (res.ok) {
        const data = await res.json();
        setPreferences(data.preferences);
      }
    } catch {
      // Mock local fallback
    }
  };

  useEffect(() => {
    fetchNotifications();
    fetchPreferences();
    const interval = setInterval(fetchNotifications, 10000); // live polling
    return () => clearInterval(interval);
  }, []);

  const handleMarkAsRead = async (id: string) => {
    await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, notificationId: id }),
    });
    fetchNotifications();
  };

  const handleMarkAllRead = async () => {
    await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, markAll: true }),
    });
    fetchNotifications();
  };

  const handleTogglePref = async (channel: 'email' | 'inApp', category: 'editorial' | 'commerce' | 'marketing') => {
    if (!preferences) return;
    const updated = {
      ...preferences,
      [channel]: {
        ...preferences[channel],
        [category]: !preferences[channel][category],
      },
    };
    setPreferences(updated);

    await fetch('/api/notifications/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    });
  };

  const filteredNotifs = notifications.filter((n) => {
    if (activeTab === 'unread' && n.isRead) return false;
    if (filterCategory !== 'all' && n.category !== filterCategory) return false;
    return true;
  });

  return (
    <div style={{ maxWidth: 860, margin: '40px auto', padding: '0 20px', fontFamily: 'system-ui, sans-serif' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, borderBottom: '1px solid #e5e7eb', paddingBottom: 16 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 800, margin: '0 0 6px 0', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span>Notifications</span>
            {unreadCount > 0 && (
              <span style={{ background: '#ef4444', color: '#fff', fontSize: 12, padding: '2px 8px', borderRadius: 999, fontWeight: 700 }}>
                {unreadCount} new
              </span>
            )}
          </h1>
          <p style={{ color: '#6b7280', fontSize: 14, margin: 0 }}>
            Peer review updates, editorial revisions, GST receipts, and security alerts.
          </p>
        </div>

        {unreadCount > 0 && activeTab !== 'preferences' && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            style={{ padding: '6px 14px', borderRadius: 6, border: '1px solid #d1d5db', background: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
          >
            Mark all as read
          </button>
        )}
      </header>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 16, borderBottom: '1px solid #e5e7eb', marginBottom: 24 }}>
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          style={{
            padding: '8px 12px',
            border: 'none',
            background: 'none',
            borderBottom: activeTab === 'all' ? '2px solid #111827' : '2px solid transparent',
            fontWeight: activeTab === 'all' ? 700 : 500,
            cursor: 'pointer',
            fontSize: 14,
          }}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('unread')}
          style={{
            padding: '8px 12px',
            border: 'none',
            background: 'none',
            borderBottom: activeTab === 'unread' ? '2px solid #111827' : '2px solid transparent',
            fontWeight: activeTab === 'unread' ? 700 : 500,
            cursor: 'pointer',
            fontSize: 14,
          }}
        >
          Unread ({unreadCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('preferences')}
          style={{
            padding: '8px 12px',
            border: 'none',
            background: 'none',
            borderBottom: activeTab === 'preferences' ? '2px solid #111827' : '2px solid transparent',
            fontWeight: activeTab === 'preferences' ? 700 : 500,
            cursor: 'pointer',
            fontSize: 14,
          }}
        >
          Preferences
        </button>
      </div>

      {activeTab !== 'preferences' && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
          {['all', 'security', 'editorial', 'commerce', 'marketing'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 600,
                border: '1px solid #d1d5db',
                background: filterCategory === cat ? '#111827' : '#fff',
                color: filterCategory === cat ? '#fff' : '#4b5563',
                cursor: 'pointer',
                textTransform: 'capitalize',
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {activeTab === 'preferences' ? (
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 24 }}>
          <h3 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 16px 0' }}>Channel Opt-Out Preferences</h3>
          <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 20 }}>
            Configure which channels deliver notifications. Security alerts cannot be disabled to protect your account.
          </p>

          {preferences && (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e5e7eb', textAlign: 'left' }}>
                  <th style={{ padding: '8px 0' }}>Notification Category</th>
                  <th style={{ textAlign: 'center', width: 120 }}>Email</th>
                  <th style={{ textAlign: 'center', width: 120 }}>In-App</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '12px 0' }}>
                    <strong>Security Alerts</strong>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>Logins, 2FA prompts, password resets</div>
                  </td>
                  <td style={{ textAlign: 'center' }}>🔒 Mandatory</td>
                  <td style={{ textAlign: 'center' }}>🔒 Mandatory</td>
                </tr>
                <tr style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '12px 0' }}>
                    <strong>Editorial & Review</strong>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>Peer review assignments, status decisions</div>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={preferences.email.editorial}
                      onChange={() => handleTogglePref('email', 'editorial')}
                    />
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={preferences.inApp.editorial}
                      onChange={() => handleTogglePref('inApp', 'editorial')}
                    />
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '12px 0' }}>
                    <strong>Commerce & Invoices</strong>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>Order receipts and GST tax invoices</div>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={preferences.email.commerce}
                      onChange={() => handleTogglePref('email', 'commerce')}
                    />
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={preferences.inApp.commerce}
                      onChange={() => handleTogglePref('inApp', 'commerce')}
                    />
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '12px 0' }}>
                    <strong>Scholarly News & Updates</strong>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>Call for papers and publication highlights</div>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={preferences.email.marketing}
                      onChange={() => handleTogglePref('email', 'marketing')}
                    />
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={preferences.inApp.marketing}
                      onChange={() => handleTogglePref('inApp', 'marketing')}
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div>
          {filteredNotifs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px 20px', color: '#6b7280', background: '#f9fafb', borderRadius: 8, border: '1px dashed #d1d5db' }}>
              No notifications to display.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {filteredNotifs.map((n) => (
                <div
                  key={n.id}
                  style={{
                    padding: 16,
                    borderRadius: 8,
                    border: '1px solid #e5e7eb',
                    background: n.isRead ? '#ffffff' : '#f0fdf4',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      {!n.isRead && (
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#16a34a' }} />
                      )}
                      <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#6b7280' }}>
                        {n.category}
                      </span>
                      <span style={{ fontSize: 11, color: '#9ca3af' }}>• {new Date(n.createdAt).toLocaleDateString()}</span>
                    </div>

                    <div style={{ fontWeight: 700, fontSize: 15, color: '#111827', marginBottom: 4 }}>{n.title}</div>
                    <div style={{ fontSize: 13, color: '#4b5563', lineHeight: 1.4 }}>{n.message}</div>

                    {n.actionUrl && (
                      <div style={{ marginTop: 8 }}>
                        <a
                          href={n.actionUrl}
                          style={{ fontSize: 12, fontWeight: 600, color: '#2563eb', textDecoration: 'none' }}
                        >
                          {n.actionLabel || 'View Details'} →
                        </a>
                      </div>
                    )}
                  </div>

                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkAsRead(n.id)}
                      style={{
                        padding: '4px 8px',
                        border: 'none',
                        background: 'none',
                        color: '#6b7280',
                        fontSize: 12,
                        cursor: 'pointer',
                        marginLeft: 12,
                      }}
                    >
                      Mark read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
