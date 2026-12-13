import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser, verifyCsrfOrigin } from '@/lib/auth/session';
import { getDb } from '@/lib/db';

const SupportSchema = z.object({
  contactPhone: z.string().min(10).max(15).optional(),
  subject: z.string().min(3).max(120),
  message: z.string().min(10).max(2000),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = SupportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Please fill in all required support fields.' }, { status: 400 });
    }

    const user = await getSessionUser();
    const db = getDb();
    const now = new Date().toISOString();
    const id = crypto.randomUUID();

    db.prepare(
      `INSERT INTO support_tickets (id, user_id, contact_phone, subject, message, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'open', ?, ?)`
    ).run(
      id,
      user?.id ?? null,
      parsed.data.contactPhone ?? user?.phone ?? null,
      parsed.data.subject.trim(),
      parsed.data.message.trim(),
      now,
      now
    );

    return NextResponse.json({ ok: true, ticketId: id });
  } catch {
    return NextResponse.json({ error: 'Unable to submit support request' }, { status: 500 });
  }
}
