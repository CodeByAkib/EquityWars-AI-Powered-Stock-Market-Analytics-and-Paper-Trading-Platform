export interface MarketSessionStatus {
  market: string;
  region: 'IN';
  isOpen: boolean;
  label: string;
  detail: string;
  hoursLabel: string;
}

// Major fixed/observed NSE & BSE holidays (YYYY-MM-DD in exchange local date)
const INDIA_HOLIDAYS_2026 = new Set([
  '2026-01-26', // Republic Day
  '2026-03-03', // Holi
  '2026-03-26', // Ram Navami
  '2026-03-31', // Mahavir Jayanti
  '2026-04-03', // Good Friday
  '2026-04-14', // Ambedkar Jayanti
  '2026-05-01', // Maharashtra Day
  '2026-08-15', // Independence Day
  '2026-10-02', // Gandhi Jayanti
  '2026-10-20', // Dussehra
  '2026-11-10', // Diwali Balipratipada
  '2026-11-24', // Guru Nanak Jayanti
  '2026-12-25', // Christmas
]);

function getLocalClock(timeZone: string) {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const dateStr = `${map.year}-${map.month}-${map.day}`;
  const weekday = map.weekday || 'Mon';
  const hour = Number(map.hour ?? 0);
  const minute = Number(map.minute ?? 0);
  return { dateStr, weekday, minutesOfDay: hour * 60 + minute };
}

export function getMarketStatuses(): { india: MarketSessionStatus } {
  const india = getLocalClock('Asia/Kolkata');
  const inWeekend = india.weekday === 'Sat' || india.weekday === 'Sun';
  const inHoliday = INDIA_HOLIDAYS_2026.has(india.dateStr);
  const inOpen = !inWeekend && !inHoliday && india.minutesOfDay >= 555 && india.minutesOfDay < 930;

  const formatDetail = (open: boolean, weekend: boolean, holiday: boolean) => {
    if (open) return 'Live Trading';
    if (holiday) return 'Market Holiday';
    if (weekend) return 'Weekend Closed';
    return 'After Hours';
  };

  return {
    india: {
      market: 'India (NSE/BSE)',
      region: 'IN',
      isOpen: inOpen,
      label: inOpen ? 'Open' : 'Closed',
      detail: formatDetail(inOpen, inWeekend, inHoliday),
      hoursLabel: '09:15–15:30 IST',
    },
  };
}
