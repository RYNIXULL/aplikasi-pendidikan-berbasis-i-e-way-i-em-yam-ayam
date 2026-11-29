# Dokumentasi Fitur — EduForge AI

Dokumen ini menyajikan panduan lengkap dan dokumentasi visual seluruh fitur aplikasi **EduForge AI** (*AI-Powered Educational Learning Ecosystem*) yang diambil langsung dari aplikasi Flutter Android yang terhubung dengan Backend Node.js + PostgreSQL (`pgvector`) + Redis (`BullMQ`) + S3 Storage + Python AI Service (Google Gemini).

> **Catatan Data Dokumentasi:** Seluruh tangkapan layar pada dokumen ini menggunakan akun dummy pengujian (`budi.guru@example.com` untuk Pengajar dan `siti.siswa@example.com` untuk Siswa) serta materi contoh *Modul Sistem Pencernaan Manusia* tanpa data pribadi atau data produksi.

---

## Ringkasan Ekosistem & Dokumen Teknis Terkait

EduForge AI dibangun dengan arsitektur modular 4-lapis yang memisahkan antarmuka mobile, backend inti, layanan AI internal, dan lapisan data.

| Dokumen | Deskripsi |
| --- | --- |
| [Arsitektur Sistem](./architecture.md) | Arsitektur 4-tier, batasan keamanan jaringan, alur pemrosesan dokumen & generasi AI |
| [Entity Relationship Diagram (ERD)](./erd.md) | Skema 24 tabel PostgreSQL 16 + `pgvector`, indeks, relasi cascade, dan aturan RBAC |
| [Kontrak API](./api-contract.md) | Kontrak REST `/api/v1`, kontrak internal HMAC `/internal/v1`, serta skema JSON tervalidasi |
| [Roadmap Implementasi](./implementation-roadmap.md) | Rencana pengerjaan Fase 0 hingga Fase 8 dan kriteria penerimaan |
| [Keputusan Teknis (ADR)](./technical-decisions.md) | Catatan keputusan arsitektur ADR-001 hingga ADR-014 |

---

## Daftar Isi Fitur

1. [Onboarding & Autentikasi](#1-onboarding--autentikasi)
2. [Ruang Kerja Pengajar (Teacher Workspace)](#2-ruang-kerja-pengajar-teacher-workspace)
3. [Ruang Kerja Siswa (Student Workspace)](#3-ruang-kerja-siswa-student-workspace)
4. [Standar Desain, Keamanan & Verifikasi Teknis](#4-standar-desain-keamanan--verifikasi-teknis)

---

## 1. Onboarding & Autentikasi

### 1.1 Halaman Onboarding Interaktif
Memperkenalkan tiga pilar utama EduForge AI kepada pengguna baru: transformasi dokumen materi menjadi konten edukatif berbasis AI, kendali penuh pengajar (*Human-in-the-Loop Approval*), serta pengalaman belajar interaktif bagi siswa. Dilengkapi indikator halaman animatif, tombol **Lanjut**, dan pintasan **Lewati** menuju halaman masuk.

![Onboarding EduForge AI](./screenshots/01_onboarding.png)

### 1.2 Halaman Masuk (Login) & Konfigurasi Server API
Menyediakan autentikasi aman berbasis **JWT Access Token** dan **Refresh Token Rotation** yang disimpan di `FlutterSecureStorage`. Pengguna atau penguji juga dapat mengubah alamat server backend secara langsung melalui ikon konfigurasi server di kanan atas atau indikator server di bagian bawah, lengkap dengan tombol **Tes Koneksi** (`/api/v1/health`).

![Halaman Masuk EduForge AI](./screenshots/02_login.png)

### 1.3 Registrasi Akun Multi-Peran (RBAC)
Mendukung pendaftaran mandiri dengan pemilihan peran eksplisit sejak awal:
- **Pengajar (`TEACHER`)**: Mengelola dokumen materi, menjalankan AI Generator, menyetujui konten, mengelola kelas, dan memantau analitik.
- **Siswa (`STUDENT`)**: Bergabung ke kelas menggunakan kode unik, mengakses materi & game edukatif, mengerjakan evaluasi, dan memantau tren belajar.

Validasi kekuatan kata sandi (minimal 8 karakter dengan kombinasi huruf besar, huruf kecil, dan angka) diterapkan di sisi klien maupun server.

![Halaman Registrasi EduForge AI](./screenshots/03_register.png)

---

## 2. Ruang Kerja Pengajar (Teacher Workspace)

Ruang kerja pengajar dilengkapi navigasi bawah bergaya *frosted glass* (**Beranda**, **Materi**, **AI Gen**, **Kelas**, **Evaluasi**, **Profil**) untuk perpindahan modul yang cepat.

### 2.1 Beranda Pengajar (Teacher Dashboard)
Menampilkan empat kartu KPI utama secara real-time:
- **Dokumen Materi**: Jumlah dokumen sumber yang telah diunggah.
- **Menunggu Review**: Jumlah draf hasil generasi AI yang belum disetujui.
- **Kelas Aktif**: Total kelas digital yang sedang dikelola.
- **Perlu Penilaian**: Jumlah jawaban esai siswa yang menunggu penilaian manual.

Dilengkapi tombol aksi cepat **Unggah Materi** dan **Buat Konten AI**, serta daftar dokumen dan konten AI terbaru.

![Dashboard Pengajar](./screenshots/04_teacher_dashboard.png)

### 2.2 Manajemen Dokumen Materi (Materi Saya)
Pengajar dapat mengunggah dokumen pembelajaran berformat **PDF**, **DOCX**, atau **PPTX** (validasi ukuran maksimal 25 MB dan validasi tipe MIME/magic-bytes di backend). Setiap dokumen menampilkan mata pelajaran, jumlah halaman, status pemrosesan (`UPLOADED` -> `PROCESSING` -> `READY`), pencarian cepat berdasarkan judul/mapel, serta konfirmasi penghapusan aman.

![Daftar Materi Pengajar](./screenshots/05_teacher_documents.png)

### 2.3 Hasil Analisis Materi AI
Mengetuk dokumen berstatus `READY` akan membuka lembar **Analisis Materi AI** yang dihasilkan oleh Python AI Service. Analisis ini memuat:
- Topik utama materi
- Daftar **Tujuan Pembelajaran** terstruktur
- **Konsep Penting** beserta deskripsi dan **sitasi nomor halaman sumber** (contoh: `Hal. 3, 4`, `Hal. 12, 13`) untuk memastikan keterlacakan materi (*grounded citations*).

![Analisis Materi AI](./screenshots/06_teacher_analysis.png)

### 2.4 AI Content Generator (7 Format + 6 Template Game)
Pengajar memilih dokumen sumber berstatus `READY`, lalu menentukan konfigurasi generasi konten:
- **7 Format Konten**: Rangkuman (`SUMMARY`), Kuis & Ujian (`QUIZ`), Slide PPTX (`PRESENTATION`), Flashcards (`FLASHCARDS`), Mind Map (`MIND_MAP`), Worksheet (`WORKSHEET`), dan Game Edukatif (`GAME`).
- **6 Jenis Game Edukatif** (saat format `GAME` dipilih): *Quiz Battle*, *Word Matching*, *True or False*, *Memory Cards*, *Crossword*, dan *Word Puzzle*.
- Pengaturan **Tingkat Kesulitan** (*Mudah*, *Sedang*, *Sulit*), **Jumlah Item**, serta **Fokus Topik / Bab**.
- Permintaan menggunakan header `Idempotency-Key` dan diproses secara asinkron melalui antrean **BullMQ**.

![AI Content Generator](./screenshots/07_teacher_ai_generator.png)

### 2.5 Editor, Review & Gerbang Persetujuan Konten (Approval Gate)
Setiap konten hasil AI wajib melalui tahap peninjauan pengajar sebelum dipublikasikan ke kelas siswa:
- Pengajar dapat menyunting judul, menambahkan **Catatan Revisi**, serta memeriksa dan memodifikasi struktur JSON tervalidasi.
- **Simpan Versi** membuat *version snapshot* baru sehingga riwayat revisi terjaga.
- **Setujui Konten** membuka dialog konfirmasi eksplisit sebelum mengubah status konten menjadi `APPROVED` agar layak dibagikan ke kelas.

![Editor dan Review Konten AI](./screenshots/08_teacher_content_editor.png)

### 2.6 Manajemen Kelas Digital (Kelas Saya)
Pengajar dapat membuat kelas baru, melihat jumlah siswa terdaftar dan jumlah materi terpublikasi, serta membagikan **Kode Gabung Unik 8 Karakter** (contoh: `BIO7X9K2`) dengan tombol salin cepat satu ketukan dan pintasan langsung menuju analitik kelas.

![Manajemen Kelas Pengajar](./screenshots/09_teacher_classrooms.png)

### 2.7 Analitik Pembelajaran Kelas (`fl_chart`)
Menyajikan metrik performa belajar per kelas secara visual:
- Ringkasan **Rata-Rata Nilai** dan **Tingkat Penyelesaian** kelas.
- Grafik batang (**Distribusi Nilai Siswa**) menggunakan `fl_chart` dalam 4 rentang skor (`0-49`, `50-69`, `70-84`, `85-100`).
- Daftar **Soal Paling Sering Keliru** dengan indikator tingkat ketepatan jawaban agar pengajar mengetahui topik yang perlu penguatan.

![Analitik Pembelajaran Kelas](./screenshots/10_teacher_analytics.png)

### 2.8 Manajemen Evaluasi & Ujian
Menampilkan daftar kuis dan ujian per kelas lengkap dengan tipe evaluasi (`SELF_QUIZ`, `EXAM`), jumlah soal, jumlah pengerjaan siswa, dan status publikasi (`DRAFT` / `PUBLISHED`). Evaluasi berstatus `DRAFT` dapat diterbitkan langsung ke siswa dengan satu tombol.

![Evaluasi dan Ujian Pengajar](./screenshots/11_teacher_assessments.png)

### 2.9 Profil Pengguna & Pengaturan Tema Terang/Gelap
Menampilkan identitas akun, peran aktif, institusi, dan bidang studi. Pengguna dapat mengganti **Tema Aplikasi** antara **Mode Terang** dan **Mode Gelap** secara instan menggunakan kontrol segmen, serta keluar dari sesi secara aman melalui dialog konfirmasi.

![Profil dan Pengaturan Tema](./screenshots/12_teacher_profile.png)

---

## 3. Ruang Kerja Siswa (Student Workspace)

Ruang kerja siswa menghadirkan navigasi bawah enam menu (**Beranda**, **Kelas**, **Belajar**, **Tugas**, **Progres**, **Profil**) yang dioptimalkan untuk fokus membaca, bermain game edukatif, dan mengerjakan evaluasi.

### 3.1 Beranda Belajar Siswa (Student Dashboard)
Menyajikan ringkasan statistik pribadi (**Kelas**, **Materi Selesai**, dan **Rata-Rata Nilai**), tombol cepat **Gabung Kelas dengan Kode**, daftar **Materi Terbaru**, serta daftar **Tugas & Ujian Aktif**.

![Dashboard Siswa](./screenshots/13_student_dashboard.png)

### 3.2 Kelas Saya & Gabung Kelas dengan Kode
Menampilkan seluruh kelas yang diikuti siswa beserta mata pelajaran dan jumlah materi tersedia. Tombol `+` di kanan atas membuka lembar **Gabung ke Kelas** untuk memasukkan kode unik 8 karakter dari pengajar.

![Kelas Siswa](./screenshots/14_student_classrooms.png)

### 3.3 Daftar Materi & Game Edukatif (Dukungan Cache Offline SQLite)
Menampilkan seluruh konten yang telah disetujui dan dipublikasikan oleh pengajar pada kelas terpilih, mencakup Rangkuman, Flashcards, Peta Konsep, Slide Presentasi, dan Game Edukatif. Materi yang pernah dibuka otomatis tersimpan di **SQLite lokal (`sqflite`)** sehingga tetap dapat dibaca ketika koneksi internet terputus.

![Daftar Materi dan Game Siswa](./screenshots/15_student_learning_list.png)

### 3.4 Pembaca Rangkuman Materi dengan Sitasi Halaman
Menampilkan **Ringkasan Singkat**, daftar **Poin Penting** yang dilengkapi lencana nomor halaman sumber (`Hal. 4`, `Hal. 12`), serta **Pembahasan Mendalam** per subbab. Di bagian bawah tersedia tombol **Tandai Materi Selesai** yang menyinkronkan progres ke backend (atau masuk antrean sinkronisasi lokal jika sedang offline).

![Pembaca Rangkuman Siswa](./screenshots/16_student_summary_reader.png)

### 3.5 Interactive Flip Flashcards
Menampilkan kartu belajar interaktif dua sisi (**Pertanyaan** dan **Jawaban**). Siswa cukup mengetuk kartu untuk membaliknya, berpindah antar kartu menggunakan tombol **Sebelumnya** dan **Berikutnya**, serta melihat indikator nomor kartu aktif.

![Flashcards Interaktif Siswa](./screenshots/17_student_flashcards.png)

### 3.6 Peta Konsep Interaktif (Mind Map Tree)
Menvisualisasikan struktur hierarki konsep materi dari akar topik utama menuju cabang-cabang turunan lengkap dengan label relasi dan ringkasan tiap simpul agar siswa memahami keterkaitan antar konsep secara menyeluruh.

![Peta Konsep Mind Map Siswa](./screenshots/18_student_mindmap.png)

### 3.7 Penampil Slide Presentasi (Slide Viewer)
Menyajikan materi presentasi terstruktur per nomor slide lengkap dengan judul slide dan poin-poin pembahasan utama yang bersih dan mudah dibaca pada layar perangkat mobile.

![Slide Presentasi Siswa](./screenshots/19_student_presentation.png)

### 3.8 Template-Based Educational Game Engine
Menjalankan permainan edukatif berbasis konfigurasi JSON deklaratif yang telah divalidasi secara ketat di sisi server (tanpa eksekusi kode buatan AI yang tidak aman). Mendukung 6 renderer native Flutter (*Quiz Battle*, *Word Matching*, *True or False*, *Memory Cards*, *Crossword*, dan *Word Puzzle*) dengan pencatatan skor, akurasi, durasi, *streak*, serta papan peringkat kelas.

![Educational Game Engine Word Matching](./screenshots/20_student_game_engine.png)

### 3.9 Daftar Tugas & Ujian Siswa
Menampilkan seluruh evaluasi terbuka dari kelas yang diikuti siswa beserta jumlah soal, nama kelas, mata pelajaran, serta status pengerjaan terakhir (`KERJAKAN` atau `GRADED`).

![Daftar Tugas dan Ujian Siswa](./screenshots/21_student_assessments.png)

### 3.10 Quiz & Exam Runner Berwaktu
Antarmuka pengerjaan kuis dan ujian dengan fitur:
- **Penghitung waktu mundur (*countdown timer*)** di sudut kanan atas yang otomatis mengirimkan jawaban saat waktu habis.
- **Indikator progres soal** (*Soal 1 dari N*) dan navigasi **Sebelumnya / Lanjut / Kumpulkan**.
- Dukungan soal Pilihan Ganda, Benar/Salah, Isian Singkat, dan Esai.
- Penilaian otomatis (*auto-grading*) untuk soal objektif serta dialog konfirmasi sebelum pengumpulan final.

![Quiz Runner Berwaktu Siswa](./screenshots/22_student_quiz_runner.png)

### 3.11 Perkembangan Belajar & Grafik Tren Nilai (`fl_chart`)
Menampilkan grafik garis **Tren Nilai Evaluasi** berbasis `fl_chart` untuk memantau peningkatan skor siswa dari waktu ke waktu, disertai daftar **Progres Materi** lengkap dengan bilah kemajuan persentase penyelesaian untuk setiap materi yang dipelajari.

![Perkembangan Belajar Siswa](./screenshots/23_student_progress.png)

---

## 4. Standar Desain, Keamanan & Verifikasi Teknis

### 4.1 Standar Antarmuka & Pengalaman Pengguna
- **Frosted Glass Bottom Navigation**: Navigasi bawah mengambang semi-transparan dengan efek blur halus yang serasi pada tema terang maupun gelap.
- **Custom Toast & Confirmation Dialog**: Seluruh notifikasi sukses, peringatan, dan error menggunakan `AppToast`, sementara aksi kritis (hapus dokumen, setujui konten, kumpulkan ujian, keluar akun) menggunakan `ConfirmationDialog` terstandar.
- **Ikonografi Modern Konsisten**: Menggunakan pustaka ikon vektor `lucide_icons_flutter` di seluruh layar tanpa emotikon.

### 4.2 Keamanan & Integritas Data
- **RBAC Authoritative di Backend**: Seluruh endpoint memverifikasi peran pengguna (`TEACHER` / `STUDENT`) dan kepemilikan sumber daya (`ownership check`).
- **HMAC Service-to-Service Auth**: Komunikasi antara Node.js Backend dan Python AI Service ditandatangani menggunakan HMAC-SHA256 pada jaringan internal privat.
- **Strict JSON Schema Validation**: Seluruh keluaran Gemini divalidasi dengan Pydantic v2 (termasuk *retry* & *fallback* aman) sebelum disimpan ke PostgreSQL.
- **Zero Hardcoded Secrets**: Seluruh kredensial dikelola melalui variabel lingkungan (`.env` yang dikecualikan di `.gitignore`).

### 4.3 Ringkasan Hasil Pengujian Otomatis
| Lapisan | Perintah Verifikasi | Hasil |
| --- | --- | --- |
| Backend (Node.js + TypeScript) | `npm run typecheck && npm run build && npm test` | Lulus (5 berkas uji, 22 pengujian) |
| AI Service (Python 3.12 + FastAPI) | `uv run pytest -v` | Lulus (4 berkas uji, 12 pengujian) |
| Mobile App (Flutter Android) | `flutter analyze && flutter test` | Lulus (0 isu analisis, 9 pengujian) |
