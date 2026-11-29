import { Router } from 'express';
import { z } from 'zod';
import { SchoolLevel, SchoolStatus, UserRole, UserStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../common/errors';
import { authRateLimiter } from '../../common/middleware/rateLimit';
import { validateBody } from '../../common/middleware/validate';
import { sendSuccess } from '../../common/response';
import { generateClassroomJoinCode, hashPassword } from '../../common/security/crypto';
import { recordAuditLog } from '../../common/services/audit';

const registerSchoolSchema = z.object({
  schoolName: z.string().trim().min(3).max(180),
  npsn: z.string().trim().max(32).optional(),
  level: z.nativeEnum(SchoolLevel).default(SchoolLevel.SMA),
  address: z.string().trim().max(300).optional(),
  city: z.string().trim().min(2).max(100),
  province: z.string().trim().max(100).optional(),
  contactPhone: z.string().trim().max(40).optional(),
  adminFullName: z.string().trim().min(2).max(150),
  adminEmail: z.string().trim().toLowerCase().email().max(255),
  adminPassword: z
    .string()
    .min(8, 'Kata sandi minimal 8 karakter')
    .max(128)
    .regex(/[A-Z]/, 'Harus mengandung huruf kapital')
    .regex(/[a-z]/, 'Harus mengandung huruf kecil')
    .regex(/[0-9]/, 'Harus mengandung angka'),
  acceptPrivacyPolicy: z.literal(true, {
    errorMap: () => ({
      message: 'Anda wajib menyetujui Kebijakan Privasi dan Perjanjian Pemrosesan Data (DPA).',
    }),
  }),
  acceptParentalConsentResponsibility: z.literal(true, {
    errorMap: () => ({
      message:
        'Pihak sekolah wajib menyatakan tanggung jawab atas persetujuan orang tua/wali untuk data siswa sesuai UU PDP Pasal 25.',
    }),
  }),
});

function buildSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
  const suffix = generateClassroomJoinCode(4).toLowerCase();
  return `${base || 'sekolah'}-${suffix}`;
}

async function allocateUniqueSchoolCode(): Promise<string> {
  for (let i = 0; i < 12; i++) {
    const code = generateClassroomJoinCode(8);
    const exists = await prisma.school.findUnique({ where: { schoolCode: code }, select: { id: true } });
    if (!exists) return code;
  }
  throw new AppError(500, 'INTERNAL_ERROR', 'Gagal membuat kode sekolah unik.');
}

export const schoolsRouter = Router();

schoolsRouter.get('/public-stats', async (req, res, next) => {
  try {
    const [activeSchools, teachers, students, classrooms, contents] = await Promise.all([
      prisma.school.count({ where: { status: SchoolStatus.ACTIVE, deletedAt: null } }),
      prisma.user.count({ where: { role: UserRole.TEACHER, status: UserStatus.ACTIVE, deletedAt: null } }),
      prisma.user.count({ where: { role: UserRole.STUDENT, status: UserStatus.ACTIVE, deletedAt: null } }),
      prisma.classroom.count({ where: { deletedAt: null } }),
      prisma.generatedContent.count({ where: { deletedAt: null } }),
    ]);

    sendSuccess(req, res, {
      activeSchools,
      teachers,
      students,
      classrooms,
      generatedContents: contents,
    });
  } catch (err) {
    next(err);
  }
});

schoolsRouter.post(
  '/register',
  authRateLimiter,
  validateBody(registerSchoolSchema),
  async (req, res, next) => {
    try {
      const existingEmail = await prisma.user.findFirst({
        where: {
          email: { equals: req.body.adminEmail, mode: 'insensitive' },
          deletedAt: null,
        },
        select: { id: true },
      });
      if (existingEmail) {
        throw new AppError(409, 'CONFLICT', 'Email admin sekolah sudah terdaftar di sistem.');
      }

      const schoolCode = await allocateUniqueSchoolCode();
      const slug = buildSlug(req.body.schoolName);
      const passwordHash = await hashPassword(req.body.adminPassword);

      const now = new Date();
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
            status: SchoolStatus.PENDING_APPROVAL,
            privacyPolicyVersion: '2026-11-v1',
            dpaAcceptedAt: now,
            dpaAcceptedByName: req.body.adminFullName,
            parentalConsentConfirmed: true,
          },
        });

        const adminUser = await tx.user.create({
          data: {
            schoolId: school.id,
            email: req.body.adminEmail,
            passwordHash,
            role: UserRole.SCHOOL_ADMIN,
            status: UserStatus.PENDING_VERIFICATION,
            mustChangePassword: false,
            passwordChangedAt: now,
            privacyConsentAt: now,
            profile: {
              create: {
                fullName: req.body.adminFullName,
                displayName: req.body.adminFullName.split(' ')[0],
                institutionName: school.name,
                preferredLocale: 'id',
              },
            },
          },
        });

        return { school, adminUser };
      });

      await recordAuditLog({
        actorUserId: created.adminUser.id,
        action: 'SCHOOL_REGISTRATION_SUBMITTED',
        entityType: 'SCHOOL',
        entityId: created.school.id,
        requestId: req.requestId,
        ipAddress: req.ip,
        metadata: {
          schoolName: created.school.name,
          schoolCode: created.school.schoolCode,
          level: created.school.level,
        },
      });

      sendSuccess(
        req,
        res,
        {
          school: {
            id: created.school.id,
            name: created.school.name,
            schoolCode: created.school.schoolCode,
            level: created.school.level,
            status: created.school.status,
          },
          adminEmail: created.adminUser.email,
          message:
            'Pendaftaran sekolah berhasil dikirim. Akun Super Admin Sekolah akan aktif setelah disetujui oleh Admin Platform.',
        },
        201,
      );
    } catch (err) {
      next(err);
    }
  },
);
