import { Instagram, Facebook, Youtube, ShieldCheck } from 'lucide-react';
import { RESTAURANT_CONFIG } from '../config/restaurantConfig';

interface FooterProps {
  onOpenAdmin: () => void;
}

export function Footer({ onOpenAdmin }: FooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#160E09] text-[#E6D8C6] border-t border-[#3E2A1E]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#2B1C14]">
          {/* Brand Column */}
          <div className="md:col-span-5">
            <a
              href="#home"
              className="font-display text-2xl font-semibold tracking-tight text-[#FAF5EE]"
            >
              {RESTAURANT_CONFIG.name}
            </a>
            <p className="mt-3 text-sm leading-relaxed text-[#D4C0A7] max-w-sm">
              A warm evening cafe and modern kitchen in Dehradun celebrating slow-brewed kulhad chai, wood-fired pizzas, handcrafted burgers, aromatic dum biryani, and timeless Indian comfort food.
            </p>
          </div>

          {/* Quick Navigation */}
          <div className="md:col-span-3">
            <h3 className="font-display text-sm font-semibold text-[#FAF5EE] tracking-wide">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <a href="#home" className="hover:text-[#E26A2C] transition-colors">
                  Home
                </a>
              </li>
              <li>
                <a href="#about" className="hover:text-[#E26A2C] transition-colors">
                  About Us
                </a>
              </li>
              <li>
                <a href="#popular" className="hover:text-[#E26A2C] transition-colors">
                  Popular Dishes
                </a>
              </li>
              <li>
                <a href="#menu" className="hover:text-[#E26A2C] transition-colors">
                  Full Menu
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-[#E26A2C] transition-colors">
                  Location &amp; Track Order
                </a>
              </li>
            </ul>
          </div>

          {/* Location & Socials */}
          <div className="md:col-span-4">
            <h3 className="font-display text-sm font-semibold text-[#FAF5EE] tracking-wide">
              Connect With Us
            </h3>
            <p className="mt-4 text-sm text-[#D4C0A7] leading-relaxed">
              {RESTAURANT_CONFIG.address.line1}, {RESTAURANT_CONFIG.city}
            </p>
            <p className="mt-1 text-sm text-[#FAF5EE] tabular-nums">
              {RESTAURANT_CONFIG.phoneDisplay}
            </p>

            {/* Social Media Links */}
            <div className="mt-5 flex items-center gap-3">
              <a
                href={RESTAURANT_CONFIG.socials.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="SAAM CAFE on Instagram"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg bg-[#241710] border border-[#3E2A1E] text-[#E6D8C6] hover:text-[#FAF5EE] hover:border-[#E26A2C] hover:bg-[#D45719] transition-colors"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href={RESTAURANT_CONFIG.socials.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="SAAM CAFE on Facebook"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg bg-[#241710] border border-[#3E2A1E] text-[#E6D8C6] hover:text-[#FAF5EE] hover:border-[#E26A2C] hover:bg-[#D45719] transition-colors"
              >
                <Facebook className="w-4 h-4" />
              </a>
              <a
                href={RESTAURANT_CONFIG.socials.youtube}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="SAAM CAFE on YouTube"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg bg-[#241710] border border-[#3E2A1E] text-[#E6D8C6] hover:text-[#FAF5EE] hover:border-[#E26A2C] hover:bg-[#D45719] transition-colors"
              >
                <Youtube className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Copyright + Admin Portal Entry */}
        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#D4C0A7]/80">
          <p>
            © {year} {RESTAURANT_CONFIG.name}, Dehradun. All rights reserved.
          </p>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4C0A7] hover:text-[#E26A2C] transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Owner Admin Dashboard</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
