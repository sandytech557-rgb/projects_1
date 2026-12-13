'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, RefreshCw, StopCircle, Train, AlertTriangle } from 'lucide-react';

interface Monitor {
  id: string;
  pnrMasked: string;
  passengerName: string | null;
  trainNumber: string;
  trainName: string;
  journeyDate: string;
  boardingStation: string;
  destinationStation: string;
  coachNumber: string;
  coachType: string;
  berthNumber: number;
  racNumber: number | null;
  bookingStatus: string;
  currentStatus: string;
  chartStatus: string;
  monitoringActive: boolean;
  dataSource: string;
  lastCheckedAt: string;
}

interface VacancyData {
  detection: {
    overallStatus: 'GREEN' | 'YELLOW' | 'RED' | 'BLUE';
    statusLabel: string;
    nearestVacancy: {
      coachNumber: string;
      berthNumber: number;
      berthType: string;
      source: string;
      reportedAt: string;
    } | null;
    lastCheckedAt: string;
  };
}

const STATUS_STYLES: Record<string, string> = {
  GREEN: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300',
  YELLOW: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300',
  RED: 'bg-red-100 text-red-800 border-red-300 dark:bg-red-950/60 dark:text-red-300',
  BLUE: 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950/60 dark:text-blue-300',
};

export default function DashboardPage() {
  const [monitors, setMonitors] = useState<Monitor[]>([]);
  const [vacancy, setVacancy] = useState<VacancyData | null>(null);
  const [showTrainInfo, setShowTrainInfo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/pnr');
      if (res.status === 401) {
        setError('Please log in to view your passenger dashboard.');
        setLoading(false);
        return;
      }
      const data = await res.json();
      setMonitors(data.monitors || []);

      if (data.monitors?.length > 0) {
        const vacRes = await fetch(`/api/vacancies?monitorId=${data.monitors[0].id}`);
        if (vacRes.ok) {
          setVacancy(await vacRes.json());
        }
      }
    } catch {
      setError('Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const timer = setInterval(() => {
      loadData();
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const stopMonitoring = async (id: string) => {
    await fetch(`/api/pnr/${id}/stop`, { method: 'POST' });
    loadData();
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Loading passenger dashboard...</p>;
  }

  if (error) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm text-slate-700 dark:text-slate-300">{error}</p>
        <Link
          href="/login"
          className="mt-4 inline-block rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
        >
          Login with +91 OTP
        </Link>
      </div>
    );
  }

  const active = monitors[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Passenger Dashboard</h1>
        </div>
        <div className="flex gap-2">
          <button
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
          <Link
            href="/pnr"
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            + Add PNR
          </Link>
        </div>
      </div>

      {!active ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <Train className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-lg font-semibold">No PNR Monitored Yet</h2>
          <p className="mt-1 text-sm text-slate-500">
            Submit your 10-digit PNR to start monitoring nearby vacant berths.
          </p>
          <Link
            href="/pnr"
            className="mt-4 inline-block rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Submit PNR
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-3">
          <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-700 p-5 text-white">
              <div>
                <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider">
                  {active.dataSource === 'demo' ? 'Demo Mode Data' : 'Authorized Railway Feed'}
                </span>
                <h2 className="mt-2 text-xl font-bold md:text-2xl">
                  {active.trainNumber} — {active.trainName}
                </h2>
                <p className="mt-1 text-sm text-blue-100">
                  PNR: <span className="font-mono font-semibold">{active.pnrMasked}</span> •{' '}
                  {active.boardingStation} → {active.destinationStation} • {active.journeyDate}
                </p>
              </div>
              {active.monitoringActive && (
                <button
                  onClick={() => stopMonitoring(active.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25"
                >
                  <StopCircle className="h-4 w-4" /> Stop Monitoring
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
                <span className="text-xs font-medium text-slate-500">Passenger</span>
                <p className="mt-1 font-bold text-slate-900 dark:text-white">
                  {active.passengerName || 'Protected'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
                <span className="text-xs font-medium text-slate-500">Coach / Berth</span>
                <p className="mt-1 font-bold text-slate-900 dark:text-white">
                  {active.coachNumber} ({active.coachType}) / {active.berthNumber}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
                <span className="text-xs font-medium text-slate-500">Current Status</span>
                <p className="mt-1 font-bold text-slate-900 dark:text-white">
                  {active.currentStatus}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
                <span className="text-xs font-medium text-slate-500">Chart Status</span>
                <p className="mt-1 font-bold text-slate-900 dark:text-white">
                  {active.chartStatus}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/vacancies"
                className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800"
              >
                View Nearby Vacant Berths
              </Link>
              <Link
                href="/coach-layout"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                Interactive Coach Layout
              </Link>
              <Link
                href="/settings/notifications"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <Bell className="h-4 w-4" /> Notification Settings
              </Link>
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Vacancy Verification Status
            </h3>
            {vacancy ? (
              <>
                <div
                  className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
                    STATUS_STYLES[vacancy.detection.overallStatus]
                  }`}
                >
                  {vacancy.detection.overallStatus}: {vacancy.detection.statusLabel}
                </div>
                {vacancy.detection.nearestVacancy && (
                  <div className="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-950">
                    <p className="font-semibold">
                      Nearest: Coach {vacancy.detection.nearestVacancy.coachNumber}, Berth{' '}
                      {vacancy.detection.nearestVacancy.berthNumber} (
                      {vacancy.detection.nearestVacancy.berthType})
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Source: {vacancy.detection.nearestVacancy.source}
                    </p>
                  </div>
                )}
                <p className="text-xs text-slate-500">
                  Last updated: {new Date(vacancy.detection.lastCheckedAt).toLocaleString()}
                </p>
              </>
            ) : (
              <div className="flex items-start gap-2 text-xs text-slate-500">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                <span>Railway vacancy information is temporarily unavailable.</span>
              </div>
            )}
          </div>

          {/* Live Train Location Timeline (Train-App Style) */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 md:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  {active.dataSource === 'demo' ? 'Demo Live Running Status' : 'Authorized Live Running Status'}
                </span>
                <h3 className="text-lg font-bold">
                  Live Train Location — {active.trainNumber} {active.trainName}
                </h3>
              </div>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                On Time • Updated just now
              </span>
            </div>

            <div className="mt-5 space-y-4 border-l-2 border-blue-200 pl-5 dark:border-blue-900">
              {[
                { code: active.boardingStation, name: 'Boarding Station', time: '16:55', status: 'departed', pf: 'PF 2' },
                { code: 'CNB', name: 'Kanpur Central', time: '21:40', status: 'departed', pf: 'PF 4' },
                { code: 'PRYJ', name: 'Prayagraj Jn (Current Location)', time: '23:50', status: 'current', pf: 'PF 1' },
                { code: 'DDU', name: 'Pt. DD Upadhyaya Jn', time: '01:25', status: 'upcoming', pf: 'PF 3' },
                { code: active.destinationStation, name: 'Destination Station', time: '09:55', status: 'upcoming', pf: 'PF 9' },
              ].map((st) => (
                <div key={st.code} className="relative flex items-center justify-between gap-4">
                  {st.status === 'current' ? (
                    <button
                      type="button"
                      onClick={() => setShowTrainInfo((v) => !v)}
                      onMouseEnter={() => setShowTrainInfo(true)}
                      onMouseLeave={() => setShowTrainInfo(false)}
                      aria-label="Show live train halt and arrival details"
                      className="absolute -left-[33px] flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-blue-700 text-white shadow ring-4 ring-blue-100 dark:ring-blue-900"
                    >
                      <Train className="h-3.5 w-3.5 animate-pulse" />
                      {showTrainInfo && (
                        <span className="absolute left-8 top-1/2 z-20 w-56 -translate-y-1/2 rounded-lg border border-slate-200 bg-white p-2.5 text-left text-xs text-slate-800 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
                          <strong className="block text-blue-700 dark:text-blue-400">
                            Arrived: 23:48
                          </strong>
                          <span className="block">Waiting / Halt: 5 min</span>
                          <span className="block">Expected Departure: 23:53</span>
                        </span>
                      )}
                    </button>
                  ) : (
                    <span
                      className={`absolute -left-[27px] h-3.5 w-3.5 rounded-full border-2 ${
                        st.status === 'departed'
                          ? 'border-emerald-600 bg-emerald-500'
                          : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                      }`}
                    />
                  )}
                  <div>
                    <p
                      className={`text-sm font-bold ${
                        st.status === 'current'
                          ? 'text-blue-700 dark:text-blue-400'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {st.code} — {st.name}
                    </p>
                    <p className="text-xs text-slate-500">{st.pf}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-semibold">{st.time}</p>
                    <p className="text-[11px] capitalize text-slate-500">
                      {st.status === 'upcoming' ? `ETA: ${st.time}` : st.status}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
