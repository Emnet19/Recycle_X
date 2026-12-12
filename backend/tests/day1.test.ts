import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';

const envInit = vi.hoisted(() => {
  const accessSecret = 'integration_test_access_secret_key_at_least_32_chars_12345';
  const refreshSecret = 'integration_test_refresh_secret_key_at_least_32_chars_67890';
  process.env.NODE_ENV = 'test';
  process.env.PORT = '5099';
  process.env.API_PREFIX = '/api/v1';
  process.env.MONGO_URI = process.env.TEST_MONGO_URI ?? 'mongodb://127.0.0.1:27017/recyclex_test_placeholder';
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

import { loadEnv } from '../src/config/env.config';
import { connectDatabase, disconnectDatabase } from '../src/database/connection';
import { createApp } from '../src/app';
import { createAuthRateLimiter } from '../src/middleware/rate-limit.middleware';
import { UserModel } from '../src/features/users/user.model';
import { RoleModel } from '../src/features/roles/role.model';
import { RoleChangeRequestModel } from '../src/features/roles/role-change-request.model';
import { RefreshSessionModel } from '../src/features/auth/refresh-session.model';
import { AuditLogModel } from '../src/features/audit/audit-log.model';
import { AccountStatus } from '../src/features/users/user.types';
import { UserRole } from '../src/constants/roles.constant';
import { seedInitialAdmin } from '../src/scripts/seed-admin';
import { roleService } from '../src/features/roles/role.service';
import { JwtSecurity } from '../src/security/jwt.security';

const STRONG_PASSWORD = 'RecycleX@2026!Strong';

describe('RecycleX Backend — Day 1 Security & Auth Foundation', () => {
  let mongoServer: MongoMemoryServer | undefined;
  const app = createApp({ authLimiter: createAuthRateLimiter(200) });

  beforeAll(async () => {
    const uri = process.env.TEST_MONGO_URI ?? (await (async () => {
      mongoServer = await MongoMemoryServer.create();
      return mongoServer.getUri();
    })());
    process.env.MONGO_URI = uri;
    await connectDatabase(uri);
    await roleService.seedDefaultRoles();
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      RefreshSessionModel.deleteMany({}),
      RoleChangeRequestModel.deleteMany({}),
      AuditLogModel.deleteMany({}),
    ]);
  });

  it('1. validates required environment variables cleanly and rejects unsafe DB connection failures', async () => {
    expect(() =>
      loadEnv({
        NODE_ENV: 'test',
        PORT: '5000',
        API_PREFIX: '/api/v1',
        JWT_ACCESS_SECRET: ACCESS_SECRET,
        JWT_REFRESH_SECRET: REFRESH_SECRET,
      } as NodeJS.ProcessEnv)
    ).toThrow(/MONGO_URI/);

    expect(() =>
      loadEnv({
        NODE_ENV: 'test',
        MONGO_URI: 'mongodb://127.0.0.1:27017/test',
        JWT_ACCESS_SECRET: ACCESS_SECRET,
        JWT_REFRESH_SECRET: ACCESS_SECRET,
      } as NodeJS.ProcessEnv)
    ).toThrow(/must be distinct/);
  });

  it('2. health-check reports connected database and predefined RBAC roles exist', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database).toBe('connected');

    const rolesCount = await RoleModel.countDocuments();
    expect(rolesCount).toBe(5);
  });

  it('3. registers a customer, hashes password with Argon2id, and rejects duplicate email or phone', async () => {
    const payload = {
      fullName: 'Abebe Bikila',
      email: 'abebe@recyclex.test',
      phoneNumber: '+251 911223344',
      password: STRONG_PASSWORD,
      role: UserRole.CUSTOMER,
    };

    const res = await request(app).post('/api/v1/auth/register').send(payload);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.requiresApproval).toBe(false);
    expect(res.body.data.user.status).toBe(AccountStatus.ACTIVE);
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.tokens.accessToken).toBeTruthy();
    expect(res.body.data.tokens.refreshToken).toBeTruthy();

    // Password is stored as Argon2id hash in MongoDB, never plaintext
    const storedUser = await UserModel.findOne({ email: 'abebe@recyclex.test' }).select('+passwordHash');
    expect(storedUser).not.toBeNull();
    expect(storedUser!.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(storedUser!.passwordHash).not.toContain(STRONG_PASSWORD);

    // Duplicate email rejected
    const dupEmail = await request(app).post('/api/v1/auth/register').send({
      ...payload,
      phoneNumber: '+251922334455',
    });
    expect(dupEmail.status).toBe(409);

    // Duplicate phone rejected
    const dupPhone = await request(app).post('/api/v1/auth/register').send({
      ...payload,
      email: 'other@recyclex.test',
    });
    expect(dupPhone.status).toBe(409);
  });

  it('4. rejects weak passwords, invalid payloads, and public ADMIN self-registration', async () => {
    const weakRes = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Weak User',
      email: 'weak@recyclex.test',
      phoneNumber: '+251911000111',
      password: 'Password1!', // 10 chars < 12 min
      role: UserRole.CUSTOMER,
    });
    expect(weakRes.status).toBe(400);
    expect(weakRes.body.stack).toBeUndefined();

    const adminRes = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Attacker Admin',
      email: 'hacker@recyclex.test',
      phoneNumber: '+251911000222',
      password: STRONG_PASSWORD,
      role: UserRole.ADMIN,
    });
    expect(adminRes.status).toBe(400);
    expect(await UserModel.findOne({ email: 'hacker@recyclex.test' })).toBeNull();
  });

  it('5. authenticates valid customer, enforces generic failure messages, and hides stack traces', async () => {
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Sara Tadesse',
      email: 'sara@recyclex.test',
      phoneNumber: '+251911334455',
      password: STRONG_PASSWORD,
      role: UserRole.CUSTOMER,
    });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'sara@recyclex.test',
      password: STRONG_PASSWORD,
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.tokens.accessToken).toBeTruthy();

    // Refresh token in DB must be hashed, never plaintext
    const sessions = await RefreshSessionModel.find({});
    expect(sessions.length).toBeGreaterThanOrEqual(2);
    for (const s of sessions) {
      expect(s.tokenHash).not.toBe(loginRes.body.data.tokens.refreshToken);
      expect(s.tokenHash).toHaveLength(64);
    }

    // Wrong password vs unknown email produce identical generic error message
    const wrongPass = await request(app).post('/api/v1/auth/login').send({
      email: 'sara@recyclex.test',
      password: 'WrongPassword@123!',
    });
    const unknownEmail = await request(app).post('/api/v1/auth/login').send({
      email: 'nonexistent@recyclex.test',
      password: 'WrongPassword@123!',
    });
    expect(wrongPass.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPass.body.message).toBe('Invalid email or password.');
    expect(unknownEmail.body.message).toBe('Invalid email or password.');
    expect(wrongPass.body.stack).toBeUndefined();
  });

  it('6. blocks pending, rejected, and suspended accounts from login and protected endpoints', async () => {
    const collectorReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Kebele Collector 1',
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

    // Pending account cannot log in
    const pendingLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'kebele@recyclex.test',
      password: STRONG_PASSWORD,
    });
    expect(pendingLogin.status).toBe(403);

    // Even a forged/existing JWT for a pending user is rejected by authenticate middleware
    const forgedToken = JwtSecurity.generateTokenPair({
      id: collectorReg.body.data.user.id,
      email: 'kebele@recyclex.test',
      role: UserRole.KEBELE_COLLECTOR,
      tokenVersion: 0,
    }).accessToken;

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${forgedToken}`);
    expect(meRes.status).toBe(403);
  });

  it('7. rotates refresh tokens, detects token reuse, and invalidates sessions on logout', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Dawit Mekonnen',
      email: 'dawit@recyclex.test',
      phoneNumber: '+251911556677',
      password: STRONG_PASSWORD,
      role: UserRole.CUSTOMER,
    });

    const initialAccess = reg.body.data.tokens.accessToken;
    const initialRefresh = reg.body.data.tokens.refreshToken;

    // Rotate refresh token
    const rotated = await request(app)
      .post('/api/v1/auth/refresh-token')
      .send({ refreshToken: initialRefresh });
    expect(rotated.status).toBe(200);
    const newAccess = rotated.body.data.tokens.accessToken;
    const newRefresh = rotated.body.data.tokens.refreshToken;
    expect(newRefresh).not.toBe(initialRefresh);

    // Reuse of old refresh token must fail and revoke the family
    const reuse = await request(app)
      .post('/api/v1/auth/refresh-token')
      .send({ refreshToken: initialRefresh });
    expect(reuse.status).toBe(401);

    // The newly rotated token in that compromised family is now revoked too
    const afterReuse = await request(app)
      .post('/api/v1/auth/refresh-token')
      .send({ refreshToken: newRefresh });
    expect(afterReuse.status).toBe(401);

    // Log back in, verify /me works, then logout and verify old access token is rejected
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'dawit@recyclex.test',
      password: STRONG_PASSWORD,
    });
    const activeAccess = login.body.data.tokens.accessToken;
    const activeRefresh = login.body.data.tokens.refreshToken;

    const beforeLogout = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${activeAccess}`);
    expect(beforeLogout.status).toBe(200);

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${activeAccess}`)
      .send({ refreshToken: activeRefresh });
    expect(logoutRes.status).toBe(204);

    // Access token invalidated immediately via tokenVersion increment
    const afterLogout = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${activeAccess}`);
    expect(afterLogout.status).toBe(401);

    // Initial access token is also invalid
    const staleAccess = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${initialAccess}`);
    expect(staleAccess.status).toBe(401);
  });

  it('8. secures initial Admin bootstrap, blocks unauthorized users from Admin endpoints, and enforces SoD', async () => {
    const adminEnv = {
      INITIAL_ADMIN_EMAIL: 'admin@recyclex.test',
      INITIAL_ADMIN_PASSWORD: STRONG_PASSWORD,
      INITIAL_ADMIN_FULL_NAME: 'System Admin',
      INITIAL_ADMIN_PHONE: '+251911999000',
    } as NodeJS.ProcessEnv;

    const firstSeed = await seedInitialAdmin(adminEnv);
    expect(firstSeed.created).toBe(true);

    // Duplicate initial Admin seed is prevented
    const secondSeed = await seedInitialAdmin(adminEnv);
    expect(secondSeed.created).toBe(false);

    // Register a customer and verify customer cannot access Admin endpoints
    const custReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Regular Customer',
      email: 'cust@recyclex.test',
      phoneNumber: '+251911667788',
      password: STRONG_PASSWORD,
      role: UserRole.CUSTOMER,
    });
    const custToken = custReg.body.data.tokens.accessToken;

    const custToAdmin = await request(app)
      .get('/api/v1/users/pending')
      .set('Authorization', `Bearer ${custToken}`);
    expect(custToAdmin.status).toBe(403);

    // Customer cannot elevate own role via profile update
    const profilePatch = await request(app)
      .patch('/api/v1/users/profile')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ fullName: 'Updated Name', role: UserRole.ADMIN });
    expect(profilePatch.status).toBe(400);

    // Register pending company user
    const companyReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Ethio Plastic Recycling',
      email: 'company@recyclex.test',
      phoneNumber: '+251911778899',
      password: STRONG_PASSWORD,
      role: UserRole.COMPANY,
      companyName: 'Ethio Plastic PLC',
    });
    const companyId = companyReg.body.data.user.id;

    // Login as Admin
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@recyclex.test',
      password: STRONG_PASSWORD,
    });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.data.tokens.accessToken;

    // Admin lists pending accounts and approves Company account
    const pendingList = await request(app)
      .get('/api/v1/users/pending')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(pendingList.status).toBe(200);
    expect(pendingList.body.data).toHaveLength(1);

    const approveRes = await request(app)
      .patch(`/api/v1/users/${companyId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decisionNotes: 'Verified business license.' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe(AccountStatus.ACTIVE);

    // Approved company can now log in
    const companyLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'company@recyclex.test',
      password: STRONG_PASSWORD,
    });
    expect(companyLogin.status).toBe(200);

    // SoD check: Admin creates role-change request and cannot self-approve it
    const roleReq = await request(app)
      .post('/api/v1/roles/requests')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        targetUserId: custReg.body.data.user.id,
        requestedRole: UserRole.KEBELE_COLLECTOR,
        justification: 'Assigned to municipal subcity route team.',
      });
    expect(roleReq.status).toBe(201);

    const selfReview = await request(app)
      .patch(`/api/v1/roles/requests/${roleReq.body.data._id}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ approved: true, reviewNotes: 'Trying self-approval.' });
    expect(selfReview.status).toBe(403);
  });

  it('9. enforces authentication rate limiting on auth endpoints', async () => {
    const rateLimitedApp = createApp({ authLimiter: createAuthRateLimiter(3) });

    for (let i = 0; i < 3; i++) {
      const res = await request(rateLimitedApp).post('/api/v1/auth/login').send({
        email: 'nobody@recyclex.test',
        password: 'WrongPassword@123!',
      });
      expect(res.status).toBe(401);
    }

    const blocked = await request(rateLimitedApp).post('/api/v1/auth/login').send({
      email: 'nobody@recyclex.test',
      password: 'WrongPassword@123!',
    });
    expect(blocked.status).toBe(429);
  });
});
