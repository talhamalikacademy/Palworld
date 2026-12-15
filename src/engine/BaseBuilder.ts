import * as THREE from 'three';
import {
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

export class BaseBuilder {
  public readonly group = new THREE.Group();
  public structures: PlacedStructure[] = [];
  private meshes = new Map<string, THREE.Object3D>();
  private cachedBoxColliders: BoxCollider[] = [];
  private cachedCamBoxes: BoxCollider[] = [];
  private collidersDirty = true;
  private previewMesh: THREE.Group | null = null;
  private previewPiece: BuildPieceId | null = null;
  private previewMat: THREE.MeshBasicMaterial;
  private previewWireMat: THREE.LineBasicMaterial;
  private hologramMat: THREE.MeshBasicMaterial;
  private hologramWireMat: THREE.LineBasicMaterial;
  private previewSnapRing: THREE.Mesh | null = null;
  private territoryRing: THREE.Mesh;
  private territoryUniforms = {
    uColor: { value: new THREE.Color(0x22d3ee) },
    uTime: { value: 0 },
  };

  public previewPos = new THREE.Vector3();
  public previewRotY = 0;
  public previewValid = false;
  public previewInvalidReason: string | null = null;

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

    const cylGeo = new THREE.CylinderGeometry(35, 35, 16, 64, 1, true);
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
          float pulse = sin(vPos.y * 1.8 - uTime * 2.6) * 0.5 + 0.5;
          float bottomLine = smoothstep(0.14, 0.0, vUv.y);
          float edgeFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
          float alpha = (0.08 + pulse * 0.12) * edgeFade + bottomLine * 0.35;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
    this.territoryRing = new THREE.Mesh(cylGeo, cylMat);
    this.territoryRing.visible = false;
    this.group.add(this.territoryRing);

    scene.add(this.group);
  }

  public update(elapsed: number) {
    this.territoryUniforms.uTime.value = elapsed;
    this.hologramMat.opacity = 0.2 + Math.sin(elapsed * 4.2) * 0.06;
    if (this.previewMesh && this.previewMesh.visible) {
      this.previewMat.opacity = this.previewValid
        ? 0.28 + Math.sin(elapsed * 4.5) * 0.06
        : 0.34 + Math.sin(elapsed * 8.0) * 0.08;
      if (this.previewSnapRing) {
        const s = this.previewValid ? 1 + Math.sin(elapsed * 4.5) * 0.03 : 1;
        this.previewSnapRing.scale.set(s, s, 1);
      }
    }
    this.structures.forEach((s) => {
      if (!this.isStructureComplete(s)) {
        const m = this.meshes.get(s.id);
        if (m && m.scale.x > 1.005) {
          const nextS = THREE.MathUtils.lerp(m.scale.x, 1.0, 0.2);
          m.scale.setScalar(nextS);
        }
      }
    });
  }

  public syncIncubatorsVisuals(incubatingEggs: Record<string, IncubatorState>, elapsed: number) {
    for (const s of this.structures) {
      if (s.pieceId !== 'egg_incubator') continue;
      const m = this.meshes.get(s.id);
      if (!m) continue;
      const eggGroup = m.getObjectByName('cradleEgg');
      if (!eggGroup) continue;
      const state = incubatingEggs[s.id];
      if (!state) {
        eggGroup.visible = false;
        continue;
      }
      eggGroup.visible = true;
      const spec = EGG_SPECS[state.eggKind];
      const baseMesh = eggGroup.getObjectByName('eggBody') as THREE.Mesh | undefined;
      const bandMesh = eggGroup.getObjectByName('eggStripe') as THREE.Mesh | undefined;
      if (baseMesh && (baseMesh.material as THREE.MeshStandardMaterial).color) {
        (baseMesh.material as THREE.MeshStandardMaterial).color.set(spec.color);
      }
      if (bandMesh && (bandMesh.material as THREE.MeshStandardMaterial).color) {
        (bandMesh.material as THREE.MeshStandardMaterial).color.set(spec.stripeColor);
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

  public getNearestIncompleteBlueprint(pos: THREE.Vector3, maxDist = 6.2): PlacedStructure | null {
    let best: PlacedStructure | null = null;
    let bestD = maxDist;
    for (const s of this.structures) {
      if (this.isStructureComplete(s)) continue;
      const d = Math.hypot(s.x - pos.x, s.z - pos.z);
      if (d < bestD && Math.abs(s.y - pos.y) < 3.6) {
        bestD = d;
        best = s;
      }
    }
    return best;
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
    maxDist = 5.4
  ): { hit: boolean; completed: boolean; structure?: PlacedStructure; progress: number; required: number } {
    const fwdX = -Math.sin(cameraYaw);
    const fwdZ = -Math.cos(cameraYaw);
    let best: PlacedStructure | null = null;
    let bestScore = Infinity;
    for (const s of this.structures) {
      if (this.isStructureComplete(s)) continue;
      const dx = s.x - playerPos.x;
      const dz = s.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > maxDist || Math.abs(s.y - playerPos.y) > 3.6) continue;
      const dot = dist > 0.2 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      if (dot < 0.22 && dist > 1.8) continue;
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
    const campfires = this.getStationsByKind('campfire');
    if (campfires.length === 0) return false;
    const roofs = this.getStationsByKind('roof');
    const walls = this.structures.filter(
      (s) => this.isStructureComplete(s) && this.isTallWallPiece(s.pieceId)
    );
    for (const cf of campfires) {
      if (Math.hypot(cf.x - palboxPos.x, cf.z - palboxPos.z) > 40) continue;
      const coveredByRoof = roofs.some(
        (r) => Math.abs(r.x - cf.x) < 2.0 && Math.abs(r.z - cf.z) < 2.0 && r.y > cf.y
      );
      if (coveredByRoof) continue;
      let enclosingWalls = 0;
      for (const w of walls) {
        if (Math.hypot(w.x - cf.x, w.z - cf.z) < 3.2 && Math.abs(w.y - cf.y) < 2.2) {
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
      this.group.add(mesh);
      this.meshes.set(s.id, mesh);
    });
    this.collidersDirty = true;
    this.updateTerritoryRing();
  }

  public toggleDoor(id: string): boolean | null {
    const st = this.structures.find((s) => s.id === id && s.pieceId === 'doorway' && this.isStructureComplete(s));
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
    for (const s of this.structures) {
      if (!this.isStructureComplete(s)) continue;
      if (s.pieceId === 'wall' || s.pieceId === 'window_wall') {
        boxOut.push({
          id: s.id,
          x: s.x,
          y: s.y,
          z: s.z,
          halfW: 1.56,
          height: 2.8,
          halfD: 0.22,
          rotY: s.rotY,
        });
      } else if (s.pieceId === 'doorway') {
        const cosR = Math.cos(s.rotY);
        const sinR = Math.sin(s.rotY);
        [-1.135, 1.135].forEach((lx, idx) => {
          boxOut.push({
            id: `${s.id}_post_${idx}`,
            x: s.x + lx * cosR,
            y: s.y,
            z: s.z - lx * sinR,
            halfW: 0.485,
            height: 2.8,
            halfD: 0.22,
            rotY: s.rotY,
          });
        });
        if (!s.doorOpen) {
          boxOut.push({
            id: `${s.id}_leaf`,
            x: s.x,
            y: s.y,
            z: s.z,
            halfW: 0.66,
            height: 2.2,
            halfD: 0.16,
            rotY: s.rotY,
          });
        }
      } else if (s.pieceId === 'palbox') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 1.55, height: 2.8, halfD: 0.65, rotY: s.rotY });
      } else if (s.pieceId === 'egg_incubator') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.72, height: 1.5, halfD: 0.72, rotY: s.rotY });
      } else if (s.pieceId === 'workbench') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 1.05, height: 1.15, halfD: 0.6, rotY: s.rotY });
      } else if (s.pieceId === 'chest') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.68, height: 0.9, halfD: 0.48, rotY: s.rotY });
      } else if (s.pieceId === 'furnace' || s.pieceId === 'crusher') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.95, height: 2.0, halfD: 0.95, rotY: s.rotY });
      } else if (s.pieceId === 'turret') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.65, height: 1.5, halfD: 0.65, rotY: s.rotY });
      } else if (s.pieceId === 'feed_box') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.72, height: 0.75, halfD: 0.72, rotY: s.rotY });
      } else if (s.pieceId === 'wooden_fence') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 1.48, height: 1.15, halfD: 0.18, rotY: s.rotY });
      } else if (s.pieceId === 'wooden_bed') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.82, height: 0.75, halfD: 1.12, rotY: s.rotY });
      } else if (s.pieceId === 'luxury_bed') {
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 1.15, height: 0.85, halfD: 1.22, rotY: s.rotY });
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
        boxOut.push({ id: s.id, x: s.x, y: s.y, z: s.z, halfW: 0.34, height: 2.8, halfD: 0.34, rotY: s.rotY });
      } else if (s.pieceId === 'torii_gate') {
        const cosR = Math.cos(s.rotY);
        const sinR = Math.sin(s.rotY);
        [-1.42, 1.42].forEach((lx, idx) => {
          boxOut.push({
            id: `${s.id}_col_${idx}`,
            x: s.x + lx * cosR,
            y: s.y,
            z: s.z - lx * sinR,
            halfW: 0.32,
            height: 4.1,
            halfD: 0.32,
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
      if (s.pieceId === 'roof' || s.pieceId === 'shrine_roof') {
        camOut.push({
          id: `${s.id}_roof`,
          x: s.x,
          y: s.y,
          z: s.z,
          halfW: 1.65,
          height: 1.55,
          halfD: 1.65,
          rotY: s.rotY,
        });
      } else if (s.pieceId === 'wood_foundation' || s.pieceId === 'stone_foundation' || s.pieceId === 'wood_dock') {
        camOut.push({
          id: `${s.id}_floor`,
          x: s.x,
          y: s.y,
          z: s.z,
          halfW: 1.56,
          height: s.pieceId === 'stone_foundation' ? 0.46 : 0.42,
          halfD: 1.56,
          rotY: s.rotY,
        });
      } else if (s.pieceId === 'doorway') {
        camOut.push({
          id: `${s.id}_lintel`,
          x: s.x,
          y: s.y + 2.15,
          z: s.z,
          halfW: 0.68,
          height: 0.65,
          halfD: 0.24,
          rotY: s.rotY,
        });
      } else if (s.pieceId === 'torii_gate') {
        camOut.push({
          id: `${s.id}_lintel`,
          x: s.x,
          y: s.y + 3.0,
          z: s.z,
          halfW: 2.0,
          height: 1.15,
          halfD: 0.36,
          rotY: s.rotY,
        });
      }
    }

    this.cachedBoxColliders = boxOut;
    this.cachedCamBoxes = camOut;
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
    this.collidersDirty = true;
    this.territoryRing.visible = false;
  }

  private updateTerritoryRing() {
    const core = this.getPalboxPos(true);
    if (core) {
      this.territoryRing.visible = true;
      this.territoryRing.position.set(core.x, core.y + 7.6, core.z);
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
        const deck = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.36, 3.0), matWood);
        deck.position.y = 0.18;
        g.add(deck);
        [-1.44, 1.44].forEach((offset) => {
          const beamX = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.12, 0.14), timberFrame);
          beamX.position.set(0, 0.36, offset);
          const beamZ = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 3.04), timberFrame);
          beamZ.position.set(offset, 0.36, 0);
          g.add(beamX, beamZ);
        });
        [
          [-1.42, -1.42],
          [1.42, -1.42],
          [-1.42, 1.42],
          [1.42, 1.42],
        ].forEach(([cx, cz]) => {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.22), timberFrame);
          cap.position.set(cx, 0.22, cz);
          const stilt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.2, 0.22), timberFrame);
          stilt.position.set(cx, -1.08, cz);
          g.add(cap, stilt);
        });
        const skirtWood = new THREE.Mesh(new THREE.BoxGeometry(2.96, 1.15, 2.96), timberFrame);
        skirtWood.position.y = -0.56;
        g.add(skirtWood);
        break;
      }
      case 'stone_foundation': {
        const curbMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
        const deck = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.42, 3.0), matStone);
        deck.position.y = 0.21;
        const skirtStone = new THREE.Mesh(new THREE.BoxGeometry(2.96, 1.4, 2.96), curbMat);
        skirtStone.position.y = -0.68;
        g.add(deck, skirtStone);
        [-1.43, 1.43].forEach((offset) => {
          const curbX = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.12, 0.16), curbMat);
          curbX.position.set(0, 0.42, offset);
          const curbZ = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 3.04), curbMat);
          curbZ.position.set(offset, 0.42, 0);
          g.add(curbX, curbZ);
        });
        break;
      }
      case 'wall': {
        const timberTrim = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.76 });
        const wall = new THREE.Mesh(new THREE.BoxGeometry(3.16, 2.76, 0.28), matWood);
        wall.position.y = 1.4;
        g.add(wall);
        [-1.5, 0, 1.5].forEach((px) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.8, 0.35), timberTrim);
          post.position.set(px, 1.4, 0);
          g.add(post);
        });
        [0.1, 1.05, 2.72].forEach((py) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(3.22, 0.14, 0.35), timberTrim);
          rail.position.set(0, py, 0);
          g.add(rail);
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
        const left = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.8, 0.3), matWood);
        left.position.set(-1.14, 1.4, 0);
        const right = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.8, 0.3), matWood);
        right.position.set(1.14, 1.4, 0);
        const top = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.68, 0.3), matWood);
        top.position.set(0, 2.46, 0);

        [-1.52, -0.68, 0.68, 1.52].forEach((px) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.8, 0.36), timberTrim);
          post.position.set(px, 1.4, 0);
          g.add(post);
        });
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 0.38), timberTrim);
        lintel.position.set(0, 2.12, 0);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(3.22, 0.1, 0.38), timberTrim);
        sill.position.set(0, 0.05, 0);
        const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.14), lanternGlow);
        sconce.position.set(0.95, 1.9, 0.22);

        const doorPivot = new THREE.Group();
        doorPivot.name = 'doorPivot';
        doorPivot.position.set(-0.63, 0, 0);
        const leaf = new THREE.Mesh(
          new THREE.BoxGeometry(1.24, 2.04, 0.12),
          isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 })
        );
        leaf.position.set(0.62, 1.04, 0);
        const brace = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.12, 0.15), timberTrim);
        brace.position.set(0.62, 1.4, 0);
        const handle = new THREE.Mesh(
          new THREE.SphereGeometry(0.06, 8, 6),
          isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.3 })
        );
        handle.position.set(1.08, 1.0, 0.09);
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
        const bot = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 0.3), matWood);
        bot.position.y = 0.5;
        const top = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.7, 0.3), matWood);
        top.position.y = 2.45;
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.1, 0.3), matWood);
        l.position.set(-1.18, 1.55, 0);
        const r = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.1, 0.3), matWood);
        r.position.set(1.18, 1.55, 0);

        [-1.52, 1.52].forEach((px) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.8, 0.36), timberTrim);
          post.position.set(px, 1.4, 0);
          g.add(post);
        });
        const sillLedge = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 0.42), timberTrim);
        sillLedge.position.set(0, 1.02, 0);
        const topHeader = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 0.38), timberTrim);
        topHeader.position.set(0, 2.12, 0);
        const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.06, 0.16), timberTrim);
        mullionV.position.set(0, 1.56, 0);
        const mullionH = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.16), timberTrim);
        mullionH.position.set(0, 1.56, 0);
        const glassPane = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.04, 0.05), glassMat);
        glassPane.position.set(0, 1.56, 0);

        g.add(bot, top, l, r, sillLedge, topHeader, mullionV, mullionH, glassPane);
        break;
      }
      case 'roof': {
        // Directional sloped wedge roof: tall ridge at local -Z (1.55m), low eave at local +Z (0.22m) + rafters & overhang trim
        const timberTrim = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.78 });
        const slopeShape = new THREE.Shape();
        slopeShape.moveTo(-1.56, 0);
        slopeShape.lineTo(1.56, 0);
        slopeShape.lineTo(1.56, 0.22);
        slopeShape.lineTo(-1.56, 1.55);
        slopeShape.closePath();

        const wedgeGeo = new THREE.ExtrudeGeometry(slopeShape, {
          depth: 3.12,
          bevelEnabled: false,
        });
        wedgeGeo.translate(0, 0, -1.56);
        wedgeGeo.rotateY(-Math.PI / 2);
        wedgeGeo.computeVertexNormals();

        const wedge = new THREE.Mesh(wedgeGeo, matRoof);
        const ceiling = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.1, 3.12), matWood);
        ceiling.position.y = 0.05;
        const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 0.2), timberTrim);
        ridgeBeam.position.set(0, 1.56, -1.52);
        const eaveTrim = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 0.18), timberTrim);
        eaveTrim.position.set(0, 0.16, 1.54);
        [-1.48, 0, 1.48].forEach((rx) => {
          const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 3.4), timberTrim);
          rafter.position.set(rx, 0.88, 0);
          rafter.rotation.x = 0.405;
          g.add(rafter);
        });
        g.add(ceiling, wedge, ridgeBeam, eaveTrim);
        break;
      }
      case 'stairs': {
        for (let s = 0; s < 5; s++) {
          const step = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.35, 0.6), matStone);
          step.position.set(0, 0.25 + s * 0.45, 1.1 - s * 0.55);
          g.add(step);
        }
        break;
      }
      case 'workbench': {
        const top = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.2, 1.15), matWood);
        top.position.y = 0.95;
        [-0.85, 0.85].forEach((lx) => {
          [-0.4, 0.4].forEach((lz) => {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 8), matWood);
            leg.position.set(lx, 0.45, lz);
            g.add(leg);
          });
        });
        const anvil = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), matStone);
        anvil.position.set(0.45, 1.15, 0);
        g.add(top, anvil);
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
        const strawMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.95 });
        const grassMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.92 });
        const eggWarmMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.45 });
        const eggPinkMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.45 });
        const eggSkyMat = isPreview
          ? this.previewMat
          : new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.45 });

        const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.48, 0.16, 18), grassMat);
        pad.position.y = 0.08;
        g.add(pad);

        // Central woven straw breeding nest
        const nestRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.24, 8, 18), strawMat);
        nestRing.rotation.x = Math.PI / 2;
        nestRing.position.y = 0.24;
        const nestBed = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.88, 0.16, 14), strawMat);
        nestBed.position.y = 0.18;
        g.add(nestRing, nestBed);

        // Cozy eggs inside the pasture nest
        [
          { x: -0.26, z: 0.18, mat: eggPinkMat },
          { x: 0.28, z: 0.14, mat: eggWarmMat },
          { x: 0.0, z: -0.24, mat: eggSkyMat },
        ].forEach((eSpec) => {
          const egg = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), eSpec.mat);
          egg.scale.set(0.85, 1.24, 0.85);
          egg.position.set(eSpec.x, 0.36, eSpec.z);
          g.add(egg);
        });

        // Timber pasture fence posts + perimeter rails (front gate open along +Z)
        const postGeo = new THREE.CylinderGeometry(0.11, 0.12, 1.25, 8);
        const corners: [number, number][] = [
          [-2.1, -2.1],
          [0, -2.1],
          [2.1, -2.1],
          [-2.1, 0],
          [2.1, 0],
          [-2.1, 2.1],
          [2.1, 2.1],
          [-0.95, 2.1],
          [0.95, 2.1],
        ];
        corners.forEach(([px, pz]) => {
          const post = new THREE.Mesh(postGeo, matWood);
          post.position.set(px, 0.62, pz);
          g.add(post);
        });
        [0.48, 0.96].forEach((ry) => {
          const backRail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.1, 0.1), matWood);
          backRail.position.set(0, ry, -2.1);
          const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 4.2), matWood);
          leftRail.position.set(-2.1, ry, 0);
          const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 4.2), matWood);
          rightRail.position.set(2.1, ry, 0);
          const frontRailL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.1), matWood);
          frontRailL.position.set(-1.52, ry, 2.1);
          const frontRailR = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.1), matWood);
          frontRailR.position.set(1.52, ry, 2.1);
          g.add(backRail, leftRail, rightRail, frontRailL, frontRailR);
        });
        break;
      }
      case 'wooden_fence': {
        [-1.44, 0, 1.44].forEach((px) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.18), matWood);
          post.position.set(px, 0.575, 0);
          g.add(post);
        });
        [0.42, 0.84].forEach((ry) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.12, 0.08), matWood);
          rail.position.set(0, ry, 0);
          g.add(rail);
        });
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
        // Elevated waterfront dock deck on deep stilts + corner bollards for ocean & lake builds
        const timberDark = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.84 });
        const deck = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.26, 3.16), matWood);
        deck.position.y = 0.27;
        g.add(deck);
        [-1.18, 0, 1.18].forEach((jz) => {
          const joist = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.16, 0.18), timberDark);
          joist.position.set(0, 0.08, jz);
          g.add(joist);
        });
        [
          [-1.36, -1.36],
          [1.36, -1.36],
          [-1.36, 1.36],
          [1.36, 1.36],
        ].forEach(([px, pz]) => {
          const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 3.6, 8), timberDark);
          stilt.position.set(px, -1.55, pz);
          const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.44, 8), timberDark);
          bollard.position.set(px, 0.62, pz);
          g.add(stilt, bollard);
        });
        break;
      }
      case 'stone_pillar': {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.28, 0.86), matStone);
        plinth.position.y = 0.14;
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 2.26, 12), matStone);
        shaft.position.y = 1.41;
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 8, 14), matStone);
        collar.rotation.x = Math.PI / 2;
        collar.position.y = 2.48;
        const capital = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.26, 0.88), matStone);
        capital.position.y = 2.67;
        g.add(plinth, shaft, collar, capital);
        break;
      }
      case 'shrine_roof': {
        const darkSlate = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 });
        const timberTrim = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.78 });
        const goldCap = isPreview ? this.previewMat : new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.75 });
        const ceiling = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 3.2), matWood);
        ceiling.position.y = 0.06;
        const tier1 = new THREE.Mesh(new THREE.ConeGeometry(2.72, 0.82, 4), darkSlate);
        tier1.rotation.y = Math.PI / 4;
        tier1.position.y = 0.52;
        const tier2 = new THREE.Mesh(new THREE.ConeGeometry(1.65, 0.78, 4), darkSlate);
        tier2.rotation.y = Math.PI / 4;
        tier2.position.y = 1.12;
        const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 0.24), timberTrim);
        ridge.position.y = 1.48;
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), goldCap);
        finial.position.y = 1.65;
        g.add(ceiling, tier1, tier2, ridge, finial);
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
    this.collidersDirty = true;
    this.updateTerritoryRing();
    return { ok: true, name: spec.name };
  }

  private isEdgeWallPiece(pieceId: BuildPieceId): boolean {
    return pieceId === 'wall' || pieceId === 'doorway' || pieceId === 'window_wall' || pieceId === 'wooden_fence';
  }

  private isTallWallPiece(pieceId: BuildPieceId): boolean {
    return pieceId === 'wall' || pieceId === 'doorway' || pieceId === 'window_wall' || pieceId === 'stone_pillar';
  }

  private isFloorPiece(pieceId: BuildPieceId): boolean {
    return pieceId === 'wood_foundation' || pieceId === 'stone_foundation' || pieceId === 'wood_dock';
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
      p === 'torii_gate'
        ? 4.25
        : p === 'wall' ||
          p === 'doorway' ||
          p === 'window_wall' ||
          p === 'stone_pillar' ||
          p === 'palbox' ||
          p === 'stairs' ||
          p === 'lantern_post'
        ? 3.25
        : p === 'furnace' || p === 'crusher' || p === 'wardrobe' || p === 'bookshelf' || p === 'turret'
        ? 2.35
        : p === 'roof' || p === 'shrine_roof'
        ? 1.9
        : 1.35;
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

    const fwdX = -Math.sin(cameraYaw);
    const fwdZ = -Math.cos(cameraYaw);
    const rawX = playerPos.x + fwdX * 5.2;
    const rawZ = playerPos.z + fwdZ * 5.2;

    const rotIdx = this.getRotIndex(this.previewRotY);
    const isEdge = this.isEdgeWallPiece(pieceId);
    const isFloor = this.isFloorPiece(pieceId);
    const isRoofPiece = pieceId === 'roof' || pieceId === 'shrine_roof';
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

    let snapX = Math.round(rawX / 3) * 3;
    let snapZ = Math.round(rawZ / 3) * 3;
    let snapY = world.getGroundHeight(snapX, snapZ);
    let hasSupport = false;
    let duplicateConflict = false;

    if (isEdge) {
      // Snap edge walls/doorways/windows/fences directly onto the 4 perimeter edges of 3x3 tiles
      const isZAligned = rotIdx % 2 === 1;
      if (isZAligned) {
        snapX = Math.round((rawX - 1.5) / 3) * 3 + 1.5;
        snapZ = Math.round(rawZ / 3) * 3;
      } else {
        snapX = Math.round(rawX / 3) * 3;
        snapZ = Math.round((rawZ - 1.5) / 3) * 3 + 1.5;
      }

      const edgeGroundY = world.getGroundHeight(snapX, snapZ);
      let foundationTop = -Infinity;
      for (const s of this.structures) {
        if (!this.isFloorPiece(s.pieceId)) continue;
        if (Math.abs(s.x - snapX) <= 1.65 && Math.abs(s.z - snapZ) <= 1.65 && s.y <= playerPos.y + 1.8) {
          const topY = s.y + (s.pieceId === 'stone_foundation' ? 0.45 : 0.4);
          if (topY > foundationTop) foundationTop = topY;
        }
      }

      let highestEdgeWallTop = -Infinity;
      for (const s of this.structures) {
        if (!this.isTallWallPiece(s.pieceId)) continue;
        const sZAligned = this.getRotIndex(s.rotY) % 2 === 1;
        if (sZAligned === isZAligned && Math.abs(s.x - snapX) < 0.35 && Math.abs(s.z - snapZ) < 0.35) {
          const wallTop = s.y + 2.8;
          if (wallTop > highestEdgeWallTop) highestEdgeWallTop = wallTop;
        }
      }

      const lookingUp = cameraPitch < -0.05;
      if (highestEdgeWallTop > -Infinity && (lookingUp || playerPos.y >= highestEdgeWallTop - 1.2)) {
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
          Math.abs(s.x - snapX) < 0.35 &&
          Math.abs(s.z - snapZ) < 0.35 &&
          Math.abs(s.y - snapY) < 0.6
        ) {
          duplicateConflict = true;
          break;
        }
      }
    } else if (isRoofPiece) {
      const roofGroundY = world.getGroundHeight(snapX, snapZ);
      let highestWallTop = -Infinity;
      for (const s of this.structures) {
        if (!this.isTallWallPiece(s.pieceId)) continue;
        if (Math.abs(s.x - snapX) < 1.85 && Math.abs(s.z - snapZ) < 1.85) {
          const wallTop = s.y + 2.8;
          if (wallTop > highestWallTop) highestWallTop = wallTop;
        }
      }

      let floorTop = -Infinity;
      for (const s of this.structures) {
        if (!this.isFloorPiece(s.pieceId)) continue;
        if (Math.abs(s.x - snapX) < 0.5 && Math.abs(s.z - snapZ) < 0.5) {
          const topY = s.y + (s.pieceId === 'stone_foundation' ? 0.45 : 0.4);
          if (topY > floorTop) floorTop = topY;
        }
      }

      if (highestWallTop > -Infinity) {
        snapY = floorTop > highestWallTop - 0.1 && floorTop <= highestWallTop + 0.6 ? floorTop : highestWallTop;
        hasSupport = true;
      } else {
        // Snap flush alongside adjacent roof pieces
        let adjRoofY = -Infinity;
        let bestDiff = Infinity;
        for (const s of this.structures) {
          if (s.pieceId !== 'roof' && s.pieceId !== 'shrine_roof') continue;
          const dx = Math.abs(s.x - snapX);
          const dz = Math.abs(s.z - snapZ);
          if ((dx > 0.4 || dz > 0.4) && dx <= 3.1 && dz <= 3.1) {
            const diff = Math.abs(s.y - (playerPos.y + 2.4));
            if (diff < bestDiff) {
              bestDiff = diff;
              adjRoofY = s.y;
            }
          }
        }
        if (adjRoofY > -Infinity) {
          snapY = adjRoofY;
          hasSupport = true;
        } else if (floorTop > -Infinity) {
          snapY = floorTop + 2.8;
          hasSupport = true;
        } else {
          snapY = roofGroundY + 2.8;
        }
      }

      for (const s of this.structures) {
        if (
          (s.pieceId === 'roof' || s.pieceId === 'shrine_roof') &&
          Math.abs(s.x - snapX) < 0.4 &&
          Math.abs(s.z - snapZ) < 0.4 &&
          Math.abs(s.y - snapY) < 0.6
        ) {
          duplicateConflict = true;
          break;
        }
      }
    } else if (isFloor) {
      const tileGroundY = world.getGroundHeight(snapX, snapZ);
      let highestWallTop = -Infinity;
      for (const s of this.structures) {
        if (!this.isTallWallPiece(s.pieceId)) continue;
        if (Math.abs(s.x - snapX) < 1.85 && Math.abs(s.z - snapZ) < 1.85) {
          const wallTop = s.y + 2.8;
          if (wallTop > highestWallTop) highestWallTop = wallTop;
        }
      }

      let hasFloorBelow = false;
      for (const s of this.structures) {
        if (!this.isFloorPiece(s.pieceId)) continue;
        if (Math.abs(s.x - snapX) < 0.4 && Math.abs(s.z - snapZ) < 0.4 && s.y < highestWallTop - 0.5) {
          hasFloorBelow = true;
          break;
        }
      }

      if (highestWallTop > -Infinity && (cameraPitch < -0.04 || hasFloorBelow || playerPos.y >= highestWallTop - 1.2)) {
        snapY = highestWallTop;
        hasSupport = true;
      } else {
        // Snap level with adjacent floors/foundations/docks so connected piers & decks never step unevenly
        let adjFloorY = -Infinity;
        let bestScore = Infinity;
        for (const s of this.structures) {
          if (!this.isFloorPiece(s.pieceId)) continue;
          const dx = Math.abs(s.x - snapX);
          const dz = Math.abs(s.z - snapZ);
          if ((dx > 0.4 || dz > 0.4) && dx <= 3.1 && dz <= 3.1) {
            if (Math.abs(s.y - tileGroundY) < 3.4 || s.y > tileGroundY + 1.5) {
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
          Math.abs(s.x - snapX) < 0.4 &&
          Math.abs(s.z - snapZ) < 0.4 &&
          Math.abs(s.y - snapY) < 0.6
        ) {
          duplicateConflict = true;
          break;
        }
      }
    } else if (isMajorGrid) {
      const tileGroundY = world.getGroundHeight(snapX, snapZ);
      let floorTop = -Infinity;
      for (const s of this.structures) {
        if (!this.isFloorPiece(s.pieceId)) continue;
        if (Math.abs(s.x - snapX) < 1.6 && Math.abs(s.z - snapZ) < 1.6 && s.y <= playerPos.y + 1.5) {
          const topY = s.y + (s.pieceId === 'stone_foundation' ? 0.45 : 0.4);
          if (topY > floorTop) floorTop = topY;
        }
      }
      if (floorTop > -Infinity && (pieceId === 'stairs' || pieceId === 'sauna' || pieceId === 'torii_gate')) {
        snapY = floorTop;
        hasSupport = true;
      } else {
        snapY = tileGroundY;
      }
      if (pieceId === 'stairs' || pieceId === 'torii_gate' || pieceId === 'sauna') {
        for (const s of this.structures) {
          if (s.pieceId === pieceId && Math.abs(s.x - snapX) < 0.4 && Math.abs(s.z - snapZ) < 0.4 && Math.abs(s.y - snapY) < 0.6) {
            duplicateConflict = true;
            break;
          }
        }
      }
    } else {
      // Furniture, stone pillars, and crafting stations snap to a crisp 1.5m sub-grid on floors, docks, roofs, or ground
      snapX = Math.round(rawX / 1.5) * 1.5;
      snapZ = Math.round(rawZ / 1.5) * 1.5;
      const itemGroundY = world.getGroundHeight(snapX, snapZ);
      let bestFloorTop = itemGroundY;
      for (const s of this.structures) {
        if (this.isFloorPiece(s.pieceId) && Math.abs(s.x - snapX) <= 1.52 && Math.abs(s.z - snapZ) <= 1.52) {
          const topY = s.y + (s.pieceId === 'stone_foundation' ? 0.45 : 0.4);
          if (topY <= playerPos.y + 1.6 && topY > bestFloorTop) {
            bestFloorTop = topY;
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
    const st: PlacedStructure = {
      id: `st_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      pieceId,
      x: this.previewPos.x,
      y: this.previewPos.y,
      z: this.previewPos.z,
      rotY: this.previewRotY,
      doorOpen: pieceId === 'doorway' ? false : undefined,
      buildProgress: 0,
      buildRequired: 4,
    };
    this.structures.push(st);
    const mesh = this.createStructureMesh(pieceId, false, st.doorOpen, true);
    mesh.position.set(st.x, st.y, st.z);
    mesh.rotation.y = st.rotY;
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
      doorOpen: pieceId === 'doorway' ? false : undefined,
    };
    this.structures.push(st);
    const mesh = this.createStructureMesh(pieceId, false, st.doorOpen);
    mesh.position.set(st.x, st.y, st.z);
    mesh.rotation.y = st.rotY;
    this.group.add(mesh);
    this.meshes.set(st.id, mesh);
    this.collidersDirty = true;
    this.updateTerritoryRing();
    return st;
  }
}
