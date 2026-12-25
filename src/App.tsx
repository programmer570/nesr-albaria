import React, { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import type {
  CartItem,
  CustomerAddress,
  Order,
  PageRoute,
  Product,
  StoreBundle,
  ToastMessage,
} from './types';
import { getAuthClient, getSupabaseClient, resetStaleActiveProvider } from './lib/supabase';
import {
  buildWhatsAppUrl,
  checkUserStoreRole,
  fetchCustomerAddress,
  loadStoreBundle,
  trackStoreVisitSafe,
} from './lib/storeData';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ToastStack } from './components/ToastStack';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { NasrAiWidget } from './components/NasrAiWidget';
import { StorePage } from './pages/StorePage';
import { ShowroomPage } from './pages/ShowroomPage';
import { ServicesPage } from './pages/ServicesPage';
import { WifiCardsPage } from './pages/WifiCardsPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { AuthPage } from './pages/AuthPage';
import { AccountPage } from './pages/AccountPage';
import { AdminPage } from './pages/AdminPage';

const VALID_ROUTES: PageRoute[] = [
  'store',
  'showroom',
  'services',
  'wifi',
  'track',
  'auth',
  'account',
  'admin',
];

function parseRouteFromHash(): PageRoute {
  const raw = window.location.hash || '';
  // Supabase OAuth / magic-link fragments must route to store rather than failing
  if (/access_token=|refresh_token=|error_description=|type=recovery/.test(raw)) {
    return 'store';
  }
  const clean = raw.replace(/^#\/?/, '').split('?')[0].toLowerCase() as PageRoute;
  return VALID_ROUTES.includes(clean) ? clean : 'store';
}

const EMPTY_BUNDLE: StoreBundle = {
  products: [],
  categories: [],
  subcategories: [],
  hiddenCategories: [],
  ads: [],
  videos: [],
  servicesPosters: [],
  customServices: [],
  telecomPackages: [],
  walletWithdrawLocks: {
    builtin_vfcash: false,
    builtin_wepay: false,
    builtin_instapay: false,
  },
  wifiConfig: {
    visible: true,
    images: [],
    types: [],
  },
  stripVisibility: {
    hero: true,
    ads: true,
    best: true,
    exclusive: true,
    exclvideos: true,
    categories: true,
  },
  broadcasts: [],
  shippingRates: [],
  paymentSettings: [],
  heroImage: null,
  storeDisplayMode: 'store',
  servicesVisible: true,
  productImagesMap: {},
  productSubcatMap: {},
  activeDbId: 'db1',
  activeDbLabel: 'الأساسي (DB1)',
  source: 'supabase',
};

export function App() {
  const [route, setRoute] = useState<PageRoute>(parseRouteFromHash);
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('nasr_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [bundle, setBundle] = useState<StoreBundle>(EMPTY_BUNDLE);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState<boolean>(false);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('nasr_cart_v2') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState<number[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('nasr_wish_v2') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const [localOrders, setLocalOrders] = useState<Order[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('nasr_local_orders') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const [session, setSession] = useState<Session | null>(null);
  const [userRole, setUserRole] = useState<'owner' | 'customer' | 'guest'>('guest');
  const [roleLoading, setRoleLoading] = useState<boolean>(true);
  const [savedAddress, setSavedAddress] = useState<CustomerAddress | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Theme sync
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('nasr_theme', dark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [dark]);

  // Dynamic tab title matching active mode (Exhibition vs Store)
  useEffect(() => {
    document.title =
      bundle.storeDisplayMode === 'exhibition'
        ? 'معرض نسر البرية الرسمي | إكسسوارات الموبايل والكمبيوتر'
        : 'متجر نسر البرية الرسمي | إكسسوارات الموبايل والكمبيوتر في مصر';
  }, [bundle.storeDisplayMode]);

  // Persist cart & wishlist
  useEffect(() => {
    try {
      localStorage.setItem('nasr_cart_v2', JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('nasr_wish_v2', JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist]);

  // Hash navigation sync
  useEffect(() => {
    const onHash = () => setRoute(parseRouteFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((next: PageRoute) => {
    setRoute(next);
    window.location.hash = next === 'store' ? '' : `#/${next}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Load real Supabase catalog
  const refreshStore = useCallback(async () => {
    setLoading(true);
    try {
      const data = await loadStoreBundle();
      setBundle(data);
    } catch {
      addToast(
        'error',
        bundle.storeDisplayMode === 'exhibition'
          ? 'تعذر تحميل بعض بيانات المعرض'
          : 'تعذر تحميل بعض بيانات المتجر',
      );
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    refreshStore();
  }, [refreshStore]);

  // Supabase Auth session listener
  useEffect(() => {
    resetStaleActiveProvider();
    const client = getAuthClient();
    client.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session && /access_token=|refresh_token=/.test(window.location.hash)) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        setRoute('store');
      }
    });
    const { data: sub } = client.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === 'SIGNED_IN' && /access_token=|refresh_token=/.test(window.location.hash)) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        setRoute('store');
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Load role & address when session changes (with strict server-verified list_store_owners fallback)
  useEffect(() => {
    if (!session?.user) {
      setUserRole('guest');
      setRoleLoading(false);
      setSavedAddress(null);
      return;
    }
    setRoleLoading(true);
    checkUserStoreRole(session.user.email)
      .then(setUserRole)
      .finally(() => setRoleLoading(false));
    fetchCustomerAddress(session.user.id).then(setSavedAddress);
  }, [session?.user?.id, session?.user?.email]);

  // Safe non-blocking visit tracking matching legacy 30-min session gap
  useEffect(() => {
    if (!loading) {
      trackStoreVisitSafe({
        email: session?.user?.email || null,
        name: (session?.user?.user_metadata?.full_name as string | undefined) || null,
        mode: bundle.storeDisplayMode,
      });
    }
  }, [loading, session?.user?.email, bundle.storeDisplayMode]);

  const handleAddToCart = useCallback(
    (product: Product, qty = 1) => {
      if (product.stock <= 0) {
        addToast('error', 'عذراً، هذا المنتج غير متوفر حالياً');
        return;
      }
      setCart((prev) => {
        const existing = prev.find((i) => i.product.id === product.id);
        if (existing) {
          return prev.map((i) =>
            i.product.id === product.id
              ? { ...i, quantity: Math.min(product.stock, i.quantity + qty) }
              : i,
          );
        }
        return [...prev, { product, quantity: Math.min(product.stock, qty) }];
      });
      addToast('success', `تم إضافة "${product.name}" إلى السلة`);
    },
    [addToast],
  );

  const handleBuyNow = useCallback(
    (product: Product, qty = 1) => {
      handleAddToCart(product, qty);
      setCartOpen(true);
    },
    [handleAddToCart],
  );

  const handleUpdateCartQty = useCallback((productId: number, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.product.id !== productId));
      return;
    }
    setCart((prev) => prev.map((i) => (i.product.id === productId ? { ...i, quantity: qty } : i)));
  }, []);

  const handleRemoveCartItem = useCallback((productId: number) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  }, []);

  const handleClearCart = useCallback(() => {
    setCart([]);
  }, []);

  const handleToggleWish = useCallback(
    (id: number) => {
      setWishlist((prev) => {
        const exists = prev.includes(id);
        addToast('info', exists ? 'تمت الإزالة من المفضلة' : 'تمت الإضافة إلى المفضلة');
        return exists ? prev.filter((x) => x !== id) : [...prev, id];
      });
    },
    [addToast],
  );

  const handleSignOut = async () => {
    await getAuthClient().auth.signOut();
    setSession(null);
    addToast('info', 'تم تسجيل الخروج بنجاح');
    navigate('store');
  };

  const handleOrderCreated = (orderId: number) => {
    try {
      const saved = JSON.parse(localStorage.getItem('nasr_local_orders') || '[]');
      if (Array.isArray(saved)) setLocalOrders(saved);
    } catch {
      // ignore
    }
    if (!localOrders.some((o) => o.id === orderId)) {
      // reload handled above if local
    }
  };

  const totalCartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const userDisplayName = session?.user
    ? session.user.user_metadata?.full_name ||
      session.user.email?.split('@')[0] ||
      session.user.phone ||
      'حسابي'
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
      <Header
        route={route}
        displayMode={bundle.storeDisplayMode}
        onNavigate={navigate}
        cartCount={totalCartCount}
        onOpenCart={() => setCartOpen(true)}
        dark={dark}
        onToggleTheme={() => setDark((d) => !d)}
        userDisplayName={userDisplayName}
        broadcasts={bundle.broadcasts}
        isOwner={userRole === 'owner'}
      />

      <main className="flex-1">
        {route === 'store' && (
          <StorePage
            products={bundle.products}
            categories={bundle.categories}
            subcategories={bundle.subcategories}
            hiddenCategories={bundle.hiddenCategories}
            displayMode={bundle.storeDisplayMode}
            ads={bundle.ads}
            videos={bundle.videos}
            servicesPosters={bundle.servicesPosters}
            wifiConfig={bundle.wifiConfig}
            stripVisibility={bundle.stripVisibility}
            broadcasts={bundle.broadcasts}
            heroImage={bundle.heroImage}
            loading={loading}
            wishlist={wishlist}
            onToggleWish={handleToggleWish}
            onAddToCart={(p) => handleAddToCart(p, 1)}
            onOpenDetail={setSelectedProduct}
            onOpenShowroom={() => navigate('showroom')}
            onOpenServices={() => navigate('services')}
            onOpenWifi={() => navigate('wifi')}
          />
        )}

        {route === 'showroom' && (
          <ShowroomPage
            displayMode={bundle.storeDisplayMode}
            products={bundle.products}
            ads={bundle.ads}
            videos={bundle.videos}
            onOpenDetail={setSelectedProduct}
            onGoStore={() => navigate('store')}
          />
        )}

        {route === 'services' && (
          <ServicesPage
            servicesPosters={bundle.servicesPosters}
            customServices={bundle.customServices}
            telecomPackages={bundle.telecomPackages}
            walletWithdrawLocks={bundle.walletWithdrawLocks}
            wifiConfig={bundle.wifiConfig}
            onOpenWifi={() => navigate('wifi')}
          />
        )}

        {route === 'wifi' && (
          <WifiCardsPage
            displayMode={bundle.storeDisplayMode}
            wifiConfig={bundle.wifiConfig}
            onBack={() => navigate('store')}
          />
        )}

        {route === 'track' &&
          (bundle.storeDisplayMode === 'exhibition' ? (
            <div className="max-w-xl mx-auto px-4 sm:px-6 pt-16 pb-10 text-center space-y-4">
              <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-sm">
                <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
                  معرض نسر البرية الرسمي
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  المنصة تعمل حالياً بنظام الكتالوج — تواصل معنا مباشرة عبر واتساب للاستفسار عن أي منتج أو حجز.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => navigate('store')}
                    className="h-11 px-6 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-sm font-semibold cursor-pointer"
                  >
                    تصفح المعرض
                  </button>
                  <a
                    href={buildWhatsAppUrl('مرحباً أ/ يوسف شحاته، أود الاستفسار عن منتجات معرض نسر البرية')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center"
                  >
                    تواصل واتساب
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <TrackOrderPage recentOrders={localOrders} />
          ))}

        {route === 'auth' && (
          <AuthPage
            displayMode={bundle.storeDisplayMode}
            onSuccess={() => navigate('store')}
            onBackStore={() => navigate('store')}
            onToast={addToast}
          />
        )}

        {route === 'account' && session?.user && (
          <AccountPage
            displayMode={bundle.storeDisplayMode}
            user={session.user}
            savedAddress={savedAddress}
            onAddressSaved={setSavedAddress}
            onSignOut={handleSignOut}
            onToast={addToast}
          />
        )}

        {route === 'account' && !session?.user && (
          <AuthPage
            displayMode={bundle.storeDisplayMode}
            onSuccess={() => navigate('account')}
            onBackStore={() => navigate('store')}
            onToast={addToast}
          />
        )}

        {route === 'admin' && (
          <AdminPage
            products={bundle.products}
            categories={bundle.categories}
            subcategories={bundle.subcategories}
            hiddenCategories={bundle.hiddenCategories}
            shippingRates={bundle.shippingRates}
            paymentSettings={bundle.paymentSettings}
            heroImage={bundle.heroImage}
            displayMode={bundle.storeDisplayMode}
            stripVisibility={bundle.stripVisibility}
            servicesVisible={bundle.servicesVisible}
            ads={bundle.ads}
            videos={bundle.videos}
            wifiConfig={bundle.wifiConfig}
            customServices={bundle.customServices}
            telecomPackages={bundle.telecomPackages}
            walletWithdrawLocks={bundle.walletWithdrawLocks}
            broadcasts={bundle.broadcasts}
            userRole={userRole}
            roleLoading={roleLoading}
            currentUserEmail={session?.user?.email}
            currentUserName={userDisplayName}
            activeDbId={bundle.activeDbId}
            onProductsChange={(next) => setBundle((b) => ({ ...b, products: next }))}
            onCategoriesChange={(next) => setBundle((b) => ({ ...b, categories: next }))}
            onSubcategoriesChange={(next) => setBundle((b) => ({ ...b, subcategories: next }))}
            onHiddenCategoriesChange={(next) => setBundle((b) => ({ ...b, hiddenCategories: next }))}
            onShippingChange={(next) => setBundle((b) => ({ ...b, shippingRates: next }))}
            onPaymentSettingsChange={(next) => setBundle((b) => ({ ...b, paymentSettings: next }))}
            onHeroImageChange={(next) => setBundle((b) => ({ ...b, heroImage: next }))}
            onDisplayModeChange={(next) => setBundle((b) => ({ ...b, storeDisplayMode: next }))}
            onStripVisibilityChange={(next) => setBundle((b) => ({ ...b, stripVisibility: next }))}
            onServicesVisibleChange={(next) => setBundle((b) => ({ ...b, servicesVisible: next }))}
            onAdsChange={(next) => setBundle((b) => ({ ...b, ads: next }))}
            onVideosChange={(next) => setBundle((b) => ({ ...b, videos: next }))}
            onWifiConfigChange={(next) => setBundle((b) => ({ ...b, wifiConfig: next }))}
            onCustomServicesChange={(next) => setBundle((b) => ({ ...b, customServices: next }))}
            onTelecomPackagesChange={(next) => setBundle((b) => ({ ...b, telecomPackages: next }))}
            onWalletLocksChange={(next) => setBundle((b) => ({ ...b, walletWithdrawLocks: next }))}
            onBroadcastsChange={(next) => setBundle((b) => ({ ...b, broadcasts: next }))}
            onRefreshStore={refreshStore}
            onBackStore={() => navigate('store')}
            onRequestAuth={() => navigate('auth')}
            onSelfRemoved={async () => {
              const role = await checkUserStoreRole(session?.user?.email);
              setUserRole(role);
              if (role !== 'owner') navigate('store');
            }}
            onToast={addToast}
          />
        )}
      </main>

      {route !== 'auth' && (
        <Footer
          displayMode={bundle.storeDisplayMode}
          onNavigate={navigate}
          isOwner={userRole === 'owner'}
        />
      )}

      {route !== 'auth' && (
        <NasrAiWidget
          userName={userDisplayName}
          placeLabel={bundle.storeDisplayMode === 'exhibition' ? 'معرض نسر البرية' : 'متجر نسر البرية'}
          bundle={bundle}
          onNavigate={navigate}
          onOpenProduct={setSelectedProduct}
          onToast={addToast}
        />
      )}

      <ProductDetailModal
        product={selectedProduct}
        displayMode={bundle.storeDisplayMode}
        onClose={() => setSelectedProduct(null)}
        wished={selectedProduct ? wishlist.includes(selectedProduct.id) : false}
        onToggleWish={handleToggleWish}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
        currentUserId={session?.user?.id}
        currentUserName={userDisplayName}
        onRequestAuth={() => {
          setSelectedProduct(null);
          navigate('auth');
        }}
        onToast={addToast}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={handleClearCart}
        shippingRates={bundle.shippingRates}
        paymentSettings={bundle.paymentSettings}
        savedAddress={savedAddress}
        currentUserId={session?.user?.id}
        currentUserEmail={session?.user?.email}
        onToast={addToast}
        onOrderCreated={handleOrderCreated}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
