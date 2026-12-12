/* Saarthi UI motion helpers. Product-neutral. */
export const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const expoOut = t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

/* Split a heading into masked words; screen readers keep the whole sentence via aria-label. */
export function splitWords(el) {
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
  const nodes = [...el.childNodes];
  el.textContent = '';
  const add = (parent, text) => text.split(/(\s+)/).forEach(tok => {
    if (!tok) return;
    if (/^\s+$/.test(tok)) { parent.appendChild(document.createTextNode(' ')); return; }
    const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
    const i = document.createElement('span'); i.textContent = tok; w.appendChild(i); parent.appendChild(w);
  });
  nodes.forEach(n => { if (n.nodeType === 3) add(el, n.textContent); else { const c = n.cloneNode(false); el.appendChild(c); add(c, n.textContent); } });
  return [...el.querySelectorAll('.w > span')];
}

/* One authored entrance per page: children with [data-rise] lift in, staggered, once. */
export function rise(root = document) {
  const els = [...root.querySelectorAll('[data-rise]')];
  if (reduceMotion()) { els.forEach(e => e.classList.add('in')); return; }
  els.forEach((e, i) => { e.style.setProperty('--i', i); requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add('in'))); });
}
