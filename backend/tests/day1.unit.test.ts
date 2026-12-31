import request from 'supertest';
import { Types } from 'mongoose';
import { describe, it, expect, beforeEach, vi } from 'vitest';

const envInit = vi.hoisted(() => {
  const accessSecret = 'unit_test_access_secret_key_at_least_32_characters_long_12345';
  const refreshSecret = 'unit_test_refresh_secret_key_at_least_32_characters_long_67890';
  process.env.NODE_ENV = 'test';
  process.env.PORT = '5099';
  process.env.API_PREFIX = '/api/v1';
  process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/recyclex_unit_test';
  process.env.JWT_ACCESS_SECRET = accessSecret;
  process.env.JWT_REFRESH_SECRET = refreshSecret;
  process.env.ARGON_TIME_COST = '2';
  process.env.ARGON_MEMORY_COST = '16384';
  process.env.ARGON_PARALLELISM = '1';
  process.env.AUTH_RATE_LIMIT_MAX = '200';
  return { accessSecret, refreshSecret };
});

const ACCESS_SECRET = envInit.accessSecret;
const REFRESH_SECRET = envInit.refreshSecret;

// ── In-memory Mongoose Model Stubs for isolated HTTP & Security Verification ──
interface MockUserRecord {
  _id: Types.ObjectId;
  email: string;
  passwordHash: string;
  role: string;
  status: string;
  fullName: string;
  phoneNumber: string;
  zoneOrSubcity?: string;
  companyName?: string;
  registrationNumber?: string;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  approvalInfo?: Record<string, unknown>;
  tokenVersion: number;
  failedLoginAttempts: number;
  lockoutUntil?: Date;
  mfaEnabled: boolean;
  toString(): string;
  save: () => Promise<MockUserRecord>;
}

interface MockSessionRecord {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  jti: string;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  revokedReason?: string;
  replacedByTokenHash?: string;
  save: () => Promise<MockSessionRecord>;
}

interface MockVerificationTokenRecord {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date;
  revokedAt?: Date;
  revokedReason?: string;
  claimId?: string;
  claimExpiresAt?: Date;
}

interface MockRoleChangeRecord {
  _id: Types.ObjectId;
  targetUserId: Types.ObjectId;
  requesterId: Types.ObjectId;
  currentRole: string;
  requestedRole: string;
  justification: string;
  status: string;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  reviewNotes?: string;
  save: () => Promise<MockRoleChangeRecord>;
}

const state = vi.hoisted(() => ({
  users: [] as MockUserRecord[],
  sessions: [] as MockSessionRecord[],
  roles: [] as Array<{ name: string; description: string; permissions: string[]; isSystem: boolean }>,
  roleRequests: [] as MockRoleChangeRecord[],
  audits: [] as Array<Record<string, unknown>>,
  verificationTokens: [] as MockVerificationTokenRecord[],
  sentVerificationTokens: [] as string[],
}));

function wrapQuery<T>(value: T) {
  const query = {
    select: () => query,
    populate: () => query,
    sort: () => query,
    skip: () => query,
    limit: () => query,
    then: (resolve: (val: T) => unknown, reject?: (err: unknown) => unknown) =>
      Promise.resolve(value).then(resolve, reject),
  };
  return query;
}

vi.mock('../src/features/users/user.model', () => {
  const UserModel = {
    findOne: (filter: Record<string, unknown>) => {
      let found: MockUserRecord | null = null;
      if (Array.isArray(filter.$or)) {
        for (const cond of filter.$or as Array<Record<string, unknown>>) {
          const match = state.users.find((u) =>
            Object.entries(cond).every(([k, v]) => (u as unknown as Record<string, unknown>)[k] === v)
          );
          if (match) {
            found = match;
            break;
          }
        }
      } else {
        found =
          state.users.find((u) =>
            Object.entries(filter).every(([k, v]) => (u as unknown as Record<string, unknown>)[k] === v)
          ) ?? null;
      }
      return wrapQuery(found);
    },
    findById: (id: unknown) => {
      const idStr = String(id);
      const found = state.users.find((u) => u._id.toString() === idStr) ?? null;
      return wrapQuery(found);
    },
    find: (filter: Record<string, unknown> = {}) => {
      const matched = state.users.filter((u) =>
        Object.entries(filter).every(([k, v]) => (u as unknown as Record<string, unknown>)[k] === v)
      );
      return wrapQuery(matched);
    },
    countDocuments: async (filter: Record<string, unknown> = {}) =>
      state.users.filter((u) =>
        Object.entries(filter).every(([k, v]) => (u as unknown as Record<string, unknown>)[k] === v)
      ).length,
    create: async (doc: Record<string, unknown>) => {
      const record: MockUserRecord = {
        _id: new Types.ObjectId(),
        email: doc.email as string,
        passwordHash: doc.passwordHash as string,
        role: doc.role as string,
        status: doc.status as string,
        fullName: doc.fullName as string,
        phoneNumber: doc.phoneNumber as string,
        zoneOrSubcity: doc.zoneOrSubcity as string | undefined,
        companyName: doc.companyName as string | undefined,
        registrationNumber: doc.registrationNumber as string | undefined,
        isEmailVerified: Boolean(doc.isEmailVerified),
        isPhoneVerified: Boolean(doc.isPhoneVerified),
        tokenVersion: Number(doc.tokenVersion ?? 0),
        failedLoginAttempts: Number(doc.failedLoginAttempts ?? 0),
        mfaEnabled: Boolean(doc.mfaEnabled ?? false),
        toString() {
          return this._id.toString();
        },
        async save() {
          return this;
        },
      };
      state.users.push(record);
      return record;
    },
    findByIdAndUpdate: (id: unknown, update: Record<string, unknown>) => {
      const idStr = String(id);
      const user = state.users.find((u) => u._id.toString() === idStr) ?? null;
      if (user) {
        const $set = update.$set as Record<string, unknown> | undefined;
        const $inc = update.$inc as Record<string, number> | undefined;
        if ($set) Object.assign(user, $set);
        if ($inc) {
          for (const [k, delta] of Object.entries($inc)) {
            (user as unknown as Record<string, number>)[k] =
              ((user as unknown as Record<string, number>)[k] ?? 0) + delta;
          }
        }
      }
      return wrapQuery(user);
    },
  };
  return { UserModel };
});

vi.mock('../src/features/auth/refresh-session.model', () => {
  const RefreshSessionModel = {
    create: async (doc: Record<string, unknown>) => {
      const record: MockSessionRecord = {
        _id: new Types.ObjectId(),
        userId: doc.userId as Types.ObjectId,
        jti: doc.jti as string,
        tokenHash: doc.tokenHash as string,
        familyId: doc.familyId as string,
        expiresAt: doc.expiresAt as Date,
        revokedAt: null,
        async save() {
          return this;
        },
      };
      state.sessions.push(record);
      return record;
    },
    findOne: async (filter: Record<string, unknown>) =>
      state.sessions.find((s) =>
        Object.entries(filter).every(([k, v]) => (s as unknown as Record<string, unknown>)[k] === v)
      ) ?? null,
    updateOne: async (filter: Record<string, unknown>, update: Record<string, unknown>) => {
      const session = state.sessions.find((s) =>
        Object.entries(filter).every(([k, v]) =>
          k === 'userId' ? s.userId.toString() === String(v) : (s as unknown as Record<string, unknown>)[k] === v
        )
      );
      if (session && update.$set) {
        Object.assign(session, update.$set);
      }
      return { modifiedCount: session ? 1 : 0 };
    },
    updateMany: async (filter: Record<string, unknown>, update: Record<string, unknown>) => {
      let count = 0;
      for (const s of state.sessions) {
        const matches = Object.entries(filter).every(([k, v]) =>
          k === 'userId' ? s.userId.toString() === String(v) : (s as unknown as Record<string, unknown>)[k] === v
        );
        if (matches && update.$set) {
          Object.assign(s, update.$set);
          count += 1;
        }
      }
      return { modifiedCount: count };
    },
  };
  return { RefreshSessionModel };
});

vi.mock('../src/features/auth/email-verification-token.model', () => {
  const matches = (record: MockVerificationTokenRecord, filter: Record<string, unknown>): boolean =>
    Object.entries(filter).every(([key, value]) => {
      if (key === '$or') {
        return (value as Array<Record<string, unknown>>).some((candidate) => matches(record, candidate));
      }
      if (key === '_id') {
        if (value && typeof value === 'object' && '$ne' in value) {
          return record._id.toString() !== String((value as { $ne: unknown }).$ne);
        }
        return record._id.toString() === String(value);
      }
      if (key === 'userId') return record.userId.toString() === String(value);
      if (key === 'usedAt' || key === 'revokedAt') {
        return value === null ? record[key] === undefined : record[key] === value;
      }
      if (key === 'claimId') {
        if (value && typeof value === 'object' && '$exists' in value) {
          return ((value as { $exists: boolean }).$exists ? record.claimId !== undefined : record.claimId === undefined);
        }
        return value === null ? record.claimId === undefined : record.claimId === value;
      }
      if (key === 'claimExpiresAt' && value && typeof value === 'object' && '$lte' in value) {
        return Boolean(record.claimExpiresAt && record.claimExpiresAt <= (value as { $lte: Date }).$lte);
      }
      if (key === 'expiresAt' && value && typeof value === 'object' && '$gt' in value) {
        return record.expiresAt > (value as { $gt: Date }).$gt;
      }
      return (record as unknown as Record<string, unknown>)[key] === value;
    });

  const EmailVerificationTokenModel = {
    create: async (doc: Record<string, unknown>) => {
      const record: MockVerificationTokenRecord = {
        _id: new Types.ObjectId(),
        userId: doc.userId as Types.ObjectId,
        tokenHash: doc.tokenHash as string,
        expiresAt: doc.expiresAt as Date,
      };
      state.verificationTokens.push(record);
      return record;
    },
    updateMany: async (filter: Record<string, unknown>, update: Record<string, unknown>) => {
      let modifiedCount = 0;
      for (const record of state.verificationTokens) {
        if (matches(record, filter)) {
          if (update.$set) Object.assign(record, update.$set);
          if (update.$unset) {
            for (const key of Object.keys(update.$unset as Record<string, unknown>)) delete record[key as keyof MockVerificationTokenRecord];
          }
          modifiedCount += 1;
        }
      }
      return { modifiedCount };
    },
    updateOne: async (filter: Record<string, unknown>, update: Record<string, unknown>) => {
      const record = state.verificationTokens.find((candidate) => matches(candidate, filter));
      if (record) {
        if (update.$set) Object.assign(record, update.$set);
        if (update.$unset) {
          for (const key of Object.keys(update.$unset as Record<string, unknown>)) delete record[key as keyof MockVerificationTokenRecord];
        }
      }
      return { modifiedCount: record ? 1 : 0 };
    },
    findOne: (filter: Record<string, unknown>) =>
      wrapQuery(state.verificationTokens.find((record) => matches(record, filter)) ?? null),
    findOneAndUpdate: async (
      filter: Record<string, unknown>,
      update: Record<string, unknown>
    ) => {
      const record = state.verificationTokens.find((candidate) => matches(candidate, filter)) ?? null;
      if (record) {
        if (update.$set) Object.assign(record, update.$set);
        if (update.$unset) {
          for (const key of Object.keys(update.$unset as Record<string, unknown>)) delete record[key as keyof MockVerificationTokenRecord];
        }
      }
      return record;
    },
  };
  return { EmailVerificationTokenModel };
});

vi.mock('../src/features/auth/email.service', () => ({
  emailService: {
    sendPasswordResetEmail: vi.fn(async () => undefined),
    sendEmailVerificationEmail: vi.fn(async (message: { verificationUrl: string }) => {
      const token = new URL(message.verificationUrl).searchParams.get('token');
      if (token) state.sentVerificationTokens.push(token);
    }),
  },
}));

vi.mock('../src/features/roles/role.model', () => {
  const RoleModel = {
    updateOne: async (filter: { name: string }, update: { $setOnInsert: Record<string, unknown> }) => {
      if (!state.roles.find((r) => r.name === filter.name)) {
        state.roles.push(update.$setOnInsert as (typeof state.roles)[number]);
      }
      return { upsertedCount: 1 };
    },
    find: () => wrapQuery([...state.roles].sort((a, b) => a.name.localeCompare(b.name))),
  };
  return { RoleModel };
});

vi.mock('../src/features/roles/role-change-request.model', () => {
  const RoleChangeStatus = { PENDING: 'PENDING', APPROVED: 'APPROVED', REJECTED: 'REJECTED' };
  const RoleChangeRequestModel = {
    create: async (doc: Record<string, unknown>) => {
      const rec: MockRoleChangeRecord = {
        _id: new Types.ObjectId(),
        targetUserId: new Types.ObjectId(String(doc.targetUserId)),
        requesterId: new Types.ObjectId(String(doc.requesterId)),
        currentRole: doc.currentRole as string,
        requestedRole: doc.requestedRole as string,
        justification: doc.justification as string,
        status: RoleChangeStatus.PENDING,
        async save() {
          return this;
        },
      };
      state.roleRequests.push(rec);
      return rec;
    },
    findById: async (id: string) => state.roleRequests.find((r) => r._id.toString() === id) ?? null,
  };
  return { RoleChangeRequestModel, RoleChangeStatus };
});

vi.mock('../src/features/audit/audit-log.model', () => {
  const AuditAction = {
    USER_REGISTERED: 'USER_REGISTERED',
    USER_LOGGED_IN: 'USER_LOGGED_IN',
    USER_LOGGED_OUT: 'USER_LOGGED_OUT',
    LOGIN_FAILED: 'LOGIN_FAILED',
    ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
    ROLE_CHANGED: 'ROLE_CHANGED',
    ROLE_CHANGE_REQUESTED: 'ROLE_CHANGE_REQUESTED',
    ROLE_CHANGE_APPROVED: 'ROLE_CHANGE_APPROVED',
    ROLE_CHANGE_REJECTED: 'ROLE_CHANGE_REJECTED',
    ACCOUNT_STATUS_CHANGED: 'ACCOUNT_STATUS_CHANGED',
    PROFILE_UPDATED: 'PROFILE_UPDATED',
    EMAIL_VERIFICATION_REQUESTED: 'EMAIL_VERIFICATION_REQUESTED',
    EMAIL_VERIFICATION_RESEND_REQUESTED: 'EMAIL_VERIFICATION_RESEND_REQUESTED',
    EMAIL_VERIFICATION_DELIVERY_FAILED: 'EMAIL_VERIFICATION_DELIVERY_FAILED',
    EMAIL_VERIFICATION_FAILED: 'EMAIL_VERIFICATION_FAILED',
    EMAIL_VERIFIED: 'EMAIL_VERIFIED',
  };
  const AuditLogModel = {
    create: async (doc: Record<string, unknown>) => {
      state.audits.push({ ...doc, createdAt: new Date() });
      return doc;
    },
    find: () => wrapQuery(state.audits),
    countDocuments: async () => state.audits.length,
  };
  return { AuditLogModel, AuditAction };
});

import { loadEnv } from '../src/config/env.config';
import { connectDatabase } from '../src/database/connection';
import { createApp } from '../src/app';
import {
  createAuthRateLimiter,
  createEmailVerificationRateLimiter,
} from '../src/middleware/rate-limit.middleware';
import { AccountStatus } from '../src/features/users/user.types';
import { UserRole } from '../src/constants/roles.constant';
import { seedInitialAdmin } from '../src/scripts/seed-admin';
import { roleService } from '../src/features/roles/role.service';
import { JwtSecurity } from '../src/security/jwt.security';
import { emailVerificationService } from '../src/features/auth/email-verification.service';

const STRONG_PASSWORD = 'RecycleX@2026!Strong';

describe('RecycleX Backend — Day 1 Security & Auth Verification (Unit + HTTP)', () => {
  const app = createApp({ authLimiter: createAuthRateLimiter(200) });

  beforeEach(async () => {
    state.users.length = 0;
    state.sessions.length = 0;
    state.roles.length = 0;
    state.roleRequests.length = 0;
    state.audits.length = 0;
    state.verificationTokens.length = 0;
    state.sentVerificationTokens.length = 0;
    await roleService.seedDefaultRoles();
  });

  it('1. fails safely when required env vars are missing/identical or DB URI is unreachable', async () => {
    expect(() =>
      loadEnv({
        NODE_ENV: 'test',
        JWT_ACCESS_SECRET: ACCESS_SECRET,
        JWT_REFRESH_SECRET: REFRESH_SECRET,
      } as NodeJS.ProcessEnv)
    ).toThrow(/MONGO_URI/);

    expect(() =>
      loadEnv({
        NODE_ENV: 'test',
        MONGO_URI: 'mongodb://127.0.0.1:27017/db',
        JWT_ACCESS_SECRET: ACCESS_SECRET,
        JWT_REFRESH_SECRET: ACCESS_SECRET,
      } as NodeJS.ProcessEnv)
    ).toThrow(/must be distinct/);

    await expect(connectDatabase('mongodb://127.0.0.1:27999/unreachable_db')).rejects.toThrow(
      /Database connection failed/
    );
  });

  it('2. mounts Day 1 endpoints, seeds 5 RBAC roles, and checks health response', async () => {
    // ReadyState is 0 (disconnected) in unit mode -> 503 safe status
    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(503);
    expect(health.body.database).toBe('disconnected');

    // Day 2+ excluded endpoints return 404
    const excluded = await request(app).get('/api/v1/wallet/balance');
    expect(excluded.status).toBe(404);
    expect(state.roles.map((r) => r.name).sort()).toEqual([
      'admin',
      'community_collector',
      'company',
      'customer',
      'kebele_collector',
    ]);
  });

  it('3. registers customer with Argon2id hash and rejects duplicate email or phone', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Abebe Bikila',
      email: 'abebe@recyclex.test',
      phoneNumber: '+251 911223344',
      password: STRONG_PASSWORD,
      role: UserRole.CUSTOMER,
    });

    expect(res.status).toBe(201);
    expect(res.body.data.requiresApproval).toBe(false);
    expect(res.body.data.requiresEmailVerification).toBe(true);
    expect(res.body.data.user.status).toBe(AccountStatus.PENDING_EMAIL_VERIFICATION);
    expect(res.body.data.user.isEmailVerified).toBe(false);
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.tokens).toBeUndefined();

    expect(state.users).toHaveLength(1);
    expect(state.users[0].passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(state.users[0].passwordHash).not.toContain(STRONG_PASSWORD);

    const dupEmail = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Duplicate Email',
      email: 'abebe@recyclex.test',
      phoneNumber: '+251922334455',
      password: STRONG_PASSWORD,
      role: UserRole.CUSTOMER,
    });
    expect(dupEmail.status).toBe(409);

    const dupPhone = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Duplicate Phone',
      email: 'other@recyclex.test',
      phoneNumber: '+251911223344',
      password: STRONG_PASSWORD,
      role: UserRole.CUSTOMER,
    });
    expect(dupPhone.status).toBe(409);
  });

  it('4. rejects weak passwords (<12 chars) and public ADMIN self-registration', async () => {
    const weak = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Weak User',
      email: 'weak@recyclex.test',
      phoneNumber: '+251911000111',
      password: 'Password1!',
      role: UserRole.CUSTOMER,
    });
    expect(weak.status).toBe(400);
    expect(weak.body.stack).toBeUndefined();

    const adminAttempt = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Fake Admin',
      email: 'fakeadmin@recyclex.test',
      phoneNumber: '+251911000222',
      password: STRONG_PASSWORD,
      role: UserRole.ADMIN,
    });
    expect(adminAttempt.status).toBe(400);
    expect(state.users).toHaveLength(0);
  });

  it('5. authenticates customer, hashes stored refresh tokens, and uses generic login errors', async () => {
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Sara Tadesse',
      email: 'sara@recyclex.test',
      phoneNumber: '+251911334455',
      password: STRONG_PASSWORD,
      role: UserRole.CUSTOMER,
    });

    const blockedLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'sara@recyclex.test',
      password: STRONG_PASSWORD,
    });
    expect(blockedLogin.status).toBe(403);

    const verified = await request(app)
      .post('/api/v1/auth/email-verification/verify')
      .send({ token: state.sentVerificationTokens[0] });
    expect(verified.status).toBe(200);

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'sara@recyclex.test',
      password: STRONG_PASSWORD,
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.tokens.refreshToken).toBeTruthy();

    for (const s of state.sessions) {
      expect(s.tokenHash).not.toBe(loginRes.body.data.tokens.refreshToken);
      expect(s.tokenHash).toHaveLength(64);
    }

    const wrongPass = await request(app).post('/api/v1/auth/login').send({
      email: 'sara@recyclex.test',
      password: 'WrongPassword@123!',
    });
    const unknown = await request(app).post('/api/v1/auth/login').send({
      email: 'unknown@recyclex.test',
      password: 'WrongPassword@123!',
    });

    expect(wrongPass.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrongPass.body.message).toBe('Invalid email or password.');
    expect(unknown.body.message).toBe('Invalid email or password.');
  });

  it('6. blocks pending, rejected, and suspended accounts from login and protected resources', async () => {
    const collectorReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Kebele Collector',
      email: 'kebele@recyclex.test',
      phoneNumber: '+251911445566',
      password: STRONG_PASSWORD,
      role: UserRole.KEBELE_COLLECTOR,
      zoneOrSubcity: 'Bole Woreda 03',
    });

    expect(collectorReg.status).toBe(201);
    expect(collectorReg.body.data.requiresApproval).toBe(true);
    expect(collectorReg.body.data.user.status).toBe(AccountStatus.PENDING_APPROVAL);
    expect(collectorReg.body.data.tokens).toBeUndefined();

    const verified = await request(app)
      .post('/api/v1/auth/email-verification/verify')
      .send({ token: state.sentVerificationTokens[0] });
    expect(verified.status).toBe(200);

    const pendingLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'kebele@recyclex.test',
      password: STRONG_PASSWORD,
    });
    expect(pendingLogin.status).toBe(403);

    const forgedAccess = JwtSecurity.generateTokenPair({
      id: collectorReg.body.data.user.id,
      email: 'kebele@recyclex.test',
      role: UserRole.KEBELE_COLLECTOR,
      tokenVersion: 0,
    }).accessToken;

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${forgedAccess}`);
    expect(meRes.status).toBe(403);
  });

  it('7. rotates refresh tokens, revokes family on reuse, and invalidates access tokens on logout', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Dawit Mekonnen',
      email: 'dawit@recyclex.test',
      phoneNumber: '+251911556677',
      password: STRONG_PASSWORD,
      role: UserRole.CUSTOMER,
    });

    await request(app)
      .post('/api/v1/auth/email-verification/verify')
      .send({ token: state.sentVerificationTokens[0] });

    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'dawit@recyclex.test',
      password: STRONG_PASSWORD,
    });

    const firstRefresh = login.body.data.tokens.refreshToken;
    const rotated = await request(app)
      .post('/api/v1/auth/refresh-token')
      .send({ refreshToken: firstRefresh });

    expect(rotated.status).toBe(200);
    const secondRefresh = rotated.body.data.tokens.refreshToken;
    const secondAccess = rotated.body.data.tokens.accessToken;
    expect(secondRefresh).not.toBe(firstRefresh);

    // Presenting already-rotated refresh token fails and revokes family
    const reuse = await request(app)
      .post('/api/v1/auth/refresh-token')
      .send({ refreshToken: firstRefresh });
    expect(reuse.status).toBe(401);

    const revokedChild = await request(app)
      .post('/api/v1/auth/refresh-token')
      .send({ refreshToken: secondRefresh });
    expect(revokedChild.status).toBe(401);

    // Re-login, verify /auth/me, then logout
    const activeLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'dawit@recyclex.test',
      password: STRONG_PASSWORD,
    });
    const activeAccess = activeLogin.body.data.tokens.accessToken;
    const activeRefresh = activeLogin.body.data.tokens.refreshToken;

    const meBefore = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${activeAccess}`);
    expect(meBefore.status).toBe(200);

    const logout = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${activeAccess}`)
      .send({ refreshToken: activeRefresh });
    expect(logout.status).toBe(204);

    const meAfter = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${activeAccess}`);
    expect(meAfter.status).toBe(401);
    expect(secondAccess).toBeTruthy();
  });

  it('8. provisions initial Admin securely, blocks non-admins, approves/rejects accounts, and enforces SoD', async () => {
    const adminEnv = {
      INITIAL_ADMIN_EMAIL: 'admin@recyclex.test',
      INITIAL_ADMIN_PASSWORD: STRONG_PASSWORD,
      INITIAL_ADMIN_FULL_NAME: 'System Admin',
      INITIAL_ADMIN_PHONE: '+251911999000',
    } as NodeJS.ProcessEnv;

    const first = await seedInitialAdmin(adminEnv);
    expect(first.created).toBe(true);
    const duplicate = await seedInitialAdmin(adminEnv);
    expect(duplicate.created).toBe(false);

    const custReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Customer One',
      email: 'cust@recyclex.test',
      phoneNumber: '+251911667788',
      password: STRONG_PASSWORD,
      role: UserRole.CUSTOMER,
    });
    await request(app)
      .post('/api/v1/auth/email-verification/verify')
      .send({ token: state.sentVerificationTokens[0] });
    const custLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'cust@recyclex.test',
      password: STRONG_PASSWORD,
    });
    const custToken = custLogin.body.data.tokens.accessToken;

    const forbiddenPending = await request(app)
      .get('/api/v1/users/pending')
      .set('Authorization', `Bearer ${custToken}`);
    expect(forbiddenPending.status).toBe(403);

    const forbiddenAudit = await request(app)
      .get('/api/v1/audit')
      .set('Authorization', `Bearer ${custToken}`);
    expect(forbiddenAudit.status).toBe(403);

    const companyReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Ethio Recycling PLC',
      email: 'company@recyclex.test',
      phoneNumber: '+251911778899',
      password: STRONG_PASSWORD,
      role: UserRole.COMPANY,
      companyName: 'Ethio Recycling PLC',
    });

    const collectorReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Rejected Collector',
      email: 'rejectme@recyclex.test',
      phoneNumber: '+251911889900',
      password: STRONG_PASSWORD,
      role: UserRole.COMMUNITY_COLLECTOR,
    });

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@recyclex.test',
      password: STRONG_PASSWORD,
    });
    const adminToken = adminLogin.body.data.tokens.accessToken;

    const approveRes = await request(app)
      .patch(`/api/v1/users/${companyReg.body.data.user.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decisionNotes: 'Verified business registration.' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe(AccountStatus.ACTIVE);

    const rejectRes = await request(app)
      .patch(`/api/v1/users/${collectorReg.body.data.user.id}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Missing cooperative license document.' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.status).toBe(AccountStatus.REJECTED);

    const rejectedLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'rejectme@recyclex.test',
      password: STRONG_PASSWORD,
    });
    expect(rejectedLogin.status).toBe(403);

    // Admin submits role change request and cannot self-approve (SoD)
    const roleReq = await request(app)
      .post('/api/v1/roles/requests')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        targetUserId: custReg.body.data.user.id,
        requestedRole: UserRole.KEBELE_COLLECTOR,
        justification: 'Assigned to municipal zone collection team.',
      });
    expect(roleReq.status).toBe(201);

    const selfApprove = await request(app)
      .patch(`/api/v1/roles/requests/${roleReq.body.data._id}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ approved: true, reviewNotes: 'Self approval attempt.' });
    expect(selfApprove.status).toBe(403);
  });

  it('9. enforces rate limiting on authentication endpoints', async () => {
    const rateLimitedApp = createApp({ authLimiter: createAuthRateLimiter(3) });

    for (let i = 0; i < 3; i++) {
      const res = await request(rateLimitedApp).post('/api/v1/auth/login').send({
        email: 'nobody@recyclex.test',
        password: 'WrongPassword@123!',
      });
      expect(res.status).toBe(401);
    }

    const limited = await request(rateLimitedApp).post('/api/v1/auth/login').send({
      email: 'nobody@recyclex.test',
      password: 'WrongPassword@123!',
    });
    expect(limited.status).toBe(429);
  });

  it('10. verifies email tokens securely, supports generic resend, and rate-limits verification attempts', async () => {
    const verificationApp = createApp({
      authLimiter: createAuthRateLimiter(200),
      emailVerificationLimiter: createEmailVerificationRateLimiter(50),
    });
    await request(verificationApp).post('/api/v1/auth/register').send({
      fullName: 'Verification Customer',
      email: 'verify@recyclex.test',
      phoneNumber: '+251911123456',
      password: STRONG_PASSWORD,
      role: UserRole.CUSTOMER,
    });

    const firstToken = state.sentVerificationTokens[0];
    const firstStoredToken = state.verificationTokens[0];
    expect(firstStoredToken.tokenHash).toHaveLength(64);
    expect(firstStoredToken.tokenHash).not.toBe(firstToken);

    const invalid = await request(verificationApp)
      .post('/api/v1/auth/email-verification/verify')
      .send({ token: 'a'.repeat(43) });
    expect(invalid.status).toBe(400);
    expect(invalid.body.message).toBe('This email-verification link is invalid or has expired.');

    const unknownResend = await request(verificationApp)
      .post('/api/v1/auth/email-verification/resend')
      .send({ email: 'unknown@recyclex.test' });
    const knownResend = await request(verificationApp)
      .post('/api/v1/auth/email-verification/resend')
      .send({ email: 'verify@recyclex.test' });
    expect(unknownResend.status).toBe(200);
    expect(knownResend.status).toBe(200);
    expect(unknownResend.body.message).toBe(knownResend.body.message);

    const secondToken = state.sentVerificationTokens[1];
    const superseded = await request(verificationApp)
      .post('/api/v1/auth/email-verification/verify')
      .send({ token: firstToken });
    expect(superseded.status).toBe(400);

    const verified = await request(verificationApp)
      .post('/api/v1/auth/email-verification/verify')
      .send({ token: secondToken });
    expect(verified.status).toBe(200);

    const reused = await request(verificationApp)
      .post('/api/v1/auth/email-verification/verify')
      .send({ token: secondToken });
    expect(reused.status).toBe(400);
    expect(state.users[0].status).toBe(AccountStatus.ACTIVE);
    expect(state.users[0].isEmailVerified).toBe(true);

    await request(verificationApp).post('/api/v1/auth/register').send({
      fullName: 'Expired Verification Customer',
      email: 'expired-verify@recyclex.test',
      phoneNumber: '+251911123457',
      password: STRONG_PASSWORD,
      role: UserRole.CUSTOMER,
    });
    const expiredToken = state.sentVerificationTokens[2];
    state.verificationTokens[2].expiresAt = new Date(Date.now() - 1000);
    const expired = await request(verificationApp)
      .post('/api/v1/auth/email-verification/verify')
      .send({ token: expiredToken });
    expect(expired.status).toBe(400);

    const limitedApp = createApp({
      authLimiter: createAuthRateLimiter(200),
      emailVerificationLimiter: createEmailVerificationRateLimiter(2),
    });
    for (let i = 0; i < 2; i++) {
      const res = await request(limitedApp)
        .post('/api/v1/auth/email-verification/resend')
        .send({ email: 'nobody@recyclex.test' });
      expect(res.status).toBe(200);
    }
    const rateLimited = await request(limitedApp)
      .post('/api/v1/auth/email-verification/resend')
      .send({ email: 'nobody@recyclex.test' });
    expect(rateLimited.status).toBe(429);
  });

  it('11. allows only one concurrent verification request to claim a token', async () => {
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Concurrent Verification Customer',
      email: 'concurrent-verify@recyclex.test',
      phoneNumber: '+251911123458',
      password: STRONG_PASSWORD,
      role: UserRole.CUSTOMER,
    });

    const token = state.sentVerificationTokens[0];
    const user = state.users[0];
    const originalSave = user.save;
    let saveCalls = 0;
    let releaseSave!: () => void;
    let signalClaimed!: () => void;
    const saveGate = new Promise<void>((resolve) => {
      releaseSave = resolve;
    });
    const claimed = new Promise<void>((resolve) => {
      signalClaimed = resolve;
    });

    user.save = async () => {
      saveCalls += 1;
      signalClaimed();
      await saveGate;
      return user;
    };

    const firstVerification = emailVerificationService.verifyEmail(token);
    await claimed;

    await expect(emailVerificationService.verifyEmail(token)).rejects.toMatchObject({
      statusCode: 400,
    });

    releaseSave();
    await expect(firstVerification).resolves.toMatchObject({
      message: 'Email verified successfully. You can now log in.',
    });

    expect(saveCalls).toBe(1);
    expect(state.users[0].status).toBe(AccountStatus.ACTIVE);
    expect(state.users[0].isEmailVerified).toBe(true);
    expect(state.verificationTokens[0].usedAt).toBeInstanceOf(Date);
    expect(state.verificationTokens[0].claimId).toBeUndefined();
    user.save = originalSave;
  });

  it('12. releases a claimed token after activation failure and allows recovery', async () => {
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Recovery Verification Customer',
      email: 'recovery-verify@recyclex.test',
      phoneNumber: '+251911123459',
      password: STRONG_PASSWORD,
      role: UserRole.CUSTOMER,
    });

    const token = state.sentVerificationTokens[0];
    const user = state.users[0];
    const originalSave = user.save;
    user.save = async () => {
      user.isEmailVerified = false;
      user.status = AccountStatus.PENDING_EMAIL_VERIFICATION;
      throw new Error('simulated activation failure');
    };

    await expect(emailVerificationService.verifyEmail(token)).rejects.toMatchObject({
      statusCode: 500,
    });
    expect(user.isEmailVerified).toBe(false);
    expect(user.status).toBe(AccountStatus.PENDING_EMAIL_VERIFICATION);
    expect(state.verificationTokens[0].usedAt).toBeUndefined();
    expect(state.verificationTokens[0].claimId).toBeUndefined();

    user.save = originalSave;
    await expect(emailVerificationService.verifyEmail(token)).resolves.toMatchObject({
      message: 'Email verified successfully. You can now log in.',
    });
    expect(user.isEmailVerified).toBe(true);
    expect(user.status).toBe(AccountStatus.ACTIVE);
    expect(state.verificationTokens[0].usedAt).toBeInstanceOf(Date);
  });

  it('13. keeps Kebele Collector, Community Collector, and Company accounts pending after email verification', async () => {
    const registrations = [
      {
        role: UserRole.KEBELE_COLLECTOR,
        email: 'kebele-verified@recyclex.test',
        phoneNumber: '+251911123460',
      },
      {
        role: UserRole.COMMUNITY_COLLECTOR,
        email: 'community-verified@recyclex.test',
        phoneNumber: '+251911123461',
      },
      {
        role: UserRole.COMPANY,
        email: 'company-verified@recyclex.test',
        phoneNumber: '+251911123462',
        companyName: 'Verified Company',
      },
    ];

    for (const registration of registrations) {
      const response = await request(app).post('/api/v1/auth/register').send({
        fullName: `${registration.role} User`,
        ...registration,
        password: STRONG_PASSWORD,
      });
      expect(response.status).toBe(201);
      expect(response.body.data.user.status).toBe(AccountStatus.PENDING_APPROVAL);
    }

    const tokens = [...state.sentVerificationTokens];
    for (let index = 0; index < registrations.length; index += 1) {
      await expect(emailVerificationService.verifyEmail(tokens[index])).resolves.toMatchObject({
        message: 'Email verified successfully. You can now log in.',
      });
      const user = state.users[index];
      expect(user.isEmailVerified).toBe(true);
      expect(user.status).toBe(AccountStatus.PENDING_APPROVAL);
    }
  });

  it('14. allows Admin to create Kebele Collector, Community Collector, and Company accounts securely while blocking non-admins', async () => {
    await seedInitialAdmin({
      INITIAL_ADMIN_EMAIL: 'admin-create@recyclex.test',
      INITIAL_ADMIN_PASSWORD: STRONG_PASSWORD,
      INITIAL_ADMIN_FULL_NAME: 'Primary Admin',
      INITIAL_ADMIN_PHONE: '+251911990000',
    });

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin-create@recyclex.test',
      password: STRONG_PASSWORD,
    });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.data.tokens.accessToken as string;

    const kebeleRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        role: UserRole.KEBELE_COLLECTOR,
        fullName: 'Kebele Admin Created',
        email: 'admin-kebele@recyclex.test',
        phoneNumber: '+251911990001',
        zoneOrSubcity: 'Bole',
        password: STRONG_PASSWORD,
      });
    expect(kebeleRes.status).toBe(201);
    expect(kebeleRes.body.data.role).toBe(UserRole.KEBELE_COLLECTOR);
    expect(kebeleRes.body.data.status).toBe(AccountStatus.ACTIVE);
    expect(kebeleRes.body.data.isEmailVerified).toBe(true);

    const communityRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        role: UserRole.COMMUNITY_COLLECTOR,
        fullName: 'Community Admin Created',
        email: 'admin-community@recyclex.test',
        phoneNumber: '+251911990002',
        zoneOrSubcity: 'Yeka',
        password: STRONG_PASSWORD,
      });
    expect(communityRes.status).toBe(201);
    expect(communityRes.body.data.role).toBe(UserRole.COMMUNITY_COLLECTOR);

    const companyRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        role: UserRole.COMPANY,
        fullName: 'Company Rep',
        companyName: 'Addis Recovery PLC',
        registrationNumber: 'REG-2026-88',
        zoneOrSubcity: 'Kirkos',
        email: 'admin-company@recyclex.test',
        phoneNumber: '+251911990003',
        password: STRONG_PASSWORD,
      });
    expect(companyRes.status).toBe(201);
    expect(companyRes.body.data.role).toBe(UserRole.COMPANY);
    expect(companyRes.body.data.companyName).toBe('Addis Recovery PLC');

    // Non-admin cannot create accounts
    const kebeleLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin-kebele@recyclex.test',
      password: STRONG_PASSWORD,
    });
    expect(kebeleLogin.status).toBe(200);
    const forbidden = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${kebeleLogin.body.data.tokens.accessToken}`)
      .send({
        role: UserRole.COMPANY,
        fullName: 'Blocked',
        companyName: 'Blocked PLC',
        registrationNumber: 'BLK-1',
        email: 'blocked@recyclex.test',
        phoneNumber: '+251911990004',
        password: STRONG_PASSWORD,
      });
    expect(forbidden.status).toBe(403);

    // Reject creating admin or duplicate email
    const badRole = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        role: UserRole.ADMIN,
        fullName: 'Bad Admin',
        email: 'bad-admin@recyclex.test',
        phoneNumber: '+251911990005',
        password: STRONG_PASSWORD,
      });
    expect(badRole.status).toBe(400);

    const dup = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        role: UserRole.KEBELE_COLLECTOR,
        fullName: 'Dup',
        email: 'admin-kebele@recyclex.test',
        phoneNumber: '+251911990006',
        zoneOrSubcity: 'Bole',
        password: STRONG_PASSWORD,
      });
    expect(dup.status).toBe(409);
  });
});
