import {
  AccountStatus,
  AdminCreateUserPayload,
  ApiEnvelope,
  AuditLogEntry,
  CompanyProfile,
  PaginatedMeta,
  PickupRecord,
  PickupStatsResponse,
  PickupStatus,
  PickupType,
  UserRecord,
  UserRole,
  UserStatsResponse,
} from '../types/api';

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.toString().replace(/\/$/, '') ||
  'http://localhost:5000/api/v1';

const STORAGE_KEY = 'recyclex_web_session';

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  user?: UserRecord;
}

export class ApiError extends Error {
  status: number;
  errorCode?: string;

  constructor(message: string, status: number, errorCode?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

export function readStoredSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.accessToken || !parsed?.refreshToken) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredSession(session: StoredSession): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota issues in restricted browsers.
  }
}

export function clearStoredSession(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore.
  }
}

type SessionInvalidatedListener = () => void;
let onSessionInvalidated: SessionInvalidatedListener | null = null;
let inflightRefresh: Promise<boolean> | null = null;

export function setOnSessionInvalidated(listener: SessionInvalidatedListener | null): void {
  onSessionInvalidated = listener;
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown> | null> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function refreshSession(): Promise<boolean> {
  if (inflightRefresh) return inflightRefresh;

  inflightRefresh = (async () => {
    const session = readStoredSession();
    if (!session?.refreshToken) return false;
    try {
      const res = await fetch(`${BASE_URL}/auth/refresh-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: session.refreshToken }),
      });
      const json = (await parseJsonSafe(res)) as ApiEnvelope<{
        tokens?: { accessToken: string; refreshToken: string };
      }> | null;
      if (!res.ok || !json?.data?.tokens?.accessToken || !json?.data?.tokens?.refreshToken) {
        clearStoredSession();
        onSessionInvalidated?.();
        return false;
      }
      writeStoredSession({
        ...session,
        accessToken: json.data.tokens.accessToken,
        refreshToken: json.data.tokens.refreshToken,
      });
      return true;
    } catch {
      clearStoredSession();
      onSessionInvalidated?.();
      return false;
    } finally {
      inflightRefresh = null;
    }
  })();

  return inflightRefresh;
}

async function request<T>(
  path: string,
  options: RequestInit & { auth?: boolean; allowRefresh?: boolean } = {}
): Promise<ApiEnvelope<T>> {
  const { auth = true, allowRefresh = true, headers, ...init } = options;
  const session = readStoredSession();

  const reqHeaders = new Headers(headers);
  if (!reqHeaders.has('Content-Type') && init.body) {
    reqHeaders.set('Content-Type', 'application/json');
  }
  if (auth && session?.accessToken) {
    reqHeaders.set('Authorization', `Bearer ${session.accessToken}`);
  }

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, { ...init, headers: reqHeaders });
  } catch {
    throw new ApiError(
      `Unable to reach the RecycleX backend at ${BASE_URL}. Verify the server is running.`,
      0
    );
  }

  const json = await parseJsonSafe(res);

  if (
    res.status === 401 &&
    auth &&
    allowRefresh &&
    json?.errorCode === 'TOKEN_EXPIRED' &&
    session?.refreshToken
  ) {
    const refreshed = await refreshSession();
    if (refreshed) {
      return request<T>(path, { ...options, allowRefresh: false });
    }
  }

  if (res.status === 204) {
    return { success: true, data: undefined as T };
  }

  if (!res.ok) {
    const msg =
      (typeof json?.message === 'string' && json.message) ||
      `Request failed with status ${res.status}`;
    const errCode = typeof json?.errorCode === 'string' ? json.errorCode : undefined;
    if (res.status === 401 && auth && errCode === 'INVALID_TOKEN') {
      clearStoredSession();
      onSessionInvalidated?.();
    }
    throw new ApiError(msg, res.status, errCode);
  }

  return (json as unknown as ApiEnvelope<T>) ?? { success: true, data: undefined as T };
}

function qs(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') {
      sp.set(k, String(v));
    }
  });
  const encoded = sp.toString();
  return encoded ? `?${encoded}` : '';
}

export const adminApi = {
  async login(email: string, password: string): Promise<{
    user: UserRecord;
    tokens: { accessToken: string; refreshToken: string };
  }> {
    const res = await request<{
      user: UserRecord;
      tokens: { accessToken: string; refreshToken: string };
    }>('/auth/login', {
      method: 'POST',
      auth: false,
      allowRefresh: false,
      body: JSON.stringify({ email: email.trim(), password }),
    });
    return res.data;
  },

  async fetchMe(): Promise<UserRecord> {
    const res = await request<UserRecord>('/auth/me');
    return res.data;
  },

  async logout(refreshToken?: string): Promise<void> {
    await request<void>('/auth/logout', {
      method: 'POST',
      allowRefresh: false,
      body: JSON.stringify(refreshToken ? { refreshToken } : {}),
    });
  },

  // Profile (shared)
  async getProfile(): Promise<UserRecord> {
    const res = await request<UserRecord>('/users/profile');
    return res.data;
  },

  async updateProfile(payload: Partial<{
    fullName: string;
    phoneNumber: string;
    zoneOrSubcity: string;
    companyName: string;
    registrationNumber: string;
  }>): Promise<UserRecord> {
    const res = await request<UserRecord>('/users/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  // Kebele collector (reuses existing collection endpoints)
  async getAvailablePickups(params: { page?: number; limit?: number; status?: PickupStatus | '' } = {}): Promise<{ items: PickupRecord[]; meta: PaginatedMeta }> {
    const res = await request<PickupRecord[]>(
      `/collections/available${qs({ page: params.page ?? 1, limit: params.limit ?? 20, status: params.status || undefined })}`
    );
    return { items: res.data, meta: res.meta ?? { page: 1, limit: 20, total: res.data.length, totalPages: 1 } };
  },

  async getAssignedPickups(params: { page?: number; limit?: number; status?: PickupStatus | '' } = {}): Promise<{ items: PickupRecord[]; meta: PaginatedMeta }> {
    const res = await request<PickupRecord[]>(
      `/collections/assigned${qs({ page: params.page ?? 1, limit: params.limit ?? 20, status: params.status || undefined })}`
    );
    return { items: res.data, meta: res.meta ?? { page: 1, limit: 20, total: res.data.length, totalPages: 1 } };
  },

  async getAssignedPickup(id: string): Promise<PickupRecord> {
    const res = await request<PickupRecord>(`/collections/assigned/${encodeURIComponent(id)}`);
    return res.data;
  },

  async updateAssignedPickupStatus(id: string, payload: { status: PickupStatus; actualWeightKg?: number; note?: string }): Promise<PickupRecord> {
    const res = await request<PickupRecord>(`/collections/assigned/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  // Company (reuses existing company endpoints)
  async getCompanyProfile(): Promise<CompanyProfile> {
    const res = await request<CompanyProfile>('/company/profile');
    return res.data;
  },

  async updateCompanyProfile(payload: Partial<{ fullName: string; companyName: string; registrationNumber: string; phoneNumber: string; zoneOrSubcity: string }>): Promise<CompanyProfile> {
    const res = await request<CompanyProfile>('/company/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async listCompanyCollections(params: { page?: number; limit?: number; status?: PickupStatus | '' } = {}): Promise<{ items: PickupRecord[]; meta: PaginatedMeta }> {
    const res = await request<PickupRecord[]>(
      `/company/collections${qs({ page: params.page ?? 1, limit: params.limit ?? 20, status: params.status || undefined })}`
    );
    return { items: res.data, meta: res.meta ?? { page: 1, limit: 20, total: res.data.length, totalPages: 1 } };
  },

  async getCompanyCollection(id: string): Promise<PickupRecord> {
    const res = await request<PickupRecord>(`/company/collections/${encodeURIComponent(id)}`);
    return res.data;
  },

  async getUserStats(): Promise<UserStatsResponse> {
    const res = await request<UserStatsResponse>('/users/stats');
    return res.data;
  },

  async createUser(payload: AdminCreateUserPayload): Promise<UserRecord> {
    const res = await request<UserRecord>('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async listUsers(params: {
    page?: number;
    limit?: number;
    role?: UserRole | '';
    status?: AccountStatus | '';
    search?: string;
  }): Promise<{ users: UserRecord[]; meta: PaginatedMeta }> {
    const res = await request<UserRecord[]>(
      `/users${qs({
        page: params.page ?? 1,
        limit: params.limit ?? 15,
        role: params.role || undefined,
        status: params.status || undefined,
        search: params.search?.trim() || undefined,
      })}`
    );
    return {
      users: res.data,
      meta: res.meta ?? { page: 1, limit: 15, total: res.data.length, totalPages: 1 },
    };
  },

  async getUser(userId: string): Promise<UserRecord> {
    const res = await request<UserRecord>(`/users/${encodeURIComponent(userId)}`);
    return res.data;
  },

  async approveUser(
    userId: string,
    payload: { decisionNotes?: string; zoneOrSubcity?: string } = {}
  ): Promise<UserRecord> {
    const res = await request<UserRecord>(`/users/${encodeURIComponent(userId)}/approve`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async rejectUser(userId: string, reason: string): Promise<UserRecord> {
    const res = await request<UserRecord>(`/users/${encodeURIComponent(userId)}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
    return res.data;
  },

  async updateUserStatus(
    userId: string,
    status: AccountStatus,
    reason?: string
  ): Promise<UserRecord> {
    const res = await request<UserRecord>(`/users/${encodeURIComponent(userId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(reason ? { reason } : {}) }),
    });
    return res.data;
  },

  async getPickupStats(): Promise<PickupStatsResponse> {
    const res = await request<PickupStatsResponse>('/collections/stats');
    return res.data;
  },

  async listPickups(params: {
    page?: number;
    limit?: number;
    status?: PickupStatus | '';
    type?: PickupType | '';
    search?: string;
    collectorId?: string;
  }): Promise<{ items: PickupRecord[]; meta: PaginatedMeta }> {
    const res = await request<PickupRecord[]>(
      `/collections${qs({
        page: params.page ?? 1,
        limit: params.limit ?? 15,
        status: params.status || undefined,
        type: params.type || undefined,
        search: params.search?.trim() || undefined,
        collectorId: params.collectorId || undefined,
      })}`
    );
    return {
      items: res.data,
      meta: res.meta ?? { page: 1, limit: 15, total: res.data.length, totalPages: 1 },
    };
  },

  async assignCollector(
    pickupId: string,
    payload: { collectorId: string; companyId?: string; note?: string }
  ): Promise<PickupRecord> {
    const res = await request<PickupRecord>(`/collections/${encodeURIComponent(pickupId)}/assign`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async updatePickupStatus(
    pickupId: string,
    payload: { status: PickupStatus; actualWeightKg?: number; note?: string }
  ): Promise<PickupRecord> {
    const res = await request<PickupRecord>(`/collections/${encodeURIComponent(pickupId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async listAuditLogs(params: {
    page?: number;
    limit?: number;
    action?: string;
    success?: string;
  }): Promise<{ logs: AuditLogEntry[]; meta: PaginatedMeta }> {
    const res = await request<AuditLogEntry[]>(
      `/audit${qs({
        page: params.page ?? 1,
        limit: params.limit ?? 20,
        action: params.action || undefined,
        success: params.success || undefined,
      })}`
    );
    return {
      logs: res.data,
      meta: res.meta ?? { page: 1, limit: 20, total: res.data.length, totalPages: 1 },
    };
  },
};
