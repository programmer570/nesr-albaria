import React, { useState } from 'react';
import {
  ShoppingBag,
  Sun,
  Moon,
  User,
  LayoutDashboard,
  Store,
  Images,
  Wifi,
  PackageSearch,
  Bell,
  X,
} from 'lucide-react';
import type { BroadcastAnnouncement, PageRoute, StoreDisplayMode } from '../types';
import { formatDateAr } from '../lib/supabase';

interface HeaderProps {
  route: PageRoute;
  displayMode: StoreDisplayMode;
  onNavigate: (r: PageRoute) => void;
  cartCount: number;
  onOpenCart: () => void;
  dark: boolean;
  onToggleTheme: () => void;
  userDisplayName?: string | null;
  broadcasts: BroadcastAnnouncement[];
  isOwner?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  route,
  displayMode,
  onNavigate,
  cartCount,
  onOpenCart,
  dark,
  onToggleTheme,
  userDisplayName,
  broadcasts,
  isOwner = false,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const isExh = displayMode === 'exhibition';

  const navItems: { id: PageRoute; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'store', label: isExh ? 'المعرض' : 'المتجر', icon: Store },
    { id: 'showroom', label: 'المرئيات', icon: Images },
    { id: 'services', label: 'الخدمات', icon: Wifi },
    ...(!isExh ? [{ id: 'track' as PageRoute, label: 'تتبع الطلب', icon: PackageSearch }] : []),
    ...(isOwner ? [{ id: 'admin' as PageRoute, label: 'الإدارة', icon: LayoutDashboard }] : []),
  ];

  const mobileColsClass =
    navItems.length >= 5
      ? 'grid-cols-5'
      : navItems.length === 4
        ? 'grid-cols-4'
        : 'grid-cols-3';

  return (
    <>
      <header className="sticky top-0 z-40 h-16 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-[1380px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('store')}
            className="flex items-center gap-2.5 shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-600 rounded-lg cursor-pointer"
          >
            <img
              src="./logo.webp"
              alt="نسر البرية"
              className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700 bg-white"
            />
            <span className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              {isExh ? 'معرض نسر البرية' : 'متجر نسر البرية'}
            </span>
          </button>

          {/* Zone 2: Clean Typography Nav */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {navItems.map((item) => {
              const active = route === item.id || (item.id === 'services' && route === 'wifi');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-blue-700 dark:text-blue-400 font-semibold'
                      : 'hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-blue-700 dark:bg-blue-400" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {broadcasts.length > 0 && (
              <button
                type="button"
                onClick={() => setNotifOpen(true)}
                aria-label="الإشعارات والإعلانات"
                className="relative w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Bell className="w-[18px] h-[18px]" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-600" />
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={dark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن'}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {dark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>

            <button
              type="button"
              onClick={() => onNavigate(userDisplayName ? 'account' : 'auth')}
              className="h-9 px-3 rounded-lg flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <User className="w-[17px] h-[17px]" />
              <span className="hidden sm:inline max-w-[100px] truncate">
                {userDisplayName || 'حسابي'}
              </span>
            </button>

            {!isExh && (
              <button
                type="button"
                onClick={onOpenCart}
                aria-label="سلة المشتريات"
                className="relative h-9 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white flex items-center gap-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="hidden sm:inline">السلة</span>
                <span className="font-mono tabular-nums text-xs min-w-[18px] h-[18px] px-1 rounded-full bg-white/20 flex items-center justify-center">
                  {cartCount}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="التنقل السريع"
        className={`md:hidden fixed bottom-0 inset-x-0 z-40 h-[58px] bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid ${mobileColsClass} px-1`}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = route === item.id || (item.id === 'services' && route === 'wifi');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-blue-700 dark:text-blue-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Broadcast Notifications Drawer */}
      {notifOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-start justify-end p-4 pt-20"
          onClick={() => setNotifOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-fade-in"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                أحدث التنويهات والعروض ({broadcasts.length})
              </h3>
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {broadcasts.map((bc, idx) => (
                <div key={bc.uid || bc.id || idx} className="p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-display font-bold text-slate-900 dark:text-white">
                      {bc.title || 'إشعار جديد'}
                    </span>
                    <span className="text-slate-400">{formatDateAr(bc.created_at)}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {bc.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
