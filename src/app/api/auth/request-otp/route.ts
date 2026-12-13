import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { normalizeIndianPhone, requestOtpChallenge } from '@/lib/auth/otp';
import { getClientIp, verifyCsrfOrigin } from '@/lib/auth/session';
import { hashOtp } from '@/lib/security/crypto';

const RequestOtpSchema = z.object({
  phone: z.string().min(10).max(15),
  purpose: z.enum(['login', 'register']).default('login'),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = RequestOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid phone number format' }, { status: 400 });
    }

    const result = requestOtpChallenge({
      phone: parsed.data.phone,
      purpose: parsed.data.purpose,
      ipAddress: getClientIp(req),
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, retryAfterSeconds: result.retryAfterSeconds },
        { status: result.retryAfterSeconds ? 429 : 400 }
      );
    }

    const res = NextResponse.json({
      ok: true,
      expiresInSeconds: result.expiresInSeconds,
      ...(result.demoOtp ? { demoOtp: result.demoOtp } : {}),
    });

    // Stateless signed OTP token cookie for serverless environments (e.g. Vercel)
    const normalized = normalizeIndianPhone(parsed.data.phone);
    if (normalized && result.otpHash) {
      const secret = process.env.OTP_HMAC_SECRET || 'dev-otp-hmac-secret-change-in-prod';
      const payload = Buffer.from(
        JSON.stringify({
          phone: normalized,
          otpHash: result.otpHash,
          expiresAt: Date.now() + 5 * 60 * 1000,
        })
      ).toString('base64url');
      const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
      res.cookies.set('railseat_otp_ctx', `${payload}.${sig}`, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 300,
      });
    }

    return res;
  } catch {
    return NextResponse.json({ error: 'Unable to process OTP request' }, { status: 500 });
  }
}
