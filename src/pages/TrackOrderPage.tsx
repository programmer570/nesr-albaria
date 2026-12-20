import React, { useState } from 'react';
import { PackageSearch, CheckCircle2, Clock, Truck, Box, XCircle } from 'lucide-react';
import { formatDateAr, formatPrice, ORDER_STATUS_META } from '../lib/supabase';
import { trackGuestOrder } from '../lib/storeData';
import type { Order } from '../types';

interface TrackOrderPageProps {
  recentOrders: Order[];
}

const TIMELINE_STEPS = [
  { label: 'تم استلام الطلب', icon: Clock },
  { label: 'تم التأكيد والتجهيز', icon: Box },
  { label: 'جاري الشحن', icon: Truck },
  { label: 'تم التسليم', icon: CheckCircle2 },
];

export const TrackOrderPage: React.FC<TrackOrderPageProps> = ({ recentOrders }) => {
  const [orderId, setOrderId] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tracked, setTracked] = useState<{
    id: number;
    status: string;
    city?: string;
    created_at?: string;
    total?: number;
  } | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setTracked(null);
    if (!orderId.trim() || !phone.trim()) {
      setError('برجاء إدخال رقم الطلب ورقم الهاتف المستخدم في الطلب');
      return;
    }

    setLoading(true);
    try {
      const res = await trackGuestOrder(orderId, phone);
      if (res.ok && res.order) {
        setTracked(res.order);
      } else {
        // Fallback: check local recent orders created in preview session
        const cleanId = Number(orderId.replace(/[^0-9]/g, ''));
        const localHit = recentOrders.find((o) => o.id === cleanId);
        if (localHit) {
          setTracked({
            id: localHit.id,
            status: localHit.status,
            city: localHit.city || undefined,
            created_at: localHit.created_at,
            total: localHit.total,
          });
        } else if (res.error === 'mismatch') {
          setError('رقم الهاتف غير مطابق للرقم المسجل في هذا الطلب');
        } else {
          setError('لم يتم العثور على طلب بهذا الرقم — تأكد من صحة البيانات');
        }
      }
    } catch {
      setError('حدث خطأ في الاتصال، حاول مرة أخرى بعد لحظات');
    } finally {
      setLoading(false);
    }
  };

  const activeMeta = tracked ? ORDER_STATUS_META[tracked.status] || ORDER_STATUS_META.pending : null;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 space-y-10">
      <div className="text-center space-y-2 max-w-xl mx-auto">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 flex items-center justify-center mb-3">
          <PackageSearch className="w-6 h-6" />
        </div>
        <h1 className="font-display font-bold text-3xl text-slate-900 dark:text-white">
          تتبع حالة طلبك
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          أدخل رقم الطلب ورقم الموبايل لمعرفة حالة التجهيز والتوصيل فوراً بدون تسجيل دخول
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              رقم الطلب
            </label>
            <input
              type="text"
              dir="ltr"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="مثال: 1042"
              className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-right focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-700"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              رقم الموبايل المسجل بالطلب
            </label>
            <input
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01012345678"
              className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-right focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-700"
            />
          </div>
        </div>

        {error && (
          <div className="px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-medium text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full h-12 rounded-xl bg-slate-900 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {loading ? 'جاري البحث عن الطلب...' : 'عرض حالة الطلب'}
        </button>
      </form>

      {/* Result Card */}
      {tracked && activeMeta && (
        <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-8 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400">رقم الطلب</span>
              <h2 className="font-mono font-bold text-2xl text-slate-900 dark:text-white tabular-nums">
                #{tracked.id}
              </h2>
            </div>
            <span className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold ${activeMeta.colorClass}`}>
              {activeMeta.label}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-4 text-sm">
            <div>
              <span className="text-xs text-slate-500 block mb-1">الإجمالي</span>
              <span className="font-mono font-bold tabular-nums">{formatPrice(Number(tracked.total || 0))}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block mb-1">الوجهة</span>
              <span className="font-semibold">{tracked.city || '—'}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block mb-1">تاريخ الطلب</span>
              <span className="font-medium">{formatDateAr(tracked.created_at)}</span>
            </div>
          </div>

          {tracked.status === 'cancelled' ? (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-sm">
              <XCircle className="w-5 h-5 shrink-0" />
              <span>تم إلغاء هذا الطلب. تواصل مع إدارة المتجر لأي استفسار.</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {TIMELINE_STEPS.map((st, idx) => {
                const Icon = st.icon;
                const done = idx <= activeMeta.step;
                return (
                  <div
                    key={st.label}
                    className={`p-4 rounded-xl border text-center space-y-2 ${
                      done
                        ? 'border-blue-700 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-400'
                    }`}
                  >
                    <Icon className="w-5 h-5 mx-auto" />
                    <span className="text-xs font-semibold block">{st.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Recent Local / Session Orders */}
      {recentOrders.length > 0 && (
        <div className="space-y-4">
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
            آخر طلباتك المسجلة
          </h3>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {recentOrders.slice(0, 5).map((ord) => {
              const m = ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.pending;
              return (
                <div key={ord.id} className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                      #{ord.id}
                    </span>
                    <span className="mx-2 text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-xs text-slate-500">{ord.city || 'مصر'}</span>
                    <span className="mx-2 text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-xs text-slate-500">{formatDateAr(ord.created_at)}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-semibold tabular-nums">{formatPrice(ord.total)}</span>
                    <span className={`text-xs font-semibold ${m.colorClass} px-2.5 py-1 rounded-md border`}>
                      {m.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
