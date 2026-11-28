import { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { Plus, Minus, ShoppingBag, Clock } from 'lucide-react';
import type {
  DietaryType,
  FoodCategory,
  FoodItem,
  RestaurantStatus,
} from '../types/restaurant';
import { ResilientImage } from './ResilientImage';

interface MenuSectionProps {
  categories: FoodCategory[];
  items: FoodItem[];
  quantities: Record<number, number>;
  totalItems: number;
  subtotal: number;
  restaurantStatus: RestaurantStatus | null;
  loading: boolean;
  onAdd: (item: FoodItem) => void;
  onRemove: (itemId: number) => void;
  onOpenCart: () => void;
}

type DietaryFilter = 'All' | DietaryType;

export function MenuSection({
  categories,
  items,
  quantities,
  totalItems,
  subtotal,
  restaurantStatus,
  loading,
  onAdd,
  onRemove,
  onOpenCart,
}: MenuSectionProps) {
  const [activeCategoryId, setActiveCategoryId] = useState<'all' | number>('all');
  const [dietaryFilter, setDietaryFilter] = useState<DietaryFilter>('All');

  const isRestaurantOpen = restaurantStatus ? restaurantStatus.isOpen : true;

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesCategory =
        activeCategoryId === 'all' || item.categoryId === activeCategoryId;
      const matchesDietary =
        dietaryFilter === 'All' || item.dietary === dietaryFilter;
      return matchesCategory && matchesDietary;
    });
  }, [items, activeCategoryId, dietaryFilter]);

  return (
    <section id="menu" className="bg-[#FAF5EE] text-[#1C120C] py-20 sm:py-28">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        {/* Restaurant Closed Inline Notice */}
        {restaurantStatus && !restaurantStatus.isOpen && (
          <div className="mb-10 bg-[#2B1C14] text-[#FAF5EE] rounded-xl p-5 sm:p-6 border border-[#D45719]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-[#E26A2C] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-display text-lg font-semibold">
                  Restaurant Closed — Ordering Disabled
                </p>
                <p className="mt-1 text-sm text-[#E6D8C6]">
                  {restaurantStatus.closedNotice}
                </p>
              </div>
            </div>
            {restaurantStatus.nextOpeningLabel && (
              <div className="sm:text-right shrink-0">
                <p className="text-xs text-[#D4C0A7]">Next Opening Time</p>
                <p className="font-semibold text-sm text-[#E26A2C] tabular-nums mt-0.5">
                  {restaurantStatus.nextOpeningLabel}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E6D8C6]">
          <div className="max-w-xl">
            <p className="text-sm font-semibold text-[#D45719] tracking-wide mb-3">
              Our Menu
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-[#1C120C]"
              style={{ textWrap: 'balance' }}
            >
              Freshly Prepared From Chai Kettle to Tandoor
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#594132]">
              Add dishes to your cart, select your Table (1–10), and complete checkout securely with verified UPI payment.
            </p>
          </div>

          {/* Dietary Filter Control */}
          <div
            role="group"
            aria-label="Filter by dietary preference"
            className="inline-flex items-center self-start lg:self-auto gap-1 p-1 bg-[#F3EADF] border border-[#E6D8C6] rounded-lg"
          >
            {(['All', 'Veg', 'Non-Veg'] as DietaryFilter[]).map((diet) => {
              const active = dietaryFilter === diet;
              return (
                <button
                  key={diet}
                  type="button"
                  onClick={() => setDietaryFilter(diet)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D45719] ${
                    active
                      ? 'bg-[#1C120C] text-[#FAF5EE]'
                      : 'text-[#594132] hover:text-[#1C120C]'
                  }`}
                >
                  {diet}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Filter Bar */}
        <div
          role="tablist"
          aria-label="Menu categories"
          className="mt-6 flex items-center gap-2 overflow-x-auto pb-2 -mx-1 px-1"
        >
          <button
            role="tab"
            type="button"
            aria-selected={activeCategoryId === 'all'}
            onClick={() => setActiveCategoryId('all')}
            className={`px-4 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D45719] ${
              activeCategoryId === 'all'
                ? 'bg-[#D45719] text-[#FAF5EE]'
                : 'bg-[#F3EADF] text-[#2B1C14] hover:bg-[#E6D8C6]'
            }`}
          >
            All Dishes
          </button>

          {categories.map((category) => {
            const isActive = activeCategoryId === category.id;
            return (
              <button
                key={category.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setActiveCategoryId(category.id)}
                className={`px-4 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D45719] ${
                  isActive
                    ? 'bg-[#D45719] text-[#FAF5EE]'
                    : 'bg-[#F3EADF] text-[#2B1C14] hover:bg-[#E6D8C6]'
                }`}
              >
                {category.name}
              </button>
            );
          })}
        </div>

        {/* Menu Cards Grid */}
        {loading ? (
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white/70 border border-[#E6D8C6] rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#E6D8C6]/70" />
                <div className="p-6 space-y-3">
                  <div className="h-3 w-1/3 bg-[#E6D8C6] rounded" />
                  <div className="h-5 w-3/4 bg-[#E6D8C6] rounded" />
                  <div className="h-4 w-full bg-[#F3EADF] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="mt-12 py-16 text-center bg-[#F3EADF] border border-[#E6D8C6] rounded-xl px-6">
            <p className="font-display text-xl text-[#1C120C]">
              No dishes match this filter combination.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveCategoryId('all');
                setDietaryFilter('All');
              }}
              className="mt-4 px-5 py-2.5 text-sm font-semibold text-[#FAF5EE] bg-[#1C120C] hover:bg-[#2B1C14] rounded-lg transition-colors cursor-pointer"
            >
              Show All Dishes
            </button>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {filteredItems.map((item) => {
              const qty = quantities[item.id] || 0;
              const disabled = !isRestaurantOpen || !item.isAvailable;

              return (
                <motion.article
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className={`group flex flex-col bg-white/80 border border-[#E6D8C6] rounded-xl overflow-hidden transition-transform duration-200 ${
                    item.isAvailable
                      ? 'hover:-translate-y-0.5 hover:shadow-md hover:shadow-[#1C120C]/5'
                      : 'opacity-75'
                  }`}
                >
                  {/* 4:3 Food Photography */}
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#2B1C14]">
                    <ResilientImage
                      src={item.imageUrl}
                      alt={item.imageAlt}
                      className={`w-full h-full object-cover transition-transform duration-500 ${
                        item.isAvailable ? 'group-hover:scale-105' : 'grayscale-[50%]'
                      }`}
                      fallbackLabel={item.name}
                    />
                    {!item.isAvailable && (
                      <div className="absolute inset-0 bg-[#160E09]/55 flex items-center justify-center">
                        <span className="text-xs font-semibold tracking-wide text-[#FAF5EE] bg-[#160E09]/90 border border-[#3E2A1E] px-3 py-1.5 rounded-md">
                          Currently Out of Stock
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Dish Details */}
                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-medium text-[#594132]">
                        <span>{item.categoryLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            item.dietary === 'Veg'
                              ? 'text-[#2D6A4F] font-semibold'
                              : 'text-[#9B2226] font-semibold'
                          }
                        >
                          {item.dietary}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{item.prepTime}</span>
                      </div>

                      <div className="mt-2 flex items-baseline justify-between gap-4">
                        <h3 className="font-display text-lg font-semibold text-[#1C120C] leading-snug">
                          {item.name}
                        </h3>
                        <span className="font-sans text-base font-bold text-[#D45719] tabular-nums shrink-0">
                          ₹{item.priceInr}
                        </span>
                      </div>

                      <p className="mt-2.5 text-sm leading-relaxed text-[#594132]">
                        {item.description}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-[#E6D8C6]/80 flex items-center justify-between gap-3">
                      <span className="text-xs text-[#594132]">
                        {!item.isAvailable
                          ? 'Out of Stock'
                          : item.highlightNote || 'Freshly prepared'}
                      </span>

                      {!item.isAvailable ? (
                        <span className="text-xs font-semibold text-[#9B2226]">
                          Unavailable
                        </span>
                      ) : qty === 0 ? (
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => onAdd(item)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1C120C] bg-[#F3EADF] hover:bg-[#D45719] hover:text-[#FAF5EE] disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D45719]"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isRestaurantOpen ? 'Add' : 'Closed'}</span>
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-2 bg-[#1C120C] rounded-lg p-1">
                          <button
                            type="button"
                            onClick={() => onRemove(item.id)}
                            aria-label={`Remove one ${item.name}`}
                            className="w-7 h-7 inline-flex items-center justify-center rounded-md text-[#FAF5EE] hover:bg-[#2B1C14] transition-colors cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="min-w-[1.25rem] text-center text-xs font-semibold text-[#FAF5EE] tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            disabled={!isRestaurantOpen}
                            onClick={() => onAdd(item)}
                            aria-label={`Add one more ${item.name}`}
                            className="w-7 h-7 inline-flex items-center justify-center rounded-md bg-[#D45719] text-[#FAF5EE] hover:bg-[#B3430D] disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}

        {/* Inline Cart Summary Bar */}
        <div className="mt-12 bg-[#1C120C] text-[#FAF5EE] rounded-xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="font-display text-xl sm:text-2xl font-semibold">
              {totalItems > 0
                ? `${totalItems} ${totalItems === 1 ? 'item' : 'items'} in your table cart`
                : isRestaurantOpen
                  ? 'Order Straight From Tables 1 – 10'
                  : 'SAAM CAFE Is Currently Closed'}
            </p>
            <p className="mt-1.5 text-sm text-[#D4C0A7]">
              {totalItems > 0 ? (
                <span>
                  Current bill:{' '}
                  <strong className="text-[#FAF5EE] tabular-nums">₹{subtotal}</strong> · Select your table number &amp; complete secure UPI payment in checkout.
                </span>
              ) : isRestaurantOpen ? (
                'Tap "+ Add" on any dish above to build your table order. Orders above ₹100 require verified online UPI payment.'
              ) : restaurantStatus?.nextOpeningLabel ? (
                `New orders resume ${restaurantStatus.nextOpeningLabel}.`
              ) : (
                'Ordering is temporarily paused.'
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-[#FAF5EE] bg-[#D45719] hover:bg-[#B3430D] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF5EE]"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span className="tabular-nums">
              {totalItems > 0 ? `Proceed to Checkout (₹${subtotal})` : 'Open Cart & Track Order'}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
