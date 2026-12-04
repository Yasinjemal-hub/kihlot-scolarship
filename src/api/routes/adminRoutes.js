const express = require('express');
const adminService = require('../../services/adminService');
const { requireAdmin } = require('../middlewares/adminAuth');

function createAdminRouter({ service = adminService, authMiddleware = requireAdmin } = {}) {
  const router = express.Router();

  router.post('/auth/login', async (req, res, next) => {
    try {
      const { email, password } = req.body || {};
      const result = await service.loginAdmin({ email, password });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.use(authMiddleware);

  router.get('/auth/me', (req, res) => {
    res.json({ admin: req.admin });
  });

  router.get('/overview', async (req, res, next) => {
    try {
      const data = await service.getDashboardOverview({ competitionId: req.query.competitionId });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.get('/leaderboard', async (req, res, next) => {
    try {
      const limit = req.query.limit ? Number(req.query.limit) : 50;
      const items = await service.getAdminLeaderboard({
        competitionId: req.query.competitionId,
        limit,
      });
      res.json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.get('/participants', async (req, res, next) => {
    try {
      const data = await service.getParticipants({
        competitionId: req.query.competitionId,
        search: req.query.search || '',
        page: req.query.page ? Number(req.query.page) : 1,
        limit: req.query.limit ? Number(req.query.limit) : 25,
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/participants/:id/eligibility', async (req, res, next) => {
    try {
      const { isEligible, isVerified } = req.body || {};
      const updated = await service.updateParticipantEligibility({
        participantId: req.params.id,
        isEligible,
        isVerified,
        adminId: req.admin.id,
      });
      res.json({ participant: updated });
    } catch (err) {
      next(err);
    }
  });

  router.get('/engagements', async (req, res, next) => {
    try {
      const data = await service.getEngagementSubmissions({
        competitionId: req.query.competitionId,
        status: req.query.status,
        page: req.query.page ? Number(req.query.page) : 1,
        limit: req.query.limit ? Number(req.query.limit) : 25,
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.post('/engagements/:id/review', async (req, res, next) => {
    try {
      const { status, points, reviewNote } = req.body || {};
      const submission = await service.reviewEngagementSubmission({
        submissionId: req.params.id,
        status,
        points,
        reviewNote,
        adminId: req.admin.id,
      });
      res.json({ submission });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/competition', async (req, res, next) => {
    try {
      const {
        competitionId,
        status,
        registrationOpen,
        subscriberTarget,
        winnerCount,
        freezeRecords,
      } = req.body || {};
      const competition = await service.updateCompetitionSettings({
        competitionId,
        status,
        registrationOpen,
        subscriberTarget: subscriberTarget !== undefined ? Number(subscriberTarget) : undefined,
        winnerCount: winnerCount !== undefined ? Number(winnerCount) : undefined,
        freezeRecords,
        adminId: req.admin.id,
      });
      res.json({ competition });
    } catch (err) {
      next(err);
    }
  });

  router.get('/audit-logs', async (req, res, next) => {
    try {
      const limit = req.query.limit ? Number(req.query.limit) : 30;
      const items = await service.getAuditLogs({ limit });
      res.json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.get('/winners', async (req, res, next) => {
    try {
      const data = await service.getFinalWinners({ competitionId: req.query.competitionId });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.post('/winners/finalize', async (req, res, next) => {
    try {
      const data = await service.finalizeCompetitionWinners({
        competitionId: req.body?.competitionId,
        adminId: req.admin.id,
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createAdminRouter };
