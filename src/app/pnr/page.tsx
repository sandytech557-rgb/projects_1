'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Info } from 'lucide-react';

export default function PnrSubmissionPage() {
  const router = useRouter();
  const [pnr, setPnr] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!/^\d{10}$/.test(pnr.trim())) {
      setError('Please enter a valid 10-digit PNR number.');
      return;
    }
    if (!consent) {
      setError('Please confirm passenger consent to monitor your PNR.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/pnr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pnr: pnr.trim(), consentGiven: true }),
      });
      const data = await res.json();
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      if (!res.ok) {
        setError(data.error || 'Unable to submit PNR.');
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Network error while submitting PNR.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h1 className="text-2xl font-bold">Submit 10-Digit PNR</h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Retrieve your RAC status and start monitoring officially reported nearby vacant berths.
      </p>

      <div className="mt-4 flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-xs text-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Your PNR is encrypted at rest (AES-256-GCM) and masked on your dashboard. When live
          authorized railway API credentials are not configured, Demo Mode is clearly labelled.
        </span>
      </div>

      {error && (
        <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label className="block text-sm font-medium">10-Digit PNR Number</label>
          <input
            type="text"
            required
            maxLength={10}
            value={pnr}
            onChange={(e) => setPnr(e.target.value.replace(/\D/g, ''))}
            placeholder="Enter 10-digit PNR"
            className="mt-1 w-full rounded-lg border border-slate-300 px-4 py-3 font-mono text-lg tracking-wider dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            I consent to RailSeat Alert querying authorized railway feeds for this PNR and sending
            vacancy alerts. I understand a reported vacancy is not an official berth allotment.
          </span>
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-blue-700 py-3.5 text-base font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
        >
          {loading ? 'Retrieving PNR Status...' : 'Submit & Monitor PNR'}
        </button>
      </form>

      <p className="mt-4 text-center text-xs text-slate-500">
        Need to sign in first?{' '}
        <Link href="/login" className="text-blue-600 underline">
          Login with +91 OTP
        </Link>
      </p>
    </div>
  );
}
