'use client';

import Image from 'next/image';
import { useState } from 'react';
import { BookOpen, GraduationCap, Maximize2 } from 'lucide-react';
import { Modal } from '@/components/ui/modal';

interface ScreenshotItem {
  src: string;
  title: string;
  caption: string;
  badge: string;
}

const TEACHER_SHOTS: ScreenshotItem[] = [
  {
    src: '/screenshots/teacher-dashboard.webp',
    title: 'Beranda Guru',
    caption: 'Ringkasan dokumen ajar, draf AI, kelas aktif, dan antrean penilaian.',
    badge: 'Dashboard',
  },
  {
    src: '/screenshots/teacher-ai-generator.webp',
    title: 'AI Content Generator',
    caption: 'Buat rangkuman, kuis, slide PPTX, flashcards, mind map, worksheet, dan game.',
    badge: 'AI Engine',
  },
  {
    src: '/screenshots/teacher-content-editor.webp',
    title: 'Review, Pratinjau & Ekspor',
    caption: 'Tinjau hasil AI langsung, ekspor PPTX, kelola versi, dan bagikan ke kelas.',
    badge: 'Review & PPTX',
  },
  {
    src: '/screenshots/teacher-analytics.webp',
    title: 'Analitik Kelas & KKM',
    caption: 'Pantau distribusi nilai siswa, ketuntasan KKM, dan tingkat partisipasi kelas.',
    badge: 'Analitik',
  },
];

const STUDENT_SHOTS: ScreenshotItem[] = [
  {
    src: '/screenshots/student-dashboard.webp',
    title: 'Beranda Siswa',
    caption: 'Akses cepat materi terbaru, tugas aktif, dan rata-rata capaian belajar.',
    badge: 'Beranda',
  },
  {
    src: '/screenshots/student-summary.webp',
    title: 'Pembaca Rangkuman AI',
    caption: 'Materi terstruktur lengkap dengan poin penting dan rujukan halaman dokumen.',
    badge: 'Rangkuman',
  },
  {
    src: '/screenshots/student-presentation.webp',
    title: 'Slide Presentasi Interaktif',
    caption: 'Pelajari slide presentasi langsung dari ponsel tanpa perlu mengunduh berkas.',
    badge: 'Slide',
  },
  {
    src: '/screenshots/student-flashcards.webp',
    title: 'Flashcards & Mind Map',
    caption: 'Kartu belajar interaktif dan peta konsep untuk membantu daya ingat siswa.',
    badge: 'Flashcards',
  },
  {
    src: '/screenshots/student-game.webp',
    title: 'Game Edukatif Native',
    caption: '6 mode game interaktif: Quiz Battle, Word Matching, True/False, TTS, dan lainnya.',
    badge: 'Game Engine',
  },
  {
    src: '/screenshots/student-quiz.webp',
    title: 'Kuis & Ujian Berwaktu',
    caption: 'Timer otomatis, skor objektif instan, dan pembahasan soal setelah selesai.',
    badge: 'Evaluasi',
  },
  {
    src: '/screenshots/student-mindmap.webp',
    title: 'Peta Konsep Hierarkis',
    caption: 'Visualisasi hubungan antar konsep dari dokumen modul pembelajaran.',
    badge: 'Mind Map',
  },
  {
    src: '/screenshots/student-progress.webp',
    title: 'Grafik Progres Belajar',
    caption: 'Lacak perkembangan skor kuis dan penyelesaian materi secara transparan.',
    badge: 'Progres',
  },
];

export function AppGalleryShowcase() {
  const [tab, setTab] = useState<'teacher' | 'student'>('teacher');
  const [activeShot, setActiveShot] = useState<ScreenshotItem | null>(null);

  const items = tab === 'teacher' ? TEACHER_SHOTS : STUDENT_SHOTS;

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="clay-inset inline-flex gap-1.5 !rounded-2xl p-1.5">
          <button
            type="button"
            onClick={() => setTab('teacher')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all ${
              tab === 'teacher'
                ? 'clay-btn-primary !border-[1.5px] !py-2 !shadow-md'
                : 'text-slate-600 hover:bg-white/70 hover:text-sky-600 dark:text-slate-300 dark:hover:bg-slate-800/70'
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            Pengalaman Guru (4 Layar)
          </button>
          <button
            type="button"
            onClick={() => setTab('student')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all ${
              tab === 'student'
                ? 'clay-btn-primary !border-[1.5px] !py-2 !shadow-md'
                : 'text-slate-600 hover:bg-white/70 hover:text-sky-600 dark:text-slate-300 dark:hover:bg-slate-800/70'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            Pengalaman Siswa (8 Layar)
          </button>
        </div>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Tangkapan layar asli aplikasi Android EduForge AI dalam format WebP teroptimasi
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item) => (
          <div key={item.src} className="clay-card group flex flex-col overflow-hidden p-3.5">
            <button
              type="button"
              onClick={() => setActiveShot(item)}
              className="clay-inset relative flex aspect-[9/16] w-full items-center justify-center overflow-hidden p-2.5 text-left"
            >
              <div className="relative h-full w-full overflow-hidden rounded-2xl shadow-sm">
                <Image
                  src={item.src}
                  alt={item.title}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  className="object-cover object-top transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                />
              </div>
              <span className="clay-btn-primary absolute right-4 top-4 flex h-9 w-9 items-center justify-center !rounded-xl p-0 opacity-0 transition group-hover:opacity-100">
                <Maximize2 className="h-4 w-4" />
              </span>
            </button>
            <div className="flex flex-1 flex-col px-1.5 pb-1 pt-4">
              <span className="clay-badge mb-2 inline-block w-fit px-3 py-0.5 text-[11px]">
                {item.badge}
              </span>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {item.caption}
              </p>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={activeShot !== null}
        onClose={() => setActiveShot(null)}
        title={activeShot?.title || ''}
        subtitle={activeShot?.caption}
        maxWidthClass="max-w-md"
      >
        {activeShot && (
          <div className="clay-phone-frame relative mx-auto aspect-[9/20] w-full max-w-[300px] overflow-hidden">
            <Image
              src={activeShot.src}
              alt={activeShot.title}
              fill
              sizes="300px"
              className="object-cover object-top"
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
