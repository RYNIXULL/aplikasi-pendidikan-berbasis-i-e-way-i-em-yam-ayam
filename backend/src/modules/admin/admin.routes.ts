import { Router } from 'express';
import { z } from 'zod';
import { Prisma, SchoolLevel, SchoolStatus, UserRole, UserStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../common/errors';
import { requireAuth, requireRole } from '../../common/middleware/auth';
import { validateBody } from '../../common/middleware/validate';
import { buildPagination, sendSuccess } from '../../common/response';
import {
  generateClassroomJoinCode,
  generateOpaqueToken,
  hashPassword,
} from '../../common/security/crypto';
import { recordAuditLog } from '../../common/services/audit';
import { authService } from '../auth/auth.service';

const INVITE_EXPIRY_MINUTES = 72 * 60; // 72 hours for initial activation
const RECOVERY_EXPIRY_MINUTES = 30; // 30 minutes for password recovery (OWASP/NIST)

const createSchoolDirectSchema = z.object({
  schoolName: z.string().trim().min(3).max(180),
  npsn: z.string().trim().max(32).optional(),
  level: z.nativeEnum(SchoolLevel).default(SchoolLevel.SMA),
  address: z.string().trim().max(300).optional(),
  city: z.string().trim().min(2).max(100),
  province: z.string().trim().max(100).optional(),
  contactPhone: z.string().trim().max(40).optional(),
  maxTeachers: z.number().int().min(1).max(2000).default(50),
  maxStudents: z.number().int().min(1).max(50000).default(1000),
  aiDailyQuotaLimit: z.number().int().min(1).max(5000).default(50),
  adminFullName: z.string().trim().min(2).max(150),
  adminEmail: z.string().trim().toLowerCase().email().max(255),
});

const updateSchoolSchema = z.object({
  name: z.string().trim().min(3).max(180).optional(),
  npsn: z.string().trim().max(32).nullable().optional(),
  level: z.nativeEnum(SchoolLevel).optional(),
  address: z.string().trim().max(300).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  province: z.string().trim().max(100).nullable().optional(),
  contactPhone: z.string().trim().max(40).nullable().optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  maxTeachers: z.number().int().min(1).max(2000).optional(),
  maxStudents: z.number().int().min(1).max(50000).optional(),
  aiDailyQuotaLimit: z.number().int().min(1).max(5000).optional(),
});

const rejectSchoolSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

// Privacy-by-Design (UU PDP): Platform Admin only creates Platform Admin or School Super Admin.
// Teacher & Student accounts belong strictly to the School (Data Controller).
const createGovernanceAdminSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  fullName: z.string().trim().min(2).max(150),
  role: z.enum(['ADMIN', 'SCHOOL_ADMIN']),
  schoolId: z.string().uuid().nullable().optional(),
});

const updateGovernanceAdminSchema = z.object({
  fullName: z.string().trim().min(2).max(150).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  schoolId: z.string().uuid().nullable().optional(),
});

function buildSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
  return `${base || 'sekolah'}-${generateClassroomJoinCode(4).toLowerCase()}`;
}

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole(UserRole.ADMIN));

adminRouter.get('/overview', async (req, res, next) => {
  try {
    const [
      totalSchools,
      pendingSchools,
      activeSchools,
      suspendedSchools,
      totalSchoolAdmins,
      totalTeachers,
      totalStudents,
      totalClassrooms,
      totalDocuments,
      totalContents,
      recentSchools,
      recentAuditLogs,
    ] = await Promise.all([
      prisma.school.count({ where: { deletedAt: null } }),
      prisma.school.count({ where: { status: SchoolStatus.PENDING_APPROVAL, deletedAt: null } }),
      prisma.school.count({ where: { status: SchoolStatus.ACTIVE, deletedAt: null } }),
      prisma.school.count({ where: { status: SchoolStatus.SUSPENDED, deletedAt: null } }),
      prisma.user.count({ where: { role: UserRole.SCHOOL_ADMIN, deletedAt: null } }),
      prisma.user.count({ where: { role: UserRole.TEACHER, deletedAt: null } }),
      prisma.user.count({ where: { role: UserRole.STUDENT, deletedAt: null } }),
      prisma.classroom.count({ where: { deletedAt: null } }),
      prisma.document.count({ where: { deletedAt: null } }),
      prisma.generatedContent.count({ where: { deletedAt: null } }),
      prisma.school.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 6,
        include: {
          _count: { select: { users: { where: { deletedAt: null } }, classrooms: { where: { deletedAt: null } } } },
        },
      }),
      // Platform-level governance audit trail only (never leaks student/teacher PII)
      prisma.auditLog.findMany({
        where: {
          OR: [
            { entityType: 'SCHOOL' },
            { action: { startsWith: 'ADMIN_' } },
          ],
          NOT: {
            action: { startsWith: 'SCHOOL_ADMIN_' },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 15,
        include: {
          actor: { select: { id: true, email: true, role: true, profile: { select: { fullName: true } } } },
        },
      }),
    ]);

    sendSuccess(req, res, {
      metrics: {
        totalSchools,
        pendingSchools,
        activeSchools,
        suspendedSchools,
        totalUsers: totalSchoolAdmins + totalTeachers + totalStudents,
        totalSchoolAdmins,
        totalTeachers,
        totalStudents,
        totalClassrooms,
        totalDocuments,
        totalContents,
      },
      privacyBoundary: {
        platformRole: 'DATA_PROCESSOR',
        schoolRole: 'DATA_CONTROLLER',
        studentPiiAccess: 'RESTRICTED_BY_DESIGN',
      },
      recentSchools,
      recentAuditLogs,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/schools', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const level = typeof req.query.level === 'string' ? req.query.level.trim() : '';

    const where: Prisma.SchoolWhereInput = {
      deletedAt: null,
      ...(status && Object.values(SchoolStatus).includes(status as SchoolStatus)
        ? { status: status as SchoolStatus }
        : {}),
      ...(level && Object.values(SchoolLevel).includes(level as SchoolLevel)
        ? { level: level as SchoolLevel }
        : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { schoolCode: { contains: q, mode: 'insensitive' } },
              { npsn: { contains: q, mode: 'insensitive' } },
              { city: { contains: q, mode: 'insensitive' } },
              { contactEmail: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [schools, total] = await Promise.all([
      prisma.school.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          // Only fetch role/status for counts + School Admin contact details (no Teacher/Student PII)
          users: {
            where: { deletedAt: null },
            select: {
              id: true,
              role: true,
              status: true,
              email: true,
              mustChangePassword: true,
              profile: { select: { fullName: true } },
            },
          },
          _count: {
            select: {
              classrooms: { where: { deletedAt: null } },
            },
          },
        },
      }),
      prisma.school.count({ where }),
    ]);

    const items = schools.map((s) => {
      const teacherCount = s.users.filter((u) => u.role === UserRole.TEACHER).length;
      const studentCount = s.users.filter((u) => u.role === UserRole.STUDENT).length;
      const schoolAdmins = s.users
        .filter((u) => u.role === UserRole.SCHOOL_ADMIN)
        .map((u) => ({
          id: u.id,
          email: u.email,
          status: u.status,
          mustChangePassword: u.mustChangePassword,
          fullName: u.profile?.fullName ?? '',
        }));
      return {
        id: s.id,
        name: s.name,
        slug: s.slug,
        schoolCode: s.schoolCode,
        npsn: s.npsn,
        level: s.level,
        address: s.address,
        city: s.city,
        province: s.province,
        contactEmail: s.contactEmail,
        contactPhone: s.contactPhone,
        status: s.status,
        rejectionReason: s.rejectionReason,
        maxTeachers: s.maxTeachers,
        maxStudents: s.maxStudents,
        aiDailyQuotaLimit: s.aiDailyQuotaLimit,
        privacyPolicyVersion: s.privacyPolicyVersion,
        dpaAcceptedAt: s.dpaAcceptedAt,
        parentalConsentConfirmed: s.parentalConsentConfirmed,
        approvedAt: s.approvedAt,
        createdAt: s.createdAt,
        stats: {
          teacherCount,
          studentCount,
          schoolAdminCount: schoolAdmins.length,
          classroomCount: s._count.classrooms,
        },
        schoolAdmins,
      };
    });

    sendSuccess(req, res, items, 200, buildPagination(page, limit, total));
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/schools',
  validateBody(createSchoolDirectSchema),
  async (req, res, next) => {
    try {
      const existing = await prisma.user.findFirst({
        where: { email: { equals: req.body.adminEmail, mode: 'insensitive' }, deletedAt: null },
        select: { id: true },
      });
      if (existing) {
        throw new AppError(409, 'CONFLICT', 'Email Super Admin Sekolah sudah digunakan.');
      }

      const schoolCode = generateClassroomJoinCode(8);
      const slug = buildSlug(req.body.schoolName);
      // Unusable CSPRNG lock hash: Platform Admin NEVER knows the School Admin's password.
      const lockedHash = await hashPassword(generateOpaqueToken(32));

      const created = await prisma.$transaction(async (tx) => {
        const school = await tx.school.create({
          data: {
            name: req.body.schoolName,
            slug,
            schoolCode,
            npsn: req.body.npsn || null,
            level: req.body.level,
            address: req.body.address || null,
            city: req.body.city,
            province: req.body.province || null,
            contactEmail: req.body.adminEmail,
            contactPhone: req.body.contactPhone || null,
            status: SchoolStatus.ACTIVE,
            maxTeachers: req.body.maxTeachers,
            maxStudents: req.body.maxStudents,
            aiDailyQuotaLimit: req.body.aiDailyQuotaLimit,
            approvedById: req.auth!.userId,
            approvedAt: new Date(),
          },
        });

        const adminUser = await tx.user.create({
          data: {
            schoolId: school.id,
            email: req.body.adminEmail,
            passwordHash: lockedHash,
            role: UserRole.SCHOOL_ADMIN,
            status: UserStatus.ACTIVE,
            mustChangePassword: true,
            profile: {
              create: {
                fullName: req.body.adminFullName,
                displayName: req.body.adminFullName.split(' ')[0],
                institutionName: school.name,
                preferredLocale: 'id',
              },
            },
          },
          select: {
            id: true,
            email: true,
            role: true,
            status: true,
            mustChangePassword: true,
            profile: true,
          },
        });

        return { school, adminUser };
      });

      const invite = await authService.issueOneTimePasswordLink({
        targetUserId: created.adminUser.id,
        targetEmail: created.adminUser.email,
        actorUserId: req.auth!.userId,
        actorLabel: 'Platform Admin EduForge',
        purpose: 'INVITE',
        expiresMinutes: INVITE_EXPIRY_MINUTES,
      });

      await recordAuditLog({
        actorUserId: req.auth!.userId,
        action: 'ADMIN_SCHOOL_CREATED',
        entityType: 'SCHOOL',
        entityId: created.school.id,
        requestId: req.requestId,
        ipAddress: req.ip,
        metadata: { schoolName: created.school.name, onboardingMode: 'INVITE_LINK' },
      });

      sendSuccess(
        req,
        res,
        {
          school: created.school,
          adminUser: created.adminUser,
          inviteUrl: invite.recoveryUrl,
          expiresAt: invite.expiresAt,
          expiresMinutes: invite.expiresMinutes,
        },
        201,
      );
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post('/schools/:schoolId/approve', async (req, res, next) => {
  try {
    const school = await prisma.school.findFirst({
      where: { id: req.params.schoolId, deletedAt: null },
    });
    if (!school) {
      throw new AppError(404, 'NOT_FOUND', 'Sekolah tidak ditemukan.');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const approvedSchool = await tx.school.update({
        where: { id: school.id },
        data: {
          status: SchoolStatus.ACTIVE,
          rejectionReason: null,
          approvedById: req.auth!.userId,
          approvedAt: new Date(),
        },
      });

      await tx.user.updateMany({
        where: {
          schoolId: school.id,
          role: UserRole.SCHOOL_ADMIN,
          status: UserStatus.PENDING_VERIFICATION,
          deletedAt: null,
        },
        data: { status: UserStatus.ACTIVE },
      });

      return approvedSchool;
    });

    await recordAuditLog({
      actorUserId: req.auth!.userId,
      action: 'SCHOOL_APPROVED',
      entityType: 'SCHOOL',
      entityId: school.id,
      requestId: req.requestId,
      ipAddress: req.ip,
      metadata: { schoolName: school.name },
    });

    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/schools/:schoolId/reject',
  validateBody(rejectSchoolSchema),
  async (req, res, next) => {
    try {
      const school = await prisma.school.findFirst({
        where: { id: req.params.schoolId, deletedAt: null },
      });
      if (!school) {
        throw new AppError(404, 'NOT_FOUND', 'Sekolah tidak ditemukan.');
      }

      const updated = await prisma.$transaction(async (tx) => {
        const rejected = await tx.school.update({
          where: { id: school.id },
          data: {
            status: SchoolStatus.REJECTED,
            rejectionReason: req.body.reason,
          },
        });
        await tx.refreshToken.updateMany({
          where: { user: { schoolId: school.id }, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        return rejected;
      });

      await recordAuditLog({
        actorUserId: req.auth!.userId,
        action: 'SCHOOL_REJECTED',
        entityType: 'SCHOOL',
        entityId: school.id,
        requestId: req.requestId,
        ipAddress: req.ip,
        metadata: { reason: req.body.reason },
      });

      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch('/schools/:schoolId', validateBody(updateSchoolSchema), async (req, res, next) => {
  try {
    const school = await prisma.school.findFirst({
      where: { id: req.params.schoolId, deletedAt: null },
    });
    if (!school) {
      throw new AppError(404, 'NOT_FOUND', 'Sekolah tidak ditemukan.');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const nextSchool = await tx.school.update({
        where: { id: school.id },
        data: req.body,
      });
      if (req.body.status === SchoolStatus.SUSPENDED) {
        await tx.refreshToken.updateMany({
          where: { user: { schoolId: school.id }, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return nextSchool;
    });

    await recordAuditLog({
      actorUserId: req.auth!.userId,
      action: 'SCHOOL_UPDATED',
      entityType: 'SCHOOL',
      entityId: school.id,
      requestId: req.requestId,
      ipAddress: req.ip,
      metadata: req.body,
    });

    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

// Privacy-by-Design (UU PDP): Strictly lists Platform Admins & School Super Admins only.
// Platform Admin CANNOT browse individual Teacher or Student accounts across schools.
adminRouter.get('/users', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const role = typeof req.query.role === 'string' ? req.query.role.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const schoolId = typeof req.query.schoolId === 'string' ? req.query.schoolId.trim() : '';

    if (role === UserRole.TEACHER || role === UserRole.STUDENT) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Sesuai prinsip privasi UU PDP, Platform Admin (Prosesor Data) tidak dapat melihat data pribadi Guru atau Siswa. Pengelolaan akun Guru & Siswa merupakan wewenang eksklusif Super Admin Sekolah.',
      );
    }

    const roleFilter: Prisma.EnumUserRoleFilter | UserRole =
      role === UserRole.ADMIN || role === UserRole.SCHOOL_ADMIN
        ? role
        : { in: [UserRole.ADMIN, UserRole.SCHOOL_ADMIN] };

    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      role: roleFilter,
      ...(status && Object.values(UserStatus).includes(status as UserStatus)
        ? { status: status as UserStatus }
        : {}),
      ...(schoolId ? { schoolId } : {}),
      ...(q
        ? {
            OR: [
              { email: { contains: q, mode: 'insensitive' } },
              { profile: { fullName: { contains: q, mode: 'insensitive' } } },
              { school: { name: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          schoolId: true,
          mustChangePassword: true,
          passwordChangedAt: true,
          lastLoginAt: true,
          createdAt: true,
          school: { select: { id: true, name: true, schoolCode: true, status: true } },
          profile: {
            select: {
              fullName: true,
              displayName: true,
              institutionName: true,
            },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    sendSuccess(req, res, users, 200, buildPagination(page, limit, total));
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/users', validateBody(createGovernanceAdminSchema), async (req, res, next) => {
  try {
    const existing = await prisma.user.findFirst({
      where: { email: { equals: req.body.email, mode: 'insensitive' }, deletedAt: null },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(409, 'CONFLICT', 'Email sudah terdaftar.');
    }

    let schoolName: string | null = null;
    if (req.body.role === UserRole.SCHOOL_ADMIN) {
      if (!req.body.schoolId) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Pilih sekolah untuk akun Super Admin Sekolah.');
      }
      const school = await prisma.school.findFirst({
        where: { id: req.body.schoolId, deletedAt: null },
        select: { id: true, name: true },
      });
      if (!school) {
        throw new AppError(404, 'NOT_FOUND', 'Sekolah tujuan tidak ditemukan.');
      }
      schoolName = school.name;
    }

    const lockedHash = await hashPassword(generateOpaqueToken(32));
    const created = await prisma.user.create({
      data: {
        email: req.body.email,
        passwordHash: lockedHash,
        role: req.body.role,
        status: UserStatus.ACTIVE,
        mustChangePassword: true,
        schoolId: req.body.role === UserRole.ADMIN ? null : req.body.schoolId,
        profile: {
          create: {
            fullName: req.body.fullName,
            displayName: req.body.fullName.split(' ')[0],
            institutionName: schoolName ?? 'EduForge AI Platform',
            preferredLocale: 'id',
          },
        },
      },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        schoolId: true,
        mustChangePassword: true,
        createdAt: true,
        school: { select: { id: true, name: true, schoolCode: true } },
        profile: true,
      },
    });

    const invite = await authService.issueOneTimePasswordLink({
      targetUserId: created.id,
      targetEmail: created.email,
      actorUserId: req.auth!.userId,
      actorLabel: 'Platform Admin EduForge',
      purpose: 'INVITE',
      expiresMinutes: INVITE_EXPIRY_MINUTES,
    });

    await recordAuditLog({
      actorUserId: req.auth!.userId,
      action: 'ADMIN_GOVERNANCE_ACCOUNT_CREATED',
      entityType: 'USER',
      entityId: created.id,
      requestId: req.requestId,
      ipAddress: req.ip,
      metadata: { role: created.role, schoolId: created.schoolId, onboardingMode: 'INVITE_LINK' },
    });

    sendSuccess(
      req,
      res,
      {
        user: created,
        inviteUrl: invite.recoveryUrl,
        expiresAt: invite.expiresAt,
        expiresMinutes: invite.expiresMinutes,
      },
      201,
    );
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/users/:userId', validateBody(updateGovernanceAdminSchema), async (req, res, next) => {
  try {
    const target = await prisma.user.findFirst({
      where: { id: req.params.userId, deletedAt: null },
    });
    if (!target) {
      throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
    }
    if (target.role === UserRole.TEACHER || target.role === UserRole.STUDENT) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Platform Admin tidak diizinkan mengubah akun Guru atau Siswa (wewenang Super Admin Sekolah sesuai UU PDP).',
      );
    }
    const actor = await prisma.user.findFirst({
      where: { id: req.auth!.userId, deletedAt: null },
      select: { status: true },
    });
    if (!actor || actor.status !== UserStatus.ACTIVE) {
      throw new AppError(403, 'FORBIDDEN', 'Akun Platform Admin Anda tidak aktif.');
    }
    if (target.id === req.auth!.userId && req.body.status === UserStatus.SUSPENDED) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Tidak dapat menangguhkan akun Anda sendiri.');
    }

    let institutionName: string | undefined;
    if (req.body.schoolId !== undefined && req.body.schoolId !== null) {
      const school = await prisma.school.findFirst({
        where: { id: req.body.schoolId, deletedAt: null },
        select: { id: true, name: true },
      });
      if (!school) {
        throw new AppError(404, 'NOT_FOUND', 'Sekolah tujuan tidak ditemukan.');
      }
      institutionName = school.name;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const nextUser = await tx.user.update({
        where: { id: target.id },
        data: {
          ...(req.body.status ? { status: req.body.status } : {}),
          ...(req.body.schoolId !== undefined ? { schoolId: req.body.schoolId } : {}),
        },
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          schoolId: true,
          mustChangePassword: true,
          school: { select: { id: true, name: true, schoolCode: true } },
          profile: true,
        },
      });

      if (req.body.fullName !== undefined || institutionName !== undefined) {
        await tx.userProfile.updateMany({
          where: { userId: target.id },
          data: {
            ...(req.body.fullName !== undefined ? { fullName: req.body.fullName } : {}),
            ...(institutionName !== undefined ? { institutionName } : {}),
          },
        });
      }

      if (req.body.status === UserStatus.SUSPENDED) {
        await tx.refreshToken.updateMany({
          where: { userId: target.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return nextUser;
    });

    await recordAuditLog({
      actorUserId: req.auth!.userId,
      action: 'ADMIN_GOVERNANCE_ACCOUNT_UPDATED',
      entityType: 'USER',
      entityId: target.id,
      requestId: req.requestId,
      ipAddress: req.ip,
      metadata: { schoolId: target.schoolId, status: req.body.status },
    });

    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

// Privacy-First Password Recovery: Issues a single-use 30-min reset link ONLY for ADMIN/SCHOOL_ADMIN.
// NEVER sets or returns a plaintext password; strictly blocks resetting TEACHER/STUDENT accounts.
async function handleIssueAdminRecoveryLink(
  req: Parameters<Parameters<typeof adminRouter.post>[1]>[0],
  res: Parameters<Parameters<typeof adminRouter.post>[1]>[1],
  next: Parameters<Parameters<typeof adminRouter.post>[1]>[2],
) {
  try {
    const target = await prisma.user.findFirst({
      where: { id: req.params.userId, deletedAt: null },
    });
    if (!target) {
      throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
    }
    if (target.role === UserRole.TEACHER || target.role === UserRole.STUDENT) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Platform Admin tidak berwenang mereset kata sandi Guru atau Siswa. Pemulihan akun Guru/Siswa hanya boleh dilakukan oleh Super Admin Sekolah terkait.',
      );
    }

    const recovery = await authService.issueOneTimePasswordLink({
      targetUserId: target.id,
      targetEmail: target.email,
      actorUserId: req.auth!.userId,
      actorLabel: 'Platform Admin EduForge',
      purpose: 'RESET',
      expiresMinutes: RECOVERY_EXPIRY_MINUTES,
    });

    await recordAuditLog({
      actorUserId: req.auth!.userId,
      action: 'ADMIN_RECOVERY_LINK_ISSUED',
      entityType: target.schoolId ? 'SCHOOL' : 'USER',
      entityId: target.schoolId ?? target.id,
      requestId: req.requestId,
      ipAddress: req.ip,
      metadata: { targetUserId: target.id, targetRole: target.role, expiresMinutes: RECOVERY_EXPIRY_MINUTES },
    });

    sendSuccess(req, res, {
      userId: target.id,
      email: target.email,
      recoveryUrl: recovery.recoveryUrl,
      expiresAt: recovery.expiresAt,
      expiresMinutes: recovery.expiresMinutes,
      notice:
        'Tautan pemulihan sekali pakai telah dibuat. Platform Admin tidak mengetahui kata sandi baru yang dipilih pengguna.',
    });
  } catch (err) {
    next(err);
  }
}

adminRouter.post('/users/:userId/recovery-link', handleIssueAdminRecoveryLink);
adminRouter.post('/users/:userId/reset-password', handleIssueAdminRecoveryLink);

adminRouter.delete('/users/:userId', async (req, res, next) => {
  try {
    const target = await prisma.user.findFirst({
      where: { id: req.params.userId, deletedAt: null },
    });
    if (!target) {
      throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
    }
    if (target.role === UserRole.TEACHER || target.role === UserRole.STUDENT) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Platform Admin tidak dapat menghapus akun Guru atau Siswa secara langsung. Gunakan panel Super Admin Sekolah.',
      );
    }
    if (target.id === req.auth!.userId) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Tidak dapat menghapus akun Anda sendiri.');
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: target.id },
        data: { deletedAt: new Date(), status: UserStatus.SUSPENDED },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: target.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await recordAuditLog({
      actorUserId: req.auth!.userId,
      action: 'ADMIN_GOVERNANCE_ACCOUNT_DELETED',
      entityType: 'USER',
      entityId: target.id,
      requestId: req.requestId,
      ipAddress: req.ip,
      metadata: { schoolId: target.schoolId, role: target.role },
    });

    sendSuccess(req, res, { deleted: true });
  } catch (err) {
    next(err);
  }
});
