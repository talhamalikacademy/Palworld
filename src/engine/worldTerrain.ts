import * as THREE from 'three';
import {
  ISLANDS,
  IslandConfig,
  getCoreIslandCoords,
} from '../types/aether';

export const WORLD_MAP_BOUNDS = {
  minX: -1120,
  maxX: 1120,
  spanX: 2240,
  centerX: 0,
  minZ: -960,
  maxZ: 960,
  spanZ: 1920,
  centerZ: 0,
} as const;

export const EXPLORE_CELL_SIZE = 55;
export const EXPLORE_REVEAL_RADIUS = 195;
const EXPLORE_SOFT_INNER = 165;
const EXPLORE_SOFT_OUTER = 205;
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
const BUCKET_SIZE = 220;
const ISLAND_BUCKETS = new Map<string, IslandConfig[]>();

for (const isl of ISLANDS) {
  const minBx = Math.floor((isl.centerX - 240) / BUCKET_SIZE);
  const maxBx = Math.floor((isl.centerX + 240) / BUCKET_SIZE);
  const minBz = Math.floor((isl.centerZ - 240) / BUCKET_SIZE);
  const maxBz = Math.floor((isl.centerZ + 240) / BUCKET_SIZE);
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

const CINDER_PEAK_COORDS = getCoreIslandCoords('cinderpeak', -660, 420);
export const VOLCANO_X = CINDER_PEAK_COORDS.x - 10;
export const VOLCANO_Z = CINDER_PEAK_COORDS.z - 18;

const FROST_COORDS = getCoreIslandCoords('frostcrown', -90, -680);
export const FROST_LAKE_X = FROST_COORDS.x + 10;
export const FROST_LAKE_Z = FROST_COORDS.z - 42;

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

// Palpagos-style connected continental landmasses matching the reference satellite maps
interface ContinentLobe {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
}

const CONTINENT_LOBES: ContinentLobe[] = [
  // Central Connected Green Mainland (Emerald + Zephyr + Central Hills + Southern Archipelago)
  { cx: 0, cz: 10, rx: 300, rz: 255 },
  { cx: 155, cz: 215, rx: 250, rz: 205 },
  { cx: 245, cz: 40, rx: 230, rz: 205 },
  { cx: -210, cz: -135, rx: 230, rz: 215 },
  { cx: -215, cz: 75, rx: 210, rz: 185 },
  { cx: -260, cz: -340, rx: 230, rz: 195 },
  { cx: -115, cz: -290, rx: 195, rz: 170 },
  { cx: 315, cz: 325, rx: 205, rz: 185 },
  { cx: -90, cz: 410, rx: 195, rz: 170 },
  { cx: 65, cz: -420, rx: 200, rz: 170 },
  // East Lush Green & Bamboo Island Mass
  { cx: 530, cz: 85, rx: 255, rz: 225 },
  { cx: 625, cz: 240, rx: 210, rz: 180 },
  { cx: 445, cz: -95, rx: 185, rz: 165 },
  { cx: 465, cz: -310, rx: 180, rz: 160 },
  // Northern Snow Mountains (Astral Mountains) + Twin Green North Isles
  { cx: 115, cz: -655, rx: 310, rz: 255 },
  { cx: -165, cz: -630, rx: 245, rz: 210 },
  { cx: 295, cz: -565, rx: 250, rz: 215 },
  { cx: -355, cz: -580, rx: 165, rz: 150 },
  // Northeast Golden Desert Plateau
  { cx: 645, cz: -620, rx: 300, rz: 255 },
  { cx: 795, cz: -505, rx: 265, rz: 230 },
  // Southwest Huge Obsidian Volcanic Continent + Southern Sakurajima & Feybreak Isles
  { cx: -645, cz: 415, rx: 310, rz: 265 },
  { cx: -640, cz: 655, rx: 265, rz: 210 },
  { cx: -845, cz: 365, rx: 235, rz: 215 },
  { cx: -785, cz: 760, rx: 235, rz: 185 },
  // Mid-West Isle of Silence (Twilight Crystal Marsh)
  { cx: -470, cz: -210, rx: 230, rz: 205 },
  // Three Iconic Circular Sanctuary Ring Atolls (NW, South-Center, East)
  { cx: -780, cz: -460, rx: 92, rz: 88 },
  { cx: 160, cz: 695, rx: 95, rz: 88 },
  { cx: 925, cz: 75, rx: 88, rz: 82 },
];

// Winding Palpagos trails across the Spawn Cove, Plateau of Beginnings, Valley Bridges, and Continents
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
  [68, 18, 245, 45],
  [-76, -28, -210, -135],
  [-210, -135, -260, -340],
  [530, 85, 625, 240],
];

function terraceCurve(v: number, step: number, cliffSharpness = 0.58): number {
  const scaled = v / step;
  const base = Math.floor(scaled);
  const frac = scaled - base;
  const smooth = THREE.MathUtils.smoothstep(frac, cliffSharpness * 0.5, 1.0 - cliffSharpness * 0.12);
  return (base + smooth) * step;
}

export function isSakuraZone(x: number, z: number): number {
  const dNorth = Math.hypot(x + 125, z + 315) / 118;
  const dSouth = Math.hypot((x + 640) / 1.45, z - 715) / 135;
  const w = fbm2D(x * 0.015 + 3, z * 0.015 + 9) * 0.25;
  const s1 = Math.max(0, 1 - (dNorth + w));
  const s2 = Math.max(0, 1 - (dSouth + w));
  return Math.max(s1, s2);
}

export function isMagmaVein(x: number, z: number): boolean {
  if (x > -240 || z < 110) return false;
  const dVol = Math.hypot(x - VOLCANO_X, z - VOLCANO_Z);
  if (dVol < 26) return true;
  const dPool1 = Math.hypot(x + 545, z - 445);
  const dPool2 = Math.hypot(x + 745, z - 340);
  if (dPool1 < 19 || dPool2 < 15) return true;
  const vein1 = pointToSegmentDist2D(x, z, VOLCANO_X, VOLCANO_Z, -545, 445);
  const vein2 = pointToSegmentDist2D(x, z, VOLCANO_X, VOLCANO_Z, -745, 340);
  const vein3 = pointToSegmentDist2D(x, z, -545, 445, -495, 555);
  const jitter = (fbm2D(x * 0.05, z * 0.05) - 0.5) * 9;
  return Math.min(vein1, vein2, vein3) + jitter < 9.2;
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
      const dist = Math.hypot(x - isl.centerX, z - isl.centerZ) / 135;
      if (dist > 2.4) continue;
      const weight = Math.exp(-dist * dist * 1.45);
      w[isl.biomeKind] += weight;
      sum += weight;
    }
  }

  if (sum <= 1e-5) {
    if (z < -340 && x < 280) w.frost = 1;
    else if (z < -220 && x >= 280) w.desert = 1;
    else if (x < -250 && z > 60) w.cinder = 1;
    else if (x < -400 && z <= 60) w.twilight = 1;
    else if (x > 330) w.jade = 1;
    else if (x < -120) w.zephyr = 1;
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

  if (bestDistSq < 340 * 340) return best;

  return {
    id: 'open_sea',
    name: 'Palpagos Sea',
    subtitle: 'Outer Archipelago Waters',
    biomeKind: 'zephyr',
    col: 0,
    row: 0,
    clusterId: -1,
    clusterSize: 0,
    centerX: Math.round(x),
    centerZ: Math.round(z),
    radius: 120,
    baseElevation: 0,
    levelRange: [25, 60],
    mapColor: '#38bdf8',
    accentColor: '#7dd3fc',
  };
}

export function sampleContinentGroundHeight(x: number, z: number): number {
  const warpedX = x + (fbm2D(x * 0.0055 + 11, z * 0.0055) - 0.5) * 62;
  const warpedZ = z + (fbm2D(x * 0.0055, z * 0.0055 + 23) - 0.5) * 62;

  // 1. Evaluate Palpagos Continental Lobes
  let minNorm = 2.0;
  for (let i = 0; i < CONTINENT_LOBES.length; i++) {
    const lobe = CONTINENT_LOBES[i];
    const dNorm = Math.hypot((warpedX - lobe.cx) / lobe.rx, (warpedZ - lobe.cz) / lobe.rz);
    if (dNorm < minNorm) minNorm = dNorm;
  }

  // 2. Also ensure every one of the 110 country points sits on solid ground
  const candidates = getCandidateIslands(warpedX, warpedZ);
  if (candidates) {
    for (let i = 0; i < candidates.length; i++) {
      const isl = candidates[i];
      const dNorm = Math.hypot(warpedX - isl.centerX, warpedZ - isl.centerZ) / (isl.radius * 1.15);
      if (dNorm < minNorm) minNorm = dNorm;
    }
  }

  // Natural fjords, coves & narrow channels between mainlands
  let landMask = 0;
  if (minNorm < 1.18) {
    const bayNoise = fbm2D(x * 0.0062 + 41, z * 0.0062 + 19);
    const edgeFade = THREE.MathUtils.smoothstep(minNorm, 0.78, 1.08);
    landMask = THREE.MathUtils.clamp(1 - edgeFade - Math.max(0, bayNoise - 0.8) * 0.75, 0, 1);
  }

  // Narrow scenic waterways/straits slicing cleanly between continents like Palpagos Islands
  if (x > 305 && x < 405 && z > -260 && z < 340) {
    const straitWave = Math.sin(z * 0.025) * 18;
    const dStrait = Math.abs(x - (355 + straitWave));
    if (dStrait < 24) {
      landMask *= THREE.MathUtils.smoothstep(dStrait, 10, 24);
    }
  }

  // Channel separating SW Volcanic Continent from the Central Mainland
  if (x > -435 && x < -315 && z > 85 && z < 560) {
    const volcWave = Math.cos(z * 0.022) * 16;
    const dChan = Math.abs(x - (-375 + volcWave));
    if (dChan < 28) {
      landMask *= THREE.MathUtils.smoothstep(dChan, 12, 28);
    }
  }

  if (landMask <= 0.001) {
    return -4.6 + fbm2D(x * 0.02, z * 0.02) * 1.2;
  }

  const w = getBiomeWeights(x, z);
  const macroNoise = fbm2D(x * 0.0095, z * 0.0095);
  const ridgeRaw = 1 - Math.abs(fbm2D(x * 0.014 + 31, z * 0.014 - 19) * 2 - 1);
  const ridgeVal = Math.pow(THREE.MathUtils.clamp(ridgeRaw, 0, 1), 1.65);
  const detailNoise = fbm2D(x * 0.045 + 5, z * 0.045 + 9);

  // Sculpt dramatic terraced continental plateaus, valleys & craggy ridges
  const rawHills =
    landMask * (7.6 + macroNoise * 18.5 + ridgeVal * 12.0 + detailNoise * 2.6);
  const tieredHills = terraceCurve(Math.max(0, rawHills), 5.6, 0.56);
  let h = -3.4 + THREE.MathUtils.lerp(rawHills, tieredHills, 0.62);

  if (w.zephyr > 0.2) {
    h += THREE.MathUtils.smoothstep(macroNoise, 0.34, 0.84) * 15.5 * w.zephyr;
  }
  if (w.desert > 0.25) {
    const duneWave = Math.sin(x * 0.048 + z * 0.026) * 4.2 + Math.cos(z * 0.058) * 2.1;
    h += duneWave * w.desert;
  }
  if (w.jade > 0.25) {
    const rawTier = terraceCurve(h, 4.2, 0.65);
    h = THREE.MathUtils.lerp(h, rawTier, w.jade * 0.58);
  }
  if (w.frost > 0.2) {
    h += Math.max(0, macroNoise - 0.32) * 26.0 * w.frost;
  }
  if (w.cinder > 0.25) {
    h += Math.max(0, macroNoise - 0.28) * 24.0 * w.cinder;
  }

  // Prominent Mountain Peaks & Highland Ridges for Boss Habitats & Distant Vistas
  const highlandD = Math.hypot(x + 134, z + 116);
  if (highlandD < 58) {
    h += Math.pow(1 - highlandD / 58, 1.35) * 19.5;
  }
  const cloudPeakD = Math.hypot(x + 260, z + 340);
  if (cloudPeakD < 86) {
    h += Math.pow(1 - cloudPeakD / 86, 1.38) * 29.0;
  }
  const astralPeakD = Math.hypot(x - 115, z + 655);
  if (astralPeakD < 96) {
    h += Math.pow(1 - astralPeakD / 96, 1.35) * 26.0;
  }

  // Cinderpeak Volcano Peak & Magma Basin (towering jagged horizon silhouette)
  const volDist = Math.hypot(x - VOLCANO_X, z - VOLCANO_Z);
  if (volDist < 115) {
    const cone = Math.max(0, 1 - volDist / 96) * 48;
    const crater = volDist < 22 ? (22 - volDist) * 1.15 : 0;
    h += cone - crater;
  }

  // Frostcrown Frozen Crater Lake
  const frostLakeD = Math.hypot(x - FROST_LAKE_X, z - FROST_LAKE_Z);
  if (frostLakeD < 52) {
    const lakeMask = 1 - THREE.MathUtils.smoothstep(frostLakeD, 24, 52);
    h = THREE.MathUtils.lerp(h, 2.2, lakeMask);
  }

  // Sunspire Desert Oasis
  const oasisD = Math.hypot(x - 740, z + 660);
  if (oasisD < 32) {
    const oMask = 1 - THREE.MathUtils.smoothstep(oasisD, 14, 32);
    h = THREE.MathUtils.lerp(h, -1.6, oMask);
  }

  // Willow Mist Lake at (145, 195)
  const willowLakeD = Math.hypot(x - 145, z - 195);
  if (willowLakeD < 26) {
    const wlMask = 1 - THREE.MathUtils.smoothstep(willowLakeD, 11, 26);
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
  const jadePondD = Math.hypot(x - 555, z - 115);
  if (jadePondD < 26) {
    const jpMask = 1 - THREE.MathUtils.smoothstep(jadePondD, 10, 26);
    h = THREE.MathUtils.lerp(h, -1.45, jpMask);
  }

  // =========================================================================
  // STARTER CONTINENT GEOGRAPHY (Screenshots 2-5):
  // Spawn Sandy Cove (z: 48..84) -> Ruined Colonnade Stair Pass (z: 20..48) ->
  // Plateau of Beginnings Overlook (y=11.4m, z: -24..22) -> Steep Drop into
  // Deep Lush Emerald Valley (y~3.2m, z: -48..-205) + Winding River & Bridges!
  // =========================================================================
  if (x > -175 && x < 175 && z > -215 && z < 115) {
    // 1. Deep Emerald Valley floor north of the Plateau (z: -48..-200)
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

    // 2. Plateau of Beginnings (elevated cliff overlook at y = 11.4m)
    const platW = 1 - THREE.MathUtils.smoothstep(Math.abs(x), 24, 46);
    const platN = 1 - THREE.MathUtils.smoothstep(-z, 18, 34);
    const platS = 1 - THREE.MathUtils.smoothstep(z, 18, 32);
    const plateauMask = platW * platN * platS;
    if (plateauMask > 0.001) {
      h = THREE.MathUtils.lerp(h, 11.4, plateauMask);
    }

    // 3. Flanking Craggy Cliffs beside the Colonnade Pass (West x:-44..-10, East x:10..44, z: 6..46)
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

    // 4. Spawn Beach / Cove south of cliffs (z: 46..86, x: -38..38)
    const coveZ =
      THREE.MathUtils.smoothstep(z, 40, 50) * (1 - THREE.MathUtils.smoothstep(z, 76, 98));
    const coveX = 1 - THREE.MathUtils.smoothstep(Math.abs(x), 22, 48);
    const coveMask = coveZ * coveX;
    if (coveMask > 0.001) {
      const beachSlope = THREE.MathUtils.clamp(1.9 - Math.max(0, z - 53) * 0.145, -2.4, 2.2);
      h = THREE.MathUtils.lerp(h, beachSlope, coveMask);
    }

    // 5. Colonnade Gorge Ascent Ramp (x: -9..9, z: 48 -> 20 rising smoothly 1.7m -> 11.4m)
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

    // 6. Climbable East Switchback Trail from Plateau (14, 12) -> (46, -42) -> (34, -76) -> Valley (46, -102)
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

    // 7. Emerald Valley River curving across valley floor (-185, -112) -> (-34, -98) -> (46, -107) -> (185, -94)
    const rSeg1 = pointToSegmentDist2D(x, z, -185, -112, -34, -98);
    const rSeg2 = pointToSegmentDist2D(x, z, -34, -98, 46, -107);
    const rSeg3 = pointToSegmentDist2D(x, z, 46, -107, 185, -94);
    const valRiverD = Math.min(rSeg1, rSeg2, rSeg3);
    if (valRiverD < 11.5) {
      const vrMask = 1 - THREE.MathUtils.smoothstep(valRiverD, 3.6, 11.5);
      h = THREE.MathUtils.lerp(h, -1.75, vrMask);
    }

    // 8. Level pads for Starter Stranger Camps & Hillside Cave
    const eastCampBlend = 1 - THREE.MathUtils.smoothstep(Math.hypot(x - 68, z - 18), 12, 24);
    h = THREE.MathUtils.lerp(h, 10.6, eastCampBlend);

    const westCampBlend = 1 - THREE.MathUtils.smoothstep(Math.hypot(x + 76, z + 28), 12, 24);
    h = THREE.MathUtils.lerp(h, 11.2, westCampBlend);

    const caveLedgeBlend = 1 - THREE.MathUtils.smoothstep(Math.hypot(x - 106, z + 68), 10, 20);
    h = THREE.MathUtils.lerp(h, 11.6, caveLedgeBlend);

    // 9. Scenic Emerald Pond at (-38, 46) & outlet stream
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
const BAKED_MAP_H = 440;
let cachedFullWorldCanvas: HTMLCanvasElement | null = null;
let bakedRowsDone = 0;
let bakedImageData: ImageData | null = null;
let prewarmScheduled = false;

function sampleTerrainPixelRgb(wx: number, wz: number): [number, number, number] {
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
    const hx = sampleContinentGroundHeight(wx + 6, wz);
    const hz = sampleContinentGroundHeight(wx, wz + 6);
    const hillShade = THREE.MathUtils.clamp(0.92 + (h - hx) * 0.032 + (h - hz) * 0.028, 0.58, 1.24);

    const sakura = isSakuraZone(wx, wz);
    const feybreakZone = THREE.MathUtils.clamp(1 - Math.hypot((wx + 785) / 1.15, wz - 790) / 185, 0, 1);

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
        const fAmber = wx > -760 ? 0.55 : 0;
        const fbR = fAmber > 0 ? 196 : 118;
        const fbG = fAmber > 0 ? 148 : 68;
        const fbB = fAmber > 0 ? 72 : 162;
        const fbBlend = Math.min(0.85, feybreakZone);
        r = Math.round(THREE.MathUtils.lerp(r, fbR * hillShade, fbBlend));
        g = Math.round(THREE.MathUtils.lerp(g, fbG * hillShade, fbBlend));
        b = Math.round(THREE.MathUtils.lerp(b, fbB * hillShade, fbBlend));
      }

      if (Math.hypot(wx - FROST_LAKE_X, wz - FROST_LAKE_Z) < 28) {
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
  const viewSpanZ = viewSpanX * (BAKED_MAP_H / BAKED_MAP_W);
  const minX = -viewSpanX * 0.5;
  const minZ = -viewSpanZ * 0.5;
  const endRow = Math.min(BAKED_MAP_H, bakedRowsDone + rowCount);

  for (let py = bakedRowsDone; py < endRow; py++) {
    const wz = minZ + (py / BAKED_MAP_H) * viewSpanZ;
    for (let px = 0; px < BAKED_MAP_W; px++) {
      const wx = minX + (px / BAKED_MAP_W) * viewSpanX;
      const [r, g, b] = sampleTerrainPixelRgb(wx, wz);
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
    centerX === 0 &&
    centerZ === 0 &&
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

      let [r, g, b] = sampleTerrainPixelRgb(wx, wz);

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
  renderWorldTerrainViewport(canvas, width, height, 0, 0, WORLD_MAP_BOUNDS.spanX, exploredSet ?? null);
}
