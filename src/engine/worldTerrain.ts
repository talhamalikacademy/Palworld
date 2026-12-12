import * as THREE from 'three';
import {
  ISLANDS,
  IslandConfig,
  getCoreIslandCoords,
} from '../types/aether';

export const WORLD_MAP_BOUNDS = {
  minX: -14000,
  maxX: 14000,
  spanX: 28000,
  centerX: 0,
  minZ: -13500,
  maxZ: 12500,
  spanZ: 26000,
  centerZ: -500,
} as const;

export const EXPLORE_CELL_SIZE = 320;
export const EXPLORE_REVEAL_RADIUS = 1100;
const EXPLORE_SOFT_INNER = 900;
const EXPLORE_SOFT_OUTER = 1180;
const EXPLORE_SEARCH_RANGE = Math.ceil(EXPLORE_SOFT_OUTER / EXPLORE_CELL_SIZE);

export function getExploreCellKey(x: number, z: number): string {
  return `${Math.floor(x / EXPLORE_CELL_SIZE)},${Math.floor(z / EXPLORE_CELL_SIZE)}`;
}

export function getWorldPosExploreFactor(
  x: number,
  z: number,
  exploredSet?: Set<string> | null
): number {
  if (!exploredSet) return 1;
  if (exploredSet.size === 0) return 0;
  const cx = Math.floor(x / EXPLORE_CELL_SIZE);
  const cz = Math.floor(z / EXPLORE_CELL_SIZE);
  let minDistSq = Infinity;
  for (let dz = -EXPLORE_SEARCH_RANGE; dz <= EXPLORE_SEARCH_RANGE; dz++) {
    for (let dx = -EXPLORE_SEARCH_RANGE; dx <= EXPLORE_SEARCH_RANGE; dx++) {
      const gx = cx + dx;
      const gz = cz + dz;
      if (!exploredSet.has(`${gx},${gz}`)) continue;
      const centerX = (gx + 0.5) * EXPLORE_CELL_SIZE;
      const centerZ = (gz + 0.5) * EXPLORE_CELL_SIZE;
      const ddx = x - centerX;
      const ddz = z - centerZ;
      const dSq = ddx * ddx + ddz * ddz;
      if (dSq < minDistSq) {
        minDistSq = dSq;
        if (minDistSq <= EXPLORE_SOFT_INNER * EXPLORE_SOFT_INNER) return 1;
      }
    }
  }
  if (minDistSq >= EXPLORE_SOFT_OUTER * EXPLORE_SOFT_OUTER) return 0;
  const dist = Math.sqrt(minDistSq);
  return 1 - THREE.MathUtils.smoothstep(dist, EXPLORE_SOFT_INNER, EXPLORE_SOFT_OUTER);
}

export function isWorldPosExplored(x: number, z: number, exploredSet?: Set<string> | null): boolean {
  return getWorldPosExploreFactor(x, z, exploredSet) > 0.28;
}

export function worldToNormalizedMap(x: number, z: number): { nx: number; ny: number } {
  return {
    nx: THREE.MathUtils.clamp((x - WORLD_MAP_BOUNDS.minX) / WORLD_MAP_BOUNDS.spanX, 0.01, 0.99),
    ny: THREE.MathUtils.clamp((z - WORLD_MAP_BOUNDS.minZ) / WORLD_MAP_BOUNDS.spanZ, 0.01, 0.99),
  };
}

// O(1) Spatial Hash Grid over all 110 countries
const BUCKET_SIZE = 950;
const ISLAND_BUCKETS = new Map<string, IslandConfig[]>();

for (const isl of ISLANDS) {
  const pad = Math.max(480, isl.radius * 1.45);
  const minBx = Math.floor((isl.centerX - pad) / BUCKET_SIZE);
  const maxBx = Math.floor((isl.centerX + pad) / BUCKET_SIZE);
  const minBz = Math.floor((isl.centerZ - pad) / BUCKET_SIZE);
  const maxBz = Math.floor((isl.centerZ + pad) / BUCKET_SIZE);
  for (let bz = minBz; bz <= maxBz; bz++) {
    for (let bx = minBx; bx <= maxBx; bx++) {
      const k = `${bx},${bz}`;
      let arr = ISLAND_BUCKETS.get(k);
      if (!arr) {
        arr = [];
        ISLAND_BUCKETS.set(k, arr);
      }
      arr.push(isl);
    }
  }
}

const CINDER_PEAK_COORDS = getCoreIslandCoords('cinderpeak', -8400, 7400);
export const VOLCANO_X = CINDER_PEAK_COORDS.x - 45;
export const VOLCANO_Z = CINDER_PEAK_COORDS.z - 65;

const FROST_COORDS = getCoreIslandCoords('frostcrown', 600, -10400);
export const FROST_LAKE_X = FROST_COORDS.x + 55;
export const FROST_LAKE_Z = FROST_COORDS.z - 180;

const DESERT_COORDS = getCoreIslandCoords('sunspire_desert', 9200, -8600);
export const DESERT_OASIS_X = DESERT_COORDS.x + 240;
export const DESERT_OASIS_Z = DESERT_COORDS.z - 190;

const JADE_COORDS = getCoreIslandCoords('jade_bamboo', 9600, 1200);
export const JADE_POND_X = JADE_COORDS.x + 160;
export const JADE_POND_Z = JADE_COORDS.z + 140;

const SAKURA_COORDS = getCoreIslandCoords('sakurajima', -7800, 9800);
const VERDANT_COORDS = getCoreIslandCoords('verdant_brook', 980, 1280);

function getCandidateIslands(x: number, z: number): IslandConfig[] | undefined {
  const bx = Math.floor(x / BUCKET_SIZE);
  const bz = Math.floor(z / BUCKET_SIZE);
  return ISLAND_BUCKETS.get(`${bx},${bz}`);
}

function hash2D(x: number, z: number): number {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

export function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number): number {
  return (
    valueNoise2D(x, z) * 0.55 +
    valueNoise2D(x * 2.1, z * 2.1) * 0.3 +
    valueNoise2D(x * 4.3, z * 4.3) * 0.15
  );
}

export function pointToSegmentDist2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz || 1;
  const t = THREE.MathUtils.clamp(((px - ax) * abx + (pz - az) * abz) / lenSq, 0, 1);
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

interface ContinentLobe {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
}

const CONTINENT_LOBES: ContinentLobe[] = [
  // Central Starter Meadow Mainland (Emerald Ruins + Verdant Brook + Marsh Island)
  { cx: 0, cz: -10, rx: 460, rz: 420 },
  { cx: 980, cz: 1280, rx: 520, rz: 460 },
  { cx: 1480, cz: -320, rx: 480, rz: 430 },
  { cx: 480, cz: 620, rx: 360, rz: 320 },
  // Distant Water & Coastal Continent (Zephyr + Sea Breeze + Cloudreach Spires)
  { cx: -8600, cz: -5200, rx: 1250, rz: 1080 },
  { cx: -9400, cz: -2400, rx: 1100, rz: 960 },
  { cx: -7200, cz: -7600, rx: 1120, rz: 980 },
  { cx: -8800, cz: -3900, rx: 760, rz: 700 },
  // Distant Eastern Jade & Bamboo Continent
  { cx: 9600, cz: 1200, rx: 1250, rz: 1060 },
  { cx: 10800, cz: 3600, rx: 1080, rz: 940 },
  // Distant Far-North Snow & Frost Empire (Astral Mountains + Ice Wind + Frostbound Ridge)
  { cx: 600, cz: -10400, rx: 1380, rz: 1120 },
  { cx: -2200, cz: -9900, rx: 1120, rz: 960 },
  { cx: 3200, cz: -9600, rx: 1120, rz: 960 },
  // Distant Northeast Golden Desert Plateau
  { cx: 9200, cz: -8600, rx: 1320, rz: 1120 },
  { cx: 11400, cz: -6800, rx: 1140, rz: 980 },
  // Distant Southwest Huge Obsidian Volcanic Continent + Sakurajima + Feybreak
  { cx: -8400, cz: 7400, rx: 1360, rz: 1140 },
  { cx: -7800, cz: 9800, rx: 1100, rz: 940 },
  { cx: -10800, cz: 6200, rx: 1100, rz: 940 },
  // Distant West Isle of Silence (Twilight Crystal Marsh)
  { cx: -10200, cz: -400, rx: 1180, rz: 1040 },
  // Three Iconic Sanctuary Atolls along outer seas
  { cx: -11600, cz: -6600, rx: 380, rz: 360 },
  { cx: 1800, cz: 8200, rx: 400, rz: 370 },
  { cx: 12600, cz: 1200, rx: 380, rz: 350 },
];

// Winding Wildbound trails across the River Glade, Plateau of Beginnings, Valley Bridges, and Landmarks
const WORLD_TRAIL_SEGMENTS: [number, number, number, number][] = [
  [0, 58, 0, 22],
  [0, 22, 14, 12],
  [14, 12, 0, -18],
  [14, 12, 46, -42],
  [46, -42, 34, -76],
  [34, -76, 46, -107],
  [46, -107, -34, -98],
  [-34, -98, -76, -28],
  [14, 12, 68, 18],
  [0, -18, 155, 225],
  [68, 18, 220, 45],
  [-76, -28, -180, -120],
  [JADE_COORDS.x - 160, JADE_COORDS.z, JADE_COORDS.x + 180, JADE_COORDS.z + 120],
];

function terraceCurve(v: number, step: number, cliffSharpness = 0.58): number {
  const scaled = v / step;
  const base = Math.floor(scaled);
  const frac = scaled - base;
  const smooth = THREE.MathUtils.smoothstep(frac, cliffSharpness * 0.5, 1.0 - cliffSharpness * 0.12);
  return (base + smooth) * step;
}

export function isSakuraZone(x: number, z: number): number {
  const dNorth = Math.hypot(x + 125, z + 315) / 145;
  const dSouth = Math.hypot((x - SAKURA_COORDS.x) / 1.35, z - SAKURA_COORDS.z) / 520;
  const w = fbm2D(x * 0.008 + 3, z * 0.008 + 9) * 0.25;
  const s1 = Math.max(0, 1 - (dNorth + w));
  const s2 = Math.max(0, 1 - (dSouth + w));
  return Math.max(s1, s2);
}

export function isMagmaVein(x: number, z: number): boolean {
  const dx = x - VOLCANO_X;
  const dz = z - VOLCANO_Z;
  if (Math.abs(dx) > 650 || Math.abs(dz) > 650) return false;
  const dVol = Math.hypot(dx, dz);
  if (dVol < 52) return true;
  const p1x = VOLCANO_X + 190;
  const p1z = VOLCANO_Z + 110;
  const p2x = VOLCANO_X - 210;
  const p2z = VOLCANO_Z - 140;
  const p3x = VOLCANO_X + 340;
  const p3z = VOLCANO_Z + 290;
  if (Math.hypot(x - p1x, z - p1z) < 42 || Math.hypot(x - p2x, z - p2z) < 36) return true;
  const vein1 = pointToSegmentDist2D(x, z, VOLCANO_X, VOLCANO_Z, p1x, p1z);
  const vein2 = pointToSegmentDist2D(x, z, VOLCANO_X, VOLCANO_Z, p2x, p2z);
  const vein3 = pointToSegmentDist2D(x, z, p1x, p1z, p3x, p3z);
  const jitter = (fbm2D(x * 0.025, z * 0.025) - 0.5) * 22;
  return Math.min(vein1, vein2, vein3) + jitter < 18.5;
}

export function getTrailMask(x: number, z: number): number {
  let minTrailD = 999;
  for (let i = 0; i < WORLD_TRAIL_SEGMENTS.length; i++) {
    const seg = WORLD_TRAIL_SEGMENTS[i];
    const d = pointToSegmentDist2D(x, z, seg[0], seg[1], seg[2], seg[3]);
    if (d < minTrailD) minTrailD = d;
  }
  const wobble = (fbm2D(x * 0.09, z * 0.09) - 0.5) * 2.1;
  return 1 - THREE.MathUtils.smoothstep(minTrailD + wobble, 2.2, 5.4);
}

export interface BiomeWeights {
  emerald: number;
  zephyr: number;
  cinder: number;
  frost: number;
  desert: number;
  jade: number;
  twilight: number;
}

export type BiomeKind = keyof BiomeWeights;

export function getBiomeWeights(x: number, z: number): BiomeWeights {
  const w: BiomeWeights = {
    emerald: 0,
    zephyr: 0,
    cinder: 0,
    frost: 0,
    desert: 0,
    jade: 0,
    twilight: 0,
  };

  const candidates = getCandidateIslands(x, z);
  let sum = 0;
  if (candidates) {
    for (let i = 0; i < candidates.length; i++) {
      const isl = candidates[i];
      const normScale = Math.max(210, isl.radius * 1.18);
      const dist = Math.hypot(x - isl.centerX, z - isl.centerZ) / normScale;
      if (dist > 2.4) continue;
      const weight = Math.exp(-dist * dist * 1.45);
      w[isl.biomeKind] += weight;
      sum += weight;
    }
  }

  if (sum <= 1e-5) {
    const heat = fbm2D(x * 0.00032 + 51.4, z * 0.00032 - 18.7);
    const moisture = fbm2D(x * 0.00036 - 27.1, z * 0.00036 + 43.2);
    const arcana = fbm2D(x * 0.00041 + 9.6, z * 0.00041 + 61.8);
    if (arcana > 0.67) w.twilight = 1;
    else if (heat > 0.68 && moisture < 0.42) w.cinder = 1;
    else if (heat > 0.59 && moisture < 0.54) w.desert = 1;
    else if (heat < 0.36) w.frost = 1;
    else if (moisture > 0.62) w.jade = 1;
    else if (moisture > 0.48) w.zephyr = 1;
    else w.emerald = 1;
    return w;
  }

  w.emerald /= sum;
  w.zephyr /= sum;
  w.cinder /= sum;
  w.frost /= sum;
  w.desert /= sum;
  w.jade /= sum;
  w.twilight /= sum;
  return w;
}

const ENDLESS_BIOME_LABELS: Record<BiomeKind, { name: string; sub: string; mapColor: string; accentColor: string }> = {
  emerald: { name: 'Endless Verdant Frontier', sub: 'Meadow Highlands & Villages', mapColor: '#4ade80', accentColor: '#34d399' },
  zephyr: { name: 'Endless Maple Ridge', sub: 'Breeze Peaks & Timber Trails', mapColor: '#38bdf8', accentColor: '#7dd3fc' },
  jade: { name: 'Endless Bamboo Wilds', sub: 'Jade Groves & Ancient Shrines', mapColor: '#10b981', accentColor: '#6ee7b7' },
  desert: { name: 'Endless Sunspire Canyon', sub: 'Golden Dunes & Ruins', mapColor: '#f59e0b', accentColor: '#fde047' },
  twilight: { name: 'Endless Crystal Veil', sub: 'Sakura & Twilight Hollows', mapColor: '#a855f7', accentColor: '#d8b4fe' },
  cinder: { name: 'Endless Obsidian Expanse', sub: 'Volcanic Crags & Ashlands', mapColor: '#f87171', accentColor: '#fb7185' },
  frost: { name: 'Endless Astral Tundra', sub: 'Frostbound Mountains', mapColor: '#e2e8f0', accentColor: '#6ee7b7' },
};

export function getIslandAtWorldPos(x: number, z: number): IslandConfig {
  const candidates = getCandidateIslands(x, z);
  let best = ISLANDS[0];
  let bestDistSq = Infinity;

  if (candidates && candidates.length > 0) {
    for (let i = 0; i < candidates.length; i++) {
      const isl = candidates[i];
      const dx = x - isl.centerX;
      const dz = z - isl.centerZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = isl;
      }
    }
    return best;
  }

  const bx = Math.floor(x / BUCKET_SIZE);
  const bz = Math.floor(z / BUCKET_SIZE);
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const arr = ISLAND_BUCKETS.get(`${bx + dx},${bz + dz}`);
      if (!arr) continue;
      for (let i = 0; i < arr.length; i++) {
        const isl = arr[i];
        const ddx = x - isl.centerX;
        const ddz = z - isl.centerZ;
        const dSq = ddx * ddx + ddz * ddz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = isl;
        }
      }
    }
  }

  if (bestDistSq < 1100 * 1100) return best;

  const h = sampleContinentGroundHeight(x, z);
  if (h >= 0.4) {
    const bw = getBiomeWeights(x, z);
    let domBiome: BiomeKind = 'emerald';
    let maxW = -1;
    (Object.keys(bw) as BiomeKind[]).forEach((k) => {
      if (bw[k] > maxW) {
        maxW = bw[k];
        domBiome = k;
      }
    });
    const meta = ENDLESS_BIOME_LABELS[domBiome];
    const dist = Math.hypot(x, z);
    const minLv = Math.min(62, Math.max(8, Math.round(dist / 360) + 6));
    return {
      id: `frontier_${domBiome}`,
      name: meta.name,
      subtitle: meta.sub,
      biomeKind: domBiome,
      col: Math.floor(x / 600),
      row: Math.floor(z / 600),
      clusterId: -1,
      clusterSize: 0,
      centerX: Math.round(x),
      centerZ: Math.round(z),
      radius: 480,
      baseElevation: 2,
      levelRange: [minLv, Math.min(72, minLv + 10)],
      mapColor: meta.mapColor,
      accentColor: meta.accentColor,
    };
  }

  return {
    id: 'open_sea',
    name: 'Wildbound Sea',
    subtitle: 'Outer Archipelago Waters',
    biomeKind: 'zephyr',
    col: 0,
    row: 0,
    clusterId: -1,
    clusterSize: 0,
    centerX: Math.round(x),
    centerZ: Math.round(z),
    radius: 240,
    baseElevation: 0,
    levelRange: [25, 60],
    mapColor: '#38bdf8',
    accentColor: '#7dd3fc',
  };
}

export function sampleContinentGroundHeight(x: number, z: number): number {
  const isNearStarter = Math.abs(x) < 260 && Math.abs(z + 20) < 260;
  const warpScale = isNearStarter ? 0.0055 : 0.0018;
  const warpAmp = isNearStarter ? 48 : 185;
  const warpedX = x + (fbm2D(x * warpScale + 11, z * warpScale) - 0.5) * warpAmp;
  const warpedZ = z + (fbm2D(x * warpScale, z * warpScale + 23) - 0.5) * warpAmp;

  // 1. Evaluate Palpagos Continental Lobes
  let minNorm = 2.0;
  for (let i = 0; i < CONTINENT_LOBES.length; i++) {
    const lobe = CONTINENT_LOBES[i];
    const dNorm = Math.hypot((warpedX - lobe.cx) / lobe.rx, (warpedZ - lobe.cz) / lobe.rz);
    if (dNorm < minNorm) minNorm = dNorm;
  }

  // 2. Ensure every one of the 110 country hubs sits on solid ground
  const candidates = getCandidateIslands(warpedX, warpedZ);
  if (candidates) {
    for (let i = 0; i < candidates.length; i++) {
      const isl = candidates[i];
      const dNorm = Math.hypot(warpedX - isl.centerX, warpedZ - isl.centerZ) / (isl.radius * 1.15);
      if (dNorm < minNorm) minNorm = dNorm;
    }
  }

  let landMask = 0;
  if (minNorm < 1.18) {
    const bayNoise = fbm2D(x * (isNearStarter ? 0.0062 : 0.0021) + 41, z * (isNearStarter ? 0.0062 : 0.0021) + 19);
    const edgeFade = THREE.MathUtils.smoothstep(minNorm, 0.78, 1.08);
    landMask = THREE.MathUtils.clamp(1 - edgeFade - Math.max(0, bayNoise - 0.8) * 0.72, 0, 1);
  }

  // Endless procedural multi-biome continents beyond the starter cove so exploration never ends
  const distFromStarterCove = Math.hypot(x, z - 85);
  if (distFromStarterCove > 290) {
    const outerFade = THREE.MathUtils.smoothstep(distFromStarterCove, 290, 640);
    const macroCont = fbm2D(warpedX * 0.00062 + 13.7, warpedZ * 0.00062 - 7.3);
    const bridgeNoise = fbm2D(warpedX * 0.0014 - 4.1, warpedZ * 0.0014 + 19.4);
    const procLand = THREE.MathUtils.smoothstep(macroCont * 0.72 + bridgeNoise * 0.28, 0.35, 0.61);
    landMask = Math.max(landMask, procLand * outerFade);
  }

  if (landMask <= 0.001) {
    return -4.6 + fbm2D(x * 0.014, z * 0.014) * 1.2;
  }

  const w = getBiomeWeights(x, z);
  const macroFreq = isNearStarter ? 0.0095 : 0.0032;
  const ridgeFreq = isNearStarter ? 0.014 : 0.0046;
  const macroNoise = fbm2D(x * macroFreq, z * macroFreq);
  const ridgeRaw = 1 - Math.abs(fbm2D(x * ridgeFreq + 31, z * ridgeFreq - 19) * 2 - 1);
  const ridgeVal = Math.pow(THREE.MathUtils.clamp(ridgeRaw, 0, 1), 1.65);
  const detailNoise = fbm2D(x * 0.035 + 5, z * 0.035 + 9);

  // Sculpt dramatic terraced continental plateaus, valleys & craggy ridges
  const rawHills =
    landMask * (7.6 + macroNoise * 19.5 + ridgeVal * 13.5 + detailNoise * 2.6);
  const tieredHills = terraceCurve(Math.max(0, rawHills), 5.6, 0.56);
  let h = -3.4 + THREE.MathUtils.lerp(rawHills, tieredHills, 0.62);

  if (w.zephyr > 0.2) {
    h += THREE.MathUtils.smoothstep(macroNoise, 0.34, 0.84) * 16.5 * w.zephyr;
  }
  if (w.desert > 0.25) {
    const duneWave = Math.sin(x * 0.018 + z * 0.011) * 5.2 + Math.cos(z * 0.022) * 2.6;
    h += duneWave * w.desert;
  }
  if (w.jade > 0.25) {
    const rawTier = terraceCurve(h, 4.4, 0.65);
    h = THREE.MathUtils.lerp(h, rawTier, w.jade * 0.58);
  }
  if (w.frost > 0.2) {
    h += Math.max(0, macroNoise - 0.3) * 28.0 * w.frost;
  }
  if (w.cinder > 0.25) {
    h += Math.max(0, macroNoise - 0.28) * 25.0 * w.cinder;
  }

  // Prominent Mountain Peaks & Highland Ridges for Boss Habitats & Distant Vistas
  const highlandD = Math.hypot(x + 134, z + 116);
  if (highlandD < 58) {
    h += Math.pow(1 - highlandD / 58, 1.35) * 19.5;
  }
  const skyCoords = getCoreIslandCoords('sky_spires', -7200, -7600);
  const cloudPeakD = Math.hypot(x - skyCoords.x, z - skyCoords.z);
  if (cloudPeakD < 260) {
    h += Math.pow(1 - cloudPeakD / 260, 1.38) * 34.0;
  }
  const astralPeakD = Math.hypot(x - FROST_COORDS.x, z - FROST_COORDS.z);
  if (astralPeakD < 290) {
    h += Math.pow(1 - astralPeakD / 290, 1.35) * 32.0;
  }

  // Cinderpeak Volcano Peak & Magma Basin
  const volDist = Math.hypot(x - VOLCANO_X, z - VOLCANO_Z);
  if (volDist < 320) {
    const cone = Math.max(0, 1 - volDist / 260) * 56;
    const crater = volDist < 42 ? (42 - volDist) * 1.15 : 0;
    h += cone - crater;
  }

  // Frostcrown Frozen Crater Lake (Fuack's icy lake habitat!)
  const frostLakeD = Math.hypot(x - FROST_LAKE_X, z - FROST_LAKE_Z);
  if (frostLakeD < 120) {
    const lakeMask = 1 - THREE.MathUtils.smoothstep(frostLakeD, 56, 120);
    h = THREE.MathUtils.lerp(h, 2.2, lakeMask);
  }

  // Sunspire Desert Oasis
  const oasisD = Math.hypot(x - DESERT_OASIS_X, z - DESERT_OASIS_Z);
  if (oasisD < 92) {
    const oMask = 1 - THREE.MathUtils.smoothstep(oasisD, 40, 92);
    h = THREE.MathUtils.lerp(h, -1.6, oMask);
  }

  // Willow Mist Lake on Verdant Brook
  const willowLakeD = Math.hypot(x - (VERDANT_COORDS.x - 45), z - (VERDANT_COORDS.z - 65));
  if (willowLakeD < 75) {
    const wlMask = 1 - THREE.MathUtils.smoothstep(willowLakeD, 32, 75);
    h = THREE.MathUtils.lerp(h, -1.85, wlMask);
  }

  // Crystal Mountain River curving (-145, -240) -> (-96, -108) -> (-168, 28) out to sea
  const mtnRiverUpper = pointToSegmentDist2D(x, z, -145, -240, -96, -108);
  const mtnRiverLower = pointToSegmentDist2D(x, z, -96, -108, -168, 28);
  const mtnRiverD = Math.min(mtnRiverUpper, mtnRiverLower);
  if (mtnRiverD < 13) {
    const mrMask = 1 - THREE.MathUtils.smoothstep(mtnRiverD, 4.2, 13);
    h = THREE.MathUtils.lerp(h, -1.45, mrMask);
  }

  // Jade Inland Pond
  const jadePondD = Math.hypot(x - JADE_POND_X, z - JADE_POND_Z);
  if (jadePondD < 72) {
    const jpMask = 1 - THREE.MathUtils.smoothstep(jadePondD, 30, 72);
    h = THREE.MathUtils.lerp(h, -1.45, jpMask);
  }

  // =========================================================================
  // STARTER CONTINENT GEOGRAPHY:
  // Spawn Sandy Cove (z: 48..84) -> Ruined Colonnade Stair Pass (z: 20..48) ->
  // Plateau of Beginnings Overlook (y=11.4m, z: -24..22) -> Steep Drop into
  // Deep Lush Emerald Valley (y~3.2m, z: -48..-205) + Winding River & Bridges!
  // =========================================================================
  if (x > -175 && x < 175 && z > -215 && z < 115) {
    const valleyLat =
      THREE.MathUtils.smoothstep(z, -210, -170) *
      (1 - THREE.MathUtils.smoothstep(z, -58, -26));
    const valleyLon =
      THREE.MathUtils.smoothstep(x, -175, -130) *
      (1 - THREE.MathUtils.smoothstep(x, 130, 175));
    const valleyMask = valleyLat * valleyLon;
    if (valleyMask > 0.001) {
      const valleyFloor =
        3.1 +
        fbm2D(x * 0.024 + 7, z * 0.024 + 13) * 3.8 +
        Math.sin(x * 0.04) * Math.cos(z * 0.038) * 1.1;
      h = THREE.MathUtils.lerp(h, valleyFloor, valleyMask * 0.88);
    }

    const platW = 1 - THREE.MathUtils.smoothstep(Math.abs(x), 24, 46);
    const platN = 1 - THREE.MathUtils.smoothstep(-z, 18, 34);
    const platS = 1 - THREE.MathUtils.smoothstep(z, 18, 32);
    const plateauMask = platW * platN * platS;
    if (plateauMask > 0.001) {
      h = THREE.MathUtils.lerp(h, 11.4, plateauMask);
    }

    const cliffZ =
      THREE.MathUtils.smoothstep(z, 2, 14) * (1 - THREE.MathUtils.smoothstep(z, 36, 52));
    if (cliffZ > 0.001) {
      const westFlank =
        THREE.MathUtils.smoothstep(x, -46, -28) * (1 - THREE.MathUtils.smoothstep(x, -16, -8));
      const eastFlank =
        THREE.MathUtils.smoothstep(x, 8, 16) * (1 - THREE.MathUtils.smoothstep(x, 28, 46));
      const flankMask = cliffZ * Math.max(westFlank, eastFlank);
      if (flankMask > 0.001) {
        const cragNoise = fbm2D(x * 0.08 + 2, z * 0.08 + 5) * 4.2;
        const cliffH = terraceCurve(20.5 + cragNoise, 4.5, 0.65);
        h = THREE.MathUtils.lerp(h, cliffH, flankMask);
      }
    }

    const coveZ =
      THREE.MathUtils.smoothstep(z, 40, 50) * (1 - THREE.MathUtils.smoothstep(z, 76, 98));
    const coveX = 1 - THREE.MathUtils.smoothstep(Math.abs(x), 22, 48);
    const coveMask = coveZ * coveX;
    if (coveMask > 0.001) {
      const beachSlope = THREE.MathUtils.clamp(1.9 - Math.max(0, z - 53) * 0.145, -2.4, 2.2);
      h = THREE.MathUtils.lerp(h, beachSlope, coveMask);
    }

    const passDistX = Math.abs(x);
    if (passDistX < 13 && z > 16 && z < 52) {
      const passXMask = 1 - THREE.MathUtils.smoothstep(passDistX, 5.2, 12.2);
      const passZMask =
        THREE.MathUtils.smoothstep(z, 16, 21) * (1 - THREE.MathUtils.smoothstep(z, 46, 52));
      const passMask = passXMask * passZMask;
      if (passMask > 0.001) {
        const rampT = 1 - THREE.MathUtils.clamp((z - 21) / 26, 0, 1);
        const rampH = THREE.MathUtils.lerp(1.75, 11.4, rampT);
        h = THREE.MathUtils.lerp(h, rampH, passMask);
      }
    }

    const dSw1 = pointToSegmentDist2D(x, z, 18, 4, 46, -42);
    const dSw2 = pointToSegmentDist2D(x, z, 46, -42, 34, -76);
    const dSw3 = pointToSegmentDist2D(x, z, 34, -76, 46, -98);
    if (dSw1 < 11 || dSw2 < 11 || dSw3 < 11) {
      const minSw = Math.min(dSw1, dSw2, dSw3);
      const swMask = 1 - THREE.MathUtils.smoothstep(minSw, 4.5, 11);
      const tVal = THREE.MathUtils.clamp((-z + 4) / 102, 0, 1);
      const switchY = THREE.MathUtils.lerp(11.4, 3.3, THREE.MathUtils.smoothstep(tVal, 0.05, 0.92));
      h = THREE.MathUtils.lerp(h, switchY, swMask * 0.9);
    }

    const rSeg1 = pointToSegmentDist2D(x, z, -185, -112, -34, -98);
    const rSeg2 = pointToSegmentDist2D(x, z, -34, -98, 46, -107);
    const rSeg3 = pointToSegmentDist2D(x, z, 46, -107, 185, -94);
    const valRiverD = Math.min(rSeg1, rSeg2, rSeg3);
    if (valRiverD < 11.5) {
      const vrMask = 1 - THREE.MathUtils.smoothstep(valRiverD, 3.6, 11.5);
      h = THREE.MathUtils.lerp(h, -1.75, vrMask);
    }

    const eastCampBlend = 1 - THREE.MathUtils.smoothstep(Math.hypot(x - 68, z - 18), 12, 24);
    h = THREE.MathUtils.lerp(h, 10.6, eastCampBlend);

    const westCampBlend = 1 - THREE.MathUtils.smoothstep(Math.hypot(x + 76, z + 28), 12, 24);
    h = THREE.MathUtils.lerp(h, 11.2, westCampBlend);

    const caveLedgeBlend = 1 - THREE.MathUtils.smoothstep(Math.hypot(x - 106, z + 68), 10, 20);
    h = THREE.MathUtils.lerp(h, 11.6, caveLedgeBlend);

    const pondDist = Math.hypot(x + 38, z - 46);
    if (pondDist < 22) {
      const pondMask = 1 - THREE.MathUtils.smoothstep(pondDist, 8, 22);
      h = THREE.MathUtils.lerp(h, -2.2, pondMask);
    }
    const riverD = pointToSegmentDist2D(x, z, -38, 46, -64, 134);
    if (riverD < 11) {
      const rMask = 1 - THREE.MathUtils.smoothstep(riverD, 3.2, 11);
      h = THREE.MathUtils.lerp(h, -1.65, rMask);
    }
  }

  return h;
}

const BAKED_MAP_W = 560;
const BAKED_MAP_H = 520;
let cachedFullWorldCanvas: HTMLCanvasElement | null = null;
let bakedRowsDone = 0;
let bakedImageData: ImageData | null = null;
let prewarmScheduled = false;

const FEYBREAK_COORDS = getCoreIslandCoords('feybreak', -10800, 6200);

function sampleTerrainPixelRgb(wx: number, wz: number, shadeStep = 38): [number, number, number] {
  const h = sampleContinentGroundHeight(wx, wz);

  let r = 10;
  let g = 62;
  let b = 98;

  if (h < 0) {
    const shallow = THREE.MathUtils.clamp(1 + h / 4.5, 0, 1);
    r = Math.round(9 + shallow * 22);
    g = Math.round(52 + shallow * 76);
    b = Math.round(86 + shallow * 64);
  } else {
    const hx = sampleContinentGroundHeight(wx + shadeStep, wz);
    const hz = sampleContinentGroundHeight(wx, wz + shadeStep);
    const hillShade = THREE.MathUtils.clamp(0.92 + (h - hx) * 0.032 + (h - hz) * 0.028, 0.58, 1.24);

    const sakura = isSakuraZone(wx, wz);
    const feybreakZone = THREE.MathUtils.clamp(
      1 - Math.hypot((wx - FEYBREAK_COORDS.x) / 1.15, wz - FEYBREAK_COORDS.z) / 520,
      0,
      1
    );

    if (h < 1.35) {
      if (sakura > 0.25) {
        r = 228;
        g = 188;
        b = 205;
      } else {
        r = 220;
        g = 208;
        b = 172;
      }
    } else {
      const w = getBiomeWeights(wx, wz);
      const eR = 62, eG = 112, eB = 58;
      const zR = 72, zG = 122, zB = 68;
      const cR = 46, cG = 42, cB = 64;
      const fR = h > 8.2 ? 228 : 82, fG = h > 8.2 ? 238 : 118, fB = h > 8.2 ? 248 : 88;
      const dR = 208, dG = 188, dB = 166;
      const jR = 54, jG = 104, jB = 56;
      const tR = 96, tG = 66, tB = 138;

      r = Math.round(
        (eR * w.emerald + zR * w.zephyr + cR * w.cinder + fR * w.frost + dR * w.desert + jR * w.jade + tR * w.twilight) *
          hillShade
      );
      g = Math.round(
        (eG * w.emerald + zG * w.zephyr + cG * w.cinder + fG * w.frost + dG * w.desert + jG * w.jade + tG * w.twilight) *
          hillShade
      );
      b = Math.round(
        (eB * w.emerald + zB * w.zephyr + cB * w.cinder + fB * w.frost + dB * w.desert + jB * w.jade + tB * w.twilight) *
          hillShade
      );

      if (sakura > 0.22) {
        const sBlend = THREE.MathUtils.clamp(sakura * 1.1, 0, 0.9);
        r = Math.round(THREE.MathUtils.lerp(r, 224 * hillShade, sBlend));
        g = Math.round(THREE.MathUtils.lerp(g, 182 * hillShade, sBlend));
        b = Math.round(THREE.MathUtils.lerp(b, 200 * hillShade, sBlend));
      }

      if (feybreakZone > 0.15) {
        const fAmber = wx > FEYBREAK_COORDS.x + 80 ? 0.55 : 0;
        const fbR = fAmber > 0 ? 196 : 118;
        const fbG = fAmber > 0 ? 148 : 68;
        const fbB = fAmber > 0 ? 72 : 162;
        const fbBlend = Math.min(0.85, feybreakZone);
        r = Math.round(THREE.MathUtils.lerp(r, fbR * hillShade, fbBlend));
        g = Math.round(THREE.MathUtils.lerp(g, fbG * hillShade, fbBlend));
        b = Math.round(THREE.MathUtils.lerp(b, fbB * hillShade, fbBlend));
      }

      if (Math.hypot(wx - FROST_LAKE_X, wz - FROST_LAKE_Z) < 62) {
        r = 165;
        g = 220;
        b = 248;
      }

      if (w.emerald + w.zephyr + w.jade > 0.4) {
        const trail = getTrailMask(wx, wz);
        if (trail > 0.15) {
          r = Math.round(THREE.MathUtils.lerp(r, 174, trail * 0.72));
          g = Math.round(THREE.MathUtils.lerp(g, 146, trail * 0.72));
          b = Math.round(THREE.MathUtils.lerp(b, 102, trail * 0.72));
        }
      }

      if (w.cinder > 0.3 && isMagmaVein(wx, wz)) {
        r = 225;
        g = 56;
        b = 34;
      }
    }

    r = Math.min(255, Math.max(0, r));
    g = Math.min(255, Math.max(0, g));
    b = Math.min(255, Math.max(0, b));
  }

  return [r, g, b];
}

function initBakeBuffer() {
  if (cachedFullWorldCanvas && bakedImageData) return;
  const off = document.createElement('canvas');
  off.width = BAKED_MAP_W;
  off.height = BAKED_MAP_H;
  const ctx = off.getContext('2d');
  if (!ctx) return;
  cachedFullWorldCanvas = off;
  bakedImageData = ctx.createImageData(BAKED_MAP_W, BAKED_MAP_H);
  bakedRowsDone = 0;
}

function bakeRowsSlice(rowCount: number): boolean {
  initBakeBuffer();
  if (!cachedFullWorldCanvas || !bakedImageData) return true;
  const data = bakedImageData.data;
  const viewSpanX = WORLD_MAP_BOUNDS.spanX;
  const viewSpanZ = WORLD_MAP_BOUNDS.spanZ;
  const minX = WORLD_MAP_BOUNDS.minX;
  const minZ = WORLD_MAP_BOUNDS.minZ;
  const endRow = Math.min(BAKED_MAP_H, bakedRowsDone + rowCount);
  const shadeStep = Math.max(8, Math.round(viewSpanX / 550));

  for (let py = bakedRowsDone; py < endRow; py++) {
    const wz = minZ + (py / BAKED_MAP_H) * viewSpanZ;
    for (let px = 0; px < BAKED_MAP_W; px++) {
      const wx = minX + (px / BAKED_MAP_W) * viewSpanX;
      const [r, g, b] = sampleTerrainPixelRgb(wx, wz, shadeStep);
      const idx = (py * BAKED_MAP_W + px) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  bakedRowsDone = endRow;

  if (bakedRowsDone >= BAKED_MAP_H) {
    const ctx = cachedFullWorldCanvas.getContext('2d');
    ctx?.putImageData(bakedImageData, 0, 0);
    return true;
  }
  return false;
}

export function prewarmWorldTerrainCache() {
  if (typeof document === 'undefined' || prewarmScheduled) return;
  prewarmScheduled = true;
  const step = () => {
    const done = bakeRowsSlice(8);
    if (!done) {
      setTimeout(step, 32);
    }
  };
  setTimeout(step, 400);
}

function getBakedFullWorldCanvas(): HTMLCanvasElement | null {
  if (bakedRowsDone < BAKED_MAP_H) {
    bakeRowsSlice(BAKED_MAP_H);
  }
  return cachedFullWorldCanvas;
}

export function renderWorldTerrainViewport(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  centerX: number,
  centerZ: number,
  viewSpanX: number,
  exploredSet?: Set<string> | null
) {
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isFullWorld =
    centerX === WORLD_MAP_BOUNDS.centerX &&
    centerZ === WORLD_MAP_BOUNDS.centerZ &&
    Math.abs(viewSpanX - WORLD_MAP_BOUNDS.spanX) < 0.01;

  // Instant <1ms GPU blit when full map is already baked; avoid synchronous 500k-pixel stall on small minimap
  if (isFullWorld && !exploredSet) {
    if (bakedRowsDone >= BAKED_MAP_H && cachedFullWorldCanvas) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(cachedFullWorldCanvas, 0, 0, width, height);
      return;
    }
    if (width > 200) {
      const baked = getBakedFullWorldCanvas();
      if (baked) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(baked, 0, 0, width, height);
        return;
      }
    }
  }

  const img = ctx.createImageData(width, height);
  const data = img.data;
  const viewSpanZ = viewSpanX * (height / Math.max(1, width));
  const minX = centerX - viewSpanX * 0.5;
  const minZ = centerZ - viewSpanZ * 0.5;
  const shadeStep = Math.max(4, Math.round(viewSpanX / 360));

  for (let py = 0; py < height; py++) {
    const wz = minZ + (py / height) * viewSpanZ;
    for (let px = 0; px < width; px++) {
      const wx = minX + (px / width) * viewSpanX;
      const idx = (py * width + px) * 4;

      const exploreFactor = exploredSet ? getWorldPosExploreFactor(wx, wz, exploredSet) : 1;
      if (exploreFactor <= 0.015) {
        const wave = Math.sin(wx * 0.015 + wz * 0.012) * 2;
        data[idx] = 6;
        data[idx + 1] = Math.round(18 + wave);
        data[idx + 2] = Math.round(33 + wave * 1.5);
        data[idx + 3] = 255;
        continue;
      }

      let [r, g, b] = sampleTerrainPixelRgb(wx, wz, shadeStep);

      if (exploreFactor < 0.99) {
        const rimGlow = Math.sin(exploreFactor * Math.PI) * 28;
        r = Math.round(THREE.MathUtils.lerp(6, r, exploreFactor) + rimGlow * 0.25);
        g = Math.round(THREE.MathUtils.lerp(18, g, exploreFactor) + rimGlow * 0.75);
        b = Math.round(THREE.MathUtils.lerp(33, b, exploreFactor) + rimGlow * 0.95);
      }

      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
}

export function renderWorldTerrainToCanvas(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  exploredSet?: Set<string> | null
) {
  renderWorldTerrainViewport(
    canvas,
    width,
    height,
    WORLD_MAP_BOUNDS.centerX,
    WORLD_MAP_BOUNDS.centerZ,
    WORLD_MAP_BOUNDS.spanX,
    exploredSet ?? null
  );
}
