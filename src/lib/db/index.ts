import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

let dbInstance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (dbInstance) {
    return dbInstance;
  }

  const defaultDbPath = process.env.VERCEL
    ? '/tmp/railseat.db'
    : path.join(process.cwd(), 'data', 'railseat.db');
  const dbPath = process.env.DATABASE_PATH || defaultDbPath;
  const dir = path.dirname(dbPath);
  if (dbPath !== ':memory:' && !fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  const migrationPath = path.join(process.cwd(), 'db', 'migrations', '001_init.sql');
  const migrationSql = fs.existsSync(migrationPath)
    ? fs.readFileSync(migrationPath, 'utf-8')
    : `
      CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, phone TEXT NOT NULL UNIQUE, full_name TEXT, role TEXT NOT NULL DEFAULT 'passenger', consent_accepted_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS otp_challenges (id TEXT PRIMARY KEY, phone TEXT NOT NULL, otp_hash TEXT NOT NULL, purpose TEXT NOT NULL DEFAULT 'login', attempts INTEGER NOT NULL DEFAULT 0, max_attempts INTEGER NOT NULL DEFAULT 5, expires_at TEXT NOT NULL, resend_available_at TEXT NOT NULL, verified_at TEXT, ip_address TEXT, created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, user_agent TEXT, ip_address TEXT, expires_at TEXT NOT NULL, revoked_at TEXT, created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS pnr_monitors (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, pnr_hash TEXT NOT NULL, pnr_encrypted TEXT NOT NULL, pnr_masked TEXT NOT NULL, passenger_name_encrypted TEXT, train_number TEXT NOT NULL, train_name TEXT NOT NULL, journey_date TEXT NOT NULL, boarding_station TEXT NOT NULL, destination_station TEXT NOT NULL, coach_number TEXT NOT NULL, coach_type TEXT NOT NULL, berth_number INTEGER NOT NULL, rac_number INTEGER, booking_status TEXT NOT NULL, current_status TEXT NOT NULL, chart_status TEXT NOT NULL, monitoring_active INTEGER NOT NULL DEFAULT 1, consent_given INTEGER NOT NULL DEFAULT 1, data_source TEXT NOT NULL DEFAULT 'demo', last_checked_at TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS notification_preferences (user_id TEXT PRIMARY KEY, push_enabled INTEGER NOT NULL DEFAULT 1, sms_enabled INTEGER NOT NULL DEFAULT 1, email_enabled INTEGER NOT NULL DEFAULT 0, email_address TEXT, preferred_berth_types TEXT NOT NULL DEFAULT 'LB,SL', same_coach_only INTEGER NOT NULL DEFAULT 0, push_subscription_json TEXT, updated_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, monitor_id TEXT NOT NULL, dedup_key TEXT NOT NULL, channel TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'sent', created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS audit_logs (id TEXT PRIMARY KEY, user_id TEXT, action TEXT NOT NULL, severity TEXT NOT NULL DEFAULT 'info', metadata_json TEXT, ip_address TEXT, created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS support_tickets (id TEXT PRIMARY KEY, user_id TEXT, contact_phone TEXT, subject TEXT NOT NULL, message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 1, window_start TEXT NOT NULL);
    `;
  db.exec(migrationSql);

  dbInstance = db;
  return dbInstance;
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
