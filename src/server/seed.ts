import { count, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  adminUsers,
  customerReviews,
  foodCategories,
  foodItems,
  restaurantOperatingHours,
  restaurantSettings,
} from '../db/schema.ts';

const IMAGES = {
  heroSpread: '/src/assets/images/hero_saam_cafe_spread_1795875159281.jpg',
  kulhadChai: '/src/assets/images/dish_kulhad_masala_chai_1795875162378.jpg',
  tandooriPizza: '/src/assets/images/dish_tandoori_pizza_1795875166209.jpg',
  gourmetBurger: '/src/assets/images/dish_gourmet_burger_1795875164119.jpg',
  dumBiryani: '/src/assets/images/dish_royal_dum_biryani_1795875163945.jpg',
} as const;

const DEFAULT_OWNER_EMAIL = 'sumitchauhanthakur158@gmail.com';

const INITIAL_CATEGORIES = [
  { slug: 'chai', name: 'Chai & Drinks', sortOrder: 1 },
  { slug: 'pizza', name: 'Artisanal Pizza', sortOrder: 2 },
  { slug: 'burgers', name: 'Gourmet Burgers', sortOrder: 3 },
  { slug: 'biryani', name: 'Dum Biryani', sortOrder: 4 },
  { slug: 'indian', name: 'Indian Classics', sortOrder: 5 },
];

const INITIAL_ITEMS = [
  {
    slug: 'kulhad-masala-chai',
    categorySlug: 'chai',
    name: 'Signature Kulhad Masala Chai',
    priceInr: 70,
    dietary: 'Veg',
    prepTime: '8 mins',
    description:
      'Assam CTC leaves slow-simmered with crushed green cardamom, fresh ginger, cinnamon bark, and creamy milk, poured steaming into an earthy clay kulhad.',
    imageUrl: IMAGES.kulhadChai,
    imageAlt: 'Steaming terracotta kulhad cups of spiced masala chai with cardamom and bun maska',
    isPopular: true,
    highlightNote: 'House Favorite',
    sortOrder: 1,
  },
  {
    slug: 'kesar-elaichi-chai',
    categorySlug: 'chai',
    name: 'Kesar Elaichi Shahi Chai',
    priceInr: 95,
    dietary: 'Veg',
    prepTime: '10 mins',
    description:
      'Velvety spiced tea steeped with Kashmiri saffron strands and roasted pistachio slivers, crafted for crisp Dehradun evenings.',
    imageUrl: IMAGES.kulhadChai,
    imageAlt: 'Saffron and cardamom infused Indian chai served warm in clay cups',
    isPopular: false,
    highlightNote: null,
    sortOrder: 2,
  },
  {
    slug: 'chai-bun-maska-combo',
    categorySlug: 'chai',
    name: 'Saam Evening Chai & Bun Maska',
    priceInr: 130,
    dietary: 'Veg',
    prepTime: '10 mins',
    description:
      'Two hot kulhads of adrak-elaichi masala chai paired with our toasted brioche bun generously layered with whipped salted butter.',
    imageUrl: IMAGES.kulhadChai,
    imageAlt: 'Clay kulhad chai served alongside golden toasted bun maska on wooden board',
    isPopular: false,
    highlightNote: null,
    sortOrder: 3,
  },
  {
    slug: 'tandoori-paneer-pizza',
    categorySlug: 'pizza',
    name: 'Wood-Fired Tandoori Paneer Pizza',
    priceInr: 340,
    dietary: 'Veg',
    prepTime: '18 mins',
    description:
      'Hand-stretched 10-inch blistered crust topped with smoky tandoori-marinated cottage cheese, charred red onions, bell peppers, and bubbling mozzarella.',
    imageUrl: IMAGES.tandooriPizza,
    imageAlt: 'Freshly baked wood-fired tandoori paneer pizza on a dark slate board',
    isPopular: true,
    highlightNote: 'Chef Signature',
    sortOrder: 4,
  },
  {
    slug: 'smoked-chicken-tikka-pizza',
    categorySlug: 'pizza',
    name: 'Chargrilled Chicken Tikka Pizza',
    priceInr: 390,
    dietary: 'Non-Veg',
    prepTime: '20 mins',
    description:
      'Roasted tomato makhani glaze, juicy tandoori chicken tikka morsels, pickled jalapenos, melted mozzarella, and fresh coriander finish.',
    imageUrl: IMAGES.tandooriPizza,
    imageAlt: 'Stone-baked Indian spiced tikka pizza with fresh herbs and melted mozzarella',
    isPopular: false,
    highlightNote: null,
    sortOrder: 5,
  },
  {
    slug: 'farmhouse-truffle-pizza',
    categorySlug: 'pizza',
    name: 'Doon Valley Farmhouse Pizza',
    priceInr: 310,
    dietary: 'Veg',
    prepTime: '16 mins',
    description:
      'Slow-roasted garlic marinara, wild mushrooms, sweet golden corn, caramelized onions, and herbed olive oil drizzle on crisp sourdough.',
    imageUrl: IMAGES.tandooriPizza,
    imageAlt: 'Crisp wood-fired farmhouse vegetable pizza served hot',
    isPopular: false,
    highlightNote: null,
    sortOrder: 6,
  },
  {
    slug: 'peri-peri-smash-burger',
    categorySlug: 'burgers',
    name: 'Crispy Peri-Peri Cafe Burger',
    priceInr: 220,
    dietary: 'Veg',
    prepTime: '14 mins',
    description:
      'Golden-crisp spiced patty stacked inside a toasted sesame brioche bun with melted cheddar, pickled red onions, house peri-peri aioli, and hand-cut masala fries.',
    imageUrl: IMAGES.gourmetBurger,
    imageAlt: 'Stacked crispy gourmet burger with melted cheddar and seasoned fries',
    isPopular: true,
    highlightNote: 'Best Seller',
    sortOrder: 7,
  },
  {
    slug: 'smoky-tandoori-chicken-burger',
    categorySlug: 'burgers',
    name: 'Smoky Tandoori Chicken Burger',
    priceInr: 260,
    dietary: 'Non-Veg',
    prepTime: '15 mins',
    description:
      'Buttermilk-crisp spiced chicken fillet glazed in smoky tandoori mayo, aged cheddar, crisp greens, and spiced potato wedges.',
    imageUrl: IMAGES.gourmetBurger,
    imageAlt: 'Gourmet crispy chicken burger on toasted brioche bun with masala fries',
    isPopular: false,
    highlightNote: null,
    sortOrder: 8,
  },
  {
    slug: 'double-cheese-aloo-melt',
    categorySlug: 'burgers',
    name: 'Double Cheddar Cafe Crunch Burger',
    priceInr: 190,
    dietary: 'Veg',
    prepTime: '12 mins',
    description:
      'Herb-crusted potato and roasted corn patty with twin slices of melted cheddar, tangy tamarind-mustard relish, and crunchy slaw.',
    imageUrl: IMAGES.gourmetBurger,
    imageAlt: 'Double cheese crunch burger plated with crispy seasoned fries',
    isPopular: false,
    highlightNote: null,
    sortOrder: 9,
  },
  {
    slug: 'royal-chicken-dum-biryani',
    categorySlug: 'biryani',
    name: 'Royal Handi Chicken Dum Biryani',
    priceInr: 350,
    dietary: 'Non-Veg',
    prepTime: '22 mins',
    description:
      'Fragrant long-grain aged basmati rice slow-cooked under dum with tender spiced chicken, saffron milk, golden birista onions, and mint, served with chilled cucumber raita.',
    imageUrl: IMAGES.dumBiryani,
    imageAlt: 'Hammered copper handi filled with saffron basmati dum biryani and cucumber raita',
    isPopular: true,
    highlightNote: 'Slow-Cooked',
    sortOrder: 10,
  },
  {
    slug: 'subz-zafrani-dum-biryani',
    categorySlug: 'biryani',
    name: 'Subz Zafrani Handi Biryani',
    priceInr: 280,
    dietary: 'Veg',
    prepTime: '20 mins',
    description:
      'Seasonal roasted vegetables and malai paneer layered with saffron-scented basmati, whole garam masala, and roasted cashews in a copper handi.',
    imageUrl: IMAGES.dumBiryani,
    imageAlt: 'Aromatic vegetable saffron dum biryani served in copper pot with raita',
    isPopular: false,
    highlightNote: null,
    sortOrder: 11,
  },
  {
    slug: 'paneer-butter-masala-naan',
    categorySlug: 'indian',
    name: 'Paneer Lababdar & Garlic Naan Bowl',
    priceInr: 310,
    dietary: 'Veg',
    prepTime: '18 mins',
    description:
      'Velvety tomato-cashew gravy finished with charred cottage cheese cubes, fenugreek leaves, and buttered tandoori garlic naan.',
    imageUrl: IMAGES.heroSpread,
    imageAlt: 'Warm Indian cafe comfort feast featuring rich curries, naan, and biryani',
    isPopular: false,
    highlightNote: null,
    sortOrder: 12,
  },
  {
    slug: 'saam-butter-chicken-platter',
    categorySlug: 'indian',
    name: 'Old-Style Butter Chicken & Laccha Paratha',
    priceInr: 360,
    dietary: 'Non-Veg',
    prepTime: '20 mins',
    description:
      'Tandoor-smoked chicken simmered in rich heirloom tomato makhani gravy, accompanied by two flaky whole-wheat laccha parathas and pickled onions.',
    imageUrl: IMAGES.heroSpread,
    imageAlt: 'Indian butter chicken and handcrafted flatbreads served on warm wooden table',
    isPopular: false,
    highlightNote: null,
    sortOrder: 13,
  },
  {
    slug: 'tandoori-platter-trio',
    categorySlug: 'indian',
    name: 'Saam Cafe Evening Sharing Platter',
    priceInr: 420,
    dietary: 'Veg',
    prepTime: '20 mins',
    description:
      'Charred malai paneer tikka, crispy herb-stuffed mushrooms, spiced soya chaap, mint-coriander chutney, and masala laccha onions built for sharing.',
    imageUrl: IMAGES.heroSpread,
    imageAlt: 'Warm evening cafe platter with grilled starters and dips',
    isPopular: false,
    highlightNote: null,
    sortOrder: 14,
  },
];

const INITIAL_REVIEWS = [
  {
    customerName: 'Aarav Rawat',
    context: 'Local Regular · Dehradun',
    rating: 5,
    dishOrdered: 'Signature Kulhad Masala Chai & Bun Maska',
    quote:
      'Hands down the coziest evening spot in town. The kulhad chai hits the exact ginger-cardamom balance you crave after a chilly Dehradun evening, and the warm lighting makes you want to linger for hours.',
    isPublished: true,
  },
  {
    customerName: 'Meera & Friends',
    context: 'Weekend Dinner · Dehradun',
    rating: 5,
    dishOrdered: 'Wood-Fired Tandoori Paneer Pizza',
    quote:
      'Rarely does a cafe nail both fast food and proper Indian flavors equally well. The tandoori paneer crust had a crisp char and our table ordered a second handi of dum biryani before we even finished the first.',
    isPublished: true,
  },
  {
    customerName: 'Rohan Bisht',
    context: 'Table Dine-In · Dehradun',
    rating: 5,
    dishOrdered: 'Crispy Peri-Peri Cafe Burger & Handi Biryani',
    quote:
      'Ordered right from our table and everything arrived piping hot, fresh, and full of flavor. The peri-peri burger with masala fries is an instant classic.',
    isPublished: true,
  },
];

const INITIAL_HOURS = [
  { dayOfWeek: 0, dayName: 'Sunday', isOpen: true, openTime: '10:30', closeTime: '23:00' },
  { dayOfWeek: 1, dayName: 'Monday', isOpen: true, openTime: '11:00', closeTime: '22:30' },
  { dayOfWeek: 2, dayName: 'Tuesday', isOpen: true, openTime: '11:00', closeTime: '22:30' },
  { dayOfWeek: 3, dayName: 'Wednesday', isOpen: true, openTime: '11:00', closeTime: '22:30' },
  { dayOfWeek: 4, dayName: 'Thursday', isOpen: true, openTime: '11:00', closeTime: '22:30' },
  { dayOfWeek: 5, dayName: 'Friday', isOpen: true, openTime: '11:00', closeTime: '23:30' },
  { dayOfWeek: 6, dayName: 'Saturday', isOpen: true, openTime: '11:00', closeTime: '23:30' },
];

let seedPromise: Promise<void> | null = null;
let seeded = false;

export function getAllowedOwnerEmails(): string[] {
  const envEmails = (process.env.ADMIN_OWNER_EMAIL || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const all = new Set<string>([DEFAULT_OWNER_EMAIL.toLowerCase(), ...envEmails]);
  return Array.from(all);
}

/**
 * Lazy on-demand database seeder. Never called eagerly on server startup.
 * Safe under concurrent HTTP requests.
 */
export async function ensureSeeded(): Promise<void> {
  if (seeded) return;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    try {
      // 1. Ensure owner admin emails exist
      const ownerEmails = getAllowedOwnerEmails();
      for (const email of ownerEmails) {
        await db
          .insert(adminUsers)
          .values({
            email,
            displayName: 'Restaurant Owner',
            role: 'owner',
            isActive: true,
          })
          .onConflictDoNothing({ target: adminUsers.email });
      }

      // 2. Ensure singleton restaurant_settings row exists
      await db
        .insert(restaurantSettings)
        .values({
          id: 1,
          manualStatus: 'auto',
          closedNotice:
            'SAAM CAFE is currently closed. Please check our next opening time and visit us soon!',
          smallOrderPaymentMode: 'upi_or_counter',
        })
        .onConflictDoNothing({ target: restaurantSettings.id });

      // 3. Ensure operating hours exist for all 7 days
      for (const day of INITIAL_HOURS) {
        await db
          .insert(restaurantOperatingHours)
          .values(day)
          .onConflictDoNothing({ target: restaurantOperatingHours.dayOfWeek });
      }

      // 4. Seed categories & food items only if categories table is empty
      const [{ value: categoryCount }] = await db
        .select({ value: count() })
        .from(foodCategories);

      if (categoryCount === 0) {
        const insertedCats = await db
          .insert(foodCategories)
          .values(INITIAL_CATEGORIES)
          .onConflictDoNothing({ target: foodCategories.slug })
          .returning();

        const catMap = new Map<string, number>();
        for (const cat of insertedCats) {
          catMap.set(cat.slug, cat.id);
        }
        if (catMap.size === 0) {
          const existingCats = await db.select().from(foodCategories);
          for (const cat of existingCats) {
            catMap.set(cat.slug, cat.id);
          }
        }

        const itemRows = INITIAL_ITEMS.map((item) => {
          const catId = catMap.get(item.categorySlug);
          if (!catId) return null;
          return {
            slug: item.slug,
            categoryId: catId,
            name: item.name,
            description: item.description,
            priceInr: item.priceInr,
            dietary: item.dietary,
            prepTime: item.prepTime,
            imageUrl: item.imageUrl,
            imageAlt: item.imageAlt,
            isPopular: item.isPopular,
            highlightNote: item.highlightNote,
            isAvailable: true,
            sortOrder: item.sortOrder,
          };
        }).filter((row): row is NonNullable<typeof row> => row !== null);

        if (itemRows.length > 0) {
          await db
            .insert(foodItems)
            .values(itemRows)
            .onConflictDoNothing({ target: foodItems.slug });
        }
      }

      // 5. Seed sample reviews only if customer_reviews table is empty
      const [{ value: reviewCount }] = await db
        .select({ value: count() })
        .from(customerReviews);
      if (reviewCount === 0) {
        await db.insert(customerReviews).values(INITIAL_REVIEWS);
      }

      // Ensure at least one active owner exists if admin_users somehow has none
      const activeAdmins = await db
        .select()
        .from(adminUsers)
        .where(eq(adminUsers.isActive, true));
      if (activeAdmins.length === 0) {
        await db
          .insert(adminUsers)
          .values({
            email: DEFAULT_OWNER_EMAIL,
            displayName: 'Restaurant Owner',
            role: 'owner',
            isActive: true,
          })
          .onConflictDoNothing({ target: adminUsers.email });
      }

      seeded = true;
    } catch (err) {
      seedPromise = null;
      console.error('Database seed failed:', err);
      throw new Error('Failed to initialize restaurant data.', { cause: err });
    }
  })();

  return seedPromise;
}
