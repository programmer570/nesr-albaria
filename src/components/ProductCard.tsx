import React from 'react';
import { Heart, Plus, Eye, MessageCircle } from 'lucide-react';
import type { Product, StoreDisplayMode } from '../types';
import { formatPrice } from '../lib/supabase';
import { buildWhatsAppUrl } from '../lib/storeData';
import { SmartImage } from './SmartImage';

interface ProductCardProps {
  product: Product;
  displayMode: StoreDisplayMode;
  wished: boolean;
  onToggleWish: (id: number) => void;
  onAddToCart: (product: Product) => void;
  onOpenDetail: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  displayMode,
  wished,
  onToggleWish,
  onAddToCart,
  onOpenDetail,
}) => {
  const isExh = displayMode === 'exhibition';
  const outOfStock = product.stock <= 0;
  const lowStock = product.stock > 0 && product.stock <= 5;
  const hasDiscount =
    typeof product.old_price === 'number' && product.old_price > product.price;
  const discountPct = hasDiscount
    ? Math.round((((product.old_price as number) - product.price) / (product.old_price as number)) * 100)
    : 0;

  const waInquiryUrl = buildWhatsAppUrl(
    `مرحباً أ/ يوسف شحاته، أستفسر عن المنتج في معرض نسر البرية:\n• ${product.name}\n• القسم: ${product.category || 'عام'}${discountPct > 0 ? `\n• عرض خصم ${discountPct}%` : ''}`,
  );

  return (
    <article className="group flex flex-col h-full bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-200/60 dark:hover:shadow-black/30">
      {/* Image Canvas */}
      <div className="relative aspect-square bg-slate-100/70 dark:bg-slate-800/50 overflow-hidden">
        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className="w-full h-full block cursor-pointer focus-visible:outline-none"
          aria-label={`عرض تفاصيل ${product.name}`}
        >
          <SmartImage
            src={product.image_url}
            alt={product.name}
            fallbackLabel={product.category}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        </button>

        {/* Wishlist Trigger */}
        <button
          type="button"
          onClick={() => onToggleWish(product.id)}
          aria-label={wished ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
          className={`absolute top-3 left-3 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer ${
            wished
              ? 'bg-rose-600 text-white'
              : 'bg-white/85 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 hover:text-rose-600'
          }`}
        >
          <Heart className={`w-4 h-4 ${wished ? 'fill-current' : ''}`} />
        </button>

        {/* Single subtle discount tag if applicable */}
        {discountPct > 0 && (
          <span className="absolute top-3 right-3 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-mono font-bold tabular-nums">
            -{discountPct}%
          </span>
        )}

        {/* Hover Quick View */}
        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className="hidden sm:flex items-center gap-1.5 absolute bottom-3 inset-x-3 justify-center py-2 rounded-lg bg-white/95 dark:bg-slate-950/90 text-slate-900 dark:text-white text-xs font-semibold opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 shadow-sm cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          معاينة التفاصيل
        </button>
      </div>

      {/* Content */}
      <div className="flex flex-col flex-1 p-4">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5 truncate">
          <span className="truncate">{product.category || 'عام'}</span>
          {product.subcat && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{product.subcat}</span>
            </>
          )}
          {product.is_exclusive && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-blue-700 dark:text-blue-400 font-semibold">حصري</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className="text-right font-display font-semibold text-sm sm:text-[15px] leading-snug text-slate-900 dark:text-slate-100 hover:text-blue-700 dark:hover:text-blue-400 transition-colors line-clamp-2 min-h-[2.6em] cursor-pointer"
        >
          {product.name}
        </button>

        {/* Footer differs cleanly between Store Mode & Exhibition Mode */}
        {isExh ? (
          <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800/80">
            <span
              className={`text-[11px] font-medium ${
                outOfStock
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {outOfStock ? 'غير متوفر حالياً' : 'متوفر بالمعرض'}
            </span>
            <a
              href={waInquiryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>استفسار واتساب</span>
            </a>
          </div>
        ) : (
          <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800/80">
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-bold text-base text-slate-900 dark:text-white tabular-nums">
                  {formatPrice(product.price)}
                </span>
                {hasDiscount && (
                  <span className="font-mono text-[11px] text-slate-400 line-through tabular-nums">
                    {formatPrice(product.old_price as number)}
                  </span>
                )}
              </div>
              <span
                className={`text-[11px] font-medium ${
                  outOfStock
                    ? 'text-rose-600 dark:text-rose-400'
                    : lowStock
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {outOfStock ? 'نفد المخزون' : lowStock ? `متبقي ${product.stock} قطع` : 'متوفر للشحن'}
              </span>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => onAddToCart(product)}
              aria-label={`أضف ${product.name} للسلة`}
              className="h-9 px-3 rounded-lg bg-slate-900 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-600 text-white text-xs font-semibold flex items-center gap-1 transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4" />
              <span>أضف</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
};
