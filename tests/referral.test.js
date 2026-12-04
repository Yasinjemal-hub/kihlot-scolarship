import { describe, it, expect, vi, beforeEach } from 'vitest';

const { handleMembershipUpdate } = require('../src/services/referralService');
const { calculateReferralScore, getLeaderboard } = require('../src/services/scoringService');

describe('Phase 4: Referral Attribution & Scoring', () => {
  let mockTx;
  let mockDb;

  beforeEach(() => {
    mockTx = {
      competition: {
        findUnique: vi.fn(),
        findFirst: vi.fn().mockResolvedValue({ id: 'comp_1', status: 'ACTIVE' }),
      },
      referral: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }) => ({ id: 'ref_1', ...data })),
        update: vi.fn().mockImplementation(async ({ data }) => ({ id: 'ref_1', ...data })),
      },
      participant: {
        findFirst: vi.fn(),
      },
      membershipEvent: {
        create: vi.fn().mockImplementation(async ({ data }) => ({ id: 'evt_1', ...data })),
      },
      auditLog: {
        create: vi.fn().mockImplementation(async ({ data }) => ({ id: 'log_1', ...data })),
      },
    };

    mockDb = {
      $transaction: (fn) => fn(mockTx),
      competition: {
        findFirst: vi.fn().mockResolvedValue({ id: 'comp_1', status: 'ACTIVE' }),
      },
      participant: {
        findMany: vi.fn(),
      },
    };
  });

  it('attributes a new referral when inviteLink belongs to a registered participant', async () => {
    mockTx.participant.findFirst.mockResolvedValue({
      id: 'part_referrer',
      telegramId: BigInt(111),
    });

    const res = await handleMembershipUpdate({
      inviteLink: 'https://t.me/+abc123',
      telegramId: 222,
      username: 'new_member',
      eventType: 'JOINED',
      db: mockDb,
    });

    expect(res.status).toBe('referral_verified');
    expect(mockTx.referral.create).toHaveBeenCalledTimes(1);
    expect(mockTx.membershipEvent.create).toHaveBeenCalledTimes(1);
  });

  it('handles duplicate JOINED events idempotently', async () => {
    mockTx.referral.findUnique.mockResolvedValue({
      id: 'ref_1',
      status: 'VERIFIED',
    });

    const res = await handleMembershipUpdate({
      inviteLink: 'https://t.me/+abc123',
      telegramId: 222,
      eventType: 'JOINED',
      db: mockDb,
    });

    expect(res.status).toBe('duplicate_ignored');
    expect(mockTx.referral.create).not.toHaveBeenCalled();
  });

  it('does not count existing subscribers as new referrals', async () => {
    const res = await handleMembershipUpdate({
      inviteLink: 'https://t.me/+abc123',
      telegramId: 333,
      eventType: 'JOINED',
      isExistingSubscriber: true,
      db: mockDb,
    });

    expect(res.status).toBe('existing_subscriber_ignored');
    expect(mockTx.referral.create).not.toHaveBeenCalled();
  });

  it('prevents self-referral', async () => {
    mockTx.participant.findFirst.mockResolvedValue({
      id: 'part_1',
      telegramId: BigInt(111),
    });

    const res = await handleMembershipUpdate({
      inviteLink: 'https://t.me/+self',
      telegramId: 111,
      eventType: 'JOINED',
      db: mockDb,
    });

    expect(res.status).toBe('no_valid_referrer');
    expect(mockTx.referral.create).not.toHaveBeenCalled();
  });

  it('records LEFT and REJOINED events', async () => {
    mockTx.referral.findUnique.mockResolvedValue({
      id: 'ref_1',
      status: 'VERIFIED',
    });

    const leftRes = await handleMembershipUpdate({
      telegramId: 222,
      eventType: 'LEFT',
      db: mockDb,
    });
    expect(leftRes.status).toBe('left_recorded');

    mockTx.referral.findUnique.mockResolvedValue({
      id: 'ref_1',
      status: 'LEFT',
    });

    const rejoinRes = await handleMembershipUpdate({
      telegramId: 222,
      eventType: 'REJOINED',
      db: mockDb,
    });
    expect(rejoinRes.status).toBe('rejoined_verified');
  });

  it('calculates referral score out of 70 and ranks leaderboard', async () => {
    expect(calculateReferralScore(5, 10)).toBe(35);
    expect(calculateReferralScore(10, 10)).toBe(70);
    expect(calculateReferralScore(0, 0)).toBe(0);

    mockDb.participant.findMany.mockResolvedValue([
      {
        id: 'p1',
        telegramId: BigInt(1),
        firstName: 'Alice',
        _count: { referralsMade: 10 },
        scores: [{ points: 20 }],
        createdAt: new Date('2026-12-01T00:00:00Z'),
      },
      {
        id: 'p2',
        telegramId: BigInt(2),
        firstName: 'Bob',
        _count: { referralsMade: 5 },
        scores: [{ points: 35 }], // capped at 30
        createdAt: new Date('2026-12-01T01:00:00Z'),
      },
    ]);

    const board = await getLeaderboard({ db: mockDb });
    expect(board[0].participantId).toBe('p1');
    expect(board[0].finalScore).toBe(90);
    expect(board[1].participantId).toBe('p2');
    expect(board[1].engagementScore).toBe(30);
    expect(board[1].finalScore).toBe(65);
  });

  it('rejects invalid invitation links', async () => {
    mockTx.participant.findFirst.mockResolvedValue(null);

    const res = await handleMembershipUpdate({
      inviteLink: 'https://t.me/+invalid_link',
      telegramId: 444,
      eventType: 'JOINED',
      db: mockDb,
    });

    expect(res.status).toBe('no_valid_referrer');
    expect(mockTx.referral.create).not.toHaveBeenCalled();
  });

  it('attributes referrals from multiple participants to their respective referrers', async () => {
    mockTx.participant.findFirst
      .mockResolvedValueOnce({ id: 'part_A', telegramId: BigInt(101) })
      .mockResolvedValueOnce({ id: 'part_B', telegramId: BigInt(102) });

    const resA = await handleMembershipUpdate({
      inviteLink: 'https://t.me/+linkA',
      telegramId: 501,
      eventType: 'JOINED',
      db: mockDb,
    });
    const resB = await handleMembershipUpdate({
      inviteLink: 'https://t.me/+linkB',
      telegramId: 502,
      eventType: 'JOINED',
      db: mockDb,
    });

    expect(resA.referral.referrerId).toBe('part_A');
    expect(resB.referral.referrerId).toBe('part_B');
    expect(mockTx.auditLog.create).toHaveBeenCalledTimes(2);
  });
});
