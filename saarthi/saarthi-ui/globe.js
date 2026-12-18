/**
 * Saarthi UI: family globe.
 * A data-driven Three.js world: land-dot globe, glowing places, arcs between them,
 * an optional steward core, beams, and paperwork that streams into the core.
 * No product copy lives here. Pages pass places, arcs and authored states.
 *
 * const globe = createGlobe({ THREE, addons, topojson, canvas, landUrl, places, arcs, core, beams, states });
 * globe.setTarget(1.5)        // fractional state index, smoothed internally
 * globe.setPulse(0..1 | null) // payment pulse along arcs[pulseArc]
 * globe.project('pune')       // { x, y, visible } in canvas pixels
 */
export function createGlobe(opts) {
  const { THREE, addons, topojson, canvas } = opts;
  const { EffectComposer, RenderPass, UnrealBloomPass, OutputPass } = addons;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const D = Math.PI / 180, R = 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const expoOut = t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const W = () => canvas.clientWidth || innerWidth, H = () => canvas.clientHeight || innerHeight;
  const isSmall = () => W() < (opts.smallBelow || 820);

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: !!opts.transparent, powerPreference: 'high-performance' }); }
  catch (e) { opts.onFail && opts.onFail(e); return null; }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, W() / H(), 0.1, 200);
  camera.position.set(0, 0, 9);
  const root = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group();
  scene.add(root); root.add(tilt); tilt.add(spin);

  function ll(lat, lon, r = R) {
    const phi = (90 - lat) * D, th = (lon + 180) * D;
    return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
  }
  function toLL(v) { const n = v.clone().normalize(); const lat = Math.asin(n.y) / D; let lon = Math.atan2(n.z, -n.x) / D - 180; lon = ((lon + 540) % 360) - 180; return [lat, lon]; }
  function faceAngles(lat, lon) { const p = ll(0, lon, 1); return { y: Math.atan2(-p.x, p.z), x: lat * D }; }
  const placeMap = Object.fromEntries((opts.places || []).map(p => [p.id, [p.lat, p.lon]]));
  const U = { uTime: { value: 0 }, uPix: { value: 1 } };

/* ocean + atmosphere */
const ocean = new THREE.Mesh(
  new THREE.SphereGeometry(R * 0.992, 96, 96),
  new THREE.ShaderMaterial({
    uniforms: {},
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.-max(dot(vN,vV),0.),2.4); vec3 c = mix(vec3(.012,.018,.032), vec3(.06,.09,.15), f); gl_FragColor = vec4(c,1.); }`,
  })
);
spin.add(ocean);

const atmo = new THREE.Mesh(
  new THREE.SphereGeometry(R * 1.13, 64, 64),
  new THREE.ShaderMaterial({
    uniforms: { uWarm: { value: 0.3 } },
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uWarm; varying vec3 vN; varying vec3 vV; void main(){ float d = -dot(vN, vV); float i = pow(smoothstep(0., .5, d), 3.4) * .42; vec3 c = mix(vec3(.42,.6,1.), vec3(1.,.72,.38), uWarm); gl_FragColor = vec4(c*i, i); }`,
  })
);
tilt.add(atmo);

/* land points from Natural Earth (world-atlas 110m) */
const pointsMat = new THREE.ShaderMaterial({
  uniforms: { ...U, uIndia: { value: 0.4 }, uFlare: { value: 0 } },
  transparent: true, depthWrite: false,
  vertexShader: `
    attribute float aIndia; attribute float aRand;
    uniform float uTime; uniform float uPix; uniform float uIndia; uniform float uFlare;
    varying float vIndia; varying float vFace; varying float vTw;
    void main(){
      vec4 mv = modelViewMatrix * vec4(position,1.);
      vec3 n = normalize(normalMatrix * normalize(position));
      vFace = smoothstep(-.05, .45, dot(n, normalize(-mv.xyz)));
      vIndia = aIndia * uIndia;
      vTw = .75 + .25*sin(uTime*1.3 + aRand*40.);
      float s = (2.1 + aIndia*uIndia*1.2 + aIndia*uFlare*1.6) * uPix;
      gl_PointSize = min(s * (7.5 / -mv.z), 3.6 * uPix);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    varying float vIndia; varying float vFace; varying float vTw;
    void main(){
      vec2 q = gl_PointCoord - .5; float d = length(q);
      float a = smoothstep(.5, .2, d);
      vec3 base = vec3(.46,.53,.66);
      vec3 gold = vec3(1.,.74,.38);
      vec3 c = mix(base, gold*1.25, vIndia);
      gl_FragColor = vec4(c, a * vFace * mix(.62, 1., vIndia) * vTw);
    }`,
});

async function buildLand() {
  const topo = await (await fetch(opts.landUrl)).json();
  const feats = topojson.feature(topo, topo.objects.countries).features;
  const W = 2048, H = 1024;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const draw = (geom, color) => {
    ctx.fillStyle = color; ctx.beginPath();
    const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
    polys.forEach(poly => poly.forEach(ring => {
      ring.forEach(([lon, lat], k) => {
        const x = (lon + 180) / 360 * W, y = (90 - lat) / 180 * H;
        k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.closePath();
    }));
    ctx.fill('evenodd');
  };
  feats.forEach(f => f.geometry && draw(f.geometry, 'rgb(0,0,255)'));
  feats.filter(f => f.id === String(opts.highlightId)).forEach(f => draw(f.geometry, 'rgb(255,0,255)'));
  const img = ctx.getImageData(0, 0, W, H).data;

  const N = isSmall() ? 48000 : 72000;
  const pos = [], india = [], rand = [];
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = g * i;
    const x = Math.cos(th) * r, z = Math.sin(th) * r;
    const lat = Math.asin(y) / D;
    // invert ll(): x = -sin(phi)cos(th'), z = sin(phi)sin(th')
    const lon = (Math.atan2(z, -x) / D) - 180;
    const lonN = ((lon + 540) % 360) - 180;
    const px = Math.floor((lonN + 180) / 360 * W) % W, py = Math.floor((90 - lat) / 180 * H);
    const o = (py * W + px) * 4;
    if (img[o + 2] > 128) {
      const v = ll(lat, lonN, R * 1.002);
      pos.push(v.x, v.y, v.z); india.push(img[o] > 128 ? 1 : 0); rand.push(Math.random());
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aIndia', new THREE.Float32BufferAttribute(india, 1));
  geo.setAttribute('aRand', new THREE.Float32BufferAttribute(rand, 1));
  spin.add(new THREE.Points(geo, pointsMat));
}

/* glowing nodes for each family member's city */


  function glowTexture(inner, outer) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'); const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, inner); gr.addColorStop(.18, inner); gr.addColorStop(.42, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const TONES = {
    gold: { tex: glowTexture('rgba(255,236,200,1)', 'rgba(244,184,96,.35)'), color: 0xF4B860 },
    ice: { tex: glowTexture('rgba(235,243,255,1)', 'rgba(169,200,255,.35)'), color: 0xA9C8FF },
  };
  const nodes = {};
  (opts.places || []).forEach(p => {
    const tone = TONES[p.tone || 'gold'];
    const g = new THREE.Group(); g.position.copy(ll(p.lat, p.lon, R * 1.006));
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tone.tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    spr.scale.setScalar(0.15); g.add(spr);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.068, 64), new THREE.MeshBasicMaterial({ color: tone.color, transparent: true, opacity: .8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.lookAt(g.position.clone().multiplyScalar(2)); g.add(ring);
    g.visible = p.show !== false;
    spin.add(g); nodes[p.id] = { g, spr, ring, base: p.size || .15 };
  });

const arcMat = (c1, c2) => new THREE.ShaderMaterial({
  uniforms: { ...U, uDraw: { value: 0 }, uPulse: { value: -1 }, uC1: { value: new THREE.Color(c1) }, uC2: { value: new THREE.Color(c2) } },
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform float uTime; uniform float uDraw; uniform float uPulse; uniform vec3 uC1; uniform vec3 uC2; varying vec2 vUv;
    void main(){
      float s = vUv.x;
      if (s > uDraw) discard;
      vec3 c = mix(uC1, uC2, s);
      float dash = smoothstep(.0,.04, fract(s*9. - uTime*.35)) * smoothstep(.22,.12, fract(s*9. - uTime*.35));
      float head = smoothstep(.06, 0., uDraw - s) * step(uDraw, .999);
      float pulse = uPulse < 0. ? 0. : exp(-pow((s - uPulse)*28., 2.)) * 3.;
      float trail = uPulse < 0. ? 0. : smoothstep(uPulse - .35, uPulse, s) * step(s, uPulse) * .7;
      float a = .28 + dash*.55 + head*1.2 + pulse + trail;
      gl_FragColor = vec4(c * a, a);
    }`,
});

  function makeArc(a, b, h, mat, r = 0.0075) {
    const p0 = ll(...placeMap[a], R * 1.004), p2 = ll(...placeMap[b], R * 1.004);
    const mid = p0.clone().add(p2).normalize().multiplyScalar(R + h);
    const c1 = p0.clone().lerp(mid, .66).normalize().multiplyScalar(R + h * .92);
    const c2 = p2.clone().lerp(mid, .66).normalize().multiplyScalar(R + h * .92);
    const curve = new THREE.CubicBezierCurve3(p0, c1, c2, p2);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, r, 8, false), mat);
    spin.add(m); return { m, mat, curve, from: a, to: b };
  }
  const tone = t => (t === 'ice' ? 0xA9C8FF : 0xF4B860);
  const arcs = (opts.arcs || []).map(a => makeArc(a.from, a.to, a.height ?? .5, arcMat(tone(placesTone(a.from)), tone(placesTone(a.to))), a.radius ?? .008));
  function placesTone(id) { const p = (opts.places || []).find(x => x.id === id); return p ? p.tone : 'gold'; }

  // steward core
  const coreCfg = opts.core || null;
  const corePos = coreCfg ? ll(coreCfg.lat, coreCfg.lon, R + (coreCfg.alt ?? .62)) : new THREE.Vector3();
  const core = new THREE.Group(); core.position.copy(corePos); if (coreCfg) spin.add(core);
const coreBall = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 4), new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform float uTime; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.-max(dot(vN,vV),0.),1.5); vec3 c = mix(vec3(1.,.93,.8), vec3(1.,.62,.25), f); gl_FragColor = vec4(c*(1.4+.2*sin(uTime*2.)),1.); }`,
}));
core.add(coreBall);

  core.add(coreBall);
  const shell = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.16, 1)), new THREE.LineBasicMaterial({ color: 0xF4B860, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
  core.add(shell);
  const rings = [0.24, 0.3].map((r, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0022, 8, 160), new THREE.MeshBasicMaterial({ color: i ? 0xA9C8FF : 0xF4B860, transparent: true, opacity: .7, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.set(1.1 + i * .5, i * .8, 0); core.add(m); return m;
  });
  const coreHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: TONES.gold.tex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: .6 }));
  coreHalo.scale.setScalar(0.5); core.add(coreHalo);

  const beams = (opts.beams || []).filter(id => nodes[id]).map(id => {
    const g = new THREE.BufferGeometry().setFromPoints([corePos.clone(), nodes[id].g.position.clone()]);
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xFFD9A0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    spin.add(l); return l;
  });

  // paperwork plates
const docMat = new THREE.ShaderMaterial({
  uniforms: { uOp: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `attribute vec3 aTint; varying vec2 vUv; varying vec3 vT; void main(){ vUv=uv; vT=aTint; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uOp; varying vec2 vUv; varying vec3 vT;
    float box(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.)) + min(max(q.x,q.y),0.) - r; }
    void main(){
      vec2 p = vUv - .5; float d = box(p, vec2(.5,.5), .08);
      float edge = smoothstep(.0, -.02, d) - smoothstep(-.03, -.06, d);
      float fill = smoothstep(0., -.01, d);
      float lines = 0.;
      for (int i=0;i<4;i++){ float y = .28 - float(i)*.13; float w = i==0 ? .22 : .34 - float(i)*.04; lines += step(abs(p.y - y), .018) * step(abs(p.x + .34 - w), w); }
      vec3 c = vec3(.04,.06,.1)*fill + vT*edge*1.4 + vT*lines*.55;
      gl_FragColor = vec4(c, (fill*.72 + edge) * uOp);
    }`,
});

  const DOCS = coreCfg ? (opts.docCount ?? 22) : 0;
  const docGeo = new THREE.PlaneGeometry(0.17, 0.22);
  const docs = [];
  const rng = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  for (let i = 0; i < DOCS; i++) {
    const geo = docGeo.clone();
    const tint = i % 3 === 0 ? new THREE.Color(0xA9C8FF) : new THREE.Color(0xF4B860);
    const arr = new Float32Array(geo.attributes.position.count * 3);
    for (let k = 0; k < geo.attributes.position.count; k++) tint.toArray(arr, k * 3);
    geo.setAttribute('aTint', new THREE.BufferAttribute(arr, 3));
    const m = new THREE.Mesh(geo, docMat);
    const start = ll(coreCfg.lat + (rng() - .5) * 70, coreCfg.lon + (rng() - .5) * 110, R + 0.9 + rng() * 1.1);
    docs.push({ m, start, spinv: (rng() - .5) * 2, delay: rng() * .45 });
    scene.add(m); m.visible = false;
  }

  {
    const n = 1600, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(40 + Math.random() * 50); v.toArray(p, i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    if (opts.stars !== false) scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0x8FA0BC, size: 0.12, sizeAttenuation: true, transparent: true, opacity: .55, depthWrite: false })));
  }

  // states: { face:[lat,lon] | 'mid:a,b', dist, sx, sy, highlight, arcs, docs, core, beams, warm }
  const resolveFace = f => {
    if (typeof f === 'string' && f.startsWith('mid:')) { const [a, b] = f.slice(4).split(','); const m = toLL(ll(...placeMap[a]).add(ll(...placeMap[b]))); return [m[0] - 6, m[1]]; }
    return f;
  };
  const DEF = { face: [20, 60], dist: 8, sx: 0, sy: 0, highlight: .6, arcs: 1, docs: 0, core: 0, beams: 0, warm: .3 };
  const norm = s => { const o = { ...DEF, ...s }; o.face = resolveFace(o.face); return o; };
  const states = (opts.states || [DEF]).map(norm);
  const mobileStates = (opts.mobileStates || opts.states || [DEF]).map((s, i) => opts.mobileStates ? norm(s) : { ...states[i], dist: states[i].dist * 1.55 + 1.5, sx: 0, sy: states[i].sy + .95 });
  function stateAt(c) {
    const ks = isSmall() ? mobileStates : states;
    if (ks.length === 1) return ks[0];
    const i = Math.max(0, Math.min(ks.length - 2, Math.floor(c))); const t = sstep(0, 1, c - i);
    const a = ks[i], b = ks[i + 1]; const o = {};
    for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, j) => lerp(v, b[k][j], t)) : lerp(a[k], b[k], t);
    return o;
  }

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  if (opts.transparent) renderer.setClearColor(opts.clearColor ?? 0x000000, opts.clearColor != null ? 1 : 0);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W(), H()), opts.bloom ?? .5, .5, .22));
  composer.addPass(new OutputPass());

  function resize() {
    const pr = Math.min(devicePixelRatio, isSmall() ? 1.5 : 1.75);
    renderer.setPixelRatio(pr); renderer.setSize(W(), H(), false);
    composer.setPixelRatio(pr); composer.setSize(W(), H());
    camera.aspect = W() / H(); camera.updateProjectionMatrix();
    U.uPix.value = pr * Math.min(1.25, H() / 900);
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas);

  const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  const onPtr = e => { if (e.pointerType === 'mouse') { ptr.x = e.clientX / innerWidth - .5; ptr.y = e.clientY / innerHeight - .5; } };
  addEventListener('pointermove', onPtr, { passive: true });

  const rig = { target: opts.start ?? 0, smooth: opts.start ?? 0, intro: reduce || opts.intro === false ? 1 : 0 };
  let pulse = null, pulseLoop = !!opts.pulseLoop;
  const pulseArc = opts.pulseArc ?? 0, pulseTo = arcs[pulseArc] && arcs[pulseArc].to;
  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), camQ = new THREE.Quaternion();
  const listeners = [];

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    U.uTime.value = t;
    rig.smooth = reduce ? rig.target : lerp(rig.smooth, rig.target, 1 - Math.exp(-4.2 * dt));
    if (rig.intro < 1) rig.intro = Math.min(1, rig.intro + dt / 2.4);
    const s = stateAt(rig.smooth), intro = expoOut(rig.intro);
    ptr.sx = lerp(ptr.sx, ptr.x, 1 - Math.exp(-3 * dt)); ptr.sy = lerp(ptr.sy, ptr.y, 1 - Math.exp(-3 * dt));

    const f = faceAngles(s.face[0], s.face[1]);
    spin.rotation.y = f.y + (reduce ? 0 : Math.sin(t * .12) * .035) + (1 - intro) * -.9;
    tilt.rotation.x = f.x;
    root.position.set(s.sx, s.sy, 0);
    camera.position.set(ptr.sx * .35, -ptr.sy * .25, s.dist + (1 - intro) * 6);
    camera.lookAt(0, 0, 0);

    pointsMat.uniforms.uIndia.value = s.highlight;
    atmo.material.uniforms.uWarm.value = s.warm;
    arcs.forEach(a => { a.mat.uniforms.uDraw.value = Math.max(s.arcs, 0.0001); a.m.visible = s.arcs > 0.002; });

    const p = pulseLoop ? (reduce ? .62 : (t * .22) % 1.25) : pulse;
    const on = p != null && arcs[pulseArc];
    arcs.forEach((a, i) => { a.mat.uniforms.uPulse.value = on && i === pulseArc ? clamp((p - .05) / .55) * 1.05 : -1; });
    const flare = on ? sstep(.5, .62, p) * (1 - sstep(.75, 1, p)) : 0;
    pointsMat.uniforms.uFlare.value = flare;

    camera.updateMatrixWorld();
    Object.entries(nodes).forEach(([id, n], i) => {
      const k = (t * .55 + i * .33) % 1; n.ring.scale.setScalar(1 + k * 2.2); n.ring.material.opacity = (1 - k) * .7;
      n.spr.scale.setScalar(n.base + (id === pulseTo ? flare * .22 : 0) + Math.sin(t * 2.2 + i) * .01);
      n.g.getWorldPosition(tmp); const nrm = tmp.clone().sub(root.position).normalize();
      const facing = sstep(-.05, .25, nrm.dot(tmp2.copy(camera.position).sub(tmp).normalize()));
      n.spr.material.opacity = facing; n.ring.visible = facing > .05; n.facing = facing;
    });

    core.scale.setScalar(Math.max(0.0001, s.core)); core.visible = !!coreCfg && s.core > 0.01;
    shell.rotation.set(t * .21, t * .33, 0);
    rings[0].rotation.z = t * .4; rings[1].rotation.z = -t * .3;
    beams.forEach(b => b.material.opacity = s.beams * (.55 + .25 * Math.sin(t * 3)));

    root.updateMatrixWorld(true);
    const coreW = spin.localToWorld(tmp2.copy(corePos));
    camQ.copy(camera.quaternion);
    docs.forEach((d, i) => {
      d.m.visible = s.docs > 0.02; if (!d.m.visible) return;
      const ph = reduce ? (i / DOCS) : (t * .16 + i / DOCS + d.delay) % 1;
      const e = expoOut(ph * 1.05);
      d.m.position.lerpVectors(spin.localToWorld(tmp.copy(d.start)), coreW, e);
      d.m.position.y += Math.sin(e * Math.PI) * .18;
      d.m.quaternion.copy(camQ); d.m.rotateZ(d.spinv * (1 - e) * .6);
      const fade = sstep(0, .12, ph) * (1 - sstep(.82, 1, ph));
      d.m.scale.setScalar(Math.max(.0001, (1 - e * .85) * fade * s.docs));
    });
    composer.render();
    listeners.forEach(fn => fn(s, rig.smooth, t));
  }

  const v = new THREE.Vector3();
  function project(id) {
    const n = nodes[id]; if (!n) return null;
    n.g.getWorldPosition(v).project(camera);
    return { x: (v.x * .5 + .5) * W(), y: (-v.y * .5 + .5) * H(), visible: (n.facing ?? 1) > .3 };
  }

  resize();
  const ready = buildLand().then(() => { renderer.setAnimationLoop(frame); return api; });
  let active = true;
  const onVis = () => renderer.setAnimationLoop(document.hidden || !active ? null : frame);
  document.addEventListener('visibilitychange', onVis);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); opts.onFail && opts.onFail(e); });

  const api = {
    ready, rig, project,
    setTarget: c => { rig.target = c; },
    setPulse: p => { pulse = p; pulseLoop = false; },
    setPulseLoop: on => { pulseLoop = on; },
    showPlace: (id, on = true) => { if (nodes[id]) nodes[id].g.visible = on; },
    onFrame: fn => listeners.push(fn),
    setActive: on => { if (on !== active) { active = on; onVis(); } },
    destroy: () => { renderer.setAnimationLoop(null); ro.disconnect(); removeEventListener('pointermove', onPtr); document.removeEventListener('visibilitychange', onVis); renderer.dispose(); },
  };
  return api;
}
