import { NextRequest, NextResponse } from 'next/server';
import {
  getSessionUser,
  revokeAllUserSessions,
  revokeSessionById,
  SESSION_COOKIE_NAME,
  verifyCsrfOrigin,
} from '@/lib/auth/session';
import { logAuditEvent } from '@/lib/security/audit';

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  const user = await getSessionUser();
  if (user) {
    let allDevices = false;
    try {
      const body = await req.json();
      allDevices = Boolean(body?.allDevices);
    } catch {
      allDevices = false;
    }

    if (allDevices) {
      revokeAllUserSessions(user.id);
      logAuditEvent({ userId: user.id, action: 'logout_all_devices', severity: 'info' });
    } else {
      revokeSessionById(user.sessionId);
      logAuditEvent({ userId: user.id, action: 'logout_single_device', severity: 'info' });
    }
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
