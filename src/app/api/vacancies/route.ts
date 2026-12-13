import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { getDb } from '@/lib/db';
import { dispatchVacancyNotification } from '@/lib/notifications/engine';
import { getRailwayProvider, RailwayUnavailableError } from '@/lib/railway/adapter';
import { getCoachLayout } from '@/lib/railway/layouts';
import { BerthType, CoachType } from '@/lib/railway/types';
import { detectNearestVacancies } from '@/lib/vacancy/engine';

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const monitorId = req.nextUrl.searchParams.get('monitorId');
  const db = getDb();

  const monitor = monitorId
    ? (db
        .prepare('SELECT * FROM pnr_monitors WHERE id = ? AND user_id = ?')
        .get(monitorId, user.id) as Record<string, unknown> | undefined)
    : (db
        .prepare(
          'SELECT * FROM pnr_monitors WHERE user_id = ? AND monitoring_active = 1 ORDER BY created_at DESC LIMIT 1'
        )
        .get(user.id) as Record<string, unknown> | undefined);

  if (!monitor) {
    return NextResponse.json({ error: 'No active PNR monitor found' }, { status: 404 });
  }

  const prefs = db
    .prepare('SELECT preferred_berth_types, same_coach_only FROM notification_preferences WHERE user_id = ?')
    .get(user.id) as { preferred_berth_types: string; same_coach_only: number } | undefined;

  try {
    const provider = getRailwayProvider();
    const vacancies = await provider.getTrainVacancies(
      String(monitor.train_number),
      String(monitor.journey_date)
    );

    const isAllotted = String(monitor.current_status).startsWith('CNF');
    const preferredTypes = (prefs?.preferred_berth_types || 'LB,SL')
      .split(',')
      .filter(Boolean) as BerthType[];

    const detection = detectNearestVacancies({
      passengerCoach: String(monitor.coach_number),
      passengerBerth: Number(monitor.berth_number),
      isOfficiallyAllotted: isAllotted,
      vacancies,
      preferredBerthTypes: preferredTypes,
      sameCoachOnly: Boolean(prefs?.same_coach_only),
    });

    // Trigger deduplicated notification if a GREEN vacancy is found and monitoring is active
    if (
      Boolean(monitor.monitoring_active) &&
      detection.nearestVacancy &&
      detection.nearestVacancy.statusColor === 'GREEN'
    ) {
      const v = detection.nearestVacancy;
      dispatchVacancyNotification({
        userId: user.id,
        monitorId: String(monitor.id),
        dedupKey: `${monitor.id}:${v.coachNumber}:${v.berthNumber}:GREEN`,
        title: 'Good news! A berth has been reported vacant in your train.',
        body: `Possible nearby vacancy: Coach ${v.coachNumber}, Berth ${v.berthNumber} (${v.berthType}). Check official PNR status before moving.`,
      });
    }

    const coachLayout = getCoachLayout(String(monitor.coach_type) as CoachType);

    return NextResponse.json({
      monitorId: monitor.id,
      trainNumber: monitor.train_number,
      trainName: monitor.train_name,
      passengerCoach: monitor.coach_number,
      coachType: monitor.coach_type,
      passengerBerth: monitor.berth_number,
      dataSource: provider.mode,
      detection,
      coachLayout,
    });
  } catch (err) {
    if (err instanceof RailwayUnavailableError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    return NextResponse.json(
      { error: 'Railway vacancy information is temporarily unavailable. Please check again later.' },
      { status: 503 }
    );
  }
}
