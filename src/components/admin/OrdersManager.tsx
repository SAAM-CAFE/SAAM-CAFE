import { useState, useEffect, useCallback } from 'react';
import {
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  CreditCard,
  AlertCircle,
} from 'lucide-react';
import type { AdminOrder } from '../../types/restaurant';
import { RESTAURANT_CONFIG } from '../../config/restaurantConfig';
import { apiRequest } from '../../lib/api';

interface OrdersManagerProps {
  onDataChanged: () => void;
}

const STATUS_TABS = [
  { id: 'all', label: 'All Orders' },
  { id: 'pending_payment', label: 'Pending Payment' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'ready', label: 'Ready' },
  { id: 'served', label: 'Served' },
  { id: 'cancelled', label: 'Cancelled' },
];

function getTodayIstString(): string {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

function formatIstDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function OrdersManager({ onDataChanged }: OrdersManagerProps) {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [tableFilter, setTableFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>(getTodayIstString());
  const [busyId, setBusyId] = useState<number | null>(null);

  // Inline cancel & refund dialog state
  const [cancelTarget, setCancelTarget] = useState<AdminOrder | null>(null);
  const [cancelReason, setCancelReason] = useState('Item unavailable / guest requested cancellation');
  const [initiateRefund, setInitiateRefund] = useState(true);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (dateFilter) params.set('date', dateFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (tableFilter !== 'all') params.set('table', tableFilter);
      const data = await apiRequest<{ orders: AdminOrder[] }>(
        `/api/admin/orders?${params.toString()}`,
        { requireAuth: true }
      );
      setOrders(data.orders);
    } catch (err: any) {
      setError(err.message || 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [dateFilter, statusFilter, tableFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleStatusChange = async (
    orderId: number,
    nextStatus: 'confirmed' | 'preparing' | 'ready' | 'served'
  ) => {
    setBusyId(orderId);
    setError(null);
    try {
      await apiRequest(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        requireAuth: true,
        body: { orderStatus: nextStatus },
      });
      await loadOrders();
      onDataChanged();
    } catch (err: any) {
      setError(err.message || 'Could not update order status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkCounterPaid = async (orderId: number) => {
    setBusyId(orderId);
    setError(null);
    try {
      await apiRequest(`/api/admin/orders/${orderId}/mark-counter-paid`, {
        method: 'POST',
        requireAuth: true,
      });
      await loadOrders();
      onDataChanged();
    } catch (err: any) {
      setError(err.message || 'Could not confirm counter payment.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setBusyId(cancelTarget.id);
    setError(null);
    try {
      await apiRequest(`/api/admin/orders/${cancelTarget.id}/cancel`, {
        method: 'POST',
        requireAuth: true,
        body: {
          reason: cancelReason.trim() || 'Cancelled by restaurant',
          initiateRefund,
        },
      });
      setCancelTarget(null);
      await loadOrders();
      onDataChanged();
    } catch (err: any) {
      setError(err.message || 'Failed to cancel / refund order.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="bg-white border border-[#E6D8C6] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label htmlFor="orders-date" className="block text-[11px] font-semibold text-[#594132] mb-1">
                Date (IST)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="orders-date"
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="px-3 py-2 text-xs font-medium bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg tabular-nums"
                />
                {dateFilter && (
                  <button
                    type="button"
                    onClick={() => setDateFilter('')}
                    className="text-xs font-medium text-[#594132] hover:text-[#1C120C] underline cursor-pointer"
                  >
                    All dates
                  </button>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="orders-table" className="block text-[11px] font-semibold text-[#594132] mb-1">
                Table
              </label>
              <select
                id="orders-table"
                value={tableFilter}
                onChange={(e) => setTableFilter(e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg"
              >
                <option value="all">All Tables (1–10)</option>
                {RESTAURANT_CONFIG.tableNumbers.map((num) => (
                  <option key={num} value={num}>
                    Table {num}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={loadOrders}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1C120C] bg-[#F3EADF] hover:bg-[#E6D8C6] rounded-lg transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Orders</span>
          </button>
        </div>

        {/* Status Filter Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#1C120C] text-[#FAF5EE]'
                  : 'bg-[#FAF5EE] text-[#594132] hover:text-[#1C120C]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 bg-[#FFF5F5] border border-[#9B2226]/35 rounded-xl flex items-start gap-2.5 text-sm text-[#9B2226]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Cancel & Refund Modal */}
      {cancelTarget && (
        <div className="bg-[#FFF8EB] border border-[#D45719] rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#1C120C]">
                Cancel Order {cancelTarget.orderNumber} (Table {cancelTarget.tableNumber})
              </h3>
              <p className="text-xs text-[#594132] mt-1">
                {cancelTarget.paymentStatus === 'paid' &&
                cancelTarget.payment?.provider === 'razorpay'
                  ? `This order was paid via Razorpay (₹${cancelTarget.totalAmountInr}). Initiating a refund calls the Razorpay Refund API directly.`
                  : 'This will mark the order as cancelled.'}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1C120C] mb-1.5">
              Cancellation Reason
            </label>
            <input
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-[#E6D8C6] rounded-lg"
            />
          </div>

          {cancelTarget.paymentStatus === 'paid' &&
            cancelTarget.payment?.provider === 'razorpay' && (
              <label className="flex items-center gap-2.5 text-xs font-medium text-[#1C120C]">
                <input
                  type="checkbox"
                  checked={initiateRefund}
                  onChange={(e) => setInitiateRefund(e.target.checked)}
                  className="accent-[#D45719]"
                />
                <span>
                  Issue full ₹{cancelTarget.totalAmountInr} refund via Razorpay Gateway (Payment{' '}
                  {cancelTarget.payment.providerPaymentId})
                </span>
              </label>
            )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busyId === cancelTarget.id}
              onClick={handleConfirmCancel}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#9B2226] hover:bg-[#7D1A1D] rounded-lg cursor-pointer"
            >
              {busyId === cancelTarget.id ? 'Processing...' : 'Confirm Cancellation'}
            </button>
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="px-4 py-2 text-xs font-semibold text-[#1C120C] bg-white border border-[#E6D8C6] rounded-lg cursor-pointer"
            >
              Keep Order
            </button>
          </div>
        </div>
      )}

      {/* Orders List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-36 bg-white border border-[#E6D8C6] rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white border border-[#E6D8C6] rounded-xl p-10 text-center">
          <p className="font-display text-lg font-semibold text-[#1C120C]">
            No orders found for this filter
          </p>
          <p className="text-sm text-[#594132] mt-1">
            New customer table orders will appear here with Table 1–10 assignments and verified payment statuses.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isPaid = order.paymentStatus === 'paid';
            const isCancelled = order.orderStatus === 'cancelled';
            const lockedUnpaidOnline = order.totalAmountInr > 100 && !isPaid;

            return (
              <article
                key={order.id}
                className="bg-white border border-[#E6D8C6] rounded-xl p-5 sm:p-6 space-y-4"
              >
                {/* Header Row */}
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E6D8C6]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#594132]">
                      <span className="font-mono font-semibold text-[#1C120C]">
                        {order.orderNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold text-[#D45719]">
                        Table {order.tableNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatIstDateTime(order.createdAt)}</span>
                    </div>
                    <h3 className="mt-1 font-display text-lg font-semibold text-[#1C120C]">
                      {order.customerName}{' '}
                      <span className="font-sans text-sm font-normal text-[#594132] tabular-nums">
                        ({order.customerPhone})
                      </span>
                    </h3>
                  </div>

                  <div className="text-right">
                    <p className="font-sans text-xl font-bold text-[#1C120C] tabular-nums">
                      ₹{order.totalAmountInr}
                    </p>
                    <p className="text-xs text-[#594132] tabular-nums">
                      {order.totalQuantity} {order.totalQuantity === 1 ? 'item' : 'items'} ·{' '}
                      {order.paymentMethod === 'razorpay_upi' ? 'Razorpay UPI' : 'Pay at Counter'}
                    </p>
                  </div>
                </div>

                {/* Items & Payment Metadata */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-7">
                    <p className="text-xs font-semibold text-[#594132] mb-2">Ordered Dishes</p>
                    <ul className="space-y-1.5 text-sm text-[#2B1C14]">
                      {order.items.map((line, i) => (
                        <li key={i} className="flex justify-between gap-4">
                          <span>
                            <strong className="tabular-nums">{line.quantity}×</strong>{' '}
                            {line.itemNameSnapshot}
                          </span>
                          <span className="tabular-nums text-[#594132]">₹{line.lineTotalInr}</span>
                        </li>
                      ))}
                    </ul>
                    {order.specialNotes && (
                      <p className="mt-3 text-xs text-[#594132] bg-[#FAF5EE] p-2.5 rounded-lg">
                        Kitchen Note: {order.specialNotes}
                      </p>
                    )}
                  </div>

                  <div className="lg:col-span-5 bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#594132]">Payment Status</span>
                      <span
                        className={`font-semibold inline-flex items-center gap-1 ${
                          order.paymentStatus === 'paid'
                            ? 'text-[#2D6A4F]'
                            : order.paymentStatus === 'refunded'
                              ? 'text-[#594132]'
                              : 'text-[#B3430D]'
                        }`}
                      >
                        {order.paymentStatus === 'paid' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : order.paymentStatus === 'refunded' ? (
                          <XCircle className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        <span>{order.paymentStatus.replace('_', ' ')}</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#594132]">Order Status</span>
                      <span className="font-semibold text-[#1C120C] capitalize">
                        {order.orderStatus.replace('_', ' ')}
                      </span>
                    </div>

                    {order.payment?.providerPaymentId && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#594132]">Transaction ID</span>
                        <span className="font-mono text-[11px] font-semibold text-[#1C120C] truncate max-w-[180px]">
                          {order.payment.providerPaymentId}
                        </span>
                      </div>
                    )}

                    {order.paidAt && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#594132]">Paid At</span>
                        <span className="tabular-nums text-[#1C120C]">
                          {formatIstDateTime(order.paidAt)}
                        </span>
                      </div>
                    )}

                    {order.payment?.providerRefundId && (
                      <div className="flex items-center justify-between gap-2 text-[#9B2226]">
                        <span>Refund ID</span>
                        <span className="font-mono text-[11px] font-semibold">
                          {order.payment.providerRefundId}
                        </span>
                      </div>
                    )}

                    {order.cancellationReason && (
                      <p className="pt-2 border-t border-[#E6D8C6] text-[#9B2226]">
                        Cancelled: {order.cancellationReason}
                      </p>
                    )}
                  </div>
                </div>

                {/* Action Bar */}
                {!isCancelled && (
                  <div className="pt-3 border-t border-[#E6D8C6] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {lockedUnpaidOnline ? (
                        <span className="text-xs font-medium text-[#B3430D]">
                          Awaiting verified Razorpay UPI payment before kitchen confirmation.
                        </span>
                      ) : (
                        <>
                          {(['confirmed', 'preparing', 'ready', 'served'] as const).map(
                            (st) => {
                              const current = order.orderStatus === st;
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  disabled={current || busyId === order.id}
                                  onClick={() => handleStatusChange(order.id, st)}
                                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors capitalize cursor-pointer ${
                                    current
                                      ? 'bg-[#1C120C] text-[#FAF5EE] cursor-default'
                                      : 'bg-[#F3EADF] text-[#1C120C] hover:bg-[#D45719] hover:text-[#FAF5EE]'
                                  }`}
                                >
                                  {st}
                                </button>
                              );
                            }
                          )}
                        </>
                      )}

                      {order.paymentMethod === 'pay_at_counter' &&
                        order.totalAmountInr <= 100 &&
                        !isPaid && (
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => handleMarkCounterPaid(order.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2D6A4F] hover:bg-[#22543D] rounded-lg cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>Mark Counter Paid</span>
                          </button>
                        )}
                    </div>

                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => {
                        setCancelTarget(order);
                        setInitiateRefund(
                          order.paymentStatus === 'paid' &&
                            order.payment?.provider === 'razorpay'
                        );
                      }}
                      className="px-3.5 py-1.5 text-xs font-semibold text-[#9B2226] bg-[#FFF5F5] hover:bg-[#9B2226] hover:text-white border border-[#9B2226]/30 rounded-lg transition-colors cursor-pointer"
                    >
                      {order.paymentStatus === 'paid' &&
                      order.payment?.provider === 'razorpay'
                        ? 'Cancel & Refund'
                        : 'Cancel Order'}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
