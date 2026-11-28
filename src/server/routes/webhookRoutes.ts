import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { orders, payments } from '../../db/schema.ts';
import { verifyRazorpayWebhookSignature } from '../razorpay.ts';

export const webhookRouter = Router();

/**
 * POST /api/webhooks/razorpay
 * Mounted with express.raw({ type: 'application/json' }) BEFORE express.json().
 * Verifies X-Razorpay-Signature via HMAC-SHA256 using RAZORPAY_WEBHOOK_SECRET.
 * Handles payment.captured, order.paid, payment.failed, refund.processed idempotently.
 */
webhookRouter.post('/razorpay', async (req, res) => {
  const signature = req.header('x-razorpay-signature');
  const eventId = req.header('x-razorpay-event-id') || null;
  const rawBody = req.body as Buffer;

  if (!Buffer.isBuffer(rawBody)) {
    return res.status(400).json({ error: 'Expected raw JSON payload.' });
  }

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    console.warn('Rejected Razorpay webhook with invalid or missing signature.');
    return res.status(401).json({ error: 'Invalid webhook signature.' });
  }

  let payload: any;
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return res.status(400).json({ error: 'Malformed JSON body.' });
  }

  const eventName = String(payload?.event || '');

  try {
    // Idempotency deduplication by event ID
    if (eventId) {
      const existingEvent = await db
        .select()
        .from(payments)
        .where(eq(payments.webhookEventId, eventId));
      if (existingEvent.length > 0) {
        return res.json({ status: 'duplicate_ignored' });
      }
    }

    if (eventName === 'payment.captured' || eventName === 'order.paid') {
      const paymentEntity = payload?.payload?.payment?.entity;
      const orderEntity = payload?.payload?.order?.entity;
      const razorpayOrderId: string | undefined =
        paymentEntity?.order_id || orderEntity?.id;
      const razorpayPaymentId: string | undefined = paymentEntity?.id;
      const amountPaise: number | undefined = paymentEntity?.amount ?? orderEntity?.amount;
      const method: string | undefined = paymentEntity?.method;

      if (!razorpayOrderId || !razorpayPaymentId) {
        return res.json({ status: 'ignored_missing_ids' });
      }

      const paymentRows = await db
        .select()
        .from(payments)
        .where(eq(payments.providerOrderId, razorpayOrderId));
      const paymentRec = paymentRows[0];

      if (!paymentRec) {
        return res.json({ status: 'order_not_found_ignored' });
      }

      if (amountPaise !== undefined && amountPaise !== paymentRec.amountPaise) {
        console.error('Webhook amount mismatch for Razorpay order:', razorpayOrderId);
        return res.status(400).json({ error: 'Amount mismatch' });
      }

      const paidAt = paymentEntity?.created_at
        ? new Date(paymentEntity.created_at * 1000)
        : new Date();

      await db
        .update(payments)
        .set({
          providerPaymentId: razorpayPaymentId,
          status: 'captured',
          method: method || paymentRec.method || 'upi',
          verifiedVia: paymentRec.verifiedVia || 'webhook',
          webhookEventId: eventId || paymentRec.webhookEventId,
          paidAt: paymentRec.paidAt || paidAt,
          updatedAt: new Date(),
        })
        .where(eq(payments.id, paymentRec.id));

      const orderRows = await db
        .select()
        .from(orders)
        .where(eq(orders.id, paymentRec.orderId));
      const order = orderRows[0];

      if (order && order.paymentStatus !== 'refunded') {
        await db
          .update(orders)
          .set({
            paymentStatus: 'paid',
            orderStatus:
              order.orderStatus === 'pending_payment' ? 'confirmed' : order.orderStatus,
            paidAt: order.paidAt || paidAt,
            updatedAt: new Date(),
          })
          .where(eq(orders.id, order.id));
      }

      return res.json({ status: 'processed' });
    }

    if (eventName === 'payment.failed') {
      const paymentEntity = payload?.payload?.payment?.entity;
      const razorpayOrderId: string | undefined = paymentEntity?.order_id;
      const razorpayPaymentId: string | undefined = paymentEntity?.id;

      if (razorpayOrderId) {
        const paymentRows = await db
          .select()
          .from(payments)
          .where(eq(payments.providerOrderId, razorpayOrderId));
        const paymentRec = paymentRows[0];

        if (paymentRec && paymentRec.status !== 'captured' && paymentRec.status !== 'refunded') {
          await db
            .update(payments)
            .set({
              providerPaymentId: razorpayPaymentId || paymentRec.providerPaymentId,
              status: 'failed',
              method: paymentEntity?.method || paymentRec.method,
              webhookEventId: eventId || paymentRec.webhookEventId,
              updatedAt: new Date(),
            })
            .where(eq(payments.id, paymentRec.id));

          // Keep order in Pending Payment (never Confirmed)
          await db
            .update(orders)
            .set({
              paymentStatus: 'pending_payment',
              orderStatus: 'pending_payment',
              updatedAt: new Date(),
            })
            .where(eq(orders.id, paymentRec.orderId));
        }
      }

      return res.json({ status: 'processed' });
    }

    if (eventName === 'refund.processed' || eventName === 'refund.created') {
      const refundEntity = payload?.payload?.refund?.entity;
      const razorpayPaymentId: string | undefined = refundEntity?.payment_id;
      const refundId: string | undefined = refundEntity?.id;

      if (razorpayPaymentId) {
        const paymentRows = await db
          .select()
          .from(payments)
          .where(eq(payments.providerPaymentId, razorpayPaymentId));
        const paymentRec = paymentRows[0];

        if (paymentRec) {
          const refundedAt = new Date();
          await db
            .update(payments)
            .set({
              providerRefundId: refundId || paymentRec.providerRefundId,
              status: 'refunded',
              refundedAt: paymentRec.refundedAt || refundedAt,
              updatedAt: new Date(),
            })
            .where(eq(payments.id, paymentRec.id));

          await db
            .update(orders)
            .set({
              paymentStatus: 'refunded',
              orderStatus: 'cancelled',
              cancelledAt: refundedAt,
              updatedAt: new Date(),
            })
            .where(eq(orders.id, paymentRec.orderId));
        }
      }

      return res.json({ status: 'processed' });
    }

    return res.json({ status: 'event_ignored', event: eventName });
  } catch (error) {
    console.error('Error processing Razorpay webhook:', error);
    return res.status(500).json({ error: 'Webhook processing error' });
  }
});
