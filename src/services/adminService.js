const prisma = require('../db/prisma');
const { verifyPassword, signToken } = require('../utils/auth');
const { getLeaderboard } = require('./scoringService');

async function getActiveCompetition(competitionId, db = prisma) {
  if (competitionId) {
    return db.competition.findUnique({ where: { id: competitionId } });
  }
  return db.competition.findFirst({
    where: { status: { in: ['ACTIVE', 'FROZEN', 'COMPLETED', 'DRAFT'] } },
    orderBy: { createdAt: 'desc' },
  });
}

async function loginAdmin({ email, password, db = prisma }) {
  if (!email || !password) {
    const err = new Error('Email and password are required');
    err.status = 400;
    throw err;
  }

  const admin = await db.admin.findUnique({
    where: { email: email.trim().toLowerCase() },
  });

  if (!admin || !admin.isActive || !verifyPassword(password, admin.passwordHash)) {
    const err = new Error('Invalid email or password');
    err.status = 401;
    throw err;
  }

  const token = signToken({
    sub: admin.id,
    email: admin.email,
    role: admin.role,
  });

  return {
    token,
    admin: {
      id: admin.id,
      email: admin.email,
      fullName: admin.fullName,
      role: admin.role,
    },
  };
}

async function getDashboardOverview({ competitionId, db = prisma } = {}) {
  const competition = await getActiveCompetition(competitionId, db);
  if (!competition) {
    return {
      competition: null,
      stats: {
        totalParticipants: 0,
        verifiedParticipants: 0,
        eligibleParticipants: 0,
        totalSubscribers: 0,
        newSubscribers: 0,
        totalReferrals: 0,
        verifiedReferrals: 0,
        pendingSubmissions: 0,
        subscriberTarget: 0,
        progressPercent: 0,
      },
    };
  }

  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [
    totalParticipants,
    verifiedParticipants,
    eligibleParticipants,
    totalReferrals,
    verifiedReferrals,
    pendingSubmissions,
    newSubscribers,
  ] = await Promise.all([
    db.participant.count({ where: { competitionId: competition.id } }),
    db.participant.count({ where: { competitionId: competition.id, isVerified: true } }),
    db.participant.count({ where: { competitionId: competition.id, isEligible: true } }),
    db.referral.count({ where: { competitionId: competition.id } }),
    db.referral.count({ where: { competitionId: competition.id, status: 'VERIFIED' } }),
    db.engagementSubmission.count({ where: { competitionId: competition.id, status: 'PENDING' } }),
    db.membershipEvent.count({
      where: {
        competitionId: competition.id,
        eventType: { in: ['JOINED', 'REJOINED'] },
        occurredAt: { gte: since24h },
      },
    }),
  ]);

  const totalSubscribers = verifiedParticipants + verifiedReferrals;
  const target = competition.subscriberTarget || 0;
  const progressPercent =
    target > 0 ? Number(Math.min(100, (verifiedReferrals / target) * 100).toFixed(1)) : 0;

  return {
    competition,
    stats: {
      totalParticipants,
      verifiedParticipants,
      eligibleParticipants,
      totalSubscribers,
      newSubscribers,
      totalReferrals,
      verifiedReferrals,
      pendingSubmissions,
      subscriberTarget: target,
      progressPercent,
    },
  };
}

async function getAdminLeaderboard({ competitionId, limit = 50, db = prisma } = {}) {
  const rows = await getLeaderboard({ competitionId, limit, db });
  return rows.map((row, index) => ({
    rank: index + 1,
    ...row,
    telegramId: row.telegramId != null ? row.telegramId.toString() : null,
  }));
}

async function getParticipants({ competitionId, search = '', page = 1, limit = 25, db = prisma } = {}) {
  const competition = await getActiveCompetition(competitionId, db);
  if (!competition) {
    return { items: [], total: 0, page, limit };
  }

  const where = { competitionId: competition.id };
  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { username: { contains: q, mode: 'insensitive' } },
      { firstName: { contains: q, mode: 'insensitive' } },
      { lastName: { contains: q, mode: 'insensitive' } },
      { referralCode: { contains: q, mode: 'insensitive' } },
    ];
  }

  const skip = (Math.max(1, page) - 1) * limit;
  const [items, total] = await Promise.all([
    db.participant.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { referralsMade: { where: { status: 'VERIFIED' } } },
        },
        scores: {
          select: { points: true },
        },
      },
    }),
    db.participant.count({ where }),
  ]);

  return {
    items: items.map((p) => ({
      id: p.id,
      telegramId: p.telegramId.toString(),
      username: p.username,
      firstName: p.firstName,
      lastName: p.lastName,
      referralCode: p.referralCode,
      isVerified: p.isVerified,
      isEligible: p.isEligible,
      verifiedReferrals: p._count?.referralsMade ?? 0,
      engagementPoints: Number(
        Math.min(30, (p.scores || []).reduce((sum, s) => sum + s.points, 0)).toFixed(2)
      ),
      createdAt: p.createdAt,
    })),
    total,
    page,
    limit,
  };
}

async function updateParticipantEligibility({ participantId, isEligible, isVerified, adminId, db = prisma }) {
  const data = {};
  if (typeof isEligible === 'boolean') data.isEligible = isEligible;
  if (typeof isVerified === 'boolean') data.isVerified = isVerified;

  const updated = await db.participant.update({
    where: { id: participantId },
    data,
  });

  await db.auditLog.create({
    data: {
      actorId: adminId || null,
      action: 'PARTICIPANT_UPDATED',
      entityType: 'Participant',
      entityId: participantId,
      metadata: data,
    },
  });

  return {
    ...updated,
    telegramId: updated.telegramId.toString(),
  };
}

async function getEngagementSubmissions({ competitionId, status, page = 1, limit = 25, db = prisma } = {}) {
  const competition = await getActiveCompetition(competitionId, db);
  if (!competition) {
    return { items: [], total: 0, page, limit };
  }

  const where = { competitionId: competition.id };
  if (status && ['PENDING', 'APPROVED', 'REJECTED'].includes(status)) {
    where.status = status;
  }

  const skip = (Math.max(1, page) - 1) * limit;
  const [items, total] = await Promise.all([
    db.engagementSubmission.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        participant: {
          select: {
            id: true,
            telegramId: true,
            username: true,
            firstName: true,
          },
        },
        reviewedBy: {
          select: { id: true, fullName: true, email: true },
        },
      },
    }),
    db.engagementSubmission.count({ where }),
  ]);

  return {
    items: items.map((s) => ({
      ...s,
      participant: s.participant
        ? { ...s.participant, telegramId: s.participant.telegramId.toString() }
        : null,
    })),
    total,
    page,
    limit,
  };
}

async function reviewEngagementSubmission({
  submissionId,
  status,
  points = 0,
  reviewNote = null,
  adminId,
  db = prisma,
}) {
  if (!['APPROVED', 'REJECTED'].includes(status)) {
    const err = new Error('Status must be APPROVED or REJECTED');
    err.status = 400;
    throw err;
  }

  const numericPoints = status === 'APPROVED' ? Math.max(0, Math.min(30, Number(points) || 0)) : 0;

  const submission = await db.engagementSubmission.update({
    where: { id: submissionId },
    data: {
      status,
      score: numericPoints,
      reviewNote,
      reviewedById: adminId || null,
      reviewedAt: new Date(),
    },
  });

  if (status === 'APPROVED') {
    await db.engagementScore.upsert({
      where: { submissionId: submission.id },
      update: {
        points: numericPoints,
        feedback: reviewNote,
        scoredById: adminId || null,
      },
      create: {
        competitionId: submission.competitionId,
        participantId: submission.participantId,
        submissionId: submission.id,
        scoredById: adminId || null,
        points: numericPoints,
        feedback: reviewNote,
      },
    });
  } else {
    await db.engagementScore.deleteMany({
      where: { submissionId: submission.id },
    });
  }

  await db.auditLog.create({
    data: {
      actorId: adminId || null,
      action: `ENGAGEMENT_${status}`,
      entityType: 'EngagementSubmission',
      entityId: submission.id,
      metadata: { points: numericPoints, reviewNote },
    },
  });

  return submission;
}

async function updateCompetitionSettings({
  competitionId,
  status,
  registrationOpen,
  subscriberTarget,
  winnerCount,
  freezeRecords,
  adminId,
  db = prisma,
}) {
  const competition = await getActiveCompetition(competitionId, db);
  if (!competition) {
    const err = new Error('Competition not found');
    err.status = 404;
    throw err;
  }

  const data = {};
  if (status && ['DRAFT', 'ACTIVE', 'FROZEN', 'COMPLETED'].includes(status)) {
    data.status = status;
  }
  if (typeof registrationOpen === 'boolean') {
    data.registrationOpen = registrationOpen;
  }
  if (typeof subscriberTarget === 'number' && subscriberTarget > 0) {
    data.subscriberTarget = subscriberTarget;
  }
  if (typeof winnerCount === 'number' && winnerCount > 0) {
    data.winnerCount = winnerCount;
  }
  if (freezeRecords === true) {
    data.status = 'FROZEN';
    data.recordsFrozenAt = new Date();
  }

  const updated = await db.competition.update({
    where: { id: competition.id },
    data,
  });

  await db.auditLog.create({
    data: {
      actorId: adminId || null,
      action: 'COMPETITION_UPDATED',
      entityType: 'Competition',
      entityId: competition.id,
      metadata: data,
    },
  });

  return updated;
}

async function getAuditLogs({ limit = 30, db = prisma } = {}) {
  return db.auditLog.findMany({
    take: limit,
    orderBy: { createdAt: 'desc' },
    include: {
      actor: {
        select: { id: true, fullName: true, email: true },
      },
    },
  });
}

async function getFinalWinners({ competitionId, db = prisma } = {}) {
  const competition = await getActiveCompetition(competitionId, db);
  if (!competition) {
    return { competition: null, winners: [] };
  }
  const winnerCount = competition.winnerCount || 2;
  const winners = await getAdminLeaderboard({
    competitionId: competition.id,
    limit: winnerCount,
    db,
  });
  return { competition, winners };
}

async function finalizeCompetitionWinners({ competitionId, adminId, db = prisma } = {}) {
  const competition = await getActiveCompetition(competitionId, db);
  if (!competition) {
    const err = new Error('Competition not found');
    err.status = 404;
    throw err;
  }

  const updated = await db.competition.update({
    where: { id: competition.id },
    data: {
      status: 'COMPLETED',
      recordsFrozenAt: competition.recordsFrozenAt || new Date(),
      registrationOpen: false,
    },
  });

  const winners = await getAdminLeaderboard({
    competitionId: competition.id,
    limit: updated.winnerCount || 2,
    db,
  });

  await db.auditLog.create({
    data: {
      actorId: adminId || null,
      action: 'COMPETITION_FINALIZED',
      entityType: 'Competition',
      entityId: competition.id,
      metadata: {
        winnerIds: winners.map((w) => w.participantId),
      },
    },
  });

  return { competition: updated, winners };
}

module.exports = {
  loginAdmin,
  getDashboardOverview,
  getAdminLeaderboard,
  getParticipants,
  updateParticipantEligibility,
  getEngagementSubmissions,
  reviewEngagementSubmission,
  updateCompetitionSettings,
  getAuditLogs,
  getFinalWinners,
  finalizeCompetitionWinners,
};
