const TOKEN_KEY = 'food_session_token';
const USER_KEY = 'food_legacy_session_user';
const LEGACY_API = 'https://oikatdzzjafpvlbpbezq.supabase.co/functions/v1/food-api';
const LEGACY_API_KEY = 'sb_publishable_yidZLFVmJ9mgm5WfX7BsTg_WP1azPM7';

type LegacyState = { admins: any[]; restaurants: any[]; currentAdmin: string | null; [key: string]: unknown };
type LegacyUser = { uid: string; login: string; email: string; displayName: string; role: 'super_admin' | 'restaurant_admin' };

export function getSessionToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
export function setSessionToken(token: string | null): void {
  try { if (token) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY); } catch { /* restricted storage */ }
}
function readLegacyUser(): LegacyUser | null {
  try { const raw = localStorage.getItem(USER_KEY); return raw ? JSON.parse(raw) as LegacyUser : null; } catch { return null; }
}
function writeLegacyUser(user: LegacyUser | null): void {
  try { if (user) localStorage.setItem(USER_KEY, JSON.stringify(user)); else localStorage.removeItem(USER_KEY); } catch { /* restricted storage */ }
}
async function legacyCall<T = any>(payload: Record<string, unknown>): Promise<T> {
  const response = await fetch(LEGACY_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: LEGACY_API_KEY },
    body: JSON.stringify(payload),
  });
  const text = await response.text();
  let data: any = {};
  if (text) { try { data = JSON.parse(text); } catch { data = {}; } }
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Eski FOOD API xatosi (' + response.status + ')');
  return data as T;
}
async function readLegacyState(): Promise<LegacyState> {
  const token = getSessionToken();
  if (!token) throw new Error('Avval FOOD hisobiga kiring.');
  const result = await legacyCall<{ state: LegacyState }>({ action: 'state', token });
  if (!result.state || !Array.isArray(result.state.admins) || !Array.isArray(result.state.restaurants)) {
    throw new Error('Eski FOOD bazasidan ma’lumotlarni o‘qib bo‘lmadi.');
  }
  return result.state;
}
async function saveLegacyState(state: LegacyState): Promise<void> {
  const token = getSessionToken();
  if (!token) throw new Error('Sessiya topilmadi. Qayta kiring.');
  await legacyCall({ action: 'save-state', token, state });
}
function mapLegacyAdmin(admin: any): any {
  return {
    id: String(admin.id || ''), name: String(admin.name || ''), login: String(admin.login || ''),
    email: String(admin.email || ''), phone: String(admin.phone || ''),
    restaurantLimit: Number(admin.limit ?? admin.restaurantLimit ?? 1),
    stationLimit: Number(admin.stationLimit ?? 1), staffLimit: Number(admin.staffLimit ?? 5),
    plan: String(admin.plan || 'standart'), paused: Boolean(admin.paused),
    ownerUid: String(admin.ownerUid || admin.id || ''),
    createdAt: Number(admin.createdAt || Date.now()), updatedAt: Number(admin.updatedAt || Date.now()),
  };
}
function mapLegacyRestaurant(restaurant: any, admins: any[]): any {
  const admin = admins.find((item) => String(item.id) === String(restaurant.adminId));
  return {
    id: String(restaurant.id || ''), adminId: String(restaurant.adminId || ''),
    ownerUid: String(admin?.id || restaurant.adminId || ''),
    staffUids: Array.isArray(restaurant.staff) ? restaurant.staff.map((item: any) => String(item.id || '')).filter(Boolean) : [],
    name: String(restaurant.name || ''), restaurantType: String(restaurant.restaurantType || restaurant.type || 'Restoran / Fast-food'),
    address: String(restaurant.address || ''), staffCode: String(restaurant.staffCode || ''),
    isOpen: restaurant.isOpen !== false, paused: Boolean(restaurant.paused),
    staffLimit: Number(restaurant.staffLimit ?? admin?.staffLimit ?? 5),
    stationLimit: Number(restaurant.stationLimit ?? admin?.stationLimit ?? 1),
    plan: String(restaurant.plan || admin?.plan || 'standart'),
    nextOrderSeq: Number(restaurant.nextOrderSeq || 1),
    createdAt: Number(restaurant.createdAt || Date.now()), updatedAt: Number(restaurant.updatedAt || Date.now()),
  };
}
function makeLegacyId(prefix: string): string {
  return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}
async function legacyApiFetch<T>(path: string, options: { method?: string; body?: unknown }): Promise<T> {
  const method = (options.method || (options.body !== undefined ? 'POST' : 'GET')).toUpperCase();

  if (path === '/api/auth/me' && method === 'GET') {
    const token = getSessionToken();
    const user = readLegacyUser();
    if (!token || !user) return { user: null, adminRecord: null } as T;
    try {
      const state = await readLegacyState();
      const admin = user.role === 'restaurant_admin'
        ? state.admins.find((item) => String(item.id) === user.uid) || state.admins[0] : null;
      return { user, adminRecord: admin ? mapLegacyAdmin(admin) : null } as T;
    } catch {
      setSessionToken(null); writeLegacyUser(null);
      return { user: null, adminRecord: null } as T;
    }
  }

  if (path === '/api/auth/login' && method === 'POST') {
    const body = (options.body || {}) as { login?: string; password?: string };
    const login = String(body.login || '').trim();
    const password = String(body.password || '');
    const result = await legacyCall<{ token: string; role: 'super' | 'admin'; state: LegacyState }>({
      action: 'login', ...(login.toLowerCase() === 'admin' ? { kind: 'super' } : {}), login, password,
    });
    const isSuper = result.role === 'super';
    const legacyAdmin = !isSuper
      ? result.state?.admins?.find((item) => String(item.id) === String(result.state.currentAdmin)) || result.state?.admins?.[0]
      : null;
    const user: LegacyUser = {
      uid: isSuper ? 'super_admin_root' : String(legacyAdmin?.id || result.state?.currentAdmin || ''),
      login, email: String(legacyAdmin?.email || (isSuper ? 'baxtiyornajimov871@gmail.com' : '')),
      displayName: String(legacyAdmin?.name || (isSuper ? 'FOOD Super Admin' : login)),
      role: isSuper ? 'super_admin' : 'restaurant_admin',
    };
    setSessionToken(result.token); writeLegacyUser(user);
    return { token: result.token, user, adminRecord: legacyAdmin ? mapLegacyAdmin(legacyAdmin) : null } as T;
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    setSessionToken(null); writeLegacyUser(null); return { ok: true } as T;
  }

  if (path === '/api/super/overview' && method === 'GET') {
    const state = await readLegacyState();
    return { admins: state.admins.map(mapLegacyAdmin), restaurants: state.restaurants.map((item) => mapLegacyRestaurant(item, state.admins)) } as T;
  }

  if (path === '/api/super/admins' && method === 'POST') {
    const input = (options.body || {}) as Record<string, any>;
    const state = await readLegacyState();
    const now = Date.now();
    const existing = input.id ? state.admins.find((item) => String(item.id) === String(input.id)) : null;
    const id = String(existing?.id || makeLegacyId('adm'));
    const admin = {
      ...(existing || {}), id, name: String(input.name || '').trim(), login: String(input.login || '').trim(),
      ...(input.password ? { password: String(input.password) } : {}),
      phone: String(input.phone || ''), limit: Number(input.restaurantLimit || 1),
      stationLimit: Number(input.stationLimit || 1), staffLimit: Number(input.staffLimit || 5),
      plan: String(input.plan || 'standart'), paused: Boolean(input.paused),
      createdAt: Number(existing?.createdAt || now), updatedAt: now,
    };
    if (existing) state.admins = state.admins.map((item) => String(item.id) === id ? admin : item);
    else state.admins.push(admin);

    if (!existing && input.alsoCreateRestaurant && input.restaurantName) {
      state.restaurants.push({
        id: makeLegacyId('rest'), adminId: id, name: String(input.restaurantName),
        restaurantType: String(input.restaurantType || 'Restoran / Fast-food'),
        address: String(input.restaurantAddress || 'Toshkent'),
        staffCode: 'food-' + Math.random().toString(36).slice(2, 8),
        isOpen: true, paused: false, categories: [], products: [], tables: [], stations: [],
        staff: [], orders: [], routes: {}, categoryWorkflows: {}, createdAt: now, updatedAt: now,
      });
    }
    await saveLegacyState(state);
    return { id } as T;
  }

  const adminToggle = path.match(/^\/api\/super\/admins\/([^/]+)\/toggle-paused$/);
  if (adminToggle && method === 'POST') {
    const state = await readLegacyState();
    const id = decodeURIComponent(adminToggle[1]);
    const admin = state.admins.find((item) => String(item.id) === id);
    if (!admin) throw new Error('Administrator topilmadi.');
    admin.paused = !admin.paused; admin.updatedAt = Date.now();
    await saveLegacyState(state); return { ok: true } as T;
  }

  const adminDelete = path.match(/^\/api\/super\/admins\/([^/]+)$/);
  if (adminDelete && method === 'DELETE') {
    const state = await readLegacyState();
    const admin = state.admins.find((item) => String(item.id) === decodeURIComponent(adminDelete[1]));
    if (!admin) throw new Error('Administrator topilmadi.');
    admin.paused = true; admin.updatedAt = Date.now();
    await saveLegacyState(state); return { ok: true, archived: true } as T;
  }

  const restaurantToggle = path.match(/^\/api\/super\/restaurants\/([^/]+)\/toggle-paused$/);
  if (restaurantToggle && method === 'POST') {
    const state = await readLegacyState();
    const restaurant = state.restaurants.find((item) => String(item.id) === decodeURIComponent(restaurantToggle[1]));
    if (!restaurant) throw new Error('Restoran topilmadi.');
    restaurant.paused = !restaurant.paused; restaurant.updatedAt = Date.now();
    await saveLegacyState(state); return { ok: true } as T;
  }

  const restaurantLimits = path.match(/^\/api\/super\/restaurants\/([^/]+)\/limits$/);
  if (restaurantLimits && method === 'PATCH') {
    const state = await readLegacyState();
    const restaurant = state.restaurants.find((item) => String(item.id) === decodeURIComponent(restaurantLimits[1]));
    if (!restaurant) throw new Error('Restoran topilmadi.');
    const updates = (options.body || {}) as Record<string, any>;
    restaurant.stationLimit = Number(updates.stationLimit || 1);
    restaurant.staffLimit = Number(updates.staffLimit || 5);
    restaurant.plan = String(updates.plan || 'standart'); restaurant.updatedAt = Date.now();
    await saveLegacyState(state); return { ok: true } as T;
  }

  const restaurantDelete = path.match(/^\/api\/super\/restaurants\/([^/]+)$/);
  if (restaurantDelete && method === 'DELETE') {
    const state = await readLegacyState();
    const restaurant = state.restaurants.find((item) => String(item.id) === decodeURIComponent(restaurantDelete[1]));
    if (!restaurant) throw new Error('Restoran topilmadi.');
    restaurant.paused = true; restaurant.updatedAt = Date.now();
    await saveLegacyState(state); return { ok: true, archived: true } as T;
  }

  throw new Error('Ushbu API hali eski FOOD tizimiga ulanmagan: ' + path);
}

export async function apiFetch<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  try {
    return await legacyApiFetch<T>(path, options);
  } catch (error) {
    const isUnmapped = error instanceof Error && error.message.startsWith('Ushbu API hali eski FOOD tizimiga ulanmagan: ');
    if (!isUnmapped) throw error;

    // Keep the regular API transport available for routes that are migrated later.
    const token = getSessionToken();
    const headers: Record<string, string> = {};
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch(path, {
      method: options.method || (options.body !== undefined ? 'POST' : 'GET'),
      headers,
      credentials: 'include',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const text = await response.text();
    let data: Record<string, unknown> = {};
    if (text) { try { data = JSON.parse(text) as Record<string, unknown>; } catch { data = {}; } }
    if (!response.ok) {
      const message = typeof data.error === 'string' && data.error ? data.error : 'So‘rovda xatolik (' + response.status + ')';
      throw new Error(message);
    }
    return data as T;
  }
}

// --- Real-Time SSE + Fallback Sync Hub ---

type SyncListener = (restaurantId?: string | null) => void;
const listeners = new Set<SyncListener>();
let eventSource: EventSource | null = null;
let pollTimer: number | null = null;

function notifyListeners(restaurantId?: string | null): void {
  listeners.forEach((cb) => {
    try {
      cb(restaurantId);
    } catch {
      // Ignore individual subscriber errors
    }
  });
}

function startSseIfNeeded(): void {
  if (typeof window === 'undefined') return;
  // The legacy FOOD Edge Function does not expose an SSE endpoint.
  // Polling below is the compatibility transport until the unified realtime API is ready.
  if (pollTimer === null) {
    pollTimer = window.setInterval(() => {
      notifyListeners(null);
    }, 5000);
  }
}

function stopSseIfEmpty(): void {
  if (listeners.size > 0) return;
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }
  if (pollTimer !== null) {
    window.clearInterval(pollTimer);
    pollTimer = null;
  }
}

export function subscribeServerEvents(cb: SyncListener): () => void {
  listeners.add(cb);
  startSseIfNeeded();
  return () => {
    listeners.delete(cb);
    stopSseIfEmpty();
  };
}

export function emitLocalSync(restaurantId?: string | null): void {
  notifyListeners(restaurantId);
}

const TIMESTAMP_KEYS = new Set(['createdAt', 'updatedAt', 'lastOrderAt']);

function makeTimestampLike(ms: number) {
  return {
    toMillis: () => ms,
    toDate: () => new Date(ms),
  };
}

export function hydrateTimestamps<T>(value: T): T {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => hydrateTimestamps(item)) as unknown as T;
  }
  const obj = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (TIMESTAMP_KEYS.has(k) && typeof v === 'number' && v > 0) {
      out[k] = makeTimestampLike(v);
    } else if (v !== null && typeof v === 'object') {
      out[k] = hydrateTimestamps(v);
    } else {
      out[k] = v;
    }
  }
  return out as T;
}
