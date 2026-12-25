import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Package,
  Layers,
  ShoppingCart,
  Truck,
  Database,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  RefreshCw,
  Eye,
  EyeOff,
  CheckCircle2,
  Lock,
  MonitorPlay,
  Wifi,
  Megaphone,
  Store,
  Images,
  Unlock,
  Play,
  Sparkles,
  Flame,
  Crown,
  Smartphone,
  RotateCcw,
  Bell,
  Percent,
  Check,
  CreditCard,
  FolderTree,
  ExternalLink,
  Users,
  ShieldAlert,
  Phone,
  MessageCircle,
  CalendarDays,
  ChevronDown,
  FileCheck2,
  FileX2,
} from 'lucide-react';
import type {
  AppDownloadSettings,
  BillboardAd,
  BroadcastAnnouncement,
  Category,
  CustomServiceItem,
  DbProviderInfo,
  ExclusiveVideo,
  Order,
  OrderItem,
  PaymentSetting,
  Product,
  ShippingRate,
  StoreDisplayMode,
  StripVisibility,
  SubCategory,
  TelecomPackage,
  WalletWithdrawLocks,
  WifiConfig,
} from '../types';
import {
  formatDateAr,
  formatPrice,
  getSupabaseClient,
  ORDER_STATUS_META,
  probeAllProviders,
  setActiveProvider,
} from '../lib/supabase';
import {
  buildWhatsAppUrl,
  fetchAppDownloadSettings,
  fetchOrderItemsMap,
  fetchOrdersByMonth,
  formatCairoDateTimeAr,
  getMonthKey,
  rejectOrderPayment,
  saveAppDownloadSettings,
  upsertPaymentSetting,
  upsertSiteSetting,
  verifyOrderPayment,
} from '../lib/storeData';
import { SmartImage } from '../components/SmartImage';
import { AdminOverviewPanel } from '../components/AdminOverviewPanel';
import { AdminUsersPanel } from '../components/AdminUsersPanel';
import { AdminOwnershipPanel } from '../components/AdminOwnershipPanel';
import heroTechImg from '../assets/images/hero_flagship_tech_1797637820345.jpg';

interface AdminPageProps {
  products: Product[];
  categories: Category[];
  subcategories: SubCategory[];
  hiddenCategories: string[];
  shippingRates: ShippingRate[];
  paymentSettings: PaymentSetting[];
  heroImage: string | null;
  displayMode: StoreDisplayMode;
  stripVisibility: StripVisibility;
  servicesVisible: boolean;
  ads: BillboardAd[];
  videos: ExclusiveVideo[];
  wifiConfig: WifiConfig;
  customServices: CustomServiceItem[];
  telecomPackages: TelecomPackage[];
  walletWithdrawLocks: WalletWithdrawLocks;
  broadcasts: BroadcastAnnouncement[];
  userRole: 'owner' | 'customer' | 'guest';
  roleLoading?: boolean;
  currentUserEmail?: string | null;
  currentUserName?: string | null;
  activeDbId: string;
  onProductsChange: (next: Product[]) => void;
  onCategoriesChange: (next: Category[]) => void;
  onSubcategoriesChange: (next: SubCategory[]) => void;
  onHiddenCategoriesChange: (next: string[]) => void;
  onShippingChange: (next: ShippingRate[]) => void;
  onPaymentSettingsChange: (next: PaymentSetting[]) => void;
  onHeroImageChange: (next: string | null) => void;
  onDisplayModeChange: (next: StoreDisplayMode) => void;
  onStripVisibilityChange: (next: StripVisibility) => void;
  onServicesVisibleChange: (next: boolean) => void;
  onAdsChange: (next: BillboardAd[]) => void;
  onVideosChange: (next: ExclusiveVideo[]) => void;
  onWifiConfigChange: (next: WifiConfig) => void;
  onCustomServicesChange: (next: CustomServiceItem[]) => void;
  onTelecomPackagesChange: (next: TelecomPackage[]) => void;
  onWalletLocksChange: (next: WalletWithdrawLocks) => void;
  onBroadcastsChange: (next: BroadcastAnnouncement[]) => void;
  onRefreshStore: () => Promise<void>;
  onBackStore: () => void;
  onRequestAuth: () => void;
  onSelfRemoved: () => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

type AdminSection =
  | 'overview'
  | 'products'
  | 'categories'
  | 'curated'
  | 'orders'
  | 'users'
  | 'ownership'
  | 'appearance'
  | 'services_wifi'
  | 'broadcasts'
  | 'app_settings'
  | 'shipping'
  | 'databases';

interface NavGroup {
  title: string;
  items: {
    id: AdminSection;
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'الإحصائيات والتشغيل',
    items: [
      { id: 'overview', label: 'نظرة عامة (12 شهراً)', subtitle: 'الزيارات، التحميلات، المسجلون، والمبيعات الشهرية', icon: BarChart3 },
      { id: 'orders', label: 'الطلبات والمبيعات', subtitle: 'مراجعة الطلبات الشهرية وتأكيد الدفع والبنود', icon: ShoppingCart },
      { id: 'products', label: 'المنتجات والمخزون', subtitle: 'إضافة وتعديل وحذف المنتجات والأسعار والخصومات', icon: Package },
      { id: 'categories', label: 'الأقسام والفئات', subtitle: 'الأقسام الرئيسية والفرعية وإخفاء الأقسام', icon: Layers },
      { id: 'curated', label: 'المختارة والحصرية', subtitle: 'تحديد الأكثر مبيعاً والعروض الحصرية', icon: Sparkles },
    ],
  },
  {
    title: 'الحسابات والصلاحيات',
    items: [
      { id: 'users', label: 'المستخدمون المسجلون', subtitle: 'قائمة كل الحسابات المسجلة بتوقيت القاهرة والترقية لمالك', icon: Users },
      { id: 'ownership', label: 'المُلّاك والصلاحيات', subtitle: 'تعيين أو إزالة ملاك مشاركين بكامل الصلاحيات 100%', icon: Crown },
    ],
  },
  {
    title: 'المظهر والمحتوى',
    items: [
      { id: 'appearance', label: 'الهوية والإعلانات', subtitle: 'صورة البانر، الأشرطة، الإعلانات، والفيديوهات', icon: MonitorPlay },
      { id: 'services_wifi', label: 'الخدمات والواي فاي', subtitle: 'الظهور، أقفال المحافظ، مينا نت، وباقات الاتصالات', icon: Wifi },
      { id: 'broadcasts', label: 'الإشعارات الجماعية', subtitle: 'إرسال تنويهات فورية للزوار مع معاينة الهاتف', icon: Megaphone },
    ],
  },
  {
    title: 'النظام والتطبيق',
    items: [
      { id: 'app_settings', label: 'تطبيق الهاتف و QR', subtitle: 'التحميل الإجباري/الاختياري ورابط التطبيق ورمز QR', icon: Smartphone },
      { id: 'shipping', label: 'الشحن والدفع', subtitle: 'أسعار المحافظات وأرقام حسابات التحويل', icon: Truck },
      { id: 'databases', label: 'قواعد البيانات', subtitle: 'فحص عنقود Supabase الرباعي والتبديل الفوري', icon: Database },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

const PAYMENT_LABELS: Record<string, string> = {
  vodafone_cash: 'فودافون كاش',
  instapay: 'إنستاباي (InstaPay)',
  we_pay: 'وي باي (WE Pay)',
  etisalat_cash: 'اتصالات كاش',
  orange_cash: 'أورنج كاش',
  cod: 'الدفع عند الاستلام',
};

export const AdminPage: React.FC<AdminPageProps> = ({
  products,
  categories,
  subcategories,
  hiddenCategories,
  shippingRates,
  paymentSettings,
  heroImage,
  displayMode,
  stripVisibility,
  servicesVisible,
  ads,
  videos,
  wifiConfig,
  customServices,
  telecomPackages,
  walletWithdrawLocks,
  broadcasts,
  userRole,
  roleLoading = false,
  currentUserEmail,
  currentUserName,
  activeDbId,
  onProductsChange,
  onCategoriesChange,
  onSubcategoriesChange,
  onHiddenCategoriesChange,
  onShippingChange,
  onPaymentSettingsChange,
  onHeroImageChange,
  onDisplayModeChange,
  onStripVisibilityChange,
  onServicesVisibleChange,
  onAdsChange,
  onVideosChange,
  onWifiConfigChange,
  onCustomServicesChange,
  onTelecomPackagesChange,
  onWalletLocksChange,
  onBroadcastsChange,
  onRefreshStore,
  onBackStore,
  onRequestAuth,
  onSelfRemoved,
  onToast,
}) => {
  const [section, setSection] = useState<AdminSection>('overview');
  const [productSearch, setProductSearch] = useState('');
  const [productCatFilter, setProductCatFilter] = useState('all');
  const [curatedSearch, setCuratedSearch] = useState('');
  const [curatedFilter, setCuratedFilter] = useState<'all' | 'exclusive' | 'best_seller' | 'discounted'>('all');
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  const [newCatName, setNewCatName] = useState('');
  const [newCatImg, setNewCatImg] = useState('');
  const [newSubName, setNewSubName] = useState('');
  const [newSubParent, setNewSubParent] = useState('');

  const [heroUrlDraft, setHeroUrlDraft] = useState(heroImage || '');
  const [newAdUrl, setNewAdUrl] = useState('');
  const [newAdTitle, setNewAdTitle] = useState('');
  const [newAdLink, setNewAdLink] = useState('');

  const [newVidUrl, setNewVidUrl] = useState('');
  const [newVidTitle, setNewVidTitle] = useState('');

  const [newWifiPosterUrl, setNewWifiPosterUrl] = useState('');
  const [newWifiName, setNewWifiName] = useState('');
  const [newWifiPrice, setNewWifiPrice] = useState('');
  const [newWifiImg, setNewWifiImg] = useState('');
  const [newWifiDesc, setNewWifiDesc] = useState('');

  const [newSvcTitle, setNewSvcTitle] = useState('');
  const [newSvcPrice, setNewSvcPrice] = useState('');
  const [newSvcDesc, setNewSvcDesc] = useState('');

  const [newPkgNetwork, setNewPkgNetwork] = useState('فودافون');
  const [newPkgName, setNewPkgName] = useState('');
  const [newPkgPrice, setNewPkgPrice] = useState('');
  const [newPkgDetails, setNewPkgDetails] = useState('');

  const [newBroadcastTitle, setNewBroadcastTitle] = useState('');
  const [newBroadcastBody, setNewBroadcastBody] = useState('');

  // Orders monthly state (12 months back)
  const monthOptions = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 13 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      return {
        key: getMonthKey(d),
        label: d.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' }),
        isCurrent: i === 0,
      };
    });
  }, []);
  const [ordersMonthKey, setOrdersMonthKey] = useState<string>(() => getMonthKey(new Date()));
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [selectedOrderItems, setSelectedOrderItems] = useState<OrderItem[]>([]);
  const [loadingSelectedItems, setLoadingSelectedItems] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // App Download & QR settings
  const [appSettings, setAppSettings] = useState<AppDownloadSettings>({
    promptMode: 'optional',
    directUrl: '',
    qrTargetUrl: 'https://play.google.com/store/apps/details?id=io.github.programmer570.twa',
    releaseVersion: '',
  });
  const [savingAppSettings, setSavingAppSettings] = useState(false);

  // Databases
  const [dbProbes, setDbProbes] = useState<DbProviderInfo[]>([]);
  const [probingDbs, setProbingDbs] = useState(false);

  // Shipping & Payments
  const [editingShipping, setEditingShipping] = useState<Record<string, number>>({});
  const [editingPayments, setEditingPayments] = useState<Record<string, PaymentSetting>>({});
  const [savingMethod, setSavingMethod] = useState<string | null>(null);

  useEffect(() => {
    setHeroUrlDraft(heroImage || '');
  }, [heroImage]);

  useEffect(() => {
    if (!newSubParent && categories[0]?.name) {
      setNewSubParent(categories[0].name);
    }
  }, [categories, newSubParent]);

  useEffect(() => {
    const map: Record<string, number> = {};
    shippingRates.forEach((r) => {
      map[r.city] = r.cost;
    });
    setEditingShipping(map);
  }, [shippingRates]);

  useEffect(() => {
    const map: Record<string, PaymentSetting> = {};
    paymentSettings.forEach((pm) => {
      map[pm.method] = { ...pm };
    });
    setEditingPayments(map);
  }, [paymentSettings]);

  // Only load protected owner data when verified as owner
  useEffect(() => {
    if (userRole !== 'owner') return;
    if (section === 'orders') {
      setLoadingOrders(true);
      fetchOrdersByMonth(ordersMonthKey)
        .then((res) => setAdminOrders(res.orders))
        .finally(() => setLoadingOrders(false));
    }
    if (section === 'app_settings') {
      fetchAppDownloadSettings().then(setAppSettings);
    }
    if (section === 'databases' && dbProbes.length === 0) {
      runDbProbes();
    }
  }, [section, ordersMonthKey, userRole]);

  const runDbProbes = async () => {
    setProbingDbs(true);
    try {
      const results = await probeAllProviders();
      setDbProbes(results);
    } finally {
      setProbingDbs(false);
    }
  };

  // Computed metrics for owner workspace (always run before early return per React Rules of Hooks)
  const exclusiveCount = useMemo(() => products.filter((p) => p.is_exclusive).length, [products]);
  const bestSellerCount = useMemo(() => products.filter((p) => p.is_best_seller).length, [products]);
  const discountedCount = useMemo(
    () => products.filter((p) => p.old_price != null && p.old_price > p.price).length,
    [products],
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = productCatFilter === 'all' || p.category === productCatFilter;
      const matchQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        String(p.id).includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [products, productSearch, productCatFilter]);

  const filteredCurated = useMemo(() => {
    const q = curatedSearch.trim().toLowerCase();
    return products.filter((p) => {
      const matchQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        String(p.id).includes(q);
      if (!matchQ) return false;
      if (curatedFilter === 'exclusive') return Boolean(p.is_exclusive);
      if (curatedFilter === 'best_seller') return Boolean(p.is_best_seller);
      if (curatedFilter === 'discounted') return p.old_price != null && p.old_price > p.price;
      return true;
    });
  }, [products, curatedSearch, curatedFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return adminOrders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        String(o.id).includes(q) ||
        String(o.customer_name || '').toLowerCase().includes(q) ||
        String(o.phone || '').toLowerCase().includes(q) ||
        String(o.city || '').toLowerCase().includes(q)
      );
    });
  }, [adminOrders, orderStatusFilter, orderSearch]);

  const ordersMonthSales = useMemo(
    () =>
      adminOrders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + (Number(o.total) || 0), 0),
    [adminOrders],
  );
  const ordersMonthSuccess = useMemo(
    () => adminOrders.filter((o) => o.status !== 'cancelled').length,
    [adminOrders],
  );
  const ordersMonthCancelled = useMemo(
    () => adminOrders.filter((o) => o.status === 'cancelled').length,
    [adminOrders],
  );

  // STRICT OWNER-ONLY ACCESS GATE — zero admin UI or data exposed to non-owners!
  if (roleLoading) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-3">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-blue-700 rounded-full animate-spin mx-auto" />
        <p className="text-sm font-semibold text-slate-500">جاري التحقق من صلاحيات المالك...</p>
      </div>
    );
  }

  if (userRole !== 'owner') {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 animate-fade-in">
        <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              منطقة محظورة — للمُلّاك المعتمدين فقط
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              {userRole === 'guest'
                ? 'هذه الصفحة مخفية ومحمية ولا تظهر إلا للمالكين المعتمدين في المتجر. سجّل دخولك بحساب مالك للمتابعة.'
                : 'حسابك الحالي ليس مسجلاً ضمن قائمة ملاك المتجر المعتمدين، لذلك لا يمكنك الوصول إلى لوحة الإدارة.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {userRole === 'guest' && (
              <button
                type="button"
                onClick={onRequestAuth}
                className="h-11 px-6 rounded-xl bg-slate-900 hover:bg-blue-700 dark:bg-blue-600 text-white text-sm font-semibold cursor-pointer"
              >
                تسجيل الدخول
              </button>
            )}
            <button
              type="button"
              onClick={onBackStore}
              className="h-11 px-6 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold cursor-pointer"
            >
              العودة للمتجر
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Handlers
  const persistSetting = async (key: string, value: string, successMsg: string) => {
    const { error } = await upsertSiteSetting(key, value);
    if (error) {
      onToast('error', `تعذر الحفظ: ${error.message}`);
    } else {
      onToast('success', successMsg);
    }
  };

  const openNewProduct = () => {
    setIsNewProduct(true);
    setEditingProduct({
      name: '',
      category: categories[0]?.name || 'منوعات',
      price: 0,
      old_price: null,
      stock: 10,
      description: '',
      image_url: '',
      is_active: true,
      is_best_seller: false,
      is_exclusive: false,
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct?.name?.trim()) {
      onToast('error', 'برجاء إدخال اسم المنتج');
      return;
    }
    setSavingProduct(true);
    try {
      const payload = {
        name: editingProduct.name.trim(),
        category: editingProduct.category || 'منوعات',
        price: Number(editingProduct.price) || 0,
        old_price:
          editingProduct.old_price !== null &&
          editingProduct.old_price !== undefined &&
          Number(editingProduct.old_price) > 0
            ? Number(editingProduct.old_price)
            : null,
        stock: Number(editingProduct.stock) || 0,
        description: editingProduct.description || '',
        image_url: editingProduct.image_url || '',
        is_active: editingProduct.is_active !== false,
        is_best_seller: Boolean(editingProduct.is_best_seller),
        is_exclusive: Boolean(editingProduct.is_exclusive),
      };
      const client = getSupabaseClient();

      if (isNewProduct) {
        const { data, error } = await client.from('products').insert(payload).select('*').single();
        if (error || !data) {
          onToast('error', error?.message || 'تعذر إضافة المنتج');
        } else {
          onProductsChange([data as Product, ...products]);
          onToast('success', 'تم إضافة المنتج وحفظه في قاعدة البيانات');
          setEditingProduct(null);
        }
      } else if (editingProduct.id) {
        const { error } = await client.from('products').update(payload).eq('id', editingProduct.id);
        if (error) {
          onToast('error', error.message || 'تعذر تحديث المنتج');
        } else {
          onProductsChange(
            products.map((p) => (p.id === editingProduct.id ? { ...p, ...payload } : p)),
          );
          onToast('success', 'تم تحديث بيانات المنتج بنجاح');
          setEditingProduct(null);
        }
      }
    } finally {
      setSavingProduct(false);
    }
  };

  const handleRestock = async (prod: Product, addQty: number) => {
    const nextStock = Math.max(0, Number(prod.stock || 0) + addQty);
    const { error } = await getSupabaseClient()
      .from('products')
      .update({ stock: nextStock })
      .eq('id', prod.id);
    if (error) {
      onToast('error', error.message || 'تعذر تحديث الكمية');
      return;
    }
    onProductsChange(products.map((p) => (p.id === prod.id ? { ...p, stock: nextStock } : p)));
    onToast('success', `تمت إضافة ${addQty} قطعة للمنتج "${prod.name}"`);
  };

  const handleToggleProductField = async (
    prod: Product,
    field: 'is_active' | 'is_exclusive' | 'is_best_seller',
  ) => {
    const nextVal = field === 'is_active' ? !(prod.is_active !== false) : !Boolean(prod[field]);
    const { error } = await getSupabaseClient()
      .from('products')
      .update({ [field]: nextVal })
      .eq('id', prod.id);
    if (error) {
      onToast('error', error.message || 'تعذر تحديث المنتج');
      return;
    }
    onProductsChange(products.map((p) => (p.id === prod.id ? { ...p, [field]: nextVal } : p)));
    const label =
      field === 'is_active'
        ? nextVal
          ? 'تم إظهار المنتج'
          : 'تم إخفاء المنتج'
        : field === 'is_exclusive'
          ? nextVal
            ? 'أُضيف للمنتجات الحصرية'
            : 'أُزيل من الحصرية'
          : nextVal
            ? 'أُضيف للأكثر مبيعاً'
            : 'أُزيل من الأكثر مبيعاً';
    onToast('success', label);
  };

  const handleDeleteProduct = async (prod: Product) => {
    const { error } = await getSupabaseClient().from('products').delete().eq('id', prod.id);
    if (error) {
      onToast('error', error.message || 'تعذر حذف المنتج');
      return;
    }
    onProductsChange(products.filter((p) => p.id !== prod.id));
    onToast('success', 'تم حذف المنتج بنجاح');
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const payload = {
      name: newCatName.trim(),
      image_url: newCatImg.trim() || null,
      sort_order: categories.length + 1,
    };
    const { data, error } = await getSupabaseClient()
      .from('categories')
      .insert(payload)
      .select('*')
      .single();
    if (error || !data) {
      onToast('error', error?.message || 'تعذر إضافة القسم');
      return;
    }
    onCategoriesChange([...categories, data as Category]);
    onToast('success', 'تم إضافة القسم بنجاح');
    setNewCatName('');
    setNewCatImg('');
  };

  const handleToggleCategoryHidden = async (catName: string) => {
    const isHidden = hiddenCategories.includes(catName);
    const next = isHidden
      ? hiddenCategories.filter((n) => n !== catName)
      : [...hiddenCategories, catName];
    onHiddenCategoriesChange(next);
    await persistSetting(
      'hidden_categories',
      JSON.stringify(next),
      isHidden ? `تم إظهار قسم "${catName}" في المتجر` : `تم إخفاء قسم "${catName}" مؤقتاً`,
    );
  };

  const handleAddSubcategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubName.trim() || !newSubParent) return;
    const item: SubCategory = { id: `sub-${Date.now()}`, name: newSubName.trim(), parent: newSubParent };
    const next = [...subcategories, item];
    onSubcategoriesChange(next);
    setNewSubName('');
    await persistSetting('subcats_v1', JSON.stringify(next), `تمت إضافة القسم الفرعي "${item.name}"`);
  };

  const handleDeleteSubcategory = async (id: number | string) => {
    const next = subcategories.filter((s) => s.id !== id);
    onSubcategoriesChange(next);
    await persistSetting('subcats_v1', JSON.stringify(next), 'تم حذف القسم الفرعي');
  };

  const handleToggleDisplayMode = async (next: StoreDisplayMode) => {
    if (next === displayMode) return;
    onDisplayModeChange(next);
    await persistSetting(
      'store_display_mode',
      next,
      next === 'exhibition' ? 'تم التحويل إلى وضع المعرض (واتساب)' : 'تم التحويل إلى وضع المتجر (سلة وشراء)',
    );
  };

  const handleSaveHeroImage = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = heroUrlDraft.trim() || null;
    onHeroImageChange(cleaned);
    await persistSetting('hero_image', cleaned || '', 'تم تحديث صورة البانر الرئيسي');
  };

  const handleResetHeroImage = async () => {
    setHeroUrlDraft('');
    onHeroImageChange(null);
    await persistSetting('hero_image', '', 'تمت إعادة صورة البانر الافتراضية');
  };

  const handleToggleStrip = async (key: keyof StripVisibility) => {
    const next = { ...stripVisibility, [key]: !stripVisibility[key] };
    onStripVisibilityChange(next);
    await persistSetting('strip_visibility_v1', JSON.stringify(next), 'تم تحديث ظهور الأقسام في الرئيسية');
  };

  const handleToggleServicesVisible = async () => {
    const next = !servicesVisible;
    onServicesVisibleChange(next);
    await persistSetting('services_visible', next ? '1' : '0', next ? 'تم إظهار قسم الخدمات' : 'تم إخفاء قسم الخدمات');
  };

  const handleToggleWifiVisible = async () => {
    const next: WifiConfig = { ...wifiConfig, visible: !wifiConfig.visible };
    onWifiConfigChange(next);
    await persistSetting('wifi_v1', JSON.stringify(next), next.visible ? 'تم إظهار كروت الواي فاي' : 'تم إخفاء كروت الواي فاي');
  };

  const handleAddWifiPoster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWifiPosterUrl.trim()) return;
    const next: WifiConfig = {
      ...wifiConfig,
      images: [...wifiConfig.images, { id: Date.now(), image_url: newWifiPosterUrl.trim(), hidden: false }],
    };
    onWifiConfigChange(next);
    setNewWifiPosterUrl('');
    await persistSetting('wifi_v1', JSON.stringify(next), 'تمت إضافة بوستر كروت الواي فاي');
  };

  const handleDeleteWifiPoster = async (id: number | string) => {
    const next: WifiConfig = { ...wifiConfig, images: wifiConfig.images.filter((p) => p.id !== id) };
    onWifiConfigChange(next);
    await persistSetting('wifi_v1', JSON.stringify(next), 'تم حذف البوستر');
  };

  const handleAddAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdUrl.trim()) return;
    const ad: BillboardAd = {
      id: `ad-${Date.now()}`,
      url: newAdUrl.trim(),
      title: newAdTitle.trim() || undefined,
      link: newAdLink.trim() || undefined,
      createdAt: Date.now(),
    };
    const next = [ad, ...ads];
    onAdsChange(next);
    setNewAdUrl('');
    setNewAdTitle('');
    setNewAdLink('');
    await persistSetting('billboard_ads_v1', JSON.stringify(next), 'تمت إضافة الإعلان لشاشة العرض');
  };

  const handleDeleteAd = async (id: string) => {
    const next = ads.filter((a) => a.id !== id);
    onAdsChange(next);
    await persistSetting('billboard_ads_v1', JSON.stringify(next), 'تم حذف الإعلان');
  };

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVidUrl.trim()) return;
    const vid: ExclusiveVideo = {
      id: Date.now(),
      url: newVidUrl.trim(),
      title: newVidTitle.trim() || undefined,
      hidden: false,
    };
    const next = [vid, ...videos];
    onVideosChange(next);
    setNewVidUrl('');
    setNewVidTitle('');
    await persistSetting('excl_videos_v1', JSON.stringify(next), 'تمت إضافة الفيديو الحصري');
  };

  const handleToggleVideoHidden = async (id: number | string) => {
    const next = videos.map((v) => (v.id === id ? { ...v, hidden: !v.hidden } : v));
    onVideosChange(next);
    await persistSetting('excl_videos_v1', JSON.stringify(next), 'تم تحديث حالة الفيديو');
  };

  const handleDeleteVideo = async (id: number | string) => {
    const next = videos.filter((v) => v.id !== id);
    onVideosChange(next);
    await persistSetting('excl_videos_v1', JSON.stringify(next), 'تم حذف الفيديو');
  };

  const handleToggleWalletLock = async (key: keyof WalletWithdrawLocks) => {
    const next = { ...walletWithdrawLocks, [key]: !walletWithdrawLocks[key] };
    onWalletLocksChange(next);
    await persistSetting('wallet_withdraw_locks_v1', JSON.stringify(next), 'تم تحديث حالة قفل المحفظة');
  };

  const handleAddWifiType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWifiName.trim()) return;
    const next: WifiConfig = {
      ...wifiConfig,
      types: [
        ...wifiConfig.types,
        {
          id: Date.now(),
          name: newWifiName.trim(),
          price: newWifiPrice.trim() || '',
          image_url: newWifiImg.trim() || undefined,
          description: newWifiDesc.trim() || undefined,
        },
      ],
    };
    onWifiConfigChange(next);
    setNewWifiName('');
    setNewWifiPrice('');
    setNewWifiImg('');
    setNewWifiDesc('');
    await persistSetting('wifi_v1', JSON.stringify(next), 'تمت إضافة نوع كارت الواي فاي');
  };

  const handleDeleteWifiType = async (id: number | string) => {
    const next: WifiConfig = { ...wifiConfig, types: wifiConfig.types.filter((t) => t.id !== id) };
    onWifiConfigChange(next);
    await persistSetting('wifi_v1', JSON.stringify(next), 'تم حذف كارت الواي فاي');
  };

  const handleAddCustomService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSvcTitle.trim()) return;
    const next: CustomServiceItem[] = [
      ...customServices,
      {
        id: Date.now(),
        title: newSvcTitle.trim(),
        price: newSvcPrice.trim() || undefined,
        description: newSvcDesc.trim() || undefined,
        hidden: false,
      },
    ];
    onCustomServicesChange(next);
    setNewSvcTitle('');
    setNewSvcPrice('');
    setNewSvcDesc('');
    await persistSetting('services_items_v1', JSON.stringify(next), 'تمت إضافة الخدمة الجديدة');
  };

  const handleDeleteCustomService = async (id: number | string) => {
    const next = customServices.filter((s) => s.id !== id);
    onCustomServicesChange(next);
    await persistSetting('services_items_v1', JSON.stringify(next), 'تم حذف الخدمة');
  };

  const handleAddTelecomPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPkgName.trim()) return;
    const next: TelecomPackage[] = [
      ...telecomPackages,
      {
        id: Date.now(),
        network: newPkgNetwork,
        name: newPkgName.trim(),
        price: newPkgPrice.trim() || '',
        details: newPkgDetails.trim() || '',
      },
    ];
    onTelecomPackagesChange(next);
    setNewPkgName('');
    setNewPkgPrice('');
    setNewPkgDetails('');
    await persistSetting('telecom_packages_v1', JSON.stringify(next), 'تمت إضافة باقة الاتصالات');
  };

  const handleDeleteTelecomPackage = async (idx: number) => {
    const next = telecomPackages.filter((_, i) => i !== idx);
    onTelecomPackagesChange(next);
    await persistSetting('telecom_packages_v1', JSON.stringify(next), 'تم حذف الباقة');
  };

  const handleAddBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBroadcastBody.trim()) return;
    const item: BroadcastAnnouncement = {
      uid: `bc-${Date.now()}`,
      title: newBroadcastTitle.trim() || 'إشعار جديد',
      body: newBroadcastBody.trim(),
      created_at: new Date().toISOString(),
      senderEmail: currentUserEmail || undefined,
    };
    const next = [item, ...broadcasts];
    onBroadcastsChange(next);
    setNewBroadcastTitle('');
    setNewBroadcastBody('');
    await persistSetting('broadcasts_v1', JSON.stringify(next), 'تم نشر الإشعار للعملاء');
  };

  const handleDeleteBroadcast = async (idx: number) => {
    const next = broadcasts.filter((_, i) => i !== idx);
    onBroadcastsChange(next);
    await persistSetting('broadcasts_v1', JSON.stringify(next), 'تم حذف الإشعار');
  };

  const handleUpdateOrderStatus = async (orderId: number, status: string) => {
    const { error } = await getSupabaseClient().from('orders').update({ status }).eq('id', orderId);
    if (error) {
      onToast('error', error.message || 'تعذر تحديث حالة الطلب');
      return;
    }
    setAdminOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    if (selectedOrder?.id === orderId) setSelectedOrder({ ...selectedOrder, status });
    onToast('success', `تم تحديث حالة الطلب #${orderId}`);
  };

  const openOrderDetail = async (ord: Order) => {
    setSelectedOrder(ord);
    setRejectReason('');
    setSelectedOrderItems([]);
    setLoadingSelectedItems(true);
    try {
      const map = await fetchOrderItemsMap([ord.id]);
      setSelectedOrderItems(map[ord.id] || []);
    } finally {
      setLoadingSelectedItems(false);
    }
  };

  const handleVerifyPayment = async (orderId: number) => {
    const { error } = await verifyOrderPayment(orderId);
    if (error) {
      onToast('error', error.message || 'تعذر اعتماد الدفع');
      return;
    }
    setAdminOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, payment_status: 'verified', status: 'confirmed' } : o)),
    );
    if (selectedOrder?.id === orderId) {
      setSelectedOrder({ ...selectedOrder, payment_status: 'verified', status: 'confirmed' });
    }
    onToast('success', `تم اعتماد تحويل الطلب #${orderId}`);
  };

  const handleRejectPayment = async (orderId: number) => {
    if (!rejectReason.trim()) {
      onToast('error', 'اكتب سبب رفض التحويل');
      return;
    }
    const { error } = await rejectOrderPayment(orderId, rejectReason.trim());
    if (error) {
      onToast('error', error.message || 'تعذر رفض الدفع');
      return;
    }
    setAdminOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, payment_status: 'rejected' } : o)),
    );
    if (selectedOrder?.id === orderId) {
      setSelectedOrder({ ...selectedOrder, payment_status: 'rejected' });
    }
    setRejectReason('');
    onToast('info', `تم رفض إيصال الدفع للطلب #${orderId}`);
  };

  const handleSaveAppSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAppSettings(true);
    try {
      const { error } = await saveAppDownloadSettings(appSettings);
      if (error) onToast('error', error.message || 'تعذر حفظ إعدادات التطبيق');
      else onToast('success', 'تم حفظ إعدادات تطبيق الهاتف ورمز QR');
    } finally {
      setSavingAppSettings(false);
    }
  };

  const handleSaveShippingRate = async (city: string) => {
    const cost = Number(editingShipping[city]) || 0;
    const { error } = await getSupabaseClient()
      .from('shipping_rates')
      .upsert({ city, cost }, { onConflict: 'city' });
    if (error) {
      onToast('error', error.message || 'تعذر حفظ سعر الشحن');
      return;
    }
    onShippingChange(shippingRates.map((r) => (r.city === city ? { ...r, cost } : r)));
    onToast('success', `تم حفظ سعر شحن ${city} (${formatPrice(cost)})`);
  };

  const handleSavePaymentSetting = async (method: string) => {
    const draft = editingPayments[method];
    if (!draft) return;
    setSavingMethod(method);
    try {
      const { error } = await upsertPaymentSetting(draft);
      if (error) {
        onToast('error', error.message || 'تعذر حفظ إعدادات وسيلة الدفع');
        return;
      }
      onPaymentSettingsChange(paymentSettings.map((pm) => (pm.method === method ? draft : pm)));
      onToast('success', `تم حفظ إعدادات ${PAYMENT_LABELS[method] || method}`);
    } finally {
      setSavingMethod(null);
    }
  };

  const handleSwitchProvider = async (id: string) => {
    setActiveProvider(id);
    onToast('info', `تم التحويل إلى قاعدة البيانات ${id.toUpperCase()} — جاري التحديث...`);
    await onRefreshStore();
    runDbProbes();
  };

  const activeNavMeta = ALL_NAV_ITEMS.find((n) => n.id === section);
  const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=10&data=${encodeURIComponent(
    appSettings.qrTargetUrl || 'https://play.google.com/store/apps/details?id=io.github.programmer570.twa',
  )}`;

  return (
    <div className="max-w-[1480px] mx-auto px-4 sm:px-6 pt-5 pb-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Enterprise Grouped Sidebar */}
        <aside className="lg:col-span-3 xl:col-span-2 lg:sticky lg:top-20 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm p-3 space-y-4">
          <div className="flex items-center gap-2.5 px-2.5 pt-1.5 pb-3 border-b border-slate-100 dark:border-slate-800">
            <img
              src="./logo.webp"
              alt="نسر البرية"
              className="w-9 h-9 rounded-full object-cover ring-2 ring-amber-400/50 shrink-0"
            />
            <div className="min-w-0">
              <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                مركز الإدارة
              </div>
              <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 truncate">
                مالك معتمد
              </div>
            </div>
          </div>

          <div className="flex lg:flex-col gap-3 lg:gap-4 overflow-x-auto no-scrollbar pb-1">
            {NAV_GROUPS.map((group) => (
              <div key={group.title} className="flex lg:flex-col gap-1 shrink-0">
                <span className="hidden lg:block px-3 pb-1 text-[10px] font-bold tracking-wide text-slate-400 dark:text-slate-500">
                  {group.title}
                </span>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSection(item.id)}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer text-right ${
                        active
                          ? 'bg-slate-900 text-white dark:bg-blue-600 shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="lg:col-span-9 xl:col-span-10 space-y-6 min-w-0">
          {/* Persistent Executive Top Bar */}
          <div className="rounded-2xl bg-gradient-to-l from-slate-950 via-slate-900 to-blue-950 text-white p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-semibold text-blue-300">
                <span>لوحة تحكم نسر البرية التنفيذية</span>
                <span>·</span>
                <span className="font-mono">{activeDbId.toUpperCase()}</span>
                {currentUserEmail && (
                  <>
                    <span>·</span>
                    <span dir="ltr" className="truncate max-w-[180px]">{currentUserEmail}</span>
                  </>
                )}
              </div>
              <h1 className="font-display font-bold text-xl sm:text-2xl mt-0.5 truncate">
                {activeNavMeta?.label}
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">{activeNavMeta?.subtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="inline-flex items-center p-1 rounded-xl bg-white/10 border border-white/15">
                <button
                  type="button"
                  onClick={() => handleToggleDisplayMode('store')}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                    displayMode === 'store'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  <Store className="w-3.5 h-3.5" />
                  المتجر
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleDisplayMode('exhibition')}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                    displayMode === 'exhibition'
                      ? 'bg-emerald-500 text-white shadow-sm'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  <Images className="w-3.5 h-3.5" />
                  المعرض
                </button>
              </div>

              <button
                type="button"
                onClick={() => onRefreshStore()}
                className="h-10 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                تحديث
              </button>

              <button
                type="button"
                onClick={openNewProduct}
                className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                منتج جديد
              </button>
            </div>
          </div>

          {/* 1. OVERVIEW WITH REAL LEGACY ANALYTICS & 12-MONTH HISTORY */}
          {section === 'overview' && (
            <AdminOverviewPanel
              products={products}
              categories={categories}
              displayMode={displayMode}
              onEditProduct={(p) => {
                setIsNewProduct(false);
                setEditingProduct(p);
              }}
              onRestock={handleRestock}
              onGoToTab={(t) => setSection(t)}
            />
          )}

          {/* 2. REGISTERED USERS DIRECTORY */}
          {section === 'users' && (
            <AdminUsersPanel
              onToast={onToast}
              onGoToOwners={() => setSection('ownership')}
            />
          )}

          {/* 3. EQUAL-PERMISSIONS CO-OWNERS */}
          {section === 'ownership' && (
            <AdminOwnershipPanel
              currentEmail={currentUserEmail}
              currentUserName={currentUserName}
              userRole={userRole}
              onRequestAuth={onRequestAuth}
              onSelfRemoved={onSelfRemoved}
              onToast={onToast}
            />
          )}

          {/* 4. MONTHLY ORDERS (12 MONTHS) + FULL ORDER DETAIL & PAYMENT VERIFY */}
          {section === 'orders' && (
            <div className="space-y-5 animate-fade-in">
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <CalendarDays className="w-4 h-4 text-blue-600" />
                  <span className="text-xs font-bold">عرض طلبات شهر:</span>
                  <div className="relative">
                    <select
                      value={ordersMonthKey}
                      onChange={(e) => setOrdersMonthKey(e.target.value)}
                      className="h-9 pr-3 pl-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold appearance-none cursor-pointer"
                    >
                      {monthOptions.map((m) => (
                        <option key={m.key} value={m.key}>
                          {m.label} {m.isCurrent ? '(الحالي)' : ''}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-5 text-xs">
                  <div>
                    <span className="text-slate-400 ml-1">مبيعات الشهر:</span>
                    <strong className="font-mono text-blue-700 dark:text-blue-400">{formatPrice(ordersMonthSales)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 ml-1">ناجحة:</span>
                    <strong className="font-mono">{ordersMonthSuccess}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 ml-1">ملغية:</span>
                    <strong className="font-mono text-rose-600">{ordersMonthCancelled}</strong>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="ابحث برقم الطلب، اسم العميل، الهاتف، أو المحافظة..."
                    className="w-full h-10 pr-10 pl-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all', label: 'الكل' },
                    { id: 'pending', label: 'مراجعة' },
                    { id: 'confirmed', label: 'مؤكد' },
                    { id: 'shipped', label: 'شحن' },
                    { id: 'delivered', label: 'تسليم' },
                    { id: 'cancelled', label: 'ملغي' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setOrderStatusFilter(tab.id)}
                      className={`h-10 px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                        orderStatusFilter === tab.id
                          ? 'bg-slate-900 text-white dark:bg-blue-600'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden">
                {loadingOrders ? (
                  <div className="p-10 text-center text-sm text-slate-400">جاري تحميل الطلبات...</div>
                ) : filteredOrders.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">لا توجد طلبات مطابقة في هذا الشهر.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-right">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-3 px-4 font-semibold">رقم الطلب</th>
                          <th className="py-3 px-4 font-semibold">العميل</th>
                          <th className="py-3 px-4 font-semibold">المحافظة</th>
                          <th className="py-3 px-4 font-semibold">الإجمالي</th>
                          <th className="py-3 px-4 font-semibold">التاريخ</th>
                          <th className="py-3 px-4 font-semibold">الحالة</th>
                          <th className="py-3 px-4 font-semibold">التفاصيل</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredOrders.map((ord) => (
                          <tr key={ord.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                            <td className="py-3 px-4 font-mono font-bold tabular-nums">#{ord.id}</td>
                            <td className="py-3 px-4">
                              <div className="font-medium">{ord.customer_name || 'عميل'}</div>
                              <div className="text-[11px] font-mono text-slate-400">{ord.phone || ord.user_email || ''}</div>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{ord.city || '—'}</td>
                            <td className="py-3 px-4 font-mono font-semibold tabular-nums">{formatPrice(ord.total)}</td>
                            <td className="py-3 px-4 text-xs text-slate-500">{formatCairoDateTimeAr(ord.created_at)}</td>
                            <td className="py-3 px-4">
                              <select
                                value={ord.status}
                                onChange={(e) => handleUpdateOrderStatus(ord.id, e.target.value)}
                                className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                              >
                                {Object.entries(ORDER_STATUS_META).map(([key, meta]) => (
                                  <option key={key} value={key}>
                                    {meta.label}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() => openOrderDetail(ord)}
                                className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                فتح
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 5. PRODUCTS */}
          {section === 'products' && (
            <div className="space-y-5 animate-fade-in">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="ابحث باسم المنتج أو الرقم..."
                    className="w-full h-10 pr-10 pl-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm"
                  />
                </div>
                <select
                  value={productCatFilter}
                  onChange={(e) => setProductCatFilter(e.target.value)}
                  className="h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm"
                >
                  <option value="all">جميع الأقسام</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-right">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-3 px-4 font-semibold">المنتج</th>
                        <th className="py-3 px-4 font-semibold">القسم</th>
                        <th className="py-3 px-4 font-semibold">السعر والخصم</th>
                        <th className="py-3 px-4 font-semibold">المخزون</th>
                        <th className="py-3 px-4 font-semibold">تمييز سريع</th>
                        <th className="py-3 px-4 font-semibold">الظهور</th>
                        <th className="py-3 px-4 font-semibold">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredProducts.map((p) => {
                        const discount =
                          p.old_price && p.old_price > p.price
                            ? Math.round(((p.old_price - p.price) / p.old_price) * 100)
                            : 0;
                        return (
                          <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <SmartImage src={p.image_url} alt={p.name} className="w-11 h-11 rounded-lg object-cover bg-slate-100 shrink-0" />
                                <div className="min-w-0">
                                  <div className="font-semibold truncate max-w-[240px]">{p.name}</div>
                                  <div className="text-[11px] font-mono text-slate-400">#{p.id}</div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">{p.category}</td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-mono font-bold tabular-nums">{formatPrice(p.price)}</div>
                              {discount > 0 && (
                                <div className="text-[11px] font-mono text-rose-600 flex items-center gap-1">
                                  <span className="line-through text-slate-400">{formatPrice(p.old_price || 0)}</span>
                                  <span>-{discount}%</span>
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                              <span className={p.stock <= 0 ? 'text-rose-600 font-bold' : p.stock <= 10 ? 'text-amber-600 font-bold' : ''}>
                                {p.stock}
                              </span>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleToggleProductField(p, 'is_exclusive')}
                                  className={`h-7 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 border cursor-pointer ${
                                    p.is_exclusive ? 'bg-blue-700 text-white border-blue-700' : 'border-slate-200 dark:border-slate-700 text-slate-400'
                                  }`}
                                >
                                  <Sparkles className="w-3 h-3" />
                                  حصري
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleProductField(p, 'is_best_seller')}
                                  className={`h-7 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 border cursor-pointer ${
                                    p.is_best_seller ? 'bg-amber-600 text-white border-amber-600' : 'border-slate-200 dark:border-slate-700 text-slate-400'
                                  }`}
                                >
                                  <Flame className="w-3 h-3" />
                                  مبيعاً
                                </button>
                              </div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleToggleProductField(p, 'is_active')}
                                className={`inline-flex items-center gap-1 text-xs font-semibold cursor-pointer ${
                                  p.is_active !== false ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                                }`}
                              >
                                {p.is_active !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                {p.is_active !== false ? 'ظاهر' : 'مخفي'}
                              </button>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsNewProduct(false);
                                    setEditingProduct(p);
                                  }}
                                  className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteProduct(p)}
                                  className="w-8 h-8 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 6. CATEGORIES & SUBCATEGORIES */}
          {section === 'categories' && (
            <div className="space-y-6 animate-fade-in">
              <form
                onSubmit={handleAddCategory}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-3"
              >
                <h2 className="font-display font-bold text-sm">إضافة قسم رئيسي جديد</h2>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input type="text" required value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="اسم القسم الجديد..." className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <input type="url" value={newCatImg} onChange={(e) => setNewCatImg(e.target.value)} placeholder="رابط صورة القسم (اختياري)" className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <button type="submit" className="h-10 px-5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer shrink-0">إضافة قسم</button>
                </div>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {categories.map((cat) => {
                  const subCount = subcategories.filter((s) => s.parent === cat.name).length;
                  const prodCount = products.filter((p) => p.category === cat.name).length;
                  const isHidden = hiddenCategories.includes(cat.name);
                  return (
                    <div key={cat.id} className={`p-4 rounded-2xl bg-white dark:bg-slate-900 border shadow-sm flex items-center gap-3.5 ${isHidden ? 'border-dashed border-slate-300 opacity-65' : 'border-slate-200/90 dark:border-slate-800'}`}>
                      <SmartImage src={cat.image_url} alt={cat.name} className="w-14 h-14 rounded-xl object-cover bg-slate-100 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display font-bold text-sm truncate">{cat.name}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">{prodCount} منتج · {subCount} فرعي</p>
                      </div>
                      <button type="button" onClick={() => handleToggleCategoryHidden(cat.name)} className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer ${isHidden ? 'bg-slate-100 dark:bg-slate-800 text-slate-500' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'}`}>
                        {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        {isHidden ? 'مخفي' : 'ظاهر'}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4">
                <h2 className="font-display font-bold text-base inline-flex items-center gap-2">
                  <FolderTree className="w-4 h-4 text-blue-700" />
                  إدارة الأقسام الفرعية ({subcategories.length})
                </h2>
                <form onSubmit={handleAddSubcategory} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <select value={newSubParent} onChange={(e) => setNewSubParent(e.target.value)} className="sm:col-span-4 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm">
                    {categories.map((c) => <option key={c.id} value={c.name}>تابع لـ: {c.name}</option>)}
                  </select>
                  <input type="text" required value={newSubName} onChange={(e) => setNewSubName(e.target.value)} placeholder="اسم القسم الفرعي..." className="sm:col-span-6 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <button type="submit" className="sm:col-span-2 h-10 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer">إضافة فرعي</button>
                </form>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {subcategories.map((sub) => (
                    <div key={sub.id} className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{sub.name}</div>
                        <div className="text-[11px] text-slate-500 truncate">{sub.parent}</div>
                      </div>
                      <button type="button" onClick={() => handleDeleteSubcategory(sub.id)} className="w-7 h-7 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 7. CURATED */}
          {section === 'curated' && (
            <div className="space-y-5 animate-fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { key: 'exclusive' as keyof StripVisibility, title: 'إظهار شريط المنتجات الحصرية', count: `${exclusiveCount} منتج` },
                  { key: 'best' as keyof StripVisibility, title: 'إظهار شريط الأكثر مبيعاً', count: `${bestSellerCount} منتج` },
                ].map((item) => {
                  const active = stripVisibility[item.key] !== false;
                  return (
                    <button key={item.key} type="button" onClick={() => handleToggleStrip(item.key)} className={`p-5 rounded-2xl border flex items-center justify-between text-right cursor-pointer ${active ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500'}`}>
                      <div>
                        <div className="font-display font-bold text-sm">{item.title}</div>
                        <div className="text-xs opacity-75 mt-0.5">{item.count}</div>
                      </div>
                      {active ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input type="search" value={curatedSearch} onChange={(e) => setCuratedSearch(e.target.value)} placeholder="ابحث لتمييز منتج..." className="w-full h-10 pr-10 pl-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm" />
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {[
                    { id: 'all', label: 'الكل' },
                    { id: 'exclusive', label: `حصري (${exclusiveCount})` },
                    { id: 'best_seller', label: `الأكثر مبيعاً (${bestSellerCount})` },
                    { id: 'discounted', label: `بخصم (${discountedCount})` },
                  ].map((tab) => (
                    <button key={tab.id} type="button" onClick={() => setCuratedFilter(tab.id as typeof curatedFilter)} className={`h-10 px-3.5 rounded-xl text-xs font-semibold cursor-pointer ${curatedFilter === tab.id ? 'bg-slate-900 text-white dark:bg-blue-600' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600'}`}>
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredCurated.map((p) => (
                  <div key={p.id} className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex items-center gap-3.5">
                    <SmartImage src={p.image_url} alt={p.name} className="w-14 h-14 rounded-xl object-cover bg-slate-100 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-sm truncate">{p.name}</div>
                      <div className="text-xs font-mono text-slate-500 flex items-center gap-2 mt-0.5">
                        <span>{formatPrice(p.price)}</span>
                        {p.old_price && p.old_price > p.price && (
                          <span className="text-rose-600 inline-flex items-center gap-0.5"><Percent className="w-3 h-3" />{Math.round(((p.old_price - p.price) / p.old_price) * 100)}%</span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5 shrink-0">
                      <button type="button" onClick={() => handleToggleProductField(p, 'is_exclusive')} className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${p.is_exclusive ? 'bg-blue-700 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                        {p.is_exclusive ? 'حصري ✓' : 'تعيين حصري'}
                      </button>
                      <button type="button" onClick={() => handleToggleProductField(p, 'is_best_seller')} className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${p.is_best_seller ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                        {p.is_best_seller ? 'مبيعاً ✓' : 'أكثر مبيعاً'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. APPEARANCE: HERO, STRIPS, BILLBOARD ADS & VIDEOS */}
          {section === 'appearance' && (
            <div className="space-y-6 animate-fade-in">
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display font-bold text-base">صورة البانر الرئيسي (Hero Image)</h2>
                    <p className="text-xs text-slate-500 mt-0.5">تظهر في أعلى الرئيسية لوضع المتجر ووضع المعرض.</p>
                  </div>
                  {heroImage && (
                    <button type="button" onClick={handleResetHeroImage} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                      <RotateCcw className="w-3.5 h-3.5" /> إعادة الافتراضي
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  <div className="lg:col-span-5 aspect-[16/9] rounded-xl overflow-hidden bg-slate-100 border border-slate-200 dark:border-slate-700">
                    {heroUrlDraft.trim() ? <SmartImage src={heroUrlDraft.trim()} alt="معاينة البانر" className="w-full h-full object-cover" /> : <img src={heroTechImg} alt="الافتراضي" className="w-full h-full object-cover" />}
                  </div>
                  <form onSubmit={handleSaveHeroImage} className="lg:col-span-7 space-y-3">
                    <input type="url" dir="ltr" value={heroUrlDraft} onChange={(e) => setHeroUrlDraft(e.target.value)} placeholder="رابط الصورة (https://...)" className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-right" />
                    <button type="submit" className="h-10 px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"><Check className="w-4 h-4" /> حفظ البانر</button>
                  </form>
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4">
                <h2 className="font-display font-bold text-base">إظهار وإخفاء أشرطة الرئيسية</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {([
                    { key: 'hero', label: 'البانر الرئيسي' },
                    { key: 'ads', label: 'شاشة الإعلانات' },
                    { key: 'categories', label: 'شريط الأقسام' },
                    { key: 'exclvideos', label: 'الفيديوهات الحصرية' },
                    { key: 'exclusive', label: 'فلتر الحصرية' },
                    { key: 'best', label: 'فلتر الأكثر مبيعاً' },
                  ] as { key: keyof StripVisibility; label: string }[]).map((item) => {
                    const active = stripVisibility[item.key] !== false;
                    return (
                      <button key={item.key} type="button" onClick={() => handleToggleStrip(item.key)} className={`px-4 py-3 rounded-xl border flex items-center justify-between text-xs font-semibold cursor-pointer ${active ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'}`}>
                        <span>{item.label}</span>
                        {active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4">
                <h2 className="font-display font-bold text-base">إدارة شاشة الإعلانات ({ads.length})</h2>
                <form onSubmit={handleAddAd} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <input type="url" required value={newAdUrl} onChange={(e) => setNewAdUrl(e.target.value)} placeholder="رابط صورة الإعلان..." className="sm:col-span-5 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <input type="text" value={newAdTitle} onChange={(e) => setNewAdTitle(e.target.value)} placeholder="العنوان" className="sm:col-span-3 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <input type="url" value={newAdLink} onChange={(e) => setNewAdLink(e.target.value)} placeholder="رابط الفتح" className="sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <button type="submit" className="sm:col-span-2 h-10 rounded-xl bg-blue-700 text-white text-xs font-semibold cursor-pointer">إضافة إعلان</button>
                </form>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {ads.map((ad) => (
                    <div key={ad.id} className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                      <SmartImage src={ad.url} alt={ad.title || 'إعلان'} className="w-full h-36 object-cover" />
                      <div className="p-3 flex items-center justify-between gap-2">
                        <span className="text-xs font-medium truncate">{ad.title || 'إعلان'}</span>
                        <button type="button" onClick={() => handleDeleteAd(ad.id)} className="w-8 h-8 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4">
                <h2 className="font-display font-bold text-base inline-flex items-center gap-2"><Play className="w-4 h-4 text-blue-700" /> الفيديوهات الحصرية ({videos.length})</h2>
                <form onSubmit={handleAddVideo} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <input type="url" required value={newVidUrl} onChange={(e) => setNewVidUrl(e.target.value)} placeholder="رابط فيديو MP4..." className="sm:col-span-6 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <input type="text" value={newVidTitle} onChange={(e) => setNewVidTitle(e.target.value)} placeholder="عنوان الفيديو" className="sm:col-span-4 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <button type="submit" className="sm:col-span-2 h-10 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer">إضافة فيديو</button>
                </form>
                <div className="space-y-2">
                  {videos.map((v) => (
                    <div key={v.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0"><div className="font-semibold truncate">{v.title || 'فيديو حصري'}</div><div className="text-[11px] font-mono text-slate-400 truncate max-w-md">{v.url}</div></div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button type="button" onClick={() => handleToggleVideoHidden(v.id)} className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${v.hidden ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-700'}`}>{v.hidden ? 'مخفي' : 'ظاهر'}</button>
                        <button type="button" onClick={() => handleDeleteVideo(v.id)} className="w-8 h-8 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 9. SERVICES, WI-FI POSTERS/TYPES, TELECOM PACKAGES & WALLET LOCKS */}
          {section === 'services_wifi' && (
            <div className="space-y-6 animate-fade-in">
              {/* Global Services & Wi-Fi Visibility Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button type="button" onClick={handleToggleServicesVisible} className={`p-5 rounded-2xl border flex items-center justify-between cursor-pointer ${servicesVisible ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600' : 'bg-white dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-800'}`}>
                  <div className="text-right"><div className="font-display font-bold text-sm">قسم الخدمات الإلكترونية</div><div className="text-xs opacity-75">{servicesVisible ? 'ظاهر للعملاء' : 'مخفي مؤقتاً'}</div></div>
                  {servicesVisible ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                </button>
                <button type="button" onClick={handleToggleWifiVisible} className={`p-5 rounded-2xl border flex items-center justify-between cursor-pointer ${wifiConfig.visible ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-800'}`}>
                  <div className="text-right"><div className="font-display font-bold text-sm">قسم كروت الواي فاي (مينا نت)</div><div className="text-xs opacity-75">{wifiConfig.visible ? 'ظاهر للعملاء' : 'مخفي مؤقتاً'}</div></div>
                  {wifiConfig.visible ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                </button>
              </div>

              {/* Wallet Withdraw Locks */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4">
                <h2 className="font-display font-bold text-base">قفل وفتح المحافظ الإلكترونية</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {([
                    { key: 'builtin_vfcash', label: 'فودافون كاش' },
                    { key: 'builtin_wepay', label: 'وي باي (WE Pay)' },
                    { key: 'builtin_instapay', label: 'إنستاباي (InstaPay)' },
                  ] as { key: keyof WalletWithdrawLocks; label: string }[]).map((w) => {
                    const locked = walletWithdrawLocks[w.key];
                    return (
                      <button key={w.key} type="button" onClick={() => handleToggleWalletLock(w.key)} className={`p-4 rounded-xl border flex items-center justify-between cursor-pointer ${locked ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/30 dark:border-rose-800 dark:text-rose-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300'}`}>
                        <span className="font-display font-semibold text-sm">{w.label}</span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold">{locked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}{locked ? 'موقوفة' : 'متاحة'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Wi-Fi Posters & Types */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-5">
                <h2 className="font-display font-bold text-base">بوسترات وأنواع كروت الواي فاي — مينا نت ({wifiConfig.types.length})</h2>
                <form onSubmit={handleAddWifiPoster} className="flex flex-col sm:flex-row gap-3">
                  <input type="url" required value={newWifiPosterUrl} onChange={(e) => setNewWifiPosterUrl(e.target.value)} placeholder="رابط صورة بوستر الواي فاي..." className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <button type="submit" className="h-10 px-5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer">إضافة بوستر</button>
                </form>
                {wifiConfig.images.length > 0 && (
                  <div className="flex gap-3 overflow-x-auto pb-1">
                    {wifiConfig.images.map((img) => (
                      <div key={img.id} className="relative w-32 h-20 rounded-xl overflow-hidden border border-slate-200 shrink-0">
                        <SmartImage src={img.image_url} alt="بوستر واي فاي" className="w-full h-full object-cover" />
                        <button type="button" onClick={() => handleDeleteWifiPoster(img.id)} className="absolute top-1 left-1 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"><X className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleAddWifiType} className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <input type="text" required value={newWifiName} onChange={(e) => setNewWifiName(e.target.value)} placeholder="اسم الكارت..." className="sm:col-span-3 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <input type="number" value={newWifiPrice} onChange={(e) => setNewWifiPrice(e.target.value)} placeholder="السعر" className="sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono" />
                  <input type="url" value={newWifiImg} onChange={(e) => setNewWifiImg(e.target.value)} placeholder="رابط صورة الكارت" className="sm:col-span-3 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <input type="text" value={newWifiDesc} onChange={(e) => setNewWifiDesc(e.target.value)} placeholder="وصف مختصر" className="sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <button type="submit" className="sm:col-span-2 h-10 rounded-xl bg-blue-700 text-white text-xs font-semibold cursor-pointer">إضافة كارت</button>
                </form>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {wifiConfig.types.map((card) => (
                    <div key={card.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex items-center gap-3">
                      <SmartImage src={card.image_url || wifiConfig.images[0]?.image_url} alt={card.name} className="w-12 h-12 rounded-lg object-cover shrink-0 bg-slate-200" />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-sm truncate">{card.name}</div>
                        <div className="text-xs font-mono text-blue-700 dark:text-blue-400">{card.price ? formatPrice(Number(card.price)) : 'حسب الطلب'}</div>
                      </div>
                      <button type="button" onClick={() => handleDeleteWifiType(card.id)} className="w-8 h-8 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Telecom Packages Manager */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4">
                <h2 className="font-display font-bold text-base">باقات شبكات المحمول ({telecomPackages.length})</h2>
                <form onSubmit={handleAddTelecomPackage} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <select value={newPkgNetwork} onChange={(e) => setNewPkgNetwork(e.target.value)} className="sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm">
                    <option value="فودافون">فودافون</option>
                    <option value="أورنج">أورنج</option>
                    <option value="إي آند">إي آند</option>
                    <option value="وي">وي (WE)</option>
                  </select>
                  <input type="text" required value={newPkgName} onChange={(e) => setNewPkgName(e.target.value)} placeholder="اسم الباقة" className="sm:col-span-3 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <input type="text" value={newPkgPrice} onChange={(e) => setNewPkgPrice(e.target.value)} placeholder="السعر" className="sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <input type="text" value={newPkgDetails} onChange={(e) => setNewPkgDetails(e.target.value)} placeholder="تفاصيل" className="sm:col-span-3 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <button type="submit" className="sm:col-span-2 h-10 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer">إضافة باقة</button>
                </form>
                <div className="space-y-2">
                  {telecomPackages.map((pkg, idx) => (
                    <div key={pkg.id || idx} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <span className="font-bold">{pkg.network}: {pkg.name || pkg.title}</span>
                        {pkg.price && <span className="text-xs font-mono text-blue-600 mr-2">{pkg.price} ج.م</span>}
                        {pkg.details && <div className="text-xs text-slate-500">{pkg.details}</div>}
                      </div>
                      <button type="button" onClick={() => handleDeleteTelecomPackage(idx)} className="w-8 h-8 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Custom Services */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4">
                <h2 className="font-display font-bold text-base">الخدمات الإضافية المخصصة ({customServices.length})</h2>
                <form onSubmit={handleAddCustomService} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <input type="text" required value={newSvcTitle} onChange={(e) => setNewSvcTitle(e.target.value)} placeholder="اسم الخدمة" className="sm:col-span-4 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <input type="text" value={newSvcPrice} onChange={(e) => setNewSvcPrice(e.target.value)} placeholder="السعر" className="sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <input type="text" value={newSvcDesc} onChange={(e) => setNewSvcDesc(e.target.value)} placeholder="التفاصيل" className="sm:col-span-4 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <button type="submit" className="sm:col-span-2 h-10 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer">إضافة خدمة</button>
                </form>
                <div className="space-y-2">
                  {customServices.map((s) => (
                    <div key={s.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0"><div className="font-semibold">{s.title || s.name}</div>{s.description && <div className="text-xs text-slate-500">{s.description}</div>}</div>
                      <button type="button" onClick={() => handleDeleteCustomService(s.id)} className="w-8 h-8 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 10. BROADCASTS */}
          {section === 'broadcasts' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 animate-fade-in">
              <div className="xl:col-span-7 space-y-6">
                <form onSubmit={handleAddBroadcast} className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-3">
                  <h2 className="font-display font-bold text-base">إرسال إشعار جماعي لكل الزوار</h2>
                  <input type="text" value={newBroadcastTitle} onChange={(e) => setNewBroadcastTitle(e.target.value)} placeholder="عنوان الإشعار" className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <textarea rows={4} required value={newBroadcastBody} onChange={(e) => setNewBroadcastBody(e.target.value)} placeholder="نص الرسالة..." className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                  <button type="submit" className="h-10 px-6 rounded-xl bg-blue-700 text-white text-xs font-semibold cursor-pointer">نشر الإشعار الآن</button>
                </form>
                <div className="space-y-3">
                  {broadcasts.map((bc, idx) => (
                    <div key={bc.uid || bc.id || idx} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm flex items-start justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <div className="font-display font-bold text-sm">{bc.title || 'إشعار عام'}</div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line">{bc.body}</p>
                        {bc.created_at && <div className="text-[11px] font-mono text-slate-400">{formatDateAr(bc.created_at)}</div>}
                      </div>
                      <button type="button" onClick={() => handleDeleteBroadcast(idx)} className="w-8 h-8 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  ))}
                </div>
              </div>
              <div className="xl:col-span-5">
                <div className="sticky top-24 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-500"><Bell className="w-4 h-4 text-blue-600" /> معاينة الإشعار على الهاتف</div>
                  <div className="mx-auto max-w-[300px] rounded-[28px] border-[6px] border-slate-900 bg-gradient-to-b from-slate-900 to-slate-800 p-4 shadow-xl text-white">
                    <div className="w-16 h-1.5 bg-slate-700 rounded-full mx-auto mb-5" />
                    <div className="rounded-2xl bg-white/95 text-slate-900 p-3.5 shadow-lg space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="inline-flex items-center gap-1.5 font-bold"><img src="./logo.webp" alt="" className="w-4 h-4 rounded-full object-cover" /> نسر البرية</span>
                        <span className="text-slate-400">الآن</span>
                      </div>
                      <div className="font-display font-bold text-xs">{newBroadcastTitle.trim() || 'إشعار جديد من المتجر'}</div>
                      <p className="text-[11px] leading-relaxed text-slate-600 whitespace-pre-line">{newBroadcastBody.trim() || 'سيظهر نص الإشعار هنا.'}</p>
                    </div>
                    <div className="h-24" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 11. APP DOWNLOAD & QR SETTINGS */}
          {section === 'app_settings' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 animate-fade-in">
              <form onSubmit={handleSaveAppSettings} className="xl:col-span-7 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-5">
                <h2 className="font-display font-bold text-base">إعدادات تحميل تطبيق الهاتف والتحديثات</h2>
                <div>
                  <label className="block text-xs font-semibold mb-2">وضع نافذة تحميل التطبيق للزوار</label>
                  <div className="grid grid-cols-2 gap-3">
                    {([
                      { id: 'optional', label: 'اختياري (يمكن التخطي)' },
                      { id: 'mandatory', label: 'إجباري للزوار' },
                    ] as const).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setAppSettings((s) => ({ ...s, promptMode: m.id }))}
                        className={`h-11 rounded-xl border text-xs font-bold cursor-pointer ${
                          appSettings.promptMode === m.id
                            ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">الرابط الذي يفتحه رمز QR</label>
                  <input type="url" dir="ltr" value={appSettings.qrTargetUrl} onChange={(e) => setAppSettings((s) => ({ ...s, qrTargetUrl: e.target.value }))} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-right" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">رابط التحميل المباشر (APK / Google Play)</label>
                  <input type="url" dir="ltr" value={appSettings.directUrl} onChange={(e) => setAppSettings((s) => ({ ...s, directUrl: e.target.value }))} placeholder="اختياري..." className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-right" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">إصدار التطبيق الحالي (app_release_v1)</label>
                  <input type="text" dir="ltr" value={appSettings.releaseVersion} onChange={(e) => setAppSettings((s) => ({ ...s, releaseVersion: e.target.value }))} placeholder="مثلاً: 2.4.0" className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-right" />
                </div>
                <button type="submit" disabled={savingAppSettings} className="h-11 px-6 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer">
                  {savingAppSettings ? 'جاري الحفظ...' : 'حفظ إعدادات التطبيق'}
                </button>
              </form>

              <div className="xl:col-span-5 p-6 rounded-2xl bg-gradient-to-l from-slate-950 to-blue-950 text-white shadow-sm space-y-5 h-fit">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center"><Smartphone className="w-6 h-6 text-emerald-300" /></div>
                  <div>
                    <h3 className="font-display font-bold text-base">رمز QR المباشر للتطبيق</h3>
                    <p className="text-xs text-slate-300">يتحدث تلقائياً فور تعديل رابط QR</p>
                  </div>
                </div>
                <div className="bg-white p-3 rounded-2xl w-fit mx-auto">
                  <img src={qrImgUrl} alt="رمز QR لتحميل التطبيق" className="w-48 h-48 rounded-lg" />
                </div>
                <a href={appSettings.qrTargetUrl} target="_blank" rel="noopener noreferrer" className="w-full h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2">
                  فتح رابط التطبيق
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>
          )}

          {/* 12. SHIPPING & PAYMENTS */}
          {section === 'shipping' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 animate-fade-in">
              <div className="xl:col-span-7 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4">
                <h2 className="font-display font-bold text-base">أسعار الشحن حسب المحافظة</h2>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[580px] overflow-y-auto pl-1">
                  {shippingRates.map((rate) => (
                    <div key={rate.city} className="py-2.5 flex items-center justify-between gap-3">
                      <span className="text-sm font-medium">{rate.city}</span>
                      <div className="flex items-center gap-2">
                        <input type="number" dir="ltr" value={editingShipping[rate.city] ?? rate.cost} onChange={(e) => setEditingShipping((prev) => ({ ...prev, [rate.city]: Number(e.target.value) }))} className="w-24 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-center" />
                        <button type="button" onClick={() => handleSaveShippingRate(rate.city)} className="h-8 px-3 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer">حفظ</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="xl:col-span-5 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4 h-fit">
                <h2 className="font-display font-bold text-base inline-flex items-center gap-2"><CreditCard className="w-4 h-4 text-blue-700" /> تعديل وسائل الدفع</h2>
                <div className="space-y-4">
                  {paymentSettings.map((pm) => {
                    const draft = editingPayments[pm.method] || pm;
                    const enabled = draft.is_enabled !== false;
                    return (
                      <div key={pm.method} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-display font-bold text-sm">{PAYMENT_LABELS[pm.method] || pm.method}</span>
                          <button type="button" onClick={() => setEditingPayments((prev) => ({ ...prev, [pm.method]: { ...draft, is_enabled: !enabled } }))} className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>{enabled ? 'مفعّل' : 'متوقف'}</button>
                        </div>
                        <input type="text" value={draft.beneficiary_name || ''} onChange={(e) => setEditingPayments((prev) => ({ ...prev, [pm.method]: { ...draft, beneficiary_name: e.target.value } }))} placeholder="اسم المستفيد" className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                        <input type="text" dir="ltr" value={draft.account_number || ''} onChange={(e) => setEditingPayments((prev) => ({ ...prev, [pm.method]: { ...draft, account_number: e.target.value } }))} placeholder="رقم المحفظة / الحساب" className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-right" />
                        <button type="button" disabled={savingMethod === pm.method} onClick={() => handleSavePaymentSetting(pm.method)} className="w-full h-9 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer">{savingMethod === pm.method ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 13. DATABASES FAILOVER */}
          {section === 'databases' && (
            <div className="space-y-5 animate-fade-in">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-600 dark:text-slate-400">عنقود قواعد بيانات Supabase الرباعي مع فحص مباشر لزمن الاستجابة</p>
                <button type="button" disabled={probingDbs} onClick={runDbProbes} className="h-9 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <RefreshCw className={`w-3.5 h-3.5 ${probingDbs ? 'animate-spin' : ''}`} /> فحص الآن
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dbProbes.map((db) => {
                  const isActive = db.id === activeDbId;
                  return (
                    <div key={db.id} className={`p-5 rounded-2xl border bg-white dark:bg-slate-900 shadow-sm space-y-3 ${isActive ? 'border-blue-700' : 'border-slate-200 dark:border-slate-800'}`}>
                      <div className="flex items-center justify-between">
                        <span className="font-display font-bold text-base">{db.label}</span>
                        <span className={`text-xs font-semibold ${db.status === 'online' ? 'text-emerald-600' : db.status === 'degraded' ? 'text-amber-600' : 'text-rose-600'}`}>
                          {db.status === 'online' ? 'متصل' : db.status === 'degraded' ? 'بطيء' : 'غير متصل'}
                        </span>
                      </div>
                      <div className="text-xs font-mono text-slate-500 truncate">{db.url}</div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-xs font-mono text-slate-500 tabular-nums">{db.latencyMs != null ? `${db.latencyMs} ms` : '—'}</span>
                        {isActive ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700"><CheckCircle2 className="w-3.5 h-3.5" /> نشط حالياً</span> : <button type="button" onClick={() => handleSwitchProvider(db.id)} className="text-xs font-semibold hover:text-blue-700 cursor-pointer">تحويل للقاعدة</button>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ORDER DETAIL & PAYMENT VERIFICATION MODAL */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setSelectedOrder(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl max-h-[86vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-display font-bold text-base">تفاصيل الطلب #{selectedOrder.id}</h3>
              <button type="button" onClick={() => setSelectedOrder(null)} className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 overflow-y-auto space-y-5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-base">{selectedOrder.customer_name || 'عميل'}</div>
                  <div className="text-xs text-slate-500">{selectedOrder.city} · {selectedOrder.address}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{formatCairoDateTimeAr(selectedOrder.created_at)}</div>
                </div>
                <div className="font-mono font-bold text-xl text-blue-700 dark:text-blue-400">{formatPrice(selectedOrder.total)}</div>
              </div>

              {selectedOrder.phone && (
                <div className="flex flex-wrap gap-2">
                  <a href={`tel:${selectedOrder.phone.replace(/[^\d+]/g, '')}`} className="h-9 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> اتصال بالعميل</a>
                  <a href={buildWhatsAppUrl(`مرحباً ${selectedOrder.customer_name || ''}، بخصوص طلبك رقم #${selectedOrder.id} من نسر البرية`)} target="_blank" rel="noopener noreferrer" className="h-9 px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"><MessageCircle className="w-3.5 h-3.5" /> واتساب العميل</a>
                </div>
              )}

              <div className="space-y-2">
                <h4 className="font-display font-bold text-xs text-slate-500">المنتجات داخل الطلب</h4>
                {loadingSelectedItems ? (
                  <p className="text-xs text-slate-400">جاري جلب المنتجات...</p>
                ) : selectedOrderItems.length === 0 ? (
                  <p className="text-xs text-slate-500">لا توجد تفاصيل عناصر مسجلة.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    {selectedOrderItems.map((it, i) => (
                      <div key={it.id || i} className="px-4 py-2.5 flex items-center justify-between text-xs">
                        <span className="font-semibold">{it.product_name || `منتج #${it.product_id}`}</span>
                        <span className="font-mono">× {it.quantity}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {selectedOrder.notes && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs whitespace-pre-line">{selectedOrder.notes}</div>
              )}

              {/* Payment Verification Controls (Exact Legacy RPCs) */}
              {selectedOrder.payment_method && selectedOrder.payment_method !== 'cod' && (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-800/40">
                  <div className="text-xs font-bold">التحقق من التحويل الإلكتروني ({selectedOrder.transaction_ref || 'بدون رقم مرجعي'})</div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => handleVerifyPayment(selectedOrder.id)} className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                      <FileCheck2 className="w-4 h-4" /> اعتماد الدفع وتأكيد الطلب
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input type="text" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="سبب الرفض إن وجد..." className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                    <button type="button" onClick={() => handleRejectPayment(selectedOrder.id)} className="h-9 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                      <FileX2 className="w-3.5 h-3.5" /> رفض الإيصال
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT PRODUCT MODAL */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm" onClick={(e) => { if (e.target === e.currentTarget) setEditingProduct(null); }}>
          <form onSubmit={handleSaveProduct} className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-display font-bold text-base">{isNewProduct ? 'إضافة منتج جديد' : `تعديل منتج #${editingProduct.id}`}</h3>
              <button type="button" onClick={() => setEditingProduct(null)} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div><label className="block text-xs font-semibold mb-1">اسم المنتج</label><input type="text" required value={editingProduct.name || ''} onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" /></div>
              <div className="grid grid-cols-3 gap-3">
                <div><label className="block text-xs font-semibold mb-1">السعر (ج.م)</label><input type="number" step="0.01" required value={editingProduct.price ?? 0} onChange={(e) => setEditingProduct({ ...editingProduct, price: Number(e.target.value) })} className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono" /></div>
                <div><label className="block text-xs font-semibold mb-1">قبل الخصم</label><input type="number" step="0.01" value={editingProduct.old_price ?? ''} placeholder="اختياري" onChange={(e) => setEditingProduct({ ...editingProduct, old_price: e.target.value === '' ? null : Number(e.target.value) })} className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono" /></div>
                <div><label className="block text-xs font-semibold mb-1">المخزون</label><input type="number" required value={editingProduct.stock ?? 0} onChange={(e) => setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })} className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono" /></div>
              </div>
              <div className="flex flex-wrap gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <input type="checkbox" checked={Boolean(editingProduct.is_exclusive)} onChange={(e) => setEditingProduct({ ...editingProduct, is_exclusive: e.target.checked })} />
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" /> منتج حصري
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <input type="checkbox" checked={Boolean(editingProduct.is_best_seller)} onChange={(e) => setEditingProduct({ ...editingProduct, is_best_seller: e.target.checked })} />
                  <Flame className="w-3.5 h-3.5 text-amber-600" /> الأكثر مبيعاً
                </label>
              </div>
              <div><label className="block text-xs font-semibold mb-1">القسم</label><select value={editingProduct.category || ''} onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm">{categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}<option value="منوعات">منوعات</option></select></div>
              <div><label className="block text-xs font-semibold mb-1">رابط الصورة</label><input type="url" value={editingProduct.image_url || ''} onChange={(e) => setEditingProduct({ ...editingProduct, image_url: e.target.value })} placeholder="https://..." className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" /></div>
              <div><label className="block text-xs font-semibold mb-1">وصف المنتج</label><textarea rows={3} value={editingProduct.description || ''} onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })} className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" /></div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2.5 bg-slate-50/70 dark:bg-slate-950/50">
              <button type="button" onClick={() => setEditingProduct(null)} className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">إلغاء</button>
              <button type="submit" disabled={savingProduct} className="h-10 px-5 rounded-xl bg-blue-700 text-white text-xs font-semibold cursor-pointer">{savingProduct ? 'جاري الحفظ...' : 'حفظ المنتج'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
