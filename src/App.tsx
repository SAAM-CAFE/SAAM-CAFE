import { useState, useEffect, useMemo, useCallback } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import type {
  CustomerReview,
  FoodItem,
  StorefrontBootstrap,
} from './types/restaurant';
import { apiRequest } from './lib/api';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { AboutSection } from './components/AboutSection';
import { PopularDishesSection } from './components/PopularDishesSection';
import { MenuSection } from './components/MenuSection';
import { ReviewsSection } from './components/ReviewsSection';
import { LocationContactSection } from './components/LocationContactSection';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { Footer } from './components/Footer';
import { AdminDashboard } from './components/admin/AdminDashboard';

function isAdminPath(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.startsWith('/admin');
}

export default function App() {
  const [view, setView] = useState<'store' | 'admin'>(() =>
    isAdminPath() ? 'admin' : 'store'
  );
  const [storeData, setStoreData] = useState<StorefrontBootstrap | null>(null);
  const [loadingStore, setLoadingStore] = useState(true);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [cartOpen, setCartOpen] = useState(false);

  const loadStorefront = useCallback(async () => {
    setLoadingStore(true);
    setStoreError(null);
    try {
      const data = await apiRequest<StorefrontBootstrap>('/api/public/bootstrap');
      setStoreData(data);

      // Remove any cart items that are now out of stock or deleted
      const availableIds = new Set(
        data.items.filter((i) => i.isAvailable).map((i) => i.id)
      );
      setQuantities((prev) => {
        const next: Record<number, number> = {};
        for (const [idStr, qty] of Object.entries(prev)) {
          const id = Number(idStr);
          if (availableIds.has(id) && qty > 0) {
            next[id] = qty;
          }
        }
        return next;
      });
    } catch (err: any) {
      setStoreError(
        err.message || 'Unable to load the live menu right now. Please try refreshing.'
      );
    } finally {
      setLoadingStore(false);
    }
  }, []);

  useEffect(() => {
    loadStorefront();
  }, [loadStorefront]);

  useEffect(() => {
    const handlePopState = () => {
      setView(isAdminPath() ? 'admin' : 'store');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = (target: 'store' | 'admin') => {
    const path = target === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setView(target);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    if (target === 'store') {
      loadStorefront();
    }
  };

  const items = storeData?.items || [];
  const categories = storeData?.categories || [];
  const reviews = storeData?.reviews || [];
  const operatingHours = storeData?.operatingHours || [];
  const restaurantStatus = storeData?.restaurantStatus || null;
  const paymentConfig = storeData?.paymentConfig || null;
  const isRestaurantOpen = restaurantStatus ? restaurantStatus.isOpen : true;

  const popularDishes = useMemo(
    () => items.filter((item) => item.isPopular).slice(0, 4),
    [items]
  );

  const handleAddItem = (item: FoodItem) => {
    if (!isRestaurantOpen || !item.isAvailable) return;
    setQuantities((prev) => ({
      ...prev,
      [item.id]: (prev[item.id] || 0) + 1,
    }));
  };

  const handleRemoveItem = (itemId: number) => {
    setQuantities((prev) => {
      const current = prev[itemId] || 0;
      if (current <= 1) {
        const next = { ...prev };
        delete next[itemId];
        return next;
      }
      return { ...prev, [itemId]: current - 1 };
    });
  };

  const handleClearCart = () => {
    setQuantities({});
  };

  const handleReviewAdded = (newReview: CustomerReview) => {
    setStoreData((prev) =>
      prev ? { ...prev, reviews: [newReview, ...prev.reviews] } : prev
    );
  };

  const { totalItems, subtotal } = useMemo(() => {
    let itemsCount = 0;
    let totalAmount = 0;
    for (const item of items) {
      const qty = quantities[item.id] || 0;
      if (qty > 0) {
        itemsCount += qty;
        totalAmount += qty * item.priceInr;
      }
    }
    return { totalItems: itemsCount, subtotal: totalAmount };
  }, [items, quantities]);

  if (view === 'admin') {
    return (
      <AdminDashboard
        onBackToStore={() => navigateTo('store')}
        onStorefrontUpdated={loadStorefront}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF5EE] text-[#1C120C]">
      <Navbar
        totalItems={totalItems}
        subtotal={subtotal}
        isRestaurantOpen={isRestaurantOpen}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        <HeroSection
          restaurantStatus={restaurantStatus}
          totalItems={totalItems}
          onOpenCart={() => setCartOpen(true)}
        />

        {storeError && (
          <div className="bg-[#FFF5F5] border-b border-[#9B2226]/25 px-5 py-4">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-sm text-[#9B2226]">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{storeError}</span>
              </div>
              <button
                type="button"
                onClick={loadStorefront}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#9B2226] text-white rounded-md cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          </div>
        )}

        <AboutSection />

        <PopularDishesSection
          dishes={popularDishes}
          quantities={quantities}
          isRestaurantOpen={isRestaurantOpen}
          onAdd={handleAddItem}
          onRemove={handleRemoveItem}
        />

        <MenuSection
          categories={categories}
          items={items}
          quantities={quantities}
          totalItems={totalItems}
          subtotal={subtotal}
          restaurantStatus={restaurantStatus}
          loading={loadingStore}
          onAdd={handleAddItem}
          onRemove={handleRemoveItem}
          onOpenCart={() => setCartOpen(true)}
        />

        <ReviewsSection reviews={reviews} onReviewAdded={handleReviewAdded} />

        <LocationContactSection
          operatingHours={operatingHours}
          restaurantStatus={restaurantStatus}
        />
      </main>

      <Footer onOpenAdmin={() => navigateTo('admin')} />

      <CartCheckoutDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={items}
        quantities={quantities}
        restaurantStatus={restaurantStatus}
        paymentConfig={paymentConfig}
        onAdd={handleAddItem}
        onRemove={handleRemoveItem}
        onClear={handleClearCart}
      />
    </div>
  );
}
