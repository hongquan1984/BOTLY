import type { Locale } from '@/localization';
import {
  WORLD_MAP_ANCHOR_TITLES,
  WORLD_NODE_LABELS,
  pickLocale,
} from '@/localization/worldAndScreens';

export type NormalizedPoint = { x: number; y: number };

export function getAnchorTitle(anchorId: string, locale: Locale, fallback = ''): string {
  const entry = WORLD_MAP_ANCHOR_TITLES[anchorId];
  return entry ? pickLocale(locale, entry) : fallback;
}

export function getNodeLabel(nodeId: string, locale: Locale, fallback = ''): string {
  const entry = WORLD_NODE_LABELS[nodeId];
  return entry ? pickLocale(locale, entry) : fallback;
}

export type MapAnchor = NormalizedPoint & {
  id: string;
  title: string;
  tone: string;
  targetPoint: NormalizedPoint;
};

export type MapWaypoint = NormalizedPoint & {
  id: string;
  label: string;
};

// Enlarged Plaza walkable ellipse bounds covering full stone courtyard
export const PLAZA_BOUNDS = {
  centerX: 0.47,
  centerY: 0.77,
  radiusX: 0.39,
  radiusY: 0.12,
};

export function isPointInPlaza(point: NormalizedPoint): boolean {
  const dx = (point.x - PLAZA_BOUNDS.centerX) / PLAZA_BOUNDS.radiusX;
  const dy = (point.y - PLAZA_BOUNDS.centerY) / PLAZA_BOUNDS.radiusY;
  return dx * dx + dy * dy <= 1.0;
}

export function clampToPlaza(point: NormalizedPoint): NormalizedPoint {
  const dx = (point.x - PLAZA_BOUNDS.centerX) / PLAZA_BOUNDS.radiusX;
  const dy = (point.y - PLAZA_BOUNDS.centerY) / PLAZA_BOUNDS.radiusY;
  const dist = Math.hypot(dx, dy);
  if (dist <= 1.0) return point;
  return {
    x: PLAZA_BOUNDS.centerX + (dx / dist) * PLAZA_BOUNDS.radiusX,
    y: PLAZA_BOUNDS.centerY + (dy / dist) * PLAZA_BOUNDS.radiusY,
  };
}

// 6 Landmark anchors
export const anchors: MapAnchor[] = [
  {
    id: 'village',
    title: 'Khu vườn',
    x: 0.16,
    y: 0.56,
    tone: 'gold',
    targetPoint: { x: 0.18, y: 0.64 },
  },
  {
    id: 'quest',
    title: 'Phá án',
    x: 0.70,
    y: 0.54,
    tone: 'violet',
    targetPoint: { x: 0.66, y: 0.67 },
  },
  {
    id: 'knowledge',
    title: 'Thiên Truyện Các',
    x: 0.21,
    y: 0.36,
    tone: 'blue',
    targetPoint: { x: 0.30, y: 0.51 },
  },
  {
    id: 'herbs',
    title: 'Thảo mộc',
    x: 0.31,
    y: 0.22,
    tone: 'green',
    targetPoint: { x: 0.39, y: 0.44 },
  },
  {
    id: 'sound',
    title: 'Âm thanh',
    x: 0.81,
    y: 0.33,
    tone: 'cyan',
    targetPoint: { x: 0.79, y: 0.419 },
  },
  {
    id: 'meditation',
    title: 'Thiền',
    x: 0.824,
    y: 0.08,
    tone: 'rose',
    targetPoint: { x: 0.824, y: 0.141 },
  },
];

export const spine: MapWaypoint[] = [
  { id: 'p1', label: 'P1', x: 0.49, y: 0.77 },
  { id: 'p2', label: 'P2', x: 0.41, y: 0.68 },
  { id: 'p3', label: 'P3', x: 0.43, y: 0.604 },
  { id: 'p4', label: 'P4', x: 0.42, y: 0.562 },
  { id: 'p5', label: 'P5', x: 0.36, y: 0.502 },
  { id: 'p6', label: 'P6', x: 0.41, y: 0.456 },
  { id: 'p7', label: 'P7', x: 0.55, y: 0.433 },
];

export const waypoints: MapWaypoint[] = [...spine];

export const worldMap = {
  start: spine[0],
  stop: spine[spine.length - 1],
  anchors,
  waypoints,
  soundPath: spine,
};

export type NodeType = 'spine' | 'stair' | 'bridge' | 'ramp' | 'landmark';

export type WorldNode = NormalizedPoint & {
  id: string;
  label: string;
  type: NodeType;
  landmarkId?: string;
};

// Complete Navigation Graph Nodes
export const worldNodes: Record<string, WorldNode> = {
  // Main spine: Plaza to Bridge
  p1: { id: 'p1', label: 'P1', x: 0.49, y: 0.77, type: 'spine' },
  p2: { id: 'p2', label: 'P2', x: 0.41, y: 0.68, type: 'spine' },
  p3: { id: 'p3', label: 'P3', x: 0.43, y: 0.604, type: 'spine' },
  p4: { id: 'p4', label: 'P4', x: 0.42, y: 0.562, type: 'spine' },
  p5: { id: 'p5', label: 'P5', x: 0.36, y: 0.502, type: 'spine' },
  p6: { id: 'p6', label: 'P6', x: 0.41, y: 0.456, type: 'spine' },
  p7: { id: 'p7', label: 'P7', x: 0.55, y: 0.433, type: 'spine' },

  // Bridge across lake to Sound Pavilion
  b1: { id: 'b1', label: 'C1', x: 0.70, y: 0.428, type: 'bridge' },
  sound: { id: 'sound', label: 'Đình Âm Thanh', x: 0.79, y: 0.419, type: 'landmark', landmarkId: 'sound' },

  // Mountain Stone Staircase (precisely calibrated S-curve steps from P6/P7 up to Meditation shrine)
  t1: { id: 't1', label: 'T1', x: 0.465, y: 0.418, type: 'stair' }, // Chân ngã ba dốc đá
  t2: { id: 't2', label: 'T2', x: 0.520, y: 0.368, type: 'stair' }, // Bậc thang chân dốc sườn núi
  t3: { id: 't3', label: 'T3', x: 0.600, y: 0.353, type: 'stair' }, // Khúc uốn sườn núi bên đèn lồng
  t4: { id: 't4', label: 'T4', x: 0.584, y: 0.326, type: 'stair' }, // Thang đá dẫn lên đài tròn
  t5: { id: 't5', label: 'T5', x: 0.600, y: 0.290, type: 'stair' }, // Đài đá tròn ngắm cảnh
  t6: { id: 't6', label: 'T6', x: 0.654, y: 0.269, type: 'stair' }, // Chân đại cầu thang đá
  t7: { id: 't7', label: 'T7', x: 0.717, y: 0.236, type: 'stair' }, // Lưng chừng đại cầu thang
  t8: { id: 't8', label: 'T8', x: 0.781, y: 0.197, type: 'stair' }, // Đỉnh đại cầu thang
  t9: { id: 't9', label: 'T9', x: 0.808, y: 0.167, type: 'stair' }, // Sân thềm đền thiền
  meditation: { id: 'meditation', label: 'Điện Thiền Định', x: 0.824, y: 0.141, type: 'landmark', landmarkId: 'meditation' },

  // Knowledge Library / Sky Stories
  knowledge: { id: 'knowledge', label: 'Thiên Truyện Các', x: 0.30, y: 0.51, type: 'landmark', landmarkId: 'knowledge' },

  // Herbs Greenhouse
  herbs: { id: 'herbs', label: 'Vườn Thảo Mộc', x: 0.39, y: 0.44, type: 'landmark', landmarkId: 'herbs' },

  // Village Portal
  v_ramp: { id: 'v_ramp', label: 'Dốc Làng', x: 0.28, y: 0.68, type: 'ramp' },
  village: { id: 'village', label: 'Khu vườn', x: 0.18, y: 0.64, type: 'landmark', landmarkId: 'village' },

  // Detective House (replaces Quest house on island)
  q_ramp: { id: 'q_ramp', label: 'Bậc Phá Án', x: 0.58, y: 0.73, type: 'ramp' },
  quest: { id: 'quest', label: 'Nhà Phá Án', x: 0.66, y: 0.67, type: 'landmark', landmarkId: 'quest' },

  // Celestial Oracle Pavilion Gate (oval glowing portal between Herbs & Meditation stairs)
  oracle: { id: 'oracle', label: 'Cổng Thiên Cơ Các', x: 0.52, y: 0.258, type: 'landmark', landmarkId: 'oracle' },
};

// Graph Edges (bidirectional stone paths)
export const worldEdges: [string, string][] = [
  // Central stone spine
  ['p1', 'p2'],
  ['p2', 'p3'],
  ['p3', 'p4'],
  ['p4', 'p5'],
  ['p5', 'p6'],
  ['p6', 'p7'],

  // Lake bridge to sound pavilion
  ['p7', 'b1'],
  ['b1', 'sound'],

  // Mountain stone staircase
  ['p6', 't1'],
  ['p7', 't1'],
  ['t1', 't2'],
  ['t2', 't3'],
  ['t3', 't4'],
  ['t4', 't5'],
  ['t4', 'oracle'],
  ['t5', 'oracle'],
  ['t5', 't6'],
  ['t6', 't7'],
  ['t7', 't8'],
  ['t8', 't9'],
  ['t9', 'meditation'],

  // Knowledge connects directly to P5
  ['p5', 'knowledge'],

  // Herbs connects directly to P6
  ['p6', 'herbs'],

  // Village portal connects to P2 and P1
  ['village', 'v_ramp'],
  ['v_ramp', 'p1'],
  ['v_ramp', 'p2'],

  // Quest house connects to P1 and P2
  ['quest', 'q_ramp'],
  ['q_ramp', 'p1'],
  ['q_ramp', 'p2'],
];

// Precompute adjacency map with Euclidean pixel weights
const adjacencyMap: Record<string, { to: string; weight: number }[]> = {};
for (const k of Object.keys(worldNodes)) adjacencyMap[k] = [];
for (const [u, v] of worldEdges) {
  const nodeU = worldNodes[u];
  const nodeV = worldNodes[v];
  if (nodeU && nodeV) {
    const weight = Math.hypot((nodeU.x - nodeV.x) * 768, (nodeU.y - nodeV.y) * 1365);
    adjacencyMap[u].push({ to: v, weight });
    adjacencyMap[v].push({ to: u, weight });
  }
}

// Find closest graph node to any arbitrary normalized point
export function findClosestNode(point: NormalizedPoint): string {
  let bestId = 'p1';
  let bestDist = Infinity;
  for (const [id, node] of Object.entries(worldNodes)) {
    const dist = Math.hypot((node.x - point.x) * 768, (node.y - point.y) * 1365);
    if (dist < bestDist) {
      bestDist = dist;
      bestId = id;
    }
  }
  return bestId;
}

// Dijkstra Shortest Path Engine
export function findPath(startId: string, targetId: string): string[] {
  if (startId === targetId) return [startId];
  if (!worldNodes[startId] || !worldNodes[targetId]) return [startId, targetId];

  const distances: Record<string, number> = {};
  const previous: Record<string, string | null> = {};
  const visited = new Set<string>();

  for (const id of Object.keys(worldNodes)) {
    distances[id] = Infinity;
    previous[id] = null;
  }
  distances[startId] = 0;

  while (visited.size < Object.keys(worldNodes).length) {
    let currentId: string | null = null;
    let shortest = Infinity;
    for (const [id, d] of Object.entries(distances)) {
      if (!visited.has(id) && d < shortest) {
        shortest = d;
        currentId = id;
      }
    }

    if (currentId === null || shortest === Infinity) break;
    if (currentId === targetId) break;

    visited.add(currentId);

    const neighbors = adjacencyMap[currentId] || [];
    for (const { to, weight } of neighbors) {
      if (!visited.has(to)) {
        const alt = distances[currentId] + weight;
        if (alt < distances[to]) {
          distances[to] = alt;
          previous[to] = currentId;
        }
      }
    }
  }

  const path: string[] = [];
  let curr: string | null = targetId;
  while (curr !== null) {
    path.unshift(curr);
    curr = previous[curr];
  }

  return path.length > 0 && path[0] === startId ? path : [startId, targetId];
}

export function getRouteTo(
  fromId: string,
  targetId: string,
  currentPosition?: NormalizedPoint,
  customTargetPoint?: NormalizedPoint
): NormalizedPoint[] {
  let startNodeId = fromId;
  if (!worldNodes[startNodeId] && currentPosition) {
    startNodeId = findClosestNode(currentPosition);
  }

  let endNodeId = targetId;
  if (!worldNodes[endNodeId]) {
    if (targetId === 'plaza') {
      endNodeId = 'p1';
    } else if (customTargetPoint) {
      endNodeId = findClosestNode(customTargetPoint);
    } else {
      endNodeId = 'p1';
    }
  }

  const nodeIds = findPath(startNodeId, endNodeId);
  const route: NormalizedPoint[] = [];

  if (currentPosition) {
    const firstNode = worldNodes[nodeIds[0]];
    const distToFirst = Math.hypot(
      (firstNode.x - currentPosition.x) * 768,
      (firstNode.y - currentPosition.y) * 1365
    );
    if (distToFirst > 12) {
      route.push(currentPosition);
    }
  }

  for (const id of nodeIds) {
    route.push(worldNodes[id]);
  }

  if (customTargetPoint) {
    const last = route[route.length - 1];
    const distToTarget = Math.hypot(
      (last.x - customTargetPoint.x) * 768,
      (last.y - customTargetPoint.y) * 1365
    );
    if (distToTarget > 8) {
      route.push(customTargetPoint);
    }
  }

  return route;
}
