# Laporan Audit Fungsional & UX Menyeluruh — EduForge AI

Dokumen ini merupakan hasil audit langsung (*live end-to-end testing*) seluruh fitur pada **Backend API**, **Python AI Service**, serta **Aplikasi Android Flutter** untuk kedua peran (**Pengajar** dan **Siswa**) pada emulator `emulator-5554`.

---

## 1. Ringkasan Eksekutif Pengujian Langsung

| Lapisan Pengujian | Cakupan | Hasil |
| --- | --- | --- |
| **Live Backend E2E API** | 45 endpoint inti (Auth, RBAC, Dokumen, AI Jobs/Quota, Konten/Versi, Export PPTX, Kelas, Evaluasi, Game + Leaderboard, Progres, Analitik) | **45/45 Lulus (100%)** |
| **Live Emulator UI (Publik & Pengajar)** | Onboarding 3 slide, Login + Server Config + Tes Koneksi, Registrasi switch peran, Beranda KPI, Materi + Analisis AI, AI Gen + Game dropdown, Editor + Bagikan ke Kelas, Kelas + Analitik, Evaluasi, Profil, Logout | **Seluruh layar berjalan; ditemukan celah UX & fitur UI yang belum terhubung** |
| **Live Emulator UI (Siswa)** | Beranda, Kelas + Gabung Kelas, Belajar (Summary, Flashcards flip/next, Mind Map, Slide Presentasi), Game Word Matching (main 4/4 hingga Papan Peringkat), Tugas + Quiz Runner, Progres, Profil | **Ditemukan 2 Bug Kritis UI (Overlap BottomNav) & beberapa catatan UX** |

---

## 2. Temuan Kritis & Hal yang Tidak Jelas (Diprioritaskan)

### A. Bug Kritis UI (Harus Segera Diperbaiki)

1. **Tombol "Lanjut" dan "Kumpulkan" di Quiz Runner Tertutup Total oleh Bottom Navigation Bar (BLOCKER)**
   - **Bukti pengukuran langsung di emulator:** `Lanjut_Y = 2169..2295` vs `BottomNav_Y = 2140..2308`.
   - **Penyebab:** `StudentAssessmentsScreen` memanggil `Navigator.of(context).push(...)` tanpa `rootNavigator: true`, sehingga `QuizRunnerScreen` terbuka di dalam `ShellRoute` yang tetap merender bilah navigasi bawah mengambang di atas tombol aksi.
   - **Dampak:** Siswa di layar ponsel nyata **tidak bisa menekan tombol Lanjut / Kumpulkan** saat mengerjakan kuis atau ujian.
   - **Lokasi kode:** `mobile/lib/features/student/assessments/student_assessments_screen.dart` (baris 49).

2. **Tombol "Tandai Materi Selesai" dan Modal Bottom Sheet Tertutup oleh Bottom Navigation Bar**
   - **Penyebab:** `MaterialReaderScreen` (`student_learning_screen.dart:102`) menggunakan `Navigator.of(context).push(...)` tanpa `rootNavigator: true`, dan `showModalBottomSheet` di `teacher_documents_screen.dart`, `teacher_classrooms_screen.dart`, `teacher_assessments_screen.dart`, serta `student_classrooms_screen.dart` tidak memakai `useRootNavigator: true`.
   - **Dampak:** Pada materi panjang (Summary & Mind Map) dan modal lembar `Analisis Materi AI`, bilah navigasi bawah menutupi konten paling bawah dan tombol aksi.

---

### B. Hal yang Tidak Jelas / Membingungkan bagi Pengguna (UX Gaps)

3. **Editor Konten AI Menampilkan JSON Mentah**
   - **Masalah:** Di `TeacherContentEditorScreen`, pengajar melihat dan diminta mengedit teks JSON mentah (`{"key_points": [...], "source_reference": ...}`). Bagi guru non-teknis, tampilan ini membingungkan dan rawan merusak sintaks JSON.
   - **Rekomendasi:** Sediakan tab **Pratinjau / Editor Visual** (kartu soal, kartu ringkasan, daftar flashcards, pratinjau slide) sebagai tampilan utama, dan pindahkan JSON mentah ke mode lanjutan (*Advanced JSON*).

4. **Tidak Ada Status Antrean Job AI & Tombol Refresh di Tab AI Gen**
   - **Masalah:** Setelah guru menekan **Generate Konten AI**, muncul toast *"Permintaan generasi AI masuk antrean"*, namun di layar tidak ada daftar status job (`QUEUED`, `PROCESSING`, `FAILED`, pesan error, atau tombol *Retry*), tidak ada indikator kuota harian, dan tidak ada `RefreshIndicator` (tarik untuk memuat ulang) pada daftar **Draf & Riwayat Generasi**. Guru menjadi bingung apakah AI masih bekerja, sudah selesai, atau gagal.
   - **Backend:** Endpoint `GET /api/v1/ai/jobs`, `POST /api/v1/ai/jobs/:jobId/retry`, dan `GET /api/v1/ai/quota` **sudah siap dan lulus uji 200 OK**.

5. **Grafik Tren Nilai Siswa & Distribusi Nilai Pengajar Tidak Menampilkan Angka Sumbu**
   - **Masalah:** Di `StudentProgressScreen`, grafik garis `LineChart` menyetel `FlTitlesData(show: false)` sehingga hanya tampil garis biru polos melayang tanpa angka nilai (0–100) maupun nama/urutan kuis. Di `TeacherAnalyticsScreen`, diagram batang distribusi nilai juga menyembunyikan angka jumlah siswa di sumbu kiri/atas batang.
   - **Rekomendasi:** Tampilkan label sumbu Y (skor `0, 50, 100` / jumlah siswa) dan tooltip saat titik/batang disentuh.

6. **Siswa Tidak Bisa Melihat Nilai & Pembahasan Setelah Selesai Mengerjakan Kuis**
   - **Masalah:** Setelah kuis berstatus `GRADED` dan kesempatan (`maxAttempts`) habis, jika siswa mengetuk kartu kuis lagi di tab **Tugas**, aplikasi memanggil `POST /assessments/:id/attempts` dan memunculkan toast error *"Maximum allowed attempts already used"* alih-alih menampilkan halaman **Riwayat Nilai & Pembahasan Soal**.
   - **Backend:** Endpoint `GET /api/v1/attempts/:attemptId/result` **sudah siap dan lulus uji 200 OK**.

7. **Label Format Dokumen di Beranda Pengajar Tertulis Statis `"DOC"`**
   - **Masalah:** Di `TeacherDashboardScreen` baris 131, `DocumentCard` menerima `format: 'DOC'` secara statis meskipun berkas aslinya adalah `PDF`, `DOCX`, atau `PPTX`.

8. **Ketuk Item "Materi Terbaru" di Beranda Siswa Tidak Langsung Membuka Materi**
   - **Masalah:** Di `StudentDashboardScreen`, mengetuk kartu materi atau tugas hanya berpindah ke tab **Belajar** / **Tugas** tanpa langsung membuka materi yang diketuk.

9. **Tidak Ada Pemantauan Progres Otomatis Setelah Unggah Dokumen**
   - **Masalah:** Di `TeacherDocumentsScreen`, setelah unggah dokumen (status `UPLOADED`/`PROCESSING`), guru harus menarik layar (*pull-to-refresh*) secara manual berkali-kali untuk mengetahui kapan dokumen menjadi `READY`, dan belum ada tombol **Proses Ulang** jika status menjadi `FAILED` (padahal backend menyediakan `POST /documents/:id/reprocess`).

---

### C. Fitur Backend yang Sudah Ada tetapi Belum Punya UI di Aplikasi Flutter

| No | Fitur | Endpoint Backend (Status Uji) | Status di Flutter UI |
| --- | --- | --- | --- |
| 1 | **Daftar Pengerjaan Siswa & Penilaian Manual Esai** (terhubung ke KPI `"Perlu Penilaian"` di Beranda Guru) | `GET /assessments/:id/attempts`, `GET /attempts/:attemptId`, `POST /attempts/:attemptId/grade` (**Siap**) | **Belum ada UI** — guru tidak bisa melihat siapa yang sudah mengerjakan kuis atau memberi nilai soal esai |
| 2 | **Detail Kelas Pengajar** (lihat/keluarkan siswa, kelola/sembunyikan materi di kelas, regenerasi kode gabung, arsipkan kelas) | `GET /classrooms/:id/members`, `DELETE .../members/:studentId`, `GET/DELETE .../materials`, `POST .../regenerate-code`, `POST .../archive` (**Siap**) | **Belum ada UI** — kartu kelas hanya punya tombol Salin Kode dan Analitik |
| 3 | **Edit Profil & Ganti Kata Sandi** | `PATCH /users/me/profile`, `PATCH /users/me/password` (**Siap**) | **Belum ada UI** — halaman Profil hanya *read-only* (`Institusi: Belum diatur`) |
| 4 | **Ekspor Slide Presentasi ke File `.pptx`** | `POST /contents/:id/export/pptx` (**Lulus 200 OK**) | **Belum ada tombol di UI** |
| 5 | **Riwayat Versi & Pulihkan Versi Konten AI** | `GET /contents/:id/versions`, `POST /contents/:id/versions/:versionId/restore` (**Lulus 200 OK**) | **Belum ada UI** |
| 6 | **Tutup Ujian (`Close Assessment`)** | `POST /assessments/:id/close` (**Siap**) | **Belum ada tombol di UI** |
| 7 | **Lupa Kata Sandi (`Forgot / Reset Password`)** | `POST /auth/forgot-password`, `POST /auth/reset-password` (**Siap**) | **Belum ada tautan/form di LoginScreen** |

---

## 3. Daftar Lengkap Setiap Fitur & Hasil Pengujian Langsung

### 3.1 Modul Publik & Autentikasi
| Fitur | Status Uji Langsung | Catatan Evaluasi |
| --- | --- | --- |
| Onboarding 3 Slide + Lewati / Mulai | **LULUS** | Jelas, responsif, transisi mulus ke `/login` |
| Login + Toggle Sandi + Validasi Form | **LULUS** | Berfungsi penuh dengan JWT & secure storage |
| Konfigurasi Server API + Tes Koneksi | **LULUS** | Sangat berguna untuk pindah antara Emulator & HP Fisik |
| Registrasi Multi-Peran (Pengajar / Siswa) | **LULUS** | Kartu peran mengubah field opsional secara dinamis |
| Proteksi RBAC Lintas-Peran | **LULUS** | Guru -> endpoint siswa (`403`), Siswa -> endpoint guru (`403`) |

### 3.2 Ruang Kerja Pengajar (*Teacher Workspace*)
| Menu / Fitur | Status Uji Langsung | Catatan Evaluasi |
| --- | --- | --- |
| **Beranda**: 4 Kartu KPI + Aksi Cepat + Terbaru | **LULUS** | Berfungsi; perlu perbaiki label statis `'DOC'` dan tindak lanjut KPI `Perlu Penilaian` |
| **Materi**: Pencarian, Daftar, Unggah, Hapus | **LULUS** | Validasi ekstensi & batas 25 MB berjalan baik |
| **Materi**: Lembar Analisis Materi AI | **LULUS** | Menampilkan tujuan pembelajaran & konsep bersitasi `Hal. X`; bottom nav sedikit menutupi bagian bawah sheet |
| **AI Gen**: 7 Format + 6 Game + Parameter | **LULUS** | Dropdown tidak lagi overflow; perlu tambah monitor antrean job & refresh |
| **Editor Konten**: Simpan Versi, Setujui, Bagikan ke Kelas (Materi & Kuis) | **LULUS** | Alur publikasi materi & kuis ke kelas kini berfungsi penuh; tampilan JSON mentah kurang ramah guru |
| **Kelas**: Daftar, Buat Kelas, Salin Kode | **LULUS** | Berfungsi; perlu halaman Detail Kelas (daftar siswa & daftar materi terpublikasi) |
| **Analitik Kelas**: KPI + Grafik Batang + Soal Keliru | **LULUS** | Data & grafik tampil akurat; perlu tampilkan angka pada sumbu grafik |
| **Evaluasi**: Daftar per Kelas, `+` Buat dari Kuis AI, Terbitkan | **LULUS** | Pembuatan & penerbitan kuis berfungsi; perlu layar hasil pengerjaan siswa & penilaian esai |
| **Profil**: Info Akun, Tema Terang/Gelap, Logout | **LULUS** | Tema & logout bekerja mulus; perlu tombol Edit Profil & Ubah Sandi |

### 3.3 Ruang Kerja Siswa (*Student Workspace*)
| Menu / Fitur | Status Uji Langsung | Catatan Evaluasi |
| --- | --- | --- |
| **Beranda**: Ringkasan, Gabung Kode, Materi & Tugas | **LULUS** | Ringkasan akurat; ketuk item materi sebaiknya langsung membuka materinya |
| **Kelas**: Daftar Kelas & Gabung via Kode 8 Karakter | **LULUS** | Alur gabung kelas berfungsi instan |
| **Belajar**: Daftar Materi & Cache Offline SQLite | **LULUS** | 5 format konten tampil rapi dan otomatis tersimpan lokal di SQLite |
| **Pembaca Rangkuman** (`SUMMARY`) | **LULUS (Overlap UI)** | Isi & sitasi halaman jelas; tombol `Tandai Materi Selesai` terhalang bottom nav |
| **Interactive Flip Flashcards** (`FLASHCARDS`) | **LULUS (Overlap UI)** | Flip Pertanyaan <-> Jawaban & navigasi kartu berjalan mulus |
| **Peta Konsep** (`MIND_MAP`) | **LULUS (Overlap UI)** | Hierarki cabang & relasi jelas; tombol bawah terhalang bottom nav |
| **Penampil Slide** (`PRESENTATION`) | **LULUS (Overlap UI)** | Kartu slide rapi & mudah dibaca |
| **Educational Game Engine** (`Word Matching`) | **LULUS PENUH** | Dimainkan 4/4 pasangan sampai selesai -> skor tersimpan ke server & **Papan Peringkat Kelas** tampil bersih (bebas overlap bottom nav) |
| **Tugas & Quiz Runner Berwaktu** | **GAGAL UX (BLOCKER)** | Timer & soal tampil benar, **tetapi tombol `Lanjut` / `Kumpulkan` tertutup 100% oleh Bottom Navigation Bar**; belum ada layar review hasil setelah `GRADED` |
| **Progres**: Grafik Tren Nilai & Progres Materi | **LULUS (UX Kurang Jelas)** | Data akurat; grafik garis belum menampilkan angka sumbu Y & label kuis sumbu X |
| **Profil**: Info Akun, Tema Terang/Gelap, Logout | **LULUS** | Berfungsi; perlu tombol Edit Profil & Ubah Sandi |

---

## 4. Rekomendasi Prioritas Perbaikan

1. **Prioritas 1 (Segera — Perbaiki Blocker Siswa & Modal):**
   - Ubah `Navigator.of(context).push(...)` menjadi `Navigator.of(context, rootNavigator: true).push(...)` di `QuizRunnerScreen` dan `MaterialReaderScreen`, serta tambahkan `useRootNavigator: true` pada seluruh `showModalBottomSheet`.
   - Tambahkan layar **Review Hasil & Pembahasan Kuis** ketika siswa mengetuk evaluasi yang sudah berstatus `GRADED`.
2. **Prioritas 2 (Kejelasan UX & Kebergunaan Guru):**
   - Tambahkan **Pratinjau Visual ramah guru** di `TeacherContentEditorScreen` + tombol **Export PPTX** untuk presentasi.
   - Tambahkan daftar **Status Antrean AI Jobs** + `RefreshIndicator` di tab `AI Gen`.
   - Tambahkan label sumbu angka & nilai pada grafik `fl_chart` di `StudentProgressScreen` dan `TeacherAnalyticsScreen`.
3. **Prioritas 3 (Lengkapi Fitur Backend yang Sudah Siap):**
   - Tambahkan layar **Detail Kelas** (daftar siswa & daftar materi terpublikasi), layar **Hasil Pengerjaan & Penilaian Esai** di tab Evaluasi, serta modal **Edit Profil & Ganti Kata Sandi**.

---

## 5. Status Penyelesaian & Verifikasi Perbaikan (11/11 Temuan Selesai)

Seluruh temuan Prioritas 1, 2, dan 3 telah dikerjakan secara bertahap dengan verifikasi `flutter analyze`, `flutter test`, serta `npm run typecheck && npm run build && npm test` pada setiap tahap:

| No | Temuan Audit | Status | Verifikasi |
| --- | --- | --- | --- |
| 1 | Overlap tombol `Lanjut` / `Kumpulkan` di `QuizRunnerScreen` oleh BottomNav | **SELESAI** | `rootNavigator: true` + `SafeArea(top: false)` di `student_assessments_screen.dart` |
| 2 | Overlap `MaterialReaderScreen` & seluruh `showModalBottomSheet` oleh BottomNav | **SELESAI** | `rootNavigator: true` & `useRootNavigator: true` terverifikasi di 100% panggilan modal/push |
| 3 | Review Hasil & Pembahasan Kuis Siswa (`GRADED`) | **SELESAI** | `QuizResultReviewScreen` terhubung ke `GET /attempts/:id/result` + lulus widget test |
| 4 | Pratinjau Visual Editor Konten AI (bebas JSON mentah untuk guru) | **SELESAI** | Segmented switcher **Pratinjau Visual** (default, 7 format) vs **Editor JSON** di `teacher_content_editor_screen.dart` |
| 5 | Monitor Status Antrean AI Jobs, Retry, Refresh, & Kuota Harian | **SELESAI** | Terintegrasi `GET /ai/jobs`, `POST /ai/jobs/:id/retry`, `GET /ai/quota`, dan `RefreshIndicator` di `teacher_ai_generator_screen.dart` |
| 6 | Label sumbu angka & tooltip grafik `fl_chart` (Siswa & Guru) | **SELESAI** | Sumbu Y/X, garis bantu putus-putus, dan tooltip sentuh aktif di `student_progress_screen.dart` dan `teacher_analytics_screen.dart` |
| 7 | Format dokumen Beranda dinamis, Proses Ulang dokumen gagal, & buka materi langsung dari Beranda Siswa | **SELESAI** | `fileFormat` ditambahkan di `analytics.routes.ts` (22/22 backend test lulus), `POST /documents/:id/reprocess` aktif, dan ketuk kartu *Materi Terbaru* siswa langsung membuka reader/game |
| 8 | Daftar Pengerjaan Siswa, Penilaian Esai Manual, & Tutup Ujian | **SELESAI** | `TeacherAssessmentAttemptsScreen` & `TeacherManualGradingScreen` aktif di `teacher_assessments_screen.dart` |
| 9 | Detail Kelas Pengajar (Siswa, Materi, Regenerasi Kode, Arsip) | **SELESAI** | `TeacherClassroomDetailScreen` aktif di `teacher_classrooms_screen.dart` |
| 10 | Edit Profil & Ubah Kata Sandi | **SELESAI** | Modal `PATCH /users/me/profile` + `refreshCurrentUser()` & `PATCH /users/me/password` aktif di `profile_screen.dart` + lulus widget test |
| 11 | Ekspor PPTX, Riwayat & Pulihkan Versi Konten, serta Lupa Kata Sandi | **SELESAI** | Tombol Ekspor PPTX & Riwayat Versi aktif di `teacher_content_editor_screen.dart`; alur 2-langkah **Lupa Kata Sandi?** aktif di `login_screen.dart` + lulus widget test |

### Ringkasan Hasil Pengujian Akhir
- **Backend Node.js:** `npm run typecheck` (0 error), `npm run build` (sukses), `npm test` (**5 file / 22 test lulus**).
- **Flutter Mobile App:** `flutter analyze` (**0 isu**), `flutter test` (**12/12 test lulus**), `flutter build apk --debug --target-platform android-x64` (sukses).

