const { Telegraf } = require('telegraf');
const prisma = require('../db/prisma');
const logger = require('../config/logger');
const {
  registerParticipant,
  getParticipantProfile,
} = require('../services/participantService');
const { handleMembershipUpdate } = require('../services/referralService');
const { getLeaderboard, getParticipantScore } = require('../services/scoringService');

/**
 * Creates and configures the Telegraf bot instance.
 */
function createBot(token, options = {}) {
  if (!token) {
    throw new Error('TELEGRAM_BOT_TOKEN is required to initialize the bot');
  }

  const bot = new Telegraf(token);
  const channelUsername = (options.channelUsername || process.env.TELEGRAM_CHANNEL_USERNAME || 'kihlot1').replace(/^@/, '');
  const channelChatId = `@${channelUsername}`;

  bot.start(async (ctx) => {
    try {
      const from = ctx.from;
      const { participant, alreadyRegistered } = await registerParticipant({
        telegramId: from.id,
        username: from.username || null,
        firstName: from.first_name || null,
        lastName: from.last_name || null,
        createInviteLink: async (code) => {
          const linkObj = await ctx.telegram.createChatInviteLink(channelChatId, {
            name: `ref_${code}`,
            creates_join_request: false,
          });
          return linkObj.invite_link;
        },
      });

      const greeting = alreadyRegistered
        ? `Welcome back, ${from.first_name || 'Participant'}! You are already registered.`
        : `Welcome to the Kihlot Scholarship Competition, ${from.first_name || 'Participant'}!`;

      await ctx.reply(
        `${greeting}\n\n` +
          `Your Referral Code: ${participant.referralCode}\n` +
          `Your Invite Link: ${participant.inviteLink || 'Pending'}\n\n` +
          `Commands: /mylink, /myscore, /leaderboard, /rules, /profile`
      );
    } catch (err) {
      logger.error({ err }, 'Error in /start command');
      await ctx.reply('Sorry, registration is currently unavailable. Please try again later.');
    }
  });

  bot.command('mylink', async (ctx) => {
    try {
      const profile = await getParticipantProfile(ctx.from.id);
      if (!profile) {
        await ctx.reply('You are not registered yet. Send /start to register.');
        return;
      }
      await ctx.reply(`Your personal invite link:\n${profile.inviteLink || 'Not generated yet'}`);
    } catch (err) {
      logger.error({ err }, 'Error in /mylink command');
      await ctx.reply('Could not retrieve your invite link. Please try again later.');
    }
  });

  bot.command('myscore', async (ctx) => {
    try {
      const score = await getParticipantScore(ctx.from.id);
      if (!score) {
        await ctx.reply('You are not registered yet. Send /start to register.');
        return;
      }

      await ctx.reply(
        `Your Score Breakdown\n\n` +
          `Rank: #${score.rank}\n` +
          `Verified Referrals: ${score.verifiedReferrals}\n` +
          `Referral Score: ${score.referralScore} / 70\n` +
          `Engagement Score: ${score.engagementScore} / 30\n` +
          `Final Score: ${score.finalScore} / 100`
      );
    } catch (err) {
      logger.error({ err }, 'Error in /myscore command');
      await ctx.reply('Could not load your score. Please try again later.');
    }
  });

  bot.command('leaderboard', async (ctx) => {
    try {
      const board = await getLeaderboard({ limit: 10 });
      if (!board.length) {
        await ctx.reply('No participants on the leaderboard yet.');
        return;
      }

      const lines = board.map(
        (entry, idx) =>
          `${idx + 1}. ${entry.firstName || entry.username || 'Participant'} — ${entry.finalScore} pts (${entry.verifiedReferrals} refs)`
      );

      await ctx.reply(`Kihlot Scholarship Leaderboard (Top 10)\n\n${lines.join('\n')}`);
    } catch (err) {
      logger.error({ err }, 'Error in /leaderboard command');
      await ctx.reply('Could not load the leaderboard. Please try again later.');
    }
  });

  bot.command('rules', async (ctx) => {
    await ctx.reply(
      `Kihlot 7-Day Digital Marketing Scholarship Rules\n\n` +
        `1. Register with /start to get your personal @${channelUsername} invite link.\n` +
        `2. Invite new members using your personal link. Only genuine new channel joins count.\n` +
        `3. Scoring: 70% Verified Referrals + 30% Community Engagement.\n` +
        `4. Top 2 verified participants win 100% free Digital Marketing training.\n` +
        `5. Leaving/rejoining or duplicate accounts are tracked and audited.`
    );
  });

  bot.command('profile', async (ctx) => {
    try {
      const profile = await getParticipantProfile(ctx.from.id);
      if (!profile) {
        await ctx.reply('You are not registered yet. Send /start to register.');
        return;
      }

      const verifiedCount = profile._count?.referralsMade ?? 0;
      await ctx.reply(
        `Participant Profile\n` +
          `Code: ${profile.referralCode}\n` +
          `Invite Link: ${profile.inviteLink || 'N/A'}\n` +
          `Verified Referrals: ${verifiedCount}\n` +
          `Eligible: ${profile.isEligible ? 'Yes' : 'No'}`
      );
    } catch (err) {
      logger.error({ err }, 'Error in /profile command');
      await ctx.reply('Could not load your profile. Please try again later.');
    }
  });

  bot.command('submit', async (ctx) => {
    try {
      const text = (ctx.message?.text || '').replace(/^\/submit(@\S+)?\s*/i, '').trim();
      if (!text) {
        await ctx.reply('Usage: /submit <your message>\nExample: /submit Excited to join the Kihlot Scholarship!');
        return;
      }

      const profile = await getParticipantProfile(ctx.from.id);
      if (!profile) {
        await ctx.reply('Please run /start first to register.');
        return;
      }

      await prisma.engagementSubmission.create({
        data: {
          competitionId: profile.competitionId,
          participantId: profile.id,
          type: 'COMMUNITY',
          content: text,
          status: 'PENDING',
        },
      });

      await ctx.reply('Your submission has been received and is pending admin review!');
    } catch (err) {
      logger.error({ err }, 'Error in /submit command');
      await ctx.reply('Could not submit your message. Please try again later.');
    }
  });

  bot.help(async (ctx) => {
    await ctx.reply(
      'Kihlot Scholarship Bot Commands:\n' +
        '/start - Register and get your personal referral link\n' +
        '/mylink - Get your personal invite link\n' +
        '/leaderboard - View top 10 participants\n' +
        '/rules - Read competition rules\n' +
        '/profile - View your profile\n' +
        '/submit <message> - Submit an engagement message for review\n' +
        '/help - Show this help message'
    );
  });

  bot.on('chat_member', async (ctx) => {
    try {
      const update = ctx.chatMember;
      if (!update) return;

      const chatUsername = (update.chat?.username || '').toLowerCase();
      if (chatUsername && chatUsername !== channelUsername.toLowerCase()) {
        return;
      }

      const newStatus = update.new_chat_member?.status;
      const user = update.new_chat_member?.user;
      if (!user || user.is_bot) return;

      const inviteLink = update.invite_link?.invite_link || null;
      const inviteLinkName = update.invite_link?.name || null;

      if (newStatus === 'member' || newStatus === 'administrator' || newStatus === 'creator') {
        await handleMembershipUpdate({
          inviteLink,
          inviteLinkName,
          telegramId: user.id,
          username: user.username || null,
          eventType: 'JOINED',
        });
      } else if (newStatus === 'left' || newStatus === 'kicked') {
        await handleMembershipUpdate({
          inviteLink,
          inviteLinkName,
          telegramId: user.id,
          username: user.username || null,
          eventType: 'LEFT',
        });
      }
    } catch (err) {
      logger.error({ err }, 'Error handling chat_member update');
    }
  });

  return bot;
}

module.exports = { createBot };
