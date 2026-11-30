'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Ban,
  BookOpen,
  Building2,
  CheckCircle2,
  Copy,
  Cpu,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { AdminShell } from '@/components/admin-shell';
import { ConfirmModal, Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { apiRequest, ApiError, SchoolLevel, UserStatus } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

interface SchoolOverview {
  school: {
    id: string;
    name: string;
    schoolCode: string;
    npsn: string | null;
    level: SchoolLevel;
    address: string | null;
    city: string | null;
    province: string | null;
    contactEmail: string;
    contactPhone: string | null;
    status: string;
    maxTeachers: number;
    maxStudents: number;
    aiDailyQuotaLimit: number;
    privacyPolicyVersion?: string | null;
    dpaAcceptedAt?: string | null;
    parentalConsentConfirmed?: boolean;
  };
  metrics: {
    teacherCount: number;
    studentCount: number;
    suspendedUsers: number;
    pendingPasswordChangeCount: number;
    classroomCount: number;
    documentCount: number;
    contentCount: number;
    aiJobs30d: number;
  };
  recentUsers: SchoolUserRow[];
}

interface SchoolUserRow {
  id: string;
  email: string;
  role: 'TEACHER' | 'STUDENT';
  status: UserStatus;
  mustChangePassword?: boolean;
  passwordChangedAt?: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  profile?: {
    fullName?: string;
    subjectSpecialty?: string | null;
    gradeLevel?: string | null;
  } | null;
}

interface SchoolClassroomRow {
  id: string;
  name: string;
  subject: string;
  gradeLevel: string | null;
  joinCode: string;
  status: string;
  teacher: { id?: string; email: string; profile?: { fullName?: string } | null };
  _count: { members: number; materials: number; assessments: number };
}

interface ClassroomMemberRow {
  id: string;
  studentId: string;
  joinedAt: string;
  student: {
    id: string;
    email: string;
    status: string;
    profile?: { fullName?: string; gradeLevel?: string | null } | null;
  };
}

interface SchoolAuditLogRow {
  id: string;
  action: string;
  entityType: string;
  ipAddress: string | null;
  createdAt: string;
  actor?: {
    email: string;
    role: string;
    profile?: { fullName?: string } | null;
  } | null;
}

interface OnboardingOutputItem {
  email: string;
  fullName?: string;
  role?: string;
  mode: 'INVITE_LINK' | 'RESET_LINK' | 'TEMP_PASSWORD';
  url?: string;
  temporaryPassword?: string;
}

export default function SchoolAdminPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'overview' | 'users' | 'school' | 'audit'>('overview');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [overview, setOverview] = useState<SchoolOverview | null>(null);
  const [users, setUsers] = useState<SchoolUserRow[]>([]);
  const [allTeachers, setAllTeachers] = useState<SchoolUserRow[]>([]);
  const [allStudents, setAllStudents] = useState<SchoolUserRow[]>([]);
  const [classrooms, setClassrooms] = useState<SchoolClassroomRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<SchoolAuditLogRow[]>([]);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SchoolUserRow | null>(null);
  const [resetTarget, setResetTarget] = useState<SchoolUserRow | null>(null);
  const [outputModal, setOutputModal] = useState<OnboardingOutputItem[] | null>(null);

  const [createClassroomOpen, setCreateClassroomOpen] = useState(false);
  const [deleteClassroomTarget, setDeleteClassroomTarget] = useState<SchoolClassroomRow | null>(null);
  const [rosterTarget, setRosterTarget] = useState<SchoolClassroomRow | null>(null);
  const [rosterMembers, setRosterMembers] = useState<ClassroomMemberRow[]>([]);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [newClassroom, setNewClassroom] = useState({
    name: '',
    subject: '',
    gradeLevel: '',
    teacherId: '',
  });

  const [newUser, setNewUser] = useState({
    fullName: '',
    email: '',
    role: 'TEACHER' as 'TEACHER' | 'STUDENT',
    onboardingMode: 'INVITE_LINK' as 'INVITE_LINK' | 'TEMP_PASSWORD',
    subjectSpecialty: '',
    gradeLevel: '',
  });
  const [bulkText, setBulkText] = useState('');
  const [bulkMode, setBulkMode] = useState<'INVITE_LINK' | 'TEMP_PASSWORD'>('INVITE_LINK');

  const [profileForm, setProfileForm] = useState({
    name: '',
    npsn: '',
    level: 'SMA' as SchoolLevel,
    address: '',
    city: '',
    province: '',
    contactPhone: '',
  });

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/login');
    } else if (user.role === 'ADMIN') {
      router.replace('/admin');
    } else if (user.role !== 'SCHOOL_ADMIN') {
      router.replace('/login');
    }
  }, [user, authLoading, router]);

  const fetchAll = useCallback(async () => {
    if (!user || user.role !== 'SCHOOL_ADMIN' || user.mustChangePassword) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: '100' });
      if (search.trim()) qs.set('q', search.trim());
      if (roleFilter) qs.set('role', roleFilter);
      if (statusFilter) qs.set('status', statusFilter);

      const [ovRes, usrRes, teachersRes, studentsRes, clsRes, audRes] = await Promise.all([
        apiRequest<SchoolOverview>('/school/overview'),
        apiRequest<SchoolUserRow[]>(`/school/users?${qs.toString()}`),
        apiRequest<SchoolUserRow[]>('/school/users?role=TEACHER&status=ACTIVE&limit=100'),
        apiRequest<SchoolUserRow[]>('/school/users?role=STUDENT&status=ACTIVE&limit=100'),
        apiRequest<SchoolClassroomRow[]>('/school/classrooms'),
        apiRequest<SchoolAuditLogRow[]>('/school/audit-logs?limit=50'),
      ]);
      setOverview(ovRes.data);
      setUsers(usrRes.data);
      setAllTeachers(teachersRes.data);
      setAllStudents(studentsRes.data);
      setClassrooms(clsRes.data);
      setAuditLogs(audRes.data);
      const s = ovRes.data.school;
      setProfileForm({
        name: s.name,
        npsn: s.npsn || '',
        level: s.level,
        address: s.address || '',
        city: s.city || '',
        province: s.province || '',
        contactPhone: s.contactPhone || '',
      });
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal memuat dashboard sekolah.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [user, search, roleFilter, statusFilter, showToast]);

  useEffect(() => {
    if (user?.role === 'SCHOOL_ADMIN' && !user.mustChangePassword) {
      void fetchAll();
    }
  }, [user, fetchAll]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest<{
        user: SchoolUserRow;
        onboardingMode: 'INVITE_LINK' | 'TEMP_PASSWORD';
        inviteUrl?: string;
        temporaryPassword?: string;
      }>('/school/users', {
        method: 'POST',
        body: {
          fullName: newUser.fullName.trim(),
          email: newUser.email.trim().toLowerCase(),
          role: newUser.role,
          onboardingMode: newUser.onboardingMode,
          subjectSpecialty: newUser.subjectSpecialty.trim() || undefined,
          gradeLevel: newUser.gradeLevel.trim() || undefined,
        },
      });
      setCreateOpen(false);
      setNewUser({
        fullName: '',
        email: '',
        role: 'TEACHER',
        onboardingMode: 'INVITE_LINK',
        subjectSpecialty: '',
        gradeLevel: '',
      });
      setOutputModal([
        {
          email: res.data.user.email,
          fullName: res.data.user.profile?.fullName,
          role: res.data.user.role,
          mode: res.data.onboardingMode,
          url: res.data.inviteUrl,
          temporaryPassword: res.data.temporaryPassword,
        },
      ]);
      showToast({
        title: 'Akun berhasil dibuat',
        message:
          res.data.onboardingMode === 'INVITE_LINK'
            ? 'Bagikan tautan aktivasi agar pengguna mengatur sandi pribadinya sendiri.'
            : 'Sandi sementara wajib langsung diganti oleh pengguna saat login pertama.',
        variant: 'success',
      });
      await fetchAll();
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal membuat akun.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleBulkCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      showToast({ message: 'Masukkan minimal 1 baris data pengguna.', variant: 'warning' });
      return;
    }

    const parsedUsers = [];
    for (const line of lines) {
      const parts = line.split(',').map((p) => p.trim());
      if (parts.length < 3) {
        showToast({
          message: `Format baris tidak valid: "${line}". Gunakan: Nama, email, TEACHER/STUDENT, Mapel/Kelas`,
          variant: 'warning',
        });
        return;
      }
      const [fullName, email, rawRole, extra] = parts;
      const role = rawRole.toUpperCase() === 'TEACHER' ? 'TEACHER' : 'STUDENT';
      parsedUsers.push({
        fullName,
        email: email.toLowerCase(),
        role,
        ...(role === 'TEACHER' && extra ? { subjectSpecialty: extra } : {}),
        ...(role === 'STUDENT' && extra ? { gradeLevel: extra } : {}),
      });
    }

    setBusy(true);
    try {
      const res = await apiRequest<{
        createdCount: number;
        skippedCount: number;
        accounts: Array<{
          email: string;
          fullName: string;
          role: string;
          onboardingMode: 'INVITE_LINK' | 'TEMP_PASSWORD';
          inviteUrl?: string;
          temporaryPassword?: string;
        }>;
      }>('/school/users/bulk', {
        method: 'POST',
        body: { onboardingMode: bulkMode, users: parsedUsers },
      });
      setBulkOpen(false);
      setBulkText('');
      if (res.data.accounts.length > 0) {
        setOutputModal(
          res.data.accounts.map((a) => ({
            email: a.email,
            fullName: a.fullName,
            role: a.role,
            mode: a.onboardingMode,
            url: a.inviteUrl,
            temporaryPassword: a.temporaryPassword,
          })),
        );
      }
      showToast({
        title: 'Import massal selesai',
        message: `${res.data.createdCount} akun dibuat, ${res.data.skippedCount} dilewati.`,
        variant: 'success',
      });
      await fetchAll();
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal membuat akun massal.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStatus = async (row: SchoolUserRow) => {
    const nextStatus = row.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    setBusy(true);
    try {
      await apiRequest(`/school/users/${row.id}`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      showToast({
        message:
          nextStatus === 'SUSPENDED'
            ? `Akun ${row.email} ditangguhkan.`
            : `Akun ${row.email} diaktifkan kembali.`,
        variant: nextStatus === 'SUSPENDED' ? 'warning' : 'success',
      });
      await fetchAll();
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal mengubah status.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExecutePasswordReset = async (mode: 'RESET_LINK' | 'TEMP_PASSWORD') => {
    if (!resetTarget) return;
    setBusy(true);
    try {
      const res = await apiRequest<{
        email: string;
        mode: 'RESET_LINK' | 'TEMP_PASSWORD';
        recoveryUrl?: string;
        temporaryPassword?: string;
      }>(`/school/users/${resetTarget.id}/reset-password`, {
        method: 'POST',
        body: { mode },
      });
      setOutputModal([
        {
          email: res.data.email,
          fullName: resetTarget.profile?.fullName,
          role: resetTarget.role,
          mode: res.data.mode,
          url: res.data.recoveryUrl,
          temporaryPassword: res.data.temporaryPassword,
        },
      ]);
      setResetTarget(null);
      showToast({
        title: mode === 'RESET_LINK' ? 'Tautan reset dibuat' : 'Sandi sementara wajib ganti dibuat',
        message:
          mode === 'RESET_LINK'
            ? 'Pengguna akan membuat kata sandi baru secara pribadi via tautan 30 menit.'
            : 'Pengguna wajib langsung mengganti sandi saat login berikutnya.',
        variant: 'success',
      });
      await fetchAll();
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal menerbitkan pemulihan sandi.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/school/users/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      showToast({ message: 'Akun dihapus dari sekolah Anda.', variant: 'info' });
      await fetchAll();
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal menghapus akun.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/school/profile', {
        method: 'PATCH',
        body: {
          name: profileForm.name.trim(),
          npsn: profileForm.npsn.trim() || null,
          level: profileForm.level,
          address: profileForm.address.trim() || null,
          city: profileForm.city.trim() || null,
          province: profileForm.province.trim() || null,
          contactPhone: profileForm.contactPhone.trim() || null,
        },
      });
      showToast({ message: 'Profil sekolah berhasil disimpan.', variant: 'success' });
      await fetchAll();
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal menyimpan profil sekolah.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassroom.teacherId) {
      showToast({ message: 'Pilih guru pengampu terlebih dahulu.', variant: 'warning' });
      return;
    }
    setBusy(true);
    try {
      await apiRequest('/school/classrooms', {
        method: 'POST',
        body: {
          name: newClassroom.name.trim(),
          subject: newClassroom.subject.trim(),
          gradeLevel: newClassroom.gradeLevel.trim() || undefined,
          teacherId: newClassroom.teacherId,
        },
      });
      setCreateClassroomOpen(false);
      setNewClassroom({ name: '', subject: '', gradeLevel: '', teacherId: '' });
      showToast({
        title: 'Kelas berhasil dibuat',
        message: 'Kelas telah ditugaskan ke guru pengampu.',
        variant: 'success',
      });
      await fetchAll();
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal membuat kelas.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteClassroom = async () => {
    if (!deleteClassroomTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/school/classrooms/${deleteClassroomTarget.id}`, { method: 'DELETE' });
      setDeleteClassroomTarget(null);
      showToast({ message: 'Kelas berhasil dihapus dari daftar aktif sekolah.', variant: 'info' });
      await fetchAll();
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal menghapus kelas.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const loadRosterMembers = async (classroomId: string) => {
    setRosterLoading(true);
    try {
      const res = await apiRequest<ClassroomMemberRow[]>(
        `/school/classrooms/${classroomId}/members`,
      );
      setRosterMembers(res.data);
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal memuat daftar siswa kelas.',
        variant: 'error',
      });
    } finally {
      setRosterLoading(false);
    }
  };

  const openRosterModal = (classroom: SchoolClassroomRow) => {
    setRosterTarget(classroom);
    setSelectedStudentId('');
    void loadRosterMembers(classroom.id);
  };

  const handleAddStudentToClassroom = async () => {
    if (!rosterTarget || !selectedStudentId) return;
    setBusy(true);
    try {
      await apiRequest(`/school/classrooms/${rosterTarget.id}/members`, {
        method: 'POST',
        body: { studentIds: [selectedStudentId] },
      });
      setSelectedStudentId('');
      showToast({ message: 'Siswa berhasil ditempatkan ke kelas.', variant: 'success' });
      await Promise.all([loadRosterMembers(rosterTarget.id), fetchAll()]);
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal menambahkan siswa ke kelas.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveStudentFromClassroom = async (studentId: string) => {
    if (!rosterTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/school/classrooms/${rosterTarget.id}/members/${studentId}`, {
        method: 'DELETE',
      });
      showToast({ message: 'Siswa dikeluarkan dari kelas.', variant: 'info' });
      await Promise.all([loadRosterMembers(rosterTarget.id), fetchAll()]);
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal mengeluarkan siswa dari kelas.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  if (authLoading || !user || user.role !== 'SCHOOL_ADMIN') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F0F5FA] dark:bg-[#090F1D]">
        <Loader2 className="h-6 w-6 animate-spin text-sky-600 dark:text-sky-400" />
      </div>
    );
  }

  const sch = overview?.school;
  const m = overview?.metrics;
  const inputCls = 'clay-inset mt-1.5 w-full px-3.5 py-2.5 text-sm';

  return (
    <AdminShell
      roleLabel="Super Admin Sekolah"
      scopeTitle={sch?.name || user.school?.name || 'Sekolah Anda'}
      activeTab={tab}
      onSelectTab={(id) => setTab(id as 'overview' | 'users' | 'school' | 'audit')}
      navItems={[
        { id: 'overview', label: 'Ringkasan Sekolah', icon: LayoutDashboard },
        { id: 'users', label: 'Akun Guru & Siswa', icon: Users },
        { id: 'school', label: 'Kelas & Profil Sekolah', icon: Building2 },
        { id: 'audit', label: 'Log Audit Keamanan', icon: ShieldCheck },
      ]}
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
            {tab === 'overview'
              ? sch?.name || 'Ringkasan Sekolah'
              : tab === 'users'
                ? 'Manajemen Akun Guru & Siswa'
                : tab === 'school'
                  ? 'Daftar Kelas & Identitas Sekolah'
                  : 'Log Audit Keamanan & Transparansi UU PDP'}
          </h1>
          <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            Kode Sekolah:{' '}
            <span className="font-mono font-bold text-sky-600 dark:text-sky-400">
              {sch?.schoolCode || '-'}
            </span>{' '}
            • Sekolah Anda berperan sebagai Pengendali Data eksklusif bagi guru & siswa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void fetchAll()}
            disabled={loading}
            className="clay-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="clay-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs"
          >
            <Upload className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            Import Massal
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs"
          >
            <Plus className="h-4 w-4" />
            Tambah Akun
          </button>
        </div>
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="clay-surface flex flex-wrap items-center justify-between gap-4 border-l-4 border-l-emerald-500 p-5">
            <div className="flex items-start gap-3">
              <span className="clay-icon-box flex h-10 w-10 shrink-0 items-center justify-center text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Isolasi Data Sekolah Aktif (Pengendali Data UU PDP)
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  Data Guru & Siswa hanya dapat dikelola oleh sekolah Anda.{' '}
                  {m?.pendingPasswordChangeCount ? (
                    <strong className="text-amber-700 dark:text-amber-300">
                      {m.pendingPasswordChangeCount} akun menunggu aktivasi/ganti sandi pribadi.
                    </strong>
                  ) : (
                    'Seluruh akun aktif telah mengamankan kata sandi pribadinya.'
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTab('audit')}
              className="clay-btn-secondary px-3.5 py-2 text-xs"
            >
              Lihat Log Audit
            </button>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="clay-card p-6">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Akun Guru
                </p>
                <span className="clay-icon-box flex h-10 w-10 items-center justify-center">
                  <GraduationCap className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 tabular-nums text-3xl font-extrabold text-slate-900 dark:text-white">
                {m?.teacherCount ?? 0}
                <span className="text-base font-medium text-slate-400">
                  /{sch?.maxTeachers ?? 50}
                </span>
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500">Kuota Guru Sekolah</p>
            </div>
            <div className="clay-card p-6">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Akun Siswa
                </p>
                <span className="clay-icon-box flex h-10 w-10 items-center justify-center">
                  <Users className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 tabular-nums text-3xl font-extrabold text-slate-900 dark:text-white">
                {m?.studentCount ?? 0}
                <span className="text-base font-medium text-slate-400">
                  /{sch?.maxStudents ?? 1000}
                </span>
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500">Kuota Siswa Sekolah</p>
            </div>
            <div className="clay-card p-6">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Kelas Aktif
                </p>
                <span className="clay-icon-box flex h-10 w-10 items-center justify-center">
                  <BookOpen className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 tabular-nums text-3xl font-extrabold text-slate-900 dark:text-white">
                {m?.classroomCount ?? 0}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500">
                {m?.documentCount ?? 0} dokumen ajar
              </p>
            </div>
            <div className="clay-card p-6">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Konten AI (30 Hari)
                </p>
                <span className="clay-icon-box flex h-10 w-10 items-center justify-center">
                  <Cpu className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 tabular-nums text-3xl font-extrabold text-slate-900 dark:text-white">
                {m?.contentCount ?? 0}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500">
                {m?.aiJobs30d ?? 0} generasi AI
              </p>
            </div>
          </div>

          <div className="clay-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800/80">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Akun Guru & Siswa Terbaru
              </h2>
              <button
                type="button"
                onClick={() => setTab('users')}
                className="text-xs font-bold text-sky-600 hover:underline dark:text-sky-400"
              >
                Kelola Semua Akun
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {(overview?.recentUsers || []).map((u) => (
                <div key={u.id} className="flex items-center justify-between px-6 py-4 text-sm">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {u.profile?.fullName || u.email}
                    </p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {u.mustChangePassword && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                        Wajib Ganti Sandi
                      </span>
                    )}
                    <span className="clay-badge px-3 py-0.5 font-mono text-[11px]">
                      {u.role === 'TEACHER' ? 'GURU' : 'SISWA'}
                    </span>
                  </div>
                </div>
              ))}
              {(overview?.recentUsers || []).length === 0 && (
                <p className="px-6 py-8 text-center text-sm text-slate-500">
                  Belum ada akun Guru atau Siswa. Klik Tambah Akun untuk mulai membuat akun.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* USERS TAB */}
      {tab === 'users' && (
        <div className="space-y-5">
          <div className="clay-surface flex flex-wrap items-center gap-3 p-4">
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama, email, mapel, atau kelas..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="clay-inset w-full py-2.5 pl-10 pr-4 text-sm"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="clay-inset px-4 py-2.5 text-sm"
            >
              <option value="">Semua Peran</option>
              <option value="TEACHER">Guru</option>
              <option value="STUDENT">Siswa</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="clay-inset px-4 py-2.5 text-sm"
            >
              <option value="">Semua Status</option>
              <option value="ACTIVE">Aktif</option>
              <option value="SUSPENDED">Nonaktif</option>
            </select>
          </div>

          <div className="clay-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-sky-50/50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  <tr>
                    <th className="px-5 py-3.5 font-bold">Nama & Email</th>
                    <th className="px-5 py-3.5 font-bold">Peran</th>
                    <th className="px-5 py-3.5 font-bold">Mapel / Kelas</th>
                    <th className="px-5 py-3.5 font-bold">Status & Privasi Sandi</th>
                    <th className="px-5 py-3.5 text-right font-bold">Kontrol</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-sky-50/40 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-4">
                        <p className="font-bold text-slate-900 dark:text-white">
                          {u.profile?.fullName || u.email}
                        </p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-5 py-4">
                        <span className="clay-badge inline-block px-3 py-0.5 text-[11px]">
                          {u.role === 'TEACHER' ? 'Guru' : 'Siswa'}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs font-medium text-slate-600 dark:text-slate-300">
                        {u.role === 'TEACHER'
                          ? u.profile?.subjectSpecialty || '-'
                          : u.profile?.gradeLevel || '-'}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex rounded-full px-3 py-0.5 text-xs font-bold ${
                              u.status === 'ACTIVE'
                                ? 'bg-emerald-100/90 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                                : 'bg-rose-100/90 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'
                            }`}
                          >
                            {u.status === 'ACTIVE' ? 'Aktif' : 'Nonaktif'}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              u.mustChangePassword
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                                : 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300'
                            }`}
                          >
                            {u.mustChangePassword ? 'Wajib Ganti Sandi' : 'Sandi Privat Aktif'}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setResetTarget(u)}
                            title="Pemulihan Kata Sandi"
                            className="clay-btn-secondary flex h-9 w-9 items-center justify-center !rounded-xl p-0"
                          >
                            <KeyRound className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleStatus(u)}
                            title={u.status === 'SUSPENDED' ? 'Aktifkan' : 'Tangguhkan'}
                            className="clay-btn-secondary flex h-9 w-9 items-center justify-center !rounded-xl p-0"
                          >
                            {u.status === 'SUSPENDED' ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <Ban className="h-4 w-4 text-amber-600" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setDeleteTarget(u)}
                            title="Hapus Akun"
                            className="clay-btn-secondary flex h-9 w-9 items-center justify-center !rounded-xl p-0"
                          >
                            <Trash2 className="h-4 w-4 text-rose-500" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                        Belum ada akun Guru atau Siswa yang cocok.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SCHOOL & CLASSROOMS TAB */}
      {tab === 'school' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="clay-surface overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4 dark:border-slate-800/80">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Manajemen Kelas &amp; Pembagian Guru ({classrooms.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNewClassroom({
                      name: '',
                      subject: '',
                      gradeLevel: '',
                      teacherId: allTeachers[0]?.id || '',
                    });
                    setCreateClassroomOpen(true);
                  }}
                  className="clay-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Buat Kelas
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-sky-50/50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                    <tr>
                      <th className="px-5 py-3.5 font-bold">Kelas</th>
                      <th className="px-5 py-3.5 font-bold">Guru Pengampu</th>
                      <th className="px-5 py-3.5 font-bold">Statistik</th>
                      <th className="px-5 py-3.5 text-right font-bold">Kontrol</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {classrooms.map((c) => (
                      <tr key={c.id} className="hover:bg-sky-50/40 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3.5">
                          <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                          <p className="text-slate-500">
                            {c.subject}
                            {c.gradeLevel ? ` • ${c.gradeLevel}` : ''}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                          {c.teacher.profile?.fullName || c.teacher.email}
                        </td>
                        <td className="px-5 py-3.5 tabular-nums text-slate-600 dark:text-slate-300">
                          {c._count.members} siswa • {c._count.materials} materi
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => openRosterModal(c)}
                              title="Kelola Siswa Kelas"
                              className="clay-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px]"
                            >
                              <Users className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                              Siswa
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setDeleteClassroomTarget(c)}
                              title="Hapus Kelas"
                              className="clay-btn-secondary flex h-8 w-8 items-center justify-center !rounded-xl p-0"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {classrooms.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-5 py-8 text-center text-slate-500">
                          Belum ada kelas. Klik tombol Buat Kelas untuk menugaskan guru dan menempatkan siswa.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <form onSubmit={handleSaveProfile} className="clay-surface space-y-3.5 p-6">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Edit Profil Sekolah
              </h2>
              <div>
                <label className="block text-xs font-bold">Nama Sekolah</label>
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold">NPSN</label>
                  <input
                    type="text"
                    value={profileForm.npsn}
                    onChange={(e) => setProfileForm({ ...profileForm, npsn: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold">Jenjang</label>
                  <select
                    value={profileForm.level}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, level: e.target.value as SchoolLevel })
                    }
                    className={inputCls}
                  >
                    <option value="SD">SD</option>
                    <option value="SMP">SMP</option>
                    <option value="SMA">SMA</option>
                    <option value="SMK">SMK</option>
                    <option value="PERGURUAN_TINGGI">Perguruan Tinggi</option>
                    <option value="LAINNYA">Lainnya</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold">Kota</label>
                  <input
                    type="text"
                    value={profileForm.city}
                    onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold">Provinsi</label>
                  <input
                    type="text"
                    value={profileForm.province}
                    onChange={(e) => setProfileForm({ ...profileForm, province: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold">Alamat</label>
                <input
                  type="text"
                  value={profileForm.address}
                  onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-bold">Nomor Telepon / WhatsApp</label>
                <input
                  type="text"
                  value={profileForm.contactPhone}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, contactPhone: e.target.value })
                  }
                  className={inputCls}
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="clay-btn-primary mt-2 w-full py-3 text-xs disabled:opacity-60"
              >
                Simpan Profil Sekolah
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SECURITY AUDIT LOG TAB (P1 UU PDP TRANSPARENCY) */}
      {tab === 'audit' && (
        <div className="space-y-4">
          <div className="clay-inset flex items-start gap-3 p-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
            <span>
              Log audit mencatat seluruh perubahan akun, penerbitan tautan pemulihan, perubahan
              kata sandi, serta tindakan administratif dari Platform Admin terhadap sekolah Anda
              secara transparan (PP 71/2019 & UU PDP).
            </span>
          </div>

          <div className="clay-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-sky-50/50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  <tr>
                    <th className="px-5 py-3.5 font-bold">Aktivitas Keamanan</th>
                    <th className="px-5 py-3.5 font-bold">Entitas</th>
                    <th className="px-5 py-3.5 font-bold">Aktor & Peran</th>
                    <th className="px-5 py-3.5 font-bold">Waktu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-sky-50/40 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5 font-mono font-bold text-slate-800 dark:text-slate-200">
                        {log.action}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-400">
                        {log.entityType}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                        <p className="font-semibold">{log.actor?.email || 'Sistem'}</p>
                        {log.actor?.role && (
                          <span className="text-[10px] font-bold uppercase text-sky-600 dark:text-sky-400">
                            {log.actor.role}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 tabular-nums text-slate-500">
                        {new Date(log.createdAt).toLocaleString('id-ID')}
                      </td>
                    </tr>
                  ))}
                  {auditLogs.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-5 py-10 text-center text-sm text-slate-500">
                        Belum ada catatan audit keamanan untuk sekolah ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Create Single Account Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tambah Akun Guru / Siswa"
      >
        <form onSubmit={handleCreateUser} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold">Nama Lengkap *</label>
            <input
              type="text"
              required
              value={newUser.fullName}
              onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-bold">Email Login *</label>
            <input
              type="email"
              required
              value={newUser.email}
              onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold">Peran *</label>
              <select
                value={newUser.role}
                onChange={(e) =>
                  setNewUser({ ...newUser, role: e.target.value as 'TEACHER' | 'STUDENT' })
                }
                className={inputCls}
              >
                <option value="TEACHER">Guru</option>
                <option value="STUDENT">Siswa</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold">
                {newUser.role === 'TEACHER' ? 'Mata Pelajaran' : 'Kelas / Tingkat'}
              </label>
              <input
                type="text"
                placeholder={newUser.role === 'TEACHER' ? 'Biologi' : 'XI IPA 1'}
                value={newUser.role === 'TEACHER' ? newUser.subjectSpecialty : newUser.gradeLevel}
                onChange={(e) =>
                  setNewUser(
                    newUser.role === 'TEACHER'
                      ? { ...newUser, subjectSpecialty: e.target.value }
                      : { ...newUser, gradeLevel: e.target.value },
                  )
                }
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold">Metode Aktivasi Privasi *</label>
            <select
              value={newUser.onboardingMode}
              onChange={(e) =>
                setNewUser({
                  ...newUser,
                  onboardingMode: e.target.value as 'INVITE_LINK' | 'TEMP_PASSWORD',
                })
              }
              className={inputCls}
            >
              <option value="INVITE_LINK">
                Tautan Aktivasi Sekali Pakai — Direkomendasikan (Admin tidak tahu sandi)
              </option>
              <option value="TEMP_PASSWORD">
                Sandi Sementara Wajib Ganti — Untuk siswa tanpa email/browser
              </option>
            </select>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="clay-btn-secondary px-4 py-2.5 text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={busy} className="clay-btn-primary px-4 py-2.5 text-xs">
              Buat Akun
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk Create Modal */}
      <Modal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Import Massal Akun Guru & Siswa"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleBulkCreate} className="space-y-3.5">
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Masukkan satu akun per baris dengan format:{' '}
            <code className="font-mono font-bold">Nama Lengkap, email, TEACHER/STUDENT, Mapel/Kelas</code>
          </p>
          <div>
            <label className="block text-xs font-bold">Metode Aktivasi Massal</label>
            <select
              value={bulkMode}
              onChange={(e) => setBulkMode(e.target.value as 'INVITE_LINK' | 'TEMP_PASSWORD')}
              className={inputCls}
            >
              <option value="INVITE_LINK">
                Tautan Aktivasi Sekali Pakai (Direkomendasikan — Privat)
              </option>
              <option value="TEMP_PASSWORD">
                Sandi Sementara Wajib Ganti saat Login Pertama
              </option>
            </select>
          </div>
          <textarea
            rows={6}
            required
            placeholder={
              'Ani Kusuma, ani.guru@sekolah.sch.id, TEACHER, Matematika\nRaka Pratama, raka.siswa@sekolah.sch.id, STUDENT, XI IPA 2'
            }
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            className="clay-inset w-full p-3.5 font-mono text-xs"
          />
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setBulkOpen(false)}
              className="clay-btn-secondary px-4 py-2.5 text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={busy} className="clay-btn-primary px-4 py-2.5 text-xs">
              Proses Import Akun
            </button>
          </div>
        </form>
      </Modal>

      {/* Privacy-First Reset Choice Modal */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Pemulihan Sandi: ${resetTarget?.profile?.fullName || resetTarget?.email || ''}`}
      >
        <div className="space-y-3.5">
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Demi privasi pengguna (UU PDP & OWASP), admin tidak dapat mengetikkan sandi permanen
            untuk pengguna. Pilih metode pemulihan di bawah:
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExecutePasswordReset('RESET_LINK')}
            className="clay-card flex w-full items-start gap-3 p-4 text-left hover:border-sky-400"
          >
            <span className="clay-icon-box flex h-10 w-10 shrink-0 items-center justify-center">
              <Link2 className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                Tautan Reset Sekali Pakai — 30 Menit (Direkomendasikan)
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                Pengguna membuka tautan dan menentukan sendiri kata sandi barunya. Admin tidak
                pernah melihat sandi tersebut.
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExecutePasswordReset('TEMP_PASSWORD')}
            className="clay-card flex w-full items-start gap-3 p-4 text-left hover:border-amber-400"
          >
            <span className="clay-icon-box flex h-10 w-10 shrink-0 items-center justify-center text-amber-600">
              <KeyRound className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                Sandi Sementara Acak — Wajib Ganti Saat Login (Offline Fallback)
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                Khusus siswa tanpa akses email/browser. Sistem akan mengunci akses aplikasi hingga
                siswa menggantinya menjadi sandi pribadi.
              </p>
            </div>
          </button>
        </div>
      </Modal>

      {/* Output Modal (Invite Links or Mandatory-Change Temp Passwords) */}
      <Modal
        open={Boolean(outputModal)}
        onClose={() => setOutputModal(null)}
        title="Informasi Aktivasi / Pemulihan (Sekali Tampil)"
        maxWidthClass="max-w-xl"
      >
        {outputModal && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Informasi berikut hanya tampil <strong>satu kali</strong>. Kirimkan secara privat
              hanya kepada pemilik akun yang bersangkutan.
            </p>
            <div className="max-h-72 space-y-2.5 overflow-y-auto">
              {outputModal.map((item) => (
                <div key={item.email} className="clay-inset space-y-1.5 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {item.fullName || item.email}
                      </p>
                      <p className="text-slate-500">{item.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const text = item.url || item.temporaryPassword || '';
                        void navigator.clipboard.writeText(text);
                        showToast({ message: `Disalin untuk ${item.email}`, variant: 'info' });
                      }}
                      className="clay-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px]"
                    >
                      <Copy className="h-3 w-3" />
                      Salin
                    </button>
                  </div>
                  {item.url ? (
                    <p className="break-all font-mono text-[11px] text-sky-700 dark:text-sky-300">
                      {item.url}
                    </p>
                  ) : (
                    <p className="font-mono font-extrabold text-amber-700 dark:text-amber-300">
                      Sandi Sementara (Wajib Ganti): {item.temporaryPassword}
                    </p>
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const allText = outputModal
                    .map(
                      (a) =>
                        `${a.email} | ${a.url ? `Tautan Aktivasi: ${a.url}` : `Sandi Sementara (Wajib Ganti): ${a.temporaryPassword}`}`,
                    )
                    .join('\n');
                  void navigator.clipboard.writeText(allText);
                  showToast({ message: 'Seluruh data disalin ke clipboard.', variant: 'info' });
                }}
                className="clay-btn-secondary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs"
              >
                <Copy className="h-3.5 w-3.5" />
                Salin Semua
              </button>
              <button
                type="button"
                onClick={() => setOutputModal(null)}
                className="clay-btn-primary px-4 py-2.5 text-xs"
              >
                Selesai
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Create Classroom Modal (Waka Kurikulum / School Admin) */}
      <Modal
        open={createClassroomOpen}
        onClose={() => setCreateClassroomOpen(false)}
        title="Buat Kelas & Tugaskan Guru Pengampu"
      >
        <form onSubmit={handleCreateClassroom} className="space-y-4">
          <div>
            <label className="block text-xs font-bold">Nama Kelas</label>
            <input
              type="text"
              required
              placeholder="Contoh: Biologi XI IPA 1"
              value={newClassroom.name}
              onChange={(e) => setNewClassroom({ ...newClassroom, name: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold">Mata Pelajaran</label>
              <input
                type="text"
                required
                placeholder="Contoh: Biologi"
                value={newClassroom.subject}
                onChange={(e) => setNewClassroom({ ...newClassroom, subject: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-bold">Tingkat / Rombel</label>
              <input
                type="text"
                placeholder="Contoh: Kelas XI IPA 1"
                value={newClassroom.gradeLevel}
                onChange={(e) => setNewClassroom({ ...newClassroom, gradeLevel: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold">Guru Pengampu</label>
            <select
              required
              value={newClassroom.teacherId}
              onChange={(e) => setNewClassroom({ ...newClassroom, teacherId: e.target.value })}
              className={inputCls}
            >
              <option value="">-- Pilih Guru Pengampu --</option>
              {allTeachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.profile?.fullName || t.email}
                  {t.profile?.subjectSpecialty ? ` (${t.profile.subjectSpecialty})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreateClassroomOpen(false)}
              className="clay-btn-secondary px-4 py-2.5 text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="clay-btn-primary px-5 py-2.5 text-xs disabled:opacity-60"
            >
              Buat Kelas
            </button>
          </div>
        </form>
      </Modal>

      {/* Manage Classroom Students Modal */}
      <Modal
        open={Boolean(rosterTarget)}
        onClose={() => setRosterTarget(null)}
        title={`Kelola Siswa — ${rosterTarget?.name || ''}`}
      >
        {rosterTarget && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Guru Pengampu:{' '}
              <strong>
                {rosterTarget.teacher.profile?.fullName || rosterTarget.teacher.email}
              </strong>{' '}
              • {rosterTarget.subject}
            </p>

            <div className="flex gap-2">
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="clay-inset flex-1 px-3 py-2 text-xs"
              >
                <option value="">-- Pilih siswa untuk ditempatkan --</option>
                {allStudents
                  .filter((st) => !rosterMembers.some((m) => m.studentId === st.id))
                  .map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.profile?.fullName || st.email}
                      {st.profile?.gradeLevel ? ` (${st.profile.gradeLevel})` : ''}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                disabled={busy || !selectedStudentId}
                onClick={() => void handleAddStudentToClassroom()}
                className="clay-btn-primary px-4 py-2 text-xs disabled:opacity-50"
              >
                Tambah
              </button>
            </div>

            <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-100 dark:divide-slate-800 dark:border-slate-800">
              {rosterLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-sky-600" />
                </div>
              ) : rosterMembers.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-slate-500">
                  Belum ada siswa ditempatkan di kelas ini.
                </p>
              ) : (
                rosterMembers.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between px-4 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {m.student.profile?.fullName || m.student.email}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {m.student.email}
                        {m.student.profile?.gradeLevel ? ` • ${m.student.profile.gradeLevel}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRemoveStudentFromClassroom(m.studentId)}
                      title="Keluarkan dari kelas"
                      className="clay-btn-secondary flex h-8 w-8 items-center justify-center !rounded-xl p-0"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setRosterTarget(null)}
                className="clay-btn-secondary px-4 py-2 text-xs"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Classroom Confirmation */}
      <ConfirmModal
        open={Boolean(deleteClassroomTarget)}
        onClose={() => setDeleteClassroomTarget(null)}
        onConfirm={() => void handleDeleteClassroom()}
        loading={busy}
        danger
        title="Hapus Kelas?"
        description={`Kelas "${deleteClassroomTarget?.name || ''}" akan dihapus dari daftar aktif guru dan siswa. Riwayat nilai tetap tersimpan aman di sistem.`}
        confirmLabel="Ya, Hapus Kelas"
      />

      {/* Delete User Confirmation */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteUser()}
        loading={busy}
        danger
        title="Hapus Akun dari Sekolah?"
        description={`Akun ${deleteTarget?.profile?.fullName || deleteTarget?.email || ''} akan dinonaktifkan dan dihapus dari daftar sekolah Anda.`}
        confirmLabel="Ya, Hapus Akun"
      />
    </AdminShell>
  );
}
