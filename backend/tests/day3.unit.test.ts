import crypto from 'crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const testState = vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.PORT = '5099';
  process.env.API_PREFIX = '/api/v1';
  process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/recyclex_day3_unit_test';
  process.env.JWT_ACCESS_SECRET = 'unit_test_access_secret_key_at_least_32_characters_long_12345';
  process.env.JWT_REFRESH_SECRET = 'unit_test_refresh_secret_key_at_least_32_characters_long_67890';
  process.env.PASSWORD_RESET_URL = 'http://localhost:3000/reset-password';
  process.env.PASSWORD_RESET_TOKEN_TTL_MINUTES = '30';
  process.env.EMAIL_PROVIDER = 'console';
  process.env.ARGON_TIME_COST = '2';
  process.env.ARGON_MEMORY_COST = '16384';
  process.env.ARGON_PARALLELISM = '1';

  const userId = '507f1f77bcf86cd799439011';
  const user = {
    _id: { toString: () => userId },
    email: 'customer@example.com',
    role: 'customer',
    status: 'ACTIVE',
    passwordHash: 'old-password-hash',
    tokenVersion: 7,
    failedLoginAttempts: 3,
    lockoutUntil: new Date('2030-01-01T00:00:00.000Z'),
    save: vi.fn(async () => user),
  };

  return {
    user,
    tokens: [] as Array<Record<string, any>>,
    sentEmails: [] as Array<Record<string, any>>,
    audits: [] as Array<Record<string, any>>,
    revokedSessionUpdates: [] as Array<Record<string, any>>,
    hashedPasswords: [] as string[],
  };
});

function query<T>(value: T) {
  const wrapped = {
    select: () => wrapped,
    then: (resolve: (result: T) => unknown, reject?: (error: unknown) => unknown) =>
      Promise.resolve(value).then(resolve, reject),
  };
  return wrapped;
}

vi.mock('../src/features/users/user.model', () => ({
  UserModel: {
    findOne: vi.fn((filter: Record<string, unknown>) =>
      query(filter.email === testState.user.email ? testState.user : null)
    ),
    findById: vi.fn((id: unknown) =>
      query(String(id) === testState.user._id.toString() ? testState.user : null)
    ),
  },
}));

vi.mock('../src/features/auth/password-reset-token.model', () => ({
  PasswordResetTokenModel: {
    updateMany: vi.fn(async (_filter: Record<string, unknown>, update: Record<string, any>) => {
      for (const token of testState.tokens) {
        if (!token.usedAt && !token.revokedAt) {
          token.revokedAt = update.$set.revokedAt;
          token.revokedReason = update.$set.revokedReason;
        }
      }
    }),
    create: vi.fn(async (data: Record<string, any>) => {
      const token = {
        ...data,
        save: vi.fn(async () => token),
      };
      testState.tokens.push(token);
      return token;
    }),
    findOne: vi.fn((filter: Record<string, unknown>) =>
      query(testState.tokens.find((token) => token.tokenHash === filter.tokenHash) ?? null)
    ),
    findOneAndUpdate: vi.fn(
      (
        filter: Record<string, any>,
        update: Record<string, any>
      ) => {
        const token = testState.tokens.find(
          (candidate) =>
            candidate.tokenHash === filter.tokenHash &&
            !candidate.usedAt &&
            !candidate.revokedAt &&
            candidate.expiresAt > new Date()
        );
        if (token) token.usedAt = update.$set.usedAt;
        return query(token ?? null);
      }
    ),
  },
}));

vi.mock('../src/features/auth/refresh-session.model', () => ({
  RefreshSessionModel: {
    updateMany: vi.fn(async (filter: Record<string, unknown>, update: Record<string, any>) => {
      testState.revokedSessionUpdates.push({ filter, update });
    }),
  },
}));

vi.mock('../src/security/password.security', () => ({
  PasswordSecurity: {
    hash: vi.fn(async (password: string) => {
      const hash = `argon2id-test-hash:${password}`;
      testState.hashedPasswords.push(hash);
      return hash;
    }),
  },
}));

vi.mock('../src/features/auth/email.service', () => ({
  emailService: {
    sendPasswordResetEmail: vi.fn(async (message: Record<string, any>) => {
      testState.sentEmails.push(message);
    }),
  },
}));

vi.mock('../src/features/audit/audit.service', () => ({
  auditService: {
    log: vi.fn(async (entry: Record<string, any>) => {
      testState.audits.push(entry);
    }),
  },
}));

import { PasswordResetService } from '../src/features/auth/password-reset.service';

const service = new PasswordResetService();

function tokenFromLastEmail(): string {
  const resetUrl = testState.sentEmails.at(-1)?.resetUrl as string;
  return new URL(resetUrl).searchParams.get('token') as string;
}

describe('RecycleX Backend — Day 3 Password Recovery Security', () => {
  beforeEach(() => {
    testState.tokens.length = 0;
    testState.sentEmails.length = 0;
    testState.audits.length = 0;
    testState.revokedSessionUpdates.length = 0;
    testState.hashedPasswords.length = 0;
    testState.user.passwordHash = 'old-password-hash';
    testState.user.tokenVersion = 7;
    testState.user.failedLoginAttempts = 3;
    testState.user.lockoutUntil = new Date('2030-01-01T00:00:00.000Z');
    vi.clearAllMocks();
  });

  it('returns a generic response and stores only a hash of a secure reset token', async () => {
    const unknown = await service.requestReset('missing@example.com', {
      ipAddress: '127.0.0.1',
      userAgent: 'unit-test',
    });
    const known = await service.requestReset('CUSTOMER@example.com', {
      ipAddress: '127.0.0.1',
      userAgent: 'unit-test',
    });

    expect(known.message).toBe(unknown.message);
    expect(testState.sentEmails).toHaveLength(1);
    expect(testState.tokens).toHaveLength(1);

    const rawToken = tokenFromLastEmail();
    expect(rawToken).toHaveLength(43);
    expect(testState.tokens[0].tokenHash).toHaveLength(64);
    expect(testState.tokens[0].tokenHash).not.toBe(rawToken);
    expect(testState.tokens[0].tokenHash).toBe(
      crypto.createHash('sha256').update(rawToken).digest('hex')
    );
    expect(testState.audits.some((entry) => entry.metadata?.accountMatched === false)).toBe(true);
    expect(testState.audits.some((entry) => entry.metadata?.accountMatched === true)).toBe(true);
  });

  it('validates, resets once, revokes sessions, and preserves role and status', async () => {
    await service.requestReset(testState.user.email);
    const rawToken = tokenFromLastEmail();

    const validation = await service.validateToken(rawToken);
    expect(validation.valid).toBe(true);

    await service.resetPassword(rawToken, 'NewSecurePassword!123', {
      ipAddress: '127.0.0.1',
      userAgent: 'unit-test',
    });

    expect(testState.user.passwordHash).toBe('argon2id-test-hash:NewSecurePassword!123');
    expect(testState.hashedPasswords).toContain('argon2id-test-hash:NewSecurePassword!123');
    expect(testState.user.tokenVersion).toBe(8);
    expect(testState.user.failedLoginAttempts).toBe(0);
    expect(testState.user.lockoutUntil).toBeUndefined();
    expect(testState.user.role).toBe('customer');
    expect(testState.user.status).toBe('ACTIVE');
    expect(testState.tokens[0].usedAt).toBeInstanceOf(Date);
    expect(testState.revokedSessionUpdates[0].update.$set.revokedReason).toBe('PASSWORD_RESET');
    expect(testState.audits.some((entry) => entry.action === 'PASSWORD_RESET_COMPLETED')).toBe(true);

    await expect(service.validateToken(rawToken)).rejects.toMatchObject({ statusCode: 400 });
    await expect(service.resetPassword(rawToken, 'AnotherSecurePassword!123')).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it('rejects invalid and expired tokens without exposing account details', async () => {
    await expect(service.validateToken('invalid-token-value-that-is-long-enough')).rejects.toMatchObject({
      statusCode: 400,
    });

    const expiredToken = 'expired-token-value';
    testState.tokens.push({
      tokenHash: crypto.createHash('sha256').update(expiredToken).digest('hex'),
      userId: testState.user._id,
      expiresAt: new Date('2020-01-01T00:00:00.000Z'),
    });

    await expect(service.validateToken(expiredToken)).rejects.toMatchObject({ statusCode: 400 });
    expect(testState.audits.filter((entry) => entry.success === false).length).toBeGreaterThanOrEqual(2);
  });
});
