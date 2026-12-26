import {
  CraftGearId,
  DeathBeaconInfo,
  IncubatorState,
  Inventory,
  PAL_SPECIES,
  PalInstance,
  PalSpeciesId,
  PassiveSkill,
  PlacedStructure,
  PlayerAppearance,
  PlayerPosture,
  QualityLevel,
  SURVIVOR_FRIENDS,
  SurvivorProfileId,
  WeaponId,
  getMaxPartySize,
} from '../types/aether';
import { EXPLORE_CELL_SIZE } from '../engine/worldTerrain';

const SAVE_KEY = 'wildbound_survival_save_v1';
const DEVICE_ID_KEY = 'wildbound_device_id_v1';

export function getOrCreateDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing && existing.length >= 6) return existing;
    const generated = `wb-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36).slice(-4)}`;
    window.localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return 'wb-local-device';
  }
}

export const DEFAULT_PLAYER_APPEARANCE: PlayerAppearance = {
  name: 'Kael',
  presetId: 'ranger',
  skinTone: '#e8b995',
  outfitColor: '#1b5e54',
  hairStyle: 'spiky',
  hairColor: '#3a2b22',
  eyeColor: '#2563eb',
};

const PASSIVE_POOL: PassiveSkill[] = [
  { name: 'Brave Spirit', desc: '+18% Attack Power', tier: 'gold' },
  { name: 'Swift Step', desc: '+15% Move Speed', tier: 'gold' },
  { name: 'Hard Worker', desc: '+22% Camp Work Speed', tier: 'gold' },
  { name: 'Nimble', desc: '+10% Move Speed', tier: 'positive' },
  { name: 'Tough Hide', desc: '+12% Max Health', tier: 'positive' },
  { name: 'Crafty Hands', desc: '+15% Camp Work Speed', tier: 'positive' },
  { name: 'Big Appetite', desc: 'Hungers slightly faster', tier: 'negative' },
];

export function rollPassiveTraits(count = 2, goldOnly = false): PassiveSkill[] {
  const out: PassiveSkill[] = [];
  const copy = goldOnly ? PASSIVE_POOL.filter((p) => p.tier === 'gold') : [...PASSIVE_POOL];
  for (let i = 0; i < count && copy.length > 0; i++) {
    const idx = Math.floor(Math.random() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

export const COWARD_PASSIVE: PassiveSkill = {
  name: 'Coward',
  desc: 'Attack -10%',
  tier: 'negative',
};

export function rollPalPassives(_speciesId: PalSpeciesId, count = 2, goldOnly = false): PassiveSkill[] {
  return rollPassiveTraits(count, goldOnly);
}

export function createEmptyPaldeckCaught(): Record<PalSpeciesId, number> {
  const out = {} as Record<PalSpeciesId, number>;
  for (const id of Object.keys(PAL_SPECIES) as PalSpeciesId[]) {
    out[id] = 0;
  }
  return out;
}

export function createEmptyPaldeckAlphaSeen(): Record<PalSpeciesId, boolean> {
  const out = {} as Record<PalSpeciesId, boolean>;
  for (const id of Object.keys(PAL_SPECIES) as PalSpeciesId[]) {
    out[id] = false;
  }
  return out;
}

export interface SavedGameState {
  version: number;
  deviceId: string;
  worldSeed: number;
  survivorId: SurvivorProfileId;
  hasMap: boolean;
  isLegInjured: boolean;
  campFireLit: boolean;
  rescuedFriends: SurvivorProfileId[];
  collectedPickups: string[];
  gameHourFloat: number;
  isTired: boolean;
  sleptLastNight: boolean;
  posture: PlayerPosture;
  appearance: PlayerAppearance;
  playerLevel: number;
  playerXp: number;
  statPoints: number;
  techPoints: number;
  playerStats: {
    hpBonus: number;
    staminaBonus: number;
    attackBonus: number;
    workBonus: number;
  };
  playerHunger: number;
  playerPos: { x: number; y: number; z: number; yaw: number };
  inventory: Inventory;
  ownedWeapons: WeaponId[];
  ownedGear: CraftGearId[];
  equippedWeapon: WeaponId;
  pals: PalInstance[];
  activePartyIndex: number;
  structures: PlacedStructure[];
  chestInventories?: Record<string, Partial<Inventory>>;
  incubatingEggs: Record<string, IncubatorState>;
  discoveredShrines: string[];
  openedJails: string[];
  openedChests: string[];
  collectedEggs: string[];
  defeatedBossCaves?: string[];
  defeatedBossGuardians?: string[];
  exploredCells: string[];
  unlockedTech: string[];
  paldeckCaught: Record<PalSpeciesId, number>;
  paldeckAlphaSeen: Record<PalSpeciesId, boolean>;
  deathBeacon: (DeathBeaconInfo & { bag: Partial<Inventory> }) | null;
  quality: QualityLevel;
}

export function createStarterSaveState(customAppearance?: PlayerAppearance): SavedGameState {
  const pickedFriend = SURVIVOR_FRIENDS[Math.floor(Math.random() * SURVIVOR_FRIENDS.length)];
  const startHour = 15.05 + Math.random() * 0.85; // Randomly wakes up between 3:03 PM and 3:54 PM
  const jitterX = (Math.random() - 0.5) * 4.5;
  const jitterZ = (Math.random() - 0.5) * 3.5;

  const chosenAppearance: PlayerAppearance = customAppearance
    ? { ...customAppearance }
    : { ...DEFAULT_PLAYER_APPEARANCE, name: pickedFriend.name };

  return {
    version: 8,
    deviceId: getOrCreateDeviceId(),
    worldSeed: Math.floor(100000 + Math.random() * 899999),
    survivorId: pickedFriend.id,
    hasMap: false,
    isLegInjured: false,
    campFireLit: false,
    rescuedFriends: [],
    collectedPickups: [],
    gameHourFloat: startHour,
    isTired: false,
    sleptLastNight: true,
    posture: 'stand',
    appearance: chosenAppearance,
    playerLevel: 1,
    playerXp: 0,
    statPoints: 0,
    techPoints: 0,
    playerStats: {
      hpBonus: 0,
      staminaBonus: 0,
      attackBonus: 0,
      workBonus: 0,
    },
    playerHunger: 64,
    playerPos: { x: -8 + jitterX, y: 2.2, z: 52 + jitterZ, yaw: 0.25 },
    inventory: {
      gold: 60,
      sticks: 0,
      flint: 0,
      firstAid: 0,
      wood: 0,
      stone: 0,
      fiber: 0,
      coal: 0,
      sulfur: 0,
      gunpowder: 0,
      bombs: 0,
      fireBombs: 0,
      aetherShard: 0,
      ingot: 0,
      berries: 0,
      apples: 0,
      mushrooms: 0,
      cookedFood: 0,
      breedingCake: 0,
      shockTonic: 0,
      guardianSeal: 0,
      leather: 0,
      wool: 0,
      aquaticFluids: 0,
      flameOrgan: 0,
      lamballMutton: 0,
      chikipiPoultry: 0,
      ancientCivParts: 0,
      preciousPelt: 0,
      preciousClaw: 0,
      smallPalSoul: 0,
      venomGland: 0,
      eggsCommon: 0,
      eggsWind: 0,
      eggsRocky: 0,
      eggsFlame: 0,
      spheresStandard: 0,
      spheresMega: 0,
      spheresGiga: 0,
      spheresUltra: 0,
      spheresDark: 0,
      spheresTravel: 0,
    },
    ownedWeapons: ['club'],
    ownedGear: [],
    equippedWeapon: 'club',
    pals: [],
    activePartyIndex: 0,
    structures: [],
    chestInventories: {},
    incubatingEggs: {},
    discoveredShrines: [],
    openedJails: [],
    openedChests: [],
    collectedEggs: [],
    exploredCells: (() => {
      const cells: string[] = [];
      const cx0 = Math.floor(-8 / EXPLORE_CELL_SIZE);
      const cz0 = Math.floor(52 / EXPLORE_CELL_SIZE);
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx * dx + dz * dz <= 2) {
            cells.push(`${cx0 + dx},${cz0 + dz}`);
          }
        }
      }
      return cells;
    })(),
    unlockedTech: [],
    paldeckCaught: createEmptyPaldeckCaught(),
    paldeckAlphaSeen: createEmptyPaldeckAlphaSeen(),
    deathBeacon: null,
    quality: 'high',
  };
}

const BACKUP_KEY = 'wildbound_survival_save_v1_backup';
const SAVED_AT_KEY = 'wildbound_survival_saved_at_v1';

export function parseSavedStateRaw(raw: string | null): SavedGameState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SavedGameState>;
    if (!parsed || typeof parsed.version !== 'number') return null;
    const base = createStarterSaveState();
    return {
      ...base,
      ...parsed,
      deviceId: typeof parsed.deviceId === 'string' && parsed.deviceId ? parsed.deviceId : getOrCreateDeviceId(),
      worldSeed: typeof parsed.worldSeed === 'number' ? parsed.worldSeed : base.worldSeed,
      survivorId: parsed.survivorId || base.survivorId,
      hasMap: Boolean(parsed.hasMap),
      isLegInjured: false,
      campFireLit: Boolean(parsed.campFireLit),
      rescuedFriends: Array.isArray(parsed.rescuedFriends) ? parsed.rescuedFriends : [],
      collectedPickups: Array.isArray(parsed.collectedPickups) ? parsed.collectedPickups : [],
      gameHourFloat: typeof parsed.gameHourFloat === 'number' ? parsed.gameHourFloat : base.gameHourFloat,
      isTired: Boolean(parsed.isTired),
      sleptLastNight: typeof parsed.sleptLastNight === 'boolean' ? parsed.sleptLastNight : true,
      posture: parsed.posture === 'sit' || parsed.posture === 'sleep' ? parsed.posture : 'stand',
      playerHunger: typeof parsed.playerHunger === 'number' ? parsed.playerHunger : 68,
      inventory: { ...base.inventory, ...(parsed.inventory || {}) },
      chestInventories:
        parsed.chestInventories && typeof parsed.chestInventories === 'object'
          ? parsed.chestInventories
          : {},
      incubatingEggs: parsed.incubatingEggs && typeof parsed.incubatingEggs === 'object' ? parsed.incubatingEggs : {},
      ownedGear: Array.isArray(parsed.ownedGear) ? parsed.ownedGear : [],
      ownedWeapons:
        Array.isArray(parsed.ownedWeapons) && parsed.ownedWeapons.length > 0
          ? parsed.ownedWeapons
          : ['club'],
      openedJails: Array.isArray(parsed.openedJails) ? parsed.openedJails : [],
      openedChests: Array.isArray(parsed.openedChests) ? parsed.openedChests : [],
      collectedEggs: Array.isArray(parsed.collectedEggs) ? parsed.collectedEggs : [],
      exploredCells:
        Array.isArray(parsed.exploredCells) && parsed.exploredCells.length > 0
          ? parsed.exploredCells
          : base.exploredCells,
      appearance: { ...DEFAULT_PLAYER_APPEARANCE, ...(parsed.appearance || {}) },
      paldeckCaught: { ...createEmptyPaldeckCaught(), ...(parsed.paldeckCaught || {}) },
      paldeckAlphaSeen: { ...createEmptyPaldeckAlphaSeen(), ...(parsed.paldeckAlphaSeen || {}) },
      pals: (() => {
        const list = Array.isArray(parsed.pals) ? parsed.pals.map((p) => ({ ...p })) : [];
        const maxParty = getMaxPartySize(
          typeof parsed.playerLevel === 'number' ? parsed.playerLevel : base.playerLevel
        );
        const partyPals = list.filter((p) => p.slot === 'party');
        if (partyPals.length > maxParty) {
          const sortedLow = [...partyPals].sort((a, b) => a.level - b.level);
          const toBox = sortedLow.slice(0, partyPals.length - maxParty);
          const boxIds = new Set(toBox.map((p) => p.uid));
          for (const p of list) {
            if (boxIds.has(p.uid)) p.slot = 'box';
          }
        }
        return list;
      })(),
    };
  } catch {
    return null;
  }
}

export const SaveSystem = {
  hasSave(): boolean {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY) || window.localStorage.getItem(BACKUP_KEY);
      const parsed = parseSavedStateRaw(raw);
      if (!parsed) return false;
      const movedAway = Math.hypot((parsed.playerPos?.x ?? -8) + 8, (parsed.playerPos?.z ?? 52) - 52) > 7.5;
      const inv = parsed.inventory;
      const hasGathered =
        (inv?.wood ?? 0) > 0 ||
        (inv?.stone ?? 0) > 0 ||
        (inv?.berries ?? 0) > 0 ||
        (inv?.apples ?? 0) > 0 ||
        (inv?.mushrooms ?? 0) > 0 ||
        (inv?.fiber ?? 0) > 0 ||
        (inv?.sticks ?? 0) > 0 ||
        (inv?.flint ?? 0) > 0 ||
        (inv?.firstAid ?? 0) > 0 ||
        (inv?.aetherShard ?? 0) > 0 ||
        (inv?.spheresTravel ?? 0) > 0 ||
        (inv?.spheresDark ?? 0) > 0 ||
        (inv?.spheresStandard ?? 0) > 0;
      return (
        parsed.campFireLit ||
        parsed.collectedPickups.length > 0 ||
        parsed.exploredCells.length > 9 ||
        movedAway ||
        hasGathered ||
        parsed.playerLevel > 1 ||
        parsed.playerXp > 0 ||
        parsed.pals.length > 0 ||
        parsed.structures.length > 0 ||
        parsed.discoveredShrines.length > 0 ||
        parsed.ownedWeapons.some((w) => w !== 'club') ||
        parsed.rescuedFriends.length > 0 ||
        parsed.openedJails.length > 0 ||
        parsed.openedChests.length > 0
      );
    } catch {
      return false;
    }
  },

  getLastSavedAt(): number | null {
    try {
      const raw = window.localStorage.getItem(SAVED_AT_KEY);
      if (!raw) return null;
      const n = Number(raw);
      return Number.isFinite(n) && n > 0 ? n : null;
    } catch {
      return null;
    }
  },

  load(): SavedGameState | null {
    try {
      const primary = parseSavedStateRaw(window.localStorage.getItem(SAVE_KEY));
      if (primary) return primary;
      return parseSavedStateRaw(window.localStorage.getItem(BACKUP_KEY));
    } catch {
      return null;
    }
  },

  save(state: SavedGameState): { ok: boolean; savedAt: number } {
    const savedAt = Date.now();
    try {
      const serialized = JSON.stringify(state);
      const prevPrimary = window.localStorage.getItem(SAVE_KEY);
      if (prevPrimary && prevPrimary.length > 20) {
        try {
          window.localStorage.setItem(BACKUP_KEY, prevPrimary);
        } catch {
          // Quota tight: prioritize writing primary below
        }
      }
      window.localStorage.setItem(SAVE_KEY, serialized);
      try {
        window.localStorage.setItem(SAVED_AT_KEY, String(savedAt));
      } catch {
        // Ignore timestamp key quota error
      }
      return { ok: true, savedAt };
    } catch {
      try {
        window.localStorage.removeItem(BACKUP_KEY);
        window.localStorage.setItem(SAVE_KEY, JSON.stringify(state));
        return { ok: true, savedAt };
      } catch {
        return { ok: false, savedAt };
      }
    }
  },

  clear() {
    try {
      window.localStorage.removeItem(SAVE_KEY);
      window.localStorage.removeItem(BACKUP_KEY);
      window.localStorage.removeItem(SAVED_AT_KEY);
    } catch {
      // Ignore storage errors
    }
  },
};
