import React, { useEffect, useMemo, useState } from 'react';
import {
  Globe,
  CalendarDays,
  Smartphone,
  Download,
  Users,
  UserPlus,
  TrendingUp,
  Banknote,
  ReceiptText,
  XCircle,
  Package,
  Layers,
  AlertTriangle,
  Ban,
  Search,
  X,
  Plus,
  ChevronDown,
  Loader2,
  Clock,
  Crown,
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
  AreaChart,
  Area,
} from 'recharts';
import type {
  Category,
  MonthlyTrendPoint,
  Order,
  OrderItem,
  Product,
  RegisteredStoreUser,
  StoreDisplayMode,
  StoreUserStats,
  StoreVisitStats,
  VisitDetailEntry,
} from '../types';
import { formatPrice, ORDER_STATUS_META } from '../lib/supabase';
import {
  fetchEarliestOrderDate,
  fetchOrderItemsMap,
  fetchOrdersByMonth,
  fetchOrdersSince,
  fetchStoreUserStats,
  fetchStoreVisitDetails,
  fetchStoreVisitStats,
  formatCairoDateTimeAr,
  getCairoDateParts,
  getMonthKey,
} from '../lib/storeData';
import { SmartImage } from './SmartImage';

interface AdminOverviewPanelProps {
  products: Product[];
  categories: Category[];
  displayMode: StoreDisplayMode;
  onEditProduct: (product: Product) => void;
  onRestock: (product: Product, addQty: number) => Promise<void>;
  onGoToTab: (tab: 'users' | 'ownership' | 'orders') => void;
}

const CHART_COLORS = ['#1d4ed8', '#0284c7', '#059669', '#d97706', '#e11d48'];

type VisitModalMeta = {
  key: 'web_today' | 'web_month' | 'app_today' | 'app_month' | 'dl_today' | 'dl_month';
  title: string;
  kind: 'visit' | 'download';
  platform: 'web' | 'app';
  scope: 'today' | 'month';
};

export const AdminOverviewPanel: React.FC<AdminOverviewPanelProps> = ({
  products,
  categories,
  displayMode,
  onEditProduct,
  onRestock,
  onGoToTab,
}) => {
  const isExh = displayMode === 'exhibition';
  const place = isExh ? 'المعرض' : 'المتجر';

  const [monthOffset, setMonthOffset] = useState(0);
  const [monthOptions, setMonthOptions] = useState<{ offset: number; key: string; label: string }[]>(() => {
    const now = new Date();
    return Array.from({ length: 13 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      return {
        offset: i,
        key: getMonthKey(d),
        label: d.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' }),
      };
    });
  });

  const [loading, setLoading] = useState(true);
  const [monthOrders, setMonthOrders] = useState<Order[]>([]);
  const [trend12, setTrend12] = useState<MonthlyTrendPoint[]>([]);
  const [userStats, setUserStats] = useState<StoreUserStats | null>(null);
  const [allUsers, setAllUsers] = useState<RegisteredStoreUser[]>([]);
  const [visitStats, setVisitStats] = useState<StoreVisitStats | null>(null);
  const [lowStockSearch, setLowStockSearch] = useState('');

  // Detail modals
  const [visitModal, setVisitModal] = useState<VisitModalMeta | null>(null);
  const [visitDetails, setVisitDetails] = useState<VisitDetailEntry[]>([]);
  const [loadingVisitDetails, setLoadingVisitDetails] = useState(false);
  const [visitSearch, setVisitSearch] = useState('');

  const [usersModalScope, setUsersModalScope] = useState<'all' | 'today' | 'month' | null>(null);
  const [usersModalSearch, setUsersModalSearch] = useState('');

  const [ordersModalKind, setOrdersModalKind] = useState<'success' | 'cancelled' | null>(null);
  const [ordersModalItems, setOrdersModalItems] = useState<Record<number, OrderItem[]>>({});
  const [loadingOrderItems, setLoadingOrderItems] = useState(false);
  const [ordersModalSearch, setOrdersModalSearch] = useState('');

  const [restockTarget, setRestockTarget] = useState<Product | null>(null);
  const [restockQty, setRestockQty] = useState('10');
  const [restocking, setRestocking] = useState(false);

  const activeMonth = monthOptions.find((m) => m.offset === monthOffset) || monthOptions[0];
  const isCurrentMonth = monthOffset === 0;

  // Load 12-month history + current/selected month real metrics
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const now = new Date();
        const targetDate = new Date(now.getFullYear(), now.getMonth() - monthOffset, 1);
        const mKey = getMonthKey(targetDate);
        const twelveAgoIso = new Date(now.getFullYear(), now.getMonth() - 11, 1).toISOString();

        const [earliestDate, ordRes, usRes, vsRes, histOrders] = await Promise.all([
          fetchEarliestOrderDate(),
          fetchOrdersByMonth(mKey),
          fetchStoreUserStats(),
          fetchStoreVisitStats(mKey),
          fetchOrdersSince(twelveAgoIso),
        ]);

        if (cancelled) return;

        // Build month list up to 12 months back (just like legacy statMonths)
        let first = new Date(now.getFullYear(), now.getMonth(), 1);
        if (earliestDate) {
          const fd = new Date(earliestDate.getFullYear(), earliestDate.getMonth(), 1);
          if (fd < first) first = fd;
        }
        if (vsRes?.months && Array.isArray(vsRes.months)) {
          vsRes.months.forEach((mk) => {
            const [y, m] = String(mk || '').split('-').map(Number);
            if (y && m) {
              const md = new Date(y, m - 1, 1);
              if (md < first) first = md;
            }
          });
        }
        // Always allow going back at least 12 months for review
        const opts: { offset: number; key: string; label: string }[] = [];
        for (let i = 0; i <= 12; i++) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          opts.push({
            offset: i,
            key: getMonthKey(d),
            label: d.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' }),
          });
        }
        setMonthOptions(opts);
        setMonthOrders(ordRes.orders);
        setUserStats(usRes.stats);
        setAllUsers(usRes.users);
        setVisitStats(vsRes);

        // Compute 12-month sales & orders trend
        const buckets = new Map<string, MonthlyTrendPoint>();
        for (let i = 11; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const k = getMonthKey(d);
          buckets.set(k, {
            monthKey: k,
            label: d.toLocaleDateString('ar-EG', { month: 'short' }),
            sales: 0,
            orders: 0,
            cancelled: 0,
          });
        }
        histOrders.forEach((o) => {
          const d = new Date(o.created_at);
          if (Number.isNaN(d.getTime())) return;
          const k = getMonthKey(d);
          const b = buckets.get(k);
          if (!b) return;
          if (o.status === 'cancelled') {
            b.cancelled += 1;
          } else {
            b.orders += 1;
            b.sales += Number(o.total) || 0;
          }
        });
        setTrend12(Array.from(buckets.values()));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [monthOffset]);

  const successOrders = useMemo(
    () => monthOrders.filter((o) => o.status !== 'cancelled'),
    [monthOrders],
  );
  const cancelledOrders = useMemo(
    () => monthOrders.filter((o) => o.status === 'cancelled'),
    [monthOrders],
  );
  const monthSales = useMemo(
    () => successOrders.reduce((s, o) => s + (Number(o.total) || 0), 0),
    [successOrders],
  );

  const inventoryValue = useMemo(
    () => products.reduce((sum, p) => sum + p.price * Math.max(0, p.stock), 0),
    [products],
  );
  const lowStockProducts = useMemo(
    () =>
      products
        .filter((p) => p.stock > 0 && p.stock <= 10)
        .sort((a, b) => a.stock - b.stock),
    [products],
  );
  const outOfStockProducts = useMemo(
    () => products.filter((p) => p.stock <= 0),
    [products],
  );
  const healthyStockCount = Math.max(0, products.length - lowStockProducts.length - outOfStockProducts.length);

  const filteredLow = useMemo(() => {
    const q = lowStockSearch.trim().toLowerCase();
    return lowStockProducts.filter((p) => !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
  }, [lowStockProducts, lowStockSearch]);

  const filteredOut = useMemo(() => {
    const q = lowStockSearch.trim().toLowerCase();
    return outOfStockProducts.filter((p) => !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
  }, [outOfStockProducts, lowStockSearch]);

  const categoryStats = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach((p) => {
      const cat = p.category || 'أخرى';
      map.set(cat, (map.get(cat) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, count]) => ({
        name: name.length > 14 ? `${name.slice(0, 14)}…` : name,
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [products]);

  const stockHealthData = useMemo(
    () =>
      [
        { name: 'مخزون ممتاز', value: healthyStockCount },
        { name: 'على وشك النفاد', value: lowStockProducts.length },
        { name: 'نفد المخزون', value: outOfStockProducts.length },
      ].filter((d) => d.value > 0),
    [healthyStockCount, lowStockProducts.length, outOfStockProducts.length],
  );

  // Open Visit/Download Detail Modal
  const openVisitModal = async (meta: VisitModalMeta) => {
    setVisitModal(meta);
    setVisitSearch('');
    setLoadingVisitDetails(true);
    try {
      const rows = await fetchStoreVisitDetails({
        kind: meta.kind,
        platform: meta.platform,
        scope: meta.scope,
        monthKey: activeMonth.key,
      });
      setVisitDetails(rows);
    } finally {
      setLoadingVisitDetails(false);
    }
  };

  // Open Monthly Orders Modal
  const openOrdersModal = async (kind: 'success' | 'cancelled') => {
    setOrdersModalKind(kind);
    setOrdersModalSearch('');
    const list = kind === 'cancelled' ? cancelledOrders : successOrders;
    if (list.length > 0 && Object.keys(ordersModalItems).length === 0) {
      setLoadingOrderItems(true);
      try {
        const itemsMap = await fetchOrderItemsMap(list.map((o) => o.id));
        setOrdersModalItems((prev) => ({ ...prev, ...itemsMap }));
      } finally {
        setLoadingOrderItems(false);
      }
    }
  };

  // Filter users for modal
  const usersModalRows = useMemo(() => {
    if (!usersModalScope) return [];
    const nowC = getCairoDateParts(new Date().toISOString());
    const q = usersModalSearch.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (usersModalScope === 'today' || usersModalScope === 'month') {
        const c = getCairoDateParts(u.created_at);
        if (!c || !nowC) return false;
        if (usersModalScope === 'today' && c.day !== nowC.day) return false;
        if (usersModalScope === 'month' && c.month !== nowC.month) return false;
      }
      if (!q) return true;
      return (
        String(u.name || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q)
      );
    });
  }, [allUsers, usersModalScope, usersModalSearch]);

  const filteredVisitDetails = useMemo(() => {
    const q = visitSearch.trim().toLowerCase();
    if (!q) return visitDetails;
    return visitDetails.filter(
      (r) =>
        String(r.name || '').toLowerCase().includes(q) ||
        String(r.email || '').toLowerCase().includes(q),
    );
  }, [visitDetails, visitSearch]);

  const filteredModalOrders = useMemo(() => {
    const source = ordersModalKind === 'cancelled' ? cancelledOrders : successOrders;
    const q = ordersModalSearch.trim().toLowerCase();
    if (!q) return source;
    return source.filter((o) => {
      const items = ordersModalItems[o.id] || [];
      const itemNames = items.map((i) => i.product_name || '').join(' ').toLowerCase();
      return (
        String(o.customer_name || '').toLowerCase().includes(q) ||
        String(o.id).includes(q) ||
        itemNames.includes(q)
      );
    });
  }, [ordersModalKind, cancelledOrders, successOrders, ordersModalSearch, ordersModalItems]);

  const handleConfirmRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;
    const qty = Math.floor(Number(restockQty));
    if (!(qty > 0)) return;
    setRestocking(true);
    try {
      await onRestock(restockTarget, qty);
      setRestockTarget(null);
      setRestockQty('10');
    } finally {
      setRestocking(false);
    }
  };

  const num = (v?: number | null) => (v == null ? '—' : v.toLocaleString('ar-EG'));

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Month Selector Header (Current + 12 Months Back) */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
            <CalendarDays className="w-5 h-5" />
          </div>
          <div>
            <div className="font-display font-bold text-sm text-slate-900 dark:text-white">
              سجل الإحصائيات الشهري (12 شهراً للوراء)
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              المبيعات والطلبات تُصفّر تلقائياً أول كل شهر · الطلبات الملغية مستثناة من المبيعات
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {loading && <Loader2 className="w-4 h-4 animate-spin text-blue-600" />}
          <div className="relative">
            <select
              value={monthOffset}
              onChange={(e) => setMonthOffset(Number(e.target.value))}
              aria-label="اختيار شهر الإحصائيات"
              className="h-10 pr-4 pl-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-bold text-slate-900 dark:text-white appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            >
              {monthOptions.map((m) => (
                <option key={m.key} value={m.offset}>
                  {m.label} {m.offset === 0 ? '(الحالي)' : ''}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Group 1: Visits & App Downloads (Real Supabase RPCs) */}
      <div className="space-y-3">
        <h2 className="font-display font-bold text-sm text-slate-700 dark:text-slate-300 flex items-center gap-2">
          <Globe className="w-4 h-4 text-blue-600" />
          الزيارات وتحميلات التطبيق {isCurrentMonth ? '(اليوم وهذا الشهر)' : `(شهر ${activeMonth.label})`}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {isCurrentMonth && (
            <button
              type="button"
              onClick={() =>
                openVisitModal({
                  key: 'web_today',
                  title: `زيارات ${place} اليوم (الموقع)`,
                  kind: 'visit',
                  platform: 'web',
                  scope: 'today',
                })
              }
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-sky-500/60 shadow-sm text-right transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">زيارات {place} اليوم (موقع)</span>
                <Globe className="w-4 h-4 text-sky-500" />
              </div>
              <div className="font-mono font-bold text-2xl mt-2 tabular-nums text-slate-900 dark:text-white">
                {num(visitStats?.web_today)}
              </div>
              <div className="text-[11px] text-sky-600 dark:text-sky-400 mt-1 group-hover:underline">اضغط لعرض الزوار والتوقيت</div>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              openVisitModal({
                key: 'web_month',
                title: `زيارات ${place} شهر ${activeMonth.label} (الموقع)`,
                kind: 'visit',
                platform: 'web',
                scope: 'month',
              })
            }
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-blue-500/60 shadow-sm text-right transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">زيارات {place} الشهر (موقع)</span>
              <CalendarDays className="w-4 h-4 text-blue-600" />
            </div>
            <div className="font-mono font-bold text-2xl mt-2 tabular-nums text-slate-900 dark:text-white">
              {num(visitStats?.web_month)}
            </div>
            <div className="text-[11px] text-blue-600 dark:text-blue-400 mt-1 group-hover:underline">اضغط لعرض التفاصيل</div>
          </button>

          {isCurrentMonth && (
            <button
              type="button"
              onClick={() =>
                openVisitModal({
                  key: 'app_today',
                  title: `زيارات ${place} اليوم (تطبيق)`,
                  kind: 'visit',
                  platform: 'app',
                  scope: 'today',
                })
              }
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-emerald-500/60 shadow-sm text-right transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">زيارات {place} اليوم (تطبيق)</span>
                <Smartphone className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="font-mono font-bold text-2xl mt-2 tabular-nums text-slate-900 dark:text-white">
                {num(visitStats?.app_today)}
              </div>
              <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 group-hover:underline">اضغط لعرض الزوار</div>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              openVisitModal({
                key: 'app_month',
                title: `زيارات ${place} شهر ${activeMonth.label} (تطبيق)`,
                kind: 'visit',
                platform: 'app',
                scope: 'month',
              })
            }
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-violet-500/60 shadow-sm text-right transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">زيارات {place} الشهر (تطبيق)</span>
              <Smartphone className="w-4 h-4 text-violet-600" />
            </div>
            <div className="font-mono font-bold text-2xl mt-2 tabular-nums text-slate-900 dark:text-white">
              {num(visitStats?.app_month)}
            </div>
            <div className="text-[11px] text-violet-600 dark:text-violet-400 mt-1 group-hover:underline">اضغط لعرض التفاصيل</div>
          </button>

          {isCurrentMonth && (
            <button
              type="button"
              onClick={() =>
                openVisitModal({
                  key: 'dl_today',
                  title: `تحميلات تطبيق ${place} اليوم`,
                  kind: 'download',
                  platform: 'app',
                  scope: 'today',
                })
              }
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-amber-500/60 shadow-sm text-right transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">تحميلات التطبيق اليوم</span>
                <Download className="w-4 h-4 text-amber-500" />
              </div>
              <div className="font-mono font-bold text-2xl mt-2 tabular-nums text-slate-900 dark:text-white">
                {num(visitStats?.dl_today)}
              </div>
              <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-1 group-hover:underline">اضغط لعرض التحميلات</div>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              openVisitModal({
                key: 'dl_month',
                title: `تحميلات تطبيق ${place} شهر ${activeMonth.label}`,
                kind: 'download',
                platform: 'app',
                scope: 'month',
              })
            }
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-rose-500/60 shadow-sm text-right transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">تحميلات التطبيق الشهر</span>
              <Download className="w-4 h-4 text-rose-500" />
            </div>
            <div className="font-mono font-bold text-2xl mt-2 tabular-nums text-slate-900 dark:text-white">
              {num(visitStats?.dl_month)}
            </div>
            <div className="text-[11px] text-rose-600 dark:text-rose-400 mt-1 group-hover:underline">اضغط لعرض التحميلات</div>
          </button>
        </div>
      </div>

      {/* Group 2: Registered Users (Cairo Timezone Deduplicated) */}
      {isCurrentMonth && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-sm text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              إحصائيات المسجلين (بتوقيت القاهرة)
            </h2>
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => onGoToTab('users')}
                className="font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                عرض كل المسجلين
              </button>
              <button
                type="button"
                onClick={() => onGoToTab('ownership')}
                className="font-semibold text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5" />
                إدارة المُلّاك
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => {
                setUsersModalSearch('');
                setUsersModalScope('all');
              }}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-indigo-500/60 shadow-sm text-right cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">إجمالي المستخدمين المسجّلين</span>
                <Users className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="font-mono font-bold text-3xl mt-2 tabular-nums text-slate-900 dark:text-white">
                {num(userStats?.total)}
              </div>
              <div className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-1 group-hover:underline">عرض قائمة كل المسجلين</div>
            </button>

            <button
              type="button"
              onClick={() => {
                setUsersModalSearch('');
                setUsersModalScope('today');
              }}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-emerald-500/60 shadow-sm text-right cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">مسجّلون اليوم</span>
                <UserPlus className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="font-mono font-bold text-3xl mt-2 tabular-nums text-emerald-600 dark:text-emerald-400">
                {num(userStats?.today)}
              </div>
              <div className="text-[11px] text-slate-400 mt-1 group-hover:underline">عرض مسجلي اليوم</div>
            </button>

            <button
              type="button"
              onClick={() => {
                setUsersModalSearch('');
                setUsersModalScope('month');
              }}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-blue-500/60 shadow-sm text-right cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">مسجّلون هذا الشهر</span>
                <TrendingUp className="w-4 h-4 text-blue-600" />
              </div>
              <div className="font-mono font-bold text-3xl mt-2 tabular-nums text-blue-700 dark:text-blue-400">
                {num(userStats?.month)}
              </div>
              <div className="text-[11px] text-slate-400 mt-1 group-hover:underline">عرض مسجلي هذا الشهر</div>
            </button>
          </div>
        </div>
      )}

      {/* Group 3: Sales, Orders & Inventory */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {!isExh && (
          <>
            <div className="p-5 rounded-2xl bg-gradient-to-l from-slate-950 to-blue-950 text-white shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs text-blue-200">إجمالي المبيعات ({activeMonth.label})</span>
                <Banknote className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="font-mono font-bold text-2xl mt-2 tabular-nums">
                {formatPrice(monthSales)}
              </div>
              <div className="text-[11px] text-slate-300 mt-1">الطلبات الناجحة فقط</div>
            </div>

            <button
              type="button"
              onClick={() => openOrdersModal('success')}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-blue-500/60 shadow-sm text-right cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">الطلبات الناجحة (الشهر)</span>
                <ReceiptText className="w-4 h-4 text-blue-600" />
              </div>
              <div className="font-mono font-bold text-2xl mt-2 tabular-nums text-slate-900 dark:text-white">
                {num(successOrders.length)}
              </div>
              <div className="text-[11px] text-blue-600 dark:text-blue-400 mt-1 group-hover:underline">عرض الطلبات والمنتجات</div>
            </button>

            <button
              type="button"
              onClick={() => openOrdersModal('cancelled')}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-rose-500/60 shadow-sm text-right cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">طلبات ملغية (الشهر)</span>
                <XCircle className="w-4 h-4 text-rose-500" />
              </div>
              <div className="font-mono font-bold text-2xl mt-2 tabular-nums text-rose-600 dark:text-rose-400">
                {num(cancelledOrders.length)}
              </div>
              <div className="text-[11px] text-slate-400 mt-1 group-hover:underline">غير محسوبة في المبيعات</div>
            </button>

            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">قيمة المخزون الحالي</span>
                <Package className="w-4 h-4 text-slate-500" />
              </div>
              <div className="font-mono font-bold text-2xl mt-2 tabular-nums text-slate-900 dark:text-white">
                {formatPrice(inventoryValue)}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {num(products.length)} منتج · {num(categories.length)} قسم
              </div>
            </div>
          </>
        )}

        {isExh && (
          <>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">عدد المنتجات المعروضة</span>
                <Package className="w-4 h-4 text-blue-600" />
              </div>
              <div className="font-mono font-bold text-2xl mt-2 tabular-nums">{num(products.length)}</div>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">عدد الأقسام</span>
                <Layers className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="font-mono font-bold text-2xl mt-2 tabular-nums">{num(categories.length)}</div>
            </div>
          </>
        )}
      </div>

      {/* 12-Month Sales Trend Chart */}
      {!isExh && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                مسار المبيعات خلال آخر 12 شهراً
              </h2>
              <p className="text-xs text-slate-500">مقارنة المبيعات الشهرية الفعلية (ج.م) من قاعدة البيانات</p>
            </div>
          </div>
          <div className="h-72 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend12} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1d4ed8" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#1d4ed8" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    name === 'sales' ? formatPrice(Number(value) || 0) : Number(value) || 0,
                    name === 'sales' ? 'المبيعات' : 'الطلبات',
                  ]}
                  contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#1d4ed8"
                  strokeWidth={2.5}
                  fill="url(#salesGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Charts Row: Category Distribution + Stock Health */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm">
          <h2 className="font-display font-bold text-base text-slate-900 dark:text-white mb-4">
            توزيع المنتجات حسب الأقسام
          </h2>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryStats} margin={{ top: 8, right: 12, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} angle={-18} textAnchor="end" height={48} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Bar dataKey="count" name="عدد المنتجات" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-4 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col">
          <h2 className="font-display font-bold text-base text-slate-900 dark:text-white mb-4">
            حالة توفر المخزون
          </h2>
          <div className="h-52 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stockHealthData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={76}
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

      {/* Low Stock & Out of Stock Quick-Restock Section */}
      {!isExh && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={lowStockSearch}
              onChange={(e) => setLowStockSearch(e.target.value)}
              placeholder="ابحث في المنتجات الناقصة أو المنتهية..."
              className="w-full h-10 pr-10 pl-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200/70 dark:border-amber-900/50 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-sm text-amber-700 dark:text-amber-400 inline-flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  على وشك النفاد ({filteredLow.length})
                </span>
              </div>
              {filteredLow.length === 0 ? (
                <p className="text-xs text-slate-500">لا توجد منتجات على وشك النفاد حالياً.</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pl-1">
                  {filteredLow.map((p) => (
                    <div
                      key={p.id}
                      className="p-2.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 flex items-center gap-3"
                    >
                      <SmartImage src={p.image_url} alt={p.name} className="w-10 h-10 rounded-lg object-cover shrink-0 bg-slate-100" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold truncate">{p.name}</div>
                        <div className="text-[11px] font-mono text-amber-700 dark:text-amber-400">المتبقي: {p.stock}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRestockTarget(p)}
                        className="h-8 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                        كمية
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200/70 dark:border-rose-900/50 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-sm text-rose-700 dark:text-rose-400 inline-flex items-center gap-2">
                  <Ban className="w-4 h-4" />
                  منتجات نفذت ({filteredOut.length})
                </span>
              </div>
              {filteredOut.length === 0 ? (
                <p className="text-xs text-slate-500">لا توجد منتجات نافذة حالياً.</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pl-1">
                  {filteredOut.map((p) => (
                    <div
                      key={p.id}
                      className="p-2.5 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 flex items-center gap-3"
                    >
                      <SmartImage src={p.image_url} alt={p.name} className="w-10 h-10 rounded-lg object-cover shrink-0 bg-slate-100" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold truncate">{p.name}</div>
                        <button
                          type="button"
                          onClick={() => onEditProduct(p)}
                          className="text-[11px] text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          تعديل المنتج
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRestockTarget(p)}
                        className="h-8 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                        تعبئة
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: Visit / Download Details */}
      {visitModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setVisitModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[82vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm sm:text-base">{visitModal.title}</h3>
              <button type="button" onClick={() => setVisitModal(null)} className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 border-b border-slate-100 dark:border-slate-800">
              <input
                type="search"
                value={visitSearch}
                onChange={(e) => setVisitSearch(e.target.value)}
                placeholder="ابحث بالاسم أو البريد..."
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {loadingVisitDetails ? (
                <div className="p-10 text-center text-sm text-slate-400">جاري تحميل التفاصيل...</div>
              ) : filteredVisitDetails.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">لا توجد تفاصيل مسجلة لهذه الفترة.</div>
              ) : (
                filteredVisitDetails.map((r, idx) => {
                  const isAnon = !r.email;
                  const label = isAnon ? 'زائر بدون حساب' : r.name || r.email?.split('@')[0] || 'مستخدم';
                  return (
                    <div key={`${r.email || r.visitor_id || idx}`} className="px-5 py-3.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 dark:text-white truncate">{label}</div>
                        {r.email && <div dir="ltr" className="text-xs font-mono text-slate-500 text-right truncate">{r.email}</div>}
                        <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1.5">
                          <Clock className="w-3 h-3" />
                          <span>{formatCairoDateTimeAr(r.ts)}</span>
                        </div>
                      </div>
                      <span className="text-xs font-mono font-bold text-blue-700 dark:text-blue-400 shrink-0">
                        {r.count || 1}×
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Registered Users by Scope */}
      {usersModalScope && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setUsersModalScope(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[82vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm sm:text-base">
                {usersModalScope === 'today'
                  ? 'المسجّلون اليوم'
                  : usersModalScope === 'month'
                    ? 'المسجّلون هذا الشهر'
                    : 'جميع المستخدمين المسجّلين'}{' '}
                ({usersModalRows.length})
              </h3>
              <button type="button" onClick={() => setUsersModalScope(null)} className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 border-b border-slate-100 dark:border-slate-800">
              <input
                type="search"
                value={usersModalSearch}
                onChange={(e) => setUsersModalSearch(e.target.value)}
                placeholder="ابحث بالاسم أو البريد الإلكتروني..."
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {usersModalRows.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">لا يوجد مسجلون في هذه الفترة.</div>
              ) : (
                usersModalRows.map((u) => {
                  const nm = u.name || u.email?.split('@')[0] || 'مستخدم';
                  return (
                    <div key={u.id || u.email} className="px-5 py-3 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold text-sm flex items-center justify-center shrink-0">
                        {nm.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm truncate">{nm}</div>
                        <div dir="ltr" className="text-xs font-mono text-slate-500 text-right truncate">{u.email}</div>
                        <div className="text-[11px] text-slate-400">{formatCairoDateTimeAr(u.created_at)}</div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Monthly Orders Detail Modal */}
      {ordersModalKind && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setOrdersModalKind(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[82vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm sm:text-base">
                {ordersModalKind === 'cancelled' ? 'الطلبات الملغية' : 'الطلبات الناجحة'} — {activeMonth.label} ({filteredModalOrders.length})
              </h3>
              <button type="button" onClick={() => setOrdersModalKind(null)} className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 border-b border-slate-100 dark:border-slate-800">
              <input
                type="search"
                value={ordersModalSearch}
                onChange={(e) => setOrdersModalSearch(e.target.value)}
                placeholder="ابحث باسم العميل، رقم الطلب، أو اسم المنتج..."
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {loadingOrderItems && <div className="px-5 py-3 text-xs text-slate-400">جاري جلب تفاصيل المنتجات...</div>}
              {filteredModalOrders.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">لا توجد طلبات مطابقة.</div>
              ) : (
                filteredModalOrders.map((o) => {
                  const items = ordersModalItems[o.id] || [];
                  const statusLabel = ORDER_STATUS_META[o.status]?.label || o.status;
                  return (
                    <div key={o.id} className="px-5 py-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm">
                          {o.customer_name || 'عميل'} <span className="font-mono text-xs text-slate-400">#{o.id}</span>
                        </span>
                        <span className="font-mono font-bold text-sm text-blue-700 dark:text-blue-400">
                          {formatPrice(o.total)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>{statusLabel}</span>
                        <span>{formatCairoDateTimeAr(o.created_at)}</span>
                      </div>
                      {items.length > 0 && (
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 rounded-lg">
                          {items.map((it) => `${it.product_name || 'منتج'} × ${it.quantity}`).join(' · ')}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Quick Restock */}
      {restockTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setRestockTarget(null)}
        >
          <form
            onSubmit={handleConfirmRestock}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-display font-bold text-base">إضافة كمية للمخزون</h3>
            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
              <SmartImage src={restockTarget.image_url} alt={restockTarget.name} className="w-12 h-12 rounded-lg object-cover shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{restockTarget.name}</div>
                <div className="text-[11px] text-slate-500">المتوفر حالياً: {restockTarget.stock}</div>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">الكمية المراد إضافتها</label>
              <input
                type="number"
                min={1}
                required
                value={restockQty}
                onChange={(e) => setRestockQty(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRestockTarget(null)} className="h-9 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">
                إلغاء
              </button>
              <button type="submit" disabled={restocking} className="h-9 px-5 rounded-xl bg-blue-700 text-white text-xs font-semibold cursor-pointer">
                {restocking ? 'جاري الإضافة...' : 'إضافة الكمية'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
