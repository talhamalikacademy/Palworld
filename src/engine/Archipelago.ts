import * as THREE from 'three';
import {
  BOSS_CAVES,
  BossCaveConfig,
  EGG_SPECS,
  EggKind,
  ISLANDS,
  Inventory,
  IslandConfig,
  IslandId,
  MerchantOffer,
  PalSpeciesId,
  SHRINE_CONFIGS,
  STRANGER_CAMPS,
  getCoreIslandCoords,
} from '../types/aether';
import {
  getBarkBumpTexture,
  getBarkTexture,
  getGrassBladeTexture,
  getRockAlbedoTexture,
  getRockBumpTexture,
  getStoneRuinTexture,
  getTerrainBumpTexture,
  getTerrainDetailTexture,
} from './Textures';
import { BoxCollider, CylinderCollider } from './PhysicsWorld';
import { PalVisualRig, animatePalRig, createPalVisualRig } from './PalFactory';
import {
  DESERT_OASIS_X,
  DESERT_OASIS_Z,
  FROST_LAKE_X,
  FROST_LAKE_Z,
  GOLD_MOUNTAIN_X,
  GOLD_MOUNTAIN_Z,
  OASIS_SANCTUARY_X,
  OASIS_SANCTUARY_Z,
  REDROCK_MESAS,
  SAKURA_CRATERS,
  SLANTED_SPIRE_X,
  SLANTED_SPIRE_Z,
  VOLCANO_X,
  VOLCANO_Z,
  WATERFALL_RANCH_X,
  WATERFALL_RANCH_Z,
  WORLD_TRAIL_SEGMENTS,
  fbm2D,
  getBiomeWeights,
  getIslandAtWorldPos,
  getMarshMask,
  getTrailMask,
  isMagmaVein,
  isSakuraBeachSand,
  isSakuraZone,
  sampleContinentGroundHeight,
} from './worldTerrain';

export interface UpdraftZone {
  x: number;
  y: number;
  z: number;
  radius: number;
  topY: number;
  liftForce: number;
  isTornado?: boolean;
  mesh: THREE.Object3D;
}

export interface HarvestNode {
  id: string;
  name: string;
  kind: 'wood' | 'stone' | 'aetherShard' | 'berries' | 'apples' | 'mushrooms';
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  cooldown: number;
  shakeTimer: number;
  vanishTimer?: number;
  radius?: number;
  chunkKey?: string;
  mesh: THREE.Object3D;
}

export interface ShrineObject {
  id: string;
  name: string;
  islandId: IslandId;
  x: number;
  y: number;
  z: number;
  discovered: boolean;
  group: THREE.Group;
  beamMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  crystalMesh: THREE.Mesh;
}

export interface StrangerJailObject {
  campId: string;
  name: string;
  x: number;
  y: number;
  z: number;
  rewardSpeciesId: PalSpeciesId;
  rewardLevel: number;
  opened: boolean;
  group: THREE.Group;
  barsGroup: THREE.Group;
  beaconMesh: THREE.Mesh;
  captiveRig: PalVisualRig;
}

export interface WorldChestObject {
  id: string;
  x: number;
  y: number;
  z: number;
  opened: boolean;
  lidMesh: THREE.Mesh;
  beaconMesh: THREE.Mesh;
}

export interface WorldEggObject {
  id: string;
  kind: EggKind;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  group: THREE.Group;
  eggMesh: THREE.Mesh;
}

interface SwimmingFishAgent {
  cx: number;
  cz: number;
  radius: number;
  speed: number;
  phase: number;
  depth: number;
  color: THREE.Color;
}

function hash2D(x: number, z: number): number {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

export interface CaveRoofVolume {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  ceilingY: number;
}

export interface WalkableDeck {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  rotY: number;
  startY: number;
  endY: number;
}

export interface InteriorZone {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  ceilingY: number;
}

export interface GuideNpcObject {
  id: string;
  name: string;
  role: string;
  villageName?: string;
  personality?: 'friendly' | 'merchant' | 'stern' | 'scholar';
  isMerchant?: boolean;
  greetingLine?: string;
  conversationLine?: string;
  x: number;
  y: number;
  z: number;
  dialogue: string;
  nextGoal: string;
  offers?: MerchantOffer[];
  mesh: THREE.Group;
  haloMesh: THREE.Mesh;
}

export interface BossCavePortal {
  cfg: BossCaveConfig;
  x: number;
  y: number;
  z: number;
  exitX: number;
  exitY: number;
  exitZ: number;
  entranceGroup: THREE.Group;
  arenaGroup: THREE.Group;
  portalRing: THREE.Mesh;
  exitRing: THREE.Mesh;
}

export interface WorldPickup {
  id: string;
  kind: 'map' | 'stick' | 'flint' | 'friend_bag' | 'travel_ball' | 'supply_crate' | 'gold_pouch';
  label: string;
  goldAmount?: number;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  vanishTimer?: number;
  mesh: THREE.Group;
  beacon?: THREE.Mesh;
}

interface SparkleBurst {
  group: THREE.Group;
  velocities: THREE.Vector3[];
  age: number;
  duration: number;
}

export type OuterRegionId = 'emerald_outer' | 'frostcrown' | 'cinderpeak' | 'sunspire_desert';

interface RegionBundle {
  id: OuterRegionId;
  group: THREE.Group;
  terrainChunks: { cx: number; cz: number; mesh: THREE.Mesh }[];
  staticColliders: CylinderCollider[];
  buildingColliders: BoxCollider[];
  buildingCamBoxes: BoxCollider[];
  walkableDecks: WalkableDeck[];
  interiorZones: InteriorZone[];
  caveRoofVolumes: CaveRoofVolume[];
  harvestNodes: HarvestNode[];
  shrines: ShrineObject[];
  strangerJails: StrangerJailObject[];
  worldChests: WorldChestObject[];
  worldEggs: WorldEggObject[];
  worldPickups: WorldPickup[];
  guideNpcs: GuideNpcObject[];
  bossCavePortals: BossCavePortal[];
  turbineRotors: THREE.Object3D[];
  hasWorldTreeParticles: boolean;
  state: 'loading' | 'loaded';
}

interface RegionTask {
  region: OuterRegionId;
  run: () => void;
}

interface StreamedTerrainChunk {
  key: string;
  cx: number;
  cz: number;
  mesh: THREE.Mesh;
  heights: Float32Array;
  propGroup: THREE.Group;
  colliders: CylinderCollider[];
}

// Pre-allocated scratch colors for zero-GC terrain chunk vertex generation
const _colWetSand = new THREE.Color(0x9b8763);
const _colSand = new THREE.Color(0xd5be93);
const _colSakura = new THREE.Color(0xd99fb6);
const _colGrass = new THREE.Color(0x4f8434);
const _colLush = new THREE.Color(0x245620);
const _colDryMeadow = new THREE.Color(0x88923a);
const _colSoilPatch = new THREE.Color(0x6e5538);
const _colZephyr = new THREE.Color(0x41764c);
const _colDirtPath = new THREE.Color(0x886742);
const _colSlate = new THREE.Color(0x161922);
const _colBasalt = new THREE.Color(0x12141b);
const _colEmber = new THREE.Color(0x472d34);
const _colMagma = new THREE.Color(0xe0401c);
const _colSnow = new THREE.Color(0xedf2f7);
const _colIce = new THREE.Color(0x88c2ea);
const _colDesertGold = new THREE.Color(0xd1b689);
const _colDesertDune = new THREE.Color(0xb69160);
const _colJade = new THREE.Color(0x2f6a3e);
const _colJadeDeep = new THREE.Color(0x1b4b29);
const _colTwilight = new THREE.Color(0x5c4282);
const _colTwilightMoss = new THREE.Color(0x3c2e60);
const _colMarshBlend = new THREE.Color(0x4b917c);
const _tmpCol = new THREE.Color();
const _biomeCol = new THREE.Color();
const _cEmerald = new THREE.Color();
const _cZephyr = new THREE.Color();
const _cCinder = new THREE.Color();
const _cFrost = new THREE.Color();
const _cDesert = new THREE.Color();
const _cJade = new THREE.Color();
const _cTwilight = new THREE.Color();
const _rockCol = new THREE.Color();
const _streamAxisY = new THREE.Vector3(0, 1, 0);
const _streamTmpVec = new THREE.Vector3();

function markSharedGeo<T extends THREE.BufferGeometry>(geo: T): T {
  geo.userData.sharedGeo = true;
  return geo;
}

const STREAM_SHARED_GEOS = {
  archPillar: markSharedGeo(new THREE.BoxGeometry(1.4, 5.2, 1.4)),
  archLintel: markSharedGeo(new THREE.BoxGeometry(6.8, 1.1, 1.7)),
  cottageBody: markSharedGeo(new THREE.BoxGeometry(5.6, 3.8, 4.8)),
  cottageRoof: markSharedGeo(new THREE.ConeGeometry(4.6, 2.6, 4)),
  cottageChimney: markSharedGeo(new THREE.BoxGeometry(0.95, 2.4, 0.95)),
  cottageDoor: markSharedGeo(new THREE.BoxGeometry(1.15, 2.2, 0.16)),
  cottageWin: markSharedGeo(new THREE.BoxGeometry(0.85, 0.85, 0.15)),
  boulder: markSharedGeo(new THREE.DodecahedronGeometry(1.0, 1)),
  spire: markSharedGeo(new THREE.ConeGeometry(1.6, 1.0, 6)),
  treeTrunk: markSharedGeo(new THREE.CylinderGeometry(0.24, 0.48, 5.6, 8)),
  tier0: markSharedGeo(new THREE.ConeGeometry(2.35, 2.55, 8)),
  tier1: markSharedGeo(new THREE.ConeGeometry(1.95, 2.35, 8)),
  tier2: markSharedGeo(new THREE.ConeGeometry(1.48, 2.05, 8)),
  tier3: markSharedGeo(new THREE.ConeGeometry(0.95, 1.75, 8)),
};

export class Archipelago {
  public readonly group = new THREE.Group();
  public readonly updrafts: UpdraftZone[] = [];
  public readonly harvestNodes: HarvestNode[] = [];
  public readonly shrines: ShrineObject[] = [];
  public readonly strangerJails: StrangerJailObject[] = [];
  public readonly worldChests: WorldChestObject[] = [];
  public readonly worldEggs: WorldEggObject[] = [];
  public readonly worldPickups: WorldPickup[] = [];
  public readonly staticColliders: CylinderCollider[] = [];
  public readonly buildingColliders: BoxCollider[] = [];
  public readonly buildingCamBoxes: BoxCollider[] = [];
  public readonly interiorZones: InteriorZone[] = [];
  public readonly guideNpcs: GuideNpcObject[] = [];
  public readonly caveRoofVolumes: CaveRoofVolume[] = [];
  public readonly walkableDecks: WalkableDeck[] = [];
  public readonly bossCavePortals: BossCavePortal[] = [];
  private pickupGroup = new THREE.Group();
  private colliderGrid = new Map<string, CylinderCollider[]>();
  private harvestColliderMap = new Map<string, CylinderCollider>();
  private pickupColliderMap = new Map<string, CylinderCollider>();
  private collectedPickupIds = new Set<string>();
  private turbineRotors: THREE.Object3D[] = [];
  private fishMesh: THREE.InstancedMesh | null = null;
  private fishAgents: SwimmingFishAgent[] = [];
  private fishDummy = new THREE.Object3D();
  private oceanUniforms: {
    uTime: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uHorizonColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
  };
  private lavaUniforms: { uTime: { value: number } };
  private grassUniforms: { uTime: { value: number } };
  private worldTreeParticles: THREE.Points | null = null;
  private oasisWaterfalls: { streaks: THREE.Mesh[]; foam: THREE.Mesh; ringA: THREE.Mesh; ringB: THREE.Mesh }[] = [];
  private westernWaterfalls: {
    streaks: THREE.Mesh[];
    foam: THREE.Mesh;
    ringA: THREE.Mesh;
    ringB: THREE.Mesh;
    topY: number;
    dropH: number;
  }[] = [];
  private oasisFountainJet: THREE.Mesh | null = null;
  private oasisFountainRing: THREE.Mesh | null = null;
  private oasisStrollers: {
    npc: GuideNpcObject;
    homeX: number;
    homeZ: number;
    rx: number;
    rz: number;
    phase: number;
    speed: number;
    baseY: number;
  }[] = [];
  private sparkleBursts: SparkleBurst[] = [];
  private updateTick = 0;
  private oceanMesh: THREE.Mesh | null = null;
  private terrainMat!: THREE.MeshStandardMaterial;
  private terrainChunks: { cx: number; cz: number; mesh: THREE.Mesh }[] = [];
  private terrainGridHeights: Float32Array | null = null;
  private streamedChunks = new Map<string, StreamedTerrainChunk>();
  private lastStreamCenterKey = '';
  private streamChunkCooldown = 0;
  private readonly streamChunkSize = 220;
  private readonly streamChunkSegs = 26;
  private readonly starterChunkW = 560;
  private readonly starterChunkD = 560;
  private readonly starterChunkCX = 0;
  private readonly starterChunkCZ = -40;
  private readonly terrainSegX = 140;
  private readonly terrainSegZ = 140;
  private outerWorldBuilt = false;
  private outerStreamedEnabled = true;
  private lowSpecMode = false;
  private loadedRegions = new Set<OuterRegionId>();
  private regionBundles = new Map<OuterRegionId, RegionBundle>();
  private pendingRegionTasks: RegionTask[] = [];
  private completedRegionsThisFrame = false;
  private builtRegionTaskThisFrame = false;
  private activeBuildRegion: RegionBundle | null = null;
  private nextHarvestNodeSeq = 0;
  private skyIslandsGroup: THREE.Group | null = null;
  private streamLeafMatCache = new Map<number, THREE.MeshStandardMaterial>();
  private sharedObsidianSpireMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b2e,
    roughness: 0.42,
    metalness: 0.35,
  });
  private sharedStreamWoodMat = new THREE.MeshStandardMaterial({
    map: getBarkTexture(),
    bumpMap: getBarkBumpTexture(),
    bumpScale: 0.25,
    roughness: 0.92,
  });
  private sharedStreamStoneMat = new THREE.MeshStandardMaterial({
    map: getRockAlbedoTexture(),
    bumpMap: getRockBumpTexture(),
    bumpScale: 0.36,
    color: 0x181b24,
    roughness: 0.9,
  });
  private sharedStreamRuinMat = new THREE.MeshStandardMaterial({
    map: getStoneRuinTexture(),
    color: 0x8b949e,
    roughness: 0.89,
  });
  private sharedCottageWallMat = new THREE.MeshStandardMaterial({ color: 0xe7dec8, roughness: 0.86 });
  private sharedCottageRoofMat = new THREE.MeshStandardMaterial({ color: 0x7c3e26, roughness: 0.84 });
  private sharedCottageTimberMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 });
  private sharedWindowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
    roughness: 0.3,
  });

  // Shared Shrine materials so 110 statues render with minimal WebGL state changes
  private shrineCrystalLockedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.75,
    roughness: 0.2,
    metalness: 0.4,
  });
  private shrineCrystalOpenMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.45,
    roughness: 0.2,
    metalness: 0.4,
  });
  private shrineBeamLockedMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private shrineBeamOpenMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.46,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private shrineRingLockedMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
  });
  private shrineRingOpenMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });

  constructor(scene: THREE.Scene, sunDir: THREE.Vector3) {
    this.oceanUniforms = {
      uTime: { value: 0 },
      uSunDir: { value: sunDir.clone() },
      uHorizonColor: { value: new THREE.Color(0xaad8f5) },
      uSunColor: { value: new THREE.Color(0xfff1da) },
    };
    this.lavaUniforms = {
      uTime: { value: 0 },
    };
    this.grassUniforms = {
      uTime: { value: 0 },
    };

    this.buildOcean();
    this.buildAllIslands(false);
    this.buildSkyIslandsAndHorizonTree();
    // Pre-build only the immediate 3x3 chunk ring around spawn so startup is instant
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        this.buildSingleStreamedChunk(dx, dz);
      }
    }
    this.buildEmeraldRuinsLandmarks();
    this.buildWesternWaterfallRanch();
    this.buildWesternSlantedSpireCanyon();
    this.buildGoldenSandstoneBossMountain();
    this.buildCastlesAndVillages(false);
    this.buildCaves(false);
    this.buildBossCaves(false);
    this.buildShrines(false);
    this.buildStrangerJails(false);
    this.buildWorldChests(false);
    this.buildWildEggs(false);
    this.buildSwimmingFish();
    this.buildFoliageAndRocks(false);
    this.buildHarvestNodes(false);
    this.group.add(this.pickupGroup);
    this.initSurvivalPickups(424242, []);
    this.rebuildColliderGrid();

    scene.add(this.group);
  }

  public setStreamingQuality(lowSpec: boolean) {
    this.lowSpecMode = lowSpec;
  }

  public getOuterRegionForCoords(x: number, z: number): OuterRegionId {
    const frostC = getCoreIslandCoords('frostcrown', 600, -7800);
    if (Math.hypot(x - frostC.x, z - frostC.z) < 3600) return 'frostcrown';
    const cinderC = getCoreIslandCoords('cinderpeak', -7600, 6200);
    if (Math.hypot(x - cinderC.x, z - cinderC.z) < 3600) return 'cinderpeak';
    const desertC = getCoreIslandCoords('sunspire_desert', 8200, -2200);
    if (Math.hypot(x - desertC.x, z - desertC.z) < 3600) return 'sunspire_desert';
    return 'emerald_outer';
  }

  public isRegionLoaded(region: OuterRegionId): boolean {
    const b = this.regionBundles.get(region);
    return Boolean(b && b.state === 'loaded');
  }

  private getStreamLeafMat(hex: number): THREE.MeshStandardMaterial {
    let mat = this.streamLeafMatCache.get(hex);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.86 });
      this.streamLeafMatCache.set(hex, mat);
    }
    return mat;
  }

  private addSceneObj(obj: THREE.Object3D) {
    if (this.activeBuildRegion) {
      this.activeBuildRegion.group.add(obj);
    } else {
      this.group.add(obj);
    }
  }

  private registerStaticCollider(c: CylinderCollider, insertIncremental = Boolean(this.activeBuildRegion)) {
    this.staticColliders.push(c);
    if (this.activeBuildRegion) {
      this.activeBuildRegion.staticColliders.push(c);
    }
    if (insertIncremental) {
      this.insertColliderToGrid(c);
    }
  }

  private registerBuildingBox(box: BoxCollider, camOnly = false) {
    if (!camOnly) {
      this.buildingColliders.push(box);
      if (this.activeBuildRegion) this.activeBuildRegion.buildingColliders.push(box);
    }
    this.buildingCamBoxes.push(box);
    if (this.activeBuildRegion) this.activeBuildRegion.buildingCamBoxes.push(box);
  }

  private registerWalkableDeck(deck: WalkableDeck) {
    this.walkableDecks.push(deck);
    if (this.activeBuildRegion) this.activeBuildRegion.walkableDecks.push(deck);
  }

  private registerInteriorZone(zone: InteriorZone) {
    this.interiorZones.push(zone);
    if (this.activeBuildRegion) this.activeBuildRegion.interiorZones.push(zone);
  }

  private registerCaveRoof(cv: CaveRoofVolume) {
    this.caveRoofVolumes.push(cv);
    if (this.activeBuildRegion) this.activeBuildRegion.caveRoofVolumes.push(cv);
  }

  private registerHarvestNode(node: HarvestNode) {
    this.harvestNodes.push(node);
    if (this.activeBuildRegion) this.activeBuildRegion.harvestNodes.push(node);
  }

  private registerShrine(s: ShrineObject) {
    this.shrines.push(s);
    if (this.activeBuildRegion) this.activeBuildRegion.shrines.push(s);
  }

  private registerStrangerJail(j: StrangerJailObject) {
    this.strangerJails.push(j);
    if (this.activeBuildRegion) this.activeBuildRegion.strangerJails.push(j);
  }

  private registerWorldChest(ch: WorldChestObject) {
    this.worldChests.push(ch);
    if (this.activeBuildRegion) this.activeBuildRegion.worldChests.push(ch);
  }

  private registerWorldEgg(eg: WorldEggObject) {
    this.worldEggs.push(eg);
    if (this.activeBuildRegion) this.activeBuildRegion.worldEggs.push(eg);
  }

  private registerGuideNpc(npc: GuideNpcObject) {
    this.guideNpcs.push(npc);
    if (this.activeBuildRegion) this.activeBuildRegion.guideNpcs.push(npc);
  }

  private registerBossCavePortal(p: BossCavePortal) {
    this.bossCavePortals.push(p);
    if (this.activeBuildRegion) this.activeBuildRegion.bossCavePortals.push(p);
  }

  private registerTerrainChunk(entry: { cx: number; cz: number; mesh: THREE.Mesh }) {
    this.terrainChunks.push(entry);
    if (this.activeBuildRegion) this.activeBuildRegion.terrainChunks.push(entry);
  }

  private registerTurbineRotor(r: THREE.Object3D) {
    this.turbineRotors.push(r);
    if (this.activeBuildRegion) this.activeBuildRegion.turbineRotors.push(r);
  }

  private belongsToOuterRegion(x: number, z: number, region?: OuterRegionId): boolean {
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

  private disposeRegionObject(obj: THREE.Object3D) {
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry && !mesh.geometry.userData?.sharedGeo) {
        mesh.geometry.dispose();
      }
    });
  }

  private enqueueRegion(region: OuterRegionId) {
    if (this.regionBundles.has(region)) return;
    const bundle: RegionBundle = {
      id: region,
      group: new THREE.Group(),
      terrainChunks: [],
      staticColliders: [],
      buildingColliders: [],
      buildingCamBoxes: [],
      walkableDecks: [],
      interiorZones: [],
      caveRoofVolumes: [],
      harvestNodes: [],
      shrines: [],
      strangerJails: [],
      worldChests: [],
      worldEggs: [],
      worldPickups: [],
      guideNpcs: [],
      bossCavePortals: [],
      turbineRotors: [],
      hasWorldTreeParticles: false,
      state: 'loading',
    };
    bundle.group.name = `region_${region}`;
    this.group.add(bundle.group);
    this.regionBundles.set(region, bundle);
    this.loadedRegions.add(region);

    const runStep = (fn: () => void) => {
      this.pendingRegionTasks.push({
        region,
        run: () => {
          const b = this.regionBundles.get(region);
          if (!b) return;
          this.activeBuildRegion = b;
          try {
            fn();
          } finally {
            this.activeBuildRegion = null;
          }
        },
      });
    };

    if (region === 'emerald_outer') {
      const quads: [number, number][] = [
        [-925, -925],
        [925, -925],
        [-925, 825],
        [925, 825],
      ];
      for (const [qx, qz] of quads) {
        runStep(() => this.buildEmeraldHorizonQuadrant(qx, qz));
      }
      runStep(() => this.buildZephyrWindTurbines());
      runStep(() => this.buildEasternCitadel());
      runStep(() => this.buildSakuraShrineVillage());
      runStep(() => this.buildCoralTideResortCove());
      runStep(() => this.buildCascadeGorgeFortress());
      runStep(() => this.buildGoldenpineAnubisPeaksAndVillage());
      runStep(() => this.buildCrimsonCanyonOutpost());
      runStep(() => this.buildWestbridgeStockade());
      runStep(() => this.buildTurquoiseMarshVillage());
      runStep(() => this.buildOasisCanyonSanctuary());
      runStep(() => this.buildRedrockCoalMesas());
    } else if (region === 'frostcrown') {
      runStep(() => this.buildRegionHorizonTerrain(region));
      runStep(() => this.buildFrostcrownWorldTree());
      runStep(() => this.buildFrostCrystalSpires());
      runStep(() => this.buildRegionVillage('frostcrown', 'main'));
      runStep(() => this.buildRegionVillage('frostcrown', 'outpost'));
    } else if (region === 'cinderpeak') {
      runStep(() => this.buildRegionHorizonTerrain(region));
      runStep(() => this.buildCinderpeakVolcanoDetails());
      runStep(() => this.buildRegionVillage('cinderpeak', 'main'));
    } else if (region === 'sunspire_desert') {
      runStep(() => this.buildRegionHorizonTerrain(region));
      runStep(() => this.buildSunspirePyramid());
      runStep(() => this.buildRegionVillage('sunspire_desert', 'main'));
      runStep(() => this.buildRegionVillage('sunspire_desert', 'outpost'));
    }

    runStep(() => this.buildCaves(true, region));
    runStep(() => this.buildBossCaves(true, region));
    runStep(() => this.buildShrines(true, region));
    runStep(() => this.buildStrangerJails(true, region));
    runStep(() => this.buildWorldChests(true, region));
    runStep(() => this.buildWildEggs(true, region));
    runStep(() => this.buildFoliageAndRocks(true, region));
    runStep(() => this.buildHarvestNodes(true, region));
    runStep(() => {
      const b = this.regionBundles.get(region);
      if (b) {
        b.state = 'loaded';
        this.completedRegionsThisFrame = true;
      }
    });
  }

  private unloadRegion(region: OuterRegionId) {
    const bundle = this.regionBundles.get(region);
    if (!bundle) return;

    this.pendingRegionTasks = this.pendingRegionTasks.filter((t) => t.region !== region);
    this.group.remove(bundle.group);
    this.disposeRegionObject(bundle.group);

    for (let i = 0; i < bundle.staticColliders.length; i++) {
      this.removeColliderFromGrid(bundle.staticColliders[i]);
    }

    if (bundle.staticColliders.length > 0) {
      const colSet = new Set(bundle.staticColliders);
      this.filterArrayInPlace(this.staticColliders, (c) => !colSet.has(c));
    }
    if (bundle.buildingColliders.length > 0) {
      const set = new Set(bundle.buildingColliders);
      this.filterArrayInPlace(this.buildingColliders, (b) => !set.has(b));
    }
    if (bundle.buildingCamBoxes.length > 0) {
      const set = new Set(bundle.buildingCamBoxes);
      this.filterArrayInPlace(this.buildingCamBoxes, (b) => !set.has(b));
    }
    if (bundle.walkableDecks.length > 0) {
      const set = new Set(bundle.walkableDecks);
      this.filterArrayInPlace(this.walkableDecks, (d) => !set.has(d));
    }
    if (bundle.interiorZones.length > 0) {
      const set = new Set(bundle.interiorZones);
      this.filterArrayInPlace(this.interiorZones, (z) => !set.has(z));
    }
    if (bundle.caveRoofVolumes.length > 0) {
      const set = new Set(bundle.caveRoofVolumes);
      this.filterArrayInPlace(this.caveRoofVolumes, (cv) => !set.has(cv));
    }
    if (bundle.harvestNodes.length > 0) {
      const set = new Set(bundle.harvestNodes);
      for (let i = 0; i < bundle.harvestNodes.length; i++) {
        this.harvestColliderMap.delete(bundle.harvestNodes[i].id);
      }
      this.filterArrayInPlace(this.harvestNodes, (n) => !set.has(n));
    }
    if (bundle.shrines.length > 0) {
      const set = new Set(bundle.shrines);
      this.filterArrayInPlace(this.shrines, (s) => !set.has(s));
    }
    if (bundle.strangerJails.length > 0) {
      const set = new Set(bundle.strangerJails);
      this.filterArrayInPlace(this.strangerJails, (j) => !set.has(j));
    }
    if (bundle.worldChests.length > 0) {
      const set = new Set(bundle.worldChests);
      this.filterArrayInPlace(this.worldChests, (c) => !set.has(c));
    }
    if (bundle.worldEggs.length > 0) {
      const set = new Set(bundle.worldEggs);
      this.filterArrayInPlace(this.worldEggs, (e) => !set.has(e));
    }
    if (bundle.worldPickups.length > 0) {
      const set = new Set(bundle.worldPickups);
      this.filterArrayInPlace(this.worldPickups, (p) => !set.has(p));
    }
    if (bundle.guideNpcs.length > 0) {
      const set = new Set(bundle.guideNpcs);
      this.filterArrayInPlace(this.guideNpcs, (n) => !set.has(n));
    }
    if (bundle.bossCavePortals.length > 0) {
      const set = new Set(bundle.bossCavePortals);
      this.filterArrayInPlace(this.bossCavePortals, (p) => !set.has(p));
    }
    if (bundle.terrainChunks.length > 0) {
      const set = new Set(bundle.terrainChunks);
      this.filterArrayInPlace(this.terrainChunks, (ch) => !set.has(ch));
    }
    if (bundle.turbineRotors.length > 0) {
      const set = new Set(bundle.turbineRotors);
      this.filterArrayInPlace(this.turbineRotors, (r) => !set.has(r));
    }
    if (bundle.hasWorldTreeParticles) {
      this.worldTreeParticles = null;
    }
    if (region === 'emerald_outer') {
      this.oasisWaterfalls = [];
      this.oasisStrollers = [];
      this.oasisFountainJet = null;
      this.oasisFountainRing = null;
    }

    this.regionBundles.delete(region);
    this.loadedRegions.delete(region);
  }

  private filterArrayInPlace<T>(arr: T[], keep: (item: T) => boolean) {
    let write = 0;
    for (let i = 0; i < arr.length; i++) {
      if (keep(arr[i])) {
        arr[write++] = arr[i];
      }
    }
    arr.length = write;
  }

  public queueRegionForCoords(px: number, pz: number) {
    if (Math.abs(pz - 48000) < 350) return;
    const frostC = getCoreIslandCoords('frostcrown', 600, -7800);
    const cinderC = getCoreIslandCoords('cinderpeak', -7600, 6200);
    const desertC = getCoreIslandCoords('sunspire_desert', 8200, -2200);

    if (Math.hypot(px, pz) >= 160 && Math.hypot(px, pz + 300) < 4200) {
      this.enqueueRegion('emerald_outer');
    }
    if (Math.hypot(px - frostC.x, pz - frostC.z) < 4200) {
      this.enqueueRegion('frostcrown');
    }
    if (Math.hypot(px - cinderC.x, pz - cinderC.z) < 4200) {
      this.enqueueRegion('cinderpeak');
    }
    if (Math.hypot(px - desertC.x, pz - desertC.z) < 4200) {
      this.enqueueRegion('sunspire_desert');
    }
  }

  public ensureDistantWorldLoaded(px: number, pz: number, force = false): boolean {
    // Never unload/churn overworld regions while fighting inside an isolated Boss Cave Arena
    if (Math.abs(pz - 48000) < 350 && !force) return false;

    this.completedRegionsThisFrame = false;
    this.builtRegionTaskThisFrame = false;

    const frostC = getCoreIslandCoords('frostcrown', 600, -7800);
    const cinderC = getCoreIslandCoords('cinderpeak', -7600, 6200);
    const desertC = getCoreIslandCoords('sunspire_desert', 8200, -2200);

    const dEmerald = Math.hypot(px, pz + 300);
    const dFrost = Math.hypot(px - frostC.x, pz - frostC.z);
    const dCinder = Math.hypot(px - cinderC.x, pz - cinderC.z);
    const dDesert = Math.hypot(px - desertC.x, pz - desertC.z);

    // 1. Unload distant regions beyond 5 km behind the player so memory & load stay near zero
    if (Math.abs(pz - 48000) >= 350) {
      if (this.regionBundles.has('emerald_outer') && dEmerald > 5000) {
        this.unloadRegion('emerald_outer');
      }
      if (this.regionBundles.has('frostcrown') && dFrost > 5000) {
        this.unloadRegion('frostcrown');
      }
      if (this.regionBundles.has('cinderpeak') && dCinder > 5000) {
        this.unloadRegion('cinderpeak');
      }
      if (this.regionBundles.has('sunspire_desert') && dDesert > 5000) {
        this.unloadRegion('sunspire_desert');
      }
    }

    // 2. Enqueue regions within 3.8 km - 4.2 km (keep immediate spawn radius < 160m hitch-free)
    const originDist = Math.hypot(px, pz);
    if ((force || originDist >= 160) && dEmerald < 4200) {
      this.enqueueRegion('emerald_outer');
    }
    if (dFrost < 4200) {
      this.enqueueRegion('frostcrown');
    }
    if (dCinder < 4200) {
      this.enqueueRegion('cinderpeak');
    }
    if (dDesert < 4200) {
      this.enqueueRegion('sunspire_desert');
    }

    // 3. Execute synchronously ONLY for targeted teleport/save-restore; otherwise budget <= 3.0 ms per frame!
    if (force) {
      const targetRegion =
        dFrost < 4200
          ? 'frostcrown'
          : dCinder < 4200
          ? 'cinderpeak'
          : dDesert < 4200
          ? 'sunspire_desert'
          : 'emerald_outer';
      if (targetRegion) {
        this.enqueueRegion(targetRegion);
        for (let i = 0; i < this.pendingRegionTasks.length; i++) {
          const task = this.pendingRegionTasks[i];
          if (task.region === targetRegion) {
            task.run();
            this.pendingRegionTasks.splice(i, 1);
            i--;
          }
        }
        this.lastStreamCenterKey = '';
        this.updateStreamedChunks(px, pz, true);
      }
    } else if (this.pendingRegionTasks.length > 0) {
      const t0 = performance.now();
      let ran = 0;
      while (this.pendingRegionTasks.length > 0 && (ran === 0 || performance.now() - t0 < 2.8)) {
        const task = this.pendingRegionTasks.shift()!;
        task.run();
        this.builtRegionTaskThisFrame = true;
        ran++;
      }
    }

    return this.completedRegionsThisFrame;
  }

  public didWorkThisFrame(): boolean {
    return this.builtRegionTaskThisFrame;
  }

  private insertColliderToGrid(c: CylinderCollider) {
    const cell = 16;
    const r = c.radius + 0.5;
    const minGx = Math.floor((c.x - r) / cell);
    const maxGx = Math.floor((c.x + r) / cell);
    const minGz = Math.floor((c.z - r) / cell);
    const maxGz = Math.floor((c.z + r) / cell);
    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gz = minGz; gz <= maxGz; gz++) {
        const key = `${gx},${gz}`;
        let arr = this.colliderGrid.get(key);
        if (!arr) {
          arr = [];
          this.colliderGrid.set(key, arr);
        }
        arr.push(c);
      }
    }
  }

  private removeColliderFromGrid(c: CylinderCollider) {
    const cell = 16;
    const r = c.radius + 0.5;
    const minGx = Math.floor((c.x - r) / cell);
    const maxGx = Math.floor((c.x + r) / cell);
    const minGz = Math.floor((c.z - r) / cell);
    const maxGz = Math.floor((c.z + r) / cell);
    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gz = minGz; gz <= maxGz; gz++) {
        const key = `${gx},${gz}`;
        const arr = this.colliderGrid.get(key);
        if (!arr) continue;
        const idx = arr.indexOf(c);
        if (idx !== -1) {
          arr[idx] = arr[arr.length - 1];
          arr.pop();
          if (arr.length === 0) {
            this.colliderGrid.delete(key);
          }
        }
      }
    }
  }

  private rebuildColliderGrid() {
    this.colliderGrid.clear();
    for (const c of this.staticColliders) {
      this.insertColliderToGrid(c);
    }
    for (const chunk of this.streamedChunks.values()) {
      for (const c of chunk.colliders) {
        this.insertColliderToGrid(c);
      }
    }
  }

  public getNearbyColliders(
    x: number,
    z: number,
    radius: number,
    out: CylinderCollider[] = []
  ): CylinderCollider[] {
    out.length = 0;
    const cell = 16;
    const minGx = Math.floor((x - radius) / cell);
    const maxGx = Math.floor((x + radius) / cell);
    const minGz = Math.floor((z - radius) / cell);
    const maxGz = Math.floor((z + radius) / cell);
    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gz = minGz; gz <= maxGz; gz++) {
        const bucket = this.colliderGrid.get(`${gx},${gz}`);
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          out.push(bucket[i]);
        }
      }
    }
    return out;
  }

  public getIslandAt(x: number, z: number): IslandConfig {
    return getIslandAtWorldPos(x, z);
  }

  private sampleBilinearGrid(
    h: Float32Array,
    cx: number,
    cz: number,
    width: number,
    depth: number,
    segX: number,
    segZ: number,
    x: number,
    z: number
  ): number | null {
    const localX = x - cx + width * 0.5;
    const localZ = z - cz + depth * 0.5;
    if (localX < 0 || localX > width || localZ < 0 || localZ > depth) return null;
    const cols = segX + 1;
    const fx = (localX / width) * segX;
    const fz = (localZ / depth) * segZ;
    const ix = Math.min(segX - 1, Math.max(0, Math.floor(fx)));
    const iz = Math.min(segZ - 1, Math.max(0, Math.floor(fz)));
    const u = fx - ix;
    const v = fz - iz;
    const h00 = h[iz * cols + ix];
    const h10 = h[iz * cols + ix + 1];
    const h01 = h[(iz + 1) * cols + ix];
    const h11 = h[(iz + 1) * cols + ix + 1];
    if (!Number.isFinite(h00) || !Number.isFinite(h10) || !Number.isFinite(h01) || !Number.isFinite(h11)) {
      return null;
    }
    if (u + v <= 1) {
      return h00 + u * (h10 - h00) + v * (h01 - h00);
    }
    return h11 + (1 - u) * (h01 - h11) + (1 - v) * (h10 - h11);
  }

  public getGroundHeight(x: number, z: number): number {
    if (Math.abs(z - 48000) < 350) {
      for (let i = 0; i < this.bossCavePortals.length; i++) {
        const p = this.bossCavePortals[i];
        if (Math.hypot(x - p.cfg.arenaX, z - p.cfg.arenaZ) < 64) {
          return p.cfg.arenaY;
        }
      }
    }
    if (this.terrainGridHeights) {
      const starterY = this.sampleBilinearGrid(
        this.terrainGridHeights,
        this.starterChunkCX,
        this.starterChunkCZ,
        this.starterChunkW,
        this.starterChunkD,
        this.terrainSegX,
        this.terrainSegZ,
        x,
        z
      );
      if (starterY !== null) return starterY;
    }
    if (this.streamedChunks.size > 0) {
      const scSize = this.streamChunkSize;
      const scx = Math.round(x / scSize);
      const scz = Math.round(z / scSize);
      const sChunk = this.streamedChunks.get(`${scx},${scz}`);
      if (sChunk) {
        const streamedY = this.sampleBilinearGrid(
          sChunk.heights,
          scx * scSize,
          scz * scSize,
          scSize,
          scSize,
          this.streamChunkSegs,
          this.streamChunkSegs,
          x,
          z
        );
        if (streamedY !== null) return streamedY;
      }
    }
    return sampleContinentGroundHeight(x, z);
  }

  private buildOcean() {
    const geo = new THREE.PlaneGeometry(24000, 24000, 96, 96);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.ShaderMaterial({
      uniforms: this.oceanUniforms,
      transparent: true,
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vWave;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float w1 = sin(wp.x * 0.065 + wp.z * 0.032 + uTime * 1.45) * 0.18;
          float w2 = cos(wp.z * 0.085 - wp.x * 0.041 + uTime * 1.15) * 0.15;
          float w3 = sin((wp.x + wp.z) * 0.14 - uTime * 2.1) * 0.07;
          float w = w1 + w2 + w3;
          wp.y += w;
          vWave = w;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunColor;
        varying vec3 vWorldPos;
        varying float vWave;

        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);

          float px = vWorldPos.x;
          float pz = vWorldPos.z;
          float dx = cos(px * 0.36 + pz * 0.18 + uTime * 1.9) * 0.09 +
                     cos(px * 0.85 - pz * 0.52 - uTime * 2.6) * 0.05;
          float dz = sin(pz * 0.41 - px * 0.21 + uTime * 1.65) * 0.09 +
                     sin(pz * 0.92 + px * 0.48 - uTime * 2.3) * 0.05;
          vec3 waterNorm = normalize(vec3(-dx, 1.0, -dz));

          float fresnel = pow(1.0 - max(dot(viewDir, waterNorm), 0.0), 4.0);

          float dayWeight = clamp(dot(uHorizonColor, vec3(0.3, 0.59, 0.11)) * 1.35, 0.05, 1.0);
          vec3 deepWater = vec3(0.03, 0.19, 0.34) * dayWeight;
          vec3 coastalWater = vec3(0.07, 0.45, 0.54) * dayWeight;
          vec3 skyReflect = mix(coastalWater, uHorizonColor * 0.98, 0.72);

          float swellMix = clamp(0.45 + vWave * 0.9 + sin(px * 0.18 - pz * 0.22 + uTime) * 0.12, 0.0, 1.0);
          vec3 baseCol = mix(deepWater, coastalWater, swellMix);
          vec3 col = mix(baseCol, skyReflect, clamp(fresnel * 0.72 + 0.08, 0.0, 0.88));

          vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
          float specBroad = pow(max(dot(waterNorm, halfVec), 0.0), 48.0);
          float specSharp = pow(max(dot(waterNorm, halfVec), 0.0), 220.0);
          col += uSunColor * (specBroad * 0.25 + specSharp * 1.15);

          float foamNoise = sin(px * 0.65 + uTime * 1.8) * cos(pz * 0.58 - uTime * 1.4);
          float foamBand = smoothstep(0.28, 0.39, vWave + foamNoise * 0.08);
          col = mix(col, uHorizonColor * 0.55 + vec3(0.45), foamBand * 0.28 * dayWeight);

          float dist = length(cameraPosition.xz - vWorldPos.xz);
          float fogFactor = 1.0 - exp(-pow(dist * 0.00022, 2.0));
          col = mix(col, uHorizonColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(col, 0.93);
        }
      `,
    });

    const ocean = new THREE.Mesh(geo, mat);
    ocean.position.set(0, 0, 0);
    this.oceanMesh = ocean;
    this.group.add(ocean);
  }

  private buildTerrainChunkMesh(
    cx: number,
    cz: number,
    width: number,
    depth: number,
    segX: number,
    segZ: number,
    mat: THREE.MeshStandardMaterial,
    recordGrid: boolean,
    visualDropOffset = 0,
    outHeights?: Float32Array
  ): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    if (recordGrid) {
      this.terrainGridHeights = new Float32Array(pos.count);
    }

    const colWetSand = new THREE.Color(0x9b8763);
    const colSand = new THREE.Color(0xd5be93);
    const colSakura = new THREE.Color(0xd99fb6);
    const colGrass = new THREE.Color(0x4f8434);
    const colLush = new THREE.Color(0x245620);
    const colDryMeadow = new THREE.Color(0x88923a);
    const colSoilPatch = new THREE.Color(0x6e5538);
    const colZephyr = new THREE.Color(0x41764c);
    const colDirtPath = new THREE.Color(0x886742);
    const colSlate = new THREE.Color(0x161922);
    const colBasalt = new THREE.Color(0x12141b);
    const colEmber = new THREE.Color(0x472d34);
    const colMagma = new THREE.Color(0xe0401c);
    const colSnow = new THREE.Color(0xedf2f7);
    const colIce = new THREE.Color(0x88c2ea);
    const colDesertGold = new THREE.Color(0xd1b689);
    const colDesertDune = new THREE.Color(0xb69160);
    const colJade = new THREE.Color(0x2f6a3e);
    const colJadeDeep = new THREE.Color(0x1b4b29);
    const colTwilight = new THREE.Color(0x5c4282);
    const colTwilightMoss = new THREE.Color(0x3c2e60);

    const tmpCol = new THREE.Color();
    const biomeCol = new THREE.Color();
    const marshCol = new THREE.Color(0x4b917c);
    const cEmerald = new THREE.Color();
    const cZephyr = new THREE.Color();
    const cCinder = new THREE.Color();
    const cFrost = new THREE.Color();
    const cDesert = new THREE.Color();
    const cJade = new THREE.Color();
    const cTwilight = new THREE.Color();
    const rockCol = new THREE.Color();
    const rawHeights =
      outHeights ?? (recordGrid && this.terrainGridHeights ? this.terrainGridHeights : new Float32Array(pos.count));
    const cols = segX + 1;
    const cellW = width / Math.max(1, segX);
    const cellD = depth / Math.max(1, segZ);

    // Pass 1: Sample terrain height once per vertex (avoids 3x redundant calls per vertex)
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + cx;
      const wz = pos.getZ(i) + cz;
      const wy = sampleContinentGroundHeight(wx, wz);
      rawHeights[i] = wy;
      if (recordGrid) {
        this.terrainGridHeights![i] = wy;
      }
      let renderY = wy;
      if (outHeights) {
        const marginX = this.starterChunkW * 0.5 - Math.abs(wx - this.starterChunkCX);
        const marginZ = this.starterChunkD * 0.5 - Math.abs(wz - this.starterChunkCZ);
        const insideDist = Math.min(marginX, marginZ);
        if (insideDist > 4.0) {
          // Smoothly tuck streamed mesh gently beneath starter high-res mesh only deep inside it (zero border seam!)
          renderY -= THREE.MathUtils.smoothstep(insideDist, 4.0, 24.0) * 3.5;
        }
      } else if (visualDropOffset !== 0) {
        // Keep coarse horizon backdrop cleanly below active high-res starter & streamed meshes
        const outerDist = Math.max(Math.abs(wx - this.starterChunkCX), Math.abs(wz - this.starterChunkCZ));
        const activeFade = 1 - THREE.MathUtils.smoothstep(outerDist, 460, 720);
        renderY += visualDropOffset - activeFade * 14.0;
      }
      pos.setY(i, renderY);
    }

    // Pass 2: Compute slope from cached grid neighbors & assign biome vertex colors
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + cx;
      const wz = pos.getZ(i) + cz;
      const wy = rawHeights[i];
      const ix = i % cols;
      const iz = (i - ix) / cols;
      const dHx = ix < segX ? (rawHeights[i + 1] - wy) / cellW : (wy - rawHeights[i - 1]) / cellW;
      const dHz = iz < segZ ? (rawHeights[i + cols] - wy) / cellD : (wy - rawHeights[i - cols]) / cellD;
      const slope = Math.hypot(dHx, dHz);
      const sakura = isSakuraZone(wx, wz);
      const marshM = getMarshMask(wx, wz);
      const pinkShore = Math.abs(wx) < 1650 && wz > -1700 && wz < 1300 && isSakuraBeachSand(wx, wz);

      // Volcanic crater & red rim coloring on Sakurajima
      let inCrater = false;
      let onRedRim = false;
      if (Math.abs(wx) < 1400 && wz > -1000 && wz < 800) {
        for (let ci = 0; ci < SAKURA_CRATERS.length; ci++) {
          const cr = SAKURA_CRATERS[ci];
          const cd = Math.hypot(wx - cr.x, wz - cr.z);
          if (cd < cr.r * 0.72) {
            inCrater = true;
            break;
          } else if (cr.redRim && cd < cr.r * 1.15) {
            onRedRim = true;
            break;
          }
        }
      }

      if (inCrater) {
        tmpCol.setHex(0x281b22);
      } else if (onRedRim) {
        tmpCol.setHex(0xb8423f);
      } else if (wy < 1.45) {
        if (marshM > 0.25) {
          tmpCol.setHex(0x2f8f91);
        } else {
          const wetT = THREE.MathUtils.clamp((wy + 0.5) / 1.95, 0, 1);
          tmpCol.copy(pinkShore ? colSakura : colWetSand).lerp(pinkShore ? colSakura : colSand, wetT);
        }
      } else if (pinkShore && wy < 5.6) {
        tmpCol.copy(colSakura).lerp(colSand, 0.15);
      } else {
        const w = getBiomeWeights(wx, wz);
        const n = fbm2D(wx * 0.04, wz * 0.04);
        const n2 = fbm2D(wx * 0.11 + 17.3, wz * 0.11 - 9.1);
        const soilPatch = Math.max(0, fbm2D(wx * 0.07 - 12.4, wz * 0.07 + 21.8) - 0.54) * 1.65;

        cEmerald
          .copy(colGrass)
          .lerp(colLush, n)
          .lerp(colDryMeadow, Math.max(0, n2 - 0.48) * 1.25)
          .lerp(colSoilPatch, THREE.MathUtils.clamp(soilPatch, 0, 0.58));
        cZephyr
          .copy(colZephyr)
          .lerp(colSlate, wy > 14 ? 0.58 : 0.18)
          .lerp(colSoilPatch, THREE.MathUtils.clamp(soilPatch * 0.55, 0, 0.35));
        cCinder.copy(colEmber).lerp(colBasalt, THREE.MathUtils.clamp(wy / 24, 0.25, 1));
        cFrost.copy(wy < 4.5 ? colIce : colSnow);
        cDesert.copy(colDesertGold).lerp(colDesertDune, n);
        cJade.copy(colJade).lerp(colJadeDeep, n);
        cTwilight.copy(colTwilight).lerp(colTwilightMoss, n);

        biomeCol.setRGB(
          cEmerald.r * w.emerald +
            cZephyr.r * w.zephyr +
            cCinder.r * w.cinder +
            cFrost.r * w.frost +
            cDesert.r * w.desert +
            cJade.r * w.jade +
            cTwilight.r * w.twilight,
          cEmerald.g * w.emerald +
            cZephyr.g * w.zephyr +
            cCinder.g * w.cinder +
            cFrost.g * w.frost +
            cDesert.g * w.desert +
            cJade.g * w.jade +
            cTwilight.g * w.twilight,
          cEmerald.b * w.emerald +
            cZephyr.b * w.zephyr +
            cCinder.b * w.cinder +
            cFrost.b * w.frost +
            cDesert.b * w.desert +
            cJade.b * w.jade +
            cTwilight.b * w.twilight
        );
        tmpCol.copy(biomeCol);

        if (marshM > 0.15) {
          tmpCol.lerp(marshCol, marshM * 0.68);
        }

        if (sakura > 0.22) {
          tmpCol.lerp(colSakura, THREE.MathUtils.clamp(sakura * 1.05, 0, 0.85));
        }

        if (Math.hypot(wx - FROST_LAKE_X, wz - FROST_LAKE_Z) < 64) {
          tmpCol.copy(colIce);
        }

        if (w.cinder > 0.3 && isMagmaVein(wx, wz)) {
          tmpCol.copy(colMagma);
        } else {
          const highPeakRock = THREE.MathUtils.clamp((wy - 22.0) / 26.0, 0, 0.55);
          const slopeRock = slope > 0.24 ? THREE.MathUtils.clamp((slope - 0.24) * 1.9, 0, 0.92) : 0;
          const cliffAmt = Math.max(slopeRock, highPeakRock);
          if (cliffAmt > 0.02) {
            const strata = Math.sin(wy * 1.35 + wx * 0.06) * 0.055;
            rockCol.setHex(0x525a64).lerp(colSlate, THREE.MathUtils.clamp(slope * 0.85, 0.18, 0.72));
            rockCol.offsetHSL(0, 0, strata);
            tmpCol.lerp(rockCol, cliffAmt);
          }
        }

        if (wy > 1.8 && w.emerald + w.zephyr + w.jade > 0.4) {
          const pathMask = getTrailMask(wx, wz);
          if (pathMask > 0.08) {
            tmpCol.lerp(colDirtPath, THREE.MathUtils.clamp(pathMask * 0.9, 0, 0.88));
          }
        }
      }

      const oDx = wx - OASIS_SANCTUARY_X;
      const oDz = wz - OASIS_SANCTUARY_Z;
      const oDist = Math.hypot(oDx, oDz);
      if (oDist < 232) {
        const wedgeHalfW = 46 + Math.max(0, oDz) * 0.36;
        const landXMask = 1 - THREE.MathUtils.smoothstep(Math.abs(oDx), wedgeHalfW * 0.65, wedgeHalfW);
        const landZMask = THREE.MathUtils.smoothstep(oDz, 48, 125);
        const southGrassFade = 1 - landXMask * landZMask * 0.85;
        const oBlend = (1 - THREE.MathUtils.smoothstep(oDist, 185, 232)) * southGrassFade;
        if (wy < 0.7) {
          _rockCol.setHex(0x1da8ad);
        } else if (wy < 2.2) {
          _rockCol.setHex(0xdeb98a);
        } else {
          const strata = Math.sin(wy * 1.35) * 0.045;
          _rockCol.setHex(slope > 0.42 ? 0x9b5336 : 0xc6764c).offsetHSL(0, 0, strata);
        }
        tmpCol.lerp(_rockCol, oBlend);
      }

      const wDist = Math.hypot(wx - WATERFALL_RANCH_X, wz - WATERFALL_RANCH_Z);
      if (wDist < 120) {
        const wBlend = 1 - THREE.MathUtils.smoothstep(wDist, 92, 120);
        if (wy < 0.25) {
          _rockCol.setHex(0x16bdd6);
        } else if (slope > 0.34 || wy > 10.5) {
          const strata = Math.sin(wy * 1.1 + wx * 0.05) * 0.04;
          _rockCol.setHex(0x635f64).offsetHSL(0, 0, strata);
        } else {
          _rockCol.setHex(0x4c8a32);
        }
        tmpCol.lerp(_rockCol, wBlend);
      }

      const sDist = Math.hypot(wx - SLANTED_SPIRE_X, wz - SLANTED_SPIRE_Z);
      if (sDist < 148) {
        const sBlend = 1 - THREE.MathUtils.smoothstep(sDist, 112, 148);
        if (slope > 0.3 || wy > 11.5) {
          const strata = Math.sin(wy * 1.2 + wx * 0.04) * 0.045;
          _rockCol.setHex(0x433e42).offsetHSL(0, 0, strata);
        } else {
          const patch = fbm2D(wx * 0.05, wz * 0.05) * 0.06;
          _rockCol.setHex(0xc4a260).offsetHSL(0, 0, patch - 0.03);
        }
        tmpCol.lerp(_rockCol, sBlend);
      }

      for (let m = 0; m < REDROCK_MESAS.length; m++) {
        const rm = REDROCK_MESAS[m];
        const mDist = Math.hypot((wx - rm.x) / rm.scale, (wz - rm.z) / rm.scale);
        const maxC = rm.waterIsland ? 142 : 122;
        if (mDist < maxC) {
          const mBlend = 1 - THREE.MathUtils.smoothstep(mDist, rm.waterIsland ? 102 : 92, maxC);
          if (wy < 0.65) {
            _rockCol.setHex(0x20b9c4);
          } else if (wy < 2.6) {
            _rockCol.setHex(0xe8d5b0);
          } else {
            const strata = Math.sin(wy * 1.45 + wx * 0.04) * 0.055;
            _rockCol.setHex(slope > 0.36 ? 0x9b5134 : 0xc97b50).offsetHSL(0, 0, strata);
          }
          tmpCol.lerp(_rockCol, mBlend);
          break;
        }
      }

      const gmDist = Math.hypot(wx - GOLD_MOUNTAIN_X, wz - GOLD_MOUNTAIN_Z);
      if (gmDist < 142) {
        const gmBlend = 1 - THREE.MathUtils.smoothstep(gmDist, 108, 142);
        if (wy < 0.35) {
          _rockCol.setHex(0x20b9c4);
        } else if (wy < 4.5 && slope < 0.25) {
          _rockCol.setHex(0xe8d4a6);
        } else {
          const strata = Math.sin(wy * 1.35 + wx * 0.03) * 0.05;
          _rockCol.setHex(slope > 0.34 ? 0xa85f36 : 0xe0b363).offsetHSL(0, 0, strata);
        }
        tmpCol.lerp(_rockCol, gmBlend);
      }

      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, 0, cz);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  private buildAllIslands(outerOnly = false) {
    if (!outerOnly) {
      const terrainTex = getTerrainDetailTexture();
      terrainTex.repeat.set(64, 64);
      const terrainBump = getTerrainBumpTexture();
      terrainBump.repeat.set(64, 64);

      const mat = new THREE.MeshStandardMaterial({
        map: terrainTex,
        bumpMap: terrainBump,
        bumpScale: 0.72,
        vertexColors: true,
        roughness: 0.93,
        metalness: 0.02,
      });
      this.terrainMat = mat;

      // 1. High-resolution 4m Starter Basin Mesh (Cove, Colonnade, Emerald Valley)
      const starterMesh = this.buildTerrainChunkMesh(
        this.starterChunkCX,
        this.starterChunkCZ,
        this.starterChunkW,
        this.starterChunkD,
        this.terrainSegX,
        this.terrainSegZ,
        mat,
        true,
        0
      );
      this.terrainChunks.push({ cx: this.starterChunkCX, cz: this.starterChunkCZ, mesh: starterMesh });
      return;
    }

    // Legacy fallback: delegate to regional builder
    void ISLANDS;
  }

  private buildEmeraldHorizonQuadrant(qx: number, qz: number) {
    const mesh = this.buildTerrainChunkMesh(qx, qz, 1850, 1850, 52, 52, this.terrainMat, false, -11.5);
    this.registerTerrainChunk({ cx: qx, cz: qz, mesh });
  }

  private buildRegionHorizonTerrain(region: 'emerald_outer' | 'frostcrown' | 'cinderpeak' | 'sunspire_desert') {
    const mat = this.terrainMat;
    if (region === 'emerald_outer') {
      const quads: [number, number][] = [
        [-925, -925],
        [925, -925],
        [-925, 825],
        [925, 825],
      ];
      for (const [qx, qz] of quads) {
        this.buildEmeraldHorizonQuadrant(qx, qz);
      }
      return;
    }
    const isl = ISLANDS.find((x) => x.id === region);
    if (!isl) return;
    const mesh = this.buildTerrainChunkMesh(isl.centerX, isl.centerZ, 2800, 2800, 56, 56, mat, false, -11.5);
    this.registerTerrainChunk({ cx: isl.centerX, cz: isl.centerZ, mesh });
  }

  private buildStreamedChunkProps(
    cx: number,
    cz: number,
    heights: Float32Array
  ): { propGroup: THREE.Group; colliders: CylinderCollider[] } {
    const propGroup = new THREE.Group();
    const colliders: CylinderCollider[] = [];
    const scSize = this.streamChunkSize;
    const worldCx = cx * scSize;
    const worldCz = cz * scSize;
    const chunkKey = `${cx},${cz}`;

    // Keep handcrafted Starter Basin crisp without extra procedural clutter
    if (Math.hypot(worldCx - 0, worldCz + 40) < 310) {
      return { propGroup, colliders };
    }

    const isBlocked = (wx: number, wz: number): boolean => {
      if (SHRINE_CONFIGS.some((s) => Math.hypot(wx - s.x, wz - s.z) < 58.0)) return true;
      if (STRANGER_CAMPS.some((c) => Math.hypot(wx - c.x, wz - c.z) < 20.0)) return true;
      if (BOSS_CAVES.some((bc) => Math.hypot(wx - bc.overworldX, wz - bc.overworldZ) < 22.0)) return true;
      if (Math.hypot(wx + 120, wz + 140) < 76) return true;
      if (Math.hypot(wx + 52, wz + 74) < 56) return true;
      if (Math.hypot(wx - 245, wz + 245) < 42) return true;
      if (Math.hypot(wx + 680, wz - 240) < 64) return true;
      if (Math.hypot(wx - OASIS_SANCTUARY_X, wz - OASIS_SANCTUARY_Z) < 175) return true;
      if (Math.hypot(wx - WATERFALL_RANCH_X, wz - WATERFALL_RANCH_Z) < 92) return true;
      if (Math.hypot(wx - SLANTED_SPIRE_X, wz - SLANTED_SPIRE_Z) < 98) return true;
      if (Math.hypot(wx - GOLD_MOUNTAIN_X, wz - GOLD_MOUNTAIN_Z) < 118) return true;
      if (REDROCK_MESAS.some((rm) => Math.hypot((wx - rm.x) / rm.scale, (wz - rm.z) / rm.scale) < 105)) return true;
      // Clear side jungle on the wide direct South land-approach corridor between Green Village and Guardian Oasis
      if (wz > OASIS_SANCTUARY_Z - 10 && wz < -115) {
        const tCorridor = THREE.MathUtils.clamp((wz - OASIS_SANCTUARY_Z) / (-140 - OASIS_SANCTUARY_Z), 0, 1);
        const roadCenterX = THREE.MathUtils.lerp(OASIS_SANCTUARY_X, -120, tCorridor);
        if (Math.abs(wx - roadCenterX) < 58) return true;
      }
      if (getTrailMask(wx, wz) > 0.14) return true;
      return false;
    };

    const sampleLocalH = (wx: number, wz: number) =>
      this.sampleBilinearGrid(
        heights,
        worldCx,
        worldCz,
        scSize,
        scSize,
        this.streamChunkSegs,
        this.streamChunkSegs,
        wx,
        wz
      ) ?? sampleContinentGroundHeight(wx, wz);

    // 1. Villages / Ruined Outposts on dry flat clearings
    const villageSeed = hash2D(cx * 17.3 + 4.1, cz * 31.7 - 2.9);
    if (villageSeed > 0.34) {
      const vx = worldCx + (hash2D(cx * 5.1, cz * 9.3) - 0.5) * 120;
      const vz = worldCz + (hash2D(cz * 7.7, cx * 3.9) - 0.5) * 120;
      const vy = sampleLocalH(vx, vz);
      const slope = Math.hypot(sampleLocalH(vx + 5, vz) - vy, sampleLocalH(vx, vz + 5) - vy) / 5;
      if (vy > 2.0 && vy < 32 && slope < 0.32 && !isBlocked(vx, vz)) {
        const bw = getBiomeWeights(vx, vz);
        const isDesertOrCinder = bw.desert > 0.45 || bw.cinder > 0.45;
        const houseCount = villageSeed > 0.72 ? 2 : 1;

        for (let h = 0; h < houseCount; h++) {
          const hx = vx + (h === 0 ? 0 : 12.5);
          const hz = vz + (h === 0 ? 0 : -8.5);
          const hy = sampleLocalH(hx, hz);
          if (hy < 1.8) continue;

          if (isDesertOrCinder && h === 1) {
            // Ruined stone archway landmark
            const arch = new THREE.Group();
            arch.position.set(hx, hy, hz);
            arch.rotation.y = villageSeed * Math.PI;
            [-2.4, 2.4].forEach((ox, idx) => {
              const col = new THREE.Mesh(STREAM_SHARED_GEOS.archPillar, this.sharedStreamRuinMat);
              col.position.set(ox, 2.5, 0);
              col.castShadow = false;
              col.receiveShadow = true;
              arch.add(col);
              _streamTmpVec.set(ox, 0, 0).applyAxisAngle(_streamAxisY, arch.rotation.y);
              colliders.push({
                id: `chunk_${cx}_${cz}_arch_${h}_${idx}`,
                x: hx + _streamTmpVec.x,
                y: hy,
                z: hz + _streamTmpVec.z,
                radius: 1.0,
                height: 5.5,
              });
            });
            const lintel = new THREE.Mesh(STREAM_SHARED_GEOS.archLintel, this.sharedStreamRuinMat);
            lintel.position.y = 5.3;
            lintel.castShadow = false;
            arch.add(lintel);
            propGroup.add(arch);
          } else {
            // Timber-framed Village Cottage (shared zero-GC geometries)
            const house = new THREE.Group();
            house.position.set(hx, hy, hz);
            house.rotation.y = hash2D(hx, hz) * Math.PI * 2;
            const body = new THREE.Mesh(STREAM_SHARED_GEOS.cottageBody, this.sharedCottageWallMat);
            body.position.y = 1.9;
            body.castShadow = false;
            body.receiveShadow = true;
            house.add(body);
            const roof = new THREE.Mesh(STREAM_SHARED_GEOS.cottageRoof, this.sharedCottageRoofMat);
            roof.position.y = 5.05;
            roof.rotation.y = Math.PI / 4;
            roof.castShadow = false;
            house.add(roof);
            const chimney = new THREE.Mesh(STREAM_SHARED_GEOS.cottageChimney, this.sharedStreamRuinMat);
            chimney.position.set(1.6, 5.2, -1.0);
            house.add(chimney);
            const door = new THREE.Mesh(STREAM_SHARED_GEOS.cottageDoor, this.sharedCottageTimberMat);
            door.position.set(0, 1.1, 2.44);
            house.add(door);
            [-1.7, 1.7].forEach((wx) => {
              const win = new THREE.Mesh(STREAM_SHARED_GEOS.cottageWin, this.sharedWindowGlowMat);
              win.position.set(wx, 2.15, 2.43);
              house.add(win);
            });
            propGroup.add(house);
            colliders.push({
              id: `chunk_${cx}_${cz}_house_${h}`,
              x: hx,
              y: hy,
              z: hz,
              radius: 3.4,
              height: 5.8,
            });
          }
        }
      }
    }

    // 2. Biome Trees, Crystal Spires & Solid Boulders (streamlined for high FPS)
    const treeCount = 14;
    for (let i = 0; i < treeCount; i++) {
      const clusterAngle = hash2D(cx * 9.1, cz * 4.3) * Math.PI * 2;
      const usePocket = i < 6;
      const pocketCx = worldCx + Math.cos(clusterAngle) * scSize * 0.22;
      const pocketCz = worldCz + Math.sin(clusterAngle) * scSize * 0.22;
      const rx = usePocket
        ? pocketCx + (hash2D(cx * 11.7 + i * 2.3, cz * 5.9 + i) - 0.5) * 46
        : worldCx + (hash2D(cx * 11.7 + i * 2.3, cz * 5.9 + i) - 0.5) * (scSize - 14);
      const rz = usePocket
        ? pocketCz + (hash2D(cz * 13.1 + i * 3.1, cx * 7.3 + i) - 0.5) * 46
        : worldCz + (hash2D(cz * 13.1 + i * 3.1, cx * 7.3 + i) - 0.5) * (scSize - 14);
      const ry = sampleLocalH(rx, rz);
      if (ry < 1.55 || ry > 36 || isBlocked(rx, rz)) continue;
      const bw = getBiomeWeights(rx, rz);

      const isBoulder = i >= 10;
      if (isBoulder) {
        const sc = 1.15 + hash2D(rx, rz) * 1.15;
        const boulderGroup = new THREE.Group();
        boulderGroup.position.set(rx, ry, rz);
        const rock = new THREE.Mesh(STREAM_SHARED_GEOS.boulder, this.sharedStreamStoneMat);
        rock.position.set(0, sc * 0.38, 0);
        rock.scale.set(sc * 1.15, sc * 0.78, sc);
        rock.rotation.set(i * 0.4, i * 1.2, 0.15);
        rock.castShadow = false;
        rock.receiveShadow = true;
        boulderGroup.add(rock);
        propGroup.add(boulderGroup);

        const nodeId = `chunk_${cx}_${cz}_rock_${i}`;
        const hCol: CylinderCollider = {
          id: `col_${nodeId}`,
          x: rx,
          y: ry - 1.2,
          z: rz,
          radius: sc * 1.15,
          height: sc * 1.9 + 1.6,
        };
        colliders.push(hCol);
        this.harvestColliderMap.set(nodeId, hCol);
        this.harvestNodes.push({
          id: nodeId,
          name: 'Black Basalt Boulder',
          kind: 'stone',
          x: rx,
          y: ry,
          z: rz,
          hp: 65,
          maxHp: 65,
          cooldown: 0,
          shakeTimer: 0,
          radius: sc * 1.15,
          chunkKey,
          mesh: boulderGroup,
        });
      } else if (bw.cinder > 0.45) {
        // Volcanic Obsidian Spire
        const hScale = 5.5 + hash2D(rx, rz) * 4.5;
        const spire = new THREE.Mesh(STREAM_SHARED_GEOS.spire, this.sharedObsidianSpireMat);
        spire.scale.set(1, hScale, 1);
        spire.position.set(rx, ry + hScale * 0.42, rz);
        spire.rotation.z = Math.sin(i) * 0.14;
        spire.castShadow = false;
        propGroup.add(spire);
        colliders.push({
          id: `chunk_${cx}_${cz}_spire_${i}`,
          x: rx,
          y: ry,
          z: rz,
          radius: 1.65,
          height: hScale,
        });
      } else {
        // Proportionate Multi-Tier Conifer (fully choppable & never engulfs shrines or houses!)
        const treeG = new THREE.Group();
        treeG.position.set(rx, ry, rz);
        const s = 0.62 + hash2D(rz, rx) * 0.34;
        const treeVisual = new THREE.Group();
        treeVisual.scale.setScalar(s);
        treeG.add(treeVisual);

        const trunk = new THREE.Mesh(STREAM_SHARED_GEOS.treeTrunk, this.sharedStreamWoodMat);
        trunk.position.y = 2.8;
        trunk.castShadow = false;
        trunk.receiveShadow = true;
        treeVisual.add(trunk);

        const variant = i % 5;
        let canopyHex = variant === 2 ? 0x2f632b : variant === 3 ? 0xd46a20 : 0x1a4726;
        let topHex = variant === 2 ? 0xdfb131 : variant === 3 ? 0xebb636 : 0x2f7033;
        const sakuraMask = isSakuraZone(rx, rz);
        if (variant === 4 && bw.desert <= 0.45) {
          canopyHex = 0x204b3b;
          topHex = 0xeaf3f8;
        }
        if (bw.frost > 0.42) {
          canopyHex = 0x5c8da6;
          topHex = 0xeef6fb;
        } else if (bw.twilight > 0.4) {
          canopyHex = 0x7e22ce;
          topHex = 0xa855f7;
        } else if (sakuraMask > 0.25) {
          canopyHex = 0xec4899;
          topHex = 0xf9a8d4;
        } else if (bw.desert > 0.45) {
          canopyHex = 0x4d7c0f;
          topHex = 0x65a30d;
        } else if (bw.jade > 0.42) {
          canopyHex = 0x14532d;
          topHex = 0x166534;
        }

        const leafMatA = this.getStreamLeafMat(canopyHex);
        const leafMatB = this.getStreamLeafMat(topHex);
        const tiers = [
          { geo: STREAM_SHARED_GEOS.tier0, y: 3.45, m: leafMatA },
          { geo: STREAM_SHARED_GEOS.tier2, y: 5.55, m: leafMatB },
        ];
        tiers.forEach((tr, ti) => {
          const cone = new THREE.Mesh(tr.geo, tr.m);
          cone.position.y = tr.y;
          cone.scale.set(1.08, 1.32, 1.08);
          cone.rotation.y = ti * 0.6;
          cone.castShadow = false;
          cone.receiveShadow = true;
          treeVisual.add(cone);
        });
        propGroup.add(treeG);

        const nodeId = `chunk_${cx}_${cz}_tree_${i}`;
        const hCol: CylinderCollider = {
          id: `col_${nodeId}`,
          x: rx,
          y: ry - 1.1,
          z: rz,
          radius: 0.72 * s,
          height: 7.4 * s + 1.4,
        };
        colliders.push(hCol);
        this.harvestColliderMap.set(nodeId, hCol);
        this.harvestNodes.push({
          id: nodeId,
          name: sakuraMask > 0.25 ? 'Sakura Blossom Tree' : 'Highland Conifer',
          kind: 'wood',
          x: rx,
          y: ry,
          z: rz,
          hp: 90,
          maxHp: 90,
          cooldown: 0,
          shakeTimer: 0,
          radius: 0.72 * s,
          chunkKey,
          mesh: treeG,
        });
      }
    }

    return { propGroup, colliders };
  }

  private buildSingleStreamedChunk(cx: number, cz: number): boolean {
    const key = `${cx},${cz}`;
    if (this.streamedChunks.has(key)) return false;
    const scSize = this.streamChunkSize;
    const segs = this.streamChunkSegs;
    const heights = new Float32Array((segs + 1) * (segs + 1));
    const mesh = this.buildTerrainChunkMesh(
      cx * scSize,
      cz * scSize,
      scSize,
      scSize,
      segs,
      segs,
      this.terrainMat,
      false,
      0,
      heights
    );
    const { propGroup, colliders } = this.buildStreamedChunkProps(cx, cz, heights);
    this.group.add(propGroup);
    for (let i = 0; i < colliders.length; i++) {
      this.insertColliderToGrid(colliders[i]);
    }
    this.streamedChunks.set(key, { key, cx, cz, mesh, heights, propGroup, colliders });
    return true;
  }

  public updateStreamedChunks(px: number, pz: number, force = false) {
    // Skip dynamic terrain chunk churn while inside an underground Boss Cave Arena
    if (Math.abs(pz - 48000) < 350) return;

    const scSize = this.streamChunkSize;
    const centerCx = Math.round(px / scSize);
    const centerCz = Math.round(pz / scSize);
    const centerKey = `${centerCx},${centerCz}`;
    if (!force && centerKey === this.lastStreamCenterKey && this.streamChunkCooldown > 0) {
      return;
    }

    const radiusChunks = this.lowSpecMode ? 1 : 2;
    const keepKeys = new Set<string>();
    const urgentMissing: { cx: number; cz: number; distSq: number }[] = [];
    const outerMissing: { cx: number; cz: number; distSq: number }[] = [];

    for (let dz = -radiusChunks; dz <= radiusChunks; dz++) {
      for (let dx = -radiusChunks; dx <= radiusChunks; dx++) {
        const cx = centerCx + dx;
        const cz = centerCz + dz;
        const key = `${cx},${cz}`;
        keepKeys.add(key);
        if (!this.streamedChunks.has(key)) {
          const ddx = cx * scSize - px;
          const ddz = cz * scSize - pz;
          const item = { cx, cz, distSq: ddx * ddx + ddz * ddz };
          if (dx === 0 && dz === 0) {
            urgentMissing.push(item);
          } else {
            outerMissing.push(item);
          }
        }
      }
    }

    // Build ONLY the immediate chunk under player synchronously; stagger all surrounding chunks 1 per 0.07s to prevent frame hangs
    if (urgentMissing.length > 0) {
      for (let m = 0; m < urgentMissing.length; m++) {
        this.buildSingleStreamedChunk(urgentMissing[m].cx, urgentMissing[m].cz);
      }
    }

    if (outerMissing.length > 0 && (force || this.streamChunkCooldown <= 0)) {
      outerMissing.sort((a, b) => a.distSq - b.distSq);
      const limit = force ? outerMissing.length : 1;
      for (let m = 0; m < limit; m++) {
        this.buildSingleStreamedChunk(outerMissing[m].cx, outerMissing[m].cz);
      }
      if (!force) this.streamChunkCooldown = 0.14;
    }

    const missing = outerMissing;

    if (force || centerKey !== this.lastStreamCenterKey || missing.length === 0) {
      let unloadedCount = 0;
      const unloadLimit = force ? 999 : 2;
      for (const [key, chunk] of this.streamedChunks.entries()) {
        if (keepKeys.has(key)) continue;
        for (let hi = this.harvestNodes.length - 1; hi >= 0; hi--) {
          if (this.harvestNodes[hi].chunkKey === key) {
            this.harvestColliderMap.delete(this.harvestNodes[hi].id);
            this.harvestNodes.splice(hi, 1);
          }
        }
        for (let ci = 0; ci < chunk.colliders.length; ci++) {
          this.removeColliderFromGrid(chunk.colliders[ci]);
        }
        this.group.remove(chunk.mesh);
        chunk.mesh.geometry.dispose();
        this.group.remove(chunk.propGroup);
        chunk.propGroup.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh && mesh.geometry && !mesh.geometry.userData?.sharedGeo) {
            mesh.geometry.dispose();
          }
        });
        this.streamedChunks.delete(key);
        unloadedCount++;
        if (unloadedCount >= unloadLimit) break;
      }
      if (unloadedCount === 0) {
        this.lastStreamCenterKey = centerKey;
      }
    }
  }

  private buildEmeraldRuinsLandmarks() {
    const stoneTex = getStoneRuinTexture();
    stoneTex.repeat.set(6, 6);
    const plazaMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.9,
      metalness: 0.04,
    });
    const pillarMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: 0x9aa2a8,
      roughness: 0.88,
    });
    const mossStoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: 0x6f8463,
      roughness: 0.92,
    });
    const cliffRockMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.45,
      color: 0x161922,
      roughness: 0.9,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      map: getBarkTexture(),
      color: 0x6b4c34,
      roughness: 0.9,
    });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xfdba74 });

    // 1. Plateau of Beginnings Flagstone Plaza around (8, 11.4, 2)
    const plazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(16, 17, 0.5, 24), plazaMat);
    plazaDisc.position.set(8, 11.2, 4);
    plazaDisc.receiveShadow = true;
    this.group.add(plazaDisc);

    // 2. Carved Mossy Stone Stairway Flights rising cleanly from Spawn Cove (z=44 -> z=21)
    const buildStoneStairFlight = (
      cx: number,
      startZ: number,
      endZ: number,
      startY: number,
      endY: number,
      width: number,
      steps: number
    ) => {
      const len = Math.abs(startZ - endZ);
      const stepD = len / steps;
      const stepH = (endY - startY) / steps;
      const stepGeo = new THREE.BoxGeometry(width, Math.max(0.85, stepH + 0.55), stepD + 0.24);
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const sy = THREE.MathUtils.lerp(startY, endY, t);
        const sz = THREE.MathUtils.lerp(startZ, endZ, t);
        const step = new THREE.Mesh(stepGeo, i % 3 === 0 ? mossStoneMat : pillarMat);
        step.position.set(cx, sy - 0.36, sz);
        step.castShadow = true;
        step.receiveShadow = true;
        this.group.add(step);
      }
      // Solid top and bottom stone landing slabs
      const topLanding = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.55, 2.2), pillarMat);
      topLanding.position.set(cx, endY - 0.24, endZ - 0.5);
      topLanding.receiveShadow = true;
      this.group.add(topLanding);

      // Flanking carved stone curbs (with solid colliders along each side)
      const slopeLen = Math.hypot(len, endY - startY);
      const pitch = Math.atan2(endY - startY, len);
      const curbGeo = new THREE.BoxGeometry(0.68, 1.05, slopeLen);
      [-width * 0.5 - 0.28, width * 0.5 + 0.28].forEach((ox, sideIdx) => {
        const curb = new THREE.Mesh(curbGeo, mossStoneMat);
        curb.position.set(cx + ox, (startY + endY) * 0.5 + 0.18, (startZ + endZ) * 0.5);
        curb.rotation.x = pitch;
        curb.castShadow = true;
        curb.receiveShadow = true;
        this.group.add(curb);
        const segs = Math.max(3, Math.ceil(len / 2.6));
        for (let k = 0; k < segs; k++) {
          const t = (k + 0.5) / segs;
          const sy = THREE.MathUtils.lerp(startY, endY, t);
          const sz = THREE.MathUtils.lerp(startZ, endZ, t);
          this.staticColliders.push({
            id: `stair_curb_${Math.round(startZ)}_${sideIdx}_${k}`,
            x: cx + ox,
            y: sy - 1.2,
            z: sz,
            radius: 0.62,
            height: 2.6,
          });
        }
      });
      this.walkableDecks.push({
        x: cx,
        z: (startZ + endZ) * 0.5,
        halfW: width * 0.5 + 0.2,
        halfD: len * 0.5 + 0.6,
        rotY: 0,
        startY,
        endY,
      });
    };

    buildStoneStairFlight(0, 44.5, 33, 2.35, 6.8, 6.4, 14);
    buildStoneStairFlight(0, 33.0, 21, 6.8, 11.45, 6.4, 14);

    // 3. Ancient Fluted Stone Colonnade & Ruined Gatehouse Framing the Teleport Shrine (Screenshot 3)
    const pillarGeo = new THREE.CylinderGeometry(0.86, 1.05, 8.6, 12);
    const plinthGeo = new THREE.BoxGeometry(2.4, 1.35, 2.4);
    const capGeo = new THREE.BoxGeometry(2.3, 0.72, 2.3);
    const colPairs: [number, number, number][] = [
      [-4.9, 6.9, 32],
      [4.9, 6.9, 32],
      [-5.1, 8.9, 27],
      [5.1, 8.9, 27],
      [-5.3, 11.1, 22],
      [5.3, 11.1, 22],
      [-5.8, 11.4, 16.5],
      [5.8, 11.4, 16.5],
    ];
    colPairs.forEach(([px, baseY, pz], idx) => {
      const plinth = new THREE.Mesh(plinthGeo, mossStoneMat);
      plinth.position.set(px, baseY + 0.55, pz);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      this.group.add(plinth);

      const pHeight = idx >= 6 ? 6.6 : 8.6;
      const col = new THREE.Mesh(pillarGeo, idx % 2 === 0 ? pillarMat : mossStoneMat);
      col.scale.y = pHeight / 8.6;
      col.position.set(px, baseY + 1.1 + pHeight * 0.5, pz);
      col.castShadow = true;
      col.receiveShadow = true;
      this.group.add(col);

      const cap = new THREE.Mesh(capGeo, pillarMat);
      cap.position.set(px, baseY + 1.1 + pHeight + 0.3, pz);
      cap.castShadow = true;
      this.group.add(cap);

      this.staticColliders.push({
        id: `colonnade_${idx}`,
        x: px,
        y: baseY,
        z: pz,
        radius: 1.2,
        height: pHeight + 2,
      });

      // Wall sconces & warm torch lights on inner pillars
      if (idx === 2 || idx === 3 || idx === 4 || idx === 5) {
        const inward = px < 0 ? 0.95 : -0.95;
        const sconce = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.75, 6), woodMat);
        sconce.position.set(px + inward, baseY + 3.8, pz);
        sconce.rotation.z = px < 0 ? -0.35 : 0.35;
        this.group.add(sconce);

        const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), flameMat);
        flame.position.set(px + inward * 1.15, baseY + 4.25, pz);
        this.group.add(flame);
      }
    });

    // Broken stone arch lintels connecting outer columns
    const lintelGeo = new THREE.BoxGeometry(2.1, 1.15, 6.2);
    [
      [-5.2, 18.2, 24.5],
      [5.2, 18.2, 24.5],
    ].forEach(([lx, ly, lz]) => {
      const lintel = new THREE.Mesh(lintelGeo, mossStoneMat);
      lintel.position.set(lx, ly, lz);
      lintel.castShadow = true;
      this.group.add(lintel);
    });

    // 4. Plateau Rim Ruined Low Walls (leaving panoramic central overlook into Emerald Valley!)
    const rimSegments: [number, number, number, number, number][] = [
      [-17, 11.4, -18.5, 10.5, 2.9],
      [18, 11.4, -18.5, 11.5, 3.2],
      [25, 11.4, -6, 3.2, 11.0],
      [-22, 11.4, 8, 3.4, 9.0],
    ];
    rimSegments.forEach(([rx, ry, rz, rw, rd], idx) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(rw, 2.4, rd), idx % 2 === 0 ? pillarMat : mossStoneMat);
      wall.position.set(rx, ry + 1.1, rz);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.group.add(wall);
      const isWideX = rw >= rd;
      const longSpan = Math.max(rw, rd);
      const shortSpan = Math.min(rw, rd);
      const segCount = Math.max(2, Math.ceil(longSpan / Math.max(2.2, shortSpan)));
      const subR = shortSpan * 0.54;
      for (let s = 0; s < segCount; s++) {
        const t = segCount === 1 ? 0 : (s / (segCount - 1) - 0.5) * (longSpan - shortSpan);
        this.staticColliders.push({
          id: `rim_wall_${idx}_${s}`,
          x: rx + (isWideX ? t : 0),
          y: ry - 1.2,
          z: rz + (isWideX ? 0 : t),
          radius: subR + 0.16,
          height: 4.0,
        });
      }
    });

    // 5. Crumbling Stone Watchtower on Western Bluff (-28, -18) (Screenshot 5)
    const towerX = -28;
    const towerZ = -18;
    const towerY = Math.max(10.5, this.getGroundHeight(towerX, towerZ));
    const towerBase = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.9, 8.8, 10), pillarMat);
    towerBase.position.set(towerX, towerY + 4.2, towerZ);
    towerBase.castShadow = true;
    towerBase.receiveShadow = true;
    this.group.add(towerBase);
    const towerTop = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.4, 2.2, 8, 1, false, 0, Math.PI * 1.45), mossStoneMat);
    towerTop.position.set(towerX, towerY + 9.2, towerZ);
    towerTop.rotation.y = 0.6;
    towerTop.castShadow = true;
    this.group.add(towerTop);
    this.staticColliders.push({
      id: 'west_watchtower',
      x: towerX,
      y: towerY,
      z: towerZ,
      radius: 3.7,
      height: 11,
    });

    // 6. Two Weathered Timber & Stone Valley Bridges across the Emerald River (Screenshot 5)
    const buildValleyBridge = (bx: number, bz: number, rotY: number, length: number, width: number) => {
      const bridgeY = 1.65;
      const bg = new THREE.Group();
      bg.position.set(bx, bridgeY, bz);
      bg.rotation.y = rotY;

      const plankGeo = new THREE.BoxGeometry(width, 0.28, length);
      const deck = new THREE.Mesh(plankGeo, woodMat);
      deck.castShadow = true;
      deck.receiveShadow = true;
      bg.add(deck);

      // Cross-beam planks & piers
      const pierGeo = new THREE.CylinderGeometry(0.42, 0.55, 4.2, 7);
      [-length * 0.34, 0, length * 0.34].forEach((pz) => {
        [-width * 0.42, width * 0.42].forEach((px) => {
          const pier = new THREE.Mesh(pierGeo, mossStoneMat);
          pier.position.set(px, -1.9, pz);
          bg.add(pier);
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.15, 0.24), woodMat);
          post.position.set(px, 0.65, pz);
          bg.add(post);
        });
      });

      const railGeo = new THREE.BoxGeometry(0.16, 0.16, length);
      [-width * 0.44, width * 0.44].forEach((px) => {
        const rail = new THREE.Mesh(railGeo, woodMat);
        rail.position.set(px, 1.05, 0);
        bg.add(rail);
      });

      this.group.add(bg);
      this.walkableDecks.push({
        x: bx,
        z: bz,
        halfW: width * 0.5,
        halfD: length * 0.5 + 1.2,
        rotY,
        startY: bridgeY + 0.16,
        endY: bridgeY + 0.16,
      });
    };

    buildValleyBridge(-34, -98, 0.08, 22, 4.8);
    buildValleyBridge(46, -107, -0.05, 22, 4.8);
    buildValleyBridge(138, -172, -0.58, 24, 5.2);

    // Roadside glowing iron lanterns guiding players from Spawn -> Crossroads Village -> Stone Citadel -> Gorge Bridge
    const roadLanternCoords: [number, number][] = [
      [14, 18], [-16, -24], [-42, -52], [-64, -74], [-40, -84], [40, -68], [96, -138], [176, -194], [218, -222],
    ];
    const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.35 });
    const lanternGlassMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    const postGeo = new THREE.CylinderGeometry(0.1, 0.14, 3.2, 6);
    const bulbGeo = new THREE.OctahedronGeometry(0.28, 0);
    roadLanternCoords.forEach(([lx, lz], idx) => {
      const ly = Math.max(0.8, this.getGroundHeight(lx, lz));
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(lx, ly + 1.6, lz);
      post.castShadow = true;
      this.group.add(post);
      const bulb = new THREE.Mesh(bulbGeo, lanternGlassMat);
      bulb.position.set(lx, ly + 3.35, lz);
      this.group.add(bulb);
      this.staticColliders.push({
        id: `road_lantern_${idx}`,
        x: lx,
        y: ly,
        z: lz,
        radius: 0.35,
        height: 3.4,
      });
    });

    void cliffRockMat;
  }

  private buildZephyrWindTurbines() {
    const towerMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42, metalness: 0.15 });
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.1 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.4 });

    const coords: [number, number][] = [
      [-520, -480],
      [-640, -260],
      [540, -420],
      [620, 260],
    ];

    coords.forEach(([tx, tz], idx) => {
      const gy = this.getGroundHeight(tx, tz);
      if (gy < 1.5) return;
      const turbine = new THREE.Group();
      turbine.position.set(tx, gy, tz);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, 22, 12), towerMat);
      mast.position.y = 11;
      mast.castShadow = true;
      turbine.add(mast);

      const rotor = new THREE.Group();
      rotor.position.set(0, 21.5, 0.9);
      rotor.rotation.z = idx * 0.8;

      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 12), hubMat);
      rotor.add(hub);

      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(0, 0);
      bladeShape.lineTo(0.45, 2);
      bladeShape.lineTo(0.18, 9.2);
      bladeShape.lineTo(-0.18, 9.2);
      bladeShape.lineTo(-0.32, 1.8);
      bladeShape.closePath();
      const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.14, bevelEnabled: false });

      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(bladeGeo, bladeMat);
        blade.rotation.z = (b / 3) * Math.PI * 2;
        blade.castShadow = true;
        rotor.add(blade);
      }

      turbine.add(rotor);
      turbine.rotation.y = Math.PI * 0.38;
      this.registerTurbineRotor(rotor);
      this.addSceneObj(turbine);
      this.registerStaticCollider({
        id: `turbine_${idx}`,
        x: tx,
        y: gy,
        z: tz,
        radius: 1.05,
        height: 22,
      });
    });
  }

  private buildCinderpeakVolcanoDetails() {
    const vx = VOLCANO_X;
    const vz = VOLCANO_Z;
    const topY = Math.max(24, this.getGroundHeight(vx, vz));
    const lavaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(vx, topY, vz),
      new THREE.Vector3(vx + 55, topY * 0.72, vz + 32),
      new THREE.Vector3(vx + 135, topY * 0.36, vz + 72),
      new THREE.Vector3(vx + 220, 3.2, vz + 118),
    ]);
    const lavaGeo = new THREE.TubeGeometry(lavaCurve, 28, 4.2, 8, false);
    const lavaMat = new THREE.ShaderMaterial({
      uniforms: this.lavaUniforms,
      fog: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float flow = sin(vUv.x * 28.0 - uTime * 3.2) * cos(vUv.y * 12.0 + uTime * 1.4);
          vec3 crust = vec3(0.68, 0.22, 0.08);
          vec3 magma = vec3(1.0, 0.56, 0.14);
          vec3 bright = vec3(1.0, 0.92, 0.52);
          vec3 col = mix(crust, magma, smoothstep(-0.3, 0.3, flow));
          col = mix(col, bright, smoothstep(0.45, 0.85, flow));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const lavaMesh = new THREE.Mesh(lavaGeo, lavaMat);
    this.addSceneObj(lavaMesh);

    const fissureRoutes: THREE.Vector3[][] = [
      [
        new THREE.Vector3(vx + 18, topY * 0.92, vz - 28),
        new THREE.Vector3(vx + 72, topY * 0.62, vz - 68),
        new THREE.Vector3(vx + 136, topY * 0.31, vz - 112),
      ],
      [
        new THREE.Vector3(vx - 22, topY * 0.88, vz - 32),
        new THREE.Vector3(vx + 36, topY * 0.54, vz - 92),
        new THREE.Vector3(vx + 86, topY * 0.24, vz - 142),
      ],
    ];
    fissureRoutes.forEach((pts) => {
      const fGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 3.2, 6, false);
      this.addSceneObj(new THREE.Mesh(fGeo, lavaMat));
    });

    const obsMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b2e,
      roughness: 0.35,
      metalness: 0.45,
    });
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const rad = 72 + (i % 3) * 38;
      const sx = vx + Math.cos(ang) * rad;
      const sz = vz + Math.sin(ang) * rad;
      const sy = this.getGroundHeight(sx, sz);
      if (sy < 2) continue;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 10 + (i % 4) * 3, 6), obsMat);
      spire.position.set(sx, sy + 3.5, sz);
      spire.rotation.z = Math.sin(i) * 0.18;
      spire.castShadow = true;
      this.addSceneObj(spire);
      this.registerStaticCollider({
        id: `obsidian_${i}`,
        x: sx,
        y: sy,
        z: sz,
        radius: 2.0,
        height: 11,
      });
    }
  }

  private buildSkyIslandsAndHorizonTree() {
    if (this.skyIslandsGroup) return;
    const g = new THREE.Group();
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.92 });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x3f7d3a, roughness: 0.85 });
    const waterFallMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.65 });

    const skySpecs: [number, number, number, number][] = [
      [-1150, 290, -1850, 95],
      [1120, 340, -1720, 115],
      [-580, 410, -2350, 72],
      [640, 260, -2100, 82],
    ];
    skySpecs.forEach(([sx, sy, sz, rad], idx) => {
      const isl = new THREE.Group();
      isl.position.set(sx, sy, sz);
      const under = new THREE.Mesh(new THREE.ConeGeometry(rad, rad * 1.15, 7), rockMat);
      under.rotation.x = Math.PI;
      under.position.y = -rad * 0.52;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.96, rad, rad * 0.24, 9), mossMat);
      top.position.y = 0;
      isl.add(under, top);
      for (let sp = 0; sp < 3; sp++) {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.14, rad * 0.48, 5), rockMat);
        spire.position.set((sp - 1) * rad * 0.34, rad * 0.25, (idx % 2 === 0 ? 1 : -1) * rad * 0.15);
        isl.add(spire);
      }
      const wf = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.05, rad * 0.08, rad * 1.6, 6), waterFallMat);
      wf.position.set(rad * 0.35, -rad * 0.85, rad * 0.25);
      isl.add(wf);
      g.add(isl);
    });

    // Colossal distant Horizon World Tree silhouette visible from Northern Overlooks (Screenshot 4)
    const wt = new THREE.Group();
    wt.position.set(0, 10, -3400);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c473b, roughness: 0.95 });
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0x67b87e,
      emissive: 0x10b981,
      emissiveIntensity: 0.2,
      roughness: 0.85,
    });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(72, 165, 520, 12), trunkMat);
    trunk.position.y = 250;
    wt.add(trunk);
    [
      [0, 560, 0, 340],
      [-180, 510, 60, 220],
      [190, 525, -40, 230],
    ].forEach(([cx, cy, cz, r]) => {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), crownMat);
      dome.scale.set(1.25, 0.56, 1.25);
      dome.position.set(cx, cy, cz);
      wt.add(dome);
    });
    g.add(wt);

    this.skyIslandsGroup = g;
    this.group.add(g);
  }

  private buildSakuraShrineVillage() {
    // Handcrafted Sakura Torii Shrine Village (-980, -1550) surrounded by palisade + single Torii entrance
    const vx = -980;
    const vz = -1550;
    const vy = Math.max(2.0, this.getGroundHeight(vx, vz));

    const toriiMat = new THREE.MeshStandardMaterial({ color: 0xb92b27, roughness: 0.52 });
    const toriiDarkMat = new THREE.MeshStandardMaterial({ color: 0x3b1816, roughness: 0.7 });
    const stoneLionMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0x8f8a7e,
      roughness: 0.88,
    });
    const fenceWoodMat = new THREE.MeshStandardMaterial({
      map: getBarkTexture(),
      color: 0x6d543c,
      roughness: 0.9,
    });
    const sakuraWallMat = new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.84 });
    const sakuraRoofMat = new THREE.MeshStandardMaterial({ color: 0x2c323b, roughness: 0.78 });
    const sakuraTimberMat = new THREE.MeshStandardMaterial({ color: 0x432b1c, roughness: 0.88 });
    const cherryTrunkMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x4d3324, roughness: 0.92 });
    const cherryBlossomMatA = new THREE.MeshStandardMaterial({ color: 0xf9b8d4, roughness: 0.8 });
    const cherryBlossomMatB = new THREE.MeshStandardMaterial({ color: 0xfce7f3, roughness: 0.78 });

    // Wooden palisade surrounding Sakura Village with ONE southern Torii gate
    this.buildVillagePalisade(vx, vz, 58, Math.PI * 0.5, fenceWoodMat);

    // Helper for grand Vermilion Torii Gates + flanking Stone Guardian Lions
    const spawnGrandTorii = (gx: number, gz: number, rotY: number, gateId: string) => {
      const gy = Math.max(1.8, this.getGroundHeight(gx, gz));
      const torii = new THREE.Group();
      torii.position.set(gx, gy, gz);
      torii.rotation.y = rotY;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);

      [-2.8, 2.8].forEach((px, idx) => {
        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.9, 10), toriiDarkMat);
        plinth.position.set(px, 0.45, 0);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 8.2, 12), toriiMat);
        post.position.set(px, 4.1, 0);
        post.castShadow = true;
        torii.add(plinth, post);

        const wx = gx + px * cosR;
        const wz = gz - px * sinR;
        this.registerStaticCollider({
          id: `${gateId}_post_${idx}`,
          x: wx,
          y: gy,
          z: wz,
          radius: 0.65,
          height: 8.6,
        });
      });

      const kasagi = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.72, 1.05), toriiDarkMat);
      kasagi.position.y = 8.45;
      kasagi.castShadow = true;
      const kasagiRed = new THREE.Mesh(new THREE.BoxGeometry(9.1, 0.56, 0.92), toriiMat);
      kasagiRed.position.y = 8.05;
      const nuki = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.52, 0.62), toriiMat);
      nuki.position.y = 6.3;
      const gakuzuka = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.52), toriiDarkMat);
      gakuzuka.position.y = 7.25;
      torii.add(kasagi, kasagiRed, nuki, gakuzuka);

      [-4.2, 4.2].forEach((lx, sIdx) => {
        const ped = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.25, 1.15), stoneLionMat);
        ped.position.set(lx, 0.62, 1.45);
        ped.castShadow = true;
        const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), stoneLionMat);
        body.scale.set(0.85, 1.2, 1.15);
        body.position.set(lx, 1.65, 1.45);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 8), stoneLionMat);
        head.position.set(lx, 2.25, 1.68);
        torii.add(ped, body, head);
        const wx = gx + lx * cosR + 1.45 * sinR;
        const wz = gz - lx * sinR + 1.45 * cosR;
        this.registerStaticCollider({
          id: `${gateId}_lion_${sIdx}`,
          x: wx,
          y: gy,
          z: wz,
          radius: 0.75,
          height: 2.5,
        });
      });

      this.addSceneObj(torii);
    };

    spawnGrandTorii(vx, vz + 54, 0, 'sakura_main_gate');
    spawnGrandTorii(vx - 4, vz - 36, 0.12, 'sakura_inner_gate');

    // 6 Enterable Large Multi-Tier Japanese Houses around Sakura Shrine Village
    const sakuraHouses: [number, number, number, number, number][] = [
      [-26, 8, 0.35, 7.8, 6.8],
      [26, 6, -0.35, 7.8, 6.8],
      [-28, -22, 0.15, 8.2, 7.2],
      [28, -22, -0.15, 7.8, 7.0],
      [-14, -44, 0.05, 8.4, 7.4],
      [16, -42, -0.05, 8.0, 7.0],
    ];
    sakuraHouses.forEach(([ox, oz, rot, hw, hd], idx) => {
      const hx = vx + ox;
      const hz = vz + oz;
      const hy = this.getGroundHeight(hx, hz);
      this.addEnterableHouse(
        `sakura_village_h${idx}`,
        hx,
        hy,
        hz,
        rot,
        hw,
        hd,
        4.4,
        sakuraWallMat,
        sakuraRoofMat,
        sakuraTimberMat,
        'japanese'
      );
    });

    // Blooming Pink Cherry Blossom Canopy Trees along the shrine perimeter
    for (let c = 0; c < 18; c++) {
      const ang = (c / 18) * Math.PI * 2;
      const rad = 22 + (c % 4) * 9;
      const tx = vx + Math.cos(ang) * rad;
      const tz = vz + Math.sin(ang) * rad;
      if (getTrailMask(tx, tz) > 0.18) continue;
      const ty = this.getGroundHeight(tx, tz);
      if (ty < 1.5) continue;
      const cTree = new THREE.Group();
      cTree.position.set(tx, ty, tz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.56, 5.2, 7), cherryTrunkMat);
      trunk.position.y = 2.6;
      trunk.rotation.z = (c % 2 === 0 ? 1 : -1) * 0.08;
      trunk.castShadow = true;
      cTree.add(trunk);
      const puffs: [number, number, number, number][] = [
        [0, 5.8, 0, 3.1],
        [-2.1, 5.2, 1.2, 2.3],
        [2.2, 5.4, -1.0, 2.4],
        [0.4, 6.9, 0.8, 2.1],
      ];
      puffs.forEach(([px, py, pz, pr], pi) => {
        const puff = new THREE.Mesh(
          new THREE.IcosahedronGeometry(pr, 1),
          pi % 2 === 0 ? cherryBlossomMatA : cherryBlossomMatB
        );
        puff.scale.set(1.25, 0.65, 1.2);
        puff.position.set(px, py, pz);
        cTree.add(puff);
      });
      this.addSceneObj(cTree);
      this.registerStaticCollider({
        id: `sakura_tree_${c}`,
        x: tx,
        y: ty,
        z: tz,
        radius: 0.72,
        height: 7.4,
      });
    }

    this.spawnWorldChestDirect('chest_sakura_village', vx, vy + 0.35, vz - 18);
    this.spawnGuideNpc(
      'guide_sakura_miko',
      'Shrine Keeper Hana',
      'Sakura Guardian',
      vx + 7.5,
      vy,
      vz + 8,
      -0.3,
      0xbe185d,
      'These vermilion Torii gates protect Sakura Blossom Village. Rest inside our grand manors or barter weapons with Peddler Mei!',
      'Visit Sovereign World-Tree Overlook to the northeast or seek Anubis upon Goldenpine Peaks.',
      {
        villageName: 'Sakura Village',
        personality: 'friendly',
      }
    );
    this.spawnGuideNpc(
      'merchant_sakura_mei',
      'Peddler Mei',
      'Silk & Orb Trader',
      vx - 8.5,
      vy,
      vz + 6.5,
      0.35,
      0xdb2777,
      'These blossoms keep our craft lively. I prepare spheres and medicine by hand.',
      'Bring stone, sticks, or coal anytime for a fair exchange.',
      {
        villageName: 'Sakura Village',
        personality: 'merchant',
        isMerchant: true,
        greetingLine: 'Warm greetings under the sakura petals, traveler! Welcome to my stand.',
        conversationLine: 'I sort fresh herbs and capture orbs every morning for riders passing through the north coast.',
        offers: [
          { id: 'mei_orb', productItem: 'spheresStandard', productLabel: 'Capture Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 10 },
          { id: 'mei_aid', productItem: 'firstAid', productLabel: 'First-Aid Pack', productQty: 1, costItem: 'sticks', costLabel: 'Sticks', costQty: 10 },
          { id: 'mei_mega', productItem: 'spheresMega', productLabel: 'Mega Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 18 },
          { id: 'mei_travel', productItem: 'spheresTravel', productLabel: 'Travel Ball', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 25 },
        ],
      }
    );
  }

  private buildCoralTideResortCove() {
    // Photo-inspired Tropical Resort Cove & Multi-Level Pier (1250, -750) — Friendly Beach Settlement!
    const bx = 1250;
    const bz = -750;
    const by = Math.max(2.0, this.getGroundHeight(bx, bz));
    const flagstoneMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0x9aa2b0,
      roughness: 0.86,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      color: 0x3b3f47,
      roughness: 0.9,
    });
    const poolWaterMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.48,
      roughness: 0.16,
      transparent: true,
      opacity: 0.88,
    });
    const pierDeckMat = new THREE.MeshStandardMaterial({
      map: getBarkTexture(),
      color: 0x8b623f,
      roughness: 0.88,
    });
    const palmTrunkMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x8b6343, roughness: 0.9 });
    const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x3f8f29, roughness: 0.78, side: THREE.DoubleSide });
    const flowerMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.65 });
    const villaWallMat = new THREE.MeshStandardMaterial({ color: 0xf6ebd8, roughness: 0.84 });
    const villaRoofMat = new THREE.MeshStandardMaterial({ color: 0x9a4424, roughness: 0.82 });

    // Wooden palisade along inland side leaving ONE western entrance gate & open turquoise beachfront east
    this.buildVillagePalisade(bx, bz, 56, Math.PI, this.sharedCottageTimberMat);

    // 1. Hot-Spring Bathhouse Stone Terrace overlooking the beach
    const g = new THREE.Group();
    g.position.set(bx - 10, by, bz + 8);
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(16, 0.6, 14), flagstoneMat);
    terrace.position.y = 0.25;
    terrace.receiveShadow = true;
    g.add(terrace);
    const poolRim = new THREE.Mesh(new THREE.TorusGeometry(4.0, 0.78, 8, 16), darkStoneMat);
    poolRim.rotation.x = Math.PI / 2;
    poolRim.position.set(0, 0.78, 0);
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.45, 18), poolWaterMat);
    poolWater.position.set(0, 0.72, 0);
    const wfRock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.0, 1), darkStoneMat);
    wfRock.scale.set(1.0, 1.4, 1.15);
    wfRock.position.set(-3.8, 1.9, -1.2);
    const cascade = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.2, 1.0), poolWaterMat);
    cascade.position.set(-2.7, 1.4, -0.8);
    cascade.rotation.z = -0.25;
    const pinkCluster = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 0), flowerMat);
    pinkCluster.position.set(2.5, 1.08, 2.4);
    g.add(poolRim, poolWater, wfRock, cascade, pinkCluster);
    this.addSceneObj(g);
    this.registerWalkableDeck({
      x: bx - 10,
      z: bz + 8,
      halfW: 8.0,
      halfD: 7.0,
      rotY: 0,
      startY: by + 0.55,
      endY: by + 0.55,
    });

    // 2. Multi-level Wooden Harbor Resort Pier extending East over Turquoise Cove Water (Photo 6)
    const pier = new THREE.Group();
    const pierX = bx + 28;
    const pierZ = bz - 6;
    const pierY = Math.max(2.1, by - 0.5);
    pier.position.set(pierX, pierY, pierZ);
    const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(28, 0.42, 22), pierDeckMat);
    mainDeck.receiveShadow = true;
    pier.add(mainDeck);
    for (let px = -12; px <= 12; px += 6) {
      for (let pz = -9; pz <= 9; pz += 6) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 5.2, 6), this.sharedCottageTimberMat);
        piling.position.set(px, -2.5, pz);
        pier.add(piling);
      }
    }
    const upperPier = new THREE.Mesh(new THREE.BoxGeometry(12, 0.4, 12), pierDeckMat);
    upperPier.position.set(-4, 2.4, -4);
    pier.add(upperPier);
    this.addSceneObj(pier);
    this.registerWalkableDeck({
      x: pierX,
      z: pierZ,
      halfW: 14,
      halfD: 11,
      rotY: 0,
      startY: pierY + 0.22,
      endY: pierY + 0.22,
    });

    // 3. Large Coastal Villas & Harbor Lodge
    const villas: [number, number, number, number, number][] = [
      [-28, -22, 0.2, 7.6, 6.8],
      [-26, 22, -0.25, 7.4, 6.6],
      [4, -32, 0.0, 8.2, 7.0],
      [2, 32, Math.PI, 7.6, 6.8],
      [24, -26, -0.4, 7.4, 6.6],
    ];
    villas.forEach(([ox, oz, rot, hw, hd], idx) => {
      const hx = bx + ox;
      const hz = bz + oz;
      this.addEnterableHouse(
        `coral_resort_h${idx}`,
        hx,
        this.getGroundHeight(hx, hz),
        hz,
        rot,
        hw,
        hd,
        4.1,
        villaWallMat,
        villaRoofMat,
        this.sharedCottageTimberMat
      );
    });

    // 4. Palm Grove Framing the Tropical Beach
    [
      [-4, 12, 0.14],
      [6, -12, -0.1],
      [18, 12, 0.12],
      [-16, -8, -0.12],
      [34, 4, 0.08],
      [30, -18, -0.14],
    ].forEach(([px, pz, tilt], idx) => {
      const wx = bx + px;
      const wz = bz + pz;
      const wy = Math.max(1.2, this.getGroundHeight(wx, wz));
      const palm = new THREE.Group();
      palm.position.set(wx, wy, wz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 9.2, 8), palmTrunkMat);
      trunk.position.y = 4.6;
      trunk.rotation.z = tilt;
      palm.add(trunk);
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 3.8), palmLeafMat);
        const ang = (f / 6) * Math.PI * 2;
        frond.position.set(Math.sin(ang) * 1.45 - tilt * 4.0, 9.0, Math.cos(ang) * 1.45);
        frond.rotation.y = ang;
        frond.rotation.x = 0.38;
        palm.add(frond);
      }
      this.addSceneObj(palm);
      this.registerStaticCollider({
        id: `coral_palm_${idx}`,
        x: wx,
        y: wy,
        z: wz,
        radius: 0.45,
        height: 9.2,
      });
    });

    this.spawnWorldChestDirect('chest_coral_resort', bx + 26, pierY + 0.25, bz - 6);
    this.spawnGuideNpc(
      'merchant_coral_kai',
      'Harbor Trader Kai',
      'Coastal Merchant & Fisherman',
      bx + 10,
      by,
      bz + 4,
      -0.8,
      0x0284c7,
      'The harbor tides bring plenty of fish and coastal supplies.',
      'Explore south along the coast to reach Cascade Gorge Fortress.',
      {
        villageName: 'Coral Harbor',
        personality: 'merchant',
        isMerchant: true,
        greetingLine: 'Ahoy there, traveler! Welcome down to Coral Tide Harbor.',
        conversationLine: 'Our piers have been busy all morning curing seafood and packing travel spheres for long sea crossings.',
        offers: [
          { id: 'kai_food', productItem: 'cookedFood', productLabel: 'Cooked Meal', productQty: 1, costItem: 'sticks', costLabel: 'Sticks', costQty: 5 },
          { id: 'kai_fluids', productItem: 'aquaticFluids', productLabel: 'Pal Fluids', productQty: 1, costItem: 'wood', costLabel: 'Wood', costQty: 12 },
          { id: 'kai_mega', productItem: 'spheresMega', productLabel: 'Mega Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 18 },
          { id: 'kai_travel', productItem: 'spheresTravel', productLabel: 'Travel Ball', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 25 },
        ],
      }
    );
  }

  private buildCascadeGorgeFortress() {
    // Photo-inspired 3-Story Cliffside Timber Fortress & Waterfall Gorge (1380, 980) — Images 8 & 10!
    const fx = 1380;
    const fz = 980;
    const fy = Math.max(6.0, this.getGroundHeight(fx, fz));
    const logMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x7c5436, roughness: 0.88 });
    const plankMat = new THREE.MeshStandardMaterial({ color: 0xb68a5c, roughness: 0.84 });
    const shingleMat = new THREE.MeshStandardMaterial({ color: 0x7a3820, roughness: 0.85 });
    const cliffMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      color: 0x4b5563,
      roughness: 0.92,
    });
    const wfWaterMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.52,
      transparent: true,
      opacity: 0.84,
      roughness: 0.14,
    });

    this.buildVillagePalisade(fx, fz, 62, -Math.PI * 0.75, logMat);

    // 1. Roaring Cliffside Waterfall & Gorge Pool on South-West Edge
    const wfGroup = new THREE.Group();
    wfGroup.position.set(fx - 26, fy, fz + 22);
    const upperLedge = new THREE.Mesh(new THREE.BoxGeometry(22, 12, 16), cliffMat);
    upperLedge.position.set(-4, 4, -8);
    const wfSheet = new THREE.Mesh(new THREE.BoxGeometry(10, 18, 2.2), wfWaterMat);
    wfSheet.position.set(0, -1, 0);
    wfSheet.rotation.x = 0.2;
    const plungePool = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 0.6, 18), wfWaterMat);
    plungePool.position.set(2, -9.5, 8);
    wfGroup.add(upperLedge, wfSheet, plungePool);
    this.addSceneObj(wfGroup);

    // 2. Grand 3-Story Multi-Gable Timber Fortress & Workshop Annex
    this.addEnterableHouse(
      'cascade_fortress_main',
      fx,
      fy,
      fz - 8,
      0.1,
      10.5,
      9.2,
      5.4,
      plankMat,
      shingleMat,
      logMat
    );
    const upperLodge = new THREE.Group();
    upperLodge.position.set(fx, fy + 6.4, fz - 8);
    upperLodge.rotation.y = 0.1;
    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(15.5, 4.4, 13.5), plankMat);
    tier2.position.y = 2.2;
    tier2.castShadow = true;
    const roof2 = new THREE.Mesh(new THREE.ConeGeometry(12.2, 4.2, 4), shingleMat);
    roof2.rotation.y = Math.PI / 4;
    roof2.position.y = 6.3;
    const sideBarn = new THREE.Mesh(new THREE.BoxGeometry(9.0, 5.2, 8.2), plankMat);
    sideBarn.position.set(14.5, -1.8, 3.0);
    const barnRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 3.2, 4), shingleMat);
    barnRoof.rotation.y = Math.PI / 4;
    barnRoof.position.set(14.5, 2.4, 3.0);
    upperLodge.add(tier2, roof2, sideBarn, barnRoof);
    this.addSceneObj(upperLodge);

    // 3. Enclosed Pal Ranch Pen + Stone Ridge Watchtower
    const ranch = new THREE.Group();
    ranch.position.set(fx + 22, fy, fz + 20);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.3, 3.4), logMat);
      post.position.set(Math.cos(a) * 6.5, 0.65, Math.sin(a) * 6.5);
      post.rotation.y = -a;
      ranch.add(post);
    }
    this.addSceneObj(ranch);

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.4, 11, 10), cliffMat);
    tower.position.set(fx + 32, this.getGroundHeight(fx + 32, fz - 32) + 5.2, fz - 32);
    tower.castShadow = true;
    this.addSceneObj(tower);
    this.registerStaticCollider({
      id: 'cascade_ridge_tower',
      x: fx + 32,
      y: fy,
      z: fz - 32,
      radius: 3.3,
      height: 11,
    });

    // Surrounding furnished lodge houses
    [
      [-28, -24, 0.3, 7.2, 6.4],
      [28, -14, -0.35, 7.2, 6.4],
      [-22, 6, 0.45, 6.8, 6.0],
      [18, 34, Math.PI, 7.0, 6.2],
    ].forEach(([ox, oz, rot, hw, hd], idx) => {
      const hx = fx + ox;
      const hz = fz + oz;
      this.addEnterableHouse(
        `cascade_lodge_h${idx}`,
        hx,
        this.getGroundHeight(hx, hz),
        hz,
        rot,
        hw,
        hd,
        3.9,
        plankMat,
        shingleMat,
        logMat
      );
    });

    this.spawnWorldChestDirect('chest_cascade_fortress', fx + 14, fy + 0.45, fz - 5);
    this.spawnGuideNpc(
      'merchant_cascade_vance',
      'Carpenter Vance',
      'Fortress Architect & Trader',
      fx - 6,
      fy,
      fz + 10,
      0.25,
      0xb45309,
      'Our gorge waterwheel powers the forge from dawn until dusk.',
      'Gather stones, coal, or wood if you need forged goods.',
      {
        villageName: 'Waterfall Camp',
        personality: 'merchant',
        isMerchant: true,
        greetingLine: 'Good day, builder! Step up from the falls and catch your breath.',
        conversationLine: 'We keep the timber lodge stocked with ingots, leather, and heavy-duty spheres for highland climbs.',
        offers: [
          { id: 'vance_leather', productItem: 'leather', productLabel: 'Leather Hide', productQty: 1, costItem: 'wood', costLabel: 'Wood', costQty: 8 },
          { id: 'vance_ingot', productItem: 'ingot', productLabel: 'Refined Ingot', productQty: 1, costItem: 'coal', costLabel: 'Coal', costQty: 10 },
          { id: 'vance_gunpowder', productItem: 'gunpowder', productLabel: 'Black Gunpowder', productQty: 1, costItem: 'coal', costLabel: 'Coal', costQty: 12 },
          { id: 'vance_giga', productItem: 'spheresGiga', productLabel: 'Giga Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 30 },
        ],
      }
    );
  }

  private buildGoldenpineAnubisPeaksAndVillage() {
    // Images 1, 2 & 3: Colossal Jagged Granite Spires with Anubis Monument + Abandoned Gold Hamlet (-1320, -1080)
    const gx = -1320;
    const gz = -1080;
    const gy = Math.max(4.0, this.getGroundHeight(gx, gz));
    const spireMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      color: 0x6b7078,
      roughness: 0.92,
    });
    const darkFurMat = new THREE.MeshStandardMaterial({ color: 0x201d22, roughness: 0.72 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      metalness: 0.55,
      roughness: 0.25,
    });
    const cyanGemMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.9,
      roughness: 0.15,
    });
    const pineWoodMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x5d422c, roughness: 0.9 });
    const pineWallMat = new THREE.MeshStandardMaterial({ color: 0x9e7d58, roughness: 0.88 });
    const pineRoofMat = new THREE.MeshStandardMaterial({ color: 0x5c3620, roughness: 0.86 });

    // Giant Jagged Cliff Spire North-West of Hamlet with Anubis Shrine Guardian on top!
    const peakX = gx - 42;
    const peakZ = gz - 52;
    const peakBaseY = this.getGroundHeight(peakX, peakZ);
    const spire = new THREE.Group();
    spire.position.set(peakX, peakBaseY, peakZ);
    const col1 = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 16, 46, 7), spireMat);
    col1.position.y = 22;
    col1.castShadow = true;
    const col2 = new THREE.Mesh(new THREE.ConeGeometry(7.2, 24, 6), spireMat);
    col2.position.set(-4.5, 42, 3.0);
    const col3 = new THREE.Mesh(new THREE.ConeGeometry(5.8, 19, 6), spireMat);
    col3.position.set(5.2, 41, -2.5);
    // Anubis Jackal Monument perched atop peak
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 3.6, 8), darkFurMat);
    torso.position.y = 47;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.35, 6, 12), goldMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 48.6;
    const head = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.2, 6), darkFurMat);
    head.rotation.x = Math.PI * 0.45;
    head.position.set(0, 50.0, 0.6);
    [-0.65, 0.65].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.4, 5), darkFurMat);
      ear.position.set(ex, 51.8, -0.2);
      spire.add(ear);
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), cyanGemMat);
    gem.position.set(0, 50.2, 1.35);
    spire.add(col1, col2, col3, torso, collar, head, gem);
    this.addSceneObj(spire);
    this.registerStaticCollider({
      id: 'goldenpine_anubis_spire',
      x: peakX,
      y: peakBaseY,
      z: peakZ,
      radius: 13.5,
      height: 48,
    });

    // Hollow Pine Abandoned Village: Palisade with ONE south gate + 6 empty houses with Gold Coin Stashes!
    this.buildVillagePalisade(gx, gz, 54, Math.PI * 0.5, pineWoodMat);
    const offsets: [number, number, number][] = [
      [-26, -24, 0.15],
      [26, -22, -0.2],
      [-28, 12, 1.4],
      [28, 10, -1.4],
      [-14, 34, 2.9],
      [16, 32, -2.9],
    ];
    offsets.forEach(([ox, oz, rot], idx) => {
      const hx = gx + ox;
      const hz = gz + oz;
      const hy = this.getGroundHeight(hx, hz);
      this.addEnterableHouse(
        `hollow_pine_h${idx}`,
        hx,
        hy,
        hz,
        rot,
        7.0,
        6.2,
        3.9,
        pineWallMat,
        pineRoofMat,
        pineWoodMat
      );
      if (idx % 2 === 0 || idx === 5) {
        this.spawnGoldCoinStash(
          `gold_hollow_pine_${idx}`,
          `Abandoned Settler's Gold (${45 + idx * 12}G)`,
          hx,
          hy + 0.55,
          hz,
          45 + idx * 12
        );
      }
    });
    this.spawnWorldChestDirect('chest_hollow_pine', gx, gy + 0.35, gz - 12);
  }

  private buildCrimsonCanyonOutpost() {
    // Photo-inspired Hostile Syndicate Bandit Outpost in Red-Rock Canyon (-1650, 880) — Images 4 & 7!
    const cx = -1650;
    const cz = 880;
    const cy = Math.max(4.0, this.getGroundHeight(cx, cz));
    const redRockMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      color: 0x9e4736,
      roughness: 0.9,
    });
    const scrapWoodMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x6b472f, roughness: 0.92 });
    const rustedRoofMat = new THREE.MeshStandardMaterial({ color: 0x5b3228, roughness: 0.85 });
    const autumnLeafMat = new THREE.MeshStandardMaterial({ color: 0xe68a1e, roughness: 0.84 });

    this.buildVillagePalisade(cx, cz, 56, 0, scrapWoodMat);

    // Towering Red Canyon Spire Pinnacles framing the Bandit Camp
    [
      [-58, -48, 34],
      [62, -40, 28],
      [-52, 54, 30],
    ].forEach(([ox, oz, h], idx) => {
      const rx = cx + ox;
      const rz = cz + oz;
      const ry = this.getGroundHeight(rx, rz);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 9.2, h, 7), redRockMat);
      pillar.position.set(rx, ry + h * 0.45, rz);
      pillar.castShadow = true;
      this.addSceneObj(pillar);
      this.registerStaticCollider({ id: `crimson_pillar_${idx}`, x: rx, y: ry, z: rz, radius: 7.4, height: h });
    });

    // Campfire & Crates in Outpost Courtyard + 6 Bandit Timber Halls
    const campfire = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), this.sharedWindowGlowMat);
    campfire.position.set(cx, cy + 0.55, cz);
    this.addSceneObj(campfire);

    [
      [-24, -22, 0.25],
      [22, -24, -0.3],
      [-26, 20, 1.3],
      [24, 18, -1.2],
      [0, -34, 0.0],
      [-10, 32, 3.0],
    ].forEach(([ox, oz, rot], idx) => {
      const hx = cx + ox;
      const hz = cz + oz;
      const hy = this.getGroundHeight(hx, hz);
      this.addEnterableHouse(
        `crimson_outpost_h${idx}`,
        hx,
        hy,
        hz,
        rot,
        6.8,
        6.0,
        3.8,
        scrapWoodMat,
        rustedRoofMat,
        this.sharedCottageTimberMat
      );
    });

    // Autumn Amber Trees around the Syndicate Outpost (Image 7)
    for (let t = 0; t < 6; t++) {
      const a = (t / 6) * Math.PI * 2 + 0.3;
      const tx = cx + Math.cos(a) * 38;
      const tz = cz + Math.sin(a) * 38;
      const ty = this.getGroundHeight(tx, tz);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, 5.2, 6), scrapWoodMat);
      tr.position.set(tx, ty + 2.6, tz);
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 1), autumnLeafMat);
      cr.position.set(tx, ty + 6.0, tz);
      this.addSceneObj(tr);
      this.addSceneObj(cr);
    }

    this.spawnWorldChestDirect('chest_crimson_outpost_1', cx, cy + 0.35, cz - 14);
    this.spawnWorldChestDirect('chest_crimson_outpost_2', cx + 18, cy + 0.35, cz + 12);
    this.spawnGoldCoinStash('gold_crimson_outpost', 'Syndicate Stolen Pouch (90G)', cx - 14, cy + 0.35, cz + 10, 90);
  }

  private buildWestbridgeStockade() {
    // Hostile Bandit Village at (-680, 240)
    const cx = -680;
    const cz = 240;
    const cy = Math.max(2.0, this.getGroundHeight(cx, cz));
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x7c5a3e, roughness: 0.9 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x3f2c22, roughness: 0.86 });

    this.buildVillagePalisade(cx, cz, 52, Math.PI * 0.15, this.sharedCottageTimberMat);
    [
      [-22, -20, 0.2],
      [20, -22, -0.2],
      [-24, 18, 1.4],
      [22, 18, -1.4],
      [0, -30, 0],
      [0, 30, Math.PI],
    ].forEach(([ox, oz, rot], idx) => {
      const hx = cx + ox;
      const hz = cz + oz;
      this.addEnterableHouse(
        `westbridge_h${idx}`,
        hx,
        this.getGroundHeight(hx, hz),
        hz,
        rot,
        6.6,
        6.0,
        3.8,
        wallMat,
        roofMat,
        this.sharedCottageTimberMat
      );
    });
    this.spawnWorldChestDirect('chest_westbridge_loot', cx, cy + 0.35, cz - 8);
    this.spawnGoldCoinStash('gold_westbridge_stash', 'Bandit Paybox (65G)', cx + 12, cy + 0.35, cz + 10, 65);
  }

  private buildTurquoiseMarshVillage() {
    // Abandoned Marsh Stilt Village (620, 480) — Empty houses containing Gold Coin Stashes!
    const mx = 620;
    const mz = 480;
    const my = Math.max(2.2, this.getGroundHeight(mx, mz));
    const marshWallMat = new THREE.MeshStandardMaterial({ color: 0xc2b89a, roughness: 0.88 });
    const marshRoofMat = new THREE.MeshStandardMaterial({ color: 0x2f5e4e, roughness: 0.84 });

    this.buildVillagePalisade(mx, mz, 50, -Math.PI * 0.5, this.sharedCottageTimberMat);
    [
      [-22, -18, 0.15],
      [22, -18, -0.15],
      [-24, 16, 1.4],
      [24, 16, -1.4],
      [-10, 30, Math.PI],
      [12, 30, Math.PI],
    ].forEach(([ox, oz, rot], idx) => {
      const hx = mx + ox;
      const hz = mz + oz;
      const hy = Math.max(my, this.getGroundHeight(hx, hz));
      this.addEnterableHouse(
        `marsh_abandoned_h${idx}`,
        hx,
        hy,
        hz,
        rot,
        6.6,
        6.0,
        3.8,
        marshWallMat,
        marshRoofMat,
        this.sharedCottageTimberMat
      );
      if (idx < 3) {
        this.spawnGoldCoinStash(
          `gold_marsh_stilt_${idx}`,
          `Forgotten Marsh Coin Bag (${50 + idx * 15}G)`,
          hx,
          hy + 0.55,
          hz,
          50 + idx * 15
        );
      }
    });
    this.spawnWorldChestDirect('chest_marsh_abandoned', mx, my + 0.35, mz - 10);
  }

  private buildEasternCitadel() {
    // Eastern Stone Citadel centered at (360, -340) + surrounding garrison houses + palisade
    const cx = 360;
    const cz = -340;
    const cy = this.getGroundHeight(cx, cz);
    const castleStoneMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0x94a3b8,
      roughness: 0.86,
    });
    const castleTrimMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0x64748b,
      roughness: 0.82,
    });
    const royalCarpetMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.78 });

    this.buildVillagePalisade(cx, cz, 56, Math.PI * 0.75, this.sharedCottageTimberMat);
    [
      [-32, -24, 0.35],
      [34, -22, -0.35],
      [-34, 24, 1.2],
      [34, 24, -1.2],
    ].forEach(([ox, oz, rot], idx) => {
      const hx = cx + ox;
      const hz = cz + oz;
      this.addEnterableHouse(
        `citadel_garrison_h${idx}`,
        hx,
        this.getGroundHeight(hx, hz),
        hz,
        rot,
        6.8,
        6.2,
        3.9,
        castleStoneMat,
        royalCarpetMat,
        this.sharedCottageTimberMat
      );
    });

    this.addEnterableStoneCastle(
      'emerald_citadel',
      cx,
      cy,
      cz,
      castleStoneMat,
      castleTrimMat,
      this.sharedCottageTimberMat,
      royalCarpetMat,
      {
        name: 'Warden Lyra',
        role: 'Citadel Strategist',
        cloakHex: 0x1d4ed8,
        dialogue:
          'Strong wild Pals never attack unprovoked—respect them and explore far across Coral Harbor, Waterfall Camp, and Green Oasis far to the north!',
        nextGoal:
          'Climb the Stone Fort stairs for the sky chest, or follow the northern canyon trail to Green Oasis.',
      }
    );
  }

  private buildOasisCanyonSanctuary() {
    // Far-North Oasis Waterfall Canyon Sanctuary (0, -1720) — faithful to both attached screenshots
    const OX = OASIS_SANCTUARY_X;
    const OZ = OASIS_SANCTUARY_Z;
    const plateauY = 8.5;
    const plazaY = 8.65;

    const sandstoneMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      color: 0xc97b50,
      roughness: 0.9,
    });
    const cliffStrataMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      color: 0xa45839,
      roughness: 0.92,
    });
    const darkDamMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0x4b535e,
      roughness: 0.88,
    });
    const flagstoneMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0xd4be9c,
      roughness: 0.82,
    });
    const plazaTileMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0xbcb3a2,
      roughness: 0.8,
    });
    const timberMat = new THREE.MeshStandardMaterial({
      map: getBarkTexture(),
      color: 0x7c4a26,
      roughness: 0.84,
    });
    const awningRedMat = new THREE.MeshStandardMaterial({ color: 0x8f2822, roughness: 0.78 });
    const awningGoldMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75 });
    const statueStoneMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      color: 0xb89674,
      roughness: 0.84,
    });
    const statueEyeMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    const glassSageMat = new THREE.MeshStandardMaterial({
      color: 0x8fd4b2,
      emissive: 0x2f6f58,
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.68,
      roughness: 0.18,
      metalness: 0.12,
    });
    const glassFrameMat = new THREE.MeshStandardMaterial({
      color: 0x5c7c6f,
      roughness: 0.68,
      metalness: 0.22,
    });
    const turquoiseWaterMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0e7490,
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: 0.84,
      roughness: 0.14,
      metalness: 0.12,
    });
    const waterfallSheetMat = new THREE.MeshStandardMaterial({
      color: 0xa5f3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.48,
      transparent: true,
      opacity: 0.82,
      roughness: 0.12,
    });
    const foamMat = new THREE.MeshStandardMaterial({
      color: 0xf0fdfa,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: 0.78,
      roughness: 0.35,
    });
    const palmTrunkMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x7c573c, roughness: 0.9 });
    const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x4d8c2a, roughness: 0.78, side: THREE.DoubleSide });

    // 1. Bright Turquoise Lagoon Water Crescent on Water Side (East -> North -> West, ZERO water on South land approach!)
    const lagoonGroup = new THREE.Group();
    lagoonGroup.position.set(OX, 0.22, OZ);
    const lagoonRing = new THREE.Mesh(
      new THREE.RingGeometry(48, 114, 48, 1, -Math.PI * 0.12, Math.PI * 1.24),
      turquoiseWaterMat
    );
    lagoonRing.rotation.x = -Math.PI / 2;
    lagoonRing.receiveShadow = true;
    lagoonGroup.add(lagoonRing);

    const innerFoam = new THREE.Mesh(
      new THREE.RingGeometry(51.5, 55.2, 42, 1, -Math.PI * 0.12, Math.PI * 1.24),
      foamMat
    );
    innerFoam.rotation.x = -Math.PI / 2;
    innerFoam.position.y = 0.04;
    lagoonGroup.add(innerFoam);
    this.addSceneObj(lagoonGroup);

    // 2. Massive Carved Dark-Stone Dam Wall & Flanking Sandstone Cliffs on the Back / Water Side
    const damGroup = new THREE.Group();
    damGroup.position.set(OX, 0, OZ - 102);
    const mainDamWall = new THREE.Mesh(new THREE.BoxGeometry(235, 62, 16), darkDamMat);
    mainDamWall.position.set(0, 31, -4);
    mainDamWall.receiveShadow = true;
    damGroup.add(mainDamWall);

    // Architectural stepped buttresses along the carved dam wall
    for (let b = -4; b <= 4; b++) {
      const buttress = new THREE.Mesh(new THREE.BoxGeometry(9.5, 58, 7.5), darkDamMat);
      buttress.position.set(b * 24, 29, 4.5);
      buttress.castShadow = true;
      buttress.receiveShadow = true;
      damGroup.add(buttress);
    }
    this.addSceneObj(damGroup);
    this.registerStaticCollider({ id: 'oasis_dam_wall', x: OX, y: 0, z: OZ - 106, radius: 22, height: 64 });

    // Stratified Sandstone Canyon Pillars flanking ONLY the North, West & East Water Sides (South land side left open!)
    const cliffPillars: [number, number, number, number, number][] = [
      [-92, -88, 19, 54, 18],
      [92, -88, 19, 54, 18],
      [-126, -34, 22, 46, 24],
      [126, -34, 22, 46, 24],
      [-118, 18, 20, 36, 22],
      [118, 18, 20, 36, 22],
    ];
    cliffPillars.forEach(([lx, lz, rTop, h, rBot], idx) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 9), idx % 2 === 0 ? sandstoneMat : cliffStrataMat);
      col.position.set(OX + lx, h * 0.48, OZ + lz);
      col.castShadow = false;
      col.receiveShadow = true;
      this.addSceneObj(col);
      this.registerStaticCollider({ id: `oasis_cliff_${idx}`, x: OX + lx, y: 0, z: OZ + lz, radius: rBot * 0.85, height: h });
    });

    // 3. Roaring Tall Left Waterfall plunging into the Turquoise Lagoon
    const wfX = OX - 52;
    const wfZ = OZ - 88;
    const wfGroup = new THREE.Group();
    wfGroup.position.set(wfX, 0, wfZ);

    const wfBackdrop = new THREE.Mesh(new THREE.BoxGeometry(26, 56, 4.2), darkDamMat);
    wfBackdrop.position.set(0, 28, -5.5);
    wfGroup.add(wfBackdrop);

    const wfMain = new THREE.Mesh(new THREE.PlaneGeometry(21, 56, 1, 6), waterfallSheetMat);
    wfMain.position.set(0, 28, -2.5);
    wfGroup.add(wfMain);

    const streaks: THREE.Mesh[] = [];
    for (let s = 0; s < 5; s++) {
      const st = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 54), foamMat);
      st.position.set(-7.5 + s * 3.75, 27.5, -2.1 + (s % 2) * 0.35);
      wfGroup.add(st);
      streaks.push(st);
    }

    const wfFoam = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 13.5, 2.2, 18), foamMat);
    wfFoam.position.set(0, 0.9, 1.5);
    wfGroup.add(wfFoam);

    const wfRingA = new THREE.Mesh(new THREE.RingGeometry(11, 14.5, 24), foamMat);
    wfRingA.rotation.x = -Math.PI / 2;
    wfRingA.position.set(0, 0.32, 2.0);
    const wfRingB = new THREE.Mesh(new THREE.RingGeometry(15.5, 18.2, 24), foamMat);
    wfRingB.rotation.x = -Math.PI / 2;
    wfRingB.position.set(0, 0.29, 2.0);
    wfGroup.add(wfRingA, wfRingB);

    this.addSceneObj(wfGroup);
    this.oasisWaterfalls.push({ streaks, foam: wfFoam, ringA: wfRingA, ringB: wfRingB });

    // 4. Colossal Seated Stone Guardian Statue (behind the island facing South +Z)
    const statX = OX;
    const statZ = OZ - 66;
    const statGroup = new THREE.Group();
    statGroup.position.set(statX, plateauY, statZ);

    // Stepped stone pedestal & flanking stair buttresses
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(28, 6.2, 22), cliffStrataMat);
    plinth.position.set(0, 3.1, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    statGroup.add(plinth);

    // Seated crossed/folded legs & knees
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(22, 8.5, 16), statueStoneMat);
    seatBase.position.set(0, 10.2, 0.5);
    seatBase.castShadow = true;
    statGroup.add(seatBase);

    [-6.6, 6.6].forEach((kx) => {
      const knee = new THREE.Mesh(new THREE.BoxGeometry(6.8, 10.5, 11.5), statueStoneMat);
      knee.position.set(kx, 11.4, 5.2);
      knee.castShadow = true;
      statGroup.add(knee);
    });

    // Draped torso & broad carved shoulders
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.8, 16.5, 8), statueStoneMat);
    torso.position.set(0, 21.5, -1.5);
    torso.scale.set(1.15, 1, 0.82);
    torso.castShadow = true;
    statGroup.add(torso);

    const chestCollar = new THREE.Mesh(new THREE.BoxGeometry(18.5, 4.4, 9.6), statueStoneMat);
    chestCollar.position.set(0, 28.2, -0.8);
    chestCollar.castShadow = true;
    statGroup.add(chestCollar);

    // Giant resting forearms & sculpted stone hands/fingers resting squarely over the knees
    [-1, 1].forEach((side) => {
      const upperArm = new THREE.Mesh(new THREE.BoxGeometry(4.4, 12.2, 4.8), statueStoneMat);
      upperArm.position.set(side * 9.2, 22.8, 1.2);
      upperArm.rotation.x = -0.35;
      upperArm.rotation.z = side * -0.14;
      upperArm.castShadow = true;
      statGroup.add(upperArm);

      const forearm = new THREE.Mesh(new THREE.BoxGeometry(4.6, 4.2, 10.2), statueStoneMat);
      forearm.position.set(side * 7.0, 16.9, 5.6);
      forearm.rotation.y = side * -0.18;
      forearm.castShadow = true;
      statGroup.add(forearm);

      const handBase = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.8, 4.6), statueStoneMat);
      handBase.position.set(side * 6.2, 16.6, 10.4);
      statGroup.add(handBase);

      for (let f = -1.5; f <= 1.5; f += 1) {
        const finger = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.1, 3.2), statueStoneMat);
        finger.position.set(side * 6.2 + f * 1.1, 15.6, 12.4);
        finger.rotation.x = 0.42;
        statGroup.add(finger);
      }
    });

    // Hooded Guardian Head & Jackal/Crown Ears
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.8, 7.6, 8), statueStoneMat);
    hood.position.set(0, 33.4, 0.2);
    hood.castShadow = true;
    statGroup.add(hood);

    const helmDome = new THREE.Mesh(new THREE.SphereGeometry(4.4, 10, 8), statueStoneMat);
    helmDome.position.set(0, 36.8, 0.6);
    statGroup.add(helmDome);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.6, 4.2), statueStoneMat);
    snout.position.set(0, 34.4, 4.2);
    statGroup.add(snout);

    [-2.4, 2.4].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(1.3, 6.2, 5), statueStoneMat);
      ear.position.set(ex, 40.4, -0.3);
      ear.rotation.z = ex < 0 ? 0.12 : -0.12;
      statGroup.add(ear);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.45, 0.35), statueEyeMat);
      eye.position.set(ex * 0.55, 35.5, 4.8);
      statGroup.add(eye);
    });

    this.addSceneObj(statGroup);
    this.registerStaticCollider({ id: 'oasis_guardian_statue', x: statX, y: plateauY, z: statZ, radius: 13.5, height: 42 });

    // Central stair ramp leading from the back of the plaza up toward the Guardian Statue base
    this.registerWalkableDeck({
      x: OX,
      z: OZ - 44,
      halfW: 5.5,
      halfD: 8.5,
      rotY: 0,
      startY: plazaY,
      endY: plateauY + 4.2,
    });
    const statStair = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.4, 16), cliffStrataMat);
    statStair.position.set(OX, plateauY + 2.0, OZ - 44);
    statStair.rotation.x = -0.24;
    this.addSceneObj(statStair);

    // 5. Direct Wide Open Land Avenue (South road straight onto central plaza — ZERO water crossing, ZERO cliffs!)
    for (let st = 0; st < 7; st++) {
      const pz = OZ + 42 + st * 11.5;
      const py = this.getGroundHeight(OX, pz);
      const paver = new THREE.Mesh(new THREE.BoxGeometry(18, 0.36, 9.2), flagstoneMat);
      paver.position.set(OX, py + 0.04, pz);
      paver.receiveShadow = true;
      this.addSceneObj(paver);
    }

    // Scenic East Waterside Viewing Pier projecting out over the turquoise lagoon (optional scenic overlook)
    const pierX = OX + 56;
    const pierZ = OZ - 8;
    const pierY = 2.6;
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(30, 0.45, 5.4), timberMat);
    pierDeck.position.set(pierX, pierY, pierZ);
    pierDeck.receiveShadow = true;
    this.addSceneObj(pierDeck);
    for (let px = OX + 44; px <= OX + 68; px += 8) {
      [-2.1, 2.1].forEach((oz) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 6.0, 6), timberMat);
        post.position.set(px, 0.2, pierZ + oz);
        this.addSceneObj(post);
      });
    }
    this.registerWalkableDeck({
      x: pierX,
      z: pierZ,
      halfW: 15.5,
      halfD: 2.8,
      rotY: 0,
      startY: pierY + 0.22,
      endY: pierY + 0.22,
    });

    // 6. Central Plateau Flagstone Plaza & Island Water Fountain Feature
    const plazaDeck = new THREE.Mesh(new THREE.CylinderGeometry(42, 43.5, 0.65, 28), plazaTileMat);
    plazaDeck.position.set(OX, plazaY - 0.3, OZ);
    plazaDeck.receiveShadow = true;
    this.addSceneObj(plazaDeck);
    this.registerWalkableDeck({
      x: OX,
      z: OZ,
      halfW: 40,
      halfD: 40,
      rotY: 0,
      startY: plazaY,
      endY: plazaY,
    });

    // Stone perimeter curb posts & warm plaza braziers (excluding South stairway entrance)
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      if (Math.sin(ang) > 0.85 && Math.abs(Math.cos(ang)) < 0.35) continue;
      const px = OX + Math.cos(ang) * 39;
      const pz = OZ + Math.sin(ang) * 39;
      const post = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 1.1), flagstoneMat);
      post.position.set(px, plazaY + 0.68, pz);
      this.addSceneObj(post);
      if (i % 4 === 0) {
        const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), this.sharedWindowGlowMat);
        lamp.position.set(px, plazaY + 1.65, pz);
        this.addSceneObj(lamp);
      }
    }

    // Island Water Feature: Central Octagonal Reflecting Fountain & Water Basin (OX - 3, OZ + 12)
    const ftnX = OX - 3;
    const ftnZ = OZ + 12;
    const ftnGroup = new THREE.Group();
    ftnGroup.position.set(ftnX, plazaY, ftnZ);
    const basinOuter = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.0, 0.9, 8), flagstoneMat);
    basinOuter.position.y = 0.45;
    const basinWater = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 0.72, 8), turquoiseWaterMat);
    basinWater.position.y = 0.48;
    const ftnColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.0, 2.8, 8), sandstoneMat);
    ftnColumn.position.y = 1.4;
    const ftnBowl = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 0.9, 0.65, 8), flagstoneMat);
    ftnBowl.position.y = 2.6;
    const ftnJet = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.65, 2.2, 8), waterfallSheetMat);
    ftnJet.position.y = 3.5;
    const ftnRing = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.8, 16), foamMat);
    ftnRing.rotation.x = -Math.PI / 2;
    ftnRing.position.y = 0.88;
    ftnGroup.add(basinOuter, basinWater, ftnColumn, ftnBowl, ftnJet, ftnRing);
    this.addSceneObj(ftnGroup);
    this.oasisFountainJet = ftnJet;
    this.oasisFountainRing = ftnRing;
    this.registerStaticCollider({ id: 'oasis_fountain', x: ftnX, y: plazaY, z: ftnZ, radius: 5.5, height: 3.5 });

    // 7. North Main Stone Pavilion & Awning Lookout (focal plaza building from Screenshot 2)
    const pavX = OX;
    const pavZ = OZ - 28;
    const pavG = new THREE.Group();
    pavG.position.set(pavX, plazaY, pavZ);
    const pavBase = new THREE.Mesh(new THREE.BoxGeometry(19, 4.6, 9.5), flagstoneMat);
    pavBase.position.set(0, 2.3, -1.5);
    pavBase.castShadow = true;
    pavBase.receiveShadow = true;
    pavG.add(pavBase);
    [-7.5, -2.5, 2.5, 7.5].forEach((px) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.6, 0.85), sandstoneMat);
      col.position.set(px, 2.3, 4.2);
      pavG.add(col);
    });
    const pavRoofDeck = new THREE.Mesh(new THREE.BoxGeometry(20.5, 0.55, 13.5), plazaTileMat);
    pavRoofDeck.position.set(0, 4.85, 0.5);
    pavG.add(pavRoofDeck);
    const redAwning = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.35, 5.2), awningRedMat);
    redAwning.position.set(0, 7.2, 1.5);
    pavG.add(redAwning);
    [-4.8, 4.8].forEach((ax) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 2.3, 6), timberMat);
      post.position.set(ax, 6.0, 3.6);
      pavG.add(post);
    });
    const balconyRail = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.14, 6, 18, Math.PI), timberMat);
    balconyRail.rotation.x = Math.PI / 2;
    balconyRail.position.set(0, 5.55, 4.6);
    pavG.add(balconyRail);
    this.addSceneObj(pavG);
    this.addOrientedBuildingBox('oasis_pavilion', pavX, plazaY, pavZ - 1.5, 9.5, 6.5, 5.0, 0);

    // Market awnings & spice stalls flanking the plaza
    [
      [-11, -14, awningGoldMat],
      [11, -14, awningRedMat],
    ].forEach(([sx, sz, mat], idx) => {
      const stall = new THREE.Group();
      stall.position.set(OX + (sx as number), plazaY, OZ + (sz as number));
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.25, 3.6), mat as THREE.Material);
      canopy.position.set(0, 2.9, 0);
      canopy.rotation.x = 0.16;
      const counter = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.05, 1.4), timberMat);
      counter.position.set(0, 0.52, 0.4);
      stall.add(canopy, counter);
      [-2.4, 2.4].forEach((px) => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.0, 6), timberMat);
        p.position.set(px, 1.5, 1.2);
        stall.add(p);
      });
      this.addSceneObj(stall);
      this.registerStaticCollider({ id: `oasis_stall_${idx}`, x: OX + (sx as number), y: plazaY, z: OZ + (sz as number), radius: 2.2, height: 3.2 });
    });

    // 8. East Multi-Tier Sage-Green Glass Conservatory Hall (Screenshot 1!) — Enterable with Merchant Layla inside
    const consX = OX + 22;
    const consZ = OZ - 2;
    const consRot = -Math.PI * 0.5; // doorway faces West (-X) toward the central plaza
    const cW = 16.0;
    const cD = 15.0;
    const cWallH = 6.2;
    const cFloorT = 0.52;
    const cDoorW = 4.8;
    const cCos = Math.cos(consRot);
    const cSin = Math.sin(consRot);
    const consToWorld = (lx: number, lz: number): [number, number] => [
      consX + lx * cCos + lz * cSin,
      consZ - lx * cSin + lz * cCos,
    ];

    const consG = new THREE.Group();
    consG.position.set(consX, plazaY, consZ);
    consG.rotation.y = consRot;

    const consFloor = new THREE.Mesh(new THREE.BoxGeometry(cW + 1.2, cFloorT, cD + 1.2), flagstoneMat);
    consFloor.position.y = cFloorT * 0.5;
    consFloor.receiveShadow = true;
    consG.add(consFloor);
    this.registerWalkableDeck({
      x: consX,
      z: consZ,
      halfW: cW * 0.5 + 0.6,
      halfD: cD * 0.5 + 0.6,
      rotY: consRot,
      startY: plazaY + cFloorT,
      endY: plazaY + cFloorT,
    });
    const [consStepX, consStepZ] = consToWorld(0, cD * 0.5 + 1.0);
    const consStepMesh = new THREE.Mesh(new THREE.BoxGeometry(cDoorW + 1.4, cFloorT * 0.7, 1.6), flagstoneMat);
    consStepMesh.position.set(0, cFloorT * 0.35, cD * 0.5 + 0.9);
    consG.add(consStepMesh);
    this.registerWalkableDeck({
      x: consStepX,
      z: consStepZ,
      halfW: cDoorW * 0.5 + 0.7,
      halfD: 1.0,
      rotY: consRot,
      startY: plazaY + 0.1,
      endY: plazaY + cFloorT,
    });

    // Conservatory glass & stone frame walls
    const cBack = new THREE.Mesh(new THREE.BoxGeometry(cW, cWallH, 0.45), glassSageMat);
    cBack.position.set(0, cFloorT + cWallH * 0.5, -cD * 0.5);
    consG.add(cBack);
    const [cbx, cbz] = consToWorld(0, -cD * 0.5);
    this.addOrientedBuildingBox('oasis_cons_back', cbx, plazaY, cbz, cW * 0.5, cWallH + cFloorT, 0.35, consRot);

    [-1, 1].forEach((side, sIdx) => {
      const sWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, cWallH, cD), glassSageMat);
      sWall.position.set(side * (cW * 0.5), cFloorT + cWallH * 0.5, 0);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.55, cD + 0.4), glassFrameMat);
      beam.position.set(side * (cW * 0.5), cFloorT + cWallH, 0);
      consG.add(sWall, beam);
      const [sx, sz] = consToWorld(side * (cW * 0.5), 0);
      this.addOrientedBuildingBox(`oasis_cons_side_${sIdx}`, sx, plazaY, sz, 0.35, cWallH + cFloorT, cD * 0.5, consRot);
    });

    const cJambW = (cW - cDoorW) * 0.5;
    [-1, 1].forEach((side, jIdx) => {
      const lx = side * (cDoorW * 0.5 + cJambW * 0.5);
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(cJambW, cWallH, 0.45), glassSageMat);
      jamb.position.set(lx, cFloorT + cWallH * 0.5, cD * 0.5);
      consG.add(jamb);
      const [jx, jz] = consToWorld(lx, cD * 0.5);
      this.addOrientedBuildingBox(`oasis_cons_jamb_${jIdx}`, jx, plazaY, jz, cJambW * 0.5, cWallH + cFloorT, 0.35, consRot);
    });

    // Multi-tier sage-green glass roof + upper conservatory tower (matching Screenshot 1!)
    const cRoof = new THREE.Mesh(new THREE.ConeGeometry(cW * 0.72, 3.2, 4), glassSageMat);
    cRoof.rotation.y = Math.PI / 4;
    cRoof.position.set(0, cFloorT + cWallH + 1.6, 0);
    consG.add(cRoof);
    const upperTower = new THREE.Mesh(new THREE.BoxGeometry(8.5, 5.5, 8.5), glassSageMat);
    upperTower.position.set(-1.5, cFloorT + cWallH + 4.4, -1.5);
    const upperFrame = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.45, 8.8), glassFrameMat);
    upperFrame.position.set(-1.5, cFloorT + cWallH + 7.2, -1.5);
    consG.add(upperTower, upperFrame);
    this.addOrientedBuildingBox('oasis_cons_roof', consX, plazaY + cFloorT + cWallH, consZ, cW * 0.54, 7.5, cD * 0.54, consRot, true);

    // Conservatory interior counter & glowing lantern
    const laylaCounter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.05, 1.15), timberMat);
    laylaCounter.position.set(0, cFloorT + 0.52, -1.2);
    const laylaLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), this.sharedWindowGlowMat);
    laylaLantern.position.set(1.5, cFloorT + 1.32, -1.2);
    consG.add(laylaCounter, laylaLantern);
    this.registerInteriorZone({
      id: 'oasis_conservatory',
      minX: consX - 9,
      maxX: consX + 9,
      minZ: consZ - 9,
      maxZ: consZ + 9,
      minY: plazaY - 0.2,
      ceilingY: plazaY + cFloorT + cWallH + 1.5,
    });
    this.addSceneObj(consG);

    // Merchant Layla stationed INSIDE the Sage-Green Glass Conservatory
    const [laylaX, laylaZ] = consToWorld(0, -2.5);
    this.spawnGuideNpc(
      'merchant_oasis_layla',
      'Botanist Layla',
      'Glasshouse Merchant',
      laylaX,
      plazaY + cFloorT,
      laylaZ,
      consRot,
      0x0f766e,
      'This green glasshouse channels cool mist straight from the canyon falls.',
      'Bring stones, coal, or wood anytime for a fair trade.',
      {
        villageName: 'Green Oasis',
        personality: 'merchant',
        isMerchant: true,
        greetingLine: 'Welcome inside the Oasis Glasshouse, traveler! Feel free to rest out of the desert sun.',
        conversationLine: 'Our conservatory cultivates remedies and high-grade capture spheres powered by the lagoon waterfall.',
        offers: [
          { id: 'layla_aid', productItem: 'firstAid', productLabel: 'First-Aid Pack', productQty: 1, costItem: 'sticks', costLabel: 'Sticks', costQty: 10 },
          { id: 'layla_travel', productItem: 'spheresTravel', productLabel: 'Travel Ball', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 25 },
          { id: 'layla_giga', productItem: 'spheresGiga', productLabel: 'Giga Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 30 },
          { id: 'layla_ultra', productItem: 'spheresUltra', productLabel: 'Ultra Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 45 },
          { id: 'layla_parts', productItem: 'ancientCivParts', productLabel: 'Ancient Parts', productQty: 1, costItem: 'coal', costLabel: 'Coal', costQty: 24 },
        ],
      }
    );

    // 9. Enterable Stone Courtyard Houses on West & North-West Plaza + Merchants INSIDE!
    // House A: West Courtyard House facing East (+X -> rotY = Math.PI * 0.5)
    const houseAX = OX - 23;
    const houseAZ = OZ + 6;
    const houseARot = Math.PI * 0.5;
    this.addEnterableHouse(
      'oasis_house_west',
      houseAX,
      plazaY,
      houseAZ,
      houseARot,
      6.8,
      6.2,
      3.9,
      flagstoneMat,
      awningRedMat,
      timberMat,
      'cottage'
    );
    const aCounter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.02, 1.05), timberMat);
    aCounter.position.set(houseAX + Math.sin(houseARot) * -0.4, plazaY + 0.48 + 0.51, houseAZ + Math.cos(houseARot) * -0.4);
    aCounter.rotation.y = houseARot;
    this.addSceneObj(aCounter);

    const zaraX = houseAX + Math.sin(houseARot) * -1.7;
    const zaraZ = houseAZ + Math.cos(houseARot) * -1.7;
    this.spawnGuideNpc(
      'merchant_oasis_zara',
      'Shopkeeper Zara',
      'Oasis Provisioner',
      zaraX,
      plazaY + 0.48,
      zaraZ,
      houseARot,
      0xb45309,
      'Traveling north past Green Village takes plenty of food and spheres.',
      'Collect rocks or sticks outside the canyon and trade fairly here.',
      {
        villageName: 'Green Oasis',
        personality: 'merchant',
        isMerchant: true,
        greetingLine: 'Hello there, wanderer! Step right inside my shop and make yourself at home.',
        conversationLine: 'Folks crossing the long bridge always stop by for fresh food, capture spheres, and bandages.',
        offers: [
          { id: 'zara_food', productItem: 'cookedFood', productLabel: 'Cooked Meal', productQty: 1, costItem: 'sticks', costLabel: 'Sticks', costQty: 5 },
          { id: 'zara_orb', productItem: 'spheresStandard', productLabel: 'Capture Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 10 },
          { id: 'zara_mega', productItem: 'spheresMega', productLabel: 'Mega Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 18 },
          { id: 'zara_leather', productItem: 'leather', productLabel: 'Leather Hide', productQty: 1, costItem: 'wood', costLabel: 'Wood', costQty: 8 },
        ],
      }
    );

    // House B: North-West Stone House facing South (+Z -> rotY = 0)
    const houseBX = OX - 18;
    const houseBZ = OZ - 20;
    this.addEnterableHouse(
      'oasis_house_nw',
      houseBX,
      plazaY,
      houseBZ,
      0,
      6.8,
      6.2,
      3.9,
      flagstoneMat,
      awningGoldMat,
      timberMat,
      'cottage'
    );
    const bCounter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.02, 1.05), timberMat);
    bCounter.position.set(houseBX, plazaY + 0.48 + 0.51, houseBZ - 0.4);
    this.addSceneObj(bCounter);

    this.spawnGuideNpc(
      'merchant_oasis_bilal',
      'Forgemaster Bilal',
      'Oasis Smith & Trader',
      houseBX,
      plazaY + 0.48,
      houseBZ - 1.7,
      0,
      0x9a3412,
      'Everything under the Guardian statue is crafted by hand.',
      'Fair value only—more work means more materials, simple goods cost less.',
      {
        villageName: 'Green Oasis',
        personality: 'merchant',
        isMerchant: true,
        greetingLine: 'Peace upon you, traveler! Welcome inside the Oasis smithy.',
        conversationLine: 'I hammer out metal ingots and gunpowder right here beside the canyon waterfall.',
        offers: [
          { id: 'bilal_ingot', productItem: 'ingot', productLabel: 'Refined Ingot', productQty: 1, costItem: 'coal', costLabel: 'Coal', costQty: 10 },
          { id: 'bilal_gunpowder', productItem: 'gunpowder', productLabel: 'Black Gunpowder', productQty: 1, costItem: 'coal', costLabel: 'Coal', costQty: 12 },
          { id: 'bilal_travel', productItem: 'spheresTravel', productLabel: 'Travel Ball', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 25 },
          { id: 'bilal_giga', productItem: 'spheresGiga', productLabel: 'Giga Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 30 },
        ],
      }
    );

    // 10. Palm Trees around Water-Side Lagoon Shores & Ledges (land approach side kept clear!)
    const palmSpots: [number, number, number][] = [
      [96, 12, 1.2],
      [94, -18, 1.05],
      [84, -46, 1.15],
      [62, -74, 1.1],
      [-92, 14, 1.05],
      [-96, -16, 1.15],
      [-88, -44, 1.0],
      [-64, -74, 1.1],
      [26, -34, 0.85],
    ];
    palmSpots.forEach(([lx, lz, sc], idx) => {
      const wx = OX + lx;
      const wz = OZ + lz;
      const wy = Math.max(1.4, this.getGroundHeight(wx, wz));
      const palm = new THREE.Group();
      palm.position.set(wx, wy, wz);
      palm.scale.setScalar(sc);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 7.6, 7), palmTrunkMat);
      trunk.position.y = 3.8;
      trunk.rotation.z = Math.sin(idx) * 0.14;
      trunk.castShadow = false;
      palm.add(trunk);
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.8, 4), palmLeafMat);
        frond.position.set(Math.cos((f / 6) * Math.PI * 2) * 1.4, 7.3, Math.sin((f / 6) * Math.PI * 2) * 1.4);
        frond.rotation.z = Math.PI * 0.42;
        frond.rotation.y = -(f / 6) * Math.PI * 2;
        palm.add(frond);
      }
      this.addSceneObj(palm);
      this.registerStaticCollider({ id: `oasis_palm_${idx}`, x: wx, y: wy, z: wz, radius: 0.48 * sc, height: 7.5 * sc });
    });

    // 11. Oasis Entrance Greeter & Animated Strolling Townsfolk / People
    this.spawnGuideNpc(
      'guide_oasis_amir',
      'Watchman Amir',
      'Oasis Plaza Warden',
      OX + 8.5,
      plazaY,
      OZ + 31,
      -0.35,
      0x0369a1,
      'Welcome straight into Green Oasis! Visit Shopkeeper Zara in the west house, Forgemaster Bilal to the northwest, or Botanist Layla inside the green glasshouse.',
      'Step inside any house on the plaza to speak and barter fairly with our merchants.',
      {
        villageName: 'Green Oasis',
        personality: 'friendly',
      }
    );

    const villagerConfigs: {
      id: string;
      name: string;
      role: string;
      cloak: number;
      hx: number;
      hz: number;
      rx: number;
      rz: number;
      baseY: number;
      speed: number;
      line: string;
    }[] = [
      {
        id: 'oasis_villager_0',
        name: 'Villager Nadia',
        role: 'Fountain Stroller',
        cloak: 0xe11d48,
        hx: ftnX,
        hz: ftnZ,
        rx: 7.5,
        rz: 7.2,
        baseY: plazaY,
        speed: 0.34,
        line: 'The fountain water sparkles all day from the canyon waterfall behind the statue.',
      },
      {
        id: 'oasis_villager_1',
        name: 'Villager Tariq-al',
        role: 'Plaza Mason',
        cloak: 0xd97706,
        hx: OX + 4,
        hz: OZ - 8,
        rx: 9.0,
        rz: 6.5,
        baseY: plazaY,
        speed: 0.28,
        line: 'Those colossal stone hands have watched over our village lagoon for centuries.',
      },
      {
        id: 'oasis_villager_2',
        name: 'Villager Samira',
        role: 'Glasshouse Helper',
        cloak: 0x059669,
        hx: OX + 10,
        hz: OZ + 4,
        rx: 5.5,
        rz: 9.0,
        baseY: plazaY,
        speed: 0.31,
        line: 'Botanist Layla is right inside the green glass building if you need Travel Balls or medicine!',
      },
      {
        id: 'oasis_villager_3',
        name: 'Villager Omar',
        role: 'Avenue Greeter',
        cloak: 0x2563eb,
        hx: OX - 4,
        hz: OZ + 34,
        rx: 6.0,
        rz: 4.5,
        baseY: plazaY,
        speed: 0.24,
        line: 'The open South land avenue leads straight from Green Village right into our plaza!',
      },
      {
        id: 'oasis_villager_4',
        name: 'Villager Hana-Noor',
        role: 'Market Resident',
        cloak: 0x7c3aed,
        hx: OX - 12,
        hz: OZ - 4,
        rx: 5.2,
        rz: 8.0,
        baseY: plazaY,
        speed: 0.29,
        line: 'Shopkeeper Zara inside the west house trades meals and capture spheres for sticks and rocks.',
      },
      {
        id: 'oasis_villager_5',
        name: 'Villager Kareem',
        role: 'Bridge Traveler',
        cloak: 0x0d9488,
        hx: OX + 14,
        hz: OZ - 20,
        rx: 6.0,
        rz: 5.0,
        baseY: plazaY,
        speed: 0.26,
        line: 'It is a long journey straight north from the first village, so rest by our fountain!',
      },
    ];

    villagerConfigs.forEach((v, idx) => {
      const npc = this.spawnGuideNpc(
        v.id,
        v.name,
        v.role,
        v.hx + v.rx,
        v.baseY,
        v.hz,
        0,
        v.cloak,
        v.line,
        'Speak with the merchants inside our plaza houses whenever you need supplies.',
        {
          villageName: 'Green Oasis',
          personality: 'friendly',
          noCollider: true,
        }
      );
      this.oasisStrollers.push({
        npc,
        homeX: v.hx,
        homeZ: v.hz,
        rx: v.rx,
        rz: v.rz,
        phase: idx * 1.15,
        speed: v.speed,
        baseY: v.baseY,
      });
    });

    // Reward chest tucked along the sandy waterfall shore
    this.spawnWorldChestDirect('chest_oasis_waterfall', OX - 62, 1.9, OZ - 36);
  }

  private buildWesternWaterfallRanch() {
    const WX = WATERFALL_RANCH_X;
    const WZ = WATERFALL_RANCH_Z;

    const cliffStoneMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.45,
      color: 0x6b676c,
      roughness: 0.92,
    });
    const cliffMossMat = new THREE.MeshStandardMaterial({
      color: 0x3f6e31,
      roughness: 0.88,
    });
    const pondWaterMat = new THREE.MeshStandardMaterial({
      color: 0x14cde2,
      emissive: 0x0891b2,
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: 0.84,
      roughness: 0.14,
      metalness: 0.1,
    });
    const wfSheetMat = new THREE.MeshStandardMaterial({
      color: 0xbaf2fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.46,
      transparent: true,
      opacity: 0.82,
      roughness: 0.14,
    });
    const foamMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.84,
      roughness: 0.32,
    });
    const timberMat = new THREE.MeshStandardMaterial({
      map: getBarkTexture(),
      color: 0x714b2d,
      roughness: 0.88,
    });
    const plankMat = new THREE.MeshStandardMaterial({
      map: getBarkTexture(),
      color: 0x916744,
      roughness: 0.85,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x7c3e26,
      roughness: 0.84,
    });
    const barnWallMat = new THREE.MeshStandardMaterial({
      map: getBarkTexture(),
      color: 0xb98d5c,
      roughness: 0.86,
    });
    const paldiumMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.05,
      roughness: 0.16,
      metalness: 0.35,
    });
    const palmTrunkMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x7c573c, roughness: 0.9 });
    const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x5c8b34, roughness: 0.78, side: THREE.DoubleSide });
    const pineLeafA = new THREE.MeshStandardMaterial({ color: 0x245628, roughness: 0.86 });
    const pineLeafB = new THREE.MeshStandardMaterial({ color: 0x347332, roughness: 0.85 });

    // 1. Bright Turquoise Lagoon Pond & Outflow Stream Water Sheets (y = 0.25)
    const pondGeo = new THREE.CircleGeometry(28, 36);
    pondGeo.rotateX(-Math.PI / 2);
    const pondMesh = new THREE.Mesh(pondGeo, pondWaterMat);
    pondMesh.position.set(WX + 5, 0.25, WZ + 2);
    pondMesh.scale.set(1.32, 1, 0.84);
    pondMesh.receiveShadow = true;
    this.addSceneObj(pondMesh);

    const streamSegs: [number, number, number, number, number][] = [
      [WX - 27, WZ + 11, 18, 9.5, -0.35],
      [WX - 48, WZ + 24, 26, 9.5, -0.62],
    ];
    streamSegs.forEach(([sx, sz, len, wid, rotY]) => {
      const sMesh = new THREE.Mesh(new THREE.PlaneGeometry(len, wid), pondWaterMat);
      sMesh.rotation.x = -Math.PI / 2;
      sMesh.rotation.z = rotY;
      sMesh.position.set(sx, 0.24, sz);
      this.addSceneObj(sMesh);
    });

    // 2. Sculpted Multi-Tier Gray-Brown Cliff Backdrop on North/NE Bank + Mossy Top Shelves
    const cliffLedges: [number, number, number, number, number][] = [
      [WX - 26, WZ - 32, 18, 24, 15],
      [WX + 2, WZ - 34, 22, 26, 17],
      [WX + 34, WZ - 26, 19, 27, 16],
      [WX + 42, WZ - 6, 14, 14, 12],
      [WX - 46, WZ - 28, 14, 18, 13],
    ];
    cliffLedges.forEach(([lx, lz, w, h, d], idx) => {
      const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cliffStoneMat);
      block.position.set(lx, h * 0.45, lz);
      block.rotation.y = (idx - 2) * 0.12;
      block.receiveShadow = true;
      this.addSceneObj(block);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 1.4, d * 0.92), cliffMossMat);
      cap.position.set(lx, h * 0.92, lz);
      cap.rotation.y = (idx - 2) * 0.12;
      this.addSceneObj(cap);
    });

    // 3. Roaring Cliffside Waterfall at (WX + 26, WZ - 16)
    const wfGroup = new THREE.Group();
    wfGroup.position.set(WX + 25, 0, WZ - 15);
    const wfDropH = 26;
    const wfTopY = 26.5;

    const wfBackdrop = new THREE.Mesh(new THREE.BoxGeometry(14.5, wfDropH + 1, 3.2), cliffStoneMat);
    wfBackdrop.position.set(0, wfDropH * 0.5, -2.5);
    wfGroup.add(wfBackdrop);

    const wfSheet = new THREE.Mesh(new THREE.PlaneGeometry(12.2, wfDropH, 1, 6), wfSheetMat);
    wfSheet.position.set(0, wfDropH * 0.5, -0.5);
    wfGroup.add(wfSheet);

    const streaks: THREE.Mesh[] = [];
    for (let s = 0; s < 5; s++) {
      const st = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 6.2), foamMat);
      st.position.set(-4.2 + s * 2.1, wfTopY - s * 3.8, -0.1 + (s % 2) * 0.25);
      wfGroup.add(st);
      streaks.push(st);
    }

    const wfFoam = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.6, 1.8, 16), foamMat);
    wfFoam.position.set(0, 0.9, 1.8);
    wfGroup.add(wfFoam);

    const wfRingA = new THREE.Mesh(new THREE.RingGeometry(7.2, 9.6, 22), foamMat);
    wfRingA.rotation.x = -Math.PI / 2;
    wfRingA.position.set(0, 0.32, 2.0);
    const wfRingB = new THREE.Mesh(new THREE.RingGeometry(10.2, 12.4, 22), foamMat);
    wfRingB.rotation.x = -Math.PI / 2;
    wfRingB.position.set(0, 0.29, 2.0);
    wfGroup.add(wfRingA, wfRingB);
    this.addSceneObj(wfGroup);
    this.westernWaterfalls.push({
      streaks,
      foam: wfFoam,
      ringA: wfRingA,
      ringB: wfRingB,
      topY: wfTopY,
      dropH: wfDropH - 4,
    });

    // 4. Weathered Wooden Log Bridge over the Left Outflow Stream (-288, 50)
    const brX = WX - 33;
    const brZ = WZ + 12;
    const brRot = -0.34;
    const bridgeG = new THREE.Group();
    bridgeG.position.set(brX, 1.55, brZ);
    bridgeG.rotation.y = brRot;

    for (let lx = -1.65; lx <= 1.66; lx += 1.1) {
      const stringer = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 13.2, 8), timberMat);
      stringer.rotation.x = Math.PI / 2;
      stringer.position.set(lx, -0.05, 0);
      bridgeG.add(stringer);
    }
    for (let p = 0; p < 12; p++) {
      const pz = -5.4 + p * 0.98;
      const plank = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 5.4, 7), plankMat);
      plank.rotation.z = Math.PI / 2;
      plank.position.set((p % 2 === 0 ? 0.08 : -0.08), 0.16, pz);
      bridgeG.add(plank);
    }
    [-2.5, 2.5].forEach((px) => {
      [-5.2, 5.2].forEach((pz) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.2, 6), timberMat);
        post.position.set(px, 0.52, pz);
        bridgeG.add(post);
      });
    });
    this.addSceneObj(bridgeG);
    this.registerWalkableDeck({
      x: brX,
      z: brZ,
      halfW: 2.8,
      halfD: 6.5,
      rotY: brRot,
      startY: 1.78,
      endY: 1.78,
    });

    // 5. Split-Rail Fenced Pal Ranch Pen & Timber Homestead Cabin on the Left Bank
    const rx = WX - 40;
    const rz = WZ - 14;
    const ranchY = Math.max(2.7, this.getGroundHeight(rx, rz));

    // Timber Homestead Barn behind the Ranch Yard
    const barnX = rx - 7;
    const barnZ = rz - 12;
    const barnY = Math.max(2.8, this.getGroundHeight(barnX, barnZ));
    const barnG = new THREE.Group();
    barnG.position.set(barnX, barnY, barnZ);
    barnG.rotation.y = 0.28;

    const barnBody = new THREE.Mesh(new THREE.BoxGeometry(11.5, 4.8, 7.6), barnWallMat);
    barnBody.position.y = 2.4;
    barnBody.receiveShadow = true;
    barnG.add(barnBody);

    const barnRoof = new THREE.Mesh(new THREE.ConeGeometry(7.8, 3.2, 4), roofMat);
    barnRoof.position.y = 6.2;
    barnRoof.rotation.y = Math.PI / 4;
    barnRoof.scale.set(1.22, 1, 0.92);
    barnG.add(barnRoof);

    const barnDoor = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.2, 0.22), timberMat);
    barnDoor.position.set(0, 1.6, 3.85);
    barnG.add(barnDoor);

    const lanternGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    lanternGlow.position.set(2.2, 3.3, 4.1);
    barnG.add(lanternGlow);
    this.addSceneObj(barnG);
    this.addOrientedBuildingBox('waterfall_ranch_barn', barnX, barnY, barnZ, 5.9, 6.2, 3.9, 0.28);

    // Split-Rail Wooden Ranch Enclosure (open gateway facing the pond!)
    const penHalfW = 10.5;
    const penHalfD = 7.5;
    const addFenceSegment = (x1: number, z1: number, x2: number, z2: number) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const midX = (x1 + x2) * 0.5;
      const midZ = (z1 + z2) * 0.5;
      const ang = Math.atan2(x2 - x1, z2 - z1);
      const fy = Math.max(2.6, this.getGroundHeight(midX, midZ));

      const seg = new THREE.Group();
      seg.position.set(midX, fy, midZ);
      seg.rotation.y = ang;
      [0.48, 0.95].forEach((ry) => {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, len, 6), plankMat);
        rail.rotation.x = Math.PI / 2;
        rail.position.y = ry;
        seg.add(rail);
      });
      const postCount = Math.max(2, Math.round(len / 3.4) + 1);
      for (let p = 0; p < postCount; p++) {
        const pz = -len * 0.5 + (p / Math.max(1, postCount - 1)) * len;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.25, 6), timberMat);
        post.position.set(0, 0.62, pz);
        seg.add(post);
      }
      this.addSceneObj(seg);
      this.registerStaticCollider({
        id: `ranch_fence_${Math.round(midX)}_${Math.round(midZ)}`,
        x: midX,
        y: fy,
        z: midZ,
        radius: 0.45,
        height: 1.4,
      });
    };

    addFenceSegment(rx - penHalfW, rz - penHalfD, rx + penHalfW, rz - penHalfD);
    addFenceSegment(rx - penHalfW, rz - penHalfD, rx - penHalfW, rz + penHalfD);
    addFenceSegment(rx + penHalfW, rz - penHalfD, rx + penHalfW, rz + penHalfD);
    addFenceSegment(rx - penHalfW, rz + penHalfD, rx - 3.0, rz + penHalfD);
    addFenceSegment(rx + 3.0, rz + penHalfD, rx + penHalfW, rz + penHalfD);

    // Hay Bales & Ranch Feeding Trough inside the yard
    const trough = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.65, 1.0), timberMat);
    trough.position.set(rx - 4.5, ranchY + 0.32, rz - 2.2);
    this.addSceneObj(trough);

    // Coastal Palm Trio behind the Ranch Pen (left silhouette in Image 4!)
    [
      [rx - 8, rz - 8, 1.08, 0.14],
      [rx - 2, rz - 10, 0.96, -0.12],
      [rx + 4, rz - 8, 0.88, 0.18],
    ].forEach(([px, pz, pSc, lean], idx) => {
      const py = Math.max(2.6, this.getGroundHeight(px, pz));
      const palm = new THREE.Group();
      palm.position.set(px, py, pz);
      palm.scale.setScalar(pSc);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 7.6, 6), palmTrunkMat);
      trunk.position.y = 3.8;
      trunk.rotation.z = lean;
      palm.add(trunk);
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.8, 4), palmLeafMat);
        const fAng = (f / 6) * Math.PI * 2;
        frond.position.set(Math.cos(fAng) * 1.45, 7.4, Math.sin(fAng) * 1.45);
        frond.rotation.z = Math.PI * 0.42;
        frond.rotation.y = -fAng;
        palm.add(frond);
      }
      this.addSceneObj(palm);
      this.registerStaticCollider({
        id: `ranch_palm_${idx}`,
        x: px,
        y: py,
        z: pz,
        radius: 0.45 * pSc,
        height: 7.5 * pSc,
      });
    });

    // 6. Glowing Blue Paldium Crystal Ore Nodes along the Turquoise Pond Shoreline!
    const crystalSpots: [number, number][] = [
      [WX + 24, WZ + 22], // Iconic glowing foreground crystal rock on right shore
      [WX - 20, WZ + 8],
      [WX - 8, WZ - 14],
      [WX + 34, WZ + 6],
    ];
    crystalSpots.forEach(([cx, cz], cIdx) => {
      const cy = Math.max(1.2, this.getGroundHeight(cx, cz));
      const cg = new THREE.Group();
      cg.position.set(cx, cy, cz);
      const baseRock = new THREE.Mesh(STREAM_SHARED_GEOS.boulder, cliffStoneMat);
      baseRock.scale.set(1.25, 0.68, 1.15);
      baseRock.position.y = 0.32;
      cg.add(baseRock);
      for (let s = 0; s < 4; s++) {
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), paldiumMat);
        shard.scale.set(0.55, 1.7 + (s % 2) * 0.45, 0.55);
        shard.position.set((s - 1.5) * 0.38, 0.95, (s % 2 - 0.5) * 0.35);
        shard.rotation.z = (s - 1.5) * 0.24;
        shard.rotation.x = (s % 2 - 0.5) * 0.2;
        cg.add(shard);
      }
      const nodeId = `wf_ranch_paldium_${cIdx}`;
      const hCol: CylinderCollider = {
        id: `col_${nodeId}`,
        x: cx,
        y: cy - 1.1,
        z: cz,
        radius: 1.25,
        height: 3.4,
      };
      this.addSceneObj(cg);
      this.registerStaticCollider(hCol);
      this.harvestColliderMap.set(nodeId, hCol);
      this.registerHarvestNode({
        id: nodeId,
        name: 'Paldium Crystal Ore',
        kind: 'aetherShard',
        x: cx,
        y: cy,
        z: cz,
        hp: 70,
        maxHp: 70,
        cooldown: 0,
        shakeTimer: 0,
        radius: 1.25,
        mesh: cg,
      });
    });

    // 7. Harvestable Highland Conifer Trees framing the cliff top & shoreline
    const treeSpots: [number, number, number][] = [
      [WX - 22, WZ - 26, 0.92],
      [WX - 6, WZ - 30, 0.98],
      [WX + 10, WZ - 31, 0.9],
      [WX + 44, WZ - 20, 0.95],
      [WX - 54, WZ + 6, 0.88],
      [WX + 46, WZ + 22, 0.9],
      [WX - 14, WZ + 38, 0.84],
    ];
    treeSpots.forEach(([tx, tz, sc], tIdx) => {
      const ty = this.getGroundHeight(tx, tz);
      if (ty < 1.2) return;
      const tg = new THREE.Group();
      tg.position.set(tx, ty, tz);
      const tVis = new THREE.Group();
      tVis.scale.setScalar(sc);
      tg.add(tVis);
      const trunk = new THREE.Mesh(STREAM_SHARED_GEOS.treeTrunk, timberMat);
      trunk.position.y = 2.8;
      tVis.add(trunk);
      const c1 = new THREE.Mesh(STREAM_SHARED_GEOS.tier0, pineLeafA);
      c1.position.y = 3.6;
      c1.scale.set(1.12, 1.35, 1.12);
      const c2 = new THREE.Mesh(STREAM_SHARED_GEOS.tier2, pineLeafB);
      c2.position.y = 5.7;
      c2.scale.set(1.06, 1.3, 1.06);
      tVis.add(c1, c2);

      const nodeId = `wf_ranch_tree_${tIdx}`;
      const hCol: CylinderCollider = {
        id: `col_${nodeId}`,
        x: tx,
        y: ty - 1.1,
        z: tz,
        radius: 0.72 * sc,
        height: 7.5 * sc + 1.4,
      };
      this.addSceneObj(tg);
      this.registerStaticCollider(hCol);
      this.harvestColliderMap.set(nodeId, hCol);
      this.registerHarvestNode({
        id: nodeId,
        name: 'Highland Conifer',
        kind: 'wood',
        x: tx,
        y: ty,
        z: tz,
        hp: 90,
        maxHp: 90,
        cooldown: 0,
        shakeTimer: 0,
        radius: 0.72 * sc,
        mesh: tg,
      });
    });

    // 8. Explorer Reward Chest near the waterfall rock shelf
    const chY = Math.max(2.2, this.getGroundHeight(WX + 34, WZ - 4));
    this.spawnWorldChestDirect('chest_western_waterfall', WX + 34, chY, WZ - 4);
  }

  private buildWesternSlantedSpireCanyon() {
    const SX = SLANTED_SPIRE_X;
    const SZ = SLANTED_SPIRE_Z;

    const darkRockMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.55,
      color: 0x453f43,
      roughness: 0.92,
    });
    const strataRockMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.5,
      color: 0x5c5351,
      roughness: 0.9,
    });
    const trunkMat = new THREE.MeshStandardMaterial({
      map: getBarkTexture(),
      color: 0x563928,
      roughness: 0.92,
    });
    const autumnMats = [
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.86 }),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.84 }),
    ];

    // 1. Colossal Slanted Jagged Rock Monolith ("Pride Rock" spire) anchored at (SX - 6, SZ - 36)
    const mx = SX - 6;
    const mz = SZ - 36;
    const baseY = Math.max(6.8, this.getGroundHeight(mx, mz));
    const spireG = new THREE.Group();
    spireG.position.set(mx, baseY - 4.0, mz);
    spireG.rotation.y = 0.24;

    // Massive Craggy Canyon Base Buttresses
    const baseBlocks: [number, number, number, number, number, number, number][] = [
      [0, 6, 0, 44, 16, 26, 0.05],
      [-14, 9, 4, 24, 20, 18, -0.14],
      [18, 8, -2, 26, 18, 22, 0.12],
      [6, 14, -4, 30, 14, 18, -0.06],
    ];
    baseBlocks.forEach(([bx, by, bz, w, h, d, rz], idx) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 1), idx % 2 === 0 ? darkRockMat : strataRockMat);
      m.position.set(bx, by, bz);
      m.scale.set(w, h, d);
      m.rotation.set(0.08, idx * 0.5, rz);
      m.castShadow = true;
      m.receiveShadow = true;
      spireG.add(m);
    });

    // Dramatic Cantilevered Slanted Stratified Spires soaring upward toward W/SW (-X)!
    const mainSpire = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 15.5, 68, 7), darkRockMat);
    mainSpire.position.set(-14, 24, 0);
    mainSpire.rotation.z = 0.94;
    mainSpire.scale.set(1.0, 1.0, 0.66);
    mainSpire.castShadow = true;
    mainSpire.receiveShadow = true;
    spireG.add(mainSpire);

    const upperRib = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 11.2, 56, 6), strataRockMat);
    upperRib.position.set(-10, 19, 6.2);
    upperRib.rotation.z = 0.98;
    upperRib.rotation.y = 0.14;
    upperRib.scale.set(0.95, 1.0, 0.58);
    upperRib.castShadow = true;
    spireG.add(upperRib);

    const sideBlade = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 8.8, 44, 6), darkRockMat);
    sideBlade.position.set(-4, 15, -6.5);
    sideBlade.rotation.z = 0.88;
    sideBlade.rotation.y = -0.12;
    sideBlade.scale.set(0.85, 1.0, 0.55);
    spireG.add(sideBlade);

    this.addSceneObj(spireG);

    // Solid foundation colliders around the monolith base
    [
      [mx - 12, mz + 2, 13, 28],
      [mx + 8, mz - 2, 15, 28],
      [mx + 22, mz - 4, 12, 24],
    ].forEach(([cx, cz, r, h], idx) => {
      this.registerStaticCollider({
        id: `slanted_spire_col_${idx}`,
        x: cx,
        y: baseY - 2,
        z: cz,
        radius: r,
        height: h,
      });
    });

    // 2. Flanking Dark Jagged Canyon Walls on Far West (-X) & North (-Z)
    const wallCliffs: [number, number, number, number, number][] = [
      [SX - 68, SZ - 12, 18, 28, 22],
      [SX - 64, SZ + 26, 16, 22, 18],
      [SX + 48, SZ - 52, 22, 26, 18],
    ];
    wallCliffs.forEach(([wx, wz, rx, ry, rz], idx) => {
      const wy = Math.max(8, this.getGroundHeight(wx, wz));
      const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), idx % 2 === 0 ? darkRockMat : strataRockMat);
      cliff.position.set(wx, wy + ry * 0.25, wz);
      cliff.scale.set(rx, ry, rz);
      cliff.rotation.y = idx * 0.7;
      this.addSceneObj(cliff);
    });

    // 3. Vibrant Ring of Autumn Crimson & Burnt-Orange Broadleaf Trees around the Plain!
    const treeRing: [number, number, number][] = [
      [SX - 44, SZ - 10, 0.92],
      [SX - 34, SZ - 8, 1.02],
      [SX - 22, SZ - 12, 0.88],
      [SX - 8, SZ - 10, 0.96],
      [SX + 10, SZ - 14, 1.04],
      [SX + 26, SZ - 12, 0.92],
      [SX + 40, SZ - 8, 0.98],
      [SX + 52, SZ + 6, 0.94],
      [SX + 56, SZ + 24, 0.88],
      [SX + 48, SZ + 42, 0.95],
      [SX - 48, SZ + 12, 0.95],
      [SX - 52, SZ + 30, 1.02],
      [SX - 46, SZ + 50, 0.9],
      [SX - 30, SZ + 68, 0.88],
      [SX + 28, SZ + 66, 0.92],
      [SX - 58, SZ - 28, 1.05],
      [SX + 54, SZ - 30, 1.0],
      [SX + 2, SZ - 62, 0.94],
    ];
    treeRing.forEach(([tx, tz, sc], idx) => {
      const ty = this.getGroundHeight(tx, tz);
      if (ty < 2.0) return;
      const tg = new THREE.Group();
      tg.position.set(tx, ty, tz);
      const tVis = new THREE.Group();
      tVis.scale.setScalar(sc);
      tg.add(tVis);

      const trunk = new THREE.Mesh(STREAM_SHARED_GEOS.treeTrunk, trunkMat);
      trunk.position.y = 2.6;
      tVis.add(trunk);

      const matA = autumnMats[idx % autumnMats.length];
      const matB = autumnMats[(idx + 1) % autumnMats.length];
      const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.95, 1), matA);
      c1.position.set(0, 5.1, 0);
      c1.scale.set(1.22, 0.95, 1.18);
      const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.45, 1), matB);
      c2.position.set(0.95, 4.65, 0.55);
      const c3 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.38, 1), matB);
      c3.position.set(-0.9, 4.8, -0.5);
      tVis.add(c1, c2, c3);

      const nodeId = `slanted_spire_tree_${idx}`;
      const hCol: CylinderCollider = {
        id: `col_${nodeId}`,
        x: tx,
        y: ty - 1.1,
        z: tz,
        radius: 0.72 * sc,
        height: 7.4 * sc + 1.4,
      };
      this.addSceneObj(tg);
      this.registerStaticCollider(hCol);
      this.harvestColliderMap.set(nodeId, hCol);
      this.registerHarvestNode({
        id: nodeId,
        name: 'Crimson Autumn Maple',
        kind: 'wood',
        x: tx,
        y: ty,
        z: tz,
        hp: 95,
        maxHp: 95,
        cooldown: 0,
        shakeTimer: 0,
        radius: 0.72 * sc,
        mesh: tg,
      });
    });

    // 4. Scattered Ore & Basalt Boulders on the Golden-Tan Plain
    const boulders: [number, number, number][] = [
      [SX - 26, SZ + 28, 1.35],
      [SX + 22, SZ + 14, 1.28],
      [SX + 34, SZ + 46, 1.2],
      [SX - 14, SZ + 52, 1.3],
      [SX + 4, SZ + 22, 1.18],
    ];
    boulders.forEach(([bx, bz, bSc], bIdx) => {
      const by = this.getGroundHeight(bx, bz);
      if (by < 2.0) return;
      const bg = new THREE.Group();
      bg.position.set(bx, by, bz);
      const rock = new THREE.Mesh(STREAM_SHARED_GEOS.boulder, bIdx % 2 === 0 ? darkRockMat : strataRockMat);
      rock.scale.set(bSc * 1.28, bSc * 0.85, bSc * 1.15);
      rock.position.y = bSc * 0.42;
      rock.rotation.set(0.2, bIdx * 1.1, 0.15);
      bg.add(rock);

      const nodeId = `slanted_spire_rock_${bIdx}`;
      const hCol: CylinderCollider = {
        id: `col_${nodeId}`,
        x: bx,
        y: by - 1.1,
        z: bz,
        radius: bSc * 1.22,
        height: bSc * 2.0 + 1.4,
      };
      this.addSceneObj(bg);
      this.registerStaticCollider(hCol);
      this.harvestColliderMap.set(nodeId, hCol);
      this.registerHarvestNode({
        id: nodeId,
        name: 'Canyon Iron Boulder',
        kind: 'stone',
        x: bx,
        y: by,
        z: bz,
        hp: 75,
        maxHp: 75,
        cooldown: 0,
        shakeTimer: 0,
        radius: bSc * 1.22,
        mesh: bg,
      });
    });

    // 5. Reward Chest tucked at the monolith base
    const chY = Math.max(6.8, this.getGroundHeight(SX - 8, SZ - 6));
    this.spawnWorldChestDirect('chest_slanted_spire', SX - 8, chY, SZ - 6);
  }

  private buildGoldenSandstoneBossMountain() {
    const GX = GOLD_MOUNTAIN_X;
    const GZ = GOLD_MOUNTAIN_Z;
    const cosA = 0.961;
    const sinA = -0.276;
    const toWorld = (lx: number, lz: number): [number, number] => [
      GX + lx * cosA + lz * sinA,
      GZ - lx * sinA + lz * cosA,
    ];

    // Shared materials & geometries for smooth 60 FPS rendering
    const goldSandMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.45,
      color: 0xe3b667,
      roughness: 0.88,
    });
    const ochreCliffMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.54,
      color: 0xb6693a,
      roughness: 0.91,
    });
    const deepStrataMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.5,
      color: 0x8e4b28,
      roughness: 0.93,
    });
    const coalOreMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.42,
      color: 0x191d28,
      roughness: 0.82,
      metalness: 0.22,
    });
    const sunCrystalMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.72,
      roughness: 0.2,
      metalness: 0.35,
    });
    const ruinStoneMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0xdcb879,
      roughness: 0.85,
    });
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: 0xf97316,
      emissiveIntensity: 1.5,
      roughness: 0.3,
    });
    const palmTrunkMat = new THREE.MeshStandardMaterial({
      map: getBarkTexture(),
      color: 0x7c573c,
      roughness: 0.9,
    });
    const palmLeafMat = new THREE.MeshStandardMaterial({
      color: 0x4d8c2a,
      roughness: 0.78,
      side: THREE.DoubleSide,
    });
    const springWaterMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0e7490,
      emissiveIntensity: 0.34,
      transparent: true,
      opacity: 0.78,
      roughness: 0.14,
    });

    const slabGeo = new THREE.CylinderGeometry(1, 1.08, 1, 10);
    const domeGeo = new THREE.SphereGeometry(1, 14, 10);
    const strataBlockGeo = new THREE.DodecahedronGeometry(1, 1);
    const pillarGeo = new THREE.BoxGeometry(1.4, 5.2, 1.4);
    const brazierBowlGeo = new THREE.CylinderGeometry(0.65, 0.35, 0.55, 8);
    const flameConeGeo = new THREE.ConeGeometry(0.4, 0.9, 7);
    const shardGeo = new THREE.ConeGeometry(0.55, 2.2, 5);
    const palmTrunkGeo = new THREE.CylinderGeometry(0.2, 0.38, 7.2, 6);
    const palmFrondGeo = new THREE.ConeGeometry(0.92, 3.6, 4);

    // 1. Turquoise Oasis Spring Pool & Surf Ring at the Southern Foothills
    const springX = GX - 24;
    const springZ = GZ + 72;
    const springDisk = new THREE.Mesh(new THREE.CircleGeometry(18.5, 28), springWaterMat);
    springDisk.rotation.x = -Math.PI / 2;
    springDisk.position.set(springX, 0.08, springZ);
    springDisk.receiveShadow = true;
    this.group.add(springDisk);

    // 2. Sculpted Multi-Tier Golden Sandstone Overhangs & Stratified Ridge Platforms
    const ledges: { lx: number; lz: number; rx: number; rz: number; h: number; y: number; mat: THREE.Material }[] = [
      // Sweeping West Sandstone Overhang Wing (matches iconic jutting terrace on the left of Image 2)
      { lx: -68, lz: 8, rx: 32, rz: 24, h: 5.5, y: 11.8, mat: goldSandMat },
      { lx: -78, lz: 10, rx: 20, rz: 16, h: 3.4, y: 12.6, mat: ochreCliffMat },
      // Tier 1 East & South Ridge Buttresses
      { lx: 64, lz: -6, rx: 28, rz: 22, h: 6.2, y: 11.4, mat: goldSandMat },
      { lx: 18, lz: 32, rx: 30, rz: 18, h: 5.8, y: 11.6, mat: ochreCliffMat },
      // Tier 2 Broad Middle Sandstone Overhangs
      { lx: -28, lz: -8, rx: 22, rz: 17, h: 6.5, y: 24.4, mat: ochreCliffMat },
      { lx: 38, lz: 4, rx: 22, rz: 18, h: 6.8, y: 24.2, mat: goldSandMat },
      // Tier 3 Upper Guard Plateau Overhang
      { lx: 14, lz: -10, rx: 24, rz: 18, h: 6.8, y: 37.2, mat: ochreCliffMat },
      { lx: -18, lz: -4, rx: 18, rz: 15, h: 6.2, y: 37.5, mat: goldSandMat },
      // Tier 4 Summit Crown Cap Rim
      { lx: -2, lz: -6, rx: 22, rz: 18, h: 6.4, y: 50.8, mat: goldSandMat },
    ];
    ledges.forEach((l) => {
      const [wx, wz] = toWorld(l.lx, l.lz);
      const slab = new THREE.Mesh(slabGeo, l.mat);
      slab.position.set(wx, l.y, wz);
      slab.scale.set(l.rx, l.h, l.rz);
      slab.rotation.y = -0.28;
      slab.castShadow = false;
      slab.receiveShadow = true;
      this.group.add(slab);
    });

    // Towering Rounded Sandstone Pinnacle Dome crowning the north side of the Summit Arena
    const [domeX, domeZ] = toWorld(2, -25);
    const domeBase = new THREE.Mesh(slabGeo, ochreCliffMat);
    domeBase.position.set(domeX, 55.2, domeZ);
    domeBase.scale.set(12.2, 8.6, 11.0);
    domeBase.rotation.y = -0.28;
    domeBase.castShadow = false;
    domeBase.receiveShadow = true;
    this.group.add(domeBase);

    const domeCap = new THREE.Mesh(domeGeo, goldSandMat);
    domeCap.position.set(domeX, 60.4, domeZ);
    domeCap.scale.set(11.4, 7.2, 10.2);
    domeCap.castShadow = false;
    domeCap.receiveShadow = true;
    this.group.add(domeCap);

    // Stratified golden/ochre cliff boulder buttresses around the mountain flanks
    const cliffAccents: [number, number, number, number, number][] = [
      [-86, 16, 8.5, 6.2, 7.4],
      [-52, 34, 9.2, 7.5, 7.8],
      [-12, 46, 8.4, 6.8, 7.2],
      [48, 30, 9.5, 7.8, 8.0],
      [84, -4, 9.2, 7.4, 7.6],
      [62, -38, 8.8, 7.2, 7.4],
      [-36, -40, 8.6, 7.0, 7.5],
      [18, -36, 9.4, 8.2, 7.8],
      [-28, 12, 7.2, 6.4, 6.8],
      [26, 14, 7.0, 6.2, 6.4],
    ];
    cliffAccents.forEach(([lx, lz, sx, sy, sz], idx) => {
      const [wx, wz] = toWorld(lx, lz);
      const wy = this.getGroundHeight(wx, wz);
      const rock = new THREE.Mesh(strataBlockGeo, idx % 2 === 0 ? ochreCliffMat : deepStrataMat);
      rock.position.set(wx, wy + sy * 0.25, wz);
      rock.scale.set(sx, sy, sz);
      rock.rotation.set(idx * 0.25, idx * 0.9, 0.15);
      rock.castShadow = false;
      rock.receiveShadow = true;
      this.group.add(rock);
    });

    // 3. Ancient Sandstone Pillars & Flame Braziers marking the Switchback Trail & Summit Arena
    const beaconSpots: [number, number, boolean][] = [
      [-82, 38, true],
      [-34, 34, false],
      [34, 24, true],
      [34, -18, true],
      [-14, 6, true],
      [12, 6, true],
      [-16, -16, true],
      [14, -16, true],
    ];
    beaconSpots.forEach(([lx, lz, hasFlame], bIdx) => {
      const [wx, wz] = toWorld(lx, lz);
      const wy = this.getGroundHeight(wx, wz);
      if (wy < 2.2) return;
      const pil = new THREE.Mesh(pillarGeo, ruinStoneMat);
      const pH = bIdx >= 4 ? 1.0 : 0.85;
      pil.position.set(wx, wy + 2.4 * pH, wz);
      pil.scale.set(1, pH, 1);
      pil.rotation.y = bIdx * 0.4;
      pil.castShadow = false;
      pil.receiveShadow = true;
      this.group.add(pil);
      this.registerStaticCollider({
        id: `gold_mtn_pillar_${bIdx}`,
        x: wx,
        y: wy - 0.5,
        z: wz,
        radius: 0.95,
        height: 5.5,
      });
      if (hasFlame) {
        const bowl = new THREE.Mesh(brazierBowlGeo, deepStrataMat);
        bowl.position.set(wx, wy + 5.0 * pH, wz);
        bowl.castShadow = false;
        this.group.add(bowl);
        const flame = new THREE.Mesh(flameConeGeo, flameMat);
        flame.position.set(wx, wy + 5.65 * pH, wz);
        flame.castShadow = false;
        this.group.add(flame);
      }
    });

    // 4. Mineable Rich Coal & Sun-Gold Ore Boulders across all sandstone tiers (matching Image 2!)
    const oreSpots: [number, number, number][] = [
      [-68, 6, 1.38],
      [-52, -4, 1.28],
      [-74, 14, 1.24],
      [-26, 16, 1.3],
      [24, 18, 1.32],
      [54, -8, 1.26],
      [-22, -16, 1.34],
      [26, -14, 1.28],
      [6, 10, 1.35],
      [-10, -2, 1.25],
      [18, -6, 1.3],
      [-8, -14, 1.22],
      [12, -18, 1.26],
      [0, 12, 1.32],
    ];
    oreSpots.forEach(([lx, lz, oSc], oIdx) => {
      const [wx, wz] = toWorld(lx, lz);
      const wy = this.getGroundHeight(wx, wz);
      if (wy < 6.0) return;

      const boulderG = new THREE.Group();
      boulderG.position.set(wx, wy, wz);
      const mainOre = new THREE.Mesh(STREAM_SHARED_GEOS.boulder, coalOreMat);
      mainOre.scale.set(oSc * 1.3, oSc * 0.94, oSc * 1.18);
      mainOre.position.y = oSc * 0.45;
      mainOre.rotation.set(oIdx * 0.35, oIdx * 1.1, 0.18);
      mainOre.castShadow = false;
      mainOre.receiveShadow = true;
      boulderG.add(mainOre);

      const nodeId = `gold_mtn_coal_${oIdx}`;
      const hCol: CylinderCollider = {
        id: `col_${nodeId}`,
        x: wx,
        y: wy - 1.0,
        z: wz,
        radius: oSc * 1.22,
        height: oSc * 2.2 + 1.4,
      };
      this.group.add(boulderG);
      this.registerStaticCollider(hCol);
      this.harvestColliderMap.set(nodeId, hCol);
      this.registerHarvestNode({
        id: nodeId,
        name: 'Rich Mountain Coal Vein',
        kind: 'stone',
        x: wx,
        y: wy,
        z: wz,
        hp: 85,
        maxHp: 85,
        cooldown: 0,
        shakeTimer: 0,
        radius: oSc * 1.22,
        mesh: boulderG,
      });
    });

    // 5. Glowing Sun-Crystal Clusters on Upper Terraces & Summit Boss Arena
    const crystalSpots: [number, number][] = [
      [-16, -20],
      [16, -18],
      [-20, 4],
      [20, 4],
      [-32, -18],
      [30, -16],
    ];
    crystalSpots.forEach(([lx, lz], cIdx) => {
      const [wx, wz] = toWorld(lx, lz);
      const wy = this.getGroundHeight(wx, wz);
      if (wy < 15.0) return;

      const cg = new THREE.Group();
      cg.position.set(wx, wy, wz);
      for (let s = 0; s < 3; s++) {
        const shard = new THREE.Mesh(shardGeo, sunCrystalMat);
        shard.position.set((s - 1) * 0.42, 0.9, (s % 2) * 0.28);
        shard.rotation.z = (s - 1) * 0.24;
        shard.scale.set(0.85, 1.15 - s * 0.12, 0.85);
        shard.castShadow = false;
        cg.add(shard);
      }
      const nodeId = `gold_mtn_crystal_${cIdx}`;
      const hCol: CylinderCollider = {
        id: `col_${nodeId}`,
        x: wx,
        y: wy - 0.8,
        z: wz,
        radius: 1.25,
        height: 2.8,
      };
      this.group.add(cg);
      this.registerStaticCollider(hCol);
      this.harvestColliderMap.set(nodeId, hCol);
      this.registerHarvestNode({
        id: nodeId,
        name: 'Gold Peak Crystal',
        kind: 'aetherShard',
        x: wx,
        y: wy,
        z: wz,
        hp: 70,
        maxHp: 70,
        cooldown: 0,
        shakeTimer: 0,
        radius: 1.25,
        mesh: cg,
      });
    });

    // 6. Tropical Foothill Palm Grove hugging the warm sandy base & turquoise spring (choppable!)
    const palmCount = 20;
    for (let p = 0; p < palmCount; p++) {
      const ang = (p / palmCount) * Math.PI * 1.85 - Math.PI * 0.25;
      const rad = 76 + (p % 4) * 11;
      const px = GX + Math.cos(ang) * rad * 1.18;
      const pz = GZ + Math.sin(ang) * rad * 0.84;
      const py = this.getGroundHeight(px, pz);
      if (py < 0.7 || py > 6.8) continue;

      const pSc = 0.85 + (p % 3) * 0.15;
      const palm = new THREE.Group();
      palm.position.set(px, py, pz);
      palm.scale.setScalar(pSc);
      const trunk = new THREE.Mesh(palmTrunkGeo, palmTrunkMat);
      trunk.position.y = 3.6;
      trunk.rotation.z = Math.sin(p * 1.7) * 0.14;
      trunk.castShadow = false;
      palm.add(trunk);
      for (let f = 0; f < 5; f++) {
        const frond = new THREE.Mesh(palmFrondGeo, palmLeafMat);
        const fAng = (f / 5) * Math.PI * 2;
        frond.position.set(Math.cos(fAng) * 1.35, 7.0, Math.sin(fAng) * 1.35);
        frond.rotation.z = Math.PI * 0.42;
        frond.rotation.y = -fAng;
        frond.castShadow = false;
        palm.add(frond);
      }
      const nodeId = `gold_mtn_palm_${p}`;
      const hCol: CylinderCollider = {
        id: `col_${nodeId}`,
        x: px,
        y: py - 1.0,
        z: pz,
        radius: 0.55 * pSc,
        height: 7.2 * pSc,
      };
      this.group.add(palm);
      this.registerStaticCollider(hCol);
      this.harvestColliderMap.set(nodeId, hCol);
      this.registerHarvestNode({
        id: nodeId,
        name: 'Golden Shore Palm',
        kind: 'wood',
        x: px,
        y: py,
        z: pz,
        hp: 60,
        maxHp: 60,
        cooldown: 0,
        shakeTimer: 0,
        radius: 0.55 * pSc,
        mesh: palm,
      });
    }

    // 7. Two Treasure Chests: West Wing Overhang Chest & Summit Boss Crown Chest
    const [c1x, c1z] = toWorld(-66, 10);
    this.spawnWorldChestDirect('chest_gold_mtn_ledge', c1x, this.getGroundHeight(c1x, c1z), c1z);

    const [c2x, c2z] = toWorld(0, -14);
    this.spawnWorldChestDirect('chest_gold_mtn_summit', c2x, this.getGroundHeight(c2x, c2z), c2z);
  }

  private buildRedrockCoalMesas() {
    const sandstoneMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.48,
      color: 0xcc8258,
      roughness: 0.9,
    });
    const cliffStrataMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.52,
      color: 0xa45839,
      roughness: 0.92,
    });
    const coalOreMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.45,
      color: 0x161922,
      roughness: 0.85,
      metalness: 0.16,
    });
    const palmTrunkMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x7c573c, roughness: 0.9 });
    const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x4d8c2a, roughness: 0.78, side: THREE.DoubleSide });
    const turquoiseShallowMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0e7490,
      emissiveIntensity: 0.36,
      transparent: true,
      opacity: 0.72,
      roughness: 0.16,
    });
    const surfFoamMat = new THREE.MeshStandardMaterial({
      color: 0xf0fdfa,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.32,
      transparent: true,
      opacity: 0.56,
      roughness: 0.35,
    });

    REDROCK_MESAS.forEach((rm, mIdx) => {
      const sc = rm.scale;

      // 1. Turquoise shallow lagoon apron + white shoreline surf ring hugging the pale sandy beach
      const lagoonApron = new THREE.Mesh(
        new THREE.RingGeometry(54 * sc, (rm.waterIsland ? 142 : 118) * sc, 36),
        turquoiseShallowMat
      );
      lagoonApron.rotation.x = -Math.PI / 2;
      lagoonApron.position.set(rm.x, 0.14, rm.z);
      lagoonApron.receiveShadow = true;
      this.addSceneObj(lagoonApron);

      const foamRim = new THREE.Mesh(
        new THREE.RingGeometry(60 * sc, 65 * sc, 36),
        surfFoamMat
      );
      foamRim.rotation.x = -Math.PI / 2;
      foamRim.position.set(rm.x, 0.19, rm.z);
      this.addSceneObj(foamRim);

      // 2. Sculpted red-sandstone terrace ledges, western overhang shelf & rounded summit dome
      const capX = rm.x + 8 * sc;
      const capZ = rm.z - 20 * sc;
      const capY = this.getGroundHeight(capX, capZ);
      const summitCap = new THREE.Mesh(
        new THREE.CylinderGeometry(7.8 * sc, 11.4 * sc, 6.2 * sc, 10),
        cliffStrataMat
      );
      summitCap.position.set(capX, capY - 0.8 * sc, capZ);
      summitCap.receiveShadow = true;
      this.addSceneObj(summitCap);

      const upperDome = new THREE.Mesh(
        new THREE.SphereGeometry(7.6 * sc, 12, 8),
        sandstoneMat
      );
      upperDome.position.set(capX, capY + 1.8 * sc, capZ);
      upperDome.scale.set(1.05, 0.65, 0.95);
      upperDome.receiveShadow = true;
      this.addSceneObj(upperDome);

      const lowerRimX = rm.x - 16 * sc;
      const lowerRimZ = rm.z + 4 * sc;
      const lowerRim = new THREE.Mesh(
        new THREE.CylinderGeometry(13.5 * sc, 16.5 * sc, 3.2 * sc, 10),
        sandstoneMat
      );
      lowerRim.position.set(lowerRimX, 6.4, lowerRimZ);
      lowerRim.receiveShadow = true;
      this.addSceneObj(lowerRim);

      const westOverhang = new THREE.Mesh(
        new THREE.CylinderGeometry(11.5 * sc, 8.2 * sc, 2.8 * sc, 9),
        cliffStrataMat
      );
      westOverhang.position.set(rm.x - 28 * sc, 6.2, rm.z + 2 * sc);
      westOverhang.scale.set(1.25, 1.0, 0.9);
      westOverhang.receiveShadow = true;
      this.addSceneObj(westOverhang);

      // 3. Clusters of Dark Mineable Rich Coal Ore Vein Boulders on the sandstone shelves!
      const oreOffsets: [number, number, number][] = [
        [-18, -6, 1.35],
        [-4, -2, 1.25],
        [10, -4, 1.3],
        [-28, 6, 1.2],
        [4, -14, 1.4],
        [14, -12, 1.15],
        [24, 12, 1.25],
        [-12, -16, 1.28],
        [18, -2, 1.22],
      ];
      oreOffsets.forEach(([ox, oz, oSc], oIdx) => {
        const wx = rm.x + ox * sc;
        const wz = rm.z + oz * sc;
        const wy = this.getGroundHeight(wx, wz);
        if (wy < 3.0) return;

        const boulderG = new THREE.Group();
        boulderG.position.set(wx, wy, wz);
        const mainOre = new THREE.Mesh(STREAM_SHARED_GEOS.boulder, coalOreMat);
        mainOre.scale.set(oSc * 1.25, oSc * 0.92, oSc * 1.15);
        mainOre.position.y = oSc * 0.45;
        mainOre.rotation.set(oIdx * 0.4, oIdx * 1.15, 0.2);
        mainOre.receiveShadow = true;
        boulderG.add(mainOre);

        const nodeId = `mesa_${rm.id}_coal_${oIdx}`;
        const hCol: CylinderCollider = {
          id: `col_${nodeId}`,
          x: wx,
          y: wy - 1.0,
          z: wz,
          radius: oSc * 1.18,
          height: oSc * 2.1 + 1.4,
        };
        this.addSceneObj(boulderG);
        this.registerStaticCollider(hCol);
        this.harvestColliderMap.set(nodeId, hCol);
        this.registerHarvestNode({
          id: nodeId,
          name: 'Rich Coal Ore Vein',
          kind: 'stone',
          x: wx,
          y: wy,
          z: wz,
          hp: 75,
          maxHp: 75,
          cooldown: 0,
          shakeTimer: 0,
          radius: oSc * 1.18,
          mesh: boulderG,
        });
      });

      // 4. Tropical Palm Grove along the sandy shore at the base of the sandstone mesa
      const palmCount = 16;
      for (let p = 0; p < palmCount; p++) {
        const ang = (p / palmCount) * Math.PI * 1.65 - Math.PI * 0.35;
        const rad = (54 + (p % 3) * 8) * sc;
        const px = rm.x + Math.cos(ang) * rad;
        const pz = rm.z + Math.sin(ang) * rad;
        const py = this.getGroundHeight(px, pz);
        if (py < 0.7 || py > 5.8) continue;

        const pSc = 0.85 + ((p + mIdx) % 3) * 0.16;
        const palm = new THREE.Group();
        palm.position.set(px, py, pz);
        palm.scale.setScalar(pSc);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.38, 7.2, 6), palmTrunkMat);
        trunk.position.y = 3.6;
        trunk.rotation.z = Math.sin(p + mIdx) * 0.16;
        palm.add(trunk);
        for (let f = 0; f < 5; f++) {
          const frond = new THREE.Mesh(new THREE.ConeGeometry(0.92, 3.6, 4), palmLeafMat);
          const fAng = (f / 5) * Math.PI * 2;
          frond.position.set(Math.cos(fAng) * 1.35, 7.0, Math.sin(fAng) * 1.35);
          frond.rotation.z = Math.PI * 0.42;
          frond.rotation.y = -fAng;
          palm.add(frond);
        }
        this.addSceneObj(palm);
        this.registerStaticCollider({
          id: `mesa_${rm.id}_palm_${p}`,
          x: px,
          y: py,
          z: pz,
          radius: 0.44 * pSc,
          height: 7.2 * pSc,
        });
      }

      // Landmark beacon chest on Redrock Coal Mesa & West Sandstone Coal Isle
      if (mIdx === 0 || rm.id === 'west_mesa_isle') {
        const chestY = this.getGroundHeight(rm.x + 12 * sc, rm.z - 12 * sc);
        this.spawnWorldChestDirect(`chest_${rm.id}`, rm.x + 12 * sc, chestY, rm.z - 12 * sc);
      }
    });
  }

  private buildSunspirePyramid() {
    const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xd99b44, roughness: 0.9 });
    const des = getCoreIslandCoords('sunspire_desert', 8200, -2200);
    const pyX = des.x;
    const pyZ = des.z;
    const pyY = Math.max(2, this.getGroundHeight(pyX, pyZ));
    const pyramid = new THREE.Mesh(new THREE.ConeGeometry(28, 24, 4), sandstoneMat);
    pyramid.rotation.y = Math.PI / 4;
    pyramid.position.set(pyX, pyY + 11, pyZ);
    pyramid.castShadow = true;
    pyramid.receiveShadow = true;
    this.addSceneObj(pyramid);
    this.registerStaticCollider({
      id: 'sunspire_pyramid',
      x: pyX,
      y: pyY,
      z: pyZ,
      radius: 19,
      height: 24,
    });
  }

  private buildFrostCrystalSpires() {
    const frostCrystalMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.75,
      roughness: 0.22,
      metalness: 0.2,
    });
    const fro = getCoreIslandCoords('frostcrown', 600, -7800);
    const crystalGeo = new THREE.OctahedronGeometry(2.2, 0);
    for (let t = 0; t < 12; t++) {
      const ang = (t / 12) * Math.PI * 2;
      const rad = 110 + (t % 3) * 44;
      const cx = fro.x + Math.cos(ang) * rad;
      const cz = fro.z + Math.sin(ang) * rad;
      const cy = this.getGroundHeight(cx, cz);
      if (cy < 0.8) continue;
      const crystal = new THREE.Mesh(crystalGeo, frostCrystalMat);
      crystal.scale.set(0.75, 2.9, 0.75);
      crystal.position.set(cx, cy + 2.8, cz);
      crystal.rotation.z = Math.sin(t) * 0.22;
      this.addSceneObj(crystal);
      this.registerStaticCollider({
        id: `frost_spire_${t}`,
        x: cx,
        y: cy,
        z: cz,
        radius: 1.5,
        height: 6.5,
      });
    }
  }

  private addOrientedBuildingBox(
    id: string,
    cx: number,
    baseY: number,
    cz: number,
    halfW: number,
    height: number,
    halfD: number,
    rotY: number,
    camOnly = false
  ) {
    const box: BoxCollider = { id, x: cx, y: baseY, z: cz, halfW, height, halfD, rotY };
    this.registerBuildingBox(box, camOnly);
  }

  private spawnWorldChestDirect(id: string, x: number, y: number, z: number) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.42,
      roughness: 0.25,
      metalness: 0.55,
    });
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(1.35);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.55, 0.8), bodyMat);
    base.position.y = 0.28;
    base.castShadow = true;
    g.add(base);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 0.82), trimMat);
    lid.position.set(0, 0.68, 0);
    lid.castShadow = true;
    g.add(lid);
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.88 })
    );
    beacon.position.y = 1.52;
    g.add(beacon);
    this.addSceneObj(g);
    this.registerWorldChest({ id, x, y, z, opened: false, lidMesh: lid, beaconMesh: beacon });
  }

  private spawnGuideNpc(
    id: string,
    name: string,
    role: string,
    x: number,
    y: number,
    z: number,
    yaw: number,
    cloakHex: number,
    dialogue: string,
    nextGoal: string,
    extra?: {
      villageName?: string;
      personality?: 'friendly' | 'merchant' | 'stern' | 'scholar';
      isMerchant?: boolean;
      greetingLine?: string;
      conversationLine?: string;
      offers?: MerchantOffer[];
      noCollider?: boolean;
    }
  ): GuideNpcObject {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw;

    const cloakMat = new THREE.MeshStandardMaterial({ color: cloakHex, roughness: 0.75 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.6 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4, metalness: 0.35 });

    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 1.32, 10), cloakMat);
    robe.position.y = 0.66;
    robe.castShadow = true;
    g.add(robe);

    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.4), trimMat);
    shoulders.position.y = 1.28;
    g.add(shoulders);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skinMat);
    head.position.y = 1.62;
    head.castShadow = true;
    g.add(head);

    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.265, 10, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      cloakMat
    );
    hood.position.y = 1.65;
    g.add(hood);

    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.0, 6), trimMat);
    staff.position.set(0.45, 1.0, 0.14);
    g.add(staff);

    const haloColor =
      extra?.isMerchant || extra?.personality === 'merchant'
        ? 0xfacc15
        : extra?.personality === 'stern'
        ? 0xf97316
        : 0x38bdf8;
    const haloMat = new THREE.MeshBasicMaterial({ color: haloColor, transparent: true, opacity: 0.92 });
    const haloMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), haloMat);
    haloMesh.position.y = 2.38;
    g.add(haloMesh);

    this.addSceneObj(g);
    if (!extra?.noCollider) {
      this.registerStaticCollider({ id: `npc_${id}`, x, y, z, radius: 0.55, height: 2.1 });
    }
    const obj: GuideNpcObject = {
      id,
      name,
      role,
      villageName: extra?.villageName,
      personality: extra?.personality,
      isMerchant: extra?.isMerchant,
      greetingLine: extra?.greetingLine,
      conversationLine: extra?.conversationLine,
      x,
      y,
      z,
      dialogue,
      nextGoal,
      offers: extra?.offers,
      mesh: g,
      haloMesh,
    };
    this.registerGuideNpc(obj);
    return obj;
  }

  private buildVillagePalisade(
    cx: number,
    cz: number,
    radius: number,
    gateAngle: number,
    timberMat: THREE.Material,
    extraGateAngles: number[] = []
  ) {
    const segCount = Math.max(16, Math.round((Math.PI * 2 * radius) / 8.5));
    const fenceGroup = new THREE.Group();
    const postGeo = new THREE.CylinderGeometry(0.28, 0.34, 3.6, 6);
    const railGeo = new THREE.BoxGeometry(8.6, 0.32, 0.28);
    const allGates = [gateAngle, ...extraGateAngles];

    for (let i = 0; i < segCount; i++) {
      const ang = (i / segCount) * Math.PI * 2;
      let dAng = Math.PI;
      for (let g = 0; g < allGates.length; g++) {
        const diff = Math.abs(((ang - allGates[g] + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (diff < dAng) dAng = diff;
      }
      const wx = cx + Math.cos(ang) * radius;
      const wz = cz + Math.sin(ang) * radius;
      const wy = this.getGroundHeight(wx, wz);
      if (wy < 1.0) continue;

      if (dAng < 0.32) {
        // Wide Entrance Archway Pillars flanking each gate path
        if (Math.abs(dAng - 0.24) < 0.08) {
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 5.2, 7), timberMat);
          pillar.position.set(wx, wy + 2.6, wz);
          fenceGroup.add(pillar);
          this.registerStaticCollider({ id: `gate_${cx}_${cz}_${i}`, x: wx, y: wy, z: wz, radius: 0.65, height: 5.2 });
        }
        continue;
      }

      const seg = new THREE.Group();
      seg.position.set(wx, wy, wz);
      seg.rotation.y = -ang + Math.PI * 0.5;
      for (let p = -3; p <= 3; p += 1.5) {
        const log = new THREE.Mesh(postGeo, timberMat);
        log.position.set(p, 1.8, 0);
        seg.add(log);
      }
      const rTop = new THREE.Mesh(railGeo, timberMat);
      rTop.position.set(0, 2.7, 0.22);
      const rBot = new THREE.Mesh(railGeo, timberMat);
      rBot.position.set(0, 1.1, 0.22);
      seg.add(rTop, rBot);
      fenceGroup.add(seg);
      this.registerStaticCollider({ id: `palisade_${cx}_${cz}_${i}`, x: wx, y: wy, z: wz, radius: 2.2, height: 3.6 });
    }
    this.addSceneObj(fenceGroup);
  }

  private spawnGoldCoinStash(id: string, label: string, x: number, y: number, z: number, goldAmount: number) {
    if (this.worldPickups.some((p) => p.id === id)) return;
    const isCollected = this.collectedPickupIds.has(id);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.visible = !isCollected;
    const pouchMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.65,
    });
    const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), pouchMat);
    pouch.scale.set(1.15, 0.85, 1.05);
    pouch.position.y = 0.36;
    g.add(pouch);
    const coin1 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 10), goldMat);
    coin1.position.set(0.32, 0.08, 0.18);
    const coin2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 10), goldMat);
    coin2.position.set(-0.28, 0.08, 0.24);
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9 })
    );
    beacon.position.y = 1.25;
    g.add(coin1, coin2, beacon);
    this.addSceneObj(g);
    const wp: WorldPickup = {
      id,
      kind: 'gold_pouch',
      label,
      goldAmount,
      x,
      y,
      z,
      collected: isCollected,
      mesh: g,
      beacon,
    };
    this.worldPickups.push(wp);
    if (this.activeBuildRegion) {
      this.activeBuildRegion.worldPickups.push(wp);
    }
  }

  private buildFrostcrownWorldTree() {
    const fr = getCoreIslandCoords('frostcrown', 600, -7800);
    const tx = fr.x;
    const tz = fr.z - 420;
    const gy = Math.max(8, this.getGroundHeight(tx, tz));

    const treeGroup = new THREE.Group();
    treeGroup.position.set(tx, gy, tz);
    treeGroup.scale.setScalar(2.4);

    const trunkPts = [
      new THREE.Vector2(18, 0),
      new THREE.Vector2(10, 14),
      new THREE.Vector2(7.5, 36),
      new THREE.Vector2(9.5, 58),
      new THREE.Vector2(15, 76),
      new THREE.Vector2(2, 86),
    ];
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x5d4638,
      roughness: 0.92,
    });
    const trunk = new THREE.Mesh(new THREE.LatheGeometry(trunkPts, 16), trunkMat);
    trunk.castShadow = true;
    treeGroup.add(trunk);
    this.registerStaticCollider({
      id: 'world_tree_trunk',
      x: tx,
      y: gy,
      z: tz,
      radius: 30,
      height: 200,
    });

    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x6ee7b7,
      emissive: 0x10b981,
      emissiveIntensity: 0.42,
      roughness: 0.72,
    });
    const clusters: [number, number, number, number][] = [
      [0, 88, 0, 44],
      [-28, 78, 12, 30],
      [26, 80, -10, 32],
      [8, 96, 22, 28],
      [-14, 94, -22, 28],
    ];
    clusters.forEach(([cx, cy, cz, cr]) => {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(cr, 18, 14), canopyMat);
      dome.scale.set(1.25, 0.58, 1.25);
      dome.position.set(cx, cy, cz);
      treeGroup.add(dome);
    });

    const moteCount = 90;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 18 + Math.random() * 44;
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = 20 + Math.random() * 78;
      motePos[i * 3 + 2] = Math.sin(a) * r;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xa7f3d0,
      size: 2.4,
      transparent: true,
      opacity: 0.85,
    });
    this.worldTreeParticles = new THREE.Points(moteGeo, moteMat);
    if (this.activeBuildRegion) this.activeBuildRegion.hasWorldTreeParticles = true;
    treeGroup.add(this.worldTreeParticles);

    const daisMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const dais = new THREE.Mesh(new THREE.TorusGeometry(21, 1.1, 8, 28), daisMat);
    dais.rotation.x = Math.PI / 2;
    dais.position.y = 0.4;
    treeGroup.add(dais);

    this.addSceneObj(treeGroup);
  }

  private addEnterableHouse(
    id: string,
    cx: number,
    gy: number,
    cz: number,
    rotY: number,
    w: number,
    d: number,
    wallH: number,
    wallMat: THREE.Material,
    roofMat: THREE.Material,
    timberMat: THREE.Material,
    style: 'cottage' | 'japanese' = 'cottage'
  ) {
    // Grand Hall-Sized Enterable House (high clearance so player & third-person camera glide indoors effortlessly)
    const hallW = Math.max(13.2, w * 2.05);
    const hallD = Math.max(12.2, d * 2.05);
    const hallWallH = Math.max(5.8, wallH * 1.48);

    const house = new THREE.Group();
    house.position.set(cx, gy, cz);
    house.rotation.y = rotY;

    const wallThick = 0.44;
    const doorW = Math.min(4.6, hallW * 0.38);
    const doorH = Math.min(hallWallH - 0.5, 4.4);
    const floorThick = style === 'japanese' ? 0.92 : 0.48;

    // Raised stone & timber floor plinth so terrain never clips inside hall
    const floor = new THREE.Mesh(new THREE.BoxGeometry(hallW + 1.4, floorThick, hallD + 1.4), timberMat);
    floor.position.y = floorThick * 0.5;
    floor.receiveShadow = true;
    house.add(floor);

    const rugMat = new THREE.MeshStandardMaterial({
      color: style === 'japanese' ? 0x7c8b5e : 0x991b1b,
      roughness: 0.85,
    });
    const innerRug = new THREE.Mesh(
      new THREE.BoxGeometry(style === 'japanese' ? hallW * 0.72 : doorW + 1.4, 0.05, hallD * 0.72),
      rugMat
    );
    innerRug.position.set(0, floorThick + 0.025, 0);
    house.add(innerRug);

    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const toWorld = (lx: number, lz: number): [number, number] => [
      cx + lx * cosR + lz * sinR,
      cz - lx * sinR + lz * cosR,
    ];

    this.registerWalkableDeck({
      x: cx,
      z: cz,
      halfW: hallW * 0.5 + 0.7,
      halfD: hallD * 0.5 + 0.7,
      rotY,
      startY: gy + floorThick,
      endY: gy + floorThick,
    });

    // Wide Entry Steps (multi-flight wooden stairs for elevated Japanese manor or stone step for cottage)
    const stepCount = style === 'japanese' ? 4 : 1;
    for (let st = 0; st < stepCount; st++) {
      const frac = (st + 1) / stepCount;
      const stepY = floorThick * frac;
      const stepZ = hallD * 0.5 + 0.65 + (stepCount - 1 - st) * 0.72;
      const stepSlab = new THREE.Mesh(
        new THREE.BoxGeometry(doorW + 1.4, stepY * 0.65 + 0.25, 0.9),
        style === 'japanese' ? timberMat : wallMat
      );
      stepSlab.position.set(0, stepY * 0.5, stepZ);
      stepSlab.receiveShadow = true;
      house.add(stepSlab);
    }
    const totalStepDepth = stepCount === 1 ? 1.5 : 3.2;
    const [stepWorldX, stepWorldZ] = toWorld(0, hallD * 0.5 + totalStepDepth * 0.5 + 0.3);
    this.registerWalkableDeck({
      x: stepWorldX,
      z: stepWorldZ,
      halfW: doorW * 0.5 + 0.7,
      halfD: totalStepDepth * 0.5 + 0.3,
      rotY,
      startY: gy + 0.15,
      endY: gy + floorThick,
    });

    // Back wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(hallW, hallWallH, wallThick), wallMat);
    backWall.position.set(0, floorThick + hallWallH * 0.5, -hallD * 0.5);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    house.add(backWall);
    const [bx, bz] = toWorld(0, -hallD * 0.5);
    this.addOrientedBuildingBox(`${id}_back`, bx, gy, bz, hallW * 0.5, hallWallH + floorThick, wallThick * 0.55, rotY);

    // Left & Right walls with twin tall glowing shoji/cottage windows
    [-1, 1].forEach((side, sIdx) => {
      const lx = side * (hallW * 0.5);
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, hallWallH, hallD), wallMat);
      sideWall.position.set(lx, floorThick + hallWallH * 0.5, 0);
      sideWall.castShadow = true;
      sideWall.receiveShadow = true;
      house.add(sideWall);

      [-hallD * 0.24, hallD * 0.24].forEach((wz) => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(wallThick + 0.08, 1.55, 1.85), this.sharedWindowGlowMat);
        win.position.set(lx, floorThick + hallWallH * 0.54, wz);
        house.add(win);
      });

      const [wx, wz] = toWorld(lx, 0);
      this.addOrientedBuildingBox(`${id}_side_${sIdx}`, wx, gy, wz, wallThick * 0.55, hallWallH + floorThick, hallD * 0.5, rotY);
    });

    // Front wall left & right jambs leaving clear 4.2m-wide open entrance archway
    const jambW = Math.max(1.2, (hallW - doorW) * 0.5);
    [-1, 1].forEach((side, jIdx) => {
      const lx = side * (doorW * 0.5 + jambW * 0.5);
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, hallWallH, wallThick), wallMat);
      jamb.position.set(lx, floorThick + hallWallH * 0.5, hallD * 0.5);
      jamb.castShadow = true;
      jamb.receiveShadow = true;
      house.add(jamb);
      const frontWin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.45, wallThick + 0.08), this.sharedWindowGlowMat);
      frontWin.position.set(lx, floorThick + hallWallH * 0.54, hallD * 0.5);
      house.add(frontWin);
      const [jx, jz] = toWorld(lx, hallD * 0.5);
      this.addOrientedBuildingBox(`${id}_jamb_${jIdx}`, jx, gy, jz, jambW * 0.5, hallWallH + floorThick, wallThick * 0.55, rotY);
    });

    // Door header lintel
    const lintelH = Math.max(0.55, hallWallH - doorH);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.3, lintelH, wallThick + 0.08), timberMat);
    lintel.position.set(0, floorThick + doorH + lintelH * 0.5, hallD * 0.5);
    lintel.castShadow = true;
    house.add(lintel);
    const [fx, fz] = toWorld(0, hallD * 0.5);
    this.addOrientedBuildingBox(`${id}_lintel`, fx, gy + floorThick + doorH, fz, doorW * 0.5, lintelH + 0.5, wallThick * 0.6, rotY, true);

    // Pitched Roof + Tall Ceiling slab (plus Pagoda Multi-Tier Upper Storey & Eaves for Japanese style)
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(hallW + 1.8, 0.42, hallD + 1.8), timberMat);
    ceiling.position.set(0, floorThick + hallWallH + 0.2, 0);
    ceiling.castShadow = true;
    house.add(ceiling);

    if (style === 'japanese') {
      // Wide lower pagoda eave overhang + front veranda railing
      const lowerEave = new THREE.Mesh(new THREE.ConeGeometry(Math.max(hallW, hallD) * 0.88, 2.2, 4), roofMat);
      lowerEave.rotation.y = Math.PI / 4;
      lowerEave.scale.set(1.08, 1, hallD / Math.max(1, hallW));
      lowerEave.position.set(0, floorThick + hallWallH + 1.15, 0);
      house.add(lowerEave);

      // Upper second-tier pagoda clerestory
      const upperTier = new THREE.Mesh(new THREE.BoxGeometry(hallW * 0.66, 2.3, hallD * 0.66), wallMat);
      upperTier.position.set(0, floorThick + hallWallH + 2.4, 0);
      house.add(upperTier);

      const upperWin = new THREE.Mesh(new THREE.BoxGeometry(hallW * 0.45, 0.9, hallD * 0.67), this.sharedWindowGlowMat);
      upperWin.position.set(0, floorThick + hallWallH + 2.45, 0);
      house.add(upperWin);

      const topRoof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(hallW, hallD) * 0.62, 2.6, 4), roofMat);
      topRoof.rotation.y = Math.PI / 4;
      topRoof.scale.set(1.06, 1, hallD / Math.max(1, hallW));
      topRoof.position.set(0, floorThick + hallWallH + 4.45, 0);
      topRoof.castShadow = true;
      house.add(topRoof);

      // Veranda guard rails flanking the front entrance steps
      [-1, 1].forEach((side) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(jambW + 0.4, 0.85, 0.16), timberMat);
        rail.position.set(side * (doorW * 0.5 + jambW * 0.5 + 0.2), floorThick + 0.45, hallD * 0.5 + 0.55);
        house.add(rail);
      });
    } else {
      const ridge = new THREE.Mesh(new THREE.ConeGeometry(Math.max(hallW, hallD) * 0.72, 3.4, 4), roofMat);
      ridge.rotation.y = Math.PI / 4;
      ridge.scale.set(1.05, 1, hallD / Math.max(1, hallW));
      ridge.position.set(0, floorThick + hallWallH + 1.9, 0);
      ridge.castShadow = true;
      house.add(ridge);
    }
    this.addOrientedBuildingBox(`${id}_roof`, cx, gy + floorThick + hallWallH, cz, hallW * 0.56, 4.8, hallD * 0.56, rotY, true);

    // Grand Hall Interior Furnishings: Twin timber pillars, long table, warm hearth lantern & sleeping cot
    [-hallW * 0.26, hallW * 0.26].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, hallWallH, 8), timberMat);
      post.position.set(px, floorThick + hallWallH * 0.5, -hallD * 0.18);
      house.add(post);
    });
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.88, 1.35), timberMat);
    table.position.set(-hallW * 0.24, floorThick + 0.44, -hallD * 0.25);
    house.add(table);
    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), this.sharedWindowGlowMat);
    lantern.position.set(-hallW * 0.24, floorThick + 1.12, -hallD * 0.25);
    house.add(lantern);

    // Rich Interior Props: Supply Crates, Wooden Barrels, Dining Bench & Bookshelf (zero PointLights!)
    const crateA = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), timberMat);
    crateA.position.set(-hallW * 0.36, floorThick + 0.55, hallD * 0.22);
    const crateB = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.85), wallMat);
    crateB.position.set(-hallW * 0.34, floorThick + 1.52, hallD * 0.2);
    crateB.rotation.y = 0.35;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 1.15, 10), timberMat);
    barrel.position.set(hallW * 0.35, floorThick + 0.58, hallD * 0.2);
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 0.55), timberMat);
    shelf.position.set(0, floorThick + 1.2, -hallD * 0.42);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.6), timberMat);
    bench.position.set(-hallW * 0.24, floorThick + 0.22, -hallD * 0.08);
    house.add(crateA, crateB, barrel, shelf, bench);

    const cotFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.48, 1.35), timberMat);
    cotFrame.position.set(hallW * 0.28, floorThick + 0.24, -hallD * 0.26);
    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.24, 1.18),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 })
    );
    mattress.position.set(hallW * 0.28, floorThick + 0.54, -hallD * 0.26);
    house.add(cotFrame, mattress);

    const spanX = hallW * 0.52;
    const spanZ = hallD * 0.52;
    this.registerInteriorZone({
      id,
      minX: cx - Math.max(spanX, spanZ),
      maxX: cx + Math.max(spanX, spanZ),
      minZ: cz - Math.max(spanX, spanZ),
      maxZ: cz + Math.max(spanX, spanZ),
      minY: gy - 0.2,
      ceilingY: gy + floorThick + hallWallH,
    });

    this.addSceneObj(house);
  }

  private addEnterableStoneCastle(
    id: string,
    cx: number,
    gy: number,
    cz: number,
    stoneMat: THREE.Material,
    trimMat: THREE.Material,
    woodMat: THREE.Material,
    carpetMat: THREE.Material,
    guideCfg?: {
      name: string;
      role: string;
      dialogue: string;
      nextGoal: string;
      cloakHex: number;
    }
  ) {
    const castle = new THREE.Group();
    castle.position.set(cx, gy, cz);

    // 1. Grand Flagstone Foundation (24m x 26m)
    const hallW = 14;
    const hallD = 18;
    const hallH = 6.6;
    const wallT = 0.72;

    const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(24, 0.5, 26), stoneMat);
    baseSlab.position.y = 0.25;
    baseSlab.receiveShadow = true;
    castle.add(baseSlab);
    this.registerWalkableDeck({
      x: cx,
      z: cz,
      halfW: 12,
      halfD: 13,
      rotY: 0,
      startY: gy + 0.5,
      endY: gy + 0.5,
    });

    // Royal Grand Hall Carpet & Colonade Pillars
    const carpet = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, hallD - 2), carpetMat);
    carpet.position.set(0, 0.53, 0);
    castle.add(carpet);

    [-4.2, 4.2].forEach((px) => {
      [-5.2, 0, 5.2].forEach((pz, pIdx) => {
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, hallH - 0.4, 10), trimMat);
        pil.position.set(px, 0.5 + (hallH - 0.4) * 0.5, pz);
        pil.castShadow = true;
        castle.add(pil);
        this.registerStaticCollider({
          id: `${id}_pil_${px}_${pIdx}`,
          x: cx + px,
          y: gy,
          z: cz + pz,
          radius: 0.58,
          height: hallH,
        });
      });
    });

    // Throne / Relic Dais at North end of Grand Hall
    const dais = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 3.2), trimMat);
    dais.position.set(0, 0.72, -hallD * 0.5 + 2.4);
    castle.add(dais);

    // Grand Hall Side Walls (with glowing arched windows) & Back Wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(hallW, hallH, wallT), stoneMat);
    backWall.position.set(0, 0.5 + hallH * 0.5, -hallD * 0.5);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    castle.add(backWall);
    this.addOrientedBuildingBox(`${id}_hall_back`, cx, gy, cz - hallD * 0.5, hallW * 0.5, hallH + 0.6, wallT * 0.55, 0);

    [-1, 1].forEach((side, sIdx) => {
      const wx = side * (hallW * 0.5);
      const sWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, hallH, hallD), stoneMat);
      sWall.position.set(wx, 0.5 + hallH * 0.5, 0);
      sWall.castShadow = true;
      sWall.receiveShadow = true;
      castle.add(sWall);
      this.addOrientedBuildingBox(`${id}_hall_side_${sIdx}`, cx + wx, gy, cz, wallT * 0.55, hallH + 0.6, hallD * 0.5, 0);
      [-4.5, 4.5].forEach((wz) => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.14, 1.9, 1.4), this.sharedWindowGlowMat);
        win.position.set(wx, 3.6, wz);
        castle.add(win);
      });
    });

    // Grand Entrance Archway on South Front (doorway width = 4.2m, height = 4.6m)
    const gateOpenW = 4.2;
    const jambW = (hallW - gateOpenW) * 0.5;
    [-1, 1].forEach((side, jIdx) => {
      const jx = side * (gateOpenW * 0.5 + jambW * 0.5);
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, hallH, wallT), stoneMat);
      jamb.position.set(jx, 0.5 + hallH * 0.5, hallD * 0.5);
      jamb.castShadow = true;
      castle.add(jamb);
      this.addOrientedBuildingBox(`${id}_gate_${jIdx}`, cx + jx, gy, cz + hallD * 0.5, jambW * 0.5, hallH + 0.6, wallT * 0.55, 0);
    });
    const gateHeader = new THREE.Mesh(new THREE.BoxGeometry(gateOpenW + 0.4, 2.0, wallT + 0.1), trimMat);
    gateHeader.position.set(0, 0.5 + hallH - 1.0, hallD * 0.5);
    castle.add(gateHeader);
    this.addOrientedBuildingBox(`${id}_gate_top`, cx, gy + 5.1, cz + hallD * 0.5, gateOpenW * 0.5, 2.2, wallT * 0.6, 0, true);

    // Grand Hall Roof / Walkable Battlement Terrace Deck (+7.1m above gy)
    const roofY = 0.5 + hallH;
    const hallRoof = new THREE.Mesh(new THREE.BoxGeometry(hallW + 1.2, 0.55, hallD + 1.2), trimMat);
    hallRoof.position.set(0, roofY + 0.25, 0);
    hallRoof.castShadow = true;
    hallRoof.receiveShadow = true;
    castle.add(hallRoof);
    this.addOrientedBuildingBox(`${id}_hall_roof`, cx, gy + roofY, cz, hallW * 0.54, 0.65, hallD * 0.54, 0, true);
    this.registerWalkableDeck({
      x: cx,
      z: cz,
      halfW: hallW * 0.5 + 0.4,
      halfD: hallD * 0.5 + 0.4,
      rotY: 0,
      startY: gy + roofY + 0.55,
      endY: gy + roofY + 0.55,
    });

    // Warm Emissive Chandelier inside Grand Hall (zero PointLight shader recompiles!)
    const chan = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.14, 6, 16), this.sharedWindowGlowMat);
    chan.rotation.x = Math.PI / 2;
    chan.position.set(0, roofY - 0.8, 0);
    castle.add(chan);

    // Register Grand Hall interior zone
    this.registerInteriorZone({
      id: `${id}_hall`,
      minX: cx - hallW * 0.49,
      maxX: cx + hallW * 0.49,
      minZ: cz - hallD * 0.49,
      maxZ: cz + hallD * 0.49,
      minY: gy,
      ceilingY: gy + roofY,
    });

    // 2. Exterior Climbable Stone Staircase rising to Castle Battlement Roof (+7.1m) along West side
    const stairX = -hallW * 0.5 - 2.1;
    const stairZStart = 6.5;
    const stairZEnd = -6.5;
    const stairSteps = 18;
    const stepLen = (stairZStart - stairZEnd) / stairSteps;
    const stepH = (roofY + 0.55 - 0.5) / stairSteps;
    for (let s = 0; s < stairSteps; s++) {
      const t = (s + 0.5) / stairSteps;
      const sy = THREE.MathUtils.lerp(0.5, roofY + 0.55, t);
      const sz = THREE.MathUtils.lerp(stairZStart, stairZEnd, t);
      const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(3.0, Math.max(0.45, stepH + 0.25), stepLen + 0.2), trimMat);
      stepMesh.position.set(stairX, sy - 0.18, sz);
      stepMesh.castShadow = true;
      stepMesh.receiveShadow = true;
      castle.add(stepMesh);
    }
    this.registerWalkableDeck({
      x: cx + stairX,
      z: cz + (stairZStart + stairZEnd) * 0.5,
      halfW: 1.75,
      halfD: (stairZStart - stairZEnd) * 0.5 + 0.6,
      rotY: 0,
      startY: gy + 0.5,
      endY: gy + roofY + 0.55,
    });
    // Landing bridge connecting top of staircase onto Battlement Roof
    const landing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 4.2), trimMat);
    landing.position.set(stairX + 0.9, roofY + 0.28, stairZEnd - 1.2);
    castle.add(landing);
    this.registerWalkableDeck({
      x: cx + stairX + 0.9,
      z: cz + stairZEnd - 1.2,
      halfW: 1.9,
      halfD: 2.2,
      rotY: 0,
      startY: gy + roofY + 0.55,
      endY: gy + roofY + 0.55,
    });

    // 3. Tall Climbable Castle Minaret / Watchtower on East flank (height = 20m -> lookout deck at +17.5m!)
    const twX = hallW * 0.5 + 3.4;
    const twZ = -2.0;
    const twW = 5.4;
    const twH = 17.5;
    const twTopY = 0.5 + twH;

    // Tower 4 corner stone piers + 3 walls (open archway facing West onto Battlement & Ground!)
    const pierGeo = new THREE.BoxGeometry(1.1, twH + 3.2, 1.1);
    [
      [-twW * 0.42, -twW * 0.42],
      [twW * 0.42, -twW * 0.42],
      [-twW * 0.42, twW * 0.42],
      [twW * 0.42, twW * 0.42],
    ].forEach(([ox, oz]) => {
      const pier = new THREE.Mesh(pierGeo, stoneMat);
      pier.position.set(twX + ox, 0.5 + (twH + 3.2) * 0.5, twZ + oz);
      pier.castShadow = true;
      castle.add(pier);
    });
    // Tower North, South, East walls (West side open for entry from Ground or Roof stair!)
    const twBack = new THREE.Mesh(new THREE.BoxGeometry(twW, twH, 0.55), stoneMat);
    twBack.position.set(twX, 0.5 + twH * 0.5, twZ - twW * 0.45);
    castle.add(twBack);
    this.addOrientedBuildingBox(`${id}_tw_n`, cx + twX, gy, cz + twZ - twW * 0.45, twW * 0.5, twH, 0.35, 0);

    const twSouth = new THREE.Mesh(new THREE.BoxGeometry(twW, twH, 0.55), stoneMat);
    twSouth.position.set(twX, 0.5 + twH * 0.5, twZ + twW * 0.45);
    castle.add(twSouth);
    this.addOrientedBuildingBox(`${id}_tw_s`, cx + twX, gy, cz + twZ + twW * 0.45, twW * 0.5, twH, 0.35, 0);

    const twEast = new THREE.Mesh(new THREE.BoxGeometry(0.55, twH, twW), stoneMat);
    twEast.position.set(twX + twW * 0.45, 0.5 + twH * 0.5, twZ);
    castle.add(twEast);
    this.addOrientedBuildingBox(`${id}_tw_e`, cx + twX + twW * 0.45, gy, cz + twZ, 0.35, twH, twW * 0.5, 0);

    // Upper Staircase rising cleanly from Battlement Roof (y=roofY+0.55, z=+3.5) -> Tower Sky Deck (y=twTopY)
    const upperSteps = 16;
    const upZ0 = twZ + twW * 0.5 + 3.2;
    const upZ1 = twZ - 0.6;
    for (let s = 0; s < upperSteps; s++) {
      const t = (s + 0.5) / upperSteps;
      const sy = THREE.MathUtils.lerp(roofY + 0.55, twTopY, t);
      const sz = THREE.MathUtils.lerp(upZ0, upZ1, t);
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.65, 0.8), woodMat);
      step.position.set(twX, sy - 0.25, sz);
      castle.add(step);
    }
    // Bridge deck connecting hallRoof over to upper tower stairs
    const towerBridge = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.5, 3.2), trimMat);
    towerBridge.position.set(hallW * 0.5 + 1.8, roofY + 0.28, upZ0 + 0.2);
    castle.add(towerBridge);
    this.registerWalkableDeck({
      x: cx + hallW * 0.5 + 1.8,
      z: cz + upZ0 + 0.2,
      halfW: 2.4,
      halfD: 1.8,
      rotY: 0,
      startY: gy + roofY + 0.55,
      endY: gy + roofY + 0.55,
    });
    this.registerWalkableDeck({
      x: cx + twX,
      z: cz + (upZ0 + upZ1) * 0.5,
      halfW: 1.6,
      halfD: (upZ0 - upZ1) * 0.5 + 0.6,
      rotY: 0,
      startY: gy + roofY + 0.55,
      endY: gy + twTopY,
    });

    // Tower Sky Lookout Platform + Crenellations + Glowing Beacon Flame
    const twDeck = new THREE.Mesh(new THREE.BoxGeometry(twW + 1.6, 0.6, twW + 1.6), trimMat);
    twDeck.position.set(twX, twTopY - 0.3, twZ);
    castle.add(twDeck);
    this.registerWalkableDeck({
      x: cx + twX,
      z: cz + twZ,
      halfW: twW * 0.5 + 0.9,
      halfD: twW * 0.5 + 0.9,
      rotY: 0,
      startY: gy + twTopY,
      endY: gy + twTopY,
    });
    const twSpire = new THREE.Mesh(new THREE.ConeGeometry(3.8, 5.2, 4), carpetMat);
    twSpire.rotation.y = Math.PI / 4;
    twSpire.position.set(twX, twTopY + 5.6, twZ);
    castle.add(twSpire);
    const towerFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), this.sharedWindowGlowMat);
    towerFlame.position.set(twX, twTopY + 8.6, twZ);
    castle.add(towerFlame);

    // Chests inside Grand Hall & atop Tall Tower!
    this.spawnWorldChestDirect(`${id}_hall_chest`, cx, gy + 0.95, cz - hallD * 0.5 + 2.4);
    this.spawnWorldChestDirect(`${id}_tower_chest`, cx + twX, gy + twTopY, cz + twZ);

    // Optional Guide NPC stationed in the Grand Hall
    if (guideCfg) {
      this.spawnGuideNpc(
        `${id}_guide`,
        guideCfg.name,
        guideCfg.role,
        cx - 2.2,
        gy + 0.5,
        cz - 2.0,
        0.2,
        guideCfg.cloakHex,
        guideCfg.dialogue,
        guideCfg.nextGoal
      );
    }

    this.addSceneObj(castle);
  }

  private buildCastlesAndVillages(outerOnly = false) {
    const castleStoneMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0x94a3b8,
      roughness: 0.86,
    });
    const castleTrimMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0x64748b,
      roughness: 0.82,
    });
    const royalCarpetMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.78 });
    const frostRoofMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 });
    const sandWallMat = new THREE.MeshStandardMaterial({ color: 0xe6c79c, roughness: 0.88 });
    const sandRoofMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.82 });
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.88 });
    const emberRoofMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.8 });

    if (!outerOnly) {
      // 1. Starter Emerald Crossroads Village (-120, -140): 8 Giant Furnished Village Halls + Palisade (1 gate) + Elder & Merchant
      const vx = -120;
      const vz = -140;
      const vy = this.getGroundHeight(vx, vz);
      this.buildVillagePalisade(vx, vz, 58, Math.PI * 0.25, this.sharedCottageTimberMat, [-Math.PI * 0.38, Math.PI]);
      const villageOffsets: [number, number, number, number, number][] = [
        [-30, -30, 0, 7.2, 6.4],
        [0, -34, 0.02, 7.6, 6.6],
        [30, -30, -0.05, 7.2, 6.4],
        [-34, 0, Math.PI * 0.5, 7.0, 6.2],
        [34, 0, -Math.PI * 0.5, 7.0, 6.2],
        [-30, 30, Math.PI, 7.2, 6.4],
        [0, 34, Math.PI, 7.6, 6.6],
        [30, 30, Math.PI * 0.95, 7.0, 6.2],
      ];
      villageOffsets.forEach(([ox, oz, rot, hw, hd], idx) => {
        const hx = vx + ox;
        const hz = vz + oz;
        const hy = this.getGroundHeight(hx, hz);
        this.addEnterableHouse(
          `emerald_village_h${idx}`,
          hx,
          hy,
          hz,
          rot,
          hw,
          hd,
          3.9,
          idx % 2 === 0 ? castleStoneMat : this.sharedCottageWallMat,
          this.sharedCottageRoofMat,
          this.sharedCottageTimberMat
        );
      });

      // Village Central Fountain & Lantern Glow (zero PointLight!)
      const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.8, 16), castleStoneMat);
      fountainBase.position.set(vx, vy + 0.4, vz);
      const fountainOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), this.sharedWindowGlowMat);
      fountainOrb.position.set(vx, vy + 2.4, vz);
      this.group.add(fountainBase, fountainOrb);
      this.staticColliders.push({ id: 'emerald_fountain', x: vx, y: vy, z: vz, radius: 3.4, height: 1.5 });
      this.spawnWorldChestDirect('chest_emerald_village', vx - 12, vy + 0.28, vz - 14);
      this.spawnGuideNpc(
        'guide_elder_rowan',
        'Elder Rowan',
        'Village Guide',
        vx + 6.5,
        vy,
        vz + 4.5,
        -0.4,
        0x15803d,
        'Welcome to Crossroads Village! Wild Pals are peaceful unless attacked. Explore Coral Tide Cove, Cascade Gorge, or trade with Merchant Pip right beside me!',
        'Next Goal: Visit Eastern Stone Citadel (360, -340) or Coral Tide Resort Cove (1250, -750).',
        {
          villageName: 'Green Village',
          personality: 'friendly',
        }
      );
      this.spawnGuideNpc(
        'merchant_emerald_pip',
        'Merchant Pip',
        'Outfitter & Barterer',
        vx - 6.5,
        vy,
        vz + 5.5,
        0.4,
        0xd97706,
        'Fair trades only! Bring rocks, sticks, or wood and we will swap evenly.',
        'Explore far north past the valley to find Green Oasis in the canyon!',
        {
          villageName: 'Green Village',
          personality: 'merchant',
          isMerchant: true,
          greetingLine: 'Good to see you, traveler! Welcome to my Green Village stand.',
          conversationLine: 'I prepare travel supplies and capture spheres for explorers heading into the wilds.',
          offers: [
            { id: 'pip_food', productItem: 'cookedFood', productLabel: 'Cooked Meal', productQty: 1, costItem: 'sticks', costLabel: 'Sticks', costQty: 5 },
            { id: 'pip_orb', productItem: 'spheresStandard', productLabel: 'Capture Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 10 },
            { id: 'pip_leather', productItem: 'leather', productLabel: 'Leather Hide', productQty: 1, costItem: 'wood', costLabel: 'Wood', costQty: 8 },
            { id: 'pip_mega', productItem: 'spheresMega', productLabel: 'Mega Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 18 },
            { id: 'pip_travel', productItem: 'spheresTravel', productLabel: 'Travel Ball', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 25 },
          ],
        }
      );
      return;
    }

    // Per-region builder delegated via buildRegionVillage
    this.buildRegionVillage('sunspire_desert', 'main');
    this.buildRegionVillage('sunspire_desert', 'outpost');
    this.buildRegionVillage('frostcrown', 'main');
    this.buildRegionVillage('frostcrown', 'outpost');
    this.buildRegionVillage('cinderpeak', 'main');
  }

  private buildRegionVillage(region: 'frostcrown' | 'cinderpeak' | 'sunspire_desert', phase: 'main' | 'outpost' = 'main') {
    const castleStoneMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0x94a3b8,
      roughness: 0.86,
    });
    const castleTrimMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0x64748b,
      roughness: 0.82,
    });
    const royalCarpetMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.78 });
    const frostRoofMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 });
    const sandWallMat = new THREE.MeshStandardMaterial({ color: 0xe6c79c, roughness: 0.88 });
    const sandRoofMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.82 });
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.88 });
    const emberRoofMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.8 });

    if (region === 'sunspire_desert') {
      const des = getCoreIslandCoords('sunspire_desert', 8200, -2200);
      if (phase === 'main') {
        const sx = des.x + 320;
        const sz = des.z - 220;
        const sy = this.getGroundHeight(sx, sz);
        this.buildVillagePalisade(sx, sz, 56, Math.PI, this.sharedCottageTimberMat);
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2;
          const rad = i % 2 === 0 ? 28 : 38;
          const hx = sx + Math.cos(ang) * rad;
          const hz = sz + Math.sin(ang) * rad;
          const hy = this.getGroundHeight(hx, hz);
          this.addEnterableHouse(
            `sunspire_town_h${i}`,
            hx,
            hy,
            hz,
            ang + Math.PI * 0.5,
            6.8,
            6.2,
            3.9,
            sandWallMat,
            sandRoofMat,
            this.sharedCottageTimberMat
          );
        }
        this.spawnGuideNpc(
          'guide_tariq',
          'Scholar Tariq',
          'Desert Lorekeeper & Merchant',
          sx + 4,
          sy,
          sz + 4,
          0,
          0xd97706,
          'Sunspire Grand Bazaar welcomes peaceful travelers! Beware Sandstone Canyon Keep to the southwest.',
          'Bring stones, coal, or wood whenever you need desert supplies.',
          {
            villageName: 'Sand Bazaar',
            personality: 'merchant',
            isMerchant: true,
            greetingLine: 'Greetings under the desert sun, friend! Welcome to Sunspire Bazaar.',
            conversationLine: 'I study ancient desert ruins and trade fine tools and spheres with trustworthy travelers.',
            offers: [
              { id: 'tariq_leather', productItem: 'leather', productLabel: 'Leather Hide', productQty: 1, costItem: 'wood', costLabel: 'Wood', costQty: 8 },
              { id: 'tariq_ingot', productItem: 'ingot', productLabel: 'Refined Ingot', productQty: 1, costItem: 'coal', costLabel: 'Coal', costQty: 10 },
              { id: 'tariq_travel', productItem: 'spheresTravel', productLabel: 'Travel Ball', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 25 },
              { id: 'tariq_ultra', productItem: 'spheresUltra', productLabel: 'Ultra Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 45 },
              { id: 'tariq_parts', productItem: 'ancientCivParts', productLabel: 'Ancient Parts', productQty: 1, costItem: 'coal', costLabel: 'Coal', costQty: 24 },
            ],
          }
        );
        return;
      }
      // Phase 'outpost': Hostile Sandstone Canyon Keep + Abandoned Dustveil Caravanserai
      const sfx = des.x - 320;
      const sfz = des.z + 240;
      this.buildVillagePalisade(sfx, sfz, 54, 0, this.sharedCottageTimberMat);
      this.addEnterableStoneCastle(
        'sunspire_fortress',
        sfx,
        this.getGroundHeight(sfx, sfz),
        sfz,
        sandWallMat,
        sandRoofMat,
        this.sharedCottageTimberMat,
        royalCarpetMat
      );
      this.spawnGoldCoinStash('gold_sandstone_keep', 'Raider Captain Pouch (110G)', sfx + 14, this.getGroundHeight(sfx + 14, sfz + 10) + 0.4, sfz + 10, 110);

      const ax = des.x + 120;
      const az = des.z + 420;
      this.buildVillagePalisade(ax, az, 48, -Math.PI * 0.5, this.sharedCottageTimberMat);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const hx = ax + Math.cos(a) * 28;
        const hz = az + Math.sin(a) * 28;
        const hy = this.getGroundHeight(hx, hz);
        this.addEnterableHouse(`dustveil_h${i}`, hx, hy, hz, a + Math.PI * 0.5, 6.6, 5.8, 3.8, sandWallMat, sandRoofMat, this.sharedCottageTimberMat);
        if (i % 2 === 0) {
          this.spawnGoldCoinStash(`gold_dustveil_${i}`, `Abandoned Caravan Purse (${60 + i * 10}G)`, hx, hy + 0.55, hz, 60 + i * 10);
        }
      }
      return;
    }

    if (region === 'frostcrown') {
      const fro = getCoreIslandCoords('frostcrown', 600, -7800);
      if (phase === 'main') {
        const fx = fro.x + 320;
        const fz = fro.z - 280;
        const fy = this.getGroundHeight(fx, fz);
        this.buildVillagePalisade(fx, fz, 58, Math.PI * 0.5, this.sharedCottageTimberMat);
        for (let i = 0; i < 6; i++) {
          const row = i < 3 ? -32 : 32;
          const col = ((i % 3) - 1) * 24;
          const hx = fx + col;
          const hz = fz + row;
          const hy = this.getGroundHeight(hx, hz);
          this.addEnterableHouse(
            `frost_town_h${i}`,
            hx,
            hy,
            hz,
            row < 0 ? 0 : Math.PI,
            6.8,
            6.2,
            3.9,
            this.sharedCottageWallMat,
            frostRoofMat,
            this.sharedCottageTimberMat,
            'japanese'
          );
        }
        this.addEnterableStoneCastle(
          'frost_citadel',
          fx,
          fy,
          fz,
          castleStoneMat,
          frostRoofMat,
          this.sharedCottageTimberMat,
          new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.72 }),
          {
            name: 'Sentinel Astrid',
            role: 'Frostcrown Warden',
            cloakHex: 0x0369a1,
            dialogue:
              'Carry a Torch at night and stock up with Frost Outfitter Freya before venturing into the Frozen Peaks!',
            nextGoal: 'Free the captive champion at Frostcrown Fortress Jail and inspect Frostveil Quiet Outpost west of here.',
          }
        );
        this.spawnGuideNpc(
          'merchant_frost_freya',
          'Outfitter Freya',
          'Alpine Quartermaster',
          fx + 14,
          fy,
          fz + 12,
          -0.6,
          0x0284c7,
          'High-altitude expeditions require warm pelts, medicine, and strong spheres.',
          'Gather stones, sticks, or wood for a fair mountain barter.',
          {
            villageName: 'Ice Fort',
            personality: 'merchant',
            isMerchant: true,
            greetingLine: 'Stay warm, traveler! Welcome to our alpine supply outpost.',
            conversationLine: 'I weave insulated wool and prepare mountain spheres for climbers braving the frozen ridge.',
            offers: [
              { id: 'freya_aid', productItem: 'firstAid', productLabel: 'First-Aid Pack', productQty: 1, costItem: 'sticks', costLabel: 'Sticks', costQty: 10 },
              { id: 'freya_wool', productItem: 'wool', productLabel: 'Insulated Wool', productQty: 1, costItem: 'wood', costLabel: 'Wood', costQty: 7 },
              { id: 'freya_leather', productItem: 'leather', productLabel: 'Warm Leather', productQty: 1, costItem: 'wood', costLabel: 'Wood', costQty: 8 },
              { id: 'freya_travel', productItem: 'spheresTravel', productLabel: 'Travel Ball', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 25 },
              { id: 'freya_ultra', productItem: 'spheresUltra', productLabel: 'Ultra Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone (Rocks)', costQty: 45 },
            ],
          }
        );
        return;
      }
      // Phase 'outpost': Frostveil Abandoned Snow Outpost (Gold Coin Stashes)
      const ax = fro.x - 380;
      const az = fro.z - 280;
      this.buildVillagePalisade(ax, az, 48, 0, this.sharedCottageTimberMat);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const hx = ax + Math.cos(a) * 28;
        const hz = az + Math.sin(a) * 28;
        const hy = this.getGroundHeight(hx, hz);
        this.addEnterableHouse(`frostveil_h${i}`, hx, hy, hz, a + Math.PI * 0.5, 6.8, 6.0, 3.8, this.sharedCottageWallMat, frostRoofMat, this.sharedCottageTimberMat, 'japanese');
        if (i % 2 === 1) {
          this.spawnGoldCoinStash(`gold_frostveil_${i}`, `Frozen Explorer Gold (${75 + i * 10}G)`, hx, hy + 0.55, hz, 75 + i * 10);
        }
      }
      return;
    }

    const cin = getCoreIslandCoords('cinderpeak', -7600, 6200);
    const kx = cin.x - 350;
    const kz = cin.z + 260;
    const ky = this.getGroundHeight(kx, kz);
    this.buildVillagePalisade(kx, kz, 58, 0, this.sharedCottageTimberMat);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const hx = kx + Math.cos(ang) * 38;
      const hz = kz + Math.sin(ang) * 38;
      if (Math.abs(hx - kx) < 18 && Math.abs(hz - kz) < 20) continue;
      this.addEnterableHouse(
        `cinder_town_h${i}`,
        hx,
        this.getGroundHeight(hx, hz),
        hz,
        ang + Math.PI * 0.5,
        6.6,
        6.0,
        3.8,
        obsidianMat,
        emberRoofMat,
        this.sharedCottageTimberMat
      );
    }
    this.addEnterableStoneCastle(
      'cinder_keep',
      kx,
      ky,
      kz,
      obsidianMat,
      castleTrimMat,
      this.sharedCottageTimberMat,
      royalCarpetMat,
      {
        name: 'Forgemaster Ignis',
        role: 'Volcanic Quartermaster',
        cloakHex: 0xb91c1c,
        dialogue:
          'Cinderpeak’s basalt veins fuel high-tier Travel & Dark Spheres. Raiders prowl the outer ash gates—stay sharp!',
        nextGoal: 'Ascend the Basalt Keep Tower and craft or trade for Travel Spheres at the Forge.',
      }
    );
    this.spawnGoldCoinStash('gold_ashgate_cache', 'Ashgate Smuggler Coffer (120G)', kx - 16, ky + 0.35, kz + 14, 120);
  }

  private buildCaves(outerOnly = false, region?: OuterRegionId) {
    const cin = getCoreIslandCoords('cinderpeak', -7600, 6200);
    const fro = getCoreIslandCoords('frostcrown', 600, -7800);
    const des = getCoreIslandCoords('sunspire_desert', 8200, -2200);
    const allCaveConfigs = [
      { id: 'cave_emerald', name: 'Emerald Hillside Grotto', x: 106, z: -68, entranceYaw: -Math.PI * 0.75, rockHex: 0x161922, crystalHex: 0x22d3ee, isStarter: true },
      { id: 'cave_emerald_west', name: 'Emerald Western Hollow', x: -460, z: 220, entranceYaw: Math.PI * 0.5, rockHex: 0x161922, crystalHex: 0x38bdf8, isStarter: false },
      { id: 'cave_cinder', name: 'Obsidian Cave', x: cin.x - 140, z: cin.z - 120, entranceYaw: -Math.PI * 0.25, rockHex: 0x12141b, crystalHex: 0xf97316, isStarter: false },
      { id: 'cave_frost', name: 'Astral Ice Cavern', x: fro.x - 120, z: fro.z + 110, entranceYaw: Math.PI * 0.15, rockHex: 0x181c26, crystalHex: 0x67e8f9, isStarter: false },
      { id: 'cave_desert', name: 'Sunspire Canyon Cavern', x: des.x - 140, z: des.z + 120, entranceYaw: Math.PI * 0.65, rockHex: 0x1a1c24, crystalHex: 0xfbbf24, isStarter: false },
    ];
    const caveConfigs = allCaveConfigs.filter((c) => (outerOnly ? !c.isStarter && this.belongsToOuterRegion(c.x, c.z, region) : c.isStarter));

    const crystalGeo = new THREE.OctahedronGeometry(0.58, 0);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x191d26, roughness: 0.94 });

    caveConfigs.forEach((cfg, localIdx) => {
      const cIdx = allCaveConfigs.findIndex((x) => x.id === cfg.id);
      void localIdx;
      const gy = Math.max(1.8, this.getGroundHeight(cfg.x, cfg.z));
      const cave = new THREE.Group();
      cave.position.set(cfg.x, gy, cfg.z);

      const rockMat = new THREE.MeshStandardMaterial({
        map: getRockAlbedoTexture(),
        bumpMap: getRockBumpTexture(),
        bumpScale: 0.4,
        color: cfg.rockHex,
        roughness: 0.92,
      });
      const glowMat = new THREE.MeshStandardMaterial({
        color: cfg.crystalHex,
        emissive: cfg.crystalHex,
        emissiveIntensity: 0.85,
        roughness: 0.25,
      });

      const floor = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.2, 0.7, 18), floorMat);
      floor.position.y = -0.15;
      floor.receiveShadow = true;
      cave.add(floor);

      const wallCount = 12;
      const wallRadius = 8.4;
      for (let i = 0; i < wallCount; i++) {
        const ang = (i / wallCount) * Math.PI * 2;
        let diff = ang - cfg.entranceYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) < 0.58) continue;

        const bx = Math.sin(ang) * wallRadius;
        const bz = Math.cos(ang) * wallRadius;
        const pillarH = 5.4 + (i % 3) * 0.7;
        const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(2.55, 1), rockMat);
        boulder.scale.set(1.15, pillarH / 3.4, 1.15);
        boulder.position.set(bx, pillarH * 0.42, bz);
        boulder.castShadow = true;
        boulder.receiveShadow = true;
        cave.add(boulder);

        this.registerStaticCollider({
          id: `${cfg.id}_wall_${i}`,
          x: cfg.x + bx,
          y: gy,
          z: cfg.z + bz,
          radius: 2.1,
          height: 6.2,
        });
      }

      // Flanking Breakable Black Basalt Boulders right outside every cave mouth
      [-5.2, 5.2].forEach((sideOff, sIdx) => {
        const rockAng = cfg.entranceYaw + sideOff * 0.14;
        const rx = cfg.x + Math.sin(rockAng) * 11.8;
        const rz = cfg.z + Math.cos(rockAng) * 11.8;
        const ry = Math.max(1.2, this.getGroundHeight(rx, rz));
        const rGroup = new THREE.Group();
        rGroup.position.set(rx, ry, rz);
        const rMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 1), rockMat);
        rMesh.scale.set(1.2, 0.88, 1.1);
        rMesh.position.y = 0.65;
        rMesh.castShadow = true;
        rGroup.add(rMesh);
        this.addSceneObj(rGroup);
        const nodeId = `${cfg.id}_outer_rock_${sIdx}`;
        const hCol: CylinderCollider = {
          id: `col_${nodeId}`,
          x: rx,
          y: ry - 1.1,
          z: rz,
          radius: 1.45,
          height: 3.4,
        };
        this.registerStaticCollider(hCol);
        this.harvestColliderMap.set(nodeId, hCol);
        this.registerHarvestNode({
          id: nodeId,
          name: 'Black Basalt Boulder',
          kind: 'stone',
          x: rx,
          y: ry,
          z: rz,
          hp: 65,
          maxHp: 65,
          cooldown: 0,
          shakeTimer: 0,
          radius: 1.45,
          mesh: rGroup,
        });
      });

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(9.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
        rockMat
      );
      dome.scale.set(1.05, 0.58, 1.05);
      dome.position.y = 2.6;
      dome.castShadow = true;
      dome.receiveShadow = true;
      cave.add(dome);

      const entX = Math.sin(cfg.entranceYaw) * (wallRadius + 0.6);
      const entZ = Math.cos(cfg.entranceYaw) * (wallRadius + 0.6);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.9, 8, 16, Math.PI), rockMat);
      arch.position.set(entX, 1.9, entZ);
      arch.rotation.y = cfg.entranceYaw + Math.PI * 0.5;
      arch.castShadow = true;
      cave.add(arch);

      for (let k = 0; k < 4; k++) {
        const a = cfg.entranceYaw + Math.PI + (k - 1.5) * 0.65;
        const cr = new THREE.Mesh(crystalGeo, glowMat);
        cr.scale.set(0.75, 1.9, 0.75);
        cr.position.set(Math.sin(a) * 5.6, 1.2, Math.cos(a) * 5.6);
        cr.rotation.z = Math.sin(k) * 0.3;
        cave.add(cr);
      }

      const innerOffsets: [number, number, 'aetherShard' | 'stone'][] = [
        [Math.sin(cfg.entranceYaw + Math.PI) * 4.4, Math.cos(cfg.entranceYaw + Math.PI) * 4.4, 'aetherShard'],
        [Math.sin(cfg.entranceYaw + 2.2) * 3.8, Math.cos(cfg.entranceYaw + 2.2) * 3.8, 'stone'],
      ];
      innerOffsets.forEach(([ox, oz, kind], nIdx) => {
        const nodeGroup = new THREE.Group();
        const nx = cfg.x + ox;
        const nz = cfg.z + oz;
        nodeGroup.position.set(nx, gy, nz);
        if (kind === 'aetherShard') {
          for (let c = 0; c < 3; c++) {
            const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), glowMat);
            shard.scale.set(0.65, 1.85, 0.65);
            shard.position.set((c - 1) * 0.42, 0.85, (c % 2) * 0.28);
            nodeGroup.add(shard);
          }
        } else {
          const rock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(1.05, 0),
            new THREE.MeshStandardMaterial({
              map: getRockAlbedoTexture(),
              color: 0x1a1e28,
              roughness: 0.88,
            })
          );
          rock.position.y = 0.65;
          nodeGroup.add(rock);
        }
        const nodeId = `cave_node_${cIdx}_${nIdx}`;
        this.addSceneObj(nodeGroup);
        this.registerHarvestNode({
          id: nodeId,
          name: kind === 'aetherShard' ? 'Crystal Cluster' : 'Stone Boulder',
          kind,
          x: nx,
          y: gy,
          z: nz,
          hp: 100,
          maxHp: 100,
          cooldown: 0,
          shakeTimer: 0,
          mesh: nodeGroup,
        });
        const hCol: CylinderCollider = {
          id: `col_${nodeId}`,
          x: nx,
          y: gy,
          z: nz,
          radius: 0.95,
          height: 3.0,
        };
        this.registerStaticCollider(hCol);
        this.harvestColliderMap.set(nodeId, hCol);
      });

      this.registerCaveRoof({
        id: cfg.id,
        name: cfg.name,
        x: cfg.x,
        y: gy,
        z: cfg.z,
        radius: 9.2,
        ceilingY: gy + 4.4,
      });

      this.addSceneObj(cave);
    });
  }

  private buildBossCaves(outerOnly = false, region?: OuterRegionId) {
    const caveStoneMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.5,
      color: 0x161922,
      roughness: 0.94,
    });
    const darkAbyssMat = new THREE.MeshBasicMaterial({ color: 0x05050a });
    const hallFloorMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0x1a1e26,
      roughness: 0.92,
      metalness: 0.08,
    });
    const hallWallMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      color: 0x12151c,
      roughness: 0.95,
    });

    const filteredBossCaves = BOSS_CAVES.filter((cfg) => {
      const isStarter = Math.abs(cfg.overworldX) < 320 && Math.abs(cfg.overworldZ) < 320;
      return outerOnly ? !isStarter && this.belongsToOuterRegion(cfg.overworldX, cfg.overworldZ, region) : isStarter;
    });

    filteredBossCaves.forEach((cfg) => {
      // 1. Overworld Rugged Rock Cavern Archway
      const gy = Math.max(1.5, this.getGroundHeight(cfg.overworldX, cfg.overworldZ));
      const entGroup = new THREE.Group();
      entGroup.position.set(cfg.overworldX, gy, cfg.overworldZ);

      const arch = new THREE.Mesh(new THREE.TorusGeometry(3.8, 1.45, 9, 18, Math.PI), caveStoneMat);
      arch.position.set(0, 2.1, 0);
      arch.castShadow = true;
      arch.receiveShadow = true;
      entGroup.add(arch);

      const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(4.4, 1), caveStoneMat);
      mound.scale.set(1.25, 0.92, 0.85);
      mound.position.set(0, 2.5, -2.1);
      mound.castShadow = true;
      mound.receiveShadow = true;
      entGroup.add(mound);

      const darkVoid = new THREE.Mesh(new THREE.CircleGeometry(3.1, 18, 0, Math.PI), darkAbyssMat);
      darkVoid.position.set(0, 1.8, -0.35);
      entGroup.add(darkVoid);

      const portalRingMat = new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
      });
      const portalRing = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.12, 8, 28), portalRingMat);
      portalRing.position.set(0, 2.4, 0.55);
      entGroup.add(portalRing);

      [-3.8, 3.8].forEach((ox, idx) => {
        this.registerStaticCollider({
          id: `bosscave_${cfg.id}_side_${idx}`,
          x: cfg.overworldX + ox,
          y: gy - 1.4,
          z: cfg.overworldZ - 0.8,
          radius: 1.95,
          height: 8.2,
        });
      });
      this.registerStaticCollider({
        id: `bosscave_${cfg.id}_mound`,
        x: cfg.overworldX,
        y: gy - 1.6,
        z: cfg.overworldZ - 2.6,
        radius: 5.1,
        height: 9.0,
      });
      this.addSceneObj(entGroup);

      // 2. Pitch-Dark Underground Stone Boss Hall Arena (isolated at y = -240, z = 48000)
      const arenaGroup = new THREE.Group();
      arenaGroup.position.set(cfg.arenaX, cfg.arenaY, cfg.arenaZ);

      const floor = new THREE.Mesh(new THREE.CylinderGeometry(44, 46, 1.2, 32), hallFloorMat);
      floor.position.y = -0.6;
      floor.receiveShadow = true;
      arenaGroup.add(floor);

      const ceiling = new THREE.Mesh(
        new THREE.SphereGeometry(42, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
        hallWallMat
      );
      ceiling.scale.set(1.04, 0.48, 1.04);
      ceiling.material = new THREE.MeshStandardMaterial({
        map: getRockAlbedoTexture(),
        color: 0x161820,
        roughness: 0.96,
        side: THREE.BackSide,
      });
      ceiling.position.y = 4.0;
      arenaGroup.add(ceiling);

      const wallCount = 18;
      const wallRad = 36;
      for (let i = 0; i < wallCount; i++) {
        const ang = (i / wallCount) * Math.PI * 2;
        const wx = Math.sin(ang) * wallRad;
        const wz = Math.cos(ang) * wallRad;
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.6, 22, 8), hallWallMat);
        pillar.position.set(wx, 10.5, wz);
        pillar.receiveShadow = true;
        arenaGroup.add(pillar);

        this.registerStaticCollider({
          id: `arena_${cfg.id}_wall_${i}`,
          x: cfg.arenaX + wx,
          y: cfg.arenaY,
          z: cfg.arenaZ + wz,
          radius: 3.1,
          height: 22,
        });
      }

      // Inner ruined columns for ranged cover & dramatic torch shadows
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 + 0.45;
        const px = Math.cos(ang) * 18;
        const pz = Math.sin(ang) * 18;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 14, 10), caveStoneMat);
        col.position.set(px, 7, pz);
        col.castShadow = true;
        col.receiveShadow = true;
        arenaGroup.add(col);
        this.registerStaticCollider({
          id: `arena_${cfg.id}_pillar_${k}`,
          x: cfg.arenaX + px,
          y: cfg.arenaY,
          z: cfg.arenaZ + pz,
          radius: 1.45,
          height: 14,
        });
      }

      // South Exit Rune Portal back to Overworld (emissive crystal beacon, zero dynamic PointLight!)
      const exitX = cfg.arenaX;
      const exitZ = cfg.arenaZ + 29;
      const exitRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.4, 0.16, 10, 28),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
      );
      exitRing.position.set(0, 2.6, 29);
      arenaGroup.add(exitRing);

      const altarCrystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.95, 0),
        new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.78 })
      );
      altarCrystal.position.set(0, 3.6, -10);
      arenaGroup.add(altarCrystal);

      this.addSceneObj(arenaGroup);
      this.registerBossCavePortal({
        cfg,
        x: cfg.overworldX,
        y: gy,
        z: cfg.overworldZ,
        exitX,
        exitY: cfg.arenaY,
        exitZ,
        entranceGroup: entGroup,
        arenaGroup,
        portalRing,
        exitRing,
      });
    });
  }

  private buildShrines(outerOnly = false, region?: OuterRegionId) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, metalness: 0.1 });

    const pedPts = [
      new THREE.Vector2(2.2, 0),
      new THREE.Vector2(1.9, 0.55),
      new THREE.Vector2(0.85, 0.8),
      new THREE.Vector2(0.72, 2.8),
      new THREE.Vector2(1.15, 3.2),
      new THREE.Vector2(0.01, 3.3),
    ];
    const pedGeo = new THREE.LatheGeometry(pedPts, 14);
    const crystalGeo = new THREE.OctahedronGeometry(0.85, 0);
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(1.2, 1.4, 2.1, 1.9);
    wingShape.lineTo(1.4, 0.5);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelSize: 0.03,
      bevelThickness: 0.03,
    });
    const beamGeo = new THREE.CylinderGeometry(0.65, 1.38, 150, 14, 1, true);
    const ringGeo = new THREE.TorusGeometry(1.75, 0.09, 6, 22);
    const skyHaloGeo = new THREE.TorusGeometry(2.8, 0.16, 6, 22);

    const list = SHRINE_CONFIGS.filter((cfg) => {
      const isStarter = cfg.islandId === 'emerald_ruins';
      return outerOnly ? !isStarter && this.belongsToOuterRegion(cfg.x, cfg.z, region) : isStarter;
    });

    list.forEach((cfg) => {
      const gy = Math.max(0.8, this.getGroundHeight(cfg.x, cfg.z));
      const shrineGroup = new THREE.Group();
      shrineGroup.position.set(cfg.x, gy, cfg.z);

      const ped = new THREE.Mesh(pedGeo, stoneMat);
      ped.castShadow = true;
      ped.receiveShadow = true;
      shrineGroup.add(ped);

      const crystalMesh = new THREE.Mesh(crystalGeo, this.shrineCrystalLockedMat);
      crystalMesh.scale.set(0.78, 1.62, 0.78);
      crystalMesh.position.y = 4.4;
      shrineGroup.add(crystalMesh);

      [-1, 1].forEach((side) => {
        const wing = new THREE.Mesh(wingGeo, stoneMat);
        wing.position.set(side * 0.35, 3.7, 0);
        wing.scale.x = side;
        shrineGroup.add(wing);
      });

      const beamMesh = new THREE.Mesh(beamGeo, this.shrineBeamLockedMat);
      beamMesh.position.y = 76;
      shrineGroup.add(beamMesh);

      const skyHalo = new THREE.Mesh(skyHaloGeo, this.shrineRingLockedMat);
      skyHalo.rotation.x = Math.PI / 2;
      skyHalo.position.y = 14.5;
      shrineGroup.add(skyHalo);

      const ringMesh = new THREE.Mesh(ringGeo, this.shrineRingLockedMat);
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.position.y = 1.2;
      shrineGroup.add(ringMesh);

      this.addSceneObj(shrineGroup);
      this.registerStaticCollider({
        id: `shrine_col_${cfg.id}`,
        x: cfg.x,
        y: gy - 1.0,
        z: cfg.z,
        radius: 2.3,
        height: 6.2,
      });
      this.registerShrine({
        id: cfg.id,
        name: cfg.name,
        islandId: cfg.islandId,
        x: cfg.x,
        y: gy,
        z: cfg.z,
        discovered: false,
        group: shrineGroup,
        beamMesh,
        ringMesh,
        crystalMesh,
      });
    });
  }

  public setShrineDiscovered(id: string, discovered: boolean) {
    const s = this.shrines.find((x) => x.id === id);
    if (!s) return;
    s.discovered = discovered;
    s.crystalMesh.material = discovered ? this.shrineCrystalOpenMat : this.shrineCrystalLockedMat;
    s.beamMesh.material = discovered ? this.shrineBeamOpenMat : this.shrineBeamLockedMat;
    s.ringMesh.material = discovered ? this.shrineRingOpenMat : this.shrineRingLockedMat;
  }

  private buildStrangerJails(outerOnly = false, region?: OuterRegionId) {
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.7 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
    const bannerMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 });
    const lockedBeaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const slabGeo = new THREE.BoxGeometry(3.8, 0.32, 3.8);
    const roofGeo = new THREE.BoxGeometry(3.8, 0.24, 3.8);
    const cornerGeo = new THREE.BoxGeometry(0.24, 3.6, 0.24);
    const barGeo = new THREE.CylinderGeometry(0.06, 0.06, 3.4, 6);

    const camps = STRANGER_CAMPS.filter((camp) => {
      const isStarter = Math.abs(camp.x) < 320 && Math.abs(camp.z) < 320;
      return outerOnly ? !isStarter && this.belongsToOuterRegion(camp.x, camp.z, region) : isStarter;
    });

    for (const camp of camps) {
      const gy = Math.max(1.5, this.getGroundHeight(camp.x, camp.z));
      const group = new THREE.Group();
      group.position.set(camp.x, gy, camp.z);

      const floor = new THREE.Mesh(slabGeo, ironMat);
      floor.position.y = 0.16;
      floor.receiveShadow = true;
      group.add(floor);

      const topRoof = new THREE.Mesh(roofGeo, ironMat);
      topRoof.position.y = 3.82;
      topRoof.castShadow = true;
      group.add(topRoof);

      const corners: [number, number][] = [
        [-1.72, -1.72],
        [1.72, -1.72],
        [-1.72, 1.72],
        [1.72, 1.72],
      ];
      corners.forEach(([cx, cz]) => {
        const pillar = new THREE.Mesh(cornerGeo, ironMat);
        pillar.position.set(cx, 2.0, cz);
        pillar.castShadow = true;
        group.add(pillar);
      });

      const barsGroup = new THREE.Group();
      for (let i = -3; i <= 3; i++) {
        const offset = i * 0.48;
        if (i !== 0) {
          const bFront = new THREE.Mesh(barGeo, ironMat);
          bFront.position.set(offset, 2.0, 1.72);
          barsGroup.add(bFront);
        } else {
          const bFrontMid = new THREE.Mesh(barGeo, ironMat);
          bFrontMid.position.set(0, 2.0, 1.72);
          barsGroup.add(bFrontMid);
        }
        const bBack = new THREE.Mesh(barGeo, ironMat);
        bBack.position.set(offset, 2.0, -1.72);
        const bLeft = new THREE.Mesh(barGeo, ironMat);
        bLeft.position.set(-1.72, 2.0, offset);
        const bRight = new THREE.Mesh(barGeo, ironMat);
        bRight.position.set(1.72, 2.0, offset);
        barsGroup.add(bBack, bLeft, bRight);
      }
      group.add(barsGroup);

      // Syndicate watch banner + full fortified Poacher Compound (palisade walls, watchtower, tent, supply crates)
      const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 5.2, 6), postMat);
      flagPole.position.set(-2.9, 2.6, -1.6);
      const flagCloth = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.08), bannerMat);
      flagCloth.position.set(-2.2, 4.6, -1.6);
      group.add(flagPole, flagCloth);

      // Palisade compound perimeter with front gate opening along +Z
      const palisadeWallGeo = new THREE.BoxGeometry(16.6, 2.9, 0.55);
      const backPalisade = new THREE.Mesh(palisadeWallGeo, postMat);
      backPalisade.position.set(0, 1.45, -8.3);
      const leftPalisade = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.9, 16.6), postMat);
      leftPalisade.position.set(-8.3, 1.45, 0);
      const rightPalisade = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.9, 16.6), postMat);
      rightPalisade.position.set(8.3, 1.45, 0);
      const frontLeftPalisade = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.9, 0.55), postMat);
      frontLeftPalisade.position.set(-5.5, 1.45, 8.3);
      const frontRightPalisade = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.9, 0.55), postMat);
      frontRightPalisade.position.set(5.5, 1.45, 8.3);
      const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.45, 0.55), postMat);
      gateBeam.position.set(0, 3.85, 8.3);
      [-2.75, 2.75].forEach((gx) => {
        const gPost = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.1, 8), postMat);
        gPost.position.set(gx, 2.05, 8.3);
        const torch = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 8, 6),
          new THREE.MeshBasicMaterial({ color: 0xf97316 })
        );
        torch.position.set(gx, 4.2, 8.3);
        group.add(gPost, torch);
      });
      group.add(backPalisade, leftPalisade, rightPalisade, frontLeftPalisade, frontRightPalisade, gateBeam);

      // Guard Watchtower in northwest corner
      const towerDeck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 3.2), postMat);
      towerDeck.position.set(-5.8, 3.9, -5.8);
      const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.8, 4), bannerMat);
      towerRoof.rotation.y = Math.PI / 4;
      towerRoof.position.set(-5.8, 6.4, -5.8);
      group.add(towerDeck, towerRoof);
      [-1.3, 1.3].forEach((tx) => {
        [-1.3, 1.3].forEach((tz) => {
          const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 5.6, 6), postMat);
          tLeg.position.set(-5.8 + tx, 2.8, -5.8 + tz);
          group.add(tLeg);
        });
      });

      // Syndicate Barracks Tent & Stacked Supply Crates
      const tentMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.85 });
      const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.9, 4), tentMat);
      tent.rotation.y = Math.PI / 4;
      tent.position.set(5.4, 1.45, -5.2);
      group.add(tent);
      const crateGeo = new THREE.BoxGeometry(1.1, 1.0, 1.1);
      [
        [-5.2, 0.5, 4.8],
        [-4.1, 0.5, 5.1],
        [-4.7, 1.45, 4.95],
        [5.2, 0.5, 4.4],
      ].forEach(([cx, cy, cz]) => {
        const crate = new THREE.Mesh(crateGeo, postMat);
        crate.position.set(cx, cy, cz);
        group.add(crate);
      });

      const beaconMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), lockedBeaconMat.clone());
      beaconMesh.position.set(0, 4.75, 0);
      group.add(beaconMesh);

      // Captive super-powered Pokemon waiting inside the locked steel cage
      const captiveRig = createPalVisualRig(camp.rewardSpeciesId, false, 2);
      captiveRig.root.scale.setScalar(1.05);
      captiveRig.root.position.set(0, 0.34, 0);
      group.add(captiveRig.root);

      this.addSceneObj(group);
      this.registerStaticCollider({
        id: `jail_col_${camp.id}`,
        x: camp.x,
        y: gy,
        z: camp.z,
        radius: 2.25,
        height: 4.0,
      });

      this.registerStrangerJail({
        campId: camp.id,
        name: camp.name,
        x: camp.x,
        y: gy,
        z: camp.z,
        rewardSpeciesId: camp.rewardSpeciesId,
        rewardLevel: camp.rewardLevel,
        opened: false,
        group,
        barsGroup,
        beaconMesh,
        captiveRig,
      });
    }
  }

  public setJailOpened(campId: string, opened: boolean) {
    const jail = this.strangerJails.find((j) => j.campId === campId);
    if (!jail) return;
    jail.opened = opened;
    jail.barsGroup.visible = !opened;
    jail.captiveRig.root.visible = !opened;
    (jail.beaconMesh.material as THREE.MeshBasicMaterial).color.setHex(opened ? 0x10b981 : 0xef4444);
  }

  private buildWorldChests(outerOnly = false, region?: OuterRegionId) {
    const des = getCoreIslandCoords('sunspire_desert', 8200, -2200);
    const cin = getCoreIslandCoords('cinderpeak', -7600, 6200);
    const fro = getCoreIslandCoords('frostcrown', 600, -7800);
    const allChestCoords: { id: string; x: number; z: number }[] = [
      { id: 'chest_ruins', x: 8, z: -12 },
      { id: 'chest_pond', x: -56, z: 42 },
      { id: 'chest_cove', x: -128, z: 22 },
      { id: 'chest_east_camp', x: 75, z: 28 },
      { id: 'chest_emerald_north', x: 95, z: -680 },
      { id: 'chest_emerald_west', x: -490, z: 180 },
      { id: 'chest_emerald_vault', x: -35, z: -1150 },
      { id: 'chest_sunspire_pyramid', x: des.x - 65, z: des.z + 55 },
      { id: 'chest_sunspire_oasis', x: DESERT_OASIS_X - 35, z: DESERT_OASIS_Z + 25 },
      { id: 'chest_cinder_pass', x: cin.x + 85, z: cin.z + 65 },
      { id: 'chest_frost_tree', x: fro.x + 58, z: fro.z - 360 },
      { id: 'chest_frost_lake', x: FROST_LAKE_X - 75, z: FROST_LAKE_Z + 45 },
    ];
    const chestCoords = allChestCoords.filter((c) => {
      const isStarter = Math.abs(c.x) < 320 && Math.abs(c.z) < 320;
      return outerOnly ? !isStarter && this.belongsToOuterRegion(c.x, c.z, region) : isStarter;
    });

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.42,
      roughness: 0.25,
      metalness: 0.55,
    });

    for (const c of chestCoords) {
      const gy = Math.max(0.8, this.getGroundHeight(c.x, c.z));
      const g = new THREE.Group();
      g.position.set(c.x, gy, c.z);
      g.scale.setScalar(1.45);

      const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.55, 0.8), bodyMat);
      base.position.y = 0.28;
      base.castShadow = true;
      g.add(base);

      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 0.82), trimMat);
      lid.position.set(0, 0.68, 0);
      lid.castShadow = true;
      g.add(lid);

      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.88 })
      );
      beacon.position.y = 1.52;
      g.add(beacon);

      this.addSceneObj(g);
      this.registerWorldChest({
        id: c.id,
        x: c.x,
        y: gy,
        z: c.z,
        opened: false,
        lidMesh: lid,
        beaconMesh: beacon,
      });
    }
  }

  public setChestOpened(id: string, opened: boolean) {
    const ch = this.worldChests.find((x) => x.id === id);
    if (!ch) return;
    ch.opened = opened;
    ch.lidMesh.rotation.x = opened ? -0.95 : 0;
    ch.lidMesh.position.y = opened ? 0.82 : 0.68;
    ch.lidMesh.position.z = opened ? -0.25 : 0;
    ch.beaconMesh.visible = !opened;
  }

  private buildWildEggs(outerOnly = false, region?: OuterRegionId) {
    const des = getCoreIslandCoords('sunspire_desert', 8200, -2200);
    const cin = getCoreIslandCoords('cinderpeak', -7600, 6200);
    const fro = getCoreIslandCoords('frostcrown', 600, -7800);
    const allEggSpawns: { id: string; kind: EggKind; x: number; z: number }[] = [
      { id: 'egg_starter_common', kind: 'common', x: 18, z: 26 },
      { id: 'egg_meadow_common_w', kind: 'common', x: -28, z: 12 },
      { id: 'egg_meadow_ridge', kind: 'wind', x: -24, z: 32 },
      { id: 'egg_ruins_east', kind: 'rocky', x: 34, z: -14 },
      { id: 'egg_emerald_sakura', kind: 'wind', x: -410, z: -535 },
      { id: 'egg_emerald_west', kind: 'common', x: -450, z: 255 },
      { id: 'egg_emerald_highland', kind: 'rocky', x: 120, z: -780 },
      { id: 'egg_sunspire_dune', kind: 'rocky', x: des.x + 85, z: des.z - 55 },
      { id: 'egg_sunspire_oasis', kind: 'flame', x: DESERT_OASIS_X + 28, z: DESERT_OASIS_Z - 18 },
      { id: 'egg_cinder_base', kind: 'flame', x: cin.x + 75, z: cin.z + 95 },
      { id: 'egg_frost_valley', kind: 'rocky', x: fro.x - 85, z: fro.z + 55 },
      { id: 'egg_giant_tree_sky', kind: 'wind', x: fro.x - 45, z: fro.z - 395 },
      { id: 'egg_giant_tree_flame', kind: 'flame', x: fro.x + 38, z: fro.z - 395 },
    ];
    const eggSpawns = allEggSpawns.filter((s) => {
      const isStarter = Math.abs(s.x) < 320 && Math.abs(s.z) < 320;
      return outerOnly ? !isStarter && this.belongsToOuterRegion(s.x, s.z, region) : isStarter;
    });

    const nestMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.94 });
    const twigMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.92 });
    const eggGeo = new THREE.SphereGeometry(0.42, 14, 12);
    eggGeo.scale(0.84, 1.24, 0.84);
    const twigGeo = new THREE.CylinderGeometry(0.05, 0.06, 1.35, 5);

    for (const s of eggSpawns) {
      const gy = Math.max(0.8, this.getGroundHeight(s.x, s.z));
      const spec = EGG_SPECS[s.kind];
      const g = new THREE.Group();
      g.position.set(s.x, gy, s.z);
      g.scale.setScalar(1.45);

      const mossBase = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.86, 0.16, 12), mossMat);
      mossBase.position.y = 0.08;
      g.add(mossBase);

      const nest = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.18, 8, 18), nestMat);
      nest.rotation.x = Math.PI / 2;
      nest.position.y = 0.22;
      g.add(nest);

      for (let tw = 0; tw < 6; tw++) {
        const twig = new THREE.Mesh(twigGeo, twigMat);
        const ang = (tw / 6) * Math.PI * 2;
        twig.position.set(Math.cos(ang) * 0.48, 0.24, Math.sin(ang) * 0.48);
        twig.rotation.set(Math.PI * 0.46, ang, 0.25);
        g.add(twig);
      }

      const eggMat = new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 0.42,
        roughness: 0.28,
      });
      const eggMesh = new THREE.Mesh(eggGeo, eggMat);
      eggMesh.position.y = 0.62;
      eggMesh.castShadow = true;
      g.add(eggMesh);

      this.addSceneObj(g);
      this.registerWorldEgg({
        id: s.id,
        kind: s.kind,
        x: s.x,
        y: gy,
        z: s.z,
        collected: false,
        group: g,
        eggMesh,
      });
    }
  }

  public setEggCollected(id: string, collected: boolean) {
    const eg = this.worldEggs.find((x) => x.id === id);
    if (!eg) return;
    eg.collected = collected;
    eg.group.visible = !collected;
  }

  private buildSwimmingFish() {
    const habitats = [
      { cx: -38, cz: 46, r: 9.5, count: 10 },
      { cx: -66, cz: 118, r: 16, count: 10 },
      { cx: -124, cz: 26, r: 16, count: 8 },
      { cx: 145, cz: 195, r: 14, count: 10 },
    ];
    const fishPalette = [0xfb923c, 0x38bdf8, 0xfacc15, 0xf472b6, 0x22d3ee];

    for (const h of habitats) {
      for (let i = 0; i < h.count; i++) {
        this.fishAgents.push({
          cx: h.cx,
          cz: h.cz,
          radius: 3.5 + (i / h.count) * h.r,
          speed: 0.55 + (i % 4) * 0.2,
          phase: (i / h.count) * Math.PI * 2,
          depth: -0.45 - (i % 3) * 0.35,
          color: new THREE.Color(fishPalette[(i + Math.abs(h.cx)) % fishPalette.length]),
        });
      }
    }

    const bodyGeo = new THREE.ConeGeometry(0.18, 0.72, 6);
    bodyGeo.rotateX(Math.PI / 2);
    const fishMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
    const inst = new THREE.InstancedMesh(bodyGeo, fishMat, this.fishAgents.length);
    this.fishAgents.forEach((f, idx) => {
      inst.setColorAt(idx, f.color);
    });
    inst.frustumCulled = false;
    this.fishMesh = inst;
    this.group.add(inst);
  }

  private buildFoliageAndRocks(outerOnly = false, region?: OuterRegionId) {
    // Low ankle-high meadow grass tufts & wildflowers excluded from spawn cove, colonnade ruins, trails, and steep slopes.
    const grassPositions: THREE.Matrix4[] = [];
    const grassColors: THREE.Color[] = [];
    const flowerPositions: THREE.Matrix4[] = [];
    const flowerColors: THREE.Color[] = [];

    const dummy = new THREE.Object3D();
    const tmpCol = new THREE.Color();

    for (const isl of ISLANDS) {
      const isStarter = isl.id === 'emerald_ruins';
      if (outerOnly ? isStarter || !this.belongsToOuterRegion(isl.centerX, isl.centerZ, region) : !isStarter) continue;
      if (isl.biomeKind === 'cinder' || isl.biomeKind === 'desert') continue;
      const isCore = isl.row === 0;
      const seedCount = isStarter ? 560 : isCore ? 170 : 50;
      const flowerPalette = [0xfef08a, 0xfda4af, 0xffffff, 0xf472b6, 0x93c5fd];

      const pushTuft = (tx: number, tz: number, ang: number, densityFactor: number, seedIdx: number) => {
        if (isStarter) {
          // Keep spawn clearing, colonnade/bridge ruins, plaza, and pond crystal clear of grass
          if (Math.hypot(tx + 8, tz - 52) < 15.5) return;
          if (Math.abs(tx) < 17 && tz > -8 && tz < 54) return;
          if (Math.hypot(tx - 8, tz - 4) < 17.5) return;
          if (Math.hypot(tx - 14, tz - 12) < 7.5) return;
          if (Math.hypot(tx + 38, tz - 46) < 15.5) return;
        }
        if (Math.hypot(tx - WATERFALL_RANCH_X, tz - WATERFALL_RANCH_Z) < 62) return;
        if (Math.hypot(tx - SLANTED_SPIRE_X, tz - SLANTED_SPIRE_Z) < 76) return;
        if (Math.hypot(tx - GOLD_MOUNTAIN_X, tz - GOLD_MOUNTAIN_Z) < 114) return;
        const trailVal = getTrailMask(tx, tz);
        if (trailVal > 0.1) return;
        if (this.caveRoofVolumes.some((cv) => Math.hypot(tx - cv.x, tz - cv.z) < cv.radius + 2.5)) return;
        const ty = this.getGroundHeight(tx, tz);
        if (ty < 1.85 || ty > 28) return;
        const hx = this.getGroundHeight(tx + 1.5, tz);
        const hz = this.getGroundHeight(tx, tz + 1.5);
        if (Math.hypot(hx - ty, hz - ty) > 0.65) return;

        const s = (0.64 + hash2D(tx * 0.7, tz * 0.7) * 0.44) * (0.9 + densityFactor * 0.22);
        dummy.position.set(tx, ty, tz);
        dummy.rotation.set(0, ang, 0);
        dummy.scale.set(s * 1.08, s * (0.86 + hash2D(tz, tx) * 0.34), s * 1.08);
        dummy.updateMatrix();
        grassPositions.push(dummy.matrix.clone());

        if (isl.biomeKind === 'frost') {
          tmpCol.setHex(0x88b8ac).lerp(new THREE.Color(0xc5e3f2), hash2D(tx + 7, tz));
        } else if (isl.biomeKind === 'twilight') {
          tmpCol.setHex(0x7c4ea8).lerp(new THREE.Color(0x4c4d8a), hash2D(tx + 5, tz));
        } else {
          const tintNoise = hash2D(tx * 0.45 + 3, tz * 0.45);
          tmpCol.setHex(0x76b336).lerp(new THREE.Color(0x275f26), tintNoise);
        }
        grassColors.push(tmpCol.clone());

        if (seedIdx % 11 === 0 && isl.biomeKind !== 'frost') {
          dummy.position.set(tx + 0.14, ty + 0.22, tz - 0.12);
          dummy.scale.setScalar(0.16 + (seedIdx % 3) * 0.045);
          dummy.updateMatrix();
          flowerPositions.push(dummy.matrix.clone());
          flowerColors.push(new THREE.Color(flowerPalette[seedIdx % flowerPalette.length]));
        }
      };

      for (let g = 0; g < seedCount; g++) {
        const ang = hash2D(g * 1.91, isl.centerX + 5) * Math.PI * 2;
        const rad = (0.05 + Math.sqrt(hash2D(isl.centerZ + 9, g * 3.17)) * 0.91) * isl.radius;
        const x = isl.centerX + Math.cos(ang) * rad;
        const z = isl.centerZ + Math.sin(ang) * rad;

        // Low-frequency meadow patchiness: open clearings, sparse fringes, and thick lush grass clusters
        const patchDensity = fbm2D(x * 0.028 + 4.1, z * 0.028 - 2.7);
        if (patchDensity < 0.36 && g % 4 !== 0) continue;

        const clumpSize = isStarter
          ? patchDensity > 0.56
            ? 6
            : patchDensity > 0.44
            ? 3
            : 1
          : patchDensity > 0.52
          ? 3
          : 1;

        for (let k = 0; k < clumpSize; k++) {
          const jAng = hash2D(g * 7.1 + k * 2.9, isl.centerX + k) * Math.PI * 2;
          const jRad = k === 0 ? 0 : 0.48 + hash2D(k * 5.3, g * 2.1) * 1.35;
          pushTuft(
            x + Math.cos(jAng) * jRad,
            z + Math.sin(jAng) * jRad,
            ang + k * 0.85,
            patchDensity,
            g * 7 + k
          );
        }
      }

      // Lush grass borders along both shoulders of dirt trails on Emerald Island
      if (isStarter) {
        for (let sIdx = 2; sIdx < WORLD_TRAIL_SEGMENTS.length - 1; sIdx++) {
          const [ax, az, bx, bz] = WORLD_TRAIL_SEGMENTS[sIdx];
          const segLen = Math.hypot(bx - ax, bz - az);
          const nx = -(bz - az) / Math.max(1, segLen);
          const nz = (bx - ax) / Math.max(1, segLen);
          const steps = Math.max(3, Math.floor(segLen / 4.2));
          for (let st = 0; st <= steps; st++) {
            const t = st / steps;
            const px = THREE.MathUtils.lerp(ax, bx, t);
            const pz = THREE.MathUtils.lerp(az, bz, t);
            const vergeDensity = fbm2D(px * 0.05 + 11.2, pz * 0.05 - 6.4);
            if (vergeDensity < 0.34) continue;
            for (const side of [-1, 1]) {
              const offset = 4.9 + hash2D(px + side * 3, pz) * 2.4;
              const tuftsHere = vergeDensity > 0.52 ? 3 : 2;
              for (let c = 0; c < tuftsHere; c++) {
                const jx = (hash2D(st * 3.1 + c, side * 9) - 0.5) * 1.4;
                const jz = (hash2D(side * 5, st * 4.7 + c) - 0.5) * 1.4;
                pushTuft(
                  px + nx * side * offset + jx,
                  pz + nz * side * offset + jz,
                  (st + c) * 0.9,
                  vergeDensity,
                  sIdx * 31 + st * 5 + c
                );
              }
            }
          }
        }
      }
    }

    if (grassPositions.length > 0) {
      const p1 = new THREE.PlaneGeometry(0.68, 0.42, 1, 2);
      p1.translate(0, 0.21, 0);
      const p2 = p1.clone();
      p2.rotateY(Math.PI / 3);
      const p3 = p1.clone();
      p3.rotateY((Math.PI * 2) / 3);

      const parts = [p1, p2, p3];
      const posArr: number[] = [];
      const normArr: number[] = [];
      const uvArr: number[] = [];
      const idxArr: number[] = [];
      let vOffset = 0;
      for (const g of parts) {
        const gp = g.attributes.position as THREE.BufferAttribute;
        const gn = g.attributes.normal as THREE.BufferAttribute;
        const gu = g.attributes.uv as THREE.BufferAttribute;
        for (let k = 0; k < gp.count; k++) {
          posArr.push(gp.getX(k), gp.getY(k), gp.getZ(k));
          normArr.push(gn.getX(k), gn.getY(k), gn.getZ(k));
          uvArr.push(gu.getX(k), gu.getY(k));
        }
        const gi = g.index!;
        for (let k = 0; k < gi.count; k++) {
          idxArr.push(gi.getX(k) + vOffset);
        }
        vOffset += gp.count;
      }
      const tuftGeo = new THREE.BufferGeometry();
      tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
      tuftGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
      tuftGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
      tuftGeo.setIndex(idxArr);

      const grassMat = new THREE.MeshStandardMaterial({
        map: getGrassBladeTexture(),
        alphaTest: 0.35,
        side: THREE.DoubleSide,
        roughness: 0.82,
      });
      grassMat.onBeforeCompile = (shader) => {
        shader.uniforms.uGrassTime = this.grassUniforms.uTime;
        shader.vertexShader =
          'uniform float uGrassTime;\nvarying float vGrassTip;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            #ifdef USE_INSTANCING
              float instX = instanceMatrix[3][0];
              float instZ = instanceMatrix[3][2];
            #else
              float instX = 0.0;
              float instZ = 0.0;
            #endif
            float swayMask = clamp(position.y / 0.42, 0.0, 1.0);
            vGrassTip = swayMask;
            float rollingWave = sin(uGrassTime * 1.45 + instX * 0.09 + instZ * 0.07) * 0.11;
            float microFlutter = sin(uGrassTime * 3.1 + instX * 0.34 - instZ * 0.28) * 0.07;
            float gust = rollingWave + microFlutter;
            transformed.x += gust * swayMask * swayMask;
            transformed.z += cos(uGrassTime * 1.85 + instZ * 0.21) * 0.08 * swayMask * swayMask;
            `
          );
        shader.fragmentShader =
          'varying float vGrassTip;\n' +
          shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>
            diffuseColor.rgb *= mix(0.72, 1.16, vGrassTip);
            `
          );
      };

      const grassInst = new THREE.InstancedMesh(tuftGeo, grassMat, grassPositions.length);
      grassPositions.forEach((m, i) => {
        grassInst.setMatrixAt(i, m);
        grassInst.setColorAt(i, grassColors[i]);
      });
      grassInst.castShadow = false;
      grassInst.receiveShadow = true;
      grassInst.computeBoundingSphere();
      this.addSceneObj(grassInst);
    }

    if (flowerPositions.length > 0) {
      const flGeo = new THREE.DodecahedronGeometry(0.65, 0);
      const flMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
      const flInst = new THREE.InstancedMesh(flGeo, flMat, flowerPositions.length);
      flowerPositions.forEach((m, i) => {
        flInst.setMatrixAt(i, m);
        flInst.setColorAt(i, flowerColors[i]);
      });
      flInst.castShadow = false;
      flInst.computeBoundingSphere();
      this.addSceneObj(flInst);
    }

    if (!outerOnly) {
      const lilyMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72 });
      const lilyGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.06, 12, 1, false, 0.2, Math.PI * 1.82);
      for (let lp = 0; lp < 8; lp++) {
        const ang = (lp / 8) * Math.PI * 2;
        const rad = 4.5 + (lp % 3) * 3.2;
        const pad = new THREE.Mesh(lilyGeo, lilyMat);
        pad.position.set(-38 + Math.cos(ang) * rad, 0.06, 46 + Math.sin(ang) * rad);
        pad.rotation.y = lp * 1.1;
        this.group.add(pad);
      }
    }
  }

  private buildHarvestNodes(outerOnly = false, region?: OuterRegionId) {
    // Shared Geometries & Materials with bump relief & multi-part organic silhouettes
    const barkMat = new THREE.MeshStandardMaterial({
      map: getBarkTexture(),
      bumpMap: getBarkBumpTexture(),
      bumpScale: 0.28,
      roughness: 0.94,
    });
    const oakLeafMatMain = new THREE.MeshStandardMaterial({ color: 0x2e6f2c, roughness: 0.87 });
    const oakLeafMatSun = new THREE.MeshStandardMaterial({ color: 0x4c8c33, roughness: 0.84 });
    const oakLeafMatDeep = new THREE.MeshStandardMaterial({ color: 0x214d22, roughness: 0.9 });
    const pineLeafMat = new THREE.MeshStandardMaterial({ color: 0x1e4729, roughness: 0.9 });
    const frostLeafMat = new THREE.MeshStandardMaterial({ color: 0xe6f1f7, roughness: 0.8 });
    const snowBaseMat = new THREE.MeshStandardMaterial({ color: 0x214b3c, roughness: 0.89 });
    const snowMidMat = new THREE.MeshStandardMaterial({ color: 0x7aa6a4, roughness: 0.85 });
    const appleLeafMat = new THREE.MeshStandardMaterial({ color: 0x2e662b, roughness: 0.86 });
    const appleFruitMat = new THREE.MeshStandardMaterial({
      color: 0xef233c,
      emissive: 0x4a050b,
      emissiveIntensity: 0.38,
      roughness: 0.32,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.36,
      color: 0x181b24,
      roughness: 0.9,
      metalness: 0.06,
    });
    const oreRockMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.42,
      color: 0x202634,
      roughness: 0.78,
      metalness: 0.24,
    });
    const aetherMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.35,
    });
    const berryBushMat = new THREE.MeshStandardMaterial({ color: 0x245926, roughness: 0.88 });
    const berryDotMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0x4c0519,
      emissiveIntensity: 0.35,
      roughness: 0.34,
    });
    const mushroomStemMat = new THREE.MeshStandardMaterial({ color: 0xf4ead2, roughness: 0.82 });
    const mushroomCapMat = new THREE.MeshStandardMaterial({ color: 0xc96528, roughness: 0.65 });

    const fallGoldMat = new THREE.MeshStandardMaterial({ color: 0xe2b434, roughness: 0.84 });
    const fallAmberMat = new THREE.MeshStandardMaterial({ color: 0xd46a20, roughness: 0.87 });
    const oliveSunMat = new THREE.MeshStandardMaterial({ color: 0x738c2a, roughness: 0.86 });
    const pineDeepMat = new THREE.MeshStandardMaterial({ color: 0x194225, roughness: 0.9 });
    const pineMidMat = new THREE.MeshStandardMaterial({ color: 0x296832, roughness: 0.86 });
    void pineLeafMat;
    const pineTier0Geo = new THREE.ConeGeometry(2.85, 2.75, 8);
    const rootFlareGeo = new THREE.CylinderGeometry(0.45, 0.78, 0.85, 7);
    const trunkGeo = new THREE.CylinderGeometry(0.26, 0.52, 5.4, 8);
    const oakCrownMainGeo = new THREE.IcosahedronGeometry(1.85, 1);
    const oakCrownSideGeo = new THREE.IcosahedronGeometry(1.42, 1);
    const pineTier1Geo = new THREE.ConeGeometry(2.35, 2.75, 8);
    const pineTier2Geo = new THREE.ConeGeometry(1.75, 2.45, 8);
    const pineTier3Geo = new THREE.ConeGeometry(1.15, 1.95, 7);
    const logGeo = new THREE.CylinderGeometry(0.36, 0.42, 2.5, 8);
    const appleGeo = new THREE.SphereGeometry(0.32, 9, 7);
    const rockGeo = new THREE.DodecahedronGeometry(1.16, 1);
    const rockSubGeo = new THREE.DodecahedronGeometry(0.68, 0);
    const shardGeo = new THREE.OctahedronGeometry(0.65, 0);
    const bushGeo = new THREE.DodecahedronGeometry(0.84, 1);
    const berryDotGeo = new THREE.SphereGeometry(0.19, 8, 6);
    const mushStemGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.45, 6);
    const mushCapGeo = new THREE.SphereGeometry(0.35, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);

    let nodeIdx = 0;
    const spawnNode = (
      kind: 'wood' | 'stone' | 'aetherShard' | 'berries' | 'apples' | 'mushrooms',
      x: number,
      z: number,
      idxSeed: number,
      biomeKind: string = 'emerald'
    ) => {
      const y = this.getGroundHeight(x, z);
      if (y < 1.3) return;
      if (SHRINE_CONFIGS.some((s) => Math.hypot(x - s.x, z - s.z) < 54.0)) return;
      if (STRANGER_CAMPS.some((c) => Math.hypot(x - c.x, z - c.z) < 18.0)) return;
      if (BOSS_CAVES.some((bc) => Math.hypot(x - bc.overworldX, z - bc.overworldZ) < 18.0)) return;
      if (this.caveRoofVolumes.some((cv) => Math.hypot(x - cv.x, z - cv.z) < cv.radius + 3.5)) return;
      if (Math.hypot(x + 120, z + 140) < 72) return;
      if (Math.hypot(x + 680, z - 240) < 60) return;
      if (Math.hypot(x + 52, z + 74) < 52) return;
      if (Math.hypot(x - 245, z + 245) < 40) return;
      if (Math.hypot(x - OASIS_SANCTUARY_X, z - OASIS_SANCTUARY_Z) < 175) return;
      if (Math.hypot(x - WATERFALL_RANCH_X, z - WATERFALL_RANCH_Z) < 92) return;
      if (Math.hypot(x - SLANTED_SPIRE_X, z - SLANTED_SPIRE_Z) < 98) return;
      if (REDROCK_MESAS.some((rm) => Math.hypot((x - rm.x) / rm.scale, (z - rm.z) / rm.scale) < 105)) return;
      if (z > OASIS_SANCTUARY_Z - 10 && z < -115) {
        const tCorridor = THREE.MathUtils.clamp((z - OASIS_SANCTUARY_Z) / (-140 - OASIS_SANCTUARY_Z), 0, 1);
        const roadCenterX = THREE.MathUtils.lerp(OASIS_SANCTUARY_X, -120, tCorridor);
        if (Math.abs(x - roadCenterX) < 58) return;
      }
      if (Math.abs(x) < 19.5 && z > -10 && z < 60) return;
      if (Math.hypot(x + 8, z - 52) < 15.5) return;
      if (Math.hypot(x + 34, z + 98) < 13 || Math.hypot(x - 46, z + 107) < 13) return;

      const g = new THREE.Group();
      g.position.set(x, y, z);
      const visual = new THREE.Group();
      const yawSeed = hash2D(x * 1.3, z * 1.7) * Math.PI * 2;
      const isTree = kind === 'wood' || kind === 'apples';
      const isForage = kind === 'berries' || kind === 'mushrooms';
      const scaleVar = isTree
        ? 0.64 + hash2D(z * 0.8, x * 1.1) * 0.34
        : isForage
        ? 1.35 + hash2D(z * 0.8, x * 1.1) * 0.3
        : 1.0 + hash2D(z * 0.8, x * 1.1) * 0.3;
      visual.rotation.y = yawSeed;
      visual.scale.setScalar(scaleVar);
      g.add(visual);

      const addPart = (geo: THREE.BufferGeometry, mat: THREE.Material, cast = false) => {
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = cast;
        m.receiveShadow = true;
        visual.add(m);
        return m;
      };

      let name = 'Jungle Conifer';
      let maxHp = kind === 'stone' ? 65 : 100;
      if (kind === 'wood') {
        if (idxSeed % 9 === 0) {
          name = 'Fallen Timber Log';
          const log = addPart(logGeo, barkMat);
          log.rotation.z = Math.PI / 2;
          log.position.y = 0.38;
        } else if (biomeKind === 'frost' || idxSeed % 4 !== 0) {
          // Harmonious tree palette: Emerald Conifer, Olive-Gold Conifer, Autumn Amber, & Snow-Frosted Pine
          const treeStyle = biomeKind === 'frost' ? 4 : Math.abs(idxSeed) % 6;
          const isSnowAccent = treeStyle === 4 || (y > 9.5 && idxSeed % 5 === 2);
          const isOliveGold = !isSnowAccent && treeStyle === 2;
          const isAutumn = !isSnowAccent && treeStyle === 3;
          name = isSnowAccent
            ? 'Snow-Frosted Pine'
            : isAutumn
            ? 'Autumn Amber Pine'
            : isOliveGold
            ? 'Sunlit Olive-Gold Pine'
            : 'Emerald Jungle Pine';

          const matTier0 = isSnowAccent
            ? snowBaseMat
            : isAutumn
            ? fallAmberMat
            : isOliveGold
            ? pineMidMat
            : pineDeepMat;
          const matTier1 = isSnowAccent
            ? snowMidMat
            : isAutumn
            ? fallAmberMat
            : isOliveGold
            ? oliveSunMat
            : pineMidMat;
          const matTier2 = isSnowAccent
            ? frostLeafMat
            : isAutumn
            ? fallGoldMat
            : isOliveGold
            ? oliveSunMat
            : pineDeepMat;
          const matTier3 = isSnowAccent
            ? frostLeafMat
            : isAutumn
            ? fallGoldMat
            : isOliveGold
            ? fallGoldMat
            : pineMidMat;

          const flare = addPart(rootFlareGeo, barkMat);
          flare.position.y = 0.34;
          const trunk = addPart(trunkGeo, barkMat, true);
          trunk.position.y = 2.65;
          const t0 = addPart(pineTier0Geo, matTier0);
          t0.position.y = 3.25;
          const t1 = addPart(pineTier1Geo, matTier1);
          t1.position.y = 4.45;
          t1.rotation.y = 0.38;
          const t2 = addPart(pineTier2Geo, matTier2);
          t2.position.y = 5.7;
          t2.rotation.y = 0.78;
          const t3 = addPart(pineTier3Geo, matTier3);
          t3.position.y = 6.9;
        } else {
          name = 'Jungle Broadleaf';
          const palettePick = Math.abs(idxSeed) % 4;
          const isGoldOak = palettePick === 1;
          const isAmberOak = palettePick === 2;
          const flare = addPart(rootFlareGeo, barkMat);
          flare.position.y = 0.38;
          const trunk = addPart(trunkGeo, barkMat, true);
          trunk.position.y = 2.55;
          trunk.rotation.z = (hash2D(x, z) - 0.5) * 0.08;
          const cMain = addPart(
            oakCrownMainGeo,
            isAmberOak ? fallAmberMat : isGoldOak ? oliveSunMat : oakLeafMatMain
          );
          cMain.position.set(0, 5.35, 0);
          cMain.scale.set(1.24, 0.88, 1.18);
          const cSide1 = addPart(
            oakCrownSideGeo,
            isAmberOak || isGoldOak ? fallGoldMat : oakLeafMatSun
          );
          cSide1.position.set(1.2, 4.85, 0.65);
          cSide1.scale.set(1.08, 0.82, 1.05);
          const cSide2 = addPart(
            oakCrownSideGeo,
            isAmberOak ? fallGoldMat : isGoldOak ? oakLeafMatMain : oakLeafMatDeep
          );
          cSide2.position.set(-1.1, 4.95, -0.75);
          cSide2.scale.set(1.04, 0.84, 1.1);
        }
      } else if (kind === 'apples') {
        name = 'Apple Tree';
        const flare = addPart(rootFlareGeo, barkMat);
        flare.position.y = 0.34;
        const trunk = addPart(trunkGeo, barkMat, true);
        trunk.position.y = 1.8;
        const cMain = addPart(oakCrownMainGeo, appleLeafMat);
        cMain.position.set(0, 4.15, 0);
        cMain.scale.set(1.15, 0.85, 1.1);
        const cSide = addPart(oakCrownSideGeo, oakLeafMatSun);
        cSide.position.set(0.85, 3.85, -0.5);
        for (let a = 0; a < 6; a++) {
          const ang = (a / 6) * Math.PI * 2 + 0.35;
          const ap = addPart(appleGeo, appleFruitMat, false);
          ap.position.set(Math.cos(ang) * 1.62, 3.28 + (a % 2) * 0.46, Math.sin(ang) * 1.62);
        }
      } else if (kind === 'stone') {
        const isOre = idxSeed % 2 !== 0;
        name = isOre ? 'Black Ore Rock' : 'Black Basalt Boulder';
        const rock = addPart(rockGeo, isOre ? oreRockMat : stoneMat);
        rock.scale.set(1.24, 0.84, 1.08);
        rock.position.y = 0.64;
        rock.rotation.set(0.2, idxSeed * 0.7, 0.15);
        const sub = addPart(rockSubGeo, isOre ? oreRockMat : stoneMat);
        sub.position.set(0.75, 0.36, -0.45);
        sub.scale.set(1.05, 0.72, 0.9);
      } else if (kind === 'aetherShard') {
        name = 'Crystal Cluster';
        for (let c = 0; c < 3; c++) {
          const shard = addPart(shardGeo, aetherMat, false);
          shard.scale.set(0.65, 1.85, 0.65);
          shard.position.set((c - 1) * 0.45, 0.85, (c % 2) * 0.3);
          shard.rotation.z = (c - 1) * 0.25;
        }
      } else if (kind === 'berries') {
        name = 'Berry Bush';
        maxHp = 40;
        const bush = addPart(bushGeo, berryBushMat, false);
        bush.scale.set(1.22, 0.82, 1.15);
        bush.position.y = 0.52;
        const bush2 = addPart(bushGeo, oakLeafMatSun, false);
        bush2.scale.set(0.78, 0.68, 0.78);
        bush2.position.set(0.42, 0.44, 0.28);
        for (let b = 0; b < 8; b++) {
          const ba = (b / 8) * Math.PI * 2;
          const berry = addPart(berryDotGeo, berryDotMat, false);
          berry.position.set(Math.cos(ba) * 0.84, 0.58 + (b % 2) * 0.22, Math.sin(ba) * 0.84);
        }
      } else {
        name = 'Wild Mushroom Patch';
        maxHp = 40;
        for (let m = 0; m < 3; m++) {
          const ox = (m - 1) * 0.48;
          const oz = m === 1 ? 0.35 : -0.15;
          const stem = addPart(mushStemGeo, mushroomStemMat, false);
          stem.position.set(ox, 0.22, oz);
          const cap = addPart(mushCapGeo, mushroomCapMat, false);
          cap.position.set(ox, 0.44, oz);
        }
      }

      const nodeId = `node_${this.nextHarvestNodeSeq++}`;
      this.addSceneObj(g);
      const colRadius =
        kind === 'berries' || kind === 'mushrooms'
          ? 0.72 * scaleVar
          : kind === 'wood' || kind === 'apples'
          ? 0.65 * scaleVar
          : 1.35 * scaleVar;
      this.registerHarvestNode({
        id: nodeId,
        name,
        kind,
        x,
        y,
        z,
        hp: maxHp,
        maxHp,
        cooldown: 0,
        shakeTimer: 0,
        radius: colRadius,
        mesh: g,
      });
      const baseColliderY = y - 1.1;
      const hCol: CylinderCollider = {
        id: `col_${nodeId}`,
        x,
        y: baseColliderY,
        z,
        radius: colRadius,
        height: (isTree ? 7.2 * scaleVar : 3.8 * scaleVar) + 1.4,
      };
      this.registerStaticCollider(hCol);
      this.harvestColliderMap.set(nodeId, hCol);
    };
    void nodeIdx;

    const starterNodes: { kind: HarvestNode['kind']; x: number; z: number }[] = [
      { kind: 'wood', x: -24, z: 24 },
      { kind: 'wood', x: -26, z: 4 },
      { kind: 'wood', x: 24, z: 22 },
      { kind: 'wood', x: -28, z: 34 },
      { kind: 'wood', x: 26, z: 40 },
      { kind: 'wood', x: -22, z: 60 },
      { kind: 'wood', x: -34, z: 62 },
      { kind: 'wood', x: -30, z: 42 },
      { kind: 'wood', x: -48, z: 64 },
      { kind: 'wood', x: 22, z: 54 },
      { kind: 'apples', x: 24, z: 4 },
      { kind: 'apples', x: -28, z: -4 },
      { kind: 'stone', x: -16, z: 49 },
      { kind: 'stone', x: -24, z: 54 },
      { kind: 'stone', x: 16, z: 47 },
      { kind: 'stone', x: 22, z: 46 },
      { kind: 'stone', x: -28, z: 16 },
      { kind: 'stone', x: -16, z: 38 },
      { kind: 'stone', x: 18, z: 34 },
      { kind: 'stone', x: -31, z: 48 },
      { kind: 'stone', x: 24, z: -8 },
      { kind: 'stone', x: -40, z: -42 },
      { kind: 'stone', x: 11, z: 22 },
      { kind: 'stone', x: -12, z: 26 },
      { kind: 'stone', x: -58, z: -12 },
      { kind: 'stone', x: 14, z: -70 },
      { kind: 'stone', x: -115, z: -76 },
      { kind: 'apples', x: -16, z: -8 },
      { kind: 'apples', x: 14, z: 32 },
      { kind: 'berries', x: -22, z: 12 },
      { kind: 'berries', x: 22, z: 24 },
      { kind: 'berries', x: -24, z: 38 },
      { kind: 'mushrooms', x: 22, z: -6 },
      { kind: 'mushrooms', x: -22, z: -4 },
      { kind: 'mushrooms', x: -32, z: 28 },
    ];

    const treeBuckets = new Map<string, { x: number; z: number }[]>();
    const addPlacedTree = (tx: number, tz: number) => {
      const bx = Math.floor(tx / 24);
      const bz = Math.floor(tz / 24);
      const key = `${bx},${bz}`;
      const list = treeBuckets.get(key) ?? [];
      list.push({ x: tx, z: tz });
      treeBuckets.set(key, list);
    };
    const isNearExistingTree = (tx: number, tz: number, minSpacing: number): boolean => {
      const bx = Math.floor(tx / 24);
      const bz = Math.floor(tz / 24);
      const minSq = minSpacing * minSpacing;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const list = treeBuckets.get(`${bx + dx},${bz + dz}`);
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const ddx = tx - list[i].x;
            const ddz = tz - list[i].z;
            if (ddx * ddx + ddz * ddz < minSq) return true;
          }
        }
      }
      return false;
    };

    const isOpenScenicClearing = (tx: number, tz: number): boolean => {
      if (Math.hypot(tx + 8, tz - 52) < 16) return true;
      if (Math.hypot(tx - 8, tz - 4) < 22) return true;
      if (Math.hypot(tx - 2, tz + 68) < 20) return true;
      if (Math.hypot(tx + 34, tz + 98) < 15 || Math.hypot(tx - 46, tz + 107) < 15) return true;
      if (Math.hypot(tx - GOLD_MOUNTAIN_X, tz - GOLD_MOUNTAIN_Z) < 116) return true;
      return false;
    };

    if (!outerOnly) {
      starterNodes.forEach((sn, idx) => {
        spawnNode(sn.kind, sn.x, sn.z, idx + 1, 'emerald');
        if (sn.kind === 'wood' || sn.kind === 'apples') addPlacedTree(sn.x, sn.z);
      });

      // 1. Dense Clustered Forest Groves across Emerald Island (mixed green, sunlit gold, autumn amber & snowy pine)
      const groveCenters: [number, number, number][] = [
        [-78, 36, 12],
        [-90, -40, 13],
        [-56, 86, 10],
        [76, 36, 12],
        [66, 82, 10],
        [-72, -118, 14],
        [78, -122, 14],
        [14, -152, 12],
      ];
      groveCenters.forEach(([gx, gz, count], gIdx) => {
        for (let k = 0; k < count; k++) {
          const ang = hash2D(gIdx * 17.3 + k, k * 4.1) * Math.PI * 2;
          const rad = 3.5 + Math.sqrt(hash2D(k * 7.9, gIdx * 11.1)) * 28;
          const tx = gx + Math.cos(ang) * rad;
          const tz = gz + Math.sin(ang) * rad;
          if (isOpenScenicClearing(tx, tz)) continue;
          if (getTrailMask(tx, tz) > 0.1) continue;
          if (this.getGroundHeight(tx, tz) < 1.55) continue;
          if (isNearExistingTree(tx, tz, 5.4)) continue;
          addPlacedTree(tx, tz);
          const seedVal = gIdx * 13 + k * 5 + 1;
          spawnNode(k % 7 === 0 ? 'apples' : 'wood', tx, tz, seedVal, 'emerald');
          if (k % 3 === 1) {
            spawnNode(k % 2 === 0 ? 'berries' : 'mushrooms', tx + 2.6, tz - 2.1, seedVal + 3, 'emerald');
          }
        }
      });

      // 2. Trailside Tree Avenues closely lining both sides of the dirt highways
      for (let sIdx = 2; sIdx < WORLD_TRAIL_SEGMENTS.length - 1; sIdx++) {
        const [ax, az, bx, bz] = WORLD_TRAIL_SEGMENTS[sIdx];
        const segLen = Math.hypot(bx - ax, bz - az);
        const nx = -(bz - az) / Math.max(1, segLen);
        const nz = (bx - ax) / Math.max(1, segLen);
        const steps = Math.max(3, Math.floor(segLen / 10.5));
        for (let st = 1; st < steps; st++) {
          const t = st / steps;
          const px = THREE.MathUtils.lerp(ax, bx, t);
          const pz = THREE.MathUtils.lerp(az, bz, t);
          for (const side of [-1, 1]) {
            const jitter = hash2D(st * 5.7 + sIdx, side * 13.3);
            if (jitter < 0.14) continue;
            const offset = 6.8 + jitter * 4.2;
            const tx = px + nx * side * offset + (hash2D(px, pz + side) - 0.5) * 2.2;
            const tz = pz + nz * side * offset + (hash2D(pz + side, px) - 0.5) * 2.2;
            if (isOpenScenicClearing(tx, tz)) continue;
            if (getTrailMask(tx, tz) > 0.08) continue;
            if (this.getGroundHeight(tx, tz) < 1.75) continue;
            if (isNearExistingTree(tx, tz, 5.6)) continue;
            addPlacedTree(tx, tz);
            // Alternate rich pine / olive-gold / amber / occasional snow-frosted pine along trails
            const seed = sIdx * 19 + st * 7 + (side > 0 ? 2 : 3);
            spawnNode('wood', tx, tz, seed, 'emerald');
          }
        }
      }
    }

    const kindsCycle: HarvestNode['kind'][] = [
      'wood',
      'apples',
      'stone',
      'wood',
      'berries',
      'wood',
      'mushrooms',
      'stone',
      'wood',
      'aetherShard',
      'apples',
      'berries',
      'wood',
      'stone',
    ];

    for (const isl of ISLANDS) {
      const isStarter = isl.id === 'emerald_ruins';
      if (outerOnly ? isStarter || !this.belongsToOuterRegion(isl.centerX, isl.centerZ, region) : !isStarter) continue;
      const isCore = isl.row === 0;
      const count = isStarter ? 42 : isCore ? 34 : 14;
      for (let i = 0; i < count; i++) {
        const kind = kindsCycle[i % kindsCycle.length];
        const ang = (i / count) * Math.PI * 2 + hash2D(isl.centerX, i) * 0.65;
        const rad = 24 + ((i * 7) % 10) * (isl.radius * 0.085) + hash2D(i, isl.centerZ) * 14;
        const x = isl.centerX + Math.cos(ang) * rad;
        const z = isl.centerZ + Math.sin(ang) * rad;
        if (isStarter && isOpenScenicClearing(x, z)) continue;
        if (Math.hypot(x - FROST_LAKE_X, z - FROST_LAKE_Z) < 60) continue;
        if (Math.hypot(x - VOLCANO_X, z - VOLCANO_Z) < 75) continue;
        if (Math.hypot(x - GOLD_MOUNTAIN_X, z - GOLD_MOUNTAIN_Z) < 116) continue;
        if (getTrailMask(x, z) > 0.12) continue;
        if (this.getGroundHeight(x, z) < 1.45) continue;

        if (kind === 'wood' || kind === 'apples') {
          const minGap = isStarter ? 9.5 : 13.0;
          if (isNearExistingTree(x, z, minGap)) continue;
          addPlacedTree(x, z);
        }

        spawnNode(kind, x, z, i + 1, isl.biomeKind);
      }
    }
  }

  public triggerHarvestNodeShake(nodeId: string) {
    const node = this.harvestNodes.find((n) => n.id === nodeId);
    if (node) {
      node.shakeTimer = 0.24;
    }
  }

  public spawnSparkleBurst(x: number, y: number, z: number, colorHex = 0xfde047) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const velocities: THREE.Vector3[] = [];
    const geo = new THREE.OctahedronGeometry(0.14, 0);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const m = new THREE.Mesh(geo, mat);
      group.add(m);
      velocities.push(new THREE.Vector3(Math.cos(ang) * 2.4, 2.2 + (i % 3) * 0.7, Math.sin(ang) * 2.4));
    }
    this.group.add(group);
    this.sparkleBursts.push({ group, velocities, age: 0, duration: 0.48 });
  }

  public setHarvestNodeActive(nodeId: string, active: boolean, animateVanish = false) {
    const node = this.harvestNodes.find((n) => n.id === nodeId);
    const col = this.harvestColliderMap.get(nodeId);
    if (col && node) {
      col.y = active ? node.y - 1.1 : -999;
    }
    if (node && !active && animateVanish) {
      node.vanishTimer = 0.34;
      this.spawnSparkleBurst(node.x, node.y + 0.8, node.z, node.kind === 'aetherShard' ? 0x22d3ee : 0xfde047);
    }
  }

  public resetHarvestNodes() {
    for (const node of this.harvestNodes) {
      node.hp = node.maxHp;
      node.cooldown = 0;
      node.shakeTimer = 0;
      node.vanishTimer = 0;
      node.mesh.visible = true;
      node.mesh.scale.setScalar(1);
      node.mesh.rotation.set(0, 0, 0);
      this.setHarvestNodeActive(node.id, true);
    }
  }

  public initSurvivalPickups(worldSeed: number, collectedIds: string[]) {
    while (this.pickupGroup.children.length > 0) {
      const child = this.pickupGroup.children[0];
      this.pickupGroup.remove(child);
    }
    this.collectedPickupIds = new Set(collectedIds);
    this.filterArrayInPlace(this.worldPickups, (p) => p.kind === 'gold_pouch');
    for (let i = 0; i < this.worldPickups.length; i++) {
      const wp = this.worldPickups[i];
      const isCol = this.collectedPickupIds.has(wp.id);
      wp.collected = isCol;
      wp.vanishTimer = 0;
      wp.mesh.visible = !isCol;
    }

    const collectedSet = this.collectedPickupIds;
    const seedRand = (idx: number) => hash2D(worldSeed * 0.013 + idx * 7.1, worldSeed * 0.029 - idx * 3.7);

    const stickMat = new THREE.MeshStandardMaterial({ color: 0x6b472a, roughness: 0.92 });
    const flintMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.18 });
    const parchMat = new THREE.MeshStandardMaterial({
      color: 0xe9d8a6,
      emissive: 0xca8a04,
      emissiveIntensity: 0.28,
      roughness: 0.72,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.6 });
    const bagMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
    const aidMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xef4444,
      emissiveIntensity: 0.25,
      roughness: 0.45,
    });
    const aidCrossMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85 });

    const placePickup = (
      id: string,
      kind: WorldPickup['kind'],
      label: string,
      x: number,
      z: number,
      yOffset = 0
    ) => {
      const gy = Math.max(0.85, this.getGroundHeight(x, z)) + yOffset;
      const g = new THREE.Group();
      g.position.set(x, gy, z);
      g.rotation.y = seedRand(id.length + Math.round(x + z)) * Math.PI * 2;
      let beacon: THREE.Mesh | undefined;

      if (kind === 'travel_ball') {
        const orbTop = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
          new THREE.MeshStandardMaterial({
            color: 0x06b6d4,
            emissive: 0x22d3ee,
            emissiveIntensity: 0.9,
            roughness: 0.18,
            metalness: 0.55,
          })
        );
        const orbBot = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 16, 12, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.4 })
        );
        const eq = new THREE.Mesh(
          new THREE.TorusGeometry(0.255, 0.032, 8, 22),
          new THREE.MeshBasicMaterial({ color: 0xfacc15 })
        );
        eq.rotation.x = Math.PI / 2;
        orbTop.position.y = 0.48;
        orbBot.position.y = 0.48;
        eq.position.y = 0.48;
        beacon = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.18, 0),
          new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9 })
        );
        beacon.position.y = 1.15;
        g.add(orbTop, orbBot, eq, beacon);
      } else if (kind === 'map') {
        const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.68, 12), parchMat);
        scroll.rotation.z = Math.PI / 2;
        scroll.rotation.y = 0.35;
        scroll.position.y = 0.22;
        scroll.castShadow = true;
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), ribbonMat);
        band.rotation.z = Math.PI / 2;
        band.rotation.y = 0.35;
        band.position.y = 0.22;
        beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glintMat);
        beacon.position.y = 0.85;
        g.add(scroll, band, beacon);
      } else if (kind === 'stick') {
        for (let b = 0; b < 3; b++) {
          const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.042, 0.72, 6), stickMat);
          twig.rotation.z = Math.PI / 2 + (b - 1) * 0.08;
          twig.rotation.y = (b - 1) * 0.42;
          twig.position.set(0, 0.06 + b * 0.025, (b - 1) * 0.06);
          twig.castShadow = true;
          g.add(twig);
        }
      } else if (kind === 'flint') {
        for (let f = 0; f < 2; f++) {
          const rock = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), flintMat);
          rock.scale.set(1.25, 0.65, 0.95);
          rock.position.set((f - 0.5) * 0.22, 0.1, (f - 0.5) * 0.12);
          rock.rotation.set(0.3, f * 1.1, 0.2);
          rock.castShadow = true;
          g.add(rock);
        }
      } else if (kind === 'supply_crate') {
        const crateMat = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.85 });
        const strapMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 });
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.76), crateMat);
        box.position.y = 0.28;
        box.castShadow = true;
        const band1 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.8), strapMat);
        band1.position.y = 0.44;
        const band2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.8), strapMat);
        band2.position.y = 0.14;
        beacon = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.15, 0),
          new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 })
        );
        beacon.position.y = 0.96;
        g.add(box, band1, band2, beacon);
      } else {
        const sack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.44), bagMat);
        sack.position.y = 0.22;
        sack.castShadow = true;
        const aidBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.22), aidMat);
        aidBox.position.set(0.14, 0.48, 0.05);
        const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.04), aidCrossMat);
        cross1.position.set(0.14, 0.56, 0.05);
        const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.12), aidCrossMat);
        cross2.position.set(0.14, 0.56, 0.05);
        beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), glintMat);
        beacon.position.y = 0.92;
        g.add(sack, aidBox, cross1, cross2, beacon);
      }

      const isCollected = collectedSet.has(id);
      g.visible = !isCollected;
      g.scale.setScalar(
        kind === 'friend_bag' ? 1.58 : kind === 'travel_ball' ? 1.35 : kind === 'supply_crate' ? 1.45 : 1.85
      );
      this.pickupGroup.add(g);
      this.worldPickups.push({ id, kind, label, x, y: gy, z, collected: isCollected, vanishTimer: 0, mesh: g, beacon });

      if (kind === 'friend_bag') {
        const existingCol = this.pickupColliderMap.get(id);
        const targetY = isCollected ? -999 : gy - 0.5;
        if (existingCol) {
          existingCol.x = x;
          existingCol.y = targetY;
          existingCol.z = z;
        } else {
          const pCol: CylinderCollider = {
            id: `col_pickup_${id}`,
            x,
            y: targetY,
            z,
            radius: 0.72,
            height: 1.75,
          };
          this.staticColliders.push(pCol);
          this.pickupColliderMap.set(id, pCol);
        }
      }
    };

    // Rolled Map dropped ~5.5m away from waking river spot
    placePickup(
      'pickup_world_map',
      'map',
      'Rolled Jungle Map',
      -10.5 + (seedRand(1) - 0.5) * 2.5,
      44.5 + (seedRand(2) - 0.5) * 2.5
    );

    // Minimal spaced Dry Sticks near spawn glade (3 clean pickups, zero ground clutter)
    const stickOffsets: [number, number][] = [
      [-15, 48], [-22, 55], [-11, 38],
    ];
    stickOffsets.forEach(([bx, bz], i) => {
      placePickup(
        `pickup_stick_${i}`,
        'stick',
        'Timber Twigs',
        bx + (seedRand(10 + i) - 0.5) * 1.4,
        bz + (seedRand(30 + i) - 0.5) * 1.4
      );
    });

    // Sharp Flint Stones along the riverbank & rocks
    const flintOffsets: [number, number][] = [
      [-25, 48], [-27, 54], [-22, 41], [-18, 57],
      [-28, 43], [-12, 55], [-24, 60], [-15, 42],
    ];
    flintOffsets.forEach(([fx, fz], i) => {
      placePickup(
        `pickup_flint_${i}`,
        'flint',
        'Flint Stones',
        fx + (seedRand(50 + i) - 0.5) * 2.0,
        fz + (seedRand(70 + i) - 0.5) * 2.0
      );
    });

    // 3 Lost Friend Backpacks (Food + First-Aid Supplies)
    const bagOffsets: [number, number, string][] = [
      [-22, 37, "Friend's Dropped Pack (Food + Supplies)"],
      [-6, 56, "Lost Medic Pouch (Food + Supplies)"],
      [-14, 29, "Camp Supply Satchel (Food + Supplies)"],
    ];
    bagOffsets.forEach(([bx, bz, lbl], i) => {
      placePickup(
        `pickup_friend_bag_${i}`,
        'friend_bag',
        lbl,
        bx + (seedRand(90 + i) - 0.5) * 2.6,
        bz + (seedRand(110 + i) - 0.5) * 2.6
      );
    });

    // Collectible Travel Balls inside the Village & Landmark Halls!
    const des = getCoreIslandCoords('sunspire_desert', 8200, -2200);
    const fro = getCoreIslandCoords('frostcrown', 600, -7800);
    const cin = getCoreIslandCoords('cinderpeak', -7600, 6200);
    const travelBallHalls: [string, number, number, string][] = [
      ['pickup_travel_village_nw', -120 - 30, -140 - 28, 'Crossroads North Hall Travel Ball'],
      ['pickup_travel_village_ne', -120 + 30, -140 - 28, 'Crossroads East Hall Travel Ball'],
      ['pickup_travel_village_sw', -120 - 30, -140 + 28, 'Crossroads West Hall Travel Ball'],
      ['pickup_travel_village_se', -120 + 30, -140 + 28, 'Crossroads South Hall Travel Ball'],
      ['pickup_travel_citadel', 360 + 22, -340 - 6, 'Eastern Citadel Travel Ball'],
      ['pickup_travel_coral', 1250 - 18, -750 + 26, 'Coral Cove Harbor Travel Ball'],
      ['pickup_travel_cascade', 1380 + 18, 980 - 12, 'Cascade Fortress Travel Ball'],
      ['pickup_travel_sakura', -980 + 16, -1550 + 18, 'Sakura Torii Travel Ball'],
      ['pickup_travel_sunspire_1', des.x + 320 + 28, des.z - 220, 'Sunspire Bazaar Travel Ball'],
      ['pickup_travel_sunspire_2', des.x + 320 - 28, des.z - 220, 'Sunspire Vault Travel Ball'],
      ['pickup_travel_frost_1', fro.x + 320 - 26, fro.z - 280 - 24, 'Frostcrown Lodge Travel Ball'],
      ['pickup_travel_frost_2', fro.x + 320 + 26, fro.z - 280 + 24, 'Frostcrown Citadel Travel Ball'],
      ['pickup_travel_cinder_1', cin.x - 350 + 24, cin.z + 260, 'Ashgate Stronghold Travel Ball'],
    ];
    travelBallHalls.forEach(([id, tx, tz, lbl]) => {
      placePickup(id, 'travel_ball', lbl, tx, tz, 0.52);
    });

    // Village Supply Crates with balanced crafting supplies (sulfur, coal, ingots, fruit, occasional gunpowder — no free guns)
    const supplyCrates: [string, number, number, string][] = [
      ['pickup_crate_emerald_1', -120 - 16, -140 - 14, 'Crossroads Supply Crate'],
      ['pickup_crate_emerald_2', -120 + 18, -140 + 16, 'Crossroads Smith Crate'],
      ['pickup_crate_citadel_1', 360 - 16, -340 + 14, 'Citadel Armory Crate'],
      ['pickup_crate_coral_1', 1250 + 22, -750 + 10, 'Coral Dock Supply Crate'],
      ['pickup_crate_cascade_1', 1380 - 16, 980 + 22, 'Cascade Lumber Crate'],
      ['pickup_crate_sunspire_1', des.x + 320 + 18, des.z - 220 + 16, 'Sunspire Powder Crate'],
      ['pickup_crate_sunspire_2', des.x + 320 - 18, des.z - 220 - 18, 'Bazaar Supply Crate'],
      ['pickup_crate_frost_1', fro.x + 320 + 16, fro.z - 280 + 14, 'Frost Lodge Supply Crate'],
      ['pickup_crate_cinder_1', cin.x - 350 + 18, cin.z + 260 - 16, 'Obsidian Powder Crate'],
      ['pickup_crate_cinder_2', cin.x - 350 - 18, cin.z + 260 + 16, 'Outpost Mining Crate'],
    ];
    supplyCrates.forEach(([id, cx, cz, lbl]) => {
      placePickup(id, 'supply_crate', lbl, cx, cz, 0.08);
    });

    this.rebuildColliderGrid();
  }

  public setPickupCollected(id: string, collected: boolean, animateVanish = false) {
    if (collected) this.collectedPickupIds.add(id);
    else this.collectedPickupIds.delete(id);
    const p = this.worldPickups.find((x) => x.id === id);
    if (!p) return;
    p.collected = collected;
    const baseScale = p.kind === 'friend_bag' ? 1.58 : p.kind === 'gold_pouch' ? 1.0 : 1.85;
    if (collected && animateVanish) {
      p.vanishTimer = 0.36;
      this.spawnSparkleBurst(
        p.x,
        p.y + 0.45,
        p.z,
        p.kind === 'gold_pouch' ? 0xfacc15 : p.kind === 'map' ? 0xfbbf24 : 0x38bdf8
      );
    } else {
      p.vanishTimer = 0;
      p.mesh.visible = !collected;
      p.mesh.position.y = p.y;
      p.mesh.scale.setScalar(baseScale);
    }
    const col = this.pickupColliderMap.get(id);
    if (col) {
      col.y = collected ? -999 : p.y - 0.5;
    }
  }

  public update(
    elapsed: number,
    dt: number,
    playerPos?: THREE.Vector3,
    sunDir?: THREE.Vector3,
    horizonColor?: THREE.Color,
    sunColor?: THREE.Color
  ) {
    this.updateTick = (this.updateTick + 1) & 1023;
    this.oceanUniforms.uTime.value = elapsed;
    if (sunDir) this.oceanUniforms.uSunDir.value.copy(sunDir);
    if (horizonColor) this.oceanUniforms.uHorizonColor.value.copy(horizonColor);
    if (sunColor) this.oceanUniforms.uSunColor.value.copy(sunColor);
    this.lavaUniforms.uTime.value = elapsed;
    this.grassUniforms.uTime.value = elapsed;

    const px = playerPos?.x ?? 0;
    const pz = playerPos?.z ?? 0;

    if (this.oceanMesh) {
      const snap = 250;
      this.oceanMesh.position.set(Math.round(px / snap) * snap, 0, Math.round(pz / snap) * snap);
      this.oceanMesh.visible = Math.abs(pz - 48000) >= 350;
    }

    if (this.streamChunkCooldown > 0) {
      this.streamChunkCooldown = Math.max(0, this.streamChunkCooldown - dt);
    }

    if (playerPos) {
      this.updateStreamedChunks(px, pz);
      if ((this.updateTick & 7) === 0) {
        for (let i = 0; i < this.terrainChunks.length; i++) {
          const ch = this.terrainChunks[i];
          const dx = ch.cx - px;
          const dz = ch.cz - pz;
          ch.mesh.visible = dx * dx + dz * dz < 8800 * 8800;
        }
      }
    }

    for (let i = 0; i < this.worldPickups.length; i++) {
      const wp = this.worldPickups[i];
      if (wp.vanishTimer && wp.vanishTimer > 0) {
        wp.vanishTimer = Math.max(0, wp.vanishTimer - dt);
        const t = 1 - wp.vanishTimer / 0.36;
        const baseScale = wp.kind === 'friend_bag' ? 1.58 : wp.kind === 'gold_pouch' ? 1.0 : 1.85;
        wp.mesh.visible = wp.vanishTimer > 0;
        wp.mesh.scale.setScalar(Math.max(0.01, baseScale * (1 - t)));
        wp.mesh.position.y = wp.y + t * 0.85;
        wp.mesh.rotation.y += dt * 10;
      } else if (!wp.collected && wp.beacon) {
        wp.beacon.rotation.y = elapsed * 2.0;
        wp.beacon.position.y = (wp.kind === 'map' ? 0.85 : 0.92) + Math.sin(elapsed * 2.8 + i) * 0.1;
      }
    }

    for (let b = this.sparkleBursts.length - 1; b >= 0; b--) {
      const burst = this.sparkleBursts[b];
      burst.age += dt;
      const frac = Math.min(1, burst.age / burst.duration);
      burst.group.children.forEach((c, idx) => {
        const vel = burst.velocities[idx];
        c.position.addScaledVector(vel, dt);
        vel.y -= 5.2 * dt;
        c.scale.setScalar(Math.max(0.01, 1 - frac));
      });
      if (burst.age >= burst.duration) {
        this.group.remove(burst.group);
        this.sparkleBursts.splice(b, 1);
      }
    }

    for (let i = 0; i < this.bossCavePortals.length; i++) {
      const bc = this.bossCavePortals[i];
      bc.portalRing.rotation.z = elapsed * 1.15;
      bc.exitRing.rotation.z = -elapsed * 1.4;
    }

    for (const r of this.turbineRotors) {
      r.rotation.z -= dt * 1.6;
    }

    if (this.worldTreeParticles) {
      this.worldTreeParticles.rotation.y = elapsed * 0.08;
    }

    const tick4 = this.updateTick & 3;

    // Distance-cull & animate the Fast-Travel Statues cleanly
    for (let i = 0; i < this.shrines.length; i++) {
      const s = this.shrines[i];
      if (!s.group.visible && (i & 3) !== tick4) continue;
      const dx = s.x - px;
      const dz = s.z - pz;
      const dSq = dx * dx + dz * dz;
      const visible = !playerPos || dSq < 450 * 450;
      s.group.visible = visible;
      if (visible && dSq < 160 * 160) {
        s.crystalMesh.rotation.y = elapsed * 1.2;
        s.crystalMesh.position.y = 4.35 + Math.sin(elapsed * 2.2) * 0.18;
        s.ringMesh.rotation.z = elapsed * (s.discovered ? 1.8 : 0.5);
      }
    }

    // Animate Stranger Jails & Captive Super-Powered Pokemon (staggered distant cull)
    for (let i = 0; i < this.strangerJails.length; i++) {
      const jail = this.strangerJails[i];
      if (!jail.group.visible && (i & 3) !== tick4) continue;
      const dx = jail.x - px;
      const dz = jail.z - pz;
      const dSq = dx * dx + dz * dz;
      jail.group.visible = !playerPos || dSq < 360 * 360;
      if (jail.group.visible && dSq < 180 * 180) {
        jail.beaconMesh.rotation.y = elapsed * 1.8;
        jail.beaconMesh.position.y = 4.75 + Math.sin(elapsed * 2.4) * 0.18;
        if (!jail.opened && dSq < 120 * 120) {
          animatePalRig(jail.captiveRig, 0, false, false, elapsed, {});
        }
      }
    }

    for (let i = 0; i < this.worldChests.length; i++) {
      const c = this.worldChests[i];
      if (c.opened) continue;
      if (!c.beaconMesh.visible && (i & 3) !== tick4) continue;
      const dx = c.x - px;
      const dz = c.z - pz;
      const vis = !playerPos || dx * dx + dz * dz < 160 * 160;
      c.beaconMesh.visible = vis;
      if (vis) {
        c.beaconMesh.rotation.y = elapsed * 1.8;
        c.beaconMesh.position.y = 1.52 + Math.sin(elapsed * 2.5) * 0.14;
      }
    }

    for (let i = 0; i < this.worldEggs.length; i++) {
      const eg = this.worldEggs[i];
      if (eg.collected) continue;
      if (!eg.group.visible && (i & 3) !== tick4) continue;
      const dx = eg.x - px;
      const dz = eg.z - pz;
      const vis = !playerPos || dx * dx + dz * dz < 160 * 160;
      eg.group.visible = vis;
      if (vis) {
        eg.eggMesh.rotation.y = elapsed * 1.1;
        eg.eggMesh.position.y = 0.62 + Math.sin(elapsed * 2.8) * 0.08;
      }
    }

    for (let i = 0; i < this.guideNpcs.length; i++) {
      const npc = this.guideNpcs[i];
      if (!npc.mesh.visible && (i & 3) !== tick4) continue;
      const dx = npc.x - px;
      const dz = npc.z - pz;
      const vis = !playerPos || dx * dx + dz * dz < 180 * 180;
      npc.mesh.visible = vis;
      if (vis) {
        npc.haloMesh.rotation.y = elapsed * 2.0;
        npc.haloMesh.position.y = 2.35 + Math.sin(elapsed * 2.6) * 0.12;
      }
    }

    // Animate Oasis waterfall cascade, fountain & peaceful strolling villagers (zero-GC)
    if (this.westernWaterfalls.length > 0 && Math.hypot(px - WATERFALL_RANCH_X, pz - WATERFALL_RANCH_Z) < 420) {
      for (let i = 0; i < this.westernWaterfalls.length; i++) {
        const wf = this.westernWaterfalls[i];
        for (let s = 0; s < wf.streaks.length; s++) {
          const cycle = (elapsed * 1.15 + s * 0.21) % 1;
          wf.streaks[s].position.y = wf.topY - cycle * wf.dropH;
        }
        const fScale = 1 + Math.sin(elapsed * 4.5) * 0.06;
        wf.foam.scale.set(fScale, 1, fScale);
        const rA = (elapsed * 0.72) % 1;
        wf.ringA.scale.setScalar(0.85 + rA * 0.35);
        const rB = (elapsed * 0.72 + 0.5) % 1;
        wf.ringB.scale.setScalar(0.85 + rB * 0.35);
      }
    }

    if (this.oasisWaterfalls.length > 0 && Math.abs(pz - OASIS_SANCTUARY_Z) < 320) {
      for (let i = 0; i < this.oasisWaterfalls.length; i++) {
        const wf = this.oasisWaterfalls[i];
        for (let s = 0; s < wf.streaks.length; s++) {
          const cycle = ((elapsed * 1.1 + s * 0.21) % 1);
          wf.streaks[s].position.y = 32 - cycle * 9;
        }
        const fScale = 1 + Math.sin(elapsed * 4.5) * 0.06;
        wf.foam.scale.set(fScale, 1, fScale);
        const rA = ((elapsed * 0.7) % 1);
        wf.ringA.scale.setScalar(0.85 + rA * 0.35);
        const rB = ((elapsed * 0.7 + 0.5) % 1);
        wf.ringB.scale.setScalar(0.85 + rB * 0.35);
      }
      if (this.oasisFountainJet && this.oasisFountainRing) {
        this.oasisFountainJet.scale.y = 0.9 + Math.sin(elapsed * 5.2) * 0.14;
        const fr = 0.8 + ((elapsed * 0.65) % 1) * 0.55;
        this.oasisFountainRing.scale.setScalar(fr);
      }
      for (let i = 0; i < this.oasisStrollers.length; i++) {
        const st = this.oasisStrollers[i];
        const ang = st.phase + elapsed * st.speed;
        const nx = st.homeX + Math.cos(ang) * st.rx;
        const nz = st.homeZ + Math.sin(ang) * st.rz;
        const vx = -Math.sin(ang) * st.rx;
        const vz = Math.cos(ang) * st.rz;
        const yaw = Math.atan2(vx, vz);
        const bob = Math.abs(Math.sin(elapsed * 5.4 + i)) * 0.07;
        st.npc.x = nx;
        st.npc.z = nz;
        st.npc.y = st.npc.id === 'oasis_villager_3' ? Math.max(st.baseY - 0.4, this.getGroundHeight(nx, nz)) : st.baseY;
        st.npc.mesh.position.set(nx, st.npc.y + bob, nz);
        st.npc.mesh.rotation.y = yaw;
      }
    }

    if (this.fishMesh && (this.updateTick & 1) === 0) {
      for (let i = 0; i < this.fishAgents.length; i++) {
        const f = this.fishAgents[i];
        const ang = f.phase + elapsed * f.speed;
        const fx = f.cx + Math.cos(ang) * f.radius;
        const fz = f.cz + Math.sin(ang) * f.radius;
        const fy = f.depth + Math.sin(elapsed * 2.4 + i) * 0.12;
        const tangentYaw = Math.atan2(-Math.sin(ang), Math.cos(ang));
        this.fishDummy.position.set(fx, fy, fz);
        this.fishDummy.rotation.set(0, tangentYaw + Math.sin(elapsed * 7 + i) * 0.15, 0);
        this.fishDummy.scale.set(1, 0.8, 1.15);
        this.fishDummy.updateMatrix();
        this.fishMesh.setMatrixAt(i, this.fishDummy.matrix);
      }
      this.fishMesh.instanceMatrix.needsUpdate = true;
    }

    // Stagger distant harvest-node culling across 4 frames; always tick active cooldowns, vanish anims & hit shakes
    for (let i = 0; i < this.harvestNodes.length; i++) {
      const node = this.harvestNodes[i];
      if (node.vanishTimer && node.vanishTimer > 0) {
        node.vanishTimer = Math.max(0, node.vanishTimer - dt);
        const frac = node.vanishTimer / 0.34;
        node.mesh.visible = frac > 0.02;
        node.mesh.scale.setScalar(Math.max(0.02, frac));
        node.mesh.rotation.y += dt * 7;
        continue;
      }
      if (node.cooldown > 0) {
        node.cooldown -= dt;
        if (node.cooldown <= 0) {
          node.hp = node.maxHp;
          node.mesh.scale.setScalar(1);
          this.setHarvestNodeActive(node.id, true);
        } else {
          if (node.mesh.visible) node.mesh.visible = false;
          continue;
        }
      }

      if (node.shakeTimer > 0) {
        node.shakeTimer = Math.max(0, node.shakeTimer - dt);
        const w = Math.sin(node.shakeTimer * 52) * (node.shakeTimer * 0.35);
        node.mesh.rotation.z = w;
        node.mesh.rotation.x = w * 0.5;
        node.mesh.visible = true;
        continue;
      }

      if ((i & 3) === tick4) {
        const dx = node.x - px;
        const dz = node.z - pz;
        node.mesh.visible = !playerPos || dx * dx + dz * dz < 215 * 215;
      }
      if (node.mesh.visible && (node.mesh.rotation.z !== 0 || node.mesh.rotation.x !== 0)) {
        node.mesh.rotation.set(0, 0, 0);
      }
    }
  }
}
