import * as THREE from 'three';
import {
  ISLANDS,
  IslandConfig,
  SNOW_RING_CENTER_X,
  SNOW_RING_CENTER_Z,
  SNOW_RING_INNER_R,
  SNOW_RING_OUTER_R,
  getCoreIslandCoords,
} from '../types/aether';

export const WORLD_MAP_BOUNDS = {
  minX: -11500,
  maxX: 11500,
  spanX: 23000,
  centerX: 0,
  minZ: -11500,
  maxZ: 10500,
  spanZ: 22000,
  centerZ: -500,
} as const;

export const SAKURA_MAP_BOUNDS = {
  minX: -2800,
  maxX: 2800,
  spanX: 5600,
  centerX: 0,
  minZ: -2900,
  maxZ: 2100,
  spanZ: 5000,
  centerZ: -400,
} as const;

const STARTER_TILE_BOUNDS = {
  minX: -3600,
  maxX: 3600,
  spanX: 7200,
  minZ: -3600,
  maxZ: 2800,
  spanZ: 6400,
} as const;

export const EXPLORE_CELL_SIZE = 100;
export const EXPLORE_REVEAL_RADIUS = 175;
const EXPLORE_SOFT_INNER = 110;
const EXPLORE_SOFT_OUTER = 185;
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

// O(1) Spatial Hash Grid over all islands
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

const CINDER_PEAK_COORDS = getCoreIslandCoords('cinderpeak', -7600, 6200);
export const VOLCANO_X = CINDER_PEAK_COORDS.x - 45;
export const VOLCANO_Z = CINDER_PEAK_COORDS.z - 65;

const FROST_COORDS = getCoreIslandCoords('frostcrown', 600, -7800);
export const FROST_LAKE_X = FROST_COORDS.x + 55;
export const FROST_LAKE_Z = FROST_COORDS.z - 180;

const DESERT_COORDS = getCoreIslandCoords('sunspire_desert', 8200, -2200);
export const DESERT_OASIS_X = DESERT_COORDS.x + 180;
export const DESERT_OASIS_Z = DESERT_COORDS.z - 150;

export const JADE_POND_X = 620;
export const JADE_POND_Z = 480;

export const OASIS_SANCTUARY_X = 0;
export const OASIS_SANCTUARY_Z = -620;

export const DESOLATE_CHURCH_X = -210;
export const DESOLATE_CHURCH_Z = -685;

export const WATERFALL_RANCH_X = -255;
export const WATERFALL_RANCH_Z = 38;

export const SLANTED_SPIRE_X = -435;
export const SLANTED_SPIRE_Z = -215;

export const GOLD_MOUNTAIN_X = 240;
export const GOLD_MOUNTAIN_Z = 95;

// Four new reference-image landmarks & scenic lakes filling South, SW, West & NW seamlessly
export const SOUTH_FALLS_LAKE_X = -40;
export const SOUTH_FALLS_LAKE_Z = 620;
export const SOUTH_FALLS_LAKE_R = 88;

export const SW_PINE_LAKE_X = -980;
export const SW_PINE_LAKE_Z = 820;
export const SW_PINE_LAKE_R = 78;

export const SW_PINE_VALLEY_X = -820;
export const SW_PINE_VALLEY_Z = 660;

export const TEMPLE_RUINS_X = -1080;
export const TEMPLE_RUINS_Z = -260;

export const WEST_MIRROR_LAKE_X = -1080;
export const WEST_MIRROR_LAKE_Z = -355;
export const WEST_MIRROR_LAKE_R = 52;

export const SKYFANG_SPIRE_X = -860;
export const SKYFANG_SPIRE_Z = -940;

export const NW_SPIRE_LAKE_X = -780;
export const NW_SPIRE_LAKE_Z = -840;
export const NW_SPIRE_LAKE_R = 64;

export const NE_AZURE_LAKE_X = 880;
export const NE_AZURE_LAKE_Z = -360;
export const NE_AZURE_LAKE_R = 58;

// 4 New Uploaded Reference-Image Villages + Extra Fun South Harbor Village (NO black mountains!)
export const AUTUMN_MARKET_X = -420; // Image 1: SW Autumn Market Camp
export const AUTUMN_MARKET_Z = 740;

export const CLIFFSIDE_CITADEL_X = -1160; // Image 2: NW Suncrest Cliffside Citadel Town
export const CLIFFSIDE_CITADEL_Z = -680;

export const BLOSSOM_MANOR_X = -640; // Image 3: NW Grand Sakura Manor Shrine
export const BLOSSOM_MANOR_Z = -1180;

export const SAKURA_PROMENADE_X = 220; // Image 4: South Sakura Torii Promenade
export const SAKURA_PROMENADE_Z = 880;

export const SOUTH_HARBOR_X = -320; // Extra Fun South Coastal Harbor Village
export const SOUTH_HARBOR_Z = 1020;

export interface WorldLakeSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  islandId: 'emerald_ruins' | 'frostcrown' | 'sunspire_desert';
  note: string;
}

export const WORLD_LAKES: readonly WorldLakeSpec[] = [
  { id: 'lake_blue_jade', name: 'Blue Jade Lake', x: JADE_POND_X, z: JADE_POND_Z, radius: 74, islandId: 'emerald_ruins', note: 'Bamboo marsh lake · Sky Dragon' },
  { id: 'lake_waterfall_ranch', name: 'Waterfall Lagoon', x: WATERFALL_RANCH_X, z: WATERFALL_RANCH_Z, radius: 44, islandId: 'emerald_ruins', note: 'West of spawn · Water Pals' },
  { id: 'lake_south_falls', name: 'Twin Falls Mirror Lake', x: SOUTH_FALLS_LAKE_X, z: SOUTH_FALLS_LAKE_Z, radius: SOUTH_FALLS_LAKE_R, islandId: 'emerald_ruins', note: 'South waterfall canyon & lighthouse' },
  { id: 'lake_sw_pine', name: 'Amber Pine Lake', x: SW_PINE_LAKE_X, z: SW_PINE_LAKE_Z, radius: SW_PINE_LAKE_R, islandId: 'emerald_ruins', note: 'SW golden autumn pine valley' },
  { id: 'lake_west_temple', name: 'Temple Mirror Pool', x: WEST_MIRROR_LAKE_X, z: WEST_MIRROR_LAKE_Z, radius: WEST_MIRROR_LAKE_R, islandId: 'emerald_ruins', note: 'West carved sandstone ruins pool' },
  { id: 'lake_nw_spire', name: 'Skyfang Spire Lake', x: NW_SPIRE_LAKE_X, z: NW_SPIRE_LAKE_Z, radius: NW_SPIRE_LAKE_R, islandId: 'emerald_ruins', note: 'NW cliff spire reflection lake' },
  { id: 'lake_ne_azure', name: 'Azure Highland Lake', x: NE_AZURE_LAKE_X, z: NE_AZURE_LAKE_Z, radius: NE_AZURE_LAKE_R, islandId: 'emerald_ruins', note: 'NE highland scenic lake' },
  { id: 'lake_oasis', name: 'Green Oasis Lagoon', x: OASIS_SANCTUARY_X, z: OASIS_SANCTUARY_Z, radius: 66, islandId: 'emerald_ruins', note: 'Oasis town crescent lagoon' },
  { id: 'lake_frost', name: 'Frostcrown Ice Lake', x: FROST_LAKE_X, z: FROST_LAKE_Z, radius: 68, islandId: 'frostcrown', note: 'Frozen alpine crater lake' },
  { id: 'lake_desert', name: 'Sunspire Oasis Pool', x: DESERT_OASIS_X, z: DESERT_OASIS_Z, radius: 52, islandId: 'sunspire_desert', note: 'Desert emerald spring oasis' },
];

// Terraced coastal red-sandstone coal mesa islands & capes (modeled after coastal sandstone ore cliffs)
export const REDROCK_MESAS: readonly {
  id: string;
  name: string;
  x: number;
  z: number;
  scale: number;
  waterIsland?: boolean;
}[] = [
  { id: 'redrock_main', name: 'Redrock Coal Mesa', x: 640, z: -660, scale: 1.0 },
  { id: 'amber_cape', name: 'SW Sandstone Water Isle', x: -460, z: 360, scale: 0.96, waterIsland: true },
  { id: 'west_mesa_isle', name: 'West Sandstone Coal Isle', x: -790, z: -90, scale: 1.02, waterIsland: true },
  { id: 'nw_mesa_isle', name: 'NW Sandstone Water Isle', x: -640, z: -560, scale: 0.98, waterIsland: true },
  { id: 'sunstone_isle', name: 'Sunstone Ore Cape', x: 780, z: -80, scale: 0.84 },
];

export interface RockyBuildSite {
  id: string;
  name: string;
  region: 'emerald_outer' | 'frostcrown' | 'cinderpeak' | 'sunspire_desert';
  x: number;
  z: number;
  rIn: number;
  rOut: number;
  targetH: number;
  pillarCount: number;
  pillarHeight: number;
  seed: number;
  baseColorHex: number;
  accentColorHex: number;
  pillarColorHex: number;
  capColorHex: number;
  needsSolidBase?: boolean;
}

// 14 wide, ~1-mile-apart flat solid rocky lands with distinct unique colors for easy base building
export const ROCKY_BUILD_SITES: readonly RockyBuildSite[] = [
  // Ring 1 (~1.3–2.1 km apart)
  { id: 'rocky_east_bastion', name: 'East Charcoal Basalt', region: 'emerald_outer', x: 1460, z: 120, rIn: 86, rOut: 132, targetH: 5.4, pillarCount: 10, pillarHeight: 16, seed: 1, baseColorHex: 0x3b3f47, accentColorHex: 0x5c6370, pillarColorHex: 0x2f333a, capColorHex: 0x6f7785 },
  { id: 'rocky_north_cape', name: 'North Ivory Limestone', region: 'emerald_outer', x: 880, z: -1360, rIn: 86, rOut: 132, targetH: 6.0, pillarCount: 10, pillarHeight: 16, seed: 2, baseColorHex: 0xd8d2c5, accentColorHex: 0xb6afa0, pillarColorHex: 0xe3ddd1, capColorHex: 0xa69f90 },
  { id: 'rocky_south_promontory', name: 'South Terracotta Redrock', region: 'emerald_outer', x: 640, z: 1280, rIn: 84, rOut: 130, targetH: 5.2, pillarCount: 10, pillarHeight: 15, seed: 3, baseColorHex: 0xb85d43, accentColorHex: 0x873b27, pillarColorHex: 0xc96b4f, capColorHex: 0x703020 },
  { id: 'rocky_west_shelf', name: 'West Blue-Slate Rockyard', region: 'emerald_outer', x: -1580, z: 260, rIn: 84, rOut: 130, targetH: 5.6, pillarCount: 10, pillarHeight: 16, seed: 4, baseColorHex: 0x5a6b7d, accentColorHex: 0x3c4b5c, pillarColorHex: 0x6c7f94, capColorHex: 0x2f3d4d },
  { id: 'rocky_nw_quarry', name: 'NW Obsidian Violet', region: 'emerald_outer', x: -1620, z: -1460, rIn: 82, rOut: 128, targetH: 5.8, pillarCount: 8, pillarHeight: 15, seed: 5, baseColorHex: 0x322c42, accentColorHex: 0x554b6e, pillarColorHex: 0x262033, capColorHex: 0x6d5f8f },
  // Ring 2 (~1 full mile / 2,600–3,200 units away from center, spaced far apart around the archipelago!)
  { id: 'rocky_far_east_amber', name: 'Far East Amber Mesa', region: 'emerald_outer', x: 2960, z: -880, rIn: 96, rOut: 148, targetH: 6.4, pillarCount: 12, pillarHeight: 18, seed: 9, baseColorHex: 0xd6a34a, accentColorHex: 0xa17123, pillarColorHex: 0xe3b664, capColorHex: 0x7d5517, needsSolidBase: true },
  { id: 'rocky_far_north_jade', name: 'Far North Jade Granite', region: 'emerald_outer', x: -240, z: -2920, rIn: 96, rOut: 148, targetH: 6.2, pillarCount: 12, pillarHeight: 18, seed: 10, baseColorHex: 0x6aa392, accentColorHex: 0x417063, pillarColorHex: 0x81baa8, capColorHex: 0x2f544a, needsSolidBase: true },
  { id: 'rocky_far_south_ochre', name: 'Far South Ochre Flats', region: 'emerald_outer', x: -1420, z: 2420, rIn: 94, rOut: 146, targetH: 5.8, pillarCount: 10, pillarHeight: 17, seed: 11, baseColorHex: 0xcfa948, accentColorHex: 0x947323, pillarColorHex: 0xdec06a, capColorHex: 0x705518, needsSolidBase: true },
  { id: 'rocky_far_west_crimson', name: 'Far West Crimson Ironstone', region: 'emerald_outer', x: -3020, z: -380, rIn: 96, rOut: 148, targetH: 6.6, pillarCount: 12, pillarHeight: 18, seed: 12, baseColorHex: 0x8f3838, accentColorHex: 0x591e1e, pillarColorHex: 0xa84a4a, capColorHex: 0x421414, needsSolidBase: true },
  // Outer Continent Colored Solid Rocky Lands
  { id: 'rocky_frost_terrace', name: 'Frost Glacial Marble', region: 'frostcrown', x: 1220, z: -7260, rIn: 88, rOut: 136, targetH: 7.4, pillarCount: 10, pillarHeight: 17, seed: 6, baseColorHex: 0xcbe5f2, accentColorHex: 0x86b2c9, pillarColorHex: 0xdff2fc, capColorHex: 0x6794ad },
  { id: 'rocky_frost_dark_slate', name: 'Frost Midnight Slate', region: 'frostcrown', x: -1480, z: -8200, rIn: 92, rOut: 142, targetH: 7.6, pillarCount: 10, pillarHeight: 18, seed: 13, baseColorHex: 0x3b4b5e, accentColorHex: 0x222d3b, pillarColorHex: 0x4f647d, capColorHex: 0x7aa2c2, needsSolidBase: true },
  { id: 'rocky_cinder_flat', name: 'Cinder Volcanic Blackrock', region: 'cinderpeak', x: -6920, z: 6820, rIn: 88, rOut: 136, targetH: 7.8, pillarCount: 10, pillarHeight: 17, seed: 7, baseColorHex: 0x2b2528, accentColorHex: 0x5c3024, pillarColorHex: 0x1e1a1c, capColorHex: 0x9c4228 },
  { id: 'rocky_cinder_rust', name: 'Cinder Copper-Rust Slab', region: 'cinderpeak', x: -8850, z: 5600, rIn: 92, rOut: 142, targetH: 7.5, pillarCount: 10, pillarHeight: 18, seed: 14, baseColorHex: 0xa64b2a, accentColorHex: 0x662916, pillarColorHex: 0xc25f38, capColorHex: 0x4a1c0e, needsSolidBase: true },
  { id: 'rocky_desert_mesa', name: 'Sunspire Rose Quartz', region: 'sunspire_desert', x: 7520, z: -2860, rIn: 88, rOut: 136, targetH: 6.8, pillarCount: 10, pillarHeight: 16, seed: 8, baseColorHex: 0xd9a098, accentColorHex: 0xa66a64, pillarColorHex: 0xe8b5ad, capColorHex: 0x87504b },
];

export function getRockyBuildSiteInfo(x: number, z: number): { mask: number; site: RockyBuildSite | null } {
  let maxM = 0;
  let bestSite: RockyBuildSite | null = null;
  for (let i = 0; i < ROCKY_BUILD_SITES.length; i++) {
    const s = ROCKY_BUILD_SITES[i];
    const dx = x - s.x;
    const dz = z - s.z;
    const outer = s.rOut;
    if (dx > outer || dx < -outer || dz > outer || dz < -outer) continue;
    const d = Math.hypot(dx, dz);
    if (d < outer) {
      const m = d <= s.rIn ? 1 : 1 - THREE.MathUtils.smoothstep(d, s.rIn, outer);
      if (m > maxM) {
        maxM = m;
        bestSite = s;
      }
    }
  }
  return { mask: maxM, site: bestSite };
}

export function getRockyBuildSiteMask(x: number, z: number): number {
  return getRockyBuildSiteInfo(x, z).mask;
}

export interface MudRockMountain {
  id: string;
  name: string;
  x: number;
  z: number;
  rBase: number;
  peakH: number;
  ledgeH: number;
  rampAngle: number; // Direction (radians) facing outward for the easy walkable yellow-mud ramp & cave mouth
  seed: number;
}

// Accessible Grey Rock & Yellow Mud Mountains where flying Pals perch outside caves & ledges for easy capture
export const MUD_ROCK_MOUNTAINS: readonly MudRockMountain[] = [
  { id: 'mud_rock_ne', name: 'Ochre Wing Peak', x: 155, z: -260, rBase: 76, peakH: 25, ledgeH: 10.5, rampAngle: Math.PI * 0.5, seed: 11 },
  { id: 'mud_rock_nw', name: 'Slate Mud Ridge', x: -285, z: -185, rBase: 82, peakH: 27, ledgeH: 11.5, rampAngle: Math.PI * 0.25, seed: 22 },
  { id: 'mud_rock_se', name: 'Amber Cliff Crag', x: 390, z: 260, rBase: 86, peakH: 29, ledgeH: 12.0, rampAngle: -Math.PI * 0.65, seed: 33 },
  { id: 'mud_rock_far_n', name: 'Skywing Mud Crag', x: -45, z: -520, rBase: 92, peakH: 34, ledgeH: 14.0, rampAngle: Math.PI * 0.5, seed: 44 },
];

export function getMudRockMountainPerchPos(m: MudRockMountain): { x: number; z: number; caveX: number; caveZ: number; rampX: number; rampZ: number } {
  const cos = Math.cos(m.rampAngle);
  const sin = Math.sin(m.rampAngle);
  const ledgeDist = m.rBase * 0.48;
  const caveDist = m.rBase * 0.26;
  const rampDist = m.rBase * 0.85;
  return {
    x: m.x + cos * ledgeDist,
    z: m.z + sin * ledgeDist,
    caveX: m.x + cos * caveDist,
    caveZ: m.z + sin * caveDist,
    rampX: m.x + cos * rampDist,
    rampZ: m.z + sin * rampDist,
  };
}

export function getMudRockMountainMask(x: number, z: number): { mask: number; mudMix: number; ledgeMix: number } {
  let maxMask = 0;
  let mudMix = 0;
  let ledgeMix = 0;
  for (let i = 0; i < MUD_ROCK_MOUNTAINS.length; i++) {
    const m = MUD_ROCK_MOUNTAINS[i];
    const dx = x - m.x;
    const dz = z - m.z;
    if (dx > m.rBase || dx < -m.rBase || dz > m.rBase || dz < -m.rBase) continue;
    const d = Math.hypot(dx, dz);
    if (d >= m.rBase) continue;
    const t = 1 - d / m.rBase;
    const mask = THREE.MathUtils.smoothstep(t, 0, 0.28);
    const cos = Math.cos(m.rampAngle);
    const sin = Math.sin(m.rampAngle);
    const along = dx * cos + dz * sin;
    const side = Math.abs(-dx * sin + dz * cos);
    const inRamp = along > 0 && along < m.rBase && side < m.rBase * 0.34;
    const rampF = inRamp ? (1 - THREE.MathUtils.smoothstep(side, m.rBase * 0.14, m.rBase * 0.34)) : 0;
    const perch = getMudRockMountainPerchPos(m);
    const perchD = Math.hypot(x - perch.x, z - perch.z);
    const ledgeF = 1 - THREE.MathUtils.smoothstep(perchD, 12, 26);
    const strata = fbm2D(x * 0.06 + m.seed * 3.1, z * 0.06 - m.seed * 2.3);
    const localMud = THREE.MathUtils.clamp(
      rampF * 0.92 + ledgeF * 0.65 + (strata > 0.44 ? (strata - 0.44) * 1.9 : 0) * (1 - Math.max(0, t - 0.62) * 2.2),
      0,
      1
    );
    if (mask > maxMask) {
      maxMask = mask;
      mudMix = localMud;
      ledgeMix = ledgeF;
    }
  }
  return { mask: maxMask, mudMix, ledgeMix };
}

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

// Compact meaningful continents — removes vast empty wasteland plains while keeping every village, mesa & shrine lush
const CONTINENT_LOBES: ContinentLobe[] = [
  // 1. Starter Heartland, Green Village, Guardian Oasis & Stone Fort
  { cx: -20, cz: -140, rx: 640, rz: 580 },
  { cx: 0, cz: -780, rx: 380, rz: 480 }, // Guardian Oasis -> Sand Guard Boss -> Giant Tree North Cape
  { cx: 360, cz: -340, rx: 320, rz: 280 }, // Eastern Stone Fort Peninsula
  // 2. Terraced Coastal Red-Sandstone Coal Mesas & SW/W/NW Water Islands (surrounded by turquoise sea)
  { cx: 640, cz: -660, rx: 145, rz: 135 }, // Redrock Coal Mesa
  { cx: -460, cz: 360, rx: 135, rz: 125 }, // SW Sandstone Water Isle
  { cx: -790, cz: -90, rx: 140, rz: 130 }, // West Sandstone Coal Isle
  { cx: -640, cz: -560, rx: 135, rz: 125 }, // NW Sandstone Water Isle
  { cx: -700, cz: 20, rx: 68, rz: 64 }, // West Reef Satellite Islet
  { cx: -510, cz: -440, rx: 72, rz: 66 }, // Northwest Reef Satellite Islet
  { cx: 780, cz: -80, rx: 130, rz: 120 }, // Sunstone Ore Cape
  // 3. Green Haven Coastal & Mountain POIs (tight sculpted peninsulas — zero dead filler land)
  { cx: -980, cz: -1480, rx: 430, rz: 390 }, // Sakura Torii Coast
  { cx: -1280, cz: -1040, rx: 410, rz: 380 }, // Goldenpine Anubis Peaks
  { cx: -840, cz: -940, rx: 430, rz: 400 }, // NW Skyfang Cliff Spire & Mirror Lake (Image 1)
  { cx: -1120, cz: -280, rx: 460, rz: 380 }, // West Carved Sandstone Temple Ruins & Pool (Image 2)
  { cx: -40, cz: 580, rx: 480, rz: 420 }, // South Twin Falls Canyon, Mirror Lake & Lighthouse (Image 3)
  { cx: -920, cz: 760, rx: 540, rz: 460 }, // SW Goldenpine Autumn Trail Valley & Amber Pine Lake (Image 4)
  { cx: -700, cz: 180, rx: 380, rz: 340 }, // Westbridge Timber Stockade
  { cx: -1450, cz: -300, rx: 360, rz: 340 }, // Western Pink-Sand Cove
  { cx: -1620, cz: 860, rx: 400, rz: 360 }, // Crimson Canyon Outpost
  { cx: 620, cz: 460, rx: 460, rz: 380 }, // Turquoise Marsh Delta & Stilt Village
  { cx: 1340, cz: 940, rx: 380, rz: 340 }, // Cascade Gorge Fortress
  { cx: 1220, cz: -720, rx: 380, rz: 330 }, // Coral Tide Resort Cove
  { cx: 880, cz: -360, rx: 280, rz: 250 }, // NE Azure Highland Lake Peninsula
  // New NW, SW & Expanded South Landmasses (clean sunlit hills, zero black mountain walls!)
  { cx: -420, cz: 740, rx: 360, rz: 320 }, // Image 1: SW Autumn Market Camp
  { cx: -1160, cz: -680, rx: 360, rz: 330 }, // Image 2: NW Suncrest Cliffside Citadel Town
  { cx: -640, cz: -1180, rx: 340, rz: 310 }, // Image 3: NW Blossom Manor Shrine
  { cx: 220, cz: 880, rx: 380, rz: 340 }, // Image 4: South Sakura Torii Promenade
  { cx: -320, cz: 1020, rx: 380, rz: 340 }, // Extra South Harbor Village
  // Far-apart Flat Rocky Pillar Base-Building Headlands
  { cx: 1460, cz: 120, rx: 225, rz: 210 }, // East Basalt Flats
  { cx: 880, cz: -1360, rx: 230, rz: 215 }, // North Pillar Plateau
  { cx: 640, cz: 1280, rx: 220, rz: 205 }, // South Stone Terrace
  { cx: -1580, cz: 260, rx: 220, rz: 205 }, // West Coastal Rockyard
  { cx: -1620, cz: -1460, rx: 215, rz: 200 }, // NW Basalt Expanse
  // 4. Far North Astral Frostlands
  { cx: 600, cz: -7800, rx: 1320, rz: 1180 },
  // 5. Far Southwest Mount Obsidian
  { cx: -7600, cz: 6200, rx: 1340, rz: 1200 },
  // 6. Far East Sunspire Archipelago
  { cx: 8200, cz: -2200, rx: 1320, rz: 1180 },
];

// Sakurajima Dark Volcanic Craters (central red pit at (240, 95) replaced by Golden Sandstone Boss Mountain)
export const SAKURA_CRATERS: { x: number; z: number; r: number; redRim?: boolean }[] = [
  { x: -495, z: -555, r: 58 },
  { x: -165, z: -420, r: 44 },
  { x: 115, z: -320, r: 46 },
  { x: 65, z: -155, r: 42 },
  { x: 625, z: 220, r: 52 },
  { x: 910, z: 455, r: 48 },
];

// Southeastern Turquoise Marsh Lagoons (x: 160..820, z: 75..620)
const MARSH_POOLS: [number, number, number][] = [
  [360, 210, 125],
  [495, 310, 115],
  [260, 390, 95],
  [650, 365, 110],
  [410, 495, 92],
  [790, 430, 88],
];

export function getMarshMask(x: number, z: number): number {
  if (x < 80 || x > 1020 || z < -20 || z > 720) return 0;
  let maxM = 0;
  for (let i = 0; i < MARSH_POOLS.length; i++) {
    const [mx, mz, mr] = MARSH_POOLS[i];
    const warp = (fbm2D(x * 0.014 + i * 3, z * 0.014 - i) - 0.5) * mr * 0.55;
    const d = Math.hypot(x - mx, z - mz) + warp;
    if (d < mr) {
      const m = 1 - THREE.MathUtils.smoothstep(d, mr * 0.35, mr);
      if (m > maxM) maxM = m;
    }
  }
  return maxM;
}

// Comprehensive Winding Highways & Dirt Footpaths connecting every cove, village, shrine, mountain pass & outer island
export const WORLD_TRAIL_SEGMENTS: [number, number, number, number][] = [
  // Starter Cove -> Plateau -> Crossroads Village -> Citadel
  [0, 58, 0, 22],
  [0, 22, 14, 12],
  [14, 12, 0, -18],
  [14, 12, -52, -48],
  [-52, -48, -52, -74],
  [-52, -74, -34, -98],
  [14, 12, 46, -42],
  [46, -42, 34, -76],
  [34, -76, 46, -107],
  [46, -107, -34, -98],
  [-34, -98, -76, -120],
  [-76, -120, -145, -185],
  [46, -107, 138, -172],
  [138, -172, 215, -215],
  [215, -215, 245, -245],
  // Eastgrove Cliffs & Bathhouse Coastal Highway
  [245, -245, 440, -285],
  [440, -285, 680, -340],
  [680, -340, 560, -120],
  [560, -120, 320, 40],
  // Southeastern Marsh Causeway & Golden Boss Mountain Approach Trail
  [14, 12, 118, 42],
  [118, 42, 158, 118],
  [158, 118, 210, 175],
  [118, 42, 210, 175],
  [210, 175, 210, 385],
  [210, 385, 315, 515],
  [315, 515, 420, 620],
  [420, 620, 620, 480],
  [620, 480, 820, 435],
  [0, -18, 180, 260],
  // Western Waterfall Ranch & Slanted Monolith Highway (straight left/West from spawn!)
  [-28, 48, -110, 56],
  [-110, 56, -242, 74],
  [-242, 74, -290, 52],
  [-290, 52, -330, 10],
  [-330, 10, -422, -172],
  [-422, -172, -520, -290],
  // Western Sakura Torii Shrine Village Loop & Pink-Sand Cape Road
  [-52, -74, -185, -225],
  [-185, -225, -240, -340],
  [-240, -340, -395, -495],
  [-395, -495, -560, -410],
  [-560, -410, -640, -180],
  [-640, -180, -610, 140],
  [-610, 140, -660, 420],
  [-660, 420, -480, 560],
  [-480, 560, -260, 320],
  [-260, 320, -145, 115],
  // Northern Sakura Coast & Giant Tree Ridge Highway
  [-980, -1550, -480, -1320],
  [-480, -1320, 0, -1060],
  [-1320, -1080, -980, -1550],
  [-1320, -1080, -680, -650],
  [-680, -650, -120, -140],
  // Direct Open Land Road -> Green Village -> Guardian Oasis -> Northern Valley
  [-120, -140, 0, -340],
  [0, -340, 0, -565],
  [-115, -590, -240, -780],
  [-240, -780, 0, -1060],
  [0, -1060, 0, -1180],
  // Eastern Stone Fort -> Redrock Coal Mesa -> Coral Tide Resort Cove
  [360, -340, 560, -560],
  [560, -560, 640, -620],
  [640, -620, 1250, -750],
  [620, 480, 1020, 740],
  [1020, 740, 1380, 980],
  [1250, -750, 1340, 120],
  [1340, 120, 1380, 980],
  // Western Pink-Sand Cove & Crimson Canyon Outpost
  [-120, -140, -780, -180],
  [-780, -180, -1080, -240],
  [-1080, -240, -1480, -320],
  [-1480, -320, -1560, 320],
  [-1560, 320, -1650, 880],
  // South Twin Falls Mirror Lake & Lighthouse Highway (direct South from Starter Beach!)
  [0, 58, -10, 260],
  [-10, 260, -140, 480],
  [-140, 480, -140, 620],
  [-140, 620, 65, 650],
  [65, 650, 260, 490],
  [260, 490, 620, 480],
  // SW Goldenpine Autumn Pine Valley & Amber Pine Lake Trail
  [-140, 620, -480, 560],
  [-480, 560, -820, 660],
  [-820, 660, -980, 820],
  [-980, 820, -1340, 860],
  [-1340, 860, -1650, 880],
  // NW Skyfang Cliff Spire & Mirror Lake Ridge Trail
  [-435, -215, -720, -620],
  [-720, -620, -820, -895],
  [-820, -895, -1320, -1080],
  [-820, -895, -980, -1550],
  // NE Azure Highland Lake Trail
  [640, -620, 880, -360],
  [880, -360, 1250, -750],
  // Trails connecting all 4 new villages + expanded South Harbor!
  [-140, 620, -420, 740],
  [-420, 740, -820, 660],
  [-420, 740, -320, 1020],
  [-320, 1020, 220, 880],
  [65, 650, 220, 880],
  [220, 880, 620, 480],
  [-820, -895, -640, -1180],
  [-640, -1180, -980, -1550],
  [-820, -895, -1160, -680],
  [-1160, -680, -1320, -1080],
  [-1160, -680, -1080, -240],
  // Sunspire Desert Road Loop
  [DESERT_COORDS.x, DESERT_COORDS.z, DESERT_COORDS.x + 320, DESERT_COORDS.z - 220],
  [DESERT_COORDS.x, DESERT_COORDS.z, DESERT_COORDS.x - 320, DESERT_COORDS.z + 240],
  [DESERT_COORDS.x + 320, DESERT_COORDS.z - 220, DESERT_COORDS.x + 560, DESERT_COORDS.z + 180],
  [DESERT_COORDS.x - 320, DESERT_COORDS.z + 240, DESERT_COORDS.x + 120, DESERT_COORDS.z + 420],
  // Frostcrown Alpine Trails
  [FROST_COORDS.x, FROST_COORDS.z, FROST_COORDS.x + 320, FROST_COORDS.z - 280],
  [FROST_COORDS.x, FROST_COORDS.z, FROST_COORDS.x - 380, FROST_COORDS.z - 280],
  [FROST_COORDS.x + 320, FROST_COORDS.z - 280, FROST_COORDS.x - 80, FROST_COORDS.z - 620],
  // Cinderpeak Volcanic Switchbacks
  [CINDER_PEAK_COORDS.x, CINDER_PEAK_COORDS.z, CINDER_PEAK_COORDS.x - 350, CINDER_PEAK_COORDS.z + 260],
  [CINDER_PEAK_COORDS.x, CINDER_PEAK_COORDS.z, CINDER_PEAK_COORDS.x + 320, CINDER_PEAK_COORDS.z - 260],
  [CINDER_PEAK_COORDS.x - 350, CINDER_PEAK_COORDS.z + 260, CINDER_PEAK_COORDS.x - 520, CINDER_PEAK_COORDS.z - 180],
];

function terraceCurve(v: number, step: number, cliffSharpness = 0.58): number {
  const scaled = v / step;
  const base = Math.floor(scaled);
  const frac = scaled - base;
  const smooth = THREE.MathUtils.smoothstep(frac, cliffSharpness * 0.5, 1.0 - cliffSharpness * 0.12);
  return (base + smooth) * step;
}

export function isSakuraZone(x: number, z: number): number {
  // Blossom Basin centered around Sakura Torii Shrine Village (-395, -495) + North & West Pale Coasts
  const w = (fbm2D(x * 0.007 + 3, z * 0.007 + 9) - 0.5) * 0.35;
  const dVillage = Math.hypot((x + 340) / 360, (z + 410) / 340) + w;
  const dNorthCoast = z < -540 ? Math.hypot((x + 180) / 720, (z + 820) / 420) + w * 0.7 : 2.0;
  const dWestCape = x < -260 && z > -220 ? Math.hypot((x + 680) / 480, (z - 340) / 560) + w * 0.7 : 2.0;
  const dEastGrove = Math.hypot((x - 520) / 180, (z + 180) / 170) + w;
  const s1 = Math.max(0, 1 - dVillage);
  const s2 = Math.max(0, 1 - dNorthCoast);
  const s3 = Math.max(0, 1 - dWestCape);
  const s4 = Math.max(0, 1 - dEastGrove);
  return Math.max(s1, s2, s3, s4);
}

/**
 * Snow Ring Continent wrapping ALL 4 edges right where Green Haven's shoreline ends.
 * Area ≈ π*(2620² - 1780²) ≈ equal to Green Haven's entire landmass!
 */
export function getSnowRingMetrics(x: number, z: number): {
  dist: number;
  innerEdge: number;
  outerEdge: number;
  mask: number;
  inside: boolean;
} {
  const dx = x - SNOW_RING_CENTER_X;
  const dz = z - SNOW_RING_CENTER_Z;
  const dist = Math.hypot(dx, dz);
  if (dist < SNOW_RING_INNER_R - 260 || dist > SNOW_RING_OUTER_R + 280) {
    return { dist, innerEdge: SNOW_RING_INNER_R, outerEdge: SNOW_RING_OUTER_R, mask: 0, inside: false };
  }
  const wobbleIn = (fbm2D(x * 0.0028 + 7.1, z * 0.0028 - 4.3) - 0.5) * 210;
  const wobbleOut = (fbm2D(x * 0.0021 - 13.7, z * 0.0021 + 9.2) - 0.5) * 280;
  const innerEdge = SNOW_RING_INNER_R + wobbleIn;
  const outerEdge = SNOW_RING_OUTER_R + wobbleOut;
  // Slightly widen North side around Devil Final Citadel (0, -2220)
  const northBias = dz < -1400 ? THREE.MathUtils.smoothstep(-dz, 1400, 2200) * 140 : 0;
  const effOuter = outerEdge + northBias;
  if (dist <= innerEdge - 80 || dist >= effOuter + 120) {
    return { dist, innerEdge, outerEdge: effOuter, mask: 0, inside: false };
  }
  const fadeIn = THREE.MathUtils.smoothstep(dist, innerEdge - 60, innerEdge + 95);
  const fadeOut = 1 - THREE.MathUtils.smoothstep(dist, effOuter - 120, effOuter + 80);
  const mask = THREE.MathUtils.clamp(fadeIn * fadeOut, 0, 1);
  return { dist, innerEdge, outerEdge: effOuter, mask, inside: dist >= innerEdge && dist <= effOuter };
}

export function isSnowRingZone(x: number, z: number): boolean {
  return getSnowRingMetrics(x, z).inside;
}

export function getSnowRingFactor(x: number, z: number): number {
  return getSnowRingMetrics(x, z).mask;
}

export function isSakuraBeachSand(x: number, z: number): boolean {
  // Keep Southern Beach Ruins Cove warm golden sand; North Coast & West/SW Cape are iconic pale-pink Sakura sand
  if (z > -20 && z < 160 && Math.abs(x) < 155) return false;
  if (z < -560 || (x < -310 && z > -180)) return true;
  return isSakuraZone(x, z) > 0.32;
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
    const minX = Math.min(seg[0], seg[2]) - 10;
    const maxX = Math.max(seg[0], seg[2]) + 10;
    const minZ = Math.min(seg[1], seg[3]) - 10;
    const maxZ = Math.max(seg[1], seg[3]) + 10;
    if (x < minX || x > maxX || z < minZ || z > maxZ) continue;
    const d = pointToSegmentDist2D(x, z, seg[0], seg[1], seg[2], seg[3]);
    if (d < minTrailD) minTrailD = d;
  }
  if (minTrailD > 9) return 0;
  const wobble = (fbm2D(x * 0.09, z * 0.09) - 0.5) * 2.1;
  return 1 - THREE.MathUtils.smoothstep(minTrailD + wobble, 2.5, 5.8);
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
  const snowF = getSnowRingFactor(x, z);
  if (snowF > 0.45) {
    return {
      emerald: 0,
      zephyr: 0,
      cinder: 0,
      frost: 1,
      desert: 0,
      jade: 0,
      twilight: 0,
    };
  }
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
  if (snowF > 0.01) {
    const keep = 1 - snowF;
    w.emerald *= keep;
    w.zephyr *= keep;
    w.cinder *= keep;
    w.desert *= keep;
    w.jade *= keep;
    w.twilight *= keep;
    w.frost = w.frost * keep + snowF;
  }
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
  if (isSnowRingZone(x, z)) {
    return {
      id: 'frostcrown',
      name: 'Frost Ring Continent',
      subtitle: 'Frozen Frontier · Snow Bosses & Devil Citadel',
      biomeKind: 'frost',
      col: 0,
      row: -1,
      clusterId: -2,
      clusterSize: 1,
      centerX: SNOW_RING_CENTER_X,
      centerZ: SNOW_RING_CENTER_Z,
      radius: SNOW_RING_OUTER_R,
      baseElevation: 6,
      levelRange: [30, 70],
      mapColor: '#e0f2fe',
      accentColor: '#38bdf8',
    };
  }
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
    name: 'BeastsWorld Sea',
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

function evalBaseContinentRelief(
  x: number,
  z: number,
  w: ReturnType<typeof getBiomeWeights>,
  innerMode: boolean
): { h: number; landMask: number } {
  const warpScale = innerMode ? 0.0055 : 0.0021;
  const warpAmp = innerMode ? 48 : 210;
  const warpedX = x + (fbm2D(x * warpScale + 11, z * warpScale) - 0.5) * warpAmp;
  const warpedZ = z + (fbm2D(x * warpScale, z * warpScale + 23) - 0.5) * warpAmp;

  // 1. Evaluate Continental Lobes
  let minNorm = 2.0;
  for (let i = 0; i < CONTINENT_LOBES.length; i++) {
    const lobe = CONTINENT_LOBES[i];
    const dNorm = Math.hypot((warpedX - lobe.cx) / lobe.rx, (warpedZ - lobe.cz) / lobe.rz);
    if (dNorm < minNorm) minNorm = dNorm;
  }

  // 2. Ensure region hubs sit on solid land
  const candidates = getCandidateIslands(warpedX, warpedZ);
  if (candidates) {
    for (let i = 0; i < candidates.length; i++) {
      const isl = candidates[i];
      const dNorm = Math.hypot(warpedX - isl.centerX, warpedZ - isl.centerZ) / (isl.radius * 1.12);
      if (dNorm < minNorm) minNorm = dNorm;
    }
  }

  let landMask = 0;
  if (minNorm < 1.18) {
    const bayNoise = fbm2D(
      x * (innerMode ? 0.0062 : 0.0024) + 41,
      z * (innerMode ? 0.0062 : 0.0024) + 19
    );
    const edgeFade = THREE.MathUtils.smoothstep(minNorm, 0.78, 1.07);
    landMask = THREE.MathUtils.clamp(1 - edgeFade - Math.max(0, bayNoise - 0.78) * 0.74, 0, 1);
  }

  if (landMask <= 0.001) {
    return { h: -4.6 + fbm2D(x * 0.014, z * 0.014) * 1.2, landMask: 0 };
  }

  const macroFreq = innerMode ? 0.0095 : 0.0034;
  const ridgeFreq = innerMode ? 0.014 : 0.0052;
  const macroNoise = fbm2D(x * macroFreq, z * macroFreq);
  const ridgeRaw = 1 - Math.abs(fbm2D(x * ridgeFreq + 31, z * ridgeFreq - 19) * 2 - 1);
  const ridgeVal = Math.pow(THREE.MathUtils.clamp(ridgeRaw, 0, 1), 1.5);
  const detailNoise = fbm2D(x * 0.035 + 5, z * 0.035 + 9);

  // Dramatic rolling hills, stepped cliffs, and highland plateaus
  const rawHills =
    landMask * (7.2 + macroNoise * 22.5 + ridgeVal * 18.0 + detailNoise * 3.0);
  const tieredHills = terraceCurve(Math.max(0, rawHills), 6.4, 0.62);
  let h = -3.4 + THREE.MathUtils.lerp(rawHills, tieredHills, 0.64);

  if (w.zephyr > 0.2) {
    h += THREE.MathUtils.smoothstep(macroNoise, 0.32, 0.84) * 24.0 * w.zephyr;
  }
  if (w.desert > 0.25) {
    const duneWave = Math.sin(x * 0.018 + z * 0.011) * 6.4 + Math.cos(z * 0.022) * 3.2;
    h += duneWave * w.desert;
  }
  if (w.jade > 0.25) {
    const rawTier = terraceCurve(h, 4.8, 0.66);
    h = THREE.MathUtils.lerp(h, rawTier, w.jade * 0.58);
  }
  if (w.frost > 0.2) {
    h += Math.max(0, macroNoise - 0.26) * 42.0 * w.frost;
  }
  if (w.cinder > 0.25) {
    h += Math.max(0, macroNoise - 0.26) * 36.0 * w.cinder;
  }

  return { h, landMask };
}

export function sampleContinentGroundHeight(x: number, z: number): number {
  const w = getBiomeWeights(x, z);
  const boxDist = Math.max(Math.abs(x), Math.abs(z + 20));
  const nearWeight = 1 - THREE.MathUtils.smoothstep(boxDist, 195, 315);

  const snowRingM = getSnowRingMetrics(x, z);
  let h: number;
  let landMask: number;
  if (nearWeight >= 0.9999) {
    const inner = evalBaseContinentRelief(x, z, w, true);
    h = inner.h;
    landMask = inner.landMask;
  } else if (nearWeight <= 0.0001) {
    const outer = evalBaseContinentRelief(x, z, w, false);
    h = outer.h;
    landMask = outer.landMask;
  } else {
    const inner = evalBaseContinentRelief(x, z, w, true);
    const outer = evalBaseContinentRelief(x, z, w, false);
    h = THREE.MathUtils.lerp(outer.h, inner.h, nearWeight);
    landMask = Math.max(inner.landMask, outer.landMask);
  }

  // Seamless Snow Ring landmass wrapping ALL 4 sides of Green Haven!
  if (snowRingM.mask > 0.001) {
    const snowNoise = fbm2D(x * 0.0042 + 19.3, z * 0.0042 - 11.7);
    const snowRidge = 1 - Math.abs(fbm2D(x * 0.0075 - 5.1, z * 0.0075 + 23.4) * 2 - 1);
    const snowElev = 5.5 + snowNoise * 20.5 + Math.pow(Math.max(0, snowRidge), 1.7) * 16.0;
    const targetSnowH = THREE.MathUtils.lerp(-2.4, snowElev, snowRingM.mask);
    // Elevate ocean floor up into solid snowy continent on all 4 sides
    h = Math.max(h, targetSnowH);
    landMask = Math.max(landMask, snowRingM.mask);
    // Smooth wide glacial gateway plateau for Obsidian Cathedral (0, -1620) & Devil Final Citadel (0, -2220)
    const dCathedral = Math.hypot(x - 0, z + 1620);
    if (dCathedral < 120) {
      const m = 1 - THREE.MathUtils.smoothstep(dCathedral, 62, 120);
      h = THREE.MathUtils.lerp(h, 5.2, m);
    }
    const dDevil = Math.hypot(x - 0, z + 2220);
    if (dDevil < 155) {
      const m = 1 - THREE.MathUtils.smoothstep(dDevil, 82, 155);
      h = THREE.MathUtils.lerp(h, 9.5, m);
    }
    // Snow bridge causeway connecting Green Haven North edge -> Cathedral -> Devil Tower!
    if (Math.abs(x) < 110 && z <= -1400 && z >= -2220) {
      const bx = 1 - THREE.MathUtils.smoothstep(Math.abs(x), 48, 110);
      h = Math.max(h, THREE.MathUtils.lerp(h, 5.2, bx));
    }
    // Gentle flat snow plateaus on South, East, West ring centers for snow villages & landmarks
    const ringSpots: [number, number, number][] = [
      [0, 2060, 6.2],
      [2160, -180, 6.8],
      [-2160, -180, 6.8],
      [1520, -1680, 7.6],
      [-1520, -1680, 7.6],
      [1520, 1340, 6.5],
      [-1520, 1340, 6.5],
    ];
    for (let i = 0; i < ringSpots.length; i++) {
      const [sx, sz, sh] = ringSpots[i];
      const sd = Math.hypot(x - sx, z - sz);
      if (sd < 125) {
        const sm = 1 - THREE.MathUtils.smoothstep(sd, 62, 125);
        h = THREE.MathUtils.lerp(h, sh, sm * 0.9);
      }
    }
  }

  let nearMesa = false;
  for (let m = 0; m < REDROCK_MESAS.length; m++) {
    const rm = REDROCK_MESAS[m];
    const maxR = rm.waterIsland ? 168 : 125;
    if (Math.hypot((x - rm.x) / rm.scale, (z - rm.z) / rm.scale) <= maxR) {
      nearMesa = true;
      break;
    }
  }

  if (landMask <= 0.001 && !nearMesa) {
    return h;
  }

  // Towering Multi-Tier Mountain Ranges, Steep Sea Cliffs & Dramatic Mesas
  const multiPeaks: [number, number, number, number, 'spire' | 'mesa' | 'ridge'][] = [
    [-640, -760, 195, 64, 'spire'],
    [435, -420, 165, 52, 'ridge'],
    [760, -240, 145, 44, 'mesa'],
    [-820, 180, 150, 44, 'spire'],
    [480, -720, 210, 68, 'ridge'],
    [-320, -960, 200, 62, 'spire'],
    [220, -940, 195, 58, 'mesa'],
    [135, -340, 125, 36, 'spire'],
    // Photo-inspired colossal spires, cliffside gorges & canyon mesas
    [-1320, -1240, 260, 76, 'spire'], // Goldenpine Anubis Spire Peaks
    [-1180, -920, 210, 62, 'ridge'],
    [1520, 1140, 250, 68, 'ridge'], // Cascade Gorge Cliffs behind the Waterfall Fortress
    [1160, -960, 240, 64, 'ridge'], // Coral Tide Sea Cliffs behind Resort Cove
    [-1780, 740, 220, 58, 'mesa'], // Crimson Canyon Mesas
    [-1560, 1080, 200, 54, 'spire'],
    // Outer island colossal peaks
    [FROST_COORDS.x - 420, FROST_COORDS.z - 380, 420, 84, 'spire'],
    [FROST_COORDS.x + 380, FROST_COORDS.z - 520, 360, 74, 'ridge'],
    [DESERT_COORDS.x + 410, DESERT_COORDS.z + 320, 320, 62, 'mesa'],
    [DESERT_COORDS.x - 360, DESERT_COORDS.z - 320, 290, 58, 'mesa'],
    [CINDER_PEAK_COORDS.x + 360, CINDER_PEAK_COORDS.z - 320, 340, 72, 'spire'],
  ];
  for (let i = 0; i < multiPeaks.length; i++) {
    const [px, pz, rad, amp, style] = multiPeaks[i];
    const pd = Math.hypot(x - px, z - pz);
    if (pd < rad) {
      const t = 1 - pd / rad;
      const smoothEdge = t * t * (3 - 2 * t);
      const crag =
        (fbm2D(x * 0.022 + i * 3.1, z * 0.022 - i * 1.7) - 0.5) * 0.36 +
        (1 - Math.abs(fbm2D(x * 0.041 - i, z * 0.041 + i) * 2 - 1) - 0.45) * 0.24;
      if (style === 'mesa') {
        const plateauStep = THREE.MathUtils.clamp(t * 1.85 + crag * 0.35, 0, 1);
        h += Math.pow(plateauStep, 1.15) * amp * (0.6 + 0.4 * smoothEdge);
      } else if (style === 'ridge') {
        const spine = Math.abs(Math.sin((x - px) * 0.017 + (z - pz) * 0.015));
        h += Math.pow(t, 1.25) * amp * (0.68 + spine * 0.42 + crag * smoothEdge);
      } else {
        const rawSpire = Math.pow(t, 1.38) * amp * (0.94 + crag * smoothEdge);
        const tieredSpire = terraceCurve(rawSpire, 7.5, 0.38);
        h += THREE.MathUtils.lerp(rawSpire, tieredSpire, 0.42);
      }
    }
  }

  // Southeastern Turquoise Marsh Lagoons (tidal wetlands + grassy islets)
  const marshM = getMarshMask(x, z);
  if (marshM > 0.01) {
    const isletRipple = Math.sin(x * 0.045) * Math.cos(z * 0.042);
    const marshBed = isletRipple > 0.42 ? 1.15 : -0.65;
    h = THREE.MathUtils.lerp(h, marshBed, marshM * 0.92);
  }

  // Dark Volcanic Craters across Sakurajima
  for (let i = 0; i < SAKURA_CRATERS.length; i++) {
    const cr = SAKURA_CRATERS[i];
    const d = Math.hypot(x - cr.x, z - cr.z);
    if (d < cr.r * 1.35) {
      if (d < cr.r * 0.72) {
        const pit = 1 - THREE.MathUtils.smoothstep(d, cr.r * 0.25, cr.r * 0.72);
        h -= pit * 8.5;
      } else {
        const rimT = Math.sin(THREE.MathUtils.clamp((d - cr.r * 0.72) / (cr.r * 0.63), 0, 1) * Math.PI);
        h += rimT * 4.2;
      }
    }
  }

  // Secondary Emerald East Gorge River (crossed by Stone Arch Bridge at ~138, -172)
  const eastRiverD = Math.min(
    pointToSegmentDist2D(x, z, 88, -225, 138, -172),
    pointToSegmentDist2D(x, z, 138, -172, 225, -138)
  );
  if (eastRiverD < 12) {
    const erMask = 1 - THREE.MathUtils.smoothstep(eastRiverD, 3.8, 12);
    h = THREE.MathUtils.lerp(h, -1.65, erMask);
  }

  // Flat Buildable Valleys, 14 Villages, Resort Cove, Cascade Gorge & Fortress Terraces
  const flatPlateaus: [number, number, number, number, number][] = [
    [-120, -140, 68, 102, 4.6], // 1. Emerald Crossroads Village (centered on shrine)
    [-52, -74, 48, 72, 4.6], // Starter Meadow Village Edge
    [88, -135, 28, 44, 4.4], // Flat Riverside Build Meadow
    [360, -340, 64, 96, 11.5], // 2. Eastern Stone Citadel
    [1250, -750, 62, 94, 3.2], // 3. Coral Tide Resort Cove (sandy beach + pier terrace)
    [1380, 980, 68, 102, 13.5], // 4. Cascade Gorge Fortress (cliffside waterfall plateau)
    [-1320, -1080, 58, 92, 9.2], // 5. Goldenpine Anubis Peaks & Hollow Pine Village
    [-980, -1550, 64, 98, 7.6], // 6. Sakura Torii Village
    [-1650, 880, 62, 94, 8.4], // 7. Crimson Canyon Outpost (Syndicate Camp)
    [620, 480, 54, 84, 3.6], // 8. Turquoise Marsh Stilt Village (abandoned)
    [-680, 240, 58, 88, 5.4], // 9. Westbridge Timber Stockade (hostile)
    [-1480, -320, 44, 72, 4.8], // Western Pink-Sand Cove
    [0, -1060, 46, 76, 11.2], // Sovereign Giant-Tree Overlook
    [DESERT_COORDS.x + 320, DESERT_COORDS.z - 220, 66, 98, 6.8], // 10. Sunspire Grand Bazaar
    [DESERT_COORDS.x - 320, DESERT_COORDS.z + 240, 60, 92, 10.4], // 11. Sandstone Canyon Raider Keep
    [DESERT_COORDS.x + 120, DESERT_COORDS.z + 420, 52, 82, 5.8], // 12. Dustveil Abandoned Caravanserai
    [FROST_COORDS.x + 320, FROST_COORDS.z - 280, 66, 98, 7.6], // 13. Frostcrown Alpine Citadel
    [FROST_COORDS.x - 380, FROST_COORDS.z - 280, 54, 86, 6.8], // 14. Frostveil Quiet Outpost (abandoned)
    [CINDER_PEAK_COORDS.x - 350, CINDER_PEAK_COORDS.z + 260, 66, 98, 11.2], // Obsidian Ashgate Stronghold
    // New Landmark & Outpost Flat Walkable Plazas (zero getting stuck!)
    [-140, 620, 42, 74, 4.2], // South Twin Falls Shrine Plaza
    [65, 650, 36, 62, 3.8], // South Lake Lighthouse & Boathouse Peninsula
    [SW_PINE_VALLEY_X, SW_PINE_VALLEY_Z, 78, 126, 6.4], // SW Goldenpine Autumn Valley & Lodge
    [TEMPLE_RUINS_X, TEMPLE_RUINS_Z, 74, 118, 5.2], // West Carved Sandstone Temple Courtyard
    [-820, -895, 44, 76, 6.8], // NW Skyfang Spire Shrine & Viewing Plaza
    [-910, -830, 34, 58, 7.2], // NW Cliffside Watchtower
    // Flat clean sunlit plazas for the 4 new villages + South Harbor Village
    [AUTUMN_MARKET_X, AUTUMN_MARKET_Z, 68, 108, 6.2], // Image 1: Autumn Market Camp
    [CLIFFSIDE_CITADEL_X, CLIFFSIDE_CITADEL_Z, 64, 102, 13.5], // Image 2: Suncrest Cliffside Citadel
    [BLOSSOM_MANOR_X, BLOSSOM_MANOR_Z, 66, 104, 6.6], // Image 3: Blossom Manor Shrine
    [SAKURA_PROMENADE_X, SAKURA_PROMENADE_Z, 76, 118, 4.8], // Image 4: Sakura Torii Promenade
    [SOUTH_HARBOR_X, SOUTH_HARBOR_Z, 68, 106, 3.6], // Extra South Harbor Village
    [0, -1620, 62, 98, 5.2], // Obsidian Cathedral · Snow Gate Guardians (right before Snow Ring!)
    [0, -2220, 82, 128, 9.5], // Devil · Final Citadel (center-north heart of Snow Ring!)
  ];
  for (let i = 0; i < flatPlateaus.length; i++) {
    const [fx, fz, rIn, rOut, targetH] = flatPlateaus[i];
    const fd = Math.hypot(x - fx, z - fz);
    if (fd < rOut) {
      const fMask = 1 - THREE.MathUtils.smoothstep(fd, rIn, rOut);
      h = THREE.MathUtils.lerp(h, targetH, fMask);
    }
  }

  // Smooth trail beds slightly so mountain roads stay traversable
  const trailM = getTrailMask(x, z);
  if (trailM > 0.15 && h > 1.8) {
    const avgH =
      (h * 2 +
        Math.min(h, 28) +
        Math.max(2.2, h - 2.0)) *
      0.25;
    h = THREE.MathUtils.lerp(h, avgH, trailM * 0.25);
  }

  // Cinderpeak Volcano Peak & Magma Basin
  const volDist = Math.hypot(x - VOLCANO_X, z - VOLCANO_Z);
  if (volDist < 340) {
    const cone = Math.max(0, 1 - volDist / 280) * 68;
    const crater = volDist < 46 ? (46 - volDist) * 1.25 : 0;
    h += cone - crater;
  }

  // Frostcrown Frozen Crater Lake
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

  // =========================================================================
  // 5 NEW SCENIC LAKES + CANYON BACKDROPS (Smooth shores, never trap player!)
  // =========================================================================
  // 1. South Twin Falls Mirror Lake (-40, 620) & Rocky Waterfall Cliff Backdrop (Image 3)
  const sfLakeD = Math.hypot((x - SOUTH_FALLS_LAKE_X) / 1.15, (z - SOUTH_FALLS_LAKE_Z) / 0.92);
  if (sfLakeD < SOUTH_FALLS_LAKE_R + 48) {
    if (sfLakeD < SOUTH_FALLS_LAKE_R + 12) {
      const m = 1 - THREE.MathUtils.smoothstep(sfLakeD, SOUTH_FALLS_LAKE_R * 0.56, SOUTH_FALLS_LAKE_R + 10);
      h = THREE.MathUtils.lerp(h, -2.1, m);
    }
    // Gentle shoreline shelf around the lake
    const shoreM =
      THREE.MathUtils.smoothstep(sfLakeD, SOUTH_FALLS_LAKE_R * 0.85, SOUTH_FALLS_LAKE_R + 12) *
      (1 - THREE.MathUtils.smoothstep(sfLakeD, SOUTH_FALLS_LAKE_R + 22, SOUTH_FALLS_LAKE_R + 48));
    if (shoreM > 0.01) {
      h = THREE.MathUtils.lerp(h, 2.8, shoreM * 0.8);
    }
  }
  // Dramatic sculpted waterfall cliff behind north side of South Mirror Lake
  const sfCliffD = Math.hypot((x - SOUTH_FALLS_LAKE_X) / 1.35, (z - (SOUTH_FALLS_LAKE_Z - 102)) / 0.72);
  if (sfCliffD < 68) {
    const cM = 1 - THREE.MathUtils.smoothstep(sfCliffD, 26, 68);
    const crag = (fbm2D(x * 0.032 + 4, z * 0.032 - 8) - 0.5) * 4.2;
    h = THREE.MathUtils.lerp(h, 28.5 + crag, cM * 0.9);
  }

  // 2. SW Amber Pine Lake (-980, 820) — Colorful Waterfront Boardwalk Island & Twin-Waterfall Banyan shore
  const swLakeD = Math.hypot((x - SW_PINE_LAKE_X) / 1.18, (z - SW_PINE_LAKE_Z) / 0.98);
  if (swLakeD < SW_PINE_LAKE_R + 38) {
    const m = 1 - THREE.MathUtils.smoothstep(swLakeD, SW_PINE_LAKE_R * 0.62, SW_PINE_LAKE_R + 18);
    h = THREE.MathUtils.lerp(h, -2.1, m);
  }
  // Gentle flat sunny beach clearing directly west of Amber Pine Lake for Twin-Waterfall Great Banyan Sanctuary
  const banyanBeachX = SW_PINE_LAKE_X - 104;
  const banyanBeachZ = SW_PINE_LAKE_Z - 14;
  const banyanBeachD = Math.hypot((x - banyanBeachX) / 1.15, (z - banyanBeachZ) / 0.95);
  if (banyanBeachD < 64) {
    const bm = 1 - THREE.MathUtils.smoothstep(banyanBeachD, 28, 64);
    h = THREE.MathUtils.lerp(h, 1.55, bm * 0.92);
  }

  // 3. West Temple Mirror Pool (-1080, -355) & Canyon Wall behind Carved Temple Ruins (Image 2)
  const wtPoolD = Math.hypot((x - WEST_MIRROR_LAKE_X) / 1.25, (z - WEST_MIRROR_LAKE_Z) / 0.82);
  if (wtPoolD < WEST_MIRROR_LAKE_R + 28) {
    const m = 1 - THREE.MathUtils.smoothstep(wtPoolD, WEST_MIRROR_LAKE_R * 0.52, WEST_MIRROR_LAKE_R + 12);
    h = THREE.MathUtils.lerp(h, -1.8, m);
  }
  const tmCliffD = Math.hypot((x - (TEMPLE_RUINS_X - 42)) / 0.85, (z - TEMPLE_RUINS_Z) / 1.35);
  if (tmCliffD < 58) {
    const cM = 1 - THREE.MathUtils.smoothstep(tmCliffD, 24, 58);
    h = THREE.MathUtils.lerp(h, 24.0, cM * 0.78);
  }

  // 4. NW Skyfang Spire Mirror Lake (-780, -840) (Image 1)
  const nwLakeD = Math.hypot((x - NW_SPIRE_LAKE_X) / 1.14, (z - NW_SPIRE_LAKE_Z) / 0.9);
  if (nwLakeD < NW_SPIRE_LAKE_R + 32) {
    const m = 1 - THREE.MathUtils.smoothstep(nwLakeD, NW_SPIRE_LAKE_R * 0.5, NW_SPIRE_LAKE_R + 14);
    h = THREE.MathUtils.lerp(h, -1.95, m);
  }

  // 5. NE Azure Highland Lake (880, -360)
  const neLakeD = Math.hypot((x - NE_AZURE_LAKE_X) / 1.1, (z - NE_AZURE_LAKE_Z) / 0.95);
  if (neLakeD < NE_AZURE_LAKE_R + 30) {
    const m = 1 - THREE.MathUtils.smoothstep(neLakeD, NE_AZURE_LAKE_R * 0.52, NE_AZURE_LAKE_R + 12);
    h = THREE.MathUtils.lerp(h, -1.85, m);
  }

  // Crystal Mountain River curving (-145, -240) -> (-96, -108) -> (-168, 28) out to sea
  const mtnRiverUpper = pointToSegmentDist2D(x, z, -145, -240, -96, -108);
  const mtnRiverLower = pointToSegmentDist2D(x, z, -96, -108, -168, 28);
  const mtnRiverD = Math.min(mtnRiverUpper, mtnRiverLower);
  if (mtnRiverD < 13) {
    const mrMask = 1 - THREE.MathUtils.smoothstep(mtnRiverD, 4.2, 13);
    h = THREE.MathUtils.lerp(h, -1.45, mrMask);
  }

  // =========================================================================
  // STARTER BASIN GEOGRAPHY (Cove -> Stair Pass -> Plateau -> Emerald Valley)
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
      THREE.MathUtils.smoothstep(z, 2, 14) * (1 - THREE.MathUtils.smoothstep(z, 30, 42));
    if (cliffZ > 0.001) {
      const westFlank =
        THREE.MathUtils.smoothstep(x, -62, -40) * (1 - THREE.MathUtils.smoothstep(x, -30, -20));
      const eastFlank =
        THREE.MathUtils.smoothstep(x, 20, 30) * (1 - THREE.MathUtils.smoothstep(x, 40, 62));
      const flankMask = cliffZ * Math.max(westFlank, eastFlank);
      if (flankMask > 0.001) {
        const cragNoise = fbm2D(x * 0.05 + 2, z * 0.05 + 5) * 2.2;
        const cliffH = 14.8 + cragNoise;
        h = THREE.MathUtils.lerp(h, cliffH, flankMask * 0.72);
      }
    }

    const coveZ =
      THREE.MathUtils.smoothstep(z, 41, 49) * (1 - THREE.MathUtils.smoothstep(z, 76, 98));
    const coveX = 1 - THREE.MathUtils.smoothstep(Math.abs(x), 28, 52);
    const coveMask = coveZ * coveX;
    if (coveMask > 0.001) {
      const beachSlope = THREE.MathUtils.clamp(2.15 - Math.max(0, z - 55) * 0.14, -2.4, 2.25);
      h = THREE.MathUtils.lerp(h, beachSlope, coveMask);
    }

    const spawnClearingDist = Math.hypot(x + 4, z - 51);
    if (spawnClearingDist < 26) {
      const clearMask = 1 - THREE.MathUtils.smoothstep(spawnClearingDist, 14, 26);
      h = THREE.MathUtils.lerp(h, 2.15, clearMask);
    }

    const passDistX = Math.abs(x);
    if (passDistX < 18 && z > 15 && z < 52) {
      const passXMask = 1 - THREE.MathUtils.smoothstep(passDistX, 8.5, 17.5);
      const passZMask =
        THREE.MathUtils.smoothstep(z, 15, 21) * (1 - THREE.MathUtils.smoothstep(z, 45, 52));
      const passMask = passXMask * passZMask;
      if (passMask > 0.001) {
        const rampT = 1 - THREE.MathUtils.clamp((z - 21) / 25, 0, 1);
        const rampH = THREE.MathUtils.lerp(2.15, 11.4, rampT);
        h = THREE.MathUtils.lerp(h, rampH, passMask);
      }
      if (passDistX < 5.8 && z > 20.5 && z < 45.5) {
        const stairCoreX = 1 - THREE.MathUtils.smoothstep(passDistX, 3.2, 5.8);
        const stairCoreZ =
          THREE.MathUtils.smoothstep(z, 20.5, 22.0) * (1 - THREE.MathUtils.smoothstep(z, 43.8, 45.5));
        h -= 0.72 * stairCoreX * stairCoreZ;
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

  // =========================================================================
  // OPEN NORTH CORRIDOR (Green Village -120,-140 -> Guardian Oasis 0,-620)
  // =========================================================================
  const oasisRoadD =
    z <= -135 && z >= -520
      ? Math.min(
          pointToSegmentDist2D(x, z, -120, -140, 0, -340),
          pointToSegmentDist2D(x, z, 0, -340, 0, -520)
        )
      : 999;
  if (oasisRoadD < 48) {
    const roadFlat = 1 - THREE.MathUtils.smoothstep(oasisRoadD, 22, 48);
    const roadTargetH = THREE.MathUtils.lerp(4.6, 6.2, THREE.MathUtils.clamp((-z - 140) / 380, 0, 1));
    h = THREE.MathUtils.lerp(h, roadTargetH, roadFlat * 0.85);
  }

  // =========================================================================
  // GUARDIAN OASIS WATERFALL CANYON SANCTUARY (0, -620) — Direct Open Land Entry
  // =========================================================================
  const oDx = x - OASIS_SANCTUARY_X;
  const oDz = z - OASIS_SANCTUARY_Z;
  const oDist = Math.hypot(oDx, oDz);
  if (oDist < 245) {
    const outerBlend = 1 - THREE.MathUtils.smoothstep(oDist, 192, 245);
    const crag = (fbm2D(x * 0.022 + 17, z * 0.022 - 9) - 0.5) * 6.5;

    // Wide open South dry-land approach wedge (removes water, cliffs, and barriers from land side!)
    const wedgeHalfW = 46 + Math.max(0, oDz) * 0.36;
    const landXMask = 1 - THREE.MathUtils.smoothstep(Math.abs(oDx), wedgeHalfW * 0.65, wedgeHalfW);
    const landZMask = THREE.MathUtils.smoothstep(oDz, 6, 28);
    const southLandMask = landXMask * landZMask;

    // 1. Stratified sandstone canyon walls on the North/West/East WATER side only
    const backWallBoost = THREE.MathUtils.clamp((-oDz - 20) / 85, 0, 1) * 20;
    const rawWallH = 26 + backWallBoost + crag;
    const canyonCliffH = terraceCurve(rawWallH, 5.5, 0.72);
    let oasisH = THREE.MathUtils.lerp(canyonCliffH, h, southLandMask);

    // 2. Sandy outer beach ring around the North/West/East lagoon perimeter (d = 94..122)
    const rimBeachMask =
      THREE.MathUtils.smoothstep(oDist, 92, 102) *
      (1 - THREE.MathUtils.smoothstep(oDist, 112, 128)) *
      (1 - southLandMask);
    if (rimBeachMask > 0.001) {
      oasisH = THREE.MathUtils.lerp(oasisH, 1.85, rimBeachMask * 0.9);
    }

    // 3. Turquoise Lagoon Crescent on the Water Side only (North / West / East, ZERO water on South land entry!)
    const lagoonIn = THREE.MathUtils.smoothstep(oDist, 49, 57);
    const lagoonOut = 1 - THREE.MathUtils.smoothstep(oDist, 101, 112);
    const lagoonMask = lagoonIn * lagoonOut * (1 - southLandMask);
    if (lagoonMask > 0.001) {
      oasisH = THREE.MathUtils.lerp(oasisH, -2.55, lagoonMask);
    }

    // 4. Central Sandstone Village Plateau (d < 55) -> crisp flat top at h = 8.5
    if (oDist < 58) {
      const islandMask = 1 - THREE.MathUtils.smoothstep(oDist, 48, 57);
      oasisH = THREE.MathUtils.lerp(oasisH, 8.5, islandMask);
    }

    // 5. North Guardian Statue Causeway & Pedestal behind the island
    if (oDz <= -46 && oDz > -112 && Math.abs(oDx) < 34) {
      const statX = 1 - THREE.MathUtils.smoothstep(Math.abs(oDx), 18, 33);
      const statZ =
        THREE.MathUtils.smoothstep(oDz, -112, -96) * (1 - THREE.MathUtils.smoothstep(oDz, -54, -46));
      const statMask = statX * statZ;
      const statElev = oDz < -76 ? 11.4 : 8.5;
      oasisH = THREE.MathUtils.lerp(oasisH, statElev, statMask);
    }

    // 6. Direct Open South Dry-Land Avenue (gentle ~2-deg ramp straight from mainland road into village plaza)
    if (southLandMask > 0.001 && oDz > 34) {
      const rampT = THREE.MathUtils.smoothstep(oDz, 44, 175);
      const landEntryH = THREE.MathUtils.lerp(8.5, h, rampT);
      oasisH = THREE.MathUtils.lerp(oasisH, landEntryH, southLandMask);
    }

    h = THREE.MathUtils.lerp(h, oasisH, outerBlend);
  }

  // =========================================================================
  // DESOLATE GOTHIC CHURCH & AUTUMN ORE PLATEAU (-210, -685) — West of Oasis
  // =========================================================================
  if (Math.abs(x - DESOLATE_CHURCH_X) < 165 && Math.abs(z - DESOLATE_CHURCH_Z) < 165) {
    const dcDx = x - DESOLATE_CHURCH_X;
    const dcDz = z - DESOLATE_CHURCH_Z;
    const dcDist = Math.hypot(dcDx, dcDz);
    if (dcDist < 110) {
      const plateauMask = 1 - THREE.MathUtils.smoothstep(dcDist, 54, 108);
      h = THREE.MathUtils.lerp(h, 9.2, plateauMask);
    }
    // Raised golden Autumn Ore Ridge behind/west of the church with walkable ramp
    const ridgeDx = x - (DESOLATE_CHURCH_X - 72);
    const ridgeDz = z - (DESOLATE_CHURCH_Z + 12);
    const ridgeDist = Math.hypot(ridgeDx, ridgeDz);
    if (ridgeDist < 78) {
      const ridgeMask = 1 - THREE.MathUtils.smoothstep(ridgeDist, 38, 76);
      h = THREE.MathUtils.lerp(h, 14.2, ridgeMask);
    }
  }

  // =========================================================================
  // WESTERN WATERFALL RANCH & TURQUOISE BASIN (-255, 38) — Left of Spawn!
  // =========================================================================
  const wDx = x - WATERFALL_RANCH_X;
  const wDz = z - WATERFALL_RANCH_Z;
  const wDist = Math.hypot(wDx, wDz);
  if (wDist < 126) {
    const wBlend = 1 - THREE.MathUtils.smoothstep(wDist, 94, 126);
    const crag = (fbm2D(x * 0.036 + 7, z * 0.036 - 5) - 0.5) * 2.8;
    let wfH = 3.2 + crag * 0.35;

    // 1. North/NE Steep Highland Waterfall Cliff Backdrop (z < 20 relative to center)
    const cliffWallZ = 1 - THREE.MathUtils.smoothstep(wDz, -22, -6);
    const cliffWallX = 1 - THREE.MathUtils.smoothstep(Math.abs(wDx + 4), 40, 78);
    const cliffMask = cliffWallZ * cliffWallX;
    if (cliffMask > 0.001) {
      const cliffRise = 26.5 + Math.max(0, -wDz - 24) * 0.28 + crag * 1.3;
      const terracedCliff = terraceCurve(cliffRise, 5.2, 0.52);
      wfH = THREE.MathUtils.lerp(wfH, terracedCliff, cliffMask);
    }

    // 2. Grassy Ranch Yard Lawn on Left/NW shelf (-304..-278, 4..36 -> wDx: -49..-23, wDz: -34..-2)
    const ranchDist = Math.hypot((wDx + 40) / 1.15, (wDz + 14) / 0.92);
    if (ranchDist < 28) {
      const ranchFlat = 1 - THREE.MathUtils.smoothstep(ranchDist, 18, 28);
      wfH = THREE.MathUtils.lerp(wfH, 2.95, ranchFlat);
    }

    // 3. Open South & East Grassy Viewing Shoreline (smooth walk-in from spawn!)
    const viewDist = Math.hypot((wDx - 4) / 1.45, (wDz - 36) / 0.85);
    if (viewDist < 36) {
      const viewFlat = 1 - THREE.MathUtils.smoothstep(viewDist, 20, 36);
      wfH = THREE.MathUtils.lerp(wfH, 3.05 + Math.max(0, wDz - 26) * 0.04, viewFlat);
    }

    // 4. Turquoise Lagoon Pond Basin (wDx: -20..+32, wDz: -14..+18)
    const pondWarp = (fbm2D(x * 0.045, z * 0.045) - 0.5) * 3.8;
    const pondR = Math.hypot((wDx - 5) / 1.38, (wDz - 2) / 0.82) + pondWarp * 0.25;
    if (pondR < 25) {
      const pondMask = 1 - THREE.MathUtils.smoothstep(pondR, 14, 25);
      wfH = THREE.MathUtils.lerp(wfH, -1.75, pondMask);
    }

    // 5. Outflow Stream winding SW beneath the Log Bridge (-288, 50)
    const streamD = Math.min(
      pointToSegmentDist2D(x, z, WATERFALL_RANCH_X - 18, WATERFALL_RANCH_Z + 8, WATERFALL_RANCH_X - 36, WATERFALL_RANCH_Z + 14),
      pointToSegmentDist2D(x, z, WATERFALL_RANCH_X - 36, WATERFALL_RANCH_Z + 14, WATERFALL_RANCH_X - 66, WATERFALL_RANCH_Z + 38)
    );
    if (streamD < 9.5) {
      const sMask = 1 - THREE.MathUtils.smoothstep(streamD, 3.6, 9.5);
      wfH = THREE.MathUtils.lerp(wfH, -1.48, sMask);
    }

    h = THREE.MathUtils.lerp(h, wfH, wBlend);
  }

  // =========================================================================
  // SLANTED JAGGED MONOLITH CANYON (-435, -215) — Autumn Trees & Golden Plain
  // =========================================================================
  const sDx = x - SLANTED_SPIRE_X;
  const sDz = z - SLANTED_SPIRE_Z;
  const sDist = Math.hypot(sDx, sDz);
  if (sDist < 152) {
    const sBlend = 1 - THREE.MathUtils.smoothstep(sDist, 114, 152);
    const crag = (fbm2D(x * 0.028 - 11, z * 0.028 + 13) - 0.5) * 3.2;
    let spireH = 6.8 + crag * 0.18;

    // 1. Wide Flat Golden-Tan Foreground Meadow (sDx: +10, sDz: +34)
    const plainD = Math.hypot((sDx - 8) / 1.22, (sDz - 34) / 0.95);
    if (plainD < 68) {
      const pFlat = 1 - THREE.MathUtils.smoothstep(plainD, 42, 68);
      spireH = THREE.MathUtils.lerp(spireH, 6.85 + Math.sin(x * 0.04) * 0.16, pFlat);
    }

    // 2. Rocky Base Mound directly under the Colossal Slanted Rock Spire (sDx: -6, sDz: -34)
    const baseD = Math.hypot((sDx + 6) / 1.3, (sDz + 34) / 0.9);
    if (baseD < 34) {
      const bMask = 1 - THREE.MathUtils.smoothstep(baseD, 10, 34);
      spireH = THREE.MathUtils.lerp(spireH, 15.5 + crag * 0.85, bMask);
    }

    // 3. Flanking Rugged Dark Canyon Rim Cliffs on Far West & North edges
    const rimWest = THREE.MathUtils.smoothstep(-sDx, 48, 86);
    const rimNorth = THREE.MathUtils.smoothstep(-sDz, 46, 84);
    const rimMask = Math.max(rimWest, rimNorth);
    if (rimMask > 0.001) {
      const canyonWall = terraceCurve(24.5 + rimMask * 11 + crag * 1.4, 5.4, 0.56);
      spireH = THREE.MathUtils.lerp(spireH, canyonWall, rimMask * 0.92);
    }

    h = THREE.MathUtils.lerp(h, spireH, sBlend);
  }

  // =========================================================================
  // TERRACED COASTAL RED-SANDSTONE COAL MESAS & WATER ISLANDS
  // =========================================================================
  for (let m = 0; m < REDROCK_MESAS.length; m++) {
    const rm = REDROCK_MESAS[m];
    const sc = rm.scale;
    const dx = (x - rm.x) / sc;
    const dz = (z - rm.z) / sc;
    const dist = Math.hypot(dx, dz);
    const maxR = rm.waterIsland ? 166 : 125;
    if (dist > maxR) continue;

    // For SW/W/NW Water Islands: carve a clean open turquoise sea moat around the island first!
    if (rm.waterIsland && dist > 80) {
      const moatT =
        THREE.MathUtils.smoothstep(dist, 80, 104) *
        (1 - THREE.MathUtils.smoothstep(dist, 134, 166));
      h = THREE.MathUtils.lerp(h, -2.6, moatT);
    }
    if (dist > 118) continue;

    // Gentle sandy beach ring + turquoise shallow apron
    const outerFade = 1 - THREE.MathUtils.smoothstep(dist, 86, 118);
    const crag = (fbm2D(x * 0.032 + m * 5, z * 0.032 - m * 3) - 0.5) * 2.2;
    let mesaH = THREE.MathUtils.lerp(2.1 + crag * 0.2, -2.1, THREE.MathUtils.smoothstep(dist, 64, 98));

    // Lower broad sandstone shelf (asymmetric cape footprint matching coastal sandstone mesa)
    const shelf1Dist = Math.hypot((dx + 14) / 1.25, (dz - 4) / 0.92);
    if (shelf1Dist < 54) {
      const s1 = 1 - THREE.MathUtils.smoothstep(shelf1Dist, 36, 54);
      mesaH = THREE.MathUtils.lerp(mesaH, 7.6 + crag * 0.25, s1);
    }

    // Middle flat coal-ore terrace shelf
    const shelf2Dist = Math.hypot((dx - 4) / 1.05, (dz + 6) / 0.88);
    if (shelf2Dist < 36) {
      const s2 = 1 - THREE.MathUtils.smoothstep(shelf2Dist, 22, 36);
      mesaH = THREE.MathUtils.lerp(mesaH, 13.8 + crag * 0.2, s2);
    }

    // Upper sandstone ore ledge + rounded sandstone peak dome
    const shelf3Dist = Math.hypot((dx - 10) / 0.85, (dz + 14) / 0.82);
    if (shelf3Dist < 22) {
      const s3 = 1 - THREE.MathUtils.smoothstep(shelf3Dist, 12, 22);
      mesaH = THREE.MathUtils.lerp(mesaH, 20.2 + crag * 0.15, s3);
    }
    const peakDist = Math.hypot(dx - 8, dz + 20);
    if (peakDist < 14) {
      const pk = 1 - THREE.MathUtils.smoothstep(peakDist, 3, 14);
      mesaH = THREE.MathUtils.lerp(mesaH, 27.4 + pk * 2.4, pk);
    }

    // Walkable stepped ramp on South/SE side so player can smoothly walk up onto every ore shelf
    if (dz > 8 && dz < 68 && Math.abs(dx - 8) < 16) {
      const rampX = 1 - THREE.MathUtils.smoothstep(Math.abs(dx - 8), 8, 16);
      const rampT = 1 - THREE.MathUtils.clamp((dz - 12) / 48, 0, 1);
      const rampY = THREE.MathUtils.lerp(2.1, 14.5, rampT);
      mesaH = Math.max(mesaH, THREE.MathUtils.lerp(mesaH, rampY, rampX * 0.88));
    }

    h = THREE.MathUtils.lerp(h, mesaH, outerFade);
  }

  // =========================================================================
  // ELONGATED GOLDEN SANDSTONE BOSS MOUNTAIN (replaces blank red crater at 240, 95)
  // =========================================================================
  const gmDx = x - GOLD_MOUNTAIN_X;
  const gmDz = z - GOLD_MOUNTAIN_Z;
  const gmDist = Math.hypot(gmDx, gmDz);
  if (gmDist < 144) {
    const gmBlend = 1 - THREE.MathUtils.smoothstep(gmDist, 108, 144);
    const cosA = 0.961;
    const sinA = -0.276;
    const lx = gmDx * cosA - gmDz * sinA;
    const lz = gmDx * sinA + gmDz * cosA;
    const crag = (fbm2D(x * 0.032 + 9.4, z * 0.032 - 5.2) - 0.5) * 2.4;

    let mtnH = 3.6 + crag * 0.22;

    // Turquoise oasis spring pool at the southern foothills
    const springD = Math.hypot(gmDx + 24, gmDz - 72);
    if (springD < 21) {
      const spMask = 1 - THREE.MathUtils.smoothstep(springD, 9, 21);
      mtnH = THREE.MathUtils.lerp(mtnH, -1.45, spMask);
    }

    // Tier 1: Long lower sandstone ridge terrace (stretches ~200m end-to-end)
    const t1 = Math.hypot(lx / 94, lz / 56);
    if (t1 < 1.0) {
      const m1 = 1 - THREE.MathUtils.smoothstep(t1, 0.72, 1.0);
      mtnH = THREE.MathUtils.lerp(mtnH, 14.5 + crag * 0.18, m1);
    }

    // Sweeping Western Sandstone Terrace Wing (matches wide flat left shelf in reference)
    const wingD = Math.hypot((lx + 68) / 38, (lz - 8) / 28);
    if (wingD < 1.0) {
      const wM = 1 - THREE.MathUtils.smoothstep(wingD, 0.65, 1.0);
      mtnH = THREE.MathUtils.lerp(mtnH, 14.5 + crag * 0.15, wM);
    }

    // Tier 2: Broad middle golden-sandstone plateau
    const t2 = Math.hypot((lx - 10) / 62, (lz + 6) / 40);
    if (t2 < 1.0) {
      const m2 = 1 - THREE.MathUtils.smoothstep(t2, 0.68, 1.0);
      mtnH = THREE.MathUtils.lerp(mtnH, 27.5 + crag * 0.16, m2);
    }

    // Tier 3: Upper boss-guard terrace
    const t3 = Math.hypot((lx - 8) / 40, (lz + 10) / 28);
    if (t3 < 1.0) {
      const m3 = 1 - THREE.MathUtils.smoothstep(t3, 0.64, 1.0);
      mtnH = THREE.MathUtils.lerp(mtnH, 40.5 + crag * 0.14, m3);
    }

    // Tier 4: Spacious Flat Summit Boss Arena (~54m elevation)
    const t4 = Math.hypot((lx + 2) / 24, (lz + 6) / 20);
    if (t4 < 1.0) {
      const m4 = 1 - THREE.MathUtils.smoothstep(t4, 0.62, 1.0);
      mtnH = THREE.MathUtils.lerp(mtnH, 54.0 + crag * 0.08, m4);
    }

    // Rounded sandstone pinnacle dome crowning the northern edge of the Summit Arena
    const domeD = Math.hypot(lx - 2, lz + 25);
    if (domeD < 13) {
      const pk = 1 - THREE.MathUtils.smoothstep(domeD, 2.5, 13);
      mtnH = THREE.MathUtils.lerp(mtnH, 60.5 + pk * 2.2, pk);
    }

    // Walkable spiral sandstone switchback ramp from trailhead up to the 54m Boss Arena
    const rampSegs: [number, number, number, number, number, number][] = [
      [148, 128, 3.6, 198, 124, 14.5],
      [198, 124, 14.5, 272, 118, 27.5],
      [272, 118, 27.5, 276, 78, 40.5],
      [276, 78, 40.5, 244, 88, 54.0],
    ];
    for (let rs = 0; rs < rampSegs.length; rs++) {
      const [ax, az, ha, bx, bz, hb] = rampSegs[rs];
      const abx = bx - ax;
      const abz = bz - az;
      const lenSq = abx * abx + abz * abz || 1;
      const u = THREE.MathUtils.clamp(((x - ax) * abx + (z - az) * abz) / lenSq, 0, 1);
      const px = ax + abx * u;
      const pz = az + abz * u;
      const rDist = Math.hypot(x - px, z - pz);
      if (rDist < 10.5) {
        const rMask = 1 - THREE.MathUtils.smoothstep(rDist, 5.5, 10.5);
        const rH = THREE.MathUtils.lerp(ha, hb, u);
        mtnH = THREE.MathUtils.lerp(mtnH, rH, rMask * 0.92);
      }
    }

    h = THREE.MathUtils.lerp(h, mtnH, gmBlend);
  }

  // Far-apart flat rocky earth pillar build sites (applied last so inner pad stays razor-flat)
  for (let i = 0; i < ROCKY_BUILD_SITES.length; i++) {
    const s = ROCKY_BUILD_SITES[i];
    const dx = x - s.x;
    const dz = z - s.z;
    if (dx > s.rOut || dx < -s.rOut || dz > s.rOut || dz < -s.rOut) continue;
    const d = Math.hypot(dx, dz);
    if (d < s.rOut) {
      const m = d <= s.rIn ? 1 : 1 - THREE.MathUtils.smoothstep(d, s.rIn, s.rOut);
      h = THREE.MathUtils.lerp(h, s.targetH, m);
    }
  }

  // Grey Rock & Yellow Mud Mountains (stepped peaks with wide flat perch ledges & easy walkable yellow mud ramps)
  for (let i = 0; i < MUD_ROCK_MOUNTAINS.length; i++) {
    const m = MUD_ROCK_MOUNTAINS[i];
    const dx = x - m.x;
    const dz = z - m.z;
    if (dx > m.rBase || dx < -m.rBase || dz > m.rBase || dz < -m.rBase) continue;
    const d = Math.hypot(dx, dz);
    if (d >= m.rBase) continue;
    const edgeMask = 1 - THREE.MathUtils.smoothstep(d, m.rBase * 0.72, m.rBase);
    const radial = 1 - THREE.MathUtils.clamp(d / m.rBase, 0, 1);
    const ridgeNoise = fbm2D(x * 0.045 + m.seed * 1.7, z * 0.045 - m.seed * 2.9);
    let mtnH = Math.max(h, 4.2) + Math.pow(radial, 1.38) * m.peakH + (ridgeNoise - 0.45) * 4.8 * radial;
    // Slight terrace stepping for dramatic layered rock strata
    mtnH = THREE.MathUtils.lerp(mtnH, Math.round(mtnH / 3.4) * 3.4, 0.28 * radial);

    const cos = Math.cos(m.rampAngle);
    const sin = Math.sin(m.rampAngle);
    const along = dx * cos + dz * sin;
    const side = Math.abs(-dx * sin + dz * cos);

    // Wide flat landing terrace outside the cave mouth where flying Pals sit & rest
    const perch = getMudRockMountainPerchPos(m);
    const perchD = Math.hypot(x - perch.x, z - perch.z);
    if (perchD < 25) {
      const pMask = 1 - THREE.MathUtils.smoothstep(perchD, 13, 25);
      mtnH = THREE.MathUtils.lerp(mtnH, m.ledgeH, pMask * 0.94);
    }

    // Gentle walkable yellow-mud ramp rising straight up from the base to the perch terrace
    const rampStart = m.rBase * 0.48;
    const rampEnd = m.rBase * 0.96;
    if (along >= rampStart && along <= rampEnd && side < 20) {
      const u = THREE.MathUtils.clamp((along - rampStart) / (rampEnd - rampStart), 0, 1);
      const rSideMask = 1 - THREE.MathUtils.smoothstep(side, 8.5, 20);
      const targetRampH = THREE.MathUtils.lerp(m.ledgeH, Math.max(3.6, h), u);
      mtnH = THREE.MathUtils.lerp(mtnH, targetRampH, rSideMask * 0.92);
    }

    h = THREE.MathUtils.lerp(h, mtnH, edgeMask);
  }

  return h;
}

// Dual async terrain canvases:
// 1. Starter Sakurajima High-Res Tile (720 x 585 covering [-2400..2400] x [-2100..1800])
// 2. Full Archipelago Overview Canvas (520 x 496 covering [-6800..6800] x [-7000..6000])
// Every zoom/pan frame blits via GPU drawImage in <1ms — zero main-thread freezes!
const STARTER_TEX_W = 720;
const STARTER_TEX_H = 585;
const FULL_TEX_W = 520;
const FULL_TEX_H = 496;

let cachedStarterCanvas: HTMLCanvasElement | null = null;
let starterImageData: ImageData | null = null;
let starterRowsDone = 0;

let cachedFullCanvas: HTMLCanvasElement | null = null;
let fullImageData: ImageData | null = null;
let fullRowsDone = 0;

let fogScratchCanvas: HTMLCanvasElement | null = null;
let prewarmScheduled = false;

function sampleTerrainPixelRgb(wx: number, wz: number, shadeStep = 28): [number, number, number] {
  const h = sampleContinentGroundHeight(wx, wz);
  const marshM = getMarshMask(wx, wz);

  let r = 18;
  let g = 74;
  let b = 104;

  if (h < 0) {
    // Shallow turquoise marsh lagoons vs deep ocean
    if (marshM > 0.25) {
      const sh = THREE.MathUtils.clamp(1 + h / 1.4, 0, 1);
      r = Math.round(52 + sh * 42);
      g = Math.round(146 + sh * 42);
      b = Math.round(148 + sh * 28);
    } else {
      const shallow = THREE.MathUtils.clamp(1 + h / 4.2, 0, 1);
      r = Math.round(14 + shallow * 30);
      g = Math.round(62 + shallow * 74);
      b = Math.round(92 + shallow * 54);
    }
  } else {
    const hx = sampleContinentGroundHeight(wx + shadeStep, wz);
    const hz = sampleContinentGroundHeight(wx, wz + shadeStep);
    const hillShade = THREE.MathUtils.clamp(0.94 + (h - hx) * 0.036 + (h - hz) * 0.032, 0.56, 1.26);

    const sakura = isSakuraZone(wx, wz);
    const isStarterRegion = Math.abs(wx) < 1650 && wz > -1700 && wz < 1300;
    const isPinkShore = isStarterRegion && isSakuraBeachSand(wx, wz);

    // Check Volcanic Craters on Sakurajima first
    let craterHit: { inner: boolean; redRim: boolean } | null = null;
    if (isStarterRegion) {
      for (let i = 0; i < SAKURA_CRATERS.length; i++) {
        const cr = SAKURA_CRATERS[i];
        const d = Math.hypot(wx - cr.x, wz - cr.z);
        if (d < cr.r * 0.72) {
          craterHit = { inner: true, redRim: false };
          break;
        } else if (cr.redRim && d < cr.r * 1.15) {
          craterHit = { inner: false, redRim: true };
          break;
        }
      }
    }

    if (craterHit?.inner) {
      r = Math.round(44 * hillShade);
      g = Math.round(28 * hillShade);
      b = Math.round(36 * hillShade);
    } else if (craterHit?.redRim) {
      r = Math.round(188 * hillShade);
      g = Math.round(66 * hillShade);
      b = Math.round(64 * hillShade);
    } else if (getSnowRingFactor(wx, wz) > 0.35) {
      // Snow Ring Continent: dazzling white snow & icy glacial cyan lowlands on the 2D World Map!
      const isIceBand = h < 3.6;
      const baseR = isIceBand ? 148 : 234;
      const baseG = isIceBand ? 212 : 244;
      const baseB = isIceBand ? 242 : 254;
      r = Math.round(Math.min(255, baseR * Math.max(0.76, hillShade)));
      g = Math.round(Math.min(255, baseG * Math.max(0.78, hillShade)));
      b = Math.round(Math.min(255, baseB * Math.max(0.82, hillShade)));
    } else if (isPinkShore && h < 6.4) {
      // Iconic pale lavender-pink outer shores of Sakurajima!
      const ridgeShade = Math.max(0.76, hillShade);
      r = Math.round(234 * ridgeShade);
      g = Math.round(209 * ridgeShade);
      b = Math.round(224 * ridgeShade);
    } else if (h < 1.35) {
      r = Math.round(224 * hillShade);
      g = Math.round(211 * hillShade);
      b = Math.round(176 * hillShade);
    } else {
      const w = getBiomeWeights(wx, wz);
      const eR = 120, eG = 194, eB = 78;
      const zR = 108, zG = 186, zB = 96;
      const cR = 44, cG = 36, cB = 48;
      const fR = h > 8.2 ? 236 : 96, fG = h > 8.2 ? 245 : 154, fB = h > 8.2 ? 252 : 98;
      const dR = 224, dG = 196, dB = 148;
      const jR = 76, jG = 162, jB = 84;
      const tR = 76, tG = 48, tB = 118;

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

      // Southeastern teal marshlands
      if (marshM > 0.15) {
        r = Math.round(THREE.MathUtils.lerp(r, 82 * hillShade, marshM * 0.72));
        g = Math.round(THREE.MathUtils.lerp(g, 146 * hillShade, marshM * 0.72));
        b = Math.round(THREE.MathUtils.lerp(b, 128 * hillShade, marshM * 0.72));
      }

      // Rocky slate ridge cliffs where height rises sharply
      const slopeApprox = Math.max(Math.abs(h - hx), Math.abs(h - hz)) / Math.max(1, shadeStep);
      if (slopeApprox > 0.36 && !w.frost && !w.desert) {
        const rockMix = THREE.MathUtils.clamp((slopeApprox - 0.34) * 1.4, 0, 0.78);
        r = Math.round(THREE.MathUtils.lerp(r, 134 * hillShade, rockMix));
        g = Math.round(THREE.MathUtils.lerp(g, 138 * hillShade, rockMix));
        b = Math.round(THREE.MathUtils.lerp(b, 148 * hillShade, rockMix));
      }

      // Cherry Blossom Canopy Speckles & Sakura Swirls in central-west grove
      if (sakura > 0.24 && !isPinkShore) {
        const blossomNoise = fbm2D(wx * 0.045 + 11, wz * 0.045 - 7);
        const sBlend = THREE.MathUtils.clamp(sakura * (blossomNoise > 0.48 ? 0.92 : 0.42), 0, 0.92);
        r = Math.round(THREE.MathUtils.lerp(r, 232 * hillShade, sBlend));
        g = Math.round(THREE.MathUtils.lerp(g, 178 * hillShade, sBlend));
        b = Math.round(THREE.MathUtils.lerp(b, 206 * hillShade, sBlend));
      }

      if (Math.hypot(wx - FROST_LAKE_X, wz - FROST_LAKE_Z) < 62) {
        r = 165;
        g = 220;
        b = 248;
      }

      if (w.emerald + w.zephyr + w.jade > 0.35) {
        const trail = getTrailMask(wx, wz);
        if (trail > 0.14) {
          r = Math.round(THREE.MathUtils.lerp(r, 214, trail * 0.82));
          g = Math.round(THREE.MathUtils.lerp(g, 198, trail * 0.82));
          b = Math.round(THREE.MathUtils.lerp(b, 166, trail * 0.82));
        }
      }

      if (w.cinder > 0.3 && isMagmaVein(wx, wz)) {
        r = 225;
        g = 56;
        b = 34;
      }

      // Broad light/dark organic land tone contrast so meadows feel sunlit & forests/earth feel deep and rich
      const macroTone = fbm2D(wx * 0.0085 + 3.4, wz * 0.0085 - 2.1);
      const midTone = fbm2D(wx * 0.026 - 6.2, wz * 0.026 + 4.7);
      const toneMult = THREE.MathUtils.clamp(0.76 + macroTone * 0.34 + (midTone - 0.5) * 0.24, 0.72, 1.24);
      r = Math.round(r * toneMult);
      g = Math.round(g * toneMult);
      b = Math.round(b * toneMult);
    }

    r = Math.min(255, Math.max(0, r));
    g = Math.min(255, Math.max(0, g));
    b = Math.min(255, Math.max(0, b));
  }

  // Desolate Gothic Church Courtyard (lush sunlit olive-green) & Autumn Ore Ridge (warm golden-ochre)
  if (Math.abs(wx - DESOLATE_CHURCH_X) < 145 && Math.abs(wz - DESOLATE_CHURCH_Z) < 145) {
    const dcDist = Math.hypot(wx - DESOLATE_CHURCH_X, wz - DESOLATE_CHURCH_Z);
    const ridgeDist = Math.hypot(wx - (DESOLATE_CHURCH_X - 72), wz - (DESOLATE_CHURCH_Z + 12));
    if (dcDist < 112 || ridgeDist < 82) {
      const hx = sampleContinentGroundHeight(wx + shadeStep, wz);
      const hz = sampleContinentGroundHeight(wx, wz + shadeStep);
      const hillShade = THREE.MathUtils.clamp(0.95 + (h - hx) * 0.032 + (h - hz) * 0.028, 0.62, 1.2);
      const courtT = 1 - THREE.MathUtils.smoothstep(dcDist, 28, 62);
      const ridgeT = 1 - THREE.MathUtils.smoothstep(ridgeDist, 24, 66);
      const grassR = 126, grassG = 158, grassB = 72;
      const ochreR = 194, ochreG = 158, ochreB = 92;
      if (ridgeT > courtT * 0.8) {
        const wMix = THREE.MathUtils.clamp(ridgeT, 0, 1);
        const rOut = THREE.MathUtils.lerp(grassR, ochreR, wMix);
        const gOut = THREE.MathUtils.lerp(grassG, ochreG, wMix);
        const bOut = THREE.MathUtils.lerp(grassB, ochreB, wMix);
        return [
          Math.min(255, Math.max(0, Math.round(rOut * hillShade))),
          Math.min(255, Math.max(0, Math.round(gOut * hillShade))),
          Math.min(255, Math.max(0, Math.round(bOut * hillShade))),
        ];
      }
      const wMix = THREE.MathUtils.clamp(Math.max(courtT, 1 - THREE.MathUtils.smoothstep(dcDist, 62, 112)), 0, 1);
      const rOut = THREE.MathUtils.lerp(ochreR, grassR, wMix);
      const gOut = THREE.MathUtils.lerp(ochreG, grassG, wMix);
      const bOut = THREE.MathUtils.lerp(ochreB, grassB, wMix);
      return [
        Math.min(255, Math.max(0, Math.round(rOut * hillShade))),
        Math.min(255, Math.max(0, Math.round(gOut * hillShade))),
        Math.min(255, Math.max(0, Math.round(bOut * hillShade))),
      ];
    }
  }

  const oDx = wx - OASIS_SANCTUARY_X;
  const oDz = wz - OASIS_SANCTUARY_Z;
  const oDist = Math.hypot(oDx, oDz);
  if (oDist < 230) {
    if (h < 0) {
      const sh = THREE.MathUtils.clamp(1 + h / 2.6, 0, 1);
      return [
        Math.round(28 + sh * 38),
        Math.round(164 + sh * 42),
        Math.round(176 + sh * 32),
      ];
    }
    const hx = sampleContinentGroundHeight(wx + shadeStep, wz);
    const hz = sampleContinentGroundHeight(wx, wz + shadeStep);
    const hillShade = THREE.MathUtils.clamp(0.94 + (h - hx) * 0.036 + (h - hz) * 0.032, 0.56, 1.24);
    if (h < 2.2) {
      return [
        Math.min(255, Math.round(226 * hillShade)),
        Math.min(255, Math.round(196 * hillShade)),
        Math.min(255, Math.round(152 * hillShade)),
      ];
    }
    const strata = Math.sin(h * 1.25) * 10;
    return [
      Math.min(255, Math.max(0, Math.round((196 + strata) * hillShade))),
      Math.min(255, Math.max(0, Math.round((118 + strata * 0.6) * hillShade))),
      Math.min(255, Math.max(0, Math.round((82 + strata * 0.4) * hillShade))),
    ];
  }

  const wDist = Math.hypot(wx - WATERFALL_RANCH_X, wz - WATERFALL_RANCH_Z);
  if (wDist < 110) {
    if (h < 0.25) {
      const sh = THREE.MathUtils.clamp(1 + h / 2.0, 0, 1);
      return [
        Math.round(28 + sh * 40),
        Math.round(178 + sh * 42),
        Math.round(202 + sh * 32),
      ];
    }
    const hx = sampleContinentGroundHeight(wx + shadeStep, wz);
    const hz = sampleContinentGroundHeight(wx, wz + shadeStep);
    const hillShade = THREE.MathUtils.clamp(0.95 + (h - hx) * 0.036 + (h - hz) * 0.032, 0.56, 1.24);
    const slopeApprox = Math.max(Math.abs(h - hx), Math.abs(h - hz)) / Math.max(1, shadeStep);
    if (slopeApprox > 0.34 || h > 10.5) {
      return [
        Math.min(255, Math.round(118 * hillShade)),
        Math.min(255, Math.round(114 * hillShade)),
        Math.min(255, Math.round(118 * hillShade)),
      ];
    }
    return [
      Math.min(255, Math.round(88 * hillShade)),
      Math.min(255, Math.round(138 * hillShade)),
      Math.min(255, Math.round(58 * hillShade)),
    ];
  }

  const sDist = Math.hypot(wx - SLANTED_SPIRE_X, wz - SLANTED_SPIRE_Z);
  if (sDist < 138) {
    const hx = sampleContinentGroundHeight(wx + shadeStep, wz);
    const hz = sampleContinentGroundHeight(wx, wz + shadeStep);
    const hillShade = THREE.MathUtils.clamp(0.95 + (h - hx) * 0.036 + (h - hz) * 0.032, 0.56, 1.24);
    const slopeApprox = Math.max(Math.abs(h - hx), Math.abs(h - hz)) / Math.max(1, shadeStep);
    if (slopeApprox > 0.32 || h > 11.5) {
      return [
        Math.min(255, Math.round(82 * hillShade)),
        Math.min(255, Math.round(76 * hillShade)),
        Math.min(255, Math.round(80 * hillShade)),
      ];
    }
    const autumnEdge = Math.hypot(wx - SLANTED_SPIRE_X, wz - SLANTED_SPIRE_Z + 12) > 48;
    if (autumnEdge && fbm2D(wx * 0.06, wz * 0.06) > 0.52) {
      return [
        Math.min(255, Math.round(176 * hillShade)),
        Math.min(255, Math.round(56 * hillShade)),
        Math.min(255, Math.round(38 * hillShade)),
      ];
    }
    return [
      Math.min(255, Math.round(202 * hillShade)),
      Math.min(255, Math.round(166 * hillShade)),
      Math.min(255, Math.round(104 * hillShade)),
    ];
  }

  for (let m = 0; m < REDROCK_MESAS.length; m++) {
    const rm = REDROCK_MESAS[m];
    const mDist = Math.hypot((wx - rm.x) / rm.scale, (wz - rm.z) / rm.scale);
    if (mDist < (rm.waterIsland ? 142 : 120)) {
      if (h < 0) {
        const sh = THREE.MathUtils.clamp(1 + h / 2.4, 0, 1);
        return [
          Math.round(28 + sh * 44),
          Math.round(168 + sh * 44),
          Math.round(186 + sh * 34),
        ];
      }
      const hx = sampleContinentGroundHeight(wx + shadeStep, wz);
      const hz = sampleContinentGroundHeight(wx, wz + shadeStep);
      const hillShade = THREE.MathUtils.clamp(0.94 + (h - hx) * 0.036 + (h - hz) * 0.032, 0.58, 1.24);
      if (h < 2.6) {
        return [
          Math.min(255, Math.round(234 * hillShade)),
          Math.min(255, Math.round(212 * hillShade)),
          Math.min(255, Math.round(176 * hillShade)),
        ];
      }
      const strata = Math.sin(h * 1.4) * 12;
      return [
        Math.min(255, Math.max(0, Math.round((201 + strata) * hillShade))),
        Math.min(255, Math.max(0, Math.round((123 + strata * 0.6) * hillShade))),
        Math.min(255, Math.max(0, Math.round((80 + strata * 0.4) * hillShade))),
      ];
    }
  }

  const gmDist = Math.hypot(wx - GOLD_MOUNTAIN_X, wz - GOLD_MOUNTAIN_Z);
  if (gmDist < 138) {
    if (h < 0.2) {
      const sh = THREE.MathUtils.clamp(1 + h / 1.8, 0, 1);
      return [
        Math.round(32 + sh * 42),
        Math.round(174 + sh * 44),
        Math.round(196 + sh * 32),
      ];
    }
    const hx = sampleContinentGroundHeight(wx + shadeStep, wz);
    const hz = sampleContinentGroundHeight(wx, wz + shadeStep);
    const hillShade = THREE.MathUtils.clamp(0.95 + (h - hx) * 0.032 + (h - hz) * 0.028, 0.58, 1.24);
    const slopeApprox = Math.max(Math.abs(h - hx), Math.abs(h - hz)) / Math.max(1, shadeStep);
    if (h < 4.3 && slopeApprox < 0.24) {
      return [
        Math.min(255, Math.round(234 * hillShade)),
        Math.min(255, Math.round(212 * hillShade)),
        Math.min(255, Math.round(170 * hillShade)),
      ];
    }
    const strata = Math.sin(h * 1.35) * 11;
    if (slopeApprox > 0.34) {
      return [
        Math.min(255, Math.max(0, Math.round((176 + strata) * hillShade))),
        Math.min(255, Math.max(0, Math.round((106 + strata * 0.6) * hillShade))),
        Math.min(255, Math.max(0, Math.round((58 + strata * 0.35) * hillShade))),
      ];
    }
    return [
      Math.min(255, Math.max(0, Math.round((220 + strata) * hillShade))),
      Math.min(255, Math.max(0, Math.round((172 + strata * 0.7) * hillShade))),
      Math.min(255, Math.max(0, Math.round((96 + strata * 0.4) * hillShade))),
    ];
  }

  // Paint all 5 new turquoise lakes & golden/rosy biome landmarks accurately on the World Map
  if (h < 0.1) {
    for (let li = 0; li < WORLD_LAKES.length; li++) {
      const lk = WORLD_LAKES[li];
      if (Math.hypot(wx - lk.x, wz - lk.z) < lk.radius + 18) {
        const sh = THREE.MathUtils.clamp(1 + h / 2.2, 0, 1);
        return [
          Math.round(34 + sh * 46),
          Math.round(176 + sh * 42),
          Math.round(214 + sh * 30),
        ];
      }
    }
  }
  if (Math.hypot(wx - SW_PINE_VALLEY_X, wz - SW_PINE_VALLEY_Z) < 115 && h >= 1.2) {
    return [Math.min(255, Math.round(r * 1.18 + 38)), Math.min(255, Math.round(g * 1.12 + 22)), Math.max(0, Math.round(b * 0.72))];
  }
  if (Math.hypot(wx - TEMPLE_RUINS_X, wz - TEMPLE_RUINS_Z) < 92 && h >= 1.2) {
    return [Math.min(255, Math.round(THREE.MathUtils.lerp(r, 214, 0.65))), Math.min(255, Math.round(THREE.MathUtils.lerp(g, 174, 0.65))), Math.min(255, Math.round(THREE.MathUtils.lerp(b, 152, 0.65)))];
  }
  if (Math.hypot(wx - SKYFANG_SPIRE_X, wz - SKYFANG_SPIRE_Z) < 95 && h >= 1.5) {
    const tone = h > 12 ? 156 : 196;
    return [Math.round(THREE.MathUtils.lerp(r, tone, 0.52)), Math.round(THREE.MathUtils.lerp(g, tone - 8, 0.45)), Math.round(THREE.MathUtils.lerp(b, tone - 12, 0.42))];
  }
  if ((Math.hypot(wx - BLOSSOM_MANOR_X, wz - BLOSSOM_MANOR_Z) < 95 || Math.hypot(wx - SAKURA_PROMENADE_X, wz - SAKURA_PROMENADE_Z) < 105) && h >= 1.2) {
    return [Math.round(THREE.MathUtils.lerp(r, 244, 0.58)), Math.round(THREE.MathUtils.lerp(g, 206, 0.58)), Math.round(THREE.MathUtils.lerp(b, 224, 0.58))];
  }
  if (Math.hypot(wx - AUTUMN_MARKET_X, wz - AUTUMN_MARKET_Z) < 95 && h >= 1.2) {
    return [Math.round(THREE.MathUtils.lerp(r, 222, 0.52)), Math.round(THREE.MathUtils.lerp(g, 184, 0.52)), Math.round(THREE.MathUtils.lerp(b, 120, 0.52))];
  }
  if (Math.hypot(wx - CLIFFSIDE_CITADEL_X, wz - CLIFFSIDE_CITADEL_Z) < 95 && h >= 1.2) {
    return [Math.round(THREE.MathUtils.lerp(r, 208, 0.48)), Math.round(THREE.MathUtils.lerp(g, 168, 0.48)), Math.round(THREE.MathUtils.lerp(b, 134, 0.48))];
  }

  const rockyInfo = getRockyBuildSiteInfo(wx, wz);
  if (rockyInfo.mask > 0.02 && rockyInfo.site && h >= 0.6) {
    const grit = fbm2D(wx * 0.08 + 5.1, wz * 0.08 - 3.7);
    const bc = rockyInfo.site.baseColorHex;
    const ac = rockyInfo.site.accentColorHex;
    const br = (bc >> 16) & 255;
    const bg = (bc >> 8) & 255;
    const bb = bc & 255;
    const ar = (ac >> 16) & 255;
    const ag = (ac >> 8) & 255;
    const ab = ac & 255;
    const rkR = THREE.MathUtils.lerp(br, ar, grit);
    const rkG = THREE.MathUtils.lerp(bg, ag, grit);
    const rkB = THREE.MathUtils.lerp(bb, ab, grit);
    return [
      Math.round(THREE.MathUtils.lerp(r, rkR, rockyInfo.mask)),
      Math.round(THREE.MathUtils.lerp(g, rkG, rockyInfo.mask)),
      Math.round(THREE.MathUtils.lerp(b, rkB, rockyInfo.mask)),
    ];
  }

  const mudMtn = getMudRockMountainMask(wx, wz);
  if (mudMtn.mask > 0.04 && h >= 1.2) {
    const tex = fbm2D(wx * 0.09 - 2.3, wz * 0.09 + 4.1);
    // Slate grey rock base
    const grR = THREE.MathUtils.lerp(94, 138, tex);
    const grG = THREE.MathUtils.lerp(98, 140, tex);
    const grB = THREE.MathUtils.lerp(106, 146, tex);
    // Warm yellow-ochre mud streaks, ramp & perch ledges
    const mdR = THREE.MathUtils.lerp(184, 218, tex);
    const mdG = THREE.MathUtils.lerp(148, 182, tex);
    const mdB = THREE.MathUtils.lerp(64, 92, tex);
    const tR = THREE.MathUtils.lerp(grR, mdR, mudMtn.mudMix);
    const tG = THREE.MathUtils.lerp(grG, mdG, mudMtn.mudMix);
    const tB = THREE.MathUtils.lerp(grB, mdB, mudMtn.mudMix);
    return [
      Math.round(THREE.MathUtils.lerp(r, tR, mudMtn.mask)),
      Math.round(THREE.MathUtils.lerp(g, tG, mudMtn.mask)),
      Math.round(THREE.MathUtils.lerp(b, tB, mudMtn.mask)),
    ];
  }

  return [r, g, b];
}

function initStarterBuffer() {
  if (cachedStarterCanvas && starterImageData) return;
  const off = document.createElement('canvas');
  off.width = STARTER_TEX_W;
  off.height = STARTER_TEX_H;
  const ctx = off.getContext('2d');
  if (!ctx) return;
  cachedStarterCanvas = off;
  starterImageData = ctx.createImageData(STARTER_TEX_W, STARTER_TEX_H);
  starterRowsDone = 0;
}

function initFullBuffer() {
  if (cachedFullCanvas && fullImageData) return;
  const off = document.createElement('canvas');
  off.width = FULL_TEX_W;
  off.height = FULL_TEX_H;
  const ctx = off.getContext('2d');
  if (!ctx) return;
  cachedFullCanvas = off;
  fullImageData = ctx.createImageData(FULL_TEX_W, FULL_TEX_H);
  fullRowsDone = 0;
}

function bakeSlice(rowCount: number): boolean {
  initStarterBuffer();
  initFullBuffer();

  if (starterRowsDone < STARTER_TEX_H && cachedStarterCanvas && starterImageData) {
    const data = starterImageData.data;
    const endRow = Math.min(STARTER_TEX_H, starterRowsDone + rowCount);
    const shadeStep = 14;
    for (let py = starterRowsDone; py < endRow; py++) {
      const wz = STARTER_TILE_BOUNDS.minZ + (py / STARTER_TEX_H) * STARTER_TILE_BOUNDS.spanZ;
      for (let px = 0; px < STARTER_TEX_W; px++) {
        const wx = STARTER_TILE_BOUNDS.minX + (px / STARTER_TEX_W) * STARTER_TILE_BOUNDS.spanX;
        const [r, g, b] = sampleTerrainPixelRgb(wx, wz, shadeStep);
        const idx = (py * STARTER_TEX_W + px) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }
    starterRowsDone = endRow;
    if (starterRowsDone >= STARTER_TEX_H) {
      cachedStarterCanvas.getContext('2d')?.putImageData(starterImageData, 0, 0);
    }
    return false;
  }

  if (fullRowsDone < FULL_TEX_H && cachedFullCanvas && fullImageData) {
    const data = fullImageData.data;
    const endRow = Math.min(FULL_TEX_H, fullRowsDone + rowCount);
    const shadeStep = 28;
    for (let py = fullRowsDone; py < endRow; py++) {
      const wz = WORLD_MAP_BOUNDS.minZ + (py / FULL_TEX_H) * WORLD_MAP_BOUNDS.spanZ;
      for (let px = 0; px < FULL_TEX_W; px++) {
        const wx = WORLD_MAP_BOUNDS.minX + (px / FULL_TEX_W) * WORLD_MAP_BOUNDS.spanX;
        const [r, g, b] = sampleTerrainPixelRgb(wx, wz, shadeStep);
        const idx = (py * FULL_TEX_W + px) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }
    fullRowsDone = endRow;
    if (fullRowsDone >= FULL_TEX_H) {
      cachedFullCanvas.getContext('2d')?.putImageData(fullImageData, 0, 0);
      return true;
    }
    return false;
  }

  return true;
}

export function isWorldMapBaked(): boolean {
  return (
    starterRowsDone >= STARTER_TEX_H &&
    fullRowsDone >= FULL_TEX_H &&
    cachedStarterCanvas !== null &&
    cachedFullCanvas !== null
  );
}

export function getWorldMapBakeProgress(): number {
  const total = STARTER_TEX_H + FULL_TEX_H;
  return Math.min(100, Math.round(((starterRowsDone + fullRowsDone) / total) * 100));
}

export function prewarmWorldTerrainCache() {
  if (typeof document === 'undefined' || prewarmScheduled) return;
  prewarmScheduled = true;
  const step = () => {
    if (isWorldMapBaked()) return;
    const t0 = performance.now();
    let done = false;
    while (!done && performance.now() - t0 < 5) {
      done = bakeSlice(2);
    }
    if (!done) {
      setTimeout(step, 28);
    }
  };
  setTimeout(step, 260);
}

export function ensureWorldMapBakedAsync(
  onProgress?: (pct: number) => void,
  onComplete?: () => void
): () => void {
  if (isWorldMapBaked()) {
    onProgress?.(100);
    onComplete?.();
    return () => {};
  }
  let cancelled = false;
  let rafId = 0;
  const tick = () => {
    if (cancelled) return;
    const t0 = performance.now();
    let done = false;
    while (!done && performance.now() - t0 < 8) {
      done = bakeSlice(3);
    }
    onProgress?.(getWorldMapBakeProgress());
    if (done) {
      onComplete?.();
    } else {
      rafId = requestAnimationFrame(tick);
    }
  };
  rafId = requestAnimationFrame(tick);
  return () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
  };
}

function drawBlitFromBuffer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  srcCanvas: HTMLCanvasElement,
  srcMinX: number,
  srcMinZ: number,
  srcSpanX: number,
  srcSpanZ: number,
  viewMinX: number,
  viewMinZ: number,
  viewSpanX: number,
  viewSpanZ: number
) {
  ctx.fillStyle = '#0c3b5c';
  ctx.fillRect(0, 0, width, height);

  const interMinX = Math.max(viewMinX, srcMinX);
  const interMaxX = Math.min(viewMinX + viewSpanX, srcMinX + srcSpanX);
  const interMinZ = Math.max(viewMinZ, srcMinZ);
  const interMaxZ = Math.min(viewMinZ + viewSpanZ, srcMinZ + srcSpanZ);
  if (interMaxX <= interMinX || interMaxZ <= interMinZ) return;

  const sx = ((interMinX - srcMinX) / srcSpanX) * srcCanvas.width;
  const sy = ((interMinZ - srcMinZ) / srcSpanZ) * srcCanvas.height;
  const sw = ((interMaxX - interMinX) / srcSpanX) * srcCanvas.width;
  const sh = ((interMaxZ - interMinZ) / srcSpanZ) * srcCanvas.height;

  const dx = ((interMinX - viewMinX) / viewSpanX) * width;
  const dy = ((interMinZ - viewMinZ) / viewSpanZ) * height;
  const dw = ((interMaxX - interMinX) / viewSpanX) * width;
  const dh = ((interMaxZ - interMinZ) / viewSpanZ) * height;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(srcCanvas, sx, sy, sw, sh, dx, dy, dw, dh);
}

function applyFastFogOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewMinX: number,
  viewMinZ: number,
  viewSpanX: number,
  viewSpanZ: number,
  exploredSet: Set<string>
) {
  if (!fogScratchCanvas) {
    fogScratchCanvas = document.createElement('canvas');
  }
  const fw = Math.max(120, Math.round(width * 0.5));
  const fh = Math.max(96, Math.round(height * 0.5));
  if (fogScratchCanvas.width !== fw) fogScratchCanvas.width = fw;
  if (fogScratchCanvas.height !== fh) fogScratchCanvas.height = fh;
  const fctx = fogScratchCanvas.getContext('2d');
  if (!fctx) return;

  fctx.globalCompositeOperation = 'source-over';
  fctx.clearRect(0, 0, fw, fh);
  fctx.fillStyle = 'rgba(6, 18, 33, 0.92)';
  fctx.fillRect(0, 0, fw, fh);

  fctx.globalCompositeOperation = 'destination-out';

  // Punch soft holes ONLY for explored cells so the map starts very small and grows as you explore
  const radPx = (EXPLORE_REVEAL_RADIUS / viewSpanX) * fw;
  if (radPx > 1.0 && exploredSet.size > 0) {
    exploredSet.forEach((key) => {
      const [gxStr, gzStr] = key.split(',');
      const wx = (Number(gxStr) + 0.5) * EXPLORE_CELL_SIZE;
      const wz = (Number(gzStr) + 0.5) * EXPLORE_CELL_SIZE;
      const px = ((wx - viewMinX) / viewSpanX) * fw;
      const py = ((wz - viewMinZ) / viewSpanZ) * fh;
      if (px < -radPx || px > fw + radPx || py < -radPx || py > fh + radPx) return;
      const g = fctx.createRadialGradient(px, py, radPx * 0.45, px, py, radPx);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      fctx.fillStyle = g;
      fctx.beginPath();
      fctx.arc(px, py, radPx, 0, Math.PI * 2);
      fctx.fill();
    });
  }

  ctx.drawImage(fogScratchCanvas, 0, 0, width, height);
}

function drawCrispWorldTrails(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewMinX: number,
  viewMinZ: number,
  viewSpanX: number,
  viewSpanZ: number
) {
  const pxPerMeter = width / Math.max(1, viewSpanX);
  const lineW = Math.max(1.2, Math.min(5.5, pxPerMeter * 7.5));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < WORLD_TRAIL_SEGMENTS.length; i++) {
    const [ax, az, bx, bz] = WORLD_TRAIL_SEGMENTS[i];
    const x1 = ((ax - viewMinX) / viewSpanX) * width;
    const y1 = ((az - viewMinZ) / viewSpanZ) * height;
    const x2 = ((bx - viewMinX) / viewSpanX) * width;
    const y2 = ((bz - viewMinZ) / viewSpanZ) * height;
    if (
      Math.max(x1, x2) < -20 ||
      Math.min(x1, x2) > width + 20 ||
      Math.max(y1, y2) < -20 ||
      Math.min(y1, y2) > height + 20
    ) {
      continue;
    }
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  if (viewSpanX < 2800) {
    ctx.strokeStyle = 'rgba(72, 54, 34, 0.34)';
    ctx.lineWidth = lineW + 1.8;
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(226, 206, 168, 0.72)';
  ctx.lineWidth = lineW;
  ctx.stroke();
  ctx.restore();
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

  const viewSpanZ = viewSpanX * (height / Math.max(1, width));
  const viewMinX = centerX - viewSpanX * 0.5;
  const viewMaxX = centerX + viewSpanX * 0.5;
  const viewMinZ = centerZ - viewSpanZ * 0.5;
  const viewMaxZ = centerZ + viewSpanZ * 0.5;

  const fitsStarterTile =
    starterRowsDone >= STARTER_TEX_H &&
    cachedStarterCanvas !== null &&
    viewMinX >= STARTER_TILE_BOUNDS.minX - 250 &&
    viewMaxX <= STARTER_TILE_BOUNDS.maxX + 250 &&
    viewMinZ >= STARTER_TILE_BOUNDS.minZ - 250 &&
    viewMaxZ <= STARTER_TILE_BOUNDS.maxZ + 250 &&
    viewSpanX <= 5200;

  if (fitsStarterTile && cachedStarterCanvas) {
    drawBlitFromBuffer(
      ctx,
      width,
      height,
      cachedStarterCanvas,
      STARTER_TILE_BOUNDS.minX,
      STARTER_TILE_BOUNDS.minZ,
      STARTER_TILE_BOUNDS.spanX,
      STARTER_TILE_BOUNDS.spanZ,
      viewMinX,
      viewMinZ,
      viewSpanX,
      viewSpanZ
    );
    drawCrispWorldTrails(ctx, width, height, viewMinX, viewMinZ, viewSpanX, viewSpanZ);
    if (exploredSet) {
      applyFastFogOverlay(ctx, width, height, viewMinX, viewMinZ, viewSpanX, viewSpanZ, exploredSet);
    }
    return;
  }

  if (fullRowsDone >= FULL_TEX_H && cachedFullCanvas) {
    drawBlitFromBuffer(
      ctx,
      width,
      height,
      cachedFullCanvas,
      WORLD_MAP_BOUNDS.minX,
      WORLD_MAP_BOUNDS.minZ,
      WORLD_MAP_BOUNDS.spanX,
      WORLD_MAP_BOUNDS.spanZ,
      viewMinX,
      viewMinZ,
      viewSpanX,
      viewSpanZ
    );
    // Layer high-res starter tile seamlessly atop full-world buffer where visible
    if (starterRowsDone >= STARTER_TEX_H && cachedStarterCanvas) {
      const interMinX = Math.max(viewMinX, STARTER_TILE_BOUNDS.minX);
      const interMaxX = Math.min(viewMaxX, STARTER_TILE_BOUNDS.maxX);
      const interMinZ = Math.max(viewMinZ, STARTER_TILE_BOUNDS.minZ);
      const interMaxZ = Math.min(viewMaxZ, STARTER_TILE_BOUNDS.maxZ);
      if (interMaxX > interMinX && interMaxZ > interMinZ) {
        const sx = ((interMinX - STARTER_TILE_BOUNDS.minX) / STARTER_TILE_BOUNDS.spanX) * cachedStarterCanvas.width;
        const sy = ((interMinZ - STARTER_TILE_BOUNDS.minZ) / STARTER_TILE_BOUNDS.spanZ) * cachedStarterCanvas.height;
        const sw = ((interMaxX - interMinX) / STARTER_TILE_BOUNDS.spanX) * cachedStarterCanvas.width;
        const sh = ((interMaxZ - interMinZ) / STARTER_TILE_BOUNDS.spanZ) * cachedStarterCanvas.height;
        const dx = ((interMinX - viewMinX) / viewSpanX) * width;
        const dy = ((interMinZ - viewMinZ) / viewSpanZ) * height;
        const dw = ((interMaxX - interMinX) / viewSpanX) * width;
        const dh = ((interMaxZ - interMinZ) / viewSpanZ) * height;
        ctx.drawImage(cachedStarterCanvas, sx, sy, sw, sh, dx, dy, dw, dh);
      }
    }
    drawCrispWorldTrails(ctx, width, height, viewMinX, viewMinZ, viewSpanX, viewSpanZ);
    if (exploredSet) {
      applyFastFogOverlay(ctx, width, height, viewMinX, viewMinZ, viewSpanX, viewSpanZ, exploredSet);
    }
    return;
  }

  // Fallback ultra-fast 76x60 preview while async bake completes (zero UI freeze!)
  const coarseW = 76;
  const coarseH = 60;
  const off = document.createElement('canvas');
  off.width = coarseW;
  off.height = coarseH;
  const octx = off.getContext('2d');
  if (octx) {
    const cImg = octx.createImageData(coarseW, coarseH);
    const cData = cImg.data;
    const shade = Math.max(18, Math.round(viewSpanX / 120));
    for (let py = 0; py < coarseH; py++) {
      const wz = viewMinZ + (py / coarseH) * viewSpanZ;
      for (let px = 0; px < coarseW; px++) {
        const wx = viewMinX + (px / coarseW) * viewSpanX;
        const [r, g, b] = sampleTerrainPixelRgb(wx, wz, shade);
        const idx = (py * coarseW + px) * 4;
        cData[idx] = r;
        cData[idx + 1] = g;
        cData[idx + 2] = b;
        cData[idx + 3] = 255;
      }
    }
    octx.putImageData(cImg, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(off, 0, 0, width, height);
  }
  prewarmWorldTerrainCache();
}

/**
 * Progressive frame-budgeted HD terrain sharpener when zoomed in (< 3200m span).
 * Eliminates pixelation on zoom without blocking the UI thread.
 */
export function renderWorldTerrainHdZoomAsync(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  centerX: number,
  centerZ: number,
  viewSpanX: number,
  exploredSet?: Set<string> | null
): () => void {
  if (viewSpanX >= 6800) return () => {};
  const hdW = viewSpanX < 1800 ? 1560 : viewSpanX < 3600 ? 1280 : 960;
  const hdH = Math.round(hdW * (height / Math.max(1, width)));
  const viewSpanZ = viewSpanX * (height / Math.max(1, width));
  const viewMinX = centerX - viewSpanX * 0.5;
  const viewMinZ = centerZ - viewSpanZ * 0.5;
  const shadeStep = Math.max(1.2, viewSpanX / 720);

  const off = document.createElement('canvas');
  off.width = hdW;
  off.height = hdH;
  const octx = off.getContext('2d');
  if (!octx) return () => {};
  const imgData = octx.createImageData(hdW, hdH);
  const data = imgData.data;

  let row = 0;
  let cancelled = false;
  let rafId = 0;

  const step = () => {
    if (cancelled) return;
    const t0 = performance.now();
    while (row < hdH && performance.now() - t0 < 5) {
      const wz = viewMinZ + (row / hdH) * viewSpanZ;
      for (let px = 0; px < hdW; px++) {
        const wx = viewMinX + (px / hdW) * viewSpanX;
        const [r, g, b] = sampleTerrainPixelRgb(wx, wz, shadeStep);
        const idx = (row * hdW + px) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
      row++;
    }
    if (row < hdH) {
      rafId = requestAnimationFrame(step);
      return;
    }

    if (cancelled) return;
    octx.putImageData(imgData, 0, 0);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(off, 0, 0, width, height);
    drawCrispWorldTrails(ctx, width, height, viewMinX, viewMinZ, viewSpanX, viewSpanZ);
    if (exploredSet) {
      applyFastFogOverlay(ctx, width, height, viewMinX, viewMinZ, viewSpanX, viewSpanZ, exploredSet);
    }
  };

  const timer = window.setTimeout(() => {
    if (!cancelled) rafId = requestAnimationFrame(step);
  }, 90);

  return () => {
    cancelled = true;
    clearTimeout(timer);
    cancelAnimationFrame(rafId);
  };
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
