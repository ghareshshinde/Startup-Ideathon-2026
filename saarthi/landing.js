import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createGlobe } from './saarthi-ui/globe.js';
import { splitWords, reduceMotion, clamp, sstep, expoOut } from './saarthi-ui/motion.js';
import { FAMILY } from './demo-family.js';
import * as topojson from 'topojson-client';
import landUrl from 'world-atlas/countries-110m.json?url';

const reduce = reduceMotion();
document.querySelectorAll('.split').forEach(splitWords);
const sections = [...document.querySelectorAll('.ch')];
const copies = sections.map(s => ({ copy: s.querySelector('.copy'), words: [...s.querySelectorAll('.split .w > span')], rest: [...s.querySelectorAll('.copy > :not(.split)')] }));
const tags = [...document.querySelectorAll('.tag')];

let anchors = [], copyRight = 0;
function measure() {
  anchors = sections.map(s => ({ top: s.offsetTop, h: s.offsetHeight }));
  const c3 = sections[3] && sections[3].querySelector('.copy');
  copyRight = c3 ? c3.getBoundingClientRect().right : 0;
}
const sectionProgress = (i, y) => { const a = anchors[i]; return clamp((y - a.top) / Math.max(1, a.h - innerHeight)); };
function chapterFromScroll(y) {
  for (let i = sections.length - 1; i >= 0; i--) if (y >= anchors[i].top - 1) return Math.min(sections.length - 1, i + sstep(0.42, 1, sectionProgress(i, y)));
  return 0;
}

let heroIntro = reduce ? 1 : 0;
function updateCopy(y) {
  copies.forEach((c, i) => {
    if (reduce) { c.copy.style.opacity = 1; return; }
    const p = sectionProgress(i, y);
    const before = y < anchors[i].top - innerHeight * 0.6;
    const enter = i === 0 ? heroIntro : sstep(-0.02, 0.2, (y - anchors[i].top + innerHeight * 0.55) / (anchors[i].h - innerHeight + innerHeight * 0.55));
    const exit = i === sections.length - 1 ? 0 : sstep(0.8, 1, p);
    c.words.forEach((w, k) => { const t = clamp(enter * 1.6 - k * 0.07); w.style.transform = `translate3d(0,${(1 - expoOut(t)) * 110}%,0)`; });
    const r = clamp(enter * 1.4 - 0.35);
    c.rest.forEach(el => { el.style.opacity = r; el.style.transform = `translate3d(0,${(1 - r) * 18}px,0)`; });
    c.copy.style.opacity = before ? 0 : 1 - exit;
    c.copy.style.filter = exit > 0.01 ? `blur(${exit * 10}px)` : 'none';
    c.copy.style.transform = `translate3d(0,${-exit * 40}px,0)`;
  });
}

/* six authored states of one persistent world, always facing home */
const STATES = [
  { face: [21, 62], dist: 7.6, sx: 1.5, highlight: 1, arcs: .6, warm: .45 },
  { face: [22, 74], dist: 6.6, sx: 1.35, sy: -.05, highlight: 1, arcs: 0, warm: .9 },
  { face: [22, 70], dist: 6.2, sx: 1.2, sy: -.05, highlight: 1, arcs: 1, docs: 1, core: .85, warm: .55 },
  { face: [19, 75], dist: 5.0, sx: .5, sy: -.05, highlight: 1, arcs: 1, core: 1, beams: 1, warm: .7 },
  { face: [22, 72], dist: 6.8, sx: 1.4, sy: -.05, highlight: 1, arcs: 1, core: .7, warm: .8 },
  { face: [30, 68], dist: 6.4, sy: -2.75, highlight: 1, arcs: 1, warm: .6 },
];
const MOBILE = STATES.map(s => ({ ...s, dist: s.dist * 1.55 + 1.5, sx: 0, sy: (s.sy || 0) + .95 }));
MOBILE[5] = { ...MOBILE[5], dist: 10.5, sy: -4.1 };

const globe = createGlobe({
  THREE, addons: { EffectComposer, RenderPass, UnrealBloomPass, OutputPass }, topojson,
  canvas: document.getElementById('world'), landUrl: landUrl, highlightId: 826,
  ...FAMILY.globe, states: STATES, mobileStates: MOBILE, pulseArc: 0,
  onFail: () => document.documentElement.classList.add('no-gl'),
});

const mobile = () => innerWidth < 820;
function placeTags(smooth) {
  const vis = sstep(2.55, 2.85, smooth) * (1 - sstep(3.2, 3.5, smooth));
  tags.forEach((el, i) => {
    const pt = globe.project(el.dataset.anchor); if (!pt) return;
    const dy = +el.dataset.dy || 0, gap = mobile() ? 22 : 40, w = el.offsetWidth || 300;
    const left = pt.x + gap + w > innerWidth - 24;
    const px = clamp(left ? pt.x - gap - w : pt.x + gap, mobile() ? 12 : copyRight + 24, innerWidth - w - 12);
    el.classList.toggle('flip', left);
    const v = clamp(vis * 1.6 - i * .2);
    el.style.opacity = v;
    el.style.transform = `translate3d(${px + (1 - v) * (left ? -18 : 18)}px, ${pt.y + dy - 24}px, 0)`;
  });
}

function tick() {
  const y = scrollY;
  heroIntro = reduce ? 1 : clamp(((globe && globe.rig.intro) ?? 1) * 1.25 - .1);
  updateCopy(y);
  if (!globe) return;
  const c = chapterFromScroll(y);
  globe.setTarget(c);
  document.documentElement.classList.toggle('at-close', globe.rig.smooth > 4.6);
  placeTags(globe.rig.smooth);
}
/* the world rests while a solid section covers the screen */
const covers = [...document.querySelectorAll('.solid')];
function rest() { const on = !covers.some((c) => { const r = c.getBoundingClientRect(); return r.top <= 0 && r.bottom >= innerHeight; }); globe?.setActive(on); }
addEventListener('scroll', rest, { passive: true });
measure();
addEventListener('resize', measure); addEventListener('load', measure);
document.fonts && document.fonts.ready.then(measure);
if (globe) { globe.onFrame(tick); globe.ready.then(() => document.documentElement.classList.add('ready')); }
else { const loop = () => { tick(); requestAnimationFrame(loop); }; loop(); }
window.__saarthi = globe ? { rig: globe.rig, globe } : {};
