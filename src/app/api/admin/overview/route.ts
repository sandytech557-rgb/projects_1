import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { getDb } from '@/lib/db';
import { getRailwayProvider } from '@/lib/railway/adapter';

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
  }

  const db = getDb();
  const provider = getRailwayProvider();
  const apiHealth = await provider.healthCheck();

  const totalUsers = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const activeMonitors = (
    db.prepare('SELECT COUNT(*) as c FROM pnr_monitors WHERE monitoring_active = 1').get() as {
      c: number;
    }
  ).c;
  const totalNotifications = (
    db.prepare('SELECT COUNT(*) as c FROM notifications').get() as { c: number }
  ).c;
  const openTickets = (
    db.prepare("SELECT COUNT(*) as c FROM support_tickets WHERE status = 'open'").get() as {
      c: number;
    }
  ).c;

  // Never expose raw PNRs or sensitive personal info to admins
  const securityAlerts = db
    .prepare(
      `SELECT id, action, severity, metadata_json, created_at
       FROM audit_logs
       WHERE severity IN ('warn', 'alert')
       ORDER BY created_at DESC
       LIMIT 20`
    )
    .all();

  const supportTickets = db
    .prepare(
      `SELECT id, subject, status, created_at
       FROM support_tickets
       ORDER BY created_at DESC
       LIMIT 20`
    )
    .all();

  return NextResponse.json({
    systemHealth: {
      database: 'healthy',
      railwayApi: apiHealth,
    },
    stats: {
      totalUsers,
      activeMonitors,
      totalNotifications,
      openTickets,
    },
    securityAlerts,
    supportTickets,
  });
}
