/**
 * Zero-extra-scope Google Calendar pre-filled event link generator.
 * Uses calendar.google.com/calendar/render?action=TEMPLATE so no extra OAuth scopes
 * or popup blockers are triggered.
 */

const MONTHS: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

export function todayKolkataISO(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function parseReminderDateISO(rawDate?: string | null, fallbackISO = todayKolkataISO()): string {
  const s = String(rawDate ?? '').trim();
  if (!s) return fallbackISO;

  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return s;
  }

  const ddmmyyyy = s.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/);
  if (ddmmyyyy) {
    const [, dd, mm, yyyy] = ddmmyyyy;
    return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  }

  const named = s.match(/\b(\d{1,2})\s+([A-Za-z]+)(?:\s+(\d{4}))?\b/);
  if (named) {
    const dayNum = named[1].padStart(2, '0');
    const monthCode = MONTHS[named[2].toLowerCase()];
    if (monthCode) {
      const yearStr = named[3] || fallbackISO.slice(0, 4);
      return `${yearStr}-${monthCode}-${dayNum}`;
    }
  }

  return fallbackISO;
}

export interface CalendarReminderInput {
  title: string;
  dateISO?: string | null;
  details?: string;
  location?: string;
}

export function googleCalendarUrl(input: CalendarReminderInput): string {
  const cleanTitle = String(input.title || 'Saarthi household reminder').replace(/\s+/g, ' ').trim().slice(0, 140);
  const iso = parseReminderDateISO(input.dateISO);
  const compactDay = iso.replace(/-/g, '');
  const dates = `${compactDay}T093000/${compactDay}T100000`;
  const cleanDetails = String(
    input.details ||
      'Added from Saarthi AI CFO workspace. Review source proof and authorize directly with your bank or biller.'
  )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 700);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: cleanTitle,
    dates,
    details: cleanDetails,
    ctz: 'Asia/Kolkata',
  });

  if (input.location) {
    params.set('location', String(input.location).trim().slice(0, 120));
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
