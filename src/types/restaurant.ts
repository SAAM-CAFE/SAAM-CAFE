export type DietaryType = 'Veg' | 'Non-Veg';

export interface FoodCategory {
  id: number;
  slug: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export interface FoodItem {
  id: number;
  slug: string;
  categoryId: number;
  categorySlug: string;
  categoryLabel: string;
  name: string;
  description: string;
  priceInr: number;
  dietary: DietaryType;
  prepTime: string;
  imageUrl: string;
  imageAlt: string;
  isPopular: boolean;
  highlightNote: string | null;
  isAvailable: boolean;
  sortOrder: number;
}

export interface CustomerReview {
  id: number;
  customerName: string;
  context: string;
  rating: number;
  dishOrdered: string;
  quote: string;
  isPublished: boolean;
  createdAt: string;
}

export interface OperatingHour {
  id: number;
  dayOfWeek: number;
  dayName: string;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

export interface RestaurantStatus {
  isOpen: boolean;
  manualStatus: 'auto' | 'force_open' | 'force_closed';
  reason: string;
  closedNotice: string;
  nextOpeningLabel: string | null;
  todayLabel: string;
  istNowFormatted: string;
  smallOrderPaymentMode: 'online_only' | 'upi_or_counter';
}

export interface PaymentConfig {
  provider: 'razorpay';
  configured: boolean;
  keyId: string | null;
  mandatoryOnlineAboveInr: number;
  smallOrderPaymentMode: 'online_only' | 'upi_or_counter';
}

export interface StorefrontBootstrap {
  categories: FoodCategory[];
  items: FoodItem[];
  reviews: CustomerReview[];
  operatingHours: OperatingHour[];
  restaurantStatus: RestaurantStatus;
  paymentConfig: PaymentConfig;
}

export interface OrderItemLine {
  id?: number;
  foodItemId: number | null;
  itemNameSnapshot: string;
  categoryNameSnapshot: string;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
}

export interface PaymentRecord {
  id: number;
  orderId: number;
  provider: string;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  providerRefundId: string | null;
  amountInr: number;
  amountPaise: number;
  currency: string;
  status: string;
  method: string | null;
  verifiedVia: string | null;
  paidAt: string | null;
  refundedAt: string | null;
  createdAt: string;
}

export interface AdminOrder {
  id: number;
  orderNumber: string;
  tableNumber: number;
  customerName: string;
  customerPhone: string;
  subtotalInr: number;
  totalAmountInr: number;
  totalQuantity: number;
  paymentMethod: 'razorpay_upi' | 'pay_at_counter';
  paymentStatus: 'pending_payment' | 'paid' | 'failed' | 'refunded';
  orderStatus:
    | 'pending_payment'
    | 'confirmed'
    | 'preparing'
    | 'ready'
    | 'served'
    | 'cancelled';
  specialNotes: string | null;
  paidAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  createdAt: string;
  items: OrderItemLine[];
  payment: PaymentRecord | null;
}

export interface DailySalesReport {
  date: string;
  summary: {
    totalOrders: number;
    successfulPayments: number;
    totalRevenueInr: number;
    pendingPaymentOrders: number;
    cancelledOrders: number;
    refundedOrders: number;
  };
  itemBreakdown: {
    itemName: string;
    categoryName: string;
    totalQuantitySold: number;
    orderCount: number;
    revenueInr: number;
  }[];
  bestSellers: {
    itemName: string;
    categoryName: string;
    totalQuantitySold: number;
    orderCount: number;
    revenueInr: number;
  }[];
  tableWiseHistory: {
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
      createdAt: string;
    }[];
  }[];
}
