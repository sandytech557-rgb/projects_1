import crypto from 'crypto';
import { getDb } from './index';
import { encryptSensitive, maskPnr, sha256 } from '../security/crypto';

export function seedDemoData(): void {
  const db = getDb();
  const now = new Date().toISOString();

  const existing = db.prepare('SELECT id FROM users WHERE phone = ?').get('+919876543210');
  if (existing) return;

  const userId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO users (id, phone, full_name, role, consent_accepted_at, created_at, updated_at)
     VALUES (?, ?, ?, 'passenger', ?, ?, ?)`
  ).run(userId, '+919876543210', 'Priya Nair', now, now, now);

  db.prepare('INSERT INTO notification_preferences (user_id, updated_at) VALUES (?, ?)').run(
    userId,
    now
  );

  const demoPnr = '2415678901';
  db.prepare(
    `INSERT INTO pnr_monitors (
      id, user_id, pnr_hash, pnr_encrypted, pnr_masked, passenger_name_encrypted,
      train_number, train_name, journey_date, boarding_station, destination_station,
      coach_number, coach_type, berth_number, rac_number, booking_status, current_status,
      chart_status, monitoring_active, consent_given, data_source, last_checked_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 'demo', ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    userId,
    sha256(demoPnr),
    encryptSensitive(demoPnr),
    maskPnr(demoPnr),
    encryptSensitive('Priya Nair (Demo)'),
    '12302',
    'Howrah Rajdhani Express',
    now.slice(0, 10),
    'NDLS',
    'HWH',
    'B4',
    '3A',
    23,
    12,
    'RAC 18',
    'RAC 12 / B4 / 23 (SL)',
    'Chart Prepared',
    now,
    now,
    now
  );
}
