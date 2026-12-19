import type {
  AlertCreateRequest,
  AuthResponse,
  AlertNotification,
  AlertRecipient,
  AppSettings,
  AuthUser,
  AppSettingsUpdate,
  CompareAnalysisResponse,
  DetectionRecord,
  EnvironmentalMetric,
  MiningZone,
  MiningZoneCheckResponse,
  OverviewData,
  RiskAssessment,
  RiskWeights,
  RiverStretch,
  SatelliteObservation,
  SentinelAcquireResponse,
  SentinelStatus,
} from '../types';
export const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
export const API_BASE = `${API_ORIGIN}/api`;

const AUTH_TOKEN_KEY = 'sandshield-auth-token';
const AUTH_USER_KEY = 'sandshield-auth-user';

export function getAuthToken(): string {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

function storeAuth(token: string, user: AuthUser) {
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  } catch {
    // ignore storage errors
  }
}

export function clearAuth() {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
  } catch {
    // ignore storage errors
  }
}

export function mediaUrl(path: string): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_ORIGIN}${path}`;
}

export function adminHeaders(token?: string, actor?: string): Record<string, string> {
  return {
    ...(token && token.trim() ? { 'X-Admin-Token': token.trim() } : {}),
    ...(actor && actor.trim() ? { 'X-Admin-Actor': actor.trim() } : {}),
  };
}

function formatErrorDetail(detail: unknown, fallback: string): string {
  if (!detail) return fallback;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    const parts = detail.map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        const entry = item as { loc?: unknown[]; msg?: string };
        const field = Array.isArray(entry.loc) ? String(entry.loc[entry.loc.length - 1] ?? '') : '';
        const msg = (entry.msg || '').replace(/^Value error,\s*/i, '');
        if (!msg) return '';
        return field && field !== 'body' ? `${field}: ${msg}` : msg;
      }
      return '';
    });
    const text = parts.filter(Boolean).join('; ');
    return text || fallback;
  }
  if (typeof detail === 'object') {
    const msg = (detail as { message?: string; msg?: string }).message || (detail as { msg?: string }).msg;
    return msg || fallback;
  }
  return fallback;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(init?.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(`${API_ORIGIN}${url}`, { ...init, headers });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      detail = formatErrorDetail(errBody?.detail, detail);
    } catch {
      // ignore non-json error body
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  register: async (payload: { name: string; email: string; password: string; role?: string }) => {
    const res = await requestJson<AuthResponse>('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    storeAuth(res.token, res.user);
    return res;
  },

  login: async (payload: { email: string; password: string }) => {
    const res = await requestJson<AuthResponse>('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    storeAuth(res.token, res.user);
    return res;
  },

  logout: () => clearAuth(),

  health: () => requestJson<{ status: string; service: string; version: string; demo_mode: boolean }>('/api/status'),

  getOverview: (params?: {
    river?: string;
    district?: string;
    risk_category?: string;
    date_from?: string;
    date_to?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params?.river) sp.set('river', params.river);
    if (params?.district) sp.set('district', params.district);
    if (params?.risk_category) sp.set('risk_category', params.risk_category);
    if (params?.date_from) sp.set('date_from', params.date_from);
    if (params?.date_to) sp.set('date_to', params.date_to);
    const qs = sp.toString();
    return requestJson<OverviewData>(`/api/overview${qs ? `?${qs}` : ''}`);
  },

  getRivers: () => requestJson<RiverStretch[]>('/api/rivers'),

  createRiver: (payload: {
    name: string;
    river_name: string;
    district: string;
    center_lat: number;
    center_lng: number;
    size_km: number;
    description?: string;
  }) =>
    requestJson<RiverStretch>('/api/rivers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getObservations: (riverStretchId?: number) => {
    const qs = riverStretchId ? `?river_stretch_id=${riverStretchId}` : '';
    return requestJson<SatelliteObservation[]>(`/api/observations${qs}`);
  },

  getDetections: (params?: {
    river?: string;
    risk_category?: string;
    status?: string;
    date_from?: string;
    date_to?: string;
    search?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params?.river) sp.set('river', params.river);
    if (params?.risk_category) sp.set('risk_category', params.risk_category);
    if (params?.status) sp.set('status', params.status);
    if (params?.date_from) sp.set('date_from', params.date_from);
    if (params?.date_to) sp.set('date_to', params.date_to);
    if (params?.search) sp.set('search', params.search);
    const qs = sp.toString();
    return requestJson<DetectionRecord[]>(`/api/detections${qs ? `?${qs}` : ''}`);
  },

  getDetection: (id: number) => requestJson<DetectionRecord>(`/api/detections/${id}`),

  updateDetectionStatus: (
    id: number,
    payload: { inspection_status: string; reviewer_role: string; notes: string }
  ) =>
    requestJson<DetectionRecord>(`/api/detections/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  recalculateRisk: (id: number, weights: RiskWeights) =>
    requestJson<RiskAssessment>(`/api/detections/${id}/recalculate-risk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(weights),
    }),

  compareAnalysis: (formData: FormData) =>
    requestJson<CompareAnalysisResponse>('/api/analysis/compare', {
      method: 'POST',
      body: formData,
    }),

  getSentinelStatus: () => requestJson<SentinelStatus>('/api/satellite/status'),

  acquireSentinelPair: (payload: {
    river_stretch_id: number;
    before_from: string;
    before_to: string;
    after_from: string;
    after_to: string;
    size_km: number;
    max_cloud_pct: number;
  }) =>
    requestJson<SentinelAcquireResponse>('/api/satellite/acquire', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getMiningZones: () => requestJson<MiningZone[]>('/api/mining-zones'),

  uploadMiningZones: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return requestJson<MiningZone[]>('/api/mining-zones/upload', {
      method: 'POST',
      body: fd,
    });
  },

  checkMiningZone: (payload: { latitude: number; longitude: number; radius_m: number; river_name?: string }) =>
    requestJson<MiningZoneCheckResponse>('/api/mining-zones/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getEnvironmentalMetrics: (riverStretchId?: number) => {
    const qs = riverStretchId ? `?river_stretch_id=${riverStretchId}` : '';
    return requestJson<EnvironmentalMetric[]>(`/api/environmental${qs}`);
  },

  evidencePdfUrl: (detectionId: number) => `${API_ORIGIN}/api/evidence/${detectionId}/pdf`,

  resetDemo: () =>
    requestJson<{ status: string; message: string }>('/api/demo/reset', {
      method: 'POST',
    }),

  getSettings: () => requestJson<AppSettings>('/api/settings'),

  saveSettings: (payload: AppSettingsUpdate, adminToken?: string, actor?: string) =>
    requestJson<AppSettings>('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...adminHeaders(adminToken, actor) },
      body: JSON.stringify(payload),
    }),

  resetSettings: (adminToken?: string, actor?: string) =>
    requestJson<AppSettings>('/api/settings/reset', {
      method: 'POST',
      headers: adminHeaders(adminToken, actor),
    }),

  getRecipients: (adminToken?: string, actor?: string) =>
    requestJson<AlertRecipient[]>('/api/alerts/recipients', {
      headers: adminHeaders(adminToken, actor),
    }),

  createRecipient: (
    payload: {
      display_name: string;
      role: string;
      channel: 'sms' | 'email' | 'whatsapp';
      phone_number?: string;
      email?: string;
      district?: string;
    },
    adminToken?: string,
    actor?: string
  ) =>
    requestJson<AlertRecipient>('/api/alerts/recipients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...adminHeaders(adminToken, actor) },
      body: JSON.stringify(payload),
    }),

  setRecipientActive: (id: number, isActive: boolean, adminToken?: string, actor?: string) =>
    requestJson<AlertRecipient>(`/api/alerts/recipients/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...adminHeaders(adminToken, actor) },
      body: JSON.stringify({ is_active: isActive }),
    }),

  deleteRecipient: (id: number, adminToken?: string, actor?: string) =>
    requestJson<void>(`/api/alerts/recipients/${id}`, {
      method: 'DELETE',
      headers: adminHeaders(adminToken, actor),
    }),

  getAlerts: (adminToken?: string, actor?: string) =>
    requestJson<AlertNotification[]>('/api/alerts', {
      headers: adminHeaders(adminToken, actor),
    }),

  createAlert: (payload: AlertCreateRequest, adminToken?: string, actor?: string) =>
    requestJson<AlertNotification>('/api/alerts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...adminHeaders(adminToken, actor) },
      body: JSON.stringify(payload),
    }),

  approveAlert: (
    id: number,
    payload: { approved_by: string; note?: string },
    adminToken?: string,
    actor?: string
  ) =>
    requestJson<AlertNotification>(`/api/alerts/${id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...adminHeaders(adminToken, actor) },
      body: JSON.stringify(payload),
    }),

  cancelAlert: (id: number, adminToken?: string, actor?: string) =>
    requestJson<AlertNotification>(`/api/alerts/${id}/cancel`, {
      method: 'POST',
      headers: adminHeaders(adminToken, actor),
    }),
};
