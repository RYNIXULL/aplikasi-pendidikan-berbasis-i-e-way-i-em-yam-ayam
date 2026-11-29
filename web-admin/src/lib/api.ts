export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3000/api/v1';

export const INTERNAL_API_BASE_URL =
  process.env.INTERNAL_API_BASE_URL || API_BASE_URL;

export type UserRole = 'ADMIN' | 'SCHOOL_ADMIN' | 'TEACHER' | 'STUDENT';
export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';
export type SchoolStatus = 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';
export type SchoolLevel = 'SD' | 'SMP' | 'SMA' | 'SMK' | 'PERGURUAN_TINGGI' | 'LAINNYA';

export interface SchoolBrief {
  id: string;
  name: string;
  schoolCode: string;
  level?: SchoolLevel;
  status: SchoolStatus;
  city?: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  status?: UserStatus;
  schoolId?: string | null;
  school?: SchoolBrief | null;
  mustChangePassword?: boolean;
  passwordChangedAt?: string | null;
  privacyConsentAt?: string | null;
  fullName?: string;
  profile?: {
    fullName?: string;
    displayName?: string | null;
    institutionName?: string | null;
    subjectSpecialty?: string | null;
    gradeLevel?: string | null;
  } | null;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  error?: {
    code: string;
    message: string;
    details?: Array<{ field?: string; issue?: string }>;
  };
}

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const ACCESS_KEY = 'eduforge_web_access';
const REFRESH_KEY = 'eduforge_web_refresh';
const USER_KEY = 'eduforge_web_user';

export function getStoredAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACCESS_KEY);
}

export function getStoredRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(REFRESH_KEY);
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function saveAuthSession(params: {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(ACCESS_KEY, params.accessToken);
  localStorage.setItem(REFRESH_KEY, params.refreshToken);
  localStorage.setItem(USER_KEY, JSON.stringify(params.user));
}

export function saveStoredUser(user: AuthUser): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
}

async function tryRefreshTokens(): Promise<string | null> {
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) return null;
  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        clearAuthSession();
      }
      return null;
    }
    const json = (await res.json()) as ApiEnvelope<{
      tokens: { accessToken: string; refreshToken: string };
    }>;
    const newAccess = json.data?.tokens?.accessToken;
    const newRefresh = json.data?.tokens?.refreshToken;
    if (newAccess && newRefresh) {
      localStorage.setItem(ACCESS_KEY, newAccess);
      localStorage.setItem(REFRESH_KEY, newRefresh);
      return newAccess;
    }
    return null;
  } catch {
    return null;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    auth?: boolean;
  } = {},
): Promise<ApiEnvelope<T>> {
  const { method = 'GET', body, auth = true } = options;

  const exec = async (tokenOverride?: string | null) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const token = tokenOverride !== undefined ? tokenOverride : auth ? getStoredAccessToken() : null;
    if (auth && token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
  };

  let res = await exec();

  if (auth && res.status === 401) {
    const newToken = await tryRefreshTokens();
    if (newToken) {
      res = await exec(newToken);
    }
  }

  let parsed: ApiEnvelope<T> | null = null;
  try {
    parsed = (await res.json()) as ApiEnvelope<T>;
  } catch {
    parsed = null;
  }

  if (!res.ok || !parsed?.success) {
    const errCode = parsed?.error?.code || 'HTTP_ERROR';
    const details = parsed?.error?.details?.map((d) => `${d.field ? `${d.field}: ` : ''}${d.issue || ''}`).join('; ');
    const message =
      (parsed?.error?.message || `Permintaan gagal (${res.status})`) +
      (details ? ` (${details})` : '');
    throw new ApiError(res.status, errCode, message);
  }

  return parsed;
}
