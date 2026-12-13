import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50 py-8 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 md:flex-row md:items-center">
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">RailSeat Alert</p>
          <p className="mt-1 max-w-md text-xs">
            Independent passenger assistance service. We never ask for your IRCTC password or IRCTC
            login OTP. Vacancy alerts are informational until officially allotted by railway
            authorities.
          </p>
        </div>
        <div className="flex flex-wrap gap-4 text-xs font-medium">
          <Link href="/privacy" className="hover:text-blue-600">
            Privacy Policy
          </Link>
          <Link href="/terms" className="hover:text-blue-600">
            Terms & Conditions
          </Link>
          <Link href="/support" className="hover:text-blue-600">
            Help & Support
          </Link>
          <Link href="/account/delete" className="hover:text-blue-600">
            Account & Data Deletion
          </Link>
          <Link href="/admin" className="hover:text-blue-600">
            Admin
          </Link>
        </div>
      </div>
    </footer>
  );
}
