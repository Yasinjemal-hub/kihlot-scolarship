import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockTx = {
  participant: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  competition: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
  },
};

const mockDb = {
  $transaction: (fn) => fn(mockTx),
};

const {
  generateReferralCode,
  registerParticipant,
} = require('../src/services/participantService');

describe('Phase 3: Participant Registration Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('generates a KHL-prefixed referral code', () => {
    const code = generateReferralCode();
    expect(code).toMatch(/^KHL-[A-F0-9]{8}$/);
  });

  it('registers a new participant in an open competition', async () => {
    mockTx.participant.findUnique.mockResolvedValue(null);
    mockTx.competition.findFirst.mockResolvedValue({
      id: 'comp_1',
      registrationOpen: true,
    });
    mockTx.participant.create.mockImplementation(async ({ data }) => ({
      id: 'part_1',
      ...data,
    }));

    const result = await registerParticipant({
      telegramId: 123456789,
      username: 'testuser',
      firstName: 'Test',
      createInviteLink: async (code) => `https://t.me/kihlot1?start=${code}`,
      db: mockDb,
    });

    expect(result.alreadyRegistered).toBe(false);
    expect(result.participant.telegramId).toBe(BigInt(123456789));
    expect(result.participant.inviteLink).toContain('https://t.me/kihlot1?start=KHL-');
  });

  it('prevents duplicate registration for an existing telegramId', async () => {
    const existing = { id: 'part_1', telegramId: BigInt(123456789), referralCode: 'KHL-1234ABCD' };
    mockTx.participant.findUnique.mockResolvedValue(existing);

    const result = await registerParticipant({ telegramId: 123456789, db: mockDb });

    expect(result.alreadyRegistered).toBe(true);
    expect(result.participant).toEqual(existing);
    expect(mockTx.participant.create).not.toHaveBeenCalled();
  });

  it('throws when competition registration is closed', async () => {
    mockTx.participant.findUnique.mockResolvedValue(null);
    mockTx.competition.findFirst.mockResolvedValue({
      id: 'comp_1',
      registrationOpen: false,
    });

    await expect(
      registerParticipant({ telegramId: 987654321, db: mockDb })
    ).rejects.toThrow('Competition registration is closed');
  });
});
