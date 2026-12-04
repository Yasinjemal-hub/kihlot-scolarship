const prisma = require('../db/prisma');

/**
 * Calculates referral score: (verifiedReferrals / maxVerifiedReferrals) * 70.
 */
function calculateReferralScore(verifiedReferrals, maxVerifiedReferrals) {
  if (!maxVerifiedReferrals || maxVerifiedReferrals <= 0) {
    return 0;
  }
  return Number(((verifiedReferrals / maxVerifiedReferrals) * 70).toFixed(2));
}

/**
 * Computes leaderboard for a competition.
 * Only eligible participants are ranked; ties are broken by verifiedReferrals desc, then createdAt asc.
 */
async function getLeaderboard({ competitionId, limit = 10, db = prisma } = {}) {
  const competition = competitionId
    ? await db.competition.findUnique({ where: { id: competitionId } })
    : await db.competition.findFirst({
        where: { status: { in: ['ACTIVE', 'FROZEN', 'COMPLETED', 'DRAFT'] } },
        orderBy: { createdAt: 'desc' },
      });

  if (!competition) {
    return [];
  }

  const participants = await db.participant.findMany({
    where: { competitionId: competition.id, isEligible: true },
    include: {
      _count: {
        select: { referralsMade: { where: { status: 'VERIFIED' } } },
      },
      scores: {
        select: { points: true },
      },
    },
  });

  const maxReferrals = participants.reduce(
    (max, p) => Math.max(max, p._count?.referralsMade ?? 0),
    0
  );

  const ranked = participants.map((p) => {
    const verifiedReferrals = p._count?.referralsMade ?? 0;
    const referralScore = calculateReferralScore(verifiedReferrals, maxReferrals);
    const rawEngagement = (p.scores || []).reduce((sum, s) => sum + s.points, 0);
    const engagementScore = Number(Math.min(30, rawEngagement).toFixed(2));
    const finalScore = Number((referralScore + engagementScore).toFixed(2));

    return {
      participantId: p.id,
      telegramId: p.telegramId,
      username: p.username,
      firstName: p.firstName,
      verifiedReferrals,
      referralScore,
      engagementScore,
      finalScore,
      createdAt: p.createdAt,
    };
  });

  ranked.sort((a, b) => {
    if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
    if (b.verifiedReferrals !== a.verifiedReferrals) {
      return b.verifiedReferrals - a.verifiedReferrals;
    }
    return new Date(a.createdAt) - new Date(b.createdAt);
  });

  return ranked.slice(0, limit);
}

/**
 * Gets a single participant's score breakdown.
 */
async function getParticipantScore(telegramId, { db = prisma } = {}) {
  const tgId = BigInt(telegramId);
  const participant = await db.participant.findUnique({
    where: { telegramId: tgId },
  });

  if (!participant) {
    return null;
  }

  const board = await getLeaderboard({
    competitionId: participant.competitionId,
    limit: 1000,
    db,
  });

  const index = board.findIndex((entry) => entry.participantId === participant.id);
  if (index === -1) {
    return null;
  }

  return {
    ...board[index],
    rank: index + 1,
  };
}

const ENGAGEMENT_TYPE_MAX_POINTS = {
  MOTIVATION: 10,
  CHALLENGE: 10,
  COMMUNITY: 10,
};

/**
 * Evaluates an engagement submission (0..10 per category, max 30 total) inside a transaction,
 * prevents duplicate scoring, and records an audit log.
 */
async function scoreEngagementSubmission({
  submissionId,
  adminId = null,
  points,
  feedback = null,
  status = 'APPROVED',
  db = prisma,
}) {
  if (typeof points !== 'number' || Number.isNaN(points) || points < 0 || points > 10) {
    throw new Error('Engagement points must be a number between 0 and 10 per submission');
  }

  return db.$transaction(async (tx) => {
    const submission = await tx.engagementSubmission.findUnique({
      where: { id: submissionId },
    });

    if (!submission) {
      throw new Error('Engagement submission not found');
    }

    const maxForType = ENGAGEMENT_TYPE_MAX_POINTS[submission.type] ?? 10;
    if (points > maxForType) {
      throw new Error(`Points for ${submission.type} cannot exceed ${maxForType}`);
    }

    if (tx.engagementScore?.findUnique) {
      const existingScore = await tx.engagementScore.findUnique({
        where: { submissionId },
      });
      if (existingScore) {
        throw new Error('Submission has already been scored');
      }
    }

    const updatedSubmission = await tx.engagementSubmission.update({
      where: { id: submissionId },
      data: {
        status,
        score: points,
        reviewNote: feedback,
        reviewedById: adminId,
        reviewedAt: new Date(),
      },
    });

    const engagementScore = await tx.engagementScore.create({
      data: {
        competitionId: submission.competitionId,
        participantId: submission.participantId,
        submissionId,
        scoredById: adminId,
        points,
        feedback,
      },
    });

    if (tx.auditLog?.create) {
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: 'ENGAGEMENT_SCORED',
          entityType: 'EngagementSubmission',
          entityId: submissionId,
          metadata: { points, status, participantId: submission.participantId },
        },
      });
    }

    return { submission: updatedSubmission, engagementScore };
  });
}

/**
 * Freezes competition records and returns the verified top winners.
 */
async function publishWinners({ competitionId, adminId = null, db = prisma }) {
  return db.$transaction(async (tx) => {
    const competition = await tx.competition.findUnique({
      where: { id: competitionId },
    });

    if (!competition) {
      throw new Error('Competition not found');
    }

    const board = await getLeaderboard({
      competitionId,
      limit: competition.winnerCount || 2,
      db: tx,
    });

    const updatedCompetition = await tx.competition.update({
      where: { id: competitionId },
      data: {
        status: 'COMPLETED',
        registrationOpen: false,
        recordsFrozenAt: competition.recordsFrozenAt || new Date(),
      },
    });

    if (tx.auditLog?.create) {
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: 'WINNERS_PUBLISHED',
          entityType: 'Competition',
          entityId: competitionId,
          metadata: {
            winnerIds: board.map((w) => w.participantId),
          },
        },
      });
    }

    return { competition: updatedCompetition, winners: board };
  });
}

module.exports = {
  calculateReferralScore,
  getLeaderboard,
  getParticipantScore,
  scoreEngagementSubmission,
  publishWinners,
};
