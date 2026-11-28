import { useState, useEffect, useCallback } from 'react';
import { Download, Calendar, TrendingUp, AlertCircle } from 'lucide-react';
import type { DailySalesReport as DailyReportData } from '../../types/restaurant';
import { apiRequest, downloadAdminReport } from '../../lib/api';

function getTodayIstString(): string {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

export function DailySalesReport() {
  const [selectedDate, setSelectedDate] = useState(getTodayIstString());
  const [report, setReport] = useState<DailyReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<'csv' | 'xls' | null>(null);
  const [selectedTable, setSelectedTable] = useState<number>(1);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<DailyReportData>(
        `/api/admin/reports/daily?date=${encodeURIComponent(selectedDate)}`,
        { requireAuth: true }
      );
      setReport(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load daily report.');
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleDownload = async (format: 'csv' | 'xls') => {
    setExporting(format);
    setError(null);
    try {
      await downloadAdminReport(selectedDate, format);
    } catch (err: any) {
      setError(err.message || 'Could not export report.');
    } finally {
      setExporting(null);
    }
  };

  const activeTableBucket = report?.tableWiseHistory.find(
    (t) => t.tableNumber === selectedTable
  );

  return (
    <div className="space-y-6">
      {/* Date Picker & Export Controls */}
      <div className="bg-white border border-[#E6D8C6] rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Calendar className="w-4 h-4 text-[#D45719] shrink-0" />
          <div>
            <label htmlFor="report-date" className="block text-[11px] font-semibold text-[#594132]">
              Select Report Date (IST)
            </label>
            <input
              id="report-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="mt-0.5 px-3 py-1.5 text-sm font-semibold bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleDownload('csv')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1C120C] bg-[#F3EADF] hover:bg-[#E6D8C6] rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting === 'csv' ? 'Exporting...' : 'Download CSV'}</span>
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleDownload('xls')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#FAF5EE] bg-[#D45719] hover:bg-[#B3430D] rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting === 'xls' ? 'Exporting...' : 'Download Excel (.xls)'}</span>
          </button>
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

      {loading || !report ? (
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-24 bg-white border border-[#E6D8C6] rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : (
        <>
          {/* 6 Summary KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="bg-white border border-[#E6D8C6] rounded-xl p-4">
              <p className="text-xs text-[#594132]">Total Orders</p>
              <p className="mt-2 font-sans text-2xl font-bold text-[#1C120C] tabular-nums">
                {report.summary.totalOrders}
              </p>
            </div>
            <div className="bg-white border border-[#E6D8C6] rounded-xl p-4">
              <p className="text-xs text-[#594132]">Successful Payments</p>
              <p className="mt-2 font-sans text-2xl font-bold text-[#2D6A4F] tabular-nums">
                {report.summary.successfulPayments}
              </p>
            </div>
            <div className="bg-[#1C120C] text-[#FAF5EE] rounded-xl p-4">
              <p className="text-xs text-[#D4C0A7]">Paid Revenue</p>
              <p className="mt-2 font-sans text-2xl font-bold text-[#E26A2C] tabular-nums">
                ₹{report.summary.totalRevenueInr.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-[#E6D8C6] rounded-xl p-4">
              <p className="text-xs text-[#594132]">Pending Payment</p>
              <p className="mt-2 font-sans text-2xl font-bold text-[#B3430D] tabular-nums">
                {report.summary.pendingPaymentOrders}
              </p>
            </div>
            <div className="bg-white border border-[#E6D8C6] rounded-xl p-4">
              <p className="text-xs text-[#594132]">Cancelled</p>
              <p className="mt-2 font-sans text-2xl font-bold text-[#9B2226] tabular-nums">
                {report.summary.cancelledOrders}
              </p>
            </div>
            <div className="bg-white border border-[#E6D8C6] rounded-xl p-4">
              <p className="text-xs text-[#594132]">Refunded</p>
              <p className="mt-2 font-sans text-2xl font-bold text-[#594132] tabular-nums">
                {report.summary.refundedOrders}
              </p>
            </div>
          </div>

          {/* Best Sellers Highlight + Item-Wise Sales Table */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Best Selling Food Items */}
            <div className="lg:col-span-4 bg-white border border-[#E6D8C6] rounded-xl p-5">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E6D8C6]">
                <TrendingUp className="w-4 h-4 text-[#D45719]" />
                <h3 className="font-display text-base font-semibold text-[#1C120C]">
                  Best-Selling Dishes
                </h3>
              </div>

              {report.bestSellers.length === 0 ? (
                <p className="mt-6 text-sm text-[#594132]">
                  No paid orders recorded on {report.date} yet.
                </p>
              ) : (
                <ol className="mt-4 space-y-3">
                  {report.bestSellers.map((dish, idx) => (
                    <li
                      key={dish.itemName}
                      className="flex items-center justify-between gap-3 pb-3 border-b border-[#F3EADF] last:border-b-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#1C120C] truncate">
                          {idx + 1}. {dish.itemName}
                        </p>
                        <p className="text-xs text-[#594132] tabular-nums">
                          {dish.orderCount} {dish.orderCount === 1 ? 'order' : 'orders'} · ₹
                          {dish.revenueInr.toLocaleString('en-IN')}
                        </p>
                      </div>
                      <span className="font-sans text-sm font-bold text-[#D45719] tabular-nums shrink-0">
                        {dish.totalQuantitySold} sold
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {/* Complete Item-Wise Quantity Sold Table */}
            <div className="lg:col-span-8 bg-white border border-[#E6D8C6] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E6D8C6]">
                <h3 className="font-display text-base font-semibold text-[#1C120C]">
                  Item-Wise Sales Breakdown ({report.date})
                </h3>
                <p className="text-xs text-[#594132] mt-0.5">
                  Calculated strictly from verified paid orders
                </p>
              </div>

              {report.itemBreakdown.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#594132]">
                  No item sales for {report.date}. Select another date or check back after paid orders arrive.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#FAF5EE] border-b border-[#E6D8C6] text-xs font-semibold text-[#594132]">
                      <tr>
                        <th className="py-3 px-4">Food Item</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4 text-right">Qty Sold</th>
                        <th className="py-3 px-4 text-right">Times Ordered</th>
                        <th className="py-3 px-4 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3EADF]">
                      {report.itemBreakdown.map((row) => (
                        <tr key={row.itemName} className="hover:bg-[#FAF5EE]/60">
                          <td className="py-3 px-4 font-medium text-[#1C120C]">
                            {row.itemName}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#594132]">
                            {row.categoryName}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-[#D45719] tabular-nums">
                            {row.totalQuantitySold}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-[#2B1C14]">
                            {row.orderCount}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#1C120C]">
                            ₹{row.revenueInr.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Table-Wise Order History (Table 1 to Table 10) */}
          <div className="bg-white border border-[#E6D8C6] rounded-xl p-5 space-y-5">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#1C120C]">
                Table-Wise Order History (Table 1 – Table 10)
              </h3>
              <p className="text-xs text-[#594132] mt-0.5">
                Tap any table to inspect orders received on {report.date}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2">
              {report.tableWiseHistory.map((table) => {
                const active = selectedTable === table.tableNumber;
                return (
                  <button
                    key={table.tableNumber}
                    type="button"
                    onClick={() => setSelectedTable(table.tableNumber)}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1C120C] text-[#FAF5EE] border-[#1C120C]'
                        : 'bg-[#FAF5EE] text-[#1C120C] border-[#E6D8C6] hover:border-[#D45719]'
                    }`}
                  >
                    <p className="text-xs font-bold">Table {table.tableNumber}</p>
                    <p
                      className={`text-[11px] tabular-nums mt-1 ${
                        active ? 'text-[#E26A2C]' : 'text-[#594132]'
                      }`}
                    >
                      {table.totalOrders} ord · ₹{table.paidRevenueInr}
                    </p>
                  </button>
                );
              })}
            </div>

            {activeTableBucket && (
              <div className="border-t border-[#E6D8C6] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h4 className="font-display text-base font-semibold text-[#1C120C]">
                    Table {activeTableBucket.tableNumber} Orders ({activeTableBucket.totalOrders})
                  </h4>
                  <span className="text-xs font-semibold text-[#2D6A4F] tabular-nums">
                    Paid Revenue: ₹{activeTableBucket.paidRevenueInr.toLocaleString('en-IN')}
                  </span>
                </div>

                {activeTableBucket.orders.length === 0 ? (
                  <p className="text-sm text-[#594132] py-4">
                    No orders placed at Table {activeTableBucket.tableNumber} on {report.date}.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="bg-[#FAF5EE] text-xs font-semibold text-[#594132] border-y border-[#E6D8C6]">
                        <tr>
                          <th className="py-2.5 px-3">Order #</th>
                          <th className="py-2.5 px-3">Customer</th>
                          <th className="py-2.5 px-3 text-right">Qty</th>
                          <th className="py-2.5 px-3 text-right">Amount</th>
                          <th className="py-2.5 px-3">Payment</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3">Transaction ID</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3EADF]">
                        {activeTableBucket.orders.map((ord) => (
                          <tr key={ord.orderNumber}>
                            <td className="py-2.5 px-3 font-mono font-semibold text-[#1C120C]">
                              {ord.orderNumber}
                            </td>
                            <td className="py-2.5 px-3 text-[#2B1C14]">{ord.customerName}</td>
                            <td className="py-2.5 px-3 text-right tabular-nums">
                              {ord.totalQuantity}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                              ₹{ord.totalAmountInr}
                            </td>
                            <td className="py-2.5 px-3 capitalize">
                              {ord.paymentStatus.replace('_', ' ')}
                            </td>
                            <td className="py-2.5 px-3 capitalize">
                              {ord.orderStatus.replace('_', ' ')}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-xs text-[#594132]">
                              {ord.transactionId || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
