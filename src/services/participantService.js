const crypto = require('crypto');
const prisma = require('../db/prisma');

/**
 * Generates a short, URL-safe referral code.
 */
function generateReferralCode() {
  return `KHL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

/**
 * Registers a Telegram user in the active competition, preventing duplicates.
 * Uses a database transaction to ensure atomicity.
 */
async function registerParticipant({
  competitionId,
  telegramId,
  username = null,
  firstName = null,
  lastName = null,
  createInviteLink = null,
  db = prisma,
}) {
  if (!telegramId) {
    throw new Error('telegramId is required');
  }

  const tgId = BigInt(telegramId);

  return db.$transaction(async (tx) => {
    const existing = await tx.participant.findUnique({
      where: { telegramId: tgId },
    });

    if (existing) {
      return { participant: existing, alreadyRegistered: true };
    }

    const competition = competitionId
      ? await tx.competition.findUnique({ where: { id: competitionId } })
      : await tx.competition.findFirst({
          where: { status: { in: ['ACTIVE', 'DRAFT'] } },
          orderBy: { createdAt: 'desc' },
        });

    if (!competition) {
      throw new Error('No active competition found');
    }

    if (!competition.registrationOpen) {
      throw new Error('Competition registration is closed');
    }

    const referralCode = generateReferralCode();
    let inviteLink = null;
    if (typeof createInviteLink === 'function') {
      inviteLink = await createInviteLink(referralCode);
    }

    const participant = await tx.participant.create({
      data: {
        competitionId: competition.id,
        telegramId: tgId,
        username,
        firstName,
        lastName,
        referralCode,
        inviteLink,
      },
    });

    return { participant, alreadyRegistered: false };
  });
}

/**
 * Fetches a participant's profile with verified referral count.
 */
async function getParticipantProfile(telegramId) {
  const tgId = BigInt(telegramId);
  const participant = await prisma.participant.findUnique({
    where: { telegramId: tgId },
    include: {
      competition: true,
      _count: {
        select: {
          referralsMade: {
            where: { status: 'VERIFIED' },
          },
        },
      },
    },
  });

  return participant;
}

module.exports = {
  generateReferralCode,
  registerParticipant,
  getParticipantProfile,
};
