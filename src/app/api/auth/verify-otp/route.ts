import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { normalizeIndianPhone, verifyOtpChallenge } from '@/lib/auth/otp';
import {
  createSession,
  getClientIp,
  SESSION_COOKIE_NAME,
  verifyCsrfOrigin,
} from '@/lib/auth/session';
import { getDb } from '@/lib/db';
import { logAuditEvent } from '@/lib/security/audit';
import { verifyOtpHash } from '@/lib/security/crypto';

const VerifyOtpSchema = z.object({
  phone: z.string().min(10).max(15),
  otp: z.string().length(6),
  fullName: z.string().max(80).optional(),
  consentAccepted: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = VerifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid OTP verification payload' }, { status: 400 });
    }

    const ipAddress = getClientIp(req);
    let verification = verifyOtpChallenge({
      phone: parsed.data.phone,
      otp: parsed.data.otp,
      ipAddress,
    });

    // Stateless signed OTP cookie fallback for Vercel serverless containers
    if (!verification.ok) {
      const otpCtx = req.cookies.get('railseat_otp_ctx')?.value;
      const normalized = normalizeIndianPhone(parsed.data.phone);
      if (otpCtx && normalized) {
        const [payload, sig] = otpCtx.split('.');
        if (payload && sig) {
          const secret = process.env.OTP_HMAC_SECRET || 'dev-otp-hmac-secret-change-in-prod';
          const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
          const a = Buffer.from(sig, 'hex');
          const b = Buffer.from(expectedSig, 'hex');
          if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
            try {
              const ctx = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
                phone: string;
                otpHash: string;
                expiresAt: number;
              };
              if (
                ctx.phone === normalized &&
                ctx.expiresAt > Date.now() &&
                verifyOtpHash(normalized, parsed.data.otp.trim(), ctx.otpHash)
              ) {
                verification = { ok: true, phone: normalized };
              }
            } catch {
              // ignore malformed cookie
            }
          }
        }
      }
    }

    if (!verification.ok || !verification.phone) {
      return NextResponse.json({ error: verification.error }, { status: 401 });
    }

    const db = getDb();
    const now = new Date().toISOString();
    let user = db
      .prepare('SELECT id, phone, full_name, role FROM users WHERE phone = ?')
      .get(verification.phone) as
      | { id: string; phone: string; full_name: string | null; role: 'passenger' | 'admin' }
      | undefined;

    const adminPhones = (process.env.ADMIN_PHONES || '+919999999999')
      .split(',')
      .map((p) => p.trim());
    const assignedRole = adminPhones.includes(verification.phone) ? 'admin' : 'passenger';

    if (!user) {
      const userId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO users (id, phone, full_name, role, consent_accepted_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        userId,
        verification.phone,
        parsed.data.fullName?.trim() || null,
        assignedRole,
        parsed.data.consentAccepted ? now : null,
        now,
        now
      );

      db.prepare(
        `INSERT INTO notification_preferences (user_id, updated_at) VALUES (?, ?)`
      ).run(userId, now);

      user = {
        id: userId,
        phone: verification.phone,
        full_name: parsed.data.fullName?.trim() || null,
        role: assignedRole,
      };
    }

    const { rawToken, expiresAt } = createSession(user.id, {
      userAgent: req.headers.get('user-agent'),
      ipAddress,
      phone: user.phone,
      fullName: user.full_name,
      role: user.role,
    });

    logAuditEvent({
      userId: user.id,
      action: 'user_logged_in',
      severity: 'info',
      ipAddress,
    });

    const res = NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        phone: user.phone,
        fullName: user.full_name,
        role: user.role,
      },
    });

    res.cookies.set(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      expires: new Date(expiresAt),
    });

    return res;
  } catch {
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}
