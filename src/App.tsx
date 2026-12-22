import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { clearVault, vaultSensitiveValues } from './services/piiVault';
import { authFetch } from '../saarthi/app/firebase-client.ts';
import { Plus, X } from 'lucide-react';
import { AskTab } from './components/AskTab';
import { HomeHero } from './components/HomeHero';
import { checkNominees } from './engine/nomineeCheck';
import { recordUsage } from './services/usage';
import { FAMILY_MESSAGES } from './config/familyMessages';
import {
  forgeRule,
  loadRules,
  readWithCode,
  ruleMatches,
  saveRules,
  testRule,
  type ForgeTest,
  type LearnedRule,
} from './engine/ruleForge';
import { exportPlanToSheets, syncDuesToCalendar } from './services/googleWorkspace';
import { DoThisFirst } from './components/DoThisFirst';
import { DocumentReaderModal } from './components/DocumentReader';
import { FamilyTab } from './components/FamilyTab';
import { FilterBar } from './components/FilterBar';
import { HeroVerdict } from './components/HeroVerdict';
import { InboxTab } from './components/InboxTab';
import { FamilyMap } from './components/FamilyMap';
import { SourcesPage } from './components/SourcesPage';
import { StackPage } from './components/StackPage';
import { LandingPage } from './components/LandingPage';
import { LiveVoiceOverlay } from './components/LiveVoiceOverlay';
import { MoneyCard } from './components/MoneyCard';
import { MobileBottomNav } from './components/NavShell';
import { TopBar } from './components/TopBar';
import {
  INITIAL_UNREAD_MESSAGES,
  STRINGS,
  UNIFIED_FILTERS,
  formatINR,
  getAccountLabel,
} from './config/strings';
import { maskSensitiveData } from './engine/masker';
import { installAgentPage } from './agentic/pageApi';
import {
  INITIAL_FAMILY_ACCOUNTS,
  INITIAL_FAMILY_MEMBERS,
  createInitialHouseholdItems,
  createInitialReadHistory,
  evaluateHouseholdMoney,
  getTodayISO,
  matchExtractedItemToFamily,
  matchesUnifiedFilter,
  memberInvolvesItem,
} from './engine/moneyBrain';
import {
  connectGmailAccount,
  disconnectGmailAccount,
  getGmailAccessToken,
  initGmailAuth,
} from './services/gmailAuth';
import {
  SAARTHI_CLIENT_SESSION_ID,
  prepareGmailMoneyQueue,
  readGmailMoneyBatches,
  type QueuedMoneyEmail,
} from './services/gmailSync';
import type {
  AppRoute,
  AppTab,
  AskMessage,
  AskSourceLink,
  FamilyAccount,
  FilterKey,
  GmailSyncProgress,
  GmailSyncStatus,
  HouseholdSnapshot,
  InboxMessage,
  Language,
  MoneyItem,
  Owner,
  PrivacyReceipt,
  ReadHistoryEntry,
  VoiceModeState,
} from './types/money';

function memberIdToOwnerEnum(memberId: string): Owner {
  switch (memberId) {
    case 'rajesh':
      return 'Father';
    case 'sunita':
      return 'Mother';
    case 'priya':
      return 'Spouse';
    case 'rohan':
      return 'Child';
    default:
      return 'Self';
  }
}

function parseHashRoute(hash: string): AppRoute {
  const cleaned = hash.replace(/^#/, '').replace(/\/+$/, '').toLowerCase();
  if (cleaned === '/home' || cleaned === 'home') return 'home';
  if (cleaned === '/family' || cleaned === 'family') return 'family';
  if (cleaned === '/inbox' || cleaned === 'inbox') return 'inbox';
  if (cleaned === '/ask' || cleaned === 'ask') return 'ask';
  if (cleaned === '/sources' || cleaned === 'sources') return 'sources';
  if (cleaned === '/stack' || cleaned === 'stack') return 'stack';
  return 'landing';
}

function routeToHash(route: AppRoute): string {
  return route === 'landing' ? '#/' : `#/${route}`;
}

export default function App() {
  const [todayISO] = useState<string>(() => getTodayISO());
  const [language, setLanguage] = useState<Language>('en');
  const [route, setRoute] = useState<AppRoute>(() =>
    parseHashRoute(typeof window !== 'undefined' ? window.location.hash : '')
  );
  const activeTab: AppTab =
    route === 'landing' || route === 'stack' ? 'home' : route === 'sources' ? 'inbox' : route;
  const isPage = route === 'sources' || route === 'stack';

  const navigateTo = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    if (typeof window !== 'undefined') {
      const targetHash = routeToHash(nextRoute);
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const setActiveTab = useCallback(
    (tab: AppTab) => {
      navigateTo(tab);
    },
    [navigateTo]
  );

  const handleHowItWorks = useCallback(() => {
    if (route !== 'landing') {
      navigateTo('landing');
      requestAnimationFrame(() => {
        const el = document.getElementById('how-it-works');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      return;
    }
    const el = document.getElementById('how-it-works');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [route, navigateTo]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const [members] = useState(() => INITIAL_FAMILY_MEMBERS);
  const [accounts, setAccounts] = useState<FamilyAccount[]>(
    () => INITIAL_FAMILY_ACCOUNTS
  );
  const [items, setItems] = useState<MoneyItem[]>(() =>
    createInitialHouseholdItems(getTodayISO())
  );

  const [unreadMessages, setUnreadMessages] = useState<InboxMessage[]>(
    () => INITIAL_UNREAD_MESSAGES
  );
  const [readHistory, setReadHistory] = useState<ReadHistoryEntry[]>(() =>
    createInitialReadHistory(getTodayISO())
  );

  // Rule Forge: formats Saarthi has learned, kept on this device
  const [learnedRules, setLearnedRules] = useState<LearnedRule[]>(() => loadRules());
  useEffect(() => {
    saveRules(learnedRules);
  }, [learnedRules]);
  const [forgeDraft, setForgeDraft] = useState<{
    historyId: string;
    rule: LearnedRule;
    tests: ForgeTest[];
  } | null>(null);
  // Family messages read so far: id -> what was found
  const [familyRead, setFamilyRead] = useState<
    Record<string, { name: string; amount: number; date: string; added: boolean; byRule: boolean }>
  >({});

  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  // Home opens on the signed-in member's own view (Aarav); "Show all family" widens it
  const [memberFilterId, setMemberFilterId] = useState<string | null>('aarav');
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);
  const [focusedMapItemId, setFocusedMapItemId] = useState<string | null>(null);

  const [isReaderOpen, setIsReaderOpen] = useState<boolean>(false);
  const [pendingInboxMsg, setPendingInboxMsg] = useState<InboxMessage | null>(
    null
  );
  const [inputText, setInputText] = useState<string>('');
  const [isReading, setIsReading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [privacyReceipt, setPrivacyReceipt] = useState<PrivacyReceipt | null>(
    null
  );

  // G1 Gmail read-only integration state (OAuth token kept strictly in memory)
  const [gmailStatus, setGmailStatus] = useState<GmailSyncStatus>('disconnected');
  const [gmailEmail, setGmailEmail] = useState<string | null>(null);
  const [gmailProgress, setGmailProgress] = useState<GmailSyncProgress>({
    scanned: 0,
    total: 0,
    moneyEmails: 0,
    itemsFound: 0,
    skipped: 0,
  });
  const [gmailHasResumeQueue, setGmailHasResumeQueue] = useState<boolean>(false);
  const [gmailRetrySeconds, setGmailRetrySeconds] = useState<number>(0);
  const [gmailError, setGmailError] = useState<string | null>(null);
  const gmailAbortRef = useRef<AbortController | null>(null);
  const pendingGmailQueueRef = useRef<QueuedMoneyEmail[]>([]);
  const gmailProgressRef = useRef<GmailSyncProgress>({
    scanned: 0,
    total: 0,
    moneyEmails: 0,
    itemsFound: 0,
    skipped: 0,
  });
  const gmailStatusRef = useRef<GmailSyncStatus>('disconnected');

  // P5a Ask Saarthi chat state (also receives synced P5b voice turns)
  const [askMessages, setAskMessages] = useState<AskMessage[]>([]);
  const [isAsking, setIsAsking] = useState<boolean>(false);
  const [askError, setAskError] = useState<string | null>(null);

  // P5b Gemini Live Voice state
  const [voiceMode, setVoiceMode] = useState<VoiceModeState>('closed');
  const [briefingRequestKey, setBriefingRequestKey] = useState<number>(0);

  const s = STRINGS[language];

  useEffect(() => {
    gmailStatusRef.current = gmailStatus;
  }, [gmailStatus]);

  useEffect(() => {
    const unsubscribe = initGmailAuth(
      (user) => {
        if (user.email) {
          setGmailEmail(user.email);
        }
      },
      () => {
        setGmailEmail(null);
        pendingGmailQueueRef.current = [];
        setGmailHasResumeQueue(false);
        setGmailRetrySeconds(0);
        setGmailStatus((curr) =>
          curr === 'connected' ||
          curr === 'syncing' ||
          curr === 'paused_quota' ||
          curr === 'paused_voice'
            ? 'disconnected'
            : curr
        );
      }
    );
    return () => {
      unsubscribe();
      gmailAbortRef.current?.abort();
    };
  }, []);

  // Countdown tick ONLY — never auto-retries /api/read when countdown reaches 0
  useEffect(() => {
    if (gmailStatus !== 'paused_quota' || gmailRetrySeconds <= 0) return;
    const timer = window.setInterval(() => {
      setGmailRetrySeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [gmailStatus, gmailRetrySeconds]);

  // Voice budget isolation: pause any active Gmail scan while the voice overlay is open
  useEffect(() => {
    if (voiceMode === 'open' && gmailStatusRef.current === 'syncing') {
      gmailAbortRef.current?.abort();
      gmailAbortRef.current = null;
      setGmailStatus('paused_voice');
    }
  }, [voiceMode]);

  const { evaluated, summary } = useMemo(
    () => evaluateHouseholdMoney(items, members, accounts, language, todayISO),
    [items, members, accounts, language, todayISO]
  );

  const householdSnapshot = useMemo<HouseholdSnapshot>(
    () => ({
      members,
      accounts,
      items,
      language,
      todayISO,
    }),
    [members, accounts, items, language, todayISO]
  );

  // Open Agentic Web: let the page's assistant read this household and open a view.
  const routeRef = useRef(route);
  routeRef.current = route;
  const snapshotRef = useRef(householdSnapshot);
  snapshotRef.current = householdSnapshot;
  useEffect(
    () =>
      installAgentPage({
        snapshot: () => snapshotRef.current,
        currentView: () => routeRef.current,
        showView: (view: string) => {
          const next = parseHashRoute(view);
          if (next === 'landing' && view.replace(/[#/]/g, '') !== 'landing' && view.replace(/[#/]/g, '') !== '') {
            return { ok: false, reason: `There is no ${view} view.` };
          }
          navigateTo(next);
          return { ok: true, view: next };
        },
      }),
    [navigateTo]
  );

  const memberScopedEvaluated = useMemo(() => {
    if (!memberFilterId) return evaluated;
    return evaluated.filter((ev) =>
      memberInvolvesItem(memberFilterId, ev.item, accounts)
    );
  }, [evaluated, memberFilterId, accounts]);

  const allUrgentItems = useMemo(
    () =>
      evaluated.filter(
        (ev) => ev.status === 'at_risk' || ev.status === 'due_soon'
      ),
    [evaluated]
  );

  const urgentItems = useMemo(
    () =>
      memberScopedEvaluated.filter(
        (ev) => ev.status === 'at_risk' || ev.status === 'due_soon'
      ),
    [memberScopedEvaluated]
  );

  const filterCounts = useMemo(() => {
    const counts = {} as Record<FilterKey, number>;
    for (const key of UNIFIED_FILTERS) {
      counts[key] = memberScopedEvaluated.filter((ev) =>
        matchesUnifiedFilter(ev, key)
      ).length;
    }
    return counts;
  }, [memberScopedEvaluated]);

  // If the active filter's count drops to 0 (e.g. after marking paid or switching members), reset to All
  useEffect(() => {
    if (activeFilter !== 'all' && filterCounts[activeFilter] === 0) {
      setActiveFilter('all');
    }
  }, [activeFilter, filterCounts]);

  // "All" hides what Do this first already shows, so Home never repeats an item
  const visibleItems = useMemo(() => {
    const urgentIds = new Set(urgentItems.map((ev) => ev.item.id));
    return memberScopedEvaluated.filter(
      (ev) =>
        matchesUnifiedFilter(ev, activeFilter) &&
        !(activeFilter === 'all' && urgentIds.has(ev.item.id))
    );
  }, [memberScopedEvaluated, activeFilter, urgentItems]);
  const [showAllItems, setShowAllItems] = useState(false);

  const activeMemberObj = memberFilterId
    ? members.find((m) => m.id === memberFilterId) ?? null
    : null;

  const runGmailBatchesFromQueue = useCallback(
    async (
      accessToken: string,
      queue: QueuedMoneyEmail[],
      initialProgress: GmailSyncProgress,
      controller: AbortController
    ) => {
      const outcome = await readGmailMoneyBatches({
        accessToken,
        queue,
        initialProgress,
        members,
        accounts,
        todayISO,
        signal: controller.signal,
        onProgress: (prog) => {
          gmailProgressRef.current = prog;
          if (!controller.signal.aborted) {
            setGmailProgress(prog);
          }
        },
        onItemsBatch: (batch) => {
          if (controller.signal.aborted || batch.length === 0) return;
          setItems((prev) => {
            const seen = new Set(
              prev
                .map((it) => it.gmailMessageId)
                .filter((id): id is string => Boolean(id))
            );
            const fresh = batch.filter(
              (it) => !it.gmailMessageId || !seen.has(it.gmailMessageId)
            );
            if (fresh.length === 0) return prev;
            return [...fresh, ...prev];
          });
        },
      });

      pendingGmailQueueRef.current = outcome.remainingQueue;
      setGmailHasResumeQueue(outcome.remainingQueue.length > 0);
      gmailProgressRef.current = outcome.progress;
      setGmailProgress(outcome.progress);

      if (outcome.outcome === 'paused_quota') {
        setGmailRetrySeconds(outcome.retryAfterSeconds);
        setGmailStatus('paused_quota');
        return;
      }

      if (outcome.outcome === 'completed' && !controller.signal.aborted) {
        setGmailRetrySeconds(0);
        setGmailStatus('connected');
      }
    },
    [accounts, members, todayISO]
  );

  // Connect Gmail ONLY signs in — NEVER fires /api/read automatically
  const doConnectGmail = useCallback(async () => {
    setGmailError(null);
    setGmailStatus('connecting');
    try {
      const { user } = await connectGmailAccount();
      setGmailEmail(user.email ?? null);
      setGmailStatus('connected');
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        setGmailError(s.gmailErrorPopupClosed);
      } else {
        setGmailError(
          err instanceof Error && err.message ? err.message : s.gmailErrorGeneric
        );
      }
      setGmailStatus('error');
    }
  }, [s.gmailErrorGeneric, s.gmailErrorPopupClosed]);

  // Runs ONLY when user explicitly taps "Read my Gmail"
  const handleReadGmail = useCallback(async () => {
    if (voiceMode === 'open') {
      setGmailStatus('paused_voice');
      return;
    }

    let token = getGmailAccessToken();
    if (!token) {
      setGmailError(null);
      setGmailStatus('connecting');
      try {
        const res = await connectGmailAccount();
        setGmailEmail(res.user.email ?? null);
        token = res.accessToken;
      } catch (err) {
        const code =
          err && typeof err === 'object' && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        setGmailError(
          code === 'auth/popup-closed-by-user' ||
            code === 'auth/cancelled-popup-request'
            ? s.gmailErrorPopupClosed
            : err instanceof Error && err.message
            ? err.message
            : s.gmailErrorGeneric
        );
        setGmailStatus('error');
        return;
      }
    }

    gmailAbortRef.current?.abort();
    const controller = new AbortController();
    gmailAbortRef.current = controller;

    pendingGmailQueueRef.current = [];
    setGmailHasResumeQueue(false);
    const zeroProgress: GmailSyncProgress = {
      scanned: 0,
      total: 0,
      moneyEmails: 0,
      itemsFound: 0,
      skipped: 0,
    };
    gmailProgressRef.current = zeroProgress;
    setGmailError(null);
    setGmailRetrySeconds(0);
    setGmailProgress(zeroProgress);
    setGmailStatus('syncing');

    const existingGmailMessageIds = new Set(
      items
        .map((it) => it.gmailMessageId)
        .filter((id): id is string => Boolean(id))
    );

    try {
      const prepared = await prepareGmailMoneyQueue({
        accessToken: token,
        todayISO,
        existingGmailMessageIds,
        signal: controller.signal,
        onProgress: (prog) => {
          gmailProgressRef.current = prog;
          if (!controller.signal.aborted) {
            setGmailProgress(prog);
          }
        },
      });

      if (controller.signal.aborted) return;

      pendingGmailQueueRef.current = prepared.queue;
      setGmailHasResumeQueue(prepared.queue.length > 0);
      gmailProgressRef.current = prepared.progress;
      setGmailProgress(prepared.progress);

      if (prepared.queue.length === 0) {
        setGmailStatus('connected');
        return;
      }

      await runGmailBatchesFromQueue(
        token,
        prepared.queue,
        prepared.progress,
        controller
      );
    } catch (err) {
      if (controller.signal.aborted) return;
      const msg = err instanceof Error ? err.message : s.gmailErrorGeneric;
      setGmailError(msg || s.gmailErrorGeneric);
      setGmailStatus('error');
    }
  }, [
    items,
    runGmailBatchesFromQueue,
    s.gmailErrorGeneric,
    s.gmailErrorPopupClosed,
    todayISO,
    voiceMode,
  ]);

  // Runs ONLY when user explicitly taps "Resume" after quota countdown reaches 0 or after voice closes
  const handleResumeGmail = useCallback(async () => {
    if (gmailStatus === 'paused_quota' && gmailRetrySeconds > 0) return;
    if (voiceMode === 'open') return;

    const remaining = pendingGmailQueueRef.current;
    if (remaining.length === 0) {
      await handleReadGmail();
      return;
    }

    let token = getGmailAccessToken();
    if (!token) {
      try {
        const res = await connectGmailAccount();
        setGmailEmail(res.user.email ?? null);
        token = res.accessToken;
      } catch {
        setGmailError(s.gmailErrorGeneric);
        setGmailStatus('error');
        return;
      }
    }

    gmailAbortRef.current?.abort();
    const controller = new AbortController();
    gmailAbortRef.current = controller;

    setGmailError(null);
    setGmailRetrySeconds(0);
    setGmailStatus('syncing');

    try {
      await runGmailBatchesFromQueue(
        token,
        remaining,
        gmailProgressRef.current,
        controller
      );
    } catch (err) {
      if (controller.signal.aborted) return;
      const msg = err instanceof Error ? err.message : s.gmailErrorGeneric;
      setGmailError(msg || s.gmailErrorGeneric);
      setGmailStatus('error');
    }
  }, [
    gmailRetrySeconds,
    gmailStatus,
    handleReadGmail,
    runGmailBatchesFromQueue,
    s.gmailErrorGeneric,
    voiceMode,
  ]);

  const handleDisconnectGmail = useCallback(async () => {
    gmailAbortRef.current?.abort();
    gmailAbortRef.current = null;
    pendingGmailQueueRef.current = [];
    const zeroProgress: GmailSyncProgress = {
      scanned: 0,
      total: 0,
      moneyEmails: 0,
      itemsFound: 0,
      skipped: 0,
    };
    gmailProgressRef.current = zeroProgress;
    await disconnectGmailAccount();
    setGmailStatus('disconnected');
    setGmailEmail(null);
    setGmailHasResumeQueue(false);
    setGmailRetrySeconds(0);
    setGmailProgress(zeroProgress);
    setGmailError(null);
    setItems((prev) => prev.filter((it) => it.source !== 'gmail'));
  }, []);

  const handleOpenAddDocument = () => {
    setPendingInboxMsg(null);
    setErrorMessage(null);
    setIsReaderOpen(true);
  };

  const handleSelectUnreadMessage = (msg: InboxMessage, rawText: string) => {
    setPendingInboxMsg(msg);
    setInputText(rawText);
    setErrorMessage(null);
    setPrivacyReceipt(null);
    setIsReaderOpen(true);
  };

  const handleUpdateAccountBalance = (accountId: string, newBalance: number) => {
    setAccounts((prev) =>
      prev.map((acc) =>
        acc.id === accountId ? { ...acc, balance: Math.max(0, newBalance) } : acc
      )
    );
  };

  const handleSelectMemberFilter = (memberId: string | null) => {
    setMemberFilterId(memberId);
    setActiveFilter('all');
    setActiveTab('home');
  };

  const [gmailConsentOpen, setGmailConsentOpen] = useState(false);
  const [gmailConsented, setGmailConsented] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const handleConnectGmail = useCallback(() => {
    if (gmailConsented) {
      void doConnectGmail();
    } else {
      setGmailConsentOpen(true);
    }
  }, [gmailConsented, doConnectGmail]);

  const handleClearAll = () => {
    setItems([]);
    setActiveFilter('all');
    setMemberFilterId(null);
    setExpandedCardId(null);
    setPrivacyReceipt(null);
    setErrorMessage(null);
  };

  const handleDeleteEverything = useCallback(async () => {
    try {
      await handleDisconnectGmail();
    } catch {
      // Already disconnected
    }
    clearVault();
    setLearnedRules([]);
    setFamilyRead({});
    handleClearAll();
    setDeleteConfirmOpen(false);
  }, [handleDisconnectGmail]);

  const [workspaceStatus, setWorkspaceStatus] = useState<{ text: string; link?: string; error?: boolean } | null>(null);
  const [workspaceBusy, setWorkspaceBusy] = useState(false);
  const handleSyncCalendar = useCallback(async () => {
    setWorkspaceBusy(true);
    setWorkspaceStatus(null);
    try {
      const n = await syncDuesToCalendar(evaluated, todayISO);
      setWorkspaceStatus({
        text: language === 'hi' ? `${n} देय आपके Saarthi कैलेंडर में जोड़े।` : `Added ${n} dues to your Saarthi calendar.`,
        link: 'https://calendar.google.com/calendar/r',
      });
    } catch (err) {
      setWorkspaceStatus({ text: err instanceof Error ? err.message : 'Google did not respond. Try again.', error: true });
    } finally {
      setWorkspaceBusy(false);
    }
  }, [evaluated, todayISO, language]);
  const handleExportSheets = useCallback(async () => {
    setWorkspaceBusy(true);
    setWorkspaceStatus(null);
    try {
      const url = await exportPlanToSheets(evaluated, summary, accounts, members, (a) => getAccountLabel(a, members, language));
      setWorkspaceStatus({ text: language === 'hi' ? '30 दिन का प्लान Google शीट्स में बना।' : 'Your 30-day plan is in Google Sheets.', link: url });
    } catch (err) {
      setWorkspaceStatus({ text: err instanceof Error ? err.message : 'Google did not respond. Try again.', error: true });
    } finally {
      setWorkspaceBusy(false);
    }
  }, [evaluated, summary, accounts, members, language]);

  const handleOpenFamilyMap = useCallback(() => {
    setFocusedMapItemId(null);
    setActiveTab('family');
    requestAnimationFrame(() => {
      const el = document.getElementById('household-money-map');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }, [setActiveTab]);

  const handleShowOnMap = (itemId: string) => {
    setFocusedMapItemId(itemId);
    setActiveTab('family');
    requestAnimationFrame(() => {
      const el = document.getElementById('household-money-map');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  };

  const handleAssignAccount = (itemId: string, accountId: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, accountId } : it))
    );
  };

  const handleAssignOwner = (itemId: string, memberId: string) => {
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId
          ? {
              ...it,
              ownerMemberId: memberId,
              owner: memberIdToOwnerEnum(memberId),
              needsOwnerMatch: false,
            }
          : it
      )
    );
  };

  const handleRead = async () => {
    const trimmed = inputText.trim();
    if (!trimmed) {
      setErrorMessage(s.emptyInputError);
      return;
    }

    setErrorMessage(null);

    // Real identifiers go into the on-device vault (encrypted, no AI path can read it);
    // only the masked text ever leaves the browser.
    void vaultSensitiveValues(trimmed, 'document');
    const receipt = maskSensitiveData(trimmed);
    setPrivacyReceipt(receipt);
    setIsReading(true);

    try {
      // A learned format reads the message with code only: zero AI calls.
      const learned = learnedRules.find((r) => ruleMatches(r, receipt.maskedText));
      const ruleItem = learned
        ? readWithCode(receipt.maskedText, todayISO, members, learned)
        : null;
      if (learned && ruleItem) {
        setLearnedRules((prev) =>
          prev.map((r) => (r.id === learned.id ? { ...r, hits: r.hits + 1 } : r))
        );
      }
      const res = ruleItem
        ? new Response(JSON.stringify({ items: [ruleItem], readBy: 'rule' }), { status: 200 })
        : await authFetch('/api/read', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-saarthi-session': SAARTHI_CLIENT_SESSION_ID,
            },
            body: JSON.stringify({
              maskedText: receipt.maskedText,
              referenceDate: todayISO,
            }),
            ensureAuth: true,
          });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 429) {
          const waitSec =
            typeof payload?.retryAfterSeconds === 'number' &&
            payload.retryAfterSeconds > 0
              ? Math.ceil(payload.retryAfterSeconds)
              : 30;
          setErrorMessage(s.gmailPausedQuota(waitSec));
          return;
        }
        const errText =
          typeof payload?.error === 'string' && payload.error.trim()
            ? payload.error
            : s.readGenericError;
        setErrorMessage(errText);
        return;
      }

      recordUsage(ruleItem || payload?.readBy === 'rules' ? 'rules' : 'gemini');
      const rawExtracted = Array.isArray(payload?.items)
        ? (payload.items as MoneyItem[])
        : [];

      if (rawExtracted.length === 0) {
        setErrorMessage(s.readGenericError);
        return;
      }

      // Match each extracted item to Sharma family members & accounts deterministically
      const matchedItems = rawExtracted.map((raw) =>
        matchExtractedItemToFamily(raw, members, accounts)
      );

      setItems((prev) => [...matchedItems, ...prev]);

      // Record in Inbox Read history with privacy receipt
      const firstLine = receipt.maskedText.split('\n')[0].slice(0, 84);
      const historyEntry: ReadHistoryEntry = pendingInboxMsg
        ? {
            id: `hist-${Date.now()}`,
            senderKind: pendingInboxMsg.senderKind,
            senderEn: pendingInboxMsg.senderEn,
            senderHi: pendingInboxMsg.senderHi,
            previewEn: pendingInboxMsg.previewEn,
            previewHi: pendingInboxMsg.previewHi,
            timeEn: STRINGS.en.today,
            timeHi: STRINGS.hi.today,
            itemCount: matchedItems.length,
            privacyReceipt: receipt,
          }
        : {
            id: `hist-${Date.now()}`,
            senderKind: 'bank',
            senderEn: matchedItems[0].provider,
            senderHi: matchedItems[0].provider,
            previewEn: firstLine,
            previewHi: firstLine,
            timeEn: STRINGS.en.today,
            timeHi: STRINGS.hi.today,
            itemCount: matchedItems.length,
            privacyReceipt: receipt,
          };

      setReadHistory((prev) => [historyEntry, ...prev]);

      if (pendingInboxMsg?.memberId) {
        const first = matchedItems[0];
        setFamilyRead((prev) => ({
          ...prev,
          [pendingInboxMsg.id]: {
            name: first.name,
            amount: first.amount,
            date: first.date,
            added: true,
            byRule: Boolean(ruleItem),
          },
        }));
      }

      if (pendingInboxMsg) {
        setUnreadMessages((prev) =>
          prev.filter((m) => m.id !== pendingInboxMsg.id)
        );
        setPendingInboxMsg(null);
      }

      setInputText('');
      setActiveFilter('all');
      setMemberFilterId(null);
      setExpandedCardId(matchedItems[0].id);
      setActiveTab('home');
    } catch {
      setErrorMessage(s.readGenericError);
    } finally {
      setIsReading(false);
    }
  };

  // Read every family message with code only (no Gemini), skipping items already known.
  const handleReadAllFamily = () => {
    const results: typeof familyRead = {};
    const fresh: MoneyItem[] = [];
    const known = [...items];
    for (const msg of FAMILY_MESSAGES) {
      if (familyRead[msg.id]) continue;
      const raw = msg.buildText(todayISO);
      void vaultSensitiveValues(raw, 'family message');
      const masked = maskSensitiveData(raw).maskedText;
      const rule = learnedRules.find((r) => ruleMatches(r, masked));
      const read = readWithCode(masked, todayISO, members, rule);
      if (!read) continue;
      const matched = matchExtractedItemToFamily(read, members, accounts);
      const dup = known.some(
        (it) =>
          Math.abs(it.amount - matched.amount) <= 1 &&
          Math.abs(new Date(it.date).getTime() - new Date(matched.date).getTime()) <=
            3 * 86400000
      );
      if (!dup) {
        fresh.push(matched);
        known.push(matched);
      }
      results[msg.id] = {
        name: matched.name,
        amount: matched.amount,
        date: matched.date,
        added: !dup,
        byRule: Boolean(rule),
      };
    }
    if (fresh.length) setItems((prev) => [...fresh, ...prev]);
    if (Object.keys(results).length) recordUsage('rules', Object.keys(results).length);
    setFamilyRead((prev) => ({ ...prev, ...results }));
  };

  const handleTeachRule = (historyId: string, maskedText: string) => {
    const rule = forgeRule(maskedText);
    if (!rule) return;
    setForgeDraft({ historyId, rule, tests: testRule(rule, maskedText, todayISO) });
  };

  const handleApproveRule = () => {
    if (!forgeDraft) return;
    setLearnedRules((prev) => [forgeDraft.rule, ...prev]);
    setForgeDraft(null);
  };

  const handleSendAskQuestion = useCallback(
    async (rawQuestion: string) => {
      const safeQuestion = maskSensitiveData(rawQuestion).maskedText.trim();
      if (!safeQuestion) return;

      setAskError(null);
      const userMsg: AskMessage = {
        id: `ask-u-${Date.now()}`,
        role: 'user',
        source: 'text',
        text: safeQuestion,
        timestamp: new Date().toISOString(),
      };

      const priorHistory = askMessages.slice(-6).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      setAskMessages((prev) => [...prev, userMsg]);
      setIsAsking(true);

      try {
        const res = await authFetch('/api/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: safeQuestion,
            history: priorHistory,
            snapshot: householdSnapshot,
            language,
          }),
          ensureAuth: true,
        });

        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg =
            typeof payload?.error === 'string' && payload.error.trim()
              ? payload.error
              : s.askErrorGeneric;
          setAskError(msg);
          return;
        }

        const assistantMsg: AskMessage = {
          id: `ask-a-${Date.now()}`,
          role: 'assistant',
          source: 'text',
          text:
            typeof payload?.answer === 'string' && payload.answer.trim()
              ? payload.answer.trim()
              : s.askUnverifiedFallback,
          timestamp: new Date().toISOString(),
          agentName:
            typeof payload?.agentName === 'string'
              ? payload.agentName
              : 'saarthi_cfo',
          toolsUsed: Array.isArray(payload?.toolsUsed)
            ? (payload.toolsUsed as string[])
            : [],
          usedGoogleSearch: Boolean(payload?.usedGoogleSearch),
          sources: Array.isArray(payload?.sources)
            ? (payload.sources as AskSourceLink[])
            : [],
          verified: payload?.verified !== false,
        };

        recordUsage(payload?.engine === 'rules' ? 'rules' : 'adk');
        if (payload?.usedGoogleSearch) recordUsage('search');
        setAskMessages((prev) => [...prev, assistantMsg]);
      } catch {
        setAskError(s.askErrorGeneric);
      } finally {
        setIsAsking(false);
      }
    },
    [
      askMessages,
      householdSnapshot,
      language,
      s.askErrorGeneric,
      s.askUnverifiedFallback,
    ]
  );

  const handleCommitVoiceTurn = useCallback(
    (turn: { userText: string; assistantText: string; toolsUsed: string[] }) => {
      const now = new Date().toISOString();
      const additions: AskMessage[] = [];
      if (turn.userText.trim()) {
        additions.push({
          id: `voice-u-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          role: 'user',
          source: 'voice',
          text: maskSensitiveData(turn.userText).maskedText.trim(),
          timestamp: now,
        });
      }
      if (turn.assistantText.trim()) {
        additions.push({
          id: `voice-a-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          role: 'assistant',
          source: 'voice',
          text: turn.assistantText.trim(),
          timestamp: now,
          agentName: 'saarthi_cfo',
          toolsUsed: turn.toolsUsed,
          verified: true,
        });
      }
      if (additions.length > 0) {
        setAskMessages((prev) => [...prev, ...additions]);
      }
    },
    []
  );

  const handlePlayBriefing = useCallback(() => {
    setBriefingRequestKey((k) => k + 1);
    setVoiceMode('open');
  }, []);

  const handleTogglePaid = (id: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, isPaid: !it.isPaid } : it))
    );
  };

  const handleDeleteItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    if (expandedCardId === id) {
      setExpandedCardId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-text)] font-ui">
      <TopBar
        mode={route === 'landing' ? 'landing' : 'app'}
        activeTab={activeTab}
        unreadCount={unreadMessages.length}
        language={language}
        members={members}
        memberFilterId={memberFilterId}
        onChangeLanguage={setLanguage}
        onGoLanding={() => navigateTo('landing')}
        onSelectTab={setActiveTab}
        onSelectMemberFilter={handleSelectMemberFilter}
        onOpenFamily={() => setActiveTab('family')}
        onHowItWorks={handleHowItWorks}
      />

      {route === 'landing' ? (
        <main className="w-full">
          <LandingPage
            summary={summary}
            urgentItems={allUrgentItems}
            evaluatedItems={evaluated}
            totalItemCount={items.length}
            members={members}
            accounts={accounts}
            language={language}
            todayISO={todayISO}
            onOpenApp={() => navigateTo('home')}
            onHowItWorks={handleHowItWorks}
            gmailStatus={gmailStatus}
            gmailEmail={gmailEmail}
            gmailProgress={gmailProgress}
            gmailResumeInSeconds={gmailRetrySeconds}
            gmailHasResumeQueue={gmailHasResumeQueue}
            voiceOpen={voiceMode === 'open'}
            gmailError={gmailError}
            onConnectGmail={handleConnectGmail}
            onReadGmail={handleReadGmail}
            onResumeGmail={handleResumeGmail}
            onDisconnectGmail={handleDisconnectGmail}
          />
        </main>
      ) : (
        <main className="mx-auto w-full max-w-[1120px] px-[var(--space-page-x)] pt-[var(--space-page-y)] pb-28 md:pb-14">
          {route === 'sources' && (
            <SourcesPage
              language={language}
              gmailStatus={gmailStatus}
              gmailEmail={gmailEmail}
              onConnectGmail={handleConnectGmail}
              onOpenUpload={handleOpenAddDocument}
              onOpenInbox={() => navigateTo('inbox')}
            />
          )}
          {route === 'stack' && <StackPage language={language} />}
          {!isPage && activeTab === 'home' && (
            <div className="flex flex-col gap-[var(--space-section-gap)]">
              {/* Active member filter strip (when filtered from top switcher or Family tab) */}
              {activeMemberObj && (
                <div className="flex items-center justify-between gap-3 rounded-[var(--radius-input)] border border-[var(--color-accent)] bg-[var(--color-accent-tint)] px-3.5 py-2 text-xs">
                  <span className="font-medium text-[var(--color-text)]">
                    {s.filteringByMember(
                      activeMemberObj.name,
                      s.relations[activeMemberObj.relationKey]
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMemberFilterId(null)}
                    className="inline-flex min-h-[32px] items-center gap-1 font-semibold text-[var(--color-accent)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{s.showAllFamily}</span>
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* 1. Hero: verdict + every account's next 30 days (or the empty prompt) */}
              {items.length > 0 ? (
                <HomeHero
                  summary={summary}
                  urgentItems={urgentItems}
                  members={members}
                  accounts={accounts}
                  stats={
                    activeMemberObj
                      ? (() => {
                          const end = new Date(`${todayISO}T00:00:00`);
                          end.setDate(end.getDate() + 30);
                          const endISO = end.toISOString().slice(0, 10);
                          const inWin = memberScopedEvaluated.filter(
                            (ev) => ev.item.date >= todayISO && ev.item.date <= endISO
                          );
                          return {
                            moneyIn: inWin
                              .filter((ev) => ev.item.category === 'Income')
                              .reduce((a, ev) => a + ev.item.amount, 0),
                            moneyOut: inWin
                              .filter((ev) => ['Due', 'Liability', 'Insurance'].includes(ev.item.category))
                              .reduce((a, ev) => a + (ev.item.emi ?? ev.item.premium ?? ev.item.amount), 0),
                            balance: accounts
                              .filter((a) => a.holderId === activeMemberObj.id)
                              .reduce((a, acc) => a + acc.balance, 0),
                          };
                        })()
                      : null
                  }
                  network={
                    activeMemberObj
                      ? {
                          title:
                            language === 'hi'
                              ? `${activeMemberObj.shortLabelHi} का पैसा नेटवर्क`
                              : `${activeMemberObj.name}'s money network`,
                          node: (() => {
                            const accIds = new Set(
                              accounts
                                .filter(
                                  (a) =>
                                    a.holderId === activeMemberObj.id ||
                                    memberScopedEvaluated.some(
                                      (ev) =>
                                        ev.item.accountId === a.id ||
                                        ev.transferSuggestion?.fromAccountId === a.id
                                    )
                                )
                                .map((a) => a.id)
                            );
                            const netAccounts = accounts.filter((a) => accIds.has(a.id));
                            const holderIds = new Set([activeMemberObj.id, ...netAccounts.map((a) => a.holderId)]);
                            return (
                              <FamilyMap
                                key={activeMemberObj.id}
                                members={members.filter((m) => holderIds.has(m.id))}
                                accounts={netAccounts}
                                evaluatedItems={memberScopedEvaluated}
                                summary={summary}
                                language={language}
                                todayISO={todayISO}
                                variant="hero"
                                compact
                              />
                            );
                          })(),
                        }
                      : null
                  }
                  language={language}
                  todayISO={todayISO}
                  onPlayBriefing={handlePlayBriefing}
                  onOpenFamilyMap={handleOpenFamilyMap}
                  onSyncCalendar={handleSyncCalendar}
                  onExportSheets={handleExportSheets}
                  workspaceStatus={workspaceStatus}
                  workspaceBusy={workspaceBusy}
                />
              ) : (
                <HeroVerdict
                  summary={summary}
                  urgentItems={urgentItems}
                  totalItemCount={items.length}
                  members={members}
                  accounts={accounts}
                  language={language}
                  todayISO={todayISO}
                  onPlayBriefing={handlePlayBriefing}
                  onOpenAddDocument={handleOpenAddDocument}
                  gmailStatus={gmailStatus}
                  gmailEmail={gmailEmail}
                  gmailProgress={gmailProgress}
                  gmailResumeInSeconds={gmailRetrySeconds}
                  gmailHasResumeQueue={gmailHasResumeQueue}
                  voiceOpen={voiceMode === 'open'}
                  gmailError={gmailError}
                  onConnectGmail={handleConnectGmail}
                  onReadGmail={handleReadGmail}
                  onResumeGmail={handleResumeGmail}
                  onDisconnectGmail={handleDisconnectGmail}
                />
              )}

              {/* 2. Do this first, as action cards */}
              <DoThisFirst
                urgentItems={urgentItems}
                language={language}
                onShowOnMap={handleShowOnMap}
              />

              {/* 3. Also worth a look: nominee gaps and idle money (computed in code) */}
              {(() => {
                const nomineeIssues = checkNominees(accounts).filter((r) => r.status !== 'ok').length;
                const idle = items.filter((it) => /wallet|fastag/i.test(`${it.name} ${it.provider}`));
                const idleTotal = idle.reduce((sum, it) => sum + it.amount, 0);
                if (nomineeIssues === 0 && idleTotal === 0) return null;
                const hiL = language === 'hi';
                return (
                  <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {nomineeIssues > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('family')}
                        className="flex items-center justify-between gap-4 rounded-[22px] bg-[var(--color-surface)] p-6 text-left ring-1 ring-inset ring-[var(--color-border)] hover:bg-[var(--color-elevated)] cursor-pointer"
                      >
                        <div>
                          <p className="text-[19px] font-semibold text-[var(--color-text)]">
                            {hiL ? `${nomineeIssues} खातों में नॉमिनी ठीक करें` : `${nomineeIssues} accounts need a nominee fix`}
                          </p>
                          <p className="mt-1 text-[15px] text-[var(--color-muted)]">
                            {hiL ? 'ताकि पैसा परिवार तक बिना झंझट पहुंचे' : 'So the money reaches the family without a fight'}
                          </p>
                        </div>
                        <span className="font-num text-[28px] font-semibold text-[var(--color-soon)]">{nomineeIssues}</span>
                      </button>
                    )}
                    {idleTotal > 0 && (
                      <div className="flex items-center justify-between gap-4 rounded-[22px] bg-[var(--color-surface)] p-6 ring-1 ring-inset ring-[var(--color-border)]">
                        <div>
                          <p className="text-[19px] font-semibold text-[var(--color-text)]">
                            {hiL ? 'ऐप वॉलेट में पड़ा पैसा' : 'Money sitting idle in app wallets'}
                          </p>
                          <p className="mt-1 text-[15px] text-[var(--color-muted)]">
                            {hiL ? 'रिफंड मांगें या इस्तेमाल करें' : 'Ask for a refund or use it before it expires'}
                          </p>
                        </div>
                        <span className="font-num text-[28px] font-semibold text-[var(--color-safe)]">{formatINR(idleTotal)}</span>
                      </div>
                    )}
                  </section>
                );
              })()}

              {/* 4. Add document primary button (shown here when items exist; 0-item state shows it in HeroVerdict) */}
              {items.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={handleOpenAddDocument}
                    className="inline-flex min-h-[var(--space-touch-min)] w-full items-center justify-center gap-2 rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-5 py-2.5 text-sm font-semibold text-[var(--color-btn-primary-ink)] transition-opacity hover:opacity-90 active:scale-[0.99] whitespace-nowrap cursor-pointer md:w-auto"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>{s.addDocumentButton}</span>
                  </button>
                </div>
              )}

              {/* 5. Filterable full card list (0-count chips hidden automatically) */}
              {items.length > 0 && (
                <section className="flex flex-col gap-[var(--space-card-gap)]">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-baseline gap-2.5">
                      <h2 className="text-[24px] font-semibold tracking-tight text-[var(--color-text)] md:text-[28px]">
                        {activeFilter === 'all' && urgentItems.length > 0
                          ? language === 'hi'
                            ? 'बाकी सब'
                            : 'Everything else'
                          : s.itemsHeading}
                      </h2>
                      <span className="font-num text-xs text-[var(--color-muted)]">
                        {s.itemsCount(visibleItems.length)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleClearAll}
                      className="min-h-[36px] text-xs font-medium text-[var(--color-link)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {s.clearAllButton}
                    </button>
                  </div>

                  <FilterBar
                    activeFilter={activeFilter}
                    counts={filterCounts}
                    onSelectFilter={setActiveFilter}
                    language={language}
                  />

                  {visibleItems.length === 0 ? (
                    <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
                      <p className="text-sm font-semibold text-[var(--color-text)]">
                        {s.emptyFilterTitle}
                      </p>
                      <p className="mt-1.5 text-xs text-[var(--color-muted)]">
                        {s.emptyFilterBody}
                      </p>
                    </div>
                  ) : (
                    <>
                    <div className="grid grid-cols-1 gap-[var(--space-card-gap)] lg:grid-cols-2">
                      {(showAllItems ? visibleItems : visibleItems.slice(0, 4)).map((ev) => (
                        <MoneyCard
                          key={ev.item.id}
                          evaluated={ev}
                          members={members}
                          accounts={accounts}
                          language={language}
                          isExpanded={expandedCardId === ev.item.id}
                          onToggleExpand={() =>
                            setExpandedCardId((curr) =>
                              curr === ev.item.id ? null : ev.item.id
                            )
                          }
                          onTogglePaid={() => handleTogglePaid(ev.item.id)}
                          onDelete={() => handleDeleteItem(ev.item.id)}
                          onAssignAccount={(accId) =>
                            handleAssignAccount(ev.item.id, accId)
                          }
                          onAssignOwner={(memberId) =>
                            handleAssignOwner(ev.item.id, memberId)
                          }
                          onShowOnMap={() => handleShowOnMap(ev.item.id)}
                        />
                      ))}
                    </div>
                    {visibleItems.length > 4 && (
                      <button
                        type="button"
                        onClick={() => setShowAllItems((v) => !v)}
                        className="self-center rounded-full px-5 py-2.5 text-[15px] font-semibold text-[var(--color-link)] ring-1 ring-inset ring-[var(--color-border)] hover:bg-[var(--color-elevated)] cursor-pointer"
                      >
                        {showAllItems
                          ? language === 'hi'
                            ? 'कम दिखाएं'
                            : 'Show less'
                          : language === 'hi'
                          ? `सभी ${visibleItems.length} दिखाएं`
                          : `Show all ${visibleItems.length}`}
                      </button>
                    )}
                    </>
                  )}
                </section>
              )}
            </div>
          )}

          {!isPage && activeTab === 'family' && (
            <FamilyTab
              members={members}
              accounts={accounts}
              evaluatedItems={evaluated}
              summary={summary}
              language={language}
              todayISO={todayISO}
              focusedItemId={focusedMapItemId}
              onClearFocusedItem={() => setFocusedMapItemId(null)}
              onUpdateAccountBalance={handleUpdateAccountBalance}
              onSelectMemberFilter={handleSelectMemberFilter}
            />
          )}

          {!isPage && activeTab === 'inbox' && (
            <InboxTab
              unreadMessages={unreadMessages}
              readHistory={readHistory}
              language={language}
              todayISO={todayISO}
              onSelectUnreadMessage={handleSelectUnreadMessage}
              gmailStatus={gmailStatus}
              gmailEmail={gmailEmail}
              gmailProgress={gmailProgress}
              gmailResumeInSeconds={gmailRetrySeconds}
              gmailHasResumeQueue={gmailHasResumeQueue}
              voiceOpen={voiceMode === 'open'}
              gmailError={gmailError}
              onConnectGmail={handleConnectGmail}
              onReadGmail={handleReadGmail}
              onResumeGmail={handleResumeGmail}
              onDisconnectGmail={handleDisconnectGmail}
              members={members}
              familyMessages={FAMILY_MESSAGES}
              familyRead={familyRead}
              onReadAllFamily={handleReadAllFamily}
              learnedRules={learnedRules}
              forgeDraft={forgeDraft}
              onTeachRule={handleTeachRule}
              onApproveRule={handleApproveRule}
              onCancelRule={() => setForgeDraft(null)}
              onDeleteRule={(id) => setLearnedRules((prev) => prev.filter((r) => r.id !== id))}
            />
          )}

          {!isPage && activeTab === 'inbox' && (
            <section className="mt-[var(--space-section-gap)] rounded-[24px] bg-[var(--color-surface)] p-6 ring-1 ring-inset ring-[var(--color-border)] md:p-8">
              <h2 className="text-[22px] font-semibold tracking-tight text-[var(--color-text)]">
                {language === 'hi' ? 'आपका डेटा' : 'Your data'}
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-3 text-[15px] md:grid-cols-3">
                {(language === 'hi'
                  ? [
                      ['क्या पढ़ते हैं', 'पिछले 6 महीने के पैसे वाले मेल, सिर्फ़ पढ़ने के लिए।'],
                      ['क्या रखते हैं', 'सिर्फ़ निकाले गए आंकड़े। ईमेल नहीं। असली नंबर आपके डिवाइस पर एन्क्रिप्टेड।'],
                      ['AI क्या देखता है', 'सिर्फ़ मास्क किया टेक्स्ट, जैसे XXXX4821।'],
                    ]
                  : [
                      ['What Saarthi reads', 'Money mail from the last 6 months, read-only.'],
                      ['What it keeps', 'Only the extracted amounts and dates. No email bodies. Real numbers stay encrypted on this device.'],
                      ['What AI sees', 'Only masked text, like XXXX4821.'],
                    ]
                ).map(([t, b]) => (
                  <div key={t} className="rounded-2xl bg-[var(--color-elevated)] p-4">
                    <p className="font-semibold text-[var(--color-text)]">{t}</p>
                    <p className="mt-1 text-[var(--color-muted)]">{b}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {!deleteConfirmOpen ? (
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmOpen(true)}
                    className="rounded-full px-5 py-2.5 text-[15px] font-semibold text-[var(--color-risk)] ring-1 ring-inset ring-[var(--color-risk)] hover:bg-[var(--color-risk-tint)] cursor-pointer"
                  >
                    {language === 'hi' ? 'सब कुछ मिटाएं' : 'Delete everything'}
                  </button>
                ) : (
                  <>
                    <span className="text-[15px] text-[var(--color-text)]">
                      {language === 'hi'
                        ? 'सभी आइटम, Gmail कनेक्शन और वॉल्ट मिट जाएंगे।'
                        : 'This removes all items, the Gmail connection and the vault on this device.'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteEverything()}
                      className="rounded-full bg-[var(--color-risk)] px-5 py-2.5 text-[15px] font-semibold text-white cursor-pointer"
                    >
                      {language === 'hi' ? 'हां, मिटाएं' : 'Yes, delete'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmOpen(false)}
                      className="rounded-full px-5 py-2.5 text-[15px] font-semibold text-[var(--color-muted)] cursor-pointer"
                    >
                      {language === 'hi' ? 'रद्द करें' : 'Cancel'}
                    </button>
                  </>
                )}
              </div>
            </section>
          )}

          {gmailConsentOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-backdrop-scrim)] p-5" role="dialog" aria-modal="true">
              <div className="w-full max-w-[480px] rounded-[24px] bg-[var(--color-surface)] p-7 ring-1 ring-inset ring-[var(--color-border)]">
                <h2 className="text-[22px] font-semibold text-[var(--color-text)]">
                  {language === 'hi' ? 'Gmail जोड़ने से पहले' : 'Before you connect Gmail'}
                </h2>
                <ul className="mt-4 space-y-3 text-[15px] leading-relaxed text-[var(--color-muted)]">
                  <li>{language === 'hi' ? 'सिर्फ़ पिछले 6 महीने के पैसे वाले मेल पढ़े जाते हैं (read-only)।' : 'Saarthi reads only money mail from the last 6 months, read-only.'}</li>
                  <li>{language === 'hi' ? 'AI को भेजने से पहले PAN, आधार, कार्ड और खाता नंबर छिपा दिए जाते हैं।' : 'PAN, Aadhaar, card and account numbers are hidden before any AI reads a word.'}</li>
                  <li>{language === 'hi' ? 'ईमेल सेव नहीं होते, सिर्फ़ राशि और तारीख।' : 'No emails are stored, only the amounts and dates found.'}</li>
                  <li>{language === 'hi' ? 'इनबॉक्स में "सब कुछ मिटाएं" से कभी भी मिटा सकते हैं।' : 'Delete everything anytime from Inbox.'}</li>
                </ul>
                <div className="mt-6 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setGmailConsentOpen(false)}
                    className="rounded-full px-5 py-2.5 text-[15px] font-semibold text-[var(--color-muted)] cursor-pointer"
                  >
                    {language === 'hi' ? 'अभी नहीं' : 'Not now'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGmailConsented(true);
                      setGmailConsentOpen(false);
                      void doConnectGmail();
                    }}
                    className="rounded-full bg-[var(--color-btn-primary-bg)] px-6 py-2.5 text-[15px] font-semibold text-[var(--color-btn-primary-ink)] cursor-pointer"
                  >
                    {language === 'hi' ? 'सहमत हूं' : 'Agree and connect'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {!isPage && activeTab === 'ask' && (
            <AskTab
              documents={[
                ...readHistory.map((h) => ({
                  id: h.id,
                  name: language === 'hi' ? h.senderHi : h.senderEn,
                  text: h.privacyReceipt.maskedText,
                })),
                ...FAMILY_MESSAGES.filter((m) => familyRead[m.id]).map((m) => ({
                  id: m.id,
                  name: language === 'hi' ? m.senderHi : m.senderEn,
                  text: maskSensitiveData(m.buildText(todayISO)).maskedText,
                })),
              ]}
              messages={askMessages}
              isAsking={isAsking}
              error={askError}
              language={language}
              onSendQuestion={handleSendAskQuestion}
              onClearChat={() => {
                setAskMessages([]);
                setAskError(null);
              }}
            />
          )}
        </main>
      )}

      {/* Mobile bottom 4-tab bar (app routes only, < 768px) */}
      {route !== 'landing' && (
        <MobileBottomNav
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          unreadCount={unreadMessages.length}
          language={language}
        />
      )}

      {/* Shared Add Document drawer/sheet */}
      <DocumentReaderModal
        isOpen={isReaderOpen}
        onClose={() => setIsReaderOpen(false)}
        inputText={inputText}
        onInputChange={setInputText}
        onRead={handleRead}
        isReading={isReading}
        errorMessage={errorMessage}
        privacyReceipt={privacyReceipt}
        language={language}
      />

      {/* Global Gemini Live Voice FAB, Minimized Pill & Full-Screen Voice Canvas (app routes) */}
      {route !== 'landing' && (
        <LiveVoiceOverlay
          mode={voiceMode}
          briefingRequestKey={briefingRequestKey}
          snapshot={householdSnapshot}
          language={language}
          onChangeMode={setVoiceMode}
          onChangeLanguage={setLanguage}
          onOpenAskTab={() => setActiveTab('ask')}
          onCommitVoiceTurn={handleCommitVoiceTurn}
        />
      )}
    </div>
  );
}
