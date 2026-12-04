import { describe, it, expect, vi, beforeEach } from 'vitest';
const {
  scoreEngagementSubmission,
  publishWinners,
} = require('../src/services/scoringService');

describe('Phase 5: Scholarship Scoring Engine', () => {
  let mockTx;
  let mockDb;

  beforeEach(() => {
    mockTx = {
      engagementSubmission: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'sub_1',
          competitionId: 'comp_1',
          participantId: 'part_1',
          type: 'MOTIVATION',
        }),
        update: vi.fn().mockImplementation(async ({ data }) => ({ id: 'sub_1', ...data })),
      },
      engagementScore: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }) => ({ id: 'score_1', ...data })),
      },
      competition: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'comp_1',
          winnerCount: 2,
          recordsFrozenAt: null,
        }),
        update: vi.fn().mockImplementation(async ({ data }) => ({ id: 'comp_1', ...data })),
      },
      participant: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'p1',
            telegramId: BigInt(1),
            firstName: 'Winner1',
            _count: { referralsMade: 20 },
            scores: [{ points: 25 }],
            createdAt: new Date('2026-12-01T00:00:00Z'),
          },
          {
            id: 'p2',
            telegramId: BigInt(2),
            firstName: 'Winner2',
            _count: { referralsMade: 10 },
            scores: [{ points: 30 }],
            createdAt: new Date('2026-12-01T01:00:00Z'),
          },
          {
            id: 'p3',
            telegramId: BigInt(3),
            firstName: 'RunnerUp',
            _count: { referralsMade: 5 },
            scores: [{ points: 10 }],
            createdAt: new Date('2026-12-01T02:00:00Z'),
          },
        ]),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'log_1' }),
      },
    };

    mockDb = {
      $transaction: (fn) => fn(mockTx),
    };
  });

  it('scores an engagement submission within 0..10 and logs audit', async () => {
    const res = await scoreEngagementSubmission({
      submissionId: 'sub_1',
      adminId: 'admin_1',
      points: 9,
      feedback: 'Great community contribution',
      db: mockDb,
    });

    expect(res.submission.score).toBe(9);
    expect(res.engagementScore.points).toBe(9);
    expect(mockTx.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('rejects engagement scores outside 0..10 and prevents duplicate scoring', async () => {
    await expect(
      scoreEngagementSubmission({ submissionId: 'sub_1', points: 15, db: mockDb })
    ).rejects.toThrow('between 0 and 10');

    await expect(
      scoreEngagementSubmission({ submissionId: 'sub_1', points: -5, db: mockDb })
    ).rejects.toThrow('between 0 and 10');

    mockTx.engagementScore.findUnique.mockResolvedValue({ id: 'score_existing' });
    await expect(
      scoreEngagementSubmission({ submissionId: 'sub_1', points: 8, db: mockDb })
    ).rejects.toThrow('already been scored');
  });

  it('publishes top 2 winners and freezes competition', async () => {
    const res = await publishWinners({
      competitionId: 'comp_1',
      adminId: 'admin_1',
      db: mockDb,
    });

    expect(res.winners).toHaveLength(2);
    expect(res.winners[0].participantId).toBe('p1');
    expect(res.winners[1].participantId).toBe('p2');
    expect(res.competition.status).toBe('COMPLETED');
    expect(res.competition.registrationOpen).toBe(false);
    expect(mockTx.auditLog.create).toHaveBeenCalledTimes(1);
  });
});
