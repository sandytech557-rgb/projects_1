import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser, verifyCsrfOrigin } from '@/lib/auth/session';
import { getDb } from '@/lib/db';

const PreferencesSchema = z.object({
  pushEnabled: z.boolean(),
  smsEnabled: z.boolean(),
  emailEnabled: z.boolean(),
  emailAddress: z.string().email().nullable().optional(),
  preferredBerthTypes: z.array(z.enum(['LB', 'MB', 'UB', 'SL', 'SU'])).min(1),
  sameCoachOnly: z.boolean(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getDb();
  const row = db
    .prepare('SELECT * FROM notification_preferences WHERE user_id = ?')
    .get(user.id) as
    | {
        push_enabled: number;
        sms_enabled: number;
        email_enabled: number;
        email_address: string | null;
        preferred_berth_types: string;
        same_coach_only: number;
      }
    | undefined;

  return NextResponse.json({
    preferences: {
      pushEnabled: row ? Boolean(row.push_enabled) : true,
      smsEnabled: row ? Boolean(row.sms_enabled) : true,
      emailEnabled: row ? Boolean(row.email_enabled) : false,
      emailAddress: row?.email_address ?? null,
      preferredBerthTypes: row ? row.preferred_berth_types.split(',').filter(Boolean) : ['LB', 'SL'],
      sameCoachOnly: row ? Boolean(row.same_coach_only) : false,
    },
  });
}

export async function PUT(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = PreferencesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid notification preferences' }, { status: 400 });
    }

    const db = getDb();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO notification_preferences (
        user_id, push_enabled, sms_enabled, email_enabled, email_address,
        preferred_berth_types, same_coach_only, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        push_enabled = excluded.push_enabled,
        sms_enabled = excluded.sms_enabled,
        email_enabled = excluded.email_enabled,
        email_address = excluded.email_address,
        preferred_berth_types = excluded.preferred_berth_types,
        same_coach_only = excluded.same_coach_only,
        updated_at = excluded.updated_at`
    ).run(
      user.id,
      parsed.data.pushEnabled ? 1 : 0,
      parsed.data.smsEnabled ? 1 : 0,
      parsed.data.emailEnabled ? 1 : 0,
      parsed.data.emailAddress ?? null,
      parsed.data.preferredBerthTypes.join(','),
      parsed.data.sameCoachOnly ? 1 : 0,
      now
    );

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Failed to save preferences' }, { status: 500 });
  }
}
