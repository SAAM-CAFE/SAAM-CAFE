import { motion } from 'motion/react';
import { ArrowDownRight, ShoppingBag, Clock } from 'lucide-react';
import { IMAGES } from '../data/menuData';
import { RESTAURANT_CONFIG } from '../config/restaurantConfig';
import type { RestaurantStatus } from '../types/restaurant';
import { ResilientImage } from './ResilientImage';

interface HeroSectionProps {
  restaurantStatus: RestaurantStatus | null;
  totalItems: number;
  onOpenCart: () => void;
}

export function HeroSection({
  restaurantStatus,
  totalItems,
  onOpenCart,
}: HeroSectionProps) {
  const isOpen = restaurantStatus ? restaurantStatus.isOpen : true;

  return (
    <section
      id="home"
      className="relative min-h-[92vh] lg:min-h-[94vh] flex flex-col justify-between bg-[#160E09] text-[#FAF5EE] overflow-hidden"
    >
      {/* Full-bleed Culinary Atmosphere Backdrop */}
      <div className="absolute inset-0">
        <ResilientImage
          src={IMAGES.heroSpread}
          alt="SAAM CAFE Dehradun signature dining spread with kulhad masala chai, wood-fired pizza, gourmet burger, and copper handi dum biryani"
          loading="eager"
          className="w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#160E09]/92 via-[#160E09]/74 to-[#160E09]/42"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#160E09] via-transparent to-[#160E09]/55"
        />
      </div>

      {/* Main Hero Content */}
      <div className="relative z-10 max-w-7xl mx-auto w-full px-5 sm:px-8 pt-28 sm:pt-36 pb-16 flex-1 flex flex-col justify-center">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl"
        >
          {/* Restaurant Closed Alert Banner when closed */}
          {restaurantStatus && !restaurantStatus.isOpen && (
            <div
              role="status"
              className="mb-6 bg-[#3B1810]/95 border border-[#E26A2C]/60 rounded-xl p-4 sm:p-5 text-[#FAF5EE]"
            >
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-[#E26A2C] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-display text-base font-semibold">
                    Restaurant Closed — New Orders Temporarily Paused
                  </p>
                  <p className="mt-1 text-sm text-[#E6D8C6]">
                    {restaurantStatus.closedNotice}
                  </p>
                  {restaurantStatus.nextOpeningLabel && (
                    <p className="mt-2 text-xs font-semibold text-[#F5B08C] tabular-nums">
                      Next Opening: {restaurantStatus.nextOpeningLabel} (IST)
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <p className="text-sm font-medium text-[#E26A2C] tracking-wide mb-4">
            Dehradun, India <span aria-hidden="true" className="mx-2 text-[#D4C0A7]/60">·</span> Cafe &amp; Modern Indian Kitchen
          </p>

          <h1
            className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-semibold leading-[1.08] tracking-tight text-[#FAF5EE]"
            style={{ textWrap: 'balance' }}
          >
            Warm Evenings, Steaming Kulhad Chai &amp; Handcrafted Comfort Food.
          </h1>

          <p className="mt-6 text-base sm:text-lg leading-relaxed text-[#E6D8C6] max-w-xl">
            Welcome to <span className="text-[#FAF5EE] font-semibold">{RESTAURANT_CONFIG.name}</span>.
            Order freshly brewed masala chai, wood-fired pizzas, gourmet burgers, and copper-handi dum biryani straight from your table with instant UPI checkout.
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <a
              href="#menu"
              className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-sm sm:text-base font-semibold text-[#FAF5EE] bg-[#D45719] hover:bg-[#B3430D] rounded-lg shadow-lg shadow-[#160E09]/40 transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF5EE]"
            >
              <span>{isOpen ? 'View Menu & Order' : 'Browse Menu'}</span>
              <ArrowDownRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm sm:text-base font-semibold text-[#FAF5EE] bg-[#2B1C14]/80 hover:bg-[#3E2A1E] border border-[#D4C0A7]/30 rounded-lg backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E26A2C]"
            >
              <ShoppingBag className="w-4 h-4 text-[#E26A2C] shrink-0" aria-hidden="true" />
              <span className="tabular-nums">
                {totalItems > 0 ? `Open Cart (${totalItems})` : 'Table Ordering (1–10)'}
              </span>
            </button>
          </div>
        </motion.div>
      </div>

      {/* Architectural Full-Width Bottom Anchor Strip */}
      <div className="relative z-10 border-t border-[#3E2A1E]/75 bg-[#160E09]/80 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-5 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-8 text-sm">
          <div>
            <p className="text-xs text-[#D4C0A7]/80">Table Service</p>
            <p className="mt-0.5 font-medium text-[#FAF5EE]">
              Tables 1 – 10 · Verified UPI Checkout
            </p>
          </div>
          <div className="sm:border-l sm:border-[#3E2A1E]/80 sm:pl-8">
            <p className="text-xs text-[#D4C0A7]/80">Kitchen Status</p>
            <p className="mt-0.5 font-medium text-[#FAF5EE]">
              {restaurantStatus
                ? restaurantStatus.isOpen
                  ? `Open · ${restaurantStatus.reason}`
                  : restaurantStatus.nextOpeningLabel
                    ? `Closed · Opens ${restaurantStatus.nextOpeningLabel}`
                    : 'Currently Closed'
                : 'Dehradun, Uttarakhand'}
            </p>
          </div>
          <div className="sm:border-l sm:border-[#3E2A1E]/80 sm:pl-8">
            <p className="text-xs text-[#D4C0A7]/80">Today&apos;s Hours</p>
            <p className="mt-0.5 font-medium text-[#FAF5EE] tabular-nums">
              {restaurantStatus ? restaurantStatus.todayLabel : '11:00 AM – 10:30 PM'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
