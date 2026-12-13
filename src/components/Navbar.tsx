'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Train, Sun, Moon, Menu, X, ShieldCheck } from 'lucide-react';

export function Navbar() {
  const pathname = usePathname();
  const [dark, setDark] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('railseat_theme');
    if (saved === 'dark') {
      document.documentElement.classList.add('dark');
      setDark(true);
    }
    const savedText = localStorage.getItem('railseat_large_text');
    if (savedText === 'true') {
      document.documentElement.style.fontSize = '18px';
      setLargeText(true);
    }
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('railseat_theme', next ? 'dark' : 'light');
  };

  const toggleLargeText = () => {
    const next = !largeText;
    setLargeText(next);
    document.documentElement.style.fontSize = next ? '18px' : '';
    localStorage.setItem('railseat_large_text', next ? 'true' : 'false');
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => setIsLoggedIn(res.ok))
      .catch(() => setIsLoggedIn(false));
  }, [pathname]);

  const navLinks = [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/pnr', label: 'Check PNR' },
    { href: '/vacancies', label: 'Nearby Seats' },
    { href: '/coach-layout', label: 'Coach Map' },
    { href: '/settings/notifications', label: 'Settings' },
    { href: '/support', label: 'Support' },
    ...(!isLoggedIn ? [{ href: '/login', label: 'Login' }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white">
            <Train className="h-5 w-5" />
          </span>
          <span className="text-lg tracking-tight">RailSeat Alert</span>
        </Link>

        <nav className="hidden items-center gap-5 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-slate-600 transition hover:text-blue-700 dark:text-slate-300 dark:hover:text-blue-400"
            >
              {link.label}
            </Link>
          ))}
          <button
            onClick={toggleLargeText}
            aria-label="Toggle large text"
            title="Increase text size"
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
              largeText
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            A+
          </button>
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </nav>

        <div className="flex items-center gap-2 md:hidden">
          <button
            onClick={toggleLargeText}
            aria-label="Toggle large text"
            title="Increase text size"
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
              largeText
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            A+
          </button>
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 dark:border-slate-700 dark:text-slate-300"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle menu"
            className="rounded-lg border border-slate-200 p-2 text-slate-700 dark:border-slate-700 dark:text-slate-200"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-950 md:hidden">
          <div className="flex flex-col gap-3">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="bg-slate-100 px-4 py-1 text-center text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-400">
        <span className="inline-flex items-center gap-1">
          <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
          Independent Passenger Assistance Service • Not affiliated with IRCTC or Indian Railways
        </span>
      </div>
    </header>
  );
}
