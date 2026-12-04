import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
const { hashPassword, verifyPassword, signToken, verifyToken } = require('../src/utils/auth');
const {
  loginAdmin,
  getDashboardOverview,
  reviewEngagementSubmission,
} = require('../src/services/adminService');
const { createAdminRouter } = require('../src/api/routes/adminRoutes');
const { createApp } = require('../src/api/app');

describe('Phase 6: Admin Auth & Dashboard API', () => {
  it('hashes and verifies passwords with scrypt', () => {
    const hash = hashPassword('Secret123!');
    expect(verifyPassword('Secret123!', hash)).toBe(true);
    expect(verifyPassword('WrongPass', hash)).toBe(false);
  });

  it('signs and verifies JWT tokens', () => {
    const token = signToken({ sub: 'admin-1', role: 'SUPER_ADMIN' });
    const decoded = verifyToken(token);
    expect(decoded.sub).toBe('admin-1');
    expect(decoded.role).toBe('SUPER_ADMIN');
  });

  it('loginAdmin returns token and admin profile on valid credentials', async () => {
    const passwordHash = hashPassword('Admin@123456');
    const mockDb = {
      admin: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'adm_1',
          email: 'admin@kihlot.org',
          passwordHash,
          fullName: 'Kihlot Admin',
          role: 'SUPER_ADMIN',
          isActive: true,
        }),
      },
    };

    const result = await loginAdmin({
      email: 'admin@kihlot.org',
      password: 'Admin@123456',
      db: mockDb,
    });

    expect(result.token).toBeTypeOf('string');
    expect(result.admin.email).toBe('admin@kihlot.org');
  });

  it('getDashboardOverview computes subscriber target progress', async () => {
    const mockDb = {
      competition: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'comp_1',
          status: 'ACTIVE',
          subscriberTarget: 2000,
        }),
      },
      participant: {
        count: vi.fn().mockResolvedValueOnce(100).mockResolvedValueOnce(80).mockResolvedValueOnce(95),
      },
      referral: {
        count: vi.fn().mockResolvedValueOnce(600).mockResolvedValueOnce(500),
      },
      engagementSubmission: {
        count: vi.fn().mockResolvedValueOnce(12),
      },
      membershipEvent: {
        count: vi.fn().mockResolvedValueOnce(15),
      },
    };

    const overview = await getDashboardOverview({ db: mockDb });
    expect(overview.stats.totalParticipants).toBe(100);
    expect(overview.stats.verifiedReferrals).toBe(500);
    expect(overview.stats.progressPercent).toBe(25);
  });

  it('reviewEngagementSubmission approves submission and upserts score', async () => {
    const mockDb = {
      engagementSubmission: {
        update: vi.fn().mockResolvedValue({
          id: 'sub_1',
          competitionId: 'comp_1',
          participantId: 'part_1',
          status: 'APPROVED',
          score: 15,
        }),
      },
      engagementScore: {
        upsert: vi.fn().mockResolvedValue({ id: 'score_1', points: 15 }),
        deleteMany: vi.fn(),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'log_1' }),
      },
    };

    const res = await reviewEngagementSubmission({
      submissionId: 'sub_1',
      status: 'APPROVED',
      points: 15,
      reviewNote: 'Great post',
      adminId: 'adm_1',
      db: mockDb,
    });

    expect(res.status).toBe('APPROVED');
    expect(mockDb.engagementScore.upsert).toHaveBeenCalledTimes(1);
    expect(mockDb.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('blocks unauthenticated requests to /api/admin/overview', async () => {
    const app = createApp();
    const res = await request(app).get('/api/admin/overview');
    expect(res.status).toBe(401);
  });

  it('serves the admin dashboard HTML at /admin/', async () => {
    const app = createApp();
    const res = await request(app).get('/admin/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Kihlot Scholarship Admin Dashboard');
  });

  it('routes authenticated /api/admin/overview requests to adminService', async () => {
    const app = express();
    app.use(express.json());
    const mockService = {
      loginAdmin: vi.fn(),
      getDashboardOverview: vi.fn().mockResolvedValue({
        competition: { id: 'comp_1', status: 'ACTIVE' },
        stats: { totalParticipants: 5 },
      }),
    };
    const mockAuth = (req, _res, next) => {
      req.admin = { id: 'adm_1', role: 'SUPER_ADMIN' };
      next();
    };

    app.use('/api/admin', createAdminRouter({ service: mockService, authMiddleware: mockAuth }));
    const res = await request(app).get('/api/admin/overview');
    expect(res.status).toBe(200);
    expect(res.body.stats.totalParticipants).toBe(5);
  });
});
