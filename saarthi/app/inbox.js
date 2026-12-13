/* Gmail step on "What it read": Saarthi reads the family's money emails with Gemini.
 * Every email is masked in this browser first (PAN, Aadhaar, account, card and phone numbers,
 * emails), then sent to POST /api/read, which masks again on the server and asks Gemini to
 * extract each money item. With no Gemini key or quota, the server reads with rules and says so. */
import { maskSensitiveData } from '../../src/engine/masker.ts';
import { INBOX, MEMBERS, inr } from './family-data.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ICON = (id) => `<svg class="ico ico-sm" aria-hidden="true"><use href="../saarthi-ui/icons.svg#${id}"/></svg>`;
const OWNER = { Self: 'Alex', Mother: 'Mom (Maria)', Father: 'Dad (David)', Child: 'Sam', Spouse: 'Spouse' };

const list = $('.reads-list .list');
const head = $('.reads-list .card-head');
const paper = $('[data-f="paper"]');
const found = $('[data-f="found"]');
if (list && head && paper && found) {
  const tool = document.createElement('div');
  tool.className = 'inbox-tools';
  tool.innerHTML = `
    <button class="btn btn-solid btn-sm" type="button" data-gmail>${ICON('mail')}Connect Gmail (read only)</button>
    <label class="btn btn-ghost btn-sm" style="cursor:pointer">${ICON('doc')}Upload an email<input type="file" accept=".eml,.txt,text/plain,message/rfc822" data-eml hidden></label>
    <p class="hint" data-inbox-msg role="status" style="margin:10px 0 0"></p>`;
  head.insertAdjacentElement('afterend', tool);
  const style = document.createElement('style');
  style.textContent = `.inbox-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:4px 0 10px}.inbox-tools .hint{flex-basis:100%}
.mask-chip{display:inline-flex;align-items:center;gap:6px;font-size:12px;padding:4px 10px;border-radius:999px;background:rgba(169,182,240,.12);color:var(--ice,#A9B6F0)}
.dir-in{color:var(--ok,#7fd6a4)}.dir-out{color:var(--gold-2,#f6cf8a)}
.paper pre{white-space:pre-wrap;font:inherit;margin:12px 0 0}
.paper .masked{background:rgba(169,182,240,.18);border-radius:4px;padding:0 3px}`;
  document.head.appendChild(style);
  const msg = $('[data-inbox-msg]', tool);
  const btn = $('[data-gmail]', tool);
  const readTag = $('[data-f="readby"]');

  const results = new Map();
  const maskedOf = (m) => maskSensitiveData(`From: ${m.from}\nSubject: ${m.subject}\nDate: ${m.date}\n\n${m.body}`);

  const show = (m) => {
    const receipt = maskedOf(m);
    const items = results.get(m.id) || [];
    const it = items[0];
    const masked = esc(receipt.maskedText).replace(/(XXXX@XXXX|XXXX\w{1,4})/g, '<span class="masked">$1</span>');
    paper.setAttribute('aria-label', `Email from ${m.from}, masked before it was sent to Gemini`);
    paper.innerHTML = `<h4>${esc(m.from.replace(/<.*>/, '').trim())}</h4><div class="rule" style="width:40%"></div><pre>${masked}</pre>`;
    $('#dd-h').textContent = it ? `${it.name}` : 'No money item in this email';
    const rows = it
      ? [['Owner', OWNER[it.owner] || it.owner], ['Amount', `${inr(it.amount)}${it.sourceQuotes?.amount ? ` · "${it.sourceQuotes.amount}"` : ''}`], ['Date', it.date], ['Money', it.category === 'Income' ? '<span class="dir-in">Coming in</span>' : '<span class="dir-out">Going out</span>']]
      : [['Owner', 'Dad (David)'], ['Next step', 'Add Mom as nominee'], ['By', '20 Dec'], ['Money', 'No amount, an action']];
    found.innerHTML = rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('');
    const src = found.nextElementSibling;
    if (src && src.classList.contains('hint')) src.innerHTML = `<span class="mask-chip">${ICON('shield')}${Object.values(receipt.breakdown || {}).reduce((a, b) => a + b, 0)} identifiers masked before AI</span> · Gmail, ${esc(m.date)}`;
  };

  const render = () => {
    $('#dl-h').textContent = `${INBOX.length} emails`;
    list.innerHTML = INBOX.map((m, i) => {
      const it = (results.get(m.id) || [])[0];
      const sub = it ? `${it.category === 'Income' ? 'In' : 'Out'} · ${inr(it.amount)} · ${it.date}` : m.date;
      return `<li><button class="row${i === 0 ? ' sel' : ''}" type="button" data-m="${m.id}"${i === 0 ? ' aria-current="true"' : ''}><span class="doc-ico">${ICON('mail').replace('ico-sm', '')}</span><span class="row-main"><span class="row-title">${esc(m.subject)}</span><span class="row-sub">${esc(sub)}</span></span></button></li>`;
    }).join('');
    list.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
      list.querySelectorAll('.row').forEach((x) => { x.classList.remove('sel'); x.removeAttribute('aria-current'); });
      b.classList.add('sel'); b.setAttribute('aria-current', 'true');
      show(INBOX.find((x) => x.id === b.dataset.m));
    }));
  };

  const read = async (mails) => {
    const messages = mails.map((m) => ({ id: m.id, maskedText: maskedOf(m).maskedText }));
    const r = await fetch('/api/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages, referenceDate: '2026-12-12' }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || `Read failed (${r.status})`);
    (d.results || []).forEach((x) => results.set(x.messageId, x.items || []));
    return d.readBy === 'rules' || r.headers.get('x-saarthi-read-by') === 'rules' ? 'rules' : 'gemini';
  };

  btn.addEventListener('click', async () => {
    btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    msg.textContent = `Masking ${INBOX.length} emails in your browser, then Gemini reads them…`;
    try {
      const by = await read(INBOX);
      const n = [...results.values()].reduce((a, x) => a + x.length, 0);
      msg.textContent = `Read ${INBOX.length} emails ${by === 'gemini' ? 'with Gemini' : 'with rules (Gemini not reachable)'}. Found ${n} money items. Sample inbox for the demo, Gmail OAuth is read only.`;
      if (readTag) readTag.textContent = by === 'gemini' ? '(live)' : '(rules)';
      render(); show(INBOX[0]);
      btn.innerHTML = `${ICON('check')}Gmail read`;
    } catch (e) {
      msg.textContent = String(e.message || e);
      btn.disabled = false;
    }
    btn.removeAttribute('aria-busy');
  });

  $('[data-eml]', tool).addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const text = (await f.text()).slice(0, 8000);
    const m = { id: 'up-' + Date.now(), from: (text.match(/^From:\s*(.+)$/im) || [, 'Uploaded email'])[1], subject: (text.match(/^Subject:\s*(.+)$/im) || [, f.name])[1], date: (text.match(/^Date:\s*(.+)$/im) || [, 'today'])[1], body: text };
    msg.textContent = `Masking "${f.name}" and reading it with Gemini…`;
    try {
      const by = await read([m]);
      INBOX.unshift(m); render(); show(m);
      msg.textContent = `Read "${f.name}" ${by === 'gemini' ? 'with Gemini' : 'with rules'}.`;
    } catch (err) { msg.textContent = String(err.message || err); }
  });
  void MEMBERS;
}
