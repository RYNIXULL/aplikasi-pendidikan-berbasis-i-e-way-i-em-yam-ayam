# LAPORAN PRAKTIKUM PEMROGRAMAN MOBILE & KECERDASAN BUATAN
## Rancang Bangun Aplikasi Ekosistem Pembelajaran Berbasis AI (*EduForge AI*) Menggunakan Flutter, Node.js, PostgreSQL (`pgvector`), dan Google Gemini

---

### IDENTITAS PRAKTIKAN

| Atribut | Keterangan |
| --- | --- |
| **Judul Proyek** | EduForge AI — *AI-Powered Educational Learning Ecosystem* |
| **Nama Mahasiswa** | `[ISI NAMA LENGKAP]` |
| **NIM** | `[ISI NIM]` |
| **Kelas / Kelompok** | `[ISI KELAS / KELOMPOK]` |
| **Program Studi** | `[ISI PROGRAM STUDI]` |
| **Mata Kuliah** | Pemrograman Perangkat Bergerak (*Mobile Programming*) |
| **Dosen Pengampu** | `[ISI NAMA DOSEN PENGAMPU]` |
| **Tahun Akademik** | 2026 / 2027 |

---

## DAFTAR ISI

1. [BAB I PENDAHULUAN](#bab-i-pendahuluan)
   - 1.1 Latar Belakang
   - 1.2 Rumusan Masalah
   - 1.3 Tujuan Praktikum
   - 1.4 Manfaat Praktikum
2. [BAB II LANDASAN TEORI](#bab-ii-landasan-teori)
   - 2.1 Flutter & Arsitektur State Management (Riverpod & GoRouter)
   - 2.2 Backend Modular Node.js, TypeScript, Express, Prisma & BullMQ
   - 2.3 Layanan Pemrosesan AI Python FastAPI & Google Gemini
   - 2.4 PostgreSQL 16 + `pgvector` & Penyimpanan Offline SQLite
   - 2.5 Prinsip Desain Antarmuka (*Frosted Glassmorphism* & *Template-Based Game Engine*)
3. [BAB III METODOLOGI & PERANCANGAN SISTEM](#bab-iii-metodologi--perancangan-sistem)
   - 3.1 Spesifikasi Lingkungan & Alat Praktikum
   - 3.2 Arsitektur Sistem 4-Lapis (*4-Tier Architecture*)
   - 3.3 Perancangan Basis Data (24 Tabel Relasional + Vektor)
   - 3.4 Alur Kerja Pemrosesan Dokumen & *Human-in-the-Loop Approval Gate*
4. [BAB IV IMPLEMENTASI, PEMBAHASAN FITUR & PENGUJIAN](#bab-iv-implementasi-pembahasan-fitur--pengujian)
   - 4.1 Implementasi Modul Onboarding & Autentikasi Multi-Peran
   - 4.2 Implementasi Ruang Kerja Pengajar (*Teacher Workspace*)
   - 4.3 Implementasi Ruang Kerja Siswa (*Student Workspace*)
   - 4.4 Pengujian Otomatis (*Automated Testing*) & Perbaikan Bug
5. [BAB V PENUTUP](#bab-v-penutup)
   - 5.1 Kesimpulan
   - 5.2 Saran Pengembangan
6. [DAFTAR PUSTAKA](#daftar-pustaka)

---

## BAB I PENDAHULUAN

### 1.1 Latar Belakang
Transformasi digital di bidang pendidikan menuntut ketersediaan media pembelajaran yang adaptif, interaktif, dan terukur. Pengajar sering kali membutuhkan waktu lama untuk mengolah satu dokumen materi ajar (seperti modul PDF, dokumen Word DOCX, atau salindia PowerPoint PPTX) menjadi berbagai format turunan seperti rangkuman belajar, kartu hafalan (*flashcards*), peta konsep (*mind map*), lembar kerja (*worksheet*), kuis evaluasi, hingga permainan edukatif (*educational games*).

Di sisi lain, penggunaan *Large Language Model* (LLM) secara langsung tanpa mekanisme verifikasi berisiko menghasilkan ketidakakuratan materi (*hallucination*) atau mengeksekusi kode yang tidak aman pada perangkat siswa. Oleh karena itu, dalam praktikum ini dirancang dan dibangun **EduForge AI**, sebuah ekosistem pembelajaran mobile berbasis **Flutter (Android)** yang memadukan:
1. **Grounded AI Document Analysis & Generation**: Ekstraksi struktur dokumen beserta sitasi nomor halaman sumber menggunakan Python FastAPI dan Google Gemini (`gemini-2.5-flash` serta `gemini-embedding-001` berdimensi 768 pada PostgreSQL `pgvector`).
2. **Teacher Approval Gate (*Human-in-the-Loop*)**: Setiap konten yang dihasilkan oleh AI berstatus `DRAFT`, dapat diedit dan disimpan versinya oleh pengajar, serta wajib disetujui (`APPROVED`) sebelum dipublikasikan (`PUBLISHED`) ke kelas siswa.
3. **Template-Based Educational Game Engine**: Enam jenis permainan edukatif dirender langsung oleh komponen native Flutter berdasarkan konfigurasi JSON deklaratif yang telah divalidasi di sisi server tanpa mengeksekusi kode dinamis buatan AI.
4. **Offline-First Student Reader**: Penyimpanan lokal berbasis SQLite (`sqflite`) pada perangkat Android agar siswa tetap dapat membaca materi meskipun koneksi jaringan tidak stabil.

### 1.2 Rumusan Masalah
1. Bagaimana merancang arsitektur aplikasi mobile multi-peran (**Pengajar** dan **Siswa**) yang aman dan memisahkan tanggung jawab antara aplikasi klien, layanan bisnis utama, serta layanan pemrosesan AI?
2. Bagaimana mengimplementasikan alur unggah dokumen (`PDF`, `DOCX`, `PPTX`), analisis topik & konsep penting bersitasi halaman, serta generasi 7 format konten dan 6 template permainan edukatif secara asinkron?
3. Bagaimana menerapkan mekanisme peninjauan dan persetujuan pengajar (*Approval Gate*), manajemen kelas dengan kode gabung unik, pengerjaan ujian berwaktu (*timed quiz runner*), serta visualisasi analitik hasil belajar menggunakan grafik interaktif pada Flutter?

### 1.3 Tujuan Praktikum
1. Membangun aplikasi Android native menggunakan **Flutter** dengan manajemen state **Riverpod**, navigasi deklaratif **GoRouter** (`refreshListenable`), penyimpanan token terenkripsi **FlutterSecureStorage**, dan cache offline **SQLite**.
2. Membangun backend utama menggunakan **Node.js + TypeScript + Express + Prisma ORM** di atas **PostgreSQL 16 + `pgvector`**, antrean pekerjaan asinkron **Redis + BullMQ**, serta penyimpanan objek kompatibel S3.
3. Membangun layanan AI internal menggunakan **Python 3.12 + FastAPI** yang diamankan dengan tanda tangan **HMAC-SHA256** dan validasi skema **Pydantic v2**.
4. Menguji seluruh fitur aplikasi secara *end-to-end* pada perangkat/emulator Android serta memverifikasi kualitas kode melalui *unit test*, *widget test*, dan *integration test*.

### 1.4 Manfaat Praktikum
1. **Bagi Pengajar**: Mempercepat penyusunan variasi media ajar dan instrumen evaluasi yang tetap terjamin akurasinya melalui sitasi halaman sumber dan kontrol persetujuan penuh.
2. **Bagi Siswa**: Meningkatkan keterlibatan belajar melalui variasi format materi (rangkuman, *flashcards*, *mind map*, slide, kuis, dan game edukatif) serta pemantauan perkembangan nilai secara transparan.
3. **Bagi Pengembang / Praktikan**: Memberikan pengalaman rekayasa perangkat lunak skala produksi yang mengintegrasikan pengembangan mobile lintas-lapisan, keamanan RBAC, orkestrasi antrean kerja asinkron, dan integrasi AI terstruktur.

---

## BAB II LANDASAN TEORI

### 2.1 Flutter & Arsitektur State Management (Riverpod & GoRouter)
**Flutter** adalah kerangka kerja UI lintas-platform dari Google berbasis bahasa **Dart** yang merender antarmuka secara langsung melalui mesin grafis berperforma tinggi. Pada proyek EduForge AI:
- **Flutter Riverpod (`flutter_riverpod`)** digunakan untuk mengelola ketergantungan (*dependency injection*) dan state asinkron (`FutureProvider`, `StateNotifierProvider`) secara reaktif dan mudah diuji.
- **GoRouter (`go_router`)** digunakan untuk manajemen rute deklaratif dan *Role-Based Routing Guard*. Dengan memanfaatkan `refreshListenable`, instance `GoRouter` dipertahankan tetap hidup selama siklus aplikasi sambil mengevaluasi ulang izin akses ketika status autentikasi berubah antara belum masuk, peran `TEACHER`, atau peran `STUDENT`.

### 2.2 Backend Modular Node.js, TypeScript, Express, Prisma & BullMQ
Lapisan bisnis utama dibangun menggunakan arsitektur *Modular Monolith* pada **Node.js** dan **TypeScript (`strict: true`)**:
- **Express.js** menangani REST API publik di bawah prefix `/api/v1` dengan validasi input **Zod**, pembatasan laju permintaan (*rate limiting*), dan autentikasi **JWT (Access Token + Refresh Token Rotation)**.
- **Prisma ORM** mengelola pemetaan objek-relasional ke 24 tabel PostgreSQL secara *type-safe*.
- **BullMQ + Redis** menangani pekerjaan latar belakang berdurasi panjang (ekstraksi dokumen, pembuatan *embedding* vektor, dan generasi konten AI) agar respons HTTP ke aplikasi mobile tetap cepat dan non-blocking.

### 2.3 Layanan Pemrosesan AI Python FastAPI & Google Gemini
Pemrosesan dokumen dan pemanggilan model AI diisolasi ke dalam layanan mikro internal berbasis **Python 3.12** dan **FastAPI** (`/internal/v1`):
- **PyMuPDF (`pymupdf`)**, **`python-docx`**, dan **`python-pptx`** mengekstrak teks per halaman/salindia beserta struktur subbab.
- **Google GenAI SDK (`google-genai`)** terhubung ke model **`gemini-2.5-flash`** untuk analisis dokumen dan generasi konten JSON terstruktur, serta **`gemini-embedding-001`** untuk menghasilkan vektor semantik 768 dimensi.
- **Pydantic v2** memvalidasi setiap respons JSON dari model AI agar selalu mematuhi kontrak data sebelum dikirim kembali ke backend Node.js.

### 2.4 PostgreSQL 16 + `pgvector` & Penyimpanan Offline SQLite
- **PostgreSQL 16 + `pgvector`** menyimpan data transaksional sekaligus vektor *embedding* dokumen (`vector(768)`) dengan indeks **HNSW (`vector_cosine_ops`)** untuk pencarian konteks materi yang relevan (*Retrieval-Augmented Generation*).
- **SQLite (`sqflite`)** pada sisi Flutter menyimpan salinan materi kelas (`cached_materials`) dan antrean sinkronisasi progres belajar (`pending_progress_sync`) sehingga siswa tetap dapat belajar secara luring (*offline*).

### 2.5 Prinsip Desain Antarmuka (*Frosted Glassmorphism* & *Template-Based Game Engine*)
Antarmuka EduForge AI dirancang mengikuti prinsip keterbacaan akademik tinggi:
- **Frosted Glass Bottom Navigation**: Bilah navigasi bawah semi-transparan dengan efek blur (`ImageFilter.blur`) dan batas halus yang mengambang di atas konten pada mode terang maupun gelap.
- **Custom Toast & Modal Dialog (`AppToast` & `ConfirmationDialog`)**: Menggantikan seluruh dialog sistem bawaan dengan komponen notifikasi kontekstual (sukses, peringatan, info, error) dan dialog konfirmasi aksi kritis.
- **Ikonografi Vektor (`lucide_icons_flutter`)**: Seluruh indikator visual menggunakan ikon vektor modern yang konsisten tanpa emotikon.

---

## BAB III METODOLOGI & PERANCANGAN SISTEM

### 3.1 Spesifikasi Lingkungan & Alat Praktikum
Praktikum ini dijalankan dan diuji menggunakan perangkat lunak dan infrastruktur berikut:

| Komponen | Teknologi / Versi | Fungsi Utama |
| --- | --- | --- |
| **Mobile Framework** | Flutter SDK 3.x (Dart 3.x) | Aplikasi Android untuk Pengajar & Siswa |
| **Emulator / Perangkat** | Android API 34 (`1080x2400`) & Perangkat Fisik | Pengujian fungsional & pengambilan screenshot |
| **Application Backend** | Node.js 22 + TypeScript + Express + Prisma | REST API `/api/v1`, RBAC, BullMQ Worker |
| **AI Processing Service** | Python 3.12 + FastAPI + `uv` + `google-genai` | Ekstraksi dokumen, RAG, generasi JSON & PPTX |
| **Database Utama** | PostgreSQL 16 + `pgvector` (Docker Port `5433`) | Penyimpanan relasional 24 tabel & vektor 768-dim |
| **Message Broker & Cache** | Redis 7 Alpine (Docker Port `6379`) | Antrean pekerjaan asinkron BullMQ |
| **Object Storage** | RustFS / S3-Compatible (Docker Port `9000`) | Penyimpanan privat berkas PDF/DOCX/PPTX |

### 3.2 Arsitektur Sistem 4-Lapis (*4-Tier Architecture*)
Sistem dibagi menjadi empat lapisan dengan batas keamanan tegas:

```text
+-------------------------------------------------------------------------+
| 1. LAPISAN KLIEN: Flutter Android App (Pengajar & Siswa)                |
|    - Riverpod + GoRouter + Dio + FlutterSecureStorage + SQLite Cache    |
+------------------------------------+------------------------------------+
                                     | HTTPS / REST JSON (/api/v1)
                                     | Bearer Access JWT
                                     v
+-------------------------------------------------------------------------+
| 2. LAPISAN BACKEND UTAMA: Node.js + TypeScript + Express (Port 3000)    |
|    - Modul: auth, users, documents, ai-orchestration, contents,         |
|      classrooms, assessments, games, analytics + BullMQ Worker          |
+-----------------+------------------+------------------+-----------------+
                  |                  |                  |
   Prisma / SQL   |     BullMQ       |   S3 SDK         | HTTP + HMAC-SHA256
                  v                  v                  v (/internal/v1)
+-----------------+--+  +------------+---+  +-----------+----+  +---------+---------------+
| 3A. PostgreSQL 16  |  | 3B. Redis 7    |  | 3C. Private S3 |  | 4. Python 3.12 FastAPI  |
|     + pgvector     |  |     Queue      |  |     Storage    |  |    AI Service (8000)    |
|     (24 Tabel)     |  |                |  |                |  |    + Google Gemini API  |
+--------------------+  +----------------+  +----------------+  +-------------------------+
```

### 3.3 Perancangan Basis Data (24 Tabel Relasional + Vektor)
Skema basis data PostgreSQL mencakup 24 tabel yang dikelompokkan ke dalam 7 domain:
1. **Identitas & Autentikasi (4 tabel)**: `users`, `user_profiles`, `refresh_tokens`, `audit_logs`.
2. **Ingesti & Analisis Dokumen (4 tabel)**: `documents`, `document_sections`, `document_chunks` (dengan kolom `embedding vector(768)`), `document_analyses`.
3. **Orkestrasi AI & Konten Terversi (4 tabel)**: `ai_generation_jobs`, `generated_contents`, `generated_content_versions`, `content_exports`.
4. **Kelas Digital & Distribusi Materi (3 tabel)**: `classrooms`, `classroom_members`, `classroom_materials`.
5. **Evaluasi, Ujian & Penilaian (4 tabel)**: `assessments`, `assessment_questions`, `assessment_attempts`, `assessment_answers`.
6. **Permainan Edukatif (2 tabel)**: `game_configs`, `game_sessions`.
7. **Progres & Analitik Belajar (3 tabel)**: `student_progress`, `learning_analytics_snapshots`, `notifications`.

### 3.4 Alur Kerja Pemrosesan Dokumen & *Human-in-the-Loop Approval Gate*
1. **Unggah**: Pengajar mengunggah file `PDF`/`DOCX`/`PPTX` (maksimal 25 MB). Backend memvalidasi ekstensi serta *magic bytes*, menyimpan file ke bucket S3 privat, dan membuat antrean kerja `document-ingestion`.
2. **Analisis & Chunking**: Worker memanggil Python AI Service untuk mengekstrak teks per halaman, memecah menjadi potongan semantik (*chunks*), membuat vektor *embedding* 768 dimensi, dan menghasilkan ringkasan tujuan pembelajaran beserta konsep penting bersitasi halaman (`status = READY`).
3. **Generasi Konten AI**: Pengajar memilih salah satu dari 7 format konten (atau 6 jenis game). Hasil generasi disimpan sebagai versi `DRAFT` pada `generated_content_versions`.
4. **Review & Persetujuan**: Pengajar meninjau, mengedit bila perlu, lalu menekan **Setujui Konten** (`status = APPROVED`) sebelum mempublikasikannya ke kelas siswa (`status = PUBLISHED`).

---

## BAB IV IMPLEMENTASI, PEMBAHASAN FITUR & PENGUJIAN

Seluruh pengujian fungsional dilakukan pada aplikasi Flutter Android yang terhubung langsung ke backend lokal dengan akun pengujian dummy:
- **Akun Pengajar**: `budi.guru@example.com` (Budi Santoso — Pengajar Biologi)
- **Akun Siswa**: `siti.siswa@example.com` (Siti Rahmawati — Siswa Kelas XI IPA 1)

---

### 4.1 Implementasi Modul Onboarding & Autentikasi Multi-Peran

#### 4.1.1 Halaman Onboarding Interaktif
Saat aplikasi pertama kali dijalankan, pengguna disambut oleh tiga slide onboarding yang menjelaskan alur transformasi dokumen ajar berbasis AI, kendali penuh di tangan pengajar, dan fitur belajar interaktif bagi siswa.

![Gambar 4.1 Halaman Onboarding EduForge AI](./screenshots/01_onboarding.png)

#### 4.1.2 Halaman Masuk (Login) & Pengaturan Server API
Halaman login memvalidasi format email dan panjang kata sandi, dilengkapi tombol visibilitas kata sandi serta fitur **Konfigurasi Server API** (ikon server di kanan atas dan tautan di bagian bawah) yang memiliki tombol **Tes Koneksi** ke endpoint `/api/v1/health` untuk memudahkan pengujian baik pada emulator (`10.0.2.2`) maupun perangkat fisik melalui jaringan Wi-Fi/Hotspot.

![Gambar 4.2 Halaman Login dan Indikator Server API](./screenshots/02_login.png)

#### 4.1.3 Halaman Registrasi Akun Multi-Peran (`Pengajar` & `Siswa`)
Pengguna baru dapat memilih kartu peran **Pengajar** atau **Siswa**, mengisi nama lengkap, email, kata sandi kuat (minimal 8 karakter dengan huruf besar, huruf kecil, dan angka), nama institusi/sekolah, serta mata pelajaran atau tingkat kelas.

![Gambar 4.3 Halaman Registrasi Multi-Peran](./screenshots/03_register.png)

---

### 4.2 Implementasi Ruang Kerja Pengajar (*Teacher Workspace*)

#### 4.2.1 Beranda Pengajar (*Teacher Dashboard*)
Setelah masuk sebagai Pengajar, sistem mengarahkan pengguna ke `/teacher/dashboard`. Halaman ini menampilkan 4 kartu KPI utama (**Dokumen Materi**, **Menunggu Review**, **Kelas Aktif**, dan **Perlu Penilaian**), tombol aksi cepat **Unggah Materi** serta **Buat Konten AI**, daftar dokumen terbaru, dan bilah navigasi bawah *frosted glass* 6 menu.

![Gambar 4.4 Beranda Ruang Kerja Pengajar](./screenshots/04_teacher_dashboard.png)

#### 4.2.2 Manajemen Dokumen Materi (*Materi Saya*)
Pada tab **Materi**, pengajar dapat mencari dokumen berdasarkan judul atau mata pelajaran, mengunggah dokumen baru (`PDF`, `DOCX`, `PPTX`), melihat jumlah halaman serta lencana status (`READY`), atau menghapus dokumen melalui dialog konfirmasi.

![Gambar 4.5 Daftar Dokumen Materi Pengajar](./screenshots/05_teacher_documents.png)

#### 4.2.3 Lembar Analisis Materi AI Bersitasi Halaman
Ketika pengajar mengetuk dokumen berstatus `READY` (contoh: *Modul Sistem Pencernaan Manusia*), aplikasi menampilkan lembar *DraggableScrollableSheet* **Analisis Materi AI** yang berisi topik utama, daftar **Tujuan Pembelajaran**, dan kartu **Konsep Penting** lengkap dengan lencana halaman sumber (`Hal. 3, 4` dan `Hal. 12, 13`).

![Gambar 4.6 Hasil Analisis Materi AI Bersitasi Halaman](./screenshots/06_teacher_analysis.png)

#### 4.2.4 AI Content Generator (7 Format Konten & 6 Jenis Game)
Pada tab **AI Gen**, pengajar memilih dokumen sumber `READY`, memilih salah satu dari 7 chip format konten (**Rangkuman**, **Kuis & Ujian**, **Slide PPTX**, **Flashcards**, **Mind Map**, **Worksheet**, **Game Edukatif**), mengatur tingkat kesulitan (*Mudah*, *Sedang*, *Sulit*), jumlah item, serta fokus topik/bab, lalu menekan **Generate Konten AI**.

![Gambar 4.7 Konfigurasi AI Content Generator](./screenshots/07_teacher_ai_generator.png)

#### 4.2.5 Editor, Review & Persetujuan Konten (*Teacher Approval Gate*)
Setiap draf hasil AI dapat dibuka pada halaman **Editor & Review Konten**. Pengajar dapat mengubah judul konten, mengisi catatan revisi, memodifikasi struktur JSON tervalidasi, menekan **Simpan Versi** untuk membuat *snapshot* versi baru, atau menekan **Setujui Konten** untuk meloloskan materi agar siap dipublikasikan ke kelas.

![Gambar 4.8 Editor dan Review Konten AI](./screenshots/08_teacher_content_editor.png)

#### 4.2.6 Manajemen Kelas Digital (*Kelas Saya*)
Pada tab **Kelas**, pengajar melihat daftar kelas aktif (seperti *Biologi XI IPA 1* dan *RPL 1*) beserta jumlah siswa, jumlah materi, dan **Kode Kelas 8 Karakter** (`BIO7X9K2`). Tersedia tombol salin kode kelas ke papan klip dan tombol pintas menuju analitik kelas.

![Gambar 4.9 Manajemen Kelas Digital dan Kode Gabung](./screenshots/09_teacher_classrooms.png)

#### 4.2.7 Analitik Pembelajaran Kelas (`fl_chart`)
Mengetuk ikon grafik pada kartu kelas akan membuka halaman **Analitik Pembelajaran**. Halaman ini menyajikan **Rata-Rata Nilai** (`83.34%`), **Tingkat Penyelesaian** (`20%`), diagram batang **Distribusi Nilai Siswa** menggunakan pustaka `fl_chart`, serta daftar **Soal Paling Sering Keliru** lengkap dengan bilah persentase ketepatan jawaban siswa.

![Gambar 4.10 Analitik Pembelajaran Kelas dan Distribusi Nilai](./screenshots/10_teacher_analytics.png)

#### 4.2.8 Manajemen Evaluasi & Ujian
Pada tab **Evaluasi**, pengajar memilih kelas melalui dropdown untuk memantau daftar kuis/ujian yang telah dibuat, jumlah soal, jumlah pengerjaan siswa (`3 soal - 2 pengerjaan`), serta status publikasi (`PUBLISHED` / `DRAFT`).

![Gambar 4.11 Daftar Evaluasi dan Ujian Pengajar](./screenshots/11_teacher_assessments.png)

#### 4.2.9 Profil Pengguna & Pengaturan Tema Terang/Gelap
Pada tab **Profil**, ditampilkan informasi lengkap pengguna, lencana peran, institusi, bidang studi, pengalih **Tema Aplikasi** (*Mode Terang* / *Mode Gelap*), serta tombol **Keluar dari Akun** yang dilindungi dialog konfirmasi.

![Gambar 4.12 Halaman Profil dan Pengaturan Tema](./screenshots/12_teacher_profile.png)

---

### 4.3 Implementasi Ruang Kerja Siswa (*Student Workspace*)

#### 4.3.1 Beranda Belajar Siswa (*Student Dashboard*)
Saat siswa (`siti.siswa@example.com`) masuk, aplikasi menampilkan **Ruang Belajar Siswa** dengan ringkasan cepat (**2 Kelas**, **1 Materi Selesai**, **83.34% Rata-Rata**), tombol **Gabung Kelas dengan Kode**, serta daftar **Materi Terbaru** dari seluruh kelas yang diikuti.

![Gambar 4.13 Beranda Ruang Belajar Siswa](./screenshots/13_student_dashboard.png)

#### 4.3.2 Kelas Saya & Gabung Kelas dengan Kode Unik
Tab **Kelas** menampilkan daftar kelas yang diikuti siswa (*Biologi XI IPA 1* dengan 5 materi dan *RPL 1*). Siswa dapat mengetuk ikon `+` di kanan atas untuk memasukkan kode 8 karakter dari pengajar dan bergabung ke kelas baru secara instan.

![Gambar 4.14 Daftar Kelas yang Diikuti Siswa](./screenshots/14_student_classrooms.png)

#### 4.3.3 Daftar Materi & Game Edukatif (Dilengkapi Cache Offline SQLite)
Tab **Belajar** menampilkan seluruh materi terpublikasi pada kelas terpilih, mulai dari `SUMMARY`, `FLASHCARDS`, `MIND_MAP`, `PRESENTATION`, hingga `GAME: WORD_MATCHING`. Setiap materi yang dibuka otomatis disimpan ke basis data SQLite lokal (`sqflite`) untuk mendukung pembacaan tanpa koneksi internet.

![Gambar 4.15 Daftar Materi dan Game Edukatif Siswa](./screenshots/15_student_learning_list.png)

#### 4.3.4 Pembaca Rangkuman Materi Bersitasi Halaman
Membuka materi `SUMMARY` menampilkan kartu **Ringkasan Singkat**, daftar **Poin Penting** yang masing-masing dilengkapi nomor halaman referensi modul sumber (`Hal. 4`, `Hal. 12`, `Hal. 15`), serta kartu **Pembahasan Mendalam** per subbab.

![Gambar 4.16 Pembaca Rangkuman Materi dengan Sitasi Halaman](./screenshots/16_student_summary_reader.png)

#### 4.3.5 Interactive Flip Flashcards
Membuka materi `FLASHCARDS` menampilkan kartu belajar interaktif yang dapat dibalik antara sisi **Pertanyaan** dan sisi **Jawaban** dengan satu ketukan, dilengkapi navigasi **Sebelumnya** / **Berikutnya** dan tombol **Tandai Materi Selesai**.

![Gambar 4.17 Kartu Belajar Flashcards Interaktif](./screenshots/17_student_flashcards.png)

#### 4.3.6 Peta Konsep Hierarkis (*Mind Map Viewer*)
Membuka materi `MIND_MAP` menampilkan pohon konsep berjenjang dari simpul utama (*Sistem Pencernaan Manusia*) ke cabang *Saluran Pencernaan* (*Mulut*, *Lambung*, *Usus Halus*) dan *Kelenjar Pencernaan* (*Hati*, *Pankreas*) beserta keterangan relasi tiap konsep.

![Gambar 4.18 Visualisasi Peta Konsep Mind Map](./screenshots/18_student_mindmap.png)

#### 4.3.7 Penampil Slide Presentasi (*Presentation Slide Reader*)
Membuka materi `PRESENTATION` menyajikan kartu-kartu slide berurutan (`Slide 1`, `Slide 2`, dst.) dengan judul dan butir-butir materi utama yang dioptimalkan untuk layar vertikal ponsel.

![Gambar 4.19 Penampil Slide Presentasi di Aplikasi Siswa](./screenshots/19_student_presentation.png)

#### 4.3.8 Template-Based Educational Game Engine (*Word Matching*)
Membuka materi `GAME` memuat konfigurasi JSON tervalidasi dari endpoint `/api/v1/games/:materialId/config` ke dalam renderer native Flutter. Gambar di bawah menampilkan permainan **Game Cocokkan Organ & Fungsi** (*Word Matching*) di mana siswa memasangkan organ pencernaan di kolom kiri dengan fungsi biologisnya di kolom kanan sambil melacak progres kecocokan, skor, akurasi, dan papan peringkat kelas.

![Gambar 4.20 Permainan Edukatif Word Matching pada Flutter](./screenshots/20_student_game_engine.png)

#### 4.3.9 Daftar Tugas & Ujian Siswa
Tab **Tugas** menampilkan daftar evaluasi kelas yang dapat dikerjakan siswa beserta jumlah soal, nama mata pelajaran, dan status pengerjaan (`GRADED` / `KERJAKAN`).

![Gambar 4.21 Daftar Tugas dan Ujian Siswa](./screenshots/21_student_assessments.png)

#### 4.3.10 Quiz & Exam Runner Berwaktu (*Countdown Timer*)
Saat siswa membuka kuis, `QuizRunnerScreen` memulai sesi pengerjaan baru dengan **penghitung waktu mundur** (`14:54`) di kanan atas, bilah progres soal (`Soal 1 dari 3 - 33%`), dan pilihan jawaban interaktif. Ketika seluruh soal selesai dijawab atau waktu habis, jawaban dikirim ke backend untuk dinilai secara otomatis.

![Gambar 4.22 Antarmuka Pengerjaan Kuis Berwaktu](./screenshots/22_student_quiz_runner.png)

#### 4.3.11 Perkembangan Belajar & Grafik Tren Nilai (`fl_chart`)
Tab **Progres** menampilkan grafik garis **Tren Nilai Evaluasi** menggunakan `fl_chart` (`LineChart`) yang memvisualisasikan riwayat capaian skor evaluasi siswa, diikuti daftar **Progres Materi** dengan indikator penyelesaian setiap materi (`60% IN_PROGRESS`, `100% COMPLETED`).

![Gambar 4.23 Grafik Tren Nilai dan Progres Materi Siswa](./screenshots/23_student_progress.png)

---

### 4.4 Pengujian Otomatis (*Automated Testing*) & Perbaikan Bug

Selain pengujian fungsional pada emulator dan perangkat fisik Android, seluruh lapisan sistem telah diuji menggunakan rangkaian pengujian otomatis:

| Lapisan Sistem | Perintah Pengujian | Cakupan Pengujian | Hasil |
| --- | --- | --- | --- |
| **Backend Node.js** | `npm run typecheck && npm test` | Skema Zod, utilitas kripto/kode gabung, RBAC middleware, & integrasi HTTP API | **Lulus** (5 file, 22 test) |
| **Python AI Service** | `uv run pytest -v` | Validasi HMAC, ekstraksi dokumen, validator Pydantic (crossword/source_reference), & ekspor PPTX | **Lulus** (4 file, 12 test) |
| **Flutter Mobile App** | `flutter analyze && flutter test` | Parsing model & token storage, komponen UI & `AppToast`, routing guard RBAC & regresi login, serta renderer game edukatif | **Lulus** (0 isu analisis, 9 test) |

#### Catatan Perbaikan Bug Selama Praktikum
1. **Stabilitas Navigasi `GoRouter` Saat Login**: Diperbaiki dengan memindahkan pemicu evaluasi rute ke `refreshListenable` agar `GoRouter` tidak dibuat ulang ke `/onboarding` saat status autentikasi berubah ke `loading`.
2. **Kompatibilitas Skema JSON Gemini Live API**: Mengganti batasan `gt=0` (`exclusiveMinimum`) menjadi `ge=1` pada skema Pydantic serta menambahkan validator koersi `SourceReference` agar variasi sitasi halaman dari Gemini tetap tervalidasi dengan aman.
3. **Tata Letak Dropdown & Parsing Desimal Prisma pada Flutter**: Menambahkan `isExpanded: true` pada dropdown pemilihan dokumen sumber di AI Generator untuk mencegah *pixel overflow*, serta memperbarui parser nilai `Decimal` (`percentage` dan `completionPercentage`) pada halaman Progres Siswa agar mendukung format string maupun numerik dari backend.

---

## BAB V PENUTUP

### 5.1 Kesimpulan
Berdasarkan hasil perancangan, implementasi, dan pengujian yang telah dilakukan pada proyek **EduForge AI**, dapat diambil kesimpulan sebagai berikut:
1. Arsitektur 4-lapis yang memisahkan **Flutter Android App**, **Node.js Application Backend**, **Python FastAPI AI Service**, dan **PostgreSQL (`pgvector`) + Redis (`BullMQ`) + S3 Storage** berhasil diimplementasikan secara modular dengan batas keamanan yang ketat (JWT Rotation, RBAC authoritative di backend, dan HMAC-SHA256 antar-layanan).
2. Pipeline pemrosesan dokumen (`PDF`, `DOCX`, `PPTX`) dan generasi konten berbasis **Google Gemini (`gemini-2.5-flash` & `gemini-embedding-001`)** mampu menghasilkan analisis materi bersitasi halaman serta 7 format konten pembelajaran dan 6 variasi permainan edukatif terstruktur.
3. Mekanisme **Teacher Approval Gate** menjamin bahwa seluruh konten hasil AI dapat ditinjau, diedit, disimpan versinya, dan disetujui terlebih dahulu oleh pengajar sebelum diakses oleh siswa.
4. Aplikasi mobile **Flutter** telah memenuhi kebutuhan fungsional untuk kedua peran (**Pengajar** dan **Siswa**) sebagaimana dibuktikan oleh 23 tangkapan layar fitur nyata serta kelulusan seluruh 43 pengujian otomatis lintas-lapisan (`22` test backend, `12` test AI service, dan `9` test mobile).

### 5.2 Saran Pengembangan
1. Menambahkan dukungan notifikasi *push* berbasis Firebase Cloud Messaging (FCM) ketika pekerjaan generasi konten AI selesai atau ketika pengajar mempublikasikan ujian baru ke kelas.
2. Memperluas fitur ekspor dokumen agar selain salindia `.pptx`, pengajar juga dapat mengekspor lembar kerja (*worksheet*) dan rapor analitik kelas langsung ke format PDF terformat.
3. Menambahkan fitur diskusi tanya-jawab kontekstual per materi kelas yang terhubung dengan indeks vektor `pgvector` di bawah pengawasan pengajar.

---

## DAFTAR PUSTAKA

1. Flutter Team. (2026). *Flutter Documentation — Building Adaptive Android Applications*. Google Developers.
2. Riverpod & GoRouter Maintainers. (2026). *Declarative Routing and Reactive State Management in Dart & Flutter*.
3. Prisma Data, Inc. (2026). *Prisma ORM Reference & PostgreSQL pgvector Extension Guide*.
4. FastAPI & Pydantic Team. (2026). *Structured Data Validation with Pydantic v2 and FastAPI Microservices*.
5. Google DeepMind & Google Cloud. (2026). *Google GenAI SDK (`google-genai`) — Structured Outputs and Text Embeddings with Gemini 2.5*.
