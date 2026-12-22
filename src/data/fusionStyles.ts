import { ElementType, PalSpeciesId } from '../types/aether';

export type FusionStyleId =
  | 'solar_flare'
  | 'void_eclipse'
  | 'frost_prism'
  | 'storm_tempest'
  | 'emerald_bloom'
  | 'crimson_blitz'
  | 'astral_nova'
  | 'gilded_titan'
  | 'toxic_nebula'
  | 'glacier_volt'
  | 'chrono_vortex'
  | 'phantom_aurora'
  | 'obsidian_supernova'
  | 'celestial_seraph'
  | 'abyssal_kraken'
  | 'cyber_plasma';

export interface FusionStyleSpec {
  id: FusionStyleId;
  title: string;
  primaryHex: string;
  accentHex: string;
  impactHex: string;
  element: ElementType;
  powerBonusMult: number;
  orbCount: number;
  orbShape: 'octa' | 'cone' | 'box' | 'sphere' | 'torus';
  ringTiltX: number;
  ringTiltZ: number;
  orbitSpeed: number;
  animStyle: 'hover' | 'pulse' | 'spin' | 'jitter' | 'bounce' | 'lunge' | 'sway' | 'stomp' | 'wave' | 'stride';
  mountSkillName: string;
  mountPattern: 'beam_volley' | 'meteor_rain' | 'dash_charge' | 'nova_ring' | 'rapid_burst' | 'slam_wave';
  attackShape: 'plasma_dart' | 'ice_lance' | 'power_bomb' | 'aqua_burst_sphere' | 'seed_dart' | 'rock_shard' | 'orb';
  impactTag: string;
  summary: string;
}

export const FUSION_STYLES: Record<FusionStyleId, FusionStyleSpec> = {
  solar_flare: {
    id: 'solar_flare',
    title: 'Solar Flare',
    primaryHex: '#f97316',
    accentHex: '#fde047',
    impactHex: '#ff4d00',
    element: 'Fire',
    powerBonusMult: 1.22,
    orbCount: 4,
    orbShape: 'octa',
    ringTiltX: 0.45,
    ringTiltZ: 0.25,
    orbitSpeed: 2.3,
    animStyle: 'pulse',
    mountSkillName: 'Solar Flare Pillar',
    mountPattern: 'meteor_rain',
    attackShape: 'power_bomb',
    impactTag: 'FLARE!',
    summary: 'Orbiting sun crystals unleash blazing meteor impacts.',
  },
  void_eclipse: {
    id: 'void_eclipse',
    title: 'Void Eclipse',
    primaryHex: '#9333ea',
    accentHex: '#f472b6',
    impactHex: '#3b0764',
    element: 'Dark',
    powerBonusMult: 1.25,
    orbCount: 3,
    orbShape: 'torus',
    ringTiltX: 1.15,
    ringTiltZ: -0.35,
    orbitSpeed: 1.9,
    animStyle: 'hover',
    mountSkillName: 'Eclipse Rift Volley',
    mountPattern: 'beam_volley',
    attackShape: 'orb',
    impactTag: 'ECLIPSE!',
    summary: 'Hovering shadow rings tear through foes with dark rifts.',
  },
  frost_prism: {
    id: 'frost_prism',
    title: 'Frost Prism',
    primaryHex: '#38bdf8',
    accentHex: '#e0f2fe',
    impactHex: '#0284c7',
    element: 'Ice',
    powerBonusMult: 1.2,
    orbCount: 5,
    orbShape: 'cone',
    ringTiltX: 0.2,
    ringTiltZ: 0.72,
    orbitSpeed: 2.8,
    animStyle: 'spin',
    mountSkillName: 'Prism Shard Barrage',
    mountPattern: 'rapid_burst',
    attackShape: 'ice_lance',
    impactTag: 'SHATTER!',
    summary: 'Spinning ice prisms fire razor-fast freezing lances.',
  },
  storm_tempest: {
    id: 'storm_tempest',
    title: 'Storm Tempest',
    primaryHex: '#facc15',
    accentHex: '#38bdf8',
    impactHex: '#fef08a',
    element: 'Electric',
    powerBonusMult: 1.24,
    orbCount: 4,
    orbShape: 'cone',
    ringTiltX: 0.9,
    ringTiltZ: 0.9,
    orbitSpeed: 3.6,
    animStyle: 'jitter',
    mountSkillName: 'Tempest Arc Fan',
    mountPattern: 'beam_volley',
    attackShape: 'plasma_dart',
    impactTag: 'ZAP!',
    summary: 'Crackling thunder coils stun enemies with high-voltage arcs.',
  },
  emerald_bloom: {
    id: 'emerald_bloom',
    title: 'Emerald Bloom',
    primaryHex: '#10b981',
    accentHex: '#bef264',
    impactHex: '#059669',
    element: 'Grass',
    powerBonusMult: 1.18,
    orbCount: 6,
    orbShape: 'sphere',
    ringTiltX: 0.35,
    ringTiltZ: -0.25,
    orbitSpeed: 2.1,
    animStyle: 'bounce',
    mountSkillName: 'Lotus Blade Stream',
    mountPattern: 'rapid_burst',
    attackShape: 'seed_dart',
    impactTag: 'BLOOM!',
    summary: 'Swirling petal orbs launch rapid emerald razor bursts.',
  },
  crimson_blitz: {
    id: 'crimson_blitz',
    title: 'Crimson Blitz',
    primaryHex: '#ef4444',
    accentHex: '#fb7185',
    impactHex: '#991b1b',
    element: 'Fire',
    powerBonusMult: 1.26,
    orbCount: 2,
    orbShape: 'cone',
    ringTiltX: 1.35,
    ringTiltZ: 0.15,
    orbitSpeed: 3.9,
    animStyle: 'lunge',
    mountSkillName: 'Crimson Cross Dash',
    mountPattern: 'dash_charge',
    attackShape: 'plasma_dart',
    impactTag: 'BLITZ!',
    summary: 'Twin scarlet blade fins rocket forward in a fiery slash.',
  },
  astral_nova: {
    id: 'astral_nova',
    title: 'Astral Nova',
    primaryHex: '#6366f1',
    accentHex: '#c4b5fd',
    impactHex: '#38bdf8',
    element: 'Dragon',
    powerBonusMult: 1.28,
    orbCount: 5,
    orbShape: 'octa',
    ringTiltX: 0.72,
    ringTiltZ: -0.68,
    orbitSpeed: 2.4,
    animStyle: 'sway',
    mountSkillName: 'Astral Star Shower',
    mountPattern: 'meteor_rain',
    attackShape: 'power_bomb',
    impactTag: 'NOVA!',
    summary: 'Starlight octahedrons rain explosive cosmic comets.',
  },
  gilded_titan: {
    id: 'gilded_titan',
    title: 'Gilded Titan',
    primaryHex: '#f59e0b',
    accentHex: '#fef3c7',
    impactHex: '#b45309',
    element: 'Ground',
    powerBonusMult: 1.24,
    orbCount: 3,
    orbShape: 'box',
    ringTiltX: 0.25,
    ringTiltZ: 0.0,
    orbitSpeed: 1.45,
    animStyle: 'stomp',
    mountSkillName: 'Gilded Bastion Slam',
    mountPattern: 'slam_wave',
    attackShape: 'rock_shard',
    impactTag: 'TITAN!',
    summary: 'Orbiting gold shield plates reinforce crushing seismic hits.',
  },
  toxic_nebula: {
    id: 'toxic_nebula',
    title: 'Toxic Nebula',
    primaryHex: '#84cc16',
    accentHex: '#c084fc',
    impactHex: '#65a30d',
    element: 'Dark',
    powerBonusMult: 1.21,
    orbCount: 4,
    orbShape: 'sphere',
    ringTiltX: 0.65,
    ringTiltZ: 0.52,
    orbitSpeed: 2.6,
    animStyle: 'wave',
    mountSkillName: 'Venom Nebula Globes',
    mountPattern: 'meteor_rain',
    attackShape: 'aqua_burst_sphere',
    impactTag: 'VENOM!',
    summary: 'Bubbling plasma spheres splash toxic purple-lime bursts.',
  },
  glacier_volt: {
    id: 'glacier_volt',
    title: 'Glacier Volt',
    primaryHex: '#22d3ee',
    accentHex: '#fde047',
    impactHex: '#0ea5e9',
    element: 'Electric',
    powerBonusMult: 1.25,
    orbCount: 4,
    orbShape: 'octa',
    ringTiltX: 1.05,
    ringTiltZ: 0.4,
    orbitSpeed: 3.1,
    animStyle: 'stride',
    mountSkillName: 'Cryo-Volt Lance',
    mountPattern: 'rapid_burst',
    attackShape: 'ice_lance',
    impactTag: 'FLASH!',
    summary: 'Alternating frost and lightning darts pierce & shock targets.',
  },
  chrono_vortex: {
    id: 'chrono_vortex',
    title: 'Chrono Vortex',
    primaryHex: '#22d3ee',
    accentHex: '#a855f7',
    impactHex: '#6366f1',
    element: 'Dragon',
    powerBonusMult: 1.32,
    orbCount: 6,
    orbShape: 'torus',
    ringTiltX: 1.28,
    ringTiltZ: -0.58,
    orbitSpeed: 3.4,
    animStyle: 'spin',
    mountSkillName: 'Time-Rift Nova',
    mountPattern: 'nova_ring',
    attackShape: 'orb',
    impactTag: 'WARP!',
    summary: 'Spinning chrono rings bend space and unleash expanding warp waves.',
  },
  phantom_aurora: {
    id: 'phantom_aurora',
    title: 'Phantom Aurora',
    primaryHex: '#34d399',
    accentHex: '#f472b6',
    impactHex: '#10b981',
    element: 'Dark',
    powerBonusMult: 1.3,
    orbCount: 5,
    orbShape: 'octa',
    ringTiltX: 0.52,
    ringTiltZ: 0.88,
    orbitSpeed: 2.9,
    animStyle: 'hover',
    mountSkillName: 'Aurora Spectral Beam',
    mountPattern: 'beam_volley',
    attackShape: 'plasma_dart',
    impactTag: 'AURORA!',
    summary: 'Shimmering emerald-rose auroras slice foes with phantom energy beams.',
  },
  obsidian_supernova: {
    id: 'obsidian_supernova',
    title: 'Obsidian Supernova',
    primaryHex: '#fbbf24',
    accentHex: '#dc2626',
    impactHex: '#450a0a',
    element: 'Fire',
    powerBonusMult: 1.34,
    orbCount: 6,
    orbShape: 'octa',
    ringTiltX: 0.84,
    ringTiltZ: 0.32,
    orbitSpeed: 2.7,
    animStyle: 'stomp',
    mountSkillName: 'Obsidian Star Collapse',
    mountPattern: 'meteor_rain',
    attackShape: 'power_bomb',
    impactTag: 'SUPERNOVA!',
    summary: 'Molten golden shards collapse into massive apocalyptic meteor blasts.',
  },
  celestial_seraph: {
    id: 'celestial_seraph',
    title: 'Celestial Seraph',
    primaryHex: '#fef08a',
    accentHex: '#38bdf8',
    impactHex: '#ffffff',
    element: 'Electric',
    powerBonusMult: 1.32,
    orbCount: 6,
    orbShape: 'cone',
    ringTiltX: 0.18,
    ringTiltZ: -0.45,
    orbitSpeed: 3.1,
    animStyle: 'pulse',
    mountSkillName: 'Seraph Halo Barrage',
    mountPattern: 'rapid_burst',
    attackShape: 'ice_lance',
    impactTag: 'RADIANT!',
    summary: 'Radiant winged halos rain blinding sky-gold piercing lances.',
  },
  abyssal_kraken: {
    id: 'abyssal_kraken',
    title: 'Abyssal Kraken',
    primaryHex: '#06b6d4',
    accentHex: '#4f46e5',
    impactHex: '#0c4a6e',
    element: 'Water',
    powerBonusMult: 1.29,
    orbCount: 5,
    orbShape: 'sphere',
    ringTiltX: 0.95,
    ringTiltZ: -0.22,
    orbitSpeed: 2.1,
    animStyle: 'wave',
    mountSkillName: 'Maelstrom Tide Slam',
    mountPattern: 'slam_wave',
    attackShape: 'aqua_burst_sphere',
    impactTag: 'ABYSS!',
    summary: 'Deep-sea indigo orbs crash down with crushing tidal shockwaves.',
  },
  cyber_plasma: {
    id: 'cyber_plasma',
    title: 'Cyber Plasma',
    primaryHex: '#ec4899',
    accentHex: '#22d3ee',
    impactHex: '#9d174d',
    element: 'Dragon',
    powerBonusMult: 1.33,
    orbCount: 4,
    orbShape: 'box',
    ringTiltX: 1.12,
    ringTiltZ: 0.72,
    orbitSpeed: 4.2,
    animStyle: 'lunge',
    mountSkillName: 'Overdrive Rail Slash',
    mountPattern: 'dash_charge',
    attackShape: 'plasma_dart',
    impactTag: 'OVERDRIVE!',
    summary: 'Neon magenta-cyan plasma cores accelerate into supersonic dashes.',
  },
};

export const FUSION_STYLE_IDS: FusionStyleId[] = Object.keys(FUSION_STYLES) as FusionStyleId[];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Pick a unique fusion style for a newly fused Pal, avoiding styles already used in the player's party when possible. */
export function pickUniqueFusionStyle(
  speciesA: PalSpeciesId,
  speciesB: PalSpeciesId,
  usedStyleIds: Iterable<string>
): FusionStyleSpec {
  const used = new Set(usedStyleIds);
  const seed = hashString(`${speciesA}_${speciesB}_${Date.now() % 97}`);
  for (let i = 0; i < FUSION_STYLE_IDS.length; i++) {
    const id = FUSION_STYLE_IDS[(seed + i) % FUSION_STYLE_IDS.length];
    if (!used.has(id)) return FUSION_STYLES[id];
  }
  return FUSION_STYLES[FUSION_STYLE_IDS[seed % FUSION_STYLE_IDS.length]];
}

/** Deterministically resolve a FusionStyleSpec from an explicit id or a Pal's fusionColorHex + speciesId. */
export function resolveFusionStyle(
  fusionStyleId?: string,
  fusionColorHex?: string,
  speciesId?: string
): FusionStyleSpec | null {
  if (fusionStyleId && fusionStyleId in FUSION_STYLES) {
    return FUSION_STYLES[fusionStyleId as FusionStyleId];
  }
  if (!fusionColorHex) return null;
  const idx = hashString(`${fusionColorHex}_${speciesId ?? 'pal'}`) % FUSION_STYLE_IDS.length;
  return FUSION_STYLES[FUSION_STYLE_IDS[idx]];
}
