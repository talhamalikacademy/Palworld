import * as THREE from 'three';
import { Archipelago } from './Archipelago';
import { BaseBuilder } from './BaseBuilder';

export interface CylinderCollider {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
}

export interface BoxCollider {
  id: string;
  x: number;
  y: number; // bottom Y
  z: number;
  halfW: number;
  height: number;
  halfD: number;
  rotY: number;
  /** When true, AI entities cannot step over or duck under this barrier on slopes/foundations. */
  fullHeightForAi?: boolean;
}

export interface DynamicEntityCollider {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export class PhysicsWorld {
  private readonly nearbyCols: CylinderCollider[] = [];
  private readonly camNearbyCols: CylinderCollider[] = [];
  private readonly camOut = new THREE.Vector3();
  private readonly safeTarget = new THREE.Vector3();

  private static readonly PERIM_OFFSETS: readonly [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [0.707, 0.707],
    [-0.707, 0.707],
    [0.707, -0.707],
    [-0.707, -0.707],
  ];

  /**
   * Computes exact ground or walkable building height (floors, stairs, roofs, caves) under (x, z).
   */
  public getSurfaceHeight(
    x: number,
    currentY: number,
    z: number,
    world: Archipelago,
    baseBuilder: BaseBuilder,
    footPad = 0
  ): number {
    let bestY = world.getGroundHeight(x, z);
    if (footPad > 0.05) {
      const cY = bestY;
      for (let i = 0; i < PhysicsWorld.PERIM_OFFSETS.length; i++) {
        const [ox, oz] = PhysicsWorld.PERIM_OFFSETS[i];
        const sy = world.getGroundHeight(x + ox * footPad, z + oz * footPad);
        if (sy > bestY && sy - cY <= 1.35) {
          bestY = sy;
        }
      }
      // Subtle lift on angled ground/slopes so triangle chord sag never covers ankles
      if (bestY > cY + 0.025) {
        bestY += 0.09;
      }
    }

    for (let i = 0; i < world.walkableDecks.length; i++) {
      const dk = world.walkableDecks[i];
      const dx = x - dk.x;
      const dz = z - dk.z;
      const maxSpan = dk.halfW + dk.halfD + 1.5;
      if (Math.abs(dx) > maxSpan || Math.abs(dz) > maxSpan) continue;
      const cosR = Math.cos(dk.rotY);
      const sinR = Math.sin(dk.rotY);
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;
      if (Math.abs(lx) <= dk.halfW && Math.abs(lz) <= dk.halfD) {
        const t = dk.halfD > 0 ? THREE.MathUtils.clamp((dk.halfD - lz) / (dk.halfD * 2), 0, 1) : 0.5;
        const deckY = THREE.MathUtils.lerp(dk.startY, dk.endY, t);
        if (currentY >= deckY - 1.85 && deckY > bestY) {
          bestY = deckY;
        }
      }
    }

    for (let i = 0; i < world.caveRoofVolumes.length; i++) {
      const cv = world.caveRoofVolumes[i];
      const dx = x - cv.x;
      const dz = z - cv.z;
      if (Math.abs(dx) > cv.radius || Math.abs(dz) > cv.radius) continue;
      if (Math.hypot(dx, dz) <= cv.radius - 0.6 && currentY <= cv.ceilingY) {
        bestY = Math.max(bestY, cv.y + 0.2);
      }
    }

    for (let i = 0; i < baseBuilder.structures.length; i++) {
      const s = baseBuilder.structures[i];
      if ((s.buildProgress ?? s.buildRequired ?? 4) < (s.buildRequired ?? 4)) continue;
      const dx = x - s.x;
      const dz = z - s.z;
      if (Math.abs(dx) > 4.2 || Math.abs(dz) > 4.2) continue;
      const cosR = Math.cos(s.rotY);
      const sinR = Math.sin(s.rotY);
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;

      if (s.pieceId === 'wood_foundation' || s.pieceId === 'stone_foundation' || s.pieceId === 'wood_dock') {
        if (Math.abs(lx) <= 2.34 && Math.abs(lz) <= 2.34) {
          const topY = s.y + (s.pieceId === 'stone_foundation' ? 0.48 : 0.44);
          if (currentY >= topY - 1.65 && topY > bestY) {
            bestY = topY;
          }
        }
      } else if (s.pieceId === 'stairs') {
        if (Math.abs(lx) <= 2.25 && Math.abs(lz) <= 2.35) {
          const t = Math.max(0, Math.min(1, (2.25 - lz) / 4.5));
          const stepY = s.y + t * 3.8;
          if (currentY >= stepY - 1.8 && stepY > bestY) {
            bestY = stepY;
          }
        }
      } else if (s.pieceId === 'flat_roof') {
        if (Math.abs(lx) <= 2.38 && Math.abs(lz) <= 2.38) {
          const roofTop = s.y + 0.39;
          if (currentY >= roofTop - 1.25 && roofTop > bestY) {
            bestY = roofTop;
          }
        }
      } else if (s.pieceId === 'roof') {
        if (Math.abs(lx) <= 2.38 && Math.abs(lz) <= 2.38) {
          const t = Math.max(0, Math.min(1, (2.35 - lz) / 4.7));
          const roofTop = s.y + 0.28 + t * 1.57;
          if (currentY >= roofTop - 1.25 && roofTop > bestY) {
            bestY = roofTop;
          }
        }
      } else if (s.pieceId === 'shrine_roof') {
        if (Math.abs(lx) <= 2.42 && Math.abs(lz) <= 2.42) {
          const roofTop = s.y + 1.15;
          if (currentY >= roofTop - 1.25 && roofTop > bestY) {
            bestY = roofTop;
          }
        }
      }
    }

    return Number.isFinite(bestY) ? bestY : 0;
  }

  private getQuickSurfaceHeight(x: number, currentY: number, z: number, world: Archipelago): number {
    let bestY = world.getGroundHeight(x, z);
    for (let i = 0; i < world.walkableDecks.length; i++) {
      const dk = world.walkableDecks[i];
      const dx = x - dk.x;
      const dz = z - dk.z;
      const maxSpan = dk.halfW + dk.halfD + 1.5;
      if (Math.abs(dx) > maxSpan || Math.abs(dz) > maxSpan) continue;
      const cosR = Math.cos(dk.rotY);
      const sinR = Math.sin(dk.rotY);
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;
      if (Math.abs(lx) <= dk.halfW && Math.abs(lz) <= dk.halfD) {
        const t = dk.halfD > 0 ? THREE.MathUtils.clamp((dk.halfD - lz) / (dk.halfD * 2), 0, 1) : 0.5;
        const deckY = THREE.MathUtils.lerp(dk.startY, dk.endY, t);
        if (currentY >= deckY - 1.85 && deckY > bestY) {
          bestY = deckY;
        }
      }
    }
    return Number.isFinite(bestY) ? bestY : 0;
  }

  private getMaxGroundAround(x: number, z: number, pad: number, world: Archipelago): number {
    let maxH = world.getGroundHeight(x, z);
    for (let i = 0; i < PhysicsWorld.PERIM_OFFSETS.length; i++) {
      const [ox, oz] = PhysicsWorld.PERIM_OFFSETS[i];
      const h = world.getGroundHeight(x + ox * pad, z + oz * pad);
      if (h > maxH) maxH = h;
    }
    return maxH;
  }

  private isOnWalkableDeck(x: number, y: number, z: number, world: Archipelago, pad = 0.85): boolean {
    for (let i = 0; i < world.walkableDecks.length; i++) {
      const dk = world.walkableDecks[i];
      const dx = x - dk.x;
      const dz = z - dk.z;
      const maxSpan = dk.halfW + dk.halfD + pad + 1.2;
      if (Math.abs(dx) > maxSpan || Math.abs(dz) > maxSpan) continue;
      const cosR = Math.cos(dk.rotY);
      const sinR = Math.sin(dk.rotY);
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;
      if (Math.abs(lx) <= dk.halfW + pad && Math.abs(lz) <= dk.halfD + pad) {
        const t = dk.halfD > 0 ? THREE.MathUtils.clamp((dk.halfD - lz) / (dk.halfD * 2), 0, 1) : 0.5;
        const deckY = THREE.MathUtils.lerp(dk.startY, dk.endY, t);
        if (y >= deckY - 1.9 && y <= deckY + 2.5) return true;
      }
    }
    return false;
  }

  /**
   * Resolves horizontal movement smoothly against local spatial-hash cylinders, boxes, steep terrain cliffs, and dynamic bodies.
   */
  public resolveMovement(
    selfId: string,
    curX: number,
    curY: number,
    curZ: number,
    nextX: number,
    nextZ: number,
    radius: number,
    world: Archipelago,
    baseBuilder: BaseBuilder,
    dynamicEntities: DynamicEntityCollider[],
    allowSteepSlope: boolean,
    isAi = false
  ): { x: number; z: number } {
    let x = nextX;
    let z = nextZ;
    const moveDx = x - curX;
    const moveDz = z - curZ;
    // Fast-path: stationary entities skip cliff gradient probing (major CPU win with many Pals)
    const isMoving = moveDx * moveDx + moveDz * moveDz > 0.000004;

    // 1. Sheer cliff wall blocking (allows normal hills, ramps & steps up to 0.85m smoothly, never hard-freezes)
    if (isMoving && !allowSteepSlope && !this.isOnWalkableDeck(curX, curY, curZ, world, 1.2)) {
      const moveX = x - curX;
      const moveZ = z - curZ;
      const stepDist = Math.hypot(moveX, moveZ);
      if (stepDist > 0.0008) {
        const dirX = moveX / stepDist;
        const dirZ = moveZ / stepDist;
        const curGround = this.getQuickSurfaceHeight(curX, curY, curZ, world);
        const probeDist = Math.max(radius * 0.95, stepDist);
        const aheadGround = this.getQuickSurfaceHeight(
          curX + dirX * probeDist,
          curY,
          curZ + dirZ * probeDist,
          world
        );
        const rise = aheadGround - curGround;
        const slope = rise / probeDist;
        // Only block genuine sheer vertical rock walls so hills, ramps & sandstone terraces stay butter-smooth
        if (slope > 2.85 && rise > 1.85 && aheadGround > curY + 1.75) {
          const hx =
            this.getQuickSurfaceHeight(curX + 0.65, curY, curZ, world) -
            this.getQuickSurfaceHeight(curX - 0.65, curY, curZ, world);
          const hz =
            this.getQuickSurfaceHeight(curX, curY, curZ + 0.65, world) -
            this.getQuickSurfaceHeight(curX, curY, curZ - 0.65, world);
          const gLen = Math.hypot(hx, hz);
          if (gLen > 0.05) {
            const nx = hx / gLen;
            const nz = hz / gLen;
            const intoSlope = moveX * nx + moveZ * nz;
            if (intoSlope > 0) {
              x = curX + (moveX - nx * intoSlope);
              z = curZ + (moveZ - nz * intoSlope);
            }
          } else {
            x = curX + moveX * 0.45;
            z = curZ + moveZ * 0.45;
          }
        }
      }
    }

    // 2. Local Static World Cylinders via O(1) spatial hash grid (4 smooth passes prevent clipping & pinballing)
    const cols = world.getNearbyColliders(x, z, radius + 7.5, this.nearbyCols);
    for (let pass = 0; pass < 4; pass++) {
      let pushed = false;
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        if (c.y < -50) continue;
        if (curY > c.y + c.height + 0.05 || curY + 1.85 < c.y - 0.4) continue;
        const dx = x - c.x;
        const dz = z - c.z;
        const minD = radius + c.radius + 0.05;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD) {
          const d = Math.sqrt(dSq);
          const nx = d > 0.001 ? dx / d : 1;
          const nz = d > 0.001 ? dz / d : 0;
          const push = Math.min(3.8, minD - d);
          x += nx * push;
          z += nz * push;
          pushed = true;
        }
      }
      if (!pushed) break;
    }

    // 3. House Walls, Fences, Closed Gates/Doors, Stations & World Buildings (substepped so fast entities never tunnel!)
    const baseBoxes = baseBuilder.getBoxColliders();
    const resolveBoxesAt = (px: number, pz: number, list: BoxCollider[]): { x: number; z: number; hit: boolean } => {
      let rx = px;
      let rz = pz;
      let hitAny = false;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        // Allow stepping cleanly onto low curbs/foundations up to 0.48m high while keeping fences/walls/gates/bases completely solid!
        if (isAi && b.fullHeightForAi) {
          if (curY >= b.y + 8.0 || curY + 4.0 < b.y - 2.0) continue;
        } else {
          if (curY + 1.85 < b.y || b.y + b.height <= curY + 0.48) continue;
        }

        const effHalfW = Math.max(b.halfW, 0.34);
        const effHalfD = Math.max(b.halfD, 0.34);
        const dx = rx - b.x;
        const dz = rz - b.z;
        const bound = effHalfW + effHalfD + radius + 1.3;
        if (Math.abs(dx) > bound || Math.abs(dz) > bound) {
          continue;
        }
        const cosR = Math.cos(b.rotY);
        const sinR = Math.sin(b.rotY);
        const lx = dx * cosR - dz * sinR;
        const lz = dx * sinR + dz * cosR;

        const clampX = Math.max(-effHalfW, Math.min(effHalfW, lx));
        const clampZ = Math.max(-effHalfD, Math.min(effHalfD, lz));
        const diffX = lx - clampX;
        const diffZ = lz - clampZ;
        const distSq = diffX * diffX + diffZ * diffZ;

        if (distSq < radius * radius) {
          let pushLX = 0;
          let pushLZ = 0;

          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const overlap = radius - dist;
            pushLX = (diffX / dist) * overlap;
            pushLZ = (diffZ / dist) * overlap;
          } else {
            const penX = effHalfW + radius - Math.abs(lx);
            const penZ = effHalfD + radius - Math.abs(lz);
            if (penX < penZ) {
              pushLX = lx >= 0 ? penX : -penX;
            } else {
              pushLZ = lz >= 0 ? penZ : -penZ;
            }
          }

          rx += pushLX * cosR + pushLZ * sinR;
          rz += -pushLX * sinR + pushLZ * cosR;
          hitAny = true;
        }
      }
      return { x: rx, z: rz, hit: hitAny };
    };

    const resolveAllSolidBoxes = (px: number, pz: number, passes = 3): { x: number; z: number } => {
      let rx = px;
      let rz = pz;
      for (let pass = 0; pass < passes; pass++) {
        let pushed = false;
        const rBase = resolveBoxesAt(rx, rz, baseBoxes);
        rx = rBase.x;
        rz = rBase.z;
        if (rBase.hit) pushed = true;
        if (world.buildingColliders.length > 0) {
          const rWorld = resolveBoxesAt(rx, rz, world.buildingColliders);
          rx = rWorld.x;
          rz = rWorld.z;
          if (rWorld.hit) pushed = true;
        }
        if (!pushed) break;
      }
      return { x: rx, z: rz };
    };

    // Substep along the movement segment so thin fences/gates/walls can never be tunneled through
    const totalDx = x - curX;
    const totalDz = z - curZ;
    const totalDist = Math.hypot(totalDx, totalDz);
    const maxStep = Math.max(0.28, radius * 0.42);
    if (totalDist > maxStep && (baseBoxes.length > 0 || world.buildingColliders.length > 0)) {
      const steps = Math.min(18, Math.ceil(totalDist / maxStep));
      let sx = curX;
      let sz = curZ;
      const stepX = totalDx / steps;
      const stepZ = totalDz / steps;
      for (let s = 0; s < steps; s++) {
        const res = resolveAllSolidBoxes(sx + stepX, sz + stepZ, 3);
        // Hard guard: if a single substep somehow skipped across a box center plane, stay on prior side
        if (this.didCrossAnyBox(sx, sz, res.x, res.z, curY, radius, baseBoxes, world.buildingColliders, isAi)) {
          break;
        }
        sx = res.x;
        sz = res.z;
      }
      x = sx;
      z = sz;
    } else {
      const res = resolveAllSolidBoxes(x, z, 3);
      if (this.didCrossAnyBox(curX, curZ, res.x, res.z, curY, radius, baseBoxes, world.buildingColliders, isAi)) {
        const safeFallback = resolveAllSolidBoxes(curX, curZ, 3);
        x = safeFallback.x;
        z = safeFallback.z;
      } else {
        x = res.x;
        z = res.z;
      }
    }

    // Re-run quick cylinder check so box walls never pinch player inside a nearby rock/tree collider
    for (let pass = 0; pass < 2; pass++) {
      let pinched = false;
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        if (c.y < -50 || curY > c.y + c.height + 0.05 || curY + 1.85 < c.y - 0.4) continue;
        const dx = x - c.x;
        const dz = z - c.z;
        const minD = radius + c.radius + 0.06;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD) {
          const d = Math.sqrt(dSq);
          const nx = d > 0.001 ? dx / d : 1;
          const nz = d > 0.001 ? dz / d : 0;
          const push = Math.min(3.5, minD - d);
          x += nx * push;
          z += nz * push;
          pinched = true;
        }
      }
      if (!pinched) break;
    }

    // 4. Dynamic Body-to-Body Separation (Player <-> Creatures)
    const preSepX = x;
    const preSepZ = z;
    let dynPushed = false;
    for (let i = 0; i < dynamicEntities.length; i++) {
      const other = dynamicEntities[i];
      if (other.id === selfId) continue;
      if (Math.abs(curY - other.y) > 2.2) continue;
      const dx = x - other.x;
      const dz = z - other.z;
      const minD = radius + other.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        const d = Math.sqrt(dSq) || 0.001;
        const push = Math.min(0.65, (minD - d) * 0.58);
        x += (dx / d) * push;
        z += (dz / d) * push;
        dynPushed = true;
      }
    }
    // CRITICAL: Re-enforce fences/walls/closed gates AFTER dynamic separation so crowding never pushes entities through!
    if (dynPushed && (baseBoxes.length > 0 || world.buildingColliders.length > 0)) {
      const postSep = resolveAllSolidBoxes(x, z, 3);
      if (this.didCrossAnyBox(preSepX, preSepZ, postSep.x, postSep.z, curY, radius, baseBoxes, world.buildingColliders, isAi)) {
        x = preSepX;
        z = preSepZ;
      } else {
        x = postSep.x;
        z = postSep.z;
      }
    }

    // 5. Gentle post-collision cliff check (skips decks/stairs & only guards genuine vertical cliffs)
    if (!allowSteepSlope && !this.isOnWalkableDeck(x, curY, z, world, 1.5)) {
      const preCliffX = x;
      const preCliffZ = z;
      const centerSurface = this.getQuickSurfaceHeight(x, curY, z, world);
      let pushX = 0;
      let pushZ = 0;
      const sampleR = radius * 0.96;
      for (let i = 0; i < PhysicsWorld.PERIM_OFFSETS.length; i++) {
        const [ox, oz] = PhysicsWorld.PERIM_OFFSETS[i];
        const sx = x + ox * sampleR;
        const sz = z + oz * sampleR;
        const sh = this.getQuickSurfaceHeight(sx, curY, sz, world);
        const localSlope = (sh - centerSurface) / sampleR;
        if (localSlope > 2.8 && sh > curY + 1.85) {
          const pen = Math.min(0.18, (sh - centerSurface - 1.1) * 0.24);
          pushX -= ox * pen;
          pushZ -= oz * pen;
        }
      }
      if (pushX !== 0 || pushZ !== 0) {
        x += pushX;
        z += pushZ;
        // Re-verify we remain outside nearby solid rock cylinders
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < cols.length; i++) {
            const c = cols[i];
            if (c.y < -50 || curY > c.y + c.height || curY + 1.85 < c.y - 0.4) continue;
            const dx = x - c.x;
            const dz = z - c.z;
            const minD = radius + c.radius + 0.06;
            const dSq = dx * dx + dz * dz;
            if (dSq < minD * minD) {
              const d = Math.sqrt(dSq) || 0.001;
              x = c.x + (dx / d) * minD;
              z = c.z + (dz / d) * minD;
            }
          }
        }
        // Re-enforce solid boxes after cliff push too!
        if (baseBoxes.length > 0 || world.buildingColliders.length > 0) {
          const postCliff = resolveAllSolidBoxes(x, z, 3);
          if (this.didCrossAnyBox(preCliffX, preCliffZ, postCliff.x, postCliff.z, curY, radius, baseBoxes, world.buildingColliders, isAi)) {
            x = preCliffX;
            z = preCliffZ;
          } else {
            x = postCliff.x;
            z = postCliff.z;
          }
        }
      }
    }

    return { x, z };
  }

  private segmentIntersectsBox(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    curY: number,
    radius: number,
    b: BoxCollider,
    isAi = false
  ): boolean {
    if (isAi && b.fullHeightForAi) {
      if (curY >= b.y + 8.0 || curY + 4.0 < b.y - 2.0) return false;
    } else {
      if (curY + 1.85 < b.y || b.y + b.height <= curY + 0.48) return false;
    }
    const effHalfW = Math.max(b.halfW, 0.34);
    const effHalfD = Math.max(b.halfD, 0.34);
    const maxReach = effHalfW + effHalfD + radius + 0.5;
    if (
      Math.min(x0, x1) > b.x + maxReach ||
      Math.max(x0, x1) < b.x - maxReach ||
      Math.min(z0, z1) > b.z + maxReach ||
      Math.max(z0, z1) < b.z - maxReach
    ) {
      return false;
    }
    const cosR = Math.cos(b.rotY);
    const sinR = Math.sin(b.rotY);
    const dx0 = x0 - b.x;
    const dz0 = z0 - b.z;
    const lx0 = dx0 * cosR - dz0 * sinR;
    const lz0 = dx0 * sinR + dz0 * cosR;
    const dx1 = x1 - b.x;
    const dz1 = z1 - b.z;
    const lx1 = dx1 * cosR - dz1 * sinR;
    const lz1 = dx1 * sinR + dz1 * cosR;

    // Slab test against expanded oriented box (ONLY triggers crossing if we actually traversed from outside to opposite side/inside)
    const minX = -effHalfW - radius * 0.45;
    const maxX = effHalfW + radius * 0.45;
    const minZ = -effHalfD - radius * 0.45;
    const maxZ = effHalfD + radius * 0.45;

    // If starting strictly inside, let push-out resolve it instead of freezing
    if (lx0 > minX && lx0 < maxX && lz0 > minZ && lz0 < maxZ) return false;

    let tMin = 0;
    let tMax = 1;
    const segX = lx1 - lx0;
    const segZ = lz1 - lz0;

    if (Math.abs(segX) < 1e-6) {
      if (lx0 < minX || lx0 > maxX) return false;
    } else {
      let t1 = (minX - lx0) / segX;
      let t2 = (maxX - lx0) / segX;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return false;
    }

    if (Math.abs(segZ) < 1e-6) {
      if (lz0 < minZ || lz0 > maxZ) return false;
    } else {
      let t1 = (minZ - lz0) / segZ;
      let t2 = (maxZ - lz0) / segZ;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return false;
    }

    return tMax >= tMin && tMin >= 0 && tMin <= 1;
  }

  private didCrossAnyBox(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    curY: number,
    radius: number,
    baseBoxes: BoxCollider[],
    worldBoxes: BoxCollider[],
    isAi = false
  ): boolean {
    if (Math.hypot(x1 - x0, z1 - z0) < 0.01) return false;
    for (let i = 0; i < baseBoxes.length; i++) {
      if (this.segmentIntersectsBox(x0, z0, x1, z1, curY, radius, baseBoxes[i], isAi)) return true;
    }
    for (let i = 0; i < worldBoxes.length; i++) {
      if (this.segmentIntersectsBox(x0, z0, x1, z1, curY, radius, worldBoxes[i], isAi)) return true;
    }
    return false;
  }

  /**
   * Fast solid-barrier sweep for distant Pals, knockbacks, and companion spawns so nothing
   * can ever pass through fences, closed gates, walls, closed doors, or solid buildings.
   */
  public resolveSolidBoxesOnly(
    curX: number,
    curY: number,
    curZ: number,
    nextX: number,
    nextZ: number,
    radius: number,
    baseBuilder: BaseBuilder,
    world: Archipelago,
    isAi = false
  ): { x: number; z: number } {
    const baseBoxes = baseBuilder.getBoxColliders();
    const worldBoxes = world.buildingColliders;
    if (baseBoxes.length === 0 && worldBoxes.length === 0) {
      return { x: nextX, z: nextZ };
    }
    const totalDx = nextX - curX;
    const totalDz = nextZ - curZ;
    const totalDist = Math.hypot(totalDx, totalDz);
    const maxStep = Math.max(0.28, radius * 0.42);
    const steps = totalDist > maxStep ? Math.min(24, Math.ceil(totalDist / maxStep)) : 1;
    let sx = curX;
    let sz = curZ;
    const stepX = totalDx / steps;
    const stepZ = totalDz / steps;
    for (let s = 0; s < steps; s++) {
      const tx = sx + stepX;
      const tz = sz + stepZ;
      if (this.didCrossAnyBox(sx, sz, tx, tz, curY, radius, baseBoxes, worldBoxes, isAi)) {
        break;
      }
      sx = tx;
      sz = tz;
    }
    return { x: sx, z: sz };
  }

  private isCameraPointBlocked(
    sx: number,
    sy: number,
    sz: number,
    world: Archipelago,
    rockCols: CylinderCollider[],
    boxes: BoxCollider[],
    targetCave: (typeof world.caveRoofVolumes)[number] | undefined,
    rockPad = 0.42,
    terrainClearance = 0.62,
    ignoreExteriorTerrain = false,
    indoorCeilingY = 9999
  ): boolean {
    const boxPad = ignoreExteriorTerrain ? 0.24 : 0.38;

    // 1. Static Colliders (only large rocks/walls — skip thin tree trunks/lanterns so camera doesn't pop!)
    for (let r = 0; r < rockCols.length; r++) {
      const col = rockCols[r];
      if (col.y < -50 || col.radius < 0.78) continue;
      if (sy < col.y - 0.2 || sy > col.y + col.height + 0.45) continue;
      const dx = sx - col.x;
      const dz = sz - col.z;
      const minR = col.radius + rockPad;
      if (dx * dx + dz * dz <= minR * minR) {
        return true;
      }
    }

    // 2. Player-Built Structures & World Castles/Houses (skip overhead roofs/lintels while inside the room)
    const checkBoxList = (list: BoxCollider[]) => {
      for (let bi = 0; bi < list.length; bi++) {
        const b = list[bi];
        if (ignoreExteriorTerrain && (b.id.includes('_roof') || b.id.includes('_lintel') || b.y >= indoorCeilingY - 0.45)) {
          continue;
        }
        if (sy < b.y - boxPad || sy > b.y + b.height + boxPad) continue;
        const dx = sx - b.x;
        const dz = sz - b.z;
        if (Math.abs(dx) > b.halfW + b.halfD + 1.5 || Math.abs(dz) > b.halfW + b.halfD + 1.5) continue;
        const cosR = Math.cos(b.rotY);
        const sinR = Math.sin(b.rotY);
        const lx = dx * cosR - dz * sinR;
        const lz = dx * sinR + dz * cosR;
        if (Math.abs(lx) <= b.halfW + boxPad && Math.abs(lz) <= b.halfD + boxPad) {
          return true;
        }
      }
      return false;
    };
    if (checkBoxList(boxes) || (world.buildingCamBoxes.length > 0 && checkBoxList(world.buildingCamBoxes))) {
      return true;
    }

    // 3. Cave Roof & Dome Shell Volumes (both inside and outside!)
    for (let ci = 0; ci < world.caveRoofVolumes.length; ci++) {
      const cv = world.caveRoofVolumes[ci];
      const d = Math.hypot(sx - cv.x, sz - cv.z);
      if (d > cv.radius + 3.2) continue;

      if (targetCave && targetCave.id === cv.id) {
        if (sy >= cv.ceilingY - 0.35) return true;
        if (d >= cv.radius - 1.25) {
          for (let k = 0; k < rockCols.length; k++) {
            const col = rockCols[k];
            if (
              col.id.startsWith(cv.id) &&
              sy >= col.y - 0.3 &&
              sy <= col.y + col.height &&
              Math.hypot(sx - col.x, sz - col.z) <= col.radius + 0.5
            ) {
              return true;
            }
          }
        }
      } else if (!ignoreExteriorTerrain) {
        if (d <= cv.radius + 0.9 && sy >= cv.y + 1.8 && sy <= cv.ceilingY + 2.8) {
          return true;
        }
      }
    }

    // 9-Point Terrain / Cliff / Mountain Clearance (prevents camera clipping inside mountain ridges or slopes)
    // Skip exterior terrain check when camera is comfortably inside an interior room
    if (!targetCave && !ignoreExteriorTerrain) {
      const groundY = Math.max(
        this.getMaxGroundAround(sx, sz, 0.85, world),
        this.getMaxGroundAround(sx, sz, 1.45, world) - 0.18
      );
      const minSurface = Math.max(groundY, -0.35);
      if (sy < minSurface + terrainClearance) {
        return true;
      }
    }

    return false;
  }

  public isPointIndoors(
    x: number,
    y: number,
    z: number,
    world: Archipelago,
    baseBuilder: BaseBuilder
  ): { indoors: boolean; ceilingY: number } {
    for (let i = 0; i < world.interiorZones.length; i++) {
      const iz = world.interiorZones[i];
      if (
        x >= iz.minX - 0.6 &&
        x <= iz.maxX + 0.6 &&
        z >= iz.minZ - 0.6 &&
        z <= iz.maxZ + 0.6 &&
        y >= iz.minY - 0.4 &&
        y <= iz.ceilingY - 0.25
      ) {
        return { indoors: true, ceilingY: iz.ceilingY };
      }
    }
    for (let i = 0; i < world.caveRoofVolumes.length; i++) {
      const cv = world.caveRoofVolumes[i];
      if (Math.hypot(x - cv.x, z - cv.z) <= cv.radius && y >= cv.y - 0.5 && y <= cv.ceilingY - 0.3) {
        return { indoors: true, ceilingY: cv.ceilingY };
      }
    }
    for (let i = 0; i < baseBuilder.structures.length; i++) {
      const s = baseBuilder.structures[i];
      if (
        s.pieceId !== 'roof' &&
        s.pieceId !== 'flat_roof' &&
        s.pieceId !== 'shrine_roof' &&
        s.pieceId !== 'wood_foundation' &&
        s.pieceId !== 'stone_foundation'
      ) {
        continue;
      }
      if ((s.buildProgress ?? s.buildRequired ?? 4) < (s.buildRequired ?? 4)) continue;
      if (s.y > y + 0.6 && s.y <= y + 6.8) {
        const dx = x - s.x;
        const dz = z - s.z;
        const cosR = Math.cos(s.rotY);
        const sinR = Math.sin(s.rotY);
        const lx = dx * cosR - dz * sinR;
        const lz = dx * sinR + dz * cosR;
        if (Math.abs(lx) <= 2.38 && Math.abs(lz) <= 2.38) {
          return { indoors: true, ceilingY: s.y };
        }
      }
    }
    return { indoors: false, ceilingY: 9999 };
  }

  /**
   * Sweeps from spineOrigin -> shoulderTarget -> goal and pulls camera forward
   * whenever any grey rock, cliff, land hill, tree, wall, or cave sits in the way.
   */
  public resolveCameraRig(
    spineOrigin: THREE.Vector3,
    shoulderTarget: THREE.Vector3,
    goal: THREE.Vector3,
    world: Archipelago,
    baseBuilder: BaseBuilder
  ): THREE.Vector3 {
    const boxes = baseBuilder.getCameraObstructionBoxes();
    let targetCave: (typeof world.caveRoofVolumes)[number] | undefined;
    for (let i = 0; i < world.caveRoofVolumes.length; i++) {
      const cv = world.caveRoofVolumes[i];
      if (Math.hypot(spineOrigin.x - cv.x, spineOrigin.z - cv.z) <= cv.radius && spineOrigin.y <= cv.ceilingY) {
        targetCave = cv;
        break;
      }
    }

    const indoor = this.isPointIndoors(spineOrigin.x, spineOrigin.y, spineOrigin.z, world, baseBuilder);
    const midX = (spineOrigin.x + goal.x) * 0.5;
    const midZ = (spineOrigin.z + goal.z) * 0.5;
    const sweepRadius = Math.hypot(goal.x - spineOrigin.x, goal.z - spineOrigin.z) * 0.5 + 7.5;
    const rockCols = world.getNearbyColliders(midX, midZ, sweepRadius, this.camNearbyCols);

    // Step 1: Ensure shoulderTarget itself is not embedded inside a rock, wall, or cliff
    this.safeTarget.copy(shoulderTarget);
    const shDist = spineOrigin.distanceTo(shoulderTarget);
    if (shDist > 0.05) {
      const shSteps = 4;
      let safeSh = 1.0;
      for (let i = 1; i <= shSteps; i++) {
        const t = i / shSteps;
        const sx = THREE.MathUtils.lerp(spineOrigin.x, shoulderTarget.x, t);
        const sy = THREE.MathUtils.lerp(spineOrigin.y, shoulderTarget.y, t);
        const sz = THREE.MathUtils.lerp(spineOrigin.z, shoulderTarget.z, t);
        if (
          this.isCameraPointBlocked(
            sx,
            sy,
            sz,
            world,
            rockCols,
            boxes,
            targetCave,
            0.26,
            0.42,
            indoor.indoors,
            indoor.ceilingY
          )
        ) {
          safeSh = Math.max(0.15, (i - 1) / shSteps);
          break;
        }
      }
      this.safeTarget.lerpVectors(spineOrigin, shoulderTarget, safeSh);
    }

    // Step 2: Sweep safeTarget -> goal in 16 steps + 3 binary refinement steps (~3x faster & smoother)
    const steps = 16;
    let safeT = 1.0;
    const camRad = indoor.indoors ? 0.24 : 0.36;
    const camClear = indoor.indoors ? 0.35 : 0.58;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sx = THREE.MathUtils.lerp(this.safeTarget.x, goal.x, t);
      const sy = THREE.MathUtils.lerp(this.safeTarget.y, goal.y, t);
      const sz = THREE.MathUtils.lerp(this.safeTarget.z, goal.z, t);
      if (
        this.isCameraPointBlocked(
          sx,
          sy,
          sz,
          world,
          rockCols,
          boxes,
          targetCave,
          camRad,
          camClear,
          indoor.indoors,
          indoor.ceilingY
        )
      ) {
        let lo = (i - 1) / steps;
        let hi = t;
        for (let b = 0; b < 3; b++) {
          const mid = (lo + hi) * 0.5;
          const mx = THREE.MathUtils.lerp(this.safeTarget.x, goal.x, mid);
          const my = THREE.MathUtils.lerp(this.safeTarget.y, goal.y, mid);
          const mz = THREE.MathUtils.lerp(this.safeTarget.z, goal.z, mid);
          if (
            this.isCameraPointBlocked(
              mx,
              my,
              mz,
              world,
              rockCols,
              boxes,
              targetCave,
              camRad,
              camClear,
              indoor.indoors,
              indoor.ceilingY
            )
          ) {
            hi = mid;
          } else {
            lo = mid;
          }
        }
        safeT = Math.max(0.18, lo);
        break;
      }
    }

    this.camOut.lerpVectors(this.safeTarget, goal, safeT);

    // Step 3: Soft push out of overlapping large solid colliders (never kick camera behind player!)
    for (let pass = 0; pass < 2; pass++) {
      for (let r = 0; r < rockCols.length; r++) {
        const col = rockCols[r];
        if (col.y < -50 || col.radius < 0.85) continue;
        if (this.camOut.y < col.y - 0.2 || this.camOut.y > col.y + col.height + 0.4) continue;
        const dx = this.camOut.x - col.x;
        const dz = this.camOut.z - col.z;
        const minR = col.radius + 0.42;
        const dSq = dx * dx + dz * dz;
        if (dSq < minR * minR) {
          const toSpineX = spineOrigin.x - this.camOut.x;
          const toSpineZ = spineOrigin.z - this.camOut.z;
          const toLen = Math.hypot(toSpineX, toSpineZ);
          if (toLen > 0.35) {
            this.camOut.x += (toSpineX / toLen) * 0.35;
            this.camOut.z += (toSpineZ / toLen) * 0.35;
          }
        }
      }
    }

    // Step 4: Hard terrain & ceiling clamp so camera near-plane never clips inside ground or roof
    if (indoor.indoors && !targetCave) {
      const floorY = this.getSurfaceHeight(this.camOut.x, spineOrigin.y, this.camOut.z, world, baseBuilder);
      this.camOut.y = THREE.MathUtils.clamp(
        this.camOut.y,
        floorY + 0.55,
        Math.max(floorY + 0.9, indoor.ceilingY - 0.38)
      );
      return this.camOut;
    }

    const camGround = Math.max(
      this.getSurfaceHeight(this.camOut.x, this.camOut.y, this.camOut.z, world, baseBuilder),
      targetCave ? -999 : this.getMaxGroundAround(this.camOut.x, this.camOut.z, 0.85, world)
    );
    const minY = camGround < -20 ? camGround + 0.78 : Math.max(0.55, camGround + 0.85);
    if (this.camOut.y < minY) {
      if (targetCave) {
        this.camOut.y = Math.min(targetCave.ceilingY - 0.4, minY);
      } else if (minY - this.camOut.y > 1.2) {
        for (let pullFrac = 0.65; pullFrac >= 0.12; pullFrac -= 0.18) {
          this.camOut.lerpVectors(spineOrigin, this.camOut, pullFrac);
          const localMax = this.getMaxGroundAround(this.camOut.x, this.camOut.z, 0.7, world);
          if (this.camOut.y >= localMax + 0.78) break;
          this.camOut.y = Math.max(this.camOut.y, localMax + 0.82);
        }
      } else {
        this.camOut.y = minY;
      }
    }
    return this.camOut;
  }

  public resolveCameraPosition(
    target: THREE.Vector3,
    goal: THREE.Vector3,
    world: Archipelago,
    baseBuilder: BaseBuilder
  ): THREE.Vector3 {
    return this.resolveCameraRig(target, target, goal, world, baseBuilder);
  }
}
