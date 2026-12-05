
require('dotenv').config();
const env = require('./config/env');
const logger = require('./config/logger');
const { createApp } = require('./api/app');
const { createBot } = require('./bot/telegramBot');

const app = createApp();

app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, 'Kihlot Scholarship API listening');
});

if (env.TELEGRAM_BOT_TOKEN) {
  const bot = createBot(env.TELEGRAM_BOT_TOKEN);
  bot
    .launch({
      allowedUpdates: ['message', 'callback_query', 'chat_member', 'my_chat_member'],
    })
    .then(() => logger.info('Telegram bot launched'))
    .catch((err) => logger.error({ err }, 'Failed to launch Telegram bot'));

  process.once('SIGINT', () => bot.stop('SIGINT'));
  process.once('SIGTERM', () => bot.stop('SIGTERM'));
} else {
  logger.warn('TELEGRAM_BOT_TOKEN not set; Telegram bot not started');
}
