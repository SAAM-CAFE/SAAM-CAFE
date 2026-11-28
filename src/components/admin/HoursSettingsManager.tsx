import { useState, useEffect, useCallback } from 'react';
import { Save, CheckCircle2, AlertCircle, ShieldCheck, Clock } from 'lucide-react';
import type { OperatingHour, RestaurantStatus } from '../../types/restaurant';
import { apiRequest } from '../../lib/api';

interface GatewayStatus {
  provider: string;
  keysConfigured: boolean;
  webhookSecretConfigured: boolean;
  keyIdPrefix: string | null;
  webhookPath: string;
}

interface HoursSettingsManagerProps {
  gatewayStatus: GatewayStatus | null;
  onDataChanged: () => void;
}

export function HoursSettingsManager({
  gatewayStatus,
  onDataChanged,
}: HoursSettingsManagerProps) {
  const [days, setDays] = useState<OperatingHour[]>([]);
  const [manualStatus, setManualStatus] = useState<'auto' | 'force_open' | 'force_closed'>(
    'auto'
  );
  const [closedNotice, setClosedNotice] = useState('');
  const [smallOrderPaymentMode, setSmallOrderPaymentMode] = useState<
    'online_only' | 'upi_or_counter'
  >('upi_or_counter');
  const [liveStatus, setLiveStatus] = useState<RestaurantStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{
        operatingHours: OperatingHour[];
        settings: {
          manualStatus: 'auto' | 'force_open' | 'force_closed';
          closedNotice: string;
          smallOrderPaymentMode: 'online_only' | 'upi_or_counter';
        };
        status: RestaurantStatus;
      }>('/api/admin/hours', { requireAuth: true });

      // Order Monday -> Sunday for easy editing
      const sorted = [...data.operatingHours].sort((a, b) => {
        const m = (d: number) => (d === 0 ? 7 : d);
        return m(a.dayOfWeek) - m(b.dayOfWeek);
      });

      setDays(sorted);
      setManualStatus(data.settings.manualStatus);
      setClosedNotice(data.settings.closedNotice);
      setSmallOrderPaymentMode(data.settings.smallOrderPaymentMode);
      setLiveStatus(data.status);
    } catch (err: any) {
      setError(err.message || 'Failed to load restaurant settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const updateDay = (
    dayOfWeek: number,
    patch: Partial<Pick<OperatingHour, 'isOpen' | 'openTime' | 'closeTime'>>
  ) => {
    setDays((prev) =>
      prev.map((d) => (d.dayOfWeek === dayOfWeek ? { ...d, ...patch } : d))
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const res = await apiRequest<{ status: RestaurantStatus }>('/api/admin/hours', {
        method: 'PUT',
        requireAuth: true,
        body: {
          manualStatus,
          closedNotice: closedNotice.trim(),
          smallOrderPaymentMode,
          days: days.map((d) => ({
            dayOfWeek: d.dayOfWeek,
            isOpen: d.isOpen,
            openTime: d.openTime,
            closeTime: d.closeTime,
          })),
        },
      });
      setLiveStatus(res.status);
      setSavedMsg('Operating hours & restaurant settings saved.');
      onDataChanged();
    } catch (err: any) {
      setError(err.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-64 bg-white border border-[#E6D8C6] rounded-xl animate-pulse" />;
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Live Status Summary */}
      {liveStatus && (
        <div
          className={`rounded-xl p-5 border flex flex-wrap items-center justify-between gap-4 ${
            liveStatus.isOpen
              ? 'bg-[#EEF7F2] border-[#2D6A4F]/40 text-[#1C120C]'
              : 'bg-[#FFF5F5] border-[#9B2226]/35 text-[#1C120C]'
          }`}
        >
          <div className="flex items-start gap-3">
            <Clock
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                liveStatus.isOpen ? 'text-[#2D6A4F]' : 'text-[#9B2226]'
              }`}
            />
            <div>
              <p className="font-display text-lg font-semibold">
                Storefront Status: {liveStatus.isOpen ? 'OPEN FOR ORDERS' : 'CLOSED'}
              </p>
              <p className="text-xs text-[#594132] mt-0.5">
                {liveStatus.reason} · Current Dehradun Time: {liveStatus.istNowFormatted}
                {liveStatus.nextOpeningLabel && ` · Next Opening: ${liveStatus.nextOpeningLabel}`}
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#FAF5EE] bg-[#D45719] hover:bg-[#B3430D] disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save All Settings'}</span>
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-4 bg-[#FFF5F5] border border-[#9B2226]/35 rounded-xl flex items-start gap-2.5 text-sm text-[#9B2226]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {savedMsg && (
        <div className="p-4 bg-[#EEF7F2] border border-[#2D6A4F]/35 rounded-xl flex items-center gap-2.5 text-sm text-[#2D6A4F] font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Manual Override & Small Order Payment Policy */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E6D8C6] rounded-xl p-5 space-y-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#1C120C]">
              Manual Open / Close Override
            </h3>
            <p className="text-xs text-[#594132] mt-1">
              Follow your weekly hours automatically, mark SAAM CAFE temporarily closed, or override closed hours.
            </p>
          </div>

          <div className="space-y-2">
            {(
              [
                {
                  id: 'auto',
                  title: 'Follow Weekly Schedule (Automatic)',
                  desc: 'Opens and closes automatically based on Dehradun IST timings below.',
                },
                {
                  id: 'force_open',
                  title: 'Force Open (Admin Override)',
                  desc: 'Accept orders immediately even outside scheduled closing hours.',
                },
                {
                  id: 'force_closed',
                  title: 'Temporarily Closed',
                  desc: 'Displays Restaurant Closed message and blocks all new customer orders.',
                },
              ] as const
            ).map((opt) => (
              <label
                key={opt.id}
                className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer ${
                  manualStatus === opt.id
                    ? 'bg-[#FAF5EE] border-[#D45719]'
                    : 'bg-white border-[#E6D8C6]'
                }`}
              >
                <input
                  type="radio"
                  name="manualStatus"
                  checked={manualStatus === opt.id}
                  onChange={() => setManualStatus(opt.id)}
                  className="mt-1 accent-[#D45719]"
                />
                <div className="text-xs">
                  <p className="font-semibold text-[#1C120C]">{opt.title}</p>
                  <p className="text-[#594132] mt-0.5">{opt.desc}</p>
                </div>
              </label>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1C120C] mb-1.5">
              Closed Banner Message
            </label>
            <textarea
              rows={2}
              value={closedNotice}
              onChange={(e) => setClosedNotice(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg resize-none"
            />
          </div>
        </div>

        <div className="space-y-6">
          {/* Payment Policy for Orders <= ₹100 */}
          <div className="bg-white border border-[#E6D8C6] rounded-xl p-5 space-y-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#1C120C]">
                Payment Policy (Orders ≤ ₹100)
              </h3>
              <p className="text-xs text-[#594132] mt-1">
                Orders above ₹100 strictly require verified Razorpay UPI online payment. Configure allowed payment methods for small orders of ₹100 or less:
              </p>
            </div>

            <div className="space-y-2">
              <label
                className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer ${
                  smallOrderPaymentMode === 'upi_or_counter'
                    ? 'bg-[#FAF5EE] border-[#D45719]'
                    : 'bg-white border-[#E6D8C6]'
                }`}
              >
                <input
                  type="radio"
                  name="smallOrderMode"
                  checked={smallOrderPaymentMode === 'upi_or_counter'}
                  onChange={() => setSmallOrderPaymentMode('upi_or_counter')}
                  className="mt-1 accent-[#D45719]"
                />
                <div className="text-xs">
                  <p className="font-semibold text-[#1C120C]">
                    Allow Razorpay UPI or Pay at Counter (Orders ≤ ₹100)
                  </p>
                  <p className="text-[#594132] mt-0.5">
                    Counter orders stay Pending Payment until admin confirms receipt.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer ${
                  smallOrderPaymentMode === 'online_only'
                    ? 'bg-[#FAF5EE] border-[#D45719]'
                    : 'bg-white border-[#E6D8C6]'
                }`}
              >
                <input
                  type="radio"
                  name="smallOrderMode"
                  checked={smallOrderPaymentMode === 'online_only'}
                  onChange={() => setSmallOrderPaymentMode('online_only')}
                  className="mt-1 accent-[#D45719]"
                />
                <div className="text-xs">
                  <p className="font-semibold text-[#1C120C]">
                    Online UPI Only for All Orders
                  </p>
                  <p className="text-[#594132] mt-0.5">
                    Requires verified Razorpay UPI checkout even for ₹100 or less.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Razorpay Server Credentials Checklist */}
          <div className="bg-[#1C120C] text-[#FAF5EE] rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#E26A2C]" />
              <h3 className="font-display text-base font-semibold">
                Razorpay UPI Gateway Status
              </h3>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between gap-3">
                <span className="text-[#D4C0A7]">API Keys (RAZORPAY_KEY_ID &amp; SECRET)</span>
                <span
                  className={`font-semibold ${
                    gatewayStatus?.keysConfigured ? 'text-[#6EE7B7]' : 'text-[#F5B08C]'
                  }`}
                >
                  {gatewayStatus?.keysConfigured ? 'Configured' : 'Missing in Secrets'}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#D4C0A7]">Webhook Secret (RAZORPAY_WEBHOOK_SECRET)</span>
                <span
                  className={`font-semibold ${
                    gatewayStatus?.webhookSecretConfigured ? 'text-[#6EE7B7]' : 'text-[#F5B08C]'
                  }`}
                >
                  {gatewayStatus?.webhookSecretConfigured ? 'Configured' : 'Missing in Secrets'}
                </span>
              </div>
              <div className="pt-2 border-t border-[#3E2A1E] text-[#D4C0A7]">
                Webhook Endpoint:{' '}
                <code className="font-mono text-[#FAF5EE]">
                  {typeof window !== 'undefined' ? window.location.origin : ''}
                  {gatewayStatus?.webhookPath || '/api/webhooks/razorpay'}
                </code>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 7-Day Schedule Editor */}
      <div className="bg-white border border-[#E6D8C6] rounded-xl p-5 space-y-4">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#1C120C]">
            Weekly Operating Hours (IST)
          </h3>
          <p className="text-xs text-[#594132] mt-0.5">
            Select open days and customize opening and closing times for each day of the week.
          </p>
        </div>

        <div className="divide-y divide-[#F3EADF]">
          {days.map((day) => (
            <div
              key={day.dayOfWeek}
              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <label className="inline-flex items-center gap-3 min-w-[150px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={day.isOpen}
                  onChange={(e) => updateDay(day.dayOfWeek, { isOpen: e.target.checked })}
                  className="w-4 h-4 accent-[#D45719]"
                />
                <span className="font-semibold text-sm text-[#1C120C]">{day.dayName}</span>
                {!day.isOpen && (
                  <span className="text-xs font-medium text-[#9B2226]">Closed</span>
                )}
              </label>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#594132]">Opens</span>
                  <input
                    type="time"
                    disabled={!day.isOpen}
                    value={day.openTime}
                    onChange={(e) => updateDay(day.dayOfWeek, { openTime: e.target.value })}
                    className="px-3 py-1.5 text-sm bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg disabled:opacity-40 tabular-nums"
                  />
                </div>
                <span className="text-xs text-[#594132]">to</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#594132]">Closes</span>
                  <input
                    type="time"
                    disabled={!day.isOpen}
                    value={day.closeTime}
                    onChange={(e) => updateDay(day.dayOfWeek, { closeTime: e.target.value })}
                    className="px-3 py-1.5 text-sm bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg disabled:opacity-40 tabular-nums"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </form>
  );
}
