'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import {
  GraduationCap,
  KeyRound,
  LogOut,
  Menu,
  ShieldCheck,
  X,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { apiRequest, ApiError, saveAuthSession } from '@/lib/api';
import { ThemeToggleButton } from '@/components/ui/theme-provider';
import { useToast } from '@/components/ui/toast';
import { ConfirmModal, Modal } from '@/components/ui/modal';

export interface ShellNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface AdminShellProps {
  roleLabel: string;
  scopeTitle: string;
  navItems: ShellNavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  children: React.ReactNode;
}

export function AdminShell({
  roleLabel,
  scopeTitle,
  navItems,
  activeTab,
  onSelectTab,
  children,
}: AdminShellProps) {
  const router = useRouter();
  const { user, logout, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [mobileMenu, setMobileMenu] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const forcedPwdChange = Boolean(user?.mustChangePassword);

  const handleLogout = async () => {
    await logout();
    showToast({ message: 'Anda telah keluar dari Portal Admin.', variant: 'info' });
    router.replace('/login');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwdForm.newPassword !== pwdForm.confirm) {
      showToast({ message: 'Konfirmasi kata sandi baru tidak cocok.', variant: 'warning' });
      return;
    }
    setPwdLoading(true);
    try {
      const res = await apiRequest<{
        updated: boolean;
        tokens?: { accessToken: string; refreshToken: string };
      }>('/users/me/password', {
        method: 'PATCH',
        body: {
          currentPassword: pwdForm.currentPassword,
          newPassword: pwdForm.newPassword,
          deviceName: 'EduForge Web Admin',
        },
      });
      setPwdModalOpen(false);
      setPwdForm({ currentPassword: '', newPassword: '', confirm: '' });
      if (forcedPwdChange && res.data.tokens && user) {
        saveAuthSession({
          accessToken: res.data.tokens.accessToken,
          refreshToken: res.data.tokens.refreshToken,
          user: { ...user, mustChangePassword: false },
        });
        await refreshUser();
        showToast({
          title: 'Kata sandi pribadi aktif',
          message: 'Akun Anda kini aman dan siap digunakan.',
          variant: 'success',
        });
      } else {
        showToast({
          title: 'Kata sandi diperbarui',
          message: 'Silakan login kembali dengan kata sandi baru Anda.',
          variant: 'success',
        });
        await logout();
        router.replace('/login');
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Gagal mengubah kata sandi.';
      showToast({ message: msg, variant: 'error' });
    } finally {
      setPwdLoading(false);
    }
  };

  const displayName = user?.profile?.fullName || user?.fullName || user?.email || 'Admin';

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-[72px] items-center gap-3 border-b border-slate-100 px-5 dark:border-slate-800/80">
        <span className="clay-icon-box flex h-10 w-10 items-center justify-center">
          <GraduationCap className="h-5 w-5" />
        </span>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
            EduForge AI
          </p>
          <p className="truncate text-[11px] font-semibold text-sky-600 dark:text-sky-400">
            {roleLabel}
          </p>
        </div>
      </div>

      <div className="px-4 pt-4">
        <div className="clay-inset px-4 py-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Ruang Lingkup
          </p>
          <p className="mt-0.5 truncate text-xs font-bold text-slate-800 dark:text-slate-100">
            {scopeTitle}
          </p>
        </div>
      </div>

      <nav className="mt-4 flex-1 space-y-2 px-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                setMobileMenu(false);
              }}
              className={`flex w-full items-center justify-between px-4 py-3 text-sm font-bold transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                active
                  ? 'clay-btn-primary'
                  : 'rounded-2xl text-slate-600 hover:bg-sky-50/80 hover:text-sky-700 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-sky-300'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4" />
                {item.label}
              </span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                    active
                      ? 'bg-white/25 text-white'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="space-y-1.5 border-t border-slate-100 p-3 dark:border-slate-800/80">
        <Link
          href="/privasi"
          className="flex items-center gap-2.5 rounded-2xl px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-sky-50 hover:text-sky-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ShieldCheck className="h-4 w-4" />
          Kebijakan Privasi (UU PDP)
        </Link>
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-2xl px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-sky-50 hover:text-sky-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ExternalLink className="h-4 w-4" />
          Lihat Landing Page
        </Link>
        <button
          type="button"
          onClick={() => setPwdModalOpen(true)}
          className="flex w-full items-center gap-2.5 rounded-2xl px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-sky-50 hover:text-sky-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <KeyRound className="h-4 w-4" />
          Ubah Kata Sandi
        </button>
        <button
          type="button"
          onClick={() => setConfirmLogout(true)}
          className="flex w-full items-center gap-2.5 rounded-2xl px-4 py-2.5 text-xs font-bold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
        >
          <LogOut className="h-4 w-4" />
          Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F0F5FA] dark:bg-[#090F1D]">
      {/* Desktop Floating Clay Sidebar */}
      <aside className="hidden w-72 shrink-0 p-4 pr-0 lg:block">
        <div className="clay-surface sticky top-4 h-[calc(100vh-2rem)] overflow-hidden">
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenu && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm"
            onClick={() => setMobileMenu(false)}
          />
          <div className="clay-modal relative z-10 m-3 w-72 overflow-hidden">
            <button
              type="button"
              onClick={() => setMobileMenu(false)}
              aria-label="Tutup navigasi"
              className="clay-btn-secondary absolute right-3 top-4 flex h-8 w-8 items-center justify-center !rounded-xl p-0"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="clay-nav sticky top-0 z-30 mx-4 mt-4 flex h-[68px] items-center justify-between rounded-[1.5rem] border-[2px] border-white/80 px-4 dark:border-slate-700/70 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              aria-label="Buka menu navigasi"
              className="clay-btn-secondary flex h-10 w-10 items-center justify-center !rounded-2xl p-0 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">{scopeTitle}</p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Masuk sebagai {displayName} ({user?.email})
              </p>
            </div>
          </div>

          <ThemeToggleButton />
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      <ConfirmModal
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={handleLogout}
        title="Keluar dari Portal Admin"
        description="Sesi login web admin Anda akan diakhiri. Anda dapat masuk kembali kapan saja."
        confirmLabel="Keluar"
        danger
      />

      <Modal
        open={forcedPwdChange || pwdModalOpen}
        onClose={() => {
          if (!forcedPwdChange) setPwdModalOpen(false);
        }}
        title={forcedPwdChange ? 'Wajib Ganti Kata Sandi Pribadi' : 'Ubah Kata Sandi Akun'}
        subtitle={
          forcedPwdChange
            ? 'Demi privasi akun (UU PDP), ganti kata sandi sementara sebelum mengakses dashboard.'
            : 'Kata sandi baru minimal 8 karakter dan mengandung huruf kapital, huruf kecil, serta angka.'
        }
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Kata Sandi Saat Ini
            </label>
            <input
              type="password"
              required
              value={pwdForm.currentPassword}
              onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
              className="clay-inset mt-1.5 w-full px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Kata Sandi Baru
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={pwdForm.newPassword}
              onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
              className="clay-inset mt-1.5 w-full px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Konfirmasi Kata Sandi Baru
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={pwdForm.confirm}
              onChange={(e) => setPwdForm({ ...pwdForm, confirm: e.target.value })}
              className="clay-inset mt-1.5 w-full px-4 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            {forcedPwdChange ? (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="clay-btn-secondary px-4 py-2.5 text-sm"
              >
                Keluar
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setPwdModalOpen(false)}
                className="clay-btn-secondary px-4 py-2.5 text-sm"
              >
                Batal
              </button>
            )}
            <button
              type="submit"
              disabled={pwdLoading}
              className="clay-btn-primary px-5 py-2.5 text-sm disabled:opacity-50"
            >
              {pwdLoading ? 'Menyimpan...' : 'Simpan Sandi Baru'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
