import './dates';
/* App wiring: mounts the shared 3D pieces and page interactions. */
import { THREE, addons } from '../saarthi-ui/three-kit.js';
import { createGlobe } from '../saarthi-ui/globe.js';
import { createOrb } from '../saarthi-ui/orb.js';
import { rise, splitWords, reduceMotion } from '../saarthi-ui/motion.js';
import { FAMILY } from '../demo-family.js';
import * as topojson from 'topojson-client';
import landUrl from 'world-atlas/countries-110m.json?url';

const noGL = () => document.documentElement.classList.add('no-gl');
const lazy = (el, fn) => {
  if (!('IntersectionObserver' in window)) return fn();
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: '200px' });
  io.observe(el);
};
window.__app = { globes: [], orbs: [] };

document.querySelectorAll('[data-globe]').forEach(stage => lazy(stage, () => {
  const canvas = stage.querySelector('canvas');
  const st = JSON.parse(stage.dataset.globe || '{}');
  const small = { ...st, dist: (st.dist || 8) * (st.smallScale || 1.25), sx: st.ssx ?? 0, sy: st.ssy ?? (st.sy || 0) };
  const g = createGlobe({
    THREE, addons, topojson, canvas,
    landUrl: landUrl, highlightId: 356,
    ...FAMILY.globe, states: [st], mobileStates: [small], smallBelow: 560,
    transparent: true, stars: stage.hasAttribute('data-stars'), pulseArc: 0,
    pulseLoop: stage.hasAttribute('data-pulse-loop'), intro: !reduceMotion(),
    onFail: noGL,
  });
  if (!g) return;
  (stage.dataset.hide || '').split(',').filter(Boolean).forEach(id => g.showPlace(id, false));
  window.__app.globes.push(g);
}));

const orbs = [...document.querySelectorAll('[data-orb]')].map(stage => {
  const o = createOrb({ THREE, addons, canvas: stage.querySelector('canvas'), bloom: +(stage.dataset.bloom || .45) });
  if (!o) noGL(); else { o.setMode(stage.dataset.orb || 'idle'); window.__app.orbs.push(o); }
  return o;
});

document.querySelectorAll('.split').forEach(splitWords);
rise();

/* plan page: total and CTA follow the chosen plan */
const totals = document.querySelectorAll('[data-total]');
const syncPlanSummary = (r) => {
  if (!r) return;
  totals.forEach(t => (t.textContent = r.dataset.price));
  const n = document.querySelector('[data-plan-name]'); if (n) n.textContent = r.dataset.name;
  const bd = document.querySelector('[data-billing-detail]');
  const td = document.querySelector('[data-task-detail]');
  const btn = document.querySelector('[data-checkout]');
  const isFree = r.value === 'free' || r.dataset.name === 'Free' || r.dataset.name === 'Free for lifetime';
  if (bd) bd.textContent = isFree ? 'None · $0 forever' : 'Zero monthly fee · one-time service credit';
  if (td) td.textContent = isFree ? 'All family views included · pay per service only for optional filing' : 'Applies only when you request a service such as tax filing';
  if (btn) {
    btn.innerHTML = isFree
      ? 'Continue free<svg class="ico ico-sm" aria-hidden="true"><use href="../saarthi-ui/icons.svg#arrow-right"/></svg>'
      : '<svg class="ico ico-sm" aria-hidden="true"><use href="../saarthi-ui/icons.svg#lock"/></svg>Continue to Stripe checkout';
  }
};
const checkedPlan = document.querySelector('input[name="plan"]:checked');
if (checkedPlan) syncPlanSummary(checkedPlan);
document.querySelectorAll('input[name="plan"]').forEach(r => r.addEventListener('change', () => syncPlanSummary(r)));

/* ask page: mic toggles the listening state */
const mic = document.querySelector('.mic');
if (mic) mic.addEventListener('click', () => {
  const on = mic.getAttribute('aria-pressed') !== 'true';
  mic.setAttribute('aria-pressed', on); mic.setAttribute('aria-label', on ? 'Stop listening' : 'Start speaking');
  const lab = document.querySelector('[data-mic-label]'); if (lab) lab.textContent = on ? lab.dataset.on : lab.dataset.off;
  orbs.forEach(o => o && o.setMode(on ? 'listen' : 'idle'));
});

/* parent page: done */
const done = document.querySelector('[data-done]');
if (done) done.addEventListener('click', () => {
  document.body.classList.add('is-done');
  orbs.forEach(o => o && o.setMode('done'));
  const f = document.querySelector('[data-done-focus]'); if (f) f.focus();
});
