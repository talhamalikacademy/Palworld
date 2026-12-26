import * as THREE from 'three';
import {
  BASE_TERRITORY_RADIUS,
  BOSS_CAVES,
  BUILD_PIECES,
  BuildPieceId,
  EGG_SPECS,
  IncubatorState,
  Inventory,
  PlacedStructure,
  SHRINE_CONFIGS,
  getCoreIslandCoords,
} from '../types/aether';
import { Archipelago } from './Archipelago';
import { FROST_LAKE_X, FROST_LAKE_Z } from './worldTerrain';
import { getStoneRuinTexture, getWoodPlankTexture } from './Textures';
import { BoxCollider } from './PhysicsWorld';

const GRID = 4.5;
const HALF_GRID = GRID * 0.5;
const WALL_H = 4.0;
const WALL_THICK = 0.48;

interface SealedYardBarrier {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  cosR: number;
  sinR: number;
  boundR: number;
}

interface SealedYardGrid {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
  cellSize: number;
  cols: number;
  rows: number;
  /** 0 = unvisited, 1 = barrier, 2 = outside, 3 = sealed interior */
  cells: Uint8Array;
  outsideEdgeX: number[];
  outsideEdgeZ: number[];
}

export class BaseBuilder {
  public readonly group = new THREE.Group();
  public structures: PlacedStructure[] = [];
  private meshes = new Map<string, THREE.Object3D>();
  private cachedBoxColliders: BoxCollider[] = [];
  private cachedCamBoxes: BoxCollider[] = [];
  private sealedGrids: SealedYardGrid[] = [];
  public hasSealedYard = false;
  private collidersDirty = true;
  private shellBedStates = new Map<string, { target: number; current: number; lastPing: number }>();
  private lastElapsed = 0;
  private previewMesh: THREE.Group | null = null;
  private previewPiece: BuildPieceId | null = null;
  private previewMat: THREE.MeshBasicMaterial;
  private previewWireMat: THREE.LineBasicMaterial;
  private hologramMat: THREE.MeshBasicMaterial;
  private hologramWireMat: THREE.LineBasicMaterial;
  private previewSnapRing: THREE.Mesh | null = null;
  private territoryRing: THREE.Mesh;
  private craftHoloGroup = new THREE.Group();
  private craftHoloCore!: THREE.Mesh;
  private craftHoloRing!: THREE.Mesh;
  private territoryUniforms = {
    uColor: { value: new THREE.Color(0x22d3ee) },
    uTime: { value: 0 },
  };

  public previewPos = new THREE.Vector3();
  public previewRotY = 0;
  public previewValid = false;
  public previewInvalidReason: string | null = null;

  // Crosshair raycast targeting for Demolition Mode & Blueprint hammering (works up to 3+ stories!)
  private raycaster = new THREE.Raycaster();
  private centerNdc = new THREE.Vector2(0, 0);
  private demolishHighlightGroup = new THREE.Group();
  private demolishHighlightMat: THREE.MeshBasicMaterial;
  private demolishHighlightWireMat: THREE.LineBasicMaterial;
  private demolishTargetBox = new THREE.Box3();
  private demolishTargetSize = new THREE.Vector3();
  private demolishTargetCenter = new THREE.Vector3();
  public demolishTargetId: string | null = null;

  constructor(scene: THREE.Scene) {
    this.previewMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.previewWireMat = new THREE.LineBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.92,
    });
    this.hologramMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    this.hologramWireMat = new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.88,
    });

    const cylGeo = new THREE.CylinderGeometry(BASE_TERRITORY_RADIUS, BASE_TERRITORY_RADIUS, 26, 96, 1, true);
    const cylMat = new THREE.ShaderMaterial({
      uniforms: this.territoryUniforms,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uTime;
        varying vec3 vPos;
        varying vec2 vUv;
        void main() {
          float pulse = sin(vPos.y * 1.4 - uTime * 2.4) * 0.5 + 0.5;
          float bottomLine = smoothstep(0.18, 0.0, vUv.y);
          float edgeFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
          float alpha = (0.09 + pulse * 0.14) * edgeFade + bottomLine * 0.5;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
    this.territoryRing = new THREE.Mesh(cylGeo, cylMat);
    this.territoryRing.visible = false;
    this.group.add(this.territoryRing);

    // Interactive Workbench Crafting Hologram (rotating cyan cube + progress halo)
    this.craftHoloCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.55,
        wireframe: false,
      })
    );
    const holoWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(0.68, 0.68, 0.68)),
      new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.92 })
    );
    this.craftHoloRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.64, 0.045, 6, 28),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.88 })
    );
    this.craftHoloRing.rotation.x = Math.PI * 0.5;
    this.craftHoloRing.position.y = -0.34;
    this.craftHoloGroup.add(this.craftHoloCore, holoWire, this.craftHoloRing);
    this.craftHoloGroup.visible = false;
    this.group.add(this.craftHoloGroup);

    // Red selection highlight box shown over the hovered structure in Removal/Demolish Mode
    const hlUnitGeo = new THREE.BoxGeometry(1, 1, 1);
    this.demolishHighlightMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    this.demolishHighlightWireMat = new THREE.LineBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0.96,
    });
    const hlFill = new THREE.Mesh(hlUnitGeo, this.demolishHighlightMat);
    hlFill.renderOrder = 12;
    const hlWire = new THREE.LineSegments(new THREE.EdgesGeometry(hlUnitGeo), this.demolishHighlightWireMat);
    hlWire.renderOrder = 13;
    this.demolishHighlightGroup.add(hlFill, hlWire);
    this.demolishHighlightGroup.visible = false;
    this.group.add(this.demolishHighlightGroup);

    scene.add(this.group);
  }

  private tagStructureMesh(mesh: THREE.Object3D, id: string) {
    mesh.userData.structureId = id;
    mesh.traverse((child) => {
      child.userData.structureId = id;
    });
  }

  private findStructureIdFromObject(obj: THREE.Object3D | null): string | null {
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== this.group) {
      if (typeof cur.userData?.structureId === 'string') {
        return cur.userData.structureId as string;
      }
      cur = cur.parent;
    }
    return null;
  }

  public setWorkbenchCraftHologram(x: number, z: number, progress: number, visible: boolean) {
    if (!visible && !this.craftHoloGroup.visible) return;
    this.craftHoloGroup.visible = visible;
    if (!visible) return;
    const bench = this.structures.find(
      (s) => s.pieceId === 'workbench' && Math.hypot(s.x - x, s.z - z) <= 4.8
    );
    const y = bench ? bench.y + 1.72 : 1.72;
    this.craftHoloGroup.position.set(bench ? bench.x : x, y, bench ? bench.z : z);
    const s = 0.72 + Math.max(0, Math.min(1, progress)) * 0.55;
    this.craftHoloCore.scale.setScalar(s);
    const coreMat = this.craftHoloCore.material as THREE.MeshBasicMaterial;
    coreMat.color.setHex(progress >= 0.75 ? 0x34d399 : 0x38bdf8);
  }

  public setShellBedOpen(id: string, open: boolean) {
    let st = this.shellBedStates.get(id);
    if (!st) {
      st = { target: open ? 1 : 0, current: 0, lastPing: this.lastElapsed };
      this.shellBedStates.set(id, st);
    }
    st.target = open ? 1 : 0;
    st.lastPing = this.lastElapsed;
  }

  public getShellBedOpenFrac(id: string): number {
    return this.shellBedStates.get(id)?.current ?? 0;
  }

  public update(elapsed: number) {
    const dt = this.lastElapsed > 0 ? Math.min(0.08, Math.max(0.001, elapsed - this.lastElapsed)) : 0.016;
    this.lastElapsed = elapsed;
    this.territoryUniforms.uTime.value = elapsed;
    this.hologramMat.opacity = 0.2 + Math.sin(elapsed * 4.2) * 0.06;
    if (this.craftHoloGroup.visible) {
      this.craftHoloGroup.rotation.y = elapsed * 1.9;
      this.craftHoloCore.position.y = Math.sin(elapsed * 3.6) * 0.09;
      this.craftHoloRing.scale.setScalar(1 + Math.sin(elapsed * 4.4) * 0.06);
    }
    if (this.previewMesh && this.previewMesh.visible) {
      this.previewMat.opacity = this.previewValid
        ? 0.28 + Math.sin(elapsed * 4.5) * 0.06
        : 0.34 + Math.sin(elapsed * 8.0) * 0.08;
      if (this.previewSnapRing) {
        const s = this.previewValid ? 1 + Math.sin(elapsed * 4.5) * 0.03 : 1;
        this.previewSnapRing.scale.set(s, s, 1);
      }
    }
    if (this.demolishHighlightGroup.visible) {
      this.demolishHighlightMat.opacity = 0.2 + Math.sin(elapsed * 8.5) * 0.08;
    }
    this.structures.forEach((s) => {
      const m = this.meshes.get(s.id);
      if (!m) return;
      if (!this.isStructureComplete(s)) {
        if (m.scale.x > 1.005) {
          const nextS = THREE.MathUtils.lerp(m.scale.x, 1.0, 0.2);
          m.scale.setScalar(nextS);
        }
      } else if (s.pieceId === 'pal_shell_bed') {
        let st = this.shellBedStates.get(s.id);
        if (!st) {
          st = { target: 0, current: 0, lastPing: elapsed };
          this.shellBedStates.set(s.id, st);
        }
        // Auto-close gently if no Pal has requested this pod open recently
        if (st.target > 0 && elapsed - st.lastPing > 1.2) {
          st.target = 0;
        }
        const diff = st.target - st.current;
        if (Math.abs(diff) > 0.002) {
          const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * 1.9);
          st.current += step;
        } else {
          st.current = st.target;
        }
        let pivot = m.userData.shellGlassPivot as THREE.Object3D | undefined;
        if (!pivot) {
          pivot = m.getObjectByName('shellGlassPivot') ?? undefined;
          m.userData.shellGlassPivot = pivot;
        }
        if (pivot) {
          pivot.rotation.x = -st.current * (Math.PI * 0.52);
        }
      }
    });
  }

  public syncIncubatorsVisuals(incubatingEggs: Record<string, IncubatorState>, elapsed: number) {
    let hasAnyEgg = false;
    for (const _k in incubatingEggs) {
      hasAnyEgg = true;
      break;
    }
    for (const s of this.structures) {
      if (s.pieceId !== 'egg_incubator') continue;
      const m = this.meshes.get(s.id);
      if (!m) continue;
      // Cache child refs on userData so we never recursively search the mesh graph every frame
      let refs = m.userData.incubatorRefs as
        | { eggGroup: THREE.Object3D | null; baseMesh: THREE.Mesh | null; bandMesh: THREE.Mesh | null }
        | undefined;
      if (!refs) {
        const eg = m.getObjectByName('cradleEgg') ?? null;
        refs = {
          eggGroup: eg,
          baseMesh: (eg?.getObjectByName('eggBody') as THREE.Mesh | undefined) ?? null,
          bandMesh: (eg?.getObjectByName('eggStripe') as THREE.Mesh | undefined) ?? null,
        };
        m.userData.incubatorRefs = refs;
      }
      const eggGroup = refs.eggGroup;
      if (!eggGroup) continue;
      const state = hasAnyEgg ? incubatingEggs[s.id] : undefined;
      if (!state) {
        if (eggGroup.visible) eggGroup.visible = false;
        continue;
      }
      eggGroup.visible = true;
      const spec = EGG_SPECS[state.eggKind];
      if (refs.baseMesh && (refs.baseMesh.material as THREE.MeshStandardMaterial).color) {
        (refs.baseMesh.material as THREE.MeshStandardMaterial).color.set(spec.color);
      }
      if (refs.bandMesh && (refs.bandMesh.material as THREE.MeshStandardMaterial).color) {
        (refs.bandMesh.material as THREE.MeshStandardMaterial).color.set(spec.stripeColor);
      }
      if (state.remainingSec <= 0) {
        eggGroup.position.y = 0.96 + Math.abs(Math.sin(elapsed * 6.5)) * 0.08;
        eggGroup.rotation.z = Math.sin(elapsed * 16) * 0.14;
      } else {
        eggGroup.position.y = 0.96 + Math.sin(elapsed * 2.2) * 0.025;
        eggGroup.rotation.z = 0;
        eggGroup.rotation.y = elapsed * 0.45;
      }
    }
  }

  public isStructureComplete(s: PlacedStructure): boolean {
    return (s.buildProgress ?? s.buildRequired ?? 4) >= (s.buildRequired ?? 4);
  }

  public getPalboxPos(includeBlueprint = false): { x: number; y: number; z: number } | null {
    const core = this.structures.find(
      (s) => s.pieceId === 'palbox' && (includeBlueprint || this.isStructureComplete(s))
    );
    return core ? { x: core.x, y: core.y, z: core.z } : null;
  }

  public getStationsByKind(kind: BuildPieceId, includeBlueprints = false): PlacedStructure[] {
    return this.structures.filter((s) => s.pieceId === kind && (includeBlueprints || this.isStructureComplete(s)));
  }

  public getIncompleteBlueprintsNear(cx: number, cz: number, radius: number): PlacedStructure[] {
    return this.structures.filter(
      (s) => !this.isStructureComplete(s) && Math.hypot(s.x - cx, s.z - cz) <= radius
    );
  }

  public getNearestIncompleteBlueprint(pos: THREE.Vector3, maxDist = 6.8): PlacedStructure | null {
    let best: PlacedStructure | null = null;
    let bestD = maxDist;
    for (const s of this.structures) {
      if (this.isStructureComplete(s)) continue;
      const d = Math.hypot(s.x - pos.x, s.z - pos.z);
      const isRoof = this.isRoofPiece(s.pieceId);
      const maxVert = isRoof ? 9.5 : 7.5;
      if (d < bestD && Math.abs(s.y - pos.y) < maxVert) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  public getTargetedIncompleteBlueprint(camera: THREE.Camera, maxDist = 14): PlacedStructure | null {
    const bpMeshes: THREE.Object3D[] = [];
    for (const s of this.structures) {
      if (this.isStructureComplete(s)) continue;
      const m = this.meshes.get(s.id);
      if (m && m.visible) bpMeshes.push(m);
    }
    if (bpMeshes.length === 0) return null;
    this.raycaster.setFromCamera(this.centerNdc, camera);
    this.raycaster.far = maxDist;
    const hits = this.raycaster.intersectObjects(bpMeshes, true);
    for (const hit of hits) {
      const id = this.findStructureIdFromObject(hit.object);
      if (!id) continue;
      const st = this.structures.find((s) => s.id === id && !this.isStructureComplete(s));
      if (st) return st;
    }
    return null;
  }

  public addStructureBuildHit(
    id: string,
    hits = 1
  ): { hit: boolean; completed: boolean; structure?: PlacedStructure; progress: number; required: number } {
    const st = this.structures.find((s) => s.id === id);
    if (!st) return { hit: false, completed: false, progress: 0, required: 4 };
    const req = st.buildRequired ?? 4;
    if (this.isStructureComplete(st)) {
      return { hit: false, completed: false, structure: st, progress: req, required: req };
    }
    st.buildRequired = req;
    st.buildProgress = Math.min(req, (st.buildProgress ?? 0) + hits);
    const completed = st.buildProgress >= req;
    const oldMesh = this.meshes.get(st.id);
    if (completed) {
      if (oldMesh) {
        this.group.remove(oldMesh);
        this.meshes.delete(st.id);
      }
      const solidMesh = this.createStructureMesh(st.pieceId, false, st.doorOpen, false);
      solidMesh.position.set(st.x, st.y, st.z);
      solidMesh.rotation.y = st.rotY;
      this.applyColorToMesh(solidMesh, st.colorHex);
      this.tagStructureMesh(solidMesh, st.id);
      this.group.add(solidMesh);
      this.meshes.set(st.id, solidMesh);
      this.collidersDirty = true;
      this.updateTerritoryRing();
    } else if (oldMesh) {
      oldMesh.scale.setScalar(1.06);
    }
    return {
      hit: true,
      completed,
      structure: st,
      progress: st.buildProgress,
      required: req,
    };
  }

  public hammerStructureNear(
    playerPos: THREE.Vector3,
    cameraYaw: number,
    maxDist = 6.2
  ): { hit: boolean; completed: boolean; structure?: PlacedStructure; progress: number; required: number } {
    const fwdX = -Math.sin(cameraYaw);
    const fwdZ = -Math.cos(cameraYaw);
    let best: PlacedStructure | null = null;
    let bestScore = Infinity;
    for (const s of this.structures) {
      if (this.isStructureComplete(s)) continue;
      const isRoof = this.isRoofPiece(s.pieceId);
      const dx = s.x - playerPos.x;
      const dz = s.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      const vertLimit = isRoof ? 8.2 : 5.0;
      const horizLimit = isRoof ? Math.max(maxDist, 7.6) : maxDist;
      if (dist > horizLimit || Math.abs(s.y - playerPos.y) > vertLimit) continue;
      const dot = dist > 0.2 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      if (!isRoof && dot < 0.18 && dist > 1.8) continue;
      if (isRoof && dot < -0.15 && dist > 3.2) continue;
      const score = dist - dot * 1.4;
      if (score < bestScore) {
        bestScore = score;
        best = s;
      }
    }
    if (!best) return { hit: false, completed: false, progress: 0, required: 4 };
    return this.addStructureBuildHit(best.id, 1);
  }

  public hasExteriorLitCampfire(palboxPos: { x: number; y: number; z: number }): boolean {
    const campfires = this.structures.filter(
      (s) => (s.pieceId === 'campfire' || s.pieceId === 'hearth') && this.isStructureComplete(s)
    );
    if (campfires.length === 0) return false;
    const roofs = this.structures.filter(
      (s) => this.isRoofPiece(s.pieceId) && this.isStructureComplete(s)
    );
    const walls = this.structures.filter(
      (s) => this.isStructureComplete(s) && this.isTallWallPiece(s.pieceId)
    );
    for (const cf of campfires) {
      if (Math.hypot(cf.x - palboxPos.x, cf.z - palboxPos.z) > 60) continue;
      const coveredByRoof = roofs.some(
        (r) => Math.abs(r.x - cf.x) < HALF_GRID + 0.5 && Math.abs(r.z - cf.z) < HALF_GRID + 0.5 && r.y > cf.y
      );
      if (coveredByRoof) continue;
      let enclosingWalls = 0;
      for (const w of walls) {
        if (Math.hypot(w.x - cf.x, w.z - cf.z) < GRID + 0.5 && Math.abs(w.y - cf.y) < WALL_H) {
          enclosingWalls++;
        }
      }
      if (enclosingWalls < 3) return true;
    }
    return false;
  }

  public loadStructures(saved: PlacedStructure[]) {
    this.clearAll();
    saved.forEach((s) => {
      this.structures.push(s);
      const isHolo = !this.isStructureComplete(s);
      const mesh = this.createStructureMesh(s.pieceId, false, s.doorOpen, isHolo);
      mesh.position.set(s.x, s.y, s.z);
      mesh.rotation.y = s.rotY;
      if (!isHolo) this.applyColorToMesh(mesh, s.colorHex);
      this.tagStructureMesh(mesh, s.id);
      this.group.add(mesh);
      this.meshes.set(s.id, mesh);
    });
    this.collidersDirty = true;
    this.updateTerritoryRing();
  }

  public defaultBuildColor: string | null = null;

  public applyColorToMesh(mesh: THREE.Object3D, colorHex?: string | null) {
    const tint = colorHex ? new THREE.Color(colorHex) : null;
    mesh.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (!(m instanceof THREE.MeshStandardMaterial)) return;
        if (m.transparent && m.opacity < 0.85) return;
        if (m.emissiveIntensity >= 0.65) return;
        if (m.userData.baseColorHex === undefined) {
          m.userData.baseColorHex = m.color.getHex();
        }
        if (tint) {
          m.color.copy(tint);
        } else {
          m.color.setHex(m.userData.baseColorHex as number);
        }
        m.needsUpdate = true;
      });
    });
  }

  public paintStructureById(id: string, colorHex: string | null): PlacedStructure | null {
    const st = this.structures.find((s) => s.id === id);
    if (!st) return null;
    st.colorHex = colorHex ?? undefined;
    const obj = this.meshes.get(st.id);
    if (obj && this.isStructureComplete(st)) {
      this.applyColorToMesh(obj, st.colorHex);
    }
    return st;
  }

  public paintStructureAtCrosshair(
    camera: THREE.Camera,
    colorHex: string | null,
    maxDist = 28
  ): PlacedStructure | null {
    const targets: THREE.Object3D[] = [];
    for (const m of this.meshes.values()) {
      if (m.visible) targets.push(m);
    }
    if (targets.length === 0) return null;
    this.raycaster.setFromCamera(this.centerNdc, camera);
    this.raycaster.far = maxDist;
    const hits = this.raycaster.intersectObjects(targets, true);
    for (const hit of hits) {
      const id = this.findStructureIdFromObject(hit.object);
      if (!id) continue;
      const st = this.structures.find((s) => s.id === id);
      if (st) {
        return this.paintStructureById(st.id, colorHex);
      }
    }
    return null;
  }

  public toggleDoor(id: string): boolean | null {
    const st = this.structures.find(
      (s) =>
        s.id === id &&
        (s.pieceId === 'doorway' || s.pieceId === 'fence_gate') &&
        this.isStructureComplete(s)
    );
    if (!st) return null;
    st.doorOpen = !st.doorOpen;
    this.collidersDirty = true;
    const m = this.meshes.get(id);
    if (m) {
      const pivot = m.getObjectByName('doorPivot');
      if (pivot) {
        pivot.rotation.y = st.doorOpen ? -Math.PI * 0.48 : 0;
      }
    }
    return st.doorOpen;
  }

  private rebuildColliderCache() {
    this.collidersDirty = false;
    const boxOut: BoxCollider[] = [];
    const sealedBarriers: SealedYardBarrier[] = [];
    const pushSealedBarrier = (x: number, z: number, halfW: number, halfD: number, rotY: number) => {
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      sealedBarriers.push({ x, z, halfW, halfD, cosR, sinR, boundR: Math.hypot(halfW, halfD) });
    };

    for (const s of this.structures) {
      if (!this.isStructureComplete(s)) continue;
      if (s.pieceId === 'wall' || s.pieceId === 'window_wall' || s.pieceId === 'small_wall' || s.pieceId === 'big_wall') {
        const isBig = s.pieceId === 'big_wall';
        const isSmall = s.pieceId === 'small_wall';
        const wH = isBig ? WALL_H * 2 : isSmall ? WALL_H * 0.5 : WALL_H;
        const hw = HALF_GRID + (isBig ? 0.16 : 0.14);
        const hd = (isBig ? WALL_THICK + 0.08 : WALL_THICK) * 0.5 + 0.14;
        boxOut.push({
          id: s.id,
          x: s.x,
          y: s.y - 0.35,
          z: s.z,
          halfW: hw,
          height: wH + 0.35,
          halfD: hd,
          rotY: s.rotY,
          fullHeightForAi: true,
        });
        pushSealedBarrier(s.x, s.z, hw, hd, s.rotY);
      } else if (s.pieceId === 'wood_foundation' || s.pieceId === 'stone_foundation') {
        // Keep tall foundation sides solid below walking height so approaching from outside never clips inside the wooden skirt!
        const skirtH = 1.55;
        boxOut.push({
          id: `${s.id}_base`,
          x: s.x,
          y: s.y - skirtH,
          z: s.z,
          halfW: HALF_GRID - 0.04,
          height: skirtH + (s.pieceId === 'stone_foundation' ? 0.38 : 0.34),
          halfD: HALF_GRID - 0.04,
          rotY: s.rotY,
        });
      } else if (s.pieceId === 'doorway') {
        const cosR = Math.cos(s.rotY);
        const sinR = Math.sin(s.rotY);
        const postHalfD = WALL_THICK * 0.5 + 0.14;
        [-1.66, 1.66].forEach((lx, idx) => {
          const px = s.x + lx * cosR;
          const pz = s.z - lx * sinR;
          boxOut.push({
            id: `${s.id}_post_${idx}`,
            x: px,
            y: s.y - 0.35,
            z: pz,
            halfW: 0.72,
            height: WALL_H + 0.35,
            halfD: postHalfD,
            rotY: s.rotY,
            fullHeightForAi: true,
          });
          pushSealedBarrier(px, pz, 0.72, postHalfD, s.rotY);
        });
        if (!s.doorOpen) {
          boxOut.push({
            id: `${s.id}_leaf`,
            x: s.x,
            y: s.y,
            z: s.z,
            halfW: 0.99,
            height: 3.1,
            halfD: 0.2,
            rotY: s.rotY,
            fullHeightForAi: true,
          });
          pushSealedBarrier(s.x, s.z, 0.99, 0.2, s.rotY);
        }
      } else if (s.pieceId === 'palbox') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 1.55, height: 2.8, halfD: 0.65, rotY: s.rotY });
      } else if (s.pieceId === 'hearth') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.95, height: 1.35, halfD: 0.95, rotY: s.rotY });
      } else if (s.pieceId === 'egg_incubator') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.72, height: 1.5, halfD: 0.72, rotY: s.rotY });
      } else if (s.pieceId === 'workbench') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 1.85, height: 1.25, halfD: 1.02, rotY: s.rotY });
      } else if (s.pieceId === 'chest') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.68, height: 0.9, halfD: 0.48, rotY: s.rotY });
      } else if (s.pieceId === 'furnace' || s.pieceId === 'crusher') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.95, height: 2.0, halfD: 0.95, rotY: s.rotY });
      } else if (s.pieceId === 'turret') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.65, height: 1.5, halfD: 0.65, rotY: s.rotY });
      } else if (s.pieceId === 'feed_box') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.72, height: 0.75, halfD: 0.72, rotY: s.rotY });
      } else if (s.pieceId === 'wooden_fence') {
        const hw = HALF_GRID + 0.05;
        const hd = 0.24;
        boxOut.push({
          id: s.id,
          x: s.x,
          y: s.y,
          z: s.z,
          halfW: hw,
          height: 1.45,
          halfD: hd,
          rotY: s.rotY,
          fullHeightForAi: true,
        });
        pushSealedBarrier(s.x, s.z, hw, hd, s.rotY);
      } else if (s.pieceId === 'fence_gate') {
        const cosR = Math.cos(s.rotY);
        const sinR = Math.sin(s.rotY);
        [-1.7, 1.7].forEach((lx, idx) => {
          const px = s.x + lx * cosR;
          const pz = s.z - lx * sinR;
          boxOut.push({
            id: `${s.id}_wing_${idx}`,
            x: px,
            y: s.y,
            z: pz,
            halfW: 0.62,
            height: 1.45,
            halfD: 0.24,
            rotY: s.rotY,
            fullHeightForAi: true,
          });
          pushSealedBarrier(px, pz, 0.62, 0.24, s.rotY);
        });
        if (!s.doorOpen) {
          boxOut.push({
            id: `${s.id}_gate`,
            x: s.x,
            y: s.y,
            z: s.z,
            halfW: 1.08,
            height: 1.38,
            halfD: 0.18,
            rotY: s.rotY,
            fullHeightForAi: true,
          });
          pushSealedBarrier(s.x, s.z, 1.08, 0.18, s.rotY);
        }
      } else if (s.pieceId === 'wooden_bed') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.82, height: 0.75, halfD: 1.12, rotY: s.rotY });
      } else if (s.pieceId === 'luxury_bed') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 1.15, height: 0.85, halfD: 1.22, rotY: s.rotY });
      } else if (s.pieceId === 'pal_shell_bed') {
        // Place collider ONLY on the narrow rear hinge rim so Pals walk straight onto the cushion without being pushed sideways
        const bx = s.x - Math.sin(s.rotY) * 1.44;
        const bz = s.z - Math.cos(s.rotY) * 1.44;
        boxOut.push({ id: s.id, x: bx, y: s.y, z: bz, halfW: 1.25, height: 1.9, halfD: 0.24, rotY: s.rotY });
      } else if (s.pieceId === 'drawer_chest') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.75, height: 1.12, halfD: 0.36, rotY: s.rotY });
      } else if (s.pieceId === 'nightstand') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.36, height: 0.8, halfD: 0.36, rotY: s.rotY });
      } else if (s.pieceId === 'wardrobe') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.82, height: 2.25, halfD: 0.4, rotY: s.rotY });
      } else if (s.pieceId === 'bookshelf') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.82, height: 2.15, halfD: 0.3, rotY: s.rotY });
      } else if (s.pieceId === 'sofa') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 1.15, height: 0.95, halfD: 0.48, rotY: s.rotY });
      } else if (s.pieceId === 'dining_table') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.95, height: 0.95, halfD: 0.65, rotY: s.rotY });
      } else if (s.pieceId === 'kitchen_stove') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 1.1, height: 1.15, halfD: 0.42, rotY: s.rotY });
      } else if (s.pieceId === 'study_desk') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.85, height: 0.95, halfD: 0.42, rotY: s.rotY });
      } else if (s.pieceId === 'lantern_post') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.24, height: 2.9, halfD: 0.24, rotY: s.rotY });
      } else if (s.pieceId === 'stone_pillar') {
        boxOut.push({
          id: s.id,
          x: s.x,
          y: s.y,
          z: s.z,
          halfW: 0.38,
          height: WALL_H,
          halfD: 0.38,
          rotY: s.rotY,
          fullHeightForAi: true,
        });
        pushSealedBarrier(s.x, s.z, 0.38, 0.38, s.rotY);
      } else if (s.pieceId === 'torii_gate') {
        const cosR = Math.cos(s.rotY);
        const sinR = Math.sin(s.rotY);
        [-1.9, 1.9].forEach((lx, idx) => {
          boxOut.push({
            id: `${s.id}_col_${idx}`,
            x: s.x + lx * cosR,
            y: s.y,
            z: s.z - lx * sinR,
            halfW: 0.36,
            height: 4.5,
            halfD: 0.36,
            rotY: s.rotY,
          });
        });
      } else if (s.pieceId === 'sauna') {
        boxOut.push({ id: `${s.id}_rock`, x: s.x - 0.85, y: s.y, z: s.z - 0.85, halfW: 0.75, height: 1.9, halfD: 0.75, rotY: s.rotY });
      } else if (s.pieceId === 'breeding_farm') {
        const cosR = Math.cos(s.rotY);
        const sinR = Math.sin(s.rotY);
        const corners: [number, number][] = [
          [-2.1, -2.1],
          [2.1, -2.1],
          [-2.1, 2.1],
          [2.1, 2.1],
        ];
        corners.forEach(([lx, lz], idx) => {
          boxOut.push({
            id: `${s.id}_post_${idx}`,
            x: s.x + lx * cosR + lz * sinR,
            y: s.y,
            z: s.z - lx * sinR + lz * cosR,
            halfW: 0.25,
            height: 1.25,
            halfD: 0.25,
            rotY: s.rotY,
          });
        });
      }
    }

    const camOut: BoxCollider[] = [...boxOut];
    for (const s of this.structures) {
      if (!this.isStructureComplete(s)) continue;
      if (this.isRoofPiece(s.pieceId)) {
        camOut.push({
          id: `${s.id}_roof`,
          x: s.x,
          y: s.y,
          z: s.z,
          halfW: HALF_GRID + 0.14,
          height: s.pieceId === 'flat_roof' ? 0.5 : 1.9,
          halfD: HALF_GRID + 0.14,
          rotY: s.rotY,
        });
      } else if (s.pieceId === 'wood_foundation' || s.pieceId === 'stone_foundation' || s.pieceId === 'wood_dock') {
        camOut.push({
          id: `${s.id}_floor`,
          x: s.x,
          y: s.y,
          z: s.z,
          halfW: HALF_GRID + 0.08,
          height: s.pieceId === 'stone_foundation' ? 0.5 : 0.46,
          halfD: HALF_GRID + 0.08,
          rotY: s.rotY,
        });
      } else if (s.pieceId === 'doorway') {
        camOut.push({
          id: `${s.id}_lintel`,
          x: s.x,
          y: s.y + 3.05,
          z: s.z,
          halfW: 1.0,
          height: 0.95,
          halfD: 0.3,
          rotY: s.rotY,
        });
      } else if (s.pieceId === 'torii_gate') {
        camOut.push({
          id: `${s.id}_lintel`,
          x: s.x,
          y: s.y + 3.35,
          z: s.z,
          halfW: 2.55,
          height: 1.25,
          halfD: 0.42,
          rotY: s.rotY,
        });
      }
    }

    this.cachedBoxColliders = boxOut;
    this.cachedCamBoxes = camOut;
    this.rebuildSealedYards(sealedBarriers);
  }

  private rebuildSealedYards(barriers: SealedYardBarrier[]) {
    this.sealedGrids = [];
    this.hasSealedYard = false;
    if (barriers.length < 3) return;

    // Group nearby barriers into independent yard clusters so multiple bases stay crisp and fast
    const visited = new Uint8Array(barriers.length);
    const clusterDist = 10.5;
    for (let i = 0; i < barriers.length; i++) {
      if (visited[i]) continue;
      visited[i] = 1;
      const cluster: SealedYardBarrier[] = [];
      const queue: number[] = [i];
      let head = 0;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      while (head < queue.length) {
        const idx = queue[head++];
        const b = barriers[idx];
        cluster.push(b);
        minX = Math.min(minX, b.x - b.boundR);
        maxX = Math.max(maxX, b.x + b.boundR);
        minZ = Math.min(minZ, b.z - b.boundR);
        maxZ = Math.max(maxZ, b.z + b.boundR);
        for (let j = 0; j < barriers.length; j++) {
          if (visited[j]) continue;
          const o = barriers[j];
          const reach = b.boundR + o.boundR + clusterDist;
          if (Math.abs(b.x - o.x) <= reach && Math.abs(b.z - o.z) <= reach) {
            visited[j] = 1;
            queue.push(j);
          }
        }
      }
      if (cluster.length < 3) continue;

      const margin = 3.0;
      minX -= margin;
      minZ -= margin;
      maxX += margin;
      maxZ += margin;
      const spanX = maxX - minX;
      const spanZ = maxZ - minZ;
      const maxSpan = Math.max(spanX, spanZ);
      const cellSize = Math.max(0.5, maxSpan / 180);
      const cols = Math.min(200, Math.max(4, Math.ceil(spanX / cellSize)));
      const rows = Math.min(200, Math.max(4, Math.ceil(spanZ / cellSize)));
      const cells = new Uint8Array(cols * rows);

      // Slight dilation closes corner seams & 45-degree diagonals while leaving open gates/doors (>=1.3m wide) clearly open
      const pad = Math.min(0.28, cellSize * 0.56);
      for (let bi = 0; bi < cluster.length; bi++) {
        const b = cluster[bi];
        const bRad = b.boundR + pad + cellSize * 0.5;
        const c0 = Math.max(0, Math.floor((b.x - bRad - minX) / cellSize));
        const c1 = Math.min(cols - 1, Math.ceil((b.x + bRad - minX) / cellSize));
        const r0 = Math.max(0, Math.floor((b.z - bRad - minZ) / cellSize));
        const r1 = Math.min(rows - 1, Math.ceil((b.z + bRad - minZ) / cellSize));
        const effW = b.halfW + pad;
        const effD = b.halfD + pad;
        for (let r = r0; r <= r1; r++) {
          const wz = minZ + (r + 0.5) * cellSize;
          const dz = wz - b.z;
          const rowOff = r * cols;
          for (let c = c0; c <= c1; c++) {
            const wx = minX + (c + 0.5) * cellSize;
            const dx = wx - b.x;
            const lx = dx * b.cosR - dz * b.sinR;
            const lz = dx * b.sinR + dz * b.cosR;
            if (Math.abs(lx) <= effW && Math.abs(lz) <= effD) {
              cells[rowOff + c] = 1;
            }
          }
        }
      }

      // 4-neighbor BFS from every unblocked cell along the padded outer border
      const bfs = new Int32Array(cols * rows);
      let bHead = 0;
      let bTail = 0;
      const pushOutside = (c: number, r: number) => {
        const ci = r * cols + c;
        if (cells[ci] !== 0) return;
        cells[ci] = 2;
        bfs[bTail++] = ci;
      };
      for (let c = 0; c < cols; c++) {
        pushOutside(c, 0);
        pushOutside(c, rows - 1);
      }
      for (let r = 1; r < rows - 1; r++) {
        pushOutside(0, r);
        pushOutside(cols - 1, r);
      }
      while (bHead < bTail) {
        const ci = bfs[bHead++];
        const r = (ci / cols) | 0;
        const c = ci - r * cols;
        if (c > 0 && cells[ci - 1] === 0) {
          cells[ci - 1] = 2;
          bfs[bTail++] = ci - 1;
        }
        if (c + 1 < cols && cells[ci + 1] === 0) {
          cells[ci + 1] = 2;
          bfs[bTail++] = ci + 1;
        }
        if (r > 0 && cells[ci - cols] === 0) {
          cells[ci - cols] = 2;
          bfs[bTail++] = ci - cols;
        }
        if (r + 1 < rows && cells[ci + cols] === 0) {
          cells[ci + cols] = 2;
          bfs[bTail++] = ci + cols;
        }
      }

      let sealedCount = 0;
      for (let ci = 0; ci < cells.length; ci++) {
        if (cells[ci] === 0) {
          cells[ci] = 3;
          sealedCount++;
        }
      }
      if (sealedCount === 0) continue;

      const outsideEdgeX: number[] = [];
      const outsideEdgeZ: number[] = [];
      for (let r = 0; r < rows; r++) {
        const rowOff = r * cols;
        for (let c = 0; c < cols; c++) {
          const ci = rowOff + c;
          if (cells[ci] !== 2) continue;
          const touchesBarrier =
            (c > 0 && cells[ci - 1] === 1) ||
            (c + 1 < cols && cells[ci + 1] === 1) ||
            (r > 0 && cells[ci - cols] === 1) ||
            (r + 1 < rows && cells[ci + cols] === 1);
          if (touchesBarrier) {
            outsideEdgeX.push(minX + (c + 0.5) * cellSize);
            outsideEdgeZ.push(minZ + (r + 0.5) * cellSize);
          }
        }
      }

      this.sealedGrids.push({
        minX,
        minZ,
        maxX,
        maxZ,
        cellSize,
        cols,
        rows,
        cells,
        outsideEdgeX,
        outsideEdgeZ,
      });
      this.hasSealedYard = true;
    }
  }

  public isPointInsideSealedYard(x: number, z: number): boolean {
    if (this.collidersDirty) this.rebuildColliderCache();
    if (!this.hasSealedYard) return false;
    for (let i = 0; i < this.sealedGrids.length; i++) {
      const g = this.sealedGrids[i];
      if (x < g.minX || x >= g.maxX || z < g.minZ || z >= g.maxZ) continue;
      const c = Math.floor((x - g.minX) / g.cellSize);
      const r = Math.floor((z - g.minZ) / g.cellSize);
      if (c >= 0 && c < g.cols && r >= 0 && r < g.rows && g.cells[r * g.cols + c] === 3) {
        return true;
      }
    }
    return false;
  }

  public isNearAnyStructure(x: number, z: number, pad = 4.5): boolean {
    for (let i = 0; i < this.structures.length; i++) {
      const s = this.structures[i];
      const dx = Math.abs(x - s.x);
      const dz = Math.abs(z - s.z);
      if (dx <= pad + HALF_GRID && dz <= pad + HALF_GRID) {
        return true;
      }
    }
    return false;
  }

  public getNearestPointOutsideSealedYard(x: number, z: number): { x: number; z: number } | null {
    if (this.collidersDirty) this.rebuildColliderCache();
    if (!this.hasSealedYard) return null;
    for (let i = 0; i < this.sealedGrids.length; i++) {
      const g = this.sealedGrids[i];
      if (x < g.minX || x >= g.maxX || z < g.minZ || z >= g.maxZ) continue;
      const c = Math.floor((x - g.minX) / g.cellSize);
      const r = Math.floor((z - g.minZ) / g.cellSize);
      if (c < 0 || c >= g.cols || r < 0 || r >= g.rows || g.cells[r * g.cols + c] !== 3) continue;

      let bestDistSq = Infinity;
      let bx = g.maxX + 3.0;
      let bz = z;
      for (let k = 0; k < g.outsideEdgeX.length; k++) {
        const ox = g.outsideEdgeX[k];
        const oz = g.outsideEdgeZ[k];
        const dSq = (ox - x) * (ox - x) + (oz - z) * (oz - z);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bx = ox;
          bz = oz;
        }
      }
      const dx = bx - x;
      const dz = bz - z;
      const len = Math.hypot(dx, dz) || 1;
      const push = 2.8;
      let outX = bx + (dx / len) * push;
      let outZ = bz + (dz / len) * push;
      // Ensure pushed target didn't accidentally step into another sealed yard
      if (this.isPointInsideSealedYard(outX, outZ)) {
        outX = g.maxX + 3.5;
        outZ = g.maxZ + 3.5;
      }
      return { x: outX, z: outZ };
    }
    return null;
  }

  public getBoxColliders(): BoxCollider[] {
    if (this.collidersDirty) this.rebuildColliderCache();
    return this.cachedBoxColliders;
  }

  public getCameraObstructionBoxes(): BoxCollider[] {
    if (this.collidersDirty) this.rebuildColliderCache();
    return this.cachedCamBoxes;
  }

  public clearAll() {
    this.meshes.forEach((m) => this.group.remove(m));
    this.meshes.clear();
    this.structures = [];
    this.shellBedStates.clear();
    this.collidersDirty = true;
    this.territoryRing.visible = false;
  }

  private updateTerritoryRing() {
    const core = this.getPalboxPos(true);
    if (core) {
      this.territoryRing.visible = true;
      this.territoryRing.position.set(core.x, core.y + 11.5, core.z);
    } else {
      this.territoryRing.visible = false;
    }
  }

  private createStructureMesh(
    pieceId: BuildPieceId,
    isPreview: boolean,
    doorOpen = false,
    isHologram = false
  ): THREE.Group {
    const g = new THREE.Group();
    const useHoloStyle = isPreview || isHologram;
    const holoMatRef = isPreview ? this.previewMat : this.hologramMat;
    const woodTex = getWoodPlankTexture();
    const stoneTex = getStoneRuinTexture();

    const matWood = useHoloStyle
      ? holoMatRef
      : new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 });
    const matStone = useHoloStyle
      ? holoMatRef
      : new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.88 });
    const matRoof = useHoloStyle
      ? holoMatRef
      : new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.82 });
    const matCyan = useHoloStyle
      ? holoMatRef
      : new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.8,
          roughness: 0.25,
          metalness: 0.4,
        });
    const matEmber = useHoloStyle
      ? holoMatRef
      : new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xea580c,
          emissiveIntensity: 0.9,
          roughness: 0.4,
        });

    switch (pieceId) {
      case 'palbox': {
        // Holographic Home Terminal Console matching user reference screenshot
        const matBaseBlue = useHoloStyle
          ? holoMatRef
          : new THREE.MeshStandardMaterial({
              color: 0x0ea5e9,
              emissive: 0x0284c7,
              emissiveIntensity: 0.9,
              roughness: 0.3,
            });
        const matDarkPanel = useHoloStyle
          ? holoMatRef
          : new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.45 });
        const matLightStone = useHoloStyle
          ? holoMatRef
          : new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.78, metalness: 0.1 });
        const matGold = useHoloStyle
          ? holoMatRef
          : new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.3, metalness: 0.7 });

        // Deep leveling plinth so terrain slopes never leave the Palbox console floating
        const anchorPlinth = new THREE.Mesh(
          new THREE.BoxGeometry(3.38, 1.8, 1.38),
          isPreview ? this.previewMat : matDarkPanel
        );
        anchorPlinth.position.y = -0.88;

        // Glowing blue bottom trim
        const baseTrim = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.14, 1.25), matBaseBlue);
        baseTrim.position.y = 0.07;

        // Dark charcoal main console body
        const body = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.08, 0.96), matDarkPanel);
        body.position.y = 0.66;

        // Glowing cyan circuit traces across front face
        [-1.0, -0.45, 0.45, 1.0].forEach((cx) => {
          const trace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 0.04), matCyan);
          trace.position.set(cx, 0.68, 0.48);
          g.add(trace);
        });
        const crossTraceL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.04), matCyan);
        crossTraceL.position.set(-0.72, 0.85, 0.48);
        const crossTraceR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.04), matCyan);
        crossTraceR.position.set(0.72, 0.5, 0.48);

        // Front central stone medallion + glowing cyan core
        const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 8), matLightStone);
        medallion.rotation.x = Math.PI / 2;
        medallion.position.set(0, 0.62, 0.48);
        const medCore = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), matCyan);
        medCore.position.set(0, 0.62, 0.52);

        // Twin beveled short front stone pillars flanking console
        [-1.18, 1.18].forEach((px) => {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.92, 0.28), matLightStone);
          pillar.position.set(px, 0.54, 0.48);
          g.add(pillar);
        });

        // Light carved stone tabletop + glowing cyan groove line
        const tabletop = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.24, 1.14), matLightStone);
        tabletop.position.y = 1.32;
        const rimGlow = new THREE.Mesh(new THREE.BoxGeometry(3.21, 0.06, 1.16), matCyan);
        rimGlow.position.y = 1.32;

        // Protruding curved front balcony holding the central cyan core orb
        const frontBalcony = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 16), matLightStone);
        frontBalcony.position.set(0, 1.32, 0.44);
        const coreRing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.06, 16), matGold);
        coreRing.position.set(0, 1.46, 0.44);
        const coreSphere = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), matCyan);
        coreSphere.position.set(0, 1.54, 0.44);
        const coreFinial = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 10), matGold);
        coreFinial.position.set(0, 1.82, 0.44);

        // Tall rectangular glowing translucent cyan holographic display
        const holoMat = isPreview
          ? this.previewMat
          : new THREE.MeshBasicMaterial({
              color: 0x38bdf8,
              transparent: true,
              opacity: 0.42,
              side: THREE.DoubleSide,
              depthWrite: false,
            });
        const holoPanel = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 1.55), holoMat);
        holoPanel.position.set(0, 2.26, -0.05);

        // Hologram bright border frame & grid bars
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.06), matCyan);
        topBar.position.set(0, 3.04, -0.05);
        const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.55, 0.06), matCyan);
        leftBar.position.set(-1.28, 2.26, -0.05);
        const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.55, 0.06), matCyan);
        rightBar.position.set(1.28, 2.26, -0.05);
        const midDataBar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.05, 0.02), matCyan);
        midDataBar.position.set(-0.15, 2.45, -0.05);
        const lowDataBar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 0.02), matCyan);
        lowDataBar.position.set(0.25, 2.05, -0.05);

        g.add(
          anchorPlinth,
          baseTrim,
          body,
          crossTraceL,
          crossTraceR,
          medallion,
          medCore,
          tabletop,
          rimGlow,
          frontBalcony,
          coreRing,
          coreSphere,
          coreFinial,
          holoPanel,
          topBar,
          leftBar,
          rightBar,
          midDataBar,
          lowDataBar
        );
        break;
      }
      case 'wood_foundation': {
        const timberFrame = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.78 });
        const deck = new THREE.Mesh(new THREE.BoxGeometry(GRID, 0.44, GRID), matWood);
        deck.position.y = 0.22;
        g.add(deck);
        [-HALF_GRID + 0.08, HALF_GRID - 0.08].forEach((offset) => {
          const beamX = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.06, 0.16, 0.2), timberFrame);
          beamX.position.set(0, 0.42, offset);
          const beamZ = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, GRID + 0.06), timberFrame);
          beamZ.position.set(offset, 0.42, 0);
          g.add(beamX, beamZ);
        });
        [
          [-HALF_GRID + 0.14, -HALF_GRID + 0.14],
          [HALF_GRID - 0.14, -HALF_GRID + 0.14],
          [-HALF_GRID + 0.14, HALF_GRID - 0.14],
          [HALF_GRID - 0.14, HALF_GRID - 0.14],
        ].forEach(([cx, cz]) => {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 0.32), timberFrame);
          cap.position.set(cx, 0.26, cz);
          const stilt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.5, 0.32), timberFrame);
          stilt.position.set(cx, -1.2, cz);
          g.add(cap, stilt);
        });
        const skirtWood = new THREE.Mesh(new THREE.BoxGeometry(GRID - 0.06, 1.35, GRID - 0.06), timberFrame);
        skirtWood.position.y = -0.66;
        g.add(skirtWood);
        break;
      }
      case 'stone_foundation': {
        const curbMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
        const deck = new THREE.Mesh(new THREE.BoxGeometry(GRID, 0.48, GRID), matStone);
        deck.position.y = 0.24;
        const skirtStone = new THREE.Mesh(new THREE.BoxGeometry(GRID - 0.06, 1.55, GRID - 0.06), curbMat);
        skirtStone.position.y = -0.76;
        g.add(deck, skirtStone);
        [-HALF_GRID + 0.1, HALF_GRID - 0.1].forEach((offset) => {
          const curbX = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.06, 0.16, 0.22), curbMat);
          curbX.position.set(0, 0.48, offset);
          const curbZ = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, GRID + 0.06), curbMat);
          curbZ.position.set(offset, 0.48, 0);
          g.add(curbX, curbZ);
        });
        break;
      }
      case 'wall': {
        const timberTrim = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.76 });
        const wall = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.2, WALL_H - 0.04, WALL_THICK), matWood);
        wall.position.y = WALL_H * 0.5;
        g.add(wall);
        [-HALF_GRID, 0, HALF_GRID].forEach((px) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, WALL_H + 0.04, WALL_THICK + 0.1), timberTrim);
          post.position.set(px, WALL_H * 0.5, 0);
          g.add(post);
        });
        [0.14, 1.45, WALL_H - 0.1].forEach((py) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.28, 0.2, WALL_THICK + 0.1), timberTrim);
          rail.position.set(0, py, 0);
          g.add(rail);
        });
        break;
      }
      case 'small_wall': {
        const smallH = WALL_H * 0.5;
        const timberTrim = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.76 });
        const wall = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.2, smallH - 0.04, WALL_THICK), matWood);
        wall.position.y = smallH * 0.5;
        g.add(wall);
        [-HALF_GRID, 0, HALF_GRID].forEach((px) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, smallH + 0.04, WALL_THICK + 0.1), timberTrim);
          post.position.set(px, smallH * 0.5, 0);
          g.add(post);
        });
        [0.14, smallH - 0.1].forEach((py) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.28, 0.2, WALL_THICK + 0.12), timberTrim);
          rail.position.set(0, py, 0);
          g.add(rail);
        });
        break;
      }
      case 'big_wall': {
        const bigH = WALL_H * 2;
        const bigThick = WALL_THICK + 0.08;
        const timberTrim = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.78 });
        const wall = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.22, bigH - 0.04, bigThick), matWood);
        wall.position.y = bigH * 0.5;
        g.add(wall);
        // Heavy stone base plinth for fortress look
        const footing = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.3, 1.05, bigThick + 0.18), matStone);
        footing.position.y = 0.525;
        g.add(footing);
        [-HALF_GRID, 0, HALF_GRID].forEach((px) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, bigH + 0.06, bigThick + 0.14), timberTrim);
          post.position.set(px, bigH * 0.5, 0);
          g.add(post);
        });
        [1.1, WALL_H, WALL_H + 2.0, bigH - 0.12].forEach((py) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.32, 0.24, bigThick + 0.14), timberTrim);
          rail.position.set(0, py, 0);
          g.add(rail);
        });
        // Diagonal timber cross braces in upper & lower bays
        [-HALF_GRID * 0.5, HALF_GRID * 0.5].forEach((bx) => {
          [2.5, WALL_H + 2.0].forEach((by, bi) => {
            const brace = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.16, bigThick + 0.1), timberTrim);
            brace.position.set(bx, by, 0);
            brace.rotation.z = (bx < 0 ? 1 : -1) * (bi === 0 ? 0.58 : -0.58);
            g.add(brace);
          });
        });
        break;
      }
      case 'doorway': {
        const timberTrim = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.76 });
        const lanternGlow = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({
              color: 0xfef3c7,
              emissive: 0xf59e0b,
              emissiveIntensity: 0.9,
              roughness: 0.3,
            });
        const left = new THREE.Mesh(new THREE.BoxGeometry(1.38, WALL_H, WALL_THICK), matWood);
        left.position.set(-1.66, WALL_H * 0.5, 0);
        const right = new THREE.Mesh(new THREE.BoxGeometry(1.38, WALL_H, WALL_THICK), matWood);
        right.position.set(1.66, WALL_H * 0.5, 0);
        const top = new THREE.Mesh(new THREE.BoxGeometry(1.98, 1.0, WALL_THICK), matWood);
        top.position.set(0, WALL_H - 0.5, 0);

        [-HALF_GRID, -1.0, 1.0, HALF_GRID].forEach((px) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, WALL_H + 0.04, WALL_THICK + 0.1), timberTrim);
          post.position.set(px, WALL_H * 0.5, 0);
          g.add(post);
        });
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.22, WALL_THICK + 0.12), timberTrim);
        lintel.position.set(0, 3.02, 0);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.28, 0.14, WALL_THICK + 0.12), timberTrim);
        sill.position.set(0, 0.07, 0);
        const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.18), lanternGlow);
        sconce.position.set(1.32, 2.55, WALL_THICK * 0.5 + 0.12);

        const doorPivot = new THREE.Group();
        doorPivot.name = 'doorPivot';
        doorPivot.position.set(-0.96, 0, 0);
        const leaf = new THREE.Mesh(
          new THREE.BoxGeometry(1.9, 2.94, 0.18),
          isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 })
        );
        leaf.position.set(0.95, 1.48, 0);
        const brace = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.18, 0.22), timberTrim);
        brace.position.set(0.95, 1.9, 0);
        const handle = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 8, 6),
          isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.3 })
        );
        handle.position.set(1.68, 1.38, 0.13);
        doorPivot.add(leaf, brace, handle);
        doorPivot.rotation.y = doorOpen ? -Math.PI * 0.48 : 0;

        g.add(left, right, top, lintel, sill, sconce, doorPivot);
        break;
      }
      case 'window_wall': {
        const timberTrim = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.76 });
        const glassMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({
              color: 0xbae6fd,
              transparent: true,
              opacity: 0.36,
              roughness: 0.08,
              metalness: 0.18,
              depthWrite: false,
            });
        const bot = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.22, 1.35, WALL_THICK), matWood);
        bot.position.y = 0.675;
        const top = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.22, 1.0, WALL_THICK), matWood);
        top.position.y = WALL_H - 0.5;
        const l = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.65, WALL_THICK), matWood);
        l.position.set(-1.73, 2.18, 0);
        const r = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.65, WALL_THICK), matWood);
        r.position.set(1.73, 2.18, 0);

        [-HALF_GRID, HALF_GRID].forEach((px) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, WALL_H + 0.04, WALL_THICK + 0.1), timberTrim);
          post.position.set(px, WALL_H * 0.5, 0);
          g.add(post);
        });
        const sillLedge = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.16, WALL_THICK + 0.18), timberTrim);
        sillLedge.position.set(0, 1.38, 0);
        const topHeader = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.16, WALL_THICK + 0.12), timberTrim);
        topHeader.position.set(0, 3.0, 0);
        const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.56, 0.22), timberTrim);
        mullionV.position.set(0, 2.18, 0);
        const mullionH = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.11, 0.22), timberTrim);
        mullionH.position.set(0, 2.18, 0);
        const glassPane = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.54, 0.08), glassMat);
        glassPane.position.set(0, 2.18, 0);

        g.add(bot, top, l, r, sillLedge, topHeader, mullionV, mullionH, glassPane);
        break;
      }
      case 'flat_roof': {
        // Straight flat roof/ceiling slab — snap overhead cleanly when looking up inside your house
        const timberTrim = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x4e2710, roughness: 0.78 });
        const innerPlank = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x8b5a34, roughness: 0.85 });
        const topSlab = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.22, 0.34, GRID + 0.22), matRoof);
        topSlab.position.y = 0.22;
        const ceiling = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.14, 0.12, GRID + 0.14), innerPlank);
        ceiling.position.y = 0.05;
        g.add(topSlab, ceiling);
        [-1.5, -0.5, 0.5, 1.5].forEach((cz) => {
          const rafter = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.16, 0.14, 0.16), timberTrim);
          rafter.position.set(0, -0.02, cz);
          g.add(rafter);
        });
        [-HALF_GRID - 0.06, HALF_GRID + 0.06].forEach((o) => {
          const fasciaX = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.28, 0.36, 0.16), timberTrim);
          fasciaX.position.set(0, 0.2, o);
          const fasciaZ = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, GRID + 0.28), timberTrim);
          fasciaZ.position.set(o, 0.2, 0);
          g.add(fasciaX, fasciaZ);
        });
        break;
      }
      case 'roof': {
        // Wide sloped timber & layered shingle roof matching 4.5m walls
        const timberTrim = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x4e2710, roughness: 0.78 });
        const innerPlank = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x8b5a34, roughness: 0.85 });
        const shingleDark = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.72 });
        const ridgeGold = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42, metalness: 0.55 });

        const rw = GRID + 0.24;
        const rh = rw * 0.5;
        const slopeShape = new THREE.Shape();
        slopeShape.moveTo(-rh, 0);
        slopeShape.lineTo(rh, 0);
        slopeShape.lineTo(rh, 0.28);
        slopeShape.lineTo(-rh, 1.85);
        slopeShape.closePath();

        const wedgeGeo = new THREE.ExtrudeGeometry(slopeShape, {
          depth: rw,
          bevelEnabled: false,
        });
        wedgeGeo.translate(0, 0, -rh);
        wedgeGeo.rotateY(-Math.PI / 2);
        wedgeGeo.computeVertexNormals();
        const wedge = new THREE.Mesh(wedgeGeo, matRoof);
        g.add(wedge);

        const ceiling = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.14, rw), innerPlank);
        ceiling.position.y = 0.06;
        g.add(ceiling);
        [-1.5, -0.5, 0.5, 1.5].forEach((cz) => {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(rw - 0.04, 0.12, 0.14), timberTrim);
          rib.position.set(0, -0.02, cz);
          g.add(rib);
        });
        [-rh + 0.12, 0, rh - 0.12].forEach((cx) => {
          const purlin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, rw), timberTrim);
          purlin.position.set(cx, -0.02, 0);
          g.add(purlin);
        });

        const slopeLen = Math.hypot(rw, 1.57);
        const slopeAngle = Math.atan2(1.57, rw);
        const courses = 6;
        for (let i = 0; i < courses; i++) {
          const t = (i + 0.5) / courses;
          const zPos = -rh + 0.08 + t * rw;
          const yPos = 1.86 - t * 1.57;
          const courseMat = i % 2 === 0 ? matRoof : shingleDark;
          const course = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.24, 0.12, slopeLen / courses + 0.2), courseMat);
          course.position.set(0, yPos + 0.05, zPos);
          course.rotation.x = slopeAngle;
          g.add(course);
        }

        const eaveTrim = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.36, 0.22, 0.18), timberTrim);
        eaveTrim.position.set(0, 0.19, rh + 0.12);
        const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.4, 0.28, 0.34), timberTrim);
        ridgeBeam.position.set(0, 1.88, -rh + 0.02);
        const ridgeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, rw + 0.44, 6), shingleDark);
        ridgeCap.rotation.z = Math.PI / 2;
        ridgeCap.position.set(0, 2.02, -rh + 0.02);
        g.add(eaveTrim, ridgeBeam, ridgeCap);
        [-rh - 0.16, rh + 0.16].forEach((fx) => {
          const finial = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.34, 6), ridgeGold);
          finial.position.set(fx, 2.15, -rh + 0.02);
          g.add(finial);
        });
        break;
      }
      case 'stairs': {
        for (let s = 0; s < 6; s++) {
          const step = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.48, 0.8), matStone);
          step.position.set(0, 0.3 + s * 0.65, 1.85 - s * 0.72);
          g.add(step);
        }
        break;
      }
      case 'workbench': {
        // Grand enlarged crafting workbench (3.6m wide × 1.95m deep) with heavy timber frame, shelf, anvil & tool props
        const trimWood = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x4e2710, roughness: 0.78 });
        const scrollMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
        const metalMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 });
        const top = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.24, 1.95), matWood);
        top.position.y = 1.02;
        const apron = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.22, 1.65), trimWood);
        apron.position.y = 0.82;
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 1.5), trimWood);
        shelf.position.y = 0.34;
        [-1.55, 1.55].forEach((lx) => {
          [-0.78, 0.78].forEach((lz) => {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.98, 0.18), trimWood);
            leg.position.set(lx, 0.49, lz);
            g.add(leg);
          });
        });
        const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.34, 0.42), metalMat);
        anvil.position.set(0.95, 1.31, -0.1);
        const anvilTop = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 0.46), matStone);
        anvilTop.position.set(0.95, 1.5, -0.1);
        const blueprint = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 0.85), scrollMat);
        blueprint.position.set(-0.55, 1.16, 0.1);
        blueprint.rotation.y = 0.12;
        const backRail = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.45, 0.14), trimWood);
        backRail.position.set(0, 1.32, -0.88);
        g.add(top, apron, shelf, anvil, anvilTop, blueprint, backRail);
        break;
      }
      case 'campfire': {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), matStone);
          rock.position.set(Math.cos(a) * 0.55, 0.14, Math.sin(a) * 0.55);
          g.add(rock);
        }
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.85, 8), matEmber);
        flame.position.y = 0.45;
        g.add(flame);
        break;
      }
      case 'hearth': {
        // Angheethi (Pal Cooking Stove): round stone brazier + glowing embers + iron tripod + simmering cauldron
        const ironMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 });
        const clayMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.82 });
        const coalBed = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, 0.34, 14), matEmber);
        coalBed.position.y = 0.32;
        const rimBase = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.08, 0.42, 16), clayMat);
        rimBase.position.y = 0.21;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), matStone);
          rock.position.set(Math.cos(a) * 0.92, 0.22, Math.sin(a) * 0.92);
          g.add(rock);
        }
        const grate = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.055, 8, 20), ironMat);
        grate.rotation.x = Math.PI / 2;
        grate.position.y = 0.58;
        // Tripod legs rising over embers
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + 0.35;
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.65, 8), ironMat);
          leg.position.set(Math.cos(a) * 0.56, 0.92, Math.sin(a) * 0.56);
          leg.rotation.z = Math.cos(a) * 0.34;
          leg.rotation.x = -Math.sin(a) * 0.34;
          g.add(leg);
        }
        const cauldron = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), ironMat);
        cauldron.scale.set(1, 0.82, 1);
        cauldron.position.y = 0.86;
        const stewTop = new THREE.Mesh(
          new THREE.CylinderGeometry(0.36, 0.36, 0.08, 12),
          isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.4, roughness: 0.35 })
        );
        stewTop.position.y = 1.15;
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.55, 8), matEmber);
        flame.position.y = 0.58;
        g.add(rimBase, coalBed, grate, cauldron, stewTop, flame);
        break;
      }
      case 'feed_box': {
        // Woven fruit basket from Screenshot 1
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.65, 0.52, 14), matWood);
        bowl.position.y = 0.26;
        g.add(bowl);
        const fruitColors = [0xef4444, 0xfacc15, 0x22c55e, 0xf97316, 0xa855f7];
        for (let f = 0; f < 9; f++) {
          const a = (f / 9) * Math.PI * 2;
          const r = f % 2 === 0 ? 0.35 : 0.15;
          const fMat = isPreview
            ? this.previewMat
            : new THREE.MeshStandardMaterial({ color: fruitColors[f % fruitColors.length], roughness: 0.4 });
          const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), fMat);
          fruit.position.set(Math.cos(a) * r, 0.54 + (f % 2) * 0.08, Math.sin(a) * r);
          g.add(fruit);
        }
        break;
      }
      case 'berry_farm': {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.32, 2.8), matWood);
        frame.position.y = 0.16;
        const soil = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 0.36, 2.4),
          isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.95 })
        );
        soil.position.y = 0.18;
        g.add(frame, soil);
        const bushMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 });
        [-0.6, 0.6].forEach((bx) => {
          [-0.6, 0.6].forEach((bz) => {
            const bush = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), bushMat);
            bush.position.set(bx, 0.55, bz);
            g.add(bush);
          });
        });
        break;
      }
      case 'logging_site': {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 2.8), matWood);
        pad.position.y = 0.125;
        g.add(pad);
        for (let l = 0; l < 4; l++) {
          const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 2.2, 8), matWood);
          log.rotation.z = Math.PI / 2;
          log.position.set(0, 0.45 + Math.floor(l / 2) * 0.4, (l % 2 === 0 ? -0.4 : 0.4));
          g.add(log);
        }
        break;
      }
      case 'quarry': {
        // Stone Quarry mining pit from Screenshot 2
        const rim = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.28, 3.0), matWood);
        rim.position.y = 0.14;
        g.add(rim);
        const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), matStone);
        b1.scale.set(1.2, 0.9, 1.0);
        b1.position.set(-0.35, 0.72, 0.2);
        const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 0), matStone);
        b2.position.set(0.58, 0.62, -0.35);
        g.add(b1, b2);
        break;
      }
      case 'crusher': {
        const mill = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 1.3, 10), matStone);
        mill.position.y = 0.65;
        const gear = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.14, 8, 12), matWood);
        gear.position.y = 1.45;
        g.add(mill, gear);
        break;
      }
      case 'furnace': {
        const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.0, 2.1, 10), matStone);
        dome.position.y = 1.05;
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), matEmber);
        core.position.set(0, 0.65, 0.58);
        g.add(dome, core);
        break;
      }
      case 'turret': {
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 1.1, 8), matWood);
        stand.position.y = 0.55;
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.2, 8), matStone);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, 1.25, 0.2);
        const bow = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 12, Math.PI), matCyan);
        bow.rotation.x = Math.PI / 2;
        bow.position.set(0, 1.25, 0.45);
        g.add(stand, barrel, bow);
        break;
      }
      case 'sauna': {
        // Waterfall Hot Spring with stepped stone rim, cascade boulder & turquoise pool
        const basaltMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
        const slateTile = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 });
        const hotWaterMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({
              color: 0x22d3ee,
              emissive: 0x0891b2,
              emissiveIntensity: 0.42,
              roughness: 0.14,
              transparent: true,
              opacity: 0.88,
            });
        const foamMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({
              color: 0xe0f2fe,
              emissive: 0x67e8f9,
              emissiveIntensity: 0.55,
              roughness: 0.2,
              transparent: true,
              opacity: 0.82,
            });
        const terrace = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 3.4), slateTile);
        terrace.position.y = 0.11;
        g.add(terrace);
        for (let st = 0; st < 2; st++) {
          const step = new THREE.Mesh(new THREE.BoxGeometry(1.7 - st * 0.2, 0.16, 0.42), basaltMat);
          step.position.set(0, 0.16 + st * 0.14, 1.62 - st * 0.28);
          g.add(step);
        }
        for (let r = 0; r < 10; r++) {
          const a = (r / 10) * Math.PI * 2;
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42 + (r % 3) * 0.08, 0), basaltMat);
          rock.scale.set(1.25, 0.72, 1.05);
          rock.position.set(Math.cos(a) * 1.28, 0.36, Math.sin(a) * 1.28);
          g.add(rock);
        }
        const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.15, 0.24, 20), hotWaterMat);
        pool.position.y = 0.3;
        g.add(pool);
        // Back-left waterfall rock tower + pouring water stream
        const wfRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.86, 1), basaltMat);
        wfRock.scale.set(1.05, 1.35, 0.92);
        wfRock.position.set(-0.92, 0.98, -0.92);
        const spout = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.62), slateTile);
        spout.rotation.y = Math.PI / 4;
        spout.position.set(-0.62, 1.32, -0.62);
        const cascade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.98, 0.12), foamMat);
        cascade.rotation.y = Math.PI / 4;
        cascade.rotation.x = 0.24;
        cascade.position.set(-0.48, 0.82, -0.48);
        const splashRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 8, 16), foamMat);
        splashRing.rotation.x = Math.PI / 2;
        splashRing.position.set(-0.36, 0.44, -0.36);
        const blossomMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.72 });
        const leafMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });
        [
          [1.15, 0.56, 0.95],
          [-1.18, 0.52, 0.85],
        ].forEach(([bx, by, bz], idx) => {
          const bush = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 7), leafMat);
          bush.position.set(bx, by, bz);
          const fl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 6), blossomMat);
          fl.position.set(bx + (idx === 0 ? -0.1 : 0.1), by + 0.16, bz);
          g.add(bush, fl);
        });
        g.add(wfRock, spout, cascade, splashRing);
        break;
      }
      case 'chest': {
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.78, 0.9), matWood);
        box.position.y = 0.39;
        const band = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.12, 0.92), matStone);
        band.position.y = 0.55;
        g.add(box, band);
        break;
      }
      case 'pal_bed': {
        const straw = new THREE.Mesh(
          new THREE.CylinderGeometry(0.85, 0.92, 0.28, 14),
          isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.95 })
        );
        straw.position.y = 0.14;
        g.add(straw);
        break;
      }
      case 'pal_shell_bed': {
        // Sleek white translucent glass sleeping pod that opens up, lets the Pal sit inside & tuck its head down, then closes so you can see it sleeping
        const baseWhiteMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({
              color: 0xf8fafc,
              emissive: 0xe2e8f0,
              emissiveIntensity: 0.14,
              roughness: 0.24,
              metalness: 0.18,
            });
        const whiteGlassMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({
              color: 0xffffff,
              emissive: 0xf1f5f9,
              emissiveIntensity: 0.2,
              transparent: true,
              opacity: 0.34,
              roughness: 0.08,
              metalness: 0.12,
              depthWrite: false,
            });
        const glassRibMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({
              color: 0xffffff,
              emissive: 0xf8fafc,
              emissiveIntensity: 0.22,
              roughness: 0.2,
              metalness: 0.3,
            });
        const pearlTrim = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({
              color: 0xfef3c7,
              emissive: 0xf59e0b,
              emissiveIntensity: 0.22,
              roughness: 0.28,
              metalness: 0.45,
            });
        const cushionMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({
              color: 0xfb7185,
              emissive: 0x9f1239,
              emissiveIntensity: 0.16,
              roughness: 0.88,
            });
        const glowOrbMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({
              color: 0xfef9c3,
              emissive: 0xfacc15,
              emissiveIntensity: 0.9,
              roughness: 0.15,
            });
        const softGlowRingMat = isPreview
          ? this.previewMat
          : new THREE.MeshBasicMaterial({
              color: 0xffffff,
              transparent: true,
              opacity: 0.65,
            });
        const cradleWood = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x5c3415, roughness: 0.72 });

        // Sturdy driftwood cradle base
        const cradle = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.74, 0.22, 24), cradleWood);
        cradle.position.y = 0.11;
        g.add(cradle);

        // Lower pearl-white pod bowl
        const lowerBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.38, 0.34, 24), baseWhiteMat);
        lowerBowl.position.y = 0.32;
        g.add(lowerBowl);

        const rimRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.085, 10, 32), pearlTrim);
        rimRing.rotation.x = Math.PI / 2;
        rimRing.position.y = 0.48;
        g.add(rimRing);

        // Plush glowing velvet mattress cushion inside the pod (top surface ~y=0.57)
        const cushion = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.36, 0.26, 24), cushionMat);
        cushion.position.set(0, 0.44, 0);
        g.add(cushion);

        // Subtle white night-light halo around the cushion so the sleeping Pal stays clearly visible inside
        const innerGlow = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.035, 8, 32), softGlowRingMat);
        innerGlow.rotation.x = Math.PI / 2;
        innerGlow.position.set(0, 0.57, 0);
        g.add(innerGlow);

        const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 10), baseWhiteMat);
        pillow.scale.set(1.35, 0.36, 0.78);
        pillow.position.set(0, 0.62, -0.66);
        g.add(pillow);

        // Cute front entry step cushion
        const step = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 0.44), baseWhiteMat);
        step.position.set(0, 0.14, 1.52);
        g.add(step);

        // Rear hinge mount
        const hingeBar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 10), glassRibMat);
        hingeBar.rotation.z = Math.PI / 2;
        hingeBar.position.set(0, 0.48, -1.42);
        g.add(hingeBar);

        // Hinged translucent WHITE GLASS dome centered directly over the cushion when closed (rotation.x = 0)
        const canopyGroup = new THREE.Group();
        canopyGroup.name = 'shellGlassPivot';
        canopyGroup.position.set(0, 0.48, -1.42);
        canopyGroup.rotation.x = 0;

        const glassDome = new THREE.Mesh(
          new THREE.SphereGeometry(1.48, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
          whiteGlassMat
        );
        glassDome.scale.set(1.0, 1.06, 1.0);
        glassDome.position.set(0, 0, 1.42);
        glassDome.renderOrder = 6;
        canopyGroup.add(glassDome);

        // Glossy white bottom lip ring framing the glass edge so opening/closing is unmistakable
        const glassLip = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.065, 10, 32), glassRibMat);
        glassLip.rotation.x = Math.PI / 2;
        glassLip.position.set(0, 0.01, 1.42);
        canopyGroup.add(glassLip);

        // 3 delicate white glass frame arcs (front-to-back & side-to-side) so you can see cleanly inside
        const arcLeftRight = new THREE.Mesh(new THREE.TorusGeometry(1.485, 0.032, 8, 28, Math.PI), glassRibMat);
        arcLeftRight.scale.set(1.0, 1.06, 1.0);
        arcLeftRight.position.set(0, 0, 1.42);
        canopyGroup.add(arcLeftRight);

        const arcFrontBack = new THREE.Mesh(new THREE.TorusGeometry(1.485, 0.028, 8, 28, Math.PI), glassRibMat);
        arcFrontBack.rotation.y = Math.PI / 2;
        arcFrontBack.scale.set(1.0, 1.06, 1.0);
        arcFrontBack.position.set(0, 0, 1.42);
        canopyGroup.add(arcFrontBack);

        // Small glowing top pearl finial crest on the glass dome
        const pearlOrb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), glowOrbMat);
        pearlOrb.position.set(0, 1.62, 1.42);
        canopyGroup.add(pearlOrb);

        const pearlRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 8, 18), pearlTrim);
        pearlRing.position.set(0, 1.57, 1.42);
        pearlRing.rotation.x = Math.PI / 2;
        canopyGroup.add(pearlRing);

        g.add(canopyGroup);

        // Decorative twin shell side pearls
        [-1.44, 1.44].forEach((sx) => {
          const sidePearl = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), glowOrbMat);
          sidePearl.position.set(sx, 0.62, 0.35);
          g.add(sidePearl);
        });
        break;
      }
      case 'egg_incubator': {
        // Ornate Egg Incubator Machine matching user screenshot
        const matBronze = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.55, metalness: 0.35 });
        const matGold = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({
              color: 0xeab308,
              emissive: 0x92400e,
              emissiveIntensity: 0.2,
              roughness: 0.25,
              metalness: 0.72,
            });
        const matCushion = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x9d174d, roughness: 0.85 });

        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.88, 0.46, 16), matBronze);
        plinth.position.y = 0.23;
        const goldCollar = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.075, 10, 24), matGold);
        goldCollar.rotation.x = Math.PI / 2;
        goldCollar.position.y = 0.48;

        const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.64, 0.16, 16), matCushion);
        cushion.position.y = 0.56;

        const warmRing = new THREE.Mesh(new THREE.TorusGeometry(0.59, 0.045, 8, 22), matEmber);
        warmRing.rotation.x = Math.PI / 2;
        warmRing.position.y = 0.52;

        // Glass dome with depthWrite: false so inner striped egg stays crisp
        const domeMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({
              color: 0xe0f2fe,
              transparent: true,
              opacity: 0.28,
              roughness: 0.08,
              metalness: 0.15,
              depthWrite: false,
            });
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(0.66, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.68),
          domeMat
        );
        dome.scale.set(1, 1.32, 1);
        dome.position.y = 0.58;

        const topCap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.28, 12), matGold);
        topCap.position.y = 1.54;

        // Striped Egg Group inside the glass dome (shown when an egg is placed)
        const cradleEgg = new THREE.Group();
        cradleEgg.name = 'cradleEgg';
        cradleEgg.position.y = 0.96;
        cradleEgg.visible = isPreview;

        const eggBaseMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.35 });
        const eggStripeMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.35 });
        const eggWhiteMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0xfff1f2, roughness: 0.35 });

        const eggBody = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), eggBaseMat);
        eggBody.name = 'eggBody';
        eggBody.scale.set(0.88, 1.24, 0.88);
        cradleEgg.add(eggBody);

        const midStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.295, 0.14, 16), eggStripeMat);
        midStripe.name = 'eggStripe';
        midStripe.position.y = -0.02;
        cradleEgg.add(midStripe);

        const topStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.27, 0.11, 16), eggWhiteMat);
        topStripe.position.y = 0.14;
        cradleEgg.add(topStripe);

        g.add(plinth, goldCollar, cushion, warmRing, dome, topCap, cradleEgg);
        break;
      }
      case 'breeding_farm': {
        // 3x Larger Grand Breeding Ranch (~13m x 13m) with 2 dedicated Pal seating nests + central egg cradle + cake box!
        const S = 3.0;
        const strawMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.95 });
        const grassMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.92 });
        const cushionMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.88 });
        const eggWarmMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.45 });
        const eggPinkMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.45 });
        const eggSkyMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.45 });

        const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.35 * S, 2.48 * S, 0.22, 28), grassMat);
        pad.position.y = 0.11;
        g.add(pad);

        // TWO spacious straw seating nests inside the 3x ranch for Parent A (-3.4) and Parent B (+3.4)
        [-3.4, 3.4].forEach((sx) => {
          const spotRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.34, 8, 22), strawMat);
          spotRing.rotation.x = Math.PI / 2;
          spotRing.position.set(sx, 0.34, -0.4);
          const spotBed = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.52, 0.22, 18), cushionMat);
          spotBed.position.set(sx, 0.24, -0.4);
          g.add(spotRing, spotBed);
        });

        // Central woven straw breeding egg cradle
        const nestRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.32, 8, 20), strawMat);
        nestRing.rotation.x = Math.PI / 2;
        nestRing.position.set(0, 0.32, 2.2);
        const nestBed = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.4, 0.2, 16), strawMat);
        nestBed.position.set(0, 0.24, 2.2);
        g.add(nestRing, nestBed);

        // Cozy display eggs inside the central cradle
        [
          { x: -0.45, z: 2.35, mat: eggPinkMat },
          { x: 0.48, z: 2.32, mat: eggWarmMat },
          { x: 0.0, z: 1.82, mat: eggSkyMat },
        ].forEach((eSpec) => {
          const egg = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), eSpec.mat);
          egg.scale.set(0.85, 1.24, 0.85);
          egg.position.set(eSpec.x, 0.56, eSpec.z);
          g.add(egg);
        });

        // Breeding Cake Feed Box at back center
        const cakeBox = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 1.2), matWood);
        cakeBox.position.set(0, 0.48, -4.6);
        g.add(cakeBox);

        // 3x Timber pasture fence posts + perimeter rails (wide front entrance along +Z)
        const half = 2.1 * S; // 6.3m half-width => 12.6m x 12.6m ranch!
        const postGeo = new THREE.CylinderGeometry(0.18, 0.2, 2.1, 8);
        const corners: [number, number][] = [
          [-half, -half],
          [-half * 0.5, -half],
          [0, -half],
          [half * 0.5, -half],
          [half, -half],
          [-half, -half * 0.5],
          [half, -half * 0.5],
          [-half, 0],
          [half, 0],
          [-half, half * 0.5],
          [half, half * 0.5],
          [-half, half],
          [half, half],
          [-2.6, half],
          [2.6, half],
        ];
        corners.forEach(([px, pz]) => {
          const post = new THREE.Mesh(postGeo, matWood);
          post.position.set(px, 1.05, pz);
          g.add(post);
        });
        [0.72, 1.52].forEach((ry) => {
          const backRail = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.16, 0.16), matWood);
          backRail.position.set(0, ry, -half);
          const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, half * 2), matWood);
          leftRail.position.set(-half, ry, 0);
          const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, half * 2), matWood);
          rightRail.position.set(half, ry, 0);
          const frontW = half - 2.6;
          const frontRailL = new THREE.Mesh(new THREE.BoxGeometry(frontW, 0.16, 0.16), matWood);
          frontRailL.position.set(-2.6 - frontW * 0.5, ry, half);
          const frontRailR = new THREE.Mesh(new THREE.BoxGeometry(frontW, 0.16, 0.16), matWood);
          frontRailR.position.set(2.6 + frontW * 0.5, ry, half);
          g.add(backRail, leftRail, rightRail, frontRailL, frontRailR);
        });
        // Ranch entrance archway beam
        const archTop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 0.34), matWood);
        archTop.position.set(0, 3.6, half);
        [-2.6, 2.6].forEach((ax) => {
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 3.6, 8), matWood);
          pillar.position.set(ax, 1.8, half);
          g.add(pillar);
        });
        g.add(archTop);
        break;
      }
      case 'wooden_fence': {
        [-HALF_GRID, 0, HALF_GRID].forEach((px) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.45, 0.28), matWood);
          post.position.set(px, 0.725, 0);
          g.add(post);
        });
        [0.52, 1.08].forEach((ry) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.22, 0.18, 0.14), matWood);
          rail.position.set(0, ry, 0);
          g.add(rail);
        });
        break;
      }
      case 'fence_gate': {
        const timberTrim = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.76 });
        const ironMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 });
        const gatePlankMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x8b4a1e, roughness: 0.78 });

        // Outer fence posts aligned seamlessly with wooden_fence (±HALF_GRID) + inner gate jamb posts (±1.08)
        [-HALF_GRID, HALF_GRID].forEach((px) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.45, 0.28), matWood);
          post.position.set(px, 0.725, 0);
          g.add(post);
        });
        [-1.08, 1.08].forEach((px) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.56, 0.28), timberTrim);
          post.position.set(px, 0.78, 0);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.36), timberTrim);
          cap.position.set(px, 1.58, 0);
          g.add(post, cap);
        });
        // Short flanking rails matching exact wooden_fence rail heights (0.52 & 1.08)
        [-1.67, 1.67].forEach((wx) => {
          [0.52, 1.08].forEach((ry) => {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.18, 0.14), matWood);
            rail.position.set(wx, ry, 0);
            g.add(rail);
          });
        });

        // Swinging fence-level gate leaf pivoted from the left inner post
        const doorPivot = new THREE.Group();
        doorPivot.name = 'doorPivot';
        doorPivot.position.set(-0.96, 0, 0);
        // Bottom & top crossbars
        [0.42, 1.08].forEach((ry) => {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.16, 0.12), timberTrim);
          bar.position.set(0.95, ry, 0);
          doorPivot.add(bar);
        });
        // Vertical pickets matching fence height
        for (let i = 0; i < 6; i++) {
          const px = 0.2 + i * 0.3;
          const picket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.24, 0.09), gatePlankMat);
          picket.position.set(px, 0.74, 0);
          doorPivot.add(picket);
        }
        // Diagonal timber brace
        const diag = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.13, 0.14), timberTrim);
        diag.position.set(0.95, 0.75, 0);
        diag.rotation.z = 0.34;
        doorPivot.add(diag);
        // Iron hinges (left) + latch handle (right)
        [0.42, 1.08].forEach((hy) => {
          const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.16), ironMat);
          hinge.position.set(0.08, hy, 0);
          doorPivot.add(hinge);
        });
        const latch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.2), ironMat);
        latch.position.set(1.8, 0.96, 0);
        doorPivot.add(latch);

        if (doorOpen) {
          doorPivot.rotation.y = -Math.PI * 0.48;
        }
        g.add(doorPivot);
        break;
      }
      case 'wooden_bed': {
        const darkOak = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x6b3e1b, roughness: 0.65 });
        const sheetMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.88 });
        const quiltMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.85 });
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.22, 2.2), darkOak);
        frame.position.y = 0.28;
        [
          [-0.72, -1.0],
          [0.72, -1.0],
          [-0.72, 1.0],
          [0.72, 1.0],
        ].forEach(([lx, lz]) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.34, 8), darkOak);
          leg.position.set(lx, 0.17, lz);
          g.add(leg);
        });
        const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.88, 0.12), darkOak);
        headboard.position.set(0, 0.68, -1.05);
        const footboard = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.45, 0.1), darkOak);
        footboard.position.set(0, 0.42, 1.05);
        const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.22, 2.0), sheetMat);
        mattress.position.set(0, 0.48, 0);
        const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.12, 1.32), quiltMat);
        blanket.position.set(0, 0.56, 0.34);
        const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.42), sheetMat);
        pillow.position.set(0, 0.64, -0.74);
        g.add(frame, headboard, footboard, mattress, blanket, pillow);
        break;
      }
      case 'luxury_bed': {
        const walnut = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.52, metalness: 0.1 });
        const creamMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.86 });
        const crimsonMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.82 });
        const brassMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.26, metalness: 0.8 });
        const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.26, 2.4), walnut);
        base.position.y = 0.24;
        [
          [-1.06, -1.1],
          [1.06, -1.1],
          [-1.06, 1.1],
          [1.06, 1.1],
        ].forEach(([lx, lz]) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.26, 10), brassMat);
          post.position.set(lx, 0.13, lz);
          g.add(post);
        });
        const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.28, 0.16), walnut);
        headboard.position.set(0, 0.78, -1.14);
        const cushionBack = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.96, 0.08), crimsonMat);
        cushionBack.position.set(0, 0.84, -1.04);
        [-1.12, 1.12].forEach((px) => {
          const finial = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), brassMat);
          finial.position.set(px, 1.46, -1.14);
          g.add(finial);
        });
        const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.3, 2.2), creamMat);
        mattress.position.set(0, 0.5, 0);
        const comforter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.44), crimsonMat);
        comforter.position.set(0, 0.61, 0.38);
        const goldRunner = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.04, 0.36), brassMat);
        goldRunner.position.set(0, 0.69, 0.72);
        [-0.56, 0.56].forEach((px) => {
          const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 0.44), creamMat);
          pillow.position.set(px, 0.72, -0.78);
          g.add(pillow);
        });
        g.add(base, headboard, cushionBack, mattress, comforter, goldRunner);
        break;
      }
      case 'drawer_chest': {
        const walnut = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.58 });
        const frontOak = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.52 });
        const brass = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.26, metalness: 0.82 });
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.06, 0.68), walnut);
        body.position.y = 0.56;
        const topTrim = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 0.74), walnut);
        topTrim.position.y = 1.12;
        [0.24, 0.56, 0.88].forEach((dy) => {
          const drawer = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.25, 0.06), frontOak);
          drawer.position.set(0, dy, 0.35);
          const pull = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.06), brass);
          pull.position.set(0, dy, 0.39);
          g.add(drawer, pull);
        });
        g.add(body, topTrim);
        break;
      }
      case 'nightstand': {
        const oak = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 });
        const drawerFront = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.55 });
        const brass = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.8 });
        const shadeMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({
              color: 0xfef3c7,
              emissive: 0xf59e0b,
              emissiveIntensity: 0.75,
              roughness: 0.45,
            });
        const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.62), oak);
        cabinet.position.y = 0.36;
        const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.05), drawerFront);
        drawer.position.set(0, 0.5, 0.32);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), brass);
        knob.position.set(0, 0.5, 0.36);
        const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.24, 8), brass);
        lampStem.position.set(0, 0.82, 0);
        const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.24, 12), shadeMat);
        lampShade.position.set(0, 1.02, 0);
        g.add(cabinet, drawer, knob, lampStem, lampShade);
        break;
      }
      case 'wardrobe': {
        const darkWood = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.6 });
        const doorWood = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.52 });
        const brass = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.82 });
        const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.15, 0.76), darkWood);
        cabinet.position.y = 1.1;
        const crown = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 0.84), darkWood);
        crown.position.y = 2.22;
        [-0.38, 0.38].forEach((dx, idx) => {
          const door = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.88, 0.06), doorWood);
          door.position.set(dx, 1.12, 0.39);
          const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), brass);
          knob.position.set(idx === 0 ? -0.1 : 0.1, 1.1, 0.44);
          g.add(door, knob);
        });
        g.add(cabinet, crown);
        break;
      }
      case 'bookshelf': {
        const frameMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x6b3e1b, roughness: 0.68 });
        const back = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.1, 0.12), frameMat);
        back.position.set(0, 1.05, -0.22);
        [-0.75, 0.75].forEach((sx) => {
          const side = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.1, 0.56), frameMat);
          side.position.set(sx, 1.05, 0);
          g.add(side);
        });
        [0.12, 0.72, 1.32, 2.05].forEach((sy) => {
          const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.08, 0.56), frameMat);
          shelf.position.set(0, sy, 0);
          g.add(shelf);
        });
        const bookPalette = [0xef4444, 0x3b82f6, 0x22c55e, 0xeab308, 0xa855f7];
        [0.76, 1.36].forEach((by, row) => {
          for (let b = 0; b < 5; b++) {
            const bMat = isPreview
              ? this.previewMat
              : new THREE.MeshStandardMaterial({ color: bookPalette[(b + row * 2) % bookPalette.length], roughness: 0.75 });
            const book = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36 + (b % 2) * 0.08, 0.32), bMat);
            book.position.set(-0.48 + b * 0.24, by + 0.2, 0.02);
            g.add(book);
          }
        });
        g.add(back);
        break;
      }
      case 'sofa': {
        const fabricMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.88 });
        const cushionMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.85 });
        const baseWood = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.6 });
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.22, 0.92), baseWood);
        plinth.position.y = 0.14;
        const backRest = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.68, 0.24), fabricMat);
        backRest.position.set(0, 0.58, -0.34);
        [-1.02, 1.02].forEach((ax) => {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.92), fabricMat);
          arm.position.set(ax, 0.46, 0);
          g.add(arm);
        });
        [-0.58, 0, 0.58].forEach((cx) => {
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.68), cushionMat);
          seat.position.set(cx, 0.34, 0.08);
          g.add(seat);
        });
        g.add(plinth, backRest);
        break;
      }
      case 'dining_table': {
        const oak = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.52 });
        const plateMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
        const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 1.2), oak);
        top.position.y = 0.82;
        [
          [-0.78, -0.45],
          [0.78, -0.45],
          [-0.78, 0.45],
          [0.78, 0.45],
        ].forEach(([lx, lz]) => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), oak);
          leg.position.set(lx, 0.4, lz);
          g.add(leg);
        });
        [-0.48, 0.48].forEach((px) => {
          const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.03, 12), plateMat);
          plate.position.set(px, 0.88, 0);
          g.add(plate);
        });
        [-0.95, 0.95].forEach((cz) => {
          const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.46), oak);
          chairSeat.position.set(0, 0.48, cz);
          const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.08), oak);
          chairBack.position.set(0, 0.74, cz + (cz > 0 ? 0.2 : -0.2));
          g.add(chairSeat, chairBack);
        });
        g.add(top);
        break;
      }
      case 'kitchen_stove': {
        const steelMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.68 });
        const counterMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.35 });
        const cabinetMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
        const base = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.88, 0.82), cabinetMat);
        base.position.y = 0.44;
        const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.88), counterMat);
        counterTop.position.y = 0.92;
        const ovenDoor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.06), steelMat);
        ovenDoor.position.set(-0.52, 0.45, 0.42);
        const ovenGlow = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.02), matEmber);
        ovenGlow.position.set(-0.52, 0.48, 0.46);
        [-0.7, -0.34].forEach((bx) => {
          const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 12), counterMat);
          burner.position.set(bx, 0.98, 0);
          g.add(burner);
        });
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.2, 12), steelMat);
        pot.position.set(-0.7, 1.09, 0);
        const sinkBasin = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.52), steelMat);
        sinkBasin.position.set(0.55, 0.97, 0);
        const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 8), steelMat);
        faucet.position.set(0.55, 1.1, -0.22);
        g.add(base, counterTop, ovenDoor, ovenGlow, pot, sinkBasin, faucet);
        break;
      }
      case 'study_desk': {
        const oak = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.55 });
        const paperMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });
        const lampGlow = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({
              color: 0xfef08a,
              emissive: 0xf59e0b,
              emissiveIntensity: 0.8,
              roughness: 0.4,
            });
        const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 0.8), oak);
        deskTop.position.y = 0.78;
        const drawerPed = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.74, 0.74), oak);
        drawerPed.position.set(-0.58, 0.37, 0);
        [-0.36, 0.36].forEach((lz) => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), oak);
          leg.position.set(0.76, 0.37, lz);
          g.add(leg);
        });
        const book = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.3), paperMat);
        book.position.set(0.1, 0.85, 0.05);
        const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 10), lampGlow);
        lampShade.position.set(-0.55, 1.08, -0.2);
        const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.46), oak);
        chairSeat.position.set(0.15, 0.46, 0.68);
        g.add(deskTop, drawerPed, book, lampShade, chairSeat);
        break;
      }
      case 'lantern_post': {
        const ironMat = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.72 });
        const bulbMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({
              color: 0xfef9c3,
              emissive: 0xfbbf24,
              emissiveIntensity: 1.0,
              roughness: 0.2,
            });
        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.26, 8), matStone);
        plinth.position.y = 0.13;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.35, 8), ironMat);
        pole.position.y = 1.42;
        const lanternBox = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.38, 6), bulbMat);
        lanternBox.position.y = 2.7;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.22, 6), ironMat);
        cap.position.y = 2.98;
        g.add(plinth, pole, lanternBox, cap);
        break;
      }
      case 'wood_dock': {
        const timberDark = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.84 });
        const deck = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.2, 0.34, GRID + 0.2), matWood);
        deck.position.y = 0.28;
        g.add(deck);
        [-1.6, 0, 1.6].forEach((jz) => {
          const joist = new THREE.Mesh(new THREE.BoxGeometry(GRID + 0.14, 0.22, 0.24), timberDark);
          joist.position.set(0, 0.06, jz);
          g.add(joist);
        });
        [
          [-1.96, -1.96],
          [1.96, -1.96],
          [-1.96, 1.96],
          [1.96, 1.96],
        ].forEach(([px, pz]) => {
          const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 3.8, 8), timberDark);
          stilt.position.set(px, -1.65, pz);
          const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.52, 8), timberDark);
          bollard.position.set(px, 0.68, pz);
          g.add(stilt, bollard);
        });
        break;
      }
      case 'stone_pillar': {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.36, 1.02), matStone);
        plinth.position.y = 0.18;
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, WALL_H - 0.72, 12), matStone);
        shaft.position.y = WALL_H * 0.5;
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 8, 14), matStone);
        collar.rotation.x = Math.PI / 2;
        collar.position.y = WALL_H - 0.42;
        const capital = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.34, 1.06), matStone);
        capital.position.y = WALL_H - 0.17;
        g.add(plinth, shaft, collar, capital);
        break;
      }
      case 'shrine_roof': {
        // Grand double-tier upturned Pagoda Roof with coffered ceiling, curved hip ridges, corner flying eaves & gold bells
        const darkSlate = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.12 });
        const slateTrim = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.68 });
        const timberTrim = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.78 });
        const innerPlank = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x8b5a34, roughness: 0.84 });
        const goldCap = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.8 });
        const vermilion = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });

        // Coffered interior ceiling + vermilion border beams
        const ceiling = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.12, 3.26), innerPlank);
        ceiling.position.y = 0.06;
        g.add(ceiling);
        [-1.56, 1.56].forEach((p) => {
          const bx = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.14, 0.14), vermilion);
          bx.position.set(0, 0.03, p);
          const bz = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 3.32), vermilion);
          bz.position.set(p, 0.03, 0);
          g.add(bx, bz);
        });
        [-0.75, 0, 0.75].forEach((o) => {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.07, 0.08), timberTrim);
          rib.position.set(0, -0.02, o);
          g.add(rib);
        });

        // Lower flared pagoda tier + upturned fascia skirt
        const tier1 = new THREE.Mesh(new THREE.ConeGeometry(3.05, 0.88, 4), darkSlate);
        tier1.rotation.y = Math.PI / 4;
        tier1.position.y = 0.55;
        const skirtTrim = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.09, 4.15), slateTrim);
        skirtTrim.position.y = 0.15;
        const goldBand = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.07, 2.85), goldCap);
        goldBand.position.y = 0.84;

        // Upper steep pagoda tier
        const tier2 = new THREE.Mesh(new THREE.ConeGeometry(1.92, 0.9, 4), darkSlate);
        tier2.rotation.y = Math.PI / 4;
        tier2.position.y = 1.24;

        // Corner flying-eave ridges + hanging bronze wind bells
        const corners: [number, number][] = [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ];
        corners.forEach(([sx, sz]) => {
          const eaveTip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.92), slateTrim);
          eaveTip.position.set(sx * 1.92, 0.3, sz * 1.92);
          eaveTip.rotation.y = Math.atan2(sx, sz);
          eaveTip.rotation.x = -0.35;
          const cap = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 5), goldCap);
          cap.position.set(sx * 2.18, 0.45, sz * 2.18);
          const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.14, 8), goldCap);
          bell.position.set(sx * 2.02, 0.06, sz * 2.02);
          g.add(eaveTip, cap, bell);
        });

        // Sculpted main ridge beam + dragon-tail upturned ends + tiered gold spire finial
        const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.2, 0.26), timberTrim);
        ridge.position.y = 1.68;
        [-0.96, 0.96].forEach((rx) => {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 6), goldCap);
          horn.position.set(rx, 1.84, 0);
          horn.rotation.z = rx < 0 ? 0.38 : -0.38;
          g.add(horn);
        });
        const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 0.22, 8), goldCap);
        spireBase.position.y = 1.82;
        const spireRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 12), goldCap);
        spireRing.rotation.x = Math.PI / 2;
        spireRing.position.y = 2.0;
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), goldCap);
        finial.position.y = 2.16;
        g.add(tier1, skirtTrim, goldBand, tier2, ridge, spireBase, spireRing, finial);
        break;
      }
      case 'torii_gate': {
        const vermilion = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.52 });
        const darkCap = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.68 });
        const plaqueGold = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.7 });
        [-1.42, 1.42].forEach((px) => {
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.58, 12), matStone);
          base.position.set(px, 0.29, 0);
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 3.65, 14), vermilion);
          col.position.set(px * 0.98, 2.15, 0);
          col.rotation.z = px < 0 ? -0.025 : 0.025;
          g.add(base, col);
        });
        const nuki = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.28, 0.22), vermilion);
        nuki.position.set(0, 3.12, 0);
        const kasagi = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.32, 0.42), vermilion);
        kasagi.position.set(0, 3.92, 0);
        const topTile = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.16, 0.48), darkCap);
        topTile.position.set(0, 4.12, 0);
        const gakuzuka = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.26), darkCap);
        gakuzuka.position.set(0, 3.52, 0);
        const plaqueTrim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.46, 0.28), plaqueGold);
        plaqueTrim.position.set(0, 3.52, 0);
        g.add(nuki, kasagi, topTile, gakuzuka, plaqueTrim);
        break;
      }
    }

    if (!useHoloStyle) {
      g.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.castShadow = true;
          c.receiveShadow = true;
        }
      });
    } else {
      // Holographic blueprint wireframe edge lines (and preview snap ring/arrow only during placement preview)
      const wireMat = isPreview ? this.previewWireMat : this.hologramWireMat;
      const meshesToOutline: THREE.Mesh[] = [];
      g.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          const m = c as THREE.Mesh;
          if (isHologram && !isPreview) {
            m.material = this.hologramMat;
          }
          meshesToOutline.push(m);
        }
      });
      meshesToOutline.forEach((m) => {
        const edges = new THREE.EdgesGeometry(m.geometry, 26);
        const line = new THREE.LineSegments(edges, wireMat);
        m.add(line);
      });

      if (isPreview) {
        const snapPad = new THREE.Mesh(
          new THREE.RingGeometry(1.15, 1.32, 32),
          this.previewMat
        );
        snapPad.rotation.x = -Math.PI / 2;
        snapPad.position.y = 0.04;
        this.previewSnapRing = snapPad;
        g.add(snapPad);

        const arrowGeo = new THREE.ConeGeometry(0.22, 0.48, 3);
        arrowGeo.rotateX(Math.PI / 2);
        const arrow = new THREE.Mesh(
          arrowGeo,
          new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.88 })
        );
        arrow.position.set(0, 0.12, 1.65);
        g.add(arrow);
      }
    }

    return g;
  }

  public flipPreview() {
    this.previewRotY += Math.PI;
  }

  public getDemolishCandidate(playerPos: THREE.Vector3, cameraYaw: number): PlacedStructure | null {
    const fwdX = -Math.sin(cameraYaw);
    const fwdZ = -Math.cos(cameraYaw);
    const lookX = playerPos.x + fwdX * 4.5;
    const lookZ = playerPos.z + fwdZ * 4.5;

    let best: PlacedStructure | null = null;
    let bestScore = 3.8;
    for (const s of this.structures) {
      const horizD = Math.hypot(s.x - lookX, s.z - lookZ);
      const vertD = Math.abs(s.y + 1.0 - (playerPos.y + 1.2));
      const score = horizD + vertD * 0.45;
      if (horizD < 3.6 && score < bestScore) {
        bestScore = score;
        best = s;
      }
    }
    return best;
  }

  public updateDemolishHighlight(
    active: boolean,
    camera: THREE.Camera,
    maxDist = 28,
    accentColorHex?: string | null
  ): PlacedStructure | null {
    if (!active || this.structures.length === 0) {
      this.demolishTargetId = null;
      this.demolishHighlightGroup.visible = false;
      return null;
    }
    const fillCol = accentColorHex ? new THREE.Color(accentColorHex) : new THREE.Color(0xf43f5e);
    const wireCol = accentColorHex ? new THREE.Color(accentColorHex) : new THREE.Color(0xfb7185);
    this.demolishHighlightMat.color.copy(fillCol);
    this.demolishHighlightWireMat.color.copy(wireCol);
    const targets: THREE.Object3D[] = [];
    for (const m of this.meshes.values()) {
      if (m.visible) targets.push(m);
    }
    if (targets.length === 0) {
      this.demolishTargetId = null;
      this.demolishHighlightGroup.visible = false;
      return null;
    }
    this.raycaster.setFromCamera(this.centerNdc, camera);
    this.raycaster.far = maxDist;
    const hits = this.raycaster.intersectObjects(targets, true);
    let found: PlacedStructure | null = null;
    for (const hit of hits) {
      const id = this.findStructureIdFromObject(hit.object);
      if (!id) continue;
      const st = this.structures.find((s) => s.id === id);
      if (st) {
        found = st;
        break;
      }
    }
    if (!found) {
      this.demolishTargetId = null;
      this.demolishHighlightGroup.visible = false;
      return null;
    }
    this.demolishTargetId = found.id;
    const obj = this.meshes.get(found.id);
    if (obj) {
      obj.updateWorldMatrix(true, true);
      this.demolishTargetBox.setFromObject(obj);
      this.demolishTargetBox.expandByScalar(0.08);
      this.demolishTargetBox.getSize(this.demolishTargetSize);
      this.demolishTargetBox.getCenter(this.demolishTargetCenter);
      this.demolishHighlightGroup.position.copy(this.demolishTargetCenter);
      this.demolishHighlightGroup.scale.set(
        Math.max(0.4, this.demolishTargetSize.x),
        Math.max(0.4, this.demolishTargetSize.y),
        Math.max(0.4, this.demolishTargetSize.z)
      );
      this.demolishHighlightGroup.visible = true;
    }
    return found;
  }

  public getDemolishTarget(): PlacedStructure | null {
    if (!this.demolishTargetId) return null;
    return this.structures.find((s) => s.id === this.demolishTargetId) ?? null;
  }

  public getDemolishTargetAnchor(out: THREE.Vector3): boolean {
    if (!this.demolishTargetId || !this.demolishHighlightGroup.visible) return false;
    out.set(
      this.demolishTargetCenter.x,
      this.demolishTargetBox.max.y + 0.35,
      this.demolishTargetCenter.z
    );
    return true;
  }

  public demolishStructure(id: string, inventory: Inventory): { ok: boolean; name: string } {
    const idx = this.structures.findIndex((s) => s.id === id);
    if (idx === -1) return { ok: false, name: '' };
    const st = this.structures[idx];
    const spec = BUILD_PIECES.find((p) => p.id === st.pieceId)!;
    // Refund 75% materials
    for (const [k, v] of Object.entries(spec.cost)) {
      const refund = Math.max(1, Math.floor((v || 0) * 0.75));
      inventory[k as keyof Inventory] += refund;
    }
    this.structures.splice(idx, 1);
    const m = this.meshes.get(id);
    if (m) {
      this.group.remove(m);
      this.meshes.delete(id);
    }
    if (this.demolishTargetId === id) {
      this.demolishTargetId = null;
      this.demolishHighlightGroup.visible = false;
    }
    this.collidersDirty = true;
    this.updateTerritoryRing();
    return { ok: true, name: spec.name };
  }

  private isRoofPiece(pieceId: BuildPieceId): boolean {
    return pieceId === 'roof' || pieceId === 'flat_roof' || pieceId === 'shrine_roof';
  }

  private isEdgeWallPiece(pieceId: BuildPieceId): boolean {
    return (
      pieceId === 'small_wall' ||
      pieceId === 'wall' ||
      pieceId === 'big_wall' ||
      pieceId === 'doorway' ||
      pieceId === 'window_wall' ||
      pieceId === 'wooden_fence' ||
      pieceId === 'fence_gate'
    );
  }

  private getWallHeight(pieceId: BuildPieceId): number {
    if (pieceId === 'small_wall') return WALL_H * 0.5;
    if (pieceId === 'big_wall') return WALL_H * 2;
    if (pieceId === 'wall' || pieceId === 'doorway' || pieceId === 'window_wall' || pieceId === 'stone_pillar') {
      return WALL_H;
    }
    return 0;
  }

  private isTallWallPiece(pieceId: BuildPieceId): boolean {
    return this.getWallHeight(pieceId) > 0;
  }

  private isFloorPiece(pieceId: BuildPieceId): boolean {
    return pieceId === 'wood_foundation' || pieceId === 'stone_foundation' || pieceId === 'wood_dock';
  }

  private getWalkableTopY(s: PlacedStructure, targetX: number, targetZ: number): number | null {
    if (s.pieceId === 'stone_foundation') return s.y + 0.48;
    if (s.pieceId === 'wood_foundation' || s.pieceId === 'wood_dock') return s.y + 0.44;
    if (s.pieceId === 'flat_roof') return s.y + 0.39;
    if (s.pieceId === 'shrine_roof') return s.y + 1.15;
    if (s.pieceId === 'roof') {
      const dx = targetX - s.x;
      const dz = targetZ - s.z;
      const cosR = Math.cos(s.rotY);
      const sinR = Math.sin(s.rotY);
      const lz = dx * sinR + dz * cosR;
      const t = Math.max(0, Math.min(1, (2.35 - lz) / 4.7));
      return s.y + 0.28 + t * 1.57;
    }
    return null;
  }

  private getRotIndex(rotY: number): number {
    return ((Math.round(rotY / (Math.PI / 2)) % 4) + 4) % 4;
  }

  public flipPreview180() {
    this.previewRotY = (this.previewRotY + Math.PI) % (Math.PI * 2);
  }

  public getPreviewPromptAnchor(out: THREE.Vector3): boolean {
    if (!this.previewMesh || !this.previewMesh.visible) return false;
    const p = this.previewPiece;
    const yOff =
      p === 'big_wall'
        ? 8.25
        : p === 'torii_gate'
        ? 4.6
        : p === 'wall' ||
          p === 'doorway' ||
          p === 'window_wall' ||
          p === 'stone_pillar' ||
          p === 'palbox' ||
          p === 'stairs' ||
          p === 'lantern_post'
        ? 4.25
        : p === 'small_wall'
        ? 2.35
        : p === 'furnace' || p === 'crusher' || p === 'wardrobe' || p === 'bookshelf' || p === 'turret'
        ? 2.35
        : p === 'roof' || p === 'shrine_roof'
        ? 2.15
        : p === 'flat_roof'
        ? 0.9
        : 1.45;
    out.set(this.previewPos.x, this.previewPos.y + yOff, this.previewPos.z);
    return true;
  }

  public updatePreview(
    active: boolean,
    pieceId: BuildPieceId,
    playerPos: THREE.Vector3,
    cameraYaw: number,
    world: Archipelago,
    inventory: Inventory,
    unlockedTech: string[],
    cameraPitch = 0.25
  ) {
    if (!active) {
      if (this.previewMesh) this.previewMesh.visible = false;
      this.previewValid = false;
      this.previewInvalidReason = null;
      return;
    }

    if (this.previewPiece !== pieceId || !this.previewMesh) {
      if (this.previewMesh) this.group.remove(this.previewMesh);
      this.previewMesh = this.createStructureMesh(pieceId, true);
      this.previewPiece = pieceId;
      this.group.add(this.previewMesh);
    }

    this.previewMesh.visible = true;

    const rotIdx = this.getRotIndex(this.previewRotY);
    const isEdge = this.isEdgeWallPiece(pieceId);
    const isFloor = this.isFloorPiece(pieceId);
    const isRoofPiece = this.isRoofPiece(pieceId);

    const fwdX = -Math.sin(cameraYaw);
    const fwdZ = -Math.cos(cameraYaw);
    // When placing roofs, looking UP pulls the preview directly overhead so you can easily cap your room from inside!
    const previewDist = isRoofPiece
      ? THREE.MathUtils.clamp(THREE.MathUtils.mapLinear(cameraPitch, -0.45, 0.35, 0.8, 6.2), 0.8, 6.4)
      : 6.0;
    const rawX = playerPos.x + fwdX * previewDist;
    const rawZ = playerPos.z + fwdZ * previewDist;
    const isMajorGrid =
      isFloor ||
      isRoofPiece ||
      pieceId === 'stairs' ||
      pieceId === 'palbox' ||
      pieceId === 'breeding_farm' ||
      pieceId === 'berry_farm' ||
      pieceId === 'logging_site' ||
      pieceId === 'quarry' ||
      pieceId === 'sauna' ||
      pieceId === 'torii_gate';

    let snapX = Math.round(rawX / GRID) * GRID;
    let snapZ = Math.round(rawZ / GRID) * GRID;
    let snapY = world.getGroundHeight(snapX, snapZ);
    let hasSupport = false;
    let duplicateConflict = false;

    if (isEdge) {
      // Snap edge walls/doorways/windows/fences directly onto the 4 perimeter edges of 4.5x4.5 tiles
      const isZAligned = rotIdx % 2 === 1;
      if (isZAligned) {
        snapX = Math.round((rawX - HALF_GRID) / GRID) * GRID + HALF_GRID;
        snapZ = Math.round(rawZ / GRID) * GRID;
      } else {
        snapX = Math.round(rawX / GRID) * GRID;
        snapZ = Math.round((rawZ - HALF_GRID) / GRID) * GRID + HALF_GRID;
      }

      const edgeGroundY = world.getGroundHeight(snapX, snapZ);
      let foundationTop = -Infinity;
      for (const s of this.structures) {
        const surfTop = this.getWalkableTopY(s, snapX, snapZ);
        if (surfTop === null) continue;
        if (Math.abs(s.x - snapX) <= HALF_GRID + 0.25 && Math.abs(s.z - snapZ) <= HALF_GRID + 0.25 && s.y <= playerPos.y + 2.2) {
          if (surfTop > foundationTop) foundationTop = surfTop;
        }
      }

      let highestEdgeWallTop = -Infinity;
      for (const s of this.structures) {
        const wH = this.getWallHeight(s.pieceId);
        if (wH <= 0) continue;
        const sZAligned = this.getRotIndex(s.rotY) % 2 === 1;
        if (sZAligned === isZAligned && Math.abs(s.x - snapX) < 0.55 && Math.abs(s.z - snapZ) < 0.55) {
          const wallTop = s.y + wH;
          if (wallTop > highestEdgeWallTop) highestEdgeWallTop = wallTop;
        }
      }

      const lookingUp = cameraPitch < -0.05;
      if (highestEdgeWallTop > -Infinity && (lookingUp || playerPos.y >= highestEdgeWallTop - 1.5)) {
        snapY = Math.max(highestEdgeWallTop, foundationTop);
        hasSupport = true;
      } else if (foundationTop > -Infinity) {
        snapY = foundationTop;
        hasSupport = true;
      } else {
        snapY = edgeGroundY;
      }

      for (const s of this.structures) {
        if (!this.isEdgeWallPiece(s.pieceId)) continue;
        const sZAligned = this.getRotIndex(s.rotY) % 2 === 1;
        if (
          sZAligned === isZAligned &&
          Math.abs(s.x - snapX) < 0.5 &&
          Math.abs(s.z - snapZ) < 0.5 &&
          Math.abs(s.y - snapY) < 0.8
        ) {
          duplicateConflict = true;
          break;
        }
      }
    } else if (isRoofPiece) {
      const roofGroundY = world.getGroundHeight(snapX, snapZ);
      let highestWallTop = -Infinity;
      let nearestStoryWallTop = -Infinity;
      let bestWallDiff = Infinity;
      const targetRoofY = playerPos.y + WALL_H;
      for (const s of this.structures) {
        const wH = this.getWallHeight(s.pieceId);
        if (wH <= 0) continue;
        if (Math.abs(s.x - snapX) < HALF_GRID + 0.55 && Math.abs(s.z - snapZ) < HALF_GRID + 0.55) {
          const wallTop = s.y + wH;
          if (wallTop > highestWallTop) highestWallTop = wallTop;
          const d = Math.abs(wallTop - targetRoofY);
          if (wallTop >= playerPos.y + 1.4 && d < bestWallDiff) {
            bestWallDiff = d;
            nearestStoryWallTop = wallTop;
          }
        }
      }

      let floorTop = -Infinity;
      for (const s of this.structures) {
        if (!this.isFloorPiece(s.pieceId)) continue;
        if (Math.abs(s.x - snapX) < 0.8 && Math.abs(s.z - snapZ) < 0.8) {
          const topY = s.y + (s.pieceId === 'stone_foundation' ? 0.48 : 0.44);
          if (topY > floorTop && topY <= playerPos.y + 6.5) floorTop = topY;
        }
      }

      // Snap flush alongside adjacent roof pieces (straight/flat, sloped, or pagoda)
      let adjRoofY = -Infinity;
      let bestAdjDiff = Infinity;
      for (const s of this.structures) {
        if (!this.isRoofPiece(s.pieceId)) continue;
        const dx = Math.abs(s.x - snapX);
        const dz = Math.abs(s.z - snapZ);
        if ((dx > 0.6 || dz > 0.6) && dx <= GRID + 0.35 && dz <= GRID + 0.35) {
          const diff = Math.abs(s.y - targetRoofY);
          if (diff < bestAdjDiff) {
            bestAdjDiff = diff;
            adjRoofY = s.y;
          }
        }
      }

      if (nearestStoryWallTop > -Infinity && (cameraPitch < -0.02 || adjRoofY === -Infinity)) {
        snapY = nearestStoryWallTop;
        hasSupport = true;
      } else if (adjRoofY > -Infinity) {
        snapY = adjRoofY;
        hasSupport = true;
      } else if (highestWallTop > -Infinity) {
        snapY = floorTop > highestWallTop - 0.1 && floorTop <= highestWallTop + 0.8 ? floorTop : highestWallTop;
        hasSupport = true;
      } else if (floorTop > -Infinity) {
        snapY = floorTop + WALL_H;
        hasSupport = true;
      } else {
        snapY = roofGroundY + WALL_H;
      }

      for (const s of this.structures) {
        if (
          this.isRoofPiece(s.pieceId) &&
          Math.abs(s.x - snapX) < 0.55 &&
          Math.abs(s.z - snapZ) < 0.55 &&
          Math.abs(s.y - snapY) < 0.8
        ) {
          duplicateConflict = true;
          break;
        }
      }
    } else if (isFloor) {
      const tileGroundY = world.getGroundHeight(snapX, snapZ);
      let highestWallTop = -Infinity;
      for (const s of this.structures) {
        const wH = this.getWallHeight(s.pieceId);
        if (wH <= 0) continue;
        if (Math.abs(s.x - snapX) < HALF_GRID + 0.55 && Math.abs(s.z - snapZ) < HALF_GRID + 0.55) {
          const wallTop = s.y + wH;
          if (wallTop > highestWallTop) highestWallTop = wallTop;
        }
      }

      let hasFloorBelow = false;
      for (const s of this.structures) {
        if (!this.isFloorPiece(s.pieceId)) continue;
        if (Math.abs(s.x - snapX) < 0.6 && Math.abs(s.z - snapZ) < 0.6 && s.y < highestWallTop - 0.6) {
          hasFloorBelow = true;
          break;
        }
      }

      if (highestWallTop > -Infinity && (cameraPitch < -0.04 || hasFloorBelow || playerPos.y >= highestWallTop - 1.5)) {
        snapY = highestWallTop;
        hasSupport = true;
      } else {
        let adjFloorY = -Infinity;
        let bestScore = Infinity;
        for (const s of this.structures) {
          if (!this.isFloorPiece(s.pieceId)) continue;
          const dx = Math.abs(s.x - snapX);
          const dz = Math.abs(s.z - snapZ);
          if ((dx > 0.6 || dz > 0.6) && dx <= GRID + 0.25 && dz <= GRID + 0.25) {
            if (Math.abs(s.y - tileGroundY) < 3.8 || s.y > tileGroundY + 1.5) {
              const score = Math.abs(s.y - playerPos.y);
              if (score < bestScore) {
                bestScore = score;
                adjFloorY = s.y;
              }
            }
          }
        }
        if (adjFloorY > -Infinity) {
          snapY = adjFloorY;
          hasSupport = true;
        } else {
          snapY = pieceId === 'wood_dock' ? Math.max(0.78, tileGroundY) : tileGroundY;
        }
      }

      for (const s of this.structures) {
        if (
          this.isFloorPiece(s.pieceId) &&
          Math.abs(s.x - snapX) < 0.6 &&
          Math.abs(s.z - snapZ) < 0.6 &&
          Math.abs(s.y - snapY) < 0.8
        ) {
          duplicateConflict = true;
          break;
        }
      }
    } else if (isMajorGrid) {
      const tileGroundY = world.getGroundHeight(snapX, snapZ);
      let floorTop = -Infinity;
      for (const s of this.structures) {
        const surfTop = this.getWalkableTopY(s, snapX, snapZ);
        if (surfTop === null) continue;
        if (Math.abs(s.x - snapX) < HALF_GRID + 0.2 && Math.abs(s.z - snapZ) < HALF_GRID + 0.2 && surfTop <= playerPos.y + 1.8) {
          if (surfTop > floorTop) floorTop = surfTop;
        }
      }
      if (floorTop > -Infinity) {
        snapY = floorTop;
        hasSupport = true;
      } else {
        snapY = tileGroundY;
      }
      if (pieceId === 'stairs' || pieceId === 'torii_gate' || pieceId === 'sauna') {
        for (const s of this.structures) {
          if (s.pieceId === pieceId && Math.abs(s.x - snapX) < 0.6 && Math.abs(s.z - snapZ) < 0.6 && Math.abs(s.y - snapY) < 0.8) {
            duplicateConflict = true;
            break;
          }
        }
      }
    } else {
      // Furniture, hearth, stone pillars, and crafting stations snap cleanly to a 1.5m sub-grid on foundations OR roofs!
      snapX = Math.round(rawX / 1.5) * 1.5;
      snapZ = Math.round(rawZ / 1.5) * 1.5;
      const itemGroundY = world.getGroundHeight(snapX, snapZ);
      let bestFloorTop = itemGroundY;
      for (const s of this.structures) {
        const surfTop = this.getWalkableTopY(s, snapX, snapZ);
        if (surfTop === null) continue;
        if (Math.abs(s.x - snapX) <= HALF_GRID + 0.15 && Math.abs(s.z - snapZ) <= HALF_GRID + 0.15) {
          if (surfTop <= playerPos.y + 1.8 && surfTop > bestFloorTop) {
            bestFloorTop = surfTop;
            hasSupport = true;
          }
        }
      }
      snapY = bestFloorTop;
    }

    const groundY = world.getGroundHeight(snapX, snapZ);

    this.previewPos.set(snapX, snapY, snapZ);
    this.previewMesh.position.copy(this.previewPos);
    this.previewMesh.rotation.y = this.previewRotY;

    const spec = BUILD_PIECES.find((p) => p.id === pieceId)!;
    const hasTech = !spec.techId || unlockedTech.includes(spec.techId);
    const canAfford = this.canAfford(spec.cost, inventory);
    const onDryLand =
      pieceId === 'wood_dock'
        ? groundY >= -2.75 || hasSupport
        : groundY >= 0.4 || (hasSupport && snapY >= 0.6);
    const palboxLimitOk = pieceId !== 'palbox' || !this.getPalboxPos(true);

    let slopeOk = true;
    let clearanceOk = true;
    let bossSafeOk = true;

    if (pieceId === 'palbox') {
      const sampleOffsets: [number, number][] = [
        [3.5, 0],
        [-3.5, 0],
        [0, 3.5],
        [0, -3.5],
      ];
      let minH = groundY;
      let maxH = groundY;
      for (const [ox, oz] of sampleOffsets) {
        const sh = world.getGroundHeight(snapX + ox, snapZ + oz);
        if (sh < 0.4) {
          slopeOk = false;
          break;
        }
        if (sh < minH) minH = sh;
        if (sh > maxH) maxH = sh;
      }
      if (slopeOk && maxH - minH > 2.45) {
        slopeOk = false;
      }

      for (const col of world.staticColliders) {
        if (col.y < -50) continue;
        if (Math.hypot(snapX - col.x, snapZ - col.z) < col.radius + 2.4) {
          clearanceOk = false;
          break;
        }
      }
      if (clearanceOk) {
        for (const cv of world.caveRoofVolumes) {
          if (Math.hypot(snapX - cv.x, snapZ - cv.z) < cv.radius + 2.5) {
            clearanceOk = false;
            break;
          }
        }
      }

      for (const sh of SHRINE_CONFIGS) {
        if (Math.hypot(snapX - sh.x, snapZ - sh.z) < 16) {
          bossSafeOk = false;
          break;
        }
      }
      if (bossSafeOk) {
        const cin = getCoreIslandCoords('cinderpeak', -760, 520);
        const des = getCoreIslandCoords('sunspire_desert', 820, -480);
        const fro = getCoreIslandCoords('frostcrown', -620, -680);
        const bossCoords: [number, number][] = [
          [106, -68],
          [-134, -116],
          [0, -1180],
          [FROST_LAKE_X + 42, FROST_LAKE_Z],
          [cin.x - 140, cin.z - 120],
          [des.x - 140, des.z + 120],
          [fro.x - 120, fro.z + 110],
          ...BOSS_CAVES.map((cv): [number, number] => [cv.overworldX, cv.overworldZ]),
        ];
        for (const [bx, bz] of bossCoords) {
          if (Math.hypot(snapX - bx, snapZ - bz) < 28) {
            bossSafeOk = false;
            break;
          }
        }
      }
    }

    if (!hasTech) {
      this.previewInvalidReason = `Unlock "${spec.name}" in Tech menu [Tab] first`;
    } else if (!palboxLimitOk) {
      this.previewInvalidReason = 'Home Terminal is already placed!';
    } else if (!canAfford) {
      this.previewInvalidReason = 'Not enough wood, stone, or materials!';
    } else if (duplicateConflict) {
      this.previewInvalidReason = isEdge
        ? 'Piece already built on this edge — Turn [R] or move'
        : 'Structure already built at this spot';
    } else if (!onDryLand) {
      this.previewInvalidReason = 'Cannot build in deep water';
    } else if (!slopeOk) {
      this.previewInvalidReason = 'Ground is too steep or too close to water (find flatter land)';
    } else if (!clearanceOk) {
      this.previewInvalidReason = 'Blocked by trees, rocks, or cave entrance';
    } else if (!bossSafeOk) {
      this.previewInvalidReason = 'Too close to a Teleport Shrine or Alpha Boss territory';
    } else {
      this.previewInvalidReason = null;
    }

    this.previewValid =
      hasTech &&
      canAfford &&
      !duplicateConflict &&
      onDryLand &&
      palboxLimitOk &&
      slopeOk &&
      clearanceOk &&
      bossSafeOk;
    this.previewMat.color.setHex(this.previewValid ? 0x22d3ee : 0xf43f5e);
    this.previewWireMat.color.setHex(this.previewValid ? 0x67e8f9 : 0xfda4af);
  }

  public canAfford(cost: Partial<Inventory>, inv: Inventory): boolean {
    for (const [k, v] of Object.entries(cost)) {
      if ((inv[k as keyof Inventory] || 0) < (v || 0)) return false;
    }
    return true;
  }

  public spendCost(cost: Partial<Inventory>, inv: Inventory) {
    for (const [k, v] of Object.entries(cost)) {
      inv[k as keyof Inventory] -= v || 0;
    }
  }

  public tryPlace(
    pieceId: BuildPieceId,
    inventory: Inventory,
    unlockedTech: string[]
  ): { ok: boolean; reason?: string; structure?: PlacedStructure } {
    const spec = BUILD_PIECES.find((p) => p.id === pieceId)!;
    if (spec.techId && !unlockedTech.includes(spec.techId)) {
      return { ok: false, reason: `Unlock "${spec.name}" in Tech menu [Tab] first` };
    }
    if (pieceId === 'palbox' && this.getPalboxPos(true)) {
      return { ok: false, reason: 'Home Terminal is already placed!' };
    }
    if (!this.canAfford(spec.cost, inventory)) {
      return { ok: false, reason: 'Not enough wood, stone, or materials!' };
    }
    if (!this.previewValid) {
      return { ok: false, reason: this.previewInvalidReason || 'Cannot build on water or invalid spot' };
    }

    this.spendCost(spec.cost, inventory);
    const majorPieces: BuildPieceId[] = [
      'palbox',
      'workbench',
      'campfire',
      'pal_shell_bed',
      'pal_bed',
      'breeding_farm',
      'furnace',
      'crusher',
      'egg_incubator',
      'hearth',
      'sauna',
      'wall',
      'big_wall',
      'doorway',
      'window_wall',
      'wood_foundation',
      'stone_foundation',
      'wood_dock',
      'stairs',
      'roof',
      'flat_roof',
      'shrine_roof',
      'torii_gate',
    ];
    const reqHits = majorPieces.includes(pieceId) ? 5 : 4;
    const st: PlacedStructure = {
      id: `st_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      pieceId,
      x: this.previewPos.x,
      y: this.previewPos.y,
      z: this.previewPos.z,
      rotY: this.previewRotY,
      doorOpen: pieceId === 'doorway' || pieceId === 'fence_gate' ? false : undefined,
      buildProgress: 0,
      buildRequired: reqHits,
      colorHex: this.defaultBuildColor ?? undefined,
    };
    this.structures.push(st);
    const mesh = this.createStructureMesh(pieceId, false, st.doorOpen, true);
    mesh.position.set(st.x, st.y, st.z);
    mesh.rotation.y = st.rotY;
    this.tagStructureMesh(mesh, st.id);
    this.group.add(mesh);
    this.meshes.set(st.id, mesh);
    this.collidersDirty = true;
    this.updateTerritoryRing();

    return { ok: true, structure: st };
  }

  public placeStructureDirect(
    pieceId: BuildPieceId,
    x: number,
    y: number,
    z: number,
    rotY = 0
  ): PlacedStructure {
    const st: PlacedStructure = {
      id: `st_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      pieceId,
      x,
      y,
      z,
      rotY,
      doorOpen: pieceId === 'doorway' || pieceId === 'fence_gate' ? false : undefined,
    };
    this.structures.push(st);
    const mesh = this.createStructureMesh(pieceId, false, st.doorOpen);
    mesh.position.set(st.x, st.y, st.z);
    mesh.rotation.y = st.rotY;
    this.tagStructureMesh(mesh, st.id);
    this.group.add(mesh);
    this.meshes.set(st.id, mesh);
    this.collidersDirty = true;
    this.updateTerritoryRing();
    return st;
  }
}
