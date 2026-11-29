import 'dotenv/config';
import { PrismaClient, SchoolLevel, SchoolStatus, UserRole, UserStatus } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Refusing to execute development dummy seed in production environment (UU PDP & security policy).',
    );
  }
  // Strictly dummy accounts for local development testing only
  const demoPassword = process.env.SEED_DEMO_PASSWORD || 'EduAiDemoPass123!';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || demoPassword;
  const demoHash = await argon2.hash(demoPassword, { type: argon2.argon2id });
  const adminHash = await argon2.hash(adminPassword, { type: argon2.argon2id });

  // 1. Platform Owner / Global Admin
  const platformAdminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@eduforge.local';
  let platformAdmin = await prisma.user.findFirst({
    where: { email: platformAdminEmail, deletedAt: null },
  });
  if (!platformAdmin) {
    platformAdmin = await prisma.user.create({
      data: {
        email: platformAdminEmail,
        passwordHash: adminHash,
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        profile: {
          create: {
            fullName: 'Platform Admin EduForge',
            displayName: 'Admin Utama',
            institutionName: 'EduForge AI Platform',
            preferredLocale: 'id',
          },
        },
      },
    });
  }

  // 2. Default Demo School (ACTIVE)
  const demoSchoolCode = 'SMAN1CTH';
  let demoSchool = await prisma.school.findUnique({ where: { schoolCode: demoSchoolCode } });
  if (!demoSchool) {
    demoSchool = await prisma.school.create({
      data: {
        name: 'SMA Negeri 1 Contoh',
        slug: 'sma-negeri-1-contoh',
        schoolCode: demoSchoolCode,
        npsn: '10101001',
        level: SchoolLevel.SMA,
        address: 'Jl. Pendidikan No. 10',
        city: 'Bandar Lampung',
        province: 'Lampung',
        contactEmail: 'admin.sman1@example.com',
        contactPhone: '080000000001',
        status: SchoolStatus.ACTIVE,
        maxTeachers: 60,
        maxStudents: 1200,
        aiDailyQuotaLimit: 50,
        approvedById: platformAdmin.id,
        approvedAt: new Date(),
      },
    });
  }

  // 3. School Super Admin for Demo School
  const schoolAdminEmail = 'admin.sman1@example.com';
  const existingSchoolAdmin = await prisma.user.findFirst({
    where: { email: schoolAdminEmail, deletedAt: null },
  });
  if (!existingSchoolAdmin) {
    await prisma.user.create({
      data: {
        schoolId: demoSchool.id,
        email: schoolAdminEmail,
        passwordHash: demoHash,
        role: UserRole.SCHOOL_ADMIN,
        status: UserStatus.ACTIVE,
        profile: {
          create: {
            fullName: 'Hendra Wijaya',
            displayName: 'Admin SMAN 1',
            institutionName: demoSchool.name,
            preferredLocale: 'id',
          },
        },
      },
    });
  }

  // 4. Demo Teacher & Student linked to Demo School
  const teacherEmail = 'budi.guru@example.com';
  let teacher = await prisma.user.findFirst({ where: { email: teacherEmail, deletedAt: null } });
  if (!teacher) {
    teacher = await prisma.user.create({
      data: {
        schoolId: demoSchool.id,
        email: teacherEmail,
        passwordHash: demoHash,
        role: UserRole.TEACHER,
        profile: {
          create: {
            fullName: 'Budi Santoso',
            displayName: 'Pak Budi',
            institutionName: demoSchool.name,
            subjectSpecialty: 'Biologi',
            preferredLocale: 'id',
          },
        },
      },
    });
  } else if (!teacher.schoolId) {
    await prisma.user.update({ where: { id: teacher.id }, data: { schoolId: demoSchool.id } });
  }

  const studentEmail = 'siti.siswa@example.com';
  let student = await prisma.user.findFirst({ where: { email: studentEmail, deletedAt: null } });
  if (!student) {
    student = await prisma.user.create({
      data: {
        schoolId: demoSchool.id,
        email: studentEmail,
        passwordHash: demoHash,
        role: UserRole.STUDENT,
        profile: {
          create: {
            fullName: 'Siti Rahmawati',
            displayName: 'Siti R.',
            institutionName: demoSchool.name,
            gradeLevel: 'Kelas XI IPA',
            preferredLocale: 'id',
          },
        },
      },
    });
  } else if (!student.schoolId) {
    await prisma.user.update({ where: { id: student.id }, data: { schoolId: demoSchool.id } });
  }

  // Backfill existing classrooms created by demo teacher into demo school
  await prisma.classroom.updateMany({
    where: { teacherId: teacher.id, schoolId: null },
    data: { schoolId: demoSchool.id },
  });

  console.log(
    'Seed completed: Platform Admin (admin@eduforge.local), School Super Admin (admin.sman1@example.com), Teacher (budi.guru@example.com), Student (siti.siswa@example.com).',
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
