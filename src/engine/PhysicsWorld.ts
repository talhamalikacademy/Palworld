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

  /**
   * Computes exact ground or walkable building height (floors, stairs, roofs, caves) under (x, z).
   */
  public getSurfaceHeight(
    x: number,
    currentY: number,
    z: number,
    world: Archipelago,
    baseBuilder: BaseBuilder
  ): number {
    let bestY = world.getGroundHeight(x, z);

    for (let i = 0; i < world.walkableDecks.length; i++) {
      const dk = world.walkableDecks[i];
      const dx = x - dk.x;
      const dz = z - dk.z;
      const cosR = Math.cos(dk.rotY);
      const sinR = Math.sin(dk.rotY);
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;
      if (Math.abs(lx) <= dk.halfW && Math.abs(lz) <= dk.halfD) {
        const t = dk.halfD > 0 ? THREE.MathUtils.clamp((dk.halfD - lz) / (dk.halfD * 2), 0, 1) : 0.5;
        const deckY = THREE.MathUtils.lerp(dk.startY, dk.endY, t);
        if (currentY >= deckY - 1.55 && deckY > bestY) {
          bestY = deckY;
        }
      }
    }

    for (const cv of world.caveRoofVolumes) {
      if (Math.hypot(x - cv.x, z - cv.z) <= cv.radius - 0.6 && currentY <= cv.ceilingY) {
        bestY = Math.max(bestY, cv.y + 0.2);
      }
    }

    for (const s of baseBuilder.structures) {
      const dx = x - s.x;
      const dz = z - s.z;
      const cosR = Math.cos(s.rotY);
      const sinR = Math.sin(s.rotY);
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;

      if (s.pieceId === 'wood_foundation' || s.pieceId === 'stone_foundation') {
        if (Math.abs(lx) <= 1.56 && Math.abs(lz) <= 1.56) {
          const topY = s.y + (s.pieceId === 'stone_foundation' ? 0.45 : 0.4);
          if (currentY >= topY - 1.25 && topY > bestY) {
            bestY = topY;
          }
        }
      } else if (s.pieceId === 'stairs') {
        if (Math.abs(lx) <= 1.5 && Math.abs(lz) <= 1.6) {
          const t = Math.max(0, Math.min(1, (1.5 - lz) / 3.0));
          const stepY = s.y + t * 2.4;
          if (currentY >= stepY - 1.4 && stepY > bestY) {
            bestY = stepY;
          }
        }
      } else if (s.pieceId === 'roof') {
        if (Math.abs(lx) <= 1.56 && Math.abs(lz) <= 1.56) {
          const t = Math.max(0, Math.min(1, (1.5 - lz) / 3.0));
          const roofTop = s.y + 0.22 + t * 1.33;
          if (currentY >= roofTop - 0.9 && roofTop > bestY) {
            bestY = roofTop;
          }
        }
      }
    }

    return bestY;
  }

  /**
   * Resolves horizontal movement smoothly against local spatial-hash cylinders, boxes, and bodies.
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
    allowSteepSlope: boolean
  ): { x: number; z: number } {
    let x = nextX;
    let z = nextZ;

    // 1. Smooth steep cliff resistance without dead-snagging on small height ledges
    if (!allowSteepSlope) {
      const moveX = x - curX;
      const moveZ = z - curZ;
      const stepDist = Math.hypot(moveX, moveZ);
      if (stepDist > 0.001) {
        const curGround = this.getSurfaceHeight(curX, curY, curZ, world, baseBuilder);
        const targetGround = this.getSurfaceHeight(x, curY, z, world, baseBuilder);
        if (targetGround - curGround > 2.05 && targetGround > curY + 1.35) {
          // Project movement onto slope tangent so player glides along cliff edges smoothly
          const hx =
            this.getSurfaceHeight(curX + 0.6, curY, curZ, world, baseBuilder) -
            this.getSurfaceHeight(curX - 0.6, curY, curZ, world, baseBuilder);
          const hz =
            this.getSurfaceHeight(curX, curY, curZ + 0.6, world, baseBuilder) -
            this.getSurfaceHeight(curX, curY, curZ - 0.6, world, baseBuilder);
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
            x = curX;
            z = curZ;
          }
        }
      }
    }

    // 2. Local Static World Cylinders via O(1) spatial hash grid (4 passes + full resolution prevent clipping/tunneling)
    const cols = world.getNearbyColliders(x, z, radius + 6.5, this.nearbyCols);
    for (let pass = 0; pass < 4; pass++) {
      let pushed = false;
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        if (curY > c.y + c.height || curY + 1.8 < c.y) continue;
        const dx = x - c.x;
        const dz = z - c.z;
        const minD = radius + c.radius;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD) {
          const d = Math.sqrt(dSq) || 0.001;
          const push = Math.min(4.2, minD - d);
          x += (dx / d) * push;
          z += (dz / d) * push;
          pushed = true;
        }
      }
      if (!pushed) break;
    }

    // 3. House Walls, Closed Doors, Stations (Oriented Boxes)
    const boxColliders = baseBuilder.getBoxColliders();
    for (let i = 0; i < boxColliders.length; i++) {
      const b = boxColliders[i];
      if (curY + 1.65 < b.y || curY >= b.y + b.height - 0.15) continue;

      const dx = x - b.x;
      const dz = z - b.z;
      const cosR = Math.cos(b.rotY);
      const sinR = Math.sin(b.rotY);
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;

      const clampX = Math.max(-b.halfW, Math.min(b.halfW, lx));
      const clampZ = Math.max(-b.halfD, Math.min(b.halfD, lz));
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
          const penX = b.halfW + radius - Math.abs(lx);
          const penZ = b.halfD + radius - Math.abs(lz);
          if (penX < penZ) {
            pushLX = lx >= 0 ? penX : -penX;
          } else {
            pushLZ = lz >= 0 ? penZ : -penZ;
          }
        }

        const cosBack = Math.cos(b.rotY);
        const sinBack = Math.sin(b.rotY);
        x += pushLX * cosBack + pushLZ * sinBack;
        z += -pushLX * sinBack + pushLZ * cosBack;
      }
    }

    // 4. Dynamic Body-to-Body Separation (Player <-> Pals & Pal <-> Pal)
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
      }
    }

    return { x, z };
  }

  /**
   * Sweeps from target (player head) toward desired camera goal and pulls camera forward
   * whenever a house wall, roof, cave ceiling/wall, or hill sits between camera and player.
   */
  public resolveCameraPosition(
    target: THREE.Vector3,
    goal: THREE.Vector3,
    world: Archipelago,
    baseBuilder: BaseBuilder
  ): THREE.Vector3 {
    const boxes = baseBuilder.getCameraObstructionBoxes();
    let targetCave: (typeof world.caveRoofVolumes)[number] | undefined;
    for (let i = 0; i < world.caveRoofVolumes.length; i++) {
      const cv = world.caveRoofVolumes[i];
      if (Math.hypot(target.x - cv.x, target.z - cv.z) <= cv.radius && target.y <= cv.ceilingY) {
        targetCave = cv;
        break;
      }
    }

    const steps = 24;
    let safeT = 1.0;
    const pad = 0.28;

    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sx = THREE.MathUtils.lerp(target.x, goal.x, t);
      const sy = THREE.MathUtils.lerp(target.y, goal.y, t);
      const sz = THREE.MathUtils.lerp(target.z, goal.z, t);

      let blocked = false;

      for (let bi = 0; bi < boxes.length; bi++) {
        const b = boxes[bi];
        if (sy < b.y - pad || sy > b.y + b.height + pad) continue;
        const dx = sx - b.x;
        const dz = sz - b.z;
        const cosR = Math.cos(b.rotY);
        const sinR = Math.sin(b.rotY);
        const lx = dx * cosR - dz * sinR;
        const lz = dx * sinR + dz * cosR;
        if (Math.abs(lx) <= b.halfW + pad && Math.abs(lz) <= b.halfD + pad) {
          blocked = true;
          break;
        }
      }

      if (!blocked) {
        for (let ci = 0; ci < world.caveRoofVolumes.length; ci++) {
          const cv = world.caveRoofVolumes[ci];
          const d = Math.hypot(sx - cv.x, sz - cv.z);
          if (d > cv.radius + 3) continue;

          if (targetCave && targetCave.id === cv.id) {
            if (sy >= cv.ceilingY - 0.35) {
              blocked = true;
              break;
            }
            if (d >= cv.radius - 1.25) {
              const near = world.getNearbyColliders(sx, sz, 2.5, this.camNearbyCols);
              for (let k = 0; k < near.length; k++) {
                const col = near[k];
                if (
                  col.id.startsWith(cv.id) &&
                  sy >= col.y - 0.2 &&
                  sy <= col.y + col.height &&
                  Math.hypot(sx - col.x, sz - col.z) <= col.radius + 0.35
                ) {
                  blocked = true;
                  break;
                }
              }
              if (blocked) break;
            }
          } else {
            const near = world.getNearbyColliders(sx, sz, 2.5, this.camNearbyCols);
            for (let k = 0; k < near.length; k++) {
              const col = near[k];
              if (
                col.id.startsWith(cv.id) &&
                sy >= col.y - 0.2 &&
                sy <= col.y + col.height &&
                Math.hypot(sx - col.x, sz - col.z) <= col.radius + 0.35
              ) {
                blocked = true;
                break;
              }
            }
            if (blocked) break;
          }
        }
      }

      if (!blocked && !targetCave) {
        const groundY = world.getGroundHeight(sx, sz);
        const minSurface = Math.max(groundY, -0.35);
        if (sy < minSurface + 0.52) {
          blocked = true;
        }
      }

      if (blocked) {
        safeT = Math.max(0.14, (i - 1) / steps);
        break;
      }
    }

    this.camOut.lerpVectors(target, goal, safeT);
    const camGround = this.getSurfaceHeight(this.camOut.x, this.camOut.y, this.camOut.z, world, baseBuilder);
    const minY = camGround < -20 ? camGround + 0.58 : Math.max(0.55, camGround + 0.58);
    if (this.camOut.y < minY) {
      this.camOut.y = targetCave ? Math.min(targetCave.ceilingY - 0.4, minY) : minY;
    }
    return this.camOut;
  }
}
