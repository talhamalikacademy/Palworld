import * as THREE from 'three';
import { MountSkillSpec, getMountedSkillsForPal } from '../data/mountSkills';
import { resolveFusionStyle } from '../data/fusionStyles';
import { BossPowerSpec, pickKingBossPower } from '../data/bossPowers';
import {
  BASE_TERRITORY_RADIUS,
  BossCaveConfig,
  ELEMENT_COLORS,
  ElementType,
  FloatingDamage,
  ISLANDS,
  Inventory,
  PAL_SPECIES,
  PalCommandMode,
  PalInstance,
  PalSpeciesId,
  PlacedStructure,
  SIZE_TIER_STATS,
  SPHERES,
  STRANGER_CAMPS,
  SizeTier,
  SphereTier,
  TargetPalUi,
  TargetNodeUi,
  BossBannerUi,
  CaptureWobbleUi,
  calculateCombatDamage,
  getCoreIslandCoords,
  getElementMultiplier,
  getPalSizeTier,
} from '../types/aether';
import { Archipelago, HarvestNode } from './Archipelago';
import {
  DESERT_OASIS_X,
  DESERT_OASIS_Z,
  FROST_LAKE_X,
  FROST_LAKE_Z,
  GOLD_MOUNTAIN_X,
  GOLD_MOUNTAIN_Z,
  JADE_POND_X,
  JADE_POND_Z,
  MUD_ROCK_MOUNTAINS,
  OASIS_SANCTUARY_X,
  OASIS_SANCTUARY_Z,
  SW_PINE_LAKE_X,
  SW_PINE_LAKE_Z,
  SLANTED_SPIRE_X,
  SLANTED_SPIRE_Z,
  VOLCANO_X,
  getMudRockMountainPerchPos,
  VOLCANO_Z,
  WATERFALL_RANCH_X,
  WATERFALL_RANCH_Z,
  getBiomeWeights,
  getIslandAtWorldPos,
} from './worldTerrain';
import { BaseBuilder } from './BaseBuilder';
import { DynamicEntityCollider, PhysicsWorld } from './PhysicsWorld';
import { PalExpression, PalVisualRig, animatePalRig, createPalVisualRig, createStrangerVisualRig, measurePalSaddleHeight, setPalColdSuit, setPalFreezeCage } from './PalFactory';
import { soundFX } from '../audio/SoundFX';

export interface ActiveWorldPal {
  uid: string;
  speciesId: PalSpeciesId;
  level: number;
  hp: number;
  maxHp: number;
  attack: number;
  stars?: number;
  isAlpha: boolean;
  isCapturedBoss?: boolean;
  bossTier?: 'alpha' | 'guardian' | 'god';
  bossSpecialCooldown?: number;
  isRaider?: boolean;
  isStranger?: boolean;
  isIntroPal?: boolean;
  isDynamicStream?: boolean;
  isBossCaveGuardian?: boolean;
  guardianKey?: string;
  isFinalCitadelGuard?: boolean;
  finalBossPhase?: 1 | 2 | 3;
  finalBossColorRole?: 'blue' | 'green' | 'red' | 'gold';
  throneLocked?: boolean;
  cloakTimer?: number;
  cloakCooldown?: number;
  region?: 'emerald_outer' | 'frostcrown' | 'cinderpeak' | 'sunspire_desert';
  guardedEggId?: string;
  guardedEggPos?: THREE.Vector3;
  isSkyFlyer?: boolean;
  flyCenterX?: number;
  flyCenterZ?: number;
  flyRadius?: number;
  flyAngle?: number;
  flySpeed?: number;
  flyAlt?: number;
  flyDrinkCenterX?: number;
  flyDrinkCenterZ?: number;
  flyDrinkTimer?: number;
  flyPhaseTimer?: number;
  flyPerchPos?: THREE.Vector3;
  flyPerchTimer?: number;
  flyState?: 'soar' | 'descend' | 'perch' | 'drink' | 'ascend';
  introLocked?: boolean;
  campId?: string;
  role: 'wild' | 'companion' | 'worker';
  aiState: 'wander' | 'aggro' | 'flee' | 'follow' | 'work' | 'retreat';
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  homePos: THREE.Vector3;
  wanderTarget: THREE.Vector3;
  wanderTimer: number;
  retreatTimer?: number;
  attackCooldown: number;
  workTimer: number;
  stunTimer: number;
  isDead: boolean;
  deathFadeTimer: number;
  rig: PalVisualRig;
  hiddenForCapture: boolean;
  respawnTimer: number;
  linkedPalUid?: string;
  hunger: number;
  stamina: number;
  maxStamina: number;
  energy: number;
  maxEnergy: number;
  fusionUniqueSkills?: PalInstance['fusionUniqueSkills'];
  mood?: 'calm' | 'fierce' | 'playful' | 'proud' | 'sleepy';
  moodTimer?: number;
  eatingTimer?: number;
  idleActivity?: 'roam' | 'drink' | 'eat' | 'rest';
  idleActivityTimer?: number;
  carryingKind?: keyof Inventory;
  carryingAmt?: number;
  workStatus?: string;
  zonePool?: PalSpeciesId[];
  levelRange?: [number, number];
  defense?: number;
  ivHp?: number;
  ivAtk?: number;
  ivDef?: number;
  rollingTimer?: number;
  rollDirX?: number;
  rollDirZ?: number;
  rollAngle?: number;
  flurryTimer?: number;
  flurryHitsDone?: number;
  fleeTimer?: number;
  dizzyTimer?: number;
  shockTimer?: number;
  freezeTimer?: number;
  burnTimer?: number;
  burnTickTimer?: number;
  shellSleepPhase?: 'approach' | 'entering' | 'sleeping' | 'exiting';
  shellBedId?: string;
  shellPhaseTimer?: number;
  shellBaseScale?: number;
  hurtTimer?: number;
  activeSkillVfxName?: string;
  activeSkillVfxTimer?: number;
  ultimatesUsed?: number;
  ultimateCooldown?: number;
  aggroTargetUid?: string;
  aggroLockTimer?: number;
  shockCooldown?: number;
  shockBatteryTick?: number;
  skillCursorIdx?: number;
  blinkCooldown?: number;
  isVillageGuardian?: boolean;
  guardianState?: 'perched' | 'dropping' | 'emerging' | 'active';
  guardianDropTimer?: number;
  guardianPerchPos?: THREE.Vector3;
  guardianLandPos?: THREE.Vector3;
  breedingSpotIndex?: 0 | 1;
  skillCooldowns?: Record<string, number>;
  pendingSkill?: {
    skillName: string;
    skillElement: ElementType;
    skillPower: number;
    aoeRadius?: number;
    chargeTimer: number;
    maxCharge: number;
    targetPos: THREE.Vector3;
    isCasterComp: boolean;
  };
}

export type BossUltimateKind =
  | 'thunderstorm'
  | 'tornado'
  | 'black_hole'
  | 'meteor_inferno'
  | 'glacial_nova'
  | 'tidal_maelstrom'
  | 'seismic_shatter';

export interface BossUltimateEvent {
  bossUid: string;
  bossName: string;
  bossSpeciesId: PalSpeciesId;
  skillName: string;
  element: ElementType;
  ultimateKind: BossUltimateKind;
  power: BossPowerSpec;
  bossPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  aoeRadius: number;
  damagePctOfMaxHp: number;
}

const TITAN_SPECIES = new Set<PalSpeciesId>([
  'mammorest',
  'blazamut',
  'jormuntide_ignis',
  'knocklem',
  'sky_dragon',
  'anubis',
  'sibelyx_primo',
]);

function clampWildLevel(
  speciesId: PalSpeciesId,
  rawLevel: number,
  isAlpha: boolean,
  nearStarter = false
): number {
  if (nearStarter && !isAlpha && speciesId !== 'sky_dragon') {
    return THREE.MathUtils.clamp(rawLevel, 1, 4);
  }
  if (speciesId === 'shadow_cat' || speciesId === 'gloopie') {
    return THREE.MathUtils.clamp(rawLevel, 6, 13);
  }
  if (!isAlpha && !TITAN_SPECIES.has(speciesId)) {
    return THREE.MathUtils.clamp(rawLevel, 6, 15);
  }
  return THREE.MathUtils.clamp(rawLevel, 12, 40);
}

type ProjectileShape =
  | 'arrow'
  | 'mud_glob'
  | 'plasma_dart'
  | 'rock_shard'
  | 'boulder'
  | 'seed_dart'
  | 'power_bomb'
  | 'water_jet'
  | 'ice_lance'
  | 'bubble_orb'
  | 'aqua_burst_sphere'
  | 'power_shot_beam'
  | 'throw_bomb'
  | 'sand_tornado'
  | 'smoke_jet'
  | 'spirit_flame'
  | 'hydro_slicer'
  | 'crescent_wave'
  | 'vortex_lance'
  | 'gale_disc'
  | 'orb';

interface Projectile {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  stunPower: number;
  element: ElementType | 'Physical';
  fromPlayerTeam: boolean;
  isBowArrow?: boolean;
  shape: ProjectileShape;
  spinRate?: number;
  attackerLevel?: number;
  attackerTier?: SizeTier;
  attackerIsAlpha?: boolean;
  life: number;
  mesh: THREE.Object3D;
  gravity?: number;
  aoeRadius?: number;
  aoeColorHex?: string;
  homingDegPerSec?: number;
  shockSec?: number;
  nonLethal?: boolean;
  /** Short grace window so projectiles spawned from a rider/mount never detonate inside their own body. */
  graceTimer?: number;
}

interface BeamVfx {
  mesh: THREE.Object3D;
  life: number;
  maxLife: number;
  growSpeed?: number;
  spinY?: number;
  pullRadius?: number;
  pullCenter?: THREE.Vector3;
}

type PillarStyle =
  | 'holy_pillar'
  | 'rock_lance'
  | 'lightning_bolt'
  | 'ground_slam'
  | 'geyser_pillar'
  | 'thunderstorm_call'
  | 'cyclone_tornado'
  | 'black_hole'
  | 'meteor_inferno';

interface PillarTelegraph {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  timer: number;
  damage: number;
  element: ElementType;
  colorHex: number;
  aoeRadius: number;
  fromPlayerTeam: boolean;
  attackerLevel: number;
  attackerTier: SizeTier;
  attackerIsAlpha?: boolean;
  style?: PillarStyle;
  pctMaxHpDamage?: number;
  cloudGroup?: THREE.Group;
}

interface ThrownSphere {
  id: number;
  tier: SphereTier;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  state: 'flying' | 'wobbling' | 'caught' | 'escaped' | 'missed';
  targetPal: ActiveWorldPal | null;
  wobblesDone: number;
  wobbleTimer: number;
  stageDuration: number;
  chance: number;
  stageStartPct: number;
  stageTargetPct: number;
  displayPct: number;
  bouncedOnce: boolean;
  mesh: THREE.Group;
  ringMesh: THREE.Mesh;
  beamMesh: THREE.Mesh;
  trailPoints: THREE.Vector3[];
  trailMesh: THREE.Mesh;
  trailMat: THREE.MeshBasicMaterial;
  trailCoreLine: THREE.Line;
  trailLineMat: THREE.LineBasicMaterial;
  trailFadeTimer: number;
}

const MAX_SPHERE_TRAIL_PTS = 26;
const _trailTangent = new THREE.Vector3();
const _trailSide = new THREE.Vector3();
const _trailUp = new THREE.Vector3();

interface LootDrop {
  pos: THREE.Vector3;
  kind: keyof Inventory;
  amount: number;
  life: number;
  mesh: THREE.Mesh;
}

interface BurstParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  mesh: THREE.Mesh;
}

interface PopupDamage {
  id: number;
  worldPos: THREE.Vector3;
  value: string;
  color: string;
  scale: number;
  tag?: string;
  life: number;
}

const _projVec = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _tmpVec = new THREE.Vector3();
const _tmpVec2 = new THREE.Vector3();
const _burstGeo = new THREE.OctahedronGeometry(0.14, 0);
const _burstMatCache = new Map<string, THREE.MeshBasicMaterial>();
const _projGeoCache = new Map<string, THREE.BufferGeometry>();
const _projMatCache = new Map<string, THREE.MeshBasicMaterial>();

function getCachedBurstMat(colorHex: string): THREE.MeshBasicMaterial {
  let mat = _burstMatCache.get(colorHex);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ color: colorHex });
    _burstMatCache.set(colorHex, mat);
  }
  return mat;
}

function getCachedProjectileGeo(isBowArrow: boolean, radius: number): THREE.BufferGeometry {
  const key = isBowArrow ? 'arrow' : `orb_${radius.toFixed(2)}`;
  let geo = _projGeoCache.get(key);
  if (!geo) {
    if (isBowArrow) {
      geo = new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6);
      geo.rotateX(Math.PI / 2);
    } else {
      geo = new THREE.SphereGeometry(radius, 10, 8);
    }
    _projGeoCache.set(key, geo);
  }
  return geo;
}

function getCachedProjectileMat(colorHex: string): THREE.MeshBasicMaterial {
  let mat = _projMatCache.get(colorHex);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ color: colorHex });
    _projMatCache.set(colorHex, mat);
  }
  return mat;
}

const _sharedGeosSet = new Set<THREE.BufferGeometry>([_burstGeo]);
const _sharedMatsSet = new Set<THREE.Material>();

function disposeNonSharedObject(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    const geo = mesh.geometry;
    if (geo && !geo.userData?.sharedGeo && !_sharedGeosSet.has(geo)) {
      let cached = false;
      for (const v of _projGeoCache.values()) {
        if (v === geo) {
          cached = true;
          break;
        }
      }
      if (!cached) geo.dispose();
    }
    const mat = mesh.material;
    const disposeSingleMat = (m: THREE.Material | undefined) => {
      if (!m || m.userData?.sharedResource || _sharedMatsSet.has(m)) return;
      for (const v of _burstMatCache.values()) {
        if (v === m) return;
      }
      for (const v of _projMatCache.values()) {
        if (v === m) return;
      }
      m.dispose();
    };
    if (Array.isArray(mat)) {
      for (const m of mat) disposeSingleMat(m);
    } else {
      disposeSingleMat(mat);
    }
  });
}

function createProjectileVisual(
  shape: ProjectileShape,
  colorHex: string,
  radius: number
): THREE.Object3D {
  const mainMat = getCachedProjectileMat(colorHex);

  if (shape === 'arrow') {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(getCachedProjectileGeo(true, radius), mainMat);
    const tipGeo = new THREE.ConeGeometry(0.08, 0.24, 5);
    tipGeo.rotateX(Math.PI / 2);
    const tip = new THREE.Mesh(tipGeo, getCachedProjectileMat('#f8fafc'));
    tip.position.z = 0.52;
    g.add(shaft, tip);
    return g;
  }

  if (shape === 'mud_glob') {
    const g = new THREE.Group();
    const mudMat = new THREE.MeshStandardMaterial({
      color: '#6b4423',
      emissive: '#3b1d0a',
      emissiveIntensity: 0.2,
      roughness: 0.9,
    });
    const core = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 0.95, 0), mudMat);
    core.scale.set(1.15, 0.85, 1.3);
    const blob1 = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 0.55, 0), mudMat);
    blob1.position.set(radius * 0.55, radius * 0.2, -radius * 0.35);
    const blob2 = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 0.45, 0), mudMat);
    blob2.position.set(-radius * 0.5, -radius * 0.15, -radius * 0.45);
    g.add(core, blob1, blob2);
    return g;
  }

  if (shape === 'plasma_dart') {
    const g = new THREE.Group();
    const boltGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.52, 1.35, 8);
    boltGeo.rotateX(Math.PI / 2);
    const coreMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe' });
    const bolt = new THREE.Mesh(boltGeo, coreMat);
    const coneGeo = new THREE.ConeGeometry(radius * 0.55, 0.48, 8);
    coneGeo.rotateX(Math.PI / 2);
    const nose = new THREE.Mesh(coneGeo, mainMat);
    nose.position.z = 0.78;
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.85, 0.045, 6, 14),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    collar.position.z = -0.2;
    g.add(bolt, nose, collar);
    return g;
  }

  if (shape === 'rock_shard' || shape === 'boulder') {
    const isBoulder = shape === 'boulder';
    const rockMat = new THREE.MeshStandardMaterial({
      color: isBoulder ? '#78716c' : '#a16207',
      emissive: '#451a03',
      emissiveIntensity: 0.12,
      roughness: 0.85,
      flatShading: true,
    });
    const g = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(radius, 0), rockMat);
    rock.scale.set(1.15, 0.9, 1.05);
    g.add(rock);
    if (isBoulder) {
      const chip = new THREE.Mesh(new THREE.OctahedronGeometry(radius * 0.65, 0), rockMat);
      chip.position.set(radius * 0.55, radius * 0.35, 0);
      chip.rotation.set(0.5, 0.8, 0.2);
      g.add(chip);
    }
    return g;
  }

  if (shape === 'seed_dart') {
    const g = new THREE.Group();
    const seedGeo = new THREE.ConeGeometry(radius * 0.62, radius * 2.8, 6);
    seedGeo.rotateX(Math.PI / 2);
    const seedMat = new THREE.MeshStandardMaterial({
      color: '#22c55e',
      emissive: '#16a34a',
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    const spike = new THREE.Mesh(seedGeo, seedMat);
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.45, radius * 0.9, 5),
      new THREE.MeshBasicMaterial({ color: '#bbf7d0' })
    );
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -radius * 1.4;
    g.add(spike, tail);
    return g;
  }

  if (shape === 'power_bomb') {
    const g = new THREE.Group();
    const inner = new THREE.Mesh(
      new THREE.IcosahedronGeometry(radius * 0.85, 1),
      new THREE.MeshBasicMaterial({ color: '#f8fafc' })
    );
    const aura = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.15, 12, 10),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.38, 0.06, 6, 20),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.38, 0.06, 6, 20),
      new THREE.MeshBasicMaterial({ color: '#facc15' })
    );
    ring2.rotation.x = Math.PI / 2;
    ring2.rotation.y = Math.PI / 4;
    g.add(inner, aura, ring1, ring2);
    return g;
  }

  if (shape === 'water_jet') {
    const g = new THREE.Group();
    const torpedoGeo = new THREE.ConeGeometry(radius * 0.72, radius * 4.4, 10);
    torpedoGeo.rotateX(Math.PI / 2);
    const torpedo = new THREE.Mesh(
      torpedoGeo,
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.92 })
    );
    const coreGeo = new THREE.CylinderGeometry(radius * 0.24, radius * 0.42, radius * 3.4, 8);
    coreGeo.rotateX(Math.PI / 2);
    const core = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: '#f0f9ff' }));
    const wakeRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.95, 0.045, 6, 16),
      new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.85 })
    );
    wakeRing.position.z = -radius * 1.1;
    g.add(torpedo, core, wakeRing);
    return g;
  }

  if (shape === 'ice_lance') {
    const g = new THREE.Group();
    const spearGeo = new THREE.OctahedronGeometry(radius * 0.85, 0);
    spearGeo.scale(0.65, 0.65, 2.8);
    const spear = new THREE.Mesh(
      spearGeo,
      new THREE.MeshStandardMaterial({
        color: '#bae6fd',
        emissive: '#38bdf8',
        emissiveIntensity: 0.45,
        roughness: 0.15,
        metalness: 0.2,
      })
    );
    const finGeo = new THREE.OctahedronGeometry(radius * 0.42, 0);
    finGeo.scale(1.6, 0.25, 1.2);
    const fins = new THREE.Mesh(finGeo, new THREE.MeshBasicMaterial({ color: '#e0f2fe' }));
    fins.position.z = -radius * 0.6;
    g.add(spear, fins);
    return g;
  }

  if (shape === 'bubble_orb') {
    const g = new THREE.Group();
    const bubbleMat = new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.68,
      roughness: 0.08,
    });
    const mainOrb = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.15, 14, 12), bubbleMat);
    const specHighlight = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 0.35, 8, 6),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 })
    );
    specHighlight.position.set(-radius * 0.38, radius * 0.42, radius * 0.55);
    const mini1 = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.45, 8, 6), bubbleMat);
    mini1.position.set(radius * 0.95, radius * 0.4, -radius * 0.3);
    const mini2 = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.36, 8, 6), bubbleMat);
    mini2.position.set(-radius * 0.85, -radius * 0.45, -radius * 0.2);
    g.add(mainOrb, specHighlight, mini1, mini2);
    return g;
  }

  if (shape === 'aqua_burst_sphere') {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 0.85, 14, 12),
      new THREE.MeshBasicMaterial({ color: '#e0f2fe' })
    );
    const swirl = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.25, 16, 12),
      new THREE.MeshBasicMaterial({
        color: '#0ea5e9',
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const r1 = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.48, 0.075, 8, 22),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    const r2 = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.48, 0.075, 8, 22),
      new THREE.MeshBasicMaterial({ color: '#bae6fd' })
    );
    r2.rotation.x = Math.PI / 2;
    r2.rotation.y = Math.PI / 4;
    g.add(core, swirl, r1, r2);
    return g;
  }

  if (shape === 'power_shot_beam') {
    const g = new THREE.Group();
    const coreGeo = new THREE.CylinderGeometry(radius * 0.28, radius * 0.48, radius * 4.2, 10);
    coreGeo.rotateX(Math.PI / 2);
    const core = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: '#fef9c3' }));
    const tipGeo = new THREE.ConeGeometry(radius * 0.72, radius * 1.6, 8);
    tipGeo.rotateX(Math.PI / 2);
    const tip = new THREE.Mesh(tipGeo, new THREE.MeshBasicMaterial({ color: '#fde047' }));
    tip.position.z = radius * 2.1;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.08, 0.055, 6, 18),
      new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.9 })
    );
    g.add(core, tip, halo);
    return g;
  }

  if (shape === 'throw_bomb') {
    const g = new THREE.Group();
    const isFire = colorHex === '#f97316' || colorHex === '#ef4444';
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 0.95, 12, 10),
      new THREE.MeshStandardMaterial({
        color: isFire ? '#7c2d12' : '#334155',
        emissive: isFire ? '#ea580c' : '#0f172a',
        emissiveIntensity: isFire ? 0.65 : 0.15,
        roughness: 0.45,
        metalness: 0.65,
      })
    );
    const spark = new THREE.Mesh(
      new THREE.OctahedronGeometry(radius * 0.45, 0),
      new THREE.MeshBasicMaterial({ color: isFire ? '#fef08a' : '#facc15' })
    );
    spark.position.set(0, radius * 0.9, 0);
    const fuseRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.15, 0.03, 6, 16),
      new THREE.MeshBasicMaterial({ color: isFire ? '#f97316' : '#facc15', transparent: true, opacity: 0.8 })
    );
    g.add(shell, spark, fuseRing);
    return g;
  }

  if (shape === 'sand_tornado') {
    const g = new THREE.Group();
    const funnel = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 1.45, radius * 4.4, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#d97706',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      })
    );
    funnel.rotation.x = Math.PI;
    const dustRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.35, 0.08, 6, 18),
      new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.78 })
    );
    dustRing.rotation.x = Math.PI / 2;
    dustRing.position.y = radius * 0.8;
    const grit = new THREE.Mesh(
      new THREE.DodecahedronGeometry(radius * 0.55, 0),
      new THREE.MeshBasicMaterial({ color: '#b45309' })
    );
    g.add(funnel, dustRing, grit);
    return g;
  }

  if (shape === 'smoke_jet') {
    const g = new THREE.Group();
    const inkMat = new THREE.MeshBasicMaterial({ color: '#1e1b4b', transparent: true, opacity: 0.88 });
    const core = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 1.05, 0), inkMat);
    const puff1 = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 0.72, 0), inkMat);
    puff1.position.set(radius * 0.65, radius * 0.35, -radius * 0.45);
    const puff2 = new THREE.Mesh(
      new THREE.DodecahedronGeometry(radius * 0.62, 0),
      new THREE.MeshBasicMaterial({ color: '#7e22ce', transparent: true, opacity: 0.76 })
    );
    puff2.position.set(-radius * 0.58, -radius * 0.25, -radius * 0.55);
    g.add(core, puff1, puff2);
    return g;
  }

  if (shape === 'spirit_flame') {
    const g = new THREE.Group();
    const wisp = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 0.92, 12, 10),
      new THREE.MeshBasicMaterial({ color: '#a855f7' })
    );
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.75, radius * 2.6, 8),
      new THREE.MeshBasicMaterial({ color: '#c084fc', transparent: true, opacity: 0.82 })
    );
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -radius * 1.1;
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 0.42, 8, 6),
      new THREE.MeshBasicMaterial({ color: '#fde047' })
    );
    eye.position.z = radius * 0.5;
    g.add(wisp, tail, eye);
    return g;
  }

  if (shape === 'hydro_slicer') {
    const g = new THREE.Group();
    const crescent = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.65, radius * 1.75, 16, 1, -Math.PI * 0.42, Math.PI * 0.84),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    crescent.rotation.x = -Math.PI / 2;
    const foam = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.25, 0.05, 6, 16, Math.PI * 0.82),
      new THREE.MeshBasicMaterial({ color: '#f0f9ff' })
    );
    foam.rotation.x = Math.PI / 2;
    foam.rotation.z = -Math.PI * 0.41;
    g.add(crescent, foam);
    return g;
  }

  if (shape === 'crescent_wave') {
    const g = new THREE.Group();
    const outerArc = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.9, radius * 2.5, 22, 1, -Math.PI * 0.44, Math.PI * 0.88),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    outerArc.rotation.x = -Math.PI / 2;
    const spine = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.85, Math.max(0.08, radius * 0.24), 6, 22, Math.PI * 0.86),
      getCachedProjectileMat('#ffffff')
    );
    spine.rotation.x = Math.PI / 2;
    spine.rotation.z = -Math.PI * 0.43;
    const backFlare = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.9, radius * 3.4, 8),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    backFlare.rotation.x = -Math.PI / 2;
    backFlare.position.z = -radius * 1.4;
    g.add(outerArc, spine, backFlare);
    return g;
  }

  if (shape === 'vortex_lance') {
    const g = new THREE.Group();
    const spear = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.46, radius * 4.6, 6),
      getCachedProjectileMat('#ffffff')
    );
    spear.rotation.x = Math.PI / 2;
    spear.position.z = radius * 1.2;
    const sheath = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.78, radius * 4.0, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    sheath.rotation.x = Math.PI / 2;
    sheath.position.z = radius * 0.6;
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.95, Math.max(0.04, radius * 0.14), 6, 18),
      mainMat
    );
    ring1.position.z = -radius * 0.25;
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.22, Math.max(0.035, radius * 0.11), 6, 18),
      getCachedProjectileMat('#ffffff')
    );
    ring2.position.z = -radius * 1.1;
    g.add(spear, sheath, ring1, ring2);
    return g;
  }

  if (shape === 'gale_disc') {
    const g = new THREE.Group();
    const disc = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.52, radius * 2.1, 20),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    disc.rotation.x = -Math.PI / 2;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.85, Math.max(0.06, radius * 0.18), 6, 24),
      getCachedProjectileMat('#ffffff')
    );
    rim.rotation.x = Math.PI / 2;
    const hub = new THREE.Mesh(
      new THREE.OctahedronGeometry(radius * 0.62, 0),
      getCachedProjectileMat('#ffffff')
    );
    g.add(disc, rim, hub);
    return g;
  }

  // High-impact multi-layer Elemental Energy Core + Dual Crossed Orbital Rings + Outer Aura Halo + Flare Tail
  const orbGroup = new THREE.Group();
  const coreMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(radius * 0.78, 1),
    getCachedProjectileMat('#ffffff')
  );
  const auraShell = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.32, 12, 10),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const trailTail = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.85, radius * 3.1, 8),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  trailTail.rotation.x = -Math.PI / 2;
  trailTail.position.z = -radius * 1.35;
  const orbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.42, Math.max(0.038, radius * 0.14), 6, 18),
    mainMat
  );
  const orbitRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.62, Math.max(0.028, radius * 0.09), 6, 18),
    getCachedProjectileMat('#f8fafc')
  );
  orbitRing2.rotation.x = Math.PI * 0.5;
  orbitRing2.rotation.y = Math.PI * 0.25;
  orbGroup.add(coreMesh, auraShell, trailTail, orbitRing, orbitRing2);
  return orbGroup;
}

export class PalAIManager {
  public readonly group = new THREE.Group();
  public worldPals: ActiveWorldPal[] = [];
  private companions: ActiveWorldPal[] = [];
  private mountedCompanionUid: string | null = null;
  private workers: ActiveWorldPal[] = [];
  private projectiles: Projectile[] = [];
  private spheres: ThrownSphere[] = [];
  private lootDrops: LootDrop[] = [];
  private readonly _dynamicColliders: DynamicEntityCollider[] = [];
  private aiTick = 0;
  private particles: BurstParticle[] = [];
  private popups: PopupDamage[] = [];
  private beamVfxs: BeamVfx[] = [];
  // Fixed pool of 2 permanently-mounted blast PointLights to eliminate shader recompilations on explosions
  private blastLightPool: { light: THREE.PointLight; life: number; maxLife: number; baseInt: number }[] = [];
  private blastLightCursor = 0;
  public onExplosion?: (pos: THREE.Vector3, radius: number, isFire: boolean) => void;
  public onBossUltimate?: (ev: BossUltimateEvent) => void;
  private pillarTelegraphs: PillarTelegraph[] = [];
  private turretCooldowns = new Map<string, number>();
  private lastBaseBuilder: BaseBuilder | null = null;
  private lastPhysics: PhysicsWorld | null = null;
  private lastWorld: Archipelago | null = null;
  private stationCacheAt = -10;
  private stationCacheStructLen = -1;
  private cachedStations: {
    farms: PlacedStructure[];
    quarries: PlacedStructure[];
    loggers: PlacedStructure[];
    crushers: PlacedStructure[];
    furnaces: PlacedStructure[];
    workbenches: PlacedStructure[];
    turrets: PlacedStructure[];
    feedBoxes: PlacedStructure[];
    chests: PlacedStructure[];
    beds: PlacedStructure[];
    hasSaunaOrFeed: boolean;
  } = {
    farms: [],
    quarries: [],
    loggers: [],
    crushers: [],
    furnaces: [],
    workbenches: [],
    turrets: [],
    feedBoxes: [],
    chests: [],
    beds: [],
    hasSaunaOrFeed: false,
  };
  private nextId = 1;
  private lastPlayerTargetNodeId: string | null = null;
  private lastPlayerTargetNodeTimer = 0;
  private streamCheckTick = 0;
  private loadedPalRegions = new Set<'emerald_outer' | 'frostcrown' | 'cinderpeak' | 'sunspire_desert'>();
  private pendingPalTasks: {
    region: 'emerald_outer' | 'frostcrown' | 'cinderpeak' | 'sunspire_desert';
    run: () => void;
  }[] = [];
  private activePalBuildRegion?: 'emerald_outer' | 'frostcrown' | 'cinderpeak' | 'sunspire_desert';
  private workbenchCraftWorkerUid: string | null = null;
  private workbenchCraftPos: { x: number; z: number } | null = null;
  private cookAssistPos: { x: number; z: number } | null = null;
  private lowSpecMode = false;
  private baseWorkerOrders = new Map<string, 'workbench' | 'cook' | 'gather' | 'guard' | 'rest'>();

  public commandMode: PalCommandMode = 'aggressive';
  public focusedTargetUid: string | null = null;
  public playerLevel = 1;
  public isCompanionMounted = false;
  public fluffyShieldActive = false;

  public setQualityMode(lowSpec: boolean) {
    this.lowSpecMode = lowSpec;
  }

  public setWorkbenchCraftState(workerUid: string | null, benchPos: { x: number; z: number } | null) {
    this.workbenchCraftWorkerUid = workerUid;
    this.workbenchCraftPos = benchPos;
  }

  public setCookAssistPos(pos: { x: number; z: number } | null) {
    this.cookAssistPos = pos;
  }

  public setBaseWorkerOrder(palUid: string, order: 'workbench' | 'cook' | 'gather' | 'guard' | 'rest' | null) {
    if (!order) this.baseWorkerOrders.delete(palUid);
    else this.baseWorkerOrders.set(palUid, order);
  }

  public getBaseWorkerOrder(palUid: string): 'workbench' | 'cook' | 'gather' | 'guard' | 'rest' | null {
    return this.baseWorkerOrders.get(palUid) ?? null;
  }

  public getNearestBaseWorker(playerPos: THREE.Vector3, maxDist = 8.5): {
    uid: string;
    speciesId: PalSpeciesId;
    level: number;
    workStatus: string;
    order: 'workbench' | 'cook' | 'gather' | 'guard' | 'rest' | null;
  } | null {
    let best: ActiveWorldPal | null = null;
    let bestD = maxDist;
    for (const w of this.workers) {
      if (!w.linkedPalUid || w.hp <= 0) continue;
      const d = Math.hypot(w.pos.x - playerPos.x, w.pos.z - playerPos.z);
      if (d <= bestD) {
        bestD = d;
        best = w;
      }
    }
    if (!best || !best.linkedPalUid) return null;
    return {
      uid: best.linkedPalUid,
      speciesId: best.speciesId,
      level: best.level,
      workStatus: best.workStatus || 'Idle',
      order: this.baseWorkerOrders.get(best.linkedPalUid) ?? null,
    };
  }

  constructor(scene: THREE.Scene, world: Archipelago) {
    scene.add(this.group);
    // Permanently attach 2 pooled PointLights (intensity 0 when idle) so blasts never trigger shader recompiles
    for (let i = 0; i < 2; i++) {
      const pLight = new THREE.PointLight(0xfacc15, 0, 26);
      pLight.position.set(0, -500, 0);
      this.group.add(pLight);
      this.blastLightPool.push({ light: pLight, life: 0, maxLife: 0.42, baseInt: 0 });
    }
    this.spawnInitialArchipelagoPals(world);
  }

  public resetWorld(world: Archipelago) {
    this.worldPals.forEach((p) => {
      this.group.remove(p.rig.root);
      disposeNonSharedObject(p.rig.root);
    });
    this.companions.forEach((c) => {
      c.rig.root.parent?.remove(c.rig.root);
      disposeNonSharedObject(c.rig.root);
    });
    this.workers.forEach((w) => {
      this.group.remove(w.rig.root);
      disposeNonSharedObject(w.rig.root);
    });
    this.projectiles.forEach((pr) => {
      this.group.remove(pr.mesh);
      disposeNonSharedObject(pr.mesh);
    });
    this.spheres.forEach((sp) => this.disposeThrownSphere(sp));
    this.lootDrops.forEach((ld) => {
      this.group.remove(ld.mesh);
      disposeNonSharedObject(ld.mesh);
    });
    this.particles.forEach((pt) => this.group.remove(pt.mesh));
    this.beamVfxs.forEach((bv) => {
      this.group.remove(bv.mesh);
      disposeNonSharedObject(bv.mesh);
    });
    this.pillarTelegraphs.forEach((pt) => {
      this.group.remove(pt.mesh);
      disposeNonSharedObject(pt.mesh);
      if (pt.cloudGroup) {
        this.group.remove(pt.cloudGroup);
        disposeNonSharedObject(pt.cloudGroup);
      }
    });
    for (const slot of this.blastLightPool) {
      slot.life = 0;
      slot.light.intensity = 0;
    }

    this.worldPals = [];
    this.companions = [];
    this.workers = [];
    this.projectiles = [];
    this.spheres = [];
    this.lootDrops = [];
    this.particles = [];
    this.popups = [];
    this.beamVfxs = [];
    this.pillarTelegraphs = [];
    this.turretCooldowns.clear();
    this.focusedTargetUid = null;
    this.mountedCompanionUid = null;
    this.isCompanionMounted = false;
    this.fluffyShieldActive = false;
    this.loadedPalRegions.clear();
    this.pendingPalTasks = [];
    this.activePalBuildRegion = undefined;
    this.commandMode = 'aggressive';

    this.spawnInitialArchipelagoPals(world);
  }

  public clearBossCaveEncounter() {
    for (let i = this.worldPals.length - 1; i >= 0; i--) {
      if (this.worldPals[i].isBossCaveGuardian) {
        const root = this.worldPals[i].rig.root;
        this.group.remove(root);
        disposeNonSharedObject(root);
        this.worldPals.splice(i, 1);
      }
    }
  }

  private grottoResidentUids = new Set<string>();

  public clearGrottoResidents() {
    for (let i = this.worldPals.length - 1; i >= 0; i--) {
      if (this.grottoResidentUids.has(this.worldPals[i].uid)) {
        const root = this.worldPals[i].rig.root;
        this.group.remove(root);
        disposeNonSharedObject(root);
        this.worldPals.splice(i, 1);
      }
    }
    this.grottoResidentUids.clear();
  }

  /** Populate both far-end dens of the Grand Grotto with ape-like residents (idle, not aggro). */
  public spawnGrottoResidents(denXs: number[], floorY: number, z: number) {
    this.clearGrottoResidents();
    const species: PalSpeciesId[] = ['gorirat', 'gorirat', 'mossanda_lux'];
    denXs.forEach((dx, di) => {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = 14 + (i % 3) * 8;
        const sp = species[(i + di) % species.length];
        const lv = 10 + di * 4 + (i % 3);
        const pal = this.spawnWildPal(sp, lv, dx + Math.cos(a) * r, floorY + 0.2, z + Math.sin(a) * r, false);
        this.grottoResidentUids.add(pal.uid);
      }
    });
  }

  public spawnFinalCitadelGuards(centerX: number, centerY: number, centerZ: number) {
    const existing = this.worldPals.some((w) => w.isFinalCitadelGuard && !w.isDead && w.hp > 0);
    if (existing) return;
    const pool: PalSpeciesId[] = ['anubis', 'grizzbolt', 'shadow_cat', 'ragnahawk', 'beakon', 'gorirat'];
    for (let i = 0; i < 30; i++) {
      const ring = i < 12 ? 32 : i < 22 ? 48 : 66;
      const countInRing = i < 12 ? 12 : i < 22 ? 10 : 8;
      const idxInRing = i < 12 ? i : i < 22 ? i - 12 : i - 22;
      const a = (idxInRing / countInRing) * Math.PI * 2 + (ring * 0.03);
      const gx = centerX + Math.sin(a) * ring;
      const gz = centerZ + Math.cos(a) * ring;
      const sp = pool[i % pool.length];
      const lv = 38 + (i % 8) * 2;
      const guard = this.spawnWildPal(sp, lv, gx, centerY + 0.5, gz, i % 10 === 0);
      guard.isFinalCitadelGuard = true;
      guard.aiState = 'aggro';
      guard.maxHp = Math.round(guard.maxHp * 1.25);
      guard.hp = guard.maxHp;
    }
  }

  private applyFinalBossVisuals(pal: ActiveWorldPal, role: 'blue' | 'green' | 'red' | 'gold') {
    const colorMap = {
      blue: { primary: 0x38bdf8, accent: 0xa5f3fc, emissive: 0x0284c7 },
      green: { primary: 0x22c55e, accent: 0x86efac, emissive: 0x15803d },
      red: { primary: 0xef4444, accent: 0x7dd3fc, emissive: 0xb91c1c },
      gold: { primary: 0xfbbf24, accent: 0xffffff, emissive: 0xd97706 },
    }[role];

    pal.finalBossColorRole = role;
    // Tint body meshes to match each iconic final boss color clearly!
    pal.rig.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        const mat = m.material as THREE.MeshStandardMaterial;
        if (mat && 'emissive' in mat && mat.color) {
          mat.emissive.setHex(colorMap.emissive);
          mat.emissiveIntensity = role === 'gold' ? 0.52 : 0.36;
        }
      }
    });

    // Attach floating boss crown/halo/wings/eye-wisps directly to rig!
    const auraGroup = new THREE.Group();
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(role === 'gold' ? 4.8 : 3.4, role === 'gold' ? 0.35 : 0.24, 10, 32),
      new THREE.MeshBasicMaterial({ color: colorMap.primary, transparent: true, opacity: 0.92 })
    );
    halo.position.set(0, role === 'gold' ? 6.2 : 4.6, 0);
    halo.rotation.x = Math.PI * 0.5;
    auraGroup.add(halo);

    if (role === 'green') {
      // Floating glowing green eye-wisps orbiting Eldritch Monarch (Image 2!)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
        wisp.position.set(Math.cos(a) * 3.8, 5.2 + (i % 2) * 1.1, Math.sin(a) * 3.8);
        auraGroup.add(wisp);
      }
    } else if (role === 'red') {
      // Glowing white-cyan diamond blade wings on Crimson Tempest Dragon (Image 3!)
      [-1, 1].forEach((side) => {
        [0, 1].forEach((tier) => {
          const wing = new THREE.Mesh(
            new THREE.OctahedronGeometry(1.4, 0),
            new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
          );
          wing.scale.set(2.4, 0.45, 0.28);
          wing.position.set(side * (3.6 + tier * 1.6), 3.6 + tier * 1.4, -0.8);
          wing.rotation.z = side * (0.28 + tier * 0.18);
          auraGroup.add(wing);
        });
      });
    } else if (role === 'gold') {
      // Sweeping golden god-stag antlers + translucent golden energy dome (Image 4!)
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(6.8, 20, 14),
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
      );
      dome.position.set(0, 3.8, 0);
      auraGroup.add(dome);
      [-1, 1].forEach((side) => {
        const antler = new THREE.Mesh(
          new THREE.ConeGeometry(0.42, 4.8, 6),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        antler.position.set(side * 1.8, 7.2, 0.2);
        antler.rotation.z = side * -0.45;
        auraGroup.add(antler);
      });
    }
    pal.rig.root.add(auraGroup);
  }

  public spawnFinalBossPhase2(cfg: BossCaveConfig): ActiveWorldPal {
    // Red Boss #3 (Lv.65 Crimson Tempest Dragon) drops from the air inside the building!
    const redBoss = this.spawnWildPal('aetherjet', 65, cfg.arenaX, cfg.arenaY + 26, cfg.arenaZ - 36, true);
    redBoss.isBossCaveGuardian = true;
    redBoss.guardianKey = `${cfg.id}:red`;
    redBoss.finalBossPhase = 2;
    redBoss.aiState = 'aggro';
    redBoss.maxHp = Math.round(redBoss.maxHp * 3.1);
    redBoss.hp = redBoss.maxHp;
    redBoss.attack = Math.round(redBoss.attack * 1.65);
    redBoss.cloakCooldown = 11;
    redBoss.cloakTimer = 0;
    this.applyFinalBossVisuals(redBoss, 'red');
    this.spawnBurst(redBoss.pos.clone(), '#ef4444', 40);
    this.spawnBurst(redBoss.pos.clone(), '#7dd3fc', 28);
    this.addDamagePopup(redBoss.pos, 'PHASE 2: CRIMSON TEMPEST!', '#ef4444', 1.45);
    return redBoss;
  }

  public awakenFinalGoldGodBoss(cfg: BossCaveConfig): ActiveWorldPal | null {
    let gold = this.worldPals.find((w) => w.isBossCaveGuardian && w.finalBossPhase === 3);
    if (!gold) {
      gold = this.spawnWildPal('eikthyrdeer', 70, cfg.arenaX, cfg.arenaY + 9.0, cfg.arenaZ - 148, true);
      gold.isBossCaveGuardian = true;
      gold.guardianKey = `${cfg.id}:gold`;
      gold.finalBossPhase = 3;
      gold.maxHp = Math.round(gold.maxHp * 4.5);
      gold.hp = gold.maxHp;
      gold.attack = Math.round(gold.attack * 2.1);
      this.applyFinalBossVisuals(gold, 'gold');
    }
    gold.throneLocked = false;
    gold.aiState = 'aggro';
    gold.cloakCooldown = 10;
    gold.cloakTimer = 0;
    this.spawnBurst(gold.pos.clone().add(new THREE.Vector3(0, 4, 0)), '#fbbf24', 52);
    this.addDamagePopup(gold.pos, 'GOD BOSS AWAKENS · LV.70!', '#fde047', 1.6);
    void cfg;
    return gold;
  }

  public spawnBossCaveEncounter(cfg: BossCaveConfig, defeatedGuardians: Set<string> = new Set()) {
    this.clearBossCaveEncounter();
    if (cfg.id === 'cave_final_citadel') {
      const blueDead = defeatedGuardians.has(`${cfg.id}:blue`);
      const greenDead = defeatedGuardians.has(`${cfg.id}:green`);
      const redDead = defeatedGuardians.has(`${cfg.id}:red`);
      const goldDead = defeatedGuardians.has(`${cfg.id}:gold`);

      // PHASE 1: Spawn only surviving Phase 1 bosses (defeated/captured bosses NEVER respawn!)
      if (!blueDead) {
        const blueBoss = this.spawnWildPal('aetherjet', 60, cfg.arenaX - 42, cfg.arenaY + 1.4, cfg.arenaZ - 58, true);
        blueBoss.isBossCaveGuardian = true;
        blueBoss.guardianKey = `${cfg.id}:blue`;
        blueBoss.finalBossPhase = 1;
        blueBoss.aiState = 'aggro';
        blueBoss.maxHp = Math.round(blueBoss.maxHp * 2.7);
        blueBoss.hp = blueBoss.maxHp;
        blueBoss.attack = Math.round(blueBoss.attack * 1.45);
        blueBoss.cloakCooldown = 11;
        this.applyFinalBossVisuals(blueBoss, 'blue');
      }

      if (!greenDead) {
        const greenBoss = this.spawnWildPal('pyrohex', 60, cfg.arenaX + 42, cfg.arenaY + 1.4, cfg.arenaZ - 58, true);
        greenBoss.isBossCaveGuardian = true;
        greenBoss.guardianKey = `${cfg.id}:green`;
        greenBoss.finalBossPhase = 1;
        greenBoss.aiState = 'aggro';
        greenBoss.maxHp = Math.round(greenBoss.maxHp * 2.6);
        greenBoss.hp = greenBoss.maxHp;
        greenBoss.attack = Math.round(greenBoss.attack * 1.45);
        greenBoss.cloakCooldown = 14;
        this.applyFinalBossVisuals(greenBoss, 'green');
      }

      // If Phase 1 already cleared, immediately resume at Phase 2 (if still alive)
      if (blueDead && greenDead && !redDead) {
        this.spawnFinalBossPhase2(cfg);
      }

      // PHASE 3: Golden Lv.70 God Boss visibly seated on the Golden Throne Chair (or awake if Phase 1 & 2 cleared!)
      if (!goldDead) {
        const goldThroneBoss = this.spawnWildPal('eikthyrdeer', 70, cfg.arenaX, cfg.arenaY + 9.0, cfg.arenaZ - 148, true);
        goldThroneBoss.isBossCaveGuardian = true;
        goldThroneBoss.guardianKey = `${cfg.id}:gold`;
        goldThroneBoss.finalBossPhase = 3;
        const wakeNow = blueDead && greenDead && redDead;
        goldThroneBoss.throneLocked = !wakeNow;
        goldThroneBoss.aiState = wakeNow ? 'aggro' : 'wander';
        goldThroneBoss.maxHp = Math.round(goldThroneBoss.maxHp * 4.5);
        goldThroneBoss.hp = goldThroneBoss.maxHp;
        goldThroneBoss.attack = Math.round(goldThroneBoss.attack * 2.1);
        this.applyFinalBossVisuals(goldThroneBoss, 'gold');
      }
      return;
    }
    if (cfg.secondarySpeciesId && cfg.secondaryLevel) {
      // Twin Colosseum Guardians (spawn ONLY the guardian(s) NOT yet defeated/captured on this device!)
      const offsetX = cfg.id === 'cave_cathedral' ? 68 : 22;
      const offsetZ = cfg.id === 'cave_cathedral' ? -82 : -48;
      if (!defeatedGuardians.has(`${cfg.id}:left`)) {
        const leftBoss = this.spawnWildPal(
          cfg.secondarySpeciesId,
          cfg.secondaryLevel,
          cfg.arenaX - offsetX,
          cfg.arenaY + 1.05,
          cfg.arenaZ + offsetZ,
          true
        );
        leftBoss.isBossCaveGuardian = true;
        leftBoss.guardianKey = `${cfg.id}:left`;
        leftBoss.aiState = 'aggro';
        leftBoss.maxHp = Math.round(leftBoss.maxHp * 1.65);
        leftBoss.hp = leftBoss.maxHp;
      }

      if (!defeatedGuardians.has(`${cfg.id}:right`)) {
        const rightBoss = this.spawnWildPal(
          cfg.speciesId,
          cfg.level,
          cfg.arenaX + offsetX,
          cfg.arenaY + 1.05,
          cfg.arenaZ + offsetZ,
          true
        );
        rightBoss.isBossCaveGuardian = true;
        rightBoss.guardianKey = `${cfg.id}:right`;
        rightBoss.aiState = 'aggro';
        rightBoss.maxHp = Math.round(rightBoss.maxHp * 2.1);
        rightBoss.hp = rightBoss.maxHp;
      }
      return;
    }

    const boss = this.spawnWildPal(
      cfg.speciesId,
      cfg.level,
      cfg.arenaX,
      cfg.arenaY + 0.2,
      cfg.arenaZ - 14,
      true
    );
    boss.isBossCaveGuardian = true;
    boss.aiState = 'aggro';

    const minionPool: Partial<Record<PalSpeciesId, PalSpeciesId>> = {
      anubis: 'mau',
      mammorest: 'eikthyrdeer',
      penking: 'pengullet',
      grizzbolt: 'celaray_lux',
      eye_of_cthulhu: 'demon_eye',
      sibelyx_primo: 'jolthog_cryst',
      fuack_ignis: 'red_slime',
    };
    const minionSp = minionPool[cfg.speciesId] ?? 'hoocrates';
    const guardLv = Math.max(4, cfg.level - 6);
    [-9, 9].forEach((ox) => {
      const g = this.spawnWildPal(
        minionSp,
        guardLv,
        cfg.arenaX + ox,
        cfg.arenaY + 0.2,
        cfg.arenaZ - 9,
        false
      );
      g.isBossCaveGuardian = true;
      g.aiState = 'aggro';
    });
  }

  private ensureNearbyBiomePals(
    playerPos: THREE.Vector3,
    world: Archipelago,
    isNight: boolean,
    basePalboxPos: { x: number; z: number } | null = null,
    baseBuilder: BaseBuilder | null = null
  ) {
    if (Math.abs(playerPos.z - 48000) < 520) return;

    const isInsidePlayerBase = (x: number, z: number) =>
      Boolean(
        (basePalboxPos && Math.hypot(x - basePalboxPos.x, z - basePalboxPos.z) < BASE_TERRITORY_RADIUS) ||
          (baseBuilder &&
            (baseBuilder.isPointInsideSealedYard(x, z) || baseBuilder.isNearAnyStructure(x, z, 5.5)))
      );

    if (basePalboxPos) {
      this.evictForeignPalsFromBase(basePalboxPos, world);
    }

    // 1. Prune distant dynamic-streamed Pals cleanly
    for (let i = this.worldPals.length - 1; i >= 0; i--) {
      const p = this.worldPals[i];
      if (!p.isDynamicStream || p.aiState === 'aggro' || p.hiddenForCapture) continue;
      if (p.pos.distanceToSquared(playerPos) > 165 * 165) {
        this.group.remove(p.rig.root);
        disposeNonSharedObject(p.rig.root);
        this.worldPals.splice(i, 1);
      }
    }

    // Spawn night-exclusive glowing nocturnal Pals (Daedream, Gold Kitty, Ink Squid) when night falls
    if (isNight) {
      let nearbyNocturnal = 0;
      for (let i = 0; i < this.worldPals.length; i++) {
        const w = this.worldPals[i];
        if (
          !w.isDead &&
          (w.speciesId === 'daedream' || w.speciesId === 'shadow_cat' || w.speciesId === 'gloopie') &&
          w.pos.distanceToSquared(playerPos) < 110 * 110
        ) {
          nearbyNocturnal++;
        }
      }
      if (nearbyNocturnal < 4) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 24 + Math.random() * 36;
        const dx = playerPos.x + Math.cos(ang) * dist;
        const dz = playerPos.z + Math.sin(ang) * dist;
        const gy = world.getGroundHeight(dx, dz);
        if (gy >= 1.2 && gy <= 40 && Math.hypot(dx, dz - 42) > 18 && !isInsidePlayerBase(dx, dz)) {
          const bwNight = getBiomeWeights(dx, dz);
          const nearShore = gy <= 4.2 || bwNight.zephyr > 0.35 || bwNight.jade > 0.35;
          const nightChoice: PalSpeciesId = nearShore
            ? Math.random() < 0.55
              ? 'gloopie'
              : 'shadow_cat'
            : Math.random() < 0.45
            ? 'shadow_cat'
            : Math.random() < 0.5
            ? 'gloopie'
            : 'daedream';
          const lv = clampWildLevel(
            nightChoice,
            6 + Math.floor(Math.random() * 7),
            false,
            false
          );
          const dd = this.spawnWildPal(nightChoice, lv, dx, gy, dz, false);
          dd.isDynamicStream = true;
          dd.zonePool = [nightChoice];
          dd.levelRange = [6, 13];
        }
      }
    }

    // 2. Check nearby density within 95m
    let nearbyCount = 0;
    let hasNearbyBoss = false;
    for (let i = 0; i < this.worldPals.length; i++) {
      const p = this.worldPals[i];
      if (p.isDead || p.hiddenForCapture) continue;
      const dSq = p.pos.distanceToSquared(playerPos);
      if (dSq < 95 * 95) nearbyCount++;
      if (p.isAlpha && dSq < 155 * 155) hasNearbyBoss = true;
    }

    const desiredNearby = this.lowSpecMode ? 6 : 10;
    if (nearbyCount >= desiredNearby) return;

    const biomeTiers: Record<
      string,
      { small: PalSpeciesId[]; medium: PalSpeciesId[]; boss: PalSpeciesId[] }
    > = {
      emerald: {
        small: isNight
          ? ['lamball', 'chikipi', 'cattiva', 'cremis', 'daedream', 'shadow_cat', 'gloopie', 'vixy', 'green_slime', 'lifmunk']
          : ['lamball', 'chikipi', 'cattiva', 'cremis', 'vixy', 'green_slime', 'lifmunk'],
        medium: isNight
          ? ['melpaca', 'eikthyrdeer', 'dinossom', 'foxparks', 'daedream', 'shadow_cat', 'gloopie', 'tanzee', 'beakon', 'mossanda_lux']
          : ['melpaca', 'eikthyrdeer', 'dinossom', 'lifmunk', 'foxparks', 'tanzee', 'beakon', 'vanwyrm', 'ragnahawk', 'mossanda_lux'],
        boss: ['mammorest', 'dinossom', 'knocklem', 'kingpaca', 'mossanda_lux'],
      },
      zephyr: {
        small: isNight
          ? ['lamball', 'cattiva', 'lifmunk', 'vixy', 'gloopie']
          : ['lamball', 'cattiva', 'lifmunk', 'vixy', 'cremis'],
        medium: isNight
          ? ['fenglope', 'ragnahawk', 'beakon', 'gloopie', 'mossanda_lux']
          : ['fenglope', 'ragnahawk', 'beakon', 'vanwyrm', 'mossanda_lux'],
        boss: ['fenglope', 'mossanda_lux', 'kingpaca'],
      },
      jade: {
        small: isNight
          ? ['tanzee', 'lifmunk', 'gumoss', 'herbil', 'clovee', 'gloopie']
          : ['tanzee', 'lifmunk', 'gumoss', 'herbil', 'clovee'],
        medium: isNight
          ? ['gorirat', 'dinossom', 'eikthyrdeer', 'daedream', 'gloopie', 'shadow_cat']
          : ['gorirat', 'dinossom', 'eikthyrdeer', 'tanzee'],
        boss: ['gorirat', 'mammorest', 'knocklem'],
      },
      desert: {
        small: isNight ? ['pupperai', 'mau', 'rushoar', 'shadow_cat'] : ['pupperai', 'mau', 'rushoar'],
        medium: isNight ? ['fenglope', 'anubis', 'vanwyrm', 'ragnahawk', 'knocklem', 'shadow_cat'] : ['fenglope', 'anubis', 'vanwyrm', 'ragnahawk', 'knocklem'],
        boss: ['anubis', 'knocklem', 'kingpaca'],
      },
      twilight: {
        small: isNight
          ? ['depresso', 'daedream', 'shadow_cat', 'gloopie', 'hoocrates', 'purple_slime', 'illuminant_slime', 'cave_bat']
          : ['depresso', 'hoocrates', 'purple_slime', 'illuminant_slime', 'cave_bat'],
        medium: isNight
          ? ['nox', 'selyne', 'shadow_cat', 'gloopie', 'croajiro_noct', 'daedream', 'illuminant_bat', 'demon_eye', 'enchanted_sword']
          : ['nox', 'croajiro_noct', 'illuminant_bat', 'demon_eye', 'enchanted_sword'],
        boss: ['eye_of_cthulhu', 'selyne', 'anubis'],
      },
      cinder: {
        small: ['foxparks', 'rooby', 'flambelle', 'red_slime'],
        medium: ['vanwyrm', 'ragnahawk', 'fuack_ignis', 'tanzee_ignis', 'blazamut'],
        boss: ['blazamut', 'jormuntide_ignis', 'vanwyrm'],
      },
      frost: {
        small: ['pengullet', 'fuack', 'celaray', 'jolthog_cryst', 'mau_cryst', 'lapure', 'teafant', 'chillet_frost'],
        medium: ['pengullet_lux', 'croajiro', 'celaray_lux', 'sibelyx', 'selyne', 'azurobe', 'reindrix_frost', 'chillet_frost'],
        boss: ['frost_whale', 'frost_shadowbeak', 'quivern', 'selyne', 'reindrix_frost', 'cryolinx_frost', 'chillet_frost', 'jormuntide', 'penking', 'sibelyx_primo', 'kingpaca_cryst'],
      },
    };

    const needed = Math.min(4, desiredNearby - nearbyCount);
    let spawnedThisPass = 0;
    while (spawnedThisPass < needed) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 30 + Math.random() * 52;
      const sx = playerPos.x + Math.cos(ang) * dist;
      const sz = playerPos.z + Math.sin(ang) * dist;
      const gy = world.getGroundHeight(sx, sz);
      if (gy < 1.35 || gy > 42) {
        spawnedThisPass++;
        continue;
      }
      if (
        Math.hypot(sx, sz - 42) < 18 ||
        Math.hypot(sx - OASIS_SANCTUARY_X, sz - OASIS_SANCTUARY_Z) < 120 ||
        isInsidePlayerBase(sx, sz)
      ) {
        spawnedThisPass++;
        continue;
      }

      const bw = getBiomeWeights(sx, sz);
      let dominantBiome = 'emerald';
      let bestW = bw.emerald;
      (Object.keys(bw) as (keyof typeof bw)[]).forEach((bk) => {
        if (bw[bk] > bestW) {
          bestW = bw[bk];
          dominantBiome = bk;
        }
      });

      const tiers = biomeTiers[dominantBiome] ?? biomeTiers.emerald;
      const isl = getIslandAtWorldPos(sx, sz);
      const nearStarter = Math.hypot(sx, sz - 34) < 110;

      const roll = Math.random();
      const spawnBoss = !hasNearbyBoss && !nearStarter && roll < 0.08;
      const pool = spawnBoss
        ? tiers.boss
        : roll < 0.74 || nearStarter
        ? tiers.small
        : tiers.medium;
      const sp = pool[Math.floor(Math.random() * pool.length)];
      const minLv = nearStarter ? 1 : isl.levelRange[0];
      const maxLv = nearStarter ? 4 : isl.levelRange[1];
      const rawLvl = spawnBoss
        ? maxLv + 4 + Math.floor(Math.random() * 5)
        : minLv + Math.floor(Math.random() * Math.max(1, maxLv - minLv + 1));
      const lvl = clampWildLevel(sp, rawLvl, spawnBoss, nearStarter);

      // Spawn small species herds (2-3) for natural grouping rather than isolated random chaos
      const packSize = spawnBoss ? 1 : Math.min(needed - spawnedThisPass, 2 + (Math.random() < 0.35 ? 1 : 0));
      for (let m = 0; m < packSize; m++) {
        const ox = m === 0 ? 0 : (Math.random() - 0.5) * 8;
        const oz = m === 0 ? 0 : (Math.random() - 0.5) * 8;
        const px = sx + ox;
        const pz = sz + oz;
        if (isInsidePlayerBase(px, pz)) continue;
        const py = world.getGroundHeight(px, pz);
        if (py < 1.1) continue;
        const spawned = this.spawnWildPal(sp, lvl, px, py, pz, spawnBoss && m === 0);
        spawned.isDynamicStream = true;
        spawned.homePos.set(sx, gy, sz);
        spawned.zonePool = [sp];
        spawned.levelRange = [clampWildLevel(sp, minLv, spawnBoss, nearStarter), lvl];
      }
      if (spawnBoss) hasNearbyBoss = true;
      spawnedThisPass += Math.max(1, packSize);
    }
  }

  private getSkillCombatBand(caster: ActiveWorldPal): {
    desiredDist: number;
    minDist: number;
    maxCastDist: number;
  } {
    const spec = PAL_SPECIES[caster.speciesId];
    const skills = spec.activeSkills && spec.activeSkills.length > 0 ? spec.activeSkills : [];
    const sk = skills[0];
    if (!sk) {
      return { desiredDist: 20, minDist: 13.5, maxCastDist: 38 };
    }
    const lower = sk.name.toLowerCase();
    const isDash =
      lower.includes('roly poly') ||
      lower.includes('charge') ||
      lower.includes('rush') ||
      lower.includes('uppercut') ||
      lower.includes('flurry') ||
      lower.includes('slam') ||
      lower.includes('slide') ||
      lower.includes('tempest');
    if (isDash) {
      return { desiredDist: 14, minDist: 8.5, maxCastDist: 30 };
    }
    if (caster.speciesId === 'pyrohex' || caster.speciesId === 'aetherjet') {
      return { desiredDist: 48, minDist: 32, maxCastDist: 92 };
    }
    const rawMax = Math.max(1400, sk.rangeMax || 2200) / 80;
    const maxCastDist = THREE.MathUtils.clamp(rawMax, 30, 58);
    const desiredDist = THREE.MathUtils.clamp(maxCastDist * 0.72, 20, 38);
    return {
      desiredDist,
      minDist: desiredDist * 0.68,
      maxCastDist,
    };
  }

  private findDryGroundPos(
    world: Archipelago,
    x: number,
    z: number,
    centerX: number,
    centerZ: number
  ): { x: number; y: number; z: number } {
    let px = x;
    let pz = z;
    let gy = world.getGroundHeight(px, pz);
    if (gy < 0.7) {
      px = (x + centerX) * 0.5;
      pz = (z + centerZ) * 0.5;
      gy = world.getGroundHeight(px, pz);
    }
    return {
      x: px,
      y: Math.max(0.8, gy),
      z: pz,
    };
  }

  private spawnHerdCluster(
    world: Archipelago,
    species: PalSpeciesId,
    count: number,
    cx: number,
    cz: number,
    lvlMin: number,
    lvlMax: number,
    spread = 11,
    alphaLeader = false
  ) {
    const center = this.findDryGroundPos(world, cx, cz, cx, cz);
    for (let i = 0; i < count; i++) {
      const ang = (i / Math.max(1, count)) * Math.PI * 2 + 0.35;
      const rad = i === 0 ? 0 : spread * (0.45 + Math.random() * 0.55);
      const hx = center.x + Math.cos(ang) * rad;
      const hz = center.z + Math.sin(ang) * rad;
      const hy = world.getGroundHeight(hx, hz);
      const pos = hy >= 0.8 ? { x: hx, y: hy, z: hz } : center;
      const isAlpha = alphaLeader && i === 0;
      const rawLvl = isAlpha
        ? lvlMax + 3
        : lvlMin + Math.floor(Math.random() * Math.max(1, lvlMax - lvlMin + 1));
      const lvl = clampWildLevel(species, rawLvl, isAlpha, lvlMax <= 5);
      const pal = this.spawnWildPal(species, lvl, pos.x, pos.y, pos.z, isAlpha);
      pal.homePos.set(center.x, center.y, center.z);
      pal.zonePool = [species];
      pal.levelRange = [clampWildLevel(species, lvlMin, isAlpha, lvlMax <= 5), lvl];
    }
  }

  private spawnSkyDragonPeakToRiver(
    world: Archipelago,
    level: number,
    peakX: number,
    peakZ: number,
    riverX: number,
    riverZ: number,
    radius = 28
  ) {
    const ang = Math.random() * Math.PI * 2;
    const fx = peakX + Math.cos(ang) * radius;
    const fz = peakZ + Math.sin(ang) * radius;
    const fy = Math.max(8, world.getGroundHeight(fx, fz)) + 18;
    const pal = this.spawnWildPal('sky_dragon', level, fx, fy, fz, false);
    pal.isSkyFlyer = true;
    pal.flyCenterX = peakX;
    pal.flyCenterZ = peakZ;
    pal.flyRadius = radius;
    pal.flyAngle = ang;
    pal.flySpeed = 0.28;
    pal.flyAlt = 18;
    pal.flyDrinkCenterX = riverX;
    pal.flyDrinkCenterZ = riverZ;
    pal.flyState = 'soar';
    pal.flyPhaseTimer = 11 + Math.random() * 7;
    pal.flyDrinkTimer = 0;
    pal.homePos.set(peakX, fy, peakZ);
    pal.zonePool = ['sky_dragon'];
    pal.levelRange = [level - 1, level + 2];
  }

  private spawnInitialArchipelagoPals(world: Archipelago) {
    // Starter Emerald Island structured food-matched herds & strays
    // Berry & Apple Meadow Herds
    this.spawnHerdCluster(world, 'lamball', 4, 48, 42, 1, 3, 9);
    this.spawnHerdCluster(world, 'chikipi', 4, -50, 46, 1, 3, 9);
    this.spawnHerdCluster(world, 'cattiva', 3, 68, -64, 2, 4, 8);
    this.spawnHerdCluster(world, 'cremis', 3, -72, -38, 2, 4, 8);
    // Fish-rich Jade Pond Shoreline Herd (Water/Ice Pals moved to Snow Ring!)
    this.spawnHerdCluster(world, 'tanzee', 3, JADE_POND_X + 26, JADE_POND_Z + 22, 6, 9, 10);
    // Mushroom Forest Herd
    this.spawnHerdCluster(world, 'tanzee', 3, -76, -120, 6, 9, 10);
    // Highland Ridge & Overworld Herds (neutral until attacked!)
    this.spawnHerdCluster(world, 'eikthyrdeer', 3, -134, -116, 10, 14, 11, true);
    this.spawnHerdCluster(world, 'dinossom', 2, -260, -280, 10, 15, 12, true);
    this.spawnHerdCluster(world, 'knocklem', 2, 230, -260, 16, 22, 12, true);
    // Twin Titan Bosses inside the Colossal Cavern Hall (-320, 320) — plenty of arena space to fight!
    this.spawnHerdCluster(world, 'gorirat', 2, -320, 320, 16, 20, 22, true);
    this.spawnHerdCluster(world, 'mossanda_lux', 2, -195, -340, 16, 22, 11, true);
    // Winged Beakons & Vanwyrms soaring across Island 1
    this.spawnAmbientFlyer(world, 'beakon', 12, -240, -180, 38, 18, 0.7);
    this.spawnAmbientFlyer(world, 'vanwyrm', 15, -310, 210, 36, 21, 3.8);

    // Suncrest Boss Peak (Golden Sandstone Mountain at 240, 95) — Flying Bosses & Guards!
    const gmToWorld = (lx: number, lz: number): [number, number] => [
      GOLD_MOUNTAIN_X + lx * 0.961 + lz * -0.276,
      GOLD_MOUNTAIN_Z - lx * -0.276 + lz * 0.961,
    ];
    const [b1x, b1z] = gmToWorld(-4, -6);
    const b1y = Math.max(50, world.getGroundHeight(b1x, b1z));
    const bossVanwyrm = this.spawnWildPal('vanwyrm', 37, b1x, b1y, b1z, true);
    bossVanwyrm.respawnTimer = 60;

    const [b2x, b2z] = gmToWorld(10, -2);
    const b2y = Math.max(50, world.getGroundHeight(b2x, b2z));
    const bossRagnahawk = this.spawnWildPal('ragnahawk', 35, b2x, b2y, b2z, true);
    bossRagnahawk.respawnTimer = 60;

    // Tier 3 & West Overhang Winged Sentinels
    const [g1x, g1z] = gmToWorld(-14, 10);
    this.spawnWildPal('beakon', 28, g1x, Math.max(36, world.getGroundHeight(g1x, g1z)), g1z, false);
    const [g2x, g2z] = gmToWorld(22, -6);
    this.spawnWildPal('vanwyrm', 26, g2x, Math.max(36, world.getGroundHeight(g2x, g2z)), g2z, false);
    const [g3x, g3z] = gmToWorld(-62, 8);
    this.spawnWildPal('vanwyrm', 22, g3x, Math.max(12, world.getGroundHeight(g3x, g3z)), g3z, false);
    const [g4x, g4z] = gmToWorld(30, 8);
    this.spawnWildPal('ragnahawk', 24, g4x, Math.max(24, world.getGroundHeight(g4x, g4z)), g4z, false);

    // Low-altitude Boss Flyers circling the Golden Summit Pinnacle
    this.spawnAmbientFlyer(world, 'ragnahawk', 30, GOLD_MOUNTAIN_X, GOLD_MOUNTAIN_Z, 28, 8, 1.1);
    this.spawnAmbientFlyer(world, 'sky_dragon', 32, GOLD_MOUNTAIN_X, GOLD_MOUNTAIN_Z, 34, 11, 4.2);
    // Nocturnal Night-Only Guardians (hidden cleanly in daylight, glowing at night!)
    this.spawnHerdCluster(world, 'shadow_cat', 2, 76, -98, 7, 11, 9);
    this.spawnHerdCluster(world, 'gloopie', 2, JADE_POND_X - 18, JADE_POND_Z - 22, 7, 11, 8);
    const mamY = Math.max(1.2, world.getGroundHeight(-18, -148));
    this.spawnWildPal('mammorest', 18, -18, mamY, -148, true);
    // Visible giant & electric Pals roaming closer to Starter Beach & Green Village highlands (trimmed for silky FPS!)
    const nearMamY = Math.max(1.4, world.getGroundHeight(-52, -72));
    this.spawnWildPal('mammorest', 14, -52, nearMamY, -72, true);
    const gz1Y = Math.max(1.4, world.getGroundHeight(72, -88));
    this.spawnWildPal('grizzbolt', 16, 72, gz1Y, -88, false);

    // LV.60 GRAND VILLAGE GUARDIAN GRIZZBOLT perched atop the Giant Banyan Tree at Amber Pine Lake!
    const banyanX = SW_PINE_LAKE_X - 104;
    const banyanZ = SW_PINE_LAKE_Z - 14;
    const perchY = 26.5;
    const landX = banyanX + 18;
    const landZ = banyanZ + 12;
    const landY = Math.max(1.6, world.getGroundHeight(landX, landZ));
    const guardian = this.spawnWildPal('grizzbolt', 60, banyanX, perchY, banyanZ, true);
    guardian.isVillageGuardian = true;
    guardian.bossTier = 'guardian';
    guardian.guardianState = 'perched';
    guardian.guardianPerchPos = new THREE.Vector3(banyanX, perchY, banyanZ);
    guardian.guardianLandPos = new THREE.Vector3(landX, landY, landZ);
    guardian.homePos.set(landX, landY, landZ);
    guardian.maxHp = Math.max(guardian.maxHp, 16500);
    guardian.hp = guardian.maxHp;
    guardian.attack = Math.max(guardian.attack, 320);
    guardian.maxEnergy = 1800;
    guardian.energy = 1800;
    guardian.rig.root.scale.setScalar(2.65);
    guardian.rig.root.position.set(banyanX, perchY, banyanZ);
    const mlY = Math.max(1.4, world.getGroundHeight(-98, -108));
    this.spawnWildPal('mossanda_lux', 15, -98, mlY, -108, false);
    const anY = Math.max(1.4, world.getGroundHeight(132, -165));
    this.spawnWildPal('anubis', 20, 132, anY, -165, false);

    // 8 Newly Added aistudio Species roaming visibly across Emerald Ruins!
    const dhY = Math.max(1.2, world.getGroundHeight(-84, -46));
    this.spawnWildPal('direhowl', 9, -84, dhY, -46, false);
    const ktY = Math.max(1.2, world.getGroundHeight(-156, -210));
    this.spawnWildPal('kitsun', 13, -156, ktY, -210, false);
    const lnY = Math.max(1.2, world.getGroundHeight(54, -142));
    this.spawnWildPal('lunaris', 12, 54, lnY, -142, false);
    const rpY = Math.max(1.2, world.getGroundHeight(198, -76));
    this.spawnWildPal('reptyro', 19, 198, rpY, -76, true);
    this.spawnAmbientFlyer(world, 'jetragon', 36, 180, -240, 46, 26, 2.2);
    const astY = Math.max(1.4, world.getGroundHeight(-210, -645));
    this.spawnWildPal('astegon', 28, -210, astY, -645, true);

    // Winged Sky Wyrm circling Emerald Ridge peak & descending to Jade Pond to drink
    this.spawnSkyDragonPeakToRiver(world, 16, -110, -140, JADE_POND_X + 18, JADE_POND_Z - 14, 26);

    // Western Waterfall Ranch (land Pals remain; Water/Ice relocated to Snow Ring!)
    this.spawnHerdCluster(world, 'lamball', 3, WATERFALL_RANCH_X - 40, WATERFALL_RANCH_Z - 15, 2, 4, 8);
    this.spawnHerdCluster(world, 'chikipi', 3, WATERFALL_RANCH_X - 36, WATERFALL_RANCH_Z - 12, 2, 4, 7);
    this.spawnHerdCluster(world, 'eikthyrdeer', 2, WATERFALL_RANCH_X - 42, WATERFALL_RANCH_Z - 18, 5, 8, 7);
    this.spawnHerdCluster(world, 'cattiva', 2, WATERFALL_RANCH_X - 33, WATERFALL_RANCH_Z - 14, 3, 6, 7);

    // ALL 7 Uploaded Ice Bosses & Relocated Water/Ice Pals across the Snow Ring Continent!
    this.spawnSnowRingBosses(world);

    // Grey Rock & Yellow Mud Mountains — flying Pals perch & sit right outside the caves for easy capture!
    const mudSpeciesPool: [PalSpeciesId, PalSpeciesId, number][] = [
      ['beakon', 'vanwyrm', 11],
      ['vanwyrm', 'beakon', 15],
      ['ragnahawk', 'vanwyrm', 19],
      ['ragnahawk', 'jetragon', 24],
    ];
    MUD_ROCK_MOUNTAINS.forEach((m, idx) => {
      const perch = getMudRockMountainPerchPos(m);
      const [primarySp, secondSp, lv] = mudSpeciesPool[idx % mudSpeciesPool.length];
      const py = Math.max(2, world.getGroundHeight(perch.x, perch.z));
      // Flyer 1 starts sitting/perched right on the yellow-mud ledge outside the cave!
      const p1 = this.spawnAmbientFlyer(world, primarySp, lv, m.x, m.z, 34, 14, idx * 1.1);
      p1.flyPerchPos = new THREE.Vector3(perch.x - 3.6, py, perch.z + 2.2);
      p1.flyState = 'perch';
      p1.flyPerchTimer = 14 + idx * 2;
      p1.pos.copy(p1.flyPerchPos);
      p1.rig.root.position.copy(p1.pos);
      // Flyer 2 orbits nearby and descends to rest on the other side of the ledge
      const p2 = this.spawnAmbientFlyer(world, secondSp, Math.max(6, lv - 2), m.x, m.z, 40, 17, idx * 1.1 + Math.PI);
      const p2x = perch.x + 4.4;
      const p2z = perch.z - 1.5;
      p2.flyPerchPos = new THREE.Vector3(p2x, Math.max(2, world.getGroundHeight(p2x, p2z)), p2z);
      p2.flyState = idx === 0 ? 'perch' : 'soar';
      p2.flyPerchTimer = 12 + idx;
      p2.flyPhaseTimer = 7 + idx * 1.5;
      if (p2.flyState === 'perch') {
        p2.pos.copy(p2.flyPerchPos);
        p2.rig.root.position.copy(p2.pos);
      }
    });

    // Starter Island Stranger Jail Camps & Egg Nest Guardians
    this.spawnStrangerGuards(world, false);
    this.spawnEggGuardiansForWorld(world, false);
  }

  public spawnStarterAmbientLife(playerPos: THREE.Vector3, world: Archipelago) {
    for (let i = this.worldPals.length - 1; i >= 0; i--) {
      if (this.worldPals[i].isIntroPal) {
        this.group.remove(this.worldPals[i].rig.root);
        disposeNonSharedObject(this.worldPals[i].rig.root);
        this.worldPals.splice(i, 1);
      }
    }

    // Gentle sky flyers gliding high above the starter cove & colonnade ruins
    const flyers: { species: PalSpeciesId; cx: number; cz: number; r: number; ang: number; spd: number; alt: number }[] = [
      { species: 'celaray', cx: -6, cz: 32, r: 22, ang: 0.4, spd: 0.32, alt: 16.5 },
      { species: 'celaray', cx: -6, cz: 26, r: 27, ang: 2.5, spd: 0.28, alt: 19.2 },
      { species: 'hoocrates', cx: -10, cz: 38, r: 16, ang: 4.1, spd: 0.38, alt: 14.2 },
      { species: 'sky_dragon', cx: 12, cz: -42, r: 28, ang: 1.4, spd: 0.24, alt: 22.0 },
    ];
    for (const f of flyers) {
      const fx = f.cx + Math.cos(f.ang) * f.r;
      const fz = f.cz + Math.sin(f.ang) * f.r;
      const fy = Math.max(6, world.getGroundHeight(fx, fz)) + f.alt;
      const pal = this.spawnWildPal(f.species, f.species === 'sky_dragon' ? 14 : 2, fx, fy, fz, false);
      pal.isIntroPal = true;
      pal.isSkyFlyer = true;
      pal.flyCenterX = f.cx;
      pal.flyCenterZ = f.cz;
      pal.flyRadius = f.r;
      pal.flyAngle = f.ang;
      pal.flySpeed = f.spd;
      pal.flyAlt = f.alt;
      pal.flyState = 'soar';
      if (f.species === 'sky_dragon') {
        pal.flyDrinkCenterX = JADE_POND_X + 12;
        pal.flyDrinkCenterZ = JADE_POND_Z - 12;
        pal.flyPhaseTimer = 14;
      }
      pal.mood = 'playful';
      pal.zonePool = [f.species];
      pal.levelRange = [1, 3];
    }

    // Playful friends strolling naturally around the starter green glade (no overlapping)
    const coveFriends: { species: PalSpeciesId; dx: number; dz: number }[] = [
      { species: 'lamball', dx: -8.5, dz: -9.0 },
      { species: 'chikipi', dx: 7.8, dz: -7.5 },
      { species: 'cattiva', dx: 5.2, dz: -13.5 },
      { species: 'cremis', dx: -4.5, dz: -14.2 },
    ];
    for (const cf of coveFriends) {
      const x = playerPos.x + cf.dx;
      const z = playerPos.z + cf.dz;
      const gy = Math.max(1.2, world.getGroundHeight(x, z));
      const pal = this.spawnWildPal(cf.species, 1, x, gy, z, false);
      pal.isIntroPal = true;
      pal.aiState = 'wander';
      pal.mood = 'playful';
      pal.moodTimer = 14;
      pal.homePos.set(x, gy, z);
      pal.wanderTarget.set(x + (cf.dx > 0 ? -3 : 3), gy, z + 2.5);
      pal.wanderTimer = 1.4;
      pal.zonePool = [cf.species];
      pal.levelRange = [1, 2];
    }
  }

  private spawnAmbientFlyer(
    world: Archipelago,
    species: PalSpeciesId,
    level: number,
    cx: number,
    cz: number,
    radius = 32,
    alt = 18,
    angOffset = 0
  ) {
    const ang = angOffset || Math.random() * Math.PI * 2;
    const fx = cx + Math.cos(ang) * radius;
    const fz = cz + Math.sin(ang) * radius;
    const fy = Math.max(8, world.getGroundHeight(fx, fz)) + alt;
    const pal = this.spawnWildPal(species, level, fx, fy, fz, false);
    pal.isSkyFlyer = true;
    pal.flyCenterX = cx;
    pal.flyCenterZ = cz;
    pal.flyRadius = radius;
    pal.flyAngle = ang;
    pal.flySpeed = 0.27;
    pal.flyAlt = alt;
    pal.flyState = 'soar';
    pal.flyPhaseTimer = 9 + Math.random() * 8;
    const perchDist = Math.min(20, radius * 0.52);
    const px = cx + Math.cos(ang + 1.2) * perchDist;
    const pz = cz + Math.sin(ang + 1.2) * perchDist;
    pal.flyPerchPos = new THREE.Vector3(px, Math.max(1.5, world.getGroundHeight(px, pz)), pz);
    pal.homePos.set(cx, fy, cz);
    pal.zonePool = [species];
    pal.levelRange = [Math.max(1, level - 2), level + 2];
    return pal;
  }

  private spawnBanditVillageGuards(world: Archipelago, villageId: string, cx: number, cz: number, count: number, level: number) {
    for (let i = 0; i < count; i++) {
      const ang = (i / Math.max(1, count)) * Math.PI * 2 + 0.5;
      const rad = 11 + (i % 2) * 5;
      const gx = cx + Math.cos(ang) * rad;
      const gz = cz + Math.sin(ang) * rad;
      const gy = Math.max(1.2, world.getGroundHeight(gx, gz));
      const rig = createStrangerVisualRig();
      rig.root.position.set(gx, gy, gz);
      this.group.add(rig.root);

      const maxHp = Math.round(115 + level * 22);
      const atk = Math.round(16 + level * 2.5);
      this.worldPals.push({
        uid: `bandit_${villageId}_${this.nextId++}`,
        speciesId: 'kingpaca',
        level,
        hp: maxHp,
        maxHp,
        attack: atk,
        isAlpha: false,
        isStranger: true,
        region: this.activePalBuildRegion,
        campId: villageId,
        role: 'wild',
        aiState: 'wander',
        pos: new THREE.Vector3(gx, gy, gz),
        vel: new THREE.Vector3(),
        yaw: ang + Math.PI,
        homePos: new THREE.Vector3(cx, gy, cz),
        wanderTarget: new THREE.Vector3(gx, gy, gz),
        wanderTimer: 1 + Math.random() * 2,
        attackCooldown: 0.9,
        workTimer: 0,
        stunTimer: 0,
        isDead: false,
        deathFadeTimer: 0,
        rig,
        hiddenForCapture: false,
        respawnTimer: 0,
        hunger: 100,
        stamina: 100,
        maxStamina: 100,
        energy: 120,
        maxEnergy: 120,
      });
    }
  }

  private belongsToOuterPalRegion(
    x: number,
    z: number,
    region?: 'emerald_outer' | 'frostcrown' | 'cinderpeak' | 'sunspire_desert'
  ): boolean {
    if (!region) return true;
    const frostC = getCoreIslandCoords('frostcrown', 600, -7800);
    const cinderC = getCoreIslandCoords('cinderpeak', -7600, 6200);
    const desertC = getCoreIslandCoords('sunspire_desert', 8200, -2200);
    const dFrost = Math.hypot(x - frostC.x, z - frostC.z);
    const dCinder = Math.hypot(x - cinderC.x, z - cinderC.z);
    const dDesert = Math.hypot(x - desertC.x, z - desertC.z);
    const dEmerald = Math.hypot(x, z + 300);
    if (region === 'frostcrown') return dFrost <= 3600;
    if (region === 'cinderpeak') return dCinder <= 3600;
    if (region === 'sunspire_desert') return dDesert <= 3600;
    return dEmerald <= 4200 && dFrost > 3600 && dCinder > 3600 && dDesert > 3600;
  }

  private unloadPalRegion(region: 'emerald_outer' | 'frostcrown' | 'cinderpeak' | 'sunspire_desert') {
    if (!this.loadedPalRegions.has(region)) return;
    this.loadedPalRegions.delete(region);
    this.pendingPalTasks = this.pendingPalTasks.filter((t) => t.region !== region);
    for (let i = this.worldPals.length - 1; i >= 0; i--) {
      const p = this.worldPals[i];
      if (p.region === region && p.role === 'wild' && !p.isBossCaveGuardian) {
        this.group.remove(p.rig.root);
        disposeNonSharedObject(p.rig.root);
        this.worldPals.splice(i, 1);
      }
    }
  }

  private enqueuePalRegion(
    world: Archipelago,
    region: 'emerald_outer' | 'frostcrown' | 'cinderpeak' | 'sunspire_desert'
  ) {
    if (this.loadedPalRegions.has(region)) return;
    this.loadedPalRegions.add(region);

    const pushTask = (fn: () => void) => {
      this.pendingPalTasks.push({
        region,
        run: () => {
          this.activePalBuildRegion = region;
          try {
            fn();
          } finally {
            this.activePalBuildRegion = undefined;
          }
        },
      });
    };

    if (region === 'emerald_outer') {
      pushTask(() => this.spawnHerdCluster(world, 'eikthyrdeer', 3, -95, -420, 14, 18, 14));
      pushTask(() => this.spawnHerdCluster(world, 'gorirat', 3, 72, -560, 18, 24, 14, true));
      pushTask(() => this.spawnHerdCluster(world, 'grizzbolt', 2, -45, -820, 22, 28, 12, true));
      pushTask(() => this.spawnHerdCluster(world, 'mossanda_lux', 2, 65, -720, 24, 32, 12, true));
      // Goldenpine Anubis Peaks & Woodland Pine Trails (Images 1, 2 & 3!)
      pushTask(() => this.spawnHerdCluster(world, 'anubis', 3, -1320, -1080, 22, 29, 14, true));
      pushTask(() => this.spawnHerdCluster(world, 'lifmunk', 5, -1180, -960, 10, 15, 18));
      pushTask(() => this.spawnHerdCluster(world, 'melpaca', 3, 340, -340, 10, 15, 12));
      pushTask(() => this.spawnHerdCluster(world, 'jormuntide', 1, 1220, -720, 26, 34, 12, true));
      // New 4 Reference-Image Landmarks Wildlife (S Twin Falls, SW Amber Pine Valley, W Temple, NW Skyfang Spire)
      pushTask(() => {
        this.spawnHerdCluster(world, 'pengullet', 4, -52, 608, 5, 10, 16);
        this.spawnHerdCluster(world, 'fuack', 3, -108, 634, 5, 9, 14);
        this.spawnHerdCluster(world, 'lifmunk', 5, -820, 660, 7, 13, 18);
        this.spawnHerdCluster(world, 'eikthyrdeer', 3, -860, 710, 8, 14, 16);
        this.spawnHerdCluster(world, 'anubis', 2, -1060, -260, 14, 22, 12, true);
        this.spawnHerdCluster(world, 'fenglope', 2, -1040, -220, 12, 18, 12, true);
        this.spawnHerdCluster(world, 'anubis', 2, -830, -910, 18, 25, 14, true);
        this.spawnAmbientFlyer(world, 'celaray', 12, 880, -360, 32, 18, 1.4);
        // Special / rare Pals for the 4 new villages + South Harbor Village!
        this.spawnHerdCluster(world, 'foxparks', 3, -420, 740, 12, 18, 14);
        this.spawnHerdCluster(world, 'fenglope', 2, -400, 760, 15, 21, 14, true);
        this.spawnAmbientFlyer(world, 'beakon', 22, -1160, -680, 34, 18, 0.8);
        this.spawnHerdCluster(world, 'melpaca', 3, -1160, -660, 14, 20, 14);
        this.spawnHerdCluster(world, 'daedream', 3, -620, -1190, 16, 22, 14);
        this.spawnHerdCluster(world, 'foxparks', 3, 220, 880, 14, 20, 16);
        this.spawnHerdCluster(world, 'lamball', 3, -320, 1020, 12, 18, 14);
      });
      // Slanted Jagged Monolith Plain & Coastal SW/W/NW Sandstone Water Island Flyers (Images 2 & 3!)
      pushTask(() => this.spawnHerdCluster(world, 'foxparks', 3, SLANTED_SPIRE_X + 18, SLANTED_SPIRE_Z + 44, 8, 13, 12));
      pushTask(() => this.spawnHerdCluster(world, 'fenglope', 2, SLANTED_SPIRE_X - 18, SLANTED_SPIRE_Z + 38, 12, 16, 12, true));
      pushTask(() => this.spawnHerdCluster(world, 'anubis', 2, SLANTED_SPIRE_X + 4, SLANTED_SPIRE_Z + 12, 18, 24, 10, true));
      pushTask(() => {
        this.spawnAmbientFlyer(world, 'vanwyrm', 19, -460, 360, 38, 22, 0.5);
        this.spawnAmbientFlyer(world, 'vanwyrm', 22, -790, -90, 42, 24, 2.1);
        this.spawnAmbientFlyer(world, 'vanwyrm', 23, -640, -560, 40, 23, 3.8);
        this.spawnAmbientFlyer(world, 'beakon', 20, SLANTED_SPIRE_X, SLANTED_SPIRE_Z, 44, 26, 1.3);
        this.spawnAmbientFlyer(world, 'vanwyrm', 20, -1650, 880, 42, 20, 0.3);
        this.spawnAmbientFlyer(world, 'vanwyrm', 21, -1620, 910, 34, 24, 3.1);
        this.spawnAmbientFlyer(world, 'ragnahawk', 21, -980, -1550, 46, 22, 1.2);
        this.spawnAmbientFlyer(world, 'beakon', 19, -980, -1550, 38, 18, 4.4);
        this.spawnAmbientFlyer(world, 'sky_dragon', 24, 620, 480, 48, 24, 2.5);
        this.spawnAmbientFlyer(world, 'vanwyrm', 19, 1380, 980, 44, 22, 1.4);
        this.spawnAmbientFlyer(world, 'beakon', 22, 1380, 980, 40, 25, 4.1);
        this.spawnAmbientFlyer(world, 'beakon', 18, 360, -340, 36, 19, 0.9);
        this.spawnAmbientFlyer(world, 'beakon', 20, 1250, -750, 40, 20, 2.2);
        this.spawnAmbientFlyer(world, 'ragnahawk', 22, 1250, -750, 44, 23, 5.1);
      });
      // Hostile Syndicate Outposts inside Emerald Continent
      pushTask(() => this.spawnBanditVillageGuards(world, 'crimson_outpost', -1650, 880, 4, 15));
      pushTask(() => this.spawnBanditVillageGuards(world, 'westbridge_stockade', -680, 240, 3, 10));
    } else if (region === 'frostcrown') {
      const fro = getCoreIslandCoords('frostcrown', 600, -7800);
      pushTask(() => this.spawnHerdCluster(world, 'pengullet', 4, FROST_LAKE_X + 36, FROST_LAKE_Z + 18, 18, 25, 14));
      pushTask(() => this.spawnHerdCluster(world, 'fuack', 3, FROST_LAKE_X - 38, FROST_LAKE_Z - 24, 18, 24, 12));
      pushTask(() => this.spawnHerdCluster(world, 'jormuntide', 1, FROST_LAKE_X + 12, FROST_LAKE_Z - 14, 30, 38, 10, true));
      pushTask(() => this.spawnHerdCluster(world, 'jolthog_cryst', 4, fro.x - 160, fro.z + 140, 22, 28, 14));
      pushTask(() => this.spawnHerdCluster(world, 'lapure', 3, fro.x + 180, fro.z - 120, 22, 28, 14));
      pushTask(() => this.spawnHerdCluster(world, 'sibelyx', 3, FROST_LAKE_X + 42, FROST_LAKE_Z - 12, 28, 36, 14, true));
      pushTask(() => this.spawnHerdCluster(world, 'kingpaca_cryst', 2, fro.x + 180, fro.z - 220, 34, 42, 12, true));
      pushTask(() => this.spawnAmbientFlyer(world, 'beakon', 28, fro.x + 320, fro.z - 280, 45, 22, 1.0));
      pushTask(() => this.spawnSkyDragonPeakToRiver(world, 30, fro.x - 180, fro.z - 180, FROST_LAKE_X, FROST_LAKE_Z + 28, 36));
    } else if (region === 'cinderpeak') {
      const cin = getCoreIslandCoords('cinderpeak', -7600, 6200);
      pushTask(() => this.spawnHerdCluster(world, 'rooby', 4, cin.x - 160, cin.z + 140, 22, 30, 14));
      pushTask(() => this.spawnHerdCluster(world, 'tanzee_ignis', 4, cin.x + 160, cin.z - 140, 26, 34, 14, true));
      pushTask(() => this.spawnHerdCluster(world, 'fuack_ignis', 3, VOLCANO_X + 140, VOLCANO_Z - 95, 28, 38, 14, true));
      pushTask(() => this.spawnHerdCluster(world, 'blazamut', 2, VOLCANO_X - 140, VOLCANO_Z + 120, 34, 44, 14, true));
      pushTask(() => this.spawnHerdCluster(world, 'ragnahawk', 2, cin.x - 80, cin.z + 220, 26, 34, 16, true));
      pushTask(() => this.spawnHerdCluster(world, 'vanwyrm', 3, cin.x + 120, cin.z - 220, 28, 35, 18, true));
      pushTask(() => this.spawnHerdCluster(world, 'jormuntide_ignis', 1, VOLCANO_X + 85, VOLCANO_Z + 85, 38, 46, 12, true));
      pushTask(() => this.spawnHerdCluster(world, 'flambelle', 3, cin.x + 120, cin.z + 180, 22, 28, 12));
      pushTask(() => this.spawnHerdCluster(world, 'foxparks', 3, cin.x - 180, cin.z - 120, 20, 27, 12));
      pushTask(() => this.spawnAmbientFlyer(world, 'vanwyrm', 32, VOLCANO_X, VOLCANO_Z, 58, 26, 0.4));
      pushTask(() => this.spawnBanditVillageGuards(world, 'ashgate_stronghold', cin.x - 350, cin.z + 260, 4, 24));
      pushTask(() => this.spawnSkyDragonPeakToRiver(world, 34, VOLCANO_X - 65, VOLCANO_Z - 75, cin.x + 140, cin.z + 160, 38));
    } else if (region === 'sunspire_desert') {
      const des = getCoreIslandCoords('sunspire_desert', 8200, -2200);
      pushTask(() => this.spawnHerdCluster(world, 'pupperai', 4, DESERT_OASIS_X + 55, DESERT_OASIS_Z + 40, 18, 25, 14));
      pushTask(() => this.spawnHerdCluster(world, 'fenglope', 3, DESERT_OASIS_X - 75, DESERT_OASIS_Z - 55, 22, 29, 14, true));
      pushTask(() => this.spawnHerdCluster(world, 'rushoar', 3, des.x + 180, des.z - 160, 20, 27, 14));
      pushTask(() => this.spawnHerdCluster(world, 'anubis', 3, des.x - 180, des.z + 140, 26, 34, 14, true));
      pushTask(() => this.spawnHerdCluster(world, 'kingpaca', 2, des.x - 140, des.z - 180, 28, 34, 12, true));
      pushTask(() => this.spawnAmbientFlyer(world, 'vanwyrm', 26, des.x - 320, des.z + 240, 45, 22, 2.0));
      pushTask(() => this.spawnBanditVillageGuards(world, 'sandstone_keep', des.x - 320, des.z + 240, 4, 21));
      pushTask(() => this.spawnSkyDragonPeakToRiver(world, 28, des.x + 160, des.z + 140, DESERT_OASIS_X, DESERT_OASIS_Z, 34));
    }

    pushTask(() => this.spawnStrangerGuards(world, true, region));
    pushTask(() => this.spawnEggGuardiansForWorld(world, true, region));
  }

  public ensureOuterIslandPalsLoaded(
    world: Archipelago,
    px: number,
    pz: number,
    force = false,
    deferWork = false
  ): boolean {
    if (Math.abs(pz - 48000) < 520 && !force) return false;

    const frostC = getCoreIslandCoords('frostcrown', 600, -7800);
    const cinderC = getCoreIslandCoords('cinderpeak', -7600, 6200);
    const desertC = getCoreIslandCoords('sunspire_desert', 8200, -2200);

    const dEmerald = Math.hypot(px, pz + 300);
    const dFrost = Math.hypot(px - frostC.x, pz - frostC.z);
    const dCinder = Math.hypot(px - cinderC.x, pz - cinderC.z);
    const dDesert = Math.hypot(px - desertC.x, pz - desertC.z);

    // 1. Unload distant outer Pal regions (> 5 km) behind the player to keep memory/FPS optimal
    if (Math.abs(pz - 48000) >= 520) {
      if (dEmerald > 5000) this.unloadPalRegion('emerald_outer');
      if (dFrost > 5000) this.unloadPalRegion('frostcrown');
      if (dCinder > 5000) this.unloadPalRegion('cinderpeak');
      if (dDesert > 5000) this.unloadPalRegion('sunspire_desert');
    }

    // 2. Enqueue regions within 3.8–4.2 km ahead of the player (keep immediate spawn radius < 160m smooth)
    let queued = false;
    const originDist = Math.hypot(px, pz);
    if ((force || originDist >= 160) && dEmerald < 4200 && !this.loadedPalRegions.has('emerald_outer')) {
      this.enqueuePalRegion(world, 'emerald_outer');
      queued = true;
    }
    if (dFrost < 4200 && !this.loadedPalRegions.has('frostcrown')) {
      this.enqueuePalRegion(world, 'frostcrown');
      queued = true;
    }
    if (dCinder < 4200 && !this.loadedPalRegions.has('cinderpeak')) {
      this.enqueuePalRegion(world, 'cinderpeak');
      queued = true;
    }
    if (dDesert < 4200 && !this.loadedPalRegions.has('sunspire_desert')) {
      this.enqueuePalRegion(world, 'sunspire_desert');
      queued = true;
    }

    // 3. Execute synchronously only on teleport/restore (force=true); otherwise stagger when world builder is idle
    if (force && this.pendingPalTasks.length > 0) {
      while (this.pendingPalTasks.length > 0) {
        this.pendingPalTasks.shift()!.run();
      }
      return true;
    } else if (!deferWork && this.pendingPalTasks.length > 0) {
      this.pendingPalTasks.shift()!.run();
      return true;
    }

    return queued;
  }

  private spawnEggGuardiansForWorld(
    world: Archipelago,
    outerOnly = false,
    region?: 'emerald_outer' | 'frostcrown' | 'cinderpeak' | 'sunspire_desert'
  ) {
    for (const eg of world.worldEggs) {
      if (eg.collected) continue;
      const isStarter = Math.abs(eg.x) < 320 && Math.abs(eg.z) < 320;
      if (outerOnly ? isStarter || !this.belongsToOuterPalRegion(eg.x, eg.z, region) : !isStarter) continue;
      if (this.worldPals.some((p) => p.guardedEggId === eg.id && !p.isDead)) continue;

      const isl = getIslandAtWorldPos(eg.x, eg.z);
      const baseLv = Math.max(4, isl.levelRange[0] + 2);
      const isFlyer = eg.kind === 'wind' || eg.kind === 'common' || eg.id.includes('sky');
      const species: PalSpeciesId =
        eg.kind === 'wind'
          ? isStarter
            ? 'celaray'
            : 'sky_dragon'
          : eg.kind === 'flame'
          ? isStarter
            ? 'foxparks'
            : 'tanzee_ignis'
          : eg.kind === 'rocky'
          ? isStarter
            ? 'hoocrates'
            : 'anubis'
          : 'celaray';

      const ang = Math.random() * Math.PI * 2;
      const r = isFlyer ? 6.5 : 3.4;
      const gx = eg.x + Math.cos(ang) * r;
      const gz = eg.z + Math.sin(ang) * r;
      const groundY = Math.max(1.0, world.getGroundHeight(gx, gz));
      const gy = isFlyer ? groundY + 6.2 : groundY;
      const guardian = this.spawnWildPal(species, baseLv, gx, gy, gz, false);
      guardian.guardedEggId = eg.id;
      guardian.guardedEggPos = new THREE.Vector3(eg.x, eg.y, eg.z);
      guardian.homePos.set(eg.x, eg.y, eg.z);
      guardian.zonePool = [species];
      guardian.levelRange = [baseLv, baseLv + 3];
      if (isFlyer) {
        guardian.isSkyFlyer = true;
        guardian.flyCenterX = eg.x;
        guardian.flyCenterZ = eg.z;
        guardian.flyRadius = 6.8;
        guardian.flyAngle = ang;
        guardian.flySpeed = 0.65;
        guardian.flyAlt = 6.2;
        guardian.flyState = 'soar';
      }
    }
  }

  public triggerEggGuardians(eggId: string, playerPos: THREE.Vector3, world?: Archipelago): number {
    let count = 0;
    for (const p of this.worldPals) {
      if (p.isDead || p.hp <= 0) continue;
      if (p.guardedEggId !== eggId) continue;
      count++;
      p.isSkyFlyer = false;
      p.flyState = undefined;
      p.aiState = 'aggro';
      p.attackCooldown = 0.35;
      p.yaw = Math.atan2(playerPos.x - p.pos.x, playerPos.z - p.pos.z);
      if (world) {
        const gY = Math.max(0.4, world.getGroundHeight(p.pos.x, p.pos.z));
        if (p.pos.y > gY + 1.8) {
          p.pos.y = Math.max(gY + 0.6, p.pos.y - 3.6);
        }
      }
      this.addDamagePopup(p.pos, 'NEST GUARD!', '#f87171', 1.12);
      this.spawnBurst(p.pos, '#fb7185', 10);
    }
    return count;
  }

  private spawnStrangerGuards(
    world: Archipelago,
    outerOnly = false,
    region?: 'emerald_outer' | 'frostcrown' | 'cinderpeak' | 'sunspire_desert'
  ) {
    for (const camp of STRANGER_CAMPS) {
      const isStarterCamp = camp.id === 'camp_emerald_east' || camp.id === 'camp_emerald_west';
      if (outerOnly ? isStarterCamp || !this.belongsToOuterPalRegion(camp.x, camp.z, region) : !isStarterCamp) continue;
      for (let i = 0; i < camp.guardCount; i++) {
        const ang = (i / Math.max(1, camp.guardCount)) * Math.PI * 2 + 0.4;
        const gx = camp.x + Math.cos(ang) * 5.2;
        const gz = camp.z + Math.sin(ang) * 5.2;
        const gy = Math.max(1.2, world.getGroundHeight(gx, gz));
        const rig = createStrangerVisualRig();
        rig.root.position.set(gx, gy, gz);
        this.group.add(rig.root);

        const maxHp = Math.round(115 + camp.guardLevel * 22);
        const atk = Math.round(16 + camp.guardLevel * 2.5);
        this.worldPals.push({
          uid: `stranger_${camp.id}_${this.nextId++}`,
          speciesId: 'kingpaca',
          level: camp.guardLevel,
          hp: maxHp,
          maxHp,
          attack: atk,
          isAlpha: false,
          isStranger: true,
          region: this.activePalBuildRegion,
          campId: camp.id,
          role: 'wild',
          aiState: 'wander',
          pos: new THREE.Vector3(gx, gy, gz),
          vel: new THREE.Vector3(),
          yaw: ang + Math.PI,
          homePos: new THREE.Vector3(camp.x, gy, camp.z),
          wanderTarget: new THREE.Vector3(gx, gy, gz),
          wanderTimer: 1 + Math.random() * 2,
          attackCooldown: 0.9,
          workTimer: 0,
          stunTimer: 0,
          isDead: false,
          deathFadeTimer: 0,
          rig,
          hiddenForCapture: false,
          respawnTimer: 0,
          hunger: 100,
          stamina: 100,
          maxStamina: 100,
          energy: 120,
          maxEnergy: 120,
        });
      }
    }
  }

  public getCampGuardsAlive(campId: string): number {
    return this.worldPals.filter(
      (p) => p.isStranger && p.campId === campId && !p.isDead && p.hp > 0
    ).length;
  }

  private hasActiveWildAggro(excludeUid?: string): boolean {
    return this.worldPals.some(
      (w) =>
        w.uid !== excludeUid &&
        !w.isStranger &&
        !w.isRaider &&
        !w.isDead &&
        w.hp > 0 &&
        w.aiState === 'aggro'
    );
  }

  public spawnWildPal(
    speciesId: PalSpeciesId,
    level: number,
    x: number,
    y: number,
    z: number,
    isAlpha: boolean,
    isRaider = false,
    raidGoal?: THREE.Vector3
  ): ActiveWorldPal {
    const spec = PAL_SPECIES[speciesId];
    const mult = 1 + (level - 1) * 0.14 + (isAlpha ? 2.2 : 0);
    const maxHp = Math.round(spec.baseHp * mult);
    const atk = Math.round(spec.baseAtk * (1 + (level - 1) * 0.09 + (isAlpha ? 0.55 : 0)));
    const maxStamina = spec.statProfile?.stamina ?? 100;
    const maxEnergy = Math.round(100 + level * 4 + (spec.statProfile?.attack ?? spec.baseAtk) * 0.5);
    const rig = createPalVisualRig(speciesId, isAlpha, 1, level);
    rig.root.position.set(x, y, z);
    this.group.add(rig.root);

    const pal: ActiveWorldPal = {
      uid: `wild_${speciesId}_${this.nextId++}`,
      speciesId,
      level,
      hp: maxHp,
      maxHp,
      attack: atk,
      defense: spec.statProfile?.defense ?? Math.round(atk * 1.15),
      ivHp: Math.floor(Math.random() * 101),
      ivAtk: Math.floor(Math.random() * 101),
      ivDef: Math.floor(Math.random() * 101),
      isAlpha,
      isRaider,
      region: !isRaider ? this.activePalBuildRegion : undefined,
      role: 'wild',
      aiState: isRaider ? 'aggro' : 'wander',
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(),
      yaw: Math.random() * Math.PI * 2,
      homePos: raidGoal ? raidGoal.clone() : new THREE.Vector3(x, y, z),
      wanderTarget: raidGoal ? raidGoal.clone() : new THREE.Vector3(x, y, z),
      wanderTimer: 1 + Math.random() * 2,
      attackCooldown: 0.8,
      workTimer: 0,
      stunTimer: 0,
      isDead: false,
      deathFadeTimer: 0,
      rig,
      hiddenForCapture: false,
      respawnTimer: 0,
      hunger: 100,
      stamina: maxStamina,
      maxStamina,
      energy: maxEnergy,
      maxEnergy,
    };

    this.worldPals.push(pal);
    return pal;
  }

  public spawnWakeUpCutscenePals(playerPos: THREE.Vector3, world: Archipelago) {
    // Clear any previous intro pals first
    this.clearIntroCutscenePals();

    const quartet: { species: PalSpeciesId; dx: number; dz: number }[] = [
      { species: 'cattiva', dx: -1.1, dz: -1.5 },
      { species: 'lamball', dx: -0.35, dz: -1.85 },
      { species: 'chikipi', dx: 0.45, dz: -1.8 },
      { species: 'cremis', dx: 1.15, dz: -1.42 },
    ];

    for (const entry of quartet) {
      const x = playerPos.x + entry.dx;
      const z = playerPos.z + entry.dz;
      const gy = Math.max(0.6, world.getGroundHeight(x, z));
      const pal = this.spawnWildPal(entry.species, 1, x, gy, z, false);
      pal.isIntroPal = true;
      pal.introLocked = true;
      pal.zonePool = [entry.species];
      pal.levelRange = [1, 2];
      pal.yaw = Math.atan2(playerPos.x - x, playerPos.z - z);
      pal.rig.root.rotation.y = pal.yaw;
      pal.rig.root.rotation.x = 0;
    }
  }

  public clearIntroCutscenePals() {
    for (let i = this.worldPals.length - 1; i >= 0; i--) {
      if (this.worldPals[i].isIntroPal) {
        this.group.remove(this.worldPals[i].rig.root);
        disposeNonSharedObject(this.worldPals[i].rig.root);
        this.worldPals.splice(i, 1);
      }
    }
  }

  public scatterWakeUpCutscenePals(playerPos: THREE.Vector3) {
    let idx = 0;
    for (const p of this.worldPals) {
      if (!p.isIntroPal) continue;
      p.introLocked = false;
      p.rig.root.rotation.x = 0;
      p.aiState = 'flee';
      p.fleeTimer = 5.4;
      const spreadAngles = [-1.0, -0.35, 0.35, 1.0];
      const ang = spreadAngles[idx % spreadAngles.length] + Math.PI;
      idx++;
      p.homePos.set(
        playerPos.x + Math.sin(ang) * 32,
        p.pos.y,
        playerPos.z + Math.cos(ang) * 28
      );
      p.wanderTarget.copy(p.homePos);
      p.yaw = Math.atan2(p.pos.x - playerPos.x, p.pos.z - playerPos.z);
    }
  }

  public spawnRaidSquad(
    palboxPos: { x: number; y: number; z: number },
    world: Archipelago,
    playerLevel = 2,
    isBossNightRaid = false
  ) {
    const raidSpecies: PalSpeciesId[] = isBossNightRaid
      ? ['mammorest', 'kingpaca', 'gorirat']
      : ['kingpaca', 'eikthyrdeer', 'gorirat'];
    const baseAngle = Math.random() * Math.PI * 2;
    const goal = new THREE.Vector3(palboxPos.x, palboxPos.y, palboxPos.z);
    const count = isBossNightRaid ? (playerLevel >= 6 ? 3 : 2) : playerLevel >= 6 ? 3 : 2;

    for (let i = 0; i < count; i++) {
      const a = baseAngle + (i - 1) * 0.28;
      let sx = palboxPos.x + Math.cos(a) * 44;
      let sz = palboxPos.z + Math.sin(a) * 44;
      if (this.lastBaseBuilder) {
        const outside = this.lastBaseBuilder.getNearestPointOutsideSealedYard(sx, sz);
        if (outside) {
          sx = outside.x;
          sz = outside.z;
        }
        if (this.lastBaseBuilder.isPointInsideSealedYard(sx, sz)) continue;
      }
      const sy = world.getGroundHeight(sx, sz);
      if (sy < 0.2) continue;
      const raiderLvl = isBossNightRaid
        ? Math.max(12, Math.min(40, playerLevel + 6 + i * 2))
        : Math.max(8, Math.min(28, playerLevel + 4 + i));
      this.spawnWildPal(raidSpecies[i % raidSpecies.length], raiderLvl, sx, sy, sz, true, true, goal);
    }
  }

  public hasActiveRaiders(): boolean {
    return this.worldPals.some((p) => p.isRaider && !p.isDead && p.hp > 0);
  }

  public triggerRaidersRetreat(homePos: { x: number; y: number; z: number }) {
    for (const p of this.worldPals) {
      if (!p.isRaider || p.isDead || p.hp <= 0) continue;
      if (p.aiState !== 'retreat') {
        p.aiState = 'retreat';
        p.retreatTimer = 0;
        p.homePos.set(homePos.x, homePos.y, homePos.z);
        this.addDamagePopup(p.pos, 'Retreating!', '#94a3b8', 0.95);
      }
    }
  }

  public syncCompanions(pals: PalInstance[], playerPos: THREE.Vector3) {
    const nextUids = new Set(pals.map((p) => p.uid));
    const existingMap = new Map<string, ActiveWorldPal>();

    for (const c of this.companions) {
      if (c.linkedPalUid && nextUids.has(c.linkedPalUid)) {
        const latest = pals.find((p) => p.uid === c.linkedPalUid)!;
        if (
          latest.stars === c.stars &&
          latest.speciesId === c.speciesId &&
          (latest.fusionColorHex ?? undefined) === c.rig.fusionColorHex &&
          (latest.fusionStyleId ?? undefined) === c.rig.fusionStyleId
        ) {
          existingMap.set(c.linkedPalUid, c);
          continue;
        }
      }
      this.group.remove(c.rig.root);
      disposeNonSharedObject(c.rig.root);
    }

    const updated: ActiveWorldPal[] = [];
    pals.forEach((pal, idx) => {
      const derivedBossTier: PalInstance['bossTier'] =
        pal.bossTier ??
        (pal.isAlpha || pal.speciesId === 'pyrohex' || pal.speciesId === 'aetherjet'
          ? pal.speciesId === 'pyrohex' || pal.speciesId === 'aetherjet' || pal.level >= 50
            ? 'guardian'
            : 'alpha'
          : undefined);
      const isBossComp = Boolean(pal.isCapturedBoss || pal.isAlpha || derivedBossTier || pal.level >= 40);
      const bossEnergyMult =
        derivedBossTier === 'god' ? 3.0 : derivedBossTier === 'guardian' ? 2.6 : isBossComp ? 2.2 : 1.0;
      const baseMaxEnergy = pal.maxEnergy ?? Math.round(100 + pal.level * 4 + pal.attack * 0.5);
      const scaledMaxEnergy = Math.max(baseMaxEnergy, Math.round((100 + pal.level * 4 + pal.attack * 0.5) * bossEnergyMult));

      const kept = existingMap.get(pal.uid);
      if (kept) {
        kept.level = pal.level;
        kept.rig.level = pal.level;
        kept.hp = pal.hp;
        kept.maxHp = pal.maxHp;
        kept.attack = pal.attack;
        kept.defense = pal.defense ?? PAL_SPECIES[pal.speciesId].statProfile?.defense ?? 84;
        kept.stars = pal.stars;
        kept.hunger = pal.hunger ?? kept.hunger;
        kept.isDead = pal.hp <= 0;
        kept.isCapturedBoss = isBossComp;
        kept.bossTier = derivedBossTier;
        kept.maxEnergy = Math.max(kept.maxEnergy, scaledMaxEnergy);
        kept.energy = Math.min(kept.maxEnergy, Math.max(kept.energy, 0));
        kept.fusionUniqueSkills = pal.fusionUniqueSkills;
        updated.push(kept);
        return;
      }

      const rig = createPalVisualRig(
        pal.speciesId,
        pal.isAlpha || isBossComp,
        pal.stars,
        pal.level,
        pal.fusionColorHex,
        pal.fusionStyleId
      );
      const ang = (idx - (pals.length - 1) * 0.5) * 0.95 + 0.35;
      const spreadR = pals.length > 1 ? 6.2 + Math.floor(idx / 2) * 3.0 : 3.8;
      const spawnPos = new THREE.Vector3(
        playerPos.x + Math.cos(ang) * spreadR,
        playerPos.y,
        playerPos.z + Math.sin(ang) * spreadR
      );
      rig.root.position.copy(spawnPos);
      this.group.add(rig.root);

      updated.push({
        uid: `comp_${pal.uid}`,
        speciesId: pal.speciesId,
        level: pal.level,
        hp: pal.hp,
        maxHp: pal.maxHp,
        attack: pal.attack,
        defense: pal.defense ?? PAL_SPECIES[pal.speciesId].statProfile?.defense ?? 84,
        stars: pal.stars,
        isAlpha: pal.isAlpha || isBossComp,
        isCapturedBoss: isBossComp,
        bossTier: derivedBossTier,
        bossSpecialCooldown: 1.4,
        fusionUniqueSkills: pal.fusionUniqueSkills,
        role: 'companion',
        aiState: 'follow',
        pos: spawnPos.clone(),
        vel: new THREE.Vector3(),
        yaw: 0,
        homePos: spawnPos.clone(),
        wanderTarget: spawnPos.clone(),
        wanderTimer: 0,
        attackCooldown: 0.4,
        workTimer: 0,
        stunTimer: 0,
        isDead: pal.hp <= 0,
        deathFadeTimer: 0,
        rig,
        hiddenForCapture: false,
        respawnTimer: 0,
        linkedPalUid: pal.uid,
        hunger: pal.hunger ?? 100,
        stamina: pal.stamina ?? PAL_SPECIES[pal.speciesId].statProfile?.stamina ?? 100,
        maxStamina: pal.maxStamina ?? PAL_SPECIES[pal.speciesId].statProfile?.stamina ?? 100,
        energy: scaledMaxEnergy,
        maxEnergy: scaledMaxEnergy,
      });
    });

    this.companions = updated;
    if (this.mountedCompanionUid && !nextUids.has(this.mountedCompanionUid)) {
      this.isCompanionMounted = false;
      this.mountedCompanionUid = null;
    }
    if (this.fluffyShieldActive) {
      this.setFluffyShieldActive(false);
    }
  }

  public syncCompanion(pal: PalInstance | null, playerPos: THREE.Vector3) {
    this.syncCompanions(pal ? [pal] : [], playerPos);
  }

  public syncCompanionStats(pal: PalInstance) {
    const comp = this.companions.find((c) => c.linkedPalUid === pal.uid);
    if (!comp) return;
    comp.level = pal.level;
    comp.rig.level = pal.level;
    comp.hp = pal.hp;
    comp.maxHp = pal.maxHp;
    comp.attack = pal.attack;
    comp.defense = pal.defense ?? comp.defense;
    comp.stars = pal.stars;
    comp.hunger = pal.hunger ?? comp.hunger;
    comp.isDead = pal.hp <= 0;
  }

  public setFluffyShieldActive(_active: boolean, _shieldSocket?: THREE.Group, playerPos?: THREE.Vector3): boolean {
    this.fluffyShieldActive = false;
    for (const c of this.companions) {
      if (c.rig.root.parent && c.rig.root.parent !== this.group) {
        this.group.add(c.rig.root);
        c.rig.root.scale.setScalar(c.rig.baseScale);
        if (playerPos) {
          c.pos.set(playerPos.x + 1.4, playerPos.y, playerPos.z + 1.4);
        }
        c.rig.root.position.copy(c.pos);
        c.rig.root.rotation.set(0, c.yaw, 0);
        animatePalRig(c.rig, 0, false, false, 0);
      }
    }
    return false;
  }

  public getCompanionUids(): string[] {
    return this.companions.filter((c) => Boolean(c.linkedPalUid)).map((c) => c.linkedPalUid!);
  }

  public getCompanionUid(): string | null {
    return this.companions[0]?.linkedPalUid ?? null;
  }

  public getWorldPalByUid(uid: string): ActiveWorldPal | null {
    for (const p of this.worldPals) {
      if (p.uid === uid) return p;
    }
    for (const p of this.companions) {
      if (p.uid === uid) return p;
    }
    return null;
  }

  public getCompanionInfo(playerPos?: THREE.Vector3): {
    uid: string;
    speciesId: PalSpeciesId;
    pos: THREE.Vector3;
    isAlpha: boolean;
  } | null {
    if (this.companions.length === 0) return null;
    if (playerPos) {
      let best: ActiveWorldPal | null = null;
      let bestDist = Infinity;
      for (const c of this.companions) {
        if (!c.linkedPalUid || c.isDead || c.hp <= 0) continue;
        if (!PAL_SPECIES[c.speciesId].mountable) continue;
        const d = c.pos.distanceTo(playerPos);
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      }
      if (best && best.linkedPalUid) {
        return { uid: best.linkedPalUid, speciesId: best.speciesId, pos: best.pos, isAlpha: best.isAlpha };
      }
    }
    const first = this.companions[0];
    if (!first || !first.linkedPalUid) return null;
    return {
      uid: first.linkedPalUid,
      speciesId: first.speciesId,
      pos: first.pos,
      isAlpha: first.isAlpha,
    };
  }

  public setCompanionMountState(
    mounted: boolean,
    playerPos: THREE.Vector3,
    playerYaw: number,
    elapsed: number,
    horizSpeed = 0,
    mountedLinkedUid?: string | null,
    slamProgress?: number,
    flightInfo?: { isFlying?: boolean; bankAngle?: number; climbPitch?: number }
  ) {
    this.isCompanionMounted = mounted;
    if (!mounted) {
      this.mountedCompanionUid = null;
      return;
    }
    const targetComp =
      (mountedLinkedUid ? this.companions.find((c) => c.linkedPalUid === mountedLinkedUid) : null) ??
      this.companions.find((c) => c.linkedPalUid === this.mountedCompanionUid) ??
      this.companions[0];
    if (!targetComp) return;
    this.mountedCompanionUid = targetComp.linkedPalUid ?? null;
    targetComp.pos.set(playerPos.x, playerPos.y - 0.1, playerPos.z);
    targetComp.yaw = playerYaw;
    targetComp.rig.root.position.copy(targetComp.pos);
    targetComp.rig.root.rotation.y = playerYaw;
    targetComp.rig.root.visible = true;
    animatePalRig(targetComp.rig, horizSpeed, false, false, elapsed, {
      level: targetComp.level,
      slamProgress,
      isFlying: flightInfo?.isFlying,
      bankAngle: flightInfo?.bankAngle,
      climbPitch: flightInfo?.climbPitch,
    });
  }

  /** Measure the world-space height (above the mount's feet) where the rider's hips should sit. */
  public getMountedSeatHeight(mountedLinkedUid?: string | null): number | null {
    const targetComp =
      (mountedLinkedUid ? this.companions.find((c) => c.linkedPalUid === mountedLinkedUid) : null) ??
      this.companions.find((c) => c.linkedPalUid === this.mountedCompanionUid) ??
      this.companions[0];
    if (!targetComp) return null;
    // Ensure rig scale reflects current level before measuring
    const cached = targetComp.rig.root.userData.saddleSeatHeight as number | undefined;
    const cachedScale = targetComp.rig.root.userData.saddleSeatScale as number | undefined;
    const curScale = targetComp.rig.root.scale.y || 1;
    if (typeof cached === 'number' && typeof cachedScale === 'number' && Math.abs(curScale - cachedScale) < 0.04) {
      return cached;
    }
    const measured = measurePalSaddleHeight(targetComp.rig);
    targetComp.rig.root.userData.saddleSeatHeight = measured;
    targetComp.rig.root.userData.saddleSeatScale = curScale;
    return measured;
  }

  /** Approximate horizontal collision radius of a mounted Pal so giant mounts don't clip into brick walls. */
  public getMountedCollisionRadius(mountedLinkedUid?: string | null): number {
    const targetComp =
      (mountedLinkedUid ? this.companions.find((c) => c.linkedPalUid === mountedLinkedUid) : null) ??
      this.companions.find((c) => c.linkedPalUid === this.mountedCompanionUid) ??
      this.companions[0];
    if (!targetComp) return 0.9;
    const sc = targetComp.rig.root.scale.x || 1;
    if (targetComp.speciesId === 'mammorest') return THREE.MathUtils.clamp(1.15 * sc, 1.5, 2.6);
    if (targetComp.speciesId === 'kingpaca' || targetComp.speciesId === 'kingpaca_cryst' || targetComp.speciesId === 'mossanda_lux') {
      return THREE.MathUtils.clamp(0.85 * sc, 1.1, 2.2);
    }
    return THREE.MathUtils.clamp(0.75 * sc, 0.85, 2.8);
  }

  /** Measures the full visual height/width of a mounted Pal rig so the camera pulls back wide & overhead for huge mounts/fusions! */
  public getMountedVisualBounds(mountedLinkedUid?: string | null): { height: number; radius: number } {
    const targetComp =
      (mountedLinkedUid ? this.companions.find((c) => c.linkedPalUid === mountedLinkedUid) : null) ??
      this.companions.find((c) => c.linkedPalUid === this.mountedCompanionUid) ??
      this.companions[0];
    if (!targetComp) return { height: 1.8, radius: 0.9 };
    const box = new THREE.Box3().setFromObject(targetComp.rig.root);
    const size = new THREE.Vector3();
    box.getSize(size);
    const height = Number.isFinite(size.y) && size.y > 0.5 ? size.y : 2.0;
    const radius = Number.isFinite(size.x) ? Math.max(size.x, size.z) * 0.5 : 1.0;
    return { height, radius };
  }

  /** Visibly dresses non-Ice/non-Water companion Pals in the crafted Arctic Cold Suit parka/scarf! */
  public setCompanionsColdSuit(active: boolean) {
    for (const c of this.companions) {
      const sp = PAL_SPECIES[c.speciesId];
      const coldAdapted =
        sp.element === 'Ice' ||
        sp.secondaryElement === 'Ice' ||
        sp.element === 'Water' ||
        sp.secondaryElement === 'Water';
      setPalColdSuit(c.rig, active && !coldAdapted);
    }
  }

  /** Spawns ALL 7 uploaded Ice Boss & Legendary Pals + relocated Water/Ice herds across the Snow Ring! */
  private spawnSnowRingBosses(world: Archipelago) {
    const bosses: { species: PalSpeciesId; lv: number; x: number; z: number; alpha: boolean; flyer?: boolean }[] = [
      // North (flanking Devil Final Citadel!)
      { species: 'quivern', lv: 44, x: -340, z: -2060, alpha: true, flyer: true },
      { species: 'selyne', lv: 46, x: 360, z: -2040, alpha: true },
      { species: 'frost_shadowbeak', lv: 48, x: -820, z: -1960, alpha: true, flyer: true },
      { species: 'reindrix_frost', lv: 42, x: 860, z: -1980, alpha: true },
      // East
      { species: 'frost_whale', lv: 48, x: 2060, z: -540, alpha: true },
      { species: 'cryolinx_frost', lv: 46, x: 2120, z: -120, alpha: true },
      { species: 'chillet_frost', lv: 36, x: 2020, z: 320, alpha: true },
      // South
      { species: 'quivern', lv: 45, x: 480, z: 1890, alpha: true, flyer: true },
      { species: 'frost_whale', lv: 47, x: 0, z: 2060, alpha: true },
      { species: 'reindrix_frost', lv: 43, x: -520, z: 1920, alpha: true },
      // West
      { species: 'frost_shadowbeak', lv: 49, x: -2040, z: -640, alpha: true, flyer: true },
      { species: 'cryolinx_frost', lv: 46, x: -2100, z: -160, alpha: true },
      { species: 'chillet_frost', lv: 38, x: -1980, z: 420, alpha: true },
      { species: 'selyne', lv: 45, x: -1760, z: 980, alpha: true },
    ];
    for (const b of bosses) {
      if (b.flyer) {
        this.spawnAmbientFlyer(world, b.species, b.lv, b.x, b.z, 34, 18, Math.random() * 6.28);
      } else {
        const y = Math.max(2.2, world.getGroundHeight(b.x, b.z));
        const p = this.spawnWildPal(b.species, b.lv, b.x, y, b.z, b.alpha);
        p.respawnTimer = 60;
      }
    }
    // Relocated Water & Ice herds around all 4 quadrants of the Snow Ring
    this.spawnHerdCluster(world, 'pengullet', 4, 240, -1920, 26, 36, 16);
    this.spawnHerdCluster(world, 'fuack', 4, -260, -1920, 26, 36, 16);
    this.spawnHerdCluster(world, 'penking', 2, 1980, -320, 32, 42, 16, true);
    this.spawnHerdCluster(world, 'jormuntide', 1, 2040, 120, 38, 46, 12, true);
    this.spawnHerdCluster(world, 'azurobe', 2, -2040, -340, 32, 40, 14, true);
    this.spawnHerdCluster(world, 'celaray', 4, 0, 1980, 24, 34, 18);
    this.spawnHerdCluster(world, 'chillet_frost', 3, -680, -1840, 28, 36, 14);
    this.spawnHerdCluster(world, 'reindrix_frost', 2, 720, 1780, 32, 40, 14);
    this.spawnHerdCluster(world, 'cryolinx_frost', 2, -1620, 1080, 34, 42, 14);
  }

  public getWorkerStatuses(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const w of this.workers) {
      if (w.linkedPalUid) {
        out[w.linkedPalUid] = w.workStatus || 'Working';
      }
    }
    return out;
  }

  public getWorkerHungers(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const w of this.workers) {
      if (w.linkedPalUid) {
        out[w.linkedPalUid] = Math.round(w.hunger);
      }
    }
    return out;
  }

  public getCompanionVitals(): Record<
    string,
    { stamina: number; maxStamina: number; energy: number; maxEnergy: number }
  > {
    const out: Record<string, { stamina: number; maxStamina: number; energy: number; maxEnergy: number }> = {};
    for (const c of this.companions) {
      if (c.linkedPalUid) {
        out[c.linkedPalUid] = {
          stamina: Math.round(c.stamina),
          maxStamina: Math.round(c.maxStamina),
          energy: Math.round(c.energy),
          maxEnergy: Math.round(c.maxEnergy),
        };
      }
    }
    return out;
  }

  public getDynamicEntityColliders(playerPos: THREE.Vector3): DynamicEntityCollider[] {
    const list = this._dynamicColliders;
    list.length = 0;
    list.push({ id: 'player', x: playerPos.x, y: playerPos.y, z: playerPos.z, radius: 0.55 });
    for (const c of this.companions) {
      if (this.isCompanionMounted && c.linkedPalUid === this.mountedCompanionUid) continue;
      if (c.isDead) continue;
      const cTier = getPalSizeTier(c.speciesId, c.isAlpha, c.level);
      list.push({
        id: c.uid,
        x: c.pos.x,
        y: c.pos.y,
        z: c.pos.z,
        radius: c.isAlpha || cTier >= 3 ? 2.4 : 1.05,
      });
    }
    for (const w of this.workers) {
      list.push({
        id: w.uid,
        x: w.pos.x,
        y: w.pos.y,
        z: w.pos.z,
        radius: 0.68,
      });
    }
    const maxDist = Math.abs(playerPos.z - 48000) < 520 ? 160 : 60;
    const maxDistSq = maxDist * maxDist;
    for (const p of this.worldPals) {
      if (p.isDead || p.hiddenForCapture || !p.rig.root.visible) continue;
      const dx = p.pos.x - playerPos.x;
      const dz = p.pos.z - playerPos.z;
      if (dx * dx + dz * dz > maxDistSq) continue;
      list.push({
        id: p.uid,
        x: p.pos.x,
        y: p.pos.y,
        z: p.pos.z,
        radius: p.isBossCaveGuardian ? 5.2 : p.isAlpha ? 2.4 : 1.0,
      });
    }
    return list;
  }

  public syncBaseWorkers(workerPals: PalInstance[], palboxPos: { x: number; y: number; z: number } | null) {
    if (!palboxPos) {
      this.workers.forEach((w) => {
        this.group.remove(w.rig.root);
        disposeNonSharedObject(w.rig.root);
      });
      this.workers = [];
      return;
    }

    const capped = workerPals.slice(0, 10);
    const nextUids = new Set(capped.map((p) => p.uid));
    const existingMap = new Map<string, ActiveWorldPal>();

    for (const w of this.workers) {
      if (w.linkedPalUid && nextUids.has(w.linkedPalUid)) {
        const latest = capped.find((p) => p.uid === w.linkedPalUid)!;
        if (
          latest.stars === w.stars &&
          latest.speciesId === w.speciesId &&
          (latest.fusionColorHex ?? undefined) === w.rig.fusionColorHex &&
          (latest.fusionStyleId ?? undefined) === w.rig.fusionStyleId
        ) {
          existingMap.set(w.linkedPalUid, w);
          continue;
        }
      }
      this.group.remove(w.rig.root);
      disposeNonSharedObject(w.rig.root);
    }

    const updated: ActiveWorldPal[] = [];
    capped.forEach((p, idx) => {
      const kept = existingMap.get(p.uid);
      if (kept) {
        kept.level = p.level;
        kept.rig.level = p.level;
        kept.hp = Math.min(p.maxHp, Math.max(1, kept.hp));
        kept.maxHp = p.maxHp;
        kept.attack = p.attack;
        kept.stars = p.stars;
        kept.hunger = p.hunger ?? kept.hunger;
        kept.isCapturedBoss = Boolean(p.isCapturedBoss || p.isAlpha);
        kept.bossTier = p.bossTier;
        kept.fusionUniqueSkills = p.fusionUniqueSkills;
        kept.homePos.set(palboxPos.x, palboxPos.y, palboxPos.z);
        updated.push(kept);
        return;
      }

      const ang = (idx / Math.max(1, capped.length)) * Math.PI * 2;
      const sx = palboxPos.x + Math.cos(ang) * 4.5;
      const sz = palboxPos.z + Math.sin(ang) * 4.5;
      const rig = createPalVisualRig(
        p.speciesId,
        p.isAlpha,
        p.stars,
        p.level,
        p.fusionColorHex,
        p.fusionStyleId
      );
      rig.root.position.set(sx, palboxPos.y, sz);
      this.group.add(rig.root);

      updated.push({
        uid: `work_${p.uid}`,
        speciesId: p.speciesId,
        level: p.level,
        hp: p.maxHp,
        maxHp: p.maxHp,
        attack: p.attack,
        stars: p.stars,
        isAlpha: p.isAlpha,
        isCapturedBoss: Boolean(p.isCapturedBoss || p.isAlpha),
        bossTier: p.bossTier,
        fusionUniqueSkills: p.fusionUniqueSkills,
        role: 'worker',
        aiState: 'work',
        pos: new THREE.Vector3(sx, palboxPos.y, sz),
        vel: new THREE.Vector3(),
        yaw: ang,
        homePos: new THREE.Vector3(palboxPos.x, palboxPos.y, palboxPos.z),
        wanderTarget: new THREE.Vector3(sx, palboxPos.y, sz),
        wanderTimer: idx * 0.7,
        attackCooldown: 1,
        workTimer: 3 + (idx % 5),
        stunTimer: 0,
        isDead: false,
        deathFadeTimer: 0,
        rig,
        hiddenForCapture: false,
        respawnTimer: 0,
        linkedPalUid: p.uid,
        hunger: p.hunger ?? Math.max(45, 92 - idx * 5),
        stamina: p.stamina ?? PAL_SPECIES[p.speciesId].statProfile?.stamina ?? 100,
        maxStamina: p.maxStamina ?? PAL_SPECIES[p.speciesId].statProfile?.stamina ?? 100,
        energy: p.energy ?? Math.round(100 + p.level * 4 + p.attack * 0.5),
        maxEnergy: p.maxEnergy ?? Math.round(100 + p.level * 4 + p.attack * 0.5),
        workStatus: 'Working',
      });
    });
    this.workers = updated;
  }

  /**
   * Immediately clears all foreign/wild Pals (ground, flying, Alpha, roaming) out of a placed
   * Base Terminal territory ring and shifts their home/orbit anchors outside so only your tamed
   * base workers live and work inside (active raid attackers are unaffected).
   */
  public evictForeignPalsFromBase(
    basePalboxPos: { x: number; z: number },
    world: Archipelago | null
  ) {
    const minDist = BASE_TERRITORY_RADIUS + 4;
    const pushR = BASE_TERRITORY_RADIUS + 14;
    for (let i = 0; i < this.worldPals.length; i++) {
      const p = this.worldPals[i];
      if (p.isDead || p.isRaider || p.isBossCaveGuardian || p.isIntroPal || p.hiddenForCapture) {
        continue;
      }
      const bdx = p.pos.x - basePalboxPos.x;
      const bdz = p.pos.z - basePalboxPos.z;
      const bDist = Math.hypot(bdx, bdz);
      if (bDist < minDist) {
        const awayX = bDist > 0.1 ? bdx / bDist : Math.cos(i * 1.7);
        const awayZ = bDist > 0.1 ? bdz / bDist : Math.sin(i * 1.7);
        const nx = basePalboxPos.x + awayX * pushR;
        const nz = basePalboxPos.z + awayZ * pushR;
        const gy = world ? Math.max(0.8, world.getGroundHeight(nx, nz)) : p.pos.y;
        p.pos.x = nx;
        p.pos.z = nz;
        if (!p.isSkyFlyer) {
          p.pos.y = gy;
        }
        p.homePos.set(nx, gy, nz);
        p.wanderTarget.set(
          basePalboxPos.x + awayX * (pushR + 12),
          gy,
          basePalboxPos.z + awayZ * (pushR + 12)
        );
        p.wanderTimer = 4.5;
        if (p.aiState === 'aggro' && !p.isRaider) {
          p.aiState = 'wander';
        }
        if (p.isSkyFlyer) {
          p.flyCenterX = basePalboxPos.x + awayX * (pushR + (p.flyRadius ?? 22) + 8);
          p.flyCenterZ = basePalboxPos.z + awayZ * (pushR + (p.flyRadius ?? 22) + 8);
          p.flyPerchPos = undefined;
          p.flyDrinkCenterX = undefined;
          p.flyDrinkCenterZ = undefined;
        }
        p.rig.root.position.copy(p.pos);
        continue;
      }
      // Also shift any home/fly anchor that sits inside the base so wild Pals won't drift back in
      const hdx = p.homePos.x - basePalboxPos.x;
      const hdz = p.homePos.z - basePalboxPos.z;
      const hDist = Math.hypot(hdx, hdz);
      if (hDist < minDist) {
        const awayX = hDist > 0.1 ? hdx / hDist : Math.cos(i * 1.7);
        const awayZ = hDist > 0.1 ? hdz / hDist : Math.sin(i * 1.7);
        p.homePos.x = basePalboxPos.x + awayX * pushR;
        p.homePos.z = basePalboxPos.z + awayZ * pushR;
      }
      if (p.isSkyFlyer && p.flyCenterX !== undefined && p.flyCenterZ !== undefined) {
        const fdx = p.flyCenterX - basePalboxPos.x;
        const fdz = p.flyCenterZ - basePalboxPos.z;
        const fDist = Math.hypot(fdx, fdz);
        const safeFlyDist = BASE_TERRITORY_RADIUS + (p.flyRadius ?? 22) + 8;
        if (fDist < safeFlyDist) {
          const awayX = fDist > 0.1 ? fdx / fDist : Math.cos(i * 1.7);
          const awayZ = fDist > 0.1 ? fdz / fDist : Math.sin(i * 1.7);
          p.flyCenterX = basePalboxPos.x + awayX * safeFlyDist;
          p.flyCenterZ = basePalboxPos.z + awayZ * safeFlyDist;
        }
      }
    }
  }

  public addDamagePopup(pos: THREE.Vector3, value: string, color: string, scale = 1, tag?: string) {
    this.popups.push({
      id: this.nextId++,
      worldPos: pos.clone().add(new THREE.Vector3(0, 1.8, 0)),
      value,
      color,
      scale,
      tag,
      life: 1.05,
    });
  }

  public spawnBurst(pos: THREE.Vector3, colorHex: string, count = 12) {
    const remaining = Math.max(0, 128 - this.particles.length);
    if (remaining <= 0) return;
    const spawnCount = Math.min(count, remaining);
    const mat = getCachedBurstMat(colorHex);
    for (let i = 0; i < spawnCount; i++) {
      const m = new THREE.Mesh(_burstGeo, mat);
      m.position.copy(pos);
      this.group.add(m);
      const a = Math.random() * Math.PI * 2;
      const sp = 3 + Math.random() * 6;
      this.particles.push({
        pos: pos.clone(),
        vel: new THREE.Vector3(Math.cos(a) * sp, 3 + Math.random() * 5, Math.sin(a) * sp),
        life: 0.85,
        mesh: m,
      });
    }
  }

  private spawnLootDrop(pos: THREE.Vector3, kind: keyof Inventory, amount: number) {
    const colorMap: Partial<Record<keyof Inventory, number>> = {
      berries: 0xf43f5e,
      apples: 0xef4444,
      mushrooms: 0xfb923c,
      cookedFood: 0xfacc15,
      leather: 0xb45309,
      wood: 0x92400e,
      aetherShard: 0x22d3ee,
      stone: 0x94a3b8,
      coal: 0x1e293b,
      wool: 0xf8fafc,
      aquaticFluids: 0x0ea5e9,
      lamballMutton: 0xef4444,
      chikipiPoultry: 0xfca5a5,
      ancientCivParts: 0x38bdf8,
      preciousPelt: 0xd97706,
      preciousClaw: 0xfef3c7,
      flameOrgan: 0xf97316,
      smallPalSoul: 0x38bdf8,
      venomGland: 0xa855f7,
      eggsCommon: 0xf472b6,
    };
    const m = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({
        color: colorMap[kind] ?? 0xfacc15,
        emissive: colorMap[kind] ?? 0xfacc15,
        emissiveIntensity: 0.35,
      })
    );
    const dropPos = pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.45, (Math.random() - 0.5) * 1.4));
    m.position.copy(dropPos);
    this.group.add(m);
    this.lootDrops.push({ pos: dropPos, kind, amount, life: 45, mesh: m });
  }

  private trimBeamVfxs(maxCount = 26) {
    while (this.beamVfxs.length > maxCount) {
      const oldest = this.beamVfxs.shift();
      if (oldest) {
        this.group.remove(oldest.mesh);
        disposeNonSharedObject(oldest.mesh);
      }
    }
  }

  private trimPillarTelegraphs(maxCount = 12) {
    while (this.pillarTelegraphs.length > maxCount) {
      const oldest = this.pillarTelegraphs.shift();
      if (oldest) {
        this.group.remove(oldest.mesh);
        disposeNonSharedObject(oldest.mesh);
        if (oldest.cloudGroup) {
          this.group.remove(oldest.cloudGroup);
          disposeNonSharedObject(oldest.cloudGroup);
        }
      }
    }
  }

  private spawnShockwaveRing(pos: THREE.Vector3, colorHex: string | number, startRadius = 0.7, duration = 0.42, growSpeed = 11) {
    if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z)) return;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(startRadius * 0.65, startRadius, 24),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, pos.y + 0.16, pos.z);
    this.group.add(ring);
    this.beamVfxs.push({ mesh: ring, life: duration, maxLife: duration, growSpeed });
    this.trimBeamVfxs(28);
  }

  public spawnBlastExplosion(
    pos: THREE.Vector3,
    radius = 6.2,
    colorHex = '#f97316',
    isFire = false
  ) {
    const coreColor = isFire ? 0xfff7ed : 0xfef9c3;
    const midColor = isFire ? 0xf97316 : 0xfacc15;
    const smokeColor = isFire ? 0x3b1d12 : 0x374151;

    // 1. Bright expanding fireball core
    const coreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(1.1, radius * 0.28), 12, 10),
      new THREE.MeshBasicMaterial({
        color: coreColor,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    coreMesh.position.set(pos.x, pos.y + 0.85, pos.z);
    this.group.add(coreMesh);
    this.beamVfxs.push({ mesh: coreMesh, life: 0.36, maxLife: 0.36, growSpeed: radius * 1.45 });

    // 2. Fiery outer blast dome
    const domeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(1.5, radius * 0.38), 12, 10),
      new THREE.MeshBasicMaterial({
        color: midColor,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    domeMesh.position.set(pos.x, pos.y + 0.7, pos.z);
    this.group.add(domeMesh);
    this.beamVfxs.push({ mesh: domeMesh, life: 0.56, maxLife: 0.56, growSpeed: radius * 1.1 });

    // 3. Expanding dark blast smoke cloud
    const smokeMesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(Math.max(1.3, radius * 0.34), 0),
      new THREE.MeshBasicMaterial({
        color: smokeColor,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
    smokeMesh.position.set(pos.x, pos.y + 1.35, pos.z);
    this.group.add(smokeMesh);
    this.beamVfxs.push({ mesh: smokeMesh, life: 0.95, maxLife: 0.95, growSpeed: radius * 0.62 });

    // 4. Dual shockwave rings (ground blast ring + tilted impact ring) + scorch crater ring
    this.spawnShockwaveRing(pos, isFire ? '#fb923c' : '#fde047', 0.95, 0.58, radius * 3.1);
    const tiltRing = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.18, 22),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    tiltRing.position.set(pos.x, pos.y + 0.7, pos.z);
    tiltRing.rotation.set(Math.PI * 0.25, Math.random() * Math.PI, Math.PI * 0.2);
    this.group.add(tiltRing);
    this.beamVfxs.push({ mesh: tiltRing, life: 0.44, maxLife: 0.44, growSpeed: radius * 2.5 });

    const crater = new THREE.Mesh(
      new THREE.CircleGeometry(Math.max(2.0, radius * 0.48), 16),
      new THREE.MeshBasicMaterial({
        color: 0x111827,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      })
    );
    crater.rotation.x = -Math.PI / 2;
    crater.position.set(pos.x, pos.y + 0.08, pos.z);
    this.group.add(crater);
    this.beamVfxs.push({ mesh: crater, life: 2.8, maxLife: 2.8 });

    // 5. Fiery embers, smoke puffs & rock debris bursts
    const burstOrigin = new THREE.Vector3(pos.x, pos.y + 0.9, pos.z);
    this.spawnBurst(burstOrigin, isFire ? '#ef4444' : '#facc15', 22);
    this.spawnBurst(burstOrigin, '#fff7ed', 10);
    this.spawnBurst(burstOrigin, '#57534e', 12);

    // 6. Reuse pooled blast flash PointLight (zero shader recompilation / zero scene add-remove)
    if (this.blastLightPool.length > 0) {
      const slot = this.blastLightPool[this.blastLightCursor % this.blastLightPool.length];
      this.blastLightCursor++;
      slot.light.color.setHex(midColor);
      slot.light.distance = Math.max(18, radius * 3.8);
      slot.light.position.set(pos.x, pos.y + 2.4, pos.z);
      slot.baseInt = isFire ? 9.5 : 7.5;
      slot.life = 0.42;
      slot.maxLife = 0.42;
      slot.light.intensity = slot.baseInt;
    }

    // Hard cap active beam/ring VFX meshes so rapid battles never stall GPU frame times
    while (this.beamVfxs.length > 26) {
      const oldest = this.beamVfxs.shift();
      if (oldest) {
        this.group.remove(oldest.mesh);
        disposeNonSharedObject(oldest.mesh);
      }
    }

    soundFX.playExplosion(isFire);
    this.onExplosion?.(pos, radius, isFire);
  }

  private getBossUltimateProfile(pal: ActiveWorldPal): {
    kind: BossUltimateKind;
    skillName: string;
    element: ElementType;
    colorHex: number;
    aoeRadius: number;
    damagePctOfMaxHp: number;
    style: PillarStyle;
  } {
    const spec = PAL_SPECIES[pal.speciesId];
    const el = spec.element;
    if (pal.speciesId === 'grizzbolt' || pal.speciesId === 'mossanda_lux' || el === 'Electric') {
      return {
        kind: 'thunderstorm',
        skillName: 'TEMPEST THUNDERSTORM',
        element: 'Electric',
        colorHex: 0xfacc15,
        aoeRadius: 15.5,
        damagePctOfMaxHp: 0.4,
        style: 'thunderstorm_call',
      };
    }
    if (el === 'Dark' || pal.speciesId === 'eye_of_cthulhu') {
      return {
        kind: 'black_hole',
        skillName: 'EVENT HORIZON VORTEX',
        element: 'Dark',
        colorHex: 0xa855f7,
        aoeRadius: 16.0,
        damagePctOfMaxHp: 0.38,
        style: 'black_hole',
      };
    }
    if (el === 'Grass' || el === 'Dragon' || pal.speciesId === 'sky_dragon' || pal.speciesId === 'aetherjet') {
      return {
        kind: 'tornado',
        skillName: 'CATACLYSM CYCLONE',
        element: el,
        colorHex: 0x34d399,
        aoeRadius: 14.5,
        damagePctOfMaxHp: 0.35,
        style: 'cyclone_tornado',
      };
    }
    if (el === 'Fire') {
      return {
        kind: 'meteor_inferno',
        skillName: 'SOLAR METEOR INFERNO',
        element: 'Fire',
        colorHex: 0xf97316,
        aoeRadius: 15.0,
        damagePctOfMaxHp: 0.4,
        style: 'meteor_inferno',
      };
    }
    if (el === 'Ice') {
      return {
        kind: 'glacial_nova',
        skillName: 'ABSOLUTE ZERO STORM',
        element: 'Ice',
        colorHex: 0x67e8f9,
        aoeRadius: 14.0,
        damagePctOfMaxHp: 0.36,
        style: 'thunderstorm_call',
      };
    }
    if (el === 'Water') {
      return {
        kind: 'tidal_maelstrom',
        skillName: 'TIDAL MAELSTROM',
        element: 'Water',
        colorHex: 0x38bdf8,
        aoeRadius: 14.5,
        damagePctOfMaxHp: 0.35,
        style: 'geyser_pillar',
      };
    }
    return {
      kind: 'seismic_shatter',
      skillName: 'SEISMIC CATACLYSM',
      element: el,
      colorHex: 0xf59e0b,
      aoeRadius: 14.0,
      damagePctOfMaxHp: 0.38,
      style: 'rock_lance',
    };
  }

  private createStormClouds(center: THREE.Vector3, tintHex: number): THREE.Group {
    const cloudGroup = new THREE.Group();
    const darkMat = new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: tintHex,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2;
      const dist = i === 0 ? 0 : 4.2 + (i % 3) * 2.6;
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(i === 0 ? 5.2 : 3.2 + (i % 2) * 1.1, 1),
        darkMat
      );
      puff.position.set(Math.cos(ang) * dist, 18.5 + (i % 3) * 1.4, Math.sin(ang) * dist);
      puff.scale.set(1.5, 0.55, 1.35);
      cloudGroup.add(puff);
    }
    const coreFlash = new THREE.Mesh(new THREE.SphereGeometry(5.5, 12, 8), glowMat);
    coreFlash.position.set(0, 17.5, 0);
    coreFlash.scale.set(1.9, 0.35, 1.9);
    cloudGroup.add(coreFlash);
    cloudGroup.position.set(center.x, center.y, center.z);
    return cloudGroup;
  }

  private spawnCycloneTornadoVfx(pos: THREE.Vector3, colorHex: number, duration = 2.4, radius = 12) {
    const group = new THREE.Group();
    const outerMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let t = 0; t < 7; t++) {
      const r = 1.1 + t * 0.85;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.24 + t * 0.05, 8, 22), t % 2 === 0 ? outerMat : innerMat);
      ring.rotation.x = Math.PI / 2 + (t % 2 === 0 ? 0.14 : -0.14);
      ring.position.y = 0.8 + t * 2.4;
      group.add(ring);
    }
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 1.35, 17.5, 16, 1, true), outerMat);
    funnel.position.y = 8.8;
    group.add(funnel);
    group.position.set(pos.x, pos.y, pos.z);
    this.group.add(group);
    this.beamVfxs.push({
      mesh: group,
      life: duration,
      maxLife: duration,
      spinY: 9.5,
      pullRadius: radius,
      pullCenter: pos.clone(),
    });
  }

  private spawnBlackHoleVfx(pos: THREE.Vector3, duration = 2.6, radius = 14) {
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(2.4, 16, 14),
      new THREE.MeshBasicMaterial({ color: 0x05020a })
    );
    core.position.y = 3.2;
    const horizon = new THREE.Mesh(
      new THREE.TorusGeometry(4.2, 0.48, 10, 28),
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    horizon.position.y = 3.2;
    horizon.rotation.x = Math.PI / 2 - 0.25;
    const outerDisk = new THREE.Mesh(
      new THREE.RingGeometry(4.8, 8.2, 32),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    outerDisk.position.y = 3.2;
    outerDisk.rotation.x = Math.PI / 2 - 0.25;
    group.add(core, horizon, outerDisk);
    group.position.set(pos.x, pos.y, pos.z);
    this.group.add(group);
    this.beamVfxs.push({
      mesh: group,
      life: duration,
      maxLife: duration,
      spinY: 6.5,
      pullRadius: radius,
      pullCenter: pos.clone(),
    });
  }

  private triggerBossUltimate(boss: ActiveWorldPal, targetPos: THREE.Vector3): boolean {
    const used = boss.ultimatesUsed ?? 0;
    if (used >= 3) return false;
    const hpRatio = boss.hp / Math.max(1, boss.maxHp);
    const threshold = used === 0 ? 0.78 : used === 1 ? 0.48 : 0.24;
    if (hpRatio > threshold) return false;
    if ((boss.ultimateCooldown ?? 0) > 0) return false;

    const profile = this.getBossUltimateProfile(boss);
    const bossSpec = PAL_SPECIES[boss.speciesId];
    const power = pickKingBossPower(boss.uid, boss.speciesId, bossSpec.element, used);
    const powerColorNum = parseInt(power.primaryHex.replace('#', ''), 16) || profile.colorHex;
    const mappedStyle: PillarStyle =
      power.buildupKind === 'storm_clouds' || power.buildupKind === 'frost_crown'
        ? 'thunderstorm_call'
        : power.buildupKind === 'wind_sphere' || power.buildupKind === 'blossom_vortex'
        ? 'cyclone_tornado'
        : power.buildupKind === 'void_orb'
        ? 'black_hole'
        : power.buildupKind === 'solar_core' || power.buildupKind === 'dragon_helix'
        ? 'meteor_inferno'
        : power.buildupKind === 'tidal_spiral'
        ? 'geyser_pillar'
        : 'rock_lance';
    const mappedKind: BossUltimateKind =
      power.buildupKind === 'storm_clouds'
        ? 'thunderstorm'
        : power.buildupKind === 'wind_sphere' || power.buildupKind === 'blossom_vortex'
        ? 'tornado'
        : power.buildupKind === 'void_orb'
        ? 'black_hole'
        : power.buildupKind === 'solar_core' || power.buildupKind === 'dragon_helix'
        ? 'meteor_inferno'
        : power.buildupKind === 'frost_crown'
        ? 'glacial_nova'
        : power.buildupKind === 'tidal_spiral'
        ? 'tidal_maelstrom'
        : 'seismic_shatter';

    boss.ultimatesUsed = used + 1;
    boss.ultimateCooldown = 22.0;
    boss.attackCooldown = 3.5;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(power.aoeRadius * 0.62, power.aoeRadius, 40),
      new THREE.MeshBasicMaterial({
        color: powerColorNum,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(targetPos.x, targetPos.y + 0.18, targetPos.z);
    this.group.add(ring);

    const cloudGroup =
      power.buildupKind === 'storm_clouds' ||
      power.buildupKind === 'frost_crown' ||
      power.buildupKind === 'solar_core'
        ? this.createStormClouds(targetPos, powerColorNum)
        : undefined;
    if (cloudGroup) this.group.add(cloudGroup);
    if (power.buildupKind === 'wind_sphere' || power.buildupKind === 'blossom_vortex') {
      this.spawnCycloneTornadoVfx(targetPos, powerColorNum, 2.5, power.aoeRadius);
    } else if (power.buildupKind === 'void_orb') {
      this.spawnBlackHoleVfx(targetPos, 2.6, power.aoeRadius);
    }

    // Impact timer synchronized with smooth 3-phase cinematic:
    // charge (1.75s * 0.25 = 0.438s) + launch (1.00s * 0.55 = 0.550s) ≈ 0.988s scaled
    this.pillarTelegraphs.push({
      mesh: ring,
      pos: targetPos.clone(),
      timer: 1.04,
      damage: Math.max(95, Math.round(boss.attack * 2.2)),
      element: power.element,
      colorHex: powerColorNum,
      aoeRadius: power.aoeRadius,
      fromPlayerTeam: false,
      attackerLevel: boss.level,
      attackerTier: getPalSizeTier(boss.speciesId, boss.isAlpha, boss.level),
      attackerIsAlpha: boss.isAlpha,
      style: mappedStyle,
      pctMaxHpDamage: power.damagePctOfMaxHp,
      cloudGroup,
    });

    this.onBossUltimate?.({
      bossUid: boss.uid,
      bossName: bossSpec.name,
      bossSpeciesId: boss.speciesId,
      skillName: power.name,
      element: power.element,
      ultimateKind: mappedKind,
      power,
      bossPos: boss.pos.clone(),
      targetPos: targetPos.clone(),
      aoeRadius: power.aoeRadius,
      damagePctOfMaxHp: power.damagePctOfMaxHp,
    });
    soundFX.playAttack(true);
    return true;
  }

  private triggerCompanionBossSpecial(comp: ActiveWorldPal, targetPos: THREE.Vector3): boolean {
    if ((comp.bossSpecialCooldown ?? 0) > 0) return false;
    const isBossEligible = Boolean(
      comp.isCapturedBoss ||
        comp.isAlpha ||
        comp.bossTier ||
        comp.speciesId === 'pyrohex' ||
        comp.speciesId === 'aetherjet' ||
        comp.speciesId === 'grizzbolt' ||
        comp.level >= 15
    );
    if (!isBossEligible) return false;

    const spec = PAL_SPECIES[comp.speciesId];
    const used = comp.ultimatesUsed ?? 0;
    const power = pickKingBossPower(comp.uid, comp.speciesId, spec.element, used);
    const powerColorNum = parseInt(power.primaryHex.replace('#', ''), 16) || this.getElementVfxHex(power.element);
    const mappedStyle: PillarStyle =
      power.buildupKind === 'storm_clouds' || power.buildupKind === 'frost_crown'
        ? 'thunderstorm_call'
        : power.buildupKind === 'wind_sphere' || power.buildupKind === 'blossom_vortex'
        ? 'cyclone_tornado'
        : power.buildupKind === 'void_orb'
        ? 'black_hole'
        : power.buildupKind === 'solar_core' || power.buildupKind === 'dragon_helix'
        ? 'meteor_inferno'
        : power.buildupKind === 'tidal_spiral'
        ? 'geyser_pillar'
        : 'rock_lance';

    const tierMult = comp.bossTier === 'god' ? 3.3 : comp.bossTier === 'guardian' ? 2.75 : comp.isAlpha ? 2.3 : 1.75;
    comp.ultimatesUsed = used + 1;
    comp.bossSpecialCooldown = comp.bossTier === 'god' ? 6.5 : comp.bossTier === 'guardian' ? 7.0 : comp.isAlpha ? 8.0 : 9.5;
    comp.attackCooldown = 0.8;
    comp.activeSkillVfxName = `BOSS · ${power.name}`;
    comp.activeSkillVfxTimer = 1.65;

    this.addDamagePopup(comp.pos, `${power.name}!`, power.primaryHex, 1.32, 'BOSS POWER');

    const aoeRad = Math.max(9.5, Math.min(18, power.aoeRadius));
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(aoeRad * 0.58, aoeRad, 32),
      new THREE.MeshBasicMaterial({
        color: powerColorNum,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(targetPos.x, targetPos.y + 0.2, targetPos.z);
    this.group.add(ring);

    const cloudGroup =
      power.buildupKind === 'storm_clouds' ||
      power.buildupKind === 'frost_crown' ||
      power.buildupKind === 'solar_core'
        ? this.createStormClouds(targetPos, powerColorNum)
        : undefined;
    if (cloudGroup) this.group.add(cloudGroup);
    if (power.buildupKind === 'wind_sphere' || power.buildupKind === 'blossom_vortex') {
      this.spawnCycloneTornadoVfx(targetPos, powerColorNum, 1.8, aoeRad);
    } else if (power.buildupKind === 'void_orb') {
      this.spawnBlackHoleVfx(targetPos, 1.9, aoeRad);
    }
    this.trimBeamVfxs(28);

    this.pillarTelegraphs.push({
      mesh: ring,
      pos: targetPos.clone(),
      timer: 0.65,
      damage: Math.max(115, Math.round(comp.attack * tierMult)),
      element: power.element,
      colorHex: powerColorNum,
      aoeRadius: aoeRad,
      fromPlayerTeam: true,
      attackerLevel: comp.level,
      attackerTier: getPalSizeTier(comp.speciesId, true, comp.level),
      attackerIsAlpha: true,
      style: mappedStyle,
      cloudGroup,
    });
    this.trimPillarTelegraphs(12);

    // Also fire a rapid converging boss volley straight into the target!
    const origin = comp.pos.clone().add(new THREE.Vector3(0, 2.2, 0));
    const baseYaw = Math.atan2(targetPos.x - comp.pos.x, targetPos.z - comp.pos.z);
    const volleyCount = comp.bossTier === 'god' ? 6 : 4;
    for (let vi = 0; vi < volleyCount; vi++) {
      const ang = baseYaw + (vi - (volleyCount - 1) * 0.5) * 0.16;
      const v = new THREE.Vector3(Math.sin(ang), 0.06, Math.cos(ang)).normalize();
      this.spawnProjectile(origin.clone().addScaledVector(v, 1.8), v, 48, Math.max(36, Math.round(comp.attack * 1.1)), power.element, true, 16, false, comp.level, getPalSizeTier(comp.speciesId, true, comp.level), {
        shape: vi % 2 === 0 ? 'vortex_lance' : 'crescent_wave',
        radius: 0.66,
        homingDegPerSec: 72,
        aoeRadius: 4.5,
        aoeColorHex: power.primaryHex,
        life: 3.4,
        isAlpha: true,
      });
    }
    this.spawnShockwaveRing(comp.pos, power.primaryHex, 1.8, 0.5, 22);
    this.spawnBurst(origin, power.primaryHex, 20);
    soundFX.playAttack(true);
    return true;
  }

  public spawnProjectile(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speed: number,
    damage: number,
    element: ElementType | 'Physical',
    fromPlayerTeam: boolean,
    stunPower = 10,
    isBowArrow = false,
    attackerLevel?: number,
    attackerTier: SizeTier = 1,
    extra?: {
      radius?: number;
      gravity?: number;
      aoeRadius?: number;
      aoeColorHex?: string;
      homingDegPerSec?: number;
      shockSec?: number;
      life?: number;
      isAlpha?: boolean;
      shape?: ProjectileShape;
      spinRate?: number;
      nonLethal?: boolean;
    }
  ) {
    if (
      !Number.isFinite(origin.x) ||
      !Number.isFinite(origin.y) ||
      !Number.isFinite(origin.z) ||
      !Number.isFinite(dir.x) ||
      !Number.isFinite(dir.y) ||
      !Number.isFinite(dir.z) ||
      !Number.isFinite(speed)
    ) {
      return;
    }
    const normDir = dir.clone();
    if (normDir.lengthSq() < 1e-6) {
      normDir.set(0, 0, 1);
    } else {
      normDir.normalize();
    }

    // Hard cap active projectiles so intense twin-boss + squad battles never overload WebGL
    while (this.projectiles.length >= 72) {
      const oldest = this.projectiles.shift();
      if (oldest) {
        this.group.remove(oldest.mesh);
        disposeNonSharedObject(oldest.mesh);
      }
    }

    const colHex = element === 'Physical' ? '#fde68a' : ELEMENT_COLORS[element] ?? '#f8fafc';
    const orbRad = extra?.radius ?? (fromPlayerTeam ? 0.26 : 0.34);
    const shape: ProjectileShape = extra?.shape ?? (isBowArrow ? 'arrow' : 'orb');
    const visual = createProjectileVisual(shape, colHex, orbRad);
    visual.position.copy(origin);
    _tmpVec.copy(origin).add(normDir);
    visual.lookAt(_tmpVec);
    this.group.add(visual);

    this.projectiles.push({
      pos: origin.clone(),
      vel: normDir.multiplyScalar(speed),
      damage: Number.isFinite(damage) ? damage : 1,
      stunPower,
      element,
      fromPlayerTeam,
      isBowArrow,
      shape,
      spinRate: extra?.spinRate,
      attackerLevel,
      attackerTier,
      attackerIsAlpha: extra?.isAlpha,
      life: extra?.life ?? 3.8,
      mesh: visual,
      gravity: extra?.gravity,
      aoeRadius: extra?.aoeRadius,
      aoeColorHex: extra?.aoeColorHex ?? colHex,
      homingDegPerSec: extra?.homingDegPerSec,
      shockSec: extra?.shockSec,
      nonLethal: extra?.nonLethal,
      graceTimer: 0.14,
    });
  }

  private getGroundSlopeDeg(world: Archipelago, x: number, z: number): { slopeDeg: number; downX: number; downZ: number } {
    const hL = world.getGroundHeight(x - 0.8, z);
    const hR = world.getGroundHeight(x + 0.8, z);
    const hD = world.getGroundHeight(x, z - 0.8);
    const hU = world.getGroundHeight(x, z + 0.8);
    const gx = (hR - hL) / 1.6;
    const gz = (hU - hD) / 1.6;
    const mag = Math.hypot(gx, gz);
    const slopeDeg = (Math.atan(mag) * 180) / Math.PI;
    return {
      slopeDeg,
      downX: mag > 0.001 ? -gx / mag : 0,
      downZ: mag > 0.001 ? -gz / mag : 1,
    };
  }

  private pickPalSkill(caster: ActiveWorldPal): NonNullable<typeof PAL_SPECIES.kingpaca.activeSkills>[number] {
    const spec = PAL_SPECIES[caster.speciesId];
    const baseSkills = spec.activeSkills && spec.activeSkills.length > 0 ? spec.activeSkills : PAL_SPECIES.kingpaca.activeSkills!;
    const fusedSkills: NonNullable<typeof PAL_SPECIES.kingpaca.activeSkills> = (caster.fusionUniqueSkills ?? []).map((fsk) => ({
      level: 1,
      name: fsk.name,
      element: fsk.element,
      power: fsk.power,
      ct: fsk.ct,
      rangeMin: fsk.rangeMin,
      rangeMax: fsk.rangeMax,
      summary: fsk.summary,
    }));
    const skills = fusedSkills.length > 0 ? [...fusedSkills, ...baseSkills] : baseSkills;
    caster.skillCooldowns = caster.skillCooldowns ?? {};
    const isBossCaster = Boolean(
      caster.isAlpha ||
        caster.isBossCaveGuardian ||
        caster.isVillageGuardian ||
        caster.isCapturedBoss ||
        caster.bossTier ||
        caster.speciesId === 'grizzbolt' ||
        caster.level >= 35
    );
    const isPlayerCompanion = Boolean(caster.linkedPalUid);
    // Captured Pals keep ALL their skills (up to 20–30 special skills!) and cycle through every single one!
    const levelUnlocked = skills.filter((sk) => caster.level >= sk.level || isBossCaster || isPlayerCompanion);
    const poolBase = levelUnlocked.length > 0 ? levelUnlocked : skills;
    const unlocked = poolBase.filter(
      (sk) =>
        (caster.skillCooldowns![sk.name] ?? 0) <= 0 &&
        (isBossCaster ||
          isPlayerCompanion ||
          caster.energy >= Math.min(caster.maxEnergy * 0.6, Math.max(6, Math.round(sk.power * 0.1))))
    );
    if (unlocked.length === 0) {
      // Cycle through strongest skills instead of ever collapsing to skills[0]
      const sortedStrong = [...poolBase].sort((a, b) => b.power - a.power);
      if (sortedStrong.length > 1) {
        const next = ((caster.skillCursorIdx ?? -1) + 1) % sortedStrong.length;
        caster.skillCursorIdx = next;
        return sortedStrong[next];
      }
      return sortedStrong[0];
    }
    if (unlocked.length === 1) return unlocked[0];
    // Strongly favor casting newly forged fusion skills when off cooldown!
    if (fusedSkills.length > 0 && Math.random() < 0.45) {
      const readyFused = unlocked.filter((u) => fusedSkills.some((f) => f.name === u.name));
      if (readyFused.length > 0) {
        return readyFused[Math.floor(Math.random() * readyFused.length)];
      }
    }
    if (isBossCaster || isPlayerCompanion) {
      // Cycle cleanly through ALL 20-30 unlocked special skills using dedicated integer cursor (never decayed by dt!)
      const nextIdx = ((caster.skillCursorIdx ?? -1) + 1) % unlocked.length;
      caster.skillCursorIdx = nextIdx;
      return unlocked[nextIdx];
    }
    const pickIdx = Math.random() < 0.35 ? unlocked.length - 1 : Math.floor(Math.random() * unlocked.length);
    return unlocked[pickIdx];
  }

  private getElementVfxHex(el: ElementType): number {
    return new THREE.Color(ELEMENT_COLORS[el] ?? '#f8fafc').getHex();
  }

  private startPalSkill(caster: ActiveWorldPal, targetPos: THREE.Vector3, isCasterComp: boolean) {
    const sk = this.pickPalSkill(caster);
    const isBossCaster = Boolean(
      caster.isAlpha || caster.isBossCaveGuardian || caster.isCapturedBoss || caster.bossTier || caster.level >= 40
    );
    caster.skillCooldowns = caster.skillCooldowns ?? {};
    caster.skillCooldowns[sk.name] = isBossCaster && isCasterComp ? Math.max(0.8, sk.ct * 0.65) : sk.ct;
    const energyCost = isBossCaster && isCasterComp ? 4 : Math.max(8, Math.min(48, Math.round(sk.power * 0.14)));
    caster.energy = Math.max(0, caster.energy - energyCost);

    const dx = targetPos.x - caster.pos.x;
    const dz = targetPos.z - caster.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dir = new THREE.Vector3(dx / dist, 0.06, dz / dist).normalize();
    const atkTier = getPalSizeTier(caster.speciesId, caster.isAlpha || isBossCaster, caster.level);
    const origin = caster.pos.clone().add(new THREE.Vector3(0, isBossCaster ? 1.55 : 0.95, 0));
    const capturedBossMult =
      isCasterComp && isBossCaster
        ? caster.bossTier === 'god'
          ? 2.15
          : caster.bossTier === 'guardian'
          ? 1.85
          : 1.55
        : 1.0;
    const powerDmg = Math.max(4, Math.round(caster.attack * (sk.power / 50) * capturedBossMult));
    const lowerName = sk.name.toLowerCase();

    const fStyle = resolveFusionStyle(
      caster.rig.fusionStyleId,
      caster.rig.fusionColorHex,
      caster.speciesId
    );
    const badgeCol = fStyle
      ? caster.rig.fusionColorHex || fStyle.primaryHex
      : ELEMENT_COLORS[sk.element] ?? '#f8fafc';
    caster.activeSkillVfxName = fStyle ? `${fStyle.title} · ${sk.name}` : sk.name;
    caster.activeSkillVfxTimer = 0.95;
    this.addDamagePopup(
      caster.pos,
      fStyle ? `${fStyle.impactTag} ${sk.name}!` : `${sk.name}!`,
      badgeCol,
      fStyle || isBossCaster ? 1.12 : 0.96
    );
    // Unique Fusion bonus signature strike so every fused Pal fights with its own style, color & impact!
    if (fStyle && isCasterComp) {
      const fDmg = Math.max(8, Math.round(powerDmg * (0.48 * fStyle.powerBonusMult)));
      const fCol = caster.rig.fusionColorHex || fStyle.primaryHex;
      const spread = fStyle.orbCount >= 5 ? 0.2 : 0.14;
      const shots = fStyle.mountPattern === 'rapid_burst' ? 3 : 2;
      for (let fi = 0; fi < shots; fi++) {
        const ang = (fi - (shots - 1) * 0.5) * spread;
        const fDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
        this.spawnProjectile(origin.clone(), fDir, 38, fDmg, fStyle.element, true, 18, fi === 0, caster.level, atkTier, {
          shape: fStyle.attackShape,
          radius: 0.36,
          spinRate: 12,
          gravity: fStyle.mountPattern === 'meteor_rain' ? 8.5 : 0,
          aoeRadius: fStyle.mountPattern === 'meteor_rain' ? 4.4 : 2.6,
          aoeColorHex: fCol,
          shockSec: fStyle.element === 'Electric' ? 1.4 : undefined,
          life: 2.3,
        });
      }
      this.spawnBurst(origin, fCol, 12);
      this.spawnBurst(origin, fStyle.accentHex, 8);
    }

    const bossOrbScale =
      caster.bossTier === 'god' || caster.bossTier === 'guardian' ? 1.65 : isBossCaster ? 1.45 : 1.0;

    // 0b. Bespoke Lv.60 Grizzbolt Guardian / Captured Grizzbolt 30-Skill Electric Arsenal + Lightning Blink!
    if (caster.speciesId === 'grizzbolt' && (isBossCaster || isCasterComp || caster.level >= 20)) {
      const fxCol = '#facc15';
      const accentCol = '#38bdf8';
      const baseOrigin = caster.pos.clone().add(new THREE.Vector3(0, isBossCaster ? 2.2 : 1.4, 0));
      const baseYaw = Math.atan2(dx, dz);

      // High-speed Lightning Blink / Teleport around target!
      const shouldBlink =
        lowerName.includes('blink') ||
        lowerName.includes('rush') ||
        lowerName.includes('slash') ||
        lowerName.includes('raijin') ||
        lowerName.includes('fang') ||
        ((caster.blinkCooldown ?? 0) <= 0 && dist > 6.5 && Math.random() < 0.42);
      if (shouldBlink) {
        caster.blinkCooldown = 2.6;
        const oldPos = caster.pos.clone();
        this.spawnBurst(oldPos.clone().add(new THREE.Vector3(0, 1.4, 0)), fxCol, 18);
        this.spawnShockwaveRing(oldPos, accentCol, 0.9, 0.35, 16);
        // Blink to flanking angle near target
        const flankAng = baseYaw + (Math.random() < 0.5 ? 1 : -1) * (Math.PI * 0.48 + Math.random() * 0.55);
        const blinkDist = Math.max(5.5, Math.min(11.5, dist * 0.45));
        caster.pos.x = targetPos.x - Math.sin(flankAng) * blinkDist;
        caster.pos.z = targetPos.z - Math.cos(flankAng) * blinkDist;
        caster.yaw = Math.atan2(targetPos.x - caster.pos.x, targetPos.z - caster.pos.z);
        caster.rig.root.position.copy(caster.pos);
        caster.rig.root.rotation.y = caster.yaw;
        this.spawnBurst(caster.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), accentCol, 22);
        this.spawnShockwaveRing(caster.pos, fxCol, 1.1, 0.4, 18);
        this.addDamagePopup(caster.pos, '⚡ LIGHTNING BLINK!', '#facc15', 1.12);
      }

      const newOrigin = caster.pos.clone().add(new THREE.Vector3(0, isBossCaster ? 2.2 : 1.4, 0));
      const newDir = new THREE.Vector3(targetPos.x - caster.pos.x, 0.08, targetPos.z - caster.pos.z).normalize();
      const shockDuration = 3.0; // 3 seconds continuous electrocution + visible low-battery drain!

      // Sky-strike / Pillar / Cage / Cataclysm skills
      if (
        lowerName.includes('tri-lightning') ||
        lowerName.includes('skyfall') ||
        lowerName.includes('thundercloud') ||
        lowerName.includes('cage') ||
        lowerName.includes('judgement') ||
        lowerName.includes('cataclysm') ||
        lowerName.includes('storm')
      ) {
        const bolts = lowerName.includes('cataclysm') || lowerName.includes('thundercloud') ? 4 : 3;
        for (let bi = 0; bi < bolts; bi++) {
          const ang = (bi / bolts) * Math.PI * 2 + Math.random() * 0.4;
          const rad = bi === 0 ? 0.5 : 4.2 + (bi % 2) * 2.5;
          const strikePos = new THREE.Vector3(
            targetPos.x + Math.cos(ang) * rad,
            targetPos.y,
            targetPos.z + Math.sin(ang) * rad
          );
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(2.2, 4.8, 24),
            new THREE.MeshBasicMaterial({
              color: bi % 2 === 0 ? 0xfacc15 : 0x38bdf8,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.85,
              depthWrite: false,
            })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(strikePos.x, strikePos.y + 0.18, strikePos.z);
          this.group.add(ring);
          this.pillarTelegraphs.push({
            mesh: ring,
            pos: strikePos,
            timer: 0.45 + bi * 0.16,
            damage: Math.max(24, Math.round(powerDmg * 0.85)),
            element: 'Electric',
            colorHex: bi % 2 === 0 ? 0xfacc15 : 0x38bdf8,
            aoeRadius: 5.5,
            fromPlayerTeam: isCasterComp,
            attackerLevel: caster.level,
            attackerTier: atkTier,
            attackerIsAlpha: isBossCaster,
            style: 'thunderstorm_call',
          });
        }
        this.trimPillarTelegraphs(14);
        // Also fire an immediate 3s electrocution bolt directly at target
        this.spawnProjectile(newOrigin, newDir, 44, Math.round(powerDmg * 0.72), 'Electric', isCasterComp, 18, false, caster.level, atkTier, {
          shape: 'plasma_dart',
          radius: 0.52 * bossOrbScale,
          homingDegPerSec: 65,
          aoeRadius: 4.0,
          aoeColorHex: fxCol,
          shockSec: shockDuration,
          life: 2.6,
          isAlpha: isBossCaster,
        });
        this.spawnBurst(newOrigin, fxCol, 18);
        soundFX.playAttack(true);
        return;
      }

      // Railgun / Beam / Minigun / Barrage / Nova / Slam / EMP skills
      const isBarrage =
        lowerName.includes('minigun') ||
        lowerName.includes('barrage') ||
        lowerName.includes('chain') ||
        lowerName.includes('rail') ||
        lowerName.includes('cannon');
      const isNova =
        lowerName.includes('nova') ||
        lowerName.includes('shockwave') ||
        lowerName.includes('slam') ||
        lowerName.includes('emp') ||
        lowerName.includes('pulse') ||
        lowerName.includes('roar') ||
        lowerName.includes('spiral');

      if (isNova) {
        this.spawnShockwaveRing(caster.pos, fxCol, 1.4, 0.55, 24);
        this.spawnShockwaveRing(caster.pos, accentCol, 1.1, 0.45, 20);
        const spokes = 8;
        for (let si = 0; si < spokes; si++) {
          const sa = (si / spokes) * Math.PI * 2 + baseYaw;
          const sv = new THREE.Vector3(Math.cos(sa), 0.04, Math.sin(sa)).normalize();
          this.spawnProjectile(newOrigin.clone().addScaledVector(sv, 1.6), sv, 34, Math.round(powerDmg * 0.58), 'Electric', isCasterComp, 16, false, caster.level, atkTier, {
            shape: si % 2 === 0 ? 'plasma_dart' : 'power_bomb',
            radius: 0.46 * bossOrbScale,
            aoeRadius: 3.6,
            aoeColorHex: si % 2 === 0 ? fxCol : accentCol,
            shockSec: shockDuration,
            life: 2.2,
            isAlpha: isBossCaster,
          });
        }
        // Direct homing EMP shock bolt
        this.spawnProjectile(newOrigin, newDir, 42, Math.round(powerDmg * 0.85), 'Electric', isCasterComp, 20, false, caster.level, atkTier, {
          shape: 'vortex_lance',
          radius: 0.55 * bossOrbScale,
          homingDegPerSec: 80,
          aoeRadius: 4.5,
          aoeColorHex: accentCol,
          shockSec: shockDuration,
          life: 2.6,
          isAlpha: isBossCaster,
        });
        soundFX.playAttack(true);
        return;
      }

      const shotCount = isBarrage ? 6 : 3;
      const newYaw = Math.atan2(newDir.x, newDir.z);
      for (let vi = 0; vi < shotCount; vi++) {
        const spread = (vi - (shotCount - 1) * 0.5) * (isBarrage ? 0.13 : 0.18);
        const ang = newYaw + spread;
        const sv = new THREE.Vector3(Math.sin(ang), 0.05, Math.cos(ang)).normalize();
        this.spawnProjectile(
          newOrigin.clone().addScaledVector(sv, 1.5),
          sv,
          isBarrage ? 48 : 38,
          Math.max(16, Math.round(powerDmg * (isBarrage ? 0.55 : 0.78))),
          'Electric',
          isCasterComp,
          16,
          false,
          caster.level,
          atkTier,
          {
            shape: vi % 2 === 0 ? 'plasma_dart' : 'orb',
            radius: 0.45 * bossOrbScale,
            homingDegPerSec: 55,
            aoeRadius: 3.2,
            aoeColorHex: vi % 2 === 0 ? fxCol : accentCol,
            shockSec: shockDuration,
            life: 2.6,
            isAlpha: isBossCaster,
          }
        );
      }
      this.spawnBurst(newOrigin, fxCol, 16);
      soundFX.playAttack(true);
      return;
    }

    // 0. Bespoke multi-pattern boss signature movesets for Obsidian Cathedral Guardians (12 unique skills each!)
    if (caster.speciesId === 'pyrohex' || caster.speciesId === 'aetherjet') {
      const isPyro = caster.speciesId === 'pyrohex';
      const fxCol = isPyro ? '#ff3bbd' : sk.element === 'Electric' ? '#38bdf8' : '#ff4da6';
      const accentCol = isPyro ? '#f97316' : '#a855f7';
      const baseOrigin = caster.pos.clone().add(new THREE.Vector3(0, 2.4, 0));
      const baseYaw = Math.atan2(dx, dz);

      const isUltimate =
        lowerName.includes('bloom') ||
        lowerName.includes('supernova') ||
        lowerName.includes('cataclysm') ||
        lowerName.includes('zero');
      // Never nerf captured bosses to 0.45x at combat standoff range!
      const proximityMult = isCasterComp
        ? dist < 14
          ? isUltimate
            ? 2.8
            : 2.05
          : isUltimate
          ? 2.2
          : 1.65
        : dist < 11
        ? isUltimate
          ? 3.2
          : 2.15
        : dist < 20
        ? isUltimate
          ? 1.7
          : 1.25
        : isUltimate
        ? 1.35
        : 0.95;
      const tunedDmg = Math.max(12, Math.round(powerDmg * proximityMult));

      // 1. Double-Helix Spiral Galaxy Barrage!
      if (lowerName.includes('spiral') || lowerName.includes('helix')) {
        const arms = 2;
        const perArm = 5;
        for (let arm = 0; arm < arms; arm++) {
          for (let i = 0; i < perArm; i++) {
            const a = baseYaw + arm * Math.PI + i * 0.42;
            const v = new THREE.Vector3(Math.sin(a), 0.08 + i * 0.03, Math.cos(a)).normalize();
            this.spawnProjectile(baseOrigin.clone().addScaledVector(v, 1.4 + i * 0.7), v, 26 + i * 2, Math.round(tunedDmg * 0.44), sk.element, isCasterComp, 11, false, caster.level, atkTier, {
              shape: 'orb',
              radius: 0.42,
              aoeRadius: 3.2,
              aoeColorHex: arm === 0 ? fxCol : accentCol,
              life: 2.3,
              isAlpha: true,
            });
          }
        }
        this.spawnBurst(baseOrigin, fxCol, 18);
        soundFX.playAttack(true);
        return;
      }

      // 2. X + + Intersecting Cross-Star Shatter!
      if (lowerName.includes('shatter')) {
        for (let i = 0; i < 8; i++) {
          const a = baseYaw + (i / 8) * Math.PI * 2;
          const v = new THREE.Vector3(Math.sin(a), 0.02, Math.cos(a)).normalize();
          for (let seg = 0; seg < 2; seg++) {
            this.spawnProjectile(baseOrigin.clone().addScaledVector(v, 1.6 + seg * 2.2), v, 38, Math.round(tunedDmg * 0.48), sk.element, isCasterComp, 12, false, caster.level, atkTier, {
              shape: 'plasma_dart',
              radius: 0.46,
              aoeRadius: 2.8,
              aoeColorHex: i % 2 === 0 ? fxCol : accentCol,
              life: 2.0,
              isAlpha: true,
            });
          }
        }
        this.spawnBurst(baseOrigin, accentCol, 22);
        soundFX.playAttack(true);
        return;
      }

      // 3. Diagonal Angled Comet Storm!
      if (lowerName.includes('comet') || lowerName.includes('cascade')) {
        for (let i = 0; i < 6; i++) {
          const ox = (Math.random() - 0.5) * 18;
          const oz = (Math.random() - 0.5) * 18;
          const sky = new THREE.Vector3(targetPos.x + ox - 8, targetPos.y + 24 + i * 2, targetPos.z + oz - 6);
          const dive = new THREE.Vector3(targetPos.x + ox - sky.x, targetPos.y - sky.y, targetPos.z + oz - sky.z).normalize();
          this.spawnProjectile(sky, dive, 34, Math.round(tunedDmg * 0.52), sk.element, isCasterComp, 14, false, caster.level, atkTier, {
            shape: isPyro ? 'power_bomb' : 'ice_lance',
            radius: 0.58,
            gravity: 6,
            aoeRadius: 4.8,
            aoeColorHex: i % 2 === 0 ? fxCol : accentCol,
            life: 2.2,
            isAlpha: true,
          });
        }
        this.spawnBurst(targetPos.clone().add(new THREE.Vector3(0, 1.4, 0)), fxCol, 18);
        soundFX.playAttack(true);
        return;
      }

      // 4. Sweeping Boomerang Crescent Storm!
      if (lowerName.includes('boomerang') || lowerName.includes('hydro_slicer')) {
        [-0.36, -0.18, 0.18, 0.36].forEach((off, idx) => {
          const a = baseYaw + off;
          const v = new THREE.Vector3(Math.sin(a), 0.04, Math.cos(a)).normalize();
          this.spawnProjectile(baseOrigin.clone().addScaledVector(v, 1.5), v, 30, Math.round(tunedDmg * 0.54), sk.element, isCasterComp, 12, false, caster.level, atkTier, {
            shape: 'hydro_slicer',
            radius: 0.55,
            aoeRadius: 3.6,
            aoeColorHex: idx % 2 === 0 ? fxCol : accentCol,
            life: 2.2,
            isAlpha: true,
          });
        });
        this.spawnBurst(baseOrigin, fxCol, 16);
        soundFX.playAttack(true);
        return;
      }

      // 5. Staggered Rapid Chain Volley!
      if (lowerName.includes('chain') || lowerName.includes('volley')) {
        for (let i = 0; i < 6; i++) {
          const ang = baseYaw + (Math.random() - 0.5) * 0.24;
          const v = new THREE.Vector3(Math.sin(ang), 0.05, Math.cos(ang)).normalize();
          this.spawnProjectile(baseOrigin.clone().addScaledVector(v, 1.2 + i * 1.1), v, 40 + i * 2, Math.round(tunedDmg * 0.42), sk.element, isCasterComp, 10, false, caster.level, atkTier, {
            shape: 'plasma_dart',
            radius: 0.38,
            aoeRadius: 2.6,
            aoeColorHex: i % 2 === 0 ? fxCol : accentCol,
            life: 1.9,
            isAlpha: true,
          });
        }
        this.spawnBurst(baseOrigin, accentCol, 14);
        soundFX.playAttack(true);
        return;
      }

      if (lowerName.includes('nova') || lowerName.includes('bloom') || lowerName.includes('ring') || lowerName.includes('cyclone') || lowerName.includes('shockwave') || lowerName.includes('surge') || lowerName.includes('fang')) {
        // 360° Radial Energy Nova Burst + expanding shockwave ring!
        const spokes = isUltimate ? 16 : 12;
        for (let i = 0; i < spokes; i++) {
          const a = baseYaw + (i / spokes) * Math.PI * 2;
          const v = new THREE.Vector3(Math.sin(a), 0.04, Math.cos(a)).normalize();
          this.spawnProjectile(baseOrigin.clone(), v, isUltimate ? 30 : 25, Math.round(tunedDmg * 0.62), sk.element, isCasterComp, 14, false, caster.level, atkTier, {
            shape: isPyro ? 'spirit_flame' : 'orb',
            radius: (isUltimate ? 0.78 : 0.62) * bossOrbScale,
            aoeRadius: isUltimate ? 7.2 : 4.8,
            aoeColorHex: i % 2 === 0 ? fxCol : accentCol,
            life: 2.8,
            isAlpha: true,
          });
        }
        this.spawnBurst(baseOrigin, fxCol, 34);
        this.spawnBurst(baseOrigin, accentCol, 22);
        soundFX.playAttack(true);
        return;
      }

      if (lowerName.includes('meteor') || lowerName.includes('rain') || lowerName.includes('pillar')) {
        // Falling Star / Hex Meteor Rain with glowing bomb arcs around target!
        const count = lowerName.includes('pillar') ? 8 : 7;
        for (let i = 0; i < count; i++) {
          const ox = (Math.random() - 0.5) * 18;
          const oz = (Math.random() - 0.5) * 18;
          const sky = new THREE.Vector3(targetPos.x + ox, targetPos.y + 22 + i * 2.5, targetPos.z + oz);
          this.spawnProjectile(sky, new THREE.Vector3(0, -1, 0), 28, Math.round(tunedDmg * 0.55), sk.element, isCasterComp, 16, false, caster.level, atkTier, {
            shape: isPyro ? 'power_bomb' : 'ice_lance',
            radius: 0.65,
            gravity: 10,
            aoeRadius: 5.5,
            aoeColorHex: i % 2 === 0 ? fxCol : accentCol,
            life: 2.6,
            isAlpha: true,
          });
        }
        this.spawnBurst(targetPos.clone().add(new THREE.Vector3(0, 1.5, 0)), fxCol, 30);
        soundFX.playAttack(true);
        return;
      }

      if (lowerName.includes('fan') || lowerName.includes('trio') || lowerName.includes('salvo') || lowerName.includes('barrage') || lowerName.includes('cross')) {
        // Multi-shot spread fan / missile bomb volley!
        const shots = lowerName.includes('trio') ? 3 : 6;
        const spread = lowerName.includes('fan') ? 0.22 : 0.16;
        for (let i = 0; i < shots; i++) {
          const ang = baseYaw + (i - (shots - 1) / 2) * spread;
          const v = new THREE.Vector3(Math.sin(ang), 0.12, Math.cos(ang)).normalize();
          this.spawnProjectile(baseOrigin.clone().addScaledVector(v, 1.8), v, 32, Math.round(tunedDmg * 0.52), sk.element, isCasterComp, 11, false, caster.level, atkTier, {
            shape: isPyro ? 'power_bomb' : 'plasma_dart',
            radius: 0.44,
            gravity: lowerName.includes('salvo') ? 6.5 : 0,
            aoeRadius: 3.6,
            aoeColorHex: i % 2 === 0 ? fxCol : accentCol,
            life: 2.4,
            isAlpha: true,
          });
        }
        this.spawnBurst(baseOrigin, fxCol, 22);
        soundFX.playAttack(true);
        return;
      }

      if (lowerName.includes('blink') || lowerName.includes('dive') || lowerName.includes('dash')) {
        // Blink flash forward (respects standoff gap!) + twin crescent blasts!
        const step = Math.max(0, Math.min(10, dist - 12));
        caster.pos.x += (dx / dist) * step;
        caster.pos.z += (dz / dist) * step;
        this.spawnBurst(caster.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), fxCol, 24);
        [-0.24, 0, 0.24].forEach((off) => {
          const a = baseYaw + off;
          this.spawnProjectile(baseOrigin.clone(), new THREE.Vector3(Math.sin(a), 0.04, Math.cos(a)).normalize(), 32, Math.round(tunedDmg * 0.65), sk.element, isCasterComp, 12, false, caster.level, atkTier, {
            shape: isPyro ? 'hydro_slicer' : 'ice_lance',
            radius: 0.52,
            aoeRadius: 3.8,
            aoeColorHex: accentCol,
            life: 2.0,
            isAlpha: true,
          });
        });
        soundFX.playAttack(true);
        return;
      }

      if (lowerName.includes('beam') || lowerName.includes('wave') || lowerName.includes('arc') || lowerName.includes('cleave') || lowerName.includes('lash')) {
        // High-velocity piercing laser/flame stroke stream!
        for (let i = 0; i < 5; i++) {
          const o = baseOrigin.clone().addScaledVector(dir, 1.4 + i * 1.45);
          this.spawnProjectile(o, dir.clone(), 42, Math.round(tunedDmg * 0.52), sk.element, isCasterComp, 14, false, caster.level, atkTier, {
            shape: 'plasma_dart',
            radius: 0.5,
            aoeRadius: 3.2,
            aoeColorHex: i % 2 === 0 ? fxCol : accentCol,
            life: 2.2,
            isAlpha: true,
          });
        }
        this.spawnBurst(baseOrigin, fxCol, 24);
        soundFX.playAttack(true);
        return;
      }

      if (lowerName.includes('vortex')) {
        // Dark-flame implosion vortex ring!
        this.spawnBurst(targetPos.clone().add(new THREE.Vector3(0, 1.4, 0)), '#c026d3', 32);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const rim = new THREE.Vector3(targetPos.x + Math.cos(a) * 12, targetPos.y + 1.5, targetPos.z + Math.sin(a) * 12);
          const inward = new THREE.Vector3(targetPos.x - rim.x, 0, targetPos.z - rim.z).normalize();
          this.spawnProjectile(rim, inward, 19, Math.round(tunedDmg * 0.48), sk.element, isCasterComp, 12, false, caster.level, atkTier, {
            shape: 'orb',
            radius: 0.48,
            aoeRadius: 3.4,
            aoeColorHex: '#c026d3',
            life: 2.0,
            isAlpha: true,
          });
        }
        soundFX.playAttack(true);
        return;
      }

      // Additional signature patterns so ALL 22 Pyrohex & Aetherjet skills feel truly distinct!
      if (lowerName.includes('lotus') || lowerName.includes('prism zero') || lowerName.includes('supernova') || lowerName.includes('phoenix')) {
        // Double-tier expanding crescent + vortex lance nova!
        for (let i = 0; i < 10; i++) {
          const a = baseYaw + (i / 10) * Math.PI * 2;
          const v = new THREE.Vector3(Math.sin(a), 0.05, Math.cos(a)).normalize();
          this.spawnProjectile(baseOrigin.clone(), v, 42, Math.round(tunedDmg * 0.56), sk.element, isCasterComp, 15, false, caster.level, atkTier, {
            shape: i % 2 === 0 ? 'crescent_wave' : 'vortex_lance',
            radius: 0.62 * bossOrbScale,
            homingDegPerSec: 44,
            aoeRadius: 4.4,
            aoeColorHex: i % 2 === 0 ? fxCol : accentCol,
            life: 3.4,
            isAlpha: true,
          });
        }
        this.spawnShockwaveRing(baseOrigin, fxCol, 1.5, 0.45, 22);
        this.spawnBurst(baseOrigin, accentCol, 24);
        soundFX.playAttack(true);
        return;
      }

      if (lowerName.includes('razor') || lowerName.includes('blade') || lowerName.includes('wing') || lowerName.includes('disc') || lowerName.includes('tail')) {
        // Triple razor-spinning gale discs carving horizontally toward target
        [-0.22, 0, 0.22].forEach((off, idx) => {
          const a = baseYaw + off;
          const v = new THREE.Vector3(Math.sin(a), 0.04, Math.cos(a)).normalize();
          this.spawnProjectile(baseOrigin.clone().addScaledVector(v, 2.0), v, 48, Math.round(tunedDmg * 0.62), sk.element, isCasterComp, 14, false, caster.level, atkTier, {
            shape: 'gale_disc',
            radius: 0.64 * bossOrbScale,
            spinRate: 18,
            homingDegPerSec: 42,
            aoeRadius: 3.8,
            aoeColorHex: idx === 1 ? accentCol : fxCol,
            life: 3.2,
            isAlpha: true,
          });
        });
        this.spawnShockwaveRing(baseOrigin, accentCol, 1.15, 0.36, 16);
        soundFX.playAttack(true);
        return;
      }

      if (lowerName.includes('rail') || lowerName.includes('spear') || lowerName.includes('lance') || lowerName.includes('bolt') || lowerName.includes('plasma')) {
        // Supersonic converging 3-spear vortex lance salvo
        [-0.14, 0, 0.14].forEach((off, idx) => {
          const a = baseYaw + off;
          const v = new THREE.Vector3(Math.sin(a), 0.05, Math.cos(a)).normalize();
          this.spawnProjectile(baseOrigin.clone().addScaledVector(v, 1.8), v, 58, Math.round(tunedDmg * 0.64), sk.element, isCasterComp, 14, false, caster.level, atkTier, {
            shape: 'vortex_lance',
            radius: 0.56 * bossOrbScale,
            homingDegPerSec: 68,
            aoeRadius: 3.6,
            aoeColorHex: idx === 1 ? accentCol : fxCol,
            life: 3.0,
            isAlpha: true,
          });
        });
        this.spawnShockwaveRing(baseOrigin, fxCol, 1.1, 0.32, 16);
        this.spawnBurst(baseOrigin, fxCol, 16);
        soundFX.playAttack(true);
        return;
      }

      // Default signature curved crescent wave
      this.spawnProjectile(baseOrigin.clone().addScaledVector(dir, 1.8), dir.clone(), 44, tunedDmg, sk.element, isCasterComp, 13, false, caster.level, atkTier, {
        shape: isPyro ? 'crescent_wave' : 'vortex_lance',
        radius: 0.62 * bossOrbScale,
        homingDegPerSec: 52,
        aoeRadius: 4.2,
        aoeColorHex: fxCol,
        life: 3.4,
        isAlpha: true,
      });
      this.spawnBurst(baseOrigin, fxCol, 16);
      soundFX.playAttack(true);
      return;
    }

    // 0a. Lamball Roly Poly rolling ball charge
    if (lowerName.includes('roly poly')) {
      caster.stamina = Math.max(0, caster.stamina - 14);
      caster.rollingTimer = 0.95;
      caster.rollDirX = dx / dist;
      caster.rollDirZ = dz / dist;
      caster.rollAngle = 0;
      this.spawnBurst(origin, '#f8fafc', 10);
      soundFX.playAttack(true);
      return;
    }

    // 0b. Tanzee Cheery Rifle (5-round AK-47 tracer burst!)
    if (lowerName.includes('cheery rifle')) {
      caster.stamina = Math.max(0, caster.stamina - 10);
      const spreads = [-0.09, -0.045, 0, 0.045, 0.09];
      const perBullet = Math.max(4, Math.round(powerDmg / 3.0));
      spreads.forEach((ang, idx) => {
        const bDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
        const startPt = origin.clone().addScaledVector(bDir, 0.35 + idx * 0.55);
        this.spawnProjectile(startPt, bDir, 54, perBullet, sk.element, isCasterComp, 6, false, caster.level, atkTier, {
          shape: 'plasma_dart',
          radius: 0.16,
          aoeColorHex: sk.element === 'Fire' ? '#f97316' : '#facc15',
          life: 1.2,
          isAlpha: caster.isAlpha,
        });
      });
      this.spawnBurst(origin.clone().addScaledVector(dir, 0.6), '#facc15', 8);
      soundFX.playAttack(true);
      return;
    }

    // 0b2. Sibelyx Air Blade (3-way sharp spinning air crescent fan)
    if (lowerName.includes('air blade')) {
      const spreads = [-0.22, 0, 0.22];
      const perBlade = Math.max(5, Math.round(powerDmg / 2.2));
      spreads.forEach((ang) => {
        const bDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
        this.spawnProjectile(origin, bDir, 42, perBlade, 'Neutral', isCasterComp, 14, false, caster.level, atkTier, {
          shape: 'plasma_dart',
          radius: 0.32,
          spinRate: 14,
          aoeColorHex: '#e2e8f0',
          life: 1.9,
          isAlpha: caster.isAlpha,
        });
      });
      this.spawnShockwaveRing(origin, '#e2e8f0', 0.7, 0.3, 10);
      soundFX.playAttack(true);
      return;
    }

    // 0b3. Sibelyx Diamond Rain (5 falling ice meteors onto target area)
    if (lowerName.includes('diamond rain')) {
      const perShard = Math.max(8, Math.round(powerDmg / 2.6));
      for (let i = 0; i < 5; i++) {
        const ox = (Math.random() - 0.5) * 3.8;
        const oz = (Math.random() - 0.5) * 3.8;
        const dropOrigin = new THREE.Vector3(targetPos.x + ox, targetPos.y + 11 + i * 2.4, targetPos.z + oz);
        const dropDir = new THREE.Vector3(0, -1, 0);
        this.spawnProjectile(dropOrigin, dropDir, 18, perShard, 'Ice', isCasterComp, 22, false, caster.level, atkTier, {
          shape: 'boulder',
          radius: 0.44,
          spinRate: 8,
          gravity: 16,
          aoeRadius: 3.4,
          aoeColorHex: '#38bdf8',
          life: 1.8,
          isAlpha: caster.isAlpha,
        });
      }
      this.spawnShockwaveRing(targetPos, '#38bdf8', 1.4, 0.55, 12);
      soundFX.playAttack(true);
      return;
    }

    // 0b4. Grizzbolt Minigun Burst (8-round rapid electric tracer spray)
    if (lowerName.includes('minigun burst')) {
      caster.stamina = Math.max(0, caster.stamina - 14);
      const spreads = [-0.14, -0.1, -0.06, -0.02, 0.02, 0.06, 0.1, 0.14];
      const perRound = Math.max(4, Math.round(powerDmg / 4.0));
      spreads.forEach((ang, idx) => {
        const bDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
        const startPt = origin.clone().addScaledVector(bDir, 0.4 + idx * 0.45);
        this.spawnProjectile(startPt, bDir, 52, perRound, 'Electric', isCasterComp, 7, false, caster.level, atkTier, {
          shape: 'plasma_dart',
          radius: 0.18,
          aoeColorHex: '#facc15',
          shockSec: 1.4,
          life: 1.3,
          isAlpha: caster.isAlpha,
        });
      });
      this.spawnShockwaveRing(origin, '#facc15', 0.85, 0.3, 10);
      soundFX.playAttack(true);
      return;
    }

    // 0c. Fenglope Cloud Tempest / Anubis Forceful Charge / Surfing Slam / Emperor Slide / Cthulhu Dash / Chicken Rush / Punch Flurry / Hard Head
    if (
      lowerName.includes('cloud tempest') ||
      lowerName.includes('forceful charge') ||
      lowerName.includes('surfing slam') ||
      lowerName.includes('emperor slide') ||
      lowerName.includes('cthulhu dash') ||
      lowerName.includes('chicken rush') ||
      lowerName.includes('punch flurry') ||
      lowerName.includes('reckless charge') ||
      lowerName.includes('slime bounce')
    ) {
      caster.stamina = Math.max(0, caster.stamina - 16);
      caster.flurryTimer = lowerName.includes('cloud tempest') ? 0.92 : 0.78;
      caster.flurryHitsDone = 0;
      caster.rollDirX = dx / dist;
      caster.rollDirZ = dz / dist;
      this.spawnBurst(origin, badgeCol, 14);
      this.spawnShockwaveRing(caster.pos, badgeCol, 0.95, 0.38, 11);
      soundFX.playAttack(true);
      return;
    }

    // 0d. Fire skills: Huggy Fire, Ignis Blast, Ignis Breath, Flare Arrow, Flare Storm, Fire Ball
    if (
      lowerName.includes('huggy fire') ||
      lowerName.includes('ignis') ||
      lowerName.includes('flare') ||
      lowerName.includes('fire ball')
    ) {
      const count = lowerName.includes('flare arrow') ? 3 : lowerName.includes('huggy fire') || lowerName.includes('ignis breath') ? 5 : 1;
      const perShot = Math.max(4, Math.round(powerDmg / (count > 1 ? count * 0.65 : 1)));
      const isBigFire = lowerName.includes('fire ball') || lowerName.includes('flare storm');
      for (let i = 0; i < count; i++) {
        const ang = count === 1 ? 0 : (i - (count - 1) * 0.5) * 0.14;
        const fDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
        this.spawnProjectile(origin, fDir, isBigFire ? 34 : 46, Math.round(perShot * 1.15), 'Fire', isCasterComp, isBigFire ? 28 : 18, false, caster.level, atkTier, {
          shape: isBigFire ? 'power_bomb' : 'crescent_wave',
          radius: isBigFire ? 0.56 : 0.36,
          spinRate: isBigFire ? 10 : undefined,
          aoeRadius: isBigFire ? 4.8 : 2.8,
          aoeColorHex: '#f97316',
          homingDegPerSec: lowerName.includes('flare arrow') ? 76 : 48,
          life: 2.3,
          isAlpha: caster.isAlpha,
        });
      }
      this.spawnShockwaveRing(origin, '#f97316', isBigFire ? 1.25 : 0.86, 0.36, 13);
      this.spawnBurst(origin, '#fde047', 16);
      soundFX.playAttack(true);
      return;
    }

    // 0e. Water & Ice skills: Aqua Gun, Hydro Jet, Bubble Blast, Aqua Burst, Ice Missile, Icicle Cutter, Frost Burst, Blizzard Spike
    if (
      lowerName.includes('aqua gun') ||
      lowerName.includes('hydro jet') ||
      lowerName.includes('bubble blast') ||
      lowerName.includes('aqua burst') ||
      lowerName.includes('ice missile') ||
      lowerName.includes('icicle cutter') ||
      lowerName.includes('frost burst') ||
      lowerName.includes('blizzard spike')
    ) {
      if (lowerName.includes('hydro jet')) {
        // Twin supersonic hydro torpedoes + pressurized launch ring
        [-0.08, 0.08].forEach((ang) => {
          const wDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
          this.spawnProjectile(origin, wDir, 54, Math.max(6, Math.round(powerDmg * 0.72)), 'Water', isCasterComp, 16, false, caster.level, atkTier, {
            shape: 'vortex_lance',
            radius: 0.34,
            homingDegPerSec: 52,
            aoeColorHex: '#38bdf8',
            life: 2.0,
            isAlpha: caster.isAlpha,
          });
        });
        this.spawnShockwaveRing(origin, '#38bdf8', 0.85, 0.32, 11);
        this.spawnBurst(origin, '#bae6fd', 12);
        soundFX.playAttack(true);
        return;
      }

      if (lowerName.includes('bubble blast')) {
        // 5 slow iridescent homing bubbles fan
        const perBubble = Math.max(4, Math.round(powerDmg / 2.8));
        [-0.36, -0.18, 0, 0.18, 0.36].forEach((ang, idx) => {
          const bDir = new THREE.Vector3(dx / dist, 0.12 + (idx % 2) * 0.08, dz / dist)
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), ang)
            .normalize();
          this.spawnProjectile(origin, bDir, 15, perBubble, 'Water', isCasterComp, 12, false, caster.level, atkTier, {
            shape: 'bubble_orb',
            radius: 0.34,
            homingDegPerSec: 48,
            aoeRadius: 2.2,
            aoeColorHex: '#7dd3fc',
            life: 3.1,
            isAlpha: caster.isAlpha,
          });
        });
        this.spawnBurst(origin, '#7dd3fc', 12);
        soundFX.playAttack(true);
        return;
      }

      if (lowerName.includes('ice missile')) {
        // 3 staggered airborne homing crystal ice lances
        const perLance = Math.max(4, Math.round(powerDmg / 2.1));
        [-0.22, 0, 0.22].forEach((ang, idx) => {
          const launchOrigin = origin.clone().add(new THREE.Vector3(Math.cos(ang) * 0.45, 0.8 + (idx === 1 ? 0.35 : 0), 0));
          const iDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
          this.spawnProjectile(launchOrigin, iDir, 44, Math.max(6, Math.round(perLance * 1.15)), 'Ice', isCasterComp, 18, false, caster.level, atkTier, {
            shape: 'vortex_lance',
            radius: 0.34,
            homingDegPerSec: 72,
            aoeRadius: 2.2,
            aoeColorHex: '#bae6fd',
            life: 2.5,
            isAlpha: caster.isAlpha,
          });
        });
        this.spawnShockwaveRing(origin, '#67e8f9', 0.9, 0.3, 11);
        this.spawnBurst(origin, '#bae6fd', 14);
        soundFX.playAttack(true);
        return;
      }

      const isGiant = lowerName.includes('aqua burst') || lowerName.includes('blizzard spike') || lowerName.includes('frost burst');
      const shape: ProjectileShape = lowerName.includes('aqua burst')
        ? 'aqua_burst_sphere'
        : isGiant
        ? 'power_bomb'
        : lowerName.includes('aqua gun')
        ? 'bubble_orb'
        : 'ice_lance';
      this.spawnProjectile(origin, dir, isGiant ? 22 : 34, powerDmg, sk.element, isCasterComp, isGiant ? 32 : 14, false, caster.level, atkTier, {
        shape,
        radius: isGiant ? 0.62 : 0.3,
        spinRate: isGiant ? 6.5 : undefined,
        aoeRadius: lowerName.includes('blizzard spike') ? 5.6 : isGiant ? 4.6 : undefined,
        aoeColorHex: badgeCol,
        life: 2.5,
        isAlpha: caster.isAlpha,
      });
      this.spawnBurst(origin, badgeCol, 12);
      soundFX.playAttack(true);
      return;
    }

    // 0f. Electric Blast Punch / Shockwave / Spark Blast / Lightning Streak / Thunder Rail
    if (lowerName.includes('blast punch')) {
      caster.flurryTimer = 0.58;
      caster.flurryHitsDone = 0;
      caster.rollDirX = dx / dist;
      caster.rollDirZ = dz / dist;
      this.spawnProjectile(origin, dir, 38, Math.round(powerDmg * 1.15), 'Electric', isCasterComp, 30, false, caster.level, atkTier, {
        shape: 'power_bomb',
        radius: 0.55,
        spinRate: 12,
        aoeRadius: 4.4,
        aoeColorHex: '#38bdf8',
        shockSec: 2.8,
        life: 0.9,
        isAlpha: caster.isAlpha,
      });
      this.spawnShockwaveRing(caster.pos, '#facc15', 1.15, 0.42, 13);
      this.spawnBurst(origin, '#38bdf8', 14);
      soundFX.playAttack(true);
      return;
    }

    if (lowerName.includes('shockwave') || lowerName.includes('spark blast') || lowerName.includes('lightning streak')) {
      const isStreak = lowerName.includes('lightning streak');
      const spreads = isStreak ? [-0.14, 0, 0.14] : [0];
      const perBolt = isStreak ? Math.max(5, Math.round(powerDmg / 1.9)) : powerDmg;
      spreads.forEach((ang) => {
        const eDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
        this.spawnProjectile(origin, eDir, isStreak ? 54 : 46, Math.round(perBolt * 1.18), 'Electric', isCasterComp, 22, false, caster.level, atkTier, {
          shape: isStreak ? 'vortex_lance' : 'gale_disc',
          radius: lowerName.includes('shockwave') ? 0.44 : 0.34,
          spinRate: isStreak ? undefined : 15,
          homingDegPerSec: 68,
          aoeRadius: lowerName.includes('shockwave') ? 5.0 : 3.1,
          aoeColorHex: '#facc15',
          shockSec: 1.8,
          life: 2.1,
          isAlpha: caster.isAlpha,
        });
      });
      this.spawnShockwaveRing(caster.pos, '#facc15', lowerName.includes('shockwave') ? 1.25 : 0.9, 0.38, 14);
      this.spawnBurst(origin, '#fde047', 14);
      soundFX.playAttack(true);
      return;
    }

    // 0g. Flashy Dark / Ice / Ink / Sand Skills: Smoke Jet, Sand Tornado, Torrential Blast, Hydro Slicer, Spirit Flame, Dark Ball, Dark Whisp, Crystal Breath, Nightmare Ball, Shadow Burst, Poison Blast, Blade Beam
    if (lowerName.includes('smoke jet')) {
      const count = 3;
      const perInk = Math.max(4, Math.round(powerDmg / 1.9));
      [-0.2, 0, 0.2].forEach((ang) => {
        const sDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
        this.spawnProjectile(origin, sDir, 28, perInk, 'Dark', isCasterComp, 18, false, caster.level, atkTier, {
          shape: 'smoke_jet',
          radius: 0.42,
          spinRate: 7,
          aoeRadius: 3.4,
          aoeColorHex: '#9333ea',
          life: 1.9,
          isAlpha: caster.isAlpha,
        });
      });
      caster.flurryTimer = 0.55;
      caster.flurryHitsDone = 0;
      caster.rollDirX = dx / dist;
      caster.rollDirZ = dz / dist;
      this.spawnBurst(origin, '#1e1b4b', 16);
      this.spawnShockwaveRing(caster.pos, '#9333ea', 1.0, 0.36, 11);
      soundFX.playAttack(true);
      return;
    }

    if (lowerName.includes('sand tornado')) {
      [-0.24, 0.24].forEach((ang) => {
        const tOrigin = origin.clone().add(new THREE.Vector3(Math.cos(ang) * 1.1, 0.2, Math.sin(ang) * 1.1));
        const tDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang * 0.45);
        this.spawnProjectile(tOrigin, tDir, 24, Math.max(6, Math.round(powerDmg * 0.65)), 'Ground', isCasterComp, 24, false, caster.level, atkTier, {
          shape: 'sand_tornado',
          radius: 0.52,
          spinRate: 14,
          aoeRadius: 3.4,
          aoeColorHex: '#d97706',
          homingDegPerSec: 36,
          life: 2.5,
          isAlpha: caster.isAlpha,
        });
      });
      this.spawnShockwaveRing(caster.pos, '#d97706', 1.1, 0.4, 12);
      this.spawnBurst(origin, '#fde68a', 14);
      soundFX.playAttack(true);
      return;
    }

    if (lowerName.includes('hydro slicer') || lowerName.includes('torrential blast')) {
      const isTorrent = lowerName.includes('torrential');
      const spreads = isTorrent ? [-0.28, -0.14, 0, 0.14, 0.28] : [-0.18, 0, 0.18];
      const perWave = Math.max(5, Math.round(powerDmg / (isTorrent ? 2.5 : 1.9)));
      spreads.forEach((ang) => {
        const wDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
        this.spawnProjectile(origin, wDir, 38, perWave, 'Water', isCasterComp, 18, false, caster.level, atkTier, {
          shape: isTorrent ? 'aqua_burst_sphere' : 'hydro_slicer',
          radius: isTorrent ? 0.48 : 0.44,
          spinRate: isTorrent ? 7 : 0,
          aoeRadius: isTorrent ? 3.5 : 2.2,
          aoeColorHex: '#38bdf8',
          life: 2.2,
          isAlpha: caster.isAlpha,
        });
      });
      this.spawnShockwaveRing(caster.pos, '#38bdf8', 1.0, 0.4, 13);
      this.spawnBurst(origin, '#bae6fd', 15);
      soundFX.playAttack(true);
      return;
    }

    if (
      lowerName.includes('dark ball') ||
      lowerName.includes('dark whisp') ||
      lowerName.includes('crystal breath') ||
      lowerName.includes('nightmare ball') ||
      lowerName.includes('spirit flame') ||
      lowerName.includes('shadow burst') ||
      lowerName.includes('poison blast') ||
      lowerName.includes('blade beam')
    ) {
      const isMulti = lowerName.includes('spirit flame') || lowerName.includes('crystal breath') || lowerName.includes('dark whisp');
      const count = lowerName.includes('spirit flame') || lowerName.includes('crystal breath') ? 3 : 1;
      const perShot = Math.max(4, Math.round(powerDmg / (count > 1 ? 1.9 : 1)));
      const nonLethalShot = isCasterComp && caster.speciesId === 'daedream';
      for (let i = 0; i < count; i++) {
        const ang = count === 1 ? 0 : (i - 1) * 0.22;
        const dDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
        const isOrb = lowerName.includes('nightmare') || lowerName.includes('dark ball') || lowerName.includes('dark whisp');
        const speed = lowerName.includes('dark ball') ? 16 : lowerName.includes('nightmare') ? 22 : isMulti ? 36 : 38;
        this.spawnProjectile(origin, dDir, speed, perShot, sk.element, isCasterComp, 22, false, caster.level, atkTier, {
          shape: lowerName.includes('spirit flame')
            ? 'spirit_flame'
            : isOrb
            ? 'power_bomb'
            : lowerName.includes('crystal breath')
            ? 'ice_lance'
            : 'plasma_dart',
          radius: lowerName.includes('nightmare') || lowerName.includes('dark whisp') ? 0.56 : lowerName.includes('dark ball') ? 0.38 : 0.36,
          spinRate: isOrb ? 11 : undefined,
          homingDegPerSec: isOrb || lowerName.includes('spirit flame') ? 72 : undefined,
          aoeRadius: lowerName.includes('shadow burst') || lowerName.includes('nightmare') || lowerName.includes('dark whisp') ? 4.4 : 2.6,
          aoeColorHex: lowerName.includes('crystal breath') ? '#67e8f9' : '#c084fc',
          life: 2.6,
          isAlpha: caster.isAlpha,
          nonLethal: nonLethalShot,
        });
      }
      this.spawnShockwaveRing(caster.pos, lowerName.includes('crystal breath') ? '#67e8f9' : '#a855f7', 0.9, 0.4, 13);
      this.spawnBurst(origin, lowerName.includes('crystal breath') ? '#67e8f9' : '#e879f9', 14);
      soundFX.playAttack(true);
      return;
    }

    // 1. Exclusive Antler Uppercut / Rush Dash (High-speed cyan horn lunge launching foes upward)
    if (
      lowerName.includes('antler uppercut') ||
      lowerName.includes('flurry') ||
      lowerName.includes('rush') ||
      lowerName.includes('dash') ||
      lowerName.includes('charge') ||
      lowerName.includes('dive')
    ) {
      caster.flurryTimer = 0.88;
      caster.flurryHitsDone = 0;
      caster.rollDirX = dx / dist;
      caster.rollDirZ = dz / dist;
      this.spawnBurst(origin, lowerName.includes('antler') ? '#22d3ee' : badgeCol, 12);
      this.spawnShockwaveRing(caster.pos, '#22d3ee', 0.85, 0.35, 9);
      soundFX.playAttack(true);
      return;
    }

    // 2. Bog Blast (Bumpy sticky mud globs arced with brown splatter)
    if (lowerName.includes('bog blast')) {
      [-0.08, 0.08].forEach((ang) => {
        const arcDir = new THREE.Vector3(dx / dist, 0.34, dz / dist).applyAxisAngle(new THREE.Vector3(0, 1, 0), ang).normalize();
        this.spawnProjectile(origin, arcDir, 25, Math.max(4, Math.round(powerDmg * 0.65)), 'Ground', isCasterComp, 18, false, caster.level, atkTier, {
          shape: 'mud_glob',
          radius: 0.34,
          spinRate: 6,
          gravity: 12,
          aoeRadius: 2.6,
          aoeColorHex: '#78350f',
          life: 2.2,
          isAlpha: caster.isAlpha,
        });
      });
      soundFX.playAttack(true);
      return;
    }

    // 3. Seed Machine Gun (6 rapid sharp green pointed seed darts)
    if (lowerName.includes('seed machine gun')) {
      const spreads = [-0.22, -0.13, -0.04, 0.04, 0.13, 0.22];
      const perBolt = Math.max(4, Math.round(powerDmg / 2.8));
      spreads.forEach((ang, idx) => {
        const bDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
        const startPt = origin.clone().addScaledVector(bDir, idx * 0.45);
        this.spawnProjectile(startPt, bDir, 44, perBolt, 'Grass', isCasterComp, 7, false, caster.level, atkTier, {
          shape: 'seed_dart',
          radius: 0.2,
          life: 1.4,
          isAlpha: caster.isAlpha,
        });
      });
      this.spawnBurst(origin, '#22c55e', 8);
      soundFX.playAttack(true);
      return;
    }

    // 4. Stone Blast (5-way tumbling jagged polygonal stone shard barrage)
    if (lowerName.includes('stone blast')) {
      const spreads = [-0.24, -0.12, 0, 0.12, 0.24];
      const perStone = Math.max(4, Math.round(powerDmg / 2.3));
      spreads.forEach((ang) => {
        const sDir = new THREE.Vector3(dx / dist, 0.18, dz / dist).applyAxisAngle(new THREE.Vector3(0, 1, 0), ang).normalize();
        this.spawnProjectile(origin, sDir, 28, perStone, 'Ground', isCasterComp, 12, false, caster.level, atkTier, {
          shape: 'rock_shard',
          radius: 0.28,
          spinRate: 11,
          gravity: 8,
          life: 1.9,
          isAlpha: caster.isAlpha,
        });
      });
      soundFX.playAttack(true);
      return;
    }

    // 5. Stone Cannon (Massive heavy tumbling boulder arcing down with rock shockwave)
    if (lowerName.includes('stone cannon') || lowerName.includes('boulder')) {
      const arcDir = new THREE.Vector3(dx / dist, 0.36, dz / dist).normalize();
      this.spawnProjectile(origin, arcDir, 21, powerDmg, 'Ground', isCasterComp, 30, false, caster.level, atkTier, {
        shape: 'boulder',
        radius: 0.56,
        spinRate: 7.5,
        gravity: 14,
        aoeRadius: 4.1,
        aoeColorHex: '#d97706',
        life: 2.6,
        isAlpha: caster.isAlpha,
      });
      this.spawnBurst(origin, '#b45309', 8);
      soundFX.playAttack(true);
      return;
    }

    // 6. Power Bomb (Charged giant rotating multi-ring energy sphere)
    if (lowerName.includes('power bomb')) {
      const arcDir = new THREE.Vector3(dx / dist, 0.18, dz / dist).normalize();
      this.spawnProjectile(origin, arcDir, 18, Math.round(powerDmg * 1.1), 'Neutral', isCasterComp, 34, false, caster.level, atkTier, {
        shape: 'power_bomb',
        radius: 0.52,
        spinRate: 9,
        gravity: 5.5,
        aoeRadius: 4.8,
        aoeColorHex: '#38bdf8',
        life: 3.1,
        isAlpha: caster.isAlpha,
      });
      this.spawnBurst(origin, '#38bdf8', 10);
      soundFX.playAttack(true);
      return;
    }

    // 7. Charged Telegraphed Powers: Power Shot (fast plasma bolt), Ground Pound / Kingly Slam, Rock Lance, Tri-Lightning, Pal Blast, Holy Burst
    const isBeamSkill =
      lowerName.includes('pal blast') ||
      lowerName.includes('beam') ||
      lowerName.includes('laser') ||
      lowerName.includes('solar blast');
    const isSlamSkill =
      lowerName.includes('ground pound') ||
      lowerName.includes('kingly slam') ||
      lowerName.includes('ground smash') ||
      lowerName.includes('earth impact');
    const isEruptionSkill =
      isSlamSkill ||
      lowerName.includes('geyser') ||
      lowerName.includes('holy burst') ||
      lowerName.includes('tri-lightning') ||
      lowerName.includes('rock lance') ||
      lowerName.includes('acid rain') ||
      lowerName.includes('seed mine') ||
      lowerName.includes('burst') ||
      lowerName.includes('thunder') ||
      lowerName.includes('storm') ||
      (sk.aoeRadius ?? 0) >= 4.2;

    if (isBeamSkill || isEruptionSkill || lowerName.includes('power shot') || sk.power >= 80) {
      const maxCharge = isBeamSkill ? 0.55 : lowerName.includes('power shot') ? 0.28 : 0.44;
      if (lowerName.includes('kingly slam')) {
        caster.vel.y = 10.5;
      } else if (lowerName.includes('ground pound')) {
        caster.vel.y = 7.4;
      }
      caster.pendingSkill = {
        skillName: sk.name,
        skillElement: sk.element,
        skillPower: sk.power,
        aoeRadius: sk.aoeRadius,
        chargeTimer: maxCharge,
        maxCharge,
        targetPos: targetPos.clone(),
        isCasterComp,
      };
      this.spawnShockwaveRing(caster.pos, badgeCol, 0.85, 0.32, 9);
      this.spawnBurst(origin, badgeCol, 10);
      return;
    }

    // 8. Rotating 5-Style High-Precision Signature Elemental Attacks (replaces generic single dart!)
    const styleIdx = (Math.floor(Math.random() * 5) + caster.uid.charCodeAt(caster.uid.length - 1)) % 5;
    if (styleIdx === 0) {
      // Sweeping Crescent Energy Blade + Dual Homing Side Feathers
      this.spawnProjectile(origin, dir, 48, Math.round(powerDmg * 1.18), sk.element, isCasterComp, 20, false, caster.level, atkTier, {
        shape: 'crescent_wave',
        radius: 0.44 * bossOrbScale,
        homingDegPerSec: 58,
        aoeRadius: Math.max(3.2, sk.aoeRadius || 3.2),
        aoeColorHex: badgeCol,
        shockSec: sk.element === 'Electric' ? 1.4 : undefined,
        life: 2.2,
        isAlpha: caster.isAlpha,
      });
      [-0.22, 0.22].forEach((ang) => {
        const sDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
        this.spawnProjectile(origin, sDir, 44, Math.max(6, Math.round(powerDmg * 0.48)), sk.element, isCasterComp, 12, false, caster.level, atkTier, {
          shape: 'vortex_lance',
          radius: 0.26 * bossOrbScale,
          homingDegPerSec: 74,
          aoeColorHex: badgeCol,
          life: 2.1,
          isAlpha: caster.isAlpha,
        });
      });
    } else if (styleIdx === 1) {
      // Converging 3-Spear Vortex Lance Volley
      [-0.32, 0, 0.32].forEach((ang, li) => {
        const sideOrigin = origin.clone().add(new THREE.Vector3(Math.cos(ang) * (li - 1) * 0.85, li === 1 ? 0.85 : 0.2, 0));
        const lDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
        this.spawnProjectile(sideOrigin, lDir, 46, Math.max(6, Math.round(powerDmg * 0.56)), sk.element, isCasterComp, 14, false, caster.level, atkTier, {
          shape: 'vortex_lance',
          radius: 0.32 * bossOrbScale,
          homingDegPerSec: 76,
          aoeRadius: 2.4,
          aoeColorHex: badgeCol,
          shockSec: sk.element === 'Electric' ? 1.4 : undefined,
          life: 2.3,
          isAlpha: caster.isAlpha,
        });
      });
    } else if (styleIdx === 2) {
      // Starfall 4-Orb Overhead Barrage raining directly onto the target
      for (let si = 0; si < 4; si++) {
        const ang = (si / 4) * Math.PI * 2 + Math.random() * 0.4;
        const skyStart = targetPos.clone().add(new THREE.Vector3(Math.cos(ang) * 4.2, 11.5 + si * 1.4, Math.sin(ang) * 4.2));
        const diveDir = targetPos.clone().add(new THREE.Vector3(0, 0.6, 0)).sub(skyStart).normalize();
        this.spawnProjectile(skyStart, diveDir, 38 + si * 2, Math.max(6, Math.round(powerDmg * 0.52)), sk.element, isCasterComp, 16, false, caster.level, atkTier, {
          shape: 'orb',
          radius: 0.34 * bossOrbScale,
          homingDegPerSec: 46,
          aoeRadius: 3.1,
          aoeColorHex: badgeCol,
          life: 1.9,
          isAlpha: caster.isAlpha,
        });
      }
    } else if (styleIdx === 3) {
      // Cross-Storm Ambush: 4 fast darts launching diagonally out & curving sharply into the target
      [-0.58, -0.28, 0.28, 0.58].forEach((ang) => {
        const cDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
        this.spawnProjectile(origin, cDir, 44, Math.max(6, Math.round(powerDmg * 0.45)), sk.element, isCasterComp, 12, false, caster.level, atkTier, {
          shape: 'plasma_dart',
          radius: 0.28 * bossOrbScale,
          homingDegPerSec: 92,
          aoeRadius: 2.2,
          aoeColorHex: badgeCol,
          shockSec: sk.element === 'Electric' ? 1.5 : undefined,
          life: 2.4,
          isAlpha: caster.isAlpha,
        });
      });
    } else {
      // Spinning Razor Gale Disc cutting smoothly toward target
      this.spawnProjectile(origin, dir, 42, Math.round(powerDmg * 1.25), sk.element, isCasterComp, 24, false, caster.level, atkTier, {
        shape: 'gale_disc',
        radius: 0.48 * bossOrbScale,
        spinRate: 18,
        homingDegPerSec: 52,
        aoeRadius: Math.max(3.8, sk.aoeRadius || 3.8),
        aoeColorHex: badgeCol,
        life: 2.5,
        isAlpha: caster.isAlpha,
      });
    }
    this.spawnShockwaveRing(caster.pos, badgeCol, 0.95 * bossOrbScale, 0.34, 12);
    this.spawnBurst(origin, badgeCol, 14);
    soundFX.playAttack(true);
  }

  private resolvePalPendingSkill(
    caster: ActiveWorldPal,
    targetPos: THREE.Vector3,
    isCasterComp: boolean,
    playerPos: THREE.Vector3,
    playerYaw: number,
    callbacks: {
      onPlayerDamaged: (dmg: number, attackerMeta?: { level: number; isAlpha: boolean }) => void;
      onCompanionUpdated?: (linkedPalUid: string, hp: number, hunger: number) => void;
      onCompanionKO?: (linkedPalUid: string) => void;
    }
  ) {
    const pend = caster.pendingSkill;
    if (!pend) return;
    const skName = pend.skillName;
    const skEl = pend.skillElement;
    const lowerName = skName.toLowerCase();
    const atkTier = getPalSizeTier(caster.speciesId, caster.isAlpha, caster.level);
    const origin = caster.pos.clone().add(new THREE.Vector3(0, caster.isAlpha ? 1.35 : 0.95, 0));
    const dx = targetPos.x - caster.pos.x;
    const dz = targetPos.z - caster.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const flatDir = new THREE.Vector3(dx / dist, 0.03, dz / dist).normalize();
    const colorHex = this.getElementVfxHex(skEl);
    const badgeHex = ELEMENT_COLORS[skEl] ?? '#f8fafc';
    const powerDmg = Math.max(6, Math.round(caster.attack * (pend.skillPower / 48)));

    caster.activeSkillVfxName = skName;
    caster.activeSkillVfxTimer = 0.85;

    if (lowerName.includes('power shot')) {
      this.spawnProjectile(origin, flatDir, 58, Math.round(powerDmg * 1.18), skEl, isCasterComp, 22, false, caster.level, atkTier, {
        shape: 'vortex_lance',
        radius: 0.42,
        homingDegPerSec: 64,
        aoeRadius: 3.2,
        aoeColorHex: '#fef08a',
        life: 2.1,
        isAlpha: caster.isAlpha,
      });
      this.spawnShockwaveRing(origin, '#fef08a', 0.9, 0.3, 12);
      this.spawnBurst(origin, badgeHex, 14);
      soundFX.playAttack(true);
    } else if (
      lowerName.includes('pal blast') ||
      lowerName.includes('beam') ||
      lowerName.includes('laser') ||
      lowerName.includes('solar blast')
    ) {
      // Wide sweeping dual-layer Hyper-Beam / Hydro Laser
      const isHydroLaser = lowerName.includes('hydro laser');
      const beamLen = isHydroLaser ? 28 : 24;
      const beamRadius = isHydroLaser ? 0.78 : Math.min(0.82, 0.44 + pend.skillPower * 0.0018);
      const beamGroup = new THREE.Group();
      const coreGeo = new THREE.CylinderGeometry(beamRadius * 0.48, beamRadius * 0.62, beamLen, 12);
      coreGeo.rotateX(Math.PI / 2);
      const coreMesh = new THREE.Mesh(
        coreGeo,
        new THREE.MeshBasicMaterial({ color: isHydroLaser ? 0xe0f2fe : 0xf8fafc, transparent: true, opacity: 0.96 })
      );
      const sheathGeo = new THREE.CylinderGeometry(beamRadius * (isHydroLaser ? 1.55 : 1.0), beamRadius * 0.95, beamLen, 16, 1, true);
      sheathGeo.rotateX(Math.PI / 2);
      const sheathMesh = new THREE.Mesh(
        sheathGeo,
        new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.62,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      beamGroup.add(coreMesh, sheathMesh);
      if (isHydroLaser) {
        for (let r = 0; r < 4; r++) {
          const wRing = new THREE.Mesh(
            new THREE.TorusGeometry(beamRadius * (0.9 + r * 0.14), 0.06, 8, 22),
            new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.85 })
          );
          wRing.position.z = -beamLen * 0.35 + r * (beamLen * 0.24);
          beamGroup.add(wRing);
        }
      }
      const mid = origin.clone().addScaledVector(flatDir, beamLen * 0.5);
      beamGroup.position.copy(mid);
      beamGroup.lookAt(origin.clone().addScaledVector(flatDir, beamLen));
      this.group.add(beamGroup);
      this.beamVfxs.push({ mesh: beamGroup, life: isHydroLaser ? 0.65 : 0.52, maxLife: isHydroLaser ? 0.65 : 0.52 });
      this.spawnShockwaveRing(origin, badgeHex, 1.05, 0.42, 13);

      const beamDmg = Math.round(powerDmg * 1.15);
      const segEnd = origin.clone().addScaledVector(flatDir, beamLen);
      const line = new THREE.Line3(origin, segEnd);
      const closestPt = new THREE.Vector3();
      const sweepWidth = isHydroLaser ? 3.2 : 2.1;
      if (isCasterComp) {
        for (const wp of this.worldPals) {
          if (wp.isDead || wp.hp <= 0 || wp.hiddenForCapture) continue;
          line.closestPointToPoint(wp.pos, true, closestPt);
          if (closestPt.distanceTo(wp.pos) <= (wp.isAlpha ? sweepWidth + 0.8 : sweepWidth)) {
            this.damageWildPal(wp, beamDmg, skEl, true, 42, false, caster.level, atkTier, caster.pos, caster.speciesId === 'daedream');
          }
        }
      } else {
        line.closestPointToPoint(playerPos, true, closestPt);
        if (closestPt.distanceTo(playerPos) <= sweepWidth) {
          const hitDmg = this.interceptFluffyShieldHit(caster.pos, playerPos, playerYaw, Math.round(beamDmg * 0.42), callbacks);
          if (hitDmg > 0) callbacks.onPlayerDamaged(hitDmg, { level: caster.level, isAlpha: caster.isAlpha });
        }
      }
      this.spawnBurst(segEnd, '#38bdf8', 16);
      soundFX.playHit(true);
    } else if (
      lowerName.includes('ground pound') ||
      lowerName.includes('kingly slam') ||
      lowerName.includes('ground smash') ||
      lowerName.includes('earth impact')
    ) {
      // Immediate crushing slam around impact position with shockwave ring + jagged rock/crown spikes!
      const slamCenter = lowerName.includes('kingly slam') ? caster.pos.clone() : targetPos.clone();
      const slamRad = lowerName.includes('kingly slam') ? 5.2 : 4.8;
      const slamCol = lowerName.includes('kingly slam') ? '#facc15' : '#f97316';
      this.spawnShockwaveRing(slamCenter, slamCol, 0.9, 0.52, 14);
      this.spawnBurst(slamCenter.clone().add(new THREE.Vector3(0, 0.6, 0)), slamCol, 18);

      // Ring of 6 jagged stone/energy debris spires tilting outward
      for (let s = 0; s < 6; s++) {
        const ang = (s / 6) * Math.PI * 2;
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(0.32, 1.9, 5),
          new THREE.MeshBasicMaterial({ color: slamCol, transparent: true, opacity: 0.85 })
        );
        spire.position.set(slamCenter.x + Math.cos(ang) * 1.9, slamCenter.y + 0.75, slamCenter.z + Math.sin(ang) * 1.9);
        spire.rotation.z = -Math.cos(ang) * 0.38;
        spire.rotation.x = Math.sin(ang) * 0.38;
        this.group.add(spire);
        this.beamVfxs.push({ mesh: spire, life: 0.42, maxLife: 0.42 });
      }

      const slamDmg = Math.round(powerDmg * 1.2);
      if (isCasterComp) {
        for (const wp of this.worldPals) {
          if (wp.isDead || wp.hp <= 0 || wp.hiddenForCapture) continue;
          if (wp.pos.distanceTo(slamCenter) <= slamRad) {
            this.damageWildPal(wp, slamDmg, skEl, true, 42, false, caster.level, atkTier, slamCenter);
          }
        }
      } else if (playerPos.distanceTo(slamCenter) <= slamRad) {
        const hitDmg = this.interceptFluffyShieldHit(slamCenter, playerPos, playerYaw, Math.round(slamDmg * 0.42), callbacks);
        if (hitDmg > 0) callbacks.onPlayerDamaged(hitDmg, { level: caster.level, isAlpha: caster.isAlpha });
      }
      soundFX.playHit(true);
    } else if (
      lowerName.includes('tornado') ||
      lowerName.includes('cyclone') ||
      lowerName.includes('whirlwind')
    ) {
      const tCol = skEl === 'Fire' ? 0xf97316 : skEl === 'Water' ? 0x38bdf8 : skEl === 'Ice' ? 0x67e8f9 : 0x34d399;
      this.spawnCycloneTornadoVfx(targetPos, tCol, 2.0, 9.5);
      this.spawnShockwaveRing(targetPos, tCol, 1.5, 0.55, 16);
      this.spawnBurst(targetPos.clone().add(new THREE.Vector3(0, 1.8, 0)), '#ecfeff', 18);
      if (isCasterComp) {
        for (const wp of this.worldPals) {
          if (wp.isDead || wp.hp <= 0 || wp.hiddenForCapture) continue;
          if (wp.pos.distanceTo(targetPos) <= 9.5) {
            this.damageWildPal(wp, Math.round(powerDmg * 1.3), skEl, true, 44, false, caster.level, atkTier, targetPos);
          }
        }
      } else if (playerPos.distanceTo(targetPos) <= 9.0) {
        const hitDmg = this.interceptFluffyShieldHit(targetPos, playerPos, playerYaw, Math.round(powerDmg * 0.45), callbacks);
        if (hitDmg > 0) callbacks.onPlayerDamaged(hitDmg, { level: caster.level, isAlpha: caster.isAlpha });
      }
      soundFX.playAttack(true);
    } else if (
      lowerName.includes('black hole') ||
      lowerName.includes('dark hole') ||
      lowerName.includes('void') ||
      lowerName.includes('vortex') ||
      lowerName.includes('singularity')
    ) {
      this.spawnBlackHoleVfx(targetPos, 2.2, 11.0);
      this.spawnShockwaveRing(targetPos, '#c084fc', 1.8, 0.6, 15);
      this.spawnBurst(targetPos.clone().add(new THREE.Vector3(0, 2.5, 0)), '#c084fc', 20);
      if (isCasterComp) {
        for (const wp of this.worldPals) {
          if (wp.isDead || wp.hp <= 0 || wp.hiddenForCapture) continue;
          if (wp.pos.distanceTo(targetPos) <= 11.0) {
            this.damageWildPal(wp, Math.round(powerDmg * 1.35), 'Dark', true, 46, false, caster.level, atkTier, targetPos);
          }
        }
      } else if (playerPos.distanceTo(targetPos) <= 10.5) {
        const hitDmg = this.interceptFluffyShieldHit(targetPos, playerPos, playerYaw, Math.round(powerDmg * 0.48), callbacks);
        if (hitDmg > 0) callbacks.onPlayerDamaged(hitDmg, { level: caster.level, isAlpha: caster.isAlpha });
      }
      soundFX.playExplosion(false);
    } else if (
      lowerName.includes('geyser') ||
      lowerName.includes('rock lance') ||
      lowerName.includes('tri-lightning') ||
      lowerName.includes('holy burst') ||
      lowerName.includes('acid rain') ||
      lowerName.includes('seed mine') ||
      lowerName.includes('burst') ||
      lowerName.includes('storm') ||
      lowerName.includes('thunder') ||
      (pend.aoeRadius ?? 0) >= 4.2
    ) {
      const style: PillarStyle = lowerName.includes('geyser')
        ? 'geyser_pillar'
        : lowerName.includes('rock lance')
        ? 'rock_lance'
        : lowerName.includes('thunderstorm') || (lowerName.includes('thunder') && caster.level >= 25)
        ? 'thunderstorm_call'
        : lowerName.includes('tri-lightning') || skEl === 'Electric'
        ? 'lightning_bolt'
        : 'holy_pillar';
      const ringCol =
        style === 'geyser_pillar'
          ? 0x38bdf8
          : style === 'rock_lance'
          ? 0xd97706
          : style === 'lightning_bolt' || style === 'thunderstorm_call'
          ? 0xfacc15
          : colorHex;
      const ringRad = style === 'geyser_pillar' ? 4.2 : Math.max(2.6, (pend.aoeRadius ?? 4.8) * 0.65);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(ringRad * 0.72, ringRad, 28),
        new THREE.MeshBasicMaterial({ color: ringCol, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(targetPos.x, targetPos.y + 0.14, targetPos.z);
      this.group.add(ring);
      this.pillarTelegraphs.push({
        mesh: ring,
        pos: targetPos.clone(),
        timer: 0.56,
        damage: Math.round(powerDmg * 1.18),
        element: skEl,
        colorHex: ringCol,
        aoeRadius: style === 'geyser_pillar' ? 6.2 : Math.max(5.2, (pend.aoeRadius ?? 5.0) * 1.3),
        fromPlayerTeam: isCasterComp,
        attackerLevel: caster.level,
        attackerTier: atkTier,
        attackerIsAlpha: caster.isAlpha,
        style,
      });
    } else {
      this.spawnProjectile(origin, flatDir, 38, powerDmg, skEl, isCasterComp, 22, false, caster.level, atkTier, {
        shape: 'plasma_dart',
        radius: 0.42,
        aoeRadius: pend.aoeRadius,
        shockSec: skEl === 'Electric' ? 2.5 : undefined,
        isAlpha: caster.isAlpha,
      });
      soundFX.playAttack(true);
    }
    caster.pendingSkill = undefined;
  }

  public interceptFluffyShieldHit(
    attackerPos: THREE.Vector3,
    playerPos: THREE.Vector3,
    _playerYaw: number,
    rawDmg: number,
    callbacks: {
      onCompanionUpdated?: (linkedPalUid: string, hp: number, hunger: number) => void;
      onCompanionKO?: (linkedPalUid: string) => void;
    }
  ): number {
    if (!this.fluffyShieldActive || this.companions.length === 0) return rawDmg;
    const shieldPal = this.companions.find((c) => !c.isDead && c.hp > 0);
    if (!shieldPal) return rawDmg;
    const absorbed = Math.round(rawDmg * 0.45);
    const palDmg = Math.max(1, Math.round(absorbed * 0.55));
    shieldPal.hp = Math.max(0, shieldPal.hp - palDmg);
    this.addDamagePopup(playerPos, `FLUFFY GUARD -${absorbed}`, '#f8fafc', 0.92);
    if (shieldPal.linkedPalUid) {
      callbacks.onCompanionUpdated?.(shieldPal.linkedPalUid, shieldPal.hp, shieldPal.hunger);
      if (shieldPal.hp <= 0) {
        shieldPal.isDead = true;
        this.setFluffyShieldActive(false);
        callbacks.onCompanionKO?.(shieldPal.linkedPalUid);
      }
    }
    void attackerPos;
    return Math.max(1, rawDmg - absorbed);
  }

  public throwAetherSphere(origin: THREE.Vector3, velocity: THREE.Vector3, tier: SphereTier) {
    const spec = SPHERES[tier];
    const g = new THREE.Group();

    // Two-tone metallic outer Pal Ball + glowing equatorial ring + front button + outer halo for crisp flight visibility
    const topHem = new THREE.Mesh(
      new THREE.SphereGeometry(0.33, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
      new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 0.48,
        roughness: 0.18,
        metalness: 0.55,
      })
    );
    const botHem = new THREE.Mesh(
      new THREE.SphereGeometry(0.33, 18, 12, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48),
      new THREE.MeshStandardMaterial({
        color: tier === 'dark' ? 0x111827 : 0xf8fafc,
        roughness: 0.22,
        metalness: 0.35,
      })
    );
    const eqRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.048, 8, 22),
      new THREE.MeshBasicMaterial({ color: tier === 'dark' ? 0xc084fc : 0x38bdf8 })
    );
    eqRing.rotation.x = Math.PI / 2;

    const frontBtn = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 8),
      new THREE.MeshBasicMaterial({ color: tier === 'dark' ? 0xf5d0fe : 0xe0f2fe })
    );
    frontBtn.position.set(0, 0, 0.33);

    const glowHalo = new THREE.Mesh(
      new THREE.SphereGeometry(tier === 'dark' ? 0.56 : 0.48, 12, 10),
      new THREE.MeshBasicMaterial({
        color: tier === 'dark' ? 0xa855f7 : spec.color,
        transparent: true,
        opacity: tier === 'dark' ? 0.42 : 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    const beamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.42, 7.5, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: tier === 'dark' ? 0x9333ea : 0x38bdf8,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beamMesh.position.y = 3.75;
    beamMesh.visible = false;

    g.add(topHem, botHem, eqRing, frontBtn, glowHalo, beamMesh);
    g.position.copy(origin);
    this.group.add(g);

    // Pre-allocated crossed-ribbon 3D flight channel + glowing core trajectory line
    const trailGeo = new THREE.BufferGeometry();
    const ribbonPos = new Float32Array(MAX_SPHERE_TRAIL_PTS * 4 * 3);
    const indices: number[] = [];
    for (let k = 0; k < MAX_SPHERE_TRAIL_PTS - 1; k++) {
      const a = k * 4;
      const b = (k + 1) * 4;
      // Horizontal ribbon
      indices.push(a, a + 1, b, a + 1, b + 1, b);
      // Vertical ribbon
      indices.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2);
    }
    trailGeo.setAttribute('position', new THREE.BufferAttribute(ribbonPos, 3));
    trailGeo.setIndex(indices);
    trailGeo.setDrawRange(0, 0);

    const trailMat = new THREE.MeshBasicMaterial({
      color: spec.color,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const trailMesh = new THREE.Mesh(trailGeo, trailMat);
    trailMesh.frustumCulled = false;
    this.group.add(trailMesh);

    const lineGeo = new THREE.BufferGeometry();
    const linePos = new Float32Array(MAX_SPHERE_TRAIL_PTS * 3);
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
    lineGeo.setDrawRange(0, 0);
    const trailLineMat = new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const trailCoreLine = new THREE.Line(lineGeo, trailLineMat);
    trailCoreLine.frustumCulled = false;
    this.group.add(trailCoreLine);

    this.spheres.push({
      id: this.nextId++,
      tier,
      pos: origin.clone(),
      vel: velocity.clone(),
      state: 'flying',
      targetPal: null,
      wobblesDone: 0,
      wobbleTimer: 0,
      stageDuration: 0.9,
      chance: 0,
      stageStartPct: 0,
      stageTargetPct: 0,
      displayPct: 0,
      bouncedOnce: false,
      mesh: g,
      ringMesh: eqRing,
      beamMesh,
      trailPoints: [origin.clone()],
      trailMesh,
      trailMat,
      trailCoreLine,
      trailLineMat,
      trailFadeTimer: 0.55,
    });
    soundFX.playThrowSphere();
  }

  private updateSphereTrailBuffers(sp: ThrownSphere) {
    const pts = sp.trailPoints;
    const n = pts.length;
    if (n < 2) {
      sp.trailMesh.geometry.setDrawRange(0, 0);
      sp.trailCoreLine.geometry.setDrawRange(0, 0);
      return;
    }

    const posAttr = sp.trailMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const posArr = posAttr.array as Float32Array;
    const lineAttr = sp.trailCoreLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    const lineArr = lineAttr.array as Float32Array;

    for (let k = 0; k < n; k++) {
      const p = pts[k];
      lineArr[k * 3] = p.x;
      lineArr[k * 3 + 1] = p.y;
      lineArr[k * 3 + 2] = p.z;

      const prev = pts[Math.max(0, k - 1)];
      const next = pts[Math.min(n - 1, k + 1)];
      _trailTangent.subVectors(next, prev);
      if (_trailTangent.lengthSq() < 1e-6) {
        _trailTangent.set(0, 0, 1);
      } else {
        _trailTangent.normalize();
      }

      _trailSide.crossVectors(_trailTangent, _tmpVec2.set(0, 1, 0));
      if (_trailSide.lengthSq() < 1e-4) {
        _trailSide.set(1, 0, 0);
      } else {
        _trailSide.normalize();
      }
      _trailUp.crossVectors(_trailSide, _trailTangent).normalize();

      const t = k / (n - 1);
      const halfW = 0.02 + Math.pow(t, 1.15) * 0.24;
      const vBase = k * 12;

      // Left / Right (horizontal strip)
      posArr[vBase] = p.x - _trailSide.x * halfW;
      posArr[vBase + 1] = p.y - _trailSide.y * halfW;
      posArr[vBase + 2] = p.z - _trailSide.z * halfW;
      posArr[vBase + 3] = p.x + _trailSide.x * halfW;
      posArr[vBase + 4] = p.y + _trailSide.y * halfW;
      posArr[vBase + 5] = p.z + _trailSide.z * halfW;

      // Down / Up (vertical strip)
      posArr[vBase + 6] = p.x - _trailUp.x * halfW;
      posArr[vBase + 7] = p.y - _trailUp.y * halfW;
      posArr[vBase + 8] = p.z - _trailUp.z * halfW;
      posArr[vBase + 9] = p.x + _trailUp.x * halfW;
      posArr[vBase + 10] = p.y + _trailUp.y * halfW;
      posArr[vBase + 11] = p.z + _trailUp.z * halfW;
    }

    posAttr.needsUpdate = true;
    lineAttr.needsUpdate = true;
    sp.trailMesh.geometry.setDrawRange(0, (n - 1) * 12);
    sp.trailCoreLine.geometry.setDrawRange(0, n);
  }

  private disposeThrownSphere(sp: ThrownSphere) {
    this.group.remove(sp.mesh);
    this.group.remove(sp.trailMesh);
    this.group.remove(sp.trailCoreLine);
    sp.trailMesh.geometry.dispose();
    sp.trailMat.dispose();
    sp.trailCoreLine.geometry.dispose();
    sp.trailLineMat.dispose();
  }

  public computeCaptureDetails(
    pal: ActiveWorldPal,
    tier: SphereTier,
    throwerPos?: THREE.Vector3
  ): { chance: number; isBackThrow: boolean; isStunned: boolean } {
    if (pal.isDead || pal.hp <= 0) {
      return { chance: 0, isBackThrow: false, isStunned: false };
    }
    const hpRatio = pal.hp / Math.max(1, pal.maxHp);
    const tierPower = SPHERES[tier].capturePower;
    const bossFactor = pal.isAlpha ? 0.52 : 1.0;

    // Prevent full-HP capture glitch unless pal is weakened/stunned or massively out-tiered
    let hpFactor = 0.02;
    if (hpRatio <= 0.25) {
      hpFactor = 1.65 + (0.25 - hpRatio) * 2.1;
    } else if (hpRatio <= 0.55) {
      hpFactor = 0.58 + (0.55 - hpRatio) * 2.2;
    } else if (hpRatio <= 0.82) {
      hpFactor = 0.14 + (0.82 - hpRatio) * 1.45;
    } else {
      hpFactor = 0.018;
    }

    let isBackThrow = false;
    if (throwerPos) {
      const palFwdX = Math.sin(pal.yaw);
      const palFwdZ = Math.cos(pal.yaw);
      const toThrowerX = throwerPos.x - pal.pos.x;
      const toThrowerZ = throwerPos.z - pal.pos.z;
      const len = Math.hypot(toThrowerX, toThrowerZ) || 1;
      // Negative dot product means thrower is behind the Pal!
      const dot = (palFwdX * toThrowerX + palFwdZ * toThrowerZ) / len;
      if (dot < -0.25) isBackThrow = true;
    }

    const backBonus = isBackThrow ? 1.45 : 1.0;
    const isStunned = pal.stunTimer > 0;
    const stunBonus = isStunned ? 1.35 : 1.0;
    const lvGap = Math.max(0, pal.level - this.playerLevel);
    const lvFactor = THREE.MathUtils.clamp(1.0 - lvGap * 0.032 + (tierPower - 1) * 0.14, 0.2, 1.45);

    const rawChance = 0.34 * tierPower * hpFactor * backBonus * stunBonus * bossFactor * lvFactor;
    const chance = hpRatio > 0.85 && !isStunned && !(tier === 'ultra' && pal.level <= 12)
      ? Math.min(0.08, rawChance)
      : THREE.MathUtils.clamp(rawChance, 0.04, 0.96);
    return { chance, isBackThrow, isStunned };
  }

  private getCaptureHitMetrics(wp: ActiveWorldPal): { centerY: number; radius: number } {
    const scale = Math.max(0.85, wp.rig.root.scale.x || 1);
    const tier = getPalSizeTier(wp.speciesId, wp.isAlpha, wp.level);
    const isBoss = Boolean(wp.isAlpha || wp.isBossCaveGuardian);
    const baseR =
      wp.speciesId === 'mammorest'
        ? 4.6
        : wp.isBossCaveGuardian
        ? 4.4
        : wp.isAlpha
        ? 3.8
        : tier >= 4
        ? 3.4
        : tier === 3
        ? 2.6
        : 2.1;
    const radius = Math.max(baseR, Math.min(6.4, 1.85 * scale + (isBoss ? 1.2 : 0.4)));
    const centerY = wp.pos.y + Math.max(1.1, Math.min(3.4, radius * 0.55));
    return { centerY, radius };
  }

  private mountedSkillCooldowns = new Map<string, number>();
  private mountedSkillCycle = new Map<string, number>();
  private breedingFarmPos: { x: number; y: number; z: number } | null = null;
  private breedingParentAUid: string | null = null;
  private breedingParentBUid: string | null = null;

  public setBreedingAssignment(
    farmPos: { x: number; y: number; z: number } | null,
    parentAUid: string | null,
    parentBUid: string | null
  ) {
    this.breedingFarmPos = farmPos;
    this.breedingParentAUid = parentAUid;
    this.breedingParentBUid = parentBUid;
  }

  public fireMountedSkill(
    skillIdx: number,
    originPos: THREE.Vector3,
    aimDir: THREE.Vector3,
    pal: PalInstance
  ): { name: string; pattern: string; dirX: number; dirZ: number; colorHex: string } | null {
    const spec = PAL_SPECIES[pal.speciesId];
    if (!spec) return null;
    const baseMountSkills = getMountedSkillsForPal(pal);
    const activePool = spec.activeSkills && spec.activeSkills.length > 0 ? spec.activeSkills : [];
    const baseSk = baseMountSkills[skillIdx] ?? baseMountSkills[0];
    if (!baseSk) return null;
    // Rotate through all 20-30 species active skills on each mounted attack so captured Pals unleash their full move pool!
    let sk = baseSk;
    if (activePool.length > 3) {
      const cycleKey = `${pal.uid}_slot_${skillIdx}`;
      const step = this.mountedSkillCycle.get(cycleKey) ?? 0;
      const pickedActive = activePool[(skillIdx + step * 3) % activePool.length];
      this.mountedSkillCycle.set(cycleKey, step + 1);
      const patterns: MountSkillSpec['pattern'][] = ['rapid_burst', 'beam_volley', 'meteor_rain', 'nova_ring', 'slam_wave', 'dash_charge'];
      sk = {
        ...baseSk,
        id: `${pal.speciesId}_act_${pickedActive.name}`,
        name: pickedActive.name,
        element: pickedActive.element,
        power: Math.max(baseSk.power, pickedActive.power),
        cooldownSec: Math.min(2.4, Math.max(0.7, pickedActive.ct * 0.45)),
        pattern: patterns[(skillIdx + step) % patterns.length],
        colorHex: ELEMENT_COLORS[pickedActive.element] || baseSk.colorHex,
        summary: pickedActive.summary ?? baseSk.summary,
      };
    }

    const cdKey = `${pal.uid}_${sk.id}`;
    const now = performance.now() / 1000;
    const readyAt = this.mountedSkillCooldowns.get(cdKey) ?? 0;
    if (now < readyAt) return null;
    this.mountedSkillCooldowns.set(cdKey, now + Math.max(0.55, sk.cooldownSec));

    const dir = aimDir.clone().normalize();
    const flatFwd = new THREE.Vector3(dir.x, 0, dir.z);
    if (flatFwd.lengthSq() > 0.001) flatFwd.normalize();
    else flatFwd.set(0, 0, -1);
    const right = new THREE.Vector3(-flatFwd.z, 0, flatFwd.x).normalize();

    const fStyle = resolveFusionStyle(pal.fusionStyleId, pal.fusionColorHex, pal.speciesId);
    const fusionMult = fStyle ? fStyle.powerBonusMult : 1.0;
    const dmg = Math.max(
      26,
      Math.round((pal.attack * 0.72 + sk.power * 0.65) * (1 + (pal.stars - 1) * 0.12) * fusionMult)
    );
    const elColor = sk.colorHex || (fStyle ? pal.fusionColorHex || fStyle.primaryHex : ELEMENT_COLORS[sk.element] || '#38bdf8');
    const accentColor = fStyle ? fStyle.accentHex : '#ffffff';
    const muzzleOffset = pal.speciesId === 'mammorest' ? 3.8 : 2.85;
    const muzzlePos = originPos.clone().addScaledVector(flatFwd, muzzleOffset);
    muzzlePos.y += 1.45;

    const pickShape = (): ProjectileShape => {
      if (fStyle && skillIdx === 0) return fStyle.attackShape;
      if (sk.element === 'Water') return sk.pattern === 'beam_volley' ? 'water_jet' : 'aqua_burst_sphere';
      if (sk.element === 'Ice') return 'ice_lance';
      if (sk.element === 'Electric') return sk.pattern === 'meteor_rain' ? 'power_bomb' : 'plasma_dart';
      if (sk.element === 'Ground') return sk.pattern === 'meteor_rain' ? 'boulder' : 'rock_shard';
      if (sk.element === 'Grass') return 'seed_dart';
      if (sk.pattern === 'meteor_rain') return 'power_bomb';
      return 'orb';
    };
    const shape = pickShape();

    if (sk.pattern === 'slam_wave') {
      const impact = originPos.clone().addScaledVector(flatFwd, 2.4);
      this.executeEarthquakeSlam(impact, pal.level, Math.round(pal.attack * (sk.power / 110) * fusionMult), spec.sizeTier, 14.5);
      this.spawnShockwaveRing(impact, elColor, 1.4, 0.7, 22);
      if (fStyle) {
        this.spawnBurst(impact.clone().add(new THREE.Vector3(0, 1.6, 0)), accentColor, 18);
        this.addDamagePopup(impact.clone().add(new THREE.Vector3(0, 2.4, 0)), fStyle.impactTag, elColor, 1.3);
      }
      return { name: sk.name, pattern: sk.pattern, dirX: flatFwd.x, dirZ: flatFwd.z, colorHex: elColor };
    }

    if (sk.pattern === 'nova_ring') {
      const center = originPos.clone();
      const novaRadius = 13.5;
      // Distinct elemental / fusion radial burst — NOT just identical white shockwave rings!
      this.spawnShockwaveRing(center, elColor, 1.15, 0.48, 22);
      this.spawnBurst(center.clone().add(new THREE.Vector3(0, 1.3, 0)), elColor, 20);
      this.spawnBurst(center.clone().add(new THREE.Vector3(0, 1.8, 0)), accentColor, 14);
      const spokes = fStyle ? Math.max(6, fStyle.orbCount + 2) : 6;
      for (let s = 0; s < spokes; s++) {
        const ang = (s / spokes) * Math.PI * 2;
        const sDir = new THREE.Vector3(Math.cos(ang), 0.05, Math.sin(ang)).normalize();
        this.spawnProjectile(
          center.clone().add(new THREE.Vector3(0, 1.3, 0)).addScaledVector(sDir, 1.6),
          sDir,
          30,
          Math.round(dmg * 0.42),
          sk.element,
          true,
          16,
          false,
          pal.level,
          spec.sizeTier,
          {
            shape,
            radius: 0.3,
            spinRate: 12,
            gravity: 0,
            aoeRadius: 2.0,
            aoeColorHex: s % 2 === 0 ? elColor : accentColor,
            life: 0.72,
          }
        );
      }
      for (const wp of this.worldPals) {
        if (wp.isDead || wp.hp <= 0 || wp.hiddenForCapture) continue;
        const dx = wp.pos.x - center.x;
        const dz = wp.pos.z - center.z;
        const d = Math.hypot(dx, dz);
        if (d <= novaRadius) {
          this.damageWildPal(
            wp,
            Math.round(dmg * 1.15),
            sk.element,
            true,
            28,
            false,
            pal.level,
            spec.sizeTier,
            center
          );
          const nx = d > 0.05 ? dx / d : 1;
          const nz = d > 0.05 ? dz / d : 0;
          this.applyBlockedKnockback(wp, nx * (wp.isAlpha ? 1.8 : 4.2), nz * (wp.isAlpha ? 1.8 : 4.2));
          if (wp.hp > 0 && sk.element === 'Electric') {
            wp.stunTimer = Math.max(wp.stunTimer, 2.0);
          }
          this.addDamagePopup(wp.pos, (fStyle ? fStyle.impactTag : sk.name.toUpperCase() + '!'), elColor, 1.15);
        }
      }
      soundFX.playAttack(true);
      return { name: sk.name, pattern: sk.pattern, dirX: flatFwd.x, dirZ: flatFwd.z, colorHex: elColor };
    }

    if (sk.pattern === 'dash_charge') {
      const dashCenter = originPos.clone().addScaledVector(flatFwd, 3.8);
      // Forward wind/elemental streak burst instead of a ground shockwave ring!
      this.spawnBurst(originPos.clone().add(new THREE.Vector3(0, 1.2, 0)), elColor, 16);
      this.spawnBurst(dashCenter.clone().add(new THREE.Vector3(0, 1.2, 0)), accentColor, 12);
      for (const wp of this.worldPals) {
        if (wp.isDead || wp.hp <= 0 || wp.hiddenForCapture) continue;
        const dDash = Math.hypot(wp.pos.x - dashCenter.x, wp.pos.z - dashCenter.z);
        const dOrigin = Math.hypot(wp.pos.x - originPos.x, wp.pos.z - originPos.z);
        if (dDash <= 7.8 || dOrigin <= 5.5) {
          this.damageWildPal(
            wp,
            Math.round(dmg * 1.15),
            sk.element,
            true,
            24,
            false,
            pal.level,
            spec.sizeTier,
            originPos
          );
          this.applyBlockedKnockback(wp, flatFwd.x * (wp.isAlpha ? 2.2 : 5.2), flatFwd.z * (wp.isAlpha ? 2.2 : 5.2));
          this.addDamagePopup(wp.pos, fStyle ? fStyle.impactTag : 'CHARGE!', elColor, 1.12);
        }
      }
      this.spawnProjectile(muzzlePos, dir, 52, Math.round(dmg * 0.65), sk.element, true, 24, false, pal.level, spec.sizeTier, {
        shape,
        radius: 0.44,
        spinRate: 14,
        gravity: 0,
        aoeRadius: 3.2,
        aoeColorHex: elColor,
        life: 0.95,
      });
      soundFX.playGliderOpen();
      return { name: sk.name, pattern: sk.pattern, dirX: flatFwd.x, dirZ: flatFwd.z, colorHex: elColor };
    }

    if (sk.pattern === 'meteor_rain') {
      [-0.22, 0, 0.22].forEach((ang, idx) => {
        const sDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
        sDir.y = Math.min(0.45, Math.max(0.08, sDir.y + 0.16));
        sDir.normalize();
        const origin = muzzlePos.clone().addScaledVector(right, (idx - 1) * 0.85);
        this.spawnProjectile(origin, sDir, 38, dmg, sk.element, true, 28, true, pal.level, spec.sizeTier, {
          shape,
          radius: 0.46,
          spinRate: 9,
          gravity: 10.0,
          aoeRadius: 5.2,
          aoeColorHex: idx === 1 ? accentColor : elColor,
          shockSec: sk.element === 'Electric' ? 1.8 : undefined,
          life: 2.9,
        });
      });
      this.spawnBurst(muzzlePos, elColor, 14);
      soundFX.playAttack(true);
      return { name: sk.name, pattern: sk.pattern, dirX: flatFwd.x, dirZ: flatFwd.z, colorHex: elColor };
    }

    // beam_volley (5-bolt fan) & rapid_burst (tight 3-bolt piercing stream)
    const count = sk.pattern === 'beam_volley' ? 5 : 3;
    const spreadStep = sk.pattern === 'beam_volley' ? 0.11 : 0.045;
    const speed = sk.pattern === 'rapid_burst' ? 58 : 46;
    for (let i = 0; i < count; i++) {
      const offsetIdx = i - (count - 1) * 0.5;
      const sDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), offsetIdx * spreadStep);
      const origin = muzzlePos.clone().addScaledVector(right, offsetIdx * 0.42);
      this.spawnProjectile(origin, sDir, speed, Math.round(dmg * (count === 5 ? 0.64 : 0.86)), sk.element, true, 26, count > 1, pal.level, spec.sizeTier, {
        shape,
        radius: sk.pattern === 'rapid_burst' ? 0.3 : 0.36,
        spinRate: 16,
        gravity: 0,
        aoeRadius: 2.6,
        aoeColorHex: i % 2 === 0 ? elColor : accentColor,
        shockSec: sk.element === 'Electric' ? 1.4 : undefined,
        life: 2.2,
      });
    }
    this.spawnBurst(muzzlePos, elColor, 12);
    if (fStyle) this.spawnBurst(muzzlePos, accentColor, 8);
    soundFX.playAttack(false);
    return { name: sk.name, pattern: sk.pattern, dirX: flatFwd.x, dirZ: flatFwd.z, colorHex: elColor };
  }

  public fireMountedGrenadierLauncher(
    originPos: THREE.Vector3,
    aimDir: THREE.Vector3,
    casterLevel: number,
    casterAttack: number
  ) {
    const dir = aimDir.clone().normalize();
    const flatFwd = new THREE.Vector3(dir.x, 0, dir.z);
    if (flatFwd.lengthSq() > 0.001) flatFwd.normalize();
    else flatFwd.set(0, 0, -1);
    const right = new THREE.Vector3(-flatFwd.z, 0, flatFwd.x).normalize();
    const dmg = Math.max(18, Math.round(casterAttack * 1.45));
    // Spawn cleanly ahead of Mossanda's shoulders/body so grenades fly far out and never explode inside the mount!
    const muzzleBase = originPos.clone().addScaledVector(flatFwd, 2.8);
    muzzleBase.y += 1.65;
    [-0.95, 0.95].forEach((sideOffset) => {
      const origin = muzzleBase.clone().addScaledVector(right, sideOffset);
      this.spawnProjectile(origin, dir, 42, dmg, 'Electric', true, 26, false, casterLevel, 3, {
        shape: 'power_bomb',
        radius: 0.34,
        spinRate: 10,
        gravity: 9.5,
        aoeRadius: 4.5,
        aoeColorHex: '#38bdf8',
        shockSec: 1.8,
        life: 3.0,
      });
    });
    this.spawnBurst(muzzleBase, '#facc15', 10);
    soundFX.playAttack(true);
  }

  /** Dramatic seismic Earthquake Slam wave (Mammorest front-legs-up stomp!). */
  public executeEarthquakeSlam(
    centerPos: THREE.Vector3,
    casterLevel: number,
    casterAttack: number,
    casterTier: SizeTier = 3,
    radius = 15.0
  ) {
    const impact = centerPos.clone();
    // Triple staggered seismic shockwave rings expanding across the ground
    this.spawnShockwaveRing(impact, '#facc15', 1.2, 0.65, 22);
    this.spawnShockwaveRing(impact, '#a3e635', 1.9, 0.85, 18);
    this.spawnShockwaveRing(impact, '#f97316', 0.8, 0.45, 26);
    this.spawnBurst(impact.clone().add(new THREE.Vector3(0, 0.8, 0)), '#d97706', 22);
    this.spawnBurst(impact.clone().add(new THREE.Vector3(0, 1.4, 0)), '#bef264', 14);
    soundFX.playAttack(true);

    let hitCount = 0;
    for (const wp of this.worldPals) {
      if (wp.isDead || wp.hp <= 0 || wp.hiddenForCapture) continue;
      const dx = wp.pos.x - impact.x;
      const dz = wp.pos.z - impact.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= radius) {
        const falloff = Math.max(0.5, 1 - dist / (radius * 1.45));
        this.damageWildPal(
          wp,
          Math.max(24, Math.round(casterAttack * 1.85 * falloff)),
          'Ground',
          true,
          38,
          false,
          casterLevel,
          casterTier,
          impact
        );
        // Heavy knockback outward from epicenter
        const nx = dist > 0.05 ? dx / dist : 1;
        const nz = dist > 0.05 ? dz / dist : 0;
        const push = wp.isAlpha ? 1.8 : 4.2;
        this.applyBlockedKnockback(wp, nx * push * falloff, nz * push * falloff);
        if (wp.hp > 0) {
          wp.stunTimer = Math.max(wp.stunTimer, wp.isAlpha ? 1.1 : 2.2);
          this.addDamagePopup(wp.pos, 'QUAKE!', '#facc15', 1.15);
        }
        hitCount++;
      }
    }
    if (hitCount > 0) {
      this.addDamagePopup(impact.clone().add(new THREE.Vector3(0, 2.5, 0)), 'EARTHQUAKE!', '#facc15', 1.35);
    }
  }

  public playerMeleeAttack(
    playerPos: THREE.Vector3,
    playerYaw: number,
    damage: number,
    stunPower: number,
    range: number,
    element: ElementType | 'Physical',
    isHeavySlam: boolean,
    world: Archipelago,
    onHarvestResource: (
      kind: 'wood' | 'stone' | 'aetherShard' | 'berries' | 'apples' | 'mushrooms',
      amount: number,
      nodeName?: string
    ) => void,
    toolBonus?: { woodBonus?: number; stoneBonus?: number }
  ) {
    const fwdX = Math.sin(playerYaw);
    const fwdZ = Math.cos(playerYaw);

    if (isHeavySlam) {
      this.spawnBurst(playerPos.clone().add(new THREE.Vector3(fwdX * 1.8, 0.3, fwdZ * 1.8)), '#facc15', 10);
    }

    let hitAny = false;
    for (const pal of this.worldPals) {
      if (pal.isDead || pal.hp <= 0 || pal.hiddenForCapture) continue;
      const dx = pal.pos.x - playerPos.x;
      const dz = pal.pos.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= range + (pal.isAlpha ? 0.85 : 0.2)) {
        const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.01, dist);
        if (dot > 0.35) {
          this.damageWildPal(
            pal,
            damage,
            element,
            true,
            stunPower,
            false,
            this.playerLevel,
            1,
            playerPos
          );
          this.focusedTargetUid = pal.uid;
          hitAny = true;
        }
      }
    }

    const maxHarvestDist = Math.max(range + 2.2, 5.2);
    let bestNode: HarvestNode | null = null;
    let bestNodeScore = Infinity;
    for (const node of world.harvestNodes) {
      if (node.cooldown > 0) continue;
      const dx = node.x - playerPos.x;
      const dz = node.z - playerPos.z;
      const centerDist = Math.hypot(dx, dz);
      const surfaceDist = Math.max(0, centerDist - (node.radius ?? 0.65));
      if (surfaceDist <= maxHarvestDist) {
        const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.01, centerDist);
        if (dot > -0.25 || surfaceDist <= 3.0) {
          const score = surfaceDist - dot * 1.6;
          if (score < bestNodeScore) {
            bestNodeScore = score;
            bestNode = node;
          }
        }
      }
    }

    if (bestNode) {
      this.lastPlayerTargetNodeId = bestNode.id;
      this.lastPlayerTargetNodeTimer = 10;
      const isTree = bestNode.kind === 'wood' || bestNode.kind === 'apples';
      const isRock = bestNode.kind === 'stone' || bestNode.kind === 'aetherShard';
      const mult = isTree
        ? toolBonus?.woodBonus ?? 1
        : isRock
        ? toolBonus?.stoneBonus ?? 1
        : 1;
      // Clubs & bare swings break rocks reliably (~3 hits), Pickaxes & Axes break boulders fast (~2 hits)
      const hitDmg =
        isTree || isRock
          ? mult <= 1.05
            ? isRock ? 23 : 18
            : Math.max(40, Math.round(damage * mult * 0.72))
          : 26;
      bestNode.hp = Math.max(0, bestNode.hp - hitDmg);
      soundFX.playHarvest();
      world.triggerHarvestNodeShake(bestNode.id);

      const chipColor =
        bestNode.kind === 'wood'
          ? '#d97706'
          : bestNode.kind === 'apples'
          ? '#ef4444'
          : bestNode.kind === 'stone'
          ? '#cbd5e1'
          : bestNode.kind === 'aetherShard'
          ? '#22d3ee'
          : bestNode.kind === 'mushrooms'
          ? '#fb923c'
          : '#f43f5e';
      this.spawnBurst(new THREE.Vector3(bestNode.x, bestNode.y + 1.1, bestNode.z), chipColor, 7);

      const dropLabel =
        bestNode.kind === 'aetherShard'
          ? 'Crystal Shard'
          : bestNode.kind === 'wood'
          ? 'Wood'
          : bestNode.kind === 'apples'
          ? 'Apples'
          : bestNode.kind === 'stone'
          ? 'Stone'
          : bestNode.kind === 'mushrooms'
          ? 'Mushrooms'
          : 'Berries';
      if (bestNode.hp > 0) {
        this.addDamagePopup(
          new THREE.Vector3(bestNode.x, bestNode.y + 1.35, bestNode.z),
          `-${hitDmg}`,
          chipColor,
          0.9
        );
      } else {
        bestNode.cooldown = 24;
        world.setHarvestNodeActive(bestNode.id, false, true);
        const baseAmt = bestNode.kind === 'aetherShard' || bestNode.kind === 'apples' || bestNode.kind === 'mushrooms' ? 3 : 5;
        const amount = Math.max(2, Math.round(baseAmt * mult));
        onHarvestResource(bestNode.kind, amount, bestNode.name);
        this.spawnBurst(new THREE.Vector3(bestNode.x, bestNode.y + 1.2, bestNode.z), chipColor, 14);
        this.addDamagePopup(
          new THREE.Vector3(bestNode.x, bestNode.y + 1.4, bestNode.z),
          `+${amount} ${dropLabel}!`,
          '#38bdf8',
          1.15,
          'BROKEN!'
        );
      }
      hitAny = true;
    }

    if (!hitAny) {
      soundFX.playAttack(false);
    }
  }

  public damageWildPal(
    pal: ActiveWorldPal,
    rawDmg: number,
    element: ElementType | 'Physical',
    fromPlayerTeam: boolean,
    stunPower = 12,
    isHeadshot = false,
    attackerLevel?: number,
    attackerTier: SizeTier = 1,
    attackerPos?: THREE.Vector3,
    nonLethal = false
  ) {
    if (pal.isDead || pal.hp <= 0 || pal.throneLocked) return;

    const palSpec = PAL_SPECIES[pal.speciesId];
    const defTier = getPalSizeTier(pal.speciesId, pal.isAlpha, pal.level);
    const defStats = SIZE_TIER_STATS[defTier];
    let tag: string | undefined;
    let col = '#f8fafc';

    let elementMult = 1.0;
    if (element !== 'Physical') {
      const elRes = getElementMultiplier(element, palSpec.element, palSpec.secondaryElement);
      elementMult = elRes.mult;
      if (elRes.label === 'super') {
        tag = 'SUPER!';
        col = '#facc15';
      } else if (elRes.label === 'resist') {
        tag = 'Resist';
        col = '#94a3b8';
      }
    }

    if (isHeadshot) {
      tag = 'HEADSHOT!';
      col = '#f97316';
    }

    const atkLvl = attackerLevel ?? this.playerLevel;
    const skillPower = isHeadshot ? 92 : 50;
    let dmg = fromPlayerTeam
      ? calculateCombatDamage({
          attack: rawDmg,
          attackerLevel: atkLvl,
          attackerTier,
          defenderLevel: pal.level,
          defenderTier: defTier,
          defenderDefense: pal.defense ?? palSpec.statProfile?.defense ?? (pal.isAlpha ? 140 : 80),
          skillPower,
          elementMult,
        })
      : Math.max(1, Math.round(rawDmg * elementMult));

    // Strict level-gap protection on bosses so under-leveled beasts (e.g. Lv.28 vs Lv.40) cannot defeat high-level bosses
    const isBoss = pal.isAlpha || Boolean(pal.isBossCaveGuardian);
    const lvlGap = pal.level - atkLvl;
    if (pal.isAlpha && element === 'Physical' && rawDmg <= 16) {
      dmg = Math.max(1, Math.min(3, dmg));
      tag = tag ?? 'ARMORED!';
      col = '#94a3b8';
    } else if (fromPlayerTeam && isBoss && lvlGap >= 10) {
      dmg = Math.max(1, Math.min(3, Math.round(dmg * 0.05)));
      tag = (pal.hurtTimer ?? 0) <= 0.05 ? 'LEVEL GAP!' : undefined;
      col = '#94a3b8';
    } else if (fromPlayerTeam && isBoss && lvlGap >= 6) {
      dmg = Math.max(1, Math.round(dmg * 0.25));
      tag = tag ?? ((pal.hurtTimer ?? 0) <= 0.05 ? 'LOW LV!' : undefined);
      col = '#94a3b8';
    } else if (fromPlayerTeam && isBoss && lvlGap >= 3) {
      dmg = Math.max(1, Math.round(dmg * 0.6));
    } else if (fromPlayerTeam && lvlGap >= 8 && !tag) {
      tag = (pal.hurtTimer ?? 0) <= 0.05 ? 'LOW LV!' : undefined;
      col = '#94a3b8';
    }

    pal.hp = Math.max(nonLethal ? 1 : 0, pal.hp - dmg);
    if (fromPlayerTeam && pal.hp > 0 && pal.aiState !== 'retreat' && pal.aiState !== 'flee') {
      if (pal.isStranger || pal.isRaider || !this.hasActiveWildAggro(pal.uid)) {
        pal.aiState = 'aggro';
      }
    }

    // Raiders drop aggro & retreat once critically wounded (<20% HP)
    if (pal.isRaider && pal.hp > 0 && pal.hp / Math.max(1, pal.maxHp) < 0.2) {
      pal.aiState = 'retreat';
      pal.retreatTimer = 0;
      tag = 'RETREAT!';
      col = '#94a3b8';
    }

    // Physical size-tier knockback impulse (Tier 4 Titans are stagger immune)
    if (attackerPos && !defStats.staggerImmune && pal.hp > 0) {
      const kx = pal.pos.x - attackerPos.x;
      const kz = pal.pos.z - attackerPos.z;
      const kLen = Math.hypot(kx, kz);
      if (kLen > 0.05) {
        const push = Math.min(2.2, defStats.knockbackDist * 0.22);
        this.applyBlockedKnockback(pal, (kx / kLen) * push, (kz / kLen) * push);
      }
    }

    // Apply Stun buildup + Elemental Effects (Freeze on Ice, Burn on Fire, Shock on Electric)
    if (!defStats.staggerImmune && pal.hp > 0 && stunPower >= (pal.isAlpha ? 45 : 30)) {
      pal.stunTimer = pal.isAlpha ? 2.5 : 4.5;
      tag = tag ?? 'STUNNED!';
      col = '#fde047';
    }
    if (pal.hp > 0) {
      if (element === 'Ice') {
        const prevFreeze = pal.freezeTimer ?? 0;
        pal.freezeTimer = pal.isAlpha ? 2.8 : 4.6;
        if (prevFreeze <= 0.1) {
          this.addDamagePopup(pal.pos, 'FROZEN!', '#67e8f9', 1.08);
          this.spawnBurst(pal.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), '#a5f3fc', 10);
        }
      } else if (element === 'Fire') {
        const prevBurn = pal.burnTimer ?? 0;
        pal.burnTimer = pal.isAlpha ? 3.6 : 5.2;
        if (prevBurn <= 0.1) {
          pal.burnTickTimer = 0.75;
          this.addDamagePopup(pal.pos, 'BURN!', '#fb923c', 1.06);
          this.spawnBurst(pal.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), '#f97316', 10);
        }
      } else if (
        element === 'Electric' &&
        (pal.shockTimer ?? 0) <= 0.1 &&
        (pal.shockCooldown ?? 0) <= 0 &&
        (rawDmg >= 14 || fromPlayerTeam)
      ) {
        const isGiantShock = pal.isAlpha || Boolean(pal.isBossCaveGuardian);
        pal.shockTimer = isGiantShock ? 0.45 : 2.1;
        pal.shockCooldown = isGiantShock ? 7.5 : 3.0;
        this.addDamagePopup(pal.pos, 'SHOCK!', '#facc15', 1.0);
      }
    }

    soundFX.playHit(tag === 'SUPER!' || tag === 'HEADSHOT!');
    pal.hurtTimer = isBoss ? 0.28 : 0.55;
    const hitVfxCol = element === 'Physical' ? '#f8fafc' : (ELEMENT_COLORS[element] ?? '#f8fafc');
    this.spawnBurst(pal.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), hitVfxCol, tag ? 10 : 6);
    this.spawnShockwaveRing(pal.pos, hitVfxCol, pal.isAlpha ? 0.95 : 0.55, 0.22, tag ? 10 : 7);
    if (!defStats.staggerImmune && !isBoss) {
      pal.rig.bodyPivot.rotation.x = -0.32;
    } else if (!defStats.staggerImmune) {
      pal.rig.bodyPivot.rotation.x = -0.08;
    }
    this.addDamagePopup(pal.pos, `${dmg}`, col, tag ? 1.25 : 1.0, tag);

    if (pal.hp <= 0) {
      // Knocked Out / Dead: drops 3-5 varied elemental & crafting resources and CANNOT be captured!
      pal.isDead = true;
      pal.deathFadeTimer = pal.isStranger ? 3.0 : 8.0;
      pal.respawnTimer = pal.isStranger ? 999999 : pal.isAlpha ? 60 : 10 + Math.random() * 6;
      const tierScale = pal.isAlpha ? 2 : 1;
      if (pal.isStranger) {
        this.spawnLootDrop(pal.pos, 'cookedFood', 1);
        this.spawnLootDrop(pal.pos, 'gunpowder', 2 + Math.floor(Math.random() * 2));
        this.spawnLootDrop(pal.pos, 'ingot', 1 + Math.floor(Math.random() * 2));
        this.spawnLootDrop(pal.pos, 'aetherShard', 2);
      } else {
        // Core species material drop
        if (pal.speciesId === 'lamball' || pal.speciesId === 'melpaca' || pal.speciesId === 'kingpaca' || pal.speciesId === 'kingpaca_cryst' || pal.speciesId === 'cremis') {
          this.spawnLootDrop(pal.pos, 'wool', (2 + Math.floor(Math.random() * 2)) * tierScale);
          this.spawnLootDrop(pal.pos, 'lamballMutton', 1 + (Math.random() < 0.6 ? 1 : 0));
        } else if (pal.speciesId === 'chikipi') {
          this.spawnLootDrop(pal.pos, 'chikipiPoultry', 1 + (Math.random() < 0.6 ? 1 : 0));
          this.spawnLootDrop(pal.pos, 'eggsCommon', 1);
        } else if (pal.speciesId === 'eikthyrdeer' || pal.speciesId === 'fenglope' || pal.speciesId === 'rushoar') {
          this.spawnLootDrop(pal.pos, 'leather', 2 * tierScale);
          this.spawnLootDrop(pal.pos, 'preciousClaw', 1);
        } else if (pal.speciesId === 'shadow_cat' || pal.speciesId === 'nox' || pal.speciesId === 'cattiva' || pal.speciesId === 'mau' || pal.speciesId === 'mau_cryst') {
          this.spawnLootDrop(pal.pos, 'leather', 1 + (Math.random() < 0.5 ? 1 : 0));
          this.spawnLootDrop(pal.pos, 'preciousPelt', 1 * tierScale);
        } else if (pal.speciesId === 'gloopie' || pal.speciesId === 'daedream' || pal.speciesId === 'croajiro_noct' || pal.speciesId === 'depresso') {
          this.spawnLootDrop(pal.pos, 'venomGland', 1 + (pal.isAlpha ? 1 : 0));
          this.spawnLootDrop(pal.pos, 'aquaticFluids', 1 + (pal.speciesId === 'gloopie' ? 1 : 0));
        } else if (palSpec.element === 'Fire') {
          this.spawnLootDrop(pal.pos, 'flameOrgan', 1 + (Math.random() < 0.55 ? 1 : 0));
          this.spawnLootDrop(pal.pos, 'sulfur', 1 + (pal.isAlpha ? 2 : 0));
        } else if (palSpec.element === 'Water' || palSpec.element === 'Ice') {
          this.spawnLootDrop(pal.pos, 'aquaticFluids', 1 + (Math.random() < 0.5 ? 1 : 0));
          this.spawnLootDrop(pal.pos, 'leather', 1);
        } else if (palSpec.element === 'Grass') {
          this.spawnLootDrop(pal.pos, 'berries', 2 + Math.floor(Math.random() * 2));
          this.spawnLootDrop(pal.pos, 'mushrooms', 1 + (Math.random() < 0.5 ? 1 : 0));
        } else {
          this.spawnLootDrop(pal.pos, 'leather', 1 + (Math.random() < 0.5 ? 1 : 0));
          this.spawnLootDrop(pal.pos, 'preciousClaw', 1);
        }

        // Secondary crafting & ammunition components (always 3–5 distinct drops per defeated Pal)
        if (palSpec.element === 'Fire' || palSpec.element === 'Ground' || palSpec.element === 'Dark' || palSpec.element === 'Electric') {
          this.spawnLootDrop(pal.pos, Math.random() < 0.55 ? 'coal' : 'sulfur', (1 + Math.floor(Math.random() * 2)) * tierScale);
          if (pal.level >= 9 || pal.isAlpha || pal.speciesId === 'shadow_cat' || pal.speciesId === 'gloopie' || pal.speciesId === 'blazamut') {
            this.spawnLootDrop(pal.pos, Math.random() < 0.5 ? 'gunpowder' : 'ingot', pal.isAlpha ? 2 : 1);
          }
        } else {
          this.spawnLootDrop(pal.pos, Math.random() < 0.5 ? 'stone' : 'coal', 1 + Math.floor(Math.random() * 2));
        }

        if (pal.speciesId === 'sky_dragon' || pal.speciesId === 'anubis' || pal.speciesId === 'knocklem' || pal.speciesId === 'gorirat' || pal.isAlpha) {
          this.spawnLootDrop(pal.pos, 'ancientCivParts', pal.isAlpha ? 2 : 1);
        }
        if (pal.speciesId === 'daedream' || pal.speciesId === 'shadow_cat' || pal.speciesId === 'gloopie') {
          if (Math.random() < (pal.isAlpha ? 0.4 : 0.12)) {
            this.spawnLootDrop(pal.pos, 'smallPalSoul', 1);
          }
        }
        this.spawnLootDrop(pal.pos, 'aetherShard', pal.isAlpha ? 4 : 1 + (Math.random() < 0.45 ? 1 : 0));
      }
      this.spawnBurst(pal.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), '#cbd5e1', 10);
    }
  }

  public getTargetedPal(
    camera: THREE.PerspectiveCamera,
    playerPos: THREE.Vector3,
    sphereTier: SphereTier
  ): TargetPalUi | null {
    let best: ActiveWorldPal | null = null;
    let bestScore = Infinity;
    camera.getWorldDirection(_camDir);

    for (const p of this.worldPals) {
      if (p.hiddenForCapture || !p.rig.root.visible) continue;
      const dist = p.pos.distanceTo(playerPos);
      const maxRange = p.aiState === 'aggro' ? 35 : 25;
      if (dist > maxRange) continue;
      _projVec.set(p.pos.x, p.pos.y + 1.0, p.pos.z).sub(camera.position).normalize();
      const angle = Math.acos(THREE.MathUtils.clamp(_camDir.dot(_projVec), -1, 1));
      if (angle < 0.45 && dist * (1 + angle * 3) < bestScore) {
        bestScore = dist * (1 + angle * 3);
        best = p;
      }
    }

    if (!best) return null;
    _tmpVec.set(best.pos.x, best.pos.y + (best.isAlpha ? 3.2 : 2.1), best.pos.z).project(camera);
    const sx = _tmpVec.x * 0.5 + 0.5;
    const sy = -_tmpVec.y * 0.5 + 0.5;
    const spec = PAL_SPECIES[best.speciesId];
    const details = this.computeCaptureDetails(best, sphereTier, playerPos);
    const unlockedSkills = (spec.activeSkills ?? []).filter((sk) => best.level >= sk.level);
    const topSkill = unlockedSkills[unlockedSkills.length - 1] ?? spec.activeSkills?.[0];
    const topPower = topSkill?.power ?? 45;
    const powerRating = Math.round(best.attack * (1 + topPower / 100) + (best.isAlpha ? 80 : 0));

    return {
      uid: best.uid,
      name: best.isStranger
        ? 'Stranger Guard'
        : best.isAlpha
        ? `Alpha ${spec.name}`
        : best.isRaider
        ? `Raider ${spec.name}`
        : spec.name,
      element: spec.element,
      signatureSkill: best.isStranger ? 'Rifle Burst' : topSkill?.name ?? spec.skillName,
      powerRating,
      level: best.level,
      hp: best.hp,
      maxHp: best.maxHp,
      stamina: Math.round(best.stamina),
      maxStamina: Math.round(best.maxStamina),
      energy: Math.round(best.energy),
      maxEnergy: Math.round(best.maxEnergy),
      isAlpha: best.isAlpha,
      isDead: best.isDead,
      isStunned: best.stunTimer > 0,
      isDizzy: (best.dizzyTimer ?? 0) > 0,
      isRolling: (best.rollingTimer ?? 0) > 0,
      isShocked: (best.shockTimer ?? 0) > 0,
      isCritical: !best.isDead && best.hp / Math.max(1, best.maxHp) <= 0.34,
      catchPct: best.isStranger ? 0 : Math.round(details.chance * 100),
      x: sx,
      y: sy,
    };
  }

  public getAimCaptureDetails(
    camera: THREE.PerspectiveCamera,
    playerPos: THREE.Vector3,
    sphereTier: SphereTier
  ): {
    speciesId: PalSpeciesId;
    name: string;
    level: number;
    catchPct: number;
    isBackThrow: boolean;
    isStunned: boolean;
  } | null {
    let best: ActiveWorldPal | null = null;
    let bestScore = Infinity;
    camera.getWorldDirection(_camDir);

    for (const p of this.worldPals) {
      if (p.hiddenForCapture || !p.rig.root.visible || p.isDead || p.hp <= 0 || p.isStranger) continue;
      const dist = p.pos.distanceTo(playerPos);
      if (dist > 34) continue;
      _projVec.set(p.pos.x, p.pos.y + 1.0, p.pos.z).sub(camera.position).normalize();
      const angle = Math.acos(THREE.MathUtils.clamp(_camDir.dot(_projVec), -1, 1));
      if (angle < 0.45 && dist * (1 + angle * 3) < bestScore) {
        bestScore = dist * (1 + angle * 3);
        best = p;
      }
    }

    if (!best) return null;
    const spec = PAL_SPECIES[best.speciesId];
    const details = this.computeCaptureDetails(best, sphereTier, playerPos);
    return {
      speciesId: best.speciesId,
      name: best.isAlpha ? `Alpha ${spec.name}` : spec.name,
      level: best.level,
      catchPct: Math.round(details.chance * 100),
      isBackThrow: details.isBackThrow,
      isStunned: details.isStunned,
    };
  }

  public getTargetedHarvestNode(
    camera: THREE.PerspectiveCamera,
    playerPos: THREE.Vector3,
    world: Archipelago
  ): TargetNodeUi | null {
    let best: HarvestNode | null = null;
    let bestScore = Infinity;
    camera.getWorldDirection(_camDir);

    for (const node of world.harvestNodes) {
      if (node.cooldown > 0 || !node.mesh.visible) continue;
      const dist = Math.hypot(node.x - playerPos.x, node.z - playerPos.z);
      const surfaceDist = Math.max(0, dist - (node.radius ?? 0.65));
      if (surfaceDist > 4.8) continue;
      const isTreeNode = node.kind === 'wood' || node.kind === 'apples';
      _projVec.set(node.x, node.y + (isTreeNode ? 1.45 : 1.0), node.z).sub(camera.position).normalize();
      const angle = Math.acos(THREE.MathUtils.clamp(_camDir.dot(_projVec), -1, 1));
      const maxAng = surfaceDist < 2.4 ? 0.68 : 0.46;
      if (angle < maxAng && surfaceDist * (1 + angle * 2.8) < bestScore) {
        bestScore = surfaceDist * (1 + angle * 2.8);
        best = node;
      }
    }

    if (!best) return null;
    const isTree = best.kind === 'wood' || best.kind === 'apples';
    const projected = _tmpVec.set(best.x, best.y + (isTree ? 2.5 : 1.7), best.z).project(camera);
    if (projected.z > 1) return null;
    const dropLabel =
      best.kind === 'wood'
        ? 'Wood'
        : best.kind === 'apples'
        ? 'Apples'
        : best.kind === 'stone'
        ? 'Stone'
        : best.kind === 'aetherShard'
        ? 'Crystal Shard'
        : best.kind === 'mushrooms'
        ? 'Mushrooms'
        : 'Berries';
    return {
      id: best.id,
      name: best.name,
      kind: best.kind,
      hp: best.hp,
      maxHp: best.maxHp,
      dropLabel,
      x: projected.x * 0.5 + 0.5,
      y: -projected.y * 0.5 + 0.5,
    };
  }

  public getActiveBossBanner(playerPos: THREE.Vector3): BossBannerUi | null {
    const inCave = Math.abs(playerPos.z - 48000) < 520;
    let closest: ActiveWorldPal | null = null;
    let bestDist = inCave ? 280 : 48;
    for (const p of this.worldPals) {
      if (p.isDead || p.hp <= 0 || !p.isAlpha || p.hiddenForCapture) continue;
      const d = p.pos.distanceTo(playerPos);
      const isFighting = p.aiState === 'aggro' || p.hp < p.maxHp || Boolean(p.isBossCaveGuardian);
      if (d <= bestDist && (isFighting || d <= 22)) {
        bestDist = d;
        closest = p;
      }
    }
    if (!closest) return null;
    const spec = PAL_SPECIES[closest.speciesId];
    return {
      uid: closest.uid,
      name: `Alpha ${spec.name}`,
      title: spec.title,
      level: closest.level,
      element: spec.element,
      hp: closest.hp,
      maxHp: closest.maxHp,
    };
  }

  private findBestHarvestNode(
    cx: number,
    cz: number,
    maxDist: number,
    world: Archipelago,
    speciesId: PalSpeciesId,
    preferredId?: string | null
  ): HarvestNode | null {
    if (preferredId) {
      const pref = world.harvestNodes.find(
        (n) =>
          n.id === preferredId &&
          n.cooldown <= 0 &&
          n.mesh.visible &&
          Math.hypot(n.x - cx, n.z - cz) <= maxDist + 4
      );
      if (pref) return pref;
    }

    let best: HarvestNode | null = null;
    let bestScore = Infinity;
    for (const node of world.harvestNodes) {
      if (node.cooldown > 0 || !node.mesh.visible) continue;
      const d = Math.hypot(node.x - cx, node.z - cz);
      if (d > maxDist) continue;
      let bonus = 0;
      if (speciesId === 'gorirat') {
        if (node.kind === 'stone' || node.kind === 'aetherShard') bonus = -9;
        else if (node.kind === 'wood' || node.kind === 'apples') bonus = -5.5;
      } else if (speciesId === 'eikthyrdeer') {
        if (node.kind === 'wood' || node.kind === 'apples') bonus = -9;
        else if (node.kind === 'berries' || node.kind === 'mushrooms') bonus = -3.5;
      } else if (speciesId === 'kingpaca') {
        if (node.kind === 'berries' || node.kind === 'mushrooms' || node.kind === 'apples') bonus = -9;
        else if (node.kind === 'wood' || node.kind === 'stone') bonus = -3.5;
      }
      const score = d + bonus;
      if (score < bestScore) {
        bestScore = score;
        best = node;
      }
    }
    return best;
  }

  private getNodeChipColor(kind: HarvestNode['kind']): string {
    return kind === 'wood'
      ? '#d97706'
      : kind === 'apples'
      ? '#ef4444'
      : kind === 'stone'
      ? '#cbd5e1'
      : kind === 'aetherShard'
      ? '#22d3ee'
      : kind === 'mushrooms'
      ? '#fb923c'
      : '#f43f5e';
  }

  private strikeHarvestNode(
    pal: ActiveWorldPal,
    node: HarvestNode,
    world: Archipelago,
    onBroken: (kind: HarvestNode['kind'], amount: number, node: HarvestNode) => void
  ) {
    const isTree = node.kind === 'wood' || node.kind === 'apples';
    const isRock = node.kind === 'stone' || node.kind === 'aetherShard';
    const specMult =
      pal.speciesId === 'gorirat' && (isRock || isTree)
        ? 1.4
        : pal.speciesId === 'eikthyrdeer' && isTree
        ? 1.4
        : pal.speciesId === 'kingpaca' && !isRock && !isTree
        ? 1.35
        : 1.05;
    const hitDmg = Math.max(22, Math.round((20 + pal.attack * 0.45) * specMult));
    node.hp = Math.max(0, node.hp - hitDmg);
    world.triggerHarvestNodeShake(node.id);
    soundFX.playHarvest();

    const chipCol = this.getNodeChipColor(node.kind);
    this.spawnBurst(new THREE.Vector3(node.x, node.y + 1.0, node.z), chipCol, 7);
    if (pal.speciesId === 'gorirat' && isRock) {
      this.spawnShockwaveRing(new THREE.Vector3(node.x, node.y + 0.1, node.z), '#f97316', 0.45, 0.25, 6);
    } else if (pal.speciesId === 'eikthyrdeer' && isTree) {
      this.spawnShockwaveRing(new THREE.Vector3(node.x, node.y + 0.1, node.z), '#22d3ee', 0.45, 0.25, 6);
    }

    if (node.hp > 0) {
      this.addDamagePopup(new THREE.Vector3(node.x, node.y + 1.3, node.z), `-${hitDmg}`, chipCol, 0.85);
      return;
    }

    node.cooldown = 24;
    world.setHarvestNodeActive(node.id, false, true);
    const baseAmt =
      node.kind === 'aetherShard' || node.kind === 'apples' || node.kind === 'mushrooms' ? 3 : 5;
    const starBonus = (pal.stars ?? 1) >= 3 ? 2 : 0;
    const amount = Math.max(2, baseAmt + starBonus);
    this.spawnBurst(new THREE.Vector3(node.x, node.y + 1.15, node.z), chipCol, 14);
    onBroken(node.kind, amount, node);
  }

  private applyBlockedKnockback(pal: ActiveWorldPal, dx: number, dz: number) {
    if (this.lastPhysics && this.lastBaseBuilder && this.lastWorld) {
      const safe = this.lastPhysics.resolveSolidBoxesOnly(
        pal.pos.x,
        pal.pos.y,
        pal.pos.z,
        pal.pos.x + dx,
        pal.pos.z + dz,
        pal.isAlpha ? 1.4 : 0.65,
        this.lastBaseBuilder,
        this.lastWorld,
        true
      );
      pal.pos.x = safe.x;
      pal.pos.z = safe.z;
    } else {
      pal.pos.x += dx;
      pal.pos.z += dz;
    }
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    world: Archipelago,
    baseBuilder: BaseBuilder,
    physics: PhysicsWorld,
    isNight: boolean,
    camera: THREE.PerspectiveCamera,
    inventory: Inventory,
    callbacks: {
      onPlayerDamaged: (dmg: number, attackerMeta?: { level: number; isAlpha: boolean; pctMaxHpDamage?: number }) => void;
      onPalDefeated: (pal: ActiveWorldPal) => void;
      onPalCaptured: (pal: ActiveWorldPal) => void;
      onWorkerGenerated: (item: keyof Inventory, amount: number, pos: THREE.Vector3) => void;
      onCompanionHarvest?: (item: keyof Inventory, amount: number, nodeName: string) => void;
      onLootPickedUp: (kind: keyof Inventory, amount: number) => void;
      onCompanionUpdated?: (linkedPalUid: string, hp: number, hunger: number) => void;
      onCompanionKO?: (linkedPalUid: string) => void;
    },
    playerYaw = Math.PI,
    isCalmGrace = false,
    basePalboxPos: { x: number; z: number } | null = null,
    precomputedDynamics?: DynamicEntityCollider[]
  ): { floatingDamages: FloatingDamage[]; captureWobbles: CaptureWobbleUi[] } {
    this.lastBaseBuilder = baseBuilder;
    this.lastPhysics = physics;
    this.lastWorld = world;
    this.aiTick = (this.aiTick + 1) % 3;
    this.streamCheckTick++;
    if (this.streamCheckTick >= 28) {
      this.streamCheckTick = 0;
      this.ensureNearbyBiomePals(playerPos, world, isNight, basePalboxPos, baseBuilder);
    }
    if (this.lastPlayerTargetNodeTimer > 0) {
      this.lastPlayerTargetNodeTimer = Math.max(0, this.lastPlayerTargetNodeTimer - dt);
    }
    const playerInBaseSafeZone = Boolean(
      basePalboxPos &&
        Math.hypot(playerPos.x - basePalboxPos.x, playerPos.z - basePalboxPos.z) <= BASE_TERRITORY_RADIUS
    );
    const dynamicEntities = precomputedDynamics ?? this.getDynamicEntityColliders(playerPos);
    // 1. Update Wild Pals (alive & KO fade)
    for (let idx = this.worldPals.length - 1; idx >= 0; idx--) {
      const p = this.worldPals[idx];

      if (p.isDead) {
        if (p.deathFadeTimer > 0) {
          p.deathFadeTimer -= dt;
          animatePalRig(p.rig, 0, false, false, elapsed, { isDead: true });
          if (p.deathFadeTimer <= 0) {
            p.rig.root.visible = false;
            callbacks.onPalDefeated(p);
            if (p.isRaider || p.isStranger || p.isDynamicStream || p.isBossCaveGuardian) {
              this.group.remove(p.rig.root);
              disposeNonSharedObject(p.rig.root);
              this.worldPals.splice(idx, 1);
              continue;
            }
          }
        } else {
          p.respawnTimer -= dt;
          if (p.respawnTimer <= 0) {
            if (!p.isAlpha && p.zonePool && p.zonePool.length > 0) {
              const candidates =
                p.zonePool.length > 1 ? p.zonePool.filter((id) => id !== p.speciesId) : p.zonePool;
              const nextSpecies = candidates[Math.floor(Math.random() * candidates.length)];
              const [minLv, maxLv] = p.levelRange ?? [p.level, p.level];
              p.level = minLv + Math.floor(Math.random() * (maxLv - minLv + 1));
              const nextSpec = PAL_SPECIES[nextSpecies];
              const mult = 1 + (p.level - 1) * 0.14;
              p.maxHp = Math.round(nextSpec.baseHp * mult);
              p.attack = Math.round(nextSpec.baseAtk * (1 + (p.level - 1) * 0.09));
              if (nextSpecies !== p.speciesId) {
                p.speciesId = nextSpecies;
                this.group.remove(p.rig.root);
                disposeNonSharedObject(p.rig.root);
                p.rig = createPalVisualRig(nextSpecies, false, 1, p.level);
                this.group.add(p.rig.root);
              } else {
                p.rig.level = p.level;
              }
            }
            const ang = Math.random() * Math.PI * 2;
            const offsetR = p.isAlpha ? 0 : 2 + Math.random() * 5;
            let rx = p.homePos.x + Math.cos(ang) * offsetR;
            let rz = p.homePos.z + Math.sin(ang) * offsetR;
            if (baseBuilder.isPointInsideSealedYard(rx, rz)) {
              const outside = baseBuilder.getNearestPointOutsideSealedYard(rx, rz);
              if (!outside) {
                p.respawnTimer = 3.0;
                continue;
              }
              rx = outside.x;
              rz = outside.z;
            } else if (baseBuilder.isNearAnyStructure(rx, rz, 4.5)) {
              p.respawnTimer = 3.0;
              continue;
            }
            const rGround = world.getGroundHeight(rx, rz);
            if (rGround >= 0.6) {
              p.pos.set(rx, Math.max(0.8, rGround), rz);
            } else {
              if (baseBuilder.isPointInsideSealedYard(p.homePos.x, p.homePos.z)) {
                p.respawnTimer = 3.0;
                continue;
              }
              p.pos.copy(p.homePos);
            }
            p.isDead = false;
            p.hp = p.maxHp;
            p.stunTimer = 0;
            p.aiState = 'wander';
            p.hiddenForCapture = false;
            p.rig.root.position.copy(p.pos);
            p.rig.root.visible = p.pos.distanceToSquared(playerPos) <= 115 * 115;
          }
        }
        continue;
      }

      if (p.hiddenForCapture) continue;
      // Never allow wild/boss/raider Pals to remain inside a sealed fenced/walled yard when doors/gates are shut
      if (
        baseBuilder.hasSealedYard &&
        !p.isSkyFlyer &&
        !p.isBossCaveGuardian &&
        baseBuilder.isPointInsideSealedYard(p.pos.x, p.pos.z)
      ) {
        const outside = baseBuilder.getNearestPointOutsideSealedYard(p.pos.x, p.pos.z);
        if (outside) {
          const awayX = outside.x - p.pos.x;
          const awayZ = outside.z - p.pos.z;
          const awayLen = Math.hypot(awayX, awayZ) || 1;
          const gyOut = Math.max(0.4, world.getGroundHeight(outside.x, outside.z));
          p.pos.set(outside.x, gyOut, outside.z);
          p.rig.root.position.copy(p.pos);
          if (!p.isRaider) {
            p.aiState = 'wander';
          }
          p.wanderTarget.set(
            outside.x + (awayX / awayLen) * 14,
            gyOut,
            outside.z + (awayZ / awayLen) * 14
          );
          p.wanderTimer = 4.0;
        }
      }
      const pSpecVis = PAL_SPECIES[p.speciesId];
      if (pSpecVis.nightOnly && !isNight) {
        p.rig.root.visible = false;
        continue;
      }

      const distSq = p.pos.distanceToSquared(playerPos);
      const isBossInCave = Boolean(p.isBossCaveGuardian);
      const groundVis = this.lowSpecMode ? 84 : 115;
      const skyVis = this.lowSpecMode ? 155 : 220;
      const maxVisDistSq = p.isSkyFlyer ? skyVis * skyVis : groundVis * groundVis;
      if (!isBossInCave && distSq > maxVisDistSq) {
        p.rig.root.visible = false;
        continue;
      }
      if (isBossInCave && Math.abs(playerPos.z - 48000) >= 520) {
        p.rig.root.visible = false;
        continue;
      }
      p.rig.root.visible = true;

      // Wild Egg Guardians only retaliate if you actually take their egg or attack them (zero unprovoked aggro!)
      if (p.isSkyFlyer && p.aiState === 'aggro') {
        p.isSkyFlyer = false;
        p.flyState = undefined;
      }

      if (p.isSkyFlyer && p.aiState === 'wander' && p.stunTimer <= 0 && !(p.hurtTimer && p.hurtTimer > 0)) {
        const cx = p.flyCenterX ?? p.homePos.x;
        const cz = p.flyCenterZ ?? p.homePos.z;
        const r = p.flyRadius ?? 22;
        const drinkX = p.flyDrinkCenterX;
        const drinkZ = p.flyDrinkCenterZ;

        if (p.speciesId === 'sky_dragon' && drinkX !== undefined && drinkZ !== undefined) {
          const fState = p.flyState ?? 'soar';
          if (fState === 'soar') {
            p.flyPhaseTimer = (p.flyPhaseTimer ?? 12) - dt;
            const ang = (p.flyAngle ?? 0) + (p.flySpeed ?? 0.28) * dt;
            p.flyAngle = ang;
            const fx = cx + Math.cos(ang) * r;
            const fz = cz + Math.sin(ang) * r;
            const gY = Math.max(4, world.getGroundHeight(fx, fz));
            const fy = gY + (p.flyAlt ?? 18) + Math.sin(elapsed * 1.4 + ang * 2) * 1.1;
            p.pos.set(fx, fy, fz);
            p.yaw = Math.atan2(-Math.sin(ang) * r, Math.cos(ang) * r);
            p.rig.root.position.copy(p.pos);
            p.rig.root.rotation.y = p.yaw;
            animatePalRig(p.rig, 7.0, false, false, elapsed + ang, { mood: 'proud', expression: 'idle', level: p.level });
            if (p.flyPhaseTimer <= 0) {
              p.flyState = 'descend';
            }
          } else if (fState === 'descend') {
            const dx = drinkX - p.pos.x;
            const dz = drinkZ - p.pos.z;
            const d2 = Math.hypot(dx, dz) || 1;
            const targetGround = Math.max(0.45, world.getGroundHeight(drinkX, drinkZ));
            const dy = targetGround - p.pos.y;
            const spd = 11.5;
            p.yaw = Math.atan2(dx, dz);
            if (d2 > 2.2) {
              p.pos.x += (dx / d2) * spd * dt;
              p.pos.z += (dz / d2) * spd * dt;
              p.pos.y += THREE.MathUtils.clamp(dy, -6.5, 6.5) * dt;
              p.pos.y = Math.max(targetGround + 0.1, p.pos.y);
            } else {
              p.pos.y = THREE.MathUtils.lerp(p.pos.y, targetGround, 0.14);
              if (Math.abs(p.pos.y - targetGround) < 0.45) {
                p.pos.y = targetGround;
                p.flyState = 'drink';
                p.flyDrinkTimer = 4.6;
              }
            }
            p.rig.root.position.copy(p.pos);
            p.rig.root.rotation.y = p.yaw;
            animatePalRig(p.rig, spd, false, false, elapsed, { mood: 'calm', expression: 'idle', level: p.level });
          } else if (fState === 'drink') {
            p.flyDrinkTimer = (p.flyDrinkTimer ?? 0) - dt;
            p.rig.root.position.copy(p.pos);
            p.rig.root.rotation.y = p.yaw;
            animatePalRig(p.rig, 0, false, false, elapsed, { isEating: true, mood: 'calm', expression: 'eating', level: p.level });
            if (p.flyDrinkTimer <= 0) {
              p.flyState = 'ascend';
            }
          } else {
            const ang = (p.flyAngle ?? 0) + (p.flySpeed ?? 0.28) * dt;
            p.flyAngle = ang;
            const fx = cx + Math.cos(ang) * r;
            const fz = cz + Math.sin(ang) * r;
            const gY = Math.max(4, world.getGroundHeight(fx, fz)) + (p.flyAlt ?? 18);
            const dx = fx - p.pos.x;
            const dz = fz - p.pos.z;
            const d2 = Math.hypot(dx, dz) || 1;
            const spd = 12.0;
            p.pos.x += (dx / d2) * Math.min(d2, spd * dt);
            p.pos.z += (dz / d2) * Math.min(d2, spd * dt);
            p.pos.y = THREE.MathUtils.lerp(p.pos.y, gY, 0.08);
            p.yaw = Math.atan2(dx, dz);
            p.rig.root.position.copy(p.pos);
            p.rig.root.rotation.y = p.yaw;
            animatePalRig(p.rig, spd, false, false, elapsed + ang, { mood: 'proud', expression: 'happy', level: p.level });
            if (Math.abs(p.pos.y - gY) < 1.8 && d2 < 6) {
              p.flyState = 'soar';
              p.flyPhaseTimer = 14 + Math.random() * 8;
            }
          }
          continue;
        }

        const perchPos = p.flyPerchPos;
        if (perchPos && p.speciesId !== 'sky_dragon') {
          const fState = p.flyState ?? 'soar';
          if (fState === 'soar') {
            p.flyPhaseTimer = (p.flyPhaseTimer ?? 11) - dt;
            const ang = (p.flyAngle ?? 0) + (p.flySpeed ?? 0.28) * dt;
            p.flyAngle = ang;
            const fx = cx + Math.cos(ang) * r;
            const fz = cz + Math.sin(ang) * r;
            const gY = Math.max(4, world.getGroundHeight(fx, fz));
            const fy = gY + (p.flyAlt ?? 15) + Math.sin(elapsed * 1.4 + ang * 2) * 1.1;
            p.pos.set(fx, fy, fz);
            p.yaw = Math.atan2(-Math.sin(ang) * r, Math.cos(ang) * r);
            p.rig.root.position.copy(p.pos);
            p.rig.root.rotation.y = p.yaw;
            animatePalRig(p.rig, 7.5, false, false, elapsed + ang, {
              mood: 'playful',
              expression: 'idle',
              level: p.level,
              isFlying: true,
              bankAngle: -0.22,
            });
            if (p.flyPhaseTimer <= 0) {
              p.flyState = 'descend';
            }
          } else if (fState === 'descend') {
            const dx = perchPos.x - p.pos.x;
            const dz = perchPos.z - p.pos.z;
            const d2 = Math.hypot(dx, dz) || 1;
            const targetY = Math.max(0.4, world.getGroundHeight(perchPos.x, perchPos.z));
            const dy = targetY - p.pos.y;
            const spd = 9.5;
            p.yaw = Math.atan2(dx, dz);
            if (d2 > 2.2) {
              p.pos.x += (dx / d2) * spd * dt;
              p.pos.z += (dz / d2) * spd * dt;
              p.pos.y += THREE.MathUtils.clamp(dy, -6.5, 5.5) * dt;
              p.pos.y = Math.max(targetY + 0.1, p.pos.y);
            } else {
              p.pos.y = THREE.MathUtils.lerp(p.pos.y, targetY, 0.16);
              if (Math.abs(p.pos.y - targetY) < 0.45) {
                p.pos.y = targetY;
                p.flyState = 'perch';
                p.flyPerchTimer = 11 + Math.random() * 6;
                this.spawnBurst(p.pos, '#e5e7eb', 5);
              }
            }
            p.rig.root.position.copy(p.pos);
            p.rig.root.rotation.y = p.yaw;
            animatePalRig(p.rig, spd, false, false, elapsed, {
              mood: 'calm',
              expression: 'idle',
              level: p.level,
              isFlying: true,
              climbPitch: -0.18,
            });
          } else if (fState === 'perch') {
            // Sitting calmly on the rock/mud perch ledge outside the cave — easy to catch!
            p.flyPerchTimer = (p.flyPerchTimer ?? 12) - dt;
            const groundY = Math.max(0.4, world.getGroundHeight(p.pos.x, p.pos.z));
            p.pos.y = groundY;
            p.rig.root.position.copy(p.pos);
            p.rig.root.rotation.y = p.yaw;
            animatePalRig(p.rig, 0, false, false, elapsed, {
              mood: 'calm',
              expression: 'idle',
              level: p.level,
              isPerched: true,
            });
            if (p.flyPerchTimer <= 0) {
              p.flyState = 'ascend';
              this.spawnBurst(p.pos, '#e0f2fe', 7);
            }
          } else {
            const ang = (p.flyAngle ?? 0) + (p.flySpeed ?? 0.28) * dt;
            p.flyAngle = ang;
            const fx = cx + Math.cos(ang) * r;
            const fz = cz + Math.sin(ang) * r;
            const gY = Math.max(4, world.getGroundHeight(fx, fz)) + (p.flyAlt ?? 15);
            const dx = fx - p.pos.x;
            const dz = fz - p.pos.z;
            const d2 = Math.hypot(dx, dz) || 1;
            const spd = 11.2;
            p.pos.x += (dx / d2) * Math.min(d2, spd * dt);
            p.pos.z += (dz / d2) * Math.min(d2, spd * dt);
            p.pos.y = THREE.MathUtils.lerp(p.pos.y, gY, 0.08);
            p.yaw = Math.atan2(dx, dz);
            p.rig.root.position.copy(p.pos);
            p.rig.root.rotation.y = p.yaw;
            animatePalRig(p.rig, spd, false, false, elapsed + ang, {
              mood: 'proud',
              expression: 'happy',
              level: p.level,
              isFlying: true,
              climbPitch: 0.22,
            });
            if (Math.abs(p.pos.y - gY) < 2.0 && d2 < 8) {
              p.flyState = 'soar';
              p.flyPhaseTimer = 10 + Math.random() * 8;
            }
          }
          continue;
        }

        const ang = (p.flyAngle ?? 0) + (p.flySpeed ?? 0.3) * dt;
        p.flyAngle = ang;
        const fx = cx + Math.cos(ang) * r;
        const fz = cz + Math.sin(ang) * r;
        const gY = Math.max(4, world.getGroundHeight(fx, fz));
        const fy = gY + (p.flyAlt ?? 16) + Math.sin(elapsed * 1.4 + ang * 2) * 1.1;
        p.pos.set(fx, fy, fz);
        p.yaw = Math.atan2(-Math.sin(ang) * r, Math.cos(ang) * r);
        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.yaw;
        animatePalRig(p.rig, 6.2, false, false, elapsed + ang, {
          mood: 'playful',
          expression: 'happy',
          level: p.level,
          isFlying: true,
          bankAngle: -0.18,
        });
        continue;
      }

      // LV.60 VILLAGE GUARDIAN GRIZZBOLT: Perched on Giant Banyan Tree -> Lightning Sky-Drop -> Dust Cloud -> Menacing Emergence!
      if (p.isVillageGuardian && p.guardianState && p.guardianState !== 'active') {
        const landPos = p.guardianLandPos ?? p.homePos;
        const distToShield = Math.hypot(playerPos.x - landPos.x, playerPos.z - landPos.z);
        if (p.guardianState === 'perched') {
          const perch = p.guardianPerchPos ?? p.pos;
          p.pos.copy(perch);
          p.yaw = Math.atan2(playerPos.x - p.pos.x, playerPos.z - p.pos.z);
          p.rig.root.position.copy(p.pos);
          p.rig.root.rotation.y = p.yaw;
          // Cycle cheeky toothy grin, fierce angry glare, and smug expressions while perched on the Giant Tree!
          const exprCycle = Math.floor(elapsed * 0.45) % 3;
          const expr = exprCycle === 0 ? 'idle' : exprCycle === 1 ? 'happy' : 'angry';
          animatePalRig(p.rig, 0, false, false, elapsed, { expression: expr, level: p.level });
          if (Math.random() < dt * 1.4) {
            this.spawnBurst(new THREE.Vector3(p.pos.x, p.pos.y + 3.2, p.pos.z), '#facc15', 4);
          }
          if (distToShield < 52) {
            p.guardianState = 'dropping';
            p.guardianDropTimer = 0;
            soundFX.playAttack(true);
            this.addDamagePopup(p.pos, '⚡ THUNDER GUARDIAN DESCENDS!', '#facc15', 1.5, 'LV.60 BOSS');
          }
          continue;
        }
        if (p.guardianState === 'dropping') {
          // Plummet from the Giant Banyan Tree at lightning speed with electric trail!
          const dropSpd = 62;
          const dxD = landPos.x - p.pos.x;
          const dyD = landPos.y - p.pos.y;
          const dzD = landPos.z - p.pos.z;
          const dRem = Math.hypot(dxD, dyD, dzD);
          if (dRem > 1.2) {
            const step = Math.min(dRem, dropSpd * dt);
            p.pos.x += (dxD / dRem) * step;
            p.pos.y += (dyD / dRem) * step;
            p.pos.z += (dzD / dRem) * step;
            p.yaw = Math.atan2(playerPos.x - p.pos.x, playerPos.z - p.pos.z);
            p.rig.root.position.copy(p.pos);
            p.rig.root.rotation.y = p.yaw;
            this.spawnBurst(p.pos.clone().add(new THREE.Vector3(0, 2.0, 0)), '#facc15', 8);
            this.spawnBurst(p.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), '#38bdf8', 6);
            animatePalRig(p.rig, 14, true, false, elapsed * 2.0, { expression: 'charging', level: p.level });
          } else {
            // IMPACT! Massive dust & debris cloud eruption + golden lightning shockwaves!
            p.pos.copy(landPos);
            p.guardianState = 'emerging';
            p.guardianDropTimer = 1.85;
            this.spawnShockwaveRing(landPos, '#facc15', 2.6, 0.9, 32);
            this.spawnShockwaveRing(landPos, '#d6b88a', 3.4, 1.25, 36);
            for (let di = 0; di < 10; di++) {
              const ang = (di / 10) * Math.PI * 2;
              const dPos = new THREE.Vector3(
                landPos.x + Math.cos(ang) * (2.5 + (di % 3) * 2.2),
                landPos.y + 1.2 + (di % 2) * 1.4,
                landPos.z + Math.sin(ang) * (2.5 + (di % 3) * 2.2)
              );
              this.spawnBurst(dPos, di % 3 === 0 ? '#facc15' : '#c2a67d', 12);
            }
            this.addDamagePopup(landPos, '💥 BOOM! GRIZZBOLT LV.60!', '#facc15', 1.6, 'VILLAGE GUARDIAN');
            soundFX.playAttack(true);
          }
          continue;
        }
        if (p.guardianState === 'emerging') {
          // Menacing slow stalk forward out of the billowing dust cloud with fierce roaring face!
          p.guardianDropTimer = Math.max(0, (p.guardianDropTimer ?? 0) - dt);
          const toPx = playerPos.x - p.pos.x;
          const toPz = playerPos.z - p.pos.z;
          const toPD = Math.hypot(toPx, toPz) || 1;
          p.yaw = Math.atan2(toPx, toPz);
          p.pos.x += (toPx / toPD) * 2.6 * dt;
          p.pos.z += (toPz / toPD) * 2.6 * dt;
          p.pos.y = Math.max(1.4, world.getGroundHeight(p.pos.x, p.pos.z));
          p.rig.root.position.copy(p.pos);
          p.rig.root.rotation.y = p.yaw;
          if (Math.random() < dt * 8) {
            this.spawnBurst(
              new THREE.Vector3(p.pos.x + (Math.random() - 0.5) * 6, p.pos.y + 1.6, p.pos.z + (Math.random() - 0.5) * 6),
              Math.random() < 0.35 ? '#facc15' : '#c2a67d',
              6
            );
          }
          animatePalRig(p.rig, 2.8, true, false, elapsed, { expression: 'angry', level: p.level });
          if (p.guardianDropTimer <= 0) {
            p.guardianState = 'active';
            p.aiState = 'aggro';
            p.attackCooldown = 0.4;
          }
          continue;
        }
      }

      // Throttle calm wandering Pals (>26m) to reduce per-frame physics & rig overhead
      const isFarCalm =
        distSq > 26 * 26 &&
        p.aiState === 'wander' &&
        !p.isAlpha &&
        !p.isRaider &&
        !p.isStranger &&
        !p.pendingSkill &&
        !(p.rollingTimer && p.rollingTimer > 0) &&
        !(p.flurryTimer && p.flurryTimer > 0) &&
        p.stunTimer <= 0 &&
        !(p.shockTimer && p.shockTimer > 0) &&
        !(p.dizzyTimer && p.dizzyTimer > 0);
      const stride = distSq > 44 * 44 ? 4 : 3;
      if (isFarCalm && (idx + this.aiTick) % stride !== 0) {
        continue;
      }
      const stepDt = isFarCalm ? dt * stride : dt;
      const distToPlayer = Math.sqrt(distSq);

      if (p.introLocked) {
        p.yaw = Math.atan2(playerPos.x - p.pos.x, playerPos.z - p.pos.z);
        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.yaw;
        animatePalRig(p.rig, 0, false, false, elapsed * 1.4, { expression: 'happy' });
        continue;
      }

      if (p.skillCooldowns) {
        for (const k in p.skillCooldowns) {
          if (p.skillCooldowns[k] > 0) p.skillCooldowns[k] = Math.max(0, p.skillCooldowns[k] - dt);
        }
      }
      // Regenerate Pal stamina & skill energy smoothly
      if (!p.pendingSkill && !(p.flurryTimer && p.flurryTimer > 0) && !(p.rollingTimer && p.rollingTimer > 0)) {
        p.stamina = Math.min(p.maxStamina, p.stamina + (p.aiState === 'aggro' ? 6 : 14) * dt);
        p.energy = Math.min(p.maxEnergy, p.energy + 9 * dt);
      }

      if ((p.shockCooldown ?? 0) > 0) p.shockCooldown = Math.max(0, (p.shockCooldown ?? 0) - dt);
      if ((p.blinkCooldown ?? 0) > 0) p.blinkCooldown = Math.max(0, (p.blinkCooldown ?? 0) - dt);
      if (p.shockTimer && p.shockTimer > 0) {
        p.shockTimer -= dt;
        // Continuous 3s electric shock drains target's battery/energy visibly!
        const batteryDrainPerSec = Math.max(18, p.maxEnergy * 0.28);
        p.energy = Math.max(0, p.energy - batteryDrainPerSec * dt);
        p.shockBatteryTick = (p.shockBatteryTick ?? 0) - dt;
        if (p.shockBatteryTick <= 0) {
          p.shockBatteryTick = 0.65;
          const batPct = Math.max(0, Math.round((p.energy / Math.max(1, p.maxEnergy)) * 100));
          this.spawnBurst(_tmpVec.set(p.pos.x, p.pos.y + 1.1, p.pos.z), '#facc15', 8);
          this.spawnBurst(_tmpVec.set(p.pos.x, p.pos.y + 1.3, p.pos.z), '#38bdf8', 5);
          this.addDamagePopup(
            p.pos,
            batPct <= 25 ? `🪫 LOW BATTERY ${batPct}%` : `⚡ BATTERY ${batPct}%`,
            batPct <= 25 ? '#ef4444' : '#facc15',
            0.96,
            'SHOCKED'
          );
        }
        animatePalRig(p.rig, 0, false, false, elapsed * 2.4, { isStunned: true });
        continue;
      }

      if (p.dizzyTimer && p.dizzyTimer > 0) {
        p.dizzyTimer -= dt;
        animatePalRig(p.rig, 0, false, false, elapsed, { isDizzy: true });
        continue;
      }

      if (p.stunTimer > 0) {
        p.stunTimer -= dt;
        animatePalRig(p.rig, 0, false, false, elapsed, { isStunned: true });
        continue;
      }

      // Tick Burn DoT & Ice Freeze slow cleanly
      if (p.burnTimer && p.burnTimer > 0) {
        p.burnTimer -= dt;
        p.burnTickTimer = (p.burnTickTimer ?? 0.75) - dt;
        if (p.burnTickTimer <= 0) {
          p.burnTickTimer = 0.85;
          const isBossBurn = p.isAlpha || Boolean(p.isBossCaveGuardian);
          const burnDmg = isBossBurn
            ? p.level - this.playerLevel >= 6
              ? Math.max(1, Math.min(4, Math.round(p.maxHp * 0.001)))
              : Math.max(3, Math.min(40, Math.round(p.maxHp * 0.008)))
            : Math.max(3, Math.round(p.maxHp * 0.045));
          p.hp = Math.max(0, p.hp - burnDmg);
          this.spawnBurst(_tmpVec.set(p.pos.x, p.pos.y + 0.85, p.pos.z), '#f97316', 5);
          this.addDamagePopup(p.pos, `-${burnDmg}`, '#fb923c', 0.92, 'BURN');
          if (p.hp <= 0) {
            p.isDead = true;
            p.deathFadeTimer = p.isStranger ? 3.0 : 8.0;
            p.respawnTimer = p.isStranger ? 999999 : p.isAlpha ? 60 : 12;
            continue;
          }
        }
      }
      let freezeSpeedMult = 1.0;
      const isFrozenNow = Boolean(p.freezeTimer && p.freezeTimer > 0);
      if (isFrozenNow) {
        p.freezeTimer = p.freezeTimer! - dt;
        freezeSpeedMult = 0.08;
        if ((idx + this.aiTick) % 3 === 0) {
          this.spawnBurst(_tmpVec.set(p.pos.x, p.pos.y + 0.75, p.pos.z), '#a5f3fc', 2);
        }
      }
      setPalFreezeCage(p.rig, isFrozenNow, elapsed);

      if ((p.hurtTimer ?? 0) > 0) p.hurtTimer = Math.max(0, p.hurtTimer! - dt);
      if ((p.activeSkillVfxTimer ?? 0) > 0) p.activeSkillVfxTimer = Math.max(0, p.activeSkillVfxTimer! - dt);

      if (p.pendingSkill) {
        p.pendingSkill.chargeTimer -= dt;
        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.yaw;
        animatePalRig(p.rig, 0, true, false, elapsed, {
          expression: 'charging',
          isChargingSkill: true,
          activeSkillName: p.pendingSkill.skillName,
          level: p.level,
        });
        if (p.pendingSkill.chargeTimer <= 0) {
          this.resolvePalPendingSkill(p, p.pendingSkill.targetPos, false, playerPos, playerYaw, callbacks);
        }
        continue;
      }

      if (p.flurryTimer && p.flurryTimer > 0) {
        p.flurryTimer -= dt;
        const rvx = p.rollDirX ?? Math.sin(p.yaw);
        const rvz = p.rollDirZ ?? Math.cos(p.yaw);
        const fSpd = 9.5;
        const fRes = physics.resolveMovement(
          p.uid,
          p.pos.x,
          p.pos.y,
          p.pos.z,
          p.pos.x + rvx * fSpd * dt,
          p.pos.z + rvz * fSpd * dt,
          p.isAlpha ? 1.4 : 0.65,
          world,
          baseBuilder,
          dynamicEntities,
          false,
          true
        );
        p.pos.x = fRes.x;
        p.pos.z = fRes.z;
        const fGy = physics.getSurfaceHeight(p.pos.x, p.pos.y, p.pos.z, world, baseBuilder);
        p.pos.y = Math.abs(p.pos.z - 48000) < 520 ? fGy : Math.max(-0.2, fGy);
        p.yaw = Math.atan2(rvx, rvz);
        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.yaw;
        animatePalRig(p.rig, fSpd, true, false, elapsed * 1.8, { expression: 'angry' });

        if (p.pos.distanceTo(playerPos) < 1.6 && (p.flurryHitsDone ?? 0) < 2) {
          p.flurryHitsDone = (p.flurryHitsDone ?? 0) + 1;
          const bumpDmg = this.interceptFluffyShieldHit(
            p.pos,
            playerPos,
            playerYaw,
            Math.max(4, Math.round(p.attack * 0.45)),
            callbacks
          );
          if (bumpDmg > 0) callbacks.onPlayerDamaged(bumpDmg, { level: p.level, isAlpha: p.isAlpha });
        }
        continue;
      }

      if (p.rollingTimer && p.rollingTimer > 0) {
        p.rollingTimer -= dt;
        p.rollAngle = (p.rollAngle ?? 0) + dt * 14;
        const rvx = p.rollDirX ?? Math.sin(p.yaw);
        const rvz = p.rollDirZ ?? Math.cos(p.yaw);
        const rSpd = 10.5;
        const rRes = physics.resolveMovement(
          p.uid,
          p.pos.x,
          p.pos.y,
          p.pos.z,
          p.pos.x + rvx * rSpd * dt,
          p.pos.z + rvz * rSpd * dt,
          p.isAlpha ? 1.4 : 0.65,
          world,
          baseBuilder,
          dynamicEntities,
          false,
          true
        );
        p.pos.x = rRes.x;
        p.pos.z = rRes.z;
        const rGy = physics.getSurfaceHeight(p.pos.x, p.pos.y, p.pos.z, world, baseBuilder);
        p.pos.y = Math.abs(p.pos.z - 48000) < 520 ? rGy : Math.max(-0.2, rGy);
        p.yaw = Math.atan2(rvx, rvz);
        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.yaw;
        animatePalRig(p.rig, rSpd, true, false, elapsed, { isRolling: true, rollAngle: p.rollAngle });

        if (p.pos.distanceTo(playerPos) < 1.35) {
          const bumpDmg = this.interceptFluffyShieldHit(
            p.pos,
            playerPos,
            playerYaw,
            Math.max(4, Math.round(p.attack * 0.55)),
            callbacks
          );
          if (bumpDmg > 0) callbacks.onPlayerDamaged(bumpDmg, { level: p.level, isAlpha: p.isAlpha });
          p.rollingTimer = 0;
        }
        if (p.rollingTimer <= 0) {
          p.dizzyTimer = 3.0;
          p.stunTimer = 3.0;
          this.addDamagePopup(p.pos, 'Dizzy!', '#facc15', 1.0);
        }
        continue;
      }

      const spec = PAL_SPECIES[p.speciesId];

      // Strictly hide nocturnal night-only Pals in daytime so Day/Night spawns feel alive
      if (!isNight && spec.nightOnly && !p.isAlpha && !p.isBossCaveGuardian && p.aiState === 'wander') {
        p.rig.root.visible = false;
        continue;
      }
      if (!p.rig.root.visible && !p.hiddenForCapture) {
        p.rig.root.visible = true;
      }

      // Wild Pals & overworld Alphas stay neutral until attacked; Strangers, Raiders & Cave Guardians are hostile
      if (p.isBossCaveGuardian) {
        if (p.throneLocked) {
          // Seated majestically on the Golden Throne until Phase 3 awakens!
          p.aiState = 'wander';
          p.yaw = 0;
          continue;
        }
        if (distToPlayer < 120) p.aiState = 'aggro';
        // Final Citadel Lv.60 stealth cloak-hide ability: vanishes briefly then ambushes with a cosmic burst!
        if (p.level >= 60 && p.aiState === 'aggro') {
          if (p.cloakTimer && p.cloakTimer > 0) {
            p.cloakTimer -= dt;
            p.rig.root.visible = false;
            if (p.cloakTimer <= 0) {
              p.rig.root.visible = true;
              this.spawnBurst(p.pos.clone().add(new THREE.Vector3(0, 2.2, 0)), '#22d3ee', 26);
              this.addDamagePopup(p.pos, 'REAPPEARED!', '#22d3ee', 1.15);
            }
          } else {
            p.cloakCooldown = (p.cloakCooldown ?? 12) - dt;
            if (p.cloakCooldown <= 0) {
              p.cloakCooldown = 14 + Math.random() * 5;
              p.cloakTimer = 2.4;
              this.spawnBurst(p.pos.clone().add(new THREE.Vector3(0, 2.0, 0)), '#38bdf8', 24);
              this.addDamagePopup(p.pos, 'PHASE CLOAK!', '#67e8f9', 1.1);
            }
          }
        }
      } else if (isCalmGrace && !p.isRaider) {
        if (p.aiState === 'aggro') p.aiState = 'wander';
      } else if (playerInBaseSafeZone && !p.isRaider) {
        if (p.aiState === 'aggro') p.aiState = 'wander';
      } else {
        if (
          p.isAlpha &&
          p.pos.y > 46 &&
          Math.hypot(p.pos.x - GOLD_MOUNTAIN_X, p.pos.z - GOLD_MOUNTAIN_Z) < 42 &&
          distToPlayer < 22 &&
          Math.abs(p.pos.y - playerPos.y) < 9
        ) {
          p.aiState = 'aggro';
        }
        if (p.isStranger) {
          if (distToPlayer < 24) p.aiState = 'aggro';
          else if (p.aiState === 'aggro' && distToPlayer > 40) p.aiState = 'wander';
        }
        if (!p.isRaider && !p.isStranger && p.aiState === 'aggro' && distToPlayer > 38) {
          p.aiState = 'wander';
        }
      }

      let moveSpeed = 0;
      let nextX = p.pos.x;
      let nextZ = p.pos.z;
      const stayAwakeAtNight = Boolean(
        spec.nocturnal || spec.nightOnly || p.isStranger || p.isRaider || p.isBossCaveGuardian || idx % 8 === 0
      );
      const shouldSleepAtNight = isNight && !stayAwakeAtNight && p.aiState === 'wander';
      if (shouldSleepAtNight) {
        moveSpeed = 0;
        if (!isCalmGrace && !p.isAlpha && distToPlayer < 1.25 && Math.random() < 0.05) {
          p.aiState = 'flee';
          p.fleeTimer = 3.2;
        }
      } else if (p.aiState === 'flee') {
        p.fleeTimer = Math.max(0, (p.fleeTimer ?? 0) - dt);
        if (p.fleeTimer <= 0) {
          p.aiState = 'wander';
        } else {
          const fx = p.pos.x - playerPos.x;
          const fz = p.pos.z - playerPos.z;
          const fLen = Math.hypot(fx, fz) || 1;
          moveSpeed = spec.speed * 1.18;
          p.yaw = Math.atan2(fx, fz);
          nextX += (fx / fLen) * moveSpeed * dt;
          nextZ += (fz / fLen) * moveSpeed * dt;
        }
      } else if (p.aiState === 'retreat') {
        p.retreatTimer = (p.retreatTimer ?? 0) + dt;
        const dxHome = p.pos.x - p.homePos.x;
        const dzHome = p.pos.z - p.homePos.z;
        const distFromHome = Math.hypot(dxHome, dzHome);
        if (distFromHome >= 50 || p.retreatTimer >= 12) {
          this.group.remove(p.rig.root);
          disposeNonSharedObject(p.rig.root);
          this.worldPals.splice(idx, 1);
          continue;
        }
        const awayLen = distFromHome || 1;
        const rx = dxHome / awayLen;
        const rz = dzHome / awayLen;
        moveSpeed = spec.speed * 1.15;
        p.yaw = Math.atan2(rx, rz);
        nextX += rx * moveSpeed * dt;
        nextZ += rz * moveSpeed * dt;
      } else if (p.aiState === 'aggro') {
        const sizeTier = getPalSizeTier(p.speciesId, p.isAlpha, p.level);
        const isGiant = Boolean(p.isAlpha || p.isBossCaveGuardian || sizeTier >= 3);

        // Commit to the chosen target for ~2.4s so giant beasts don't flip-flop/spin between player & companion
        p.aggroLockTimer = Math.max(0, (p.aggroLockTimer ?? 0) - dt);
        let target: THREE.Vector3 | null = null;
        if (p.aggroLockTimer > 0 && p.aggroTargetUid) {
          if (p.aggroTargetUid === 'player') {
            target = playerPos;
          } else {
            const lockedComp = this.companions.find(
              (c) =>
                c.uid === p.aggroTargetUid &&
                !c.isDead &&
                c.hp > 0 &&
                !(this.isCompanionMounted && c.linkedPalUid === this.mountedCompanionUid)
            );
            if (lockedComp) target = lockedComp.pos;
          }
        }
        if (!target) {
          target = playerPos;
          let chosenUid = 'player';
          let bestTargetDist = distToPlayer;
          for (const c of this.companions) {
            if (this.isCompanionMounted && c.linkedPalUid === this.mountedCompanionUid) continue;
            if (c.isDead || c.hp <= 0) continue;
            const dc = c.pos.distanceTo(p.pos);
            if (dc < bestTargetDist) {
              bestTargetDist = dc;
              target = c.pos;
              chosenUid = c.uid;
            }
          }
          p.aggroTargetUid = chosenUid;
          p.aggroLockTimer = isGiant ? 2.4 : 1.1;
        }

        const dx = target.x - p.pos.x;
        const dz = target.z - p.pos.z;
        const dist = Math.hypot(dx, dz) || 1;
        const desiredYaw = Math.atan2(dx, dz);
        const yawDiff = Math.atan2(Math.sin(desiredYaw - p.yaw), Math.cos(desiredYaw - p.yaw));
        const turnSpeed = isGiant ? 5.2 : 9.0;
        p.yaw += THREE.MathUtils.clamp(yawDiff, -turnSpeed * dt, turnSpeed * dt);

        const band = this.getSkillCombatBand(p);
        const dirX = dx / dist;
        const dirZ = dz / dist;

        if (isGiant) {
          // Giant beasts hold a commanding, grounded long-range stance: fight smoothly across the open field
          // without crowding, overlapping, or orbiting round-and-round around the player!
          const standRange = p.isBossCaveGuardian
            ? Math.max(band.desiredDist, 36.0)
            : Math.min(band.desiredDist, 20.0);
          const bodyKeepOut = p.isBossCaveGuardian ? 18.0 : 9.0;
          if (dist > standRange) {
            moveSpeed = spec.speed * (p.isBossCaveGuardian ? 0.96 : 0.86) * freezeSpeedMult;
            nextX += dirX * moveSpeed * dt;
            nextZ += dirZ * moveSpeed * dt;
          } else if (dist < bodyKeepOut) {
            // Smooth straight step back so giant bosses NEVER stand right on top of players or companions
            moveSpeed = spec.speed * 0.52 * freezeSpeedMult;
            nextX -= dirX * moveSpeed * dt;
            nextZ -= dirZ * moveSpeed * dt;
          } else {
            // Firmly planted facing target, unleashing ranged powers cleanly
            moveSpeed = 0;
          }
        } else {
          const strafeSign = (idx % 2 === 0 ? 1 : -1) * Math.sin(elapsed * 0.8 + idx);
          const strafeX = -dirZ * strafeSign;
          const strafeZ = dirX * strafeSign;
          if (dist > band.desiredDist) {
            moveSpeed = spec.speed * (p.isRaider ? 0.92 : 0.78) * freezeSpeedMult;
            nextX += (dirX + strafeX * 0.16) * moveSpeed * dt;
            nextZ += (dirZ + strafeZ * 0.16) * moveSpeed * dt;
          } else if (dist < band.minDist) {
            moveSpeed = spec.speed * 0.42 * freezeSpeedMult;
            nextX -= dirX * moveSpeed * dt;
            nextZ -= dirZ * moveSpeed * dt;
          } else {
            moveSpeed = spec.speed * 0.24 * freezeSpeedMult;
            nextX += strafeX * moveSpeed * dt;
            nextZ += strafeZ * moveSpeed * dt;
          }
        }

        // Wide pairwise separation for boss guardians so bosses and companions NEVER clip or pile together!
        if (p.isBossCaveGuardian) {
          for (const otherBoss of this.worldPals) {
            if (otherBoss === p || !otherBoss.isBossCaveGuardian || otherBoss.isDead || otherBoss.hp <= 0) continue;
            const bdx = p.pos.x - otherBoss.pos.x;
            const bdz = p.pos.z - otherBoss.pos.z;
            const bDist = Math.hypot(bdx, bdz);
            const minBossGap = 36.0;
            if (bDist > 0.01 && bDist < minBossGap) {
              const bPush = ((minBossGap - bDist) / minBossGap) * 18.0 * dt;
              nextX += (bdx / bDist) * bPush;
              nextZ += (bdz / bDist) * bPush;
            }
          }
          for (const c of this.companions) {
            if (c.isDead || c.hp <= 0) continue;
            const cdx = p.pos.x - c.pos.x;
            const cdz = p.pos.z - c.pos.z;
            const cDist = Math.hypot(cdx, cdz);
            const minCompGap = 16.0;
            if (cDist > 0.01 && cDist < minCompGap) {
              const cPush = ((minCompGap - cDist) / minCompGap) * 12.0 * dt;
              nextX += (cdx / cDist) * cPush;
              nextZ += (cdz / cDist) * cPush;
            }
          }
        }

        if ((p.ultimateCooldown ?? 0) > 0) {
          p.ultimateCooldown = Math.max(0, (p.ultimateCooldown ?? 0) - dt);
        }
        p.attackCooldown -= dt * freezeSpeedMult;
        const effectiveCastDist = p.isBossCaveGuardian
          ? Math.max(band.maxCastDist, 92)
          : isGiant
          ? Math.max(band.maxCastDist, 42)
          : band.maxCastDist;
        const facingEnough = !isGiant || Math.abs(yawDiff) < 0.95;
        if (p.attackCooldown <= 0 && dist < effectiveCastDist && facingEnough) {
          const isBossEligible = (p.isAlpha || p.isBossCaveGuardian || p.level >= 40) && !p.isStranger;
          if (isBossEligible && this.triggerBossUltimate(p, target)) {
            continue;
          }
          p.attackCooldown =
            p.speciesId === 'pyrohex' || p.speciesId === 'aetherjet'
              ? 1.35
              : isGiant
              ? 1.15
              : 1.55;
          if ((spec.activeSkills?.length ?? 0) > 0) {
            this.startPalSkill(p, target, false);
          } else {
            const dir = new THREE.Vector3(dx, 0.35, dz).normalize();
            this.spawnProjectile(
              p.pos.clone().add(new THREE.Vector3(0, isGiant ? 1.8 : 1.1, 0)),
              dir,
              21,
              p.attack,
              spec.element,
              false,
              10,
              false,
              p.level,
              sizeTier,
              { isAlpha: p.isAlpha }
            );
          }
        }
      } else {
        // Keep ALL foreign/wild Pals (including Alphas & roamers) strictly outside a placed Base Terminal ring
        // Only active raiders are allowed to enter during a raid.
        if (
          basePalboxPos &&
          !p.isRaider &&
          !p.isBossCaveGuardian &&
          !p.isIntroPal
        ) {
          const bdx = p.pos.x - basePalboxPos.x;
          const bdz = p.pos.z - basePalboxPos.z;
          const bDist = Math.hypot(bdx, bdz);
          if (bDist < BASE_TERRITORY_RADIUS + 2) {
            const awayX = bDist > 0.1 ? bdx / bDist : 1;
            const awayZ = bDist > 0.1 ? bdz / bDist : 0;
            const pushR = BASE_TERRITORY_RADIUS + 10;
            const nx = basePalboxPos.x + awayX * pushR;
            const nz = basePalboxPos.z + awayZ * pushR;
            const gy = Math.max(0.8, world.getGroundHeight(nx, nz));
            p.pos.x = nx;
            p.pos.z = nz;
            p.pos.y = gy;
            p.homePos.set(nx, gy, nz);
            p.wanderTarget.set(
              basePalboxPos.x + awayX * (BASE_TERRITORY_RADIUS + 24),
              gy,
              basePalboxPos.z + awayZ * (BASE_TERRITORY_RADIUS + 24)
            );
            p.wanderTimer = 4.0;
          }
        }
        p.wanderTimer -= stepDt;
        if (p.wanderTimer <= 0) {
          const rollIdle = Math.random();
          // Check nearby shoreline / pond bank for drinking or nearby fruit/berry/tree nodes for foraging/resting
          let pickedTarget = false;
          if (rollIdle < 0.28) {
            const waterAnchors = [
              { x: JADE_POND_X + 16, z: JADE_POND_Z + 12 },
              { x: FROST_LAKE_X + 26, z: FROST_LAKE_Z + 14 },
              { x: DESERT_OASIS_X + 22, z: DESERT_OASIS_Z + 16 },
            ];
            for (const wa of waterAnchors) {
              if (Math.hypot(p.pos.x - wa.x, p.pos.z - wa.z) < 42) {
                const wy = world.getGroundHeight(wa.x, wa.z);
                p.wanderTarget.set(wa.x, Math.max(0.8, wy), wa.z);
                p.idleActivity = 'drink';
                p.wanderTimer = 5.5 + Math.random() * 3.0;
                pickedTarget = true;
                break;
              }
            }
          }
          if (!pickedTarget && rollIdle < 0.62 && distToPlayer <= 65) {
            let foodOrTree: (typeof world.harvestNodes)[number] | null = null;
            for (let hi = 0; hi < world.harvestNodes.length; hi++) {
              const n = world.harvestNodes[hi];
              if (n.cooldown > 0 || !n.mesh.visible) continue;
              if (n.kind !== 'berries' && n.kind !== 'apples' && n.kind !== 'mushrooms' && n.kind !== 'wood') continue;
              const ndx = n.x - p.pos.x;
              const ndz = n.z - p.pos.z;
              if (Math.abs(ndx) > 22 || Math.abs(ndz) > 22) continue;
              if (ndx * ndx + ndz * ndz < 484) {
                foodOrTree = n;
                break;
              }
            }
            if (foodOrTree) {
              const a = Math.random() * Math.PI * 2;
              p.wanderTarget.set(foodOrTree.x + Math.cos(a) * 1.9, foodOrTree.y, foodOrTree.z + Math.sin(a) * 1.9);
              p.idleActivity = foodOrTree.kind === 'wood' ? 'rest' : 'eat';
              p.wanderTimer = 5.0 + Math.random() * 3.5;
              pickedTarget = true;
            }
          }
          if (!pickedTarget) {
            p.idleActivity = rollIdle > 0.84 ? 'rest' : 'roam';
            p.wanderTimer = p.idleActivity === 'rest' ? 4.5 + Math.random() * 3.5 : 3.0 + Math.random() * 3.5;
            const a = Math.random() * Math.PI * 2;
            const r = p.idleActivity === 'rest' ? 1.5 + Math.random() * 3 : 3 + Math.random() * 10;
            p.wanderTarget.set(p.homePos.x + Math.cos(a) * r, p.homePos.y, p.homePos.z + Math.sin(a) * r);
          }
        }
        const dx = p.wanderTarget.x - p.pos.x;
        const dz = p.wanderTarget.z - p.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.9) {
          moveSpeed = spec.speed * 0.36 * freezeSpeedMult;
          p.yaw = Math.atan2(dx, dz);
          nextX += (dx / d) * moveSpeed * stepDt;
          nextZ += (dz / d) * moveSpeed * stepDt;
        } else if ((p.idleActivity === 'drink' || p.idleActivity === 'eat') && (p.eatingTimer ?? 0) <= 0) {
          p.eatingTimer = 2.6;
        }
      }

      if (distToPlayer <= 42 || p.aiState === 'aggro' || p.aiState === 'flee' || p.aiState === 'retreat') {
        const resolvedWild = physics.resolveMovement(
          p.uid,
          p.pos.x,
          p.pos.y,
          p.pos.z,
          nextX,
          nextZ,
          p.isAlpha ? 1.4 : 0.65,
          world,
          baseBuilder,
          dynamicEntities,
          false,
          true
        );
        p.pos.x = resolvedWild.x;
        p.pos.z = resolvedWild.z;
        const gy = physics.getSurfaceHeight(p.pos.x, p.pos.y, p.pos.z, world, baseBuilder);
        p.pos.y = Math.abs(p.pos.z - 48000) < 520 ? gy : Math.max(-0.2, gy);
      } else {
        const safeFar = physics.resolveSolidBoxesOnly(
          p.pos.x,
          p.pos.y,
          p.pos.z,
          nextX,
          nextZ,
          p.isAlpha ? 1.4 : 0.65,
          baseBuilder,
          world,
          true
        );
        const gy = world.getGroundHeight(safeFar.x, safeFar.z);
        if (Math.abs(safeFar.z - 48000) < 520 || gy >= 0.4) {
          p.pos.x = safeFar.x;
          p.pos.z = safeFar.z;
          p.pos.y = gy;
        }
      }
      p.rig.root.position.copy(p.pos);
      p.rig.root.rotation.y = p.yaw;
      p.moodTimer = (p.moodTimer ?? 0) - stepDt;
      if (p.moodTimer <= 0) {
        const moods: NonNullable<ActiveWorldPal['mood']>[] = ['calm', 'fierce', 'playful', 'proud', 'sleepy'];
        p.mood = p.aiState === 'aggro'
          ? (Math.random() < 0.6 ? 'fierce' : Math.random() < 0.5 ? 'playful' : 'proud')
          : moods[Math.floor(Math.random() * moods.length)];
        p.moodTimer = 6 + Math.random() * 7;
      }
      if ((p.eatingTimer ?? 0) > 0) p.eatingTimer = Math.max(0, p.eatingTimer! - stepDt);
      const isSleepingWild = shouldSleepAtNight;
      const isCritWild = p.hp / Math.max(1, p.maxHp) <= 0.34;
      const wildExpr: PalExpression =
        (p.hurtTimer ?? 0) > 0
          ? 'hurt'
          : (p.eatingTimer ?? 0) > 0
          ? 'eating'
          : isSleepingWild
          ? 'sleeping'
          : p.aiState === 'flee'
          ? 'sad'
          : p.hunger < 30
          ? 'hungry'
          : isCritWild
          ? 'tired'
          : p.aiState === 'aggro' || p.mood === 'fierce'
          ? 'angry'
          : p.mood === 'proud'
          ? 'proud'
          : p.mood === 'playful'
          ? 'happy'
          : 'idle';
      animatePalRig(p.rig, moveSpeed, (p.activeSkillVfxTimer ?? 0) > 0.15, false, elapsed + p.homePos.x, {
        isCritical: isCritWild,
        isFleeing: p.aiState === 'flee',
        isSleeping: isSleepingWild,
        isEating: (p.eatingTimer ?? 0) > 0,
        activeSkillName: (p.activeSkillVfxTimer ?? 0) > 0 ? p.activeSkillVfxName : undefined,
        level: p.level,
        mood: p.mood ?? 'calm',
        expression: wildExpr,
      });
    }

    // 2. Update Single Active Companion obeying Tactical Command Wheel & 1v1 Wild Rule
    const totalComps = this.companions.length;
    const wildAggroActive = this.hasActiveWildAggro();
    for (let cIdx = 0; cIdx < totalComps; cIdx++) {
      const c = this.companions[cIdx];
      if (this.isCompanionMounted && c.linkedPalUid === this.mountedCompanionUid) continue;
      if (c.isDead || c.hp <= 0) {
        animatePalRig(c.rig, 0, false, false, elapsed, { isDead: true });
        continue;
      }

      if (c.skillCooldowns) {
        for (const k in c.skillCooldowns) {
          if (k.startsWith('__')) continue;
          if (c.skillCooldowns[k] > 0) c.skillCooldowns[k] = Math.max(0, c.skillCooldowns[k] - dt);
        }
      }
      if ((c.blinkCooldown ?? 0) > 0) c.blinkCooldown = Math.max(0, (c.blinkCooldown ?? 0) - dt);
      if ((c.shockCooldown ?? 0) > 0) c.shockCooldown = Math.max(0, (c.shockCooldown ?? 0) - dt);
      const isBossCompTick = Boolean(
        c.isCapturedBoss || c.isAlpha || c.bossTier || c.speciesId === 'pyrohex' || c.speciesId === 'aetherjet' || c.speciesId === 'grizzbolt'
      );
      if ((c.bossSpecialCooldown ?? 0) > 0) {
        c.bossSpecialCooldown = Math.max(0, (c.bossSpecialCooldown ?? 0) - dt);
      }
      if (c.shockTimer && c.shockTimer > 0) {
        c.shockTimer -= dt;
        // 3-second continuous electrocution visibly drains companion's battery/energy!
        const batDrain = Math.max(22, c.maxEnergy * 0.3);
        c.energy = Math.max(0, c.energy - batDrain * dt);
        c.shockBatteryTick = (c.shockBatteryTick ?? 0) - dt;
        if (c.shockBatteryTick <= 0) {
          c.shockBatteryTick = 0.65;
          const batPct = Math.max(0, Math.round((c.energy / Math.max(1, c.maxEnergy)) * 100));
          this.spawnBurst(_tmpVec.set(c.pos.x, c.pos.y + 1.1, c.pos.z), '#facc15', 9);
          this.spawnBurst(_tmpVec.set(c.pos.x, c.pos.y + 1.35, c.pos.z), '#38bdf8', 6);
          this.addDamagePopup(
            c.pos,
            batPct <= 25 ? `🪫 LOW BATTERY ${batPct}%` : `⚡ BATTERY ${batPct}%`,
            batPct <= 25 ? '#ef4444' : '#facc15',
            1.02,
            'ELECTROCUTED'
          );
        }
        animatePalRig(c.rig, 0, false, false, elapsed * 2.5 + cIdx * 0.7, { isStunned: true });
        continue;
      }
      if (!c.pendingSkill && !(c.flurryTimer && c.flurryTimer > 0) && !(c.rollingTimer && c.rollingTimer > 0)) {
        c.stamina = Math.min(c.maxStamina, c.stamina + (isBossCompTick ? 32 : 20) * dt);
        const eRegen = c.bossTier === 'god' ? 68 : c.bossTier === 'guardian' ? 56 : isBossCompTick ? 46 : 26;
        c.energy = Math.min(c.maxEnergy, c.energy + eRegen * dt);
      }

      if (c.dizzyTimer && c.dizzyTimer > 0) {
        c.dizzyTimer -= dt;
        animatePalRig(c.rig, 0, false, false, elapsed + cIdx * 0.7, { isDizzy: true });
        continue;
      }

      if ((c.hurtTimer ?? 0) > 0) c.hurtTimer = Math.max(0, c.hurtTimer! - dt);
      if ((c.activeSkillVfxTimer ?? 0) > 0) c.activeSkillVfxTimer = Math.max(0, c.activeSkillVfxTimer! - dt);

      if (c.pendingSkill) {
        c.pendingSkill.chargeTimer -= dt;
        c.rig.root.position.copy(c.pos);
        c.rig.root.rotation.y = c.yaw;
        animatePalRig(c.rig, 0, true, false, elapsed + cIdx * 0.7, {
          expression: 'charging',
          isChargingSkill: true,
          activeSkillName: c.pendingSkill.skillName,
          level: c.level,
        });
        if (c.pendingSkill.chargeTimer <= 0) {
          this.resolvePalPendingSkill(c, c.pendingSkill.targetPos, true, playerPos, playerYaw, callbacks);
        }
        continue;
      }

      if (c.flurryTimer && c.flurryTimer > 0) {
        c.flurryTimer -= dt;
        const rvx = c.rollDirX ?? Math.sin(c.yaw);
        const rvz = c.rollDirZ ?? Math.cos(c.yaw);
        const fSpd = 11.5;
        const fRes = physics.resolveMovement(
          c.uid,
          c.pos.x,
          c.pos.y,
          c.pos.z,
          c.pos.x + rvx * fSpd * dt,
          c.pos.z + rvz * fSpd * dt,
          0.62,
          world,
          baseBuilder,
          dynamicEntities,
          false,
          true
        );
        c.pos.x = fRes.x;
        c.pos.z = fRes.z;
        const cfGy = physics.getSurfaceHeight(c.pos.x, c.pos.y, c.pos.z, world, baseBuilder);
        c.pos.y = Math.abs(c.pos.z - 48000) < 520 ? cfGy : Math.max(-0.2, cfGy);
        c.yaw = Math.atan2(rvx, rvz);
        c.rig.root.position.copy(c.pos);
        c.rig.root.rotation.y = c.yaw;
        animatePalRig(c.rig, fSpd, true, false, elapsed * 1.8, { expression: 'angry' });

        const atkTier = getPalSizeTier(c.speciesId, c.isAlpha, c.level);
        if ((c.flurryHitsDone ?? 0) < 2) {
          for (const wp of this.worldPals) {
            if (wp.isDead || wp.hp <= 0 || wp.hiddenForCapture) continue;
            if (wp.pos.distanceTo(c.pos) < (wp.isAlpha ? 2.2 : 1.5)) {
              c.flurryHitsDone = (c.flurryHitsDone ?? 0) + 1;
              if (c.speciesId === 'eikthyrdeer') {
                wp.vel.y = Math.max(wp.vel.y, 7.5);
                this.spawnBurst(wp.pos.clone().add(new THREE.Vector3(0, 1.1, 0)), '#22d3ee', 10);
                this.addDamagePopup(wp.pos, 'UPPERCUT!', '#22d3ee', 1.15);
              }
              this.damageWildPal(wp, Math.round(c.attack * 0.72), 'Neutral', true, 16, false, c.level, atkTier, c.pos);
              break;
            }
          }
        }
        continue;
      }

      if (c.rollingTimer && c.rollingTimer > 0) {
        c.rollingTimer -= dt;
        c.rollAngle = (c.rollAngle ?? 0) + dt * 14;
        const rvx = c.rollDirX ?? Math.sin(c.yaw);
        const rvz = c.rollDirZ ?? Math.cos(c.yaw);
        const rSpd = 12.0;
        const rRes = physics.resolveMovement(
          c.uid,
          c.pos.x,
          c.pos.y,
          c.pos.z,
          c.pos.x + rvx * rSpd * dt,
          c.pos.z + rvz * rSpd * dt,
          0.62,
          world,
          baseBuilder,
          dynamicEntities,
          false,
          true
        );
        c.pos.x = rRes.x;
        c.pos.z = rRes.z;
        const crGy = physics.getSurfaceHeight(c.pos.x, c.pos.y, c.pos.z, world, baseBuilder);
        c.pos.y = Math.abs(c.pos.z - 48000) < 520 ? crGy : Math.max(-0.2, crGy);
        c.yaw = Math.atan2(rvx, rvz);
        c.rig.root.position.copy(c.pos);
        c.rig.root.rotation.y = c.yaw;
        animatePalRig(c.rig, rSpd, true, false, elapsed, { isRolling: true, rollAngle: c.rollAngle });

        const atkTier = getPalSizeTier(c.speciesId, c.isAlpha, c.level);
        for (const wp of this.worldPals) {
          if (wp.isDead || wp.hp <= 0 || wp.hiddenForCapture) continue;
          if (wp.pos.distanceTo(c.pos) < (wp.isAlpha ? 2.1 : 1.35)) {
            this.damageWildPal(wp, Math.round(c.attack * 1.1), 'Neutral', true, 18, false, c.level, atkTier, c.pos);
            c.rollingTimer = 0;
            break;
          }
        }
        if (c.rollingTimer <= 0) {
          c.dizzyTimer = 2.5;
          this.addDamagePopup(c.pos, 'Dizzy!', '#facc15', 0.9);
        }
        continue;
      }

      const spec = PAL_SPECIES[c.speciesId];
      let targetEnemy: ActiveWorldPal | null = null;

      const inCompCave = Math.abs(playerPos.z - 48000) < 520;
      if (this.commandMode !== 'passive') {
        if (this.commandMode === 'focus' && this.focusedTargetUid) {
          const ft = this.worldPals.find((w) => w.uid === this.focusedTargetUid && !w.isDead && w.hp > 0);
          if (ft && ft.pos.distanceTo(playerPos) < (inCompCave ? 150 : 52)) targetEnemy = ft;
        }
        if (!targetEnemy && this.commandMode === 'aggressive') {
          let bestDist = inCompCave ? 140 : 44;
          for (const wp of this.worldPals) {
            if (wp.isDead || wp.hp <= 0 || wp.hiddenForCapture || !wp.rig.root.visible) continue;
            const d = wp.pos.distanceTo(c.pos);
            if ((wp.aiState === 'aggro' || wp.isStranger || wp.isRaider || wp.isBossCaveGuardian) && d < bestDist + 8) {
              bestDist = d;
              targetEnemy = wp;
            }
          }
        }
      }

      c.hunger = Math.max(0, c.hunger - dt * (targetEnemy ? 0.38 : 0.1));
      if (c.hunger < 38) {
        const compFeedBox = baseBuilder.getStationsByKind('feed_box')[0];
        if (compFeedBox && Math.hypot(c.pos.x - compFeedBox.x, c.pos.z - compFeedBox.z) < 9.5) {
          const foodKey: keyof Inventory | null =
            inventory.cookedFood > 0
              ? 'cookedFood'
              : inventory.apples > 0
              ? 'apples'
              : inventory.berries > 0
              ? 'berries'
              : null;
          if (foodKey) {
            inventory[foodKey] -= 1;
            c.hunger = 100;
            c.hp = Math.min(c.maxHp, c.hp + Math.round(c.maxHp * 0.15));
            c.eatingTimer = 1.6;
            this.addDamagePopup(c.pos, 'Ate Food!', '#facc15', 0.9);
          }
        }
      }
      if (c.linkedPalUid) {
        callbacks.onCompanionUpdated?.(c.linkedPalUid, Math.round(c.hp), Math.round(c.hunger));
      }

      let moveSpeed = 0;
      let isCompHelping = false;
      let nextCX = c.pos.x;
      let nextCZ = c.pos.z;
      const distToPlayer = c.pos.distanceTo(playerPos);

      // Compute camera-relative horizontal basis so companions ALWAYS flank the LEFT / RIGHT sides
      // (slightly ahead/abreast of the player) and NEVER line up between the camera and the player!
      let camFwdX = playerPos.x - camera.position.x;
      let camFwdZ = playerPos.z - camera.position.z;
      const camToPlayerLen = Math.hypot(camFwdX, camFwdZ) || 1;
      camFwdX /= camToPlayerLen;
      camFwdZ /= camToPlayerLen;
      const camRightX = -camFwdZ;
      const camRightZ = camFwdX;

      let sideDist = 0;
      let fwdDist = 0.55;
      if (totalComps === 1) {
        sideDist = 3.8;
        fwdDist = 0.65;
      } else {
        // Alternate wide Left / Right tactical wings so squad beasts never crowd each other
        const sideSign = cIdx % 2 === 0 ? -1 : 1;
        const tier = Math.floor(cIdx / 2);
        sideDist = sideSign * (3.85 + tier * 2.8);
        fwdDist = 0.85 - tier * 1.1;
      }
      const followOffsetX = camRightX * sideDist + camFwdX * fwdDist;
      const followOffsetZ = camRightZ * sideDist + camFwdZ * fwdDist;
      const compTetherDist = inCompCave ? 110 : 44;

      if (distToPlayer > compTetherDist) {
        const safeTp = physics.resolveSolidBoxesOnly(
          playerPos.x,
          playerPos.y,
          playerPos.z,
          playerPos.x + followOffsetX,
          playerPos.z + followOffsetZ,
          0.62,
          baseBuilder,
          world,
          true
        );
        nextCX = safeTp.x;
        nextCZ = safeTp.z;
        c.pos.set(nextCX, playerPos.y, nextCZ);
      } else if (targetEnemy && distToPlayer < compTetherDist) {
        const dx = targetEnemy.pos.x - c.pos.x;
        const dz = targetEnemy.pos.z - c.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        const desiredCYaw = Math.atan2(dx, dz);
        const cYawDiff = Math.atan2(Math.sin(desiredCYaw - c.yaw), Math.cos(desiredCYaw - c.yaw));
        c.yaw += THREE.MathUtils.clamp(cYawDiff, -7.5 * dt, 7.5 * dt);
        const starveSpeedMult = c.hunger <= 0 ? 0.5 : 1.0;

        const band = this.getSkillCombatBand(c);
        const dirX = dx / d;
        const dirZ = dz / d;
        const isGiantComp = Boolean(
          c.isAlpha || getPalSizeTier(c.speciesId, c.isAlpha, c.level) >= 3
        );
        if (isGiantComp) {
          const standDist = inCompCave ? Math.max(band.desiredDist, 32.0) : Math.min(band.desiredDist, 18.0);
          const backDist = inCompCave ? 18.0 : 9.0;
          if (d > standDist) {
            moveSpeed = spec.speed * 0.94 * starveSpeedMult;
            nextCX += dirX * moveSpeed * dt;
            nextCZ += dirZ * moveSpeed * dt;
          } else if (d < backDist) {
            moveSpeed = spec.speed * 0.58 * starveSpeedMult;
            nextCX -= dirX * moveSpeed * dt;
            nextCZ -= dirZ * moveSpeed * dt;
          } else {
            moveSpeed = 0;
          }
        } else {
          const strafeSign = (cIdx % 2 === 0 ? 1 : -1) * Math.cos(elapsed * 0.9 + cIdx * 1.3);
          const strafeX = -dirZ * strafeSign;
          const strafeZ = dirX * strafeSign;
          const desiredCompDist = inCompCave ? Math.max(band.desiredDist, 28.0) : band.desiredDist;
          const minCompDist = inCompCave ? Math.max(band.minDist, 19.0) : band.minDist;
          if (d > desiredCompDist) {
            moveSpeed = spec.speed * 0.95 * starveSpeedMult;
            nextCX += (dirX + strafeX * 0.16) * moveSpeed * dt;
            nextCZ += (dirZ + strafeZ * 0.16) * moveSpeed * dt;
          } else if (d < minCompDist) {
            moveSpeed = spec.speed * 0.52 * starveSpeedMult;
            nextCX += (-dirX + strafeX * 0.25) * moveSpeed * dt;
            nextCZ += (-dirZ + strafeZ * 0.25) * moveSpeed * dt;
          } else {
            moveSpeed = spec.speed * 0.24 * starveSpeedMult;
            nextCX += strafeX * moveSpeed * dt;
            nextCZ += strafeZ * moveSpeed * dt;
          }
        }

        // Wide pairwise separation so squad beasts spread across the field & NEVER clip into bosses or each other!
        for (let oi = 0; oi < this.companions.length; oi++) {
          if (oi === cIdx) continue;
          const other = this.companions[oi];
          if (other.isDead || other.hp <= 0) continue;
          const sdx = c.pos.x - other.pos.x;
          const sdz = c.pos.z - other.pos.z;
          const sDist = Math.hypot(sdx, sdz);
          const minGap = inCompCave ? 13.5 : 9.5;
          if (sDist > 0.01 && sDist < minGap) {
            const push = ((minGap - sDist) / minGap) * 14.0 * dt;
            nextCX += (sdx / sDist) * push;
            nextCZ += (sdz / sDist) * push;
          }
        }
        // Also gently push companions clear of any boss guardian body so zero overlap ever happens
        for (const wp of this.worldPals) {
          if (!wp.isBossCaveGuardian || wp.isDead || wp.hp <= 0) continue;
          const bdx = c.pos.x - wp.pos.x;
          const bdz = c.pos.z - wp.pos.z;
          const bDist = Math.hypot(bdx, bdz);
          const minBossClear = 18.0;
          if (bDist > 0.01 && bDist < minBossClear) {
            const bPush = ((minBossClear - bDist) / minBossClear) * 16.0 * dt;
            nextCX += (bdx / bDist) * bPush;
            nextCZ += (bdz / bDist) * bPush;
          }
        }

        c.attackCooldown -= dt;
        const compCastDist = inCompCave ? Math.max(band.maxCastDist, 88) : band.maxCastDist;
        if (c.attackCooldown <= 0 && d < compCastDist) {
          if (this.triggerCompanionBossSpecial(c, targetEnemy.pos)) {
            continue;
          }
          c.attackCooldown =
            c.bossTier === 'god'
              ? 0.68
              : c.bossTier === 'guardian'
              ? 0.74
              : spec.isMultiPower
              ? 0.78
              : 0.98;
          if ((spec.activeSkills?.length ?? 0) > 0) {
            this.startPalSkill(c, targetEnemy.pos, true);
          } else {
            const dmgScale = c.hunger <= 0 ? 0.5 : 1.0;
            const baseOrigin = c.pos.clone().add(new THREE.Vector3(0, 1.1, 0));
            const dir = new THREE.Vector3(dx, 0.25, dz).normalize();
            const projDmg = Math.max(4, Math.round(c.attack * dmgScale));
            const atkTier = getPalSizeTier(c.speciesId, c.isAlpha, c.level);
            this.spawnProjectile(
              baseOrigin,
              dir,
              26,
              projDmg,
              spec.element,
              true,
              10,
              false,
              c.level,
              atkTier
            );
            soundFX.playAttack(true);
          }
        }
      } else {
        // Out of combat: assist Workbench Crafting OR hammering blueprints OR breaking resource nodes
        const isCompBenchWorker = Boolean(
          this.workbenchCraftWorkerUid &&
            c.linkedPalUid === this.workbenchCraftWorkerUid &&
            this.workbenchCraftPos
        );
        const nearbyBp =
          !isCompBenchWorker && this.commandMode !== 'passive' && distToPlayer <= 20
            ? baseBuilder.getIncompleteBlueprintsNear(playerPos.x, playerPos.z, 14)[0] ?? null
            : null;
        const assistNode =
          !isCompBenchWorker && !nearbyBp && this.commandMode !== 'passive' && distToPlayer <= 20
            ? this.findBestHarvestNode(
                playerPos.x,
                playerPos.z,
                12.5,
                world,
                c.speciesId,
                this.lastPlayerTargetNodeTimer > 0 ? this.lastPlayerTargetNodeId : null
              )
            : null;

        if (isCompBenchWorker && this.workbenchCraftPos) {
          const dx = this.workbenchCraftPos.x - c.pos.x;
          const dz = this.workbenchCraftPos.z - c.pos.z;
          const d = Math.hypot(dx, dz) || 1;
          c.yaw = Math.atan2(dx, dz);
          if (d > 1.85) {
            moveSpeed = spec.speed * 0.92;
            nextCX += (dx / d) * moveSpeed * dt;
            nextCZ += (dz / d) * moveSpeed * dt;
          } else {
            isCompHelping = true;
          }
        } else if (assistNode) {
          const dx = assistNode.x - c.pos.x;
          const dz = assistNode.z - c.pos.z;
          const d = Math.hypot(dx, dz) || 1;
          c.yaw = Math.atan2(dx, dz);
          if (d > 2.45) {
            moveSpeed = spec.speed * 0.92;
            nextCX += (dx / d) * moveSpeed * dt;
            nextCZ += (dz / d) * moveSpeed * dt;
          } else {
            isCompHelping = true;
            c.attackCooldown -= dt;
            if (c.attackCooldown <= 0) {
              c.attackCooldown = 1.15;
              this.strikeHarvestNode(c, assistNode, world, (kind, amount, brokenNode) => {
                inventory[kind] += amount;
                callbacks.onCompanionHarvest?.(kind, amount, brokenNode.name);
                this.addDamagePopup(
                  new THREE.Vector3(brokenNode.x, brokenNode.y + 1.5, brokenNode.z),
                  `+${amount} ${kind === 'aetherShard' ? 'Crystal Shard' : kind}!`,
                  '#34d399',
                  1.05,
                  `${spec.name} Helped!`
                );
              });
            }
          }
        } else {
          const followX = playerPos.x + followOffsetX;
          const followZ = playerPos.z + followOffsetZ;
          const dx = followX - c.pos.x;
          const dz = followZ - c.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.65) {
            // Smooth springy follow speed so companions glide cleanly beside you without jitter
            const targetSpd = THREE.MathUtils.clamp(d * 4.4, 3.2, Math.max(14.5, spec.speed * 1.65));
            moveSpeed = targetSpd;
            if (d > 1.0) {
              c.yaw = Math.atan2(dx, dz);
            }
            const step = Math.min(d, moveSpeed * dt);
            nextCX += (dx / d) * step;
            nextCZ += (dz / d) * step;
          }
        }
      }

      // Active camera-corridor avoidance: if a companion wanders between the camera and player,
      // gently steer it sideways out of the line of sight so the player is NEVER hidden!
      if (!isCompHelping) {
        const relX = nextCX - camera.position.x;
        const relZ = nextCZ - camera.position.z;
        const projAlong = relX * camFwdX + relZ * camFwdZ;
        if (projAlong > -0.4 && projAlong < camToPlayerLen + 0.55) {
          const perp = relX * camRightX + relZ * camRightZ;
          const minClear = 2.25;
          if (Math.abs(perp) < minClear) {
            const prefSign = Math.abs(perp) > 0.08 ? (perp >= 0 ? 1 : -1) : cIdx % 2 === 0 ? -1 : 1;
            const pushOut = (minClear - Math.abs(perp)) * Math.min(1, dt * 8.5);
            nextCX += camRightX * prefSign * pushOut;
            nextCZ += camRightZ * prefSign * pushOut;
          }
        }
      }

      const resolvedComp = physics.resolveMovement(
        c.uid,
        c.pos.x,
        c.pos.y,
        c.pos.z,
        nextCX,
        nextCZ,
        0.62,
        world,
        baseBuilder,
        dynamicEntities,
        false,
        true
      );
      c.pos.x = resolvedComp.x;
      c.pos.z = resolvedComp.z;

      const gy = physics.getSurfaceHeight(c.pos.x, c.pos.y, c.pos.z, world, baseBuilder);
      c.pos.y = inCompCave ? gy : Math.max(-0.2, gy);
      c.rig.root.position.copy(c.pos);
      c.rig.root.rotation.y = c.yaw;
      // If a companion somehow brushes directly across the camera lens between camera & player, hide temporarily
      const lensDistSq =
        (c.pos.x - camera.position.x) * (c.pos.x - camera.position.x) +
        (c.pos.z - camera.position.z) * (c.pos.z - camera.position.z);
      const lensRelX = c.pos.x - camera.position.x;
      const lensRelZ = c.pos.z - camera.position.z;
      const lensProj = lensRelX * camFwdX + lensRelZ * camFwdZ;
      const lensPerp = Math.abs(lensRelX * camRightX + lensRelZ * camRightZ);
      const blockingLens =
        lensProj > -0.3 && lensProj < camToPlayerLen - 0.15 && lensPerp < 1.35 && lensDistSq < 18;
      if (c.rig.root.visible === blockingLens) {
        c.rig.root.visible = !blockingLens;
      }
      c.moodTimer = (c.moodTimer ?? 0) - dt;
      if (c.moodTimer <= 0) {
        const moods: NonNullable<ActiveWorldPal['mood']>[] = ['calm', 'fierce', 'playful', 'proud'];
        c.mood = c.aiState === 'aggro'
          ? (Math.random() < 0.55 ? 'fierce' : 'playful')
          : moods[Math.floor(Math.random() * moods.length)];
        c.moodTimer = 5 + Math.random() * 6;
      }
      if ((c.eatingTimer ?? 0) > 0) c.eatingTimer = Math.max(0, c.eatingTimer! - dt);
      const compCrit = c.hp / Math.max(1, c.maxHp) <= 0.34;
      const compAttack = c.attackCooldown > 1.1 && !isCompHelping;
      const compExpr: PalExpression =
        (c.hurtTimer ?? 0) > 0
          ? 'hurt'
          : (c.eatingTimer ?? 0) > 0
          ? 'eating'
          : c.hunger < 28
          ? 'hungry'
          : compCrit || c.stamina < c.maxStamina * 0.25
          ? 'tired'
          : compAttack || c.mood === 'fierce'
          ? 'angry'
          : c.mood === 'proud'
          ? 'proud'
          : isCompHelping || c.mood === 'playful'
          ? 'happy'
          : 'idle';
      animatePalRig(c.rig, moveSpeed, compAttack, isCompHelping, elapsed + cIdx * 0.7, {
        isCritical: compCrit,
        isCrafting: Boolean(
          this.workbenchCraftWorkerUid &&
            c.linkedPalUid === this.workbenchCraftWorkerUid &&
            this.workbenchCraftPos &&
            Math.hypot(c.pos.x - this.workbenchCraftPos.x, c.pos.z - this.workbenchCraftPos.z) <= 2.1
        ),
        isEating: (c.eatingTimer ?? 0) > 0,
        activeSkillName: (c.activeSkillVfxTimer ?? 0) > 0 ? c.activeSkillVfxName : undefined,
        level: c.level,
        mood: c.mood ?? 'playful',
        expression: compExpr,
      });
    }

    // 3. Base Workers & Crossbow Turrets Defense (cached station lists avoid 12 array filters/frame)
    if (
      elapsed - this.stationCacheAt >= 0.45 ||
      baseBuilder.structures.length !== this.stationCacheStructLen
    ) {
      this.stationCacheAt = elapsed;
      this.stationCacheStructLen = baseBuilder.structures.length;
      const feedBoxes = baseBuilder.getStationsByKind('feed_box');
      this.cachedStations = {
        farms: baseBuilder.getStationsByKind('berry_farm'),
        quarries: baseBuilder.getStationsByKind('quarry'),
        loggers: baseBuilder.getStationsByKind('logging_site'),
        crushers: baseBuilder.getStationsByKind('crusher'),
        furnaces: baseBuilder.getStationsByKind('furnace'),
        workbenches: baseBuilder.getStationsByKind('workbench'),
        turrets: baseBuilder.getStationsByKind('turret'),
        feedBoxes,
        chests: baseBuilder.getStationsByKind('chest'),
        beds: [
          ...baseBuilder.getStationsByKind('pal_shell_bed'),
          ...baseBuilder.getStationsByKind('pal_bed'),
          ...baseBuilder.getStationsByKind('wooden_bed'),
          ...baseBuilder.getStationsByKind('luxury_bed'),
        ],
        hasSaunaOrFeed: baseBuilder.getStationsByKind('sauna').length > 0 || feedBoxes.length > 0,
      };
    }
    const {
      farms,
      quarries,
      loggers,
      crushers,
      furnaces,
      workbenches,
      turrets,
      feedBoxes,
      chests,
      beds,
      hasSaunaOrFeed,
    } = this.cachedStations;
    const workRateMult = hasSaunaOrFeed ? 1.4 : 1.0;

    // Crossbow Turrets fire at nearby aggroed / raider enemies
    for (const t of turrets) {
      const cd = (this.turretCooldowns.get(t.id) ?? 0) - dt;
      if (cd <= 0) {
        const enemy = this.worldPals.find(
          (w) => !w.isDead && w.hp > 0 && w.aiState === 'aggro' && Math.hypot(w.pos.x - t.x, w.pos.z - t.z) < 26
        );
        if (enemy) {
          const dir = new THREE.Vector3(enemy.pos.x - t.x, enemy.pos.y + 0.8 - (t.y + 1.3), enemy.pos.z - t.z).normalize();
          this.spawnProjectile(new THREE.Vector3(t.x, t.y + 1.3, t.z), dir, 32, 22, 'Physical', true, 10, true);
          this.turretCooldowns.set(t.id, 1.35);
        } else {
          this.turretCooldowns.set(t.id, 0.4);
        }
      } else {
        this.turretCooldowns.set(t.id, cd);
      }
    }

    // Hoist base-wide lookups once per frame instead of repeating per worker (7x-10x faster with full base)
    const sharedHomePos = this.workers[0]?.homePos;
    const sharedNearbyRaider = sharedHomePos
      ? this.worldPals.find((r) => {
          if (r.isDead || r.hp <= 0 || r.hiddenForCapture || r.isBossCaveGuardian || r.isIntroPal || r.isSkyFlyer) {
            return false;
          }
          const distFromHome = Math.hypot(r.pos.x - sharedHomePos.x, r.pos.z - sharedHomePos.z);
          return (
            (r.isRaider && distFromHome < 95) ||
            (r.aiState === 'aggro' && distFromHome < 44) ||
            (r.isStranger && distFromHome < 38) ||
            distFromHome < 24
          );
        })
      : undefined;
    const sharedBaseBlueprints = sharedHomePos
      ? baseBuilder.getIncompleteBlueprintsNear(sharedHomePos.x, sharedHomePos.z, 38)
      : [];

    this.workers.forEach((w, wIdx) => {
      const spec = PAL_SPECIES[w.speciesId];
      if ((w.hurtTimer ?? 0) > 0) w.hurtTimer = Math.max(0, w.hurtTimer! - dt);
      if ((w.activeSkillVfxTimer ?? 0) > 0) w.activeSkillVfxTimer = Math.max(0, w.activeSkillVfxTimer! - dt);
      if ((w.eatingTimer ?? 0) > 0) w.eatingTimer = Math.max(0, w.eatingTimer! - dt);

      if (w.pendingSkill) {
        w.pendingSkill.chargeTimer -= dt;
        w.rig.root.position.copy(w.pos);
        w.rig.root.rotation.y = w.yaw;
        animatePalRig(w.rig, 0, true, false, elapsed, {
          expression: 'charging',
          isChargingSkill: true,
          activeSkillName: w.pendingSkill.skillName,
          level: w.level,
        });
        if (w.pendingSkill.chargeTimer <= 0) {
          this.resolvePalPendingSkill(w, w.pendingSkill.targetPos, true, playerPos, playerYaw, callbacks);
        }
        return;
      }
      let nextWX = w.pos.x;
      let nextWZ = w.pos.z;

      // 0. Assigned Breeding Farm Parents: walk into the 3x Breeding Farm, go to their own straw nest, and sit down!
      if (
        this.breedingFarmPos &&
        w.linkedPalUid &&
        (w.linkedPalUid === this.breedingParentAUid || w.linkedPalUid === this.breedingParentBUid)
      ) {
        const isA = w.linkedPalUid === this.breedingParentAUid;
        const spotX = this.breedingFarmPos.x + (isA ? -3.4 : 3.4);
        const spotZ = this.breedingFarmPos.z - 0.4;
        const bdx = spotX - w.pos.x;
        const bdz = spotZ - w.pos.z;
        const bDist = Math.hypot(bdx, bdz);
        if (bDist > 0.65) {
          const walkSpd = Math.max(3.8, spec.speed * 0.65);
          const step = Math.min(bDist, walkSpd * dt);
          w.pos.x += (bdx / bDist) * step;
          w.pos.z += (bdz / bDist) * step;
          w.pos.y = world.getGroundHeight(w.pos.x, w.pos.z);
          w.yaw = Math.atan2(bdx, bdz);
          w.workStatus = 'Walking to Breeding Nest';
          w.rig.root.position.copy(w.pos);
          w.rig.root.rotation.y = w.yaw;
          animatePalRig(w.rig, walkSpd, false, false, elapsed + wIdx * 0.6, { expression: 'happy', level: w.level });
        } else {
          w.pos.x = spotX;
          w.pos.z = spotZ;
          const groundY = Math.max(this.breedingFarmPos.y + 0.25, world.getGroundHeight(spotX, spotZ));
          // Seated pose lowered gently into the straw nest facing partner across the nest!
          w.pos.y = groundY - 0.22;
          w.yaw = isA ? Math.PI * 0.5 : -Math.PI * 0.5;
          w.workStatus = 'Breeding (Seated)';
          w.rig.root.position.copy(w.pos);
          w.rig.root.rotation.y = w.yaw;
          animatePalRig(w.rig, 0, false, false, elapsed * 0.55 + wIdx, { expression: 'happy', isSleeping: true, level: w.level });
          if (Math.random() < dt * 0.35) {
            this.spawnBurst(new THREE.Vector3(w.pos.x, groundY + 1.4, w.pos.z), '#f472b6', 3);
          }
        }
        return;
      }

      // 1. ALL base Pals wake up immediately and defend camp if Raiders, Strangers, or aggro hostiles threaten the base!
      const nearbyRaider = sharedNearbyRaider;
      if (nearbyRaider) {
        w.workStatus = 'Defending';
        const dx = nearbyRaider.pos.x - w.pos.x;
        const dz = nearbyRaider.pos.z - w.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        w.yaw = Math.atan2(dx, dz);
        const band = this.getSkillCombatBand(w);
        const dirX = dx / d;
        const dirZ = dz / d;
        const strafeSign = wIdx % 2 === 0 ? 1 : -1;
        let spd = 0;
        if (d > band.desiredDist) {
          spd = spec.speed * 0.85;
          nextWX += dirX * spd * dt;
          nextWZ += dirZ * spd * dt;
        } else if (d < band.minDist) {
          spd = spec.speed * 0.62;
          nextWX += (-dirX * 0.78 - dirZ * strafeSign * 0.5) * spd * dt;
          nextWZ += (-dirZ * 0.78 + dirX * strafeSign * 0.5) * spd * dt;
        }
        if (w.skillCooldowns) {
          for (const k of Object.keys(w.skillCooldowns)) {
            if (w.skillCooldowns[k] > 0) w.skillCooldowns[k] = Math.max(0, w.skillCooldowns[k] - dt);
          }
        }
        w.attackCooldown -= dt;
        if (w.attackCooldown <= 0 && d < band.maxCastDist) {
          w.attackCooldown = 1.55;
          if ((spec.activeSkills?.length ?? 0) > 0) {
            this.startPalSkill(w, nearbyRaider.pos, true);
          } else {
            this.spawnProjectile(
              w.pos.clone().add(new THREE.Vector3(0, 1.1, 0)),
              new THREE.Vector3(dx, 0.25, dz).normalize(),
              24,
              w.attack,
              spec.element,
              true
            );
          }
        }
        const resDef = physics.resolveMovement(
          w.uid,
          w.pos.x,
          w.pos.y,
          w.pos.z,
          nextWX,
          nextWZ,
          0.62,
          world,
          baseBuilder,
          dynamicEntities,
          false,
          true
        );
        w.pos.x = resDef.x;
        w.pos.z = resDef.z;
        const gy = physics.getSurfaceHeight(w.pos.x, w.pos.y, w.pos.z, world, baseBuilder);
        w.pos.y = Math.max(0.2, gy);
        w.rig.root.position.copy(w.pos);
        w.rig.root.rotation.y = w.yaw;
        animatePalRig(w.rig, spd, w.attackCooldown > 1.2, false, elapsed);
        return;
      }

      w.hunger = Math.max(0, w.hunger - dt * 0.15);
      let moveSpeed = 0;
      let isWorking = false;
      let isCraftingBench = false;
      let isSleeping = false;

      const customOrder = w.linkedPalUid ? this.baseWorkerOrders.get(w.linkedPalUid) : undefined;
      const canFarmerForage = (spec.workSuitability.farming ?? 0) > 0 && farms.length > 0;
      const isAssignedCraftBench =
        (customOrder === 'workbench' ||
          (Boolean(this.workbenchCraftWorkerUid) && w.linkedPalUid === this.workbenchCraftWorkerUid)) &&
        Boolean(this.workbenchCraftPos ?? workbenches[0]);
      const baseBlueprints = sharedBaseBlueprints;

      const canCookHelp =
        Boolean(this.cookAssistPos) &&
        (customOrder === 'cook' ||
          spec.element === 'Fire' ||
          spec.secondaryElement === 'Fire' ||
          (spec.workSuitability.kindling ?? 0) > 0);

      const distToPlayer = Math.hypot(playerPos.x - w.pos.x, playerPos.z - w.pos.z);

      // 2. ALL base Pals sleep inside their Pal Sleeping Shells (or beds) at night / Rest command
      let inShellPod = false;
      let shellPodOverrideY: number | null = null;
      const wantsBedSleep = isNight || customOrder === 'rest';
      const activeShellBedId = w.shellBedId;
      const activeShellBed = activeShellBedId
        ? beds.find((b) => b.id === activeShellBedId && b.pieceId === 'pal_shell_bed') ?? null
        : null;

      // If waking up from a shell pod: open the glass FIRST, then step out onto the front pad!
      if (!wantsBedSleep && w.shellSleepPhase && w.shellSleepPhase !== 'approach') {
        if (!activeShellBed) {
          w.shellSleepPhase = undefined;
          w.shellBedId = undefined;
        } else {
          w.shellSleepPhase = 'exiting';
          baseBuilder.setShellBedOpen(activeShellBed.id, true);
          const openFrac = baseBuilder.getShellBedOpenFrac(activeShellBed.id);
          const exitX = activeShellBed.x + Math.sin(activeShellBed.rotY) * 2.25;
          const exitZ = activeShellBed.z + Math.cos(activeShellBed.rotY) * 2.25;
          if (openFrac < 0.72) {
            inShellPod = true;
            isSleeping = true;
            shellPodOverrideY = activeShellBed.y + 0.56;
            w.yaw = activeShellBed.rotY;
            w.workStatus = 'Waking Up';
          } else {
            const edx = exitX - w.pos.x;
            const edz = exitZ - w.pos.z;
            const ed = Math.hypot(edx, edz);
            inShellPod = true;
            w.workStatus = 'Leaving Pod';
            if (ed > 0.22) {
              moveSpeed = spec.speed * 0.55;
              w.yaw = Math.atan2(edx, edz);
              nextWX = w.pos.x + (edx / ed) * Math.min(ed, moveSpeed * dt);
              nextWZ = w.pos.z + (edz / ed) * Math.min(ed, moveSpeed * dt);
              const tOut = Math.min(1, Math.max(0, 1 - ed / 2.25));
              shellPodOverrideY = THREE.MathUtils.lerp(
                activeShellBed.y + 0.56,
                physics.getSurfaceHeight(nextWX, w.pos.y, nextWZ, world, baseBuilder),
                tOut
              );
            } else {
              baseBuilder.setShellBedOpen(activeShellBed.id, false);
              w.shellSleepPhase = undefined;
              w.shellBedId = undefined;
              w.shellPhaseTimer = 0;
              inShellPod = false;
            }
          }
        }
      }

      if (inShellPod) {
        // Handled by exiting shell-pod branch above
      } else if (wantsBedSleep) {
        const assignedBed = beds.length > 0 ? beds[wIdx % beds.length] : null;
        const insideShell = assignedBed?.pieceId === 'pal_shell_bed';
        if (insideShell && assignedBed) {
          if (w.shellBedId !== assignedBed.id) {
            w.shellBedId = assignedBed.id;
            w.shellSleepPhase = 'approach';
            w.shellPhaseTimer = 0;
          }
          const entryX = assignedBed.x + Math.sin(assignedBed.rotY) * 2.2;
          const entryZ = assignedBed.z + Math.cos(assignedBed.rotY) * 2.2;
          const centerX = assignedBed.x;
          const centerZ = assignedBed.z;
          const cushionY = assignedBed.y + 0.56;

          if (!w.shellSleepPhase || w.shellSleepPhase === 'approach' || w.shellSleepPhase === 'exiting') {
            w.shellSleepPhase = 'approach';
            const distToBed = Math.hypot(centerX - w.pos.x, centerZ - w.pos.z);
            const edx = entryX - w.pos.x;
            const edz = entryZ - w.pos.z;
            const ed = Math.hypot(edx, edz);
            // Open the white glass dome FIRST as the Pal walks up
            if (distToBed <= 5.6) {
              baseBuilder.setShellBedOpen(assignedBed.id, true);
            }
            if (ed > 0.9) {
              w.workStatus = 'Going to Pod';
              moveSpeed = spec.speed * 0.62;
              w.yaw = Math.atan2(edx, edz);
              nextWX += (edx / ed) * moveSpeed * dt;
              nextWZ += (edz / ed) * moveSpeed * dt;
            } else if (baseBuilder.getShellBedOpenFrac(assignedBed.id) < 0.78) {
              w.workStatus = 'Opening Pod';
              w.yaw = Math.atan2(centerX - w.pos.x, centerZ - w.pos.z);
            } else {
              w.shellSleepPhase = 'entering';
              w.shellPhaseTimer = 0;
            }
          }

          if (w.shellSleepPhase === 'entering') {
            baseBuilder.setShellBedOpen(assignedBed.id, true);
            inShellPod = true;
            const cdx = centerX - w.pos.x;
            const cdz = centerZ - w.pos.z;
            const cd = Math.hypot(cdx, cdz);
            w.workStatus = 'Entering Pod';
            if (cd > 0.14) {
              moveSpeed = Math.max(1.8, spec.speed * 0.48);
              w.yaw = Math.atan2(cdx, cdz);
              nextWX = w.pos.x + (cdx / cd) * Math.min(cd, moveSpeed * dt);
              nextWZ = w.pos.z + (cdz / cd) * Math.min(cd, moveSpeed * dt);
              const tIn = Math.min(1, Math.max(0, 1 - cd / 2.2));
              shellPodOverrideY = THREE.MathUtils.lerp(
                physics.getSurfaceHeight(w.pos.x, w.pos.y, w.pos.z, world, baseBuilder),
                cushionY,
                tIn
              );
            } else {
              nextWX = centerX;
              nextWZ = centerZ;
              shellPodOverrideY = cushionY;
              w.yaw = assignedBed.rotY;
              w.shellSleepPhase = 'sleeping';
              w.shellPhaseTimer = 0;
            }
          }

          if (w.shellSleepPhase === 'sleeping') {
            inShellPod = true;
            isSleeping = true;
            w.workStatus = 'Sleeping in Pod';
            nextWX = centerX;
            nextWZ = centerZ;
            shellPodOverrideY = cushionY;
            w.yaw = assignedBed.rotY;
            w.hunger = Math.min(100, w.hunger + dt * 3.5);
            w.hp = Math.min(w.maxHp, w.hp + dt * 4.8);
            w.shellPhaseTimer = (w.shellPhaseTimer ?? 0) + dt;
            // Let the Pal sit & lower its head briefly, THEN close the white glass dome over it
            baseBuilder.setShellBedOpen(assignedBed.id, w.shellPhaseTimer < 0.48);
          }
        } else {
          if (w.shellSleepPhase) {
            w.shellSleepPhase = undefined;
            w.shellBedId = undefined;
          }
          const sleepSpot = assignedBed
            ? { x: assignedBed.x, z: assignedBed.z }
            : {
                x: w.homePos.x + Math.cos(wIdx * 1.4) * 3.2,
                z: w.homePos.z + Math.sin(wIdx * 1.4) * 3.2,
              };
          const dx = sleepSpot.x - w.pos.x;
          const dz = sleepSpot.z - w.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 1.35) {
            w.workStatus = 'Going to Bed';
            moveSpeed = spec.speed * 0.62;
            w.yaw = Math.atan2(dx, dz);
            nextWX += (dx / d) * moveSpeed * dt;
            nextWZ += (dz / d) * moveSpeed * dt;
          } else {
            w.workStatus = 'Sleeping';
            isSleeping = true;
            w.hunger = Math.min(100, w.hunger + dt * 2.5);
            w.hp = Math.min(w.maxHp, w.hp + dt * 3.0);
            if (assignedBed) {
              w.yaw = assignedBed.rotY;
            }
          }
        }
      } else if (canCookHelp && this.cookAssistPos) {
        const dx = this.cookAssistPos.x - w.pos.x;
        const dz = this.cookAssistPos.z - w.pos.z;
        const d = Math.hypot(dx, dz);
        w.yaw = Math.atan2(dx, dz);
        if (d > 2.35) {
          w.workStatus = 'To Hearth';
          moveSpeed = spec.speed * 0.85;
          nextWX += (dx / d) * moveSpeed * dt;
          nextWZ += (dz / d) * moveSpeed * dt;
        } else {
          w.workStatus = 'Breathing Fire';
          isWorking = true;
          w.attackCooldown -= dt;
          if (w.attackCooldown <= 0) {
            w.attackCooldown = 0.22;
            const fwdX = d > 0.05 ? dx / d : Math.sin(w.yaw);
            const fwdZ = d > 0.05 ? dz / d : Math.cos(w.yaw);
            const mouthPos = new THREE.Vector3(
              w.pos.x + fwdX * 0.72,
              w.pos.y + 0.92,
              w.pos.z + fwdZ * 0.72
            );
            const fireTarget = new THREE.Vector3(
              this.cookAssistPos.x,
              w.pos.y + 0.72,
              this.cookAssistPos.z
            );
            // Throttled stream of flame puffs from Pal's mouth directly onto the hearth
            const t = 0.35 + Math.random() * 0.4;
            const px = mouthPos.x + (fireTarget.x - mouthPos.x) * t;
            const py = mouthPos.y + (fireTarget.y - mouthPos.y) * t + (Math.random() - 0.5) * 0.12;
            const pz = mouthPos.z + (fireTarget.z - mouthPos.z) * t;
            const color = Math.random() < 0.33 ? '#fef08a' : Math.random() < 0.66 ? '#f97316' : '#ef4444';
            this.spawnBurst(new THREE.Vector3(px, py, pz), color, 2);
          }
        }
      } else if (isAssignedCraftBench) {
        // Dedicated Crafting Bench Helper walks right to the enlarged workbench & plays work animation!
        const benchTarget = this.workbenchCraftPos ?? workbenches[0]!;
        const dx = benchTarget.x - w.pos.x;
        const dz = benchTarget.z - w.pos.z;
        const d = Math.hypot(dx, dz);
        w.yaw = Math.atan2(dx, dz);
        if (d > 2.45) {
          w.workStatus = 'To Workbench';
          moveSpeed = spec.speed * 0.85;
          nextWX += (dx / d) * moveSpeed * dt;
          nextWZ += (dz / d) * moveSpeed * dt;
        } else {
          w.workStatus = 'Crafting';
          isWorking = true;
          isCraftingBench = true;
        }
      } else if (distToPlayer <= 6.2 && customOrder !== 'gather' && customOrder !== 'guard') {
        // Pause & face the player when nearby so the Pal never walks past you while you press [K] to command it!
        w.workStatus = 'Listening [K]';
        w.yaw = Math.atan2(playerPos.x - w.pos.x, playerPos.z - w.pos.z);
        moveSpeed = 0;
      } else if (w.hunger < 38 && !((inventory.berries <= 0 && inventory.apples <= 0 && inventory.cookedFood <= 0) && canFarmerForage)) {
        // 3. Walk to Feed Box to eat when hungry — prefers cookedFood / apples / berries!
        const availFoodKey: keyof Inventory | null =
          inventory.cookedFood > 0
            ? 'cookedFood'
            : inventory.apples > 0
            ? 'apples'
            : inventory.berries > 0
            ? 'berries'
            : null;
        if (feedBoxes.length > 0 && availFoodKey) {
          const box = feedBoxes[0];
          const dx = box.x - w.pos.x;
          const dz = box.z - w.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 1.9) {
            w.workStatus = 'Hungry';
            moveSpeed = spec.speed * 0.56;
            w.yaw = Math.atan2(dx, dz);
            nextWX += (dx / d) * moveSpeed * dt;
            nextWZ += (dz / d) * moveSpeed * dt;
          } else {
            w.workStatus = 'Eating Fruit';
            w.yaw = Math.atan2(dx, dz);
            inventory[availFoodKey] -= 1;
            w.hunger = 100;
            w.hp = Math.min(w.maxHp, w.hp + Math.round(w.maxHp * 0.15));
            w.eatingTimer = 1.6;
            this.addDamagePopup(w.pos, 'Ate Food!', '#facc15', 0.9);
          }
        } else {
          const wildFoodNode = this.findBestHarvestNode(w.homePos.x, w.homePos.z, 30, world, w.speciesId);
          if (wildFoodNode) {
            const dx = wildFoodNode.x - w.pos.x;
            const dz = wildFoodNode.z - w.pos.z;
            const d = Math.hypot(dx, dz) || 1;
            w.yaw = Math.atan2(dx, dz);
            if (d > 2.35) {
              w.workStatus = 'Foraging';
              moveSpeed = spec.speed * 0.62;
              nextWX += (dx / d) * moveSpeed * dt;
              nextWZ += (dz / d) * moveSpeed * dt;
            } else {
              w.workStatus = 'Foraging';
              isWorking = true;
              w.attackCooldown -= dt;
              if (w.attackCooldown <= 0) {
                w.attackCooldown = 1.2;
                this.strikeHarvestNode(w, wildFoodNode, world, (kind, amount) => {
                  inventory[kind] += amount;
                  w.hunger = Math.min(100, w.hunger + 35);
                  callbacks.onWorkerGenerated(kind, amount, w.pos);
                  this.addDamagePopup(w.pos, `+${amount} ${kind}`, '#34d399', 0.85);
                });
              }
            }
          }
        }
      } else if (w.carryingKind && w.carryingAmt) {
        // 4. Carry gathered items to the Storage Chest (or Home Terminal)
        const dropOff = chests[0] ?? baseBuilder.getStationsByKind('palbox')[0];
        if (dropOff) {
          const dx = dropOff.x - w.pos.x;
          const dz = dropOff.z - w.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 2.0) {
            w.workStatus = 'To Chest';
            moveSpeed = spec.speed * (0.58 + (spec.workSuitability.transport ?? 0) * 0.08);
            w.yaw = Math.atan2(dx, dz);
            nextWX += (dx / d) * moveSpeed * dt;
            nextWZ += (dz / d) * moveSpeed * dt;
          } else {
            inventory[w.carryingKind] += w.carryingAmt;
            callbacks.onWorkerGenerated(w.carryingKind, w.carryingAmt, w.pos);
            this.addDamagePopup(w.pos, `+${w.carryingAmt} ${w.carryingKind}`, '#34d399', 0.85);
            w.carryingKind = undefined;
            w.carryingAmt = undefined;
            w.workStatus = 'Working';
          }
        } else {
          inventory[w.carryingKind] += w.carryingAmt;
          callbacks.onWorkerGenerated(w.carryingKind, w.carryingAmt, w.pos);
          w.carryingKind = undefined;
          w.carryingAmt = undefined;
        }
      } else {
        // 5. Work Suitability matching across stations OR active real-world resource breaking around camp
        const suit = spec.workSuitability;
        let targetStation = null as typeof quarries[0] | null;
        let suitLevel = 1;
        const farmLv = Math.max(suit.planting ?? 0, suit.gathering ?? 0, suit.farming ?? 0);
        if ((suit.kindling ?? 0) > 0 && furnaces[0]) {
          targetStation = furnaces[0];
          suitLevel = suit.kindling ?? 1;
        } else if ((suit.mining ?? 0) > 0 && quarries[0]) {
          targetStation = quarries[0];
          suitLevel = suit.mining ?? 1;
        } else if (farmLv > 0 && farms[0]) {
          targetStation = farms[0];
          suitLevel = farmLv;
        } else if ((suit.watering ?? 0) > 0 && crushers[0]) {
          targetStation = crushers[0];
          suitLevel = suit.watering ?? 1;
        } else if ((suit.lumbering ?? 0) > 0 && loggers[0]) {
          targetStation = loggers[0];
          suitLevel = suit.lumbering ?? 1;
        } else if ((suit.handiwork ?? 0) > 0 && workbenches[0] && wIdx % 2 === 0) {
          targetStation = workbenches[0];
          suitLevel = suit.handiwork ?? 1;
        } else {
          suitLevel = Math.max(
            1,
            suit.handiwork ?? 0,
            suit.mining ?? 0,
            suit.lumbering ?? 0,
            suit.transport ?? 0,
            suit.farming ?? 0
          );
        }

        const starBonus = 1 + ((w.stars ?? 1) - 1) * 0.15;
        const transportBonus = 1 + (suit.transport ?? 0) * 0.08;
        const techBonus = 1 + Math.max(suit.handiwork ?? 0, suit.electricity ?? 0) * 0.06;
        const effectiveRate = workRateMult * (1 + (suitLevel - 1) * 0.35) * starBonus * techBonus;
        const moveSpeedBoost = transportBonus;

        const nearbyNode = !targetStation
          ? this.findBestHarvestNode(w.homePos.x, w.homePos.z, 34, world, w.speciesId)
          : null;

        if (nearbyNode) {
          const dx = nearbyNode.x - w.pos.x;
          const dz = nearbyNode.z - w.pos.z;
          const d = Math.hypot(dx, dz) || 1;
          w.yaw = Math.atan2(dx, dz);
          const nodeActionLabel =
            nearbyNode.kind === 'stone' || nearbyNode.kind === 'aetherShard'
              ? 'Mining Rock'
              : nearbyNode.kind === 'wood' || nearbyNode.kind === 'apples'
              ? 'Chopping Tree'
              : 'Gathering';
          if (d > 2.35) {
            w.workStatus = nodeActionLabel;
            moveSpeed = spec.speed * 0.65 * moveSpeedBoost;
            nextWX += (dx / d) * moveSpeed * dt;
            nextWZ += (dz / d) * moveSpeed * dt;
          } else {
            w.workStatus = nodeActionLabel;
            isWorking = true;
            w.attackCooldown -= dt * effectiveRate;
            if (w.attackCooldown <= 0) {
              w.attackCooldown = 1.15;
              this.strikeHarvestNode(w, nearbyNode, world, (kind, amount) => {
                w.carryingKind = kind;
                w.carryingAmt = amount;
                if (w.speciesId === 'kingpaca') {
                  const woolAmt = (w.stars ?? 1) >= 4 ? 2 : 1;
                  inventory.wool = (inventory.wool || 0) + woolAmt;
                  callbacks.onWorkerGenerated('wool', woolAmt, w.pos);
                }
                if (chests.length === 0) {
                  inventory[kind] += amount;
                  callbacks.onWorkerGenerated(kind, amount, w.pos);
                  this.addDamagePopup(w.pos, `+${amount} ${kind}`, '#34d399', 0.9);
                  w.carryingKind = undefined;
                  w.carryingAmt = undefined;
                } else {
                  w.workStatus = 'To Chest';
                }
              });
            }
          }
        } else if (targetStation) {
          const dx = targetStation.x - w.pos.x;
          const dz = targetStation.z - w.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 2.2) {
            w.workStatus = 'Working';
            moveSpeed = spec.speed * 0.58 * moveSpeedBoost;
            w.yaw = Math.atan2(dx, dz);
            nextWX += (dx / d) * moveSpeed * dt;
            nextWZ += (dz / d) * moveSpeed * dt;
          } else {
            w.workStatus = targetStation.pieceId === 'workbench' ? 'Crafting' : 'Working';
            isWorking = true;
            w.yaw = Math.atan2(dx, dz);
            w.workTimer -= dt * effectiveRate;
            if (w.workTimer <= 0) {
              w.workTimer = 7.0;
              if (targetStation.pieceId === 'berry_farm') {
                w.carryingKind = 'berries';
                w.carryingAmt = 2;
              } else if (targetStation.pieceId === 'quarry') {
                w.carryingKind = 'stone';
                w.carryingAmt = 3;
              } else if (targetStation.pieceId === 'logging_site') {
                w.carryingKind = 'wood';
                w.carryingAmt = 3;
              } else if (targetStation.pieceId === 'crusher') {
                w.carryingKind = 'aetherShard';
                w.carryingAmt = 2;
              } else if (targetStation.pieceId === 'furnace') {
                w.carryingKind = 'ingot';
                w.carryingAmt = 1;
              } else if (targetStation.pieceId === 'workbench') {
                w.carryingKind = 'wood';
                w.carryingAmt = 2;
              }
              if (chests.length === 0 && w.carryingKind && w.carryingAmt) {
                inventory[w.carryingKind] += w.carryingAmt;
                callbacks.onWorkerGenerated(w.carryingKind, w.carryingAmt, w.pos);
                this.addDamagePopup(w.pos, `+${w.carryingAmt} ${w.carryingKind}`, '#34d399', 0.85);
                w.carryingKind = undefined;
                w.carryingAmt = undefined;
              } else {
                w.workStatus = 'To Chest';
              }
            }
          }
        } else {
          w.workStatus = w.speciesId === 'kingpaca' ? 'Grazing Wool' : 'Helping Camp';
          w.wanderTimer -= dt * workRateMult;
          if (w.wanderTimer <= 0) {
            w.wanderTimer = 4.2;
            const a = Math.random() * Math.PI * 2;
            w.wanderTarget.set(w.homePos.x + Math.cos(a) * 10, w.homePos.y, w.homePos.z + Math.sin(a) * 10);
            if (w.speciesId === 'kingpaca') {
              const woolAmt = (w.stars ?? 1) >= 4 ? 2 : 1;
              inventory.wool = (inventory.wool || 0) + woolAmt;
              callbacks.onWorkerGenerated('wool', woolAmt, w.pos);
              this.addDamagePopup(w.pos, `+${woolAmt} Wool`, '#f8fafc', 0.85);
            } else if (w.speciesId === 'gorirat') {
              inventory.stone += 1;
              callbacks.onWorkerGenerated('stone', 1, w.pos);
              this.addDamagePopup(w.pos, '+1 Stone', '#cbd5e1', 0.85);
            } else {
              inventory.wood += 1;
              callbacks.onWorkerGenerated('wood', 1, w.pos);
              this.addDamagePopup(w.pos, '+1 Wood', '#fde68a', 0.85);
            }
          }
          const dx = w.wanderTarget.x - w.pos.x;
          const dz = w.wanderTarget.z - w.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 1.0) {
            moveSpeed = spec.speed * 0.52;
            w.yaw = Math.atan2(dx, dz);
            nextWX += (dx / d) * moveSpeed * dt;
            nextWZ += (dz / d) * moveSpeed * dt;
          }
        }
      }

      if (inShellPod) {
        // Bypass rim collider & dynamic separation while cleanly entering, sleeping inside, or leaving the white glass pod
        w.pos.x = nextWX;
        w.pos.z = nextWZ;
        w.pos.y =
          shellPodOverrideY ??
          Math.max(0.2, physics.getSurfaceHeight(w.pos.x, w.pos.y, w.pos.z, world, baseBuilder));
      } else {
        const resolvedWorker = physics.resolveMovement(
          w.uid,
          w.pos.x,
          w.pos.y,
          w.pos.z,
          nextWX,
          nextWZ,
          0.62,
          world,
          baseBuilder,
          dynamicEntities,
          false,
          true
        );
        w.pos.x = resolvedWorker.x;
        w.pos.z = resolvedWorker.z;

        const gy = physics.getSurfaceHeight(w.pos.x, w.pos.y, w.pos.z, world, baseBuilder);
        w.pos.y = Math.max(0.2, gy);
      }

      // Gently auto-fit the Pal inside the white glass dome so its head/ears/body never poke outside while sleeping
      if (w.shellBaseScale === undefined) {
        w.shellBaseScale = w.rig.root.scale.x || 1;
      }
      if (inShellPod && isSleeping) {
        let fitScale = w.rig.root.userData.podFitScale as number | undefined;
        if (fitScale === undefined) {
          const prevPos = w.rig.root.position.clone();
          const prevScale = w.rig.root.scale.x || 1;
          w.rig.root.scale.setScalar(w.shellBaseScale);
          w.rig.root.updateMatrixWorld(true);
          const bb = new THREE.Box3().setFromObject(w.rig.root);
          const h = Math.max(0.4, bb.max.y - bb.min.y);
          const rad = Math.max(0.4, Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * 0.5);
          // Safe interior clearance inside the white glass dome (dome ceiling ~1.55m above cushion, radius ~1.48m)
          const hRatio = 1.24 / h;
          const rRatio = 1.08 / rad;
          fitScale = Math.min(w.shellBaseScale, Math.max(0.32, w.shellBaseScale * Math.min(hRatio, rRatio)));
          w.rig.root.userData.podFitScale = fitScale;
          w.rig.root.scale.setScalar(prevScale);
          w.rig.root.position.copy(prevPos);
        }
        const curS = THREE.MathUtils.lerp(w.rig.root.scale.x, fitScale, 0.16);
        w.rig.root.scale.setScalar(curS);
      } else if (Math.abs(w.rig.root.scale.x - w.shellBaseScale) > 0.005) {
        const curS = THREE.MathUtils.lerp(w.rig.root.scale.x, w.shellBaseScale, 0.16);
        w.rig.root.scale.setScalar(curS);
      }

      w.rig.root.position.copy(w.pos);
      w.rig.root.rotation.y = w.yaw;
      const workerExpr: PalExpression =
        (w.eatingTimer ?? 0) > 0
          ? 'eating'
          : isSleeping
          ? 'sleeping'
          : w.hunger < 38
          ? 'hungry'
          : isWorking
          ? 'happy'
          : w.carryingKind
          ? 'proud'
          : 'idle';
      animatePalRig(w.rig, moveSpeed, false, isWorking, elapsed + w.homePos.x, {
        isSleeping,
        insideSleepPod: inShellPod && isSleeping,
        isEating: (w.eatingTimer ?? 0) > 0,
        isCrafting: isCraftingBench,
        activeSkillName: (w.activeSkillVfxTimer ?? 0) > 0 ? w.activeSkillVfxName : undefined,
        level: w.level,
        expression: workerExpr,
      });
    });

    // 4. Projectiles (Gravity, Homing, AoE, Shock, Shield Block & Combat Scaling)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.graceTimer && pr.graceTimer > 0) pr.graceTimer -= dt;
      if (pr.gravity) {
        pr.vel.y -= pr.gravity * dt;
      }
      if (pr.homingDegPerSec) {
        let targetVec: THREE.Vector3 | null = null;
        let targetCenterY = 1.05;
        if (pr.fromPlayerTeam) {
          let bestPal: ActiveWorldPal | null = null;
          if (this.focusedTargetUid) {
            const focused = this.worldPals.find(
              (w) => w.uid === this.focusedTargetUid && !w.isDead && w.hp > 0 && w.pos.distanceTo(pr.pos) < 34
            );
            if (focused) bestPal = focused;
          }
          if (!bestPal) {
            let bestDistSq = 34 * 34;
            for (const w of this.worldPals) {
              if (w.isDead || w.hp <= 0 || w.hiddenForCapture) continue;
              const ds = w.pos.distanceToSquared(pr.pos);
              if (ds < bestDistSq) {
                bestDistSq = ds;
                bestPal = w;
              }
            }
          }
          if (bestPal) {
            targetVec = bestPal.pos;
            targetCenterY = bestPal.isAlpha ? 1.8 : 1.0;
          }
        } else {
          targetVec = playerPos;
          let bestDistSq = playerPos.distanceToSquared(pr.pos);
          for (const c of this.companions) {
            if (c.isDead || c.hp <= 0) continue;
            if (this.isCompanionMounted && c.linkedPalUid === this.mountedCompanionUid) continue;
            const ds = c.pos.distanceToSquared(pr.pos);
            if (ds < bestDistSq) {
              bestDistSq = ds;
              targetVec = c.pos;
              targetCenterY = c.isAlpha ? 1.6 : 1.0;
            }
          }
        }
        if (targetVec) {
          _tmpVec.set(targetVec.x, targetVec.y + targetCenterY, targetVec.z).sub(pr.pos);
          if (_tmpVec.lengthSq() > 1e-4 && pr.vel.lengthSq() > 1e-4) {
            _tmpVec.normalize();
            const spd = pr.vel.length();
            _tmpVec2.copy(pr.vel).normalize();
            const turnAlpha = 1 - Math.exp(-((pr.homingDegPerSec * Math.PI) / 180) * 3.4 * dt);
            _tmpVec2.lerp(_tmpVec, turnAlpha);
            if (_tmpVec2.lengthSq() > 1e-4) {
              _tmpVec2.normalize();
              pr.vel.copy(_tmpVec2.multiplyScalar(spd));
            }
          }
        }
      }
      pr.pos.addScaledVector(pr.vel, dt);
      if (!Number.isFinite(pr.pos.x) || !Number.isFinite(pr.pos.y) || !Number.isFinite(pr.pos.z) || !Number.isFinite(pr.vel.x)) {
        this.group.remove(pr.mesh);
        disposeNonSharedObject(pr.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }
      pr.mesh.position.copy(pr.pos);
      if (
        !pr.isBowArrow &&
        (this.aiTick + i) % 2 === 0 &&
        this.particles.length < 128
      ) {
        this.spawnBurst(pr.pos, pr.aoeColorHex ?? '#fde047', 1);
      }
      if (pr.spinRate) {
        pr.mesh.rotation.x += pr.spinRate * dt;
        pr.mesh.rotation.y += pr.spinRate * 0.72 * dt;
        pr.mesh.rotation.z += pr.spinRate * 0.45 * dt;
      } else if (pr.vel.lengthSq() > 1e-4) {
        _tmpVec.copy(pr.pos).add(pr.vel);
        pr.mesh.lookAt(_tmpVec);
      }

      let remove = pr.life <= 0;
      const gyProj = world.getGroundHeight(pr.pos.x, pr.pos.z);
      if (!remove && pr.aoeRadius && (!pr.graceTimer || pr.graceTimer <= 0) && pr.pos.y <= gyProj + 0.25) {
        const hitCol = pr.aoeColorHex ?? '#fef08a';
        const isBombBlast = pr.shape === 'throw_bomb' || pr.shape === 'power_bomb';
        if (isBombBlast) {
          this.spawnBlastExplosion(pr.pos, pr.aoeRadius, hitCol, pr.element === 'Fire');
        } else {
          this.spawnBurst(pr.pos, hitCol, 16);
          this.spawnShockwaveRing(pr.pos, hitCol, 0.75, 0.42, Math.max(8, pr.aoeRadius * 2.5));
        }
        if (pr.fromPlayerTeam) {
          for (const wp of this.worldPals) {
            if (wp.isDead || wp.hp <= 0 || wp.hiddenForCapture) continue;
            const dBlast = wp.pos.distanceTo(pr.pos);
            if (dBlast <= pr.aoeRadius) {
              this.damageWildPal(wp, pr.damage, pr.element, true, pr.stunPower, false, pr.attackerLevel ?? this.playerLevel, pr.attackerTier ?? 1, pr.pos);
              if (isBombBlast && dBlast > 0.05) {
                const push = (1 - dBlast / pr.aoeRadius) * 3.2;
                wp.pos.x += ((wp.pos.x - pr.pos.x) / dBlast) * push;
                wp.pos.z += ((wp.pos.z - pr.pos.z) / dBlast) * push;
              }
            }
          }
        } else if (playerPos.distanceTo(pr.pos) <= pr.aoeRadius) {
          const hitDmg = this.interceptFluffyShieldHit(pr.pos, playerPos, playerYaw, Math.max(4, Math.round(pr.damage * 0.65)), callbacks);
          if (hitDmg > 0) callbacks.onPlayerDamaged(hitDmg, { level: pr.attackerLevel ?? 1, isAlpha: Boolean(pr.attackerIsAlpha) });
        }
        remove = true;
      }

      if (!remove && pr.fromPlayerTeam) {
        for (const wp of this.worldPals) {
          if (wp.isDead || wp.hp <= 0 || wp.hiddenForCapture) continue;
          const hitRadius = wp.isAlpha ? 2.5 : 1.55;
          const centerY = wp.pos.y + (wp.isAlpha ? 1.5 : 0.95);
          if (Math.hypot(pr.pos.x - wp.pos.x, pr.pos.z - wp.pos.z) < hitRadius && Math.abs(pr.pos.y - centerY) < hitRadius) {
            if (pr.aoeRadius) {
              const hitCol = pr.aoeColorHex ?? '#f97316';
              const isBombBlast = pr.shape === 'throw_bomb' || pr.shape === 'power_bomb';
              if (isBombBlast) {
                this.spawnBlastExplosion(pr.pos, pr.aoeRadius, hitCol, pr.element === 'Fire');
              } else {
                this.spawnBurst(pr.pos, hitCol, 18);
                this.spawnShockwaveRing(pr.pos, hitCol, 0.85, 0.45, Math.max(9, pr.aoeRadius * 2.6));
              }
              for (const splashPal of this.worldPals) {
                if (splashPal.isDead || splashPal.hp <= 0 || splashPal.hiddenForCapture) continue;
                const dBlast = splashPal.pos.distanceTo(pr.pos);
                if (dBlast <= pr.aoeRadius) {
                  this.damageWildPal(
                    splashPal,
                    pr.damage,
                    pr.element,
                    true,
                    pr.stunPower,
                    false,
                    pr.attackerLevel ?? this.playerLevel,
                    pr.attackerTier ?? 1,
                    pr.pos,
                    Boolean(pr.nonLethal)
                  );
                  if (isBombBlast && dBlast > 0.05) {
                    const push = (1 - dBlast / pr.aoeRadius) * 3.2;
                    splashPal.pos.x += ((splashPal.pos.x - pr.pos.x) / dBlast) * push;
                    splashPal.pos.z += ((splashPal.pos.z - pr.pos.z) / dBlast) * push;
                  }
                }
              }
            } else {
              const headY = wp.pos.y + (wp.isAlpha ? 2.2 : 1.35);
              const isHeadshot = Boolean(pr.isBowArrow && pr.pos.y >= headY - 0.35);
              this.damageWildPal(
                wp,
                pr.damage,
                pr.element,
                true,
                pr.stunPower,
                isHeadshot,
                pr.attackerLevel ?? this.playerLevel,
                pr.attackerTier ?? 1,
                pr.pos,
                Boolean(pr.nonLethal)
              );
            }
            if (pr.shockSec && wp.hp > 0 && (wp.shockCooldown ?? 0) <= 0) {
              const isGiantShock = wp.isAlpha || Boolean(wp.isBossCaveGuardian);
              wp.shockTimer = isGiantShock ? Math.min(0.45, pr.shockSec) : pr.shockSec;
              wp.shockCooldown = isGiantShock ? 7.5 : 3.0;
              this.addDamagePopup(wp.pos, 'SHOCKED!', '#facc15', 1.0);
            }
            this.focusedTargetUid = wp.uid;
            remove = true;
            break;
          }
        }
      } else if (!remove && !pr.fromPlayerTeam) {
        let hitComp: ActiveWorldPal | null = null;
        for (const c of this.companions) {
          if (this.isCompanionMounted && c.linkedPalUid === this.mountedCompanionUid) continue;
          if (c.isDead || c.hp <= 0) continue;
          _tmpVec.set(c.pos.x, c.pos.y + 0.95, c.pos.z);
          if (pr.pos.distanceTo(_tmpVec) < 1.35) {
            hitComp = c;
            break;
          }
        }

        if (hitComp) {
          const compSpec = PAL_SPECIES[hitComp.speciesId];
          const atkTier = pr.attackerTier ?? 1;
          const defTier = getPalSizeTier(hitComp.speciesId, hitComp.isAlpha, hitComp.level);
          const elMult =
            pr.element === 'Physical'
              ? 1.0
              : getElementMultiplier(pr.element, compSpec.element, compSpec.secondaryElement).mult;
          let compDmg = calculateCombatDamage({
            attack: pr.damage,
            attackerLevel: pr.attackerLevel ?? 1,
            attackerTier: atkTier,
            defenderLevel: hitComp.level,
            defenderTier: defTier,
            defenderDefense: hitComp.defense ?? compSpec.statProfile?.defense ?? 80,
            skillPower: 45,
            elementMult: elMult,
          });
          // Boss proximity rivalry damage: if rival is very close to the Lv.40/Lv.60 boss attack, deal quarter/half/massive HP!
          if (pr.attackerIsAlpha && (pr.attackerLevel ?? 0) >= 38) {
            const bossFloor = Math.round(hitComp.maxHp * 0.22);
            const bossCap = Math.round(hitComp.maxHp * ((pr.attackerLevel ?? 0) >= 55 ? 0.58 : 0.42));
            compDmg = Math.max(compDmg, Math.min(bossCap, Math.max(bossFloor, compDmg)));
          }
          hitComp.hp = Math.max(0, hitComp.hp - compDmg);
          hitComp.hurtTimer = 0.55;
          if (pr.shockSec && hitComp.hp > 0 && (hitComp.shockCooldown ?? 0) <= 0) {
            hitComp.shockTimer = Math.max(hitComp.shockTimer ?? 0, pr.shockSec);
            hitComp.shockCooldown = pr.shockSec + 2.5;
            hitComp.shockBatteryTick = 0;
            this.addDamagePopup(hitComp.pos, '⚡ ELECTROCUTED (3s)!', '#facc15', 1.15, 'BATTERY DRAIN');
          }
          const pushScale = SIZE_TIER_STATS[atkTier].knockbackDist * 0.35;
          if (pushScale > 0.2) {
            _tmpVec.set(pr.vel.x, 0, pr.vel.z);
            if (_tmpVec.lengthSq() > 0.01) {
              _tmpVec.normalize();
              hitComp.pos.x += _tmpVec.x * Math.min(4.0, pushScale);
              hitComp.pos.z += _tmpVec.z * Math.min(4.0, pushScale);
            }
          }
          this.addDamagePopup(hitComp.pos, `-${compDmg}`, '#fb7185', 1.0);
          soundFX.playHit(false);
          if (hitComp.linkedPalUid) {
            callbacks.onCompanionUpdated?.(
              hitComp.linkedPalUid,
              Math.round(hitComp.hp),
              Math.round(hitComp.hunger)
            );
          }
          if (hitComp.hp <= 0) {
            hitComp.isDead = true;
            this.addDamagePopup(hitComp.pos, 'KO!', '#ef4444', 1.25);
            _tmpVec.set(hitComp.pos.x, hitComp.pos.y + 0.7, hitComp.pos.z);
            this.spawnBurst(_tmpVec, '#fca5a5', 10);
            if (hitComp.linkedPalUid) {
              callbacks.onCompanionKO?.(hitComp.linkedPalUid);
            }
          }
          remove = true;
        } else {
          _tmpVec.set(playerPos.x, playerPos.y + 1, playerPos.z);
          if (pr.pos.distanceTo(_tmpVec) < 1.35) {
            _tmpVec2.copy(pr.vel).normalize().multiplyScalar(2);
            const hitOrigin = _tmpVec.copy(pr.pos).sub(_tmpVec2);
            const finalPlayerDmg = this.interceptFluffyShieldHit(
              hitOrigin,
              playerPos,
              playerYaw,
              Math.max(4, Math.round(pr.damage * 0.65)),
              callbacks
            );
            if (finalPlayerDmg > 0) {
              callbacks.onPlayerDamaged(finalPlayerDmg, { level: pr.attackerLevel ?? 1, isAlpha: Boolean(pr.attackerIsAlpha) });
            }
            remove = true;
          }
        }
      }

      if (remove) {
        this.group.remove(pr.mesh);
        disposeNonSharedObject(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // 4b. Beam, Shockwave Ring, Cyclone, Black Hole & Pillar/Spire/Lightning VFX updates
    for (let i = this.beamVfxs.length - 1; i >= 0; i--) {
      const bv = this.beamVfxs[i];
      bv.life -= dt;
      const alpha = Math.max(0, bv.life / Math.max(0.05, bv.maxLife)) * 0.88;
      if (bv.growSpeed) {
        bv.mesh.scale.addScalar(bv.growSpeed * dt);
      }
      if (bv.spinY) {
        bv.mesh.rotation.y += bv.spinY * dt;
      }
      if (bv.pullRadius && bv.pullCenter && Number.isFinite(bv.pullCenter.x) && Number.isFinite(bv.pullCenter.z)) {
        const pDist = Math.hypot(playerPos.x - bv.pullCenter.x, playerPos.z - bv.pullCenter.z);
        if (Number.isFinite(pDist) && pDist > 1.8 && pDist < bv.pullRadius) {
          const pullStrength = (1 - pDist / bv.pullRadius) * 4.2 * dt;
          playerPos.x += ((bv.pullCenter.x - playerPos.x) / pDist) * pullStrength;
          playerPos.z += ((bv.pullCenter.z - playerPos.z) / pDist) * pullStrength;
        }
      }
      bv.mesh.traverse((child) => {
        const m = (child as THREE.Mesh).material;
        if (m && !Array.isArray(m) && 'opacity' in m) {
          (m as THREE.MeshBasicMaterial).opacity = alpha;
        }
      });
      if (bv.life <= 0) {
        this.group.remove(bv.mesh);
        disposeNonSharedObject(bv.mesh);
        this.beamVfxs.splice(i, 1);
      }
    }
    for (const slot of this.blastLightPool) {
      if (slot.life > 0) {
        slot.life -= dt;
        slot.light.intensity = slot.baseInt * Math.max(0, slot.life / Math.max(0.05, slot.maxLife));
      } else if (slot.light.intensity !== 0) {
        slot.light.intensity = 0;
      }
    }
    for (let i = this.pillarTelegraphs.length - 1; i >= 0; i--) {
      const pt = this.pillarTelegraphs[i];
      pt.timer -= dt;
      pt.mesh.rotation.z += dt * 3.5;
      if (pt.cloudGroup) {
        pt.cloudGroup.rotation.y += dt * 0.45;
      }
      if (pt.timer <= 0) {
        const style = pt.style ?? 'holy_pillar';
        this.spawnShockwaveRing(pt.pos, pt.colorHex, 1.0, 0.48, 12);
        if (style === 'thunderstorm_call') {
          // Massive sky thunderstorm pillars crashing down from the summoned storm clouds!
          for (let k = 0; k < 7; k++) {
            const ang = (k / 7) * Math.PI * 2;
            const r = k === 0 ? 0 : Math.min(pt.aoeRadius * 0.58, 6.2);
            const bolt = new THREE.Group();
            const upper = new THREE.Mesh(
              new THREE.CylinderGeometry(0.45, 0.72, 11.5, 6),
              new THREE.MeshBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0.96 })
            );
            upper.position.set(0.65, 13.5, 0);
            upper.rotation.z = -0.18;
            const lower = new THREE.Mesh(
              new THREE.CylinderGeometry(0.7, 0.34, 9.5, 6),
              new THREE.MeshBasicMaterial({ color: pt.colorHex, transparent: true, opacity: 0.96 })
            );
            lower.position.set(-0.35, 4.7, 0);
            lower.rotation.z = 0.2;
            bolt.add(upper, lower);
            bolt.position.set(pt.pos.x + Math.cos(ang) * r, pt.pos.y, pt.pos.z + Math.sin(ang) * r);
            this.group.add(bolt);
            this.beamVfxs.push({ mesh: bolt, life: 0.72, maxLife: 0.72 });
          }
          this.spawnBlastExplosion(pt.pos, Math.min(11, pt.aoeRadius * 0.75), '#facc15', false);
          this.spawnBurst(pt.pos.clone().add(new THREE.Vector3(0, 2.2, 0)), '#fef08a', 24);
        } else if (style === 'meteor_inferno') {
          for (let k = 0; k < 5; k++) {
            const ang = (k / 5) * Math.PI * 2;
            const r = k === 0 ? 0 : 4.5;
            const mp = new THREE.Vector3(pt.pos.x + Math.cos(ang) * r, pt.pos.y, pt.pos.z + Math.sin(ang) * r);
            this.spawnBlastExplosion(mp, 6.2, '#f97316', true);
          }
        } else if (style === 'black_hole') {
          this.spawnBlastExplosion(pt.pos, 9.5, '#a855f7', false);
          this.spawnBurst(pt.pos.clone().add(new THREE.Vector3(0, 2.4, 0)), '#38bdf8', 22);
        } else if (style === 'cyclone_tornado') {
          this.spawnShockwaveRing(pt.pos, 0x34d399, 2.2, 0.7, 18);
          this.spawnBurst(pt.pos.clone().add(new THREE.Vector3(0, 3.0, 0)), '#6ee7b7', 24);
        } else if (style === 'geyser_pillar') {
          // 5 Towering pressurized multi-tier Water Geysers + foaming crowns + surge rings!
          const gOffsets: [number, number, number][] = [
            [0, 0, 1.15],
            [-2.4, 1.4, 0.9],
            [2.4, -1.3, 0.9],
            [-1.7, -2.3, 0.85],
            [1.9, 2.2, 0.85],
          ];
          gOffsets.forEach(([ox, oz, scale]) => {
            const gGroup = new THREE.Group();
            const jetMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.76 });
            const coreMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.92 });
            const colH = 12.5 * scale;
            const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65 * scale, 1.15 * scale, colH, 12), jetMat);
            col.position.y = colH * 0.5;
            const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * scale, 0.55 * scale, colH * 1.05, 10), coreMat);
            inner.position.y = colH * 0.52;
            const crown = new THREE.Mesh(new THREE.TorusGeometry(1.15 * scale, 0.22 * scale, 8, 16), coreMat);
            crown.rotation.x = Math.PI / 2;
            crown.position.y = colH;
            const baseFoam = new THREE.Mesh(new THREE.ConeGeometry(1.55 * scale, 1.6 * scale, 10), coreMat);
            baseFoam.position.y = 0.7;
            gGroup.add(col, inner, crown, baseFoam);
            gGroup.position.set(pt.pos.x + ox, pt.pos.y, pt.pos.z + oz);
            this.group.add(gGroup);
            this.beamVfxs.push({ mesh: gGroup, life: 0.68, maxLife: 0.68 });
          });
          this.spawnBurst(pt.pos.clone().add(new THREE.Vector3(0, 2.2, 0)), '#38bdf8', 22);
          this.spawnBurst(pt.pos.clone().add(new THREE.Vector3(0, 3.0, 0)), '#e0f2fe', 14);
        } else if (style === 'rock_lance') {
          // 4 jagged sharp tapering stone lances erupting from ground
          for (let k = 0; k < 4; k++) {
            const ang = (k / 4) * Math.PI * 2 + 0.35;
            const r = k === 0 ? 0 : 1.7;
            const lance = new THREE.Mesh(
              new THREE.ConeGeometry(0.48, 5.4, 5),
              new THREE.MeshStandardMaterial({ color: 0xa16207, emissive: 0x451a03, emissiveIntensity: 0.25, flatShading: true })
            );
            lance.position.set(pt.pos.x + Math.cos(ang) * r, pt.pos.y + 2.3, pt.pos.z + Math.sin(ang) * r);
            lance.rotation.z = -Math.cos(ang) * 0.24;
            lance.rotation.x = Math.sin(ang) * 0.24;
            this.group.add(lance);
            this.beamVfxs.push({ mesh: lance, life: 0.62, maxLife: 0.62 });
          }
          this.spawnBurst(pt.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), '#d97706', 16);
        } else if (style === 'lightning_bolt') {
          // 3 jagged electric sky bolts
          for (let k = -1; k <= 1; k++) {
            const bolt = new THREE.Group();
            const upper = new THREE.Mesh(
              new THREE.CylinderGeometry(0.18, 0.28, 7, 5),
              new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92 })
            );
            upper.position.set(0.35, 8.5, 0);
            upper.rotation.z = -0.22;
            const lower = new THREE.Mesh(
              new THREE.CylinderGeometry(0.26, 0.12, 6, 5),
              new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.92 })
            );
            lower.position.set(-0.2, 3.0, 0);
            lower.rotation.z = 0.24;
            bolt.add(upper, lower);
            bolt.position.set(pt.pos.x + k * 1.9, pt.pos.y, pt.pos.z + (k % 2) * 1.2);
            this.group.add(bolt);
            this.beamVfxs.push({ mesh: bolt, life: 0.45, maxLife: 0.45 });
          }
          this.spawnBurst(pt.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), '#facc15', 16);
        } else {
          // Holy Burst multi-pillar radiant burst
          for (let k = -1; k <= 1; k++) {
            const pMesh = new THREE.Mesh(
              new THREE.CylinderGeometry(0.85, 1.35, 13, 12),
              new THREE.MeshBasicMaterial({ color: pt.colorHex, transparent: true, opacity: 0.82 })
            );
            pMesh.position.set(pt.pos.x + k * 2.1, pt.pos.y + 6.0, pt.pos.z + (k % 2) * 1.4);
            this.group.add(pMesh);
            this.beamVfxs.push({ mesh: pMesh, life: 0.58, maxLife: 0.58 });
          }
          this.spawnBurst(pt.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), '#fef08a', 18);
        }
        this.trimBeamVfxs(28);

        if (pt.fromPlayerTeam) {
          for (const wp of this.worldPals) {
            if (wp.isDead || wp.hp <= 0 || wp.hiddenForCapture) continue;
            if (wp.pos.distanceTo(pt.pos) <= pt.aoeRadius) {
              this.damageWildPal(wp, pt.damage, pt.element, true, 40, false, pt.attackerLevel, pt.attackerTier, pt.pos);
              if (pt.element === 'Electric' && wp.hp > 0 && (wp.shockCooldown ?? 0) <= 0) {
                const isGiantShock = wp.isAlpha || Boolean(wp.isBossCaveGuardian);
                wp.shockTimer = isGiantShock ? 0.5 : 2.6;
                wp.shockCooldown = isGiantShock ? 7.5 : 3.0;
              }
              if (pt.element === 'Ice' && wp.hp > 0) wp.freezeTimer = wp.isAlpha ? 2.8 : 4.5;
              if (pt.element === 'Fire' && wp.hp > 0) {
                wp.burnTimer = wp.isAlpha ? 3.5 : 5.0;
                wp.burnTickTimer = 0.7;
              }
            }
          }
        } else {
          if (playerPos.distanceTo(pt.pos) <= pt.aoeRadius) {
            const hitDmg = this.interceptFluffyShieldHit(pt.pos, playerPos, playerYaw, Math.round(pt.damage * 0.4), callbacks);
            if (hitDmg > 0) {
              callbacks.onPlayerDamaged(hitDmg, {
                level: pt.attackerLevel,
                isAlpha: Boolean(pt.attackerIsAlpha),
                pctMaxHpDamage: pt.pctMaxHpDamage,
              });
            }
          }
          if (pt.pctMaxHpDamage && this.companions.length > 0) {
            const bossLv = pt.attackerLevel ?? 1;
            for (const c of this.companions) {
              if (!c.isDead && c.hp > 0 && c.pos.distanceTo(pt.pos) <= pt.aoeRadius) {
                let ultDmg = 0;
                if (bossLv > c.level) {
                  // Boss is higher level than companion — devastating lethal strike
                  ultDmg = Math.max(c.hp, Math.round(c.maxHp * 1.05));
                } else if (bossLv === c.level) {
                  // Equal level — 80% max HP damage (non-lethal if above 1 HP)
                  ultDmg = Math.round(c.maxHp * 0.8);
                  if (c.hp > 1 && c.hp - ultDmg < 1) ultDmg = c.hp - 1;
                } else {
                  // Boss is lower level (e.g. Lv.18 vs Lv.32) — capped at 70% max HP, never one-shots!
                  ultDmg = Math.round(c.maxHp * 0.7);
                  if (c.hp > 1 && c.hp - ultDmg < 1) ultDmg = c.hp - 1;
                }
                ultDmg = Math.max(1, ultDmg);
                c.hp = Math.max(0, c.hp - ultDmg);
                this.addDamagePopup(
                  c.pos,
                  bossLv > c.level ? `-${ultDmg} KO!` : `-${ultDmg} ULTIMATE`,
                  bossLv > c.level ? '#fb7185' : '#facc15',
                  1.22
                );
                if (c.linkedPalUid) {
                  callbacks.onCompanionUpdated?.(c.linkedPalUid, c.hp, c.hunger);
                  if (c.hp <= 0) {
                    c.isDead = true;
                    callbacks.onCompanionKO?.(c.linkedPalUid);
                  }
                }
              }
            }
          }
        }
        soundFX.playHit(true);
        this.group.remove(pt.mesh);
        disposeNonSharedObject(pt.mesh);
        if (pt.cloudGroup) {
          this.group.remove(pt.cloudGroup);
          disposeNonSharedObject(pt.cloudGroup);
        }
        this.pillarTelegraphs.splice(i, 1);
      }
    }

    // 5. Revolving 3D Capture Spheres & Glowing Flight Channel Trail
    const captureWobbles: CaptureWobbleUi[] = [];
    for (let i = this.spheres.length - 1; i >= 0; i--) {
      const sp = this.spheres[i];
      if (sp.state === 'flying') {
        const prevX = sp.pos.x;
        const prevY = sp.pos.y;
        const prevZ = sp.pos.z;
        sp.vel.y -= 15 * dt;
        sp.pos.addScaledVector(sp.vel, dt);
        sp.mesh.position.copy(sp.pos);
        sp.mesh.rotation.y += dt * 15;
        sp.mesh.rotation.x += dt * 11;

        const lastPt = sp.trailPoints[sp.trailPoints.length - 1];
        if (!lastPt || lastPt.distanceToSquared(sp.pos) >= 0.05) {
          sp.trailPoints.push(sp.pos.clone());
          if (sp.trailPoints.length > MAX_SPHERE_TRAIL_PTS) {
            sp.trailPoints.shift();
          }
          this.updateSphereTrailBuffers(sp);
        }

        // Swept segment-to-sphere collision using species-size-scaled boss hitbox so fast spheres never tunnel!
        const segX = sp.pos.x - prevX;
        const segY = sp.pos.y - prevY;
        const segZ = sp.pos.z - prevZ;
        const segLenSq = segX * segX + segY * segY + segZ * segZ || 1e-6;
        let hitPal: ActiveWorldPal | null = null;
        let bestHitDist = Infinity;
        for (const wp of this.worldPals) {
          if (wp.hiddenForCapture || !wp.rig.root.visible) continue;
          const { centerY, radius } = this.getCaptureHitMetrics(wp);
          const t = THREE.MathUtils.clamp(
            ((wp.pos.x - prevX) * segX + (centerY - prevY) * segY + (wp.pos.z - prevZ) * segZ) / segLenSq,
            0,
            1
          );
          const cx = prevX + segX * t;
          const cy = prevY + segY * t;
          const cz = prevZ + segZ * t;
          const d = Math.hypot(cx - wp.pos.x, cy - centerY, cz - wp.pos.z);
          if (d < radius && d < bestHitDist) {
            bestHitDist = d;
            hitPal = wp;
          }
        }

        if (hitPal) {
          if (hitPal.isStranger) {
            soundFX.playCaptureFail();
            this.addDamagePopup(hitPal.pos, 'Defeat Strangers! Cannot catch.', '#f87171', 1.05);
            sp.vel.set(-sp.vel.x * 0.35, 6.5, -sp.vel.z * 0.35);
            sp.pos.addScaledVector(sp.vel, 0.04);
            continue;
          }
          if (hitPal.isDead || hitPal.hp <= 0) {
            soundFX.playCaptureFail();
            this.addDamagePopup(hitPal.pos, 'Defeated! Cannot catch a knocked-out creature.', '#f87171', 1.05);
            sp.vel.set(-sp.vel.x * 0.35, 6.5, -sp.vel.z * 0.35);
            sp.pos.addScaledVector(sp.vel, 0.04);
            continue;
          }

          // ALWAYS hit, absorb into sphere, wobble, and then resolve CAPTURED vs Broke Free based on HP & ball tier!
          const details = this.computeCaptureDetails(hitPal, sp.tier, playerPos);
          if (details.isBackThrow) {
            this.addDamagePopup(hitPal.pos, 'Sneak Bonus! 1.45x', '#38bdf8', 1.15);
          } else if (details.isStunned) {
            this.addDamagePopup(hitPal.pos, 'Stunned! 1.35x', '#facc15', 1.1);
          }

          const basePct = Math.round(details.chance * 100);
          const stage1Target = Math.min(
            96,
            Math.max(basePct + 10, Math.round(basePct + (100 - basePct) * 0.36))
          );

          sp.state = 'wobbling';
          sp.targetPal = hitPal;
          sp.chance = details.chance;
          sp.wobblesDone = 0;
          sp.stageDuration = 0.88;
          sp.wobbleTimer = 0.88;
          sp.stageStartPct = basePct;
          sp.stageTargetPct = stage1Target;
          sp.displayPct = basePct;
          sp.trailFadeTimer = 0.52;
          sp.beamMesh.visible = true;
          hitPal.hiddenForCapture = true;
          hitPal.rig.root.visible = false;
          // Impact flash burst + rising suction sparkle ring!
          _tmpVec.set(hitPal.pos.x, hitPal.pos.y + 1.0, hitPal.pos.z);
          this.spawnBurst(_tmpVec, SPHERES[sp.tier].color, 14);
          this.spawnBurst(_tmpVec, '#e0f2fe', 8);
          sp.pos.set(hitPal.pos.x, world.getGroundHeight(hitPal.pos.x, hitPal.pos.z) + 0.42, hitPal.pos.z);
          sp.mesh.position.copy(sp.pos);
          sp.mesh.scale.setScalar(1.28);
          sp.mesh.rotation.set(0, 0, 0);
          soundFX.playWobble(0);
        } else {
          const gy = world.getGroundHeight(sp.pos.x, sp.pos.z);
          if (sp.pos.y <= gy + 0.25) {
            if (!sp.bouncedOnce) {
              sp.bouncedOnce = true;
              sp.pos.y = gy + 0.27;
              sp.vel.y = Math.max(4.6, Math.abs(sp.vel.y) * 0.42);
              sp.vel.x *= 0.55;
              sp.vel.z *= 0.55;
              sp.mesh.position.copy(sp.pos);
              this.spawnBurst(sp.pos, SPHERES[sp.tier].color, 5);
            } else {
              sp.state = 'missed';
              sp.pos.y = gy + 0.25;
              sp.mesh.position.copy(sp.pos);
              sp.trailFadeTimer = 0.45;
              sp.wobbleTimer = 0.45;
            }
          }
        }
      } else if (sp.state === 'missed') {
        sp.wobbleTimer -= dt;
        sp.trailFadeTimer = Math.max(0, sp.trailFadeTimer - dt);
        const fadeRatio = sp.trailFadeTimer / 0.45;
        sp.trailMat.opacity = 0.72 * fadeRatio;
        sp.trailLineMat.opacity = 0.92 * fadeRatio;
        if (sp.wobbleTimer <= 0) {
          this.disposeThrownSphere(sp);
          this.spheres.splice(i, 1);
        }
      } else if (sp.state === 'wobbling' && sp.targetPal) {
        if (sp.trailFadeTimer > 0) {
          sp.trailFadeTimer = Math.max(0, sp.trailFadeTimer - dt);
          const fadeRatio = sp.trailFadeTimer / 0.48;
          sp.trailMat.opacity = 0.72 * fadeRatio;
          sp.trailLineMat.opacity = 0.92 * fadeRatio;
          if (sp.trailFadeTimer <= 0) {
            sp.trailMesh.visible = false;
            sp.trailCoreLine.visible = false;
          }
        }

        sp.wobbleTimer -= dt;
        const p = THREE.MathUtils.clamp(1 - sp.wobbleTimer / Math.max(0.01, sp.stageDuration), 0, 1);
        const eased = 1 - Math.pow(1 - p, 2.3);
        sp.displayPct = Math.round(THREE.MathUtils.lerp(sp.stageStartPct, sp.stageTargetPct, eased));

        // Silky spring-damped multi-shake pendulum + breathing scale pulse + rising glow beam
        const damp = 1 - p * 0.45;
        const shakeWave = Math.sin(p * Math.PI * 4.0);
        sp.mesh.rotation.z = shakeWave * (0.52 * damp);
        sp.mesh.rotation.x = Math.cos(p * Math.PI * 2.0) * (0.14 * damp);
        sp.mesh.position.y = sp.pos.y + Math.abs(Math.sin(p * Math.PI * 2.0)) * 0.24 + (sp.wobblesDone * 0.05);
        const pulseScale = 1 + Math.sin(elapsed * 16) * 0.06 + (1 - Math.min(1, p * 3)) * 0.22;
        sp.mesh.scale.setScalar(pulseScale);
        sp.ringMesh.scale.setScalar(1.02 + Math.abs(Math.sin(elapsed * 14)) * 0.34);
        sp.ringMesh.rotation.z = elapsed * (3.2 + sp.wobblesDone * 1.4);
        const beamMat = sp.beamMesh.material as THREE.MeshBasicMaterial;
        beamMat.opacity = 0.28 + sp.wobblesDone * 0.14 + Math.sin(elapsed * 14) * 0.1;
        sp.beamMesh.scale.set(1 + Math.sin(elapsed * 10) * 0.16, 1 + sp.wobblesDone * 0.12, 1 + Math.sin(elapsed * 10) * 0.16);
        sp.beamMesh.rotation.y += dt * (3.2 + sp.wobblesDone * 1.2);

        if (sp.wobbleTimer <= 0) {
          sp.wobblesDone++;
          const roll = Math.random();
          const perStepSurvival = Math.pow(sp.chance, 1 / 3);
          if (roll > perStepSurvival) {
            sp.targetPal.hiddenForCapture = false;
            sp.targetPal.rig.root.visible = true;
            sp.targetPal.aiState = 'aggro';
            soundFX.playCaptureFail();
            sp.state = 'escaped';
            sp.wobbleTimer = 0.72;
            sp.beamMesh.visible = false;
            _tmpVec.set(sp.pos.x, sp.pos.y + 0.5, sp.pos.z);
            this.spawnBurst(_tmpVec, '#f87171', 16);
            this.spawnBurst(_tmpVec, '#fbbf24', 8);
          } else if (sp.wobblesDone < 3) {
            sp.stageStartPct = sp.stageTargetPct;
            const basePct = Math.round(sp.chance * 100);
            sp.stageTargetPct =
              sp.wobblesDone === 1
                ? Math.min(99, Math.max(sp.stageStartPct + 10, Math.round(basePct + (100 - basePct) * 0.72)))
                : 100;
            sp.stageDuration = 0.88;
            sp.wobbleTimer = 0.88;
            sp.mesh.scale.setScalar(1.24);
            _tmpVec.set(sp.pos.x, sp.pos.y + 0.4, sp.pos.z);
            this.spawnBurst(_tmpVec, '#38bdf8', 7);
            soundFX.playWobble(sp.wobblesDone);
          } else {
            const caughtPal = sp.targetPal;
            caughtPal.hp = 0;
            caughtPal.isDead = true;
            caughtPal.deathFadeTimer = 0;
            caughtPal.hiddenForCapture = false;
            caughtPal.respawnTimer = caughtPal.isAlpha ? 75 : 12 + Math.random() * 5;
            soundFX.playCaptureSuccess();
            sp.state = 'caught';
            sp.displayPct = 100;
            sp.wobbleTimer = 0.92;
            sp.mesh.rotation.set(0, 0, 0);
            sp.mesh.scale.setScalar(1.38);
            sp.mesh.position.y = sp.pos.y + 0.55;
            (sp.beamMesh.material as THREE.MeshBasicMaterial).color.setHex(0xfde047);
            (sp.beamMesh.material as THREE.MeshBasicMaterial).opacity = 0.68;
            // Celebratory golden + cyan + white starburst fountain!
            _tmpVec.set(sp.pos.x, sp.pos.y + 0.7, sp.pos.z);
            this.spawnBurst(_tmpVec, '#facc15', 22);
            this.spawnBurst(_tmpVec, '#38bdf8', 12);
            this.spawnBurst(_tmpVec, '#ffffff', 8);
            callbacks.onPalCaptured(caughtPal);
          }
        }

        _projVec.set(sp.pos.x, sp.pos.y + 1.45, sp.pos.z).project(camera);
        if (_projVec.z < 1 && sp.targetPal) {
          const stageLabels = ['Catching...', 'Hold on...', 'Almost there!'];
          captureWobbles.push({
            id: sp.id,
            x: _projVec.x * 0.5 + 0.5,
            y: -_projVec.y * 0.5 + 0.5,
            chancePct: sp.displayPct,
            wobblesDone: Math.min(2, sp.wobblesDone),
            status: sp.state === 'caught' ? 'caught' : sp.state === 'escaped' ? 'escaped' : 'wobbling',
            speciesName: PAL_SPECIES[sp.targetPal.speciesId].name,
            stageLabel:
              sp.state === 'caught'
                ? 'CAPTURED!'
                : sp.state === 'escaped'
                ? 'Broke Free!'
                : stageLabels[Math.min(2, sp.wobblesDone)],
          });
        }
      } else if ((sp.state === 'caught' || sp.state === 'escaped') && sp.targetPal) {
        sp.wobbleTimer -= dt;
        sp.beamMesh.rotation.y += dt * 6;
        if (sp.state === 'caught') {
          const tC = 1 - Math.max(0, sp.wobbleTimer / 0.92);
          sp.mesh.scale.setScalar(THREE.MathUtils.lerp(1.38, 0.25, tC * tC));
          sp.mesh.position.y = sp.pos.y + 0.55 + Math.sin(tC * Math.PI) * 0.72;
          sp.ringMesh.scale.setScalar(1.2 + tC * 3.8);
          (sp.beamMesh.material as THREE.MeshBasicMaterial).opacity = 0.68 * (1 - tC);
        } else {
          const tE = 1 - Math.max(0, sp.wobbleTimer / 0.72);
          sp.mesh.scale.setScalar(THREE.MathUtils.lerp(1.15, 0.1, tE));
        }
        if (sp.wobbleTimer <= 0) {
          this.disposeThrownSphere(sp);
          this.spheres.splice(i, 1);
          continue;
        }
        _projVec.set(sp.pos.x, sp.pos.y + 1.45, sp.pos.z).project(camera);
        if (_projVec.z < 1) {
          captureWobbles.push({
            id: sp.id,
            x: _projVec.x * 0.5 + 0.5,
            y: -_projVec.y * 0.5 + 0.5,
            chancePct: sp.displayPct,
            wobblesDone: sp.wobblesDone,
            status: sp.state,
            speciesName: PAL_SPECIES[sp.targetPal.speciesId].name,
            stageLabel: sp.state === 'caught' ? 'CAPTURED!' : 'Broke Free!',
          });
        }
      }
    }

    // 6. Ground Loot Pickups (Auto-collect near player)
    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const ld = this.lootDrops[i];
      ld.life -= dt;
      ld.mesh.rotation.y += dt * 2.5;
      if (ld.pos.distanceTo(playerPos) < 2.6) {
        inventory[ld.kind] += ld.amount;
        soundFX.playHarvest();
        callbacks.onLootPickedUp(ld.kind, ld.amount);
        this.group.remove(ld.mesh);
        disposeNonSharedObject(ld.mesh);
        this.lootDrops.splice(i, 1);
        continue;
      }
      if (ld.life <= 0) {
        this.group.remove(ld.mesh);
        disposeNonSharedObject(ld.mesh);
        this.lootDrops.splice(i, 1);
      }
    }

    // 7. Burst Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vel.y -= 14 * dt;
      pt.pos.addScaledVector(pt.vel, dt);
      pt.mesh.position.copy(pt.pos);
      pt.mesh.scale.setScalar(Math.max(0.01, pt.life));
      if (pt.life <= 0) {
        this.group.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }

    // 8. Floating Damage Popups
    const floatingDamages: FloatingDamage[] = [];
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      pop.worldPos.y += dt * 1.4;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      _projVec.copy(pop.worldPos).project(camera);
      if (_projVec.z < 1) {
        floatingDamages.push({
          id: pop.id,
          x: _projVec.x * 0.5 + 0.5,
          y: -_projVec.y * 0.5 + 0.5,
          value: pop.value,
          color: pop.color,
          scale: pop.scale,
          tag: pop.tag,
        });
      }
    }

    return { floatingDamages, captureWobbles };
  }
}
