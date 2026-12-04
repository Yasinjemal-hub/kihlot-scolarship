
require('dotenv').config();
const env = require('./config/env');
const logger = require('./config/logger');
const { createApp } = require('./api/app');

const app = createApp();

app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, 'Kihlot Scholarship API listening');
});
