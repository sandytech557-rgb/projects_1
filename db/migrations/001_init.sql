-- RailSeat Alert Database Schema (SQLite & PostgreSQL compatible concepts)
-- Sensitive fields (pnr_encrypted, passenger_name_encrypted) are encrypted at rest using AES-256-GCM.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  phone TEXT NOT NULL UNIQUE,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'passenger', -- 'passenger' | 'admin'
  consent_accepted_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS otp_challenges (
  id TEXT PRIMARY KEY,
  phone TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'login', -- 'login' | 'register'
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  expires_at TEXT NOT NULL,
  resend_available_at TEXT NOT NULL,
  verified_at TEXT,
  ip_address TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_otp_phone_created ON otp_challenges(phone, created_at);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  user_agent TEXT,
  ip_address TEXT,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS pnr_monitors (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  pnr_hash TEXT NOT NULL, -- SHA-256 hash for lookup without storing plaintext
  pnr_encrypted TEXT NOT NULL, -- AES-256-GCM encrypted 10-digit PNR
  pnr_masked TEXT NOT NULL, -- e.g., 241****890
  passenger_name_encrypted TEXT,
  train_number TEXT NOT NULL,
  train_name TEXT NOT NULL,
  journey_date TEXT NOT NULL,
  boarding_station TEXT NOT NULL,
  destination_station TEXT NOT NULL,
  coach_number TEXT NOT NULL,
  coach_type TEXT NOT NULL, -- '3A' | '2A' | '1A' | 'SL' | '3E'
  berth_number INTEGER NOT NULL,
  rac_number INTEGER,
  booking_status TEXT NOT NULL,
  current_status TEXT NOT NULL,
  chart_status TEXT NOT NULL,
  monitoring_active INTEGER NOT NULL DEFAULT 1,
  consent_given INTEGER NOT NULL DEFAULT 1,
  data_source TEXT NOT NULL DEFAULT 'demo',
  last_checked_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_pnr_user ON pnr_monitors(user_id);

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id TEXT PRIMARY KEY,
  push_enabled INTEGER NOT NULL DEFAULT 1,
  sms_enabled INTEGER NOT NULL DEFAULT 1,
  email_enabled INTEGER NOT NULL DEFAULT 0,
  email_address TEXT,
  preferred_berth_types TEXT NOT NULL DEFAULT 'LB,SL', -- comma-separated
  same_coach_only INTEGER NOT NULL DEFAULT 0,
  push_subscription_json TEXT,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  monitor_id TEXT NOT NULL,
  dedup_key TEXT NOT NULL,
  channel TEXT NOT NULL, -- 'push' | 'sms' | 'email' | 'in_app'
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent', -- 'sent' | 'failed' | 'read'
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (monitor_id) REFERENCES pnr_monitors(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedup ON notifications(user_id, dedup_key);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  action TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info', -- 'info' | 'warn' | 'alert'
  metadata_json TEXT, -- Never contains raw PNR or OTP
  ip_address TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  contact_phone TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open', -- 'open' | 'in_progress' | 'resolved'
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 1,
  window_start TEXT NOT NULL
);
