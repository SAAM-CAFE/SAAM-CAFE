import { useState } from 'react';
import {
  MapPin,
  Clock,
  Phone,
  ExternalLink,
  Search,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { RESTAURANT_CONFIG } from '../config/restaurantConfig';
import type { OperatingHour, RestaurantStatus } from '../types/restaurant';
import { apiRequest, formatTime12hClient } from '../lib/api';

interface LocationContactSectionProps {
  operatingHours: OperatingHour[];
  restaurantStatus: RestaurantStatus | null;
}

interface TrackedOrder {
  orderNumber: string;
  tableNumber: number;
  customerName: string;
  totalAmountInr: number;
  totalQuantity: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  createdAt: string;
  paidAt: string | null;
  transactionId: string | null;
  refundId: string | null;
  items: {
    itemNameSnapshot: string;
    quantity: number;
    lineTotalInr: number;
  }[];
}

const ORDER_STATUS_LABELS: Record<string, string> = {
  pending_payment: 'Pending Payment',
  confirmed: 'Confirmed — Sent to Kitchen',
  preparing: 'Preparing Your Food',
  ready: 'Ready to Serve',
  served: 'Served at Table',
  cancelled: 'Cancelled',
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending_payment: 'Pending Payment',
  paid: 'Paid & Verified',
  failed: 'Payment Failed',
  refunded: 'Refunded',
};

export function LocationContactSection({
  operatingHours,
  restaurantStatus,
}: LocationContactSectionProps) {
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tracked, setTracked] = useState<TrackedOrder | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setTracked(null);
    setSearching(true);
    try {
      const data = await apiRequest<{ order: TrackedOrder }>(
        `/api/orders/track/${encodeURIComponent(orderNumber.trim())}?phone=${encodeURIComponent(phone.trim())}`
      );
      setTracked(data.order);
    } catch (err: any) {
      setError(err.message || 'Could not locate that order.');
    } finally {
      setSearching(false);
    }
  };

  // Order days Monday -> Sunday for readable weekly display
  const orderedDays = [...operatingHours].sort((a, b) => {
    const mapDay = (d: number) => (d === 0 ? 7 : d);
    return mapDay(a.dayOfWeek) - mapDay(b.dayOfWeek);
  });

  return (
    <section id="contact" className="bg-[#FAF5EE] text-[#1C120C] py-20 sm:py-28">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        {/* Section Heading */}
        <div className="max-w-2xl mb-12 sm:mb-14">
          <p className="text-sm font-semibold text-[#D45719] tracking-wide mb-3">
            Visit &amp; Order Status
          </p>
          <h2
            className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-[#1C120C]"
            style={{ textWrap: 'balance' }}
          >
            Find Us in Dehradun or Track Your Table Order
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#594132]">
            Operating hours update live from our management dashboard. Enter your order number below anytime to check payment verification and kitchen progress.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Column: Location & Live Weekly Operating Hours */}
          <div className="lg:col-span-6 flex flex-col gap-6">
            <div className="bg-[#F3EADF] border border-[#E6D8C6] rounded-xl p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-xl font-semibold text-[#1C120C]">
                    Restaurant Location
                  </h3>
                  <p className="mt-1 text-xs text-[#594132]">
                    Dehradun, Uttarakhand · Tables 1 to 10
                  </p>
                </div>
                <MapPin className="w-5 h-5 text-[#D45719] shrink-0 mt-1" aria-hidden="true" />
              </div>

              <address className="mt-5 not-italic text-sm sm:text-base leading-relaxed text-[#2B1C14] space-y-1">
                <p className="font-semibold text-[#1C120C]">{RESTAURANT_CONFIG.name}</p>
                <p>{RESTAURANT_CONFIG.address.line1}</p>
                <p>{RESTAURANT_CONFIG.address.landmark}</p>
                <p>{RESTAURANT_CONFIG.address.cityStatePin}</p>
              </address>

              <div className="mt-6 pt-5 border-t border-[#E6D8C6] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1C120C]">
                  <Phone className="w-4 h-4 text-[#D45719] shrink-0" aria-hidden="true" />
                  <a href={RESTAURANT_CONFIG.phoneHref} className="hover:text-[#D45719] tabular-nums">
                    {RESTAURANT_CONFIG.phoneDisplay}
                  </a>
                </div>
                <a
                  href={RESTAURANT_CONFIG.address.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#D45719] hover:text-[#B3430D] transition-colors"
                >
                  <span>Open in Maps</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Live Opening Hours Card */}
            <div className="bg-[#1C120C] text-[#FAF5EE] rounded-xl p-6 sm:p-8 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-xl font-semibold">
                      Opening Hours (IST)
                    </h3>
                    <p className="mt-1 text-xs text-[#D4C0A7]">
                      {restaurantStatus
                        ? restaurantStatus.isOpen
                          ? `Currently Open · ${restaurantStatus.reason}`
                          : restaurantStatus.nextOpeningLabel
                            ? `Currently Closed · Next Opening: ${restaurantStatus.nextOpeningLabel}`
                            : 'Currently Closed'
                        : 'Dehradun daily dining hours'}
                    </p>
                  </div>
                  <Clock className="w-5 h-5 text-[#E26A2C] shrink-0 mt-1" aria-hidden="true" />
                </div>

                <dl className="mt-6 divide-y divide-[#3E2A1E]">
                  {orderedDays.map((row) => (
                    <div
                      key={row.dayOfWeek}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4 text-sm"
                    >
                      <dt className="text-[#E6D8C6]">{row.dayName}</dt>
                      <dd
                        className={`font-semibold tabular-nums text-right ${
                          row.isOpen ? 'text-[#FAF5EE]' : 'text-[#E26A2C]'
                        }`}
                      >
                        {row.isOpen
                          ? `${formatTime12hClient(row.openTime)} – ${formatTime12hClient(row.closeTime)}`
                          : 'Closed'}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>

          {/* Right Column: Live Table Order Status Tracker */}
          <div className="lg:col-span-6 bg-white/85 border border-[#E6D8C6] rounded-xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#1C120C]">
                Track Your Table Order
              </h3>
              <p className="mt-2 text-sm text-[#594132]">
                Check live payment verification and kitchen preparation status using your SAAM CAFE order number and mobile number.
              </p>

              <form onSubmit={handleTrack} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="track-order-number"
                    className="block text-xs font-semibold text-[#2B1C14] mb-1.5"
                  >
                    Order Number
                  </label>
                  <input
                    id="track-order-number"
                    type="text"
                    required
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="e.g. SAAM-20261128-A1B2"
                    className="w-full px-4 py-3 text-sm bg-[#FAF5EE] text-[#1C120C] placeholder:text-[#594132]/60 border border-[#E6D8C6] rounded-lg focus:outline-none focus:border-[#D45719] font-mono uppercase"
                  />
                </div>

                <div>
                  <label
                    htmlFor="track-phone"
                    className="block text-xs font-semibold text-[#2B1C14] mb-1.5"
                  >
                    Mobile Number (or Last 4 Digits)
                  </label>
                  <input
                    id="track-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="w-full px-4 py-3 text-sm bg-[#FAF5EE] text-[#1C120C] placeholder:text-[#594132]/60 border border-[#E6D8C6] rounded-lg focus:outline-none focus:border-[#D45719] tabular-nums"
                  />
                </div>

                <button
                  type="submit"
                  disabled={searching}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#FAF5EE] bg-[#1C120C] hover:bg-[#2B1C14] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>{searching ? 'Checking Status...' : 'Check Order Status'}</span>
                </button>
              </form>

              {error && (
                <div
                  role="alert"
                  className="mt-5 p-4 bg-[#FFF5F5] border border-[#9B2226]/30 rounded-lg flex items-start gap-2.5 text-sm text-[#9B2226]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {tracked && (
                <div className="mt-6 p-5 bg-[#FAF5EE] border border-[#E6D8C6] rounded-xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6D8C6]">
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#594132]">
                        {tracked.orderNumber}
                      </p>
                      <p className="font-display text-lg font-semibold text-[#1C120C]">
                        Table {tracked.tableNumber} · {tracked.customerName}
                      </p>
                    </div>
                    <span className="font-sans text-lg font-bold text-[#D45719] tabular-nums">
                      ₹{tracked.totalAmountInr}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-[#594132]">Kitchen Status</p>
                      <p className="mt-0.5 font-semibold text-[#1C120C]">
                        {ORDER_STATUS_LABELS[tracked.orderStatus] || tracked.orderStatus}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#594132]">Payment Status</p>
                      <p className="mt-0.5 font-semibold text-[#2D6A4F] inline-flex items-center gap-1">
                        {tracked.paymentStatus === 'paid' && (
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {PAYMENT_STATUS_LABELS[tracked.paymentStatus] || tracked.paymentStatus}
                        </span>
                      </p>
                    </div>
                  </div>

                  {tracked.transactionId && (
                    <p className="text-xs text-[#594132] font-mono">
                      Transaction ID: {tracked.transactionId}
                    </p>
                  )}

                  <ul className="pt-3 border-t border-[#E6D8C6] space-y-1.5 text-xs text-[#2B1C14]">
                    {tracked.items.map((line, idx) => (
                      <li key={idx} className="flex justify-between gap-3">
                        <span>
                          {line.quantity} × {line.itemNameSnapshot}
                        </span>
                        <span className="tabular-nums font-medium">₹{line.lineTotalInr}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="mt-6 pt-5 border-t border-[#E6D8C6] text-xs text-[#594132]">
              Need assistance at your table? Speak directly with our floor staff or call{' '}
              <span className="font-semibold text-[#1C120C] tabular-nums">
                {RESTAURANT_CONFIG.phoneDisplay}
              </span>
              .
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
