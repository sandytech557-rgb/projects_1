import crypto from 'crypto';
import { getDb } from '@/lib/db';
import { hashOtp, verifyOtpHash, maskPhone } from '@/lib/security/crypto';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { logAuditEvent } from '@/lib/security/audit';

const OTP_EXPIRY_MINUTES = 5;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_OTP_ATTEMPTS = 5;

export function normalizeIndianPhone(input: string): string | null {
  const cleaned = input.replace(/[\s-]/g, '');
  if (/^\+91[6-9]\d{9}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  return null;
}

export interface RequestOtpResult {
  ok: boolean;
  error?: string;
  retryAfterSeconds?: number;
  expiresInSeconds?: number;
  demoOtp?: string;
  otpHash?: string;
}

export function requestOtpChallenge(params: {
  phone: string;
  purpose: 'login' | 'register';
  ipAddress: string;
}): RequestOtpResult {
  const normalized = normalizeIndianPhone(params.phone);
  if (!normalized) {
    return { ok: false, error: 'Please enter a valid +91 Indian mobile number.' };
  }

  // Rate limit per IP and per phone
  const ipLimit = checkRateLimit(`otp:ip:${params.ipAddress}`, 10, 600);
  if (!ipLimit.allowed) {
    logAuditEvent({
      action: 'otp_rate_limited_ip',
      severity: 'warn',
      metadata: { retryAfter: ipLimit.retryAfterSeconds },
      ipAddress: params.ipAddress,
    });
    return {
      ok: false,
      error: `Too many OTP requests. Please wait ${ipLimit.retryAfterSeconds}s.`,
      retryAfterSeconds: ipLimit.retryAfterSeconds,
    };
  }

  const phoneLimit = checkRateLimit(`otp:phone:${normalized}`, 5, 900);
  if (!phoneLimit.allowed) {
    logAuditEvent({
      action: 'otp_rate_limited_phone',
      severity: 'warn',
      metadata: { phone: maskPhone(normalized) },
      ipAddress: params.ipAddress,
    });
    return {
      ok: false,
      error: `Too many OTP requests for this number. Try again in ${phoneLimit.retryAfterSeconds}s.`,
      retryAfterSeconds: phoneLimit.retryAfterSeconds,
    };
  }

  const db = getDb();
  const latest = db
    .prepare(
      `SELECT resend_available_at FROM otp_challenges
       WHERE phone = ? AND verified_at IS NULL
       ORDER BY created_at DESC LIMIT 1`
    )
    .get(normalized) as { resend_available_at: string } | undefined;

  if (latest) {
    const cooldownRemaining = Math.ceil(
      (new Date(latest.resend_available_at).getTime() - Date.now()) / 1000
    );
    if (cooldownRemaining > 0) {
      return {
        ok: false,
        error: `Please wait ${cooldownRemaining}s before requesting another OTP.`,
        retryAfterSeconds: cooldownRemaining,
      };
    }
  }

  const otp = crypto.randomInt(100000, 999999).toString();
  const otpHashValue = hashOtp(normalized, otp);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000).toISOString();
  const resendAvailableAt = new Date(now.getTime() + RESEND_COOLDOWN_SECONDS * 1000).toISOString();

  db.prepare(
    `INSERT INTO otp_challenges
     (id, phone, otp_hash, purpose, attempts, max_attempts, expires_at, resend_available_at, ip_address, created_at)
     VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    normalized,
    otpHashValue,
    params.purpose,
    MAX_OTP_ATTEMPTS,
    expiresAt,
    resendAvailableAt,
    params.ipAddress,
    now.toISOString()
  );

  logAuditEvent({
    action: 'otp_requested',
    severity: 'info',
    metadata: { phone: maskPhone(normalized), purpose: params.purpose },
    ipAddress: params.ipAddress,
  });

  const isDemoSms = !process.env.SMS_API_KEY || process.env.SMS_PROVIDER === 'demo';
  if (isDemoSms) {
    console.info(`[RailSeat Demo SMS] OTP for ${maskPhone(normalized)}: ${otp}`);
  }

  return {
    ok: true,
    expiresInSeconds: OTP_EXPIRY_MINUTES * 60,
    otpHash: otpHashValue,
    ...(isDemoSms && process.env.NODE_ENV !== 'production' ? { demoOtp: otp } : {}),
  };
}

export interface VerifyOtpResult {
  ok: boolean;
  error?: string;
  phone?: string;
}

export function verifyOtpChallenge(params: {
  phone: string;
  otp: string;
  ipAddress: string;
}): VerifyOtpResult {
  const normalized = normalizeIndianPhone(params.phone);
  if (!normalized) {
    return { ok: false, error: 'Invalid +91 mobile number.' };
  }

  if (!/^\d{6}$/.test(params.otp.trim())) {
    return { ok: false, error: 'OTP must be a 6-digit number.' };
  }

  const db = getDb();
  const challenge = db
    .prepare(
      `SELECT id, otp_hash, attempts, max_attempts, expires_at, verified_at
       FROM otp_challenges
       WHERE phone = ? AND verified_at IS NULL
       ORDER BY created_at DESC LIMIT 1`
    )
    .get(normalized) as
    | {
        id: string;
        otp_hash: string;
        attempts: number;
        max_attempts: number;
        expires_at: string;
        verified_at: string | null;
      }
    | undefined;

  if (!challenge) {
    return { ok: false, error: 'No active OTP found. Please request a new OTP.' };
  }

  if (new Date(challenge.expires_at).getTime() <= Date.now()) {
    return { ok: false, error: 'OTP has expired. Please request a new OTP.' };
  }

  if (challenge.attempts >= challenge.max_attempts) {
    logAuditEvent({
      action: 'otp_max_attempts_exceeded',
      severity: 'alert',
      metadata: { phone: maskPhone(normalized) },
      ipAddress: params.ipAddress,
    });
    return {
      ok: false,
      error: 'Maximum OTP verification attempts exceeded. Please request a new OTP.',
    };
  }

  const isValid = verifyOtpHash(normalized, params.otp.trim(), challenge.otp_hash);
  if (!isValid) {
    db.prepare('UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = ?').run(challenge.id);
    const remaining = challenge.max_attempts - (challenge.attempts + 1);
    logAuditEvent({
      action: 'otp_verification_failed',
      severity: remaining <= 1 ? 'alert' : 'warn',
      metadata: { phone: maskPhone(normalized), remainingAttempts: remaining },
      ipAddress: params.ipAddress,
    });
    return {
      ok: false,
      error:
        remaining > 0
          ? `Invalid OTP. ${remaining} attempt(s) remaining.`
          : 'Maximum OTP verification attempts exceeded. Please request a new OTP.',
    };
  }

  db.prepare('UPDATE otp_challenges SET verified_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    challenge.id
  );

  return { ok: true, phone: normalized };
}
