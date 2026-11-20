import { recordUsage } from './usage';
import { getApps, initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, signInWithPopup } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { CashflowSummary, EvaluatedMoneyItem, FamilyAccount, FamilyMember } from '../types/money';

/**
 * Google Calendar and Sheets, with the narrowest scopes Google offers:
 * - calendar.app.created: Saarthi can only see and change the one calendar it creates
 * - drive.file: Saarthi can only open the spreadsheets it creates
 * The token lives in memory only.
 */
const SCOPES = [
  'https://www.googleapis.com/auth/calendar.app.created',
  'https://www.googleapis.com/auth/drive.file',
];

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);
let token: string | null = null;
const CAL_KEY = 'saarthi.calendarId';

async function getToken(): Promise<string> {
  if (token) return token;
  const provider = new GoogleAuthProvider();
  SCOPES.forEach((s) => provider.addScope(s));
  provider.setCustomParameters({ prompt: 'consent', include_granted_scopes: 'true' });
  const result = await signInWithPopup(auth, provider);
  recordUsage('firebase');
  const cred = GoogleAuthProvider.credentialFromResult(result);
  if (!cred?.accessToken) throw new Error('Google did not return access. Try again.');
  token = cred.accessToken;
  return token;
}

async function api<T>(url: string, init: RequestInit = {}): Promise<T> {
  const t = await getToken();
  recordUsage(url.includes('calendar/v3') ? 'calendar' : 'sheets');
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  if (!res.ok) {
    let reason = '';
    try {
      const body = (await res.json()) as { error?: { message?: string; status?: string; errors?: { reason?: string }[] } };
      reason = body.error?.errors?.[0]?.reason || body.error?.status || body.error?.message || '';
    } catch {
      // no body
    }
    if (res.status === 401) token = null;
    if (/accessNotConfigured|SERVICE_DISABLED/i.test(reason)) {
      throw new Error('This Google API is not enabled for the app yet.');
    }
    if (/insufficient|PERMISSION/i.test(reason) || res.status === 403) {
      throw new Error('Google did not grant access. Tap again and allow it.');
    }
    throw new Error('Google did not respond. Try again.');
  }
  return (await res.json()) as T;
}

function amountOf(ev: EvaluatedMoneyItem): number {
  return ev.item.category === 'Insurance' && ev.item.premium !== undefined ? ev.item.premium : ev.item.amount;
}

function dueDate(ev: EvaluatedMoneyItem): string {
  return ev.item.category === 'Insurance' && ev.item.expiry ? ev.item.expiry : ev.item.date;
}

function addDays(iso: string, d: number): string {
  const dt = new Date(`${iso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + d);
  return dt.toISOString().slice(0, 10);
}

/** Creates (once) a calendar named Saarthi and adds one all-day event per upcoming due. */
export async function syncDuesToCalendar(evaluated: EvaluatedMoneyItem[], todayISO: string): Promise<number> {
  let calId = '';
  try {
    calId = localStorage.getItem(CAL_KEY) ?? '';
  } catch {
    calId = '';
  }
  if (!calId) {
    const cal = await api<{ id: string }>('https://www.googleapis.com/calendar/v3/calendars', {
      method: 'POST',
      body: JSON.stringify({ summary: 'Saarthi', description: 'Family dues from Saarthi', timeZone: 'Asia/Kolkata' }),
    });
    calId = cal.id;
    try {
      localStorage.setItem(CAL_KEY, calId);
    } catch {
      // storage unavailable
    }
  }

  const dues = evaluated.filter(
    (ev) =>
      (ev.item.category === 'Due' || ev.item.category === 'Insurance') &&
      !ev.item.isPaid &&
      dueDate(ev) >= todayISO &&
      dueDate(ev) <= addDays(todayISO, 60)
  );
  let n = 0;
  for (const ev of dues) {
    const day = dueDate(ev);
    const atRisk = ev.status === 'at_risk';
    await api(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events`, {
      method: 'POST',
      body: JSON.stringify({
        summary: `${atRisk ? 'At risk: ' : ''}${ev.displayTitle}: ₹${Math.round(amountOf(ev)).toLocaleString('en-IN')}`,
        description: ev.actionLine,
        start: { date: day },
        end: { date: addDays(day, 1) },
        reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 2880 }, { method: 'popup', minutes: 1440 }] },
      }),
    });
    n += 1;
  }
  return n;
}

/** Creates a spreadsheet with the 30-day plan and each account's balance day by day. */
export async function exportPlanToSheets(
  evaluated: EvaluatedMoneyItem[],
  summary: CashflowSummary,
  accounts: FamilyAccount[],
  members: FamilyMember[],
  accountLabel: (a: FamilyAccount) => string
): Promise<string> {
  const sheet = await api<{ spreadsheetId: string; spreadsheetUrl: string }>(
    'https://sheets.googleapis.com/v4/spreadsheets',
    {
      method: 'POST',
      body: JSON.stringify({
        properties: { title: `Saarthi 30-day plan` },
        sheets: [{ properties: { title: 'Plan' } }, { properties: { title: 'Balances' } }],
      }),
    }
  );
  const owner = (id: string) => members.find((m) => m.id === id)?.name ?? '';
  const plan = [
    ['Date', 'Item', 'Owner', 'Paid from / to', 'Amount (₹)', 'Status', 'Suggested move'],
    ...evaluated
      .slice()
      .sort((a, b) => dueDate(a).localeCompare(dueDate(b)))
      .map((ev) => {
        const acc = accounts.find((a) => a.id === ev.item.accountId);
        return [
          dueDate(ev),
          ev.displayTitle,
          owner(ev.item.ownerMemberId),
          acc ? accountLabel(acc) : '',
          Math.round(amountOf(ev)),
          ev.status.replace('_', ' '),
          ev.actionLine,
        ];
      }),
  ];
  const balances = [
    ['Date', ...accounts.map((a) => accountLabel(a))],
    ...summary.dailyTimeline.map((d) => [d.dateISO, ...accounts.map((a) => Math.round(d.accounts[a.id]?.balance ?? 0))]),
  ];
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${sheet.spreadsheetId}/values:batchUpdate`, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data: [
        { range: 'Plan!A1', values: plan },
        { range: 'Balances!A1', values: balances },
      ],
    }),
  });
  return sheet.spreadsheetUrl;
}
