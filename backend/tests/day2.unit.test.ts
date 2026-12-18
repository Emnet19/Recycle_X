import request from 'supertest';
import { Types } from 'mongoose';
import { describe, it, expect, beforeEach, vi } from 'vitest';

const envInit = vi.hoisted(() => {
  const accessSecret = 'day2_unit_access_secret_key_at_least_32_characters_long_1234';
  const refreshSecret = 'day2_unit_refresh_secret_key_at_least_32_characters_long_5678';
  process.env.NODE_ENV = 'test';
  process.env.PORT = '5098';
  process.env.API_PREFIX = '/api/v1';
  process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/recyclex_day2_unit';
  process.env.JWT_ACCESS_SECRET = accessSecret;
  process.env.JWT_REFRESH_SECRET = refreshSecret;
  process.env.ARGON_TIME_COST = '2';
  process.env.ARGON_MEMORY_COST = '16384';
  process.env.ARGON_PARALLELISM = '1';
  process.env.AUTH_RATE_LIMIT_MAX = '500';
  return { accessSecret, refreshSecret };
});

const ACCESS_SECRET = envInit.accessSecret;
const REFRESH_SECRET = envInit.refreshSecret;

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
  mfaEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
  toString(): string;
  save: () => Promise<MockUserRecord>;
}

interface MockCollectionRecord {
  _id: Types.ObjectId;
  customerId: Types.ObjectId;
  assignedCollectorId?: Types.ObjectId;
  companyId?: Types.ObjectId;
  type: string;
  status: string;
  categories: string[];
  estimatedWeightKg?: number;
  actualWeightKg?: number;
  scheduledDate: Date;
  address: { street: string; subcity: string; kebele?: string; coordinates?: unknown };
  notes?: string;
  statusHistory: Array<{ status: string; changedBy: Types.ObjectId; changedAt: Date; note?: string }>;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  toString(): string;
  save: () => Promise<MockCollectionRecord>;
}

const state = vi.hoisted(() => ({
  users: [] as MockUserRecord[],
  collections: [] as MockCollectionRecord[],
}));

function getPath(record: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((target, key) => {
    if (target && typeof target === 'object') {
      return (target as Record<string, unknown>)[key];
    }
    return undefined;
  }, record);
}

function matches(record: Record<string, unknown>, filter: Record<string, unknown>): boolean {
  for (const [key, expected] of Object.entries(filter)) {
    if (key === '$or') {
      const clauses = expected as Array<Record<string, unknown>>;
      if (!clauses.some((clause) => matches(record, clause))) return false;
      continue;
    }

    const actual = key === '_id' ? record._id : getPath(record, key);

    if (expected instanceof RegExp) {
      if (!expected.test(String(actual ?? ''))) return false;
      continue;
    }
    if (expected instanceof Types.ObjectId) {
      if (String(actual) !== String(expected)) return false;
      continue;
    }
    if (Array.isArray(actual) && !Array.isArray(expected)) {
      if (!actual.includes(expected)) return false;
      continue;
    }
    if (actual !== expected) return false;
  }
  return true;
}

function wrapQuery<T>(initial: T[]) {
  let current = [...initial];
  const query = {
    select: () => query,
    populate: () => query,
    lean: () => query,
    sort: (spec: Record<string, 1 | -1>) => {
      const [entry] = Object.entries(spec);
      if (entry) {
        const [key, direction] = entry;
        current.sort((a, b) => {
          const av = new Date(getPath(a, key) as string | number | Date).getTime();
          const bv = new Date(getPath(b, key) as string | number | Date).getTime();
          const delta = (Number.isNaN(av) ? 0 : av) - (Number.isNaN(bv) ? 0 : bv);
          return direction < 0 ? -delta : delta;
        });
      }
      return query;
    },
    skip: (amount: number) => {
      current = current.slice(amount);
      return query;
    },
    limit: (amount: number) => {
      current = current.slice(0, amount);
      return query;
    },
    then: (resolve: (value: T[]) => unknown, reject?: (err: unknown) => unknown) =>
      Promise.resolve(current).then(resolve, reject),
  };
  return query;
}

function wrapSingle<T>(value: T | null) {
  const query = {
    select: () => query,
    populate: () => query,
    lean: () => query,
    then: (resolve: (value: T | null) => unknown, reject?: (err: unknown) => unknown) =>
      Promise.resolve(value).then(resolve, reject),
  };
  return query;
}

vi.mock('../src/features/users/user.model', () => {
  const UserModel = {
    findOne: (filter: Record<string, unknown>) =>
      wrapSingle(state.users.find((u) => matches(u as unknown as Record<string, unknown>, filter)) ?? null),
    findById: (id: unknown) =>
      wrapSingle(state.users.find((u) => u._id.toString() === String(id)) ?? null),
    find: (filter: Record<string, unknown> = {}) =>
      wrapQuery(state.users.filter((u) => matches(u as unknown as Record<string, unknown>, filter))),
    countDocuments: async (filter: Record<string, unknown> = {}) =>
      state.users.filter((u) => matches(u as unknown as Record<string, unknown>, filter)).length,
    create: async (doc: Record<string, unknown>) => {
      const now = new Date();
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
        createdAt: now,
        updatedAt: now,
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
      const user = state.users.find((u) => u._id.toString() === String(id)) ?? null;
      if (user) {
        const $set = update.$set as Record<string, unknown> | undefined;
        const $inc = update.$inc as Record<string, number> | undefined;
        if ($set) Object.assign(user, $set);
        if ($inc) {
          for (const [key, delta] of Object.entries($inc)) {
            (user as unknown as Record<string, number>)[key] =
              ((user as unknown as Record<string, number>)[key] ?? 0) + delta;
          }
        }
      }
      return wrapSingle(user);
    },
  };
  return { UserModel };
});

vi.mock('../src/features/auth/refresh-session.model', () => {
  const RefreshSessionModel = {
    create: async (doc: Record<string, unknown>) => ({ ...doc }),
    findOne: async () => null,
    updateOne: async () => ({ modifiedCount: 0 }),
    updateMany: async () => ({ modifiedCount: 0 }),
  };
  return { RefreshSessionModel };
});

vi.mock('../src/features/audit/audit.service', () => ({
  auditService: { log: vi.fn(async () => undefined) },
  AuditService: class {
    async log(): Promise<void> {
      return undefined;
    }
  },
}));

vi.mock('../src/features/notifications/notification.service', () => ({
  notificationService: {
    createForUsers: vi.fn(async () => undefined),
  },
}));

vi.mock('../src/features/collections/collection.model', () => {
  const PickupType = { SCHEDULED: 'SCHEDULED', EMERGENCY: 'EMERGENCY' };
  const PickupStatus = {
    PENDING: 'PENDING',
    ASSIGNED: 'ASSIGNED',
    ACCEPTED: 'ACCEPTED',
    IN_PROGRESS: 'IN_PROGRESS',
    COMPLETED: 'COMPLETED',
    CANCELLED: 'CANCELLED',
    REJECTED: 'REJECTED',
  };
  const WasteCategory = {
    PLASTIC: 'plastic',
    PAPER: 'paper',
    METAL: 'metal',
    ORGANIC: 'organic',
    ELECTRONIC: 'electronic',
  };

  const CollectionModel = {
    create: async (doc: Record<string, unknown>) => {
      const now = new Date();
      const record: MockCollectionRecord = {
        _id: new Types.ObjectId(),
        customerId: doc.customerId as Types.ObjectId,
        assignedCollectorId: doc.assignedCollectorId as Types.ObjectId | undefined,
        companyId: doc.companyId as Types.ObjectId | undefined,
        type: (doc.type as string) ?? PickupType.SCHEDULED,
        status: (doc.status as string) ?? PickupStatus.PENDING,
        categories: (doc.categories as string[]) ?? [],
        estimatedWeightKg: doc.estimatedWeightKg as number | undefined,
        actualWeightKg: doc.actualWeightKg as number | undefined,
        scheduledDate: doc.scheduledDate as Date,
        address: doc.address as MockCollectionRecord['address'],
        notes: doc.notes as string | undefined,
        statusHistory:
          (doc.statusHistory as MockCollectionRecord['statusHistory']) ?? [],
        completedAt: doc.completedAt as Date | undefined,
        createdAt: now,
        updatedAt: now,
        toString() {
          return this._id.toString();
        },
        async save() {
          this.updatedAt = new Date();
          return this;
        },
      };
      state.collections.push(record);
      return record;
    },
    find: (filter: Record<string, unknown> = {}) =>
      wrapQuery(
        state.collections.filter((c) => matches(c as unknown as Record<string, unknown>, filter))
      ),
    countDocuments: async (filter: Record<string, unknown> = {}) =>
      state.collections.filter((c) => matches(c as unknown as Record<string, unknown>, filter)).length,
    findById: (id: unknown) =>
      wrapSingle(state.collections.find((c) => c._id.toString() === String(id)) ?? null),
    findOne: (filter: Record<string, unknown>) =>
      wrapSingle(
        state.collections.find((c) => matches(c as unknown as Record<string, unknown>, filter)) ?? null
      ),
  };

  return { CollectionModel, PickupType, PickupStatus, WasteCategory };
});

import { createApp } from '../src/app';
import { JwtSecurity } from '../src/security/jwt.security';
import { AccountStatus } from '../src/features/users/user.types';
import { UserRole } from '../src/constants/roles.constant';
import { PickupStatus, WasteCategory } from '../src/features/collections/collection.model';

const app = createApp();

let userSeq = 0;
function nextPhone(): string {
  userSeq += 1;
  return `+2519${String(userSeq).padStart(8, '0')}`;
}

interface SeedUserOptions {
  role?: UserRole;
  status?: AccountStatus;
  email?: string;
  fullName?: string;
  zoneOrSubcity?: string;
  companyName?: string;
  registrationNumber?: string;
}

function seedUser(options: SeedUserOptions = {}): { user: MockUserRecord; token: string; id: string } {
  const now = new Date();
  const user: MockUserRecord = {
    _id: new Types.ObjectId(),
    email: options.email ?? `user${userSeq + 1}@recyclex.test`,
    passwordHash: '$argon2id$v=19$m=16384,t=2,p=1$dummy$dummy',
    role: options.role ?? UserRole.CUSTOMER,
    status: options.status ?? AccountStatus.ACTIVE,
    fullName: options.fullName ?? 'Test User',
    phoneNumber: nextPhone(),
    zoneOrSubcity: options.zoneOrSubcity,
    companyName: options.companyName,
    registrationNumber: options.registrationNumber,
    isEmailVerified: true,
    isPhoneVerified: true,
    tokenVersion: 0,
    failedLoginAttempts: 0,
    mfaEnabled: false,
    createdAt: now,
    updatedAt: now,
    toString() {
      return this._id.toString();
    },
    async save() {
      return this;
    },
  };
  state.users.push(user);

  const token = JwtSecurity.generateTokenPair({
    id: user._id.toString(),
    email: user.email,
    role: user.role as UserRole,
    tokenVersion: 0,
  }).accessToken;

  return { user, token, id: user._id.toString() };
}

function seedCollection(options: {
  customerId: Types.ObjectId;
  status?: string;
  assignedCollectorId?: Types.ObjectId;
  companyId?: Types.ObjectId;
  subcity?: string;
}): MockCollectionRecord {
  const now = new Date();
  const record: MockCollectionRecord = {
    _id: new Types.ObjectId(),
    customerId: options.customerId,
    assignedCollectorId: options.assignedCollectorId,
    companyId: options.companyId,
    type: 'SCHEDULED',
    status: options.status ?? PickupStatus.PENDING,
    categories: [WasteCategory.PLASTIC],
    scheduledDate: new Date(now.getTime() + 86_400_000),
    address: { street: 'Main St', subcity: options.subcity ?? 'Bole' },
    statusHistory: [],
    createdAt: now,
    updatedAt: now,
    toString() {
      return this._id.toString();
    },
    async save() {
      this.updatedAt = new Date();
      return this;
    },
  };
  state.collections.push(record);
  return record;
}

function validPickupBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    categories: [WasteCategory.PLASTIC],
    scheduledDate: new Date(Date.now() + 86_400_000).toISOString(),
    address: { street: 'Bole Road 12', subcity: 'Bole', kebele: 'Woreda 03' },
    notes: 'Please call before arriving.',
    ...overrides,
  };
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('RecycleX Backend — Day 2 RBAC, Pickups, Collector & Company Operations', () => {
  beforeEach(() => {
    state.users.length = 0;
    state.collections.length = 0;
    userSeq = 0;
  });

  it('1. blocks customers from administrative endpoints', async () => {
    const customer = seedUser({ role: UserRole.CUSTOMER });

    const listUsers = await request(app).get('/api/v1/users').set(bearer(customer.token));
    expect(listUsers.status).toBe(403);

    const userDetail = await request(app)
      .get(`/api/v1/users/${new Types.ObjectId().toString()}`)
      .set(bearer(customer.token));
    expect(userDetail.status).toBe(403);

    const allPickups = await request(app).get('/api/v1/collections').set(bearer(customer.token));
    expect(allPickups.status).toBe(403);

    const audit = await request(app).get('/api/v1/audit').set(bearer(customer.token));
    expect(audit.status).toBe(403);
  });

  it('2. enforces role boundaries (collector cannot create, customer cannot assign, company cannot administer)', async () => {
    const collector = seedUser({ role: UserRole.KEBELE_COLLECTOR });
    const customer = seedUser({ role: UserRole.CUSTOMER });
    const company = seedUser({ role: UserRole.COMPANY, companyName: 'Green Co' });

    const collectorCreate = await request(app)
      .post('/api/v1/collections')
      .set(bearer(collector.token))
      .send(validPickupBody());
    expect(collectorCreate.status).toBe(403);

    const customerAssign = await request(app)
      .patch(`/api/v1/collections/${new Types.ObjectId().toString()}/assign`)
      .set(bearer(customer.token))
      .send({ collectorId: collector.id });
    expect(customerAssign.status).toBe(403);

    const companyAdmin = await request(app).get('/api/v1/users').set(bearer(company.token));
    expect(companyAdmin.status).toBe(403);
  });

  it('3. lets a customer create and view own pickups, and blocks cross-customer access', async () => {
    const owner = seedUser({ role: UserRole.CUSTOMER });
    const other = seedUser({ role: UserRole.CUSTOMER });

    const created = await request(app)
      .post('/api/v1/collections')
      .set(bearer(owner.token))
      .send(validPickupBody());
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe(PickupStatus.PENDING);
    expect(String(created.body.data.customerId)).toBe(owner.id);

    const pickupId = created.body.data._id as string;

    const myList = await request(app).get('/api/v1/collections/my').set(bearer(owner.token));
    expect(myList.status).toBe(200);
    expect(myList.body.data).toHaveLength(1);

    const ownDetail = await request(app)
      .get(`/api/v1/collections/my/${pickupId}`)
      .set(bearer(owner.token));
    expect(ownDetail.status).toBe(200);

    const foreignDetail = await request(app)
      .get(`/api/v1/collections/my/${pickupId}`)
      .set(bearer(other.token));
    expect(foreignDetail.status).toBe(404);

    const foreignCancel = await request(app)
      .patch(`/api/v1/collections/my/${pickupId}/cancel`)
      .set(bearer(other.token))
      .send({});
    expect(foreignCancel.status).toBe(404);

    const cancel = await request(app)
      .patch(`/api/v1/collections/my/${pickupId}/cancel`)
      .set(bearer(owner.token))
      .send({ note: 'No longer needed.' });
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.status).toBe(PickupStatus.CANCELLED);

    const cancelAgain = await request(app)
      .patch(`/api/v1/collections/my/${pickupId}/cancel`)
      .set(bearer(owner.token))
      .send({});
    expect(cancelAgain.status).toBe(400);
  });

  it('4. rejects invalid pickup payloads and protected mass-assignment fields', async () => {
    const customer = seedUser({ role: UserRole.CUSTOMER });

    const noCategories = await request(app)
      .post('/api/v1/collections')
      .set(bearer(customer.token))
      .send(validPickupBody({ categories: [] }));
    expect(noCategories.status).toBe(400);

    const badDate = await request(app)
      .post('/api/v1/collections')
      .set(bearer(customer.token))
      .send(validPickupBody({ scheduledDate: 'not-a-date' }));
    expect(badDate.status).toBe(400);

    const protectedField = await request(app)
      .post('/api/v1/collections')
      .set(bearer(customer.token))
      .send(validPickupBody({ status: PickupStatus.COMPLETED, assignedCollectorId: customer.id }));
    expect(protectedField.status).toBe(400);

    expect(state.collections).toHaveLength(0);
  });

  it('5. enforces assignment eligibility, ownership, and controlled collector transitions', async () => {
    const customer = seedUser({ role: UserRole.CUSTOMER });
    const admin = seedUser({ role: UserRole.ADMIN });
    const collector = seedUser({ role: UserRole.KEBELE_COLLECTOR, zoneOrSubcity: 'Bole' });
    const otherCollector = seedUser({ role: UserRole.COMMUNITY_COLLECTOR, zoneOrSubcity: 'Bole' });

    const created = await request(app)
      .post('/api/v1/collections')
      .set(bearer(customer.token))
      .send(validPickupBody());
    const pickupId = created.body.data._id as string;

    const assignToCustomer = await request(app)
      .patch(`/api/v1/collections/${pickupId}/assign`)
      .set(bearer(admin.token))
      .send({ collectorId: customer.id });
    expect(assignToCustomer.status).toBe(400);

    const assignToMissing = await request(app)
      .patch(`/api/v1/collections/${pickupId}/assign`)
      .set(bearer(admin.token))
      .send({ collectorId: new Types.ObjectId().toString() });
    expect(assignToMissing.status).toBe(400);

    const assign = await request(app)
      .patch(`/api/v1/collections/${pickupId}/assign`)
      .set(bearer(admin.token))
      .send({ collectorId: collector.id });
    expect(assign.status).toBe(200);
    expect(assign.body.data.status).toBe(PickupStatus.ASSIGNED);
    expect(String(assign.body.data.assignedCollectorId)).toBe(collector.id);

    // Unassigned collector cannot read or modify.
    const foreignStatus = await request(app)
      .patch(`/api/v1/collections/assigned/${pickupId}/status`)
      .set(bearer(otherCollector.token))
      .send({ status: PickupStatus.ACCEPTED });
    expect(foreignStatus.status).toBe(404);

    // A collector cannot use the admin status route (privilege escalation guard).
    const adminRouteByCollector = await request(app)
      .patch(`/api/v1/collections/${pickupId}/status`)
      .set(bearer(collector.token))
      .send({ status: PickupStatus.IN_PROGRESS });
    expect(adminRouteByCollector.status).toBe(403);

    // Admin cannot bypass assignment via the status endpoint.
    const adminSetAssigned = await request(app)
      .patch(`/api/v1/collections/${pickupId}/status`)
      .set(bearer(admin.token))
      .send({ status: PickupStatus.ASSIGNED });
    expect(adminSetAssigned.status).toBe(400);

    const accept = await request(app)
      .patch(`/api/v1/collections/assigned/${pickupId}/status`)
      .set(bearer(collector.token))
      .send({ status: PickupStatus.ACCEPTED });
    expect(accept.status).toBe(200);

    // Invalid jump ACCEPTED -> COMPLETED
    const invalidJump = await request(app)
      .patch(`/api/v1/collections/assigned/${pickupId}/status`)
      .set(bearer(collector.token))
      .send({ status: PickupStatus.COMPLETED });
    expect(invalidJump.status).toBe(400);

    const start = await request(app)
      .patch(`/api/v1/collections/assigned/${pickupId}/status`)
      .set(bearer(collector.token))
      .send({ status: PickupStatus.IN_PROGRESS });
    expect(start.status).toBe(200);

    const complete = await request(app)
      .patch(`/api/v1/collections/assigned/${pickupId}/status`)
      .set(bearer(collector.token))
      .send({ status: PickupStatus.COMPLETED, actualWeightKg: 12.5 });
    expect(complete.status).toBe(200);
    expect(complete.body.data.status).toBe(PickupStatus.COMPLETED);
    expect(complete.body.data.completedAt).toBeTruthy();
    expect(complete.body.data.actualWeightKg).toBe(12.5);

    // Completed pickups cannot be cancelled by the customer.
    const cancelCompleted = await request(app)
      .patch(`/api/v1/collections/my/${pickupId}/cancel`)
      .set(bearer(customer.token))
      .send({});
    expect(cancelCompleted.status).toBe(400);
  });

  it('6. supports collector rejection and admin reassignment', async () => {
    const customer = seedUser({ role: UserRole.CUSTOMER });
    const admin = seedUser({ role: UserRole.ADMIN });
    const collector = seedUser({ role: UserRole.KEBELE_COLLECTOR });
    const replacement = seedUser({ role: UserRole.COMMUNITY_COLLECTOR });

    const created = await request(app)
      .post('/api/v1/collections')
      .set(bearer(customer.token))
      .send(validPickupBody());
    const pickupId = created.body.data._id as string;

    await request(app)
      .patch(`/api/v1/collections/${pickupId}/assign`)
      .set(bearer(admin.token))
      .send({ collectorId: collector.id });

    const reject = await request(app)
      .patch(`/api/v1/collections/assigned/${pickupId}/status`)
      .set(bearer(collector.token))
      .send({ status: PickupStatus.REJECTED, note: 'Vehicle unavailable.' });
    expect(reject.status).toBe(200);
    expect(reject.body.data.status).toBe(PickupStatus.REJECTED);
    expect(reject.body.data.assignedCollectorId).toBeUndefined();

    const reassign = await request(app)
      .patch(`/api/v1/collections/${pickupId}/assign`)
      .set(bearer(admin.token))
      .send({ collectorId: replacement.id });
    expect(reassign.status).toBe(200);
    expect(reassign.body.data.status).toBe(PickupStatus.ASSIGNED);
    expect(String(reassign.body.data.assignedCollectorId)).toBe(replacement.id);
  });

  it('7. restricts collector "available" pickups to their authorized service area', async () => {
    const customer = seedUser({ role: UserRole.CUSTOMER });
    const collector = seedUser({ role: UserRole.KEBELE_COLLECTOR, zoneOrSubcity: 'Bole' });

    seedCollection({ customerId: customer.user._id, subcity: 'Bole' });
    seedCollection({ customerId: customer.user._id, subcity: 'Yeka' });

    const available = await request(app)
      .get('/api/v1/collections/available')
      .set(bearer(collector.token));
    expect(available.status).toBe(200);
    expect(available.body.data).toHaveLength(1);
    expect(available.body.data[0].address.subcity).toBe('Bole');

    const assigned = await request(app)
      .get('/api/v1/collections/assigned')
      .set(bearer(collector.token));
    expect(assigned.status).toBe(200);
    expect(assigned.body.data).toHaveLength(0);
  });

  it('8. lets users update allowed profile fields but blocks role/status mass assignment', async () => {
    const customer = seedUser({ role: UserRole.CUSTOMER, fullName: 'Old Name' });

    const update = await request(app)
      .patch('/api/v1/users/profile')
      .set(bearer(customer.token))
      .send({ fullName: 'New Name', zoneOrSubcity: 'Kirkos' });
    expect(update.status).toBe(200);
    expect(update.body.data.fullName).toBe('New Name');
    expect(update.body.data.passwordHash).toBeUndefined();
    expect(update.body.data.tokenVersion).toBeUndefined();

    const roleEscalation = await request(app)
      .patch('/api/v1/users/profile')
      .set(bearer(customer.token))
      .send({ role: UserRole.ADMIN });
    expect(roleEscalation.status).toBe(400);

    const statusEscalation = await request(app)
      .patch('/api/v1/users/profile')
      .set(bearer(customer.token))
      .send({ status: AccountStatus.ACTIVE });
    expect(statusEscalation.status).toBe(400);

    expect(customer.user.role).toBe(UserRole.CUSTOMER);
  });

  it('9. supports admin user listing/filtering, detail view, and account approval', async () => {
    const admin = seedUser({ role: UserRole.ADMIN });
    const pending = seedUser({
      role: UserRole.COMPANY,
      status: AccountStatus.PENDING_APPROVAL,
      companyName: 'Pending Recycling PLC',
      email: 'pending@recyclex.test',
    });

    const filtered = await request(app)
      .get('/api/v1/users?role=company&status=PENDING_APPROVAL&search=pending')
      .set(bearer(admin.token));
    expect(filtered.status).toBe(200);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0].id).toBe(pending.id);

    const detail = await request(app)
      .get(`/api/v1/users/${pending.id}`)
      .set(bearer(admin.token));
    expect(detail.status).toBe(200);
    expect(detail.body.data.status).toBe(AccountStatus.PENDING_APPROVAL);

    const approve = await request(app)
      .patch(`/api/v1/users/${pending.id}/approve`)
      .set(bearer(admin.token))
      .send({ decisionNotes: 'Verified registration.' });
    expect(approve.status).toBe(200);
    expect(approve.body.data.status).toBe(AccountStatus.ACTIVE);

    const selfApprove = await request(app)
      .patch(`/api/v1/users/${admin.id}/approve`)
      .set(bearer(admin.token))
      .send({});
    expect(selfApprove.status).toBe(403);
  });

  it('10. blocks suspended accounts from protected operations', async () => {
    const customer = seedUser({ role: UserRole.CUSTOMER });
    customer.user.status = AccountStatus.SUSPENDED;

    const response = await request(app)
      .get('/api/v1/collections/my')
      .set(bearer(customer.token));
    expect(response.status).toBe(403);
  });

  it('11. scopes company profile/records to the owning company only', async () => {
    const companyA = seedUser({
      role: UserRole.COMPANY,
      companyName: 'Company A',
      registrationNumber: 'REG-A',
    });
    const companyB = seedUser({ role: UserRole.COMPANY, companyName: 'Company B' });
    const customer = seedUser({ role: UserRole.CUSTOMER });

    const collectionForA = seedCollection({
      customerId: customer.user._id,
      companyId: companyA.user._id,
      status: PickupStatus.COMPLETED,
    });

    const profile = await request(app)
      .get('/api/v1/company/profile')
      .set(bearer(companyA.token));
    expect(profile.status).toBe(200);
    expect(profile.body.data.role).toBe(UserRole.COMPANY);
    expect(profile.body.data.companyName).toBe('Company A');
    expect(profile.body.data.passwordHash).toBeUndefined();
    expect(profile.body.data.tokenVersion).toBeUndefined();

    const ownCollections = await request(app)
      .get('/api/v1/company/collections')
      .set(bearer(companyA.token));
    expect(ownCollections.status).toBe(200);
    expect(ownCollections.body.data).toHaveLength(1);

    const ownDetail = await request(app)
      .get(`/api/v1/company/collections/${collectionForA._id.toString()}`)
      .set(bearer(companyA.token));
    expect(ownDetail.status).toBe(200);

    const foreignDetail = await request(app)
      .get(`/api/v1/company/collections/${collectionForA._id.toString()}`)
      .set(bearer(companyB.token));
    expect(foreignDetail.status).toBe(404);

    const update = await request(app)
      .patch('/api/v1/company/profile')
      .set(bearer(companyA.token))
      .send({ companyName: 'Company A Updated' });
    expect(update.status).toBe(200);
    expect(update.body.data.companyName).toBe('Company A Updated');

    const massAssign = await request(app)
      .patch('/api/v1/company/profile')
      .set(bearer(companyA.token))
      .send({ role: UserRole.ADMIN });
    expect(massAssign.status).toBe(400);

    const companyAdminAccess = await request(app)
      .get('/api/v1/collections')
      .set(bearer(companyA.token));
    expect(companyAdminAccess.status).toBe(403);
  });

  it('12. allows admins to filter pickups by status and view details', async () => {
    const admin = seedUser({ role: UserRole.ADMIN });
    const customer = seedUser({ role: UserRole.CUSTOMER });

    const pending = seedCollection({ customerId: customer.user._id, status: PickupStatus.PENDING });
    seedCollection({ customerId: customer.user._id, status: PickupStatus.COMPLETED });

    const filtered = await request(app)
      .get('/api/v1/collections?status=PENDING')
      .set(bearer(admin.token));
    expect(filtered.status).toBe(200);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0]._id).toBe(pending._id.toString());

    const detail = await request(app)
      .get(`/api/v1/collections/${pending._id.toString()}`)
      .set(bearer(admin.token));
    expect(detail.status).toBe(200);
    expect(detail.body.data.status).toBe(PickupStatus.PENDING);
  });

  it('13. provides admin stats endpoints and pickup search filtering without leaking to non-admins', async () => {
    const admin = seedUser({ role: UserRole.ADMIN });
    const customer = seedUser({ role: UserRole.CUSTOMER });
    seedUser({ role: UserRole.KEBELE_COLLECTOR, status: AccountStatus.PENDING_APPROVAL });

    seedCollection({
      customerId: customer.user._id,
      status: PickupStatus.PENDING,
      subcity: 'Bole',
    });
    seedCollection({
      customerId: customer.user._id,
      status: PickupStatus.COMPLETED,
      subcity: 'Kirkos',
    });

    const userStats = await request(app).get('/api/v1/users/stats').set(bearer(admin.token));
    expect(userStats.status).toBe(200);
    expect(userStats.body.data.totalUsers).toBe(3);
    expect(userStats.body.data.byRole.customer).toBe(1);
    expect(userStats.body.data.byStatus.PENDING_APPROVAL).toBe(1);

    const pickupStats = await request(app).get('/api/v1/collections/stats').set(bearer(admin.token));
    expect(pickupStats.status).toBe(200);
    expect(pickupStats.body.data.totalPickups).toBe(2);
    expect(pickupStats.body.data.byStatus.PENDING).toBe(1);
    expect(pickupStats.body.data.byStatus.COMPLETED).toBe(1);

    const searchRes = await request(app)
      .get('/api/v1/collections?search=Kirkos')
      .set(bearer(admin.token));
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].address.subcity).toBe('Kirkos');

    const denied = await request(app).get('/api/v1/users/stats').set(bearer(customer.token));
    expect(denied.status).toBe(403);
  });
});
