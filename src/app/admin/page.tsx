'use client';

import { useEffect, useState } from 'react';

interface AdminOverview {
  systemHealth: {
    database: string;
    railwayApi: { ok: boolean; mode: string; message: string };
  };
  stats: {
    totalUsers: number;
    activeMonitors: number;
    totalNotifications: number;
    openTickets: number;
  };
  securityAlerts: Array<{ id: string; action: string; severity: string; created_at: string }>;
  supportTickets: Array<{ id: string; subject: string; status: string; created_at: string }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/overview')
      .then(async (res) => {
        if (!res.ok) {
          const d = await res.json();
          throw new Error(d.error || 'Admin access denied');
        }
        return res.json();
      })
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
        {error}
      </div>
    );
  }

  if (!data) {
    return <p className="text-sm text-slate-500">Loading admin dashboard...</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Admin Operations Dashboard</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Aggregate system health & security alerts (raw PNRs are never exposed).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Total Users</p>
          <p className="mt-1 text-2xl font-bold">{data.stats.totalUsers}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Active PNR Monitors</p>
          <p className="mt-1 text-2xl font-bold">{data.stats.activeMonitors}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Notifications Sent</p>
          <p className="mt-1 text-2xl font-bold">{data.stats.totalNotifications}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500">Open Support Tickets</p>
          <p className="mt-1 text-2xl font-bold">{data.stats.openTickets}</p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-semibold">Railway API & System Health</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Database: <strong>{data.systemHealth.database}</strong> • Railway Provider (
          {data.systemHealth.railwayApi.mode}): {data.systemHealth.railwayApi.message}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold">Recent Security Alerts</h2>
          <ul className="mt-3 space-y-2 text-xs">
            {data.securityAlerts.length === 0 ? (
              <li className="text-slate-500">No security alerts recorded.</li>
            ) : (
              data.securityAlerts.map((a) => (
                <li key={a.id} className="flex justify-between border-b border-slate-100 pb-1 dark:border-slate-800">
                  <span className="font-medium">{a.action}</span>
                  <span className="text-slate-500">{new Date(a.created_at).toLocaleString()}</span>
                </li>
              ))
            )}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold">Support Requests</h2>
          <ul className="mt-3 space-y-2 text-xs">
            {data.supportTickets.length === 0 ? (
              <li className="text-slate-500">No support tickets.</li>
            ) : (
              data.supportTickets.map((t) => (
                <li key={t.id} className="flex justify-between border-b border-slate-100 pb-1 dark:border-slate-800">
                  <span className="font-medium">{t.subject}</span>
                  <span className="uppercase text-slate-500">{t.status}</span>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
