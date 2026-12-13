'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AccountDeletePage() {
  const router = useRouter();
  const [status, setStatus] = useState<string | null>(null);

  const handleLogoutAll = async () => {
    const res = await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ allDevices: true }),
    });
    if (res.ok) {
      router.push('/login');
    }
  };

  const handleDeleteAccount = async () => {
    const res = await fetch('/api/account/delete', { method: 'DELETE' });
    if (res.ok) {
      setStatus('Your account and all PNR monitoring data have been permanently deleted.');
      setTimeout(() => router.push('/'), 1500);
    } else {
      setStatus('Please log in first to delete your account.');
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div>
        <h1 className="text-2xl font-bold">Session & Account Management</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Log out from all active devices or permanently delete your RailSeat Alert account.
        </p>
      </div>

      {status && (
        <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">{status}</div>
      )}

      <div className="space-y-3">
        <button
          onClick={handleLogoutAll}
          className="w-full rounded-lg border border-slate-300 py-2.5 text-sm font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          Logout From All Devices
        </button>

        <button
          onClick={handleDeleteAccount}
          className="w-full rounded-lg bg-red-600 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
        >
          Permanently Delete My Account & Data
        </button>
      </div>
    </div>
  );
}
