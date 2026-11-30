import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  Cpu,
  FileText,
  Gamepad2,
  Lock,
  School,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Navbar } from '@/components/navbar';
import { AppGalleryShowcase } from '@/components/app-gallery-showcase';

export default function LandingPage() {
  const highlights = [
    { value: '7 Format', label: 'Konten AI Tervalidasi' },
    { value: '6 Engine', label: 'Game Edukatif Native' },
    { value: '3 Format', label: 'Dokumen PDF, DOCX, PPTX' },
    { value: '100%', label: 'Isolasi Data per Sekolah' },
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': 'https://eduforgeai.web.id/#website',
        url: 'https://eduforgeai.web.id',
        name: 'EduForge AI',
        description:
          'Platform pembelajaran dan LMS berbasis AI untuk sekolah modern di Indonesia.',
        inLanguage: 'id-ID',
      },
      {
        '@type': 'Organization',
        '@id': 'https://eduforgeai.web.id/#organization',
        name: 'EduForge AI',
        url: 'https://eduforgeai.web.id',
        logo: {
          '@type': 'ImageObject',
          url: 'https://eduforgeai.web.id/screenshots/teacher-dashboard.webp',
        },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': 'https://eduforgeai.web.id/#software',
        name: 'EduForge AI',
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Android, Web',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'IDR',
        },
        description:
          'Platform pembelajaran berbasis AI multi-sekolah untuk mengubah dokumen ajar menjadi rangkuman, slide presentasi, kuis, flashcards, mind map, worksheet, dan game edukatif.',
        screenshot: 'https://eduforgeai.web.id/screenshots/teacher-dashboard.webp',
      },
    ],
  };

  const features = [
    {
      icon: FileText,
      title: 'Ekstraksi Modul Ajar Otomatis',
      desc: 'Unggah PDF, DOCX, atau PPTX. Sistem mengekstrak teks, struktur bab, konsep kunci, dan rujukan halaman secara akurat.',
    },
    {
      icon: Cpu,
      title: '7 Format Materi Berbasis AI',
      desc: 'Hasilkan Rangkuman, Kuis, Slide PPTX siap ekspor, Flashcards, Mind Map, Worksheet, dan Game Edukatif dari satu dokumen.',
    },
    {
      icon: Gamepad2,
      title: '6 Engine Game Edukatif Native',
      desc: 'Quiz Battle, Word Matching, True or False, Memory Cards, Crossword, dan Word Puzzle langsung di ponsel siswa.',
    },
    {
      icon: Building2,
      title: 'Arsitektur Multi-Sekolah Terisolasi',
      desc: 'Setiap sekolah memiliki ruang data dan Super Admin sendiri. Kelas, guru, dan siswa tidak saling bercampur antar sekolah.',
    },
    {
      icon: Lock,
      title: 'Kontrol Akun Tertutup & Aman',
      desc: 'Pendaftaran bebas ditutup. Seluruh akun guru dan siswa dibuat, dinonaktifkan, atau direset kata sandinya secara terpusat.',
    },
    {
      icon: BarChart3,
      title: 'Evaluasi Berwaktu & Analitik KKM',
      desc: 'Penilaian objektif otomatis, koreksi esai manual oleh guru, serta grafik capaian belajar kelas secara real-time.',
    },
  ];

  const steps = [
    {
      number: '01',
      title: 'Daftarkan Sekolah Anda',
      desc: 'Perwakilan sekolah mengisi identitas lembaga (NPSN, jenjang, kota) dan akun calon Super Admin Sekolah melalui formulir daring.',
    },
    {
      number: '02',
      title: 'Verifikasi Admin Platform',
      desc: 'Admin Platform meninjau pengajuan sekolah, menentukan kuota guru/siswa, lalu menyetujui aktivasi sekolah secara terkendali.',
    },
    {
      number: '03',
      title: 'Kelola Akun Guru & Siswa',
      desc: 'Setelah disetujui, Super Admin Sekolah langsung login ke portal web untuk membuat akun guru dan siswa (satuan atau massal) siap pakai di aplikasi mobile.',
    },
  ];

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#F0F5FA] text-slate-900 dark:bg-[#090F1D] dark:text-slate-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Ambient Pastel Sky Glow Blobs */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-sky-300/30 blur-3xl dark:bg-sky-500/12" />
        <div className="absolute right-[-8%] top-[18%] h-[28rem] w-[28rem] rounded-full bg-cyan-200/35 blur-3xl dark:bg-cyan-500/10" />
        <div className="absolute bottom-[-10%] left-[25%] h-96 w-96 rounded-full bg-blue-200/30 blur-3xl dark:bg-blue-600/10" />
      </div>

      <Navbar />

      <main>
        {/* Hero Section */}
        <section className="relative py-16 lg:py-24">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
            <div className="lg:col-span-6">
              <div className="clay-badge inline-flex items-center gap-2 px-4 py-2 text-xs">
                <School className="h-3.5 w-3.5" />
                Ekosistem Pembelajaran AI Multi-Sekolah
              </div>

              <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl sm:leading-[1.12]">
                Ubah Modul Ajar Menjadi{' '}
                <span className="bg-gradient-to-r from-sky-500 via-sky-600 to-blue-700 bg-clip-text text-transparent dark:from-sky-300 dark:via-sky-400 dark:to-cyan-300">
                  Pengalaman Belajar Interaktif
                </span>{' '}
                untuk Sekolah Anda
              </h1>

              <p className="mt-5 text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
                EduForge AI membantu guru mengubah dokumen PDF, DOCX, dan PPTX menjadi rangkuman,
                slide presentasi, kuis evaluasi, flashcards, mind map, hingga game edukatif. Dilengkapi
                Portal Admin Multi-Sekolah dengan kontrol akun tertutup yang aman dan terstruktur.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/daftar-sekolah"
                  className="clay-btn-primary inline-flex items-center gap-2 px-6 py-3.5 text-sm"
                >
                  Daftarkan Sekolah Anda
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="clay-btn-secondary inline-flex items-center gap-2 px-6 py-3.5 text-sm"
                >
                  <ShieldCheck className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  Masuk Portal Admin
                </Link>
              </div>

              <div className="mt-10 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                {highlights.map((item) => (
                  <div key={item.label} className="clay-card px-4 py-4">
                    <p className="tabular-nums text-lg font-extrabold text-sky-600 dark:text-sky-400">
                      {item.value}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold leading-snug text-slate-600 dark:text-slate-300">
                      {item.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Hero Real Mobile App WebP Showcase */}
            <div className="lg:col-span-6">
              <div className="clay-surface relative mx-auto max-w-xl p-6 sm:p-8">
                <div className="flex items-center justify-center gap-4">
                  <div className="clay-phone-frame hidden w-40 shrink-0 -rotate-2 overflow-hidden sm:block">
                    <div className="relative aspect-[9/20] w-full">
                      <Image
                        src="/screenshots/student-dashboard.webp"
                        alt="Beranda Siswa EduForge AI"
                        fill
                        priority
                        sizes="160px"
                        className="object-cover object-top"
                      />
                    </div>
                  </div>
                  <div className="clay-phone-frame z-10 w-52 shrink-0 overflow-hidden sm:w-60">
                    <div className="relative aspect-[9/20] w-full">
                      <Image
                        src="/screenshots/teacher-ai-generator.webp"
                        alt="AI Generator Guru EduForge AI"
                        fill
                        priority
                        sizes="240px"
                        className="object-cover object-top"
                      />
                    </div>
                  </div>
                  <div className="clay-phone-frame hidden w-40 shrink-0 rotate-2 overflow-hidden md:block">
                    <div className="relative aspect-[9/20] w-full">
                      <Image
                        src="/screenshots/teacher-dashboard.webp"
                        alt="Dashboard Guru EduForge AI"
                        fill
                        priority
                        sizes="160px"
                        className="object-cover object-top"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="fitur" className="py-16 lg:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <span className="clay-badge inline-block px-3.5 py-1.5 text-xs">
                Kapabilitas Inti
              </span>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                Dirancang Khusus untuk Standar Akademik Sekolah Modern
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
                Seluruh materi yang dihasilkan AI tervalidasi ketat terhadap dokumen sumber asli
                dengan sitasi halaman yang jelas, bukan jawaban tanpa dasar.
              </p>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f) => {
                const Icon = f.icon;
                return (
                  <div key={f.title} className="clay-card group relative overflow-hidden p-7">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 -translate-x-full -skew-x-12 bg-gradient-to-r from-transparent via-white/55 to-transparent transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-full dark:via-sky-400/10"
                    />
                    <div className="clay-icon-box flex h-12 w-12 items-center justify-center group-hover:-rotate-6 group-hover:scale-110">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-5 text-base font-bold text-slate-900 dark:text-white">
                      {f.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {f.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Real App WebP Gallery */}
        <section id="galeri" className="py-16 lg:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 max-w-2xl">
              <span className="clay-badge inline-block px-3.5 py-1.5 text-xs">
                Pratinjau Aplikasi Mobile
              </span>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                Tampilan Asli Aplikasi EduForge AI untuk Guru & Siswa
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
                Seluruh tangkapan layar diambil langsung dari aplikasi Android EduForge AI dan
                dikompresi ke format WebP agar halaman tetap ringan diakses dari perangkat apa pun.
              </p>
            </div>

            <AppGalleryShowcase />
          </div>
        </section>

        {/* Multi-School Onboarding Workflow */}
        <section id="alur-sekolah" className="py-16 lg:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5">
                <span className="clay-badge inline-block px-3.5 py-1.5 text-xs">
                  Tata Kelola Multi-Sekolah
                </span>
                <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  Satu Platform, Banyak Sekolah, Kontrol Penuh di Tangan Admin
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
                  Pemilik platform memegang kendali persetujuan sekolah dan kuota global. Setiap
                  sekolah yang disetujui mendapatkan Super Admin Sekolah sendiri untuk mengelola
                  seluruh akun guru dan siswa secara tertutup.
                </p>

                <ul className="mt-6 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                    <span>Persetujuan sekolah terverifikasi oleh Admin Platform sebelum aktif</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                    <span>Buat akun guru & siswa satuan maupun massal (CSV/daftar teks)</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                    <span>Suspend akun, reset kata sandi sementara, dan audit aktivitas tercatat</span>
                  </li>
                </ul>
              </div>

              <div className="grid gap-5 lg:col-span-7">
                {steps.map((s) => (
                  <div key={s.number} className="clay-card flex gap-4 p-6">
                    <span className="clay-btn-primary flex h-12 w-12 shrink-0 items-center justify-center font-mono text-sm font-extrabold">
                      {s.number}
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {s.title}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {s.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Pastel Sky Clay CTA Banner */}
            <div className="clay-card-blue mt-16 px-7 py-10 sm:px-12 sm:py-12">
              <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
                <div className="max-w-2xl">
                  <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                    Siap Menghadirkan EduForge AI di Sekolah Anda?
                  </h2>
                  <p className="mt-2 text-sm text-sky-50/95 sm:text-base">
                    Ajukan pendaftaran sekolah sekarang. Setelah diverifikasi oleh Admin Platform,
                    Anda akan langsung menjadi Super Admin Sekolah untuk mengelola guru dan siswa.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/daftar-sekolah"
                    className="clay-btn-secondary inline-flex items-center gap-2 px-6 py-3.5 text-sm !text-sky-700 dark:!bg-white dark:!text-sky-700"
                  >
                    <Users className="h-4 w-4" />
                    Daftarkan Sekolah Anda
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-2xl border-2 border-white/50 bg-white/15 px-6 py-3.5 text-sm font-bold text-white backdrop-blur-md transition hover:bg-white/25"
                  >
                    Masuk Portal Admin
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/60 bg-white/50 py-8 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/50">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs font-medium text-slate-500 dark:text-slate-400 sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} EduForge AI — Multi-School AI Learning Ecosystem.</p>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/privasi" className="hover:text-sky-600 dark:hover:text-sky-300">
              Kebijakan Privasi (UU PDP)
            </Link>
            <Link href="/ketentuan" className="hover:text-sky-600 dark:hover:text-sky-300">
              Syarat & DPA
            </Link>
            <Link href="/daftar-sekolah" className="hover:text-sky-600 dark:hover:text-sky-300">
              Daftarkan Sekolah
            </Link>
            <Link href="/login" className="hover:text-sky-600 dark:hover:text-sky-300">
              Portal Admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
