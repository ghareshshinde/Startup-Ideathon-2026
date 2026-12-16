/* Family money brain: people, accounts, money items and the emails they came from,
 * laid out by a d3 force simulation inside a brain silhouette. Each real entity carries a
 * small cluster of dim "fact" neurons so the network reads as dense as it really is. */
import * as d3 from 'd3';
import { MEMBERS, ACCOUNTS, ITEMS, INBOX, inr, store } from './family-data.js';

const svg = d3.select('[data-brain]');
if (!svg.empty()) {
  const W = 600, H = 440;
  const BRAIN = 'M 118 250 C 76 205 92 122 162 96 C 196 56 266 42 318 60 C 368 38 452 52 488 100 C 548 116 574 178 548 226 C 570 272 538 324 486 322 C 470 352 430 366 394 352 C 380 372 350 378 330 362 L 336 402 C 338 418 316 424 304 408 L 298 360 C 258 366 218 352 198 332 C 148 338 102 302 118 250 Z';
  const FOLDS = [
    'M 170 140 C 210 120 240 150 280 130 C 320 110 350 140 390 125',
    'M 150 200 C 200 185 230 215 280 195 C 330 175 370 205 430 185 C 470 172 500 190 520 180',
    'M 160 262 C 210 250 250 275 300 258 C 350 242 400 268 450 250',
    'M 318 62 C 300 110 330 150 310 200 C 295 240 320 280 300 330',
    'M 420 300 C 440 315 470 315 486 300',
  ];
  const COL = { person: '#F4B860', account: '#A9C8FF', in: '#7FD4A8', out: '#FFD9A0', risk: '#FF9C8A', source: '#8C97AE', fact: '#4B5670' };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const name = (id) => MEMBERS.find((m) => m.id === id)?.name ?? id;

  const nodes = [], links = [];
  const add = (n) => { nodes.push(n); return n; };
  MEMBERS.forEach((m) => add({ id: m.id, kind: 'person', r: 15, color: COL.person, label: m.id === 'alex' ? 'You' : m.shortLabelEn.split(',')[0], data: m }));
  ACCOUNTS.forEach((a) => { add({ id: a.id, kind: 'account', r: 10, color: COL.account, label: a.bank.replace(' Bank', '').replace(' (UK)', ''), data: a }); links.push({ source: a.holderId, target: a.id, kind: 'core' }); });
  ITEMS.forEach((it) => {
    const risk = it.status === 'at_risk' || (it.status === 'due' && !it.autoDebit);
    add({ id: it.id, kind: 'item', r: 8 + Math.min(6, Math.log10(it.amount) - 2), color: risk ? COL.risk : it.dir === 'in' ? COL.in : COL.out, label: ({ ptax: 'Health cover', power: 'Electricity', stream: 'StreamPlus', fee: 'College fee', sip: 'SIP', pension: 'Pension', transfer: 'From Alex', card: 'Card bill' })[it.id] || it.name.split(',')[0], risk, data: it });
    links.push({ source: it.ownerMemberId, target: it.id, kind: 'core' });
    if (it.accountId) links.push({ source: it.accountId, target: it.id, kind: 'cross' });
  });
  INBOX.forEach((m) => { add({ id: 'src-' + m.id, kind: 'source', r: 4.5, color: COL.source, data: m }); if (m.item) links.push({ source: 'src-' + m.id, target: m.item, kind: 'cross' }); });
  // Papers shown in the drawer hang off the person they belong to.
  const papers = store.get('papers', []).filter((p) => p.verdict && !p.verdict.duplicateOf && p.verdict.bucket !== 'ask');
  const ownerOf = (holder) => MEMBERS.find((m) => holder && m.name.split(' ')[0].toLowerCase() === holder.trim().split(/\s+/)[0].toLowerCase())?.id ?? 'david';
  papers.forEach((p) => {
    const v = p.verdict;
    add({ id: 'paper-' + p.id, kind: 'cupboard', r: 9, color: v.bucket === 'check' ? COL.risk : v.bucket === 'in' ? COL.in : COL.account, label: ({ fixed_deposit: 'Old deposit', insurance_policy: 'Policy bond', share_certificate: 'Shares', passbook: 'Passbook', money_lent: 'Money lent', bill: 'Bill', receipt: 'Receipt' })[p.paper.kind] ?? 'Paper', data: p });
    links.push({ source: ownerOf(p.paper.holder), target: 'paper-' + p.id, kind: 'core' });
  });
  links.push({ source: 'alex', target: 'maria', kind: 'core' }, { source: 'maria', target: 'david', kind: 'core' }, { source: 'alex', target: 'sam', kind: 'core' });
  // dim fact neurons around each real entity
  nodes.filter((n) => n.kind !== 'source').forEach((n) => {
    const k = n.kind === 'person' ? 7 : 4;
    for (let i = 0; i < k; i++) { const f = add({ id: `${n.id}-f${i}`, kind: 'fact', r: 1.6 + Math.random() * 1.4, color: COL.fact }); links.push({ source: n.id, target: f.id, kind: 'fact' }); }
  });

  // initial positions inside the brain
  const anchors = { alex: [190, 170], maria: [360, 150], david: [430, 240], sam: [250, 280] };
  nodes.forEach((n) => { const a = anchors[n.id]; n.x = a ? a[0] : 200 + Math.random() * 280; n.y = a ? a[1] : 110 + Math.random() * 200; });

  const shellEl = svg.append('path').attr('class', 'brain-shell').attr('d', BRAIN).node();
  const svgEl = svg.node();
  const pt = (x, y) => { const p = svgEl.createSVGPoint(); p.x = x; p.y = y; return p; };
  const defs = svg.append('defs');
  const glow = defs.append('filter').attr('id', 'glow').attr('x', '-50%').attr('y', '-50%').attr('width', '200%').attr('height', '200%');
  glow.append('feGaussianBlur').attr('stdDeviation', 3.2).attr('result', 'b');
  const fm = glow.append('feMerge'); fm.append('feMergeNode').attr('in', 'b'); fm.append('feMergeNode').attr('in', 'SourceGraphic');
  svg.append('clipPath').attr('id', 'brainclip').append('path').attr('d', BRAIN);
  const g = svg.append('g').attr('clip-path', 'url(#brainclip)');
  FOLDS.forEach((d) => g.append('path').attr('class', 'brain-fold').attr('d', d));

  const lk = g.append('g').selectAll('line').data(links).join('line').attr('class', (d) => `lnk ${d.kind === 'core' ? 'core' : ''}`);
  const nd = g.append('g').selectAll('g').data(nodes).join('g')
    .attr('class', (d) => `nd ${d.kind}`)
    .attr('tabindex', (d) => (d.kind === 'fact' ? null : 0))
    .attr('role', (d) => (d.kind === 'fact' ? null : 'button'))
    .attr('aria-label', (d) => d.kind === 'fact' ? null : d.kind === 'source' ? `Email: ${d.data.subject}` : d.kind === 'item' ? `${d.data.name}, ${inr(d.data.amount)}` : d.label);
  nd.filter((d) => d.risk || d.kind === 'person').append('circle').attr('class', 'halo').attr('r', (d) => d.r * 1.8).attr('fill', (d) => d.color).style('transform-box', 'fill-box').style('transform-origin', 'center').style('opacity', .25);
  nd.append('circle').attr('class', 'core').attr('r', (d) => d.r).attr('fill', (d) => d.color).attr('filter', (d) => (d.kind === 'fact' ? null : 'url(#glow)'));
  nd.filter((d) => d.kind === 'person').append('text').attr('text-anchor', 'middle').attr('dy', 4).style('font-weight', 700).style('fill', '#140C00').style('stroke', 'none').text((d) => d.data.initials);
  nd.filter((d) => d.label && d.kind !== 'fact').append('text').attr('text-anchor', 'middle').attr('dy', (d) => d.r + 13).text((d) => d.label);

  const sim = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(links).id((d) => d.id).distance((l) => (l.kind === 'fact' ? 14 : l.kind === 'core' ? 62 : 80)).strength((l) => (l.kind === 'fact' ? 1 : .35)))
    .force('charge', d3.forceManyBody().strength((d) => (d.kind === 'fact' ? -6 : -120)))
    .force('collide', d3.forceCollide().radius((d) => (d.kind === 'fact' ? d.r + 1 : d.kind === 'source' ? d.r + 6 : d.r + 26)).strength(.9))
    .force('x', d3.forceX(330).strength(.05))
    .force('y', d3.forceY(205).strength(.07))
    .on('tick', () => {
      nodes.forEach((n) => {
        // keep every neuron inside the brain outline: pull it toward the centre until it is
        const pad = n.kind === 'fact' ? 6 : n.r + 14;
        for (let i = 0; i < 12 && !(shellEl.isPointInFill(pt(n.x, n.y)) && shellEl.isPointInFill(pt(n.x, n.y + pad)) && shellEl.isPointInFill(pt(n.x - pad * 2, n.y)) && shellEl.isPointInFill(pt(n.x + pad * 2, n.y)) && shellEl.isPointInFill(pt(n.x, n.y - pad))); i++) {
          n.x += (330 - n.x) * 0.08; n.y += (215 - n.y) * 0.08;
        }
        n.y = Math.min(n.y, n.kind === 'fact' ? 335 : 316);
      });
      lk.attr('x1', (d) => d.source.x).attr('y1', (d) => d.source.y).attr('x2', (d) => d.target.x).attr('y2', (d) => d.target.y);
      nd.attr('transform', (d) => `translate(${d.x},${d.y})`);
    });
  if (reduce) { sim.stop(); for (let i = 0; i < 300; i++) sim.tick(); sim.on('tick')(); }

  // detail panel
  const $ = (s) => document.querySelector(s);
  const kv = (rows) => rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  const select = (d) => {
    nd.classed('sel', (n) => n === d);
    lk.classed('hot', (l) => l.source === d || l.target === d);
    if (d.kind === 'person') {
      const its = ITEMS.filter((i) => i.ownerMemberId === d.id);
      const inn = its.filter((i) => i.dir === 'in').reduce((a, i) => a + i.amount, 0), out = its.filter((i) => i.dir === 'out').reduce((a, i) => a + i.amount, 0);
      $('[data-d-title]').textContent = d.data.name; $('[data-d-kind]').textContent = 'Person';
      $('[data-d-sub]').textContent = d.data.shortLabelEn;
      $('[data-d-kv]').innerHTML = kv([['Money in', `<span class="num" style="color:var(--ok)">${inr(inn)}</span>`], ['Money out', `<span class="num">${inr(out)}</span>`], ['Items tracked', its.length], ['Accounts', ACCOUNTS.filter((a) => a.holderId === d.id).map((a) => a.bank).join(', ') || 'None']]);
    } else if (d.kind === 'account') {
      $('[data-d-title]').textContent = d.data.bank; $('[data-d-kind]').textContent = 'Account';
      $('[data-d-sub]').textContent = `Held by ${name(d.data.holderId)}. Number masked, ending ${d.data.last4}.`;
      $('[data-d-kv]').innerHTML = kv([['Balance', `<span class="num">${inr(d.data.balance)}</span>`], ['Pays or receives', ITEMS.filter((i) => i.accountId === d.id).map((i) => i.name.split(',')[0]).join(', ') || 'Nothing yet']]);
    } else if (d.kind === 'item') {
      const it = d.data;
      $('[data-d-title]').textContent = it.name; $('[data-d-kind]').textContent = it.dir === 'in' ? 'Money in' : 'Money out';
      $('[data-d-sub]').textContent = it.explanationEn;
      $('[data-d-kv]').innerHTML = kv([['Amount', `<span class="num">${inr(it.amount)}</span>`], ['Date', it.date], ['Owner', name(it.ownerMemberId)], ['From', it.provider], ['Status', it.status === 'paid' ? 'Done' : it.status === 'at_risk' ? 'Needs you' : 'Due'], ['Gemini quoted', `"${it.sourceQuotes.amount}"`]]);
    } else if (d.kind === 'cupboard') {
      const v = d.data.verdict, safe = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
      $('[data-d-title]').textContent = v.title; $('[data-d-kind]').textContent = 'Paper';
      $('[data-d-sub]').textContent = v.say;
      $('[data-d-kv]').innerHTML = kv([['Amount', v.amount ? `<span class="num">${inr(v.amount)}</span>` : 'Not printed on it'], ['Next step', safe(v.next)], ['Found in', 'The family cupboard']]);
    } else if (d.kind === 'source') {
      $('[data-d-title]').textContent = d.data.subject; $('[data-d-kind]').textContent = 'Email';
      $('[data-d-sub]').textContent = `${d.data.from.replace(/<.*>/, '').trim()}, ${d.data.date}. Masked before Gemini read it.`;
      $('[data-d-kv]').innerHTML = kv([['Became', d.data.item ? ITEMS.find((i) => i.id === d.data.item)?.name : 'An action for Dad, no amount']]);
    }
  };
  nd.filter((d) => d.kind !== 'fact').on('click', (_e, d) => select(d)).on('keydown', (e, d) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(d); } });
  const drag = d3.drag().on('start', (e, d) => { if (!e.active) sim.alphaTarget(.2).restart(); d.fx = d.x; d.fy = d.y; }).on('drag', (e, d) => { d.fx = e.x; d.fy = e.y; }).on('end', (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = d.fy = null; });
  if (!reduce) nd.filter((d) => d.kind !== 'fact').call(drag);

  // overview numbers
  const inn = ITEMS.filter((i) => i.dir === 'in').reduce((a, i) => a + i.amount, 0);
  const out = ITEMS.filter((i) => i.dir === 'out').reduce((a, i) => a + i.amount, 0);
  $('[data-d-kv]').innerHTML = kv([['Money in', `<span class="num" style="color:var(--ok)">${inr(inn)}</span>`], ['Money out', `<span class="num">${inr(out)}</span>`], ['Needs you', `${ITEMS.filter((i) => i.status === 'at_risk' || (i.status === 'due' && !i.autoDebit)).length} items`], ['Sources', `${INBOX.length} emails, all masked${papers.length ? `, ${papers.length} papers` : ''}`]]);
  $('[data-st="items"]').textContent = ITEMS.length; $('[data-st="emails"]').textContent = INBOX.length;

  // typed questions, answered by Gemini from the family records
  const ans = $('[data-d-answer]');
  document.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', async () => {
    ans.textContent = 'Asking Gemini…';
    try {
      const r = await fetch('/api/family/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: b.dataset.q, language: 'en' }) });
      const d = await r.json();
      ans.textContent = `${d.answer || d.error || 'No answer.'}${d.source ? ` (${d.source})` : ''}`;
    } catch { ans.textContent = 'Could not reach Saarthi. Try again.'; }
  }));
}
