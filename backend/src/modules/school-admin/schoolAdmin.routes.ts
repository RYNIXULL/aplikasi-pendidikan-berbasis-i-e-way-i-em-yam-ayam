import { Router } from 'express';
import { z } from 'zod';
import {
  ClassroomStatus,
  MemberStatus,
  Prisma,
  SchoolLevel,
  SchoolStatus,
  UserRole,
  UserStatus,
} from '@prisma/client';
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
import { mailProvider } from '../../common/services/mail';
import { authService } from '../auth/auth.service';

const INVITE_EXPIRY_MINUTES = 72 * 60; // 72 hours
const RESET_EXPIRY_MINUTES = 30; // 30 minutes

const updateSchoolProfileSchema = z.object({
  name: z.string().trim().min(3).max(180).optional(),
  npsn: z.string().trim().max(32).nullable().optional(),
  level: z.nativeEnum(SchoolLevel).optional(),
  address: z.string().trim().max(300).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  province: z.string().trim().max(100).nullable().optional(),
  contactPhone: z.string().trim().max(40).nullable().optional(),
});

const createSchoolUserSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  fullName: z.string().trim().min(2).max(150),
  role: z.enum(['TEACHER', 'STUDENT']),
  onboardingMode: z.enum(['INVITE_LINK', 'TEMP_PASSWORD']).default('INVITE_LINK'),
  subjectSpecialty: z.string().trim().max(120).optional(),
  gradeLevel: z.string().trim().max(60).optional(),
});

const bulkCreateUsersSchema = z.object({
  onboardingMode: z.enum(['INVITE_LINK', 'TEMP_PASSWORD']).default('INVITE_LINK'),
  users: z
    .array(
      z.object({
        email: z.string().trim().toLowerCase().email().max(255),
        fullName: z.string().trim().min(2).max(150),
        role: z.enum(['TEACHER', 'STUDENT']),
        subjectSpecialty: z.string().trim().max(120).optional(),
        gradeLevel: z.string().trim().max(60).optional(),
      }),
    )
    .min(1)
    .max(100),
});

const updateSchoolUserSchema = z.object({
  fullName: z.string().trim().min(2).max(150).optional(),
  role: z.enum(['TEACHER', 'STUDENT']).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  subjectSpecialty: z.string().trim().max(120).nullable().optional(),
  gradeLevel: z.string().trim().max(60).nullable().optional(),
});

const resetPasswordModeSchema = z.object({
  mode: z.enum(['RESET_LINK', 'TEMP_PASSWORD']).default('RESET_LINK'),
});

const createSchoolClassroomSchema = z.object({
  name: z.string().trim().min(2).max(150),
  subject: z.string().trim().min(2).max(100),
  gradeLevel: z.string().trim().max(60).optional(),
  description: z.string().trim().max(1000).optional(),
  teacherId: z.string().uuid(),
  studentIds: z.array(z.string().uuid()).max(200).optional(),
});

const updateSchoolClassroomSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  subject: z.string().trim().min(2).max(100).optional(),
  gradeLevel: z.string().trim().max(60).nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  teacherId: z.string().uuid().optional(),
  status: z.enum(['ACTIVE', 'ARCHIVED']).optional(),
});

const assignClassroomMembersSchema = z.object({
  studentIds: z.array(z.string().uuid()).min(1).max(200),
});

async function createUniqueSchoolClassroomCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generateClassroomJoinCode(8);
    const exists = await prisma.classroom.findFirst({
      where: { joinCode: code, deletedAt: null },
      select: { id: true },
    });
    if (!exists) return code;
  }
  throw new AppError(500, 'INTERNAL_ERROR', 'Gagal mengalokasikan kode kelas unik.');
}

function generateTemporaryPassword(): string {
  return `Edu${generateClassroomJoinCode(6)}9!`;
}

async function requireActiveSchoolContext(userId: string) {
  const admin = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null, status: UserStatus.ACTIVE },
    include: { school: true },
  });
  if (!admin || !admin.school || admin.school.deletedAt) {
    throw new AppError(403, 'FORBIDDEN', 'Akun Admin Sekolah tidak terhubung ke sekolah aktif.');
  }
  if (admin.school.status !== SchoolStatus.ACTIVE) {
    throw new AppError(403, 'FORBIDDEN', 'Status sekolah Anda belum aktif atau sedang ditangguhkan.');
  }
  return { admin, school: admin.school };
}

export const schoolAdminRouter = Router();
schoolAdminRouter.use(requireAuth, requireRole(UserRole.SCHOOL_ADMIN));

schoolAdminRouter.get('/overview', async (req, res, next) => {
  try {
    const { school } = await requireActiveSchoolContext(req.auth!.userId);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      teacherCount,
      studentCount,
      suspendedUsers,
      pendingPasswordChangeCount,
      classroomCount,
      documentCount,
      contentCount,
      aiJobs30d,
      recentUsers,
    ] = await Promise.all([
      prisma.user.count({ where: { schoolId: school.id, role: UserRole.TEACHER, deletedAt: null } }),
      prisma.user.count({ where: { schoolId: school.id, role: UserRole.STUDENT, deletedAt: null } }),
      prisma.user.count({
        where: { schoolId: school.id, status: UserStatus.SUSPENDED, deletedAt: null },
      }),
      prisma.user.count({
        where: {
          schoolId: school.id,
          role: { in: [UserRole.TEACHER, UserRole.STUDENT] },
          mustChangePassword: true,
          deletedAt: null,
        },
      }),
      prisma.classroom.count({ where: { schoolId: school.id, deletedAt: null } }),
      prisma.document.count({ where: { teacher: { schoolId: school.id }, deletedAt: null } }),
      prisma.generatedContent.count({ where: { teacher: { schoolId: school.id }, deletedAt: null } }),
      prisma.generationJob.count({
        where: { teacher: { schoolId: school.id }, createdAt: { gte: thirtyDaysAgo } },
      }),
      prisma.user.findMany({
        where: {
          schoolId: school.id,
          role: { in: [UserRole.TEACHER, UserRole.STUDENT] },
          deletedAt: null,
        },
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          mustChangePassword: true,
          passwordChangedAt: true,
          lastLoginAt: true,
          createdAt: true,
          profile: { select: { fullName: true, subjectSpecialty: true, gradeLevel: true } },
        },
      }),
    ]);

    sendSuccess(req, res, {
      school: {
        id: school.id,
        name: school.name,
        schoolCode: school.schoolCode,
        npsn: school.npsn,
        level: school.level,
        address: school.address,
        city: school.city,
        province: school.province,
        contactEmail: school.contactEmail,
        contactPhone: school.contactPhone,
        status: school.status,
        maxTeachers: school.maxTeachers,
        maxStudents: school.maxStudents,
        aiDailyQuotaLimit: school.aiDailyQuotaLimit,
        privacyPolicyVersion: school.privacyPolicyVersion,
        dpaAcceptedAt: school.dpaAcceptedAt,
        parentalConsentConfirmed: school.parentalConsentConfirmed,
      },
      metrics: {
        teacherCount,
        studentCount,
        suspendedUsers,
        pendingPasswordChangeCount,
        classroomCount,
        documentCount,
        contentCount,
        aiJobs30d,
      },
      recentUsers,
    });
  } catch (err) {
    next(err);
  }
});

schoolAdminRouter.patch(
  '/profile',
  validateBody(updateSchoolProfileSchema),
  async (req, res, next) => {
    try {
      const { school } = await requireActiveSchoolContext(req.auth!.userId);
      const updated = await prisma.school.update({
        where: { id: school.id },
        data: req.body,
      });

      await recordAuditLog({
        actorUserId: req.auth!.userId,
        action: 'SCHOOL_PROFILE_UPDATED',
        entityType: 'SCHOOL',
        entityId: school.id,
        requestId: req.requestId,
        ipAddress: req.ip,
      });

      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

schoolAdminRouter.get('/users', async (req, res, next) => {
  try {
    const { school } = await requireActiveSchoolContext(req.auth!.userId);
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const role = typeof req.query.role === 'string' ? req.query.role.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    const allowedRoleFilter =
      role === UserRole.TEACHER || role === UserRole.STUDENT ? role : undefined;

    const where: Prisma.UserWhereInput = {
      schoolId: school.id,
      deletedAt: null,
      role: allowedRoleFilter ?? { in: [UserRole.TEACHER, UserRole.STUDENT] },
      ...(status && Object.values(UserStatus).includes(status as UserStatus)
        ? { status: status as UserStatus }
        : {}),
      ...(q
        ? {
            OR: [
              { email: { contains: q, mode: 'insensitive' } },
              { profile: { fullName: { contains: q, mode: 'insensitive' } } },
              { profile: { subjectSpecialty: { contains: q, mode: 'insensitive' } } },
              { profile: { gradeLevel: { contains: q, mode: 'insensitive' } } },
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
          mustChangePassword: true,
          passwordChangedAt: true,
          lastLoginAt: true,
          createdAt: true,
          profile: {
            select: {
              fullName: true,
              displayName: true,
              subjectSpecialty: true,
              gradeLevel: true,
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

schoolAdminRouter.post('/users', validateBody(createSchoolUserSchema), async (req, res, next) => {
  try {
    const { school } = await requireActiveSchoolContext(req.auth!.userId);

    const existing = await prisma.user.findFirst({
      where: { email: { equals: req.body.email, mode: 'insensitive' }, deletedAt: null },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(409, 'CONFLICT', 'Email tersebut sudah terdaftar.');
    }

    const currentRoleCount = await prisma.user.count({
      where: { schoolId: school.id, role: req.body.role, deletedAt: null },
    });
    const limit = req.body.role === 'TEACHER' ? school.maxTeachers : school.maxStudents;
    if (currentRoleCount >= limit) {
      throw new AppError(
        400,
        'QUOTA_EXCEEDED',
        `Kuota maksimum ${req.body.role === 'TEACHER' ? 'Guru' : 'Siswa'} (${limit}) di sekolah Anda telah tercapai.`,
      );
    }

    const mode: 'INVITE_LINK' | 'TEMP_PASSWORD' = req.body.onboardingMode;
    const tempPassword = mode === 'TEMP_PASSWORD' ? generateTemporaryPassword() : null;
    const passwordHash = await hashPassword(tempPassword ?? generateOpaqueToken(32));

    const created = await prisma.user.create({
      data: {
        schoolId: school.id,
        email: req.body.email,
        passwordHash,
        role: req.body.role,
        status: UserStatus.ACTIVE,
        // Always enforce private password setup on first login
        mustChangePassword: true,
        profile: {
          create: {
            fullName: req.body.fullName,
            displayName: req.body.fullName.split(' ')[0],
            institutionName: school.name,
            subjectSpecialty: req.body.subjectSpecialty || null,
            gradeLevel: req.body.gradeLevel || null,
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
        createdAt: true,
        profile: { select: { fullName: true, subjectSpecialty: true, gradeLevel: true } },
      },
    });

    let inviteUrl: string | undefined;
    let expiresAt: Date | undefined;
    if (mode === 'INVITE_LINK') {
      const invite = await authService.issueOneTimePasswordLink({
        targetUserId: created.id,
        targetEmail: created.email,
        actorUserId: req.auth!.userId,
        actorLabel: `Super Admin ${school.name}`,
        purpose: 'INVITE',
        expiresMinutes: INVITE_EXPIRY_MINUTES,
      });
      inviteUrl = invite.recoveryUrl;
      expiresAt = invite.expiresAt;
    } else {
      await mailProvider.sendSecurityNotificationEmail({
        toEmail: created.email,
        event: 'SCHOOL_ACCOUNT_CREATED_TEMP_PASSWORD',
        summary: `Akun EduForge AI Anda di ${school.name} telah dibuat dengan kata sandi sementara wajib ganti saat login pertama.`,
      });
    }

    await recordAuditLog({
      actorUserId: req.auth!.userId,
      action: 'SCHOOL_ADMIN_USER_CREATED',
      entityType: 'USER',
      entityId: created.id,
      requestId: req.requestId,
      ipAddress: req.ip,
      metadata: { schoolId: school.id, role: created.role, onboardingMode: mode },
    });

    sendSuccess(
      req,
      res,
      {
        user: created,
        onboardingMode: mode,
        mustChangePassword: true,
        ...(inviteUrl ? { inviteUrl, expiresAt } : {}),
        ...(tempPassword ? { temporaryPassword: tempPassword } : {}),
      },
      201,
    );
  } catch (err) {
    next(err);
  }
});

schoolAdminRouter.post(
  '/users/bulk',
  validateBody(bulkCreateUsersSchema),
  async (req, res, next) => {
    try {
      const { school } = await requireActiveSchoolContext(req.auth!.userId);
      const [teacherUsed, studentUsed] = await Promise.all([
        prisma.user.count({ where: { schoolId: school.id, role: UserRole.TEACHER, deletedAt: null } }),
        prisma.user.count({ where: { schoolId: school.id, role: UserRole.STUDENT, deletedAt: null } }),
      ]);

      let teacherSlots = school.maxTeachers - teacherUsed;
      let studentSlots = school.maxStudents - studentUsed;
      const mode: 'INVITE_LINK' | 'TEMP_PASSWORD' = req.body.onboardingMode;

      const createdAccounts: Array<{
        email: string;
        fullName: string;
        role: string;
        onboardingMode: 'INVITE_LINK' | 'TEMP_PASSWORD';
        inviteUrl?: string;
        temporaryPassword?: string;
      }> = [];
      const skipped: Array<{ email: string; reason: string }> = [];

      for (const item of req.body.users as Array<{
        email: string;
        fullName: string;
        role: 'TEACHER' | 'STUDENT';
        subjectSpecialty?: string;
        gradeLevel?: string;
      }>) {
        const exists = await prisma.user.findFirst({
          where: { email: { equals: item.email, mode: 'insensitive' }, deletedAt: null },
          select: { id: true },
        });
        if (exists) {
          skipped.push({ email: item.email, reason: 'Email sudah terdaftar' });
          continue;
        }
        if (item.role === 'TEACHER') {
          if (teacherSlots <= 0) {
            skipped.push({ email: item.email, reason: 'Kuota guru penuh' });
            continue;
          }
          teacherSlots -= 1;
        } else {
          if (studentSlots <= 0) {
            skipped.push({ email: item.email, reason: 'Kuota siswa penuh' });
            continue;
          }
          studentSlots -= 1;
        }

        const tempPassword = mode === 'TEMP_PASSWORD' ? generateTemporaryPassword() : null;
        const passwordHash = await hashPassword(tempPassword ?? generateOpaqueToken(32));
        const createdUser = await prisma.user.create({
          data: {
            schoolId: school.id,
            email: item.email,
            passwordHash,
            role: item.role,
            status: UserStatus.ACTIVE,
            mustChangePassword: true,
            profile: {
              create: {
                fullName: item.fullName,
                displayName: item.fullName.split(' ')[0],
                institutionName: school.name,
                subjectSpecialty: item.subjectSpecialty || null,
                gradeLevel: item.gradeLevel || null,
                preferredLocale: 'id',
              },
            },
          },
        });

        let inviteUrl: string | undefined;
        if (mode === 'INVITE_LINK') {
          const invite = await authService.issueOneTimePasswordLink({
            targetUserId: createdUser.id,
            targetEmail: createdUser.email,
            actorUserId: req.auth!.userId,
            actorLabel: `Super Admin ${school.name}`,
            purpose: 'INVITE',
            expiresMinutes: INVITE_EXPIRY_MINUTES,
          });
          inviteUrl = invite.recoveryUrl;
        }

        createdAccounts.push({
          email: item.email,
          fullName: item.fullName,
          role: item.role,
          onboardingMode: mode,
          ...(inviteUrl ? { inviteUrl } : {}),
          ...(tempPassword ? { temporaryPassword: tempPassword } : {}),
        });
      }

      await recordAuditLog({
        actorUserId: req.auth!.userId,
        action: 'SCHOOL_ADMIN_BULK_USERS_CREATED',
        entityType: 'SCHOOL',
        entityId: school.id,
        requestId: req.requestId,
        ipAddress: req.ip,
        metadata: {
          createdCount: createdAccounts.length,
          skippedCount: skipped.length,
          onboardingMode: mode,
        },
      });

      sendSuccess(
        req,
        res,
        {
          createdCount: createdAccounts.length,
          skippedCount: skipped.length,
          onboardingMode: mode,
          accounts: createdAccounts,
          skipped,
        },
        201,
      );
    } catch (err) {
      next(err);
    }
  },
);

schoolAdminRouter.patch(
  '/users/:userId',
  validateBody(updateSchoolUserSchema),
  async (req, res, next) => {
    try {
      const { school } = await requireActiveSchoolContext(req.auth!.userId);
      const target = await prisma.user.findFirst({
        where: {
          id: req.params.userId,
          schoolId: school.id,
          role: { in: [UserRole.TEACHER, UserRole.STUDENT] },
          deletedAt: null,
        },
      });
      if (!target) {
        throw new AppError(404, 'NOT_FOUND', 'Akun Guru/Siswa tidak ditemukan di sekolah Anda.');
      }

      const updated = await prisma.$transaction(async (tx) => {
        const nextUser = await tx.user.update({
          where: { id: target.id },
          data: {
            ...(req.body.role ? { role: req.body.role } : {}),
            ...(req.body.status ? { status: req.body.status } : {}),
          },
          select: {
            id: true,
            email: true,
            role: true,
            status: true,
            mustChangePassword: true,
            profile: { select: { fullName: true, subjectSpecialty: true, gradeLevel: true } },
          },
        });
        if (
          req.body.fullName !== undefined ||
          req.body.subjectSpecialty !== undefined ||
          req.body.gradeLevel !== undefined
        ) {
          await tx.userProfile.updateMany({
            where: { userId: target.id },
            data: {
              ...(req.body.fullName !== undefined ? { fullName: req.body.fullName } : {}),
              ...(req.body.subjectSpecialty !== undefined ? { subjectSpecialty: req.body.subjectSpecialty } : {}),
              ...(req.body.gradeLevel !== undefined ? { gradeLevel: req.body.gradeLevel } : {}),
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
        action: 'SCHOOL_ADMIN_USER_UPDATED',
        entityType: 'USER',
        entityId: target.id,
        requestId: req.requestId,
        ipAddress: req.ip,
        metadata: { schoolId: school.id, ...req.body },
      });

      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

// Privacy-First Password Recovery for School Users:
// Default = One-Time Reset Link (30m) so School Admin never knows user's new password.
// Optional offline fallback = Random Temporary Password with MANDATORY change on first login.
schoolAdminRouter.post(
  '/users/:userId/reset-password',
  validateBody(resetPasswordModeSchema),
  async (req, res, next) => {
    try {
      const { school } = await requireActiveSchoolContext(req.auth!.userId);
      const target = await prisma.user.findFirst({
        where: {
          id: req.params.userId,
          schoolId: school.id,
          role: { in: [UserRole.TEACHER, UserRole.STUDENT] },
          deletedAt: null,
        },
      });
      if (!target) {
        throw new AppError(404, 'NOT_FOUND', 'Akun Guru/Siswa tidak ditemukan di sekolah Anda.');
      }

      const mode: 'RESET_LINK' | 'TEMP_PASSWORD' = req.body.mode;
      if (mode === 'RESET_LINK') {
        const recovery = await authService.issueOneTimePasswordLink({
          targetUserId: target.id,
          targetEmail: target.email,
          actorUserId: req.auth!.userId,
          actorLabel: `Super Admin ${school.name}`,
          purpose: 'RESET',
          expiresMinutes: RESET_EXPIRY_MINUTES,
        });

        await recordAuditLog({
          actorUserId: req.auth!.userId,
          action: 'SCHOOL_ADMIN_RESET_LINK_ISSUED',
          entityType: 'USER',
          entityId: target.id,
          requestId: req.requestId,
          ipAddress: req.ip,
          metadata: { schoolId: school.id, mode: 'RESET_LINK', expiresMinutes: RESET_EXPIRY_MINUTES },
        });

        sendSuccess(req, res, {
          userId: target.id,
          email: target.email,
          mode: 'RESET_LINK',
          recoveryUrl: recovery.recoveryUrl,
          expiresAt: recovery.expiresAt,
          expiresMinutes: recovery.expiresMinutes,
        });
        return;
      }

      // Offline fallback: random one-time temporary password + mandatory change on first login
      const plainPassword = generateTemporaryPassword();
      const passwordHash = await hashPassword(plainPassword);

      await prisma.$transaction([
        prisma.user.update({
          where: { id: target.id },
          data: { passwordHash, mustChangePassword: true },
        }),
        prisma.refreshToken.updateMany({
          where: { userId: target.id, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ]);

      await mailProvider.sendSecurityNotificationEmail({
        toEmail: target.email,
        event: 'SCHOOL_ADMIN_TEMP_PASSWORD_ISSUED',
        summary: `Super Admin ${school.name} menerbitkan kata sandi sementara untuk akun Anda. Anda wajib menggantinya saat login berikutnya.`,
      });

      await recordAuditLog({
        actorUserId: req.auth!.userId,
        action: 'SCHOOL_ADMIN_TEMP_PASSWORD_ISSUED',
        entityType: 'USER',
        entityId: target.id,
        requestId: req.requestId,
        ipAddress: req.ip,
        metadata: { schoolId: school.id, mode: 'TEMP_PASSWORD', mustChangePassword: true },
      });

      sendSuccess(req, res, {
        userId: target.id,
        email: target.email,
        mode: 'TEMP_PASSWORD',
        temporaryPassword: plainPassword,
        mustChangePassword: true,
      });
    } catch (err) {
      next(err);
    }
  },
);

schoolAdminRouter.delete('/users/:userId', async (req, res, next) => {
  try {
    const { school } = await requireActiveSchoolContext(req.auth!.userId);
    const target = await prisma.user.findFirst({
      where: {
        id: req.params.userId,
        schoolId: school.id,
        role: { in: [UserRole.TEACHER, UserRole.STUDENT] },
        deletedAt: null,
      },
    });
    if (!target) {
      throw new AppError(404, 'NOT_FOUND', 'Akun Guru/Siswa tidak ditemukan di sekolah Anda.');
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
      action: 'SCHOOL_ADMIN_USER_DELETED',
      entityType: 'USER',
      entityId: target.id,
      requestId: req.requestId,
      ipAddress: req.ip,
      metadata: { schoolId: school.id },
    });

    sendSuccess(req, res, { deleted: true });
  } catch (err) {
    next(err);
  }
});

schoolAdminRouter.get('/classrooms', async (req, res, next) => {
  try {
    const { school } = await requireActiveSchoolContext(req.auth!.userId);
    const classrooms = await prisma.classroom.findMany({
      where: { schoolId: school.id, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        teacher: {
          select: { id: true, email: true, profile: { select: { fullName: true } } },
        },
        _count: {
          select: {
            members: { where: { status: MemberStatus.ACTIVE } },
            materials: true,
            assessments: { where: { deletedAt: null } },
          },
        },
      },
    });
    sendSuccess(req, res, classrooms);
  } catch (err) {
    next(err);
  }
});

schoolAdminRouter.post(
  '/classrooms',
  validateBody(createSchoolClassroomSchema),
  async (req, res, next) => {
    try {
      const { school } = await requireActiveSchoolContext(req.auth!.userId);
      const teacher = await prisma.user.findFirst({
        where: {
          id: req.body.teacherId,
          schoolId: school.id,
          role: UserRole.TEACHER,
          status: UserStatus.ACTIVE,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!teacher) {
        throw new AppError(404, 'NOT_FOUND', 'Guru pengampu aktif tidak ditemukan di sekolah Anda.');
      }

      const uniqueStudentIds = Array.from(new Set<string>(req.body.studentIds ?? []));
      if (uniqueStudentIds.length > 0) {
        const validStudents = await prisma.user.count({
          where: {
            id: { in: uniqueStudentIds },
            schoolId: school.id,
            role: UserRole.STUDENT,
            deletedAt: null,
          },
        });
        if (validStudents !== uniqueStudentIds.length) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Terdapat siswa yang tidak valid atau bukan bagian dari sekolah Anda.',
          );
        }
      }

      const joinCode = await createUniqueSchoolClassroomCode();
      const classroom = await prisma.classroom.create({
        data: {
          schoolId: school.id,
          teacherId: teacher.id,
          name: req.body.name,
          subject: req.body.subject,
          gradeLevel: req.body.gradeLevel,
          description: req.body.description,
          joinCode,
          joinCodeEnabled: false,
          ...(uniqueStudentIds.length > 0
            ? {
                members: {
                  create: uniqueStudentIds.map((studentId) => ({
                    studentId,
                    status: MemberStatus.ACTIVE,
                  })),
                },
              }
            : {}),
        },
        include: {
          teacher: {
            select: { id: true, email: true, profile: { select: { fullName: true } } },
          },
          _count: {
            select: {
              members: { where: { status: MemberStatus.ACTIVE } },
              materials: true,
              assessments: { where: { deletedAt: null } },
            },
          },
        },
      });

      await recordAuditLog({
        actorUserId: req.auth!.userId,
        action: 'SCHOOL_ADMIN_CLASSROOM_CREATED',
        entityType: 'CLASSROOM',
        entityId: classroom.id,
        requestId: req.requestId,
        ipAddress: req.ip,
        metadata: {
          schoolId: school.id,
          teacherId: teacher.id,
          initialStudents: uniqueStudentIds.length,
        },
      });

      sendSuccess(req, res, classroom, 201);
    } catch (err) {
      next(err);
    }
  },
);

schoolAdminRouter.patch(
  '/classrooms/:classroomId',
  validateBody(updateSchoolClassroomSchema),
  async (req, res, next) => {
    try {
      const { school } = await requireActiveSchoolContext(req.auth!.userId);
      const existing = await prisma.classroom.findFirst({
        where: { id: req.params.classroomId, schoolId: school.id, deletedAt: null },
      });
      if (!existing) {
        throw new AppError(404, 'NOT_FOUND', 'Kelas tidak ditemukan di sekolah Anda.');
      }

      if (req.body.teacherId) {
        const teacher = await prisma.user.findFirst({
          where: {
            id: req.body.teacherId,
            schoolId: school.id,
            role: UserRole.TEACHER,
            status: UserStatus.ACTIVE,
            deletedAt: null,
          },
          select: { id: true },
        });
        if (!teacher) {
          throw new AppError(404, 'NOT_FOUND', 'Guru pengampu aktif tidak ditemukan di sekolah Anda.');
        }
      }

      const updated = await prisma.classroom.update({
        where: { id: existing.id },
        data: {
          name: req.body.name,
          subject: req.body.subject,
          gradeLevel: req.body.gradeLevel,
          description: req.body.description,
          teacherId: req.body.teacherId,
          status: req.body.status,
          ...(req.body.status === ClassroomStatus.ARCHIVED ? { joinCodeEnabled: false } : {}),
        },
        include: {
          teacher: {
            select: { id: true, email: true, profile: { select: { fullName: true } } },
          },
          _count: {
            select: {
              members: { where: { status: MemberStatus.ACTIVE } },
              materials: true,
              assessments: { where: { deletedAt: null } },
            },
          },
        },
      });

      await recordAuditLog({
        actorUserId: req.auth!.userId,
        action: 'SCHOOL_ADMIN_CLASSROOM_UPDATED',
        entityType: 'CLASSROOM',
        entityId: existing.id,
        requestId: req.requestId,
        ipAddress: req.ip,
        metadata: { schoolId: school.id, teacherId: updated.teacherId, status: updated.status },
      });

      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

schoolAdminRouter.delete('/classrooms/:classroomId', async (req, res, next) => {
  try {
    const { school } = await requireActiveSchoolContext(req.auth!.userId);
    const existing = await prisma.classroom.findFirst({
      where: { id: req.params.classroomId, schoolId: school.id, deletedAt: null },
    });
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Kelas tidak ditemukan di sekolah Anda.');
    }

    await prisma.classroom.update({
      where: { id: existing.id },
      data: {
        deletedAt: new Date(),
        status: ClassroomStatus.ARCHIVED,
        joinCodeEnabled: false,
      },
    });

    await recordAuditLog({
      actorUserId: req.auth!.userId,
      action: 'SCHOOL_ADMIN_CLASSROOM_DELETED',
      entityType: 'CLASSROOM',
      entityId: existing.id,
      requestId: req.requestId,
      ipAddress: req.ip,
      metadata: { schoolId: school.id, classroomName: existing.name },
    });

    sendSuccess(req, res, { deleted: true });
  } catch (err) {
    next(err);
  }
});

schoolAdminRouter.get('/classrooms/:classroomId/members', async (req, res, next) => {
  try {
    const { school } = await requireActiveSchoolContext(req.auth!.userId);
    const existing = await prisma.classroom.findFirst({
      where: { id: req.params.classroomId, schoolId: school.id, deletedAt: null },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Kelas tidak ditemukan di sekolah Anda.');
    }

    const members = await prisma.classroomMember.findMany({
      where: { classroomId: existing.id, status: MemberStatus.ACTIVE },
      include: {
        student: {
          select: {
            id: true,
            email: true,
            status: true,
            profile: { select: { fullName: true, gradeLevel: true } },
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });

    sendSuccess(req, res, members);
  } catch (err) {
    next(err);
  }
});

schoolAdminRouter.post(
  '/classrooms/:classroomId/members',
  validateBody(assignClassroomMembersSchema),
  async (req, res, next) => {
    try {
      const { school } = await requireActiveSchoolContext(req.auth!.userId);
      const existing = await prisma.classroom.findFirst({
        where: { id: req.params.classroomId, schoolId: school.id, deletedAt: null },
        select: { id: true },
      });
      if (!existing) {
        throw new AppError(404, 'NOT_FOUND', 'Kelas tidak ditemukan di sekolah Anda.');
      }

      const uniqueStudentIds = Array.from(new Set<string>(req.body.studentIds));
      const validStudents = await prisma.user.findMany({
        where: {
          id: { in: uniqueStudentIds },
          schoolId: school.id,
          role: UserRole.STUDENT,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (validStudents.length !== uniqueStudentIds.length) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Sebagian siswa tidak ditemukan atau bukan anggota sekolah Anda.',
        );
      }

      await prisma.$transaction(
        uniqueStudentIds.map((studentId) =>
          prisma.classroomMember.upsert({
            where: {
              classroomId_studentId: { classroomId: existing.id, studentId },
            },
            update: { status: MemberStatus.ACTIVE, removedAt: null, joinedAt: new Date() },
            create: { classroomId: existing.id, studentId, status: MemberStatus.ACTIVE },
          }),
        ),
      );

      await recordAuditLog({
        actorUserId: req.auth!.userId,
        action: 'SCHOOL_ADMIN_CLASSROOM_MEMBERS_ADDED',
        entityType: 'CLASSROOM',
        entityId: existing.id,
        requestId: req.requestId,
        ipAddress: req.ip,
        metadata: { schoolId: school.id, addedCount: uniqueStudentIds.length },
      });

      sendSuccess(req, res, { addedCount: uniqueStudentIds.length }, 201);
    } catch (err) {
      next(err);
    }
  },
);

schoolAdminRouter.delete('/classrooms/:classroomId/members/:studentId', async (req, res, next) => {
  try {
    const { school } = await requireActiveSchoolContext(req.auth!.userId);
    const existing = await prisma.classroom.findFirst({
      where: { id: req.params.classroomId, schoolId: school.id, deletedAt: null },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Kelas tidak ditemukan di sekolah Anda.');
    }

    await prisma.classroomMember.updateMany({
      where: {
        classroomId: existing.id,
        studentId: req.params.studentId,
        status: MemberStatus.ACTIVE,
      },
      data: { status: MemberStatus.REMOVED, removedAt: new Date() },
    });

    await recordAuditLog({
      actorUserId: req.auth!.userId,
      action: 'SCHOOL_ADMIN_CLASSROOM_MEMBER_REMOVED',
      entityType: 'CLASSROOM',
      entityId: existing.id,
      requestId: req.requestId,
      ipAddress: req.ip,
      metadata: { schoolId: school.id, studentId: req.params.studentId },
    });

    sendSuccess(req, res, { removed: true });
  } catch (err) {
    next(err);
  }
});

// P1 UU PDP Transparency: Security Audit Log visible to the School Super Admin
schoolAdminRouter.get('/audit-logs', async (req, res, next) => {
  try {
    const { school } = await requireActiveSchoolContext(req.auth!.userId);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 50)));

    const schoolUsers = await prisma.user.findMany({
      where: { schoolId: school.id },
      select: { id: true },
    });
    const schoolUserIds = schoolUsers.map((u) => u.id);

    const logs = await prisma.auditLog.findMany({
      where: {
        OR: [
          { entityType: 'SCHOOL', entityId: school.id },
          ...(schoolUserIds.length > 0
            ? [
                { entityType: 'USER', entityId: { in: schoolUserIds } },
                { actorUserId: { in: schoolUserIds } },
              ]
            : []),
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        actor: {
          select: {
            id: true,
            email: true,
            role: true,
            profile: { select: { fullName: true } },
          },
        },
      },
    });

    sendSuccess(req, res, logs);
  } catch (err) {
    next(err);
  }
});
