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
  QualityLevel,
  WeaponId,
} from '../types/aether';
import { EXPLORE_CELL_SIZE } from '../engine/worldTerrain';

const SAVE_KEY = 'palworld_1_0_save_v5';

export const DEFAULT_PLAYER_APPEARANCE: PlayerAppearance = {
  name: 'Sky Explorer',
  presetId: 'ranger',
  skinTone: '#fde2c4',
  outfitColor: '#16a34a',
  hairStyle: 'ponytail',
  hairColor: '#e11d48',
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
  incubatingEggs: Record<string, IncubatorState>;
  discoveredShrines: string[];
  openedJails: string[];
  openedChests: string[];
  collectedEggs: string[];
  exploredCells: string[];
  unlockedTech: string[];
  paldeckCaught: Record<PalSpeciesId, number>;
  paldeckAlphaSeen: Record<PalSpeciesId, boolean>;
  deathBeacon: (DeathBeaconInfo & { bag: Partial<Inventory> }) | null;
  quality: QualityLevel;
}

export function createStarterSaveState(customAppearance?: PlayerAppearance): SavedGameState {
  return {
    version: 7,
    appearance: customAppearance ? { ...customAppearance } : { ...DEFAULT_PLAYER_APPEARANCE },
    playerLevel: 1,
    playerXp: 0,
    statPoints: 1,
    techPoints: 2,
    playerStats: {
      hpBonus: 0,
      staminaBonus: 0,
      attackBonus: 0,
      workBonus: 0,
    },
    playerHunger: 100,
    playerPos: { x: 0, y: 1.9, z: 54, yaw: 0 },
    inventory: {
      wood: 14,
      stone: 10,
      fiber: 8,
      coal: 2,
      sulfur: 1,
      gunpowder: 0,
      aetherShard: 4,
      ingot: 0,
      berries: 6,
      apples: 3,
      mushrooms: 2,
      cookedFood: 1,
      leather: 0,
      wool: 0,
      aquaticFluids: 0,
      lamballMutton: 0,
      chikipiPoultry: 0,
      ancientCivParts: 0,
      preciousPelt: 0,
      preciousClaw: 0,
      eggsCommon: 1,
      eggsWind: 0,
      eggsRocky: 0,
      eggsFlame: 0,
      spheresStandard: 0,
      spheresMega: 0,
      spheresGiga: 0,
      spheresUltra: 0,
    },
    ownedWeapons: ['club', 'torch'],
    ownedGear: [],
    equippedWeapon: 'club',
    pals: [],
    activePartyIndex: 0,
    structures: [],
    incubatingEggs: {},
    discoveredShrines: [],
    openedJails: [],
    openedChests: [],
    collectedEggs: [],
    exploredCells: (() => {
      const cells: string[] = [];
      const cx0 = Math.floor(-4 / EXPLORE_CELL_SIZE);
      const cz0 = Math.floor(22 / EXPLORE_CELL_SIZE);
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx * dx + dz * dz <= 2) {
            cells.push(`${cx0 + dx},${cz0 + dz}`);
          }
        }
      }
      return cells;
    })(),
    unlockedTech: ['tech_feed_box'],
    paldeckCaught: createEmptyPaldeckCaught(),
    paldeckAlphaSeen: createEmptyPaldeckAlphaSeen(),
    deathBeacon: null,
    quality: 'high',
  };
}

const BACKUP_KEY = 'palworld_1_0_save_v5_backup';
const SAVED_AT_KEY = 'palworld_1_0_saved_at_v5';

export function parseSavedStateRaw(raw: string | null): SavedGameState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SavedGameState>;
    if (!parsed || typeof parsed.version !== 'number') return null;
    const base = createStarterSaveState();
    return {
      ...base,
      ...parsed,
      playerHunger: typeof parsed.playerHunger === 'number' ? parsed.playerHunger : 100,
      inventory: { ...base.inventory, ...(parsed.inventory || {}) },
      incubatingEggs: parsed.incubatingEggs && typeof parsed.incubatingEggs === 'object' ? parsed.incubatingEggs : {},
      ownedGear: Array.isArray(parsed.ownedGear) ? parsed.ownedGear : [],
      ownedWeapons: Array.isArray(parsed.ownedWeapons)
        ? parsed.ownedWeapons.includes('torch')
          ? parsed.ownedWeapons
          : [...parsed.ownedWeapons, 'torch']
        : base.ownedWeapons,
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
      return (
        parsed.playerLevel > 1 ||
        parsed.playerXp > 0 ||
        parsed.pals.length > 0 ||
        parsed.structures.length > 0 ||
        parsed.discoveredShrines.length > 0 ||
        parsed.unlockedTech.some((t) => t !== 'tech_feed_box') ||
        parsed.ownedWeapons.length > 1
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
