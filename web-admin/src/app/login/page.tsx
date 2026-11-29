'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, ShieldCheck, Building2 } from 'lucide-react';
import { Navbar } from '@/components/navbar';
import { useAuth } from '@/lib/auth-context';
import { ApiError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';

export default function LoginPage() {
  const router = useRouter();
  const { user, loading, login, logout } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (loading || !user) return;
    if (user.role === 'ADMIN') {
      router.replace('/admin');
    } else if (user.role === 'SCHOOL_ADMIN') {
      router.replace('/school');
    }
  }, [user, loading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const loggedUser = await login(email, password);
      if (loggedUser.role === 'ADMIN') {
        showToast({
          title: 'Login berhasil',
          message: 'Selamat datang di Konsol Platform Admin.',
          variant: 'success',
        });
        router.replace('/admin');
      } else if (loggedUser.role === 'SCHOOL_ADMIN') {
        showToast({
          title: 'Login berhasil',
          message: `Masuk ke panel Super Admin ${loggedUser.school?.name || 'Sekolah'}.`,
          variant: 'success',
        });
        router.replace('/school');
      } else {
        await logout();
        showToast({
          title: 'Akses khusus Admin',
          message: 'Akun Guru dan Siswa digunakan melalui aplikasi mobile EduForge AI.',
          variant: 'warning',
        });
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Gagal masuk ke sistem.';
      showToast({ title: 'Login gagal', message: msg, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#090F1D]">
      <Navbar />

      <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-16 sm:px-6">
        <div className="clay-surface p-8 sm:p-9">
          <div className="clay-icon-box flex h-14 w-14 items-center justify-center">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Portal Web Admin
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Masuk sebagai <strong>Platform Admin</strong> atau <strong>Super Admin Sekolah</strong>{' '}
            untuk mengelola lembaga dan akun pengguna.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Alamat Email
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="admin@eduforge.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="clay-inset mt-1.5 w-full px-4 py-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Kata Sandi
              </label>
              <div className="relative mt-1.5">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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

            <button
              type="submit"
              disabled={submitting}
              className="clay-btn-primary mt-2 inline-flex w-full items-center justify-center gap-2 px-4 py-3.5 text-sm disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Memverifikasi...' : 'Masuk ke Dashboard'}
            </button>
          </form>

          <div className="mt-7 border-t border-slate-100 pt-5 text-center dark:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Sekolah Anda belum terdaftar di EduForge AI?
            </p>
            <Link
              href="/daftar-sekolah"
              className="clay-btn-secondary mt-3 inline-flex items-center gap-2 px-4 py-2.5 text-xs"
            >
              <Building2 className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              Daftarkan Sekolah Anda Sekarang
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
