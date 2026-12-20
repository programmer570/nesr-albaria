import React, { useEffect, useState } from 'react';
import { ChevronRight, ChevronLeft, Maximize2, X } from 'lucide-react';
import type { BillboardAd } from '../types';
import { SmartImage } from './SmartImage';

interface BillboardAdsCarouselProps {
  ads: BillboardAd[];
}

export const BillboardAdsCarousel: React.FC<BillboardAdsCarouselProps> = ({ ads }) => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [lightbox, setLightbox] = useState<BillboardAd | null>(null);

  const count = ads.length;

  useEffect(() => {
    if (count <= 1 || paused || lightbox) return;
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % count);
    }, 4500);
    return () => clearInterval(timer);
  }, [count, paused, lightbox]);

  useEffect(() => {
    if (index >= count && count > 0) setIndex(0);
  }, [count, index]);

  if (count === 0) return null;

  const activeAd = ads[index] || ads[0];
  const prev = () => setIndex((i) => (i - 1 + count) % count);
  const next = () => setIndex((i) => (i + 1) % count);

  return (
    <section className="space-y-3" aria-label="شاشة الإعلانات والعروض">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white">
            شاشة الإعلانات والعروض
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            أحدث الإعلانات والتنويهات المباشرة من نسر البرية
          </p>
        </div>
        {count > 1 && (
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {index + 1} / {count}
          </span>
        )}
      </div>

      <div
        className="group relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-sm"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className="relative aspect-[16/7] sm:aspect-[21/8] min-h-[190px] max-h-[420px] w-full">
          <SmartImage
            src={activeAd.url}
            alt={activeAd.title || 'إعلان نسر البرية'}
            loading="eager"
            className="w-full h-full object-cover transition-opacity duration-500"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent pointer-events-none" />

          {activeAd.title && (
            <div className="absolute bottom-5 right-6 left-16 text-white">
              <p className="font-display font-bold text-base sm:text-2xl drop-shadow-sm">
                {activeAd.title}
              </p>
            </div>
          )}

          {/* Fullscreen / Link Action */}
          <button
            type="button"
            onClick={() => setLightbox(activeAd)}
            aria-label="تكبير الإعلان"
            className="absolute top-3 left-3 w-9 h-9 rounded-full bg-slate-950/60 hover:bg-slate-950/85 text-white backdrop-blur-sm flex items-center justify-center transition-colors cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          {/* Controls */}
          {count > 1 && (
            <>
              <button
                type="button"
                onClick={prev}
                aria-label="الإعلان السابق"
                className="absolute top-1/2 -translate-y-1/2 right-3 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-slate-900 shadow-md flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={next}
                aria-label="الإعلان التالي"
                className="absolute top-1/2 -translate-y-1/2 left-3 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-slate-900 shadow-md flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
                {ads.map((ad, i) => (
                  <button
                    key={ad.id}
                    type="button"
                    aria-label={`الانتقال إلى الإعلان ${i + 1}`}
                    onClick={() => setIndex(i)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      i === index ? 'w-7 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="إغلاق الإعلان"
            className="absolute top-5 left-5 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="max-w-5xl w-full text-center space-y-3" onClick={(e) => e.stopPropagation()}>
            <SmartImage
              src={lightbox.url}
              alt={lightbox.title || 'إعلان نسر البرية'}
              className="max-h-[82vh] mx-auto rounded-xl object-contain"
            />
            {lightbox.title && <p className="text-sm text-slate-200 font-medium">{lightbox.title}</p>}
            {lightbox.link && (
              <a
                href={lightbox.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center h-10 px-6 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
              >
                فتح الرابط
              </a>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
