import './dates';
import { maskSensitiveData } from '../../src/engine/masker.ts';
import { googleCalendarUrl } from './calendar-link.ts';
import { ACCOUNTS, ITEMS, approvedPapers, balanceSheet, day, inr } from './family-data.js';
import {
  authFetch,
  ensureSignedIn,
  ensureUserProfile,
  getCurrentUser,
  loadUserWorkspace,
  mountAuthBadge,
  onAuthUserChanged,
  saveBillingSummary,
  saveFamilyMember,
  saveMoneyItemsToFirestore,
  waitForAuthReady,
} from './firebase-client.ts';
// Saarthi favicon on every app page.
(() => { if (document.querySelector('link[rel="icon"]')) return; const l = document.createElement('link'); l.rel = 'icon'; l.type = 'image/svg+xml'; l.href = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%230b1020'/%3E%3Ccircle cx='16' cy='16' r='6' fill='%23f2b65c'/%3E%3Cellipse cx='16' cy='16' rx='12.5' ry='4.6' fill='none' stroke='%23f2b65c' stroke-width='1.6' transform='rotate%28-24 16 16%29'/%3E%3C/svg%3E"; document.head.appendChild(l); })();
mountAuthBadge();
// Saarthi v2: onboarding wizard, plan state, pay-due flow, done receipt. No secrets here.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = {
  get: (k, d) => { try { const v = localStorage.getItem('saarthi.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('saarthi.' + k, JSON.stringify(v)); } catch {} },
};
const PLAN_NAMES = { free: 'Free for life', payg: 'Pay per service', family: 'Pay per service' };
const DUE_ID = 'mom-health-renewal';
const qp = new URLSearchParams(location.search);
// Only Free can be chosen from a link. Paid plans unlock only after Stripe confirms payment.
if (qp.get('plan') === 'free') store.set('plan', 'free');
const plan = () => { const p = store.get('plan', 'free'); return PLAN_NAMES[p] ? p : 'free'; };

function busy(btn, on) { if (!btn) return; btn.setAttribute('aria-busy', on ? 'true' : 'false'); btn.disabled = !!on; }
function goTop(url) {
  try {
    const u = new URL(url, location.href);
    if (u.origin === location.origin) {
      location.href = u.href;
      return;
    }
  } catch {}
  // Stripe Checkout refuses to run inside an iframe (e.g. the AI Studio preview), so leave the frame.
  if (window.top !== window.self) {
    try { window.top.location.href = url; return; } catch (e) {}
    if (window.open(url, '_blank', 'noopener')) return;
  }
  location.href = url;
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const customer = () => { const c = store.get('customer', ''); return /^cus_[A-Za-z0-9_]+$/.test(c) ? c : ''; };
const paintPlan = () => $$('[data-plan-tag]').forEach(el => { el.textContent = PLAN_NAMES[plan()] + ' plan'; });
paintPlan();
// Stripe is the source of truth: confirm the live subscription when signed in.
const accountReady = (async () => {
  const lock = () => { store.set('plan', 'free'); paintPlan(); return null; };
  await waitForAuthReady();
  const user = getCurrentUser();
  if (!user) return lock();
  try {
    const ws = await loadUserWorkspace(user.uid).catch(() => null);
    if (ws?.profile?.stripeCustomerId && !customer()) {
      store.set('customer', ws.profile.stripeCustomerId);
    }
    const c = customer();
    const r = await authFetch('/api/billing/account' + (c ? '?customer=' + encodeURIComponent(c) : ''));
    if (!r.ok) {
      const savedPlan = ws?.profile?.plan;
      if (typeof savedPlan === 'string' && PLAN_NAMES[savedPlan]) {
        store.set('plan', savedPlan);
        paintPlan();
      }
      return null;
    }
    const a = await r.json();
    const nextPlan = PLAN_NAMES[a.plan] ? a.plan : (a.active ? 'family' : 'free');
    store.set('plan', nextPlan);
    if (a.customer) store.set('customer', a.customer);
    paintPlan();
    void saveBillingSummary(user.uid, {
      plan: nextPlan,
      ...(a.customer ? { stripeCustomerId: a.customer } : {}),
    }).catch(() => {});
    return a;
  } catch { return lock(); }
})();


// Adaptive Pricing: what the payer actually saw and paid in their own currency (from Stripe's presentment details).
function localPaid(x) {
  const pd = x && x.presentment;
  if (pd && pd.presentment_currency && String(pd.presentment_currency).toLowerCase() !== 'usd') {
    return { text: `paid ${(pd.presentment_amount / 100).toFixed(2)} ${String(pd.presentment_currency).toUpperCase()} in their own currency` };
  }
  const cur = String((x && x.currency) || '').toLowerCase();
  const amt = x && (x.amount != null ? x.amount : x.amountTotal);
  if (cur && cur !== 'usd') return { text: amt != null ? `paid ${(amt / 100).toFixed(2)} ${cur.toUpperCase()} in their own currency` : `paid in ${cur.toUpperCase()}` };
  return null;
}
// Test-mode payer location for Adaptive Pricing (Stripe reads +location_XX from the payer email).
const payer = () => { const el = $('[data-payer]'); const v = el ? el.value : ''; return /^[A-Z]{2}$/.test(v) ? v : undefined; };
const money = (c, cur) => (c == null ? '' : `${(c / 100).toFixed(2)} ${String(cur || '').toUpperCase()}`);
const usdf = c => '$' + ((c || 0) / 100).toFixed(2);
async function loadWallet(extra = '', requireAuth = false) {
  await waitForAuthReady();
  if (!getCurrentUser() && !requireAuth) return null;
  const c = customer();
  const q = [c ? 'customer=' + encodeURIComponent(c) : '', extra.replace(/^[&?]/, '')].filter(Boolean).join('&');
  const r = await authFetch('/api/billing/wallet' + (q ? '?' + q : ''), { ensureAuth: requireAuth });
  if (!r.ok) return { error: r.status };
  const w = await r.json();
  if (w.customer) store.set('customer', w.customer);
  return w;
}

// ---------- start.html wizard ----------
const steps = $$('[data-step]');
if (steps.length) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const show = n => {
    steps.forEach(s => { s.hidden = s.dataset.step !== String(n); });
    $$('[data-step-tab]').forEach(t => {
      const k = +t.dataset.stepTab;
      t.toggleAttribute('data-on', k <= n);
      if (k === n) t.setAttribute('aria-current', 'step'); else t.removeAttribute('aria-current');
    });
    const h = $(`[data-step="${n}"] h1`); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  };
  $$('[data-next]').forEach(b => b.addEventListener('click', () => show(+b.dataset.next)));
  if (location.hash === '#plan') show(3);

  // Step 1: connected sources (real Google OAuth Gmail read, .eml upload, WhatsApp setup persisted to Firestore)
  const sources = store.get('sources', []);
  const upMsg = $('[data-upload-msg]');
  const mark = btn => { btn.textContent = 'Connected'; btn.classList.add('is-on'); btn.setAttribute('aria-pressed', 'true'); };
  $$('[data-connect]').forEach(btn => {
    const key = btn.dataset.connect;
    if (sources.includes(key)) mark(btn);
    btn.addEventListener('click', async () => {
      if (sources.includes(key)) return;
      busy(btn, true);
      try {
        const user = await ensureSignedIn();
        if (key === 'gmail') {
          if (upMsg) upMsg.textContent = 'Opening Google sign-in for read-only Gmail access…';
          const { readMyGmail } = await import('./gmail-mine.ts');
          const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
          const result = await readMyGmail(today, (t) => { if (upMsg) upMsg.textContent = t; });
          if (result.items.length) {
            await saveMoneyItemsToFirestore(user.uid, result.items).catch(() => {});
          }
          if (upMsg) upMsg.textContent = result.items.length
            ? `Read ${result.checked} emails and found ${result.items.length} money items.`
            : `Checked ${result.checked} emails. No recent money items found.`;
        } else if (key === 'whatsapp') {
          await ensureUserProfile(user, { whatsappEnabled: true });
          const summaryMsg = encodeURIComponent('Saarthi is ready to share our household reminders here in English or Hindi.');
          window.open(`https://wa.me/?text=${summaryMsg}`, '_blank', 'noopener');
          if (upMsg) upMsg.textContent = 'WhatsApp reminder preference saved for your workspace.';
        }
        if (!sources.includes(key)) {
          sources.push(key);
          store.set('sources', sources);
        }
        mark(btn);
      } catch (e) {
        if (upMsg) upMsg.textContent = e instanceof Error ? e.message : 'Could not connect. Try again.';
      } finally {
        busy(btn, false);
      }
    });
  });

  const handleUploadedFile = async (f) => {
    if (!f) return;
    store.set('upload', { name: f.name, at: Date.now() });
    if (/\.eml$|\.txt$/i.test(f.name) || f.type.startsWith('text/')) {
      try {
        if (upMsg) upMsg.textContent = `Masking "${f.name}" in your browser and extracting money items…`;
        const text = (await f.text()).slice(0, 8000);
        const masked = maskSensitiveData(text).maskedText;
        const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
        const r = await authFetch('/api/read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ maskedText: masked, referenceDate: today }),
          ensureAuth: true,
        });
        const d = await r.json().catch(() => ({}));
        if (r.ok && Array.isArray(d.items) && d.items.length) {
          const user = getCurrentUser();
          if (user) await saveMoneyItemsToFirestore(user.uid, d.items).catch(() => {});
          if (upMsg) upMsg.textContent = `Read "${f.name}" and saved ${d.items.length} money item(s) to your workspace.`;
          return;
        }
        if (upMsg) upMsg.textContent = r.ok ? `Checked "${f.name}". No due or bill item found.` : (d.error || 'Could not read email file.');
        return;
      } catch (err) {
        if (upMsg) upMsg.textContent = err instanceof Error ? err.message : 'Could not read file.';
        return;
      }
    }
    if (upMsg) upMsg.textContent = `Added "${f.name}". Open Papers to scan documents with your camera.`;
  };

  const up = $('[data-upload]');
  if (up) up.addEventListener('change', () => { void handleUploadedFile(up.files && up.files[0]); });
  const outlookUp = $('[data-outlook-eml]');
  if (outlookUp) outlookUp.addEventListener('change', () => { void handleUploadedFile(outlookUp.files && outlookUp.files[0]); });

  // Step 2: family
  let fam = store.get('family', [
    { name: 'Arjun', rel: 'You', city: 'London' },
    { name: 'Sunita', rel: 'Mom', city: 'Back home' },
    { name: 'Rajesh', rel: 'Dad', city: 'Back home' },
    { name: 'Riya', rel: 'Sister', city: 'At college' },
  ]);
  const list = $('[data-fam-list]');
  const render = () => {
    if (!list) return;
    list.innerHTML = fam.map(p => `<li><span class="av${p.rel === 'You' ? ' av-abroad' : ''}" aria-hidden="true">${esc((p.name || '?')[0])}</span><div class="row-m"><span class="row-t">${esc(p.name)}</span><span class="row-s">${esc(p.rel || 'Family')} · ${esc(p.city || 'City not set')}</span></div></li>`).join('');
  };
  if (list) render();
  onAuthUserChanged(async (user) => {
    if (!user || !list) return;
    const ws = await loadUserWorkspace(user.uid).catch(() => null);
    if (ws && ws.members.length > 0) {
      fam = ws.members.map(m => ({ name: String(m.name || ''), rel: String(m.rel || 'Family'), city: String(m.city || '') }));
      store.set('family', fam);
      render();
    }
  });
  const form = $('[data-fam-form]'), famMsg = $('[data-fam-msg]');
  if (form) form.addEventListener('submit', async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    const name = String(d.name || '').trim();
    if (!name) { famMsg.textContent = 'Add a name first.'; form.querySelector('[name=name]').focus(); return; }
    const member = { name, rel: String(d.rel || '').trim(), city: String(d.city || '').trim() };
    fam.push(member);
    store.set('family', fam); render(); form.reset();
    const user = getCurrentUser();
    if (user) {
      await saveFamilyMember(user.uid, 'm_' + Date.now().toString(36), { ...member, lang: 'en' }).catch(() => {});
    }
    famMsg.textContent = `${name} added.`;
  });

  // Step 3: plan ($0 Free default; paid plans require Stripe Checkout completion)
  const go = $('[data-plan-go]'), planMsg = $('[data-plan-msg]'), paygPick = $('[data-payg-pick]');
  const arrow = ' <svg class="ico ico-sm" aria-hidden="true"><use href="../saarthi-ui/icons.svg#arrow-right"/></svg>';
  const topupAmt = () => ($('input[name="topup_amt"]:checked')?.value || '10');
  const label = () => {
    const v = $('input[name="plan2"]:checked')?.value || 'free';
    if (paygPick) paygPick.hidden = v !== 'payg';
    if (go.dataset.paid && v === plan()) {
      go.innerHTML = 'Go to your family' + arrow;
      return;
    }
    go.innerHTML = (v === 'free'
      ? 'Continue free'
      : v === 'payg'
      ? `Add $${topupAmt()} service credit with Stripe`
      : 'Continue to Stripe checkout') + arrow;
  };
  $$('input[name="plan2"]').forEach(r => r.addEventListener('change', () => {
    delete go.dataset.paid;
    if (planMsg && !qp.get('cancelled')) planMsg.textContent = '';
    label();
  }));
  $$('input[name="topup_amt"]').forEach(r => r.addEventListener('change', label));
  const paidNote = () => {
    const p = plan();
    if (p === 'free') {
      const fr = $('input[name="plan2"][value="free"]');
      if (fr) fr.checked = true;
      label();
      return;
    }
    const r = $(`input[name="plan2"][value="${p}"]`);
    if (r) r.checked = true;
    planMsg.textContent = `You're already on ${PLAN_NAMES[p]}. Payment confirmed, nothing more to pay.`;
    go.dataset.paid = '1';
    label();
  };
  paidNote(); accountReady.then(paidNote);
  if (qp.get('cancelled')) planMsg.textContent = 'Stripe checkout cancelled. Nothing was charged — you remain on the $0 Free plan.';
  if (go) go.addEventListener('click', async () => {
    const v = $('input[name="plan2"]:checked')?.value || 'free';
    if (go.dataset.paid && v === plan()) { location.href = 'home.html'; return; }
    if (v === 'free') {
      store.set('plan', 'free');
      const user = getCurrentUser();
      if (user) await ensureUserProfile(user, { plan: 'free' }).catch(() => {});
      location.href = 'home.html?plan=free';
      return;
    }
    busy(go, true);
    planMsg.textContent = 'Sign in and open Stripe checkout…';
    try {
      const endpoint = v === 'payg' ? '/api/billing/topup' : '/api/billing/checkout';
      const payload = v === 'payg'
        ? { amount: topupAmt(), origin: location.origin, customer: customer() || undefined, cancelPath: '/saarthi/app/start.html?cancelled=1#plan' }
        : { plan: 'family', origin: location.origin, customer: customer() || undefined, cancelPath: '/saarthi/app/start.html?cancelled=1#plan' };
      const r = await authFetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), ensureAuth: true });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.already) { store.set('plan', data.plan); location.href = 'home.html'; return; }
      if (r.ok && data.url) { goTop(data.url); return; }
      if (r.status === 503) { planMsg.textContent = 'Payments are not available right now, so paid plans stay locked. You can start free.'; busy(go, false); return; }
      planMsg.textContent = data.error || 'Checkout could not start. Try again.';
    } catch (err) { planMsg.textContent = err instanceof Error && err.message ? err.message : 'Sign-in or network error. Try again.'; }
    busy(go, false);
  });
}

// ---------- home.html ----------
const calIcon = '<svg class="ico ico-sm" aria-hidden="true"><use href="../saarthi-ui/icons.svg#clock"/></svg>';
const calAnchor = (opts, cls = 'cal-link') =>
  `<a class="${cls}" href="${esc(googleCalendarUrl(opts))}" target="_blank" rel="noopener noreferrer">${calIcon}Add Reminder to Google Calendar</a>`;

function paintSavedSummary() {
  const savedTotalEl = $('[data-saved-total]');
  if (!savedTotalEl) return;
  const p = plan();
  const tasks = store.get('tasks', []);
  const sum = tasks.reduce((a, t) => a + (t.saved || 0), 0);
  savedTotalEl.textContent = '$' + sum;
  if (tasks.length) $('[data-saved-note]').textContent = `From ${tasks.length} completed task${tasks.length > 1 ? 's' : ''}. Estimates.`;
  $('[data-plan-name]').textContent = PLAN_NAMES[p];
  $('[data-task-count]').textContent = p === 'free' ? `${tasks.length} of 3` : String(tasks.length);
  if (p !== 'free') { const u = $('[data-upgrade]'); if (u) u.hidden = true; }
}

const savedTotal = $('[data-saved-total]');
if (savedTotal) accountReady.then(() => { const p = plan(); $('[data-plan-name]').textContent = PLAN_NAMES[p]; if (p !== 'free') { const u = $('[data-upgrade]'); if (u) u.hidden = true; } });
if (savedTotal) {
  paintSavedSummary();
  const tasks = store.get('tasks', []);
  if (tasks.some(t => t.id === DUE_ID)) {
    const due = $('.due');
    if (due) due.outerHTML = `<section class="panel pad" aria-label="Done"><p class="eyebrow2">Done · for Mom, back home</p><p class="row-t" style="margin-top:8px">Mom's health insurance is renewed. Nothing else needs you today.</p></section>`;
  }
  const t = $('[data-today]');
  if (t) t.textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const rb = $('[data-remind]');
  if (rb) rb.addEventListener('click', () => { window.open('https://wa.me/?text=' + encodeURIComponent("Dad, Mom's health cover renewal is due this week. Can you try it once more on the insurer's site? Arjun"), '_blank', 'noopener'); $('[data-remind-msg]').textContent = 'Opened WhatsApp with the message ready. Pick Dad and send.'; });

  const dueCal = $('[data-due-cal]');
  if (dueCal) {
    dueCal.innerHTML = calAnchor({
      title: "Pay Mom's Health Cover Renewal ($289 / ₹24,560)",
      dateISO: day('2026-12-15'),
      details: 'Grace window deadline for Policy ending 4471 so waiting periods do not restart. Pay from London via Saarthi.',
    }, 'b b-line b-sm');
  }

  const weekList = $('[data-week-list]');
  if (weekList) {
    const weekRows = [
      {
        av: 'D',
        title: 'Add Mom as nominee on the savings account',
        sub: 'Dad · from Northgate Bank email · by 20 Dec',
        tagCls: 'tag',
        tagLabel: 'Open',
        cal: {
          title: 'Add Mom as nominee on Dad Northgate Bank account',
          dateISO: day('2026-12-20'),
          details: 'Submit nominee update for Northgate Bank savings account (₹61,500) in the app or home branch.',
        },
      },
      {
        av: 'R',
        title: "Upload this term's fee receipt",
        sub: 'Riya · from college email · by 13 Dec',
        tagCls: 'tag tag-warn',
        tagLabel: 'Tomorrow',
        cal: {
          title: "Upload Riya's Term 2 college fee receipt (₹85,000)",
          dateISO: day('2026-12-13'),
          details: 'Upload paid term 2 college fee receipt on the student portal before deadline.',
        },
      },
      {
        av: 'M',
        title: 'Check Harbour Bank before Home Loan EMI debit',
        sub: 'Mom · Harbour Housing ECS ₹18,450 · in 2 days',
        tagCls: 'tag tag-warn',
        tagLabel: '₹250 short',
        cal: {
          title: 'Top up ₹250 in Harbour Bank before Home Loan EMI (₹18,450)',
          dateISO: day('2026-12-14'),
          details: 'Harbour Bank balance is ₹18,200 against ₹18,450 ECS debit. Transfer at least ₹250 to prevent bounce charges.',
        },
      },
    ];
    weekList.innerHTML = weekRows.map((w) => `<li><span class="av" aria-hidden="true">${esc(w.av)}</span><div class="row-m"><span class="row-t">${esc(w.title)}</span><span class="row-s">${esc(w.sub)}</span></div><div class="wk-row-end"><span class="${w.tagCls}">${esc(w.tagLabel)}</span>${calAnchor(w.cal)}</div></li>`).join('');
  }
}

function renderCfoBrief() {
  const cfoEl = $('[data-cfo-brief]');
  if (!cfoEl) return;
  const tasks = store.get('tasks', []);
  const streamDone = tasks.some((t) => t.id === 'cancel-streamplus');
  const healthDone = tasks.some((t) => t.id === DUE_ID);
  const harbourAcc = ACCOUNTS.find((a) => a.id === 'acc-maria');
  const emiItem = ITEMS.find((i) => i.id === 'emi-bounce');
  const emiAmt = emiItem?.amount ?? 18450;
  const harbourBal = harbourAcc?.balance ?? 18200;
  const shortfall = Math.max(0, emiAmt - harbourBal);
  const openCount = (shortfall > 0 ? 1 : 0) + (healthDone ? 0 : 1) + (streamDone ? 0 : 1);

  cfoEl.innerHTML = `
    <div class="cfo-head">
      <div>
        <p class="eyebrow2">Today's CFO Brief · AI-native triage</p>
        <h2 id="cfo-h" class="h2v" style="margin-top:6px">Top ${openCount || 3} urgent household actions</h2>
      </div>
      <span class="tag ${openCount ? 'tag-warn' : 'tag-ok'}"><span class="dot"></span>${openCount ? `${openCount} urgent risk${openCount === 1 ? '' : 's'}` : 'All 3 triaged'}</span>
    </div>
    <ul class="cfo-list">
      <li class="cfo-item">
        <div>
          <div class="cfo-item-top">
            <span class="tag tag-warn">EMI shortfall · ${esc(inr(shortfall || 250))}</span>
            <span class="cfo-item-title">Home loan EMI auto-debit bounce risk</span>
          </div>
          <p class="cfo-item-desc">Harbour Housing ECS asks for ${esc(inr(emiAmt))} in 2 days, while Mom's Harbour Bank holds ${esc(inr(harbourBal))}. Top up ${esc(inr(shortfall || 250))}+ to avoid bounce charges.</p>
        </div>
        <div class="cfo-acts">
          <a class="b b-main b-sm" href="brain.html?show=out">Reconcile on map</a>
          ${calAnchor({ title: `Top up Harbour Bank (${inr(shortfall || 250)} shortfall) before Home Loan EMI`, dateISO: day('2026-12-14'), details: `Harbour Bank balance ${inr(harbourBal)} vs ${inr(emiAmt)} EMI due in 2 days.` })}
        </div>
      </li>
      <li class="cfo-item${healthDone ? ' is-done' : ''}">
        <div>
          <div class="cfo-item-top">
            <span class="tag ${healthDone ? 'tag-ok' : 'tag-warn'}">${healthDone ? 'Paid' : 'Grace window · 3 days'}</span>
            <span class="cfo-item-title">Mom's family health cover renewal ($289 / ₹24,560)</span>
          </div>
          <p class="cfo-item-desc">${healthDone ? 'Renewal completed and logged for Mom.' : 'Card declined twice on insurer portal; pay from London before waiting periods reset.'}</p>
        </div>
        <div class="cfo-acts">
          <a class="b b-line b-sm" href="pay.html">${healthDone ? 'View payment' : 'Pay for Mom'}</a>
          ${calAnchor({ title: "Pay Mom's Health Insurance Grace Renewal ($289 / ₹24,560)", dateISO: day('2026-12-15'), details: 'Health cover ending 4471 grace deadline. Paying prevents waiting period reset.' })}
        </div>
      </li>
      <li class="cfo-item${streamDone ? ' is-done' : ''}">
        <div>
          <div class="cfo-item-top">
            <span class="tag ${streamDone ? 'tag-ok' : 'tag-info'}">${streamDone ? 'Scheduled to cancel' : 'Idle leak · ₹649/mo'}</span>
            <span class="cfo-item-title">Unused StreamPlus subscription (₹7,788/yr)</span>
          </div>
          <p class="cfo-item-desc">${streamDone ? 'Flagged for cancellation before next billing cycle ($93/yr saved estimate).' : 'Last watched 14 September; auto-renews in 8 days on Mom’s card unless cancelled.'}</p>
        </div>
        <div class="cfo-acts">
          <a class="b b-line b-sm" href="reads.html#m4">Inspect email</a>
          ${streamDone ? '' : '<button class="b b-line b-sm" type="button" data-cancel-leak>Mark to cancel</button>'}
          ${calAnchor({ title: 'Cancel unused StreamPlus subscription (₹649/mo) before renewal', dateISO: day('2026-12-20'), details: 'Last watched Sep; auto-renews for ₹649 on Harbour Bank card.' })}
        </div>
      </li>
    </ul>
    <details class="cfo-trace">
      <summary>Why Saarthi flagged this · Verified provenance trace</summary>
      <div class="trace-grid">
        <div class="trace-step">
          <h3>1. Browser PII Masking</h3>
          <p>PAN, Aadhaar, mobile numbers, and full account/card digits are redacted locally (e.g. <span class="mono">XXXX7704</span>, <span class="mono">XXXX4471</span>) before any server call.</p>
        </div>
        <div class="trace-step">
          <h3>2. Deterministic Rules Math</h3>
          <p>Code checks balance vs debit (<span class="mono">${esc(inr(harbourBal))} − ${esc(inr(emiAmt))} = −${esc(inr(shortfall || 250))}</span>), counts down the 3-day grace window, and flags 90+ day idle subscriptions.</p>
        </div>
        <div class="trace-step">
          <h3>3. Nemotron 3.5 Super VL on Nebius</h3>
          <p><span class="mono">saarthi_cfo</span> grounds explanations and cross-border payer steps against verified tool outputs, rejecting ungrounded numbers.</p>
        </div>
      </div>
    </details>
  `;

  $('[data-cancel-leak]', cfoEl)?.addEventListener('click', () => {
    const cur = store.get('tasks', []);
    if (!cur.some((t) => t.id === 'cancel-streamplus')) {
      cur.push({ id: 'cancel-streamplus', saved: 93, at: Date.now() });
      store.set('tasks', cur);
      paintSavedSummary();
      renderCfoBrief();
      renderCategoryParity();
    }
  });
}

function renderCategoryParity() {
  const gridEl = $('[data-category-grid]');
  if (!gridEl) return;

  let mineItems = null;
  try {
    const parsed = JSON.parse(sessionStorage.getItem('saarthi.mine') || 'null');
    if (Array.isArray(parsed) && parsed.length > 0) mineItems = parsed;
  } catch {}

  const tasks = store.get('tasks', []);
  const streamCancelled = tasks.some((t) => t.id === 'cancel-streamplus');
  const papers = approvedPapers();
  const sheet = balanceSheet(papers);

  const assetRows = mineItems
    ? mineItems.filter((i) => i.category === 'Asset' || i.category === 'Investment')
    : sheet.rows.own;
  const liabilityRows = mineItems
    ? mineItems.filter((i) => i.dir === 'out')
    : [...sheet.rows.owe, ...ITEMS.filter((i) => i.dir === 'out' && !i.isPaid && !/stream/i.test(i.id))];

  const insuranceItems = mineItems
    ? mineItems.filter((i) => i.category === 'Insurance' || /insur|policy|nominee/i.test(i.name || ''))
    : ITEMS.filter((i) => i.category === 'Insurance');
  const missingNomineeAccs = mineItems ? [] : ACCOUNTS.filter((a) => !a.nominee);
  const missingNomineePapers = papers.filter((p) => p.paper?.nominee === 'blank');
  const protectionCount = insuranceItems.length + missingNomineeAccs.length + missingNomineePapers.length;

  const recurringLeaks = mineItems
    ? mineItems.filter((i) => /sub|ott|stream|netflix|spotify|prime/i.test(`${i.name} ${i.provider}`))
    : ITEMS.filter((i) => i.id === 'stream' && !streamCancelled);

  const assetTotal = assetRows.reduce((s, r) => s + (r.amount || r.currentValue || 0), 0);
  const liabTotal = liabilityRows.reduce((s, r) => s + (r.amount || r.outstanding || 0), 0);
  const protCover = insuranceItems.reduce((s, r) => s + (r.cover || r.amount || 0), 0);
  const leakMonthly = recurringLeaks.reduce((s, r) => s + (r.amount || 0), 0);

  const cards = [
    {
      kicker: 'Assets',
      title: 'Home, bank savings, SIPs & found papers',
      total: assetRows.length ? inr(assetTotal) : '₹0',
      badgeCls: assetRows.length ? 'tag-ok' : 'tag',
      badgeText: assetRows.length ? `Active · ${assetRows.length} items` : 'Empty',
      rows: assetRows.slice(0, 3).map((r) => [r.name, inr(r.amount || r.currentValue || 0)]),
      emptyCopy: 'No assets scanned yet. Connect Gmail or show a cupboard deposit/share paper.',
      links: [
        ['View on map', 'brain.html?show=own'],
        ['Upload a paper', 'papers.html'],
        ['Connect Gmail', 'reads.html'],
      ],
    },
    {
      kicker: 'Liabilities & Dues',
      title: 'Cards, EMIs & upcoming bills',
      total: liabilityRows.length ? inr(liabTotal) : '₹0',
      badgeCls: liabilityRows.length ? 'tag-warn' : 'tag',
      badgeText: !mineItems && liabilityRows.length ? '1 EMI shortfall risk' : liabilityRows.length ? `${liabilityRows.length} open` : 'Empty',
      rows: liabilityRows.slice(0, 3).map((r) => [r.name.replace(' (bounce risk)', ''), inr(r.amount || r.outstanding || 0)]),
      emptyCopy: 'No cards, EMIs, or bills loaded yet. Connect Gmail or upload a statement.',
      links: [
        ['Reconcile dues', 'brain.html?show=out'],
        ['Connect Gmail', 'reads.html'],
        ['Upload a paper', 'papers.html'],
      ],
    },
    {
      kicker: 'Protection · Insurance & Nominees',
      title: 'Cover renewals & blank nominee gaps',
      total: protectionCount ? inr(protCover || 61500) : 'Not tracked',
      badgeCls: missingNomineeAccs.length || insuranceItems.length ? 'tag-warn' : protectionCount ? 'tag-ok' : 'tag',
      badgeText: protectionCount
        ? `${missingNomineeAccs.length + missingNomineePapers.length} missing nominee · ${insuranceItems.length} renewal`
        : 'Empty',
      rows: [
        ...insuranceItems.slice(0, 2).map((i) => [i.name, `$289 / ${inr(i.premium || i.amount)}`]),
        ...missingNomineeAccs.slice(0, 2).map((a) => [`No nominee: ${a.bank}`, inr(a.balance)]),
        ...missingNomineePapers.slice(0, 1).map((p) => [`No nominee: ${p.verdict.title}`, inr(p.verdict.amount || 0)]),
      ].slice(0, 3),
      emptyCopy: 'No policies or nominee checks recorded yet. Upload a policy bond or scan mail.',
      links: [
        ['Audit nominees', 'brain.html?check=david'],
        ['Upload policy paper', 'papers.html'],
        ['Connect Gmail', 'reads.html#m1'],
      ],
    },
    {
      kicker: 'Recurring Leaks · Subscriptions',
      title: 'Idle or forgotten auto-debits',
      total: recurringLeaks.length ? `${inr(leakMonthly)}/mo` : '₹0/mo',
      badgeCls: recurringLeaks.length ? 'tag-warn' : streamCancelled ? 'tag-ok' : 'tag',
      badgeText: recurringLeaks.length ? `${recurringLeaks.length} idle · ${inr(leakMonthly * 12)}/yr` : streamCancelled ? 'Cleared' : 'Empty',
      rows: recurringLeaks.slice(0, 3).map((l) => [`${l.name} (unused since Sep)`, `${inr(l.amount)}/mo`]),
      emptyCopy: streamCancelled
        ? 'StreamPlus marked for cancellation — saving ₹7,788/yr.'
        : 'No subscriptions scanned yet. Connect Gmail or upload a statement to spot leaks.',
      links: [
        ['Inspect email', 'reads.html#m4'],
        ['Connect Gmail', 'reads.html'],
        ['Upload statement', 'papers.html'],
      ],
    },
  ];

  gridEl.innerHTML = `
    <div class="cat-head">
      <h2 id="cat-h" class="sec-title">4-pillar household coverage</h2>
      <span class="row-s">Assets, dues, protection &amp; recurring leaks synced from Gmail and cupboard papers</span>
    </div>
    <div class="cat-grid">
      ${cards.map((c) => `
        <article class="panel cat-card">
          <div class="cat-card-top">
            <div>
              <p class="cat-kicker">${esc(c.kicker)}</p>
              <p class="cat-val mono">${esc(c.total)}</p>
              <p class="row-s">${esc(c.title)}</p>
            </div>
            <span class="tag ${c.badgeCls}">${esc(c.badgeText)}</span>
          </div>
          ${c.rows.length
            ? `<ul class="cat-list">${c.rows.map(([k, v]) => `<li><span>${esc(k)}</span><span class="mono">${esc(v)}</span></li>`).join('')}</ul>`
            : `<p class="cat-empty">${esc(c.emptyCopy)}</p>`}
          <div class="cat-links">
            ${c.links.map(([label, href]) => `<a href="${esc(href)}">${esc(label)}</a>`).join('')}
          </div>
        </article>
      `).join('')}
    </div>
  `;
}

renderCfoBrief();
renderCategoryParity();

// Presenter's reset: clears this demo's saved state in this browser only
$('[data-reset]')?.addEventListener('click', () => { Object.keys(localStorage).filter((k) => k.startsWith('saarthi.')).forEach((k) => localStorage.removeItem(k)); location.href = 'home.html'; scrollTo(0, 0); });

// Papers saved from the drawer
const ppHome = $('[data-papers-home]');
if (ppHome) {
  const list = store.get('papers', []).filter(p => p.verdict && !p.verdict.duplicateOf && p.verdict.bucket !== 'ask');
  if (list.length) {
    const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
    const check = list.filter(p => p.verdict.bucket === 'check').reduce((a, p) => a + (p.verdict.amount || 0), 0);
    $('[data-pp-lead]').textContent = check ? `${inr(check)} to check with a bank or person, from ${list.length} paper${list.length > 1 ? 's' : ''}.` : `${list.length} paper${list.length > 1 ? 's' : ''} read and kept with the family.`;
    $('[data-pp-rows]').innerHTML = list.slice(0, 4).map(p => `<li><div class="row-m"><span class="row-t">${esc(p.verdict.title)}</span><span class="row-s">${esc(p.verdict.next)}</span></div><span class="mono">${p.verdict.amount ? esc(inr(p.verdict.amount)) : ''}</span></li>`).join('');
    $('[data-pp-cta]').lastChild.textContent = 'Show more papers';
    $('#pp-h').innerHTML = check ? `The cupboard held <em>${inr(check)}</em>` : 'From the cupboard';
  }
}

const walMini = $('.wal-mini [data-wal-bal]');
if (walMini) accountReady.then(() => loadWallet()).then(w => { if (w && !w.error) walMini.textContent = usdf(w.balanceCents); }).catch(() => {});

// ---------- pay.html ----------
const payBtn = $('[data-pay-due]');
if (payBtn) {
  const msg = $('[data-pay-msg]');
  if (qp.get('cancelled')) msg.textContent = 'Payment cancelled. Nothing was charged.';
  payBtn.addEventListener('click', async () => {
    busy(payBtn, true); msg.textContent = 'Opening secure checkout…';
    try {
      const r = await authFetch('/api/billing/pay-due', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ due: DUE_ID, origin: location.origin, customer: customer() || undefined, payer: payer() }), ensureAuth: true });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.url) { goTop(data.url); return; }
      if (r.status === 503) { msg.textContent = 'Card payments are switched off here, so nothing was charged. You can pay on the insurer\'s own site.'; busy(payBtn, false); return; }
      msg.textContent = data.error || 'Checkout could not start. Try again.';
    } catch (err) { msg.textContent = err instanceof Error && err.message ? err.message : 'Sign-in or network error. Try again.'; }
    busy(payBtn, false);
  });
}

// ---------- done.html ----------
const doneAmt = $('[data-d="amount"]');
if (doneAmt) {
  const recordTask = () => {
    const tasks = store.get('tasks', []);
    if (tasks.some(t => t.id === DUE_ID)) return;
    tasks.push({ id: DUE_ID, saved: 42, at: Date.now() }); store.set('tasks', tasks);
    const c = customer();
    if (c) authFetch('/api/billing/usage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customer: c }) }).catch(() => {});
  };
  if (plan() === 'free') $('[data-free-upsell]').hidden = false;
  const fxEl = $('[data-sv-fx]'), fxNote = $('[data-sv-fx-note]');
  const sid = qp.get('session_id');
  const set = (k, v) => { const el = $(`[data-d="${k}"]`); if (el) el.textContent = v; };
  if (sid) {
    $('[data-billing-link]').href = 'paid.html?session_id=' + encodeURIComponent(sid);
    waitForAuthReady()
      .then(() => authFetch('/api/billing/status?session_id=' + encodeURIComponent(sid)))
      .then(r => r.json())
      .then(s => {
        if (s.amountTotal != null) set('amount', `${(s.amountTotal / 100).toFixed(2)} ${String(s.currency || '').toUpperCase()}`);
        const pd = s.presentment;
        if (fxEl && s.currency && String(s.currency).toLowerCase() !== 'usd' && s.amountTotal != null) { fxEl.textContent = `${(s.amountTotal / 100).toFixed(2)} ${String(s.currency).toUpperCase()}`; fxNote.textContent = `Charged in your currency at checkout${s.usdCents ? `, for a $${(s.usdCents / 100).toFixed(2)} bill` : ''} (${s.fxSource || 'live rate'}).`; }
        else if (fxEl && pd && pd.presentment_currency && String(pd.presentment_currency).toLowerCase() !== 'usd') { fxEl.textContent = `${(pd.presentment_amount / 100).toFixed(2)} ${String(pd.presentment_currency).toUpperCase()}`; fxNote.textContent = 'Shown and charged in your currency with the rate locked for 24 hours.'; }
        if (s.country) set('country', `Card billed in ${s.country}`);
        const ok = s.paymentStatus === 'paid';
        if (ok && s.customer) store.set('customer', s.customer);
        set('status', ok ? 'Paid' : (s.paymentStatus || s.status || 'Unknown'));
        if (ok) {
          recordTask();
          const user = getCurrentUser();
          if (user) {
            void saveBillingSummary(user.uid, {
              ...(s.customer ? { stripeCustomerId: s.customer } : {}),
              lastSessionId: sid,
            }).catch(() => {});
          }
        } else {
          $('[data-done-eyebrow]').textContent = 'Waiting for the payment';
        }
      })
      .catch(() => set('status', 'Could not reach payments'));
  } else {
    set('status', 'No payment found'); $('[data-done-eyebrow]').textContent = 'No payment yet';
  }
}

// ---------- wallet.html ----------
const walBig = $('.wal-big');
if (walBig) {
  const msg = $('[data-wal-msg]');
  const when = t => new Date(t * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const paint = w => {
    if (!w || w.error) return;
    walBig.textContent = usdf(w.balanceCents);
    $('[data-wal-granted]').textContent = usdf(w.grantedCents);
    $('[data-wal-tasks]').textContent = String(w.tasks);
    $('[data-wal-sub]').textContent = w.grantedCents ? `Covers about ${Math.floor(w.balanceCents / 10)} more tasks. Balance is your top-ups minus the tasks used.` : 'Top up to start paying as you go.';
    const g = $('[data-wal-grants]');
    if (w.grants && w.grants.length) g.innerHTML = w.grants.map(x => `<li><div class="row-m"><span class="row-t">${esc(usdf(x.cents))} credit grant</span><span class="row-s">${esc(when(x.created))} · created from ${x.via === 'webhook' ? 'the signed webhook' : 'a direct check'}</span></div><span class="tag tag-ok">Added</span></li>`).join('');
  };
  (async () => {
    await accountReady;
    const sid = qp.get('session_id');
    if (qp.get('cancelled')) msg.textContent = 'Top-up cancelled. Nothing was charged.';
    else if (qp.get('start') === 'payg' && !sid) msg.textContent = 'Pay as you go starts after your first top-up. Choose $10 or $25, pay, and the plan switches on once the payment is confirmed.';
    try {
      const w = await loadWallet(sid ? '&session_id=' + encodeURIComponent(sid) : '');
      if (w && w.error === 503) { msg.textContent = 'Card payments are switched off here.'; return; }
      paint(w);
      if (sid && w && w.fresh) {
        const lp = localPaid(w.fresh);
        msg.textContent = `Top-up confirmed: ${usdf(w.fresh.cents)} credit added${lp ? `, ${lp.text}` : ''}.`;
        if (plan() === 'free') store.set('plan', 'payg');
        paintPlan();
      }
    } catch { msg.textContent = 'Could not reach payments. Try again.'; }
  })();
  $$('[data-topup]').forEach(b => b.addEventListener('click', async () => {
    busy(b, true); msg.textContent = 'Opening secure checkout…';
    try {
      const r = await authFetch('/api/billing/topup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amount: b.dataset.topup, origin: location.origin, customer: customer() || undefined, payer: payer() }), ensureAuth: true });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.url) { goTop(d.url); return; }
      msg.textContent = r.status === 503 ? 'Card payments are switched off here.' : (d.error || 'Checkout could not start.');
    } catch (err) { msg.textContent = err instanceof Error && err.message ? err.message : 'Sign-in or network error. Try again.'; }
    busy(b, false);
  }));
  const tb = $('[data-task]');
  if (tb) tb.addEventListener('click', async () => {
    const c = customer();
    if (!c) { msg.textContent = 'Top up via Stripe first, so there is a balance to use.'; return; }
    const current = await loadWallet('', true).catch(() => null);
    if (!current || current.error || (current.balanceCents || 0) < 10) {
      msg.textContent = 'Top up via Stripe first, so there is a balance to use.';
      return;
    }
    busy(tb, true);
    try {
      const r = await authFetch('/api/billing/usage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customer: c }), ensureAuth: true });
      const d = await r.json().catch(() => ({}));
      msg.textContent = r.ok ? 'Task done. $0.10 drawn from the wallet.' : (d.error || 'Could not record the task.');
      paint(await loadWallet());
    } catch { msg.textContent = 'Network error. Try again.'; }
    busy(tb, false);
  });
}

// ---------- transactions.html ----------
const txList = $('[data-tx-list]');
if (txList) {
  const day = t => new Date(t * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const loadTx = async () => {
    await waitForAuthReady();
    if (!getCurrentUser()) {
      txList.innerHTML = '<li><div class="row-m"><span class="row-t">Sign in to view your payments</span><span class="row-s">Your payment receipts and billing status are private to your account.</span></div><button class="b b-line b-sm" type="button" data-tx-signin>Sign in with Google</button></li>';
      $('[data-tx-signin]')?.addEventListener('click', async () => {
        await ensureSignedIn().catch(() => null);
        void loadTx();
      });
      return;
    }
    const c = customer();
    try {
      const r = await authFetch('/api/billing/transactions' + (c ? '?customer=' + encodeURIComponent(c) : ''));
      if (r.status === 503) { txList.innerHTML = '<li><div class="row-m"><span class="row-t">Card payments are switched off here</span><span class="row-s">Payments appear here once they are switched on.</span></div></li>'; return; }
      const d = await r.json();
      const rows = d.transactions || [];
      $('[data-tx-scope]').textContent = 'Showing payments from your account.';
      if (!rows.length) { txList.innerHTML = '<li><div class="row-m"><span class="row-t">No payments yet</span><span class="row-s">Pay for a plan or a family bill and it appears here.</span></div></li>'; return; }
      txList.innerHTML = rows.map(t => `<li><span class="src-ico" aria-hidden="true"><svg class="ico ico-sm"><use href="../saarthi-ui/icons.svg#${t.kind === 'due' ? 'receipt' : t.kind === 'topup' ? 'plus' : 'card'}"/></svg></span><div class="row-m"><span class="row-t">${esc(t.label)}</span><span class="row-s">${esc(day(t.created))}${t.forWhom ? ' · for ' + esc(t.forWhom) : ''}${t.country ? ' · card in ' + esc(t.country) : ''}${(l => l ? ' · ' + esc(l.text) : '')(localPaid(t))}</span><span class="hooks">${(t.webhooks || []).length ? t.webhooks.map(h => `<span class="hook" title="${esc(h.id)}"><b>${h.source === 'webhook' ? 'signed' : 'server'}</b> ${esc(h.type)}</span>`).join('') : '<span class="hook">no webhook received by this server yet</span>'}</span></div><span class="mono" style="text-align:right">${esc(money(t.amount, t.currency))}<br><span class="tag ${t.paymentStatus === 'paid' ? 'tag-ok' : 'tag-warn'}">${t.paymentStatus === 'paid' ? 'Paid' : esc(t.paymentStatus)}</span></span></li>`).join('');
      const usd = rows.filter(t => t.paymentStatus === 'paid' && t.currency === 'usd').reduce((a, t) => a + (t.amount || 0), 0);
      $('[data-acct-total]').textContent = '$' + (usd / 100).toFixed(2);
      if (!c) { const mine = rows.find(t => t.kind === 'plan' && t.customer); if (mine && mine.customer) store.set('customer', mine.customer); }
    } catch { txList.innerHTML = '<li><div class="row-m"><span class="row-t">Could not reach payments</span><span class="row-s">Try again in a moment.</span></div></li>'; }
    const a = await accountReady;
    if (a && a.active) {
      $('[data-acct-plan]').textContent = PLAN_NAMES[a.plan] || 'Family';
      $('[data-acct-note]').textContent = 'Active subscription, confirmed.';
      if (a.nextBill) $('[data-acct-next]').textContent = new Date(a.nextBill * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
      const u = $('[data-upgrade]'); if (u) u.hidden = true;
    }
  };
  void loadTx();
}

// Show what the payer will be charged in their own currency as soon as they pick a country,
// and relabel the pay buttons and total in that currency, since Checkout charges that exact amount.
(() => {
  const sel = $('[data-payer]');
  if (!sel) return;
  // Arjun pays from London, so the pay page starts in GBP.
  if (!sel.value && !location.pathname.includes('wallet')) sel.value = 'GB';
  const hint = document.createElement('p'); hint.className = 'row-s'; hint.setAttribute('aria-live', 'polite'); hint.style.marginTop = '6px';
  sel.insertAdjacentElement('afterend', hint);
  const wallet = location.pathname.includes('wallet');
  const fmt = (cents, cur) => { try { return new Intl.NumberFormat('en', { style: 'currency', currency: cur.toUpperCase() }).format(cents / 100); } catch { return `${(cents / 100).toFixed(2)} ${cur.toUpperCase()}`; } };
  const fx = async (p, usdCents) => (await fetch(`/api/billing/fx?payer=${p}&usd_cents=${usdCents}`)).json();
  const payBtn = $('[data-pay-due]');
  const total = $('.bill-total .mono');
  const note = wallet ? null : $('.note span');
  const noteUsd = note ? note.textContent : '';
  const setBtn = (btn, text) => { if (!btn) return; const last = btn.lastChild; if (last && last.nodeType === 3) last.textContent = text; else btn.append(text); };
  const topups = [...document.querySelectorAll('[data-topup]')];
  const reset = () => {
    hint.textContent = 'Charged in USD.';
    setBtn(payBtn, 'Pay $289 securely');
    if (total) total.textContent = '$289.00 USD';
    if (note) note.textContent = noteUsd;
    topups.forEach((b) => setBtn(b, `Top up $${b.dataset.topup}`));
  };
  const show = async () => {
    const p = payer();
    if (!p) { reset(); return; }
    try {
      if (wallet) {
        const res = await Promise.all(topups.map((b) => fx(p, Number(b.dataset.topup) * 100)));
        res.forEach((f, i) => setBtn(topups[i], `Top up ${fmt(f.amount, f.currency)}`));
        const f = res[0];
        if (f) hint.textContent = `Top-ups are charged in ${String(f.currency).toUpperCase()} at checkout (1 USD = ${Number(f.rate).toFixed(4)} ${String(f.currency).toUpperCase()}, ${f.source}). Your wallet is credited in USD.`;
      } else {
        const f = await fx(p, 28900);
        const local = fmt(f.amount, f.currency);
        setBtn(payBtn, `Pay ${local} securely`);
        if (total) total.textContent = `$289.00 USD bill · you pay ${local}`;
        if (note) note.textContent = `You are charged exactly ${local} in ${String(f.currency).toUpperCase()}, so the payer sees no bank conversion fee. Saarthi pays the $289.00 bill back home.`;
        hint.textContent = `This $289.00 bill is charged as ${local} at checkout (1 USD = ${Number(f.rate).toFixed(4)} ${String(f.currency).toUpperCase()}, ${f.source}).`;
      }
    } catch { reset(); }
  };
  sel.addEventListener('change', show); show();
})();
