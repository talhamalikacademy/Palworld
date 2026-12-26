import * as THREE from 'three';
import {
  BASE_TERRITORY_RADIUS,
  BUILD_PIECES,
  BiomeKind,
  BuildPieceId,
  CRAFT_GEAR,
  CameraAngleMode,
  CraftGearId,
  CaptureWobbleUi,
  CompassMarker,
  EGG_SPECS,
  EggKind,
  FloatingDamage,
  GameHudSnapshot,
  GamePhase,
  INCUBATION_DURATION_SEC,
  IncubatorOverlayUi,
  IncubatorState,
  Inventory,
  PAL_SPECIES,
  PalCommandMode,
  PalInstance,
  PalSpeciesId,
  PlayerAppearance,
  PlayerPosture,
  QualityLevel,
  SPHERES,
  SHRINE_CONFIGS,
  STRANGER_CAMPS,
  SURVIVOR_FRIENDS,
  SphereTier,
  TECH_NODES,
  WEAPONS,
  WeaponId,
  BOSS_CAVES,
  GRAND_GROTTO,
  BossCaveConfig,
  ActiveCraftJob,
  ActiveCookJob,
  BreedingFarmState,
  ISLANDS,
  isIslandLocked,
  getCraftDurationSec,
  isBipedCrafterSpecies,
  getMaxActiveSquad,
  isSnowRingUnlocked,
  SNOW_RING_CENTER_X,
  SNOW_RING_CENTER_Z,
  SNOW_RING_INNER_R,
  getMaxBagWeight,
  computeBagWeight,
  getMaxPartySize,
  getPalAttackMultiplier,
  getPalXpRequired,
  calculatePalStats,
  computeBreedingChild,
  ElementType,
  FusionChoreoId,
} from '../types/aether';
import { RendererRig, formatWatchTime } from './RendererRig';
import { Archipelago } from './Archipelago';
import { EXPLORE_CELL_SIZE, getExploreCellKey, getSnowRingMetrics, isSnowRingZone } from './worldTerrain';
import { PlayerController } from './PlayerController';
import { ActiveWorldPal, BossUltimateEvent, PalAIManager } from './PalAI';
import { PalVisualRig, animatePalRig, createPalVisualRig } from './PalFactory';
import { BaseBuilder } from './BaseBuilder';
import { PhysicsWorld } from './PhysicsWorld';
import { getMountMovementProfile } from '../data/mountSkills';
import {
  FusionStyleSpec,
  forgeFusionPowers,
  pickUniqueFusionStyle,
  resolveFusionStyle,
} from '../data/fusionStyles';
import {
  SavedGameState,
  SaveSystem,
  createEmptyPaldeckAlphaSeen,
  createEmptyPaldeckCaught,
  createStarterSaveState,
  rollPalPassives,
  rollPassiveTraits,
} from '../services/SaveSystem';
import { SettingsManager, formatKeyCode } from '../services/SettingsManager';
import { soundFX } from '../audio/SoundFX';
import { getAreaGuideAtPos } from '../data/worldGuide';

const _throwOrigin = new THREE.Vector3();
const _throwVel = new THREE.Vector3();
const _projDir = new THREE.Vector3();
const _titleCamLook = new THREE.Vector3(-10, 5.5, 22);
const _titleCamGoal = new THREE.Vector3();
const _introCamStart = new THREE.Vector3();
const _introCamEnd = new THREE.Vector3();
const _introLookStart = new THREE.Vector3();
const _introLookEnd = new THREE.Vector3();
const _introCamCur = new THREE.Vector3();
const _introLookCur = new THREE.Vector3();

const WEAPON_ORDER: WeaponId[] = [
  'club',
  'torch',
  'axe',
  'pickaxe',
  'spear',
  'bow',
  'fire_bow',
  'shock_baton',
  'staff',
  'musket',
  'handgun',
  'assault_rifle',
  'bomb',
  'fire_bomb',
];
const SPHERE_ORDER: SphereTier[] = ['standard', 'mega', 'giga', 'ultra', 'dark', 'travel'];

function getSphereInvKey(tier: SphereTier): keyof Inventory {
  if (tier === 'standard') return 'spheresStandard';
  if (tier === 'mega') return 'spheresMega';
  if (tier === 'giga') return 'spheresGiga';
  if (tier === 'ultra') return 'spheresUltra';
  if (tier === 'dark') return 'spheresDark';
  return 'spheresTravel';
}

export class AetherGameEngine {
  private container: HTMLElement;
  private rig: RendererRig;
  private world!: Archipelago;
  private player!: PlayerController;
  private palAI!: PalAIManager;
  private baseBuilder!: BaseBuilder;
  private physics = new PhysicsWorld();
  private onHudUpdate: (hud: GameHudSnapshot) => void;

  private phase: GamePhase = 'title';
  private modalOpen = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private frameId = 0;
  private disposed = false;

  // Player Progression & Combat State
  private state: SavedGameState;
  private playerHp = 500;
  private playerMaxHp = 500;
  private playerIFrameTimer = 0;
  private calmGraceTimer = 15;
  private shield = 0;
  private maxShield = 0;
  private outOfCombatTimer = 5;
  private stamina = 100;
  private maxStamina = 100;
  private equippedSphere: SphereTier = 'standard';
  private buildMode = false;
  private demolishMode = false;
  private paintMode = false;
  private buildDefaultColor: string | null = null;
  private selectedBuildPiece: BuildPieceId = 'wood_foundation';
  private touchControlsEnabled = false;

  // Combat Combo & Charge Mechanics
  private comboStep = 1;
  private comboResetTimer = 0;
  private isHoldingLmb = false;
  private lmbHoldTimer = 0;
  private isHoldingSphereAim = false;
  private attackCooldown = 0;

  // Raid, Breeding & Death Beacon
  private raidTimer = 1350;
  private raidWarningTimer = 0;
  private raidDurationTimer = 0;
  private raidActive = false;
  private nightRaidRolledThisNight = false;
  private nightRaidDelayTimer = 10;
  private wasOverweight = false;
  private breedingTimer = 0;
  private breedingPair: {
    parentAUid: string | null;
    parentBUid: string | null;
    cakeLoaded: boolean;
    startGameHour: number | null;
    elapsedGameHours: number;
    requiredHours: number;
    readyEggSpeciesId: PalSpeciesId | null;
  } = {
    parentAUid: null,
    parentBUid: null,
    cakeLoaded: false,
    startGameHour: null,
    elapsedGameHours: 0,
    requiredHours: 3.0,
    readyEggSpeciesId: null,
  };
  private lastBreedingClockHour = -1;
  private shockImmunitySec = 0;
  private deathBeaconMesh: THREE.Group | null = null;
  private activeCraftJob: ActiveCraftJob | null = null;
  private activeCraftCost: Partial<Inventory> | null = null;
  private craftBenchWorkerUid: string | null = null;
  private activeCookJob: ActiveCookJob | null = null;
  private activeCookStationPos: { x: number; z: number } | null = null;
  private activeCookHealsKo = false;

  // Input flags
  private keys = new Set<string>();
  private jumpQueued = false;
  private dodgeQueued = false;
  private isPointerLocked = false;
  private isDraggingLook = false;
  private mouseDragDist = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private touchMoveX = 0;
  private touchMoveY = 0;

  // Ephemeral UI feedback & Wake-up Cinematic
  private statusBanner: string | null = null;
  private bannerTimer = 0;
  private introActive = false;
  private introTimer = 0;
  private introScattered = false;
  private pendingTravelTarget: string | null = null;
  private pendingTravelTimer = 0;
  private pendingTravelWarped = false;
  private missionBanner: {
    kind: 'mission' | 'completed';
    eyebrow: string;
    title: string;
    hint?: string;
    ttl: number;
  } | null = null;
  private completedFirstShrineBanner = false;
  private completedFirstPalboxBanner = false;
  private recentLoot: { id: number; text: string; ttl: number }[] = [];
  private lootSeq = 1;
  private hudEmitTimer = 0;
  private proximityTimer = 0;
  private saveTimer = 0;
  private floatingDamages: FloatingDamage[] = [];
  private captureWobbles: CaptureWobbleUi[] = [];
  private nearbyStation: GameHudSnapshot['nearbyStation'] = null;
  private nearbyShrineId: string | null = null;
  private nearbyDoorId: string | null = null;
  private nearbyChestId: string | null = null;
  private nearbyEggId: string | null = null;
  private nearbyIncubatorId: string | null = null;
  private nearbyJailCampId: string | null = null;
  private nearbyBossCave: BossCaveConfig | null = null;
  private nearbyPickupId: string | null = null;
  private nearbyPickupLabel: string | null = null;
  private nearbyPickupKind: 'map' | 'stick' | 'flint' | 'friend_bag' | 'travel_ball' | 'supply_crate' | 'gold_pouch' | null = null;
  private nearbyGuideId: string | null = null;
  private activeGuide: GameHudSnapshot['activeGuide'] = null;
  private consultedGuides = new Set<string>();
  private interactionPrompt: string | null = null;
  private torchActive = false;
  private watchRaiseTimer = 0;
  private gpsTarget: { name: string; x: number; z: number; kind?: string } | null = null;
  private sleepingInBed = false;
  private bedSleepTimer = 0;
  private bedSleepTotalSec = 30;
  private bedSleepHourRate = 0;
  private bedSleepAdvancesNight = true;
  private bedWakePos: { x: number; y: number; z: number } | null = null;
  private nightAmbushTimer = 18;
  private activeBossCave: BossCaveConfig | null = null;
  private bossCaveReturnPos: { x: number; y: number; z: number } | null = null;
  private pendingBossCavePrompt: BossCaveConfig | null = null;
  private dismissedCaveId: string | null = null;
  private inGrotto = false;
  private grottoReturnPos: { x: number; y: number; z: number } | null = null;
  private activeSquadUids: string[] = [];
  private snowColdDmgTimer = 0;
  private snowBarrierWarnTimer = 0;
  private mountedPalUid: string | null = null;
  private mountedSpeciesId: PalSpeciesId | null = null;
  private mountedSlamTimer = 0;
  private mountedSlamImpactDone = false;
  private cameraShakeTimer = 0;
  private tipCycleTimer = 0;
  private tipCycleIdx = 0;
  private tipLastUrgentKey = '';
  private fusionScene: {
    timer: number;
    duration: number;
    center: THREE.Vector3;
    parentARig: PalVisualRig;
    parentBRig: PalVisualRig;
    resultRig: PalVisualRig;
    ringMesh: THREE.Mesh;
    haloMesh: THREE.Mesh;
    flashRing: THREE.Mesh;
    shockRing2: THREE.Mesh;
    beamPillar: THREE.Mesh;
    orbs: THREE.Mesh[];
    group: THREE.Group;
    parentAName: string;
    parentBName: string;
    resultName: string;
    resultLevel: number;
    resultStars: number;
    resultColor: string;
    accentColor: string;
    impactColor: string;
    styleTitle: string;
    choreo: FusionChoreoId;
    choreoLabel: string;
    primaryElement: ElementType;
    secondaryElement: ElementType;
    newSkillNames: string[];
    ringTiltX: number;
    ringTiltZ: number;
    orbitSpeed: number;
    levelBonus: number;
    mergedSoundPlayed: boolean;
  } | null = null;
  private bossCinematic: {
    timer: number;
    chargeDuration: number;
    launchEnd: number;
    totalDuration: number;
    event: BossUltimateEvent;
    vfxGroup: THREE.Group;
    buildupCore: THREE.Mesh;
    buildupShell: THREE.Mesh;
    orbitParts: THREE.Object3D[];
    groundChargeRing: THREE.Mesh;
    launchTailCone: THREE.Mesh;
    launchTrailRings: THREE.Mesh[];
    impactRing1: THREE.Mesh;
    impactRing2: THREE.Mesh;
    impactRing3: THREE.Mesh;
    impactDome: THREE.Mesh;
    impactPillar: THREE.Mesh;
    impactTriggered: boolean;
    launchStart: THREE.Vector3;
    powerPos: THREE.Vector3;
    prevPowerPos: THREE.Vector3;
    prevFov: number;
  } | null = null;
  private readonly _bossCamGoal = new THREE.Vector3();
  private readonly _bossCamLook = new THREE.Vector3();
  private readonly _bossCamLookCur = new THREE.Vector3();
  private readonly _bossTmpVec = new THREE.Vector3();
  private initialWorldFresh = true;
  private nearbyRidePalName: string | null = null;
  private companionKoTimer = 0;
  private exploredSet = new Set<string>();
  private lastExploreCellKey = '';
  private cachedExploredCells: string[] = [];
  private exploredCacheLen = -1;
  private mapMetaDirty = true;
  private cachedMapMetaAt = -10;
  private cachedAlphaPositions: GameHudSnapshot['alphaPositions'] = [];
  private cachedStrangerCamps: GameHudSnapshot['strangerCamps'] = [];
  private cachedWorldChests: GameHudSnapshot['worldChests'] = [];
  private cachedWorldEggs: GameHudSnapshot['worldEggs'] = [];
  private readonly _hudProjVec = new THREE.Vector3();
  private readonly _previewAnchorVec = new THREE.Vector3();
  private idleSaveTimer: number | null = null;
  private cachedBaseBedsCount = 0;
  private cachedNearWarmHeal = false;
  private cachedHasBreedingFarm = false;

  // Bound DOM listeners
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: (e: MouseEvent) => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onPointerLockChangeBound: () => void;
  private onResizeBound: () => void;
  private onVisibilityChangeBound: () => void;
  private onWindowBlurBound: () => void;
  private onPageHideBound: () => void;

  public static async createAsync(
    container: HTMLElement,
    onHudUpdate: (hud: GameHudSnapshot) => void,
    onProgress?: (pct: number, label: string) => void
  ): Promise<AetherGameEngine> {
    const yieldFrame = () =>
      new Promise<void>((resolve) => {
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => window.setTimeout(resolve, 0));
        } else {
          window.setTimeout(resolve, 0);
        }
      });

    onProgress?.(18, 'Starting 3D renderer...');
    await yieldFrame();
    const engine = new AetherGameEngine(container, onHudUpdate, true);

    onProgress?.(44, 'Loading 5-mile starting area...');
    await yieldFrame();
    engine.world = new Archipelago(engine.rig.scene, engine.rig.skyUniforms.uSunDir.value);

    onProgress?.(66, 'Setting up explorer & camp...');
    await yieldFrame();
    engine.player = new PlayerController(engine.rig.scene);
    engine.baseBuilder = new BaseBuilder(engine.rig.scene);

    onProgress?.(82, 'Spawning nearby creatures...');
    await yieldFrame();
    engine.palAI = new PalAIManager(engine.rig.scene, engine.world);
    engine.wirePalAICallbacks();
    const isLowSpec = engine.state.quality === 'low' || engine.touchControlsEnabled;
    engine.world.setStreamingQuality(isLowSpec);
    engine.palAI.setQualityMode(isLowSpec);

    onProgress?.(94, 'Applying saved progress...');
    await yieldFrame();
    engine.applySavedStateToWorld(engine.state);
    engine.attachInputListeners();
    engine.emitHudSnapshot();

    onProgress?.(100, 'Ready!');
    await yieldFrame();
    engine.loop();
    return engine;
  }

  constructor(container: HTMLElement, onHudUpdate: (hud: GameHudSnapshot) => void, deferInit = false) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    this.state = SaveSystem.load() ?? createStarterSaveState();
    this.touchControlsEnabled =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);

    this.rig = new RendererRig(container);
    this.rig.applyQuality(this.state.quality);

    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onMouseDownBound = this.handleMouseDown.bind(this);
    this.onMouseUpBound = this.handleMouseUp.bind(this);
    this.onMouseMoveBound = this.handleMouseMove.bind(this);
    this.onWheelBound = this.handleWheel.bind(this);
    this.onContextMenuBound = (e: MouseEvent) => e.preventDefault();
    this.onPointerLockChangeBound = () => {
      this.isPointerLocked = document.pointerLockElement === this.rig.renderer.domElement;
    };
    this.onResizeBound = () => {
      this.rig.resize(
        this.container.clientWidth || window.innerWidth,
        this.container.clientHeight || window.innerHeight
      );
    };
    this.onVisibilityChangeBound = () => {
      if (document.hidden) {
        this.resetTransientInputs();
        if (this.phase === 'playing') {
          this.persistState();
        }
      }
    };
    this.onWindowBlurBound = () => {
      this.resetTransientInputs();
    };
    this.onPageHideBound = () => {
      this.resetTransientInputs();
      this.persistState();
    };

    if (deferInit) return;

    this.world = new Archipelago(this.rig.scene, this.rig.skyUniforms.uSunDir.value);
    this.player = new PlayerController(this.rig.scene);
    this.baseBuilder = new BaseBuilder(this.rig.scene);
    this.palAI = new PalAIManager(this.rig.scene, this.world);
    this.wirePalAICallbacks();
    const isLowSpec = this.state.quality === 'low' || this.touchControlsEnabled;
    this.world.setStreamingQuality(isLowSpec);
    this.palAI.setQualityMode(isLowSpec);

    this.applySavedStateToWorld(this.state);
    this.attachInputListeners();
    this.emitHudSnapshot();
    this.loop();
  }

  private wirePalAICallbacks() {
    this.palAI.onExplosion = (pos, radius) => {
      if (this.bossCinematic) return;
      const dist = this.player.position.distanceTo(pos);
      if (dist < Math.max(24, radius * 5.2)) {
        const falloff = 1 - Math.min(1, dist / Math.max(24, radius * 5.2));
        this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.25 + falloff * 0.35);
      }
    };
    this.palAI.onBossUltimate = (ev) => {
      if (this.phase !== 'playing' || this.fusionScene) return;
      this.startBossCinematic(ev);
    };
  }

  private startBossCinematic(ev: BossUltimateEvent) {
    this.clearBossCinematic();
    const power = ev.power;
    const primaryCol = new THREE.Color(power.primaryHex);
    const secondaryCol = new THREE.Color(power.secondaryHex);
    const coreCol = new THREE.Color(power.coreHex);

    const vfxGroup = new THREE.Group();
    const buildupCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 22, 18),
      new THREE.MeshBasicMaterial({
        color: coreCol,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const buildupShell = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 20, 16),
      new THREE.MeshBasicMaterial({
        color: primaryCol,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        wireframe: power.buildupKind === 'void_orb' || power.buildupKind === 'storm_clouds',
      })
    );
    vfxGroup.add(buildupCore, buildupShell);

    const orbitParts: THREE.Object3D[] = [];
    const secMat = new THREE.MeshBasicMaterial({
      color: secondaryCol,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const priMat = new THREE.MeshBasicMaterial({
      color: primaryCol,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    if (power.buildupKind === 'wind_sphere' || power.buildupKind === 'tidal_spiral') {
      for (let i = 0; i < 4; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.9 + i * 0.45, 0.08 + i * 0.015, 6, 36),
          i % 2 === 0 ? priMat : secMat
        );
        ring.rotation.set(i * 0.85, i * 1.1, i * 0.4);
        vfxGroup.add(ring);
        orbitParts.push(ring);
      }
      for (let i = 0; i < 8; i++) {
        const streak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.5, 6), secMat);
        streak.userData.ang = (i / 8) * Math.PI * 2;
        streak.userData.rad = 3.2;
        vfxGroup.add(streak);
        orbitParts.push(streak);
      }
    } else if (power.buildupKind === 'storm_clouds') {
      const darkCloudMat = new THREE.MeshBasicMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      });
      for (let i = 0; i < 6; i++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 + (i % 2) * 0.45, 0), darkCloudMat);
        puff.userData.ang = (i / 6) * Math.PI * 2;
        puff.userData.rad = 2.6 + (i % 2) * 0.6;
        puff.userData.yOff = 0.8 + (i % 2) * 0.4;
        vfxGroup.add(puff);
        orbitParts.push(puff);
      }
      for (let i = 0; i < 6; i++) {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 2.2, 5), secMat);
        bolt.userData.ang = (i / 6) * Math.PI * 2;
        bolt.userData.rad = 2.0;
        vfxGroup.add(bolt);
        orbitParts.push(bolt);
      }
    } else if (power.buildupKind === 'void_orb') {
      for (let i = 0; i < 3; i++) {
        const halo = new THREE.Mesh(new THREE.TorusGeometry(2.1 + i * 0.55, 0.1, 8, 42), i === 0 ? secMat : priMat);
        halo.rotation.set(i * 1.05, i * 0.7, 0);
        vfxGroup.add(halo);
        orbitParts.push(halo);
      }
      for (let i = 0; i < 10; i++) {
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), i % 2 === 0 ? priMat : secMat);
        shard.userData.ang = (i / 10) * Math.PI * 2;
        shard.userData.rad = 3.8;
        shard.userData.yOff = ((i % 3) - 1) * 1.0;
        vfxGroup.add(shard);
        orbitParts.push(shard);
      }
    } else if (power.buildupKind === 'solar_core' || power.buildupKind === 'dragon_helix') {
      for (let i = 0; i < 2; i++) {
        const flare = new THREE.Mesh(new THREE.TorusGeometry(2.05 + i * 0.55, 0.12, 8, 38), i === 0 ? priMat : secMat);
        flare.rotation.x = Math.PI * 0.5 + i * 0.9;
        vfxGroup.add(flare);
        orbitParts.push(flare);
      }
      for (let i = 0; i < 10; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.9, 6), i % 2 === 0 ? secMat : priMat);
        spike.userData.ang = (i / 10) * Math.PI * 2;
        spike.userData.rad = 2.6;
        vfxGroup.add(spike);
        orbitParts.push(spike);
      }
    } else {
      // frost_crown, boulder_ring, blossom_vortex
      const shardGeo =
        power.buildupKind === 'boulder_ring'
          ? new THREE.DodecahedronGeometry(0.45, 0)
          : power.buildupKind === 'frost_crown'
          ? new THREE.ConeGeometry(0.28, 1.85, 5)
          : new THREE.OctahedronGeometry(0.32, 0);
      for (let i = 0; i < 10; i++) {
        const s = new THREE.Mesh(shardGeo, i % 2 === 0 ? priMat : secMat);
        s.userData.ang = (i / 10) * Math.PI * 2;
        s.userData.rad = 3.1;
        s.userData.yOff = Math.sin(i * 1.4) * 1.1;
        vfxGroup.add(s);
        orbitParts.push(s);
      }
      const crownRing = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.08, 6, 36), secMat);
      crownRing.rotation.x = Math.PI * 0.5;
      vfxGroup.add(crownRing);
      orbitParts.push(crownRing);
    }

    const impactRing1 = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 1.0, 48),
      new THREE.MeshBasicMaterial({
        color: primaryCol,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    impactRing1.rotation.x = -Math.PI * 0.5;
    impactRing1.visible = false;

    const impactRing2 = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.85, 48),
      new THREE.MeshBasicMaterial({
        color: secondaryCol,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    impactRing2.rotation.x = -Math.PI * 0.5;
    impactRing2.visible = false;

    const impactPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 2.3, 28, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color: coreCol,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    impactPillar.visible = false;

    const groundChargeRing = new THREE.Mesh(
      new THREE.RingGeometry(2.2, 4.6, 56),
      new THREE.MeshBasicMaterial({
        color: primaryCol,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    groundChargeRing.rotation.x = -Math.PI * 0.5;
    groundChargeRing.position.set(ev.bossPos.x, ev.bossPos.y + 0.25, ev.bossPos.z);

    // Massive elongated plasma energy tail cone + trailing shockwave rings attached during launch
    const launchTailCone = new THREE.Mesh(
      new THREE.ConeGeometry(1.75, 11.5, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color: secondaryCol,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    launchTailCone.visible = false;

    const launchTrailRings: THREE.Mesh[] = [];
    for (let ti = 0; ti < 3; ti++) {
      const tr = new THREE.Mesh(
        new THREE.TorusGeometry(1.6 + ti * 0.55, 0.14 - ti * 0.025, 8, 36),
        new THREE.MeshBasicMaterial({
          color: ti % 2 === 0 ? coreCol : primaryCol,
          transparent: true,
          opacity: 0.8 - ti * 0.18,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      tr.visible = false;
      this.rig.scene.add(tr);
      launchTrailRings.push(tr);
    }

    const impactRing3 = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1.0, 56),
      new THREE.MeshBasicMaterial({
        color: coreCol,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    impactRing3.rotation.x = -Math.PI * 0.5;
    impactRing3.visible = false;

    const impactDome = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshBasicMaterial({
        color: primaryCol,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    impactDome.visible = false;

    this.rig.scene.add(
      vfxGroup,
      groundChargeRing,
      launchTailCone,
      impactRing1,
      impactRing2,
      impactRing3,
      impactDome,
      impactPillar
    );

    const launchStart = ev.bossPos.clone();
    launchStart.y += power.chargeOrigin === 'sky' ? 10.5 : power.chargeOrigin === 'head' ? 5.6 : 4.2;

    this._bossCamLookCur.copy(launchStart);

    this.bossCinematic = {
      timer: 0,
      chargeDuration: 1.75,
      launchEnd: 2.75,
      totalDuration: 3.65,
      event: ev,
      vfxGroup,
      buildupCore,
      buildupShell,
      orbitParts,
      groundChargeRing,
      launchTailCone,
      launchTrailRings,
      impactRing1,
      impactRing2,
      impactRing3,
      impactDome,
      impactPillar,
      impactTriggered: false,
      launchStart,
      powerPos: launchStart.clone(),
      prevPowerPos: launchStart.clone(),
      prevFov: this.rig.camera.fov,
    };
    this.keys.clear();
    this.jumpQueued = false;
    this.dodgeQueued = false;
    this.emitHudSnapshot();
  }

  private clearBossCinematic() {
    const bc = this.bossCinematic;
    if (!bc) return;
    const boss = this.palAI.getWorldPalByUid(bc.event.bossUid);
    if (boss) {
      boss.rig.bodyPivot.rotation.set(0, 0, 0);
      boss.rig.bodyPivot.position.x = 0;
      boss.rig.headPivot.rotation.set(0, 0, 0);
      if (boss.rig.leftArm) boss.rig.leftArm.rotation.set(0, 0, 0);
      if (boss.rig.rightArm) boss.rig.rightArm.rotation.set(0, 0, 0);
      if (boss.rig.leftWing) boss.rig.leftWing.rotation.set(0, 0, 0);
      if (boss.rig.rightWing) boss.rig.rightWing.rotation.set(0, 0, 0);
    }
    const disposeObj = (obj: THREE.Object3D) => {
      const disposedMats = new Set<THREE.Material>();
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry?.dispose();
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            if (m && !disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          });
        }
      });
      this.rig.scene.remove(obj);
    };
    disposeObj(bc.vfxGroup);
    disposeObj(bc.groundChargeRing);
    disposeObj(bc.launchTailCone);
    bc.launchTrailRings.forEach((tr) => disposeObj(tr));
    disposeObj(bc.impactRing1);
    disposeObj(bc.impactRing2);
    disposeObj(bc.impactRing3);
    disposeObj(bc.impactDome);
    disposeObj(bc.impactPillar);
    this.rig.camera.fov = bc.prevFov;
    this.rig.camera.updateProjectionMatrix();
    this.bossCinematic = null;
  }

  private updateBossCinematicVisuals(baseDt: number) {
    const bc = this.bossCinematic;
    if (!bc) return;
    const { event: ev, chargeDuration, launchEnd, totalDuration } = bc;
    const power = ev.power;
    const boss = this.palAI.getWorldPalByUid(ev.bossUid);
    const liveBossPos = boss ? boss.pos : ev.bossPos;
    const faceYaw = Math.atan2(ev.targetPos.x - liveBossPos.x, ev.targetPos.z - liveBossPos.z);
    if (boss && bc.timer < launchEnd) {
      boss.yaw = faceYaw;
      boss.rig.root.rotation.y = faceYaw;
    }

    // Compute dynamic origin in front of/above the live boss rig
    const sinY = Math.sin(faceYaw);
    const cosY = Math.cos(faceYaw);
    const fwdOff = power.chargeOrigin === 'head' ? 2.4 : power.chargeOrigin === 'hands' ? 2.8 : power.chargeOrigin === 'chest' ? 1.8 : 0.4;
    const heightOff = power.chargeOrigin === 'sky' ? 10.2 : power.chargeOrigin === 'head' ? 5.2 : power.chargeOrigin === 'hands' ? 3.8 : 3.4;
    const chargePos = this._bossTmpVec.set(
      liveBossPos.x + sinY * fwdOff,
      liveBossPos.y + heightOff,
      liveBossPos.z + cosY * fwdOff
    );

    if (bc.timer < chargeDuration) {
      const p = THREE.MathUtils.clamp(bc.timer / Math.max(0.05, chargeDuration), 0, 1);
      const easeOut = 1 - Math.pow(1 - p, 2.2);
      bc.launchStart.copy(chargePos);
      bc.powerPos.copy(chargePos);
      bc.vfxGroup.visible = true;
      bc.vfxGroup.position.copy(chargePos);
      const orbScale = 0.25 + easeOut * 1.45;
      bc.buildupCore.scale.setScalar(orbScale * (0.94 + Math.sin(bc.timer * 22) * 0.08));
      bc.buildupShell.scale.setScalar(orbScale * (1.1 + Math.sin(bc.timer * 14) * 0.12));
      bc.buildupShell.rotation.y += baseDt * (2.6 + p * 7.5);
      bc.buildupShell.rotation.x += baseDt * 1.8;

      for (let i = 0; i < bc.orbitParts.length; i++) {
        const part = bc.orbitParts[i];
        const baseAng = (part.userData.ang as number | undefined) ?? 0;
        if (part.userData.rad !== undefined) {
          const ang = baseAng + bc.timer * (3.2 + p * 7.5);
          const rad = (part.userData.rad as number) * (1.35 - easeOut * 0.85);
          const yOff = (part.userData.yOff as number | undefined) ?? Math.sin(ang * 2) * 0.65;
          part.position.set(Math.cos(ang) * rad, yOff * (1.1 - easeOut * 0.55), Math.sin(ang) * rad);
          part.rotation.set(ang, ang * 1.4, p * 2.5);
          part.lookAt(chargePos);
        } else {
          part.rotation.z += baseDt * (3.5 + p * 8.0);
          part.rotation.y += baseDt * (2.2 + p * 5.0);
          part.scale.setScalar(0.75 + (1 - easeOut * 0.25) * 0.7);
        }
      }

      // Live heroic boss charge pose — arms/wings open, rear up, lean/spin
      if (boss) {
        const r = boss.rig;
        const pulse = Math.sin(bc.timer * 14) * 0.06;
        if (power.castPose === 'rear_up') {
          r.bodyPivot.rotation.set(-0.42 * easeOut + pulse, 0, 0);
          r.headPivot.rotation.set(-0.35 * easeOut, 0, 0);
          if (r.leftArm) r.leftArm.rotation.set(-0.9 * easeOut, 0, -0.75 * easeOut);
          if (r.rightArm) r.rightArm.rotation.set(-0.9 * easeOut, 0, 0.75 * easeOut);
          if (r.leftWing) r.leftWing.rotation.set(0, 0, 0.85 * easeOut);
          if (r.rightWing) r.rightWing.rotation.set(0, 0, -0.85 * easeOut);
        } else if (power.castPose === 'arms_wide') {
          r.bodyPivot.rotation.set(-0.18 * easeOut + pulse, 0, 0);
          r.headPivot.rotation.set(-0.22 * easeOut, Math.sin(bc.timer * 6) * 0.14, 0);
          if (r.leftArm) r.leftArm.rotation.set(-0.4 * easeOut, 0, -1.25 * easeOut);
          if (r.rightArm) r.rightArm.rotation.set(-0.4 * easeOut, 0, 1.25 * easeOut);
          if (r.leftWing) r.leftWing.rotation.set(0, 0, 1.05 * easeOut);
          if (r.rightWing) r.rightWing.rotation.set(0, 0, -1.05 * easeOut);
        } else if (power.castPose === 'head_charge') {
          r.bodyPivot.rotation.set(0.28 * easeOut + pulse, 0, 0);
          r.headPivot.rotation.set(0.24 * easeOut, 0, 0);
          if (r.leftArm) r.leftArm.rotation.set(0.5 * easeOut, 0, -0.55 * easeOut);
          if (r.rightArm) r.rightArm.rotation.set(0.5 * easeOut, 0, 0.55 * easeOut);
          if (r.leftWing) r.leftWing.rotation.set(0, 0.35 * easeOut, 0.65 * easeOut);
          if (r.rightWing) r.rightWing.rotation.set(0, -0.35 * easeOut, -0.65 * easeOut);
        } else if (power.castPose === 'slam_ground') {
          const coil = Math.sin(p * Math.PI * 0.85);
          r.bodyPivot.rotation.set(-0.35 * coil + pulse, 0, 0);
          r.headPivot.rotation.set(-0.25 * coil, 0, 0);
          if (r.leftArm) r.leftArm.rotation.set(-1.35 * coil, 0, -0.35 * coil);
          if (r.rightArm) r.rightArm.rotation.set(-1.35 * coil, 0, 0.35 * coil);
        } else {
          // spin_cast
          r.bodyPivot.rotation.set(-0.14 * easeOut, p * Math.PI * 2, 0);
          r.headPivot.rotation.set(-0.15 * easeOut, 0, 0);
          if (r.leftArm) r.leftArm.rotation.set(-0.6 * easeOut, 0, -1.0 * easeOut);
          if (r.rightArm) r.rightArm.rotation.set(-0.6 * easeOut, 0, 1.0 * easeOut);
        }
        r.legs.forEach((leg, idx) => {
          const spread = idx % 2 === 0 ? -0.35 * easeOut : 0.35 * easeOut;
          leg.rotation.set(spread * 0.65, 0, spread * 0.35);
        });
      }
      // Subtle FOV tighten for charge tension
      const goalFov = bc.prevFov - easeOut * 10;
      this.rig.camera.fov = THREE.MathUtils.lerp(this.rig.camera.fov, goalFov, Math.min(1, baseDt * 5));
      this.rig.camera.updateProjectionMatrix();
    } else if (bc.timer < launchEnd) {
      const lp = THREE.MathUtils.clamp((bc.timer - chargeDuration) / Math.max(0.05, launchEnd - chargeDuration), 0, 1);
      const easeIn = lp * lp * 0.45 + lp * 0.55;
      bc.powerPos.lerpVectors(bc.launchStart, ev.targetPos, easeIn);
      if (power.releaseKind === 'meteor_drop') {
        bc.powerPos.y += Math.sin(lp * Math.PI) * 14.0;
      } else if (power.releaseKind === 'sky_strike') {
        if (lp < 0.35) {
          bc.powerPos.set(
            THREE.MathUtils.lerp(bc.launchStart.x, ev.targetPos.x, 0.2),
            bc.launchStart.y + lp * 28,
            THREE.MathUtils.lerp(bc.launchStart.z, ev.targetPos.z, 0.2)
          );
        } else {
          const sp = (lp - 0.35) / 0.65;
          bc.powerPos.set(ev.targetPos.x, ev.targetPos.y + (1 - sp * sp) * 18.5, ev.targetPos.z);
        }
      } else if (power.releaseKind === 'projectile_hurl') {
        bc.powerPos.y += Math.sin(lp * Math.PI) * 4.2;
      } else if (power.releaseKind === 'vortex_rush') {
        bc.powerPos.y = Math.max(ev.targetPos.y + 1.8, bc.powerPos.y - lp * 1.2);
      } else {
        // beam_sweep
        bc.powerPos.y += Math.sin(lp * Math.PI) * 1.4;
      }
      bc.vfxGroup.position.copy(bc.powerPos);
      bc.buildupCore.scale.setScalar(1.65 + lp * 0.9);
      bc.buildupShell.scale.setScalar(2.1 + lp * 1.2);
      bc.buildupShell.rotation.y += baseDt * 12;
      bc.buildupShell.rotation.x += baseDt * 9;
      for (let i = 0; i < bc.orbitParts.length; i++) {
        bc.orbitParts[i].rotation.z += baseDt * 14;
      }

      // Snap boss forward into powerful throw/strike release follow-through
      if (boss) {
        const r = boss.rig;
        const thrust = Math.sin(Math.min(1, lp * 1.8) * Math.PI * 0.5);
        r.bodyPivot.rotation.set(0.46 * thrust, 0, 0);
        r.headPivot.rotation.set(0.2 * thrust, 0, 0);
        if (r.leftArm) r.leftArm.rotation.set(-1.15 * thrust, 0, -0.25);
        if (r.rightArm) r.rightArm.rotation.set(-1.15 * thrust, 0, 0.25);
        if (r.leftWing) r.leftWing.rotation.set(0.4 * thrust, 0, -0.35 * thrust);
        if (r.rightWing) r.rightWing.rotation.set(0.4 * thrust, 0, 0.35 * thrust);
      }
      // Show blazing energy tail cone + 3 trailing shock rings streaming behind the launched shot
      const velDir = this._bossTmpVec.copy(bc.powerPos).sub(bc.prevPowerPos);
      if (velDir.lengthSq() > 0.0001) {
        velDir.normalize();
        bc.launchTailCone.visible = true;
        bc.launchTailCone.position.copy(bc.powerPos).addScaledVector(velDir, -5.2);
        bc.launchTailCone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), velDir);
        bc.launchTailCone.scale.set(0.95 + lp * 0.55, 0.9 + lp * 0.65, 0.95 + lp * 0.55);
        bc.launchTrailRings.forEach((tr, ti) => {
          tr.visible = true;
          tr.position.copy(bc.powerPos).addScaledVector(velDir, -(1.8 + ti * 2.4));
          tr.lookAt(bc.powerPos);
          tr.scale.setScalar(0.85 + Math.sin(bc.timer * 10 + ti) * 0.14 + lp * 0.45);
          (tr.material as THREE.MeshBasicMaterial).opacity = (0.82 - ti * 0.2) * (1 - lp * 0.25);
        });
      }
      bc.prevPowerPos.copy(bc.powerPos);
      bc.groundChargeRing.scale.setScalar(Math.max(0.2, 2.2 - lp * 1.4));
      (bc.groundChargeRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.55 * (1 - lp * 1.3));

      const goalFov = bc.prevFov + 3.5 * lp;
      this.rig.camera.fov = THREE.MathUtils.lerp(this.rig.camera.fov, goalFov, 1 - Math.exp(-5.0 * baseDt));
      this.rig.camera.updateProjectionMatrix();
    } else {
      const ip = THREE.MathUtils.clamp((bc.timer - launchEnd) / Math.max(0.05, totalDuration - launchEnd), 0, 1);
      const easeOut = 1 - Math.pow(1 - ip, 2.4);
      if (!bc.impactTriggered) {
        bc.impactTriggered = true;
        // Zero jarring camera shake — pure smooth power expansion!
        bc.vfxGroup.visible = false;
        bc.groundChargeRing.visible = false;
        bc.launchTailCone.visible = false;
        bc.launchTrailRings.forEach((tr) => {
          tr.visible = false;
        });
        bc.impactRing1.visible = true;
        bc.impactRing2.visible = true;
        bc.impactRing3.visible = true;
        bc.impactDome.visible = true;
        bc.impactPillar.visible = true;
        bc.impactRing1.position.set(ev.targetPos.x, ev.targetPos.y + 0.35, ev.targetPos.z);
        bc.impactRing2.position.set(ev.targetPos.x, ev.targetPos.y + 0.55, ev.targetPos.z);
        bc.impactRing3.position.set(ev.targetPos.x, ev.targetPos.y + 0.78, ev.targetPos.z);
        bc.impactDome.position.set(ev.targetPos.x, ev.targetPos.y + 0.1, ev.targetPos.z);
        bc.impactPillar.position.set(ev.targetPos.x, ev.targetPos.y + 13.5, ev.targetPos.z);
      }
      const maxR = Math.max(7, ev.aoeRadius);
      bc.impactRing1.scale.setScalar(1 + easeOut * maxR * 1.15);
      bc.impactRing2.scale.setScalar(0.8 + easeOut * maxR * 1.48);
      bc.impactRing3.scale.setScalar(0.5 + easeOut * maxR * 0.92);
      bc.impactDome.scale.setScalar(1.2 + easeOut * maxR * 0.85);
      (bc.impactRing1.material as THREE.MeshBasicMaterial).opacity = (1 - ip) * 0.9;
      (bc.impactRing2.material as THREE.MeshBasicMaterial).opacity = (1 - ip) * 0.72;
      (bc.impactRing3.material as THREE.MeshBasicMaterial).opacity = (1 - ip) * 0.85;
      (bc.impactDome.material as THREE.MeshBasicMaterial).opacity = (1 - ip) * 0.34;
      bc.impactPillar.scale.set(1 + easeOut * 2.4, 1, 1 + easeOut * 2.4);
      (bc.impactPillar.material as THREE.MeshBasicMaterial).opacity = (1 - ip) * 0.82;

      // Return boss posture smoothly
      if (boss) {
        const settle = 1 - easeOut;
        boss.rig.bodyPivot.rotation.set(0.32 * settle, 0, 0);
        boss.rig.headPivot.rotation.set(0.1 * settle, 0, 0);
      }
      this.rig.camera.fov = THREE.MathUtils.lerp(this.rig.camera.fov, bc.prevFov, 1 - Math.exp(-4.0 * baseDt));
      this.rig.camera.updateProjectionMatrix();
    }
  }

  private attachInputListeners() {
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('blur', this.onWindowBlurBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    document.addEventListener('visibilitychange', this.onVisibilityChangeBound);
    window.addEventListener('pagehide', this.onPageHideBound);
    window.addEventListener('beforeunload', this.onPageHideBound);

    const canvas = this.rig.renderer.domElement;
    canvas.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    canvas.addEventListener('wheel', this.onWheelBound, { passive: true });
    canvas.addEventListener('contextmenu', this.onContextMenuBound);
  }

  private syncOuterWorldIfNeeded(px: number, pz: number, force = false) {
    const worldLoaded = this.world.ensureDistantWorldLoaded(px, pz, force);
    const palsLoaded = this.palAI.ensureOuterIslandPalsLoaded(
      this.world,
      px,
      pz,
      force,
      !force && this.world.didWorkThisFrame()
    );
    if (worldLoaded) {
      this.world.shrines.forEach((s) =>
        this.world.setShrineDiscovered(s.id, this.state.discoveredShrines.includes(s.id))
      );
      this.world.strangerJails.forEach((j) =>
        this.world.setJailOpened(j.campId, this.state.openedJails.includes(j.campId))
      );
      this.world.worldChests.forEach((c) =>
        this.world.setChestOpened(c.id, this.state.openedChests.includes(c.id))
      );
      this.world.worldEggs.forEach((eg) =>
        this.world.setEggCollected(eg.id, this.state.collectedEggs.includes(eg.id))
      );
      this.mapMetaDirty = true;
    }
    if (palsLoaded) {
      this.mapMetaDirty = true;
    }
  }

  private syncDeathBeaconMesh() {
    if (this.deathBeaconMesh) {
      this.rig.scene.remove(this.deathBeaconMesh);
      this.deathBeaconMesh = null;
    }
    const db = this.state.deathBeacon;
    if (!db) return;

    const g = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.72, 26, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 13;

    const chest = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
      })
    );
    chest.position.y = 0.85;
    g.add(beam, chest);
    g.position.set(db.x, db.y, db.z);
    this.rig.scene.add(g);
    this.deathBeaconMesh = g;
  }

  private getArmorBonusHp(): number {
    if (this.state.ownedGear.includes('metal_armor')) return 160 + (this.state.ownedGear.includes('winter_boots') ? 45 : 0);
    if (this.state.ownedGear.includes('cold_suit')) return 120 + (this.state.ownedGear.includes('winter_boots') ? 45 : 0);
    if (this.state.ownedGear.includes('pelt_armor')) return 90 + (this.state.ownedGear.includes('winter_boots') ? 45 : 0);
    if (this.state.ownedGear.includes('cloth_armor')) return 40;
    return 0;
  }

  private getPlayerDefense(): number {
    const armorDef = this.state.ownedGear.includes('metal_armor')
      ? 32
      : this.state.ownedGear.includes('pelt_armor')
      ? 18
      : this.state.ownedGear.includes('cloth_armor')
      ? 8
      : 0;
    return 10 + armorDef;
  }

  private computePlayerMaxHp(): number {
    return (
      500 +
      this.state.playerStats.hpBonus * 45 +
      (this.state.playerLevel - 1) * 25 +
      this.getArmorBonusHp()
    );
  }

  private applySavedStateToWorld(saved: SavedGameState) {
    this.state = saved;
    this.state.pals = (saved.pals || []).filter((p) => Boolean(PAL_SPECIES[p.speciesId]));
    const partyLen = this.state.pals.filter((p) => p.slot === 'party').length;
    this.state.activePartyIndex =
      partyLen > 0 ? Math.min(this.state.activePartyIndex || 0, partyLen - 1) : 0;

    const nextCaught = createEmptyPaldeckCaught();
    const nextAlpha = createEmptyPaldeckAlphaSeen();
    for (const id of Object.keys(nextCaught) as PalSpeciesId[]) {
      nextCaught[id] = saved.paldeckCaught?.[id] ?? 0;
      nextAlpha[id] = Boolean(saved.paldeckAlphaSeen?.[id]);
    }
    this.state.paldeckCaught = nextCaught;
    this.state.paldeckAlphaSeen = nextAlpha;

    if (typeof this.state.playerHunger !== 'number') {
      this.state.playerHunger = 100;
    }
    this.playerMaxHp = this.computePlayerMaxHp();
    this.playerHp = this.playerMaxHp;
    this.playerIFrameTimer = 0;
    this.calmGraceTimer = 15;
    this.maxShield = saved.unlockedTech.includes('tech_shield') ? 60 : 0;
    this.shield = this.maxShield;
    this.maxStamina = 100 + saved.playerStats.staminaBonus * 20;
    this.stamina = this.maxStamina;

    if (!this.state.deviceId) this.state.deviceId = saved.deviceId || 'wb-local-device';
    if (!this.state.worldSeed) this.state.worldSeed = 482913;
    if (!this.state.survivorId) this.state.survivorId = 'kael';
    this.state.hasMap = Boolean(this.state.hasMap);
    this.state.isLegInjured = false;
    this.state.campFireLit = Boolean(this.state.campFireLit);
    if (!Array.isArray(this.state.rescuedFriends)) this.state.rescuedFriends = [];
    if (!Array.isArray(this.state.collectedPickups)) this.state.collectedPickups = [];
    if (typeof this.state.gameHourFloat !== 'number') this.state.gameHourFloat = 15.35;
    if (!this.state.posture) this.state.posture = 'stand';
    this.state.isTired = Boolean(this.state.isTired);
    if (typeof this.state.sleptLastNight !== 'boolean') this.state.sleptLastNight = true;

    const safePos =
      saved.playerPos.z > 47500 || saved.playerPos.y < -150
        ? { x: -8, y: this.world.getGroundHeight(-8, 52) + 0.25, z: 52, yaw: saved.playerPos.yaw }
        : saved.playerPos;
    this.syncOuterWorldIfNeeded(safePos.x, safePos.z);
    const safeGround = this.world.getGroundHeight(safePos.x, safePos.z);
    const resolvedSpawn = this.physics.resolveMovement(
      'player',
      safePos.x,
      Math.max(safePos.y, safeGround),
      safePos.z,
      safePos.x,
      safePos.z,
      0.56,
      this.world,
      this.baseBuilder,
      [],
      false
    );
    const finalY = Math.max(safePos.y, this.world.getGroundHeight(resolvedSpawn.x, resolvedSpawn.z));
    this.player.position.set(resolvedSpawn.x, finalY, resolvedSpawn.z);
    this.player.cameraYaw = safePos.yaw;
    this.player.yaw = safePos.yaw + Math.PI;
    this.player.cameraPitch = 0.22;
    this.player.setCutscenePose(false);
    this.player.snapPosture(this.state.posture);
    this.player.isLegInjured = false;
    this.player.isTired = Boolean(this.state.isTired);
    this.player.sleepingInBed = false;
    this.sleepingInBed = false;
    this.bedSleepTimer = 0;
    this.player.checkingWatch = false;
    this.player.holdingMap = false;
    this.completedFirstShrineBanner = saved.discoveredShrines.length > 0;
    this.completedFirstPalboxBanner = saved.structures.some(
      (s) => s.pieceId === 'palbox' && (s.buildProgress ?? s.buildRequired ?? 4) >= (s.buildRequired ?? 4)
    );
    this.player.velocity.set(0, 0, 0);
    this.player.isGliding = false;
    this.activeBossCave = null;
    this.rig.inBossCave = false;
    this.rig.inCathedralColosseum = false;
    this.rig.inFinalCitadel = false;
    this.bossCaveReturnPos = null;
    this.pendingBossCavePrompt = null;
    this.dismissedCaveId = null;

    const hasEquippedWeapon = saved.ownedWeapons.includes(saved.equippedWeapon);
    this.torchActive = hasEquippedWeapon && saved.equippedWeapon === 'torch';
    this.player.setEquippedWeapon(hasEquippedWeapon ? saved.equippedWeapon : null);
    this.player.setTorchActive(this.torchActive);
    this.player.setProGlider(saved.ownedGear.includes('glider_pro'));
    this.player.setTurboSaddle(saved.ownedGear.includes('sky_saddle'));
    this.player.setColdGearVisuals(
      saved.ownedGear.includes('cold_suit'),
      saved.ownedGear.includes('winter_boots')
    );
    this.palAI.setCompanionsColdSuit(saved.ownedGear.includes('pal_cold_suit'));
    if (!Array.isArray(saved.defeatedBossGuardians)) {
      saved.defeatedBossGuardians = [];
    }
    const defCaves = saved.defeatedBossCaves ?? [];
    for (const cId of defCaves) {
      this.world.setBossBuildingDefeated(cId, true);
    }
    this.world.setSnowGateUnlocked(isSnowRingUnlocked(defCaves));
    this.player.applyAppearance(saved.appearance);
    this.player.mountedMode = null;
    this.player.maxMountJumps = 1;
    this.mountedPalUid = null;
    this.mountedSpeciesId = null;

    if (!Array.isArray(this.state.openedJails)) {
      this.state.openedJails = [];
    }
    if (!Array.isArray(this.state.exploredCells)) {
      this.state.exploredCells = [];
    }
    this.exploredSet = new Set(this.state.exploredCells);
    this.exploredCacheLen = -1;
    this.lastExploreCellKey = '';
    this.recordExplorationAround(safePos.x, safePos.z);

    this.state.inventory.apples = this.state.inventory.apples ?? 0;
    this.state.inventory.mushrooms = this.state.inventory.mushrooms ?? 0;
    this.state.inventory.cookedFood = this.state.inventory.cookedFood ?? 0;
    this.state.inventory.chikipiPoultry = this.state.inventory.chikipiPoultry ?? 0;
    this.state.inventory.preciousClaw = this.state.inventory.preciousClaw ?? 0;
    this.state.inventory.sticks = this.state.inventory.sticks ?? 0;
    this.state.inventory.flint = this.state.inventory.flint ?? 0;
    this.state.inventory.firstAid = this.state.inventory.firstAid ?? 0;
    this.state.inventory.smallPalSoul = this.state.inventory.smallPalSoul ?? 0;
    this.state.inventory.venomGland = this.state.inventory.venomGland ?? 0;
    this.state.inventory.spheresDark = this.state.inventory.spheresDark ?? 0;

    this.baseBuilder.loadStructures(saved.structures);
    this.world.shrines.forEach((s) =>
      this.world.setShrineDiscovered(s.id, saved.discoveredShrines.includes(s.id))
    );
    this.world.strangerJails.forEach((j) =>
      this.world.setJailOpened(j.campId, this.state.openedJails.includes(j.campId))
    );
    this.world.worldChests.forEach((c) =>
      this.world.setChestOpened(c.id, saved.openedChests.includes(c.id))
    );
    this.world.worldEggs.forEach((eg) =>
      this.world.setEggCollected(eg.id, saved.collectedEggs.includes(eg.id))
    );
    this.world.initSurvivalPickups(this.state.worldSeed, this.state.collectedPickups);

    const workers = this.state.pals.filter((p) => p.slot === 'base');
    const loadedPalbox = this.baseBuilder.getPalboxPos();
    this.palAI.syncBaseWorkers(workers, loadedPalbox);
    if (loadedPalbox) {
      this.palAI.evictForeignPalsFromBase(loadedPalbox, this.world);
    }
    this.palAI.commandMode = 'aggressive';
    this.palAI.playerLevel = saved.playerLevel;
    this.palAI.isCompanionMounted = false;

    this.activeSquadUids = [];
    this.raidWarningTimer = 0;
    this.raidDurationTimer = 0;
    this.raidActive = false;
    this.nightRaidRolledThisNight = false;
    this.nightRaidDelayTimer = 10;
    this.palAI.syncCompanions([], this.player.position);
    if (!this.state.incubatingEggs) {
      this.state.incubatingEggs = {};
    }
    this.baseBuilder.syncIncubatorsVisuals(this.state.incubatingEggs, this.elapsed);
    this.syncDeathBeaconMesh();
    this.syncEquippedSphere();
  }

  private getTotalCaptureSpheres(): number {
    return (
      (this.state.inventory.spheresStandard || 0) +
      (this.state.inventory.spheresMega || 0) +
      (this.state.inventory.spheresGiga || 0) +
      (this.state.inventory.spheresUltra || 0) +
      (this.state.inventory.spheresDark || 0)
    );
  }

  private getTotalSpheres(): number {
    return this.getTotalCaptureSpheres() + (this.state.inventory.spheresTravel || 0);
  }

  private syncEquippedSphere() {
    const curKey = getSphereInvKey(this.equippedSphere);
    // Keep player's manually selected sphere (including Travel Ball!) as long as they still own at least 1
    if ((this.state.inventory[curKey] || 0) > 0) return;
    const firstOwned = SPHERE_ORDER.find(
      (tier) => (this.state.inventory[getSphereInvKey(tier)] || 0) > 0
    );
    this.equippedSphere = firstOwned ?? 'standard';
  }

  public startNewGame() {
    this.startNewGameWithAppearance(createStarterSaveState().appearance);
  }

  private resetRuntimeWorldState() {
    this.elapsed = 0;
    this.outOfCombatTimer = 5;
    this.playerIFrameTimer = 0;
    this.calmGraceTimer = 15;
    this.attackCooldown = 0;
    this.comboStep = 1;
    this.comboResetTimer = 0;
    this.companionKoTimer = 0;
    this.raidTimer = 1350;
    this.raidWarningTimer = 0;
    this.raidDurationTimer = 0;
    this.raidActive = false;
    this.nightRaidRolledThisNight = false;
    this.nightRaidDelayTimer = 10;
    this.buildMode = false;
    this.demolishMode = false;
    this.selectedBuildPiece = 'wood_foundation';
    this.equippedSphere = 'standard';
    this.modalOpen = false;
    this.floatingDamages = [];
    this.captureWobbles = [];
    this.recentLoot = [];
    this.statusBanner = null;
    this.bannerTimer = 0;
    this.introActive = false;
    this.introTimer = 0;
    this.introScattered = false;
    this.missionBanner = null;
    this.completedFirstShrineBanner = false;
    this.completedFirstPalboxBanner = false;
    this.torchActive = false;
    this.watchRaiseTimer = 0;
    this.sleepingInBed = false;
    this.bedSleepTimer = 0;
    this.bedWakePos = null;
    this.player.sleepingInBed = false;
    this.player.isTired = false;
    this.nightAmbushTimer = 18;
    this.nearbyPickupId = null;
    this.nearbyPickupLabel = null;
    this.nearbyPickupKind = null;
    this.nearbyGuideId = null;
    this.activeGuide = null;
    this.consultedGuides.clear();
    this.pendingTravelTarget = null;
    this.pendingTravelTimer = 0;
    this.pendingTravelWarped = false;
    this.player.setTorchActive(false);
    this.activeBossCave = null;
    this.rig.inBossCave = false;
    this.rig.inCathedralColosseum = false;
    this.rig.inFinalCitadel = false;
    this.bossCaveReturnPos = null;
    this.pendingBossCavePrompt = null;
    this.dismissedCaveId = null;
    this.activeCraftJob = null;
    this.activeCraftCost = null;
    this.craftBenchWorkerUid = null;
    this.activeCookJob = null;
    this.activeCookStationPos = null;
    this.activeCookHealsKo = false;
    this.palAI.setCookAssistPos(null);
    this.resetTransientInputs();
    if (!this.initialWorldFresh) {
      this.world.resetHarvestNodes();
      this.palAI.resetWorld(this.world);
    }
    this.initialWorldFresh = false;
  }

  public startNewGameWithAppearance(appearance: PlayerAppearance) {
    SaveSystem.clear();
    const wasFresh = this.initialWorldFresh;
    this.clearBossCinematic();
    this.clearFusionScene();
    this.resetRuntimeWorldState();
    const fresh = createStarterSaveState(appearance);
    fresh.posture = 'stand';
    fresh.isLegInjured = false;
    fresh.hasMap = false;
    this.applySavedStateToWorld(fresh);
    if (!wasFresh) {
      this.palAI.spawnStarterAmbientLife(this.player.position, this.world);
    }
    soundFX.setAmbientEnabled(true);
    soundFX.playIntroChime();
    // Skip blocking sky-descent cutscene so the player loads fast & can move immediately
    this.introActive = false;
    this.introTimer = 0;
    this.introScattered = true;
    this.modalOpen = false;
    this.sleepingInBed = false;
    this.player.sleepingInBed = false;
    this.player.holdingMap = false;
    this.player.cameraMode = 'follow';
    this.player.posture = 'stand';
    this.player.snapPosture('stand');
    this.player.isLegInjured = false;
    this.player.setCutscenePose(false);
    this.player.snapCamera(this.rig.camera, this.world, this.baseBuilder, this.physics);
    this.calmGraceTimer = 15;
    this.phase = 'playing';
    this.showBanner('Welcome to BeastsWorld! Use WASD or Arrow keys to move.');
    this.scheduleAsyncSave();
    this.emitHudSnapshot();
  }

  public continueGame() {
    this.initialWorldFresh = false;
    this.clearBossCinematic();
    this.clearFusionScene();
    this.modalOpen = false;
    this.sleepingInBed = false;
    this.player.sleepingInBed = false;
    this.player.holdingMap = false;
    this.player.posture = 'stand';
    const saved = SaveSystem.load();
    if (saved) {
      this.applySavedStateToWorld(saved);
    }
    this.introActive = false;
    this.palAI.clearIntroCutscenePals();
    this.player.setCutscenePose(false);
    this.player.snapPosture('stand');
    this.player.snapCamera(this.rig.camera, this.world, this.baseBuilder, this.physics);
    this.calmGraceTimer = 15;
    this.phase = 'playing';
    if (this.state.pals.some((p) => p.slot === 'party')) {
      this.summonActivePartyPal(true);
    }
    this.showBanner(
      `Welcome back! Exploring ${this.world.getIslandAt(this.player.position.x, this.player.position.z).name}`
    );
    this.emitHudSnapshot();
  }

  public skipIntro() {
    if (!this.introActive) return;
    this.introActive = false;
    this.introTimer = 0;
    this.palAI.clearIntroCutscenePals();
    this.player.snapCamera(this.rig.camera, this.world, this.baseBuilder, this.physics);
    this.showBanner(
      this.state.hasMap
        ? 'Sakurajima — Press [M] to unroll your Map'
        : 'Welcome to Sakurajima! Find the Rolled Map near the starting beach.'
    );
    this.emitHudSnapshot();
  }

  public pauseGame() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.resetTransientInputs();
      if (document.pointerLockElement) document.exitPointerLock?.();
      this.emitHudSnapshot();
    }
  }

  public resumeGame() {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.emitHudSnapshot();
    }
  }

  public returnToTitle() {
    this.persistState();
    this.resetTransientInputs();
    this.phase = 'title';
    if (document.pointerLockElement) document.exitPointerLock?.();
    this.emitHudSnapshot();
  }

  private resetTransientInputs() {
    this.keys.clear();
    this.jumpQueued = false;
    this.dodgeQueued = false;
    this.isDraggingLook = false;
    this.isHoldingLmb = false;
    this.lmbHoldTimer = 0;
    this.isHoldingSphereAim = false;
    this.player.isAimingSphere = false;
    this.player.isAimingWeapon = false;
    this.player.isGuarding = false;
    this.player.isFluffyShield = false;
    this.palAI.setFluffyShieldActive(false, undefined, this.player.position);
    this.player.chargeRatio = 0;
  }

  public setModalOpen(open: boolean) {
    this.modalOpen = open;
    if (open) {
      this.mapMetaDirty = true;
      this.resetTransientInputs();
      if (document.pointerLockElement) document.exitPointerLock?.();
      this.emitHudSnapshot();
    }
  }

  public setQuality(q: QualityLevel) {
    this.state.quality = q;
    this.rig.applyQuality(q);
    const isLowSpec = q === 'low' || this.touchControlsEnabled;
    this.world.setStreamingQuality(isLowSpec);
    this.palAI.setQualityMode(isLowSpec);
    this.persistState();
    this.emitHudSnapshot();
  }

  public setTouchControls(enabled: boolean) {
    this.touchControlsEnabled = enabled;
    const isLowSpec = this.state.quality === 'low' || enabled;
    this.world.setStreamingQuality(isLowSpec);
    this.palAI.setQualityMode(isLowSpec);
    this.emitHudSnapshot();
  }

  public setTouchMove(nx: number, ny: number) {
    this.touchMoveX = nx;
    this.touchMoveY = ny;
  }

  public setTouchLook(dx: number, dy: number) {
    this.player.cameraYaw -= dx * 0.005;
    this.player.cameraPitch = THREE.MathUtils.clamp(this.player.cameraPitch + dy * 0.004, -0.35, 1.05);
  }

  public triggerJump() {
    this.jumpQueued = true;
  }

  public triggerDodge() {
    this.dodgeQueued = true;
  }

  public triggerAttackOrBuild() {
    if (this.sleepingInBed || this.player.posture === 'sleep') return;
    if (this.paintMode) {
      this.paintTargetedStructure();
    } else if (this.demolishMode) {
      this.demolishTargetedStructure();
    } else if (this.buildMode) {
      this.tryPlaceSelectedBuild();
    } else {
      this.executeWeaponAttack(false, false);
    }
  }

  public triggerThrowSphere() {
    if (this.sleepingInBed || this.player.posture === 'sleep') return;
    this.performThrowSphere();
  }

  public triggerInteract() {
    this.handleInteract();
  }

  public setPalCommandMode(mode: PalCommandMode) {
    this.palAI.commandMode = mode;
    soundFX.playUiClick();
    const label =
      mode === 'aggressive'
        ? 'Attack Aggressively'
        : mode === 'focus'
        ? 'Focus Same Target'
        : 'Passive (Do Not Attack)';
    this.showBanner(`Pal Command: ${label}`);
    this.emitHudSnapshot();
  }

  public toggleBuildMode() {
    this.buildMode = !this.buildMode;
    if (this.buildMode && (this.demolishMode || this.paintMode)) {
      this.demolishMode = false;
      this.paintMode = false;
      this.baseBuilder.updateDemolishHighlight(false, this.rig.camera);
    }
    this.resetTransientInputs();
    soundFX.playUiClick();
    if (this.buildMode) {
      this.showBanner('Build Mode [B] · Choose a color & place with [LMB] · [F] 4-5x to Finish');
    }
    this.emitHudSnapshot();
  }

  public setBuildColor(hex: string | null) {
    this.buildDefaultColor = hex;
    this.baseBuilder.defaultBuildColor = hex;
    soundFX.playUiClick();
    this.emitHudSnapshot();
  }

  public togglePaintMode() {
    this.paintMode = !this.paintMode;
    if (this.paintMode) {
      this.buildMode = false;
      this.demolishMode = false;
      this.isHoldingSphereAim = false;
      this.player.isAimingSphere = false;
      this.player.isAimingWeapon = false;
      this.player.isGuarding = false;
      this.showBanner('Paint Mode · Aim at any wall, floor, or roof · [LMB] Paint · [Esc] Exit');
    } else {
      this.baseBuilder.updateDemolishHighlight(false, this.rig.camera);
      this.showBanner('Exited Paint Mode');
    }
    this.resetTransientInputs();
    soundFX.playUiClick();
    this.emitHudSnapshot();
  }

  public exitPaintMode() {
    if (!this.paintMode) return;
    this.paintMode = false;
    this.baseBuilder.updateDemolishHighlight(false, this.rig.camera);
    soundFX.playUiClick();
    this.emitHudSnapshot();
  }

  private paintTargetedStructure() {
    const updated = this.baseBuilder.paintStructureAtCrosshair(this.rig.camera, this.buildDefaultColor, 28);
    if (updated) {
      soundFX.playUiClick();
      const pieceName = BUILD_PIECES.find((b) => b.id === updated.pieceId)?.name ?? 'Piece';
      this.showBanner(
        this.buildDefaultColor ? `Painted ${pieceName}!` : `Reset ${pieceName} to default look!`
      );
      this.scheduleAsyncSave();
      this.emitHudSnapshot();
    } else {
      this.showBanner('Aim directly at a placed wall, floor, roof, or furniture piece to paint it.');
    }
  }

  public toggleDemolishMode() {
    this.demolishMode = !this.demolishMode;
    if (this.demolishMode) {
      this.buildMode = false;
      this.paintMode = false;
      this.isHoldingSphereAim = false;
      this.player.isAimingSphere = false;
      this.player.isAimingWeapon = false;
      this.player.isGuarding = false;
      this.showBanner('Removal Mode [R] · Aim at any wall/floor/roof (even 3rd floor) · [LMB] or [F] Remove · [R]/[Esc] Exit');
    } else {
      this.baseBuilder.updateDemolishHighlight(false, this.rig.camera);
      this.showBanner('Exited Removal Mode');
    }
    this.resetTransientInputs();
    soundFX.playUiClick();
    this.emitHudSnapshot();
  }

  public exitDemolishMode() {
    if (!this.demolishMode) return;
    this.demolishMode = false;
    this.baseBuilder.updateDemolishHighlight(false, this.rig.camera);
    soundFX.playUiClick();
    this.emitHudSnapshot();
  }

  private demolishTargetedStructure() {
    const cand = this.baseBuilder.getDemolishTarget();
    if (!cand) {
      this.showBanner('Hover your crosshair directly on the wall, floor, or station you want to remove.');
      return;
    }
    const res = this.baseBuilder.demolishStructure(cand.id, this.state.inventory);
    if (res.ok) {
      soundFX.playUiClick();
      this.palAI.spawnBurst(
        new THREE.Vector3(cand.x, cand.y + 1.0, cand.z),
        '#fb7185',
        14
      );
      this.showBanner(`Removed ${res.name} (75% Materials Back) · [R]/[Esc] Exit Removal Mode`);
      if (cand.pieceId === 'palbox') {
        this.palAI.syncBaseWorkers([], null);
      }
      if (cand.pieceId === 'egg_incubator' && this.state.incubatingEggs[cand.id]) {
        const inc = this.state.incubatingEggs[cand.id];
        const spec = EGG_SPECS[inc.eggKind];
        this.state.inventory[spec.invKey] = (this.state.inventory[spec.invKey] || 0) + 1;
        delete this.state.incubatingEggs[cand.id];
      }
      if (this.state.chestInventories?.[cand.id]) {
        const stored = this.state.chestInventories[cand.id];
        for (const [k, qty] of Object.entries(stored)) {
          const amt = Math.floor(Number(qty) || 0);
          if (amt > 0) {
            const key = k as keyof Inventory;
            this.state.inventory[key] = (this.state.inventory[key] || 0) + amt;
          }
        }
        delete this.state.chestInventories[cand.id];
      }
      this.baseBuilder.updateDemolishHighlight(true, this.rig.camera, 28);
      this.persistState();
      this.emitHudSnapshot();
    }
  }

  public selectBuildPiece(id: BuildPieceId) {
    this.selectedBuildPiece = id;
    if (this.demolishMode) {
      this.demolishMode = false;
      this.baseBuilder.updateDemolishHighlight(false, this.rig.camera);
    }
    if (!this.buildMode) this.buildMode = true;
    soundFX.playUiClick();
    this.emitHudSnapshot();
  }

  public rotateBuildPiece() {
    this.baseBuilder.previewRotY += Math.PI / 2;
    soundFX.playUiClick();
    this.emitHudSnapshot();
  }

  public flipBuildPiece() {
    this.baseBuilder.previewRotY += Math.PI;
    soundFX.playUiClick();
    this.emitHudSnapshot();
  }

  public selectWeapon(id: WeaponId) {
    if (!this.state.ownedWeapons.includes(id)) return;
    this.state.equippedWeapon = id;
    this.player.setEquippedWeapon(id);
    this.player.setTorchActive(this.torchActive || id === 'torch');
    this.player.isAimingWeapon = false;
    this.player.isGuarding = false;
    soundFX.playUiClick();
    this.emitHudSnapshot();
  }

  public toggleTorch() {
    const isTorchEquipped =
      this.torchActive ||
      (this.state.ownedWeapons.includes('torch') && this.state.equippedWeapon === 'torch');
    // Always allow putting away / extinguishing the torch even if no other weapon is owned!
    if (isTorchEquipped) {
      this.torchActive = false;
      if (this.state.equippedWeapon === 'torch') {
        const fallback = this.state.ownedWeapons.find((w) => w !== 'torch') ?? 'club';
        if (this.state.ownedWeapons.includes(fallback)) {
          this.state.equippedWeapon = fallback;
          this.player.setEquippedWeapon(fallback);
        } else {
          this.player.setEquippedWeapon(null);
        }
      }
      this.player.setTorchActive(false);
      soundFX.playUiClick();
      this.showBanner('Hand-held Torch put away & extinguished [T]');
      this.emitHudSnapshot();
      return;
    }

    const canLight =
      this.state.ownedWeapons.includes('torch') ||
      (this.state.inventory.wood || 0) >= 1 ||
      (this.state.inventory.sticks || 0) >= 1 ||
      this.state.campFireLit;
    if (!canLight) {
      soundFX.playCaptureFail();
      this.showBanner('Gather 1 Wood/Stick, spark a campfire [Y], or craft a Torch [X] first.');
      this.emitHudSnapshot();
      return;
    }
    this.torchActive = true;
    this.player.setTorchActive(true);
    soundFX.playUiClick();
    this.showBanner('Hand-held Torch Lit [T] · Illuminates dark nights & wards ambushers');
    this.emitHudSnapshot();
  }

  public dismissGuide() {
    if (!this.activeGuide) return;
    this.activeGuide = null;
    soundFX.playUiClick();
    this.emitHudSnapshot();
  }

  public cycleCameraAngle() {
    const order: CameraAngleMode[] = ['follow', 'close_legs', 'first_person', 'side'];
    const next = order[(order.indexOf(this.player.cameraMode) + 1) % order.length];
    this.player.cameraMode = next;
    soundFX.playUiClick();
    const labels: Record<CameraAngleMode, string> = {
      follow: 'Camera: Standard Follow',
      close_legs: 'Camera: Close-Up',
      first_person: 'Camera: First-Person',
      side: 'Camera: Side Profile',
    };
    this.showBanner(labels[next]);
    this.emitHudSnapshot();
  }

  public cyclePosture() {
    const order: PlayerPosture[] = ['sleep', 'sit', 'stand'];
    const curIdx = order.indexOf(this.player.posture);
    const next: PlayerPosture = curIdx === 0 ? 'sit' : curIdx === 1 ? 'stand' : 'sit';
    this.player.posture = next;
    this.state.posture = next;
    soundFX.playUiClick();
    const labels: Record<PlayerPosture, string> = {
      sleep: 'Posture: Lying Down [Z]',
      sit: 'Posture: Sitting & Resting [Z]',
      stand: 'Posture: Standing Ready [Z]',
    };
    this.showBanner(labels[next]);
    this.persistState();
    this.emitHudSnapshot();
  }

  public checkWristwatch() {
    this.watchRaiseTimer = 3.2;
    this.player.checkingWatch = true;
    soundFX.playUiClick();
    this.showBanner(
      `Watch: ${formatWatchTime(this.state.gameHourFloat)} · Day 15m (6 AM–9 PM) · Night 5m (9 PM–6 AM) · Sleep 30s`
    );
    this.emitHudSnapshot();
  }

  public setGpsTarget(target: { name: string; x: number; z: number; kind?: string } | null) {
    this.gpsTarget = target;
    soundFX.playUiClick();
    if (target) {
      const dist = Math.round(Math.hypot(target.x - this.player.position.x, target.z - this.player.position.z));
      this.showBanner(`GPS ON: Navigating to ${target.name} (${dist}m) — Follow the side arrow!`);
    } else {
      this.showBanner('GPS Navigation stopped.');
    }
    this.emitHudSnapshot();
  }

  public sparkCampfire() {
    const hasSticks = (this.state.inventory.sticks || 0) >= 2 && (this.state.inventory.flint || 0) >= 1;
    const hasWoodFlint = (this.state.inventory.wood || 0) >= 2 && (this.state.inventory.flint || 0) >= 1;
    const hasWoodStone = (this.state.inventory.wood || 0) >= 3 && (this.state.inventory.stone || 0) >= 2;
    if (!hasSticks && !hasWoodFlint && !hasWoodStone) {
      soundFX.playCaptureFail();
      this.showBanner('Need 2 Wood & 1 Flint (or 3 Wood & 2 Stone) to spark an exterior Campfire!');
      this.emitHudSnapshot();
      return;
    }
    if (hasSticks) {
      this.state.inventory.sticks -= 2;
      this.state.inventory.flint -= 1;
    } else if (hasWoodFlint) {
      this.state.inventory.wood -= 2;
      this.state.inventory.flint -= 1;
    } else {
      this.state.inventory.wood -= 3;
      this.state.inventory.stone -= 2;
    }
    this.state.campFireLit = true;
    const fx = this.player.position.x - Math.sin(this.player.cameraYaw) * 2.2;
    const fz = this.player.position.z - Math.cos(this.player.cameraYaw) * 2.2;
    const fy = this.world.getGroundHeight(fx, fz);
    this.baseBuilder.placeStructureDirect('campfire', fx, fy, fz, this.player.yaw);
    soundFX.playBuild();
    this.grantXp(20);
    this.showBanner('Exterior Campfire Lit! Night raiders & wild beasts stay away while outdoor fire burns.');
    this.persistState();
    this.emitHudSnapshot();
  }

  public canOpenWorldMap(): boolean {
    return (this.phase === 'playing' || this.phase === 'paused') && this.state.hasMap;
  }

  public notifyMapLocked() {
    soundFX.playCaptureFail();
    this.showBanner('Find & pick up the Rolled Map near the starting beach first!');
    this.emitHudSnapshot();
  }

  public setHoldingMap(open: boolean) {
    const next = open && this.state.hasMap;
    if (this.player.holdingMap !== next) {
      soundFX.playMapRoll(next);
    }
    this.player.holdingMap = next;
    if (next) {
      this.player.refreshHeldMapTexture(
        this.player.position.x,
        this.player.position.z,
        this.state.discoveredShrines
      );
    }
  }

  private getKidnappedFriendsMeta() {
    const others = SURVIVOR_FRIENDS.filter((f) => f.id !== this.state.survivorId);
    const stageMeta: { stage: 2 | 3 | 4; campId: string; locationLabel: string }[] = [
      { stage: 2, campId: 'camp_frost', locationLabel: 'Frostcrown Fortress Jail' },
      { stage: 3, campId: 'camp_cinder', locationLabel: 'Cinderpeak Lava Ridge Cage' },
      { stage: 4, campId: 'camp_twilight', locationLabel: 'Hostile Tribe Citadel (Twilight)' },
    ];
    return others.map((f, idx) => {
      const m = stageMeta[idx] ?? stageMeta[stageMeta.length - 1];
      return {
        id: f.id,
        name: f.name,
        stage: m.stage,
        campId: m.campId,
        locationLabel: m.locationLabel,
        rescued: this.state.rescuedFriends.includes(f.id),
      };
    });
  }

  private getCurrentStage(): 1 | 2 | 3 | 4 {
    const friends = this.getKidnappedFriendsMeta();
    const unrescued = friends.find((f) => !f.rescued);
    return unrescued ? unrescued.stage : 4;
  }

  private computeNightAmbushRisk(): boolean {
    const hr = this.state.gameHourFloat;
    const isNightDark = hr >= 19.6 || hr < 5.5;
    if (!isNightDark || this.activeBossCave) return false;
    const px = this.player.position.x;
    const pz = this.player.position.z;
    const palboxPos = this.baseBuilder.getPalboxPos();
    if (
      palboxPos &&
      Math.hypot(px - palboxPos.x, pz - palboxPos.z) <= 45 &&
      this.baseBuilder.hasExteriorLitCampfire(palboxPos)
    ) {
      return false;
    }
    const nearWarmLight = this.baseBuilder.structures.some(
      (st) =>
        this.baseBuilder.isStructureComplete(st) &&
        (st.pieceId === 'campfire' || st.pieceId === 'furnace' || st.pieceId === 'lantern_post') &&
        Math.hypot(st.x - px, st.z - pz) <= 18
    );
    const hasTorchLight =
      this.torchActive ||
      (this.state.ownedWeapons.includes('torch') && this.state.equippedWeapon === 'torch');
    return !nearWarmLight && !hasTorchLight;
  }

  private getBossCaveGateInfo(cfg: BossCaveConfig): NonNullable<GameHudSnapshot['bossCaveGateInfo']> {
    const maxPalLevel = this.state.pals.reduce((mx, p) => Math.max(mx, p.level), 0);
    const partyCount = this.state.pals.length;
    const activeSquadMax = getMaxActiveSquad(this.state.playerLevel);
    const reasons: string[] = [];
    if (cfg.minPlayerLevel && this.state.playerLevel < cfg.minPlayerLevel) {
      reasons.push(`Player Lv.${cfg.minPlayerLevel}+ (Current: Lv.${this.state.playerLevel})`);
    }
    if (cfg.id === 'cave_final_citadel') {
      const guardsLeft = this.palAI.worldPals.filter(
        (w) => w.isFinalCitadelGuard && !w.isDead && w.hp > 0
      ).length;
      if (guardsLeft > 0) {
        reasons.push(`Defeat Gate Guards (${30 - guardsLeft}/30)`);
      }
    }
    if (cfg.minPalLevel && maxPalLevel < cfg.minPalLevel) {
      reasons.push(`Pet Lv.${cfg.minPalLevel}+ (Best: Lv.${maxPalLevel})`);
    }
    if (cfg.minActiveSquad && activeSquadMax < cfg.minActiveSquad) {
      reasons.push(`${cfg.minActiveSquad} Active Squad Slots (Current: ${activeSquadMax})`);
    }
    if (cfg.minPartyCount && partyCount < cfg.minPartyCount) {
      reasons.push(`${cfg.minPartyCount}+ Tamed Pals (Owned: ${partyCount})`);
    }
    return {
      allowed: reasons.length === 0,
      reason: reasons.length > 0 ? `Requires: ${reasons.join(' · ')}` : null,
      maxPalLevel,
      partyCount,
      activeSquadMax,
    };
  }

  public confirmEnterBossCave(accept: boolean) {
    const cfg = this.pendingBossCavePrompt;
    if (!cfg) {
      this.pendingBossCavePrompt = null;
      this.emitHudSnapshot();
      return;
    }
    if (!accept) {
      this.pendingBossCavePrompt = null;
      this.dismissedCaveId = cfg.id;
      soundFX.playUiClick();
      this.emitHudSnapshot();
      return;
    }
    const gate = this.getBossCaveGateInfo(cfg);
    if (!gate.allowed) {
      soundFX.playCaptureFail();
      this.showBanner(gate.reason || 'You are not strong enough to enter this Boss Vault yet!');
      this.emitHudSnapshot();
      return;
    }
    this.pendingBossCavePrompt = null;
    this.dismissedCaveId = cfg.id;
    this.bossCaveReturnPos = {
      x: this.player.position.x,
      y: this.player.position.y,
      z: this.player.position.z,
    };
    this.dismountCompanion(true);
    this.resetTransientInputs();
    this.activeBossCave = cfg;
    this.rig.inBossCave = true;
    this.rig.inCathedralColosseum = cfg.id === 'cave_cathedral';
    this.rig.inFinalCitadel = cfg.id === 'cave_final_citadel';
    const spawnZ =
      cfg.id === 'cave_final_citadel'
        ? cfg.arenaZ + 148
        : cfg.id === 'cave_cathedral'
        ? cfg.arenaZ + 142
        : cfg.arenaZ + 22;
    this.player.position.set(cfg.arenaX, cfg.arenaY + 0.05, spawnZ);
    this.player.velocity.set(0, 0, 0);
    this.player.onGround = true;
    this.player.isSwimming = false;
    this.player.isGliding = false;
    this.player.cameraYaw = 0;
    this.player.yaw = Math.PI;
    this.player.snapCamera(this.rig.camera, this.world, this.baseBuilder, this.physics);
    this.palAI.spawnBossCaveEncounter(cfg, new Set(this.state.defeatedBossGuardians ?? []));
    if (this.activeSquadUids.length > 0) {
      this.palAI.syncCompanions([], this.player.position);
      this.syncActiveSquadToAI();
    }
    soundFX.playShrineDiscover();
    this.showBanner(
      cfg.id === 'cave_final_citadel'
        ? `Entered the Final Citadel Hall! Defeat all 4 Lv.60 Guardians to claim the Second-World Portal Key!`
        : cfg.secondaryBossName
        ? `Entered the Fire-Lit Rocky Colosseum! Face Lv.${cfg.secondaryLevel} ${cfg.secondaryBossName} & Lv.${cfg.level} ${cfg.bossName}!`
        : `Entered ${cfg.bossName} Boss Hall (Lv.${cfg.level})! Press [T] to light your Torch in the darkness!`
    );
    this.updateProximityInteractions();
    this.emitHudSnapshot();
  }

  public enterGrandGrotto() {
    const G = GRAND_GROTTO;
    this.grottoReturnPos = {
      x: this.player.position.x,
      y: this.player.position.y,
      z: this.player.position.z,
    };
    this.dismountCompanion(true);
    this.resetTransientInputs();
    this.player.position.set(G.minX + 14, G.floorY + 0.5, G.centerZ);
    this.player.velocity.set(0, 0, 0);
    this.player.isGliding = false;
    this.player.cameraYaw = -Math.PI / 2; // face east (down the mile-long hall)
    this.player.yaw = Math.PI / 2;
    this.inGrotto = true;
    this.rig.inBossCave = true;
    this.palAI.spawnGrottoResidents([G.westDenX, G.eastDenX], G.floorY, G.centerZ);
    if (this.activeSquadUids.length > 0) {
      this.palAI.syncCompanions([], this.player.position);
      this.syncActiveSquadToAI();
    }
    soundFX.playShrineDiscover();
    this.showBanner(
      `Entered the ${G.name} — it is pitch black and one mile long! Press [${SettingsManager.getKey('toggleTorch').replace('Key', '')}] to light your Torch.`
    );
    this.updateProximityInteractions();
    this.emitHudSnapshot();
  }

  public exitGrandGrotto() {
    const G = GRAND_GROTTO;
    this.palAI.clearGrottoResidents();
    this.inGrotto = false;
    this.rig.inBossCave = Boolean(this.activeBossCave);
    const ret = this.grottoReturnPos;
    const ex = ret ? ret.x : G.entranceX;
    const ez = ret ? ret.z : G.entranceZ;
    const g = Math.max(1.8, this.world.getGroundHeight(ex, ez));
    this.player.position.set(ex, g + 0.4, ez + 3.2);
    this.grottoReturnPos = null;
    this.player.velocity.set(0, 0, 0);
    this.player.isGliding = false;
    this.player.snapCamera(this.rig.camera, this.world, this.baseBuilder, this.physics);
    if (this.activeSquadUids.length > 0) {
      this.palAI.syncCompanions([], this.player.position);
      this.syncActiveSquadToAI();
    }
    soundFX.playShrineDiscover();
    this.showBanner(`Left the ${G.name} and returned to the surface.`);
    this.updateProximityInteractions();
    this.emitHudSnapshot();
  }

  public exitBossCave() {
    if (!this.activeBossCave) return;
    const caveName = this.activeBossCave.bossName;
    this.palAI.clearBossCaveEncounter();
    this.activeBossCave = null;
    this.rig.inBossCave = false;
    this.rig.inCathedralColosseum = false;
    this.rig.inFinalCitadel = false;
    const ret = this.bossCaveReturnPos;
    if (ret) {
      this.player.position.set(ret.x, ret.y + 0.3, ret.z + 3.2);
    } else {
      const g = this.world.getGroundHeight(0, 20);
      this.player.position.set(0, g + 0.5, 20);
    }
    this.bossCaveReturnPos = null;
    this.dismissedCaveId = null;
    this.player.velocity.set(0, 0, 0);
    this.player.isGliding = false;
    this.player.snapCamera(this.rig.camera, this.world, this.baseBuilder, this.physics);
    if (this.activeSquadUids.length > 0) {
      this.palAI.syncCompanions([], this.player.position);
      this.syncActiveSquadToAI();
    }
    soundFX.playShrineDiscover();
    this.showBanner(`Exited ${caveName} Boss Cave back to the Overworld.`);
    this.updateProximityInteractions();
    this.emitHudSnapshot();
  }

  public selectSphere(tier: SphereTier) {
    this.equippedSphere = tier;
    soundFX.playUiClick();
    const count = this.state.inventory[getSphereInvKey(tier)] || 0;
    this.showBanner(`${SPHERES[tier].name} equipped (x${count})${tier === 'travel' ? ' — Open Map [M] to warp!' : ''}`);
    this.emitHudSnapshot();
  }

  private dismountCompanion(silent = false) {
    if (!this.mountedPalUid) return;
    this.mountedPalUid = null;
    this.mountedSpeciesId = null;
    this.player.mountedMode = null;
    this.player.setMountSeat(null);
    this.player.maxMountJumps = 1;
    this.palAI.isCompanionMounted = false;
    if (!silent) {
      soundFX.playUiClick();
      this.showBanner('Dismounted companion');
    }
  }

  private syncActiveSquadToAI() {
    if (this.raidActive && this.rig.isNight) {
      if (this.mountedPalUid) this.dismountCompanion(true);
      this.activeSquadUids = [];
      this.palAI.syncCompanions([], this.player.position);
      return;
    }
    const maxSquad = getMaxActiveSquad(this.state.playerLevel);
    const partyMap = new Map(
      this.state.pals.filter((p) => p.slot === 'party').map((p) => [p.uid, p])
    );
    this.activeSquadUids = this.activeSquadUids
      .filter((uid) => {
        const p = partyMap.get(uid);
        return Boolean(p && p.hp > 0);
      })
      .slice(0, maxSquad);
    const activePals = this.activeSquadUids.map((uid) => partyMap.get(uid)!);
    this.palAI.syncCompanions(activePals, this.player.position);
    this.palAI.setCompanionsColdSuit(this.state.ownedGear.includes('pal_cold_suit'));
  }

  public isNearWorkbench(): boolean {
    const benches = this.baseBuilder.getStationsByKind('workbench');
    return benches.some(
      (b) => Math.hypot(b.x - this.player.position.x, b.z - this.player.position.z) <= 4.5
    );
  }

  public cyclePartySlot(idx: number) {
    const party = this.state.pals.filter((p) => p.slot === 'party');
    if (party.length === 0) return;
    this.dismountCompanion(true);
    this.companionKoTimer = 0;
    this.state.activePartyIndex = ((idx % party.length) + party.length) % party.length;
    if (this.activeSquadUids.length > 0 && getMaxActiveSquad(this.state.playerLevel) === 1) {
      const nextPal = party[this.state.activePartyIndex];
      if (nextPal && nextPal.hp <= 0) {
        this.activeSquadUids = [];
        this.palAI.syncCompanions([], this.player.position);
        this.showBanner(`${nextPal.nickname} is KO (0 HP)! Press [H] or click Revive with Food to bring it back!`);
      } else {
        this.summonActivePartyPal(true);
      }
    }
    soundFX.playUiClick();
    this.emitHudSnapshot();
  }

  public togglePartyPalOut(uid: string) {
    const party = this.state.pals.filter((p) => p.slot === 'party');
    const pal = party.find((p) => p.uid === uid);
    if (!pal) return;
    const idx = party.findIndex((p) => p.uid === uid);
    if (idx >= 0) this.state.activePartyIndex = idx;

    if (this.activeSquadUids.includes(uid)) {
      if (this.mountedPalUid === uid) this.dismountCompanion(true);
      this.activeSquadUids = this.activeSquadUids.filter((id) => id !== uid);
      this.syncActiveSquadToAI();
      soundFX.playUiClick();
      this.showBanner(`${pal.nickname} returned.`);
      this.emitHudSnapshot();
      return;
    }

    if (pal.hp <= 0) {
      soundFX.playCaptureFail();
      this.showBanner(`${pal.nickname} is KO (0 HP)! Feed it Food [H] or click Revive to restore it!`);
      return;
    }

    if (this.raidActive && this.rig.isNight) {
      soundFX.playCaptureFail();
      this.showBanner('Night Raid! Party Pals are sleeping — only your Base Pals defend camp!');
      return;
    }

    const maxSquad = getMaxActiveSquad(this.state.playerLevel);
    while (this.activeSquadUids.length >= maxSquad) {
      const removedUid = this.activeSquadUids.shift();
      if (removedUid && this.mountedPalUid === removedUid) {
        this.dismountCompanion(true);
      }
    }
    this.activeSquadUids.push(uid);
    this.syncActiveSquadToAI();
    soundFX.playSummon();
    this.showBanner(`Go, ${pal.nickname}! (${this.activeSquadUids.length}/${maxSquad} Out)`);
    this.emitHudSnapshot();
  }

  public summonActivePartyPal(forceSummon = false) {
    const party = this.state.pals.filter((p) => p.slot === 'party');
    if (party.length === 0) {
      this.showBanner('No pets in your party yet!');
      return;
    }
    if (this.raidActive && this.rig.isNight) {
      soundFX.playCaptureFail();
      this.showBanner('Night Raid! Party Pals are sleeping — Base Pals are fighting to defend!');
      return;
    }
    const maxSquad = getMaxActiveSquad(this.state.playerLevel);
    const safeIdx = ((this.state.activePartyIndex % party.length) + party.length) % party.length;
    const selected = party[safeIdx];

    if (forceSummon) {
      if (!selected || selected.hp <= 0) return;
      if (!this.activeSquadUids.includes(selected.uid)) {
        if (this.activeSquadUids.length >= maxSquad) {
          const removedUid = this.activeSquadUids.shift();
          if (removedUid && this.mountedPalUid === removedUid) this.dismountCompanion(true);
        }
        this.activeSquadUids.push(selected.uid);
        this.syncActiveSquadToAI();
      }
      this.emitHudSnapshot();
      return;
    }

    // Pressing [E] toggles ONLY the currently selected Pal (never dumps the whole bag out!)
    if (selected) {
      this.togglePartyPalOut(selected.uid);
    }
  }

  public fastTravelToShrine(shrineId: string, _allowFromStation = false) {
    if (this.pendingTravelTarget || this.player.isTeleporting()) return;

    const box = this.baseBuilder.getPalboxPos();
    // Free travel ONLY when standing right at an unlocked Teleporter; remote warping uses 1 Travel Ball!
    const atTeleporter = Boolean(this.nearbyShrineId);
    const useTravelBall = !atTeleporter;
    if (shrineId === 'palbox') {
      if (!box) {
        soundFX.playCaptureFail();
        this.showBanner('Build a Camp Beacon [B] first to fast-travel home.');
        return;
      }
    } else {
      if (shrineId === this.nearbyShrineId) {
        soundFX.playCaptureFail();
        this.showBanner('You are already standing at this Teleporter!');
        return;
      }
      const cfg = SHRINE_CONFIGS.find((s) => s.id === shrineId);
      if (cfg && isIslandLocked(cfg.islandId, this.state.defeatedBossCaves ?? [])) {
        soundFX.playCaptureFail();
        this.showBanner('Island Locked! Defeat Green Haven Bosses first.');
        return;
      }
      if (!this.state.discoveredShrines.includes(shrineId)) {
        soundFX.playCaptureFail();
        this.showBanner('Visit that Teleporter on foot first to unlock fast travel!');
        return;
      }
      this.syncOuterWorldIfNeeded(0, 0, true);
      const shrine = this.world.shrines.find((s) => s.id === shrineId);
      if (!shrine) return;
    }

    if (useTravelBall) {
      const ownedTravel = this.state.inventory.spheresTravel || 0;
      if (ownedTravel <= 0) {
        soundFX.playCaptureFail();
        this.showBanner('No Travel Balls left! Walk to a Teleporter to travel free or find/buy a Travel Ball.');
        return;
      }
      this.state.inventory.spheresTravel = Math.max(0, ownedTravel - 1);
      this.syncEquippedSphere();
      this.showBanner(`Travel Ball used! (${this.state.inventory.spheresTravel} left)`);
      this.persistState();
    }
    this.activeBossCave = null;
    this.rig.inBossCave = false;
    this.rig.inCathedralColosseum = false;
    this.rig.inFinalCitadel = false;
    this.dismountCompanion(true);
    this.player.triggerTravelSlam();
    soundFX.playTravelSlam();
    this.pendingTravelTarget = shrineId;
    this.pendingTravelTimer = 0.85;
    this.pendingTravelWarped = false;
    this.resetTransientInputs();
    this.emitHudSnapshot();
  }

  private executeTravelWarp(shrineId: string) {
    const box = this.baseBuilder.getPalboxPos();
    let destName = 'Destination';
    if (shrineId === 'palbox' && box) {
      this.syncOuterWorldIfNeeded(box.x, box.z, Math.hypot(box.x, box.z) >= 340);
      const tx = box.x + 2.5;
      const tz = box.z + 2.5;
      const ty = Math.max(box.y + 0.4, this.world.getGroundHeight(tx, tz) + 0.35);
      this.player.position.set(tx, ty, tz);
      destName = 'Home Camp';
    } else {
      this.syncOuterWorldIfNeeded(0, 0, true);
      const shrine = this.world.shrines.find((s) => s.id === shrineId);
      if (!shrine) return;
      const tx = shrine.x + 2.5;
      const tz = shrine.z + 2.5;
      const ty = Math.max(shrine.y + 0.4, this.world.getGroundHeight(tx, tz) + 0.35);
      this.player.position.set(tx, ty, tz);
      destName = shrine.name;
    }
    this.player.velocity.set(0, 0, 0);
    this.player.isGliding = false;
    this.player.triggerTravelArrive();
    this.player.snapCamera(this.rig.camera, this.world, this.baseBuilder, this.physics);
    if (this.activeSquadUids.length > 0) {
      this.palAI.syncCompanions([], this.player.position);
      this.syncActiveSquadToAI();
    }
    this.palAI.spawnBurst(this.player.position, '#22d3ee', 28);
    soundFX.playTravelArrive();
    this.showBanner(`Teleported to ${destName}!`);
    this.persistState();
    this.emitHudSnapshot();
  }

  private getNearestWorkbenchPos(): { x: number; z: number } | null {
    const benches = this.baseBuilder.getStationsByKind('workbench');
    if (benches.length === 0) return null;
    let best = benches[0];
    let bestD = Infinity;
    for (const b of benches) {
      const d = Math.hypot(b.x - this.player.position.x, b.z - this.player.position.z);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return { x: best.x, z: best.z };
  }

  public assignCraftBenchWorker(uid: string | null) {
    if (!uid) {
      this.craftBenchWorkerUid = null;
      if (this.activeCraftJob) {
        this.activeCraftJob.assignedPalUid = null;
      }
      this.palAI.setWorkbenchCraftState(null, null);
      soundFX.playUiClick();
      this.emitHudSnapshot();
      return;
    }
    const pal = this.state.pals.find((p) => p.uid === uid);
    if (!pal || pal.hp <= 0) {
      soundFX.playCaptureFail();
      this.showBanner('Select a healthy Pal to assist at the Workbench!');
      return;
    }
    this.craftBenchWorkerUid = uid;
    this.palAI.setBaseWorkerOrder(uid, 'workbench');
    if (this.activeCraftJob) {
      this.activeCraftJob.assignedPalUid = uid;
      const benchPos = this.getNearestWorkbenchPos();
      this.palAI.setWorkbenchCraftState(uid, benchPos);
    }
    soundFX.playUiClick();
    this.showBanner(`${pal.nickname} (Lv.${pal.level}) deployed to craft at the Workbench!`);
    this.emitHudSnapshot();
  }

  public commandBasePal(
    palUid: string,
    order: 'workbench' | 'cook' | 'gather' | 'guard' | 'rest'
  ) {
    const pal = this.state.pals.find((p) => p.uid === palUid);
    if (!pal || pal.hp <= 0) return;
    this.palAI.setBaseWorkerOrder(palUid, order);
    if (order === 'workbench') {
      this.craftBenchWorkerUid = palUid;
      const benchPos = this.getNearestWorkbenchPos();
      if (this.activeCraftJob) {
        this.activeCraftJob.assignedPalUid = palUid;
      }
      if (benchPos) {
        this.palAI.setWorkbenchCraftState(palUid, benchPos);
      }
      this.showBanner(`${pal.nickname} (Lv.${pal.level}) ordered to Work at Workbench!`);
    } else {
      if (this.craftBenchWorkerUid === palUid) {
        this.craftBenchWorkerUid = null;
        this.palAI.setWorkbenchCraftState(null, null);
      }
      const labelMap = {
        cook: 'Cook at Hearth',
        gather: 'Gather Resources',
        guard: 'Guard Base',
        rest: 'Rest & Sleep',
      };
      this.showBanner(`${pal.nickname} ordered to ${labelMap[order]}!`);
    }
    soundFX.playUiClick();
    this.emitHudSnapshot();
  }

  public cancelCraftJob() {
    if (!this.activeCraftJob) return;
    if (this.activeCraftCost) {
      for (const [k, v] of Object.entries(this.activeCraftCost)) {
        this.state.inventory[k as keyof Inventory] =
          (this.state.inventory[k as keyof Inventory] || 0) + (v || 0);
      }
    }
    const label = this.activeCraftJob.label;
    this.activeCraftJob = null;
    this.activeCraftCost = null;
    this.palAI.setWorkbenchCraftState(null, null);
    soundFX.playUiClick();
    this.showBanner(`Cancelled ${label} — materials refunded!`);
    this.persistState();
    this.emitHudSnapshot();
  }

  private startTimedCraftJob(
    kind: ActiveCraftJob['kind'],
    itemId: string,
    label: string,
    count: number,
    cost: Partial<Inventory>
  ): boolean {
    if (this.activeCraftJob) {
      soundFX.playCaptureFail();
      this.showBanner(`Already crafting ${this.activeCraftJob.label} — wait or cancel first.`);
      return false;
    }
    this.baseBuilder.spendCost(cost, this.state.inventory);
    const totalSec = getCraftDurationSec(kind, itemId, count);
    const worker = this.craftBenchWorkerUid
      ? this.state.pals.find((p) => p.uid === this.craftBenchWorkerUid && p.hp > 0)
      : this.state.pals.find((p) => p.slot === 'base' && p.hp > 0);
    if (worker) {
      this.craftBenchWorkerUid = worker.uid;
    } else {
      this.craftBenchWorkerUid = null;
    }

    this.activeCraftCost = { ...cost };
    this.activeCraftJob = {
      id: `craft_${Date.now()}`,
      kind,
      itemId,
      label,
      count,
      remainingSec: totalSec,
      totalSec,
      assignedPalUid: worker ? worker.uid : null,
    };
    const benchPos = this.getNearestWorkbenchPos();
    if (worker && benchPos) {
      this.palAI.setWorkbenchCraftState(worker.uid, benchPos);
    }
    soundFX.playUiClick();
    this.showBanner(`Crafting ${label} (${totalSec}s)...`);
    this.persistState();
    this.emitHudSnapshot();
    return true;
  }

  public fireMountedSkill(skillIdx: number) {
    if (!this.mountedPalUid || !this.mountedSpeciesId) return;
    const mountPal = this.state.pals.find((p) => p.uid === this.mountedPalUid);
    if (!mountPal) return;
    this.player.notifyRiderAim();
    _projDir
      .set(
        -Math.sin(this.player.cameraYaw) * Math.cos(this.player.cameraPitch),
        Math.max(-0.35, -Math.sin(this.player.cameraPitch) + 0.08),
        -Math.cos(this.player.cameraYaw) * Math.cos(this.player.cameraPitch)
      )
      .normalize();
    _throwOrigin.set(
      this.player.position.x,
      this.player.position.y + this.player.getRideLift(),
      this.player.position.z
    );
    const fired = this.palAI.fireMountedSkill(skillIdx, _throwOrigin, _projDir, mountPal);
    if (fired) {
      if (fired.pattern === 'slam_wave') {
        this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.42);
        if (this.mountedSpeciesId === 'mammorest' && this.mountedSlamTimer <= 0) {
          this.mountedSlamTimer = 0.85;
          this.mountedSlamImpactDone = true;
        }
      } else if (fired.pattern === 'nova_ring') {
        this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.28);
      } else if (fired.pattern === 'dash_charge') {
        this.player.addVelocityImpulse(fired.dirX * 30, fired.dirZ * 30, 3.2);
      }
      this.showBanner(`${mountPal.nickname} used ${fired.name}!`);
    }
  }

  public advanceWorkbenchCraft(hitSeconds = 1.65): boolean {
    if (!this.activeCraftJob) return false;
    this.player.triggerAttackAnim(1, false);
    this.activeCraftJob.remainingSec = Math.max(0, this.activeCraftJob.remainingSec - hitSeconds);
    soundFX.playBuild();
    const pct = Math.min(
      100,
      Math.round((1 - this.activeCraftJob.remainingSec / Math.max(0.5, this.activeCraftJob.totalSec)) * 100)
    );
    this.palAI.addDamagePopup(this.player.position, `CRAFT ${pct}%`, '#38bdf8', 0.95);
    const benchPos = this.getNearestWorkbenchPos();
    if (benchPos) {
      this.baseBuilder.setWorkbenchCraftHologram(benchPos.x, benchPos.z, pct / 100, true);
    }
    if (this.activeCraftJob.remainingSec <= 0) {
      this.completeActiveCraftJob();
      this.baseBuilder.setWorkbenchCraftHologram(0, 0, 0, false);
    } else {
      this.emitHudSnapshot();
    }
    return true;
  }

  private completeActiveCraftJob() {
    const job = this.activeCraftJob;
    if (!job) return;
    this.activeCraftJob = null;
    this.activeCraftCost = null;
    this.palAI.setWorkbenchCraftState(null, null);

    if (job.kind === 'weapon') {
      const id = job.itemId as WeaponId;
      if (!this.state.ownedWeapons.includes(id)) {
        this.state.ownedWeapons.push(id);
      }
      if (id === 'bomb' || id === 'fire_bomb') {
        const invKey = id === 'fire_bomb' ? 'fireBombs' : 'bombs';
        const added = Math.max(1, job.count || 5);
        this.state.inventory[invKey] = (this.state.inventory[invKey] ?? 0) + added;
        this.state.equippedWeapon = id;
        this.player.setEquippedWeapon(id);
        this.showBanner(`Crafted +${added} ${job.label}! (Total: ${this.state.inventory[invKey]})`);
      } else {
        this.state.equippedWeapon = id;
        this.player.setEquippedWeapon(id);
        this.showBanner(`Finished Crafting & Equipped ${job.label}!`);
      }
    } else if (job.kind === 'sphere') {
      const tier = job.itemId as SphereTier;
      const invKey = getSphereInvKey(tier);
      this.state.inventory[invKey] = (this.state.inventory[invKey] || 0) + job.count;
      if (tier !== 'travel') {
        this.equippedSphere = tier;
      } else {
        this.syncEquippedSphere();
      }
      this.showBanner(`Finished Crafting ${job.label}!`);
    } else if (job.kind === 'gear') {
      const id = job.itemId as CraftGearId;
      if (!this.state.ownedGear.includes(id)) {
        this.state.ownedGear.push(id);
      }
      const oldMax = this.playerMaxHp;
      this.playerMaxHp = this.computePlayerMaxHp();
      if (this.playerMaxHp > oldMax) {
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + (this.playerMaxHp - oldMax));
      }
      this.player.setProGlider(this.state.ownedGear.includes('glider_pro'));
      this.player.setTurboSaddle(this.state.ownedGear.includes('sky_saddle'));
      this.player.setColdGearVisuals(
        this.state.ownedGear.includes('cold_suit'),
        this.state.ownedGear.includes('winter_boots')
      );
      this.palAI.setCompanionsColdSuit(this.state.ownedGear.includes('pal_cold_suit'));
      this.grantXp(25);
      this.showBanner(`Finished Crafting ${job.label}!`);
    } else if (job.kind === 'material') {
      if (job.itemId === 'gunpowder') {
        this.state.inventory.gunpowder += job.count;
        this.pushLoot(`+${job.count} Gunpowder`);
        this.showBanner(`Finished Crafting +${job.count} Gunpowder!`);
      } else if (job.itemId === 'breedingCake') {
        this.state.inventory.breedingCake = (this.state.inventory.breedingCake || 0) + job.count;
        this.pushLoot(`+${job.count} Breeding Cake`);
        this.showBanner(`Baked +${job.count} Breeding Cake! Load it into your Breeding Farm to pair 2 Pals!`);
      } else if (job.itemId === 'shockTonic') {
        this.state.inventory.shockTonic = (this.state.inventory.shockTonic || 0) + job.count;
        this.pushLoot(`+${job.count} Shock-Insulator Tonic`);
        this.showBanner(`Crafted +${job.count} Shock-Insulator Tonic (blocks Lv.60 Electric Shock & Battery Drain)!`);
      } else if (job.itemId === 'guardianSeal') {
        this.state.inventory.guardianSeal = (this.state.inventory.guardianSeal || 0) + job.count;
        this.pushLoot(`+${job.count} Guardian Seal`);
        this.showBanner(`Forged +${job.count} Guardian Seal (weakens Village Barrier & boosts Boss capture)!`);
      } else if (job.itemId === 'firstAid') {
        this.state.inventory.firstAid = (this.state.inventory.firstAid || 0) + job.count;
        this.pushLoot(`+${job.count} First Aid Kit`);
        this.showBanner(`Crafted +${job.count} First Aid Kit!`);
      }
    }

    soundFX.playBuild();
    this.grantXp(15);
    this.persistState();
    this.emitHudSnapshot();
  }

  public craftWeapon(id: WeaponId): boolean {
    const spec = WEAPONS[id];
    const isBomb = id === 'bomb' || id === 'fire_bomb';
    if (!isBomb && this.state.ownedWeapons.includes(id)) {
      this.state.equippedWeapon = id;
      this.player.setEquippedWeapon(id);
      soundFX.playUiClick();
      this.showBanner(`Equipped ${spec.name}`);
      this.emitHudSnapshot();
      return true;
    }
    if (spec.requiresWorkbench && !this.isNearWorkbench()) {
      this.showBanner('Stand near a built Crafting Bench [F] to craft this!');
      return false;
    }
    if (spec.techId && !this.state.unlockedTech.includes(spec.techId)) {
      this.showBanner(`Unlock ${spec.name} in Tech Tree [Tab] first!`);
      return false;
    }
    if (!this.baseBuilder.canAfford(spec.cost, this.state.inventory)) {
      this.showBanner('Missing crafting materials!');
      return false;
    }
    const batchCount = isBomb ? 5 : 1;
    return this.startTimedCraftJob('weapon', id, spec.name, batchCount, spec.cost);
  }

  public craftSphere(tier: SphereTier, count = 1): boolean {
    const spec = SPHERES[tier];
    if (spec.requiresWorkbench && !this.isNearWorkbench()) {
      this.showBanner('Stand near a built Crafting Bench [F] to craft this Ball!');
      return false;
    }
    if (spec.techId && !this.state.unlockedTech.includes(spec.techId)) {
      this.showBanner(`Unlock ${spec.name} in Tech Tree [Tab] first!`);
      return false;
    }
    const totalCost: Partial<Inventory> = {};
    for (const [k, v] of Object.entries(spec.cost)) {
      totalCost[k as keyof Inventory] = (v || 0) * count;
    }
    if (!this.baseBuilder.canAfford(totalCost, this.state.inventory)) {
      this.showBanner('Not enough resources!');
      return false;
    }
    return this.startTimedCraftJob('sphere', tier, `${count}x ${spec.name}`, count, totalCost);
  }

  public craftGear(id: CraftGearId): boolean {
    const spec = CRAFT_GEAR[id];
    if (this.state.ownedGear.includes(id)) {
      this.showBanner(`Already crafted ${spec.name}!`);
      return true;
    }
    if (spec.requiresWorkbench && !this.isNearWorkbench()) {
      this.showBanner('Stand near a built Crafting Bench [F] to craft gear!');
      return false;
    }
    if (!this.baseBuilder.canAfford(spec.cost, this.state.inventory)) {
      this.showBanner('Missing crafting materials!');
      return false;
    }
    return this.startTimedCraftJob('gear', id, spec.name, 1, spec.cost);
  }

  public craftMaterial(kind: 'gunpowder' | 'breedingCake' | 'shockTonic' | 'guardianSeal' | 'firstAid'): boolean {
    if (kind === 'gunpowder') {
      if (!this.isNearWorkbench()) {
        this.showBanner('Stand near a built Crafting Bench [F] to craft Gunpowder!');
        return false;
      }
      const cost: Partial<Inventory> = { coal: 2, sulfur: 1 };
      if (!this.baseBuilder.canAfford(cost, this.state.inventory)) {
        this.showBanner('Need 2 Coal and 1 Sulfur to craft Gunpowder!');
        return false;
      }
      return this.startTimedCraftJob('material', 'gunpowder', '2x Gunpowder', 2, cost);
    }
    if (kind === 'breedingCake') {
      const hasStove =
        this.baseBuilder.getStationsByKind('kitchen_stove').length > 0 ||
        this.baseBuilder.getStationsByKind('campfire').length > 0;
      if (!hasStove) {
        this.showBanner('Build a Kitchen Stove or Campfire [B] to bake Breeding Cake!');
        return false;
      }
      const cost: Partial<Inventory> = { berries: 5, apples: 2, mushrooms: 2, cookedFood: 1 };
      if (!this.baseBuilder.canAfford(cost, this.state.inventory)) {
        this.showBanner('Need 5 Berries, 2 Apples, 2 Mushrooms & 1 Cooked Meal to bake a Breeding Cake!');
        return false;
      }
      return this.startTimedCraftJob('material', 'breedingCake', '1x Breeding Cake', 1, cost);
    }
    if (kind === 'shockTonic') {
      if (!this.isNearWorkbench()) {
        this.showBanner('Stand near a built Crafting Bench [F] to brew Shock-Insulator Tonic!');
        return false;
      }
      const cost: Partial<Inventory> = { aetherShard: 3, berries: 4, fiber: 3 };
      if (!this.baseBuilder.canAfford(cost, this.state.inventory)) {
        this.showBanner('Need 3 Aether Shards, 4 Berries & 3 Fiber for Shock-Insulator Tonic!');
        return false;
      }
      return this.startTimedCraftJob('material', 'shockTonic', '2x Shock-Insulator Tonic', 2, cost);
    }
    if (kind === 'guardianSeal') {
      if (!this.isNearWorkbench()) {
        this.showBanner('Stand near a built Crafting Bench [F] to forge a Guardian Seal!');
        return false;
      }
      const cost: Partial<Inventory> = { ingot: 3, coal: 4, aetherShard: 5 };
      if (!this.baseBuilder.canAfford(cost, this.state.inventory)) {
        this.showBanner('Need 3 Ingots, 4 Coal & 5 Aether Shards to forge a Guardian Seal!');
        return false;
      }
      return this.startTimedCraftJob('material', 'guardianSeal', '1x Guardian Seal', 1, cost);
    }
    if (kind === 'firstAid') {
      if (!this.isNearWorkbench()) {
        this.showBanner('Stand near a built Crafting Bench [F] to craft First Aid Kits!');
        return false;
      }
      const cost: Partial<Inventory> = { fiber: 4, berries: 3, cookedFood: 1 };
      if (!this.baseBuilder.canAfford(cost, this.state.inventory)) {
        this.showBanner('Need 4 Fiber, 3 Berries & 1 Cooked Meal to craft a First Aid Kit!');
        return false;
      }
      return this.startTimedCraftJob('material', 'firstAid', '2x First Aid Kit', 2, cost);
    }
    return false;
  }

  public unlockTech(techId: string): boolean {
    const node = TECH_NODES.find((n) => n.id === techId);
    if (!node) return false;
    if (this.state.unlockedTech.includes(techId)) return true;
    if (this.state.playerLevel < node.reqLevel) {
      this.showBanner(`Requires Player Level ${node.reqLevel}`);
      return false;
    }
    if (this.state.techPoints < node.costPoints) {
      this.showBanner('Not enough Tech Points!');
      return false;
    }
    this.state.techPoints -= node.costPoints;
    this.state.unlockedTech.push(techId);
    if (techId === 'tech_shield') {
      this.maxShield = 60;
      this.shield = 60;
    }
    soundFX.playLevelUp();
    this.showBanner(`Unlocked Blueprint: ${node.name}`);
    this.persistState();
    this.emitHudSnapshot();
    return true;
  }

  public advanceGuideConversation(
    action: 'next' | 'yes' | 'no' | 'accept_trade' | 'buy_gold' | 'accept_hospitality' | 'another' | 'close'
  ) {
    const g = this.activeGuide;
    if (!g) return;
    if (action === 'close') {
      this.dismissGuide();
      return;
    }

    if (action === 'accept_hospitality' && g.isHospitalityHost) {
      const npc = this.world.guideNpcs.find((n) => n.id === g.id);
      if (npc?.homePos) {
        this.dismountCompanion(true);
        this.player.position.set(npc.homePos.x, npc.homePos.y, npc.homePos.z);
        this.player.posture = 'sit';
        this.player.snapPosture('sit');
        this.state.posture = 'sit';
      }
      this.player.triggerEatAnim();
      this.playerHp = this.playerMaxHp;
      this.state.playerHunger = 100;
      this.state.inventory.cookedFood = (this.state.inventory.cookedFood || 0) + 2;
      g.hospitalityServed = true;
      g.step = 'completed';
      soundFX.playLevelUp();
      const meal = g.hospitalityMealName ?? 'Hot Village Feast';
      this.pushLoot(`🍽️ Ate ${meal} (+100% HP/Food, +2 Cooked Meals!)`);
      this.showBanner(`${g.name} seated you inside their home and served ${meal}! (+100% HP & Food, +2 Cooked Meals)`);
      this.persistState();
      this.emitHudSnapshot();
      return;
    }

    if (!g.isMerchant || !g.offers || g.offers.length === 0) {
      if (g.step === 'greeting' && action === 'next') {
        g.step = 'conversation';
        this.emitHudSnapshot();
      } else {
        this.dismissGuide();
      }
      return;
    }

    const totalOffers = g.offers.length;
    const offer = g.offers[g.currentOfferIndex % totalOffers];

    if (g.step === 'greeting' && action === 'next') {
      g.step = 'conversation';
    } else if (g.step === 'conversation' && action === 'next') {
      g.step = 'offer';
    } else if (g.step === 'offer') {
      if (action === 'yes') {
        g.step = 'agree';
      } else if (action === 'no') {
        g.step = 'declined';
      }
    } else if (g.step === 'declined' && action === 'another') {
      g.currentOfferIndex = (g.currentOfferIndex + 1) % totalOffers;
      g.step = 'offer';
    } else if (g.step === 'agree') {
      if (action === 'no') {
        g.step = 'declined';
      } else if ((action === 'accept_trade' || action === 'buy_gold') && offer) {
        if (action === 'buy_gold') {
          const price = offer.goldPrice ?? 150;
          const goldAvail = this.state.inventory.gold || 0;
          if (goldAvail < price) {
            soundFX.playCaptureFail();
            this.showBanner(`Need ${price} Gold (have ${goldAvail}).`);
            this.emitHudSnapshot();
            return;
          }
          this.state.inventory.gold = goldAvail - price;
        } else {
          const avail = this.state.inventory[offer.costItem] || 0;
          if (avail < offer.costQty) {
            soundFX.playCaptureFail();
            this.showBanner(`Need ${offer.costQty}x ${offer.costLabel} (have ${avail}).`);
            this.emitHudSnapshot();
            return;
          }
          this.state.inventory[offer.costItem] = avail - offer.costQty;
        }

        if (offer.palSpeciesId && PAL_SPECIES[offer.palSpeciesId]) {
          const sp = PAL_SPECIES[offer.palSpeciesId];
          const lv = offer.palLevel ?? 15;
          const { slot } = this.assignNewPalSlot(lv);
          const passives = rollPalPassives(offer.palSpeciesId, 2);
          const ivHp = 60 + Math.floor(Math.random() * 41);
          const ivAtk = 60 + Math.floor(Math.random() * 41);
          const ivDef = 60 + Math.floor(Math.random() * 41);
          const stats = calculatePalStats(sp, lv, Math.round((ivHp + ivAtk + ivDef) / 3), offer.isRare ? 2 : 1);
          const maxEnergy = Math.round(120 + lv * 5 + stats.attack * 0.6);
          const boughtPal: PalInstance = {
            uid: `shop_${Date.now()}_${Math.floor(Math.random() * 999)}`,
            speciesId: offer.palSpeciesId,
            nickname: sp.name,
            level: lv,
            xp: 0,
            stars: offer.isRare ? 2 : 1,
            hp: stats.hp,
            maxHp: stats.hp,
            attack: stats.attack,
            defense: stats.defense,
            ivHp,
            ivAtk,
            ivDef,
            statueLevel: 0,
            trustLevel: 1,
            isAlpha: false,
            isCapturedBoss: Boolean(offer.isRare || offer.palSpeciesId === 'grizzbolt'),
            slot,
            sanity: 100,
            hunger: 100,
            energy: maxEnergy,
            maxEnergy,
            passives,
          };
          this.state.pals.push(boughtPal);
          this.state.paldeckCaught[offer.palSpeciesId] = (this.state.paldeckCaught[offer.palSpeciesId] || 0) + 1;
          soundFX.playCaptureSuccess();
          this.pushLoot(`✨ Bought Lv.${lv} ${sp.name} -> ${slot.toUpperCase()}!`);
          this.showBanner(`Purchased Lv.${lv} ${sp.name} (keeps all 20-30 special skills!) -> Added to ${slot.toUpperCase()}!`);
        } else {
          this.state.inventory[offer.productItem] =
            (this.state.inventory[offer.productItem] || 0) + offer.productQty;
          soundFX.playCaptureSuccess();
          const paidStr = action === 'buy_gold' ? `${offer.goldPrice ?? 150} Gold` : `${offer.costQty}x ${offer.costLabel}`;
          this.pushLoot(`+${offer.productQty} ${offer.productLabel} (-${paidStr})`);
          this.showBanner(`Purchased ${offer.productQty}x ${offer.productLabel} for ${paidStr}!`);
        }
        this.persistState();
        g.step = 'completed';
      }
    } else if (g.step === 'completed' && action === 'another') {
      g.currentOfferIndex = (g.currentOfferIndex + 1) % totalOffers;
      g.step = 'offer';
    }

    this.emitHudSnapshot();
  }

  public allocateStat(stat: 'hpBonus' | 'staminaBonus' | 'attackBonus' | 'workBonus') {
    if (this.state.statPoints <= 0) return;
    this.state.statPoints -= 1;
    this.state.playerStats[stat] += 1;
    this.playerMaxHp = this.computePlayerMaxHp();
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 45);
    this.maxStamina = 100 + this.state.playerStats.staminaBonus * 20;
    this.stamina = this.maxStamina;
    soundFX.playLevelUp();
    this.persistState();
    this.emitHudSnapshot();
  }

  public assignPalSlot(uid: string, slot: 'party' | 'base' | 'box') {
    const pal = this.state.pals.find((p) => p.uid === uid);
    if (!pal) return;
    if (slot === 'party') {
      const maxParty = getMaxPartySize(this.state.playerLevel);
      const currentParty = this.state.pals.filter((p) => p.slot === 'party');
      if (currentParty.length >= maxParty) {
        this.showBanner(`Party full (max ${maxParty} pets at Lv.${this.state.playerLevel}). Move one to Pet Box first.`);
        return;
      }
    }
    if (slot === 'base') {
      if (pal.hp <= 0) {
        this.showBanner(`${pal.nickname} is KO! Revive it with Food first before assigning camp work.`);
        return;
      }
      if (!this.baseBuilder.getPalboxPos()) {
        this.showBanner('Place a Home Terminal first to assign camp helpers!');
        return;
      }
      const currentBase = this.state.pals.filter((p) => p.slot === 'base');
      if (currentBase.length >= 10) {
        this.showBanner('Camp helper slots are full (max 10).');
        return;
      }
    }
    pal.slot = slot;
    if (slot === 'box' && pal.hp <= 0) {
      pal.reviveTimerSec = pal.reviveTimerSec ?? 600;
    } else if (pal.hp > 0) {
      pal.reviveTimerSec = undefined;
    }
    const workers = this.state.pals.filter((p) => p.slot === 'base');
    this.palAI.syncBaseWorkers(workers, this.baseBuilder.getPalboxPos());
    if (this.activeSquadUids.length > 0) {
      this.syncActiveSquadToAI();
    }
    soundFX.playUiClick();
    this.persistState();
    this.emitHudSnapshot();
  }

  private generateUniqueFusionColor(speciesA: PalSpeciesId, speciesB: PalSpeciesId): string {
    const colA = new THREE.Color(PAL_SPECIES[speciesA].primaryColor || '#38bdf8');
    const colB = new THREE.Color(PAL_SPECIES[speciesB].primaryColor || '#f59e0b');
    const mixed = colA.clone().lerp(colB, 0.5);
    const hsl = { h: 0, s: 0, l: 0 };
    mixed.getHSL(hsl);
    // Keep fused color vibrant & unmistakable
    hsl.s = THREE.MathUtils.clamp(Math.max(hsl.s, 0.58), 0.55, 0.92);
    hsl.l = THREE.MathUtils.clamp(hsl.l, 0.44, 0.66);

    const usedColors = new Set(
      this.state.pals
        .map((p) => p.fusionColorHex?.toLowerCase())
        .filter((c): c is string => Boolean(c))
    );
    const candidate = new THREE.Color();
    for (let attempt = 0; attempt < 24; attempt++) {
      const h = (hsl.h + attempt * 0.117) % 1;
      const l = attempt % 2 === 0 ? hsl.l : THREE.MathUtils.clamp(hsl.l + (attempt % 4 === 1 ? 0.08 : -0.07), 0.36, 0.72);
      candidate.setHSL(h, hsl.s, l);
      const hex = `#${candidate.getHexString()}`;
      if (!usedColors.has(hex.toLowerCase())) {
        return hex;
      }
    }
    return `#${candidate.setHSL(Math.random(), 0.75, 0.56).getHexString()}`;
  }

  private generateBlendedFusionName(nameA: string, nameB: string): string {
    const cleanA = nameA.trim();
    const cleanB = nameB.trim();
    const wordsA = cleanA.split(/\s+/);
    const wordsB = cleanB.split(/\s+/);
    if (wordsA.length >= 2 && wordsB.length >= 2) {
      const lastB = wordsB[wordsB.length - 1];
      if (wordsA[wordsA.length - 1].toLowerCase() !== lastB.toLowerCase()) {
        return `${wordsA.slice(0, -1).join(' ')} ${lastB}`;
      }
      return `${wordsB[0]} ${wordsA[wordsA.length - 1]}`;
    }
    if (wordsA.length >= 2 && wordsB.length === 1) {
      return `${wordsA[0]} ${wordsB[0]}`;
    }
    if (wordsA.length === 1 && wordsB.length >= 2) {
      return `${wordsA[0]} ${wordsB[wordsB.length - 1]}`;
    }
    // Single-word blend (similar to parent A with its tail swapped from parent B!)
    const stem = cleanA.slice(0, Math.max(2, Math.ceil(cleanA.length * 0.6)));
    const tail = cleanB.slice(Math.max(0, Math.floor(cleanB.length * 0.45)));
    const merged = `${stem}${tail.toLowerCase()}`;
    return merged.toLowerCase() === cleanA.toLowerCase() ? `${cleanA} Nova` : merged;
  }

  private clearFusionScene() {
    if (!this.fusionScene) return;
    const grp = this.fusionScene.group;
    this.rig.scene.remove(grp);
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    grp.traverse((child) => {
      const m = child as THREE.Mesh;
      if (m.geometry && !m.geometry.userData?.sharedGeo && !disposedGeos.has(m.geometry)) {
        disposedGeos.add(m.geometry);
        m.geometry.dispose();
      }
      if (m.material) {
        const list = Array.isArray(m.material) ? m.material : [m.material];
        for (const mt of list) {
          if (mt && !mt.userData?.sharedResource && !disposedMats.has(mt)) {
            disposedMats.add(mt);
            mt.dispose();
          }
        }
      }
    });
    this.fusionScene = null;
    this.player.setCutscenePose(false);
  }

  private startFusionCinematic(
    targetPal: PalInstance,
    fodderPal: PalInstance,
    levelBonus: number,
    style: FusionStyleSpec
  ) {
    // Cleanly dispose any previous fusion scene if somehow still running
    this.clearFusionScene();

    const fwdX = -Math.sin(this.player.cameraYaw);
    const fwdZ = -Math.cos(this.player.cameraYaw);
    const cx = this.player.position.x + fwdX * 7.5;
    const cz = this.player.position.z + fwdZ * 7.5;
    const cy = Math.max(this.player.position.y, this.world.getGroundHeight(cx, cz));
    const center = new THREE.Vector3(cx, cy, cz);

    const group = new THREE.Group();
    group.position.copy(center);

    const parentARig = createPalVisualRig(
      targetPal.speciesId,
      targetPal.isAlpha,
      Math.max(1, targetPal.stars - 1),
      Math.max(1, targetPal.level - levelBonus)
    );
    const parentBRig = createPalVisualRig(
      fodderPal.speciesId,
      fodderPal.isAlpha,
      fodderPal.stars,
      fodderPal.level,
      fodderPal.fusionColorHex,
      fodderPal.fusionStyleId
    );
    const resultRig = createPalVisualRig(
      targetPal.speciesId,
      targetPal.isAlpha,
      targetPal.stars,
      targetPal.level,
      targetPal.fusionColorHex,
      targetPal.fusionStyleId
    );
    resultRig.root.visible = false;

    const choreo = style.choreo;
    const startSep = choreo === 'sky_slam' ? 3.8 : choreo === 'eclipse_merge' ? 3.4 : 2.9;
    parentARig.root.position.set(-startSep, 0, 0);
    parentARig.root.rotation.y = Math.PI * 0.5;
    parentBRig.root.position.set(startSep, 0, 0);
    parentBRig.root.rotation.y = -Math.PI * 0.5;
    resultRig.root.position.set(0, choreo === 'sky_slam' ? 8.2 : 5.8, 0);

    const colHex = targetPal.fusionColorHex ?? style.primaryHex;
    const accentHex = style.accentHex;
    const impactHex = style.impactHex;

    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(2.4, choreo === 'eclipse_merge' ? 4.4 : 3.7, 40),
      new THREE.MeshBasicMaterial({
        color: colHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.14;

    const haloMesh = new THREE.Mesh(
      new THREE.TorusGeometry(choreo === 'spiral_vortex' ? 3.6 : 3.1, 0.16, 10, 40),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    haloMesh.position.y = 2.0;
    haloMesh.rotation.set(style.ringTiltX, 0, style.ringTiltZ);

    const flashRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.38, 12, 40),
      new THREE.MeshBasicMaterial({
        color: impactHex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    flashRing.rotation.x = choreo === 'prism_bloom' ? 0.35 : Math.PI / 2;
    flashRing.position.y = 5.8;

    const shockRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.22, 10, 36),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    shockRing2.rotation.set(0.55, 0, -0.35);
    shockRing2.position.y = 5.8;

    const beamPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 2.2, 24, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    beamPillar.position.y = 12;

    const orbs: THREE.Mesh[] = [];
    const orbGeo =
      style.orbShape === 'octa'
        ? new THREE.OctahedronGeometry(0.32, 0)
        : style.orbShape === 'cone'
        ? new THREE.ConeGeometry(0.24, 0.62, 6)
        : style.orbShape === 'box'
        ? new THREE.BoxGeometry(0.38, 0.38, 0.38)
        : style.orbShape === 'torus'
        ? new THREE.TorusGeometry(0.26, 0.09, 6, 14)
        : new THREE.SphereGeometry(0.26, 10, 8);
    const colA = new THREE.Color(PAL_SPECIES[targetPal.speciesId].primaryColor || colHex);
    const colB = new THREE.Color(PAL_SPECIES[fodderPal.speciesId].primaryColor || accentHex);
    const orbTotal = Math.max(18, Math.min(30, 14 + style.orbCount * 2));
    for (let i = 0; i < orbTotal; i++) {
      const mCol =
        i % 3 === 0 ? new THREE.Color(colHex) : i % 3 === 1 ? new THREE.Color(accentHex) : i % 2 === 0 ? colA : colB;
      const orb = new THREE.Mesh(
        orbGeo,
        new THREE.MeshBasicMaterial({
          color: mCol,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      orbs.push(orb);
      group.add(orb);
    }

    group.add(parentARig.root, parentBRig.root, resultRig.root, ringMesh, haloMesh, flashRing, shockRing2, beamPillar);
    this.rig.scene.add(group);
    this.player.setCutscenePose(true);

    const primaryEl = PAL_SPECIES[targetPal.speciesId].element;
    const secondaryEl = targetPal.fusionSecondaryElement || style.element;

    this.fusionScene = {
      timer: 0,
      duration:
        choreo === 'sky_slam' || choreo === 'meteor_dive'
          ? 7.5
          : choreo === 'lightning_clash' || choreo === 'chrono_mirror'
          ? 6.9
          : 7.2,
      center,
      parentARig,
      parentBRig,
      resultRig,
      ringMesh,
      haloMesh,
      flashRing,
      shockRing2,
      beamPillar,
      orbs,
      group,
      parentAName: PAL_SPECIES[targetPal.speciesId].name,
      parentBName: PAL_SPECIES[fodderPal.speciesId].name,
      resultName: targetPal.nickname,
      resultLevel: targetPal.level,
      resultStars: targetPal.stars,
      resultColor: colHex,
      accentColor: accentHex,
      impactColor: impactHex,
      styleTitle: style.title,
      choreo,
      choreoLabel: style.choreoLabel,
      primaryElement: primaryEl,
      secondaryElement: secondaryEl,
      newSkillNames: (targetPal.fusionUniqueSkills ?? []).map((s) => s.name),
      ringTiltX: style.ringTiltX,
      ringTiltZ: style.ringTiltZ,
      orbitSpeed: style.orbitSpeed,
      levelBonus,
      mergedSoundPlayed: false,
    };
    soundFX.playAttack(true);
    this.emitHudSnapshot();
  }

  public condensePal(targetUid: string, fodderUid: string): boolean {
    if (targetUid === fodderUid) return false;
    const target = this.state.pals.find((p) => p.uid === targetUid);
    const fodderIdx = this.state.pals.findIndex((p) => p.uid === fodderUid);
    if (!target || fodderIdx === -1) return false;
    const fodder = this.state.pals[fodderIdx];
    const canFuse = target.speciesId === fodder.speciesId || target.level === fodder.level;
    if (!canFuse || target.stars >= 4) return false;

    const fodderSnapshot: PalInstance = { ...fodder };
    const spec = PAL_SPECIES[target.speciesId];
    const baseLv = Math.max(target.level, fodder.level);
    const levelBonus = baseLv >= 20 ? 6 : baseLv >= 10 ? 5 : 4;
    const newLevel = Math.min(80, baseLv + levelBonus);
    const salt = Math.floor(Math.random() * 10000) + this.state.pals.length * 37;

    const usedStyleIds = this.state.pals
      .filter((p) => p.uid !== target.uid)
      .map((p) => p.fusionStyleId)
      .filter((s): s is string => Boolean(s));
    const chosenStyle = pickUniqueFusionStyle(target.speciesId, fodder.speciesId, usedStyleIds, salt);
    const uniqueColor =
      chosenStyle.id === target.fusionStyleId
        ? this.generateUniqueFusionColor(target.speciesId, fodder.speciesId)
        : chosenStyle.primaryHex || this.generateUniqueFusionColor(target.speciesId, fodder.speciesId);

    const prevName = target.nickname || spec.name;
    const fodderName = fodder.nickname || PAL_SPECIES[fodder.speciesId].name;
    const rawBlend = this.generateBlendedFusionName(prevName, fodderName);
    const styleWord = chosenStyle.title.split(' ')[0];
    const blendedName =
      rawBlend.toLowerCase() === prevName.toLowerCase()
        ? `${styleWord} ${spec.name}`
        : rawBlend;

    const nextStars = target.stars + 1;
    const forged = forgeFusionPowers(
      target.speciesId,
      fodderSnapshot.speciesId,
      chosenStyle,
      newLevel,
      nextStars,
      salt
    );

    this.state.pals.splice(fodderIdx, 1);
    target.stars = nextStars;
    target.level = newLevel;
    target.fusionColorHex = uniqueColor;
    target.fusionStyleId = chosenStyle.id;
    target.fusionTitle = chosenStyle.title;
    target.fusionChoreo = chosenStyle.choreo;
    target.fusionSecondaryElement = forged.secondaryElement;
    target.fusionUniqueSkills = forged.skills;
    target.fusedFromNames = [prevName, fodderName];
    target.nickname = blendedName;

    const recalc = calculatePalStats(
      spec,
      target.level,
      50,
      target.stars,
      target.statueLevel ?? 0,
      target.trustLevel ?? 0
    );
    target.maxHp = Math.max(Math.round(target.maxHp * 1.15), recalc.hp);
    target.hp = target.maxHp;
    target.attack = Math.max(Math.round(target.attack * 1.14), recalc.attack);
    target.defense = Math.max(Math.round((target.defense ?? 10) * 1.12), recalc.defense);

    this.activeSquadUids = this.activeSquadUids.filter((id) => id !== fodderUid);
    if (this.mountedPalUid === fodderUid || this.mountedPalUid === targetUid) {
      this.dismountCompanion(true);
    }

    // Immediately sync world workers/squad + portraits so Box, Desk, and Side Squad update right away!
    const workers = this.state.pals.filter((p) => p.slot === 'base');
    this.palAI.syncBaseWorkers(workers, this.baseBuilder.getPalboxPos());
    if (this.activeSquadUids.length > 0) this.syncActiveSquadToAI();

    // Launch the unique per-style 3D fusion cutscene!
    this.startFusionCinematic(target, fodderSnapshot, levelBonus, chosenStyle);
    this.persistState();
    return true;
  }

  public getChestInventory(chestId: string): Partial<Inventory> {
    if (!this.state.chestInventories) {
      this.state.chestInventories = {};
    }
    return { ...(this.state.chestInventories[chestId] ?? {}) };
  }

  public depositToChest(chestId: string, item: keyof Inventory, amount: number): boolean {
    const have = Math.floor(this.state.inventory[item] ?? 0);
    const move = Math.max(0, Math.min(have, Math.floor(amount)));
    if (move <= 0) return false;
    if (!this.state.chestInventories) this.state.chestInventories = {};
    const chest = this.state.chestInventories[chestId] ?? (this.state.chestInventories[chestId] = {});
    this.state.inventory[item] = have - move;
    chest[item] = Math.floor(chest[item] ?? 0) + move;
    soundFX.playUiClick();
    this.persistState();
    this.emitHudSnapshot();
    return true;
  }

  public withdrawFromChest(chestId: string, item: keyof Inventory, amount: number): boolean {
    const chest = this.state.chestInventories?.[chestId];
    if (!chest) return false;
    const have = Math.floor(chest[item] ?? 0);
    const move = Math.max(0, Math.min(have, Math.floor(amount)));
    if (move <= 0) return false;
    const next = have - move;
    if (next <= 0) delete chest[item];
    else chest[item] = next;
    this.state.inventory[item] = Math.floor(this.state.inventory[item] ?? 0) + move;
    soundFX.playUiClick();
    const curW = computeBagWeight(this.state.inventory);
    const maxW = getMaxBagWeight(this.state.playerLevel);
    if (curW > maxW) {
      this.showBanner(`Bag Full (${curW}/${maxW} kg)! Moving slower until you store extra items.`);
    }
    this.persistState();
    this.emitHudSnapshot();
    return true;
  }

  public depositAllToChest(chestId: string): number {
    if (!this.state.chestInventories) this.state.chestInventories = {};
    const chest = this.state.chestInventories[chestId] ?? (this.state.chestInventories[chestId] = {});
    let movedTotal = 0;
    for (const k of Object.keys(this.state.inventory) as (keyof Inventory)[]) {
      const qty = Math.floor(this.state.inventory[k] ?? 0);
      if (qty <= 0) continue;
      chest[k] = Math.floor(chest[k] ?? 0) + qty;
      this.state.inventory[k] = 0;
      movedTotal += qty;
    }
    if (movedTotal > 0) {
      soundFX.playUiClick();
      this.showBanner(`Stored ${movedTotal} items safely in chest!`);
      this.persistState();
      this.emitHudSnapshot();
    }
    return movedTotal;
  }

  public withdrawAllFromChest(chestId: string): number {
    const chest = this.state.chestInventories?.[chestId];
    if (!chest) return 0;
    let movedTotal = 0;
    for (const k of Object.keys(chest) as (keyof Inventory)[]) {
      const qty = Math.floor(chest[k] ?? 0);
      if (qty <= 0) continue;
      this.state.inventory[k] = Math.floor(this.state.inventory[k] ?? 0) + qty;
      delete chest[k];
      movedTotal += qty;
    }
    if (movedTotal > 0) {
      soundFX.playUiClick();
      this.showBanner(`Moved ${movedTotal} items from chest into your bag!`);
      this.persistState();
      this.emitHudSnapshot();
    }
    return movedTotal;
  }

  private computeIncubatorComfort(x: number, z: number): { speedMult: number; comfortLabel: string } {
    const nearWarmth = this.baseBuilder.structures.some(
      (st) =>
        (st.pieceId === 'campfire' || st.pieceId === 'furnace') &&
        Math.hypot(st.x - x, st.z - z) <= 14
    );
    const island = this.world.getIslandAt(x, z);
    if (nearWarmth || island.id === 'cinderpeak' || island.id === 'sunspire_desert') {
      return { speedMult: 1.5, comfortLabel: 'Very comfortable!' };
    }
    return { speedMult: 1.0, comfortLabel: 'Comfortable' };
  }

  public startIncubation(structureId: string, kind: EggKind): boolean {
    const st = this.baseBuilder.structures.find(
      (s) => s.id === structureId && s.pieceId === 'egg_incubator'
    );
    if (!st) {
      this.showBanner('Place an Egg Incubator [B] in your camp first!');
      return false;
    }
    if (this.state.incubatingEggs[structureId]) {
      this.showBanner('This Egg Incubator already holds an egg!');
      return false;
    }
    const spec = EGG_SPECS[kind];
    if ((this.state.inventory[spec.invKey] || 0) <= 0) {
      this.showBanner(`No ${spec.name}s in bag! Collect wild eggs or explore.`);
      return false;
    }

    this.state.inventory[spec.invKey] -= 1;
    const { speedMult, comfortLabel } = this.computeIncubatorComfort(st.x, st.z);
    this.state.incubatingEggs[structureId] = {
      structureId,
      eggKind: kind,
      remainingSec: INCUBATION_DURATION_SEC,
      totalSec: INCUBATION_DURATION_SEC,
      speedMult,
      comfortLabel,
    };
    this.baseBuilder.syncIncubatorsVisuals(this.state.incubatingEggs, this.elapsed);
    soundFX.playBuild();
    this.showBanner(`Put ${spec.name} inside! Creature hatches in 5 minutes.`);
    this.persistState();
    this.emitHudSnapshot();
    return true;
  }

  public removeIncubatingEgg(structureId: string): boolean {
    const inc = this.state.incubatingEggs[structureId];
    if (!inc) return false;
    const spec = EGG_SPECS[inc.eggKind];
    this.state.inventory[spec.invKey] = (this.state.inventory[spec.invKey] || 0) + 1;
    delete this.state.incubatingEggs[structureId];
    this.baseBuilder.syncIncubatorsVisuals(this.state.incubatingEggs, this.elapsed);
    soundFX.playUiClick();
    this.showBanner(`Took ${spec.name} back into your bag.`);
    this.persistState();
    this.emitHudSnapshot();
    return true;
  }

  public hatchIncubatorEgg(structureId: string): boolean {
    const inc = this.state.incubatingEggs[structureId];
    if (!inc) return false;
    if (inc.remainingSec > 0.05) {
      const mins = Math.floor(inc.remainingSec / 60);
      const secs = Math.floor(inc.remainingSec % 60);
      this.showBanner(`Still hatching (${mins}:${String(secs).padStart(2, '0')} left)! Campfire nearby speeds +50%.`);
      return false;
    }

    const spec = EGG_SPECS[inc.eggKind];
    const pool = spec.speciesPool;
    const speciesId = pool[Math.floor(Math.random() * pool.length)];
    const palSpec = PAL_SPECIES[speciesId];
    const [minLv, maxLv] = spec.levelRange;
    const level = minLv + Math.floor(Math.random() * (maxLv - minLv + 1));
    const maxHp = Math.round(palSpec.baseHp * (1 + (level - 1) * 0.12));
    const passives = rollPalPassives(speciesId, 2);
    const atk = Math.max(
      1,
      Math.round(palSpec.baseAtk * (1 + (level - 1) * 0.1) * getPalAttackMultiplier(passives))
    );

    const { slot, replacedName } = this.assignNewPalSlot(level);

    const hatched: PalInstance = {
      uid: `pal_egg_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      speciesId,
      nickname: palSpec.name,
      level,
      xp: 0,
      stars: 1,
      hp: maxHp,
      maxHp,
      attack: atk,
      defense: Math.round((palSpec.statProfile?.defense ?? 84) * (1 + (level - 1) * 0.08)),
      ivHp: Math.floor(Math.random() * 101),
      ivAtk: Math.floor(Math.random() * 101),
      ivDef: Math.floor(Math.random() * 101),
      statueLevel: 0,
      trustLevel: 0,
      isAlpha: false,
      slot,
      sanity: 100,
      hunger: 95,
      passives,
    };

    const st = this.baseBuilder.structures.find((s) => s.id === structureId);
    if (st) {
      this.palAI.spawnBurst(new THREE.Vector3(st.x, st.y + 1.15, st.z), spec.color, 16);
    }

    delete this.state.incubatingEggs[structureId];
    this.state.pals.push(hatched);
    this.state.paldeckCaught[speciesId] = (this.state.paldeckCaught[speciesId] || 0) + 1;
    this.grantXp(55);
    if (slot === 'base') {
      const workers = this.state.pals.filter((p) => p.slot === 'base');
      this.palAI.syncBaseWorkers(workers, this.baseBuilder.getPalboxPos());
    }
    this.baseBuilder.syncIncubatorsVisuals(this.state.incubatingEggs, this.elapsed);
    soundFX.playCaptureSuccess();
    this.showBanner(
      replacedName
        ? `Hatched ${spec.name}! Lv.${level} ${palSpec.name} replaced ${replacedName} (moved to Palbox)!`
        : `Hatched ${spec.name}! Lv.${level} ${palSpec.name} came out -> ${slot.toUpperCase()}!`
    );
    this.persistState();
    this.emitHudSnapshot();
    return true;
  }

  public hatchEgg(kind: EggKind): boolean {
    const incubators = this.baseBuilder.getStationsByKind('egg_incubator');
    if (incubators.length === 0) {
      this.showBanner('Place an Egg Incubator [B] in your camp first to hatch eggs!');
      return false;
    }
    const empty = incubators.find((inc) => !this.state.incubatingEggs[inc.id]);
    if (!empty) {
      const ready = incubators.find((inc) => {
        const st = this.state.incubatingEggs[inc.id];
        return Boolean(st && st.remainingSec <= 0);
      });
      if (ready) {
        return this.hatchIncubatorEgg(ready.id);
      }
      this.showBanner('All Egg Incubators are busy! Wait for timer or build another Incubator.');
      return false;
    }
    return this.startIncubation(empty.id, kind);
  }

  private getTotalFoodCount(): number {
    // ONLY cooked meals from the Cooking Stove / Campfire can be eaten! Raw ingredients must be cooked first.
    return this.state.inventory.cookedFood || 0;
  }

  private consumeOneFood(): { label: string; hpBoost: number; satietyBoost: number } | null {
    if ((this.state.inventory.cookedFood || 0) > 0) {
      this.state.inventory.cookedFood -= 1;
      return { label: 'Cooked Stove Meal', hpBoost: 60, satietyBoost: 72 };
    }
    return null;
  }

  public feedOrHealPal(uid?: string): boolean {
    const party = this.state.pals.filter((p) => p.slot === 'party');
    const koParty = party.find((p) => p.hp <= 0);
    const target = uid
      ? this.state.pals.find((p) => p.uid === uid)
      : koParty || party[this.state.activePartyIndex] || party[0];
    if (!target) return false;

    if (this.getTotalFoodCount() <= 0) {
      this.showBanner('No Food left! Gather Berries, Apples, or Mushrooms from bushes & trees.');
      return false;
    }

    if (target.hp <= 0) {
      const food = this.consumeOneFood()!;
      const startHp = Math.max(1, Math.round(target.maxHp * 0.16));
      target.hp = startHp;
      target.pendingHealHp = Math.max(0, target.maxHp - startHp);
      target.healTotalSec = 12;
      target.healTimerSec = 12;
      target.hunger = 100;
      target.sanity = 100;
      target.reviveTimerSec = undefined;
      if (this.activeSquadUids.includes(target.uid)) {
        this.syncActiveSquadToAI();
      } else if (target.slot === 'base') {
        const workers = this.state.pals.filter((p) => p.slot === 'base');
        this.palAI.syncBaseWorkers(workers, this.baseBuilder.getPalboxPos());
      }
      soundFX.playLevelUp();
      this.showBanner(`Reviving ${target.nickname} with ${food.label}! Full recovery takes 12s (faster at Campfire/Bed).`);
      this.persistState();
      this.emitHudSnapshot();
      return true;
    }

    if (target.hp >= target.maxHp && (target.hunger ?? 100) >= 95 && (target.sanity ?? 100) >= 95) {
      this.showBanner(`${target.nickname} is already full health & rested!`);
      return false;
    }

    const food = this.consumeOneFood()!;
    const missingHp = Math.max(0, target.maxHp - target.hp - (target.pendingHealHp || 0));
    const addHeal = Math.min(missingHp, Math.round(target.maxHp * 0.6));
    if (addHeal > 0) {
      target.pendingHealHp = (target.pendingHealHp || 0) + addHeal;
      target.healTotalSec = 8;
      target.healTimerSec = 8;
    }
    target.hunger = Math.min(100, (target.hunger ?? 80) + food.satietyBoost);
    target.sanity = Math.min(100, (target.sanity ?? 85) + 25);
    this.palAI.syncCompanionStats(target);
    soundFX.playHarvest();
    this.showBanner(
      addHeal > 0
        ? `Fed ${target.nickname} ${food.label}! Healing +${addHeal} HP over 8s.`
        : `Fed ${target.nickname} ${food.label}! (+${food.satietyBoost} Satiety)`
    );
    this.persistState();
    this.emitHudSnapshot();
    return true;
  }

  public eatBerryHeal() {
    if (this.getTotalFoodCount() <= 0) {
      this.showBanner('No Food left! Pick Berries, Apples, or Mushrooms around the world.');
      return;
    }
    const party = this.state.pals.filter((p) => p.slot === 'party');
    const koPet = party.find((p) => p.hp <= 0);

    if (this.playerHp >= this.playerMaxHp * 0.95 && this.state.playerHunger >= 95) {
      if (koPet) {
        this.feedOrHealPal(koPet.uid);
        return;
      }
      const active = party[this.state.activePartyIndex];
      const needyPet =
        active && (active.hp < active.maxHp || (active.hunger ?? 100) < 88)
          ? active
          : party.find((p) => p.hp < p.maxHp || (p.hunger ?? 100) < 88);
      if (needyPet) {
        this.feedOrHealPal(needyPet.uid);
      } else {
        this.showBanner('You and your squad are already healthy & full!');
      }
      return;
    }

    const food = this.consumeOneFood()!;
    this.player.triggerEatAnim();
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + food.hpBoost);
    this.state.playerHunger = Math.min(100, this.state.playerHunger + food.satietyBoost);
    soundFX.playHarvest();
    this.showBanner(`Ate ${food.label} (+${food.hpBoost} HP, +${food.satietyBoost} Food)`);
    this.persistState();
    this.emitHudSnapshot();
  }

  public eatFoodItem(
    kind: 'berries' | 'apples' | 'mushrooms' | 'cookedFood' | 'lamballMutton' | 'chikipiPoultry'
  ): boolean {
    if (kind !== 'cookedFood') {
      soundFX.playCaptureFail();
      this.showBanner('Raw ingredients cannot be eaten! Cook them on your Kitchen Stove or Campfire [F] first!');
      this.emitHudSnapshot();
      return false;
    }
    if ((this.state.inventory.cookedFood || 0) <= 0) {
      this.showBanner('No Cooked Meals left! Cook raw berries, mushrooms, apples, or meat at your Stove!');
      return false;
    }
    const stats = { label: 'Cooked Stove Meal', hpBoost: 60, satietyBoost: 72 };
    this.state.inventory.cookedFood -= 1;
    this.player.triggerEatAnim();
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + stats.hpBoost);
    this.state.playerHunger = Math.min(100, this.state.playerHunger + stats.satietyBoost);
    soundFX.playHarvest();
    this.showBanner(`Ate ${stats.label} (+${stats.hpBoost} HP, +${stats.satietyBoost} Food)`);
    this.persistState();
    this.emitHudSnapshot();
    return true;
  }

  private recordExplorationAround(x: number, z: number, cellRadius = 1, force = false) {
    const cellKey = getExploreCellKey(x, z);
    if (!force && cellKey === this.lastExploreCellKey) return;
    if (!force) this.lastExploreCellKey = cellKey;
    const cx = Math.floor(x / EXPLORE_CELL_SIZE);
    const cz = Math.floor(z / EXPLORE_CELL_SIZE);
    const maxDistSq = cellRadius * cellRadius + 1;
    let discoveredNew = false;
    for (let dz = -cellRadius; dz <= cellRadius; dz++) {
      for (let dx = -cellRadius; dx <= cellRadius; dx++) {
        if (dx * dx + dz * dz > maxDistSq) continue;
        const key = `${cx + dx},${cz + dz}`;
        if (!this.exploredSet.has(key)) {
          this.exploredSet.add(key);
          this.state.exploredCells.push(key);
          discoveredNew = true;
        }
      }
    }
    if (discoveredNew && this.phase === 'playing') {
      this.scheduleAsyncSave();
    }
  }

  public grantRewardedSpheres() {
    this.state.inventory.spheresMega += 5;
    this.state.inventory.spheresStandard += 5;
    this.syncEquippedSphere();
    soundFX.playCaptureSuccess();
    this.showBanner('Bonus Pack: +5 Mega Orbs & +5 Basic Orbs!');
    this.persistState();
    this.emitHudSnapshot();
  }

  private triggerPlayerDeath() {
    // Drop half of raw backpack supplies onto a Golden Death Beacon while keeping Pals & Weapons!
    const bagKeys: (keyof Inventory)[] = [
      'wood',
      'stone',
      'aetherShard',
      'ingot',
      'berries',
      'apples',
      'mushrooms',
      'cookedFood',
      'lamballMutton',
      'chikipiPoultry',
      'leather',
      'wool',
      'aquaticFluids',
      'fiber',
      'coal',
      'sulfur',
      'gunpowder',
      'ancientCivParts',
      'preciousPelt',
      'preciousClaw',
      'smallPalSoul',
      'venomGland',
      'spheresDark',
    ];
    const bag: Partial<Inventory> = {};
    let totalDropped = 0;

    for (const k of bagKeys) {
      const cur = this.state.inventory[k] ?? 0;
      const amt = Math.floor(cur * 0.5);
      if (amt > 0) {
        this.state.inventory[k] = cur - amt;
        bag[k] = amt;
        totalDropped += amt;
      }
    }

    if (totalDropped > 0) {
      const dropOrigin =
        this.activeBossCave && this.bossCaveReturnPos ? this.bossCaveReturnPos : this.player.position;
      this.state.deathBeacon = {
        x: dropOrigin.x,
        y: dropOrigin.y,
        z: dropOrigin.z,
        droppedItemsCount: totalDropped,
        bag,
      };
      this.syncDeathBeaconMesh();
    }

    this.activeBossCave = null;
    this.rig.inBossCave = false;
    this.rig.inCathedralColosseum = false;
    this.rig.inFinalCitadel = false;
    this.bossCaveReturnPos = null;
    this.pendingBossCavePrompt = null;
    this.palAI.clearBossCaveEncounter();
    this.dismountCompanion(true);
    this.phase = 'gameover';
    this.resetTransientInputs();
    if (document.pointerLockElement) document.exitPointerLock?.();
    this.persistState();
    this.emitHudSnapshot();
  }

  public respawnAtTarget(target: 'palbox' | string) {
    this.activeBossCave = null;
    this.rig.inBossCave = false;
    this.rig.inCathedralColosseum = false;
    this.rig.inFinalCitadel = false;
    this.bossCaveReturnPos = null;
    this.pendingBossCavePrompt = null;
    this.palAI.clearBossCaveEncounter();
    this.dismountCompanion(true);
    this.playerHp = this.playerMaxHp;
    this.playerIFrameTimer = 1.2;
    this.calmGraceTimer = 15;
    this.shield = this.maxShield;
    this.stamina = this.maxStamina;
    this.companionKoTimer = 0;
    this.state.playerHunger = 100;
    this.state.pals.forEach((p) => {
      p.hp = p.maxHp;
      p.hunger = 100;
      p.reviveTimerSec = undefined;
      p.pendingHealHp = undefined;
      p.healTimerSec = undefined;
      p.healTotalSec = undefined;
    });

    if (target === 'palbox') {
      const box = this.baseBuilder.getPalboxPos();
      if (box) {
        this.player.position.set(box.x + 2.5, box.y + 0.6, box.z + 2.5);
      }
    } else {
      const shrine = this.world.shrines.find((s) => s.id === target) ?? this.world.shrines[0];
      if (shrine) {
        this.player.position.set(shrine.x + 2.5, shrine.y + 0.6, shrine.z + 2.5);
      }
    }

    this.player.velocity.set(0, 0, 0);
    this.player.isGliding = false;
    this.player.snapCamera(this.rig.camera, this.world, this.baseBuilder, this.physics);
    this.phase = 'playing';
    if (this.activeSquadUids.length > 0) this.syncActiveSquadToAI();
    soundFX.playLevelUp();
    this.showBanner(
      this.state.deathBeacon
        ? 'Back at camp! Follow the gold beacon to pick up your dropped bag.'
        : 'Full health restored!'
    );
    this.persistState();
    this.emitHudSnapshot();
  }

  public assignBreedingParent(slot: 'A' | 'B', palUid: string | null) {
    const farms = this.baseBuilder.getStationsByKind('breeding_farm');
    if (farms.length === 0) {
      this.showBanner('Build a 3x Breeding Farm [B] in your camp first!');
      return;
    }
    if (palUid) {
      const pal = this.state.pals.find((p) => p.uid === palUid);
      if (!pal || pal.hp <= 0) {
        this.showBanner('Only healthy Pals can be assigned to the Breeding Farm!');
        return;
      }
      // Move assigned parent into base so it physically walks to the 3x Breeding Farm and sits in its nest!
      if (pal.slot !== 'base') {
        pal.slot = 'base';
      }
      if (slot === 'A') {
        if (this.breedingPair.parentBUid === palUid) this.breedingPair.parentBUid = null;
        this.breedingPair.parentAUid = palUid;
      } else {
        if (this.breedingPair.parentAUid === palUid) this.breedingPair.parentAUid = null;
        this.breedingPair.parentBUid = palUid;
      }
      const workers = this.state.pals.filter((p) => p.slot === 'base');
      this.palAI.syncBaseWorkers(workers, this.baseBuilder.getPalboxPos());
      this.palAI.setBreedingAssignment(
        { x: farms[0].x, y: farms[0].y, z: farms[0].z },
        this.breedingPair.parentAUid,
        this.breedingPair.parentBUid
      );
      soundFX.playUiClick();
      this.showBanner(`${pal.nickname} is walking to Breeding Nest ${slot} to sit down!`);
    } else {
      if (slot === 'A') this.breedingPair.parentAUid = null;
      else this.breedingPair.parentBUid = null;
      this.palAI.setBreedingAssignment(
        { x: farms[0].x, y: farms[0].y, z: farms[0].z },
        this.breedingPair.parentAUid,
        this.breedingPair.parentBUid
      );
    }
    this.persistState();
    this.emitHudSnapshot();
  }

  public loadBreedingCake() {
    if (!this.breedingPair.parentAUid || !this.breedingPair.parentBUid) {
      this.showBanner('Assign both Parent A and Parent B to the Breeding Farm first!');
      return;
    }
    if (this.breedingPair.cakeLoaded) {
      this.showBanner('Breeding Cake is already loaded! Wait for the in-game clock hours to finish.');
      return;
    }
    if ((this.state.inventory.breedingCake || 0) <= 0) {
      soundFX.playCaptureFail();
      this.showBanner('Need 1x Breeding Cake! Craft/Bake it in Craft [C] -> Camp using Berries, Apples, Mushrooms & Cooked Meal!');
      return;
    }
    this.state.inventory.breedingCake = (this.state.inventory.breedingCake || 0) - 1;
    this.breedingPair.cakeLoaded = true;
    this.breedingPair.startGameHour = this.state.gameHourFloat;
    this.breedingPair.elapsedGameHours = 0;
    this.breedingPair.readyEggSpeciesId = null;
    soundFX.playHarvest();
    this.showBanner('Loaded Breeding Cake! Both seated Pals will produce a rare Bred Egg in 3 in-game clock hours!');
    this.persistState();
    this.emitHudSnapshot();
  }

  public claimBreedingEgg() {
    const speciesId = this.breedingPair.readyEggSpeciesId;
    if (!speciesId) return;
    const spec = PAL_SPECIES[speciesId];
    const pA = this.state.pals.find((p) => p.uid === this.breedingPair.parentAUid);
    const pB = this.state.pals.find((p) => p.uid === this.breedingPair.parentBUid);
    const inheritedLv = Math.max(12, Math.min(45, Math.round(((pA?.level ?? 10) + (pB?.level ?? 10)) * 0.65)));
    const { slot } = this.assignNewPalSlot(inheritedLv);
    const passives = rollPalPassives(speciesId, 3);
    const ivHp = Math.min(100, 75 + Math.floor(Math.random() * 26));
    const ivAtk = Math.min(100, 75 + Math.floor(Math.random() * 26));
    const ivDef = Math.min(100, 75 + Math.floor(Math.random() * 26));
    const stats = calculatePalStats(spec, inheritedLv, Math.round((ivHp + ivAtk + ivDef) / 3), 2);
    const maxEnergy = Math.round((120 + inheritedLv * 5 + stats.attack * 0.6) * 1.4);
    const bredPal: PalInstance = {
      uid: `bred_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      speciesId,
      nickname: `Bred ${spec.name}`,
      level: inheritedLv,
      xp: 0,
      stars: 2,
      hp: stats.hp,
      maxHp: stats.hp,
      attack: stats.attack,
      defense: stats.defense,
      ivHp,
      ivAtk,
      ivDef,
      statueLevel: 0,
      trustLevel: 1,
      isAlpha: false,
      isCapturedBoss: inheritedLv >= 25,
      slot,
      sanity: 100,
      hunger: 100,
      energy: maxEnergy,
      maxEnergy,
      passives,
    };
    this.state.pals.push(bredPal);
    this.state.paldeckCaught[speciesId] = (this.state.paldeckCaught[speciesId] || 0) + 1;
    this.breedingPair.readyEggSpeciesId = null;
    this.breedingPair.elapsedGameHours = 0;
    this.grantXp(160);
    soundFX.playCaptureSuccess();
    this.pushLoot(`🥚 Hatched ${bredPal.nickname} (Lv.${inheritedLv}, 2★ High-IV)!`);
    this.showBanner(`Hatched ${bredPal.nickname} (Lv.${inheritedLv}, 2★ High-IV) -> Added to ${slot.toUpperCase()}!`);
    this.persistState();
    this.emitHudSnapshot();
  }

  public useShockTonic(): boolean {
    if ((this.state.inventory.shockTonic || 0) <= 0) {
      this.showBanner('No Shock-Insulator Tonic! Craft it at your Crafting Bench [C].');
      return false;
    }
    this.state.inventory.shockTonic = (this.state.inventory.shockTonic || 0) - 1;
    this.shockImmunitySec = 45;
    soundFX.playLevelUp();
    this.showBanner('Drank Shock-Insulator Tonic! 45s Electric Shock & Battery-Drain Resistance active!');
    this.persistState();
    this.emitHudSnapshot();
    return true;
  }

  public reviveAllAndHeal() {
    // No free instant heal! Every injured, hungry, or KO Pal requires a Cooked Meal prepared on the Stove/Campfire!
    const needy = this.state.pals.filter(
      (p) => (p.slot === 'party' || p.slot === 'base') && (p.hp < p.maxHp || (p.hunger ?? 100) < 92)
    );
    if (needy.length === 0) {
      this.showBanner('All your party & base Pals are already healthy and full!');
      return;
    }
    const cookedAvail = this.state.inventory.cookedFood || 0;
    if (cookedAvail <= 0) {
      soundFX.playCaptureFail();
      this.showBanner('No Cooked Meals! Cook raw Berries, Apples, Mushrooms or Meat on your Stove/Campfire first!');
      this.emitHudSnapshot();
      return;
    }
    let fed = 0;
    for (const pal of needy) {
      if ((this.state.inventory.cookedFood || 0) <= 0) break;
      this.state.inventory.cookedFood -= 1;
      const isKo = pal.hp <= 0;
      if (isKo) {
        pal.hp = Math.max(1, Math.round(pal.maxHp * 0.45));
        pal.pendingHealHp = Math.max(0, pal.maxHp - pal.hp);
        pal.healTotalSec = 10;
        pal.healTimerSec = 10;
        pal.reviveTimerSec = undefined;
      } else {
        const missing = Math.max(0, pal.maxHp - pal.hp);
        pal.hp = Math.min(pal.maxHp, pal.hp + Math.round(missing * 0.75));
      }
      pal.hunger = Math.min(100, (pal.hunger ?? 70) + 75);
      pal.sanity = Math.min(100, (pal.sanity ?? 80) + 35);
      this.palAI.syncCompanionStats(pal);
      fed++;
    }
    if (this.activeSquadUids.length > 0) this.syncActiveSquadToAI();
    soundFX.playHarvest();
    this.showBanner(
      fed < needy.length
        ? `Fed ${fed}/${needy.length} Pals with Cooked Meals (ran out of meals — cook more on your Stove!).`
        : `Fed & healed ${fed} Pals using ${fed}x Cooked Stove Meals!`
    );
    this.persistState();
    this.emitHudSnapshot();
  }

  public resetSave() {
    SaveSystem.clear();
    this.resetRuntimeWorldState();
    this.applySavedStateToWorld(createStarterSaveState());
    this.showBanner('Saved game reset');
    this.emitHudSnapshot();
  }

  private grantXp(amount: number) {
    this.state.playerXp += amount;
    let nextReq = 100 + (this.state.playerLevel - 1) * 75;
    while (this.state.playerXp >= nextReq) {
      this.state.playerXp -= nextReq;
      this.state.playerLevel += 1;
      this.state.statPoints += 1;
      this.state.techPoints += 2;
      this.playerMaxHp = this.computePlayerMaxHp();
      this.playerHp = this.playerMaxHp;
      soundFX.playLevelUp();
      const nextBagCap = getMaxBagWeight(this.state.playerLevel);
      this.showBanner(`LEVEL UP! Lv.${this.state.playerLevel} (+1 Stat, +2 Tech, +40 Bag Space → ${nextBagCap})`);
      nextReq = 100 + (this.state.playerLevel - 1) * 75;
    }
  }

  private grantCompanionXp(xpGain: number) {
    if (xpGain <= 0 || this.activeSquadUids.length === 0) return;
    for (const uid of this.activeSquadUids) {
      const pal = this.state.pals.find((p) => p.uid === uid && p.hp > 0);
      if (!pal || pal.level >= 80) continue;

      pal.xp = (pal.xp || 0) + xpGain;
      const spec = PAL_SPECIES[pal.speciesId];
      let leveled = false;
      const unlockedNames: string[] = [];

      while (pal.level < 80) {
        const req = getPalXpRequired(pal.level);
        if (pal.xp < req) break;
        pal.xp -= req;
        const prevMaxHp = pal.maxHp;
        pal.level += 1;
        leveled = true;

        const hpStarMult = Math.pow(1.2, Math.max(0, pal.stars - 1));
        const atkStarMult = Math.pow(1.18, Math.max(0, pal.stars - 1));
        const newMaxHp = Math.round(spec.baseHp * (1 + (pal.level - 1) * 0.14) * hpStarMult);
        const newAtk = Math.max(
          1,
          Math.round(
            spec.baseAtk *
              (1 + (pal.level - 1) * 0.09) *
              atkStarMult *
              getPalAttackMultiplier(pal.passives)
          )
        );
        const newDef = Math.round((spec.statProfile?.defense ?? 84) * (1 + (pal.level - 1) * 0.08));

        pal.maxHp = newMaxHp;
        pal.hp = Math.min(newMaxHp, pal.hp + Math.max(1, newMaxHp - prevMaxHp));
        pal.attack = newAtk;
        pal.defense = newDef;

        if (spec.activeSkills) {
          for (const sk of spec.activeSkills) {
            if (sk.level === pal.level) {
              unlockedNames.push(sk.name);
            }
          }
        }
      }

      if (pal.level >= 80) pal.xp = 0;

      if (leveled) {
        this.palAI.syncCompanionStats(pal);
        const compInfo = this.palAI.getCompanionInfo(this.player.position);
        if (compInfo) {
          this.palAI.addDamagePopup(compInfo.pos, `LV.${pal.level}!`, '#38bdf8', 1.25);
        }
        soundFX.playLevelUp();
        const skillNote = unlockedNames.length > 0 ? ` · Learned ${unlockedNames.join(', ')}!` : '';
        this.showBanner(`${pal.nickname} reached Lv.${pal.level}!${skillNote}`);
      }
    }
  }

  private showBanner(msg: string) {
    this.statusBanner = msg;
    this.bannerTimer = 3.0;
  }

  private showMissionBanner(
    kind: 'mission' | 'completed',
    eyebrow: string,
    title: string,
    hint?: string,
    ttl = 5.0
  ) {
    this.missionBanner = { kind, eyebrow, title, hint, ttl };
  }

  private pushLoot(text: string) {
    this.recentLoot.unshift({ id: this.lootSeq++, text, ttl: 3.0 });
    if (this.recentLoot.length > 4) this.recentLoot.pop();
  }

  private persistState(): { ok: boolean; savedAt: number } {
    if (this.phase === 'title') return { ok: false, savedAt: 0 };
    this.mapMetaDirty = true;
    const saveOrigin =
      this.activeBossCave && this.bossCaveReturnPos ? this.bossCaveReturnPos : this.player.position;
    this.state.playerPos = {
      x: saveOrigin.x,
      y: saveOrigin.y,
      z: saveOrigin.z,
      yaw: this.player.cameraYaw,
    };
    this.state.structures = [...this.baseBuilder.structures];
    return SaveSystem.save(this.state);
  }

  private scheduleAsyncSave() {
    if (this.idleSaveTimer !== null) return;
    const win = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof win.requestIdleCallback === 'function') {
      this.idleSaveTimer = win.requestIdleCallback(
        () => {
          this.idleSaveTimer = null;
          if (!this.disposed) this.persistState();
        },
        { timeout: 3500 }
      );
    } else {
      this.idleSaveTimer = window.setTimeout(() => {
        this.idleSaveTimer = null;
        if (!this.disposed) this.persistState();
      }, 250);
    }
  }

  public saveNow(): number | null {
    const res = this.persistState();
    if (res.ok) {
      soundFX.playUiClick();
      this.showBanner('Game progress saved safely!');
      this.emitHudSnapshot();
      return res.savedAt;
    }
    this.showBanner('Storage is full—could not write save.');
    this.emitHudSnapshot();
    return null;
  }

  private syncModifierState(e: { shiftKey: boolean }) {
    if (!e.shiftKey) {
      this.keys.delete('ShiftLeft');
      this.keys.delete('ShiftRight');
    }
  }

  public unstuckPlayer() {
    this.pendingTravelTarget = null;
    this.sleepingInBed = false;
    this.player.sleepingInBed = false;
    this.clearBossCinematic();
    this.clearFusionScene();
    this.resetTransientInputs();
    const nx = this.player.position.x + 2.8;
    const nz = this.player.position.z + 2.8;
    const groundY = this.activeBossCave
      ? this.activeBossCave.arenaY + 0.05
      : Math.max(this.world.getGroundHeight(nx, nz) + 0.8, this.player.position.y + 1.2);
    this.player.position.set(nx, groundY, nz);
    this.player.velocity.set(0, 0, 0);
    if (this.activeBossCave) {
      this.player.isSwimming = false;
      this.player.isGliding = false;
      this.player.onGround = true;
    }
    this.showBanner('Unstuck! Moved safely clear of nearby obstacles.');
    this.emitHudSnapshot();
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (this.modalOpen || this.phase !== 'playing') return;
    if (this.bossCinematic && this.bossCinematic.timer < this.bossCinematic.launchEnd) return;
    if (this.introActive) {
      this.skipIntro();
    }
    if (e.code === 'KeyU' && !e.repeat) {
      e.preventDefault();
      this.unstuckPlayer();
      return;
    }
    if (this.pendingBossCavePrompt) {
      if (e.code === 'Enter' || e.code === 'KeyY') {
        e.preventDefault();
        this.confirmEnterBossCave(true);
      } else if (e.code === 'Escape' || e.code === 'KeyN') {
        e.preventDefault();
        this.confirmEnterBossCave(false);
      }
      return;
    }
    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown' ||
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight'
    ) {
      e.preventDefault();
    }
    this.syncModifierState(e);
    const lowerKey = (e.key || '').toLowerCase();
    const normalizedCode =
      e.key === 'ArrowLeft' || lowerKey === 'a'
        ? e.key === 'ArrowLeft'
          ? 'ArrowLeft'
          : 'KeyA'
        : e.key === 'ArrowRight' || lowerKey === 'd'
        ? e.key === 'ArrowRight'
          ? 'ArrowRight'
          : 'KeyD'
        : e.key === 'ArrowUp' || lowerKey === 'w'
        ? e.key === 'ArrowUp'
          ? 'ArrowUp'
          : 'KeyW'
        : e.key === 'ArrowDown' || lowerKey === 's'
        ? e.key === 'ArrowDown'
          ? 'ArrowDown'
          : 'KeyS'
        : e.code;
    this.keys.add(normalizedCode);
    if (e.code && e.code !== normalizedCode) this.keys.add(e.code);

    if (SettingsManager.isActionCode('jumpGlide', e.code)) {
      e.preventDefault();
      this.jumpQueued = true;
    } else if (SettingsManager.isActionCode('cycleCamera', e.code) && !e.repeat) {
      this.cycleCameraAngle();
    } else if (SettingsManager.isActionCode('togglePosture', e.code) && !e.repeat) {
      this.cyclePosture();
    } else if (SettingsManager.isActionCode('checkWatch', e.code) && !e.repeat) {
      this.checkWristwatch();
    } else if (SettingsManager.isActionCode('sparkFire', e.code) && !e.repeat) {
      this.sparkCampfire();
    } else if (SettingsManager.isActionCode('toggleKeyGuide', e.code) && !e.repeat) {
      const nextMode = SettingsManager.cycleHudViewMode();
      soundFX.playUiClick();
      const label =
        nextMode === 'full' ? 'Full HUD' : nextMode === 'compact' ? 'Compact HUD' : 'Minimal HUD';
      this.showBanner(`HUD View: ${label} [${e.code.replace('Key', '')}]`);
      this.emitHudSnapshot();
    } else if (SettingsManager.isActionCode('toggleTorch', e.code) && !e.repeat) {
      this.toggleTorch();
    } else if (SettingsManager.isActionCode('dodgeRoll', e.code)) {
      this.dodgeQueued = true;
    } else if (SettingsManager.isActionCode('toggleBuild', e.code) && !e.repeat) {
      this.toggleBuildMode();
    } else if (SettingsManager.isActionCode('rotateOrDemolish', e.code) && !e.repeat) {
      if (this.buildMode) {
        this.rotateBuildPiece();
      } else {
        this.toggleDemolishMode();
      }
    } else if (e.code === 'KeyG' && this.buildMode && !e.repeat) {
      this.flipBuildPiece();
    } else if (SettingsManager.isActionCode('interact', e.code) && !e.repeat) {
      this.handleInteract();
    } else if (SettingsManager.isActionCode('summonRecall', e.code) && !e.repeat) {
      this.summonActivePartyPal(false);
    } else if (SettingsManager.isActionCode('aimThrowSphere', e.code) && !e.repeat) {
      if (this.sleepingInBed || this.player.posture === 'sleep') return;
      if (this.getTotalCaptureSpheres() <= 0) {
        if ((this.state.inventory.spheresTravel || 0) > 0) {
          this.showBanner('Travel Ball is used via the Map [M] — click any unlocked shrine to warp!');
        } else {
          this.showBanner('No Capture Orbs yet! Craft Capture Orbs at a Workbench first.');
        }
      } else {
        if (this.equippedSphere === 'travel') {
          const cap = (['standard', 'mega', 'giga', 'ultra', 'dark'] as SphereTier[]).find(
            (t) => (this.state.inventory[getSphereInvKey(t)] || 0) > 0
          );
          if (cap) this.equippedSphere = cap;
        }
        this.isHoldingSphereAim = true;
        this.player.isAimingSphere = true;
        this.player.isHoldingSphereReady = true;
        this.emitHudSnapshot();
      }
    } else if (
      this.mountedPalUid &&
      !e.repeat &&
      (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' || e.code === 'Digit4' || e.code === 'Digit5')
    ) {
      e.preventDefault();
      const idx = Number(e.code.replace('Digit', '')) - 1;
      this.fireMountedSkill(idx);
    } else if (SettingsManager.isActionCode('partyPrev', e.code) && !e.repeat) {
      this.cyclePartySlot(this.state.activePartyIndex - 1);
    } else if (SettingsManager.isActionCode('partyNext', e.code) && !e.repeat) {
      this.cyclePartySlot(this.state.activePartyIndex + 1);
    } else if (SettingsManager.isActionCode('eatBerry', e.code) && !e.repeat) {
      this.eatBerryHeal();
    } else if (
      !e.repeat &&
      !SettingsManager.isActionCode('commandWheel', e.code) &&
      !SettingsManager.isActionCode('partyPrev', e.code) &&
      !SettingsManager.isActionCode('partyNext', e.code)
    ) {
      if (e.code === 'Digit2') {
        this.selectWeapon(WEAPON_ORDER[1]);
      } else if (e.code === 'Digit5') {
        this.selectWeapon(WEAPON_ORDER[2]);
      } else if (e.code === 'Digit6') {
        this.selectWeapon(WEAPON_ORDER[3]);
      } else if (e.code === 'Digit7') {
        this.selectWeapon(WEAPON_ORDER[4]);
      } else if (e.code === 'Digit8') {
        this.selectWeapon(WEAPON_ORDER[5]);
      } else if (e.code === 'Digit9') {
        this.selectWeapon(WEAPON_ORDER[6]);
      } else if (e.code === 'Digit0') {
        this.selectWeapon(WEAPON_ORDER[7]);
      } else if (e.code === 'Minus') {
        this.selectWeapon(WEAPON_ORDER[8]);
      } else if (e.code === 'Equal') {
        this.selectWeapon(WEAPON_ORDER[9]);
      } else if (e.code === 'KeyV') {
        if (this.getTotalSpheres() <= 0) return;
        const curIdx = SPHERE_ORDER.indexOf(this.equippedSphere);
        for (let step = 1; step <= SPHERE_ORDER.length; step++) {
          const cand = SPHERE_ORDER[(curIdx + step + SPHERE_ORDER.length) % SPHERE_ORDER.length];
          if ((this.state.inventory[getSphereInvKey(cand)] || 0) > 0) {
            this.selectSphere(cand);
            break;
          }
        }
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
    const lowerKey = (e.key || '').toLowerCase();
    if (lowerKey === 'w') this.keys.delete('KeyW');
    else if (lowerKey === 's') this.keys.delete('KeyS');
    else if (lowerKey === 'a') this.keys.delete('KeyA');
    else if (lowerKey === 'd') this.keys.delete('KeyD');
    if (e.code === 'ArrowLeft' || e.code === 'Numpad4' || e.key === 'ArrowLeft') {
      this.keys.delete('ArrowLeft');
      this.keys.delete('Numpad4');
    } else if (e.code === 'ArrowRight' || e.code === 'Numpad6' || e.key === 'ArrowRight') {
      this.keys.delete('ArrowRight');
      this.keys.delete('Numpad6');
    } else if (e.code === 'ArrowUp' || e.code === 'Numpad8' || e.key === 'ArrowUp') {
      this.keys.delete('ArrowUp');
      this.keys.delete('Numpad8');
    } else if (e.code === 'ArrowDown' || e.code === 'Numpad2' || e.key === 'ArrowDown') {
      this.keys.delete('ArrowDown');
      this.keys.delete('Numpad2');
    }
    if (e.key === 'Shift' || !e.shiftKey) {
      this.keys.delete('ShiftLeft');
      this.keys.delete('ShiftRight');
    }
    if (SettingsManager.isActionCode('interact', e.code) && this.player.isFluffyShield) {
      this.player.isFluffyShield = false;
      this.palAI.setFluffyShieldActive(false, undefined, this.player.position);
      this.emitHudSnapshot();
    }
    if (SettingsManager.isActionCode('aimThrowSphere', e.code) && this.isHoldingSphereAim) {
      this.isHoldingSphereAim = false;
      this.player.isAimingSphere = false;
      this.player.isHoldingSphereReady = false;
      this.performThrowSphere();
    }
  }

  private handleMouseDown(e: MouseEvent) {
    this.syncModifierState(e);
    if (this.modalOpen || this.phase !== 'playing' || this.pendingBossCavePrompt) return;
    if (this.bossCinematic && this.bossCinematic.timer < this.bossCinematic.launchEnd) return;
    if (this.sleepingInBed || this.player.posture === 'sleep') return;

    if (e.button === 2) {
      if (this.isHoldingSphereAim || this.player.isAimingSphere) {
        this.isHoldingSphereAim = false;
        this.player.isAimingSphere = false;
        this.player.isHoldingSphereReady = false;
        soundFX.playUiClick();
        this.emitHudSnapshot();
        return;
      }
      if (this.paintMode) {
        this.exitPaintMode();
        return;
      }
      if (this.demolishMode) {
        this.exitDemolishMode();
        return;
      }
      const wep = this.getActiveWeaponStats();
      if (!this.buildMode) {
        if (wep.isRanged) {
          this.player.isAimingWeapon = true;
        } else {
          this.player.isGuarding = true;
        }
        this.emitHudSnapshot();
      }
      return;
    }

    if (e.button === 0) {
      if (!this.isPointerLocked && !this.touchControlsEnabled) {
        try {
          this.rig.renderer.domElement.requestPointerLock?.();
        } catch {
          // Fallback to drag-look
        }
      }
      this.isDraggingLook = true;
      this.mouseDragDist = 0;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      if (this.paintMode) {
        this.paintTargetedStructure();
        return;
      }

      if (this.demolishMode) {
        this.demolishTargetedStructure();
        return;
      }

      if (this.buildMode) {
        this.tryPlaceSelectedBuild();
        return;
      }

      if (this.player.isAimingSphere || this.isHoldingSphereAim) {
        this.isHoldingSphereAim = false;
        this.player.isAimingSphere = false;
        this.player.isHoldingSphereReady = false;
        this.performThrowSphere();
        return;
      }

      const wep = this.getActiveWeaponStats();
      if (wep.isRanged && this.isPointerLocked) {
        this.executeWeaponAttack(false, false);
      } else {
        this.isHoldingLmb = true;
        this.lmbHoldTimer = 0;
      }
    }
  }

  private getActiveWeaponStats() {
    if (this.state.ownedWeapons.includes(this.state.equippedWeapon)) {
      return WEAPONS[this.state.equippedWeapon];
    }
    return {
      id: 'club' as WeaponId,
      name: 'Bare Hands',
      damage: 12,
      stunPower: 14,
      range: 2.6,
      cooldown: 0.42,
      isRanged: false,
      element: 'Physical' as const,
      woodBonus: 1,
      stoneBonus: 1,
    };
  }

  private handleMouseUp(e: MouseEvent) {
    if (e.button === 2) {
      this.player.isAimingWeapon = false;
      this.player.isGuarding = false;
    }
    if (e.button === 0) {
      this.isDraggingLook = false;
      if (this.isHoldingLmb) {
        const wep = this.getActiveWeaponStats();
        const isHeavy = !wep.isRanged && this.lmbHoldTimer >= 0.45;
        const isDash =
          !isHeavy &&
          !wep.isRanged &&
          (this.keys.has(SettingsManager.getKey('sprint')) ||
            this.keys.has('ShiftLeft') ||
            this.keys.has('ShiftRight'));
        this.isHoldingLmb = false;
        this.lmbHoldTimer = 0;
        this.player.chargeRatio = 0;
        const wasCameraDrag = !this.isPointerLocked && this.mouseDragDist > 6;
        if (!wasCameraDrag && !this.modalOpen && this.phase === 'playing' && !this.buildMode && !this.demolishMode) {
          this.executeWeaponAttack(isHeavy, isDash);
        }
      }
    }
  }

  private handleMouseMove(e: MouseEvent) {
    this.syncModifierState(e);
    if (this.modalOpen || this.phase !== 'playing') return;
    if (this.isPointerLocked) {
      this.player.cameraYaw -= e.movementX * 0.0028;
      this.player.cameraPitch = THREE.MathUtils.clamp(
        this.player.cameraPitch + e.movementY * 0.0024,
        -0.35,
        1.05
      );
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.mouseDragDist += Math.hypot(dx, dy);
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.player.cameraYaw -= dx * 0.0045;
      this.player.cameraPitch = THREE.MathUtils.clamp(
        this.player.cameraPitch + dy * 0.0038,
        -0.35,
        1.05
      );
    }
  }

  private handleWheel(e: WheelEvent) {
    if (this.phase !== 'playing' || this.modalOpen) return;
    const owned = this.state.ownedWeapons;
    if (owned.length > 1) {
      const idx = owned.indexOf(this.state.equippedWeapon);
      const step = e.deltaY > 0 ? 1 : -1;
      const next = owned[(idx + step + owned.length) % owned.length];
      this.selectWeapon(next);
    }
  }

  private tryPlaceSelectedBuild() {
    const res = this.baseBuilder.tryPlace(
      this.selectedBuildPiece,
      this.state.inventory,
      this.state.unlockedTech
    );
    if (res.ok && res.structure) {
      soundFX.playBuild();
      const pieceName = BUILD_PIECES.find((b) => b.id === this.selectedBuildPiece)?.name ?? 'Block';
      const reqHits = res.structure.buildRequired ?? 4;
      this.showBanner(
        `Blueprint placed for ${pieceName}! Press [F] or [Left Click] ${reqHits}x to finish building (0/${reqHits}).`
      );
      this.persistState();
    } else if (res.reason) {
      this.showBanner(res.reason);
    }
    this.emitHudSnapshot();
  }

  private executeWeaponAttack(isHeavySlam: boolean, isDashStrike: boolean) {
    if (this.sleepingInBed || this.player.posture === 'sleep') return;
    if (this.attackCooldown > 0) return;

    // Click-to-Craft at Workbench when an active crafting job hologram is waiting!
    if (!this.mountedPalUid && this.activeCraftJob && this.isNearWorkbench()) {
      this.attackCooldown = 0.28;
      this.advanceWorkbenchCraft(1.65);
      return;
    }

    // Mammorest Partner Skill: Earthquake Titan — Rears up on hind legs & slams front legs to unleash seismic shockwaves!
    if (this.mountedSpeciesId === 'mammorest') {
      if (this.mountedSlamTimer <= 0) {
        this.mountedSlamTimer = 0.85;
        this.mountedSlamImpactDone = false;
        this.attackCooldown = 1.05;
        this.player.notifyRiderAim();
        soundFX.playAttack(false);
      }
      return;
    }

    // Mossanda Lux Partner Skill: Grenadier Panda — Rapid dual grenade launcher while mounted!
    if (this.mountedSpeciesId === 'mossanda_lux') {
      const mountPal = this.state.pals.find((p) => p.uid === this.mountedPalUid);
      this.attackCooldown = 0.34;
      this.player.notifyRiderAim();
      _projDir
        .set(
          -Math.sin(this.player.cameraYaw) * Math.cos(this.player.cameraPitch),
          Math.max(-0.22, -Math.sin(this.player.cameraPitch) + 0.16),
          -Math.cos(this.player.cameraYaw) * Math.cos(this.player.cameraPitch)
        )
        .normalize();
      _throwOrigin.set(
        this.player.position.x,
        this.player.position.y + this.player.getRideLift(),
        this.player.position.z
      );
      this.palAI.fireMountedGrenadierLauncher(
        _throwOrigin,
        _projDir,
        mountPal?.level ?? this.state.playerLevel,
        mountPal?.attack ?? 120
      );
      return;
    }

    let wep = this.getActiveWeaponStats();
    // Situational tool logic: a thrown/shot weapon must never be wasted on a tree, rock or an
    // enemy standing right in front of you. If something is within melee reach and you are not
    // aiming (right-click), swing the lit Torch (or your bare hands) instead.
    if (wep.isRanged && !this.player.isAimingWeapon) {
      const px = this.player.position.x;
      const pz = this.player.position.z;
      const fx = -Math.sin(this.player.cameraYaw);
      const fz = -Math.cos(this.player.cameraYaw);
      const nodeClose = this.palAI.getTargetedHarvestNode(this.rig.camera, this.player.position, this.world) !== null;
      const enemyClose = this.palAI.worldPals.some((p) => {
        if (p.isDead || p.hp <= 0 || p.hiddenForCapture) return false;
        const dx = p.pos.x - px;
        const dz = p.pos.z - pz;
        const d = Math.hypot(dx, dz);
        return d < 2.6 && (dx * fx + dz * fz) / Math.max(0.01, d) > 0.3;
      });
      if (nodeClose || enemyClose) {
        const torchLit =
          this.torchActive && this.state.ownedWeapons.includes('torch') ? WEAPONS.torch : null;
        wep =
          torchLit ??
          {
            id: 'club' as WeaponId,
            name: this.torchActive ? 'Torch Swing' : 'Bare Hands',
            damage: 15,
            stunPower: 16,
            range: 2.7,
            cooldown: 0.4,
            isRanged: false,
            element: this.torchActive ? ('Fire' as const) : ('Physical' as const),
            woodBonus: this.torchActive ? 1.5 : 1,
            stoneBonus: 1,
            cost: {},
            summary: '',
          };
      }
    }
    this.attackCooldown = isHeavySlam ? wep.cooldown * 1.25 : wep.cooldown;

    const baseDmg = wep.damage + this.state.playerStats.attackBonus * 5;
    let finalDmg = this.state.playerHunger <= 0 ? Math.max(1, Math.round(baseDmg * 0.5)) : baseDmg;
    // Level 20+ player mastery: 2x impact damage with EVERY weapon (guns, bows, bombs, axes, melee)!
    if (this.state.playerLevel >= 20) {
      finalDmg = Math.round(finalDmg * 2);
    }
    let stunPower = wep.stunPower;

    if (wep.isRanged) {
      this.player.triggerAttackAnim(1, false);
      this.player.notifyRiderAim();
      _projDir
        .set(
          -Math.sin(this.player.cameraYaw) * Math.cos(this.player.cameraPitch),
          -Math.sin(this.player.cameraPitch) + 0.04,
          -Math.cos(this.player.cameraYaw) * Math.cos(this.player.cameraPitch)
        )
        .normalize();
      const fwdOffset = this.mountedPalUid ? 2.8 : 0.9;
      _throwOrigin.set(
        this.player.position.x + _projDir.x * fwdOffset,
        this.player.position.y + 1.55 + this.player.getRideLift() + (this.mountedPalUid ? 0.35 : 0),
        this.player.position.z + _projDir.z * fwdOffset
      );
      const isBomb = wep.id === 'bomb' || wep.id === 'fire_bomb';
      const isBow = wep.id === 'bow' || wep.id === 'fire_bow';
      const isGun = wep.id === 'musket' || wep.id === 'handgun' || wep.id === 'assault_rifle';
      if (isBomb) {
        const invKey = wep.id === 'fire_bomb' ? 'fireBombs' : 'bombs';
        const remaining = this.state.inventory[invKey] ?? 0;
        if (remaining <= 0) {
          this.showBanner(`Out of ${wep.name}s! Craft 5 more at a Crafting Bench [C].`);
          soundFX.playUiClick();
          return;
        }
        this.state.inventory[invKey] = remaining - 1;
        _projDir.y += 0.24;
        _projDir.normalize();
        this.palAI.spawnProjectile(
          _throwOrigin,
          _projDir,
          25,
          finalDmg,
          wep.id === 'fire_bomb' ? 'Fire' : 'Ground',
          true,
          stunPower,
          false,
          this.state.playerLevel,
          1,
          {
            radius: 0.36,
            gravity: 14.5,
            aoeRadius: wep.id === 'fire_bomb' ? 7.6 : 6.2,
            aoeColorHex: wep.id === 'fire_bomb' ? '#f97316' : '#facc15',
            shape: 'throw_bomb',
            spinRate: 8,
            life: 3.4,
          }
        );
        if (this.state.inventory[invKey] <= 0) {
          this.showBanner(`Last ${wep.name} thrown! Craft more at Crafting Bench [C].`);
        }
        this.scheduleAsyncSave();
        this.emitHudSnapshot();
      } else {
        this.palAI.spawnProjectile(
          _throwOrigin,
          _projDir,
          isGun ? 72 : isBow ? 44 : 36,
          finalDmg,
          wep.element ?? 'Physical',
          true,
          stunPower,
          isBow || isGun
        );
      }
      soundFX.playAttack(true);
      return;
    }

    // Melee 3-Hit Combo, Heavy Charged Overhead Slam, or Sprint Dash-Strike
    if (isHeavySlam) {
      finalDmg = Math.round(finalDmg * 1.85);
      stunPower = Math.round(wep.stunPower * 2.0);
      this.player.triggerAttackAnim(1, true);
      this.comboStep = 1;
    } else {
      if (isDashStrike) {
        finalDmg = Math.round(finalDmg * 1.35);
        this.player.velocity.x += -Math.sin(this.player.cameraYaw) * 9;
        this.player.velocity.z += -Math.cos(this.player.cameraYaw) * 9;
      } else if (this.comboStep === 3) {
        finalDmg = Math.round(finalDmg * 1.4);
      }
      this.player.triggerAttackAnim(this.comboStep, false);
      this.comboStep = (this.comboStep % 3) + 1;
      this.comboResetTimer = 1.15;
    }

    // Align character toward camera reticle so clicking wood/stone/enemies hits what you aim at
    this.player.yaw = this.player.cameraYaw + Math.PI;

    const targetedBp = this.baseBuilder.getTargetedIncompleteBlueprint(this.rig.camera, 10.5);
    const hammerRes = targetedBp
      ? this.baseBuilder.addStructureBuildHit(targetedBp.id, 1)
      : this.baseBuilder.hammerStructureNear(
          this.player.position,
          this.player.cameraYaw,
          Math.max(4.6, wep.range + 1.5)
        );
    if (this.applyStructureBuildHit(hammerRes)) {
      return;
    }

    this.palAI.playerMeleeAttack(
      this.player.position,
      this.player.yaw,
      finalDmg,
      stunPower,
      isDashStrike ? wep.range + 1.1 : wep.range,
      wep.element ?? 'Physical',
      isHeavySlam,
      this.world,
      (kind, amount, nodeName) => {
        const curBagW = computeBagWeight(this.state.inventory);
        const maxBagW = getMaxBagWeight(this.state.playerLevel);
        if (curBagW >= maxBagW) {
          soundFX.playCaptureFail();
          this.showBanner(`Bag Full (${curBagW}/${maxBagW})! Craft, store, or level up (+40 Bag Space/Lv)!`);
          this.emitHudSnapshot();
          return;
        }
        const totalAmt = amount;
        this.state.inventory[kind] += totalAmt;
        if (kind === 'wood' || kind === 'berries' || kind === 'apples') {
          const fiberAmt = Math.max(1, Math.floor(totalAmt * 0.5));
          this.state.inventory.fiber += fiberAmt;
          this.pushLoot(`+${fiberAmt} Fiber`);
        } else if (kind === 'stone') {
          const isCoalVein = Boolean(nodeName && nodeName.includes('Coal'));
          const coalAmt = isCoalVein ? Math.max(3, Math.round(totalAmt * 0.8)) : Math.random() < 0.7 ? 1 : 0;
          if (coalAmt > 0) {
            this.state.inventory.coal += coalAmt;
            this.pushLoot(`+${coalAmt} Coal`);
          }
          if (Math.random() < 0.45) {
            this.state.inventory.sulfur += 1;
            this.pushLoot('+1 Sulfur');
          }
        } else if (kind === 'aetherShard') {
          this.state.inventory.sulfur += 1;
          this.pushLoot('+1 Sulfur');
        }
        this.grantXp(8);
        const labelMap: Record<string, string> = {
          apples: 'Crisp Apple',
          mushrooms: 'Mushroom',
          aetherShard: 'Crystal Shard',
          fiber: 'Fiber',
          coal: 'Coal',
          sulfur: 'Sulfur',
          gunpowder: 'Gunpowder',
        };
        const niceLabel = labelMap[kind] ?? kind.charAt(0).toUpperCase() + kind.slice(1);
        this.pushLoot(`+${totalAmt} ${niceLabel}`);
        this.scheduleAsyncSave();
      },
      { woodBonus: wep.woodBonus, stoneBonus: wep.stoneBonus }
    );
  }

  private applyStructureBuildHit(hammerRes: {
    hit: boolean;
    completed: boolean;
    structure?: { id: string; pieceId: BuildPieceId; x: number; y: number; z: number };
    progress: number;
    required: number;
  }): boolean {
    if (!hammerRes.hit || !hammerRes.structure) return false;
    soundFX.playBuild();
    this.palAI.spawnBurst(
      new THREE.Vector3(hammerRes.structure.x, hammerRes.structure.y + 0.9, hammerRes.structure.z),
      hammerRes.completed ? '#4ade80' : '#38bdf8',
      hammerRes.completed ? 16 : 7
    );
    const pieceName =
      BUILD_PIECES.find((b) => b.id === hammerRes.structure!.pieceId)?.name ?? 'Block';
    if (hammerRes.completed) {
      const buildXp = hammerRes.structure.pieceId === 'palbox' ? 80 : 30;
      this.grantXp(buildXp);
      this.palAI.addDamagePopup(
        new THREE.Vector3(hammerRes.structure.x, hammerRes.structure.y + 1.6, hammerRes.structure.z),
        `+${buildXp} XP`,
        '#facc15',
        1.15,
        'BUILT'
      );
      this.showBanner(`Finished building ${pieceName}! (+${buildXp} XP)`);
      if (hammerRes.structure.pieceId === 'palbox') {
        const workers = this.state.pals.filter((p) => p.slot === 'base');
        this.palAI.syncBaseWorkers(workers, this.baseBuilder.getPalboxPos());
        if (!this.completedFirstPalboxBanner) {
          this.completedFirstPalboxBanner = true;
          this.showMissionBanner(
            'completed',
            'Completed',
            'Home Camp Established',
            '[Tab] View Mission Info'
          );
        }
      }
    } else {
      this.palAI.addDamagePopup(
        new THREE.Vector3(hammerRes.structure.x, hammerRes.structure.y + 1.5, hammerRes.structure.z),
        `${hammerRes.progress}/${hammerRes.required}`,
        '#67e8f9',
        1.05,
        'BUILD'
      );
      this.showBanner(
        `Building ${pieceName} (${hammerRes.progress}/${hammerRes.required}) — Press [F] or [Left Click] to keep working!`
      );
    }
    this.persistState();
    this.updateProximityInteractions();
    this.emitHudSnapshot();
    return true;
  }

  private performThrowSphere() {
    if (this.sleepingInBed || this.player.posture === 'sleep') return;
    if (this.getTotalCaptureSpheres() <= 0) {
      this.showBanner(
        (this.state.inventory.spheresTravel || 0) > 0
          ? 'Travel Ball is used via Map [M] to Fast-Travel!'
          : 'No Capture Orbs yet! Craft Basic Orbs at a Crafting Bench first.'
      );
      return;
    }
    if (this.equippedSphere === 'travel') {
      const cap = (['standard', 'mega', 'giga', 'ultra', 'dark'] as SphereTier[]).find(
        (t) => (this.state.inventory[getSphereInvKey(t)] || 0) > 0
      );
      if (cap) this.equippedSphere = cap;
    }
    this.syncEquippedSphere();
    const key = getSphereInvKey(this.equippedSphere);
    if ((this.state.inventory[key] || 0) <= 0) {
      this.showBanner(`Out of ${SPHERES[this.equippedSphere].name}s! Craft at Crafting Bench first.`);
      return;
    }
    const thrownTier = this.equippedSphere;
    this.state.inventory[key] -= 1;
    this.player.yaw = this.player.cameraYaw + Math.PI;
    const origin = this.player.getSphereHandWorldPos(_throwOrigin);
    this.player.triggerSphereThrowAnim();
    const vel = this.player.getAimThrowVelocity(_throwVel);
    this.palAI.throwAetherSphere(origin, vel, thrownTier);
    this.syncEquippedSphere();
    this.emitHudSnapshot();
  }

  private handleInteract() {
    if (this.demolishMode) {
      this.demolishTargetedStructure();
      return;
    }
    if (this.mountedPalUid) {
      this.dismountCompanion();
      this.updateProximityInteractions();
      this.emitHudSnapshot();
      return;
    }
    // Directly hammer whichever incomplete blueprint the player is looking at (even while Build Mode is open!)
    const aimedBp = this.baseBuilder.getTargetedIncompleteBlueprint(this.rig.camera, 12);
    if (aimedBp) {
      this.player.triggerAttackAnim(1, false);
      const bpRes = this.baseBuilder.addStructureBuildHit(aimedBp.id, 1);
      if (this.applyStructureBuildHit(bpRes)) return;
    }
    if (this.nearbyStation === 'grotto_enter') {
      this.enterGrandGrotto();
      return;
    }
    if (this.nearbyStation === 'grotto_exit') {
      this.exitGrandGrotto();
      return;
    }
    if (this.nearbyStation === 'boss_cave_exit') {
      this.exitBossCave();
      return;
    }
    if (this.nearbyStation === 'boss_cave' && this.nearbyBossCave) {
      this.pendingBossCavePrompt = this.nearbyBossCave;
      this.resetTransientInputs();
      if (document.pointerLockElement) document.exitPointerLock?.();
      this.emitHudSnapshot();
      return;
    }
    if (this.nearbyStation === 'shrine' && this.nearbyShrineId) {
      if (!this.state.discoveredShrines.includes(this.nearbyShrineId)) {
        this.activateShrine(this.nearbyShrineId);
      } else {
        window.dispatchEvent(new CustomEvent('aether-open-map', { detail: { canFastTravel: true } }));
      }
      return;
    }
    if (this.nearbyPickupId) {
      const pickup = this.world.worldPickups.find((p) => p.id === this.nearbyPickupId);
      if (pickup && !pickup.collected) {
        if (pickup.kind !== 'map' && pickup.kind !== 'gold_pouch') {
          const curW = computeBagWeight(this.state.inventory);
          const maxW = getMaxBagWeight(this.state.playerLevel);
          if (curW >= maxW) {
            soundFX.playCaptureFail();
            this.showBanner(`Bag Full (${curW}/${maxW})! Item left on ground — craft, store, or level up!`);
            this.emitHudSnapshot();
            return;
          }
        }
        this.world.setPickupCollected(pickup.id, true, true);
        if (!this.state.collectedPickups.includes(pickup.id)) {
          this.state.collectedPickups.push(pickup.id);
        }
        soundFX.playHarvest();
        if (pickup.kind === 'map') {
          this.state.hasMap = true;
          this.state.inventory.spheresTravel = (this.state.inventory.spheresTravel || 0) + 1;
          this.pushLoot('+1 Travel Ball');
          this.showBanner('Picked up Traveler Scroll & +1 Travel Ball! Press [M] to warp.');
        } else if (pickup.kind === 'travel_ball') {
          this.state.inventory.spheresTravel = (this.state.inventory.spheresTravel || 0) + 1;
          this.pushLoot('+1 Travel Ball');
          this.showBanner('Picked up a Travel Ball! Open Rolled Map [M] to Fast-Travel.');
        } else if (pickup.kind === 'stick') {
          this.state.inventory.sticks = (this.state.inventory.sticks || 0) + 1;
          this.state.inventory.wood += 1;
          this.pushLoot('+1 Timber Wood');
          this.showBanner('Collected Timber Wood (+1 Wood)');
        } else if (pickup.kind === 'flint') {
          this.state.inventory.flint = (this.state.inventory.flint || 0) + 1;
          this.state.inventory.stone += 1;
          this.pushLoot('+1 Flint Stone (+1 Stone)');
          this.showBanner(
            `Collected Flint Stone (${this.state.inventory.flint}/1 needed for Campfire [Y])`
          );
        } else if (pickup.kind === 'supply_crate') {
          this.state.inventory.sulfur += 2;
          this.state.inventory.coal += 2;
          this.state.inventory.ingot += 1;
          this.state.inventory.apples += 2;
          let extraMsg = '';
          if (Math.random() < 0.5) {
            this.state.inventory.gunpowder += 1;
            this.pushLoot('+1 Gunpowder');
            extraMsg = ' · +1 Gunpowder';
          }
          this.pushLoot('+2 Sulfur · +2 Coal · +1 Ingot · +2 Apples');
          this.showBanner(`Looted ${pickup.label}: +2 Sulfur, +2 Coal, +1 Ingot, +2 Apples${extraMsg}!`);
        } else if (pickup.kind === 'gold_pouch') {
          const goldAmt = 35 + Math.floor(Math.random() * 45);
          this.state.inventory.gold = (this.state.inventory.gold || 0) + goldAmt;
          this.pushLoot(`+${goldAmt} Gold Coins`);
          this.showBanner(`Found ${pickup.label} (+${goldAmt} Gold Coins)!`);
        } else {
          this.state.inventory.firstAid = (this.state.inventory.firstAid || 0) + 1;
          this.state.inventory.berries += 2;
          this.state.inventory.apples += 1;
          this.pushLoot('+1 First-Aid Kit · +2 Berries · +1 Apple');
          this.showBanner("Found Supply Satchel (+1 First-Aid Kit, +3 Food)!");
        }
        this.grantXp(20);
        this.persistState();
        this.updateProximityInteractions();
        this.emitHudSnapshot();
      }
      return;
    }
    if (this.nearbyStation === 'stranger_jail' && this.nearbyJailCampId) {
      const jail = this.world.strangerJails.find((j) => j.campId === this.nearbyJailCampId);
      if (!jail || jail.opened) return;
      const guardsLeft = this.palAI.getCampGuardsAlive(jail.campId);
      if (guardsLeft > 0) {
        soundFX.playCaptureFail();
        this.showBanner(`Defeat all ${guardsLeft} Raiders first to unlock this Cage!`);
        return;
      }
      this.world.setJailOpened(jail.campId, true);
      if (!this.state.openedJails.includes(jail.campId)) {
        this.state.openedJails.push(jail.campId);
      }

      // Rescue matching kidnapped friend for Stages 2, 3, or 4
      const kidnappedList = this.getKidnappedFriendsMeta();
      const matchedFriend =
        kidnappedList.find((f) => !f.rescued && f.campId === jail.campId) ??
        kidnappedList.find((f) => !f.rescued);
      let rescuedFriendName: string | null = null;
      if (matchedFriend) {
        this.state.rescuedFriends.push(matchedFriend.id);
        rescuedFriendName = matchedFriend.name;
      }

      const palSpec = PAL_SPECIES[jail.rewardSpeciesId];
      const level = jail.rewardLevel;
      const maxHp = Math.round(palSpec.baseHp * (1 + (level - 1) * 0.14));
      const atk = Math.round(palSpec.baseAtk * (1 + (level - 1) * 0.1));
      const { slot, replacedName } = this.assignNewPalSlot(level);

      const rescued: PalInstance = {
        uid: `pal_jail_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        speciesId: jail.rewardSpeciesId,
        nickname: palSpec.name,
        level,
        xp: 0,
        stars: 2,
        hp: maxHp,
        maxHp,
        attack: atk,
        defense: Math.round((palSpec.statProfile?.defense ?? 84) * (1 + (level - 1) * 0.08)),
        ivHp: 75 + Math.floor(Math.random() * 26),
        ivAtk: 75 + Math.floor(Math.random() * 26),
        ivDef: 75 + Math.floor(Math.random() * 26),
        statueLevel: 0,
        trustLevel: 0,
        isAlpha: false,
        slot,
        sanity: 100,
        hunger: 100,
        passives: rollPassiveTraits(3, true),
      };
      this.state.pals.push(rescued);
      this.state.paldeckCaught[jail.rewardSpeciesId] = (this.state.paldeckCaught[jail.rewardSpeciesId] || 0) + 1;
      this.palAI.spawnBurst(new THREE.Vector3(jail.x, jail.y + 1.5, jail.z), '#fbbf24', 20);
      this.grantXp(250);
      if (slot === 'base') {
        const workers = this.state.pals.filter((p) => p.slot === 'base');
        this.palAI.syncBaseWorkers(workers, this.baseBuilder.getPalboxPos());
      }
      soundFX.playCaptureSuccess();
      if (rescuedFriendName) {
        const savedTotal = this.state.rescuedFriends.length;
        this.showMissionBanner(
          'completed',
          savedTotal >= 3 ? 'All Friends Rescued!' : 'Friend Rescued!',
          `${rescuedFriendName} Freed (${savedTotal}/3)`,
          `${palSpec.name} also joined your squad!`
        );
        this.showBanner(
          `Rescued ${rescuedFriendName}! (${savedTotal}/3 Friends Saved) · ${palSpec.name} joined!`
        );
      } else {
        this.showBanner(
          replacedName
            ? `Freed ${palSpec.name} (Lv.${level}) — swapped in for ${replacedName} (sent to Palbox)!`
            : `Opened Cage & Freed Champion ${palSpec.name} (Lv.${level}) -> ${slot.toUpperCase()}!`
        );
      }
      this.persistState();
      this.updateProximityInteractions();
      this.emitHudSnapshot();
      return;
    }
    if (this.nearbyStation === 'doorway' && this.nearbyDoorId) {
      const targetDoor = this.baseBuilder.structures.find((s) => s.id === this.nearbyDoorId);
      const isGate = targetDoor?.pieceId === 'fence_gate';
      const openState = this.baseBuilder.toggleDoor(this.nearbyDoorId);
      soundFX.playUiClick();
      this.showBanner(
        isGate
          ? openState
            ? 'Fence Gate Opened'
            : 'Fence Gate Closed'
          : openState
          ? 'Door Opened'
          : 'Door Closed'
      );
      this.persistState();
      this.updateProximityInteractions();
      this.emitHudSnapshot();
      return;
    }
    if (
      this.nearbyStation === 'campfire' ||
      this.nearbyStation === 'hearth' ||
      this.nearbyStation === 'kitchen_stove'
    ) {
      const koParty = this.state.pals.find((p) => p.slot === 'party' && p.hp <= 0);
      if (this.activeCookJob) {
        this.showBanner(
          `Already cooking ${this.activeCookJob.recipeLabel} (${Math.ceil(this.activeCookJob.remainingSec)}s left)...`
        );
        return;
      }
      const hasRawFood =
        (this.state.inventory.apples || 0) > 0 ||
        (this.state.inventory.mushrooms || 0) > 0 ||
        (this.state.inventory.berries || 0) > 0 ||
        (this.state.inventory.lamballMutton || 0) > 0 ||
        (this.state.inventory.chikipiPoultry || 0) > 0;
      if (hasRawFood) {
        let recipeLabel = 'Pal Meal Stew';
        if ((this.state.inventory.lamballMutton || 0) > 0) {
          this.state.inventory.lamballMutton -= 1;
          recipeLabel = 'Grilled Mutton Meal';
        } else if ((this.state.inventory.chikipiPoultry || 0) > 0) {
          this.state.inventory.chikipiPoultry -= 1;
          recipeLabel = 'Roasted Poultry Meal';
        } else if ((this.state.inventory.apples || 0) > 0) {
          this.state.inventory.apples -= 1;
          recipeLabel = 'Honey Apple Stew';
        } else if ((this.state.inventory.mushrooms || 0) > 0) {
          this.state.inventory.mushrooms -= 1;
          recipeLabel = 'Mushroom Pal Feast';
        } else {
          this.state.inventory.berries -= 1;
          recipeLabel = 'Berry Pal Porridge';
        }
        const stationSt = this.baseBuilder.structures.find(
          (st) =>
            this.baseBuilder.isStructureComplete(st) &&
            st.pieceId === this.nearbyStation &&
            Math.hypot(this.player.position.x - st.x, this.player.position.z - st.z) < 5.0
        );
        const totalSec =
          this.nearbyStation === 'kitchen_stove'
            ? 10
            : this.nearbyStation === 'hearth'
            ? 12
            : 14;
        const fireHelper = this.getBestFireCookPal();
        const cookRate = fireHelper ? Number((0.8 + fireHelper.level * 0.28).toFixed(2)) : 0.65;
        this.activeCookStationPos = stationSt
          ? { x: stationSt.x, z: stationSt.z }
          : { x: this.player.position.x, z: this.player.position.z };
        this.activeCookHealsKo = Boolean(koParty);
        this.activeCookJob = {
          id: `cook_${Date.now()}`,
          stationKind: this.nearbyStation,
          recipeLabel,
          remainingSec: totalSec,
          totalSec,
          assignedPalUid: fireHelper ? fireHelper.uid : null,
          firePalName: fireHelper ? fireHelper.nickname : null,
          firePalLevel: fireHelper ? fireHelper.level : undefined,
          cookRate,
        };
        if (fireHelper && this.activeCookStationPos) {
          this.palAI.setCookAssistPos(this.activeCookStationPos);
        }
        soundFX.playUiClick();
        this.showBanner(
          fireHelper
            ? `Fire Pal ${fireHelper.nickname} (Lv.${fireHelper.level}) breathing fire on ${recipeLabel} (${cookRate}x speed)!`
            : `Cooking ${recipeLabel} (${totalSec}s) — assign a Fire Pal to breathe fire & speed up!`
        );
        this.persistState();
        this.emitHudSnapshot();
      } else if (koParty && (this.state.inventory.cookedFood || 0) > 0) {
        this.feedOrHealPal(koParty.uid);
      } else {
        this.showBanner('Put raw Berries, Apples, Mushrooms, or Meat onto the Angheethi/Campfire to cook!');
      }
      return;
    }
    if (this.nearbyStation === 'bed') {
      if (this.sleepingInBed) return;
      const bedSt = this.baseBuilder.structures.find(
        (st) =>
          this.baseBuilder.isStructureComplete(st) &&
          (st.pieceId === 'wooden_bed' || st.pieceId === 'luxury_bed') &&
          Math.hypot(this.player.position.x - st.x, this.player.position.z - st.z) < 4.5
      );
      if (!bedSt) return;

      const hr = this.state.gameHourFloat;
      const isNightOrEvening = hr >= 18.0 || hr < 5.95;
      this.dismountCompanion(true);
      this.resetTransientInputs();
      this.sleepingInBed = true;
      this.player.sleepingInBed = true;
      this.player.posture = 'sleep';
      this.player.snapPosture('sleep');
      this.state.posture = 'sleep';

      // Lay player cleanly on top of the bed mattress centered with head on the pillow
      const rot = bedSt.rotY || 0;
      const sinR = Math.sin(rot);
      const cosR = Math.cos(rot);
      this.isHoldingLmb = false;
      this.lmbHoldTimer = 0;
      this.player.chargeRatio = 0;
      this.isHoldingSphereAim = false;
      this.player.isAimingSphere = false;
      this.player.isHoldingSphereReady = false;
      const mattressY = bedSt.y + (bedSt.pieceId === 'luxury_bed' ? 0.67 : 0.60);
      this.player.position.set(bedSt.x, mattressY, bedSt.z);
      this.player.yaw = rot;
      this.player.velocity.set(0, 0, 0);

      // Record safe wake-up spot beside the bed
      this.bedWakePos = {
        x: bedSt.x + cosR * 1.45,
        y: Math.max(bedSt.y + 0.12, this.world.getGroundHeight(bedSt.x + cosR * 1.45, bedSt.z - sinR * 1.45)),
        z: bedSt.z - sinR * 1.45,
      };

      if (isNightOrEvening) {
        const hoursUntilDawn = hr >= 6 ? 24 - hr + 6 : 6 - hr;
        this.bedSleepTotalSec = 30;
        this.bedSleepTimer = 30;
        this.bedSleepAdvancesNight = true;
        this.bedSleepHourRate = Math.max(0.05, hoursUntilDawn / 30);
        this.showBanner('Sleeping in Bed — Night will finish at 6:00 AM in 30 seconds...');
      } else {
        this.bedSleepTotalSec = 8;
        this.bedSleepTimer = 8;
        this.bedSleepAdvancesNight = false;
        this.bedSleepHourRate = 0;
        this.showBanner('Resting on Bed — Recovering energy & strength (8s)...');
      }
      soundFX.playUiClick();
      this.persistState();
      this.emitHudSnapshot();
      return;
    }
    if (this.nearbyStation === 'sofa') {
      this.stamina = this.maxStamina;
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 35);
      soundFX.playUiClick();
      this.showBanner('Relaxed on the Sofa! Stamina & HP recovered.');
      this.emitHudSnapshot();
      return;
    }
    if (this.nearbyStation === 'drawer' || this.nearbyStation === 'chest') {
      if (this.nearbyChestId) {
        window.dispatchEvent(
          new CustomEvent('aether-open-station', {
            detail: { tab: 'storage', structureId: this.nearbyChestId },
          })
        );
        return;
      }
      window.dispatchEvent(new CustomEvent('aether-open-station', { detail: 'bag' }));
      return;
    }
    if (this.nearbyStation === 'workbench') {
      if (this.activeCraftJob) {
        this.advanceWorkbenchCraft(1.65);
        return;
      }
      window.dispatchEvent(new CustomEvent('aether-open-station', { detail: 'workbench' }));
      return;
    }
    if (this.nearbyStation === 'palbox' || this.nearbyStation === 'breeding_farm') {
      window.dispatchEvent(new CustomEvent('aether-open-station', { detail: 'palbox' }));
      return;
    }
    if (this.nearbyStation === 'egg_incubator' && this.nearbyIncubatorId) {
      const inc = this.state.incubatingEggs[this.nearbyIncubatorId];
      if (inc && inc.remainingSec <= 0.05) {
        this.hatchIncubatorEgg(this.nearbyIncubatorId);
      } else {
        window.dispatchEvent(
          new CustomEvent('aether-open-station', {
            detail: { tab: 'incubator', structureId: this.nearbyIncubatorId },
          })
        );
      }
      return;
    }
    if (this.nearbyStation === 'guide_npc' && this.nearbyGuideId) {
      const npc = this.world.guideNpcs.find((g) => g.id === this.nearbyGuideId);
      if (npc) {
        const isMerchant = Boolean(npc.isMerchant || (npc.offers && npc.offers.length > 0));
        this.activeGuide = {
          id: npc.id,
          name: npc.name,
          role: npc.role,
          villageName: npc.villageName,
          personality: npc.personality,
          isMerchant,
          isHospitalityHost: npc.isHospitalityHost,
          hospitalityMealName: npc.hospitalityMealName,
          step: 'greeting',
          greetingLine: npc.greetingLine ?? `Greetings, traveler! I'm ${npc.name}.`,
          conversationLine: npc.conversationLine ?? npc.dialogue,
          dialogue: npc.dialogue,
          nextGoal: npc.nextGoal,
          currentOfferIndex: 0,
          offers: npc.offers ? npc.offers.map((o) => ({ ...o })) : undefined,
        };
        this.resetTransientInputs();
        if (document.pointerLockElement) document.exitPointerLock?.();
        if (!this.consultedGuides.has(npc.id)) {
          this.consultedGuides.add(npc.id);
          this.grantXp(35);
          this.palAI.addDamagePopup(this.player.position, '+35 XP', '#facc15', 1.15, 'GUIDE');
        }
        soundFX.playShrineDiscover();
        this.showBanner(`Talking with ${npc.name} (${npc.role})`);
        this.emitHudSnapshot();
      }
      return;
    }
    if (this.nearbyStation === 'wild_egg' && this.nearbyEggId) {
      const eg = this.world.worldEggs.find((x) => x.id === this.nearbyEggId);
      if (eg && !eg.collected) {
        this.world.setEggCollected(eg.id, true);
        if (!this.state.collectedEggs.includes(eg.id)) {
          this.state.collectedEggs.push(eg.id);
        }
        const wokenGuardians = this.palAI.triggerEggGuardians(eg.id, this.player.position, this.world);
        const spec = EGG_SPECS[eg.kind];
        this.state.inventory[spec.invKey] += 1;
        this.grantXp(35);
        this.palAI.addDamagePopup(this.player.position, '+35 XP', '#facc15', 1.12, 'EGG');
        soundFX.playHarvest();
        this.pushLoot(`+1 ${spec.name}`);
        this.showBanner(
          wokenGuardians > 0
            ? `Took ${spec.name}! The Nest Guardian swooped down to attack!`
            : `Found ${spec.name}! Hatch it in your Egg Incubator!`
        );
        this.persistState();
        this.updateProximityInteractions();
        this.emitHudSnapshot();
      }
      return;
    }
    if (this.nearbyStation === 'world_chest' && this.nearbyChestId) {
      const ch = this.world.worldChests.find((c) => c.id === this.nearbyChestId);
      if (ch && !ch.opened) {
        const curW = computeBagWeight(this.state.inventory);
        const maxW = getMaxBagWeight(this.state.playerLevel);
        if (curW >= maxW) {
          soundFX.playCaptureFail();
          this.showBanner(`Bag Full (${curW}/${maxW})! Make room or level up before looting chest.`);
          this.emitHudSnapshot();
          return;
        }
        this.world.setChestOpened(ch.id, true);
        if (!this.state.openedChests.includes(ch.id)) {
          this.state.openedChests.push(ch.id);
        }
        this.state.inventory.spheresMega += 3;
        this.state.inventory.ingot += 2;
        this.state.inventory.aetherShard += 5;
        this.state.inventory.leather += 4;
        this.syncEquippedSphere();
        this.grantXp(40);
        soundFX.playCaptureSuccess();
        this.pushLoot('+3 Mega Orbs · +2 Ingots · +5 Shards');
        this.showBanner('Opened Treasure Chest! +3 Mega Orbs, +2 Ingots, +5 Shards, +4 Leather');
        this.persistState();
        this.updateProximityInteractions();
        this.emitHudSnapshot();
      }
      return;
    }
    // Hammer & finish nearby incomplete blueprint ("blue lines") via [F] key
    const nearbyBp = this.baseBuilder.getNearestIncompleteBlueprint(this.player.position, 6.8);
    if (nearbyBp) {
      this.player.triggerAttackAnim(1, false);
      const bpRes = this.baseBuilder.addStructureBuildHit(nearbyBp.id, 1);
      if (this.applyStructureBuildHit(bpRes)) return;
    }
    // Mount rideable summoned companion (Land Saddle or Sky & Turbo Saddle)
    const comp = this.palAI.getCompanionInfo(this.player.position);
    if (comp) {
      const spec = PAL_SPECIES[comp.speciesId];
      if (spec.mountable && comp.pos.distanceTo(this.player.position) <= 4.2) {
        const hasLandSaddle = this.state.ownedGear.includes('ground_saddle');
        const hasSkySaddle = this.state.ownedGear.includes('sky_saddle');
        if (spec.mountable === 'flying' && !hasSkySaddle) {
          this.showBanner(`Craft ${CRAFT_GEAR.sky_saddle.name} [C] first to fly ${spec.name}!`);
          return;
        }
        if (spec.mountable !== 'flying' && !hasLandSaddle && !hasSkySaddle) {
          this.showBanner(`Craft ${CRAFT_GEAR.ground_saddle.name} [C] first to ride ${spec.name}!`);
          return;
        }
        this.mountedPalUid = comp.uid;
        this.mountedSpeciesId = comp.speciesId;
        const mountMode = spec.mountable;
        const moveProf = getMountMovementProfile(spec.id);
        this.player.mountedMode = mountMode;
        this.player.maxMountJumps = moveProf.jumpCount;
        this.player.mountRunSpeed = moveProf.runSpeed;
        this.player.mountSprintSpeed = moveProf.sprintSpeed;
        this.player.mountJumpVel = moveProf.jumpVel;
        this.player.mountStaminaDrainMult = moveProf.staminaDrainMult;
        this.player.isGliding = mountMode === 'flying';
        this.palAI.isCompanionMounted = true;
        soundFX.playSummon();
        const turbo = hasSkySaddle ? ' (Turbo +35%)' : '';
        const modeHint =
          mountMode === 'flying'
            ? 'Flying · [Space] Climb · [Ctrl] Descend · [F] Dismount'
            : mountMode === 'aquatic'
            ? 'Ocean & Land · [Shift] Surge · [F] Dismount'
            : this.player.maxMountJumps >= 2
            ? 'Double Jump [Space] · [Shift] Sprint · [F] Dismount'
            : '[Shift] Sprint · [F] Dismount';
        this.showBanner(`Riding ${spec.name} · ${moveProf.weightLabel}${turbo}! ${modeHint}`);
        this.updateProximityInteractions();
        this.emitHudSnapshot();
      }
    }
  }

  private activateShrine(shrineId: string) {
    if (this.state.discoveredShrines.includes(shrineId)) return;
    this.state.discoveredShrines.push(shrineId);
    this.world.setShrineDiscovered(shrineId, true);
    const shrine = this.world.shrines.find((s) => s.id === shrineId);
    if (shrine) {
      this.recordExplorationAround(shrine.x, shrine.z, 2, true);
    }
    soundFX.playShrineDiscover();
    this.grantXp(50);
    this.palAI.addDamagePopup(this.player.position, '+50 XP', '#facc15', 1.18, 'SHRINE');
    this.nearbyStation = 'shrine';
    this.nearbyShrineId = shrineId;
    this.interactionPrompt = `${shrine?.name ?? 'Station'} · [F] Open Fast-Travel Map`;
    this.showBanner(`Fast-Travel Station Unlocked: ${shrine?.name ?? 'Sanctuary'}! (+50 XP)`);
    if (!this.completedFirstShrineBanner) {
      this.completedFirstShrineBanner = true;
      this.showMissionBanner('completed', 'Completed', 'The First Islander', '[Tab] View Mission Info');
    }
    this.persistState();
    this.emitHudSnapshot();
  }

  private handleBossGuardianCleared(pal: ActiveWorldPal) {
    if (!pal.isBossCaveGuardian || !this.activeBossCave) return;
    const guardians = new Set(this.state.defeatedBossGuardians ?? []);
    if (pal.guardianKey) {
      guardians.add(pal.guardianKey);
      this.state.defeatedBossGuardians = Array.from(guardians);
    }

    // Phased Final Citadel Boss Progression ("Devil"):
    if (this.activeBossCave.id === 'cave_final_citadel') {
      const phase1Alive = this.palAI.worldPals.some(
        (w) => w.uid !== pal.uid && w.isBossCaveGuardian && w.finalBossPhase === 1 && !w.isDead && w.hp > 0
      );
      const phase2Exists = this.palAI.worldPals.some(
        (w) => w.isBossCaveGuardian && w.finalBossPhase === 2
      );
      const phase2Alive = this.palAI.worldPals.some(
        (w) => w.uid !== pal.uid && w.isBossCaveGuardian && w.finalBossPhase === 2 && !w.isDead && w.hp > 0
      );
      const goldBoss = this.palAI.worldPals.find(
        (w) => w.isBossCaveGuardian && w.finalBossPhase === 3
      );
      if (pal.finalBossPhase === 1 && !phase1Alive && !phase2Exists && !guardians.has('cave_final_citadel:red')) {
        this.palAI.spawnFinalBossPhase2(this.activeBossCave);
        this.cameraShakeTimer = 0.55;
        soundFX.playShrineDiscover();
        this.showBanner('PHASE 2: Red Lv.65 CRIMSON TEMPEST DRAGON descends from the sky inside Devil Citadel!');
        this.persistState();
        return;
      }
      if (pal.finalBossPhase === 2 && !phase2Alive && goldBoss && goldBoss.throneLocked) {
        this.palAI.awakenFinalGoldGodBoss(this.activeBossCave);
        this.cameraShakeTimer = 0.7;
        soundFX.playLevelUp();
        this.showBanner('FINAL PHASE: Lv.70 GOLDEN GOD BOSS rises from the Golden Throne!');
        this.persistState();
        return;
      }
    }

    const othersAlive = this.palAI.worldPals.some(
      (w) => w.uid !== pal.uid && w.isBossCaveGuardian && w.isAlpha && !w.isDead && w.hp > 0
    );
    if (!othersAlive) {
      const defeated = this.state.defeatedBossCaves ?? [];
      const updated = defeated.includes(this.activeBossCave.id)
        ? defeated
        : [...defeated, this.activeBossCave.id];
      this.state.defeatedBossCaves = updated;
      // Remove the entire boss castle/tower from the 3D world permanently!
      this.world.setBossBuildingDefeated(this.activeBossCave.id, true);
      if (this.activeBossCave.id === 'cave_final_citadel') {
        this.grantXp(1500);
        this.state.inventory.aetherShard += 25;
        this.state.inventory.spheresUltra = (this.state.inventory.spheresUltra ?? 0) + 5;
        this.showBanner('DEVIL CITADEL CONQUERED & VANISHED! Claimed the SECOND-WORLD PORTAL KEY! (+1500 XP)');
      } else if (this.activeBossCave.id === 'cave_cathedral') {
        this.grantXp(450);
        this.world.setSnowGateUnlocked(true);
        this.showBanner('Second-Last Guardians Defeated! The Cathedral vanished & the SNOW RING CONTINENT is now UNLOCKED!');
      } else if (updated.includes('cave_anubis') && updated.includes('cave_mammorest')) {
        this.showBanner('Green Haven Bosses Defeated! New Islands Unlocked on World Map [M]!');
      }
    }
  }

  private onWildPalDefeated(pal: ActiveWorldPal) {
    const xpGain = pal.isAlpha ? 140 : 28 + pal.level * 3;
    this.grantXp(xpGain);
    this.grantCompanionXp(pal.isAlpha ? 110 : 24 + pal.level * 3);
    if (pal.isBossCaveGuardian && pal.isAlpha && this.activeBossCave) {
      this.handleBossGuardianCleared(pal);
    }
    if (pal.isAlpha) {
      this.showBanner(`Alpha ${PAL_SPECIES[pal.speciesId].name} Defeated! (+${xpGain} XP)`);
    }
    this.persistState();
  }

  private assignNewPalSlot(newPalLevel: number): {
    slot: PalInstance['slot'];
    replacedName: string | null;
  } {
    const maxParty = getMaxPartySize(this.state.playerLevel);
    const partyPals = this.state.pals.filter((p) => p.slot === 'party');
    if (partyPals.length < maxParty) {
      return { slot: 'party', replacedName: null };
    }

    let lowest = partyPals[0];
    for (let i = 1; i < partyPals.length; i++) {
      if (partyPals[i].level < lowest.level) {
        lowest = partyPals[i];
      }
    }

    if (newPalLevel > lowest.level) {
      // Higher-level capture replaces the lowest-level party Pal and sends the replaced one to Palbox (NOT base!)
      lowest.slot = 'box';
      if (this.mountedPalUid === lowest.uid) {
        this.dismountCompanion(true);
      }
      const sqIdx = this.activeSquadUids.indexOf(lowest.uid);
      if (sqIdx !== -1) {
        this.activeSquadUids.splice(sqIdx, 1);
        const activePals = this.state.pals.filter((p) => this.activeSquadUids.includes(p.uid));
        this.palAI.syncCompanions(activePals, this.player.position);
    this.palAI.setCompanionsColdSuit(this.state.ownedGear.includes('pal_cold_suit'));
      }
      return { slot: 'party', replacedName: lowest.nickname };
    }

    const baseCount = this.state.pals.filter((p) => p.slot === 'base').length;
    return {
      slot: this.baseBuilder.getPalboxPos() && baseCount < 10 ? 'base' : 'box',
      replacedName: null,
    };
  }

  private getBestFireCookPal(): PalInstance | undefined {
    const candidates = this.state.pals.filter((p) => {
      if ((p.slot !== 'base' && p.slot !== 'party') || p.hp <= 0) return false;
      const sp = PAL_SPECIES[p.speciesId];
      if (!sp) return false;
      return (
        sp.element === 'Fire' ||
        sp.secondaryElement === 'Fire' ||
        (sp.workSuitability.kindling ?? 0) > 0
      );
    });
    if (candidates.length === 0) return undefined;
    candidates.sort((a, b) => b.level - a.level);
    return candidates[0];
  }

  private onWildPalCaptured(pal: ActiveWorldPal) {
    const spec = PAL_SPECIES[pal.speciesId];
    const { slot, replacedName } = this.assignNewPalSlot(pal.level);
    const passives = rollPalPassives(pal.speciesId, 2);

    const isCapturedBoss = Boolean(pal.isBossCaveGuardian || pal.isAlpha || pal.level >= 40);
    const bossTier: PalInstance['bossTier'] =
      pal.finalBossPhase === 3
        ? 'god'
        : pal.isBossCaveGuardian
        ? 'guardian'
        : pal.isAlpha
        ? 'alpha'
        : undefined;
    const baseMaxEnergy = Math.round(100 + pal.level * 4 + pal.attack * 0.5);
    const bossEnergyMult = bossTier === 'god' ? 3.0 : bossTier === 'guardian' ? 2.6 : pal.isAlpha ? 2.2 : 1.0;
    const maxEnergy = Math.round(baseMaxEnergy * bossEnergyMult);

    const newPal: PalInstance = {
      uid: `pal_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      speciesId: pal.speciesId,
      nickname: pal.isAlpha || pal.isBossCaveGuardian ? `Alpha ${spec.name}` : spec.name,
      level: pal.level,
      xp: 0,
      stars: bossTier === 'god' ? 4 : bossTier === 'guardian' ? 3 : pal.isAlpha ? 2 : 1,
      hp: pal.maxHp,
      maxHp: pal.maxHp,
      attack: Math.max(
        1,
        Math.round(
          pal.attack *
            getPalAttackMultiplier(passives) *
            (bossTier === 'god' ? 1.25 : bossTier === 'guardian' ? 1.15 : 1.0)
        )
      ),
      defense: pal.defense ?? Math.round((spec.statProfile?.defense ?? 84) * (1 + (pal.level - 1) * 0.08)),
      ivHp: pal.ivHp ?? Math.floor(Math.random() * 101),
      ivAtk: pal.ivAtk ?? Math.floor(Math.random() * 101),
      ivDef: pal.ivDef ?? Math.floor(Math.random() * 101),
      statueLevel: 0,
      trustLevel: 0,
      isAlpha: pal.isAlpha || Boolean(pal.isBossCaveGuardian),
      isCapturedBoss,
      bossTier,
      slot,
      sanity: 100,
      hunger: 90,
      energy: maxEnergy,
      maxEnergy,
      passives,
    };

    if (pal.isBossCaveGuardian && pal.isAlpha && this.activeBossCave) {
      this.handleBossGuardianCleared(pal);
    }
    const isFirstSpeciesCatch = (this.state.paldeckCaught[pal.speciesId] || 0) === 0;
    this.state.pals.push(newPal);
    this.state.paldeckCaught[pal.speciesId] = (this.state.paldeckCaught[pal.speciesId] || 0) + 1;
    if (pal.isAlpha) this.state.paldeckAlphaSeen[pal.speciesId] = true;

    const captureXp = (pal.isAlpha ? 200 : 60 + pal.level * 5) + (isFirstSpeciesCatch ? 45 : 0);
    this.grantXp(captureXp);
    this.grantCompanionXp(pal.isAlpha ? 140 : 40 + pal.level * 3);
    this.palAI.addDamagePopup(
      this.player.position,
      `+${captureXp} XP`,
      '#facc15',
      1.22,
      isFirstSpeciesCatch ? 'NEW PAL!' : 'CAPTURED'
    );
    if (slot === 'base') {
      const workers = this.state.pals.filter((p) => p.slot === 'base');
      this.palAI.syncBaseWorkers(workers, this.baseBuilder.getPalboxPos());
    }
    this.showBanner(
      replacedName
        ? `Captured ${newPal.nickname} (Lv.${newPal.level}) +${captureXp} XP -> Replaced ${replacedName} (moved to Palbox)!`
        : `Captured ${newPal.nickname} (Lv.${newPal.level}) +${captureXp} XP -> Added to ${slot.toUpperCase()}!`
    );
    this.persistState();
    this.emitHudSnapshot();
  }

  private loop = () => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const baseDt = Math.min(0.05, Math.max(0.001, rawDt));
    let timeScale = 1.0;
    if (this.bossCinematic) {
      this.bossCinematic.timer += baseDt;
      if (this.bossCinematic.timer < this.bossCinematic.chargeDuration) {
        timeScale = 0.25;
      } else if (this.bossCinematic.timer < this.bossCinematic.launchEnd) {
        timeScale = 0.55;
      } else if (this.bossCinematic.timer >= this.bossCinematic.totalDuration) {
        this.clearBossCinematic();
        this.player.snapCamera(this.rig.camera, this.world, this.baseBuilder, this.physics);
        this.emitHudSnapshot();
      }
    }
    const dt = baseDt * timeScale;
    this.rig.recordFrameTime(rawDt);
    this.elapsed += dt;

    try {

    if (this.phase === 'title') {
      // Full-bleed HD image slideshow owns the title screen — skip heavy 3D world ticks for max smoothness
    } else if (this.phase === 'playing') {
      if (!this.introActive) {
        const prevHour = this.state.gameHourFloat;
        if (this.sleepingInBed) {
          this.bedSleepTimer = Math.max(0, this.bedSleepTimer - dt);
          if (this.bedSleepAdvancesNight && this.bedSleepHourRate > 0) {
            this.state.gameHourFloat = (this.state.gameHourFloat + this.bedSleepHourRate * dt) % 24;
          }
          if (this.bedSleepTimer <= 0) {
            // Wake up cleanly beside the bed at 6:00 AM (or refreshed from nap)
            if (this.bedSleepAdvancesNight) {
              this.state.gameHourFloat = 6.0;
            }
            this.sleepingInBed = false;
            this.bedSleepTimer = 0;
            this.player.sleepingInBed = false;
            this.player.posture = 'stand';
            this.player.snapPosture('stand');
            this.state.posture = 'stand';
            if (this.bedWakePos) {
              const safeWake = this.physics.resolveMovement(
                'player',
                this.bedWakePos.x,
                this.bedWakePos.y,
                this.bedWakePos.z,
                this.bedWakePos.x,
                this.bedWakePos.z,
                0.56,
                this.world,
                this.baseBuilder,
                [],
                false
              );
              const wakeGround = this.world.getGroundHeight(safeWake.x, safeWake.z);
              this.player.position.set(safeWake.x, Math.max(this.bedWakePos.y, wakeGround), safeWake.z);
            }
            this.bedWakePos = null;
            this.state.sleptLastNight = true;
            this.state.isTired = false;
            this.player.isTired = false;
            this.playerHp = this.playerMaxHp;
            this.stamina = this.maxStamina;
            this.shield = this.maxShield;
            this.state.playerHunger = Math.min(100, this.state.playerHunger + 20);
            for (const p of this.state.pals) {
              if (p.slot === 'party' && p.hp > 0) {
                p.hp = p.maxHp;
              }
            }
            soundFX.playLevelUp();
            this.showBanner('Good Morning! Fully rested and restored.');
            this.persistState();
            this.emitHudSnapshot();
          }
        } else {
          // Day 06:00 -> 21:00 = 15 game hours in 15 real min (900s)
          // Night 21:00 -> 06:00 = 9 game hours in EXACTLY 5 real min (300s)
          const curHr = ((prevHour % 24) + 24) % 24;
          const isNightClock = curHr >= 21 || curHr < 6;
          const rate = isNightClock ? 9 / 300 : 15 / 900;
          const nextHour = ((curHr + dt * rate) % 24 + 24) % 24;
          this.state.gameHourFloat = nextHour;

          // Entering night (21:00) resets sleep tracker
          if (curHr < 21 && nextHour >= 21) {
            this.state.sleptLastNight = false;
            this.showBanner('Night has fallen (9:00 PM · 5m night) — Sleep in a Bed to skip in 30s!');
          }
          // Dawn (06:00) brings back full golden daylight cleanly every single time
          if (curHr < 6 && nextHour >= 6) {
            this.rig.inBossCave = Boolean(this.activeBossCave) || this.inGrotto;
            if (!this.state.sleptLastNight) {
              this.state.isTired = true;
              this.player.isTired = true;
              soundFX.playCaptureFail();
              this.showBanner('Dawn breaks (6:00 AM)! You stayed awake all night — Sleep in a Bed to recover.');
            } else {
              this.showBanner('Good Morning! The sun has risen over Green Haven.');
            }
            this.emitHudSnapshot();
          }
        }
      }
      if (this.watchRaiseTimer > 0) {
        this.watchRaiseTimer -= dt;
        if (this.watchRaiseTimer <= 0) {
          this.watchRaiseTimer = 0;
          this.player.checkingWatch = false;
        }
      }
      if (this.attackCooldown > 0) this.attackCooldown -= dt;
      if (this.comboResetTimer > 0) {
        this.comboResetTimer -= dt;
        if (this.comboResetTimer <= 0) this.comboStep = 1;
      }
      if (this.isHoldingLmb) {
        this.lmbHoldTimer += dt;
        this.player.chargeRatio = THREE.MathUtils.clamp((this.lmbHoldTimer - 0.12) / 0.35, 0, 1);
      }

      if (this.bannerTimer > 0) {
        this.bannerTimer -= dt;
        if (this.bannerTimer <= 0) this.statusBanner = null;
      }
      if (this.missionBanner) {
        this.missionBanner.ttl -= dt;
        if (this.missionBanner.ttl <= 0) this.missionBanner = null;
      }
      for (let i = this.recentLoot.length - 1; i >= 0; i--) {
        this.recentLoot[i].ttl -= dt;
        if (this.recentLoot[i].ttl <= 0) this.recentLoot.splice(i, 1);
      }

      // Movement input honoring rebindable SettingsManager codes + guaranteed WASD / Arrow / Numpad fallbacks
      let fwd = 0;
      let strafe = 0;
      for (const code of this.keys) {
        if (
          SettingsManager.isActionCode('moveForward', code) ||
          code === 'KeyW' ||
          code === 'ArrowUp' ||
          code === 'Numpad8'
        ) {
          fwd += 1;
        }
        if (
          SettingsManager.isActionCode('moveBackward', code) ||
          code === 'KeyS' ||
          code === 'ArrowDown' ||
          code === 'Numpad2'
        ) {
          fwd -= 1;
        }
        if (
          SettingsManager.isActionCode('moveRight', code) ||
          code === 'KeyD' ||
          code === 'ArrowRight' ||
          code === 'Numpad6'
        ) {
          strafe += 1;
        }
        if (
          SettingsManager.isActionCode('moveLeft', code) ||
          code === 'KeyA' ||
          code === 'ArrowLeft' ||
          code === 'Numpad4'
        ) {
          strafe -= 1;
        }
      }
      fwd = THREE.MathUtils.clamp(fwd + this.touchMoveY, -1, 1);
      strafe = THREE.MathUtils.clamp(strafe + this.touchMoveX, -1, 1);

      let sprint = false;
      for (const code of this.keys) {
        if (SettingsManager.isActionCode('sprint', code)) sprint = true;
      }

      let jumpHeld = false;
      for (const code of this.keys) {
        if (SettingsManager.isActionCode('jumpGlide', code)) jumpHeld = true;
      }
      const descendPressed = this.keys.has('ControlLeft') || this.keys.has('ControlRight');

      const equippedSphereCount = this.state.inventory[getSphereInvKey(this.equippedSphere)] || 0;
      this.player.setHeldSphereState(
        this.equippedSphere,
        equippedSphereCount > 0,
        this.isHoldingSphereAim
      );

      if (this.pendingTravelTarget) {
        this.pendingTravelTimer -= dt;
        if (!this.pendingTravelWarped && this.pendingTravelTimer <= 0.42) {
          this.pendingTravelWarped = true;
          this.executeTravelWarp(this.pendingTravelTarget);
        }
        if (this.pendingTravelTimer <= 0) {
          this.pendingTravelTarget = null;
          this.pendingTravelWarped = false;
          this.emitHudSnapshot();
        }
      }

      const dynamicEntities = this.palAI.getDynamicEntityColliders(this.player.position);
      // Make all merchants, shopkeepers & villagers physically solid so player cannot walk through them
      for (let gi = 0; gi < this.world.guideNpcs.length; gi++) {
        const npc = this.world.guideNpcs[gi];
        if (Math.hypot(npc.x - this.player.position.x, npc.z - this.player.position.z) < 28) {
          dynamicEntities.push({
            id: `npc_${npc.id}`,
            x: npc.x,
            y: npc.y,
            z: npc.z,
            radius: 0.68,
          });
        }
      }

      if (this.introActive) {
        this.introTimer += dt;
        const introDuration = 3.5;
        const p = Math.min(1, this.introTimer / introDuration);
        const ease = 1 - Math.pow(1 - p, 3);

        this.player.update(
          dt,
          this.elapsed,
          {
            forward: 0,
            strafe: 0,
            sprint: false,
            jumpPressed: false,
            jumpHeld: false,
            descendPressed: false,
            dodgePressed: false,
          },
          this.stamina,
          this.world,
          this.baseBuilder,
          this.physics,
          dynamicEntities,
          this.rig.camera,
          true
        );

        // Swoop smoothly from high sky view down behind the player's shoulder
        const sinY = Math.sin(this.player.cameraYaw);
        const cosY = Math.cos(this.player.cameraYaw);
        const cosP = Math.cos(this.player.cameraPitch);
        const sinP = Math.sin(this.player.cameraPitch);
        const camDist = 6.0;
        _introCamEnd.set(
          this.player.position.x + sinY * cosP * camDist + cosY * 0.4,
          this.player.position.y + 1.55 + sinP * camDist * 0.72,
          this.player.position.z + cosY * cosP * camDist - sinY * 0.4
        );
        _introLookEnd.set(
          this.player.position.x - sinY * 2.5,
          this.player.position.y + 1.45,
          this.player.position.z - cosY * 2.5
        );
        _introCamStart.set(
          this.player.position.x + 14,
          this.player.position.y + 78,
          this.player.position.z + 44
        );
        _introLookStart.set(
          this.player.position.x - 4,
          this.player.position.y + 1.5,
          this.player.position.z - 22
        );

        _introCamCur.lerpVectors(_introCamStart, _introCamEnd, ease);
        _introLookCur.lerpVectors(_introLookStart, _introLookEnd, ease);
        const camGround = this.world.getGroundHeight(_introCamCur.x, _introCamCur.z);
        if (_introCamCur.y < camGround + 1.6) {
          _introCamCur.y = camGround + 1.6;
        }
        this.rig.camera.position.copy(_introCamCur);
        this.rig.camera.lookAt(_introLookCur);

        this.jumpQueued = false;
        this.dodgeQueued = false;
        if (p >= 1) {
          this.introActive = false;
          this.palAI.clearIntroCutscenePals();
          this.player.snapCamera(this.rig.camera, this.world, this.baseBuilder, this.physics);
          this.showBanner(
            this.state.hasMap
              ? 'Sakurajima — Press [M] to unroll your Map'
              : 'Welcome to Sakurajima! Pick up the Rolled Map near the starting beach.'
          );
          this.emitHudSnapshot();
        }
      } else {
        const bossSummoning = Boolean(
          this.bossCinematic && this.bossCinematic.timer < this.bossCinematic.launchEnd
        );
        const lockMove = Boolean(
          this.pendingTravelTarget || this.sleepingInBed || this.fusionScene || bossSummoning
        );
        const moveRes = this.player.update(
          dt,
          this.elapsed,
          {
            forward: lockMove ? 0 : THREE.MathUtils.clamp(fwd, -1, 1),
            strafe: lockMove ? 0 : THREE.MathUtils.clamp(strafe, -1, 1),
            sprint: lockMove ? false : sprint,
            jumpPressed: lockMove ? false : this.jumpQueued,
            jumpHeld: lockMove ? false : jumpHeld,
            descendPressed: lockMove ? false : descendPressed,
            dodgePressed: lockMove ? false : this.dodgeQueued,
          },
          this.stamina,
          this.world,
          this.baseBuilder,
          this.physics,
          dynamicEntities,
          this.rig.camera,
          false
        );
        this.jumpQueued = false;
        this.dodgeQueued = false;
        if (!this.activeBossCave) {
          this.recordExplorationAround(this.player.position.x, this.player.position.z);
        }

        if (this.mountedPalUid) {
          let slamProgress: number | undefined;
          if (this.mountedSlamTimer > 0) {
            this.mountedSlamTimer = Math.max(0, this.mountedSlamTimer - dt);
            slamProgress = THREE.MathUtils.clamp(1 - this.mountedSlamTimer / 0.85, 0, 1);
            if (!this.mountedSlamImpactDone && slamProgress >= 0.64) {
              this.mountedSlamImpactDone = true;
              const mountPal = this.state.pals.find((p) => p.uid === this.mountedPalUid);
              const slamCenter = this.player.position.clone().add(
                new THREE.Vector3(Math.sin(this.player.yaw) * 2.4, 0, Math.cos(this.player.yaw) * 2.4)
              );
              this.palAI.executeEarthquakeSlam(
                slamCenter,
                mountPal?.level ?? this.state.playerLevel,
                mountPal?.attack ?? 120,
                3,
                16.0
              );
              this.cameraShakeTimer = 0.45;
            }
          }
          const horizSpd = Math.hypot(this.player.velocity.x, this.player.velocity.z);
          const isAirborneMount = this.player.mountedMode === 'flying' && !this.player.onGround;
          this.palAI.setCompanionMountState(
            true,
            this.player.position,
            this.player.yaw,
            this.elapsed,
            horizSpd,
            this.mountedPalUid,
            slamProgress,
            isAirborneMount
              ? {
                  isFlying: true,
                  bankAngle: this.player.mountBankAngle,
                  climbPitch: this.player.mountClimbPitch,
                }
              : undefined
          );
          if (isAirborneMount && horizSpd > 14 && Math.random() < 0.22) {
            this.palAI.spawnBurst(this.player.position, '#e0f2fe', 1);
          }
          const seatY = this.palAI.getMountedSeatHeight(this.mountedPalUid);
          if (seatY !== null) {
            const mountR = this.palAI.getMountedCollisionRadius(this.mountedPalUid);
            const bounds = this.palAI.getMountedVisualBounds(this.mountedPalUid);
            this.player.setMountSeat(seatY, mountR);
            this.player.setMountBounds(bounds.height, bounds.radius);
          }
        } else {
          this.mountedSlamTimer = 0;
          this.mountedSlamImpactDone = false;
        }

        if (this.cameraShakeTimer > 0) {
          this.cameraShakeTimer = Math.max(0, this.cameraShakeTimer - dt);
          const amp = (this.cameraShakeTimer / 0.45) * 0.42;
          this.rig.camera.position.x += (Math.random() - 0.5) * amp;
          this.rig.camera.position.y += (Math.random() - 0.5) * amp * 0.8;
        }

        // Live 3D Cinematic Pal Fusion Cutscene — 6 distinct style choreographies!
        if (this.fusionScene) {
          const fs = this.fusionScene;
          fs.timer += dt;
          const t = fs.timer;
          const choreo = fs.choreo;
          const orbSpeed = fs.orbitSpeed;
          const orbAngleBase = t * orbSpeed;
          const bMat = fs.beamPillar.material as THREE.MeshBasicMaterial;
          const mergeY = choreo === 'sky_slam' ? 8.2 : choreo === 'eclipse_merge' ? 4.8 : 6.4;

          if (t < 1.5) {
            // Phase 1: Unique opening stance & camera framing
            const p = t / 1.5;
            const sep = (choreo === 'sky_slam' ? 3.8 : 2.9) - p * (choreo === 'lightning_clash' ? 1.1 : 0.45);
            fs.parentARig.root.position.set(-sep, choreo === 'eclipse_merge' ? p * 1.2 : 0, 0);
            fs.parentBRig.root.position.set(sep, choreo === 'eclipse_merge' ? p * 1.2 : 0, 0);
            animatePalRig(fs.parentARig, choreo === 'lightning_clash' ? 2 : 0, false, false, t * 2.5);
            animatePalRig(fs.parentBRig, choreo === 'lightning_clash' ? 2 : 0, false, false, t * 2.5 + 1.1);
            fs.ringMesh.scale.setScalar(0.85 + p * (choreo === 'sky_slam' ? 0.95 : 0.45));
            fs.haloMesh.rotation.set(fs.ringTiltX + p * 0.6, t * 1.8, fs.ringTiltZ);
            fs.haloMesh.position.y = 0.6 + p * 1.4;
            bMat.opacity = choreo === 'prism_bloom' ? p * 0.25 : 0;
            fs.orbs.forEach((orb, idx) => {
              const frac = idx / fs.orbs.length;
              const a = orbAngleBase + frac * Math.PI * 2;
              const r = choreo === 'prism_bloom' ? 2.2 + p * 2.4 : 3.6 - p * 0.5;
              orb.position.set(Math.cos(a) * r, 0.5 + (idx % 5) * 0.42, Math.sin(a) * r);
              orb.rotation.set(t * 2 + idx, t * 1.5, 0);
            });
            const camAng =
              choreo === 'eclipse_merge'
                ? -Math.PI * 0.4 + p * Math.PI * 0.55
                : choreo === 'sky_slam'
                ? p * Math.PI * 0.35
                : p * Math.PI * 0.75;
            const fusionSizeScale = Math.max(
              1,
              (fs.parentARig?.baseScale ?? 1) * 0.65,
              (fs.parentBRig?.baseScale ?? 1) * 0.65
            );
            const zoomR = (choreo === 'sky_slam' ? 12.6 - p * 2.0 : 11.2 - p * 2.2) * fusionSizeScale;
            this.rig.camera.position.set(
              fs.center.x + Math.sin(camAng) * zoomR,
              fs.center.y + (choreo === 'sky_slam' ? 2.8 : 4.2) * fusionSizeScale + Math.sin(p * Math.PI) * 1.6,
              fs.center.z + Math.cos(camAng) * zoomR
            );
            this.rig.camera.lookAt(fs.center.x, fs.center.y + 1.5 * fusionSizeScale, fs.center.z);
          } else if (t < 4.0) {
            // Phase 2: Unique choreography per fusion style!
            const p = (t - 1.5) / 2.5;
            const lift = THREE.MathUtils.smoothstep(p, 0, 1) * mergeY;

            if (choreo === 'eclipse_merge') {
              // Slow planetary orbit with two opposing arcs pulling into a dark/glowing center eclipse
              const sep = (1 - Math.pow(p, 1.8)) * 4.2;
              const spin = p * Math.PI * 2.2;
              fs.parentARig.root.position.set(Math.cos(spin) * sep, 2.2 + Math.sin(p * Math.PI) * 2.6, Math.sin(spin) * 1.2);
              fs.parentBRig.root.position.set(-Math.cos(spin) * sep, 2.2 + Math.sin(p * Math.PI) * 2.6, -Math.sin(spin) * 1.2);
              fs.haloMesh.position.y = 4.6;
              fs.haloMesh.rotation.set(Math.PI * 0.1 + p * 0.4, t * 2.2, p * Math.PI);
              fs.haloMesh.scale.setScalar(1.8 - p * 0.85);
              bMat.opacity = p * 0.42;
              fs.orbs.forEach((orb, idx) => {
                const a = (idx / fs.orbs.length) * Math.PI * 2 + t * 1.6;
                const r = 4.6 * (1 - p * 0.52);
                orb.position.set(Math.cos(a) * r, 4.6 + Math.sin(a * 2 + t * 2) * 0.9, Math.sin(a) * r * 0.45);
                orb.rotation.set(t * 2, t * 3, idx);
              });
              const camAng = 0.15 + p * 0.45;
              this.rig.camera.position.set(
                fs.center.x + Math.sin(camAng) * (10.5 - p * 2.8),
                fs.center.y + 3.2 + p * 1.8,
                fs.center.z + Math.cos(camAng) * (10.5 - p * 2.8)
              );
              this.rig.camera.lookAt(fs.center.x, fs.center.y + 4.4, fs.center.z);
            } else if (choreo === 'spiral_vortex') {
              // Tornado funnel pulling both parents upward around a swirling vortex pillar
              const sep = (1 - p) * 3.8 + Math.sin(p * Math.PI * 5) * 0.35;
              const spin = p * p * 22;
              fs.parentARig.root.position.set(Math.cos(spin) * sep, lift, Math.sin(spin) * sep);
              fs.parentBRig.root.position.set(-Math.cos(spin) * sep, lift, -Math.sin(spin) * sep);
              fs.haloMesh.position.y = lift * 0.85 + 1.0;
              fs.haloMesh.rotation.set(Math.PI / 2, 0, t * 7.5);
              fs.haloMesh.scale.setScalar(1.5 - p * 0.55);
              bMat.opacity = 0.25 + p * 0.4;
              fs.orbs.forEach((orb, idx) => {
                const band = idx / fs.orbs.length;
                const a = t * 5.2 + band * Math.PI * 6;
                const r = (0.7 + band * 3.8) * (1 - p * 0.42);
                orb.position.set(Math.cos(a) * r, band * (mergeY + 1.5), Math.sin(a) * r);
                orb.rotation.set(t * 4, t * 4, idx);
              });
              const camAng = Math.PI * 0.75 + p * Math.PI * 2.6;
              this.rig.camera.position.set(
                fs.center.x + Math.sin(camAng) * (9.5 - p * 2.5),
                fs.center.y + 1.8 + lift * 0.6,
                fs.center.z + Math.cos(camAng) * (9.5 - p * 2.5)
              );
              this.rig.camera.lookAt(fs.center.x, fs.center.y + lift * 0.8 + 1.0, fs.center.z);
            } else if (choreo === 'sky_slam') {
              // Rocket high into the sky, pause at peak, then violently slam downward together!
              const slamPhase = p < 0.72 ? p / 0.72 : 1;
              const dropBack = p >= 0.72 ? (p - 0.72) / 0.28 : 0;
              const yPos = slamPhase * mergeY - dropBack * 2.2;
              const sep = (1 - dropBack) * (3.6 - slamPhase * 1.4);
              fs.parentARig.root.position.set(-sep, yPos, 0);
              fs.parentBRig.root.position.set(sep, yPos, 0);
              fs.haloMesh.position.y = Math.max(1.2, yPos);
              fs.haloMesh.scale.setScalar(1.0 + slamPhase * 1.15 - dropBack * 0.6);
              bMat.opacity = dropBack > 0 ? 0.55 : slamPhase * 0.25;
              fs.orbs.forEach((orb, idx) => {
                const a = (idx / fs.orbs.length) * Math.PI * 2 + t * 2.4;
                const r = 4.4 * (1 - dropBack * 0.8);
                orb.position.set(Math.cos(a) * r, yPos + Math.sin(t * 6 + idx) * 1.1, Math.sin(a) * r);
                orb.rotation.set(t * 5, t * 2, 0);
              });
              const camDist = 11.4 - dropBack * 3.2;
              this.rig.camera.position.set(
                fs.center.x + Math.sin(p * 1.6) * camDist,
                fs.center.y + 1.6 + yPos * 0.55,
                fs.center.z + Math.cos(p * 1.6) * camDist
              );
              this.rig.camera.lookAt(fs.center.x, fs.center.y + yPos, fs.center.z);
            } else if (choreo === 'prism_bloom') {
              // Geometric lotus/crystal burst floating in neat radial symmetry
              const sep = (1 - THREE.MathUtils.smoothstep(p, 0.35, 1)) * 3.2;
              const ang = p * Math.PI * 1.5;
              fs.parentARig.root.position.set(Math.cos(ang) * sep, lift * 0.9, Math.sin(ang) * sep);
              fs.parentBRig.root.position.set(-Math.cos(ang) * sep, lift * 0.9, -Math.sin(ang) * sep);
              fs.haloMesh.position.y = lift * 0.9;
              fs.haloMesh.rotation.set(t * 2.5, t * 3.5, fs.ringTiltZ);
              fs.haloMesh.scale.setScalar(1.1 + Math.sin(p * Math.PI) * 1.1);
              bMat.opacity = 0.25 + Math.sin(p * Math.PI) * 0.35;
              fs.orbs.forEach((orb, idx) => {
                const a = (idx / fs.orbs.length) * Math.PI * 2 + Math.sin(p * Math.PI) * 2.2;
                const r = 1.6 + Math.sin(p * Math.PI) * 3.6;
                orb.position.set(Math.cos(a) * r, lift * 0.9 + Math.cos(a * 3) * 1.2, Math.sin(a) * r);
                orb.rotation.set(t * 3, idx, t * 2);
              });
              this.rig.camera.position.set(
                fs.center.x + Math.sin(p * Math.PI * 1.8) * 9.8,
                fs.center.y + 4.8 + Math.sin(p * Math.PI) * 3.4,
                fs.center.z + Math.cos(p * Math.PI * 1.8) * 9.8
              );
              this.rig.camera.lookAt(fs.center.x, fs.center.y + lift * 0.9, fs.center.z);
            } else if (choreo === 'lightning_clash') {
              // Violent high-speed zig-zag charges slamming past each other repeatedly before final spark!
              const bounce = Math.sin(p * Math.PI * 7);
              const amp = (1 - p * 0.72) * 4.4;
              const yOsc = 1.6 + p * 4.6 + Math.abs(Math.cos(p * Math.PI * 5)) * 0.8;
              fs.parentARig.root.position.set(bounce * amp, yOsc, Math.cos(p * Math.PI * 7) * 1.1);
              fs.parentBRig.root.position.set(-bounce * amp, yOsc, -Math.cos(p * Math.PI * 7) * 1.1);
              fs.haloMesh.position.y = yOsc;
              fs.haloMesh.rotation.set(t * 7.5, t * 5.2, t * 3.3);
              fs.haloMesh.scale.setScalar(1.2 + Math.abs(bounce) * 0.7);
              bMat.opacity = Math.abs(bounce) < 0.25 ? 0.55 : 0.08;
              fs.orbs.forEach((orb, idx) => {
                const a = t * 7.8 + idx * 0.9;
                const r = 1.2 + (idx % 3) * 1.5;
                orb.position.set(
                  Math.cos(a) * r + (Math.random() - 0.5) * 0.18,
                  yOsc + Math.sin(a * 2) * 1.6,
                  Math.sin(a) * r
                );
                orb.rotation.set(t * 8, t * 6, 0);
              });
              const camShake = Math.abs(bounce) < 0.18 ? 0.35 : 0;
              this.rig.camera.position.set(
                fs.center.x + Math.sin(p * Math.PI * 1.2) * 9.0 + (Math.random() - 0.5) * camShake,
                fs.center.y + 3.0 + p * 2.5,
                fs.center.z + Math.cos(p * Math.PI * 1.2) * 9.0
              );
              this.rig.camera.lookAt(fs.center.x, fs.center.y + yOsc, fs.center.z);
            } else if (choreo === 'meteor_dive') {
              // Opposite diagonal rocket ascent into twin fiery comet arcs crashing together!
              const arc = p < 0.58 ? p / 0.58 : 1;
              const dive = p >= 0.58 ? (p - 0.58) / 0.42 : 0;
              const spread = (1 - dive * dive) * 5.2;
              const yPos = arc * (mergeY + 2.6) - dive * dive * 4.4;
              fs.parentARig.root.position.set(-spread, yPos, spread * 0.45);
              fs.parentBRig.root.position.set(spread, yPos, -spread * 0.45);
              fs.haloMesh.position.y = Math.max(1.2, yPos);
              fs.haloMesh.rotation.set(t * 4.2, t * 2.8, Math.PI * 0.25);
              fs.haloMesh.scale.setScalar(0.85 + arc * 1.1 - dive * 0.4);
              bMat.opacity = dive > 0.2 ? 0.6 : arc * 0.16;
              fs.orbs.forEach((orb, idx) => {
                const trail = (idx / fs.orbs.length) * 0.7;
                const sign = idx % 2 === 0 ? -1 : 1;
                orb.position.set(
                  sign * (spread + trail * 2.6),
                  yPos + trail * (dive > 0 ? 3.2 : -1.8),
                  sign * -0.45 * (spread + trail * 1.8)
                );
                orb.rotation.set(t * 6, idx, t * 4);
              });
              const camAng = -0.35 + p * 1.5;
              this.rig.camera.position.set(
                fs.center.x + Math.sin(camAng) * (12.8 - dive * 3.8),
                fs.center.y + 1.8 + yPos * 0.42,
                fs.center.z + Math.cos(camAng) * (12.8 - dive * 3.8)
              );
              this.rig.camera.lookAt(fs.center.x, fs.center.y + Math.max(2.0, yPos), fs.center.z);
            } else if (choreo === 'seraph_ascension') {
              // Graceful winged ascent straight upward while halos & starlight shards bloom outward!
              const rise = THREE.MathUtils.smoothstep(p, 0, 1) * (mergeY + 1.4);
              const sep = Math.max(0, 1 - p * 1.15) * 2.8;
              fs.parentARig.root.position.set(-sep, rise, Math.sin(p * Math.PI) * 0.8);
              fs.parentBRig.root.position.set(sep, rise, -Math.sin(p * Math.PI) * 0.8);
              fs.haloMesh.position.y = rise + 1.8;
              fs.haloMesh.rotation.set(Math.PI * 0.5, 0, t * 1.8);
              fs.haloMesh.scale.setScalar(1.2 + Math.sin(p * Math.PI) * 0.9);
              bMat.opacity = 0.25 + p * 0.45;
              fs.orbs.forEach((orb, idx) => {
                const layer = idx % 3;
                const a = t * (1.8 + layer * 0.7) + (idx / fs.orbs.length) * Math.PI * 2;
                const r = 1.8 + layer * 1.15 + Math.sin(p * Math.PI) * 0.8;
                orb.position.set(Math.cos(a) * r, rise - 1.2 + layer * 1.6, Math.sin(a) * r);
                orb.rotation.set(t * 2, t * 2, idx);
              });
              const camAng = p * Math.PI * 1.1;
              this.rig.camera.position.set(
                fs.center.x + Math.sin(camAng) * (10.4 - p * 1.8),
                fs.center.y + 1.4 + rise * 0.65,
                fs.center.z + Math.cos(camAng) * (10.4 - p * 1.8)
              );
              this.rig.camera.lookAt(fs.center.x, fs.center.y + rise + 0.4, fs.center.z);
            } else if (choreo === 'abyssal_maelstrom') {
              // Sinking whirlpool vortex that compresses deep before rocketing upward in a geyser burst!
              const sinkPhase = p < 0.6 ? p / 0.6 : 1;
              const erupt = p >= 0.6 ? (p - 0.6) / 0.4 : 0;
              const spin = p * p * 26;
              const sep = (1 - sinkPhase * 0.68) * 3.8 * (1 - erupt * 0.9);
              const yPos = Math.max(0.6, 3.8 - sinkPhase * 2.6 + erupt * (mergeY + 0.6));
              fs.parentARig.root.position.set(Math.cos(spin) * sep, yPos, Math.sin(spin) * sep);
              fs.parentBRig.root.position.set(-Math.cos(spin) * sep, yPos, -Math.sin(spin) * sep);
              fs.haloMesh.position.y = 0.8 + erupt * (mergeY - 1.0);
              fs.haloMesh.rotation.set(Math.PI * 0.5, 0, -t * 6.5);
              fs.haloMesh.scale.setScalar(1.8 - sinkPhase * 0.9 + erupt * 1.1);
              bMat.opacity = erupt > 0 ? 0.55 * erupt : 0.14;
              fs.orbs.forEach((orb, idx) => {
                const band = idx / fs.orbs.length;
                const a = -t * 4.6 + band * Math.PI * 8;
                const r = (0.8 + (1 - band) * 3.6) * (erupt > 0 ? 1 + erupt * 0.65 : 1 - sinkPhase * 0.25);
                orb.position.set(Math.cos(a) * r, 0.5 + band * (erupt > 0 ? mergeY + 2.2 : 3.2), Math.sin(a) * r);
                orb.rotation.set(t * 3, idx, t * 2);
              });
              const camAng = Math.PI * 0.5 + p * Math.PI * 1.9;
              this.rig.camera.position.set(
                fs.center.x + Math.sin(camAng) * (10.6 - erupt * 2.1),
                fs.center.y + 4.4 - sinkPhase * 1.6 + erupt * 2.8,
                fs.center.z + Math.cos(camAng) * (10.6 - erupt * 2.1)
              );
              this.rig.camera.lookAt(fs.center.x, fs.center.y + yPos, fs.center.z);
            } else if (choreo === 'chrono_mirror') {
              // Crisp stop-motion clockwork rings + mirror-image phasing right through each other!
              const phaseStep = Math.sin(p * Math.PI * 3);
              const sep = (1 - Math.pow(p, 1.4)) * 3.4 * Math.sign(phaseStep || 1) * (0.4 + Math.abs(phaseStep) * 0.6);
              const yPos = 1.6 + THREE.MathUtils.smoothstep(p, 0, 0.7) * (mergeY - 1.6);
              fs.parentARig.root.position.set(sep, yPos, 0);
              fs.parentBRig.root.position.set(-sep, yPos, 0);
              fs.haloMesh.position.y = yPos;
              // Crisp stepped clock-hand rotation
              const stepped = Math.floor(t * 6) * (Math.PI / 6);
              fs.haloMesh.rotation.set(Math.PI * 0.22, stepped, 0);
              fs.haloMesh.scale.setScalar(1.25 + Math.cos(p * Math.PI * 2) * 0.55);
              bMat.opacity = 0.22 + Math.abs(phaseStep) * 0.22;
              fs.orbs.forEach((orb, idx) => {
                const a = (idx / fs.orbs.length) * Math.PI * 2 + stepped * (idx % 2 === 0 ? 1 : -1);
                const r = idx % 2 === 0 ? 3.2 : 4.3;
                orb.position.set(Math.cos(a) * r, yPos + Math.sin(a) * 2.4, Math.sin(a) * r * 0.25);
                orb.rotation.set(stepped, stepped * 0.5, 0);
              });
              const camAng = p * Math.PI * 0.85 - Math.PI * 0.25;
              this.rig.camera.position.set(
                fs.center.x + Math.sin(camAng) * 9.8,
                fs.center.y + yPos + 0.6,
                fs.center.z + Math.cos(camAng) * 9.8
              );
              this.rig.camera.lookAt(fs.center.x, fs.center.y + yPos, fs.center.z);
            } else {
              // double_helix (classic ascending twin helix with glowing beam pillar)
              const sep = (1 - THREE.MathUtils.smoothstep(p, 0.22, 1)) * 2.9;
              const spin = p * p * 18;
              fs.parentARig.root.position.set(Math.cos(spin) * sep, lift, Math.sin(spin) * sep);
              fs.parentBRig.root.position.set(-Math.cos(spin) * sep, lift, -Math.sin(spin) * sep);
              fs.haloMesh.position.y = 1.8 + lift * 0.92;
              fs.haloMesh.rotation.set(t * 3.1, t * 6.2, fs.ringTiltZ);
              fs.haloMesh.scale.setScalar(0.9 + p * 0.85);
              bMat.opacity = p * 0.38;
              fs.orbs.forEach((orb, idx) => {
                const arm = idx % 2 === 0 ? 0 : Math.PI;
                const a = orbAngleBase * 2.5 + arm + (idx / fs.orbs.length) * Math.PI * 2;
                const r = (1 - p * 0.62) * 3.8;
                orb.position.set(Math.cos(a) * r, lift + Math.sin(t * 5.2 + idx * 1.1) * 1.8, Math.sin(a) * r);
                orb.rotation.set(t * 3, idx, 0);
              });
              const camAng = Math.PI * 0.75 + p * Math.PI * 2.4;
              const camDist = 9.2 - p * 2.4;
              const camHeight = p < 0.5 ? 2.8 + lift * 0.35 : 3.6 + lift * 0.78;
              this.rig.camera.position.set(
                fs.center.x + Math.sin(camAng) * camDist,
                fs.center.y + camHeight,
                fs.center.z + Math.cos(camAng) * camDist
              );
              this.rig.camera.lookAt(fs.center.x, fs.center.y + lift + 0.9, fs.center.z);
            }

            fs.parentARig.root.rotation.y += dt * 4.2;
            fs.parentBRig.root.rotation.y -= dt * 4.2;
            animatePalRig(fs.parentARig, 2, true, false, t * 4.5);
            animatePalRig(fs.parentBRig, 2, true, false, t * 4.5 + 0.7);
            fs.ringMesh.scale.setScalar(1.35 + Math.sin(t * 11) * 0.28);
          } else if (t < 4.7) {
            // Phase 3: Style-colored merge flash, shockwave & beam pillar ignition!
            const p = (t - 4.0) / 0.7;
            if (!fs.mergedSoundPlayed) {
              fs.mergedSoundPlayed = true;
              soundFX.playLevelUp();
              this.cameraShakeTimer = choreo === 'sky_slam' || choreo === 'lightning_clash' ? 0.6 : 0.45;
              fs.parentARig.root.visible = false;
              fs.parentBRig.root.visible = false;
              fs.resultRig.root.visible = true;
            }
            const burstY = choreo === 'sky_slam' ? 6.0 : choreo === 'eclipse_merge' ? 4.8 : mergeY;
            fs.resultRig.root.position.set(0, burstY, 0);
            fs.resultRig.root.rotation.y = t * 7.5;
            const fMat = fs.flashRing.material as THREE.MeshBasicMaterial;
            fMat.opacity = Math.max(0, 1 - p);
            fs.flashRing.position.y = burstY;
            fs.flashRing.scale.setScalar(1.2 + p * (choreo === 'sky_slam' || choreo === 'meteor_dive' ? 16.5 : 12.5));
            const s2Mat = fs.shockRing2.material as THREE.MeshBasicMaterial;
            s2Mat.opacity = Math.max(0, (1 - p) * 0.85);
            fs.shockRing2.position.y = burstY;
            fs.shockRing2.rotation.z = t * 5.5;
            fs.shockRing2.scale.setScalar(1.0 + p * 10.5);
            bMat.opacity = Math.max(0, (1 - p) * 0.85);
            fs.orbs.forEach((orb, idx) => {
              const a = (idx / fs.orbs.length) * Math.PI * 2;
              const r = p * 9.5;
              orb.position.set(Math.cos(a) * r, burstY + Math.sin(idx * 1.4) * p * 3.8, Math.sin(a) * r);
            });
            const punchAng = Math.PI * 3.15 + p * 0.35;
            const punchR = 6.8 + p * 2.2;
            this.rig.camera.position.set(
              fs.center.x + Math.sin(punchAng) * punchR,
              fs.center.y + burstY + 0.5 + Math.sin(p * Math.PI) * 1.1,
              fs.center.z + Math.cos(punchAng) * punchR
            );
            this.rig.camera.lookAt(fs.center.x, fs.center.y + burstY, fs.center.z);
          } else if (t < fs.duration) {
            // Phase 4: Single clean heroic low-angle reveal orbit as fused beast descends!
            const p = (t - 4.7) / (fs.duration - 4.7);
            const drop = THREE.MathUtils.smoothstep(p, 0, 0.72);
            const startY = choreo === 'sky_slam' ? 6.0 : choreo === 'eclipse_merge' ? 4.8 : mergeY;
            const ry = (1 - drop) * startY;
            fs.resultRig.root.position.set(0, ry, 0);
            fs.resultRig.root.rotation.y = (1 - drop) * 4.8 + p * 0.85;
            animatePalRig(fs.resultRig, 0, false, false, t * 2);
            fs.haloMesh.position.y = ry + 1.3;
            fs.haloMesh.rotation.set(fs.ringTiltX, t * 2.4, fs.ringTiltZ);
            fs.haloMesh.scale.setScalar(1.3 - p * 0.35);
            bMat.opacity = Math.max(0, (1 - p) * 0.28);
            fs.orbs.forEach((orb, idx) => {
              const a = t * 2.0 + (idx / fs.orbs.length) * Math.PI * 2;
              const r = 3.0 + Math.sin(t * 2.2 + idx) * 0.45;
              orb.position.set(Math.cos(a) * r, ry + 0.85 + (idx % 4) * 0.65, Math.sin(a) * r);
              orb.rotation.set(t * 2, idx, 0);
            });
            const revAng = Math.PI * 3.5 + p * Math.PI * 0.65;
            this.rig.camera.position.set(
              fs.center.x + Math.sin(revAng) * (8.4 - p * 1.1),
              fs.center.y + Math.max(2.1, ry + 1.25),
              fs.center.z + Math.cos(revAng) * (8.4 - p * 1.1)
            );
            this.rig.camera.lookAt(fs.center.x, fs.center.y + ry + 1.2, fs.center.z);
          } else {
            // Cutscene complete: restore control & announce new powers!
            const resultName = fs.resultName;
            const resultLevel = fs.resultLevel;
            const resultStars = fs.resultStars;
            const bonus = fs.levelBonus;
            const styleTitle = fs.styleTitle;
            this.clearFusionScene();
            this.player.snapCamera(this.rig.camera, this.world, this.baseBuilder, this.physics);
            const workers = this.state.pals.filter((p) => p.slot === 'base');
            this.palAI.syncBaseWorkers(workers, this.baseBuilder.getPalboxPos());
            if (this.activeSquadUids.length > 0) this.syncActiveSquadToAI();
            this.showBanner(
              `Fusion Complete! ${resultName} (${styleTitle}) · Lv.${resultLevel} (+${bonus} Lv · ${resultStars}★) with new skills & powers!`
            );
            this.persistState();
            this.emitHudSnapshot();
          }
        }

        // Silky-smooth shake-free 3-phase crane/glide camera for King Boss Ultimates
        if (this.bossCinematic) {
          this.updateBossCinematicVisuals(baseDt);
          const bc = this.bossCinematic;
          const ev = bc.event;
          const boss = this.palAI.getWorldPalByUid(ev.bossUid);
          const bossPos = boss ? boss.pos : ev.bossPos;
          const dirX = ev.targetPos.x - bossPos.x;
          const dirZ = ev.targetPos.z - bossPos.z;
          const dirLen = Math.max(0.01, Math.hypot(dirX, dirZ));
          const sideX = -dirZ / dirLen;
          const sideZ = dirX / dirLen;
          const smoothDamp = (k: number) => 1 - Math.exp(-k * baseDt);

          if (bc.timer < bc.chargeDuration) {
            // Phase 1: Silky low-to-high crane arc while boss collects power (zero shake)
            const p = THREE.MathUtils.clamp(bc.timer / Math.max(0.05, bc.chargeDuration), 0, 1);
            const ease = p * p * (3 - 2 * p); // smoothstep
            bc.groundChargeRing.position.set(bossPos.x, bossPos.y + 0.25, bossPos.z);
            bc.groundChargeRing.scale.setScalar(0.6 + ease * 1.65);
            bc.groundChargeRing.rotation.z += baseDt * 2.2;
            (bc.groundChargeRing.material as THREE.MeshBasicMaterial).opacity = 0.25 + ease * 0.55;
            bc.prevPowerPos.copy(bc.powerPos);

            const baseAng = Math.atan2(ev.targetPos.x - bossPos.x, ev.targetPos.z - bossPos.z);
            const orbitAng = baseAng + (ease - 0.5) * 1.05;
            const dist = 13.5 - ease * 3.6;
            this._bossCamGoal.set(
              bossPos.x + Math.sin(orbitAng) * dist,
              bossPos.y + 2.2 + ease * 3.4,
              bossPos.z + Math.cos(orbitAng) * dist
            );
            this._bossCamLook.copy(bc.powerPos).lerp(bossPos, 0.36);
            this._bossCamLook.y += 1.0;
            const groundY = this.world.getGroundHeight(this._bossCamGoal.x, this._bossCamGoal.z);
            if (this._bossCamGoal.y < groundY + 1.6) this._bossCamGoal.y = groundY + 1.6;
            this.rig.camera.position.lerp(this._bossCamGoal, smoothDamp(4.2));
            this._bossCamLookCur.lerp(this._bossCamLook, smoothDamp(5.5));
            this.rig.camera.lookAt(this._bossCamLookCur);
          } else if (bc.timer < bc.launchEnd) {
            // Phase 2: Fluid gliding follow shot alongside the blazing multi-layer power shot
            const lp = THREE.MathUtils.clamp(
              (bc.timer - bc.chargeDuration) / Math.max(0.05, bc.launchEnd - bc.chargeDuration),
              0,
              1
            );
            const easeL = lp * lp * (3 - 2 * lp);
            this._bossCamGoal.set(
              bc.powerPos.x - (dirX / dirLen) * (8.5 - easeL * 1.2) + sideX * (5.2 - easeL * 0.9),
              bc.powerPos.y + 3.0 + Math.sin(easeL * Math.PI) * 1.2,
              bc.powerPos.z - (dirZ / dirLen) * (8.5 - easeL * 1.2) + sideZ * (5.2 - easeL * 0.9)
            );
            const groundY = this.world.getGroundHeight(this._bossCamGoal.x, this._bossCamGoal.z);
            if (this._bossCamGoal.y < groundY + 1.8) this._bossCamGoal.y = groundY + 1.8;
            this._bossCamLook.copy(ev.targetPos).lerp(bc.powerPos, 0.5);
            this._bossCamLook.y += 1.2;
            this.rig.camera.position.lerp(this._bossCamGoal, smoothDamp(5.8));
            this._bossCamLookCur.lerp(this._bossCamLook, smoothDamp(6.8));
            this.rig.camera.lookAt(this._bossCamLookCur);
          } else {
            // Phase 3: Smooth wide pullback revealing concentric shockwave rings & dome (zero shake!)
            const ip = THREE.MathUtils.clamp(
              (bc.timer - bc.launchEnd) / Math.max(0.05, bc.totalDuration - bc.launchEnd),
              0,
              1
            );
            const easeI = 1 - Math.pow(1 - ip, 2.2);
            const pullDist = 12.2 + easeI * 8.0;
            this._bossCamGoal.set(
              ev.targetPos.x - (dirX / dirLen) * pullDist + sideX * 5.8,
              ev.targetPos.y + 5.6 + easeI * 4.2,
              ev.targetPos.z - (dirZ / dirLen) * pullDist + sideZ * 5.8
            );
            const groundY = this.world.getGroundHeight(this._bossCamGoal.x, this._bossCamGoal.z);
            if (this._bossCamGoal.y < groundY + 2.2) this._bossCamGoal.y = groundY + 2.2;
            this._bossCamLook.set(ev.targetPos.x, ev.targetPos.y + 2.0, ev.targetPos.z);
            this.rig.camera.position.lerp(this._bossCamGoal, smoothDamp(3.8));
            this._bossCamLookCur.lerp(this._bossCamLook, smoothDamp(4.8));
            this.rig.camera.lookAt(this._bossCamLookCur);
          }
          if (
            !Number.isFinite(this.rig.camera.position.x) ||
            !Number.isFinite(this.rig.camera.position.y) ||
            !Number.isFinite(this.rig.camera.position.z) ||
            !Number.isFinite(this._bossCamLookCur.x) ||
            !Number.isFinite(this._bossCamLookCur.y) ||
            !Number.isFinite(this._bossCamLookCur.z)
          ) {
            this.clearBossCinematic();
            this.player.snapCamera(this.rig.camera, this.world, this.baseBuilder, this.physics);
          }
        }

        const curBagW = computeBagWeight(this.state.inventory);
        const maxBagW = getMaxBagWeight(this.state.playerLevel);
        const overweightNow = curBagW >= maxBagW;
        this.player.isOverweight = overweightNow;
        if (overweightNow && !this.wasOverweight) {
          this.showBanner(
            `Bag Full (${curBagW}/${maxBagW})! Moving slowly & using extra stamina — store items or level up!`
          );
        }
        this.wasOverweight = overweightNow;

        const staminaRegenMult = this.state.playerHunger <= 0 ? 0.5 : overweightNow ? 0.6 : 1.0;
        this.stamina = THREE.MathUtils.clamp(
          this.stamina - moveRes.staminaDrain + moveRes.staminaRegen * staminaRegenMult,
          0,
          this.maxStamina
        );
      }

      // Satiety drain, i-frame & grace countdown, and Decoupled HP / Shield recovery
      this.outOfCombatTimer += dt;
      if (this.playerIFrameTimer > 0) this.playerIFrameTimer = Math.max(0, this.playerIFrameTimer - dt);
      if (this.calmGraceTimer > 0) this.calmGraceTimer = Math.max(0, this.calmGraceTimer - dt);
      const inCombat = this.outOfCombatTimer < 3.0;
      const isExerting =
        sprint || this.player.isSwimming || this.player.isGliding || Boolean(this.mountedPalUid);
      const hungerDrainRate = inCombat ? 0.3 : isExerting ? 0.15 : 0.05;
      this.state.playerHunger = Math.max(0, this.state.playerHunger - hungerDrainRate * dt);

      const palboxPos = this.baseBuilder.getPalboxPos();
      const nearBase = Boolean(
        palboxPos &&
          Math.hypot(this.player.position.x - palboxPos.x, this.player.position.z - palboxPos.z) <=
            BASE_TERRITORY_RADIUS
      );

      if (this.maxShield > 0 && this.outOfCombatTimer >= 4.0 && this.shield < this.maxShield) {
        this.shield = Math.min(this.maxShield, this.shield + dt * 12);
      }

      if (this.state.playerHunger <= 0) {
        this.playerHp = Math.max(1, this.playerHp - this.playerMaxHp * 0.005 * dt);
      } else if (this.outOfCombatTimer >= 4.0 && this.state.playerHunger > 50 && this.playerHp < this.playerMaxHp) {
        const regenPer10Sec = nearBase ? 0.05 : 0.02;
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + this.playerMaxHp * (regenPer10Sec / 10) * dt);
      }

      // Reclaim Death Beacon if player walks close
      if (this.state.deathBeacon) {
        const db = this.state.deathBeacon;
        if (Math.hypot(this.player.position.x - db.x, this.player.position.z - db.z) < 3.2) {
          for (const [k, v] of Object.entries(db.bag)) {
            this.state.inventory[k as keyof Inventory] += v || 0;
          }
          this.state.deathBeacon = null;
          this.syncDeathBeaconMesh();
          soundFX.playCaptureSuccess();
          this.showBanner(`Picked up ${db.droppedItemsCount} dropped items from your Bag!`);
          this.persistState();
        }
      }

      if (palboxPos && !this.completedFirstPalboxBanner) {
        this.completedFirstPalboxBanner = true;
        const workers = this.state.pals.filter((p) => p.slot === 'base');
        this.palAI.syncBaseWorkers(workers, palboxPos);
        this.palAI.evictForeignPalsFromBase(palboxPos, this.world);
        this.showMissionBanner(
          'completed',
          'Completed',
          'Home Camp Established',
          '[Tab] View Mission Info'
        );
      }

      // Nighttime Campfire Boss Raid Rule:
      // At night without a campfire/hearth built at camp, Alpha/Boss-level Pals attack 30% of nights!
      // Building/lighting a campfire at camp blocks these random nighttime boss attacks.
      const hasCampfireAtBase = palboxPos
        ? this.baseBuilder.hasExteriorLitCampfire(palboxPos) ||
          this.baseBuilder.structures.some(
            (s) =>
              (s.pieceId === 'campfire' || s.pieceId === 'hearth') &&
              this.baseBuilder.isStructureComplete(s) &&
              Math.hypot(s.x - palboxPos.x, s.z - palboxPos.z) <= 65
          )
        : false;
      const playerAtCamp = palboxPos
        ? Math.hypot(this.player.position.x - palboxPos.x, this.player.position.z - palboxPos.z) <=
          BASE_TERRITORY_RADIUS
        : false;

      if (!this.rig.isNight) {
        this.nightRaidRolledThisNight = false;
        this.nightRaidDelayTimer = 10;
        if (this.raidWarningTimer > 0) {
          this.raidWarningTimer = 0;
        }
      } else if (palboxPos && !this.raidActive) {
        if (hasCampfireAtBase) {
          if (this.raidWarningTimer > 0) {
            this.raidWarningTimer = 0;
            this.showBanner('Campfire lit — Alpha Bosses stay away tonight!');
          }
        } else if (this.raidWarningTimer > 0) {
          this.raidWarningTimer -= dt;
          if (this.raidWarningTimer <= 0) {
            this.raidWarningTimer = 0;
            this.raidTimer = 1350;
            this.raidDurationTimer = 110;
            this.palAI.spawnRaidSquad(palboxPos, this.world, this.state.playerLevel, true);
            this.raidActive = true;
            // Recall all party Pals so they stay sleeping — ONLY base Pals wake & fight the night raid!
            if (this.mountedPalUid) this.dismountCompanion(true);
            this.activeSquadUids = [];
            this.palAI.syncCompanions([], this.player.position);
            const workers = this.state.pals.filter((p) => p.slot === 'base');
            this.palAI.syncBaseWorkers(workers, palboxPos);
            soundFX.playCaptureFail();
            this.showBanner('BOSS NIGHT RAID! No Campfire lit — Base Pals wake to defend! Party Pals stay sleeping!');
          }
        } else if (!this.nightRaidRolledThisNight && playerAtCamp) {
          this.nightRaidDelayTimer -= dt;
          if (this.nightRaidDelayTimer <= 0) {
            this.nightRaidRolledThisNight = true;
            if (Math.random() < 0.3) {
              this.raidWarningTimer = 20;
              soundFX.playUiClick();
              this.showBanner('Warning: No Campfire at camp! Alpha Boss Pals approaching in 20s! Build a Campfire [Y/B]!');
            }
          }
        }
      }

      if (this.raidActive && palboxPos) {
        this.raidDurationTimer -= dt;
        if (this.raidDurationTimer <= 0) {
          this.palAI.triggerRaidersRetreat(palboxPos);
        }
      }

      const raidersLeft = this.palAI.hasActiveRaiders();
      if (this.raidActive && !raidersLeft) {
        this.raidActive = false;
        this.raidDurationTimer = 0;
        this.grantXp(75);
        this.showBanner('Camp Safe! Base Pals defeated the Alpha raiders (+75 XP)');
      } else {
        this.raidActive = raidersLeft;
      }

      // Interactive Workbench Crafting: ANY assigned (or auto-selected idle) Base Pal advances crafting scaled clearly by its level!
      if (this.activeCraftJob) {
        const benchPos = this.getNearestWorkbenchPos();
        let worker = this.craftBenchWorkerUid
          ? this.state.pals.find((p) => p.uid === this.craftBenchWorkerUid && p.hp > 0)
          : undefined;
        if (!worker) {
          worker = this.state.pals.find((p) => p.slot === 'base' && p.hp > 0);
          if (worker) this.craftBenchWorkerUid = worker.uid;
        }
        let craftRate = 0;
        if (worker && benchPos) {
          const hwLv = PAL_SPECIES[worker.speciesId]?.workSuitability.handiwork ?? 1;
          // Higher level Pals craft dramatically faster, low level Pals craft slower
          craftRate = Number((0.55 + worker.level * 0.16 + hwLv * 0.25).toFixed(2));
          this.activeCraftJob.assignedPalUid = worker.uid;
          this.palAI.setWorkbenchCraftState(worker.uid, benchPos);
        } else {
          this.activeCraftJob.assignedPalUid = null;
          this.palAI.setWorkbenchCraftState(null, null);
        }
        if (craftRate > 0) {
          this.activeCraftJob.remainingSec = Math.max(0, this.activeCraftJob.remainingSec - dt * craftRate);
        }
        const pct = Math.min(
          1,
          1 - this.activeCraftJob.remainingSec / Math.max(0.5, this.activeCraftJob.totalSec)
        );
        if (benchPos) {
          this.baseBuilder.setWorkbenchCraftHologram(benchPos.x, benchPos.z, pct, true);
        }
        if (this.activeCraftJob.remainingSec <= 0) {
          this.completeActiveCraftJob();
          this.baseBuilder.setWorkbenchCraftHologram(0, 0, 0, false);
        }
      } else {
        this.palAI.setWorkbenchCraftState(null, null);
        this.baseBuilder.setWorkbenchCraftHologram(0, 0, 0, false);
      }

      // Timed Campfire / Angheethi / Kitchen Stove Cooking — Fire Pal breathes flames & feeds all base Pals when done
      if (this.activeCookJob) {
        const fireHelper = this.getBestFireCookPal();
        const cookRate = fireHelper ? Number((0.8 + fireHelper.level * 0.28).toFixed(2)) : 0.65;
        this.activeCookJob.assignedPalUid = fireHelper ? fireHelper.uid : null;
        this.activeCookJob.firePalName = fireHelper ? fireHelper.nickname : null;
        this.activeCookJob.firePalLevel = fireHelper ? fireHelper.level : undefined;
        this.activeCookJob.cookRate = cookRate;
        this.palAI.setCookAssistPos(
          fireHelper && this.activeCookStationPos ? this.activeCookStationPos : null
        );
        this.activeCookJob.remainingSec = Math.max(0, this.activeCookJob.remainingSec - dt * cookRate);
        if (this.activeCookJob.remainingSec <= 0) {
          const finished = this.activeCookJob;
          const healKo = this.activeCookHealsKo;
          this.activeCookJob = null;
          this.activeCookStationPos = null;
          this.activeCookHealsKo = false;
          this.palAI.setCookAssistPos(null);

          // Automatically feed every base-working Pal so the whole camp gets fed!
          let fedCount = 0;
          for (const p of this.state.pals) {
            if (p.slot === 'base') {
              p.hunger = 100;
              if (p.hp > 0) {
                p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.25));
              }
              fedCount++;
            }
          }
          if (fedCount > 0) {
            this.palAI.syncBaseWorkers(
              this.state.pals.filter((p) => p.slot === 'base'),
              this.baseBuilder.getPalboxPos()
            );
          }

          this.state.inventory.cookedFood = (this.state.inventory.cookedFood || 0) + 2;
          soundFX.playHarvest();
          this.grantXp(15);
          this.pushLoot(`+2 ${finished.recipeLabel}`);
          if (healKo) {
            const koParty = this.state.pals.find((p) => p.slot === 'party' && p.hp <= 0);
            if (koParty) this.feedOrHealPal(koParty.uid);
          } else {
            this.showBanner(
              fedCount > 0
                ? `${finished.recipeLabel} cooked! Fed all ${fedCount} Base Pals (+2 Skewers kept)!`
                : `Finished cooking ${finished.recipeLabel} (+2 Skewers)!`
            );
          }
          this.persistState();
          this.emitHudSnapshot();
        }
      } else {
        this.palAI.setCookAssistPos(null);
      }

      this.proximityTimer += dt;
      if (this.proximityTimer >= 0.1) {
        this.proximityTimer = 0;
        this.updateProximityInteractions();
        this.cachedBaseBedsCount =
          this.baseBuilder.getStationsByKind('pal_shell_bed').length +
          this.baseBuilder.getStationsByKind('pal_bed').length;
        this.cachedHasBreedingFarm = this.baseBuilder.getStationsByKind('breeding_farm').length > 0;
        this.cachedNearWarmHeal = this.baseBuilder.structures.some(
          (st) =>
            (st.pieceId === 'campfire' ||
              st.pieceId === 'hearth' ||
              st.pieceId === 'wooden_bed' ||
              st.pieceId === 'luxury_bed' ||
              st.pieceId === 'pal_shell_bed' ||
              st.pieceId === 'sauna') &&
            Math.hypot(st.x - this.player.position.x, st.z - this.player.position.z) <= 10
        );
      }

      this.baseBuilder.update(this.elapsed);
      let hasIncubatingEggs = false;
      for (const _k in this.state.incubatingEggs) {
        hasIncubatingEggs = true;
        break;
      }
      if (hasIncubatingEggs) {
        for (const [structureId, inc] of Object.entries(this.state.incubatingEggs)) {
          const st = this.baseBuilder.structures.find(
            (s) => s.id === structureId && s.pieceId === 'egg_incubator'
          );
          if (!st) {
            const spec = EGG_SPECS[inc.eggKind];
            this.state.inventory[spec.invKey] = (this.state.inventory[spec.invKey] || 0) + 1;
            delete this.state.incubatingEggs[structureId];
            continue;
          }
          const comfort = this.computeIncubatorComfort(st.x, st.z);
          inc.speedMult = comfort.speedMult;
          inc.comfortLabel = comfort.comfortLabel;
          if (inc.remainingSec > 0) {
            const prevRem = inc.remainingSec;
            inc.remainingSec = Math.max(0, inc.remainingSec - dt * comfort.speedMult);
            if (prevRem > 0 && inc.remainingSec <= 0) {
              soundFX.playLevelUp();
              this.showBanner(`${EGG_SPECS[inc.eggKind].name} finished hatching! Press [F] at the Incubator!`);
            }
          }
        }
        this.baseBuilder.syncIncubatorsVisuals(this.state.incubatingEggs, this.elapsed);
      }

      // 3x Breeding Farm: 2 assigned seated Pals + Breeding Cake + In-Game Clock Hours Egg Production!
      if (this.cachedHasBreedingFarm) {
        const farms = this.baseBuilder.getStationsByKind('breeding_farm');
        const farm = farms[0];
        if (farm) {
          this.palAI.setBreedingAssignment(
            { x: farm.x, y: farm.y, z: farm.z },
            this.breedingPair.parentAUid,
            this.breedingPair.parentBUid
          );
          const pA = this.state.pals.find((p) => p.uid === this.breedingPair.parentAUid && p.hp > 0);
          const pB = this.state.pals.find((p) => p.uid === this.breedingPair.parentBUid && p.hp > 0);
          const curHr = this.state.gameHourFloat;
          if (this.lastBreedingClockHour < 0) this.lastBreedingClockHour = curHr;
          let dHr = curHr - this.lastBreedingClockHour;
          if (dHr < -12) dHr += 24; // wrapped midnight
          if (dHr < 0) dHr = 0;
          this.lastBreedingClockHour = curHr;

          if (pA && pB && this.breedingPair.cakeLoaded && !this.breedingPair.readyEggSpeciesId) {
            this.breedingPair.elapsedGameHours += dHr;
            if (this.breedingPair.elapsedGameHours >= this.breedingPair.requiredHours) {
              const powA = PAL_SPECIES[pA.speciesId].breedingPower ?? 600;
              const powB = PAL_SPECIES[pB.speciesId].breedingPower ?? 600;
              const result = computeBreedingChild(powA, powB);
              const matchedEntry = Object.values(PAL_SPECIES).find(
                (sp) => sp.name.toLowerCase() === result.offspringName.toLowerCase()
              );
              const offspringId: PalSpeciesId = matchedEntry ? matchedEntry.id : pA.speciesId;
              this.breedingPair.readyEggSpeciesId = offspringId;
              this.breedingPair.cakeLoaded = false;
              soundFX.playLevelUp();
              this.pushLoot(`🥚 Bred Egg Ready: ${PAL_SPECIES[offspringId].name}!`);
              this.showBanner(
                `${pA.nickname} & ${pB.nickname} laid a ${PAL_SPECIES[offspringId].name} Egg at your Breeding Farm! Claim it in Palbox [M] -> Breeding!`
              );
              this.emitHudSnapshot();
            }
          }
        }
      } else {
        this.palAI.setBreedingAssignment(null, null, null);
      }
      if (this.shockImmunitySec > 0) {
        this.shockImmunitySec = Math.max(0, this.shockImmunitySec - dt);
      }

      this.baseBuilder.updatePreview(
        this.buildMode,
        this.selectedBuildPiece,
        this.player.position,
        this.player.cameraYaw,
        this.world,
        this.state.inventory,
        this.state.unlockedTech,
        this.player.cameraPitch
      );
      this.baseBuilder.updateDemolishHighlight(
        (this.demolishMode || this.paintMode) && this.phase === 'playing',
        this.rig.camera,
        28,
        this.paintMode ? (this.buildDefaultColor ?? '#38bdf8') : null
      );

      // Grand Grotto state is derived from position (robust against saves/respawns); keeps it
      // pitch-dark, and walls the player inside the cavern bounds.
      {
        const G = GRAND_GROTTO;
        const pp = this.player.position;
        const insideHall =
          !this.activeBossCave &&
          Math.abs(pp.z - 48000) < 520 &&
          pp.x >= G.minX - 60 &&
          pp.x <= G.maxX + 60;
        if (insideHall) {
          pp.x = THREE.MathUtils.clamp(pp.x, G.minX + 2, G.maxX - 2);
          pp.z = THREE.MathUtils.clamp(pp.z, G.centerZ - G.halfWidth + 2, G.centerZ + G.halfWidth - 2);
          if (pp.y < G.floorY - 5) pp.y = G.floorY + 0.5;
        }
        if (insideHall !== this.inGrotto) {
          this.inGrotto = insideHall;
          if (!insideHall) this.palAI.clearGrottoResidents();
        }
      }
      // Guarantee daylight never stays stuck dark outside Boss Caves / the Grand Grotto
      this.rig.inBossCave = Boolean(this.activeBossCave) || this.inGrotto;

      // SNOW RING GATEKEEPER BARRIER: cannot step foot into the Snow Ring until Second-Last Guardians (Obsidian Cathedral) are defeated/captured!
      if (!this.activeBossCave && !this.inGrotto) {
        const snowUnlocked = isSnowRingUnlocked(this.state.defeatedBossCaves ?? []);
        const pp = this.player.position;
        if (this.snowBarrierWarnTimer > 0) this.snowBarrierWarnTimer -= dt;
        if (!snowUnlocked) {
          const metrics = getSnowRingMetrics(pp.x, pp.z);
          const gateLimit = Math.min(metrics.innerEdge, SNOW_RING_INNER_R) - 6;
          if (metrics.dist > gateLimit && metrics.dist < 3200) {
            const dx = pp.x - SNOW_RING_CENTER_X;
            const dz = pp.z - SNOW_RING_CENTER_Z;
            const len = Math.max(1, Math.hypot(dx, dz));
            pp.x = SNOW_RING_CENTER_X + (dx / len) * (gateLimit - 2);
            pp.z = SNOW_RING_CENTER_Z + (dz / len) * (gateLimit - 2);
            this.player.velocity.x *= -0.15;
            this.player.velocity.z *= -0.15;
            if (this.snowBarrierWarnTimer <= 0) {
              this.snowBarrierWarnTimer = 2.8;
              soundFX.playCaptureFail();
              this.showBanner('Snow Ring SEALED! Defeat the Second-Last Guardians at Obsidian Cathedral (0, -1620) first!');
            }
          }
        }

        // SNOW RING FREEZING SURVIVAL DAMAGE:
        // Player needs BOTH Cold Suit + Winter Boots (or nearby fire); Green Pals need Pal Cold Suit!
        if (isSnowRingZone(pp.x, pp.z)) {
          this.snowColdDmgTimer += dt;
          if (this.snowColdDmgTimer >= 2.2) {
            this.snowColdDmgTimer = 0;
            const nearFire = this.baseBuilder.structures.some(
              (st) =>
                (st.pieceId === 'campfire' || st.pieceId === 'hearth' || st.pieceId === 'furnace') &&
                Math.hypot(st.x - pp.x, st.z - pp.z) <= 10
            );
            const hasSuit = this.state.ownedGear.includes('cold_suit');
            const hasBoots = this.state.ownedGear.includes('winter_boots');
            const hasPalSuit = this.state.ownedGear.includes('pal_cold_suit');
            if (!nearFire && (!hasSuit || !hasBoots)) {
              const coldDmg = !hasSuit && !hasBoots ? 24 : 11;
              this.playerHp = Math.max(1, this.playerHp - coldDmg);
              this.palAI.addDamagePopup(pp, `-${coldDmg} COLD`, '#7dd3fc', 0.92);
              this.showBanner(
                !hasSuit && !hasBoots
                  ? 'FREEZING! Craft Cold Suit & Winter Boots at Workbench [X]!'
                  : !hasSuit
                  ? 'CHILLY! Craft a Cold Suit at Workbench [X]!'
                  : 'FROSTBITE! Craft Winter Boots at Workbench [X]!'
              );
            }
            if (!nearFire && !hasPalSuit) {
              for (const uid of this.activeSquadUids) {
                const pal = this.state.pals.find((p) => p.uid === uid && p.hp > 0);
                if (!pal) continue;
                const sp = PAL_SPECIES[pal.speciesId];
                const coldAdapted =
                  sp.element === 'Ice' ||
                  sp.secondaryElement === 'Ice' ||
                  sp.element === 'Water' ||
                  sp.secondaryElement === 'Water';
                if (!coldAdapted) {
                  const pDmg = Math.max(6, Math.round(pal.maxHp * 0.045));
                  pal.hp = Math.max(1, pal.hp - pDmg);
                  this.palAI.addDamagePopup(pp, `${pal.nickname} -${pDmg} COLD`, '#67e8f9', 0.85);
                }
              }
            }
          }
        } else {
          this.snowColdDmgTimer = 0;
        }
      }
      // Live Google-Maps-style GPS arrival celebration check
      if (this.gpsTarget) {
        const gpsDist = Math.hypot(
          this.gpsTarget.x - this.player.position.x,
          this.gpsTarget.z - this.player.position.z
        );
        if (gpsDist <= 28) {
          const arrivedName = this.gpsTarget.name;
          this.gpsTarget = null;
          soundFX.playLevelUp();
          this.showBanner(`Arrived at ${arrivedName}!`);
          this.emitHudSnapshot();
        }
      }
      const currentIsland = this.world.getIslandAt(this.player.position.x, this.player.position.z);
      this.rig.updateAtmosphere(
        this.player.position,
        currentIsland.biomeKind,
        this.elapsed,
        dt,
        this.state.gameHourFloat
      );

      if (this.computeNightAmbushRisk()) {
        this.nightAmbushTimer -= dt;
        if (this.nightAmbushTimer <= 0) {
          this.nightAmbushTimer = 45;
          if (Math.random() < 0.65) {
            const nightSpecies: PalSpeciesId[] = ['daedream', 'nox', 'cave_bat', 'demon_eye'];
            for (let k = 0; k < 2; k++) {
              const ang = Math.random() * Math.PI * 2;
              const dist = 18 + Math.random() * 6;
              const sx = this.player.position.x + Math.cos(ang) * dist;
              const sz = this.player.position.z + Math.sin(ang) * dist;
              const sy = this.world.getGroundHeight(sx, sz) + 0.4;
              const spId = nightSpecies[Math.floor(Math.random() * nightSpecies.length)];
              const ambusher = this.palAI.spawnWildPal(
                spId,
                Math.max(2, this.state.playerLevel + 1),
                sx,
                sy,
                sz,
                false
              );
              ambusher.aiState = 'aggro';
            }
            soundFX.playCaptureFail();
            this.showBanner('Darkness Ambush! Spark a Campfire [Y] or hold a Torch [T]!');
          }
        }
      } else {
        this.nightAmbushTimer = Math.min(this.nightAmbushTimer, 18);
      }
      this.syncOuterWorldIfNeeded(this.player.position.x, this.player.position.z);
      this.world.update(
        this.elapsed,
        dt,
        this.player.position,
        this.rig.skyUniforms.uSunDir.value,
        this.rig.skyUniforms.uHorizonColor.value,
        this.rig.sunLight.color
      );
      this.palAI.playerLevel = this.state.playerLevel;

      if (this.companionKoTimer > 0) {
        this.companionKoTimer -= dt;
        if (this.companionKoTimer <= 0) {
          const aliveIds = this.activeSquadUids.filter((uid) => {
            const pal = this.state.pals.find((p) => p.uid === uid);
            return Boolean(pal && pal.hp > 0);
          });
          if (aliveIds.length !== this.activeSquadUids.length) {
            this.activeSquadUids = aliveIds;
            this.syncActiveSquadToAI();
            this.emitHudSnapshot();
          }
        }
      }

      // Pet recovery: timed gradual heal countdown, 600s KO Pet Box revival timer & passive regen
      const baseBedsCount = this.cachedBaseBedsCount;
      const healSpeed = this.cachedNearWarmHeal ? 2.5 : 1.0;

      for (const p of this.state.pals) {
        if ((p.pendingHealHp ?? 0) > 0 && (p.healTimerSec ?? 0) > 0 && p.hp > 0) {
          const stepDt = Math.min(p.healTimerSec!, dt * healSpeed);
          const rate = p.pendingHealHp! / Math.max(0.05, p.healTimerSec!);
          const gained = Math.min(p.pendingHealHp!, rate * stepDt);
          p.hp = Math.min(p.maxHp, p.hp + gained);
          p.pendingHealHp = Math.max(0, p.pendingHealHp! - gained);
          p.healTimerSec = Math.max(0, p.healTimerSec! - stepDt);
          if (p.healTimerSec <= 0.02 || p.hp >= p.maxHp) {
            p.hp = Math.min(p.maxHp, Math.round(p.hp + (p.pendingHealHp ?? 0)));
            p.pendingHealHp = undefined;
            p.healTimerSec = undefined;
            p.healTotalSec = undefined;
          }
          if (this.activeSquadUids.includes(p.uid)) {
            this.palAI.syncCompanionStats(p);
          }
        }
        if (p.slot === 'box' && p.hp <= 0) {
          p.reviveTimerSec = Math.max(0, (p.reviveTimerSec ?? 600) - dt);
          if (p.reviveTimerSec <= 0) {
            p.hp = p.maxHp;
            p.hunger = 100;
            p.reviveTimerSec = undefined;
            soundFX.playLevelUp();
            this.showBanner(`${p.nickname} recovered in the Pet Box!`);
          }
          continue;
        }
        if (p.hp > 0 && p.hp < p.maxHp && (p.hunger ?? 100) > 50) {
          let pctPer10Sec = 0.01;
          if (p.slot === 'base' && !this.raidActive) {
            pctPer10Sec = this.rig.isNight && baseBedsCount > 0 ? 0.1 : 0.05;
          } else if (this.activeSquadUids.includes(p.uid) && this.outOfCombatTimer >= 4.0) {
            pctPer10Sec = 0.02;
          }
          p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (pctPer10Sec / 10) * dt);
        }
      }

      const aiOut = this.palAI.update(
        dt,
        this.elapsed,
        this.player.position,
        this.world,
        this.baseBuilder,
        this.physics,
        this.rig.isNight,
        this.rig.camera,
        this.state.inventory,
        {
          onPlayerDamaged: (dmg, attackerMeta) => {
            if (this.player.dodgeTimer > 0 || this.playerIFrameTimer > 0) return;
            this.outOfCombatTimer = 0;
            const defense = this.getPlayerDefense();
            let finalDmg = Math.max(10, Math.round(dmg * (100 / (100 + defense * 2.2))));
            if (attackerMeta?.pctMaxHpDamage) {
              const playerMax = Math.max(100, this.playerMaxHp);
              const bossLv = attackerMeta.level ?? 1;
              const playerLv = this.state.playerLevel;
              if (bossLv > playerLv) {
                // Boss is higher level than player — lethal ultimate power!
                finalDmg = Math.max(finalDmg, Math.round(playerMax * 1.05));
              } else if (bossLv === playerLv) {
                // Equal level — 80% max HP damage (non-lethal if above 1 HP)
                finalDmg = Math.round(playerMax * 0.8);
              } else {
                // Lower-level boss (e.g. Lv.18 vs Lv.32) — capped at 70% max HP, never one-shots!
                finalDmg = Math.round(playerMax * 0.7);
              }
              if (this.player.isGuarding) {
                finalDmg = Math.max(6, Math.round(finalDmg * 0.55));
                this.palAI.addDamagePopup(this.player.position, 'BLOCKED!', '#38bdf8', 0.95);
              }
              if (bossLv <= playerLv && this.playerHp > 1 && this.playerHp - finalDmg < 1) {
                finalDmg = this.playerHp - 1;
              }
            } else {
              if (!attackerMeta?.isAlpha && (attackerMeta?.level ?? 1) <= 10) {
                finalDmg = THREE.MathUtils.clamp(finalDmg, 45, 55);
              }
              if (this.player.isGuarding) {
                finalDmg = Math.max(6, Math.round(finalDmg * 0.3));
                this.palAI.addDamagePopup(this.player.position, 'BLOCKED!', '#38bdf8', 0.95);
              }
            }
            if (this.shield > 0) {
              const absorbed = Math.min(this.shield, finalDmg);
              this.shield -= absorbed;
              finalDmg -= absorbed;
            }
            this.playerIFrameTimer = 0.6;
            this.playerHp = Math.max(0, this.playerHp - finalDmg);
            if (finalDmg > 0) {
              const isBossHigher = (attackerMeta?.level ?? 1) > this.state.playerLevel;
              this.palAI.addDamagePopup(
                this.player.position,
                attackerMeta?.pctMaxHpDamage
                  ? isBossHigher
                    ? `-${finalDmg} LETHAL!`
                    : `-${finalDmg} ULTIMATE!`
                  : `-${finalDmg}`,
                attackerMeta?.pctMaxHpDamage ? (isBossHigher ? '#fb7185' : '#facc15') : '#fb7185',
                attackerMeta?.pctMaxHpDamage ? 1.32 : 1.08
              );
            }
            soundFX.playHit(false);
            if (this.playerHp <= 0) {
              this.triggerPlayerDeath();
            }
          },
          onPalDefeated: (pal) => this.onWildPalDefeated(pal),
          onPalCaptured: (pal) => this.onWildPalCaptured(pal),
          onWorkerGenerated: (item, amt) => {
            this.pushLoot(`Camp +${amt} ${item}`);
          },
          onCompanionHarvest: (item, amt) => {
            this.pushLoot(`Partner +${amt} ${item === 'aetherShard' ? 'Crystal Shard' : item}`);
          },
          onLootPickedUp: (kind, amt) => {
            this.pushLoot(`+${amt} ${kind === 'aetherShard' ? 'Crystal Shard' : kind}`);
          },
          onCompanionUpdated: (linkedUid, hp, hunger) => {
            const pal = this.state.pals.find((p) => p.uid === linkedUid);
            if (pal) {
              pal.hp = hp;
              pal.hunger = hunger;
            }
          },
          onCompanionKO: (linkedUid) => {
            const pal = this.state.pals.find((p) => p.uid === linkedUid);
            if (pal) {
              pal.hp = 0;
              this.dismountCompanion(true);
              this.companionKoTimer = 2.2;
              soundFX.playCaptureFail();
              this.showBanner(`${pal.nickname} fainted! Feed it Food [H] or click Revive to bring it back!`);
            }
          },
        },
        this.player.yaw,
        this.calmGraceTimer > 0,
        palboxPos,
        dynamicEntities
      );
      if (this.player.isFluffyShield && !this.palAI.fluffyShieldActive) {
        this.player.isFluffyShield = false;
      }

      this.floatingDamages = aiOut.floatingDamages;
      this.captureWobbles = aiOut.captureWobbles;

      this.saveTimer += dt;
      if (this.saveTimer >= 35) {
        this.saveTimer = 0;
        this.scheduleAsyncSave();
      }
    }
    } catch (err) {
      console.warn('[Loop] Recovered from simulation tick error:', err);
      if (this.bossCinematic) this.clearBossCinematic();
    }

    if (this.phase !== 'title' && !this.rig.isContextLost) {
      if (
        !Number.isFinite(this.rig.camera.position.x) ||
        !Number.isFinite(this.rig.camera.position.y) ||
        !Number.isFinite(this.rig.camera.position.z)
      ) {
        if (this.bossCinematic) this.clearBossCinematic();
        this.player.snapCamera(this.rig.camera, this.world, this.baseBuilder, this.physics);
      }
      try {
        this.rig.tickShadowThrottle();
        this.rig.renderer.render(this.rig.scene, this.rig.camera);
      } catch (err) {
        console.warn('[Render] Recovered from frame render error:', err);
        if (this.bossCinematic) this.clearBossCinematic();
      }
    }

    // Rotating auto-hiding gameplay hint cycle: visible 6.5s, hidden 16.5s (23s total cycle)
    if (this.phase === 'playing' && !this.introActive) {
      this.tipCycleTimer += dt;
      if (this.tipCycleTimer >= 23.0) {
        this.tipCycleTimer = 0;
        this.tipCycleIdx++;
      }
    }

    this.hudEmitTimer += baseDt;
    const hudInterval = this.fusionScene || this.bossCinematic
      ? 0.055
      : this.captureWobbles.length > 0
      ? 0.06
      : this.buildMode || this.demolishMode
      ? 0.08
      : 0.34;
    if (this.hudEmitTimer >= hudInterval && this.phase === 'playing') {
      this.hudEmitTimer = 0;
      this.emitHudSnapshot();
    }

    if (this.rig.isSoftwareGl) {
      this.rig.scheduleSoftwareFrame(this.loop, (id) => {
        this.frameId = id;
      });
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private updateProximityInteractions() {
    this.nearbyStation = null;
    this.nearbyShrineId = null;
    this.nearbyDoorId = null;
    this.nearbyChestId = null;
    this.nearbyEggId = null;
    this.nearbyIncubatorId = null;
    this.nearbyJailCampId = null;
    this.nearbyBossCave = null;
    this.nearbyPickupId = null;
    this.nearbyPickupLabel = null;
    this.nearbyPickupKind = null;
    this.nearbyGuideId = null;
    this.interactionPrompt = null;
    this.nearbyRidePalName = null;

    if (this.activeGuide) {
      const gNpc = this.world.guideNpcs.find((n) => n.id === this.activeGuide!.id);
      if (
        !gNpc ||
        Math.hypot(this.player.position.x - gNpc.x, this.player.position.z - gNpc.z) > 6.5
      ) {
        this.activeGuide = null;
      }
    }

    if (this.mountedPalUid) {
      return;
    }

    if (this.inGrotto && !this.activeBossCave) {
      const G = GRAND_GROTTO;
      if (Math.hypot(this.player.position.x - (G.minX + 8), this.player.position.z - G.centerZ) < 7) {
        this.nearbyStation = 'grotto_exit';
        this.interactionPrompt = '[F] Leave the Grand Grotto (back to surface)';
        return;
      }
    } else if (!this.activeBossCave) {
      const G = GRAND_GROTTO;
      if (Math.hypot(this.player.position.x - G.entranceX, this.player.position.z - G.entranceZ) < 6.5) {
        this.nearbyStation = 'grotto_enter';
        this.interactionPrompt = `[F] Enter the ${G.name} (1 mile long · bring a Torch!)`;
        return;
      }
    }

    if (this.activeBossCave) {
      const portal = this.world.bossCavePortals.find((b) => b.cfg.id === this.activeBossCave!.id);
      if (portal) {
        const dExit = Math.hypot(this.player.position.x - portal.exitX, this.player.position.z - portal.exitZ);
        if (dExit < 4.8) {
          this.nearbyStation = 'boss_cave_exit';
          this.interactionPrompt = '[F] Exit Boss Cave to Overworld';
          return;
        }
      }
    } else {
      let nearAnyCave = false;
      for (const p of this.world.bossCavePortals) {
        const d = Math.hypot(this.player.position.x - p.x, this.player.position.z - p.z);
        if (p.cfg.id === 'cave_final_citadel' && d < 135) {
          this.palAI.spawnFinalCitadelGuards(p.cfg.overworldX, p.y, p.cfg.overworldZ - 16);
        }
      const promptRad = p.cfg.id === 'cave_cathedral' || p.cfg.id === 'cave_final_citadel' ? 10.5 : 5.0;
      const resetRad = p.cfg.id === 'cave_cathedral' || p.cfg.id === 'cave_final_citadel' ? 14.5 : 7.5;
        if (d < resetRad) nearAnyCave = true;
        if (d < promptRad) {
          this.nearbyStation = 'boss_cave';
          this.nearbyBossCave = p.cfg;
          this.interactionPrompt = p.cfg.secondaryBossName
            ? `[F] Enter Obsidian Cathedral (Lv.${p.cfg.secondaryLevel} & Lv.${p.cfg.level})`
            : `[F] Boss Area: ${p.cfg.bossName} (Lv.${p.cfg.level})`;
          if (this.dismissedCaveId !== p.cfg.id && !this.pendingBossCavePrompt) {
            this.pendingBossCavePrompt = p.cfg;
            this.resetTransientInputs();
            if (document.pointerLockElement) document.exitPointerLock?.();
          }
          return;
        }
      }
      if (!nearAnyCave) {
        this.dismissedCaveId = null;
      }
    }

    for (const pk of this.world.worldPickups) {
      if (pk.collected) continue;
      const d = Math.hypot(this.player.position.x - pk.x, this.player.position.z - pk.z);
      if (d < 3.2) {
        this.nearbyPickupId = pk.id;
        this.nearbyPickupLabel = pk.label;
        this.nearbyPickupKind = pk.kind;
        this.interactionPrompt = `[F] Pick Up ${pk.label}`;
        return;
      }
    }

    for (const jail of this.world.strangerJails) {
      if (jail.opened) continue;
      const d = Math.hypot(this.player.position.x - jail.x, this.player.position.z - jail.z);
      if (d < 5.2) {
        this.nearbyStation = 'stranger_jail';
        this.nearbyJailCampId = jail.campId;
        const guardsLeft = this.palAI.getCampGuardsAlive(jail.campId);
        const friendMatch = this.getKidnappedFriendsMeta().find((f) => !f.rescued && f.campId === jail.campId);
        const championName = PAL_SPECIES[jail.rewardSpeciesId].name;
        this.interactionPrompt =
          guardsLeft > 0
            ? `${jail.name} · Defeat ${guardsLeft} Raiders first!`
            : friendMatch
            ? `[F] Free ${friendMatch.name} & ${championName}!`
            : `[F] Open Cage & Free ${championName}!`;
        return;
      }
    }

    for (const eg of this.world.worldEggs) {
      if (eg.collected) continue;
      const d = Math.hypot(this.player.position.x - eg.x, this.player.position.z - eg.z);
      if (d < 3.4) {
        this.nearbyStation = 'wild_egg';
        this.nearbyEggId = eg.id;
        this.interactionPrompt = `[F] Pick Up ${EGG_SPECS[eg.kind].name}`;
        return;
      }
    }

    for (const ch of this.world.worldChests) {
      if (ch.opened) continue;
      const d = Math.hypot(this.player.position.x - ch.x, this.player.position.z - ch.z);
      if (d < 3.5) {
        this.nearbyStation = 'world_chest';
        this.nearbyChestId = ch.id;
        this.interactionPrompt = '[F] Open Treasure Chest';
        return;
      }
    }

    for (const s of this.world.shrines) {
      const d = Math.hypot(this.player.position.x - s.x, this.player.position.z - s.z);
      if (d < 6.5) {
        if (!this.state.discoveredShrines.includes(s.id)) {
          this.activateShrine(s.id);
        } else {
          this.nearbyStation = 'shrine';
          this.nearbyShrineId = s.id;
          this.interactionPrompt = `${s.name} · [F] Fast-Travel Map`;
        }
        return;
      }
    }

    for (const npc of this.world.guideNpcs) {
      const d = Math.hypot(this.player.position.x - npc.x, this.player.position.z - npc.z);
      if (d < 3.6 && Math.abs(this.player.position.y - npc.y) < 3.0) {
        this.nearbyStation = 'guide_npc';
        this.nearbyGuideId = npc.id;
        this.interactionPrompt = `[F] Speak to ${npc.name} (${npc.role})`;
        return;
      }
    }

    for (const st of this.baseBuilder.structures) {
      if (!this.baseBuilder.isStructureComplete(st)) continue;
      const d = Math.hypot(this.player.position.x - st.x, this.player.position.z - st.z);
      if (d < 4.2) {
        if (st.pieceId === 'doorway' || st.pieceId === 'fence_gate') {
          this.nearbyStation = 'doorway';
          this.nearbyDoorId = st.id;
          const label = st.pieceId === 'fence_gate' ? 'Fence Gate' : 'Door';
          this.interactionPrompt = st.doorOpen ? `[F] Close ${label}` : `[F] Open ${label}`;
          return;
        }
        if (st.pieceId === 'workbench') {
          this.nearbyStation = 'workbench';
          this.interactionPrompt = '[F] Open Crafting Bench';
          return;
        }
        if (st.pieceId === 'chest') {
          this.nearbyStation = 'chest';
          this.nearbyChestId = st.id;
          this.interactionPrompt = '[F] Open Storage Chest (Store & Split Stacks)';
          return;
        }
        if (st.pieceId === 'palbox') {
          this.nearbyStation = 'palbox';
          this.interactionPrompt = '[F] Open Home Terminal & Fast-Travel';
          return;
        }
        if (st.pieceId === 'egg_incubator') {
          this.nearbyStation = 'egg_incubator';
          this.nearbyIncubatorId = st.id;
          const inc = this.state.incubatingEggs[st.id];
          if (inc && inc.remainingSec <= 0.05) {
            this.interactionPrompt = '[F] Hatch Creature!';
          } else if (inc) {
            const mins = Math.floor(inc.remainingSec / 60);
            const secs = Math.floor(inc.remainingSec % 60);
            this.interactionPrompt = `[F] Egg Incubator (${mins}:${String(secs).padStart(2, '0')})`;
          } else {
            this.interactionPrompt = '[F] Put Egg in Incubator (5:00)';
          }
          return;
        }
        if (st.pieceId === 'campfire') {
          this.nearbyStation = 'campfire';
          this.interactionPrompt = '[F] Cook Raw Food for Base Pals (Campfire)';
          return;
        }
        if (st.pieceId === 'hearth') {
          this.nearbyStation = 'hearth';
          this.interactionPrompt = '[F] Put Raw Food on Angheethi (Fire Pal cooks & feeds camp!)';
          return;
        }
        if (st.pieceId === 'kitchen_stove') {
          this.nearbyStation = 'kitchen_stove';
          this.interactionPrompt = '[F] Cook Pal Feast at Kitchen Stove';
          return;
        }
        if (st.pieceId === 'wooden_bed' || st.pieceId === 'luxury_bed') {
          this.nearbyStation = 'bed';
          const hr = this.state.gameHourFloat;
          this.interactionPrompt = this.sleepingInBed
            ? `Sleeping in Bed (${Math.ceil(this.bedSleepTimer)}s remaining)...`
            : hr >= 18 || hr < 5.95
            ? '[F] Lie Down & Sleep (Finish Night in 30s)'
            : '[F] Lie Down & Rest in Bed';
          return;
        }
        if (
          st.pieceId === 'drawer_chest' ||
          st.pieceId === 'nightstand' ||
          st.pieceId === 'wardrobe' ||
          st.pieceId === 'bookshelf'
        ) {
          this.nearbyStation = 'drawer';
          this.nearbyChestId = st.id;
          this.interactionPrompt = '[F] Open Storage (Store & Split Stacks)';
          return;
        }
        if (st.pieceId === 'sofa') {
          this.nearbyStation = 'sofa';
          this.interactionPrompt = '[F] Sit & Rest on Sofa (Restore Stamina)';
          return;
        }
        if (st.pieceId === 'breeding_farm') {
          this.nearbyStation = 'breeding_farm';
          this.interactionPrompt = '[F] Open Breeding Farm & Pet Box';
          return;
        }
      }
    }

    const nearestBp = this.baseBuilder.getNearestIncompleteBlueprint(this.player.position, 6.8);
    if (nearestBp) {
      const bpName = BUILD_PIECES.find((b) => b.id === nearestBp.pieceId)?.name ?? 'Block';
      this.interactionPrompt = `Blue Lines: Click [Left Click] or press [F] on ${bpName} to craft & finish (${nearestBp.buildProgress ?? 0}/${nearestBp.buildRequired ?? 4})`;
      return;
    }

    const comp = this.palAI.getCompanionInfo(this.player.position);
    if (comp) {
      const spec = PAL_SPECIES[comp.speciesId];
      if (spec.mountable && comp.pos.distanceTo(this.player.position) <= 4.2) {
        this.nearbyRidePalName = spec.name;
      }
    }
  }

  private buildCompassMarkers(): CompassMarker[] {
    const markers: CompassMarker[] = [];
    const camForwardYaw = this.player.cameraYaw;

    const addMarker = (id: string, label: string, x: number, z: number, kind: CompassMarker['kind']) => {
      const dx = x - this.player.position.x;
      const dz = z - this.player.position.z;
      const dist = Math.round(Math.hypot(dx, dz));
      const worldYaw = Math.atan2(-dx, -dz);
      let rel = ((worldYaw - camForwardYaw) * 180) / Math.PI;
      while (rel > 180) rel -= 360;
      while (rel < -180) rel += 360;
      markers.push({ id, label, bearingDeg: -rel, distance: dist, kind });
    };

    for (const s of this.world.shrines) {
      const dist = Math.hypot(s.x - this.player.position.x, s.z - this.player.position.z);
      const isOpen = this.state.discoveredShrines.includes(s.id);
      if (dist < 3200 || isOpen) {
        addMarker(s.id, s.name, s.x, s.z, isOpen ? 'shrine_open' : 'shrine_locked');
      }
    }
    for (const jail of this.world.strangerJails) {
      if (!jail.opened) {
        addMarker(jail.campId, jail.name, jail.x, jail.z, 'jail');
      }
    }
    const core = this.baseBuilder.getPalboxPos();
    if (core) {
      addMarker('palbox_home', 'Home Camp', core.x, core.z, 'base');
    }
    if (this.state.deathBeacon) {
      addMarker(
        'death_beacon',
        'Dropped Supplies',
        this.state.deathBeacon.x,
        this.state.deathBeacon.z,
        'death_bag'
      );
    }
    for (const wp of this.palAI.worldPals) {
      if (wp.isAlpha && !wp.isDead && wp.hp > 0) {
        const dist = Math.hypot(wp.pos.x - this.player.position.x, wp.pos.z - this.player.position.z);
        if (dist < 1800) {
          addMarker(wp.uid, `Alpha ${PAL_SPECIES[wp.speciesId].name}`, wp.pos.x, wp.pos.z, 'boss');
        }
      }
    }
    if (!this.activeBossCave) {
      for (const bc of BOSS_CAVES) {
        const dist = Math.hypot(bc.overworldX - this.player.position.x, bc.overworldZ - this.player.position.z);
        const maxDist = bc.id === 'cave_cathedral' ? 2200 : 420;
        if (dist < maxDist) {
          addMarker(
            bc.id,
            bc.id === 'cave_cathedral' ? 'Obsidian Cathedral' : `${bc.bossName} Cave`,
            bc.overworldX,
            bc.overworldZ,
            'boss'
          );
        }
      }
    }
    return markers;
  }

  private computePlayerTemp(biomeKind: BiomeKind): -1 | 0 | 1 {
    const nearFire = this.baseBuilder.structures.some(
      (st) =>
        (st.pieceId === 'campfire' || st.pieceId === 'hearth' || st.pieceId === 'furnace') &&
        Math.hypot(st.x - this.player.position.x, st.z - this.player.position.z) <= 8
    );
    const hasColdSuit = this.state.ownedGear.includes('cold_suit');
    const hasWinterBoots = this.state.ownedGear.includes('winter_boots');
    const hasWarmArmor =
      (hasColdSuit && hasWinterBoots) ||
      this.state.ownedGear.includes('pelt_armor') ||
      this.state.ownedGear.includes('metal_armor');
    if (biomeKind === 'frost' || isSnowRingZone(this.player.position.x, this.player.position.z) || (this.rig.isNight && biomeKind === 'zephyr')) {
      return nearFire || (hasColdSuit && hasWinterBoots) ? 0 : hasWarmArmor && !isSnowRingZone(this.player.position.x, this.player.position.z) ? 0 : -1;
    }
    if (biomeKind === 'cinder' || biomeKind === 'desert') {
      return 1;
    }
    return 0;
  }

  private emitHudSnapshot() {
    const island = this.world.getIslandAt(this.player.position.x, this.player.position.z);
    const palbox = this.baseBuilder.getPalboxPos();
    const nearBase = Boolean(
      palbox && Math.hypot(this.player.position.x - palbox.x, this.player.position.z - palbox.z) <= BASE_TERRITORY_RADIUS
    );
    const baseBedsCount =
      this.baseBuilder.getStationsByKind('pal_shell_bed').length +
      this.baseBuilder.getStationsByKind('pal_bed').length;
    const demolishCand =
      this.demolishMode && this.phase === 'playing'
        ? this.baseBuilder.getDemolishTarget()
        : null;
    const demolishTargetName = demolishCand
      ? BUILD_PIECES.find((b) => b.id === demolishCand.pieceId)?.name ?? null
      : null;
    const paintCand =
      this.paintMode && this.phase === 'playing'
        ? this.baseBuilder.getDemolishTarget()
        : null;
    const paintTargetName = paintCand
      ? BUILD_PIECES.find((b) => b.id === paintCand.pieceId)?.name ?? null
      : null;

    const targetPal =
      this.phase === 'playing'
        ? this.palAI.getTargetedPal(this.rig.camera, this.player.position, this.equippedSphere)
        : null;
    const targetNode =
      this.phase === 'playing' && !this.buildMode
        ? this.palAI.getTargetedHarvestNode(this.rig.camera, this.player.position, this.world)
        : null;

    const incubatorOverlays: IncubatorOverlayUi[] = [];
    if (this.phase === 'playing') {
      for (const [structureId, inc] of Object.entries(this.state.incubatingEggs)) {
        const st = this.baseBuilder.structures.find(
          (s) => s.id === structureId && s.pieceId === 'egg_incubator'
        );
        if (!st) continue;
        const dist = Math.hypot(st.x - this.player.position.x, st.z - this.player.position.z);
        if (dist > 16) continue;
        this._hudProjVec.set(st.x, st.y + 1.95, st.z).project(this.rig.camera);
        if (this._hudProjVec.z > 1) continue;
        const sx = this._hudProjVec.x * 0.5 + 0.5;
        const sy = -this._hudProjVec.y * 0.5 + 0.5;
        if (sx < 0.05 || sx > 0.95 || sy < 0.08 || sy > 0.88) continue;
        const spec = EGG_SPECS[inc.eggKind];
        incubatorOverlays.push({
          structureId,
          eggKind: inc.eggKind,
          eggName: spec.name,
          eggColor: spec.color,
          remainingSec: inc.remainingSec,
          totalSec: inc.totalSec,
          speedMult: inc.speedMult,
          comfortLabel: inc.comfortLabel,
          ready: inc.remainingSec <= 0.05,
          x: sx,
          y: sy,
        });
      }
    }

    let workbenchOverlay: GameHudSnapshot['workbenchOverlay'] = null;
    if (this.phase === 'playing' && this.activeCraftJob) {
      const bench = this.baseBuilder.structures.find((s) => s.pieceId === 'workbench');
      if (bench) {
        const dist = Math.hypot(bench.x - this.player.position.x, bench.z - this.player.position.z);
        if (dist <= 24) {
          this._hudProjVec.set(bench.x, bench.y + 1.95, bench.z).project(this.rig.camera);
          if (this._hudProjVec.z <= 1) {
            const sx = this._hudProjVec.x * 0.5 + 0.5;
            const sy = -this._hudProjVec.y * 0.5 + 0.5;
            if (sx >= 0.05 && sx <= 0.95 && sy >= 0.08 && sy <= 0.88) {
              const workerPal = this.activeCraftJob.assignedPalUid
                ? this.state.pals.find((p) => p.uid === this.activeCraftJob!.assignedPalUid)
                : null;
              workbenchOverlay = {
                itemLabel: this.activeCraftJob.label,
                remainingSec: this.activeCraftJob.remainingSec,
                totalSec: this.activeCraftJob.totalSec,
                workerName: workerPal?.nickname ?? null,
                x: sx,
                y: sy,
              };
            }
          }
        }
      }
    }

    const defeatedBossCaves = this.state.defeatedBossCaves ?? [];
    const unlockedIslands = ISLANDS.filter((isl) => !isIslandLocked(isl.id, defeatedBossCaves)).map((isl) => isl.id);

    if (this.modalOpen || this.mapMetaDirty || this.elapsed - this.cachedMapMetaAt >= 0.75) {
      this.mapMetaDirty = false;
      this.cachedMapMetaAt = this.elapsed;
      this.cachedAlphaPositions = this.palAI.worldPals
        .filter((p) => p.isAlpha)
        .map((p) => ({
          id: p.uid,
          speciesId: p.speciesId,
          name: `Alpha ${PAL_SPECIES[p.speciesId].name}`,
          level: p.level,
          hp: Math.round(p.hp),
          maxHp: Math.round(p.maxHp),
          attack: Math.round(p.attack),
          powerScore: Math.round(p.maxHp * 0.45 + p.attack * 3.8 + p.level * 6 + 95),
          x: p.pos.x,
          z: p.pos.z,
          defeated: p.isDead || p.hp <= 0,
        }));
      this.cachedStrangerCamps = STRANGER_CAMPS.map((c) => {
        const jail = this.world.strangerJails.find((j) => j.campId === c.id);
        return {
          id: c.id,
          name: c.name,
          x: c.x,
          z: c.z,
          opened: jail ? jail.opened : this.state.openedJails.includes(c.id),
          guardsAlive: this.palAI.getCampGuardsAlive(c.id),
          rewardSpeciesId: c.rewardSpeciesId,
        };
      });
      this.cachedWorldChests = this.world.worldChests.map((c) => ({
        id: c.id,
        x: c.x,
        z: c.z,
        opened: c.opened,
      }));
      this.cachedWorldEggs = this.world.worldEggs.map((eg) => ({
        id: eg.id,
        kind: eg.kind,
        x: eg.x,
        z: eg.z,
        collected: eg.collected,
      }));
    }

    let yawDeg = Math.round(((-this.player.cameraYaw * 180) / Math.PI) % 360);
    if (yawDeg < 0) yawDeg += 360;

    const workerStatuses = this.palAI.getWorkerStatuses();
    const workerHungers = this.palAI.getWorkerHungers();
    const companionVitals = this.palAI.getCompanionVitals();

    if (this.exploredCacheLen !== this.state.exploredCells.length) {
      this.cachedExploredCells = [...this.state.exploredCells];
      this.exploredCacheLen = this.state.exploredCells.length;
    }

    const kbState = SettingsManager.getState().keybinds;
    const interactKey = formatKeyCode(kbState.interact);
    const buildKey = formatKeyCode(kbState.toggleBuild);
    const tabKey = formatKeyCode(kbState.inventoryTab);
    const postureKey = formatKeyCode(kbState.togglePosture);
    const fireKey = formatKeyCode(kbState.sparkFire);
    const kidnappedFriends = this.getKidnappedFriendsMeta();
    const camKey = formatKeyCode(kbState.cycleCamera);
    const mapKey = formatKeyCode(kbState.worldMap);
    let tutorialHint: GameHudSnapshot['tutorialHint'] = null;
    if (!this.introActive && this.phase === 'playing' && !this.fusionScene) {
      // Truly urgent one-time prompts show cleanly at start; otherwise rotate tips & auto-hide!
      if (this.player.posture === 'sleep') {
        tutorialHint = {
          keys: [postureKey],
          text: 'Stand up or sit down beside the river to begin exploring.',
        };
      } else if (!this.state.hasMap) {
        tutorialHint = {
          keys: [interactKey],
          text: 'Pick up the glowing Rolled Map nearby by the riverbank.',
        };
      } else {
        const tipPool: { keys: string[]; text: string }[] = [
          { keys: [camKey], text: 'Change camera angle anytime for a closer or wider view.' },
          { keys: [tabKey], text: 'Open Inventory to spend Status Points & craft upgrades.' },
          { keys: [mapKey], text: 'Open Map to see explored areas & fast-travel to shrines or your Palbox.' },
          { keys: [buildKey], text: 'Build enlarged walls, doorways, flat roofs & a hearth to cook food.' },
          { keys: [interactKey], text: 'Press near a companion to mount, or near doors & nodes to interact.' },
          { keys: ['1', '2', '3'], text: 'While riding a mount, press 1–3 for its unique signature powers!' },
          { keys: ['Shift'], text: 'Hold Shift to sprint faster across islands & boost mount speed.' },
          { keys: [tabKey], text: 'Fuse same-level Pals to trigger a 3D Evolution with a unique color!' },
        ];
        if (!this.state.campFireLit) {
          tipPool.unshift({
            keys: [fireKey],
            text: `Gather Wood & Flint [${interactKey}], then spark a Campfire before night.`,
          });
        }
        if (this.state.statPoints > 0) {
          tipPool.unshift({
            keys: [tabKey],
            text: `You have ${this.state.statPoints} Status Point${this.state.statPoints > 1 ? 's' : ''} ready to spend!`,
          });
        }
        if (this.state.discoveredShrines.length === 0) {
          tipPool.push({
            keys: [interactKey],
            text: 'Touch a River Shrine to unlock fast-travel and expand your map.',
          });
        }
        if (!palbox) {
          tipPool.push({
            keys: [buildKey],
            text: 'Place a Palbox to claim a wide sanctuary & enable fast-travel home.',
          });
        }
        if (this.getTotalSpheres() === 0 && !this.isNearWorkbench()) {
          tipPool.push({
            keys: [buildKey],
            text: 'Build a Workbench to craft Capture Orbs and stronger weapons.',
          });
        }

        const urgentKey = this.state.statPoints > 0 ? `sp_${this.state.statPoints}` : !this.state.campFireLit ? 'fire' : '';
        if (urgentKey && urgentKey !== this.tipLastUrgentKey) {
          this.tipLastUrgentKey = urgentKey;
          this.tipCycleTimer = 0;
          this.tipCycleIdx = 0;
        }

        // Show each helpful suggestion for 6.5s, then disappear cleanly until the next cycle!
        if (this.tipCycleTimer < 6.5) {
          tutorialHint = tipPool[this.tipCycleIdx % tipPool.length];
        }
      }
    }

    let aimCaptureTarget: GameHudSnapshot['aimCaptureTarget'] = null;
    if (this.phase === 'playing' && (this.isHoldingSphereAim || this.player.isAimingSphere)) {
      const det = this.palAI.getAimCaptureDetails(this.rig.camera, this.player.position, this.equippedSphere);
      if (det) {
        aimCaptureTarget = {
          ...det,
          isNew: (this.state.paldeckCaught[det.speciesId] || 0) === 0,
        };
      }
    }

    let buildPreviewScreen: GameHudSnapshot['buildPreviewScreen'] = null;
    if (
      this.phase === 'playing' &&
      this.buildMode &&
      this.baseBuilder.getPreviewPromptAnchor(this._previewAnchorVec)
    ) {
      this._hudProjVec.copy(this._previewAnchorVec).project(this.rig.camera);
      if (this._hudProjVec.z < 1) {
        const xPct = THREE.MathUtils.clamp((this._hudProjVec.x * 0.5 + 0.5) * 100, 14, 86);
        const yPct = THREE.MathUtils.clamp((-this._hudProjVec.y * 0.5 + 0.5) * 100, 14, 74);
        const pieceName = BUILD_PIECES.find((b) => b.id === this.selectedBuildPiece)?.name ?? 'Piece';
        buildPreviewScreen = {
          xPct,
          yPct,
          rotDeg: (((Math.round((this.baseBuilder.previewRotY * 180) / Math.PI)) % 360) + 360) % 360,
          valid: this.baseBuilder.previewValid,
          pieceName,
          reason: this.baseBuilder.previewInvalidReason,
        };
      }
    }

    let demolishTargetScreen: GameHudSnapshot['demolishTargetScreen'] = null;
    if (
      this.phase === 'playing' &&
      this.demolishMode &&
      demolishCand &&
      this.baseBuilder.getDemolishTargetAnchor(this._previewAnchorVec)
    ) {
      this._hudProjVec.copy(this._previewAnchorVec).project(this.rig.camera);
      if (this._hudProjVec.z < 1) {
        demolishTargetScreen = {
          xPct: THREE.MathUtils.clamp((this._hudProjVec.x * 0.5 + 0.5) * 100, 14, 86),
          yPct: THREE.MathUtils.clamp((-this._hudProjVec.y * 0.5 + 0.5) * 100, 14, 74),
          pieceName: demolishTargetName ?? 'Structure',
          isBlueprint: !this.baseBuilder.isStructureComplete(demolishCand),
        };
      }
    }

    let nearbyBlueprintScreen: GameHudSnapshot['nearbyBlueprintScreen'] = null;
    if (this.phase === 'playing' && !this.demolishMode) {
      const aimedBp = this.baseBuilder.getTargetedIncompleteBlueprint(this.rig.camera, 12);
      const nearestBp =
        aimedBp ?? this.baseBuilder.getNearestIncompleteBlueprint(this.player.position, 6.2);
      if (nearestBp) {
        this._hudProjVec.set(nearestBp.x, nearestBp.y + 1.25, nearestBp.z).project(this.rig.camera);
        if (this._hudProjVec.z < 1) {
          const xPct = THREE.MathUtils.clamp((this._hudProjVec.x * 0.5 + 0.5) * 100, 16, 84);
          const yPct = THREE.MathUtils.clamp((-this._hudProjVec.y * 0.5 + 0.5) * 100, 14, 72);
          const bpName = BUILD_PIECES.find((b) => b.id === nearestBp.pieceId)?.name ?? 'Block';
          nearbyBlueprintScreen = {
            xPct,
            yPct,
            pieceName: bpName,
            progress: nearestBp.buildProgress ?? 0,
            required: nearestBp.buildRequired ?? 5,
          };
        }
      }
    }

    const areaGuide = getAreaGuideAtPos(this.player.position.x, this.player.position.z);

    this.onHudUpdate({
      phase: this.phase,
      playerName: this.state.appearance.name,
      appearance: { ...this.state.appearance },
      playerLevel: this.state.playerLevel,
      playerXp: this.state.playerXp,
      playerXpNext: 100 + (this.state.playerLevel - 1) * 75,
      statPoints: this.state.statPoints,
      techPoints: this.state.techPoints,
      playerStats: { ...this.state.playerStats },
      playerHp: Math.round(this.playerHp),
      playerMaxHp: this.playerMaxHp,
      armorBonusHp: this.getArmorBonusHp(),
      playerDefense: this.getPlayerDefense(),
      iFrameActive: this.playerIFrameTimer > 0,
      calmGraceSeconds: Math.ceil(Math.max(0, this.calmGraceTimer)),
      shield: Math.round(this.shield),
      maxShield: this.maxShield,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      playerHunger: Math.round(this.state.playerHunger),
      playerTemp: this.computePlayerTemp(island.biomeKind),
      bagWeight: computeBagWeight(this.state.inventory),
      maxBagWeight: getMaxBagWeight(this.state.playerLevel),
      isOverweight: this.player.isOverweight,
      chargeRatio: this.player.chargeRatio,
      comboStep: this.comboStep,
      isGliding: this.player.isGliding,
      isAimingSphere: this.isHoldingSphereAim || this.player.isAimingSphere,
      isAimingWeapon: this.player.isAimingWeapon,
      isGuarding: this.player.isGuarding,
      fluffyShieldActive: this.player.isFluffyShield,
      isSwimming: this.player.isSwimming,
      mountedPalUid: this.mountedPalUid,
      mountedSpeciesId: this.mountedSpeciesId,
      isRidingFlight: this.player.mountedMode === 'flying',
      isRidingAquatic: this.player.mountedMode === 'aquatic',
      nearbyRidePalName: this.nearbyRidePalName,
      isPointerLocked: this.isPointerLocked,
      isNight: this.rig.isNight,
      timeOfDayLabel: this.rig.timeOfDayLabel,
      buildMode: this.buildMode,
      selectedBuildPiece: this.selectedBuildPiece,
      buildValid: this.baseBuilder.previewValid,
      buildInvalidReason: this.baseBuilder.previewInvalidReason,
      buildRotDeg: (((Math.round((this.baseBuilder.previewRotY * 180) / Math.PI)) % 360) + 360) % 360,
      buildDefaultColor: this.buildDefaultColor,
      paintMode: this.paintMode,
      paintTargetName,
      demolishMode: this.demolishMode,
      demolishTargetName,
      demolishTargetScreen,
      currentIsland: island,
      playerX: this.player.position.x,
      playerY: this.player.position.y,
      playerZ: this.player.position.z,
      playerYawDeg: yawDeg,
      hasPalbox: Boolean(palbox),
      palboxPos: palbox ? { x: palbox.x, z: palbox.z } : null,
      nearBase,
      nearWorkbench: this.isNearWorkbench(),
      baseBedsCount,
      raidActive: this.raidActive,
      raidWarningSeconds: Math.ceil(Math.max(0, this.raidWarningTimer)),
      equippedWeapon: this.state.equippedWeapon,
      ownedWeapons: [...this.state.ownedWeapons],
      ownedGear: [...this.state.ownedGear],
      equippedSphere: this.equippedSphere,
      activePartyIndex: this.state.activePartyIndex,
      activeCompanionUid: this.palAI.getCompanionUid(),
      activeCompanionUids: this.palAI.getCompanionUids(),
      maxPartySize: getMaxPartySize(this.state.playerLevel),
      maxActiveSquad: getMaxActiveSquad(this.state.playerLevel),
      torchActive:
        this.torchActive ||
        (this.state.ownedWeapons.includes('torch') && this.state.equippedWeapon === 'torch'),
      inBossCave: this.activeBossCave,
      pendingBossCavePrompt: this.pendingBossCavePrompt,
      aimCaptureTarget,
      palCommandMode: this.palAI.commandMode,
      inventory: { ...this.state.inventory },
      pals: this.state.pals.map((p) => {
        const activeComp = companionVitals[p.uid];
        const sp = PAL_SPECIES[p.speciesId];
        const defStam = sp?.statProfile?.stamina ?? 100;
        const defEng = Math.round(100 + p.level * 4 + p.attack * 0.5);
        return {
          ...p,
          hp: Math.round(p.hp),
          workStatus: workerStatuses[p.uid] ?? p.workStatus,
          hunger: workerHungers[p.uid] ?? p.hunger ?? 100,
          stamina: activeComp ? activeComp.stamina : p.stamina ?? defStam,
          maxStamina: activeComp ? activeComp.maxStamina : p.maxStamina ?? defStam,
          energy: activeComp ? activeComp.energy : p.energy ?? defEng,
          maxEnergy: activeComp ? activeComp.maxEnergy : p.maxEnergy ?? defEng,
        };
      }),
      structures: [...this.baseBuilder.structures],
      discoveredShrines: [...this.state.discoveredShrines],
      openedJails: [...this.state.openedJails],
      exploredCells: this.cachedExploredCells,
      unlockedTech: [...this.state.unlockedTech],
      paldeckCaught: { ...this.state.paldeckCaught },
      paldeckAlphaSeen: { ...this.state.paldeckAlphaSeen },
      interactionPrompt: this.interactionPrompt,
      nearbyStation: this.nearbyStation,
      nearbyShrineId: this.nearbyShrineId,
      statusBanner: this.statusBanner,
      missionBanner: this.missionBanner
        ? {
            kind: this.missionBanner.kind,
            eyebrow: this.missionBanner.eyebrow,
            title: this.missionBanner.title,
            hint: this.missionBanner.hint,
          }
        : null,
      tutorialHint,
      recentLoot: this.recentLoot.map(({ id, text }) => ({ id, text })),
      compassMarkers: this.buildCompassMarkers(),
      floatingDamages: this.floatingDamages,
      captureWobbles: this.captureWobbles,
      targetPal,
      targetNode,
      incubatorOverlays,
      incubatingEggs: Object.fromEntries(
        Object.entries(this.state.incubatingEggs).map(([k, v]) => [k, { ...v }])
      ) as Record<string, IncubatorState>,
      bossBanner: this.phase === 'playing' ? this.palAI.getActiveBossBanner(this.player.position) : null,
      alphaPositions: this.cachedAlphaPositions,
      strangerCamps: this.cachedStrangerCamps,
      worldChests: this.cachedWorldChests,
      worldEggs: this.cachedWorldEggs,
      deathBeacon: this.state.deathBeacon
        ? {
            x: this.state.deathBeacon.x,
            y: this.state.deathBeacon.y,
            z: this.state.deathBeacon.z,
            droppedItemsCount: this.state.deathBeacon.droppedItemsCount,
          }
        : null,
      quality: this.state.quality,
      touchControlsEnabled: this.touchControlsEnabled,
      hasSavedGame: SaveSystem.hasSave(),
      deviceId: this.state.deviceId,
      survivorId: this.state.survivorId,
      survivorName: this.state.appearance.name,
      kidnappedFriends: kidnappedFriends.map(({ id, name, stage, locationLabel, rescued }) => ({
        id,
        name,
        stage,
        locationLabel,
        rescued,
      })),
      hasMap: this.state.hasMap,
      isLegInjured: this.state.isLegInjured,
      campFireLit: this.state.campFireLit,
      cameraMode: this.player.cameraMode,
      posture: this.player.posture,
      checkingWatch: this.player.checkingWatch,
      holdingMap: this.player.holdingMap,
      isTeleporting: Boolean(this.pendingTravelTarget) || this.player.isTeleporting(),
      gameHourFloat: this.state.gameHourFloat,
      watchTimeFormatted: formatWatchTime(this.state.gameHourFloat),
      nightAmbushRisk: this.computeNightAmbushRisk(),
      isWakingIntro: this.introActive,
      isTired: Boolean(this.state.isTired),
      sleepingInBed: this.sleepingInBed,
      bedSleepProgress: this.sleepingInBed
        ? 1 - Math.max(0, Math.min(1, this.bedSleepTimer / Math.max(1, this.bedSleepTotalSec)))
        : 0,
      bedSleepRemainingSec: this.sleepingInBed ? Math.ceil(this.bedSleepTimer) : 0,
      gpsTarget: this.gpsTarget ? { ...this.gpsTarget } : null,
      nearbyPickupLabel: this.nearbyPickupLabel,
      nearbyPickupKind: this.nearbyPickupKind,
      currentStage: this.getCurrentStage(),
      activeCraftJob: this.activeCraftJob ? { ...this.activeCraftJob } : null,
      activeCookJob: this.activeCookJob ? { ...this.activeCookJob } : null,
      craftBenchWorkerUid: this.craftBenchWorkerUid,
      workbenchOverlay,
      unlockedIslands,
      mountStaminaPct: Math.round((this.stamina / Math.max(1, this.maxStamina)) * 100),
      mountFlightTimer: this.player.mountedMode === 'flying' ? Math.max(0, Math.round(this.stamina / 4.2)) : undefined,
      defeatedBossCaves,
      defeatedBossGuardians: this.state.defeatedBossGuardians ?? [],
      snowZoneUnlocked: isSnowRingUnlocked(defeatedBossCaves),
      nearbyBasePal: (() => {
        const near = this.palAI.getNearestBaseWorker(this.player.position, 8.5);
        if (!near) return null;
        const inst = this.state.pals.find((p) => p.uid === near.uid);
        return {
          uid: near.uid,
          name: inst?.nickname || PAL_SPECIES[near.speciesId].name,
          speciesId: near.speciesId,
          level: near.level,
          workStatus: near.workStatus,
          order: near.order,
          fusionColorHex: inst?.fusionColorHex,
          fusionStyleId: inst?.fusionStyleId,
          fusionSecondaryElement: inst?.fusionSecondaryElement,
        };
      })(),
      fusionCinematic: this.fusionScene
        ? (() => {
            const fs = this.fusionScene;
            const t = fs.timer;
            const phase: 'ground' | 'rise_orbit' | 'flash_merge' | 'descend_reveal' =
              t < 1.5
                ? 'ground'
                : t < 4.0
                ? 'rise_orbit'
                : t < 4.7
                ? 'flash_merge'
                : 'descend_reveal';
            let flashOpacity = 0;
            if (t >= 3.7 && t < 4.0) {
              flashOpacity = THREE.MathUtils.clamp((t - 3.7) / 0.3, 0, 1);
            } else if (t >= 4.0 && t < 4.85) {
              flashOpacity = THREE.MathUtils.clamp(1 - (t - 4.0) / 0.85, 0, 1);
            }
            return {
              active: true,
              phase,
              flashOpacity,
              parentAName: fs.parentAName,
              parentBName: fs.parentBName,
              resultName: fs.resultName,
              resultLevel: fs.resultLevel,
              resultStars: fs.resultStars,
              resultColor: fs.resultColor,
              accentColor: fs.accentColor,
              impactColor: fs.impactColor,
              styleTitle: fs.styleTitle,
              choreo: fs.choreo,
              choreoLabel: fs.choreoLabel,
              primaryElement: fs.primaryElement,
              secondaryElement: fs.secondaryElement,
              newSkillNames: fs.newSkillNames,
            };
          })()
        : null,
      bossCinematic: this.bossCinematic
        ? {
            active: true,
            bossName: this.bossCinematic.event.bossName,
            skillName: this.bossCinematic.event.skillName,
            element: this.bossCinematic.event.element,
            primaryHex: this.bossCinematic.event.power.primaryHex,
            secondaryHex: this.bossCinematic.event.power.secondaryHex,
            coreHex: this.bossCinematic.event.power.coreHex,
            phase:
              this.bossCinematic.timer < this.bossCinematic.chargeDuration
                ? 'charge'
                : this.bossCinematic.timer < this.bossCinematic.launchEnd
                ? 'launch'
                : 'impact',
            progress: THREE.MathUtils.clamp(
              this.bossCinematic.timer / Math.max(0.1, this.bossCinematic.totalDuration),
              0,
              1
            ),
          }
        : null,
      bossCaveGateInfo: this.pendingBossCavePrompt
        ? this.getBossCaveGateInfo(this.pendingBossCavePrompt)
        : null,
      buildPreviewScreen,
      nearbyBlueprintScreen,
      currentArea: {
        id: areaGuide.id,
        name: areaGuide.name,
        kind: areaGuide.kind,
        elements: areaGuide.elements,
        levelRange: areaGuide.levelRange,
      },
      activeGuide: this.activeGuide
        ? {
            ...this.activeGuide,
            offers: this.activeGuide.offers?.map((o) => ({ ...o })),
          }
        : null,
      shockImmunitySec: Math.ceil(this.shockImmunitySec),
      breedingFarm: (() => {
        const farms = this.baseBuilder.getStationsByKind('breeding_farm');
        if (farms.length === 0) return null;
        const pA = this.state.pals.find((p) => p.uid === this.breedingPair.parentAUid);
        const pB = this.state.pals.find((p) => p.uid === this.breedingPair.parentBUid);
        const pred =
          pA && pB
            ? computeBreedingChild(
                PAL_SPECIES[pA.speciesId].breedingPower ?? 600,
                PAL_SPECIES[pB.speciesId].breedingPower ?? 600
              )
            : null;
        const predSpec = pred
          ? Object.values(PAL_SPECIES).find((sp) => sp.name.toLowerCase() === pred.offspringName.toLowerCase())
          : null;
        const req = this.breedingPair.requiredHours;
        const el = this.breedingPair.elapsedGameHours;
        return {
          structureId: farms[0].id,
          parentAUid: this.breedingPair.parentAUid,
          parentBUid: this.breedingPair.parentBUid,
          cakeLoaded: this.breedingPair.cakeLoaded,
          startGameHour: this.breedingPair.startGameHour,
          requiredHours: req,
          progressPct: this.breedingPair.readyEggSpeciesId
            ? 100
            : this.breedingPair.cakeLoaded
            ? Math.min(99, Math.round((el / Math.max(0.1, req)) * 100))
            : 0,
          hoursRemaining: this.breedingPair.cakeLoaded
            ? Math.max(0, Number((req - el).toFixed(1)))
            : req,
          readyEggSpeciesId: this.breedingPair.readyEggSpeciesId,
          predictedOffspringId: predSpec?.id ?? null,
          predictedOffspringName: pred?.offspringName ?? null,
        } as BreedingFarmState;
      })(),
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.idleSaveTimer !== null) {
      const win = window as unknown as { cancelIdleCallback?: (id: number) => void };
      if (typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(this.idleSaveTimer);
      }
      clearTimeout(this.idleSaveTimer);
      this.idleSaveTimer = null;
    }
    this.persistState();

    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('blur', this.onWindowBlurBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);
    window.removeEventListener('pagehide', this.onPageHideBound);
    window.removeEventListener('beforeunload', this.onPageHideBound);

    const canvas = this.rig.renderer.domElement;
    canvas.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    canvas.removeEventListener('wheel', this.onWheelBound);
    canvas.removeEventListener('contextmenu', this.onContextMenuBound);

    this.rig.dispose();
  }
}
