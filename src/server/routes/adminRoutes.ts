import { Router } from 'express';
import { and, asc, count, desc, eq, gte, inArray, lte } from 'drizzle-orm';
import { z } from 'zod';
import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { db } from '../../db/index.ts';
import {
  customerReviews,
  foodCategories,
  foodItems,
  orderItems,
  orders,
  payments,
  restaurantOperatingHours,
  restaurantSettings,
} from '../../db/schema.ts';
import { requireAdmin, type AdminAuthRequest } from '../../middleware/auth.ts';
import { computeRestaurantStatus, getIstDateRangeUtc, getIstNow } from '../hours.ts';
import { createRazorpayRefund, getRazorpayConfig } from '../razorpay.ts';

export const adminRouter = Router();

// Enforce authenticated owner/admin RBAC on ALL admin endpoints
adminRouter.use(requireAdmin);

const UPLOAD_BASE_DIR = path.resolve(process.cwd(), 'uploads', 'menu');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max
  },
});

function detectImageExtension(buffer: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buffer.length < 12) return null;
  // JPEG magic bytes: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  // WEBP magic bytes: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || 'item';
}

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/uploads/menu/')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * CSV formula-injection neutralization + RFC4180 quoting
 */
function csvCell(value: string | number | null | undefined): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeXml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---------- AUTH & CONFIG STATUS ----------
adminRouter.get('/me', (req: AdminAuthRequest, res) => {
  const rp = getRazorpayConfig();
  return res.json({
    admin: {
      id: req.adminRecord?.id,
      email: req.adminRecord?.email,
      displayName: req.adminRecord?.displayName,
      role: req.adminRecord?.role,
    },
    gatewayStatus: {
      provider: 'Razorpay UPI',
      keysConfigured: rp.configured,
      webhookSecretConfigured: rp.webhookConfigured,
      keyIdPrefix: rp.keyId ? `${rp.keyId.slice(0, 12)}...` : null,
      webhookPath: '/api/webhooks/razorpay',
    },
  });
});

// ---------- IMAGE UPLOAD ----------
adminRouter.post('/upload-image', upload.single('image'), async (req, res) => {
  try {
    const file = req.file;
    if (!file || !file.buffer) {
      return res.status(400).json({ error: 'Please select an image file to upload.' });
    }

    const ext = detectImageExtension(file.buffer);
    if (!ext) {
      return res.status(400).json({
        error: 'Unsupported image format. Please upload a valid JPG, PNG, or WebP file.',
      });
    }

    fs.mkdirSync(UPLOAD_BASE_DIR, { recursive: true });
    const filename = `dish-${crypto.randomUUID()}.${ext}`;
    const targetPath = path.resolve(UPLOAD_BASE_DIR, filename);

    // Strict path confinement check
    if (!targetPath.startsWith(UPLOAD_BASE_DIR + path.sep)) {
      return res.status(400).json({ error: 'Invalid upload destination.' });
    }

    await fs.promises.writeFile(targetPath, file.buffer);
    return res.status(201).json({ imageUrl: `/uploads/menu/${filename}` });
  } catch (error) {
    console.error('Image upload failed:', error);
    return res.status(500).json({ error: 'Failed to upload image.' });
  }
});

// ---------- FOOD CATEGORIES ----------
const categorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  sortOrder: z.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
});

adminRouter.get('/categories', async (_req, res) => {
  try {
    const categories = await db
      .select()
      .from(foodCategories)
      .orderBy(asc(foodCategories.sortOrder), asc(foodCategories.id));
    return res.json({ categories });
  } catch (error) {
    console.error('Fetch categories failed:', error);
    return res.status(500).json({ error: 'Failed to load categories.' });
  }
});

adminRouter.post('/categories', async (req, res) => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category' });
  }

  try {
    const slug = `${slugify(parsed.data.name)}-${crypto.randomBytes(2).toString('hex')}`;
    const [created] = await db
      .insert(foodCategories)
      .values({
        slug,
        name: parsed.data.name,
        sortOrder: parsed.data.sortOrder ?? 10,
        isActive: parsed.data.isActive ?? true,
      })
      .returning();
    return res.status(201).json({ category: created });
  } catch (error) {
    console.error('Create category failed:', error);
    return res.status(500).json({ error: 'Could not create category.' });
  }
});

adminRouter.patch('/categories/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid category ID.' });
  }
  const parsed = categorySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid data.' });
  }

  try {
    const [updated] = await db
      .update(foodCategories)
      .set(parsed.data)
      .where(eq(foodCategories.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Category not found.' });
    return res.json({ category: updated });
  } catch (error) {
    console.error('Update category failed:', error);
    return res.status(500).json({ error: 'Could not update category.' });
  }
});

adminRouter.delete('/categories/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid category ID.' });
  }

  try {
    const [{ value: itemCount }] = await db
      .select({ value: count() })
      .from(foodItems)
      .where(eq(foodItems.categoryId, id));

    if (itemCount > 0) {
      return res.status(409).json({
        error: `Cannot delete category while ${itemCount} food item(s) belong to it. Move or delete those items first.`,
      });
    }

    const deleted = await db
      .delete(foodCategories)
      .where(eq(foodCategories.id, id))
      .returning();
    if (deleted.length === 0) return res.status(404).json({ error: 'Category not found.' });
    return res.json({ deleted: true });
  } catch (error) {
    console.error('Delete category failed:', error);
    return res.status(500).json({ error: 'Could not delete category.' });
  }
});

// ---------- FOOD ITEMS ----------
const foodItemCreateSchema = z.object({
  categoryId: z.number().int().positive(),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().min(5).max(500),
  priceInr: z.number().int().min(1).max(50000),
  dietary: z.enum(['Veg', 'Non-Veg']),
  prepTime: z.string().trim().min(2).max(30).default('15 mins'),
  imageUrl: z
    .string()
    .trim()
    .min(1)
    .refine(isSafeImageUrl, { message: 'Image URL must be a valid local upload or HTTPS image URL.' }),
  imageAlt: z.string().trim().max(180).optional(),
  isPopular: z.boolean().optional(),
  highlightNote: z.string().trim().max(40).nullable().optional(),
  isAvailable: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});

adminRouter.get('/items', async (_req, res) => {
  try {
    const [categories, items] = await Promise.all([
      db.select().from(foodCategories).orderBy(asc(foodCategories.sortOrder), asc(foodCategories.id)),
      db.select().from(foodItems).orderBy(asc(foodItems.sortOrder), asc(foodItems.id)),
    ]);
    const catMap = new Map(categories.map((c) => [c.id, c]));
    return res.json({
      categories,
      items: items.map((item) => ({
        ...item,
        categoryLabel: catMap.get(item.categoryId)?.name || 'Uncategorized',
      })),
    });
  } catch (error) {
    console.error('Fetch admin items failed:', error);
    return res.status(500).json({ error: 'Failed to load menu items.' });
  }
});

adminRouter.post('/items', async (req, res) => {
  const parsed = foodItemCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid dish data.' });
  }

  try {
    const slug = `${slugify(parsed.data.name)}-${crypto.randomBytes(2).toString('hex')}`;
    const [created] = await db
      .insert(foodItems)
      .values({
        slug,
        categoryId: parsed.data.categoryId,
        name: parsed.data.name,
        description: parsed.data.description,
        priceInr: parsed.data.priceInr,
        dietary: parsed.data.dietary,
        prepTime: parsed.data.prepTime,
        imageUrl: parsed.data.imageUrl,
        imageAlt: parsed.data.imageAlt?.trim() || `${parsed.data.name} at SAAM CAFE`,
        isPopular: parsed.data.isPopular ?? false,
        highlightNote: parsed.data.highlightNote || null,
        isAvailable: parsed.data.isAvailable ?? true,
        sortOrder: parsed.data.sortOrder ?? 50,
      })
      .returning();

    return res.status(201).json({ item: created });
  } catch (error) {
    console.error('Create food item failed:', error);
    return res.status(500).json({ error: 'Failed to add food item.' });
  }
});

adminRouter.patch('/items/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid food item ID.' });
  }
  const parsed = foodItemCreateSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update data.' });
  }

  try {
    const [updated] = await db
      .update(foodItems)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(foodItems.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Food item not found.' });
    return res.json({ item: updated });
  } catch (error) {
    console.error('Update food item failed:', error);
    return res.status(500).json({ error: 'Failed to update food item.' });
  }
});

adminRouter.delete('/items/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid food item ID.' });
  }

  try {
    const deleted = await db
      .delete(foodItems)
      .where(eq(foodItems.id, id))
      .returning();
    if (deleted.length === 0) return res.status(404).json({ error: 'Food item not found.' });
    return res.json({ deleted: true });
  } catch (error) {
    console.error('Delete food item failed:', error);
    return res.status(500).json({ error: 'Failed to delete food item.' });
  }
});

// ---------- ORDERS & REFUNDS ----------
adminRouter.get('/orders', async (req, res) => {
  try {
    const dateParam = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    const statusParam = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const tableParam = req.query.table ? Number(req.query.table) : null;

    const conditions = [];
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      const { startUtc, endUtc } = getIstDateRangeUtc(dateParam);
      conditions.push(gte(orders.createdAt, startUtc), lte(orders.createdAt, endUtc));
    }
    if (statusParam && statusParam !== 'all') {
      conditions.push(eq(orders.orderStatus, statusParam));
    }
    if (tableParam && Number.isInteger(tableParam) && tableParam >= 1 && tableParam <= 10) {
      conditions.push(eq(orders.tableNumber, tableParam));
    }

    const orderRows =
      conditions.length > 0
        ? await db
            .select()
            .from(orders)
            .where(and(...conditions))
            .orderBy(desc(orders.createdAt))
            .limit(200)
        : await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(200);

    if (orderRows.length === 0) {
      return res.json({ orders: [] });
    }

    const orderIds = orderRows.map((o) => o.id);
    const [allItems, allPayments] = await Promise.all([
      db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
      db
        .select()
        .from(payments)
        .where(inArray(payments.orderId, orderIds))
        .orderBy(desc(payments.createdAt)),
    ]);

    const itemsByOrder = new Map<number, (typeof allItems)[number][]>();
    for (const item of allItems) {
      const arr = itemsByOrder.get(item.orderId) || [];
      arr.push(item);
      itemsByOrder.set(item.orderId, arr);
    }

    const paymentByOrder = new Map<number, (typeof allPayments)[number]>();
    for (const pay of allPayments) {
      if (!paymentByOrder.has(pay.orderId)) {
        paymentByOrder.set(pay.orderId, pay);
      }
    }

    return res.json({
      orders: orderRows.map((order) => ({
        ...order,
        items: itemsByOrder.get(order.id) || [],
        payment: paymentByOrder.get(order.id) || null,
      })),
    });
  } catch (error) {
    console.error('Fetch admin orders failed:', error);
    return res.status(500).json({ error: 'Failed to load orders.' });
  }
});

const updateStatusSchema = z.object({
  orderStatus: z.enum(['confirmed', 'preparing', 'ready', 'served']),
});

adminRouter.patch('/orders/:id/status', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid order ID.' });
  }
  const parsed = updateStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }

  try {
    const orderRows = await db.select().from(orders).where(eq(orders.id, id));
    const order = orderRows[0];
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    if (order.orderStatus === 'cancelled') {
      return res.status(400).json({ error: 'Cancelled orders cannot be moved to preparation.' });
    }

    // Strict business rule: Orders > ₹100 MUST NEVER be confirmed/prepared before verified payment
    if (order.totalAmountInr > 100 && order.paymentStatus !== 'paid') {
      return res.status(400).json({
        error:
          'Orders above ₹100 cannot be confirmed or prepared until online UPI payment is verified.',
      });
    }

    const [updated] = await db
      .update(orders)
      .set({
        orderStatus: parsed.data.orderStatus,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, id))
      .returning();

    return res.json({ order: updated });
  } catch (error) {
    console.error('Update order status failed:', error);
    return res.status(500).json({ error: 'Failed to update order status.' });
  }
});

/**
 * POST /api/admin/orders/:id/mark-counter-paid
 * Strictly for <= ₹100 pay-at-counter orders once physical cash / counter UPI is received.
 */
adminRouter.post('/orders/:id/mark-counter-paid', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid order ID.' });
  }

  try {
    const orderRows = await db.select().from(orders).where(eq(orders.id, id));
    const order = orderRows[0];
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    if (order.totalAmountInr > 100 || order.paymentMethod !== 'pay_at_counter') {
      return res.status(400).json({
        error:
          'Online Razorpay orders cannot be manually marked Paid. They must be verified via Razorpay API/webhook.',
      });
    }

    if (order.paymentStatus === 'paid') {
      return res.json({ order });
    }

    const paidAt = new Date();
    const paymentRows = await db
      .select()
      .from(payments)
      .where(eq(payments.orderId, order.id));
    if (paymentRows[0]) {
      await db
        .update(payments)
        .set({
          status: 'captured',
          method: 'counter',
          verifiedVia: 'admin_counter_receipt',
          paidAt,
          updatedAt: paidAt,
        })
        .where(eq(payments.id, paymentRows[0].id));
    }

    const [updated] = await db
      .update(orders)
      .set({
        paymentStatus: 'paid',
        paidAt,
        updatedAt: paidAt,
      })
      .where(eq(orders.id, id))
      .returning();

    return res.json({ order: updated });
  } catch (error) {
    console.error('Mark counter paid failed:', error);
    return res.status(500).json({ error: 'Failed to confirm counter payment.' });
  }
});

const cancelOrderSchema = z.object({
  reason: z.string().trim().min(2).max(200).default('Cancelled by restaurant'),
  initiateRefund: z.boolean().default(true),
});

/**
 * POST /api/admin/orders/:id/cancel
 * Cancels an order and initiates a real Razorpay gateway refund if paid via Razorpay.
 */
adminRouter.post('/orders/:id/cancel', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid order ID.' });
  }
  const parsed = cancelOrderSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid cancellation request.' });
  }

  try {
    const orderRows = await db.select().from(orders).where(eq(orders.id, id));
    const order = orderRows[0];
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    const paymentRows = await db
      .select()
      .from(payments)
      .where(eq(payments.orderId, order.id))
      .orderBy(desc(payments.createdAt));
    const paymentRec = paymentRows[0];

    let nextPaymentStatus = order.paymentStatus;
    let refundId: string | null = paymentRec?.providerRefundId || null;

    if (
      parsed.data.initiateRefund &&
      order.paymentStatus === 'paid' &&
      paymentRec?.provider === 'razorpay' &&
      paymentRec.providerPaymentId &&
      !paymentRec.providerRefundId
    ) {
      const refund = await createRazorpayRefund({
        paymentId: paymentRec.providerPaymentId,
        amountPaise: paymentRec.amountPaise,
        notes: {
          order_number: order.orderNumber,
          reason: parsed.data.reason,
        },
      });
      refundId = refund.id;
      nextPaymentStatus = 'refunded';

      await db
        .update(payments)
        .set({
          providerRefundId: refund.id,
          status: 'refunded',
          refundedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(payments.id, paymentRec.id));
    }

    const [updatedOrder] = await db
      .update(orders)
      .set({
        orderStatus: 'cancelled',
        paymentStatus: nextPaymentStatus,
        cancelledAt: new Date(),
        cancellationReason: parsed.data.reason,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, id))
      .returning();

    return res.json({ order: updatedOrder, refundId });
  } catch (error) {
    console.error('Cancel/refund order failed:', error);
    return res.status(500).json({
      error:
        error instanceof Error
          ? error.message
          : 'Failed to cancel or refund order.',
    });
  }
});

// ---------- DAILY SALES REPORT & EXPORTS ----------
async function buildDailyReport(dateStr: string) {
  const { startUtc, endUtc } = getIstDateRangeUtc(dateStr);

  const dayOrders = await db
    .select()
    .from(orders)
    .where(and(gte(orders.createdAt, startUtc), lte(orders.createdAt, endUtc)))
    .orderBy(desc(orders.createdAt));

  const orderIds = dayOrders.map((o) => o.id);
  const [dayItems, dayPayments] =
    orderIds.length > 0
      ? await Promise.all([
          db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
          db.select().from(payments).where(inArray(payments.orderId, orderIds)),
        ])
      : [[], []];

  const itemsByOrder = new Map<number, (typeof dayItems)[number][]>();
  for (const line of dayItems) {
    const arr = itemsByOrder.get(line.orderId) || [];
    arr.push(line);
    itemsByOrder.set(line.orderId, arr);
  }

  const paymentByOrder = new Map<number, (typeof dayPayments)[number]>();
  for (const pay of dayPayments) {
    if (!paymentByOrder.has(pay.orderId)) {
      paymentByOrder.set(pay.orderId, pay);
    }
  }

  let successfulPayments = 0;
  let totalRevenueInr = 0;
  let pendingPaymentOrders = 0;
  let cancelledOrders = 0;
  let refundedOrders = 0;

  const itemAgg = new Map<
    string,
    {
      itemName: string;
      categoryName: string;
      totalQuantitySold: number;
      orderCount: number;
      revenueInr: number;
    }
  >();

  const tableAgg = new Map<
    number,
    {
      tableNumber: number;
      totalOrders: number;
      paidOrders: number;
      paidRevenueInr: number;
      orders: {
        orderNumber: string;
        customerName: string;
        totalAmountInr: number;
        totalQuantity: number;
        paymentStatus: string;
        orderStatus: string;
        transactionId: string | null;
        createdAt: Date;
      }[];
    }
  >();

  for (let t = 1; t <= 10; t++) {
    tableAgg.set(t, {
      tableNumber: t,
      totalOrders: 0,
      paidOrders: 0,
      paidRevenueInr: 0,
      orders: [],
    });
  }

  for (const order of dayOrders) {
    const isPaid = order.paymentStatus === 'paid';
    const isRefunded = order.paymentStatus === 'refunded';
    const isCancelled = order.orderStatus === 'cancelled';

    if (isPaid) {
      successfulPayments += 1;
      totalRevenueInr += order.totalAmountInr;
    }
    if (order.paymentStatus === 'pending_payment' && !isCancelled) {
      pendingPaymentOrders += 1;
    }
    if (isCancelled) cancelledOrders += 1;
    if (isRefunded) refundedOrders += 1;

    const lines = itemsByOrder.get(order.id) || [];
    const paymentRec = paymentByOrder.get(order.id);

    // Table-wise history
    const tableBucket = tableAgg.get(order.tableNumber);
    if (tableBucket) {
      tableBucket.totalOrders += 1;
      if (isPaid) {
        tableBucket.paidOrders += 1;
        tableBucket.paidRevenueInr += order.totalAmountInr;
      }
      tableBucket.orders.push({
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        totalAmountInr: order.totalAmountInr,
        totalQuantity: order.totalQuantity,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        transactionId: paymentRec?.providerPaymentId || null,
        createdAt: order.createdAt,
      });
    }

    // Item-wise sales count strictly from confirmed paid (non-cancelled, non-refunded) orders
    if (isPaid && !isCancelled) {
      const seenInThisOrder = new Set<string>();
      for (const line of lines) {
        const key = line.itemNameSnapshot;
        const entry = itemAgg.get(key) || {
          itemName: line.itemNameSnapshot,
          categoryName: line.categoryNameSnapshot,
          totalQuantitySold: 0,
          orderCount: 0,
          revenueInr: 0,
        };
        entry.totalQuantitySold += line.quantity;
        entry.revenueInr += line.lineTotalInr;
        if (!seenInThisOrder.has(key)) {
          entry.orderCount += 1;
          seenInThisOrder.add(key);
        }
        itemAgg.set(key, entry);
      }
    }
  }

  const itemBreakdown = Array.from(itemAgg.values()).sort(
    (a, b) => b.totalQuantitySold - a.totalQuantitySold || b.revenueInr - a.revenueInr
  );

  return {
    date: dateStr,
    summary: {
      totalOrders: dayOrders.length,
      successfulPayments,
      totalRevenueInr,
      pendingPaymentOrders,
      cancelledOrders,
      refundedOrders,
    },
    itemBreakdown,
    bestSellers: itemBreakdown.slice(0, 5),
    tableWiseHistory: Array.from(tableAgg.values()),
  };
}

adminRouter.get('/reports/daily', async (req, res) => {
  const istToday = getIstNow().dateStr;
  const dateParam =
    typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date.trim())
      ? req.query.date.trim()
      : istToday;

  try {
    const report = await buildDailyReport(dateParam);
    return res.json(report);
  } catch (error) {
    console.error('Daily sales report error:', error);
    return res.status(500).json({ error: 'Failed to generate daily sales report.' });
  }
});

adminRouter.get('/reports/daily/export', async (req, res) => {
  const istToday = getIstNow().dateStr;
  const dateParam =
    typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date.trim())
      ? req.query.date.trim()
      : istToday;
  const format = req.query.format === 'xls' ? 'xls' : 'csv';

  try {
    const report = await buildDailyReport(dateParam);

    if (format === 'xls') {
      const summaryRows = [
        ['SAAM CAFE — Daily Sales Report', dateParam],
        ['Total Orders Received', report.summary.totalOrders],
        ['Successful Payments', report.summary.successfulPayments],
        ['Total Paid Revenue (INR)', report.summary.totalRevenueInr],
        ['Pending Payment Orders', report.summary.pendingPaymentOrders],
        ['Cancelled Orders', report.summary.cancelledOrders],
        ['Refunded Orders', report.summary.refundedOrders],
      ]
        .map(
          (r) =>
            `<Row>${r
              .map(
                (v) =>
                  `<Cell><Data ss:Type="${typeof v === 'number' ? 'Number' : 'String'}">${escapeXml(v)}</Data></Cell>`
              )
              .join('')}</Row>`
        )
        .join('');

      const itemRows = [
        ['Food Item', 'Category', 'Total Quantity Sold', 'Times Ordered', 'Revenue (INR)'],
        ...report.itemBreakdown.map((i) => [
          i.itemName,
          i.categoryName,
          i.totalQuantitySold,
          i.orderCount,
          i.revenueInr,
        ]),
      ]
        .map(
          (r) =>
            `<Row>${r
              .map(
                (v) =>
                  `<Cell><Data ss:Type="${typeof v === 'number' ? 'Number' : 'String'}">${escapeXml(v)}</Data></Cell>`
              )
              .join('')}</Row>`
        )
        .join('');

      const tableRows = [
        ['Table', 'Order Number', 'Customer', 'Items Qty', 'Amount (INR)', 'Payment Status', 'Order Status', 'Transaction ID'],
        ...report.tableWiseHistory.flatMap((t) =>
          t.orders.map((o) => [
            `Table ${t.tableNumber}`,
            o.orderNumber,
            o.customerName,
            o.totalQuantity,
            o.totalAmountInr,
            o.paymentStatus,
            o.orderStatus,
            o.transactionId || '-',
          ])
        ),
      ]
        .map(
          (r) =>
            `<Row>${r
              .map(
                (v) =>
                  `<Cell><Data ss:Type="${typeof v === 'number' ? 'Number' : 'String'}">${escapeXml(v)}</Data></Cell>`
              )
              .join('')}</Row>`
        )
        .join('');

      const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="Summary"><Table>${summaryRows}</Table></Worksheet>
  <Worksheet ss:Name="Item Sales"><Table>${itemRows}</Table></Worksheet>
  <Worksheet ss:Name="Table History"><Table>${tableRows}</Table></Worksheet>
</Workbook>`;

      res.setHeader('Content-Type', 'application/vnd.ms-excel; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="saam-cafe-sales-${dateParam}.xls"`
      );
      return res.send(xml);
    }

    // Standard UTF-8 CSV with BOM for clean Excel opening
    const lines: string[] = [];
    lines.push(`SAAM CAFE Daily Sales Report,${csvCell(dateParam)}`);
    lines.push('');
    lines.push('SUMMARY METRICS');
    lines.push(`Total Orders Received,${report.summary.totalOrders}`);
    lines.push(`Successful Payments,${report.summary.successfulPayments}`);
    lines.push(`Total Paid Revenue (INR),${report.summary.totalRevenueInr}`);
    lines.push(`Pending Payment Orders,${report.summary.pendingPaymentOrders}`);
    lines.push(`Cancelled Orders,${report.summary.cancelledOrders}`);
    lines.push(`Refunded Orders,${report.summary.refundedOrders}`);
    lines.push('');
    lines.push('ITEM-WISE SALES (PAID ORDERS)');
    lines.push('Food Item,Category,Total Quantity Sold,Times Ordered,Revenue (INR)');
    for (const item of report.itemBreakdown) {
      lines.push(
        [
          csvCell(item.itemName),
          csvCell(item.categoryName),
          item.totalQuantitySold,
          item.orderCount,
          item.revenueInr,
        ].join(',')
      );
    }
    lines.push('');
    lines.push('TABLE-WISE ORDER HISTORY');
    lines.push(
      'Table,Order Number,Customer,Total Qty,Amount (INR),Payment Status,Order Status,Transaction ID'
    );
    for (const table of report.tableWiseHistory) {
      for (const ord of table.orders) {
        lines.push(
          [
            `Table ${table.tableNumber}`,
            csvCell(ord.orderNumber),
            csvCell(ord.customerName),
            ord.totalQuantity,
            ord.totalAmountInr,
            csvCell(ord.paymentStatus),
            csvCell(ord.orderStatus),
            csvCell(ord.transactionId || '-'),
          ].join(',')
        );
      }
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="saam-cafe-sales-${dateParam}.csv"`
    );
    return res.send(`\uFEFF${lines.join('\r\n')}`);
  } catch (error) {
    console.error('Export report failed:', error);
    return res.status(500).json({ error: 'Failed to export sales report.' });
  }
});

// ---------- OPERATING HOURS & RESTAURANT SETTINGS ----------
adminRouter.get('/hours', async (_req, res) => {
  try {
    const [hoursRows, settingsRows] = await Promise.all([
      db
        .select()
        .from(restaurantOperatingHours)
        .orderBy(asc(restaurantOperatingHours.dayOfWeek)),
      db.select().from(restaurantSettings).where(eq(restaurantSettings.id, 1)),
    ]);

    const settings = settingsRows[0] || {
      id: 1,
      manualStatus: 'auto',
      closedNotice: 'SAAM CAFE is currently closed.',
      smallOrderPaymentMode: 'upi_or_counter',
    };

    const status = computeRestaurantStatus(hoursRows, settings);
    return res.json({ operatingHours: hoursRows, settings, status });
  } catch (error) {
    console.error('Fetch hours failed:', error);
    return res.status(500).json({ error: 'Failed to load operating hours.' });
  }
});

const updateHoursSchema = z.object({
  manualStatus: z.enum(['auto', 'force_open', 'force_closed']),
  closedNotice: z.string().trim().min(5).max(300),
  smallOrderPaymentMode: z.enum(['online_only', 'upi_or_counter']),
  days: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        isOpen: z.boolean(),
        openTime: z.string().regex(/^\d{2}:\d{2}$/),
        closeTime: z.string().regex(/^\d{2}:\d{2}$/),
      })
    )
    .length(7),
});

adminRouter.put('/hours', async (req, res) => {
  const parsed = updateHoursSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid operating hours settings.',
    });
  }

  try {
    await db
      .insert(restaurantSettings)
      .values({
        id: 1,
        manualStatus: parsed.data.manualStatus,
        closedNotice: parsed.data.closedNotice,
        smallOrderPaymentMode: parsed.data.smallOrderPaymentMode,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: restaurantSettings.id,
        set: {
          manualStatus: parsed.data.manualStatus,
          closedNotice: parsed.data.closedNotice,
          smallOrderPaymentMode: parsed.data.smallOrderPaymentMode,
          updatedAt: new Date(),
        },
      });

    for (const day of parsed.data.days) {
      await db
        .update(restaurantOperatingHours)
        .set({
          isOpen: day.isOpen,
          openTime: day.openTime,
          closeTime: day.closeTime,
          updatedAt: new Date(),
        })
        .where(eq(restaurantOperatingHours.dayOfWeek, day.dayOfWeek));
    }

    const [hoursRows, settingsRows] = await Promise.all([
      db
        .select()
        .from(restaurantOperatingHours)
        .orderBy(asc(restaurantOperatingHours.dayOfWeek)),
      db.select().from(restaurantSettings).where(eq(restaurantSettings.id, 1)),
    ]);

    const settings = settingsRows[0];
    const status = computeRestaurantStatus(hoursRows, settings);
    return res.json({ operatingHours: hoursRows, settings, status });
  } catch (error) {
    console.error('Update hours failed:', error);
    return res.status(500).json({ error: 'Failed to save operating hours.' });
  }
});

// ---------- CUSTOMER REVIEWS MANAGEMENT ----------
const adminReviewSchema = z.object({
  customerName: z.string().trim().min(2).max(60),
  context: z.string().trim().min(2).max(80),
  rating: z.number().int().min(1).max(5),
  dishOrdered: z.string().trim().min(2).max(100),
  quote: z.string().trim().min(5).max(500),
  isPublished: z.boolean().optional(),
});

adminRouter.get('/reviews', async (_req, res) => {
  try {
    const reviews = await db
      .select()
      .from(customerReviews)
      .orderBy(desc(customerReviews.createdAt));
    return res.json({ reviews });
  } catch (error) {
    console.error('Fetch admin reviews failed:', error);
    return res.status(500).json({ error: 'Failed to load reviews.' });
  }
});

adminRouter.post('/reviews', async (req, res) => {
  const parsed = adminReviewSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review.' });
  }
  try {
    const [created] = await db
      .insert(customerReviews)
      .values({
        ...parsed.data,
        isPublished: parsed.data.isPublished ?? true,
      })
      .returning();
    return res.status(201).json({ review: created });
  } catch (error) {
    console.error('Create admin review failed:', error);
    return res.status(500).json({ error: 'Failed to create review.' });
  }
});

adminRouter.patch('/reviews/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid review ID.' });
  }
  const parsed = adminReviewSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review update.' });
  }
  try {
    const [updated] = await db
      .update(customerReviews)
      .set(parsed.data)
      .where(eq(customerReviews.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Review not found.' });
    return res.json({ review: updated });
  } catch (error) {
    console.error('Update review failed:', error);
    return res.status(500).json({ error: 'Failed to update review.' });
  }
});

adminRouter.delete('/reviews/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid review ID.' });
  }
  try {
    const deleted = await db
      .delete(customerReviews)
      .where(eq(customerReviews.id, id))
      .returning();
    if (deleted.length === 0) return res.status(404).json({ error: 'Review not found.' });
    return res.json({ deleted: true });
  } catch (error) {
    console.error('Delete review failed:', error);
    return res.status(500).json({ error: 'Failed to delete review.' });
  }
});
