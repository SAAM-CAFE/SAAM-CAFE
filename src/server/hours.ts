export interface OperatingHourRow {
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
  dayName: string;
  isOpen: boolean;
  openTime: string; // HH:mm
  closeTime: string; // HH:mm
}

export interface RestaurantStatusResult {
  isOpen: boolean;
  manualStatus: 'auto' | 'force_open' | 'force_closed';
  reason: string;
  closedNotice: string;
  nextOpeningLabel: string | null;
  todayLabel: string;
  istNowFormatted: string;
  smallOrderPaymentMode: 'online_only' | 'upi_or_counter';
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Returns current time components in Asia/Kolkata (IST, UTC+5:30).
 */
export function getIstNow(now: Date = new Date()): {
  dayOfWeek: number;
  minutesSinceMidnight: number;
  dateStr: string;
  formattedTime: string;
} {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istDate = new Date(now.getTime() + istOffsetMs);
  const dayOfWeek = istDate.getUTCDay();
  const hours = istDate.getUTCHours();
  const minutes = istDate.getUTCMinutes();
  const yyyy = istDate.getUTCFullYear();
  const mm = String(istDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(istDate.getUTCDate()).padStart(2, '0');
  const hhmm = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;

  return {
    dayOfWeek,
    minutesSinceMidnight: hours * 60 + minutes,
    dateStr: `${yyyy}-${mm}-${dd}`,
    formattedTime: formatTime12h(hhmm),
  };
}

/**
 * Computes UTC Date range corresponding to a calendar date YYYY-MM-DD in IST.
 */
export function getIstDateRangeUtc(dateStr: string): { startUtc: Date; endUtc: Date } {
  const startUtc = new Date(`${dateStr}T00:00:00.000+05:30`);
  const endUtc = new Date(`${dateStr}T23:59:59.999+05:30`);
  return { startUtc, endUtc };
}

export function computeRestaurantStatus(
  hoursRows: OperatingHourRow[],
  settings: {
    manualStatus: string;
    closedNotice: string;
    smallOrderPaymentMode: string;
  },
  now: Date = new Date()
): RestaurantStatusResult {
  const ist = getIstNow(now);
  const byDay = new Map<number, OperatingHourRow>();
  for (const row of hoursRows) {
    byDay.set(row.dayOfWeek, row);
  }

  const today = byDay.get(ist.dayOfWeek);
  const todayLabel = today
    ? today.isOpen
      ? `${today.dayName}: ${formatTime12h(today.openTime)} – ${formatTime12h(today.closeTime)}`
      : `${today.dayName}: Closed`
    : 'Schedule unavailable';

  const manualStatus =
    settings.manualStatus === 'force_open' || settings.manualStatus === 'force_closed'
      ? settings.manualStatus
      : 'auto';

  const smallOrderPaymentMode =
    settings.smallOrderPaymentMode === 'online_only' ? 'online_only' : 'upi_or_counter';

  // Helper to find next scheduled opening
  const findNextOpening = (): string | null => {
    if (today && today.isOpen && ist.minutesSinceMidnight < toMinutes(today.openTime)) {
      return `Today at ${formatTime12h(today.openTime)}`;
    }
    for (let offset = 1; offset <= 7; offset++) {
      const targetDay = (ist.dayOfWeek + offset) % 7;
      const row = byDay.get(targetDay);
      if (row && row.isOpen) {
        const dayWord = offset === 1 ? 'Tomorrow' : row.dayName;
        return `${dayWord} at ${formatTime12h(row.openTime)}`;
      }
    }
    return null;
  };

  if (manualStatus === 'force_open') {
    return {
      isOpen: true,
      manualStatus,
      reason: 'Open now (Admin override active)',
      closedNotice: settings.closedNotice,
      nextOpeningLabel: null,
      todayLabel,
      istNowFormatted: `${ist.formattedTime} IST`,
      smallOrderPaymentMode,
    };
  }

  if (manualStatus === 'force_closed') {
    return {
      isOpen: false,
      manualStatus,
      reason: 'Temporarily closed by restaurant management',
      closedNotice: settings.closedNotice,
      nextOpeningLabel: findNextOpening(),
      todayLabel,
      istNowFormatted: `${ist.formattedTime} IST`,
      smallOrderPaymentMode,
    };
  }

  // Automatic schedule evaluation
  if (!today || !today.isOpen) {
    return {
      isOpen: false,
      manualStatus,
      reason: 'Closed today per weekly schedule',
      closedNotice: settings.closedNotice,
      nextOpeningLabel: findNextOpening(),
      todayLabel,
      istNowFormatted: `${ist.formattedTime} IST`,
      smallOrderPaymentMode,
    };
  }

  const openMin = toMinutes(today.openTime);
  const closeMin = toMinutes(today.closeTime);
  const withinWindow =
    closeMin > openMin
      ? ist.minutesSinceMidnight >= openMin && ist.minutesSinceMidnight < closeMin
      : ist.minutesSinceMidnight >= openMin || ist.minutesSinceMidnight < closeMin;

  if (withinWindow) {
    return {
      isOpen: true,
      manualStatus,
      reason: `Open until ${formatTime12h(today.closeTime)} IST`,
      closedNotice: settings.closedNotice,
      nextOpeningLabel: null,
      todayLabel,
      istNowFormatted: `${ist.formattedTime} IST`,
      smallOrderPaymentMode,
    };
  }

  return {
    isOpen: false,
    manualStatus,
    reason: `Outside operating hours (${formatTime12h(today.openTime)} – ${formatTime12h(today.closeTime)} IST)`,
    closedNotice: settings.closedNotice,
    nextOpeningLabel: findNextOpening(),
    todayLabel,
    istNowFormatted: `${ist.formattedTime} IST`,
    smallOrderPaymentMode,
  };
}
