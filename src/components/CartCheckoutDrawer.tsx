import { useState, useEffect, useMemo } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowLeft,
  CreditCard,
  Loader2,
} from 'lucide-react';
import { RESTAURANT_CONFIG } from '../config/restaurantConfig';
import type {
  FoodItem,
  PaymentConfig,
  RestaurantStatus,
} from '../types/restaurant';
import { apiRequest } from '../lib/api';
import { openRazorpayUpiCheckout } from '../lib/razorpayCheckout';
import { ResilientImage } from './ResilientImage';

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  items: FoodItem[];
  quantities: Record<number, number>;
  restaurantStatus: RestaurantStatus | null;
  paymentConfig: PaymentConfig | null;
  onAdd: (item: FoodItem) => void;
  onRemove: (itemId: number) => void;
  onClear: () => void;
}

type CheckoutStep = 'cart' | 'summary' | 'receipt';

interface CreatedOrderReceipt {
  id: number;
  orderNumber: string;
  tableNumber: number;
  customerName: string;
  customerPhone: string;
  totalAmountInr: number;
  totalQuantity: number;
  paymentMethod: 'razorpay_upi' | 'pay_at_counter';
  paymentStatus: string;
  orderStatus: string;
  transactionId?: string | null;
  paidAt?: string | null;
  items: {
    itemNameSnapshot: string;
    quantity: number;
    unitPriceInr: number;
    lineTotalInr: number;
  }[];
  razorpayPending?: {
    keyId: string;
    orderId: string;
    amountPaise: number;
  } | null;
}

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function CartCheckoutDrawer({
  open,
  onClose,
  items,
  quantities,
  restaurantStatus,
  paymentConfig,
  onAdd,
  onRemove,
  onClear,
}: CartCheckoutDrawerProps) {
  const [step, setStep] = useState<CheckoutStep>('cart');
  const [tableNumber, setTableNumber] = useState<number | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [specialNotes, setSpecialNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay_upi' | 'pay_at_counter'>(
    'razorpay_upi'
  );
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => createIdempotencyKey());
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<CreatedOrderReceipt | null>(null);

  const isRestaurantOpen = restaurantStatus ? restaurantStatus.isOpen : true;

  const selectedItems = useMemo(
    () => items.filter((item) => (quantities[item.id] || 0) > 0),
    [items, quantities]
  );

  const { totalQuantity, subtotalInr } = useMemo(() => {
    let qty = 0;
    let total = 0;
    for (const item of selectedItems) {
      const count = quantities[item.id] || 0;
      qty += count;
      total += count * item.priceInr;
    }
    return { totalQuantity: qty, subtotalInr: total };
  }, [selectedItems, quantities]);

  // Reset idempotency key whenever cart contents or table change before submitting
  const cartFingerprint = useMemo(
    () =>
      selectedItems
        .map((i) => `${i.id}:${quantities[i.id]}`)
        .sort()
        .join('|') + `|t:${tableNumber || 0}`,
    [selectedItems, quantities, tableNumber]
  );

  useEffect(() => {
    setIdempotencyKey(createIdempotencyKey());
  }, [cartFingerprint]);

  const onlineMandatory =
    subtotalInr > 100 || paymentConfig?.smallOrderPaymentMode === 'online_only';

  useEffect(() => {
    if (onlineMandatory) {
      setPaymentMethod('razorpay_upi');
    }
  }, [onlineMandatory]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busyMessage) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, busyMessage, onClose]);

  if (!open) return null;

  const normalizedPhone = customerPhone
    .replace(/[\s\-+]/g, '')
    .replace(/^91(?=\d{10}$)/, '');
  const phoneValid = /^[6-9]\d{9}$/.test(normalizedPhone);

  const handleProceedToSummary = () => {
    setError(null);
    if (!isRestaurantOpen) {
      setError('SAAM CAFE is currently closed and cannot accept new orders.');
      return;
    }
    if (selectedItems.length === 0) {
      setError('Please add at least one dish to your cart.');
      return;
    }
    if (!tableNumber || tableNumber < 1 || tableNumber > 10) {
      setError('Please select your Table Number (Table 1 to Table 10).');
      return;
    }
    if (customerName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!phoneValid) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    setStep('summary');
  };

  const runRazorpayFlow = async (orderRec: CreatedOrderReceipt) => {
    const rzp = orderRec.razorpayPending;
    if (!rzp) return;

    setBusyMessage('Opening secure Razorpay UPI checkout...');
    const checkoutResult = await openRazorpayUpiCheckout({
      keyId: rzp.keyId,
      razorpayOrderId: rzp.orderId,
      amountPaise: rzp.amountPaise,
      orderNumber: orderRec.orderNumber,
      tableNumber: orderRec.tableNumber,
      customerName: orderRec.customerName,
      customerPhone: orderRec.customerPhone,
    });

    if (checkoutResult.outcome === 'dismissed') {
      setBusyMessage(null);
      setError(
        'Payment window was closed before completing UPI payment. Your order remains Pending Payment — tap Retry Payment below to complete it.'
      );
      setReceipt(orderRec);
      setStep('receipt');
      return;
    }

    if (checkoutResult.outcome === 'failed') {
      setBusyMessage(null);
      setError(checkoutResult.reason);
      setReceipt(orderRec);
      setStep('receipt');
      return;
    }

    // NEVER trust browser payment success alone — verify on server via HMAC + Razorpay Server API
    setBusyMessage('Verifying payment securely with Razorpay server...');
    const verified = await apiRequest<{
      verified: boolean;
      order: {
        paymentStatus: string;
        orderStatus: string;
        paidAt: string | null;
      };
      payment: {
        transactionId: string;
        status: string;
        paidAt: string | null;
      };
    }>('/api/payments/razorpay/verify', {
      method: 'POST',
      body: {
        orderId: orderRec.id,
        razorpay_order_id: checkoutResult.payload.razorpay_order_id,
        razorpay_payment_id: checkoutResult.payload.razorpay_payment_id,
        razorpay_signature: checkoutResult.payload.razorpay_signature,
      },
    });

    const updatedReceipt: CreatedOrderReceipt = {
      ...orderRec,
      paymentStatus: verified.order.paymentStatus,
      orderStatus: verified.order.orderStatus,
      transactionId: verified.payment.transactionId,
      paidAt: verified.payment.paidAt,
      razorpayPending: null,
    };

    setReceipt(updatedReceipt);
    setStep('receipt');
    setBusyMessage(null);
    onClear();
  };

  const handlePlaceOrder = async () => {
    if (!tableNumber) return;
    setError(null);
    setBusyMessage('Creating order securely...');

    try {
      const response = await apiRequest<{
        order: {
          id: number;
          orderNumber: string;
          tableNumber: number;
          customerName: string;
          customerPhone: string;
          totalAmountInr: number;
          totalQuantity: number;
          paymentMethod: 'razorpay_upi' | 'pay_at_counter';
          paymentStatus: string;
          orderStatus: string;
          items: {
            itemNameSnapshot: string;
            quantity: number;
            unitPriceInr: number;
            lineTotalInr: number;
          }[];
        };
        razorpay: {
          keyId: string;
          orderId: string;
          amountPaise: number;
          currency: string;
        } | null;
      }>('/api/orders', {
        method: 'POST',
        body: {
          idempotencyKey,
          tableNumber,
          customerName: customerName.trim(),
          customerPhone: normalizedPhone,
          paymentMethod,
          specialNotes: specialNotes.trim() || undefined,
          items: selectedItems.map((item) => ({
            foodItemId: item.id,
            quantity: quantities[item.id],
          })),
        },
      });

      const createdReceipt: CreatedOrderReceipt = {
        ...response.order,
        razorpayPending: response.razorpay
          ? {
              keyId: response.razorpay.keyId,
              orderId: response.razorpay.orderId,
              amountPaise: response.razorpay.amountPaise,
            }
          : null,
      };

      if (response.order.paymentMethod === 'razorpay_upi' && createdReceipt.razorpayPending) {
        await runRazorpayFlow(createdReceipt);
      } else {
        // <= ₹100 Pay at Counter order (status Confirmed for kitchen, paymentStatus strictly Pending Payment!)
        setReceipt(createdReceipt);
        setStep('receipt');
        setBusyMessage(null);
        onClear();
      }
    } catch (err: any) {
      setBusyMessage(null);
      setError(err.message || 'Could not process your order. Please try again.');
    }
  };

  const handleClose = () => {
    if (busyMessage) return;
    if (step === 'receipt') {
      setStep('cart');
      setReceipt(null);
      setError(null);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-checkout-title"
    >
      {/* Backdrop */}
      <div
        onClick={handleClose}
        aria-hidden="true"
        className="fixed inset-0 bg-[#160E09]/70 backdrop-blur-xs"
      />

      {/* Drawer Panel */}
      <div className="relative z-10 w-full max-w-lg bg-[#FAF5EE] text-[#1C120C] h-full flex flex-col shadow-2xl border-l border-[#E6D8C6]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E6D8C6] flex items-center justify-between gap-4 bg-[#F3EADF]">
          <div>
            <h2
              id="cart-checkout-title"
              className="font-display text-xl font-semibold text-[#1C120C]"
            >
              {step === 'cart' && 'Your Table Order'}
              {step === 'summary' && 'Final Order Summary'}
              {step === 'receipt' &&
                (receipt?.paymentStatus === 'paid'
                  ? 'Payment Verified & Order Confirmed'
                  : 'Order Recorded — Pending Payment')}
            </h2>
            <p className="text-xs text-[#594132] mt-0.5">
              {step === 'cart' && 'Select Table 1–10 and review your dishes'}
              {step === 'summary' && 'Confirm every detail before payment'}
              {step === 'receipt' &&
                (receipt ? `Order ${receipt.orderNumber} · Table ${receipt.tableNumber}` : '')}
            </p>
          </div>
          <button
            type="button"
            disabled={Boolean(busyMessage)}
            onClick={handleClose}
            aria-label="Close cart drawer"
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[#1C120C] hover:bg-[#E6D8C6] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Closed Warning */}
          {!isRestaurantOpen && step !== 'receipt' && (
            <div className="p-4 bg-[#2B1C14] text-[#FAF5EE] rounded-xl flex items-start gap-3 text-sm">
              <Clock className="w-5 h-5 text-[#E26A2C] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold">SAAM CAFE is currently closed</p>
                <p className="text-xs text-[#E6D8C6] mt-1">
                  {restaurantStatus?.closedNotice}
                  {restaurantStatus?.nextOpeningLabel &&
                    ` Next opening: ${restaurantStatus.nextOpeningLabel}.`}
                </p>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-4 bg-[#FFF5F5] border border-[#9B2226]/35 rounded-xl flex items-start gap-2.5 text-sm text-[#9B2226]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: CART & TABLE DETAILS */}
          {step === 'cart' && (
            <>
              {selectedItems.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-[#D4C0A7] rounded-xl px-5">
                  <p className="font-display text-lg font-semibold text-[#1C120C]">
                    Your table cart is empty
                  </p>
                  <p className="mt-2 text-sm text-[#594132]">
                    Browse our kulhad chai, wood-fired pizzas, burgers, and dum biryani to start your order.
                  </p>
                  <a
                    href="#menu"
                    onClick={handleClose}
                    className="mt-5 inline-flex items-center justify-center px-5 py-2.5 text-xs font-semibold text-[#FAF5EE] bg-[#1C120C] hover:bg-[#2B1C14] rounded-lg transition-colors"
                  >
                    Browse Menu
                  </a>
                </div>
              ) : (
                <>
                  {/* Cart Items List */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-semibold text-[#594132] tabular-nums">
                        {totalQuantity} {totalQuantity === 1 ? 'Item' : 'Items'} Selected
                      </span>
                      <button
                        type="button"
                        onClick={onClear}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#9B2226] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Clear cart</span>
                      </button>
                    </div>

                    <ul className="divide-y divide-[#E6D8C6] border-y border-[#E6D8C6]">
                      {selectedItems.map((item) => {
                        const qty = quantities[item.id];
                        return (
                          <li key={item.id} className="py-3.5 flex items-center gap-3.5">
                            <div className="w-14 h-14 rounded-lg overflow-hidden bg-[#2B1C14] shrink-0">
                              <ResilientImage
                                src={item.imageUrl}
                                alt={item.imageAlt}
                                className="w-full h-full object-cover"
                                fallbackLabel={item.name}
                              />
                            </div>

                            <div className="flex-1 min-w-0">
                              <p className="font-display text-sm font-semibold text-[#1C120C] truncate">
                                {item.name}
                              </p>
                              <p className="text-xs text-[#594132] tabular-nums mt-0.5">
                                ₹{item.priceInr} × {qty} ={' '}
                                <strong className="text-[#1C120C]">₹{item.priceInr * qty}</strong>
                              </p>
                            </div>

                            <div className="inline-flex items-center gap-1.5 bg-[#F3EADF] border border-[#E6D8C6] rounded-lg p-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => onRemove(item.id)}
                                aria-label={`Decrease quantity of ${item.name}`}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-md text-[#1C120C] hover:bg-[#E6D8C6] cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="min-w-[1.25rem] text-center text-xs font-semibold tabular-nums">
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => onAdd(item)}
                                aria-label={`Increase quantity of ${item.name}`}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-md bg-[#D45719] text-[#FAF5EE] hover:bg-[#B3430D] cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Mandatory Table Number Selector (1 to 10) */}
                  <div>
                    <div className="flex items-baseline justify-between mb-2">
                      <label className="text-xs font-semibold text-[#1C120C]">
                        Select Your Table Number <span className="text-[#9B2226]">*</span>
                      </label>
                      <span className="text-xs text-[#594132]">
                        {tableNumber ? `Selected: Table ${tableNumber}` : 'Mandatory (Table 1–10)'}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {RESTAURANT_CONFIG.tableNumbers.map((num) => {
                        const selected = tableNumber === num;
                        return (
                          <button
                            key={num}
                            type="button"
                            onClick={() => {
                              setTableNumber(num);
                              setError(null);
                            }}
                            className={`py-2.5 text-xs font-semibold rounded-lg border transition-colors tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D45719] ${
                              selected
                                ? 'bg-[#D45719] text-[#FAF5EE] border-[#D45719]'
                                : 'bg-white text-[#1C120C] border-[#E6D8C6] hover:border-[#2B1C14]'
                            }`}
                          >
                            Table {num}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Customer Name & Mobile */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="checkout-name"
                        className="block text-xs font-semibold text-[#1C120C] mb-1.5"
                      >
                        Full Name <span className="text-[#9B2226]">*</span>
                      </label>
                      <input
                        id="checkout-name"
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g. Ananya Rawat"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6D8C6] rounded-lg focus:outline-none focus:border-[#D45719]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-phone"
                        className="block text-xs font-semibold text-[#1C120C] mb-1.5"
                      >
                        Mobile Number <span className="text-[#9B2226]">*</span>
                      </label>
                      <input
                        id="checkout-phone"
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="10-digit mobile"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6D8C6] rounded-lg focus:outline-none focus:border-[#D45719] tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-notes"
                      className="block text-xs font-semibold text-[#1C120C] mb-1.5"
                    >
                      Cooking / Spice Notes (Optional)
                    </label>
                    <input
                      id="checkout-notes"
                      type="text"
                      value={specialNotes}
                      onChange={(e) => setSpecialNotes(e.target.value)}
                      placeholder="e.g. Less sugar in chai, extra mint chutney"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6D8C6] rounded-lg focus:outline-none focus:border-[#D45719]"
                    />
                  </div>

                  {/* Payment Method Selection */}
                  <div className="bg-[#F3EADF] border border-[#E6D8C6] rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1C120C]">
                        Payment Method
                      </span>
                      <span className="text-xs text-[#594132]">
                        {subtotalInr > 100
                          ? 'Online UPI Mandatory (> ₹100)'
                          : onlineMandatory
                            ? 'Online UPI Required'
                            : 'Order ≤ ₹100'}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <label
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                          paymentMethod === 'razorpay_upi'
                            ? 'bg-white border-[#D45719]'
                            : 'bg-[#FAF5EE] border-[#E6D8C6]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={paymentMethod === 'razorpay_upi'}
                          onChange={() => setPaymentMethod('razorpay_upi')}
                          className="mt-1 accent-[#D45719]"
                        />
                        <div className="text-xs">
                          <p className="font-semibold text-[#1C120C]">
                            Pay Online via UPI / Razorpay (GPay, PhonePe, Paytm, BHIM)
                          </p>
                          <p className="text-[#594132] mt-0.5">
                            Verified server-side with Razorpay before kitchen confirmation.
                          </p>
                        </div>
                      </label>

                      {!onlineMandatory && (
                        <label
                          className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                            paymentMethod === 'pay_at_counter'
                              ? 'bg-white border-[#D45719]'
                              : 'bg-[#FAF5EE] border-[#E6D8C6]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="paymentMethod"
                            checked={paymentMethod === 'pay_at_counter'}
                            onChange={() => setPaymentMethod('pay_at_counter')}
                            className="mt-1 accent-[#D45719]"
                          />
                          <div className="text-xs">
                            <p className="font-semibold text-[#1C120C]">
                              Pay at Counter (Available for Orders ≤ ₹100)
                            </p>
                            <p className="text-[#594132] mt-0.5">
                              Order remains Pending Payment until paid at the counter.
                            </p>
                          </div>
                        </label>
                      )}
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {/* STEP 2: FINAL ORDER SUMMARY BEFORE PAYMENT */}
          {step === 'summary' && (
            <div className="space-y-5">
              <button
                type="button"
                disabled={Boolean(busyMessage)}
                onClick={() => {
                  setError(null);
                  setStep('cart');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#594132] hover:text-[#1C120C] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Edit Cart or Table</span>
              </button>

              {/* Table & Customer Card */}
              <div className="bg-[#1C120C] text-[#FAF5EE] rounded-xl p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-[#D4C0A7]">Dining Table</p>
                  <p className="font-display text-2xl font-semibold text-[#E26A2C]">
                    Table {tableNumber}
                  </p>
                </div>
                <div className="text-right text-xs">
                  <p className="font-semibold text-[#FAF5EE]">{customerName}</p>
                  <p className="text-[#D4C0A7] tabular-nums mt-0.5">+91 {normalizedPhone}</p>
                </div>
              </div>

              {/* Itemized Bill */}
              <div className="bg-white border border-[#E6D8C6] rounded-xl p-5 space-y-3">
                <h3 className="font-display text-base font-semibold text-[#1C120C]">
                  Itemized Bill ({totalQuantity} {totalQuantity === 1 ? 'item' : 'items'})
                </h3>
                <ul className="divide-y divide-[#E6D8C6] text-sm">
                  {selectedItems.map((item) => {
                    const qty = quantities[item.id];
                    return (
                      <li key={item.id} className="py-2.5 flex justify-between gap-4">
                        <span className="text-[#2B1C14]">
                          {qty} × {item.name}
                        </span>
                        <span className="font-semibold text-[#1C120C] tabular-nums shrink-0">
                          ₹{item.priceInr * qty}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                {specialNotes.trim() && (
                  <p className="text-xs text-[#594132] pt-2 border-t border-[#E6D8C6]">
                    Note: {specialNotes.trim()}
                  </p>
                )}

                <div className="pt-3 border-t border-[#E6D8C6] space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#594132]">
                    <span>Item Subtotal</span>
                    <span className="tabular-nums">₹{subtotalInr}</span>
                  </div>
                  <div className="flex justify-between text-base font-bold text-[#1C120C] pt-1">
                    <span>Final Payable Bill</span>
                    <span className="tabular-nums text-[#D45719]">₹{subtotalInr}</span>
                  </div>
                </div>
              </div>

              {/* Payment Security Notice */}
              <div className="bg-[#F3EADF] border border-[#E6D8C6] rounded-xl p-4 flex items-start gap-3 text-xs text-[#2B1C14]">
                <ShieldCheck className="w-5 h-5 text-[#2D6A4F] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#1C120C]">
                    {paymentMethod === 'razorpay_upi'
                      ? 'Server-Verified Razorpay UPI Checkout'
                      : 'Pay at Counter (≤ ₹100 Order)'}
                  </p>
                  <p className="mt-1 text-[#594132]">
                    {paymentMethod === 'razorpay_upi'
                      ? 'Your UPI PIN and credentials are handled exclusively by Razorpay. SAAM CAFE confirms your order only after independent server verification.'
                      : 'Your kitchen ticket is created for Table ' +
                        tableNumber +
                        ', and payment status remains Pending Payment until settled at the counter.'}
                  </p>
                </div>
              </div>

              {paymentMethod === 'razorpay_upi' && paymentConfig && !paymentConfig.configured && (
                <div className="p-4 bg-[#FFF8EB] border border-[#D45719]/50 rounded-xl text-xs text-[#2B1C14]">
                  <p className="font-semibold text-[#B3430D]">
                    Razorpay Live Keys Not Configured Yet
                  </p>
                  <p className="mt-1">
                    The restaurant owner needs to add <code className="font-mono">RAZORPAY_KEY_ID</code> and{' '}
                    <code className="font-mono">RAZORPAY_KEY_SECRET</code> in server environment secrets before real UPI payments can be accepted.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: RECEIPT (VERIFIED PAID OR PENDING PAYMENT) */}
          {step === 'receipt' && receipt && (
            <div className="space-y-5">
              <div
                className={`rounded-xl p-5 border ${
                  receipt.paymentStatus === 'paid'
                    ? 'bg-[#EEF7F2] border-[#2D6A4F]/40'
                    : 'bg-[#FFF8EB] border-[#D45719]/45'
                }`}
              >
                <div className="flex items-start gap-3">
                  {receipt.paymentStatus === 'paid' ? (
                    <CheckCircle2 className="w-6 h-6 text-[#2D6A4F] shrink-0 mt-0.5" />
                  ) : (
                    <Clock className="w-6 h-6 text-[#D45719] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-display text-lg font-semibold text-[#1C120C]">
                      {receipt.paymentStatus === 'paid'
                        ? 'Order Paid & Confirmed'
                        : 'Pending Payment'}
                    </p>
                    <p className="mt-1 text-xs text-[#2B1C14]">
                      {receipt.paymentStatus === 'paid'
                        ? `Your payment has been verified by Razorpay. Our kitchen is preparing your dishes for Table ${receipt.tableNumber}.`
                        : receipt.paymentMethod === 'pay_at_counter'
                          ? `Your small order for Table ${receipt.tableNumber} has been logged. Please pay ₹${receipt.totalAmountInr} at the counter to complete payment.`
                          : 'Your order is saved as Pending Payment and will NOT be sent to the kitchen until payment is successfully verified.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#E6D8C6] rounded-xl p-5 space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#594132]">Order Number</span>
                  <span className="font-mono font-semibold text-[#1C120C]">
                    {receipt.orderNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#594132]">Table Number</span>
                  <span className="font-semibold text-[#D45719]">
                    Table {receipt.tableNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#594132]">Guest</span>
                  <span className="font-medium text-[#1C120C]">
                    {receipt.customerName} ({receipt.customerPhone})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#594132]">Payment Status</span>
                  <span className="font-semibold text-[#1C120C]">
                    {receipt.paymentStatus === 'paid' ? 'Paid (Verified)' : 'Pending Payment'}
                  </span>
                </div>
                {receipt.transactionId && (
                  <div className="flex justify-between">
                    <span className="text-[#594132]">Transaction ID</span>
                    <span className="font-mono text-xs font-semibold text-[#1C120C]">
                      {receipt.transactionId}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-3 border-t border-[#E6D8C6] font-bold">
                  <span>Total Amount ({receipt.totalQuantity} items)</span>
                  <span className="tabular-nums text-[#D45719]">
                    ₹{receipt.totalAmountInr}
                  </span>
                </div>
              </div>

              {receipt.razorpayPending && receipt.paymentStatus !== 'paid' && (
                <button
                  type="button"
                  disabled={Boolean(busyMessage)}
                  onClick={() => runRazorpayFlow(receipt)}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-[#FAF5EE] bg-[#D45719] hover:bg-[#B3430D] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" aria-hidden="true" />
                  <span>Retry UPI Payment (₹{receipt.totalAmountInr})</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer Action */}
        <div className="px-6 py-5 border-t border-[#E6D8C6] bg-[#F3EADF]">
          {busyMessage ? (
            <div className="flex items-center justify-center gap-2.5 py-2 text-sm font-semibold text-[#1C120C]">
              <Loader2 className="w-4 h-4 animate-spin text-[#D45719]" />
              <span>{busyMessage}</span>
            </div>
          ) : step === 'cart' ? (
            <div className="space-y-3">
              {selectedItems.length > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#594132]">
                    Final Bill ({totalQuantity} {totalQuantity === 1 ? 'item' : 'items'})
                  </span>
                  <span className="font-sans text-lg font-bold text-[#1C120C] tabular-nums">
                    ₹{subtotalInr}
                  </span>
                </div>
              )}
              <button
                type="button"
                disabled={!isRestaurantOpen || selectedItems.length === 0}
                onClick={handleProceedToSummary}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-[#FAF5EE] bg-[#D45719] hover:bg-[#B3430D] disabled:bg-[#594132]/40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
              >
                <span>Review Order Summary</span>
              </button>
            </div>
          ) : step === 'summary' ? (
            <button
              type="button"
              onClick={handlePlaceOrder}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-[#FAF5EE] bg-[#D45719] hover:bg-[#B3430D] rounded-lg transition-colors cursor-pointer"
            >
              <CreditCard className="w-4 h-4" aria-hidden="true" />
              <span className="tabular-nums">
                {paymentMethod === 'razorpay_upi'
                  ? `Pay ₹${subtotalInr} via UPI (Razorpay)`
                  : `Place Table ${tableNumber} Order (Pay ₹${subtotalInr} at Counter)`}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleClose}
              className="w-full inline-flex items-center justify-center px-5 py-3.5 text-sm font-semibold text-[#FAF5EE] bg-[#1C120C] hover:bg-[#2B1C14] rounded-lg transition-colors cursor-pointer"
            >
              Back to Menu
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
