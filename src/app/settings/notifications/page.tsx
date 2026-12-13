'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

const BERTH_OPTIONS = ['LB', 'MB', 'UB', 'SL', 'SU'] as const;

export default function NotificationSettingsPage() {
  const router = useRouter();
  const [pushEnabled, setPushEnabled] = useState(true);
  const [smsEnabled, setSmsEnabled] = useState(true);
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [emailAddress, setEmailAddress] = useState('');
  const [sameCoachOnly, setSameCoachOnly] = useState(false);
  const [preferredBerthTypes, setPreferredBerthTypes] = useState<string[]>(['LB', 'SL']);
  const [status, setStatus] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => setIsLoggedIn(res.ok))
      .catch(() => setIsLoggedIn(false));
    fetch('/api/notifications/preferences')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.preferences) {
          setPushEnabled(data.preferences.pushEnabled);
          setSmsEnabled(data.preferences.smsEnabled);
          setEmailEnabled(data.preferences.emailEnabled);
          setEmailAddress(data.preferences.emailAddress || '');
          setSameCoachOnly(data.preferences.sameCoachOnly);
          setPreferredBerthTypes(data.preferences.preferredBerthTypes);
        }
      });
  }, []);

  const toggleBerth = (b: string) => {
    setPreferredBerthTypes((prev) =>
      prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    const res = await fetch('/api/notifications/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pushEnabled,
        smsEnabled,
        emailEnabled,
        emailAddress: emailEnabled && emailAddress ? emailAddress : null,
        preferredBerthTypes: preferredBerthTypes.length > 0 ? preferredBerthTypes : ['LB'],
        sameCoachOnly,
      }),
    });
    setStatus(res.ok ? 'Notification preferences saved.' : 'Failed to save preferences.');
  };

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h1 className="text-2xl font-bold">Notification Settings</h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Receive alerts only for your monitored train when officially reported vacancies change.
      </p>

      {status && (
        <div className="mt-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-800 dark:bg-blue-950/50 dark:text-blue-200">
          {status}
        </div>
      )}

      <form onSubmit={handleSave} className="mt-5 space-y-5">
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={pushEnabled}
              onChange={(e) => setPushEnabled(e.target.checked)}
            />
            Browser Push Notifications
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={smsEnabled}
              onChange={(e) => setSmsEnabled(e.target.checked)}
            />
            SMS Alerts (+91)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={emailEnabled}
              onChange={(e) => setEmailEnabled(e.target.checked)}
            />
            Email Alerts (Optional)
          </label>
          {emailEnabled && (
            <input
              type="email"
              value={emailAddress}
              onChange={(e) => setEmailAddress(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          )}
        </div>

        <div>
          <p className="text-sm font-medium">Preferred Berth Types</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {BERTH_OPTIONS.map((b) => (
              <button
                type="button"
                key={b}
                onClick={() => toggleBerth(b)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  preferredBerthTypes.includes(b)
                    ? 'border-blue-700 bg-blue-700 text-white'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={sameCoachOnly}
            onChange={(e) => setSameCoachOnly(e.target.checked)}
          />
          Alert only for vacancies in my current coach
        </label>

        <button
          type="submit"
          className="w-full rounded-lg bg-blue-700 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
        >
          Save Preferences
        </button>
      </form>

      {isLoggedIn && (
        <div className="mt-8 border-t border-slate-200 pt-6 dark:border-slate-800">
          <h2 className="text-lg font-bold">Account &amp; Session</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={async () => {
                await fetch('/api/auth/logout', { method: 'POST' });
                router.push('/login');
                router.refresh();
              }}
              className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
            >
              Logout
            </button>
            <Link
              href="/account/delete"
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
            >
              Logout All Devices / Delete Account
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
