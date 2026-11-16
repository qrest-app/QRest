
import { PrismaClient, UserRole } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  console.log('QRest seed started...');

  // 1. Departments
  const housekeeping = await prisma.department.upsert({
    where: { name: 'housekeeping' },
    update: {},
    create: { name: 'housekeeping' },
  });

  const technical = await prisma.department.upsert({
    where: { name: 'technical' },
    update: {},
    create: { name: 'technical' },
  });

  const roomService = await prisma.department.upsert({
    where: { name: 'roomService' },
    update: {},
    create: { name: 'roomService' },
  });

  console.log('Departments created');

  // 2. Test accounts
  const accounts = [
    {
      username: 'admin1',
      password: 'pw-admin',
      role: UserRole.ADMIN,
      departmentId: null,
    },
    {
      username: 'mgr1',
      password: 'pw-mgr',
      role: UserRole.MANAGER,
      departmentId: null,
    },
    {
      username: 'hkA',
      password: 'pw-hkA',
      role: UserRole.STAFF,
      departmentId: housekeeping.id,
    },
    {
      username: 'hkB',
      password: 'pw-hkB',
      role: UserRole.STAFF,
      departmentId: housekeeping.id,
    },
    {
      username: 'techA',
      password: 'pw-techA',
      role: UserRole.STAFF,
      departmentId: technical.id,
    },
  ];

  for (const account of accounts) {
    const passwordHash = await argon2.hash(account.password, {
      type: argon2.argon2id,
    });

    await prisma.user.upsert({
      where: { username: account.username },
      update: {
        passwordHash,
        role: account.role,
        departmentId: account.departmentId,
        isActive: true,
      },
      create: {
        username: account.username,
        passwordHash,
        role: account.role,
        departmentId: account.departmentId,
        isActive: true,
      },
    });
  }

  console.log('5 test accounts created');

  // 3. Categories
  const categories = [
    {
      nameTR: 'Kat Hizmetleri',
      nameEN: 'housekeeping',
      slaTargetMinutes: 30,
      departmentId: housekeeping.id,
    },
    {
      nameTR: 'Teknik Servis',
      nameEN: 'technical',
      slaTargetMinutes: 30,
      departmentId: technical.id,
    },
    {
      nameTR: 'Oda Servisi',
      nameEN: 'roomService',
      slaTargetMinutes: 45,
      departmentId: roomService.id,
    },
  ];

  for (const category of categories) {
    const existing = await prisma.category.findFirst({
      where: { nameEN: category.nameEN },
    });

    if (existing) {
      await prisma.category.update({
        where: { id: existing.id },
        data: {
          ...category,
          isActive: true,
        },
      });
    } else {
      await prisma.category.create({
        data: {
          ...category,
          isActive: true,
        },
      });
    }
  }

  console.log('3 categories created');

  // 4. Test rooms
  for (const roomNumber of ['101', '102']) {
    await prisma.room.upsert({
      where: { roomNumber },
      update: { isActive: true },
      create: {
        roomNumber,
        isActive: true,
      },
    });
  }

  console.log('2 rooms created');
  console.log('QRest seed completed successfully!');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
