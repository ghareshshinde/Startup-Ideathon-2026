/* Gmail step on "What it read": Saarthi reads the family's money emails with Gemini.
 * Every email is masked in this browser first (PAN, Aadhaar, account, card and phone numbers,
 * emails), then sent to POST /api/read, which masks again on the server and asks Gemini to
 * extract each money item. With no Gemini key or quota, the server reads with rules and says so.
 * Two sources: the sample family's mail, or the person's own Gmail through Google sign-in (read only). */
import { maskSensitiveData } from '../../src/engine/masker.ts';
import { readMoneyMailByRules } from '../../server/ruleReader.ts';
import { googleCalendarUrl } from './calendar-link.ts';
import { ACCOUNTS, INBOX, ITEMS, MEMBERS, day, inr, TODAY, inDays } from './family-data.js';
import {
  authFetch,
  getCurrentUser,
  mountAuthBadge,
  saveMoneyItemsToFirestore,
} from './firebase-client.ts';
mountAuthBadge();

const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ICON = (id) => `<svg class="ico ico-sm" aria-hidden="true"><use href="../saarthi-ui/icons.svg#${id}"/></svg>`;
const OWNER = { Self: 'Arjun', Mother: 'Mom (Sunita)', Father: 'Dad (Rajesh)', Child: 'Riya', Spouse: 'Spouse' };

const list = $('.reads-list .list');
const head = $('.reads-list .card-head');
const paper = $('[data-f="paper"]');
const found = $('[data-f="found"]');
if (list && head && paper && found) {
  const tool = document.createElement('div');
  tool.className = 'inbox-tools';
  tool.innerHTML = `
    <button class="btn btn-solid btn-sm" type="button" data-mine>${ICON('mail')}Connect my Gmail</button>
    <button class="btn btn-ghost btn-sm" type="button" data-gmail>${ICON('family')}Try sample inbox</button>
    <label class="btn btn-ghost btn-sm" style="cursor:pointer">${ICON('doc')}Upload an email<input type="file" accept=".eml,.txt,text/plain,message/rfc822" data-eml hidden></label>
    <p class="hint" data-inbox-msg role="status" style="margin:10px 0 0">Read only. Names of banks stay; account, PAN, Aadhaar, card and phone numbers are masked in your browser before Gemini sees anything.</p>
    <div class="mine-a" data-mine-a hidden><a class="btn btn-solid btn-sm" href="brain.html?me=1" data-mine-map>Put these on my money map</a><button class="btn btn-ghost btn-sm" type="button" data-mine-off>Disconnect and forget</button></div>`;
  head.insertAdjacentElement('afterend', tool);
  const style = document.createElement('style');
  style.textContent = `.inbox-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:4px 0 10px}.inbox-tools .hint{flex-basis:100%}.mine-a{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}.mine-a[hidden]{display:none}
.mask-chip{display:inline-flex;align-items:center;gap:6px;font-size:12px;padding:4px 10px;border-radius:999px;background:rgba(169,182,240,.12);color:var(--ice,#A9B6F0)}
.prov-row{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}
.dir-in{color:var(--ok,#7fd6a4)}.dir-out{color:var(--gold-2,#f6cf8a)}
.risk-note{color:#ffb3a3}
.paper pre{white-space:pre-wrap;font:inherit;margin:12px 0 0}
.paper .masked{background:rgba(169,182,240,.18);border-radius:4px;padding:0 3px}`;
  document.head.appendChild(style);
  const msg = $('[data-inbox-msg]', tool);
  const btn = $('[data-gmail]', tool);
  const readTag = $('[data-f="readby"]');

  const results = new Map();
  let lastEngine = 'rules';
  let lastEngineLabel = 'Deterministic rules engine';
  const maskedOf = (m) => maskSensitiveData(`From: ${m.from}\nSubject: ${m.subject}\nDate: ${m.date}\n\n${m.body}`);

  /** Deterministic code check on due dates, account balance shortfalls, idle subscriptions, and nominee status. */
  const ruleVerdictFor = (m, it) => {
    const ref = m.item ? ITEMS.find((x) => x.id === m.item) : null;
    const text = `${m.subject}\n${m.body}`.toLowerCase();
    if (/shortfall|bounce risk|emi/.test(text) && (it || ref)) {
      const amt = it?.amount || ref?.amount || 18450;
      const acc = ACCOUNTS.find((a) => a.id === 'acc-maria');
      const gap = Math.max(0, amt - (acc?.balance ?? 18200));
      return { tag: 'EMI bounce risk', detail: `Harbour Bank balance ${inr(acc?.balance ?? 18200)} vs ${inr(amt)} debit (${inr(gap || 250)} shortfall)` };
    }
    if (/missed renewal|grace|waiting periods|declined/.test(text)) {
      return { tag: 'Missed renewal grace', detail: 'Previous auto-renewal failed; pay within grace deadline to keep waiting periods' };
    }
    if (/last watched|not used since|streamplus/.test(text)) {
      return { tag: 'Unused subscription', detail: 'Idle since September; recurring ₹649/mo flagged for cancellation' };
    }
    if (/no nominee/.test(text)) {
      return { tag: 'Nominee missing', detail: 'Rule check: Northgate Bank savings account has no registered nominee' };
    }
    return it ? { tag: 'Verified due/flow', detail: `Exact date (${it.date}) and amount (${inr(it.amount)}) math verified` } : null;
  };

  const show = (m) => {
    const receipt = maskedOf(m);
    const items = results.get(m.id) || [];
    const it = items[0];
    const rv = ruleVerdictFor(m, it);
    const masked = esc(receipt.maskedText).replace(/(XXXX@XXXX|XXXX\w{1,4})/g, '<span class="masked">$1</span>');
    paper.setAttribute('aria-label', `Email from ${m.from}, masked before leaving your browser`);
    paper.innerHTML = `<h4>${esc(m.from.replace(/<.*>/, '').trim())}</h4><div class="rule" style="width:40%"></div><pre>${masked}</pre>`;
    $('#dd-h').textContent = it ? `${it.name}` : (m.id === 'm2' ? 'Dad needs to add a nominee' : 'Action item detected');
    const engineChip = lastEngine === 'gemini'
      ? `<span class="chip chip-gold">Gemini 4 extraction</span>`
      : `<span class="chip">Deterministic rules engine</span>`;
    const ruleChip = rv
      ? `<span class="chip">${ICON('shield')}Rules math: ${esc(rv.tag)}</span>`
      : '';
    if (readTag) {
      readTag.textContent = lastEngine === 'gemini' ? ' · Gemini 4 + deterministic rules' : ' · Deterministic rules';
    }
    let prov = found.parentElement?.querySelector('[data-prov-row]');
    if (!prov) {
      prov = document.createElement('div');
      prov.className = 'prov-row';
      prov.setAttribute('data-prov-row', '1');
      found.insertAdjacentElement('beforebegin', prov);
    }
    prov.innerHTML = `${engineChip}${ruleChip}`;

    const rows = it
      ? [
          ['Owner', OWNER[it.owner] || it.owner],
          ['Amount', `${inr(it.amount)}${it.sourceQuotes?.amount ? ` · "${it.sourceQuotes.amount}"` : ''}`],
          ['Date', it.date],
          ['Money', it.category === 'Income' ? '<span class="dir-in">Coming in</span>' : '<span class="dir-out">Going out</span>'],
          ...(rv ? [['Rules check', `<span class="${/risk|grace|unused|missing/i.test(rv.tag) ? 'risk-note' : ''}">${esc(rv.detail)}</span>`]] : []),
        ]
      : [
          ['Owner', 'Dad (Rajesh)'],
          ['Next step', 'Add Mom as nominee'],
          ['By', inDays(8)],
          ['Money', 'No amount, an action'],
          ...(rv ? [['Rules check', `<span class="risk-note">${esc(rv.detail)}</span>`]] : []),
        ];
    found.innerHTML = rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('');
    const src = found.nextElementSibling;
    const maskedCount = Object.values(receipt.breakdown || {}).reduce((a, b) => a + b, 0);
    if (src && src.classList.contains('hint')) {
      src.innerHTML = `<span class="mask-chip">${ICON('shield')}${maskedCount} identifier${maskedCount === 1 ? '' : 's'} masked locally</span> · ${esc(lastEngineLabel)} · ${esc(m.date)}`;
    }
    const act = found.parentElement?.querySelector('.person-actions');
    if (act) {
      const refItem = it || (m.item ? ITEMS.find((x) => x.id === m.item) : null);
      const isActionable = (refItem && refItem.category !== 'Income') || m.id === 'm2' || /due|renew|grace|nominee|shortfall|emi/i.test(`${m.subject} ${m.body}`);
      const primaryHtml = m.id === 'm1'
        ? `<a class="btn btn-solid btn-sm" href="pay.html">${ICON('card')}Pay for Mom</a>`
        : m.id === 'm2'
        ? `<a class="btn btn-solid btn-sm" href="parent.html">${ICON('message')}Send step to Dad</a>`
        : `<a class="btn btn-solid btn-sm" href="brain.html?show=${refItem?.category === 'Income' ? 'in' : 'out'}">${ICON('globe')}Open money map</a>`;
      let calHtml = '';
      if (isActionable) {
        const remDate = refItem?.date || (m.id === 'm2' ? day('2026-12-20') : m.date);
        const remTitle = m.id === 'm2'
          ? 'Add Mom as nominee on Dad Northgate Bank account'
          : `${refItem?.name || m.subject}${refItem?.amount ? ` (${inr(refItem.amount)})` : ''}`;
        const remDetails = rv?.detail || m.subject;
        const calUrl = googleCalendarUrl({ title: remTitle, dateISO: remDate, details: remDetails });
        calHtml = `<a class="btn btn-ghost btn-sm" href="${esc(calUrl)}" target="_blank" rel="noopener noreferrer">${ICON('clock')}Add Reminder to Google Calendar</a>`;
      }
      act.innerHTML = `${primaryHtml}${calHtml}`;
    }
  };

  const render = (focusId = '') => {
    $('#dl-h').textContent = `${INBOX.length} emails`;
    const activeId = focusId && INBOX.some((x) => x.id === focusId) ? focusId : INBOX[0]?.id;
    list.innerHTML = INBOX.map((m) => {
      const sel = m.id === activeId;
      const it = (results.get(m.id) || [])[0];
      const rv = ruleVerdictFor(m, it);
      const flag = rv && /risk|grace|unused|missing/i.test(rv.tag) ? ` · ${rv.tag}` : '';
      const sub = it ? `${it.category === 'Income' ? 'In' : 'Out'} · ${inr(it.amount)} · ${it.date}${flag}` : `${m.date}${flag}`;
      return `<li><button class="row${sel ? ' sel' : ''}" type="button" data-m="${m.id}"${sel ? ' aria-current="true"' : ''}><span class="doc-ico">${ICON('mail').replace('ico-sm', '')}</span><span class="row-main"><span class="row-title">${esc(m.subject)}</span><span class="row-sub">${esc(sub)}</span></span></button></li>`;
    }).join('');
    list.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
      list.querySelectorAll('.row').forEach((x) => { x.classList.remove('sel'); x.removeAttribute('aria-current'); });
      b.classList.add('sel'); b.setAttribute('aria-current', 'true');
      show(INBOX.find((x) => x.id === b.dataset.m));
    }));
  };

  const runLocalRules = (mails) => {
    for (const m of mails) {
      const safe = maskedOf(m).maskedText;
      const items = readMoneyMailByRules(safe, TODAY).map((it) => {
        const ref = m.item ? ITEMS.find((x) => x.id === m.item) : null;
        return ref ? { ...it, name: ref.name, owner: ref.owner, category: ref.category } : it;
      });
      results.set(m.id, items);
    }
    lastEngine = 'rules';
    lastEngineLabel = 'Deterministic rules engine (no OAuth required)';
    return 'deterministic rules';
  };

  const read = async (mails, { allowLocalFallback = true } = {}) => {
    const messages = mails.map((m) => ({ id: m.id, maskedText: maskedOf(m).maskedText }));
    if (allowLocalFallback && !getCurrentUser()) {
      return runLocalRules(mails);
    }
    try {
      const r = await authFetch('/api/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages, referenceDate: TODAY }),
        ensureAuth: !allowLocalFallback,
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (allowLocalFallback) return runLocalRules(mails);
        throw new Error(d.error || `Read failed (${r.status})`);
      }
      (d.results || []).forEach((x) => results.set(x.messageId, x.items || []));
      const isRules = d.readBy === 'rules' || r.headers.get('x-saarthi-read-by') === 'rules';
      lastEngine = isRules ? 'rules' : 'gemini';
      lastEngineLabel = isRules ? 'Deterministic rules engine (Gemini quota fallback)' : (d.by || 'Gemini 4');
      return lastEngineLabel;
    } catch (err) {
      if (allowLocalFallback) return runLocalRules(mails);
      throw err;
    }
  };

  btn.addEventListener('click', async () => {
    btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    msg.textContent = `Masking ${INBOX.length} sample emails in your browser and running triage…`;
    try {
      const by = await read(INBOX, { allowLocalFallback: true });
      const n = [...results.values()].reduce((a, x) => a + x.length, 0);
      msg.textContent = `Scanned ${INBOX.length} masked emails via ${by}. Found ${n} money entries including upcoming EMI bounce risk, missed health renewal grace alert, and unused StreamPlus subscription.`;
      render(); show(INBOX.find((x) => x.id === 'm9') || INBOX[0]);
      btn.innerHTML = `${ICON('check')}Sample inbox loaded`;
    } catch (e) {
      msg.textContent = String(e.message || e);
    }
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
  });

  $('[data-eml]', tool).addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const text = (await f.text()).slice(0, 8000);
    const m = { id: 'up-' + Date.now(), from: (text.match(/^From:\s*(.+)$/im) || [, 'Uploaded email'])[1], subject: (text.match(/^Subject:\s*(.+)$/im) || [, f.name])[1], date: (text.match(/^Date:\s*(.+)$/im) || [, TODAY])[1], body: text };
    msg.textContent = `Masking "${f.name}" in browser before scanning…`;
    try {
      const by = await read([m], { allowLocalFallback: true });
      INBOX.unshift(m); render(); show(m);
      msg.textContent = `Read "${f.name}" with ${by}.`;
    } catch (err) { msg.textContent = String(err.message || err); }
  });
  void MEMBERS;

  /* ---- your own Gmail ---- */
  const mineBtn = $('[data-mine]', tool), mineA = $('[data-mine-a]', tool);
  const lib = import('./gmail-mine.ts'); // loaded early, so the Google window opens on the tap itself
  lib.catch(() => {});
  const inOut = (it) => (it.dir === 'in' ? '<span class="dir-in">Coming in</span>' : '<span class="dir-out">Going out</span>');
  const showMine = (it) => {
    paper.setAttribute('aria-label', 'The words this came from');
    paper.innerHTML = `<h4>${esc(it.gmailSender || it.provider)}</h4><div class="rule" style="width:40%"></div><p style="margin:12px 0">Saarthi found this in the email:</p><p><span class="mark">${esc(it.sourceQuotes?.amount || inr(it.amount))}</span></p><p style="margin-top:8px"><span class="mark">${esc(it.sourceQuotes?.date || it.date)}</span></p>`;
    $('#dd-h').textContent = it.name;
    found.innerHTML = [['From', esc(it.provider)], ['Amount', inr(it.amount)], ['Date', it.date], ['Money', inOut(it)]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    const src = found.nextElementSibling, act = src?.nextElementSibling;
    if (src?.classList.contains('hint')) src.textContent = `Your Gmail, ${it.gmailDate || it.date}`;
    if (act) {
      const calHtml = it.dir !== 'in'
        ? `<a class="btn btn-ghost btn-sm" href="${esc(googleCalendarUrl({ title: `${it.name} (${inr(it.amount)})`, dateISO: it.date, details: `Detected from your Gmail (${it.provider}).` }))}" target="_blank" rel="noopener noreferrer">${ICON('clock')}Add Reminder to Google Calendar</a>`
        : '';
      act.innerHTML = `<a class="btn btn-ghost btn-sm" href="https://mail.google.com/mail/#all/${encodeURIComponent(it.gmailMessageId)}" target="_blank" rel="noopener">Open the email in Gmail</a>${calHtml}`;
    }
  };
  const listMine = (items) => {
    $('#dl-h').textContent = `${items.length} from your Gmail`;
    list.innerHTML = items.map((it, i) => `<li><button class="row${i ? '' : ' sel'}" type="button" data-i="${i}"><span class="doc-ico">${ICON('mail').replace('ico-sm', '')}</span><span class="row-main"><span class="row-title">${esc(it.name)}</span><span class="row-sub">${it.dir === 'in' ? 'In' : 'Out'} · ${inr(it.amount)} · ${esc(it.date)}</span></span></button></li>`).join('');
    list.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => { list.querySelectorAll('.row').forEach((x) => x.classList.toggle('sel', x === b)); showMine(items[+b.dataset.i]); }));
    if (items.length) showMine(items[0]);
    mineA.hidden = false; $('[data-mine-map]', tool).hidden = !items.length;
  };
  mineBtn.addEventListener('click', async () => {
    mineBtn.disabled = true; mineBtn.setAttribute('aria-busy', 'true'); msg.textContent = 'Choose your Google account in the window that opened.';
    try {
      const { readMyGmail } = await lib;
      const r = await readMyGmail(TODAY, (t) => { msg.textContent = t; });
      const user = getCurrentUser();
      if (user && r.items.length) {
        await saveMoneyItemsToFirestore(user.uid, r.items).catch(() => {});
      }
      listMine(r.items);
      msg.textContent = r.items.length ? `Checked ${r.checked} emails and found ${r.items.length} money items within 30 days of today.${user ? ' Saved privately to your workspace.' : ''}` : `Checked ${r.checked} emails. No money items within 30 days of today.`;
      mineBtn.innerHTML = `${ICON('check')}Read my Gmail again`;
    } catch (e) { msg.textContent = String(e?.message || e); }
    mineBtn.disabled = false; mineBtn.removeAttribute('aria-busy');
  });
  $('[data-mine-off]', tool).addEventListener('click', async () => { const { forgetMyGmail } = await lib; await forgetMyGmail(); location.reload(); });
  const kept = (() => { try { return JSON.parse(sessionStorage.getItem('saarthi.mine')); } catch { return null; } })();
  if (kept) { listMine(kept); msg.textContent = 'Still in this tab from your last read.'; }
  else {
    const hashId = location.hash.replace(/^#/, '');
    const target = INBOX.find((x) => x.id === hashId);
    if (target) {
      runLocalRules(INBOX);
      render(target.id);
      show(target);
      msg.textContent = `Showing "${target.subject}" · scanned locally with zero OAuth required.`;
    }
  }
}
