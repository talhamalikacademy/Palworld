import { ElementType, PAL_SPECIES, PalInstance, PalSpeciesId } from '../types/aether';
import { resolveFusionStyle } from './fusionStyles';

export interface MountMovementProfile {
  runSpeed: number;
  sprintSpeed: number;
  jumpVel: number;
  jumpCount: number;
  staminaDrainMult: number;
  weightLabel: string;
}

export type MountSkillPattern =
  | 'slam_wave'
  | 'meteor_rain'
  | 'beam_volley'
  | 'dash_charge'
  | 'nova_ring'
  | 'rapid_burst';

export interface MountSkillSpec {
  id: string;
  name: string;
  element: ElementType;
  power: number;
  cooldownSec: number;
  pattern: MountSkillPattern;
  colorHex: string;
  summary: string;
}

const SPECIES_MOUNT_SKILLS: Partial<Record<PalSpeciesId, MountSkillSpec[]>> = {
  gorirat: [
    {
      id: 'gorirat_smash',
      name: 'Gorilla Ground Smash',
      element: 'Ground',
      power: 95,
      cooldownSec: 1.5,
      pattern: 'slam_wave',
      colorHex: '#f59e0b',
      summary: 'Slams both fists into the earth to unleash shockwave rings.',
    },
    {
      id: 'gorirat_boulder',
      name: 'Titan Boulder Toss',
      element: 'Ground',
      power: 120,
      cooldownSec: 2.1,
      pattern: 'meteor_rain',
      colorHex: '#d97706',
      summary: 'Hurls three heavy boulders that shatter on impact.',
    },
    {
      id: 'gorirat_rage',
      name: 'Primal Rage Burst',
      element: 'Neutral',
      power: 135,
      cooldownSec: 2.8,
      pattern: 'nova_ring',
      colorHex: '#fb7185',
      summary: 'Roars with primal energy, knocking back every nearby foe.',
    },
  ],
  mammorest: [
    {
      id: 'mammo_quake',
      name: 'Earthquake Stomp',
      element: 'Ground',
      power: 145,
      cooldownSec: 1.9,
      pattern: 'slam_wave',
      colorHex: '#facc15',
      summary: 'Rears up and slams front legs to trigger massive tremors.',
    },
    {
      id: 'mammo_crag',
      name: 'Canyon Rock Barrage',
      element: 'Ground',
      power: 125,
      cooldownSec: 2.2,
      pattern: 'meteor_rain',
      colorHex: '#a3e635',
      summary: 'Launches giant mossy boulders in a forward arc.',
    },
    {
      id: 'mammo_gaia',
      name: 'Gaia Stampede',
      element: 'Grass',
      power: 115,
      cooldownSec: 2.6,
      pattern: 'dash_charge',
      colorHex: '#4ade80',
      summary: 'Charges forward like a living mountain with shockwaves.',
    },
  ],
  mossanda_lux: [
    {
      id: 'mlux_grenade',
      name: 'Twin Volt Grenades',
      element: 'Electric',
      power: 110,
      cooldownSec: 1.1,
      pattern: 'meteor_rain',
      colorHex: '#38bdf8',
      summary: 'Fires explosive electric grenades ahead of the mount.',
    },
    {
      id: 'mlux_nova',
      name: 'Thunder Panda Nova',
      element: 'Electric',
      power: 140,
      cooldownSec: 2.6,
      pattern: 'nova_ring',
      colorHex: '#facc15',
      summary: 'Releases a radial shock field that stuns attackers.',
    },
    {
      id: 'mlux_arc',
      name: 'Rail Plasma Volley',
      element: 'Electric',
      power: 95,
      cooldownSec: 1.4,
      pattern: 'beam_volley',
      colorHex: '#7dd3fc',
      summary: 'Blasts rapid high-voltage plasma darts in a wide fan.',
    },
  ],
  kingpaca: [
    {
      id: 'kp_slam',
      name: 'Kingly Body Slam',
      element: 'Neutral',
      power: 130,
      cooldownSec: 1.8,
      pattern: 'slam_wave',
      colorHex: '#f5f5f4',
      summary: 'Leaps and crashes down with a heavy royal shockwave.',
    },
    {
      id: 'kp_stampede',
      name: 'Woolen Charge',
      element: 'Neutral',
      power: 105,
      cooldownSec: 2.0,
      pattern: 'dash_charge',
      colorHex: '#fbbf24',
      summary: 'Rockets ahead knocking enemies aside on contact.',
    },
    {
      id: 'kp_nova',
      name: 'Royal Cushion Burst',
      element: 'Ground',
      power: 120,
      cooldownSec: 2.5,
      pattern: 'nova_ring',
      colorHex: '#fde047',
      summary: 'Triggers a golden pulse pushing back surrounding foes.',
    },
  ],
  kingpaca_cryst: [
    {
      id: 'kpc_slam',
      name: 'Glacial Crown Slam',
      element: 'Ice',
      power: 135,
      cooldownSec: 1.8,
      pattern: 'slam_wave',
      colorHex: '#7dd3fc',
      summary: 'Crashes down creating expanding rings of frost.',
    },
    {
      id: 'kpc_lances',
      name: 'Crystal Spear Volley',
      element: 'Ice',
      power: 110,
      cooldownSec: 1.5,
      pattern: 'beam_volley',
      colorHex: '#bae6fd',
      summary: 'Fires razor-sharp ice lances straight forward.',
    },
    {
      id: 'kpc_nova',
      name: 'Blizzard Halo',
      element: 'Ice',
      power: 145,
      cooldownSec: 2.7,
      pattern: 'nova_ring',
      colorHex: '#38bdf8',
      summary: 'Detonates a freezing ring around the rider.',
    },
  ],
  eikthyrdeer: [
    {
      id: 'deer_dash',
      name: 'Antler Rush',
      element: 'Neutral',
      power: 98,
      cooldownSec: 1.25,
      pattern: 'dash_charge',
      colorHex: '#67e8f9',
      summary: 'Surges forward at blistering speed with wind streaks.',
    },
    {
      id: 'deer_fan',
      name: 'Gale Horn Fan',
      element: 'Grass',
      power: 92,
      cooldownSec: 1.15,
      pattern: 'rapid_burst',
      colorHex: '#34d399',
      summary: 'Launches piercing forest wind blades ahead.',
    },
    {
      id: 'deer_volley',
      name: 'Sky Antler Volley',
      element: 'Neutral',
      power: 108,
      cooldownSec: 1.55,
      pattern: 'beam_volley',
      colorHex: '#a7f3d0',
      summary: 'Fires a sweeping five-bolt arc of spirit wind darts.',
    },
  ],
  azurobe: [
    {
      id: 'azu_jet',
      name: 'Hydro Jet Stream',
      element: 'Water',
      power: 110,
      cooldownSec: 1.3,
      pattern: 'beam_volley',
      colorHex: '#0ea5e9',
      summary: 'Blasts a concentrated torrent of aqua spears.',
    },
    {
      id: 'azu_tidal',
      name: 'Tidal Surge Ring',
      element: 'Water',
      power: 130,
      cooldownSec: 2.5,
      pattern: 'nova_ring',
      colorHex: '#38bdf8',
      summary: 'Sends a sweeping ring of roaring surf outward.',
    },
    {
      id: 'azu_dash',
      name: 'Serpent Wave Dash',
      element: 'Dragon',
      power: 120,
      cooldownSec: 2.1,
      pattern: 'dash_charge',
      colorHex: '#6366f1',
      summary: 'Glides forward inside a surging dragon tide.',
    },
  ],
  foxparks: [
    {
      id: 'fox_flame',
      name: 'Huggy Flamethrower',
      element: 'Fire',
      power: 92,
      cooldownSec: 0.95,
      pattern: 'beam_volley',
      colorHex: '#f97316',
      summary: 'Sprays a scorching fan of fiery bolts forward.',
    },
    {
      id: 'fox_bomb',
      name: 'Ember Mortar',
      element: 'Fire',
      power: 115,
      cooldownSec: 2.0,
      pattern: 'meteor_rain',
      colorHex: '#ef4444',
      summary: 'Lobs three blazing fireballs ahead.',
    },
    {
      id: 'fox_flare',
      name: 'Solar Nova',
      element: 'Fire',
      power: 128,
      cooldownSec: 2.6,
      pattern: 'nova_ring',
      colorHex: '#fbbf24',
      summary: 'Erupts in a bright ring of swirling flame.',
    },
  ],
  blazamut: [
    {
      id: 'blaz_hell',
      name: 'Magma Ground Slam',
      element: 'Fire',
      power: 160,
      cooldownSec: 2.0,
      pattern: 'slam_wave',
      colorHex: '#ef4444',
      summary: 'Shatters the crust with blazing magma shockwaves.',
    },
    {
      id: 'blaz_meteor',
      name: 'Volcanic Meteor Rain',
      element: 'Fire',
      power: 145,
      cooldownSec: 2.3,
      pattern: 'meteor_rain',
      colorHex: '#f97316',
      summary: 'Launches molten boulders ahead that erupt on impact.',
    },
    {
      id: 'blaz_nova',
      name: 'Hellfire Pulse',
      element: 'Fire',
      power: 150,
      cooldownSec: 2.9,
      pattern: 'nova_ring',
      colorHex: '#facc15',
      summary: 'Detonates a scorching ring around Blazamut.',
    },
  ],
  dinossom: [
    {
      id: 'dino_slam',
      name: 'Tail Quake Slam',
      element: 'Grass',
      power: 120,
      cooldownSec: 1.8,
      pattern: 'slam_wave',
      colorHex: '#4ade80',
      summary: 'Sweeps the ground creating botanical shockwaves.',
    },
    {
      id: 'dino_seed',
      name: 'Petal Seed Cannon',
      element: 'Grass',
      power: 98,
      cooldownSec: 1.2,
      pattern: 'beam_volley',
      colorHex: '#a3e635',
      summary: 'Fires rapid seed darts in a wide spread.',
    },
    {
      id: 'dino_bomb',
      name: 'Blossom Barrage',
      element: 'Dragon',
      power: 130,
      cooldownSec: 2.4,
      pattern: 'meteor_rain',
      colorHex: '#f472b6',
      summary: 'Hurls glowing energy pods forward.',
    },
  ],
  reptyro: [
    {
      id: 'rep_eruption',
      name: 'Magma Stomp',
      element: 'Fire',
      power: 138,
      cooldownSec: 1.9,
      pattern: 'slam_wave',
      colorHex: '#f97316',
      summary: 'Slams heavy claws to send molten shockwaves.',
    },
    {
      id: 'rep_boulder',
      name: 'Cinder Boulder Arc',
      element: 'Ground',
      power: 128,
      cooldownSec: 2.2,
      pattern: 'meteor_rain',
      colorHex: '#d97706',
      summary: 'Fires glowing rock bombs ahead.',
    },
    {
      id: 'rep_charge',
      name: 'Iron Lava Charge',
      element: 'Fire',
      power: 118,
      cooldownSec: 2.4,
      pattern: 'dash_charge',
      colorHex: '#ef4444',
      summary: 'Charges violently forward leaving sparks behind.',
    },
  ],
  anubis: [
    {
      id: 'anu_dash',
      name: 'Desert Phantom Dash',
      element: 'Ground',
      power: 130,
      cooldownSec: 1.6,
      pattern: 'dash_charge',
      colorHex: '#fbbf24',
      summary: 'Flashes forward with golden sand shockwaves.',
    },
    {
      id: 'anu_slam',
      name: 'Spinning Judgment',
      element: 'Ground',
      power: 145,
      cooldownSec: 2.1,
      pattern: 'slam_wave',
      colorHex: '#f59e0b',
      summary: 'Shatters the arena with triple golden ripples.',
    },
    {
      id: 'anu_dart',
      name: 'Dune Lance Volley',
      element: 'Ground',
      power: 108,
      cooldownSec: 1.3,
      pattern: 'rapid_burst',
      colorHex: '#fde047',
      summary: 'Fires rapid armor-piercing golden bolts.',
    },
  ],
  grizzbolt: [
    {
      id: 'griz_minigun',
      name: 'Storm Gatling Burst',
      element: 'Electric',
      power: 105,
      cooldownSec: 0.9,
      pattern: 'beam_volley',
      colorHex: '#facc15',
      summary: 'Unleashes a rapid cone of lightning plasma.',
    },
    {
      id: 'griz_slam',
      name: 'Thunder Clobber',
      element: 'Electric',
      power: 142,
      cooldownSec: 2.0,
      pattern: 'slam_wave',
      colorHex: '#38bdf8',
      summary: 'Slams electrified fists causing wide stun waves.',
    },
    {
      id: 'griz_nova',
      name: 'Mega Volt Field',
      element: 'Electric',
      power: 150,
      cooldownSec: 2.7,
      pattern: 'nova_ring',
      colorHex: '#fde047',
      summary: 'Emits a crackling spherical thunder burst.',
    },
  ],
  jetragon: [
    {
      id: 'jet_missile',
      name: 'Comet Missile Volley',
      element: 'Dragon',
      power: 155,
      cooldownSec: 1.1,
      pattern: 'meteor_rain',
      colorHex: '#38bdf8',
      summary: 'Fires locked comet missiles forward from wing pods.',
    },
    {
      id: 'jet_beam',
      name: 'Starlight Laser Fan',
      element: 'Dragon',
      power: 135,
      cooldownSec: 1.5,
      pattern: 'beam_volley',
      colorHex: '#a78bfa',
      summary: 'Streams blazing dragon plasma forward.',
    },
    {
      id: 'jet_dash',
      name: 'Mach Sonic Surge',
      element: 'Dragon',
      power: 145,
      cooldownSec: 2.0,
      pattern: 'dash_charge',
      colorHex: '#67e8f9',
      summary: 'Breaks the sound barrier with a shockwave cone.',
    },
  ],
  vanwyrm: [
    {
      id: 'van_bomb',
      name: 'Pyre Dive Bombs',
      element: 'Fire',
      power: 118,
      cooldownSec: 1.7,
      pattern: 'meteor_rain',
      colorHex: '#f97316',
      summary: 'Drops blazing fire bombs ahead.',
    },
    {
      id: 'van_fan',
      name: 'Shadow Flame Fan',
      element: 'Dark',
      power: 102,
      cooldownSec: 1.3,
      pattern: 'beam_volley',
      colorHex: '#a855f7',
      summary: 'Fires dark-ember bolts in a sweeping spread.',
    },
    {
      id: 'van_dash',
      name: 'Night Wing Swoop',
      element: 'Dark',
      power: 110,
      cooldownSec: 2.1,
      pattern: 'dash_charge',
      colorHex: '#c084fc',
      summary: 'Dashes swiftly through the air with sparks.',
    },
  ],
  ragnahawk: [
    {
      id: 'rag_barrage',
      name: 'Inferno Feather Fan',
      element: 'Fire',
      power: 112,
      cooldownSec: 1.2,
      pattern: 'beam_volley',
      colorHex: '#fb923c',
      summary: 'Fires blazing feathers across the sky.',
    },
    {
      id: 'rag_meteor',
      name: 'Sunfire Bombs',
      element: 'Fire',
      power: 132,
      cooldownSec: 2.0,
      pattern: 'meteor_rain',
      colorHex: '#ef4444',
      summary: 'Rains heavy fiery orbs ahead.',
    },
    {
      id: 'rag_nova',
      name: 'Phoenix Ring',
      element: 'Fire',
      power: 140,
      cooldownSec: 2.6,
      pattern: 'nova_ring',
      colorHex: '#facc15',
      summary: 'Triggers a blazing ring mid-flight.',
    },
  ],
  beakon: [
    {
      id: 'bk_bolts',
      name: 'Sky Thunder Fan',
      element: 'Electric',
      power: 108,
      cooldownSec: 1.2,
      pattern: 'beam_volley',
      colorHex: '#facc15',
      summary: 'Fires high-speed lightning spears forward.',
    },
    {
      id: 'bk_dash',
      name: 'Lightning Dive',
      element: 'Electric',
      power: 122,
      cooldownSec: 1.9,
      pattern: 'dash_charge',
      colorHex: '#38bdf8',
      summary: 'Lunges forward charged with electricity.',
    },
    {
      id: 'bk_nova',
      name: 'Storm Ring',
      element: 'Electric',
      power: 134,
      cooldownSec: 2.6,
      pattern: 'nova_ring',
      colorHex: '#7dd3fc',
      summary: 'Discharges a bright circular shockwave.',
    },
  ],
  fenglope: [
    {
      id: 'fg_dash',
      name: 'Cloud Sprint Rush',
      element: 'Neutral',
      power: 108,
      cooldownSec: 1.3,
      pattern: 'dash_charge',
      colorHex: '#67e8f9',
      summary: 'Darts gracefully forward on gusts of wind.',
    },
    {
      id: 'fg_fan',
      name: 'Cyclone Horns',
      element: 'Ice',
      power: 96,
      cooldownSec: 1.4,
      pattern: 'rapid_burst',
      colorHex: '#bae6fd',
      summary: 'Launches twin frost wind shards.',
    },
    {
      id: 'fg_nova',
      name: 'Tempest Pulse',
      element: 'Neutral',
      power: 122,
      cooldownSec: 2.4,
      pattern: 'nova_ring',
      colorHex: '#e2e8f0',
      summary: 'Releases a fast gust knocking foes backward.',
    },
  ],
};

function buildElementArchetypeKit(speciesId: PalSpeciesId, element: ElementType, name: string): MountSkillSpec[] {
  switch (element) {
    case 'Fire':
      return [
        { id: `${speciesId}_fire1`, name: `${name} Blaze Fan`, element: 'Fire', power: 94, cooldownSec: 1.15, pattern: 'beam_volley', colorHex: '#f97316', summary: 'Fires a scorching fan of flames ahead.' },
        { id: `${speciesId}_fire2`, name: 'Cinder Mortar', element: 'Fire', power: 120, cooldownSec: 1.9, pattern: 'meteor_rain', colorHex: '#ef4444', summary: 'Lobs exploding fireballs forward.' },
        { id: `${speciesId}_fire3`, name: 'Comet Dash', element: 'Fire', power: 112, cooldownSec: 1.75, pattern: 'dash_charge', colorHex: '#fbbf24', summary: 'Rockets forward leaving blazing embers.' },
      ];
    case 'Water':
      return [
        { id: `${speciesId}_wat1`, name: 'Hydro Torrent', element: 'Water', power: 94, cooldownSec: 1.15, pattern: 'beam_volley', colorHex: '#0ea5e9', summary: 'Blasts fast water jets straight ahead.' },
        { id: `${speciesId}_wat2`, name: 'Wave Crash', element: 'Water', power: 114, cooldownSec: 1.85, pattern: 'dash_charge', colorHex: '#38bdf8', summary: 'Surges forward riding a tidal crest.' },
        { id: `${speciesId}_wat3`, name: 'Aqua Needles', element: 'Water', power: 102, cooldownSec: 1.3, pattern: 'rapid_burst', colorHex: '#22d3ee', summary: 'Fires piercing pressurized aqua darts.' },
      ];
    case 'Ice':
      return [
        { id: `${speciesId}_ice1`, name: 'Icicle Volley', element: 'Ice', power: 96, cooldownSec: 1.1, pattern: 'rapid_burst', colorHex: '#7dd3fc', summary: 'Fires piercing ice shards forward.' },
        { id: `${speciesId}_ice2`, name: 'Glacial Lance Fan', element: 'Ice', power: 112, cooldownSec: 1.6, pattern: 'beam_volley', colorHex: '#38bdf8', summary: 'Launches a wide fan of frost spears.' },
        { id: `${speciesId}_ice3`, name: 'Cryo Meteor', element: 'Ice', power: 128, cooldownSec: 2.2, pattern: 'meteor_rain', colorHex: '#bae6fd', summary: 'Drops shattering frost orbs on foes.' },
      ];
    case 'Electric':
      return [
        { id: `${speciesId}_el1`, name: 'Volt Plasma Fan', element: 'Electric', power: 98, cooldownSec: 1.1, pattern: 'beam_volley', colorHex: '#facc15', summary: 'Fires rapid electrified darts.' },
        { id: `${speciesId}_el2`, name: 'Shock Dash', element: 'Electric', power: 118, cooldownSec: 1.75, pattern: 'dash_charge', colorHex: '#38bdf8', summary: 'Lunges forward crackling with lightning.' },
        { id: `${speciesId}_el3`, name: 'Arc Needle Burst', element: 'Electric', power: 104, cooldownSec: 1.25, pattern: 'rapid_burst', colorHex: '#fde047', summary: 'Fires a piercing high-voltage stream.' },
      ];
    case 'Grass':
      return [
        { id: `${speciesId}_gr1`, name: 'Leaf Blade Fan', element: 'Grass', power: 90, cooldownSec: 1.1, pattern: 'rapid_burst', colorHex: '#4ade80', summary: 'Launches razor leaf darts ahead.' },
        { id: `${speciesId}_gr2`, name: 'Seed Mortar', element: 'Grass', power: 114, cooldownSec: 1.9, pattern: 'meteor_rain', colorHex: '#a3e635', summary: 'Lobs bursting thorn pods ahead.' },
        { id: `${speciesId}_gr3`, name: 'Briar Surge', element: 'Grass', power: 110, cooldownSec: 1.7, pattern: 'dash_charge', colorHex: '#34d399', summary: 'Darts ahead slicing with emerald winds.' },
      ];
    case 'Ground':
      return [
        { id: `${speciesId}_gn1`, name: 'Seismic Stomp', element: 'Ground', power: 118, cooldownSec: 1.8, pattern: 'slam_wave', colorHex: '#f59e0b', summary: 'Shatters the earth with heavy shockwaves.' },
        { id: `${speciesId}_gn2`, name: 'Boulder Arc', element: 'Ground', power: 126, cooldownSec: 2.0, pattern: 'meteor_rain', colorHex: '#d97706', summary: 'Hurls heavy stone boulders ahead.' },
        { id: `${speciesId}_gn3`, name: 'Tectonic Charge', element: 'Ground', power: 120, cooldownSec: 2.2, pattern: 'dash_charge', colorHex: '#fbbf24', summary: 'Charges forward with heavy momentum.' },
      ];
    case 'Dark':
      return [
        { id: `${speciesId}_dk1`, name: 'Shadow Barrage', element: 'Dark', power: 100, cooldownSec: 1.15, pattern: 'beam_volley', colorHex: '#a855f7', summary: 'Fires fast dark energy bolts.' },
        { id: `${speciesId}_dk2`, name: 'Void Meteor', element: 'Dark', power: 128, cooldownSec: 2.05, pattern: 'meteor_rain', colorHex: '#c084fc', summary: 'Launches explosive abyssal orbs.' },
        { id: `${speciesId}_dk3`, name: 'Eclipse Piercer', element: 'Dark', power: 106, cooldownSec: 1.35, pattern: 'rapid_burst', colorHex: '#e879f9', summary: 'Shoots tight shadow needles straight ahead.' },
      ];
    case 'Dragon':
      return [
        { id: `${speciesId}_dr1`, name: 'Dragon Plasma Fan', element: 'Dragon', power: 112, cooldownSec: 1.2, pattern: 'beam_volley', colorHex: '#818cf8', summary: 'Fires bright dragon bolts in a wide arc.' },
        { id: `${speciesId}_dr2`, name: 'Meteor Comet', element: 'Dragon', power: 138, cooldownSec: 2.0, pattern: 'meteor_rain', colorHex: '#6366f1', summary: 'Launches explosive astral comets.' },
        { id: `${speciesId}_dr3`, name: 'Sky Dash', element: 'Dragon', power: 130, cooldownSec: 1.95, pattern: 'dash_charge', colorHex: '#38bdf8', summary: 'Surges ahead with sonic dragon energy.' },
      ];
    default:
      return [
        { id: `${speciesId}_nt1`, name: `${name} Rush`, element: 'Neutral', power: 96, cooldownSec: 1.25, pattern: 'dash_charge', colorHex: '#e2e8f0', summary: 'Surges forward knocking enemies back.' },
        { id: `${speciesId}_nt2`, name: 'Wind Dart Stream', element: 'Neutral', power: 92, cooldownSec: 1.15, pattern: 'rapid_burst', colorHex: '#cbd5e1', summary: 'Launches piercing air blades ahead.' },
        { id: `${speciesId}_nt3`, name: 'Star Volley', element: 'Neutral', power: 108, cooldownSec: 1.65, pattern: 'beam_volley', colorHex: '#f8fafc', summary: 'Fires a sweeping kinetic spread fan.' },
      ];
  }
}

export function getMountMovementProfile(speciesId: PalSpeciesId): MountMovementProfile {
  const spec = PAL_SPECIES[speciesId];
  const baseRun = spec?.kinematics ? spec.kinematics.runSpeed / 40 : 12.8;
  const baseSprint = spec?.kinematics ? spec.kinematics.rideSprintSpeed / 31 : 20.5;
  const baseJump = spec?.kinematics?.jumpPower ? Math.max(10.5, Math.min(18.5, spec.kinematics.jumpPower / 55)) : 13.5;
  const baseJumps = spec?.kinematics?.jumpCount ?? 1;

  // Distinct weight- & build-based speed tuning so agile runners fly while heavy giants lumber!
  switch (speciesId) {
    case 'fenglope':
      return { runSpeed: 18.0, sprintSpeed: 31.0, jumpVel: 18.2, jumpCount: 2, staminaDrainMult: 0.68, weightLabel: 'Featherlight Sprinter' };
    case 'eikthyrdeer':
      return { runSpeed: 17.0, sprintSpeed: 29.5, jumpVel: 17.0, jumpCount: 2, staminaDrainMult: 0.72, weightLabel: 'Swift Deer' };
    case 'direhowl':
      return { runSpeed: 17.2, sprintSpeed: 29.0, jumpVel: 15.2, jumpCount: 1, staminaDrainMult: 0.75, weightLabel: 'Fast Wolf' };
    case 'kitsun':
      return { runSpeed: 15.8, sprintSpeed: 26.8, jumpVel: 15.4, jumpCount: 1, staminaDrainMult: 0.82, weightLabel: 'Swift Strider' };
    case 'aetherjet':
    case 'jetragon':
      return { runSpeed: 22.0, sprintSpeed: 35.0, jumpVel: 17.5, jumpCount: 2, staminaDrainMult: 0.78, weightLabel: 'Jet Flyer' };
    case 'ragnahawk':
    case 'beakon':
      return { runSpeed: 18.5, sprintSpeed: 29.0, jumpVel: 16.0, jumpCount: 1, staminaDrainMult: 0.88, weightLabel: 'Fast Flyer' };
    case 'quivern':
      return { runSpeed: 15.2, sprintSpeed: 23.5, jumpVel: 15.0, jumpCount: 1, staminaDrainMult: 0.92, weightLabel: 'Steady Glider' };
    case 'mammorest':
      return { runSpeed: 8.6, sprintSpeed: 13.6, jumpVel: 10.8, jumpCount: 1, staminaDrainMult: 1.42, weightLabel: 'Heavy Giant (Slow)' };
    case 'kingpaca':
    case 'kingpaca_cryst':
      return { runSpeed: 9.8, sprintSpeed: 15.2, jumpVel: 11.4, jumpCount: 1, staminaDrainMult: 1.25, weightLabel: 'Heavy Mount' };
    case 'grizzbolt':
    case 'reptyro':
    case 'astegon':
      return { runSpeed: 10.4, sprintSpeed: 16.6, jumpVel: 11.8, jumpCount: 1, staminaDrainMult: 1.24, weightLabel: 'Heavy Armored' };
    case 'gorirat':
      return { runSpeed: 11.0, sprintSpeed: 17.8, jumpVel: 13.2, jumpCount: 1, staminaDrainMult: 1.15, weightLabel: 'Heavy Brawler' };
    case 'mossanda_lux':
      return { runSpeed: 11.6, sprintSpeed: 18.6, jumpVel: 12.6, jumpCount: 1, staminaDrainMult: 1.12, weightLabel: 'Bulky Mount' };
    case 'azurobe':
    case 'jormuntide':
      return { runSpeed: 13.2, sprintSpeed: 21.8, jumpVel: 13.6, jumpCount: 1, staminaDrainMult: 0.85, weightLabel: 'Swim Cruiser' };
    default: {
      const clampedRun = Math.max(9.5, Math.min(17.5, baseRun));
      const clampedSprint = Math.max(15.0, Math.min(28.5, baseSprint));
      const weightLabel =
        clampedSprint >= 24.5 ? 'Swift Runner' : clampedSprint <= 17.8 ? 'Heavy Mount' : 'Balanced Mount';
      return {
        runSpeed: clampedRun,
        sprintSpeed: clampedSprint,
        jumpVel: baseJump,
        jumpCount: baseJumps,
        staminaDrainMult: clampedSprint <= 17.8 ? 1.18 : clampedSprint >= 24.5 ? 0.8 : 1.0,
        weightLabel,
      };
    }
  }
}

export function getMountedSkillsForSpecies(
  speciesId: PalSpeciesId,
  _palLevel = 1
): MountSkillSpec[] {
  const custom = SPECIES_MOUNT_SKILLS[speciesId];
  if (custom && custom.length > 0) return custom;
  const spec = PAL_SPECIES[speciesId];
  const element: ElementType = spec?.element ?? 'Neutral';
  const shortName = spec?.name ?? 'Pal';
  return buildElementArchetypeKit(speciesId, element, shortName);
}

export function getMountedSkillsForPal(pal: PalInstance): MountSkillSpec[] {
  const base = getMountedSkillsForSpecies(pal.speciesId, pal.level);
  const fStyle = resolveFusionStyle(pal.fusionStyleId, pal.fusionColorHex, pal.speciesId);
  if (!fStyle && (!pal.fusionUniqueSkills || pal.fusionUniqueSkills.length === 0)) return base;

  // Use each fused Pal's freshly forged unique skills across mount slots [1]-[3]!
  if (pal.fusionUniqueSkills && pal.fusionUniqueSkills.length > 0) {
    return base.map((sk, idx) => {
      const fsk = pal.fusionUniqueSkills?.[idx];
      if (!fsk) return sk;
      return {
        id: fsk.id,
        name: fsk.name,
        element: fsk.element,
        power: fsk.power,
        cooldownSec: Math.max(0.85, fsk.ct * 0.65),
        pattern: fsk.pattern,
        colorHex: idx === 0 ? pal.fusionColorHex || fsk.colorHex : fsk.colorHex,
        summary: fsk.summary,
      };
    });
  }

  if (!fStyle) return base;
  return base.map((sk, idx) => {
    if (idx === 0) {
      return {
        id: `${pal.speciesId}_fusion_${fStyle.id}`,
        name: fStyle.mountSkillName,
        element: fStyle.element,
        power: Math.round(sk.power * fStyle.powerBonusMult),
        cooldownSec: Math.max(0.85, sk.cooldownSec * 0.92),
        pattern: fStyle.mountPattern,
        colorHex: pal.fusionColorHex || fStyle.primaryHex,
        summary: fStyle.summary,
      };
    }
    return {
      ...sk,
      power: Math.round(sk.power * (1 + (fStyle.powerBonusMult - 1) * 0.5)),
      colorHex: idx === 1 ? fStyle.accentHex : pal.fusionColorHex || fStyle.primaryHex,
    };
  });
}
