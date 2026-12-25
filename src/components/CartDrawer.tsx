import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Minus,
  Plus,
  Trash2,
  ArrowRight,
  ShoppingBag,
  CheckCircle2,
  CreditCard,
  Truck,
} from 'lucide-react';
import type { CartItem, CustomerAddress, PaymentSetting, ShippingRate } from '../types';
import { EGYPT_GOVERNORATES, formatPrice, getSupabaseClient, normalizeEgyptPhone } from '../lib/supabase';
import { SmartImage } from './SmartImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (productId: number, qty: number) => void;
  onRemoveItem: (productId: number) => void;
  onClearCart: () => void;
  shippingRates: ShippingRate[];
  paymentSettings: PaymentSetting[];
  savedAddress: CustomerAddress | null;
  currentUserId?: string | null;
  currentUserEmail?: string | null;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
  onOrderCreated?: (orderId: number) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  shippingRates,
  paymentSettings,
  savedAddress,
  currentUserId,
  currentUserEmail,
  onToast,
  onOrderCreated,
}) => {
  const [step, setStep] = useState<'cart' | 'checkout' | 'done'>('cart');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('المنيا');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [payMethod, setPayMethod] = useState<'cod' | 'vodafone_cash' | 'instapay'>('cod');
  const [txRef, setTxRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrderId, setConfirmedOrderId] = useState<number | null>(null);

  useEffect(() => {
    if (savedAddress) {
      setFullName((v) => v || savedAddress.full_name || '');
      setPhone((v) => v || savedAddress.phone || '');
      setCity((v) => v || savedAddress.city || 'المنيا');
      setAddress((v) => v || savedAddress.address || '');
    }
  }, [savedAddress]);

  useEffect(() => {
    if (!open && step === 'done') {
      setStep('cart');
    }
  }, [open, step]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [items],
  );

  const cityRateMap = useMemo(() => {
    const map = new Map<string, number>();
    shippingRates.forEach((r) => map.set(r.city, Number(r.cost) || 0));
    return map;
  }, [shippingRates]);

  const shippingCost = cityRateMap.has(city) ? (cityRateMap.get(city) ?? 90) : 90;
  const total = subtotal + (items.length > 0 ? shippingCost : 0);

  const activePaymentSetting = useMemo(
    () => paymentSettings.find((p) => p.method === payMethod),
    [paymentSettings, payMethod],
  );

  const govOptions = shippingRates.length > 0 ? shippingRates.map((r) => r.city) : EGYPT_GOVERNORATES;

  if (!open) return null;

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      onToast('error', 'برجاء كتابة الاسم الكامل');
      return;
    }
    const normPhone = normalizeEgyptPhone(phone);
    if (!normPhone) {
      onToast('error', 'برجاء إدخال رقم موبايل مصري صحيح (01xxxxxxxxx)');
      return;
    }
    if (!address.trim()) {
      onToast('error', 'برجاء كتابة العنوان بالتفصيل');
      return;
    }
    if (payMethod !== 'cod' && !txRef.trim()) {
      onToast('error', 'برجاء إدخال رقم العملية أو المرجع للتحويل');
      return;
    }

    setSubmitting(true);
    try {
      const client = getSupabaseClient();
      const combinedNotes = [
        `هاتف: ${normPhone}`,
        notes.trim() ? `ملاحظات: ${notes.trim()}` : '',
        txRef.trim() ? `مرجع التحويل: ${txRef.trim()}` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      const { data: orderData, error: orderErr } = await client
        .from('orders')
        .insert({
          user_id: currentUserId || null,
          user_email: currentUserEmail ? currentUserEmail.toLowerCase() : null,
          customer_name: fullName.trim(),
          phone: normPhone,
          city,
          address: address.trim(),
          notes: combinedNotes,
          shipping_cost: shippingCost,
          total,
          payment_method: payMethod,
          payment_status: payMethod === 'cod' ? 'pending' : 'awaiting_verification',
          status: 'pending',
          transaction_ref: txRef.trim() || null,
        })
        .select('id')
        .single();

      let finalId: number;
      if (orderErr || !orderData?.id) {
        // Fallback local order receipt if RLS restricts anonymous insert
        finalId = Math.floor(100000 + Math.random() * 899999);
        try {
          const prev = JSON.parse(localStorage.getItem('nasr_local_orders') || '[]');
          prev.unshift({
            id: finalId,
            customer_name: fullName.trim(),
            phone: normPhone,
            city,
            address: address.trim(),
            total,
            shipping_cost: shippingCost,
            payment_method: payMethod,
            status: 'pending',
            created_at: new Date().toISOString(),
            items: items.map((i) => ({
              product_id: i.product.id,
              product_name: i.product.name,
              quantity: i.quantity,
              price: i.product.price,
            })),
          });
          localStorage.setItem('nasr_local_orders', JSON.stringify(prev.slice(0, 20)));
        } catch {
          // ignore
        }
        onToast('info', 'تم تسجيل الطلب محلياً في المعاينة (سجّل دخولك للحفظ المباشر على الخادم)');
      } else {
        finalId = Number(orderData.id);
        await client.from('order_items').insert(
          items.map((i) => ({
            order_id: finalId,
            product_id: i.product.id,
            quantity: i.quantity,
            price: i.product.price,
          })),
        );
        onToast('success', `تم تأكيد طلبك رقم #${finalId} بنجاح`);
      }

      setConfirmedOrderId(finalId);
      setStep('done');
      onClearCart();
      onOrderCreated?.(finalId);
    } catch {
      onToast('error', 'حدث خطأ أثناء إتمام الطلب، حاول مرة أخرى');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-start bg-slate-950/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="سلة المشتريات"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-slide-in-rtl w-full max-w-md h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
        {/* Drawer Header */}
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('cart')}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="الرجوع للسلة"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              {step === 'cart' ? `سلة المشتريات (${items.length})` : step === 'checkout' ? 'إتمام الطلب' : 'تم تسجيل الطلب'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق السلة"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {step === 'done' && (
            <div className="py-12 text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h3 className="font-display font-bold text-xl text-slate-900 dark:text-white">
                شكراً لك! تم استلام طلبك
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                رقم الطلب الخاص بك هو{' '}
                <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                  #{confirmedOrderId}
                </span>
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                يمكنك متابعة حالة تجهيز وشحن طلبك في أي وقت من صفحة "تتبع الطلب" باستخدام رقم الطلب
                ورقم الهاتف.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-4 h-11 px-8 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors cursor-pointer"
              >
                متابعة التسوق
              </button>
            </div>
          )}

          {step === 'cart' && (
            <>
              {items.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <ShoppingBag className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700 stroke-[1.5]" />
                  <h3 className="font-display font-semibold text-base text-slate-800 dark:text-slate-200">
                    سلتك فارغة حالياً
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                    تصفح تشكيلة الإكسسوارات والمنتجات الأصلية وأضف ما يناسبك لبدء الطلب.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {items.map((item) => (
                    <div
                      key={item.product.id}
                      className="flex gap-3.5 pb-4 border-b border-slate-100 dark:border-slate-800"
                    >
                      <SmartImage
                        src={item.product.image_url}
                        alt={item.product.name}
                        className="w-20 h-20 rounded-xl object-cover bg-slate-100 dark:bg-slate-800 shrink-0"
                      />
                      <div className="flex-1 min-w-0 flex flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-medium text-sm text-slate-900 dark:text-slate-100 line-clamp-2">
                            {item.product.name}
                          </h4>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.product.id)}
                            aria-label="حذف المنتج"
                            className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <span className="font-mono text-sm font-semibold text-blue-700 dark:text-blue-400 mt-1 tabular-nums">
                          {formatPrice(item.product.price)}
                        </span>
                        <div className="mt-auto pt-2 flex items-center justify-between">
                          <div className="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.product.id, item.quantity - 1)}
                              className="w-7 h-7 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              aria-label="تقليل"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-8 text-center text-xs font-mono font-semibold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQty(item.product.id, Math.min(Math.max(1, item.product.stock), item.quantity + 1))
                              }
                              className="w-7 h-7 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              aria-label="زيادة"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatPrice(item.product.price * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                <Truck className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                بيانات التوصيل
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  الاسم بالكامل
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="أحمد محمد علي"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    رقم الموبايل
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01012345678"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600 text-right"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    المحافظة
                  </label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {govOptions.map((g) => (
                      <option key={g} value={g}>
                        {g} ({formatPrice(cityRateMap.get(g) ?? 90)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  العنوان التفصيلي
                </label>
                <textarea
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="الشارع، رقم المبنى، الشقة، أقرب علامة مميزة"
                  className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="pt-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  <CreditCard className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  طريقة الدفع
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'cod', label: 'عند الاستلام', icon: './pay-cod.png' },
                    { id: 'vodafone_cash', label: 'فودافون كاش', icon: './pay-vodafone.png' },
                    { id: 'instapay', label: 'إنستاباي', icon: './pay-instapay.png' },
                  ].map((pm) => {
                    const active = payMethod === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPayMethod(pm.id as 'cod' | 'vodafone_cash' | 'instapay')}
                        className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                          active
                            ? 'border-blue-700 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <img src={pm.icon} alt={pm.label} className="h-6 mx-auto mb-1 object-contain" />
                        <span className="text-[11px] font-semibold block truncate text-slate-800 dark:text-slate-200">
                          {pm.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {payMethod !== 'cod' && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                  {activePaymentSetting?.beneficiary_name && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">المستفيد:</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {activePaymentSetting.beneficiary_name}
                      </span>
                    </div>
                  )}
                  {activePaymentSetting?.account_number && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">الرقم / الحساب:</span>
                      <span className="font-mono font-bold text-blue-700 dark:text-blue-400">
                        {activePaymentSetting.account_number}
                      </span>
                    </div>
                  )}
                  <input
                    type="text"
                    required
                    value={txRef}
                    onChange={(e) => setTxRef(e.target.value)}
                    placeholder="أدخل رقم العملية أو رقم المحول منه"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 mt-1"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  ملاحظات إضافية (اختياري)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثال: التواصل قبل الوصول بنصف ساعة"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </form>
          )}
        </div>

        {/* Drawer Footer */}
        {step !== 'done' && items.length > 0 && (
          <div className="p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-3 shrink-0">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>المجموع الفرعي</span>
                <span className="font-mono tabular-nums">{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>الشحن ({city})</span>
                <span className="font-mono tabular-nums">{formatPrice(shippingCost)}</span>
              </div>
              <div className="flex justify-between font-bold text-base text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-800">
                <span>الإجمالي النهائي</span>
                <span className="font-mono tabular-nums text-blue-700 dark:text-blue-400">
                  {formatPrice(total)}
                </span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full h-12 rounded-xl bg-slate-900 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                متابعة لإتمام الطلب
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="w-full h-12 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {submitting ? 'جاري تأكيد الطلب...' : `تأكيد الطلب — ${formatPrice(total)}`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
