/* A person's own Gmail, read only. Google signs them in, the browser fetches the mail with their permission,
 * hides account, card, phone and ID numbers, and only then asks Gemini. The access token stays in memory and
 * the items stay in this tab. Reuses the Gmail reader built for the first Saarthi app. */
import { connectGmailAccount, disconnectGmailAccount, getGmailAccessToken } from '../../src/services/gmailAuth';
import { prepareGmailMoneyQueue, readGmailMoneyBatches } from '../../src/services/gmailSync';
import type { MoneyItem } from '../../src/types/money';

const DAYS = 30, MAX_MAILS = 20, KEY = 'saarthi.mine';
// Same idea as the Python app's sync: recent money mail only, offers and social mail left out.
const QUERY = 'newer_than:31d -category:promotions -category:social (EMI OR premium OR "credit card" OR statement OR "amount due" OR "due date" OR debited OR credited OR salary OR SIP OR bill OR renewal OR autopay OR mandate OR loan OR policy OR payment)';
export type MineItem = MoneyItem & { dir: 'in' | 'out'; status: string };

const WHY: Record<string, string> = {
  'auth/popup-blocked': 'The browser blocked the Google window. Allow pop-ups for this page and tap again.',
  'auth/popup-closed-by-user': 'The Google window was closed before finishing. Tap again when you are ready.',
  'auth/cancelled-popup-request': 'The Google window was closed before finishing. Tap again when you are ready.',
  'auth/unauthorized-domain': 'Google sign-in is not switched on for this web address yet.',
  'auth/network-request-failed': 'Google could not be reached. Check the internet and try again.',
};

/** Keep what matters now, once. Two alerts about the same payment on the same day are one payment. */
export function tidyMine(items: MoneyItem[], todayISO: string): MineItem[] {
  const now = Date.parse(todayISO), seen = new Set<string>();
  return items
    .filter((i) => i.amount > 0 && Math.abs(Date.parse(i.date) - now) <= DAYS * 86_400_000)
    .map((i) => ({ ...i, ownerMemberId: 'alex', accountId: null, dir: i.category === 'Income' ? ('in' as const) : ('out' as const), status: Date.parse(i.date) < now ? 'paid' : 'due' }))
    .filter((i) => { const k = `${i.dir}|${Math.round(i.amount)}|${i.date}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => b.amount - a.amount);
}

export async function readMyGmail(todayISO: string, say: (t: string) => void): Promise<{ items: MineItem[]; checked: number }> {
  let token = getGmailAccessToken();
  if (!token) {
    try { token = (await connectGmailAccount()).accessToken; } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      throw new Error(WHY[code] ?? 'Google sign-in did not finish. Tap again and allow read-only access.');
    }
  }
  say('Looking for money mail from the last 30 days');
  let prepared;
  try {
    prepared = await prepareGmailMoneyQueue({ accessToken: token, todayISO, existingGmailMessageIds: new Set(), query: QUERY, onProgress: (p) => { if (p.total) say(`Checking ${p.scanned} of ${p.total} emails`); } });
  } catch (e) {
    const m = String((e as Error).message);
    if (m.includes('401')) await disconnectGmailAccount();
    throw new Error(m.includes('403') ? 'Google did not give permission to read mail. Tap again and tick the Gmail box.' : m.includes('401') ? 'The Google sign-in ran out. Tap again.' : 'Gmail did not answer. Try again.');
  }
  const queue = prepared.queue.slice(0, MAX_MAILS), got: MoneyItem[] = [];
  say(`${queue.length} money emails. Hiding account numbers, then Gemini 4 reads them`);
  for (let left = queue, tries = 0; left.length && tries < 3; tries += 1) {
    const r = await readGmailMoneyBatches({ accessToken: token, queue: left, initialProgress: { ...prepared.progress, scanned: 0, total: left.length }, members: [], accounts: [], todayISO, onProgress: (p) => say(`Gemini 4 has read ${p.scanned} of ${p.total} money emails`), onItemsBatch: (n) => got.push(...n) });
    left = r.remainingQueue;
    if (r.outcome === 'paused_quota') await new Promise((ok) => setTimeout(ok, Math.min(r.retryAfterSeconds, 8) * 1000));
  }
  const items = tidyMine(got, todayISO);
  sessionStorage.setItem(KEY, JSON.stringify(items));
  return { items, checked: prepared.progress.total };
}

export async function forgetMyGmail(): Promise<void> {
  sessionStorage.removeItem(KEY);
  await disconnectGmailAccount();
}
