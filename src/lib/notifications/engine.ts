import crypto from 'crypto';
import { getDb } from '@/lib/db';

export interface NotificationPayload {
  userId: string;
  monitorId: string;
  dedupKey: string;
  title: string;
  body: string;
}

export interface NotificationDispatchResult {
  sentChannels: string[];
  deduplicated: boolean;
}

export function dispatchVacancyNotification(
  payload: NotificationPayload
): NotificationDispatchResult {
  const db = getDb();

  const existing = db
    .prepare('SELECT id FROM notifications WHERE user_id = ? AND dedup_key = ?')
    .get(payload.userId, payload.dedupKey);

  if (existing) {
    return { sentChannels: [], deduplicated: true };
  }

  const prefs = db
    .prepare(
      'SELECT push_enabled, sms_enabled, email_enabled, email_address FROM notification_preferences WHERE user_id = ?'
    )
    .get(payload.userId) as
    | {
        push_enabled: number;
        sms_enabled: number;
        email_enabled: number;
        email_address: string | null;
      }
    | undefined;

  const channels: string[] = ['in_app'];
  if (!prefs || prefs.push_enabled) channels.push('push');
  if (!prefs || prefs.sms_enabled) channels.push('sms');
  if (prefs?.email_enabled && prefs.email_address) channels.push('email');

  const now = new Date().toISOString();
  const insertStmt = db.prepare(
    `INSERT INTO notifications (id, user_id, monitor_id, dedup_key, channel, title, body, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'sent', ?)`
  );

  // Record primary notification with dedup_key
  insertStmt.run(
    crypto.randomUUID(),
    payload.userId,
    payload.monitorId,
    payload.dedupKey,
    channels[0],
    payload.title,
    payload.body,
    now
  );

  return { sentChannels: channels, deduplicated: false };
}
