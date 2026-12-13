import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Bell, LayoutGrid, Search, ShieldCheck, TrainFront, ArrowRight } from 'lucide-react';
import { getSessionUser } from '@/lib/auth/session';

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }
  const quickActions = [
    {
      href: '/pnr',
      title: 'Check PNR',
      subtitle: 'Enter 10-digit PNR number',
      icon: Search,
      color: 'bg-blue-700 text-white',
    },
    {
      href: '/dashboard',
      title: 'My Train Status',
      subtitle: 'View RAC & seat updates',
      icon: TrainFront,
      color: 'bg-emerald-600 text-white',
    },
    {
      href: '/vacancies',
      title: 'Nearby Vacant Seats',
      subtitle: 'Find closest available berth',
      icon: Bell,
      color: 'bg-amber-600 text-white',
    },
    {
      href: '/coach-layout',
      title: 'Coach Seat Map',
      subtitle: 'See berths in your coach',
      icon: LayoutGrid,
      color: 'bg-indigo-600 text-white',
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* Simple Train-App Style Hero */}
      <section className="rounded-2xl bg-gradient-to-br from-blue-800 to-slate-900 p-6 text-white shadow-lg md:p-8">
        <h1 className="text-2xl font-bold tracking-tight md:text-4xl">
          RailSeat Alert
        </h1>
        <p className="mt-2 text-base text-blue-100 md:text-lg">
          Simple RAC seat &amp; nearby vacant berth tracker for Indian Railways passengers.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/pnr"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-base font-bold text-blue-900 shadow hover:bg-blue-50"
          >
            Check PNR Now <ArrowRight className="h-5 w-5" />
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-xl border border-blue-300/60 bg-blue-800/50 px-6 py-3.5 text-base font-semibold text-white hover:bg-blue-800"
          >
            Login with Mobile OTP
          </Link>
        </div>
      </section>

      {/* 4 Big App-Style Action Tiles */}
      <section>
        <h2 className="mb-4 text-lg font-bold text-slate-800 dark:text-slate-200">
          What would you like to do?
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {quickActions.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-500 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <span
                  className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl ${item.color}`}
                >
                  <Icon className="h-7 w-7" />
                </span>
                <div>
                  <p className="text-lg font-bold text-slate-900 dark:text-white">{item.title}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{item.subtitle}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Simple Color Guide */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-bold">Easy Color Guide</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-emerald-50 p-3.5 text-sm font-medium text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
            <strong>GREEN:</strong> Seat officially reported vacant
          </div>
          <div className="rounded-xl bg-amber-50 p-3.5 text-sm font-medium text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
            <strong>YELLOW:</strong> Waiting for official verification
          </div>
          <div className="rounded-xl bg-red-50 p-3.5 text-sm font-medium text-red-900 dark:bg-red-950/50 dark:text-red-200">
            <strong>RED:</strong> No vacant seat reported right now
          </div>
          <div className="rounded-xl bg-blue-50 p-3.5 text-sm font-medium text-blue-900 dark:bg-blue-950/50 dark:text-blue-200">
            <strong>BLUE:</strong> Confirmed seat officially allotted
          </div>
        </div>
      </section>

      <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
        <ShieldCheck className="h-4 w-4 text-blue-600" />
        <span>We never ask for your IRCTC password or IRCTC login OTP.</span>
      </div>
    </div>
  );
}
