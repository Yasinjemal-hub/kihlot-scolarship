const prisma = require('../db/prisma');

/**
 * Handles Telegram chat_member updates idempotently inside a transaction.
 * - Does not count existing subscribers as new referrals.
 * - Verifies inviteLink belongs to a registered referrer.
 * - Records MembershipEvent (JOINED, LEFT, REJOINED).
 */
async function handleMembershipUpdate({
  competitionId,
  inviteLink = null,
  inviteLinkName = null,
  telegramId,
  username = null,
  eventType,
  isExistingSubscriber = false,
  db = prisma,
}) {
  if (!telegramId || !eventType) {
    throw new Error('telegramId and eventType are required');
  }

  const tgId = BigInt(telegramId);

  return db.$transaction(async (tx) => {
    const competition = competitionId
      ? await tx.competition.findUnique({ where: { id: competitionId } })
      : await tx.competition.findFirst({
          where: { status: { in: ['ACTIVE', 'DRAFT'] } },
          orderBy: { createdAt: 'desc' },
        });

    if (!competition) {
      throw new Error('No active competition found');
    }

    const existingReferral = await tx.referral.findUnique({
      where: {
        competitionId_referredTelegramId: {
          competitionId: competition.id,
          referredTelegramId: tgId,
        },
      },
    });

    // If user leaves, update referral status to LEFT if one exists
    if (eventType === 'LEFT') {
      if (existingReferral && existingReferral.status !== 'LEFT') {
        await tx.referral.update({
          where: { id: existingReferral.id },
          data: { status: 'LEFT', leftAt: new Date() },
        });
      }

      const event = await tx.membershipEvent.create({
        data: {
          competitionId: competition.id,
          referralId: existingReferral ? existingReferral.id : null,
          telegramId: tgId,
          eventType: 'LEFT',
        },
      });

      if (tx.auditLog?.create) {
        await tx.auditLog.create({
          data: {
            action: 'REFERRAL_LEFT',
            entityType: 'Referral',
            entityId: existingReferral ? existingReferral.id : null,
            metadata: { telegramId: tgId.toString(), competitionId: competition.id },
          },
        });
      }

      return { status: 'left_recorded', event, referral: existingReferral };
    }

    // Handle JOINED / REJOINED
    if (existingReferral) {
      // Idempotent: if already VERIFIED, do not duplicate
      if (existingReferral.status === 'VERIFIED') {
        return { status: 'duplicate_ignored', referral: existingReferral };
      }

      // Rejoined after leaving
      const updated = await tx.referral.update({
        where: { id: existingReferral.id },
        data: { status: 'VERIFIED', verifiedAt: new Date() },
      });

      const event = await tx.membershipEvent.create({
        data: {
          competitionId: competition.id,
          referralId: updated.id,
          telegramId: tgId,
          eventType: 'REJOINED',
        },
      });

      if (tx.auditLog?.create) {
        await tx.auditLog.create({
          data: {
            action: 'REFERRAL_REJOINED',
            entityType: 'Referral',
            entityId: updated.id,
            metadata: { telegramId: tgId.toString(), competitionId: competition.id },
          },
        });
      }

      return { status: 'rejoined_verified', referral: updated, event };
    }

    // Do not count existing channel subscribers as new referrals
    if (isExistingSubscriber) {
      const event = await tx.membershipEvent.create({
        data: {
          competitionId: competition.id,
          referralId: null,
          telegramId: tgId,
          eventType: 'JOINED',
        },
      });
      return { status: 'existing_subscriber_ignored', event, referral: null };
    }

    // Verify inviteLink (or inviteLinkName `ref_<code>`) belongs to a registered participant
    let referrer = null;
    if (inviteLink) {
      referrer = await tx.participant.findFirst({
        where: { competitionId: competition.id, inviteLink },
      });
    }
    if (!referrer && inviteLinkName && inviteLinkName.startsWith('ref_')) {
      const referralCode = inviteLinkName.slice(4);
      if (referralCode) {
        referrer = await tx.participant.findFirst({
          where: { competitionId: competition.id, referralCode },
        });
      }
    }

    if (!referrer || referrer.telegramId === tgId) {
      const event = await tx.membershipEvent.create({
        data: {
          competitionId: competition.id,
          referralId: null,
          telegramId: tgId,
          eventType: 'JOINED',
        },
      });
      return { status: 'no_valid_referrer', event, referral: null };
    }

    const referral = await tx.referral.create({
      data: {
        competitionId: competition.id,
        referrerId: referrer.id,
        referredTelegramId: tgId,
        referredUsername: username,
        status: 'VERIFIED',
        joinedAt: new Date(),
        verifiedAt: new Date(),
      },
    });

    const event = await tx.membershipEvent.create({
      data: {
        competitionId: competition.id,
        referralId: referral.id,
        telegramId: tgId,
        eventType: 'JOINED',
      },
    });

    if (tx.auditLog?.create) {
      await tx.auditLog.create({
        data: {
          action: 'REFERRAL_VERIFIED',
          entityType: 'Referral',
          entityId: referral.id,
          metadata: {
            referrerId: referrer.id,
            referredTelegramId: tgId.toString(),
            competitionId: competition.id,
          },
        },
      });
    }

    return { status: 'referral_verified', referral, event };
  });
}

module.exports = { handleMembershipUpdate };
