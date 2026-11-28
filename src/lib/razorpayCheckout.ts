export interface RazorpaySuccessPayload {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
  config?: {
    display?: {
      blocks?: Record<string, unknown>;
      sequence?: string[];
      preferences?: { show_default_blocks?: boolean };
    };
  };
  handler: (response: RazorpaySuccessPayload) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => {
      open: () => void;
      on: (event: string, cb: (resp: any) => void) => void;
    };
  }
}

let scriptPromise: Promise<void> | null = null;

export function loadRazorpayScript(): Promise<void> {
  if (typeof window !== 'undefined' && window.Razorpay) {
    return Promise.resolve();
  }
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('Failed to load Razorpay Checkout SDK. Please check your internet connection.'));
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

export async function openRazorpayUpiCheckout(params: {
  keyId: string;
  razorpayOrderId: string;
  amountPaise: number;
  orderNumber: string;
  tableNumber: number;
  customerName: string;
  customerPhone: string;
}): Promise<
  | { outcome: 'completed'; payload: RazorpaySuccessPayload }
  | { outcome: 'dismissed' }
  | { outcome: 'failed'; reason: string }
> {
  await loadRazorpayScript();

  if (!window.Razorpay) {
    throw new Error('Razorpay Checkout is unavailable in this browser.');
  }

  return new Promise((resolve) => {
    let settled = false;

    const rzp = new window.Razorpay!({
      key: params.keyId,
      amount: params.amountPaise,
      currency: 'INR',
      name: 'SAAM CAFE',
      description: `Table ${params.tableNumber} · Order ${params.orderNumber}`,
      order_id: params.razorpayOrderId,
      prefill: {
        name: params.customerName,
        contact: params.customerPhone,
      },
      notes: {
        order_number: params.orderNumber,
        table_number: String(params.tableNumber),
      },
      theme: {
        color: '#D45719',
      },
      config: {
        display: {
          blocks: {
            upi_first: {
              name: 'Pay via UPI (GPay, PhonePe, Paytm, BHIM)',
              instruments: [{ method: 'upi' }],
            },
          },
          sequence: ['block.upi_first'],
          preferences: {
            show_default_blocks: true,
          },
        },
      },
      handler: (response: RazorpaySuccessPayload) => {
        if (!settled) {
          settled = true;
          resolve({ outcome: 'completed', payload: response });
        }
      },
      modal: {
        ondismiss: () => {
          if (!settled) {
            settled = true;
            resolve({ outcome: 'dismissed' });
          }
        },
      },
    });

    rzp.on('payment.failed', (failure: any) => {
      if (!settled) {
        settled = true;
        resolve({
          outcome: 'failed',
          reason:
            failure?.error?.description ||
            'Payment was not completed. Your order remains Pending Payment.',
        });
      }
    });

    rzp.open();
  });
}
