import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requestOtpChallenge } from '@/lib/auth/otp';
import { getClientIp, verifyCsrfOrigin } from '@/lib/auth/session';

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

    return NextResponse.json({
      ok: true,
      expiresInSeconds: result.expiresInSeconds,
      ...(result.demoOtp ? { demoOtp: result.demoOtp } : {}),
    });
  } catch {
    return NextResponse.json({ error: 'Unable to process OTP request' }, { status: 500 });
  }
}
