'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Navbar } from '@/components/navbar';
import { useToast } from '@/components/ui/toast';
import { apiRequest, ApiError } from '@/lib/api';

interface VerifyTokenResult {
  valid: boolean;
  purpose: 'INVITE' | 'RESET' | string;
  maskedEmail: string;
  role: string;
  expiresAt: string;
}

function ResetPasswordFormContent() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const queryToken = searchParams.get('token') || '';
  const queryMode = searchParams.get('mode') || 'reset';

  const [token, setToken] = useState(queryToken);
  const [verifying, setVerifying] = useState(Boolean(queryToken));
  const [tokenInfo, setTokenInfo] = useState<VerifyTokenResult | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!queryToken) {
      setVerifying(false);
      return;
    }
    let active = true;
    setVerifying(true);
    setTokenError(null);
    apiRequest<VerifyTokenResult>('/auth/verify-reset-token', {
      method: 'POST',
      auth: false,
      body: { resetToken: queryToken },
    })
      .then((res) => {
        if (!active) return;
        setTokenInfo(res.data);
      })
      .catch((err) => {
        if (!active) return;
        setTokenError(
          err instanceof ApiError
            ? err.message
            : 'Tautan tidak valid atau sudah kedaluwarsa.',
        );
      })
      .finally(() => {
        if (active) setVerifying(false);
      });
    return () => {
      active = false;
    };
  }, [queryToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showToast({
        title: 'Kata sandi tidak cocok',
        message: 'Konfirmasi kata sandi baru harus sama persis.',
        variant: 'warning',
      });
      return;
    }
    if (!token.trim()) {
      showToast({ message: 'Masukkan kode/token dari tautan undangan Anda.', variant: 'warning' });
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        auth: false,
        body: {
          resetToken: token.trim(),
          newPassword,
        },
      });
      setCompleted(true);
      showToast({
        title: 'Kata sandi pribadi tersimpan',
        message: 'Akun Anda kini aman dengan kata sandi yang hanya Anda ketahui.',
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Gagal menyimpan kata sandi',
        message:
          err instanceof ApiError
            ? err.message
            : 'Pastikan token masih berlaku dan sandi memenuhi syarat.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const isInvite = tokenInfo?.purpose === 'INVITE' || queryMode === 'invite';
  const isAdminRole = tokenInfo?.role === 'ADMIN' || tokenInfo?.role === 'SCHOOL_ADMIN';

  return (
    <div className="clay-surface p-8 sm:p-9">
      {verifying ? (
        <div className="flex flex-col items-center py-8 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-sky-600 dark:text-sky-400" />
          <p className="mt-3 text-sm font-semibold text-slate-600 dark:text-slate-300">
            Memverifikasi tautan keamanan sekali pakai...
          </p>
        </div>
      ) : completed ? (
        <div>
          <div className="clay-icon-box flex h-14 w-14 items-center justify-center text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-2xl font-extrabold text-slate-900 dark:text-white">
            Kata Sandi Pribadi Berhasil Diatur
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Kata sandi Anda telah dienkripsi satu arah (Argon2id) dan seluruh sesi lama telah
            dicabut. Tidak ada admin maupun pihak lain yang dapat melihat sandi Anda.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {isAdminRole ? (
              <Link href="/login" className="clay-btn-primary px-5 py-3 text-sm">
                Masuk ke Portal Admin
              </Link>
            ) : (
              <div className="clay-inset w-full p-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Silakan buka <strong>aplikasi mobile EduForge AI</strong> di perangkat Android Anda
                dan login menggunakan email beserta kata sandi baru ini.
              </div>
            )}
          </div>
        </div>
      ) : tokenError ? (
        <div>
          <div className="clay-icon-box flex h-14 w-14 items-center justify-center text-rose-600 dark:text-rose-400">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-xl font-extrabold text-slate-900 dark:text-white">
            Tautan Tidak Berlaku
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {tokenError}
          </p>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Demi keamanan, tautan hanya dapat dipakai satu kali dan memiliki masa berlaku terbatas.
            Minta Super Admin Sekolah atau Admin Platform menerbitkan tautan baru.
          </p>
          <Link href="/login" className="clay-btn-secondary mt-6 inline-flex px-4 py-2.5 text-xs">
            Ke Halaman Login
          </Link>
        </div>
      ) : (
        <div>
          <div className="clay-icon-box flex h-14 w-14 items-center justify-center">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {isInvite ? 'Aktivasi Akun & Buat Sandi Pribadi' : 'Atur Ulang Kata Sandi'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            {tokenInfo ? (
              <>
                Untuk akun <strong className="font-mono">{tokenInfo.maskedEmail}</strong>. Sandi
                yang Anda buat bersifat sepenuhnya pribadi dan tidak diketahui oleh admin mana pun.
              </>
            ) : (
              'Buat kata sandi pribadi baru untuk akun EduForge AI Anda.'
            )}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {!queryToken && (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Token Aktivasi / Pemulihan *
                </label>
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Tempel token dari tautan undangan"
                  className="clay-inset mt-1.5 w-full px-4 py-3 font-mono text-xs"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Kata Sandi Pribadi Baru *
              </label>
              <div className="relative mt-1.5">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Min. 8 karakter (huruf besar, kecil, angka)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="clay-inset w-full px-4 py-3 pr-11 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Tampilkan sandi"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-sky-600"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Konfirmasi Kata Sandi Baru *
              </label>
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Ulangi kata sandi baru"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="clay-inset mt-1.5 w-full px-4 py-3 text-sm"
              />
            </div>

            <div className="clay-inset flex items-start gap-2.5 p-3.5 text-xs text-slate-600 dark:text-slate-300">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              <span>
                Dengan menyimpan sandi ini, Anda menyetujui{' '}
                <Link href="/privasi" className="font-bold text-sky-600 hover:underline">
                  Kebijakan Privasi UU PDP
                </Link>{' '}
                EduForge AI.
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="clay-btn-primary inline-flex w-full items-center justify-center gap-2 px-4 py-3.5 text-sm disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Menyimpan...' : 'Simpan Kata Sandi Pribadi'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#090F1D]">
      <Navbar />
      <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-14 sm:px-6">
        <Suspense
          fallback={
            <div className="clay-surface flex justify-center p-10">
              <Loader2 className="h-6 w-6 animate-spin text-sky-600" />
            </div>
          }
        >
          <ResetPasswordFormContent />
        </Suspense>
      </main>
    </div>
  );
}

