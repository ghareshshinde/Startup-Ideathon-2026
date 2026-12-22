// Exposes the live household to the page's agent (public/site-actions.js), so the
// assistant reads the family the visitor is looking at and can open a view for them.
import type { HouseholdSnapshot } from '../types/money.ts';

export interface SaarthiAgentPage {
  snapshot: () => HouseholdSnapshot;
  currentView: () => string;
  showView: (view: string) => { ok: boolean; view?: string; reason?: string };
}

declare global {
  interface Window {
    SaarthiAgentPage?: SaarthiAgentPage;
  }
}

export function installAgentPage(page: SaarthiAgentPage): () => void {
  if (typeof window === 'undefined') return () => {};
  window.SaarthiAgentPage = page;
  window.dispatchEvent(new Event('saarthi-agent-page-ready'));
  return () => {
    if (window.SaarthiAgentPage === page) delete window.SaarthiAgentPage;
  };
}
