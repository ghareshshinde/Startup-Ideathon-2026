/* Family money map: the household as one living 3D mind. Every light is a real record: people,
 * accounts, money in and out, and the papers read from the cupboard, laid out by kind inside a real
 * human cortex (see cortex.js). Labels are real buttons, so it works by keyboard too. */
import { THREE } from '../saarthi-ui/three-kit.js';
import { cortex } from './cortex.js';
import { MINE, MEMBERS, ACCOUNTS, ASSETS, ITEMS, approvedPapers, balanceSheet, handover, inr, store } from './family-data.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const COL = { person: 0xF4B860, abroad: 0xA9C8FF, account: 0xA9C8FF, in: 0x7FD4A8, out: 0xFFD9A0, risk: 0xFF9C8A };
const memberName = (id) => MEMBERS.find((m) => m.id === id)?.name ?? id;
const SHORT = { ptax: 'Health cover', power: 'Electricity', stream: 'StreamPlus', fee: 'College fee', sip: 'SIP', pension: 'Pension', transfer: 'From Arjun', card: 'Card bill' };
const PAPER = { fixed_deposit: 'Old deposit', insurance_policy: 'Policy bond', share_certificate: 'Paper shares', passbook: 'Old passbook', money_lent: 'Money lent', bill: 'Paper bill', receipt: 'Receipt' };

const short = (n) => (n >= 1e7 ? `₹${+(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `₹${+(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `₹${+(n / 1e3).toFixed(1)}K` : `₹${n}`);
const weight = (n) => 0.1 + Math.min(0.13, Math.max(0, Math.log10(Math.max(n, 100)) - 2) * 0.028); // bigger money, bigger light

/** Two tidy columns, for narrow screens. */
const pairs = (l) => l.reduce((r, x, i) => (i % 2 ? r[r.length - 1].push(x) : r.push([x]), r), []);

/* ---------- records to lights ---------- */
export function familyGraph() {
  const nodes = [], links = [];
  const spot = { alex: [-1.15, 0.42, 0.55], maria: [0.42, 0.62, 0.62], david: [1.12, -0.12, 0.42], sam: [-0.42, -0.52, 0.66] };
  MEMBERS.forEach((m) => nodes.push({ id: m.id, kind: 'person', size: 0.3, color: m.id === 'alex' ? COL.abroad : COL.person, label: m.id === 'alex' ? 'You' : m.id === 'maria' ? 'Mom' : m.id === 'david' ? 'Dad' : m.name, at: new THREE.Vector3(...(spot[m.id] ?? [0, 0, 0])), data: m, rank: 0 }));
  ACCOUNTS.forEach((a) => { nodes.push({ at: new THREE.Vector3(), id: a.id, owner: a.holderId, kind: 'account', own: true, money: a.balance, size: weight(a.balance), color: COL.account, label: a.bank.replace(/ Bank.*/, ''), data: a, rank: 3 }); links.push([a.holderId, a.id, COL.account]); });
  ASSETS.forEach((a) => { nodes.push({ at: new THREE.Vector3(), id: a.id, owner: a.ownerMemberId, kind: 'asset', own: true, money: a.amount, size: weight(a.amount), color: COL.account, label: a.id === 'home' ? 'Family home' : 'Mutual fund', data: a, rank: 1 }); links.push([a.ownerMemberId, a.id, COL.account]); });
  if (!MINE) links.push(['sip', 'fund', COL.out]);
  ITEMS.forEach((i) => {
    const risk = i.status === 'at_risk' || (!MINE && i.dir === 'out' && i.status === 'due' && !i.autoDebit), color = risk ? COL.risk : i.dir === 'in' ? COL.in : COL.out;
    nodes.push({ at: new THREE.Vector3(), id: i.id, owner: i.ownerMemberId, kind: 'item', owe: i.category === 'Liability', money: i.amount, size: weight(i.amount), color, label: SHORT[i.id] || i.name.split(',')[0], risk, dir: i.dir, data: i, rank: risk ? 1 : 2 });
    links.push(i.dir === 'in' ? [i.id, i.ownerMemberId, color] : [i.ownerMemberId, i.id, color]);
    if (i.accountId) links.push([i.accountId, i.id, color, 1]);
  });
  const ownerOf = (holder) => MEMBERS.find((m) => holder && m.name.toLowerCase() === String(holder).trim().split(/\s+/)[0].toLowerCase())?.id ?? 'david';
  (MINE ? [] : store.get('papers', [])).filter((p) => p.verdict && !p.verdict.duplicateOf && p.verdict.bucket !== 'ask').forEach((p) => {
    const v = p.verdict, color = v.bucket === 'check' ? COL.risk : v.bucket === 'in' ? COL.in : COL.out, owner = ownerOf(p.paper.holder);
    nodes.push({ at: new THREE.Vector3(), id: 'paper-' + p.id, owner, kind: 'paper', money: v.amount, size: 0.2, color, label: PAPER[p.paper.kind] ?? 'Paper', risk: v.bucket === 'check', dir: v.bucket === 'in' ? 'in' : 'out', data: p, rank: 1 });
    links.push(['paper-' + p.id, owner, color]);
  });
  const bs = balanceSheet(), found = bs.fromPapers, some = nodes.some((n) => n.kind === 'paper');
  [['own', 'We own', COL.account, bs.totals.own], ['in', 'Money in', COL.in, bs.totals.in], ['out', 'Money out', COL.out, bs.totals.out], ['owe', 'We owe', COL.risk, bs.totals.owe], ...(some ? [['papers', 'From papers', COL.person, found]] : [])].filter((h) => h[0] === 'papers' || h[3]).forEach(([k, label, color, money]) => nodes.push({ id: 'hub-' + k, kind: 'hub', hub: k, viewOnly: true, money, size: 0.22, color, label, at: new THREE.Vector3(), data: {}, rank: 0 }));
  if (!MINE) links.push(['alex', 'maria', COL.person], ['maria', 'david', COL.person], ['alex', 'sam', COL.person], ['sam', 'david', COL.person]);

  // Each lobe holds one kind of money: what comes in at the front, what the family owns on top, what goes
  // out at the back, what it owes and what the old papers hold below. The people sit in the middle.
  const by = (k) => nodes.find((n) => n.id === k), list = (q) => nodes.filter(q).sort((a, b) => (b.money || 0) - (a.money || 0));
  MEMBERS.forEach((m, i) => by(m.id).at.set((i - (MEMBERS.length - 1) / 2) * 0.56 - 0.12, 0.2, 0));
  const put = (hub, ns, x, y, cols = 1, wide = 0.92) => { const h = by(hub); if (h) { h.viewOnly = !ns.length; h.at.set(x, y, 0); } ns.forEach((n, i) => n.at.set(x + (i % cols) * wide, y - 0.2 - Math.floor(i / cols) * 0.18, 0)); };
  put('hub-own', list((n) => n.own), -0.98, 1.2, 2, 1.04);
  put('hub-in', list((n) => n.dir === 'in' && n.kind === 'item').slice(0, 6), -2.0, 0.42);
  put('hub-out', list((n) => n.dir === 'out' && n.kind === 'item' && !n.owe).slice(0, 7), 1.08, 0.56);
  put('hub-owe', list((n) => n.owe).slice(0, 3), 1.08, -0.72);
  put('hub-papers', list((n) => n.kind === 'paper'), -1.2, -0.42, 2, 1.0);
  const placed = new Set(nodes.filter((n) => n.at && (n.at.x || n.at.y)).map((n) => n.id)); nodes.forEach((n) => { if (!n.at) n.at = new THREE.Vector3(); if (!placed.has(n.id) && n.kind === 'item') n.viewOnly = true; n.inline = n.kind !== 'person'; });
  return { nodes, links: links.map(([a, b, color, faint]) => ({ a, b, color, faint: !!faint })) };
}

/* ---------- the scene ---------- */
/** One mind, drawn as a clean outline so the contents are what you read. Pass any graph; setView() lays a
 *  chosen set out in rows that fit the screen, so every label in it can be read, phones included. */
export function createMind(canvas, { graph = familyGraph(), mini = false, fill = 1, onPick = () => {}, onFrame = () => {}, arriving = new Set(), yaw = 0 } = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { return null; }
  const W = () => canvas.clientWidth || 300, H = () => canvas.clientHeight || 300, small = () => W() < 760;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100), world = new THREE.Group(), shell = new THREE.Group(), T = Math.tan((17 * Math.PI) / 180);
  scene.add(world); world.add(shell);
  const U = { uTime: { value: 0 }, uPix: { value: 1 }, uBorn: { value: reduce ? 1 : 0 } };
  let SY = 1; // phones get a rounder head, which leaves room for rows of names

  { // the cortex: dark glass. Its folds read at the edge and fade where the figures sit.
    const c = cortex(), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(c.pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(c.nor, 3)); geo.setAttribute('aS', new THREE.BufferAttribute(c.sulc, 1)); geo.setIndex(new THREE.BufferAttribute(c.idx, 1));
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { ...U, uQuiet: { value: mini ? 0.35 : 1 } }, transparent: true,
      vertexShader: `attribute float aS; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying float vS;
        void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vP = position; vS = aS; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float uBorn; uniform float uQuiet; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying float vS;
        void main(){ vec3 n = normalize(vN); float f = 1. - clamp(dot(n, normalize(vV)), 0., 1.);
          float edge = smoothstep(.62, 1.06, length(vP.xy/vec2(2.3,1.62))), quiet = mix(1., mix(.16, 1., edge), uQuiet);
          float light = pow(clamp(dot(n, normalize(vec3(-.45,.75,.5))), 0., 1.), 1.6), w = fwidth(vS)*1.1;
          float fold = 1. - smoothstep(0., w, abs(vS - .47)), deep = smoothstep(.45, .85, vS);
          vec3 c = vec3(.036,.056,.100)*(.45 + light*2.3)*(1. - deep*.65)*(.34 + .66*quiet) + vec3(.46,.62,.92)*(pow(f, 2.6)*.46*quiet + fold*.26*quiet);
          float sweep = uBorn*5.6 - 2.8, on = smoothstep(sweep + .05, sweep - .5, vP.x), line = smoothstep(.10, 0., abs(vP.x - sweep))*step(uBorn, .999);
          gl_FragColor = vec4(c*on + vec3(.55,.70,1.)*line*.5, 1.); }`,
    }));
    m.renderOrder = -2; shell.add(m);
  }

  const tex = (draw, w = 128, h = 128) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const dotTex = tex((x) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 34, 0, 7); x.fill(); x.globalAlpha = 0.55; x.lineWidth = 5; x.strokeStyle = '#fff'; x.beginPath(); x.arc(64, 64, 55, 0, 7); x.stroke(); });
  const moveTex = tex((x) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 40, 0, 7); x.fill(); });
  const ringTex = tex((x) => { x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.stroke(); });
  const faceTex = (n) => tex((x) => { const css = '#' + new THREE.Color(n.color).getHexString(); x.fillStyle = '#0D1526'; x.strokeStyle = css; x.lineWidth = 7; x.beginPath(); x.arc(96, 96, 86, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#F3F6FB';
    if (n.id === 'core') { x.beginPath(); x.moveTo(52, 94); x.lineTo(96, 56); x.lineTo(140, 94); x.lineTo(128, 94); x.lineTo(128, 134); x.lineTo(64, 134); x.lineTo(64, 94); x.fill(); } else { x.font = '600 84px Geist, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText((n.data.name || n.label)[0], 96, 101); } }, 192, 192);
  const paperTex = (color) => tex((x) => {
    const css = '#' + new THREE.Color(color).getHexString(); x.fillStyle = '#FBF3E1'; x.beginPath(); x.roundRect(4, 4, 88, 116, 8); x.fill(); x.fillStyle = css; x.fillRect(16, 18, 40, 9);
    x.fillStyle = 'rgba(40,30,12,.5)'; [42, 56, 70, 84].forEach((y, i) => x.fillRect(16, y, [64, 58, 64, 34][i], 5)); x.strokeStyle = css; x.lineWidth = 4; x.beginPath(); x.arc(70, 98, 9, 0, 7); x.stroke();
  }, 96, 124);
  const sprite = (map, color) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, depthTest: false })); q.renderOrder = 3; return q; };
  const M = {};
  graph.nodes.forEach((n, i) => {
    const g = new THREE.Group(), face = n.kind === 'person', glow = face ? sprite(faceTex(n), 0xffffff) : sprite(n.kind === 'hub' && n.ring ? ringTex : dotTex, n.color); g.add(glow);
    const sheet = n.kind === 'paper' ? sprite(paperTex(n.color), 0xffffff) : null, ring = face || n.risk ? sprite(ringTex, n.color) : null;
    if (ring) g.add(ring); if (sheet) { sheet.renderOrder = 4; g.add(sheet); }
    world.add(g); const on = n.viewOnly ? 0 : 1;
    M[n.id] = { n, g, glow, ring, sheet, face, pos: n.at.clone(), goal: n.at.clone(), want: on, vis: on, lit: 1, hit: 0, born: arriving.has(n.id) ? -1 : 1, phase: i * 1.7, from: new THREE.Vector3(-3.4 + (i % 3) * 0.3, -2 - (i % 4) * 0.2, 1) };
  });

  // links: one soft line each, with a single light travelling the way the money moves
  const SEG = 14, LN = graph.links.length, lp = new Float32Array(LN * SEG * 6), lc = new Float32Array(LN * SEG * 6), pp = new Float32Array(LN * 3), pc = new Float32Array(LN * 3);
  const lg = new THREE.BufferGeometry(), pg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('color', new THREE.BufferAttribute(lc, 3)); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })), dots = new THREE.Points(pg, new THREE.PointsMaterial({ map: moveTex, size: mini ? 0.045 : 0.032, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  lines.frustumCulled = dots.frustumCulled = false; lines.renderOrder = 1; dots.renderOrder = 2; world.add(lines, dots);
  let spreadness = 0;
  const LC = graph.links.map((l) => new THREE.Color(l.color)), q0 = new THREE.Vector3(), q1 = new THREE.Vector3(), q2 = new THREE.Vector3();
  const curve = (a, c, b, t, o) => o.set(0, 0, 0).addScaledVector(a, (1 - t) * (1 - t)).addScaledVector(c, 2 * t * (1 - t)).addScaledVector(b, t * t);
  function drawLinks(t, focus) {
    graph.links.forEach((l, i) => {
      const A = M[l.a], B = M[l.b], a = A.g.position, b = B.g.position, c = q0.copy(a).add(b).multiplyScalar(0.5); c.y += (a.y - b.y) * 0.22; c.x += (b.x - a.x) * 0.12;
      const on = focus ? l.a === focus || l.b === focus : true, born = Math.min(clamp(A.born * 4 - 3), clamp(B.born * 4 - 3)), k = (1 - spreadness) * Math.min(A.vis, B.vis) * Math.min(A.lit, B.lit) * born * ease(U.uBorn.value) * (l.faint ? (focus || graph.calm ? 0.5 : 0) : 1) * (on ? (focus ? 0.9 : graph.calm ?? 0.3) : 0.05), C = LC[i];
      curve(a, c, b, 0, q1);
      for (let s = 0; s < SEG; s++) { const o = (i * SEG + s) * 6; lp[o] = q1.x; lp[o + 1] = q1.y; lp[o + 2] = q1.z; curve(a, c, b, (s + 1) / SEG, q1); lp[o + 3] = q1.x; lp[o + 4] = q1.y; lp[o + 5] = q1.z; for (let j = 0; j < 2; j++) { lc[o + j * 3] = C.r * k; lc[o + j * 3 + 1] = C.g * k; lc[o + j * 3 + 2] = C.b * k; } }
      const u = (t * 0.22 + i * 0.37) % 1, f = reduce ? 0 : k * 2 * Math.sin(u * Math.PI); curve(a, c, b, u, q2); pp[i * 3] = q2.x; pp[i * 3 + 1] = q2.y; pp[i * 3 + 2] = q2.z; pc[i * 3] = C.r * f; pc[i * 3 + 1] = C.g * f; pc[i * 3 + 2] = C.b * f;
    });
    [lg, pg].forEach((g) => { g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; });
  }

  renderer.setClearColor(0x000000, 1);

  const view = { yaw, pitch: 0.06, ty: yaw, tp: 0.06, vy: 0, dist: 8, td: 8, x: 0, idle: 0 };
  let picked = null, hover = null, off = { x: 0, y: 0 }, ids = null, fixed = null, dense = false, labelW = 120, lastW = 0;
  const base = () => Math.max((2.46 * 1.02) / (T * (W() / H())), (1.72 * SY) / T) * (mini ? 1.04 : W() / H() > 1.3 ? 1.12 / fill : 1);
  function resize() {
    const pr = Math.min(devicePixelRatio, small() ? 2 : 1.75); renderer.setPixelRatio(pr); renderer.setSize(W(), H(), false); 
    camera.aspect = W() / H(); camera.updateProjectionMatrix(); U.uPix.value = pr; SY = !mini && camera.aspect < 1.2 ? 1.28 : 1; shell.scale.y = SY; view.td = base();
    if (lastW !== W()) { lastW = W(); layout(); }
  }
  /** Rows across the widest part of the head, as many as the names need and no more. */
  function layout() {
    Object.values(M).forEach((m) => { m.want = ids ? 0 : m.n.viewOnly ? 0 : 1; m.goal.copy(m.n.at); m.goal.y *= SY; });
    dense = false; if (!ids?.length) return;
    const u = H() / (2 * T * base()), A = 2.0, B = 0.98 * SY, yc = 0.24 * SY, n = ids.length; let rows, caps;
    for (let R = 1; R <= 12; R++) {
      const gap = (2 * B) / R; rows = Array.from({ length: R }, (_, i) => yc + B - (i + 0.5) * gap);
      caps = rows.map((y) => Math.max(1, Math.floor((2 * A * Math.sqrt(Math.max(0.12, 1 - ((y - yc) / (B * 1.22)) ** 2)) * u) / labelW)));
      if (caps.reduce((a, b) => a + b, 0) >= n && (R > 1 || n < 4) && (R > 2 || n < 7)) break;
    }
    const sum = caps.reduce((a, b) => a + b, 0), c = caps.map((x) => Math.min(x, Math.floor((n * x) / sum))); let left = n - c.reduce((a, b) => a + b, 0);
    const mid = rows.map((_, i) => i).sort((a, b) => Math.abs(a - (rows.length - 1) / 2) - Math.abs(b - (rows.length - 1) / 2));
    for (let k = 0; left > 0 && k < 60; k++) { const i = mid[k % mid.length]; if (c[i] < caps[i] || k > 30) { c[i]++; left--; } }
    if (fixed) { rows = fixed.map((_, i) => yc + B - (i + 0.5) * ((2 * B) / fixed.length)); fixed.forEach((f, i) => { c[i] = f.length; }); c.length = fixed.length; }
    dense = ((2 * B) / rows.length) * u < 46 || (!!fixed && n > 6 && Math.max(...c) === 2); if (dense) rows = rows.map((y) => yc + (y - yc) * 0.86);
    let k = 0; rows.forEach((y, r) => { const wide = 2 * A * Math.sqrt(Math.max(0.12, 1 - ((y - yc) / (B * 1.22)) ** 2)), lw = fixed ? Math.min(labelW, (wide * u) / c[r]) : labelW, step = c[r] > 1 ? Math.max(wide / c[r], Math.min((wide * u - lw) / (c[r] - 1), labelW * 1.6) / u) : 0, col = 158 / u; for (let j = 0; j < c[r]; j++, k++) { const m = M[ids[k]]; if (!m) continue; m.want = 1; m.goal.set(dense && fixed ? (j - (W() < 380 ? 0.58 : 0.5)) * col : (j - (c[r] - 1) / 2) * step, y, small() ? 0 : ((j + r) % 2 ? 0.1 : -0.1)); } });
  }
  const near = (id) => new Set([id, ...graph.links.filter((l) => l.a === id || l.b === id).flatMap((l) => [l.a, l.b])]);
  const tmp = new THREE.Vector3();
  function project(id) { const m = M[id]; m.g.getWorldPosition(tmp); const depth = tmp.z; tmp.project(camera); return { x: (tmp.x * 0.5 + 0.5) * W(), y: (-tmp.y * 0.5 + 0.5) * H(), depth, lit: m.lit * m.vis * clamp(m.born), size: (m.n.size * H()) / (2 * T * view.dist) }; }
  function pick(id, quiet) {
    picked = id && M[id] ? id : null;
    view.td = base();
    if (!quiet) onPick(picked ? M[id].n : null);
  }

  // drag to turn, tap to choose
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { if (mini) return; drag = { x: e.clientX, sx: e.clientX, sy: e.clientY, moved: false }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    if (drag) { const dx = e.clientX - drag.x; if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true; if (drag.moved) { view.ty += dx * 0.006; view.vy = dx * 0.006; view.idle = -3; } drag.x = e.clientX; return; }
    if (mini || e.pointerType === 'touch') return; hover = hit(e.clientX - r.left, e.clientY - r.top); canvas.style.cursor = hover ? 'pointer' : 'grab';
  });
  const end = (e) => { if (!drag) return; if (!drag.moved) { const r = canvas.getBoundingClientRect(); pick(hit(e.clientX - r.left, e.clientY - r.top)); } drag = null; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', () => { drag = null; }); canvas.addEventListener('pointerleave', () => { hover = null; });
  function hit(x, y) { let best = null, bd = 30; graph.nodes.forEach((n) => { const p = project(n.id), d = Math.hypot(p.x - x, p.y - y) - (p.depth > 0 ? 4 : 0); if (d < bd && p.lit > 0.3) { bd = d; best = n.id; } }); return best; }

  const clock = new THREE.Clock(); let visible = true, stop = false;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.1), t = (U.uTime.value += dt), k = reduce ? 1 : 1 - Math.exp(-5 * dt), k2 = reduce ? 1 : 1 - Math.exp(-4.2 * dt);
    if (U.uBorn.value < 1) U.uBorn.value = Math.min(1, U.uBorn.value + dt / 2);
    view.idle += dt;
    if (!reduce && !drag) { view.ty += view.vy; view.vy *= 0.93; if (view.idle > 0) view.ty += ((ids ? Math.sin(t * 0.4) * 0.03 : yaw + Math.sin(t * 0.25) * 0.05) - view.ty) * (1 - Math.exp(-1.4 * dt)); }
    view.yaw = lerp(view.yaw, view.ty, k); view.pitch = lerp(view.pitch, 0, k); view.dist = lerp(view.dist, view.td, k); view.x = lerp(view.x, off.x, k);
    world.rotation.set(view.pitch, view.yaw, 0); const a = ease(U.uBorn.value), span = T * view.dist;
    camera.position.set(0, 0, view.dist + (1 - a) * 3); world.position.set(view.x * span * camera.aspect, off.y * span - (SY > 1 ? 0.12 : 0), 0);
    spreadness = lerp(spreadness, ids ? 1 : 0, k2); const big = ids && !small() ? 1.5 : 1;
    const focus = hover || picked, set = focus ? near(focus) : null;
    Object.values(M).forEach((m) => {
      m.vis = lerp(m.vis, m.want, k2); m.pos.lerp(m.goal, k2); m.g.position.copy(m.pos);
      if (m.born < 1) { m.born = Math.min(1, m.born + dt / 1.5); m.g.position.lerpVectors(m.from, m.pos, ease(clamp(m.born))); }
      m.g.visible = m.born > 0 && m.vis > 0.01;
      m.lit = lerp(m.lit, set ? (set.has(m.n.id) || (ids && m.n.id !== focus) ? (m.n.id === focus ? 1 : ids ? 0.6 : 0.9) : 0.14) : 1, reduce ? 1 : 1 - Math.exp(-7 * dt)); m.hit = lerp(m.hit, m.n.id === focus ? 1 : 0, 1 - Math.exp(-9 * dt));
      const o = m.lit * m.vis * a, per = (2 * T * view.dist) / H(), sm = mini ? 0.62 : 1; // marks keep one size on screen
      const s = per * sm * (m.face ? (m.n.id === 'core' ? 52 : small() ? 34 : 42) : m.n.ring ? 118 : m.n.kind === 'hub' ? 17 : m.n.tiny && !ids ? 7 : 11 + clamp((m.n.size - 0.1) / 0.13) * 9) * (1 + m.hit * 0.18);
      m.glow.scale.setScalar(s); m.glow.material.opacity = o * (m.sheet || (dense && !m.face) || (m.n.hub && (!ids || small())) ? 0 : m.n.ring ? (ids ? 0 : 0.3) : 1);
      if (m.ring) { const p = (t * 0.3 + m.phase) % 1, k = m.face ? m.hit : m.n.risk && !dense ? 1 : 0; m.ring.scale.setScalar(s * (1 + p * (m.face ? 0.35 : 0.9))); m.ring.material.opacity = reduce ? 0 : (1 - p) * 0.6 * o * k; }
      if (m.sheet) { const h = per * sm * (ids ? (small() ? 30 : 38) : 20) * (m.born < 1 ? 1 + (1 - clamp(m.born)) * 2.4 : 1) * (1 + m.hit * 0.2); m.sheet.scale.set(h * 0.775, h, 1); m.sheet.material.opacity = dense ? 0 : o; }
    });
    drawLinks(t, focus); world.updateMatrixWorld(true); camera.updateMatrixWorld(); renderer.render(scene, camera); onFrame(api);
  }
  const loop = () => renderer.setAnimationLoop(visible && !document.hidden && !stop ? frame : null);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; loop(); }).observe(canvas); document.addEventListener('visibilitychange', loop);
  new ResizeObserver(resize).observe(canvas);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop = true; loop(); document.documentElement.classList.add('no-gl'); });
  const api = {
    graph, project, pick, W, H, small, get picked() { return picked; }, get hover() { return hover; }, get spread() { return !!ids; }, get dense() { return dense; },
    setHover: (id) => { hover = id; }, setOffset: (x, y = 0) => { off = { x, y }; },
    /** Show only these, laid out to be read. null brings everything back. tone: id to colour. */
    setView: (list, tone = null, w = labelW) => { const rows = Array.isArray(list?.[0]); fixed = rows ? list.map((r) => r.filter((id) => M[id])).filter((r) => r.length) : null; const flat = rows ? fixed.flat() : list; ids = flat?.length ? flat.filter((id) => M[id]) : null; const tones = tone; labelW = w; picked = null; hover = null; view.td = base(); view.idle = 1; layout(); Object.values(M).forEach((m) => { const c = tones?.get(m.n.id) ?? m.n.color; if (!m.face) m.glow.material.color.set(c); m.ring?.material.color.set(c); }); },
    replay: () => { if (reduce) return; let i = 0; Object.values(M).forEach((m) => { if (m.n.kind === 'paper') m.born = -0.25 * i++; }); },
  };
  let q = 0; arriving.forEach((id) => { if (M[id]) M[id].born = reduce ? 1 : -1.2 - 0.35 * q++; });
  resize(); view.dist = view.td; loop(); return api;
}
export const createFamilyMap = createMind;

/** Names for the lights, as real buttons. Places the most important first and never lets two overlap. */
export function labelMind(host, graph, onPick, { amounts = true } = {}) {
  const btn = {}, shown = new Set(); let tick = 0, map = null;
  [...graph.nodes].sort((a, b) => a.rank - b.rank).forEach((n) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = `ml ml-${n.kind}${n.risk ? ' ml-risk' : ''}`; b.textContent = n.label; b.setAttribute('aria-pressed', 'false'); b.style.setProperty('--c', '#' + n.color.toString(16).padStart(6, '0'));
    if (amounts && n.money && n.kind !== 'person') b.append(Object.assign(document.createElement('span'), { className: 'mono amt', textContent: short(n.money) }));
    if (n.count) b.append(Object.assign(document.createElement('span'), { className: 'amt cnt', textContent: n.count }));
    b.addEventListener('click', () => onPick(n)); b.addEventListener('focus', () => b.matches(':focus-visible') && map?.setHover(n.id)); b.addEventListener('blur', () => map?.setHover(null));
    b.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && map?.setHover(n.id)); b.addEventListener('pointerleave', () => map?.setHover(null));
    host.append(b); btn[n.id] = b;
  });
  const place = (m) => {
    map = m; const pts = graph.nodes.map((n) => ({ n, p: m.project(n.id) })), side = (n) => n.inline && !m.spread, drop = ({ n, p }) => n.hub && m.small() ? 9 : (side(n) || (n.ring && !m.spread)) ? -11 : m.dense ? -11 : n.kind === 'person' ? (m.small() ? 18 : 24) : (n.kind === 'paper' ? (m.spread && !m.small() ? 27 : m.spread ? 18 : 16) : 11);
    if (tick++ % 6 === 0) {
      host.classList.toggle('dense', m.dense); shown.clear(); const boxes = [], focus = m.hover || m.picked, order = pts.filter(({ n, p }) => p.lit > 0.4 && (m.spread || !n.tiny || n.id === focus)).sort((a, b) => (b.n.id === focus) - (a.n.id === focus) || a.n.rank - b.n.rank || b.p.depth - a.p.depth);
      for (const x of order) {
        const { n, p } = x, w = btn[n.id].offsetWidth || 80, b = { x: side(n) ? p.x + (n.hub ? -7 : 8) : p.x - (m.dense ? 62 : w / 2), y: p.y + drop(x), w, h: 22 };
        const e = m.spread ? 5 : 0; // in a chosen set every name shows; neighbours may touch, never cover
        if (b.x < -4 || b.x + b.w > m.W() + 4 || b.y > m.H() - 20 || boxes.some((o) => b.x + e < o.x + o.w - e && b.x + b.w - e > o.x + e && b.y + e < o.y + o.h - e && b.y + b.h - e > o.y + e)) continue;
        boxes.push(b); shown.add(n.id);
      }
    }
    pts.forEach((x) => { const b = btn[x.n.id], on = shown.has(x.n.id); b.style.transform = `translate3d(${x.p.x.toFixed(1)}px,${(x.p.y + drop(x)).toFixed(1)}px,0) translateX(${side(x.n) ? (x.n.hub ? '-7px' : '8px') : m.dense ? '-62px' : '-50%'})`; b.classList.toggle('cap', !!x.n.hub && !m.spread); b.style.opacity = on ? (x.p.lit > 0.55 ? 1 : 0.5) : 0; b.style.visibility = on ? 'visible' : 'hidden'; });
  };
  return { btn, place };
}

/* ---------- everything, A to Z ---------- */
/** Every kind of money, paper and promise that runs through an Indian home. way: in, out or keep. */
export const ATLAS = [
  ['in', 'Money in', 0x7FD4A8, ['Salary', 'Bonus', 'Pension', 'Rent received', 'FD interest', 'Dividends', 'Freelance income', 'Business income', 'Farm income', 'Money from abroad', 'Tax refund', 'Scholarship']],
  ['out', 'Home bills', 0xFFD9A0, ['Electricity', 'Water', 'Gas cylinder', 'Mobile', 'Broadband', 'DTH', 'House rent', 'Society dues', 'House help', 'FASTag', 'Subscriptions', 'UPI autopay']],
  ['out', 'Children and care', 0xFFC2A1, ['School fees', 'College fees', 'Coaching', 'Exam fees', 'Hostel', 'Daycare', 'Medicines', 'Doctor visits', 'X-rays and lab tests', "Parents' care"]],
  ['owe', 'Loans and cards', 0xFF9C8A, ['Home loan', 'Car loan', 'Bike loan', 'Education loan', 'Personal loan', 'Gold loan', 'Kisan Credit Card', 'Credit cards', 'Buy now, pay later', 'Overdraft', 'Quarterly interest']],
  ['keep', 'Insurance', 0xA9C8FF, ['Life policies', 'Term plan', 'Health cover', 'Car insurance', 'Bike insurance', 'Home insurance', 'Accident cover', 'Travel insurance', 'Crop insurance', 'ULIP', 'PMJJBY', 'PMSBY']],
  ['keep', 'Savings and investments', 0x8FE0E6, ['Savings account', 'Fixed deposits', 'Recurring deposits', 'SIP', 'Mutual funds', 'Shares', 'Bonds', 'Jewellery and gold', 'EPF', 'PPF', 'NPS', 'Zero-balance a/c']],
  ['keep', 'Post office and schemes', 0xC6E39A, ['NSC', 'KVP', 'Senior savings', 'Monthly income', 'Sukanya Samriddhi', 'Atal Pension', 'PM-KISAN', 'Ayushman card', 'LPG subsidy', 'Ration card', 'Jan Dhan']],
  ['out', 'Taxes', 0xF4B860, ['Income tax', 'Advance tax', 'TDS', 'GST', 'Property tax', 'Capital gains tax', 'Professional tax', 'ITR filing', 'Vehicle tax']],
  ['keep', 'Property and papers', 0xE8DCC8, ['House papers', 'Land records', 'Rent agreement', 'Nominees', 'Will', 'Bank locker', 'Vehicle RC', 'Yearly car service', 'Share certificates', 'Old passbooks', 'Warranties']],
  ['owe', 'Promises and people', 0xFFB3BE, ['Money lent', 'Money borrowed', 'Udhaar at the shop', 'Chit fund', 'Committee', 'Shagun and gifts', 'Festival budget', 'Wedding fund', 'Donations', 'Pocket money', 'Money sent home']],
];
const HUB = ['Money in', 'Home bills', 'Family care', 'Loans', 'Insurance', 'Savings', 'Schemes', 'Taxes', 'Papers', 'Promises'];
function atlasGraph() {
  const nodes = [{ id: 'core', kind: 'person', size: 0.3, color: COL.person, label: 'Your home', at: new THREE.Vector3(-0.04, 0.2, 0), data: {}, rank: 0 }], links = [];
  ATLAS.forEach(([way, name, color, items], i) => {
    const a = (i / ATLAS.length) * Math.PI * 2 + 0.32, hub = new THREE.Vector3(Math.cos(a) * 1.5 - 0.04, 0.16 + Math.sin(a) * (Math.sin(a) > 0 ? 0.92 : 0.78), 0);
    nodes.push({ id: 'g' + i, kind: 'hub', ring: true, size: 0.19, color, label: HUB[i], count: items.length, at: hub, data: {}, rank: 1, group: i }); links.push(way === 'in' ? ['g' + i, 'core', color] : ['core', 'g' + i, color]);
    items.forEach((t, k) => {
      const b = (k / items.length) * Math.PI * 2 + Math.PI / 2, at = new THREE.Vector3(hub.x + Math.cos(b) * 0.325, hub.y + Math.sin(b) * 0.325, 0);
      nodes.push({ id: `t${i}-${k}`, kind: 'item', tiny: true, size: 0.1, color, label: t, at, data: {}, rank: 2 + k / 20, group: i }); links.push(way === 'in' ? [`t${i}-${k}`, 'g' + i, color, 1] : ['g' + i, `t${i}-${k}`, color, 1]);
    });
  });
  return { calm: 0.34, nodes, links: links.map(([a, b, color, faint]) => ({ a, b, color, faint: !!faint })) };
}
const atlas = document.querySelector('[data-atlas]');
if (atlas) {
  const at = (s) => atlas.querySelector(s), hex = (c) => '#' + c.toString(16).padStart(6, '0'), graph = atlasGraph(), total = ATLAS.reduce((a, x) => a + x[3].length, 0);
  document.querySelectorAll('[data-atlas-n]').forEach((e) => { e.textContent = total; });
  const WAY = { in: 'comes in', out: 'goes out', owe: 'to settle', keep: 'to keep safe' };
  const chips = at('[data-atlas-chips]'), say = at('[data-atlas-say]'); let now = -1, map = null, timer = 0, touched = false;
  chips.innerHTML = `<button type="button" data-g="-1" aria-pressed="true">Everything</button>${ATLAS.map(([, n, c], i) => `<button type="button" data-g="${i}" aria-pressed="false"><i style="background:${hex(c)}"></i>${n}</button>`).join('')}`;
  const show = (i, id) => {
    now = i; chips.querySelectorAll('button').forEach((b) => { const on = +b.dataset.g === i; b.setAttribute('aria-pressed', String(on)); if (on && chips.scrollWidth > chips.clientWidth) chips.scrollTo({ left: b.offsetLeft - 20, behavior: 'smooth' }); });
    const hubs = (map && map.W() < 400 ? [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9]] : [[0, 1], [2, 3, 4], [5, 6, 7], [8, 9]]).map((r) => r.map((k) => 'g' + k));
    map?.setView(i < 0 ? (map.small() ? hubs : null) : (map.small() ? pairs : (x) => x)(ATLAS[i][3].map((_, k) => `t${i}-${k}`)), null, map.small() ? (i < 0 ? 104 : 148) : 180);
    say.textContent = i < 0 ? `${ATLAS.length} parts of family money, ${total} things to remember.` : `${ATLAS[i][1]}: ${ATLAS[i][3].length} things, ${WAY[ATLAS[i][0]]}.`;
    if (id) map?.pick(id, true);
  };
  const stopTour = () => { touched = true; clearInterval(timer); };
  const go = (n) => { stopTour(); if (n.kind === 'hub') show(n.group); else if (n.kind === 'person') show(-1); else show(n.group, n.id); };
  const L = labelMind(at('[data-atlas-labels]'), graph, go, { amounts: false });
  map = createMind(at('canvas'), { graph, onFrame: L.place, onPick: (n) => n && go(n), yaw: 0, fill: 1.16 });
  if (!map) atlas.classList.add('flat');
  chips.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { stopTour(); show(+b.dataset.g); } });
  show(-1); addEventListener('resize', () => show(now));
  // a slow tour until someone takes over
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  new IntersectionObserver(([e]) => { clearInterval(timer); if (e.isIntersecting && !touched && !still && map) timer = setInterval(() => show(now + 1 >= ATLAS.length ? -1 : now + 1), 4200); }, { threshold: 0.45 }).observe(at('canvas'));
  // the full index, A to Z
  const all = ATLAS.flatMap(([, , c, items], i) => items.map((t, k) => ({ t, c, i, id: `t${i}-${k}` }))).sort((a, b) => a.t.localeCompare(b.t)), by = {};
  all.forEach((x) => (by[x.t[0].toUpperCase()] ??= []).push(x));
  const idx = document.querySelector('[data-atlas-index]');
  idx.innerHTML = Object.entries(by).map(([l, xs]) => `<div><dt>${l}</dt><dd>${xs.map((x) => `<button type="button" data-id="${x.id}" data-g="${x.i}"><i style="background:${hex(x.c)}"></i>${esc(x.t)}</button>`).join('')}</dd></div>`).join('');
  idx.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; stopTour(); show(+b.dataset.g, b.dataset.id); atlas.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }); });
  idx.closest('details').open = innerWidth > 820;
}

/* ---------- the page ---------- */
const $ = (s) => document.querySelector(s);
const stage = $('[data-map]');
if (stage) {
  const papers = approvedPapers();
  const seen = new Set(store.get('mapSeen', [])), fresh = new Set(papers.map((p) => 'paper-' + p.id).filter((id) => !seen.has(id)));
  const toCheck = papers.filter((p) => p.verdict.bucket === 'check').reduce((a, p) => a + (p.verdict.amount || 0), 0);
  const labels = $('[data-labels]'), kv = (r) => r.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  const panel = { t: $('[data-d-title]'), s: $('[data-d-sub]'), kv: $('[data-d-kv]'), a: $('[data-d-act]'), p: $('[data-panel]') };
  const money = (n, cls = '') => `<span class="mono ${cls}">${inr(n)}</span>`;

  const call = (id) => ({ alex: 'you', maria: 'Mom', david: 'Dad' })[id] ?? memberName(id);
  const without = (id) => {
    const h = handover(id, papers), next = id === 'maria' ? 'Dad' : 'Mom', who = call(id), his = who === 'you' ? 'your' : who + '’s';
    const tone = new Map([...h.open.map((a) => [a.id, COL.risk]), ...h.blank.map((p) => ['paper-' + p.id, COL.risk]), ...h.ready.map((a) => [a.id, COL.in]), ...h.named.map((p) => ['paper-' + p.id, COL.in]), ...h.unknown.map((p) => ['paper-' + p.id, COL.out]), ...h.payments.map((i) => [i.id, COL.out]), ...h.income.map((i) => [i.id, COL.out])]);
    filterNow = 'gone'; map?.setView(map.small() ? pairs([...tone.keys()]) : [...tone.keys()], tone, map.small() ? 136 : 190); document.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.filter === 'gone'))); Object.values(btn).forEach((b) => b.setAttribute('aria-pressed', 'false'));
    panel.t.textContent = 'Is everything in place?'; panel.p.scrollTop = 0;
    panel.s.textContent = h.openTotal ? `Almost. ${inr(h.openTotal)} in ${his} name has no nominee yet. Adding ${next} takes one short form.` : `Yes. Everything in ${his} name has a nominee.`;
    const steps = [...h.open.map((a) => `Add ${next} as nominee at ${a.bank}`), ...h.blank.map((p) => `Ask about the nominee on the ${p.verdict.title.toLowerCase().startsWith('fixed') ? 'old deposit' : PAPER[p.paper.kind].toLowerCase()}`), ...(h.payments.length ? [`Show ${next} where the ${h.payments.length} bill${h.payments.length > 1 ? 's are' : ' is'} paid from`] : []), ...(h.namedHere.length && !h.open.length ? [`Name a second nominee where only ${who === 'you' ? 'you are' : who + ' is'} named`] : [])].slice(0, 3);
    panel.kv.innerHTML = kv([['No nominee yet', money(h.openTotal, h.openTotal ? 'amt-due' : '')], ['Nominee in place', money(h.readyTotal, 'amt-in')], ...(h.unknown.length ? [['Nominee not shown', `${h.unknown.length} paper${h.unknown.length > 1 ? 's' : ''}`]] : []), [`Bills paid from ${his} account`, h.payments.length ? money(h.payments.reduce((a, i) => a + i.amount, 0)) : 'None'], ...(h.income.length ? [[`Comes into ${his} account`, money(h.income.reduce((a, i) => a + i.amount, 0))]] : [])])
      + (steps.length ? `<div class="todo"><dt>Small things to do together</dt><dd><ol>${steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></dd></div>` : '');
    panel.a.innerHTML = `${id === 'david' ? '<a class="b b-main" href="parent.html">Show Dad his step, in Hindi</a>' : ''}<button class="b b-line" type="button" data-back>See the whole family</button>`;
  };
  const sheet = balanceSheet(papers), found = sheet.fromPapers, before = balanceSheet(papers.filter((p) => !fresh.has('paper-' + p.id))).netWorth, added = sheet.netWorth - before;
  const signed = (n) => (n < 0 ? '−' : '+') + inr(Math.abs(n));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches; let counted = !added;
  /** The total climbs from what it was to what it is now, once, when new papers land. */
  const countUp = (el) => { if (counted || still || !el) return; counted = true; const t0 = performance.now() + 900, step = (t) => { const k = clamp((t - t0) / 1800), e = 1 - Math.pow(1 - k, 4); if (!el.isConnected) return; el.textContent = inr(before + added * e); if (k < 1) requestAnimationFrame(step); }; el.textContent = inr(before); requestAnimationFrame(step); };
  const VIEW = {
    own: ['What we own', 'tone-own', found > 0 ? `Includes ${inr(found)} from papers you approved, at the amount printed on them.` : 'Homes, savings and investments, at the latest value in the records.'],
    owe: ['What we owe', 'tone-owe', MINE ? 'Card dues found in your mail.' : 'No home, car or personal loans in the records.'],
    in: [MINE ? 'Money in' : 'Money in this month', 'tone-in', MINE ? 'Found in your mail, within 30 days of today.' : 'Everything that reaches home this month.'],
    out: [MINE ? 'Money out' : 'Money out this month', 'tone-out', MINE ? 'Found in your mail, within 30 days of today.' : 'Every bill, fee, renewal and investment this month.'],
  };
  const row = (id, name, note, amt, tone, attr = 'data-go') => `<li><button type="button" ${attr}="${id}"><i class="${tone}" aria-hidden="true"></i><span><b>${esc(name)}</b><small>${esc(note)}</small></span><span class="mono">${amt}</span></button></li>`;
  const listView = (k) => {
    const [title, tone, note] = VIEW[k], rows = sheet.rows[k];
    panel.t.innerHTML = `${title}<strong class="mono big">${inr(sheet.totals[k])}</strong>`; panel.s.textContent = note;
    panel.kv.innerHTML = `<ul class="led">${rows.map((r) => row(r.id, r.name, `${cap(call(r.who))} · ${r.note}`, inr(r.amount), tone)).join('')}</ul>`;
    panel.a.innerHTML = '<button class="b b-line" type="button" data-back>Back to net worth</button>';
  };
  const papersView = () => {
    panel.t.innerHTML = `From papers you approved<strong class="mono big">${signed(found)}</strong>`; panel.s.textContent = 'Counted in net worth at the amount printed on each paper. The bank, insurer or person still has to confirm it.';
    panel.kv.innerHTML = `<ul class="led">${papers.map((p) => row('paper-' + p.id, p.verdict.title, p.verdict.next, p.worth ? signed(p.worth) : 'No price', p.worth < 0 ? 'tone-owe' : p.worth ? 'tone-in' : 'tone-own')).join('')}</ul>`;
    panel.a.innerHTML = '<a class="b b-main" href="ask.html?q=cupboard">Ask about these papers</a><button class="b b-line" type="button" data-again>Watch them arrive again</button><button class="b b-text" type="button" data-back>Back to net worth</button>';
  };
  const p0 = (d) => { const w = papers.find((p) => p.id === d.id)?.worth ?? 0; return w ? `<span class="mono ${w > 0 ? 'amt-in' : 'amt-due'}">${signed(w)}</span>` : 'Nothing until it has a price'; };
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  const show = (k) => { filterNow = k; document.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.filter === k))); lay(); describe(null); };
  const ids = { own: () => sheet.rows.own.map((r) => r.id), owe: () => sheet.rows.owe.map((r) => r.id), in: () => sheet.rows.in.map((r) => r.id), out: () => sheet.rows.out.map((r) => r.id), papers: () => papers.map((p) => 'paper-' + p.id) };
  const lay = () => { if (!map || filterNow === 'gone') return; const s = map.small(); const own = ids[filterNow]?.(); map.setView((s && own?.length > 3 ? pairs(own) : own) ?? (s ? [MEMBERS.map((m) => m.id), ['hub-own', 'hub-owe'], ['hub-in', 'hub-out'], papers.length ? ['hub-papers'] : []] : null), null, s ? 136 : 190); };
  const overview = () => {
    if (VIEW[filterNow]) { listView(filterNow); return; }
    if (filterNow === 'papers') { papersView(); return; }
    const t = sheet.totals, top = sheet.rows.out[0];
    if (MINE) { panel.t.innerHTML = `From your own Gmail<strong class="mono big">${signed(sheet.month)}</strong>`; panel.s.textContent = `${ITEMS.length} money items, read just now. They stay in this tab and go when you close it.`; }
    else {
      panel.t.innerHTML = `Family net worth<strong class="mono big" data-count>${inr(sheet.netWorth)}</strong>${added ? `<span class="grew mono">${signed(added)} from ${fresh.size} paper${fresh.size > 1 ? 's' : ''} you just approved</span>` : ''}`; countUp(panel.t.querySelector('[data-count]'));
      panel.s.textContent = found ? `Was ${inr(sheet.netWorth - found)} before the papers. They count at the printed amount until the bank confirms.` : 'What the family owns, less what it owes.';
    }
    panel.kv.innerHTML = `<div class="bar"${MINE ? ' hidden' : ''} role="img" aria-label="Owned ${inr(t.own)}, owed ${inr(t.owe)}"><i class="tone-own" style="flex:${t.own}"></i><i class="tone-owe" style="flex:${Math.max(t.owe, t.own * 0.012)}"></i></div><ul class="led">
      ${MINE ? '' : row('own', 'What we own', `${sheet.rows.own.length} things`, inr(t.own), 'tone-own', 'data-show')}${row('owe', 'What we owe', sheet.rows.owe.length ? `${sheet.rows.owe.length} to pay` : 'Nothing found', inr(t.owe), 'tone-owe', 'data-show')}
      ${row('in', 'Money in this month', `${sheet.rows.in.length} source${sheet.rows.in.length === 1 ? '' : 's'}`, inr(t.in), 'tone-in', 'data-show')}${row('out', 'Money out this month', `${sheet.rows.out.length} payment${sheet.rows.out.length === 1 ? '' : 's'}`, inr(t.out), 'tone-out', 'data-show')}
      ${papers.length ? row('papers', 'From papers', 'Included above, still to confirm', signed(found), 'tone-in', 'data-show') : ''}</ul>
      <p class="month">${sheet.month >= 0 ? `${inr(sheet.month)} left over this month.` : `${inr(-sheet.month)} more goes out than comes in this month, mostly the ${esc(MINE ? top?.name ?? '' : top.name.split(',')[0].toLowerCase())} of ${inr(top?.amount ?? 0)}.`}</p>`;
    panel.a.innerHTML = MINE ? '<a class="b b-line" href="reads.html">Back to mail</a><a class="b b-text" href="brain.html">See the sample family</a>' : papers.length ? '<a class="b b-main" href="ask.html?q=cupboard">Ask about these papers</a>' : '<a class="b b-main" href="papers.html">Show it an old paper</a>';
  };
  const describe = (n) => {
    panel.p.scrollTop = 0; Object.entries(btn).forEach(([id, b]) => b.setAttribute('aria-pressed', String(!!n && id === n.id)));
    if (!n) { overview(); return; }
    const d = n.data, back = '<button class="b b-line" type="button" data-back>See the whole family</button>';
    if (MINE && n.kind === 'person') { overview(); return; }
    if (n.kind === 'person') {
      const its = ITEMS.filter((i) => i.ownerMemberId === n.id), mine = map ? map.graph.nodes.filter((x) => x.kind === 'paper' && x.owner === n.id) : [], sum = (q) => its.filter((i) => i.dir === q).reduce((a, i) => a + i.amount, 0);
      panel.t.textContent = n.id === 'alex' ? `${d.name} (you)` : `${d.name} (${n.label})`; panel.s.textContent = { alex: 'In London. Looks after the family’s money from far away.', maria: 'Back home in Pune.', david: 'Back home in Pune. Most of the cupboard is in his name.', sam: 'At college in Bengaluru.' }[n.id] ?? d.shortLabelEn;
      panel.kv.innerHTML = kv([['Owns', money(sheet.rows.own.filter((r) => r.who === n.id).reduce((a, r) => a + r.amount, 0))], ['Owes', money(sheet.rows.owe.filter((r) => r.who === n.id).reduce((a, r) => a + r.amount, 0))], ['Money in', money(sum('in'), 'amt-in')], ['Money out', money(sum('out'))], ['Accounts', esc(ACCOUNTS.filter((a) => a.holderId === n.id).map((a) => a.bank).join(', ') || 'None')], ...(mine.length ? [['From the cupboard', `${mine.length} paper${mine.length > 1 ? 's' : ''}`]] : [])]); panel.a.innerHTML = `<button class="b b-main" type="button" data-without="${n.id}">Is everything in place?</button>` + back;
    } else if (n.kind === 'asset') {
      panel.t.textContent = d.name; panel.s.textContent = `${d.note}.`; panel.kv.innerHTML = kv([['Worth', money(d.amount)], ['In the name of', esc(cap(call(d.ownerMemberId)))]]); panel.a.innerHTML = back;
    } else if (n.kind === 'account') {
      panel.t.textContent = d.bank; panel.s.textContent = `Held by ${memberName(d.holderId)}. The number is hidden, ending ${d.last4}.`;
      panel.kv.innerHTML = kv([['Balance', money(d.balance)], ['Nominee', d.nominee ? esc(call(d.nominee) === 'you' ? 'You' : call(d.nominee)) : '<span class="amt-due">Not set</span>'], ['Pays or receives', esc(ITEMS.filter((i) => i.accountId === d.id).map((i) => i.name.split(',')[0]).join(', ') || 'Nothing yet')]]); panel.a.innerHTML = back;
    } else if (n.kind === 'paper') {
      const v = d.verdict; panel.t.textContent = v.title; panel.s.textContent = v.say;
      panel.kv.innerHTML = kv([['Amount', v.amount ? money(v.amount, v.bucket === 'check' ? 'amt-due' : '') : 'Not printed on it'], ['Next step', esc(v.next)], ['Net worth', p0(d)], ['Found in', 'The family cupboard'], ...(d.paper.quotes?.maturityAmount || d.paper.quotes?.amount ? [['On the paper', `“${esc(d.paper.quotes.maturityAmount || d.paper.quotes.amount)}”`]] : [])]); panel.a.innerHTML = `${v.bucket === 'check' ? `<button class="b b-main" type="button" data-letter="${d.id}">Write the letter</button>` : ''}<a class="b b-line" href="ask.html?q=cupboard">Ask about it</a>` + back;
    } else {
      panel.t.textContent = d.name; panel.s.textContent = d.explanationEn;
      panel.kv.innerHTML = kv([['Amount', money(d.amount, d.dir === 'in' ? 'amt-in' : '')], ['Whose', esc(memberName(d.ownerMemberId))], ['From', esc(d.provider)], ['Status', d.status === 'paid' ? 'Done' : d.status === 'at_risk' ? 'Needs someone' : 'Due'], ['In the email', `“${esc(d.sourceQuotes.amount)}”`]]);
      panel.a.innerHTML = (n.id === 'ptax' ? '<a class="b b-main" href="pay.html">Pay for Mom</a>' : MINE ? `<a class="b b-line" href="https://mail.google.com/mail/#all/${encodeURIComponent(d.gmailMessageId ?? '')}" target="_blank" rel="noopener">Open the email in Gmail</a>` : '<a class="b b-line" href="reads.html">See the email</a>') + back;
    }
  };
  panel.a.addEventListener('click', (e) => { const w = e.target.closest('[data-without]'); if (w) { map?.pick(null, true); without(w.dataset.without); } if (e.target.closest('[data-again]')) { map?.pick(null, true); map?.replay(); } if (e.target.closest('[data-back]')) (filterNow !== 'all' && map?.picked ? map.pick(null) : showAll()); });
  const showAll = () => show('all');
  panel.kv.addEventListener('click', (e) => { const s = e.target.closest('[data-show]'), g = e.target.closest('[data-go]'); if (s) show(s.dataset.show); else if (g) (map ? map.pick(g.dataset.go) : describe(g0.nodes.find((n) => n.id === g.dataset.go))); });

  let filterNow = 'all', map = null;
  const g = familyGraph(), g0 = g;
  const choose = (n) => (n.hub ? show(n.hub) : map ? map.pick(n.id) : describe(n));
  const L = labelMind(labels, g, choose), btn = L.btn;
  map = createMind(stage, { graph: g, onPick: (n) => (n?.hub ? show(n.hub) : describe(n)), onFrame: L.place, arriving: fresh, fill: 0.82 });
  if (!map) document.documentElement.classList.add('no-gl');
  const fit = () => map?.setOffset(innerWidth > 1000 ? -0.25 : 0, innerWidth > 1000 ? -0.02 : 0); fit(); lay(); let lastW = innerWidth; addEventListener('resize', () => { fit(); if (innerWidth !== lastW) { lastW = innerWidth; lay(); } });
  document.querySelectorAll('[data-filter]').forEach((b) => {
    if (b.dataset.filter === 'gone') { b.hidden = !!MINE; b.addEventListener('click', () => without('david')); return; }
    if (b.dataset.filter === 'papers') { b.hidden = !papers.length; b.append(Object.assign(document.createElement('span'), { className: 'mono', textContent: ` ${papers.length}` })); }
    b.addEventListener('click', () => show(b.dataset.filter));
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') map?.pick(null); });
  if (sheet.rows.owe.length === 0) document.querySelector('[data-filter="owe"]').hidden = true;
  overview(); const ask = new URLSearchParams(location.search).get('check'); if (MEMBERS.some((m) => m.id === ask)) without(ask);
  const want = new URLSearchParams(location.search).get('show'); if (VIEW[want] || (want === 'papers' && papers.length)) show(want); 
  if (!MINE) store.set('mapSeen', papers.map((p) => 'paper-' + p.id));
  if (MINE) { $('.map-head .h1v').innerHTML = 'Your own money, <em>from your mail</em>'; document.querySelector('[data-filter="all"]').textContent = 'Everything'; document.querySelector('[data-filter="own"]').hidden = true; }
  // Saarthi's voice can move the map: "show me what we owe"
  addEventListener('saarthi:show', (e) => { const k = { net_worth: 'all', what_we_own: 'own', what_we_owe: 'owe', money_in: 'in', money_out: 'out', papers: 'papers', nominees: 'gone' }[e.detail]; if (!k || (k === 'papers' && !papers.length)) return; e.preventDefault(); if (k === 'gone') without('david'); else show(k); });
  panel.a.addEventListener('click', (e) => { const b = e.target.closest('[data-letter]'); if (b) import('./letter.js').then((m) => m.openLetter(papers.find((p) => String(p.id) === b.dataset.letter))); });
}
/* a small live copy for the Family page */
const mini = $('[data-map-mini]');
if (mini) createMind(mini, { mini: true });
/* the family's numbers on the Family page */
const strip = $('[data-networth]');
if (strip) {
  const b = balanceSheet();
  strip.innerHTML = [['', b.fromPapers ? 'Family net worth, with papers' : 'Family net worth', b.netWorth], ['?show=own', 'We own', b.totals.own], ['?show=owe', 'We owe', b.totals.owe], ['?show=in', 'In this month', b.totals.in], ['?show=out', 'Out this month', b.totals.out]].map(([q, l, n]) => `<a href="brain.html${q}">${l}<b class="mono">${inr(n)}</b></a>`).join('');
}
