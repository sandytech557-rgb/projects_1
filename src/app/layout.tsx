import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { BackBar } from '@/components/BackBar';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'RailSeat Alert — Indian Railways RAC Vacancy & Smart Notification',
  description:
    'Discover officially reported nearby vacant berths for RAC passengers on Indian Railways and receive smart alerts.',
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${inter.className} flex min-h-screen flex-col bg-sky-50/50 text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100`}
      >
        <Navbar />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
          <BackBar />
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
