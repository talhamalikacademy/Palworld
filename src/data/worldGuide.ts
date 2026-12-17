import {
  ElementType,
  ISLANDS,
  IslandId,
  PAL_SPECIES,
  PalSpeciesId,
} from '../types/aether';
import { getIslandAtWorldPos } from '../engine/worldTerrain';

export interface WorldAreaGuide {
  id: string;
  shrineId?: string;
  name: string;
  kind: string;
  islandId: IslandId;
  x: number;
  z: number;
  radius: number;
  elements: ElementType[];
  palIds: PalSpeciesId[];
  levelRange: [number, number];
  resources: string[];
  bossLabel?: string;
  tip: string;
}

export const WORLD_AREA_GUIDES: WorldAreaGuide[] = [
  {
    id: 'ruins_plaza',
    shrineId: 'ruins_plaza',
    name: 'Starter Beach',
    kind: 'Beach',
    islandId: 'emerald_ruins',
    x: 14,
    z: 12,
    radius: 135,
    elements: ['Neutral', 'Grass', 'Water'],
    palIds: ['lamball', 'chikipi', 'cattiva', 'cremis', 'lifmunk', 'celaray', 'hoocrates'],
    levelRange: [1, 5],
    resources: ['Wood', 'Stone', 'Berries', 'Apples'],
    tip: 'Safe starting beach. Catch Lambie, Clucky, Pink Kitty, and Sky Ray here.',
  },
  {
    id: 'shrine_emerald_village',
    shrineId: 'shrine_emerald_village',
    name: 'Green Village',
    kind: 'Village',
    islandId: 'emerald_ruins',
    x: -120,
    z: -140,
    radius: 175,
    elements: ['Neutral', 'Grass', 'Fire'],
    palIds: ['lamball', 'cattiva', 'lifmunk', 'eikthyrdeer', 'foxparks', 'dinossom', 'mammorest'],
    levelRange: [3, 18],
    resources: ['Wood', 'Stone', 'Berries', 'Merchant Pip'],
    bossLabel: 'Alpha Forest Giant (Lv.18) north of village',
    tip: 'Friendly starting village with Elder Rowan & Merchant Pip.',
  },
  {
    id: 'shrine_gold_boss_mountain',
    shrineId: 'shrine_gold_boss_mountain',
    name: 'Gold Boss Peak',
    kind: 'Boss Mountain',
    islandId: 'emerald_ruins',
    x: 240,
    z: 95,
    radius: 155,
    elements: ['Fire', 'Dark', 'Electric'],
    palIds: ['vanwyrm', 'ragnahawk', 'beakon'],
    levelRange: [22, 37],
    resources: ['Coal', 'Sun Crystals', 'Palm Wood', 'Boss Chests'],
    bossLabel: 'Alpha Fire Wyvern (Lv.37) & Alpha Fire Hawk (Lv.35)',
    tip: 'Tall yellow boss mountain east of spawn! Bring a strong squad to fight flying Fire & Electric bosses at the summit.',
  },
  {
    id: 'shrine_western_waterfall',
    shrineId: 'shrine_western_waterfall',
    name: 'Waterfall Ranch',
    kind: 'Ranch & Lagoon',
    islandId: 'emerald_ruins',
    x: -248,
    z: 72,
    radius: 155,
    elements: ['Water', 'Neutral', 'Grass'],
    palIds: ['fuack', 'lamball', 'chikipi', 'cattiva', 'eikthyrdeer', 'celaray'],
    levelRange: [2, 10],
    resources: ['Wood', 'Crystals', 'Fish', 'Berries'],
    tip: 'West of Starter Beach! Great early place for Water pets like Duckie & Sky Ray.',
  },
  {
    id: 'shrine_slanted_spire',
    shrineId: 'shrine_slanted_spire',
    name: 'Spire Canyon',
    kind: 'Rock Canyon',
    islandId: 'emerald_ruins',
    x: -415,
    z: -162,
    radius: 165,
    elements: ['Fire', 'Ground', 'Electric', 'Neutral'],
    palIds: ['foxparks', 'fenglope', 'anubis', 'beakon'],
    levelRange: [8, 24],
    resources: ['Stone', 'Coal', 'Crystals'],
    tip: 'Leaning rock spire west of Green Village. Home to Fire Fox, Cloud Deer, Desert Wolf, and Storm Hawk.',
  },
  {
    id: 'shrine_west_mesa_isle',
    shrineId: 'shrine_west_mesa_isle',
    name: 'West Sand Isle',
    kind: 'Water Island',
    islandId: 'emerald_ruins',
    x: -790,
    z: -48,
    radius: 230,
    elements: ['Fire', 'Dark', 'Water', 'Electric'],
    palIds: ['vanwyrm', 'fuack', 'celaray', 'celaray_lux', 'croajiro'],
    levelRange: [14, 24],
    resources: ['Palm Wood', 'Stone', 'Chests'],
    tip: 'Sandstone island in the western sea with Fire Wyvern overhead and Water pets on the shore.',
  },
  {
    id: 'shrine_emerald_castle',
    shrineId: 'shrine_emerald_castle',
    name: 'Stone Fort',
    kind: 'Castle Fort',
    islandId: 'emerald_ruins',
    x: 360,
    z: -340,
    radius: 210,
    elements: ['Neutral', 'Electric', 'Grass', 'Fire'],
    palIds: ['melpaca', 'beakon', 'dinossom', 'eikthyrdeer', 'foxparks'],
    levelRange: [10, 22],
    resources: ['Stone', 'Coal', 'Castle Chest'],
    tip: 'Big stone fort northeast of spawn. Speak to Warden Lyra inside and check the tower chest.',
  },
  {
    id: 'shrine_redrock_mesa',
    shrineId: 'shrine_redrock_mesa',
    name: 'Red Coal Hill',
    kind: 'Mining Hill',
    islandId: 'emerald_ruins',
    x: 640,
    z: -620,
    radius: 220,
    elements: ['Fire', 'Ground', 'Electric'],
    palIds: ['foxparks', 'vanwyrm', 'anubis', 'beakon', 'mossanda_lux'],
    levelRange: [14, 26],
    resources: ['Coal', 'Sulfur', 'Stone'],
    tip: 'Best Coal & Sulfur mining hill on Green Haven! Watch for Fire & Electric Pals.',
  },
  {
    id: 'shrine_emerald_jade',
    shrineId: 'shrine_emerald_jade',
    name: 'Blue Lake',
    kind: 'Forest Lake',
    islandId: 'emerald_ruins',
    x: 620,
    z: 480,
    radius: 260,
    elements: ['Dragon', 'Grass', 'Water'],
    palIds: ['sky_dragon', 'tanzee', 'lifmunk', 'gumoss', 'herbil', 'clovee', 'gorirat', 'dinossom'],
    levelRange: [10, 26],
    resources: ['Bamboo Wood', 'Berries', 'Mushrooms'],
    tip: 'Bamboo lake southeast of spawn. Sky Dragon (Dragon) flies above the water!',
  },
  {
    id: 'shrine_oasis_sanctuary',
    shrineId: 'shrine_oasis_sanctuary',
    name: 'Green Oasis',
    kind: 'Oasis Village',
    islandId: 'emerald_ruins',
    x: 0,
    z: -565,
    radius: 230,
    elements: ['Grass', 'Electric', 'Neutral'],
    palIds: ['gorirat', 'mossanda_lux', 'grizzbolt', 'eikthyrdeer'],
    levelRange: [16, 32],
    resources: ['3 Merchants', 'Crystals', 'Apples'],
    tip: 'Safe oasis town north of Green Village with 3 merchants! Zap Panda & Thunder Bear live nearby.',
  },
  {
    id: 'shrine_emerald_vault',
    shrineId: 'shrine_emerald_vault',
    name: 'Giant Tree',
    kind: 'Boss Valley',
    islandId: 'emerald_ruins',
    x: 0,
    z: -1060,
    radius: 270,
    elements: ['Ground', 'Electric', 'Grass'],
    palIds: ['anubis', 'grizzbolt', 'mammorest'],
    levelRange: [22, 34],
    resources: ['Crystals', 'Boss Vault'],
    bossLabel: 'Desert Wolf Cave Boss (Lv.34)',
    tip: 'Far north of Green Haven! Defeat Desert Wolf in the cave (0, -1180) to help unlock Islands 2-4.',
  },
  {
    id: 'shrine_coral_resort',
    shrineId: 'shrine_coral_resort',
    name: 'Coral Harbor',
    kind: 'Beach Harbor',
    islandId: 'emerald_ruins',
    x: 1250,
    z: -750,
    radius: 280,
    elements: ['Water', 'Dragon', 'Electric', 'Fire'],
    palIds: ['jormuntide', 'fuack', 'celaray_lux', 'penking', 'penking_lux', 'ragnahawk', 'beakon'],
    levelRange: [18, 34],
    resources: ['Fish', 'Aquatic Fluids', 'Harbor Trader Kai'],
    bossLabel: 'Wild Sea Dragon (Lv.26-34)',
    tip: 'East beach resort town! Best spot on Green Haven to catch Sea Dragon (Water/Dragon) & King Penguin.',
  },
  {
    id: 'shrine_cascade_fortress',
    shrineId: 'shrine_cascade_fortress',
    name: 'Waterfall Camp',
    kind: 'Waterfall Fort',
    islandId: 'emerald_ruins',
    x: 1380,
    z: 980,
    radius: 280,
    elements: ['Water', 'Electric', 'Fire', 'Grass'],
    palIds: ['croajiro', 'celaray_lux', 'fenglope', 'beakon', 'vanwyrm', 'mossanda_lux'],
    levelRange: [18, 28],
    resources: ['Wood', 'Ingots', 'Carpenter Vance'],
    tip: 'Southeast cliffside timber fort! Good for Water, Electric, and Fire flyers.',
  },
  {
    id: 'shrine_goldenpine_peaks',
    shrineId: 'shrine_goldenpine_peaks',
    name: 'Pine Hills',
    kind: 'Mountain Village',
    islandId: 'emerald_ruins',
    x: -1320,
    z: -1080,
    radius: 290,
    elements: ['Ground', 'Grass', 'Neutral'],
    palIds: ['anubis', 'lifmunk', 'eikthyrdeer', 'dinossom'],
    levelRange: [12, 29],
    resources: ['Gold Pouches', 'Pine Wood', 'Stone'],
    tip: 'Northwest tall stone spires! Desert Wolf (Ground) patrols the ruins and Leafy roams the pines.',
  },
  {
    id: 'shrine_emerald_west',
    shrineId: 'shrine_emerald_west',
    name: 'Sakura Village',
    kind: 'Blossom Village',
    islandId: 'emerald_ruins',
    x: -980,
    z: -1550,
    radius: 290,
    elements: ['Dark', 'Fire', 'Electric', 'Water'],
    palIds: ['daedream', 'shadow_cat', 'gloopie', 'selyne', 'ragnahawk', 'beakon', 'nox'],
    levelRange: [15, 28],
    resources: ['Sakura Town', 'Peddler Mei', 'Chests'],
    tip: 'Pink blossom village in the far northwest! Look at night for Dark pets like Ink Squid, Gold Kitty, & Moon Lady.',
  },
  {
    id: 'shrine_emerald_southwest',
    shrineId: 'shrine_emerald_southwest',
    name: 'Pink Beach',
    kind: 'Coast Beach',
    islandId: 'emerald_ruins',
    x: -1480,
    z: -320,
    radius: 280,
    elements: ['Water', 'Electric', 'Dark', 'Grass'],
    palIds: ['fuack', 'pengullet', 'celaray', 'celaray_lux', 'croajiro', 'gloopie'],
    levelRange: [12, 24],
    resources: ['Wood', 'Stone', 'Chests'],
    tip: 'Western pink-sand beach! Easy place to catch Water and Electric pets.',
  },
  {
    id: 'area_forest_giant',
    name: 'Giant Forest',
    kind: 'Boss Woods',
    islandId: 'emerald_ruins',
    x: -620,
    z: 460,
    radius: 280,
    elements: ['Grass', 'Neutral', 'Dark'],
    palIds: ['mammorest', 'dinossom', 'lifmunk', 'tanzee', 'gorirat'],
    levelRange: [16, 32],
    resources: ['Wood', 'Berries', 'Boss Cave'],
    bossLabel: 'Forest Giant Cave Boss (Lv.32)',
    tip: 'Dense Grass woods! Enter the Forest Giant Boss Cave (-620, 460) to help unlock Islands 2-4.',
  },
  {
    id: 'shrine_crimson_canyon',
    shrineId: 'shrine_crimson_canyon',
    name: 'Red Canyon',
    kind: 'Dark & Fire Canyon',
    islandId: 'emerald_ruins',
    x: -1650,
    z: 880,
    radius: 310,
    elements: ['Dark', 'Fire', 'Grass'],
    palIds: ['vanwyrm', 'depresso', 'hoocrates', 'nox', 'croajiro_noct', 'eye_of_cthulhu', 'selyne'],
    levelRange: [16, 32],
    resources: ['Coal', 'Sulfur', 'Bandit Loot'],
    tip: 'Southwest red canyon! Best spot on Green Haven for Dark pets (Sleepy Imp, Night Owl, Night Fox, Giant Eye) & Fire Wyvern.',
  },
  {
    id: 'shrine_frostcrown',
    shrineId: 'shrine_frostcrown',
    name: 'Frost Peak',
    kind: 'Ice Island',
    islandId: 'frostcrown',
    x: 600,
    z: -7800,
    radius: 850,
    elements: ['Ice', 'Water', 'Dragon', 'Electric'],
    palIds: ['pengullet', 'pengullet_lux', 'jolthog_cryst', 'mau_cryst', 'lapure', 'sibelyx', 'kingpaca_cryst', 'jormuntide', 'sky_dragon'],
    levelRange: [24, 50],
    resources: ['Ice Crystals', 'Snow Ore'],
    bossLabel: 'Gold Lady Cave Boss (Lv.48)',
    tip: 'Island 2 (North)! Main home for all Ice pets (Snow Lady, Ice Hog, Ice Kitty, Ice Alpaca). Bring a torch or warm armor!',
  },
  {
    id: 'shrine_frost_citadel',
    shrineId: 'shrine_frost_citadel',
    name: 'Ice Fort',
    kind: 'Ice Village',
    islandId: 'frostcrown',
    x: 920,
    z: -8080,
    radius: 420,
    elements: ['Ice', 'Electric', 'Dark'],
    palIds: ['kingpaca_cryst', 'sibelyx_primo', 'beakon', 'selyne'],
    levelRange: [30, 50],
    resources: ['Outfitter Freya', 'Wool & Ultra Orbs'],
    tip: 'Snowy village fort on Frost Peak with Outfitter Freya and Ice Fort Camp nearby.',
  },
  {
    id: 'shrine_cinderpeak',
    shrineId: 'shrine_cinderpeak',
    name: 'Fire Mountain',
    kind: 'Fire Volcano Island',
    islandId: 'cinderpeak',
    x: -7600,
    z: 6200,
    radius: 850,
    elements: ['Fire', 'Dragon', 'Dark'],
    palIds: ['foxparks', 'rooby', 'flambelle', 'red_slime', 'fuack_ignis', 'tanzee_ignis', 'vanwyrm', 'ragnahawk', 'blazamut', 'jormuntide_ignis'],
    levelRange: [28, 55],
    resources: ['Coal', 'Sulfur', 'Flame Organs'],
    bossLabel: 'Fire Duck Cave Boss (Lv.42) & Wild Fire Dragon (Lv.38-46)',
    tip: 'Island 3 (Southwest)! Home of high-level Fire & Dragon pets (Lava Lion, Fire Dragon, Fire Hawk, Fire Monkey).',
  },
  {
    id: 'shrine_cinder_keep',
    shrineId: 'shrine_cinder_keep',
    name: 'Lava Keep',
    kind: 'Volcano Fort',
    islandId: 'cinderpeak',
    x: -7950,
    z: 6460,
    radius: 420,
    elements: ['Fire', 'Dragon'],
    palIds: ['blazamut', 'jormuntide_ignis', 'ragnahawk', 'vanwyrm'],
    levelRange: [32, 55],
    resources: ['Volcano Chests', 'Sulfur'],
    tip: 'Volcano fortress on Fire Mountain. High danger — bring Water & Ground pets!',
  },
  {
    id: 'shrine_sunspire_desert',
    shrineId: 'shrine_sunspire_desert',
    name: 'Desert Oasis',
    kind: 'Desert Island',
    islandId: 'sunspire_desert',
    x: 8200,
    z: -2200,
    radius: 820,
    elements: ['Ground', 'Fire', 'Dragon', 'Dark'],
    palIds: ['pupperai', 'mau', 'rushoar', 'anubis', 'fenglope', 'knocklem', 'kingpaca', 'vanwyrm', 'sky_dragon'],
    levelRange: [20, 48],
    resources: ['Desert Ore', 'Crystals'],
    bossLabel: 'Sky Dragon Cave Boss (Lv.44)',
    tip: 'Island 4 (East)! Main home for Ground pets (Sand Pup, Desert Wolf, Iron Knight, Wild Boar) and Sky Dragon.',
  },
  {
    id: 'shrine_sunspire_town',
    shrineId: 'shrine_sunspire_town',
    name: 'Sand Bazaar',
    kind: 'Desert Village',
    islandId: 'sunspire_desert',
    x: 8520,
    z: -2420,
    radius: 380,
    elements: ['Ground', 'Neutral'],
    palIds: ['pupperai', 'rushoar', 'kingpaca'],
    levelRange: [20, 36],
    resources: ['Scholar Tariq', 'Ultra Orbs & Ingots'],
    tip: 'Friendly desert market village! Talk to Scholar Tariq for Ultra Orbs and Ingots.',
  },
  {
    id: 'shrine_sunspire_fortress',
    shrineId: 'shrine_sunspire_fortress',
    name: 'Dune Keep',
    kind: 'Desert Fort',
    islandId: 'sunspire_desert',
    x: 7880,
    z: -1960,
    radius: 380,
    elements: ['Ground', 'Fire', 'Dark'],
    palIds: ['anubis', 'knocklem', 'vanwyrm', 'mau'],
    levelRange: [24, 42],
    resources: ['Gold Stashes', 'Boss Cave'],
    tip: 'Desert stone keep guarded by raiders, Desert Wolf, and Iron Knight.',
  },
];

export function getAreaGuideAtPos(x: number, z: number): WorldAreaGuide {
  let bestInside: WorldAreaGuide | null = null;
  let bestInsideRatio = Infinity;

  for (const area of WORLD_AREA_GUIDES) {
    const d = Math.hypot(x - area.x, z - area.z);
    if (d <= area.radius) {
      const ratio = d / Math.max(1, area.radius);
      if (ratio < bestInsideRatio) {
        bestInsideRatio = ratio;
        bestInside = area;
      }
    }
  }
  if (bestInside) return bestInside;

  const isl = getIslandAtWorldPos(x, z);
  const sameIsland = WORLD_AREA_GUIDES.filter((a) => a.islandId === isl.id);
  const pool = sameIsland.length > 0 ? sameIsland : WORLD_AREA_GUIDES;

  let nearest = pool[0];
  let nearestD = Infinity;
  for (const area of pool) {
    const d = Math.hypot(x - area.x, z - area.z);
    if (d < nearestD) {
      nearestD = d;
      nearest = area;
    }
  }
  return nearest;
}

export function getAreasForElement(element: ElementType): WorldAreaGuide[] {
  return WORLD_AREA_GUIDES.filter(
    (area) =>
      area.elements.includes(element) ||
      area.palIds.some(
        (pid) =>
          PAL_SPECIES[pid]?.element === element ||
          PAL_SPECIES[pid]?.secondaryElement === element
      )
  );
}

export function getAreasForSpecies(speciesId: PalSpeciesId): WorldAreaGuide[] {
  const direct = WORLD_AREA_GUIDES.filter((area) => area.palIds.includes(speciesId));
  if (direct.length > 0) return direct;
  const spec = PAL_SPECIES[speciesId];
  if (!spec) return [];
  const habitatMatches = WORLD_AREA_GUIDES.filter((area) =>
    spec.habitats.includes(area.islandId)
  );
  if (habitatMatches.length > 0) return habitatMatches;
  const islSet = new Set(ISLANDS.map((i) => i.id));
  return WORLD_AREA_GUIDES.filter((a) => islSet.has(a.islandId)).slice(0, 4);
}
