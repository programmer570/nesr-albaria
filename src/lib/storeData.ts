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

export async function checkUserStoreRole(): Promise<'owner' | 'customer' | 'guest'> {
  try {
    const client = getSupabaseClient();
    const { data: sessionData } = await client.auth.getSession();
    if (!sessionData?.session) return 'guest';
    const { data, error } = await client.rpc('get_store_role');
    if (error) return 'customer';
    if (data === 'owner' || data === 'admin' || data === 'super_admin') return 'owner';
    return 'customer';
  } catch {
    return 'customer';
  }
}
