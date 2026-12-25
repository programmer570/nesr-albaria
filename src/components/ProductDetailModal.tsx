import React, { useEffect, useState } from 'react';
import {
  X,
  Heart,
  ShoppingBag,
  Minus,
  Plus,
  Star,
  ShieldCheck,
  Truck,
  Send,
  MessageCircle,
} from 'lucide-react';
import type { Product, Review, StoreDisplayMode } from '../types';
import { formatDateAr, formatPrice } from '../lib/supabase';
import { buildWhatsAppUrl, fetchProductReviews, submitProductReview } from '../lib/storeData';
import { SmartImage } from './SmartImage';

interface ProductDetailModalProps {
  product: Product | null;
  displayMode: StoreDisplayMode;
  onClose: () => void;
  wished: boolean;
  onToggleWish: (id: number) => void;
  onAddToCart: (product: Product, qty: number) => void;
  onBuyNow: (product: Product, qty: number) => void;
  currentUserId?: string | null;
  currentUserName?: string | null;
  onRequestAuth: () => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  displayMode,
  onClose,
  wished,
  onToggleWish,
  onAddToCart,
  onBuyNow,
  currentUserId,
  currentUserName,
  onRequestAuth,
  onToast,
}) => {
  const [selectedImgIdx, setSelectedImgIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!product) return;
    setSelectedImgIdx(0);
    setQty(1);
    setLoadingReviews(true);
    fetchProductReviews(product.id)
      .then((rows) => setReviews(rows))
      .finally(() => setLoadingReviews(false));
  }, [product]);

  if (!product) return null;

  const isExh = displayMode === 'exhibition';
  const images =
    product.gallery && product.gallery.length > 0
      ? product.gallery
      : product.image_url
        ? [product.image_url]
        : [];
  const activeImg = images[selectedImgIdx] || product.image_url;
  const outOfStock = product.stock <= 0;
  const hasDiscount =
    typeof product.old_price === 'number' && product.old_price > product.price;
  const discountPct = hasDiscount
    ? Math.round((((product.old_price as number) - product.price) / (product.old_price as number)) * 100)
    : 0;
  const avgRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) / reviews.length
      : null;

  const waUrl = buildWhatsAppUrl(
    `مرحباً أ/ يوسف شحاته، أرغب في معرفة سعر وتفاصيل المنتج في معرض نسر البرية:\n• ${product.name}\n• الكمية المطلوبة: ${qty}${discountPct > 0 ? `\n• عرض خصم ${discountPct}%` : ''}`,
  );

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequestAuth();
      return;
    }
    if (!commentInput.trim()) {
      onToast('info', 'اكتب تعليقك أولاً قبل الإرسال');
      return;
    }
    setSubmittingReview(true);
    try {
      const { error } = await submitProductReview({
        product_id: product.id,
        user_id: currentUserId,
        user_name: currentUserName || 'عميل نسر البرية',
        rating: ratingInput,
        comment: commentInput.trim(),
      });
      if (error) {
        onToast('error', 'تعذر نشر التقييم الآن، حاول مرة أخرى');
      } else {
        setReviews((prev) => [
          {
            product_id: product.id,
            user_name: currentUserName || 'عميل نسر البرية',
            rating: ratingInput,
            comment: commentInput.trim(),
            created_at: new Date().toISOString(),
          },
          ...prev,
        ]);
        setCommentInput('');
        setRatingInput(5);
        onToast('success', 'تم إضافة تقييمك بنجاح');
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-6 bg-slate-950/60 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-5xl bg-white dark:bg-slate-900 sm:rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
            <span>{product.category || 'عام'}</span>
            {product.subcat && (
              <>
                <span aria-hidden="true">/</span>
                <span>{product.subcat}</span>
              </>
            )}
            <span aria-hidden="true">/</span>
            <span className="font-mono tabular-nums text-slate-400">#{product.id}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-3">
              <div className="aspect-square rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800">
                <SmartImage
                  src={activeImg}
                  alt={product.name}
                  fallbackLabel={product.category}
                  loading="eager"
                  className="w-full h-full object-cover"
                />
              </div>

              {images.length > 1 && (
                <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                  {images.map((imgUrl, idx) => (
                    <button
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      onClick={() => setSelectedImgIdx(idx)}
                      className={`w-16 h-16 shrink-0 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                        idx === selectedImgIdx
                          ? 'border-blue-700 dark:border-blue-500 ring-2 ring-blue-700/20'
                          : 'border-slate-200 dark:border-slate-700 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <SmartImage src={imgUrl} alt={`${product.name} صورة ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 flex flex-col">
              <h2 className="font-display font-bold text-2xl sm:text-3xl leading-snug text-slate-900 dark:text-white">
                {product.name}
              </h2>

              <div className="flex flex-wrap items-center gap-3 mt-3 text-sm">
                {!isExh ? (
                  <>
                    <span className="font-mono font-bold text-2xl text-blue-700 dark:text-blue-400 tabular-nums">
                      {formatPrice(product.price)}
                    </span>
                    {hasDiscount && (
                      <span className="font-mono text-sm text-slate-400 line-through tabular-nums">
                        {formatPrice(product.old_price as number)}
                      </span>
                    )}
                  </>
                ) : (
                  discountPct > 0 && (
                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                      عرض خاص بخصم {discountPct}%
                    </span>
                  )
                )}

                <span
                  className={`font-medium ${
                    outOfStock
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {outOfStock ? 'غير متوفر حالياً' : `متوفر (${product.stock} قطعة)`}
                </span>

                {avgRating !== null && (
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium tabular-nums">
                    <Star className="w-4 h-4 fill-current" />
                    {avgRating.toFixed(1)} ({reviews.length})
                  </span>
                )}
              </div>

              {product.description && (
                <p className="mt-5 text-sm leading-7 text-slate-600 dark:text-slate-300 whitespace-pre-line">
                  {product.description}
                </p>
              )}

              <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center gap-4">
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">الكمية:</span>
                  <div className="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden bg-slate-50 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="تقليل الكمية"
                      className="w-10 h-10 flex items-center justify-center hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-12 text-center font-mono font-semibold text-sm tabular-nums">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                      aria-label="زيادة الكمية"
                      className="w-10 h-10 flex items-center justify-center hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  {!isExh && (
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      الإجمالي: {formatPrice(product.price * qty)}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-3">
                  {isExh ? (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-w-[200px] h-12 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                    >
                      <MessageCircle className="w-5 h-5" />
                      تواصل عبر واتساب للسعر والطلب
                    </a>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => {
                          onAddToCart(product, qty);
                          onClose();
                        }}
                        className="flex-1 min-w-[160px] h-12 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ShoppingBag className="w-4 h-4" />
                        أضف إلى السلة
                      </button>
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => {
                          onBuyNow(product, qty);
                          onClose();
                        }}
                        className="flex-1 min-w-[140px] h-12 px-5 rounded-xl border border-blue-700 dark:border-blue-500 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 disabled:opacity-40 text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                      >
                        شراء فوري
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleWish(product.id)}
                    aria-label="المفضلة"
                    className={`w-12 h-12 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                      wished
                        ? 'border-rose-600 bg-rose-50 text-rose-600 dark:bg-rose-950/40'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-rose-300 hover:text-rose-600'
                    }`}
                  >
                    <Heart className={`w-5 h-5 ${wished ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 text-xs text-slate-600 dark:text-slate-400">
                  {isExh ? (
                    <>
                      <div className="flex items-center gap-2">
                        <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>استفسار وحجز عبر واتساب</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                        <span>معاينة وفحص جودة بالمعرض</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <Truck className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                        <span>توصيل خلال 2-5 أيام عمل</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                        <span>فحص وجودة قبل التسليم</span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Reviews */}
              <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800">
                <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-4">
                  تقييمات العملاء ({reviews.length})
                </h3>

                <form
                  onSubmit={handleSubmitReview}
                  className="mb-5 space-y-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-200/70 dark:border-slate-800"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">تقييمك:</span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRatingInput(star)}
                          className="p-0.5 cursor-pointer"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              star <= ratingInput
                                ? 'text-amber-500 fill-amber-500'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                      placeholder={currentUserId ? 'شاركنا رأيك في المنتج...' : 'سجل دخولك لإضافة تقييم...'}
                      className="flex-1 h-10 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="h-10 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {currentUserId ? 'إرسال' : 'دخول'}
                    </button>
                  </div>
                </form>

                {loadingReviews ? (
                  <p className="text-xs text-slate-400">جاري تحميل التقييمات...</p>
                ) : reviews.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    لا توجد تقييمات بعد — كن أول من يقيّم هذا المنتج.
                  </p>
                ) : (
                  <div className="space-y-3 max-h-48 overflow-y-auto pl-1">
                    {reviews.map((rev, i) => (
                      <div key={rev.id || i} className="pb-3 border-b border-slate-100 dark:border-slate-800 last:border-0">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">{rev.user_name || 'عميل'}</span>
                          <span className="text-slate-400">{formatDateAr(rev.created_at)}</span>
                        </div>
                        <div className="flex items-center gap-0.5 mb-1">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3 h-3 ${
                                s <= rev.rating ? 'text-amber-500 fill-amber-500' : 'text-slate-300 dark:text-slate-600'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{rev.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
