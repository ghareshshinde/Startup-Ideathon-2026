import * as d3 from 'd3';
import {
  STRINGS,
  formatINR,
  getAccountLabel,
} from '../config/strings';
import type {
  CashflowSummary,
  EvaluatedMoneyItem,
  FamilyAccount,
  FamilyMember,
  Language,
} from '../types/money';

export type GraphNodeKind = 'person' | 'account' | 'item';
export type ItemFlowTone = 'risk' | 'soon' | 'later' | 'income';
export type GraphLinkKind = 'holds' | 'owns' | 'flow';

export interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  kind: GraphNodeKind;
  rawId: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  homeX: number;
  homeY: number;
  fx?: number | null;
  fy?: number | null;
  radius: number;
  collideRadius: number;
  degree: number;
  label: string;
  sublabel?: string;
  initials?: string;
  bankCode?: string;
  isShort?: boolean;
  coverageRatio?: number;
  tone?: ItemFlowTone;
  daysFromToday?: number;
  ownerMemberId?: string;
  holderId?: string;
  accountId?: string | null;
  isAtRisk: boolean;
  amount?: number;
  member?: FamilyMember;
  account?: FamilyAccount;
  evaluated?: EvaluatedMoneyItem;
}

export interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  id: string;
  kind: GraphLinkKind;
  source: string | GraphNode;
  target: string | GraphNode;
  sourceId: string;
  targetId: string;
  amount: number;
  strokeWidth: number;
  curveSign: number;
  tone?: ItemFlowTone;
  isAtRisk: boolean;
}

export interface ComputedFamilyGraph {
  nodes: GraphNode[];
  links: GraphLink[];
  bestSeed: number;
  crossings: number;
}

const SEEDS = [17, 31, 53, 79, 107, 149] as const;

export function getItemFlowAmount(ev: EvaluatedMoneyItem): number {
  const { item } = ev;
  if (item.category === 'Insurance' && item.premium !== undefined) return item.premium;
  if (item.category === 'Investment' && item.currentValue !== undefined) return item.currentValue;
  if (item.category === 'Liability' && item.outstanding !== undefined) return item.outstanding;
  return item.amount;
}

export function getItemTone(ev: EvaluatedMoneyItem): ItemFlowTone {
  if (ev.item.category === 'Income') return 'income';
  if (ev.status === 'at_risk') return 'risk';
  if (ev.daysFromToday >= 0 && ev.daysFromToday <= 7) return 'soon';
  return 'later';
}

function getShortItemLabel(ev: EvaluatedMoneyItem, lang: Language): string {
  const raw =
    lang === 'hi'
      ? ev.item.shortTitleHi || ev.item.name
      : ev.item.shortTitleEn || ev.item.name;
  const trimmed = raw.trim();
  const capitalized =
    lang === 'en' && trimmed.length > 0
      ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
      : trimmed;
  return capitalized.length > 18 ? `${capitalized.slice(0, 17)}…` : capitalized;
}

/**
 * Assigns organic constellation anchors:
 * - People form a gentle luminous upper arc above their connected accounts
 * - Accounts float in a staggered middle belt with transfer pairs placed close
 * - Items radiate softly outward toward the perimeter around their account/owner
 */
function assignOrganicNeuralTargets(
  nodes: GraphNode[],
  evaluatedItems: EvaluatedMoneyItem[]
): void {
  const accountNodes = nodes.filter((n) => n.kind === 'account');
  const personNodes = nodes.filter((n) => n.kind === 'person');
  const itemNodes = nodes.filter((n) => n.kind === 'item');

  // 1. Order accounts so transfer donor/recipient pairs sit adjacent
  const pairNeighbors = new Map<string, Set<string>>();
  for (const acc of accountNodes) pairNeighbors.set(acc.rawId, new Set());
  for (const ev of evaluatedItems) {
    const tr = ev.transferSuggestion;
    if (tr && pairNeighbors.has(tr.fromAccountId) && pairNeighbors.has(tr.toAccountId)) {
      pairNeighbors.get(tr.fromAccountId)!.add(tr.toAccountId);
      pairNeighbors.get(tr.toAccountId)!.add(tr.fromAccountId);
    }
  }

  const orderedAccountIds: string[] = [];
  const visitedAcc = new Set<string>();
  const sortedByDegree = [...accountNodes].sort((a, b) => {
    const degDiff =
      (pairNeighbors.get(a.rawId)?.size ?? 0) -
      (pairNeighbors.get(b.rawId)?.size ?? 0);
    if (degDiff !== 0) return degDiff;
    return b.degree - a.degree;
  });

  for (const start of sortedByDegree) {
    if (visitedAcc.has(start.rawId)) continue;
    let curr: string | undefined = start.rawId;
    while (curr && !visitedAcc.has(curr)) {
      visitedAcc.add(curr);
      orderedAccountIds.push(curr);
      const next: string | undefined = Array.from(pairNeighbors.get(curr) ?? []).find(
        (id) => !visitedAcc.has(id)
      );
      curr = next;
    }
  }

  const accStep = accountNodes.length > 1 ? 148 : 0;
  const accHalfSpan = ((orderedAccountIds.length - 1) * accStep) / 2;
  const accountPosByRawId = new Map<string, { x: number; y: number }>();

  orderedAccountIds.forEach((rawId, idx) => {
    const x = idx * accStep - accHalfSpan;
    // Gentle organic vertical wave so accounts feel suspended in a neural cluster
    const waveY = (idx % 2 === 0 ? -16 : 18) + (idx === 1 || idx === 2 ? -6 : 6);
    accountPosByRawId.set(rawId, { x, y: waveY });
    const node = accountNodes.find((a) => a.rawId === rawId);
    if (node) {
      node.targetX = x;
      node.targetY = waveY;
    }
  });

  // 2. People loosely arched across the upper zone above their held accounts
  const personAffinity = personNodes.map((p, origIdx) => {
    let sum = 0;
    let weight = 0;

    for (const acc of accountNodes) {
      if (acc.holderId === p.rawId) {
        const pos = accountPosByRawId.get(acc.rawId);
        if (pos) {
          sum += pos.x * 2.2;
          weight += 2.2;
        }
      }
    }
    for (const it of itemNodes) {
      if (it.ownerMemberId === p.rawId && it.accountId) {
        const pos = accountPosByRawId.get(it.accountId);
        if (pos) {
          sum += pos.x;
          weight += 1;
        }
      }
    }

    const idealX = weight > 0 ? sum / weight : 0;
    return {
      node: p,
      idealX,
      hasOwnAccount: accountNodes.some((a) => a.holderId === p.rawId),
      origIdx,
    };
  });

  personAffinity.sort((a, b) => {
    if (Math.abs(a.idealX - b.idealX) > 1) return a.idealX - b.idealX;
    if (a.hasOwnAccount !== b.hasOwnAccount) return a.hasOwnAccount ? -1 : 1;
    return a.origIdx - b.origIdx;
  });

  const personStep = personNodes.length > 1 ? 118 : 0;
  const personHalfSpan = ((personAffinity.length - 1) * personStep) / 2;
  const personXByRawId = new Map<string, number>();
  const personMid = (personAffinity.length - 1) / 2;

  personAffinity.forEach((entry, idx) => {
    const slotX = idx * personStep - personHalfSpan;
    const targetX = Math.round(slotX * 0.7 + entry.idealX * 0.3);
    // Arch slightly higher in the middle and softer toward outer shoulders
    const normDist = personMid > 0 ? (idx - personMid) / personMid : 0;
    const targetY = Math.round(-146 + normDist * normDist * 30);
    entry.node.targetX = targetX;
    entry.node.targetY = targetY;
    personXByRawId.set(entry.node.rawId, targetX);
  });

  // 3. Items fan organically outward toward the outer edges around their account
  const itemsByAnchor = new Map<string, GraphNode[]>();
  for (const it of itemNodes) {
    const key = it.accountId ?? `owner:${it.ownerMemberId ?? 'none'}`;
    const bucket = itemsByAnchor.get(key) ?? [];
    bucket.push(it);
    itemsByAnchor.set(key, bucket);
  }

  for (const [anchorKey, group] of itemsByAnchor.entries()) {
    const accPos = !anchorKey.startsWith('owner:')
      ? accountPosByRawId.get(anchorKey)
      : undefined;
    const fallbackX =
      anchorKey.startsWith('owner:')
        ? personXByRawId.get(anchorKey.slice(6)) ?? 0
        : 0;
    const cx = accPos ? accPos.x : fallbackX;
    const cy = accPos ? accPos.y : 20;

    // Sort items within each account cluster deterministically (at-risk & income well-spaced)
    group.sort((a, b) => (a.rawId < b.rawId ? -1 : 1));

    // Fan items along an outward arc oriented away from graph center
    const count = group.length;
    const sideBias = Math.max(-0.55, Math.min(0.55, cx / 280));
    const baseAngle = Math.PI / 2 - sideBias * 0.78;
    const spread = Math.min(1.65, Math.max(0.55, (count - 1) * 0.42));

    group.forEach((node, idx) => {
      const frac = count === 1 ? 0 : idx / (count - 1) - 0.5;
      const angle = baseAngle + frac * spread;
      const radialDist = 114 + (idx % 2) * 26 + (node.isAtRisk ? 8 : 0);
      node.targetX = Math.round(cx + Math.cos(angle) * radialDist);
      node.targetY = Math.round(cy + Math.sin(angle) * radialDist);
    });
  }
}

export function buildFamilyGraphData(
  members: FamilyMember[],
  accounts: FamilyAccount[],
  evaluatedItems: EvaluatedMoneyItem[],
  summary: CashflowSummary,
  language: Language
): { nodes: GraphNode[]; links: GraphLink[] } {
  const s = STRINGS[language];
  const activeItems = evaluatedItems.filter((ev) => ev.status !== 'paid');

  const amounts = activeItems.map((ev) => Math.max(1, getItemFlowAmount(ev)));
  const minAmt = amounts.length > 0 ? Math.min(...amounts) : 1000;
  const maxAmt = amounts.length > 0 ? Math.max(...amounts) : 200000;
  const safeMax = maxAmt === minAmt ? minAmt * 2 : maxAmt;

  // Sized smoothly by amount using d3.scaleSqrt — small glowing points for items
  const itemRadiusScale = d3
    .scaleSqrt()
    .domain([minAmt, safeMax])
    .range([5.0, 11.0])
    .clamp(true);

  const accountAmounts = accounts.map((a) => Math.max(1000, a.balance));
  const accMin = accountAmounts.length > 0 ? Math.min(...accountAmounts) : 1000;
  const accMax = accountAmounts.length > 0 ? Math.max(...accountAmounts) : 50000;
  const accRadiusScale = d3
    .scaleSqrt()
    .domain([accMin, accMax === accMin ? accMin * 2 : accMax])
    .range([15.5, 19.5])
    .clamp(true);

  const nodes: GraphNode[] = [];
  const links: GraphLink[] = [];

  // Track which members & accounts are involved in any at-risk item
  const atRiskMemberIds = new Set<string>();
  const atRiskAccountIds = new Set<string>();
  for (const ev of activeItems) {
    if (ev.status === 'at_risk') {
      atRiskMemberIds.add(ev.item.ownerMemberId);
      if (ev.item.accountId) {
        atRiskAccountIds.add(ev.item.accountId);
        const acc = accounts.find((a) => a.id === ev.item.accountId);
        if (acc) atRiskMemberIds.add(acc.holderId);
      }
      if (ev.transferSuggestion) {
        atRiskAccountIds.add(ev.transferSuggestion.fromAccountId);
        atRiskAccountIds.add(ev.transferSuggestion.toAccountId);
      }
    }
  }
  for (const acc of accounts) {
    const accSum = summary.accountSummaries[acc.id];
    if (accSum && accSum.shortfallAmount > 0) {
      atRiskAccountIds.add(acc.id);
      atRiskMemberIds.add(acc.holderId);
    }
  }

  // 1. Person hubs (brighter circular hubs with faint halo & initials)
  for (const m of members) {
    nodes.push({
      id: `person:${m.id}`,
      kind: 'person',
      rawId: m.id,
      x: 0,
      y: -140,
      targetX: 0,
      targetY: -140,
      homeX: 0,
      homeY: -140,
      radius: 15,
      collideRadius: 42,
      degree: 0,
      label: m.name,
      initials: m.initials,
      ownerMemberId: m.id,
      isAtRisk: atRiskMemberIds.has(m.id),
      member: m,
    });
  }

  // 2. Account neurons (medium circular nodes with thin 30-day coverage ring arc)
  const day0Accounts = summary.dailyTimeline[0]?.accounts ?? {};
  for (const acc of accounts) {
    const accSum = summary.accountSummaries[acc.id];
    const day0Acc = day0Accounts[acc.id];
    const isShort = Boolean(accSum && accSum.shortfallAmount > 0);
    const displayName = getAccountLabel(acc, members, language);
    const r = Math.round(accRadiusScale(Math.max(1000, acc.balance)) * 10) / 10;

    nodes.push({
      id: `account:${acc.id}`,
      kind: 'account',
      rawId: acc.id,
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0,
      homeX: 0,
      homeY: 0,
      radius: r,
      collideRadius: 56,
      degree: 0,
      label: displayName,
      sublabel: `${s.maskedPrefix}${acc.last4} · ${formatINR(acc.balance)}`,
      bankCode: acc.bank.slice(0, 5),
      isShort,
      coverageRatio: day0Acc ? day0Acc.coverageRatio : 1,
      holderId: acc.holderId,
      accountId: acc.id,
      isAtRisk: isShort || atRiskAccountIds.has(acc.id),
      amount: acc.balance,
      account: acc,
    });

    links.push({
      id: `holds:${acc.holderId}->${acc.id}`,
      kind: 'holds',
      source: `person:${acc.holderId}`,
      target: `account:${acc.id}`,
      sourceId: `person:${acc.holderId}`,
      targetId: `account:${acc.id}`,
      amount: acc.balance,
      strokeWidth: 0.75,
      curveSign: 1,
      isAtRisk: isShort,
    });
  }

  // 3. Item neurons (small glowing points radiating to the outer edges)
  activeItems.forEach((ev, idx) => {
    const amt = getItemFlowAmount(ev);
    const r = Math.round(itemRadiusScale(Math.max(1, amt)) * 10) / 10;
    const tone = getItemTone(ev);
    const isIncome = ev.item.category === 'Income';
    const itemNodeId = `item:${ev.item.id}`;

    nodes.push({
      id: itemNodeId,
      kind: 'item',
      rawId: ev.item.id,
      x: 0,
      y: 130,
      targetX: 0,
      targetY: 130,
      homeX: 0,
      homeY: 130,
      radius: r,
      collideRadius: r + 26,
      degree: 0,
      label: getShortItemLabel(ev, language),
      sublabel: formatINR(amt),
      tone,
      daysFromToday: ev.daysFromToday,
      ownerMemberId: ev.item.ownerMemberId,
      accountId: ev.item.accountId,
      isAtRisk: ev.status === 'at_risk',
      amount: amt,
      evaluated: ev,
    });

    const ownerNodeId = `person:${ev.item.ownerMemberId}`;
    if (members.some((m) => m.id === ev.item.ownerMemberId)) {
      links.push({
        id: `owns:${ev.item.ownerMemberId}->${ev.item.id}`,
        kind: 'owns',
        source: ownerNodeId,
        target: itemNodeId,
        sourceId: ownerNodeId,
        targetId: itemNodeId,
        amount: amt,
        strokeWidth: 0.75,
        curveSign: idx % 2 === 0 ? 1 : -1,
        isAtRisk: ev.status === 'at_risk',
      });
    }

    if (ev.item.accountId && accounts.some((a) => a.id === ev.item.accountId)) {
      const accNodeId = `account:${ev.item.accountId}`;
      const sourceId = isIncome ? itemNodeId : accNodeId;
      const targetId = isIncome ? accNodeId : itemNodeId;
      links.push({
        id: `flow:${sourceId}->${targetId}`,
        kind: 'flow',
        source: sourceId,
        target: targetId,
        sourceId,
        targetId,
        amount: amt,
        strokeWidth: 0.75,
        curveSign: isIncome ? -1 : 1,
        tone,
        isAtRisk: ev.status === 'at_risk',
      });
    }
  });

  const deg = new Map<string, number>();
  for (const l of links) {
    deg.set(l.sourceId, (deg.get(l.sourceId) ?? 0) + 1);
    deg.set(l.targetId, (deg.get(l.targetId) ?? 0) + 1);
  }
  for (const n of nodes) {
    n.degree = deg.get(n.id) ?? 0;
  }

  assignOrganicNeuralTargets(nodes, activeItems);

  return { nodes, links };
}

function orientation(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number
): number {
  const val = (by - ay) * (cx - bx) - (bx - ax) * (cy - by);
  if (Math.abs(val) < 1e-6) return 0;
  return val > 0 ? 1 : 2;
}

function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): boolean {
  const o1 = orientation(ax, ay, bx, by, cx, cy);
  const o2 = orientation(ax, ay, bx, by, dx, dy);
  const o3 = orientation(cx, cy, dx, dy, ax, ay);
  const o4 = orientation(cx, cy, dx, dy, bx, by);
  return o1 !== o2 && o3 !== o4 && o1 !== 0 && o2 !== 0 && o3 !== 0 && o4 !== 0;
}

function countLinkCrossings(
  nodesById: Map<string, GraphNode>,
  links: GraphLink[]
): { crossings: number; totalLength: number } {
  let crossings = 0;
  let totalLength = 0;

  const segs: Array<{
    s: string;
    t: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }> = [];

  for (const l of links) {
    const a = nodesById.get(l.sourceId);
    const b = nodesById.get(l.targetId);
    if (!a || !b) continue;
    totalLength += Math.hypot(b.x - a.x, b.y - a.y);
    segs.push({
      s: l.sourceId,
      t: l.targetId,
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
    });
  }

  for (let i = 0; i < segs.length; i += 1) {
    const p = segs[i];
    for (let j = i + 1; j < segs.length; j += 1) {
      const q = segs[j];
      if (p.s === q.s || p.s === q.t || p.t === q.s || p.t === q.t) continue;
      if (segmentsIntersect(p.x1, p.y1, p.x2, p.y2, q.x1, q.y1, q.x2, q.y2)) {
        crossings += 1;
      }
    }
  }

  return { crossings, totalLength };
}

function configureOrganicForces(
  sim: d3.Simulation<GraphNode, GraphLink>,
  links: GraphLink[],
  useHomeAnchor = false
): d3.Simulation<GraphNode, GraphLink> {
  return sim
    .force(
      'link',
      d3
        .forceLink<GraphNode, GraphLink>(links)
        .id((d) => d.id)
        .distance((l) => {
          if (l.kind === 'holds') return 118;
          if (l.kind === 'flow') return 116;
          return 235;
        })
        .strength((l) => {
          if (l.kind === 'holds') return 0.28;
          if (l.kind === 'flow') return 0.26;
          return 0.04;
        })
    )
    .force(
      'charge',
      d3
        .forceManyBody<GraphNode>()
        .strength((d) => {
          if (d.kind === 'account') return -260;
          if (d.kind === 'person') return -190;
          return -150;
        })
        .distanceMax(360)
    )
    .force(
      'collide',
      d3
        .forceCollide<GraphNode>()
        .radius((d) => d.collideRadius)
        .strength(0.92)
        .iterations(3)
    )
    .force(
      'x',
      d3
        .forceX<GraphNode>((d) => (useHomeAnchor ? d.homeX : d.targetX))
        .strength(useHomeAnchor ? 0.34 : 0.42)
    )
    .force(
      'y',
      d3
        .forceY<GraphNode>((d) => (useHomeAnchor ? d.homeY : d.targetY))
        .strength(useHomeAnchor ? 0.34 : 0.56)
    );
}

/**
 * Runs 6 seeded deterministic force simulations using d3.randomLcg,
 * ticks each to completion before first paint, and picks the fewest crossings.
 */
export function computeDeterministicLayout(
  baseNodes: GraphNode[],
  baseLinks: GraphLink[]
): ComputedFamilyGraph {
  if (baseNodes.length === 0) {
    return { nodes: [], links: [], bestSeed: SEEDS[0], crossings: 0 };
  }

  let bestNodes: GraphNode[] = [];
  let bestLinks: GraphLink[] = [];
  let bestSeed: number = SEEDS[0];
  let bestCrossings = Number.POSITIVE_INFINITY;
  let bestLength = Number.POSITIVE_INFINITY;

  for (const seed of SEEDS) {
    const rand = d3.randomLcg(seed);

    const trialNodes: GraphNode[] = baseNodes.map((n) => ({
      ...n,
      x: n.targetX + (rand() - 0.5) * 46,
      y: n.targetY + (rand() - 0.5) * 28,
      homeX: n.targetX,
      homeY: n.targetY,
      vx: 0,
      vy: 0,
      fx: null,
      fy: null,
    }));

    const trialLinks: GraphLink[] = baseLinks.map((l) => ({
      ...l,
      source: l.sourceId,
      target: l.targetId,
    }));

    const sim = configureOrganicForces(
      d3.forceSimulation<GraphNode>(trialNodes),
      trialLinks,
      false
    ).stop();

    for (let tick = 0; tick < 280; tick += 1) {
      sim.tick();
    }

    const byId = new Map<string, GraphNode>(trialNodes.map((n) => [n.id, n]));
    const { crossings, totalLength } = countLinkCrossings(byId, trialLinks);

    const isBetter =
      crossings < bestCrossings ||
      (crossings === bestCrossings && totalLength < bestLength);

    if (isBetter) {
      bestCrossings = crossings;
      bestLength = totalLength;
      bestSeed = seed;
      bestNodes = trialNodes;
      bestLinks = trialLinks;
    }
  }

  // Record each node's settled organic position as its spring-back home
  for (const n of bestNodes) {
    n.homeX = n.x;
    n.homeY = n.y;
  }

  return {
    nodes: bestNodes,
    links: bestLinks,
    bestSeed,
    crossings: bestCrossings,
  };
}

/**
 * Elastic spring simulation: gently pulls dragged neurons back to their organic
 * home coordinates when released without jarring snaps.
 */
export function createElasticSpringSimulation(
  nodes: GraphNode[],
  links: GraphLink[]
): d3.Simulation<GraphNode, GraphLink> {
  return configureOrganicForces(
    d3.forceSimulation<GraphNode>(nodes),
    links,
    true
  )
    .velocityDecay(0.32)
    .alphaDecay(0.045)
    .stop();
}
