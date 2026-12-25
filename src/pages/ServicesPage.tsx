import React, { useState } from 'react';
import {
  Wifi,
  Zap,
  Smartphone,
  CreditCard,
  GraduationCap,
  Lock,
  MessageCircle,
  ArrowLeft,
  X,
} from 'lucide-react';
import type {
  CustomServiceItem,
  ServicePoster,
  TelecomPackage,
  WalletWithdrawLocks,
  WifiConfig,
} from '../types';
import { formatPrice } from '../lib/supabase';
import { buildWhatsAppUrl } from '../lib/storeData';
import { SmartImage } from '../components/SmartImage';
import servicesHeroImg from '../assets/images/services_connectivity_visual_1797637821049.jpg';

interface ServicesPageProps {
  servicesPosters: ServicePoster[];
  customServices: CustomServiceItem[];
  telecomPackages: TelecomPackage[];
  walletWithdrawLocks: WalletWithdrawLocks;
  wifiConfig: WifiConfig;
  onOpenWifi: () => void;
}

interface ActiveRequest {
  title: string;
  placeholder: string;
  extraLabel?: string;
}

const TELECOM_NETWORKS = [
  { name: 'فودافون', desc: 'شحن رصيد، فليكس، وفودافون كاش', logo: './vodafone.png' },
  { name: 'أورنج', desc: 'باقات مكالمات وإنترنت وأورنج كاش', logo: './orange.png' },
  { name: 'إي آند (اتصالات)', desc: 'تجديد باقات حكاية ودفع الفواتير', logo: './etisalat.png' },
  { name: 'WE', desc: 'شحن الخط الأرضي وإنترنت المنزل والموبايل', logo: './we.png' },
  { name: 'فوري باي', desc: 'دفع الفواتير والكورسات بالرقم المرجعي', logo: './fawry.png' },
];

export const ServicesPage: React.FC<ServicesPageProps> = ({
  servicesPosters,
  customServices,
  telecomPackages,
  walletWithdrawLocks,
  wifiConfig,
  onOpenWifi,
}) => {
  const [requestModal, setRequestModal] = useState<ActiveRequest | null>(null);
  const [reqPhone, setReqPhone] = useState('');
  const [reqDetails, setReqDetails] = useState('');

  const activePosters = servicesPosters.filter((s) => !s.hidden);
  const activeCustom = customServices.filter((s) => !s.hidden);
  const wifiTypesCount = wifiConfig.types.length;

  const builtInServices = [
    {
      id: 'fawry',
      title: 'فوري باي (بالرقم المرجعي)',
      desc: 'دفع جميع الفواتير، المدارس، والخدمات الحكومية عبر فوري فوراً بالرقم المرجعي.',
      icon: './fawry.png',
      locked: false,
      placeholder: 'أدخل الرقم المرجعي أو نوع الفاتورة',
    },
    {
      id: 'courses',
      title: 'خدمة شحن الكورسات',
      desc: 'شحن الكورسات التعليمية (منها كورس الأستاذ محمد صلاح) عبر فوري بالرقم المرجعي بكل سهولة وأمان.',
      icon: './fawry-circle.png',
      locked: false,
      isCourse: true,
      placeholder: 'اسم الكورس + الرقم المرجعي من المنصة',
    },
    {
      id: 'net',
      title: 'باقات الموبايل (إنترنت)',
      desc: 'تجديد باقات الإنترنت والميجابايت والواي فاي المنزلي لجميع الشبكات المصرية.',
      icon: './svc-net.png',
      locked: false,
      placeholder: 'اسم الباقة والشبكة (فودافون/أورنج/اتصالات/WE)',
    },
    {
      id: 'calls',
      title: 'باقات الموبايل (مكالمات)',
      desc: 'شحن باقات الفليكس والوحدات والمكالمات لجميع الشبكات في ثوانٍ.',
      icon: './svc-calls.png',
      locked: false,
      placeholder: 'نوع الباقة أو قيمة الشحن المطلوبة',
    },
    {
      id: 'vfcash',
      title: 'فودافون كاش',
      desc: 'تحويل وإيداع وسحب سريع عبر محفظة فودافون كاش.',
      icon: './pay-vodafone.png',
      locked: walletWithdrawLocks.builtin_vfcash,
      placeholder: 'المبلغ + نوع العملية (إيداع / سحب / تحويل)',
    },
    {
      id: 'wepay',
      title: 'وي باي (WE Pay)',
      desc: 'إيداع وسحب ودفع الفواتير عبر محفظة WE Pay بأمان تام.',
      icon: './svc-wepay.png',
      locked: walletWithdrawLocks.builtin_wepay,
      placeholder: 'المبلغ + نوع العملية (إيداع / سحب / تحويل)',
    },
    {
      id: 'instapay',
      title: 'إنستاباي (InstaPay)',
      desc: 'تحويلات بنكية فورية عبر تطبيق إنستاباي على مدار اليوم.',
      icon: './pay-instapay.png',
      locked: walletWithdrawLocks.builtin_instapay,
      placeholder: 'المبلغ + تفاصيل التحويل',
    },
  ];

  const handleSendWhatsAppRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestModal) return;
    const msg = `مرحباً أ/ يوسف شحاته، أريد تنفيذ خدمة من نسر البرية:\n• الخدمة: ${requestModal.title}\n• رقم الهاتف: ${reqPhone || 'غير محدد'}\n• التفاصيل: ${reqDetails || '—'}`;
    window.open(buildWhatsAppUrl(msg), '_blank', 'noopener,noreferrer');
    setRequestModal(null);
    setReqPhone('');
    setReqDetails('');
  };

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-14">
      {/* Split Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-2xl overflow-hidden bg-slate-900 text-white border border-slate-800">
        <div className="lg:col-span-6 p-7 sm:p-12 flex flex-col justify-center space-y-4">
          <span className="text-xs font-semibold text-blue-400">
            مركز الخدمات الرقمية · نسر البرية
          </span>
          <h1 className="font-display font-bold text-3xl sm:text-4xl leading-tight">
            كل خدمات الشحن، الكورسات، فوري، وكروت الواي فاي
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-lg">
            اضغط على أي خدمة لتنفيذها فوراً عبر واتساب مع فريقنا، أو تصفح باقات كروت الواي فاي مينا نت.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenWifi}
              className="h-11 px-6 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Wifi className="w-4 h-4" />
              كروت الواي فاي ({wifiTypesCount})
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-800 text-xs text-slate-300">
            <span className="flex items-center gap-1.5"><Zap className="w-4 h-4 text-blue-400" />تنفيذ فوري</span>
            <span className="flex items-center gap-1.5"><GraduationCap className="w-4 h-4 text-blue-400" />شحن الكورسات</span>
            <span className="flex items-center gap-1.5"><Smartphone className="w-4 h-4 text-blue-400" />كل الشبكات</span>
            <span className="flex items-center gap-1.5"><CreditCard className="w-4 h-4 text-blue-400" />فوري ومحافظ</span>
          </div>
        </div>
        <div className="lg:col-span-6 relative min-h-[240px]">
          <img
            src={servicesHeroImg}
            alt="خدمات الشحن والواي فاي من نسر البرية"
            className="w-full h-full lg:absolute lg:inset-0 object-cover"
          />
        </div>
      </section>

      {/* Interactive Built-In Services Grid */}
      <section className="space-y-6">
        <div>
          <h2 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            الخدمات المتاحة للتنفيذ الفوري
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            اختر الخدمة وأدخل البيانات لفتح رسالة طلب جاهزة على واتساب
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {builtInServices.map((svc) => (
            <div
              key={svc.id}
              className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col gap-4 transition-all hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="w-12 h-12 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 p-2 flex items-center justify-center shrink-0">
                  <img src={svc.icon} alt={svc.title} className="w-full h-full object-contain" />
                </div>
                {svc.locked && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                    <Lock className="w-3.5 h-3.5" />
                    مغلق مؤقتاً للسحب
                  </span>
                )}
              </div>

              <div>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  {svc.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {svc.desc}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setRequestModal({ title: svc.title, placeholder: svc.placeholder })}
                className="mt-auto h-10 px-4 rounded-xl bg-slate-900 hover:bg-emerald-600 dark:bg-blue-600 dark:hover:bg-emerald-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                اطلب الخدمة الآن
              </button>
            </div>
          ))}

          {/* Direct Wi-Fi Cards tile */}
          <button
            type="button"
            onClick={onOpenWifi}
            className="p-6 rounded-2xl bg-slate-900 text-white border border-slate-800 hover:bg-slate-800 transition-colors flex flex-col items-start justify-between gap-4 text-right cursor-pointer"
          >
            <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center">
              <Wifi className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base">كروت الواي فاي (مينا نت)</h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
                استعرض {wifiTypesCount} باقة مختلفة (من 10 جيجا حتى 100 جيجا) مع الأسعار والتفاصيل الكاملة.
              </p>
            </div>
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-blue-300">
              عرض أنواع الكروت
              <ArrowLeft className="w-4 h-4" />
            </span>
          </button>
        </div>
      </section>

      {/* Custom Services from Supabase (services_items_v1) */}
      {activeCustom.length > 0 && (
        <section className="space-y-6">
          <h2 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            خدمات إضافية مخصصة
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {activeCustom.map((item) => {
              const title = item.title || item.name || 'خدمة إضافية';
              return (
                <div
                  key={item.id}
                  className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col gap-3"
                >
                  {item.image_url && (
                    <SmartImage src={item.image_url} alt={title} className="w-full h-40 object-cover rounded-xl" />
                  )}
                  <h3 className="font-display font-bold text-base">{title}</h3>
                  {item.description && <p className="text-xs text-slate-500 leading-relaxed">{item.description}</p>}
                  <div className="mt-auto pt-3 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
                    {Number(item.price) > 0 && (
                      <span className="font-mono font-bold text-base tabular-nums">
                        {formatPrice(Number(item.price))}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setRequestModal({ title, placeholder: 'اكتب تفاصيل طلبك' })}
                      className="h-9 px-3.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      اطلبها
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Telecom Packages if configured */}
      {telecomPackages.length > 0 && (
        <section className="space-y-6">
          <h2 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            باقات الاتصالات المسجلة
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {telecomPackages.map((pk, idx) => (
              <div
                key={pk.id || idx}
                className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5"
              >
                {pk.network && <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">{pk.network}</span>}
                <h3 className="font-display font-semibold text-sm">{pk.name || pk.title || 'باقة'}</h3>
                {pk.details && <p className="text-xs text-slate-500">{pk.details}</p>}
                {Number(pk.price) > 0 && (
                  <span className="font-mono font-bold text-sm text-slate-900 dark:text-white block pt-1 tabular-nums">
                    {formatPrice(Number(pk.price))}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Supported Networks */}
      <section className="space-y-6">
        <h2 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
          الشبكات والمنصات المدعومة
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {TELECOM_NETWORKS.map((net) => (
            <div
              key={net.name}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3"
            >
              <div className="h-14 flex items-center justify-center">
                <img src={net.logo} alt={net.name} className="max-h-12 max-w-[100px] object-contain" />
              </div>
              <h3 className="font-display font-semibold text-sm">{net.name}</h3>
              <p className="text-xs text-slate-500 leading-relaxed">{net.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Posters */}
      {activePosters.length > 0 && (
        <section className="space-y-6">
          <h2 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            نشرة الخدمات الرسمية
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {activePosters.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              >
                {s.image_url && (
                  <SmartImage src={s.image_url} alt={s.description || 'خدمات نسر البرية'} className="w-full object-cover" />
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Service Request Modal */}
      {requestModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setRequestModal(null)}
        >
          <form
            onSubmit={handleSendWhatsAppRequest}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                طلب: {requestModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setRequestModal(null)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">رقم الموبايل للتواصل / الشحن</label>
              <input
                type="tel"
                dir="ltr"
                required
                value={reqPhone}
                onChange={(e) => setReqPhone(e.target.value)}
                placeholder="01xxxxxxxxx"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-right"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">تفاصيل الخدمة</label>
              <textarea
                rows={3}
                required
                value={reqDetails}
                onChange={(e) => setReqDetails(e.target.value)}
                placeholder={requestModal.placeholder}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              إرسال الطلب عبر واتساب
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
