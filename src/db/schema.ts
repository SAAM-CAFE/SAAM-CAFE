import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

// 1. Admin Users (linked to Firebase Auth UID + Email)
export const adminUsers = pgTable('admin_users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull(),
  role: text('role').notNull().default('owner'), // 'owner' | 'manager'
  isActive: boolean('is_active').notNull().default(true),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 2. Food Categories
export const foodCategories = pgTable('food_categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 3. Food Items
export const foodItems = pgTable('food_items', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  categoryId: integer('category_id')
    .references(() => foodCategories.id, { onDelete: 'restrict' })
    .notNull(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  priceInr: integer('price_inr').notNull(),
  dietary: text('dietary').notNull().default('Veg'), // 'Veg' | 'Non-Veg'
  prepTime: text('prep_time').notNull().default('15 mins'),
  imageUrl: text('image_url').notNull(),
  imageAlt: text('image_alt').notNull(),
  isPopular: boolean('is_popular').notNull().default(false),
  highlightNote: text('highlight_note'),
  isAvailable: boolean('is_available').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 4. Orders
export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  tableNumber: integer('table_number').notNull(), // Mandatory: 1..10
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  subtotalInr: integer('subtotal_inr').notNull(),
  totalAmountInr: integer('total_amount_inr').notNull(),
  totalQuantity: integer('total_quantity').notNull(),
  paymentMethod: text('payment_method').notNull(), // 'razorpay_upi' | 'pay_at_counter'
  paymentStatus: text('payment_status').notNull().default('pending_payment'), // 'pending_payment' | 'paid' | 'failed' | 'refunded'
  orderStatus: text('order_status').notNull().default('pending_payment'), // 'pending_payment' | 'confirmed' | 'preparing' | 'ready' | 'served' | 'cancelled'
  specialNotes: text('special_notes'),
  paidAt: timestamp('paid_at'),
  cancelledAt: timestamp('cancelled_at'),
  cancellationReason: text('cancellation_reason'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 5. Order Items
export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  foodItemId: integer('food_item_id').references(() => foodItems.id, {
    onDelete: 'set null',
  }),
  itemNameSnapshot: text('item_name_snapshot').notNull(),
  categoryNameSnapshot: text('category_name_snapshot').notNull(),
  unitPriceInr: integer('unit_price_inr').notNull(),
  quantity: integer('quantity').notNull(),
  lineTotalInr: integer('line_total_inr').notNull(),
});

// 6. Payments (Stores gateway IDs, status, amount, timestamps — NEVER UPI PIN or card credentials)
export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  provider: text('provider').notNull().default('razorpay'), // 'razorpay' | 'counter'
  providerOrderId: text('provider_order_id').unique(),
  providerPaymentId: text('provider_payment_id').unique(),
  providerRefundId: text('provider_refund_id'),
  amountInr: integer('amount_inr').notNull(),
  amountPaise: integer('amount_paise').notNull(),
  currency: text('currency').notNull().default('INR'),
  status: text('status').notNull().default('created'), // 'created' | 'authorized' | 'captured' | 'failed' | 'refunded'
  method: text('method'), // 'upi' | 'card' | 'netbanking' | 'counter'
  verifiedVia: text('verified_via'), // 'server_api' | 'webhook' | 'admin_counter_receipt'
  webhookEventId: text('webhook_event_id').unique(),
  paidAt: timestamp('paid_at'),
  refundedAt: timestamp('refunded_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 7. Customer Ratings & Reviews
export const customerReviews = pgTable('customer_reviews', {
  id: serial('id').primaryKey(),
  customerName: text('customer_name').notNull(),
  context: text('context').notNull().default('Dine-In Guest · Dehradun'),
  rating: integer('rating').notNull(),
  dishOrdered: text('dish_ordered').notNull(),
  quote: text('quote').notNull(),
  isPublished: boolean('is_published').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 8. Restaurant Operating Hours (Day-by-day schedule in IST)
export const restaurantOperatingHours = pgTable('restaurant_operating_hours', {
  id: serial('id').primaryKey(),
  dayOfWeek: integer('day_of_week').notNull().unique(), // 0 (Sun) - 6 (Sat)
  dayName: text('day_name').notNull(),
  isOpen: boolean('is_open').notNull().default(true),
  openTime: text('open_time').notNull().default('11:00'),
  closeTime: text('close_time').notNull().default('22:30'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 9. Restaurant Operational Settings (Singleton row id = 1)
export const restaurantSettings = pgTable('restaurant_settings', {
  id: integer('id').primaryKey().default(1),
  manualStatus: text('manual_status').notNull().default('auto'), // 'auto' | 'force_open' | 'force_closed'
  closedNotice: text('closed_notice')
    .notNull()
    .default(
      'SAAM CAFE is currently closed. Please check our next opening time and visit us soon!'
    ),
  smallOrderPaymentMode: text('small_order_payment_mode')
    .notNull()
    .default('upi_or_counter'), // 'online_only' | 'upi_or_counter' (applies ONLY when total <= ₹100)
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const foodCategoriesRelations = relations(foodCategories, ({ many }) => ({
  items: many(foodItems),
}));

export const foodItemsRelations = relations(foodItems, ({ one }) => ({
  category: one(foodCategories, {
    fields: [foodItems.categoryId],
    references: [foodCategories.id],
  }),
}));

export const ordersRelations = relations(orders, ({ many }) => ({
  items: many(orderItems),
  payments: many(payments),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  foodItem: one(foodItems, {
    fields: [orderItems.foodItemId],
    references: [foodItems.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  order: one(orders, {
    fields: [payments.orderId],
    references: [orders.id],
  }),
}));
