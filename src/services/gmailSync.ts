import { recordUsage } from './usage';
import { maskSensitiveData } from '../engine/masker';
import { vaultSensitiveValues } from './piiVault';
import { matchExtractedItemToFamily } from '../engine/moneyBrain';
import { authFetch } from '../../saarthi/app/firebase-client.ts';
import type {
  FamilyAccount,
  FamilyMember,
  GmailSyncProgress,
  MoneyItem,
} from '../types/money';

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';
const MAX_GMAIL_MESSAGES = 50;
const BATCH_SIZE = 10;
const METADATA_CONCURRENCY = 5;
const MAX_BODY_CHARS = 3200;

// Fetch up to 50 recent messages from the last 6 months, then pre-filter locally with zero AI calls
export const GMAIL_RECENT_QUERY =
  'newer_than:180d -category:promotions -category:social (EMI OR premium OR "credit card" OR statement OR "amount due" OR "due date" OR debited OR credited OR salary OR SIP OR invoice OR bill OR renewal OR autopay OR mandate OR loan OR policy OR payment)';

// Zero-AI local filter matching sender or subject against household money words
const MONEY_KEYWORD_RE =
  /\b(bank|card|emi|loan|premium|policy|statement|sip|due|debited|credited|bill|renewal|wallet|refund|salary|pension|payment|invoice|receipt|transaction|upi|insurance|mutual fund|nach|autopay|mandate|subscription|rent|fees?|tax|itr|lic|nps|epf)\b/i;

export const SAARTHI_CLIENT_SESSION_ID = `saarthi-${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;

interface GmailMessagePart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailMessagePart[];
}

interface GmailMessageResponse {
  id: string;
  internalDate?: string;
  snippet?: string;
  payload?: {
    headers?: Array<{ name?: string; value?: string }>;
    mimeType?: string;
    body?: { data?: string };
    parts?: GmailMessagePart[];
  };
}

export interface QueuedMoneyEmail {
  id: string;
  senderDisplay: string;
  subject: string;
  dateISO: string;
}

export interface PreparedGmailQueue {
  queue: QueuedMoneyEmail[];
  progress: GmailSyncProgress;
}

export type GmailBatchRunOutcome =
  | {
      outcome: 'completed';
      progress: GmailSyncProgress;
      remainingQueue: QueuedMoneyEmail[];
    }
  | {
      outcome: 'paused_quota';
      retryAfterSeconds: number;
      progress: GmailSyncProgress;
      remainingQueue: QueuedMoneyEmail[];
    }
  | {
      outcome: 'aborted';
      progress: GmailSyncProgress;
      remainingQueue: QueuedMoneyEmail[];
    };

function decodeBase64Url(input: string): string {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4;
    const padded = pad ? normalized + '='.repeat(4 - pad) : normalized;
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return '';
  }
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#8377;|&#x20b9;/gi, '₹')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractEphemeralBodyText(payload?: GmailMessageResponse['payload']): string {
  if (!payload) return '';
  const plainChunks: string[] = [];
  const htmlChunks: string[] = [];

  const walk = (part?: GmailMessagePart) => {
    if (!part) return;
    const mime = (part.mimeType ?? '').toLowerCase();
    if (mime === 'text/plain' && part.body?.data) {
      plainChunks.push(decodeBase64Url(part.body.data));
    } else if (mime === 'text/html' && part.body?.data) {
      htmlChunks.push(decodeBase64Url(part.body.data));
    }
    if (Array.isArray(part.parts)) {
      for (const child of part.parts) {
        walk(child);
      }
    }
  };

  walk(payload);

  if (plainChunks.length > 0) {
    return plainChunks.join('\n').trim();
  }
  if (htmlChunks.length > 0) {
    return stripHtmlTags(htmlChunks.join('\n'));
  }
  if (payload.body?.data) {
    return stripHtmlTags(decodeBase64Url(payload.body.data));
  }
  return '';
}

function extractSenderDisplayName(fromHeader: string): string {
  const cleaned = fromHeader.trim();
  if (!cleaned) return 'Gmail';
  const angleIdx = cleaned.indexOf('<');
  if (angleIdx > 0) {
    const namePart = cleaned.slice(0, angleIdx).replace(/^["']|["']$/g, '').trim();
    if (namePart) return namePart.slice(0, 48);
  }
  const atIdx = cleaned.indexOf('@');
  if (atIdx !== -1) {
    const domain = cleaned
      .slice(atIdx + 1)
      .replace(/[>\s].*$/, '')
      .split('.')[0];
    if (domain) {
      return domain.charAt(0).toUpperCase() + domain.slice(1);
    }
  }
  return cleaned.slice(0, 48);
}

function extractHeaderDateISO(
  dateHeader: string | undefined,
  internalDate: string | undefined,
  fallbackISO: string
): string {
  if (internalDate && /^\d+$/.test(internalDate)) {
    const dt = new Date(Number(internalDate));
    if (!Number.isNaN(dt.getTime())) {
      return dt.toISOString().slice(0, 10);
    }
  }
  if (dateHeader) {
    const dt = new Date(dateHeader);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toISOString().slice(0, 10);
    }
  }
  return fallbackISO;
}

function getHeaderValue(
  headers: Array<{ name?: string; value?: string }> | undefined,
  name: string
): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  return headers.find((h) => (h.name ?? '').toLowerCase() === target)?.value ?? '';
}

export function matchesMoneyMailKeywords(fromHeader: string, subject: string): boolean {
  return MONEY_KEYWORD_RE.test(fromHeader) || MONEY_KEYWORD_RE.test(subject);
}

/**
 * Step 1 (Zero AI calls): Fetch up to 50 recent message IDs, fetch lightweight metadata headers,
 * keep only messages whose sender or subject matches household money keywords, and count the rest
 * as skipped (not money mail).
 */
export async function prepareGmailMoneyQueue(params: {
  accessToken: string;
  todayISO: string;
  existingGmailMessageIds: Set<string>;
  signal?: AbortSignal;
  query?: string;
  onProgress: (progress: GmailSyncProgress) => void;
}): Promise<PreparedGmailQueue> {
  const { accessToken, todayISO, existingGmailMessageIds, signal, onProgress, query = GMAIL_RECENT_QUERY } = params;

  const listUrl = `${GMAIL_API_BASE}/messages?q=${encodeURIComponent(query)}&maxResults=${MAX_GMAIL_MESSAGES}`;

  recordUsage('gmail');
  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal,
  });

  if (!listRes.ok) {
    throw new Error(`GMAIL_LIST_${listRes.status}`);
  }

  const listData = (await listRes.json()) as {
    messages?: Array<{ id: string }>;
  };

  const allMessageIds = Array.isArray(listData.messages)
    ? listData.messages.map((m) => m.id).slice(0, MAX_GMAIL_MESSAGES)
    : [];

  const total = allMessageIds.length;
  let scanned = 0;
  let moneyEmails = 0;
  let skipped = 0;

  onProgress({ scanned: 0, total, moneyEmails: 0, itemsFound: 0, skipped: 0 });

  if (total === 0) {
    return {
      queue: [],
      progress: { scanned: 0, total: 0, moneyEmails: 0, itemsFound: 0, skipped: 0 },
    };
  }

  const matchedQueue: QueuedMoneyEmail[] = [];
  let cursor = 0;

  const inspectOne = async (messageId: string): Promise<void> => {
    if (signal?.aborted) return;

    try {
      const metaUrl =
        `${GMAIL_API_BASE}/messages/${encodeURIComponent(messageId)}` +
        '?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date';
      const metaRes = await fetch(metaUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });

      if (!metaRes.ok) {
        skipped += 1;
        scanned += 1;
        onProgress({ scanned, total, moneyEmails, itemsFound: 0, skipped });
        return;
      }

      const msg = (await metaRes.json()) as GmailMessageResponse;
      const headers = msg.payload?.headers;
      const rawFrom = getHeaderValue(headers, 'From');
      const subject = getHeaderValue(headers, 'Subject');
      const rawDate = getHeaderValue(headers, 'Date');

      if (!matchesMoneyMailKeywords(rawFrom, subject)) {
        skipped += 1;
        scanned += 1;
        onProgress({ scanned, total, moneyEmails, itemsFound: 0, skipped });
        return;
      }

      moneyEmails += 1;
      if (existingGmailMessageIds.has(messageId)) {
        scanned += 1;
        onProgress({ scanned, total, moneyEmails, itemsFound: 0, skipped });
        return;
      }

      matchedQueue.push({
        id: messageId,
        senderDisplay: extractSenderDisplayName(rawFrom),
        subject,
        dateISO: extractHeaderDateISO(rawDate, msg.internalDate, todayISO),
      });
      onProgress({ scanned, total, moneyEmails, itemsFound: 0, skipped });
    } catch {
      if (!signal?.aborted) {
        skipped += 1;
        scanned += 1;
        onProgress({ scanned, total, moneyEmails, itemsFound: 0, skipped });
      }
    }
  };

  // Lightweight Gmail metadata pre-filter only (zero Gemini calls)
  const workers = Array.from(
    { length: Math.min(METADATA_CONCURRENCY, total) },
    async () => {
      while (cursor < total && !signal?.aborted) {
        const nextId = allMessageIds[cursor];
        cursor += 1;
        await inspectOne(nextId);
      }
    }
  );

  await Promise.all(workers);

  return {
    queue: matchedQueue,
    progress: { scanned, total, moneyEmails, itemsFound: 0, skipped },
  };
}

/**
 * Step 2: Sequentially read queued money emails in batches of up to 10 masked messages per
 * POST /api/read call. Strictly 1 Gemini call in flight at a time.
 * - On HTTP 429: immediately stops and returns paused_quota + retryAfterSeconds + remaining queue.
 * - On non-429 batch failure: skips that batch and continues without stalling the scan.
 * - On AbortSignal: immediately stops and returns aborted + remaining queue for Resume.
 */
export async function readGmailMoneyBatches(params: {
  accessToken: string;
  queue: QueuedMoneyEmail[];
  initialProgress: GmailSyncProgress;
  members: FamilyMember[];
  accounts: FamilyAccount[];
  todayISO: string;
  signal?: AbortSignal;
  onProgress: (progress: GmailSyncProgress) => void;
  onItemsBatch: (newItems: MoneyItem[]) => void;
}): Promise<GmailBatchRunOutcome> {
  const {
    accessToken,
    queue,
    initialProgress,
    members,
    accounts,
    todayISO,
    signal,
    onProgress,
    onItemsBatch,
  } = params;

  let progress: GmailSyncProgress = { ...initialProgress };
  let offset = 0;

  while (offset < queue.length) {
    if (signal?.aborted) {
      return {
        outcome: 'aborted',
        progress,
        remainingQueue: queue.slice(offset),
      };
    }

    const batchMeta = queue.slice(offset, offset + BATCH_SIZE);
    const metaById = new Map(batchMeta.map((m) => [m.id, m]));

    // Fetch full bodies for this batch's money emails only, mask strictly in browser memory
    const maskedMessages: Array<{ id: string; maskedText: string }> = [];
    for (const meta of batchMeta) {
      if (signal?.aborted) {
        return {
          outcome: 'aborted',
          progress,
          remainingQueue: queue.slice(offset),
        };
      }

      try {
        const msgRes = await fetch(
          `${GMAIL_API_BASE}/messages/${encodeURIComponent(meta.id)}?format=full`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            signal,
          }
        );
        if (!msgRes.ok) continue;

        const msg = (await msgRes.json()) as GmailMessageResponse;
        const ephemeralBody =
          extractEphemeralBodyText(msg.payload) || msg.snippet || '';
        const combinedEphemeral = `From: ${meta.senderDisplay}\nDate: ${meta.dateISO}\nSubject: ${meta.subject}\n\n${ephemeralBody}`.slice(
          0,
          MAX_BODY_CHARS
        );
        void vaultSensitiveValues(combinedEphemeral, `gmail:${meta.id}`);
        const receipt = maskSensitiveData(combinedEphemeral);
        if (receipt.maskedText.trim()) {
          maskedMessages.push({
            id: meta.id,
            maskedText: receipt.maskedText,
          });
        }
      } catch {
        if (signal?.aborted) {
          return {
            outcome: 'aborted',
            progress,
            remainingQueue: queue.slice(offset),
          };
        }
        // Skip unreadable individual Gmail message without failing the batch
      }
    }

    if (signal?.aborted) {
      return {
        outcome: 'aborted',
        progress,
        remainingQueue: queue.slice(offset),
      };
    }

    if (maskedMessages.length === 0) {
      offset += batchMeta.length;
      progress = {
        ...progress,
        scanned: Math.min(progress.total, progress.scanned + batchMeta.length),
      };
      onProgress(progress);
      continue;
    }

    try {
      const readRes = await authFetch('/api/read', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-saarthi-session': SAARTHI_CLIENT_SESSION_ID,
        },
        body: JSON.stringify({
          messages: maskedMessages,
          referenceDate: todayISO,
        }),
        signal,
        ensureAuth: true,
      });

      if (readRes.ok) recordUsage(readRes.headers.get('x-saarthi-read-by') === 'rules' ? 'rules' : 'gemini');
      if (readRes.status === 429) {
        const payload = (await readRes.json().catch(() => ({}))) as {
          retryAfterSeconds?: unknown;
        };
        const retryAfterSeconds =
          typeof payload.retryAfterSeconds === 'number' &&
          Number.isFinite(payload.retryAfterSeconds) &&
          payload.retryAfterSeconds > 0
            ? Math.ceil(payload.retryAfterSeconds)
            : 30;
        // Stop immediately with zero automatic retries; keep current batch in remainingQueue
        return {
          outcome: 'paused_quota',
          retryAfterSeconds,
          progress,
          remainingQueue: queue.slice(offset),
        };
      }

      if (readRes.ok) {
        const payload = (await readRes.json().catch(() => ({}))) as {
          results?: Array<{ messageId?: string; items?: MoneyItem[] }>;
        };
        const results = Array.isArray(payload.results) ? payload.results : [];
        const batchItems: MoneyItem[] = [];

        for (const entry of results) {
          const msgId = typeof entry?.messageId === 'string' ? entry.messageId : '';
          const meta = metaById.get(msgId);
          const rawList = Array.isArray(entry?.items) ? entry.items : [];
          rawList.forEach((raw, idx) => {
            const matched = matchExtractedItemToFamily(
              {
                ...raw,
                id: `gmail-${msgId}-${idx}`,
                source: 'gmail',
                gmailMessageId: msgId,
                gmailSender: meta?.senderDisplay ?? 'Gmail',
                gmailDate: meta?.dateISO ?? todayISO,
              },
              members,
              accounts
            );
            batchItems.push(matched);
          });
        }

        if (batchItems.length > 0 && !signal?.aborted) {
          progress = {
            ...progress,
            itemsFound: progress.itemsFound + batchItems.length,
          };
          onItemsBatch(batchItems);
        }
      }
      // Non-429 errors (e.g. 500/502) never stall the scan; advance past this batch cleanly
    } catch {
      if (signal?.aborted) {
        return {
          outcome: 'aborted',
          progress,
          remainingQueue: queue.slice(offset),
        };
      }
      // Network error on one batch never stops remaining batches
    }

    offset += batchMeta.length;
    progress = {
      ...progress,
      scanned: Math.min(progress.total, progress.scanned + batchMeta.length),
    };
    onProgress(progress);
  }

  return {
    outcome: 'completed',
    progress,
    remainingQueue: [],
  };
}
