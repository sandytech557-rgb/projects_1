import crypto from 'crypto';
import { getDb } from '@/lib/db';

const FORBIDDEN_KEYS = new Set(['pnr', 'otp', 'password', 'token', 'secret']);

function sanitizeMetadata(meta?: Record<string, unknown>): string | null {
  if (!meta) return null;
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (FORBIDDEN_KEYS.has(k.toLowerCase())) {
      clean[k] = '[REDACTED]';
    } else {
      clean[k] = v;
    }
  }
  return JSON.stringify(clean);
}

export function logAuditEvent(params: {
  userId?: string | null;
  action: string;
  severity?: 'info' | 'warn' | 'alert';
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}): void {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO audit_logs (id, user_id, action, severity, metadata_json, ip_address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      params.userId ?? null,
      params.action,
      params.severity ?? 'info',
      sanitizeMetadata(params.metadata),
      params.ipAddress ?? null,
      new Date().toISOString()
    );
  } catch {
    // Audit logging should never crash the primary request path
  }
}
