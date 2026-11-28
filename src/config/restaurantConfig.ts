/**
 * SAAM CAFE — Editable Restaurant Display Details
 * -----------------------------------------------
 * Update your real Dehradun address, phone number, email, and social URLs below.
 * Live menu items, prices, categories, operating hours, and reviews are managed
 * from the secure Admin Dashboard and stored in PostgreSQL.
 */

export const RESTAURANT_CONFIG = {
  name: 'SAAM CAFE',
  city: 'Dehradun, India',
  region: 'Uttarakhand, India',
  cuisineSummary:
    'Artisanal Chai · Wood-Fired Pizza · Gourmet Burgers · Dum Biryani · Indian Classics',

  // PLACEHOLDER CONTACT DETAILS — Replace with your real business phone & email
  phoneDisplay: '+91 [Your Phone Number]',
  phoneHref: 'tel:+910000000000',
  emailDisplay: 'hello@[your-saamcafe-domain].in',

  // PLACEHOLDER ADDRESS — Replace with your real Dehradun street address & landmark
  address: {
    line1: '[Shop / Building No., Street Name]',
    landmark: '[Near Your Landmark / Main Road]',
    cityStatePin: 'Dehradun, Uttarakhand — [PIN Code]',
    mapsUrl: 'https://maps.google.com/?q=Dehradun,+Uttarakhand,+India',
  },

  // PLACEHOLDER SOCIAL LINKS — Replace with your official handles
  socials: {
    instagram: 'https://instagram.com/',
    facebook: 'https://facebook.com/',
    youtube: 'https://youtube.com/',
  },

  tableNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const,
} as const;
