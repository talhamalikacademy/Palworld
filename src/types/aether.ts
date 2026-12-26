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
  | 'bomb'
  | 'fire_bomb'
  | 'shock_baton'
  | 'staff'
  | 'musket'
  | 'handgun'
  | 'assault_rifle';

export type CraftGearId =
  | 'cloth_armor'
  | 'pelt_armor'
  | 'metal_armor'
  | 'cold_suit'
  | 'winter_boots'
  | 'pal_cold_suit'
  | 'ground_saddle'
  | 'sky_saddle'
  | 'glider_pro';

export type SphereTier = 'standard' | 'mega' | 'giga' | 'ultra' | 'dark' | 'travel';

export type PalCommandMode = 'aggressive' | 'focus' | 'passive';

export type BuildPieceId =
  | 'palbox'
  | 'wood_foundation'
  | 'wood_dock'
  | 'stone_foundation'
  | 'stone_pillar'
  | 'small_wall'
  | 'wall'
  | 'big_wall'
  | 'doorway'
  | 'window_wall'
  | 'roof'
  | 'flat_roof'
  | 'shrine_roof'
  | 'torii_gate'
  | 'stairs'
  | 'wooden_fence'
  | 'fence_gate'
  | 'wooden_bed'
  | 'luxury_bed'
  | 'drawer_chest'
  | 'nightstand'
  | 'wardrobe'
  | 'bookshelf'
  | 'sofa'
  | 'dining_table'
  | 'kitchen_stove'
  | 'hearth'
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
  | 'pal_shell_bed'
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
  lockedByDefault?: boolean;
  unlockHint?: string;
}

export interface ClusterHub {
  clusterId: number;
  size: number;
  centerX: number;
  centerZ: number;
  radius: number;
  primaryBiome: BiomeKind;
}

export function normalizeIslandId(id: string): IslandId {
  if (
    id === 'emerald_ruins' ||
    id === 'verdant_brook' ||
    id === 'marsh_island' ||
    id === 'jade_bamboo' ||
    id === 'eastern_reach'
  ) {
    return 'emerald_ruins';
  }
  if (
    id === 'frostcrown' ||
    id === 'ice_wind_island' ||
    id === 'frost_ridge' ||
    id === 'sky_spires'
  ) {
    return 'frostcrown';
  }
  if (id === 'cinderpeak' || id === 'sakurajima' || id === 'feybreak') {
    return 'cinderpeak';
  }
  if (
    id === 'sunspire_desert' ||
    id === 'twilight_dunes' ||
    id === 'twilight_marsh' ||
    id === 'zephyr_coast' ||
    id === 'sea_breeze'
  ) {
    return 'sunspire_desert';
  }
  return 'emerald_ruins';
}

// Four Wildbound Islands: Island 1 (Green Haven) is fully open; Islands 2-4 remain locked until Island 1 Bosses fall
export const ISLANDS: IslandConfig[] = [
  {
    id: 'emerald_ruins',
    name: 'Green Haven',
    subtitle: 'Island 1 • Lv 1-35 Open World (Villages, Beaches, Coal Mesas, Oasis & Bosses)',
    biomeKind: 'emerald',
    col: 1,
    row: 1,
    clusterId: 0,
    clusterSize: 1,
    centerX: 0,
    centerZ: 0,
    radius: 2250,
    baseElevation: 0.4,
    levelRange: [1, 35],
    mapColor: '#4ade80',
    accentColor: '#34d399',
    lockedByDefault: false,
  },
  {
    id: 'frostcrown',
    name: 'Frost Peak',
    subtitle: 'Island 2 • LOCKED (Defeat Green Haven Bosses to unlock)',
    biomeKind: 'frost',
    col: 1,
    row: 0,
    clusterId: 1,
    clusterSize: 1,
    centerX: 600,
    centerZ: -7800,
    radius: 1450,
    baseElevation: 3.8,
    levelRange: [24, 50],
    mapColor: '#e2e8f0',
    accentColor: '#67e8f9',
    lockedByDefault: true,
    unlockHint: 'Defeat Forest Giant & Sand Guard on Green Haven',
  },
  {
    id: 'cinderpeak',
    name: 'Fire Volcano',
    subtitle: 'Island 3 • LOCKED (Defeat Green Haven Bosses to unlock)',
    biomeKind: 'cinder',
    col: 0,
    row: 2,
    clusterId: 2,
    clusterSize: 1,
    centerX: -7600,
    centerZ: 6200,
    radius: 1450,
    baseElevation: 3.4,
    levelRange: [28, 55],
    mapColor: '#f87171',
    accentColor: '#fb7185',
    lockedByDefault: true,
    unlockHint: 'Defeat Forest Giant & Sand Guard on Green Haven',
  },
  {
    id: 'sunspire_desert',
    name: 'Golden Sand',
    subtitle: 'Island 4 • LOCKED (Defeat Green Haven Bosses to unlock)',
    biomeKind: 'desert',
    col: 2,
    row: 1,
    clusterId: 3,
    clusterSize: 1,
    centerX: 8200,
    centerZ: -2200,
    radius: 1450,
    baseElevation: 2.1,
    levelRange: [20, 48],
    mapColor: '#f59e0b',
    accentColor: '#fde047',
    lockedByDefault: true,
    unlockHint: 'Defeat Forest Giant & Sand Guard on Green Haven',
  },
];

export function isIslandLocked(islandId: IslandId, defeatedBossCaves: string[] = []): boolean {
  const norm = normalizeIslandId(islandId);
  if (norm === 'emerald_ruins') return false;
  return !(
    defeatedBossCaves.includes('cave_anubis') &&
    defeatedBossCaves.includes('cave_mammorest')
  );
}

export const CLUSTER_HUBS: ClusterHub[] = ISLANDS.map((isl) => ({
  clusterId: isl.clusterId,
  size: 1,
  centerX: isl.centerX,
  centerZ: isl.centerZ,
  radius: isl.radius,
  primaryBiome: isl.biomeKind,
}));

export function getCoreIslandCoords(id: string, fallbackX: number, fallbackZ: number): { x: number; z: number } {
  const norm = normalizeIslandId(id);
  const found = ISLANDS.find((i) => i.id === norm);
  return found ? { x: found.centerX, z: found.centerZ } : { x: fallbackX, z: fallbackZ };
}

export const BASE_TERRITORY_RADIUS = 50; // Blue base territory perimeter (~100m across)

export function getMaxPartySize(playerLevel: number): number {
  if (playerLevel > 10) return 8;
  if (playerLevel > 6) return 6;
  return 4;
}

export function getMaxActiveSquad(playerLevel: number): number {
  if (playerLevel >= 40) return 7;
  if (playerLevel >= 15) return 4;
  return 2;
}

export const SNOW_RING_CENTER_X = 0;
export const SNOW_RING_CENTER_Z = -180;
export const SNOW_RING_INNER_R = 1780;
export const SNOW_RING_OUTER_R = 2620;

export function isSnowRingUnlocked(defeatedBossCaves: string[] = []): boolean {
  return defeatedBossCaves.includes('cave_cathedral');
}

export interface ShrineConfig {
  id: string;
  name: string;
  islandId: IslandId;
  x: number;
  z: number;
}

export const SHRINE_CONFIGS: ShrineConfig[] = [
  {
    id: 'ruins_plaza',
    name: 'Starter Beach',
    islandId: 'emerald_ruins',
    x: 14,
    z: 12,
  },
  {
    id: 'shrine_emerald_village',
    name: 'Green Village',
    islandId: 'emerald_ruins',
    x: -120,
    z: -140,
  },
  {
    id: 'shrine_emerald_castle',
    name: 'Stone Fort',
    islandId: 'emerald_ruins',
    x: 360,
    z: -340,
  },
  {
    id: 'shrine_cathedral_ruin',
    name: 'Obsidian Cathedral',
    islandId: 'emerald_ruins',
    x: 438,
    z: 292,
  },
  {
    id: 'shrine_coral_resort',
    name: 'Coral Harbor',
    islandId: 'emerald_ruins',
    x: 1250,
    z: -750,
  },
  {
    id: 'shrine_cascade_fortress',
    name: 'Waterfall Camp',
    islandId: 'emerald_ruins',
    x: 1380,
    z: 980,
  },
  {
    id: 'shrine_goldenpine_peaks',
    name: 'Pine Hills',
    islandId: 'emerald_ruins',
    x: -1320,
    z: -1080,
  },
  {
    id: 'shrine_emerald_west',
    name: 'Sakura Shrine',
    islandId: 'emerald_ruins',
    x: -980,
    z: -1550,
  },
  {
    id: 'shrine_emerald_jade',
    name: 'Blue Lake',
    islandId: 'emerald_ruins',
    x: 620,
    z: 480,
  },
  {
    id: 'shrine_crimson_canyon',
    name: 'Red Canyon',
    islandId: 'emerald_ruins',
    x: -1650,
    z: 880,
  },
  {
    id: 'shrine_emerald_southwest',
    name: 'Pink Beach',
    islandId: 'emerald_ruins',
    x: -1480,
    z: -320,
  },
  {
    id: 'shrine_oasis_sanctuary',
    name: 'Green Oasis',
    islandId: 'emerald_ruins',
    x: 0,
    z: -565,
  },
  {
    id: 'shrine_desolate_church',
    name: 'Desolate Church',
    islandId: 'emerald_ruins',
    x: -190,
    z: -678,
  },
  {
    id: 'shrine_redrock_mesa',
    name: 'Red Coal Hill',
    islandId: 'emerald_ruins',
    x: 640,
    z: -620,
  },
  {
    id: 'shrine_emerald_vault',
    name: 'Giant Tree',
    islandId: 'emerald_ruins',
    x: 0,
    z: -1060,
  },
  {
    id: 'shrine_western_waterfall',
    name: 'Waterfall Ranch',
    islandId: 'emerald_ruins',
    x: -248,
    z: 72,
  },
  {
    id: 'shrine_slanted_spire',
    name: 'Spire Canyon',
    islandId: 'emerald_ruins',
    x: -415,
    z: -162,
  },
  {
    id: 'shrine_west_mesa_isle',
    name: 'West Sand Isle',
    islandId: 'emerald_ruins',
    x: -790,
    z: -48,
  },
  {
    id: 'shrine_gold_boss_mountain',
    name: 'Gold Boss Peak',
    islandId: 'emerald_ruins',
    x: 158,
    z: 118,
  },
  {
    id: 'shrine_south_falls',
    name: 'Twin Falls Lake',
    islandId: 'emerald_ruins',
    x: -140,
    z: 620,
  },
  {
    id: 'shrine_amber_pine_valley',
    name: 'Amber Pine Valley',
    islandId: 'emerald_ruins',
    x: -850,
    z: 675,
  },
  {
    id: 'shrine_sandstone_temple',
    name: 'Carved Temple Ruins',
    islandId: 'emerald_ruins',
    x: -1080,
    z: -210,
  },
  {
    id: 'shrine_skyfang_spire',
    name: 'Skyfang Spire',
    islandId: 'emerald_ruins',
    x: -820,
    z: -895,
  },
  {
    id: 'shrine_ne_azure_lake',
    name: 'Azure Highland Lake',
    islandId: 'emerald_ruins',
    x: 880,
    z: -292,
  },
  {
    id: 'shrine_autumn_market',
    name: 'Autumn Market Camp',
    islandId: 'emerald_ruins',
    x: -420,
    z: 740,
  },
  {
    id: 'shrine_cliffside_citadel',
    name: 'Suncrest Citadel Town',
    islandId: 'emerald_ruins',
    x: -1160,
    z: -680,
  },
  {
    id: 'shrine_blossom_manor',
    name: 'Blossom Manor Shrine',
    islandId: 'emerald_ruins',
    x: -640,
    z: -1180,
  },
  {
    id: 'shrine_sakura_promenade',
    name: 'Sakura Torii Path',
    islandId: 'emerald_ruins',
    x: 220,
    z: 880,
  },
  {
    id: 'shrine_south_harbor',
    name: 'Southern Harbor Village',
    islandId: 'emerald_ruins',
    x: -320,
    z: 1020,
  },
  {
    id: 'shrine_frostcrown',
    name: 'Frost Peak',
    islandId: 'frostcrown',
    x: 600,
    z: -7800,
  },
  {
    id: 'shrine_frost_citadel',
    name: 'Ice Fort',
    islandId: 'frostcrown',
    x: 920,
    z: -8080,
  },
  {
    id: 'shrine_cinderpeak',
    name: 'Fire Mountain',
    islandId: 'cinderpeak',
    x: -7600,
    z: 6200,
  },
  {
    id: 'shrine_cinder_keep',
    name: 'Lava Keep',
    islandId: 'cinderpeak',
    x: -7950,
    z: 6460,
  },
  {
    id: 'shrine_sunspire_desert',
    name: 'Desert Oasis',
    islandId: 'sunspire_desert',
    x: 8200,
    z: -2200,
  },
  {
    id: 'shrine_sunspire_town',
    name: 'Sand Bazaar',
    islandId: 'sunspire_desert',
    x: 8520,
    z: -2420,
  },
  {
    id: 'shrine_sunspire_fortress',
    name: 'Dune Keep',
    islandId: 'sunspire_desert',
    x: 7880,
    z: -1960,
  },
];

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

const FROST_C = getCoreIslandCoords('frostcrown', 600, -7800);
const CINDER_C = getCoreIslandCoords('cinderpeak', -7600, 6200);
const DESERT_C = getCoreIslandCoords('sunspire_desert', 8200, -2200);

export const STRANGER_CAMPS: StrangerCampConfig[] = [
  {
    id: 'camp_emerald_east',
    name: 'East Forest Camp',
    x: 118,
    z: 42,
    guardCount: 5,
    guardLevel: 6,
    rewardSpeciesId: 'foxparks',
    rewardLevel: 12,
  },
  {
    id: 'camp_emerald_west',
    name: 'West Grass Camp',
    x: -145,
    z: -62,
    guardCount: 5,
    guardLevel: 10,
    rewardSpeciesId: 'tanzee',
    rewardLevel: 18,
  },
  {
    id: 'camp_emerald_north_ruins',
    name: 'North Ruin Camp',
    x: -210,
    z: -520,
    guardCount: 6,
    guardLevel: 20,
    rewardSpeciesId: 'anubis',
    rewardLevel: 26,
  },
  {
    id: 'camp_emerald_south',
    name: 'South Woods Camp',
    x: 260,
    z: 490,
    guardCount: 6,
    guardLevel: 22,
    rewardSpeciesId: 'gorirat',
    rewardLevel: 28,
  },
  {
    id: 'camp_desert',
    name: 'Desert Cage Camp',
    x: DESERT_C.x + 80,
    z: DESERT_C.z + 65,
    guardCount: 4,
    guardLevel: 24,
    rewardSpeciesId: 'grizzbolt',
    rewardLevel: 28,
  },
  {
    id: 'camp_cinder',
    name: 'Volcano Cage Camp',
    x: CINDER_C.x + 75,
    z: CINDER_C.z - 70,
    guardCount: 5,
    guardLevel: 30,
    rewardSpeciesId: 'tanzee_ignis',
    rewardLevel: 32,
  },
  {
    id: 'camp_frost',
    name: 'Ice Fort Camp',
    x: FROST_C.x + 75,
    z: FROST_C.z + 75,
    guardCount: 5,
    guardLevel: 36,
    rewardSpeciesId: 'kingpaca_cryst',
    rewardLevel: 40,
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
  secondarySpeciesId?: PalSpeciesId;
  secondaryLevel?: number;
  secondaryBossName?: string;
  promptQuestion?: string;
  minPalLevel?: number;
  minActiveSquad?: number;
  minPartyCount?: number;
  minPlayerLevel?: number;
}

export const BOSS_CAVES: BossCaveConfig[] = [
  {
    id: 'cave_anubis',
    bossName: 'Desert Wolf',
    title: 'North Vault Arena',
    speciesId: 'anubis',
    level: 34,
    overworldX: 0,
    overworldZ: -1180,
    arenaX: 0,
    arenaY: -240,
    arenaZ: 48000,
    biomeKind: 'emerald',
    accentColor: '#f59e0b',
    minPalLevel: 30,
    minActiveSquad: 6,
    minPartyCount: 10,
  },
  {
    id: 'cave_mammorest',
    bossName: 'Forest Giant',
    title: 'Forest Giant Arena',
    speciesId: 'mammorest',
    level: 32,
    overworldX: -620,
    overworldZ: 460,
    arenaX: 360,
    arenaY: -240,
    arenaZ: 48000,
    biomeKind: 'emerald',
    accentColor: '#22c55e',
    minPalLevel: 22,
  },
  {
    id: 'cave_anubis_desert',
    bossName: 'Sky Dragon',
    title: 'Sky Dragon Arena',
    speciesId: 'sky_dragon',
    level: 44,
    overworldX: DESERT_C.x - 140,
    overworldZ: DESERT_C.z + 120,
    arenaX: 1440,
    arenaY: -240,
    arenaZ: 48000,
    biomeKind: 'desert',
    accentColor: '#38bdf8',
    minPalLevel: 32,
  },
  {
    id: 'cave_sibelyx',
    bossName: 'Gold Lady',
    title: 'Gold Lady Arena',
    speciesId: 'sibelyx_primo',
    level: 48,
    overworldX: FROST_C.x - 140,
    overworldZ: FROST_C.z - 120,
    arenaX: 2160,
    arenaY: -240,
    arenaZ: 48000,
    biomeKind: 'frost',
    accentColor: '#67e8f9',
    minPalLevel: 36,
  },
  {
    id: 'cave_cinder',
    bossName: 'Fire Duck',
    title: 'Fire Duck Arena',
    speciesId: 'fuack_ignis',
    level: 42,
    overworldX: CINDER_C.x - 140,
    overworldZ: CINDER_C.z + 110,
    arenaX: 2520,
    arenaY: -240,
    arenaZ: 48000,
    biomeKind: 'cinder',
    accentColor: '#ef4444',
    minPalLevel: 34,
  },
  {
    id: 'cave_cathedral',
    bossName: 'Aetherjet Titan',
    secondaryBossName: 'Pyrohex Sovereign',
    secondarySpeciesId: 'pyrohex',
    secondaryLevel: 40,
    title: 'Obsidian Cathedral · Snow Gate Guardians',
    promptQuestion: 'Defeat both Second-Last Guardians to unlock the Snow Ring Continent!',
    speciesId: 'aetherjet',
    level: 60,
    overworldX: 0,
    overworldZ: -1620,
    arenaX: 3400,
    arenaY: -240,
    arenaZ: 48000,
    biomeKind: 'emerald',
    accentColor: '#ec4899',
    minPalLevel: 30,
    minActiveSquad: 4,
    minPartyCount: 6,
  },
  {
    id: 'cave_final_citadel',
    bossName: 'Nullstar Sovereign',
    secondaryBossName: 'Eldritch Monarch',
    secondarySpeciesId: 'pyrohex',
    secondaryLevel: 60,
    title: 'Devil · Final Citadel (4 Lv.60–70 Bosses)',
    promptQuestion: 'Enter Devil — the Final Citadel? (Requires Lv.40+ · Up to 7 Active Pals!)',
    speciesId: 'aetherjet',
    level: 60,
    overworldX: 0,
    overworldZ: -2220,
    arenaX: 5200,
    arenaY: -240,
    arenaZ: 48000,
    biomeKind: 'frost',
    accentColor: '#ef4444',
    minPlayerLevel: 40,
    minPalLevel: 35,
    minActiveSquad: 4,
    minPartyCount: 6,
  },
];

/**
 * Grand Grotto — a one-mile-long fully roofed underground cavern reached through the
 * Emerald Hillside Grotto mouth. Lives in the isolated underground band (z ≈ 48000) and
 * runs along the X axis so all existing "inside cave" band checks keep working.
 */
export const GRAND_GROTTO = {
  id: 'grand_grotto',
  name: 'Grand Primate Grotto',
  /** overworld cave mouth that leads inside */
  entranceX: 106,
  entranceZ: -68,
  /** west (entry) end and east (far) end of the hall, in world X */
  minX: 6000,
  maxX: 6000 + 1609, // 1 mile
  centerZ: 48000,
  halfWidth: 140,
  floorY: -240,
  ceilingH: 62,
  /** den (home) centres, one at each far end of the mile */
  westDenX: 6000 + 150,
  eastDenX: 6000 + 1609 - 150,
} as const;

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

export type PalDiet = 'berries' | 'apples' | 'mushrooms' | 'fish' | 'meat';

export interface PalSpeciesSpec {
  id: PalSpeciesId;
  dexNumber: number;
  dexCode?: string;
  name: string;
  title: string;
  element: ElementType;
  secondaryElement?: ElementType;
  nocturnal?: boolean;
  nightOnly?: boolean;
  rarity: 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary';
  sizeTier: SizeTier;
  bodyArchetype?: BodyArchetype;
  diet: PalDiet;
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

function inferDiet(element: ElementType, bodyArchetype?: BodyArchetype, rawDiet?: PalDiet): PalDiet {
  if (rawDiet) return rawDiet;
  if (element === 'Water' || element === 'Ice') return 'fish';
  if (element === 'Fire' || element === 'Dark' || element === 'Dragon') return 'meat';
  if (bodyArchetype === 'biped' || bodyArchetype === 'sprite') return 'mushrooms';
  if (element === 'Grass') return 'apples';
  return 'berries';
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
    const rawActiveSkills: PalActiveSkillSpec[] =
      explicitSkills ??
      e.skills.map(([name, element, power, summary], i) => ({
        level: customLevels?.[i] ?? (i === 0 ? 1 : i === 1 ? 10 : Math.min(60, 12 + i * 3)),
        name,
        element,
        power,
        ct: Math.min(18, i === 0 ? 1.8 : i === 1 ? 3.2 : Math.min(14, 3 + i * 0.65)),
        rangeMin: i === 0 ? 0 : 250,
        rangeMax: i === 0 ? 1500 : 3800,
        aoeRadius: power >= 200 ? 7.0 : power >= 120 ? 4.6 : i >= 1 ? 3.2 : undefined,
        summary,
      }));
    // Ensure EVERY species has a rich 20-skill move pool (and Grizzbolt keeps all 30!)
    // so captured Pals never collapse down to just 3 basic attacks!
    const activeSkills: PalActiveSkillSpec[] = [...rawActiveSkills];
    if (activeSkills.length < 20) {
      const el = e.element;
      const el2 = ('secondaryElement' in e ? (e.secondaryElement as ElementType | undefined) : undefined) ?? el;
      const elementalExtras: Array<[string, ElementType, number, string]> = [
        [`${el} Fang Rush`, el, 72, `Lunges forward with a surging ${el} strike.`],
        [`${el} Nova Pulse`, el, 84, `Releases an expanding ring of ${el} energy.`],
        [`${el} Crescent Wave`, el, 92, `Launches a slicing crescent wave of ${el} force.`],
        [`${el} Twin Lance`, el2, 102, `Fires twin piercing lances of ${el2} power.`],
        [`${el} Vortex Spiral`, el, 114, `Conjures a swirling vortex of ${el} energy.`],
        [`${el} Sky Pillar`, el, 126, `Calls down a towering pillar of ${el} energy.`],
        [`${el} Meteor Drop`, el2, 138, `Hurls an explosive ${el2} meteor from above.`],
        [`${el} Rapid Barrage`, el, 148, `Unleashes a multi-shot volley of homing ${el} orbs.`],
        [`${el} Shock Slam`, el, 160, `Slams the ground to trigger ${el} shockwaves.`],
        [`${el} Tempest Beam`, el2, 174, `Fires a sweeping high-intensity ${el2} beam.`],
        [`${el} Storm Cage`, el, 188, `Surrounds the foe with crashing ${el} strikes.`],
        [`${el} Sovereign Burst`, el, 205, `Channels maximum ${el} energy into a wide detonation.`],
        [`${el} Apex Helix`, el2, 222, `Launches twin spiraling ${el2} energy streams.`],
        [`${el} Astral Rain`, el, 240, `Rains down glowing ${el} projectiles across the arena.`],
        [`${el} Overdrive Dash`, el, 260, `Dashes at blur speed leaving ${el} explosions.`],
        [`${el} Titan Roar`, el2, 280, `Unleashes a primal ${el2} roar that shakes the earth.`],
        [`${el} Cataclysm`, el, 310, `Ultimate ${el} special attack preserved after capture.`],
      ];
      let extraIdx = 0;
      while (activeSkills.length < 20 && extraIdx < elementalExtras.length) {
        const [exName, exEl, exPow, exSum] = elementalExtras[extraIdx++];
        if (!activeSkills.some((s) => s.name === exName)) {
          const slotNum = activeSkills.length;
          activeSkills.push({
            level: Math.min(55, Math.max(1, Math.round((slotNum / 19) * 45))),
            name: exName,
            element: exEl,
            power: exPow,
            ct: Math.min(12, 2.2 + slotNum * 0.45),
            rangeMin: 200,
            rangeMax: 3600,
            aoeRadius: exPow >= 180 ? 6.5 : 4.0,
            summary: exSum,
          });
        }
      }
    }
    const rawDiet = 'diet' in e ? (e.diet as PalDiet | undefined) : undefined;
    const normHabitats = Array.from(new Set(e.habitats.map((h) => normalizeIslandId(h))));
    out[rawId] = {
      id: rawId,
      dexNumber: e.dexNumber,
      dexCode: e.dexCode,
      name: e.name,
      title: e.title,
      element: e.element,
      secondaryElement: 'secondaryElement' in e ? (e.secondaryElement as ElementType | undefined) : undefined,
      nocturnal: 'nocturnal' in e ? Boolean(e.nocturnal) : false,
      nightOnly: 'nightOnly' in e ? Boolean(e.nightOnly) : false,
      rarity: e.rarity,
      sizeTier: e.sizeTier,
      bodyArchetype: e.bodyArchetype,
      diet: inferDiet(e.element, e.bodyArchetype, rawDiet),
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
      mountable: (() => {
        const idStr = String(rawId);
        if (
          idStr.includes('pengu') ||
          idStr.includes('penking') ||
          idStr.includes('slime') ||
          idStr.includes('bat') ||
          idStr.includes('eye') ||
          idStr.includes('sword') ||
          ['chikipi', 'hoocrates', 'depresso', 'daedream', 'jolthog', 'jolthog_cryst', 'flambelle', 'gumoss', 'clovee', 'herbil'].includes(idStr)
        ) {
          return undefined;
        }
        if ('mountable' in e && e.mountable) {
          return e.mountable as PalSpeciesSpec['mountable'];
        }
        if (['sky_dragon', 'ragnahawk', 'vanwyrm', 'beakon', 'jetragon', 'quivern', 'astegon', 'selyne', 'aetherjet'].includes(idStr)) {
          return 'flying';
        }
        if (['jormuntide', 'jormuntide_ignis', 'azurobe'].includes(idStr)) {
          return 'aquatic';
        }
        if (
          [
            'lamball', 'cremis', 'melpaca', 'kingpaca', 'kingpaca_cryst',
            'eikthyrdeer', 'fenglope', 'rushoar', 'foxparks', 'gorirat',
            'anubis', 'grizzbolt', 'mossanda_lux', 'dinossom', 'mammorest',
            'blazamut', 'knocklem', 'sibelyx', 'sibelyx_primo',
            'direhowl', 'kitsun', 'reptyro', 'vixy', 'mau', 'mau_cryst',
            'rooby', 'pupperai', 'shadow_cat', 'lunaris',
          ].includes(idStr)
        ) {
          return 'ground';
        }
        return undefined;
      })(),
      isMultiPower: 'isMultiPower' in e ? Boolean(e.isMultiPower) : activeSkills.length >= 5,
      primaryColor: e.primaryColor,
      secondaryColor: e.secondaryColor,
      accentColor: e.accentColor,
      eyeColor: e.eyeColor,
      habitats: normHabitats.length > 0 ? normHabitats : ['emerald_ruins'],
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

export function isBipedCrafterSpecies(speciesId: PalSpeciesId): boolean {
  const sp = PAL_SPECIES[speciesId];
  if (!sp) return false;
  return (
    sp.bodyArchetype === 'biped' ||
    ['anubis', 'grizzbolt', 'mossanda_lux', 'gorirat', 'knocklem', 'cattiva', 'lifmunk', 'tanzee', 'tanzee_ignis', 'depresso', 'lunaris', 'astegon'].includes(String(speciesId))
  );
}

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
  defenderDefense?: number;
  skillPower: number;
  elementMult: number;
}): number {
  const defStats = SIZE_TIER_STATS[params.defenderTier];
  const statDefMod = 1.0 + Math.max(0, params.defenderDefense ?? 0) / 180.0;
  const defMod = (1.0 + defStats.armor / 100.0) * statDefMod;
  const diff = params.attackerLevel - params.defenderLevel;
  const levelGap =
    diff >= 0
      ? Math.min(6.0, 1.0 + diff * 0.14 + diff * diff * 0.004)
      : Math.max(0.02, Math.pow(0.84, -diff));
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
    woodBonus: 1.5,
    stoneBonus: 1.2,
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
  bomb: {
    id: 'bomb',
    name: 'Blast Bomb',
    damage: 76,
    stunPower: 34,
    range: 34,
    cooldown: 0.9,
    isRanged: true,
    requiresWorkbench: true,
    element: 'Ground',
    cost: { sulfur: 2, coal: 2, ingot: 1 },
    summary: 'Craft 5 throwable black-powder bombs that detonate with a huge blast explosion.',
  },
  fire_bomb: {
    id: 'fire_bomb',
    name: 'Fire Bomb',
    damage: 112,
    stunPower: 42,
    range: 36,
    cooldown: 0.95,
    isRanged: true,
    requiresWorkbench: true,
    element: 'Fire',
    cost: { gunpowder: 2, flameOrgan: 2, ingot: 2 },
    summary: 'Craft 5 blazing magma bombs creating a giant fiery blast explosion around foes.',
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
  cold_suit: {
    id: 'cold_suit',
    name: 'Cold Suit',
    subtitle: 'Player Snow Immunity +120 HP',
    hpBonus: 120,
    requiresWorkbench: true,
    cost: { fiber: 10, wool: 6, leather: 5 },
    summary: 'Thick fur-lined arctic parka that protects you from freezing blizzards in the Snow Ring. Visibly worn on your hero!',
  },
  winter_boots: {
    id: 'winter_boots',
    name: 'Winter Boots',
    subtitle: 'Snow Grip + Freeze Resist',
    hpBonus: 45,
    requiresWorkbench: true,
    cost: { leather: 5, wool: 4, fiber: 6 },
    summary: 'Insulated fur snow boots that shield your feet from frostbite and help resist ice slows in the Snow Ring. Visibly worn!',
  },
  pal_cold_suit: {
    id: 'pal_cold_suit',
    name: 'Pal Cold Suit',
    subtitle: 'Protects All Green Pals in Snow',
    requiresWorkbench: true,
    cost: { fiber: 12, wool: 8, leather: 6, wood: 4 },
    summary: 'Insulated arctic harness & scarf cloak for your non-Ice Pokemon so Green Haven Pals take zero cold damage in the Snow Ring! Visibly worn!',
  },
  ground_saddle: {
    id: 'ground_saddle',
    name: 'Land Saddle',
    subtitle: 'Ride Land Pets',
    requiresWorkbench: true,
    cost: { wood: 4, leather: 3 },
    summary: 'Lets you ride King Alpaca, Forest Deer, and Gold Kitty rapidly across hills and valleys.',
  },
  sky_saddle: {
    id: 'sky_saddle',
    name: 'Fly & Sky Saddle',
    subtitle: 'Full Flight & +35% Speed',
    requiresWorkbench: true,
    cost: { wood: 5, leather: 4, aetherShard: 3 },
    summary: 'Mount and fly winged Pals high over mountains with climb, descend, banking, and +35% mount speed.',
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
  dark: {
    tier: 'dark',
    name: 'Black Power Orb',
    capturePower: 4.25,
    color: '#18181b',
    requiresWorkbench: true,
    cost: { stone: 5, coal: 3, aetherShard: 4 },
  },
  travel: {
    tier: 'travel',
    name: 'Travel Ball',
    capturePower: 1.0,
    color: '#06b6d4',
    requiresWorkbench: true,
    cost: { stone: 3, aetherShard: 3, fiber: 2 },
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
    width: 4.5,
    height: 0.48,
    depth: 4.5,
    cost: { wood: 4 },
    description: 'Large, thick wooden floor tile for building a roomy home.',
  },
  {
    id: 'wood_dock',
    name: 'Water Dock',
    category: 'Structure',
    width: 4.5,
    height: 0.5,
    depth: 4.5,
    cost: { wood: 5, stone: 1 },
    description: 'Stilted wooden dock deck! Can be placed over shallow coastal water to build oceanfront bases.',
  },
  {
    id: 'stone_foundation',
    name: 'Stone Floor',
    category: 'Structure',
    width: 4.5,
    height: 0.52,
    depth: 4.5,
    cost: { stone: 5 },
    techId: 'tech_stone_build',
    description: 'Strong, wide paved stone courtyard floor.',
  },
  {
    id: 'stone_pillar',
    name: 'Stone Pillar',
    category: 'Structure',
    width: 0.72,
    height: 4.0,
    depth: 0.72,
    cost: { wood: 2, stone: 3 },
    description: 'Tall carved support column for multi-story homes and piers.',
  },
  {
    id: 'small_wall',
    name: 'Small Wall',
    category: 'Structure',
    width: 4.5,
    height: 2.0,
    depth: 0.48,
    cost: { wood: 2 },
    description: 'Half-height timber wall for lofts, railings, rooftop parapets, and stacked walls.',
  },
  {
    id: 'wall',
    name: 'Wood Wall',
    category: 'Structure',
    width: 4.5,
    height: 4.0,
    depth: 0.48,
    cost: { wood: 3 },
    description: 'Standard tall cabin wall for houses and rooms.',
  },
  {
    id: 'big_wall',
    name: 'Big Wall',
    category: 'Structure',
    width: 4.5,
    height: 8.0,
    depth: 0.56,
    cost: { wood: 6, stone: 2 },
    description: 'Double-height reinforced fortress wall for grand halls and tall defensive perimeters.',
  },
  {
    id: 'doorway',
    name: 'Doorway (F)',
    category: 'Structure',
    width: 4.5,
    height: 4.0,
    depth: 0.48,
    cost: { wood: 3 },
    description: 'Large house doorway! Press F to swing it open or closed.',
  },
  {
    id: 'window_wall',
    name: 'Window Wall',
    category: 'Structure',
    width: 4.5,
    height: 4.0,
    depth: 0.48,
    cost: { wood: 3, stone: 1 },
    description: 'Tall, thick cabin wall with a scenic glass window.',
  },
  {
    id: 'flat_roof',
    name: 'Flat Roof',
    category: 'Structure',
    width: 4.5,
    height: 0.45,
    depth: 4.5,
    cost: { wood: 3 },
    description: 'Straight flat timber roof! Look up inside your house to snap it cleanly on top of walls.',
  },
  {
    id: 'roof',
    name: 'Sloped Roof',
    category: 'Structure',
    width: 4.5,
    height: 1.8,
    depth: 4.5,
    cost: { wood: 4 },
    description: 'Sloped tile roof to cover your house.',
  },
  {
    id: 'shrine_roof',
    name: 'Pagoda Roof',
    category: 'Structure',
    width: 4.8,
    height: 2.1,
    depth: 4.8,
    cost: { wood: 5, stone: 2 },
    description: 'Curved dark-tiled traditional roof for grand manor homes.',
  },
  {
    id: 'torii_gate',
    name: 'Red Gate',
    category: 'Structure',
    width: 4.8,
    height: 4.2,
    depth: 1.0,
    cost: { wood: 8, stone: 4 },
    description: 'Grand crimson shrine archway for pathways, gardens, and villages.',
  },
  {
    id: 'stairs',
    name: 'Steps',
    category: 'Structure',
    width: 4.2,
    height: 3.6,
    depth: 4.2,
    cost: { wood: 3, stone: 2 },
    description: 'Walkable steps to reach higher floors.',
  },
  {
    id: 'wooden_fence',
    name: 'Yard Fence',
    category: 'Structure',
    width: 4.5,
    height: 1.45,
    depth: 0.42,
    cost: { wood: 3 },
    description: 'Thick timber yard fence for framing gardens and paths around your home.',
  },
  {
    id: 'fence_gate',
    name: 'Fence Gate',
    category: 'Structure',
    width: 4.5,
    height: 1.45,
    depth: 0.42,
    cost: { wood: 4 },
    description: 'Fence-level swinging timber yard gate. Press F to swing it open or closed.',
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
    name: 'Big King Bed',
    category: 'Bedroom',
    width: 2.4,
    height: 1.45,
    depth: 2.5,
    cost: { wood: 10, fiber: 6, leather: 2 },
    description: 'Plush King Bed with tufted headboard & pillows. Press F for full rest!',
  },
  {
    id: 'drawer_chest',
    name: 'Drawer Chest',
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
    description: 'Press F to put raw food on the fire. Fire Pals breathe flame to cook faster & feed base Pals!',
  },
  {
    id: 'hearth',
    name: 'Angheethi (Pal Stove)',
    category: 'Station',
    width: 1.6,
    height: 1.0,
    depth: 1.6,
    cost: { stone: 6, wood: 4 },
    description: 'Dedicated brazier stove for Pal meals! Assign a Fire Pal to breathe fire and cook for all base workers.',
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
    name: 'Hot Spring',
    category: 'Station',
    width: 3.4,
    height: 1.5,
    depth: 3.4,
    cost: { wood: 6, stone: 12, aetherShard: 2 },
    techId: 'tech_sauna',
    description: 'Steaming basalt hot spring pool with cascading rock fountain. Relaxes camp pets for +40% speed.',
  },
  {
    id: 'chest',
    name: 'Storage Chest',
    category: 'Station',
    width: 1.4,
    height: 0.9,
    depth: 1.0,
    cost: { wood: 6, stone: 2 },
    description: 'Store extra bag items, split stacks in half or custom amounts, and always save your gear.',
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
    id: 'pal_shell_bed',
    name: 'Pal Sleeping Shell',
    category: 'Station',
    width: 2.8,
    height: 2.2,
    depth: 2.8,
    cost: { wood: 6, stone: 4, fiber: 6 },
    description: 'Giant cozy shell pod for base Pals! They automatically sleep & heal inside at night.',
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
  { id: 'tech_sauna', name: 'Hot Spring Bath', tier: 2, reqLevel: 2, costPoints: 1, summary: 'Rock-rimmed waterfall spring for base relaxation' },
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
  gold: number;
  sticks: number;
  flint: number;
  firstAid: number;
  wood: number;
  stone: number;
  fiber: number;
  coal: number;
  sulfur: number;
  gunpowder: number;
  bombs: number;
  fireBombs: number;
  aetherShard: number;
  ingot: number;
  berries: number;
  apples: number;
  mushrooms: number;
  cookedFood: number;
  breedingCake?: number;
  shockTonic?: number;
  guardianSeal?: number;
  leather: number;
  wool: number;
  aquaticFluids: number;
  flameOrgan: number;
  lamballMutton: number;
  chikipiPoultry: number;
  ancientCivParts: number;
  preciousPelt: number;
  preciousClaw: number;
  smallPalSoul: number;
  venomGland: number;
  eggsCommon: number;
  eggsWind: number;
  eggsRocky: number;
  eggsFlame: number;
  spheresStandard: number;
  spheresMega: number;
  spheresGiga: number;
  spheresUltra: number;
  spheresDark: number;
  spheresTravel: number;
}

export interface ActiveCraftJob {
  id: string;
  kind: 'weapon' | 'sphere' | 'gear' | 'material';
  itemId: string;
  label: string;
  count: number;
  remainingSec: number;
  totalSec: number;
  assignedPalUid: string | null;
}

export interface ActiveCookJob {
  id: string;
  stationKind: 'campfire' | 'kitchen_stove' | 'hearth';
  recipeLabel: string;
  remainingSec: number;
  totalSec: number;
  assignedPalUid: string | null;
  firePalName?: string | null;
  firePalLevel?: number;
  cookRate?: number;
}

export function getCraftDurationSec(kind: ActiveCraftJob['kind'], itemId: string, count = 1): number {
  let base = 6;
  if (kind === 'sphere') {
    if (itemId === 'standard') base = 12;
    else if (itemId === 'mega') base = 16;
    else if (itemId === 'giga') base = 24;
    else if (itemId === 'ultra') base = 32;
    else if (itemId === 'dark') base = 26;
    else if (itemId === 'travel') base = 18;
  } else if (kind === 'weapon') {
    if (itemId === 'club' || itemId === 'torch') base = 6;
    else if (itemId === 'axe' || itemId === 'pickaxe' || itemId === 'spear') base = 12;
    else if (itemId === 'bow' || itemId === 'fire_bow' || itemId === 'shock_baton') base = 18;
    else if (itemId === 'musket') base = 28;
    else if (itemId === 'handgun') base = 38;
    else if (itemId === 'assault_rifle') base = 52;
    else base = 24;
  } else if (kind === 'gear') {
    if (itemId === 'cloth_armor' || itemId === 'ground_saddle') base = 24;
    else if (itemId === 'pelt_armor' || itemId === 'glider_pro' || itemId === 'cold_suit' || itemId === 'winter_boots' || itemId === 'pal_cold_suit') base = 24;
    else if (itemId === 'sky_saddle' || itemId === 'metal_armor') base = 42;
    else base = 30;
  } else {
    base = itemId === 'gunpowder' ? 10 : 7;
  }
  return Math.max(4, Math.round(base * Math.max(1, count)));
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
  isCapturedBoss?: boolean;
  bossTier?: 'alpha' | 'guardian' | 'god';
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
  fusionColorHex?: string;
  fusionStyleId?: string;
  fusionTitle?: string;
  fusionSecondaryElement?: ElementType;
  fusionUniqueSkills?: FusionUniqueSkill[];
  fusionChoreo?: FusionChoreoId;
  fusedFromNames?: [string, string];
}

export type FusionChoreoId =
  | 'double_helix'
  | 'eclipse_merge'
  | 'spiral_vortex'
  | 'sky_slam'
  | 'prism_bloom'
  | 'lightning_clash'
  | 'meteor_dive'
  | 'seraph_ascension'
  | 'abyssal_maelstrom'
  | 'chrono_mirror';

export interface FusionUniqueSkill {
  id: string;
  name: string;
  element: ElementType;
  power: number;
  ct: number;
  rangeMin: number;
  rangeMax: number;
  colorHex: string;
  summary: string;
  pattern: 'beam_volley' | 'meteor_rain' | 'dash_charge' | 'nova_ring' | 'rapid_burst' | 'slam_wave';
}

export interface PlacedStructure {
  id: string;
  pieceId: BuildPieceId;
  x: number;
  y: number;
  z: number;
  rotY: number;
  doorOpen?: boolean;
  buildProgress?: number;
  buildRequired?: number;
  colorHex?: string;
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
  bagWeight: number;
  maxBagWeight: number;
  isOverweight: boolean;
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
  buildDefaultColor?: string | null;
  paintMode?: boolean;
  paintTargetName?: string | null;
  demolishMode: boolean;
  demolishTargetName: string | null;
  demolishTargetScreen?: {
    xPct: number;
    yPct: number;
    pieceName: string;
    isBlueprint: boolean;
  } | null;
  currentIsland: IslandConfig;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYawDeg: number;
  gpsTarget?: { name: string; x: number; z: number; kind?: string } | null;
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
    | 'hearth'
    | 'doorway'
    | 'stranger_jail'
    | 'bed'
    | 'drawer'
    | 'kitchen_stove'
    | 'sofa'
    | 'boss_cave'
    | 'boss_cave_exit'
    | 'grotto_enter'
    | 'grotto_exit'
    | 'guide_npc'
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
  isTeleporting?: boolean;
  gameHourFloat: number;
  watchTimeFormatted: string;
  nightAmbushRisk: boolean;
  isTired: boolean;
  sleepingInBed: boolean;
  bedSleepProgress: number;
  bedSleepRemainingSec: number;
  isWakingIntro: boolean;
  nearbyPickupLabel: string | null;
  nearbyPickupKind: 'map' | 'stick' | 'flint' | 'friend_bag' | 'travel_ball' | 'supply_crate' | 'gold_pouch' | null;
  currentStage: 1 | 2 | 3 | 4;
  activeCraftJob?: ActiveCraftJob | null;
  activeCookJob?: ActiveCookJob | null;
  craftBenchWorkerUid?: string | null;
  workbenchOverlay?: {
    itemLabel: string;
    remainingSec: number;
    totalSec: number;
    workerName: string | null;
    x: number;
    y: number;
  } | null;
  unlockedIslands?: IslandId[];
  mountStaminaPct?: number;
  mountFlightTimer?: number;
  defeatedBossCaves?: string[];
  defeatedBossGuardians?: string[];
  snowZoneUnlocked?: boolean;
  fusionCinematic?: {
    active: boolean;
    phase: 'ground' | 'rise_orbit' | 'flash_merge' | 'descend_reveal';
    flashOpacity: number;
    parentAName: string;
    parentBName: string;
    resultName: string;
    resultLevel: number;
    resultStars: number;
    resultColor: string;
    accentColor?: string;
    impactColor?: string;
    styleTitle?: string;
    choreo?: FusionChoreoId;
    choreoLabel?: string;
    primaryElement?: ElementType;
    secondaryElement?: ElementType;
    newSkillNames?: string[];
  } | null;
  bossCinematic?: {
    active: boolean;
    bossName: string;
    skillName: string;
    element: ElementType;
    primaryHex: string;
    secondaryHex: string;
    coreHex: string;
    phase: 'charge' | 'launch' | 'impact';
    progress: number;
  } | null;
  nearbyBasePal?: {
    uid: string;
    name: string;
    speciesId: PalSpeciesId;
    level: number;
    workStatus: string;
    order?: 'workbench' | 'cook' | 'gather' | 'guard' | 'rest' | null;
    fusionColorHex?: string;
    fusionStyleId?: string;
    fusionSecondaryElement?: ElementType;
  } | null;
  bossCaveGateInfo?: {
    allowed: boolean;
    reason: string | null;
    maxPalLevel: number;
    partyCount: number;
    activeSquadMax: number;
  } | null;
  buildPreviewScreen?: {
    xPct: number;
    yPct: number;
    rotDeg: number;
    valid: boolean;
    pieceName: string;
    reason: string | null;
  } | null;
  nearbyBlueprintScreen?: {
    xPct: number;
    yPct: number;
    pieceName: string;
    progress: number;
    required: number;
  } | null;
  currentArea?: {
    id: string;
    name: string;
    kind: string;
    elements: ElementType[];
    levelRange: [number, number];
  };
  activeGuide?: {
    id: string;
    name: string;
    role: string;
    villageName?: string;
    personality?: 'friendly' | 'merchant' | 'stern' | 'scholar';
    isMerchant?: boolean;
    isHospitalityHost?: boolean;
    hospitalityMealName?: string;
    hospitalityServed?: boolean;
    step: 'greeting' | 'conversation' | 'offer' | 'agree' | 'declined' | 'completed';
    greetingLine: string;
    conversationLine: string;
    dialogue: string;
    nextGoal: string;
    currentOfferIndex: number;
    offers?: MerchantOffer[];
  } | null;
  breedingFarm?: BreedingFarmState | null;
  shockImmunitySec?: number;
}

export interface BreedingFarmState {
  structureId: string;
  parentAUid: string | null;
  parentBUid: string | null;
  cakeLoaded: boolean;
  startGameHour: number | null;
  requiredHours: number;
  progressPct: number;
  hoursRemaining: number;
  readyEggSpeciesId: PalSpeciesId | null;
  predictedOffspringId: PalSpeciesId | null;
  predictedOffspringName: string | null;
}

export type GuideConversationStep =
  | 'greeting'
  | 'conversation'
  | 'offer'
  | 'agree'
  | 'declined'
  | 'completed';

export interface MerchantOffer {
  id: string;
  productItem: keyof Inventory;
  productLabel: string;
  productQty: number;
  costItem: keyof Inventory;
  costLabel: string;
  costQty: number;
  goldPrice?: number;
  palSpeciesId?: PalSpeciesId;
  palLevel?: number;
  isRare?: boolean;
  isSnowPal?: boolean;
}

export const ITEM_GOLD_VALUE: Partial<Record<keyof Inventory, number>> = {
  sticks: 2,
  flint: 4,
  wood: 4,
  stone: 4,
  fiber: 3,
  berries: 3,
  apples: 5,
  mushrooms: 6,
  cookedFood: 14,
  breedingCake: 120,
  shockTonic: 85,
  guardianSeal: 160,
  firstAid: 35,
  coal: 14,
  sulfur: 18,
  gunpowder: 26,
  bombs: 42,
  fireBombs: 68,
  ingot: 28,
  aetherShard: 35,
  leather: 18,
  wool: 14,
  aquaticFluids: 24,
  flameOrgan: 26,
  lamballMutton: 10,
  chikipiPoultry: 9,
  smallPalSoul: 55,
  venomGland: 24,
  ancientCivParts: 85,
  preciousPelt: 90,
  preciousClaw: 80,
  spheresStandard: 22,
  spheresMega: 58,
  spheresGiga: 125,
  spheresUltra: 260,
  spheresDark: 340,
  spheresTravel: 95,
};

export const WEAPON_TRADE_VALUE: Record<WeaponId, number> = {
  club: 18,
  torch: 16,
  axe: 36,
  pickaxe: 36,
  spear: 62,
  bow: 120,
  fire_bow: 210,
  bomb: 105,
  fire_bomb: 180,
  shock_baton: 320,
  staff: 420,
  musket: 215,
  handgun: 380,
  assault_rifle: 760,
};

export const ITEM_WEIGHTS: Partial<Record<keyof Inventory, number>> = {
  gold: 0,
  wood: 2,
  stone: 3,
  fiber: 1,
  leather: 2,
  wool: 1,
  ingot: 5,
  coal: 2,
  sulfur: 2,
  aetherShard: 2,
  gunpowder: 2,
  bombs: 2,
  fireBombs: 2,
  sticks: 1,
  flint: 1,
  berries: 1,
  apples: 1,
  mushrooms: 1,
  cookedFood: 1,
  lamballMutton: 2,
  chikipiPoultry: 2,
  aquaticFluids: 1,
  flameOrgan: 2,
  ancientCivParts: 3,
  preciousPelt: 2,
  preciousClaw: 2,
  smallPalSoul: 1,
  venomGland: 1,
  spheresStandard: 1,
  spheresMega: 1,
  spheresGiga: 2,
  spheresUltra: 2,
  spheresDark: 2,
  spheresTravel: 1,
  eggsCommon: 4,
  eggsWind: 4,
  eggsRocky: 5,
  eggsFlame: 5,
  firstAid: 2,
};

export function getMaxBagWeight(playerLevel: number): number {
  if (playerLevel >= 20) {
    return 1200 + (playerLevel - 20) * 60;
  }
  return 120 + Math.max(0, playerLevel - 1) * 40;
}

export function computeBagWeight(inv: Inventory): number {
  let total = 0;
  for (const [key, val] of Object.entries(inv)) {
    const qty = Number(val) || 0;
    if (qty <= 0) continue;
    const unit = ITEM_WEIGHTS[key as keyof Inventory];
    total += qty * (unit !== undefined ? unit : 1);
  }
  return Math.round(total);
}
