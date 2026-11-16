import type {
  Application,
  ClapState,
  DeletionRequest,
  DeletionResult,
  DeletionStatus,
  FeedWork,
  InviteResult,
  Me,
  ReviewResult,
  Tenant,
  TenantWithWorks,
  Work,
} from './types';

// Public configuration only — never secrets.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4400/v1';
export const SITE_DOMAIN = process.env.EXPO_PUBLIC_SITE_DOMAIN ?? 'darbha.info';
/** The grandfather's memorial site leads the gallery, as on the website. */
export const FEATURED_SLUG = 'baburao';

export const SITE_URL = `https://${SITE_DOMAIN}`;
export const PRIVACY_URL = `${SITE_URL}/privacy`;
export const TERMS_URL = `${SITE_URL}/terms`;
export const SUPPORT_URL = `${SITE_URL}/support`;
export const DELETE_ACCOUNT_URL = `${SITE_URL}/delete-account`;
/** The one public contact address (owner-approved), the same one the website lists. */
export const CONTACT_EMAIL = 'sailendra.darbha@gmail.com';
export function tenantUrl(slug: string): string {
  return `https://${slug}.${SITE_DOMAIN}`;
}
export function workUrl(slug: string, id: string): string {
  return `${tenantUrl(slug)}/works/${id}`;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** True for "couldn't reach the server" rather than "the server said no". */
export function isOffline(e: unknown): boolean {
  return e instanceof ApiError && e.status === 0;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    });
  } catch {
    throw new ApiError(0, "Couldn't reach darbha.info — check your connection and try again.");
  }
  if (!res.ok) {
    let message = res.statusText || `Request failed (${res.status})`;
    try {
      const body = await res.json();
      message = Array.isArray(body.message) ? body.message.join(', ') : (body.message ?? message);
    } catch {
      // keep statusText
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}

/* ----- public ----- */

/** Active writers, the featured memorial site first. */
export async function getTenants(): Promise<Tenant[]> {
  const tenants = await request<Tenant[]>('/tenants');
  return [
    ...tenants.filter((t) => t.slug === FEATURED_SLUG),
    ...tenants.filter((t) => t.slug !== FEATURED_SLUG),
  ];
}

export function getTenantBySlug(slug: string): Promise<TenantWithWorks> {
  return request<TenantWithWorks>(`/tenants/${encodeURIComponent(slug)}`);
}

/**
 * Works published in the last `days` days across every writer, newest first.
 * Uses GET /feed when the API has it; until that endpoint is deployed, falls
 * back to assembling the same list from each writer's page.
 */
export async function getFeed(days: number): Promise<FeedWork[]> {
  try {
    return await request<FeedWork[]>(`/feed?days=${days}`);
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 404) throw e;
  }
  const tenants = await request<Tenant[]>('/tenants');
  const sites = await Promise.all(tenants.map((t) => getTenantBySlug(t.slug)));
  const since = Date.now() - days * 24 * 60 * 60 * 1000;
  return sites
    .flatMap((site) => {
      const { works, ...tenant } = site;
      const { id, slug, displayName, genre, theme, avatarUrl } = tenant;
      return works
        .filter((w) => w.publishedAt && new Date(w.publishedAt).getTime() >= since)
        .map((w) => ({ ...w, tenant: { id, slug, displayName, genre, theme, avatarUrl } }));
    })
    .sort((a, b) => new Date(b.publishedAt!).getTime() - new Date(a.publishedAt!).getTime())
    .slice(0, 60);
}

/* ----- claps (anonymous readers) ----- */

/** The reader id rides in a header so it never appears in request logs. */
export function getClaps(workId: string, visitorId?: string): Promise<ClapState> {
  return request<ClapState>(`/works/${workId}/claps`, {
    headers: visitorId ? { 'X-Visitor-Id': visitorId } : {},
  });
}

export function sendClaps(workId: string, visitorId: string, count: number): Promise<ClapState> {
  return request<ClapState>(`/works/${workId}/claps`, {
    method: 'POST',
    body: JSON.stringify({ visitorId, count }),
  });
}

/* ----- apply ----- */

export interface ApplicationInput {
  firstName: string;
  lastName: string;
  requestedSlug: string;
  email: string;
  phone: string;
  message?: string;
  genre: string;
}

export function submitApplication(data: ApplicationInput): Promise<Application> {
  return request<Application>('/applications', { method: 'POST', body: JSON.stringify(data) });
}

/* ----- signed in (the studio) ----- */

export type WorkRow = Work & { tenant?: { slug: string; displayName: string } };

export const adminApi = {
  me: (token: string) => request<Me>('/tenants/me', { headers: authHeaders(token) }),

  listApplications: (token: string, status?: string) =>
    request<Application[]>(`/applications${status ? `?status=${status}` : ''}`, {
      headers: authHeaders(token),
    }),
  reviewApplication: (token: string, id: string, status: 'approved' | 'rejected') =>
    request<ReviewResult>(`/applications/${id}`, {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify({ status }),
    }),

  listAllTenants: (token: string) =>
    request<Tenant[]>('/tenants/all', { headers: authHeaders(token) }),
  updateTenant: (token: string, id: string, data: Partial<Tenant>) =>
    request<Tenant>(`/tenants/${id}`, {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify(data),
    }),
  inviteWriter: (token: string, tenantId: string, email: string) =>
    request<InviteResult>(`/tenants/${tenantId}/invite`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ email }),
    }),

  listWorks: (token: string) => request<WorkRow[]>('/works', { headers: authHeaders(token) }),
  getWork: (token: string, id: string) =>
    request<Work>(`/works/${id}`, { headers: authHeaders(token) }),
  createWork: (token: string, data: Partial<Work>) =>
    request<Work>('/works', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(data),
    }),
  updateWork: (token: string, id: string, data: Partial<Work>) =>
    request<Work>(`/works/${id}`, {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify(data),
    }),
  deleteWork: (token: string, id: string) =>
    request<{ ok: boolean }>(`/works/${id}`, { method: 'DELETE', headers: authHeaders(token) }),

  /** The caller asks for their own account to be deleted; repeating it keeps the first date. */
  requestDeletion: (token: string) =>
    request<DeletionStatus>('/account/deletion-request', { method: 'POST', headers: authHeaders(token) }),
  /** The caller changes their mind; both fields come back null. */
  cancelDeletion: (token: string) =>
    request<DeletionStatus>('/account/deletion-request', { method: 'DELETE', headers: authHeaders(token) }),
  /** Admin: every pending request, oldest first. */
  listDeletionRequests: (token: string) =>
    request<DeletionRequest[]>('/account/deletion-requests', { headers: authHeaders(token) }),
  /** Admin: delete the account (and its site, unless another writer shares it). */
  completeDeletion: (token: string, userId: string) =>
    request<DeletionResult>(`/account/deletion-requests/${userId}/complete`, {
      method: 'POST',
      headers: authHeaders(token),
    }),
};
