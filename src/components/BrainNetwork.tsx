import { useEffect, useMemo, useRef } from 'react';
import * as d3 from 'd3';
import { getAccountLabel } from '../config/strings';
import type { EvaluatedMoneyItem, FamilyAccount, FamilyMember, Language } from '../types/money';

/**
 * Saarthi's "money brain": every person, account, item and source in the household,
 * laid out by a d3 force simulation and held inside a brain silhouette.
 * Real entities are the bright, labelled neurons; each one is surrounded by a small
 * cluster of dim neurons (its facts), so the brain reads as dense as a real network.
 */

interface BrainNetworkProps {
  members: FamilyMember[];
  accounts: FamilyAccount[];
  evaluatedItems: EvaluatedMoneyItem[];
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

export function BrainNetwork({ members, accounts, evaluatedItems, language }: BrainNetworkProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const graph = useMemo(() => {
    const risk = cssVar('--color-risk', '#ff4d5e');
    const safe = cssVar('--color-safe', '#22c55e');
    const saffron = cssVar('--color-voice-glow-saffron', '#ff9933');
    const text = cssVar('--color-text', '#f5f5f5');
    const blue = cssVar('--color-google-blue', '#4285f4');

    const nodes: BNode[] = [];
    const links: BLink[] = [];
    const add = (n: BNode) => {
      nodes.push(n);
      return n;
    };

    for (const m of members) {
      add({ id: `p:${m.id}`, kind: 'person', r: 7, color: text, label: m.name });
    }
    const riskyAccounts = new Set(
      evaluatedItems.filter((e) => e.status === 'at_risk' && e.item.accountId).map((e) => e.item.accountId as string)
    );
    for (const a of accounts) {
      const isRisk = riskyAccounts.has(a.id);
      add({
        id: `a:${a.id}`,
        kind: 'account',
        r: 6.5,
        color: isRisk ? risk : saffron,
        label: getAccountLabel(a, members, language),
        risk: isRisk,
      });
      links.push({ source: `p:${a.holderId}`, target: `a:${a.id}`, strength: 0.6, kind: 'core' });
    }
    const sources = [
      { id: 's:gmail', label: 'Gmail' },
      { id: 's:sms', label: 'SMS' },
      { id: 's:upload', label: language === 'hi' ? 'अपलोड' : 'Uploads' },
    ];
    for (const s of sources) add({ id: s.id, kind: 'source', r: 5, color: blue, label: s.label });

    evaluatedItems.forEach((ev, i) => {
      const isRisk = ev.status === 'at_risk';
      const color = isRisk ? risk : ev.item.category === 'Income' ? safe : saffron;
      add({ id: `i:${ev.item.id}`, kind: 'item', r: isRisk ? 4.5 : 3.4, color, risk: isRisk });
      const parent = ev.item.accountId ? `a:${ev.item.accountId}` : `p:${ev.item.ownerMemberId}`;
      links.push({ source: parent, target: `i:${ev.item.id}`, strength: 0.5, kind: 'core' });
      if (ev.item.ownerMemberId && ev.item.accountId) {
        links.push({ source: `p:${ev.item.ownerMemberId}`, target: `i:${ev.item.id}`, strength: 0.12, kind: 'cross' });
      }
      const src = ev.item.source === 'gmail' ? 's:gmail' : i % 3 === 0 ? 's:sms' : i % 3 === 1 ? 's:gmail' : 's:upload';
      links.push({ source: src, target: `i:${ev.item.id}`, strength: 0.03, kind: 'cross' });
    });

    // Fact neurons: each real node carries a small cluster (dates, amounts, rules it was read with)
    const ids = new Set(nodes.map((n) => n.id));
    const anchors = nodes.slice();
    let rand = 7;
    const rnd = () => {
      rand = (rand * 9301 + 49297) % 233280;
      return rand / 233280;
    };
    for (const anchor of anchors) {
      const count = anchor.kind === 'person' ? 11 : anchor.kind === 'account' ? 14 : anchor.kind === 'source' ? 9 : 7;
      for (let k = 0; k < count; k++) {
        const id = `f:${anchor.id}:${k}`;
        if (ids.has(id)) continue;
        add({ id, kind: 'fact', r: 1.6 + rnd() * 1.2, color: anchor.color });
        links.push({ source: anchor.id, target: id, strength: 0.9, kind: 'fact' });
        if (rnd() < 0.25) {
          const other = anchors[Math.floor(rnd() * anchors.length)];
          links.push({ source: id, target: other.id, strength: 0.02, kind: 'cross' });
        }
      }
    }
    return { nodes, links, realCount: anchors.length };
  }, [members, accounts, evaluatedItems, language]);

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
          const amp = n.kind === 'fact' ? 0.05 : 0.025;
          n.vx = (n.vx ?? 0) + Math.sin(tt * 0.6 + ph) * amp;
          n.vy = (n.vy ?? 0) + Math.cos(tt * 0.5 + ph * 1.3) * amp;
        }
        sim.alphaTarget(0.05);
        sim.tick();
        if (Math.random() < 0.18 && coreLinks.length) {
          pulses.push({ link: coreLinks[Math.floor(Math.random() * coreLinks.length)], t: 0, speed: 0.0009 + Math.random() * 0.0012 });
        }
      }

      const scale = Math.min(w / VB_W, h / VB_H);
      const ox = (w - VB_W * scale) / 2;
      const oy = (h - VB_H * scale) / 2;
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
      ctx.clearRect(-ox / scale, -oy / scale, w / scale, h / scale);

      // Brain silhouette and folds
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.025)';
      ctx.fill(brain);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = outline;
      ctx.stroke(brain);
      ctx.lineWidth = 0.8;
      ctx.globalAlpha = 0.5;
      for (const f of folds) ctx.stroke(f);
      ctx.restore();

      // Links
      ctx.lineWidth = 0.6;
      for (const l of links) {
        const s = l.source as BNode;
        const t = l.target as BNode;
        if (s.x === undefined || t.x === undefined) continue;
        ctx.globalAlpha = l.kind === 'fact' ? 0.4 : l.kind === 'core' ? 0.6 : 0.22;
        ctx.strokeStyle = l.kind === 'core' && (t.risk || s.risk) ? (t.color || s.color) : strokeLine;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y!);
        ctx.lineTo(t.x, t.y!);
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
        const x = s.x + (t.x - s.x) * p.t;
        const y = s.y! + (t.y! - s.y!) * p.t;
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
        ctx.globalAlpha = n.kind === 'fact' ? 0.55 : 1;
        ctx.fillStyle = n.color;
        ctx.shadowColor = n.color;
        ctx.shadowBlur = n.kind === 'fact' ? 2 : n.risk ? 14 : 8;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r * beat, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // Labels for people, accounts and sources
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = textColor;
      ctx.font = '600 9.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (const n of nodes) {
        if (!n.label || n.x === undefined || n.y === undefined) continue;
        ctx.fillText(n.label, n.x, n.y - n.r - 4);
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      sim.stop();
    };
  }, [graph]);

  return (
    <div ref={wrapRef} className="relative h-[340px] w-full md:h-[500px]">
      <canvas ref={canvasRef} className="absolute inset-0" aria-label="Saarthi money brain" role="img" />
    </div>
  );
}

