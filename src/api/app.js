const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const env = require('../config/env');
const prisma = require('../db/prisma');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');
const { createRateLimiter } = require('./middlewares/rateLimiter');
const { createAdminRouter } = require('./routes/adminRoutes');

function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', async (_req, res) => {
    let dbStatus = 'disconnected';
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbStatus = 'connected';
    } catch {
      dbStatus = 'disconnected';
    }

    res.status(200).json({
      status: 'ok',
      service: 'kihlot-scholarship-system',
      database: dbStatus,
      timestamp: new Date().toISOString(),
    });
  });

  const loginLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: 'Too many login attempts, please try again later.',
  });
  const apiLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 120,
  });

  app.use('/api/admin/auth/login', loginLimiter);
  app.use('/api/admin', apiLimiter, createAdminRouter());
  app.use('/admin', express.static(path.join(__dirname, '../../public/admin')));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
