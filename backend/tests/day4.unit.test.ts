import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => {
  let idSequence = 1;
  const users: Array<Record<string, any>> = [];
  const notifications: Array<Record<string, any>> = [];
  const preferences: Array<Record<string, any>> = [];
  const deviceTokens: Array<Record<string, any>> = [];
  const collections: Array<Record<string, any>> = [];

  function nextId(): string {
    const id = String(idSequence).padStart(24, '0');
    idSequence += 1;
    return id;
  }

  function valueAt(record: Record<string, any>, path: string): any {
    return path.split('.').reduce((value, key) => value?.[key], record);
  }

  function sameId(left: unknown, right: unknown): boolean {
    return String(left) === String(right);
  }

  function matches(record: Record<string, any>, filter: Record<string, any>): boolean {
    return Object.entries(filter).every(([key, expected]) => {
      if (key === '$or') return expected.some((clause: Record<string, any>) => matches(record, clause));
      const actual = key === '_id' ? record._id : valueAt(record, key);
      if (expected && typeof expected === 'object' && '$ne' in expected) {
        return !sameId(actual, expected.$ne);
      }
      if (typeof expected === 'boolean' || typeof expected === 'string' || typeof expected === 'number') {
        return sameId(actual, expected);
      }
      return sameId(actual, expected);
    });
  }

  function query<T>(value: T | T[]) {
    let current = Array.isArray(value) ? [...value] : value;
    const wrapped = {
      select: () => wrapped,
      populate: () => wrapped,
      lean: () => wrapped,
      sort: (spec: Record<string, 1 | -1>) => {
        if (Array.isArray(current)) {
          const [entry] = Object.entries(spec);
          if (entry) {
            const [key, direction] = entry;
            current.sort((left, right) => {
              const leftValue = new Date(valueAt(left as Record<string, any>, key)).getTime();
              const rightValue = new Date(valueAt(right as Record<string, any>, key)).getTime();
              return direction === -1 ? rightValue - leftValue : leftValue - rightValue;
            });
          }
        }
        return wrapped;
      },
      skip: (amount: number) => {
        if (Array.isArray(current)) current = current.slice(amount);
        return wrapped;
      },
      limit: (amount: number) => {
        if (Array.isArray(current)) current = current.slice(0, amount);
        return wrapped;
      },
      then: (resolve: (result: T | T[]) => unknown, reject?: (error: unknown) => unknown) =>
        Promise.resolve(current).then(resolve, reject),
    };
    return wrapped;
  }

  function createUser(role: string): Record<string, any> {
    const now = new Date();
    const user = {
      _id: nextId(),
      email: `${users.length + 1}@recyclex.test`,
      role,
      status: 'ACTIVE',
      isEmailVerified: true,
      fullName: 'Day 4 Test User',
      phoneNumber: `+251900000${String(users.length + 1).padStart(2, '0')}`,
      tokenVersion: 0,
      createdAt: now,
      updatedAt: now,
      save: async () => user,
    };
    users.push(user);
    return user;
  }

  function reset(): void {
    users.length = 0;
    notifications.length = 0;
    preferences.length = 0;
    deviceTokens.length = 0;
    collections.length = 0;
    idSequence = 1;
  }

  return {
    users,
    notifications,
    preferences,
    deviceTokens,
    collections,
    nextId,
    matches,
    query,
    createUser,
    reset,
  };
});

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.PORT = '5100';
  process.env.API_PREFIX = '/api/v1';
  process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/recyclex_day4_unit';
  process.env.JWT_ACCESS_SECRET = 'day4_unit_access_secret_key_at_least_32_characters_long_1234';
  process.env.JWT_REFRESH_SECRET = 'day4_unit_refresh_secret_key_at_least_32_characters_long_5678';
  process.env.ARGON_TIME_COST = '2';
  process.env.ARGON_MEMORY_COST = '16384';
  process.env.ARGON_PARALLELISM = '1';
  process.env.AUTH_RATE_LIMIT_MAX = '500';
});

vi.mock('../src/features/users/user.model', () => ({
  UserModel: {
    findById: (id: unknown) => state.query(state.users.find((user) => state.matches(user, { _id: id })) ?? null),
    findOne: (filter: Record<string, unknown>) =>
      state.query(state.users.find((user) => state.matches(user, filter)) ?? null),
  },
}));

vi.mock('../src/features/notifications/notification.model', () => {
  const NotificationType = {
    PICKUP_CREATED: 'PICKUP_CREATED',
    PICKUP_ASSIGNED: 'PICKUP_ASSIGNED',
    PICKUP_ACCEPTED: 'PICKUP_ACCEPTED',
    PICKUP_IN_PROGRESS: 'PICKUP_IN_PROGRESS',
    PICKUP_COMPLETED: 'PICKUP_COMPLETED',
    PICKUP_CANCELLED: 'PICKUP_CANCELLED',
    GENERAL: 'GENERAL',
  } as const;
  const NotificationResourceType = { COLLECTION: 'Collection' } as const;
  return {
    NotificationType,
    NotificationResourceType,
    NotificationModel: {
      find: (filter: Record<string, unknown>) =>
        state.query(state.notifications.filter((notification) => state.matches(notification, filter))),
      countDocuments: async (filter: Record<string, unknown>) =>
        state.notifications.filter((notification) => state.matches(notification, filter)).length,
      findOneAndUpdate: async (
        filter: Record<string, unknown>,
        update: Record<string, any>,
        options: Record<string, any> = {}
      ) => {
        let notification = state.notifications.find((candidate) => state.matches(candidate, filter));
        if (!notification && options.upsert) {
          const now = new Date();
          notification = {
            ...update.$setOnInsert,
            _id: state.nextId(),
            createdAt: now,
            updatedAt: now,
          };
          state.notifications.push(notification);
        }
        if (notification && update.$set) Object.assign(notification, update.$set, { updatedAt: new Date() });
        return options.new === false ? null : notification ?? null;
      },
      updateMany: async (filter: Record<string, unknown>, update: Record<string, any>) => {
        let modifiedCount = 0;
        for (const notification of state.notifications.filter((candidate) => state.matches(candidate, filter))) {
          const before = JSON.stringify(notification);
          Object.assign(notification, update.$set, { updatedAt: new Date() });
          if (before !== JSON.stringify(notification)) modifiedCount += 1;
        }
        return { modifiedCount };
      },
    },
  };
});

vi.mock('../src/features/notifications/notification-preferences.model', () => ({
  NotificationPreferencesModel: {
    findOneAndUpdate: async (
      filter: Record<string, unknown>,
      update: Record<string, any>
    ) => {
      let preference = state.preferences.find((candidate) => state.matches(candidate, filter));
      if (!preference) {
        preference = {
          ...update.$setOnInsert,
          _id: state.nextId(),
          pickupNotifications: true,
          promotionalNotifications: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        state.preferences.push(preference);
      }
      if (update.$set) Object.assign(preference, update.$set, { updatedAt: new Date() });
      return preference;
    },
  },
}));

vi.mock('../src/features/notifications/device-token.model', () => {
  const DevicePlatform = { ANDROID: 'ANDROID', IOS: 'IOS', WEB: 'WEB' } as const;
  return {
    DevicePlatform,
    DeviceTokenModel: {
      findOne: (filter: Record<string, unknown>) =>
        state.query(state.deviceTokens.find((candidate) => state.matches(candidate, filter)) ?? null),
      updateMany: async (filter: Record<string, any>, update: Record<string, any>) => {
        for (const token of state.deviceTokens.filter((candidate) => state.matches(candidate, filter))) {
          Object.assign(token, update.$set);
        }
        return { modifiedCount: 0 };
      },
      findOneAndUpdate: async (
        filter: Record<string, unknown>,
        update: Record<string, any>
      ) => {
        let deviceToken = state.deviceTokens.find((candidate) => state.matches(candidate, filter));
        if (!deviceToken) {
          deviceToken = {
            ...update.$setOnInsert,
            _id: state.nextId(),
            createdAt: new Date(),
          };
          state.deviceTokens.push(deviceToken);
        }
        Object.assign(deviceToken, update.$set, { updatedAt: new Date() });
        return deviceToken;
      },
    },
  };
});

vi.mock('../src/features/collections/collection.model', () => {
  const PickupType = { SCHEDULED: 'SCHEDULED', EMERGENCY: 'EMERGENCY' } as const;
  const PickupStatus = {
    PENDING: 'PENDING',
    ASSIGNED: 'ASSIGNED',
    ACCEPTED: 'ACCEPTED',
    IN_PROGRESS: 'IN_PROGRESS',
    COMPLETED: 'COMPLETED',
    CANCELLED: 'CANCELLED',
    REJECTED: 'REJECTED',
  } as const;
  const WasteCategory = {
    PLASTIC: 'plastic',
    PAPER: 'paper',
    METAL: 'metal',
    ORGANIC: 'organic',
    ELECTRONIC: 'electronic',
  } as const;
  return {
    PickupType,
    PickupStatus,
    WasteCategory,
    CollectionModel: {
      create: async (document: Record<string, any>) => {
        const now = new Date();
        const pickup: Record<string, any> = {
          ...document,
          _id: state.nextId(),
          createdAt: now,
          updatedAt: now,
          async save() {
            this.updatedAt = new Date();
            return this;
          },
        };
        state.collections.push(pickup);
        return pickup;
      },
      findOne: (filter: Record<string, unknown>) =>
        state.query(state.collections.find((pickup) => state.matches(pickup, filter)) ?? null),
      findById: (id: unknown) =>
        state.query(state.collections.find((pickup) => state.matches(pickup, { _id: id })) ?? null),
      find: (filter: Record<string, unknown>) =>
        state.query(state.collections.filter((pickup) => state.matches(pickup, filter))),
      countDocuments: async (filter: Record<string, unknown>) =>
        state.collections.filter((pickup) => state.matches(pickup, filter)).length,
    },
  };
});

vi.mock('../src/features/audit/audit.service', () => ({
  auditService: { log: vi.fn(async () => undefined) },
}));

import { createApp } from '../src/app';
import { JwtSecurity } from '../src/security/jwt.security';
import { UserRole } from '../src/constants/roles.constant';
import { CollectionService } from '../src/features/collections/collection.service';
import { NotificationType } from '../src/features/notifications/notification.model';
import { notificationService } from '../src/features/notifications/notification.service';

const app = createApp();
const collectionService = new CollectionService();

function seedUser(role: UserRole = UserRole.CUSTOMER): { user: Record<string, any>; token: string } {
  const user = state.createUser(role);
  const token = JwtSecurity.generateTokenPair({
    id: user._id,
    email: user.email,
    role,
    tokenVersion: 0,
  }).accessToken;
  return { user, token };
}

function seedNotification(recipientId: string, read: boolean, type = NotificationType.GENERAL): Record<string, any> {
  const notification = {
    _id: state.nextId(),
    recipientId,
    title: 'Test notification',
    message: 'Test message',
    type,
    read,
    dedupeKey: `TEST:${state.nextId()}`,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  state.notifications.push(notification);
  return notification;
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('RecycleX Backend — Day 4 Notifications', () => {
  beforeEach(() => state.reset());

  it('requires authentication for notification endpoints', async () => {
    const response = await request(app).get('/api/v1/notifications');
    expect(response.status).toBe(401);
  });

  it('lists only the authenticated user notifications with pagination and filters', async () => {
    const owner = seedUser();
    const other = seedUser();
    seedNotification(owner.user._id, false, NotificationType.PICKUP_CREATED);
    seedNotification(owner.user._id, true, NotificationType.GENERAL);
    seedNotification(other.user._id, false, NotificationType.PICKUP_CREATED);

    const response = await request(app)
      .get('/api/v1/notifications?page=1&limit=1&read=false&type=PICKUP_CREATED')
      .set(bearer(owner.token));

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].recipientId).toBe(owner.user._id);
    expect(response.body.meta).toMatchObject({ page: 1, limit: 1, total: 1, totalPages: 1 });
  });

  it('prevents cross-user reads and marks only the owner notification as read', async () => {
    const owner = seedUser();
    const other = seedUser();
    const foreign = seedNotification(other.user._id, false);
    const own = seedNotification(owner.user._id, false);

    const foreignRead = await request(app)
      .patch(`/api/v1/notifications/${foreign._id}/read`)
      .set(bearer(owner.token));
    expect(foreignRead.status).toBe(404);
    expect(state.notifications.find((item) => item._id === foreign._id)?.read).toBe(false);

    const ownRead = await request(app)
      .patch(`/api/v1/notifications/${own._id}/read`)
      .set(bearer(owner.token));
    expect(ownRead.status).toBe(200);
    expect(state.notifications.find((item) => item._id === own._id)?.read).toBe(true);
  });

  it('mark-all-read and unread count remain scoped to the authenticated user', async () => {
    const owner = seedUser();
    const other = seedUser();
    seedNotification(owner.user._id, false);
    seedNotification(owner.user._id, false);
    seedNotification(other.user._id, false);

    const count = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set(bearer(owner.token));
    expect(count.status).toBe(200);
    expect(count.body.data.count).toBe(2);

    const marked = await request(app)
      .patch('/api/v1/notifications/read-all')
      .set(bearer(owner.token));
    expect(marked.status).toBe(200);
    expect(marked.body.data.updatedCount).toBe(2);
    expect(state.notifications.filter((item) => item.recipientId === other.user._id && !item.read)).toHaveLength(1);
  });

  it('uses safe default preferences and rejects arbitrary preference fields', async () => {
    const owner = seedUser();

    const defaults = await request(app)
      .get('/api/v1/notifications/preferences')
      .set(bearer(owner.token));
    expect(defaults.status).toBe(200);
    expect(defaults.body.data).toEqual({ pickupNotifications: true, promotionalNotifications: false });

    const invalid = await request(app)
      .patch('/api/v1/notifications/preferences')
      .set(bearer(owner.token))
      .send({ pickupNotifications: false, role: UserRole.ADMIN });
    expect(invalid.status).toBe(400);

    const updated = await request(app)
      .patch('/api/v1/notifications/preferences')
      .set(bearer(owner.token))
      .send({ pickupNotifications: false });
    expect(updated.status).toBe(200);
    expect(updated.body.data.pickupNotifications).toBe(false);
  });

  it('registers and replaces device tokens without exposing the provider token', async () => {
    const owner = seedUser();
    const first = await request(app)
      .post('/api/v1/notifications/device-token')
      .set(bearer(owner.token))
      .send({ token: 'first-device-token-1234567890', platform: 'ANDROID', deviceId: 'phone-1' });
    expect(first.status).toBe(200);
    expect(JSON.stringify(first.body)).not.toContain('first-device-token-1234567890');

    const second = await request(app)
      .post('/api/v1/notifications/device-token')
      .set(bearer(owner.token))
      .send({ token: 'second-device-token-1234567890', platform: 'ANDROID', deviceId: 'phone-1' });
    expect(second.status).toBe(200);
    expect(state.deviceTokens).toHaveLength(2);
    expect(state.deviceTokens.find((item) => item.token === 'first-device-token-1234567890')?.active).toBe(false);
    expect(state.deviceTokens.find((item) => item.token === 'second-device-token-1234567890')?.active).toBe(true);
  });

  it('rejects a device token already registered to another user', async () => {
    const owner = seedUser();
    const attacker = seedUser();
    const token = 'shared-device-token-1234567890';

    const first = await request(app)
      .post('/api/v1/notifications/device-token')
      .set(bearer(owner.token))
      .send({ token, platform: 'ANDROID' });
    expect(first.status).toBe(200);

    const second = await request(app)
      .post('/api/v1/notifications/device-token')
      .set(bearer(attacker.token))
      .send({ token, platform: 'IOS' });
    expect(second.status).toBe(409);
    expect(state.deviceTokens).toHaveLength(1);
    expect(String(state.deviceTokens[0].userId)).toBe(String(owner.user._id));
  });

  it('honors notification preferences for server-created notifications', async () => {
    const owner = seedUser();

    await request(app)
      .patch('/api/v1/notifications/preferences')
      .set(bearer(owner.token))
      .send({ pickupNotifications: false, promotionalNotifications: false });

    const blockedPickup = await notificationService.createForUser(owner.user._id, {
      title: 'Pickup update',
      message: 'Your pickup was updated.',
      type: NotificationType.PICKUP_CREATED,
      dedupeKey: 'PICKUP_CREATED:test-blocked',
    });
    expect(blockedPickup).toBeNull();

    const update = await request(app)
      .patch('/api/v1/notifications/preferences')
      .set(bearer(owner.token))
      .send({ pickupNotifications: true, promotionalNotifications: true });
    expect(update.status).toBe(200);

    const allowedPickup = await notificationService.createForUser(owner.user._id, {
      title: 'Pickup update',
      message: 'Your pickup was updated.',
      type: NotificationType.PICKUP_CREATED,
      dedupeKey: 'PICKUP_CREATED:test-allowed',
    });
    expect(allowedPickup).not.toBeNull();

    const allowedGeneral = await notificationService.createForUser(owner.user._id, {
      title: 'RecycleX announcement',
      message: 'A general announcement.',
      type: NotificationType.GENERAL,
      dedupeKey: 'GENERAL:test-allowed',
    });
    expect(allowedGeneral).not.toBeNull();
  });

  it('creates pickup lifecycle notifications and prevents duplicate assignment notifications', async () => {
    const customer = seedUser(UserRole.CUSTOMER);
    const collector = seedUser(UserRole.KEBELE_COLLECTOR);
    const admin = seedUser(UserRole.ADMIN);
    const pickup = await collectionService.createPickup(customer.user._id, {
      categories: ['plastic' as never],
      scheduledDate: new Date(Date.now() + 86_400_000).toISOString(),
      address: { street: 'Bole Road', subcity: 'Bole' },
    });

    expect(state.notifications.filter((item) => item.type === NotificationType.PICKUP_CREATED)).toHaveLength(1);

    await collectionService.assignCollector(admin.user._id, pickup._id.toString(), {
      collectorId: collector.user._id,
    });
    await collectionService.assignCollector(admin.user._id, pickup._id.toString(), {
      collectorId: collector.user._id,
    });
    expect(state.notifications.filter((item) => item.type === NotificationType.PICKUP_ASSIGNED)).toHaveLength(2);

    await collectionService.updateAssignedStatus(
      collector.user._id,
      pickup._id.toString(),
      'ACCEPTED' as never
    );
    await collectionService.updateAssignedStatus(
      collector.user._id,
      pickup._id.toString(),
      'IN_PROGRESS' as never
    );
    await collectionService.updateAssignedStatus(
      collector.user._id,
      pickup._id.toString(),
      'COMPLETED' as never,
      { actualWeightKg: 5 }
    );

    expect(state.notifications.map((item) => item.type)).toEqual(
      expect.arrayContaining([
        NotificationType.PICKUP_ACCEPTED,
        NotificationType.PICKUP_IN_PROGRESS,
        NotificationType.PICKUP_COMPLETED,
      ])
    );
  });

  it('creates cancellation notifications for the customer and assigned collector', async () => {
    const customer = seedUser(UserRole.CUSTOMER);
    const collector = seedUser(UserRole.KEBELE_COLLECTOR);
    const admin = seedUser(UserRole.ADMIN);
    const pickup = await collectionService.createPickup(customer.user._id, {
      categories: ['paper' as never],
      scheduledDate: new Date(Date.now() + 86_400_000).toISOString(),
      address: { street: 'Bole Road', subcity: 'Bole' },
    });
    await collectionService.assignCollector(admin.user._id, pickup._id.toString(), {
      collectorId: collector.user._id,
    });
    await collectionService.cancelOwnPickup(customer.user._id, pickup._id.toString(), 'Plans changed.');

    expect(state.notifications.filter((item) => item.type === NotificationType.PICKUP_CANCELLED)).toHaveLength(2);
    const cancellationRecipients = state.notifications
      .filter((item) => item.type === NotificationType.PICKUP_CANCELLED)
      .map((item) => String(item.recipientId));
    expect(cancellationRecipients).toContain(String(customer.user._id));
    expect(cancellationRecipients).toContain(String(collector.user._id));
  });
});
