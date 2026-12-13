import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, verifyCsrfOrigin } from '@/lib/auth/session';
import { getDb } from '@/lib/db';
import { logAuditEvent } from '@/lib/security/audit';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const db = getDb();
  const result = db
    .prepare(
      'UPDATE pnr_monitors SET monitoring_active = 0, updated_at = ? WHERE id = ? AND user_id = ?'
    )
    .run(new Date().toISOString(), id, user.id);

  if (result.changes === 0) {
    return NextResponse.json({ error: 'PNR monitor not found' }, { status: 404 });
  }

  logAuditEvent({
    userId: user.id,
    action: 'pnr_monitoring_stopped',
    severity: 'info',
    metadata: { monitorId: id },
  });

  return NextResponse.json({ ok: true });
}
