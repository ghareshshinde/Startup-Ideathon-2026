/* Family money map: the household as one living 3D mind. Every light is a real record: people,
 * accounts, money in and out, and the papers read from the cupboard. Same dots, glow and travelling
 * light as the landing globe. Labels are real buttons, so it works by keyboard too. */
import { THREE, addons } from '../saarthi-ui/three-kit.js';
import { MEMBERS, ACCOUNTS, ASSETS, ITEMS, balanceSheet, handover, inr, store } from './family-data.js';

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

/* ---------- records to lights ---------- */
export function familyGraph() {
  const nodes = [], links = [];
  const spot = { alex: [-1.15, 0.42, 0.55], maria: [0.42, 0.62, 0.62], david: [1.12, -0.12, 0.42], sam: [-0.42, -0.52, 0.66] };
  MEMBERS.forEach((m) => nodes.push({ id: m.id, kind: 'person', size: 0.3, color: m.id === 'alex' ? COL.abroad : COL.person, label: m.id === 'alex' ? 'You' : m.id === 'maria' ? 'Mom' : m.id === 'david' ? 'Dad' : m.name, at: new THREE.Vector3(...spot[m.id]), data: m, rank: 0 }));
  ACCOUNTS.forEach((a) => { nodes.push({ id: a.id, owner: a.holderId, kind: 'account', own: true, money: a.balance, size: weight(a.balance), color: COL.account, label: a.bank.replace(' (UK)', ''), data: a, rank: 3 }); links.push([a.holderId, a.id, COL.account]); });
  ASSETS.forEach((a) => { nodes.push({ id: a.id, owner: a.ownerMemberId, kind: 'asset', own: true, money: a.amount, size: weight(a.amount), color: COL.account, label: a.id === 'home' ? 'Family home' : 'Mutual fund', data: a, rank: 1 }); links.push([a.ownerMemberId, a.id, COL.account]); });
  links.push(['sip', 'fund', COL.out]);
  ITEMS.forEach((i) => {
    const risk = i.status === 'at_risk' || (i.status === 'due' && !i.autoDebit), color = risk ? COL.risk : i.dir === 'in' ? COL.in : COL.out;
    nodes.push({ id: i.id, owner: i.ownerMemberId, kind: 'item', owe: i.category === 'Liability', money: i.amount, size: weight(i.amount), color, label: SHORT[i.id] || i.name.split(',')[0], risk, dir: i.dir, data: i, rank: risk ? 1 : 2 });
    links.push(i.dir === 'in' ? [i.id, i.ownerMemberId, color] : [i.ownerMemberId, i.id, color]);
    if (i.accountId) links.push([i.accountId, i.id, color, 1]);
  });
  const ownerOf = (holder) => MEMBERS.find((m) => holder && m.name.toLowerCase() === String(holder).trim().split(/\s+/)[0].toLowerCase())?.id ?? 'david';
  store.get('papers', []).filter((p) => p.verdict && !p.verdict.duplicateOf && p.verdict.bucket !== 'ask').forEach((p) => {
    const v = p.verdict, color = v.bucket === 'check' ? COL.risk : v.bucket === 'in' ? COL.in : COL.out, owner = ownerOf(p.paper.holder);
    nodes.push({ id: 'paper-' + p.id, owner, kind: 'paper', money: v.amount, size: 0.2, color, label: PAPER[p.paper.kind] ?? 'Paper', risk: v.bucket === 'check', dir: v.bucket === 'in' ? 'in' : 'out', data: p, rank: 1 });
    links.push(['paper-' + p.id, owner, color]);
  });
  links.push(['alex', 'maria', COL.person], ['maria', 'david', COL.person], ['alex', 'sam', COL.person], ['sam', 'david', COL.person]);

  // everything a person owns sits around them, then neighbours push apart until nothing overlaps
  MEMBERS.forEach((m) => {
    const own = nodes.filter((n) => n.owner === m.id), c = nodes.find((n) => n.id === m.id).at, g = Math.PI * (3 - Math.sqrt(5));
    own.forEach((n, i) => { const y = 1 - ((i + 0.5) / own.length) * 2, r = Math.sqrt(1 - y * y); n.at = new THREE.Vector3(Math.cos(g * i + 1) * r, y, Math.sin(g * i + 1) * r * 0.7).multiplyScalar(0.72).add(c); });
  });
  const d = new THREE.Vector3();
  for (let k = 0; k < 160; k++) {
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j], min = a.kind === 'person' || b.kind === 'person' ? 0.56 : 0.46;
      d.subVectors(a.at, b.at); d.z *= 0.35; const l = d.length() || 0.01;
      if (l < min) { d.multiplyScalar((min - l) / l / 2); if (a.kind !== 'person') a.at.add(d); if (b.kind !== 'person') b.at.sub(d); }
    }
    nodes.forEach((n) => { const e = Math.hypot(n.at.x / 1.98, (n.at.y - 0.08) / 1.2, n.at.z / 1.3); if (e > 1) { n.at.x /= e; n.at.y = (n.at.y - 0.08) / e + 0.08; n.at.z /= e; } });
  }
  return { nodes, links: links.map(([a, b, color, faint]) => ({ a, b, color, faint: !!faint })) };
}

/* ---------- the scene ---------- */
export function createFamilyMap(canvas, { mini = false, onPick = () => {}, onFrame = () => {}, arriving = new Set() } = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { return null; }
  const graph = familyGraph(), byId = Object.fromEntries(graph.nodes.map((n) => [n.id, n]));
  const W = () => canvas.clientWidth || 300, H = () => canvas.clientHeight || 300, small = () => W() < 760;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100), world = new THREE.Group();
  scene.add(world);
  const U = { uTime: { value: 0 }, uPix: { value: 1 }, uBorn: { value: reduce ? 1 : 0 } };

  // the mind: two folded halves, a cerebellum and a stem, drawn in dots like the globe's land
  {
    const N = mini || small() ? 17000 : 36000, pos = [], fold = [], rnd = [], g = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), x = Math.cos(g * i) * r, z = Math.sin(g * i) * r, side = z < 0 ? -1 : 1;
      const wav = Math.sin(6.4 * x + 2.2 * Math.sin(4.1 * y + side)) * Math.sin(5.6 * y + 1.9 * Math.sin(4.7 * z + 1.3 * x)) + 0.45 * Math.sin(11 * x + 5 * z * side + 3 * y);
      const k = 1 + 0.05 * wav, gap = 0.1 * Math.exp(-Math.pow(z / 0.16, 2)) * (y > -0.2 ? 1 : 0.3);
      let py = y * 1.5 * k * (1 - gap); if (py < -0.55) py = -0.55 + (py + 0.55) * 0.42;
      const px = x * 2.28 * k * (1 + 0.06 * y), front = px < -1.4 ? (px + 1.4) * 0.1 : 0;
      pos.push(px, py + 0.1 - front * 0.6, z * 1.62 * k * (1 - 0.12 * Math.max(0, -x))); fold.push(clamp(0.5 + wav * 0.42)); rnd.push(Math.random());
    }
    for (let i = 0; i < N * 0.1; i++) { // cerebellum
      const y = 1 - (i / (N * 0.1 - 1)) * 2, r = Math.sqrt(1 - y * y), k = 1 + 0.035 * Math.sin(26 * y);
      pos.push(1.45 + Math.cos(g * i) * r * 0.62 * k, -0.78 + y * 0.36 * k, Math.sin(g * i) * r * 0.82 * k); fold.push(0.5 + 0.5 * Math.sin(26 * y)); rnd.push(Math.random());
    }
    for (let i = 0; i < N * 0.025; i++) { // stem
      const t = Math.random(), a = Math.random() * 6.283, r = 0.2 - 0.07 * t;
      pos.push(0.72 + t * 0.2 + Math.cos(a) * r, -0.62 - t * 0.82, Math.sin(a) * r); fold.push(0.55); rnd.push(Math.random());
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aFold', new THREE.Float32BufferAttribute(fold, 1)); geo.setAttribute('aRand', new THREE.Float32BufferAttribute(rnd, 1));
    world.add(new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aFold; attribute float aRand; uniform float uTime; uniform float uPix; uniform float uBorn; varying float vA; varying float vF;
        void main(){ float b = smoothstep(aRand*.6, aRand*.6+.4, uBorn); vec3 p = position * mix(1.55 + aRand*.9, 1., b);
          vec4 mv = modelViewMatrix*vec4(p,1.); vec3 n = normalize(normalMatrix*normalize(position*vec3(.6,1.1,1.))); float f = dot(n, normalize(-mv.xyz));
          float rim = pow(1.-abs(f), 1.7); vF = aFold; float wave = exp(-pow(fract(uTime*.07 + aRand*.02) * 6.4 - 3.2 - position.x, 2.) * 5.);
          vA = (mix(.10,.34,aFold) * mix(.5,1.,step(0.,f)) + rim*.5*(.35+aFold) + wave*.3) * b * (.82+.18*sin(uTime*1.4+aRand*40.));
          gl_PointSize = min((1.5 + aFold*1.1) * uPix * (8./-mv.z), 3.6*uPix); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying float vA; varying float vF; void main(){ float d = length(gl_PointCoord-.5); vec3 c = mix(vec3(.36,.5,.8), vec3(1.,.78,.46), smoothstep(.35,.95,vF)); gl_FragColor = vec4(c, smoothstep(.5,.15,d)*vA); }`,
    })));
  }
  if (!mini) {
    const n = 900, p = new Float32Array(n * 3), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) v.randomDirection().multiplyScalar(26 + Math.random() * 30).toArray(p, i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0x8FA0BC, size: 0.09, transparent: true, opacity: 0.5, depthWrite: false })));
  }

  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.16, 'rgba(255,255,255,.95)'); g.addColorStop(0.34, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  })();
  const paperTex = (color) => {
    const c = document.createElement('canvas'); c.width = 96; c.height = 124; const x = c.getContext('2d'), css = '#' + new THREE.Color(color).getHexString();
    x.fillStyle = '#FBF3E1'; x.beginPath(); x.roundRect(4, 4, 88, 116, 8); x.fill(); x.fillStyle = css; x.fillRect(16, 18, 40, 9);
    x.fillStyle = 'rgba(40,30,12,.5)'; [42, 56, 70, 84].forEach((y, i) => x.fillRect(16, y, [64, 58, 64, 34][i], 5)); x.strokeStyle = css; x.lineWidth = 4; x.beginPath(); x.arc(70, 98, 9, 0, 7); x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const M = {};
  graph.nodes.forEach((n, i) => {
    const g = new THREE.Group(), color = new THREE.Color(n.color); g.position.copy(n.at);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); glow.scale.setScalar(n.size * (n.kind === 'paper' ? 2.4 : 2)); g.add(glow);
    let ring = null, sheet = null;
    if (n.kind === 'person' || n.risk) { ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex(), color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); g.add(ring); }
    if (n.kind === 'paper') { sheet = new THREE.Sprite(new THREE.SpriteMaterial({ map: paperTex(n.color), color: 0x8d8d8d, transparent: true, depthWrite: false })); sheet.scale.set(0.2, 0.258, 1); sheet.renderOrder = 4; g.add(sheet); }
    world.add(g); M[n.id] = { n, g, glow, ring, sheet, lit: 1, hit: 0, born: arriving.has(n.id) ? -1 : 1, phase: i * 1.7, from: new THREE.Vector3(3.6 + (i % 3) * 0.7, 1.9 - (i % 4) * 0.9, 3.4) };
  });
  function ringTex() {
    if (ringTex.t) return ringTex.t; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(64, 64, 56, 0, 7); x.stroke(); return (ringTex.t = new THREE.CanvasTexture(c));
  }
  const L = graph.links.map((l, i) => {
    const a = byId[l.a].at, b = byId[l.b].at, mid = a.clone().add(b).multiplyScalar(0.5); mid.addScaledVector(mid.clone().setZ(mid.z + 0.6).normalize(), a.distanceTo(b) * 0.22);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime, uLit: { value: 1 }, uDraw: { value: 1 }, uC: { value: new THREE.Color(l.color) }, uF: { value: l.faint ? 0.4 : 1 }, uS: { value: i * 0.37 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float uTime,uLit,uDraw,uF,uS; uniform vec3 uC; varying vec2 vUv; void main(){ if(vUv.x>uDraw) discard; float q = fract(vUv.x*1.6 - uTime*.28 - uS); float p = smoothstep(.78,.97,q)*smoothstep(1.,.97,q); float a = (.2 + p*1.5) * uF * uLit; gl_FragColor = vec4(uC*a, a); }`,
    });
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 44, l.faint ? 0.005 : 0.0085, 6, false), mat); world.add(m); return { ...l, mat };
  });

  const composer = new addons.EffectComposer(renderer); renderer.setClearColor(0x000000, 1);
  composer.addPass(new addons.RenderPass(scene, camera)); composer.addPass(new addons.UnrealBloomPass(new THREE.Vector2(300, 300), mini ? 0.3 : 0.34, 0.4, 0.42)); composer.addPass(new addons.OutputPass());
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;

  const view = { yaw: -0.28, pitch: 0.1, ty: -0.28, tp: 0.1, vy: 0, dist: 8, td: 8, x: 0, tx: 0, idle: 0 };
  let filter = 'all', gone = null, picked = null, hover = null, off = { x: 0, y: 0 };
  function resize() {
    const pr = Math.min(devicePixelRatio, small() ? 1.5 : 1.75); renderer.setPixelRatio(pr); renderer.setSize(W(), H(), false); composer.setPixelRatio(pr); composer.setSize(W(), H());
    camera.aspect = W() / H(); camera.updateProjectionMatrix(); U.uPix.value = pr;
    home();
  }
  const base = () => { const a = W() / H(); return mini ? Math.max(7.6, 11.4 / a) : a < 1.15 ? Math.max(8.4, 10.4 / a) : H() < 800 ? 9.7 : 8.8; };
  function home() { view.td = base(); if (!picked) view.tx = off.x; }
  const matches = (n) => filter === 'gone' ? n.kind === 'person' || gone.tone.has(n.id) : filter === 'all' || (filter === 'own' && n.own) || (filter === 'owe' && n.owe) || (filter === 'papers' && n.kind === 'paper') || (filter === 'in' && n.dir === 'in' && n.kind === 'item') || (filter === 'out' && n.dir === 'out' && n.kind === 'item');
  const near = (id) => new Set([id, ...graph.links.filter((l) => l.a === id || l.b === id).flatMap((l) => [l.a, l.b])]);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  function project(id) { const m = M[id]; m.g.getWorldPosition(tmp); const depth = tmp.z; tmp.project(camera); return { x: (tmp.x * 0.5 + 0.5) * W(), y: (-tmp.y * 0.5 + 0.5) * H(), depth, lit: m.lit * clamp(m.born) }; }
  function pick(id, quiet) {
    picked = id && M[id] ? id : null;
    if (picked) { const p = M[id].n.at, yaw = -Math.atan2(p.x, p.z + 0.9) * 0.55; view.ty = view.yaw + Math.atan2(Math.sin(yaw - view.yaw), Math.cos(yaw - view.yaw)); view.tp = clamp(p.y * 0.22, -0.3, 0.35); view.td = base() * 0.84; view.idle = -6; }
    else { view.td = base(); view.tp = 0.1; }
    if (!quiet) onPick(picked ? M[id].n : null);
  }

  // drag to turn, tap to choose
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { if (mini) return; drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    if (drag) {
      const dx = e.clientX - drag.x; if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 5) drag.moved = true;
      if (drag.moved) { view.ty += dx * 0.006; view.vy = dx * 0.006; view.tp = clamp(view.tp + (e.clientY - drag.y) * 0.003, -0.55, 0.6); view.idle = -4; } drag.x = e.clientX; drag.y = e.clientY; return;
    }
    if (mini) return; hover = hit(mx, my); canvas.style.cursor = hover ? 'pointer' : 'grab';
  });
  const end = (e) => { if (!drag) return; if (!drag.moved) { const r = canvas.getBoundingClientRect(); pick(hit(e.clientX - r.left, e.clientY - r.top)); } drag = null; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', () => { drag = null; }); canvas.addEventListener('pointerleave', () => { hover = null; });
  function hit(x, y) { let best = null, bd = 30; graph.nodes.forEach((n) => { const p = project(n.id); const d = Math.hypot(p.x - x, p.y - y) - (p.depth > 0 ? 4 : 0); if (d < bd && p.lit > 0.3) { bd = d; best = n.id; } }); return best; }

  const clock = new THREE.Clock(); let visible = true, stop = false, landed = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.1), t = (U.uTime.value += dt);
    if (U.uBorn.value < 1) U.uBorn.value = Math.min(1, U.uBorn.value + dt / 2.2);
    view.idle += dt; if (!reduce && !drag) { if (view.idle > 0 && !picked) view.ty += Math.sin(t * 0.16) * dt * 0.07; view.ty += view.vy; view.vy *= 0.93; }
    const k = reduce ? 1 : 1 - Math.exp(-5 * dt); view.yaw = lerp(view.yaw, view.ty, k); view.pitch = lerp(view.pitch, view.tp, k); view.dist = lerp(view.dist, view.td, k); view.x = lerp(view.x, off.x, k);
    world.rotation.set(view.pitch, view.yaw, 0); const a = ease(U.uBorn.value);
    camera.position.set(0, 0, view.dist + (1 - a) * 3); const span = Math.tan((camera.fov * Math.PI) / 360) * view.dist; world.position.set(view.x * span * camera.aspect, off.y * span, 0);
    const focus = hover || picked, set = focus ? near(focus) : null;
    Object.values(M).forEach((m) => {
      if (m.born < 1) { m.born = Math.min(1, m.born + dt / 1.5); if (m.born >= 1) landed++; const q = ease(clamp(m.born)); m.g.position.lerpVectors(m.from, m.n.at, q); m.g.visible = m.born > 0; }
      const want = (set ? (set.has(m.n.id) ? 1 : 0.16) : 1) * (matches(m.n) || (m.n.kind === 'person' && filter !== 'all' && false) ? 1 : 0.12); m.lit = lerp(m.lit, want, reduce ? 1 : 1 - Math.exp(-7 * dt)); m.hit = lerp(m.hit, m.n.id === focus ? 1 : 0, 1 - Math.exp(-9 * dt));
      const s = m.n.size * (m.n.kind === 'paper' ? 2.4 : 2) * (1 + m.hit * 0.5 + Math.sin(t * 2 + m.phase) * 0.05); m.glow.scale.setScalar(s); m.glow.material.opacity = m.lit * a * (m.n.kind === 'paper' ? 0.35 : 0.85);
      if (m.ring) { const p = (t * 0.45 + m.phase) % 1; m.ring.scale.setScalar(m.n.size * (1.3 + p * 2.2)); m.ring.material.opacity = (1 - p) * 0.5 * m.lit * a; }
      if (m.sheet) { const z = (m.born < 1 ? 1 + (1 - clamp(m.born)) * 1.6 : 1) * (1 + m.hit * 0.35); m.sheet.scale.set(0.2 * z, 0.258 * z, 1); m.sheet.material.opacity = Math.max(0.1, m.lit) * a; m.sheet.material.rotation = Math.sin(t * 0.7 + m.phase) * 0.08; }
    });
    L.forEach((l) => { const b = Math.min(clamp((M[l.a].born - 0.75) * 4), clamp((M[l.b].born - 0.75) * 4)); l.mat.uniforms.uDraw.value = b * a; const on = set ? l.a === focus || l.b === focus : true; l.mat.uniforms.uLit.value = lerp(l.mat.uniforms.uLit.value, (on ? (set ? 1.7 : 1) : 0.12) * Math.max(0.14, Math.min(M[l.a].lit, M[l.b].lit)), k); });
    world.updateMatrixWorld(true); camera.updateMatrixWorld(); composer.render(); onFrame(api);
  }
  const loop = () => renderer.setAnimationLoop(visible && !document.hidden && !stop ? frame : null);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; loop(); }); io.observe(canvas); document.addEventListener('visibilitychange', loop);
  new ResizeObserver(resize).observe(canvas);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop = true; loop(); document.documentElement.classList.add('no-gl'); });
  const api = {
    graph, project, pick, W, H, get picked() { return picked; }, get hover() { return hover; }, get landed() { return landed; },
    setHover: (id) => { hover = id; }, setFilter: (f, g = null) => { filter = f; gone = g; Object.values(M).forEach((m) => { const c = f === 'gone' && g.tone.get(m.n.id) || m.n.color; m.glow.material.color.set(c); m.ring?.material.color.set(c); }); pick(null, true); }, setOffset: (x, y = 0) => { off = { x, y }; },
    reset: () => { view.ty = -0.28; pick(null); }, replay: () => { if (reduce) return; let i = 0; Object.values(M).forEach((m) => { if (m.n.kind === 'paper') m.born = -0.25 * i++; }); },
    front: (id) => { M[id].g.getWorldPosition(tmp2); return tmp2.z; },
  };
  let q = 0; arriving.forEach((id) => { if (M[id]) M[id].born = reduce ? 1 : -1.2 - 0.35 * q++; });
  resize(); view.dist = view.td; loop(); return api;
}

/* ---------- the page ---------- */
const $ = (s) => document.querySelector(s);
const stage = $('[data-map]');
if (stage) {
  const papers = store.get('papers', []).filter((p) => p.verdict && !p.verdict.duplicateOf && p.verdict.bucket !== 'ask');
  const seen = new Set(store.get('mapSeen', [])), fresh = new Set(papers.map((p) => 'paper-' + p.id).filter((id) => !seen.has(id)));
  const toCheck = papers.filter((p) => p.verdict.bucket === 'check').reduce((a, p) => a + (p.verdict.amount || 0), 0);
  const labels = $('[data-labels]'), btn = {}, kv = (r) => r.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  const panel = { t: $('[data-d-title]'), s: $('[data-d-sub]'), kv: $('[data-d-kv]'), a: $('[data-d-act]'), p: $('[data-panel]') };
  const money = (n, cls = '') => `<span class="mono ${cls}">${inr(n)}</span>`;

  const call = (id) => ({ alex: 'you', maria: 'Mom', david: 'Dad' })[id] ?? memberName(id);
  const without = (id) => {
    const h = handover(id, papers), next = id === 'maria' ? 'Dad' : 'Mom', who = call(id), his = who === 'you' ? 'your' : who + '’s';
    const tone = new Map([...h.open.map((a) => [a.id, COL.risk]), ...h.blank.map((p) => ['paper-' + p.id, COL.risk]), ...h.ready.map((a) => [a.id, COL.in]), ...h.named.map((p) => ['paper-' + p.id, COL.in]), ...h.unknown.map((p) => ['paper-' + p.id, COL.out]), ...h.payments.map((i) => [i.id, COL.out]), ...h.income.map((i) => [i.id, COL.out])]);
    filterNow = 'gone'; map?.setFilter('gone', { id, tone }); document.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.filter === 'gone'))); Object.values(btn).forEach((b) => b.setAttribute('aria-pressed', 'false'));
    panel.t.textContent = 'Is everything in place?'; panel.p.scrollTop = 0;
    panel.s.textContent = h.openTotal ? `Almost. ${inr(h.openTotal)} in ${his} name has no nominee yet. Adding ${next} takes one short form.` : `Yes. Everything in ${his} name has a nominee.`;
    const steps = [...h.open.map((a) => `Add ${next} as nominee at ${a.bank}`), ...h.blank.map((p) => `Ask about the nominee on the ${p.verdict.title.toLowerCase().startsWith('fixed') ? 'old deposit' : PAPER[p.paper.kind].toLowerCase()}`), ...(h.payments.length ? [`Show ${next} where the ${h.payments.length} bill${h.payments.length > 1 ? 's are' : ' is'} paid from`] : []), ...(h.namedHere.length && !h.open.length ? [`Name a second nominee where only ${who === 'you' ? 'you are' : who + ' is'} named`] : [])].slice(0, 3);
    panel.kv.innerHTML = kv([['No nominee yet', money(h.openTotal, h.openTotal ? 'amt-due' : '')], ['Nominee in place', money(h.readyTotal, 'amt-in')], ...(h.unknown.length ? [['Nominee not shown', `${h.unknown.length} paper${h.unknown.length > 1 ? 's' : ''}`]] : []), [`Bills paid from ${his} account`, h.payments.length ? money(h.payments.reduce((a, i) => a + i.amount, 0)) : 'None'], ...(h.income.length ? [[`Comes into ${his} account`, money(h.income.reduce((a, i) => a + i.amount, 0))]] : [])])
      + (steps.length ? `<div class="todo"><dt>Small things to do together</dt><dd><ol>${steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></dd></div>` : '');
    panel.a.innerHTML = `${id === 'david' ? '<a class="b b-main" href="parent.html">Show Dad his step, in Hindi</a>' : ''}<button class="b b-line" type="button" data-back>See the whole family</button>`;
  };
  const sheet = balanceSheet(), found = papers.reduce((a, p) => a + (['check', 'in'].includes(p.verdict.bucket) ? p.verdict.amount || 0 : 0), 0);
  const VIEW = {
    own: ['What we own', 'tone-own', 'Homes, savings and investments, at the latest value in the records.'],
    owe: ['What we owe', 'tone-owe', 'No home, car or personal loans in the records.'],
    in: ['Money in this month', 'tone-in', 'Everything that reaches home this month.'],
    out: ['Money out this month', 'tone-out', 'Every bill, fee, renewal and investment this month.'],
  };
  const row = (id, name, note, amt, tone, attr = 'data-go') => `<li><button type="button" ${attr}="${id}"><i class="${tone}" aria-hidden="true"></i><span><b>${esc(name)}</b><small>${esc(note)}</small></span><span class="mono">${amt}</span></button></li>`;
  const listView = (k) => {
    const [title, tone, note] = VIEW[k], rows = sheet.rows[k];
    panel.t.innerHTML = `${title}<strong class="mono big">${inr(sheet.totals[k])}</strong>`; panel.s.textContent = note;
    panel.kv.innerHTML = `<ul class="led">${rows.map((r) => row(r.id, r.name, `${cap(call(r.who))} · ${r.note}`, inr(r.amount), tone)).join('')}</ul>`;
    panel.a.innerHTML = '<button class="b b-line" type="button" data-back>Back to net worth</button>';
  };
  const papersView = () => {
    panel.t.innerHTML = `From the cupboard<strong class="mono big">${inr(found)}</strong>`; panel.s.textContent = 'Not counted in net worth until a bank, insurer or person confirms it.';
    panel.kv.innerHTML = `<ul class="led">${papers.map((p) => row('paper-' + p.id, p.verdict.title, p.verdict.next, p.verdict.amount ? inr(p.verdict.amount) : 'Ask', p.verdict.bucket === 'in' ? 'tone-in' : 'tone-owe')).join('')}</ul>`;
    panel.a.innerHTML = '<a class="b b-main" href="ask.html?q=cupboard">Ask about these papers</a><button class="b b-line" type="button" data-again>Watch them arrive again</button><button class="b b-text" type="button" data-back>Back to net worth</button>';
  };
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  const show = (k) => { filterNow = k; document.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.filter === k))); map?.setFilter(k); describe(null); };
  const overview = () => {
    if (VIEW[filterNow]) { listView(filterNow); return; }
    if (filterNow === 'papers') { papersView(); return; }
    const t = sheet.totals, top = sheet.rows.out[0];
    panel.t.innerHTML = `Family net worth<strong class="mono big">${inr(sheet.netWorth)}</strong>`;
    panel.s.textContent = fresh.size ? `${fresh.size} paper${fresh.size > 1 ? 's' : ''} just joined. ${inr(found)} more could be the family’s once it is confirmed.` : 'What the family owns, less what it owes.';
    panel.kv.innerHTML = `<div class="bar" role="img" aria-label="Owned ${inr(t.own)}, owed ${inr(t.owe)}"><i class="tone-own" style="flex:${t.own}"></i><i class="tone-owe" style="flex:${Math.max(t.owe, t.own * 0.012)}"></i></div><ul class="led">
      ${row('own', 'What we own', `${sheet.rows.own.length} things`, inr(t.own), 'tone-own', 'data-show')}${row('owe', 'What we owe', `${sheet.rows.owe.length} card bill, no loans`, inr(t.owe), 'tone-owe', 'data-show')}
      ${row('in', 'Money in this month', `${sheet.rows.in.length} sources`, inr(t.in), 'tone-in', 'data-show')}${row('out', 'Money out this month', `${sheet.rows.out.length} payments`, inr(t.out), 'tone-out', 'data-show')}
      ${papers.length ? row('papers', 'From the cupboard', 'Not counted yet', inr(found), 'tone-owe', 'data-show') : ''}</ul>
      <p class="month">${sheet.month >= 0 ? `${inr(sheet.month)} left over this month.` : `${inr(-sheet.month)} more goes out than comes in this month, mostly the ${esc(top.name.split(',')[0].toLowerCase())} of ${inr(top.amount)}.`}</p>`;
    panel.a.innerHTML = papers.length ? '<a class="b b-main" href="ask.html?q=cupboard">Ask about these papers</a>' : '<a class="b b-main" href="papers.html">Show it an old paper</a>';
  };
  const describe = (n) => {
    panel.p.scrollTop = 0; Object.entries(btn).forEach(([id, b]) => b.setAttribute('aria-pressed', String(!!n && id === n.id)));
    if (!n) { overview(); return; }
    const d = n.data, back = '<button class="b b-line" type="button" data-back>See the whole family</button>';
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
      panel.kv.innerHTML = kv([['Amount', v.amount ? money(v.amount, v.bucket === 'check' ? 'amt-due' : '') : 'Not printed on it'], ['Next step', esc(v.next)], ['Found in', 'The family cupboard'], ...(d.paper.quotes?.maturityAmount || d.paper.quotes?.amount ? [['On the paper', `“${esc(d.paper.quotes.maturityAmount || d.paper.quotes.amount)}”`]] : [])]); panel.a.innerHTML = '<a class="b b-main" href="ask.html?q=cupboard">Ask about it</a>' + back;
    } else {
      panel.t.textContent = d.name; panel.s.textContent = d.explanationEn;
      panel.kv.innerHTML = kv([['Amount', money(d.amount, d.dir === 'in' ? 'amt-in' : '')], ['Whose', esc(memberName(d.ownerMemberId))], ['From', esc(d.provider)], ['Status', d.status === 'paid' ? 'Done' : d.status === 'at_risk' ? 'Needs someone' : 'Due'], ['In the email', `“${esc(d.sourceQuotes.amount)}”`]]);
      panel.a.innerHTML = (n.id === 'ptax' ? '<a class="b b-main" href="pay.html">Pay for Mom</a>' : '<a class="b b-line" href="reads.html">See the email</a>') + back;
    }
  };
  panel.a.addEventListener('click', (e) => { const w = e.target.closest('[data-without]'); if (w) { map?.pick(null, true); without(w.dataset.without); } if (e.target.closest('[data-again]')) { map?.pick(null, true); map?.replay(); } if (e.target.closest('[data-back]')) (filterNow !== 'all' && map?.picked ? map.pick(null) : showAll()); });
  const showAll = () => show('all');
  panel.kv.addEventListener('click', (e) => { const s = e.target.closest('[data-show]'), g = e.target.closest('[data-go]'); if (s) show(s.dataset.show); else if (g) (map ? map.pick(g.dataset.go) : describe(g0.nodes.find((n) => n.id === g.dataset.go))); });

  let tick = 0; const shown = new Set();
  const place = (m) => {
    const wide = m.W() > 900, limit = wide ? 99 : 8;
    const pts = m.graph.nodes.map((n) => ({ n, p: m.project(n.id) }));
    if (tick++ % 8 === 0) { // choose which names fit, most important first
      shown.clear(); const boxes = [], focus = m.hover || m.picked, order = [...pts].sort((a, b) => (b.n.id === focus) - (a.n.id === focus) || a.n.rank - b.n.rank || b.p.depth - a.p.depth);
      for (const { n, p } of order) {
        if (shown.size >= limit || p.lit < 0.5 || (n.rank > 2 && !focus && filterNow === 'all' && !wide)) continue;
        const w = btn[n.id].offsetWidth || 80, b = { x: p.x - w / 2 - 5, y: p.y + 12, w: w + 10, h: 25 };
        if (b.x < 2 || b.x + b.w > m.W() - 2 || b.y > m.H() - 24 || boxes.some((o) => b.x < o.x + o.w && b.x + b.w > o.x && b.y < o.y + o.h && b.y + b.h > o.y)) continue;
        boxes.push(b); shown.add(n.id);
      }
    }
    pts.forEach(({ n, p }) => { const b = btn[n.id], on = shown.has(n.id); b.style.transform = `translate3d(${p.x}px,${p.y + (n.kind === 'paper' ? 22 : n.kind === 'person' ? 17 : 11)}px,0) translateX(-50%)`; b.style.opacity = on ? clamp(p.lit * (0.72 + p.depth * 0.22), 0.15, 1) : 0; b.style.pointerEvents = on ? 'auto' : 'none'; });
  };
  let filterNow = 'all', map = null;
  const g = familyGraph(), g0 = g;
  g.nodes.sort((a, b) => a.rank - b.rank).forEach((n) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = `ml ml-${n.kind}${n.risk ? ' ml-risk' : ''}`; b.textContent = n.label; if (n.money && n.kind !== 'person') b.append(Object.assign(document.createElement('span'), { className: 'mono amt', textContent: short(n.money) })); b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-label', `${n.label}${n.data.amount ? ', ' + inr(n.data.amount) : n.data.verdict?.amount ? ', ' + inr(n.data.verdict.amount) : ''}${n.risk ? ', needs someone' : ''}`);
    b.addEventListener('click', () => (map ? map.pick(n.id) : describe(n))); b.addEventListener('focus', () => map?.setHover(n.id)); b.addEventListener('blur', () => map?.setHover(null)); b.addEventListener('pointerenter', () => map?.setHover(n.id)); b.addEventListener('pointerleave', () => map?.setHover(null));
    labels.append(b); btn[n.id] = b;
  });
  map = createFamilyMap(stage, { onPick: describe, onFrame: place, arriving: fresh });
  if (!map) document.documentElement.classList.add('no-gl');
  const fit = () => map?.setOffset(innerWidth > 1000 ? -0.2 : 0, innerWidth > 1000 ? -0.07 : 0.02); fit(); addEventListener('resize', fit);
  document.querySelectorAll('[data-filter]').forEach((b) => {
    if (b.dataset.filter === 'gone') { b.addEventListener('click', () => without('david')); return; }
    if (b.dataset.filter === 'papers') { b.hidden = !papers.length; b.append(Object.assign(document.createElement('span'), { className: 'mono', textContent: ` ${papers.length}` })); }
    b.addEventListener('click', () => show(b.dataset.filter));
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') map?.pick(null); });
  overview(); const ask = new URLSearchParams(location.search).get('check'); if (MEMBERS.some((m) => m.id === ask)) without(ask);
  const want = new URLSearchParams(location.search).get('show'); if (VIEW[want] || (want === 'papers' && papers.length)) show(want);
  store.set('mapSeen', papers.map((p) => 'paper-' + p.id));
}
/* a small live copy for the Family page */
const mini = $('[data-map-mini]');
if (mini) createFamilyMap(mini, { mini: true });
/* the family's numbers on the Family page */
const strip = $('[data-networth]');
if (strip) {
  const b = balanceSheet();
  strip.innerHTML = [['', 'Family net worth', b.netWorth], ['?show=own', 'We own', b.totals.own], ['?show=owe', 'We owe', b.totals.owe], ['?show=in', 'In this month', b.totals.in], ['?show=out', 'Out this month', b.totals.out]].map(([q, l, n]) => `<a href="brain.html${q}">${l}<b class="mono">${inr(n)}</b></a>`).join('');
}
