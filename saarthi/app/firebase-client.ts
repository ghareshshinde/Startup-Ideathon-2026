import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export const firebaseApp: FirebaseApp =
  getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);

export const auth: Auth = getAuth(firebaseApp);
export const db: Firestore = firebaseConfig.firestoreDatabaseId
  ? getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId)
  : getFirestore(firebaseApp);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

let authReadyResolved = false;
let currentAuthUser: User | null = auth.currentUser;
const authReadyWaiters: Array<(u: User | null) => void> = [];
const authListeners = new Set<(u: User | null) => void>();

onAuthStateChanged(auth, (user) => {
  currentAuthUser = user;
  if (!authReadyResolved) {
    authReadyResolved = true;
    while (authReadyWaiters.length) {
      authReadyWaiters.shift()?.(user);
    }
  }
  for (const listener of authListeners) {
    try {
      listener(user);
    } catch {
      // keep other subscribers healthy
    }
  }
});

export function waitForAuthReady(): Promise<User | null> {
  if (authReadyResolved) return Promise.resolve(currentAuthUser);
  return new Promise((resolve) => {
    authReadyWaiters.push(resolve);
  });
}

export function getCurrentUser(): User | null {
  return auth.currentUser ?? currentAuthUser;
}

export function onAuthUserChanged(cb: (u: User | null) => void): () => void {
  authListeners.add(cb);
  if (authReadyResolved) {
    try {
      cb(currentAuthUser);
    } catch {
      // ignore
    }
  }
  return () => {
    authListeners.delete(cb);
  };
}

let signInPromise: Promise<User> | null = null;

export async function signInWithGoogle(): Promise<User> {
  if (signInPromise) return signInPromise;
  signInPromise = (async () => {
    const result = await signInWithPopup(auth, googleProvider);
    if (!result.user.emailVerified) {
      throw new Error('Google account email is not verified.');
    }
    await ensureUserProfile(result.user);
    return result.user;
  })();
  try {
    return await signInPromise;
  } finally {
    signInPromise = null;
  }
}

export async function ensureSignedIn(): Promise<User> {
  const readyUser = await waitForAuthReady();
  const user = readyUser ?? auth.currentUser;
  if (user && user.emailVerified) return user;
  return signInWithGoogle();
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function getIdToken(options?: {
  ensureAuth?: boolean;
  forceRefresh?: boolean;
}): Promise<string | null> {
  await waitForAuthReady();
  let user = getCurrentUser();
  if ((!user || !user.emailVerified) && options?.ensureAuth) {
    user = await ensureSignedIn();
  }
  if (!user) return null;
  return user.getIdToken(Boolean(options?.forceRefresh));
}

export async function authFetch(
  input: RequestInfo | URL,
  init: RequestInit & { ensureAuth?: boolean } = {}
): Promise<Response> {
  const { ensureAuth = false, headers: rawHeaders, ...rest } = init;
  const headers = new Headers(rawHeaders);
  const token = await getIdToken({ ensureAuth });
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  let res = await fetch(input, { ...rest, headers });
  if (res.status === 401 && getCurrentUser()) {
    const refreshed = await getIdToken({ forceRefresh: true }).catch(() => null);
    if (refreshed) {
      const retryHeaders = new Headers(rawHeaders);
      retryHeaders.set('Authorization', `Bearer ${refreshed}`);
      res = await fetch(input, { ...rest, headers: retryHeaders });
    }
  }
  return res;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;
function safeDocId(raw: unknown, prefix = 'rec'): string {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 120);
  return cleaned && VALID_ID_RE.test(cleaned)
    ? cleaned
    : `${prefix}_${Date.now().toString(36)}`;
}

function clampStr(value: unknown, max: number, fallback = ''): string {
  const s = String(value ?? '').trim();
  if (!s) return fallback;
  return s.slice(0, max);
}

function clampAmount(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value * 100) / 100;
  return Math.max(0, Math.min(10_000_000_000, rounded));
}

export type SaarthiPlan = 'free' | 'payg' | 'plus' | 'family';

export interface UserProfilePatch {
  displayName?: string;
  plan?: SaarthiPlan;
  stripeCustomerId?: string;
  whatsappEnabled?: boolean;
  sampleLoaded?: boolean;
}

const VALID_PLANS = new Set<SaarthiPlan>(['free', 'payg', 'plus', 'family']);

export async function ensureUserProfile(
  user: User,
  patch?: UserProfilePatch
): Promise<void> {
  const uid = user.uid;
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  let exists = false;
  try {
    const snap = await getDoc(ref);
    exists = snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  const validCustomer =
    patch?.stripeCustomerId && /^cus_[a-zA-Z0-9_]+$/.test(patch.stripeCustomerId)
      ? patch.stripeCustomerId.slice(0, 64)
      : undefined;
  const validPlan = patch?.plan && VALID_PLANS.has(patch.plan) ? patch.plan : undefined;

  if (!exists) {
    const createPayload: Record<string, unknown> = {
      ownerId: uid,
      displayName: clampStr(
        patch?.displayName ?? user.displayName ?? 'Member',
        60,
        'Member'
      ),
      plan: validPlan ?? 'free',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (validCustomer) createPayload.stripeCustomerId = validCustomer;
    if (patch?.whatsappEnabled !== undefined) {
      createPayload.whatsappEnabled = Boolean(patch.whatsappEnabled);
    }
    if (patch?.sampleLoaded !== undefined) {
      createPayload.sampleLoaded = Boolean(patch.sampleLoaded);
    }
    try {
      await setDoc(ref, createPayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
    return;
  }

  if (!patch) return;
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.displayName !== undefined) {
    updatePayload.displayName = clampStr(patch.displayName, 60, 'Member');
  }
  if (validPlan) updatePayload.plan = validPlan;
  if (validCustomer) updatePayload.stripeCustomerId = validCustomer;
  if (patch.whatsappEnabled !== undefined) {
    updatePayload.whatsappEnabled = Boolean(patch.whatsappEnabled);
  }
  if (patch.sampleLoaded !== undefined) {
    updatePayload.sampleLoaded = Boolean(patch.sampleLoaded);
  }
  if (Object.keys(updatePayload).length <= 1) return;

  try {
    await updateDoc(ref, updatePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveFamilyMember(
  uid: string,
  memberId: string,
  member: { name: string; rel?: string; city?: string; lang?: 'en' | 'hi' }
): Promise<void> {
  const user = getCurrentUser();
  if (user) await ensureUserProfile(user);
  const safeId = safeDocId(memberId, 'member');
  const path = `users/${uid}/members/${safeId}`;
  const ref = doc(db, 'users', uid, 'members', safeId);

  let exists = false;
  try {
    exists = (await getDoc(ref)).exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  const fields = {
    name: clampStr(member.name, 60, 'Member'),
    rel: clampStr(member.rel, 40, 'Family'),
    city: clampStr(member.city, 60, ''),
    lang: member.lang === 'hi' ? 'hi' : 'en',
  };

  if (!exists) {
    try {
      await setDoc(ref, {
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }
}

const PAPER_KINDS = new Set([
  'fixed_deposit',
  'insurance_policy',
  'share_certificate',
  'passbook',
  'money_lent',
  'bill',
  'receipt',
  'other',
]);
const PAPER_BUCKETS = new Set(['in', 'out', 'held', 'check', 'ask']);

export async function savePaperToFirestore(
  uid: string,
  id: string | number,
  found: {
    paper?: {
      kind?: string | null;
      holder?: string | null;
      issuer?: string | null;
      keyDate?: string | null;
      nominee?: string | null;
      refTail?: string | null;
    };
    verdict?: {
      title?: string | null;
      bucket?: string | null;
      amount?: number | null;
      say?: string | null;
      sayHi?: string | null;
      next?: string | null;
      nextHi?: string | null;
    };
    worth?: number | null;
    readBy?: string | null;
  }
): Promise<void> {
  const user = getCurrentUser();
  if (user) await ensureUserProfile(user);
  const safeId = safeDocId(`paper_${id}`, 'paper');
  const path = `users/${uid}/papers/${safeId}`;
  const ref = doc(db, 'users', uid, 'papers', safeId);

  let exists = false;
  try {
    exists = (await getDoc(ref)).exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  const kind = PAPER_KINDS.has(String(found.paper?.kind))
    ? String(found.paper?.kind)
    : 'other';
  const bucket = PAPER_BUCKETS.has(String(found.verdict?.bucket))
    ? String(found.verdict?.bucket)
    : 'check';
  const readBy =
    found.readBy === 'gemini' || found.readBy === 'sample' || found.readBy === 'manual'
      ? found.readBy
      : 'manual';

  const fields: Record<string, unknown> = {
    kind,
    title: clampStr(found.verdict?.title, 120, 'Saved paper'),
    bucket,
    say: clampStr(found.verdict?.say, 400, ''),
    next: clampStr(found.verdict?.next, 240, 'Review with the bank or insurer.'),
    readBy,
  };

  const holder = clampStr(found.paper?.holder, 80);
  if (holder) fields.holder = holder;
  const issuer = clampStr(found.paper?.issuer, 100);
  if (issuer) fields.issuer = issuer;
  const amount = clampAmount(found.verdict?.amount ?? undefined);
  if (amount !== undefined) fields.amount = amount;
  if (typeof found.worth === 'number' && Number.isFinite(found.worth)) {
    fields.worth = Math.max(-10_000_000_000, Math.min(10_000_000_000, Math.round(found.worth)));
  }
  const keyDate = clampStr(found.paper?.keyDate, 20);
  if (keyDate) fields.keyDate = keyDate;
  if (found.paper?.nominee && ['named', 'blank', 'not_shown'].includes(found.paper.nominee)) {
    fields.nominee = found.paper.nominee;
  }
  const rawTail = String(found.paper?.refTail ?? '').replace(/\D+/g, '').slice(-4);
  if (rawTail) fields.refTail = rawTail.slice(0, 8);
  const sayHi = clampStr(found.verdict?.sayHi, 400);
  if (sayHi) fields.sayHi = sayHi;
  const nextHi = clampStr(found.verdict?.nextHi, 240);
  if (nextHi) fields.nextHi = nextHi;

  if (!exists) {
    try {
      await setDoc(ref, {
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }
}

export async function deletePaperFromFirestore(uid: string, id: string | number): Promise<void> {
  const safeId = safeDocId(`paper_${id}`, 'paper');
  const path = `users/${uid}/papers/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'papers', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

const VALID_CATEGORIES = new Set([
  'Income',
  'Due',
  'Investment',
  'Asset',
  'Liability',
  'Insurance',
]);
const VALID_STATUSES = new Set(['paid', 'due', 'at_risk', 'expected']);

export async function saveMoneyItemsToFirestore(
  uid: string,
  items: Array<{
    id?: string;
    category?: string;
    name?: string;
    provider?: string;
    amount?: number;
    date?: string;
    dir?: string;
    status?: string;
    owner?: string;
    source?: string;
  }>
): Promise<void> {
  const user = getCurrentUser();
  if (user) await ensureUserProfile(user);
  for (const item of items.slice(0, 20)) {
    const safeId = safeDocId(item.id, 'item');
    const path = `users/${uid}/items/${safeId}`;
    const ref = doc(db, 'users', uid, 'items', safeId);

    let exists = false;
    try {
      exists = (await getDoc(ref)).exists();
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }

    const category = VALID_CATEGORIES.has(String(item.category))
      ? String(item.category)
      : 'Due';
    const dir = item.dir === 'in' || category === 'Income' ? 'in' : 'out';
    const status = VALID_STATUSES.has(String(item.status)) ? String(item.status) : 'due';

    const fields: Record<string, unknown> = {
      category,
      name: clampStr(item.name, 120, 'Money item'),
      provider: clampStr(item.provider, 100, 'Bank'),
      amount: clampAmount(item.amount) ?? 0,
      date: clampStr(item.date, 20, new Date().toISOString().slice(0, 10)),
      dir,
      status,
    };
    const owner = clampStr(item.owner, 40);
    if (owner) fields.owner = owner;
    if (item.source && ['gmail', 'upload', 'manual'].includes(item.source)) {
      fields.source = item.source;
    } else {
      fields.source = 'gmail';
    }

    if (!exists) {
      try {
        await setDoc(ref, {
          ownerId: uid,
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    } else {
      try {
        await updateDoc(ref, {
          ...fields,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }
  }
}

export async function saveBillingSummary(
  uid: string,
  patch: {
    plan?: SaarthiPlan;
    stripeCustomerId?: string;
    lastSessionId?: string;
    tasksUsed?: number;
  }
): Promise<void> {
  const user = getCurrentUser();
  if (user) {
    await ensureUserProfile(user, {
      ...(patch.plan ? { plan: patch.plan } : {}),
      ...(patch.stripeCustomerId ? { stripeCustomerId: patch.stripeCustomerId } : {}),
    });
  }
  const path = `users/${uid}/billing/main`;
  const ref = doc(db, 'users', uid, 'billing', 'main');

  let existing: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) existing = snap.data() as Record<string, unknown>;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  const plan: SaarthiPlan =
    patch.plan && VALID_PLANS.has(patch.plan)
      ? patch.plan
      : typeof existing?.plan === 'string' && VALID_PLANS.has(existing.plan as SaarthiPlan)
      ? (existing.plan as SaarthiPlan)
      : 'free';

  const tasksUsed =
    typeof patch.tasksUsed === 'number' && Number.isFinite(patch.tasksUsed)
      ? Math.max(0, Math.min(1_000_000, Math.floor(patch.tasksUsed)))
      : typeof existing?.tasksUsed === 'number'
      ? (existing.tasksUsed as number)
      : 0;

  const fields: Record<string, unknown> = { plan, tasksUsed };
  if (patch.stripeCustomerId && /^cus_[a-zA-Z0-9_]+$/.test(patch.stripeCustomerId)) {
    fields.stripeCustomerId = patch.stripeCustomerId.slice(0, 64);
  }
  if (patch.lastSessionId && /^cs_[a-zA-Z0-9_]+$/.test(patch.lastSessionId)) {
    fields.lastSessionId = patch.lastSessionId.slice(0, 96);
  }

  if (!existing) {
    try {
      await setDoc(ref, {
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }
}

export interface LoadedWorkspace {
  profile: Record<string, unknown> | null;
  members: Array<Record<string, unknown>>;
  papers: Array<Record<string, unknown>>;
  items: Array<Record<string, unknown>>;
  billing: Record<string, unknown> | null;
}

export async function loadUserWorkspace(uid: string): Promise<LoadedWorkspace> {
  const userPath = `users/${uid}`;
  let profile: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    profile = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  const readList = async (sub: 'members' | 'papers' | 'items') => {
    const path = `users/${uid}/${sub}`;
    try {
      const snaps = await getDocs(query(collection(db, 'users', uid, sub), limit(50)));
      return snaps.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  };

  const [members, papers, items] = await Promise.all([
    readList('members'),
    readList('papers'),
    readList('items'),
  ]);

  let billing: Record<string, unknown> | null = null;
  const billingPath = `users/${uid}/billing/main`;
  try {
    const bSnap = await getDoc(doc(db, 'users', uid, 'billing', 'main'));
    billing = bSnap.exists() ? (bSnap.data() as Record<string, unknown>) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, billingPath);
  }

  return { profile, members, papers, items, billing };
}

/**
 * Attaches a non-intrusive sign-in / sign-out trigger to existing header slots
 * (.hdr-end or .appbar-end) across Saarthi pages without changing palette, fonts, or layout.
 */
export function mountAuthBadge(): void {
  if (typeof document === 'undefined') return;
  const slot =
    document.querySelector<HTMLElement>('.hdr-end') ??
    document.querySelector<HTMLElement>('.appbar-end');
  if (!slot || slot.querySelector('[data-auth-btn]')) return;

  const isV2 = document.body.classList.contains('v2');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute('data-auth-btn', '1');
  btn.className = isV2 ? 'b b-text b-sm' : 'btn btn-ghost btn-sm';
  btn.style.whiteSpace = 'nowrap';
  btn.textContent = 'Sign in';

  const avatar =
    slot.querySelector<HTMLElement>('.who') ??
    slot.querySelector<HTMLElement>('.avatar');

  if (avatar) {
    avatar.insertAdjacentElement('beforebegin', btn);
  } else {
    slot.appendChild(btn);
  }

  const renderUser = (user: User | null) => {
    const first = user?.displayName?.trim().split(/\s+/)[0] || 'Account';
    if (user) {
      btn.textContent = `${first} · Sign out`;
      btn.setAttribute('aria-label', `Signed in as ${first}. Click to sign out.`);
      if (avatar) {
        avatar.textContent = first.charAt(0).toUpperCase();
        avatar.setAttribute('aria-label', `Signed in as ${first}`);
      }
    } else {
      btn.textContent = 'Sign in';
      btn.setAttribute('aria-label', 'Sign in with Google');
      if (avatar) {
        avatar.textContent = 'A';
        avatar.setAttribute('aria-label', 'Workspace preview');
      }
    }
  };

  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      if (getCurrentUser()) {
        await signOutUser();
      } else {
        await signInWithGoogle();
      }
    } catch {
      // Popup closed or blocked; keep current state
    } finally {
      btn.disabled = false;
    }
  });

  onAuthUserChanged(renderUser);
}
