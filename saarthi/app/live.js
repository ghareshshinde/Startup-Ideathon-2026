/* Live wiring for the Saarthi family pages: Stripe test checkout, signed webhook status,
 * usage meter, and Gemini reads and answers. Falls back to the designed demo values when the
 * server has no Stripe or Gemini keys, and says so on the page. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ICON = (id) => `<svg class="ico" aria-hidden="true"><use href="../saarthi-ui/icons.svg#${id}"/></svg>`;
const KEY = 'saarthi.session';
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const money = (cents, cur = 'usd') => new Intl.NumberFormat('en-US', { style: 'currency', currency: cur.toUpperCase() }).format((cents || 0) / 100);
const when = (sec, opts) => new Date(sec * 1000).toLocaleString('en-IN', opts);

async function api(path, body) {
  const r = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data };
}

/* Plan: open Stripe hosted Checkout */
const pay = $('[data-checkout]');
if (pay) {
  const msg = $('[data-f="checkout-msg"]');
  const say = (t) => { msg.hidden = false; msg.innerHTML = `${ICON('alert')}<span>${esc(t)}</span>`; };
  if (new URLSearchParams(location.search).has('cancelled')) say('Checkout was cancelled. Nothing was charged.');
  pay.addEventListener('click', async (e) => {
    e.preventDefault();
    const plan = $('input[name="plan"]:checked')?.dataset.name === 'Plus' ? 'plus' : 'family';
    pay.setAttribute('aria-busy', 'true');
    const { ok, status, data } = await api('/api/billing/checkout', { plan, origin: location.origin });
    pay.removeAttribute('aria-busy');
    if (ok && data.url) {
      // Stripe Checkout refuses to run inside an iframe (e.g. the AI Studio preview), so leave the frame.
      if (window.top !== window.self) {
        try { window.top.location.href = data.url; return; } catch (e) {}
        if (window.open(data.url, '_blank', 'noopener')) { say('Checkout opened in a new tab.'); return; }
      }
      location.href = data.url; return;
    }
    if (status === 503) { say('Payments are not available right now, so paid plans stay locked. You can start free.'); return; }
    say(data.error || 'Checkout could not start. Try again.');
  });
}

/* Paid: real receipt and the webhook events Stripe signed */
const events = $('[data-f="events"]');
if (events) {
  const sid = new URLSearchParams(location.search).get('session_id');
  if (sid) localStorage.setItem(KEY, sid);
  const set = (f, html) => { const el = $(`[data-f="${f}"]`); if (el) el.innerHTML = html; };
  const row = (icon, title, sub, cls = '') => `<li class="${cls}"><span class="node">${ICON(icon)}</span><div class="row-main">${title}<span class="row-sub num">${esc(sub)}</span></div></li>`;
  const label = { 'checkout.session.completed': 'Checkout completed', 'customer.subscription.created': 'Subscription created', 'invoice.paid': 'First invoice paid' };
  let tries = 0;
  const load = async () => {
    const { ok, data } = await api(`/api/billing/status?session_id=${encodeURIComponent(sid)}`);
    if (!ok) { set('mode', `${ICON('alert')}Demo receipt`); return; }
    set('mode', `${ICON('receipt')}Stripe test mode`);
    set('livepill', `${ICON('signal')}Live`);
    set('plan', data.plan === 'plus' ? 'Plus, monthly' : 'Family, monthly');
    set('paid', when(data.created, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }));
    if (data.nextBill) set('next', when(data.nextBill, { day: 'numeric', month: 'short', year: 'numeric' }));
    set('amount', `${money(data.amountTotal, data.currency)} ${String(data.currency || '').toUpperCase()}`);
    const paid = data.paymentStatus === 'paid';
    if (paid) { try { localStorage.setItem('saarthi.plan', JSON.stringify(data.plan === 'plus' ? 'plus' : 'family')); if (data.customer) localStorage.setItem('saarthi.customer', JSON.stringify(data.customer)); } catch (e) {} }
    set('paypill', `${ICON(paid ? 'check' : 'clock')}${paid ? 'Payment confirmed' : 'Payment pending'}`);
    const verified = data.events || [];
    const fromApi = data.apiEvents || [];
    let html = verified.map((e) => row('check', `<span class="code">${esc(e.type)}</span>`, `${label[e.type] || 'Event'}, ${when(e.created, { timeStyle: 'medium' })}, signature verified`)).join('');
    if (!verified.length) {
      html = fromApi.map((e) => row('clock', `<span class="code">${esc(e.type)}</span>`, `Seen in Stripe at ${when(e.created, { timeStyle: 'medium' })}, waiting for the signed webhook`, 'wait')).join('')
        || row('clock', '<span>Waiting for Stripe to confirm</span>', 'The signed webhook usually lands in a few seconds', 'wait');
    } else if (verified.some((e) => e.type === 'checkout.session.completed')) {
      html += row('check', '<span>Saarthi switched on 3 people back home</span>', 'Dad, Mom and Sam');
    }
    events.innerHTML = html;
    set('usage', `${data.tasks} task${data.tasks === 1 ? '' : 's'}, ${money(data.usageCents)}`);
    const meter = $('[data-f="meter"]');
    if (meter) { meter.firstElementChild.style.width = `${Math.max(2, Math.min(100, data.tasks * 10))}%`; meter.setAttribute('aria-label', `${data.tasks} completed tasks this month`); }
    if (!verified.length && ++tries < 10) setTimeout(load, 3000);
  };
  if (sid) load();
  else events.insertAdjacentHTML('afterend', `<p class="hint" style="margin-top:10px">${ICON('alert')}<span>Sample events. Pay in Stripe test mode to see the real, signed ones.</span></p>`);
}

/* Family home: each completed task is reported to the Stripe meter */
const doneBtns = $$('[data-mark-done]');
if (doneBtns.length) {
  const sid = localStorage.getItem(KEY);
  let tasks = 2;
  const paint = (n, cents) => {
    const set = (f, t) => { const el = $(`[data-f="${f}"]`); if (el) el.textContent = t; };
    set('usage-stat', money(cents));
    set('usage-stat-label', `${n} task${n === 1 ? '' : 's'} done this month`);
    set('usage-kv', `${n} x $0.10 = ${money(cents)}`);
    set('bill-kv', `${money(999 + cents)} so far`);
  };
  if (sid) api(`/api/billing/status?session_id=${encodeURIComponent(sid)}`).then(({ ok, data }) => { if (ok) { tasks = data.tasks; paint(tasks, data.usageCents); } });
  doneBtns.forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    const card = b.closest('.person');
    let n = tasks + 1, cents = n * 10;
    if (sid) {
      const { ok, data } = await api('/api/billing/usage', { sessionId: sid });
      if (ok) { n = data.tasks; cents = data.usageCents; }
    }
    tasks = n; paint(n, cents);
    b.innerHTML = `${ICON('check')}Done, $0.10 added`;
    const pill = card?.querySelector('.pill');
    if (pill) { pill.className = 'pill pill-ok'; pill.innerHTML = `${ICON('check')}Done`; }
  }));
}

/* Reads: Gemini reads the letter on screen */
const found = $('[data-f="found"]');
if (found) {
  const paper = $('[data-f="paper"]');
  const tag = $('[data-f="readby"]');
  api('/api/family/read', { text: paper?.innerText || '' }).then(({ ok, data }) => {
    if (!ok) return;
    for (const k of ['owner', 'nextStep', 'dueBy', 'where']) { const el = $(`[data-k="${k}"]`, found); if (el && data[k]) el.textContent = data[k]; }
    if (tag) tag.textContent = data.readBy === 'gemini' ? '(live)' : '(demo, Gemini key not set)';
  });
}

/* Ask: voice  or typed question, answered by Gemini from the family records */
const thread = $('[data-f="thread"]');
if (thread) {
  const form = $('[data-f="ask-form"]');
  const mic = $('.mic');
  const orb = () => window.__app?.orbs?.[0];
  const bubble = (who, html) => { const d = document.createElement('div'); d.className = `bubble ${who}`; d.innerHTML = html; thread.appendChild(d); d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return d; };
  const ask = async (q, lang) => {
    if (!q.trim()) return;
    bubble('me', `<span class="avatar sm" aria-hidden="true">A</span><div class="say"><span class="row-sub">You</span><p>${esc(q)}</p></div>`);
    const a = bubble('ai pending', `<span class="ai-mark" aria-hidden="true"></span><div class="say"><span class="row-sub">Saarthi</span><p>Checking the family's papers</p></div>`);
    orb()?.setMode('listen');
    const language = lang || (/[ऀ-ॿ]/.test(q) ? 'hi' : 'en');
    const { data } = await api('/api/family/ask', { question: q, language });
    a.classList.remove('pending');
    a.innerHTML = `<span class="ai-mark" aria-hidden="true"></span><div class="say"><span class="row-sub">Saarthi${data.readBy === 'demo' ? ', demo answer' : ''}</span><p ${language === 'hi' ? 'lang="hi"' : ''}>${esc(data.answer || data.error || 'Sorry, try again.')}</p>${language === 'hi' && data.answerEn ? `<span class="en">${esc(data.answerEn)}</span>` : ''}${data.source ? `<span class="chip">${ICON('doc')}${esc(data.source)}</span>` : ''}</div>`;
    orb()?.setMode('done');
  };
  form?.addEventListener('submit', (e) => { e.preventDefault(); const i = form.q; ask(i.value); i.value = ''; });
  $$('.suggest button').forEach((b) => b.addEventListener('click', () => ask(b.textContent, 'en')));

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (mic && SR) {
    let rec = null;
    mic.addEventListener('click', () => {
      if (mic.getAttribute('aria-pressed') !== 'true') { rec?.stop(); return; }
      rec = new SR(); rec.lang = 'hi-IN'; rec.interimResults = false;
      rec.onresult = (e) => ask(e.results[0][0].transcript, 'hi');
      rec.onend = () => { if (mic.getAttribute('aria-pressed') === 'true') mic.click(); };
      rec.start();
    });
  }
}

/* ---------- setup: add a family member (kept in this browser) ---------- */
const famList = $('[data-f="family"]');
const addForm = $('[data-add-member]');
const FAM_KEY = 'saarthi.family.extra';
function famRow(m, fresh) {
  const li = document.createElement('li');
  li.className = 'row' + (fresh ? ' row-new' : '');
  li.innerHTML = `<span class="avatar sm" aria-hidden="true">${esc(m.name[0].toUpperCase())}</span><div class="row-main"><span class="row-title">${esc(m.name)}</span><span class="row-sub">${esc(m.rel)}${m.city ? ', ' + esc(m.city) : ''}</span></div><span class="chip">${ICON('language').replace('class="ico"', 'class="ico ico-sm"')}${esc(m.lang)}</span>`;
  return li;
}
if (famList) {
  const saved = JSON.parse(localStorage.getItem(FAM_KEY) || '[]');
  saved.forEach((m) => famList.appendChild(famRow(m)));
}
if (addForm && famList) {
  addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#f-name').value.trim();
    const status = $('[data-f="added"]');
    if (!name) { $('#f-name').focus(); if (status) status.textContent = 'Add a name first.'; return; }
    const m = { name, rel: $('#f-rel').value, city: $('#f-city').value.trim(), lang: $('#f-lang').value };
    famList.appendChild(famRow(m, true));
    const saved = JSON.parse(localStorage.getItem(FAM_KEY) || '[]');
    saved.push(m); localStorage.setItem(FAM_KEY, JSON.stringify(saved));
    addForm.reset();
    if (status) status.textContent = `${name} added. ${famList.children.length} people in the family. Continue to plan when ready.`;
  });
}
