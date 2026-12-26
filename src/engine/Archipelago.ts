import * as THREE from 'three';
import {
  BOSS_CAVES,
  GRAND_GROTTO,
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
  SNOW_RING_CENTER_X,
  SNOW_RING_CENTER_Z,
  SNOW_RING_INNER_R,
  STRANGER_CAMPS,
  getCoreIslandCoords,
} from '../types/aether';
import {
  getBarkBumpTexture,
  getBarkTexture,
  getCarvedTempleBumpTexture,
  getCarvedTempleTexture,
  getGrassBladeTexture,
  getRockAlbedoTexture,
  getRockBumpTexture,
  getStoneRuinTexture,
  getTerrainBumpTexture,
  getTerrainDetailTexture,
  getWoodPlankTexture,
} from './Textures';
import { BoxCollider, CylinderCollider } from './PhysicsWorld';
import { PalVisualRig, animatePalRig, createPalVisualRig } from './PalFactory';
import {
  AUTUMN_MARKET_X,
  AUTUMN_MARKET_Z,
  BLOSSOM_MANOR_X,
  BLOSSOM_MANOR_Z,
  CLIFFSIDE_CITADEL_X,
  CLIFFSIDE_CITADEL_Z,
  DESOLATE_CHURCH_X,
  DESOLATE_CHURCH_Z,
  DESERT_OASIS_X,
  DESERT_OASIS_Z,
  FROST_LAKE_X,
  FROST_LAKE_Z,
  GOLD_MOUNTAIN_X,
  GOLD_MOUNTAIN_Z,
  NE_AZURE_LAKE_X,
  NE_AZURE_LAKE_Z,
  NW_SPIRE_LAKE_X,
  NW_SPIRE_LAKE_Z,
  OASIS_SANCTUARY_X,
  OASIS_SANCTUARY_Z,
  REDROCK_MESAS,
  ROCKY_BUILD_SITES,
  SAKURA_CRATERS,
  SAKURA_PROMENADE_X,
  SAKURA_PROMENADE_Z,
  SKYFANG_SPIRE_X,
  SKYFANG_SPIRE_Z,
  SLANTED_SPIRE_X,
  SLANTED_SPIRE_Z,
  SOUTH_FALLS_LAKE_R,
  SOUTH_FALLS_LAKE_X,
  SOUTH_FALLS_LAKE_Z,
  SOUTH_HARBOR_X,
  SOUTH_HARBOR_Z,
  SW_PINE_LAKE_X,
  SW_PINE_LAKE_Z,
  SW_PINE_VALLEY_X,
  SW_PINE_VALLEY_Z,
  TEMPLE_RUINS_X,
  TEMPLE_RUINS_Z,
  VOLCANO_X,
  VOLCANO_Z,
  WATERFALL_RANCH_X,
  WATERFALL_RANCH_Z,
  WEST_MIRROR_LAKE_X,
  WEST_MIRROR_LAKE_Z,
  WORLD_LAKES,
  WORLD_TRAIL_SEGMENTS,
  fbm2D,
  getBiomeWeights,
  getIslandAtWorldPos,
  MUD_ROCK_MOUNTAINS,
  getMarshMask,
  getMudRockMountainMask,
  getMudRockMountainPerchPos,
  getRockyBuildSiteInfo,
  getRockyBuildSiteMask,
  getTrailMask,
  getSnowRingFactor,
  isMagmaVein,
  isSakuraBeachSand,
  isSakuraZone,
  isSnowRingZone,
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
  isHospitalityHost?: boolean;
  hospitalityMealName?: string;
  homePos?: { x: number; y: number; z: number };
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
const _colSlate = new THREE.Color(0x9ea5b0);
const _colBasalt = new THREE.Color(0x8a857e);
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
  private bossBuildingGroups = new Map<string, THREE.Group>();
  private bossBuildingColliderIds = new Map<string, Set<string>>();
  private snowGateBarrierGroup: THREE.Group | null = null;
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
  private skyfangAuraRings: THREE.Mesh[] = [];
  private churchAuraRings: THREE.Mesh[] = [];
  private culledLandmarks: { obj: THREE.Object3D; x: number; z: number; maxDistSq: number }[] = [];
  private activeLandmarkGroup: THREE.Group | null = null;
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
  private streamChunksSynced = false;
  private streamChunkCooldown = 0;
  private readonly streamChunkSize = 220;
  private readonly streamChunkSegs = 14;
  private readonly starterChunkW = 560;
  private readonly starterChunkD = 560;
  private readonly starterChunkCX = 0;
  private readonly starterChunkCZ = -40;
  private readonly terrainSegX = 96;
  private readonly terrainSegZ = 96;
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
    color: 0x524c68,
    roughness: 0.48,
    metalness: 0.25,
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
    color: 0x8d877f,
    roughness: 0.88,
  });
  private sharedStreamRuinMat = new THREE.MeshStandardMaterial({
    map: getStoneRuinTexture(),
    color: 0x8b949e,
    roughness: 0.89,
  });
  private rockyPillarGeos: {
    plinth: THREE.CylinderGeometry;
    collar: THREE.CylinderGeometry;
    shaft: THREE.CylinderGeometry;
    cap: THREE.CylinderGeometry;
    boulder: THREE.DodecahedronGeometry;
  } | null = null;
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
    // Pre-build ONLY the immediate spawn chunk so startup is ultra-fast; surrounding chunks stream in smoothly
    this.buildSingleStreamedChunk(0, 0);
    this.buildEmeraldRuinsLandmarks();
    this.buildWesternWaterfallRanch();
    this.buildWesternSlantedSpireCanyon();
    this.buildGoldenSandstoneBossMountain();
    this.buildMudRockMountains();
    this.buildCastlesAndVillages(false);
    this.buildCaves(false);
    this.buildBossCaves(false);
    this.buildSnowRingLandmarks();
    this.buildGrandGrotto();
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
    if (this.activeLandmarkGroup) {
      this.activeLandmarkGroup.add(obj);
    } else if (this.activeBuildRegion) {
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
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        for (const m of mat) {
          if (m && !m.userData?.sharedResource) m.dispose();
        }
      } else if (mat && !mat.userData?.sharedResource) {
        mat.dispose();
      }
      if ((mesh as THREE.InstancedMesh).isInstancedMesh && typeof (mesh as THREE.InstancedMesh).dispose === 'function') {
        (mesh as THREE.InstancedMesh).dispose();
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

    const runLandmarkStep = (cx: number, cz: number, maxDist: number, fn: () => void) => {
      this.pendingRegionTasks.push({
        region,
        run: () => {
          const b = this.regionBundles.get(region);
          if (!b) return;
          const lmGroup = new THREE.Group();
          this.activeBuildRegion = b;
          this.activeLandmarkGroup = lmGroup;
          try {
            fn();
          } finally {
            this.activeLandmarkGroup = null;
            this.activeBuildRegion = null;
          }
          b.group.add(lmGroup);
          this.culledLandmarks.push({ obj: lmGroup, x: cx, z: cz, maxDistSq: maxDist * maxDist });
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
      runLandmarkStep(360, -340, 580, () => this.buildEasternCitadel());
      runLandmarkStep(-980, -1550, 580, () => this.buildSakuraShrineVillage());
      runLandmarkStep(1250, -750, 580, () => this.buildCoralTideResortCove());
      runLandmarkStep(1380, 980, 580, () => this.buildCascadeGorgeFortress());
      runLandmarkStep(-1320, -1080, 580, () => this.buildGoldenpineAnubisPeaksAndVillage());
      runLandmarkStep(-1650, 880, 580, () => this.buildCrimsonCanyonOutpost());
      runLandmarkStep(-680, 240, 520, () => this.buildWestbridgeStockade());
      runLandmarkStep(620, 480, 540, () => this.buildTurquoiseMarshVillage());
      runLandmarkStep(OASIS_SANCTUARY_X, OASIS_SANCTUARY_Z, 640, () => this.buildOasisCanyonSanctuary());
      runLandmarkStep(DESOLATE_CHURCH_X, DESOLATE_CHURCH_Z, 640, () => this.buildDesolateChurchPlateau());
      runStep(() => this.buildRedrockCoalMesas());
      // 4 new reference-image landmarks, 5 scenic lakes & far outposts filling S, SW, W, NW & NE
      runLandmarkStep(SOUTH_FALLS_LAKE_X, SOUTH_FALLS_LAKE_Z, 600, () => this.buildSouthTwinFallsAndLighthouse());
      runLandmarkStep(SW_PINE_VALLEY_X, SW_PINE_VALLEY_Z, 560, () => this.buildSWAmberPineValleyAndLodge());
      runLandmarkStep(SW_PINE_LAKE_X, SW_PINE_LAKE_Z, 720, () => this.buildAmberPineWaterfrontHouseIsland());
      runLandmarkStep(SW_PINE_LAKE_X - 104, SW_PINE_LAKE_Z - 14, 720, () => this.buildAmberPineTwinWaterfallBanyan());
      runLandmarkStep(TEMPLE_RUINS_X, TEMPLE_RUINS_Z, 560, () => this.buildWestCarvedTempleRuins());
      runLandmarkStep(SKYFANG_SPIRE_X, SKYFANG_SPIRE_Z, 620, () => this.buildNWSkyfangCliffSpire());
      // 4 newly uploaded reference-image villages + extra South Harbor Village (zero black mountains!)
      runLandmarkStep(AUTUMN_MARKET_X, AUTUMN_MARKET_Z, 520, () => this.buildAutumnMarketCamp());
      runLandmarkStep(CLIFFSIDE_CITADEL_X, CLIFFSIDE_CITADEL_Z, 580, () => this.buildCliffsideCitadelTown());
      runLandmarkStep(BLOSSOM_MANOR_X, BLOSSOM_MANOR_Z, 560, () => this.buildBlossomManorShrine());
      runLandmarkStep(SAKURA_PROMENADE_X, SAKURA_PROMENADE_Z, 560, () => this.buildSakuraToriiPromenade());
      runLandmarkStep(SOUTH_HARBOR_X, SOUTH_HARBOR_Z, 560, () => this.buildSouthHarborVillage());
      // 20 New Distance-Culled aistudio Exploration Locations (5 N, 5 S, 5 E, 5 W)
      const aistudioLocs = this.getAistudio20Locations();
      for (const loc of aistudioLocs) {
        runLandmarkStep(loc.x, loc.z, 440, () => this.buildAistudioLandmark(loc));
      }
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
    runStep(() => this.buildRockyBuildSites(true, region));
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
      this.westernWaterfalls = [];
      this.skyfangAuraRings = [];
      this.churchAuraRings = [];
      this.culledLandmarks = [];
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
    if (Math.abs(pz - 48000) < 520) return;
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
    if (Math.abs(pz - 48000) < 520 && !force) return false;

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
    if (Math.abs(pz - 48000) >= 520) {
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
      while (this.pendingRegionTasks.length > 0 && (ran === 0 || performance.now() - t0 < 1.3)) {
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
    if (Math.abs(z - 48000) < 520) {
      const G = GRAND_GROTTO;
      if (x >= G.minX - 20 && x <= G.maxX + 20 && Math.abs(z - G.centerZ) <= G.halfWidth + 20) {
        return G.floorY;
      }
      for (let i = 0; i < this.bossCavePortals.length; i++) {
        const p = this.bossCavePortals[i];
        const arenaFloorRadius =
          p.cfg.id === 'cave_final_citadel'
            ? 420
            : p.cfg.id === 'cave_cathedral'
            ? 380
            : 110;
        if (Math.hypot(x - p.cfg.arenaX, z - p.cfg.arenaZ) < arenaFloorRadius) {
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
    const geo = new THREE.PlaneGeometry(24000, 24000, 36, 36);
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

    const colWetSand = new THREE.Color(0xcab48a);
    const colSand = new THREE.Color(0xedd8ad);
    const colSakura = new THREE.Color(0xf0b8d0);
    // Bright sunlit light-green meadows contrasted with rich dark volcanic & twilight zones
    const colGrass = new THREE.Color(0x82d450);
    const colLush = new THREE.Color(0x3b9630);
    const colDryMeadow = new THREE.Color(0xc9d658);
    const colSoilPatch = new THREE.Color(0x8f6b47);
    const colZephyr = new THREE.Color(0x6ec468);
    const colDirtPath = new THREE.Color(0xc2985d);
    const colSlate = new THREE.Color(0x68707d);
    const colBasalt = new THREE.Color(0x3a353d);
    const colEmber = new THREE.Color(0x6a352f);
    const colMagma = new THREE.Color(0xff5a26);
    const colSnow = new THREE.Color(0xf4f9ff);
    const colIce = new THREE.Color(0x8bd0f8);
    const colDesertGold = new THREE.Color(0xe6c387);
    const colDesertDune = new THREE.Color(0xc89558);
    const colJade = new THREE.Color(0x4cb05c);
    const colJadeDeep = new THREE.Color(0x1f5732);
    const colTwilight = new THREE.Color(0x5c3e88);
    const colTwilightMoss = new THREE.Color(0x2f204e);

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
        // Broad sunlit light patches & deep rich dark patches across land for vivid natural contrast!
        const macroPatch = fbm2D(wx * 0.0085 + 3.4, wz * 0.0085 - 2.1);
        const midPatch = fbm2D(wx * 0.026 - 6.2, wz * 0.026 + 4.7);
        const lightDarkDelta = (macroPatch - 0.48) * 0.24 + (midPatch - 0.5) * 0.14;
        if (lightDarkDelta > 0) {
          // Sun-dappled warmer, brighter meadow/stone tones
          biomeCol.offsetHSL(0.01 * lightDarkDelta, 0.05 * lightDarkDelta, THREE.MathUtils.clamp(lightDarkDelta * 0.68, 0, 0.14));
        } else {
          // Deep lush shadowed forest moss / rich dark soil tones
          biomeCol.offsetHSL(-0.015 * Math.abs(lightDarkDelta), 0.08 * Math.abs(lightDarkDelta), THREE.MathUtils.clamp(lightDarkDelta * 0.78, -0.16, 0));
        }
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
            rockCol.setHex(0x8f949e).lerp(colSlate, THREE.MathUtils.clamp(slope * 0.65, 0.12, 0.56));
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
          _rockCol.setHex(0x9a948c).offsetHSL(0, 0, strata);
        } else {
          const patch = fbm2D(wx * 0.05, wz * 0.05) * 0.06;
          _rockCol.setHex(0xd4b672).offsetHSL(0, 0, patch - 0.03);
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

      // Lush color grading for our 4 new reference-image biomes & 5 turquoise lakes
      const swValDist = Math.hypot(wx - SW_PINE_VALLEY_X, wz - SW_PINE_VALLEY_Z);
      if (swValDist < 130 && wy > 1.2) {
        const bAmt = (1 - THREE.MathUtils.smoothstep(swValDist, 75, 130)) * 0.72;
        _rockCol.setHex(getTrailMask(wx, wz) > 0.14 ? 0xa88252 : 0xc9b44a);
        tmpCol.lerp(_rockCol, bAmt);
      }
      const tmDist = Math.hypot(wx - TEMPLE_RUINS_X, wz - TEMPLE_RUINS_Z);
      if (tmDist < 105 && wy > 1.2) {
        const bAmt = (1 - THREE.MathUtils.smoothstep(tmDist, 55, 105)) * 0.68;
        _rockCol.setHex(slope > 0.3 ? 0x9b7268 : 0xdcb498);
        tmpCol.lerp(_rockCol, bAmt);
      }
      const sfDist = Math.hypot(wx - SKYFANG_SPIRE_X, wz - SKYFANG_SPIRE_Z);
      if (sfDist < 105 && wy > 1.5) {
        const bAmt = (1 - THREE.MathUtils.smoothstep(sfDist, 55, 105)) * 0.65;
        _rockCol.setHex(slope > 0.28 || wy > 10 ? 0x8f929b : 0xbba452);
        tmpCol.lerp(_rockCol, bAmt);
      }
      if (wy < 0.25) {
        for (let li = 0; li < WORLD_LAKES.length; li++) {
          const lk = WORLD_LAKES[li];
          if (Math.hypot(wx - lk.x, wz - lk.z) < lk.radius + 14) {
            tmpCol.setHex(0x28c7d9);
            break;
          }
        }
      }

      // Distinct uniquely colored solid rocky earth across all 14 far-apart pillar base-building lands
      const rockyInfo = getRockyBuildSiteInfo(wx, wz);
      if (rockyInfo.mask > 0.01 && rockyInfo.site && wy > 0.65) {
        const rockGrain = fbm2D(wx * 0.085 + 7.2, wz * 0.085 - 4.3);
        const pebble = fbm2D(wx * 0.22 - 3.1, wz * 0.22 + 9.4);
        rockCol.setHex(rockyInfo.site.accentColorHex);
        _rockCol
          .setHex(rockyInfo.site.baseColorHex)
          .lerp(rockCol, THREE.MathUtils.clamp(rockGrain * 0.88, 0, 0.88))
          .offsetHSL(0, 0, (pebble - 0.5) * 0.08);
        tmpCol.lerp(_rockCol, rockyInfo.mask);
      }

      // Grey Rock & Yellow Mud Mountains painted directly onto the 3D terrain vertices!
      const mudMtn = getMudRockMountainMask(wx, wz);
      if (mudMtn.mask > 0.04 && wy > 1.2) {
        const strataTex = fbm2D(wx * 0.09 - 2.3, wz * 0.09 + 4.1);
        _rockCol.setHex(0x636973).offsetHSL(0, 0, (strataTex - 0.5) * 0.14);
        rockCol.setHex(0xc99c3c).offsetHSL(0, 0.08, (strataTex - 0.5) * 0.12);
        _rockCol.lerp(rockCol, mudMtn.mudMix);
        tmpCol.lerp(_rockCol, mudMtn.mask);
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
        vertexColors: true,
        roughness: 0.9,
        metalness: 0.02,
      });
      void terrainBump;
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
      if (Math.hypot(wx + 320, wz - 320) < 96) return true;
      if (Math.hypot(wx - 420, wz - 330) < 165) return true;
      if (Math.hypot(wx + 120, wz + 140) < 76) return true;
      if (Math.hypot(wx + 52, wz + 74) < 56) return true;
      if (Math.hypot(wx - 245, wz + 245) < 42) return true;
      if (Math.hypot(wx + 680, wz - 240) < 64) return true;
      if (Math.hypot(wx - OASIS_SANCTUARY_X, wz - OASIS_SANCTUARY_Z) < 175) return true;
      if (Math.hypot(wx - DESOLATE_CHURCH_X, wz - DESOLATE_CHURCH_Z) < 135) return true;
      if (Math.hypot(wx - WATERFALL_RANCH_X, wz - WATERFALL_RANCH_Z) < 92) return true;
      if (Math.hypot(wx - SLANTED_SPIRE_X, wz - SLANTED_SPIRE_Z) < 98) return true;
      if (Math.hypot(wx - GOLD_MOUNTAIN_X, wz - GOLD_MOUNTAIN_Z) < 118) return true;
      if (Math.hypot(wx - SOUTH_FALLS_LAKE_X, wz - SOUTH_FALLS_LAKE_Z) < 138) return true;
      if (Math.hypot(wx - SW_PINE_VALLEY_X, wz - SW_PINE_VALLEY_Z) < 118) return true;
      if (Math.hypot(wx - SW_PINE_LAKE_X, wz - SW_PINE_LAKE_Z) < 116) return true;
      if (Math.hypot(wx - (SW_PINE_LAKE_X - 104), wz - (SW_PINE_LAKE_Z - 14)) < 78) return true;
      if (Math.hypot(wx - TEMPLE_RUINS_X, wz - TEMPLE_RUINS_Z) < 105) return true;
      if (Math.hypot(wx - WEST_MIRROR_LAKE_X, wz - WEST_MIRROR_LAKE_Z) < 68) return true;
      if (Math.hypot(wx - SKYFANG_SPIRE_X, wz - SKYFANG_SPIRE_Z) < 108) return true;
      if (Math.hypot(wx - NW_SPIRE_LAKE_X, wz - NW_SPIRE_LAKE_Z) < 78) return true;
      if (Math.hypot(wx - NE_AZURE_LAKE_X, wz - NE_AZURE_LAKE_Z) < 72) return true;
      if (Math.hypot(wx - AUTUMN_MARKET_X, wz - AUTUMN_MARKET_Z) < 92) return true;
      if (Math.hypot(wx - CLIFFSIDE_CITADEL_X, wz - CLIFFSIDE_CITADEL_Z) < 95) return true;
      if (Math.hypot(wx - BLOSSOM_MANOR_X, wz - BLOSSOM_MANOR_Z) < 95) return true;
      if (Math.hypot(wx - SAKURA_PROMENADE_X, wz - SAKURA_PROMENADE_Z) < 105) return true;
      if (Math.hypot(wx - SOUTH_HARBOR_X, wz - SOUTH_HARBOR_Z) < 95) return true;
      if (REDROCK_MESAS.some((rm) => Math.hypot((wx - rm.x) / rm.scale, (wz - rm.z) / rm.scale) < 105)) return true;
      if (ROCKY_BUILD_SITES.some((rs) => Math.hypot(wx - rs.x, wz - rs.z) < rs.rIn + 14)) return true;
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
              radius: 3.9,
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
        // Never spawn passable grey boulders anywhere near the Obsidian Cathedral or Devil Citadel
        if (Math.hypot(rx - 0, rz + 1620) < 160 || Math.hypot(rx - 0, rz + 2220) < 180) continue;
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
    if (Math.abs(pz - 48000) < 520) return;

    const scSize = this.streamChunkSize;
    const centerCx = Math.round(px / scSize);
    const centerCz = Math.round(pz / scSize);
    const centerKey = `${centerCx},${centerCz}`;
    if (!force && centerKey === this.lastStreamCenterKey && this.streamChunksSynced) {
      return;
    }
    if (force || centerKey !== this.lastStreamCenterKey) {
      this.streamChunksSynced = false;
    }
    if (!force && centerKey === this.lastStreamCenterKey && this.streamChunkCooldown > 0) {
      return;
    }

    const radiusChunks = 1;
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
      if (!force) this.streamChunkCooldown = 0.22;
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
        if (urgentMissing.length === 0 && outerMissing.length === 0) {
          this.streamChunksSynced = true;
        }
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
      color: 0x7c828c,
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
      this.registerBuildingBox({
        id: `rim_wall_box_${idx}`,
        x: rx,
        y: ry - 1.2,
        z: rz,
        halfW: rw * 0.5 + 0.14,
        height: 4.0,
        halfD: rd * 0.5 + 0.14,
        rotY: 0,
      });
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
      y: towerY - 1.8,
      z: towerZ,
      radius: 4.05,
      height: 13.0,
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
      color: 0x5a5470,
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
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8f99a8, roughness: 0.88 });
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
      this.addOrientedBuildingBox(`oasis_stall_bar_${idx}`, OX + (sx as number), plazaY, OZ + (sz as number) + 0.4, 2.55, 1.35, 0.78, 0, false);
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

    // Conservatory interior counter & glowing lantern (SOLID desk collider!)
    const laylaCounter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.05, 1.15), timberMat);
    laylaCounter.position.set(0, cFloorT + 0.52, -1.2);
    const laylaLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), this.sharedWindowGlowMat);
    laylaLantern.position.set(1.5, cFloorT + 1.32, -1.2);
    consG.add(laylaCounter, laylaLantern);
    const [lcX, lcZ] = consToWorld(0, -1.2);
    this.addOrientedBuildingBox('oasis_layla_counter', lcX, plazaY + cFloorT, lcZ, 2.15, 1.35, 0.65, consRot, false);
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
    const aCx = houseAX + Math.sin(houseARot) * -0.4;
    const aCz = houseAZ + Math.cos(houseARot) * -0.4;
    aCounter.position.set(aCx, plazaY + 0.48 + 0.51, aCz);
    aCounter.rotation.y = houseARot;
    this.addSceneObj(aCounter);
    this.addOrientedBuildingBox('oasis_zara_counter', aCx, plazaY + 0.48, aCz, 1.68, 1.35, 0.6, houseARot, false);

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
    this.addOrientedBuildingBox('oasis_bilal_counter', houseBX, plazaY + 0.48, houseBZ - 0.4, 1.68, 1.35, 0.6, 0, false);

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

  /**
   * DESOLATE GOTHIC CHURCH, TILTED LAYERED ROCK MONOLITH & AUTUMN ORE PLATEAU (Images 3–6)
   * Located on the open plain west of Green Oasis (-210, -685).
   * Uses shared geometries, materials, and InstancedMesh for ultra-smooth FPS.
   */
  private buildDesolateChurchPlateau() {
    const CX = DESOLATE_CHURCH_X;
    const CZ = DESOLATE_CHURCH_Z;
    const baseY = 9.2;
    const rotY = Math.PI / 2; // Local +Z faces East (+X) toward Green Oasis!

    // Shared high-detail materials (minimal draw calls & shader reuse)
    const darkStoneMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0x5c6470,
      roughness: 0.92,
      metalness: 0.05,
    });
    const trimStoneMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0x7a828f,
      roughness: 0.86,
      metalness: 0.04,
    });
    const mossStoneMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0x53694a,
      roughness: 0.95,
    });
    const floorMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0x8b867b,
      roughness: 0.88,
    });
    const cliffRockMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.42,
      color: 0x9b8976,
      roughness: 0.88,
    });
    const cliffStrataMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.38,
      color: 0xb7a38c,
      roughness: 0.86,
    });

    // Helper to convert church-local (lx, lz) into world (wx, wz) for rotY = +Math.PI/2
    const toWorldXZ = (lx: number, lz: number): [number, number] => [CX + lz, CZ - lx];
    const addChurchCollider = (id: string, lx: number, lz: number, halfW: number, h: number, halfD: number) => {
      const [wx, wz] = toWorldXZ(lx, lz);
      this.addOrientedBuildingBox(`dc_${id}`, wx, baseY, wz, halfW, h, halfD, rotY);
    };

    const churchGroup = new THREE.Group();
    churchGroup.position.set(CX, baseY, CZ);
    churchGroup.rotation.y = rotY;

    // 1. Walkable Flagstone Nave Floor & Entry Steps
    const naveFloor = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.4, 30), floorMat);
    naveFloor.position.set(0, 0.1, 0);
    naveFloor.receiveShadow = true;
    churchGroup.add(naveFloor);

    const entryStep = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.24, 3.6), trimStoneMat);
    entryStep.position.set(0, 0.08, 16.4);
    entryStep.receiveShadow = true;
    churchGroup.add(entryStep);

    // Helper for Gothic pointed arch tracery frame (open window/door to the sky)
    const addGothicWindowFrame = (
      parent: THREE.Group,
      wx: number,
      wyBottom: number,
      wz: number,
      winW: number,
      winH: number,
      depth: number,
      withMullions = true
    ) => {
      const jambGeo = new THREE.BoxGeometry(0.45, winH, depth);
      const leftJamb = new THREE.Mesh(jambGeo, trimStoneMat);
      leftJamb.position.set(wx - winW * 0.5, wyBottom + winH * 0.5, wz);
      const rightJamb = new THREE.Mesh(jambGeo, trimStoneMat);
      rightJamb.position.set(wx + winW * 0.5, wyBottom + winH * 0.5, wz);
      parent.add(leftJamb, rightJamb);

      // Pointed arch shoulders meeting at apex
      const archLen = winW * 0.68;
      const archGeo = new THREE.BoxGeometry(archLen, 0.5, depth + 0.15);
      const archL = new THREE.Mesh(archGeo, trimStoneMat);
      archL.position.set(wx - winW * 0.25, wyBottom + winH + winW * 0.26, wz);
      archL.rotation.z = 0.84;
      const archR = new THREE.Mesh(archGeo, trimStoneMat);
      archR.position.set(wx + winW * 0.25, wyBottom + winH + winW * 0.26, wz);
      archR.rotation.z = -0.84;
      parent.add(archL, archR);

      // Apex finial stone
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.1, 6), trimStoneMat);
      finial.position.set(wx, wyBottom + winH + winW * 0.58, wz);
      parent.add(finial);

      if (withMullions) {
        // Slender vertical stone mullions & horizontal transoms (faithful to Image 5!)
        const mulGeo = new THREE.BoxGeometry(0.2, winH + winW * 0.42, depth * 0.52);
        const centerMul = new THREE.Mesh(mulGeo, darkStoneMat);
        centerMul.position.set(wx, wyBottom + (winH + winW * 0.42) * 0.5, wz);
        parent.add(centerMul);

        if (winW > 3.6) {
          const sideMulGeo = new THREE.BoxGeometry(0.16, winH * 0.96, depth * 0.48);
          const ml = new THREE.Mesh(sideMulGeo, darkStoneMat);
          ml.position.set(wx - winW * 0.25, wyBottom + winH * 0.48, wz);
          const mr = new THREE.Mesh(sideMulGeo, darkStoneMat);
          mr.position.set(wx + winW * 0.25, wyBottom + winH * 0.48, wz);
          parent.add(ml, mr);
        }

        const transGeo = new THREE.BoxGeometry(winW, 0.2, depth * 0.52);
        const t1 = new THREE.Mesh(transGeo, darkStoneMat);
        t1.position.set(wx, wyBottom + winH * 0.36, wz);
        const t2 = new THREE.Mesh(transGeo, darkStoneMat);
        t2.position.set(wx, wyBottom + winH * 0.72, wz);
        parent.add(t1, t2);
      }
    };

    // 2. Monumental Gothic Front Facade (at local z = +14.2, facing East)
    const facadeZ = 14.2;
    const wallT = 1.45;
    // Lower side piers flanking the walkable 4.6m-wide entrance doorway
    const lowerPierGeo = new THREE.BoxGeometry(8.6, 6.8, wallT);
    const frontPierL = new THREE.Mesh(lowerPierGeo, darkStoneMat);
    frontPierL.position.set(-6.6, 3.4, facadeZ);
    frontPierL.castShadow = true;
    frontPierL.receiveShadow = true;
    const frontPierR = new THREE.Mesh(lowerPierGeo, darkStoneMat);
    frontPierR.position.set(6.6, 3.4, facadeZ);
    frontPierR.castShadow = true;
    frontPierR.receiveShadow = true;
    churchGroup.add(frontPierL, frontPierR);
    addChurchCollider('front_pier_l', -6.6, facadeZ, 4.3, 18, wallT * 0.5);
    addChurchCollider('front_pier_r', 6.6, facadeZ, 4.3, 18, wallT * 0.5);

    // Entrance doorway pointed Gothic arch (walkable opening!)
    addGothicWindowFrame(churchGroup, 0, 0.2, facadeZ, 4.6, 5.4, wallT + 0.3, false);

    // Mid-level horizontal stone belt course above entrance
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(22.2, 1.15, wallT + 0.4), trimStoneMat);
    lintel.position.set(0, 7.6, facadeZ);
    churchGroup.add(lintel);

    // Central Towering Facade Framing Piers around the massive open lancet window
    const midPierGeo = new THREE.BoxGeometry(2.5, 16.5, wallT);
    const cPierL = new THREE.Mesh(midPierGeo, darkStoneMat);
    cPierL.position.set(-3.75, 16.0, facadeZ);
    cPierL.castShadow = true;
    const cPierR = new THREE.Mesh(midPierGeo, darkStoneMat);
    cPierR.position.set(3.75, 16.0, facadeZ);
    cPierR.castShadow = true;
    churchGroup.add(cPierL, cPierR);

    // Central soaring Gothic lancet window (open to sky!)
    addGothicWindowFrame(churchGroup, 0, 8.2, facadeZ, 5.0, 12.2, wallT + 0.25, true);

    // Outer flanking facade walls & tall side lancet windows (ruined asymmetric heights like Image 5)
    const outerTowerL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 14.5, wallT), darkStoneMat);
    outerTowerL.position.set(-9.9, 13.8, facadeZ);
    const outerTowerR = new THREE.Mesh(new THREE.BoxGeometry(2.2, 11.2, wallT), darkStoneMat);
    outerTowerR.position.set(9.9, 12.2, facadeZ);
    churchGroup.add(outerTowerL, outerTowerR);

    addGothicWindowFrame(churchGroup, -6.9, 8.0, facadeZ, 3.8, 8.8, wallT + 0.2, true);
    addGothicWindowFrame(churchGroup, 6.9, 8.0, facadeZ, 3.8, 7.2, wallT + 0.2, true);

    // Upper central ruined gable & Gothic parapet
    const upperCap = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.2, wallT + 0.25), mossStoneMat);
    upperCap.position.set(0, 24.4, facadeZ);
    const gableL = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.3, wallT + 0.2), darkStoneMat);
    gableL.position.set(-2.4, 26.2, facadeZ);
    gableL.rotation.z = 0.52;
    const gableR = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.3, wallT + 0.2), darkStoneMat);
    gableR.position.set(2.2, 25.9, facadeZ);
    gableR.rotation.z = -0.48;
    churchGroup.add(upperCap, gableL, gableR);

    // 4 Stepped Exterior Buttresses + Tall Gothic Corner Pinnacles/Spires
    [-10.4, -4.6, 4.6, 10.4].forEach((bx, idx) => {
      const bH = idx === 0 || idx === 3 ? 17.5 : 22.8;
      const buttBase = new THREE.Mesh(new THREE.BoxGeometry(1.4, bH * 0.55, 3.2), darkStoneMat);
      buttBase.position.set(bx, bH * 0.275, facadeZ + 0.9);
      const buttTop = new THREE.Mesh(new THREE.BoxGeometry(1.05, bH * 0.45, 2.1), trimStoneMat);
      buttTop.position.set(bx, bH * 0.775, facadeZ + 0.55);
      churchGroup.add(buttBase, buttTop);
      addChurchCollider(`butt_${idx}`, bx, facadeZ + 1.2, 0.75, 10, 1.2);
    });

    // Iconic needle-like corner Gothic spires
    [
      { x: -10.2, y: 21.0, h: 7.4 },
      { x: -4.4, y: 24.4, h: 5.2 },
      { x: 4.4, y: 23.6, h: 4.8 },
    ].forEach((sp) => {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.68, sp.h, 6), trimStoneMat);
      spire.position.set(sp.x, sp.y + sp.h * 0.5, facadeZ);
      churchGroup.add(spire);
    });

    // Weathered mossy accent ledges for lush ancient atmosphere
    [
      [-7.2, 7.1, 4.2],
      [6.4, 7.1, 3.6],
      [-9.8, 21.2, 2.4],
      [9.8, 17.8, 2.4],
    ].forEach(([mx, my, mw]) => {
      const moss = new THREE.Mesh(new THREE.BoxGeometry(mw, 0.55, wallT + 0.5), mossStoneMat);
      moss.position.set(mx, my, facadeZ);
      churchGroup.add(moss);
    });

    // 3. Ruined Side Walls with Arched Openings + Interior Nave Columns + Overhead Broken Vault Ribs
    [-10.4, 10.4].forEach((sx, sideIdx) => {
      const sideSections = [
        { z: 9.2, l: 8.4, h: 11.4 },
        { z: 0.4, l: 6.2, h: 8.6 },
        { z: -9.6, l: 8.8, h: 10.2 },
      ];
      sideSections.forEach((sec, secIdx) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(1.1, sec.h, sec.l), darkStoneMat);
        wall.position.set(sx, sec.h * 0.5, sec.z);
        wall.castShadow = true;
        wall.receiveShadow = true;
        churchGroup.add(wall);
        addChurchCollider(`side_${sideIdx}_${secIdx}`, sx, sec.z, 0.6, sec.h, sec.l * 0.5);
      });
      // Moss cap along ruined side walls
      const mossStrip = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.5, 6.4), mossStoneMat);
      mossStrip.position.set(sx, 8.75, 0.4);
      churchGroup.add(mossStrip);
    });

    // Interior Gothic stone columns & broken ribbed arches spanning the nave
    const colZList = [6.5, -1.5, -9.5];
    colZList.forEach((czLocal, ci) => {
      [-6.8, 6.8].forEach((cxLocal, si) => {
        const colH = ci === 1 ? 11.5 : 13.8;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, colH, 10), trimStoneMat);
        col.position.set(cxLocal, colH * 0.5, czLocal);
        col.castShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 1.75), mossStoneMat);
        cap.position.set(cxLocal, colH, czLocal);
        churchGroup.add(col, cap);

        const [wx, wz] = toWorldXZ(cxLocal, czLocal);
        this.registerStaticCollider({ id: `dc_col_${ci}_${si}`, x: wx, y: baseY, z: wz, radius: 0.78, height: colH });

        // Broken curved vault rib jutting inward overhead
        const rib = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.65, 0.65), darkStoneMat);
        rib.position.set(cxLocal * 0.68, colH + 1.35, czLocal);
        rib.rotation.z = cxLocal < 0 ? 0.55 : -0.55;
        churchGroup.add(rib);
      });
    });

    // Ruined Rear Sanctuary Apse Wall & Ancient Altar
    const backWallL = new THREE.Mesh(new THREE.BoxGeometry(7.2, 13.5, 1.3), darkStoneMat);
    backWallL.position.set(-6.8, 6.75, -14.2);
    const backWallR = new THREE.Mesh(new THREE.BoxGeometry(7.2, 11.0, 1.3), darkStoneMat);
    backWallR.position.set(6.8, 5.5, -14.2);
    churchGroup.add(backWallL, backWallR);
    addChurchCollider('back_l', -6.8, -14.2, 3.6, 14, 0.65);
    addChurchCollider('back_r', 6.8, -14.2, 3.6, 14, 0.65);
    addGothicWindowFrame(churchGroup, 0, 2.2, -14.2, 5.8, 9.8, 1.3, true);

    const altarDais = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.7, 4.4), trimStoneMat);
    altarDais.position.set(0, 0.35, -10.8);
    const altarSlab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.15, 1.6), darkStoneMat);
    altarSlab.position.set(0, 1.25, -11.1);
    churchGroup.add(altarDais, altarSlab);

    this.addSceneObj(churchGroup);

    // 4. Glowing Cyan Winged Eagle Fast-Travel Statue (matching Image 5!)
    const statX = -190;
    const statZ = -678;
    const statGroup = new THREE.Group();
    statGroup.position.set(statX, baseY, statZ);

    const marbleMat = new THREE.MeshStandardMaterial({
      color: 0xe2f2f8,
      emissive: 0x0e7490,
      emissiveIntensity: 0.28,
      roughness: 0.32,
      metalness: 0.12,
    });
    const cyanGlowMat = new THREE.MeshBasicMaterial({
      color: 0x38f2ff,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cyanRingMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.85,
    });

    const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.5, 0.65, 12), marbleMat);
    pedBase.position.y = 0.32;
    const pedTier = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 0.65, 12), marbleMat);
    pedTier.position.y = 0.95;
    const pedColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.25, 4.2, 10), marbleMat);
    pedColumn.position.y = 3.3;
    statGroup.add(pedBase, pedTier, pedColumn);

    // Sculpted Outstretched Winged Eagle Statue
    const eagleBody = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.4, 8), marbleMat);
    eagleBody.position.set(0, 6.2, 0);
    eagleBody.rotation.x = 0.15;
    const eagleHead = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), marbleMat);
    eagleHead.position.set(0, 7.35, 0.22);
    const eagleBeak = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 6), marbleMat);
    eagleBeak.rotation.x = Math.PI * 0.52;
    eagleBeak.position.set(0, 7.28, 0.68);
    statGroup.add(eagleBody, eagleHead, eagleBeak);

    [-1, 1].forEach((side) => {
      const wingMain = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.45, 0.28), marbleMat);
      wingMain.position.set(side * 2.05, 6.75, -0.1);
      wingMain.rotation.z = side * 0.48;
      wingMain.rotation.y = side * -0.15;
      const wingTip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.92, 0.2), marbleMat);
      wingTip.position.set(side * 4.2, 8.2, -0.35);
      wingTip.rotation.z = side * 0.72;
      statGroup.add(wingMain, wingTip);
    });

    // Vertical luminous cyan aura pillar & swirling energy rings
    const auraBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.35, 11.5, 14, 1, true), cyanGlowMat);
    auraBeam.position.y = 5.8;
    statGroup.add(auraBeam);

    const ringGeo = new THREE.TorusGeometry(2.65, 0.09, 6, 28);
    [2.4, 5.2, 7.8].forEach((ry, ri) => {
      const ring = new THREE.Mesh(ringGeo, cyanRingMat);
      ring.rotation.x = Math.PI * 0.5 + (ri % 2 === 0 ? 0.28 : -0.32);
      ring.position.y = ry;
      ring.userData.baseY = ry;
      statGroup.add(ring);
      this.churchAuraRings.push(ring);
    });

    this.addSceneObj(statGroup);
    this.registerStaticCollider({ id: 'dc_eagle_statue', x: statX, y: baseY, z: statZ, radius: 2.3, height: 8.5 });

    // 5. Massive Diagonal Tilted Layered Rock Monolith / Spire (Images 4 & 5!)
    const monolithGroup = new THREE.Group();
    monolithGroup.position.set(CX - 32, baseY - 1.5, CZ - 37);
    monolithGroup.rotation.y = -0.38;

    // Craggy rock base anchored solidly into the plateau (shared geometry for fast GPU batching)
    const baseCliffGeo = new THREE.DodecahedronGeometry(1, 0);
    const baseCliffConfigs: [number, number, number, number, number, number][] = [
      [0, 6, 0, 22, 16, 16],
      [-14, 5, 6, 14, 12, 12],
      [12, 4, -5, 16, 10, 12],
      [-6, 12, -4, 15, 14, 12],
    ];
    baseCliffConfigs.forEach(([bx, by, bz, sx, sy, sz], idx) => {
      const rock = new THREE.Mesh(baseCliffGeo, idx % 2 === 0 ? cliffRockMat : cliffStrataMat);
      rock.position.set(bx, by, bz);
      rock.scale.set(sx, sy, sz);
      rock.receiveShadow = true;
      monolithGroup.add(rock);
    });

    // 8 tilted layered diagonal rock slabs jutting ~72m high into the sky!
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const slabW = THREE.MathUtils.lerp(24, 6.5, t);
      const slabH = THREE.MathUtils.lerp(13, 3.6, t);
      const slabD = THREE.MathUtils.lerp(15, 4.2, t);
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(slabW, slabH, slabD),
        i % 2 === 0 ? cliffRockMat : cliffStrataMat
      );
      slab.position.set(-t * 58, 12 + t * 44, (i % 3 - 1) * 1.6);
      slab.rotation.z = -0.62 - (i % 2) * 0.04;
      slab.rotation.y = (i % 3 - 1) * 0.06;
      slab.castShadow = true;
      slab.receiveShadow = true;
      monolithGroup.add(slab);
    }

    // Secondary dramatic lower jutting rock finger (parallel ledge seen in Image 4)
    const lowerFinger = new THREE.Mesh(new THREE.BoxGeometry(48, 8.5, 9.5), cliffStrataMat);
    lowerFinger.position.set(-16, 22, 6.5);
    lowerFinger.rotation.z = -0.58;
    monolithGroup.add(lowerFinger);

    this.addSceneObj(monolithGroup);
    // Solid full-coverage colliders covering the entire monolith base AND outer jutting rock wings (prevents walking inside!)
    this.registerStaticCollider({ id: 'dc_monolith_base', x: CX - 32, y: baseY - 2, z: CZ - 37, radius: 19, height: 34 });
    const monoCos = Math.cos(-0.38);
    const monoSin = Math.sin(-0.38);
    [
      [-14, 6, 13.5, 28],
      [12, -5, 14, 24],
      [-22, 0, 11.5, 32],
      [-34, 1, 9.5, 36],
      [-46, 2, 7.8, 38],
      [-16, 6.5, 10.5, 28],
    ].forEach(([lx, lz, rad, h], idx) => {
      const wx = CX - 32 + lx * monoCos + lz * monoSin;
      const wz = CZ - 37 - lx * monoSin + lz * monoCos;
      this.registerStaticCollider({ id: `dc_monolith_wing_${idx}`, x: wx, y: baseY - 2, z: wz, radius: rad, height: h });
    });
    this.addOrientedBuildingBox('dc_monolith_box_main', CX - 32, baseY - 2, CZ - 37, 22, 26, 12.5, -0.38);

    // Secondary angled background pinnacle south-west of church (Image 5 left spire)
    const secSpire = new THREE.Group();
    secSpire.position.set(CX - 35, baseY - 2, CZ + 63);
    for (let i = 0; i < 4; i++) {
      const s = 1 - i * 0.18;
      const rock = new THREE.Mesh(
        new THREE.BoxGeometry(14 * s, 11 * s, 10 * s),
        i % 2 === 0 ? cliffRockMat : cliffStrataMat
      );
      rock.position.set(-i * 10, 6 + i * 11, i * 1.5);
      rock.rotation.z = -0.52;
      rock.receiveShadow = true;
      secSpire.add(rock);
    }
    this.addSceneObj(secSpire);
    // Solid colliders along the base and lower stepped ledges of the secondary spire
    this.registerStaticCollider({ id: 'dc_sec_spire', x: CX - 35, y: baseY - 2, z: CZ + 63, radius: 10.5, height: 24 });
    this.registerStaticCollider({ id: 'dc_sec_spire_step1', x: CX - 45, y: baseY - 2, z: CZ + 64.5, radius: 8.5, height: 24 });
    this.addOrientedBuildingBox('dc_sec_spire_box', CX - 38, baseY - 2, CZ + 63.5, 11, 20, 7.5, 0);

    // 5b. Ancient Carved Sandstone Temple Wall, Ruin Pillars, Autumn Grove, Sunflowers & Cascade
    // Placed right on the bare western Desolate Church ridge (Image 2 -> Images 3 & 4!)
    {
      const wallX = CX - 92;
      const wallZ = CZ + 8;
      const ridgeGroundY = Math.max(10.5, this.getGroundHeight(wallX, wallZ));
      const templeTex = getCarvedTempleTexture();
      templeTex.repeat.set(3.4, 1.35);
      const templeBump = getCarvedTempleBumpTexture();
      templeBump.repeat.set(3.4, 1.35);

      const carvedWallMat = new THREE.MeshStandardMaterial({
        map: templeTex,
        bumpMap: templeBump,
        bumpScale: 0.48,
        color: 0xf1d4be,
        roughness: 0.82,
        metalness: 0.03,
      });
      const carvedTrimMat = new THREE.MeshStandardMaterial({
        map: templeTex,
        color: 0xe6c3a8,
        roughness: 0.84,
      });
      const canyonCliffMat = new THREE.MeshStandardMaterial({
        map: getRockAlbedoTexture(),
        bumpMap: getRockBumpTexture(),
        bumpScale: 0.44,
        color: 0xb6957f,
        roughness: 0.88,
      });
      const canyonSlateMat = new THREE.MeshStandardMaterial({
        map: getRockAlbedoTexture(),
        bumpMap: getRockBumpTexture(),
        bumpScale: 0.4,
        color: 0xc2b29f,
        roughness: 0.86,
      });

      const templeGroup = new THREE.Group();

      // Monumental Carved Sandstone Rampart Wall (facing East +X toward approaching players!)
      const mainWall = new THREE.Mesh(new THREE.BoxGeometry(8.5, 29, 64), carvedWallMat);
      mainWall.position.set(wallX - 4, ridgeGroundY + 12.5, wallZ);
      mainWall.receiveShadow = true;
      templeGroup.add(mainWall);
      this.addOrientedBuildingBox('dc_temple_main_wall', wallX - 4, ridgeGroundY - 2, wallZ, 4.6, 32, 32.5, 0);

      // Stepped ornate crowning cornice & mid-wall frieze bands
      const corniceTop = new THREE.Mesh(new THREE.BoxGeometry(11.2, 2.8, 67), carvedTrimMat);
      corniceTop.position.set(wallX - 3.4, ridgeGroundY + 26.8, wallZ);
      const lowerPlinth = new THREE.Mesh(new THREE.BoxGeometry(10.8, 3.2, 66), carvedTrimMat);
      lowerPlinth.position.set(wallX - 3.4, ridgeGroundY + 0.8, wallZ);
      const midFrieze = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.45, 65), carvedTrimMat);
      midFrieze.position.set(wallX - 3.6, ridgeGroundY + 13.8, wallZ);
      templeGroup.add(corniceTop, lowerPlinth, midFrieze);

      // Recessed Grand Portal Archway & Carved Pilasters flanking center
      const portalL = new THREE.Mesh(new THREE.BoxGeometry(5.2, 12.5, 5.4), carvedTrimMat);
      portalL.position.set(wallX + 2.2, ridgeGroundY + 5.8, wallZ - 6.8);
      const portalR = new THREE.Mesh(new THREE.BoxGeometry(5.2, 12.5, 5.4), carvedTrimMat);
      portalR.position.set(wallX + 2.2, ridgeGroundY + 5.8, wallZ + 6.8);
      const portalLintel = new THREE.Mesh(new THREE.BoxGeometry(6.0, 3.2, 19.8), carvedTrimMat);
      portalLintel.position.set(wallX + 2.2, ridgeGroundY + 13.2, wallZ);
      templeGroup.add(portalL, portalR, portalLintel);
      this.addOrientedBuildingBox('dc_temple_portal_l', wallX + 2.2, ridgeGroundY - 2, wallZ - 6.8, 2.7, 15, 2.8, 0);
      this.addOrientedBuildingBox('dc_temple_portal_r', wallX + 2.2, ridgeGroundY - 2, wallZ + 6.8, 2.7, 15, 2.8, 0);

      // Sunlit Canyon Terrace Floor directly in front of the temple archway
      const terrace = new THREE.Mesh(new THREE.BoxGeometry(22, 0.9, 32), carvedTrimMat);
      terrace.position.set(wallX + 11.5, ridgeGroundY - 0.15, wallZ);
      terrace.receiveShadow = true;
      templeGroup.add(terrace);

      // Craggy Warm Sandstone Cliffs crowning top & flanking both sides (Image 3 & Image 4 silhouette!)
      const cragGeo = new THREE.DodecahedronGeometry(1, 1);
      [
        [-9, 29, -20, 13, 9, 12],
        [-8, 30, 0, 11, 8, 14],
        [-9, 29, 22, 14, 9.5, 13],
        [-4, 15, -39, 13, 19, 13],
        [-3, 16, 40, 14, 21, 14],
        [10, 8, -44, 11, 12, 10],
        [11, 9, 44, 12, 13, 11],
      ].forEach(([ox, oy, oz, sx, sy, sz], idx) => {
        const crag = new THREE.Mesh(cragGeo, idx % 2 === 0 ? canyonCliffMat : canyonSlateMat);
        crag.position.set(wallX + ox, ridgeGroundY + oy, wallZ + oz);
        crag.scale.set(sx, sy, sz);
        crag.rotation.set(idx * 0.18, idx * 0.65, 0.08);
        crag.receiveShadow = true;
        templeGroup.add(crag);
        if (oy < 20) {
          this.registerStaticCollider({
            id: `dc_temple_cliff_${idx}`,
            x: wallX + ox,
            y: ridgeGroundY - 2,
            z: wallZ + oz,
            radius: Math.max(sx, sz) * 0.72,
            height: sy * 1.4,
          });
        }
      });

      // Lightweight crystalline cliff waterfall & shallow turquoise stone pool on South flank (Image 4!)
      const wfX = wallX + 6;
      const wfZ = wallZ + 33;
      const wfMat = new THREE.MeshBasicMaterial({
        color: 0xdff6ff,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const wfStream = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 22), wfMat);
      wfStream.position.set(wfX + 2.5, ridgeGroundY + 9.5, wfZ);
      wfStream.rotation.y = Math.PI * 0.42;
      wfStream.rotation.x = -0.18;
      const poolMesh = new THREE.Mesh(
        new THREE.CircleGeometry(7.2, 16),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72 })
      );
      poolMesh.rotation.x = -Math.PI / 2;
      poolMesh.position.set(wfX + 7, this.getGroundHeight(wfX + 7, wfZ) + 0.16, wfZ);
      templeGroup.add(wfStream, poolMesh);

      // Weathered Broken Fluted Foreground Temple Pillars framing the approach (Image 3!)
      const ruPillars: [number, number, number][] = [
        [16, -18, 12.2],
        [16, 18, 9.8],
        [28, -14, 6.8],
        [28, 14, 8.2],
        [39, -9, 4.4],
        [39, 9, 5.6],
      ];
      ruPillars.forEach(([ox, oz, ph], idx) => {
        const px = wallX + ox;
        const pz = wallZ + oz;
        const py = this.getGroundHeight(px, pz);
        const pMesh = new THREE.Mesh(new THREE.BoxGeometry(2.6, ph, 2.6), carvedTrimMat);
        pMesh.position.set(px, py + ph * 0.5 - 0.3, pz);
        pMesh.rotation.y = (idx % 2) * 0.12;
        pMesh.receiveShadow = true;
        templeGroup.add(pMesh);
        this.registerStaticCollider({ id: `dc_temple_pillar_${idx}`, x: px, y: py, z: pz, radius: 1.55, height: ph });
      });

      // Instanced Golden, Burnt-Orange & Lush Green Autumn Trees crowning the cliffs & bare ridge (Image 4!)
      const tgCount = 46;
      const tgTrunkGeo = new THREE.CylinderGeometry(0.32, 0.56, 4.8, 6);
      const tgTrunkMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x6b472c, roughness: 0.92 });
      const tgCanopyGeo = new THREE.DodecahedronGeometry(1, 0);
      const tgCanopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
      const tgTrunks = new THREE.InstancedMesh(tgTrunkGeo, tgTrunkMat, tgCount);
      const tgCrowns = new THREE.InstancedMesh(tgCanopyGeo, tgCanopyMat, tgCount);
      const tgDummy = new THREE.Object3D();
      const tgPalette = [
        new THREE.Color(0xf59e0b), // golden yellow
        new THREE.Color(0xea580c), // bright autumn orange
        new THREE.Color(0xd97706), // amber gold
        new THREE.Color(0x4d7c0f), // sunlit olive green
        new THREE.Color(0x16a34a), // vibrant emerald green
      ];
      let tgPlaced = 0;
      // Top-of-cliff crown trees (14)
      for (let i = 0; i < 14; i++) {
        const tz = wallZ - 38 + i * 5.9;
        const tx = wallX - 8 + (i % 2 === 0 ? -2.2 : 1.5);
        const ty = ridgeGroundY + 31.5 + (i % 3) * 1.4;
        const sc = 1.05 + (i % 3) * 0.22;
        tgDummy.position.set(tx, ty + 2.0 * sc, tz);
        tgDummy.rotation.set(0, i * 1.1, 0);
        tgDummy.scale.setScalar(sc);
        tgDummy.updateMatrix();
        tgTrunks.setMatrixAt(tgPlaced, tgDummy.matrix);
        tgDummy.position.set(tx, ty + 5.8 * sc, tz);
        tgDummy.scale.set(4.1 * sc, 3.2 * sc, 4.0 * sc);
        tgDummy.updateMatrix();
        tgCrowns.setMatrixAt(tgPlaced, tgDummy.matrix);
        tgCrowns.setColorAt(tgPlaced, tgPalette[i % tgPalette.length]);
        tgPlaced++;
      }
      // Hillside framing grove covering the previously bare slope in Image 2 (32)
      for (let i = 0; i < 32; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const row = Math.floor(i / 2);
        const tx = wallX + 12 + row * 4.4;
        const tz = wallZ + side * (22 + (row % 4) * 7.5 + (i % 3) * 2.2);
        const ty = this.getGroundHeight(tx, tz);
        const sc = 0.88 + (i % 4) * 0.16;
        tgDummy.position.set(tx, ty + 2.1 * sc, tz);
        tgDummy.rotation.set(0, i * 0.9, 0);
        tgDummy.scale.setScalar(sc);
        tgDummy.updateMatrix();
        tgTrunks.setMatrixAt(tgPlaced, tgDummy.matrix);
        tgDummy.position.set(tx, ty + 5.6 * sc, tz);
        tgDummy.scale.set(3.8 * sc, 3.0 * sc, 3.7 * sc);
        tgDummy.updateMatrix();
        tgCrowns.setMatrixAt(tgPlaced, tgDummy.matrix);
        tgCrowns.setColorAt(tgPlaced, tgPalette[(i + 1) % tgPalette.length]);
        tgPlaced++;
      }
      tgTrunks.count = tgPlaced;
      tgCrowns.count = tgPlaced;
      tgTrunks.instanceMatrix.needsUpdate = true;
      tgCrowns.instanceMatrix.needsUpdate = true;
      if (tgCrowns.instanceColor) tgCrowns.instanceColor.needsUpdate = true;
      templeGroup.add(tgTrunks, tgCrowns);

      // Instanced Bright Yellow Sunflowers & Orange Autumn Blossoms along the temple base (Image 3!)
      const flCount = 72;
      const flGeo = new THREE.ConeGeometry(0.46, 1.55, 5);
      const flMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
      const flInst = new THREE.InstancedMesh(flGeo, flMat, flCount);
      const colYellow = new THREE.Color(0xfacc15);
      const colOrange = new THREE.Color(0xf97316);
      const colGold = new THREE.Color(0xf59e0b);
      for (let i = 0; i < flCount; i++) {
        const fx = wallX + 6 + (i % 12) * 3.8 + ((i * 7) % 5) * 0.35;
        const fz = wallZ - 26 + Math.floor(i / 12) * 9.8 + ((i * 11) % 7) * 0.5;
        const fy = this.getGroundHeight(fx, fz);
        const fsc = 0.8 + (i % 4) * 0.22;
        tgDummy.position.set(fx, fy + 0.65 * fsc, fz);
        tgDummy.rotation.set(0.18, i * 0.8, 0.14);
        tgDummy.scale.setScalar(fsc);
        tgDummy.updateMatrix();
        flInst.setMatrixAt(i, tgDummy.matrix);
        flInst.setColorAt(i, i % 3 === 0 ? colOrange : i % 2 === 0 ? colYellow : colGold);
      }
      flInst.instanceMatrix.needsUpdate = true;
      if (flInst.instanceColor) flInst.instanceColor.needsUpdate = true;
      templeGroup.add(flInst);

      this.addSceneObj(templeGroup);
    }

    // 6. Rich Harvestable Metallic Ore Veins on the Raised Golden Autumn Ridge (Image 6!)
    const oreDarkMat = new THREE.MeshStandardMaterial({
      color: 0x3b3532,
      roughness: 0.72,
      metalness: 0.38,
    });
    const oreCopperMat = new THREE.MeshStandardMaterial({
      color: 0xb87333,
      emissive: 0x5c2d0c,
      emissiveIntensity: 0.18,
      roughness: 0.36,
      metalness: 0.72,
    });
    const oreCoords: [number, number][] = [
      [CX - 54, CZ + 24],
      [CX - 62, CZ + 18],
      [CX - 68, CZ + 30],
      [CX - 58, CZ + 6],
      [CX - 64, CZ + 22],
      [CX - 52, CZ - 6],
      [CX - 60, CZ - 16],
      [CX - 66, CZ - 2],
      [CX - 70, CZ - 14],
      [CX - 56, CZ - 22],
      [CX - 50, CZ - 18],
      [CX - 48, CZ + 14],
    ];
    const oreCoreGeo = new THREE.DodecahedronGeometry(1.45, 0);
    const oreVeinGeo = new THREE.DodecahedronGeometry(0.62, 0);
    oreCoords.forEach(([ox, oz], idx) => {
      const oy = this.getGroundHeight(ox, oz);
      const oreGroup = new THREE.Group();
      oreGroup.position.set(ox, oy, oz);
      const sc = 0.95 + (idx % 3) * 0.18;
      oreGroup.scale.setScalar(sc);

      const core = new THREE.Mesh(oreCoreGeo, oreDarkMat);
      core.position.y = 0.95;
      core.scale.set(1.15, 0.92, 1.0);
      core.castShadow = true;
      oreGroup.add(core);

      for (let v = 0; v < 4; v++) {
        const ang = (v / 4) * Math.PI * 2 + idx * 0.7;
        const vein = new THREE.Mesh(oreVeinGeo, oreCopperMat);
        vein.position.set(Math.cos(ang) * 0.95, 0.8 + (v % 2) * 0.45, Math.sin(ang) * 0.9);
        vein.rotation.set(v * 0.9, ang, 0.4);
        oreGroup.add(vein);
      }

      this.addSceneObj(oreGroup);
      const nodeId = `dc_rich_ore_${idx}`;
      this.registerHarvestNode({
        id: nodeId,
        name: 'Rich Copper Ore Vein',
        kind: 'stone',
        x: ox,
        y: oy,
        z: oz,
        hp: 90,
        maxHp: 90,
        cooldown: 0,
        shakeTimer: 0,
        radius: 1.55 * sc,
        mesh: oreGroup,
      });
      this.registerStaticCollider({
        id: nodeId,
        x: ox,
        y: oy,
        z: oz,
        radius: 1.4 * sc,
        height: 2.3 * sc,
      });
    });

    // 7. Instanced Autumn Forest (~130 Crimson, Burnt-Orange & Golden-Amber Trees) — ZERO LAG!
    const treePositions: { x: number; z: number; scale: number; rot: number; colIdx: number }[] = [];
    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const autumnPalette = [
      new THREE.Color(0xb91c1c),
      new THREE.Color(0xdc2626),
      new THREE.Color(0xea580c),
      new THREE.Color(0xd97706),
      new THREE.Color(0xf59e0b),
    ];
    for (let i = 0; i < 240 && treePositions.length < 130; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 30 + rand() * 88;
      const tx = CX + Math.cos(ang) * dist - 14;
      const tz = CZ + Math.sin(ang) * dist;
      // Keep church interior, front approach & eagle statue clear
      if (Math.abs(tx - CX) < 26 && Math.abs(tz - CZ) < 20) continue;
      if (Math.hypot(tx - statX, tz - statZ) < 12) continue;
      // Keep east approach road from Green Oasis open
      if (tx > CX + 18 && Math.abs(tz - CZ) < 16) continue;
      // Keep ore vein cluster tops clear
      if (oreCoords.some(([ox, oz]) => Math.hypot(tx - ox, tz - oz) < 6.5)) continue;
      // Keep monolith base center clear
      if (Math.hypot(tx - (CX - 32), tz - (CZ - 37)) < 17) continue;
      const gy = this.getGroundHeight(tx, tz);
      if (gy < 3.5) continue;
      treePositions.push({
        x: tx,
        z: tz,
        scale: 0.85 + rand() * 0.72,
        rot: rand() * Math.PI * 2,
        colIdx: Math.floor(rand() * autumnPalette.length),
      });
    }

    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.52, 5.4, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x5c3e2a, roughness: 0.92 });
    const canopyGeo = new THREE.IcosahedronGeometry(3.1, 1);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });

    const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const canopiesInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treePositions.length * 2);
    const dummy = new THREE.Object3D();

    treePositions.forEach((tp, idx) => {
      const gy = this.getGroundHeight(tp.x, tp.z);
      dummy.position.set(tp.x, gy + 2.6 * tp.scale, tp.z);
      dummy.rotation.set(0, tp.rot, 0);
      dummy.scale.setScalar(tp.scale);
      dummy.updateMatrix();
      trunksInst.setMatrixAt(idx, dummy.matrix);

      // Lower wide canopy
      dummy.position.set(tp.x, gy + 5.8 * tp.scale, tp.z);
      dummy.rotation.set(tp.rot * 0.5, tp.rot, 0);
      dummy.scale.set(1.12 * tp.scale, 0.82 * tp.scale, 1.08 * tp.scale);
      dummy.updateMatrix();
      canopiesInst.setMatrixAt(idx * 2, dummy.matrix);
      canopiesInst.setColorAt(idx * 2, autumnPalette[tp.colIdx]);

      // Upper crown tuft
      dummy.position.set(tp.x + Math.cos(tp.rot) * 0.45, gy + 7.9 * tp.scale, tp.z + Math.sin(tp.rot) * 0.45);
      dummy.scale.set(0.76 * tp.scale, 0.72 * tp.scale, 0.76 * tp.scale);
      dummy.updateMatrix();
      canopiesInst.setMatrixAt(idx * 2 + 1, dummy.matrix);
      canopiesInst.setColorAt(idx * 2 + 1, autumnPalette[(tp.colIdx + 1) % autumnPalette.length]);
    });
    trunksInst.instanceMatrix.needsUpdate = true;
    canopiesInst.instanceMatrix.needsUpdate = true;
    if (canopiesInst.instanceColor) canopiesInst.instanceColor.needsUpdate = true;
    this.addSceneObj(trunksInst);
    this.addSceneObj(canopiesInst);

    // 8. Instanced Scattered Mossy Boulders (~60 boulders, castShadow off for blazing FPS!)
    const boulderGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const boulderMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      color: 0xa29d93,
      roughness: 0.9,
    });
    const boulderCount = 60;
    const bouldersInst = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCount);
    bouldersInst.castShadow = false;
    bouldersInst.receiveShadow = true;
    for (let i = 0; i < boulderCount; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 20 + rand() * 88;
      const bx = CX + Math.cos(ang) * dist - 18;
      const bz = CZ + Math.sin(ang) * dist;
      const by = this.getGroundHeight(bx, bz);
      const bsc = 0.65 + rand() * 1.45;
      dummy.position.set(bx, by + bsc * 0.35, bz);
      dummy.rotation.set(rand() * 2, rand() * 3, rand() * 2);
      dummy.scale.set(bsc * 1.15, bsc * 0.68, bsc);
      dummy.updateMatrix();
      bouldersInst.setMatrixAt(i, dummy.matrix);
      this.registerStaticCollider({
        id: `dc_boulder_${i}`,
        x: bx,
        y: by - 0.8,
        z: bz,
        radius: bsc * 1.05,
        height: bsc * 1.4 + 1.2,
      });
    }
    bouldersInst.instanceMatrix.needsUpdate = true;
    this.addSceneObj(bouldersInst);

    // 9. Exploration Rewards: 3 Treasure Chests cleanly in open space (never clipping into monolith slabs!)
    this.spawnWorldChestDirect('chest_desolate_church_altar', CX - 10.6, baseY + 0.72, CZ);
    const ridgeChestX = CX - 79;
    const ridgeChestZ = CZ + 8;
    const ridgeTerraceY = Math.max(10.5, this.getGroundHeight(CX - 92, CZ + 8)) + 0.32;
    this.spawnWorldChestDirect(
      'chest_desolate_ore_ridge',
      ridgeChestX,
      Math.max(ridgeTerraceY, this.getGroundHeight(ridgeChestX, ridgeChestZ)),
      ridgeChestZ
    );
    const monoChestX = CX - 12;
    const monoChestZ = CZ - 16;
    this.spawnWorldChestDirect('chest_desolate_monolith', monoChestX, this.getGroundHeight(monoChestX, monoChestZ), monoChestZ);

    this.spawnGuideNpc(
      'guide_desolate_scholar',
      'Scholar Kaelen',
      'Ruins Explorer',
      CX + 16.5,
      baseY,
      CZ + 4.5,
      Math.PI * 0.5,
      0x9a3412,
      'These are the Desolate Church ruins beneath the Sky-Tilted Monolith. The golden ridge behind the church is packed with rich copper ore veins!',
      'Mine the copper ore veins on the western ridge and search the ruined altar for hidden treasure.',
      {
        villageName: 'Desolate Church',
        personality: 'scholar',
      }
    );
  }

  private getAistudio20Locations(): {
    id: string;
    name: string;
    archetype: 'hot_spring' | 'sky_island' | 'torii_shrine' | 'grotto' | 'obelisk' | 'resort_deck' | 'lagoon_steps' | 'watchtower' | 'outpost';
    x: number;
    z: number;
    tint: number;
  }[] {
    return [
      // 5 North
      { id: 'ai_n_frostmist_spring', name: 'Frostmist Hot Spring', archetype: 'hot_spring', x: 80, z: -860, tint: 0x22d3ee },
      { id: 'ai_n_skygarden_isle', name: 'Sky-Garden Floating Isle', archetype: 'sky_island', x: -420, z: -960, tint: 0x38bdf8 },
      { id: 'ai_n_kitsun_torii', name: 'Kitsun Blossom Shrine', archetype: 'torii_shrine', x: 310, z: -890, tint: 0xf472b6 },
      { id: 'ai_n_wolf_grotto', name: 'Mossy Wolf Grotto', archetype: 'grotto', x: -260, z: -1120, tint: 0x4ade80 },
      { id: 'ai_n_star_obelisk', name: 'Northern Star Obelisk', archetype: 'obelisk', x: 190, z: -1190, tint: 0x818cf8 },
      // 5 South
      { id: 'ai_s_coral_deck', name: 'Coral Resort Deck', archetype: 'resort_deck', x: 180, z: 420, tint: 0x06b6d4 },
      { id: 'ai_s_lagoon_steps', name: 'Lagoon Shrine Steps', archetype: 'lagoon_steps', x: -180, z: 460, tint: 0x34d399 },
      { id: 'ai_s_breeze_tower', name: 'Southern Breeze Watchtower', archetype: 'watchtower', x: 390, z: 560, tint: 0xf59e0b },
      { id: 'ai_s_amber_cove', name: 'Amber Camp Cove', archetype: 'outpost', x: -380, z: 590, tint: 0xea580c },
      { id: 'ai_s_palm_oasis', name: 'Sunlit Palm Oasis', archetype: 'hot_spring', x: 40, z: 740, tint: 0x2dd4bf },
      // 5 East
      { id: 'ai_e_azure_pier', name: 'Azure Pier Terrace', archetype: 'resort_deck', x: 520, z: -120, tint: 0x0ea5e9 },
      { id: 'ai_e_crimson_torii', name: 'Crimson Torii Overlook', archetype: 'torii_shrine', x: 590, z: 140, tint: 0xef4444 },
      { id: 'ai_e_emerald_grotto', name: 'Emerald Grotto Arch', archetype: 'grotto', x: 710, z: -340, tint: 0x10b981 },
      { id: 'ai_e_cloudspire_isle', name: 'Cloudspire Floating Isle', archetype: 'sky_island', x: 780, z: 180, tint: 0x7dd3fc },
      { id: 'ai_e_beacon_tower', name: 'East Ridge Beacon Tower', archetype: 'watchtower', x: 860, z: -90, tint: 0xfacc15 },
      // 5 West
      { id: 'ai_w_mist_spring', name: 'West Mist Hot Spring', archetype: 'hot_spring', x: -540, z: 140, tint: 0x67e8f9 },
      { id: 'ai_w_moonpetal_torii', name: 'Moonpetal Shrine Gate', archetype: 'torii_shrine', x: -620, z: -320, tint: 0xf9a8d4 },
      { id: 'ai_w_canyon_sky', name: 'Canyon Sky Sanctuary', archetype: 'sky_island', x: -710, z: -140, tint: 0xfdba74 },
      { id: 'ai_w_shadow_obelisk', name: 'Shadowfang Ruin Arch', archetype: 'obelisk', x: -640, z: 410, tint: 0xa855f7 },
      { id: 'ai_w_sunset_outpost', name: 'Sunset Timber Outpost', archetype: 'outpost', x: -820, z: 160, tint: 0xf97316 },
    ];
  }

  private aiSharedMats: {
    rockMat: THREE.MeshStandardMaterial;
    stoneMat: THREE.MeshStandardMaterial;
    woodMat: THREE.MeshStandardMaterial;
    toriiMat: THREE.MeshStandardMaterial;
    trunkGeo: THREE.CylinderGeometry;
    leafGeo: THREE.ConeGeometry;
  } | null = null;

  private buildAistudioLandmark(loc: {
    id: string;
    name: string;
    archetype: 'hot_spring' | 'sky_island' | 'torii_shrine' | 'grotto' | 'obelisk' | 'resort_deck' | 'lagoon_steps' | 'watchtower' | 'outpost';
    x: number;
    z: number;
    tint: number;
  }) {
    const gy = Math.max(0.8, this.getGroundHeight(loc.x, loc.z));
    const g = new THREE.Group();
    g.position.set(loc.x, gy, loc.z);

    if (!this.aiSharedMats) {
      this.aiSharedMats = {
        rockMat: new THREE.MeshStandardMaterial({ map: getRockAlbedoTexture(), color: 0x9b9286, roughness: 0.88 }),
        stoneMat: new THREE.MeshStandardMaterial({ map: getStoneRuinTexture(), color: 0x9aa0a6, roughness: 0.85 }),
        woodMat: new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x7c4d2b, roughness: 0.86 }),
        toriiMat: new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.58 }),
        trunkGeo: new THREE.CylinderGeometry(0.26, 0.45, 4.8, 6),
        leafGeo: new THREE.ConeGeometry(2.3, 5.2, 6),
      };
    }
    const { rockMat, stoneMat, woodMat, toriiMat, trunkGeo, leafGeo } = this.aiSharedMats;
    const glowMat = new THREE.MeshBasicMaterial({ color: loc.tint, transparent: true, opacity: 0.78 });
    const waterMat = new THREE.MeshStandardMaterial({
      color: loc.tint,
      emissive: loc.tint,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.78,
      roughness: 0.14,
    });

    if (loc.archetype === 'hot_spring') {
      const pool = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.6, 0.35, 18), waterMat);
      pool.position.y = 0.22;
      g.add(pool);
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const rx = Math.cos(ang) * 7.6;
        const rz = Math.sin(ang) * 7.6;
        const rim = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45 + (i % 3) * 0.4, 0), rockMat);
        rim.position.set(rx, 0.65, rz);
        rim.scale.set(1.25, 0.85, 1.0);
        g.add(rim);
        this.registerStaticCollider({
          id: `${loc.id}_rim_${i}`,
          x: loc.x + rx,
          y: gy - 0.6,
          z: loc.z + rz,
          radius: 1.55,
          height: 2.2,
        });
      }
      const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.8, 0.9), stoneMat);
      lantern.position.set(8.6, 1.4, -2.5);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), glowMat);
      lamp.position.set(8.6, 3.05, -2.5);
      g.add(lantern, lamp);
    } else if (loc.archetype === 'sky_island') {
      const floatH = 26;
      const baseRock = new THREE.Mesh(new THREE.ConeGeometry(14, 18, 8), rockMat);
      baseRock.rotation.x = Math.PI;
      baseRock.position.y = floatH - 9;
      const topDeck = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 13.5, 2.2, 10), new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.88 }));
      topDeck.position.y = floatH;
      const waterfall = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, floatH + 2, 8, 1, true), waterMat);
      waterfall.position.set(9.5, floatH * 0.5, 2);
      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(2.2, 0), glowMat);
      beacon.position.set(0, floatH + 5.2, 0);
      g.add(baseRock, topDeck, waterfall, beacon);
      // Updraft ring on the ground below so player can spot it easily
      const updraftRing = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.16, 6, 20), glowMat);
      updraftRing.rotation.x = Math.PI * 0.5;
      updraftRing.position.y = 0.55;
      g.add(updraftRing);
    } else if (loc.archetype === 'torii_shrine') {
      [-4.2, 4.2].forEach((px, pIdx) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 10.5, 10), toriiMat);
        post.position.set(px, 5.25, 0);
        g.add(post);
        this.registerStaticCollider({ id: `${loc.id}_torii_${pIdx}`, x: loc.x + px, y: gy - 0.5, z: loc.z, radius: 0.82, height: 11 });
      });
      const beamTop = new THREE.Mesh(new THREE.BoxGeometry(13.2, 1.15, 1.1), toriiMat);
      beamTop.position.set(0, 10.5, 0);
      const beamMid = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.78, 0.85), toriiMat);
      beamMid.position.set(0, 8.2, 0);
      const shrinePed = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.8, 3.8), stoneMat);
      shrinePed.position.set(0, 0.9, -10);
      this.registerBuildingBox({ id: `${loc.id}_ped`, x: loc.x, y: gy - 0.4, z: loc.z - 10, halfW: 2.0, height: 2.4, halfD: 2.0, rotY: 0 });
      const shrineOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), glowMat);
      shrineOrb.position.set(0, 3.1, -10);
      g.add(beamTop, beamMid, shrinePed, shrineOrb);
    } else if (loc.archetype === 'grotto') {
      const archL = new THREE.Mesh(new THREE.DodecahedronGeometry(6.5, 0), rockMat);
      archL.position.set(-7.5, 5.5, 0);
      archL.scale.set(0.95, 1.5, 1.1);
      const archR = new THREE.Mesh(new THREE.DodecahedronGeometry(6.5, 0), rockMat);
      archR.position.set(7.5, 5.5, 0);
      archR.scale.set(0.95, 1.5, 1.1);
      this.registerStaticCollider({ id: `${loc.id}_archL`, x: loc.x - 7.5, y: gy - 1.0, z: loc.z, radius: 5.5, height: 14 });
      this.registerStaticCollider({ id: `${loc.id}_archR`, x: loc.x + 7.5, y: gy - 1.0, z: loc.z, radius: 5.5, height: 14 });
      const archTop = new THREE.Mesh(new THREE.BoxGeometry(16.5, 4.2, 8.5), rockMat);
      archTop.position.set(0, 11.2, 0);
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 10.5), waterMat);
      fall.position.set(0, 5.2, -3.2);
      const pool = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 0.3, 16), waterMat);
      pool.position.set(0, 0.2, 1.5);
      g.add(archL, archR, archTop, fall, pool);
    } else if (loc.archetype === 'obelisk') {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.2, 1.4, 8), stoneMat);
      ped.position.y = 0.7;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 2.2, 17, 6), stoneMat);
      shaft.position.y = 9.5;
      const crown = new THREE.Mesh(new THREE.OctahedronGeometry(1.65, 0), glowMat);
      crown.position.y = 19.6;
      g.add(ped, shaft, crown);
      for (let p = 0; p < 4; p++) {
        const a = (p / 4) * Math.PI * 2 + Math.PI * 0.25;
        const px = Math.cos(a) * 8.5;
        const pz = Math.sin(a) * 8.5;
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.8, 1.4), stoneMat);
        pillar.position.set(px, 2.9, pz);
        g.add(pillar);
        this.registerStaticCollider({ id: `${loc.id}_ob_p_${p}`, x: loc.x + px, y: gy - 0.5, z: loc.z + pz, radius: 1.0, height: 6.4 });
      }
      this.registerStaticCollider({ id: `${loc.id}_ob`, x: loc.x, y: gy - 0.5, z: loc.z, radius: 3.4, height: 18 });
    } else if (loc.archetype === 'resort_deck') {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(18, 0.7, 14), woodMat);
      deck.position.y = 1.4;
      [-7.5, 7.5].forEach((px) => {
        [-5.5, 5.5].forEach((pz) => {
          const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 3.2, 6), woodMat);
          stilt.position.set(px, 0.2, pz);
          g.add(stilt);
        });
      });
      const roof = new THREE.Mesh(new THREE.ConeGeometry(6.8, 3.8, 4), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 }));
      roof.position.set(0, 6.2, -1);
      roof.rotation.y = Math.PI * 0.25;
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), glowMat);
      beacon.position.set(6.5, 3.0, 5.5);
      g.add(deck, roof, beacon);
    } else if (loc.archetype === 'lagoon_steps') {
      for (let st = 0; st < 5; st++) {
        const w = 14 - st * 1.4;
        const d = 10 - st * 1.1;
        const step = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, d), stoneMat);
        step.position.set(0, 0.45 + st * 0.85, -st * 1.1);
        g.add(step);
        this.registerWalkableDeck({
          x: loc.x,
          z: loc.z - st * 1.1,
          halfW: w * 0.5,
          halfD: d * 0.5,
          rotY: 0,
          startY: gy + 0.9 + st * 0.85,
          endY: gy + 0.9 + st * 0.85,
        });
      }
      const idol = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 4.8, 8), stoneMat);
      idol.position.set(0, 6.6, -4.4);
      this.registerStaticCollider({ id: `${loc.id}_idol`, x: loc.x, y: gy + 3.8, z: loc.z - 4.4, radius: 1.5, height: 5.5 });
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), glowMat);
      crystal.position.set(0, 10.1, -4.4);
      g.add(idol, crystal);
    } else if (loc.archetype === 'watchtower') {
      const legs: [number, number][] = [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]];
      legs.forEach(([lx, lz], lIdx) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 12.5, 6), woodMat);
        leg.position.set(lx, 6.25, lz);
        g.add(leg);
        this.registerStaticCollider({ id: `${loc.id}_wt_${lIdx}`, x: loc.x + lx, y: gy - 0.5, z: loc.z + lz, radius: 0.65, height: 13 });
      });
      const plat = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.65, 7.2), woodMat);
      plat.position.y = 11.2;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 3.6, 4), stoneMat);
      roof.position.y = 15.2;
      roof.rotation.y = Math.PI * 0.25;
      const fire = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), glowMat);
      fire.position.y = 12.4;
      g.add(plat, roof, fire);
    } else {
      // 'outpost'
      const tent = new THREE.Mesh(new THREE.ConeGeometry(4.6, 4.2, 4), new THREE.MeshStandardMaterial({ color: loc.tint, roughness: 0.78 }));
      tent.position.set(-4.5, 2.1, -2.5);
      tent.rotation.y = Math.PI * 0.25;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(11, 0.45, 9), woodMat);
      deck.position.set(2.5, 0.22, 1.5);
      const firePit = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.35, 6, 10), rockMat);
      firePit.rotation.x = Math.PI * 0.5;
      firePit.position.set(2.5, 0.55, 1.5);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.6, 6), glowMat);
      flame.position.set(2.5, 1.25, 1.5);
      g.add(tent, deck, firePit, flame);
    }

    // Shared InstancedMesh ring of 10 lush themed trees around every new location (ultra-fast 2 draw calls!)
    const treeCount = 10;
    const leafMat = new THREE.MeshStandardMaterial({ color: loc.tint, roughness: 0.82 });
    const trunksInst = new THREE.InstancedMesh(trunkGeo, woodMat, treeCount);
    const leavesInst = new THREE.InstancedMesh(leafGeo, leafMat, treeCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < treeCount; i++) {
      const ang = (i / treeCount) * Math.PI * 2 + (loc.x * 0.01);
      const dist = 16 + (i % 3) * 7.5;
      const wx = loc.x + Math.cos(ang) * dist;
      const wz = loc.z + Math.sin(ang) * dist;
      const ly = this.getGroundHeight(wx, wz) - gy;
      const sc = 0.85 + (i % 4) * 0.16;
      dummy.position.set(Math.cos(ang) * dist, ly + 2.4 * sc, Math.sin(ang) * dist);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      trunksInst.setMatrixAt(i, dummy.matrix);
      dummy.position.y = ly + 5.8 * sc;
      dummy.updateMatrix();
      leavesInst.setMatrixAt(i, dummy.matrix);
    }
    trunksInst.instanceMatrix.needsUpdate = true;
    leavesInst.instanceMatrix.needsUpdate = true;
    g.add(trunksInst, leavesInst);

    this.addSceneObj(g);
    this.spawnWorldChestDirect(`chest_${loc.id}`, loc.x + 5.5, gy + 0.15, loc.z + 4.5);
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
    // Solid collider covering the entire ranch barn & closed barn door
    this.addOrientedBuildingBox('waterfall_ranch_barn_solid', barnG.position.x, barnG.position.y, barnG.position.z, 5.85, 5.0, 4.05, 0.28, true);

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
      bumpScale: 0.45,
      color: 0xa19b94,
      roughness: 0.88,
    });
    const strataRockMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.42,
      color: 0xb8aa9c,
      roughness: 0.86,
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
      color: 0x525864,
      roughness: 0.8,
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
      color: 0x525864,
      roughness: 0.82,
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

  /**
   * IMAGE 3: South Twin Falls Waterfall Canyon, Mirror Lake (-40, 620) & Lighthouse/Boathouse (65, 650).
   * Uses InstancedMesh for sculpted grey boulders & vibrant golden/chartreuse/emerald autumn trees (blazing fast FPS).
   */
  private buildSouthTwinFallsAndLighthouse() {
    const cx = SOUTH_FALLS_LAKE_X;
    const cz = SOUTH_FALLS_LAKE_Z;
    const rockMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.42,
      color: 0x9aa0aa,
      roughness: 0.88,
    });
    const cliffGroup = new THREE.Group();

    // Sculpted layered granite boulder chute behind north edge of South Mirror Lake
    const chuteZ = cz - SOUTH_FALLS_LAKE_R + 4;
    const chuteBaseY = Math.max(0, this.getGroundHeight(cx, chuteZ));
    const boulderGeo = new THREE.DodecahedronGeometry(1, 1);
    const boulderData: [number, number, number, number, number, number, number][] = [
      [-28, 12, -16, 18, 16, 14, 0.2],
      [28, 13, -15, 19, 17, 14, -0.3],
      [-14, 21, -24, 15, 12, 13, 0.5],
      [14, 20, -24, 16, 13, 13, -0.4],
      [-34, 4, 2, 12, 7, 10, 0.8],
      [34, 4, 4, 13, 8, 11, -0.7],
      [-20, 6, -4, 9, 9, 8, 0.1],
      [20, 6, -4, 9.5, 9, 8, -0.15],
      [0, 26, -30, 24, 10, 14, 0.05],
    ];
    const boulderInst = new THREE.InstancedMesh(boulderGeo, rockMat, boulderData.length);
    const dummy = new THREE.Object3D();
    boulderData.forEach(([ox, oy, oz, sx, sy, sz, ry], idx) => {
      dummy.position.set(cx + ox, chuteBaseY + oy - 4, chuteZ + oz);
      dummy.rotation.set(idx * 0.18, ry, idx * 0.09);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      boulderInst.setMatrixAt(idx, dummy.matrix);
      this.registerStaticCollider({
        id: `south_chute_boulder_${idx}`,
        x: cx + ox,
        y: chuteBaseY + oy - 4 - sy,
        z: chuteZ + oz,
        radius: Math.max(sx, sz) * 0.72,
        height: sy * 2.1,
      });
    });
    boulderInst.receiveShadow = true;
    cliffGroup.add(boulderInst);

    // Animated Translucent White-Cyan Rushing Waterfall Chute pouring into Twin Falls Mirror Lake
    const wfSheetMat = new THREE.MeshBasicMaterial({
      color: 0xd9f6ff,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const wfCyanMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const streakGeo = new THREE.BoxGeometry(2.6, 4.2, 0.6);

    [-6.5, 6.5].forEach((wfOffX) => {
      const topY = chuteBaseY + 24.5;
      const dropH = 26.5;
      const wfX = cx + wfOffX;
      const wfZ = chuteZ - 2;

      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(11.5, dropH + 2, 1, 1), wfCyanMat);
      sheet.position.set(wfX, topY - dropH * 0.5, wfZ + 1.4);
      sheet.rotation.x = -0.34;
      cliffGroup.add(sheet);

      const coreSheet = new THREE.Mesh(new THREE.PlaneGeometry(7.2, dropH + 1, 1, 1), wfSheetMat);
      coreSheet.position.set(wfX, topY - dropH * 0.5, wfZ + 1.75);
      coreSheet.rotation.x = -0.34;
      cliffGroup.add(coreSheet);

      const streaks: THREE.Mesh[] = [];
      for (let s = 0; s < 5; s++) {
        const st = new THREE.Mesh(streakGeo, foamMat);
        st.position.set(wfX + (s - 2) * 1.9, topY - (s / 5) * dropH, wfZ + 2.6);
        st.rotation.x = -0.34;
        cliffGroup.add(st);
        streaks.push(st);
      }

      const foam = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 9.2, 0.6, 12), foamMat);
      foam.position.set(wfX, 0.05, wfZ + 6.4);
      cliffGroup.add(foam);

      const ringGeo = new THREE.RingGeometry(6.8, 8.1, 18);
      ringGeo.rotateX(-Math.PI / 2);
      const ringA = new THREE.Mesh(ringGeo, wfSheetMat);
      ringA.position.set(wfX, 0.14, wfZ + 6.8);
      const ringB = new THREE.Mesh(ringGeo, wfCyanMat);
      ringB.position.set(wfX, 0.12, wfZ + 6.8);
      cliffGroup.add(ringA, ringB);

      this.westernWaterfalls.push({ streaks, foam, ringA, ringB, topY, dropH });
    });

    // Vibrant Autumn Broadleaf Trees flanking the waterfall (golden-amber, chartreuse-yellow, emerald-green — Image 3)
    const trunkMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x5c3e2a, roughness: 0.9 });
    const leafGeo = new THREE.DodecahedronGeometry(1, 1);
    const trunkGeo = new THREE.CylinderGeometry(0.45, 0.72, 6.2, 6);
    const treeSpecs: [number, number, number, number][] = [
      [-26, chuteZ - 14, 1.35, 0xf59e0b], // Bright golden-amber left hero tree
      [-38, chuteZ - 4, 1.15, 0xd97706],
      [-46, chuteZ + 22, 1.05, 0x3f9b3d], // Emerald green
      [26, chuteZ - 14, 1.3, 0xeab308], // Chartreuse-yellow right hero tree
      [38, chuteZ - 6, 1.2, 0xea580c], // Burnt orange
      [48, chuteZ + 18, 1.1, 0x4ca644],
      [-14, chuteZ - 26, 1.25, 0xf97316],
      [14, chuteZ - 28, 1.2, 0xfacc15],
      [0, chuteZ - 32, 1.4, 0xd97706],
      [-64, cz - 10, 1.1, 0x4ca644],
      [-74, cz + 28, 1.15, 0xf59e0b],
      [62, cz - 18, 1.1, 0x65a30d],
    ];
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpecs.length);
    const canopyInst = new THREE.InstancedMesh(
      leafGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }),
      treeSpecs.length * 2
    );
    const colTmp = new THREE.Color();
    treeSpecs.forEach(([ox, tz, sc, hex], i) => {
      const tx = cx + ox;
      const ty = Math.max(0.8, this.getGroundHeight(tx, tz));
      dummy.position.set(tx, ty + 2.8 * sc, tz);
      dummy.rotation.set(0, i * 0.8, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      colTmp.setHex(hex);
      dummy.position.set(tx, ty + 7.1 * sc, tz);
      dummy.scale.set(4.6 * sc, 3.6 * sc, 4.4 * sc);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(i * 2, dummy.matrix);
      canopyInst.setColorAt(i * 2, colTmp);

      dummy.position.set(tx + 1.8 * sc, ty + 8.6 * sc, tz - 1.1 * sc);
      dummy.scale.set(3.2 * sc, 2.7 * sc, 3.0 * sc);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(i * 2 + 1, dummy.matrix);
      canopyInst.setColorAt(i * 2 + 1, colTmp.clone().offsetHSL(0.02, 0.04, 0.06));
    });
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    cliffGroup.add(trunkInst, canopyInst);

    // Cute Panda/Penguin Lookout Stone Perch overlooking the waterfall crest
    const perchY = chuteBaseY + 25.5;
    const penguinBody = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 })
    );
    penguinBody.position.set(cx, perchY, chuteZ - 14);
    const penguinMask = new THREE.Mesh(
      new THREE.SphereGeometry(1.05, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
    );
    penguinMask.position.set(cx, perchY + 1.1, chuteZ - 13.7);
    cliffGroup.add(penguinBody, penguinMask);

    // Far Building: South Lake Lighthouse & Boathouse Peninsula (65, 650)
    const lx = 65;
    const lz = 650;
    const ly = Math.max(2.6, this.getGroundHeight(lx, lz));
    const whiteStoneMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0xf1f5f9,
      roughness: 0.72,
    });
    const crimsonRoofMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.68 });
    const lighthouse = new THREE.Group();
    lighthouse.position.set(lx, ly, lz);

    const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 16, 10), whiteStoneMat);
    lhBase.position.y = 8;
    const lhStripe = new THREE.Mesh(new THREE.CylinderGeometry(3.62, 3.92, 4.2, 10), crimsonRoofMat);
    lhStripe.position.y = 8.5;
    const lhLantern = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.3, 3.0, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    lhLantern.position.y = 17.5;
    const lhCap = new THREE.Mesh(new THREE.ConeGeometry(3.0, 3.2, 10), crimsonRoofMat);
    lhCap.position.y = 20.5;
    lighthouse.add(lhBase, lhStripe, lhLantern, lhCap);
    cliffGroup.add(lighthouse);
    this.registerStaticCollider({ id: 'south_lighthouse', x: lx, y: ly, z: lz, radius: 4.5, height: 18 });

    // Enterable Boathouse Lodge right beside the Lighthouse
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6d4b8, roughness: 0.85 });
    this.addEnterableHouse('south_lake_boathouse', lx - 14, ly, lz - 12, -0.5, 6.8, 5.8, 3.8, wallMat, crimsonRoofMat, trunkMat);
    this.spawnWorldChestDirect('chest_south_lighthouse', lx - 14, ly + 0.35, lz - 12);

    this.addSceneObj(cliffGroup);
  }

  /**
   * IMAGE 4: SW Goldenpine Autumn Trail Valley (-820, 660) & Amber Pine Lake (-980, 820) + Timber Lodge.
   */
  private buildSWAmberPineValleyAndLodge() {
    const vx = SW_PINE_VALLEY_X;
    const vz = SW_PINE_VALLEY_Z;
    const g = new THREE.Group();

    const trunkMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x5d432e, roughness: 0.92 });
    const needleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
    const trunkGeo = new THREE.CylinderGeometry(0.38, 0.65, 11, 6);
    const coneGeo = new THREE.ConeGeometry(3.8, 7.2, 7);

    // 44 Tall slender golden-olive autumn conifer pines lining both sides of the sunlit trail (InstancedMesh!)
    const treeCount = 44;
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const coneInst = new THREE.InstancedMesh(coneGeo, needleMat, treeCount * 3);
    const dummy = new THREE.Object3D();
    const palette = [0x9a9f3e, 0xb59b2d, 0x6f8c35, 0xc79228, 0x848f32];
    const col = new THREE.Color();

    for (let i = 0; i < treeCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const t = i / (treeCount - 1);
      const baseAngle = 0.72;
      const along = (t - 0.5) * 260;
      const spread = 16 + ((i * 37) % 34);
      const tx = vx + along * Math.cos(baseAngle) + side * spread * Math.sin(baseAngle);
      const tz = vz + along * Math.sin(baseAngle) - side * spread * Math.cos(baseAngle);
      const ty = this.getGroundHeight(tx, tz);
      if (ty < 0.8) {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.01);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);
        for (let tier = 0; tier < 3; tier++) coneInst.setMatrixAt(i * 3 + tier, dummy.matrix);
        continue;
      }
      const sc = 0.92 + ((i * 19) % 10) * 0.085;
      dummy.position.set(tx, ty + 5.2 * sc, tz);
      dummy.rotation.set(0, i * 1.1, (i % 3 - 1) * 0.03);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      col.setHex(palette[i % palette.length]);
      for (let tier = 0; tier < 3; tier++) {
        dummy.position.set(tx, ty + (6.8 + tier * 3.8) * sc, tz);
        dummy.rotation.set(0, i * 0.6 + tier * 0.7, 0);
        const sTier = sc * (1.15 - tier * 0.24);
        dummy.scale.set(sTier, sc * 0.95, sTier);
        dummy.updateMatrix();
        coneInst.setMatrixAt(i * 3 + tier, dummy.matrix);
        coneInst.setColorAt(i * 3 + tier, col.clone().offsetHSL(0, 0, tier * 0.04));
      }
    }
    if (coneInst.instanceColor) coneInst.instanceColor.needsUpdate = true;
    g.add(trunkInst, coneInst);

    // Sunlit golden grass ledges / mossy trail rocks
    const ledgeMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      color: 0x8f8a7c,
      roughness: 0.9,
    });
    const ledgeGeo = new THREE.DodecahedronGeometry(1, 0);
    const ledgeInst = new THREE.InstancedMesh(ledgeGeo, ledgeMat, 14);
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const rx = vx + Math.cos(ang) * (24 + (i % 3) * 18);
      const rz = vz + Math.sin(ang) * (20 + (i % 4) * 16);
      const ry = Math.max(1.0, this.getGroundHeight(rx, rz));
      dummy.position.set(rx, ry + 0.6, rz);
      dummy.rotation.set(0.1, ang, 0.05);
      dummy.scale.set(3.2, 1.4, 2.2);
      dummy.updateMatrix();
      ledgeInst.setMatrixAt(i, dummy.matrix);
    }
    g.add(ledgeInst);

    // Far Building: SW Frontier Timber Lodge overlooking Amber Pine Lake
    const lx = vx + 16;
    const lz = vz - 18;
    const ly = Math.max(4.5, this.getGroundHeight(lx, lz));
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xb99468, roughness: 0.86 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.84 });
    this.addEnterableHouse('sw_amber_pine_lodge', lx, ly, lz, 0.6, 7.6, 6.4, 4.0, wallMat, roofMat, trunkMat);
    this.spawnWorldChestDirect('chest_sw_amber_pine_lodge', lx, ly + 0.35, lz);

    this.addSceneObj(g);
  }

  /**
   * USER REFERENCE (Image 3): Colorful Waterfront Elevated Wooden Boardwalk & House Island
   * Built directly over Amber Pine Lake (-980, 820) with bright crystal-turquoise water,
   * multi-tiered sunlit wooden piers on dark timber pilings, wide walkable stairs,
   * translucent cyan-glass balustrades, skywalk bridge, warm lanterns & braziers,
   * 8 vivid colorful pitched-roof houses, rowboats, lush curved palms, bushes & flowers!
   */
  private buildAmberPineWaterfrontHouseIsland() {
    const cx = SW_PINE_LAKE_X;
    const cz = SW_PINE_LAKE_Z;
    const g = new THREE.Group();

    const plankTex = getWoodPlankTexture();
    const stoneTex = getStoneRuinTexture();
    const barkTex = getBarkTexture();
    const rockTex = getRockAlbedoTexture();

    // Shared high-contrast materials: bright sunlit wood + crystal turquoise vs dark espresso & slate houses
    const deckMat = new THREE.MeshStandardMaterial({
      map: plankTex,
      color: 0xe3b880,
      roughness: 0.72,
      metalness: 0.04,
    });
    const stairMat = new THREE.MeshStandardMaterial({
      map: plankTex,
      color: 0xd19f63,
      roughness: 0.76,
    });
    const pilingMat = new THREE.MeshStandardMaterial({
      map: barkTex,
      color: 0x3b271a,
      roughness: 0.9,
    });
    const espressoMat = new THREE.MeshStandardMaterial({
      color: 0x261a14,
      roughness: 0.85,
    });
    const slateWallMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: 0x343c4d,
      roughness: 0.82,
    });
    const glassRailMat = new THREE.MeshStandardMaterial({
      color: 0x7ce8f5,
      emissive: 0x0ea5b8,
      emissiveIntensity: 0.24,
      transparent: true,
      opacity: 0.42,
      roughness: 0.14,
      metalness: 0.18,
      side: THREE.DoubleSide,
    });
    const warmWindowMat = new THREE.MeshStandardMaterial({
      color: 0xfff3b0,
      emissive: 0xffae34,
      emissiveIntensity: 1.55,
      roughness: 0.2,
    });
    const lanternOrbMat = new THREE.MeshStandardMaterial({
      color: 0xffe49e,
      emissive: 0xff9f2e,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    });
    const fireCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffdf6b,
      transparent: true,
      opacity: 0.95,
    });
    const fireOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff5a1f,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });

    // 1. Crystal-Clear Luminous Turquoise Lagoon Water & Golden Sand Apron
    const sandBedMat = new THREE.MeshStandardMaterial({
      map: rockTex,
      color: 0xe6d2a2,
      roughness: 0.95,
    });
    const sandRim = new THREE.Mesh(new THREE.CylinderGeometry(96, 108, 0.9, 44), sandBedMat);
    sandRim.scale.set(1.16, 1, 0.96);
    sandRim.position.set(cx, -0.58, cz);
    sandRim.receiveShadow = true;
    g.add(sandRim);

    const lagoonDeepMat = new THREE.MeshStandardMaterial({
      color: 0x068da6,
      emissive: 0x045f75,
      emissiveIntensity: 0.28,
      roughness: 0.16,
      metalness: 0.22,
      transparent: true,
      opacity: 0.88,
    });
    const lagoonWater = new THREE.Mesh(new THREE.CircleGeometry(94, 48), lagoonDeepMat);
    lagoonWater.rotation.x = -Math.PI / 2;
    lagoonWater.scale.set(1.15, 0.95, 1);
    lagoonWater.position.set(cx, 0.08, cz);
    g.add(lagoonWater);

    const turquoiseGlowMat = new THREE.MeshBasicMaterial({
      color: 0x22e3e8,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const innerGlow = new THREE.Mesh(new THREE.CircleGeometry(72, 42), turquoiseGlowMat);
    innerGlow.rotation.x = -Math.PI / 2;
    innerGlow.scale.set(1.18, 0.94, 1);
    innerGlow.position.set(cx, 0.11, cz);
    g.add(innerGlow);

    const foamRingMat = new THREE.MeshBasicMaterial({
      color: 0xdffeff,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const shoreFoam = new THREE.Mesh(new THREE.RingGeometry(82, 87, 48), foamRingMat);
    shoreFoam.rotation.x = -Math.PI / 2;
    shoreFoam.scale.set(1.14, 0.94, 1);
    shoreFoam.position.set(cx, 0.12, cz);
    g.add(shoreFoam);

    // Helper: Build sunlit wooden deck platform on dark timber pilings + walkable deck registration
    const addBoardwalkDeck = (
      dx: number,
      dz: number,
      w: number,
      d: number,
      topY: number,
      rotY = 0,
      hasSlateBase = false,
      spacing = 8
    ) => {
      const grp = new THREE.Group();
      grp.position.set(cx + dx, topY, cz + dz);
      grp.rotation.y = rotY;

      const thick = 0.56;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w, thick, d), deckMat);
      slab.position.y = -thick * 0.5;
      slab.receiveShadow = true;
      slab.castShadow = true;
      grp.add(slab);

      // Dark espresso fascia rim beam framing the sunlit planks
      const rimH = 0.42;
      const rimFB = new THREE.BoxGeometry(w + 0.36, rimH, 0.36);
      const rimLR = new THREE.BoxGeometry(0.36, rimH, d + 0.36);
      const rF = new THREE.Mesh(rimFB, espressoMat);
      rF.position.set(0, -thick * 0.65, d * 0.5);
      const rB = new THREE.Mesh(rimFB, espressoMat);
      rB.position.set(0, -thick * 0.65, -d * 0.5);
      const rL = new THREE.Mesh(rimLR, espressoMat);
      rL.position.set(-w * 0.5, -thick * 0.65, 0);
      const rR = new THREE.Mesh(rimLR, espressoMat);
      rR.position.set(w * 0.5, -thick * 0.65, 0);
      grp.add(rF, rB, rL, rR);

      if (hasSlateBase) {
        const baseH = Math.max(2.2, topY + 2.6);
        const base = new THREE.Mesh(new THREE.BoxGeometry(w - 1.2, baseH, d - 1.2), slateWallMat);
        base.position.y = -thick - baseH * 0.5 + 0.2;
        base.receiveShadow = true;
        base.castShadow = true;
        grp.add(base);
      } else {
        const postH = topY + 3.2;
        const postGeo = new THREE.CylinderGeometry(0.32, 0.42, postH, 7);
        const cols = Math.max(2, Math.round(w / spacing) + 1);
        const rows = Math.max(2, Math.round(d / spacing) + 1);
        const posts = new THREE.InstancedMesh(postGeo, pilingMat, cols * rows);
        const dm = new THREE.Object3D();
        let idx = 0;
        for (let ix = 0; ix < cols; ix++) {
          const lx = -w * 0.5 + 0.9 + (ix / (cols - 1)) * (w - 1.8);
          for (let iz = 0; iz < rows; iz++) {
            const lz = -d * 0.5 + 0.9 + (iz / (rows - 1)) * (d - 1.8);
            dm.position.set(lx, -thick - postH * 0.5 + 0.4, lz);
            dm.rotation.set(0, 0, 0);
            dm.scale.setScalar(1);
            dm.updateMatrix();
            posts.setMatrixAt(idx++, dm.matrix);
          }
        }
        posts.castShadow = true;
        posts.receiveShadow = true;
        grp.add(posts);
      }

      g.add(grp);
      this.registerWalkableDeck({
        x: cx + dx,
        z: cz + dz,
        halfW: w * 0.5,
        halfD: d * 0.5,
        rotY,
        startY: topY,
        endY: topY,
      });
    };

    // Helper: Translucent cyan-glass & dark timber balustrade railing segment
    const addGlassRailing = (dx: number, dz: number, len: number, baseY: number, rotY = 0) => {
      const grp = new THREE.Group();
      grp.position.set(cx + dx, baseY, cz + dz);
      grp.rotation.y = rotY;
      const h = 1.45;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(len, h - 0.25, 0.14), glassRailMat);
      glass.position.y = h * 0.5;
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, 0.18, 0.28), espressoMat);
      topRail.position.y = h;
      const botRail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, 0.22, 0.3), slateWallMat);
      botRail.position.y = 0.11;
      grp.add(glass, topRail, botRail);
      const nPosts = Math.max(2, Math.round(len / 5.5) + 1);
      for (let i = 0; i < nPosts; i++) {
        const px = -len * 0.5 + (i / (nPosts - 1)) * len;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, h + 0.22, 0.28), espressoMat);
        post.position.set(px, h * 0.5 + 0.08, 0);
        grp.add(post);
      }
      g.add(grp);
    };

    // Helper: Wide sunlit wooden grand staircase matching PhysicsWorld walkableDeck convention
    // At rotY = 0: local +halfD is startY (lower), local -halfD is endY (upper)
    const addWalkableStairs = (
      dx: number,
      dz: number,
      width: number,
      runLen: number,
      startY: number,
      endY: number,
      rotY = 0
    ) => {
      const grp = new THREE.Group();
      grp.position.set(cx + dx, 0, cz + dz);
      grp.rotation.y = rotY;
      const steps = Math.max(6, Math.round(Math.abs(endY - startY) * 2.4));
      const stepD = runLen / steps;
      const stepH = (endY - startY) / steps;
      const stepGeo = new THREE.BoxGeometry(width, Math.max(0.32, Math.abs(stepH) + 0.18), stepD + 0.1);
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const sy = startY + (endY - startY) * t;
        const sz = runLen * 0.5 - t * runLen;
        const mesh = new THREE.Mesh(stepGeo, stairMat);
        mesh.position.set(0, sy - 0.16, sz);
        mesh.receiveShadow = true;
        mesh.castShadow = true;
        grp.add(mesh);
      }
      // Side dark-timber stringers & rails
      const slopeLen = Math.hypot(runLen, endY - startY);
      const pitch = Math.atan2(endY - startY, runLen);
      const midY = (startY + endY) * 0.5;
      [-width * 0.5 - 0.16, width * 0.5 + 0.16].forEach((sx) => {
        const str = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, slopeLen), espressoMat);
        str.position.set(sx, midY - 0.12, 0);
        str.rotation.x = pitch;
        grp.add(str);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, slopeLen), espressoMat);
        rail.position.set(sx, midY + 1.15, 0);
        rail.rotation.x = pitch;
        grp.add(rail);
      });
      g.add(grp);
      this.registerWalkableDeck({
        x: cx + dx,
        z: cz + dz,
        halfW: width * 0.5,
        halfD: runLen * 0.5,
        rotY,
        startY,
        endY,
      });
    };

    // Helper: Vivid Colorful Coastal Pitched-Roof House / Villa on Boardwalk
    const addColorfulHouse = (
      id: string,
      dx: number,
      dz: number,
      baseY: number,
      w: number,
      d: number,
      h: number,
      roofHex: number,
      wallHex: number,
      trimHex: number,
      rotY = 0,
      hasPorchAwning = false
    ) => {
      const house = new THREE.Group();
      house.position.set(cx + dx, baseY, cz + dz);
      house.rotation.y = rotY;

      const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.78 });
      const roofMat = new THREE.MeshStandardMaterial({
        color: roofHex,
        emissive: roofHex,
        emissiveIntensity: 0.08,
        roughness: 0.62,
      });
      const trimMat = new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.8 });

      // Dark slate plinth skirt grounding the house sharply against sunlit wood planks
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.9, d + 0.8), slateWallMat);
      plinth.position.y = 0.45;
      plinth.receiveShadow = true;
      house.add(plinth);

      // Main colorful house body
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      body.position.y = 0.9 + h * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      house.add(body);

      // Corner dark espresso timber pillars + mid band beam
      const pGeo = new THREE.BoxGeometry(0.48, h + 0.3, 0.48);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const post = new THREE.Mesh(pGeo, trimMat);
          post.position.set(sx * (w * 0.5 + 0.04), 0.9 + h * 0.5, sz * (d * 0.5 + 0.04));
          house.add(post);
        }
      }
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.42, 0.36, d + 0.42), trimMat);
      band.position.y = 0.9 + h * 0.52;
      house.add(band);

      // Warm glowing amber windows on all 4 facades
      const winW = Math.min(2.1, w * 0.22);
      const winH = 1.65;
      const winGeo = new THREE.BoxGeometry(winW, winH, 0.16);
      [-w * 0.26, w * 0.26].forEach((wxOff) => {
        for (const sz of [-1, 1]) {
          const wf = new THREE.Mesh(winGeo, warmWindowMat);
          wf.position.set(wxOff, 0.9 + h * 0.58, sz * (d * 0.5 + 0.08));
          const frame = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.3, winH + 0.3, 0.12), trimMat);
          frame.position.set(wxOff, 0.9 + h * 0.58, sz * (d * 0.5 + 0.04));
          house.add(frame, wf);
        }
      });
      const sideWinGeo = new THREE.BoxGeometry(0.16, winH, Math.min(2.1, d * 0.26));
      for (const sx of [-1, 1]) {
        const sw = new THREE.Mesh(sideWinGeo, warmWindowMat);
        sw.position.set(sx * (w * 0.5 + 0.08), 0.9 + h * 0.58, 0);
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, winH + 0.3, Math.min(2.1, d * 0.26) + 0.3),
          trimMat
        );
        frame.position.set(sx * (w * 0.5 + 0.04), 0.9 + h * 0.58, 0);
        house.add(frame, sw);
      }

      // Grand front double-door frame
      const door = new THREE.Mesh(new THREE.BoxGeometry(2.3, 3.1, 0.22), espressoMat);
      door.position.set(0, 0.9 + 1.55, d * 0.5 + 0.06);
      house.add(door);

      // Sweeping overhanging pitched hip pyramid roof with bright ridge crest
      const roofH = Math.max(3.6, Math.min(w, d) * 0.54);
      const roofGeo = new THREE.ConeGeometry(Math.hypot(w, d) * 0.59, roofH, 4);
      roofGeo.rotateY(Math.PI / 4);
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.scale.set((w + 2.4) / Math.max(1, Math.min(w, d) * 1.15), 1, (d + 2.4) / Math.max(1, Math.min(w, d) * 1.15));
      roof.position.y = 0.9 + h + roofH * 0.48;
      roof.castShadow = true;
      roof.receiveShadow = true;
      house.add(roof);

      // Decorative glowing gold rooftop finial
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), lanternOrbMat);
      finial.position.y = 0.9 + h + roofH - 0.15;
      house.add(finial);

      if (hasPorchAwning) {
        const awningMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.7 });
        const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.22, 3.2), awningMat);
        awning.position.set(0, 4.1, d * 0.5 + 1.6);
        awning.rotation.x = 0.22;
        house.add(awning);
        [-w * 0.34, w * 0.34].forEach((px) => {
          const ap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 4.0, 6), trimMat);
          ap.position.set(px, 2.0, d * 0.5 + 2.8);
          house.add(ap);
        });
      }

      g.add(house);
      this.registerBuildingBox({
        id,
        x: cx + dx,
        y: baseY,
        z: cz + dz,
        halfW: w * 0.5,
        height: h + 1.2,
        halfD: d * 0.5,
        rotY,
      });
    };

    // 2. Multi-Tiered Elevated Wooden Boardwalk Island Layout (matching Image 3!)
    // Lower sweeping waterfront promenade wrapping the turquoise lagoon
    addBoardwalkDeck(0, 18, 72, 28, 2.1, 0, false, 7.5);
    addBoardwalkDeck(-26, -6, 26, 36, 2.1, 0, false, 7.5);
    addBoardwalkDeck(28, -4, 24, 34, 2.1, 0, false, 7.5);
    // Mid-level slate-walled terrace island supporting centerpiece colorful houses
    addBoardwalkDeck(0, -10, 44, 28, 5.4, 0, true, 8);
    // Upper east-north hillside overlook deck linked by skywalk bridge
    addBoardwalkDeck(34, -30, 26, 22, 8.2, 0, true, 8);
    // Elevated wooden skywalk bridge spanning over the palm trees (Image 3 right side!)
    addBoardwalkDeck(12, -26, 26, 6.2, 8.2, 0, false, 9);
    // South entry pier bridge reaching right out onto the grassy southern shore
    addBoardwalkDeck(0, 46, 14, 30, 2.1, 0, false, 7);
    // West sandy boardwalk spur leading directly toward the Twin-Waterfall Great Banyan Sanctuary!
    addBoardwalkDeck(-50, 12, 28, 12, 2.1, 0.14, false, 7.5);

    // Wide walkable wooden Grand Staircases connecting every tier smoothly
    addWalkableStairs(0, 6, 9.5, 10.5, 2.1, 5.4, 0); // Lower Promenade -> Center Upper Terrace
    addWalkableStairs(20, -14, 7.5, 9.5, 5.4, 8.2, Math.PI * 0.5); // Center Terrace -> Skywalk East Overlook
    addWalkableStairs(0, 64, 9.0, 9.5, 0.85, 2.1, 0); // South shore -> Entry Pier

    // Translucent cyan-glass balustrades with dark espresso rails wrapping the upper decks & edges
    addGlassRailing(-14, 3.8, 16, 5.4, 0);
    addGlassRailing(14, 3.8, 16, 5.4, 0);
    addGlassRailing(-21.6, -10, 26, 5.4, Math.PI * 0.5);
    addGlassRailing(21.6, -10, 26, 5.4, Math.PI * 0.5);
    addGlassRailing(-22, 31.4, 24, 2.1, 0);
    addGlassRailing(22, 31.4, 24, 2.1, 0);
    addGlassRailing(12, -22.9, 25, 8.2, 0);
    addGlassRailing(12, -29.1, 25, 8.2, 0);

    // 3. BIG COLORFUL ISLAND OF 8 HOUSES (vivid contrasting roofs & dark espresso timber!)
    addColorfulHouse('ap_house_terracotta_hall', -1, -13, 5.4, 15.5, 12.2, 5.8, 0xe8612c, 0xf7ecd8, 0x2a1b13, 0, true); // Center hero terracotta orange pavilion
    addColorfulHouse('ap_house_coral_inn', -26, -11, 2.1, 11.8, 10.6, 5.2, 0xd63848, 0xffe4c4, 0x2b1d15, 0.14, true); // Coral crimson waterfront inn
    addColorfulHouse('ap_house_teal_villa', 28, -6, 2.1, 11.6, 10.2, 5.0, 0x109c99, 0xf2f7f5, 0x1f2d38, -0.18, true); // Coastal turquoise-teal villa
    addColorfulHouse('ap_house_saffron_market', -22, 16, 2.1, 10.2, 9.2, 4.6, 0xeab308, 0xd4a36a, 0x3b2416, 0.1, true); // Saffron gold market cottage
    addColorfulHouse('ap_house_indigo_tower', 34, -31, 8.2, 11.2, 10.4, 7.6, 0x4149a6, 0xefe9ff, 0x1e1f36, -0.08, false); // Royal indigo hillside lookout
    addColorfulHouse('ap_house_magenta_tea', 15, -14, 5.4, 9.4, 8.6, 4.7, 0xd1367c, 0xfff0f5, 0x331926, -0.22, false); // Bougainvillea magenta tea house
    addColorfulHouse('ap_house_jade_dock', -14, -27, 5.4, 10.2, 8.8, 4.9, 0x1fa36b, 0xebf7f0, 0x1c2e25, 0.08, false); // Emerald jade north pavilion
    addColorfulHouse('ap_house_amber_boathouse', 26, 16, 2.1, 10.6, 9.0, 4.5, 0xd95f18, 0xc7925c, 0x2a1b12, -0.12, true); // Amber rust boathouse

    // Supply chest sitting right on the sunlit center plaza beside the Terracotta Pavilion
    this.spawnWorldChestDirect('chest_amber_pine_boardwalk', cx + 9, 5.4 + 0.35, cz - 1.5);

    // 4. Warm Glowing Lantern Posts & Fiery Waterfront Braziers (3 PointLights max for high FPS!)
    const lanternPositions: [number, number, number][] = [
      [-10, 2.1, 28], [10, 2.1, 28],
      [-32, 2.1, 24], [32, 2.1, 24],
      [-12, 5.4, 2.5], [12, 5.4, 2.5],
      [-5, 2.1, 52], [5, 2.1, 52],
      [25, 8.2, -23], [41, 8.2, -23],
      [-48, 2.1, 7], [-48, 2.1, 17],
    ];
    lanternPositions.forEach(([lx, ly, lz], i) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 3.8, 6), espressoMat);
      pole.position.set(cx + lx, ly + 1.9, cz + lz);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.16), espressoMat);
      arm.position.set(cx + lx + 0.35, ly + 3.65, cz + lz);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), lanternOrbMat);
      orb.position.set(cx + lx + 0.72, ly + 3.3, cz + lz);
      g.add(pole, arm, orb);
      if (i === 0 || i === 5) {
        const pt = new THREE.PointLight(0xffb454, 14, 34, 1.5);
        pt.position.set(cx + lx + 0.72, ly + 3.5, cz + lz);
        g.add(pt);
      }
    });

    // Two fiery waterfront braziers on the lower deck corners (evoking warm orange glow in Image 3!)
    const brazierSpots: [number, number, number][] = [
      [-28, 2.1, 22],
      [18, 2.1, 23],
    ];
    brazierSpots.forEach(([bx, by, bz], idx) => {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.1, 0.9, 8), slateWallMat);
      bowl.position.set(cx + bx, by + 0.45, cz + bz);
      const core = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.1, 7), fireCoreMat);
      core.position.set(cx + bx, by + 1.55, cz + bz);
      const outer = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 0), fireOuterMat);
      outer.position.set(cx + bx, by + 1.4, cz + bz);
      g.add(bowl, core, outer);
      if (idx === 0) {
        const fLight = new THREE.PointLight(0xff7722, 18, 36, 1.5);
        fLight.position.set(cx + bx, by + 2.4, cz + bz);
        g.add(fLight);
      }
    });

    // 5. Lush Swaying Curved Palm Trees, Rounded Coastal Bushes & Tropical Flower Planters
    const palmTrunkMat = new THREE.MeshStandardMaterial({ map: barkTex, color: 0x7a5938, roughness: 0.9 });
    const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x3fa334, roughness: 0.7, side: THREE.DoubleSide });
    const palmSpots: [number, number, number, number][] = [
      [-34, 2.1, 28, 1.12], [-15, 2.1, 29, 0.95], [14, 2.1, 29, 1.05], [36, 2.1, 28, 1.18],
      [-37, 2.1, 4, 1.08], [38, 2.1, 6, 1.14], [38, 2.1, -14, 1.2],
      [-18, 5.4, 2, 0.92], [20, 5.4, -2, 0.96],
      [-38, 1.1, -22, 1.26], [24, 2.1, -36, 1.22], [44, 2.1, -38, 1.18],
      [-26, 0.6, 39, 1.04], [28, 0.6, 38, 1.08],
      [48, 0.6, 18, 1.15], [-46, 0.6, 26, 1.12],
      [12, 2.1, -38, 1.06], [-2, 5.4, -22, 1.14],
    ];
    const segGeo = new THREE.CylinderGeometry(0.32, 0.42, 1.9, 6);
    const frondGeo = new THREE.ConeGeometry(0.95, 5.2, 4);
    frondGeo.scale(1, 1, 0.24);
    palmSpots.forEach(([px, py, pz, sc], idx) => {
      const palm = new THREE.Group();
      palm.position.set(cx + px, py, cz + pz);
      const lean = 0.08 + (idx % 3) * 0.04;
      const yaw = (idx * 2.15) % (Math.PI * 2);
      palm.rotation.y = yaw;
      let curY = 0;
      let curX = 0;
      for (let s = 0; s < 5; s++) {
        const seg = new THREE.Mesh(segGeo, palmTrunkMat);
        seg.position.set(curX, curY + 0.85 * sc, 0);
        seg.rotation.z = -lean * (s + 0.5);
        seg.scale.setScalar(sc * (1 - s * 0.08));
        seg.castShadow = true;
        palm.add(seg);
        curX += Math.sin(lean * (s + 0.5)) * 1.55 * sc;
        curY += Math.cos(lean * (s + 0.5)) * 1.55 * sc;
      }
      for (let f = 0; f < 7; f++) {
        const fa = (f / 7) * Math.PI * 2;
        const frond = new THREE.Mesh(frondGeo, palmLeafMat);
        frond.position.set(curX + Math.cos(fa) * 1.9 * sc, curY + 0.2 * sc, Math.sin(fa) * 1.9 * sc);
        frond.rotation.y = -fa + Math.PI * 0.5;
        frond.rotation.x = 1.18 + (f % 2) * 0.2;
        frond.scale.setScalar(sc);
        palm.add(frond);
      }
      g.add(palm);
      this.registerStaticCollider({
        id: `ap_palm_${idx}`,
        x: cx + px,
        y: py,
        z: cz + pz,
        radius: 0.72 * sc,
        height: 8.5 * sc,
      });
    });

    // Rounded green coastal bushes & colorful tropical flower beds along piers
    const bushGeo = new THREE.DodecahedronGeometry(1, 1);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x3b8c2a, roughness: 0.85 });
    const bushSpots: [number, number, number, number][] = [
      [-12, 1.4, 34, 3.2], [29, 1.5, 32, 2.8], [-35, 2.1, 18, 2.1],
      [35, 2.1, 12, 2.3], [-19, 5.4, 2, 1.6], [19, 5.4, 2, 1.6],
      [-28, 2.1, -24, 2.4], [26, 2.1, -22, 2.5],
    ];
    const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushSpots.length);
    const dm = new THREE.Object3D();
    bushSpots.forEach(([bx, by, bz, s], i) => {
      dm.position.set(cx + bx, by + s * 0.42, cz + bz);
      dm.rotation.set(0, i * 1.1, 0);
      dm.scale.set(s * 1.25, s * 0.85, s);
      dm.updateMatrix();
      bushInst.setMatrixAt(i, dm.matrix);
    });
    g.add(bushInst);

    const flowerPalette = [0xff4d6d, 0xff9f1c, 0xf72585, 0xffd60a, 0x7209b7, 0x38bdf8];
    const flowerGeo = new THREE.DodecahedronGeometry(0.45, 0);
    const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
    const flowerCount = 36;
    const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
    const col = new THREE.Color();
    for (let i = 0; i < flowerCount; i++) {
      const cluster = bushSpots[i % bushSpots.length];
      const ang = (i * 2.399) % (Math.PI * 2);
      const rad = 0.8 + (i % 3) * 0.65;
      dm.position.set(
        cx + cluster[0] + Math.cos(ang) * rad,
        cluster[1] + 0.9 + (i % 2) * 0.4,
        cz + cluster[2] + Math.sin(ang) * rad
      );
      dm.rotation.set(i * 0.3, ang, 0);
      dm.scale.setScalar(0.8 + (i % 3) * 0.25);
      dm.updateMatrix();
      flowerInst.setMatrixAt(i, dm.matrix);
      col.setHex(flowerPalette[i % flowerPalette.length]);
      flowerInst.setColorAt(i, col);
    }
    if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
    g.add(flowerInst);

    // 6. Two Bright Painted Wooden Rowboats moored in the turquoise water
    const boatColors = [0xd63848, 0x109c99];
    [[-16, 46, 0.38], [46, 20, -0.82]].forEach(([bx, bz, rot], idx) => {
      const boat = new THREE.Group();
      boat.position.set(cx + bx, 0.24, cz + bz);
      boat.rotation.y = rot;
      const hullMat = new THREE.MeshStandardMaterial({ color: boatColors[idx], roughness: 0.65 });
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 6.4), hullMat);
      hull.position.y = 0.2;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.8), deckMat);
      seat.position.set(0, 0.45, 0);
      const bow = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.2, 4), hullMat);
      bow.rotation.x = Math.PI * 0.5;
      bow.rotation.y = Math.PI * 0.25;
      bow.position.set(0, 0.24, 4.1);
      boat.add(hull, seat, bow);
      g.add(boat);
    });

    this.addSceneObj(g);
  }

  /**
   * USER REFERENCE (Image 4): Lush Tropical Twin-Waterfall Great Banyan Sanctuary
   * Built directly on the sunlit sandy beach west of Amber Pine Lake (-1084, 806):
   * - Bright pale-sand beach clearing leading straight to the shallow turquoise splash pool
   * - Mossy rock cliff terrace with twin animated misty waterfalls
   * - Colossal ancient multi-trunk sprawling Banyan tree with braided buttress roots & hanging vines
   * - Dramatic gnarled pale white driftwood / limestone rock arch on the right
   * - Swaying palm trees, broad green banana fronds & vibrant red tropical ginger flowers!
   */
  private buildAmberPineTwinWaterfallBanyan() {
    const cx = SW_PINE_LAKE_X - 104;
    const cz = SW_PINE_LAKE_Z - 14;
    const beachY = 1.55;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    // Face east-southeast so walking off the west boardwalk pier gives the iconic Image 4 front view!
    g.rotation.y = Math.PI * 0.52;

    const rockTex = getRockAlbedoTexture();
    const barkTex = getBarkTexture();

    // 1. Sunny Pale-Sand Beach Clearing & Glowing Turquoise Splash Pool
    const sandMat = new THREE.MeshStandardMaterial({
      map: rockTex,
      color: 0xf0ddb8,
      roughness: 0.92,
    });
    const beachPad = new THREE.Mesh(new THREE.CylinderGeometry(36, 46, 1.4, 34), sandMat);
    beachPad.position.set(0, beachY - 0.72, 16);
    beachPad.receiveShadow = true;
    g.add(beachPad);

    const poolWaterMat = new THREE.MeshStandardMaterial({
      color: 0x1ac8dc,
      emissive: 0x0a788f,
      emissiveIntensity: 0.34,
      transparent: true,
      opacity: 0.86,
      roughness: 0.14,
      metalness: 0.18,
    });
    const pool = new THREE.Mesh(new THREE.CircleGeometry(19.5, 32), poolWaterMat);
    pool.rotation.x = -Math.PI / 2;
    pool.scale.set(1.25, 0.78, 1);
    pool.position.set(0, beachY + 0.08, -6);
    g.add(pool);

    // 2. Mossy Layered Cliff Terrace behind the Twin Waterfalls
    const cliffMat = new THREE.MeshStandardMaterial({
      map: rockTex,
      color: 0x6e5946,
      roughness: 0.92,
    });
    const mossCapMat = new THREE.MeshStandardMaterial({
      color: 0x4b8730,
      roughness: 0.88,
    });
    const cliffGeo = new THREE.DodecahedronGeometry(1, 1);
    const cliffBlocks: [number, number, number, number, number, number][] = [
      [0, 6.5, -24, 24, 8.2, 11],
      [-21, 5.8, -22, 14, 7.6, 10],
      [21, 6.0, -21, 13, 7.4, 10],
      [-34, 4.8, -14, 11, 6.4, 9],
      [34, 5.2, -13, 12, 6.6, 9],
      [-9, 3.8, -17, 6.5, 4.6, 5.5],
      [9, 3.6, -17, 6.0, 4.4, 5.5],
    ];
    cliffBlocks.forEach(([ox, oy, oz, sx, sy, sz], i) => {
      const rock = new THREE.Mesh(cliffGeo, cliffMat);
      rock.position.set(ox, beachY + oy - 1.5, oz);
      rock.scale.set(sx, sy, sz);
      rock.rotation.set(0.05, i * 0.45, 0);
      rock.castShadow = true;
      rock.receiveShadow = true;
      g.add(rock);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(sx * 0.82, sx * 0.9, 1.8, 10), mossCapMat);
      cap.position.set(ox, beachY + oy + sy * 0.56 - 1.5, oz);
      cap.scale.set(1, 1, sz / sx);
      cap.receiveShadow = true;
      g.add(cap);
    });

    // 3. Twin Shimmering Misty Animated Waterfalls (matching Image 4!)
    const wfSheetMat = new THREE.MeshBasicMaterial({
      color: 0xe8fbff,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const wfCyanMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.54,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    });
    const streakGeo = new THREE.BoxGeometry(2.1, 3.2, 0.5);

    [-10.5, 10.5].forEach((wfOffX) => {
      const topY = beachY + 12.2;
      const dropH = 12.4;
      const wfZ = -13.2;

      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(8.6, dropH + 1.2), wfCyanMat);
      sheet.position.set(wfOffX, topY - dropH * 0.5, wfZ);
      sheet.rotation.x = -0.22;
      g.add(sheet);

      const core = new THREE.Mesh(new THREE.PlaneGeometry(5.6, dropH + 0.8), wfSheetMat);
      core.position.set(wfOffX, topY - dropH * 0.5, wfZ + 0.25);
      core.rotation.x = -0.22;
      g.add(core);

      const streaks: THREE.Mesh[] = [];
      for (let s = 0; s < 4; s++) {
        const st = new THREE.Mesh(streakGeo, foamMat);
        st.position.set(wfOffX + (s - 1.5) * 1.4, topY - (s / 4) * dropH, wfZ + 0.7);
        st.rotation.x = -0.22;
        g.add(st);
        streaks.push(st);
      }

      const foam = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 7.2, 0.8, 12), foamMat);
      foam.position.set(wfOffX, beachY + 0.3, wfZ + 2.8);
      g.add(foam);

      const ringGeo = new THREE.RingGeometry(5.2, 6.4, 18);
      ringGeo.rotateX(-Math.PI / 2);
      const ringA = new THREE.Mesh(ringGeo, wfSheetMat);
      ringA.position.set(wfOffX, beachY + 0.22, wfZ + 3.0);
      const ringB = new THREE.Mesh(ringGeo, wfCyanMat);
      ringB.position.set(wfOffX, beachY + 0.2, wfZ + 3.0);
      g.add(ringA, ringB);

      this.westernWaterfalls.push({ streaks, foam, ringA, ringB, topY, dropH });
    });

    // Billowing mist clouds hovering across the base of the twin waterfalls
    const mistGeo = new THREE.DodecahedronGeometry(3.8, 1);
    const mistMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    [-12, -5, 0, 5, 12].forEach((mx, i) => {
      const puff = new THREE.Mesh(mistGeo, mistMat);
      puff.position.set(mx, beachY + 1.8 + (i % 2) * 0.9, -10.5 + (i % 2) * 1.4);
      puff.scale.set(1.45, 0.78, 1.15);
      g.add(puff);
    });

    // 4. COLOSSAL ANCIENT SPRAWLING GREAT BANYAN TREE rising behind the Twin Waterfalls!
    const banyanBarkMat = new THREE.MeshStandardMaterial({
      map: barkTex,
      color: 0x6e533c,
      roughness: 0.92,
    });
    const banyanRootBaseY = beachY + 11.4;
    const banyanZ = -23.5;

    // Multi-braided colossal central trunk pillars
    [
      [0, 0, 3.6, 2.5, 22, 0, 0],
      [-4.2, 0.6, 2.1, 1.4, 18, 0, 0.22],
      [4.2, 0.4, 2.1, 1.4, 18, 0, -0.22],
      [-7.6, 2.0, 1.5, 0.9, 15, 0.08, 0.38],
      [7.6, 2.0, 1.5, 0.9, 15, -0.08, -0.38],
    ].forEach(([tx, tz, rb, rt, th, rx, rz]) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, th, 9), banyanBarkMat);
      trunk.position.set(tx, banyanRootBaseY + th * 0.45, banyanZ + tz);
      trunk.rotation.set(rx, 0, rz);
      trunk.castShadow = true;
      g.add(trunk);
    });

    // Sweeping wide horizontal canopy boughs
    [
      [-12, 14.5, 1.8, 18, 0.14, 1.05],
      [12, 14.5, 1.8, 18, -0.14, -1.05],
      [-7, 17.2, 3.2, 16, 0.32, 0.72],
      [7, 17.2, 3.2, 16, 0.32, -0.72],
      [0, 18.8, 4.5, 16, 0.56, 0],
    ].forEach(([bx, by, bz, len, rx, rz]) => {
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.35, len, 7), banyanBarkMat);
      limb.position.set(bx, banyanRootBaseY + by, banyanZ + bz);
      limb.rotation.set(rx, 0, rz);
      g.add(limb);
    });

    // Hanging aerial Banyan vines
    const vineMat = new THREE.MeshStandardMaterial({ color: 0x5c7538, roughness: 0.9 });
    const vineGeo = new THREE.CylinderGeometry(0.12, 0.16, 13.5, 5);
    [-16, -12, -8, -3, 3, 8, 12, 16].forEach((vx, i) => {
      const vine = new THREE.Mesh(vineGeo, vineMat);
      vine.position.set(vx, banyanRootBaseY + 7.5 + (i % 3) * 1.4, banyanZ + 3.2 + (i % 2) * 1.6);
      g.add(vine);
    });

    // Huge lush layered sunlit emerald & lime-green Banyan canopy domes!
    const canopyGeo = new THREE.DodecahedronGeometry(1, 1);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
    const canopySpecs: [number, number, number, number, number, number][] = [
      [0, 22.5, 0, 13.5, 8.2, 12.0],
      [-14, 19.5, 1.5, 11.5, 7.6, 10.5],
      [14, 19.5, 1.5, 11.5, 7.6, 10.5],
      [-23, 15.8, 2.5, 9.2, 6.2, 8.5],
      [23, 15.8, 2.5, 9.2, 6.2, 8.5],
      [-8, 26.8, -1.5, 10.4, 6.8, 9.2],
      [8, 26.8, -1.5, 10.4, 6.8, 9.2],
      [0, 29.8, 0.5, 11.0, 6.4, 9.5],
      [-17, 23.0, -3.5, 8.5, 5.8, 8.0],
      [17, 23.0, -3.5, 8.5, 5.8, 8.0],
    ];
    const canopyColors = [0x4c9a2a, 0x67b334, 0x3b8524, 0x7ac13d, 0x5aa32f];
    const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, canopySpecs.length);
    const dm = new THREE.Object3D();
    const col = new THREE.Color();
    canopySpecs.forEach(([ox, oy, oz, sx, sy, sz], i) => {
      dm.position.set(ox, banyanRootBaseY + oy, banyanZ + oz);
      dm.rotation.set(i * 0.25, i * 0.85, 0);
      dm.scale.set(sx, sy, sz);
      dm.updateMatrix();
      canopyInst.setMatrixAt(i, dm.matrix);
      col.setHex(canopyColors[i % canopyColors.length]);
      canopyInst.setColorAt(i, col);
    });
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    canopyInst.castShadow = true;
    g.add(canopyInst);

    // 5. Dramatic Gnarled Pale White Driftwood / Limestone Rock Arch on the RIGHT side (Image 4!)
    const whiteArchMat = new THREE.MeshStandardMaterial({
      map: rockTex,
      color: 0xe8e2d5,
      roughness: 0.78,
    });
    const archGroup = new THREE.Group();
    archGroup.position.set(22, beachY + 0.5, -2);
    [
      [-3.5, 2.2, 0.8, 5.8, 3.6, 4.2, 0.25],
      [-1.0, 6.2, 0.2, 4.6, 4.8, 3.8, -0.32],
      [3.2, 10.6, -0.6, 3.8, 5.4, 3.2, -0.58],
      [-4.2, 14.2, -1.2, 2.4, 5.2, 2.4, 0.65],
      [7.5, 5.8, 1.2, 4.4, 4.6, 3.4, 0.18],
      [10.2, 1.8, 2.2, 5.6, 3.4, 4.2, -0.15],
    ].forEach(([ox, oy, oz, sx, sy, sz, rz], i) => {
      const piece = new THREE.Mesh(cliffGeo, whiteArchMat);
      piece.position.set(ox, oy, oz);
      piece.scale.set(sx, sy, sz);
      piece.rotation.set(0.12 * i, i * 0.5, rz);
      piece.castShadow = true;
      piece.receiveShadow = true;
      archGroup.add(piece);
    });
    g.add(archGroup);

    // 6. Swaying Palm Trees, Broad Banana Fronds & Vibrant Red Tropical Ginger Flowers framing the Beach!
    const palmTrunkMat = new THREE.MeshStandardMaterial({ map: barkTex, color: 0x7c5a3a, roughness: 0.9 });
    const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x3ea133, roughness: 0.68, side: THREE.DoubleSide });
    const bananaLeafMat = new THREE.MeshStandardMaterial({ color: 0x52b838, roughness: 0.62, side: THREE.DoubleSide });
    const redGingerMat = new THREE.MeshStandardMaterial({
      color: 0xe62e3d,
      emissive: 0x7a0b15,
      emissiveIntensity: 0.18,
      roughness: 0.6,
    });
    const segGeo = new THREE.CylinderGeometry(0.28, 0.38, 1.8, 6);
    const frondGeo = new THREE.ConeGeometry(0.95, 5.4, 4);
    frondGeo.scale(1, 1, 0.24);

    [
      [-26, 2, 1.15, 0.4], [-22, 14, 1.05, 0.9], [-28, 22, 1.1, 0.2],
      [28, 10, 1.1, -0.7], [30, 20, 1.15, -0.4], [-18, -8, 1.0, 1.2],
    ].forEach(([px, pz, sc, yaw], idx) => {
      const palm = new THREE.Group();
      palm.position.set(px, beachY, pz);
      palm.rotation.y = yaw;
      let curY = 0;
      let curX = 0;
      for (let s = 0; s < 5; s++) {
        const seg = new THREE.Mesh(segGeo, palmTrunkMat);
        seg.position.set(curX, curY + 0.85 * sc, 0);
        seg.rotation.z = -0.1 * (s + 0.5);
        seg.scale.setScalar(sc * (1 - s * 0.08));
        palm.add(seg);
        curX += Math.sin(0.1 * (s + 0.5)) * 1.5 * sc;
        curY += Math.cos(0.1 * (s + 0.5)) * 1.5 * sc;
      }
      for (let f = 0; f < 7; f++) {
        const fa = (f / 7) * Math.PI * 2;
        const frond = new THREE.Mesh(frondGeo, palmLeafMat);
        frond.position.set(curX + Math.cos(fa) * 2.0 * sc, curY + 0.2 * sc, Math.sin(fa) * 2.0 * sc);
        frond.rotation.y = -fa + Math.PI * 0.5;
        frond.rotation.x = 1.15 + (f % 2) * 0.18;
        frond.scale.setScalar(sc);
        palm.add(frond);
      }
      g.add(palm);
      void idx;
    });

    // Broad green banana leaf fans + vibrant crimson-red tropical ginger flower spikes flanking BOTH sides of the beach!
    const bananaBladeGeo = new THREE.BoxGeometry(1.15, 0.08, 4.6);
    const gingerGeo = new THREE.ConeGeometry(0.42, 2.4, 6);
    const shrubGeo = new THREE.DodecahedronGeometry(1.6, 1);
    const shrubMat = new THREE.MeshStandardMaterial({ color: 0x2f7525, roughness: 0.85 });

    const sideClusters: [number, number][] = [
      [-18, 12], [-21, 18], [-19, 25], [-16, 31],
      [18, 11], [21, 17], [20, 24], [17, 30],
    ];
    sideClusters.forEach(([sx, sz], i) => {
      const shrub = new THREE.Mesh(shrubGeo, shrubMat);
      shrub.position.set(sx, beachY + 1.1, sz);
      shrub.scale.set(1.5, 0.95, 1.35);
      g.add(shrub);

      // Broad radiating banana leaves
      for (let b = 0; b < 4; b++) {
        const ba = (b / 4) * Math.PI * 2 + i * 0.4;
        const leaf = new THREE.Mesh(bananaBladeGeo, bananaLeafMat);
        leaf.position.set(sx + Math.cos(ba) * 1.4, beachY + 2.8, sz + Math.sin(ba) * 1.4);
        leaf.rotation.y = -ba + Math.PI * 0.5;
        leaf.rotation.x = -0.35;
        g.add(leaf);
      }

      // Vibrant red tropical ginger flower spikes popping brightly against green leaves
      for (let fl = 0; fl < 3; fl++) {
        const fAng = (fl * 2.1) + i;
        const spike = new THREE.Mesh(gingerGeo, redGingerMat);
        spike.position.set(sx + Math.cos(fAng) * 1.35, beachY + 1.9 + (fl % 2) * 0.45, sz + Math.sin(fAng) * 1.35);
        spike.rotation.z = (fl - 1) * 0.14;
        g.add(spike);
      }
    });

    // Sanctuary treasure chest tucked gently on the sunny beach clearing beside the splash pool
    this.spawnWorldChestDirect('chest_banyan_twin_falls', cx + 14, beachY + 0.35, cz - 2);

    // 7. Protective Golden-Cyan Energy Dome Shield guarding the Grand Village entrance!
    const shieldMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      wireframe: false,
    });
    const shieldWireMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.28,
      wireframe: true,
      depthWrite: false,
    });
    const shieldGeo = new THREE.SphereGeometry(42, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const shieldDome = new THREE.Mesh(shieldGeo, shieldMat);
    shieldDome.position.set(0, beachY - 0.5, -18);
    const shieldWire = new THREE.Mesh(shieldGeo, shieldWireMat);
    shieldWire.position.set(0, beachY - 0.4, -18);
    shieldWire.scale.setScalar(1.005);
    g.add(shieldDome, shieldWire);

    this.addSceneObj(g);

    // 8. Build the Massive Amber Pine Grand Village (54 Two-Story Spacious Houses, Shops + Homes Behind Them,
    //    Player-Shaped Walking Villagers, All-Resource & Lv.15 Rare/Snow Pal Merchants, Hospitality Hosts!)
    this.buildAmberPineGrandVillage(cx - 72, cz - 55);
  }

  private spawnPlayerLikeVillager(
    id: string,
    name: string,
    role: string,
    x: number,
    y: number,
    z: number,
    yaw: number,
    tunicHex: number,
    hairHex: number,
    dialogue: string,
    nextGoal: string,
    extra?: {
      villageName?: string;
      personality?: 'friendly' | 'merchant' | 'stern' | 'scholar';
      isMerchant?: boolean;
      isHospitalityHost?: boolean;
      hospitalityMealName?: string;
      homePos?: { x: number; y: number; z: number };
      greetingLine?: string;
      conversationLine?: string;
      offers?: MerchantOffer[];
      noCollider?: boolean;
    }
  ): GuideNpcObject {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw;

    const tunicMat = new THREE.MeshStandardMaterial({ color: tunicHex, roughness: 0.72 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.62 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.75 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.5 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });

    // Player-like silhouette: Boots + Legs + Tunic + Belt + Two Arms + Head + Spiky Hair!
    [-0.14, 0.14].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.2), pantsMat);
      leg.position.set(lx, 0.42, 0);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.28), bootMat);
      boot.position.set(lx, 0.11, 0.03);
      g.add(leg, boot);
    });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.74, 0.32), tunicMat);
    torso.position.set(0, 1.06, 0);
    torso.castShadow = true;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.59, 0.1, 0.35), beltMat);
    belt.position.set(0, 0.78, 0);
    g.add(torso, belt);

    [-0.38, 0.38].forEach((ax) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.18), skinMat);
      arm.position.set(ax, 1.04, 0);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.2), tunicMat);
      sleeve.position.set(ax, 1.24, 0);
      g.add(arm, sleeve);
    });

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skinMat);
    head.position.set(0, 1.66, 0);
    head.castShadow = true;
    g.add(head);

    // Spiky hair crown matching the player character
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hairCap.position.set(0, 1.69, -0.02);
    g.add(hairCap);
    for (let sp = -2; sp <= 2; sp++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 5), hairMat);
      spike.position.set(sp * 0.08, 1.94, -0.02 + Math.abs(sp) * 0.02);
      spike.rotation.z = sp * -0.18;
      g.add(spike);
    }

    const haloColor = extra?.isMerchant
      ? 0xfacc15
      : extra?.isHospitalityHost
      ? 0xf472b6
      : 0x38bdf8;
    const haloMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshBasicMaterial({ color: haloColor, transparent: true, opacity: 0.9 })
    );
    haloMesh.position.y = 2.45;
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
      isHospitalityHost: extra?.isHospitalityHost,
      hospitalityMealName: extra?.hospitalityMealName,
      homePos: extra?.homePos,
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

  /**
   * MASSIVE AMBER PINE GRAND VILLAGE (Largest settlement on the island!):
   * - 54 Two-Story Spacious Houses arranged across 6 grand districts (~480m x 420m)
   * - Proper Market Shops along the Grand Avenue with Residential Homes directly behind each shop
   * - 24 Player-Shaped Villagers strolling the avenues
   * - All-Island Resource Shops, Lv.15 Rare & Ice/Snow Pal Merchants (Gold OR Barter!)
   * - Hospitality Villagers who invite you to their home, seat you, and serve hot cooked meals!
   */
  private buildAmberPineGrandVillage(centerX: number, centerZ: number) {
    const g = new THREE.Group();
    const plankTex = getWoodPlankTexture();
    const stoneTex = getStoneRuinTexture();

    const wallColors = [0xf5e6cc, 0xe8d5b7, 0xdbeafe, 0xfef3c7, 0xfce7f3, 0xdcfce7];
    const roofColors = [0x991b1b, 0x1e3a8a, 0x065f46, 0x92400e, 0x581c87, 0x7c2d12];
    const wallMats = wallColors.map((c) => new THREE.MeshStandardMaterial({ map: plankTex, color: c, roughness: 0.82 }));
    const roofMats = roofColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78 }));
    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x94a3b8, roughness: 0.88 });
    const timberMat = new THREE.MeshStandardMaterial({ map: plankTex, color: 0x5c3a21, roughness: 0.86 });
    const awningMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.7 });
    const awningBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.7 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 0.25, roughness: 0.2 });
    const roadMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xb8a382, roughness: 0.94 });

    // Grand Main Avenue & Cross-Boulevard Paving
    const mainRoad = new THREE.Mesh(new THREE.BoxGeometry(22, 0.24, 340), roadMat);
    const roadBaseY = Math.max(2.2, this.getGroundHeight(centerX, centerZ));
    mainRoad.position.set(centerX, roadBaseY - 0.08, centerZ);
    const crossRoad = new THREE.Mesh(new THREE.BoxGeometry(420, 0.24, 20), roadMat);
    crossRoad.position.set(centerX, roadBaseY - 0.08, centerZ);
    g.add(mainRoad, crossRoad);

    // 54 Two-Story Spacious Houses (9 columns x 6 rows across ~420m x 320m!)
    // Front avenue rows are Proper Shops with Residential Homes directly behind them!
    const cols = 9;
    const rows = 6;
    const spacingX = 46;
    const spacingZ = 52;
    const hospitalityHomes: { x: number; y: number; z: number }[] = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const hx = centerX + (c - (cols - 1) * 0.5) * spacingX + (c >= 4 ? 14 : -14);
        const hz = centerZ + (r - (rows - 1) * 0.5) * spacingZ + (r >= 3 ? 14 : -14);
        const hy = Math.max(2.0, this.getGroundHeight(hx, hz));
        const wMat = wallMats[idx % wallMats.length];
        const rMat = roofMats[idx % roofMats.length];
        const yaw = r < 3 ? 0 : Math.PI;
        const isShopFront = r === 2 || r === 3;
        const houseW = 16.5;
        const houseD = 14.5;
        const floorH = 4.6;

        // First 12 central shops & hospitality homes are fully enterable spacious halls!
        if (idx < 12 || isShopFront) {
          this.addEnterableHouse(
            `grand_village_house_${idx}`,
            hx,
            hy,
            hz,
            yaw,
            houseW,
            houseD,
            floorH,
            wMat,
            rMat,
            timberMat
          );
          if (hospitalityHomes.length < 6) {
            hospitalityHomes.push({ x: hx, y: hy + 0.35, z: hz });
          }
        } else {
          // Spacious Two-Story Residential House (ground floor + upper floor + balcony + pitched roof)
          const hGroup = new THREE.Group();
          hGroup.position.set(hx, hy, hz);
          hGroup.rotation.y = yaw;

          const baseFloor = new THREE.Mesh(new THREE.BoxGeometry(houseW, floorH, houseD), wMat);
          baseFloor.position.y = floorH * 0.5;
          hGroup.add(baseFloor);

          const door = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.3, 0.3), timberMat);
          door.position.set(0, 1.65, houseD * 0.5 + 0.08);
          hGroup.add(door);

          g.add(hGroup);
          this.registerBuildingBox({
            id: `gv_house_${idx}`,
            x: hx,
            y: hy,
            z: hz,
            halfW: houseW * 0.5,
            height: floorH * 2.2,
            halfD: houseD * 0.5,
            rotY: yaw,
          });
        }

        // Second Story + Upper Balcony + Glowing Windows + Grand Pitched Roof on ALL 54 houses!
        const upperGroup = new THREE.Group();
        upperGroup.position.set(hx, hy + floorH, hz);
        upperGroup.rotation.y = yaw;

        const secondFloor = new THREE.Mesh(new THREE.BoxGeometry(houseW * 0.96, floorH, houseD * 0.96), wMat);
        secondFloor.position.y = floorH * 0.5;
        upperGroup.add(secondFloor);

        const balcony = new THREE.Mesh(new THREE.BoxGeometry(houseW * 0.72, 0.28, 2.6), timberMat);
        balcony.position.set(0, 0.2, houseD * 0.5 + 1.1);
        upperGroup.add(balcony);

        [-4.5, 0, 4.5].forEach((wx) => {
          const win = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 0.22), glassMat);
          win.position.set(wx, floorH * 0.55, houseD * 0.48 + 0.05);
          upperGroup.add(win);
        });

        const roof = new THREE.Mesh(new THREE.ConeGeometry(houseW * 0.76, 4.2, 4), rMat);
        roof.rotation.y = Math.PI * 0.25;
        roof.position.y = floorH + 2.1;
        upperGroup.add(roof);

        // If Shop Front: add Proper Market Stall Awning & Display Counter in front, with Home directly behind!
        if (isShopFront) {
          const awning = new THREE.Mesh(
            new THREE.BoxGeometry(houseW * 0.85, 0.25, 3.8),
            idx % 2 === 0 ? awningMat : awningBlueMat
          );
          awning.position.set(0, -1.1, houseD * 0.5 + 2.2);
          awning.rotation.x = 0.22;
          const counter = new THREE.Mesh(new THREE.BoxGeometry(houseW * 0.75, 1.15, 1.3), timberMat);
          counter.position.set(0, -floorH + 0.6, houseD * 0.5 + 2.4);
          upperGroup.add(awning, counter);
        }

        // Stone plinth foundation
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(houseW + 1.0, 0.5, houseD + 1.0), stoneMat);
        plinth.position.set(0, -floorH + 0.15, 0);
        upperGroup.add(plinth);

        g.add(upperGroup);
      }
    }

    this.addSceneObj(g);

    // --- GRAND VILLAGE MERCHANTS (All Island Materials + Lv.15 Rare & Snow Pal Shops!) ---
    const plazaY = Math.max(2.2, this.getGroundHeight(centerX, centerZ));

    // 1. All-Island Resources & Elements Emporium (Spheres, Coal, Fiber, Ore, Sulfur, Shards, Organs, Cake)
    this.spawnPlayerLikeVillager(
      'gv_merchant_resources',
      'Merchant Tariq',
      'Grand Island Resource & Ball Emporium',
      centerX - 18,
      plazaY,
      centerZ + 12,
      Math.PI * 0.25,
      0x0ea5e9,
      0x1e293b,
      'Welcome to Amber Pine Grand Bazaar! I stock every material on the entire island — Capture Balls, Coal, Fiber, Ingots, Elemental Organs & Breeding Cakes!',
      'Buy any island material with Gold or trade your spare Wood/Stone.',
      {
        villageName: 'Amber Pine Grand Village',
        personality: 'merchant',
        isMerchant: true,
        greetingLine: 'Welcome, traveler! Every ball, mineral, coal, fiber & element from all islands is right here!',
        conversationLine: 'Need Capture Balls, Coal, Fiber, Sulfur, Shards, or a Breeding Cake? Pay with Gold or barter!',
        offers: [
          { id: 'gv_o_mega', productItem: 'spheresMega', productLabel: 'Mega Capture Orbs', productQty: 5, costItem: 'wood', costLabel: 'Wood', costQty: 15, goldPrice: 120 },
          { id: 'gv_o_giga', productItem: 'spheresGiga', productLabel: 'Giga Capture Orbs', productQty: 3, costItem: 'stone', costLabel: 'Stone', costQty: 20, goldPrice: 240 },
          { id: 'gv_o_coal', productItem: 'coal', productLabel: 'Refined Coal', productQty: 10, costItem: 'wood', costLabel: 'Wood', costQty: 12, goldPrice: 80 },
          { id: 'gv_o_fiber', productItem: 'fiber', productLabel: 'Tough Fiber', productQty: 15, costItem: 'stone', costLabel: 'Stone', costQty: 10, goldPrice: 60 },
          { id: 'gv_o_sulfur', productItem: 'sulfur', productLabel: 'Volcanic Sulfur', productQty: 8, costItem: 'wood', costLabel: 'Wood', costQty: 14, goldPrice: 95 },
          { id: 'gv_o_ingot', productItem: 'ingot', productLabel: 'Metal Ingots', productQty: 6, costItem: 'stone', costLabel: 'Stone', costQty: 18, goldPrice: 140 },
          { id: 'gv_o_shard', productItem: 'aetherShard', productLabel: 'Crystal Shards', productQty: 8, costItem: 'berries', costLabel: 'Berries', costQty: 12, goldPrice: 160 },
          { id: 'gv_o_flame', productItem: 'flameOrgan', productLabel: 'Flame Organs', productQty: 5, costItem: 'coal', costLabel: 'Coal', costQty: 5, goldPrice: 130 },
          { id: 'gv_o_aqua', productItem: 'aquaticFluids', productLabel: 'Aquatic Fluids', productQty: 5, costItem: 'fiber', costLabel: 'Fiber', costQty: 8, goldPrice: 120 },
          { id: 'gv_o_cake', productItem: 'breedingCake', productLabel: 'Breeding Cake', productQty: 1, costItem: 'berries', costLabel: 'Berries', costQty: 15, goldPrice: 150 },
          { id: 'gv_o_tonic', productItem: 'shockTonic', productLabel: 'Shock-Insulator Tonic', productQty: 2, costItem: 'aetherShard', costLabel: 'Crystal Shards', costQty: 3, goldPrice: 140 },
          { id: 'gv_o_meal', productItem: 'cookedFood', productLabel: 'Hot Cooked Stove Meals', productQty: 4, costItem: 'wood', costLabel: 'Wood', costQty: 10, goldPrice: 70 },
        ],
      }
    );

    // 2. Snow & Ice Pal Trader (Sells Rare Snow-Region Ice Pals up to Lv.15 right here in Green Haven!)
    this.spawnPlayerLikeVillager(
      'gv_merchant_snow_pals',
      'Snow-Trader Zain',
      'Exotic Ice & Snow Pal Dealer (Lv.10-15)',
      centerX + 18,
      plazaY,
      centerZ + 12,
      -Math.PI * 0.25,
      0x38bdf8,
      0xf8fafc,
      'Normally you have to trek all the way to the frozen Snow Continent for Ice Pals — I smuggle Lv.10–15 Snow & Rare Pals right into Green Haven!',
      'Buy Ice & Rare Pals with Gold or trade resources!',
      {
        villageName: 'Amber Pine Grand Village',
        personality: 'merchant',
        isMerchant: true,
        greetingLine: 'Looking for Frost & Snow Pals without freezing in the Snow Biome? You found the right shop!',
        conversationLine: 'I have Lv.12–15 Ice Penguins, Frost Foxes, Snow Cats, and Crystal Kings — buy with Gold or barter!',
        offers: [
          { id: 'gv_pal_penking', productItem: 'gold', productLabel: 'Lv.15 Penking (Ice/Water · Snow Pal)', productQty: 1, costItem: 'ingot', costLabel: 'Metal Ingots', costQty: 6, goldPrice: 320, palSpeciesId: 'penking', palLevel: 15, isSnowPal: true },
          { id: 'gv_pal_sibelyx', productItem: 'gold', productLabel: 'Lv.15 Sibelyx (Ice · Rare Snow Pal)', productQty: 1, costItem: 'aetherShard', costLabel: 'Crystal Shards', costQty: 8, goldPrice: 380, palSpeciesId: 'sibelyx', palLevel: 15, isSnowPal: true, isRare: true },
          { id: 'gv_pal_jolthog_cryst', productItem: 'gold', productLabel: 'Lv.13 Jolthog Cryst (Ice · Snow Pal)', productQty: 1, costItem: 'coal', costLabel: 'Coal', costQty: 8, goldPrice: 240, palSpeciesId: 'jolthog_cryst', palLevel: 13, isSnowPal: true },
          { id: 'gv_pal_mau_cryst', productItem: 'gold', productLabel: 'Lv.14 Mau Cryst (Ice · Snow Pal)', productQty: 1, costItem: 'leather', costLabel: 'Leather', costQty: 6, goldPrice: 260, palSpeciesId: 'mau_cryst', palLevel: 14, isSnowPal: true },
          { id: 'gv_pal_kingpaca_cryst', productItem: 'gold', productLabel: 'Lv.15 Kingpaca Cryst (Ice · Rare Snow Boss)', productQty: 1, costItem: 'ingot', costLabel: 'Metal Ingots', costQty: 10, goldPrice: 460, palSpeciesId: 'kingpaca_cryst', palLevel: 15, isSnowPal: true, isRare: true },
        ],
      }
    );

    // 3. Rare & Elite Pal Merchant (Lv.12-15 Rare Pals: Anubis, Kitsun, Lunaris, Grizzbolt Cub, Fenglope!)
    this.spawnPlayerLikeVillager(
      'gv_merchant_rare_pals',
      'Beastmaster Bilal',
      'Rare & Elite Pal Trader (Up to Lv.15)',
      centerX,
      plazaY,
      centerZ - 18,
      0,
      0xf59e0b,
      0x451a03,
      'I trade rare Lv.12–15 Pals you rarely see in Green Haven! Pay in Gold or barter your crafted supplies.',
      'Build your dream squad or Breeding Farm pair right here!',
      {
        villageName: 'Amber Pine Grand Village',
        personality: 'merchant',
        isMerchant: true,
        greetingLine: 'Hail, Tamer! Want a rare Anubis, Kitsun, Lunaris, or Fenglope up to Lv.15?',
        conversationLine: 'Every beast I sell keeps all 20 of its special combat skills after joining you!',
        offers: [
          { id: 'gv_pal_anubis', productItem: 'gold', productLabel: 'Lv.15 Anubis (Rare Ground Warrior)', productQty: 1, costItem: 'ingot', costLabel: 'Metal Ingots', costQty: 8, goldPrice: 420, palSpeciesId: 'anubis', palLevel: 15, isRare: true },
          { id: 'gv_pal_kitsun', productItem: 'gold', productLabel: 'Lv.14 Kitsun (Rare Fire Fox)', productQty: 1, costItem: 'flameOrgan', costLabel: 'Flame Organs', costQty: 5, goldPrice: 350, palSpeciesId: 'kitsun', palLevel: 14, isRare: true },
          { id: 'gv_pal_lunaris', productItem: 'gold', productLabel: 'Lv.14 Lunaris (Rare Astral Pal)', productQty: 1, costItem: 'aetherShard', costLabel: 'Crystal Shards', costQty: 7, goldPrice: 340, palSpeciesId: 'lunaris', palLevel: 14, isRare: true },
          { id: 'gv_pal_fenglope', productItem: 'gold', productLabel: 'Lv.15 Fenglope (Rare Cloud Mount)', productQty: 1, costItem: 'leather', costLabel: 'Leather', costQty: 7, goldPrice: 310, palSpeciesId: 'fenglope', palLevel: 15, isRare: true },
          { id: 'gv_pal_grizzbolt_cub', productItem: 'gold', productLabel: 'Lv.15 Grizzbolt (Rare Electric Titan)', productQty: 1, costItem: 'ingot', costLabel: 'Metal Ingots', costQty: 12, goldPrice: 520, palSpeciesId: 'grizzbolt', palLevel: 15, isRare: true },
        ],
      }
    );

    // 4. Hospitality Hosts (مہمان نوازی — Invite you to their home, seat you down, serve a hot cooked feast!)
    const hostSpecs = [
      { id: 'gv_host_1', name: 'Amina (Hospitality Host)', meal: 'Spiced Lamball Karahi & Warm Naan', tunic: 0xec4899, hair: 0x1f2937, ox: -34, oz: -10 },
      { id: 'gv_host_2', name: 'Uncle Rashid (Village Elder)', meal: 'Golden Berry Pulao & Grilled Poultry', tunic: 0x10b981, hair: 0x94a3b8, ox: 34, oz: -10 },
      { id: 'gv_host_3', name: 'Hina (Bazaar Hostess)', meal: 'Hot Mushroom Stew & Honey Apples', tunic: 0xa855f7, hair: 0x3b1f0e, ox: -34, oz: 28 },
    ];
    hostSpecs.forEach((h, hi) => {
      const hx = centerX + h.ox;
      const hz = centerZ + h.oz;
      const hy = Math.max(2.0, this.getGroundHeight(hx, hz));
      const home = hospitalityHomes[hi] ?? { x: hx, y: hy + 0.35, z: hz };
      this.spawnPlayerLikeVillager(
        h.id,
        h.name,
        'Warm Hospitality Host',
        hx,
        hy,
        hz,
        hi % 2 === 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        h.tunic,
        h.hair,
        `Assalam-o-Alaikum, traveler! You look exhausted from the road. Come inside my home, sit down, and let me serve you ${h.meal}!`,
        'Accept their hospitality to sit inside their home and enjoy a free hot cooked meal!',
        {
          villageName: 'Amber Pine Grand Village',
          personality: 'friendly',
          isHospitalityHost: true,
          hospitalityMealName: h.meal,
          homePos: home,
          greetingLine: `Welcome to our home, friend! Please come inside — I just cooked ${h.meal} on the stove!`,
          conversationLine: `Sit comfortably at our table! Eat as much ${h.meal} as you like — full health, full stomach, and take 2 hot meals for your journey!`,
        }
      );
    });

    // 5. 18 Player-Shaped Walking Villagers strolling naturally along the Grand Village avenues!
    const villagerTunics = [0x0d9488, 0x2563eb, 0xd97706, 0x7c3aed, 0x059669, 0xdc2626, 0x0284c7, 0xca8a04];
    const villagerHairs = [0x1e1b18, 0x451a03, 0x78350f, 0x334155, 0x92400e];
    const villagerNames = [
      'Farhan', 'Sana', 'Usman', 'Nadia', 'Hamza', 'Zara', 'Kamran', 'Ayesha', 'Imran',
      'Mariam', 'Saad', 'Hira', 'Danish', 'Sadia', 'Faisal', 'Kiran', 'Omar', 'Noor',
    ];
    for (let vi = 0; vi < villagerNames.length; vi++) {
      const laneX = centerX + ((vi % 6) - 2.5) * 44;
      const laneZ = centerZ + (Math.floor(vi / 6) - 1) * 62;
      const vy = Math.max(2.0, this.getGroundHeight(laneX, laneZ));
      const npc = this.spawnPlayerLikeVillager(
        `gv_villager_${vi}`,
        villagerNames[vi],
        'Grand Village Citizen',
        laneX,
        vy,
        laneZ,
        vi * 0.8,
        villagerTunics[vi % villagerTunics.length],
        villagerHairs[vi % villagerHairs.length],
        'This Grand Village is protected by the Lv.60 Thunder Guardian perched on the Giant Banyan Tree!',
        'Visit Merchant Tariq for all island materials, Snow-Trader Zain for Ice Pals, or our Hospitality Hosts for hot meals!',
        {
          villageName: 'Amber Pine Grand Village',
          personality: 'friendly',
          noCollider: true,
          greetingLine: `Hello! Lovely day in Amber Pine Grand Village, isn't it?`,
          conversationLine: `Remember: cook your berries and meat on a stove, and bring Shock-Insulator Tonic if you challenge the Lv.60 Grizzbolt on the Giant Tree!`,
        }
      );
      this.oasisStrollers.push({
        npc,
        homeX: laneX,
        homeZ: laneZ,
        rx: 14 + (vi % 3) * 8,
        rz: 16 + (vi % 4) * 7,
        phase: vi * 0.9,
        speed: 0.14 + (vi % 3) * 0.04,
        baseY: vy,
      });
    }
  }

  /**
   * IMAGE 2: West Ancient Carved Sandstone Temple Wall & Ruins (-1080, -260) + Mirror Pool (-1080, -355).
   * Uses procedural ashlar masonry + carved spiral/chevron frieze CanvasTexture & bump map!
   */
  private buildWestCarvedTempleRuins() {
    const tx = TEMPLE_RUINS_X;
    const tz = TEMPLE_RUINS_Z;
    const gy = Math.max(3.5, this.getGroundHeight(tx, tz));
    const g = new THREE.Group();

    const carvedTex = getCarvedTempleTexture();
    carvedTex.repeat.set(3.2, 1.2);
    const carvedBump = getCarvedTempleBumpTexture();
    carvedBump.repeat.set(3.2, 1.2);

    const templeMat = new THREE.MeshStandardMaterial({
      map: carvedTex,
      bumpMap: carvedBump,
      bumpScale: 0.52,
      color: 0xecccb6,
      roughness: 0.82,
      metalness: 0.04,
    });
    const pillarMat = new THREE.MeshStandardMaterial({
      map: carvedTex,
      color: 0xe4bfa8,
      roughness: 0.84,
    });
    const canyonMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.5,
      color: 0xa47b6c,
      roughness: 0.9,
    });

    // Monumental Carved Temple Back Wall nestled into rosy sandstone canyon cliffs (Image 2 hero centerpiece!)
    const mainWall = new THREE.Mesh(new THREE.BoxGeometry(8, 28, 52), templeMat);
    mainWall.position.set(tx - 24, gy + 13, tz);
    mainWall.receiveShadow = true;
    g.add(mainWall);
    this.buildingColliders.push({
      id: 'west_temple_backwall',
      x: tx - 24,
      y: gy,
      z: tz,
      halfW: 4.4,
      height: 28,
      halfD: 26.5,
      rotY: 0,
    });

    // Ornate Stepped Cornice Molding & Recessed Archway Portal
    const corniceTop = new THREE.Mesh(new THREE.BoxGeometry(10.5, 2.6, 55), pillarMat);
    corniceTop.position.set(tx - 23, gy + 26.5, tz);
    const alcoveL = new THREE.Mesh(new THREE.BoxGeometry(4.5, 11, 5), pillarMat);
    alcoveL.position.set(tx - 18.5, gy + 5.5, tz - 6.5);
    const alcoveR = new THREE.Mesh(new THREE.BoxGeometry(4.5, 11, 5), pillarMat);
    alcoveR.position.set(tx - 18.5, gy + 5.5, tz + 6.5);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.0, 18.5), pillarMat);
    lintel.position.set(tx - 18.5, gy + 12.2, tz);
    g.add(alcoveL, alcoveR, lintel, corniceTop);

    // Canyon rock overhangs framing the top & sides of the temple wall
    const cragGeo = new THREE.DodecahedronGeometry(1, 1);
    [
      [-32, 27, -18, 12, 9, 10],
      [-31, 28, 16, 13, 10, 11],
      [-28, 14, -30, 10, 16, 10],
      [-28, 14, 30, 11, 16, 10],
    ].forEach(([ox, oy, oz, sx, sy, sz], idx) => {
      const m = new THREE.Mesh(cragGeo, canyonMat);
      m.position.set(tx + ox, gy + oy, tz + oz);
      m.scale.set(sx, sy, sz);
      m.rotation.set(idx * 0.2, idx * 0.6, 0.1);
      g.add(m);
    });

    // Broken Fluted Foreground Temple Pillars & Carved Altar Courtyard
    const pillars: [number, number, number][] = [
      [-6, -16, 11.5],
      [-6, 16, 9.2],
      [10, -14, 6.2],
      [10, 14, 7.6],
      [22, -8, 3.8],
      [22, 8, 5.1],
    ];
    pillars.forEach(([ox, oz, ph], idx) => {
      const px = tx + ox;
      const pz = tz + oz;
      const py = this.getGroundHeight(px, pz);
      const pMesh = new THREE.Mesh(new THREE.BoxGeometry(2.6, ph, 2.6), pillarMat);
      pMesh.position.set(px, py + ph * 0.5, pz);
      pMesh.rotation.y = (idx % 2) * 0.12;
      g.add(pMesh);
      this.registerStaticCollider({ id: `west_temple_pillar_${idx}`, x: px, y: py, z: pz, radius: 1.5, height: ph });
    });

    // Sunlit Golden-Yellow Autumn Flowers & Foliage Clusters in foreground (Image 2 signature accent!)
    const flowerGeo = new THREE.ConeGeometry(0.42, 1.55, 5);
    const flowerMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.7 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.72 });
    const flInst = new THREE.InstancedMesh(flowerGeo, flowerMat, 36);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2;
      const rad = 8 + (i % 5) * 4.5;
      const fx = tx + 6 + Math.cos(ang) * rad;
      const fz = tz + Math.sin(ang) * rad;
      const fy = Math.max(2.0, this.getGroundHeight(fx, fz));
      dummy.position.set(fx, fy + 0.65, fz);
      dummy.rotation.set(0.25, ang, 0.2);
      dummy.scale.setScalar(0.85 + (i % 3) * 0.25);
      dummy.updateMatrix();
      flInst.setMatrixAt(i, dummy.matrix);
      flInst.setColorAt(i, i % 3 === 0 ? orangeMat.color : flowerMat.color);
    }
    if (flInst.instanceColor) flInst.instanceColor.needsUpdate = true;
    g.add(flInst);

    this.spawnWorldChestDirect('chest_west_carved_temple', tx - 14, gy + 0.35, tz);
    this.addSceneObj(g);
  }

  /**
   * IMAGE 1: NW Skyfang Jagged Cliff Spire (-860, -940), Glowing Blue-Aura Anubis Guardian on Peak,
   * Golden-Orange Autumn Ridge Trees, NW Spire Mirror Lake (-780, -840) & Watchtower (-910, -830).
   */
  private buildNWSkyfangCliffSpire() {
    const sx = SKYFANG_SPIRE_X;
    const sz = SKYFANG_SPIRE_Z;
    const baseY = Math.max(4.0, this.getGroundHeight(sx, sz));
    const g = new THREE.Group();

    const graniteMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.52,
      color: 0x9aa0aa,
      roughness: 0.86,
    });
    const darkGraniteMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      color: 0x8d939e,
      roughness: 0.88,
    });

    // Dramatic Towering Jagged Cliff Spire jutting straight into the bright azure sky (Image 1!)
    const spire = new THREE.Group();
    spire.position.set(sx, baseY - 2, sz);

    const core = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 19.5, 52, 7), graniteMat);
    core.position.y = 26;
    const fangL = new THREE.Mesh(new THREE.ConeGeometry(8.8, 36, 5), darkGraniteMat);
    fangL.position.set(-6.8, 40, 2.5);
    fangL.rotation.z = 0.24;
    const fangR = new THREE.Mesh(new THREE.ConeGeometry(7.2, 32, 5), graniteMat);
    fangR.position.set(7.4, 38, -2.0);
    fangR.rotation.z = -0.18;
    const cliffButtress = new THREE.Mesh(new THREE.BoxGeometry(16, 28, 12), darkGraniteMat);
    cliffButtress.position.set(16, 13, 4);
    cliffButtress.rotation.y = 0.35;
    spire.add(core, fangL, fangR, cliffButtress);

    // Glowing Blue-Aura Anubis Guardian Perched on the Very Peak!
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x464e63, roughness: 0.55, metalness: 0.25 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6, roughness: 0.25 });
    const blueAuraMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const peakTop = 52;
    const guardianBody = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 4.2, 8), obsidianMat);
    guardianBody.position.y = peakTop + 2.1;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.38, 6, 12), goldMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = peakTop + 3.9;
    const head = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.4, 6), obsidianMat);
    head.rotation.x = Math.PI * 0.42;
    head.position.set(0, peakTop + 5.2, 0.8);
    [-0.75, 0.75].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.35, 3.0, 5), obsidianMat);
      ear.position.set(ex, peakTop + 7.2, -0.2);
      spire.add(ear);
    });
    const orbL = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), blueAuraMat);
    orbL.position.set(-2.9, peakTop + 3.6, 0.6);
    const orbR = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), blueAuraMat);
    orbR.position.set(2.9, peakTop + 3.6, 0.6);
    const auraRing = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.16, 8, 24), blueAuraMat);
    auraRing.rotation.x = Math.PI / 2;
    auraRing.position.y = peakTop + 2.6;
    this.skyfangAuraRings.push(auraRing);
    spire.add(guardianBody, collar, head, orbL, orbR, auraRing);
    g.add(spire);

    this.registerStaticCollider({ id: 'skyfang_cliff_spire', x: sx, y: baseY, z: sz, radius: 15.5, height: 52 });

    // Golden-Orange Autumn Ridge Trees + Emerald Crevice Shrubs (Image 1!)
    const trunkMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x5c3e2a, roughness: 0.9 });
    const leafGeo = new THREE.ConeGeometry(3.2, 8.2, 6);
    const trees: [number, number, number, number][] = [
      [-32, 22, 1.35, 0xea580c],
      [-24, 30, 1.15, 0xf97316],
      [-40, 10, 1.2, 0xd97706],
      [26, 20, 1.1, 0x3b8c32], // Green cliffside foliage
      [20, -18, 1.25, 0x4b993a],
      [-18, -28, 1.3, 0xea580c],
    ];
    const tInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.55, 4.5, 5), trunkMat, trees.length);
    const cInst = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), trees.length);
    const dummy = new THREE.Object3D();
    const cTmp = new THREE.Color();
    trees.forEach(([ox, oz, sc, hex], i) => {
      const tx = sx + ox;
      const tz = sz + oz;
      const ty = Math.max(2, this.getGroundHeight(tx, tz));
      dummy.position.set(tx, ty + 2 * sc, tz);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      tInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 6.4 * sc, tz);
      dummy.scale.set(sc, sc * 1.15, sc);
      dummy.updateMatrix();
      cInst.setMatrixAt(i, dummy.matrix);
      cInst.setColorAt(i, cTmp.setHex(hex));
    });
    if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
    g.add(tInst, cInst);

    // Far Building: NW Cliffside Watchtower overlooking Skyfang Spire Lake (-910, -830)
    const wx = -910;
    const wz = -830;
    const wy = Math.max(4.0, this.getGroundHeight(wx, wz));
    const wallMat = new THREE.MeshStandardMaterial({ map: getStoneRuinTexture(), color: 0xd6d3d1, roughness: 0.82 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 });
    this.addEnterableHouse('nw_skyfang_watchtower', wx, wy, wz, 0.9, 6.2, 6.2, 4.8, wallMat, roofMat, trunkMat);
    this.spawnWorldChestDirect('chest_nw_skyfang_watchtower', wx, wy + 0.35, wz);

    // Keep references used cleanly
    void NW_SPIRE_LAKE_X;
    void NW_SPIRE_LAKE_Z;
    void WEST_MIRROR_LAKE_X;
    void WEST_MIRROR_LAKE_Z;
    void NE_AZURE_LAKE_X;
    void NE_AZURE_LAKE_Z;

    this.addSceneObj(g);
  }

  /**
   * IMAGE 1 (Round 2): SW Autumn Market Camp (-420, 740)
   * Sunlit sandy courtyard, timber plank lean-to stalls, glowing campfire, Trader NPC & supply chest!
   */
  private buildAutumnMarketCamp() {
    const mx = AUTUMN_MARKET_X;
    const mz = AUTUMN_MARKET_Z;
    const gy = Math.max(3.0, this.getGroundHeight(mx, mz));
    const g = new THREE.Group();

    const plankMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0xa47c52, roughness: 0.88 });
    const darkTimberMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x6b4b30, roughness: 0.9 });
    const tarpMat = new THREE.MeshStandardMaterial({ color: 0xe6d6bc, roughness: 0.82 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x8f6239, roughness: 0.85 });

    // 2 timber plank lean-to stalls & rustic supply shack
    const stalls: [number, number, number][] = [
      [-14, -8, 0.35],
      [15, -6, -0.45],
      [2, -20, 0.0],
    ];
    stalls.forEach(([ox, oz, rot], idx) => {
      const sx = mx + ox;
      const sz = mz + oz;
      const sy = this.getGroundHeight(sx, sz);
      const sg = new THREE.Group();
      sg.position.set(sx, sy, sz);
      sg.rotation.y = rot;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.28, 4.4), idx === 1 ? tarpMat : roofMat);
      roof.position.set(0, 3.0, 0);
      roof.rotation.x = 0.2;
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.6, 0.28), plankMat);
      backWall.position.set(0, 1.3, -1.7);
      const counter = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.08, 1.15), darkTimberMat);
      counter.position.set(0, 0.54, 0.85);
      sg.add(roof, backWall, counter);
      [-3.1, 3.1].forEach((px) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.1, 0.24), darkTimberMat);
        post.position.set(px, 1.55, 1.6);
        sg.add(post);
      });
      g.add(sg);
      this.addOrientedBuildingBox(`am_stall_back_${idx}`, sx - Math.sin(rot) * 1.7, sy, sz - Math.cos(rot) * 1.7, 3.4, 2.8, 0.28, rot, false);
      this.addOrientedBuildingBox(`am_stall_desk_${idx}`, sx + Math.sin(rot) * 0.85, sy, sz + Math.cos(rot) * 0.85, 2.85, 1.35, 0.65, rot, false);
    });

    // Warm central campfire + glowing embers
    const fireRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.25, 6, 12), new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.9 }));
    fireRing.rotation.x = Math.PI / 2;
    fireRing.position.set(mx, gy + 0.16, mz + 2);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.45, 7), new THREE.MeshBasicMaterial({ color: 0xfb923c }));
    flame.position.set(mx, gy + 0.85, mz + 2);
    g.add(fireRing, flame);

    // Bright Golden-Amber Autumn Trees (InstancedMesh, zero black rocks!)
    const treeSpots: [number, number, number][] = [
      [-26, -12, 1.25], [-22, 14, 1.15], [26, -14, 1.3], [24, 12, 1.15], [-10, -32, 1.25], [14, -30, 1.2],
    ];
    const tInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.38, 0.58, 4.8, 6), darkTimberMat, treeSpots.length);
    const cInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }),
      treeSpots.length
    );
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    treeSpots.forEach(([ox, oz, sc], i) => {
      const tx = mx + ox;
      const tz = mz + oz;
      const ty = this.getGroundHeight(tx, tz);
      dummy.position.set(tx, ty + 2.2 * sc, tz);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      tInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, ty + 6.0 * sc, tz);
      dummy.scale.set(4.0 * sc, 3.3 * sc, 3.8 * sc);
      dummy.updateMatrix();
      cInst.setMatrixAt(i, dummy.matrix);
      cInst.setColorAt(i, col.setHex(i % 2 === 0 ? 0xf59e0b : 0xf97316));
    });
    if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
    g.add(tInst, cInst);

    this.spawnGuideNpc(
      'merchant_autumn_market',
      'Trader Harlan',
      'Autumn Camp Outfitter',
      mx + 2,
      gy,
      mz - 21.8,
      0,
      0xd97706,
      'This warm canyon market connects Twin Falls straight to Amber Pine Valley!',
      'Watch for Fire Fox and Cloud Deer roaming along the golden rim.',
      {
        villageName: 'Autumn Market Camp',
        personality: 'merchant',
        isMerchant: true,
        greetingLine: 'Warm yourself by the fire, traveler! Fresh gear and spheres right here.',
        conversationLine: 'Everything here is traded fair and bright under the golden trees.',
        offers: [
          { id: 'am_mega', productItem: 'spheresMega', productLabel: 'Mega Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone', costQty: 16 },
          { id: 'am_giga', productItem: 'spheresGiga', productLabel: 'Giga Sphere', productQty: 1, costItem: 'coal', costLabel: 'Coal', costQty: 18 },
          { id: 'am_aid', productItem: 'firstAid', productLabel: 'First-Aid Pack', productQty: 1, costItem: 'sticks', costLabel: 'Sticks', costQty: 9 },
        ],
      }
    );
    this.spawnWorldChestDirect('chest_autumn_market', mx - 14, gy + 0.35, mz - 9.2);
    this.addSceneObj(g);
  }

  /**
   * IMAGE 2 (Round 2): NW Suncrest Cliffside Citadel Town (-1160, -680)
   * Elevated sunlit timber-and-stone town on arches with terracotta-orange pitched roofs & balconies!
   */
  private buildCliffsideCitadelTown() {
    const cx = CLIFFSIDE_CITADEL_X;
    const cz = CLIFFSIDE_CITADEL_Z;
    const gy = Math.max(8.0, this.getGroundHeight(cx, cz));
    const g = new THREE.Group();

    const stoneMat = new THREE.MeshStandardMaterial({ map: getStoneRuinTexture(), color: 0xe6dacb, roughness: 0.78 });
    const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xd96b3b, roughness: 0.72 });
    const timberMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0xb08152, roughness: 0.85 });

    // Elevated carved stone terrace arches & timber balcony promenade
    const platform = new THREE.Mesh(new THREE.BoxGeometry(58, 3.6, 38), stoneMat);
    platform.position.set(cx, gy - 1.2, cz);
    g.add(platform);

    // Row of sunlit multi-story terracotta-roofed castle houses (clean bright palette!)
    const houses: [number, number, number][] = [
      [-18, -8, 0],
      [0, -10, 0],
      [18, -8, 0],
      [-14, 12, Math.PI],
      [14, 12, Math.PI],
    ];
    houses.forEach(([ox, oz, rot], idx) => {
      const hx = cx + ox;
      const hz = cz + oz;
      this.addEnterableHouse(`citadel_h${idx}`, hx, gy + 0.6, hz, rot, 7.6, 6.4, 4.4, stoneMat, terracottaMat, timberMat, 'cottage');
    });

    // Glowing lantern posts along central balcony street
    [-16, -6, 6, 16].forEach((lx) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.6, 6), timberMat);
      post.position.set(cx + lx, gy + 2.4, cz + 2);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), this.sharedWindowGlowMat);
      bulb.position.set(cx + lx, gy + 4.3, cz + 2);
      g.add(post, bulb);
      this.registerStaticCollider({ id: `citadel_lamp_${lx}`, x: cx + lx, y: gy + 0.6, z: cz + 2, radius: 0.35, height: 4.0 });
    });

    this.spawnGuideNpc(
      'merchant_citadel_warden',
      'Warden Serena',
      'Citadel Quartermaster',
      cx,
      gy + 0.6,
      cz + 1.5,
      0,
      0x0284c7,
      'Suncrest Citadel overlooks the western bay under bright clear skies!',
      'Rare Storm Hawks (Beakon) soar above these terracotta rooftops.',
      {
        villageName: 'Suncrest Citadel Town',
        personality: 'merchant',
        isMerchant: true,
        greetingLine: 'Welcome to the high cliff citadel, explorer! Finest supplies in the North-West.',
        conversationLine: 'Every terrace was built to catch the golden afternoon breeze.',
        offers: [
          { id: 'cit_ultra', productItem: 'spheresUltra', productLabel: 'Ultra Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone', costQty: 40 },
          { id: 'cit_ingot', productItem: 'ingot', productLabel: 'Refined Ingot', productQty: 1, costItem: 'coal', costLabel: 'Coal', costQty: 9 },
          { id: 'cit_food', productItem: 'cookedFood', productLabel: 'Cooked Meal', productQty: 2, costItem: 'wood', costLabel: 'Wood', costQty: 10 },
        ],
      }
    );
    this.spawnWorldChestDirect('chest_cliffside_citadel', cx + 18, gy + 0.95, cz - 8);
    this.addSceneObj(g);
  }

  /**
   * IMAGE 3 (Round 2): NW Blossom Manor Shrine (-640, -1180)
   * Vermilion Torii gate, wide wooden stairs, white-plaster manor, stone guardian pedestals & blooming sakura!
   */
  private buildBlossomManorShrine() {
    const bx = BLOSSOM_MANOR_X;
    const bz = BLOSSOM_MANOR_Z;
    const gy = Math.max(3.5, this.getGroundHeight(bx, bz));
    const g = new THREE.Group();

    const vermilionMat = new THREE.MeshStandardMaterial({ color: 0xd93c2e, roughness: 0.56 });
    const whitePlasterMat = new THREE.MeshStandardMaterial({ color: 0xf8f6f2, roughness: 0.78 });
    const slateRoofMat = new THREE.MeshStandardMaterial({ color: 0x5c6676, roughness: 0.74 });
    const timberMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x6e4730, roughness: 0.85 });
    const stonePedMat = new THREE.MeshStandardMaterial({ color: 0xcbd2db, roughness: 0.84 });

    // Grand Vermilion Torii Gate with stone guardian pedestals
    const buildTorii = (tx: number, tz: number, ry: number, tag: string) => {
      const tg = new THREE.Group();
      tg.position.set(tx, this.getGroundHeight(tx, tz), tz);
      tg.rotation.y = ry;
      [-4.2, 4.2].forEach((px, idx) => {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.54, 8.8, 10), vermilionMat);
        pillar.position.set(px, 4.4, 0);
        tg.add(pillar);
        this.registerStaticCollider({ id: `${tag}_p${idx}`, x: tx + Math.cos(ry) * px, y: tg.position.y, z: tz - Math.sin(ry) * px, radius: 0.65, height: 8.8 });
      });
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.9, 1.15), vermilionMat);
      topBeam.position.y = 8.9;
      const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.65, 0.78), vermilionMat);
      lowerBeam.position.y = 6.9;
      tg.add(topBeam, lowerBeam);
      g.add(tg);
    };
    buildTorii(bx, bz + 16, 0, 'bm_torii');

    // Stone guardian pedestals flanking the Torii gate
    [-6.2, 6.2].forEach((ox, idx) => {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 1.4), stonePedMat);
      ped.position.set(bx + ox, gy + 0.8, bz + 14.5);
      const lion = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), stonePedMat);
      lion.position.set(bx + ox, gy + 2.1, bz + 14.5);
      g.add(ped, lion);
      this.registerStaticCollider({ id: `bm_ped_${idx}`, x: bx + ox, y: gy, z: bz + 14.5, radius: 1.0, height: 2.6 });
    });

    // Ornate White-Plaster & Dark-Timber Japanese Manor House
    this.addEnterableHouse('blossom_manor_main', bx, gy, bz - 6, 0, 10.5, 8.2, 5.2, whitePlasterMat, slateRoofMat, timberMat, 'japanese');

    // Blooming Pale-Pink Cherry Blossom Trees (InstancedMesh)
    const count = 18;
    const tInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.52, 5.4, 6), timberMat, count);
    const cInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.76 }),
      count
    );
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const rad = 18 + (i % 3) * 8;
      const tx = bx + Math.cos(ang) * rad;
      const tz = bz + Math.sin(ang) * rad;
      const ty = this.getGroundHeight(tx, tz);
      const sc = 0.95 + (i % 4) * 0.14;
      dummy.position.set(tx, ty + 2.4 * sc, tz);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      tInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, ty + 6.3 * sc, tz);
      dummy.scale.set(4.3 * sc, 3.2 * sc, 4.1 * sc);
      dummy.updateMatrix();
      cInst.setMatrixAt(i, dummy.matrix);
      cInst.setColorAt(i, col.setHex(i % 2 === 0 ? 0xfce7f3 : 0xf9a8d4));
    }
    if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
    g.add(tInst, cInst);

    this.spawnGuideNpc(
      'merchant_blossom_keeper',
      'Shrine Keeper Hana',
      'Blossom Manor Host',
      bx,
      gy + 0.48,
      bz - 5,
      0,
      0xdb2777,
      'Peaceful cherry blossoms bloom all year around Blossom Manor!',
      'Visit at twilight to spot rare Moon Lady (Selyne) gliding past the Torii gate.',
      {
        villageName: 'Blossom Manor Shrine',
        personality: 'merchant',
        isMerchant: true,
        greetingLine: 'Welcome to Blossom Manor Shrine! May the pink petals guide your journey.',
        conversationLine: 'Sacred spheres and warm meals are ready for every traveler.',
        offers: [
          { id: 'bm_dark', productItem: 'spheresDark', productLabel: 'Dark Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone', costQty: 32 },
          { id: 'bm_giga', productItem: 'spheresGiga', productLabel: 'Giga Sphere', productQty: 1, costItem: 'wood', costLabel: 'Wood', costQty: 22 },
          { id: 'bm_food', productItem: 'cookedFood', productLabel: 'Sweet Meal', productQty: 2, costItem: 'berries', costLabel: 'Berries', costQty: 12 },
        ],
      }
    );
    this.spawnWorldChestDirect('chest_blossom_manor', bx + 4, gy + 0.5, bz - 6);
    this.addSceneObj(g);
  }

  /**
   * IMAGE 4 (Round 2): South Sakura Torii Promenade (220, 880)
   * Wide sunny sandy trail passing beneath Twin Vermilion Torii Gates framed by pink cherry blossoms!
   */
  private buildSakuraToriiPromenade() {
    const px = SAKURA_PROMENADE_X;
    const pz = SAKURA_PROMENADE_Z;
    const gy = Math.max(2.8, this.getGroundHeight(px, pz));
    const g = new THREE.Group();

    const vermilionMat = new THREE.MeshStandardMaterial({ color: 0xde4230, roughness: 0.54 });
    const timberMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x734a31, roughness: 0.85 });

    // Twin iconic Vermilion Torii Gates framing the sunny promenade avenue
    [-16, 16].forEach((oz, gIdx) => {
      const tz = pz + oz;
      const tg = new THREE.Group();
      tg.position.set(px, this.getGroundHeight(px, tz), tz);
      [-5.2, 5.2].forEach((ox, pIdx) => {
        const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 9.6, 10), vermilionMat);
        colMesh.position.set(ox, 4.8, 0);
        tg.add(colMesh);
        this.registerStaticCollider({ id: `sp_torii_${gIdx}_${pIdx}`, x: px + ox, y: tg.position.y, z: tz, radius: 0.7, height: 9.6 });
      });
      const kasagi = new THREE.Mesh(new THREE.BoxGeometry(14.8, 1.0, 1.25), vermilionMat);
      kasagi.position.y = 9.7;
      const nuki = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.7, 0.82), vermilionMat);
      nuki.position.y = 7.4;
      tg.add(kasagi, nuki);
      g.add(tg);
    });

    // Double avenue of blooming pale-pink & soft-lavender cherry blossom trees (InstancedMesh)
    const count = 26;
    const tInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.54, 5.2, 6), timberMat, count);
    const cInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 }),
      count
    );
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const tx = px + side * (10 + (row % 3) * 3.5);
      const tz = pz - 32 + row * 5.4;
      const ty = Math.max(1.5, this.getGroundHeight(tx, tz));
      const sc = 1.0 + (i % 3) * 0.16;
      dummy.position.set(tx, ty + 2.3 * sc, tz);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      tInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, ty + 6.4 * sc, tz);
      dummy.scale.set(4.5 * sc, 3.4 * sc, 4.3 * sc);
      dummy.updateMatrix();
      cInst.setMatrixAt(i, dummy.matrix);
      cInst.setColorAt(i, col.setHex(i % 3 === 0 ? 0xfdf2f8 : i % 3 === 1 ? 0xfbcfe8 : 0xf9a8d4));
    }
    if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
    g.add(tInst, cInst);

    this.spawnGuideNpc(
      'merchant_sakura_promenade',
      'Petal Trader Yumi',
      'Southern Blossom Host',
      px + 8.2,
      gy,
      pz,
      -Math.PI * 0.5,
      0xec4899,
      'This sunny southern cherry blossom avenue leads straight toward Southern Harbor!',
      'A glowing Sky Ray and Sea Dragon often glide over these blooming trees.',
      {
        villageName: 'Sakura Torii Path',
        personality: 'merchant',
        isMerchant: true,
        greetingLine: 'Welcome under the Twin Torii Gates! Enjoy the bright sunlit blossoms.',
        conversationLine: 'Pick up special spheres or warm food before heading south to the harbor.',
        offers: [
          { id: 'sp_mega', productItem: 'spheresMega', productLabel: 'Mega Sphere', productQty: 2, costItem: 'stone', costLabel: 'Stone', costQty: 24 },
          { id: 'sp_ultra', productItem: 'spheresUltra', productLabel: 'Ultra Sphere', productQty: 1, costItem: 'coal', costLabel: 'Coal', costQty: 22 },
        ],
      }
    );
    this.spawnWorldChestDirect('chest_sakura_promenade', px - 7, gy + 0.35, pz);
    this.addSceneObj(g);
  }

  /**
   * Extra Fun South Location: Southern Harbor Village (-320, 1020)
   * Sunny coastal timber village, warm cottages, pier, lantern arch, Fisherman Trader & rare King Penguin!
   */
  private buildSouthHarborVillage() {
    const hx = SOUTH_HARBOR_X;
    const hz = SOUTH_HARBOR_Z;
    const gy = Math.max(2.2, this.getGroundHeight(hx, hz));
    const g = new THREE.Group();

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4e8d4, roughness: 0.8 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.68 });
    const timberMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x8b623c, roughness: 0.88 });

    // 3 cheerful coastal blue-roofed cottages
    [
      [-16, -10, 0.2],
      [16, -10, -0.2],
      [0, -24, 0],
    ].forEach(([ox, oz, rot], idx) => {
      this.addEnterableHouse(`south_harbor_h${idx}`, hx + ox, gy, hz + oz, rot, 6.8, 6.0, 3.8, wallMat, roofMat, timberMat, 'cottage');
    });

    // Long sunny wooden harbor pier
    const pier = new THREE.Mesh(new THREE.BoxGeometry(8, 0.55, 22), timberMat);
    pier.position.set(hx, gy + 0.15, hz + 14);
    g.add(pier);

    this.spawnGuideNpc(
      'merchant_south_harbor',
      'Captain Malik',
      'Harbor Trader',
      hx + 3.5,
      gy + 0.45,
      hz + 4,
      -0.3,
      0x0369a1,
      'South Harbor is bursting with sunshine, fresh fish, and friendly Water Pals!',
      'Look along the pier for rare King Penguin (Penking) and Duckie.',
      {
        villageName: 'Southern Harbor Village',
        personality: 'merchant',
        isMerchant: true,
        greetingLine: 'Ahoy explorer! Welcome to Southern Harbor Village — brightest cove on the map!',
        conversationLine: 'Trade extra wood or stone for high-grade Water & Capture supplies.',
        offers: [
          { id: 'sh_giga', productItem: 'spheresGiga', productLabel: 'Giga Sphere', productQty: 1, costItem: 'stone', costLabel: 'Stone', costQty: 26 },
          { id: 'sh_aid', productItem: 'firstAid', productLabel: 'First-Aid Pack', productQty: 2, costItem: 'wood', costLabel: 'Wood', costQty: 14 },
        ],
      }
    );
    this.spawnWorldChestDirect('chest_south_harbor', hx - 16, gy + 0.35, hz - 10);
    this.addSceneObj(g);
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
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.88 });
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
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.88 });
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
      { id: 'cave_emerald', name: 'Twin Titan Cavern Hall', x: -320, z: 320, entranceYaw: Math.PI * 0.72, rockHex: 0x626973, crystalHex: 0x22d3ee, isStarter: true },
      { id: 'cave_emerald_west', name: 'Emerald Western Hollow', x: -460, z: 220, entranceYaw: Math.PI * 0.5, rockHex: 0x6f757e, crystalHex: 0x38bdf8, isStarter: false },
      { id: 'cave_cinder', name: 'Obsidian Cave', x: cin.x - 140, z: cin.z - 120, entranceYaw: -Math.PI * 0.25, rockHex: 0x5c5358, crystalHex: 0xf97316, isStarter: false },
      { id: 'cave_frost', name: 'Astral Ice Cavern', x: fro.x - 120, z: fro.z + 110, entranceYaw: Math.PI * 0.15, rockHex: 0x7c8fa6, crystalHex: 0x67e8f9, isStarter: false },
      { id: 'cave_desert', name: 'Sunspire Canyon Cavern', x: des.x - 140, z: des.z + 120, entranceYaw: Math.PI * 0.65, rockHex: 0x9a8268, crystalHex: 0xfbbf24, isStarter: false },
    ];
    const caveConfigs = allCaveConfigs.filter((c) => (outerOnly ? !c.isStarter && this.belongsToOuterRegion(c.x, c.z, region) : c.isStarter));

    const crystalGeo = new THREE.OctahedronGeometry(0.58, 0);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x565c68, roughness: 0.92 });

    caveConfigs.forEach((cfg, localIdx) => {
      const cIdx = allCaveConfigs.findIndex((x) => x.id === cfg.id);
      void localIdx;
      const isColossalHall = cfg.id === 'cave_emerald';
      const gy = Math.max(2.2, this.getGroundHeight(cfg.x, cfg.z));
      const cave = new THREE.Group();
      cave.position.set(cfg.x, gy, cfg.z);

      const rockMat = new THREE.MeshStandardMaterial({
        map: getRockAlbedoTexture(),
        bumpMap: getRockBumpTexture(),
        bumpScale: isColossalHall ? 0.85 : 0.4,
        color: cfg.rockHex,
        roughness: 0.92,
      });
      const glowMat = new THREE.MeshStandardMaterial({
        color: cfg.crystalHex,
        emissive: cfg.crystalHex,
        emissiveIntensity: isColossalHall ? 1.05 : 0.85,
        roughness: 0.25,
      });

      if (isColossalHall) {
        // COLOSSAL TWIN-TITAN CAVERN HALL — ~136m wide interior, 48m vaulted ceiling, 26m grand arched entrance!
        const hallRad = 68;
        const innerFloorMat = new THREE.MeshStandardMaterial({
          map: getStoneRuinTexture(),
          color: 0x3b4252,
          roughness: 0.9,
        });
        const domeInnerMat = new THREE.MeshStandardMaterial({
          map: getRockAlbedoTexture(),
          color: 0x262c38,
          roughness: 0.96,
          side: THREE.BackSide,
        });
        const flameMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

        // Flat colossal walkable hall floor + wide stone apron at entrance
        const hallFloor = new THREE.Mesh(new THREE.CylinderGeometry(hallRad + 4, hallRad + 8, 2.0, 42), innerFloorMat);
        hallFloor.position.y = -0.85;
        hallFloor.receiveShadow = true;
        cave.add(hallFloor);

        // Register walkable floor slab so beasts, player & mounts always stand solidly on the giant arena floor
        this.registerWalkableDeck({
          x: cfg.x,
          z: cfg.z,
          halfW: hallRad - 1,
          halfD: hallRad - 1,
          rotY: 0,
          startY: gy + 0.15,
          endY: gy + 0.15,
        });

        // Outer colossal mountain cliff shell + smooth dark vaulted inner ceiling (48m tall — zero heads poking into sky!)
        const outerMountain = new THREE.Mesh(
          new THREE.SphereGeometry(hallRad + 6, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.54),
          rockMat
        );
        outerMountain.scale.set(1.06, 0.72, 1.06);
        outerMountain.position.y = 4.0;
        outerMountain.castShadow = true;
        outerMountain.receiveShadow = true;
        cave.add(outerMountain);

        const innerVault = new THREE.Mesh(
          new THREE.SphereGeometry(hallRad + 1.5, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
          domeInnerMat
        );
        innerVault.scale.set(1.02, 0.68, 1.02);
        innerVault.position.y = 3.5;
        cave.add(innerVault);

        this.registerCaveRoof({
          id: `${cfg.id}_hall`,
          name: cfg.name,
          x: cfg.x,
          y: gy,
          z: cfg.z,
          radius: hallRad - 2,
          ceilingY: gy + 44,
        });

        // Towering perimeter stone boulders leaving a giant 26m-wide open entrance archway!
        const wallCount = 32;
        for (let i = 0; i < wallCount; i++) {
          const ang = (i / wallCount) * Math.PI * 2;
          let diff = ang - cfg.entranceYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) < 0.24) continue; // Wide ~28m clean walk-in entrance opening

          const bx = Math.sin(ang) * (hallRad - 1);
          const bz = Math.cos(ang) * (hallRad - 1);
          const pillarH = 34 + (i % 4) * 5;
          const wallRock = new THREE.Mesh(new THREE.DodecahedronGeometry(8.5, 1), rockMat);
          wallRock.scale.set(1.2, pillarH / 12, 1.15);
          wallRock.position.set(bx, pillarH * 0.36, bz);
          wallRock.castShadow = false;
          wallRock.receiveShadow = true;
          cave.add(wallRock);

          this.registerStaticCollider({
            id: `${cfg.id}_wall_${i}`,
            x: cfg.x + bx,
            y: gy - 4,
            z: cfg.z + bz,
            radius: 7.4,
            height: 46,
          });
        }

        // Giant vaulted Entrance Archway + flanking sentinel pillars & roaring amber braziers
        const entDist = hallRad + 1.5;
        const entX = Math.sin(cfg.entranceYaw) * entDist;
        const entZ = Math.cos(cfg.entranceYaw) * entDist;
        const arch = new THREE.Mesh(new THREE.TorusGeometry(15.5, 4.2, 10, 22, Math.PI), rockMat);
        arch.position.set(entX, 8.5, entZ);
        arch.rotation.y = cfg.entranceYaw + Math.PI * 0.5;
        arch.castShadow = true;
        cave.add(arch);

        // Grand glowing approach runway + interior columns with crystal braziers
        const rightX = Math.cos(cfg.entranceYaw);
        const rightZ = -Math.sin(cfg.entranceYaw);
        [-14, 14].forEach((side, sIdx) => {
          const px = entX + rightX * side;
          const pz = entZ + rightZ * side;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.0, 24, 10), rockMat);
          post.position.set(px, 12, pz);
          cave.add(post);
          this.registerStaticCollider({
            id: `${cfg.id}_ent_pillar_${sIdx}`,
            x: cfg.x + px,
            y: gy - 3,
            z: cfg.z + pz,
            radius: 4.1,
            height: 28,
          });
          const brazier = new THREE.Mesh(new THREE.OctahedronGeometry(1.8, 0), flameMat);
          brazier.position.set(px * 0.96, 15.5, pz * 0.96);
          cave.add(brazier);
        });

        // Dramatic inner colonnade ring of lit crystal pillars framing the giant combat hall
        for (let k = 0; k < 10; k++) {
          const a = cfg.entranceYaw + Math.PI * 0.35 + (k / 9) * Math.PI * 1.3;
          const cx = Math.sin(a) * (hallRad * 0.62);
          const cz = Math.cos(a) * (hallRad * 0.62);
          const col = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.4, 28, 8), innerFloorMat);
          col.position.set(cx, 14, cz);
          cave.add(col);
          this.registerStaticCollider({
            id: `${cfg.id}_inner_col_${k}`,
            x: cfg.x + cx,
            y: gy - 1,
            z: cfg.z + cz,
            radius: 2.5,
            height: 30,
          });
          const cr = new THREE.Mesh(crystalGeo, glowMat);
          cr.scale.set(2.8, 7.2, 2.8);
          cr.position.set(cx, 6.2, cz);
          cave.add(cr);
          const torch = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), flameMat);
          torch.position.set(cx, 18.5, cz);
          cave.add(torch);
        }

        // Giant raised Boss Throne dais near the far back of the hall
        const backAng = cfg.entranceYaw + Math.PI;
        const dais = new THREE.Mesh(new THREE.CylinderGeometry(14, 16, 1.4, 18), innerFloorMat);
        dais.position.set(Math.sin(backAng) * 32, 0.55, Math.cos(backAng) * 32);
        cave.add(dais);

        this.addSceneObj(cave);
        return;
      }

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
              color: 0x6b717c,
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

  /**
   * Grand Primate Grotto: a 1-mile-long, fully roofed, pitch-black cavern. Walls, floor and a
   * solid rock ceiling enclose everything; two huge ape dens sit at the far ends with sleeping
   * nests, food stores and water pools. Only a torch / glowing crystals light it.
   * Uses merged/instanced geometry and ZERO dynamic PointLights to stay cheap.
   */
  private buildGrandGrotto() {
    const G = GRAND_GROTTO;
    const len = G.maxX - G.minX;
    const midX = (G.minX + G.maxX) / 2;
    const W = G.halfWidth * 2;
    const root = new THREE.Group();
    root.position.set(0, G.floorY, G.centerZ);

    const rockMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.5,
      color: 0x5b6273,
      roughness: 0.95,
      side: THREE.DoubleSide,
    });
    const floorMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0x5c6475,
      roughness: 0.95,
    });

    // Floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(len + 80, 2, W + 80), floorMat);
    floor.position.set(midX, -1, 0);
    floor.receiveShadow = true;
    root.add(floor);

    // Solid roof (completely covers the cavern - no sky, no light leaks)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(len + 80, 6, W + 80), rockMat);
    roof.position.set(midX, G.ceilingH + 3, 0);
    root.add(roof);

    // Four enclosing rock walls
    const wallLong = new THREE.BoxGeometry(len + 80, G.ceilingH + 6, 8);
    [-1, 1].forEach((s) => {
      const w = new THREE.Mesh(wallLong, rockMat);
      w.position.set(midX, G.ceilingH / 2, s * (G.halfWidth + 4));
      root.add(w);
    });
    const wallEnd = new THREE.BoxGeometry(8, G.ceilingH + 6, W + 80);
    [G.minX - 4, G.maxX + 4].forEach((ex) => {
      const w = new THREE.Mesh(wallEnd, rockMat);
      w.position.set(ex, G.ceilingH / 2, 0);
      root.add(w);
    });

    // Deterministic pseudo-random so the cave is identical every load
    let seed = 1337;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Stalagmites (floor) & stalactites (roof) — instanced
    const coneGeo = new THREE.ConeGeometry(1, 1, 7);
    const spikeCount = 900;
    const stalagmites = new THREE.InstancedMesh(coneGeo, rockMat, spikeCount);
    const stalactites = new THREE.InstancedMesh(coneGeo, rockMat, spikeCount);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const flip = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0));
    for (let i = 0; i < spikeCount; i++) {
      const x = G.minX + 30 + rnd() * (len - 60);
      const z = (rnd() * 2 - 1) * (G.halfWidth - 6);
      const h = 3 + rnd() * 12;
      const r = 0.9 + rnd() * 2.6;
      m4.compose(new THREE.Vector3(x, h / 2, z), q, new THREE.Vector3(r, h, r));
      stalagmites.setMatrixAt(i, m4);
      const x2 = G.minX + 30 + rnd() * (len - 60);
      const z2 = (rnd() * 2 - 1) * (G.halfWidth - 6);
      const h2 = 4 + rnd() * 16;
      m4.compose(new THREE.Vector3(x2, G.ceilingH - h2 / 2, z2), flip, new THREE.Vector3(r, h2, r));
      stalactites.setMatrixAt(i, m4);
    }
    root.add(stalagmites, stalactites);

    // Large boulders / pillars with real colliders (kept sparse for physics cost)
    const pillarGeo = new THREE.CylinderGeometry(3.2, 4.4, G.ceilingH, 9);
    for (let i = 0; i < 70; i++) {
      const px = G.minX + 60 + (i / 70) * (len - 120) + (rnd() - 0.5) * 12;
      const pz = (rnd() * 2 - 1) * (G.halfWidth - 20);
      // keep dens clear
      if (Math.abs(px - G.westDenX) < 60 || Math.abs(px - G.eastDenX) < 60) continue;
      const p = new THREE.Mesh(pillarGeo, rockMat);
      p.position.set(px, G.ceilingH / 2, pz);
      root.add(p);
      this.registerStaticCollider({
        id: `grotto_pillar_${i}`,
        x: px,
        y: G.floorY,
        z: G.centerZ + pz,
        radius: 4.2,
        height: G.ceilingH,
      });
    }

    // Glow crystals — emissive only (no lights); sparse so it stays truly dark
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const glowGeo = new THREE.OctahedronGeometry(0.7, 0);
    const crystals = new THREE.InstancedMesh(glowGeo, glowMat, 160);
    for (let i = 0; i < 160; i++) {
      const x = G.minX + 20 + rnd() * (len - 40);
      const onWall = rnd() < 0.6;
      const z = onWall ? (rnd() < 0.5 ? -1 : 1) * (G.halfWidth - 1) : (rnd() * 2 - 1) * G.halfWidth;
      const y = onWall ? 1 + rnd() * 10 : 0.8;
      m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(0.9, 2.2 + rnd() * 1.5, 0.9));
      crystals.setMatrixAt(i, m4);
    }
    root.add(crystals);

    // Dens at both ends: raised nest rim, bedding, food stash, water pool
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x8b6b3d, roughness: 1 });
    const strawMat = new THREE.MeshStandardMaterial({ color: 0xc9a85a, roughness: 1 });
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: 0.8,
    });
    const fruitMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
    [G.westDenX, G.eastDenX].forEach((dx) => {
      const den = new THREE.Group();
      den.position.set(dx, 0, 0);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(46, 3.2, 8, 36), rockMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.4;
      den.add(ring);
      for (let n = 0; n < 14; n++) {
        const a = (n / 14) * Math.PI * 2;
        const rr = 12 + rnd() * 26;
        const nest = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.6, 0.9, 12), bedMat);
        nest.position.set(Math.cos(a) * rr, 0.45, Math.sin(a) * rr);
        const straw = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.6, 0.5, 12), strawMat);
        straw.position.y = 0.6;
        nest.add(straw);
        den.add(nest);
      }
      const pool = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.3, 24), waterMat);
      pool.position.set(0, 0.2, 0);
      den.add(pool);
      for (let f = 0; f < 24; f++) {
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), fruitMat);
        fruit.position.set(-20 + (f % 6) * 1.5, 0.6, 22 + Math.floor(f / 6) * 1.4);
        den.add(fruit);
      }
      root.add(den);
    });

    // Exit rune at the west end
    const exitRing = new THREE.Mesh(
      new THREE.TorusGeometry(3, 0.2, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    exitRing.position.set(G.minX + 8, 3.2, 0);
    root.add(exitRing);

    this.addSceneObj(root);
  }

  public setBossBuildingDefeated(caveId: string, defeated: boolean) {
    const grp = this.bossBuildingGroups.get(caveId);
    if (grp) grp.visible = !defeated;
    const cIds = this.bossBuildingColliderIds.get(caveId);
    if (cIds && defeated) {
      for (let i = this.buildingColliders.length - 1; i >= 0; i--) {
        if (cIds.has(this.buildingColliders[i].id)) {
          this.buildingColliders.splice(i, 1);
        }
      }
      for (let i = this.buildingCamBoxes.length - 1; i >= 0; i--) {
        if (cIds.has(this.buildingCamBoxes[i].id)) {
          this.buildingCamBoxes.splice(i, 1);
        }
      }
    }
    if (caveId === 'cave_cathedral') {
      this.setSnowGateUnlocked(defeated);
    }
  }

  public setSnowGateUnlocked(unlocked: boolean) {
    if (this.snowGateBarrierGroup) {
      this.snowGateBarrierGroup.visible = !unlocked;
    }
  }

  /**
   * Builds ALL 17 snow-covered aistudio landmark villages/ruins/spires + 4 Frost Boss Towers
   * wrapping all 4 sides (North, South, East, West) of the Snow Ring Continent!
   */
  private buildSnowRingLandmarks() {
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.72, metalness: 0.04 });
    const iceMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0284c7, emissiveIntensity: 0.22, transparent: true, opacity: 0.84, roughness: 0.14 });
    const frostRockMat = new THREE.MeshStandardMaterial({ map: getRockAlbedoTexture(), color: 0xbcd0df, roughness: 0.84 });
    const snowWoodMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), color: 0x7e8a98, roughness: 0.88 });
    const snowToriiMat = new THREE.MeshStandardMaterial({ color: 0xdc4a4a, roughness: 0.56 });
    const darkTowerMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.62, metalness: 0.35 });
    const runeGoldMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const cyanGlowMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
    const leafSnowMat = new THREE.MeshStandardMaterial({ color: 0xe6f2fa, roughness: 0.78 });
    const leafPinkSnowMat = new THREE.MeshStandardMaterial({ color: 0xf8dbe8, roughness: 0.76 });
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.5, 5.4, 7);
    const pineConeGeo = new THREE.ConeGeometry(2.6, 5.4, 7);
    const snowCapGeo = new THREE.ConeGeometry(2.15, 2.6, 7);

    const addSnowPine = (parent: THREE.Group, lx: number, ly: number, lz: number, sc = 1.0, pink = false) => {
      const t = new THREE.Group();
      t.position.set(lx, ly, lz);
      t.scale.setScalar(sc);
      const trunk = new THREE.Mesh(trunkGeo, snowWoodMat);
      trunk.position.y = 2.6;
      const body = new THREE.Mesh(pineConeGeo, pink ? leafPinkSnowMat : leafSnowMat);
      body.position.y = 5.4;
      const cap = new THREE.Mesh(snowCapGeo, snowMat);
      cap.position.y = 7.4;
      t.add(trunk, body, cap);
      parent.add(t);
    };

    const addFrostTower = (parent: THREE.Group, scale = 1.0) => {
      parent.scale.setScalar(scale);
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(11, 14, 5, 8), frostRockMat);
      plinth.position.y = 1.5;
      const lower = new THREE.Mesh(new THREE.BoxGeometry(9.5, 26, 8.5), darkTowerMat);
      lower.position.y = 14;
      const upper = new THREE.Mesh(new THREE.BoxGeometry(6.4, 24, 6.2), darkTowerMat);
      upper.position.y = 36;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2.2, 18, 6), darkTowerMat);
      spire.position.y = 54;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), cyanGlowMat);
      core.position.set(0, 18, 4.4);
      const rune = new THREE.Mesh(new THREE.BoxGeometry(1.1, 7.5, 0.8), runeGoldMat);
      rune.position.set(0, 38, 3.3);
      rune.rotation.z = 0.45;
      const rune2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 7.5, 0.8), runeGoldMat);
      rune2.position.set(0, 38, 3.3);
      rune2.rotation.z = -0.45;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 1.4, 8), snowMat);
      cap.position.y = 27.5;
      parent.add(plinth, lower, upper, spire, core, rune, rune2, cap);
    };

    // Shimmering Snow Gate Seal Barrier Ring (blocks stepping into Snow Ring until Second-Last Guardians defeated!)
    const barrierGroup = new THREE.Group();
    const barrierRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const barrierRing = new THREE.Mesh(
      new THREE.CylinderGeometry(SNOW_RING_INNER_R - 4, SNOW_RING_INNER_R - 4, 26, 96, 1, true),
      barrierRingMat
    );
    barrierRing.position.set(SNOW_RING_CENTER_X, 16, SNOW_RING_CENTER_Z);
    const barrierEdge = new THREE.Mesh(
      new THREE.TorusGeometry(SNOW_RING_INNER_R - 4, 0.9, 8, 96),
      cyanGlowMat
    );
    barrierEdge.rotation.x = Math.PI * 0.5;
    barrierEdge.position.set(SNOW_RING_CENTER_X, 12, SNOW_RING_CENTER_Z);
    barrierGroup.add(barrierRing, barrierEdge);
    this.snowGateBarrierGroup = barrierGroup;
    this.addSceneObj(barrierGroup);

    // 17 Snow-Adapted aistudio Landmarks + 4 Frost Boss Towers across ALL 4 Sides of the Snow Ring!
    const snowLandmarks: {
      id: string;
      x: number;
      z: number;
      kind:
        | 'hot_spring'
        | 'resort_deck'
        | 'sky_island'
        | 'lagoon_steps'
        | 'torii_avenue'
        | 'manor_shrine'
        | 'twin_falls_arch'
        | 'cliff_gorge'
        | 'carved_temple'
        | 'jagged_spire'
        | 'volcano_ridge'
        | 'bridge_citadel'
        | 'frost_cathedral'
        | 'snow_mesa'
        | 'tilted_spike'
        | 'waterfall_ranch'
        | 'column_ruins'
        | 'boss_tower';
    }[] = [
      // NORTH (Snow Ring around Devil Citadel)
      { id: 'snow_torii_avenue', x: -460, z: -2060, kind: 'torii_avenue' },
      { id: 'snow_manor_shrine', x: 480, z: -2080, kind: 'manor_shrine' },
      { id: 'snow_frost_cathedral', x: -960, z: -1940, kind: 'frost_cathedral' },
      { id: 'snow_jagged_spire', x: 980, z: -1960, kind: 'jagged_spire' },
      { id: 'snow_tower_nw', x: -1480, z: -1720, kind: 'boss_tower' },
      // EAST
      { id: 'snow_resort_deck', x: 2040, z: -640, kind: 'resort_deck' },
      { id: 'snow_hot_spring', x: 2140, z: -140, kind: 'hot_spring' },
      { id: 'snow_bridge_citadel', x: 2060, z: 360, kind: 'bridge_citadel' },
      { id: 'snow_carved_temple', x: 1820, z: -1240, kind: 'carved_temple' },
      { id: 'snow_tower_e', x: 1960, z: 920, kind: 'boss_tower' },
      // SOUTH
      { id: 'snow_twin_falls_arch', x: 520, z: 1880, kind: 'twin_falls_arch' },
      { id: 'snow_lagoon_steps', x: 0, z: 2060, kind: 'lagoon_steps' },
      { id: 'snow_waterfall_ranch', x: -560, z: 1890, kind: 'waterfall_ranch' },
      { id: 'snow_column_ruins', x: 1080, z: 1580, kind: 'column_ruins' },
      { id: 'snow_cliff_gorge', x: -1120, z: 1560, kind: 'cliff_gorge' },
      { id: 'snow_tower_s', x: 0, z: 2340, kind: 'boss_tower' },
      // WEST
      { id: 'snow_sky_island', x: -2060, z: -720, kind: 'sky_island' },
      { id: 'snow_mesa', x: -2140, z: -160, kind: 'snow_mesa' },
      { id: 'snow_tilted_spike', x: -2020, z: 420, kind: 'tilted_spike' },
      { id: 'snow_volcano_ridge', x: -1780, z: 1020, kind: 'volcano_ridge' },
      { id: 'snow_tower_w', x: -1860, z: -1220, kind: 'boss_tower' },
    ];

    for (const lm of snowLandmarks) {
      const gy = Math.max(2.2, this.getGroundHeight(lm.x, lm.z));
      const g = new THREE.Group();
      g.position.set(lm.x, gy, lm.z);

      // Snow-covered ground pad
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(28, 34, 2.2, 16), snowMat);
      pad.position.y = -0.8;
      g.add(pad);

      if (lm.kind === 'boss_tower') {
        addFrostTower(g, 1.0);
        this.registerStaticCollider({ id: lm.id, x: lm.x, y: gy, z: lm.z, radius: 6.5, height: 48 });
      } else if (lm.kind === 'hot_spring') {
        const pool = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10, 0.5, 18), iceMat);
        pool.position.y = 0.25;
        g.add(pool);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const rim = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2, 0), frostRockMat);
          rim.position.set(Math.cos(a) * 10, 0.8, Math.sin(a) * 10);
          rim.scale.set(1.2, 0.9, 1.1);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 2.0), snowMat);
          cap.position.set(Math.cos(a) * 10, 1.9, Math.sin(a) * 10);
          g.add(rim, cap);
        }
        addSnowPine(g, -13, 0, -6, 1.3);
        addSnowPine(g, 13, 0, 4, 1.1);
      } else if (lm.kind === 'resort_deck') {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(34, 1.8, 22), snowWoodMat);
        deck.position.y = 2.6;
        const snowDust = new THREE.Mesh(new THREE.BoxGeometry(34.2, 0.35, 22.2), snowMat);
        snowDust.position.y = 3.6;
        g.add(deck, snowDust);
        [-10, 0, 10].forEach((hx) => {
          const hut = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5.2, 6.4), frostRockMat);
          hut.position.set(hx, 6.2, -3.5);
          const roof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 3.8, 4), snowMat);
          roof.position.set(hx, 10.6, -3.5);
          roof.rotation.y = Math.PI * 0.25;
          g.add(hut, roof);
        });
        const waterBase = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 0.4, 18), iceMat);
        waterBase.position.y = 0.2;
        g.add(waterBase);
      } else if (lm.kind === 'sky_island') {
        const floatY = 28;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(18, 22, 8), frostRockMat);
        cone.rotation.x = Math.PI;
        cone.position.y = floatY - 11;
        const top = new THREE.Mesh(new THREE.CylinderGeometry(19, 17, 2.8, 10), snowMat);
        top.position.y = floatY;
        const fall = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, floatY + 2, 8, 1, true), iceMat);
        fall.position.set(11, floatY * 0.5, 0);
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(3.2, 0), cyanGlowMat);
        crystal.position.set(0, floatY + 6.5, 0);
        g.add(cone, top, fall, crystal);
        addSnowPine(g, -6, floatY + 1, 2, 1.4);
        addSnowPine(g, 5, floatY + 1, -5, 1.2);
      } else if (lm.kind === 'lagoon_steps') {
        const lagoon = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 0.4, 24), iceMat);
        lagoon.position.y = 0.2;
        g.add(lagoon);
        for (let s = 0; s < 8; s++) {
          const step = new THREE.Mesh(new THREE.BoxGeometry(16 - s * 0.8, 1.2, 3.8), frostRockMat);
          step.position.set(0, 0.8 + s * 1.15, 10 - s * 2.8);
          const frost = new THREE.Mesh(new THREE.BoxGeometry(16.2 - s * 0.8, 0.25, 3.9), snowMat);
          frost.position.set(0, 1.5 + s * 1.15, 10 - s * 2.8);
          g.add(step, frost);
        }
        const statue = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 9.5, 8), cyanGlowMat);
        statue.position.set(0, 13.5, -14);
        g.add(statue);
      } else if (lm.kind === 'torii_avenue' || lm.kind === 'manor_shrine') {
        [-7, 7].forEach((tx) => {
          const p = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 13, 10), snowToriiMat);
          p.position.set(tx, 6.5, 6);
          g.add(p);
        });
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(21, 1.8, 2.2), snowToriiMat);
        lintel.position.set(0, 12.6, 6);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(21.6, 0.65, 2.6), snowMat);
        cap.position.set(0, 13.7, 6);
        g.add(lintel, cap);
        if (lm.kind === 'manor_shrine') {
          const hall = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 12), frostRockMat);
          hall.position.set(0, 5, -12);
          const roof = new THREE.Mesh(new THREE.ConeGeometry(16, 6.5, 4), snowMat);
          roof.position.set(0, 13, -12);
          roof.rotation.y = Math.PI * 0.25;
          g.add(hall, roof);
        }
        [-14, -9, 9, 14].forEach((px, idx) => addSnowPine(g, px, 0, -idx * 4 + 4, 1.35, true));
      } else if (lm.kind === 'twin_falls_arch' || lm.kind === 'waterfall_ranch') {
        const cliff = new THREE.Mesh(new THREE.BoxGeometry(36, 20, 14), frostRockMat);
        cliff.position.set(0, 10, -14);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(37, 2.2, 15), snowMat);
        cap.position.set(0, 20.5, -14);
        [-7, 7].forEach((fx) => {
          const fall = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 20), iceMat);
          fall.position.set(fx, 10, -6.5);
          g.add(fall);
        });
        const pool = new THREE.Mesh(new THREE.CylinderGeometry(15, 16, 0.5, 18), iceMat);
        pool.position.set(0, 0.25, 3);
        g.add(cliff, cap, pool);
        addSnowPine(g, 0, 21, -14, 1.9);
        addSnowPine(g, -16, 0, 4, 1.3);
        addSnowPine(g, 16, 0, 6, 1.25);
      } else if (lm.kind === 'jagged_spire' || lm.kind === 'tilted_spike') {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(12, 46, 7), frostRockMat);
        spire.position.set(0, 21, 0);
        if (lm.kind === 'tilted_spike') spire.rotation.z = -0.52;
        const snowTip = new THREE.Mesh(new THREE.ConeGeometry(6.5, 16, 7), snowMat);
        snowTip.position.set(lm.kind === 'tilted_spike' ? 11 : 0, lm.kind === 'tilted_spike' ? 35 : 37, 0);
        if (lm.kind === 'tilted_spike') snowTip.rotation.z = -0.52;
        g.add(spire, snowTip);
        addSnowPine(g, -15, 0, 6, 1.2);
        addSnowPine(g, 15, 0, -5, 1.35);
      } else if (lm.kind === 'frost_cathedral' || lm.kind === 'carved_temple' || lm.kind === 'column_ruins') {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(28, 22, 6), frostRockMat);
        wall.position.set(0, 11, -8);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(29, 1.8, 6.8), snowMat);
        cap.position.set(0, 22.5, -8);
        g.add(wall, cap);
        [-12, -5, 5, 12].forEach((cx) => {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 18, 10), frostRockMat);
          col.position.set(cx, 9, 4);
          g.add(col);
        });
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(2.8, 0), cyanGlowMat);
        orb.position.set(0, 9, 0);
        g.add(orb);
      } else if (lm.kind === 'bridge_citadel') {
        const keep = new THREE.Mesh(new THREE.BoxGeometry(24, 14, 20), frostRockMat);
        keep.position.set(0, 10, -10);
        const snowTop = new THREE.Mesh(new THREE.BoxGeometry(25, 2.2, 21), snowMat);
        snowTop.position.set(0, 17.5, -10);
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(8, 2.4, 28), snowMat);
        bridge.position.set(0, 4.2, 12);
        const moat = new THREE.Mesh(new THREE.CylinderGeometry(28, 28, 0.4, 20), iceMat);
        moat.position.y = 0.2;
        g.add(keep, snowTop, bridge, moat);
      } else if (lm.kind === 'snow_mesa' || lm.kind === 'cliff_gorge' || lm.kind === 'volcano_ridge') {
        [
          { ox: 0, oz: 0, r: 16, h: 14 },
          { ox: -10, oz: -8, r: 11, h: 24 },
          { ox: 12, oz: -6, r: 10, h: 19 },
        ].forEach((m) => {
          const rock = new THREE.Mesh(new THREE.CylinderGeometry(m.r * 0.72, m.r, m.h, 8), frostRockMat);
          rock.position.set(m.ox, m.h * 0.5, m.oz);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(m.r * 0.74, m.r * 0.76, 2.0, 8), snowMat);
          cap.position.set(m.ox, m.h + 0.6, m.oz);
          g.add(rock, cap);
        });
        if (lm.kind === 'volcano_ridge') {
          const vein = new THREE.Mesh(new THREE.OctahedronGeometry(4.2, 0), cyanGlowMat);
          vein.position.set(-10, 27, -8);
          g.add(vein);
        }
        addSnowPine(g, 0, 0, 14, 1.3);
      }

      this.addSceneObj(g);
      this.culledLandmarks.push({ obj: g, x: lm.x, z: lm.z, maxDistSq: 780 * 780 });
    }
  }

  private buildBossCaves(outerOnly = false, region?: OuterRegionId) {
    const caveStoneMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.45,
      color: 0x767c86,
      roughness: 0.9,
    });
    const darkAbyssMat = new THREE.MeshBasicMaterial({ color: 0x10131a });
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
      const isStarter =
        cfg.id === 'cave_cathedral' ||
        cfg.id === 'cave_final_citadel' ||
        (Math.abs(cfg.overworldX) < 320 && Math.abs(cfg.overworldZ) < 320);
      return outerOnly ? !isStarter && this.belongsToOuterRegion(cfg.overworldX, cfg.overworldZ, region) : isStarter;
    });

    filteredBossCaves.forEach((cfg) => {
      if (cfg.id === 'cave_final_citadel') {
        // 1. EXTERIOR (User Image 4): Towering Dark Obsidian "DEVIL" Boss Tower with glowing gold runes & cyan core!
        const gy = Math.max(4.0, this.getGroundHeight(cfg.overworldX, cfg.overworldZ));
        const extMat = new THREE.MeshStandardMaterial({ map: getRockAlbedoTexture(), color: 0x1f242d, roughness: 0.72, metalness: 0.32 });
        const trimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.48, metalness: 0.42 });
        const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.65 });
        const runeGoldMat = new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide });
        const cyanEnergyMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.94, side: THREE.DoubleSide });
        const crimsonGlowMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
        const deepPortalMat = new THREE.MeshBasicMaterial({ color: 0x051b2a, side: THREE.DoubleSide });
        const entGroup = new THREE.Group();
        entGroup.position.set(cfg.overworldX, gy, cfg.overworldZ);

        // Snow-covered octagonal base plinth anchored deep into the peak
        const baseCourt = new THREE.Mesh(new THREE.CylinderGeometry(52, 62, 16, 12), extMat);
        baseCourt.position.set(0, -7.8, 0);
        const snowApron = new THREE.Mesh(new THREE.CylinderGeometry(54, 58, 1.4, 24), snowCapMat);
        snowApron.position.set(0, 0.2, 0);
        entGroup.add(baseCourt, snowApron);

        // Monumental towering dark monolith core (matching Image 4 silhouette!)
        const towerLower = new THREE.Mesh(new THREE.BoxGeometry(24, 56, 20), extMat);
        towerLower.position.set(0, 28, -8);
        towerLower.castShadow = true;
        const towerUpper = new THREE.Mesh(new THREE.BoxGeometry(16, 54, 14), extMat);
        towerUpper.position.set(0, 74, -8);
        towerUpper.castShadow = true;
        const towerSpire = new THREE.Mesh(new THREE.BoxGeometry(8, 30, 8), trimMat);
        towerSpire.position.set(0, 112, -8);
        entGroup.add(towerLower, towerUpper, towerSpire);

        // Stepped industrial buttresses, fins & antennas
        [-13, 13].forEach((bx, bi) => {
          const butt = new THREE.Mesh(new THREE.BoxGeometry(7, 42 + bi * 8, 14), extMat);
          butt.position.set(bx, 21 + bi * 4, -8);
          const rib = new THREE.Mesh(new THREE.BoxGeometry(2.2, 64, 12), trimMat);
          rib.position.set(bx * 0.72, 52, -8);
          const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.65, 24, 6), trimMat);
          antenna.position.set(bx * 0.8, 102, -8);
          entGroup.add(butt, rib, antenna);
        });
        // Tall metal armor frame around glowing blue portal core (Image 4 middle window)
        const coreFrame = new THREE.Mesh(new THREE.BoxGeometry(14, 22, 2.4), trimMat);
        coreFrame.position.set(0, 34, 2.4);
        const coreOrb = new THREE.Mesh(new THREE.OctahedronGeometry(5.6, 1), cyanEnergyMat);
        coreOrb.position.set(0, 34, 2.8);
        const coreSlit = new THREE.Mesh(new THREE.BoxGeometry(6.8, 16, 1.2), deepPortalMat);
        coreSlit.position.set(0, 34, 2.3);
        entGroup.add(coreFrame, coreSlit, coreOrb);

        // Iconic Glowing Golden Rune Emblem (Image 4 upper tower glyph!)
        const runeLeft = new THREE.Mesh(new THREE.BoxGeometry(1.8, 11, 1.2), runeGoldMat);
        runeLeft.position.set(-2.4, 78, -0.4);
        runeLeft.rotation.z = 0.55;
        const runeRight = new THREE.Mesh(new THREE.BoxGeometry(1.8, 11, 1.2), runeGoldMat);
        runeRight.position.set(2.4, 78, -0.4);
        runeRight.rotation.z = -0.55;
        const runeTopL = new THREE.Mesh(new THREE.BoxGeometry(1.8, 8.5, 1.2), runeGoldMat);
        runeTopL.position.set(-2.0, 86, -0.4);
        runeTopL.rotation.z = -0.55;
        const runeTopR = new THREE.Mesh(new THREE.BoxGeometry(1.8, 8.5, 1.2), runeGoldMat);
        runeTopR.position.set(2.0, 86, -0.4);
        runeTopR.rotation.z = 0.55;
        entGroup.add(runeLeft, runeRight, runeTopL, runeTopR);

        // Ground entrance doorway facing South (+Z) toward the Snow Gate approach!
        const portalSlit = new THREE.Mesh(new THREE.PlaneGeometry(12, 20), deepPortalMat);
        portalSlit.position.set(0, 10, 2.2);
        const portalBeam = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 19), crimsonGlowMat);
        portalBeam.position.set(0, 10, 2.6);
        const portalRing = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.55, 10, 32), crimsonGlowMat);
        portalRing.position.set(0, 10, 6.2);
        entGroup.add(portalSlit, portalBeam, portalRing);

        // Towering Devil sky beacon pillar visible from far across the snow ring
        const skyBeam = new THREE.Mesh(
          new THREE.CylinderGeometry(1.4, 3.8, 220, 10, 1, true),
          new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
        );
        skyBeam.position.set(0, 145, -8);
        entGroup.add(skyBeam);

        const cIds = new Set(['final_ext_l', 'final_ext_r', 'final_ext_seal']);
        this.registerBuildingBox({ id: 'final_ext_l', x: cfg.overworldX - 13, y: gy - 4, z: cfg.overworldZ - 8, halfW: 7, height: 112, halfD: 10, rotY: 0, fullHeightForAi: true });
        this.registerBuildingBox({ id: 'final_ext_r', x: cfg.overworldX + 13, y: gy - 4, z: cfg.overworldZ - 8, halfW: 7, height: 112, halfD: 10, rotY: 0, fullHeightForAi: true });
        this.registerBuildingBox({ id: 'final_ext_seal', x: cfg.overworldX, y: gy - 4, z: cfg.overworldZ - 6, halfW: 22, height: 112, halfD: 4.5, rotY: 0, fullHeightForAi: true });
        this.bossBuildingGroups.set(cfg.id, entGroup);
        this.bossBuildingColliderIds.set(cfg.id, cIds);
        const extLight = new THREE.PointLight(0xef4444, 460, 160, 1.1);
        extLight.position.set(0, 22, 8);
        entGroup.add(extLight);
        this.addSceneObj(entGroup);

        // 2. INTERIOR (Image 6): Colossal 4-MILE SCALE glowing neon-blue circular Final Citadel Hall!
        const arenaGroup = new THREE.Group();
        arenaGroup.position.set(cfg.arenaX, cfg.arenaY, cfg.arenaZ);

        const darkCyberMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.38 });
        const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.32 });
        const neonCyanMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide });
        const goldKeyMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
        const waterPoolMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.35, transparent: true, opacity: 0.85, roughness: 0.1 });

        // Massive 4-mile visual horizon disc (radius 1800m!) + crisp 260m circular battle floor
        const horizonFloor = new THREE.Mesh(new THREE.CylinderGeometry(1800, 1820, 4, 48), new THREE.MeshStandardMaterial({ color: 0x091322, roughness: 0.9 }));
        horizonFloor.position.set(0, -3.0, 0);
        arenaGroup.add(horizonFloor);

        const battleDisc = new THREE.Mesh(new THREE.CylinderGeometry(260, 275, 2, 64), darkCyberMat);
        battleDisc.position.set(0, -1.0, 0);
        battleDisc.receiveShadow = true;
        arenaGroup.add(battleDisc);

        // Concentric glowing cyan-blue neon rings across the arena floor (Image 6!)
        [45, 95, 155, 220].forEach((rr) => {
          const ring = new THREE.Mesh(new THREE.RingGeometry(rr - 1.2, rr + 1.2, 64), neonCyanMat);
          ring.rotation.x = -Math.PI * 0.5;
          ring.position.set(0, 0.08, 0);
          arenaGroup.add(ring);
        });

        // 16 towering cyber-obsidian columns framing the circular arena with neon light strips
        for (let p = 0; p < 16; p++) {
          const pa = (p / 16) * Math.PI * 2;
          const px = Math.sin(pa) * 205;
          const pz = Math.cos(pa) * 205;
          const col = new THREE.Mesh(new THREE.BoxGeometry(10, 74, 10), pillarMat);
          col.position.set(px, 37, pz);
          const strip = new THREE.Mesh(new THREE.BoxGeometry(1.4, 68, 10.6), neonCyanMat);
          strip.position.set(px, 34, pz);
          arenaGroup.add(col, strip);
          if (p % 2 === 0) {
            const pt = new THREE.PointLight(0x22d3ee, 480, 240, 1.0);
            pt.position.set(px * 0.85, 28, pz * 0.85);
            arenaGroup.add(pt);
          }
          this.registerStaticCollider({ id: `final_col_${p}`, x: cfg.arenaX + px, y: cfg.arenaY, z: cfg.arenaZ + pz, radius: 6, height: 74 });
        }

        // Rest & Supply Corner inside the hall: Water Hot-Spring Pool, Food Feast Table & Crafting Workbench
        const spring = new THREE.Mesh(new THREE.CylinderGeometry(14, 16, 1.0, 24), waterPoolMat);
        spring.position.set(-112, 0.35, 92);
        const feastTable = new THREE.Mesh(new THREE.BoxGeometry(14, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.78 }));
        feastTable.position.set(112, 1.1, 92);
        const workPedestal = new THREE.Mesh(new THREE.BoxGeometry(8, 3.0, 8), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }));
        workPedestal.position.set(0, 1.5, 110);
        arenaGroup.add(spring, feastTable, workPedestal);

        // Grand GOLDEN THRONE CHAIR & Stepped Royal Dais (where the Lv.70 Golden God Boss sits until Phase 3!)
        const throneGoldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.45, metalness: 0.82, roughness: 0.25 });
        const throneMarbleMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.15 });
        const godDomeMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.18, side: THREE.DoubleSide });
        for (let st = 0; st < 4; st++) {
          const step = new THREE.Mesh(new THREE.CylinderGeometry(28 - st * 4, 30 - st * 4, 1.4, 24), throneMarbleMat);
          step.position.set(0, 0.7 + st * 1.4, -148);
          arenaGroup.add(step);
        }
        const throneSeat = new THREE.Mesh(new THREE.BoxGeometry(14, 3.2, 11), throneGoldMat);
        throneSeat.position.set(0, 7.2, -150);
        const throneBack = new THREE.Mesh(new THREE.BoxGeometry(16, 22, 2.6), throneGoldMat);
        throneBack.position.set(0, 17.5, -154.5);
        const throneArmL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6.2, 11), throneGoldMat);
        throneArmL.position.set(-7.6, 9.8, -150);
        const throneArmR = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6.2, 11), throneGoldMat);
        throneArmR.position.set(7.6, 9.8, -150);
        const throneCrown = new THREE.Mesh(new THREE.TorusGeometry(6.5, 0.75, 10, 24, Math.PI), throneGoldMat);
        throneCrown.position.set(0, 28, -154.5);
        const godDome = new THREE.Mesh(new THREE.SphereGeometry(24, 24, 18), godDomeMat);
        godDome.position.set(0, 18, -148);
        const throneLight = new THREE.PointLight(0xfde047, 520, 140, 1.0);
        throneLight.position.set(0, 26, -142);
        arenaGroup.add(throneSeat, throneBack, throneArmL, throneArmR, throneCrown, godDome, throneLight);

        // Grand SECOND-WORLD PORTAL DOOR + Golden Key Pedestal behind the throne at the far north edge!
        const swArch = new THREE.Mesh(new THREE.TorusGeometry(16, 2.4, 12, 32, Math.PI), pillarMat);
        swArch.position.set(0, 14, -185);
        const swGlow = new THREE.Mesh(new THREE.CircleGeometry(14.5, 32), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
        swGlow.position.set(0, 14, -185);
        const keyOrb = new THREE.Mesh(new THREE.OctahedronGeometry(2.8, 0), goldKeyMat);
        keyOrb.position.set(0, 8, -162);
        arenaGroup.add(swArch, swGlow, keyOrb);

        const exitX = cfg.arenaX;
        const exitZ = cfg.arenaZ + 148;
        const exitRing = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.35, 10, 32), neonCyanMat);
        exitRing.position.set(0, 4.8, 148);
        arenaGroup.add(exitRing);

        const centerLight = new THREE.PointLight(0x67e8f9, 580, 340, 0.95);
        centerLight.position.set(0, 68, 0);
        arenaGroup.add(centerLight);

        this.addSceneObj(arenaGroup);
        this.registerBossCavePortal({
          cfg,
          x: cfg.overworldX,
          y: gy,
          z: cfg.overworldZ + 12,
          exitX,
          exitY: cfg.arenaY,
          exitZ,
          entranceGroup: entGroup,
          arenaGroup,
          portalRing,
          exitRing,
        });
        return;
      }
      if (cfg.id === 'cave_cathedral') {
        // 1. Monumental Mossy Gothic Ruined Cathedral Exterior — solidly seated inside its circular ground plateau!
        let minFootY = Infinity;
        for (const ox of [-30, 0, 30]) {
          for (const oz of [-26, 0, 26]) {
            const sy = this.getGroundHeight(cfg.overworldX + ox, cfg.overworldZ + oz);
            if (sy < minFootY) minFootY = sy;
          }
        }
        const centerGroundY = this.getGroundHeight(cfg.overworldX, cfg.overworldZ);
        const gy = Math.max(2.0, centerGroundY);
        const skirtDepth = Math.max(6.0, gy - minFootY + 5.0);
        const cathMat = new THREE.MeshStandardMaterial({
          map: getRockAlbedoTexture(),
          color: 0x6f757c,
          roughness: 0.9,
          metalness: 0.06,
        });
        const mossStoneMat = new THREE.MeshStandardMaterial({
          map: getRockAlbedoTexture(),
          color: 0x4d6048,
          roughness: 0.95,
        });
        const trimStoneMat = new THREE.MeshStandardMaterial({
          color: 0x8a9199,
          roughness: 0.78,
        });
        const entGroup = new THREE.Group();
        entGroup.position.set(cfg.overworldX, gy, cfg.overworldZ);
        this.bossBuildingGroups.set(cfg.id, entGroup);
        this.bossBuildingColliderIds.set(
          cfg.id,
          new Set(['cath_ext_front_l', 'cath_ext_front_r', 'cath_ext_lintel', 'cath_ext_side_0', 'cath_ext_side_1', 'cath_ext_back', 'cath_ext_roof'])
        );

        // Deep circular stone courtyard foundation anchored straight into the earth (zero floating!)
        const roundCourt = new THREE.Mesh(
          new THREE.CylinderGeometry(39, 43, skirtDepth, 36),
          mossStoneMat
        );
        roundCourt.position.set(0, 0.05 - skirtDepth * 0.5, 4);
        roundCourt.receiveShadow = true;
        entGroup.add(roundCourt);

        // Wide stepped stone foundation plaza extending deeply into ground
        const plaza = new THREE.Mesh(new THREE.BoxGeometry(58, skirtDepth + 0.7, 52), mossStoneMat);
        plaza.position.set(0, 0.7 - (skirtDepth + 0.7) * 0.5, 2);
        plaza.receiveShadow = true;
        entGroup.add(plaza);
        for (let st = 0; st < 3; st++) {
          const stepH = 1.6 + st * 0.45;
          const step = new THREE.Mesh(new THREE.BoxGeometry(22 - st * 1.4, stepH, 4.2), trimStoneMat);
          step.position.set(0, 0.65 + st * 0.45 - stepH * 0.5, -18 - st * -1.4);
          step.receiveShadow = true;
          entGroup.add(step);
        }

        // Front Gothic Facade Left & Right Piers framing the grand arched entrance
        const facadeZ = -12;
        [-11.5, 11.5].forEach((px) => {
          const mainPier = new THREE.Mesh(new THREE.BoxGeometry(10.5, 34, 6.2), cathMat);
          mainPier.position.set(px, 17, facadeZ);
          mainPier.castShadow = true;
          mainPier.receiveShadow = true;
          entGroup.add(mainPier);

          // Stepped Gothic buttresses
          [-1, 1].forEach((bs) => {
            const butt = new THREE.Mesh(new THREE.BoxGeometry(2.6, 26, 8.2), mossStoneMat);
            butt.position.set(px + bs * 4.4, 13, facadeZ - 0.8);
            butt.castShadow = true;
            entGroup.add(butt);
          });
        });

        // Outer lower ruined wings with pointed lancet tracery windows (matching screenshot silhouette)
        [-21.5, 21.5].forEach((wx, wi) => {
          const wingWall = new THREE.Mesh(new THREE.BoxGeometry(10, 22 + wi * 2, 4.5), cathMat);
          wingWall.position.set(wx, 11 + wi, facadeZ + 2.5);
          wingWall.castShadow = true;
          wingWall.receiveShadow = true;
          entGroup.add(wingWall);

          // Recessed window dark backing + vertical stone tracery mullions
          const winVoid = new THREE.Mesh(new THREE.BoxGeometry(5.6, 13, 4.8), darkAbyssMat);
          winVoid.position.set(wx, 11.5, facadeZ + 2.5);
          entGroup.add(winVoid);
          [-1.3, 1.3].forEach((mx) => {
            const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 13, 5.1), trimStoneMat);
            mullion.position.set(wx + mx, 11.5, facadeZ + 2.5);
            entGroup.add(mullion);
          });
          const transom = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.45, 5.1), trimStoneMat);
          transom.position.set(wx, 12.2, facadeZ + 2.5);
          entGroup.add(transom);
          // Pointed arch hood above wing window
          const wingArch = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.52, 8, 16, Math.PI), trimStoneMat);
          wingArch.position.set(wx, 17.6, facadeZ + 0.1);
          entGroup.add(wingArch);
        });

        // Grand recessed pointed entrance archway (12m wide × 15m tall!)
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(16, 4.2, 6.4), cathMat);
        lintel.position.set(0, 17.5, facadeZ);
        entGroup.add(lintel);
        const doorArchOuter = new THREE.Mesh(new THREE.TorusGeometry(6.4, 1.15, 10, 22, Math.PI), trimStoneMat);
        doorArchOuter.position.set(0, 10.6, facadeZ - 3.0);
        entGroup.add(doorArchOuter);
        const doorArchInner = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.68, 8, 20, Math.PI), mossStoneMat);
        doorArchInner.position.set(0, 10.4, facadeZ - 2.3);
        entGroup.add(doorArchInner);

        // Dark void & glowing mystical threshold portal veil right at doorway
        const darkVoid = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 15.6), darkAbyssMat);
        darkVoid.position.set(0, 8.2, facadeZ + 1.2);
        darkVoid.rotation.y = Math.PI;
        entGroup.add(darkVoid);
        const portalRingMat = new THREE.MeshBasicMaterial({
          color: 0xec4899,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
        });
        const portalRing = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.24, 10, 32), portalRingMat);
        portalRing.position.set(0, 7.6, facadeZ - 3.1);
        entGroup.add(portalRing);

        // Upper central Gothic gable & towering stained-tracery lancet window (well-proportioned height!)
        const upperL = new THREE.Mesh(new THREE.BoxGeometry(4.2, 16, 5.2), cathMat);
        upperL.position.set(-7.6, 28, facadeZ);
        const upperR = new THREE.Mesh(new THREE.BoxGeometry(4.2, 16, 5.2), cathMat);
        upperR.position.set(7.6, 28, facadeZ);
        entGroup.add(upperL, upperR);
        // Pointed upper tracery arch & delicate mullions
        const grandWinArch = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.85, 10, 22, Math.PI), trimStoneMat);
        grandWinArch.position.set(0, 29.5, facadeZ - 2.2);
        entGroup.add(grandWinArch);
        [-2.2, 0, 2.2].forEach((mx) => {
          const mull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 15.5, 1.2), trimStoneMat);
          mull.position.set(mx, 27, facadeZ - 1.2);
          entGroup.add(mull);
        });
        [24.5, 29.5].forEach((ty) => {
          const trans = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.45, 1.2), trimStoneMat);
          trans.position.set(0, ty, facadeZ - 1.2);
          entGroup.add(trans);
        });
        // Triangular ruined gable crown (peaks naturally at 45m — imposing, NOT awkwardly in space!)
        const gableL = new THREE.Mesh(new THREE.BoxGeometry(14.5, 2.6, 5.0), mossStoneMat);
        gableL.position.set(-5.2, 39.2, facadeZ);
        gableL.rotation.z = 0.72;
        const gableR = new THREE.Mesh(new THREE.BoxGeometry(14.5, 2.6, 5.0), mossStoneMat);
        gableR.position.set(5.2, 39.2, facadeZ);
        gableR.rotation.z = -0.72;
        entGroup.add(gableL, gableR);

        // Twin slender Gothic spires flanking the gable (gracefully capped at 52m!)
        [-13.5, 13.5].forEach((sx) => {
          const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.45, 8, 8), cathMat);
          spireBase.position.set(sx, 38, facadeZ);
          const spireNeedle = new THREE.Mesh(new THREE.ConeGeometry(1.65, 14, 8), mossStoneMat);
          spireNeedle.position.set(sx, 48, facadeZ);
          spireNeedle.castShadow = true;
          entGroup.add(spireBase, spireNeedle);
        });

        // Enclosed ruined stone side-walls and vaulted rear shell so building reads as a colossal real structure from ALL angles!
        [-22, 22].forEach((swx) => {
          const sideWall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 28, 42), cathMat);
          sideWall.position.set(swx, 14, 8);
          sideWall.castShadow = true;
          sideWall.receiveShadow = true;
          entGroup.add(sideWall);
        });
        const backWall = new THREE.Mesh(new THREE.BoxGeometry(46, 32, 4.5), cathMat);
        backWall.position.set(0, 16, 28);
        backWall.castShadow = true;
        entGroup.add(backWall);
        const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(46, 2.8, 42), mossStoneMat);
        roofSlab.position.set(0, 29, 8);
        roofSlab.castShadow = true;
        entGroup.add(roofSlab);

        // Twin flickering exterior entrance braziers
        [-7.5, 7.5].forEach((bx) => {
          const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.9, 2.2, 8), trimStoneMat);
          ped.position.set(bx, 1.1, facadeZ - 4.2);
          const flame = new THREE.Mesh(
            new THREE.ConeGeometry(0.68, 1.85, 8),
            new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 })
          );
          flame.position.set(bx, 2.85, facadeZ - 4.2);
          entGroup.add(ped, flame);
        });

        // Solid exterior building box colliders — sealed on sides, back, top, bottom, and upper facade so ONLY the main ground-level doorway can be entered
        const cathBaseY = gy - skirtDepth;
        const cathFullH = skirtDepth + 44;
        // Front facade left pier + outer wing wall (x: -26.5 to -5.8)
        this.registerBuildingBox({
          id: 'cath_ext_front_l',
          x: cfg.overworldX - 16.15,
          y: cathBaseY,
          z: cfg.overworldZ + facadeZ + 0.5,
          halfW: 10.35,
          height: cathFullH,
          halfD: 4.5,
          rotY: 0,
          fullHeightForAi: true,
        });
        // Front facade right pier + outer wing wall (x: 5.8 to 26.5)
        this.registerBuildingBox({
          id: 'cath_ext_front_r',
          x: cfg.overworldX + 16.15,
          y: cathBaseY,
          z: cfg.overworldZ + facadeZ + 0.5,
          halfW: 10.35,
          height: cathFullH,
          halfD: 4.5,
          rotY: 0,
          fullHeightForAi: true,
        });
        // Upper lintel wall above main doorway (blocks entering from top above the door!)
        this.registerBuildingBox({
          id: 'cath_ext_lintel',
          x: cfg.overworldX,
          y: gy + 15,
          z: cfg.overworldZ + facadeZ + 0.5,
          halfW: 6.2,
          height: 30,
          halfD: 4.5,
          rotY: 0,
          fullHeightForAi: true,
        });
        // Left & right full-length side walls (z: -12 to +30)
        [-22, 22].forEach((cx, i) => {
          this.registerBuildingBox({
            id: `cath_ext_side_${i}`,
            x: cfg.overworldX + cx,
            y: cathBaseY,
            z: cfg.overworldZ + 9,
            halfW: 2.5,
            height: cathFullH,
            halfD: 21.5,
            rotY: 0,
            fullHeightForAi: true,
          });
        });
        // Back wall sealing the rear (z: 25.5 to 30.5)
        this.registerBuildingBox({
          id: 'cath_ext_back',
          x: cfg.overworldX,
          y: cathBaseY,
          z: cfg.overworldZ + 28,
          halfW: 24.5,
          height: cathFullH,
          halfD: 2.8,
          rotY: 0,
          fullHeightForAi: true,
        });
        // Solid roof slab sealing the top (blocks dropping in from above)
        this.registerBuildingBox({
          id: 'cath_ext_roof',
          x: cfg.overworldX,
          y: gy + 27,
          z: cfg.overworldZ + 9,
          halfW: 24.5,
          height: 7,
          halfD: 21.5,
          rotY: 0,
          fullHeightForAi: true,
        });
        // Inner portal backing wall right behind the main doorway threshold so players cannot walk through the void without using the door prompt
        this.registerBuildingBox({
          id: 'cath_ext_inner_seal',
          x: cfg.overworldX,
          y: cathBaseY,
          z: cfg.overworldZ + facadeZ + 4.2,
          halfW: 22.0,
          height: skirtDepth + 30,
          halfD: 1.5,
          rotY: 0,
          fullHeightForAi: true,
        });
        this.addSceneObj(entGroup);

        // 2. MASSIVE BRIGHTLY-LIT CIRCULAR ROCKY COLOSSEUM (1-mile scale horizon, fire-bulb stone circle, towering pillars, ZERO water!)
        const arenaGroup = new THREE.Group();
        arenaGroup.position.set(cfg.arenaX, cfg.arenaY, cfg.arenaZ);

        const rockyFloorMat = new THREE.MeshStandardMaterial({
          map: getRockAlbedoTexture(),
          color: 0x6e625b,
          roughness: 0.9,
          metalness: 0.08,
        });
        const stoneTerraceMat = new THREE.MeshStandardMaterial({
          map: getRockAlbedoTexture(),
          color: 0x52494a,
          roughness: 0.88,
          metalness: 0.1,
        });
        const pillarRockMat = new THREE.MeshStandardMaterial({
          map: getRockAlbedoTexture(),
          color: 0x7c716a,
          roughness: 0.82,
          metalness: 0.12,
        });
        const farMesaMat = new THREE.MeshStandardMaterial({
          map: getRockAlbedoTexture(),
          color: 0x4b3f44,
          roughness: 0.96,
        });
        const emberGlowMat = new THREE.MeshBasicMaterial({ color: 0xff6b1a, transparent: true, opacity: 0.92 });
        const fireBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe48f });
        const fireHaloMat = new THREE.MeshBasicMaterial({ color: 0xff7b00, transparent: true, opacity: 0.45 });
        const goldTrimMat = new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0xb45309,
          emissiveIntensity: 0.55,
          roughness: 0.35,
          metalness: 0.72,
        });

        // Expansive 2-mile rocky land ground disc (radius 1250m -> massive wide-open land horizon!)
        const mileGround = new THREE.Mesh(new THREE.CylinderGeometry(1250, 1280, 4, 64), farMesaMat);
        mileGround.position.set(0, -2.5, 0);
        mileGround.receiveShadow = true;
        arenaGroup.add(mileGround);

        // MASSIVE playable circular rocky battle arena (radius 315m -> 630m across wide open battlefield!)
        const battleFloor = new THREE.Mesh(new THREE.CylinderGeometry(315, 336, 1.4, 64), rockyFloorMat);
        battleFloor.position.set(0, -0.7, 0);
        battleFloor.receiveShadow = true;
        arenaGroup.add(battleFloor);

        // Stepped outer circular stone terrace ring framing the colossal arena
        const outerTerrace = new THREE.Mesh(new THREE.RingGeometry(224, 294, 56), stoneTerraceMat);
        outerTerrace.rotation.x = -Math.PI * 0.5;
        outerTerrace.position.set(0, 0.08, 0);
        arenaGroup.add(outerTerrace);

        // Concentric glowing ember/magma battle rings marking long-range fighting zones
        [52, 118, 192, 240].forEach((rr, ri) => {
          const glowRing = new THREE.Mesh(
            new THREE.RingGeometry(rr - 1.15, rr + 1.15, 64),
            new THREE.MeshBasicMaterial({
              color: ri === 0 ? 0xf59e0b : ri === 1 ? 0xec4899 : ri === 2 ? 0x38bdf8 : 0xfb923c,
              transparent: true,
              opacity: ri === 0 ? 0.72 : 0.52,
              side: THREE.DoubleSide,
            })
          );
          glowRing.rotation.x = -Math.PI * 0.5;
          glowRing.position.set(0, 0.11, 0);
          arenaGroup.add(glowRing);
        });

        // Radial glowing ember spokes radiating from center outward
        for (let sp = 0; sp < 8; sp++) {
          const sa = (sp / 8) * Math.PI * 2;
          const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 224), emberGlowMat);
          spoke.position.set(Math.sin(sa) * 116, 0.09, Math.cos(sa) * 116);
          spoke.rotation.y = sa;
          arenaGroup.add(spoke);
        }

        // Raised twin-boss rocky pedestals spaced FAR apart (136m apart! Lv.40 Pyrohex left, Lv.60 Aetherjet right)
        [-68, 68].forEach((bx, bi) => {
          const ped = new THREE.Mesh(new THREE.CylinderGeometry(16, 20, 1.35, 28), stoneTerraceMat);
          ped.position.set(bx, 0.35, -82);
          ped.receiveShadow = true;
          arenaGroup.add(ped);

          const runeCol = bi === 0 ? 0xff3bbd : 0x38bdf8;
          const rune = new THREE.Mesh(
            new THREE.RingGeometry(12.2, 14.4, 36),
            new THREE.MeshBasicMaterial({ color: runeCol, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
          );
          rune.rotation.x = -Math.PI * 0.5;
          rune.position.set(bx, 1.06, -82);
          arenaGroup.add(rune);

          const outerRune = new THREE.Mesh(
            new THREE.RingGeometry(17.0, 18.2, 36),
            new THREE.MeshBasicMaterial({ color: runeCol, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
          );
          outerRune.rotation.x = -Math.PI * 0.5;
          outerRune.position.set(bx, 1.04, -82);
          arenaGroup.add(outerRune);
        });

        // COMPLETE WIDE CIRCLE OF 24 CARVED STONE PEDESTALS WITH BRIGHT FIRE BULBS lighting up the entire arena!
        const fireRingR = 232;
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const fx = Math.sin(a) * fireRingR;
          const fz = Math.cos(a) * fireRingR;

          // Carved stone base supporting each fire bulb
          const stoneBase = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.6, 5.2, 8), pillarRockMat);
          stoneBase.position.set(fx, 2.6, fz);
          stoneBase.castShadow = false;
          stoneBase.receiveShadow = true;
          arenaGroup.add(stoneBase);

          const stoneCap = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.1, 6.0), goldTrimMat);
          stoneCap.position.set(fx, 5.4, fz);
          arenaGroup.add(stoneCap);

          // Bright glowing fire bulb orb + warm outer aura halo
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(2.8, 12, 10), fireBulbMat);
          bulb.position.set(fx, 8.2, fz);
          arenaGroup.add(bulb);

          const halo = new THREE.Mesh(new THREE.SphereGeometry(5.2, 12, 10), fireHaloMat);
          halo.position.set(fx, 8.2, fz);
          arenaGroup.add(halo);

          // Emissive fire bulb & halo illuminate visually at zero shader cost (dynamic lights consolidated below for 60 FPS!)

          this.registerStaticCollider({
            id: `cath_firestone_${i}`,
            x: cfg.arenaX + fx,
            y: cfg.arenaY,
            z: cfg.arenaZ + fz,
            radius: 4.2,
            height: 11,
          });
        }

        // 16 MONUMENTAL ANCIENT STONE PILLARS forming a grand distant colosseum circle around the open land
        const pillarRingR = 268;
        for (let p = 0; p < 16; p++) {
          const pa = (p / 16) * Math.PI * 2;
          const px = Math.sin(pa) * pillarRingR;
          const pz = Math.cos(pa) * pillarRingR;
          const pH = 58 + (p % 2) * 14;

          const colPlinth = new THREE.Mesh(new THREE.BoxGeometry(13.5, 5.5, 13.5), stoneTerraceMat);
          colPlinth.position.set(px, 2.75, pz);
          arenaGroup.add(colPlinth);

          const shaft = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 5.2, pH, 10), pillarRockMat);
          shaft.position.set(px, pH * 0.5 + 3.0, pz);
          shaft.receiveShadow = true;
          arenaGroup.add(shaft);

          const runeBand = new THREE.Mesh(
            new THREE.CylinderGeometry(4.45, 4.45, 2.0, 12),
            new THREE.MeshBasicMaterial({ color: p % 2 === 0 ? 0xff3bbd : 0x38bdf8 })
          );
          runeBand.position.set(px, pH * 0.55, pz);
          arenaGroup.add(runeBand);

          // Glowing fire crown atop every pillar
          const topBulb = new THREE.Mesh(new THREE.SphereGeometry(3.5, 10, 8), fireBulbMat);
          topBulb.position.set(px, pH + 6.4, pz);
          arenaGroup.add(topBulb);
          const topHalo = new THREE.Mesh(new THREE.SphereGeometry(6.5, 10, 8), fireHaloMat);
          topHalo.position.set(px, pH + 6.4, pz);
          arenaGroup.add(topHalo);

          this.registerStaticCollider({
            id: `cath_pillar_${p}`,
            x: cfg.arenaX + px,
            y: cfg.arenaY,
            z: cfg.arenaZ + pz,
            radius: 6.2,
            height: pH + 6,
          });
        }

        // Distant jagged rocky canyon cliff ring framing the vast open horizon (visual scale!)
        for (let m = 0; m < 28; m++) {
          const ma = (m / 28) * Math.PI * 2;
          const distR = 540 + (m % 3) * 120;
          const mx = Math.sin(ma) * distR;
          const mz = Math.cos(ma) * distR;
          const mh = 110 + (m % 5) * 34;
          const mw = 74 + (m % 4) * 28;
          const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(mw, 0), farMesaMat);
          cliff.scale.set(1.35, mh / mw, 0.92);
          cliff.position.set(mx, mh * 0.34, mz);
          cliff.rotation.y = ma + 0.5;
          arenaGroup.add(cliff);
        }

        // Consolidated high-impact arena lighting (2 PointLights max for silky-smooth shaders with zero stutter!)
        const centerLight = new THREE.PointLight(0xffe6c4, 980, 560, 0.85);
        centerLight.position.set(0, 82, 0);
        const bossAccentLight = new THREE.PointLight(0xc084fc, 560, 340, 1.0);
        bossAccentLight.position.set(0, 36, -82);
        arenaGroup.add(centerLight, bossAccentLight);

        // Glowing cyan-gold Exit Portal Door at the south rim of the massive circular rocky colosseum
        const exitX = cfg.arenaX;
        const exitZ = cfg.arenaZ + 196;
        const exitArch = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.85, 10, 24, Math.PI), pillarRockMat);
        exitArch.position.set(0, 5.2, 196);
        const exitRing = new THREE.Mesh(
          new THREE.TorusGeometry(5.0, 0.38, 10, 32),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.96 })
        );
        exitRing.position.set(0, 5.2, 196);
        const exitBulbL = new THREE.Mesh(new THREE.SphereGeometry(1.3, 10, 8), fireBulbMat);
        exitBulbL.position.set(-7.2, 6.0, 196);
        const exitBulbR = new THREE.Mesh(new THREE.SphereGeometry(1.3, 10, 8), fireBulbMat);
        exitBulbR.position.set(7.2, 6.0, 196);
        arenaGroup.add(exitArch, exitRing, exitBulbL, exitBulbR);

        this.addSceneObj(arenaGroup);
        this.registerBossCavePortal({
          cfg,
          x: cfg.overworldX,
          y: gy,
          z: cfg.overworldZ - 15.5,
          exitX,
          exitY: cfg.arenaY,
          exitZ,
          entranceGroup: entGroup,
          arenaGroup,
          portalRing,
          exitRing,
        });
        return;
      }

      // 1. Overworld Rugged Rock Cavern Archway (deeply anchored into slopes)
      const gy = Math.max(1.5, this.getGroundHeight(cfg.overworldX, cfg.overworldZ));
      const entGroup = new THREE.Group();
      entGroup.position.set(cfg.overworldX, gy, cfg.overworldZ);

      const archBase = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 7.6, 6.0, 16), caveStoneMat);
      archBase.position.set(0, -2.85, -1.0);
      archBase.receiveShadow = true;
      entGroup.add(archBase);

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

  /** Image 5 inspired: Massive multi-story wooden cliffside village, palisade fort, roaring waterfall gorge & green coastal cliffs */
  private buildCliffsideWaterfallStronghold(group: THREE.Group, cx: number, baseY: number, cz: number) {
    const cliffMat = new THREE.MeshStandardMaterial({ map: getRockAlbedoTexture(), color: 0x6b6f6a, roughness: 0.92, flatShading: true });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x4f7d3a, roughness: 0.9, flatShading: true });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x9b6b43, roughness: 0.82 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.86 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xb85c38, roughness: 0.78 });
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.25, transparent: true, opacity: 0.86, roughness: 0.12 });
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.82 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x3c6e2f, roughness: 0.88, flatShading: true });
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });

    // Expanded rocky island foundation anchored deeply into the sea
    const mainIsland = new THREE.Mesh(new THREE.CylinderGeometry(118, 146, baseY + 18, 32), cliffMat);
    mainIsland.position.set(cx, (baseY - 18) * 0.5, cz);
    mainIsland.receiveShadow = true;
    group.add(mainIsland);

    // Lush green grass cap plateau
    const grassCap = new THREE.Mesh(new THREE.CylinderGeometry(114, 118, 1.4, 32), grassMat);
    grassCap.position.set(cx, baseY - 0.1, cz);
    grassCap.receiveShadow = true;
    group.add(grassCap);

    // Towering dramatic rear cliff mountains framing the village (like Image 5)
    [
      { ox: -52, oz: -62, r: 44, h: 66 },
      { ox: 8, oz: -74, r: 52, h: 84 },
      { ox: 64, oz: -56, r: 42, h: 60 },
      { ox: -84, oz: -20, r: 34, h: 46 },
    ].forEach((m, mi) => {
      const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(m.r, 1), cliffMat);
      cliff.scale.set(1.15, m.h / m.r, 0.95);
      cliff.position.set(cx + m.ox, baseY + m.h * 0.34, cz + m.oz);
      cliff.rotation.y = mi * 0.8;
      group.add(cliff);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(m.r * 0.65, m.r * 0.78, 3.2, 12), grassMat);
      cap.position.set(cx + m.ox, baseY + m.h * 0.72, cz + m.oz);
      group.add(cap);
    });

    // Multi-story Wooden Clan Lodge Hall (center-right complex)
    const buildWoodenHall = (hx: number, hz: number, w: number, h: number, d: number) => {
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodMat);
      body.position.set(hx, baseY + h * 0.5, hz);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.58, 4), roofMat);
      roof.position.set(hx, baseY + h + h * 0.26, hz);
      roof.rotation.y = Math.PI * 0.25;
      group.add(roof);

      // Timber support beams + glowing windows
      const winMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
      for (let f = 0; f < Math.max(1, Math.floor(h / 5)); f++) {
        const wy = baseY + 3.2 + f * 5;
        [-w * 0.28, w * 0.28].forEach((wx) => {
          const win = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, d + 0.35), winMat);
          win.position.set(hx + wx, wy, hz);
          group.add(win);
        });
      }
      this.registerBuildingBox({
        id: `cliff_hall_${Math.round(hx)}_${Math.round(hz)}`,
        x: hx,
        y: baseY,
        z: hz,
        halfW: w * 0.5,
        height: h + 2,
        halfD: d * 0.5,
        rotY: 0,
        fullHeightForAi: true,
      });
    };

    buildWoodenHall(cx - 8, cz - 14, 22, 18, 16);
    buildWoodenHall(cx + 18, cz - 18, 24, 22, 18);
    buildWoodenHall(cx + 42, cz - 8, 16, 13, 14);

    // Timber walkway & wide staircase descending beside the waterfall
    const deck = new THREE.Mesh(new THREE.BoxGeometry(26, 1.2, 12), woodMat);
    deck.position.set(cx + 28, baseY + 7.5, cz + 4);
    group.add(deck);
    for (let st = 0; st < 8; st++) {
      const stair = new THREE.Mesh(new THREE.BoxGeometry(8, 1.0, 2.2), darkWoodMat);
      stair.position.set(cx + 38, baseY + 0.5 + st * 0.9, cz + 18 - st * 1.9);
      group.add(stair);
    }

    // Roaring Waterfall Cascade plunging down through the center gorge into a turquoise lagoon pool!
    const fall = new THREE.Mesh(new THREE.BoxGeometry(14, 24, 2.2), waterMat);
    fall.position.set(cx + 4, baseY + 10, cz - 3);
    fall.rotation.x = 0.25;
    group.add(fall);
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(20, 22, 0.8, 24), waterMat);
    pool.position.set(cx + 4, baseY + 0.45, cz + 22);
    group.add(pool);
    const foam = new THREE.Mesh(new THREE.CylinderGeometry(11, 13, 0.4, 18), foamMat);
    foam.position.set(cx + 4, baseY + 0.9, cz + 10);
    group.add(foam);

    // Curved Wooden Palisade Defensive Fort Wall (left terrace like Image 5)
    for (let p = 0; p < 18; p++) {
      const a = Math.PI * 0.55 + (p / 17) * Math.PI * 0.9;
      const px = cx - 44 + Math.cos(a) * 24;
      const pz = cz + 6 + Math.sin(a) * 24;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 9.5, 6), darkWoodMat);
      post.position.set(px, baseY + 4.75, pz);
      group.add(post);
      this.registerStaticCollider({ id: `cliff_palisade_${p}`, x: px, y: baseY, z: pz, radius: 1.4, height: 10 });
    }

    // Circular wooden animal corral pen + pine trees + warm lanterns
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const fx = cx + 52 + Math.cos(a) * 11;
      const fz = cz + 22 + Math.sin(a) * 11;
      const fence = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.6, 5.2), woodMat);
      fence.position.set(fx, baseY + 1.3, fz);
      fence.rotation.y = -a;
      group.add(fence);
    }
    for (let t = 0; t < 20; t++) {
      const a = (t / 20) * Math.PI * 2;
      const tr = 74 + (t % 3) * 14;
      const tx = cx + Math.cos(a) * tr;
      const tz = cz + Math.sin(a) * tr;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 8, 6), darkWoodMat);
      trunk.position.set(tx, baseY + 4, tz);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(4.8, 12, 7), foliageMat);
      canopy.position.set(tx, baseY + 11.5, tz);
      group.add(trunk, canopy);
    }
    // Arched wooden bridge crossing the turquoise gorge pool with hanging lanterns
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(28, 1.0, 6.2), woodMat);
    bridge.position.set(cx + 4, baseY + 2.2, cz + 20);
    group.add(bridge);
    [-2.8, 2.8].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(28, 1.1, 0.45), darkWoodMat);
      rail.position.set(cx + 4, baseY + 3.2, cz + 20 + rz);
      group.add(rail);
    });
    [-8, 16].forEach((bx) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 3.6, 6), darkWoodMat);
      post.position.set(cx + bx, baseY + 4.0, cz + 22.8);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.72, 8, 8), lanternMat);
      lamp.position.set(cx + bx, baseY + 5.9, cz + 22.8);
      group.add(post, lamp);
    });
    // Waterfall mist clouds & glowing village beacon
    [-5, 4, 13].forEach((mx) => {
      const mist = new THREE.Mesh(new THREE.SphereGeometry(4.2, 8, 6), foamMat);
      mist.scale.set(1.25, 0.55, 1.0);
      mist.position.set(cx + mx, baseY + 2.0, cz + 8);
      group.add(mist);
    });

    // Warm glowing stronghold lanterns
    [-16, 4, 24, 44].forEach((lx) => {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 8), lanternMat);
      orb.position.set(cx + lx, baseY + 6.5, cz + 16);
      group.add(orb);
    });
    const fortLight = new THREE.PointLight(0xffcf86, 360, 140, 1.2);
    fortLight.position.set(cx + 8, baseY + 26, cz + 6);
    group.add(fortLight);
  }

  /** Image 6 inspired: Sprawling coastal turquoise pier boardwalk resort with thatched pavilions, palms & glowing fire pits */
  private buildCoastalBoardwalkResort(group: THREE.Group, cx: number, baseY: number, cz: number) {
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xb68d65, roughness: 0.78 });
    const stiltMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.88 });
    const thatchMat = new THREE.MeshStandardMaterial({ color: 0xc26d3a, roughness: 0.82 });
    const lagoonMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0369a1, emissiveIntensity: 0.25, transparent: true, opacity: 0.82, roughness: 0.14 });
    const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.84, flatShading: true });
    const rockMat = new THREE.MeshStandardMaterial({ map: getRockAlbedoTexture(), color: 0x8b98a8, roughness: 0.9, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.86, flatShading: true });
    const fireMat = new THREE.MeshBasicMaterial({ color: 0xff7b00 });
    const fireCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    // Crystal turquoise lagoon ring around the boardwalk pier
    const lagoon = new THREE.Mesh(new THREE.CylinderGeometry(142, 152, baseY + 12, 36), lagoonMat);
    lagoon.position.set(cx, (baseY - 14) * 0.5, cz);
    group.add(lagoon);

    // Wide multi-wing wooden resort boardwalk decks on timber stilts
    const wings = [
      { ox: 0, oz: 0, w: 120, d: 64 },
      { ox: -54, oz: 36, w: 68, d: 44 },
      { ox: 52, oz: 34, w: 72, d: 46 },
      { ox: 0, oz: -44, w: 96, d: 40 },
    ];
    wings.forEach((wg) => {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(wg.w, 1.8, wg.d), deckMat);
      deck.position.set(cx + wg.ox, baseY, cz + wg.oz);
      deck.receiveShadow = true;
      group.add(deck);

      // Sturdy wooden stilts plunged deeply into the turquoise sea
      for (let sx = -1; sx <= 1; sx += 2) {
        for (let sz = -1; sz <= 1; sz += 2) {
          const stilt = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 18, 7), stiltMat);
          stilt.position.set(cx + wg.ox + sx * (wg.w * 0.44), baseY - 9, cz + wg.oz + sz * (wg.d * 0.42));
          group.add(stilt);
        }
      }
    });

    // Terracotta thatched-roof beach pavilions around the boardwalk (matching Image 6)
    [
      { ox: 0, oz: -10, s: 18, h: 12 },
      { ox: -42, oz: -8, s: 14, h: 10 },
      { ox: 44, oz: -12, s: 14, h: 10 },
      { ox: 48, oz: 36, s: 13, h: 9.5 },
      { ox: -48, oz: 36, s: 13, h: 9.5 },
    ].forEach((pav) => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(pav.s, pav.h * 0.65, pav.s * 0.85), stiltMat);
      base.position.set(cx + pav.ox, baseY + pav.h * 0.35, cz + pav.oz);
      group.add(base);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(pav.s * 0.88, pav.h * 0.72, 4), thatchMat);
      roof.position.set(cx + pav.ox, baseY + pav.h * 0.96, cz + pav.oz);
      roof.rotation.y = Math.PI * 0.25;
      group.add(roof);
      this.registerBuildingBox({
        id: `resort_pav_${Math.round(cx + pav.ox)}_${Math.round(cz + pav.oz)}`,
        x: cx + pav.ox,
        y: baseY,
        z: cz + pav.oz,
        halfW: pav.s * 0.5,
        height: pav.h,
        halfD: pav.s * 0.42,
        rotY: 0,
        fullHeightForAi: true,
      });
    });

    // Twin Blazing Resort Fire Pits (warm glow on the boardwalk like Image 6)
    [-34, 34].forEach((fx) => {
      const pit = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.0, 2.2, 10), rockMat);
      pit.position.set(cx + fx, baseY + 1.4, cz + 18);
      const fOut = new THREE.Mesh(new THREE.ConeGeometry(3.4, 7.5, 9), fireMat);
      fOut.position.set(cx + fx, baseY + 5.6, cz + 18);
      const fCore = new THREE.Mesh(new THREE.ConeGeometry(1.8, 4.8, 8), fireCoreMat);
      fCore.position.set(cx + fx, baseY + 4.8, cz + 18);
      group.add(pit, fOut, fCore);
    });

    // Tropical Palm Trees around the wooden deck
    [
      [-64, 16], [-56, 48], [-18, 22], [18, 22], [58, 12], [62, 46], [-26, -42], [26, -42],
    ].forEach(([px, pz], pi) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.0, 11, 7), stiltMat);
      trunk.position.set(cx + px, baseY + 5.8, cz + pz);
      trunk.rotation.z = (pi % 2 === 0 ? 1 : -1) * 0.14;
      group.add(trunk);
      for (let lf = 0; lf < 6; lf++) {
        const la = (lf / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(1.6, 7.2, 5), palmLeafMat);
        frond.position.set(cx + px + Math.cos(la) * 2.8, baseY + 11.4, cz + pz + Math.sin(la) * 2.8);
        frond.rotation.z = -Math.cos(la) * 1.15;
        frond.rotation.x = Math.sin(la) * 1.15;
        group.add(frond);
      }
    });

    // Majestic Distant Snowy Coastal Mountains rising behind the resort (matching Image 6 backdrop!)
    [
      { ox: -78, oz: -115, r: 58, h: 118 },
      { ox: 12, oz: -128, r: 68, h: 142 },
      { ox: 92, oz: -108, r: 52, h: 98 },
    ].forEach((mt) => {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(mt.r, mt.h, 9), rockMat);
      peak.position.set(cx + mt.ox, baseY + mt.h * 0.42, cz + mt.oz);
      group.add(peak);
      const snowCap = new THREE.Mesh(new THREE.ConeGeometry(mt.r * 0.46, mt.h * 0.44, 9), snowMat);
      snowCap.position.set(cx + mt.ox, baseY + mt.h * 0.72, cz + mt.oz);
      group.add(snowCap);
    });

    // Glowing boardwalk tiki torches, perimeter railings & docked wooden boat skiff!
    [-58, -32, 0, 32, 58].forEach((tx) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 5.2, 6), stiltMat);
      post.position.set(cx + tx, baseY + 2.8, cz + 31);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.0, 7), fireMat);
      flame.position.set(cx + tx, baseY + 6.0, cz + 31);
      group.add(post, flame);
    });
    // Timber railing framing the front ocean deck
    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(120, 0.9, 0.65), stiltMat);
    frontRail.position.set(cx, baseY + 1.8, cz + 31.4);
    group.add(frontRail);
    // Docked wooden boat floating peacefully in the turquoise lagoon
    const boatHull = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.6, 3.6), stiltMat);
    boatHull.position.set(cx - 22, baseY - 0.9, cz + 52);
    boatHull.rotation.y = 0.25;
    const boatSail = new THREE.Mesh(new THREE.ConeGeometry(3.2, 6.2, 3), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
    boatSail.position.set(cx - 22, baseY + 3.2, cz + 52);
    group.add(boatHull, boatSail);
    // Glowing turquoise coral reef rings beneath the boardwalk
    const reefMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
    [52, 86].forEach((rr) => {
      const reef = new THREE.Mesh(new THREE.RingGeometry(rr - 2.2, rr + 2.2, 36), reefMat);
      reef.rotation.x = -Math.PI * 0.5;
      reef.position.set(cx, baseY - 1.2, cz);
      group.add(reef);
    });

    const resortLight = new THREE.PointLight(0xffb86b, 420, 170, 1.15);
    resortLight.position.set(cx, baseY + 28, cz + 14);
    group.add(resortLight);
  }

  /** Images 3 & 4 inspired: Towering coastal rocky cliff spires & golden autumn waterfall gorge */
  /** Image 1 inspired: Coastal Sakura Torii Shrine Village with red Torii gate, Japanese manor, stairs & cherry blossoms */
  private buildCoastalSakuraToriiVillage(group: THREE.Group, cx: number, baseY: number, cz: number) {
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x5f8f43, roughness: 0.9, flatShading: true });
    const stoneMat = new THREE.MeshStandardMaterial({ map: getRockAlbedoTexture(), color: 0x8a8f96, roughness: 0.88, flatShading: true });
    const toriiRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.82 });
    const plasterMat = new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.72 });
    const blossomMat = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, emissive: 0xf472b6, emissiveIntensity: 0.12, roughness: 0.78, flatShading: true });
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(118, 144, baseY + 16, 32), stoneMat);
    base.position.set(cx, (baseY - 16) * 0.5, cz);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(114, 118, 1.4, 32), grassMat);
    cap.position.set(cx, baseY - 0.1, cz);
    group.add(base, cap);

    // Grand Red Torii Gate at the entrance
    [-9, 9].forEach((tx) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 22, 10), toriiRedMat);
      col.position.set(cx + tx, baseY + 11, cz + 26);
      group.add(col);
    });
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(28, 2.2, 2.8), toriiRedMat);
    topBeam.position.set(cx, baseY + 21.5, cz + 26);
    const midBeam = new THREE.Mesh(new THREE.BoxGeometry(22, 1.6, 1.8), toriiRedMat);
    midBeam.position.set(cx, baseY + 16.5, cz + 26);
    group.add(topBeam, midBeam);

    // Multi-story Japanese Wooden Manor Halls (left & right flanking courtyard)
    [
      { ox: -34, oz: -18, w: 32, h: 18, d: 22 },
      { ox: 36, oz: -16, w: 28, h: 20, d: 22 },
    ].forEach((m) => {
      const body = new THREE.Mesh(new THREE.BoxGeometry(m.w, m.h, m.d), plasterMat);
      body.position.set(cx + m.ox, baseY + m.h * 0.5, cz + m.oz);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(m.w + 0.6, 1.4, m.d + 0.6), woodMat);
      trim.position.set(cx + m.ox, baseY + m.h * 0.5, cz + m.oz);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(m.w, m.d) * 0.78, 10, 4), roofMat);
      roof.position.set(cx + m.ox, baseY + m.h + 5, cz + m.oz);
      roof.rotation.y = Math.PI * 0.25;
      group.add(body, trim, roof);
      this.registerBuildingBox({ id: `sakura_manor_${m.ox}`, x: cx + m.ox, y: baseY, z: cz + m.oz, halfW: m.w * 0.5, height: m.h + 2, halfD: m.d * 0.5, rotY: 0, fullHeightForAi: true });
    });

    // Cherry Blossom Trees & glowing Stone Lanterns lining the courtyard
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = 56 + (i % 3) * 14;
      const tx = cx + Math.cos(a) * r;
      const tz = cz + Math.sin(a) * r;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.35, 9, 6), woodMat);
      trunk.position.set(tx, baseY + 4.5, tz);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(6.8, 1), blossomMat);
      crown.scale.set(1.25, 0.85, 1.25);
      crown.position.set(tx, baseY + 11.2, tz);
      group.add(trunk, crown);
    }
    [-12, 12].forEach((lx) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.0, 4.2, 6), stoneMat);
      post.position.set(cx + lx, baseY + 2.1, cz + 14);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 8), lanternMat);
      lamp.position.set(cx + lx, baseY + 4.8, cz + 14);
      group.add(post, lamp);
    });
    const shrineLight = new THREE.PointLight(0xffd6e7, 360, 140, 1.15);
    shrineLight.position.set(cx, baseY + 26, cz + 8);
    group.add(shrineLight);
  }

  /** Image 3 inspired: Tropical Hot-Spring Bath Cove with stone pool, palms, flowers, glowing blue shrine & ocean cliffs */
  private buildCoastalHotSpringCove(group: THREE.Group, cx: number, baseY: number, cz: number) {
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xe9cfa0, roughness: 0.92, flatShading: true });
    const stoneMat = new THREE.MeshStandardMaterial({ map: getRockAlbedoTexture(), color: 0x5c6066, roughness: 0.9, flatShading: true });
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.32, transparent: true, opacity: 0.86, roughness: 0.08 });
    const flowerMat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
    const palmMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85, flatShading: true });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.86 });

    const island = new THREE.Mesh(new THREE.CylinderGeometry(110, 136, baseY + 14, 30), sandMat);
    island.position.set(cx, (baseY - 14) * 0.5, cz);
    group.add(island);

    // Towering lush green-rock coastal cliff backdrop behind the cove
    const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(46, 1), stoneMat);
    cliff.scale.set(1.4, 1.65, 0.85);
    cliff.position.set(cx - 28, baseY + 34, cz - 58);
    group.add(cliff);

    // Carved Rocky Hot-Spring Bath Pool with steaming turquoise water & pink flowers
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(24, 29, 3.6, 14), stoneMat);
    rim.position.set(cx, baseY + 1.5, cz + 6);
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(19, 19, 1.6, 20), waterMat);
    pool.position.set(cx, baseY + 2.8, cz + 6);
    group.add(rim, pool);
    for (let f = 0; f < 10; f++) {
      const a = (f / 10) * Math.PI * 2;
      const fl = new THREE.Mesh(new THREE.SphereGeometry(1.1, 7, 6), flowerMat);
      fl.position.set(cx + Math.cos(a) * 21.5, baseY + 3.6, cz + 6 + Math.sin(a) * 21.5);
      group.add(fl);
    }

    // Glowing Blue Shrine Pedestal overlooking the lagoon
    const shrinePed = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.2, 6, 8), stoneMat);
    shrinePed.position.set(cx - 32, baseY + 3, cz + 18);
    const shrineOrb = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    shrineOrb.position.set(cx - 32, baseY + 9.2, cz + 18);
    group.add(shrinePed, shrineOrb);

    // Leaning Tropical Palm Trees framing the hot spring
    [
      [-34, 28], [28, 22], [36, -6], [-12, -24], [14, -26],
    ].forEach(([px, pz], pi) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.1, 14, 7), trunkMat);
      trunk.position.set(cx + px, baseY + 7, cz + pz);
      trunk.rotation.z = (pi % 2 === 0 ? 1 : -1) * 0.18;
      group.add(trunk);
      for (let lf = 0; lf < 6; lf++) {
        const la = (lf / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(1.8, 8.2, 5), palmMat);
        frond.position.set(cx + px + Math.cos(la) * 3.1, baseY + 13.8, cz + pz + Math.sin(la) * 3.1);
        frond.rotation.z = -Math.cos(la) * 1.15;
        frond.rotation.x = Math.sin(la) * 1.15;
        group.add(frond);
      }
    });
    const coveLight = new THREE.PointLight(0x67e8f9, 340, 120, 1.15);
    coveLight.position.set(cx, baseY + 18, cz + 6);
    group.add(coveLight);
  }

  private buildCoastalSpireAndAutumnGorge(group: THREE.Group, cx: number, baseY: number, cz: number, seed: number) {
    const rockMat = new THREE.MeshStandardMaterial({ map: getRockAlbedoTexture(), color: 0x7a7672, roughness: 0.9, flatShading: true });
    const autumnGoldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.84, flatShading: true });
    const autumnAmberMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.85, flatShading: true });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.88, flatShading: true });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.86 });
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.82, roughness: 0.12 });

    // Wide solid coastal rocky island base
    const base = new THREE.Mesh(new THREE.CylinderGeometry(122, 148, baseY + 16, 28), rockMat);
    base.position.set(cx, (baseY - 16) * 0.5, cz);
    base.receiveShadow = true;
    group.add(base);

    // Towering dramatic rocky cliff spire (like Image 3!)
    const spireH = 92 + (seed % 2) * 18;
    const spire = new THREE.Mesh(new THREE.DodecahedronGeometry(34, 1), rockMat);
    spire.scale.set(0.95, spireH / 34, 0.88);
    spire.position.set(cx + 22, baseY + spireH * 0.42, cz - 18);
    spire.rotation.y = seed * 0.7;
    group.add(spire);

    // Secondary canyon cliffs + rushing waterfall stream (like Image 4!)
    [
      { ox: -48, oz: -22, r: 34, h: 58 },
      { ox: -16, oz: -56, r: 40, h: 66 },
      { ox: 56, oz: 24, r: 28, h: 42 },
    ].forEach((c) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(c.r, 1), rockMat);
      m.scale.set(1.1, c.h / c.r, 0.9);
      m.position.set(cx + c.ox, baseY + c.h * 0.35, cz + c.oz);
      group.add(m);
    });

    const stream = new THREE.Mesh(new THREE.BoxGeometry(16, 1.0, 82), waterMat);
    stream.position.set(cx - 12, baseY + 0.55, cz + 14);
    group.add(stream);
    const waterfall = new THREE.Mesh(new THREE.BoxGeometry(16, 36, 2.5), waterMat);
    waterfall.position.set(cx - 12, baseY + 18, cz - 26);
    waterfall.rotation.x = 0.22;
    group.add(waterfall);

    // Vibrant golden-orange autumn trees & emerald pines framing the gorge (like Images 3 & 4!)
    for (let t = 0; t < 26; t++) {
      const a = (t / 26) * Math.PI * 2 + seed * 0.3;
      const r = 46 + (t % 4) * 16;
      const tx = cx + Math.cos(a) * r;
      const tz = cz + Math.sin(a) * r;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.3, 9, 6), trunkMat);
      trunk.position.set(tx, baseY + 4.5, tz);
      const leafMat = t % 3 === 0 ? autumnGoldMat : t % 3 === 1 ? autumnAmberMat : pineMat;
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(5.6 + (t % 3) * 1.4, 0), leafMat);
      canopy.position.set(tx, baseY + 11.5, tz);
      group.add(trunk, canopy);
    }

    // Wooden viewing bridge spanning the autumn waterfall stream + glowing amber monolith shrine!
    const viewBridge = new THREE.Mesh(new THREE.BoxGeometry(24, 1.0, 5.2), trunkMat);
    viewBridge.position.set(cx - 12, baseY + 2.2, cz + 8);
    group.add(viewBridge);
    const shrineBase = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 6.4, 2.2, 8), rockMat);
    shrineBase.position.set(cx + 22, baseY + 1.1, cz + 26);
    const shrinePillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.8, 12, 6),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b })
    );
    shrinePillar.position.set(cx + 22, baseY + 7.2, cz + 26);
    group.add(shrineBase, shrinePillar);
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.78 });
    [-18, -12, -6].forEach((mx) => {
      const foam = new THREE.Mesh(new THREE.SphereGeometry(3.8, 8, 6), foamMat);
      foam.scale.set(1.2, 0.5, 1.0);
      foam.position.set(cx + mx, baseY + 1.5, cz - 14);
      group.add(foam);
    });
  }

  private buildRockyBuildSites(outerOnly = false, region?: OuterRegionId) {
    if (!outerOnly || !region) return;
    const sites = ROCKY_BUILD_SITES.filter((s) => s.region === region);
    if (sites.length === 0) return;

    if (!this.rockyPillarGeos) {
      const plinth = new THREE.CylinderGeometry(4.6, 5.4, 3.4, 8);
      plinth.userData.sharedGeo = true;
      const collar = new THREE.CylinderGeometry(3.25, 4.15, 2.2, 8);
      collar.userData.sharedGeo = true;
      const shaft = new THREE.CylinderGeometry(2.35, 3.05, 1.0, 8);
      shaft.userData.sharedGeo = true;
      const cap = new THREE.CylinderGeometry(3.65, 2.9, 1.9, 8);
      cap.userData.sharedGeo = true;
      const boulder = new THREE.DodecahedronGeometry(1.0, 0);
      boulder.userData.sharedGeo = true;
      this.rockyPillarGeos = { plinth, collar, shaft, cap, boulder };
    }

    const geos = this.rockyPillarGeos;
    const dummy = new THREE.Object3D();

    for (const site of sites) {
      const siteGroup = new THREE.Group();
      const n = site.pillarCount;
      const boulderCount = Math.max(10, n + 2);
      const ringR = site.rIn - 7.5;
      const baseY = site.targetH;

      // Dedicated rich colored materials per solid rocky land so every plateau looks completely distinct!
      const siteStoneMat = new THREE.MeshStandardMaterial({
        color: site.pillarColorHex,
        roughness: 0.86,
        metalness: 0.08,
        flatShading: true,
      });
      const siteCapMat = new THREE.MeshStandardMaterial({
        color: site.capColorHex,
        roughness: 0.9,
        metalness: 0.06,
        flatShading: true,
      });
      const siteFloorMat = new THREE.MeshStandardMaterial({
        color: site.baseColorHex,
        roughness: 0.92,
        metalness: 0.04,
        flatShading: true,
      });

      // Dedicated handcrafted coastal clan landmarks replacing the bare empty sea platforms!
      if (site.id === 'rocky_far_west_crimson') {
        this.buildCliffsideWaterfallStronghold(siteGroup, site.x, baseY, site.z);
        this.addSceneObj(siteGroup);
        continue;
      }
      if (site.id === 'rocky_far_north_jade') {
        this.buildCoastalBoardwalkResort(siteGroup, site.x, baseY, site.z);
        this.addSceneObj(siteGroup);
        continue;
      }
      if (site.id === 'rocky_far_east_amber') {
        this.buildCoastalSakuraToriiVillage(siteGroup, site.x, baseY, site.z);
        this.addSceneObj(siteGroup);
        continue;
      }
      if (site.id === 'rocky_far_south_ochre') {
        this.buildCoastalHotSpringCove(siteGroup, site.x, baseY, site.z);
        this.addSceneObj(siteGroup);
        continue;
      }

      // Outer 1-mile-apart sites get their own massive solid rocky island slab so they are always flat, solid & buildable
      if (site.needsSolidBase) {
        const slabGeo = new THREE.CylinderGeometry(site.rIn + 8, site.rOut + 12, site.targetH + 14, 24);
        const slab = new THREE.Mesh(slabGeo, siteFloorMat);
        slab.position.set(site.x, (site.targetH - 14) * 0.5, site.z);
        slab.receiveShadow = true;
        siteGroup.add(slab);

        const rimGeo = new THREE.CylinderGeometry(site.rIn + 2, site.rIn + 10, 1.1, 24);
        const rim = new THREE.Mesh(rimGeo, siteCapMat);
        rim.position.set(site.x, baseY - 0.54, site.z);
        rim.receiveShadow = true;
        siteGroup.add(rim);
      }

      const plinthInst = new THREE.InstancedMesh(geos.plinth, siteCapMat, n);
      const collarInst = new THREE.InstancedMesh(geos.collar, siteStoneMat, n);
      const shaftInst = new THREE.InstancedMesh(geos.shaft, siteStoneMat, n);
      const capInst = new THREE.InstancedMesh(geos.cap, siteCapMat, n);
      const boulderInst = new THREE.InstancedMesh(geos.boulder, siteFloorMat, boulderCount);

      plinthInst.receiveShadow = true;
      collarInst.receiveShadow = true;
      shaftInst.castShadow = true;
      shaftInst.receiveShadow = true;
      capInst.castShadow = true;
      capInst.receiveShadow = true;
      boulderInst.receiveShadow = true;

      for (let i = 0; i < n; i++) {
        const jitter = (hash2D(site.seed * 17.3, i * 3.7) - 0.5) * 0.08;
        const ang = (i / n) * Math.PI * 2 + site.seed * 0.41 + jitter;
        const px = site.x + Math.cos(ang) * ringR;
        const pz = site.z + Math.sin(ang) * ringR;
        const hScale = 0.88 + hash2D(i * 5.9, site.seed * 11.1) * 0.28;
        const ph = site.pillarHeight * hScale;
        const yaw = ang + Math.PI * 0.125;

        // Grounded stepped stone plinth (sunk 1.7m into the rocky earth)
        dummy.position.set(px, baseY - 0.2, pz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        plinthInst.setMatrixAt(i, dummy.matrix);

        // Beveled collar resting directly on plinth top
        dummy.position.set(px, baseY + 2.35, pz);
        dummy.rotation.set(0, yaw + 0.15, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        collarInst.setMatrixAt(i, dummy.matrix);

        // Tall monumental rock pillar shaft
        dummy.position.set(px, baseY + 3.2 + ph * 0.5, pz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, ph, 1);
        dummy.updateMatrix();
        shaftInst.setMatrixAt(i, dummy.matrix);

        // Wide flat stone crown capital
        dummy.position.set(px, baseY + 3.2 + ph + 0.75, pz);
        dummy.rotation.set(0, yaw + 0.2, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        capInst.setMatrixAt(i, dummy.matrix);

        this.registerStaticCollider({
          id: `${site.id}_pillar_${i}`,
          x: px,
          y: baseY - 1.0,
          z: pz,
          radius: 3.9,
          height: ph + 5.5,
        });
      }

      // Low coastal rock outcrops outside the pillar ring to blend into the surrounding terrain
      for (let b = 0; b < boulderCount; b++) {
        const ang = ((b + 0.5) / boulderCount) * Math.PI * 2 + site.seed * 0.73;
        const br = site.rIn + 4 + hash2D(site.seed * 9.1, b * 4.3) * 14;
        const bx = site.x + Math.cos(ang) * br;
        const bz = site.z + Math.sin(ang) * br;
        const by = this.getGroundHeight(bx, bz);
        const sx = 2.6 + hash2D(b * 2.1, site.seed * 3.3) * 2.8;
        const sy = 1.4 + hash2D(site.seed * 6.7, b * 8.2) * 1.9;
        const sz = 2.4 + hash2D(b * 7.7, site.seed * 5.5) * 2.6;
        dummy.position.set(bx, by + sy * 0.25, bz);
        dummy.rotation.set(
          hash2D(b, site.seed) * 0.4,
          hash2D(site.seed, b) * Math.PI * 2,
          hash2D(b * 3.1, site.seed * 2.2) * 0.35
        );
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        boulderInst.setMatrixAt(b, dummy.matrix);
      }

      for (const inst of [plinthInst, collarInst, shaftInst, capInst, boulderInst]) {
        inst.instanceMatrix.needsUpdate = true;
        inst.matrixAutoUpdate = false;
        inst.computeBoundingSphere();
        siteGroup.add(inst);
      }

      this.addSceneObj(siteGroup);
    }
  }

  private buildMudRockMountains() {
    const greyRockMat = new THREE.MeshStandardMaterial({
      color: 0x6f747d,
      roughness: 0.9,
      metalness: 0.06,
      flatShading: true,
    });
    const darkSlateMat = new THREE.MeshStandardMaterial({
      color: 0x4b515b,
      roughness: 0.94,
      metalness: 0.08,
      flatShading: true,
    });
    const yellowMudMat = new THREE.MeshStandardMaterial({
      color: 0xc99c3c,
      roughness: 0.96,
      metalness: 0.02,
      flatShading: true,
    });
    const ochreMoundMat = new THREE.MeshStandardMaterial({
      color: 0xa67a29,
      roughness: 0.95,
      metalness: 0.02,
      flatShading: true,
    });
    const caveDarkMat = new THREE.MeshBasicMaterial({ color: 0x0b0d12 });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    });

    const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const mudGeo = new THREE.CylinderGeometry(0.86, 1.05, 1.0, 9);
    const spireGeo = new THREE.ConeGeometry(1.0, 1.0, 6);
    const crystalGeo = new THREE.OctahedronGeometry(0.7, 0);

    for (const m of MUD_ROCK_MOUNTAINS) {
      const grp = new THREE.Group();
      const perch = getMudRockMountainPerchPos(m);
      const faceYaw = Math.atan2(Math.cos(m.rampAngle), Math.sin(m.rampAngle));

      // 1. Stepped Grey Rock Summit Crags & Side Cliffs framing the yellow-mud peak
      const rockCount = 26;
      const greyRocks = new THREE.InstancedMesh(rockGeo, greyRockMat, rockCount);
      greyRocks.castShadow = true;
      greyRocks.receiveShadow = true;
      const dummy = new THREE.Object3D();
      for (let i = 0; i < rockCount; i++) {
        // Keep front ramp channel open so players can walk straight up!
        let ang = (i / rockCount) * Math.PI * 2 + m.seed * 0.37;
        let diff = ang - m.rampAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) < 0.48) {
          ang += diff >= 0 ? 0.56 : -0.56;
        }
        const rr = m.rBase * (0.2 + hash2D(i * 3.1, m.seed) * 0.52);
        const rx = m.x + Math.cos(ang) * rr;
        const rz = m.z + Math.sin(ang) * rr;
        const ry = this.getGroundHeight(rx, rz);
        const sx = 3.8 + hash2D(i * 7.2, m.seed * 1.9) * 5.8;
        const sy = 3.2 + hash2D(m.seed * 2.4, i * 5.1) * 7.2;
        const sz = 3.6 + hash2D(i * 4.4, m.seed * 3.8) * 5.4;
        dummy.position.set(rx, ry + sy * 0.32, rz);
        dummy.rotation.set(
          hash2D(i, m.seed) * 0.32,
          hash2D(m.seed, i) * Math.PI * 2,
          hash2D(i * 2.3, m.seed * 4.1) * 0.25
        );
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        greyRocks.setMatrixAt(i, dummy.matrix);
      }
      greyRocks.instanceMatrix.needsUpdate = true;
      greyRocks.computeBoundingSphere();
      grp.add(greyRocks);

      // 2. Jagged Grey Rock Spires crowning the high ridge
      const spireCount = 9;
      const spires = new THREE.InstancedMesh(spireGeo, darkSlateMat, spireCount);
      spires.castShadow = true;
      for (let i = 0; i < spireCount; i++) {
        const ang = m.rampAngle + Math.PI + (i - (spireCount - 1) * 0.5) * 0.36;
        const rr = 10 + hash2D(i * 5.7, m.seed * 6.2) * 20;
        const sx = m.x + Math.cos(ang) * rr;
        const sz = m.z + Math.sin(ang) * rr;
        const sy = this.getGroundHeight(sx, sz);
        const rad = 3.4 + hash2D(i, m.seed * 8.1) * 3.8;
        const h = 9 + hash2D(m.seed * 3.3, i * 2.9) * 14;
        dummy.position.set(sx, sy + h * 0.35, sz);
        dummy.rotation.set((hash2D(i, 1.3) - 0.5) * 0.2, i * 1.1, (hash2D(2.7, i) - 0.5) * 0.2);
        dummy.scale.set(rad, h, rad);
        dummy.updateMatrix();
        spires.setMatrixAt(i, dummy.matrix);
      }
      spires.instanceMatrix.needsUpdate = true;
      spires.computeBoundingSphere();
      grp.add(spires);

      // 3. Yellow-Ochre Mud Terraces, Mounds & Ramp Markers
      const mudCount = 14;
      const mudInst = new THREE.InstancedMesh(mudGeo, yellowMudMat, mudCount);
      mudInst.receiveShadow = true;
      for (let i = 0; i < mudCount; i++) {
        const isRampSide = i < 6;
        let mx: number;
        let mz: number;
        if (isRampSide) {
          const sideSign = i % 2 === 0 ? 1 : -1;
          const t = 0.52 + Math.floor(i / 2) * 0.16;
          const dist = m.rBase * t;
          const perpX = -Math.sin(m.rampAngle) * sideSign * 11.5;
          const perpZ = Math.cos(m.rampAngle) * sideSign * 11.5;
          mx = m.x + Math.cos(m.rampAngle) * dist + perpX;
          mz = m.z + Math.sin(m.rampAngle) * dist + perpZ;
        } else {
          const ang = (i / mudCount) * Math.PI * 2 + m.seed;
          const rr = 18 + hash2D(i * 9.1, m.seed) * 30;
          mx = m.x + Math.cos(ang) * rr;
          mz = m.z + Math.sin(ang) * rr;
        }
        const my = this.getGroundHeight(mx, mz);
        const rScale = isRampSide ? 2.4 + hash2D(i, m.seed) * 1.4 : 4.2 + hash2D(i * 1.4, m.seed) * 4.5;
        const hScale = isRampSide ? 1.8 + hash2D(m.seed, i) * 1.1 : 1.4 + hash2D(m.seed * 2, i) * 2.2;
        dummy.position.set(mx, my + hScale * 0.18, mz);
        dummy.rotation.set(0, hash2D(i, m.seed * 5) * Math.PI * 2, 0);
        dummy.scale.set(rScale, hScale, rScale * (0.85 + hash2D(i, 4.4) * 0.35));
        dummy.updateMatrix();
        mudInst.setMatrixAt(i, dummy.matrix);
      }
      mudInst.instanceMatrix.needsUpdate = true;
      mudInst.computeBoundingSphere();
      grp.add(mudInst);

      // 4. Flat Yellow-Mud Roost Ledge Disc outside the cave mouth (visual perch landing pad)
      const ledgeY = this.getGroundHeight(perch.x, perch.z);
      const ledgePad = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 16.5, 1.4, 16), ochreMoundMat);
      ledgePad.position.set(perch.x, ledgeY - 0.55, perch.z);
      ledgePad.receiveShadow = true;
      grp.add(ledgePad);

      // 5. Monumental Grey Rock Mountain Cave Arch (flying Pals sit & rest right outside!)
      const caveY = this.getGroundHeight(perch.caveX, perch.caveZ);
      const archGrp = new THREE.Group();
      archGrp.position.set(perch.caveX, caveY - 0.5, perch.caveZ);
      archGrp.rotation.y = faceYaw;

      const leftPillar = new THREE.Mesh(new THREE.DodecahedronGeometry(6.2, 0), greyRockMat);
      leftPillar.position.set(-7.2, 5.2, 0);
      leftPillar.scale.set(0.85, 1.45, 1.1);
      leftPillar.castShadow = true;
      leftPillar.receiveShadow = true;
      const rightPillar = new THREE.Mesh(new THREE.DodecahedronGeometry(6.2, 0), greyRockMat);
      rightPillar.position.set(7.2, 5.2, 0);
      rightPillar.scale.set(0.85, 1.45, 1.1);
      rightPillar.castShadow = true;
      rightPillar.receiveShadow = true;
      const archTop = new THREE.Mesh(new THREE.DodecahedronGeometry(8.5, 0), darkSlateMat);
      archTop.position.set(0, 11.4, -1.0);
      archTop.scale.set(1.55, 0.72, 1.15);
      archTop.castShadow = true;
      const mudCap = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.8, 2.2, 10), yellowMudMat);
      mudCap.position.set(0, 14.5, -1.2);
      mudCap.receiveShadow = true;
      const darkMouth = new THREE.Mesh(new THREE.CircleGeometry(5.8, 14), caveDarkMat);
      darkMouth.position.set(0, 4.8, 1.35);

      const crystalL = new THREE.Mesh(crystalGeo, crystalMat);
      crystalL.position.set(-6.2, 2.2, 4.8);
      crystalL.scale.set(1.1, 2.1, 1.1);
      const crystalR = new THREE.Mesh(crystalGeo, crystalMat);
      crystalR.position.set(6.2, 2.2, 4.8);
      crystalR.scale.set(1.1, 2.1, 1.1);

      archGrp.add(leftPillar, rightPillar, archTop, mudCap, darkMouth, crystalL, crystalR);
      grp.add(archGrp);

      // Register solid colliders only on the left/right rock arch walls so the ledge & center stay walkable
      const perpX = Math.cos(faceYaw);
      const perpZ = -Math.sin(faceYaw);
      this.registerStaticCollider({
        id: `${m.id}_arch_l`,
        x: perch.caveX - perpX * 7.2,
        y: caveY - 1,
        z: perch.caveZ - perpZ * 7.2,
        radius: 4.4,
        height: 12,
      });
      this.registerStaticCollider({
        id: `${m.id}_arch_r`,
        x: perch.caveX + perpX * 7.2,
        y: caveY - 1,
        z: perch.caveZ + perpZ * 7.2,
        radius: 4.4,
        height: 12,
      });

      this.addSceneObj(grp);
    }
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
      { id: 'egg_desolate_church_flame', kind: 'flame', x: DESOLATE_CHURCH_X - 18, z: DESOLATE_CHURCH_Z + 18 },
      { id: 'egg_desolate_church_rocky', kind: 'rocky', x: DESOLATE_CHURCH_X - 84, z: DESOLATE_CHURCH_Z + 26 },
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
      color: 0x8e8b85,
      roughness: 0.88,
      metalness: 0.05,
    });
    const oreRockMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.42,
      color: 0x6c7482,
      roughness: 0.78,
      metalness: 0.2,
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
      if (Math.hypot(x - DESOLATE_CHURCH_X, z - DESOLATE_CHURCH_Z) < 135) return;
      if (Math.hypot(x - WATERFALL_RANCH_X, z - WATERFALL_RANCH_Z) < 92) return;
      if (Math.hypot(x - SLANTED_SPIRE_X, z - SLANTED_SPIRE_Z) < 98) return;
      if (REDROCK_MESAS.some((rm) => Math.hypot((x - rm.x) / rm.scale, (z - rm.z) / rm.scale) < 105)) return;
      if (ROCKY_BUILD_SITES.some((rs) => Math.hypot(x - rs.x, z - rs.z) < rs.rIn + 14)) return;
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
      this.oceanMesh.visible = Math.abs(pz - 48000) >= 520;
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

    // Animate Western Waterfall Ranch + South Twin Falls cascades (zero-GC distance culled)
    const nearWestWf = Math.hypot(px - WATERFALL_RANCH_X, pz - WATERFALL_RANCH_Z) < 420;
    const nearSouthWf = Math.hypot(px - SOUTH_FALLS_LAKE_X, pz - SOUTH_FALLS_LAKE_Z) < 460;
    if (this.westernWaterfalls.length > 0 && (nearWestWf || nearSouthWf)) {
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
    if (this.skyfangAuraRings.length > 0 && Math.hypot(px - SKYFANG_SPIRE_X, pz - SKYFANG_SPIRE_Z) < 480) {
      for (let i = 0; i < this.skyfangAuraRings.length; i++) {
        const ring = this.skyfangAuraRings[i];
        ring.rotation.z = elapsed * 1.6;
        ring.scale.setScalar(1 + Math.sin(elapsed * 3.2) * 0.14);
      }
    }

    if (this.churchAuraRings.length > 0 && Math.hypot(px - DESOLATE_CHURCH_X, pz - DESOLATE_CHURCH_Z) < 260) {
      for (let i = 0; i < this.churchAuraRings.length; i++) {
        const ring = this.churchAuraRings[i];
        ring.rotation.y = elapsed * (i % 2 === 0 ? 1.55 : -1.25);
        ring.position.y = ring.userData.baseY + Math.sin(elapsed * 2.4 + i * 1.7) * 0.22;
      }
    }

    if (this.culledLandmarks.length > 0 && (this.updateTick & 3) === 0) {
      for (let i = 0; i < this.culledLandmarks.length; i++) {
        const lm = this.culledLandmarks[i];
        const dx = lm.x - px;
        const dz = lm.z - pz;
        lm.obj.visible = dx * dx + dz * dz < lm.maxDistSq;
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
