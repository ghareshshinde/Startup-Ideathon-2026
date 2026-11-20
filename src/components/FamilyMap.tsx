import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Maximize2, Pause, Play, X } from 'lucide-react';
import {
  STRINGS,
  formatINR,
  formatShortDate,
  formatWeekdayShort,
  getAccountLabel,
} from '../config/strings';
import {
  buildFamilyGraphData,
  computeDeterministicLayout,
  createElasticSpringSimulation,
  type GraphLink,
  type GraphNode,
} from '../engine/familyGraphLayout';
import { diffDaysISO } from '../engine/moneyBrain';
import type {
  CashflowSummary,
  EvaluatedMoneyItem,
  FamilyAccount,
  FamilyMember,
  Language,
  TransferSuggestion,
} from '../types/money';

interface FamilyMapProps {
  members: FamilyMember[];
  accounts: FamilyAccount[];
  evaluatedItems: EvaluatedMoneyItem[];
  summary: CashflowSummary;
  language: Language;
  todayISO: string;
  focusedItemId?: string | null;
  onClearFocusedItem?: () => void;
  /** 'hero' renders only the living map (no header, filters, scrubber or legend) for the landing page. */
  variant?: 'full' | 'hero';
  /** Smaller stage for embedding inside a card. */
  compact?: boolean;
}

type MapFilterMode =
  | { kind: 'all' }
  | { kind: 'person'; memberId: string }
  | { kind: 'at_risk' };

type ScrubberPlayMode =
  | 'idle'
  | 'autoplay_forward'
  | 'autoplay_pause_rescue'
  | 'autoplay_return'
  | 'playing'
  | 'playing_pause_rescue';

interface FlowParticle {
  kind: 'ambient' | 'burst' | 'rescue';
  linkId: string;
  sourceId: string;
  targetId: string;
  curveOffset: number;
  t: number; // 0..1 along curve
  speed: number; // units per second
  radius: number;
  colorVar: string;
  opacity: number;
  life: number; // remaining loops or seconds (Infinity for ambient)
  isRescue?: boolean;
}

interface ActiveRescueArc {
  id: string;
  fromAccountNodeId: string;
  toAccountNodeId: string;
  transfer: TransferSuggestion;
  caption: string;
}

const DIM_OPACITY = 0.35; // Never darker than 35%
const MAX_PARTICLES = 120;
const FIT_PADDING_PX = 34;
const MAX_FIT_SCALE = 1.95;
const ZOOM_ITEM_LABEL_THRESHOLD = 1.35;
const RESCUE_PAUSE_MS = 1200;
const PLAY_DAY_INTERVAL_MS = 380;
const AUTOPLAY_DAY_INTERVAL_MS = 460;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function safeCoord(v: number | undefined): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

function computeCurveGeometry(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  curveOffset: number
): {
  path: string;
  p0x: number;
  p0y: number;
  cx: number;
  cy: number;
  p1x: number;
  p1y: number;
} {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;
  const cx = mx + nx * curveOffset;
  const cy = my + ny * curveOffset;
  return {
    path: `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(
      1
    )} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
    p0x: x1,
    p0y: y1,
    cx,
    cy,
    p1x: x2,
    p1y: y2,
  };
}

function sampleQuadBezier(
  p0x: number,
  p0y: number,
  cx: number,
  cy: number,
  p1x: number,
  p1y: number,
  t: number
): { x: number; y: number } {
  const mt = 1 - t;
  return {
    x: mt * mt * p0x + 2 * mt * t * cx + t * t * p1x,
    y: mt * mt * p0y + 2 * mt * t * cy + t * t * p1y,
  };
}

function getLinkCurveOffset(l: GraphLink, span: number): number {
  if (l.kind === 'holds') return Math.min(20, span * 0.08) * l.curveSign;
  if (l.kind === 'owns') return Math.min(34, span * 0.14) * l.curveSign;
  return Math.min(28, span * 0.12) * l.curveSign;
}

function getToneColorVar(tone: GraphNode['tone']): string {
  switch (tone) {
    case 'income':
      return 'var(--color-safe)';
    case 'risk':
      return 'var(--color-risk)';
    case 'soon':
      return 'var(--color-soon)';
    default:
      return 'var(--color-neuron-neutral)';
  }
}

function getToneGradId(prefix: string, tone: GraphNode['tone']): string {
  switch (tone) {
    case 'income':
      return `url(#${prefix}-safe)`;
    case 'risk':
      return `url(#${prefix}-risk)`;
    case 'soon':
      return `url(#${prefix}-soon)`;
    default:
      return `url(#${prefix}-neutral)`;
  }
}

function getHeartbeatPeriodSec(daysFromToday: number | undefined): number {
  const d = daysFromToday ?? 5;
  if (d <= 0) return 0.65;
  if (d <= 3) return 0.92;
  if (d <= 7) return 1.3;
  return 1.75;
}

export function FamilyMap({
  members,
  accounts,
  evaluatedItems,
  summary,
  language,
  todayISO,
  focusedItemId = null,
  onClearFocusedItem,
  variant = 'full',
  compact = false,
}: FamilyMapProps) {
  const isHero = variant === 'hero';
  const s = STRINGS[language];
  const rawUid = useId();
  const svgPrefix = `bm-${rawUid.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(
    null
  );
  const zoomTransformRef = useRef<d3.ZoomTransform>(d3.zoomIdentity);
  const springSimRef = useRef<d3.Simulation<GraphNode, GraphLink> | null>(null);
  const hasAutoPlayedRef = useRef<boolean>(false);

  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [filterMode, setFilterMode] = useState<MapFilterMode>({ kind: 'all' });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [rescueItemId, setRescueItemId] = useState<string | null>(null);

  // 30-day time scrubber state (Day 0 = Today .. Day 30 = +30 days)
  const [dayOffset, setDayOffset] = useState<number>(0);
  const [playMode, setPlayMode] = useState<ScrubberPlayMode>('idle');
  // 0..1 animation progress of the bright green rescue signal on the current rescue day
  const [rescueSignalSettled, setRescueSignalSettled] = useState<boolean>(false);

  // Deterministic settled organic neural graph (recomputed only when data/language changes)
  const computedGraph = useMemo(() => {
    const { nodes, links } = buildFamilyGraphData(
      members,
      accounts,
      evaluatedItems,
      summary,
      language
    );
    return computeDeterministicLayout(nodes, links);
  }, [members, accounts, evaluatedItems, summary, language]);

  const nodesRef = useRef<GraphNode[]>(computedGraph.nodes);
  const linksRef = useRef<GraphLink[]>(computedGraph.links);
  nodesRef.current = computedGraph.nodes;
  linksRef.current = computedGraph.links;

  const nodesById = useMemo(
    () => new Map<string, GraphNode>(computedGraph.nodes.map((n) => [n.id, n])),
    [computedGraph.nodes]
  );

  const timeline = summary.dailyTimeline;
  const activeDaySnapshot =
    timeline[Math.max(0, Math.min(30, dayOffset))] ?? timeline[0] ?? null;

  const rescueDayIndices = useMemo(
    () =>
      timeline
        .filter((d) => d.rescuesOnDay.length > 0)
        .map((d) => d.dayOffset),
    [timeline]
  );

  // Sync external "Show on map" requests from Home cards
  useEffect(() => {
    if (!focusedItemId) return;
    const nodeId = `item:${focusedItemId}`;
    if (nodesById.has(nodeId)) {
      hasAutoPlayedRef.current = true;
      setPlayMode('idle');
      setFilterMode({ kind: 'all' });
      setSelectedNodeId(nodeId);
      setRescueItemId(nodeId);
      const node = nodesById.get(nodeId);
      const tr = node?.evaluated?.transferSuggestion;
      if (tr) {
        const trDay = Math.max(0, Math.min(30, diffDaysISO(todayISO, tr.byDate)));
        setDayOffset(trDay);
      } else {
        setDayOffset(0);
      }
    }
  }, [focusedItemId, nodesById, todayISO]);

  // One-time open choreography: fade in, signals flow, scrubber auto-plays Today -> rescue day -> Today
  useEffect(() => {
    if (hasAutoPlayedRef.current || focusedItemId) return;
    hasAutoPlayedRef.current = true;
    if (prefersReducedMotion()) return;
    const targetDay = summary.headlineRescueDay;
    if (targetDay === null || targetDay <= 0) {
      // If a rescue fires on Today (day 0), briefly play the green rescue signal on Today
      if (targetDay === 0) {
        setDayOffset(0);
        setPlayMode('autoplay_pause_rescue');
      }
      return;
    }
    setDayOffset(0);
    setPlayMode('autoplay_forward');
  }, [focusedItemId, summary.headlineRescueDay]);

  // Compute strict person / at-risk filter sets (preserved from M1)
  const computeFilterSet = useCallback(
    (mode: MapFilterMode): Set<string> | null => {
      if (mode.kind === 'all') return null;
      if (mode.kind === 'at_risk') {
        const set = new Set<string>();
        for (const n of computedGraph.nodes) {
          if (n.isAtRisk) set.add(n.id);
        }
        return set;
      }
      const set = new Set<string>([`person:${mode.memberId}`]);
      const heldAccountIds = new Set<string>();
      for (const acc of accounts) {
        if (acc.holderId === mode.memberId) {
          heldAccountIds.add(acc.id);
          set.add(`account:${acc.id}`);
        }
      }
      for (const n of computedGraph.nodes) {
        if (n.kind === 'item') {
          const owns = n.ownerMemberId === mode.memberId;
          const usesHeldAccount = n.accountId
            ? heldAccountIds.has(n.accountId)
            : false;
          if (owns || usesHeldAccount) {
            set.add(n.id);
          }
        }
      }
      return set;
    },
    [computedGraph.nodes, accounts]
  );

  const filterMatchNodeIds = useMemo(
    () => computeFilterSet(filterMode),
    [computeFilterSet, filterMode]
  );

  // Active rescue arcs for the current scrubber day OR an explicitly selected at-risk item
  const activeRescues = useMemo<ActiveRescueArc[]>(() => {
    const out: ActiveRescueArc[] = [];
    const seen = new Set<string>();

    const pushTransfer = (tr: TransferSuggestion, key: string) => {
      const fromAccountNodeId = `account:${tr.fromAccountId}`;
      const toAccountNodeId = `account:${tr.toAccountId}`;
      if (
        filterMatchNodeIds &&
        !filterMatchNodeIds.has(fromAccountNodeId) &&
        !filterMatchNodeIds.has(toAccountNodeId)
      ) {
        return;
      }
      const dedupeKey = `${tr.fromAccountId}->${tr.toAccountId}:${tr.byDate}`;
      if (seen.has(dedupeKey)) return;
      seen.add(dedupeKey);

      const fromAcc = accounts.find((a) => a.id === tr.fromAccountId);
      const toAcc = accounts.find((a) => a.id === tr.toAccountId);
      if (!fromAcc || !toAcc) return;

      const isToday = diffDaysISO(todayISO, tr.byDate) <= 0;
      const weekday = formatWeekdayShort(tr.byDate, language);
      const fromLabel = getAccountLabel(fromAcc, members, language);
      const toLabel = getAccountLabel(toAcc, members, language);

      out.push({
        id: key,
        fromAccountNodeId,
        toAccountNodeId,
        transfer: tr,
        caption: s.familyMapRescueCaption(
          fromLabel,
          toLabel,
          formatINR(tr.amount),
          weekday,
          isToday
        ),
      });
    };

    // 1. Any rescue transfer firing on the current scrubber day
    if (activeDaySnapshot && activeDaySnapshot.rescuesOnDay.length > 0) {
      // Only show Day 0 rescues automatically during playback/scrub or if explicitly selected,
      // OR always show rescues when scrubbing on that day so the green signal fires live!
      activeDaySnapshot.rescuesOnDay.forEach((tr, idx) => {
        if (dayOffset > 0 || playMode !== 'idle' || rescueItemId !== null) {
          pushTransfer(tr, `day-${dayOffset}-${idx}`);
        }
      });
    }

    // 2. Explicitly selected at-risk item's rescue transfer
    const candidateId = rescueItemId ?? selectedNodeId;
    if (candidateId) {
      const node = nodesById.get(candidateId);
      const tr = node?.evaluated?.transferSuggestion;
      if (node?.evaluated?.status === 'at_risk' && tr) {
        pushTransfer(tr, `selected-${node.rawId}`);
      }
    }

    return out;
  }, [
    activeDaySnapshot,
    dayOffset,
    playMode,
    rescueItemId,
    selectedNodeId,
    nodesById,
    filterMatchNodeIds,
    accounts,
    members,
    todayISO,
    language,
    s,
  ]);

  // Unified filter transition used by chips AND tapping person nodes on the map
  const applyFilterMode = useCallback(
    (nextMode: MapFilterMode) => {
      setFilterMode(nextMode);
      setHoveredNodeId(null);

      if (nextMode.kind === 'all') {
        setSelectedNodeId(null);
        setRescueItemId(null);
        onClearFocusedItem?.();
        return;
      }

      const nextKept = computeFilterSet(nextMode);
      setSelectedNodeId(null);
      onClearFocusedItem?.();

      setRescueItemId((currRescueId) => {
        if (!currRescueId || !nextKept) return null;
        const rescueNode = nodesById.get(currRescueId);
        const tr = rescueNode?.evaluated?.transferSuggestion;
        if (!tr) return null;
        const involvesKeptAccount =
          nextKept.has(`account:${tr.fromAccountId}`) ||
          nextKept.has(`account:${tr.toAccountId}`);
        return involvesKeptAccount ? currRescueId : null;
      });
    },
    [computeFilterSet, nodesById, onClearFocusedItem]
  );

  const togglePersonFilter = useCallback(
    (memberId: string) => {
      const isAlreadySelected =
        filterMode.kind === 'person' && filterMode.memberId === memberId;
      applyFilterMode(
        isAlreadySelected ? { kind: 'all' } : { kind: 'person', memberId }
      );
    },
    [filterMode, applyFilterMode]
  );

  const togglePersonFilterRef = useRef(togglePersonFilter);
  togglePersonFilterRef.current = togglePersonFilter;

  const inspectNodeId = hoveredNodeId ?? selectedNodeId;

  // Connected path for hover/tap illumination
  const { connectedNodeIds, connectedLinkIds } = useMemo(() => {
    if (!inspectNodeId) {
      return { connectedNodeIds: null, connectedLinkIds: null };
    }

    const cNodes = new Set<string>([inspectNodeId]);
    const cLinks = new Set<string>();

    for (const l of computedGraph.links) {
      if (l.sourceId === inspectNodeId || l.targetId === inspectNodeId) {
        cLinks.add(l.id);
        cNodes.add(l.sourceId);
        cNodes.add(l.targetId);
      }
    }

    // If inspecting an item with an active rescue, include donor & recipient accounts too
    const inspected = nodesById.get(inspectNodeId);
    const tr = inspected?.evaluated?.transferSuggestion;
    if (tr) {
      const fromId = `account:${tr.fromAccountId}`;
      const toId = `account:${tr.toAccountId}`;
      cNodes.add(fromId);
      cNodes.add(toId);
      for (const l of computedGraph.links) {
        if (l.kind === 'holds' && (l.targetId === fromId || l.targetId === toId)) {
          cLinks.add(l.id);
          cNodes.add(l.sourceId);
        }
      }
    }

    return { connectedNodeIds: cNodes, connectedLinkIds: cLinks };
  }, [computedGraph, inspectNodeId, nodesById]);

  // Refs synced for zero-re-render rAF loop
  const stateRef = useRef({
    dayOffset,
    playMode,
    activeDaySnapshot,
    activeRescues,
    filterMatchNodeIds,
    connectedNodeIds,
    connectedLinkIds,
    selectedNodeId,
    hoveredNodeId,
    inspectNodeId,
    headlineRescueDay: summary.headlineRescueDay,
    rescueSignalSettled,
  });
  stateRef.current = {
    dayOffset,
    playMode,
    activeDaySnapshot,
    activeRescues,
    filterMatchNodeIds,
    connectedNodeIds,
    connectedLinkIds,
    selectedNodeId,
    hoveredNodeId,
    inspectNodeId,
    headlineRescueDay: summary.headlineRescueDay,
    rescueSignalSettled,
  };

  // Update quiet labels (people & accounts always visible; items on hover / zoom-in / active)
  const updateQuietLabels = useCallback(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const t = zoomTransformRef.current;
    const invScale = 1 / Math.max(0.45, Math.min(3, t.k));
    const isZoomedIn = t.k >= ZOOM_ITEM_LABEL_THRESHOLD;

    const svg = d3.select(svgEl);
    const labelGroups = svg.selectAll<SVGGElement, GraphNode>('g.bm-node-label');
    const st = stateRef.current;

    labelGroups.attr('transform', (d) => {
      const yOffset =
        d.kind === 'account'
          ? d.radius + 14
          : d.kind === 'person'
          ? d.radius + 13
          : d.radius + 11;
      return `translate(0, ${yOffset.toFixed(1)}) scale(${invScale.toFixed(4)})`;
    });

    labelGroups.style('opacity', (d) => {
      const matchesFilter =
        !st.filterMatchNodeIds || st.filterMatchNodeIds.has(d.id);
      const matchesFocus = !st.connectedNodeIds || st.connectedNodeIds.has(d.id);
      const isLit = matchesFilter && matchesFocus;

      if (d.kind === 'person' || d.kind === 'account') {
        return isLit ? '0.94' : String(DIM_OPACITY);
      }

      // Items stay quiet by default; appear on hover, zoom-in, or when active/connected
      const isItemActive =
        d.id === st.hoveredNodeId ||
        d.id === st.selectedNodeId ||
        Boolean(st.connectedNodeIds && st.connectedNodeIds.has(d.id));
      const isFiringToday = Boolean(
        st.dayOffset > 0 &&
          st.activeDaySnapshot?.firingItemIds.includes(d.rawId)
      );

      if (isItemActive || isFiringToday) {
        return isLit ? '0.96' : String(DIM_OPACITY);
      }
      if (isZoomedIn) {
        return isLit ? '0.84' : String(DIM_OPACITY);
      }
      // At-risk items always carry a quiet label so the map reads at a glance
      if (d.isAtRisk || d.tone === 'income') {
        return isLit ? '0.78' : String(DIM_OPACITY);
      }
      return '0';
    });
  }, []);

  // Fit to view: frames the organic neural constellation cleanly
  const fitToView = useCallback((animate = true) => {
    const svgEl = svgRef.current;
    const containerEl = containerRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !containerEl || !zoom) return;

    const nodesToFit = nodesRef.current;
    if (nodesToFit.length === 0) return;

    const rect = containerEl.getBoundingClientRect();
    const width = Math.round(rect.width);
    const height = Math.round(rect.height);
    if (width <= 0 || height <= 0) return;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const n of nodesToFit) {
      const padX = n.kind === 'account' ? 52 : n.kind === 'person' ? 38 : 30;
      const padTop = n.radius + 18;
      const padBottom = n.kind === 'account' ? n.radius + 38 : n.radius + 28;
      minX = Math.min(minX, n.x - padX);
      maxX = Math.max(maxX, n.x + padX);
      minY = Math.min(minY, n.y - padTop);
      maxY = Math.max(maxY, n.y + padBottom);
    }

    const contentW = Math.max(120, maxX - minX);
    const contentH = Math.max(120, maxY - minY);
    const availW = Math.max(80, width - FIT_PADDING_PX * 2);
    const availH = Math.max(80, height - FIT_PADDING_PX * 2);

    const scale = Math.min(
      MAX_FIT_SCALE,
      Math.max(0.45, Math.min(availW / contentW, availH / contentH))
    );

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const tx = width / 2 - cx * scale;
    const ty = height / 2 - cy * scale;
    const nextTransform = d3.zoomIdentity.translate(tx, ty).scale(scale);

    const svg = d3.select(svgEl);
    svg.interrupt();
    if (animate && !prefersReducedMotion()) {
      svg.transition().duration(320).call(zoom.transform, nextTransform);
    } else {
      svg.call(zoom.transform, nextTransform);
    }
  }, []);

  // ResizeObserver guarded via requestAnimationFrame (zero ResizeObserver loop errors)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let frameId: number | null = null;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w > 0 && h > 0) {
        setViewportSize((prev) =>
          prev.width === w && prev.height === h ? prev : { width: w, height: h }
        );
      }
    };

    measure();
    const ro = new ResizeObserver(() => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(measure);
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      if (frameId !== null) cancelAnimationFrame(frameId);
    };
  }, []);

  // Build SVG neural layers (synapses, rescue arcs, pooled particles, neurons, quiet labels)
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    const viewport = svg.select<SVGGElement>('g.bm-viewport');
    const linksLayer = viewport.select<SVGGElement>('g.bm-links-layer');
    const rescueLayer = viewport.select<SVGGElement>('g.bm-rescue-layer');
    const particlesLayer = viewport.select<SVGGElement>('g.bm-particles-layer');
    const nodesLayer = viewport.select<SVGGElement>('g.bm-nodes-layer');

    const nodes = computedGraph.nodes;
    const links = computedGraph.links;
    const nodeMap = new Map<string, GraphNode>(nodes.map((n) => [n.id, n]));

    const syncGeometry = () => {
      linksLayer
        .selectAll<SVGPathElement, GraphLink>('path.bm-synapse')
        .attr('d', (l) => {
          const src = nodeMap.get(l.sourceId);
          const tgt = nodeMap.get(l.targetId);
          if (!src || !tgt) return '';
          const span = Math.hypot(tgt.x - src.x, tgt.y - src.y);
          const offset = getLinkCurveOffset(l, span);
          return computeCurveGeometry(src.x, src.y, tgt.x, tgt.y, offset).path;
        });

      nodesLayer
        .selectAll<SVGGElement, GraphNode>('g.bm-node-group')
        .attr(
          'transform',
          (d) => `translate(${safeCoord(d.x).toFixed(1)}, ${safeCoord(d.y).toFixed(1)})`
        );

      rescueLayer.selectAll<SVGPathElement, ActiveRescueArc>('path.bm-rescue-path').attr('d', (r) => {
        const fromNode = nodeMap.get(r.fromAccountNodeId);
        const toNode = nodeMap.get(r.toAccountNodeId);
        if (!fromNode || !toNode) return '';
        const span = Math.hypot(toNode.x - fromNode.x, toNode.y - fromNode.y);
        const arcHeight = -Math.max(46, Math.min(88, span * 0.36));
        return computeCurveGeometry(
          fromNode.x,
          fromNode.y,
          toNode.x,
          toNode.y,
          arcHeight
        ).path;
      });

      updateQuietLabels();
    };

    // 1. Zoom & pan behavior
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.45, 3])
      .on('zoom', (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
        zoomTransformRef.current = event.transform;
        viewport.attr('transform', event.transform.toString());
        updateQuietLabels();
      });

    zoomBehaviorRef.current = zoom;
    svg.call(zoom).on('dblclick.zoom', null);

    // 2. Hairline synapses (0.75px curves at 25% opacity)
    linksLayer.selectAll('*').remove();
    linksLayer
      .selectAll<SVGPathElement, GraphLink>('path.bm-synapse')
      .data(links, (d) => d.id)
      .enter()
      .append('path')
      .attr('class', 'bm-synapse')
      .attr('fill', 'none')
      .attr('stroke', 'var(--color-synapse-stroke)')
      .attr('stroke-width', 0.75)
      .attr('stroke-linecap', 'round');

    // 3. Pooled particle circles (hard cap = MAX_PARTICLES = 120)
    particlesLayer.selectAll('*').remove();
    const poolIndices = Array.from({ length: MAX_PARTICLES }, (_, i) => i);
    particlesLayer
      .selectAll<SVGCircleElement, number>('circle.bm-particle')
      .data(poolIndices)
      .enter()
      .append('circle')
      .attr('class', 'bm-particle pointer-events-none')
      .attr('r', 0)
      .attr('opacity', 0)
      .attr('filter', `url(#${svgPrefix}-glow-particle)`);

    // 4. Circular neuron nodes (zero boxes, zero squares, zero thick borders)
    nodesLayer.selectAll('*').remove();
    const nodeGroups = nodesLayer
      .selectAll<SVGGElement, GraphNode>('g.bm-node-group')
      .data(nodes, (d) => d.id)
      .enter()
      .append('g')
      .attr('class', 'bm-node-group cursor-pointer')
      .attr('data-node-id', (d) => d.id);

    nodeGroups.each(function (d) {
      const g = d3.select(this);

      // Generous invisible hit area (>= 44px touch target feel)
      g.append('circle')
        .attr('r', Math.max(22, d.radius + 10))
        .attr('fill', 'transparent');

      // Outer radial glow halo (animated gently by heartbeat / breathing in rAF)
      const haloR =
        d.kind === 'person'
          ? d.radius * 2.05
          : d.kind === 'account'
          ? d.radius * 2.15
          : d.radius * 2.35;

      g.append('circle')
        .attr('class', 'bm-halo pointer-events-none')
        .attr('r', haloR)
        .attr('data-base-r', haloR.toFixed(2))
        .attr(
          'fill',
          d.kind === 'person'
            ? `url(#${svgPrefix}-person)`
            : d.kind === 'account'
            ? `url(#${svgPrefix}-neutral)`
            : getToneGradId(svgPrefix, d.tone)
        )
        .attr('opacity', d.kind === 'person' ? 0.55 : 0.45);

      if (d.kind === 'person') {
        // Brighter circular hub with faint perimeter glow & initials inside
        g.append('circle')
          .attr('class', 'bm-core')
          .attr('r', d.radius)
          .attr('fill', 'var(--color-elevated)')
          .attr('stroke', 'var(--color-neuron-neutral)')
          .attr('stroke-opacity', 0.55)
          .attr('stroke-width', 1.1)
          .attr('filter', `url(#${svgPrefix}-glow-soft)`);

        g.append('circle')
          .attr('class', 'bm-inner-spark pointer-events-none')
          .attr('r', d.radius - 1.5)
          .attr('fill', `url(#${svgPrefix}-person)`)
          .attr('opacity', 0.35);

        g.append('text')
          .attr('text-anchor', 'middle')
          .attr('dominant-baseline', 'central')
          .attr('fill', 'var(--color-neuron-neutral)')
          .attr('font-size', 10.5)
          .attr('font-weight', 500)
          .attr('class', 'pointer-events-none select-none')
          .text(d.initials ?? '');
      } else if (d.kind === 'account') {
        // Medium circular neuron with thin circular coverage ring arc
        const ringR = d.radius + 5.2;
        const circumference = 2 * Math.PI * ringR;

        // Subtle circular track
        g.append('circle')
          .attr('class', 'bm-ring-track pointer-events-none')
          .attr('r', ringR)
          .attr('fill', 'none')
          .attr('stroke', 'var(--color-neural-ring-track)')
          .attr('stroke-width', 1.35);

        // Dynamic 30-day coverage arc (shrinks & grows with scrubber)
        g.append('circle')
          .attr('class', 'bm-coverage-arc pointer-events-none')
          .attr('r', ringR)
          .attr('data-circ', circumference.toFixed(2))
          .attr('fill', 'none')
          .attr('stroke', 'var(--color-neuron-neutral)')
          .attr('stroke-width', 1.75)
          .attr('stroke-linecap', 'round')
          .attr('stroke-dasharray', `${circumference.toFixed(2)} ${circumference.toFixed(2)}`)
          .attr('stroke-dashoffset', '0')
          .attr('transform', 'rotate(-90)');

        // Luminous circular neuron core
        g.append('circle')
          .attr('class', 'bm-core')
          .attr('r', d.radius)
          .attr('fill', 'var(--color-elevated)')
          .attr('stroke', 'var(--color-neuron-neutral)')
          .attr('stroke-opacity', 0.35)
          .attr('stroke-width', 0.9)
          .attr('filter', `url(#${svgPrefix}-glow-soft)`);

        g.append('circle')
          .attr('class', 'bm-inner-spark pointer-events-none')
          .attr('r', d.radius * 0.52)
          .attr('fill', 'var(--color-neuron-neutral)')
          .attr('opacity', 0.22);

        g.append('text')
          .attr('text-anchor', 'middle')
          .attr('dominant-baseline', 'central')
          .attr('fill', 'var(--color-text)')
          .attr('font-size', 8.5)
          .attr('font-weight', 500)
          .attr('class', 'font-num pointer-events-none select-none')
          .text(d.bankCode ?? '');
      } else {
        // Item: small glowing point sized by amount via d3.scaleSqrt
        g.append('circle')
          .attr('class', 'bm-core')
          .attr('r', d.radius)
          .attr('fill', getToneColorVar(d.tone))
          .attr('stroke', 'var(--color-canvas)')
          .attr('stroke-width', 0.6)
          .attr('filter', `url(#${svgPrefix}-glow-soft)`);
      }

      // Quiet 12px thin label with crisp dark halo for legibility over synapses
      const lblG = g
        .append('g')
        .attr('class', 'bm-node-label pointer-events-none select-none');

      lblG
        .append('text')
        .attr('text-anchor', 'middle')
        .attr('y', 10)
        .attr('fill', 'var(--color-text)')
        .attr('stroke', 'var(--color-neural-text-halo)')
        .attr('stroke-width', 3)
        .attr('paint-order', 'stroke')
        .attr('font-size', 12)
        .attr('font-weight', 300)
        .attr('letter-spacing', '0.01em')
        .text(d.label);
    });

    // 5. Elastic drag behavior: tug gently, softly spring back to homeX/homeY on release
    let dragStartX = 0;
    let dragStartY = 0;
    let movedDuringDrag = false;

    const dragBehavior = d3
      .drag<SVGGElement, GraphNode>()
      .on('start', function (event, d) {
        dragStartX = event.x;
        dragStartY = event.y;
        movedDuringDrag = false;
        if (springSimRef.current) springSimRef.current.stop();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', function (event, d) {
        if (Math.hypot(event.x - dragStartX, event.y - dragStartY) > 4) {
          movedDuringDrag = true;
        }
        d.x = event.x;
        d.y = event.y;
        d.fx = event.x;
        d.fy = event.y;
        syncGeometry();
      })
      .on('end', function (_event, d) {
        d.fx = null;
        d.fy = null;

        if (!movedDuringDrag) {
          // Tapping a person node does the same as its person chip
          if (d.kind === 'person' && d.member) {
            togglePersonFilterRef.current(d.member.id);
            return;
          }

          setSelectedNodeId((curr) => {
            const next = curr === d.id ? null : d.id;
            if (d.kind === 'item' && d.evaluated?.transferSuggestion) {
              setRescueItemId(next);
            } else if (!next) {
              setRescueItemId(null);
            }
            if (!next) onClearFocusedItem?.();
            return next;
          });
          return;
        }

        // Gently spring back to the organic neural layout
        if (prefersReducedMotion()) {
          d.x = d.homeX;
          d.y = d.homeY;
          syncGeometry();
          return;
        }

        const sim = createElasticSpringSimulation(nodes, links);
        springSimRef.current = sim;
        sim.alpha(0.65);
        // Step via the shared rAF hook stored on springSimRef
      });

    nodeGroups
      .call(dragBehavior)
      .on('click', (event) => {
        event.stopPropagation();
      })
      .on('mouseenter', function (_event, d) {
        setHoveredNodeId(d.id);
      })
      .on('mouseleave', () => {
        setHoveredNodeId(null);
      });

    syncGeometry();
    fitToView(false);

    return () => {
      svg.interrupt();
      if (springSimRef.current) {
        springSimRef.current.stop();
        springSimRef.current = null;
      }
    };
  }, [computedGraph, svgPrefix, fitToView, updateQuietLabels, onClearFocusedItem]);

  // Refit cleanly whenever container size updates
  useEffect(() => {
    if (viewportSize.width > 0 && viewportSize.height > 0) {
      fitToView(false);
    }
  }, [viewportSize, fitToView]);

  // Sync static visual emphasis, coverage arcs, semantic tones, and rescue filaments
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const svg = d3.select(svgEl);
    const linksLayer = svg.select<SVGGElement>('g.bm-links-layer');
    const rescueLayer = svg.select<SVGGElement>('g.bm-rescue-layer');
    const nodesLayer = svg.select<SVGGElement>('g.bm-nodes-layer');
    const nodeMap = new Map<string, GraphNode>(
      nodesRef.current.map((n) => [n.id, n])
    );

    const dayAccs = activeDaySnapshot?.accounts ?? {};
    const rescueTargetAccountIds = new Set(
      activeRescues.map((r) => r.transfer.toAccountId)
    );
    const rescueDonorAccountIds = new Set(
      activeRescues.map((r) => r.transfer.fromAccountId)
    );
    const reduced = prefersReducedMotion();

    nodesLayer
      .selectAll<SVGGElement, GraphNode>('g.bm-node-group')
      .each(function (n) {
        const g = d3.select(this);
        const matchesFilter = !filterMatchNodeIds || filterMatchNodeIds.has(n.id);
        const matchesFocus = !connectedNodeIds || connectedNodeIds.has(n.id);
        const isLit = matchesFilter && matchesFocus;
        const isSelected = n.id === selectedNodeId;
        const isHovered = n.id === hoveredNodeId;

        g.style('opacity', isLit ? '1' : String(DIM_OPACITY));

        const halo = g.select('circle.bm-halo');
        const core = g.select('circle.bm-core');

        if (n.kind === 'person') {
          if (isSelected) {
            halo.attr('fill', `url(#${svgPrefix}-saffron)`);
            core
              .attr('stroke', 'var(--color-logo-grad-0)')
              .attr('stroke-opacity', 0.95)
              .attr('stroke-width', 1.8);
          } else {
            halo.attr('fill', `url(#${svgPrefix}-person)`);
            core
              .attr('stroke', 'var(--color-neuron-neutral)')
              .attr('stroke-opacity', isHovered ? 0.9 : 0.55)
              .attr('stroke-width', isHovered ? 1.5 : 1.1);
          }
        } else if (n.kind === 'account') {
          const snap = dayAccs[n.rawId];
          const isRescueTargetToday = rescueTargetAccountIds.has(n.rawId);
          const isDonorToday = rescueDonorAccountIds.has(n.rawId);
          const settledGreen =
            (isRescueTargetToday && (rescueSignalSettled || reduced)) ||
            Boolean(snap?.isRescued && dayOffset > 0 && !isRescueTargetToday);
          const flaredRed =
            Boolean(snap?.isShort && !settledGreen) ||
            (isRescueTargetToday && !settledGreen);

          const ratio = settledGreen
            ? snap?.postRescueCoverageRatio ?? 1
            : snap?.coverageRatio ?? n.coverageRatio ?? 1;

          const arc = g.select<SVGCircleElement>('circle.bm-coverage-arc');
          const circ = Number(arc.attr('data-circ')) || 120;
          const clampedRatio = Math.max(flaredRed ? 0.14 : 0.05, Math.min(1, ratio));
          const dashOffset = circ * (1 - clampedRatio);

          let ringColor = 'var(--color-neuron-neutral)';
          let haloGrad = `url(#${svgPrefix}-neutral)`;
          if (isSelected) {
            ringColor = 'var(--color-logo-grad-0)';
            haloGrad = `url(#${svgPrefix}-saffron)`;
          } else if (settledGreen) {
            ringColor = 'var(--color-safe)';
            haloGrad = `url(#${svgPrefix}-safe)`;
          } else if (flaredRed) {
            ringColor = 'var(--color-risk)';
            haloGrad = `url(#${svgPrefix}-risk)`;
          } else if (isDonorToday) {
            ringColor = 'var(--color-safe)';
            haloGrad = `url(#${svgPrefix}-safe)`;
          }

          arc
            .attr('stroke', ringColor)
            .attr('stroke-dashoffset', dashOffset.toFixed(2))
            .attr('stroke-width', isSelected || flaredRed || settledGreen ? 2.1 : 1.65);

          halo.attr('fill', haloGrad);
          core
            .attr('stroke', ringColor)
            .attr('stroke-opacity', isSelected || flaredRed || settledGreen ? 0.85 : 0.35)
            .attr('stroke-width', isSelected ? 1.5 : 0.9);
          g.select('circle.bm-inner-spark').attr('fill', ringColor);
        } else {
          // Item point
          if (isSelected) {
            halo.attr('fill', `url(#${svgPrefix}-saffron)`);
            core
              .attr('fill', 'var(--color-logo-grad-0)')
              .attr('stroke', 'var(--color-neuron-neutral)')
              .attr('stroke-width', 1.1);
          } else {
            halo.attr('fill', getToneGradId(svgPrefix, n.tone));
            core
              .attr('fill', getToneColorVar(n.tone))
              .attr('stroke', 'var(--color-canvas)')
              .attr('stroke-width', 0.6);
          }
        }
      });

    // Update hairline synapses (0.75px at 25% base opacity, illuminated on connected path)
    linksLayer
      .selectAll<SVGPathElement, GraphLink>('path.bm-synapse')
      .each(function (l) {
        const matchesFilter =
          !filterMatchNodeIds ||
          (filterMatchNodeIds.has(l.sourceId) && filterMatchNodeIds.has(l.targetId));
        const matchesFocus = !connectedLinkIds || connectedLinkIds.has(l.id);
        const isLit = matchesFilter && matchesFocus;
        const isPathActive = Boolean(connectedLinkIds && connectedLinkIds.has(l.id));

        const path = d3.select(this);
        if (!isLit) {
          path
            .attr('stroke', 'var(--color-synapse-stroke)')
            .attr('stroke-width', 0.75)
            .style('opacity', String(DIM_OPACITY));
          return;
        }

        if (isPathActive) {
          const activeStroke =
            l.kind === 'flow' && l.tone
              ? getToneColorVar(l.tone)
              : 'var(--color-synapse-highlight)';
          path
            .attr('stroke', activeStroke)
            .attr('stroke-width', 1.2)
            .style('opacity', '0.78');
        } else {
          const baseStroke =
            l.kind === 'flow' && l.isAtRisk
              ? 'var(--color-risk)'
              : l.kind === 'flow' && l.tone === 'income'
              ? 'var(--color-safe)'
              : 'var(--color-synapse-stroke)';
          path
            .attr('stroke', baseStroke)
            .attr('stroke-width', 0.75)
            .style('opacity', l.kind === 'flow' && (l.isAtRisk || l.tone === 'income') ? '0.32' : '1');
        }
      });

    // Render subtle green rescue synapse filament(s) when rescue signal is active
    rescueLayer.selectAll('*').remove();
    if (activeRescues.length > 0) {
      rescueLayer
        .selectAll<SVGPathElement, ActiveRescueArc>('path.bm-rescue-path')
        .data(activeRescues, (d) => d.id)
        .enter()
        .append('path')
        .attr('class', 'bm-rescue-path pointer-events-none')
        .attr('fill', 'none')
        .attr('stroke', 'var(--color-safe)')
        .attr('stroke-width', 1.35)
        .attr('stroke-opacity', 0.55)
        .attr('stroke-linecap', 'round')
        .attr('filter', `url(#${svgPrefix}-glow-soft)`)
        .attr('d', (r) => {
          const fromNode = nodeMap.get(r.fromAccountNodeId);
          const toNode = nodeMap.get(r.toAccountNodeId);
          if (!fromNode || !toNode) return '';
          const span = Math.hypot(toNode.x - fromNode.x, toNode.y - fromNode.y);
          const arcHeight = -Math.max(46, Math.min(88, span * 0.36));
          return computeCurveGeometry(
            fromNode.x,
            fromNode.y,
            toNode.x,
            toNode.y,
            arcHeight
          ).path;
        });
    }

    updateQuietLabels();
  }, [
    activeDaySnapshot,
    activeRescues,
    dayOffset,
    filterMatchNodeIds,
    connectedNodeIds,
    connectedLinkIds,
    selectedNodeId,
    hoveredNodeId,
    rescueSignalSettled,
    svgPrefix,
    updateQuietLabels,
  ]);

  // Single requestAnimationFrame loop: directional particles (<=120), urgency heartbeat,
  // elastic spring-back ticks, rescue signal travel, and scrubber playback.
  // Pauses cleanly when document.hidden === true; respects prefers-reduced-motion.
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const reduced = prefersReducedMotion();
    const svg = d3.select(svgEl);
    const particleNodes = svg
      .select<SVGGElement>('g.bm-particles-layer')
      .selectAll<SVGCircleElement, number>('circle.bm-particle')
      .nodes();

    // Hide particles completely under prefers-reduced-motion
    if (reduced) {
      for (const el of particleNodes) {
        el.setAttribute('opacity', '0');
        el.setAttribute('r', '0');
      }
      return;
    }

    const links = computedGraph.links;
    const flowLinks = links.filter((l) => l.kind === 'flow');
    const amounts = flowLinks.map((l) => Math.max(1, l.amount));
    const minAmt = amounts.length > 0 ? Math.min(...amounts) : 1000;
    const maxAmt = amounts.length > 0 ? Math.max(...amounts) : 150000;
    const safeMax = maxAmt === minAmt ? minAmt * 2 : maxAmt;

    const speedScale = d3
      .scaleSqrt()
      .domain([minAmt, safeMax])
      .range([0.2, 0.44])
      .clamp(true);
    const countScale = d3
      .scaleSqrt()
      .domain([minAmt, safeMax])
      .range([2, 5])
      .clamp(true);

    // Seed ambient particles across flow links (keeping headroom for burst + rescue particles within 120)
    const particles: FlowParticle[] = [];
    const maxAmbientBudget = 72;
    for (const l of flowLinks) {
      if (particles.length >= maxAmbientBudget) break;
      const count = Math.min(
        Math.round(countScale(Math.max(1, l.amount))),
        maxAmbientBudget - particles.length
      );
      const speed = speedScale(Math.max(1, l.amount));
      const colorVar = l.isAtRisk
        ? 'var(--color-risk)'
        : l.tone === 'income'
        ? 'var(--color-safe)'
        : l.tone === 'soon'
        ? 'var(--color-soon)'
        : 'var(--color-neuron-neutral)';

      for (let i = 0; i < count; i += 1) {
        particles.push({
          kind: 'ambient',
          linkId: l.id,
          sourceId: l.sourceId,
          targetId: l.targetId,
          curveOffset: 0, // computed live from current node positions
          t: i / Math.max(1, count),
          speed,
          radius: l.isAtRisk ? 2.3 : 1.85,
          colorVar,
          opacity: l.isAtRisk ? 0.92 : 0.72,
          life: Number.POSITIVE_INFINITY,
        });
      }
    }

    let lastSeenDay = -1;
    let lastRescueKey = '';
    let rescueElapsedMs = 0;
    let dayTimerMs = 0;
    let lastFrameTs = performance.now();
    let rafId: number | null = null;
    let isPausedHidden = document.hidden;

    const spawnBurstsForDay = (firingItemIds: string[]) => {
      if (firingItemIds.length === 0) return;
      const firingSet = new Set(firingItemIds);
      for (const l of flowLinks) {
        const itemRaw = l.sourceId.startsWith('item:')
          ? l.sourceId.slice(5)
          : l.targetId.startsWith('item:')
          ? l.targetId.slice(5)
          : '';
        if (!firingSet.has(itemRaw)) continue;
        const burstColor = l.isAtRisk
          ? 'var(--color-risk)'
          : l.tone === 'income'
          ? 'var(--color-safe)'
          : l.tone === 'soon'
          ? 'var(--color-soon)'
          : 'var(--color-neuron-neutral)';

        for (let k = 0; k < 4; k += 1) {
          if (particles.length >= MAX_PARTICLES) break;
          particles.push({
            kind: 'burst',
            linkId: l.id,
            sourceId: l.sourceId,
            targetId: l.targetId,
            curveOffset: 0,
            t: -k * 0.08,
            speed: 0.72,
            radius: 2.75,
            colorVar: burstColor,
            opacity: 0.98,
            life: 1,
          });
        }
      }
    };

    const spawnRescueSignal = (rescues: ActiveRescueArc[]) => {
      for (const r of rescues) {
        for (let k = 0; k < 7; k += 1) {
          if (particles.length >= MAX_PARTICLES) break;
          particles.push({
            kind: 'rescue',
            linkId: r.id,
            sourceId: r.fromAccountNodeId,
            targetId: r.toAccountNodeId,
            curveOffset: -1, // sentinel for rescue arc
            t: -k * 0.055,
            speed: 0.82,
            radius: k === 0 ? 3.8 : 2.6,
            colorVar: 'var(--color-safe)',
            opacity: 1,
            life: 2,
            isRescue: true,
          });
        }
      }
    };

    const nodeGroupSelection = svg
      .select<SVGGElement>('g.bm-nodes-layer')
      .selectAll<SVGGElement, GraphNode>('g.bm-node-group');
    const linksSelection = svg
      .select<SVGGElement>('g.bm-links-layer')
      .selectAll<SVGPathElement, GraphLink>('path.bm-synapse');
    const rescueSelection = svg
      .select<SVGGElement>('g.bm-rescue-layer');

    const step = (now: number) => {
      if (isPausedHidden) {
        rafId = null;
        return;
      }

      const dtMs = Math.min(64, Math.max(0, now - lastFrameTs));
      const dtSec = dtMs / 1000;
      lastFrameTs = now;

      const st = stateRef.current;
      const nodes = nodesRef.current;
      const nodeMap = new Map<string, GraphNode>(nodes.map((n) => [n.id, n]));
      const linkMap = new Map<string, GraphLink>(
        linksRef.current.map((l) => [l.id, l])
      );

      // 1. Step elastic spring-back simulation if active after a drag release
      const springSim = springSimRef.current;
      if (springSim && springSim.alpha() > 0.012) {
        springSim.tick();
        linksSelection.attr('d', (l) => {
          const src = nodeMap.get(l.sourceId);
          const tgt = nodeMap.get(l.targetId);
          if (!src || !tgt) return '';
          const span = Math.hypot(tgt.x - src.x, tgt.y - src.y);
          return computeCurveGeometry(
            src.x,
            src.y,
            tgt.x,
            tgt.y,
            getLinkCurveOffset(l, span)
          ).path;
        });
        nodeGroupSelection.attr(
          'transform',
          (d) =>
            `translate(${safeCoord(d.x).toFixed(1)}, ${safeCoord(d.y).toFixed(1)})`
        );
        rescueSelection
          .selectAll<SVGPathElement, ActiveRescueArc>('path.bm-rescue-path')
          .attr('d', (r) => {
            const f = nodeMap.get(r.fromAccountNodeId);
            const t = nodeMap.get(r.toAccountNodeId);
            if (!f || !t) return '';
            const span = Math.hypot(t.x - f.x, t.y - f.y);
            return computeCurveGeometry(
              f.x,
              f.y,
              t.x,
              t.y,
              -Math.max(46, Math.min(88, span * 0.36))
            ).path;
          });
      } else if (!reduced) {
        // 1b. Idle float: every neuron drifts gently around its resting spot
        const tt = now / 1000;
        const offs = new Map<string, [number, number]>();
        for (const n of nodes) {
          let h = 0;
          for (let k = 0; k < n.id.length; k++) h = (h * 31 + n.id.charCodeAt(k)) % 997;
          const amp = n.kind === 'item' ? 12 : n.kind === 'account' ? 8 : 5;
          offs.set(n.id, [Math.sin(tt * (0.7 + (h % 7) / 20) + h) * amp, Math.cos(tt * (0.6 + (h % 5) / 20) + h * 1.3) * amp]);
        }
        const px = (n: GraphNode) => safeCoord(n.x) + (offs.get(n.id)?.[0] ?? 0);
        const py = (n: GraphNode) => safeCoord(n.y) + (offs.get(n.id)?.[1] ?? 0);
        nodeGroupSelection.attr('transform', (d) => `translate(${px(d).toFixed(1)}, ${py(d).toFixed(1)})`);
        linksSelection.attr('d', (l) => {
          const src = nodeMap.get(l.sourceId);
          const tgt = nodeMap.get(l.targetId);
          if (!src || !tgt) return '';
          const span = Math.hypot(px(tgt) - px(src), py(tgt) - py(src));
          return computeCurveGeometry(px(src), py(src), px(tgt), py(tgt), getLinkCurveOffset(l, span)).path;
        });
      }

      // 2. Detect day change -> fire due-date bursts
      if (st.dayOffset !== lastSeenDay) {
        lastSeenDay = st.dayOffset;
        if (st.activeDaySnapshot && st.dayOffset > 0) {
          spawnBurstsForDay(st.activeDaySnapshot.firingItemIds);
        }
      }

      // 3. Detect active rescue signal -> fire green signal wave & settle short account after arrival
      const rescueKey = st.activeRescues.map((r) => r.id).join('|');
      if (rescueKey !== lastRescueKey) {
        lastRescueKey = rescueKey;
        rescueElapsedMs = 0;
        if (st.activeRescues.length > 0) {
          setRescueSignalSettled(false);
          spawnRescueSignal(st.activeRescues);
        } else {
          setRescueSignalSettled(false);
        }
      } else if (st.activeRescues.length > 0) {
        rescueElapsedMs += dtMs;
        if (!st.rescueSignalSettled && rescueElapsedMs >= 680) {
          setRescueSignalSettled(true);
        }
      }

      // 4. Advance scrubber playback (autoplay once on open OR manual Play with brief pause on rescue days)
      if (st.playMode !== 'idle') {
        dayTimerMs += dtMs;
        if (st.playMode === 'autoplay_forward') {
          if (dayTimerMs >= AUTOPLAY_DAY_INTERVAL_MS) {
            dayTimerMs = 0;
            const target = st.headlineRescueDay ?? 0;
            const nextDay = Math.min(target, st.dayOffset + 1);
            setDayOffset(nextDay);
            if (nextDay >= target) {
              setPlayMode('autoplay_pause_rescue');
            }
          }
        } else if (st.playMode === 'autoplay_pause_rescue') {
          if (dayTimerMs >= RESCUE_PAUSE_MS + 250) {
            dayTimerMs = 0;
            if (st.dayOffset > 0) {
              setPlayMode('autoplay_return');
            } else {
              setPlayMode('idle');
            }
          }
        } else if (st.playMode === 'autoplay_return') {
          if (dayTimerMs >= 160) {
            dayTimerMs = 0;
            const prevDay = Math.max(0, st.dayOffset - 1);
            setDayOffset(prevDay);
            if (prevDay <= 0) {
              setPlayMode('idle');
            }
          }
        } else if (st.playMode === 'playing') {
          if (dayTimerMs >= PLAY_DAY_INTERVAL_MS) {
            dayTimerMs = 0;
            const nextDay = st.dayOffset + 1;
            if (nextDay > 30) {
              setDayOffset(0);
              setPlayMode('idle');
            } else {
              setDayOffset(nextDay);
              const nextSnap = summary.dailyTimeline[nextDay];
              if (nextSnap && nextSnap.rescuesOnDay.length > 0) {
                setPlayMode('playing_pause_rescue');
              }
            }
          }
        } else if (st.playMode === 'playing_pause_rescue') {
          if (dayTimerMs >= RESCUE_PAUSE_MS) {
            dayTimerMs = 0;
            setPlayMode('playing');
          }
        }
      } else {
        dayTimerMs = 0;
      }

      // 5. Update heartbeat & slow calm breathing directly on SVG halo circles
      const tSec = now / 1000;
      const dayAccs = st.activeDaySnapshot?.accounts ?? {};
      const rescueTargets = new Set(
        st.activeRescues.map((r) => r.transfer.toAccountId)
      );

      nodeGroupSelection.each(function (n, idx) {
        const haloEl = this.querySelector<SVGCircleElement>('circle.bm-halo');
        if (!haloEl) return;
        const baseR = Number(haloEl.getAttribute('data-base-r')) || n.radius * 2;

        let isUrgent = false;
        let periodSec = 4.8; // calm slow breathing

        if (n.kind === 'item' && n.isAtRisk) {
          isUrgent = true;
          periodSec = getHeartbeatPeriodSec(n.daysFromToday);
        } else if (n.kind === 'account') {
          const snap = dayAccs[n.rawId];
          const settled =
            (rescueTargets.has(n.rawId) && st.rescueSignalSettled) ||
            Boolean(snap?.isRescued && st.dayOffset > 0 && !rescueTargets.has(n.rawId));
          const flaring = Boolean(snap?.isShort && !settled) || (rescueTargets.has(n.rawId) && !settled);
          if (flaring) {
            isUrgent = true;
            periodSec = 0.72;
          } else if (n.isShort && st.dayOffset === 0) {
            isUrgent = true;
            periodSec = 1.15;
          }
        }

        const phase = (tSec / periodSec) * Math.PI * 2 + idx * 0.7;
        const wave = 0.5 + 0.5 * Math.sin(phase);

        if (isUrgent) {
          const scale = 0.92 + wave * 0.36;
          haloEl.setAttribute('r', (baseR * scale).toFixed(2));
          haloEl.setAttribute('opacity', (0.34 + wave * 0.52).toFixed(3));
        } else {
          const scale = 0.96 + wave * 0.09;
          haloEl.setAttribute('r', (baseR * scale).toFixed(2));
          haloEl.setAttribute(
            'opacity',
            (n.kind === 'person' ? 0.44 + wave * 0.16 : 0.3 + wave * 0.16).toFixed(3)
          );
        }
      });

      // 6. Advance & render directional particles into fixed 120-element SVG pool
      let writeIdx = 0;
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.t += p.speed * dtSec;
        if (p.t > 1) {
          if (p.kind === 'ambient') {
            p.t -= 1;
          } else {
            p.life -= 1;
            if (p.life <= 0) {
              particles.splice(i, 1);
              continue;
            }
            p.t -= 1;
          }
        }
      }

      for (let i = 0; i < particles.length && writeIdx < MAX_PARTICLES; i += 1) {
        const p = particles[i];
        if (p.t < 0 || p.t > 1) continue;

        const src = nodeMap.get(p.sourceId);
        const tgt = nodeMap.get(p.targetId);
        if (!src || !tgt) continue;

        // Respect filter & focus dimming (never darker than 35% for ambient; hide unrelated rescues)
        const matchesFilter =
          !st.filterMatchNodeIds ||
          (p.isRescue
            ? st.filterMatchNodeIds.has(p.sourceId) ||
              st.filterMatchNodeIds.has(p.targetId)
            : st.filterMatchNodeIds.has(p.sourceId) &&
              st.filterMatchNodeIds.has(p.targetId));
        const matchesFocus =
          p.isRescue ||
          !st.connectedLinkIds ||
          st.connectedLinkIds.has(p.linkId);

        const span = Math.hypot(tgt.x - src.x, tgt.y - src.y);
        let offset = 0;
        if (p.isRescue) {
          offset = -Math.max(46, Math.min(88, span * 0.36));
        } else {
          const linkObj = linkMap.get(p.linkId);
          offset = linkObj ? getLinkCurveOffset(linkObj, span) : 0;
        }

        const geom = computeCurveGeometry(src.x, src.y, tgt.x, tgt.y, offset);
        const pt = sampleQuadBezier(
          geom.p0x,
          geom.p0y,
          geom.cx,
          geom.cy,
          geom.p1x,
          geom.p1y,
          p.t
        );

        // Soft fade at start and end of synapse travel
        const edgeFade = Math.min(1, p.t * 5, (1 - p.t) * 5);
        const visMult = matchesFilter && matchesFocus ? 1 : DIM_OPACITY;
        const alpha = p.opacity * edgeFade * visMult;

        const el = particleNodes[writeIdx];
        if (el) {
          el.setAttribute('cx', pt.x.toFixed(1));
          el.setAttribute('cy', pt.y.toFixed(1));
          el.setAttribute('r', p.radius.toFixed(2));
          el.setAttribute('fill', p.colorVar);
          el.setAttribute('opacity', alpha.toFixed(3));
        }
        writeIdx += 1;
      }

      // Hide unused pool slots
      for (let i = writeIdx; i < particleNodes.length; i += 1) {
        const el = particleNodes[i];
        if (el && el.getAttribute('opacity') !== '0') {
          el.setAttribute('opacity', '0');
          el.setAttribute('r', '0');
        }
      }

      rafId = requestAnimationFrame(step);
    };

    const handleVisibility = () => {
      isPausedHidden = document.hidden;
      if (!isPausedHidden && rafId === null) {
        lastFrameTs = performance.now();
        rafId = requestAnimationFrame(step);
      } else if (isPausedHidden && rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    if (!isPausedHidden) {
      rafId = requestAnimationFrame(step);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [computedGraph, summary.dailyTimeline]);

  // Manual scrubber reduced-motion stepping fallback (when Play clicked under reduced-motion)
  useEffect(() => {
    if (!prefersReducedMotion()) return;
    if (playMode !== 'playing' && playMode !== 'playing_pause_rescue') return;

    const delay =
      playMode === 'playing_pause_rescue' ? RESCUE_PAUSE_MS : PLAY_DAY_INTERVAL_MS;
    const timer = window.setTimeout(() => {
      if (playMode === 'playing_pause_rescue') {
        setPlayMode('playing');
        return;
      }
      const nextDay = dayOffset + 1;
      if (nextDay > 30) {
        setDayOffset(0);
        setPlayMode('idle');
      } else {
        setDayOffset(nextDay);
        const snap = summary.dailyTimeline[nextDay];
        if (snap && snap.rescuesOnDay.length > 0) {
          setPlayMode('playing_pause_rescue');
        }
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [playMode, dayOffset, summary.dailyTimeline]);

  const handleClearFocus = () => {
    setFilterMode({ kind: 'all' });
    setSelectedNodeId(null);
    setRescueItemId(null);
    setHoveredNodeId(null);
    onClearFocusedItem?.();
  };

  const handleTogglePlay = () => {
    if (playMode !== 'idle') {
      setPlayMode('idle');
      return;
    }
    if (dayOffset >= 30) {
      setDayOffset(0);
    }
    setPlayMode('playing');
  };

  const handleScrubChange = (nextDay: number) => {
    setPlayMode('idle');
    setDayOffset(nextDay);
    if (prefersReducedMotion()) {
      setRescueSignalSettled(true);
    }
  };

  const inspectNode = inspectNodeId ? nodesById.get(inspectNodeId) ?? null : null;
  const isPlaying = playMode !== 'idle';

  // Scrubber status line (always derived from the engine's exact daily forecast)
  const scrubberEventLine = useMemo(() => {
    if (!activeDaySnapshot) return '';
    if (activeRescues.length > 0) {
      const first = activeRescues[0].transfer;
      const fromAcc = accounts.find((a) => a.id === first.fromAccountId);
      const toAcc = accounts.find((a) => a.id === first.toAccountId);
      if (fromAcc && toAcc) {
        return s.familyMapScrubber.rescueDayTag(
          getAccountLabel(fromAcc, members, language),
          getAccountLabel(toAcc, members, language),
          formatINR(first.amount)
        );
      }
    }
    if (activeDaySnapshot.shortAccountIds.length > 0) {
      const shortId = activeDaySnapshot.shortAccountIds[0];
      const shortAcc = accounts.find((a) => a.id === shortId);
      const snap = activeDaySnapshot.accounts[shortId];
      if (shortAcc && snap && !snap.isRescued) {
        return s.familyMapScrubber.shortDayTag(
          getAccountLabel(shortAcc, members, language),
          formatINR(Math.abs(snap.balance))
        );
      }
    }
    return s.familyMapScrubber.calmDayTag(
      formatShortDate(activeDaySnapshot.dateISO, language)
    );
  }, [activeDaySnapshot, activeRescues, accounts, members, language, s]);

  return (
    <section
      id="household-money-map"
      aria-label={s.familyMapTitle}
      className={
        isHero
          ? 'family-map-enter relative'
          : 'family-map-enter rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-card-pad)]'
      }
    >
      {!isHero && (<>
      {/* Top header: Title + Fit to view / Clear controls */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[var(--color-text)]">
            {s.familyMapTitle}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--color-muted)]">
            {s.familyMapPinHint}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(selectedNodeId || rescueItemId || filterMode.kind !== 'all') && (
            <button
              type="button"
              onClick={handleClearFocus}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-2.5 text-xs font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{s.familyMapClearFocus}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => fitToView(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-2.5 text-xs font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
          >
            <Maximize2
              className="h-3.5 w-3.5 text-[var(--color-accent)]"
              aria-hidden="true"
            />
            <span>{s.familyMapFitButton}</span>
          </button>
        </div>
      </div>

      {/* Filter chips above the map: All, one chip per person, At risk only */}
      <div
        role="tablist"
        aria-label={s.familyMapTitle}
        className="no-scrollbar mb-3 flex items-center gap-1.5 overflow-x-auto pb-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={filterMode.kind === 'all'}
          onClick={() => applyFilterMode({ kind: 'all' })}
          className={`min-h-[36px] rounded-[var(--radius-chip)] border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            filterMode.kind === 'all'
              ? 'border-[var(--color-logo-grad-0)] bg-[var(--color-elevated)] text-[var(--color-text)]'
              : 'border-[var(--color-border)] bg-[var(--color-elevated)] text-[var(--color-muted)] hover:text-[var(--color-text)]'
          }`}
        >
          {s.familyMapFilterAll}
        </button>

        {members.map((member) => {
          const active =
            filterMode.kind === 'person' && filterMode.memberId === member.id;
          return (
            <button
              key={member.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => togglePersonFilter(member.id)}
              className={`min-h-[36px] rounded-[var(--radius-chip)] border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-[var(--color-logo-grad-0)] bg-[var(--color-elevated)] text-[var(--color-text)]'
                  : 'border-[var(--color-border)] bg-[var(--color-elevated)] text-[var(--color-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              {member.name}
            </button>
          );
        })}

        <button
          type="button"
          role="tab"
          aria-selected={filterMode.kind === 'at_risk'}
          onClick={() =>
            applyFilterMode(
              filterMode.kind === 'at_risk' ? { kind: 'all' } : { kind: 'at_risk' }
            )
          }
          className={`min-h-[36px] rounded-[var(--radius-chip)] border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            filterMode.kind === 'at_risk'
              ? 'border-[var(--color-risk)] bg-[var(--color-risk-tint)] text-[var(--color-risk)]'
              : 'border-[var(--color-border)] bg-[var(--color-elevated)] text-[var(--color-muted)] hover:text-[var(--color-text)]'
          }`}
        >
          {s.familyMapFilterAtRisk}
        </button>
      </div>

      </>)}
      {/* Neural Canvas Stage: 460px on mobile (390px), 560px on desktop (1440px) */}
      <div
        ref={containerRef}
        className={
          isHero
            ? compact
              ? 'neural-stage-bg relative h-[340px] w-full overflow-hidden rounded-[20px] md:h-[420px]'
              : 'neural-stage-bg relative h-[380px] w-full overflow-hidden rounded-[28px] md:h-[600px]'
            : 'neural-stage-bg relative h-[460px] w-full overflow-hidden rounded-[var(--radius-input)] border border-[var(--color-border)] md:h-[560px]'
        }
      >
        {computedGraph.nodes.length === 0 ? (
          <div className="flex h-full items-center justify-center p-6 text-center text-xs text-[var(--color-muted)]">
            {s.familyMapEmpty}
          </div>
        ) : (
          <svg
            ref={svgRef}
            width="100%"
            height="100%"
            role="img"
            aria-label={s.familyMapAria}
            onClick={() => handleClearFocus()}
            className="block h-full w-full touch-none select-none cursor-grab active:cursor-grabbing"
          >
            <defs>
              {/* Soft neural glow filters */}
              <filter
                id={`${svgPrefix}-glow-soft`}
                x="-80%"
                y="-80%"
                width="260%"
                height="260%"
              >
                <feGaussianBlur stdDeviation="3.4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <filter
                id={`${svgPrefix}-glow-particle`}
                x="-120%"
                y="-120%"
                width="340%"
                height="340%"
              >
                <feGaussianBlur stdDeviation="1.9" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              {/* Radial gradients for glowing neurons (strictly theme CSS vars) */}
              <radialGradient id={`${svgPrefix}-person`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="var(--color-neuron-neutral)" stopOpacity="0.65" />
                <stop offset="48%" stopColor="var(--color-neuron-neutral)" stopOpacity="0.2" />
                <stop offset="100%" stopColor="var(--color-neuron-neutral)" stopOpacity="0" />
              </radialGradient>

              <radialGradient id={`${svgPrefix}-neutral`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="var(--color-neuron-neutral)" stopOpacity="0.58" />
                <stop offset="45%" stopColor="var(--color-neuron-neutral)" stopOpacity="0.16" />
                <stop offset="100%" stopColor="var(--color-neuron-neutral)" stopOpacity="0" />
              </radialGradient>

              <radialGradient id={`${svgPrefix}-safe`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="var(--color-safe)" stopOpacity="0.72" />
                <stop offset="48%" stopColor="var(--color-safe)" stopOpacity="0.22" />
                <stop offset="100%" stopColor="var(--color-safe)" stopOpacity="0" />
              </radialGradient>

              <radialGradient id={`${svgPrefix}-risk`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="var(--color-risk)" stopOpacity="0.82" />
                <stop offset="48%" stopColor="var(--color-risk)" stopOpacity="0.26" />
                <stop offset="100%" stopColor="var(--color-risk)" stopOpacity="0" />
              </radialGradient>

              <radialGradient id={`${svgPrefix}-soon`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="var(--color-soon)" stopOpacity="0.72" />
                <stop offset="48%" stopColor="var(--color-soon)" stopOpacity="0.22" />
                <stop offset="100%" stopColor="var(--color-soon)" stopOpacity="0" />
              </radialGradient>

              <radialGradient id={`${svgPrefix}-saffron`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="var(--color-logo-grad-0)" stopOpacity="0.82" />
                <stop offset="48%" stopColor="var(--color-logo-grad-0)" stopOpacity="0.26" />
                <stop offset="100%" stopColor="var(--color-logo-grad-0)" stopOpacity="0" />
              </radialGradient>
            </defs>

            <g className="bm-viewport">
              <g className="bm-links-layer" />
              <g className="bm-rescue-layer" />
              <g className="bm-particles-layer" />
              <g className="bm-nodes-layer" />
            </g>
          </svg>
        )}

        {/* Corner Glass Inspector Panel: Bottom-left on desktop, compact bottom overlay on mobile */}
        {inspectNode && (
          <div
            role="status"
            className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 z-20 rounded-[var(--radius-card)] border border-[var(--color-neural-glass-border)] bg-[var(--color-neural-glass-bg)] p-3 backdrop-blur-md md:bottom-3 md:left-3 md:right-auto md:w-[276px]"
          >
            {inspectNode.kind === 'item' && inspectNode.evaluated && (
              <div className="space-y-1.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold leading-snug text-[var(--color-text)] truncate">
                    {inspectNode.evaluated.displayTitle}
                  </p>
                  <span className="font-num font-semibold text-[var(--color-text)] whitespace-nowrap shrink-0">
                    {formatINR(
                      inspectNode.amount ?? inspectNode.evaluated.item.amount
                    )}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[var(--color-muted)]">
                    {s.familyMapTooltip.dueDate}
                  </span>
                  <span className="font-num text-[var(--color-text)]">
                    {formatShortDate(inspectNode.evaluated.item.date, language)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[var(--color-muted)]">
                    {inspectNode.evaluated.item.category === 'Income'
                      ? s.familyMapTooltip.creditedTo
                      : s.familyMapTooltip.paidFrom}
                  </span>
                  <span className="truncate text-right text-[var(--color-text)]">
                    {(() => {
                      const acc = inspectNode.evaluated.item.accountId
                        ? accounts.find(
                            (a) => a.id === inspectNode.evaluated?.item.accountId
                          )
                        : undefined;
                      return acc
                        ? `${getAccountLabel(acc, members, language)} ${s.maskedPrefix}${acc.last4}`
                        : s.familyMapTooltip.unassigned;
                    })()}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[var(--color-neural-glass-border)] pt-1.5 text-[11px]">
                  <span className="text-[var(--color-muted)]">
                    {s.familyMapTooltip.status}
                  </span>
                  <span
                    className={`font-semibold ${
                      inspectNode.evaluated.item.category === 'Income'
                        ? 'text-[var(--color-safe)]'
                        : inspectNode.evaluated.status === 'at_risk'
                        ? 'text-[var(--color-risk)]'
                        : inspectNode.tone === 'soon'
                        ? 'text-[var(--color-soon)]'
                        : 'text-[var(--color-text)]'
                    }`}
                  >
                    {inspectNode.evaluated.riskDetail
                      ? s.formatRiskDetail(inspectNode.evaluated.riskDetail)
                      : s.statuses[inspectNode.evaluated.status]}
                  </span>
                </div>
              </div>
            )}

            {inspectNode.kind === 'account' && inspectNode.account && (
              <div className="space-y-1.5 text-xs">
                {(() => {
                  const acc = inspectNode.account;
                  const accSum = summary.accountSummaries[acc.id];
                  const daySnap = activeDaySnapshot?.accounts[acc.id];
                  const isRescuedNow = Boolean(
                    daySnap?.isRescued && (rescueSignalSettled || dayOffset > 0)
                  );
                  const shownBal = isRescuedNow
                    ? daySnap?.postRescueBalance ?? acc.balance
                    : daySnap?.balance ?? acc.balance;
                  const covPct = Math.round(
                    (isRescuedNow
                      ? daySnap?.postRescueCoverageRatio ?? 1
                      : daySnap?.coverageRatio ?? 1) * 100
                  );

                  return (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold leading-snug text-[var(--color-text)] truncate">
                          {getAccountLabel(acc, members, language)}{' '}
                          <span className="font-num font-normal text-[var(--color-muted)]">
                            {s.maskedPrefix}
                            {acc.last4}
                          </span>
                        </p>
                        <span
                          className={`font-num font-semibold whitespace-nowrap shrink-0 ${
                            shownBal < 0
                              ? 'text-[var(--color-risk)]'
                              : isRescuedNow
                              ? 'text-[var(--color-safe)]'
                              : 'text-[var(--color-text)]'
                          }`}
                        >
                          {formatINR(shownBal)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-[var(--color-muted)]">
                          {s.familyMapTooltip.lowest30d}
                        </span>
                        <span
                          className={`font-num font-medium ${
                            accSum && accSum.lowestBalance30d < 0
                              ? 'text-[var(--color-risk)]'
                              : 'text-[var(--color-text)]'
                          }`}
                        >
                          {formatINR(accSum ? accSum.lowestBalance30d : acc.balance)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-[var(--color-neural-glass-border)] pt-1.5 text-[11px]">
                        <span className="font-num text-[var(--color-muted)]">
                          {s.familyMapTooltip.covers30dPct(covPct)}
                        </span>
                        <span
                          className={`font-semibold ${
                            isRescuedNow
                              ? 'text-[var(--color-safe)]'
                              : shownBal < 0
                              ? 'text-[var(--color-risk)]'
                              : 'text-[var(--color-text)]'
                          }`}
                        >
                          {isRescuedNow
                            ? s.familyMapTooltip.rescued
                            : shownBal < 0
                            ? s.familyMapTooltip.short30d
                            : s.familyMapTooltip.covered30d}
                        </span>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            {inspectNode.kind === 'person' && inspectNode.member && (
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-[var(--color-text)]">
                    {inspectNode.member.name}
                  </p>
                  <span className="text-[11px] text-[var(--color-muted)]">
                    {s.relations[inspectNode.member.relationKey]}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-[var(--color-neural-glass-border)] pt-1.5 text-[11px] text-[var(--color-muted)]">
                  <span>
                    {s.familyMapTooltip.accountsCount(
                      accounts.filter((a) => a.holderId === inspectNode.member?.id)
                        .length
                    )}
                  </span>
                  <span>
                    {s.familyMapTooltip.itemsCount(
                      evaluatedItems.filter(
                        (ev) =>
                          ev.status !== 'paid' &&
                          ev.item.ownerMemberId === inspectNode.member?.id
                      ).length
                    )}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Signature 30-day Time Scrubber directly under the map */}
      {!isHero && timeline.length > 0 && (
        <div className="mt-3 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={
                isPlaying
                  ? s.familyMapScrubber.pauseAria
                  : s.familyMapScrubber.playAria
              }
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-full)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] transition-colors hover:border-[var(--color-logo-grad-0)] hover:text-[var(--color-logo-grad-0)] cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5 translate-x-[0.5px]" aria-hidden="true" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <div className="relative flex items-center">
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={dayOffset}
                  aria-label={s.familyMapScrubber.ariaLabel}
                  onChange={(e) => handleScrubChange(Number(e.target.value))}
                  className="neural-scrubber relative z-10 w-full"
                />

                {/* Subtle tick marks along the slider track for rescue days */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-[6px] top-1/2 -translate-y-1/2"
                >
                  {rescueDayIndices.map((idx) => (
                    <span
                      key={idx}
                      style={{ left: `${(idx / 30) * 100}%` }}
                      className="absolute top-1/2 h-2 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-[var(--radius-full)] bg-[var(--color-safe)] opacity-80"
                    />
                  ))}
                </div>
              </div>

              <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[var(--color-muted)] whitespace-nowrap">
                  {s.familyMapScrubber.todayLabel}
                </span>

                <span
                  className={`font-num truncate text-center font-medium ${
                    activeRescues.length > 0
                      ? 'text-[var(--color-safe)]'
                      : activeDaySnapshot?.shortAccountIds.length
                      ? 'text-[var(--color-risk)]'
                      : 'text-[var(--color-text)]'
                  }`}
                >
                  {activeDaySnapshot
                    ? `${s.familyMapScrubber.dayOffsetTag(
                        dayOffset,
                        formatShortDate(activeDaySnapshot.dateISO, language)
                      )}${
                        activeRescues.length > 0 ||
                        (activeDaySnapshot.shortAccountIds.length > 0 && dayOffset > 0)
                          ? ` ${s.metaSeparator} ${scrubberEventLine}`
                          : ''
                      }`
                    : ''}
                </span>

                <span className="font-num text-[var(--color-muted)] whitespace-nowrap">
                  {s.familyMapScrubber.plus30Label}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quiet semantic legend below the scrubber */}
      {!isHero && <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px] text-[var(--color-muted)]">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2 w-2 rounded-[var(--radius-full)] bg-[var(--color-safe)]" />
            <span>{s.familyMapLegend.income}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2 w-2 rounded-[var(--radius-full)] bg-[var(--color-risk)]" />
            <span>{s.familyMapLegend.atRisk}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2 w-2 rounded-[var(--radius-full)] bg-[var(--color-soon)]" />
            <span>{s.familyMapLegend.dueSoon}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2 w-2 rounded-[var(--radius-full)] bg-[var(--color-neuron-neutral)] opacity-85" />
            <span>{s.familyMapLegend.due}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-[2px] w-3.5 rounded-[var(--radius-full)] bg-[var(--color-safe)]" />
            <span>{s.familyMapLegend.suggestedMove}</span>
          </span>
          <span className="mx-1 hidden h-3 w-px bg-[var(--color-border)] sm:inline-block" />
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="flex h-3.5 w-3.5 items-center justify-center rounded-[var(--radius-full)] border border-[var(--color-neuron-neutral)] text-[7px] leading-none">A</span>
            <span>{s.familyMapLegend.person}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-3 w-3 rounded-[var(--radius-full)] border-[1.5px] border-[var(--color-neuron-neutral)] p-[2px]"><span className="block h-full w-full rounded-[var(--radius-full)] bg-[var(--color-neuron-neutral)] opacity-40" /></span>
            <span>{s.familyMapLegend.account}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-1.5 w-1.5 rounded-[var(--radius-full)] bg-[var(--color-neuron-neutral)]" />
            <span>{s.familyMapLegend.item}</span>
          </span>
        </div>

        <span className="hidden sm:inline text-[11px] text-[var(--color-muted)]">
          {s.familyMapHint}
        </span>
      </div>}
    </section>
  );
}
