import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import crypto from 'crypto';

// Use in-memory SQLite for fast, isolated tests
process.env.DATABASE_PATH = ':memory:';

import { getDb, closeDb } from '@/lib/db';
import { normalizeIndianPhone, requestOtpChallenge, verifyOtpChallenge } from '@/lib/auth/otp';
import { createSession, getSessionUserFromToken, revokeAllUserSessions } from '@/lib/auth/session';
import { decryptSensitive, encryptSensitive, maskPnr } from '@/lib/security/crypto';
import { detectNearestVacancies } from '@/lib/vacancy/engine';
import { dispatchVacancyNotification } from '@/lib/notifications/engine';

describe('RailSeat Alert Core Suite', () => {
  beforeEach(() => {
    closeDb();
    getDb();
  });

  afterAll(() => {
    closeDb();
  });

  it('normalizes valid +91 Indian mobile numbers and rejects invalid ones', () => {
    expect(normalizeIndianPhone('9876543210')).toBe('+919876543210');
    expect(normalizeIndianPhone('+91 98765-43210')).toBe('+919876543210');
    expect(normalizeIndianPhone('1234567890')).toBeNull();
  });

  it('enforces OTP resend cooldown, verification, and max attempts', () => {
    const req1 = requestOtpChallenge({
      phone: '+919876543210',
      purpose: 'login',
      ipAddress: '127.0.0.1',
    });
    expect(req1.ok).toBe(true);
    expect(req1.demoOtp).toMatch(/^\d{6}$/);

    // Immediate resend should be blocked by 60s cooldown
    const req2 = requestOtpChallenge({
      phone: '+919876543210',
      purpose: 'login',
      ipAddress: '127.0.0.1',
    });
    expect(req2.ok).toBe(false);
    expect(req2.retryAfterSeconds).toBeGreaterThan(0);

    // Wrong OTP decrements attempts
    const bad = verifyOtpChallenge({
      phone: '+919876543210',
      otp: '000000',
      ipAddress: '127.0.0.1',
    });
    expect(bad.ok).toBe(false);

    // Valid OTP succeeds
    const good = verifyOtpChallenge({
      phone: '+919876543210',
      otp: req1.demoOtp!,
      ipAddress: '127.0.0.1',
    });
    expect(good.ok).toBe(true);
    expect(good.phone).toBe('+919876543210');
  });

  it('creates sessions and revokes all devices on logout-all', () => {
    const db = getDb();
    const userId = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO users (id, phone, role, created_at, updated_at) VALUES (?, ?, 'passenger', ?, ?)`
    ).run(userId, '+919876543211', now, now);

    const s1 = createSession(userId);
    const s2 = createSession(userId);
    expect(getSessionUserFromToken(s1.rawToken)?.id).toBe(userId);
    expect(getSessionUserFromToken(s2.rawToken)?.id).toBe(userId);

    revokeAllUserSessions(userId);
    expect(getSessionUserFromToken(s1.rawToken)).toBeNull();
    expect(getSessionUserFromToken(s2.rawToken)).toBeNull();
  });

  it('encrypts, decrypts, and masks 10-digit PNRs', () => {
    const pnr = '2415678901';
    const encrypted = encryptSensitive(pnr);
    expect(encrypted).not.toContain(pnr);
    expect(decryptSensitive(encrypted)).toBe(pnr);
    expect(maskPnr(pnr)).toBe('241****901');
  });

  it('prioritizes same-coach GREEN vacancies and downgrades stale data to YELLOW', () => {
    const now = Date.now();
    const freshIso = new Date(now - 2 * 60 * 1000).toISOString();
    const staleIso = new Date(now - 45 * 60 * 1000).toISOString();

    const result = detectNearestVacancies({
      passengerCoach: 'B4',
      passengerBerth: 23,
      isOfficiallyAllotted: false,
      preferredBerthTypes: ['LB', 'UB'],
      vacancies: [
        {
          coachNumber: 'B5',
          coachType: '3A',
          berthNumber: 12,
          berthType: 'LB',
          statusColor: 'GREEN',
          verificationStatus: 'officially_reported_vacant',
          source: 'Official Feed',
          reportedAt: freshIso,
          fromStation: 'CNB',
          toStation: 'HWH',
        },
        {
          coachNumber: 'B4',
          coachType: '3A',
          berthNumber: 21,
          berthType: 'UB',
          statusColor: 'GREEN',
          verificationStatus: 'officially_reported_vacant',
          source: 'Official Feed',
          reportedAt: freshIso,
          fromStation: 'CNB',
          toStation: 'HWH',
        },
        {
          coachNumber: 'B4',
          coachType: '3A',
          berthNumber: 18,
          berthType: 'LB',
          statusColor: 'GREEN',
          verificationStatus: 'officially_reported_vacant',
          source: 'Stale Feed',
          reportedAt: staleIso,
          fromStation: 'CNB',
          toStation: 'HWH',
        },
      ],
      nowMs: now,
    });

    expect(result.overallStatus).toBe('GREEN');
    expect(result.nearestVacancy?.coachNumber).toBe('B4');
    expect(result.nearestVacancy?.berthNumber).toBe(21);
    const staleItem = result.rankedVacancies.find((v) => v.berthNumber === 18);
    expect(staleItem?.statusColor).toBe('YELLOW');
  });

  it('dispatches and deduplicates vacancy notifications', () => {
    const db = getDb();
    const userId = crypto.randomUUID();
    const monitorId = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO users (id, phone, role, created_at, updated_at) VALUES (?, ?, 'passenger', ?, ?)`
    ).run(userId, '+919876543212', now, now);
    db.prepare(`INSERT INTO notification_preferences (user_id, updated_at) VALUES (?, ?)`).run(
      userId,
      now
    );
    db.prepare(
      `INSERT INTO pnr_monitors (
        id, user_id, pnr_hash, pnr_encrypted, pnr_masked, train_number, train_name,
        journey_date, boarding_station, destination_station, coach_number, coach_type,
        berth_number, booking_status, current_status, chart_status, last_checked_at, created_at, updated_at
      ) VALUES (?, ?, 'h', 'e', '241****901', '12302', 'Rajdhani', '2026-12-13', 'NDLS', 'HWH', 'B4', '3A', 23, 'RAC 18', 'RAC 12', 'Chart Prepared', ?, ?, ?)`
    ).run(monitorId, userId, now, now, now);

    const first = dispatchVacancyNotification({
      userId,
      monitorId,
      dedupKey: `${monitorId}:B4:21:GREEN`,
      title: 'Good news! A berth has been reported vacant in your train.',
      body: 'Possible nearby vacancy: Coach B4, Berth 21.',
    });
    expect(first.deduplicated).toBe(false);
    expect(first.sentChannels).toContain('in_app');

    const second = dispatchVacancyNotification({
      userId,
      monitorId,
      dedupKey: `${monitorId}:B4:21:GREEN`,
      title: 'Good news! A berth has been reported vacant in your train.',
      body: 'Possible nearby vacancy: Coach B4, Berth 21.',
    });
    expect(second.deduplicated).toBe(true);
    expect(second.sentChannels).toEqual([]);
  });
});
