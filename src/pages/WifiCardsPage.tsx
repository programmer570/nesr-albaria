import React, { useState } from 'react';
import { Wifi, ArrowRight, MessageCircle, Check, X } from 'lucide-react';
import type { StoreDisplayMode, WifiConfig, WifiCardType } from '../types';
import { formatPrice } from '../lib/supabase';
import { buildWhatsAppUrl } from '../lib/storeData';
import { SmartImage } from '../components/SmartImage';

interface WifiCardsPageProps {
  displayMode?: StoreDisplayMode;
  wifiConfig: WifiConfig;
  onBack: () => void;
}

export const WifiCardsPage: React.FC<WifiCardsPageProps> = ({
  displayMode = 'store',
  wifiConfig,
  onBack,
}) => {
  const isExh = displayMode === 'exhibition';
  const [selectedCard, setSelectedCard] = useState<WifiCardType | null>(null);
  const activePosters = wifiConfig.images.filter((img) => !img.hidden);
  const cards = wifiConfig.types || [];

  const getOrderUrl = (card: WifiCardType) =>
    buildWhatsAppUrl(
      `مرحباً أ/ يوسف شحاته، أريد شراء كارت واي فاي من نسر البرية:\n• ${card.name}${card.price ? `\n• السعر: ${card.price} جنيه` : ''}`,
    );

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          {isExh ? 'العودة للمعرض' : 'العودة للمتجر'}
        </button>
        <span className="font-mono text-xs text-slate-500 tabular-nums">
          {cards.length} باقة واي فاي متاحة
        </span>
      </div>

      {/* Hero Poster */}
      <section className="rounded-2xl overflow-hidden bg-slate-900 text-white border border-slate-800 grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-6 p-7 sm:p-12 flex flex-col justify-center space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-400">
            <Wifi className="w-4 h-4" />
            كروت الواي فاي · مينا نت (MenaNet)
          </div>
          <h1 className="font-display font-bold text-3xl sm:text-4xl leading-tight">
            اختر كارت الواي فاي المناسب لاستهلاكك
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-lg">
            كروت إنترنت عالية السرعة صالحة لمدة 30 يوم بتغطية قوية ومستقرة. اختر الباقة واطلب
            التفعيل أو الكود فوراً عبر واتساب.
          </p>
          <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5"><Check className="w-4 h-4 text-emerald-400" />صلاحية 30 يوم</span>
            <span className="inline-flex items-center gap-1.5"><Check className="w-4 h-4 text-emerald-400" />تسليم فوري للكود</span>
            <span className="inline-flex items-center gap-1.5"><Check className="w-4 h-4 text-emerald-400" />تغطية وسرعة ثابتة</span>
          </div>
        </div>
        <div className="lg:col-span-6 relative min-h-[240px] bg-slate-950">
          {activePosters[0]?.image_url ? (
            <SmartImage
              src={activePosters[0].image_url}
              alt="كروت واي فاي مينا نت"
              loading="eager"
              className="w-full h-full lg:absolute lg:inset-0 object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-12 text-blue-400">
              <Wifi className="w-24 h-24 stroke-[1.2]" />
            </div>
          )}
        </div>
      </section>

      {/* Cards Grid */}
      {cards.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
          <p className="font-display font-semibold text-base text-slate-800 dark:text-slate-200">
            لا توجد أنواع كروت واي فاي مضافة حالياً
          </p>
          <p className="text-xs text-slate-500">يمكن إضافتها بسهولة من لوحة الإدارة.</p>
        </div>
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {cards.map((card) => {
            const numericPrice = Number(card.price) || 0;
            return (
              <article
                key={card.id}
                className="group flex flex-col rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 transition-all hover:-translate-y-0.5 hover:shadow-lg"
              >
                <button
                  type="button"
                  onClick={() => setSelectedCard(card)}
                  className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden cursor-pointer block text-right"
                >
                  <SmartImage
                    src={card.image_url || activePosters[0]?.image_url}
                    alt={card.name}
                    fallbackLabel="مينا نت"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </button>
                <div className="p-5 flex flex-col flex-1 gap-3">
                  <div>
                    <span className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
                      مينا نت · صلاحية 30 يوم
                    </span>
                    <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white mt-1">
                      {card.name}
                    </h2>
                    {card.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed line-clamp-3 whitespace-pre-line">
                        {card.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-auto pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                    {numericPrice > 0 ? (
                      <span className="font-mono font-bold text-xl text-slate-900 dark:text-white tabular-nums">
                        {formatPrice(numericPrice)}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">اسأل عن السعر</span>
                    )}
                    <a
                      href={getOrderUrl(card)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
                    >
                      <MessageCircle className="w-4 h-4" />
                      اطلب الكارت
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Detail Modal */}
      {selectedCard && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedCard(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/10] bg-slate-100 dark:bg-slate-800">
              <SmartImage
                src={selectedCard.image_url || activePosters[0]?.image_url}
                alt={selectedCard.name}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setSelectedCard(null)}
                aria-label="إغلاق"
                className="absolute top-3 left-3 w-9 h-9 rounded-full bg-slate-950/70 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <h3 className="font-display font-bold text-xl text-slate-900 dark:text-white">
                {selectedCard.name}
              </h3>
              {selectedCard.description && (
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {selectedCard.description}
                </p>
              )}
              <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
                {Number(selectedCard.price) > 0 && (
                  <span className="font-mono font-bold text-2xl text-blue-700 dark:text-blue-400 tabular-nums">
                    {formatPrice(Number(selectedCard.price))}
                  </span>
                )}
                <a
                  href={getOrderUrl(selectedCard)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  اطلب عبر واتساب
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
