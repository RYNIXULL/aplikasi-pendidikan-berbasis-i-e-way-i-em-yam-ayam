import type { Metadata } from 'next';
import { CheckCircle2, Clock, Lock, School } from 'lucide-react';
import { Navbar } from '@/components/navbar';
import { SchoolRegisterForm } from '@/components/school-register-form';

export const metadata: Metadata = {
  title: 'Daftarkan Sekolah Anda',
  description:
    'Ajukan pendaftaran sekolah untuk bergabung ke ekosistem EduForge AI dan dapatkan akses Super Admin Sekolah guna mengelola akun guru dan siswa secara mandiri.',
  alternates: {
    canonical: '/daftar-sekolah',
  },
  openGraph: {
    title: 'Daftarkan Sekolah Anda | EduForge AI',
    description:
      'Ajukan pendaftaran sekolah Anda untuk mendapatkan akses Super Admin Sekolah dan mulai implementasikan pembelajaran berbasis AI.',
    url: '/daftar-sekolah',
    type: 'website',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Pendaftaran Sekolah EduForge AI',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Daftarkan Sekolah Anda | EduForge AI',
    description:
      'Ajukan pendaftaran sekolah Anda untuk mendapatkan akses Super Admin Sekolah dan mulai implementasikan pembelajaran berbasis AI.',
    images: ['/og-image.png'],
  },
};

export default function RegisterSchoolPage() {
  return (
    <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#090F1D]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="clay-badge inline-flex items-center gap-2 px-4 py-1.5 text-xs">
              <School className="h-3.5 w-3.5" />
              Pendaftaran Lembaga Pendidikan
            </div>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Daftarkan Sekolah Anda di EduForge AI
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Setelah formulir ini dikirim, pengajuan Anda akan ditinjau oleh Admin Platform. Begitu
              disetujui, akun yang Anda daftarkan otomatis menjadi{' '}
              <strong className="font-bold text-slate-900 dark:text-white">
                Super Admin Sekolah
              </strong>{' '}
              untuk sekolah Anda.
            </p>

            <div className="mt-8 space-y-4">
              <div className="clay-card flex gap-4 p-5">
                <span className="clay-icon-box flex h-11 w-11 shrink-0 items-center justify-center text-amber-600 dark:text-amber-400">
                  <Clock className="h-5 w-5" />
                </span>
                <div className="text-sm">
                  <p className="font-bold text-slate-900 dark:text-white">
                    Verifikasi Terkendali (Pending -&gt; Aktif)
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Menjaga kualitas dan keamanan platform dengan verifikasi manual oleh Admin
                    Platform.
                  </p>
                </div>
              </div>

              <div className="clay-card flex gap-4 p-5">
                <span className="clay-icon-box flex h-11 w-11 shrink-0 items-center justify-center">
                  <Lock className="h-5 w-5" />
                </span>
                <div className="text-sm">
                  <p className="font-bold text-slate-900 dark:text-white">
                    Kontrol Akun Guru & Siswa Tertutup
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Hanya Super Admin Sekolah dan Admin Platform yang dapat membuat, menangguhkan,
                    atau mereset sandi akun guru dan siswa.
                  </p>
                </div>
              </div>

              <div className="clay-card flex gap-4 p-5">
                <span className="clay-icon-box flex h-11 w-11 shrink-0 items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <div className="text-sm">
                  <p className="font-bold text-slate-900 dark:text-white">
                    Isolasi Ruang Data per Sekolah
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Kode kelas, dokumen ajar, evaluasi, dan progres belajar terisolasi khusus untuk
                    sekolah Anda.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <SchoolRegisterForm />
          </div>
        </div>
      </main>
    </div>
  );
}
