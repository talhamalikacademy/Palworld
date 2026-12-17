import * as THREE from 'three';
import {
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
  BossCaveConfig,
  ActiveCraftJob,
  ActiveCookJob,
  ISLANDS,
  isIslandLocked,
  getCraftDurationSec,
  isBipedCrafterSpecies,
  getMaxActiveSquad,
  getMaxPartySize,
  getPalAttackMultiplier,
  getPalXpRequired,
} from '../types/aether';
import { RendererRig, formatWatchTime } from './RendererRig';
import { Archipelago } from './Archipelago';
import { EXPLORE_CELL_SIZE, getExploreCellKey } from './worldTerrain';
import { PlayerController } from './PlayerController';
import { ActiveWorldPal, PalAIManager } from './PalAI';
import { BaseBuilder } from './BaseBuilder';
import { PhysicsWorld } from './PhysicsWorld';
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
  private world: Archipelago;
  private player: PlayerController;
  private palAI: PalAIManager;
  private baseBuilder: BaseBuilder;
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
  private breedingTimer = 0;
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
  private sleepingInBed = false;
  private bedSleepTimer = 0;
  private bedSleepTotalSec = 20;
  private bedSleepHourRate = 0;
  private bedSleepAdvancesNight = true;
  private bedWakePos: { x: number; y: number; z: number } | null = null;
  private nightAmbushTimer = 18;
  private activeBossCave: BossCaveConfig | null = null;
  private bossCaveReturnPos: { x: number; y: number; z: number } | null = null;
  private pendingBossCavePrompt: BossCaveConfig | null = null;
  private dismissedCaveId: string | null = null;
  private activeSquadUids: string[] = [];
  private mountedPalUid: string | null = null;
  private mountedSpeciesId: PalSpeciesId | null = null;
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

  constructor(container: HTMLElement, onHudUpdate: (hud: GameHudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    this.state = SaveSystem.load() ?? createStarterSaveState();
    this.touchControlsEnabled =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);

    this.rig = new RendererRig(container);
    this.rig.applyQuality(this.state.quality);

    this.world = new Archipelago(this.rig.scene, this.rig.skyUniforms.uSunDir.value);
    this.player = new PlayerController(this.rig.scene);
    this.baseBuilder = new BaseBuilder(this.rig.scene);
    this.palAI = new PalAIManager(this.rig.scene, this.world);
    const isLowSpec = this.state.quality === 'low' || this.touchControlsEnabled;
    this.world.setStreamingQuality(isLowSpec);
    this.palAI.setQualityMode(isLowSpec);

    this.applySavedStateToWorld(this.state);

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

    this.rig.prewarmShaders();
    this.emitHudSnapshot();
    this.loop();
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
    if (this.state.ownedGear.includes('metal_armor')) return 160;
    if (this.state.ownedGear.includes('pelt_armor')) return 90;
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
    this.bossCaveReturnPos = null;
    this.pendingBossCavePrompt = null;
    this.dismissedCaveId = null;

    const hasEquippedWeapon = saved.ownedWeapons.includes(saved.equippedWeapon);
    this.torchActive = hasEquippedWeapon && saved.equippedWeapon === 'torch';
    this.player.setEquippedWeapon(hasEquippedWeapon ? saved.equippedWeapon : null);
    this.player.setTorchActive(this.torchActive);
    this.player.setProGlider(saved.ownedGear.includes('glider_pro'));
    this.player.setTurboSaddle(saved.ownedGear.includes('sky_saddle'));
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
    this.palAI.syncBaseWorkers(workers, this.baseBuilder.getPalboxPos());
    this.palAI.commandMode = 'aggressive';
    this.palAI.playerLevel = saved.playerLevel;
    this.palAI.isCompanionMounted = false;

    this.activeSquadUids = [];
    this.raidWarningTimer = 0;
    this.raidDurationTimer = 0;
    this.raidActive = false;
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
    if (this.equippedSphere !== 'travel' && (this.state.inventory[curKey] || 0) > 0) return;
    const captureTiers: SphereTier[] = ['standard', 'mega', 'giga', 'ultra', 'dark'];
    const firstCapture = captureTiers.find(
      (tier) => (this.state.inventory[getSphereInvKey(tier)] || 0) > 0
    );
    if (firstCapture) {
      this.equippedSphere = firstCapture;
      return;
    }
    this.equippedSphere = (this.state.inventory.spheresTravel || 0) > 0 ? 'travel' : 'standard';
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
    this.buildMode = false;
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
    this.world.resetHarvestNodes();
    this.palAI.resetWorld(this.world);
  }

  public startNewGameWithAppearance(appearance: PlayerAppearance) {
    SaveSystem.clear();
    this.resetRuntimeWorldState();
    const fresh = createStarterSaveState(appearance);
    fresh.posture = 'stand';
    fresh.isLegInjured = false;
    fresh.hasMap = false;
    this.applySavedStateToWorld(fresh);
    this.palAI.spawnStarterAmbientLife(this.player.position, this.world);
    soundFX.setAmbientEnabled(true);
    soundFX.playIntroChime();
    this.introActive = true;
    this.introTimer = 0;
    this.introScattered = true;
    this.player.cameraMode = 'follow';
    this.player.snapPosture('stand');
    this.player.isLegInjured = false;
    this.player.setCutscenePose(false);
    // High aerial sky-descent start framing Sakurajima island & beach before swooping behind the player
    this.rig.camera.position.set(
      this.player.position.x + 14,
      this.player.position.y + 78,
      this.player.position.z + 44
    );
    this.rig.camera.lookAt(
      this.player.position.x - 4,
      this.player.position.y + 1.5,
      this.player.position.z - 22
    );
    this.calmGraceTimer = 15;
    this.phase = 'playing';
    this.persistState();
    this.emitHudSnapshot();
  }

  public continueGame() {
    const saved = SaveSystem.load();
    if (saved) {
      this.applySavedStateToWorld(saved);
    }
    this.introActive = false;
    this.palAI.clearIntroCutscenePals();
    this.player.setCutscenePose(false);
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
    if (this.buildMode) {
      this.tryPlaceSelectedBuild();
    } else {
      this.executeWeaponAttack(false, false);
    }
  }

  public triggerThrowSphere() {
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
    this.resetTransientInputs();
    soundFX.playUiClick();
    if (this.buildMode) {
      this.showBanner('Build Mode [B] · [R] Turn · [G] Flip · [LMB] Place');
    }
    this.emitHudSnapshot();
  }

  public selectBuildPiece(id: BuildPieceId) {
    this.selectedBuildPiece = id;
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
    const canLight =
      this.state.ownedWeapons.includes('torch') ||
      (this.state.inventory.wood || 0) >= 1 ||
      (this.state.inventory.sticks || 0) >= 1 ||
      this.state.campFireLit;
    if (!canLight && !this.torchActive) {
      soundFX.playCaptureFail();
      this.showBanner('Gather 1 Wood/Stick, spark a campfire [Y], or craft a Torch [X] first.');
      this.emitHudSnapshot();
      return;
    }
    this.torchActive = !this.torchActive;
    this.player.setTorchActive(
      this.torchActive ||
        (this.state.ownedWeapons.includes('torch') && this.state.equippedWeapon === 'torch')
    );
    soundFX.playUiClick();
    this.showBanner(
      this.torchActive
        ? 'Hand-held Torch Lit [T] · Illuminates dark nights & wards ambushers'
        : 'Hand-held Torch Extinguished [T]'
    );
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
      `Watch: ${formatWatchTime(this.state.gameHourFloat)} · Day 40m (6 AM–9 PM) · Night 20m (9 PM–6 AM)`
    );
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
    this.player.position.set(cfg.arenaX, cfg.arenaY + 0.5, cfg.arenaZ + 22);
    this.player.velocity.set(0, 0, 0);
    this.player.isGliding = false;
    this.player.cameraYaw = 0;
    this.player.yaw = Math.PI;
    this.palAI.spawnBossCaveEncounter(cfg);
    if (this.activeSquadUids.length > 0) {
      this.palAI.syncCompanions([], this.player.position);
      this.syncActiveSquadToAI();
    }
    soundFX.playShrineDiscover();
    this.showBanner(
      `Entered ${cfg.bossName} Boss Hall (Lv.${cfg.level})! Press [T] to light your Torch in the darkness!`
    );
    this.updateProximityInteractions();
    this.emitHudSnapshot();
  }

  public exitBossCave() {
    if (!this.activeBossCave) return;
    const caveName = this.activeBossCave.bossName;
    this.palAI.clearBossCaveEncounter();
    this.activeBossCave = null;
    this.rig.inBossCave = false;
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
    this.emitHudSnapshot();
  }

  private dismountCompanion(silent = false) {
    if (!this.mountedPalUid) return;
    this.mountedPalUid = null;
    this.mountedSpeciesId = null;
    this.player.mountedMode = null;
    this.player.maxMountJumps = 1;
    this.palAI.isCompanionMounted = false;
    if (!silent) {
      soundFX.playUiClick();
      this.showBanner('Dismounted companion');
    }
  }

  private syncActiveSquadToAI() {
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
    this.showBanner(`Go, ${pal.nickname}! (1 Active Fighter)`);
    this.emitHudSnapshot();
  }

  public summonActivePartyPal(forceSummon = false) {
    const party = this.state.pals.filter((p) => p.slot === 'party');
    if (party.length === 0) {
      this.showBanner('No pets in your party yet!');
      return;
    }

    if (!forceSummon && this.activeSquadUids.length > 0) {
      this.dismountCompanion(true);
      this.companionKoTimer = 0;
      this.activeSquadUids = [];
      this.palAI.syncCompanions([], this.player.position);
      soundFX.playUiClick();
      this.showBanner('Active pet returned to your bag.');
    } else {
      const maxSquad = getMaxActiveSquad(this.state.playerLevel);
      const startIdx = this.state.activePartyIndex % party.length;
      const picked: PalInstance[] = [];
      for (let i = 0; i < party.length && picked.length < maxSquad; i++) {
        const candidate = party[(startIdx + i) % party.length];
        if (candidate.hp > 0) picked.push(candidate);
      }
      if (picked.length === 0) {
        this.dismountCompanion(true);
        this.activeSquadUids = [];
        this.palAI.syncCompanions([], this.player.position);
        soundFX.playCaptureFail();
        this.showBanner('Your party pets are KO (0 HP)! Feed them Food [H] or heal at Camp to revive!');
        this.emitHudSnapshot();
        return;
      }
      this.dismountCompanion(true);
      this.companionKoTimer = 0;
      this.activeSquadUids = picked.map((p) => p.uid);
      this.syncActiveSquadToAI();
      soundFX.playSummon();
      this.showBanner(`Go, ${picked[0].nickname}!`);
    }
    this.emitHudSnapshot();
  }

  public fastTravelToShrine(shrineId: string, _allowFromStation = false) {
    if (this.pendingTravelTarget || this.player.isTeleporting()) return;
    if ((this.state.inventory.spheresTravel || 0) <= 0) {
      soundFX.playCaptureFail();
      this.showBanner('Need a Travel Ball! Craft one at a Crafting Bench [X] first.');
      this.emitHudSnapshot();
      return;
    }

    const box = this.baseBuilder.getPalboxPos();
    if (shrineId === 'palbox') {
      if (!box) {
        soundFX.playCaptureFail();
        this.showBanner('Build a Camp Beacon [B] first to fast-travel home.');
        return;
      }
    } else {
      if (shrineId === this.nearbyShrineId) {
        soundFX.playCaptureFail();
        this.showBanner('You are already standing at this Fast-Travel Teleporter!');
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
        this.showBanner('Discover that travel point on foot first!');
        return;
      }
      if (this.state.discoveredShrines.length < 2) {
        soundFX.playCaptureFail();
        this.showBanner('Unlock at least 2 Fast-Travel Shrines before warping between shrines!');
        this.emitHudSnapshot();
        return;
      }
      this.syncOuterWorldIfNeeded(0, 0, true);
      const shrine = this.world.shrines.find((s) => s.id === shrineId);
      if (!shrine) return;
    }

    this.state.inventory.spheresTravel -= 1;
    this.syncEquippedSphere();
    this.dismountCompanion(true);
    this.player.triggerTravelSlam();
    soundFX.playTravelSlam();
    this.pendingTravelTarget = shrineId;
    this.pendingTravelTimer = 1.35;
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
    if (!isBipedCrafterSpecies(pal.speciesId)) {
      soundFX.playCaptureFail();
      this.showBanner(`${pal.nickname} is too small or four-legged to work the Workbench!`);
      return;
    }
    this.craftBenchWorkerUid = uid;
    if (this.activeCraftJob) {
      this.activeCraftJob.assignedPalUid = uid;
      const benchPos = this.getNearestWorkbenchPos();
      this.palAI.setWorkbenchCraftState(uid, benchPos);
    }
    soundFX.playUiClick();
    this.showBanner(`${pal.nickname} deployed to help craft at the Workbench!`);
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
      ? this.state.pals.find((p) => p.uid === this.craftBenchWorkerUid && p.hp > 0 && isBipedCrafterSpecies(p.speciesId))
      : undefined;
    if (!worker) this.craftBenchWorkerUid = null;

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
      this.state.equippedWeapon = id;
      this.player.setEquippedWeapon(id);
      this.showBanner(`Finished Crafting & Equipped ${job.label}!`);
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
      this.grantXp(25);
      this.showBanner(`Finished Crafting ${job.label}!`);
    } else if (job.kind === 'material' && job.itemId === 'gunpowder') {
      this.state.inventory.gunpowder += job.count;
      this.pushLoot(`+${job.count} Gunpowder`);
      this.showBanner(`Finished Crafting +${job.count} Gunpowder!`);
    }

    soundFX.playBuild();
    this.grantXp(15);
    this.persistState();
    this.emitHudSnapshot();
  }

  public craftWeapon(id: WeaponId): boolean {
    const spec = WEAPONS[id];
    if (this.state.ownedWeapons.includes(id)) {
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
    return this.startTimedCraftJob('weapon', id, spec.name, 1, spec.cost);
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

  public craftMaterial(kind: 'gunpowder'): boolean {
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

  public advanceGuideConversation(action: 'next' | 'yes' | 'no' | 'accept_trade' | 'another' | 'close') {
    const g = this.activeGuide;
    if (!g) return;
    if (action === 'close') {
      this.dismissGuide();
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
      } else if (action === 'accept_trade' && offer) {
        const avail = this.state.inventory[offer.costItem] || 0;
        if (avail < offer.costQty) {
          soundFX.playCaptureFail();
          this.showBanner(`Need ${offer.costQty}x ${offer.costLabel} (have ${avail}).`);
          this.emitHudSnapshot();
          return;
        }
        this.state.inventory[offer.costItem] = avail - offer.costQty;
        this.state.inventory[offer.productItem] =
          (this.state.inventory[offer.productItem] || 0) + offer.productQty;
        soundFX.playCaptureSuccess();
        this.pushLoot(`+${offer.productQty} ${offer.productLabel} (-${offer.costQty} ${offer.costLabel})`);
        this.showBanner(
          `Traded ${offer.costQty}x ${offer.costLabel} for ${offer.productQty}x ${offer.productLabel}!`
        );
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

  public condensePal(targetUid: string, fodderUid: string): boolean {
    if (targetUid === fodderUid) return false;
    const target = this.state.pals.find((p) => p.uid === targetUid);
    const fodderIdx = this.state.pals.findIndex((p) => p.uid === fodderUid);
    if (!target || fodderIdx === -1) return false;
    const fodder = this.state.pals[fodderIdx];
    if (target.speciesId !== fodder.speciesId || target.stars >= 4) return false;

    this.state.pals.splice(fodderIdx, 1);
    target.stars += 1;
    target.maxHp = Math.round(target.maxHp * 1.2);
    target.hp = target.maxHp;
    target.attack = Math.round(target.attack * 1.18);

    const workers = this.state.pals.filter((p) => p.slot === 'base');
    this.palAI.syncBaseWorkers(workers, this.baseBuilder.getPalboxPos());
    this.activeSquadUids = this.activeSquadUids.filter((id) => id !== fodderUid);
    if (this.activeSquadUids.length > 0) this.syncActiveSquadToAI();
    soundFX.playCaptureSuccess();
    this.showBanner(`Merged into ${target.nickname} (${target.stars}★ Power)!`);
    this.persistState();
    this.emitHudSnapshot();
    return true;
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

    const partyCount = this.state.pals.filter((p) => p.slot === 'party').length;
    const baseCount = this.state.pals.filter((p) => p.slot === 'base').length;
    const slot: PalInstance['slot'] =
      partyCount < getMaxPartySize(this.state.playerLevel)
        ? 'party'
        : this.baseBuilder.getPalboxPos() && baseCount < 10
        ? 'base'
        : 'box';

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
    this.showBanner(`Hatched ${spec.name}! Lv.${level} ${palSpec.name} came out -> ${slot.toUpperCase()}!`);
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
    return (
      (this.state.inventory.lamballMutton || 0) +
      (this.state.inventory.chikipiPoultry || 0) +
      (this.state.inventory.cookedFood || 0) +
      (this.state.inventory.apples || 0) +
      (this.state.inventory.mushrooms || 0) +
      (this.state.inventory.berries || 0)
    );
  }

  private consumeOneFood(): { label: string; hpBoost: number; satietyBoost: number } | null {
    if ((this.state.inventory.lamballMutton || 0) > 0) {
      this.state.inventory.lamballMutton -= 1;
      return { label: 'Lamball Mutton', hpBoost: 55, satietyBoost: 60 };
    }
    if ((this.state.inventory.chikipiPoultry || 0) > 0) {
      this.state.inventory.chikipiPoultry -= 1;
      return { label: 'Chikipi Poultry', hpBoost: 30, satietyBoost: 40 };
    }
    if ((this.state.inventory.cookedFood || 0) > 0) {
      this.state.inventory.cookedFood -= 1;
      return { label: 'Campfire Skewer', hpBoost: 45, satietyBoost: 60 };
    }
    if ((this.state.inventory.apples || 0) > 0) {
      this.state.inventory.apples -= 1;
      return { label: 'Crisp Apple', hpBoost: 25, satietyBoost: 42 };
    }
    if ((this.state.inventory.mushrooms || 0) > 0) {
      this.state.inventory.mushrooms -= 1;
      return { label: 'Forest Mushroom', hpBoost: 25, satietyBoost: 40 };
    }
    if ((this.state.inventory.berries || 0) > 0) {
      this.state.inventory.berries -= 1;
      return { label: 'Fresh Berry', hpBoost: 15, satietyBoost: 35 };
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
    if ((this.state.inventory[kind] || 0) <= 0) return false;
    const stats =
      kind === 'lamballMutton'
        ? { label: 'Lamball Mutton', hpBoost: 55, satietyBoost: 60 }
        : kind === 'chikipiPoultry'
        ? { label: 'Chikipi Poultry', hpBoost: 30, satietyBoost: 40 }
        : kind === 'cookedFood'
        ? { label: 'Campfire Skewer', hpBoost: 45, satietyBoost: 60 }
        : kind === 'apples'
        ? { label: 'Crisp Apple', hpBoost: 25, satietyBoost: 42 }
        : kind === 'mushrooms'
        ? { label: 'Forest Mushroom', hpBoost: 25, satietyBoost: 40 }
        : { label: 'Fresh Berry', hpBoost: 15, satietyBoost: 35 };
    this.state.inventory[kind] -= 1;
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
      const amt = Math.floor(this.state.inventory[k] * 0.5);
      if (amt > 0) {
        this.state.inventory[k] -= amt;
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

  public reviveAllAndHeal() {
    this.respawnAtTarget('palbox');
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
      this.showBanner(`LEVEL UP! Reached Lv.${this.state.playerLevel} (+1 Stat, +2 Tech Points)`);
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

  private handleKeyDown(e: KeyboardEvent) {
    if (this.modalOpen || this.phase !== 'playing') return;
    if (this.introActive) {
      if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        e.preventDefault();
        this.skipIntro();
      }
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
    const normalizedCode =
      e.key === 'ArrowLeft'
        ? 'ArrowLeft'
        : e.key === 'ArrowRight'
        ? 'ArrowRight'
        : e.key === 'ArrowUp'
        ? 'ArrowUp'
        : e.key === 'ArrowDown'
        ? 'ArrowDown'
        : e.code;
    this.keys.add(normalizedCode);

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
    } else if (SettingsManager.isActionCode('toggleBuild', e.code)) {
      this.toggleBuildMode();
    } else if (SettingsManager.isActionCode('rotateOrDemolish', e.code)) {
      if (this.buildMode) {
        this.rotateBuildPiece();
      } else {
        const cand = this.baseBuilder.getDemolishCandidate(this.player.position, this.player.cameraYaw);
        if (cand) {
          const res = this.baseBuilder.demolishStructure(cand.id, this.state.inventory);
          if (res.ok) {
            soundFX.playUiClick();
            this.showBanner(`Removed ${res.name} (Got 75% back)`);
            if (cand.pieceId === 'palbox') {
              this.palAI.syncBaseWorkers([], null);
            }
            if (cand.pieceId === 'egg_incubator' && this.state.incubatingEggs[cand.id]) {
              const inc = this.state.incubatingEggs[cand.id];
              const spec = EGG_SPECS[inc.eggKind];
              this.state.inventory[spec.invKey] = (this.state.inventory[spec.invKey] || 0) + 1;
              delete this.state.incubatingEggs[cand.id];
            }
            this.persistState();
            this.emitHudSnapshot();
          }
        }
      }
    } else if (e.code === 'KeyG' && this.buildMode && !e.repeat) {
      this.flipBuildPiece();
    } else if (SettingsManager.isActionCode('interact', e.code) && !e.repeat) {
      this.handleInteract();
    } else if (SettingsManager.isActionCode('summonRecall', e.code)) {
      this.summonActivePartyPal(false);
    } else if (SettingsManager.isActionCode('aimThrowSphere', e.code) && !e.repeat) {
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
    } else if (SettingsManager.isActionCode('partyPrev', e.code)) {
      this.cyclePartySlot(this.state.activePartyIndex - 1);
    } else if (SettingsManager.isActionCode('partyNext', e.code)) {
      this.cyclePartySlot(this.state.activePartyIndex + 1);
    } else if (SettingsManager.isActionCode('eatBerry', e.code)) {
      this.eatBerryHeal();
    } else if (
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
        if (this.getTotalCaptureSpheres() <= 0) return;
        const capOrder: SphereTier[] = ['standard', 'mega', 'giga', 'ultra', 'dark'];
        const curIdx = capOrder.indexOf(this.equippedSphere);
        for (let step = 1; step <= capOrder.length; step++) {
          const cand = capOrder[(curIdx + step + capOrder.length) % capOrder.length];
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

    if (e.button === 2) {
      if (this.isHoldingSphereAim || this.player.isAimingSphere) {
        this.isHoldingSphereAim = false;
        this.player.isAimingSphere = false;
        this.player.isHoldingSphereReady = false;
        soundFX.playUiClick();
        this.emitHudSnapshot();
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
        if (!wasCameraDrag && !this.modalOpen && this.phase === 'playing' && !this.buildMode) {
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
    if (res.ok) {
      soundFX.playBuild();
      const pieceName = BUILD_PIECES.find((b) => b.id === this.selectedBuildPiece)?.name ?? 'Block';
      this.showBanner(
        `Blue lines placed for ${pieceName}! Close [B] or walk close & click [Left Click] or press [F] on the blue lines to finish it.`
      );
      this.persistState();
    } else if (res.reason) {
      this.showBanner(res.reason);
    }
    this.emitHudSnapshot();
  }

  private executeWeaponAttack(isHeavySlam: boolean, isDashStrike: boolean) {
    if (this.attackCooldown > 0) return;

    // Mossanda Lux Partner Skill: Grenadier Panda — Rapid dual grenade launcher while mounted!
    if (this.mountedSpeciesId === 'mossanda_lux') {
      const mountPal = this.state.pals.find((p) => p.uid === this.mountedPalUid);
      this.attackCooldown = 0.34;
      _projDir
        .set(
          -Math.sin(this.player.cameraYaw) * Math.cos(this.player.cameraPitch),
          Math.max(-0.25, -Math.sin(this.player.cameraPitch) + 0.14),
          -Math.cos(this.player.cameraYaw) * Math.cos(this.player.cameraPitch)
        )
        .normalize();
      this.palAI.fireMountedGrenadierLauncher(
        this.player.position,
        _projDir,
        mountPal?.level ?? this.state.playerLevel,
        mountPal?.attack ?? 120
      );
      return;
    }

    const wep = this.getActiveWeaponStats();
    this.attackCooldown = isHeavySlam ? wep.cooldown * 1.25 : wep.cooldown;

    const baseDmg = wep.damage + this.state.playerStats.attackBonus * 5;
    let finalDmg = this.state.playerHunger <= 0 ? Math.max(1, Math.round(baseDmg * 0.5)) : baseDmg;
    let stunPower = wep.stunPower;

    if (wep.isRanged) {
      this.player.triggerAttackAnim(1, false);
      _projDir
        .set(
          -Math.sin(this.player.cameraYaw) * Math.cos(this.player.cameraPitch),
          -Math.sin(this.player.cameraPitch) + 0.04,
          -Math.cos(this.player.cameraYaw) * Math.cos(this.player.cameraPitch)
        )
        .normalize();
      _throwOrigin.set(this.player.position.x, this.player.position.y + 1.48, this.player.position.z);
      const isBomb = wep.id === 'bomb' || wep.id === 'fire_bomb';
      const isBow = wep.id === 'bow' || wep.id === 'fire_bow';
      const isGun = wep.id === 'musket' || wep.id === 'handgun' || wep.id === 'assault_rifle';
      if (isBomb) {
        _projDir.y += 0.24;
        _projDir.normalize();
        this.palAI.spawnProjectile(
          _throwOrigin,
          _projDir,
          24,
          finalDmg,
          wep.id === 'fire_bomb' ? 'Fire' : 'Ground',
          true,
          stunPower,
          false,
          this.state.playerLevel,
          1,
          {
            radius: 0.34,
            gravity: 14.5,
            aoeRadius: wep.id === 'fire_bomb' ? 4.8 : 3.8,
            aoeColorHex: wep.id === 'fire_bomb' ? '#f97316' : '#facc15',
            shape: 'throw_bomb',
            spinRate: 7,
            life: 3.2,
          }
        );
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

    const hammerRes = this.baseBuilder.hammerStructureNear(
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
      this.showBanner(
        `Building ${pieceName} (${hammerRes.progress}/${hammerRes.required}) — Click [Left Click] or press [F] again to finish!`
      );
    }
    this.persistState();
    this.updateProximityInteractions();
    this.emitHudSnapshot();
    return true;
  }

  private performThrowSphere() {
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
    if (this.mountedPalUid) {
      this.dismountCompanion();
      this.updateProximityInteractions();
      this.emitHudSnapshot();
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
      const partyCount = this.state.pals.filter((p) => p.slot === 'party').length;
      const baseCount = this.state.pals.filter((p) => p.slot === 'base').length;
      const slot: PalInstance['slot'] =
        partyCount < getMaxPartySize(this.state.playerLevel)
          ? 'party'
          : this.baseBuilder.getPalboxPos() && baseCount < 10
          ? 'base'
          : 'box';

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
          `Opened Cage & Freed Champion ${palSpec.name} (Lv.${level}) -> ${slot.toUpperCase()}!`
        );
      }
      this.persistState();
      this.updateProximityInteractions();
      this.emitHudSnapshot();
      return;
    }
    if (this.nearbyStation === 'doorway' && this.nearbyDoorId) {
      const openState = this.baseBuilder.toggleDoor(this.nearbyDoorId);
      soundFX.playUiClick();
      this.showBanner(openState ? 'Door Opened' : 'Door Closed');
      this.persistState();
      this.updateProximityInteractions();
      this.emitHudSnapshot();
      return;
    }
    if (this.nearbyStation === 'campfire' || this.nearbyStation === 'kitchen_stove') {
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
        let recipeLabel = 'Campfire Skewers (x2)';
        if ((this.state.inventory.lamballMutton || 0) > 0) {
          this.state.inventory.lamballMutton -= 1;
          recipeLabel = 'Grilled Mutton (x2)';
        } else if ((this.state.inventory.chikipiPoultry || 0) > 0) {
          this.state.inventory.chikipiPoultry -= 1;
          recipeLabel = 'Roasted Poultry (x2)';
        } else if ((this.state.inventory.apples || 0) > 0) {
          this.state.inventory.apples -= 1;
          recipeLabel = 'Honey Apple Skewers (x2)';
        } else if ((this.state.inventory.mushrooms || 0) > 0) {
          this.state.inventory.mushrooms -= 1;
          recipeLabel = 'Mushroom Skewers (x2)';
        } else {
          this.state.inventory.berries -= 1;
        }
        const stationSt = this.baseBuilder.structures.find(
          (st) =>
            this.baseBuilder.isStructureComplete(st) &&
            st.pieceId === this.nearbyStation &&
            Math.hypot(this.player.position.x - st.x, this.player.position.z - st.z) < 4.5
        );
        const totalSec = this.nearbyStation === 'kitchen_stove' ? 6 : 8;
        const fireHelper = this.state.pals.find(
          (p) =>
            (p.slot === 'base' || p.slot === 'party') &&
            p.hp > 0 &&
            (PAL_SPECIES[p.speciesId]?.workSuitability.kindling ?? 0) > 0
        );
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
        };
        if (fireHelper && this.activeCookStationPos) {
          this.palAI.setCookAssistPos(this.activeCookStationPos);
        }
        soundFX.playUiClick();
        this.showBanner(
          fireHelper
            ? `Cooking ${recipeLabel} — ${fireHelper.nickname} speeds up cooking (2.5x)!`
            : `Cooking ${recipeLabel} (${totalSec}s)...`
        );
        this.persistState();
        this.emitHudSnapshot();
      } else if (koParty && (this.state.inventory.cookedFood || 0) > 0) {
        this.feedOrHealPal(koParty.uid);
      } else {
        this.showBanner('Gather Berries, Apples, Mushrooms, or Meat to cook Skewers!');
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

      // Lay player cleanly on top of the bed mattress facing headboard pillow
      const rot = bedSt.rotY || 0;
      const sinR = Math.sin(rot);
      const cosR = Math.cos(rot);
      this.player.position.set(
        bedSt.x + sinR * 0.14,
        bedSt.y + (bedSt.pieceId === 'luxury_bed' ? 0.62 : 0.56),
        bedSt.z + cosR * 0.14
      );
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
        this.bedSleepTotalSec = 20;
        this.bedSleepTimer = 20;
        this.bedSleepAdvancesNight = true;
        this.bedSleepHourRate = Math.max(0.02, hoursUntilDawn / 20);
        this.showBanner('Sleeping in Bed — Night will finish at 6:00 AM in 20 seconds...');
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
    if (this.nearbyStation === 'drawer') {
      window.dispatchEvent(new CustomEvent('aether-open-station', { detail: 'bag' }));
      return;
    }
    if (this.nearbyStation === 'workbench' || this.nearbyStation === 'chest') {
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
    const nearbyBp = this.baseBuilder.getNearestIncompleteBlueprint(this.player.position, 5.2);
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
        if (spec.mountable === 'flying' && !hasSkySaddle && !hasLandSaddle) {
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
        this.player.mountedMode = mountMode;
        this.player.maxMountJumps = spec.kinematics?.jumpCount ?? (spec.id === 'eikthyrdeer' || spec.id === 'fenglope' ? 2 : 1);
        this.player.mountRunSpeed = spec.kinematics ? THREE.MathUtils.clamp(spec.kinematics.runSpeed / 50, 11, 18) : 13.8;
        this.player.mountSprintSpeed = spec.kinematics ? THREE.MathUtils.clamp(spec.kinematics.rideSprintSpeed / 50, 14, 24) : 17.5;
        this.player.mountJumpVel = spec.kinematics?.jumpPower ? THREE.MathUtils.clamp(spec.kinematics.jumpPower / 74, 11.5, 18.5) : 13.8;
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
            ? 'Double Jump [Space] · Sprint fast · [F] Dismount'
            : 'Sprint fast · [F] Dismount';
        this.showBanner(`Riding ${spec.name}${turbo}! ${modeHint}`);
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

  private onWildPalDefeated(pal: ActiveWorldPal) {
    const xpGain = pal.isAlpha ? 140 : 28 + pal.level * 3;
    this.grantXp(xpGain);
    this.grantCompanionXp(pal.isAlpha ? 110 : 24 + pal.level * 3);
    if (pal.isBossCaveGuardian && pal.isAlpha && this.activeBossCave) {
      const defeated = this.state.defeatedBossCaves ?? [];
      const updated = defeated.includes(this.activeBossCave.id)
        ? defeated
        : [...defeated, this.activeBossCave.id];
      this.state.defeatedBossCaves = updated;
      if (updated.includes('cave_anubis') && updated.includes('cave_mammorest')) {
        this.showBanner('Green Haven Bosses Defeated! New Islands Unlocked on World Map [M]!');
      }
    }
    if (pal.isAlpha) {
      this.showBanner(`Alpha ${PAL_SPECIES[pal.speciesId].name} Defeated! (+${xpGain} XP)`);
    }
    this.persistState();
  }

  private onWildPalCaptured(pal: ActiveWorldPal) {
    const spec = PAL_SPECIES[pal.speciesId];
    const partyCount = this.state.pals.filter((p) => p.slot === 'party').length;
    const baseCount = this.state.pals.filter((p) => p.slot === 'base').length;
    const slot: PalInstance['slot'] =
      partyCount < getMaxPartySize(this.state.playerLevel)
        ? 'party'
        : this.baseBuilder.getPalboxPos() && baseCount < 10
        ? 'base'
        : 'box';
    const passives = rollPalPassives(pal.speciesId, 2);

    const newPal: PalInstance = {
      uid: `pal_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      speciesId: pal.speciesId,
      nickname: pal.isAlpha ? `Alpha ${spec.name}` : spec.name,
      level: pal.level,
      xp: 0,
      stars: 1,
      hp: pal.maxHp,
      maxHp: pal.maxHp,
      attack: Math.max(1, Math.round(pal.attack * getPalAttackMultiplier(passives))),
      defense: pal.defense ?? Math.round((spec.statProfile?.defense ?? 84) * (1 + (pal.level - 1) * 0.08)),
      ivHp: pal.ivHp ?? Math.floor(Math.random() * 101),
      ivAtk: pal.ivAtk ?? Math.floor(Math.random() * 101),
      ivDef: pal.ivDef ?? Math.floor(Math.random() * 101),
      statueLevel: 0,
      trustLevel: 0,
      isAlpha: pal.isAlpha,
      slot,
      sanity: 100,
      hunger: 90,
      passives,
    };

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
      `Captured ${newPal.nickname} (Lv.${newPal.level}) +${captureXp} XP -> Added to ${slot.toUpperCase()}!`
    );
    this.persistState();
    this.emitHudSnapshot();
  }

  private loop = () => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.elapsed += dt;

    if (this.phase === 'title') {
      const tx = -22 + Math.sin(this.elapsed * 0.16) * 3.2;
      const tz = 68 + Math.cos(this.elapsed * 0.12) * 1.8;
      const ty = Math.max(18, this.world.getGroundHeight(tx, tz) + 12);
      _titleCamGoal.set(tx, ty, tz);
      const safeTitleCam = this.physics.resolveCameraPosition(
        _titleCamLook,
        _titleCamGoal,
        this.world,
        this.baseBuilder
      );
      this.rig.camera.position.copy(safeTitleCam);
      this.rig.camera.lookAt(_titleCamLook);
      this.rig.updateAtmosphere(this.rig.camera.position, 'emerald', this.elapsed, dt, 16.4);
      this.world.update(
        this.elapsed,
        dt,
        this.rig.camera.position,
        this.rig.skyUniforms.uSunDir.value,
        this.rig.skyUniforms.uHorizonColor.value,
        this.rig.sunLight.color
      );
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
          // Day 06:00 -> 21:00 = 15 game hours in 40 real min (2400s)
          // Night 21:00 -> 06:00 = 9 game hours in 7 real min (420s, within 5–9 min range)
          const isNightClock = prevHour >= 21 || prevHour < 6;
          const rate = isNightClock ? 9 / 420 : 15 / 2400;
          const nextHour = (prevHour + dt * rate) % 24;
          this.state.gameHourFloat = nextHour;

          // Entering night (21:00) resets sleep tracker
          if (prevHour < 21 && nextHour >= 21) {
            this.state.sleptLastNight = false;
            this.showBanner('Night has fallen (9:00 PM) — Sleep in a Bed to avoid morning tiredness.');
          }
          // Dawn (06:00) without sleeping triggers YOU ARE TIRED
          if (prevHour < 6 && nextHour >= 6 && !this.state.sleptLastNight) {
            this.state.isTired = true;
            this.player.isTired = true;
            soundFX.playCaptureFail();
            this.showBanner('YOU ARE TIRED! You stayed awake all night — Sleep in a Bed to recover speed.');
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

      // Movement input honoring rebindable SettingsManager codes + arrow keys
      let fwd = 0;
      let strafe = 0;
      for (const code of this.keys) {
        if (SettingsManager.isActionCode('moveForward', code) || code === 'ArrowUp') fwd += 1;
        if (SettingsManager.isActionCode('moveBackward', code) || code === 'ArrowDown') fwd -= 1;
        if (SettingsManager.isActionCode('moveRight', code) || code === 'ArrowRight') strafe += 1;
        if (SettingsManager.isActionCode('moveLeft', code) || code === 'ArrowLeft') strafe -= 1;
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
        const lockMove = Boolean(this.pendingTravelTarget || this.sleepingInBed);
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
          const horizSpd = Math.hypot(this.player.velocity.x, this.player.velocity.z);
          this.palAI.setCompanionMountState(
            true,
            this.player.position,
            this.player.yaw,
            this.elapsed,
            horizSpd,
            this.mountedPalUid
          );
        }

        const staminaRegenMult = this.state.playerHunger <= 0 ? 0.5 : 1.0;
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
          Math.hypot(this.player.position.x - palboxPos.x, this.player.position.z - palboxPos.z) <= 35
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
        this.showMissionBanner(
          'completed',
          'Completed',
          'Home Camp Established',
          '[Tab] View Mission Info'
        );
      }

      // Night Exterior Campfire Raid Rule: Raids at night ONLY if no exterior campfire is lit at base
      const exteriorLit = palboxPos ? this.baseBuilder.hasExteriorLitCampfire(palboxPos) : false;
      const baseReadyForRaid =
        Boolean(palboxPos) && (this.state.playerLevel >= 4 || this.baseBuilder.structures.length >= 6);
      if (palboxPos && baseReadyForRaid && !this.raidActive) {
        if (this.rig.isNight && exteriorLit) {
          if (this.raidWarningTimer > 0) {
            this.raidWarningTimer = 0;
            this.showBanner('Exterior Campfire lit — wild beasts keep their distance tonight.');
          }
        } else if (this.raidWarningTimer > 0) {
          this.raidWarningTimer -= dt;
          if (this.raidWarningTimer <= 0) {
            this.raidWarningTimer = 0;
            this.raidTimer = 1350;
            this.raidDurationTimer = 90;
            this.palAI.spawnRaidSquad(palboxPos, this.world, this.state.playerLevel);
            this.raidActive = true;
            soundFX.playCaptureFail();
            this.showBanner('Night Raid! No exterior Campfire is lit at your base!');
          }
        } else if (this.rig.isNight && !exteriorLit) {
          this.raidTimer -= dt * 6;
          if (this.raidTimer <= 0) {
            this.raidWarningTimer = 25;
            soundFX.playUiClick();
            this.showBanner('Warning: No outdoor Campfire lit! Wild beasts approaching camp in 25s!');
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
        this.grantXp(45);
        this.showBanner('Camp Safe! Attackers stopped (+45 XP)');
      } else {
        this.raidActive = raidersLeft;
      }

      // Timed Workbench Crafting + Biped Helper Speedup
      if (this.activeCraftJob) {
        const benchPos = this.getNearestWorkbenchPos();
        const worker = this.craftBenchWorkerUid
          ? this.state.pals.find(
              (p) => p.uid === this.craftBenchWorkerUid && p.hp > 0 && isBipedCrafterSpecies(p.speciesId)
            )
          : undefined;
        let craftRate = 1.0;
        if (worker && benchPos) {
          const hwLv = PAL_SPECIES[worker.speciesId]?.workSuitability.handiwork ?? 1;
          craftRate += 0.5 + hwLv * 0.3;
          this.activeCraftJob.assignedPalUid = worker.uid;
          this.palAI.setWorkbenchCraftState(worker.uid, benchPos);
        } else {
          this.activeCraftJob.assignedPalUid = null;
          this.palAI.setWorkbenchCraftState(null, null);
        }
        this.activeCraftJob.remainingSec = Math.max(0, this.activeCraftJob.remainingSec - dt * craftRate);
        if (this.activeCraftJob.remainingSec <= 0) {
          this.completeActiveCraftJob();
        }
      } else {
        this.palAI.setWorkbenchCraftState(null, null);
      }

      // Timed Campfire / Kitchen Stove Cooking + Fire Pal Kindling Assist (2.5x speed + flame breath)
      if (this.activeCookJob) {
        const fireHelper = this.state.pals.find(
          (p) =>
            (p.slot === 'base' || p.slot === 'party') &&
            p.hp > 0 &&
            (PAL_SPECIES[p.speciesId]?.workSuitability.kindling ?? 0) > 0
        );
        const cookRate = fireHelper ? 2.5 : 1.0;
        this.activeCookJob.assignedPalUid = fireHelper ? fireHelper.uid : null;
        this.palAI.setCookAssistPos(fireHelper && this.activeCookStationPos ? this.activeCookStationPos : null);
        this.activeCookJob.remainingSec = Math.max(0, this.activeCookJob.remainingSec - dt * cookRate);
        if (this.activeCookJob.remainingSec <= 0) {
          const finished = this.activeCookJob;
          const healKo = this.activeCookHealsKo;
          this.activeCookJob = null;
          this.activeCookStationPos = null;
          this.activeCookHealsKo = false;
          this.palAI.setCookAssistPos(null);
          this.state.inventory.cookedFood = (this.state.inventory.cookedFood || 0) + 2;
          soundFX.playHarvest();
          this.grantXp(12);
          this.pushLoot(`+2 ${finished.recipeLabel.replace(' (x2)', '')}`);
          if (healKo) {
            const koParty = this.state.pals.find((p) => p.slot === 'party' && p.hp <= 0);
            if (koParty) this.feedOrHealPal(koParty.uid);
          } else {
            this.showBanner(`Finished cooking ${finished.recipeLabel}!`);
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
        this.cachedBaseBedsCount = this.baseBuilder.getStationsByKind('pal_bed').length;
        this.cachedHasBreedingFarm = this.baseBuilder.getStationsByKind('breeding_farm').length > 0;
        this.cachedNearWarmHeal = this.baseBuilder.structures.some(
          (st) =>
            (st.pieceId === 'campfire' ||
              st.pieceId === 'wooden_bed' ||
              st.pieceId === 'luxury_bed' ||
              st.pieceId === 'sauna') &&
            Math.hypot(st.x - this.player.position.x, st.z - this.player.position.z) <= 10
        );
      }

      this.baseBuilder.update(this.elapsed);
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

      // Breeding Farm pasture egg-laying loop when 2+ Camp Pals live in camp
      if (this.cachedHasBreedingFarm) {
        const aliveBaseWorkers = this.state.pals.filter((p) => p.slot === 'base' && p.hp > 0);
        if (aliveBaseWorkers.length >= 2) {
          this.breedingTimer += dt;
          if (this.breedingTimer >= 36) {
          this.breedingTimer = 0;
          const parentA = aliveBaseWorkers[Math.floor(Math.random() * aliveBaseWorkers.length)];
          const parentB = aliveBaseWorkers[Math.floor(Math.random() * aliveBaseWorkers.length)];
          const specA = PAL_SPECIES[parentA.speciesId];
          const specB = PAL_SPECIES[parentB.speciesId];
          let eggKind: EggKind;
          if (
            specA.element === 'Fire' ||
            specB.element === 'Fire' ||
            specA.element === 'Dragon' ||
            specB.element === 'Dragon'
          ) {
            eggKind = 'flame';
          } else if (
            specA.mountable === 'flying' ||
            specB.mountable === 'flying' ||
            specA.element === 'Electric' ||
            specB.element === 'Electric' ||
            specA.element === 'Dark' ||
            specB.element === 'Dark'
          ) {
            eggKind = 'wind';
          } else if (
            specA.element === 'Ground' ||
            specB.element === 'Ground' ||
            specA.element === 'Ice' ||
            specB.element === 'Ice'
          ) {
            eggKind = 'rocky';
          } else {
            const pool: EggKind[] = ['common', 'wind', 'rocky', 'flame'];
            eggKind = pool[Math.floor(Math.random() * pool.length)];
          }
          const spec = EGG_SPECS[eggKind];
          this.state.inventory[spec.invKey] = (this.state.inventory[spec.invKey] || 0) + 1;
          soundFX.playHarvest();
          this.pushLoot(`+1 ${spec.name} (Breeding Farm)`);
          this.showBanner(
            `${specA.name} & ${specB.name} laid a ${spec.name} at the Breeding Farm! Hatch it in an Egg Incubator.`
          );
          this.scheduleAsyncSave();
          }
        }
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
          this.palAI.syncCompanionStats(p);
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
            if (!attackerMeta?.isAlpha && (attackerMeta?.level ?? 1) <= 10) {
              finalDmg = THREE.MathUtils.clamp(finalDmg, 45, 55);
            }
            if (this.player.isGuarding) {
              finalDmg = Math.max(6, Math.round(finalDmg * 0.3));
              this.palAI.addDamagePopup(this.player.position, 'BLOCKED!', '#38bdf8', 0.95);
            }
            if (this.shield > 0) {
              const absorbed = Math.min(this.shield, finalDmg);
              this.shield -= absorbed;
              finalDmg -= absorbed;
            }
            this.playerIFrameTimer = 0.6;
            this.playerHp = Math.max(0, this.playerHp - finalDmg);
            if (finalDmg > 0) {
              this.palAI.addDamagePopup(this.player.position, `-${finalDmg}`, '#fb7185', 1.08);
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

    this.rig.renderer.render(this.rig.scene, this.rig.camera);

    this.hudEmitTimer += dt;
    const hudInterval = this.captureWobbles.length > 0 || this.buildMode ? 0.08 : 0.24;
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
        if (d < 7.5) nearAnyCave = true;
        if (d < 5.0) {
          this.nearbyStation = 'boss_cave';
          this.nearbyBossCave = p.cfg;
          this.interactionPrompt = `[F] Boss Area: ${p.cfg.bossName} (Lv.${p.cfg.level})`;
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
        if (st.pieceId === 'doorway') {
          this.nearbyStation = 'doorway';
          this.nearbyDoorId = st.id;
          this.interactionPrompt = st.doorOpen ? '[F] Close Door' : '[F] Open Door';
          return;
        }
        if (st.pieceId === 'workbench') {
          this.nearbyStation = 'workbench';
          this.interactionPrompt = '[F] Open Crafting Bench';
          return;
        }
        if (st.pieceId === 'chest') {
          this.nearbyStation = 'chest';
          this.interactionPrompt = '[F] Open Storage & Crafting';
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
          this.interactionPrompt = '[F] Cook Food at Campfire (+2 Skewers / Revive Pet)';
          return;
        }
        if (st.pieceId === 'kitchen_stove') {
          this.nearbyStation = 'kitchen_stove';
          this.interactionPrompt = '[F] Cook at Kitchen Stove (+2 Skewers)';
          return;
        }
        if (st.pieceId === 'wooden_bed' || st.pieceId === 'luxury_bed') {
          this.nearbyStation = 'bed';
          const hr = this.state.gameHourFloat;
          this.interactionPrompt = this.sleepingInBed
            ? `Sleeping in Bed (${Math.ceil(this.bedSleepTimer)}s remaining)...`
            : hr >= 18 || hr < 5.95
            ? '[F] Lie Down & Sleep (Finish Night in 20s)'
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
          this.interactionPrompt = '[F] Open Drawers & Bag';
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

    const nearestBp = this.baseBuilder.getNearestIncompleteBlueprint(this.player.position, 5.2);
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
        if (dist < 420) {
          addMarker(bc.id, `${bc.bossName} Cave`, bc.overworldX, bc.overworldZ, 'boss');
        }
      }
    }
    return markers;
  }

  private computePlayerTemp(biomeKind: BiomeKind): -1 | 0 | 1 {
    const nearFire = this.baseBuilder.structures.some(
      (st) =>
        (st.pieceId === 'campfire' || st.pieceId === 'furnace') &&
        Math.hypot(st.x - this.player.position.x, st.z - this.player.position.z) <= 8
    );
    const hasWarmArmor =
      this.state.ownedGear.includes('pelt_armor') || this.state.ownedGear.includes('metal_armor');
    if (biomeKind === 'frost' || (this.rig.isNight && biomeKind === 'zephyr')) {
      return nearFire || hasWarmArmor ? 0 : -1;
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
      palbox && Math.hypot(this.player.position.x - palbox.x, this.player.position.z - palbox.z) <= 35
    );
    const baseBedsCount = this.baseBuilder.getStationsByKind('pal_bed').length;
    const demolishCand =
      !this.buildMode && this.phase === 'playing'
        ? this.baseBuilder.getDemolishCandidate(this.player.position, this.player.cameraYaw)
        : null;
    const demolishTargetName = demolishCand
      ? BUILD_PIECES.find((b) => b.id === demolishCand.pieceId)?.name ?? null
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
    let tutorialHint: GameHudSnapshot['tutorialHint'] = null;
    if (!this.introActive && this.phase === 'playing') {
      if (this.player.posture === 'sleep') {
        tutorialHint = {
          keys: [postureKey],
          text: 'Stand up or sit down beside the river to survey the Dark Jungle.',
        };
      } else if (!this.state.hasMap) {
        tutorialHint = {
          keys: [interactKey],
          text: 'Pick up your dropped Rolled Map glowing nearby by the riverbank.',
        };
      } else if (!this.state.campFireLit) {
        tutorialHint = {
          keys: [fireKey],
          text: `Gather Wood & Flint [${interactKey}], then spark an exterior Campfire before dark.`,
        };
      } else if (this.state.discoveredShrines.length === 0) {
        tutorialHint = {
          keys: [interactKey],
          text: 'Activate a River Shrine to unlock fast-travel across islands.',
        };
      } else if (!palbox) {
        tutorialHint = {
          keys: [buildKey],
          text: 'Build your Camp Beacon to claim a safe sanctuary.',
        };
      } else if (this.state.statPoints > 0) {
        tutorialHint = {
          keys: [tabKey],
          text: 'Spend Status Points to prepare for rescuing your 3 kidnapped friends.',
        };
      } else if (this.getTotalSpheres() === 0 && !this.isNearWorkbench()) {
        tutorialHint = {
          keys: [buildKey],
          text: 'Build a Workbench to craft Capture Orbs & weapons.',
        };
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

    let nearbyBlueprintScreen: GameHudSnapshot['nearbyBlueprintScreen'] = null;
    if (this.phase === 'playing') {
      const nearestBp = this.baseBuilder.getNearestIncompleteBlueprint(this.player.position, 6.2);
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
            required: nearestBp.buildRequired ?? 4,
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
      demolishTargetName,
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
