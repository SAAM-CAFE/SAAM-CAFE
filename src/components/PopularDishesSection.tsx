import { motion } from 'motion/react';
import { Plus, Minus, ArrowRight } from 'lucide-react';
import type { FoodItem } from '../types/restaurant';
import { ResilientImage } from './ResilientImage';

interface PopularDishesSectionProps {
  dishes: FoodItem[];
  quantities: Record<number, number>;
  isRestaurantOpen: boolean;
  onAdd: (item: FoodItem) => void;
  onRemove: (itemId: number) => void;
}

export function PopularDishesSection({
  dishes,
  quantities,
  isRestaurantOpen,
  onAdd,
  onRemove,
}: PopularDishesSectionProps) {
  if (dishes.length === 0) return null;

  return (
    <section id="popular" className="bg-[#1C120C] text-[#FAF5EE] py-20 sm:py-28">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 sm:mb-14">
          <div className="max-w-xl">
            <p className="text-sm font-semibold text-[#E26A2C] tracking-wide mb-3">
              Guest Favorites
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-[#FAF5EE]"
              style={{ textWrap: 'balance' }}
            >
              Most-Ordered Dishes at SAAM CAFE
            </h2>
          </div>

          <a
            href="#menu"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#E6D8C6] hover:text-[#E26A2C] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Explore full menu</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>

        {/* 4-Card Popular Dishes Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-7">
          {dishes.map((dish, idx) => {
            const qty = quantities[dish.id] || 0;
            const disabled = !isRestaurantOpen || !dish.isAvailable;

            return (
              <motion.article
                key={dish.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{
                  duration: 0.45,
                  delay: idx * 0.06,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`group flex flex-col bg-[#241710] border border-[#3E2A1E]/80 rounded-xl overflow-hidden transition-transform duration-200 ${
                  dish.isAvailable ? 'hover:-translate-y-1' : 'opacity-75'
                }`}
              >
                {/* Uniform 4:3 Culinary Photography */}
                <div className="relative aspect-[4/3] overflow-hidden bg-[#160E09]">
                  <ResilientImage
                    src={dish.imageUrl}
                    alt={dish.imageAlt}
                    className={`w-full h-full object-cover transition-transform duration-500 ${
                      dish.isAvailable ? 'group-hover:scale-105' : 'grayscale-[45%]'
                    }`}
                    fallbackLabel={dish.name}
                  />
                  {!dish.isAvailable && (
                    <div className="absolute inset-0 bg-[#160E09]/55 flex items-center justify-center">
                      <span className="text-xs font-semibold tracking-wide text-[#FAF5EE] bg-[#160E09]/90 border border-[#3E2A1E] px-3 py-1.5 rounded-md">
                        Out of Stock
                      </span>
                    </div>
                  )}
                </div>

                {/* Card Content */}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#D4C0A7]">
                      <span>{dish.highlightNote || dish.categoryLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{dish.dietary}</span>
                    </div>

                    <h3 className="mt-2 font-display text-lg font-semibold text-[#FAF5EE] leading-snug">
                      {dish.name}
                    </h3>

                    <p className="mt-2 text-sm leading-relaxed text-[#D4C0A7]/90 line-clamp-3">
                      {dish.description}
                    </p>
                  </div>

                  {/* Price & Add Control */}
                  <div className="mt-5 pt-4 border-t border-[#3E2A1E]/75 flex items-center justify-between gap-3">
                    <span className="font-sans text-base font-semibold text-[#FAF5EE] tabular-nums">
                      ₹{dish.priceInr}
                    </span>

                    {!dish.isAvailable ? (
                      <span className="text-xs font-medium text-[#D4C0A7]/70">
                        Out of Stock
                      </span>
                    ) : qty === 0 ? (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onAdd(dish)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#FAF5EE] bg-[#D45719] hover:bg-[#B3430D] disabled:bg-[#3E2A1E] disabled:text-[#D4C0A7]/60 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF5EE]"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isRestaurantOpen ? 'Add to Cart' : 'Closed'}</span>
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-2 bg-[#160E09] border border-[#D45719]/70 rounded-lg p-1">
                        <button
                          type="button"
                          onClick={() => onRemove(dish.id)}
                          aria-label={`Remove one ${dish.name}`}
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
                          onClick={() => onAdd(dish)}
                          aria-label={`Add one more ${dish.name}`}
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
      </div>
    </section>
  );
}
