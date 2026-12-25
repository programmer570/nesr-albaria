import type {
  BillboardAd,
  BroadcastAnnouncement,
  Category,
  CustomServiceItem,
  CustomerAddress,
  ExclusiveVideo,
  Order,
  PaymentSetting,
  Product,
  Review,
  ServicePoster,
  ShippingRate,
  StoreBundle,
  StoreDisplayMode,
  StripVisibility,
  SubCategory,
  TelecomPackage,
  WalletWithdrawLocks,
  WifiConfig,
  AppDownloadSettings,
  OrderItem,
  RegisteredStoreUser,
  StoreUserStats,
  StoreVisitStats,
  VisitDetailEntry,
} from '../types';
import { DB_PROVIDERS, getActiveProvider, getSupabaseClient, setActiveProvider } from './supabase';

export const STORE_WHATSAPP_NUMBER = '201220841580';

export function buildWhatsAppUrl(text: string): string {
  return `https://wa.me/${STORE_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const DEFAULT_STRIP_VISIBILITY: StripVisibility = {
  hero: true,
  ads: true,
  best: true,
  exclusive: true,
  exclvideos: true,
  categories: true,
};

const DEFAULT_WIFI_CONFIG: WifiConfig = {
  visible: true,
  images: [],
  types: [],
};

const DEFAULT_WALLET_LOCKS: WalletWithdrawLocks = {
  builtin_vfcash: false,
  builtin_wepay: false,
  builtin_instapay: false,
};

const SETTINGS_KEYS = [
  'hero_image',
  'store_display_mode',
  'subcats_v1',
  'product_imgs_v1',
  'product_subcat_v1',
  'hidden_categories',
  'billboard_ads_v1',
  'excl_videos_v1',
  'services_v1',
  'services_items_v1',
  'services_visible',
  'telecom_packages_v1',
  'wallet_withdraw_locks_v1',
  'wifi_v1',
  'strip_visibility_v1',
  'broadcasts_v1',
];

export async function loadStoreBundle(): Promise<StoreBundle> {
  const active = getActiveProvider();
  const order = [active, ...DB_PROVIDERS.filter((p) => p.id !== active.id)];

  for (const provider of order) {
    try {
      const client = getSupabaseClient(provider);
      const [catRes, prodRes, setRes, shipRes, payRes] = await Promise.all([
        client.from('categories').select('*').order('sort_order', { ascending: true }),
        client.from('products').select('*').order('sort_order', { ascending: true }).order('id', { ascending: false }),
        client.from('site_settings').select('key,value').in('key', SETTINGS_KEYS),
        client.from('shipping_rates').select('city,cost').order('city', { ascending: true }),
        client.from('payment_settings').select('*'),
      ]);

      if (prodRes.error && catRes.error) continue;

      if (provider.id !== active.id) {
        setActiveProvider(provider.id);
      }

      const settingsMap: Record<string, string> = {};
      (setRes.data || []).forEach((row: { key: string; value: string | null }) => {
        if (row.key && row.value !== null) settingsMap[row.key] = row.value;
      });

      const subcategories = safeParseJson<SubCategory[]>(settingsMap.subcats_v1, []);
      const productImagesMap = safeParseJson<Record<string, string[]>>(settingsMap.product_imgs_v1, {});
      const productSubcatMap = safeParseJson<Record<string, string>>(settingsMap.product_subcat_v1, {});
      const hiddenCategories = safeParseJson<string[]>(settingsMap.hidden_categories, []);
      const ads = safeParseJson<BillboardAd[]>(settingsMap.billboard_ads_v1, []);
      const videos = safeParseJson<ExclusiveVideo[]>(settingsMap.excl_videos_v1, []);
      const servicesPosters = safeParseJson<ServicePoster[]>(settingsMap.services_v1, []);
      const customServices = safeParseJson<CustomServiceItem[]>(settingsMap.services_items_v1, []);
      const rawPkgs = safeParseJson<unknown>(settingsMap.telecom_packages_v1, []);
      const telecomPackages: TelecomPackage[] = Array.isArray(rawPkgs)
        ? (rawPkgs as TelecomPackage[])
        : Array.isArray((rawPkgs as { packages?: TelecomPackage[] })?.packages)
          ? (rawPkgs as { packages: TelecomPackage[] }).packages
          : [];

      const walletWithdrawLocks: WalletWithdrawLocks = {
        ...DEFAULT_WALLET_LOCKS,
        ...safeParseJson<Partial<WalletWithdrawLocks>>(settingsMap.wallet_withdraw_locks_v1, {}),
      };

      const rawWifi = safeParseJson<unknown>(settingsMap.wifi_v1, null);
      const wifiConfig: WifiConfig =
        rawWifi && typeof rawWifi === 'object' && !Array.isArray(rawWifi)
          ? {
              visible: (rawWifi as WifiConfig).visible !== false,
              images: Array.isArray((rawWifi as WifiConfig).images) ? (rawWifi as WifiConfig).images : [],
              types: Array.isArray((rawWifi as WifiConfig).types) ? (rawWifi as WifiConfig).types : [],
            }
          : DEFAULT_WIFI_CONFIG;

      const stripVisibility: StripVisibility = {
        ...DEFAULT_STRIP_VISIBILITY,
        ...safeParseJson<Partial<StripVisibility>>(settingsMap.strip_visibility_v1, {}),
      };

      const broadcasts = safeParseJson<BroadcastAnnouncement[]>(settingsMap.broadcasts_v1, []);

      const products: Product[] = (prodRes.data || []).map((p: Product) => {
        const pid = String(p.id);
        const extraImgs = Array.isArray(productImagesMap[pid]) ? productImagesMap[pid] : [];
        const allGallery = [p.image_url, ...extraImgs].filter(
          (u, idx, arr): u is string => Boolean(u) && arr.indexOf(u) === idx,
        );
        return {
          ...p,
          price: Number(p.price) || 0,
          old_price: p.old_price != null ? Number(p.old_price) : null,
          stock: Number(p.stock) || 0,
          is_active: p.is_active !== false,
          is_best_seller: Boolean(p.is_best_seller),
          is_exclusive: Boolean(p.is_exclusive),
          subcat: productSubcatMap[pid] || undefined,
          gallery: allGallery,
        };
      });

      const categories: Category[] = (catRes.data || []).map((c: Category) => ({
        ...c,
        sort_order: Number(c.sort_order) || 0,
      }));

      const shippingRates: ShippingRate[] = (shipRes.data || []).map((r: ShippingRate) => ({
        city: r.city,
        cost: Number(r.cost) || 0,
      }));

      const paymentSettings: PaymentSetting[] = (payRes.data || []) as PaymentSetting[];

      const rawMode = settingsMap.store_display_mode;
      const storeDisplayMode: StoreDisplayMode = rawMode === 'store' ? 'store' : 'exhibition';

      return {
        products,
        categories,
        subcategories: Array.isArray(subcategories) ? subcategories : [],
        hiddenCategories: Array.isArray(hiddenCategories) ? hiddenCategories : [],
        ads: Array.isArray(ads) ? ads : [],
        videos: Array.isArray(videos) ? videos : [],
        servicesPosters: Array.isArray(servicesPosters) ? servicesPosters : [],
        customServices: Array.isArray(customServices) ? customServices : [],
        telecomPackages,
        walletWithdrawLocks,
        wifiConfig,
        stripVisibility,
        broadcasts: Array.isArray(broadcasts) ? broadcasts : [],
        shippingRates,
        paymentSettings,
        heroImage: settingsMap.hero_image || null,
        storeDisplayMode,
        servicesVisible: settingsMap.services_visible !== '0',
        productImagesMap,
        productSubcatMap,
        activeDbId: provider.id,
        activeDbLabel: provider.label,
        source: 'supabase',
      };
    } catch {
      // try next failover provider
    }
  }

  return {
    products: [],
    categories: [],
    subcategories: [],
    hiddenCategories: [],
    ads: [],
    videos: [],
    servicesPosters: [],
    customServices: [],
    telecomPackages: [],
    walletWithdrawLocks: DEFAULT_WALLET_LOCKS,
    wifiConfig: DEFAULT_WIFI_CONFIG,
    stripVisibility: DEFAULT_STRIP_VISIBILITY,
    broadcasts: [],
    shippingRates: [],
    paymentSettings: [],
    heroImage: null,
    storeDisplayMode: 'store',
    servicesVisible: true,
    productImagesMap: {},
    productSubcatMap: {},
    activeDbId: active.id,
    activeDbLabel: active.label,
    source: 'fallback',
  };
}

export async function upsertSiteSetting(key: string, value: string) {
  return getSupabaseClient().from('site_settings').upsert({ key, value }, { onConflict: 'key' });
}

export async function fetchProductReviews(productId: number): Promise<Review[]> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('product_reviews')
      .select('id,product_id,user_name,rating,comment,created_at')
      .eq('product_id', productId)
      .eq('is_visible', true)
      .order('created_at', { ascending: false })
      .limit(30);
    if (error) return [];
    return (data || []) as Review[];
  } catch {
    return [];
  }
}

export async function submitProductReview(review: {
  product_id: number;
  user_id: string;
  user_name: string;
  rating: number;
  comment: string;
}) {
  return getSupabaseClient().from('product_reviews').insert({
    product_id: review.product_id,
    user_id: review.user_id,
    user_name: review.user_name.slice(0, 40),
    rating: review.rating,
    comment: review.comment.slice(0, 300),
  });
}

export async function trackGuestOrder(orderId: string, phone: string): Promise<{
  ok: boolean;
  error?: string;
  order?: { id: number; status: string; city?: string; created_at?: string; total?: number };
}> {
  const provider = getActiveProvider();
  const res = await fetch(`${provider.url}/functions/v1/order-track`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: provider.key,
      Authorization: `Bearer ${provider.key}`,
    },
    body: JSON.stringify({ order_id: orderId.replace(/[^0-9]/g, ''), phone }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: data?.error || 'not_found' };
  }
  return data;
}

export async function registerPhoneAccount(payload: {
  phone: string;
  password: string;
  name: string;
}): Promise<{ ok: boolean; error?: string; detail?: string }> {
  const provider = getActiveProvider();
  const res = await fetch(`${provider.url}/functions/v1/phone-auth`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: provider.key,
      Authorization: `Bearer ${provider.key}`,
    },
    body: JSON.stringify({ action: 'register', ...payload }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: data?.error || 'server', detail: data?.detail };
  return { ok: true };
}

/* ===== Nasr AI Edge Function API ===== */
export interface NasrAiAction {
  type: 'whatsapp';
  label: string;
  url: string;
}

export async function askNasrAi(payload: {
  message: string;
  history: { role: 'user' | 'assistant'; content: string }[];
  userName?: string;
}): Promise<{ reply: string; action?: NasrAiAction }> {
  const provider = getActiveProvider();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35000);
  try {
    const res = await fetch(`${provider.url}/functions/v1/nasr-ai`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        apikey: provider.key,
        Authorization: `Bearer ${provider.key}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.reply) {
      return { reply: String(data.reply), action: data.action };
    }
    throw new Error('bad_response');
  } finally {
    clearTimeout(timer);
  }
}

export async function requestNasrAiTts(text: string): Promise<{ audio: string | null; mime: string }> {
  const provider = getActiveProvider();
  try {
    const res = await fetch(`${provider.url}/functions/v1/nasr-ai`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: provider.key,
        Authorization: `Bearer ${provider.key}`,
      },
      body: JSON.stringify({ action: 'tts', text, voice: 'abdullah' }),
    });
    const data = await res.json().catch(() => ({}));
    return { audio: data?.audio || null, mime: data?.mime || 'audio/wav' };
  } catch {
    return { audio: null, mime: '' };
  }
}

export async function sendNasrAiFeedback(payload: {
  rating: number;
  comment?: string;
  userName?: string;
}) {
  const provider = getActiveProvider();
  try {
    const res = await fetch(`${provider.url}/functions/v1/nasr-ai`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: provider.key,
        Authorization: `Bearer ${provider.key}`,
      },
      body: JSON.stringify({ action: 'feedback', ...payload }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchCustomerAddress(userId: string): Promise<CustomerAddress | null> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('customer_addresses')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    if (error || !data) return null;
    return data as CustomerAddress;
  } catch {
    return null;
  }
}

export async function saveCustomerAddress(addr: CustomerAddress) {
  return getSupabaseClient()
    .from('customer_addresses')
    .upsert(
      {
        ...addr,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );
}

export async function fetchUserOrders(userId: string, email?: string | null): Promise<Order[]> {
  try {
    const client = getSupabaseClient();
    let query = client.from('orders').select('*').order('created_at', { ascending: false }).limit(50);
    if (email) {
      query = query.or(`user_id.eq.${userId},user_email.eq.${email.toLowerCase()}`);
    } else {
      query = query.eq('user_id', userId);
    }
    const { data, error } = await query;
    if (error || !data) return [];
    return data as Order[];
  } catch {
    return [];
  }
}

export async function fetchAllOrdersAdmin(): Promise<Order[]> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(150);
    if (error || !data) return [];
    return data as Order[];
  } catch {
    return [];
  }
}

export async function checkUserStoreRole(userEmail?: string | null): Promise<'owner' | 'customer' | 'guest'> {
  try {
    const client = getSupabaseClient();
    const { data: sessionData } = await client.auth.getSession();
    const session = sessionData?.session;
    if (!session) return 'guest';

    let role: string | null = null;
    const { data, error } = await client.rpc('get_store_role');
    if (!error && data) {
      role = String(data).trim().toLowerCase();
    }
    if (role === 'owner' || role === 'admin' || role === 'super_admin') {
      return 'owner';
    }

    // Exact legacy fallback: verify against server-side list_store_owners RPC
    const email = (userEmail || session.user?.email || '').trim().toLowerCase();
    if (email) {
      const ownRes = await client.rpc('list_store_owners');
      if (
        ownRes &&
        !ownRes.error &&
        Array.isArray(ownRes.data) &&
        ownRes.data.some((o: { email?: string }) => String(o?.email || '').trim().toLowerCase() === email)
      ) {
        return 'owner';
      }
    }
    return 'customer';
  } catch {
    return 'customer';
  }
}

/* ===== Equal-Permissions Co-Owner Management (exact legacy RPCs) ===== */
export async function listStoreOwners() {
  return getSupabaseClient().rpc('list_store_owners');
}

export async function addStoreOwner(email: string, name: string) {
  return getSupabaseClient().rpc('add_store_owner', {
    p_email: email.trim().toLowerCase(),
    p_name: name.trim(),
  });
}

export async function removeStoreOwner(email: string) {
  return getSupabaseClient().rpc('remove_store_owner', {
    p_email: email.trim().toLowerCase(),
  });
}

export async function listRegisteredStoreUsers() {
  return getSupabaseClient().rpc('store_users_list', { p_scope: 'all' });
}

export async function fetchSiteSettingJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('site_settings')
      .select('value')
      .eq('key', key)
      .maybeSingle();
    if (error || !data?.value) return fallback;
    return JSON.parse(data.value) as T;
  } catch {
    return fallback;
  }
}

export async function upsertPaymentSetting(pm: PaymentSetting) {
  return getSupabaseClient()
    .from('payment_settings')
    .upsert(
      {
        method: pm.method,
        account_number: pm.account_number ?? null,
        beneficiary_name: pm.beneficiary_name ?? null,
        instructions: pm.instructions ?? null,
        is_enabled: pm.is_enabled !== false,
      },
      { onConflict: 'method' },
    );
}

/* ===== Legacy Analytics, Cairo Timezone, 12-Month History & Order Details ===== */
export function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function getCairoDateParts(iso?: string | number | null): { day: string; month: string } | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  try {
    const day = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
    return { day, month: day.slice(0, 7) };
  } catch {
    const day = d.toISOString().slice(0, 10);
    return { day, month: day.slice(0, 7) };
  }
}

export function formatCairoDateTimeAr(iso?: string | number | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return d.toLocaleString('ar-EG', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return d.toLocaleString('ar-EG');
  }
}

export async function fetchStoreUserStats(): Promise<{
  stats: StoreUserStats | null;
  users: RegisteredStoreUser[];
  error?: string;
}> {
  const client = getSupabaseClient();
  const [statsRes, listRes] = await Promise.all([
    client.rpc('store_user_stats').then((r) => r, () => ({ data: null, error: { message: 'unavailable' } })),
    client
      .rpc('store_users_list', { p_scope: 'all' })
      .then((r) => r, () => ({ data: null, error: { message: 'unavailable' } })),
  ]);

  let stats: StoreUserStats | null =
    statsRes && !statsRes.error && statsRes.data ? (statsRes.data as StoreUserStats) : null;
  const rawList = listRes && !listRes.error && Array.isArray(listRes.data) ? (listRes.data as RegisteredStoreUser[]) : [];

  // Deduplicate exact user list and recalculate today/month in Africa/Cairo timezone (matches legacy store)
  if (rawList.length > 0) {
    const nowC = getCairoDateParts(new Date().toISOString());
    const seen = new Set<string>();
    const deduped: RegisteredStoreUser[] = [];
    let total = 0;
    let today = 0;
    let month = 0;

    rawList.forEach((u) => {
      const k = String(u.id || u.user_id || u.email || '').toLowerCase();
      if (!k || seen.has(k)) return;
      seen.add(k);
      deduped.push(u);
      total += 1;
      const c = getCairoDateParts(u.created_at);
      if (c && nowC) {
        if (c.day === nowC.day) today += 1;
        if (c.month === nowC.month) month += 1;
      }
    });

    deduped.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
    stats = { total, today, month };
    return { stats, users: deduped };
  }

  return {
    stats,
    users: [],
    error: listRes?.error?.message,
  };
}

export async function fetchStoreVisitStats(monthKey: string): Promise<StoreVisitStats | null> {
  try {
    const { data, error } = await getSupabaseClient().rpc('get_store_visit_stats', {
      p_month_key: monthKey,
    });
    if (error || !data) return null;
    return data as StoreVisitStats;
  } catch {
    return null;
  }
}

export async function fetchStoreVisitDetails(params: {
  kind: 'visit' | 'download';
  platform: 'web' | 'app';
  scope: 'today' | 'month';
  monthKey: string;
}): Promise<VisitDetailEntry[]> {
  try {
    const { data, error } = await getSupabaseClient().rpc('get_store_visit_details', {
      p_kind: params.kind,
      p_platform: params.platform,
      p_scope: params.scope,
      p_month_key: params.monthKey,
    });
    if (error || !Array.isArray(data)) return [];

    // Group identical email or visitor_id exactly like legacy modal
    const grouped = new Map<string, VisitDetailEntry>();
    data.forEach((r: { email?: string; visitor_id?: string; name?: string; ts?: string | number; source_label?: string }) => {
      const em = String(r.email || '').trim().toLowerCase();
      const vid = String(r.visitor_id || '').trim();
      const key = em || (vid ? `v:${vid}` : '');
      if (!key) return;
      const t = new Date(r.ts || 0).getTime() || 0;
      const cur = grouped.get(key);
      if (!cur) {
        grouped.set(key, {
          email: em,
          visitor_id: vid,
          name: String(r.name || '').trim(),
          ts: t,
          count: 1,
          times: t ? [t] : [],
          source_label: r.source_label,
        });
      } else {
        cur.count = (cur.count || 0) + 1;
        if (t) {
          cur.times = [...(cur.times || []), t];
          if (t > Number(cur.ts || 0)) cur.ts = t;
        }
        if (!cur.name && r.name) cur.name = String(r.name).trim();
      }
    });

    return Array.from(grouped.values())
      .map((entry) => ({
        ...entry,
        times: (entry.times || []).sort((a, b) => b - a),
      }))
      .sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
  } catch {
    return [];
  }
}

export async function fetchEarliestOrderDate(): Promise<Date | null> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('orders')
      .select('created_at')
      .order('created_at', { ascending: true })
      .limit(1);
    if (error || !data?.[0]?.created_at) return null;
    const d = new Date(data[0].created_at);
    return Number.isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

export async function fetchOrdersByMonth(monthKey: string): Promise<{ orders: Order[]; error?: string }> {
  try {
    const [yy, mm] = monthKey.split('-').map(Number);
    const from = new Date(yy, mm - 1, 1).toISOString();
    const to = new Date(yy, mm, 1).toISOString();
    const { data, error } = await getSupabaseClient()
      .from('orders')
      .select('*')
      .gte('created_at', from)
      .lt('created_at', to)
      .order('created_at', { ascending: false });
    if (error) return { orders: [], error: error.message };
    return { orders: (data || []) as Order[] };
  } catch (err) {
    return { orders: [], error: String((err as Error)?.message || 'error') };
  }
}

export async function fetchOrdersSince(fromIso: string): Promise<Order[]> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('orders')
      .select('id,total,status,created_at')
      .gte('created_at', fromIso)
      .order('created_at', { ascending: false })
      .limit(2000);
    if (error || !data) return [];
    return data as Order[];
  } catch {
    return [];
  }
}

export async function fetchOrderItemsMap(orderIds: number[]): Promise<Record<number, OrderItem[]>> {
  const map: Record<number, OrderItem[]> = {};
  if (!orderIds.length) return map;
  const client = getSupabaseClient();
  for (let i = 0; i < orderIds.length; i += 200) {
    const chunk = orderIds.slice(i, i + 200);
    const { data, error } = await client
      .from('order_items')
      .select('*')
      .in('order_id', chunk);
    if (!error && Array.isArray(data)) {
      data.forEach((it: OrderItem & { order_id?: number; line_total?: number; unit_price?: number }) => {
        const oid = Number(it.order_id);
        if (!map[oid]) map[oid] = [];
        map[oid].push(it);
      });
    }
  }
  return map;
}

export async function verifyOrderPayment(orderId: number) {
  return getSupabaseClient().rpc('verify_order_payment', { p_order_id: orderId });
}

export async function rejectOrderPayment(orderId: number, reason: string) {
  return getSupabaseClient().rpc('reject_order_payment', { p_order_id: orderId, p_reason: reason });
}

export async function fetchAppDownloadSettings(): Promise<AppDownloadSettings> {
  const fallback: AppDownloadSettings = {
    promptMode: 'optional',
    directUrl: '',
    qrTargetUrl: 'https://play.google.com/store/apps/details?id=io.github.programmer570.twa',
    releaseVersion: '',
  };
  try {
    const { data, error } = await getSupabaseClient()
      .from('site_settings')
      .select('key,value')
      .in('key', [
        'app_download_prompt_mode',
        'app_direct_download_url',
        'app_qr_target_url',
        'app_release_v1',
      ]);
    if (error || !Array.isArray(data)) return fallback;
    const map: Record<string, string> = {};
    data.forEach((r: { key: string; value: string | null }) => {
      if (r.key && r.value !== null) map[r.key] = String(r.value);
    });
    return {
      promptMode: map.app_download_prompt_mode === 'mandatory' ? 'mandatory' : 'optional',
      directUrl: (map.app_direct_download_url || '').trim(),
      qrTargetUrl: (map.app_qr_target_url || fallback.qrTargetUrl).trim(),
      releaseVersion: (map.app_release_v1 || '').trim(),
    };
  } catch {
    return fallback;
  }
}

export async function saveAppDownloadSettings(settings: AppDownloadSettings) {
  const rows = [
    { key: 'app_download_prompt_mode', value: settings.promptMode },
    { key: 'app_direct_download_url', value: settings.directUrl.trim() },
    { key: 'app_qr_target_url', value: settings.qrTargetUrl.trim() },
    { key: 'app_release_v1', value: settings.releaseVersion.trim() },
  ];
  return getSupabaseClient().from('site_settings').upsert(rows, { onConflict: 'key' });
}

export async function trackStoreVisitSafe(opts: {
  email?: string | null;
  name?: string | null;
  mode?: StoreDisplayMode;
}) {
  try {
    const gap = 30 * 60 * 1000;
    const now = Date.now();
    const last = Number(localStorage.getItem('nasr_last_vis_web') || 0);
    if (last && now - last < gap && now >= last) return;
    localStorage.setItem('nasr_last_vis_web', String(now));

    let vid = localStorage.getItem('nasr_visitor_id') || '';
    if (!vid) {
      vid = `v_${now.toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem('nasr_visitor_id', vid);
    }

    const client = getSupabaseClient();
    const isStandalone =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(display-mode: standalone)').matches ||
        (navigator as { standalone?: boolean }).standalone === true);
    const platform = isStandalone ? 'app' : 'web';

    const { error } = await client.rpc('track_store_event', {
      p_visitor_id: vid,
      p_kind: 'visit',
      p_platform: platform,
      p_source: isStandalone ? 'app_open' : 'web_open',
      p_install: false,
      p_name: opts.name || '',
      p_email: opts.email || '',
      p_mode: opts.mode || 'store',
    });
    if (error) {
      await client.rpc('track_store_analytics', {
        p_visitor_id: vid,
        p_kind: 'visit',
        p_platform: platform,
        p_source: isStandalone ? 'app_open' : 'web_open',
      });
    }
  } catch {
    // non-blocking analytics
  }
}

