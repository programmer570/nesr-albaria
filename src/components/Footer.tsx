import React from 'react';
import { ShieldCheck, Truck, Headphones } from 'lucide-react';
import type { PageRoute } from '../types';

interface FooterProps {
  onNavigate: (r: PageRoute) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="mt-20 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 pb-20 md:pb-8">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 pt-12 pb-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-slate-200 dark:border-slate-800">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3 mb-4">
              <img
                src="/logo.webp"
                alt="نسر البرية"
                className="w-9 h-9 rounded-full object-cover bg-white ring-1 ring-slate-200 dark:ring-slate-700"
              />
              <span className="font-display font-bold text-xl text-slate-900 dark:text-white">
                متجر نسر البرية الرسمي
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400 max-w-md">
              وجهتك المتكاملة لإكسسوارات الموبايل والكمبيوتر الأصلية، كروت الواي فاي، وخدمات الشحن
              والدفع الرقمي في جميع محافظات مصر.
            </p>
            <div className="flex flex-wrap items-center gap-6 mt-6 text-xs font-medium text-slate-600 dark:text-slate-400">
              <span className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                شحن لكافة المحافظات
              </span>
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                جودة مضمونة
              </span>
              <span className="flex items-center gap-2">
                <Headphones className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                دعم سريع
              </span>
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white mb-4">
              أقسام المنصة
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <button type="button" onClick={() => onNavigate('store')} className="hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer">
                  المتجر الكامل
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('showroom')} className="hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer">
                  المعرض المرئي والفيديوهات
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('services')} className="hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer">
                  الخدمات وكروت الواي فاي
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('track')} className="hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer">
                  تتبع حالة الطلب
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white mb-4">
              طرق الدفع المعتمدة
            </h3>
            <div className="flex flex-wrap items-center gap-3">
              <div className="h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center">
                <img src="/pay-vodafone.png" alt="فودافون كاش" className="h-6 object-contain" />
              </div>
              <div className="h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center">
                <img src="/pay-instapay.png" alt="إنستاباي" className="h-6 object-contain" />
              </div>
              <div className="h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center">
                <img src="/pay-cod.png" alt="الدفع عند الاستلام" className="h-6 object-contain" />
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-4 leading-relaxed">
              تأكيد فوري للطلبات عبر لوحة الحساب أو رقم الطلب والهاتف بدون الحاجة لتسجيل الدخول.
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>© {new Date().getFullYear()} متجر نسر البرية الرسمي. جميع الحقوق محفوظة.</span>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            لوحة الإدارة
          </button>
        </div>
      </div>
    </footer>
  );
};
