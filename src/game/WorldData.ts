import { DistrictId, ShopLocation } from './types';

export const WORLD_SIZE = 1100; // -550..550
export const CHUNK_SIZE = 96;
export const SEA_LEVEL = 0;

// Mainland spans roughly x in [-420, 420], z in [-380, 190]
// Hole in the Wall island spans around center (-20, 345), radius ~125m
// Connected by the Solaris Arch Bridge at x = 0, z from 140 to 255
export const ISLAND_CENTER = { x: -18, z: 342 };
export const BRIDGE_X = 0;
export const BRIDGE_Z_START = 118;
export const BRIDGE_Z_END = 248;
export const BRIDGE_HALF_WIDTH = 7.5;

export interface RoadNode {
  id: string;
  x: number;
  z: number;
  surface: 'asphalt' | 'dirt' | 'bridge';
}

export interface RoadEdge {
  from: string;
  to: string;
  width: number;
  surface: 'asphalt' | 'dirt' | 'bridge';
}

// Primary road graph (used both for procedural road rendering & A* waypoint routing)
export const ROAD_NODES: RoadNode[] = [
  // Coastal Promenade / Marina (South edge of mainland)
  { id: 'w_coast', x: -250, z: 85, surface: 'asphalt' },
  { id: 'marina_w', x: -120, z: 95, surface: 'asphalt' },
  { id: 'bridge_n', x: 0, z: 105, surface: 'asphalt' },
  { id: 'marina_e', x: 120, z: 95, surface: 'asphalt' },
  { id: 'e_beach', x: 245, z: 75, surface: 'asphalt' },

  // Commercial / Midtown Boulevard
  { id: 'comm_w', x: -240, z: -15, surface: 'asphalt' },
  { id: 'dt_sw', x: -120, z: -10, surface: 'asphalt' },
  { id: 'dt_s', x: 0, z: -10, surface: 'asphalt' },
  { id: 'dt_se', x: 120, z: -10, surface: 'asphalt' },
  { id: 'ind_s', x: 245, z: -15, surface: 'asphalt' },

  // Downtown Core / North Avenue
  { id: 'res_w', x: -240, z: -120, surface: 'asphalt' },
  { id: 'dt_nw', x: -120, z: -120, surface: 'asphalt' },
  { id: 'dt_n', x: 0, z: -120, surface: 'asphalt' },
  { id: 'dt_ne', x: 120, z: -120, surface: 'asphalt' },
  { id: 'ind_n', x: 245, z: -120, surface: 'asphalt' },

  // Hills Highway / Scenic Overlook
  { id: 'hill_w', x: -200, z: -225, surface: 'asphalt' },
  { id: 'hill_mid', x: -25, z: -240, surface: 'asphalt' },
  { id: 'hill_e', x: 155, z: -220, surface: 'asphalt' },
  { id: 'dirt_ridge', x: -110, z: -290, surface: 'dirt' },
  { id: 'overlook', x: 65, z: -295, surface: 'dirt' },

  // Bridge to Hole in the Wall Island
  { id: 'bridge_s', x: 0, z: 252, surface: 'bridge' },

  // Hole in the Wall dirt trail loop
  { id: 'hitw_entry', x: -10, z: 295, surface: 'dirt' },
  { id: 'hitw_w', x: -82, z: 332, surface: 'dirt' },
  { id: 'hitw_arch', x: -55, z: 400, surface: 'dirt' },
  { id: 'hitw_s', x: 20, z: 410, surface: 'dirt' },
  { id: 'hitw_e', x: 70, z: 348, surface: 'dirt' },
  { id: 'hitw_camp', x: -16, z: 345, surface: 'dirt' },
];

export const ROAD_EDGES: RoadEdge[] = [
  // Coastal Ave
  { from: 'w_coast', to: 'marina_w', width: 13, surface: 'asphalt' },
  { from: 'marina_w', to: 'bridge_n', width: 14, surface: 'asphalt' },
  { from: 'bridge_n', to: 'marina_e', width: 14, surface: 'asphalt' },
  { from: 'marina_e', to: 'e_beach', width: 13, surface: 'asphalt' },
  // Midtown Ave
  { from: 'comm_w', to: 'dt_sw', width: 13, surface: 'asphalt' },
  { from: 'dt_sw', to: 'dt_s', width: 14, surface: 'asphalt' },
  { from: 'dt_s', to: 'dt_se', width: 14, surface: 'asphalt' },
  { from: 'dt_se', to: 'ind_s', width: 13, surface: 'asphalt' },
  // North Ave
  { from: 'res_w', to: 'dt_nw', width: 12, surface: 'asphalt' },
  { from: 'dt_nw', to: 'dt_n', width: 13, surface: 'asphalt' },
  { from: 'dt_n', to: 'dt_ne', width: 13, surface: 'asphalt' },
  { from: 'dt_ne', to: 'ind_n', width: 12, surface: 'asphalt' },
  // North-South Connectors
  { from: 'w_coast', to: 'comm_w', width: 12, surface: 'asphalt' },
  { from: 'comm_w', to: 'res_w', width: 12, surface: 'asphalt' },
  { from: 'marina_w', to: 'dt_sw', width: 13, surface: 'asphalt' },
  { from: 'dt_sw', to: 'dt_nw', width: 13, surface: 'asphalt' },
  { from: 'bridge_n', to: 'dt_s', width: 15, surface: 'asphalt' },
  { from: 'dt_s', to: 'dt_n', width: 14, surface: 'asphalt' },
  { from: 'marina_e', to: 'dt_se', width: 13, surface: 'asphalt' },
  { from: 'dt_se', to: 'dt_ne', width: 13, surface: 'asphalt' },
  { from: 'e_beach', to: 'ind_s', width: 12, surface: 'asphalt' },
  { from: 'ind_s', to: 'ind_n', width: 12, surface: 'asphalt' },
  // Hills loop
  { from: 'res_w', to: 'hill_w', width: 11, surface: 'asphalt' },
  { from: 'dt_nw', to: 'hill_w', width: 11, surface: 'asphalt' },
  { from: 'dt_n', to: 'hill_mid', width: 11, surface: 'asphalt' },
  { from: 'dt_ne', to: 'hill_e', width: 11, surface: 'asphalt' },
  { from: 'ind_n', to: 'hill_e', width: 11, surface: 'asphalt' },
  { from: 'hill_w', to: 'hill_mid', width: 11, surface: 'asphalt' },
  { from: 'hill_mid', to: 'hill_e', width: 11, surface: 'asphalt' },
  // Scenic Dirt Trails in hills
  { from: 'hill_w', to: 'dirt_ridge', width: 8, surface: 'dirt' },
  { from: 'dirt_ridge', to: 'overlook', width: 8, surface: 'dirt' },
  { from: 'overlook', to: 'hill_e', width: 8, surface: 'dirt' },
  { from: 'hill_mid', to: 'overlook', width: 7.5, surface: 'dirt' },
  // Solaris Arch Bridge
  { from: 'bridge_n', to: 'bridge_s', width: 13, surface: 'bridge' },
  // Hole in the Wall island trails
  { from: 'bridge_s', to: 'hitw_entry', width: 9, surface: 'dirt' },
  { from: 'hitw_entry', to: 'hitw_w', width: 8.5, surface: 'dirt' },
  { from: 'hitw_w', to: 'hitw_arch', width: 8.5, surface: 'dirt' },
  { from: 'hitw_arch', to: 'hitw_s', width: 8.5, surface: 'dirt' },
  { from: 'hitw_s', to: 'hitw_e', width: 8.5, surface: 'dirt' },
  { from: 'hitw_e', to: 'hitw_entry', width: 8.5, surface: 'dirt' },
  { from: 'hitw_entry', to: 'hitw_camp', width: 7.5, surface: 'dirt' },
  { from: 'hitw_camp', to: 'hitw_arch', width: 7.5, surface: 'dirt' },
  { from: 'hitw_camp', to: 'hitw_e', width: 7.5, surface: 'dirt' },
];

export const DISTRICT_LABELS: Record<DistrictId, string> = {
  marina: 'Solaris Marina',
  downtown: 'Downtown Core',
  residential: 'Westside Terrace',
  commercial: 'Palms Market',
  industrial: 'Harbor Docks',
  hills: 'Solstice Ridge',
  beach: 'Amber Cove Beach',
  hole_in_wall: 'Hole in the Wall',
};

export const SHOPS: ShopLocation[] = [
  {
    id: 'shop_atelier',
    name: 'Maren Coastal Atelier',
    type: 'clothing',
    x: -60,
    z: 70,
    district: 'marina',
    keeperName: 'Maren',
    description: 'Sun-washed linen, tailored coastal outerwear, and accessories for Sam and Harper.',
  },
  {
    id: 'shop_motors',
    name: 'Solstice Motors',
    type: 'vehicles',
    x: 68,
    z: 68,
    district: 'marina',
    keeperName: 'Diego',
    description: 'Coastal coupes, SUVs, and off-road rigs built for the ridge and Hole in the Wall.',
  },
  {
    id: 'shop_market',
    name: 'Bayview Market',
    type: 'store',
    x: -178,
    z: -32,
    district: 'commercial',
    keeperName: 'Nadia',
    description: 'Field medkits, vehicle repair packs, and espresso boosts.',
  },
  {
    id: 'shop_fuel',
    name: 'Coastline Fuel & Service',
    type: 'gas',
    x: 185,
    z: 18,
    district: 'industrial',
    keeperName: 'Tomas',
    description: 'Quick repair, refuel, and diagnostics off the Harbor Docks road.',
  },
  {
    id: 'shop_ferry',
    name: 'Arch Ferry Landing',
    type: 'ferry',
    x: -38,
    z: 122,
    district: 'marina',
    keeperName: 'Captain Reyes',
    description: 'Fast coastal ferry crossing straight to Hole in the Wall pier.',
  },
];

// Deterministic smooth noise helpers
function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm(x: number, z: number): number {
  return (
    valueNoise(x, z) * 0.52 +
    valueNoise(x * 2.03 + 17.3, z * 2.01 - 9.1) * 0.28 +
    valueNoise(x * 4.1 - 5.2, z * 4.07 + 13.7) * 0.14 +
    valueNoise(x * 8.2 + 2.1, z * 8.1 + 4.4) * 0.06
  );
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const nodeMap = new Map<string, RoadNode>();
for (const n of ROAD_NODES) nodeMap.set(n.id, n);

export function getRoadNode(id: string): RoadNode | undefined {
  return nodeMap.get(id);
}

// Compute distance to closest road segment & whether it's asphalt/dirt/bridge
export function getRoadInfoAt(x: number, z: number): { dist: number; width: number; surface: 'asphalt' | 'dirt' | 'bridge' | null } {
  let minDist = Infinity;
  let bestWidth = 0;
  let bestSurface: 'asphalt' | 'dirt' | 'bridge' | null = null;

  for (let i = 0; i < ROAD_EDGES.length; i++) {
    const e = ROAD_EDGES[i];
    const a = nodeMap.get(e.from);
    const b = nodeMap.get(e.to);
    if (!a || !b) continue;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lenSq)) : 0;
    const px = a.x + t * dx;
    const pz = a.z + t * dz;
    const d = Math.hypot(x - px, z - pz);
    if (d < minDist) {
      minDist = d;
      bestWidth = e.width;
      bestSurface = e.surface;
    }
  }
  return { dist: minDist, width: bestWidth, surface: bestSurface };
}

// Bridge deck elevation curve
export function getBridgeHeightAt(z: number): number {
  if (z < BRIDGE_Z_START - 12 || z > BRIDGE_Z_END + 12) return 0;
  const t = Math.max(0, Math.min(1, (z - BRIDGE_Z_START) / (BRIDGE_Z_END - BRIDGE_Z_START)));
  const arch = Math.sin(t * Math.PI);
  return 2.6 + arch * 11.2;
}

export function isOnBridge(x: number, z: number): boolean {
  return Math.abs(x - BRIDGE_X) <= BRIDGE_HALF_WIDTH + 1.2 && z >= BRIDGE_Z_START - 6 && z <= BRIDGE_Z_END + 6;
}

// Continuous heightfield function used by terrain, props, actors, and vehicles
export function getTerrainHeightAt(x: number, z: number): number {
  // Base ocean floor
  let h = -11.5;

  // --- MAINLAND ---
  // Gently curved coastline around z = 112..145 with a sweeping cove on the east
  const coastCurve = 124 + Math.sin(x * 0.0085) * 18 + Math.cos(x * 0.017) * 8;
  const mainlandNorth = 1 - smoothstep(-435, -355, -z); // taper back north boundary
  const eastFade = 1 - smoothstep(285, 390, x);
  const westFade = 1 - smoothstep(285, 390, -x);
  const southFade = 1 - smoothstep(coastCurve - 34, coastCurve + 42, z);
  const mainlandMask = southFade * eastFade * westFade * (0.2 + 0.8 * mainlandNorth);

  if (mainlandMask > 0.001) {
    // Low coastal shelf rising to flat city plateau (~2.4m), then mountains north (z < -165)
    let mh = 2.4;

    // Gentle beach slope near south shoreline
    const beachSlope = smoothstep(coastCurve - 38, coastCurve - 8, z);
    mh = mh * (1 - beachSlope) + 0.65 * beachSlope;

    // Rolling coastal hills & northern mountain ridge
    const ridgeMask = smoothstep(-135, -245, z);
    const n1 = fbm(x * 0.0065 + 4.1, z * 0.0065 - 2.3);
    const n2 = fbm(x * 0.018 - 1.7, z * 0.018 + 6.4);
    const hills = ridgeMask * (12 + n1 * 42 + n2 * 10);

    // Subtle elevation on west residential & east headland
    const westBluff = smoothstep(-180, -290, x) * smoothstep(-30, -140, z) * 9 * n1;
    const eastBluff = smoothstep(220, 320, x) * smoothstep(20, -110, z) * 7 * n2;

    // Flatten slightly inside core city grid so roads & buildings stay crisp
    const cityFlat =
      (1 - smoothstep(200, 270, Math.abs(x))) *
      (1 - smoothstep(82, 128, Math.abs(z + 25)));

    mh += (hills + westBluff + eastBluff) * (1 - cityFlat * 0.88);
    // Slight natural micro-undulation outside city
    mh += (n2 - 0.5) * 1.1 * (1 - cityFlat);

    h = Math.max(h, -11.5 + (mh + 11.5) * mainlandMask);
  }

  // --- HOLE IN THE WALL ISLAND ---
  const idx = x - ISLAND_CENTER.x;
  const idz = z - ISLAND_CENTER.z;
  const islandDist = Math.hypot(idx * 0.82, idz * 1.05);
  const islandWarp = (fbm(x * 0.02 + 11, z * 0.02 - 7) - 0.5) * 26;
  const effDist = islandDist + islandWarp;
  const islandMask = 1 - smoothstep(78, 126, effDist);

  if (islandMask > 0.001) {
    const bluffNoise = fbm(x * 0.015 + 3.3, z * 0.015 + 8.1);
    const centralPeak = Math.exp(-(Math.pow(idx + 12, 2) + Math.pow(idz - 8, 2)) / 3200) * 18;
    const ih = 2.6 + islandMask * 6.8 + bluffNoise * 7.5 + centralPeak * islandMask;
    // Lower the northern landing area so the bridge connects seamlessly
    const landingFlat = Math.exp(-(Math.pow(x - 0, 2) + Math.pow(z - 260, 2)) / 1200);
    const shaped = ih * (1 - landingFlat * 0.65) + 2.8 * landingFlat * 0.65;
    h = Math.max(h, -11.5 + (shaped + 11.5) * islandMask);
  }

  // Carve smooth gentle beach / bay depression under bridge span
  if (z > 130 && z < 245 && Math.abs(x) < 35) {
    const bridgeChannel = (1 - smoothstep(12, 34, Math.abs(x))) * Math.sin(((z - 130) / 115) * Math.PI);
    h -= bridgeChannel * 3.8;
  }

  // North boundary mountains (natural perimeter, never a flat void wall)
  const northEdge = smoothstep(-320, -470, z);
  if (northEdge > 0.01) {
    const mn = fbm(x * 0.009 + 20, z * 0.009);
    h = Math.max(h, 4 + northEdge * (38 + mn * 52));
  }

  return h;
}

// Unified surface height including bridge deck when on bridge
export function groundHeightAt(x: number, z: number): number {
  const th = getTerrainHeightAt(x, z);
  if (isOnBridge(x, z)) {
    return Math.max(th, getBridgeHeightAt(z));
  }
  return th;
}

export function getDistrictAt(x: number, z: number): DistrictId {
  if (z > 225) return 'hole_in_wall';
  if (z < -165) return 'hills';
  if (x > 165 && z > 20) return 'beach';
  if (x > 165) return 'industrial';
  if (x < -160 && z < -60) return 'residential';
  if (x < -160) return 'commercial';
  if (z > 40) return 'marina';
  return 'downtown';
}

export function isDrivableSurface(x: number, z: number): boolean {
  return groundHeightAt(x, z) > SEA_LEVEL + 0.12 || isOnBridge(x, z);
}

// Building footprints recorded during world gen for fast collision queries
export interface BuildingCollider {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
}

// A* shortest path on the road graph for realistic waypoint route guidance
export function findRoadRoute(
  startX: number,
  startZ: number,
  goalX: number,
  goalZ: number
): Array<{ x: number; z: number }> {
  let startNode = ROAD_NODES[0];
  let goalNode = ROAD_NODES[0];
  let bestS = Infinity;
  let bestG = Infinity;
  for (const n of ROAD_NODES) {
    const ds = Math.hypot(n.x - startX, n.z - startZ);
    const dg = Math.hypot(n.x - goalX, n.z - goalZ);
    if (ds < bestS) {
      bestS = ds;
      startNode = n;
    }
    if (dg < bestG) {
      bestG = dg;
      goalNode = n;
    }
  }

  if (startNode.id === goalNode.id) {
    return [
      { x: startX, z: startZ },
      { x: goalX, z: goalZ },
    ];
  }

  // Adjacency map
  const adj = new Map<string, Array<{ id: string; cost: number }>>();
  for (const e of ROAD_EDGES) {
    const a = nodeMap.get(e.from)!;
    const b = nodeMap.get(e.to)!;
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    if (!adj.has(e.from)) adj.set(e.from, []);
    if (!adj.has(e.to)) adj.set(e.to, []);
    adj.get(e.from)!.push({ id: e.to, cost: dist });
    adj.get(e.to)!.push({ id: e.from, cost: dist });
  }

  const open = new Set<string>([startNode.id]);
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[startNode.id, 0]]);
  const fScore = new Map<string, number>([
    [startNode.id, Math.hypot(goalNode.x - startNode.x, goalNode.z - startNode.z)],
  ]);

  while (open.size > 0) {
    let current = '';
    let lowest = Infinity;
    for (const id of open) {
      const f = fScore.get(id) ?? Infinity;
      if (f < lowest) {
        lowest = f;
        current = id;
      }
    }
    if (current === goalNode.id) {
      const pts: Array<{ x: number; z: number }> = [{ x: goalX, z: goalZ }];
      let c: string | undefined = current;
      while (c) {
        const nd = nodeMap.get(c)!;
        pts.push({ x: nd.x, z: nd.z });
        c = cameFrom.get(c);
      }
      pts.push({ x: startX, z: startZ });
      return pts.reverse();
    }
    open.delete(current);
    const neighbors = adj.get(current) ?? [];
    for (const nb of neighbors) {
      const tentative = (gScore.get(current) ?? Infinity) + nb.cost;
      if (tentative < (gScore.get(nb.id) ?? Infinity)) {
        cameFrom.set(nb.id, current);
        gScore.set(nb.id, tentative);
        const nd = nodeMap.get(nb.id)!;
        fScore.set(nb.id, tentative + Math.hypot(goalNode.x - nd.x, goalNode.z - nd.z));
        open.add(nb.id);
      }
    }
  }

  return [
    { x: startX, z: startZ },
    { x: goalX, z: goalZ },
  ];
}
