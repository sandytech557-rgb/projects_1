'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';

export function OtpAuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [fullName, setFullName] = useState('');
  const [otp, setOtp] = useState('');
  const [consent, setConsent] = useState(false);
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [demoOtpHint, setDemoOtpHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'register' && !consent) {
      setError('Please accept the Terms & Privacy Policy to register.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: `+91${phone}`, purpose: mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to send OTP');
        return;
      }
      if (data.demoOtp) {
        setDemoOtpHint(data.demoOtp);
      }
      setStep('otp');
    } catch {
      setError('Network error while requesting OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: `+91${phone}`,
          otp,
          fullName: mode === 'register' ? fullName : undefined,
          consentAccepted: mode === 'register' ? consent : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'OTP verification failed');
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Network error while verifying OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h1 className="text-2xl font-bold">
        {mode === 'login' ? 'Phone OTP Login' : 'Create RailSeat Account'}
      </h1>

      <div className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Never enter your IRCTC password or IRCTC login OTP on this website.</span>
      </div>

      {error && (
        <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      )}

      {demoOtpHint && (
        <div className="mt-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-800 dark:bg-blue-950/50 dark:text-blue-200">
          Demo Mode OTP: <strong className="font-mono">{demoOtpHint}</strong>
        </div>
      )}

      {step === 'phone' ? (
        <form onSubmit={handleRequestOtp} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-sm font-medium">Full Name (Optional)</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter full name"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium">Mobile Number (10 digits)</label>
            <div className="mt-1 flex items-center overflow-hidden rounded-lg border border-slate-300 dark:border-slate-700">
              <span className="bg-slate-100 px-3 py-3 text-base font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                +91
              </span>
              <input
                type="tel"
                required
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="Enter 10-digit mobile number"
                className="w-full px-3.5 py-3 text-base outline-none dark:bg-slate-950"
              />
            </div>
          </div>

          {mode === 'register' && (
            <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I accept the{' '}
                <Link href="/terms" className="text-blue-600 underline">
                  Terms & Conditions
                </Link>{' '}
                and{' '}
                <Link href="/privacy" className="text-blue-600 underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-700 py-3.5 text-base font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            {loading ? 'Sending OTP...' : 'Send 6-Digit OTP'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
          <div>
            <label className="block text-sm font-medium">Enter 6-Digit OTP</label>
            <input
              type="text"
              required
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="123456"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-center font-mono text-lg tracking-widest dark:border-slate-700 dark:bg-slate-950"
            />
            <p className="mt-1 text-xs text-slate-500">OTP expires in 5 minutes (max 5 attempts).</p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-700 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            {loading ? 'Verifying...' : 'Verify & Continue'}
          </button>

          <button
            type="button"
            onClick={() => setStep('phone')}
            className="w-full text-xs text-slate-500 hover:underline"
          >
            Change mobile number / Resend OTP
          </button>
        </form>
      )}
    </div>
  );
}
