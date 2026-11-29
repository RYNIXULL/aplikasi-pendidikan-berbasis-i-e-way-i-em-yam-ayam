'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { apiRequest, ApiError, SchoolLevel } from '@/lib/api';
import { useToast } from '@/components/ui/toast';

interface RegistrationResult {
  school: {
    id: string;
    name: string;
    schoolCode: string;
    level: string;
    status: string;
  };
  adminEmail: string;
  message: string;
}

export function SchoolRegisterForm() {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [result, setResult] = useState<RegistrationResult | null>(null);

  const [form, setForm] = useState({
    schoolName: '',
    npsn: '',
    level: 'SMA' as SchoolLevel,
    city: '',
    province: '',
    address: '',
    contactPhone: '',
    adminFullName: '',
    adminEmail: '',
    adminPassword: '',
    confirmPassword: '',
    acceptPrivacyPolicy: false,
    acceptParentalConsentResponsibility: false,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (form.adminPassword !== form.confirmPassword) {
      showToast({
        title: 'Kata sandi tidak cocok',
        message: 'Pastikan konfirmasi kata sandi sama persis.',
        variant: 'warning',
      });
      return;
    }

    if (!form.acceptPrivacyPolicy || !form.acceptParentalConsentResponsibility) {
      showToast({
        title: 'Persetujuan privasi wajib dicentang',
        message:
          'Pihak sekolah wajib menyetujui Kebijakan Privasi/DPA serta tanggung jawab persetujuan orang tua/wali sesuai UU PDP.',
        variant: 'warning',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<RegistrationResult>('/schools/register', {
        method: 'POST',
        auth: false,
        body: {
          schoolName: form.schoolName.trim(),
          npsn: form.npsn.trim() || undefined,
          level: form.level,
          city: form.city.trim(),
          province: form.province.trim() || undefined,
          address: form.address.trim() || undefined,
          contactPhone: form.contactPhone.trim() || undefined,
          adminFullName: form.adminFullName.trim(),
          adminEmail: form.adminEmail.trim().toLowerCase(),
          adminPassword: form.adminPassword,
          acceptPrivacyPolicy: true,
          acceptParentalConsentResponsibility: true,
        },
      });
      setResult(res.data);
      showToast({
        title: 'Pendaftaran sekolah terkirim',
        message: res.data.message,
        variant: 'success',
      });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Gagal mengirim pendaftaran sekolah.';
      showToast({ title: 'Pendaftaran gagal', message: msg, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="clay-surface p-8">
        <div className="clay-icon-box flex h-14 w-14 items-center justify-center text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h2 className="mt-5 text-xl font-extrabold text-slate-900 dark:text-white">
          Pengajuan Sekolah Berhasil Dikirim
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {result.message}
        </p>

        <div className="clay-inset mt-6 space-y-3 p-5 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Nama Sekolah</span>
            <span className="font-bold text-slate-900 dark:text-white">{result.school.name}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Kode Sekolah</span>
            <span className="font-mono font-bold text-sky-600 dark:text-sky-400">
              {result.school.schoolCode}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Email Super Admin Sekolah</span>
            <span className="font-semibold text-slate-900 dark:text-white">{result.adminEmail}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Status Verifikasi</span>
            <span className="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
              Menunggu Persetujuan Admin Platform
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/login"
            className="clay-btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm"
          >
            <ShieldCheck className="h-4 w-4" />
            Ke Halaman Login Admin
          </Link>
          <Link
            href="/"
            className="clay-btn-secondary inline-flex items-center gap-2 px-5 py-3 text-sm"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  const inputClass = 'clay-inset mt-1.5 w-full px-4 py-2.5 text-sm placeholder-slate-400';

  return (
    <form onSubmit={handleSubmit} className="clay-surface p-7 sm:p-9">
      <div className="flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <span className="clay-icon-box flex h-10 w-10 items-center justify-center">
          <Building2 className="h-5 w-5" />
        </span>
        <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
          1. Identitas Sekolah / Lembaga
        </h2>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            Nama Resmi Sekolah *
          </label>
          <input
            type="text"
            required
            minLength={3}
            placeholder="Contoh: SMA Negeri 2 Bandar Lampung"
            value={form.schoolName}
            onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            Jenjang Pendidikan *
          </label>
          <select
            value={form.level}
            onChange={(e) => setForm({ ...form, level: e.target.value as SchoolLevel })}
            className={inputClass}
          >
            <option value="SD">SD / MI</option>
            <option value="SMP">SMP / MTs</option>
            <option value="SMA">SMA / MA</option>
            <option value="SMK">SMK</option>
            <option value="PERGURUAN_TINGGI">Perguruan Tinggi</option>
            <option value="LAINNYA">Lembaga Kursus / Lainnya</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            NPSN (Opsional)
          </label>
          <input
            type="text"
            placeholder="8 digit NPSN"
            value={form.npsn}
            onChange={(e) => setForm({ ...form, npsn: e.target.value })}
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            Kota / Kabupaten *
          </label>
          <input
            type="text"
            required
            minLength={2}
            placeholder="Contoh: Bandar Lampung"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            Provinsi
          </label>
          <input
            type="text"
            placeholder="Contoh: Lampung"
            value={form.province}
            onChange={(e) => setForm({ ...form, province: e.target.value })}
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            Alamat Sekolah
          </label>
          <input
            type="text"
            placeholder="Jl. Pendidikan No. ..."
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            Nomor Telepon / WhatsApp Sekolah
          </label>
          <input
            type="tel"
            placeholder="08xxxxxxxxxx"
            value={form.contactPhone}
            onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
            className={inputClass}
          />
        </div>
      </div>

      <div className="mt-8 flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <span className="clay-icon-box flex h-10 w-10 items-center justify-center">
          <UserCheck className="h-5 w-5" />
        </span>
        <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
          2. Akun Super Admin Sekolah
        </h2>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            Nama Lengkap Penanggung Jawab (Super Admin Sekolah) *
          </label>
          <input
            type="text"
            required
            minLength={2}
            placeholder="Contoh: Drs. Ahmad Fauzi"
            value={form.adminFullName}
            onChange={(e) => setForm({ ...form, adminFullName: e.target.value })}
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            Email Login Super Admin Sekolah *
          </label>
          <input
            type="email"
            required
            placeholder="admin@sekolahanda.sch.id"
            value={form.adminEmail}
            onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            Kata Sandi *
          </label>
          <div className="relative">
            <input
              type={showPass ? 'text' : 'password'}
              required
              minLength={8}
              placeholder="Min. 8 karakter (A-Z, a-z, 0-9)"
              value={form.adminPassword}
              onChange={(e) => setForm({ ...form, adminPassword: e.target.value })}
              className={`${inputClass} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              aria-label="Tampilkan sandi"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 pt-1 text-slate-400 hover:text-sky-600"
            >
              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            Konfirmasi Kata Sandi *
          </label>
          <input
            type={showPass ? 'text' : 'password'}
            required
            minLength={8}
            placeholder="Ulangi kata sandi"
            value={form.confirmPassword}
            onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
            className={inputClass}
          />
        </div>
      </div>

      {/* UU PDP Compliance & DPA Consent */}
      <div className="clay-inset mt-6 space-y-3.5 p-5">
        <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
          3. Persetujuan Pelindungan Data Pribadi (UU PDP No. 27 Tahun 2022)
        </p>
        <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={form.acceptPrivacyPolicy}
            onChange={(e) => setForm({ ...form, acceptPrivacyPolicy: e.target.checked })}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
          />
          <span>
            Saya menyetujui{' '}
            <Link href="/privasi" target="_blank" className="font-bold text-sky-600 hover:underline">
              Kebijakan Privasi
            </Link>{' '}
            serta{' '}
            <Link href="/ketentuan" target="_blank" className="font-bold text-sky-600 hover:underline">
              Perjanjian Pemrosesan Data (DPA)
            </Link>{' '}
            di mana Sekolah berperan sebagai <strong>Pengendali Data</strong> dan EduForge AI
            sebagai <strong>Prosesor Data</strong>.
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={form.acceptParentalConsentResponsibility}
            onChange={(e) =>
              setForm({ ...form, acceptParentalConsentResponsibility: e.target.checked })
            }
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
          />
          <span>
            Pihak sekolah memahami bahwa data siswa adalah <strong>Data Anak (Spesifik)</strong>{' '}
            dan bertanggung jawab memastikan persetujuan orang tua/wali sebelum mendaftarkan akun
            siswa (UU PDP Pasal 25).
          </span>
        </label>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="clay-btn-primary mt-6 inline-flex w-full items-center justify-center gap-2 px-5 py-3.5 text-sm disabled:opacity-60"
      >
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        {submitting ? 'Mengirim Pendaftaran...' : 'Ajukan Pendaftaran Sekolah'}
      </button>
    </form>
  );
}
