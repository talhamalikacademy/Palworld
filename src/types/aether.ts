import { COMPENDIUM_ENTRIES } from '../data/compendiumRoster';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type BiomeKind =
  | 'emerald'
  | 'zephyr'
  | 'cinder'
  | 'frost'
  | 'desert'
  | 'jade'
  | 'twilight';

export type IslandId = string;

export type ElementType =
  | 'Neutral'
  | 'Fire'
  | 'Water'
  | 'Grass'
  | 'Electric'
  | 'Ice'
  | 'Ground'
  | 'Dark'
  | 'Dragon';

export const ELEMENT_ORDER: ElementType[] = [
  'Neutral',
  'Fire',
  'Water',
  'Grass',
  'Electric',
  'Ice',
  'Ground',
  'Dark',
  'Dragon',
];

export type BodyArchetype =
  | 'quadruped'
  | 'stag'
  | 'bird'
  | 'dragon'
  | 'serpent'
  | 'biped'
  | 'golem'
  | 'whale'
  | 'sprite';

export type CompendiumSpeciesId = keyof typeof COMPENDIUM_ENTRIES;

export type PalSpeciesId = CompendiumSpeciesId;

export interface WorkSuitability {
  kindling?: number;
  watering?: number;
  planting?: number;
  electricity?: number;
  handiwork?: number;
  gathering?: number;
  lumbering?: number;
  mining?: number;
  medicine?: number;
  cooling?: number;
  transport?: number;
  farming?: number;
}

export interface PassiveSkill {
  name: string;
  desc: string;
  tier: 'gold' | 'positive' | 'negative';
}

export interface PlayerAppearance {
  name: string;
  presetId: 'ranger' | 'scholar' | 'champion';
  skinTone: string;
  outfitColor: string;
  hairStyle: 'ponytail' | 'twintails' | 'short' | 'spiky';
  hairColor: string;
  eyeColor: string;
}

export type CameraAngleMode = 'follow' | 'close_legs' | 'first_person' | 'side';
export type PlayerPosture = 'stand' | 'sit' | 'sleep';
export type SurvivorProfileId = 'kael' | 'tariq' | 'rehan' | 'zain';

export interface SurvivorFriendMeta {
  id: SurvivorProfileId;
  name: string;
  role: string;
  kidnappedStage: 2 | 3 | 4;
  locationLabel: string;
}

export const SURVIVOR_FRIENDS: SurvivorFriendMeta[] = [
  { id: 'kael', name: 'Kael', role: 'Jungle Tracker', kidnappedStage: 2, locationLabel: 'Frostcrown Ice Cavern' },
  { id: 'tariq', name: 'Tariq', role: 'Camp Medic', kidnappedStage: 3, locationLabel: 'Cinderpeak Lava Ridge' },
  { id: 'rehan', name: 'Rehan', role: 'Firestarter', kidnappedStage: 4, locationLabel: 'Hostile Tribe Citadel' },
  { id: 'zain', name: 'Zain', role: 'Navigator', kidnappedStage: 4, locationLabel: 'Hostile Tribe Citadel' },
];

export type WeaponId =
  | 'club'
  | 'torch'
  | 'axe'
  | 'pickaxe'
  | 'spear'
  | 'bow'
  | 'fire_bow'
  | 'shock_baton'
  | 'staff'
  | 'musket'
  | 'handgun'
  | 'assault_rifle';

export type CraftGearId =
  | 'cloth_armor'
  | 'pelt_armor'
  | 'metal_armor'
  | 'ground_saddle'
  | 'sky_saddle'
  | 'glider_pro';

export type SphereTier = 'standard' | 'mega' | 'giga' | 'ultra';

export type PalCommandMode = 'aggressive' | 'focus' | 'passive';

export type BuildPieceId =
  | 'palbox'
  | 'wood_foundation'
  | 'stone_foundation'
  | 'wall'
  | 'doorway'
  | 'window_wall'
  | 'roof'
  | 'stairs'
  | 'wooden_fence'
  | 'wooden_bed'
  | 'luxury_bed'
  | 'drawer_chest'
  | 'nightstand'
  | 'wardrobe'
  | 'bookshelf'
  | 'sofa'
  | 'dining_table'
  | 'kitchen_stove'
  | 'study_desk'
  | 'lantern_post'
  | 'workbench'
  | 'campfire'
  | 'feed_box'
  | 'berry_farm'
  | 'logging_site'
  | 'quarry'
  | 'crusher'
  | 'furnace'
  | 'turret'
  | 'sauna'
  | 'chest'
  | 'pal_bed'
  | 'egg_incubator'
  | 'breeding_farm';

export type QualityLevel = 'low' | 'medium' | 'high';

export interface IslandConfig {
  id: IslandId;
  name: string;
  subtitle: string;
  biomeKind: BiomeKind;
  col: number;
  row: number;
  clusterId: number;
  clusterSize: number;
  centerX: number;
  centerZ: number;
  radius: number;
  baseElevation: number;
  levelRange: [number, number];
  mapColor: string;
  accentColor: string;
}

export interface ClusterHub {
  clusterId: number;
  size: number;
  centerX: number;
  centerZ: number;
  radius: number;
  primaryBiome: BiomeKind;
}

export const WORLD_GRID_COLS = 37;
export const WORLD_GRID_ROWS = 30;
export const COUNTRY_CELL_SIZE = 210;

const BIOME_PALETTE: Record<
  BiomeKind,
  { mapColor: string; accentColor: string; elev: number; label: string }
> = {
  emerald: { mapColor: '#4ade80', accentColor: '#34d399', elev: 0.4, label: 'Meadow Kingdom' },
  zephyr: { mapColor: '#38bdf8', accentColor: '#7dd3fc', elev: 1.8, label: 'Breeze Coast' },
  jade: { mapColor: '#10b981', accentColor: '#6ee7b7', elev: 1.4, label: 'Bamboo Groves' },
  desert: { mapColor: '#f59e0b', accentColor: '#fde047', elev: 2.2, label: 'Golden Dunes' },
  twilight: { mapColor: '#a855f7', accentColor: '#d8b4fe', elev: 1.6, label: 'Crystal Marsh' },
  cinder: { mapColor: '#f87171', accentColor: '#fb7185', elev: 3.6, label: 'Volcanic Lands' },
  frost: { mapColor: '#e2e8f0', accentColor: '#6ee7b7', elev: 4.0, label: 'Frozen Empire' },
};

const BIOME_ORDER: BiomeKind[] = ['emerald', 'zephyr', 'jade', 'desert', 'twilight', 'cinder', 'frost'];

const NAME_PREFIXES = [
  'Emerald', 'Zephyr', 'Jade', 'Sunspire', 'Twilight', 'Cinder', 'Frostcrown', 'Azure', 'Golden', 'Silver',
  'Misty', 'Amber', 'Coral', 'Crystal', 'Shadow', 'Starlight', 'Willow', 'Oak', 'Breeze', 'Storm',
  'Verdant', 'Crimson', 'Ochre', 'Cobalt', 'Celadon', 'Lotus', 'Highland', 'Dawn', 'Horizon', 'Maple',
  'Bramble', 'Serene', 'Bright', 'Saffron', 'Ruby', 'Garnet', 'Bronze', 'Palm', 'Cedar', 'Meadow',
];

const NAME_SUFFIXES = [
  'Kingdom', 'Reach', 'Coast', 'Highlands', 'Vale', 'Shire', 'Haven', 'Bay', 'Crown', 'Crest',
  'Dunes', 'Grove', 'Marsh', 'Fen', 'Steppe', 'Ridge', 'Lands', 'Harbor', 'Basin', 'Meadows',
  'Isle', 'Frontier', 'Plains', 'Cove', 'Ford', 'Glade', 'Tundra', 'Peak',
];

const CORE_CLUSTER_SPECS: {
  id: string;
  name: string;
  biome: BiomeKind;
  mixBiomes: BiomeKind[];
}[] = [
  { id: 'emerald_ruins', name: 'Windswept Hills', biome: 'emerald', mixBiomes: ['emerald', 'zephyr', 'jade'] },
  { id: 'zephyr_coast', name: 'Bamboo Grove', biome: 'zephyr', mixBiomes: ['zephyr', 'emerald', 'jade'] },
  { id: 'jade_bamboo', name: 'Eastern Wild Island', biome: 'jade', mixBiomes: ['jade', 'emerald', 'twilight'] },
  { id: 'sunspire_desert', name: 'Desiccated Desert', biome: 'desert', mixBiomes: ['desert', 'cinder', 'emerald'] },
  { id: 'sky_spires', name: 'Cloudreach Spires', biome: 'zephyr', mixBiomes: ['zephyr', 'frost', 'emerald'] },
  { id: 'twilight_marsh', name: 'Isle of Silence', biome: 'twilight', mixBiomes: ['twilight', 'jade', 'frost'] },
  { id: 'cinderpeak', name: 'Mount Obsidian', biome: 'cinder', mixBiomes: ['cinder', 'desert', 'twilight'] },
  { id: 'frostcrown', name: 'Astral Mountains', biome: 'frost', mixBiomes: ['frost', 'zephyr', 'twilight'] },
];

// Repeating [7, 6, 8, 5] continental landmass pattern summing to exact 1,111 countries
function buildClusterSizes1111(): number[] {
  const sizes: number[] = [];
  const pattern = [7, 6, 8, 5];
  let total = 0;
  let step = 0;
  while (total < 1111) {
    const remaining = 1111 - total;
    const next = pattern[step % pattern.length];
    if (remaining <= 12 && remaining !== next) {
      if (remaining >= 5 && remaining <= 8) {
        sizes.push(remaining);
        total += remaining;
      } else {
        // Split 9..12 cleanly into [6, remaining-6] or [5, remaining-5]
        const first = remaining >= 11 ? 6 : 5;
        sizes.push(first, remaining - first);
        total += remaining;
      }
    } else if (remaining < next) {
      sizes.push(remaining);
      total += remaining;
    } else {
      sizes.push(next);
      total += next;
    }
    step++;
  }
  return sizes;
}

const CLUSTER_SIZES = [7, 6, 8, 5, 7, 6, 8, 5, 7, 6, 8, 5, 7, 6, 8, 5, 6]; // Exact 110 countries

interface LandmassHubDef {
  id?: string;
  name?: string;
  hubX: number;
  hubZ: number;
  biome: BiomeKind;
  mixBiomes: BiomeKind[];
  ringRadius: number;
}

const LANDMASS_HUB_DEFS: LandmassHubDef[] = [
  // Starter Dark Jungle Mainland (center 0,0) + nearby southern/eastern starter provinces
  { id: 'emerald_ruins', name: 'Dark Jungle', hubX: 0, hubZ: 0, biome: 'emerald', mixBiomes: ['emerald', 'jade'], ringRadius: 240 },
  { id: 'verdant_brook', name: 'Verdant Brook', hubX: 980, hubZ: 1280, biome: 'emerald', mixBiomes: ['emerald', 'jade'], ringRadius: 230 },
  { id: 'marsh_island', name: 'Marsh Island', hubX: 1480, hubZ: -320, biome: 'jade', mixBiomes: ['jade', 'emerald'], ringRadius: 220 },
  // Distant Water & Coastal Archipelago (~10,000+ units West-NW = ~20 min walk from Green)
  { id: 'zephyr_coast', name: 'Bamboo Grove Coast', hubX: -8600, hubZ: -5200, biome: 'zephyr', mixBiomes: ['zephyr', 'emerald', 'jade'], ringRadius: 560 },
  { id: 'sea_breeze', name: 'Sea Breeze Archipelago', hubX: -9400, hubZ: -2400, biome: 'zephyr', mixBiomes: ['zephyr', 'emerald', 'twilight'], ringRadius: 520 },
  { id: 'sky_spires', name: 'Cloudreach Spires', hubX: -7200, hubZ: -7600, biome: 'zephyr', mixBiomes: ['zephyr', 'frost', 'emerald'], ringRadius: 540 },
  // Distant Eastern Jade & Bamboo Continent (~9,675+ units East = ~19-20 min walk)
  { id: 'jade_bamboo', name: 'Eastern Wild Island', hubX: 9600, hubZ: 1200, biome: 'jade', mixBiomes: ['jade', 'emerald', 'zephyr'], ringRadius: 580 },
  { id: 'eastern_reach', name: 'Emerald Coast', hubX: 10800, hubZ: 3600, biome: 'jade', mixBiomes: ['jade', 'emerald', 'zephyr'], ringRadius: 520 },
  // Distant Northeast Golden Desert (~12,590 units NE)
  { id: 'sunspire_desert', name: 'Desiccated Desert', hubX: 9200, hubZ: -8600, biome: 'desert', mixBiomes: ['desert', 'cinder', 'emerald'], ringRadius: 620 },
  { id: 'twilight_dunes', name: 'Twilight Dunes', hubX: 11400, hubZ: -6800, biome: 'desert', mixBiomes: ['desert', 'cinder', 'jade'], ringRadius: 560 },
  // Distant Mid-West Crystal Marsh (~10,200 units West = ~20 min walk)
  { id: 'twilight_marsh', name: 'Isle of Silence', hubX: -10200, hubZ: -400, biome: 'twilight', mixBiomes: ['twilight', 'jade', 'frost'], ringRadius: 560 },
  // Distant Southwest Volcanic Fire Continent (~11,200+ units SW = ~22 min walk)
  { id: 'cinderpeak', name: 'Mount Obsidian', hubX: -8400, hubZ: 7400, biome: 'cinder', mixBiomes: ['cinder', 'desert', 'twilight'], ringRadius: 640 },
  { id: 'sakurajima', name: 'Sakurajima', hubX: -7800, hubZ: 9800, biome: 'cinder', mixBiomes: ['cinder', 'emerald', 'twilight'], ringRadius: 520 },
  { id: 'feybreak', name: 'Feybreak Island', hubX: -10800, hubZ: 6200, biome: 'cinder', mixBiomes: ['cinder', 'twilight', 'desert'], ringRadius: 520 },
  // Distant Far-North Snow & Frost Empire (~10,400+ units North = ~20-21 min walk)
  { id: 'frostcrown', name: 'Astral Mountains', hubX: 600, hubZ: -10400, biome: 'frost', mixBiomes: ['frost', 'zephyr', 'twilight'], ringRadius: 620 },
  { id: 'ice_wind_island', name: 'Ice Wind Island', hubX: -2200, hubZ: -9900, biome: 'frost', mixBiomes: ['frost', 'emerald', 'zephyr'], ringRadius: 540 },
  { id: 'frost_ridge', name: 'Frostbound Ridge', hubX: 3200, hubZ: -9600, biome: 'frost', mixBiomes: ['frost', 'desert', 'zephyr'], ringRadius: 540 },
];

function build110Countries(): { islands: IslandConfig[]; hubs: ClusterHub[] } {
  const islands: IslandConfig[] = [];
  const hubs: ClusterHub[] = [];
  let globalIdx = 0;

  for (let cIdx = 0; cIdx < CLUSTER_SIZES.length; cIdx++) {
    const size = CLUSTER_SIZES[cIdx];
    const def = LANDMASS_HUB_DEFS[cIdx];
    const isStarter = cIdx === 0;
    const isNearStarter = cIdx <= 2;
    const hubX = def.hubX;
    const hubZ = def.hubZ;
    const primaryBiome = def.biome;
    const mixPool = def.mixBiomes;
    const ringRadius = def.ringRadius;

    hubs.push({
      clusterId: cIdx,
      size,
      centerX: hubX,
      centerZ: hubZ,
      radius: ringRadius + (isNearStarter ? 340 : 680),
      primaryBiome,
    });

    const ringCount = size - 1;
    const distFromOrigin = Math.hypot(hubX, hubZ);
    const clusterMinLv = isStarter ? 1 : Math.min(54, Math.max(4, Math.round(distFromOrigin / 250) + 2));

    for (let m = 0; m < size; m++) {
      const idx = globalIdx++;
      const isHubCenter = m === 0;
      const ang = isHubCenter ? 0 : ((m - 1) / Math.max(1, ringCount)) * Math.PI * 2 + (cIdx % 5) * 0.42;
      const jitterR = isHubCenter ? 0 : Math.sin(idx * 5.3) * (isNearStarter ? 18 : 42);
      const rad = isHubCenter ? 0 : ringRadius + jitterR;
      const cx = hubX + Math.round(Math.cos(ang) * rad);
      const cz = hubZ + Math.round(Math.sin(ang) * rad);

      const biomeKind: BiomeKind = isHubCenter
        ? primaryBiome
        : isStarter
        ? m % 4 === 0
          ? 'jade'
          : 'emerald'
        : mixPool[m % mixPool.length];

      const pal = BIOME_PALETTE[biomeKind];
      const minLv = isStarter && isHubCenter ? 1 : Math.min(60, clusterMinLv + (isHubCenter ? 0 : m % 4));
      const maxLv = minLv + 8;

      const id = isHubCenter && def.id ? def.id : `country_${idx + 1}`;
      const pName = NAME_PREFIXES[(idx * 7 + cIdx) % NAME_PREFIXES.length];
      const sName = NAME_SUFFIXES[(idx * 11 + m * 3) % NAME_SUFFIXES.length];
      const name = isHubCenter && def.name ? def.name : `${pName} ${sName}`;

      islands.push({
        id,
        name,
        subtitle: `Lv ${minLv}-${maxLv} ${pal.label} (${size}-Land Region)`,
        biomeKind,
        col: cIdx,
        row: m,
        clusterId: cIdx,
        clusterSize: size,
        centerX: cx,
        centerZ: cz,
        radius: isStarter && isHubCenter ? 240 : isNearStarter ? 220 : 480,
        baseElevation: isStarter && isHubCenter ? 0 : pal.elev,
        levelRange: [minLv, maxLv],
        mapColor: pal.mapColor,
        accentColor: pal.accentColor,
      });
    }
  }

  return { islands, hubs };
}

const BUILT_WORLD = build110Countries();
export const ISLANDS: IslandConfig[] = BUILT_WORLD.islands;
export const CLUSTER_HUBS: ClusterHub[] = BUILT_WORLD.hubs;

export function getCoreIslandCoords(id: string, fallbackX: number, fallbackZ: number): { x: number; z: number } {
  const found = ISLANDS.find((i) => i.id === id);
  return found ? { x: found.centerX, z: found.centerZ } : { x: fallbackX, z: fallbackZ };
}

export function getMaxPartySize(playerLevel: number): number {
  if (playerLevel >= 8) return 6;
  if (playerLevel >= 4) return 5;
  return 4;
}

export function getMaxActiveSquad(playerLevel: number): number {
  if (playerLevel >= 12) return 3;
  if (playerLevel >= 5) return 2;
  return 1;
}

export interface ShrineConfig {
  id: string;
  name: string;
  islandId: IslandId;
  x: number;
  z: number;
}

// 17 clean Fast-Travel Stations distributed on dry land across all Wildbound Sea landmasses
export const SHRINE_CONFIGS: ShrineConfig[] = CLUSTER_HUBS.map((hub) => {
  const hubIsland = ISLANDS.find((i) => i.clusterId === hub.clusterId && i.row === 0) ?? ISLANDS[0];
  if (hubIsland.id === 'emerald_ruins') {
    return {
      id: 'ruins_plaza',
      name: 'Dark Jungle River Shrine',
      islandId: hubIsland.id,
      x: 14,
      z: 12,
    };
  }
  const ox = Math.round(Math.sin(hub.clusterId * 4.3) * 14);
  const oz = Math.round(Math.cos(hub.clusterId * 3.1) * 14);
  return {
    id: `shrine_${hubIsland.id}`,
    name: `${hubIsland.name} Station`,
    islandId: hubIsland.id,
    x: hubIsland.centerX + ox,
    z: hubIsland.centerZ + oz,
  };
});

export interface StrangerCampConfig {
  id: string;
  name: string;
  x: number;
  z: number;
  guardCount: number;
  guardLevel: number;
  rewardSpeciesId: PalSpeciesId;
  rewardLevel: number;
}

const ZEPHYR_C = getCoreIslandCoords('zephyr_coast', -8600, -5200);
const JADE_C = getCoreIslandCoords('jade_bamboo', 9600, 1200);
const DESERT_C = getCoreIslandCoords('sunspire_desert', 9200, -8600);
const SKY_C = getCoreIslandCoords('sky_spires', -7200, -7600);
const TWILIGHT_C = getCoreIslandCoords('twilight_marsh', -10200, -400);
const CINDER_C = getCoreIslandCoords('cinderpeak', -8400, 7400);
const FROST_C = getCoreIslandCoords('frostcrown', 600, -10400);
const VERDANT_C = getCoreIslandCoords('verdant_brook', 980, 1280);

export const STRANGER_CAMPS: StrangerCampConfig[] = [
  {
    id: 'camp_emerald_east',
    name: 'East Forest Stranger Jail',
    x: 68,
    z: 18,
    guardCount: 3,
    guardLevel: 5,
    rewardSpeciesId: 'foxparks',
    rewardLevel: 12,
  },
  {
    id: 'camp_emerald_west',
    name: 'West Meadow Stranger Jail',
    x: -76,
    z: -28,
    guardCount: 3,
    guardLevel: 7,
    rewardSpeciesId: 'eikthyrdeer',
    rewardLevel: 14,
  },
  {
    id: 'camp_zephyr',
    name: 'Zephyr Border Stranger Camp',
    x: ZEPHYR_C.x + 24,
    z: ZEPHYR_C.z - 20,
    guardCount: 4,
    guardLevel: 12,
    rewardSpeciesId: 'penking',
    rewardLevel: 18,
  },
  {
    id: 'camp_jade',
    name: 'Jade Bamboo Stranger Fort',
    x: JADE_C.x - 24,
    z: JADE_C.z + 24,
    guardCount: 4,
    guardLevel: 15,
    rewardSpeciesId: 'tanzee',
    rewardLevel: 20,
  },
  {
    id: 'camp_desert',
    name: 'Sunspire Stranger Outpost',
    x: DESERT_C.x + 28,
    z: DESERT_C.z + 22,
    guardCount: 4,
    guardLevel: 18,
    rewardSpeciesId: 'fenglope',
    rewardLevel: 24,
  },
  {
    id: 'camp_north',
    name: 'Highland Stranger Bastion',
    x: SKY_C.x + 18,
    z: SKY_C.z - 22,
    guardCount: 4,
    guardLevel: 22,
    rewardSpeciesId: 'enchanted_sword',
    rewardLevel: 26,
  },
  {
    id: 'camp_twilight',
    name: 'Twilight Marsh Syndicate Jail',
    x: TWILIGHT_C.x + 22,
    z: TWILIGHT_C.z - 24,
    guardCount: 5,
    guardLevel: 28,
    rewardSpeciesId: 'eye_of_cthulhu',
    rewardLevel: 34,
  },
  {
    id: 'camp_cinder',
    name: 'Cinderpeak Syndicate Cage',
    x: CINDER_C.x + 28,
    z: CINDER_C.z - 24,
    guardCount: 5,
    guardLevel: 32,
    rewardSpeciesId: 'gorirat',
    rewardLevel: 36,
  },
  {
    id: 'camp_frost',
    name: 'Frostcrown Fortress Jail',
    x: FROST_C.x + 24,
    z: FROST_C.z + 24,
    guardCount: 5,
    guardLevel: 38,
    rewardSpeciesId: 'kingpaca_cryst',
    rewardLevel: 44,
  },
  {
    id: 'camp_south',
    name: 'Southern Frontier Jail',
    x: VERDANT_C.x - 42,
    z: VERDANT_C.z + 38,
    guardCount: 5,
    guardLevel: 16,
    rewardSpeciesId: 'kingpaca',
    rewardLevel: 22,
  },
];

export interface BossCaveConfig {
  id: string;
  bossName: string;
  title: string;
  speciesId: PalSpeciesId;
  level: number;
  overworldX: number;
  overworldZ: number;
  arenaX: number;
  arenaY: number;
  arenaZ: number;
  biomeKind: BiomeKind;
  accentColor: string;
}

export const BOSS_CAVES: BossCaveConfig[] = [
  {
    id: 'cave_anubis',
    bossName: 'Sandjackal',
    title: 'Guardian of the Sunken Sands',
    speciesId: 'anubis',
    level: 28,
    overworldX: 112,
    overworldZ: -124,
    arenaX: 0,
    arenaY: -240,
    arenaZ: 48000,
    biomeKind: 'emerald',
    accentColor: '#f59e0b',
  },
  {
    id: 'cave_mammorest',
    bossName: 'Mossmoth',
    title: 'Ancient Forest Colossus',
    speciesId: 'mammorest',
    level: 34,
    overworldX: -146,
    overworldZ: 128,
    arenaX: 360,
    arenaY: -240,
    arenaZ: 48000,
    biomeKind: 'emerald',
    accentColor: '#22c55e',
  },
  {
    id: 'cave_penking',
    bossName: 'Kingflip',
    title: 'Glacier Tide Monarch',
    speciesId: 'penking',
    level: 20,
    overworldX: ZEPHYR_C.x - 42,
    overworldZ: ZEPHYR_C.z + 36,
    arenaX: 720,
    arenaY: -240,
    arenaZ: 48000,
    biomeKind: 'zephyr',
    accentColor: '#38bdf8',
  },
  {
    id: 'cave_grizzbolt',
    bossName: 'Voltursus',
    title: 'Thunderclaw Sovereign',
    speciesId: 'grizzbolt',
    level: 32,
    overworldX: JADE_C.x + 48,
    overworldZ: JADE_C.z - 38,
    arenaX: 1080,
    arenaY: -240,
    arenaZ: 48000,
    biomeKind: 'jade',
    accentColor: '#eab308',
  },
  {
    id: 'cave_anubis_desert',
    bossName: 'Sandjackal',
    title: 'Pharaoh of Sunspire',
    speciesId: 'anubis',
    level: 44,
    overworldX: DESERT_C.x - 44,
    overworldZ: DESERT_C.z + 40,
    arenaX: 1440,
    arenaY: -240,
    arenaZ: 48000,
    biomeKind: 'desert',
    accentColor: '#f97316',
  },
  {
    id: 'cave_cthulhu',
    bossName: 'Abyssal Eye',
    title: 'Abyssal Night Watcher',
    speciesId: 'eye_of_cthulhu',
    level: 38,
    overworldX: TWILIGHT_C.x - 42,
    overworldZ: TWILIGHT_C.z + 44,
    arenaX: 1800,
    arenaY: -240,
    arenaZ: 48000,
    biomeKind: 'twilight',
    accentColor: '#c084fc',
  },
  {
    id: 'cave_sibelyx',
    bossName: 'Gildedmaiden',
    title: 'Blizzard Veil Empress',
    speciesId: 'sibelyx_primo',
    level: 48,
    overworldX: FROST_C.x - 46,
    overworldZ: FROST_C.z - 42,
    arenaX: 2160,
    arenaY: -240,
    arenaZ: 48000,
    biomeKind: 'frost',
    accentColor: '#67e8f9',
  },
  {
    id: 'cave_cinder',
    bossName: 'Emberbill',
    title: 'Obsidian Magma Lord',
    speciesId: 'fuack_ignis',
    level: 42,
    overworldX: CINDER_C.x - 44,
    overworldZ: CINDER_C.z + 38,
    arenaX: 2520,
    arenaY: -240,
    arenaZ: 48000,
    biomeKind: 'cinder',
    accentColor: '#ef4444',
  },
];

export type SizeTier = 1 | 2 | 3 | 4;

export interface SizeTierSpec {
  tier: SizeTier;
  label: string;
  armor: number;
  flatReduc: number;
  knockbackDist: number;
  staggerImmune: boolean;
}

export const SIZE_TIER_STATS: Record<SizeTier, SizeTierSpec> = {
  1: { tier: 1, label: 'Small', armor: 10, flatReduc: 0.0, knockbackDist: 1.0, staggerImmune: false },
  2: { tier: 2, label: 'Medium', armor: 35, flatReduc: 0.0, knockbackDist: 3.0, staggerImmune: false },
  3: { tier: 3, label: 'Large', armor: 85, flatReduc: 0.25, knockbackDist: 6.0, staggerImmune: false },
  4: { tier: 4, label: 'Titan', armor: 200, flatReduc: 0.7, knockbackDist: 12.0, staggerImmune: true },
};

export interface PalActiveSkillSpec {
  level: number;
  name: string;
  element: ElementType;
  power: number;
  ct: number;
  rangeMin: number;
  rangeMax: number;
  summary?: string;
  chargeSec?: number;
  selfDizzySec?: number;
  selfKo?: boolean;
  homingDegPerSec?: number;
  shockSec?: number;
  aoeRadius?: number;
}

export interface PalDropEntry {
  itemKey: keyof Inventory;
  label: string;
  min: number;
  max: number;
  chancePct: number;
}

export interface PalBreedingCombo {
  parentA: string;
  parentB: string;
  offspring: string;
  mathNote: string;
}

export interface PalSpeciesSpec {
  id: PalSpeciesId;
  dexNumber: number;
  dexCode?: string;
  name: string;
  title: string;
  element: ElementType;
  secondaryElement?: ElementType;
  nocturnal?: boolean;
  rarity: 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary';
  sizeTier: SizeTier;
  bodyArchetype?: BodyArchetype;
  massKg?: number;
  baseHp: number;
  baseAtk: number;
  speed: number;
  scale: number;
  skillName: string;
  workRole: string;
  workSuitability: WorkSuitability;
  mountable?: 'ground' | 'aquatic' | 'flying';
  isMultiPower?: boolean;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  eyeColor: string;
  habitats: IslandId[];
  description: string;
  statProfile?: {
    hp: number;
    attack: number;
    meleeAttack: number;
    defense: number;
    support: number;
    workSpeed: number;
    stamina: number;
    foodIndex: number;
  };
  kinematics?: {
    slowWalkSpeed: number;
    walkSpeed: number;
    runSpeed: number;
    rideSprintSpeed: number;
    jumpPower?: number;
    jumpCount?: number;
    maxAcceleration: number;
    groundBrakingDeceleration: number;
    transportSpeed?: number;
    swimSpeed?: number;
    swimDashSpeed?: number;
    price?: number;
  };
  workMaxSuitability?: Partial<Record<keyof WorkSuitability, { maxLevel: number; workLabel: string }>>;
  partnerSkill?: {
    name: string;
    activationKey?: string;
    description: string;
    ranchItem?: keyof Inventory;
    ranchNote?: string;
  };
  activeSkills?: PalActiveSkillSpec[];
  normalDrops?: PalDropEntry[];
  bossDrops?: PalDropEntry[];
  breedingPower?: number;
  tiePriority?: number;
  breedingCombos?: PalBreedingCombo[];
}

function buildCompendiumSpeciesMap(): Record<CompendiumSpeciesId, PalSpeciesSpec> {
  const out = {} as Record<CompendiumSpeciesId, PalSpeciesSpec>;
  for (const [rawId, e] of Object.entries(COMPENDIUM_ENTRIES) as [
    CompendiumSpeciesId,
    (typeof COMPENDIUM_ENTRIES)[CompendiumSpeciesId],
  ][]) {
    const customLevels: number[] | undefined =
      'skillLevels' in e && Array.isArray(e.skillLevels) ? (e.skillLevels as unknown as number[]) : undefined;
    const explicitSkills =
      'activeSkills' in e && Array.isArray(e.activeSkills)
        ? (e.activeSkills as unknown as PalActiveSkillSpec[])
        : undefined;
    const activeSkills: PalActiveSkillSpec[] =
      explicitSkills ??
      e.skills.map(([name, element, power, summary], i) => ({
        level: customLevels?.[i] ?? (i === 0 ? 1 : i === 1 ? 14 : 30),
        name,
        element,
        power,
        ct: Math.min(45, i === 0 ? 2 : i === 1 ? 4 : i * 6),
        rangeMin: i === 0 ? 0 : 300,
        rangeMax: i === 0 ? 1200 : 3500,
        aoeRadius: power >= 200 ? 6.5 : power >= 120 ? 4.2 : i >= 1 ? 3 : undefined,
        summary,
      }));
    out[rawId] = {
      id: rawId,
      dexNumber: e.dexNumber,
      dexCode: e.dexCode,
      name: e.name,
      title: e.title,
      element: e.element,
      secondaryElement: 'secondaryElement' in e ? (e.secondaryElement as ElementType | undefined) : undefined,
      nocturnal: 'nocturnal' in e ? Boolean(e.nocturnal) : false,
      rarity: e.rarity,
      sizeTier: e.sizeTier,
      bodyArchetype: e.bodyArchetype,
      baseHp: e.baseHp,
      baseAtk: e.baseAtk,
      speed: e.speed,
      scale: e.scale,
      skillName: activeSkills.map((s) => s.name).join(' · '),
      workRole: e.workRole,
      workSuitability: e.workSuitability,
      workMaxSuitability:
        'workMaxSuitability' in e
          ? (e.workMaxSuitability as PalSpeciesSpec['workMaxSuitability'])
          : undefined,
      mountable: 'mountable' in e ? (e.mountable as PalSpeciesSpec['mountable']) : undefined,
      isMultiPower: 'isMultiPower' in e ? Boolean(e.isMultiPower) : activeSkills.length >= 5,
      primaryColor: e.primaryColor,
      secondaryColor: e.secondaryColor,
      accentColor: e.accentColor,
      eyeColor: e.eyeColor,
      habitats: [...e.habitats],
      description: e.description,
      statProfile: 'statProfile' in e ? (e.statProfile as PalSpeciesSpec['statProfile']) : undefined,
      kinematics: 'kinematics' in e ? (e.kinematics as PalSpeciesSpec['kinematics']) : undefined,
      breedingPower: 'breedingPower' in e ? (e.breedingPower as number | undefined) : undefined,
      breedingCombos: 'breedingCombos' in e ? ([...(e.breedingCombos as PalBreedingCombo[])]) : undefined,
      normalDrops: 'normalDrops' in e ? ([...(e.normalDrops as PalDropEntry[])]) : undefined,
      bossDrops: 'bossDrops' in e ? ([...(e.bossDrops as PalDropEntry[])]) : undefined,
      partnerSkill: {
        name: e.partnerSkillName,
        description: e.partnerSkillDesc,
      },
      activeSkills,
    };
  }
  return out;
}

export const PAL_SPECIES: Record<PalSpeciesId, PalSpeciesSpec> = buildCompendiumSpeciesMap();

export const PAL_SPECIES_LIST: PalSpeciesSpec[] = Object.values(PAL_SPECIES);

export interface CalculatedPalStats {
  hp: number;
  attack: number;
  defense: number;
}

export function getPalAttackMultiplier(passives?: PassiveSkill[]): number {
  if (!passives || passives.length === 0) return 1;
  let mod = 1;
  for (const p of passives) {
    if (p.name === 'Coward') mod -= 0.1;
    else if (p.name === 'Brave Spirit') mod += 0.18;
  }
  return Math.max(0.2, mod);
}

export function getPalXpRequired(level: number): number {
  const lv = Math.max(1, Math.min(80, Math.round(level)));
  return Math.round(60 + lv * 45 + lv * lv * 1.5);
}

export function calculatePalStats(
  spec: PalSpeciesSpec,
  level: number,
  iv = 0,
  stars = 1,
  statueLevel = 0,
  trustLevel = 0
): CalculatedPalStats {
  const clampedLv = Math.max(0, Math.min(80, level));
  const baseHp = spec.statProfile?.hp ?? spec.baseHp;
  const baseAtk = spec.statProfile?.attack ?? Math.round(spec.baseAtk * 4);
  const baseDef = spec.statProfile?.defense ?? Math.round(spec.baseAtk * 4);
  const rankBonus = stars >= 4 ? 1.2 : 1 + (Math.max(1, stars) - 1) * 0.06;
  const statueBonus = 1 + (Math.max(0, Math.min(20, statueLevel)) / 20) * 0.2;
  const trustBonus = 1 + (Math.max(0, Math.min(10, trustLevel)) / 10) * 0.05;
  const mult = rankBonus * statueBonus * trustBonus;
  const ivGrowth = 1 + 0.003 * Math.max(0, Math.min(100, iv));

  const hpFlat = 500 + baseHp * 7.685;
  const hpLevelScale = baseHp * clampedLv * 0.9973;
  const atkFlat = 100 + baseAtk * 0.427;
  const atkLevelScale = baseAtk * clampedLv * 0.1279;
  const defFlat = 50 + baseDef * 0.266;
  const defLevelScale = baseDef * clampedLv * 0.1279;

  return {
    hp: Math.round((hpFlat + hpLevelScale * ivGrowth) * mult),
    attack: Math.round((atkFlat + atkLevelScale * ivGrowth) * mult),
    defense: Math.round((defFlat + defLevelScale * ivGrowth) * mult),
  };
}

export interface PalLevelProgressionSummary {
  lv0: CalculatedPalStats;
  lv1: CalculatedPalStats;
  current: CalculatedPalStats;
  next: CalculatedPalStats;
  deltaPerLevel: CalculatedPalStats;
}

export function getPalLevelProgression(
  spec: PalSpeciesSpec,
  level: number,
  iv = 0,
  stars = 1,
  statueLevel = 0,
  trustLevel = 0,
  passives?: PassiveSkill[]
): PalLevelProgressionSummary {
  const clampedLv = Math.max(0, Math.min(80, Math.round(level)));
  const atkMult = getPalAttackMultiplier(passives);
  const withPassives = (s: CalculatedPalStats): CalculatedPalStats => ({
    hp: s.hp,
    attack: Math.max(1, Math.round(s.attack * atkMult)),
    defense: s.defense,
  });

  const lv0 = withPassives(calculatePalStats(spec, 0, iv, stars, statueLevel, trustLevel));
  const lv1 = withPassives(calculatePalStats(spec, 1, iv, stars, statueLevel, trustLevel));
  const current = withPassives(calculatePalStats(spec, clampedLv, iv, stars, statueLevel, trustLevel));
  const nextLv = Math.min(80, clampedLv + 1);
  const next = withPassives(calculatePalStats(spec, nextLv, iv, stars, statueLevel, trustLevel));

  return {
    lv0,
    lv1,
    current,
    next,
    deltaPerLevel: {
      hp: Math.max(0, next.hp - current.hp),
      attack: Math.max(0, next.attack - current.attack),
      defense: Math.max(0, next.defense - current.defense),
    },
  };
}

export const BREEDING_POWER_CHART: { id: string; name: string; power: number; tiePriority: number }[] =
  PAL_SPECIES_LIST.map((sp) => {
    const power = sp.breedingPower ?? Math.max(400, 1600 - sp.dexNumber * 8);
    return { id: sp.id, name: sp.name, power, tiePriority: power * 100 };
  });

export function computeBreedingChild(powerA: number, powerB: number): { childPower: number; offspringName: string } {
  const childPower = Math.floor((powerA + powerB + 1) / 2);
  let best = BREEDING_POWER_CHART[0];
  let bestDiff = Math.abs(best.power - childPower);
  for (const entry of BREEDING_POWER_CHART) {
    const diff = Math.abs(entry.power - childPower);
    if (diff < bestDiff || (diff === bestDiff && entry.tiePriority > best.tiePriority)) {
      bestDiff = diff;
      best = entry;
    }
  }
  return { childPower, offspringName: best.name };
}

export const ELEMENT_COLORS: Record<ElementType, string> = {
  Neutral: '#cbd5e1',
  Fire: '#f97316',
  Water: '#38bdf8',
  Grass: '#22c55e',
  Electric: '#eab308',
  Ice: '#67e8f9',
  Ground: '#b45309',
  Dark: '#c084fc',
  Dragon: '#a855f7',
};

function singleElementMultiplier(attacker: ElementType, defender: ElementType): number {
  if (attacker === 'Neutral') return 1.0;
  if (attacker === 'Fire') {
    if (defender === 'Grass' || defender === 'Ice') return 2.0;
    if (defender === 'Water' || defender === 'Fire') return 0.5;
    return 1.0;
  }
  if (attacker === 'Water') {
    if (defender === 'Fire') return 2.0;
    if (defender === 'Grass' || defender === 'Electric' || defender === 'Water') return 0.5;
    return 1.0;
  }
  if (attacker === 'Grass') {
    if (defender === 'Ground' || defender === 'Water') return 2.0;
    if (defender === 'Fire' || defender === 'Grass') return 0.5;
    return 1.0;
  }
  if (attacker === 'Ground') {
    if (defender === 'Electric') return 2.0;
    if (defender === 'Grass' || defender === 'Ground') return 0.5;
    return 1.0;
  }
  if (attacker === 'Electric') {
    if (defender === 'Water') return 2.0;
    if (defender === 'Ground' || defender === 'Electric') return 0.5;
    return 1.0;
  }
  if (attacker === 'Ice') {
    if (defender === 'Dragon') return 2.0;
    if (defender === 'Fire' || defender === 'Ice') return 0.5;
    return 1.0;
  }
  if (attacker === 'Dragon') {
    if (defender === 'Dark') return 2.0;
    if (defender === 'Ice' || defender === 'Dragon') return 0.5;
    return 1.0;
  }
  if (attacker === 'Dark') {
    if (defender === 'Neutral') return 2.0;
    if (defender === 'Dragon' || defender === 'Dark') return 0.5;
    return 1.0;
  }
  return 1.0;
}

export function getElementMultiplier(
  attacker: ElementType,
  defender: ElementType,
  defenderSecondary?: ElementType
): { mult: number; label: 'super' | 'resist' | 'normal' } {
  const m1 = singleElementMultiplier(attacker, defender);
  const m2 =
    defenderSecondary && defenderSecondary !== defender
      ? singleElementMultiplier(attacker, defenderSecondary)
      : 1.0;
  const combined = Math.max(0.5, Math.min(2.5, m1 * m2));
  const label: 'super' | 'resist' | 'normal' =
    combined > 1.1 ? 'super' : combined < 0.9 ? 'resist' : 'normal';
  return { mult: combined, label };
}

export function getPalSizeTier(
  speciesId: PalSpeciesId,
  isAlpha: boolean,
  level: number
): SizeTier {
  if (isAlpha && level >= 45) return 4;
  if (isAlpha) return Math.max(3, PAL_SPECIES[speciesId].sizeTier) as SizeTier;
  return PAL_SPECIES[speciesId].sizeTier;
}

export function getSizeMultiplier(atkTier: SizeTier, defTier: SizeTier): number {
  if (atkTier === defTier) return 1.0;
  if (atkTier === 1) {
    if (defTier === 2) return 0.65;
    if (defTier === 3) return 0.35;
    return 0.05;
  }
  if (atkTier === 2) {
    if (defTier === 1) return 1.5;
    if (defTier === 3) return 0.65;
    return 0.25;
  }
  if (atkTier === 3) {
    if (defTier === 1) return 2.4;
    if (defTier === 2) return 1.5;
    return 0.5;
  }
  // Tier 4 Titan attacking smaller targets
  if (defTier === 1) return 5.0;
  if (defTier === 2) return 2.8;
  return 1.5;
}

export function calculateCombatDamage(params: {
  attack: number;
  attackerLevel: number;
  attackerTier: SizeTier;
  defenderLevel: number;
  defenderTier: SizeTier;
  skillPower: number;
  elementMult: number;
}): number {
  const defStats = SIZE_TIER_STATS[params.defenderTier];
  const defMod = 1.0 + defStats.armor / 100.0;
  const levelGap =
    params.attackerLevel >= params.defenderLevel
      ? 1.0 + (params.attackerLevel - params.defenderLevel) * 0.05
      : Math.max(0.1, 1.0 - (params.defenderLevel - params.attackerLevel) * 0.15);
  const sizeMult = getSizeMultiplier(params.attackerTier, params.defenderTier);
  const rawDmg =
    ((params.attack / defMod) *
      params.skillPower *
      sizeMult *
      levelGap *
      params.elementMult) /
    50.0;
  const finalDmg = Math.floor(rawDmg * (1.0 - defStats.flatReduc));
  return Math.max(1, finalDmg);
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  damage: number;
  stunPower: number;
  range: number;
  cooldown: number;
  isRanged: boolean;
  requiresWorkbench?: boolean;
  woodBonus?: number;
  stoneBonus?: number;
  element?: ElementType;
  cost: Partial<Inventory>;
  techId?: string;
  summary: string;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  club: {
    id: 'club',
    name: 'Wooden Stick',
    damage: 14,
    stunPower: 25,
    range: 2.85,
    cooldown: 0.36,
    isRanged: false,
    requiresWorkbench: false,
    woodBonus: 1,
    stoneBonus: 1,
    cost: { wood: 5 },
    summary: 'Breaks trees & rocks slowly (10 hits). Craft Axe or Pickaxe to break fast!',
  },
  torch: {
    id: 'torch',
    name: 'Hand-held Torch',
    damage: 15,
    stunPower: 18,
    range: 2.75,
    cooldown: 0.38,
    isRanged: false,
    requiresWorkbench: false,
    element: 'Fire',
    cost: { wood: 3, fiber: 2 },
    summary: 'Lights up pitch-dark nights and Boss Caves! Press [T] anytime to toggle flame.',
  },
  axe: {
    id: 'axe',
    name: 'Stone Axe',
    damage: 18,
    stunPower: 22,
    range: 2.9,
    cooldown: 0.36,
    isRanged: false,
    requiresWorkbench: true,
    woodBonus: 3.5,
    stoneBonus: 1.4,
    cost: { wood: 4, stone: 3 },
    summary: 'Chops any tree 3.5x faster than a Wooden Stick.',
  },
  pickaxe: {
    id: 'pickaxe',
    name: 'Stone Pickaxe',
    damage: 18,
    stunPower: 24,
    range: 2.9,
    cooldown: 0.36,
    isRanged: false,
    requiresWorkbench: true,
    stoneBonus: 3.5,
    woodBonus: 1.3,
    cost: { wood: 4, stone: 4 },
    summary: 'Breaks rocks and crystal shards 3.5x faster than a Wooden Stick.',
  },
  spear: {
    id: 'spear',
    name: 'Stone Spear',
    damage: 25,
    stunPower: 20,
    range: 3.6,
    cooldown: 0.42,
    isRanged: false,
    requiresWorkbench: true,
    cost: { wood: 8, stone: 6 },
    techId: 'tech_spear',
    summary: 'Long-reach thrust attacks to keep safe distance.',
  },
  bow: {
    id: 'bow',
    name: 'Hunting Bow',
    damage: 28,
    stunPower: 12,
    range: 42,
    cooldown: 0.48,
    isRanged: true,
    requiresWorkbench: true,
    cost: { wood: 10, stone: 5, aetherShard: 2 },
    techId: 'tech_bow',
    summary: 'Hold Right-Click to zoom in. Head hits deal 2x damage!',
  },
  fire_bow: {
    id: 'fire_bow',
    name: 'Fire Bow',
    damage: 38,
    stunPower: 16,
    range: 46,
    cooldown: 0.46,
    isRanged: true,
    requiresWorkbench: true,
    element: 'Fire',
    cost: { wood: 12, stone: 6, aetherShard: 4, leather: 2 },
    techId: 'tech_bow',
    summary: 'Shoots blazing arrows (1.5x vs Grass & great against Bosses).',
  },
  shock_baton: {
    id: 'shock_baton',
    name: 'Shock Baton',
    damage: 8,
    stunPower: 65,
    range: 2.75,
    cooldown: 0.36,
    isRanged: false,
    requiresWorkbench: true,
    element: 'Electric',
    cost: { wood: 8, ingot: 4, aetherShard: 6 },
    techId: 'tech_shock_baton',
    summary: 'Stuns wild pets (+25% catch rate) without knocking them out.',
  },
  staff: {
    id: 'staff',
    name: 'Power Staff',
    damage: 42,
    stunPower: 18,
    range: 44,
    cooldown: 0.56,
    isRanged: true,
    requiresWorkbench: true,
    element: 'Electric',
    cost: { wood: 10, ingot: 6, aetherShard: 8 },
    techId: 'tech_staff',
    summary: 'Shoots strong lightning bolts for Giant Bosses.',
  },
  musket: {
    id: 'musket',
    name: 'Coarse Musket',
    damage: 48,
    stunPower: 18,
    range: 58,
    cooldown: 0.78,
    isRanged: true,
    requiresWorkbench: true,
    cost: { wood: 8, ingot: 4, gunpowder: 2 },
    techId: 'tech_musket',
    summary: 'Long-barrel black powder rifle firing high-velocity shots.',
  },
  handgun: {
    id: 'handgun',
    name: 'Makeshift Handgun',
    damage: 42,
    stunPower: 15,
    range: 52,
    cooldown: 0.34,
    isRanged: true,
    requiresWorkbench: true,
    cost: { ingot: 6, gunpowder: 4, ancientCivParts: 1 },
    techId: 'tech_handgun',
    summary: 'Rapid semi-auto pistol forged from forged ingots and gunpowder.',
  },
  assault_rifle: {
    id: 'assault_rifle',
    name: 'Tactical Field Rifle',
    damage: 54,
    stunPower: 20,
    range: 64,
    cooldown: 0.19,
    isRanged: true,
    requiresWorkbench: true,
    cost: { ingot: 10, gunpowder: 8, aetherShard: 6, ancientCivParts: 2 },
    techId: 'tech_assault_rifle',
    summary: 'High-rate tactical firearm built for Alpha Bosses and the Hostile Tribe.',
  },
};

export interface CraftGearSpec {
  id: CraftGearId;
  name: string;
  subtitle: string;
  cost: Partial<Inventory>;
  hpBonus?: number;
  requiresWorkbench?: boolean;
  summary: string;
}

export const CRAFT_GEAR: Record<CraftGearId, CraftGearSpec> = {
  cloth_armor: {
    id: 'cloth_armor',
    name: 'Cloth Outfit',
    subtitle: '+40 Max Health',
    hpBonus: 40,
    requiresWorkbench: true,
    cost: { wood: 4, leather: 3 },
    summary: 'Light explorer tunic that boosts Max Health by 40.',
  },
  pelt_armor: {
    id: 'pelt_armor',
    name: 'Fur Armor',
    subtitle: '+90 Max Health',
    hpBonus: 90,
    requiresWorkbench: true,
    cost: { leather: 6, aetherShard: 4 },
    summary: 'Warm thick hide armor that boosts Max Health by 90.',
  },
  metal_armor: {
    id: 'metal_armor',
    name: 'Metal Armor',
    subtitle: '+160 Max Health',
    hpBonus: 160,
    requiresWorkbench: true,
    cost: { ingot: 5, leather: 4, aetherShard: 5 },
    summary: 'Strong forged plate armor that boosts Max Health by 160.',
  },
  ground_saddle: {
    id: 'ground_saddle',
    name: 'Land Saddle',
    subtitle: 'Ride Land Pets',
    requiresWorkbench: true,
    cost: { wood: 4, leather: 3 },
    summary: 'Lets you ride Crownpaca and Mossstag rapidly across hills and valleys.',
  },
  sky_saddle: {
    id: 'sky_saddle',
    name: 'Sky & Turbo Saddle',
    subtitle: 'Sky Flight & +35% Speed',
    requiresWorkbench: true,
    cost: { wood: 5, leather: 4, aetherShard: 3 },
    summary: 'Unlocks sky-glide and boosts all mount speeds by 35%.',
  },
  glider_pro: {
    id: 'glider_pro',
    name: 'Sprint Boots',
    subtitle: '+25% Run Speed',
    requiresWorkbench: true,
    cost: { wood: 6, leather: 3, aetherShard: 2 },
    summary: 'Reinforced explorer boots that boost sprint speed and halve stamina drain across countries.',
  },
};

export interface SphereSpec {
  tier: SphereTier;
  name: string;
  capturePower: number;
  color: string;
  cost: Partial<Inventory>;
  techId?: string;
  requiresWorkbench?: boolean;
}

export const SPHERES: Record<SphereTier, SphereSpec> = {
  standard: {
    tier: 'standard',
    name: 'Capture Orb',
    capturePower: 1.0,
    color: '#38bdf8',
    requiresWorkbench: false,
    cost: { wood: 2, stone: 3, aetherShard: 2 },
  },
  mega: {
    tier: 'mega',
    name: 'Mega Orb',
    capturePower: 1.55,
    color: '#34d399',
    requiresWorkbench: true,
    cost: { stone: 4, ingot: 2, aetherShard: 4 },
    techId: 'tech_mega_sphere',
  },
  giga: {
    tier: 'giga',
    name: 'Giga Orb',
    capturePower: 2.15,
    color: '#f59e0b',
    requiresWorkbench: true,
    cost: { ingot: 3, aetherShard: 6 },
    techId: 'tech_giga_sphere',
  },
  ultra: {
    tier: 'ultra',
    name: 'Ultra Orb',
    capturePower: 2.85,
    color: '#c084fc',
    requiresWorkbench: true,
    cost: { ingot: 5, aetherShard: 10 },
    techId: 'tech_ultra_sphere',
  },
};

export interface BuildPieceSpec {
  id: BuildPieceId;
  name: string;
  category: 'Core' | 'Structure' | 'Bedroom' | 'Furniture' | 'Station' | 'Defense';
  width: number;
  height: number;
  depth: number;
  cost: Partial<Inventory>;
  techId?: string;
  description: string;
}

export const BUILD_PIECES: BuildPieceSpec[] = [
  {
    id: 'palbox',
    name: 'Camp Beacon',
    category: 'Core',
    width: 2.2,
    height: 2.4,
    depth: 2.2,
    cost: { wood: 8, stone: 8, aetherShard: 3 },
    description: 'Marks your Base Camp and lets tamed creatures work here.',
  },
  {
    id: 'wood_foundation',
    name: 'Wood Floor',
    category: 'Structure',
    width: 3,
    height: 0.4,
    depth: 3,
    cost: { wood: 4 },
    description: 'Flat wooden floor tile for building a home.',
  },
  {
    id: 'stone_foundation',
    name: 'Stone Floor',
    category: 'Structure',
    width: 3,
    height: 0.45,
    depth: 3,
    cost: { stone: 5 },
    techId: 'tech_stone_build',
    description: 'Strong paved stone courtyard floor.',
  },
  {
    id: 'wall',
    name: 'Wood Wall',
    category: 'Structure',
    width: 3,
    height: 2.8,
    depth: 0.35,
    cost: { wood: 3 },
    description: 'Solid cabin wall to enclose your house.',
  },
  {
    id: 'doorway',
    name: 'Doorway (F)',
    category: 'Structure',
    width: 3,
    height: 2.8,
    depth: 0.35,
    cost: { wood: 3 },
    description: 'House door! Press F to swing it open or closed.',
  },
  {
    id: 'window_wall',
    name: 'Window Wall',
    category: 'Structure',
    width: 3,
    height: 2.8,
    depth: 0.35,
    cost: { wood: 3, stone: 1 },
    description: 'Solid cabin wall with a scenic window opening.',
  },
  {
    id: 'roof',
    name: 'Sloped Roof',
    category: 'Structure',
    width: 3,
    height: 1.4,
    depth: 3,
    cost: { wood: 4 },
    description: 'Sloped tile roof to cover your house.',
  },
  {
    id: 'stairs',
    name: 'Steps',
    category: 'Structure',
    width: 3,
    height: 2.4,
    depth: 3,
    cost: { wood: 3, stone: 2 },
    description: 'Walkable steps to reach higher floors.',
  },
  {
    id: 'wooden_fence',
    name: 'Yard Fence',
    category: 'Structure',
    width: 3,
    height: 1.15,
    depth: 0.3,
    cost: { wood: 3 },
    description: 'Timber yard fence for framing gardens and paths around your home.',
  },
  {
    id: 'wooden_bed',
    name: 'Wooden Bed',
    category: 'Bedroom',
    width: 1.7,
    height: 1.1,
    depth: 2.3,
    cost: { wood: 6, fiber: 4 },
    description: 'Cozy real-world wooden bed. Press F to sleep and restore full Health & Stamina.',
  },
  {
    id: 'luxury_bed',
    name: 'American King Bed',
    category: 'Bedroom',
    width: 2.4,
    height: 1.45,
    depth: 2.5,
    cost: { wood: 10, fiber: 6, leather: 2 },
    description: 'Plush American-style King Bed with tufted headboard & pillows. Press F for full rest!',
  },
  {
    id: 'drawer_chest',
    name: '3-Drawer Dresser',
    category: 'Bedroom',
    width: 1.5,
    height: 1.15,
    depth: 0.75,
    cost: { wood: 6, stone: 2 },
    description: 'Bedroom dresser with pull drawers & brass handles. Press F to open your Bag.',
  },
  {
    id: 'nightstand',
    name: 'Bedside Drawer',
    category: 'Bedroom',
    width: 0.75,
    height: 1.15,
    depth: 0.75,
    cost: { wood: 4, aetherShard: 1 },
    description: 'Bedside drawer cabinet with a warm glowing lamp. Press F to open your Bag.',
  },
  {
    id: 'wardrobe',
    name: 'Wooden Wardrobe',
    category: 'Bedroom',
    width: 1.65,
    height: 2.25,
    depth: 0.8,
    cost: { wood: 9 },
    description: 'Tall double-door bedroom wardrobe closet. Press F to open your Bag.',
  },
  {
    id: 'bookshelf',
    name: 'Bookshelf Cabinet',
    category: 'Furniture',
    width: 1.65,
    height: 2.15,
    depth: 0.6,
    cost: { wood: 7, fiber: 2 },
    description: 'Multi-shelf bookcase with lower storage drawers. Press F to inspect.',
  },
  {
    id: 'sofa',
    name: 'Living Room Sofa',
    category: 'Furniture',
    width: 2.35,
    height: 1.0,
    depth: 1.0,
    cost: { wood: 6, fiber: 6 },
    description: 'Plush 3-seat couch with cushions. Press F to sit and recover Stamina.',
  },
  {
    id: 'dining_table',
    name: 'Dining Table Set',
    category: 'Furniture',
    width: 2.3,
    height: 1.05,
    depth: 1.85,
    cost: { wood: 8, stone: 2 },
    description: 'Real-world oak dining table with matching chairs for your home.',
  },
  {
    id: 'kitchen_stove',
    name: 'Kitchen Stove & Sink',
    category: 'Furniture',
    width: 2.2,
    height: 1.25,
    depth: 0.9,
    cost: { wood: 6, stone: 6 },
    description: 'Full kitchen counter with sink, oven & burners. Press F to cook Skewers!',
  },
  {
    id: 'study_desk',
    name: 'Study Desk & Lamp',
    category: 'Furniture',
    width: 1.75,
    height: 1.2,
    depth: 1.1,
    cost: { wood: 6, aetherShard: 1 },
    description: 'Home study desk with drawers, chair, and warm reading lamp.',
  },
  {
    id: 'lantern_post',
    name: 'Yard Street Lamp',
    category: 'Furniture',
    width: 0.65,
    height: 2.95,
    depth: 0.65,
    cost: { wood: 4, stone: 3, aetherShard: 1 },
    description: 'Real-world outdoor lamp post that illuminates your yard at night.',
  },
  {
    id: 'workbench',
    name: 'Crafting Bench',
    category: 'Station',
    width: 2.1,
    height: 1.1,
    depth: 1.2,
    cost: { wood: 6, stone: 3 },
    description: 'Craft tools, weapons, shields, and Capture Orbs.',
  },
  {
    id: 'campfire',
    name: 'Campfire',
    category: 'Station',
    width: 1.4,
    height: 0.8,
    depth: 1.4,
    cost: { wood: 5, stone: 3 },
    description: 'Press F to cook berries, apples & mushrooms into Campfire Skewers.',
  },
  {
    id: 'feed_box',
    name: 'Fruit Basket',
    category: 'Station',
    width: 1.8,
    height: 0.9,
    depth: 1.8,
    cost: { wood: 8, berries: 4 },
    techId: 'tech_feed_box',
    description: 'Camp pets walk here to eat when hungry.',
  },
  {
    id: 'berry_farm',
    name: 'Berry Garden',
    category: 'Station',
    width: 2.8,
    height: 0.5,
    depth: 2.8,
    cost: { wood: 8, stone: 4, berries: 4 },
    description: 'Pets grow and carry fresh berries to your chest.',
  },
  {
    id: 'logging_site',
    name: 'Wood Pile',
    category: 'Station',
    width: 2.8,
    height: 1.8,
    depth: 2.8,
    cost: { wood: 10, stone: 6 },
    techId: 'tech_logging_quarry',
    description: 'Camp pets chop logs here and haul them to your chest.',
  },
  {
    id: 'quarry',
    name: 'Stone Pit',
    category: 'Station',
    width: 3.0,
    height: 1.6,
    depth: 3.0,
    cost: { wood: 8, stone: 14 },
    techId: 'tech_logging_quarry',
    description: 'Camp pets mine stone here and haul it to your chest.',
  },
  {
    id: 'crusher',
    name: 'Shard Crusher',
    category: 'Station',
    width: 2.0,
    height: 1.6,
    depth: 2.0,
    cost: { wood: 6, stone: 12 },
    techId: 'tech_crusher',
    description: 'Water pets grind stone into crystal shards.',
  },
  {
    id: 'furnace',
    name: 'Metal Furnace',
    category: 'Station',
    width: 1.8,
    height: 2.2,
    depth: 1.8,
    cost: { stone: 16, aetherShard: 4 },
    techId: 'tech_furnace',
    description: 'Fire pets smelt metal ingots for stronger gear.',
  },
  {
    id: 'turret',
    name: 'Defense Crossbow',
    category: 'Defense',
    width: 1.5,
    height: 1.6,
    depth: 1.5,
    cost: { wood: 10, ingot: 3 },
    techId: 'tech_turret',
    description: 'Automatically shoots attackers raiding your camp.',
  },
  {
    id: 'sauna',
    name: 'Warm Bath',
    category: 'Station',
    width: 3.0,
    height: 0.7,
    depth: 3.0,
    cost: { wood: 10, stone: 14, aetherShard: 4 },
    techId: 'tech_sauna',
    description: 'Relaxes camp pets so they work 40% faster.',
  },
  {
    id: 'chest',
    name: 'Storage Chest',
    category: 'Station',
    width: 1.4,
    height: 0.9,
    depth: 1.0,
    cost: { wood: 6, stone: 2 },
    description: 'Camp pets deliver gathered wood, stone, and berries here.',
  },
  {
    id: 'pal_bed',
    name: 'Straw Bed',
    category: 'Station',
    width: 1.6,
    height: 0.35,
    depth: 1.6,
    cost: { wood: 5, berries: 2 },
    description: 'Camp pets walk here to sleep at night.',
  },
  {
    id: 'egg_incubator',
    name: 'Egg Incubator',
    category: 'Station',
    width: 1.5,
    height: 1.6,
    depth: 1.5,
    cost: { wood: 6, stone: 6, aetherShard: 3 },
    description: 'Put an Egg inside (5:00 timer) to hatch a new creature! Campfires boost speed +50%.',
  },
  {
    id: 'breeding_farm',
    name: 'Breeding Farm',
    category: 'Station',
    width: 4.8,
    height: 1.5,
    depth: 4.8,
    cost: { wood: 14, stone: 8, fiber: 8, berries: 6 },
    techId: 'tech_breeding_farm',
    description: 'Assign 2+ Camp Pets to automatically lay Eggs over time! Press F to inspect & hatch.',
  },
];

export interface TechNode {
  id: string;
  name: string;
  tier: 1 | 2 | 3 | 4;
  reqLevel: number;
  costPoints: number;
  summary: string;
}

export const TECH_NODES: TechNode[] = [
  { id: 'tech_spear', name: 'Stone Spear', tier: 1, reqLevel: 1, costPoints: 1, summary: '25 DMG long-reach spear' },
  { id: 'tech_feed_box', name: 'Fruit Basket', tier: 1, reqLevel: 1, costPoints: 1, summary: 'Feeds hungry camp pets' },
  { id: 'tech_bow', name: 'Hunting Bow', tier: 2, reqLevel: 2, costPoints: 1, summary: 'Zoom aim & 2x head hits' },
  { id: 'tech_shield', name: 'Energy Shield', tier: 2, reqLevel: 2, costPoints: 1, summary: '60-pt recharging shield bar' },
  { id: 'tech_logging_quarry', name: 'Stone Pit & Wood Pile', tier: 2, reqLevel: 2, costPoints: 1, summary: 'Pets gather Wood & Stone automatically' },
  { id: 'tech_breeding_farm', name: 'Breeding Farm', tier: 2, reqLevel: 2, costPoints: 1, summary: 'Camp pets breed inside to lay Eggs' },
  { id: 'tech_shock_baton', name: 'Shock Baton', tier: 2, reqLevel: 3, costPoints: 1, summary: 'Stuns wild pets (+25% catch) safely' },
  { id: 'tech_mega_sphere', name: 'Mega Orb', tier: 2, reqLevel: 3, costPoints: 1, summary: '1.55x catch power orb' },
  { id: 'tech_stone_build', name: 'Stone Floor', tier: 3, reqLevel: 3, costPoints: 1, summary: 'Strong paved stone floors' },
  { id: 'tech_crusher', name: 'Shard Crusher', tier: 3, reqLevel: 4, costPoints: 1, summary: 'Turns stone into crystal shards' },
  { id: 'tech_furnace', name: 'Metal Furnace', tier: 3, reqLevel: 4, costPoints: 2, summary: 'Smelts metal ingots for top gear' },
  { id: 'tech_musket', name: 'Coarse Musket', tier: 3, reqLevel: 4, costPoints: 1, summary: 'High-damage gunpowder firearm' },
  { id: 'tech_turret', name: 'Defense Crossbow', tier: 3, reqLevel: 4, costPoints: 2, summary: 'Shoots raiders attacking your camp' },
  { id: 'tech_giga_sphere', name: 'Giga Orb', tier: 3, reqLevel: 5, costPoints: 2, summary: '2.15x catch power orb' },
  { id: 'tech_sauna', name: 'Warm Bath', tier: 4, reqLevel: 5, costPoints: 2, summary: 'Camp helpers work 40% faster' },
  { id: 'tech_handgun', name: 'Makeshift Handgun', tier: 4, reqLevel: 5, costPoints: 2, summary: 'Fast-firing pistol using gunpowder' },
  { id: 'tech_staff', name: 'Power Staff', tier: 4, reqLevel: 6, costPoints: 2, summary: '40 DMG lightning bolts' },
  { id: 'tech_assault_rifle', name: 'Tactical Field Rifle', tier: 4, reqLevel: 6, costPoints: 2, summary: 'Rapid-fire rifle for Tribe raids' },
  { id: 'tech_ultra_sphere', name: 'Ultra Orb', tier: 4, reqLevel: 6, costPoints: 2, summary: '2.85x top capture orb for Bosses' },
];

export type EggKind = 'common' | 'wind' | 'rocky' | 'flame';

export const INCUBATION_DURATION_SEC = 300; // 5 minutes

export interface EggSpec {
  kind: EggKind;
  name: string;
  invKey: 'eggsCommon' | 'eggsWind' | 'eggsRocky' | 'eggsFlame';
  color: string;
  stripeColor: string;
  speciesPool: PalSpeciesId[];
  levelRange: [number, number];
}

export const EGG_SPECS: Record<EggKind, EggSpec> = {
  common: {
    kind: 'common',
    name: 'Common Egg',
    invKey: 'eggsCommon',
    color: '#f472b6',
    stripeColor: '#fde68a',
    speciesPool: ['kingpaca', 'eikthyrdeer', 'gorirat'],
    levelRange: [3, 12],
  },
  wind: {
    kind: 'wind',
    name: 'Sky & Forest Egg',
    invKey: 'eggsWind',
    color: '#38bdf8',
    stripeColor: '#e0f2fe',
    speciesPool: ['eikthyrdeer', 'gorirat', 'kingpaca'],
    levelRange: [6, 18],
  },
  rocky: {
    kind: 'rocky',
    name: 'Royal & Boss Egg',
    invKey: 'eggsRocky',
    color: '#eab308',
    stripeColor: '#78716c',
    speciesPool: ['gorirat', 'kingpaca', 'eikthyrdeer'],
    levelRange: [8, 22],
  },
  flame: {
    kind: 'flame',
    name: 'Rare Crown Egg',
    invKey: 'eggsFlame',
    color: '#f97316',
    stripeColor: '#fef08a',
    speciesPool: ['kingpaca', 'gorirat', 'eikthyrdeer'],
    levelRange: [8, 22],
  },
};

export interface IncubatorState {
  structureId: string;
  eggKind: EggKind;
  remainingSec: number;
  totalSec: number;
  speedMult: number;
  comfortLabel: string;
}

export interface IncubatorOverlayUi {
  structureId: string;
  eggKind: EggKind;
  eggName: string;
  eggColor: string;
  remainingSec: number;
  totalSec: number;
  speedMult: number;
  comfortLabel: string;
  ready: boolean;
  x: number;
  y: number;
}

export interface TargetNodeUi {
  id: string;
  name: string;
  kind: 'wood' | 'stone' | 'aetherShard' | 'berries' | 'apples' | 'mushrooms';
  hp: number;
  maxHp: number;
  dropLabel: string;
  x: number;
  y: number;
}

export interface Inventory {
  sticks: number;
  flint: number;
  firstAid: number;
  wood: number;
  stone: number;
  fiber: number;
  coal: number;
  sulfur: number;
  gunpowder: number;
  aetherShard: number;
  ingot: number;
  berries: number;
  apples: number;
  mushrooms: number;
  cookedFood: number;
  leather: number;
  wool: number;
  aquaticFluids: number;
  lamballMutton: number;
  chikipiPoultry: number;
  ancientCivParts: number;
  preciousPelt: number;
  preciousClaw: number;
  eggsCommon: number;
  eggsWind: number;
  eggsRocky: number;
  eggsFlame: number;
  spheresStandard: number;
  spheresMega: number;
  spheresGiga: number;
  spheresUltra: number;
}

export interface PalInstance {
  uid: string;
  speciesId: PalSpeciesId;
  nickname: string;
  level: number;
  xp: number;
  stars: number; // 1..4
  hp: number;
  maxHp: number;
  attack: number;
  defense?: number;
  ivHp?: number;
  ivAtk?: number;
  ivDef?: number;
  statueLevel?: number;
  trustLevel?: number;
  isAlpha: boolean;
  slot: 'party' | 'base' | 'box';
  workStatus?: string;
  sanity?: number;
  hunger?: number;
  stamina?: number;
  maxStamina?: number;
  energy?: number;
  maxEnergy?: number;
  reviveTimerSec?: number;
  pendingHealHp?: number;
  healTimerSec?: number;
  healTotalSec?: number;
  passives?: PassiveSkill[];
}

export interface PlacedStructure {
  id: string;
  pieceId: BuildPieceId;
  x: number;
  y: number;
  z: number;
  rotY: number;
  doorOpen?: boolean;
}

export interface FloatingDamage {
  id: number;
  x: number;
  y: number;
  value: string;
  color: string;
  scale: number;
  tag?: string;
}

export interface CaptureWobbleUi {
  id: number;
  x: number;
  y: number;
  chancePct: number;
  wobblesDone: number;
  status: 'wobbling' | 'caught' | 'escaped';
  speciesName: string;
  stageLabel?: string;
}

export interface TargetPalUi {
  uid: string;
  name: string;
  element: ElementType;
  signatureSkill?: string;
  powerRating?: number;
  level: number;
  hp: number;
  maxHp: number;
  stamina?: number;
  maxStamina?: number;
  energy?: number;
  maxEnergy?: number;
  isAlpha: boolean;
  isDead: boolean;
  isStunned: boolean;
  isDizzy?: boolean;
  isRolling?: boolean;
  isShocked?: boolean;
  isCritical: boolean;
  catchPct: number;
  x: number;
  y: number;
}

export interface CompassMarker {
  id: string;
  label: string;
  bearingDeg: number;
  distance: number;
  kind: 'shrine_locked' | 'shrine_open' | 'base' | 'boss' | 'death_bag' | 'jail';
}

export interface DeathBeaconInfo {
  x: number;
  y: number;
  z: number;
  droppedItemsCount: number;
}

export interface BossBannerUi {
  uid: string;
  name: string;
  title: string;
  level: number;
  element: ElementType;
  hp: number;
  maxHp: number;
}

export interface WorldChestMapMarker {
  id: string;
  x: number;
  z: number;
  opened: boolean;
}

export interface WorldEggMapMarker {
  id: string;
  kind: EggKind;
  x: number;
  z: number;
  collected: boolean;
}

export interface StrangerCampMapMarker {
  id: string;
  name: string;
  x: number;
  z: number;
  opened: boolean;
  guardsAlive: number;
  rewardSpeciesId: PalSpeciesId;
}

export interface GameHudSnapshot {
  phase: GamePhase;
  playerName: string;
  appearance: PlayerAppearance;
  playerLevel: number;
  playerXp: number;
  playerXpNext: number;
  statPoints: number;
  techPoints: number;
  playerStats: {
    hpBonus: number;
    staminaBonus: number;
    attackBonus: number;
    workBonus: number;
  };
  playerHp: number;
  playerMaxHp: number;
  armorBonusHp: number;
  playerDefense: number;
  iFrameActive: boolean;
  calmGraceSeconds: number;
  shield: number;
  maxShield: number;
  stamina: number;
  maxStamina: number;
  playerHunger: number;
  playerTemp: -1 | 0 | 1;
  chargeRatio: number;
  comboStep: number;
  isGliding: boolean;
  isAimingSphere: boolean;
  isAimingWeapon: boolean;
  isGuarding: boolean;
  fluffyShieldActive: boolean;
  isSwimming: boolean;
  isPointerLocked: boolean;
  isNight: boolean;
  timeOfDayLabel: string;
  buildMode: boolean;
  selectedBuildPiece: BuildPieceId;
  buildValid: boolean;
  buildInvalidReason?: string | null;
  buildRotDeg?: number;
  demolishTargetName: string | null;
  currentIsland: IslandConfig;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYawDeg: number;
  hasPalbox: boolean;
  palboxPos: { x: number; z: number } | null;
  nearBase: boolean;
  nearWorkbench: boolean;
  baseBedsCount: number;
  raidActive: boolean;
  raidWarningSeconds: number;
  equippedWeapon: WeaponId;
  ownedWeapons: WeaponId[];
  ownedGear: CraftGearId[];
  equippedSphere: SphereTier;
  activePartyIndex: number;
  activeCompanionUid: string | null;
  activeCompanionUids: string[];
  maxPartySize: number;
  maxActiveSquad: number;
  torchActive: boolean;
  inBossCave: BossCaveConfig | null;
  pendingBossCavePrompt: BossCaveConfig | null;
  aimCaptureTarget: {
    name: string;
    speciesId: PalSpeciesId;
    level: number;
    catchPct: number;
    isNew: boolean;
    isBackThrow: boolean;
    isStunned: boolean;
  } | null;
  mountedPalUid: string | null;
  mountedSpeciesId: PalSpeciesId | null;
  isRidingFlight: boolean;
  isRidingAquatic?: boolean;
  nearbyRidePalName: string | null;
  palCommandMode: PalCommandMode;
  inventory: Inventory;
  pals: PalInstance[];
  structures: PlacedStructure[];
  discoveredShrines: string[];
  openedJails: string[];
  exploredCells: string[];
  unlockedTech: string[];
  paldeckCaught: Record<PalSpeciesId, number>;
  paldeckAlphaSeen: Record<PalSpeciesId, boolean>;
  interactionPrompt: string | null;
  nearbyStation:
    | 'shrine'
    | 'workbench'
    | 'palbox'
    | 'chest'
    | 'world_chest'
    | 'wild_egg'
    | 'egg_incubator'
    | 'breeding_farm'
    | 'campfire'
    | 'doorway'
    | 'stranger_jail'
    | 'bed'
    | 'drawer'
    | 'kitchen_stove'
    | 'sofa'
    | 'boss_cave'
    | 'boss_cave_exit'
    | null;
  nearbyShrineId: string | null;
  statusBanner: string | null;
  missionBanner: {
    kind: 'mission' | 'completed';
    eyebrow: string;
    title: string;
    hint?: string;
  } | null;
  tutorialHint: {
    keys: string[];
    text: string;
  } | null;
  recentLoot: { id: number; text: string }[];
  compassMarkers: CompassMarker[];
  floatingDamages: FloatingDamage[];
  captureWobbles: CaptureWobbleUi[];
  targetPal: TargetPalUi | null;
  targetNode: TargetNodeUi | null;
  incubatorOverlays: IncubatorOverlayUi[];
  incubatingEggs: Record<string, IncubatorState>;
  bossBanner: BossBannerUi | null;
  alphaPositions: {
    id: string;
    speciesId: PalSpeciesId;
    name: string;
    level: number;
    hp: number;
    maxHp: number;
    attack: number;
    powerScore: number;
    x: number;
    z: number;
    defeated: boolean;
  }[];
  strangerCamps: StrangerCampMapMarker[];
  worldChests: WorldChestMapMarker[];
  worldEggs: WorldEggMapMarker[];
  deathBeacon: DeathBeaconInfo | null;
  quality: QualityLevel;
  touchControlsEnabled: boolean;
  hasSavedGame: boolean;
  // Wildbound narrative & survival state
  deviceId: string;
  survivorId: SurvivorProfileId;
  survivorName: string;
  kidnappedFriends: { id: SurvivorProfileId; name: string; stage: 2 | 3 | 4; locationLabel: string; rescued: boolean }[];
  hasMap: boolean;
  isLegInjured: boolean;
  campFireLit: boolean;
  cameraMode: CameraAngleMode;
  posture: PlayerPosture;
  checkingWatch: boolean;
  holdingMap: boolean;
  gameHourFloat: number;
  watchTimeFormatted: string;
  nightAmbushRisk: boolean;
  isWakingIntro: boolean;
  nearbyPickupLabel: string | null;
  nearbyPickupKind: 'map' | 'stick' | 'flint' | 'friend_bag' | null;
  currentStage: 1 | 2 | 3 | 4;
}
