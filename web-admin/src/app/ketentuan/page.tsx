import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Building2, FileCheck2, Scale, ShieldAlert } from 'lucide-react';
import { Navbar } from '@/components/navbar';

export const metadata: Metadata = {
  title: 'Syarat Layanan & Perjanjian Pemrosesan Data (DPA)',
  description:
    'Ketentuan penggunaan platform EduForge AI dan Perjanjian Pemrosesan Data (Data Processing Agreement) antara Sekolah dan EduForge AI sesuai UU PDP.',
  alternates: {
    canonical: '/ketentuan',
  },
  openGraph: {
    title: 'Syarat Layanan & DPA | EduForge AI',
    description:
      'Ketentuan penggunaan platform EduForge AI dan Perjanjian Pemrosesan Data (Data Processing Agreement).',
    url: '/ketentuan',
    type: 'website',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Syarat Layanan dan DPA EduForge AI',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Syarat Layanan & DPA | EduForge AI',
    description:
      'Ketentuan penggunaan platform EduForge AI dan Perjanjian Pemrosesan Data (Data Processing Agreement).',
    images: ['/og-image.png'],
  },
};

export default function TermsAndDpaPage() {
  return (
    <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#090F1D]">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <Link
          href="/"
          className="clay-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Beranda
        </Link>

        <div className="clay-surface mt-6 p-7 sm:p-10">
          <span className="clay-badge inline-flex items-center gap-2 px-3.5 py-1.5 text-xs">
            <Scale className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            Syarat Layanan & DPA • Versi 2026-11-v1
          </span>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Syarat Layanan & Perjanjian Pemrosesan Data (DPA)
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Dengan mendaftarkan sekolah di EduForge AI, pihak sekolah (sebagai{' '}
            <strong>Pengendali Data Pribadi</strong>) dan pengelola EduForge AI (sebagai{' '}
            <strong>Prosesor Data Pribadi</strong>) menyepakati batasan tanggung jawab berikut
            sesuai UU No. 27 Tahun 2022 (UU PDP) dan PP No. 71 Tahun 2019 (PP PSTE).
          </p>

          <div className="mt-8 space-y-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            <div className="clay-card p-6">
              <div className="flex items-center gap-3">
                <span className="clay-icon-box flex h-10 w-10 items-center justify-center">
                  <Building2 className="h-5 w-5" />
                </span>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  1. Kewajiban Sekolah (Pengendali Data)
                </h2>
              </div>
              <p className="mt-3">
                Sekolah bertanggung jawab memastikan keabsahan dasar pemrosesan data guru dan
                siswa, termasuk memperoleh persetujuan orang tua/wali bagi peserta didik di bawah
                umur sebelum membuat akun siswa (UU PDP Pasal 25). Sekolah wajib menjaga kerahasiaan
                akun Super Admin Sekolah dan segera menangguhkan akun guru/siswa yang sudah tidak
                aktif atau lulus.
              </p>
            </div>

            <div className="clay-card p-6">
              <div className="flex items-center gap-3">
                <span className="clay-icon-box flex h-10 w-10 items-center justify-center">
                  <FileCheck2 className="h-5 w-5" />
                </span>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  2. Kewajiban EduForge AI (Prosesor Data)
                </h2>
              </div>
              <p className="mt-3">
                EduForge AI memproses data semata-mata untuk menyediakan fitur manajemen kelas,
                modul ajar, evaluasi, dan generasi konten AI berdasarkan instruksi sekolah. Kami
                menerapkan isolasi logis multi-tenant, hashing sandi Argon2id, sensor PII otomatis
                sebelum pemrosesan AI, pencatatan audit log, serta larangan akses sepihak oleh
                Platform Admin terhadap akun atau sandi Guru dan Siswa.
              </p>
            </div>

            <div className="clay-card p-6">
              <div className="flex items-center gap-3">
                <span className="clay-icon-box flex h-10 w-10 items-center justify-center">
                  <ShieldAlert className="h-5 w-5" />
                </span>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  3. Penghentian Layanan & Pemusnahan Data
                </h2>
              </div>
              <p className="mt-3">
                Sekolah dapat meminta penangguhan atau penghapusan data pengguna kapan saja melalui
                Super Admin Sekolah. Apabila terjadi pelanggaran penyalahgunaan layanan, Platform
                Admin berhak menangguhkan akses tenant sekolah dengan pemberitahuan tertulis dan
                pencatatan di Log Audit Keamanan.
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/privasi" className="clay-btn-secondary px-5 py-3 text-xs">
              Lihat Kebijakan Privasi
            </Link>
            <Link href="/daftar-sekolah" className="clay-btn-primary px-5 py-3 text-xs">
              Lanjutkan Pendaftaran Sekolah
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

