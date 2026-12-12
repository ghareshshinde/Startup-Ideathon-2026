/**
 * Saarthi UI: steward orb. A small, self-contained Three.js focal object for app screens
 * (assistant presence, listening state, success moments). Transparent background.
 * const orb = createOrb({ THREE, addons, canvas }); orb.setLevel(0..1); orb.setMode('idle'|'listen'|'done')
 */
export function createOrb({ THREE, addons, canvas, bloom = .45 }) {
  const { EffectComposer, RenderPass, UnrealBloomPass, OutputPass } = addons;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { canvas.classList.add('orb-fail'); return null; }
  renderer.setClearColor(0x000000, 0);
  const W = () => canvas.clientWidth, H = () => canvas.clientHeight;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 50); camera.position.set(0, 0, 4.9);
  const U = { uTime: { value: 0 }, uLevel: { value: 0 }, uDone: { value: 0 } };

  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.34, 6), new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `uniform float uTime; uniform float uLevel; varying vec3 vN; varying vec3 vV;
      void main(){ vec3 p = position; float w = sin(p.x*7.+uTime*2.1)*sin(p.y*6.+uTime*1.7)*sin(p.z*5.+uTime*1.3);
        p += normal * w * (.012 + uLevel*.05);
        vec4 mv = modelViewMatrix*vec4(p,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uTime; uniform float uDone; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(1.-max(dot(vN,vV),0.),1.6);
        vec3 warm = mix(vec3(1.,.82,.55), vec3(.95,.45,.12), f);
        vec3 ok = mix(vec3(.9,1.,.95), vec3(.35,.85,.6), f);
        vec3 c = mix(warm, ok, uDone);
        gl_FragColor = vec4(c*(.82+.08*sin(uTime*2.)), 1.); }`,
  }));
  scene.add(ball);
  const shell = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(.62, 1)),
    new THREE.LineBasicMaterial({ color: 0xF4B860, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(shell);
  const rings = [.86, 1.02].map((r, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, .006, 8, 200), new THREE.MeshBasicMaterial({ color: i ? 0xA9C8FF : 0xF4B860, transparent: true, opacity: .65, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.set(1.15 + i * .45, i * .7, 0); scene.add(m); return m;
  });
  // orbiting motes
  const N = 420, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(.75 + Math.random() * .5); v.toArray(pos, i * 3); seed[i] = Math.random(); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const motes = new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime; uniform float uLevel; attribute float aSeed; varying float vA;
      void main(){ vec3 p = position * (1. + uLevel*.25*sin(uTime*3.+aSeed*20.)); vec4 mv = modelViewMatrix*vec4(p,1.);
        vA = .35 + .65*fract(aSeed*7.+uTime*.2); gl_PointSize = (1.6 + aSeed*2.) * (3. / -mv.z); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(vec3(1.,.85,.6), smoothstep(.5,.1,d)*vA); }`,
  }));
  scene.add(motes);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bp = new UnrealBloomPass(new THREE.Vector2(256, 256), bloom, .5, .35); composer.addPass(bp);
  composer.addPass(new OutputPass());
  function resize() { const pr = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(pr); renderer.setSize(W(), H(), false); composer.setPixelRatio(pr); composer.setSize(W(), H()); camera.aspect = W() / H(); camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

  let level = 0, target = 0, done = 0, doneT = 0;
  const clock = new THREE.Clock();
  function frame() {
    const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
    U.uTime.value = reduce ? 0 : t;
    level += (target - level) * (1 - Math.exp(-8 * dt)); U.uLevel.value = level;
    done += (doneT - done) * (1 - Math.exp(-5 * dt)); U.uDone.value = done;
    if (!reduce) { shell.rotation.set(t * .18, t * .27, 0); rings[0].rotation.z = t * .35; rings[1].rotation.z = -t * .28; motes.rotation.y = t * .08; }
    const s = 1 + level * .12; ball.scale.setScalar(s);
    composer.render();
  }
  renderer.setAnimationLoop(frame);
  const onVis = () => renderer.setAnimationLoop(document.hidden ? null : frame);
  document.addEventListener('visibilitychange', onVis);
  return {
    setLevel: v => { target = v; },
    setMode: m => { target = m === 'listen' ? .7 : 0; doneT = m === 'done' ? 1 : 0; },
    destroy: () => { renderer.setAnimationLoop(null); ro.disconnect(); document.removeEventListener('visibilitychange', onVis); renderer.dispose(); },
  };
}
