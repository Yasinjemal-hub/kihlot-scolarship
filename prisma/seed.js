require('dotenv/config');
const prisma = require('../src/db/prisma');
const { hashPassword } = require('../src/utils/auth');

async function main() {
  const existingCompetition = await prisma.competition.findFirst({
    where: { name: 'Kihlot 7-Day Digital Marketing Scholarship' },
  });

  if (!existingCompetition) {
    const startDate = new Date();
    const endDate = new Date(startDate.getTime() + 7 * 24 * 60 * 60 * 1000);

    await prisma.competition.create({
      data: {
        name: 'Kihlot 7-Day Digital Marketing Scholarship',
        startDate,
        endDate,
        status: 'DRAFT',
        subscriberTarget: 2000,
        winnerCount: 2,
        registrationOpen: true,
      },
    });
  }

  const existingAdmin = await prisma.admin.findUnique({
    where: { email: 'admin@kihlot.org' },
  });

  if (!existingAdmin) {
    await prisma.admin.create({
      data: {
        email: 'admin@kihlot.org',
        passwordHash: hashPassword('Admin@123456'),
        fullName: 'Kihlot Super Admin',
        role: 'SUPER_ADMIN',
        isActive: true,
      },
    });
  }
}

main()
  .catch((err) => {
    console.error('Database seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
