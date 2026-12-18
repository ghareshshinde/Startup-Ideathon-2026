// Runs before anything else on a page: moves the dates written in the HTML to match today.
import { shiftDates, shiftDays } from '../../src/engine/demoDates';

const days = shiftDays();
if (days) {
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const t = n.nodeValue ?? '';
    if (/Dec|दिसंबर/.test(t) && !n.parentElement?.closest('script,style')) n.nodeValue = shiftDates(t, days);
  }
}
