import { useEffect, useMemo, useRef } from 'react';
import * as d3 from 'd3';
import type { Language } from '../types/money';

/**
 * Saarthi's "money brain": every person, account, item and source in the household,
 * laid out by a d3 force simulation and held inside a brain silhouette.
 * Real entities are the bright, labelled neurons; each one is surrounded by a small
 * cluster of dim neurons (its facts), so the brain reads as dense as a real network.
 */

interface BrainNetworkProps {
  language: Language;
}

type Kind = 'person' | 'account' | 'item' | 'source' | 'fact';
interface BNode extends d3.SimulationNodeDatum {
  id: string;
  kind: Kind;
  r: number;
  color: string;
  label?: string;
  risk?: boolean;
}
interface BLink extends d3.SimulationLinkDatum<BNode> {
  strength: number;
  kind: 'core' | 'fact' | 'cross';
}

const VB_W = 600;
const VB_H = 440;
// Side view of a brain (frontal lobe left, cerebellum and brainstem bottom right)
const BRAIN_PATH =
  'M 118 250 C 76 205 92 122 162 96 C 196 56 266 42 318 60 C 368 38 452 52 488 100 C 548 116 574 178 548 226 C 570 272 538 324 486 322 C 470 352 430 366 394 352 C 380 372 350 378 330 362 L 336 402 C 338 418 316 424 304 408 L 298 360 C 258 366 218 352 198 332 C 148 338 102 302 118 250 Z';
const FOLDS = [
  'M 170 140 C 210 120 240 150 280 130 C 320 110 350 140 390 125',
  'M 150 200 C 200 185 230 215 280 195 C 330 175 370 205 430 185 C 470 172 500 190 520 180',
  'M 160 262 C 210 250 250 275 300 258 C 350 242 400 268 450 250',
  'M 318 62 C 300 110 330 150 310 200 C 295 240 320 280 300 330',
  'M 420 300 C 440 315 470 315 486 300',
];

function cssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

const TAXONOMY: { group: string; groupHi: string; color: string; items: [string, string][] }[] = [
  {
    group: 'Money in',
    groupHi: 'आमदनी',
    color: '--color-safe',
    items: [['Salary', 'सैलरी'], ['Pension', 'पेंशन'], ['Rent received', 'किराया आय'], ['FD interest', 'FD ब्याज'], ['Dividends', 'डिविडेंड'], ['Refunds', 'रिफंड']],
  },
  {
    group: 'Bills',
    groupHi: 'बिल',
    color: '--color-voice-glow-saffron',
    items: [['Electricity', 'बिजली'], ['Mobile', 'मोबाइल'], ['Broadband', 'ब्रॉडबैंड'], ['School fees', 'स्कूल फीस'], ['Rent', 'किराया'], ['Subscriptions', 'सब्सक्रिप्शन'], ['Society dues', 'सोसाइटी'], ['FASTag', 'FASTag']],
  },
  {
    group: 'Loans & cards',
    groupHi: 'लोन और कार्ड',
    color: '--color-risk',
    items: [['Home loan EMI', 'होम लोन EMI'], ['Education loan', 'शिक्षा लोन'], ['Car loan', 'कार लोन'], ['Gold loan', 'गोल्ड लोन'], ['Credit card bill', 'क्रेडिट कार्ड बिल'], ['Personal loan', 'पर्सनल लोन']],
  },
  {
    group: 'Insurance',
    groupHi: 'बीमा',
    color: '--color-google-blue',
    items: [['LIC premium', 'LIC प्रीमियम'], ['Health cover', 'हेल्थ बीमा'], ['Term cover', 'टर्म बीमा'], ['Car insurance', 'कार बीमा']],
  },
  {
    group: 'Savings',
    groupHi: 'बचत',
    color: '--color-orb-soft-mint',
    items: [['SIP', 'SIP'], ['Mutual funds', 'म्यूचुअल फंड'], ['Fixed deposits', 'FD'], ['EPF', 'EPF'], ['PPF', 'PPF'], ['NPS', 'NPS'], ['Gold', 'सोना']],
  },
  {
    group: 'Taxes',
    groupHi: 'टैक्स',
    color: '--color-google-yellow',
    items: [['Income tax', 'इनकम टैक्स'], ['Advance tax', 'एडवांस टैक्स'], ['Property tax', 'प्रॉपर्टी टैक्स']],
  },
];
const SOURCES: [string, string][] = [['Gmail', 'Gmail'], ['SMS', 'SMS'], ['PDF statements', 'PDF स्टेटमेंट'], ['Voice', 'आवाज़']];

export function BrainNetwork({ language }: BrainNetworkProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const graph = useMemo(() => {
    const hi = language === 'hi';
    const text = cssVar('--color-text', '#f5f5f5');
    const nodes: BNode[] = [];
    const links: BLink[] = [];
    const add = (n: BNode) => {
      nodes.push(n);
      return n;
    };
    add({ id: 'core', kind: 'person', r: 9, color: text, label: hi ? 'सारथी' : 'Saarthi', risk: false });
    for (const g of TAXONOMY) {
      const color = cssVar(g.color, '#ff9933');
      const gid = `g:${g.group}`;
      add({ id: gid, kind: 'account', r: 7, color, label: hi ? g.groupHi : g.group });
      links.push({ source: 'core', target: gid, strength: 0.25, kind: 'core' });
      g.items.forEach(([en, hiLabel]) => {
        const id = `t:${en}`;
        add({ id, kind: 'item', r: 3.6, color, label: hi ? hiLabel : en, risk: g.group === 'Loans & cards' && en === 'Credit card bill' });
        links.push({ source: gid, target: id, strength: 0.55, kind: 'core' });
      });
    }
    const blue = cssVar('--color-google-blue', '#4285f4');
    SOURCES.forEach(([en, hiLabel]) => {
      const id = `s:${en}`;
      add({ id, kind: 'source', r: 5, color: blue, label: hi ? hiLabel : en });
      links.push({ source: id, target: 'core', strength: 0.08, kind: 'cross' });
    });

    // Fact neurons around every node, plus a few long-range synapses
    const anchors = nodes.slice();
    let rand = 7;
    const rnd = () => {
      rand = (rand * 9301 + 49297) % 233280;
      return rand / 233280;
    };
    for (const anchor of anchors) {
      const count = anchor.kind === 'person' ? 14 : anchor.kind === 'account' ? 10 : anchor.kind === 'source' ? 7 : 4;
      for (let k = 0; k < count; k++) {
        const id = `f:${anchor.id}:${k}`;
        add({ id, kind: 'fact', r: 1.5 + rnd() * 1.1, color: anchor.color });
        links.push({ source: anchor.id, target: id, strength: 0.9, kind: 'fact' });
        if (rnd() < 0.2) {
          const other = anchors[Math.floor(rnd() * anchors.length)];
          links.push({ source: id, target: other.id, strength: 0.015, kind: 'cross' });
        }
      }
    }
    return { nodes, links, realCount: anchors.length };
  }, [language]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const brain = new Path2D(BRAIN_PATH);
    const folds = FOLDS.map((d) => new Path2D(d));
    const hit = document.createElement('canvas').getContext('2d');

    const inside = (x: number, y: number) => (hit ? hit.isPointInPath(brain, x, y) : true);

    // Seed every node at a random point inside the brain
    let seed = 11;
    const r = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const nodes = graph.nodes.map((n) => ({ ...n }));
    for (const n of nodes) {
      for (let t = 0; t < 50; t++) {
        const x = 110 + r() * 450;
        const y = 50 + r() * 320;
        if (inside(x, y)) {
          n.x = x;
          n.y = y;
          break;
        }
      }
    }
    const links = graph.links.map((l) => ({ ...l }));

    const sim = d3
      .forceSimulation<BNode>(nodes)
      .force(
        'link',
        d3
          .forceLink<BNode, BLink>(links)
          .id((d) => d.id)
          .distance((l) => (l.kind === 'fact' ? 9 : l.kind === 'core' ? 48 : 110))
          .strength((l) => l.strength)
      )
      .force('charge', d3.forceManyBody<BNode>().strength((d) => (d.kind === 'fact' ? -5 : -70)).distanceMax(200))
      .force('collide', d3.forceCollide<BNode>().radius((d) => d.r + 0.8))
      .force('x', d3.forceX<BNode>(330).strength(0.012))
      .force('y', d3.forceY<BNode>(205).strength(0.025))
      .force('contain', () => {
        for (const n of nodes) {
          if (n.x === undefined || n.y === undefined) continue;
          if (!inside(n.x, n.y)) {
            n.vx = (n.vx ?? 0) + (330 - n.x) * 0.02;
            n.vy = (n.vy ?? 0) + (215 - n.y) * 0.02;
          }
        }
      })
      .alphaDecay(0.02)
      .stop();

    for (let i = 0; i < 320; i++) sim.tick();

    // Synapse pulses travelling along links
    const pulses: { link: BLink; t: number; speed: number }[] = [];
    const coreLinks = links.filter((l) => l.kind !== 'fact');

    // Neighbours for hover highlighting
    const neighbours = new Map<string, Set<string>>();
    for (const l of links) {
      const sId = (l.source as BNode).id;
      const tId = (l.target as BNode).id;
      if (!neighbours.has(sId)) neighbours.set(sId, new Set());
      if (!neighbours.has(tId)) neighbours.set(tId, new Set());
      neighbours.get(sId)!.add(tId);
      neighbours.get(tId)!.add(sId);
    }
    let hovered: BNode | null = null;
    let dragged: BNode | null = null;
    const floatOff = new Map<BNode, [number, number]>();
    const view = { scale: 1, ox: 0, oy: 0 };
    const toView = (ev: PointerEvent): [number, number] => {
      const rect = canvas.getBoundingClientRect();
      return [
        (ev.clientX - rect.left - view.ox) / view.scale,
        (ev.clientY - rect.top - view.oy) / view.scale,
      ];
    };
    const pick = (x: number, y: number): BNode | null => {
      let best: BNode | null = null;
      let bestD = 14;
      for (const n of nodes) {
        if (n.x === undefined || n.y === undefined || n.kind === 'fact') continue;
        const off = floatOff.get(n) ?? [0, 0];
        const d = Math.hypot(n.x + off[0] - x, n.y! + off[1] - y) - n.r;
        if (d < bestD) {
          bestD = d;
          best = n;
        }
      }
      return best;
    };
    const onMove = (ev: PointerEvent) => {
      const [x, y] = toView(ev);
      if (dragged) {
        if (inside(x, y)) {
          dragged.fx = x;
          dragged.fy = y;
        }
        return;
      }
      hovered = pick(x, y);
      canvas.style.cursor = hovered ? 'grab' : 'default';
    };
    const onDown = (ev: PointerEvent) => {
      const [x, y] = toView(ev);
      const n = pick(x, y);
      if (!n) return;
      dragged = n;
      hovered = n;
      n.fx = n.x;
      n.fy = n.y;
      sim.alphaTarget(0.35);
      canvas.setPointerCapture(ev.pointerId);
      canvas.style.cursor = 'grabbing';
    };
    const onUp = (ev: PointerEvent) => {
      if (!dragged) return;
      dragged.fx = null;
      dragged.fy = null;
      dragged = null;
      sim.alphaTarget(0.05);
      if (canvas.hasPointerCapture(ev.pointerId)) canvas.releasePointerCapture(ev.pointerId);
      canvas.style.cursor = 'grab';
    };
    const onLeave = () => {
      if (!dragged) hovered = null;
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('pointerleave', onLeave);

    let raf = 0;
    let w = 0;
    let h = 0;
    let dpr = 1;
    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const strokeLine = cssVar('--color-synapse-stroke', 'rgba(255,255,255,0.18)');
    const textColor = cssVar('--color-text', '#f5f5f5');
    const outline = cssVar('--color-neural-glass-border', 'rgba(255,255,255,0.14)');

    let last = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      if (!reduceMotion) {
        // Every neuron keeps floating: a slow, unique wander on top of the force layout
        const tt = now / 1000;
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const ph = i * 1.7;
          const f = 0.35 + ((i * 37) % 23) / 60;
          const amp = n.kind === 'fact' ? 0.22 : n.kind === 'person' ? 0.05 : 0.16;
          n.vx = (n.vx ?? 0) + Math.sin(tt * f + ph) * amp;
          n.vy = (n.vy ?? 0) + Math.cos(tt * f * 0.85 + ph * 1.3) * amp;
        }
        if (!dragged) sim.alphaTarget(0.05);
        sim.tick();
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const k = n.kind === 'person' ? 2 : n.kind === 'fact' ? 3 : 5;
          floatOff.set(n, [
            Math.sin(tt * (0.5 + (i % 7) * 0.07) + i) * k,
            Math.cos(tt * (0.45 + (i % 5) * 0.08) + i * 1.3) * k,
          ]);
        }
        if (Math.random() < 0.18 && coreLinks.length) {
          pulses.push({ link: coreLinks[Math.floor(Math.random() * coreLinks.length)], t: 0, speed: 0.0009 + Math.random() * 0.0012 });
        }
      }

      const scale = Math.min(w / VB_W, h / VB_H);
      const ox = (w - VB_W * scale) / 2;
      const oy = (h - VB_H * scale) / 2;
      view.scale = scale;
      view.ox = ox;
      view.oy = oy;
      const P = (n: BNode): [number, number] => {
        const off = floatOff.get(n) ?? [0, 0];
        return [n.x! + off[0], n.y! + off[1]];
      };
      const focus = hovered ? neighbours.get(hovered.id) ?? new Set<string>() : null;
      const lit = (n: BNode) => !focus || n === hovered || focus.has(n.id);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
      ctx.clearRect(-ox / scale, -oy / scale, w / scale, h / scale);

      // Brain silhouette and folds
      ctx.save();
      const glowA = 0.55 + (reduceMotion ? 0 : 0.15 * Math.sin(now / 1400));
      ctx.fillStyle = 'rgba(120,170,255,0.045)';
      ctx.fill(brain);
      ctx.shadowColor = 'rgba(140,190,255,0.9)';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = `rgba(170,205,255,${glowA.toFixed(2)})`;
      ctx.stroke(brain);
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = 'rgba(170,205,255,0.32)';
      for (const f of folds) ctx.stroke(f);
      void outline;
      ctx.restore();

      // Links
      ctx.lineWidth = 0.6;
      for (const l of links) {
        const s = l.source as BNode;
        const t = l.target as BNode;
        if (s.x === undefined || t.x === undefined) continue;
        const on = !focus || s === hovered || t === hovered;
        ctx.globalAlpha = (l.kind === 'fact' ? 0.4 : l.kind === 'core' ? 0.6 : 0.22) * (on ? 1 : 0.12);
        ctx.strokeStyle = on && hovered ? (s === hovered ? t.color : s.color) : l.kind === 'core' && (t.risk || s.risk) ? (t.color || s.color) : strokeLine;
        ctx.lineWidth = on && hovered ? 1.3 : 0.6;
        const [sx, sy] = P(s);
        const [tx, ty] = P(t);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }

      // Pulses
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.t += p.speed * dt;
        if (p.t >= 1) {
          pulses.splice(i, 1);
          continue;
        }
        const s = p.link.source as BNode;
        const t = p.link.target as BNode;
        if (s.x === undefined || t.x === undefined) continue;
        const [sx, sy] = P(s);
        const [tx, ty] = P(t);
        const x = sx + (tx - sx) * p.t;
        const y = sy + (ty - sy) * p.t;
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = (t as BNode).color;
        ctx.shadowColor = (t as BNode).color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Nodes
      for (const n of nodes) {
        if (n.x === undefined || n.y === undefined) continue;
        const beat = n.risk && !reduceMotion ? 1 + 0.18 * Math.sin(now / 260) : 1;
        const [nx, ny] = P(n);
        const isHover = n === hovered;
        ctx.globalAlpha = (n.kind === 'fact' ? 0.55 : 1) * (lit(n) ? 1 : 0.15);
        ctx.fillStyle = n.color;
        ctx.shadowColor = n.color;
        ctx.shadowBlur = isHover ? 22 : n.kind === 'fact' ? 2 : n.risk ? 14 : 8;
        ctx.beginPath();
        ctx.arc(nx, ny, n.r * beat * (isHover ? 1.5 : 1), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // Labels for people, accounts and sources
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      for (const n of nodes) {
        if (!n.label || n.x === undefined || n.y === undefined) continue;
        const big = n.kind !== 'item';
        const [lx, ly] = P(n);
        const isHover = n === hovered;
        ctx.font = isHover ? '700 12px system-ui, sans-serif' : big ? '700 10.5px system-ui, sans-serif' : '500 8px system-ui, sans-serif';
        ctx.globalAlpha = (big || isHover ? 0.95 : 0.7) * (lit(n) ? 1 : 0.15);
        ctx.fillText(n.label, lx, ly - n.r * (isHover ? 1.5 : 1) - 3.5);
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
      sim.stop();
    };
  }, [graph]);

  return (
    <div ref={wrapRef} className="relative h-[340px] w-full md:h-[500px]">
      <canvas ref={canvasRef} className="absolute inset-0 touch-none" aria-label="Saarthi money brain" role="img" />
    </div>
  );
}

