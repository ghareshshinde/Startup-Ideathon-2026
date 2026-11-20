export type ThemeMode = 'dark' | 'light';

export interface ThemeTokens {
  colors: {
    canvas: string;
    surface: string;
    elevated: string;
    border: string;
    text: string;
    muted: string;
    accent: string;
    link: string;
    safe: string;
    soon: string;
    risk: string;
    primaryButtonBg: string;
    primaryButtonInk: string;
    safeTint: string;
    soonTint: string;
    riskTint: string;
    accentTint: string;
    overlayHeader: string;
    backdropScrim: string;
    logoStroke: string;
    logoBadge: string;
    logoGrad0: string;
    logoGrad30: string;
    logoGrad50: string;
    logoGrad70: string;
    logoGrad100: string;
    googleRed: string;
    googleBlue: string;
    googleYellow: string;
    googleGreen: string;
    voiceGlowSaffron: string;
    voiceGlowWhite: string;
    voiceGlowGreen: string;
    voiceRingTrack: string;
    voiceSurfaceGlass: string;
    orbWarmWhite: string;
    orbPastelSaffron: string;
    orbSoftMint: string;
    orbOuterGlow: string;
    geminiOrbCore: string;
    geminiOrbBlue: string;
    geminiOrbCyan: string;
    geminiOrbViolet: string;
    geminiOrbGlow: string;
    neuronNeutral: string;
    neuronHalo: string;
    synapseStroke: string;
    synapseHighlight: string;
    neuralBackdropGlow: string;
    neuralGlassBg: string;
    neuralGlassBorder: string;
    neuralRingTrack: string;
    neuralTextHalo: string;
  };
  fonts: {
    ui: string;
    mono: string;
  };
  radii: {
    button: string;
    input: string;
    card: string;
    chip: string;
    sheet: string;
    full: string;
  };
  spacing: {
    pageX: string;
    pageY: string;
    sectionGap: string;
    cardPad: string;
    cardGap: string;
    elementGap: string;
    touchMin: string;
  };
}

/**
 * Centralized theme configuration.
 * Currently defines only the dark theme; a light theme can be added later
 * strictly by adding a `light` entry matching `ThemeTokens`.
 */
export const THEMES: Record<ThemeMode, ThemeTokens> = {
  dark: {
    colors: {
      canvas: '#060606',
      surface: '#101010',
      elevated: '#141414',
      border: '#262626',
      text: '#F4F4F4',
      muted: '#9C9C9C',
      accent: '#A9B6F0',
      link: '#60A5FA',
      safe: '#00E68A',
      soon: '#F5A623',
      risk: '#FF3B4E',
      primaryButtonBg: '#FFFFFF',
      primaryButtonInk: '#1E2A5A',
      safeTint: 'rgba(0, 230, 138, 0.12)',
      soonTint: 'rgba(245, 166, 35, 0.13)',
      riskTint: 'rgba(255, 59, 78, 0.14)',
      accentTint: 'rgba(169, 182, 240, 0.12)',
      overlayHeader: 'rgba(6, 6, 6, 0.92)',
      backdropScrim: 'rgba(0, 0, 0, 0.72)',
      logoStroke: '#F2F2F2',
      logoBadge: '#22C55E',
      logoGrad0: '#FF9933',
      logoGrad30: '#FFB866',
      logoGrad50: '#F2F2F2',
      logoGrad70: '#7FE0A8',
      logoGrad100: '#138808',
      googleRed: '#EA4335',
      googleBlue: '#4285F4',
      googleYellow: '#FBBC05',
      googleGreen: '#34A853',
      voiceGlowSaffron: 'rgba(255, 153, 51, 0.42)',
      voiceGlowWhite: 'rgba(242, 242, 242, 0.22)',
      voiceGlowGreen: 'rgba(19, 136, 8, 0.42)',
      voiceRingTrack: 'rgba(242, 242, 242, 0.14)',
      voiceSurfaceGlass: 'rgba(16, 16, 16, 0.88)',
      orbWarmWhite: '#FFF7EE',
      orbPastelSaffron: '#FFC27A',
      orbSoftMint: '#9FE6C2',
      orbOuterGlow: 'rgba(255, 194, 122, 0.25)',
      geminiOrbCore: '#E8F0FE',
      geminiOrbBlue: '#4285F4',
      geminiOrbCyan: '#24C1E0',
      geminiOrbViolet: '#8E75FF',
      geminiOrbGlow: 'rgba(66, 133, 244, 0.38)',
      neuronNeutral: '#E6ECF8',
      neuronHalo: 'rgba(230, 236, 248, 0.22)',
      synapseStroke: 'rgba(220, 228, 244, 0.25)',
      synapseHighlight: 'rgba(236, 242, 255, 0.78)',
      neuralBackdropGlow: 'rgba(169, 182, 240, 0.07)',
      neuralGlassBg: 'rgba(10, 12, 16, 0.82)',
      neuralGlassBorder: 'rgba(230, 236, 248, 0.14)',
      neuralRingTrack: 'rgba(230, 236, 248, 0.16)',
      neuralTextHalo: 'rgba(6, 6, 6, 0.88)',
    },
    fonts: {
      ui: "'Space Grotesk', 'Noto Sans Devanagari', sans-serif",
      mono: "'JetBrains Mono', 'Noto Sans Devanagari', monospace",
    },
    radii: {
      button: '4px',
      input: '4px',
      card: '6px',
      chip: '4px',
      sheet: '14px',
      full: '9999px',
    },
    spacing: {
      pageX: '16px',
      pageY: '20px',
      sectionGap: '20px',
      cardPad: '16px',
      cardGap: '12px',
      elementGap: '10px',
      touchMin: '44px',
    },
  },
  light: {
    colors: {
      canvas: '#FFFFFF',
      surface: '#FFFFFF',
      elevated: '#F4F6FB',
      border: '#D3D9EC',
      text: '#151A33',
      muted: '#677096',
      accent: '#1E2A5A',
      link: '#2563EB',
      safe: '#077544',
      soon: '#A26808',
      risk: '#D6212F',
      primaryButtonBg: '#1E2A5A',
      primaryButtonInk: '#FFFFFF',
      safeTint: 'rgba(0, 230, 138, 0.12)',
      soonTint: 'rgba(245, 166, 35, 0.13)',
      riskTint: 'rgba(255, 59, 78, 0.14)',
      accentTint: 'rgba(30, 42, 90, 0.08)',
      overlayHeader: 'rgba(255, 255, 255, 0.92)',
      backdropScrim: 'rgba(21, 26, 51, 0.45)',
      logoStroke: '#151A33',
      logoBadge: '#22C55E',
      logoGrad0: '#FF9933',
      logoGrad30: '#FFB866',
      logoGrad50: '#F2F2F2',
      logoGrad70: '#7FE0A8',
      logoGrad100: '#138808',
      googleRed: '#EA4335',
      googleBlue: '#4285F4',
      googleYellow: '#FBBC05',
      googleGreen: '#34A853',
      voiceGlowSaffron: 'rgba(255, 153, 51, 0.42)',
      voiceGlowWhite: 'rgba(242, 242, 242, 0.22)',
      voiceGlowGreen: 'rgba(19, 136, 8, 0.42)',
      voiceRingTrack: 'rgba(242, 242, 242, 0.14)',
      voiceSurfaceGlass: 'rgba(255, 255, 255, 0.92)',
      orbWarmWhite: '#FFF7EE',
      orbPastelSaffron: '#FFC27A',
      orbSoftMint: '#9FE6C2',
      orbOuterGlow: 'rgba(255, 194, 122, 0.25)',
      geminiOrbCore: '#E8F0FE',
      geminiOrbBlue: '#4285F4',
      geminiOrbCyan: '#24C1E0',
      geminiOrbViolet: '#8E75FF',
      geminiOrbGlow: 'rgba(66, 133, 244, 0.38)',
      neuronNeutral: '#E6ECF8',
      neuronHalo: 'rgba(230, 236, 248, 0.22)',
      synapseStroke: 'rgba(220, 228, 244, 0.25)',
      synapseHighlight: 'rgba(236, 242, 255, 0.78)',
      neuralBackdropGlow: 'rgba(169, 182, 240, 0.07)',
      neuralGlassBg: 'rgba(10, 12, 16, 0.82)',
      neuralGlassBorder: 'rgba(230, 236, 248, 0.14)',
      neuralRingTrack: 'rgba(230, 236, 248, 0.16)',
      neuralTextHalo: 'rgba(6, 6, 6, 0.88)',
    },
    fonts: {
      ui: "'Space Grotesk', 'Noto Sans Devanagari', sans-serif",
      mono: "'JetBrains Mono', 'Noto Sans Devanagari', monospace",
    },
    radii: {
      button: '4px',
      input: '4px',
      card: '6px',
      chip: '4px',
      sheet: '14px',
      full: '9999px',
    },
    spacing: {
      pageX: '16px',
      pageY: '20px',
      sectionGap: '20px',
      cardPad: '16px',
      cardGap: '12px',
      elementGap: '10px',
      touchMin: '44px',
    },
  },
};

export const ACTIVE_THEME: ThemeMode = 'dark';

const THEME_KEY = 'saarthi.theme';

export function savedTheme(): ThemeMode {
  try {
    const q = new URLSearchParams(window.location.search).get('theme');
    if (q === 'light' || q === 'dark') return q;
    return window.localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyTheme(mode: ThemeMode = ACTIVE_THEME): void {
  if (typeof document === 'undefined') return;
  const tokens = THEMES[mode];
  const root = document.documentElement;
  root.dataset.theme = mode;
  try {
    window.localStorage.setItem(THEME_KEY, mode);
  } catch {
    /* storage unavailable */
  }

  root.style.setProperty('--color-canvas', tokens.colors.canvas);
  root.style.setProperty('--color-surface', tokens.colors.surface);
  root.style.setProperty('--color-elevated', tokens.colors.elevated);
  root.style.setProperty('--color-border', tokens.colors.border);
  root.style.setProperty('--color-text', tokens.colors.text);
  root.style.setProperty('--color-muted', tokens.colors.muted);
  root.style.setProperty('--color-accent', tokens.colors.accent);
  root.style.setProperty('--color-link', tokens.colors.link);
  root.style.setProperty('--color-safe', tokens.colors.safe);
  root.style.setProperty('--color-soon', tokens.colors.soon);
  root.style.setProperty('--color-risk', tokens.colors.risk);
  root.style.setProperty('--color-btn-primary-bg', tokens.colors.primaryButtonBg);
  root.style.setProperty('--color-btn-primary-ink', tokens.colors.primaryButtonInk);
  root.style.setProperty('--color-safe-tint', tokens.colors.safeTint);
  root.style.setProperty('--color-soon-tint', tokens.colors.soonTint);
  root.style.setProperty('--color-risk-tint', tokens.colors.riskTint);
  root.style.setProperty('--color-accent-tint', tokens.colors.accentTint);
  root.style.setProperty('--color-overlay-header', tokens.colors.overlayHeader);
  root.style.setProperty('--color-backdrop-scrim', tokens.colors.backdropScrim);
  root.style.setProperty('--color-logo-stroke', tokens.colors.logoStroke);
  root.style.setProperty('--color-logo-badge', tokens.colors.logoBadge);
  root.style.setProperty('--color-logo-grad-0', tokens.colors.logoGrad0);
  root.style.setProperty('--color-logo-grad-30', tokens.colors.logoGrad30);
  root.style.setProperty('--color-logo-grad-50', tokens.colors.logoGrad50);
  root.style.setProperty('--color-logo-grad-70', tokens.colors.logoGrad70);
  root.style.setProperty('--color-logo-grad-100', tokens.colors.logoGrad100);
  root.style.setProperty('--color-google-red', tokens.colors.googleRed);
  root.style.setProperty('--color-google-blue', tokens.colors.googleBlue);
  root.style.setProperty('--color-google-yellow', tokens.colors.googleYellow);
  root.style.setProperty('--color-google-green', tokens.colors.googleGreen);
  root.style.setProperty('--color-voice-glow-saffron', tokens.colors.voiceGlowSaffron);
  root.style.setProperty('--color-voice-glow-white', tokens.colors.voiceGlowWhite);
  root.style.setProperty('--color-voice-glow-green', tokens.colors.voiceGlowGreen);
  root.style.setProperty('--color-voice-ring-track', tokens.colors.voiceRingTrack);
  root.style.setProperty('--color-voice-surface-glass', tokens.colors.voiceSurfaceGlass);
  root.style.setProperty('--color-orb-warm-white', tokens.colors.orbWarmWhite);
  root.style.setProperty('--color-orb-pastel-saffron', tokens.colors.orbPastelSaffron);
  root.style.setProperty('--color-orb-soft-mint', tokens.colors.orbSoftMint);
  root.style.setProperty('--color-orb-outer-glow', tokens.colors.orbOuterGlow);
  root.style.setProperty('--color-gemini-orb-core', tokens.colors.geminiOrbCore);
  root.style.setProperty('--color-gemini-orb-blue', tokens.colors.geminiOrbBlue);
  root.style.setProperty('--color-gemini-orb-cyan', tokens.colors.geminiOrbCyan);
  root.style.setProperty('--color-gemini-orb-violet', tokens.colors.geminiOrbViolet);
  root.style.setProperty('--color-gemini-orb-glow', tokens.colors.geminiOrbGlow);
  root.style.setProperty('--color-neuron-neutral', tokens.colors.neuronNeutral);
  root.style.setProperty('--color-neuron-halo', tokens.colors.neuronHalo);
  root.style.setProperty('--color-synapse-stroke', tokens.colors.synapseStroke);
  root.style.setProperty('--color-synapse-highlight', tokens.colors.synapseHighlight);
  root.style.setProperty('--color-neural-backdrop-glow', tokens.colors.neuralBackdropGlow);
  root.style.setProperty('--color-neural-glass-bg', tokens.colors.neuralGlassBg);
  root.style.setProperty('--color-neural-glass-border', tokens.colors.neuralGlassBorder);
  root.style.setProperty('--color-neural-ring-track', tokens.colors.neuralRingTrack);
  root.style.setProperty('--color-neural-text-halo', tokens.colors.neuralTextHalo);

  root.style.setProperty('--font-ui', tokens.fonts.ui);
  root.style.setProperty('--font-mono', tokens.fonts.mono);

  root.style.setProperty('--radius-btn', tokens.radii.button);
  root.style.setProperty('--radius-input', tokens.radii.input);
  root.style.setProperty('--radius-card', tokens.radii.card);
  root.style.setProperty('--radius-chip', tokens.radii.chip);
  root.style.setProperty('--radius-sheet', tokens.radii.sheet);
  root.style.setProperty('--radius-full', tokens.radii.full);

  root.style.setProperty('--space-page-x', tokens.spacing.pageX);
  root.style.setProperty('--space-page-y', tokens.spacing.pageY);
  root.style.setProperty('--space-section-gap', tokens.spacing.sectionGap);
  root.style.setProperty('--space-card-pad', tokens.spacing.cardPad);
  root.style.setProperty('--space-card-gap', tokens.spacing.cardGap);
  root.style.setProperty('--space-element-gap', tokens.spacing.elementGap);
  root.style.setProperty('--space-touch-min', tokens.spacing.touchMin);
}
