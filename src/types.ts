export type PageRoute =
  | 'store'
  | 'showroom'
  | 'services'
  | 'wifi'
  | 'track'
  | 'auth'
  | 'account'
  | 'admin';

export type StoreDisplayMode = 'store' | 'exhibition';

export interface Product {
  id: number;
  name: string;
  description?: string | null;
  price: number;
  old_price?: number | null;
  stock: number;
  category: string;
  image_url?: string | null;
  is_active?: boolean;
  is_best_seller?: boolean;
  is_exclusive?: boolean;
  sort_order?: number;
  created_at?: string;
  updated_at?: string;
  subcat?: string;
  gallery?: string[];
}

export interface Category {
  id: number;
  name: string;
  image_url?: string | null;
  sort_order?: number;
}

export interface SubCategory {
  id: number | string;
  name: string;
  parent: string;
  image_url?: string | null;
}

export interface BillboardAd {
  id: string;
  url: string;
  title?: string;
  link?: string;
  createdAt?: number;
  expiresAt?: number;
}

export interface ExclusiveVideo {
  id: number | string;
  title?: string;
  url: string;
  hidden?: boolean;
}

export interface ServicePoster {
  id: number | string;
  image_url?: string;
  title?: string;
  description?: string;
  hidden?: boolean;
}

export interface CustomServiceItem {
  id: number | string;
  title?: string;
  name?: string;
  description?: string;
  price?: number | string;
  image_url?: string;
  hidden?: boolean;
}

export interface WifiPoster {
  id: number | string;
  image_url: string;
  hidden?: boolean;
}

export interface WifiCardType {
  id: number | string;
  name: string;
  image_url?: string;
  description?: string;
  price?: string | number;
  imageId?: number | string;
}

export interface WifiConfig {
  visible: boolean;
  images: WifiPoster[];
  types: WifiCardType[];
}

export interface StripVisibility {
  hero: boolean;
  ads: boolean;
  best: boolean;
  exclusive: boolean;
  exclvideos: boolean;
  categories: boolean;
}

export interface BroadcastAnnouncement {
  uid?: string;
  id?: string;
  title?: string;
  body: string;
  created_at?: string;
  senderEmail?: string;
}

export interface WalletWithdrawLocks {
  builtin_vfcash: boolean;
  builtin_wepay: boolean;
  builtin_instapay: boolean;
}

export interface TelecomPackage {
  id?: number | string;
  network?: string;
  name?: string;
  title?: string;
  price?: number | string;
  details?: string;
}

export interface ShippingRate {
  city: string;
  cost: number;
}

export interface PaymentSetting {
  method: string;
  account_number?: string | null;
  beneficiary_name?: string | null;
  instructions?: string | null;
  is_enabled?: boolean;
}

export interface Review {
  id?: number;
  product_id: number;
  user_id?: string | null;
  user_name?: string;
  rating: number;
  comment?: string;
  is_visible?: boolean;
  created_at?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface CustomerAddress {
  user_id?: string;
  user_email?: string | null;
  full_name: string;
  phone: string;
  phone2?: string;
  city: string;
  area?: string;
  address: string;
  zip?: string;
}

export interface OrderItem {
  id?: number;
  order_id?: number;
  product_id: number;
  quantity: number;
  price: number;
  product_name?: string;
}

export interface Order {
  id: number;
  user_id?: string | null;
  user_email?: string | null;
  customer_name?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  notes?: string | null;
  total: number;
  shipping_cost?: number;
  payment_method?: string | null;
  payment_status?: string | null;
  status: string;
  paid_upfront?: number;
  transaction_ref?: string | null;
  proof_path?: string | null;
  created_at: string;
  updated_at?: string;
  items?: OrderItem[];
}

export interface StoreBundle {
  products: Product[];
  categories: Category[];
  subcategories: SubCategory[];
  hiddenCategories: string[];
  ads: BillboardAd[];
  videos: ExclusiveVideo[];
  servicesPosters: ServicePoster[];
  customServices: CustomServiceItem[];
  telecomPackages: TelecomPackage[];
  walletWithdrawLocks: WalletWithdrawLocks;
  wifiConfig: WifiConfig;
  stripVisibility: StripVisibility;
  broadcasts: BroadcastAnnouncement[];
  shippingRates: ShippingRate[];
  paymentSettings: PaymentSetting[];
  heroImage: string | null;
  storeDisplayMode: StoreDisplayMode;
  servicesVisible: boolean;
  productImagesMap: Record<string, string[]>;
  productSubcatMap: Record<string, string>;
  activeDbId: string;
  activeDbLabel: string;
  source: 'supabase' | 'fallback';
}

export interface DbProviderInfo {
  id: string;
  label: string;
  url: string;
  active: boolean;
  latencyMs?: number;
  status?: 'online' | 'degraded' | 'offline';
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface StoreOwner {
  email: string;
  name?: string | null;
  created_at?: string;
}

export interface FormerOwner {
  email: string;
  name?: string | null;
  removedAt?: string;
  removedBy?: string;
}

export interface RegisteredStoreUser {
  id?: string;
  user_id?: string;
  email: string;
  name?: string | null;
  created_at?: string;
}

export interface StoreUserStats {
  total: number;
  today: number;
  month: number;
}

export interface StoreVisitStats {
  web_today: number;
  web_month: number;
  app_today: number;
  app_month: number;
  dl_today: number;
  dl_month: number;
  months?: string[];
}

export interface VisitDetailEntry {
  visitor_id?: string;
  user_id?: string;
  name?: string;
  email?: string;
  ts: string | number;
  source_label?: string;
  count?: number;
  times?: number[];
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  sales: number;
  orders: number;
  cancelled: number;
}

export interface AppDownloadSettings {
  promptMode: 'optional' | 'mandatory';
  directUrl: string;
  qrTargetUrl: string;
  releaseVersion: string;
}

