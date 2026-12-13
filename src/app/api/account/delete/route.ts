import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, SESSION_COOKIE_NAME, verifyCsrfOrigin } from '@/lib/auth/session';
import { getDb } from '@/lib/db';
import { logAuditEvent } from '@/lib/security/audit';

export async function DELETE(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getDb();
  db.prepare('DELETE FROM users WHERE id = ?').run(user.id);

  logAuditEvent({
    action: 'account_deleted',
    severity: 'info',
  });

  const res = NextResponse.json({ ok: true, message: 'Your account and all data have been deleted.' });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
