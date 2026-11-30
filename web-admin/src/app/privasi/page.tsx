import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  KeyRound,
  Lock,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Navbar } from '@/components/navbar';

export const metadata: Metadata = {
  title: 'Kebijakan Privasi & Kepatuhan UU PDP',
  description:
    'Komitmen pelindungan data pribadi pengguna, data anak/siswa, pemisahan Pengendali dan Prosesor Data, serta keamanan sandi di EduForge AI sesuai UU No. 27 Tahun 2022 (UU PDP).',
  alternates: {
    canonical: '/privasi',
  },
  openGraph: {
    title: 'Kebijakan Privasi & Kepatuhan UU PDP | EduForge AI',
    description:
      'Komitmen pelindungan data pribadi pengguna dan kepatuhan UU No. 27 Tahun 2022 (UU PDP) di platform EduForge AI.',
    url: '/privasi',
    type: 'website',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Kebijakan Privasi EduForge AI',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kebijakan Privasi & Kepatuhan UU PDP | EduForge AI',
    description:
      'Komitmen pelindungan data pribadi pengguna dan kepatuhan UU No. 27 Tahun 2022 (UU PDP) di platform EduForge AI.',
    images: ['/og-image.png'],
  },
};

const sections = [
  {
    icon: ShieldCheck,
    title: '1. Pemisahan Peran Hukum: Pengendali vs Prosesor Data',
    points: [
      'Sekolah / Lembaga Pendidikan bertindak sebagai Pengendali Data Pribadi (Data Controller) sesuai UU No. 27 Tahun 2022 (UU PDP). Sekolah memegang kendali penuh atas pembuatan, penangguhan, pemulihan, dan penghapusan akun Guru serta Siswa di lingkungan lembaganya.',
      'EduForge AI (Pemilik Platform) bertindak sebagai Prosesor Data Pribadi (Data Processor) yang menyediakan infrastruktur sistem secara terisolasi per sekolah. Platform Admin tidak mengakses, menelusuri, atau mereset kata sandi akun Guru dan Siswa lintas sekolah.',
    ],
  },
  {
    icon: Users,
    title: '2. Pelindungan Khusus Data Anak & Siswa (UU PDP Pasal 4 & Pasal 25)',
    points: [
      'Data siswa sekolah dikategorikan sebagai Data Pribadi Bersifat Spesifik (Data Anak) yang wajib dilindungi dengan standar keamanan lebih tinggi.',
      'EduForge AI menutup pendaftaran mandiri publik (closed enrollment). Akun siswa hanya dapat dibuat oleh Super Admin Sekolah resmi setelah pihak sekolah memastikan persetujuan orang tua/wali sesuai ketentuan hukum.',
      'Kami hanya mengumpulkan data minimal (Data Minimization) yang relevan untuk proses belajar-mengajar: nama, email sekolah, jenjang/kelas, serta aktivitas pembelajaran.',
    ],
  },
  {
    icon: KeyRound,
    title: '3. Privasi Kata Sandi & Arsitektur Zero-Knowledge Kredensial',
    points: [
      'Seluruh kata sandi disimpan menggunakan hashing kriptografis satu arah Argon2id (memoryCost 64 MiB). Tidak seorang pun, termasuk Platform Admin maupun Super Admin Sekolah, dapat membaca atau mendekripsi sandi pengguna.',
      'Pembuatan akun dan pemulihan kata sandi mengutamakan tautan aktivasi/reset sekali pakai berbatas waktu (berlaku 30 menit untuk reset dan 72 jam untuk aktivasi awal) sehingga pengguna menentukan sendiri sandi pribadinya.',
      'Apabila sekolah memakai sandi sementara untuk siswa tanpa email, sistem secara otomatis mewajibkan penggantian sandi pada login pertama sebelum fitur lain dapat diakses, sekaligus mencabut seluruh sesi lama.',
    ],
  },
  {
    icon: Database,
    title: '4. Pemrosesan Dokumen Ajar oleh AI & PII Guard Otomatis',
    points: [
      'Sebelum dokumen ajar dikirim ke mesin kecerdasan buatan (LLM), layanan AI EduForge menjalankan PII Guard otomatis yang menyensor alamat email, nomor telepon Indonesia, NIK, NISN berlabel, serta nomor rekening.',
      'Data siswa, nilai evaluasi, dan dokumen internal sekolah tidak digunakan untuk melatih model AI publik maupun tujuan periklanan atau profiling komersial.',
      'Seluruh output AI di EduForge AI bersifat pendukung pembelajaran dengan kendali penuh di tangan Guru (Human-in-the-Loop).',
    ],
  },
  {
    icon: Lock,
    title: '5. Hak Subjek Data, Audit Log & Notifikasi Insiden (3x24 Jam)',
    points: [
      'Setiap Guru, Siswa, dan Admin Sekolah memiliki hak informasi, hak akses, hak koreksi profil, hak ganti sandi mandiri, serta hak penghapusan data melalui Super Admin Sekolah sebagai Pengendali Data.',
      'Setiap tindakan sensitif (persetujuan sekolah, pembuatan akun, penerbitan tautan pemulihan, penangguhan) tercatat secara permanen di Log Audit Keamanan yang transparan dan dapat dipantau langsung oleh Super Admin Sekolah.',
      'Apabila terjadi kegagalan pelindungan data pribadi, EduForge AI berkomitmen menyampaikan notifikasi tertulis maksimal 3 x 24 jam sesuai Pasal 46 UU PDP beserta langkah pemulihannya.',
    ],
  },
];

export default function PrivacyPolicyPage() {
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
            <ShieldCheck className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            Versi 2026-11-v1 • Selaras UU PDP No. 27 Tahun 2022
          </span>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Kebijakan Privasi & Pelindungan Data Pribadi
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            EduForge AI dirancang dengan prinsip <strong>Privacy by Design</strong> dan{' '}
            <strong>Least Privilege</strong>. Dokumen ini menjelaskan bagaimana data sekolah,
            guru, dan siswa dilindungi secara teknis dan hukum di seluruh ekosistem web dan
            aplikasi mobile kami.
          </p>

          <div className="mt-8 space-y-6">
            {sections.map((sec) => {
              const Icon = sec.icon;
              return (
                <section key={sec.title} className="clay-card p-6">
                  <div className="flex items-center gap-3">
                    <span className="clay-icon-box flex h-10 w-10 shrink-0 items-center justify-center">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {sec.title}
                    </h2>
                  </div>
                  <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {sec.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>

          <div className="clay-inset mt-8 flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Hubungi Petugas Pelindungan Data (DPO)
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Untuk permintaan hak subjek data, audit kepatuhan sekolah, atau laporan insiden
                keamanan, hubungi admin platform atau lihat Perjanjian Pemrosesan Data (DPA).
              </p>
            </div>
            <Link
              href="/ketentuan"
              className="clay-btn-primary shrink-0 px-4 py-2.5 text-center text-xs"
            >
              Baca Syarat & DPA
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

