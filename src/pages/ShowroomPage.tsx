import React, { useState } from 'react';
import { Play, X, Maximize2, ArrowLeft } from 'lucide-react';
import type { BillboardAd, ExclusiveVideo, Product, StoreDisplayMode } from '../types';
import { formatPrice, getLocalImageFallback } from '../lib/supabase';
import { SmartImage } from '../components/SmartImage';
import showroomBanner from '../assets/images/showroom_gallery_banner_1797637821565.jpg';

interface ShowroomPageProps {
  displayMode?: StoreDisplayMode;
  products: Product[];
  ads: BillboardAd[];
  videos: ExclusiveVideo[];
  onOpenDetail: (p: Product) => void;
  onGoStore: () => void;
}

export const ShowroomPage: React.FC<ShowroomPageProps> = ({
  displayMode = 'store',
  products,
  ads,
  videos,
  onOpenDetail,
  onGoStore,
}) => {
  const isExh = displayMode === 'exhibition';
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [lightboxTitle, setLightboxTitle] = useState<string>('');

  const visibleVideos = videos.filter((v) => !v.hidden && v.url);
  const featuredItems = products.filter((p) => p.is_active !== false && p.image_url).slice(0, 12);

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-14">
      {/* Architectural Showroom Hero */}
      <section className="relative rounded-2xl overflow-hidden min-h-[320px] sm:min-h-[400px] flex items-end bg-slate-900">
        <img
          src={showroomBanner}
          alt="معرض نسر البرية الرسمي"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent" />
        <div className="relative p-7 sm:p-12 max-w-2xl space-y-3 text-white">
          <span className="text-xs font-semibold text-blue-300 block">معرض نسر البرية المرئي</span>
          <h1 className="font-display font-bold text-3xl sm:text-5xl leading-tight">
            {isExh ? 'شاهد التفاصيل الحقيقية قبل الاستفسار' : 'شاهد التفاصيل الحقيقية قبل الشراء'}
          </h1>
          <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-xl">
            جولة مرئية عالية الدقة داخل أحدث التشكيلات، العروض الإعلانية، والفيديوهات الحصرية للمنتجات
            الأصلية في المعرض.
          </p>
          <button
            type="button"
            onClick={onGoStore}
            className="mt-2 h-11 px-6 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            {isExh ? 'تصفح المعرض' : 'تسوق المعروضات'}
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Exclusive Videos Cinema */}
      {visibleVideos.length > 0 && (
        <section className="space-y-6">
          <div>
            <h2 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
              فيديوهات حصرية من المعرض
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              استعراض عملي مباشر للخامات والأداء
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {visibleVideos.map((vid, idx) => {
              const localSrc = getLocalImageFallback(vid.url);
              return (
                <div
                  key={vid.id || idx}
                  className="rounded-2xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-sm"
                >
                  <div className="aspect-video relative bg-black">
                    <video
                      controls
                      preload="metadata"
                      playsInline
                      className="w-full h-full object-cover"
                    >
                      <source src={vid.url} type="video/mp4" />
                      {localSrc && <source src={localSrc} type="video/mp4" />}
                    </video>
                  </div>
                  <div className="px-5 py-3.5 bg-white dark:bg-slate-900 flex items-center justify-between text-sm">
                    <span className="font-display font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <Play className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                      {vid.title || `استعراض حصري ${idx + 1}`}
                    </span>
                    <span className="text-xs text-slate-400">فيديو المعرض</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Billboard / Campaigns Showcase */}
      {ads.length > 0 && (
        <section className="space-y-6">
          <div>
            <h2 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
              حملات وعروض مميزة
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              اضغط على أي صورة لعرضها بالحجم الكامل
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {ads.map((ad) => (
              <button
                key={ad.id}
                type="button"
                onClick={() => {
                  setLightboxUrl(ad.url);
                  setLightboxTitle(ad.title || 'عرض مميز من نسر البرية');
                }}
                className="group relative aspect-[16/9] rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer text-right"
              >
                <SmartImage
                  src={ad.url}
                  alt={ad.title || 'إعلان نسر البرية'}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                  <span className="w-11 h-11 rounded-full bg-white/90 text-slate-900 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                    <Maximize2 className="w-5 h-5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Curated Gallery Wall */}
      <section className="space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
              مختارات المعرض
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isExh
                ? 'اضغط على أي قطعة لاستعراض تفاصيلها والاستفسار عبر واتساب'
                : 'اضغط على أي قطعة لاستعراض تفاصيلها وشرائها مباشرة'}
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {featuredItems.length} قطعة معروضة
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {featuredItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenDetail(item)}
              className="group relative aspect-square rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-right cursor-pointer"
            >
              <SmartImage
                src={item.image_url}
                alt={item.name}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent opacity-90 group-hover:opacity-100 transition-opacity" />
              <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                <span className="text-[11px] text-slate-300 block mb-0.5 truncate">
                  {item.category}
                </span>
                <h3 className="font-display font-semibold text-sm line-clamp-1">{item.name}</h3>
                {!isExh ? (
                  <span className="font-mono text-xs text-blue-300 font-semibold mt-1 block tabular-nums">
                    {formatPrice(item.price)}
                  </span>
                ) : (
                  <span className="text-[11px] text-emerald-300 font-semibold mt-1 block">
                    اضغط للتفاصيل والاستفسار
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Lightbox Modal */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="إغلاق الصورة"
            className="absolute top-5 left-5 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="max-w-5xl w-full text-center space-y-3" onClick={(e) => e.stopPropagation()}>
            <SmartImage
              src={lightboxUrl}
              alt={lightboxTitle}
              className="max-h-[80vh] mx-auto rounded-xl object-contain"
            />
            {lightboxTitle && <p className="text-sm text-slate-200 font-medium">{lightboxTitle}</p>}
          </div>
        </div>
      )}
    </div>
  );
};
