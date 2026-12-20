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
  AlertTriangle,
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
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import type {
  BillboardAd,
  BroadcastAnnouncement,
  Category,
  CustomServiceItem,
  DbProviderInfo,
  ExclusiveVideo,
  Order,
  PaymentSetting,
  Product,
  ShippingRate,
  StoreDisplayMode,
  StripVisibility,
  SubCategory,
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
import { fetchAllOrdersAdmin, upsertSiteSetting } from '../lib/storeData';
import { SmartImage } from '../components/SmartImage';

interface AdminPageProps {
  products: Product[];
  categories: Category[];
  subcategories: SubCategory[];
  hiddenCategories: string[];
  shippingRates: ShippingRate[];
  paymentSettings: PaymentSetting[];
  displayMode: StoreDisplayMode;
  stripVisibility: StripVisibility;
  ads: BillboardAd[];
  videos: ExclusiveVideo[];
  wifiConfig: WifiConfig;
  customServices: CustomServiceItem[];
  walletWithdrawLocks: WalletWithdrawLocks;
  broadcasts: BroadcastAnnouncement[];
  localOrders: Order[];
  userRole: 'owner' | 'customer' | 'guest';
  activeDbId: string;
  onProductsChange: (next: Product[]) => void;
  onCategoriesChange: (next: Category[]) => void;
  onShippingChange: (next: ShippingRate[]) => void;
  onDisplayModeChange: (next: StoreDisplayMode) => void;
  onStripVisibilityChange: (next: StripVisibility) => void;
  onAdsChange: (next: BillboardAd[]) => void;
  onVideosChange: (next: ExclusiveVideo[]) => void;
  onWifiConfigChange: (next: WifiConfig) => void;
  onCustomServicesChange: (next: CustomServiceItem[]) => void;
  onWalletLocksChange: (next: WalletWithdrawLocks) => void;
  onBroadcastsChange: (next: BroadcastAnnouncement[]) => void;
  onRefreshStore: () => Promise<void>;
  onRequestAuth: () => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

type AdminSection =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'appearance'
  | 'services_wifi'
  | 'broadcasts'
  | 'shipping'
  | 'databases';

const CHART_COLORS = ['#1d4ed8', '#0284c7', '#059669', '#d97706', '#e11d48'];

export const AdminPage: React.FC<AdminPageProps> = ({
  products,
  categories,
  subcategories,
  hiddenCategories,
  shippingRates,
  paymentSettings,
  displayMode,
  stripVisibility,
  ads,
  videos,
  wifiConfig,
  customServices,
  walletWithdrawLocks,
  broadcasts,
  localOrders,
  userRole,
  activeDbId,
  onProductsChange,
  onCategoriesChange,
  onShippingChange,
  onDisplayModeChange,
  onStripVisibilityChange,
  onAdsChange,
  onVideosChange,
  onWifiConfigChange,
  onCustomServicesChange,
  onWalletLocksChange,
  onBroadcastsChange,
  onRefreshStore,
  onRequestAuth,
  onToast,
}) => {
  const [section, setSection] = useState<AdminSection>('overview');
  const [productSearch, setProductSearch] = useState('');
  const [productCatFilter, setProductCatFilter] = useState('all');
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  const [newCatName, setNewCatName] = useState('');
  const [newCatImg, setNewCatImg] = useState('');

  const [newAdUrl, setNewAdUrl] = useState('');
  const [newAdTitle, setNewAdTitle] = useState('');
  const [newAdLink, setNewAdLink] = useState('');

  const [newVidUrl, setNewVidUrl] = useState('');
  const [newVidTitle, setNewVidTitle] = useState('');

  const [newWifiName, setNewWifiName] = useState('');
  const [newWifiPrice, setNewWifiPrice] = useState('');
  const [newWifiImg, setNewWifiImg] = useState('');
  const [newWifiDesc, setNewWifiDesc] = useState('');

  const [newSvcTitle, setNewSvcTitle] = useState('');
  const [newSvcPrice, setNewSvcPrice] = useState('');
  const [newSvcDesc, setNewSvcDesc] = useState('');

  const [newBroadcastTitle, setNewBroadcastTitle] = useState('');
  const [newBroadcastBody, setNewBroadcastBody] = useState('');

  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');

  const [dbProbes, setDbProbes] = useState<DbProviderInfo[]>([]);
  const [probingDbs, setProbingDbs] = useState(false);

  const [editingShipping, setEditingShipping] = useState<Record<string, number>>({});

  useEffect(() => {
    const map: Record<string, number> = {};
    shippingRates.forEach((r) => {
      map[r.city] = r.cost;
    });
    setEditingShipping(map);
  }, [shippingRates]);

  useEffect(() => {
    if (section === 'orders' || section === 'overview') {
      setLoadingOrders(true);
      fetchAllOrdersAdmin()
        .then((rows) => {
          const merged = [...rows];
          localOrders.forEach((lo) => {
            if (!merged.some((r) => r.id === lo.id)) merged.unshift(lo);
          });
          setAdminOrders(merged);
        })
        .finally(() => setLoadingOrders(false));
    }
  }, [section, localOrders]);

  useEffect(() => {
    if (section === 'databases' && dbProbes.length === 0) {
      runDbProbes();
    }
  }, [section]);

  const runDbProbes = async () => {
    setProbingDbs(true);
    try {
      const results = await probeAllProviders();
      setDbProbes(results);
    } finally {
      setProbingDbs(false);
    }
  };

  // KPIs
  const totalProducts = products.length;
  const inventoryValue = useMemo(
    () => products.reduce((sum, p) => sum + p.price * Math.max(0, p.stock), 0),
    [products],
  );
  const lowStockProducts = useMemo(() => products.filter((p) => p.stock > 0 && p.stock <= 10), [products]);
  const outOfStockCount = useMemo(() => products.filter((p) => p.stock <= 0).length, [products]);
  const healthyStockCount = Math.max(0, totalProducts - lowStockProducts.length - outOfStockCount);

  // Charts Data
  const categoryStats = useMemo(() => {
    const map = new Map<string, { count: number; value: number }>();
    products.forEach((p) => {
      const cat = p.category || 'أخرى';
      const cur = map.get(cat) || { count: 0, value: 0 };
      map.set(cat, { count: cur.count + 1, value: cur.value + p.price * Math.max(0, p.stock) });
    });
    return Array.from(map.entries())
      .map(([name, stat]) => ({ name: name.length > 14 ? name.slice(0, 14) + '…' : name, count: stat.count, value: Math.round(stat.value) }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [products]);

  const stockHealthData = useMemo(
    () => [
      { name: 'مخزون ممتاز', value: healthyStockCount },
      { name: 'مخزون منخفض', value: lowStockProducts.length },
      { name: 'نفد المخزون', value: outOfStockCount },
    ].filter((d) => d.value > 0),
    [healthyStockCount, lowStockProducts.length, outOfStockCount],
  );

  // Filtered products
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

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return adminOrders;
    return adminOrders.filter((o) => o.status === orderStatusFilter);
  }, [adminOrders, orderStatusFilter]);

  // CRUD Handlers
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
          const mockItem: Product = { ...payload, id: Date.now() };
          onProductsChange([mockItem, ...products]);
          onToast('info', 'تمت الإضافة في وضع المعاينة (سجّل دخول المالك للحفظ على Supabase)');
        } else {
          onProductsChange([data as Product, ...products]);
          onToast('success', 'تم إضافة المنتج وحفظه في قاعدة البيانات');
        }
      } else if (editingProduct.id) {
        const { error } = await client.from('products').update(payload).eq('id', editingProduct.id);
        const updatedList = products.map((p) =>
          p.id === editingProduct.id ? { ...p, ...payload } : p,
        );
        onProductsChange(updatedList);
        if (error) {
          onToast('info', 'تم التعديل محلياً في المعاينة (يلزم صلاحية المالك للتحديث الدائم)');
        } else {
          onToast('success', 'تم تحديث بيانات المنتج بنجاح');
        }
      }
      setEditingProduct(null);
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleProductActive = async (prod: Product) => {
    const nextVal = !(prod.is_active !== false);
    const { error } = await getSupabaseClient()
      .from('products')
      .update({ is_active: nextVal })
      .eq('id', prod.id);
    onProductsChange(products.map((p) => (p.id === prod.id ? { ...p, is_active: nextVal } : p)));
    if (error) {
      onToast('info', 'تم تبديل الحالة محلياً في المعاينة');
    } else {
      onToast('success', nextVal ? 'تم إظهار المنتج في المتجر' : 'تم إخفاء المنتج من المتجر');
    }
  };

  const handleDeleteProduct = async (prod: Product) => {
    const { error } = await getSupabaseClient().from('products').delete().eq('id', prod.id);
    onProductsChange(products.filter((p) => p.id !== prod.id));
    if (error) {
      onToast('info', 'تم حذف المنتج من عرض المعاينة (يلزم صلاحية المالك للحذف النهائي)');
    } else {
      onToast('success', 'تم حذف المنتج بنجاح');
    }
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
      onCategoriesChange([...categories, { id: Date.now(), ...payload }]);
      onToast('info', 'تمت إضافة القسم في وضع المعاينة');
    } else {
      onCategoriesChange([...categories, data as Category]);
      onToast('success', 'تم إضافة القسم بنجاح');
    }
    setNewCatName('');
    setNewCatImg('');
  };

  const handleUpdateOrderStatus = async (orderId: number, status: string) => {
    const { error } = await getSupabaseClient()
      .from('orders')
      .update({ status })
      .eq('id', orderId);
    setAdminOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    if (error) {
      onToast('info', 'تم تحديث الحالة محلياً في المعاينة');
    } else {
      onToast('success', `تم تحديث حالة الطلب #${orderId}`);
    }
  };

  const handleSaveShippingRate = async (city: string) => {
    const cost = Number(editingShipping[city]) || 0;
    const { error } = await getSupabaseClient()
      .from('shipping_rates')
      .upsert({ city, cost }, { onConflict: 'city' });
    onShippingChange(shippingRates.map((r) => (r.city === city ? { ...r, cost } : r)));
    if (error) {
      onToast('info', `تم تحديث سعر شحن ${city} محلياً في المعاينة`);
    } else {
      onToast('success', `تم حفظ سعر شحن ${city} (${formatPrice(cost)})`);
    }
  };

  const handleSwitchProvider = async (id: string) => {
    setActiveProvider(id);
    onToast('info', `تم التحويل إلى قاعدة البيانات ${id.toUpperCase()} — جاري التحديث...`);
    await onRefreshStore();
    runDbProbes();
  };

  const persistSettingWithToast = async (key: string, value: string, successMsg: string) => {
    const { error } = await upsertSiteSetting(key, value);
    if (error) {
      onToast('info', `${successMsg} (في وضع المعاينة — يلزم دخول المالك للحفظ الدائم)`);
    } else {
      onToast('success', successMsg);
    }
  };

  const handleToggleDisplayMode = async (next: StoreDisplayMode) => {
    onDisplayModeChange(next);
    await persistSettingWithToast(
      'store_display_mode',
      next,
      next === 'exhibition' ? 'تم التبديل إلى وضع المعرض (واتساب)' : 'تم التبديل إلى وضع المتجر (سلة وشراء)',
    );
  };

  const handleToggleStrip = async (key: keyof StripVisibility) => {
    const next = { ...stripVisibility, [key]: !stripVisibility[key] };
    onStripVisibilityChange(next);
    await persistSettingWithToast('strip_visibility_v1', JSON.stringify(next), 'تم تحديث ظهور الأقسام في الرئيسية');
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
    await persistSettingWithToast('billboard_ads_v1', JSON.stringify(next), 'تمت إضافة الإعلان لشاشة العرض');
  };

  const handleDeleteAd = async (id: string) => {
    const next = ads.filter((a) => a.id !== id);
    onAdsChange(next);
    await persistSettingWithToast('billboard_ads_v1', JSON.stringify(next), 'تم حذف الإعلان');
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
    await persistSettingWithToast('excl_videos_v1', JSON.stringify(next), 'تمت إضافة الفيديو الحصري');
  };

  const handleToggleVideoHidden = async (id: number | string) => {
    const next = videos.map((v) => (v.id === id ? { ...v, hidden: !v.hidden } : v));
    onVideosChange(next);
    await persistSettingWithToast('excl_videos_v1', JSON.stringify(next), 'تم تحديث حالة الفيديو');
  };

  const handleDeleteVideo = async (id: number | string) => {
    const next = videos.filter((v) => v.id !== id);
    onVideosChange(next);
    await persistSettingWithToast('excl_videos_v1', JSON.stringify(next), 'تم حذف الفيديو');
  };

  const handleToggleWalletLock = async (key: keyof WalletWithdrawLocks) => {
    const next = { ...walletWithdrawLocks, [key]: !walletWithdrawLocks[key] };
    onWalletLocksChange(next);
    await persistSettingWithToast('wallet_withdraw_locks_v1', JSON.stringify(next), 'تم تحديث حالة قفل المحفظة');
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
    await persistSettingWithToast('wifi_v1', JSON.stringify(next), 'تمت إضافة نوع كارت الواي فاي');
  };

  const handleDeleteWifiType = async (id: number | string) => {
    const next: WifiConfig = { ...wifiConfig, types: wifiConfig.types.filter((t) => t.id !== id) };
    onWifiConfigChange(next);
    await persistSettingWithToast('wifi_v1', JSON.stringify(next), 'تم حذف كارت الواي فاي');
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
    await persistSettingWithToast('services_items_v1', JSON.stringify(next), 'تمت إضافة الخدمة الجديدة');
  };

  const handleDeleteCustomService = async (id: number | string) => {
    const next = customServices.filter((s) => s.id !== id);
    onCustomServicesChange(next);
    await persistSettingWithToast('services_items_v1', JSON.stringify(next), 'تم حذف الخدمة');
  };

  const handleAddBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBroadcastBody.trim()) return;
    const item: BroadcastAnnouncement = {
      uid: `bc-${Date.now()}`,
      title: newBroadcastTitle.trim() || 'إشعار جديد',
      body: newBroadcastBody.trim(),
      created_at: new Date().toISOString(),
    };
    const next = [item, ...broadcasts];
    onBroadcastsChange(next);
    setNewBroadcastTitle('');
    setNewBroadcastBody('');
    await persistSettingWithToast('broadcasts_v1', JSON.stringify(next), 'تم نشر الإشعار للعملاء');
  };

  const handleDeleteBroadcast = async (idx: number) => {
    const next = broadcasts.filter((_, i) => i !== idx);
    onBroadcastsChange(next);
    await persistSettingWithToast('broadcasts_v1', JSON.stringify(next), 'تم حذف الإشعار');
  };

  const NAV_SECTIONS: { id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'نظرة عامة', icon: BarChart3 },
    { id: 'products', label: 'المنتجات والمخزون', icon: Package },
    { id: 'categories', label: 'الأقسام والفئات', icon: Layers },
    { id: 'orders', label: 'الطلبات والمبيعات', icon: ShoppingCart },
    { id: 'appearance', label: 'الوضع والإعلانات', icon: MonitorPlay },
    { id: 'services_wifi', label: 'الخدمات والواي فاي', icon: Wifi },
    { id: 'broadcasts', label: 'الإشعارات الجماعية', icon: Megaphone },
    { id: 'shipping', label: 'الشحن والدفع', icon: Truck },
    { id: 'databases', label: 'قواعد البيانات', icon: Database },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-6 pb-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 xl:col-span-2 lg:sticky lg:top-20 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-1">
          <div className="px-3 py-2 mb-1 border-b border-slate-100 dark:border-slate-800">
            <span className="font-display font-bold text-sm text-slate-900 dark:text-white block">
              مركز الإدارة
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              نسر البرية · {userRole === 'owner' ? 'صلاحية المالك' : 'وضع المعاينة'}
            </span>
          </div>

          <div className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar">
            {NAV_SECTIONS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer text-right ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-blue-600'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="lg:col-span-9 xl:col-span-10 space-y-6 min-w-0">
          {/* Top Context Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
                {NAV_SECTIONS.find((n) => n.id === section)?.label}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                إدارة شاملة للمنتجات، الطلبات، أسعار الشحن، وعنقود قواعد البيانات
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              {userRole !== 'owner' && (
                <button
                  type="button"
                  onClick={onRequestAuth}
                  className="h-10 px-3.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  دخول المالك للحفظ المباشر
                </button>
              )}
              <button
                type="button"
                onClick={() => onRefreshStore()}
                className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                تحديث
              </button>
              <button
                type="button"
                onClick={openNewProduct}
                className="h-10 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                منتج جديد
              </button>
            </div>
          </div>

          {/* SECTION: OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6 animate-fade-in">
              {/* 4 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[
                  { label: 'إجمالي المنتجات', value: totalProducts.toLocaleString('ar-EG'), sub: `${categories.length} قسم مسجل` },
                  { label: 'قيمة المخزون التقديرية', value: formatPrice(inventoryValue), sub: 'محسوبة من الكميات الحالية' },
                  { label: 'الطلبات المسجلة', value: adminOrders.length.toLocaleString('ar-EG'), sub: loadingOrders ? 'جاري التحديث...' : 'شاملة طلبات المعاينة' },
                  { label: 'تنبيهات المخزون', value: (lowStockProducts.length + outOfStockCount).toLocaleString('ar-EG'), sub: `${outOfStockCount} نفد · ${lowStockProducts.length} منخفض`, warn: lowStockProducts.length + outOfStockCount > 0 },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                  >
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                      {kpi.label}
                    </span>
                    <span
                      className={`font-mono font-bold text-2xl mt-2 block tabular-nums ${
                        kpi.warn ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {kpi.value}
                    </span>
                    <span className="text-[11px] text-slate-400 mt-1 block">{kpi.sub}</span>
                  </div>
                ))}
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-8 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-4">
                    توزيع المنتجات حسب الأقسام
                  </h2>
                  <div className="h-72 w-full" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={categoryStats} margin={{ top: 8, right: 12, left: 0, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} angle={-20} textAnchor="end" height={50} />
                        <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: 12,
                            border: '1px solid #e2e8f0',
                            fontSize: 12,
                          }}
                        />
                        <Bar dataKey="count" name="عدد المنتجات" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="xl:col-span-4 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col">
                  <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-4">
                    حالة توفر المخزون
                  </h2>
                  <div className="h-56 w-full" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={stockHealthData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={80}
                          paddingAngle={3}
                        >
                          {stockHealthData.map((_, i) => (
                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-auto space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                    {stockHealthData.map((d, i) => (
                      <div key={d.name} className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                          {d.name}
                        </span>
                        <span className="font-mono font-bold tabular-nums">{d.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Low Stock Alerts Table */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                    منتجات تقترب من النفاد
                  </h2>
                </div>
                {lowStockProducts.length === 0 ? (
                  <p className="text-xs text-slate-500">جميع المنتجات متوفرة بكميات جيدة حالياً.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-right">
                      <thead className="text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 font-semibold">المنتج</th>
                          <th className="py-2.5 font-semibold">القسم</th>
                          <th className="py-2.5 font-semibold">السعر</th>
                          <th className="py-2.5 font-semibold">المتبقي</th>
                          <th className="py-2.5 font-semibold">إجراء</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {lowStockProducts.slice(0, 6).map((p) => (
                          <tr key={p.id}>
                            <td className="py-3 font-medium">{p.name}</td>
                            <td className="py-3 text-xs text-slate-500">{p.category}</td>
                            <td className="py-3 font-mono tabular-nums">{formatPrice(p.price)}</td>
                            <td className="py-3 font-mono font-bold text-amber-600 tabular-nums">{p.stock}</td>
                            <td className="py-3">
                              <button
                                type="button"
                                onClick={() => {
                                  setIsNewProduct(false);
                                  setEditingProduct(p);
                                }}
                                className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                              >
                                تعديل الكمية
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

          {/* SECTION: PRODUCTS */}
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
                    className="w-full h-10 pr-10 pl-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30"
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

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-right">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-3 px-4 font-semibold">المنتج</th>
                        <th className="py-3 px-4 font-semibold">القسم</th>
                        <th className="py-3 px-4 font-semibold">السعر</th>
                        <th className="py-3 px-4 font-semibold">المخزون</th>
                        <th className="py-3 px-4 font-semibold">الحالة</th>
                        <th className="py-3 px-4 font-semibold">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredProducts.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <SmartImage
                                src={p.image_url}
                                alt={p.name}
                                className="w-10 h-10 rounded-lg object-cover bg-slate-100 dark:bg-slate-800 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[260px]">
                                  {p.name}
                                </div>
                                <div className="text-[11px] font-mono text-slate-400">#{p.id}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {p.category}
                          </td>
                          <td className="py-3 px-4 font-mono font-semibold tabular-nums whitespace-nowrap">
                            {formatPrice(p.price)}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                            <span
                              className={
                                p.stock <= 0
                                  ? 'text-rose-600 font-bold'
                                  : p.stock <= 10
                                    ? 'text-amber-600 font-bold'
                                    : 'text-slate-700 dark:text-slate-300'
                              }
                            >
                              {p.stock}
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleToggleProductActive(p)}
                              className={`inline-flex items-center gap-1 text-xs font-semibold cursor-pointer ${
                                p.is_active !== false
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-400'
                              }`}
                            >
                              {p.is_active !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                              {p.is_active !== false ? 'ظاهر' : 'مخفي'}
                            </button>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setIsNewProduct(false);
                                  setEditingProduct(p);
                                }}
                                aria-label="تعديل"
                                className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(p)}
                                aria-label="حذف"
                                className="w-8 h-8 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION: CATEGORIES */}
          {section === 'categories' && (
            <div className="space-y-6 animate-fade-in">
              <form
                onSubmit={handleAddCategory}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3"
              >
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="اسم القسم الجديد..."
                  className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
                <input
                  type="url"
                  value={newCatImg}
                  onChange={(e) => setNewCatImg(e.target.value)}
                  placeholder="رابط صورة القسم (اختياري)"
                  className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
                <button
                  type="submit"
                  className="h-10 px-5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  إضافة قسم
                </button>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {categories.map((cat) => {
                  const subCount = subcategories.filter((s) => s.parent === cat.name).length;
                  const prodCount = products.filter((p) => p.category === cat.name).length;
                  const isHidden = hiddenCategories.includes(cat.name);
                  return (
                    <div
                      key={cat.id}
                      className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-4"
                    >
                      <SmartImage
                        src={cat.image_url}
                        alt={cat.name}
                        className="w-16 h-16 rounded-xl object-cover bg-slate-100 dark:bg-slate-800 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {cat.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">
                          {prodCount} منتج · {subCount} فرعي {isHidden ? '· مخفي' : ''}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECTION: ORDERS */}
          {section === 'orders' && (
            <div className="space-y-5 animate-fade-in">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: 'الكل' },
                  { id: 'pending', label: 'قيد المراجعة' },
                  { id: 'confirmed', label: 'مؤكد' },
                  { id: 'shipped', label: 'قيد الشحن' },
                  { id: 'delivered', label: 'تم التسليم' },
                  { id: 'cancelled', label: 'ملغي' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setOrderStatusFilter(tab.id)}
                    className={`h-9 px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      orderStatusFilter === tab.id
                        ? 'bg-slate-900 text-white dark:bg-blue-600'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                {loadingOrders ? (
                  <div className="p-10 text-center text-sm text-slate-400">جاري تحميل الطلبات...</div>
                ) : filteredOrders.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    لا توجد طلبات لعرضها حالياً — يمكنك إنشاء طلب تجريبي من السلة لمشاهدته هنا فوراً.
                  </div>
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
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredOrders.map((ord) => (
                          <tr key={ord.id}>
                            <td className="py-3 px-4 font-mono font-bold tabular-nums">#{ord.id}</td>
                            <td className="py-3 px-4">
                              <div className="font-medium">{ord.customer_name || 'عميل'}</div>
                              <div className="text-[11px] font-mono text-slate-400">{ord.phone || ord.user_email || ''}</div>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{ord.city || '—'}</td>
                            <td className="py-3 px-4 font-mono font-semibold tabular-nums">{formatPrice(ord.total)}</td>
                            <td className="py-3 px-4 text-xs text-slate-500">{formatDateAr(ord.created_at)}</td>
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
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION: DISPLAY MODE, STRIPS, BILLBOARD ADS & EXCLUSIVE VIDEOS */}
          {section === 'appearance' && (
            <div className="space-y-6 animate-fade-in">
              {/* Store vs Exhibition Mode Switcher */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div>
                  <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                    وضع عرض الموقع (متجر / معرض)
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    اختر بين وضع المتجر (عرض الأسعار + سلة المشتريات + الدفع) أو وضع المعرض (إخفاء الأسعار + استفسار عبر واتساب مع نسبة الخصم).
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => handleToggleDisplayMode('store')}
                    className={`p-5 rounded-xl border-2 text-right transition-all cursor-pointer ${
                      displayMode === 'store'
                        ? 'border-blue-700 bg-blue-50/70 dark:bg-blue-950/30 dark:border-blue-500'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <Store className="w-6 h-6 text-blue-700 dark:text-blue-400 mb-2" />
                    <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                      وضع المتجر الإلكتروني
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      تظهر الأسعار الكاملة، زر السلة، وإتمام الطلب والشحن مباشرة.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleDisplayMode('exhibition')}
                    className={`p-5 rounded-xl border-2 text-right transition-all cursor-pointer ${
                      displayMode === 'exhibition'
                        ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-500'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <Images className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mb-2" />
                    <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                      وضع المعرض (استفسار واتساب)
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      يتغير الاسم إلى "معرض نسر البرية"، تُخفى الأسعار والسلة وتظهر نسبة الخصم وزر واتساب.
                    </p>
                  </button>
                </div>
              </div>

              {/* Homepage Strip Visibility */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  إظهار وإخفاء أشرطة الصفحة الرئيسية
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {(
                    [
                      { key: 'hero', label: 'البانر الرئيسي (Hero)' },
                      { key: 'ads', label: 'شاشة الإعلانات والعروض' },
                      { key: 'categories', label: 'شريط الأقسام' },
                      { key: 'exclvideos', label: 'قسم الفيديوهات الحصرية' },
                      { key: 'exclusive', label: 'فلتر المنتجات الحصرية' },
                      { key: 'best', label: 'فلتر الأكثر مبيعاً' },
                    ] as { key: keyof StripVisibility; label: string }[]
                  ).map((item) => {
                    const active = stripVisibility[item.key] !== false;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => handleToggleStrip(item.key)}
                        className={`px-4 py-3 rounded-xl border flex items-center justify-between text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <span>{item.label}</span>
                        {active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Billboard Ads Manager */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  إدارة شاشة الإعلانات ({ads.length})
                </h2>
                <form onSubmit={handleAddAd} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <input
                    type="url"
                    required
                    value={newAdUrl}
                    onChange={(e) => setNewAdUrl(e.target.value)}
                    placeholder="رابط صورة الإعلان (https://...)"
                    className="sm:col-span-5 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                  <input
                    type="text"
                    value={newAdTitle}
                    onChange={(e) => setNewAdTitle(e.target.value)}
                    placeholder="عنوان الإعلان (اختياري)"
                    className="sm:col-span-3 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                  <input
                    type="url"
                    value={newAdLink}
                    onChange={(e) => setNewAdLink(e.target.value)}
                    placeholder="رابط عند الفتح (اختياري)"
                    className="sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 h-10 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    إضافة إعلان
                  </button>
                </form>

                {ads.length === 0 ? (
                  <p className="text-xs text-slate-500">لا توجد إعلانات مضافة حالياً.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {ads.map((ad) => (
                      <div key={ad.id} className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                        <SmartImage src={ad.url} alt={ad.title || 'إعلان'} className="w-full h-36 object-cover" />
                        <div className="p-3 flex items-center justify-between gap-2">
                          <span className="text-xs font-medium truncate">{ad.title || 'إعلان بدون عنوان'}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteAd(ad.id)}
                            aria-label="حذف الإعلان"
                            className="w-8 h-8 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Exclusive Videos Manager */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <h2 className="font-display font-bold text-base text-slate-900 dark:text-white inline-flex items-center gap-2">
                  <Play className="w-4 h-4 text-blue-700" />
                  إدارة الفيديوهات الحصرية ({videos.length})
                </h2>
                <form onSubmit={handleAddVideo} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <input
                    type="url"
                    required
                    value={newVidUrl}
                    onChange={(e) => setNewVidUrl(e.target.value)}
                    placeholder="رابط فيديو MP4..."
                    className="sm:col-span-6 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                  <input
                    type="text"
                    value={newVidTitle}
                    onChange={(e) => setNewVidTitle(e.target.value)}
                    placeholder="عنوان الفيديو (اختياري)"
                    className="sm:col-span-4 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 h-10 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    إضافة فيديو
                  </button>
                </form>

                <div className="space-y-2">
                  {videos.map((v) => (
                    <div
                      key={v.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{v.title || 'فيديو حصري'}</div>
                        <div className="text-[11px] font-mono text-slate-400 truncate max-w-md">{v.url}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleVideoHidden(v.id)}
                          className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            v.hidden ? 'bg-slate-100 dark:bg-slate-800 text-slate-500' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                          }`}
                        >
                          {v.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          {v.hidden ? 'مخفي' : 'ظاهر'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVideo(v.id)}
                          className="w-8 h-8 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SECTION: SERVICES & WIFI CARDS MANAGER */}
          {section === 'services_wifi' && (
            <div className="space-y-6 animate-fade-in">
              {/* Wallet Withdraw Locks */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div>
                  <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                    قفل وفتح خدمات المحافظ الإلكترونية
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    عند قفل خدمة تظهر للعملاء كـ "موقوفة مؤقتاً" في صفحة الخدمات.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      { key: 'builtin_vfcash', label: 'فودافون كاش' },
                      { key: 'builtin_wepay', label: 'وي باي (WE Pay)' },
                      { key: 'builtin_instapay', label: 'إنستاباي (InstaPay)' },
                    ] as { key: keyof WalletWithdrawLocks; label: string }[]
                  ).map((w) => {
                    const locked = walletWithdrawLocks[w.key];
                    return (
                      <button
                        key={w.key}
                        type="button"
                        onClick={() => handleToggleWalletLock(w.key)}
                        className={`p-4 rounded-xl border flex items-center justify-between transition-colors cursor-pointer ${
                          locked
                            ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/30 dark:border-rose-800 dark:text-rose-300'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300'
                        }`}
                      >
                        <span className="font-display font-semibold text-sm">{w.label}</span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold">
                          {locked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                          {locked ? 'موقوفة' : 'متاحة'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Wi-Fi Card Types Manager */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  إدارة أنواع كروت الواي فاي — مينا نت ({wifiConfig.types.length})
                </h2>
                <form onSubmit={handleAddWifiType} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <input
                    type="text"
                    required
                    value={newWifiName}
                    onChange={(e) => setNewWifiName(e.target.value)}
                    placeholder="اسم الكارت (مثلاً: كارت 30 جيجا)"
                    className="sm:col-span-3 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                  <input
                    type="number"
                    value={newWifiPrice}
                    onChange={(e) => setNewWifiPrice(e.target.value)}
                    placeholder="السعر (ج.م)"
                    className="sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                  <input
                    type="url"
                    value={newWifiImg}
                    onChange={(e) => setNewWifiImg(e.target.value)}
                    placeholder="رابط صورة الكارت (اختياري)"
                    className="sm:col-span-3 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                  <input
                    type="text"
                    value={newWifiDesc}
                    onChange={(e) => setNewWifiDesc(e.target.value)}
                    placeholder="وصف مختصر"
                    className="sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 h-10 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    إضافة كارت
                  </button>
                </form>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {wifiConfig.types.map((card) => (
                    <div
                      key={card.id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex items-center gap-3"
                    >
                      <SmartImage
                        src={card.image_url || wifiConfig.images[0]?.image_url}
                        alt={card.name}
                        className="w-12 h-12 rounded-lg object-cover shrink-0 bg-slate-200"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-sm truncate">{card.name}</div>
                        <div className="text-xs font-mono text-blue-700 dark:text-blue-400">
                          {card.price ? formatPrice(Number(card.price)) : 'حسب الطلب'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteWifiType(card.id)}
                        className="w-8 h-8 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Custom Services Manager */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  الخدمات الإضافية المخصصة ({customServices.length})
                </h2>
                <form onSubmit={handleAddCustomService} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <input
                    type="text"
                    required
                    value={newSvcTitle}
                    onChange={(e) => setNewSvcTitle(e.target.value)}
                    placeholder="اسم الخدمة"
                    className="sm:col-span-4 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                  <input
                    type="text"
                    value={newSvcPrice}
                    onChange={(e) => setNewSvcPrice(e.target.value)}
                    placeholder="السعر / الرسوم (اختياري)"
                    className="sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                  <input
                    type="text"
                    value={newSvcDesc}
                    onChange={(e) => setNewSvcDesc(e.target.value)}
                    placeholder="تفاصيل الخدمة"
                    className="sm:col-span-4 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 h-10 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    إضافة خدمة
                  </button>
                </form>
                {customServices.length > 0 && (
                  <div className="space-y-2">
                    {customServices.map((s) => (
                      <div key={s.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <div className="font-semibold">{s.title || s.name}</div>
                          {s.description && <div className="text-xs text-slate-500">{s.description}</div>}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomService(s.id)}
                          className="w-8 h-8 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION: BROADCAST ANNOUNCEMENTS */}
          {section === 'broadcasts' && (
            <div className="space-y-6 animate-fade-in">
              <form
                onSubmit={handleAddBroadcast}
                className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  إرسال إشعار جماعي لكل الزوار
                </h2>
                <input
                  type="text"
                  value={newBroadcastTitle}
                  onChange={(e) => setNewBroadcastTitle(e.target.value)}
                  placeholder="عنوان الإشعار (مثلاً: عرض خاص / تنويه هام)"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
                <textarea
                  rows={3}
                  required
                  value={newBroadcastBody}
                  onChange={(e) => setNewBroadcastBody(e.target.value)}
                  placeholder="اكتب نص الرسالة التي ستظهر في الشريط العلوي وجرس الإشعارات..."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
                <button
                  type="submit"
                  className="h-10 px-6 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
                >
                  نشر الإشعار الآن
                </button>
              </form>

              <div className="space-y-3">
                {broadcasts.map((bc, idx) => (
                  <div
                    key={bc.uid || bc.id || idx}
                    className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="font-display font-bold text-sm text-slate-900 dark:text-white">
                        {bc.title || 'إشعار عام'}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                        {bc.body}
                      </p>
                      {bc.created_at && (
                        <div className="text-[11px] font-mono text-slate-400">
                          {formatDateAr(bc.created_at)}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteBroadcast(idx)}
                      aria-label="حذف الإشعار"
                      className="w-8 h-8 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION: SHIPPING & PAYMENTS */}
          {section === 'shipping' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 animate-fade-in">
              <div className="xl:col-span-7 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                  أسعار الشحن حسب المحافظة
                </h2>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[520px] overflow-y-auto pl-1">
                  {shippingRates.map((rate) => (
                    <div key={rate.city} className="py-2.5 flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                        {rate.city}
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          dir="ltr"
                          value={editingShipping[rate.city] ?? rate.cost}
                          onChange={(e) =>
                            setEditingShipping((prev) => ({ ...prev, [rate.city]: Number(e.target.value) }))
                          }
                          className="w-24 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-center"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveShippingRate(rate.city)}
                          className="h-8 px-3 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          حفظ
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="xl:col-span-5 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 h-fit">
                <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                  وسائل الدفع المفعّلة
                </h2>
                <div className="space-y-3">
                  {paymentSettings.map((pm) => (
                    <div
                      key={pm.method}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 space-y-1 text-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display font-semibold">
                          {pm.method === 'vodafone_cash'
                            ? 'فودافون كاش'
                            : pm.method === 'instapay'
                              ? 'إنستاباي'
                              : pm.method}
                        </span>
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          {pm.is_enabled ? 'مفعّل' : 'متوقف'}
                        </span>
                      </div>
                      {pm.beneficiary_name && (
                        <div className="text-xs text-slate-500">المستفيد: {pm.beneficiary_name}</div>
                      )}
                      {pm.account_number && (
                        <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
                          {pm.account_number}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SECTION: DATABASES FAILOVER */}
          {section === 'databases' && (
            <div className="space-y-5 animate-fade-in">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  عنقود قواعد بيانات Supabase الرباعي مع فحص مباشر لزمن الاستجابة والتبديل الفوري
                </p>
                <button
                  type="button"
                  disabled={probingDbs}
                  onClick={runDbProbes}
                  className="h-9 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${probingDbs ? 'animate-spin' : ''}`} />
                  فحص الآن
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dbProbes.map((db) => {
                  const isActive = db.id === activeDbId;
                  return (
                    <div
                      key={db.id}
                      className={`p-5 rounded-2xl border bg-white dark:bg-slate-900 space-y-3 ${
                        isActive
                          ? 'border-blue-700 dark:border-blue-500'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display font-semibold text-base text-slate-900 dark:text-white">
                          {db.label}
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            db.status === 'online'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : db.status === 'degraded'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {db.status === 'online' ? 'متصل' : db.status === 'degraded' ? 'بطيء' : 'غير متصل'}
                        </span>
                      </div>
                      <div className="text-xs font-mono text-slate-500 truncate">{db.url}</div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-xs font-mono text-slate-500 tabular-nums">
                          {db.latencyMs != null ? `${db.latencyMs} ms` : '—'}
                        </span>
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            نشط حالياً
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSwitchProvider(db.id)}
                            className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
                          >
                            تحويل للقاعدة
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Add / Edit Product Slide-over Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingProduct(null);
          }}
        >
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                {isNewProduct ? 'إضافة منتج جديد' : `تعديل منتج #${editingProduct.id}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">اسم المنتج</label>
                <input
                  type="text"
                  required
                  value={editingProduct.name || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">السعر (ج.م)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={editingProduct.price ?? 0}
                    onChange={(e) => setEditingProduct({ ...editingProduct, price: Number(e.target.value) })}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">السعر قبل الخصم</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingProduct.old_price ?? ''}
                    placeholder="اختياري"
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        old_price: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">المخزون</label>
                  <input
                    type="number"
                    required
                    value={editingProduct.stock ?? 0}
                    onChange={(e) => setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.is_exclusive)}
                    onChange={(e) => setEditingProduct({ ...editingProduct, is_exclusive: e.target.checked })}
                  />
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                  منتج حصري
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.is_best_seller)}
                    onChange={(e) => setEditingProduct({ ...editingProduct, is_best_seller: e.target.checked })}
                  />
                  <Flame className="w-3.5 h-3.5 text-amber-600" />
                  الأكثر مبيعاً
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">القسم</label>
                <select
                  value={editingProduct.category || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                  <option value="منوعات">منوعات</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">رابط الصورة</label>
                <input
                  type="url"
                  value={editingProduct.image_url || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, image_url: e.target.value })}
                  placeholder="https://..."
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">وصف المنتج</label>
                <textarea
                  rows={3}
                  value={editingProduct.description || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                  className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2.5 bg-slate-50/70 dark:bg-slate-950/50">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingProduct}
                className="h-10 px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
              >
                {savingProduct ? 'جاري الحفظ...' : 'حفظ المنتج'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
