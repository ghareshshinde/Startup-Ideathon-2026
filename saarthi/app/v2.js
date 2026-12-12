// Saarthi v2: onboarding wizard, plan state, pay-due flow, done receipt. No secrets here.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = {
  get: (k, d) => { try { const v = localStorage.getItem('saarthi.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('saarthi.' + k, JSON.stringify(v)); } catch {} },
};
const PLAN_NAMES = { free: 'Free', plus: 'Plus', family: 'Family' };
const qp = new URLSearchParams(location.search);
if (PLAN_NAMES[qp.get('plan')]) store.set('plan', qp.get('plan'));
const plan = () => { const p = store.get('plan', 'free'); return PLAN_NAMES[p] ? p : 'free'; };

function busy(btn, on) { if (!btn) return; btn.setAttribute('aria-busy', on ? 'true' : 'false'); btn.disabled = !!on; }
function goTop(url) {
  // Stripe Checkout refuses to run inside an iframe (e.g. the AI Studio preview), so leave the frame.
  if (window.top !== window.self) {
    try { window.top.location.href = url; return; } catch (e) {}
    if (window.open(url, '_blank', 'noopener')) return;
  }
  location.href = url;
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const customer = () => { const c = store.get('customer', ''); return /^cus_[A-Za-z0-9]+$/.test(c) ? c : ''; };
const paintPlan = () => $$('[data-plan-tag]').forEach(el => { el.textContent = PLAN_NAMES[plan()] + ' plan'; });
paintPlan();
// Stripe is the source of truth: if this browser has paid before, confirm the live subscription.
const accountReady = (async () => {
  let c = customer();
  try {
    if (!c) {
      // Demo sandbox has one family: adopt the latest paid plan's Stripe customer so a new preview URL still knows you paid.
      const t = await fetch('/api/billing/transactions');
      if (!t.ok) return null;
      const mine = ((await t.json()).transactions || []).find(x => x.kind === 'plan' && x.paymentStatus === 'paid' && x.customer);
      if (!mine) return null;
      c = mine.customer; store.set('customer', c);
    }
    const r = await fetch('/api/billing/account?customer=' + encodeURIComponent(c));
    if (!r.ok) return null;
    const a = await r.json();
    store.set('plan', a.active ? (PLAN_NAMES[a.plan] ? a.plan : 'family') : (plan() === 'free' ? 'free' : 'free'));
    paintPlan();
    return a;
  } catch { return null; }
})();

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

  // Step 1: sources (simulated in the demo)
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
    upMsg.textContent = `Read "${f.name}". Found 1 item: a health insurance renewal due 15 Dec.`;
  });

  // Step 2: family
  const fam = store.get('family', [
    { name: 'Aarav', rel: 'You', city: 'Toronto' },
    { name: 'Sunita', rel: 'Mummy', city: 'Pune' },
    { name: 'Rajesh', rel: 'Papa', city: 'Pune' },
    { name: 'Rohan', rel: 'Brother', city: 'Bengaluru' },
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

  // Step 3: plan
  const go = $('[data-plan-go]'), planMsg = $('[data-plan-msg]');
  const arrow = ' <svg class="ico ico-sm" aria-hidden="true"><use href="../saarthi-ui/icons.svg#arrow-right"/></svg>';
  const label = () => {
    const v = $('input[name="plan2"]:checked').value;
    go.innerHTML = (v === 'free' ? 'Start free' : 'Continue to secure checkout') + arrow;
  };
  $$('input[name="plan2"]').forEach(r => r.addEventListener('change', label));
  const paidNote = () => {
    const p = plan();
    if (p === 'free') return;
    const r = $(`input[name="plan2"][value="${p}"]`); if (r) { r.checked = true; label(); }
    planMsg.textContent = `You're already on ${PLAN_NAMES[p]}. Payment confirmed by Stripe, nothing more to pay.`;
    go.innerHTML = 'Go to your family' + arrow;
    go.dataset.paid = '1';
  };
  paidNote(); accountReady.then(paidNote);
  if (qp.get('cancelled')) planMsg.textContent = 'Checkout cancelled. Nothing was charged.';
  if (go) go.addEventListener('click', async () => {
    if (go.dataset.paid) { location.href = 'home.html'; return; }
    const v = $('input[name="plan2"]:checked').value;
    if (v === 'free') { store.set('plan', 'free'); location.href = 'home.html?plan=free'; return; }
    busy(go, true); planMsg.textContent = 'Opening Stripe checkout…';
    try {
      const r = await fetch('/api/billing/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: v, origin: location.origin, customer: customer() || undefined }) });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.already) { store.set('plan', data.plan); location.href = 'home.html'; return; }
      if (r.ok && data.url) { goTop(data.url); return; }
      if (r.status === 503) { store.set('plan', v); location.href = 'paid.html?demo=1&plan=' + v; return; }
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
  if (tasks.some(t => t.id === 'mummy-health-renewal')) {
    const due = $('.due');
    if (due) due.outerHTML = `<section class="panel pad" aria-label="Done"><p class="eyebrow2">Done · for Mummy in Pune</p><p class="row-t" style="margin-top:8px">Mummy's health insurance is renewed. Nothing else needs you today.</p></section>`;
  }
  const t = $('[data-today]');
  if (t) t.textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const rb = $('[data-remind]');
  if (rb) rb.addEventListener('click', () => { $('[data-remind-msg]').textContent = 'Demo: Papa would get this on WhatsApp. Nothing was sent.'; });
}

// ---------- pay.html ----------
const payBtn = $('[data-pay-due]');
if (payBtn) {
  const msg = $('[data-pay-msg]');
  if (qp.get('cancelled')) msg.textContent = 'Payment cancelled. Nothing was charged.';
  payBtn.addEventListener('click', async () => {
    busy(payBtn, true); msg.textContent = 'Opening Stripe checkout…';
    try {
      const r = await fetch('/api/billing/pay-due', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ due: 'mummy-health-renewal', origin: location.origin, customer: customer() || undefined }) });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.url) { goTop(data.url); return; }
      if (r.status === 503) { location.href = 'done.html?demo=1'; return; }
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
    if (!tasks.some(t => t.id === 'mummy-health-renewal')) { tasks.push({ id: 'mummy-health-renewal', saved: 18, at: Date.now() }); store.set('tasks', tasks); }
  };
  if (plan() === 'free') $('[data-free-upsell]').hidden = false;
  const sid = qp.get('session_id');
  const set = (k, v) => { const el = $(`[data-d="${k}"]`); if (el) el.textContent = v; };
  if (qp.get('demo')) {
    set('status', 'Demo, Stripe keys not set'); $('[data-done-eyebrow]').textContent = 'Demo receipt'; recordTask();
  } else if (sid) {
    $('[data-billing-link]').href = 'paid.html?session_id=' + encodeURIComponent(sid);
    fetch('/api/billing/status?session_id=' + encodeURIComponent(sid)).then(r => r.json()).then(s => {
      if (s.amountTotal != null) set('amount', `${(s.amountTotal / 100).toFixed(2)} ${String(s.currency || '').toUpperCase()}`);
      if (s.country) set('country', `Card billed in ${s.country}`);
      const ok = s.paymentStatus === 'paid';
      if (ok && s.customer) store.set('customer', s.customer);
      set('status', ok ? 'Paid' : (s.paymentStatus || s.status || 'Unknown'));
      if (ok) recordTask(); else $('[data-done-eyebrow]').textContent = 'Waiting for Stripe';
    }).catch(() => set('status', 'Could not reach Stripe'));
  } else {
    set('status', 'No payment found'); $('[data-done-eyebrow]').textContent = 'No payment yet';
  }
}

// ---------- transactions.html ----------
const txList = $('[data-tx-list]');
if (txList) {
  const money = (c, cur) => (c == null ? '' : `${(c / 100).toFixed(2)} ${String(cur || '').toUpperCase()}`);
  const day = t => new Date(t * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  (async () => {
    const c = customer();
    try {
      const r = await fetch('/api/billing/transactions' + (c ? '?customer=' + encodeURIComponent(c) : ''));
      if (r.status === 503) { txList.innerHTML = '<li><div class="row-m"><span class="row-t">Stripe keys are not set</span><span class="row-s">Payments show here once the server has test keys.</span></div></li>'; return; }
      const d = await r.json();
      const rows = d.transactions || [];
      $('[data-tx-scope]').textContent = d.scope === 'customer' ? 'Showing payments from your Stripe customer record.' : 'Showing recent Saarthi payments in this Stripe sandbox.';
      if (!rows.length) { txList.innerHTML = '<li><div class="row-m"><span class="row-t">No payments yet</span><span class="row-s">Pay for a plan or a family bill and it appears here.</span></div></li>'; return; }
      txList.innerHTML = rows.map(t => `<li><span class="src-ico" aria-hidden="true"><svg class="ico ico-sm"><use href="../saarthi-ui/icons.svg#${t.kind === 'due' ? 'receipt' : 'card'}"/></svg></span><div class="row-m"><span class="row-t">${esc(t.label)}</span><span class="row-s">${esc(day(t.created))}${t.forWhom ? ' · for ' + esc(t.forWhom) : ''}${t.country ? ' · card in ' + esc(t.country) : ''}</span></div><span class="mono" style="text-align:right">${esc(money(t.amount, t.currency))}<br><span class="tag ${t.paymentStatus === 'paid' ? 'tag-ok' : 'tag-warn'}">${t.paymentStatus === 'paid' ? 'Paid' : esc(t.paymentStatus)}</span></span></li>`).join('');
      const usd = rows.filter(t => t.paymentStatus === 'paid' && t.currency === 'usd').reduce((a, t) => a + (t.amount || 0), 0);
      $('[data-acct-total]').textContent = '$' + (usd / 100).toFixed(2);
      if (!c) { const mine = rows.find(t => t.kind === 'plan' && t.customer); if (mine && mine.customer) store.set('customer', mine.customer); }
    } catch { txList.innerHTML = '<li><div class="row-m"><span class="row-t">Could not reach Stripe</span><span class="row-s">Try again in a moment.</span></div></li>'; }
    const a = await accountReady;
    if (a && a.active) {
      $('[data-acct-plan]').textContent = PLAN_NAMES[a.plan] || 'Family';
      $('[data-acct-note]').textContent = 'Active subscription, confirmed by Stripe.';
      if (a.nextBill) $('[data-acct-next]').textContent = new Date(a.nextBill * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
      const u = $('[data-upgrade]'); if (u) u.hidden = true;
    }
  })();
}
