import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser, verifyCsrfOrigin } from '@/lib/auth/session';
import { getDb } from '@/lib/db';
import { getRailwayProvider, RailwayUnavailableError } from '@/lib/railway/adapter';
import { logAuditEvent } from '@/lib/security/audit';
import { decryptSensitive, encryptSensitive, maskPnr, sha256 } from '@/lib/security/crypto';

const SubmitPnrSchema = z.object({
  pnr: z.string().regex(/^\d{10}$/, 'PNR must be exactly 10 digits'),
  consentGiven: z.literal(true, {
    message: 'Passenger consent is required to monitor PNR',
  }),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, pnr_masked, passenger_name_encrypted, train_number, train_name, journey_date,
              boarding_station, destination_station, coach_number, coach_type, berth_number,
              rac_number, booking_status, current_status, chart_status, monitoring_active,
              data_source, last_checked_at, created_at
       FROM pnr_monitors
       WHERE user_id = ?
       ORDER BY created_at DESC`
    )
    .all(user.id) as Array<{
    id: string;
    pnr_masked: string;
    passenger_name_encrypted: string | null;
    train_number: string;
    train_name: string;
    journey_date: string;
    boarding_station: string;
    destination_station: string;
    coach_number: string;
    coach_type: string;
    berth_number: number;
    rac_number: number | null;
    booking_status: string;
    current_status: string;
    chart_status: string;
    monitoring_active: number;
    data_source: string;
    last_checked_at: string;
    created_at: string;
  }>;

  const monitors = rows.map((r) => {
    let passengerName: string | null = null;
    if (r.passenger_name_encrypted) {
      try {
        passengerName = decryptSensitive(r.passenger_name_encrypted);
      } catch {
        passengerName = null;
      }
    }
    return {
      id: r.id,
      pnrMasked: r.pnr_masked,
      passengerName,
    trainNumber: r.train_number,
    trainName: r.train_name,
    journeyDate: r.journey_date,
    boardingStation: r.boarding_station,
    destinationStation: r.destination_station,
    coachNumber: r.coach_number,
    coachType: r.coach_type,
    berthNumber: r.berth_number,
    racNumber: r.rac_number,
    bookingStatus: r.booking_status,
    currentStatus: r.current_status,
    chartStatus: r.chart_status,
    monitoringActive: Boolean(r.monitoring_active),
    dataSource: r.data_source,
    lastCheckedAt: r.last_checked_at,
  };
  });

  return NextResponse.json({ monitors });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = SubmitPnrSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid PNR input' },
        { status: 400 }
      );
    }

    const provider = getRailwayProvider();
    const pnrData = await provider.getPnrStatus(parsed.data.pnr);

    const db = getDb();
    const monitorId = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO pnr_monitors (
        id, user_id, pnr_hash, pnr_encrypted, pnr_masked, passenger_name_encrypted,
        train_number, train_name, journey_date, boarding_station, destination_station,
        coach_number, coach_type, berth_number, rac_number, booking_status, current_status,
        chart_status, monitoring_active, consent_given, data_source, last_checked_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?, ?)`
    ).run(
      monitorId,
      user.id,
      sha256(parsed.data.pnr),
      encryptSensitive(parsed.data.pnr),
      maskPnr(parsed.data.pnr),
      pnrData.passengerName ? encryptSensitive(pnrData.passengerName) : null,
      pnrData.trainNumber,
      pnrData.trainName,
      pnrData.journeyDate,
      pnrData.boardingStation,
      pnrData.destinationStation,
      pnrData.coachNumber,
      pnrData.coachType,
      pnrData.berthNumber,
      pnrData.racNumber,
      pnrData.bookingStatus,
      pnrData.currentStatus,
      pnrData.chartStatus,
      pnrData.dataSource,
      pnrData.lastUpdatedAt,
      now,
      now
    );

    logAuditEvent({
      userId: user.id,
      action: 'pnr_submitted',
      severity: 'info',
      metadata: { trainNumber: pnrData.trainNumber, dataSource: pnrData.dataSource },
    });

    return NextResponse.json({
      ok: true,
      monitorId,
      pnrMasked: maskPnr(parsed.data.pnr),
      dataSource: pnrData.dataSource,
    });
  } catch (err) {
    if (err instanceof RailwayUnavailableError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    return NextResponse.json({ error: 'Unable to process PNR submission' }, { status: 500 });
  }
}
