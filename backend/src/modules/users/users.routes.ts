import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { AppError } from '../../common/errors';
import { requireAuth } from '../../common/middleware/auth';
import { validateBody } from '../../common/middleware/validate';
import { sendSuccess } from '../../common/response';
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  signAccessToken,
  verifyPassword,
} from '../../common/security/crypto';
import { recordAuditLog } from '../../common/services/audit';
import { mailProvider } from '../../common/services/mail';

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(150).optional(),
  displayName: z.string().trim().min(1).max(80).optional(),
  institutionName: z.string().trim().max(150).nullable().optional(),
  subjectSpecialty: z.string().trim().max(120).nullable().optional(),
  gradeLevel: z.string().trim().max(60).nullable().optional(),
  bio: z.string().trim().max(500).nullable().optional(),
  preferredLocale: z.enum(['id', 'en']).optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z
    .string()
    .min(8, 'Kata sandi baru minimal 8 karakter')
    .max(128)
    .regex(/[A-Z]/, 'Harus mengandung huruf kapital')
    .regex(/[a-z]/, 'Harus mengandung huruf kecil')
    .regex(/[0-9]/, 'Harus mengandung angka'),
  deviceName: z.string().trim().max(120).optional(),
});

export const usersRouter = Router();

usersRouter.get('/me/profile', requireAuth, async (req, res, next) => {
  try {
    const profile = await prisma.userProfile.findUnique({
      where: { userId: req.auth!.userId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            status: true,
            mustChangePassword: true,
            passwordChangedAt: true,
            privacyConsentAt: true,
          },
        },
      },
    });
    if (!profile) {
      throw new AppError(404, 'NOT_FOUND', 'Profile not found.');
    }
    sendSuccess(req, res, profile);
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/me/profile', requireAuth, validateBody(updateProfileSchema), async (req, res, next) => {
  try {
    const updated = await prisma.userProfile.update({
      where: { userId: req.auth!.userId },
      data: req.body,
    });
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

usersRouter.patch(
  '/me/password',
  requireAuth,
  validateBody(changePasswordSchema),
  async (req, res, next) => {
    try {
      const user = await prisma.user.findFirst({
        where: { id: req.auth!.userId, deletedAt: null },
        include: { school: { select: { id: true, status: true, deletedAt: true } } },
      });
      if (!user || !(await verifyPassword(user.passwordHash, req.body.currentPassword))) {
        throw new AppError(401, 'AUTH_INVALID_CREDENTIALS', 'Kata sandi saat ini tidak sesuai.');
      }
      if (user.status !== 'ACTIVE') {
        throw new AppError(403, 'FORBIDDEN', 'Akun Anda sedang ditangguhkan atau tidak aktif.');
      }
      if (
        user.role !== 'ADMIN' &&
        user.school &&
        (user.school.deletedAt || user.school.status !== 'ACTIVE')
      ) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Sekolah Anda sedang ditangguhkan atau belum aktif.',
        );
      }

      if (req.body.newPassword === req.body.currentPassword) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Kata sandi baru harus berbeda dari kata sandi sementara atau kata sandi lama Anda.',
        );
      }

      const newHash = await hashPassword(req.body.newPassword);
      const now = new Date();
      const rawRefreshToken = generateOpaqueToken();
      const refreshTokenHash = hashToken(rawRefreshToken);
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + env.JWT_REFRESH_EXPIRES_DAYS);

      await prisma.$transaction([
        prisma.user.update({
          where: { id: user.id },
          data: {
            passwordHash: newHash,
            mustChangePassword: false,
            passwordChangedAt: now,
            privacyConsentAt: user.privacyConsentAt ?? now,
          },
        }),
        prisma.refreshToken.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: now },
        }),
        prisma.refreshToken.create({
          data: {
            userId: user.id,
            familyId: crypto.randomUUID(),
            tokenHash: refreshTokenHash,
            deviceName: req.body.deviceName ?? 'Current Device',
            ipAddress: req.ip,
            userAgent: req.header('user-agent')?.slice(0, 255),
            expiresAt,
          },
        }),
      ]);

      const access = signAccessToken(user.id, user.role, false);

      await mailProvider.sendSecurityNotificationEmail({
        toEmail: user.email,
        event: 'USER_PASSWORD_CHANGED',
        summary: 'Kata sandi akun EduForge AI Anda telah diperbarui. Seluruh sesi perangkat lain telah dicabut.',
      });

      await recordAuditLog({
        actorUserId: user.id,
        action: 'USER_PASSWORD_CHANGED',
        entityType: 'USER',
        entityId: user.id,
        requestId: req.requestId,
        ipAddress: req.ip,
        metadata: { wasForcedFirstLogin: user.mustChangePassword },
      });

      sendSuccess(req, res, {
        updated: true,
        mustChangePassword: false,
        tokens: {
          accessToken: access.token,
          refreshToken: rawRefreshToken,
          expiresInSeconds: access.expiresInSeconds,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);
