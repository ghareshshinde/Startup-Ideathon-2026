import './dates';
// Saarthi favicon on every app page.
(() => { if (document.querySelector('link[rel="icon"]')) return; const l = document.createElement('link'); l.rel = 'icon'; l.type = 'image/svg+xml'; l.href = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%230b1020'/%3E%3Ccircle cx='16' cy='16' r='6' fill='%23f2b65c'/%3E%3Cellipse cx='16' cy='16' rx='12.5' ry='4.6' fill='none' stroke='%23f2b65c' stroke-width='1.6' transform='rotate%28-24 16 16%29'/%3E%3C/svg%3E"; document.head.appendChild(l); })();
// Saarthi v2: onboarding wizard, plan state, pay-due flow, done receipt. No secrets here.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = {
  get: (k, d) => { try { const v = localStorage.getItem('saarthi.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('saarthi.' + k, JSON.stringify(v)); } catch {} },
};
const PLAN_NAMES = { free: 'Free', payg: 'Pay as you go', family: 'Family' };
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
// Stripe is the source of truth: if this browser has paid before, confirm the live subscription.
const accountReady = (async () => {
  const lock = () => { store.set('plan', 'free'); paintPlan(); return null; };
  const c = customer();
  // No Stripe customer from this browser's own checkout means no paid plan.
  if (!c) return lock();
  try {
    const r = await fetch('/api/billing/account?customer=' + encodeURIComponent(c));
    if (!r.ok) return lock();
    const a = await r.json();
    // The server reads Stripe: an active subscription, or a paid wallet top-up for Pay as you go.
    store.set('plan', PLAN_NAMES[a.plan] ? a.plan : (a.active ? 'family' : 'free'));
    paintPlan();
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
async function loadWallet(extra = '') {
  const c = customer();
  if (!c && !extra) return null;
  const r = await fetch('/api/billing/wallet?' + (c ? 'customer=' + encodeURIComponent(c) : '') + extra);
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

  // Step 1: connected sources
  const sources = store.get('sources', []);
  const mark = btn => { btn.textContent = 'Connected'; btn.classList.add('is-on'); btn.setAttribute('aria-pressed', 'true'); };
  $$('[data-connect]').forEach(btn => {
    const key = btn.dataset.connect;
    if (sources.includes(key)) mark(btn);
    btn.addEventListener('click', () => {
      if (sources.includes(key)) return;
      busy(btn, true);
      setTimeout(() => { busy(btn, false); sources.push(key); store.set('sources', sources); mark(btn); }, 700);
    });
  });
  const up = $('[data-upload]'), upMsg = $('[data-upload-msg]');
  if (up) up.addEventListener('change', () => {
    const f = up.files && up.files[0]; if (!f) return;
    store.set('upload', { name: f.name, at: Date.now() });
    upMsg.textContent = `Added "${f.name}". Open Reads to see what it says.`;
  });

  // Step 2: family
  const fam = store.get('family', [
    { name: 'Arjun', rel: 'You', city: 'London' },
    { name: 'Sunita', rel: 'Mom', city: 'Back home' },
    { name: 'Rajesh', rel: 'Dad', city: 'Back home' },
    { name: 'Riya', rel: 'Sister', city: 'At college' },
  ]);
  const list = $('[data-fam-list]');
  const render = () => {
    list.innerHTML = fam.map(p => `<li><span class="av${p.rel === 'You' ? ' av-abroad' : ''}" aria-hidden="true">${esc((p.name || '?')[0])}</span><div class="row-m"><span class="row-t">${esc(p.name)}</span><span class="row-s">${esc(p.rel || 'Family')} · ${esc(p.city || 'City not set')}</span></div></li>`).join('');
  };
  if (list) render();
  const form = $('[data-fam-form]'), famMsg = $('[data-fam-msg]');
  if (form) form.addEventListener('submit', e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    const name = String(d.name || '').trim();
    if (!name) { famMsg.textContent = 'Add a name first.'; form.querySelector('[name=name]').focus(); return; }
    fam.push({ name, rel: String(d.rel || '').trim(), city: String(d.city || '').trim() });
    store.set('family', fam); render(); form.reset();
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
      ? 'Start free'
      : v === 'payg'
      ? `Pay $${topupAmt()} with Stripe`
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
    if (v === 'free') { store.set('plan', 'free'); location.href = 'home.html?plan=free'; return; }
    busy(go, true);
    planMsg.textContent = 'Opening Stripe checkout…';
    try {
      const endpoint = v === 'payg' ? '/api/billing/topup' : '/api/billing/checkout';
      const payload = v === 'payg'
        ? { amount: topupAmt(), origin: location.origin, customer: customer() || undefined, cancelPath: '/saarthi/app/start.html?cancelled=1#plan' }
        : { plan: 'family', origin: location.origin, customer: customer() || undefined, cancelPath: '/saarthi/app/start.html?cancelled=1#plan' };
      const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.already) { store.set('plan', data.plan); location.href = 'home.html'; return; }
      if (r.ok && data.url) { goTop(data.url); return; }
      if (r.status === 503) { planMsg.textContent = 'Payments are not available right now, so paid plans stay locked. You can start free.'; busy(go, false); return; }
      planMsg.textContent = data.error || 'Checkout could not start. Try again.';
    } catch { planMsg.textContent = 'Network error. Try again.'; }
    busy(go, false);
  });
}

// ---------- home.html ----------
const savedTotal = $('[data-saved-total]');
if (savedTotal) accountReady.then(() => { const p = plan(); $('[data-plan-name]').textContent = PLAN_NAMES[p]; if (p !== 'free') { const u = $('[data-upgrade]'); if (u) u.hidden = true; } });
if (savedTotal) {
  const p = plan(), tasks = store.get('tasks', []);
  const sum = tasks.reduce((a, t) => a + (t.saved || 0), 0);
  savedTotal.textContent = '$' + sum;
  if (tasks.length) $('[data-saved-note]').textContent = `From ${tasks.length} completed task${tasks.length > 1 ? 's' : ''}. Estimates.`;
  $('[data-plan-name]').textContent = PLAN_NAMES[p];
  $('[data-task-count]').textContent = p === 'free' ? `${tasks.length} of 3` : String(tasks.length);
  if (p !== 'free') { const u = $('[data-upgrade]'); if (u) u.hidden = true; }
  if (tasks.some(t => t.id === DUE_ID)) {
    const due = $('.due');
    if (due) due.outerHTML = `<section class="panel pad" aria-label="Done"><p class="eyebrow2">Done · for Mom, back home</p><p class="row-t" style="margin-top:8px">Mom's health insurance is renewed. Nothing else needs you today.</p></section>`;
  }
  const t = $('[data-today]');
  if (t) t.textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const rb = $('[data-remind]');
  if (rb) rb.addEventListener('click', () => { window.open('https://wa.me/?text=' + encodeURIComponent("Dad, Mom's health cover renewal is due this week. Can you try it once more on the insurer's site? Arjun"), '_blank', 'noopener'); $('[data-remind-msg]').textContent = 'Opened WhatsApp with the message ready. Pick Dad and send.'; });
}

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
      const r = await fetch('/api/billing/pay-due', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ due: DUE_ID, origin: location.origin, customer: customer() || undefined, payer: payer() }) });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.url) { goTop(data.url); return; }
      if (r.status === 503) { msg.textContent = 'Card payments are switched off here, so nothing was charged. You can pay on the insurer\'s own site.'; busy(payBtn, false); return; }
      msg.textContent = data.error || 'Checkout could not start. Try again.';
    } catch { msg.textContent = 'Network error. Try again.'; }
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
    // One completed task = one Stripe meter event (sent once, not on reload).
    const c = customer(); if (c) fetch('/api/billing/usage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customer: c }) }).catch(() => {});
  };
  if (plan() === 'free') $('[data-free-upsell]').hidden = false;
  const fxEl = $('[data-sv-fx]'), fxNote = $('[data-sv-fx-note]');
  const sid = qp.get('session_id');
  const set = (k, v) => { const el = $(`[data-d="${k}"]`); if (el) el.textContent = v; };
  if (sid) {
    $('[data-billing-link]').href = 'paid.html?session_id=' + encodeURIComponent(sid);
    fetch('/api/billing/status?session_id=' + encodeURIComponent(sid)).then(r => r.json()).then(s => {
      if (s.amountTotal != null) set('amount', `${(s.amountTotal / 100).toFixed(2)} ${String(s.currency || '').toUpperCase()}`);
      const pd = s.presentment;
      if (fxEl && s.currency && String(s.currency).toLowerCase() !== 'usd' && s.amountTotal != null) { fxEl.textContent = `${(s.amountTotal / 100).toFixed(2)} ${String(s.currency).toUpperCase()}`; fxNote.textContent = `Charged in your currency at checkout${s.usdCents ? `, for a $${(s.usdCents / 100).toFixed(2)} bill` : ''} (${s.fxSource || 'live rate'}).`; }
      else if (fxEl && pd && pd.presentment_currency && String(pd.presentment_currency).toLowerCase() !== 'usd') { fxEl.textContent = `${(pd.presentment_amount / 100).toFixed(2)} ${String(pd.presentment_currency).toUpperCase()}`; fxNote.textContent = 'Shown and charged in your currency with the rate locked for 24 hours.'; }
      if (s.country) set('country', `Card billed in ${s.country}`);
      const ok = s.paymentStatus === 'paid';
      if (ok && s.customer) store.set('customer', s.customer);
      set('status', ok ? 'Paid' : (s.paymentStatus || s.status || 'Unknown'));
      if (ok) recordTask(); else $('[data-done-eyebrow]').textContent = 'Waiting for the payment';
    }).catch(() => set('status', 'Could not reach payments'));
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
      const r = await fetch('/api/billing/topup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amount: b.dataset.topup, origin: location.origin, customer: customer() || undefined, payer: payer() }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.url) { goTop(d.url); return; }
      msg.textContent = r.status === 503 ? 'Card payments are switched off here.' : (d.error || 'Checkout could not start.');
    } catch { msg.textContent = 'Network error. Try again.'; }
    busy(b, false);
  }));
  const tb = $('[data-task]');
  if (tb) tb.addEventListener('click', async () => {
    const c = customer();
    if (!c) { msg.textContent = 'Top up via Stripe first, so there is a balance to use.'; return; }
    const current = await loadWallet().catch(() => null);
    if (!current || current.error || (current.balanceCents || 0) < 10) {
      msg.textContent = 'Top up via Stripe first, so there is a balance to use.';
      return;
    }
    busy(tb, true);
    try {
      const r = await fetch('/api/billing/usage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customer: c }) });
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
  (async () => {
    const c = customer();
    try {
      const r = await fetch('/api/billing/transactions' + (c ? '?customer=' + encodeURIComponent(c) : ''));
      if (r.status === 503) { txList.innerHTML = '<li><div class="row-m"><span class="row-t">Card payments are switched off here</span><span class="row-s">Payments appear here once they are switched on.</span></div></li>'; return; }
      const d = await r.json();
      const rows = d.transactions || [];
      $('[data-tx-scope]').textContent = d.scope === 'customer' ? 'Showing payments from your account.' : 'Showing recent Saarthi payments.';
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
  })();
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
