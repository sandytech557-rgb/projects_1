import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';
import { getDb } from '@/lib/db';
import { generateSecureToken, sha256 } from '@/lib/security/crypto';

export const SESSION_COOKIE_NAME = 'railseat_session';
const SESSION_TTL_DAYS = 7;

export interface SessionUser {
  id: string;
  phone: string;
  fullName: string | null;
  role: 'passenger' | 'admin';
  sessionId: string;
}

export function createSession(
  userId: string,
  meta?: {
    userAgent?: string | null;
    ipAddress?: string | null;
    phone?: string;
    fullName?: string | null;
    role?: 'passenger' | 'admin';
  }
): { rawToken: string; expiresAt: string } {
  const db = getDb();
  const sessionId = crypto.randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const secret = process.env.SESSION_SECRET || 'dev-session-secret-change-in-prod';
  const payload = Buffer.from(
    JSON.stringify({
      id: userId,
      phone: meta?.phone || '',
      fullName: meta?.fullName ?? null,
      role: meta?.role || 'passenger',
      sessionId,
      exp: new Date(expiresAt).getTime(),
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const rawToken = `${payload}.${sig}`;
  const tokenHash = sha256(rawToken);

  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, user_agent, ip_address, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    sessionId,
    userId,
    tokenHash,
    meta?.userAgent ?? null,
    meta?.ipAddress ?? null,
    expiresAt,
    now.toISOString()
  );

  return { rawToken, expiresAt };
}

export function getSessionUserFromToken(rawToken: string | undefined | null): SessionUser | null {
  if (!rawToken) return null;
  const db = getDb();
  const tokenHash = sha256(rawToken);
  const row = db
    .prepare(
      `SELECT s.id as session_id, s.expires_at, s.revoked_at, u.id, u.phone, u.full_name, u.role
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | {
        session_id: string;
        expires_at: string;
        revoked_at: string | null;
        id: string;
        phone: string;
        full_name: string | null;
        role: 'passenger' | 'admin';
      }
    | undefined;

  if (row) {
    if (row.revoked_at) return null;
    if (new Date(row.expires_at).getTime() <= Date.now()) return null;
    return {
      id: row.id,
      phone: row.phone,
      fullName: row.full_name,
      role: row.role,
      sessionId: row.session_id,
    };
  }

  // Stateless HMAC fallback for serverless containers (e.g. Vercel)
  const parts = rawToken.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const secret = process.env.SESSION_SECRET || 'dev-session-secret-change-in-prod';
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const a = Buffer.from(sig, 'hex');
  const b = Buffer.from(expectedSig, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      id: string;
      phone: string;
      fullName: string | null;
      role: 'passenger' | 'admin';
      sessionId: string;
      exp: number;
    };
    if (!parsed.id || parsed.exp <= Date.now()) return null;
    return {
      id: parsed.id,
      phone: parsed.phone,
      fullName: parsed.fullName,
      role: parsed.role,
      sessionId: parsed.sessionId,
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return getSessionUserFromToken(token);
}

export function revokeSessionById(sessionId: string): void {
  const db = getDb();
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    sessionId
  );
}

export function revokeAllUserSessions(userId: string): void {
  const db = getDb();
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(
    new Date().toISOString(),
    userId
  );
}

export function verifyCsrfOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (!origin || !host) return true; // Same-origin non-browser or server-to-server
  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || '127.0.0.1';
}
