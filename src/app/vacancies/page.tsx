'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface RankedVacancy {
  coachNumber: string;
  coachType: string;
  berthNumber: number;
  berthType: string;
  statusColor: 'GREEN' | 'YELLOW' | 'RED' | 'BLUE';
  verificationStatus: string;
  source: string;
  reportedAt: string;
  fromStation: string;
  toStation: string;
  coachDistance: number;
}

export default function VacanciesPage() {
  const [vacancies, setVacancies] = useState<RankedVacancy[]>([]);
  const [meta, setMeta] = useState<{ trainNumber: string; trainName: string; passengerCoach: string; passengerBerth: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/vacancies')
      .then(async (res) => {
        if (!res.ok) {
          const d = await res.json();
          throw new Error(d.error || 'Unable to load vacancies');
        }
        return res.json();
      })
      .then((data) => {
        setMeta({
          trainNumber: data.trainNumber,
          trainName: data.trainName,
          passengerCoach: data.passengerCoach,
          passengerBerth: data.passengerBerth,
        });
        setVacancies(data.detection?.rankedVacancies || []);
      })
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Nearby Berth Availability</h1>
          {meta && (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Train {meta.trainNumber} ({meta.trainName}) • Your Berth: {meta.passengerCoach} /{' '}
              {meta.passengerBerth}
            </p>
          )}
        </div>
        <Link
          href="/coach-layout"
          className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
        >
          View Coach Layout
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {error}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {vacancies.map((v, idx) => (
          <div
            key={`${v.coachNumber}-${v.berthNumber}-${idx}`}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold">
                Coach {v.coachNumber} • Berth {v.berthNumber} ({v.berthType})
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  v.statusColor === 'GREEN'
                    ? 'bg-emerald-100 text-emerald-800'
                    : v.statusColor === 'YELLOW'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-blue-100 text-blue-800'
                }`}
              >
                {v.statusColor === 'GREEN'
                  ? 'Officially Reported Vacant'
                  : v.statusColor === 'YELLOW'
                  ? 'Pending Verification'
                  : 'Officially Allotted'}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Segment: {v.fromStation} → {v.toStation} •{' '}
              {v.coachDistance === 0 ? 'Same Coach' : `${v.coachDistance} coach(es) away`}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Source: {v.source} • Updated {new Date(v.reportedAt).toLocaleTimeString()}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
