import * as THREE from 'three';
import {
  BOSS_CAVES,
  BossCaveConfig,
  CLUSTER_HUBS,
  EGG_SPECS,
  EggKind,
  ISLANDS,
  IslandConfig,
  IslandId,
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
import { CylinderCollider } from './PhysicsWorld';
import { PalVisualRig, animatePalRig, createPalVisualRig } from './PalFactory';
import {
  DESERT_OASIS_X,
  DESERT_OASIS_Z,
  FROST_LAKE_X,
  FROST_LAKE_Z,
  VOLCANO_X,
  VOLCANO_Z,
  fbm2D,
  getBiomeWeights,
  getIslandAtWorldPos,
  getTrailMask,
  isMagmaVein,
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
  kind: 'map' | 'stick' | 'flint' | 'friend_bag';
  label: string;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  mesh: THREE.Group;
  beacon?: THREE.Mesh;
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
  public readonly caveRoofVolumes: CaveRoofVolume[] = [];
  public readonly walkableDecks: WalkableDeck[] = [];
  public readonly bossCavePortals: BossCavePortal[] = [];
  private pickupGroup = new THREE.Group();
  private colliderGrid = new Map<string, CylinderCollider[]>();
  private harvestColliderMap = new Map<string, CylinderCollider>();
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
  private updateTick = 0;
  private oceanMesh: THREE.Mesh | null = null;
  private terrainMat!: THREE.MeshStandardMaterial;
  private terrainChunks: { cx: number; cz: number; mesh: THREE.Mesh }[] = [];
  private terrainGridHeights: Float32Array | null = null;
  private streamedChunks = new Map<string, StreamedTerrainChunk>();
  private lastStreamCenterKey = '';
  private readonly streamChunkSize = 220;
  private readonly streamChunkSegs = 44;
  private readonly starterChunkW = 560;
  private readonly starterChunkD = 560;
  private readonly starterChunkCX = 0;
  private readonly starterChunkCZ = -40;
  private readonly terrainSegX = 140;
  private readonly terrainSegZ = 140;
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
    roughness: 0.92,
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
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private shrineBeamOpenMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private shrineRingLockedMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  private shrineRingOpenMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.7,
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
    this.buildAllIslands();
    this.updateStreamedChunks(0, 20);
    this.buildEmeraldRuinsLandmarks();
    this.buildZephyrWindTurbines();
    this.buildCinderpeakVolcanoDetails();
    this.buildFrostcrownWorldTree();
    this.buildNewCountryLandmarks();
    this.buildCaves();
    this.buildBossCaves();
    this.buildShrines();
    this.buildStrangerJails();
    this.buildWorldChests();
    this.buildWildEggs();
    this.buildSwimmingFish();
    this.buildFoliageAndRocks();
    this.buildHarvestNodes();
    this.group.add(this.pickupGroup);
    this.initSurvivalPickups(424242, []);
    this.rebuildColliderGrid();

    scene.add(this.group);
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
    const colGrass = new THREE.Color(0x4a7736);
    const colLush = new THREE.Color(0x2a5425);
    const colDryMeadow = new THREE.Color(0x6d7d39);
    const colZephyr = new THREE.Color(0x41764c);
    const colDirtPath = new THREE.Color(0x7c6042);
    const colSlate = new THREE.Color(0x5b616a);
    const colBasalt = new THREE.Color(0x26242f);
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
    const slopeStep = recordGrid ? 3.0 : outHeights ? 4.5 : 8.0;

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + cx;
      const wz = pos.getZ(i) + cz;
      let wy = sampleContinentGroundHeight(wx, wz);
      if (recordGrid) {
        this.terrainGridHeights![i] = wy;
      }
      if (outHeights) {
        outHeights[i] = wy;
        if (
          Math.abs(wx - this.starterChunkCX) < this.starterChunkW * 0.495 &&
          Math.abs(wz - this.starterChunkCZ) < this.starterChunkD * 0.495
        ) {
          wy -= 0.48;
        }
      } else if (visualDropOffset !== 0) {
        wy += visualDropOffset;
      }
      pos.setY(i, wy);

      const hx = sampleContinentGroundHeight(wx + slopeStep, wz);
      const hz = sampleContinentGroundHeight(wx, wz + slopeStep);
      const slope = Math.hypot(hx - wy, hz - wy) / slopeStep;
      const sakura = isSakuraZone(wx, wz);

      if (wy < 1.45) {
        const wetT = THREE.MathUtils.clamp((wy + 0.5) / 1.95, 0, 1);
        tmpCol.copy(sakura > 0.25 ? colSakura : colWetSand).lerp(sakura > 0.25 ? colSakura : colSand, wetT);
      } else {
        const w = getBiomeWeights(wx, wz);
        const n = fbm2D(wx * 0.04, wz * 0.04);
        const n2 = fbm2D(wx * 0.11 + 17.3, wz * 0.11 - 9.1);

        const cEmerald = colGrass.clone().lerp(colLush, n).lerp(colDryMeadow, Math.max(0, n2 - 0.52) * 1.1);
        const cZephyr = colZephyr.clone().lerp(colSlate, wy > 14 ? 0.58 : 0.18);
        const cCinder = colEmber.clone().lerp(colBasalt, THREE.MathUtils.clamp(wy / 24, 0.25, 1));
        const cFrost = wy < 4.5 ? colIce.clone() : colSnow.clone();
        const cDesert = colDesertGold.clone().lerp(colDesertDune, n);
        const cJade = colJade.clone().lerp(colJadeDeep, n);
        const cTwilight = colTwilight.clone().lerp(colTwilightMoss, n);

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

        if (sakura > 0.22) {
          tmpCol.lerp(colSakura, THREE.MathUtils.clamp(sakura * 1.1, 0, 0.85));
        }

        if (Math.hypot(wx - FROST_LAKE_X, wz - FROST_LAKE_Z) < 64) {
          tmpCol.copy(colIce);
        }

        if (w.cinder > 0.3 && isMagmaVein(wx, wz)) {
          tmpCol.copy(colMagma);
        } else if (slope > 0.34) {
          const cliffAmt = THREE.MathUtils.clamp((slope - 0.32) * 1.65, 0, 0.94);
          const strata = Math.sin(wy * 1.45 + wx * 0.08) * 0.05;
          const rockCol = colSlate.clone().offsetHSL(0, 0, strata);
          tmpCol.lerp(rockCol, cliffAmt);
        }

        if (wy > 1.8 && w.emerald + w.zephyr + w.jade > 0.4) {
          const pathMask = getTrailMask(wx, wz);
          if (pathMask > 0.12) {
            tmpCol.lerp(colDirtPath, pathMask * 0.82);
          }
        }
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

  private buildAllIslands() {
    const terrainTex = getTerrainDetailTexture();
    terrainTex.repeat.set(60, 60);
    const terrainBump = getTerrainBumpTexture();
    terrainBump.repeat.set(60, 60);

    const mat = new THREE.MeshStandardMaterial({
      map: terrainTex,
      bumpMap: terrainBump,
      bumpScale: 0.56,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.terrainMat = mat;

    // 1. High-resolution 4m Starter Basin Mesh (Plateau of Beginnings, Gorge Stairs, Emerald Valley)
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

    // 2. Regional Horizon Chunks dropped -0.75m so active 5x5 streamedChunks handle local footsteps cleanly without z-fighting
    const regionCenters: { cx: number; cz: number; size: number; segs: number }[] =
      CLUSTER_HUBS.map((hub) => ({
        cx: hub.centerX,
        cz: hub.centerZ,
        size: hub.clusterId <= 2 ? 1400 : 2800,
        segs: hub.clusterId <= 2 ? 72 : 84,
      }));
    regionCenters.push(
      { cx: -11600, cz: -6600, size: 1100, segs: 40 },
      { cx: 1800, cz: 8200, size: 1100, segs: 40 },
      { cx: 12600, cz: 1200, size: 1100, segs: 40 }
    );

    for (const rc of regionCenters) {
      const mesh = this.buildTerrainChunkMesh(
        rc.cx,
        rc.cz,
        rc.size,
        rc.size,
        rc.segs,
        rc.segs,
        mat,
        false,
        -0.75
      );
      this.terrainChunks.push({ cx: rc.cx, cz: rc.cz, mesh });
    }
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

    // Keep handcrafted Starter Basin crisp without extra procedural clutter
    if (Math.hypot(worldCx - 0, worldCz + 40) < 290) {
      return { propGroup, colliders };
    }

    const isBlocked = (wx: number, wz: number): boolean => {
      if (SHRINE_CONFIGS.some((s) => Math.hypot(wx - s.x, wz - s.z) < 9.5)) return true;
      if (STRANGER_CAMPS.some((c) => Math.hypot(wx - c.x, wz - c.z) < 12.0)) return true;
      if (BOSS_CAVES.some((bc) => Math.hypot(wx - bc.overworldX, wz - bc.overworldZ) < 16.0)) return true;
      if (getTrailMask(wx, wz) > 0.18) return true;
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
            const pGeo = new THREE.BoxGeometry(1.4, 5.2, 1.4);
            [-2.4, 2.4].forEach((ox, idx) => {
              const col = new THREE.Mesh(pGeo, this.sharedStreamRuinMat);
              col.position.set(ox, 2.5, 0);
              col.castShadow = true;
              col.receiveShadow = true;
              arch.add(col);
              const worldCol = new THREE.Vector3(ox, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), arch.rotation.y);
              colliders.push({
                id: `chunk_${cx}_${cz}_arch_${h}_${idx}`,
                x: hx + worldCol.x,
                y: hy,
                z: hz + worldCol.z,
                radius: 1.0,
                height: 5.5,
              });
            });
            const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.1, 1.7), this.sharedStreamRuinMat);
            lintel.position.y = 5.3;
            lintel.castShadow = true;
            arch.add(lintel);
            propGroup.add(arch);
          } else {
            // Timber-framed Village Cottage
            const house = new THREE.Group();
            house.position.set(hx, hy, hz);
            house.rotation.y = hash2D(hx, hz) * Math.PI * 2;
            const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.8, 4.8), this.sharedCottageWallMat);
            body.position.y = 1.9;
            body.castShadow = true;
            body.receiveShadow = true;
            house.add(body);
            const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.6, 4), this.sharedCottageRoofMat);
            roof.position.y = 5.05;
            roof.rotation.y = Math.PI / 4;
            roof.castShadow = true;
            house.add(roof);
            const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.4, 0.95), this.sharedStreamRuinMat);
            chimney.position.set(1.6, 5.2, -1.0);
            house.add(chimney);
            const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.2, 0.16), this.sharedCottageTimberMat);
            door.position.set(0, 1.1, 2.44);
            house.add(door);
            [-1.7, 1.7].forEach((wx) => {
              const win = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.15), this.sharedWindowGlowMat);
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

    // 2. Biome Trees, Crystal Spires & Solid Boulders
    const treeCount = 14;
    for (let i = 0; i < treeCount; i++) {
      const rx = worldCx + (hash2D(cx * 11.7 + i * 2.3, cz * 5.9 + i) - 0.5) * (scSize - 14);
      const rz = worldCz + (hash2D(cz * 13.1 + i * 3.1, cx * 7.3 + i) - 0.5) * (scSize - 14);
      const ry = sampleLocalH(rx, rz);
      if (ry < 1.55 || ry > 36 || isBlocked(rx, rz)) continue;
      const bw = getBiomeWeights(rx, rz);

      const isBoulder = i >= 9;
      if (isBoulder) {
        const sc = 1.4 + hash2D(rx, rz) * 2.1;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 1), this.sharedStreamStoneMat);
        rock.position.set(rx, ry + sc * 0.35, rz);
        rock.scale.set(sc * 1.15, sc * 0.78, sc);
        rock.rotation.set(i * 0.4, i * 1.2, 0.15);
        rock.castShadow = true;
        rock.receiveShadow = true;
        propGroup.add(rock);
        colliders.push({
          id: `chunk_${cx}_${cz}_rock_${i}`,
          x: rx,
          y: ry - 1.4,
          z: rz,
          radius: sc * 1.28,
          height: sc * 1.85 + 1.8,
        });
      } else if (bw.cinder > 0.45) {
        // Volcanic Obsidian Spire
        const hScale = 5.5 + hash2D(rx, rz) * 4.5;
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(1.6, hScale, 6),
          new THREE.MeshStandardMaterial({ color: 0x1e1b2e, roughness: 0.42, metalness: 0.35 })
        );
        spire.position.set(rx, ry + hScale * 0.42, rz);
        spire.rotation.z = Math.sin(i) * 0.14;
        spire.castShadow = true;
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
        // Detailed Multi-Tier Conifer & Golden-Fall Jungle Trees
        const treeG = new THREE.Group();
        treeG.position.set(rx, ry, rz);
        const s = 1.1 + hash2D(rz, rx) * 0.65;
        treeG.scale.setScalar(s);

        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.48, 5.6, 8), this.sharedStreamWoodMat);
        trunk.position.y = 2.8;
        trunk.castShadow = true;
        trunk.receiveShadow = true;
        treeG.add(trunk);

        const isFallTree = i % 3 === 0 && bw.frost <= 0.42 && bw.twilight <= 0.4 && isSakuraZone(rx, rz) <= 0.25;
        let canopyHex = isFallTree ? 0xc9932c : 0x1f4e2a;
        let topHex = isFallTree ? 0xe0aa3e : 0x2b6336;
        if (bw.frost > 0.42) {
          canopyHex = 0x89bad4;
          topHex = 0xcfe8f5;
        } else if (bw.twilight > 0.4) {
          canopyHex = 0x7e22ce;
          topHex = 0xa855f7;
        } else if (isSakuraZone(rx, rz) > 0.25) {
          canopyHex = 0xec4899;
          topHex = 0xf9a8d4;
        } else if (bw.desert > 0.45) {
          canopyHex = 0x4d7c0f;
          topHex = 0x65a30d;
        } else if (bw.jade > 0.42) {
          canopyHex = 0x14532d;
          topHex = 0x166534;
        }

        const leafMatA = new THREE.MeshStandardMaterial({ color: canopyHex, roughness: 0.88 });
        const leafMatB = new THREE.MeshStandardMaterial({ color: topHex, roughness: 0.85 });
        const tiers = [
          { r: 2.35, h: 2.55, y: 3.35, m: leafMatA },
          { r: 1.95, h: 2.35, y: 4.55, m: leafMatB },
          { r: 1.48, h: 2.05, y: 5.7, m: leafMatA },
          { r: 0.95, h: 1.75, y: 6.75, m: leafMatB },
        ];
        tiers.forEach((tr, ti) => {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(tr.r, tr.h, 8), tr.m);
          cone.position.y = tr.y;
          cone.rotation.y = ti * 0.55;
          cone.castShadow = true;
          cone.receiveShadow = true;
          treeG.add(cone);
        });
        propGroup.add(treeG);
        colliders.push({
          id: `chunk_${cx}_${cz}_tree_${i}`,
          x: rx,
          y: ry,
          z: rz,
          radius: 0.72 * s,
          height: 7.4 * s,
        });
      }
    }

    return { propGroup, colliders };
  }

  public updateStreamedChunks(px: number, pz: number) {
    // Skip dynamic terrain chunk churn while inside an underground Boss Cave Arena
    if (Math.abs(pz - 48000) < 350) return;

    const scSize = this.streamChunkSize;
    const centerCx = Math.round(px / scSize);
    const centerCz = Math.round(pz / scSize);
    const centerKey = `${centerCx},${centerCz}`;
    if (centerKey === this.lastStreamCenterKey && this.streamedChunks.size > 0) return;
    this.lastStreamCenterKey = centerKey;

    const keepKeys = new Set<string>();
    const radiusChunks = 2; // 5x5 grid = 1100m x 1100m exact terrain + landmarks
    let changed = false;

    for (let dz = -radiusChunks; dz <= radiusChunks; dz++) {
      for (let dx = -radiusChunks; dx <= radiusChunks; dx++) {
        const cx = centerCx + dx;
        const cz = centerCz + dz;
        const key = `${cx},${cz}`;
        keepKeys.add(key);
        if (this.streamedChunks.has(key)) continue;

        const heights = new Float32Array((this.streamChunkSegs + 1) * (this.streamChunkSegs + 1));
        const mesh = this.buildTerrainChunkMesh(
          cx * scSize,
          cz * scSize,
          scSize,
          scSize,
          this.streamChunkSegs,
          this.streamChunkSegs,
          this.terrainMat,
          false,
          0,
          heights
        );
        const { propGroup, colliders } = this.buildStreamedChunkProps(cx, cz, heights);
        this.group.add(propGroup);
        this.streamedChunks.set(key, { key, cx, cz, mesh, heights, propGroup, colliders });
        changed = true;
      }
    }

    for (const [key, chunk] of this.streamedChunks.entries()) {
      if (keepKeys.has(key)) continue;
      this.group.remove(chunk.mesh);
      chunk.mesh.geometry.dispose();
      this.group.remove(chunk.propGroup);
      chunk.propGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      this.streamedChunks.delete(key);
      changed = true;
    }

    if (changed) {
      this.rebuildColliderGrid();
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
      color: 0x7e848c,
      roughness: 0.93,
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

    // 2. Carved Mossy Stone Stairway Flights rising from Spawn Cove (z=45 -> z=21)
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
      const stepGeo = new THREE.BoxGeometry(width, Math.max(0.35, stepH + 0.25), stepD + 0.18);
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const sy = THREE.MathUtils.lerp(startY, endY, t);
        const sz = THREE.MathUtils.lerp(startZ, endZ, t);
        const step = new THREE.Mesh(stepGeo, i % 3 === 0 ? mossStoneMat : pillarMat);
        step.position.set(cx, sy - 0.14, sz);
        step.castShadow = true;
        step.receiveShadow = true;
        this.group.add(step);
      }
      // Flanking carved stone curbs (with solid colliders along each side)
      const slopeLen = Math.hypot(len, endY - startY);
      const pitch = Math.atan2(endY - startY, len);
      const curbGeo = new THREE.BoxGeometry(0.68, 0.95, slopeLen);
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
        halfD: len * 0.5 + 0.4,
        rotY: 0,
        startY,
        endY,
      });
    };

    buildStoneStairFlight(0, 44, 33, 2.5, 6.7, 6.2, 12);
    buildStoneStairFlight(0, 32.5, 21, 6.85, 11.45, 6.2, 13);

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

        if (idx === 2 || idx === 5) {
          const tLight = new THREE.PointLight(0xffedd5, 1.4, 16);
          tLight.position.set(px + inward * 1.2, baseY + 4.35, pz);
          this.group.add(tLight);
        }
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

    // 7. Instanced Mossy Cliff Crag Boulders lining Cove, Colonnade Pass & Plateau Escarpment
    const cragSpecs: [number, number, number, number][] = [
      [-12, 42, 3.6, 2.8], [-16, 36, 4.4, 3.6], [-19, 26, 5.2, 4.5], [-14, 16, 4.2, 3.5],
      [12, 42, 3.8, 2.8], [16, 35, 4.6, 3.8], [19, 25, 5.0, 4.4], [14, 17, 4.0, 3.3],
      [-24, 48, 3.8, 2.4], [-31, 41, 4.5, 3.2], [24, 49, 3.9, 2.6], [30, 42, 4.4, 3.2],
      [-10, -24, 3.8, 2.6], [-22, -26, 4.6, 3.4], [12, -25, 3.5, 2.5], [26, -24, 4.2, 3.1],
      [-40, -14, 5.0, 3.8], [-54, -22, 5.4, 4.2], [44, -18, 4.6, 3.5], [58, -32, 5.2, 4.0],
      [-68, -76, 4.8, 3.6], [74, -74, 4.6, 3.5], [-92, -102, 5.5, 4.4],
    ];
    const cragGeo = new THREE.DodecahedronGeometry(1.0, 1);
    const cragInst = new THREE.InstancedMesh(cragGeo, cliffRockMat, cragSpecs.length);
    const dummy = new THREE.Object3D();
    cragSpecs.forEach(([cx, cz, sx, sy], idx) => {
      const cy = this.getGroundHeight(cx, cz);
      dummy.position.set(cx, cy + sy * 0.25, cz);
      dummy.rotation.set(idx * 0.4, idx * 1.1, idx * 0.25);
      dummy.scale.set(sx, sy, sx * 0.85);
      dummy.updateMatrix();
      cragInst.setMatrixAt(idx, dummy.matrix);
      this.staticColliders.push({
        id: `crag_${idx}`,
        x: cx,
        y: cy - sy * 0.85,
        z: cz,
        radius: Math.max(sx, sy * 0.72) * 1.12,
        height: Math.max(4.5, sy * 2.2 + 0.8),
      });
    });
    cragInst.castShadow = true;
    cragInst.receiveShadow = true;
    cragInst.computeBoundingSphere();
    this.group.add(cragInst);
  }

  private buildZephyrWindTurbines() {
    const towerMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42, metalness: 0.15 });
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.1 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.4 });

    const zep = getCoreIslandCoords('zephyr_coast', -8600, -5200);
    const coords: [number, number][] = [
      [zep.x - 45, zep.z - 62],
      [zep.x - 110, zep.z + 45],
      [zep.x + 55, zep.z + 78],
      [zep.x + 92, zep.z - 84],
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
      this.turbineRotors.push(rotor);
      this.group.add(turbine);
      this.staticColliders.push({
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
    this.group.add(lavaMesh);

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
      this.group.add(new THREE.Mesh(fGeo, lavaMat));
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
      this.group.add(spire);
      this.staticColliders.push({
        id: `obsidian_${i}`,
        x: sx,
        y: sy,
        z: sz,
        radius: 2.0,
        height: 11,
      });
    }
  }

  private buildFrostcrownWorldTree() {
    const fr = getCoreIslandCoords('frostcrown', 600, -10400);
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
    this.staticColliders.push({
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

    const moteCount = 100;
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

    this.group.add(treeGroup);
  }

  private buildNewCountryLandmarks() {
    // 1. Sunspire Dunes: Golden Sandstone Pyramid
    const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xd99b44, roughness: 0.9 });
    const des = getCoreIslandCoords('sunspire_desert', 9200, -8600);
    const pyX = des.x;
    const pyZ = des.z;
    const pyY = Math.max(2, this.getGroundHeight(pyX, pyZ));
    const pyramid = new THREE.Mesh(new THREE.ConeGeometry(28, 24, 4), sandstoneMat);
    pyramid.rotation.y = Math.PI / 4;
    pyramid.position.set(pyX, pyY + 11, pyZ);
    pyramid.castShadow = true;
    pyramid.receiveShadow = true;
    this.group.add(pyramid);
    this.staticColliders.push({
      id: 'sunspire_pyramid',
      x: pyX,
      y: pyY,
      z: pyZ,
      radius: 19,
      height: 24,
    });

    // 2. Jade Bamboo Reach: Red Torii Gate
    const toriiMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
    const jade = getCoreIslandCoords('jade_bamboo', 9600, 1200);
    const toriiX = jade.x;
    const toriiZ = jade.z - 28;
    const toriiY = Math.max(1.5, this.getGroundHeight(toriiX, toriiZ));
    const torii = new THREE.Group();
    torii.position.set(toriiX, toriiY, toriiZ);
    [-2.4, 2.4].forEach((px, idx) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 7.2, 10), toriiMat);
      post.position.set(px, 3.6, 0);
      post.castShadow = true;
      torii.add(post);
      this.staticColliders.push({
        id: `torii_post_${idx}`,
        x: toriiX + px,
        y: toriiY,
        z: toriiZ,
        radius: 0.5,
        height: 7.4,
      });
    });
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.55, 0.72), toriiMat);
    topBeam.position.y = 7.1;
    const subBeam = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.4, 0.52), toriiMat);
    subBeam.position.y = 5.6;
    torii.add(topBeam, subBeam);
    this.group.add(torii);

    // 3. Twilight Crystal Marsh: Towering Luminous Violet Crystal Spires
    const twilightCrystalMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x7e22ce,
      emissiveIntensity: 0.75,
      roughness: 0.22,
      metalness: 0.2,
    });
    const twi = getCoreIslandCoords('twilight_marsh', -10200, -400);
    const crystalGeo = new THREE.OctahedronGeometry(2.2, 0);
    for (let t = 0; t < 12; t++) {
      const ang = (t / 12) * Math.PI * 2;
      const rad = 52 + (t % 3) * 34;
      const cx = twi.x + Math.cos(ang) * rad;
      const cz = twi.z + Math.sin(ang) * rad;
      const cy = this.getGroundHeight(cx, cz);
      if (cy < 0.8) continue;
      const crystal = new THREE.Mesh(crystalGeo, twilightCrystalMat);
      crystal.scale.set(0.75, 2.9, 0.75);
      crystal.position.set(cx, cy + 2.8, cz);
      crystal.rotation.z = Math.sin(t) * 0.22;
      this.group.add(crystal);
      this.staticColliders.push({
        id: `twilight_spire_${t}`,
        x: cx,
        y: cy,
        z: cz,
        radius: 1.5,
        height: 6.5,
      });
    }
  }

  private buildCaves() {
    const zep = getCoreIslandCoords('zephyr_coast', -8600, -5200);
    const cin = getCoreIslandCoords('cinderpeak', -8400, 7400);
    const fro = getCoreIslandCoords('frostcrown', 600, -10400);
    const des = getCoreIslandCoords('sunspire_desert', 9200, -8600);
    const caveConfigs = [
      { id: 'cave_emerald', name: 'Emerald Hillside Grotto', x: 106, z: -68, entranceYaw: -Math.PI * 0.75, rockHex: 0x64748b, crystalHex: 0x22d3ee },
      { id: 'cave_zephyr', name: 'Zephyr Sea Cavern', x: zep.x + 85, z: zep.z + 65, entranceYaw: Math.PI * 0.5, rockHex: 0x475569, crystalHex: 0x38bdf8 },
      { id: 'cave_cinder', name: 'Obsidian Cave', x: cin.x - 110, z: cin.z - 95, entranceYaw: -Math.PI * 0.25, rockHex: 0x27272a, crystalHex: 0xf97316 },
      { id: 'cave_frost', name: 'Astral Ice Cavern', x: fro.x - 95, z: fro.z + 90, entranceYaw: Math.PI * 0.15, rockHex: 0x60a5fa, crystalHex: 0x67e8f9 },
      { id: 'cave_desert', name: 'Sunspire Canyon Cavern', x: des.x - 120, z: des.z + 105, entranceYaw: Math.PI * 0.65, rockHex: 0xb45309, crystalHex: 0xfbbf24 },
    ];

    const crystalGeo = new THREE.OctahedronGeometry(0.58, 0);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.94 });

    caveConfigs.forEach((cfg, cIdx) => {
      const gy = Math.max(1.8, this.getGroundHeight(cfg.x, cfg.z));
      const cave = new THREE.Group();
      cave.position.set(cfg.x, gy, cfg.z);

      const rockMat = new THREE.MeshStandardMaterial({ color: cfg.rockHex, roughness: 0.92 });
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

        this.staticColliders.push({
          id: `${cfg.id}_wall_${i}`,
          x: cfg.x + bx,
          y: gy,
          z: cfg.z + bz,
          radius: 2.1,
          height: 6.2,
        });
      }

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

      const caveLight = new THREE.PointLight(cfg.crystalHex, 2.0, 16);
      caveLight.position.set(0, 3.6, 0);
      cave.add(caveLight);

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
            new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 })
          );
          rock.position.y = 0.65;
          nodeGroup.add(rock);
        }
        const nodeId = `cave_node_${cIdx}_${nIdx}`;
        this.group.add(nodeGroup);
        this.harvestNodes.push({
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
        this.staticColliders.push(hCol);
        this.harvestColliderMap.set(nodeId, hCol);
      });

      this.caveRoofVolumes.push({
        id: cfg.id,
        name: cfg.name,
        x: cfg.x,
        y: gy,
        z: cfg.z,
        radius: 9.2,
        ceilingY: gy + 4.4,
      });

      this.group.add(cave);
    });
  }

  private buildBossCaves() {
    const caveStoneMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.5,
      color: 0x3b3f4a,
      roughness: 0.94,
    });
    const darkAbyssMat = new THREE.MeshBasicMaterial({ color: 0x05050a });
    const hallFloorMat = new THREE.MeshStandardMaterial({
      map: getStoneRuinTexture(),
      color: 0x262933,
      roughness: 0.92,
      metalness: 0.08,
    });
    const hallWallMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      color: 0x1f222b,
      roughness: 0.95,
    });

    BOSS_CAVES.forEach((cfg) => {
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

      const entGlow = new THREE.PointLight(0xa855f7, 2.4, 14);
      entGlow.position.set(0, 3.0, 1.8);
      entGroup.add(entGlow);

      [-3.8, 3.8].forEach((ox, idx) => {
        this.staticColliders.push({
          id: `bosscave_${cfg.id}_side_${idx}`,
          x: cfg.overworldX + ox,
          y: gy - 1.4,
          z: cfg.overworldZ - 0.8,
          radius: 1.95,
          height: 8.2,
        });
      });
      this.staticColliders.push({
        id: `bosscave_${cfg.id}_mound`,
        x: cfg.overworldX,
        y: gy - 1.6,
        z: cfg.overworldZ - 2.6,
        radius: 5.1,
        height: 9.0,
      });
      this.group.add(entGroup);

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

        this.staticColliders.push({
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
        this.staticColliders.push({
          id: `arena_${cfg.id}_pillar_${k}`,
          x: cfg.arenaX + px,
          y: cfg.arenaY,
          z: cfg.arenaZ + pz,
          radius: 1.45,
          height: 14,
        });
      }

      // South Exit Rune Portal back to Overworld
      const exitX = cfg.arenaX;
      const exitZ = cfg.arenaZ + 29;
      const exitRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.4, 0.16, 10, 28),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
      );
      exitRing.position.set(0, 2.6, 29);
      arenaGroup.add(exitRing);

      const exitLight = new THREE.PointLight(0x38bdf8, 2.8, 15);
      exitLight.position.set(0, 2.8, 28);
      arenaGroup.add(exitLight);

      // Subtle Boss Altar Ember Glow so boss silhouette is barely visible across the pitch-dark hall
      const altarLight = new THREE.PointLight(0xc084fc, 2.2, 16);
      altarLight.position.set(0, 3.2, -10);
      arenaGroup.add(altarLight);

      this.group.add(arenaGroup);
      this.bossCavePortals.push({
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

  private buildShrines() {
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
    const beamGeo = new THREE.CylinderGeometry(0.55, 1.05, 55, 12, 1, true);
    const ringGeo = new THREE.TorusGeometry(1.75, 0.08, 6, 22);

    SHRINE_CONFIGS.forEach((cfg) => {
      const gy = Math.max(0.8, this.getGroundHeight(cfg.x, cfg.z));
      const shrineGroup = new THREE.Group();
      shrineGroup.position.set(cfg.x, gy, cfg.z);

      const ped = new THREE.Mesh(pedGeo, stoneMat);
      ped.castShadow = true;
      ped.receiveShadow = true;
      shrineGroup.add(ped);

      const crystalMesh = new THREE.Mesh(crystalGeo, this.shrineCrystalLockedMat);
      crystalMesh.scale.set(0.75, 1.55, 0.75);
      crystalMesh.position.y = 4.35;
      shrineGroup.add(crystalMesh);

      [-1, 1].forEach((side) => {
        const wing = new THREE.Mesh(wingGeo, stoneMat);
        wing.position.set(side * 0.35, 3.7, 0);
        wing.scale.x = side;
        shrineGroup.add(wing);
      });

      const beamMesh = new THREE.Mesh(beamGeo, this.shrineBeamLockedMat);
      beamMesh.position.y = 28;
      shrineGroup.add(beamMesh);

      const ringMesh = new THREE.Mesh(ringGeo, this.shrineRingLockedMat);
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.position.y = 1.2;
      shrineGroup.add(ringMesh);

      this.group.add(shrineGroup);
      this.staticColliders.push({
        id: `shrine_col_${cfg.id}`,
        x: cfg.x,
        y: gy - 1.0,
        z: cfg.z,
        radius: 2.3,
        height: 6.2,
      });
      this.shrines.push({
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

  private buildStrangerJails() {
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.7 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
    const bannerMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 });
    const lockedBeaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const slabGeo = new THREE.BoxGeometry(3.8, 0.32, 3.8);
    const roofGeo = new THREE.BoxGeometry(3.8, 0.24, 3.8);
    const cornerGeo = new THREE.BoxGeometry(0.24, 3.6, 0.24);
    const barGeo = new THREE.CylinderGeometry(0.06, 0.06, 3.4, 6);

    for (const camp of STRANGER_CAMPS) {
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

      // Syndicate watch banner next to jail
      const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 5.2, 6), postMat);
      flagPole.position.set(-2.9, 2.6, -1.6);
      const flagCloth = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.08), bannerMat);
      flagCloth.position.set(-2.2, 4.6, -1.6);
      group.add(flagPole, flagCloth);

      const beaconMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), lockedBeaconMat.clone());
      beaconMesh.position.set(0, 4.75, 0);
      group.add(beaconMesh);

      // Captive super-powered Pokemon waiting inside the locked steel cage
      const captiveRig = createPalVisualRig(camp.rewardSpeciesId, false, 2);
      captiveRig.root.scale.setScalar(1.05);
      captiveRig.root.position.set(0, 0.34, 0);
      group.add(captiveRig.root);

      this.group.add(group);
      this.staticColliders.push({
        id: `jail_col_${camp.id}`,
        x: camp.x,
        y: gy,
        z: camp.z,
        radius: 2.25,
        height: 4.0,
      });

      this.strangerJails.push({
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

  private buildWorldChests() {
    const zep = getCoreIslandCoords('zephyr_coast', -8600, -5200);
    const des = getCoreIslandCoords('sunspire_desert', 9200, -8600);
    const jade = getCoreIslandCoords('jade_bamboo', 9600, 1200);
    const twi = getCoreIslandCoords('twilight_marsh', -10200, -400);
    const cin = getCoreIslandCoords('cinderpeak', -8400, 7400);
    const fro = getCoreIslandCoords('frostcrown', 600, -10400);
    const chestCoords: { id: string; x: number; z: number }[] = [
      { id: 'chest_ruins', x: 8, z: -12 },
      { id: 'chest_pond', x: -56, z: 42 },
      { id: 'chest_cove', x: -128, z: 22 },
      { id: 'chest_zephyr_ridge', x: zep.x - 45, z: zep.z + 35 },
      { id: 'chest_sunspire_pyramid', x: des.x - 55, z: des.z + 45 },
      { id: 'chest_sunspire_west', x: DESERT_OASIS_X - 35, z: DESERT_OASIS_Z + 25 },
      { id: 'chest_jade_gate', x: jade.x - 32, z: jade.z - 28 },
      { id: 'chest_jade_east', x: jade.x + 85, z: jade.z + 55 },
      { id: 'chest_twilight_lake', x: twi.x - 45, z: twi.z + 40 },
      { id: 'chest_cinder_pass', x: cin.x + 65, z: cin.z + 55 },
      { id: 'chest_frost_tree', x: fro.x + 48, z: fro.z - 360 },
      { id: 'chest_east_camp', x: 75, z: 28 },
    ];

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.55,
    });

    for (const c of chestCoords) {
      const gy = Math.max(0.8, this.getGroundHeight(c.x, c.z));
      const g = new THREE.Group();
      g.position.set(c.x, gy, c.z);

      const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.55, 0.8), bodyMat);
      base.position.y = 0.28;
      base.castShadow = true;
      g.add(base);

      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 0.82), trimMat);
      lid.position.set(0, 0.68, 0);
      lid.castShadow = true;
      g.add(lid);

      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.8 })
      );
      beacon.position.y = 1.45;
      g.add(beacon);

      this.group.add(g);
      this.worldChests.push({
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

  private buildWildEggs() {
    const zep = getCoreIslandCoords('zephyr_coast', -8600, -5200);
    const des = getCoreIslandCoords('sunspire_desert', 9200, -8600);
    const jade = getCoreIslandCoords('jade_bamboo', 9600, 1200);
    const twi = getCoreIslandCoords('twilight_marsh', -10200, -400);
    const cin = getCoreIslandCoords('cinderpeak', -8400, 7400);
    const fro = getCoreIslandCoords('frostcrown', 600, -10400);
    const eggSpawns: { id: string; kind: EggKind; x: number; z: number }[] = [
      { id: 'egg_starter_common', kind: 'common', x: 18, z: 26 },
      { id: 'egg_meadow_common_w', kind: 'common', x: -28, z: 12 },
      { id: 'egg_meadow_ridge', kind: 'wind', x: -24, z: 32 },
      { id: 'egg_ruins_east', kind: 'rocky', x: 34, z: -14 },
      { id: 'egg_zephyr_cliff', kind: 'wind', x: zep.x + 35, z: zep.z - 55 },
      { id: 'egg_sunspire_dune', kind: 'rocky', x: des.x + 65, z: des.z - 45 },
      { id: 'egg_sunspire_oasis', kind: 'flame', x: DESERT_OASIS_X + 28, z: DESERT_OASIS_Z - 18 },
      { id: 'egg_jade_grove', kind: 'common', x: jade.x + 48, z: jade.z + 32 },
      { id: 'egg_twilight_spire', kind: 'wind', x: twi.x + 42, z: twi.z + 38 },
      { id: 'egg_cinder_base', kind: 'flame', x: cin.x + 55, z: cin.z + 75 },
      { id: 'egg_frost_valley', kind: 'rocky', x: fro.x - 65, z: fro.z + 45 },
      { id: 'egg_giant_tree_sky', kind: 'wind', x: fro.x - 45, z: fro.z - 395 },
      { id: 'egg_giant_tree_flame', kind: 'flame', x: fro.x + 38, z: fro.z - 395 },
    ];

    const nestMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.92 });
    const eggGeo = new THREE.SphereGeometry(0.42, 14, 12);
    eggGeo.scale(0.84, 1.24, 0.84);

    for (const s of eggSpawns) {
      const gy = Math.max(0.8, this.getGroundHeight(s.x, s.z));
      const spec = EGG_SPECS[s.kind];
      const g = new THREE.Group();
      g.position.set(s.x, gy, s.z);

      const nest = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.16, 8, 16), nestMat);
      nest.rotation.x = Math.PI / 2;
      nest.position.y = 0.12;
      g.add(nest);

      const eggMat = new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 0.35,
        roughness: 0.3,
      });
      const eggMesh = new THREE.Mesh(eggGeo, eggMat);
      eggMesh.position.y = 0.56;
      eggMesh.castShadow = true;
      g.add(eggMesh);

      this.group.add(g);
      this.worldEggs.push({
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

  private buildFoliageAndRocks() {
    // NO unbreakable decorative trees/rocks: ALL trees and rocks live in buildHarvestNodes()!
    // Keep rich wind-animated meadow grass tufts, wildflowers, and pond lily pads.
    const grassPositions: THREE.Matrix4[] = [];
    const grassColors: THREE.Color[] = [];
    const flowerPositions: THREE.Matrix4[] = [];
    const flowerColors: THREE.Color[] = [];

    const dummy = new THREE.Object3D();
    const tmpCol = new THREE.Color();

    for (const isl of ISLANDS) {
      if (isl.biomeKind === 'cinder' || isl.biomeKind === 'desert') continue;
      const isCore = isl.row === 0;
      const grassCount = isl.id === 'emerald_ruins' ? 2800 : isCore ? 340 : 75;
      const flowerPalette = [0xfef08a, 0xfda4af, 0xffffff, 0xf472b6, 0x93c5fd];

      for (let g = 0; g < grassCount; g++) {
        const ang = hash2D(g * 1.91, isl.centerX + 5) * Math.PI * 2;
        const rad = (0.04 + Math.sqrt(hash2D(isl.centerZ + 9, g * 3.17)) * 0.92) * isl.radius;
        const x = isl.centerX + Math.cos(ang) * rad;
        const z = isl.centerZ + Math.sin(ang) * rad;
        if (
          isl.id === 'emerald_ruins' &&
          (Math.hypot(x - 14, z - 12) < 6.5 ||
            (Math.abs(x) < 4.2 && z > 19 && z < 46) ||
            Math.hypot(x + 38, z - 46) < 15)
        ) {
          continue;
        }
        if (this.caveRoofVolumes.some((cv) => Math.hypot(x - cv.x, z - cv.z) < cv.radius + 2.0)) continue;
        const y = this.getGroundHeight(x, z);
        if (y < 1.65 || y > 28) continue;
        const hx = this.getGroundHeight(x + 1.5, z);
        const hz = this.getGroundHeight(x, z + 1.5);
        if (Math.hypot(hx - y, hz - y) > 1.2) continue;

        const s = 0.82 + hash2D(x * 0.7, z * 0.7) * 0.92;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, ang, 0);
        dummy.scale.set(s, s * (0.95 + hash2D(z, x) * 0.65), s);
        dummy.updateMatrix();
        grassPositions.push(dummy.matrix.clone());
        if (isl.biomeKind === 'frost') {
          tmpCol.setHex(0x7aa89b).lerp(new THREE.Color(0xb2d8ec), hash2D(x + 7, z));
        } else if (isl.biomeKind === 'twilight') {
          tmpCol.setHex(0x7c4ea8).lerp(new THREE.Color(0x4c4d8a), hash2D(x + 5, z));
        } else {
          tmpCol.setHex(0x6b9132).lerp(new THREE.Color(0x275425), hash2D(x + 3, z));
        }
        grassColors.push(tmpCol.clone());

        if (g % 9 === 0 && isl.biomeKind !== 'frost') {
          dummy.position.set(x + 0.15, y + 0.34, z - 0.1);
          dummy.scale.setScalar(0.18 + (g % 3) * 0.045);
          dummy.updateMatrix();
          flowerPositions.push(dummy.matrix.clone());
          flowerColors.push(new THREE.Color(flowerPalette[g % flowerPalette.length]));
        }
      }
    }

    if (grassPositions.length > 0) {
      const p1 = new THREE.PlaneGeometry(1.32, 1.44, 1, 2);
      p1.translate(0, 0.72, 0);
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
            float swayMask = clamp(position.y / 1.44, 0.0, 1.0);
            vGrassTip = swayMask;
            float rollingWave = sin(uGrassTime * 1.45 + instX * 0.09 + instZ * 0.07) * 0.19;
            float microFlutter = sin(uGrassTime * 3.1 + instX * 0.34 - instZ * 0.28) * 0.12;
            float gust = rollingWave + microFlutter;
            transformed.x += gust * swayMask * swayMask;
            transformed.z += cos(uGrassTime * 1.85 + instZ * 0.21) * 0.13 * swayMask * swayMask;
            `
          );
        shader.fragmentShader =
          'varying float vGrassTip;\n' +
          shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>
            diffuseColor.rgb *= mix(0.68, 1.18, vGrassTip);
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
      this.group.add(grassInst);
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
      this.group.add(flInst);
    }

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

  private buildHarvestNodes() {
    // Shared Geometries & Materials with bump relief & multi-part organic silhouettes
    const barkMat = new THREE.MeshStandardMaterial({
      map: getBarkTexture(),
      bumpMap: getBarkBumpTexture(),
      bumpScale: 0.28,
      roughness: 0.94,
    });
    const oakLeafMatMain = new THREE.MeshStandardMaterial({ color: 0x31622c, roughness: 0.88 });
    const oakLeafMatSun = new THREE.MeshStandardMaterial({ color: 0x457534, roughness: 0.85 });
    const oakLeafMatDeep = new THREE.MeshStandardMaterial({ color: 0x244c22, roughness: 0.91 });
    const pineLeafMat = new THREE.MeshStandardMaterial({ color: 0x1e4729, roughness: 0.9 });
    const frostLeafMat = new THREE.MeshStandardMaterial({ color: 0xb2d4e5, roughness: 0.82 });
    const appleLeafMat = new THREE.MeshStandardMaterial({ color: 0x2e662b, roughness: 0.86 });
    const appleFruitMat = new THREE.MeshStandardMaterial({ color: 0xd93830, roughness: 0.4 });
    const stoneMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.36,
      roughness: 0.91,
      metalness: 0.04,
    });
    const oreRockMat = new THREE.MeshStandardMaterial({
      map: getRockAlbedoTexture(),
      bumpMap: getRockBumpTexture(),
      bumpScale: 0.42,
      color: 0x9aa2ab,
      roughness: 0.78,
      metalness: 0.22,
    });
    const aetherMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.35,
    });
    const berryBushMat = new THREE.MeshStandardMaterial({ color: 0x245926, roughness: 0.88 });
    const berryDotMat = new THREE.MeshStandardMaterial({ color: 0xd63447, roughness: 0.42 });
    const mushroomStemMat = new THREE.MeshStandardMaterial({ color: 0xf4ead2, roughness: 0.82 });
    const mushroomCapMat = new THREE.MeshStandardMaterial({ color: 0xc96528, roughness: 0.65 });

    const fallGoldMat = new THREE.MeshStandardMaterial({ color: 0xc9932c, roughness: 0.87 });
    const fallAmberMat = new THREE.MeshStandardMaterial({ color: 0xb07519, roughness: 0.89 });
    const pineDeepMat = new THREE.MeshStandardMaterial({ color: 0x183d22, roughness: 0.9 });
    const pineMidMat = new THREE.MeshStandardMaterial({ color: 0x22522d, roughness: 0.88 });
    const pineTier0Geo = new THREE.ConeGeometry(2.85, 2.75, 8);
    const rootFlareGeo = new THREE.CylinderGeometry(0.45, 0.78, 0.85, 7);
    const trunkGeo = new THREE.CylinderGeometry(0.26, 0.52, 5.4, 8);
    const oakCrownMainGeo = new THREE.IcosahedronGeometry(1.85, 1);
    const oakCrownSideGeo = new THREE.IcosahedronGeometry(1.42, 1);
    const pineTier1Geo = new THREE.ConeGeometry(2.35, 2.75, 8);
    const pineTier2Geo = new THREE.ConeGeometry(1.75, 2.45, 8);
    const pineTier3Geo = new THREE.ConeGeometry(1.15, 1.95, 7);
    const logGeo = new THREE.CylinderGeometry(0.36, 0.42, 2.5, 8);
    const appleGeo = new THREE.SphereGeometry(0.2, 8, 6);
    const rockGeo = new THREE.DodecahedronGeometry(1.16, 1);
    const rockSubGeo = new THREE.DodecahedronGeometry(0.68, 0);
    const shardGeo = new THREE.OctahedronGeometry(0.65, 0);
    const bushGeo = new THREE.DodecahedronGeometry(0.84, 1);
    const berryDotGeo = new THREE.SphereGeometry(0.13, 7, 6);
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
      if (SHRINE_CONFIGS.some((s) => Math.hypot(x - s.x, z - s.z) < 6.5)) return;
      if (STRANGER_CAMPS.some((c) => Math.hypot(x - c.x, z - c.z) < 8.5)) return;
      if (this.caveRoofVolumes.some((cv) => Math.hypot(x - cv.x, z - cv.z) < cv.radius + 2.5)) return;
      if (Math.abs(x) < 9.5 && z > 15 && z < 49) return;
      if (Math.hypot(x + 34, z + 98) < 12 || Math.hypot(x - 46, z + 107) < 12) return;

      const g = new THREE.Group();
      g.position.set(x, y, z);
      const visual = new THREE.Group();
      const yawSeed = hash2D(x * 1.3, z * 1.7) * Math.PI * 2;
      const isTree = kind === 'wood' || kind === 'apples';
      const scaleVar = isTree
        ? 1.12 + hash2D(z * 0.8, x * 1.1) * 0.62
        : 0.92 + hash2D(z * 0.8, x * 1.1) * 0.3;
      visual.rotation.y = yawSeed;
      visual.scale.setScalar(scaleVar);
      g.add(visual);

      const addPart = (geo: THREE.BufferGeometry, mat: THREE.Material, cast = true) => {
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = cast;
        m.receiveShadow = true;
        visual.add(m);
        return m;
      };

      let name = 'Jungle Conifer';
      let maxHp = 100;
      if (kind === 'wood') {
        if (idxSeed % 7 === 0) {
          name = 'Fallen Timber Log';
          const log = addPart(logGeo, barkMat);
          log.rotation.z = Math.PI / 2;
          log.position.y = 0.38;
        } else if (biomeKind === 'frost' || idxSeed % 4 !== 0) {
          const isFall = biomeKind !== 'frost' && idxSeed % 3 === 1;
          name = biomeKind === 'frost' ? 'Frost Pine Tree' : isFall ? 'Autumn Gold Pine' : 'Emerald Jungle Pine';
          const matA = biomeKind === 'frost' ? frostLeafMat : isFall ? fallAmberMat : pineDeepMat;
          const matB = biomeKind === 'frost' ? frostLeafMat : isFall ? fallGoldMat : pineMidMat;
          const flare = addPart(rootFlareGeo, barkMat);
          flare.position.y = 0.34;
          const trunk = addPart(trunkGeo, barkMat);
          trunk.position.y = 2.65;
          const t0 = addPart(pineTier0Geo, matA);
          t0.position.y = 3.25;
          const t1 = addPart(pineTier1Geo, matB);
          t1.position.y = 4.45;
          t1.rotation.y = 0.38;
          const t2 = addPart(pineTier2Geo, matA);
          t2.position.y = 5.7;
          t2.rotation.y = 0.78;
          const t3 = addPart(pineTier3Geo, matB);
          t3.position.y = 6.9;
        } else {
          name = 'Jungle Broadleaf';
          const isFallOak = idxSeed % 2 === 0;
          const flare = addPart(rootFlareGeo, barkMat);
          flare.position.y = 0.38;
          const trunk = addPart(trunkGeo, barkMat);
          trunk.position.y = 2.55;
          trunk.rotation.z = (hash2D(x, z) - 0.5) * 0.08;
          const cMain = addPart(oakCrownMainGeo, isFallOak ? fallGoldMat : oakLeafMatMain);
          cMain.position.set(0, 5.35, 0);
          cMain.scale.set(1.24, 0.88, 1.18);
          const cSide1 = addPart(oakCrownSideGeo, isFallOak ? fallAmberMat : oakLeafMatSun);
          cSide1.position.set(1.2, 4.85, 0.65);
          cSide1.scale.set(1.08, 0.82, 1.05);
          const cSide2 = addPart(oakCrownSideGeo, isFallOak ? fallGoldMat : oakLeafMatDeep);
          cSide2.position.set(-1.1, 4.95, -0.75);
          cSide2.scale.set(1.04, 0.84, 1.1);
        }
      } else if (kind === 'apples') {
        name = 'Apple Tree';
        const flare = addPart(rootFlareGeo, barkMat);
        flare.position.y = 0.34;
        const trunk = addPart(trunkGeo, barkMat);
        trunk.position.y = 1.8;
        const cMain = addPart(oakCrownMainGeo, appleLeafMat);
        cMain.position.set(0, 4.15, 0);
        cMain.scale.set(1.15, 0.85, 1.1);
        const cSide = addPart(oakCrownSideGeo, oakLeafMatSun);
        cSide.position.set(0.85, 3.85, -0.5);
        for (let a = 0; a < 4; a++) {
          const ang = (a / 4) * Math.PI * 2 + 0.4;
          const ap = addPart(appleGeo, appleFruitMat, false);
          ap.position.set(Math.cos(ang) * 1.42, 3.55 + (a % 2) * 0.4, Math.sin(ang) * 1.42);
        }
      } else if (kind === 'stone') {
        const isOre = idxSeed % 2 !== 0;
        name = isOre ? 'Ore Rock' : 'Stone Boulder';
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
        for (let b = 0; b < 5; b++) {
          const ba = (b / 5) * Math.PI * 2;
          const berry = addPart(berryDotGeo, berryDotMat, false);
          berry.position.set(Math.cos(ba) * 0.74, 0.68, Math.sin(ba) * 0.74);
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

      const nodeId = `node_${nodeIdx++}`;
      this.group.add(g);
      this.harvestNodes.push({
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
        mesh: g,
      });
      const baseColliderY = y - 1.1;
      const hCol: CylinderCollider = {
        id: `col_${nodeId}`,
        x,
        y: baseColliderY,
        z,
        radius:
          kind === 'berries' || kind === 'mushrooms'
            ? 0.72 * scaleVar
            : kind === 'wood' || kind === 'apples'
            ? 0.68 * scaleVar
            : 1.68 * scaleVar,
        height: (isTree ? 7.2 * scaleVar : 3.6 * scaleVar) + 1.4,
      };
      this.staticColliders.push(hCol);
      this.harvestColliderMap.set(nodeId, hCol);
    };

    // Dense Waking River Glade + Starter cliff-top trees, boulders & forage
    const starterNodes: { kind: HarvestNode['kind']; x: number; z: number }[] = [
      { kind: 'wood', x: -16, z: 24 },
      { kind: 'wood', x: -24, z: 4 },
      { kind: 'wood', x: 24, z: 22 },
      { kind: 'wood', x: -26, z: 34 },
      { kind: 'wood', x: 26, z: 40 },
      { kind: 'wood', x: -12, z: 58 },
      { kind: 'wood', x: -24, z: 58 },
      { kind: 'wood', x: -8, z: 40 },
      { kind: 'wood', x: -34, z: 62 },
      { kind: 'wood', x: -29, z: 42 },
      { kind: 'wood', x: -48, z: 64 },
      { kind: 'wood', x: 14, z: 54 },
      { kind: 'apples', x: 22, z: 4 },
      { kind: 'apples', x: -28, z: -4 },
      { kind: 'stone', x: -21, z: 52 },
      { kind: 'stone', x: 16, z: 46 },
      { kind: 'stone', x: -20, z: 16 },
      { kind: 'berries', x: -12, z: 12 },
      { kind: 'berries', x: 14, z: 22 },
      { kind: 'berries', x: -20, z: 38 },
      { kind: 'mushrooms', x: 18, z: -6 },
      { kind: 'mushrooms', x: -15, z: -4 },
      { kind: 'mushrooms', x: -30, z: 28 },
    ];
    starterNodes.forEach((sn, idx) => spawnNode(sn.kind, sn.x, sn.z, idx + 1, 'emerald'));

    // Lush Emerald Valley Forest Groves below the Plateau Overlook (visible in Screenshot 5!)
    for (let f = 0; f < 56; f++) {
      const fx = -135 + hash2D(f * 3.7, 19) * 270;
      const fz = -56 - hash2D(31, f * 5.3) * 145;
      if (Math.hypot(fx + 34, fz + 98) < 14 || Math.hypot(fx - 46, fz + 107) < 14) continue;
      if (getTrailMask(fx, fz) > 0.14) continue;
      if (this.getGroundHeight(fx, fz) < 1.35) continue;
      spawnNode(f % 6 === 0 ? 'apples' : 'wood', fx, fz, f * 2, 'emerald');
    }

    // Breakable trees, stones, crystals, and abundant multi-sided foods across all continents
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

    starterNodes
      .filter((sn) => sn.kind === 'wood' || sn.kind === 'apples')
      .forEach((sn) => addPlacedTree(sn.x, sn.z));

    for (const isl of ISLANDS) {
      const isCore = isl.row === 0;
      const count = isl.id === 'emerald_ruins' ? 56 : isCore ? 42 : 18;
      for (let i = 0; i < count; i++) {
        const kind = kindsCycle[i % kindsCycle.length];
        const ang = (i / count) * Math.PI * 2 + hash2D(isl.centerX, i) * 0.65;
        const rad = 22 + ((i * 7) % 10) * (isl.radius * 0.085) + hash2D(i, isl.centerZ) * 14;
        const x = isl.centerX + Math.cos(ang) * rad;
        const z = isl.centerZ + Math.sin(ang) * rad;
        if (isl.id === 'emerald_ruins' && Math.hypot(x, z - 12) < 22) continue;
        if (Math.hypot(x - FROST_LAKE_X, z - FROST_LAKE_Z) < 60) continue;
        if (Math.hypot(x - VOLCANO_X, z - VOLCANO_Z) < 75) continue;
        if (getTrailMask(x, z) > 0.14) continue;
        if (this.getGroundHeight(x, z) < 1.45) continue;

        if (kind === 'wood' || kind === 'apples') {
          if (isNearExistingTree(x, z, 15.0)) continue;
          addPlacedTree(x, z);
        }

        spawnNode(kind, x, z, i, isl.biomeKind);
      }
    }
  }

  public triggerHarvestNodeShake(nodeId: string) {
    const node = this.harvestNodes.find((n) => n.id === nodeId);
    if (node) {
      node.shakeTimer = 0.24;
    }
  }

  public setHarvestNodeActive(nodeId: string, active: boolean) {
    const node = this.harvestNodes.find((n) => n.id === nodeId);
    const col = this.harvestColliderMap.get(nodeId);
    if (col && node) {
      col.y = active ? node.y - 1.1 : -999;
    }
  }

  public resetHarvestNodes() {
    for (const node of this.harvestNodes) {
      node.hp = node.maxHp;
      node.cooldown = 0;
      node.shakeTimer = 0;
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
    this.worldPickups.length = 0;

    const collectedSet = new Set(collectedIds);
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
      z: number
    ) => {
      const gy = Math.max(0.85, this.getGroundHeight(x, z));
      const g = new THREE.Group();
      g.position.set(x, gy, z);
      g.rotation.y = seedRand(id.length + Math.round(x + z)) * Math.PI * 2;
      let beacon: THREE.Mesh | undefined;

      if (kind === 'map') {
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
      this.pickupGroup.add(g);
      this.worldPickups.push({ id, kind, label, x, y: gy, z, collected: isCollected, mesh: g, beacon });
    };

    // Rolled Map dropped ~5.5m away from waking river spot
    placePickup(
      'pickup_world_map',
      'map',
      'Rolled Jungle Map',
      -10.5 + (seedRand(1) - 0.5) * 2.5,
      44.5 + (seedRand(2) - 0.5) * 2.5
    );

    // Dry Sticks around the glade
    const stickOffsets: [number, number][] = [
      [-14, 52], [-19, 43], [-9, 49], [-21, 56], [-13, 39],
      [-23, 46], [-7, 53], [-16, 61], [-26, 51], [-11, 35],
    ];
    stickOffsets.forEach(([bx, bz], i) => {
      placePickup(
        `pickup_stick_${i}`,
        'stick',
        'Dry Sticks',
        bx + (seedRand(10 + i) - 0.5) * 2.4,
        bz + (seedRand(30 + i) - 0.5) * 2.4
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

    // 3 Lost Friend Backpacks (Food + First-Aid Kits to heal the injured leg)
    const bagOffsets: [number, number, string][] = [
      [-22, 37, "Friend's Dropped Pack (Food + First-Aid)"],
      [-6, 56, "Lost Medic Pouch (Food + First-Aid)"],
      [-14, 29, "Camp Supply Satchel (Food + First-Aid)"],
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
  }

  public setPickupCollected(id: string, collected: boolean) {
    const p = this.worldPickups.find((x) => x.id === id);
    if (!p) return;
    p.collected = collected;
    p.mesh.visible = !collected;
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
      if (!wp.collected && wp.beacon) {
        wp.beacon.rotation.y = elapsed * 2.0;
        wp.beacon.position.y = (wp.kind === 'map' ? 0.85 : 0.92) + Math.sin(elapsed * 2.8 + i) * 0.1;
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

    // Distance-cull & animate the 17 Fast-Travel Statues cleanly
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

    // Animate Stranger Jails & Captive Super-Powered Pokemon
    for (const jail of this.strangerJails) {
      const dx = jail.x - px;
      const dz = jail.z - pz;
      const dSq = dx * dx + dz * dz;
      jail.group.visible = !playerPos || dSq < 360 * 360;
      if (jail.group.visible) {
        jail.beaconMesh.rotation.y = elapsed * 1.8;
        jail.beaconMesh.position.y = 4.75 + Math.sin(elapsed * 2.4) * 0.18;
        if (!jail.opened && dSq < 120 * 120) {
          animatePalRig(jail.captiveRig, 0, false, false, elapsed, {});
        }
      }
    }

    for (const c of this.worldChests) {
      if (!c.opened) {
        const dx = c.x - px;
        const dz = c.z - pz;
        const vis = !playerPos || dx * dx + dz * dz < 160 * 160;
        c.beaconMesh.visible = vis;
        if (vis) {
          c.beaconMesh.rotation.y = elapsed * 1.8;
          c.beaconMesh.position.y = 1.45 + Math.sin(elapsed * 2.5) * 0.14;
        }
      }
    }

    for (const eg of this.worldEggs) {
      if (!eg.collected) {
        const dx = eg.x - px;
        const dz = eg.z - pz;
        const vis = !playerPos || dx * dx + dz * dz < 160 * 160;
        eg.group.visible = vis;
        if (vis) {
          eg.eggMesh.rotation.y = elapsed * 1.1;
          eg.eggMesh.position.y = 0.56 + Math.sin(elapsed * 2.8) * 0.08;
        }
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

    // Stagger distant harvest-node culling across 4 frames; always tick active cooldowns & hit shakes
    for (let i = 0; i < this.harvestNodes.length; i++) {
      const node = this.harvestNodes[i];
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
