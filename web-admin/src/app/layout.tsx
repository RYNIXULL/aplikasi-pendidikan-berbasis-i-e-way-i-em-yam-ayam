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

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://eduforgeai.web.id';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'EduForge AI — Platform Pembelajaran AI Multi-Sekolah & Portal Admin',
    template: '%s | EduForge AI',
  },
  description:
    'Platform pembelajaran dan LMS cerdas berbasis AI untuk sekolah Indonesia. Otomatisasi konversi modul ajar PDF/DOCX/PPTX menjadi rangkuman, kuis adaptif, flashcard, slide presentasi, mind map, dan game edukatif dengan proteksi data UU PDP serta isolasi multi-tenant.',
  keywords: [
    'EduForge AI',
    'aplikasi pendidikan AI',
    'LMS sekolah Indonesia',
    'AI generator kuis guru',
    'generator materi modul ajar',
    'generator slide presentasi PPTX pembelajaran',
    'platform multi tenant sekolah',
    'game edukatif native siswa',
    'software pembelajaran digital kurikulum merdeka',
    'edutech Indonesia',
  ],
  authors: [{ name: 'Tim EduForge AI', url: siteUrl }],
  creator: 'EduForge AI',
  publisher: 'EduForge AI',
  category: 'Education',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    url: siteUrl,
    siteName: 'EduForge AI',
    title: 'EduForge AI — Platform Pembelajaran AI Multi-Sekolah & Portal Admin',
    description:
      'Solusi ekosistem pembelajaran modern berbasis AI untuk sekolah. Daftarkan lembaga Anda, kelola akun guru dan siswa secara aman, dan nikmati generator materi otomatis.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        type: 'image/png',
        alt: 'EduForge AI — Ekosistem Pendidikan Berbasis AI Multi-Sekolah',
      },
      {
        url: '/screenshots/teacher-dashboard.webp',
        width: 720,
        height: 1600,
        type: 'image/webp',
        alt: 'Tampilan Dashboard Guru EduForge AI',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'EduForge AI — Platform Pembelajaran AI Multi-Sekolah & Portal Admin',
    description:
      'Ubah modul ajar PDF/DOCX/PPTX menjadi kuis, slide, rangkuman, dan game interaktif secara otomatis dengan AI.',
    images: ['/og-image.png'],
    creator: '@eduforgeai',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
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
