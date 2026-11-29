'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Ban,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { AdminShell } from '@/components/admin-shell';
import { ConfirmModal, Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import {
  apiRequest,
  ApiError,
  SchoolLevel,
  SchoolStatus,
  UserStatus,
} from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

interface OverviewData {
  metrics: {
    totalSchools: number;
    pendingSchools: number;
    activeSchools: number;
    suspendedSchools: number;
    totalUsers: number;
    totalSchoolAdmins: number;
    totalTeachers: number;
    totalStudents: number;
    totalClassrooms: number;
    totalDocuments: number;
    totalContents: number;
  };
  recentAuditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    createdAt: string;
    actor?: { email: string; role: string; profile?: { fullName?: string } | null } | null;
  }>;
}

interface AdminSchoolRow {
  id: string;
  name: string;
  schoolCode: string;
  npsn: string | null;
  level: SchoolLevel;
  city: string | null;
  province: string | null;
  contactEmail: string;
  contactPhone: string | null;
  status: SchoolStatus;
  rejectionReason: string | null;
  maxTeachers: number;
  maxStudents: number;
  aiDailyQuotaLimit: number;
  dpaAcceptedAt: string | null;
  parentalConsentConfirmed: boolean;
  createdAt: string;
  stats: {
    teacherCount: number;
    studentCount: number;
    schoolAdminCount: number;
    classroomCount: number;
  };
  schoolAdmins: Array<{
    id: string;
    email: string;
    fullName: string;
    status: string;
    mustChangePassword?: boolean;
  }>;
}

interface GovernanceAdminRow {
  id: string;
  email: string;
  role: 'ADMIN' | 'SCHOOL_ADMIN';
  status: UserStatus;
  schoolId: string | null;
  mustChangePassword?: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  school?: { id: string; name: string; schoolCode: string } | null;
  profile?: {
    fullName?: string;
  } | null;
}

function SchoolStatusBadge({ status }: { status: SchoolStatus }) {
  const map: Record<SchoolStatus, { label: string; cls: string }> = {
    ACTIVE: {
      label: 'Aktif',
      cls: 'bg-emerald-100/90 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    },
    PENDING_APPROVAL: {
      label: 'Menunggu Persetujuan',
      cls: 'bg-amber-100/90 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    },
    SUSPENDED: {
      label: 'Ditangguhkan',
      cls: 'bg-rose-100/90 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
    },
    REJECTED: {
      label: 'Ditolak',
      cls: 'bg-slate-200/90 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    },
  };
  const cfg = map[status];
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

function UserStatusBadge({ status }: { status: UserStatus }) {
  const map: Record<UserStatus, { label: string; cls: string }> = {
    ACTIVE: {
      label: 'Aktif',
      cls: 'bg-emerald-100/90 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    },
    SUSPENDED: {
      label: 'Nonaktif',
      cls: 'bg-rose-100/90 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
    },
    PENDING_VERIFICATION: {
      label: 'Menunggu',
      cls: 'bg-amber-100/90 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    },
  };
  const cfg = map[status];
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export default function PlatformAdminPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'overview' | 'schools' | 'users'>('overview');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [schools, setSchools] = useState<AdminSchoolRow[]>([]);
  const [users, setUsers] = useState<GovernanceAdminRow[]>([]);

  const [schoolSearch, setSchoolSearch] = useState('');
  const [schoolStatusFilter, setSchoolStatusFilter] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userSchoolFilter, setUserSchoolFilter] = useState('');

  const [rejectTarget, setRejectTarget] = useState<AdminSchoolRow | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [editSchoolTarget, setEditSchoolTarget] = useState<AdminSchoolRow | null>(null);
  const [createSchoolOpen, setCreateSchoolOpen] = useState(false);
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [deleteUserTarget, setDeleteUserTarget] = useState<GovernanceAdminRow | null>(null);
  const [recoveryLinkModal, setRecoveryLinkModal] = useState<{
    title: string;
    email: string;
    url: string;
    expiresMinutes: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const [newSchoolForm, setNewSchoolForm] = useState({
    schoolName: '',
    npsn: '',
    level: 'SMA' as SchoolLevel,
    city: '',
    province: '',
    maxTeachers: 50,
    maxStudents: 1000,
    aiDailyQuotaLimit: 50,
    adminFullName: '',
    adminEmail: '',
  });

  const [newUserForm, setNewUserForm] = useState({
    fullName: '',
    email: '',
    role: 'SCHOOL_ADMIN' as 'ADMIN' | 'SCHOOL_ADMIN',
    schoolId: '',
  });

  const [editSchoolForm, setEditSchoolForm] = useState({
    name: '',
    maxTeachers: 50,
    maxStudents: 1000,
    aiDailyQuotaLimit: 50,
  });

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/login');
    } else if (user.role === 'SCHOOL_ADMIN') {
      router.replace('/school');
    } else if (user.role !== 'ADMIN') {
      router.replace('/login');
    }
  }, [user, authLoading, router]);

  const fetchAll = useCallback(async () => {
    if (!user || user.role !== 'ADMIN' || user.mustChangePassword) return;
    setLoading(true);
    try {
      const schoolQs = new URLSearchParams({ limit: '100' });
      if (schoolSearch.trim()) schoolQs.set('q', schoolSearch.trim());
      if (schoolStatusFilter) schoolQs.set('status', schoolStatusFilter);

      const userQs = new URLSearchParams({ limit: '100' });
      if (userSearch.trim()) userQs.set('q', userSearch.trim());
      if (userRoleFilter) userQs.set('role', userRoleFilter);
      if (userSchoolFilter) userQs.set('schoolId', userSchoolFilter);

      const [ovRes, schRes, usrRes] = await Promise.all([
        apiRequest<OverviewData>('/admin/overview'),
        apiRequest<AdminSchoolRow[]>(`/admin/schools?${schoolQs.toString()}`),
        apiRequest<GovernanceAdminRow[]>(`/admin/users?${userQs.toString()}`),
      ]);
      setOverview(ovRes.data);
      setSchools(schRes.data);
      setUsers(usrRes.data);
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal memuat data konsol admin.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [user, schoolSearch, schoolStatusFilter, userSearch, userRoleFilter, userSchoolFilter, showToast]);

  useEffect(() => {
    if (user?.role === 'ADMIN' && !user.mustChangePassword) {
      void fetchAll();
    }
  }, [user, fetchAll]);

  const handleApproveSchool = async (school: AdminSchoolRow) => {
    setBusy(true);
    try {
      await apiRequest(`/admin/schools/${school.id}/approve`, { method: 'POST' });
      showToast({
        title: 'Sekolah disetujui',
        message: `${school.name} dan akun Super Admin Sekolahnya sekarang aktif.`,
        variant: 'success',
      });
      await fetchAll();
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal menyetujui sekolah.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRejectSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/admin/schools/${rejectTarget.id}/reject`, {
        method: 'POST',
        body: { reason: rejectReason.trim() },
      });
      setRejectTarget(null);
      setRejectReason('');
      showToast({ message: 'Pengajuan sekolah telah ditolak.', variant: 'info' });
      await fetchAll();
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal menolak sekolah.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSchoolSuspend = async (school: AdminSchoolRow) => {
    const nextStatus = school.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    setBusy(true);
    try {
      await apiRequest(`/admin/schools/${school.id}`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      showToast({
        message:
          nextStatus === 'SUSPENDED'
            ? `${school.name} ditangguhkan.`
            : `${school.name} diaktifkan kembali.`,
        variant: nextStatus === 'SUSPENDED' ? 'warning' : 'success',
      });
      await fetchAll();
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal memperbarui status sekolah.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSchoolQuota = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSchoolTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/admin/schools/${editSchoolTarget.id}`, {
        method: 'PATCH',
        body: {
          name: editSchoolForm.name.trim(),
          maxTeachers: Number(editSchoolForm.maxTeachers),
          maxStudents: Number(editSchoolForm.maxStudents),
          aiDailyQuotaLimit: Number(editSchoolForm.aiDailyQuotaLimit),
        },
      });
      setEditSchoolTarget(null);
      showToast({ message: 'Pengaturan sekolah berhasil diperbarui.', variant: 'success' });
      await fetchAll();
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal menyimpan pengaturan sekolah.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest<{
        adminUser: { email: string };
        inviteUrl: string;
        expiresMinutes: number;
      }>('/admin/schools', {
        method: 'POST',
        body: {
          ...newSchoolForm,
          npsn: newSchoolForm.npsn.trim() || undefined,
          province: newSchoolForm.province.trim() || undefined,
          maxTeachers: Number(newSchoolForm.maxTeachers),
          maxStudents: Number(newSchoolForm.maxStudents),
          aiDailyQuotaLimit: Number(newSchoolForm.aiDailyQuotaLimit),
        },
      });
      setCreateSchoolOpen(false);
      setNewSchoolForm({
        schoolName: '',
        npsn: '',
        level: 'SMA',
        city: '',
        province: '',
        maxTeachers: 50,
        maxStudents: 1000,
        aiDailyQuotaLimit: 50,
        adminFullName: '',
        adminEmail: '',
      });
      setRecoveryLinkModal({
        title: 'Tautan Aktivasi Super Admin Sekolah (Sekali Pakai)',
        email: res.data.adminUser.email,
        url: res.data.inviteUrl,
        expiresMinutes: res.data.expiresMinutes,
      });
      showToast({
        title: 'Sekolah dibuat',
        message: 'Kirim tautan aktivasi agar Super Admin Sekolah membuat sandi pribadinya sendiri.',
        variant: 'success',
      });
      await fetchAll();
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal menambahkan sekolah.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateGovernanceAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest<{
        user: { email: string };
        inviteUrl: string;
        expiresMinutes: number;
      }>('/admin/users', {
        method: 'POST',
        body: {
          fullName: newUserForm.fullName.trim(),
          email: newUserForm.email.trim().toLowerCase(),
          role: newUserForm.role,
          schoolId: newUserForm.role === 'ADMIN' ? null : newUserForm.schoolId || null,
        },
      });
      setCreateUserOpen(false);
      setNewUserForm({
        fullName: '',
        email: '',
        role: 'SCHOOL_ADMIN',
        schoolId: schools[0]?.id || '',
      });
      setRecoveryLinkModal({
        title: 'Tautan Aktivasi Akun Admin (Sekali Pakai)',
        email: res.data.user.email,
        url: res.data.inviteUrl,
        expiresMinutes: res.data.expiresMinutes,
      });
      showToast({
        message: 'Akun dibuat. Kirim tautan aktivasi sekali pakai ke pengguna.',
        variant: 'success',
      });
      await fetchAll();
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal membuat akun admin.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleUserStatus = async (row: GovernanceAdminRow) => {
    const nextStatus = row.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    setBusy(true);
    try {
      await apiRequest(`/admin/users/${row.id}`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      showToast({
        message:
          nextStatus === 'SUSPENDED'
            ? `Akun ${row.email} dinonaktifkan.`
            : `Akun ${row.email} diaktifkan kembali.`,
        variant: nextStatus === 'SUSPENDED' ? 'warning' : 'success',
      });
      await fetchAll();
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal mengubah status akun.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleIssueRecoveryLink = async (row: GovernanceAdminRow) => {
    setBusy(true);
    try {
      const res = await apiRequest<{
        email: string;
        recoveryUrl: string;
        expiresMinutes: number;
      }>(`/admin/users/${row.id}/recovery-link`, { method: 'POST' });
      setRecoveryLinkModal({
        title: 'Tautan Pemulihan Kata Sandi (30 Menit)',
        email: res.data.email,
        url: res.data.recoveryUrl,
        expiresMinutes: res.data.expiresMinutes,
      });
      showToast({
        title: 'Tautan pemulihan dibuat',
        message: 'Sesi lama dicabut. Pemilik akun akan mengatur sandi pribadinya sendiri.',
        variant: 'success',
      });
    } catch (err) {
      showToast({
        message: err instanceof ApiError ? err.message : 'Gagal menerbitkan tautan pemulihan.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteUserTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/admin/users/${deleteUserTarget.id}`, { method: 'DELETE' });
      setDeleteUserTarget(null);
      showToast({ message: 'Akun admin dihapus.', variant: 'info' });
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

  if (authLoading || !user || user.role !== 'ADMIN') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F0F5FA] dark:bg-[#090F1D]">
        <Loader2 className="h-6 w-6 animate-spin text-sky-600 dark:text-sky-400" />
      </div>
    );
  }

  const pendingSchools = schools.filter((s) => s.status === 'PENDING_APPROVAL');
  const m = overview?.metrics;
  const inputCls = 'clay-inset mt-1.5 w-full px-3.5 py-2.5 text-sm';

  return (
    <AdminShell
      roleLabel="Platform Admin"
      scopeTitle="Prosesor Data • Multi-Sekolah"
      activeTab={tab}
      onSelectTab={(id) => setTab(id as 'overview' | 'schools' | 'users')}
      navItems={[
        { id: 'overview', label: 'Ringkasan Platform', icon: LayoutDashboard },
        {
          id: 'schools',
          label: 'Kelola Sekolah',
          icon: Building2,
          badge: m?.pendingSchools || 0,
        },
        { id: 'users', label: 'Admin Sekolah & Platform', icon: ShieldCheck },
      ]}
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
            {tab === 'overview'
              ? 'Ringkasan Platform EduForge AI'
              : tab === 'schools'
                ? 'Manajemen Sekolah & Persetujuan'
                : 'Akun Admin Platform & Super Admin Sekolah'}
          </h1>
          <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            Isolasi privasi UU PDP aktif: Platform Admin hanya mengelola tenant sekolah & admin
            lembaga, tanpa akses ke data pribadi atau sandi Guru & Siswa.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void fetchAll()}
            disabled={loading}
            className="clay-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
          {tab === 'schools' && (
            <button
              type="button"
              onClick={() => setCreateSchoolOpen(true)}
              className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs"
            >
              <Plus className="h-4 w-4" />
              Tambah Sekolah
            </button>
          )}
          {tab === 'users' && (
            <button
              type="button"
              onClick={() => {
                setNewUserForm((f) => ({ ...f, schoolId: f.schoolId || schools[0]?.id || '' }));
                setCreateUserOpen(true);
              }}
              className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs"
            >
              <Plus className="h-4 w-4" />
              Undang Admin
            </button>
          )}
        </div>
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="clay-surface flex items-start gap-3.5 border-l-4 border-l-sky-500 p-5">
            <span className="clay-icon-box flex h-10 w-10 shrink-0 items-center justify-center">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                Mode Kepatuhan UU PDP Aktif (Pemisahan Pengendali vs Prosesor Data)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Statistik guru dan siswa di bawah hanya ditampilkan secara <strong>agregat anonim</strong>.
                Pemilik platform tidak dapat melihat daftar PII siswa/guru maupun menetapkan kata
                sandi pengguna secara langsung. Pemulihan akun Super Admin Sekolah hanya melalui
                tautan sekali pakai berbatas waktu.
              </p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="clay-card p-6">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Total Sekolah
                </p>
                <span className="clay-icon-box flex h-10 w-10 items-center justify-center">
                  <Building2 className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 tabular-nums text-3xl font-extrabold text-slate-900 dark:text-white">
                {m?.totalSchools ?? 0}
              </p>
              <p className="mt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {m?.activeSchools ?? 0} aktif • {m?.pendingSchools ?? 0} menunggu
              </p>
            </div>
            <div className="clay-card p-6">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Super Admin Sekolah
                </p>
                <span className="clay-icon-box flex h-10 w-10 items-center justify-center">
                  <Users className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 tabular-nums text-3xl font-extrabold text-slate-900 dark:text-white">
                {m?.totalSchoolAdmins ?? 0}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                Pengendali Data per lembaga
              </p>
            </div>
            <div className="clay-card p-6">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Agregat Guru & Siswa
                </p>
                <span className="clay-icon-box flex h-10 w-10 items-center justify-center">
                  <GraduationCap className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 tabular-nums text-3xl font-extrabold text-slate-900 dark:text-white">
                {(m?.totalTeachers ?? 0) + (m?.totalStudents ?? 0)}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                {m?.totalTeachers ?? 0} Guru • {m?.totalStudents ?? 0} Siswa (anonim)
              </p>
            </div>
            <div className="clay-card p-6">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Konten AI & Kelas
                </p>
                <span className="clay-icon-box flex h-10 w-10 items-center justify-center">
                  <BookOpen className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 tabular-nums text-3xl font-extrabold text-slate-900 dark:text-white">
                {m?.totalContents ?? 0}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                {m?.totalClassrooms ?? 0} kelas • {m?.totalDocuments ?? 0} modul ajar
              </p>
            </div>
          </div>

          {/* Pending Approval Queue */}
          <div className="clay-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800/80">
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 text-amber-500" />
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Antrean Persetujuan Sekolah ({pendingSchools.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setTab('schools')}
                className="text-xs font-bold text-sky-600 hover:underline dark:text-sky-400"
              >
                Lihat Semua Sekolah
              </button>
            </div>

            {pendingSchools.length === 0 ? (
              <p className="px-6 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Tidak ada pengajuan sekolah yang menunggu persetujuan saat ini.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {pendingSchools.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {s.name}{' '}
                        <span className="ml-1 font-mono text-xs text-sky-600 dark:text-sky-400">
                          ({s.schoolCode})
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {s.level} • {s.city || '-'} • Calon Super Admin: {s.contactEmail} •{' '}
                        {s.dpaAcceptedAt ? 'DPA & UU PDP Disetujui' : 'DPA belum tercatat'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleApproveSchool(s)}
                        className="clay-btn-success inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Setujui
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setRejectTarget(s)}
                        className="clay-btn-danger inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Tolak
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Audit Logs */}
          <div className="clay-surface overflow-hidden">
            <div className="border-b border-slate-100 px-6 py-4 dark:border-slate-800/80">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Log Audit Tata Kelola Platform
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-sky-50/50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  <tr>
                    <th className="px-6 py-3.5 font-bold">Aksi</th>
                    <th className="px-6 py-3.5 font-bold">Entitas</th>
                    <th className="px-6 py-3.5 font-bold">Aktor</th>
                    <th className="px-6 py-3.5 font-bold">Waktu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {(overview?.recentAuditLogs || []).map((log) => (
                    <tr key={log.id} className="hover:bg-sky-50/40 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3.5 font-mono font-bold text-slate-800 dark:text-slate-200">
                        {log.action}
                      </td>
                      <td className="px-6 py-3.5 text-slate-600 dark:text-slate-400">
                        {log.entityType}
                      </td>
                      <td className="px-6 py-3.5 text-slate-600 dark:text-slate-400">
                        {log.actor?.email || 'Sistem'}
                      </td>
                      <td className="px-6 py-3.5 tabular-nums text-slate-500">
                        {new Date(log.createdAt).toLocaleString('id-ID')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SCHOOLS TAB */}
      {tab === 'schools' && (
        <div className="space-y-5">
          <div className="clay-surface flex flex-wrap items-center gap-3 p-4">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama sekolah, kode, NPSN, atau kota..."
                value={schoolSearch}
                onChange={(e) => setSchoolSearch(e.target.value)}
                className="clay-inset w-full py-2.5 pl-10 pr-4 text-sm"
              />
            </div>
            <select
              value={schoolStatusFilter}
              onChange={(e) => setSchoolStatusFilter(e.target.value)}
              className="clay-inset px-4 py-2.5 text-sm"
            >
              <option value="">Semua Status</option>
              <option value="PENDING_APPROVAL">Menunggu Persetujuan</option>
              <option value="ACTIVE">Aktif</option>
              <option value="SUSPENDED">Ditangguhkan</option>
              <option value="REJECTED">Ditolak</option>
            </select>
          </div>

          <div className="clay-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-sky-50/50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  <tr>
                    <th className="px-5 py-3.5 font-bold">Sekolah</th>
                    <th className="px-5 py-3.5 font-bold">Kode & DPA</th>
                    <th className="px-5 py-3.5 font-bold">Super Admin</th>
                    <th className="px-5 py-3.5 font-bold">Kuota Terpakai</th>
                    <th className="px-5 py-3.5 font-bold">Status</th>
                    <th className="px-5 py-3.5 text-right font-bold">Kontrol</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {schools.map((s) => (
                    <tr key={s.id} className="hover:bg-sky-50/40 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-4">
                        <p className="font-bold text-slate-900 dark:text-white">{s.name}</p>
                        <p className="text-xs text-slate-500">
                          {s.level} • {s.city || '-'} {s.npsn ? `• NPSN ${s.npsn}` : ''}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                          {s.schoolCode}
                        </p>
                        <span
                          className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            s.dpaAcceptedAt
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {s.dpaAcceptedAt ? 'DPA UU PDP Valid' : 'Seed / Internal'}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs">
                        {s.schoolAdmins.length > 0 ? (
                          s.schoolAdmins.map((a) => (
                            <div key={a.id}>
                              <p className="font-bold text-slate-800 dark:text-slate-200">
                                {a.fullName || a.email}
                              </p>
                              <p className="text-slate-500">{a.email}</p>
                            </div>
                          ))
                        ) : (
                          <span className="text-slate-400">{s.contactEmail}</span>
                        )}
                      </td>
                      <td className="px-5 py-4 tabular-nums text-xs text-slate-600 dark:text-slate-300">
                        <p>
                          Guru: <strong>{s.stats.teacherCount}</strong>/{s.maxTeachers}
                        </p>
                        <p>
                          Siswa: <strong>{s.stats.studentCount}</strong>/{s.maxStudents}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <SchoolStatusBadge status={s.status} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          {s.status === 'PENDING_APPROVAL' && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleApproveSchool(s)}
                                className="clay-btn-success inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Setujui
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setRejectTarget(s)}
                                className="clay-btn-danger inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Tolak
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditSchoolTarget(s);
                              setEditSchoolForm({
                                name: s.name,
                                maxTeachers: s.maxTeachers,
                                maxStudents: s.maxStudents,
                                aiDailyQuotaLimit: s.aiDailyQuotaLimit,
                              });
                            }}
                            title="Atur Kuota"
                            className="clay-btn-secondary flex h-9 w-9 items-center justify-center !rounded-xl p-0"
                          >
                            <SlidersHorizontal className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                          </button>
                          {(s.status === 'ACTIVE' || s.status === 'SUSPENDED') && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleToggleSchoolSuspend(s)}
                              title={s.status === 'SUSPENDED' ? 'Aktifkan' : 'Tangguhkan'}
                              className="clay-btn-secondary flex h-9 w-9 items-center justify-center !rounded-xl p-0"
                            >
                              {s.status === 'SUSPENDED' ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                              ) : (
                                <Ban className="h-4 w-4 text-amber-600" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {schools.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500">
                        Tidak ada sekolah yang cocok dengan filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* GOVERNANCE ADMINS TAB (ADMIN & SCHOOL_ADMIN ONLY) */}
      {tab === 'users' && (
        <div className="space-y-5">
          <div className="clay-inset flex items-start gap-3 p-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
            <span>
              Demi kepatuhan <strong>UU PDP (Pasal 16, 25, 39)</strong>, daftar ini hanya
              menampilkan akun <strong>Platform Admin</strong> dan{' '}
              <strong>Super Admin Sekolah</strong>. Akun Guru dan Siswa terisolasi secara penuh di
              panel masing-masing sekolah. Pemulihan sandi hanya menerbitkan{' '}
              <strong>tautan sekali pakai 30 menit</strong> (admin tidak pernah melihat sandi baru
              pengguna).
            </span>
          </div>

          <div className="clay-surface flex flex-wrap items-center gap-3 p-4">
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama, email admin, atau sekolah..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="clay-inset w-full py-2.5 pl-10 pr-4 text-sm"
              />
            </div>
            <select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              className="clay-inset px-4 py-2.5 text-sm"
            >
              <option value="">Semua Peran Admin</option>
              <option value="SCHOOL_ADMIN">Super Admin Sekolah</option>
              <option value="ADMIN">Platform Admin</option>
            </select>
            <select
              value={userSchoolFilter}
              onChange={(e) => setUserSchoolFilter(e.target.value)}
              className="clay-inset px-4 py-2.5 text-sm"
            >
              <option value="">Semua Sekolah</option>
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="clay-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-sky-50/50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  <tr>
                    <th className="px-5 py-3.5 font-bold">Nama & Email</th>
                    <th className="px-5 py-3.5 font-bold">Peran</th>
                    <th className="px-5 py-3.5 font-bold">Sekolah</th>
                    <th className="px-5 py-3.5 font-bold">Status & Sandi</th>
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
                          {u.role === 'ADMIN' ? 'Platform Admin' : 'Super Admin Sekolah'}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-600 dark:text-slate-300">
                        {u.school ? (
                          <div>
                            <p className="font-bold">{u.school.name}</p>
                            <p className="font-mono text-[11px] text-sky-600 dark:text-sky-400">
                              {u.school.schoolCode}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400">Platform Global</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-col items-start gap-1">
                          <UserStatusBadge status={u.status} />
                          {u.mustChangePassword && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                              Menunggu Aktivasi Sandi
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleIssueRecoveryLink(u)}
                            title="Terbitkan Tautan Pemulihan Sekali Pakai (30 Menit)"
                            className="clay-btn-secondary flex h-9 w-9 items-center justify-center !rounded-xl p-0"
                          >
                            <Link2 className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                          </button>
                          {u.id !== user.id && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleToggleUserStatus(u)}
                                title={u.status === 'SUSPENDED' ? 'Aktifkan' : 'Nonaktifkan'}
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
                                onClick={() => setDeleteUserTarget(u)}
                                title="Hapus Akun Admin"
                                className="clay-btn-secondary flex h-9 w-9 items-center justify-center !rounded-xl p-0"
                              >
                                <Trash2 className="h-4 w-4 text-rose-500" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                        Tidak ada akun admin yang cocok.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Reject School Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Tolak Pengajuan: ${rejectTarget?.name || ''}`}
      >
        <form onSubmit={handleRejectSchool} className="space-y-4">
          <div>
            <label className="block text-xs font-bold">Alasan Penolakan *</label>
            <textarea
              required
              minLength={3}
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Contoh: Data NPSN tidak valid atau belum terverifikasi."
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="clay-btn-secondary px-4 py-2.5 text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="clay-btn-danger px-4 py-2.5 text-xs disabled:opacity-60"
            >
              Kirim Penolakan
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit School Quota Modal */}
      <Modal
        open={Boolean(editSchoolTarget)}
        onClose={() => setEditSchoolTarget(null)}
        title={`Atur Kuota: ${editSchoolTarget?.name || ''}`}
      >
        <form onSubmit={handleSaveSchoolQuota} className="space-y-4">
          <div>
            <label className="block text-xs font-bold">Nama Sekolah</label>
            <input
              type="text"
              required
              value={editSchoolForm.name}
              onChange={(e) => setEditSchoolForm({ ...editSchoolForm, name: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold">Maks. Guru</label>
              <input
                type="number"
                min={1}
                value={editSchoolForm.maxTeachers}
                onChange={(e) =>
                  setEditSchoolForm({ ...editSchoolForm, maxTeachers: Number(e.target.value) })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-bold">Maks. Siswa</label>
              <input
                type="number"
                min={1}
                value={editSchoolForm.maxStudents}
                onChange={(e) =>
                  setEditSchoolForm({ ...editSchoolForm, maxStudents: Number(e.target.value) })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-bold">AI / Hari</label>
              <input
                type="number"
                min={1}
                value={editSchoolForm.aiDailyQuotaLimit}
                onChange={(e) =>
                  setEditSchoolForm({
                    ...editSchoolForm,
                    aiDailyQuotaLimit: Number(e.target.value),
                  })
                }
                className={inputCls}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditSchoolTarget(null)}
              className="clay-btn-secondary px-4 py-2.5 text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={busy} className="clay-btn-primary px-4 py-2.5 text-xs">
              Simpan Perubahan
            </button>
          </div>
        </form>
      </Modal>

      {/* Create School Direct Modal (Invite Link Only — Zero Admin Password Knowledge) */}
      <Modal
        open={createSchoolOpen}
        onClose={() => setCreateSchoolOpen(false)}
        title="Tambah Sekolah & Undang Super Admin Sekolah"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreateSchool} className="space-y-3.5">
          <div className="clay-inset p-3 text-xs text-slate-600 dark:text-slate-300">
            Sistem akan menerbitkan <strong>tautan aktivasi sekali pakai (72 jam)</strong> agar
            Super Admin Sekolah membuat kata sandi pribadinya sendiri.
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold">Nama Sekolah *</label>
              <input
                type="text"
                required
                value={newSchoolForm.schoolName}
                onChange={(e) => setNewSchoolForm({ ...newSchoolForm, schoolName: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-bold">Jenjang *</label>
              <select
                value={newSchoolForm.level}
                onChange={(e) =>
                  setNewSchoolForm({ ...newSchoolForm, level: e.target.value as SchoolLevel })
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
            <div>
              <label className="block text-xs font-bold">Kota *</label>
              <input
                type="text"
                required
                value={newSchoolForm.city}
                onChange={(e) => setNewSchoolForm({ ...newSchoolForm, city: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-bold">Nama Super Admin Sekolah *</label>
              <input
                type="text"
                required
                value={newSchoolForm.adminFullName}
                onChange={(e) =>
                  setNewSchoolForm({ ...newSchoolForm, adminFullName: e.target.value })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-bold">Email Super Admin *</label>
              <input
                type="email"
                required
                value={newSchoolForm.adminEmail}
                onChange={(e) => setNewSchoolForm({ ...newSchoolForm, adminEmail: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreateSchoolOpen(false)}
              className="clay-btn-secondary px-4 py-2.5 text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={busy} className="clay-btn-primary px-4 py-2.5 text-xs">
              Buat Sekolah & Tautan Aktivasi
            </button>
          </div>
        </form>
      </Modal>

      {/* Invite Governance Admin Modal */}
      <Modal
        open={createUserOpen}
        onClose={() => setCreateUserOpen(false)}
        title="Undang Admin Platform / Super Admin Sekolah"
      >
        <form onSubmit={handleCreateGovernanceAdmin} className="space-y-3.5">
          <div className="clay-inset p-3 text-xs text-slate-600 dark:text-slate-300">
            Akun Guru & Siswa hanya dapat dibuat melalui panel <strong>Super Admin Sekolah</strong>.
          </div>
          <div>
            <label className="block text-xs font-bold">Nama Lengkap *</label>
            <input
              type="text"
              required
              value={newUserForm.fullName}
              onChange={(e) => setNewUserForm({ ...newUserForm, fullName: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-bold">Email *</label>
            <input
              type="email"
              required
              value={newUserForm.email}
              onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold">Peran *</label>
              <select
                value={newUserForm.role}
                onChange={(e) =>
                  setNewUserForm({
                    ...newUserForm,
                    role: e.target.value as 'ADMIN' | 'SCHOOL_ADMIN',
                  })
                }
                className={inputCls}
              >
                <option value="SCHOOL_ADMIN">Super Admin Sekolah</option>
                <option value="ADMIN">Platform Admin</option>
              </select>
            </div>
            {newUserForm.role === 'SCHOOL_ADMIN' && (
              <div>
                <label className="block text-xs font-bold">Sekolah *</label>
                <select
                  required
                  value={newUserForm.schoolId}
                  onChange={(e) => setNewUserForm({ ...newUserForm, schoolId: e.target.value })}
                  className={inputCls}
                >
                  <option value="">Pilih Sekolah</option>
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreateUserOpen(false)}
              className="clay-btn-secondary px-4 py-2.5 text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={busy} className="clay-btn-primary px-4 py-2.5 text-xs">
              Buat Tautan Aktivasi
            </button>
          </div>
        </form>
      </Modal>

      {/* One-Time Recovery / Invite Link Modal (Zero Plaintext Password!) */}
      <Modal
        open={Boolean(recoveryLinkModal)}
        onClose={() => setRecoveryLinkModal(null)}
        title={recoveryLinkModal?.title || 'Tautan Keamanan Sekali Pakai'}
      >
        {recoveryLinkModal && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Kirimkan tautan sekali pakai ini ke <strong>{recoveryLinkModal.email}</strong> melalui
              saluran resmi. Tautan berlaku <strong>{recoveryLinkModal.expiresMinutes} menit</strong>{' '}
              dan langsung hangus setelah dipakai. Anda tidak akan pernah mengetahui kata sandi baru
              yang dipilih pemilik akun.
            </p>
            <div className="clay-inset space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  <KeyRound className="h-3.5 w-3.5" />
                  Tautan Privat Sekali Pakai
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(recoveryLinkModal.url);
                    showToast({ message: 'Tautan keamanan disalin ke clipboard.', variant: 'info' });
                  }}
                  className="clay-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Salin Tautan
                </button>
              </div>
              <p className="break-all font-mono text-[11px] text-slate-700 dark:text-slate-200">
                {recoveryLinkModal.url}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRecoveryLinkModal(null)}
              className="clay-btn-primary w-full py-2.5 text-xs"
            >
              Selesai
            </button>
          </div>
        )}
      </Modal>

      {/* Delete Governance Admin Confirmation */}
      <ConfirmModal
        open={Boolean(deleteUserTarget)}
        onClose={() => setDeleteUserTarget(null)}
        onConfirm={() => void handleDeleteUser()}
        loading={busy}
        danger
        title="Hapus Akun Admin?"
        description={`Akun ${deleteUserTarget?.email || ''} akan dinonaktifkan dan dihapus permanen dari daftar aktif.`}
        confirmLabel="Ya, Hapus Akun"
      />
    </AdminShell>
  );
}
