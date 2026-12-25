import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { DbProviderInfo } from '../types';

export interface ProviderConfig {
  id: string;
  label: string;
  url: string;
  key: string;
}

// Preserves the exact public Supabase failover cluster from db-router.js
export const DB_PROVIDERS: ProviderConfig[] = [
  {
    id: 'db1',
    label: 'الأساسي (DB1)',
    url: 'https://jknvoihcxgdpcctvnhab.supabase.co',
    key: 'sb_publishable_ScBUjfRWrmlmPPiquO_FHg_RFOv8j6N',
  },
  {
    id: 'db2',
    label: 'الاحتياطي الأول (DB2)',
    url: 'https://hltzaalxqpfpbkhmlyxv.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhsdHphYWx4cXBmcGJraG1seXh2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4MTA1MTMsImV4cCI6MjExMTM4NjUxM30.dGlhFOHSlNUvUu0YvYKPzk-Qfl_B-IAH1-_HgD1XB-w',
  },
  {
    id: 'db3',
    label: 'الاحتياطي الثاني (DB3)',
    url: 'https://zcpwgcgdhfpklvrgdyga.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpjcHdnY2dkaGZwa2x2cmdkeWdhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4MTA1MjEsImV4cCI6MjExMTM4NjUyMX0.elANkcA31Kh0pMp8flim9bjWWfMYQL08bjAyMChhIRY',
  },
  {
    id: 'db4',
    label: 'الاحتياطي الثالث (DB4)',
    url: 'https://fxzrumvpesytjwfaxitj.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ4enJ1bXZwZXN5dGp3ZmF4aXRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4MTA1NDMsImV4cCI6MjExMTM4NjU0M30.EDhoIAW4-WmGr7zROYEI2_YAuDQBX0oQk1Kn2s3KkVM',
  },
];

const ACTIVE_KEY = 'nasr_router_active_db';
const clientsMap = new Map<string, SupabaseClient>();

export function getActiveProvider(): ProviderConfig {
  try {
    const saved = localStorage.getItem(ACTIVE_KEY);
    if (saved) {
      const found = DB_PROVIDERS.find((p) => p.id === saved);
      if (found) return found;
    }
  } catch {
    // ignore storage errors
  }
  return DB_PROVIDERS[0];
}

export function setActiveProvider(id: string): ProviderConfig {
  const found = DB_PROVIDERS.find((p) => p.id === id) ?? DB_PROVIDERS[0];
  try {
    localStorage.setItem(ACTIVE_KEY, found.id);
  } catch {
    // ignore storage errors
  }
  return found;
}

export function getSupabaseClient(provider?: ProviderConfig): SupabaseClient {
  const p = provider ?? getActiveProvider();
  const existing = clientsMap.get(p.id);
  if (existing) return existing;
  const client = createClient(p.url, p.key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  clientsMap.set(p.id, client);
  return client;
}

export const supabase = getSupabaseClient();

/**
 * عميل الحسابات (الدخول/التسجيل/الجلسة) — دائمًا على القاعدة الأساسية DB1
 * لأن حسابات المستخدمين والأدوار والعناوين محفوظة عليها، ولا يجوز أن تتبع التبديل الاحتياطي.
 */
export function getAuthClient(): SupabaseClient {
  const p = DB_PROVIDERS[0];
  const existing = clientsMap.get(p.id);
  if (existing) return existing;
  const client = createClient(p.url, p.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  clientsMap.set(p.id, client);
  return client;
}

/**
 * يمسح مؤشر التبديل القديم المتروك من الراوتر القديم (db-router.js)
 * حتى يبدأ التطبيق دائمًا على القاعدة الأساسية ولا يضيع في قاعدة احتياطية فاضية.
 */
export function resetStaleActiveProvider(): void {
  try {
    const saved = localStorage.getItem(ACTIVE_KEY);
    if (saved && saved !== DB_PROVIDERS[0].id) {
      localStorage.setItem(ACTIVE_KEY, DB_PROVIDERS[0].id);
    }
  } catch {
    // ignore storage errors
  }
}


/**
 * Converts a Supabase storage URL for product-images into a relative path fallback
 * so images load seamlessly from ./product-images/... on both root domains and subpaths.
 */
export function getLocalImageFallback(url?: string | null): string | null {
  if (!url) return null;
  const marker = '/product-images/';
  const idx = url.indexOf(marker);
  if (idx !== -1) {
    return `.${url.slice(idx)}`; // e.g. ./product-images/products/1794...webp
  }
  return null;
}

/**
 * Returns the exact current origin + pathname (preserving subpaths like /nesr-albaria/)
 * so Supabase OAuth and password reset return to the right page instead of 404.
 */
export function getAppRedirectUrl(): string {
  const path = window.location.pathname || '/';
  const normalizedPath = path.endsWith('/') ? path : path.endsWith('.html') ? path : `${path}/`;
  return `${window.location.origin}${normalizedPath}`;
}

/**
 * Normalizes Egyptian mobile numbers into canonical 01[0125]xxxxxxxx format.
 */
export function normalizeEgyptPhone(raw: string): string | null {
  let d = String(raw || '').replace(/[^0-9+]/g, '');
  if (d.startsWith('+20')) d = '0' + d.slice(3);
  else if (d.startsWith('0020')) d = '0' + d.slice(4);
  else if (d.startsWith('20') && d.length >= 12) d = '0' + d.slice(2);
  else if (/^1[0125][0-9]{8}$/.test(d)) d = '0' + d;
  return /^01[0125][0-9]{8}$/.test(d) ? d : null;
}

export function formatPrice(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0;
  return `${num.toLocaleString('ar-EG', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ج.م`;
}

export function formatDateAr(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export async function probeAllProviders(): Promise<DbProviderInfo[]> {
  const active = getActiveProvider();
  return Promise.all(
    DB_PROVIDERS.map(async (p) => {
      const t0 = performance.now();
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(`${p.url}/rest/v1/categories?select=id&limit=1`, {
          headers: { apikey: p.key },
          signal: controller.signal,
        });
        clearTimeout(timer);
        const latencyMs = Math.round(performance.now() - t0);
        return {
          id: p.id,
          label: p.label,
          url: p.url,
          active: p.id === active.id,
          latencyMs,
          status: res.ok ? (latencyMs > 1500 ? 'degraded' : 'online') : 'degraded',
        } satisfies DbProviderInfo;
      } catch {
        return {
          id: p.id,
          label: p.label,
          url: p.url,
          active: p.id === active.id,
          status: 'offline',
        } satisfies DbProviderInfo;
      }
    }),
  );
}

export const ORDER_STATUS_META: Record<
  string,
  { label: string; step: number; colorClass: string }
> = {
  pending: {
    label: 'قيد المراجعة',
    step: 0,
    colorClass: 'text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-950/40 dark:border-amber-900/60',
  },
  confirmed: {
    label: 'تم التأكيد',
    step: 1,
    colorClass: 'text-blue-700 bg-blue-50 border-blue-200 dark:text-blue-300 dark:bg-blue-950/40 dark:border-blue-900/60',
  },
  processing: {
    label: 'جاري التجهيز',
    step: 1,
    colorClass: 'text-blue-700 bg-blue-50 border-blue-200 dark:text-blue-300 dark:bg-blue-950/40 dark:border-blue-900/60',
  },
  shipped: {
    label: 'قيد الشحن',
    step: 2,
    colorClass: 'text-indigo-700 bg-indigo-50 border-indigo-200 dark:text-indigo-300 dark:bg-indigo-950/40 dark:border-indigo-900/60',
  },
  delivered: {
    label: 'تم التسليم',
    step: 3,
    colorClass: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-900/60',
  },
  cancelled: {
    label: 'ملغي',
    step: -1,
    colorClass: 'text-rose-700 bg-rose-50 border-rose-200 dark:text-rose-300 dark:bg-rose-950/40 dark:border-rose-900/60',
  },
};

export const EGYPT_GOVERNORATES = [
  'القاهرة', 'الجيزة', 'الإسكندرية', 'القليوبية', 'المنيا',
  'الدقهلية', 'الشرقية', 'الغربية', 'المنوفية', 'البحيرة',
  'كفر الشيخ', 'دمياط', 'بورسعيد', 'الإسماعيلية', 'السويس',
  'الفيوم', 'بني سويف', 'أسيوط', 'سوهاج', 'قنا',
  'الأقصر', 'أسوان', 'البحر الأحمر', 'الوادي الجديد', 'مطروح',
  'شمال سيناء', 'جنوب سيناء',
];
