'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { GraduationCap, ShieldCheck, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { ThemeToggleButton } from '@/components/ui/theme-provider';
import { useAuth } from '@/lib/auth-context';

export function Navbar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardHref =
    user?.role === 'ADMIN' ? '/admin' : user?.role === 'SCHOOL_ADMIN' ? '/school' : '/login';

  const navItems = [
    { href: '/#fitur', label: 'Fitur' },
    { href: '/#galeri', label: 'Tampilan Aplikasi' },
    { href: '/#alur-sekolah', label: 'Multi-Sekolah' },
    { href: '/daftar-sekolah', label: 'Daftarkan Sekolah' },
  ];

  return (
    <header className="clay-nav sticky top-0 z-40">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="group flex shrink-0 items-center gap-3">
          <span className="clay-icon-box flex h-11 w-11 items-center justify-center group-hover:-rotate-6 group-hover:scale-105">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <span className="block text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              EduForge AI
            </span>
            <span className="hidden text-[11px] font-semibold text-sky-700/80 dark:text-sky-300/80 sm:block">
              Multi-School Learning Ecosystem
            </span>
          </div>
        </Link>

        <nav className="clay-inset hidden shrink-0 items-center gap-1 !rounded-full px-1.5 py-1.5 md:flex">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-bold transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  active
                    ? 'clay-btn-primary !border-[1.5px] !py-1.5 !shadow-md'
                    : 'text-slate-600 hover:bg-white/80 hover:text-sky-600 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-sky-300'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2.5">
          <ThemeToggleButton />

          <Link
            href={dashboardHref}
            className="clay-btn-primary hidden items-center gap-2 px-4 py-2.5 text-xs sm:inline-flex"
          >
            <ShieldCheck className="h-4 w-4" />
            {user && (user.role === 'ADMIN' || user.role === 'SCHOOL_ADMIN')
              ? 'Buka Dashboard'
              : 'Masuk Portal Admin'}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            className="clay-btn-secondary flex h-10 w-10 items-center justify-center !rounded-2xl p-0 md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/60 bg-white/90 px-4 py-4 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/95 md:hidden">
          <div className="flex flex-col gap-2">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-2xl px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-sky-50 hover:text-sky-600 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href={dashboardHref}
              onClick={() => setMobileOpen(false)}
              className="clay-btn-primary mt-2 inline-flex items-center justify-center gap-2 px-4 py-3 text-sm"
            >
              <ShieldCheck className="h-4 w-4" />
              {user && (user.role === 'ADMIN' || user.role === 'SCHOOL_ADMIN')
                ? 'Buka Dashboard'
                : 'Masuk Portal Admin'}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
