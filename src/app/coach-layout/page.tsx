'use client';

import { useEffect, useState } from 'react';

interface BerthItem {
  berthNumber: number;
  berthType: string;
  bay: number;
}

interface VacancyItem {
  coachNumber: string;
  berthNumber: number;
  statusColor: 'GREEN' | 'YELLOW' | 'RED' | 'BLUE';
}

export default function CoachLayoutPage() {
  const [layout, setLayout] = useState<BerthItem[]>([]);
  const [vacancies, setVacancies] = useState<VacancyItem[]>([]);
  const [coachInfo, setCoachInfo] = useState<{
    passengerCoach: string;
    coachType: string;
    passengerBerth: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/vacancies')
      .then(async (res) => {
        if (!res.ok) {
          const d = await res.json();
          throw new Error(d.error || 'Unable to load coach layout');
        }
        return res.json();
      })
      .then((data) => {
        setLayout(data.coachLayout || []);
        setVacancies(data.detection?.rankedVacancies || []);
        setCoachInfo({
          passengerCoach: data.passengerCoach,
          coachType: data.coachType,
          passengerBerth: data.passengerBerth,
        });
      })
      .catch((err) => setError(err.message));
  }, []);

  const getBerthStatusClass = (berthNum: number) => {
    if (coachInfo && berthNum === coachInfo.passengerBerth) {
      return 'border-indigo-700 bg-indigo-600 text-white shadow-md';
    }
    const match = vacancies.find(
      (v) => v.coachNumber === coachInfo?.passengerCoach && v.berthNumber === berthNum
    );
    if (match?.statusColor === 'GREEN') {
      return 'border-emerald-600 bg-emerald-100 text-emerald-950 font-bold';
    }
    if (match?.statusColor === 'YELLOW') {
      return 'border-amber-500 bg-amber-100 text-amber-950 font-bold';
    }
    if (match?.statusColor === 'BLUE') {
      return 'border-blue-600 bg-blue-100 text-blue-950 font-bold';
    }
    return 'border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
  };

  // Group berths by bay for authentic train-app coach diagram
  const bays = Array.from(new Set(layout.map((b) => b.bay))).map((bayNum) => ({
    bayNum,
    items: layout.filter((b) => b.bay === bayNum),
  }));

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="rounded-2xl bg-blue-700 p-5 text-white shadow">
        <h1 className="text-xl font-bold">Coach Seat Map</h1>
        {coachInfo && (
          <p className="mt-1 text-sm text-blue-100">
            Coach <strong>{coachInfo.passengerCoach}</strong> ({coachInfo.coachType} •{' '}
            {layout.length} berths) • Your Berth: <strong>#{coachInfo.passengerBerth}</strong>
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2 text-xs font-semibold">
        <span className="rounded-full bg-indigo-600 px-3 py-1 text-white">Your Berth</span>
        <span className="rounded-full border border-emerald-500 bg-emerald-100 px-3 py-1 text-emerald-900">
          Vacant (Green)
        </span>
        <span className="rounded-full border border-amber-500 bg-amber-100 px-3 py-1 text-amber-900">
          Pending (Yellow)
        </span>
        <span className="rounded-full border border-blue-500 bg-blue-100 px-3 py-1 text-blue-900">
          Allotted (Blue)
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          {error}
        </div>
      )}

      <div className="space-y-4 rounded-2xl border-2 border-slate-300 bg-slate-100/80 p-4 dark:border-slate-700 dark:bg-slate-900/60">
        {bays.map(({ bayNum, items }) => {
          const mainBerths = items.filter((b) => b.berthType !== 'SL' && b.berthType !== 'SU');
          const sideBerths = items.filter((b) => b.berthType === 'SL' || b.berthType === 'SU');

          return (
            <div
              key={bayNum}
              className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-950"
            >
              <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Bay {bayNum}
              </div>
              <div className="flex items-center justify-between gap-4">
                {/* Main Compartment (Left) */}
                <div className="grid flex-1 grid-cols-3 gap-2">
                  {mainBerths.map((b) => (
                    <div
                      key={b.berthNumber}
                      className={`flex flex-col items-center justify-center rounded-lg border py-2.5 text-center ${getBerthStatusClass(
                        b.berthNumber
                      )}`}
                    >
                      <span className="text-[10px] font-semibold uppercase opacity-75">
                        {coachInfo?.passengerCoach}
                      </span>
                      <span className="text-base font-bold leading-none">{b.berthNumber}</span>
                      <span className="mt-1 text-[10px] opacity-80">{b.berthType}</span>
                    </div>
                  ))}
                </div>

                {/* Aisle Divider */}
                <div className="flex flex-col items-center justify-center px-1 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                  <span>Aisle</span>
                </div>

                {/* Side Berths (Right) */}
                <div className="flex w-20 flex-col gap-2">
                  {sideBerths.map((b) => (
                    <div
                      key={b.berthNumber}
                      className={`flex flex-col items-center justify-center rounded-lg border py-2 text-center ${getBerthStatusClass(
                        b.berthNumber
                      )}`}
                    >
                      <span className="text-[10px] font-semibold uppercase opacity-75">
                        {coachInfo?.passengerCoach}
                      </span>
                      <span className="text-sm font-bold leading-none">{b.berthNumber}</span>
                      <span className="mt-0.5 text-[10px] opacity-80">{b.berthType}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
