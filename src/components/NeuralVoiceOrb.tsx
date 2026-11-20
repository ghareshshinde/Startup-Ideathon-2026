import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { ACTIVE_THEME, THEMES } from '../config/theme';
import type { VoicePhase } from '../types/money';

interface NeuralVoiceOrbProps {
  phase: VoicePhase;
  audioLevelRef: MutableRefObject<number>;
  reducedMotion: boolean;
  ariaLabel: string;
  onTap: () => void;
}

type Vec3 = [number, number, number];

function parseColorToUnitRgb(colorStr: string, fallback: Vec3): Vec3 {
  const cleaned = colorStr.trim();
  const hexMatch = cleaned.match(/^#([0-9a-f]{6})$/i);
  if (hexMatch) {
    const num = parseInt(hexMatch[1], 16);
    return [
      ((num >> 16) & 255) / 255,
      ((num >> 8) & 255) / 255,
      (num & 255) / 255,
    ];
  }
  const rgbMatch = cleaned.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return [
      Number(rgbMatch[1]) / 255,
      Number(rgbMatch[2]) / 255,
      Number(rgbMatch[3]) / 255,
    ];
  }
  return fallback;
}

function readGeminiOrbPaletteFromTheme(): {
  core: Vec3;
  blue: Vec3;
  cyan: Vec3;
  violet: Vec3;
} {
  const defaults = THEMES[ACTIVE_THEME].colors;
  const computed =
    typeof window !== 'undefined'
      ? getComputedStyle(document.documentElement)
      : null;

  const getVar = (cssVar: string, fallbackStr: string) => {
    const val = computed?.getPropertyValue(cssVar)?.trim();
    return val || fallbackStr;
  };

  return {
    core: parseColorToUnitRgb(
      getVar('--color-gemini-orb-core', defaults.geminiOrbCore),
      [0.91, 0.941, 0.996]
    ),
    blue: parseColorToUnitRgb(
      getVar('--color-gemini-orb-blue', defaults.geminiOrbBlue),
      [0.259, 0.522, 0.957]
    ),
    cyan: parseColorToUnitRgb(
      getVar('--color-gemini-orb-cyan', defaults.geminiOrbCyan),
      [0.141, 0.757, 0.878]
    ),
    violet: parseColorToUnitRgb(
      getVar('--color-gemini-orb-violet', defaults.geminiOrbViolet),
      [0.557, 0.459, 1.0]
    ),
  };
}

const VERTEX_SHADER_SOURCE = `
attribute vec2 aPosition;
varying vec2 vUv;

void main() {
  vUv = aPosition;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

// Gemini Live default voice orb & voice-mode audio-reactive waves/aurora shader
const FRAGMENT_SHADER_SOURCE = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 vUv;

uniform float uTime;
uniform float uScale;
uniform float uBrightness;
uniform float uAudioLevel;
uniform float uSpeakingMix;
uniform float uListeningMix;
uniform float uSweepStrength;
uniform float uSweepAngle;

uniform vec3 uCore;
uniform vec3 uBlue;
uniform vec3 uCyan;
uniform vec3 uViolet;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);

  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));

  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm2(vec2 p) {
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  float v = 0.0;
  float amp = 0.62;
  for (int i = 0; i < 2; i++) {
    v += amp * valueNoise(p);
    p = rot * p * 1.9 + vec2(7.1, 13.4);
    amp *= 0.38;
  }
  return v;
}

// Soft 4-point Gemini star silhouette
float geminiSparkle(vec2 uv, float size) {
  vec2 q = abs(uv) / max(size, 0.001);
  float star = pow(q.x, 0.56) + pow(q.y, 0.56);
  return 1.0 - smoothstep(0.68, 1.08, star);
}

void main() {
  // Slight organic harmonic edge ripple when listening or speaking (Gemini Live fluid sphere feel)
  float angle = atan(vUv.y, vUv.x);
  float voiceEnergy = uAudioLevel * (uListeningMix * 0.75 + uSpeakingMix * 1.15);
  float organicWave =
    sin(angle * 3.0 + uTime * 2.6) * 0.011 +
    cos(angle * 5.0 - uTime * 2.1) * 0.007;
  float radius = (0.58 + organicWave * (0.25 + voiceEnergy * 2.4)) * uScale;

  vec2 p = vUv;
  float dist = length(p);

  float edgeSoft = 0.016;
  float sphereMask = 1.0 - smoothstep(radius - edgeSoft, radius + edgeSoft, dist);

  vec2 sp = p / max(radius, 0.001);
  float r2 = dot(sp, sp);
  float nz = sqrt(max(0.0, 1.0 - min(r2, 1.0)));
  vec3 N = normalize(vec3(sp, max(nz, 0.001)));

  float t = uTime;

  // 1. Gemini signature aurora flow: Blue -> Cyan -> Violet swirling around luminous ice-white core
  float diag = smoothstep(0.0, 1.0, clamp(0.5 + 0.52 * (sp.x - sp.y), 0.0, 1.0));
  vec3 baseCol = mix(uCyan, uBlue, diag);

  // Flowing violet & cyan plasma lobes
  vec2 violetCenter = vec2(
    0.42 * cos(t * 0.65 + 0.4),
    0.38 * sin(t * 0.52 - 0.5)
  );
  float violetLobe = 1.0 - smoothstep(0.08, 1.05, length(sp - violetCenter));
  violetLobe = violetLobe * violetLobe * (3.0 - 2.0 * violetLobe);
  baseCol = mix(baseCol, uViolet, violetLobe * 0.62);

  vec2 cyanCenter = vec2(
    -0.38 * sin(t * 0.72 + 1.1),
    0.36 * cos(t * 0.58 + 0.2)
  );
  float cyanLobe = 1.0 - smoothstep(0.05, 0.98, length(sp - cyanCenter));
  cyanLobe = cyanLobe * cyanLobe * (3.0 - 2.0 * cyanLobe);
  baseCol = mix(baseCol, uCyan, cyanLobe * (0.48 + uSpeakingMix * 0.24));

  // Smooth domain-warped glass flow
  vec2 flowUv = sp * 1.35;
  vec2 warp = vec2(
    fbm2(flowUv + vec2(t * 0.45, -t * 0.35)) - 0.5,
    fbm2(flowUv + vec2(3.4, 5.2) + vec2(-t * 0.38, t * 0.42)) - 0.5
  );
  float aurora = smoothstep(0.22, 0.82, fbm2(flowUv + warp * 0.42 + vec2(t * 0.28, -t * 0.22)));
  vec3 auroraShift = mix(uBlue, mix(uCore, uCyan, 0.45), aurora);
  vec3 col = mix(baseCol, auroraShift, 0.36);

  // Luminous soft white-blue center glow + subtle pulsing 4-point Gemini sparkle
  float coreGlow = exp(-r2 * (2.6 - voiceEnergy * 0.75));
  col = mix(col, uCore, coreGlow * (0.58 + uSpeakingMix * 0.16));

  float sparkleScale = 0.26 + 0.04 * sin(t * 2.2) + voiceEnergy * 0.08;
  float rotA = t * 0.22 * (0.3 + uSweepStrength * 1.4);
  mat2 starRot = mat2(cos(rotA), -sin(rotA), sin(rotA), cos(rotA));
  float starMask = geminiSparkle(starRot * sp, sparkleScale);
  col = mix(col, vec3(1.0), starMask * (0.28 + uSweepStrength * 0.34 + voiceEnergy * 0.22));

  // Glossy specular highlight at top-left
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  vec3 specLight = normalize(vec3(-0.45, 0.56, 0.70));
  vec3 halfVec = normalize(specLight + viewDir);
  float ndh = max(dot(N, halfVec), 0.0);
  col += uCore * (pow(ndh, 6.0) * 0.24 + pow(ndh, 22.0) * 0.28);

  // Iridescent bright cyan-white Fresnel rim
  float fresnel = pow(1.0 - nz, 2.3);
  vec3 rimTint = mix(uCyan, uCore, 0.55);
  col = mix(col, rimTint, fresnel * 0.62);

  // Thinking / connecting state: Gemini luminous sweep orbiting the rim
  if (uSweepStrength > 0.001) {
    float dAngle = atan(sin(angle - uSweepAngle), cos(angle - uSweepAngle));
    float sweepArc = exp(-dAngle * dAngle * 2.3);
    float rimBand = smoothstep(0.32, 0.95, 1.0 - nz);
    col = mix(col, vec3(1.0), sweepArc * rimBand * uSweepStrength * 0.72);
  }

  col = clamp(col * uBrightness, 0.0, 1.0);

  // 2. Gemini voice-mode outer atmospheric glow + expanding acoustic wave rings
  float glowSpan = max(0.0, dist - radius);
  float outerHalo = exp(-glowSpan * glowSpan * 20.0) * (1.0 - smoothstep(0.86, 0.99, dist));
  float haloAlpha = outerHalo * (0.34 + voiceEnergy * 0.22) * (1.0 - sphereMask * 0.88);
  vec3 haloColor = mix(uBlue, uCyan, 0.4 + 0.35 * sin(angle - t * 0.9));
  haloColor = mix(haloColor, uViolet, 0.28 * (0.5 + 0.5 * cos(angle + t * 0.7)));

  // Voice-mode expanding pulse rings when listening or speaking
  float ringActivity = clamp(uListeningMix * 0.65 + uSpeakingMix * 0.95, 0.0, 1.0);
  if (ringActivity > 0.01) {
    float p1 = fract(t * 0.42);
    float p2 = fract(t * 0.42 + 0.5);
    float r1 = radius + 0.03 + p1 * 0.34;
    float r2Ring = radius + 0.03 + p2 * 0.34;
    float w1 = exp(-pow((dist - r1) / 0.024, 2.0)) * (1.0 - p1) * (1.0 - p1);
    float w2 = exp(-pow((dist - r2Ring) / 0.024, 2.0)) * (1.0 - p2) * (1.0 - p2);
    float ringEnergy = (w1 + w2) * ringActivity * (0.14 + voiceEnergy * 0.48) * (1.0 - sphereMask);
    haloColor = mix(haloColor, mix(uCyan, uCore, 0.35), clamp(ringEnergy * 1.4, 0.0, 1.0));
    haloAlpha += ringEnergy;
  }

  if (uSweepStrength > 0.001) {
    float dAngle = atan(sin(angle - uSweepAngle), cos(angle - uSweepAngle));
    float sweepOuter = exp(-dAngle * dAngle * 2.6) * outerHalo * uSweepStrength;
    haloColor = mix(haloColor, uCore, sweepOuter * 0.6);
    haloAlpha += sweepOuter * 0.16;
  }

  vec3 finalRgb = col * sphereMask + haloColor * haloAlpha;
  float finalAlpha = clamp(sphereMask + haloAlpha, 0.0, 1.0);

  gl_FragColor = vec4(finalRgb, finalAlpha);
}
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function NeuralVoiceOrb({
  phase,
  audioLevelRef,
  reducedMotion,
  ariaLabel,
  onTap,
}: NeuralVoiceOrbProps) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackWrapRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<VoicePhase>(phase);
  const reducedMotionRef = useRef<boolean>(reducedMotion);
  const [useCssFallback, setUseCssFallback] = useState(false);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  // Primary renderer: Gemini default luminous WebGL orb + voice-mode animations
  useEffect(() => {
    if (useCssFallback) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let gl: WebGLRenderingContext | null = null;
    try {
      const opts: WebGLContextAttributes = {
        alpha: true,
        antialias: true,
        depth: false,
        stencil: false,
        premultipliedAlpha: true,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      };
      gl =
        (canvas.getContext('webgl', opts) as WebGLRenderingContext | null) ||
        (canvas.getContext(
          'experimental-webgl',
          opts
        ) as WebGLRenderingContext | null);
    } catch {
      gl = null;
    }

    if (!gl) {
      setUseCssFallback(true);
      return;
    }

    const vert = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
    if (!vert || !frag) {
      if (vert) gl.deleteShader(vert);
      if (frag) gl.deleteShader(frag);
      setUseCssFallback(true);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      setUseCssFallback(true);
      return;
    }

    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      setUseCssFallback(true);
      return;
    }

    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPosition = gl.getAttribLocation(program, 'aPosition');
    const uTime = gl.getUniformLocation(program, 'uTime');
    const uScale = gl.getUniformLocation(program, 'uScale');
    const uBrightness = gl.getUniformLocation(program, 'uBrightness');
    const uAudioLevel = gl.getUniformLocation(program, 'uAudioLevel');
    const uSpeakingMix = gl.getUniformLocation(program, 'uSpeakingMix');
    const uListeningMix = gl.getUniformLocation(program, 'uListeningMix');
    const uSweepStrength = gl.getUniformLocation(program, 'uSweepStrength');
    const uSweepAngle = gl.getUniformLocation(program, 'uSweepAngle');
    const uCore = gl.getUniformLocation(program, 'uCore');
    const uBlue = gl.getUniformLocation(program, 'uBlue');
    const uCyan = gl.getUniformLocation(program, 'uCyan');
    const uViolet = gl.getUniformLocation(program, 'uViolet');

    const palette = readGeminiOrbPaletteFromTheme();

    gl.useProgram(program);
    gl.enableVertexAttribArray(aPosition);
    gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

    gl.uniform3fv(uCore, palette.core);
    gl.uniform3fv(uBlue, palette.blue);
    gl.uniform3fv(uCyan, palette.cyan);
    gl.uniform3fv(uViolet, palette.violet);

    gl.clearColor(0, 0, 0, 0);

    const syncSize = () => {
      if (!gl || gl.isContextLost()) return;
      const cssW = canvas.clientWidth || 260;
      const cssH = canvas.clientHeight || 260;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.round(cssW * dpr));
      const targetH = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      gl.viewport(0, 0, targetW, targetH);
    };
    syncSize();

    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(canvas);

    let isVisible = true;
    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              isVisible = entry ? entry.isIntersecting : true;
            },
            { threshold: 0.01 }
          )
        : null;
    if (intersectionObserver && buttonRef.current) {
      intersectionObserver.observe(buttonRef.current);
    }

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      setUseCssFallback(true);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);

    let flowTime = 1.6;
    let breathElapsed = 0;
    let sweepAngle = 0.6;
    let smoothLevel = 0;
    let smoothScale = 1.0;
    let smoothBrightness = 1.0;
    let smoothSpeaking = 0.0;
    let smoothListening = 0.0;
    let smoothSweep = 0.0;
    let lastNow = performance.now();
    let rafId = 0;

    const render = (now: number) => {
      if (!gl || gl.isContextLost()) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      const currentPhase = phaseRef.current;
      const isReduced = reducedMotionRef.current;
      const rawLevel = Math.max(0, Math.min(1, audioLevelRef.current));

      const levelLerp = 1 - Math.exp(-dt * 11.0);
      const stateLerp = 1 - Math.exp(-dt * 5.5);
      smoothLevel += (rawLevel - smoothLevel) * levelLerp;

      const isListening = currentPhase === 'listening';
      const isSpeaking = currentPhase === 'speaking';
      const isThinking =
        currentPhase === 'thinking' || currentPhase === 'connecting';
      const isDimmed =
        currentPhase === 'muted' || currentPhase === 'unavailable';

      let targetFlowSpeed = 0.45;
      let targetScale = 1.0;
      let targetBrightness = 1.0;
      let targetSpeaking = 0.0;
      let targetListening = 0.0;
      let targetSweep = 0.0;

      if (isSpeaking) {
        targetFlowSpeed = 0.9 + smoothLevel * 1.45;
        targetScale = 1.02 + smoothLevel * 0.085;
        targetBrightness = 1.06 + smoothLevel * 0.16;
        targetSpeaking = 1.0;
      } else if (isListening) {
        targetFlowSpeed = 0.65 + smoothLevel * 1.15;
        targetScale = 1.0 + smoothLevel * 0.08;
        targetBrightness = 1.02 + smoothLevel * 0.12;
        targetListening = 1.0;
      } else if (isThinking) {
        targetFlowSpeed = 0.52;
        targetScale = 1.015;
        targetBrightness = 1.04;
        targetSweep = 1.0;
      } else if (isDimmed) {
        targetFlowSpeed = 0.16;
        targetScale = 0.96;
        targetBrightness = 0.78;
      } else {
        breathElapsed += dt;
        const breathe01 =
          0.5 - 0.5 * Math.cos((breathElapsed * Math.PI * 2) / 4.0);
        targetFlowSpeed = 0.42;
        targetScale = 1.0 + breathe01 * 0.032;
        targetBrightness = 0.97 + breathe01 * 0.05;
      }

      if (isReduced) {
        targetScale = 1.0;
        targetSweep = 0.0;
      } else {
        flowTime += dt * targetFlowSpeed;
        sweepAngle = (sweepAngle + dt * 2.3) % (Math.PI * 2);
      }

      smoothScale += (targetScale - smoothScale) * stateLerp;
      smoothBrightness += (targetBrightness - smoothBrightness) * stateLerp;
      smoothSpeaking += (targetSpeaking - smoothSpeaking) * stateLerp;
      smoothListening += (targetListening - smoothListening) * stateLerp;
      smoothSweep += (targetSweep - smoothSweep) * stateLerp;

      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uTime, flowTime);
      gl.uniform1f(uScale, smoothScale);
      gl.uniform1f(uBrightness, smoothBrightness);
      gl.uniform1f(uAudioLevel, isReduced ? 0 : smoothLevel);
      gl.uniform1f(uSpeakingMix, smoothSpeaking);
      gl.uniform1f(uListeningMix, smoothListening);
      gl.uniform1f(uSweepStrength, smoothSweep);
      gl.uniform1f(uSweepAngle, sweepAngle);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const tick = (now: number) => {
      if (!document.hidden && isVisible) {
        render(now);
      } else {
        lastNow = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      if (!document.hidden) {
        lastNow = performance.now();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibility);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      resizeObserver.disconnect();
      intersectionObserver?.disconnect();
      if (gl && !gl.isContextLost()) {
        gl.deleteBuffer(positionBuffer);
        gl.deleteProgram(program);
        gl.deleteShader(vert);
        gl.deleteShader(frag);
      }
    };
  }, [audioLevelRef, useCssFallback]);

  // Smooth audio-reactive brightness & scale for the CSS Gemini fallback
  useEffect(() => {
    if (!useCssFallback) return;
    let rafId = 0;
    let smoothLevel = 0;
    let smoothScale = 1;
    let smoothBright = 1;
    let breathElapsed = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      if (!document.hidden && fallbackWrapRef.current) {
        const currentPhase = phaseRef.current;
        const isReduced = reducedMotionRef.current;
        const rawLevel = Math.max(0, Math.min(1, audioLevelRef.current));
        smoothLevel += (rawLevel - smoothLevel) * (1 - Math.exp(-dt * 10));

        let targetScale = 1;
        let targetBright = 1;

        if (currentPhase === 'speaking') {
          targetScale = 1.02 + smoothLevel * 0.085;
          targetBright = 1.06 + smoothLevel * 0.16;
        } else if (currentPhase === 'listening') {
          targetScale = 1.0 + smoothLevel * 0.08;
          targetBright = 1.02 + smoothLevel * 0.12;
        } else if (
          currentPhase === 'thinking' ||
          currentPhase === 'connecting'
        ) {
          targetScale = 1.015;
          targetBright = 1.04;
        } else if (
          currentPhase === 'muted' ||
          currentPhase === 'unavailable'
        ) {
          targetScale = 0.96;
          targetBright = 0.78;
        } else {
          breathElapsed += dt;
          const b = 0.5 - 0.5 * Math.cos((breathElapsed * Math.PI * 2) / 4.0);
          targetScale = 1.0 + b * 0.032;
          targetBright = 0.97 + b * 0.05;
        }

        if (isReduced) {
          targetScale = 1.0;
        }

        const k = 1 - Math.exp(-dt * 5.5);
        smoothScale += (targetScale - smoothScale) * k;
        smoothBright += (targetBright - smoothBright) * k;

        fallbackWrapRef.current.style.transform = `scale(${smoothScale.toFixed(4)})`;
        fallbackWrapRef.current.style.filter = `brightness(${smoothBright.toFixed(3)})`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [audioLevelRef, useCssFallback]);

  const isWaveActive =
    !reducedMotion && (phase === 'listening' || phase === 'speaking');

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onTap}
      aria-label={ariaLabel}
      className="relative flex h-[160px] w-[160px] shrink-0 items-center justify-center overflow-visible rounded-[var(--radius-full)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-gemini-orb-blue)] md:h-[220px] md:w-[220px]"
    >
      {useCssFallback ? (
        <div
          ref={fallbackWrapRef}
          aria-hidden="true"
          className="relative flex h-full w-full items-center justify-center"
        >
          {isWaveActive && (
            <>
              <span className="gemini-voice-ring-1 pointer-events-none absolute inset-0 rounded-[var(--radius-full)]" />
              <span className="gemini-voice-ring-2 pointer-events-none absolute inset-0 rounded-[var(--radius-full)]" />
            </>
          )}
          <div className="voice-orb-fallback-shell relative h-full w-full overflow-hidden rounded-[var(--radius-full)]">
            <div className="voice-orb-fallback-fluid absolute -inset-4 rounded-[var(--radius-full)]" />
            <div className="voice-orb-fallback-specular absolute inset-0 rounded-[var(--radius-full)]" />
          </div>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute h-[268px] w-[268px] max-w-none md:h-[368px] md:w-[368px]"
        />
      )}
    </button>
  );
}
