export type HolidayRegion = 'all' | 'india' | 'us' | 'global' | 'none';

export interface CalendarHoliday {
  date: string; // YYYY-MM-DD
  name: string;
  region: 'india' | 'us' | 'global';
  kind: 'public' | 'observance';
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function fmt(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

// Nth weekday of a month (month: 1..12, weekday: 0=Sun..6=Sat, n: 1..5 or -1 for last)
function nthWeekday(year: number, month: number, weekday: number, n: number): string {
  if (n > 0) {
    const first = new Date(year, month - 1, 1);
    const offset = (weekday - first.getDay() + 7) % 7;
    const day = 1 + offset + (n - 1) * 7;
    return fmt(year, month, day);
  }
  const last = new Date(year, month, 0);
  const offset = (last.getDay() - weekday + 7) % 7;
  return fmt(year, month, last.getDate() - offset);
}

// Anonymous Gregorian algorithm for Easter Sunday
function getEasterDate(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function addDateOffset(d: Date, days: number): string {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
  return fmt(copy.getFullYear(), copy.getMonth() + 1, copy.getDate());
}

// Major movable lunar/solar festival dates for 2025–2027
const VARIABLE_FESTIVALS: Record<number, CalendarHoliday[]> = {
  2025: [
    { date: '2025-02-26', name: 'Maha Shivratri', region: 'india', kind: 'public' },
    { date: '2025-03-14', name: 'Holi', region: 'india', kind: 'public' },
    { date: '2025-03-31', name: 'Eid al-Fitr', region: 'global', kind: 'public' },
    { date: '2025-04-06', name: 'Rama Navami', region: 'india', kind: 'observance' },
    { date: '2025-06-07', name: 'Eid al-Adha', region: 'global', kind: 'public' },
    { date: '2025-08-09', name: 'Raksha Bandhan', region: 'india', kind: 'observance' },
    { date: '2025-08-16', name: 'Janmashtami', region: 'india', kind: 'observance' },
    { date: '2025-08-27', name: 'Ganesh Chaturthi', region: 'india', kind: 'observance' },
    { date: '2025-10-02', name: 'Dussehra', region: 'india', kind: 'public' },
    { date: '2025-10-20', name: 'Diwali', region: 'india', kind: 'public' },
    { date: '2025-11-05', name: 'Guru Nanak Jayanti', region: 'india', kind: 'public' },
  ],
  2026: [
    { date: '2026-02-15', name: 'Maha Shivratri', region: 'india', kind: 'public' },
    { date: '2026-03-04', name: 'Holi', region: 'india', kind: 'public' },
    { date: '2026-03-20', name: 'Eid al-Fitr', region: 'global', kind: 'public' },
    { date: '2026-03-26', name: 'Rama Navami', region: 'india', kind: 'observance' },
    { date: '2026-05-27', name: 'Eid al-Adha', region: 'global', kind: 'public' },
    { date: '2026-08-28', name: 'Raksha Bandhan', region: 'india', kind: 'observance' },
    { date: '2026-09-04', name: 'Janmashtami', region: 'india', kind: 'observance' },
    { date: '2026-09-14', name: 'Ganesh Chaturthi', region: 'india', kind: 'observance' },
    { date: '2026-10-20', name: 'Dussehra', region: 'india', kind: 'public' },
    { date: '2026-11-08', name: 'Diwali', region: 'india', kind: 'public' },
    { date: '2026-11-24', name: 'Guru Nanak Jayanti', region: 'india', kind: 'public' },
  ],
  2027: [
    { date: '2027-03-06', name: 'Maha Shivratri', region: 'india', kind: 'public' },
    { date: '2027-03-10', name: 'Eid al-Fitr', region: 'global', kind: 'public' },
    { date: '2027-03-22', name: 'Holi', region: 'india', kind: 'public' },
    { date: '2027-04-15', name: 'Rama Navami', region: 'india', kind: 'observance' },
    { date: '2027-05-16', name: 'Eid al-Adha', region: 'global', kind: 'public' },
    { date: '2027-08-17', name: 'Raksha Bandhan', region: 'india', kind: 'observance' },
    { date: '2027-08-25', name: 'Janmashtami', region: 'india', kind: 'observance' },
    { date: '2027-09-04', name: 'Ganesh Chaturthi', region: 'india', kind: 'observance' },
    { date: '2027-10-09', name: 'Dussehra', region: 'india', kind: 'public' },
    { date: '2027-10-29', name: 'Diwali', region: 'india', kind: 'public' },
    { date: '2027-11-14', name: 'Guru Nanak Jayanti', region: 'india', kind: 'public' },
  ],
};

const yearCache = new Map<number, CalendarHoliday[]>();

export function getHolidaysForYear(year: number): CalendarHoliday[] {
  const cached = yearCache.get(year);
  if (cached) return cached;

  const easter = getEasterDate(year);
  const list: CalendarHoliday[] = [
    // Global holidays & observances
    { date: fmt(year, 1, 1), name: "New Year's Day", region: 'global', kind: 'public' },
    { date: fmt(year, 2, 14), name: "Valentine's Day", region: 'global', kind: 'observance' },
    { date: fmt(year, 3, 8), name: "International Women's Day", region: 'global', kind: 'observance' },
    { date: addDateOffset(easter, -2), name: 'Good Friday', region: 'global', kind: 'public' },
    { date: addDateOffset(easter, 0), name: 'Easter Sunday', region: 'global', kind: 'observance' },
    { date: fmt(year, 4, 22), name: 'Earth Day', region: 'global', kind: 'observance' },
    { date: fmt(year, 5, 1), name: 'International Labour Day', region: 'global', kind: 'public' },
    { date: nthWeekday(year, 5, 0, 2), name: "Mother's Day", region: 'global', kind: 'observance' },
    { date: nthWeekday(year, 6, 0, 3), name: "Father's Day", region: 'global', kind: 'observance' },
    { date: fmt(year, 6, 21), name: 'International Yoga Day', region: 'global', kind: 'observance' },
    { date: fmt(year, 10, 31), name: 'Halloween', region: 'global', kind: 'observance' },
    { date: fmt(year, 12, 24), name: 'Christmas Eve', region: 'global', kind: 'observance' },
    { date: fmt(year, 12, 25), name: 'Christmas Day', region: 'global', kind: 'public' },
    { date: fmt(year, 12, 31), name: "New Year's Eve", region: 'global', kind: 'observance' },

    // India fixed national holidays & observances
    { date: fmt(year, 1, 14), name: 'Makar Sankranti', region: 'india', kind: 'observance' },
    { date: fmt(year, 1, 26), name: 'Republic Day', region: 'india', kind: 'public' },
    { date: fmt(year, 8, 15), name: 'Independence Day (India)', region: 'india', kind: 'public' },
    { date: fmt(year, 9, 5), name: "Teachers' Day (India)", region: 'india', kind: 'observance' },
    { date: fmt(year, 10, 2), name: 'Gandhi Jayanti', region: 'india', kind: 'public' },
    { date: fmt(year, 11, 14), name: "Children's Day (India)", region: 'india', kind: 'observance' },

    // US federal holidays
    { date: nthWeekday(year, 1, 1, 3), name: 'MLK Jr. Day', region: 'us', kind: 'public' },
    { date: nthWeekday(year, 2, 1, 3), name: "Presidents' Day", region: 'us', kind: 'public' },
    { date: nthWeekday(year, 5, 1, -1), name: 'Memorial Day', region: 'us', kind: 'public' },
    { date: fmt(year, 6, 19), name: 'Juneteenth', region: 'us', kind: 'public' },
    { date: fmt(year, 7, 4), name: 'Independence Day (US)', region: 'us', kind: 'public' },
    { date: nthWeekday(year, 9, 1, 1), name: 'Labor Day', region: 'us', kind: 'public' },
    { date: fmt(year, 11, 11), name: 'Veterans Day', region: 'us', kind: 'public' },
    { date: nthWeekday(year, 11, 4, 4), name: 'Thanksgiving Day', region: 'us', kind: 'public' },
  ];

  const variable = VARIABLE_FESTIVALS[year];
  if (variable) {
    list.push(...variable);
  }

  yearCache.set(year, list);
  return list;
}

export function filterHolidays(year: number, region: HolidayRegion): CalendarHoliday[] {
  if (region === 'none') return [];
  const all = getHolidaysForYear(year);
  if (region === 'all') return all;
  return all.filter((h) => h.region === region);
}

export function getHolidaysForDate(dateIso: string, region: HolidayRegion): CalendarHoliday[] {
  const year = Number(dateIso.slice(0, 4));
  if (!Number.isFinite(year)) return [];
  return filterHolidays(year, region).filter((h) => h.date === dateIso);
}

export function getHolidaysMapForMonth(
  year: number,
  monthIndex: number, // 0..11
  region: HolidayRegion
): Map<string, CalendarHoliday[]> {
  const map = new Map<string, CalendarHoliday[]>();
  const prefix = `${year}-${pad2(monthIndex + 1)}-`;
  for (const h of filterHolidays(year, region)) {
    if (!h.date.startsWith(prefix)) continue;
    const prev = map.get(h.date) ?? [];
    prev.push(h);
    map.set(h.date, prev);
  }
  return map;
}
