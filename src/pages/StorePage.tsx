import React, { useMemo, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  ArrowLeft,
  Heart,
  Truck,
  ShieldCheck,
  CreditCard,
  X,
  Megaphone,
  Wifi,
  Zap,
  Sparkles,
  Flame,
  Play,
  MessageCircle,
} from 'lucide-react';
import type {
  BillboardAd,
  BroadcastAnnouncement,
  Category,
  ExclusiveVideo,
  Product,
  ServicePoster,
  StoreDisplayMode,
  StripVisibility,
  SubCategory,
  WifiConfig,
} from '../types';
import { getLocalImageFallback } from '../lib/supabase';
import { buildWhatsAppUrl } from '../lib/storeData';
import { ProductCard } from '../components/ProductCard';
import { SmartImage } from '../components/SmartImage';
import { BillboardAdsCarousel } from '../components/BillboardAdsCarousel';
import heroTechImg from '../assets/images/hero_flagship_tech_1797637820345.jpg';
import servicesVisualImg from '../assets/images/services_connectivity_visual_1797637821049.jpg';

interface StorePageProps {
  products: Product[];
  categories: Category[];
  subcategories: SubCategory[];
  hiddenCategories: string[];
  displayMode: StoreDisplayMode;
  ads: BillboardAd[];
  videos: ExclusiveVideo[];
  servicesPosters: ServicePoster[];
  wifiConfig: WifiConfig;
  stripVisibility: StripVisibility;
  broadcasts: BroadcastAnnouncement[];
  heroImage?: string | null;
  loading: boolean;
  wishlist: number[];
  onToggleWish: (id: number) => void;
  onAddToCart: (product: Product) => void;
  onOpenDetail: (product: Product) => void;
  onOpenShowroom: () => void;
  onOpenServices: () => void;
  onOpenWifi: () => void;
}

type SortKey = 'newest' | 'price_asc' | 'price_desc' | 'stock_desc';
type SpotlightFilter = 'all' | 'exclusive' | 'best_seller';

export const StorePage: React.FC<StorePageProps> = ({
  products,
  categories,
  subcategories,
  hiddenCategories,
  displayMode,
  ads,
  videos,
  servicesPosters,
  wifiConfig,
  stripVisibility,
  broadcasts,
  heroImage,
  loading,
  wishlist,
  onToggleWish,
  onAddToCart,
  onOpenDetail,
  onOpenShowroom,
  onOpenServices,
  onOpenWifi,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSubcat, setSelectedSubcat] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [onlyWishlist, setOnlyWishlist] = useState(false);
  const [spotlightFilter, setSpotlightFilter] = useState<SpotlightFilter>('all');
  const [dismissedBroadcastId, setDismissedBroadcastId] = useState<string | null>(null);

  const isExh = displayMode === 'exhibition';
  const latestBroadcast = broadcasts[0] || null;
  const broadcastKey = latestBroadcast?.uid || latestBroadcast?.id || latestBroadcast?.body || '';
  const showBroadcast = Boolean(latestBroadcast && broadcastKey && dismissedBroadcastId !== broadcastKey);

  const visibleCategories = useMemo(
    () => categories.filter((c) => !hiddenCategories.includes(c.name)),
    [categories, hiddenCategories],
  );

  const activeSubcategories = useMemo(() => {
    if (selectedCategory === 'all') return [];
    return subcategories.filter((s) => s.parent === selectedCategory);
  }, [subcategories, selectedCategory]);

  const activeServicesPoster = useMemo(
    () => servicesPosters.find((s) => !s.hidden && s.image_url) || null,
    [servicesPosters],
  );

  const activeWifiPoster = useMemo(
    () => wifiConfig.images.find((img) => !img.hidden && img.image_url) || null,
    [wifiConfig.images],
  );

  const visibleVideos = useMemo(
    () => videos.filter((v) => !v.hidden && v.url),
    [videos],
  );

  const exclusiveCount = useMemo(
    () => products.filter((p) => p.is_active !== false && p.is_exclusive).length,
    [products],
  );
  const bestSellerCount = useMemo(
    () => products.filter((p) => p.is_active !== false && p.is_best_seller).length,
    [products],
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = products.filter((p) => p.is_active !== false);

    if (selectedCategory !== 'all') {
      list = list.filter((p) => (p.category || '').trim() === selectedCategory);
    }
    if (selectedSubcat !== 'all') {
      list = list.filter((p) => (p.subcat || '').trim() === selectedSubcat);
    }
    if (spotlightFilter === 'exclusive') {
      list = list.filter((p) => p.is_exclusive);
    } else if (spotlightFilter === 'best_seller') {
      list = list.filter((p) => p.is_best_seller);
    }
    if (onlyInStock) {
      list = list.filter((p) => p.stock > 0);
    }
    if (onlyWishlist) {
      list = list.filter((p) => wishlist.includes(p.id));
    }
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q) ||
          (p.subcat || '').toLowerCase().includes(q),
      );
    }

    switch (sortBy) {
      case 'price_asc':
        return [...list].sort((a, b) => a.price - b.price);
      case 'price_desc':
        return [...list].sort((a, b) => b.price - a.price);
      case 'stock_desc':
        return [...list].sort((a, b) => b.stock - a.stock);
      default:
        return [...list].sort((a, b) => b.id - a.id);
    }
  }, [
    products,
    searchQuery,
    selectedCategory,
    selectedSubcat,
    spotlightFilter,
    sortBy,
    onlyInStock,
    onlyWishlist,
    wishlist,
  ]);

  const handleSelectCategory = (name: string) => {
    setSelectedCategory(name);
    setSelectedSubcat('all');
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedSubcat('all');
    setSpotlightFilter('all');
    setOnlyInStock(false);
    setOnlyWishlist(false);
    setSortBy('newest');
  };

  const hasActiveFilter =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'all' ||
    selectedSubcat !== 'all' ||
    spotlightFilter !== 'all' ||
    onlyInStock ||
    onlyWishlist;

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-12">
      {/* 0. Slim Dismissible Owner Broadcast Strip */}
      {showBroadcast && latestBroadcast && (
        <div className="flex items-start sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-900 dark:bg-blue-950/70 text-white border border-slate-800 dark:border-blue-800/70">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <Megaphone className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
            <div className="min-w-0 text-xs sm:text-sm leading-relaxed">
              {latestBroadcast.title && (
                <strong className="font-display font-bold ml-2 text-amber-300">
                  {latestBroadcast.title}:
                </strong>
              )}
              <span className="text-slate-100">{latestBroadcast.body}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDismissedBroadcastId(broadcastKey)}
            aria-label="إخفاء الإشعار"
            className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4 text-slate-300" />
          </button>
        </div>
      )}

      {/* 1. Flagship Split Editorial Hero */}
      {stripVisibility.hero !== false && (
        <section className="space-y-4">
          <div
            className={`grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-2xl overflow-hidden shadow-sm border ${
              isExh
                ? 'bg-gradient-to-l from-slate-950 via-slate-900 to-emerald-950 text-white border-emerald-800/50'
                : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
            }`}
          >
            <div className="lg:col-span-5 p-7 sm:p-10 lg:p-12 flex flex-col justify-center">
              <span
                className={`text-xs font-semibold mb-3 ${
                  isExh ? 'text-emerald-300' : 'text-blue-700 dark:text-blue-400'
                }`}
              >
                {isExh ? 'معرض نسر البرية الرسمي · وضع العرض المباشر' : 'متجر نسر البرية الرسمي · مصر'}
              </span>
              <h1
                className={`font-display font-bold text-3xl sm:text-4xl lg:text-[40px] leading-[1.2] ${
                  isExh ? 'text-white' : 'text-slate-900 dark:text-white'
                }`}
              >
                {isExh
                  ? 'تشكيلة حصرية للعرض والاستفسار الفوري'
                  : 'إكسسوارات تقنية مختارة بمعايير عالمية'}
              </h1>
              <p
                className={`mt-4 text-sm sm:text-base leading-relaxed max-w-md ${
                  isExh ? 'text-slate-300' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isExh
                  ? 'تصفح جميع منتجات المعرض والخصومات المتاحة والخدمات الإلكترونية وكروت الواي فاي، وتواصل معنا مباشرة عبر واتساب لمعرفة الأسعار والحجز الفوري.'
                  : 'شواحن سريعة، وصلات أصلية، سماعات، وجرابات فاخرة متوفرة للشحن الفوري لجميع محافظات مصر بأسعار شفافة ودفع مرن.'}
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href="#catalog"
                  className={`h-11 px-6 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                    isExh
                      ? 'bg-white text-slate-950 hover:bg-emerald-50'
                      : 'bg-slate-900 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white'
                  }`}
                >
                  {isExh ? 'تصفح المعرض' : 'تصفح المنتجات'}
                  <ArrowLeft className="w-4 h-4" />
                </a>
                {isExh ? (
                  <a
                    href={buildWhatsAppUrl('مرحباً أ/ يوسف شحاته، أود الاستفسار عن منتجات معرض نسر البرية')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-11 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" />
                    تواصل واتساب
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenShowroom}
                    className="h-11 px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    شاهد المرئيات
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 relative min-h-[260px] lg:min-h-[410px] bg-slate-100 dark:bg-slate-800">
              {heroImage ? (
                <SmartImage
                  src={heroImage}
                  alt="تشكيلة نسر البرية لإكسسوارات الموبايل والكمبيوتر"
                  className="w-full h-full lg:absolute lg:inset-0 object-cover"
                />
              ) : (
                <img
                  src={heroTechImg}
                  alt="تشكيلة نسر البرية لإكسسوارات الموبايل والكمبيوتر"
                  className="w-full h-full lg:absolute lg:inset-0 object-cover"
                />
              )}
              {isExh && (
                <div className="hidden lg:block absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-slate-950 to-transparent pointer-events-none" />
              )}
            </div>
          </div>

          {/* Clean 3-column Trust Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            {(isExh
              ? [
                  {
                    icon: MessageCircle,
                    title: 'استفسار وحجز عبر واتساب',
                    desc: 'تواصل معنا مباشرة للاستفسار عن السعر والتوفر والتفاصيل الفورية',
                  },
                  {
                    icon: CreditCard,
                    title: 'خيارات دفع مرنة',
                    desc: 'فودافون كاش، إنستاباي، فوري باي، وي باي، والدفع عند الاستلام',
                  },
                  {
                    icon: ShieldCheck,
                    title: 'جودة مضمونة ومفحوصة',
                    desc: 'كل منتج في المعرض يتم فحصه بعناية لضمان أعلى كفاءة وجودة',
                  },
                ]
              : [
                  {
                    icon: Truck,
                    title: 'شحن لجميع المحافظات',
                    desc: 'توصيل موثوق خلال 2 إلى 5 أيام عمل مع تتبع مباشر للطلب',
                  },
                  {
                    icon: CreditCard,
                    title: 'خيارات دفع مرنة',
                    desc: 'الدفع عند الاستلام، فودافون كاش، إنستاباي، فوري باي، ووي باي',
                  },
                  {
                    icon: ShieldCheck,
                    title: 'فحص وضمان قبل الشحن',
                    desc: 'كل منتج يُفحص بعناية قبل التسليم لضمان أعلى جودة وكفاءة',
                  },
                ]
            ).map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 px-5 py-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800"
                >
                  <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <Icon className="w-[18px] h-[18px]" />
                  </div>
                  <div>
                    <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                      {item.title}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Billboard Ads Carousel */}
      {stripVisibility.ads !== false && ads.length > 0 && <BillboardAdsCarousel ads={ads} />}

      {/* 3. Interactive Services & Wi-Fi Cards Posters */}
      <section className="space-y-4" aria-label="الخدمات الإلكترونية وكروت الواي فاي">
        <div>
          <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white">
            الخدمات الإلكترونية وكروت الواي فاي
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            اضغط على البطاقة لاستعراض جميع الخدمات المتاحة أو أنواع كروت الواي فاي وأسعارها
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Services Interactive Card */}
          <button
            type="button"
            onClick={onOpenServices}
            className="group text-right rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-600/60 dark:hover:border-blue-500/60 shadow-sm hover:shadow-lg transition-all cursor-pointer flex flex-col"
          >
            <div className="relative aspect-[16/9] bg-slate-950 overflow-hidden w-full">
              {activeServicesPoster?.image_url ? (
                <SmartImage
                  src={activeServicesPoster.image_url}
                  alt="خدمات الدفع والشحن والكورسات في نسر البرية"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <img
                  src={servicesVisualImg}
                  alt="خدمات الدفع والشحن والكورسات في نسر البرية"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />
              <div className="absolute bottom-4 right-5 left-5 text-white flex items-end justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-300 mb-1">
                    <Zap className="w-3.5 h-3.5" />
                    فوري باي · شحن كورسات · محافظ إلكترونية
                  </span>
                  <h3 className="font-display font-bold text-lg sm:text-2xl leading-snug">
                    صفحة الخدمات الكاملة
                  </h3>
                </div>
                <span className="w-10 h-10 rounded-full bg-white/95 text-slate-900 flex items-center justify-center shrink-0 transition-transform group-hover:-translate-x-1">
                  <ArrowLeft className="w-4 h-4" />
                </span>
              </div>
            </div>
            <div className="p-4 sm:p-5 flex items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
              <span className="line-clamp-1">
                دفع فواتير، شحن كورس أ/ محمد صلاح، باقات نت ومكالمات، فودافون كاش، إنستاباي، ووي باي
              </span>
              <span className="font-semibold text-blue-700 dark:text-blue-400 shrink-0 whitespace-nowrap">
                فتح الخدمات
              </span>
            </div>
          </button>

          {/* Wi-Fi Cards Interactive Card */}
          <button
            type="button"
            onClick={onOpenWifi}
            className="group text-right rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-600/60 dark:hover:border-blue-500/60 shadow-sm hover:shadow-lg transition-all cursor-pointer flex flex-col"
          >
            <div className="relative aspect-[16/9] bg-slate-950 overflow-hidden w-full">
              {activeWifiPoster?.image_url ? (
                <SmartImage
                  src={activeWifiPoster.image_url}
                  alt="كروت الواي فاي مينا نت في نسر البرية"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center text-blue-400">
                  <Wifi className="w-20 h-20 stroke-[1.3]" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />
              <div className="absolute bottom-4 right-5 left-5 text-white flex items-end justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 mb-1">
                    <Wifi className="w-3.5 h-3.5" />
                    مينا نت (MenaNet) · صلاحية 30 يوم
                  </span>
                  <h3 className="font-display font-bold text-lg sm:text-2xl leading-snug">
                    أنواع كروت الواي فاي
                  </h3>
                </div>
                <span className="w-10 h-10 rounded-full bg-white/95 text-slate-900 flex items-center justify-center shrink-0 transition-transform group-hover:-translate-x-1">
                  <ArrowLeft className="w-4 h-4" />
                </span>
              </div>
            </div>
            <div className="p-4 sm:p-5 flex items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
              <span className="font-mono tabular-nums">
                {wifiConfig.types.length > 0
                  ? `${wifiConfig.types.length} باقات متاحة — اضغط لعرض الأسعار والتفاصيل`
                  : 'استعرض باقات وكروت الواي فاي المتاحة'}
              </span>
              <span className="font-semibold text-blue-700 dark:text-blue-400 shrink-0 whitespace-nowrap">
                عرض الكروت
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* 4. Categories Visual Strip */}
      {stripVisibility.categories !== false && visibleCategories.length > 0 && (
        <section className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white">
                تصفح حسب القسم
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                اختر الفئة لاستعراض الموديلات والأقسام الفرعية المتوفرة
              </p>
            </div>
            {selectedCategory !== 'all' && (
              <button
                type="button"
                onClick={() => handleSelectCategory('all')}
                className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
              >
                عرض جميع الأقسام
              </button>
            )}
          </div>

          <div className="flex gap-3.5 overflow-x-auto pb-2 no-scrollbar">
            <button
              type="button"
              onClick={() => handleSelectCategory('all')}
              className={`w-28 sm:w-32 shrink-0 flex flex-col items-center gap-2.5 p-3 rounded-xl border transition-all cursor-pointer ${
                selectedCategory === 'all'
                  ? 'border-blue-700 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="w-16 h-16 rounded-xl bg-slate-900 dark:bg-blue-600 text-white flex items-center justify-center font-display font-bold text-sm">
                الكل
              </div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate w-full text-center">
                جميع المنتجات
              </span>
            </button>

            {visibleCategories.map((cat) => {
              const active = selectedCategory === cat.name;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.name)}
                  className={`w-28 sm:w-32 shrink-0 flex flex-col items-center gap-2.5 p-3 rounded-xl border transition-all cursor-pointer ${
                    active
                      ? 'border-blue-700 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                    <SmartImage
                      src={cat.image_url}
                      alt={cat.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate w-full text-center">
                    {cat.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. Exclusive Videos Showcase */}
      {stripVisibility.exclvideos !== false && visibleVideos.length > 0 && (
        <section className="space-y-4" aria-label="الفيديوهات الحصرية">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white inline-flex items-center gap-2">
                <Play className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                عروض وفيديوهات حصرية
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                {isExh ? 'شاهد المنتجات على الطبيعة قبل الاستفسار' : 'شاهد المنتجات على الطبيعة قبل الطلب'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenShowroom}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              فتح معرض المرئيات
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {visibleVideos.map((vid) => {
              const localFallback = getLocalImageFallback(vid.url);
              return (
                <div
                  key={vid.id}
                  className="rounded-2xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-sm"
                >
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full aspect-video object-cover bg-slate-950"
                  >
                    <source src={vid.url} type="video/mp4" />
                    {localFallback && localFallback !== vid.url && (
                      <source src={localFallback} type="video/mp4" />
                    )}
                  </video>
                  {vid.title && (
                    <div className="px-4 py-3 bg-white dark:bg-slate-900 text-sm font-display font-semibold text-slate-900 dark:text-white">
                      {vid.title}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 6. Catalog Section with Integrated Search, Spotlight, Subcategory & Sort Toolbar */}
      <section id="catalog" className="space-y-6 scroll-mt-20">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex-1 max-w-lg relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن منتج، شاحن، جراب، سماعة..."
              className="w-full h-11 pr-10 pl-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-700 transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {stripVisibility.exclusive !== false && exclusiveCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  setSpotlightFilter((cur) => (cur === 'exclusive' ? 'all' : 'exclusive'))
                }
                className={`h-10 px-3.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  spotlightFilter === 'exclusive'
                    ? 'bg-blue-700 text-white border-blue-700 dark:bg-blue-600 dark:border-blue-600'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                حصري ({exclusiveCount})
              </button>
            )}

            {stripVisibility.best !== false && bestSellerCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  setSpotlightFilter((cur) => (cur === 'best_seller' ? 'all' : 'best_seller'))
                }
                className={`h-10 px-3.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  spotlightFilter === 'best_seller'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                الأكثر مبيعاً ({bestSellerCount})
              </button>
            )}

            <button
              type="button"
              onClick={() => setOnlyInStock((v) => !v)}
              className={`h-10 px-3.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                onlyInStock
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              المتوفر فقط
            </button>

            <button
              type="button"
              onClick={() => setOnlyWishlist((v) => !v)}
              className={`h-10 px-3.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                onlyWishlist
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${onlyWishlist ? 'fill-current' : ''}`} />
              المفضلة ({wishlist.length})
            </button>

            <div className="relative flex items-center">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 absolute right-3 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label="ترتيب المنتجات"
                className="h-10 pr-9 pl-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/30 cursor-pointer"
              >
                <option value="newest">الأحدث إضافة</option>
                {!isExh && <option value="price_asc">السعر: من الأقل للأعلى</option>}
                {!isExh && <option value="price_desc">السعر: من الأعلى للأقل</option>}
                <option value="stock_desc">الأكثر توفراً</option>
              </select>
            </div>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={clearFilters}
                className="h-10 px-3 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                مسح
              </button>
            )}
          </div>
        </div>

        {/* Subcategories Segmented Filter Row */}
        {activeSubcategories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedSubcat('all')}
              className={`h-9 px-4 rounded-lg text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
                selectedSubcat === 'all'
                  ? 'bg-blue-700 text-white dark:bg-blue-600'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              كل {selectedCategory}
            </button>
            {activeSubcategories.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setSelectedSubcat(sub.name)}
                className={`h-9 px-4 rounded-lg text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
                  selectedSubcat === sub.name
                    ? 'bg-blue-700 text-white dark:bg-blue-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {sub.name}
              </button>
            ))}
          </div>
        )}

        {/* Result Header */}
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            {selectedCategory === 'all' ? (isExh ? 'جميع منتجات المعرض' : 'جميع المنتجات') : selectedCategory}
            {selectedSubcat !== 'all' ? ` / ${selectedSubcat}` : ''}
            {spotlightFilter === 'exclusive' ? ' · حصري' : spotlightFilter === 'best_seller' ? ' · الأكثر مبيعاً' : ''}
          </span>
          <span className="font-mono tabular-nums">
            {loading ? 'جاري التحميل...' : `${filteredProducts.length} منتج`}
          </span>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden animate-pulse"
              >
                <div className="aspect-square bg-slate-200/70 dark:bg-slate-800" />
                <div className="p-4 space-y-3">
                  <div className="h-3 w-1/3 bg-slate-200/70 dark:bg-slate-800 rounded" />
                  <div className="h-4 w-5/6 bg-slate-200/70 dark:bg-slate-800 rounded" />
                  <div className="h-5 w-1/2 bg-slate-200/70 dark:bg-slate-800 rounded mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-16 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <p className="font-display font-semibold text-base text-slate-800 dark:text-slate-200">
              لا توجد منتجات مطابقة لخيارات البحث الحالية
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              جرّب تغيير كلمة البحث أو إعادة ضبط الفلاتر لعرض جميع المنتجات المتاحة.
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-2 h-10 px-5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
              >
                إعادة ضبط الفلاتر
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                displayMode={displayMode}
                wished={wishlist.includes(product.id)}
                onToggleWish={onToggleWish}
                onAddToCart={onAddToCart}
                onOpenDetail={onOpenDetail}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
