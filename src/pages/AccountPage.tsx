import React, { useEffect, useState } from 'react';
import { LogOut, MapPin, MessageCircle, Package, Save, User as UserIcon } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import type { CustomerAddress, Order, StoreDisplayMode } from '../types';
import { EGYPT_GOVERNORATES, formatDateAr, formatPrice, ORDER_STATUS_META } from '../lib/supabase';
import { buildWhatsAppUrl, fetchUserOrders, saveCustomerAddress } from '../lib/storeData';

interface AccountPageProps {
  displayMode?: StoreDisplayMode;
  user: User;
  savedAddress: CustomerAddress | null;
  onAddressSaved: (addr: CustomerAddress) => void;
  onSignOut: () => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const AccountPage: React.FC<AccountPageProps> = ({
  displayMode = 'store',
  user,
  savedAddress,
  onAddressSaved,
  onSignOut,
  onToast,
}) => {
  const isExh = displayMode === 'exhibition';
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState(savedAddress?.full_name || user.user_metadata?.full_name || '');
  const [phone, setPhone] = useState(savedAddress?.phone || user.phone || user.user_metadata?.phone_number || '');
  const [city, setCity] = useState(savedAddress?.city || 'المنيا');
  const [address, setAddress] = useState(savedAddress?.address || '');

  useEffect(() => {
    setLoadingOrders(true);
    fetchUserOrders(user.id, user.email)
      .then((rows) => setOrders(rows))
      .finally(() => setLoadingOrders(false));
  }, [user.id, user.email]);

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: CustomerAddress = {
        user_id: user.id,
        user_email: user.email?.toLowerCase() || null,
        full_name: fullName.trim(),
        phone: phone.trim(),
        city,
        address: address.trim(),
      };
      const { error } = await saveCustomerAddress(payload);
      if (error) {
        onToast('error', 'تعذر حفظ البيانات الآن');
      } else {
        onAddressSaved(payload);
        onToast('success', isExh ? 'تم حفظ بيانات التواصل بنجاح' : 'تم حفظ عنوان الشحن الافتراضي بنجاح');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 space-y-8">
      <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-slate-900 dark:bg-blue-600 text-white flex items-center justify-center">
            <UserIcon className="w-7 h-7" />
          </div>
          <div>
            <h1 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              {user.user_metadata?.full_name || user.email || user.phone || 'حساب العميل'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
              {user.email || user.phone || ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 dark:hover:bg-rose-950/30 text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          تسجيل الخروج
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Saved Address Form */}
        <form
          onSubmit={handleSaveAddress}
          className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2 font-display font-semibold text-base text-slate-900 dark:text-white">
            <MapPin className="w-5 h-5 text-blue-700 dark:text-blue-400" />
            {isExh ? 'بيانات التواصل المحفوظة' : 'عنوان الشحن المحفوظ'}
          </div>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="الاسم الكامل"
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
          <input
            type="tel"
            dir="ltr"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="01xxxxxxxxx"
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-right"
          />
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          >
            {EGYPT_GOVERNORATES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <textarea
            rows={3}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="العنوان التفصيلي"
            className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full h-11 rounded-xl bg-slate-900 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'جاري الحفظ...' : 'حفظ العنوان'}
          </button>
        </form>

        {/* Orders History (Store) or Exhibition Direct Inquiry Panel */}
        <div className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          {isExh ? (
            <div className="py-10 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <MessageCircle className="w-7 h-7" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  تواصل مباشر مع معرض نسر البرية
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  المعرض يعمل بنظام الكتالوج — استعرض أي منتج وتواصل معنا مباشرة عبر واتساب للاستفسار عن السعر والتوفر.
                </p>
              </div>
              <a
                href={buildWhatsAppUrl('مرحباً أ/ يوسف شحاته، أود الاستفسار عن منتجات معرض نسر البرية')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                تواصل عبر واتساب
              </a>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 font-display font-semibold text-base text-slate-900 dark:text-white">
                <Package className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                سجل طلباتي ({orders.length})
              </div>

              {loadingOrders ? (
                <p className="text-sm text-slate-400 py-8 text-center">جاري تحميل الطلبات...</p>
              ) : orders.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  لا توجد طلبات مرتبطة بهذا الحساب حتى الآن.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {orders.map((ord) => {
                    const m = ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.pending;
                    return (
                      <div key={ord.id} className="py-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <span className="font-mono font-bold text-sm text-slate-900 dark:text-white tabular-nums">
                            #{ord.id}
                          </span>
                          <span className="mx-2 text-slate-300 dark:text-slate-700">·</span>
                          <span className="text-xs text-slate-500">{formatDateAr(ord.created_at)}</span>
                          {ord.city && (
                            <>
                              <span className="mx-2 text-slate-300 dark:text-slate-700">·</span>
                              <span className="text-xs text-slate-500">{ord.city}</span>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold text-sm tabular-nums">{formatPrice(ord.total)}</span>
                          <span className={`px-2.5 py-1 rounded-md border text-xs font-semibold ${m.colorClass}`}>
                            {m.label}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
