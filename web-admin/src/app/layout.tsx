import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/ui/theme-provider';
import { ToastProvider } from '@/components/ui/toast';
import { AuthProvider } from '@/lib/auth-context';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3001';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'EduForge AI — Platform Pembelajaran AI Multi-Sekolah & Portal Admin',
    template: '%s | EduForge AI',
  },
  description:
    'Platform pembelajaran berbasis AI untuk sekolah modern. Ubah modul ajar PDF/DOCX/PPTX menjadi rangkuman, slide presentasi, kuis, flashcards, mind map, dan game edukatif secara otomatis dengan kontrol akun terpusat per sekolah.',
  keywords: [
    'EduForge AI',
    'aplikasi pendidikan AI',
    'LMS sekolah Indonesia',
    'generator kuis AI guru',
    'generator slide PPTX pembelajaran',
    'platform multi sekolah',
  ],
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    url: siteUrl,
    siteName: 'EduForge AI',
    title: 'EduForge AI — Platform Pembelajaran AI Multi-Sekolah',
    description:
      'Daftarkan sekolah Anda dan kelola akun guru, siswa, materi AI, evaluasi, serta progres belajar dalam satu ekosistem aman.',
    images: [
      {
        url: '/screenshots/teacher-dashboard.webp',
        width: 720,
        height: 1600,
        alt: 'Tampilan Dashboard Guru EduForge AI',
      },
    ],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen font-sans">
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>{children}</AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
