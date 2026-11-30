import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { UserRole } from '@prisma/client';
import { createApp } from '../src/app';
import { signAccessToken } from '../src/common/security/crypto';

const app = createApp();

describe('API Envelopes, Authentication & RBAC Enforcement', () => {
  const teacherToken = signAccessToken('11111111-1111-4111-8111-111111111111', UserRole.TEACHER).token;
  const studentToken = signAccessToken('22222222-2222-4222-8222-222222222222', UserRole.STUDENT).token;
  const schoolAdminToken = signAccessToken('33333333-3333-4333-8333-333333333333', UserRole.SCHOOL_ADMIN).token;

  it('returns standard health envelope and echoes X-Request-Id', async () => {
    const res = await request(app)
      .get('/api/v1/health')
      .set('X-Request-Id', 'req-test-123');
    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBe('req-test-123');
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.meta.requestId).toBe('req-test-123');
  });

  it('blocks public self-registration as ADMIN', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'admin.attempt@example.com',
      password: 'StrongPassword123!',
      fullName: 'Test User',
      role: 'ADMIN',
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects unauthenticated access to protected endpoints', async () => {
    const endpoints = [
      '/api/v1/documents',
      '/api/v1/contents',
      '/api/v1/classrooms',
      '/api/v1/student/dashboard',
      '/api/v1/teacher/dashboard',
    ];
    for (const ep of endpoints) {
      const res = await request(app).get(ep);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('AUTH_TOKEN_INVALID');
    }
  });

  it('blocks STUDENT role from accessing teacher-only endpoints (403 FORBIDDEN)', async () => {
    const teacherEndpoints = [
      { method: 'get' as const, path: '/api/v1/documents' },
      { method: 'get' as const, path: '/api/v1/contents' },
      { method: 'get' as const, path: '/api/v1/ai/quota' },
      { method: 'get' as const, path: '/api/v1/teacher/dashboard' },
      { method: 'post' as const, path: '/api/v1/classrooms' },
    ];
    for (const ep of teacherEndpoints) {
      const res = await request(app)[ep.method](ep.path).set('Authorization', `Bearer ${studentToken}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
  });

  it('blocks TEACHER role from accessing student-only endpoints (403 FORBIDDEN)', async () => {
    const studentEndpoints = [
      { method: 'get' as const, path: '/api/v1/student/dashboard' },
      { method: 'get' as const, path: '/api/v1/student/assessments' },
      { method: 'post' as const, path: '/api/v1/classrooms/join' },
    ];
    for (const ep of studentEndpoints) {
      const res = await request(app)[ep.method](ep.path).set('Authorization', `Bearer ${teacherToken}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
  });

  it('returns standardized 404 envelope for unknown routes', async () => {
    const res = await request(app).get('/api/v1/non-existent-route');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('closes public self-registration for TEACHER/STUDENT by default (403 REGISTRATION_CLOSED)', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'self.reg@example.com',
      password: 'StrongPassword123!',
      fullName: 'Pendaftar Bebas',
      role: 'TEACHER',
    });
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('REGISTRATION_CLOSED');
  });

  it('strictly enforces Platform Admin and School Super Admin RBAC boundaries', async () => {
    for (const token of [studentToken, teacherToken, schoolAdminToken]) {
      const res = await request(app)
        .get('/api/v1/admin/schools')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }

    for (const token of [studentToken, teacherToken]) {
      const res = await request(app)
        .get('/api/v1/school/users')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
  });

  it('enforces UU PDP boundary: Platform Admin cannot query or create TEACHER/STUDENT accounts', async () => {
    const adminToken = signAccessToken('44444444-4444-4444-8444-444444444444', UserRole.ADMIN).token;

    const queryStudents = await request(app)
      .get('/api/v1/admin/users?role=STUDENT')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(queryStudents.status).toBe(403);
    expect(queryStudents.body.error.code).toBe('FORBIDDEN');

    const createTeacher = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'blocked.teacher@example.com',
        fullName: 'Guru Ditolak',
        role: 'TEACHER',
      });
    expect(createTeacher.status).toBe(400);
    expect(createTeacher.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('blocks normal API endpoints when mustChangePassword=true (403 PASSWORD_CHANGE_REQUIRED)', async () => {
    const forcedChangeToken = signAccessToken(
      '55555555-5555-4555-8555-555555555555',
      UserRole.STUDENT,
      true,
    ).token;

    const blockedRes = await request(app)
      .get('/api/v1/student/dashboard')
      .set('Authorization', `Bearer ${forcedChangeToken}`);
    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.error.code).toBe('PASSWORD_CHANGE_REQUIRED');

    // Changing password remains allowed (reaches validation instead of PASSWORD_CHANGE_REQUIRED)
    const allowedPwdRes = await request(app)
      .patch('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${forcedChangeToken}`)
      .send({ currentPassword: '', newPassword: 'weak' });
    expect(allowedPwdRes.status).toBe(400);
    expect(allowedPwdRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('enforces Waka Kurikulum / School Admin classroom governance (blocks TEACHER create & STUDENT self-join)', async () => {
    const teacherCreate = await request(app)
      .post('/api/v1/classrooms')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ name: 'Biologi XI', subject: 'Biologi' });
    expect(teacherCreate.status).toBe(403);
    expect(teacherCreate.body.error.code).toBe('FORBIDDEN');

    const studentJoin = await request(app)
      .post('/api/v1/classrooms/join')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ joinCode: 'BIO7X9K2' });
    expect(studentJoin.status).toBe(403);
    expect(studentJoin.body.error.code).toBe('FORBIDDEN');

    const teacherSchoolClassrooms = await request(app)
      .post('/api/v1/school/classrooms')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        name: 'Biologi XI',
        subject: 'Biologi',
        teacherId: '11111111-1111-4111-8111-111111111111',
      });
    expect(teacherSchoolClassrooms.status).toBe(403);
    expect(teacherSchoolClassrooms.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects school registration without explicit UU PDP & parental consent confirmations', async () => {
    const res = await request(app).post('/api/v1/schools/register').send({
      schoolName: 'SMA Tanpa Consent',
      level: 'SMA',
      city: 'Bandar Lampung',
      adminFullName: 'Admin Tanpa Consent',
      adminEmail: 'noconsent@example.com',
      adminPassword: 'StrongPassword123!',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
