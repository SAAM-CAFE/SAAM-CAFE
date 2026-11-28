import { motion } from 'motion/react';
import { IMAGES } from '../data/menuData';
import { RESTAURANT_CONFIG } from '../config/restaurantConfig';
import { ResilientImage } from './ResilientImage';

const CRAFT_PILLARS = [
  {
    index: '01.',
    title: 'Slow-Brewed Kulhad Chai',
    body: 'Hand-crushed green cardamom, fresh mountain ginger, and Assam leaves simmered to a rich aroma and served in earthy clay cups.',
  },
  {
    index: '02.',
    title: 'Stone-Baked & Flame-Grilled',
    body: 'Hand-stretched pizza dough baked to a crisp blistered edge alongside toasted brioche burgers layered with house-made sauces.',
  },
  {
    index: '03.',
    title: 'Royal Dum & Indian Classics',
    body: 'Aged basmati biryani sealed in copper handis and heirloom North Indian curries crafted fresh for family tables and evening gatherings.',
  },
];

export function AboutSection() {
  return (
    <section id="about" className="bg-[#FAF5EE] text-[#1C120C] py-20 sm:py-28">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-stretch">
          {/* Editorial Story Column */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-between"
          >
            <div>
              <p className="text-sm font-semibold text-[#D45719] tracking-wide mb-3">
                Our Story
              </p>
              <h2
                className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold leading-[1.15] text-[#1C120C]"
                style={{ textWrap: 'balance' }}
              >
                Where Dehradun&apos;s Evenings Slow Down Over Great Food.
              </h2>

              <p className="mt-5 text-base leading-relaxed text-[#594132] max-w-xl">
                Named after the golden twilight hour—<em className="font-display text-[#1C120C]">Saam</em>—our cafe was built around a simple belief: comfort food deserves craft. Whether you drop in after classes for a steaming kulhad of masala chai, share a wood-fired tandoori pizza with friends, or bring home a fragrant handi of dum biryani, every plate leaves our kitchen freshly prepared.
              </p>
            </div>

            <div className="mt-10 pt-8 border-t border-[#E6D8C6] space-y-6">
              {CRAFT_PILLARS.map((pillar) => (
                <div key={pillar.index} className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4">
                  <span className="font-display text-lg font-semibold text-[#D45719] sm:col-span-2 tabular-nums">
                    {pillar.index}
                  </span>
                  <div className="sm:col-span-10">
                    <h3 className="font-display text-lg font-semibold text-[#1C120C]">
                      {pillar.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#594132]">
                      {pillar.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Editorial Photography Column */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col gap-5"
          >
            <div className="relative flex-1 min-h-[320px] rounded-xl overflow-hidden bg-[#2B1C14]">
              <ResilientImage
                src={IMAGES.kulhadChai}
                alt="Freshly brewed kulhad masala chai with cardamom, cinnamon, and golden bun maska at SAAM CAFE"
                className="w-full h-full object-cover"
                fallbackLabel="SAAM CAFE Signature Kulhad Chai"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#160E09]/75 via-transparent to-transparent"
              />
              <div className="absolute bottom-0 inset-x-0 p-6 text-[#FAF5EE]">
                <p className="text-xs text-[#E6D8C6]">Crafted Daily in Dehradun</p>
                <p className="font-display text-xl font-medium mt-1">
                  Freshly ground spices, hand-tossed dough &amp; zero shortcuts.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-5">
              <div className="bg-[#F3EADF] border border-[#E6D8C6] rounded-xl p-5">
                <p className="font-display text-2xl sm:text-3xl font-semibold text-[#1C120C] tabular-nums">
                  100%
                </p>
                <p className="mt-1 text-xs sm:text-sm text-[#594132]">
                  Made fresh to order with locally sourced produce &amp; whole spices
                </p>
              </div>
              <div className="bg-[#F3EADF] border border-[#E6D8C6] rounded-xl p-5">
                <p className="font-display text-2xl sm:text-3xl font-semibold text-[#1C120C]">
                  Dine-In &amp; Go
                </p>
                <p className="mt-1 text-xs sm:text-sm text-[#594132]">
                  Cozy cafe tables with instant table ordering at {RESTAURANT_CONFIG.name}
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
