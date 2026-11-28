import { Router } from 'express';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import crypto from 'crypto';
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
import { ensureSeeded } from '../seed.ts';
import { computeRestaurantStatus, getIstNow } from '../hours.ts';
import {
  captureRazorpayPayment,
  createRazorpayOrder,
  fetchRazorpayPayment,
  getRazorpayConfig,
  verifyRazorpayCheckoutSignature,
} from '../razorpay.ts';

export const publicRouter = Router();

const createOrderSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(120),
  tableNumber: z.number().int().min(1).max(10),
  customerName: z.string().trim().min(2, 'Please enter your name').max(80),
  customerPhone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s\-+]/g, '').replace(/^91(?=\d{10}$)/, ''))
    .refine((v) => /^[6-9]\d{9}$/.test(v), {
      message: 'Please enter a valid 10-digit Indian mobile number',
    }),
  paymentMethod: z.enum(['razorpay_upi', 'pay_at_counter']),
  specialNotes: z.string().trim().max(300).optional(),
  items: z
    .array(
      z.object({
        foodItemId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(30),
      })
    )
    .min(1, 'Your cart cannot be empty')
    .max(50),
});

const verifyPaymentSchema = z.object({
  orderId: z.number().int().positive(),
  razorpay_order_id: z.string().trim().min(4),
  razorpay_payment_id: z.string().trim().min(4),
  razorpay_signature: z.string().trim().min(10),
});

const createReviewSchema = z.object({
  customerName: z.string().trim().min(2).max(60),
  context: z.string().trim().max(80).optional(),
  rating: z.number().int().min(1).max(5),
  dishOrdered: z.string().trim().min(2).max(100),
  quote: z.string().trim().min(10).max(500),
});

function generateOrderNumber(): string {
  const ist = getIstNow();
  const compactDate = ist.dateStr.replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `SAAM-${compactDate}-${rand}`;
}

/**
 * GET /api/public/bootstrap
 * Returns live menu, categories, reviews, operating hours, open/closed status, and public payment config.
 */
publicRouter.get('/public/bootstrap', async (_req, res) => {
  try {
    await ensureSeeded();

    const [categories, items, reviews, hoursRows, settingsRows] = await Promise.all([
      db
        .select()
        .from(foodCategories)
        .where(eq(foodCategories.isActive, true))
        .orderBy(asc(foodCategories.sortOrder), asc(foodCategories.id)),
      db
        .select()
        .from(foodItems)
        .orderBy(asc(foodItems.sortOrder), asc(foodItems.id)),
      db
        .select()
        .from(customerReviews)
        .where(eq(customerReviews.isPublished, true))
        .orderBy(desc(customerReviews.createdAt)),
      db
        .select()
        .from(restaurantOperatingHours)
        .orderBy(asc(restaurantOperatingHours.dayOfWeek)),
      db.select().from(restaurantSettings).where(eq(restaurantSettings.id, 1)),
    ]);

    const settings = settingsRows[0] || {
      manualStatus: 'auto',
      closedNotice: 'SAAM CAFE is currently closed.',
      smallOrderPaymentMode: 'upi_or_counter',
    };

    const status = computeRestaurantStatus(hoursRows, settings);
    const rpConfig = getRazorpayConfig();

    const categoryById = new Map(categories.map((c) => [c.id, c]));
    const enrichedItems = items
      .filter((item) => categoryById.has(item.categoryId))
      .map((item) => {
        const cat = categoryById.get(item.categoryId)!;
        return {
          ...item,
          categorySlug: cat.slug,
          categoryLabel: cat.name,
        };
      });

    return res.json({
      categories,
      items: enrichedItems,
      reviews,
      operatingHours: hoursRows,
      restaurantStatus: status,
      paymentConfig: {
        provider: 'razorpay',
        configured: rpConfig.configured,
        keyId: rpConfig.configured ? rpConfig.keyId : null,
        mandatoryOnlineAboveInr: 100,
        smallOrderPaymentMode: status.smallOrderPaymentMode,
      },
    });
  } catch (error) {
    console.error('Failed to load storefront data:', error);
    return res
      .status(500)
      .json({ error: 'Unable to load restaurant menu right now. Please refresh.' });
  }
});

/**
 * POST /api/public/reviews
 * Lets dine-in guests submit a rating & review.
 */
publicRouter.post('/public/reviews', async (req, res) => {
  const parsed = createReviewSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please check your review fields.',
    });
  }

  try {
    await ensureSeeded();
    const [created] = await db
      .insert(customerReviews)
      .values({
        customerName: parsed.data.customerName,
        context: parsed.data.context?.trim() || 'Dine-In Guest · Dehradun',
        rating: parsed.data.rating,
        dishOrdered: parsed.data.dishOrdered,
        quote: parsed.data.quote,
        isPublished: true,
      })
      .returning();

    return res.status(201).json({ review: created });
  } catch (error) {
    console.error('Failed to submit review:', error);
    return res.status(500).json({ error: 'Could not save your review. Please try again.' });
  }
});

/**
 * POST /api/orders
 * Server-validated order creation with idempotency, mandatory Table 1-10,
 * operating-hours enforcement, and strict > ₹100 online payment enforcement.
 */
publicRouter.post('/orders', async (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid order details.',
    });
  }

  const input = parsed.data;

  try {
    await ensureSeeded();

    // 1. Check idempotency first to prevent duplicate orders / double charging
    const existingOrderRows = await db
      .select()
      .from(orders)
      .where(eq(orders.idempotencyKey, input.idempotencyKey));

    if (existingOrderRows[0]) {
      const existingOrder = existingOrderRows[0];
      const existingItems = await db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, existingOrder.id));
      const existingPayments = await db
        .select()
        .from(payments)
        .where(eq(payments.orderId, existingOrder.id))
        .orderBy(desc(payments.createdAt));

      const latestPayment = existingPayments[0];
      const rpConfig = getRazorpayConfig();

      return res.json({
        reused: true,
        order: { ...existingOrder, items: existingItems },
        razorpay:
          existingOrder.paymentMethod === 'razorpay_upi' &&
          latestPayment?.providerOrderId &&
          rpConfig.configured
            ? {
                keyId: rpConfig.keyId,
                orderId: latestPayment.providerOrderId,
                amountPaise: latestPayment.amountPaise,
                currency: latestPayment.currency,
              }
            : null,
      });
    }

    // 2. Enforce operating hours & manual open/closed status
    const [hoursRows, settingsRows] = await Promise.all([
      db
        .select()
        .from(restaurantOperatingHours)
        .orderBy(asc(restaurantOperatingHours.dayOfWeek)),
      db.select().from(restaurantSettings).where(eq(restaurantSettings.id, 1)),
    ]);

    const settings = settingsRows[0] || {
      manualStatus: 'auto',
      closedNotice: 'SAAM CAFE is currently closed.',
      smallOrderPaymentMode: 'upi_or_counter',
    };
    const status = computeRestaurantStatus(hoursRows, settings);

    if (!status.isOpen) {
      return res.status(403).json({
        error: status.nextOpeningLabel
          ? `SAAM CAFE is currently closed. Next opening: ${status.nextOpeningLabel}.`
          : 'SAAM CAFE is currently closed and not accepting new orders.',
      });
    }

    // 3. Re-fetch authoritative prices & availability from PostgreSQL (never trust client prices!)
    const itemIds = Array.from(new Set(input.items.map((i) => i.foodItemId)));
    const dbItems = await db
      .select()
      .from(foodItems)
      .where(inArray(foodItems.id, itemIds));

    const dbCategories = await db.select().from(foodCategories);
    const catMap = new Map(dbCategories.map((c) => [c.id, c.name]));
    const itemMap = new Map(dbItems.map((i) => [i.id, i]));

    // Consolidate duplicate foodItemIds if any
    const mergedQuantities = new Map<number, number>();
    for (const line of input.items) {
      mergedQuantities.set(
        line.foodItemId,
        (mergedQuantities.get(line.foodItemId) || 0) + line.quantity
      );
    }

    let subtotalInr = 0;
    let totalQuantity = 0;
    const computedLines: {
      foodItemId: number;
      itemNameSnapshot: string;
      categoryNameSnapshot: string;
      unitPriceInr: number;
      quantity: number;
      lineTotalInr: number;
    }[] = [];

    for (const [foodItemId, quantity] of mergedQuantities.entries()) {
      const dbItem = itemMap.get(foodItemId);
      if (!dbItem) {
        return res.status(400).json({
          error: 'One or more dishes in your cart are no longer on the menu. Please refresh.',
        });
      }
      if (!dbItem.isAvailable) {
        return res.status(400).json({
          error: `"${dbItem.name}" is currently Out of Stock. Please remove it from your cart.`,
        });
      }
      const lineTotal = dbItem.priceInr * quantity;
      subtotalInr += lineTotal;
      totalQuantity += quantity;
      computedLines.push({
        foodItemId: dbItem.id,
        itemNameSnapshot: dbItem.name,
        categoryNameSnapshot: catMap.get(dbItem.categoryId) || 'Menu',
        unitPriceInr: dbItem.priceInr,
        quantity,
        lineTotalInr: lineTotal,
      });
    }

    const totalAmountInr = subtotalInr;

    // 4. Enforce Payment Rules
    // Rule: Orders > ₹100 MUST use verified online UPI payment
    if (totalAmountInr > 100 && input.paymentMethod !== 'razorpay_upi') {
      return res.status(400).json({
        error: 'Online UPI payment is mandatory for all orders above ₹100.',
      });
    }

    // Rule: Orders <= ₹100 follow admin-configured payment mode
    if (
      totalAmountInr <= 100 &&
      status.smallOrderPaymentMode === 'online_only' &&
      input.paymentMethod !== 'razorpay_upi'
    ) {
      return res.status(400).json({
        error: 'Online UPI payment is currently required by SAAM CAFE for all orders.',
      });
    }

    // 5. If online payment, verify Razorpay credentials BEFORE creating order
    const rpConfig = getRazorpayConfig();
    if (input.paymentMethod === 'razorpay_upi' && !rpConfig.configured) {
      return res.status(503).json({
        error:
          'Online UPI checkout is not yet activated. The restaurant owner needs to configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server environment secrets.',
        code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
      });
    }

    const orderNumber = generateOrderNumber();
    const amountPaise = totalAmountInr * 100;

    let razorpayOrder: { id: string; amount: number; currency: string } | null = null;
    if (input.paymentMethod === 'razorpay_upi') {
      const createdRpOrder = await createRazorpayOrder({
        amountPaise,
        receipt: orderNumber,
        notes: {
          order_number: orderNumber,
          table_number: String(input.tableNumber),
          customer_name: input.customerName,
        },
      });
      razorpayOrder = {
        id: createdRpOrder.id,
        amount: createdRpOrder.amount,
        currency: createdRpOrder.currency,
      };
    }

    // 6. Persist Order, Order Items, and Payment Record
    // CRITICAL: Neither online nor counter orders are EVER marked 'paid' at creation!
    // Online orders remain 'pending_payment' for BOTH paymentStatus and orderStatus until server-verified!
    const initialOrderStatus =
      input.paymentMethod === 'razorpay_upi' ? 'pending_payment' : 'confirmed';

    const [createdOrder] = await db
      .insert(orders)
      .values({
        orderNumber,
        idempotencyKey: input.idempotencyKey,
        tableNumber: input.tableNumber,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        subtotalInr,
        totalAmountInr,
        totalQuantity,
        paymentMethod: input.paymentMethod,
        paymentStatus: 'pending_payment',
        orderStatus: initialOrderStatus,
        specialNotes: input.specialNotes || null,
      })
      .returning();

    await db.insert(orderItems).values(
      computedLines.map((line) => ({
        ...line,
        orderId: createdOrder.id,
      }))
    );

    await db.insert(payments).values({
      orderId: createdOrder.id,
      provider: input.paymentMethod === 'razorpay_upi' ? 'razorpay' : 'counter',
      providerOrderId: razorpayOrder?.id || null,
      amountInr: totalAmountInr,
      amountPaise,
      currency: 'INR',
      status: 'created',
      method: input.paymentMethod === 'razorpay_upi' ? null : 'counter',
    });

    return res.status(201).json({
      order: {
        ...createdOrder,
        items: computedLines,
      },
      razorpay: razorpayOrder
        ? {
            keyId: rpConfig.keyId,
            orderId: razorpayOrder.id,
            amountPaise: razorpayOrder.amount,
            currency: razorpayOrder.currency,
          }
        : null,
    });
  } catch (error) {
    console.error('Order creation failed:', error);
    return res.status(500).json({
      error:
        error instanceof Error && error.message.includes('Payment gateway')
          ? error.message
          : 'Unable to create order right now. Please try again.',
    });
  }
});

/**
 * POST /api/payments/razorpay/verify
 * NEVER trusts browser payment success alone.
 * 1. Verifies HMAC-SHA256 signature with RAZORPAY_KEY_SECRET.
 * 2. Calls Razorpay Server API GET /v1/payments/:id to confirm captured status, order_id, and exact amount.
 * 3. Only then marks Order as Paid & Confirmed.
 */
publicRouter.post('/payments/razorpay/verify', async (req, res) => {
  const parsed = verifyPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payment verification payload.' });
  }

  const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;

  try {
    await ensureSeeded();

    const orderRows = await db.select().from(orders).where(eq(orders.id, orderId));
    const order = orderRows[0];
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const paymentRows = await db
      .select()
      .from(payments)
      .where(eq(payments.providerOrderId, razorpay_order_id));
    const paymentRecord = paymentRows[0];

    if (!paymentRecord || paymentRecord.orderId !== order.id) {
      return res.status(400).json({ error: 'Payment reference does not match this order.' });
    }

    // Idempotent return if already verified (e.g. webhook arrived first)
    if (order.paymentStatus === 'paid' && paymentRecord.status === 'captured') {
      return res.json({
        verified: true,
        order,
        payment: {
          transactionId: paymentRecord.providerPaymentId,
          status: paymentRecord.status,
          paidAt: paymentRecord.paidAt,
          method: paymentRecord.method,
        },
      });
    }

    // Step 1: Verify cryptographic HMAC-SHA256 signature
    const signatureValid = verifyRazorpayCheckoutSignature({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    if (!signatureValid) {
      return res.status(400).json({
        error: 'Payment signature verification failed. Order remains Pending Payment.',
      });
    }

    // Step 2: Independently verify payment with Razorpay Server API
    let gatewayPayment = await fetchRazorpayPayment(razorpay_payment_id);

    if (
      gatewayPayment.order_id !== razorpay_order_id ||
      gatewayPayment.amount !== paymentRecord.amountPaise ||
      gatewayPayment.currency !== 'INR'
    ) {
      return res.status(400).json({
        error: 'Payment amount or order mismatch with Razorpay records. Order not confirmed.',
      });
    }

    // If payment is authorized but not yet auto-captured, capture server-side
    if (gatewayPayment.status === 'authorized') {
      gatewayPayment = await captureRazorpayPayment(
        razorpay_payment_id,
        paymentRecord.amountPaise
      );
    }

    if (gatewayPayment.status !== 'captured') {
      await db
        .update(payments)
        .set({
          providerPaymentId: razorpay_payment_id,
          status: gatewayPayment.status === 'failed' ? 'failed' : 'created',
          method: gatewayPayment.method || null,
          updatedAt: new Date(),
        })
        .where(eq(payments.id, paymentRecord.id));

      return res.status(402).json({
        verified: false,
        error: `Payment is currently "${gatewayPayment.status}" on Razorpay. Order remains Pending Payment until captured.`,
      });
    }

    // Step 3: Verified Captured! Atomically mark Payment & Order as Paid + Confirmed
    const paidAt = gatewayPayment.created_at
      ? new Date(gatewayPayment.created_at * 1000)
      : new Date();

    const [updatedPayment] = await db
      .update(payments)
      .set({
        providerPaymentId: gatewayPayment.id,
        status: 'captured',
        method: gatewayPayment.method || 'upi',
        verifiedVia: 'server_api',
        paidAt,
        updatedAt: new Date(),
      })
      .where(eq(payments.id, paymentRecord.id))
      .returning();

    const [updatedOrder] = await db
      .update(orders)
      .set({
        paymentStatus: 'paid',
        orderStatus: order.orderStatus === 'pending_payment' ? 'confirmed' : order.orderStatus,
        paidAt,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id))
      .returning();

    return res.json({
      verified: true,
      order: updatedOrder,
      payment: {
        transactionId: updatedPayment.providerPaymentId,
        status: updatedPayment.status,
        paidAt: updatedPayment.paidAt,
        method: updatedPayment.method,
      },
    });
  } catch (error) {
    console.error('Payment verification failed:', error);
    return res.status(500).json({
      error: 'Unable to verify payment right now. Your order remains Pending Payment until verified.',
    });
  }
});

/**
 * GET /api/orders/track/:orderNumber?phone=last4or10
 * Allows a guest to verify their own order status using orderNumber + mobile number.
 */
publicRouter.get('/orders/track/:orderNumber', async (req, res) => {
  const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
  const phoneInput = String(req.query.phone || '').replace(/\D/g, '');

  if (!orderNumber || phoneInput.length < 4) {
    return res.status(400).json({
      error: 'Provide both your Order Number and mobile number (or last 4 digits).',
    });
  }

  try {
    await ensureSeeded();
    const orderRows = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber));
    const order = orderRows[0];

    if (!order || !order.customerPhone.endsWith(phoneInput.slice(-4))) {
      return res.status(404).json({
        error: 'Order not found. Please check your Order Number and mobile number.',
      });
    }

    const [items, paymentRows] = await Promise.all([
      db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
      db
        .select()
        .from(payments)
        .where(eq(payments.orderId, order.id))
        .orderBy(desc(payments.createdAt)),
    ]);

    const latestPayment = paymentRows[0];

    return res.json({
      order: {
        orderNumber: order.orderNumber,
        tableNumber: order.tableNumber,
        customerName: order.customerName,
        totalAmountInr: order.totalAmountInr,
        totalQuantity: order.totalQuantity,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        createdAt: order.createdAt,
        paidAt: order.paidAt,
        items,
        transactionId: latestPayment?.providerPaymentId || null,
        refundId: latestPayment?.providerRefundId || null,
      },
    });
  } catch (error) {
    console.error('Order tracking lookup failed:', error);
    return res.status(500).json({ error: 'Unable to check order status right now.' });
  }
});
