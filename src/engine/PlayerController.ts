import * as THREE from 'three';
import {
  CameraAngleMode,
  PlayerAppearance,
  PlayerPosture,
  SPHERES,
  SphereTier,
  WEAPONS,
  WeaponId,
} from '../types/aether';
import { createPaltoonMaterial, getAnimeEyeTexture, getContactShadowTexture } from './Textures';
import { WORLD_MAP_BOUNDS, renderWorldTerrainViewport, worldToNormalizedMap } from './worldTerrain';
import { Archipelago } from './Archipelago';
import { BaseBuilder } from './BaseBuilder';
import { DynamicEntityCollider, PhysicsWorld } from './PhysicsWorld';
import { soundFX } from '../audio/SoundFX';

const _camGoal = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _spineOrigin = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _mapTarget = new THREE.Vector3();
const _mapCamGoal = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _handWorldPos = new THREE.Vector3();

export interface PlayerMoveInput {
  forward: number;
  strafe: number;
  sprint: boolean;
  jumpPressed: boolean;
  jumpHeld?: boolean;
  descendPressed?: boolean;
  dodgePressed: boolean;
}

export class PlayerController {
  /** Original hip height used for riding before per-mount seat measuring. */
  public static readonly DEFAULT_SEAT_Y = 1.36;
  /** Local hip joint height of the avatar bodyPivot (see buildLeg pivots). */
  private static readonly HIP_LOCAL_Y = 0.72;
  private static readonly ESCAPE_ANGLES: readonly (readonly [number, number])[] = [
    [0.52, 0.85],
    [0.2, 0.98],
    [-0.18, 0.98],
    [0.52, -0.85],
  ];
  public readonly root = new THREE.Group();
  private bodyPivot = new THREE.Group();
  private backpackGroup = new THREE.Group();
  private headPivot = new THREE.Group();
  private leftArm = new THREE.Group();
  public readonly shieldSocket = new THREE.Group();
  private rightArm = new THREE.Group();
  private leftLeg = new THREE.Group();
  private rightLeg = new THREE.Group();
  private leftShinGroup = new THREE.Group();
  private rightShinGroup = new THREE.Group();
  private injuryBandageGroup = new THREE.Group();
  private heldMapGroup = new THREE.Group();
  private mapRollPivot = new THREE.Group();
  private leftMapRod!: THREE.Mesh;
  private rightMapRod!: THREE.Mesh;
  private mapCanvas: HTMLCanvasElement | null = null;
  private mapTexture: THREE.CanvasTexture | null = null;
  private mapPinMesh!: THREE.Mesh;
  private slamBallGroup = new THREE.Group();
  private slamRingMesh!: THREE.Mesh;
  private slamBeamMesh!: THREE.Mesh;
  private watchGroup = new THREE.Group();
  private beardGroup = new THREE.Group();
  private ponytailPivot = new THREE.Group();
  private twinTailsGroup = new THREE.Group();
  private shortHairGroup = new THREE.Group();
  private spikyHairGroup = new THREE.Group();
  private matSkin!: THREE.MeshStandardMaterial;
  private matTunic!: THREE.MeshStandardMaterial;
  private matHair!: THREE.MeshStandardMaterial;
  private eyeMat!: THREE.MeshBasicMaterial;
  private shieldAura: THREE.Mesh;
  private heldSphereGroup = new THREE.Group();
  private sphereTopMat!: THREE.MeshStandardMaterial;
  private sphereBotMat!: THREE.MeshStandardMaterial;
  private sphereRingMat!: THREE.MeshBasicMaterial;
  private slashArcMesh!: THREE.Mesh;
  private weaponMeshes: Record<WeaponId, THREE.Object3D>;
  private torchOffhandGroup = new THREE.Group();
  private coldSuitGroup = new THREE.Group();
  private winterBootsMeshes: THREE.Object3D[] = [];
  private mountRadius = 0.85;
  private mountVisualHeight = 1.6;
  private torchMainFlame!: THREE.Mesh;
  private torchOffhandFlame!: THREE.Mesh;
  private torchLight: THREE.PointLight;
  public torchActive = false;
  private equippedWeaponId: WeaponId = 'club';
  private aimingLine: THREE.Line;
  private aimingPoints: THREE.Vector3[] = [];

  public position = new THREE.Vector3(-8, 2.2, 52);
  public velocity = new THREE.Vector3();
  public yaw = 0.25;
  public cameraYaw = 0.25;
  public cameraPitch = 0.22;
  public cameraDistance = 9.2;
  public cameraMode: CameraAngleMode = 'follow';
  public posture: PlayerPosture = 'stand';
  public isTired = false;
  public isOverweight = false;
  public sleepingInBed = false;
  public isLegInjured = false;
  public checkingWatch = false;
  public holdingMap = false;

  public onGround = false;
  public isGliding = false;
  public isSwimming = false;
  public isAimingSphere = false;
  public isHoldingSphereReady = false;
  public isAimingWeapon = false;
  public isGuarding = false;
  public isFluffyShield = false;
  public mountedMode: 'ground' | 'aquatic' | 'flying' | null = null;
  public maxMountJumps = 1;
  public mountRunSpeed = 13.8;
  public mountSprintSpeed = 17.5;
  public mountJumpVel = 13.8;
  public mountStaminaDrainMult = 1.0;
  public mountBankAngle = 0;
  public mountClimbPitch = 0;
  /** Height (world units, above the mount's feet) where the rider's hips should sit — measured from the mount's back. */
  public mountSeatY = PlayerController.DEFAULT_SEAT_Y;
  public mountCollisionRadius = 0.85;
  private mountSeatCur = PlayerController.DEFAULT_SEAT_Y;
  /** Keeps the rider's torso turned toward the crosshair for a moment after aiming / firing while mounted. */
  private riderAimHold = 0;
  private riderTwist = 0;
  private airJumpsUsed = 0;
  public chargeRatio = 0;
  public dodgeTimer = 0;
  private hasProGlider = false;
  private hasTurboSaddle = false;
  private hasHeldSpheres = false;
  private throwAnimTimer = 0;
  private throwHideTimer = 0;

  private attackAnimTimer = 0;
  private attackComboStep = 1;
  private isHeavySlamAnim = false;
  private eatAnimTimer = 0;
  private stepTimer = 0;
  private postureBlend = 1; // 0 = sleep, 0.5 = sit, 1 = stand
  private watchRaiseBlend = 0;
  private mapRaiseBlend = 0;
  private smoothCamDist = 5.8;
  private smoothCamY = Number.NaN;
  private travelSlamTimer = 0;
  private travelArriveTimer = 0;
  private stuckTimer = 0;
  private stuckSide = 1;

  constructor(scene: THREE.Scene) {
    this.weaponMeshes = {
      club: new THREE.Group(),
      torch: new THREE.Group(),
      axe: new THREE.Group(),
      pickaxe: new THREE.Group(),
      spear: new THREE.Group(),
      bow: new THREE.Group(),
      fire_bow: new THREE.Group(),
      shock_baton: new THREE.Group(),
      staff: new THREE.Group(),
      musket: new THREE.Group(),
      handgun: new THREE.Group(),
      assault_rifle: new THREE.Group(),
      bomb: new THREE.Group(),
      fire_bomb: new THREE.Group(),
    };

    this.torchLight = new THREE.PointLight(0xff9a3e, 0, 85, 1.05);
    this.torchLight.position.set(0.35, 1.65, 0.55);
    this.root.add(this.torchLight);

    this.buildAvatar();
    this.buildWeapons();

    // Translucent cyan Guard/Energy Shield bubble visible while blocking or shield active
    this.shieldAura = new THREE.Mesh(
      new THREE.SphereGeometry(1.05, 18, 14),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.22,
        wireframe: true,
      })
    );
    this.shieldAura.position.y = 1.05;
    this.shieldAura.visible = false;
    this.root.add(this.shieldAura);

    for (let i = 0; i < 24; i++) {
      this.aimingPoints.push(new THREE.Vector3());
    }
    const lineGeo = new THREE.BufferGeometry().setFromPoints(this.aimingPoints);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
    });
    this.aimingLine = new THREE.Line(lineGeo, lineMat);
    this.aimingLine.visible = false;
    this.aimingLine.frustumCulled = false;
    scene.add(this.aimingLine);

    // Travel Ball Warp Shockwave Ring & Sky Pillar VFX anchored at feet
    this.slamRingMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.08, 10, 28),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.slamRingMesh.rotation.x = Math.PI / 2;
    this.slamRingMesh.position.y = 0.14;
    this.slamRingMesh.visible = false;
    this.root.add(this.slamRingMesh);

    this.slamBeamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.85, 9.0, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x06b6d4,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.slamBeamMesh.position.y = 4.5;
    this.slamBeamMesh.visible = false;
    this.root.add(this.slamBeamMesh);

    this.slashArcMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.85, 22, 1, -Math.PI * 0.42, Math.PI * 0.84),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.slashArcMesh.rotation.x = -Math.PI / 2;
    this.slashArcMesh.position.set(0, 1.15, 0.32);
    this.slashArcMesh.visible = false;
    this.bodyPivot.add(this.slashArcMesh);

    this.root.scale.setScalar(1.12);
    this.root.position.copy(this.position);
    scene.add(this.root);
  }

  private toonMat(color: string, emissive?: string, emissiveIntensity = 0): THREE.MeshStandardMaterial {
    return createPaltoonMaterial({
      color,
      emissive,
      emissiveIntensity,
      rimColor: emissive ?? '#e2f1ff',
      rimPower: 3.5,
      rimIntensity: 0.14,
    });
  }

  private buildAvatar() {
    this.matSkin = this.toonMat('#e8b995');
    this.matTunic = this.toonMat('#1b5e54');
    const matTealTrim = this.toonMat('#0284c7');
    const matGold = this.toonMat('#eab308');
    const matLeather = this.toonMat('#6b4226');
    const matClothBedroll = this.toonMat('#d6d3d1');
    const matStaffWood = this.toonMat('#b48a5a');
    const matPants = this.toonMat('#273244');
    const matKneePad = this.toonMat('#3f4c63');
    const matBootUpper = this.toonMat('#5a3821');
    const matBootSole = this.toonMat('#18181b');
    const matGlove = this.toonMat('#2b2623');
    const matCrystal = this.toonMat('#38bdf8', '#0284c7', 0.45);
    const matBandage = this.toonMat('#f1f5f9');
    const matBandageSpot = this.toonMat('#b91c1c');
    this.matHair = this.toonMat('#3a2b22');

    const addPart = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.35, 1.35),
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        transparent: true,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    this.root.add(shadow);

    this.root.add(this.bodyPivot);

    // Sculpted sleeveless explorer tunic (teal collar + dark emerald torso + clasps)
    const torsoPts = [
      new THREE.Vector2(0.01, 0.68),
      new THREE.Vector2(0.25, 0.72),
      new THREE.Vector2(0.21, 0.96),
      new THREE.Vector2(0.26, 1.34),
      new THREE.Vector2(0.14, 1.45),
      new THREE.Vector2(0.01, 1.47),
    ];
    addPart(this.bodyPivot, new THREE.LatheGeometry(torsoPts, 16), this.matTunic);

    // Inner teal vest trim & collar
    const collar = addPart(this.bodyPivot, new THREE.TorusGeometry(0.145, 0.032, 8, 18), matTealTrim);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 1.44, 0.01);

    const chestLine = addPart(this.bodyPivot, new THREE.BoxGeometry(0.045, 0.56, 0.03), matTealTrim);
    chestLine.position.set(0, 1.13, 0.232);
    for (let c = 0; c < 3; c++) {
      const clasp = addPart(this.bodyPivot, new THREE.CylinderGeometry(0.018, 0.018, 0.09, 6), matTealTrim);
      clasp.rotation.z = Math.PI / 2;
      clasp.position.set(0, 1.04 + c * 0.14, 0.245);
    }

    // Shoulders
    [-0.255, 0.255].forEach((sx) => {
      const sh = addPart(this.bodyPivot, new THREE.SphereGeometry(0.088, 12, 10), this.matSkin);
      sh.position.set(sx, 1.34, 0);
    });

    // Survival Backpack + Rolled Bedroll + Two Wooden Hiking Staves (hidden when sleeping in bed)
    this.bodyPivot.add(this.backpackGroup);
    const pack = addPart(this.backpackGroup, new THREE.CapsuleGeometry(0.17, 0.28, 6, 12), matLeather);
    pack.scale.set(1.12, 1.0, 0.74);
    pack.position.set(0, 1.12, -0.245);

    const packFlap = addPart(this.backpackGroup, new THREE.BoxGeometry(0.32, 0.14, 0.2), matBootUpper);
    packFlap.position.set(0, 1.24, -0.25);

    const bedroll = addPart(this.backpackGroup, new THREE.CylinderGeometry(0.072, 0.072, 0.38, 12), matClothBedroll);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 1.39, -0.24);
    [-0.1, 0.1].forEach((bx) => {
      const strap = addPart(this.backpackGroup, new THREE.TorusGeometry(0.075, 0.012, 6, 14), matLeather);
      strap.rotation.y = Math.PI / 2;
      strap.position.set(bx, 1.39, -0.24);
    });

    // Twin protruding wooden hiking poles behind left/back pack
    [
      { x: -0.15, z: -0.29, rz: 0.1, h: 0.92 },
      { x: 0.06, z: -0.31, rz: -0.06, h: 0.98 },
    ].forEach((st) => {
      const staff = addPart(this.backpackGroup, new THREE.CylinderGeometry(0.028, 0.024, st.h, 8), matStaffWood);
      staff.position.set(st.x, 1.34, st.z);
      staff.rotation.z = st.rz;
      const grip = addPart(this.backpackGroup, new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8), matClothBedroll);
      grip.position.set(st.x, 1.48, st.z);
      grip.rotation.z = st.rz;
    });

    // Diagonal Leather Chest Straps & Gold-Buckle Belt
    [-1, 1].forEach((side) => {
      const chestStrap = addPart(this.bodyPivot, new THREE.TorusGeometry(0.285, 0.028, 8, 18), matLeather);
      chestStrap.position.set(side * 0.03, 1.12, 0.0);
      chestStrap.rotation.x = 0.78;
      chestStrap.rotation.y = side * 0.34;
    });

    const belt = addPart(this.bodyPivot, new THREE.CylinderGeometry(0.235, 0.25, 0.075, 16), matTealTrim);
    belt.position.set(0, 0.84, 0);
    const waistStrap = addPart(this.bodyPivot, new THREE.CylinderGeometry(0.245, 0.255, 0.04, 16), matLeather);
    waistStrap.position.set(0, 0.82, 0);
    const buckle = addPart(this.bodyPivot, new THREE.TorusGeometry(0.042, 0.012, 6, 12), matGold);
    buckle.position.set(0, 0.83, 0.248);

    // Neck + Detailed Head (cheekbones, ears, brows, anime eyes, spiky hair, chin beard)
    const neck = addPart(this.bodyPivot, new THREE.CylinderGeometry(0.065, 0.078, 0.16, 10), this.matSkin);
    neck.position.set(0, 1.5, 0);

    this.headPivot.position.set(0, 1.65, 0);
    this.bodyPivot.add(this.headPivot);

    const headGeo = new THREE.SphereGeometry(0.205, 20, 18);
    headGeo.scale(0.92, 1.04, 0.96);
    addPart(this.headPivot, headGeo, this.matSkin);

    // Jawline contour & ears
    const jaw = addPart(this.headPivot, new THREE.CylinderGeometry(0.11, 0.06, 0.11, 8), this.matSkin);
    jaw.position.set(0, -0.135, 0.045);
    jaw.rotation.x = -0.22;
    [-0.19, 0.19].forEach((ex) => {
      const ear = addPart(this.headPivot, new THREE.SphereGeometry(0.04, 8, 8), this.matSkin);
      ear.scale.set(0.45, 0.95, 0.72);
      ear.position.set(ex, -0.01, -0.01);
    });

    // Chin Beard / Goatee + Jaw Stubble (matches dark-bearded male hero in screenshots!)
    const chinBeard = addPart(this.beardGroup, new THREE.ConeGeometry(0.068, 0.145, 8), this.matHair);
    chinBeard.rotation.x = Math.PI - 0.15;
    chinBeard.position.set(0, -0.175, 0.115);
    [-0.085, 0.085].forEach((sx) => {
      const sideBeard = addPart(this.beardGroup, new THREE.BoxGeometry(0.048, 0.095, 0.09), this.matHair);
      sideBeard.position.set(sx, -0.105, 0.095);
      sideBeard.rotation.y = sx < 0 ? -0.45 : 0.45;
    });
    const mustache = addPart(this.beardGroup, new THREE.BoxGeometry(0.082, 0.022, 0.03), this.matHair);
    mustache.position.set(0, -0.068, 0.185);
    this.headPivot.add(this.beardGroup);

    const hairGeo = new THREE.SphereGeometry(0.222, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const hairCap = addPart(this.headPivot, hairGeo, this.matHair);
    hairCap.position.y = 0.025;
    hairCap.rotation.x = -0.22;

    // Style 1: Ponytail
    this.ponytailPivot.position.set(0, 0.12, -0.2);
    const ponyPts = [
      new THREE.Vector2(0.04, 0),
      new THREE.Vector2(0.13, -0.16),
      new THREE.Vector2(0.1, -0.34),
      new THREE.Vector2(0.02, -0.48),
    ];
    const pony = addPart(this.ponytailPivot, new THREE.LatheGeometry(ponyPts, 12), this.matHair);
    pony.rotation.x = 0.35;
    this.ponytailPivot.visible = false;
    this.headPivot.add(this.ponytailPivot);

    // Style 2: Twin Tails
    [-1, 1].forEach((side) => {
      const tt = addPart(this.twinTailsGroup, new THREE.LatheGeometry(ponyPts, 10), this.matHair);
      tt.position.set(side * 0.22, 0.08, -0.06);
      tt.rotation.z = side * -0.28;
      tt.rotation.x = 0.2;
    });
    this.twinTailsGroup.visible = false;
    this.headPivot.add(this.twinTailsGroup);

    // Style 3: Short Bob
    const bobMesh = addPart(
      this.shortHairGroup,
      new THREE.SphereGeometry(0.232, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.72),
      this.matHair
    );
    bobMesh.position.set(0, 0.01, -0.03);
    this.shortHairGroup.visible = false;
    this.headPivot.add(this.shortHairGroup);

    // Style 4 (Default Hero): Layered Spiky Hair Locks (back, crown, and sideburns)
    for (let s = 0; s < 10; s++) {
      const ang = (s / 10) * Math.PI * 2;
      const spike = addPart(this.spikyHairGroup, new THREE.ConeGeometry(0.075, 0.25, 6), this.matHair);
      spike.position.set(Math.sin(ang) * 0.165, 0.15 + (s % 2) * 0.05, Math.cos(ang) * -0.155);
      spike.rotation.z = -Math.sin(ang) * 0.72;
      spike.rotation.x = -0.32 - Math.cos(ang) * 0.28;
    }
    [-0.155, 0.155].forEach((sbx) => {
      const sideLock = addPart(this.spikyHairGroup, new THREE.ConeGeometry(0.048, 0.17, 6), this.matHair);
      sideLock.position.set(sbx, 0.01, 0.115);
      sideLock.rotation.x = Math.PI - 0.18;
      sideLock.rotation.z = sbx < 0 ? 0.18 : -0.18;
    });
    this.spikyHairGroup.visible = true;
    this.headPivot.add(this.spikyHairGroup);

    this.eyeMat = new THREE.MeshBasicMaterial({
      map: getAnimeEyeTexture('explorer'),
      transparent: true,
      alphaTest: 0.15,
    });
    const eyeGeo = new THREE.PlaneGeometry(0.078, 0.088);
    const browMat = this.toonMat('#241812');
    [-0.07, 0.07].forEach((ex) => {
      const eye = new THREE.Mesh(eyeGeo, this.eyeMat);
      eye.position.set(ex, 0.0, 0.194);
      eye.rotation.y = ex < 0 ? -0.15 : 0.15;
      this.headPivot.add(eye);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.017, 0.02), browMat);
      brow.position.set(ex, 0.065, 0.192);
      brow.rotation.z = ex < 0 ? 0.14 : -0.14;
      this.headPivot.add(brow);
    });

    const nose = addPart(this.headPivot, new THREE.ConeGeometry(0.02, 0.044, 6), this.matSkin);
    nose.position.set(0, -0.022, 0.205);
    nose.rotation.x = Math.PI * 0.36;
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.009, 0.015), this.toonMat('#9f4e45'));
    mouth.position.set(0, -0.086, 0.182);
    this.headPivot.add(mouth);

    [-0.095, -0.032, 0.032, 0.095].forEach((bx, bi) => {
      const bang = addPart(this.headPivot, new THREE.ConeGeometry(0.046, 0.155, 6), this.matHair);
      bang.position.set(bx, 0.14, 0.172);
      bang.rotation.x = Math.PI - 0.26;
      bang.rotation.z = (bi - 1.5) * 0.2;
    });

    // Arms with Gold-Trimmed Forearm Bracers + Fingerless Explorer Gloves
    const upperArmGeo = new THREE.CapsuleGeometry(0.056, 0.2, 6, 10);
    upperArmGeo.translate(0, -0.11, 0);
    const forearmSleeveGeo = new THREE.CylinderGeometry(0.058, 0.048, 0.22, 10);
    forearmSleeveGeo.translate(0, -0.32, 0);
    const cuffGeo = new THREE.TorusGeometry(0.06, 0.013, 6, 14);
    const handGeo = new THREE.BoxGeometry(0.082, 0.1, 0.082);
    handGeo.translate(0, -0.47, 0.01);

    const buildArmOutfit = (armGroup: THREE.Group, isLeft: boolean) => {
      addPart(armGroup, upperArmGeo, this.matSkin);
      addPart(armGroup, forearmSleeveGeo, this.matTunic);
      const upperCuff = addPart(armGroup, cuffGeo, matGold);
      upperCuff.rotation.x = Math.PI / 2;
      upperCuff.position.y = -0.22;
      const wristTrim = addPart(armGroup, cuffGeo, matGold);
      wristTrim.rotation.x = Math.PI / 2;
      wristTrim.position.y = -0.41;
      addPart(armGroup, handGeo, matGlove);

      if (isLeft) {
        // Faceted Cyan Crystal Wrist Bracelet (matches reference screenshot!)
        for (let b = 0; b < 6; b++) {
          const ang = (b / 6) * Math.PI * 2;
          const gem = addPart(armGroup, new THREE.OctahedronGeometry(0.022, 0), matCrystal);
          gem.position.set(Math.cos(ang) * 0.066, -0.39, Math.sin(ang) * 0.066);
        }
        // Detailed Survival Wristwatch on left wrist (raised on [L])
        this.watchGroup.position.set(-0.042, -0.355, 0.02);
        const strap = addPart(this.watchGroup, new THREE.TorusGeometry(0.054, 0.012, 6, 14), matBootSole);
        strap.rotation.x = Math.PI / 2;
        const bezel = addPart(
          this.watchGroup,
          new THREE.CylinderGeometry(0.032, 0.032, 0.018, 12),
          this.toonMat('#cbd5e1')
        );
        bezel.rotation.z = Math.PI / 2;
        bezel.position.set(-0.024, 0, 0);
        const dial = addPart(
          this.watchGroup,
          new THREE.CylinderGeometry(0.024, 0.024, 0.021, 12),
          this.toonMat('#0f172a', '#38bdf8', 0.45)
        );
        dial.rotation.z = Math.PI / 2;
        dial.position.set(-0.026, 0, 0);
        armGroup.add(this.watchGroup);
      }
    };

    this.leftArm.position.set(-0.28, 1.32, 0);
    buildArmOutfit(this.leftArm, true);
    this.shieldSocket.position.set(0, -0.34, 0.28);
    this.leftArm.add(this.shieldSocket);

    // Capture Orb visibly held in throwing hand
    this.sphereTopMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.4,
      roughness: 0.22,
      metalness: 0.55,
    });
    this.sphereBotMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.25,
      metalness: 0.35,
    });
    this.sphereRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const topHem = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
      this.sphereTopMat
    );
    const botHem = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 14, 10, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48),
      this.sphereBotMat
    );
    const eqRing = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 18), this.sphereRingMat);
    eqRing.rotation.x = Math.PI / 2;
    const coreBtn = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
    );
    coreBtn.position.set(0, 0, 0.145);
    this.heldSphereGroup.add(topHem, botHem, eqRing, coreBtn);
    this.heldSphereGroup.position.set(-0.04, -0.48, 0.14);
    this.heldSphereGroup.visible = false;
    this.leftArm.add(this.heldSphereGroup);

    this.bodyPivot.add(this.leftArm);

    this.rightArm.position.set(0.28, 1.32, 0);
    buildArmOutfit(this.rightArm, false);

    // Travel Ball in right hand during Ground-Slam Teleport
    const travelTopMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.95,
      roughness: 0.18,
      metalness: 0.6,
    });
    const travelBotMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x0284c7,
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.5,
    });
    const tTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.165, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
      travelTopMat
    );
    const tBot = new THREE.Mesh(
      new THREE.SphereGeometry(0.165, 14, 10, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48),
      travelBotMat
    );
    const tRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.172, 0.025, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    tRing.rotation.x = Math.PI / 2;
    const tGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 12, 10),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.slamBallGroup.add(tTop, tBot, tRing, tGlow);
    this.slamBallGroup.position.set(0.03, -0.49, 0.14);
    this.slamBallGroup.visible = false;
    this.rightArm.add(this.slamBallGroup);

    this.bodyPivot.add(this.rightArm);

    // 3D Live Canvas Roll-Out Parchment Map Prop held in front when [M] is pressed
    const parchmentBackMat = new THREE.MeshStandardMaterial({
      color: 0xd6b984,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    if (typeof document !== 'undefined') {
      this.mapCanvas = document.createElement('canvas');
      this.mapCanvas.width = 512;
      this.mapCanvas.height = 512;
      renderWorldTerrainViewport(
        this.mapCanvas,
        512,
        512,
        WORLD_MAP_BOUNDS.centerX,
        WORLD_MAP_BOUNDS.centerZ,
        WORLD_MAP_BOUNDS.spanX,
        null
      );
      this.mapTexture = new THREE.CanvasTexture(this.mapCanvas);
      this.mapTexture.colorSpace = THREE.SRGBColorSpace;
    }
    const mapFaceMat = new THREE.MeshStandardMaterial({
      map: this.mapTexture ?? undefined,
      color: this.mapTexture ? 0xfbf2d8 : 0xe2d4aa,
      roughness: 0.72,
    });
    const mapBackPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.40), parchmentBackMat);
    const mapFaceGroup = new THREE.Group();
    mapFaceGroup.rotation.y = Math.PI;
    const mapFrontSheet = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.36), mapFaceMat);
    mapFrontSheet.position.z = 0.004;
    this.mapPinMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.015, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    this.mapPinMesh.position.set(0, 0, 0.014);
    const pinHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.018, 0.028, 14),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    this.mapPinMesh.add(pinHalo);
    mapFaceGroup.add(mapFrontSheet, this.mapPinMesh);
    this.mapRollPivot.add(mapBackPlane, mapFaceGroup);
    this.heldMapGroup.add(this.mapRollPivot);

    this.leftMapRod = addPart(
      this.heldMapGroup,
      new THREE.CylinderGeometry(0.024, 0.024, 0.44, 10),
      matStaffWood
    );
    this.leftMapRod.position.x = -0.28;
    this.rightMapRod = addPart(
      this.heldMapGroup,
      new THREE.CylinderGeometry(0.024, 0.024, 0.44, 10),
      matStaffWood
    );
    this.rightMapRod.position.x = 0.28;

    this.heldMapGroup.position.set(0, 1.24, 0.44);
    this.heldMapGroup.rotation.x = -0.52;
    this.heldMapGroup.visible = false;
    this.bodyPivot.add(this.heldMapGroup);

    // Detailed Legs: Articulated Thigh + Knee Guard + Cargo Pocket + Laced Hiking Boots + Injury Bandage
    const thighGeo = new THREE.CapsuleGeometry(0.084, 0.22, 6, 12);
    thighGeo.translate(0, -0.14, 0);
    const kneePadGeo = new THREE.BoxGeometry(0.145, 0.11, 0.15);
    const shinGeo = new THREE.CylinderGeometry(0.072, 0.062, 0.24, 10);
    shinGeo.translate(0, -0.12, 0);
    const bootShaftGeo = new THREE.CylinderGeometry(0.076, 0.072, 0.16, 10);
    bootShaftGeo.translate(0, -0.26, 0);
    const bootFootGeo = new THREE.BoxGeometry(0.145, 0.09, 0.25);
    bootFootGeo.translate(0, -0.34, 0.045);
    const bootSoleGeo = new THREE.BoxGeometry(0.155, 0.036, 0.265);
    bootSoleGeo.translate(0, -0.38, 0.045);
    const laceStrapGeo = new THREE.BoxGeometry(0.152, 0.024, 0.09);

    const buildLeg = (legGroup: THREE.Group, shinGroup: THREE.Group, side: -1 | 1) => {
      addPart(legGroup, thighGeo, matPants);
      const pocket = addPart(legGroup, new THREE.BoxGeometry(0.045, 0.13, 0.11), matKneePad);
      pocket.position.set(side * 0.08, -0.16, 0.01);

      const knee = addPart(legGroup, kneePadGeo, matKneePad);
      knee.position.set(0, -0.29, 0.018);

      shinGroup.position.set(0, -0.32, 0);
      addPart(shinGroup, shinGeo, matPants);
      addPart(shinGroup, bootShaftGeo, matBootUpper);
      addPart(shinGroup, bootFootGeo, matBootUpper);
      addPart(shinGroup, bootSoleGeo, matBootSole);
      [0, 0.055].forEach((ly) => {
        const strap = addPart(shinGroup, laceStrapGeo, matGold);
        strap.position.set(0, -0.22 - ly, 0.03);
      });
      // Visible Winter Snow Boot fur cuff & insulated tread overlay (shown when Winter Boots crafted!)
      const matSnowFur = this.toonMat('#f8fafc');
      const matArcticBlue = this.toonMat('#0284c7');
      const bootOverlay = new THREE.Group();
      const furCuff = addPart(bootOverlay, new THREE.TorusGeometry(0.088, 0.026, 6, 12), matSnowFur);
      furCuff.rotation.x = Math.PI * 0.5;
      furCuff.position.set(0, -0.18, 0);
      const warmBoot = addPart(bootOverlay, new THREE.BoxGeometry(0.165, 0.12, 0.275), matArcticBlue);
      warmBoot.position.set(0, -0.33, 0.048);
      bootOverlay.visible = false;
      shinGroup.add(bootOverlay);
      this.winterBootsMeshes.push(bootOverlay);
      legGroup.add(shinGroup);
    };

    this.leftLeg.position.set(-0.12, 0.72, 0);
    buildLeg(this.leftLeg, this.leftShinGroup, -1);
    this.bodyPivot.add(this.leftLeg);

    this.rightLeg.position.set(0.12, 0.72, 0);
    buildLeg(this.rightLeg, this.rightShinGroup, 1);
    this.injuryBandageGroup.visible = false;
    this.bodyPivot.add(this.rightLeg);

    // Visible Player Arctic Cold Suit Parka & White Fur Collar (shown when Cold Suit crafted!)
    const matParka = this.toonMat('#dc2626');
    const matParkaTrim = this.toonMat('#f8fafc');
    const parkaChest = addPart(this.coldSuitGroup, new THREE.BoxGeometry(0.49, 0.58, 0.31), matParka);
    parkaChest.position.set(0, 1.02, 0);
    const furCollar = addPart(this.coldSuitGroup, new THREE.TorusGeometry(0.24, 0.075, 8, 16), matParkaTrim);
    furCollar.rotation.x = Math.PI * 0.5;
    furCollar.position.set(0, 1.32, 0);
    const furHem = addPart(this.coldSuitGroup, new THREE.BoxGeometry(0.51, 0.08, 0.33), matParkaTrim);
    furHem.position.set(0, 0.74, 0);
    const beltGold = addPart(this.coldSuitGroup, new THREE.BoxGeometry(0.52, 0.06, 0.34), matGold);
    beltGold.position.set(0, 0.92, 0);
    this.coldSuitGroup.visible = false;
    this.bodyPivot.add(this.coldSuitGroup);
  }

  public setColdGearVisuals(hasSuit: boolean, hasBoots: boolean) {
    this.coldSuitGroup.visible = hasSuit;
    for (const b of this.winterBootsMeshes) {
      b.visible = hasBoots;
    }
  }

  public applyAppearance(appearance: PlayerAppearance) {
    this.matSkin.color.set(appearance.skinTone);
    this.matTunic.color.set(appearance.outfitColor);
    this.matHair.color.set(appearance.hairColor);
    this.eyeMat.map = getAnimeEyeTexture('explorer', false, 4, appearance.eyeColor);
    this.eyeMat.needsUpdate = true;

    this.ponytailPivot.visible = appearance.hairStyle === 'ponytail';
    this.twinTailsGroup.visible = appearance.hairStyle === 'twintails';
    this.shortHairGroup.visible = appearance.hairStyle === 'short';
    this.spikyHairGroup.visible = appearance.hairStyle === 'spiky';
    this.beardGroup.visible = appearance.hairStyle === 'spiky' || appearance.presetId === 'ranger' || appearance.presetId === 'champion';
  }

  private buildWeapons() {
    const woodMat = this.toonMat('#854d0e');
    const stoneMat = this.toonMat('#94a3b8');
    const goldMat = this.toonMat('#facc15');
    const shockMat = this.toonMat('#22d3ee', '#06b6d4', 0.75);
    const steelMat = this.toonMat('#cbd5e1');

    // Wooden Stick / Club
    const club = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.045, 0.95, 10), woodMat);
    club.rotation.x = Math.PI / 2;
    club.position.set(0, -0.46, 0.4);
    this.weaponMeshes.club.add(club);

    // Hand-held Torch (Right-Hand Weapon + Off-hand Toggleable Torch)
    const charMat = this.toonMat('#27272a');
    const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 });
    const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const buildTorchVisual = (target: THREE.Group, isOffhand: boolean) => {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.78, 8), woodMat);
      handle.rotation.x = Math.PI / 2;
      handle.position.set(0, -0.46, 0.34);
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.18, 8), charMat);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.set(0, -0.46, 0.7);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 7), flameOuterMat);
      flame.position.set(0, -0.34, 0.78);
      const core = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), flameInnerMat);
      core.position.set(0, -0.02, 0);
      flame.add(core);
      target.add(handle, wrap, flame);
      if (isOffhand) {
        this.torchOffhandFlame = flame;
      } else {
        this.torchMainFlame = flame;
      }
    };
    buildTorchVisual(this.weaponMeshes.torch as THREE.Group, false);
    buildTorchVisual(this.torchOffhandGroup, true);
    this.torchOffhandGroup.visible = false;
    this.leftArm.add(this.torchOffhandGroup);

    // Stone Axe
    const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 8), woodMat);
    axeHandle.rotation.x = Math.PI / 2;
    axeHandle.position.set(0, -0.46, 0.42);
    const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.24), stoneMat);
    axeBlade.position.set(0.12, -0.46, 0.8);
    this.weaponMeshes.axe.add(axeHandle, axeBlade);

    // Stone Pickaxe
    const pickHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 8), woodMat);
    pickHandle.rotation.x = Math.PI / 2;
    pickHandle.position.set(0, -0.46, 0.42);
    const pickHead = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.1), stoneMat);
    pickHead.position.set(0, -0.46, 0.84);
    this.weaponMeshes.pickaxe.add(pickHandle, pickHead);

    // Stone Spear
    const spearShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.65, 8), woodMat);
    spearShaft.rotation.x = Math.PI / 2;
    spearShaft.position.set(0, -0.46, 0.5);
    const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 6), stoneMat);
    spearTip.rotation.x = Math.PI / 2;
    spearTip.position.set(0, -0.46, 1.35);
    this.weaponMeshes.spear.add(spearShaft, spearTip);

    // Hunting Bow
    const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 8, 16, Math.PI), woodMat);
    bowArc.rotation.z = -Math.PI / 2;
    bowArc.position.set(0, -0.42, 0.28);
    this.weaponMeshes.bow.add(bowArc);

    // Fire Bow
    const fireBowMat = this.toonMat('#f97316', '#ef4444', 0.65);
    const fireArc = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.04, 8, 16, Math.PI), fireBowMat);
    fireArc.rotation.z = -Math.PI / 2;
    fireArc.position.set(0, -0.42, 0.28);
    const fireGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), this.toonMat('#fde047', '#f59e0b', 0.9));
    fireGem.position.set(0, -0.42, 0.72);
    this.weaponMeshes.fire_bow.add(fireArc, fireGem);

    // Shock Baton
    const batonShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.85, 10), steelMat);
    batonShaft.rotation.x = Math.PI / 2;
    batonShaft.position.set(0, -0.46, 0.35);
    const batonCoil = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 14), shockMat);
    batonCoil.position.set(0, -0.46, 0.78);
    this.weaponMeshes.shock_baton.add(batonShaft, batonCoil);

    // Power Staff
    const staffShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 8), goldMat);
    staffShaft.rotation.x = Math.PI / 2;
    staffShaft.position.set(0, -0.44, 0.4);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), shockMat);
    orb.position.set(0, -0.44, 1.2);
    this.weaponMeshes.staff.add(staffShaft, orb);

    const gunMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.78 });

    // Coarse Musket
    const musketStock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.75), woodMat);
    musketStock.position.set(0, -0.46, 0.35);
    const musketBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.05, 8), gunMetalMat);
    musketBarrel.rotation.x = Math.PI / 2;
    musketBarrel.position.set(0, -0.4, 0.72);
    this.weaponMeshes.musket.add(musketStock, musketBarrel);

    // Makeshift Handgun
    const pistolGrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.08), woodMat);
    pistolGrip.position.set(0, -0.5, 0.22);
    pistolGrip.rotation.x = 0.25;
    const pistolSlide = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.42), gunMetalMat);
    pistolSlide.position.set(0, -0.4, 0.36);
    this.weaponMeshes.handgun.add(pistolGrip, pistolSlide);

    // Tactical Field Rifle
    const rifleBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.72), gunMetalMat);
    rifleBody.position.set(0, -0.44, 0.42);
    const rifleBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.52, 8), steelMat);
    rifleBarrel.rotation.x = Math.PI / 2;
    rifleBarrel.position.set(0, -0.41, 0.96);
    const rifleMag = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.22, 0.09), gunMetalMat);
    rifleMag.position.set(0, -0.56, 0.48);
    rifleMag.rotation.x = -0.18;
    const rifleOptic = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.2), shockMat);
    rifleOptic.position.set(0, -0.35, 0.42);
    this.weaponMeshes.assault_rifle.add(rifleBody, rifleBarrel, rifleMag, rifleOptic);

    // Iron Bomb (Handheld Fuse Grenade)
    const bombShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 10),
      this.toonMat('#334155', '#1e293b', 0.15)
    );
    bombShell.position.set(0, -0.46, 0.18);
    const bombCap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.06, 8), steelMat);
    bombCap.position.set(0, -0.32, 0.18);
    const bombFuse = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 6), woodMat);
    bombFuse.position.set(0.02, -0.26, 0.18);
    bombFuse.rotation.z = -0.35;
    const bombSpark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.036, 0),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    bombSpark.position.set(0.04, -0.22, 0.18);
    this.weaponMeshes.bomb.add(bombShell, bombCap, bombFuse, bombSpark);

    // Fire Bomb (Ember Incendiary Bomb)
    const fbShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 12, 10),
      this.toonMat('#7c2d12', '#ea580c', 0.65)
    );
    fbShell.position.set(0, -0.46, 0.18);
    const fbBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.152, 0.02, 6, 16),
      goldMat
    );
    fbBand.rotation.x = Math.PI / 2;
    fbBand.position.set(0, -0.46, 0.18);
    const fbFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.14, 7),
      flameOuterMat
    );
    fbFlame.position.set(0.02, -0.26, 0.18);
    this.weaponMeshes.fire_bomb.add(fbShell, fbBand, fbFlame);

    Object.values(this.weaponMeshes).forEach((m) => {
      m.visible = false;
      this.rightArm.add(m);
    });
  }

  public setProGlider(enabled: boolean) {
    this.hasProGlider = enabled;
  }

  public setTurboSaddle(enabled: boolean) {
    this.hasTurboSaddle = enabled;
  }

  public setEquippedWeapon(id: WeaponId | null) {
    if (!id) {
      (Object.keys(this.weaponMeshes) as WeaponId[]).forEach((k) => {
        this.weaponMeshes[k].visible = false;
      });
      return;
    }
    this.equippedWeaponId = id;
    (Object.keys(this.weaponMeshes) as WeaponId[]).forEach((k) => {
      this.weaponMeshes[k].visible = k === id;
    });
  }

  public setTorchActive(active: boolean) {
    this.torchActive = active;
  }

  public triggerAttackAnim(comboStep = 1, isHeavySlam = false) {
    this.attackAnimTimer = isHeavySlam ? 0.42 : 0.28;
    this.attackComboStep = comboStep;
    this.isHeavySlamAnim = isHeavySlam;
  }

  public triggerEatAnim() {
    this.eatAnimTimer = 0.68;
  }

  public setHeldSphereState(tier: SphereTier, hasSpheres: boolean, isPreparingThrow: boolean) {
    this.hasHeldSpheres = hasSpheres;
    this.isHoldingSphereReady = isPreparingThrow && hasSpheres;
    const color = SPHERES[tier].color;
    this.sphereTopMat.color.set(color);
    this.sphereTopMat.emissive.set(tier === 'dark' ? '#9333ea' : color);
    this.sphereTopMat.emissiveIntensity =
      tier === 'dark' ? (this.isHoldingSphereReady ? 1.35 : 0.65) : this.isHoldingSphereReady ? 0.95 : 0.35;
    this.sphereBotMat.color.set(tier === 'dark' ? '#111827' : '#f8fafc');
    this.sphereRingMat.color.set(tier === 'dark' ? '#c084fc' : color);
    this.heldSphereGroup.visible =
      hasSpheres && this.throwHideTimer <= 0 && !this.isFluffyShield;
  }

  public triggerSphereThrowAnim() {
    this.throwAnimTimer = 0.34;
    this.throwHideTimer = 0.3;
    this.heldSphereGroup.visible = false;
  }

  public isTeleporting(): boolean {
    return this.travelSlamTimer > 0 || this.travelArriveTimer > 0;
  }

  public triggerTravelSlam() {
    this.holdingMap = false;
    this.travelSlamTimer = 1.35;
    this.travelArriveTimer = 0;
    this.bodyPivot.visible = true;
  }

  public triggerTravelArrive() {
    this.travelSlamTimer = 0;
    this.travelArriveTimer = 0.95;
    this.bodyPivot.visible = true;
    this.slamBallGroup.visible = false;
  }

  public refreshHeldMapTexture(px: number, pz: number, discoveredShrines: string[] = []) {
    if (this.mapCanvas && this.mapTexture) {
      renderWorldTerrainViewport(
        this.mapCanvas,
        512,
        512,
        WORLD_MAP_BOUNDS.centerX,
        WORLD_MAP_BOUNDS.centerZ,
        WORLD_MAP_BOUNDS.spanX,
        null
      );
      const ctx = this.mapCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = 'rgba(243, 226, 178, 0.16)';
        ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = 'rgba(120, 74, 32, 0.65)';
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, 502, 502);
        if (discoveredShrines.length > 0) {
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(468, 44, 10, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      this.mapTexture.needsUpdate = true;
    }
    const { nx, ny } = worldToNormalizedMap(px, pz);
    if (this.mapPinMesh) {
      this.mapPinMesh.position.set((nx - 0.5) * 0.5, (0.5 - ny) * 0.34, 0.014);
    }
  }

  public getSphereHandWorldPos(out: THREE.Vector3): THREE.Vector3 {
    const prevLeftX = this.leftArm.rotation.x;
    const prevLeftZ = this.leftArm.rotation.z;
    this.root.rotation.y = this.yaw;
    if (this.leftArm.rotation.x > -1.45) {
      this.leftArm.rotation.x = -1.95;
      this.leftArm.rotation.z = -0.22;
    }
    this.root.updateMatrixWorld(true);
    this.heldSphereGroup.getWorldPosition(_handWorldPos);
    out.copy(_handWorldPos);
    this.leftArm.rotation.x = prevLeftX;
    this.leftArm.rotation.z = prevLeftZ;
    return out;
  }

  /** How far the rider is lifted above the default riding seat (0 when on foot). */
  public getRideLift(): number {
    return this.mountedMode !== null ? this.mountSeatCur - PlayerController.DEFAULT_SEAT_Y : 0;
  }

  /** Set the measured saddle height of the mount (hips rest cleanly on top of the pal's back). */
  public setMountSeat(seatY: number | null, collisionRadius = 0.85) {
    this.mountSeatY = seatY === null ? PlayerController.DEFAULT_SEAT_Y : THREE.MathUtils.clamp(seatY, 0.95, 8.5);
    this.mountCollisionRadius = seatY === null ? 0.85 : THREE.MathUtils.clamp(collisionRadius, 0.8, 2.8);
    if (seatY === null) {
      this.mountVisualHeight = 1.6;
      this.mountRadius = 0.85;
    }
  }

  /** Set the full visual bounding height & radius of a mounted Pal so huge mounts frame head-to-toe with zero clipping! */
  public setMountBounds(height: number, radius: number) {
    this.mountVisualHeight = THREE.MathUtils.clamp(height, 1.5, 22);
    this.mountRadius = THREE.MathUtils.clamp(radius, 0.85, 14);
  }

  /** Called when the rider casts a pal power: keep the torso + weapon arm pointed at the crosshair briefly. */
  public notifyRiderAim() {
    if (this.mountedMode !== null) this.riderAimHold = 1.1;
  }

  public getAimThrowOrigin(out: THREE.Vector3): THREE.Vector3 {
    out.set(this.position.x, this.position.y + 1.55 + this.getRideLift(), this.position.z);
    return out;
  }

  public getAimThrowVelocity(out: THREE.Vector3): THREE.Vector3 {
    const speed = 23.5;
    const pitch = Math.max(-0.22, Math.min(0.68, -this.cameraPitch + 0.25));
    out.set(
      Math.sin(this.cameraYaw) * Math.cos(pitch) * -speed,
      Math.sin(pitch) * speed,
      Math.cos(this.cameraYaw) * Math.cos(pitch) * -speed
    );
    return out;
  }

  public setCutscenePose(hidden: boolean) {
    this.root.visible = !hidden;
  }

  public snapPosture(posture: PlayerPosture) {
    this.posture = posture;
    this.postureBlend = posture === 'stand' ? 1 : posture === 'sit' ? 0.5 : 0;
  }

  public snapCamera(
    camera: THREE.PerspectiveCamera,
    world: Archipelago,
    baseBuilder: BaseBuilder,
    physics: PhysicsWorld
  ) {
    this.applyCameraPosition(camera, world, baseBuilder, physics, 0.016, true);
  }

  private applyCameraPosition(
    camera: THREE.PerspectiveCamera,
    world: Archipelago,
    baseBuilder: BaseBuilder,
    physics: PhysicsWorld,
    dt: number,
    instant: boolean
  ) {
    const anyAim = this.isAimingSphere || this.isAimingWeapon;
    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);
    const cosP = Math.cos(this.cameraPitch);
    const sinP = Math.sin(this.cameraPitch);

    const rideLift = this.getRideLift();
    if (this.cameraMode === 'first_person') {
      const eyeHeight = (this.posture === 'sleep' ? 0.56 : this.posture === 'sit' ? 1.05 : 1.62) + rideLift;
      _camGoal.set(this.position.x, this.position.y + eyeHeight, this.position.z);
      const minFloor = physics.getSurfaceHeight(_camGoal.x, _camGoal.y, _camGoal.z, world, baseBuilder) + 0.45;
      if (_camGoal.y < minFloor) _camGoal.y = minFloor;
      _camTarget.set(
        _camGoal.x - sinY * cosP * 8,
        _camGoal.y - sinP * 8,
        _camGoal.z - cosY * cosP * 8
      );
      if (instant) {
        camera.position.copy(_camGoal);
      } else {
        camera.position.lerp(_camGoal, Math.min(1, dt * 24));
      }
      camera.lookAt(_camTarget);
      return;
    }

    const inWideBossArena = Math.abs(this.position.z - 48000) < 520;
    let dist = anyAim ? 4.4 : this.cameraDistance + (inWideBossArena ? 2.6 : 0);
    let rightShoulder = anyAim ? 0.98 : 0.72;
    let targetH = (this.posture === 'sleep' ? 0.54 : this.posture === 'sit' ? 0.94 : 1.18) + rideLift;
    let orbitYaw = this.cameraYaw;
    let orbitPitch = this.cameraPitch;

    // Dynamic Wide Overhead Framing for GIANT Mounted & Alpha Fusion Pokemon (fixes Image 9 clipping!)
    let targetFov = 62;
    if (this.mountedMode !== null) {
      const giantFactor = Math.max(0, this.mountVisualHeight - 2.6) + Math.max(0, this.mountRadius - 1.4) * 1.15;
      dist += Math.min(28, rideLift * 2.1 + giantFactor * 2.45);
      targetH = Math.max(targetH, Math.min(10.5, this.mountVisualHeight * 0.52));
      if (giantFactor > 1.2) {
        orbitPitch = Math.max(orbitPitch, Math.min(0.62, 0.28 + giantFactor * 0.045));
        targetFov = Math.min(76, 62 + giantFactor * 1.8);
      }
    }
    if (Math.abs(camera.fov - targetFov) > 0.15) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7.5, dt);
      camera.updateProjectionMatrix();
    }

    const indoorInfo = physics.isPointIndoors(
      this.position.x,
      this.position.y + 0.6,
      this.position.z,
      world,
      baseBuilder
    );

    if (this.cameraMode === 'close_legs') {
      dist = 2.45 + Math.min(2.2, rideLift * 0.9);
      rightShoulder = 0.12;
      targetH = (this.posture === 'sleep' ? 0.42 : 0.68) + rideLift * 0.8;
      orbitPitch = THREE.MathUtils.clamp(this.cameraPitch, -0.08, 0.35);
    } else if (this.cameraMode === 'side') {
      dist = 3.5 + Math.min(2.6, rideLift * 1.1);
      rightShoulder = 0;
      targetH = (this.posture === 'sleep' ? 0.5 : 1.04) + rideLift;
      orbitYaw = this.yaw + Math.PI * 0.5;
      orbitPitch = 0.16;
    }

    if (indoorInfo.indoors && this.travelSlamTimer <= 0 && this.travelArriveTimer <= 0) {
      dist = Math.min(dist, 3.05);
      rightShoulder = Math.min(rightShoulder, 0.28);
      orbitPitch = THREE.MathUtils.clamp(orbitPitch, -0.16, 0.28);
    }

    let skyCamLift = 0;
    if (this.travelSlamTimer > 0) {
      const e = 1.35 - this.travelSlamTimer;
      const asc = THREE.MathUtils.smoothstep(e, 0.3, 1.35);
      skyCamLift = asc * 26.0;
      dist += asc * 11.5;
      orbitYaw += asc * 0.85;
      orbitPitch = THREE.MathUtils.lerp(orbitPitch, 0.68, asc);
    } else if (this.travelArriveTimer > 0) {
      const t = this.travelArriveTimer / 0.95;
      const desc = THREE.MathUtils.smoothstep(t, 0, 1);
      skyCamLift = desc * 22.0;
      dist += desc * 9.0;
      orbitYaw -= desc * 0.65;
      orbitPitch = THREE.MathUtils.lerp(orbitPitch, 0.62, desc);
    }

    const oSinY = Math.sin(orbitYaw);
    const oCosY = Math.cos(orbitYaw);
    const oCosP = Math.cos(orbitPitch);
    const oSinP = Math.sin(orbitPitch);

    if (instant || !Number.isFinite(this.smoothCamY)) {
      this.smoothCamY = this.position.y;
    } else if (Math.abs(this.position.y - this.smoothCamY) > 4.5) {
      // Teleport / fast travel: snap immediately
      this.smoothCamY = this.position.y;
    } else {
      // Smoothly follow minor terrain bumps & stairs so running feels silky-smooth
      this.smoothCamY = THREE.MathUtils.damp(this.smoothCamY, this.position.y, 16, dt);
    }
    const camAnchorY = this.smoothCamY;

    _spineOrigin.set(this.position.x, camAnchorY + targetH, this.position.z);
    _camTarget.set(
      this.position.x + oCosY * rightShoulder,
      camAnchorY + targetH,
      this.position.z - oSinY * rightShoulder
    );
    _camGoal.set(
      _camTarget.x + oSinY * oCosP * dist,
      _camTarget.y + oSinP * dist + skyCamLift,
      _camTarget.z + oCosY * oCosP * dist
    );
    if (indoorInfo.indoors && skyCamLift <= 0.01) {
      _camGoal.y = Math.min(_camGoal.y, indoorInfo.ceilingY - 0.42);
    }

    if (skyCamLift > 0.1) {
      camera.position.copy(_camGoal);
      camera.lookAt(_camTarget);
      return;
    }

    const maxSafeCam = physics.resolveCameraRig(_spineOrigin, _camTarget, _camGoal, world, baseBuilder);
    const minThirdPersonDist = indoorInfo.indoors ? 1.15 : 1.55;
    const rawSafeDist = Math.max(minThirdPersonDist, _camTarget.distanceTo(maxSafeCam));
    const goalDist = _camTarget.distanceTo(_camGoal);
    const clampedTargetDist = Math.min(goalDist, rawSafeDist);

    if (instant) {
      this.smoothCamDist = clampedTargetDist;
    } else if (clampedTargetDist < this.smoothCamDist) {
      // Smooth rapid pull-in (no jarring 1-frame snap to extreme close-up!)
      this.smoothCamDist = THREE.MathUtils.damp(this.smoothCamDist, clampedTargetDist, 18, dt);
    } else {
      this.smoothCamDist = THREE.MathUtils.damp(this.smoothCamDist, clampedTargetDist, 9.5, dt);
    }

    const frac = goalDist > 0.001 ? THREE.MathUtils.clamp(this.smoothCamDist / goalDist, 0.16, 1) : 1;
    _camDesired.lerpVectors(_camTarget, _camGoal, frac);

    if (this.mapRaiseBlend > 0.03) {
      const mapBlend = THREE.MathUtils.smoothstep(this.mapRaiseBlend, 0.04, 0.96);
      this.root.updateMatrixWorld(true);
      _mapTarget.set(0, 1.24, 0.44);
      this.root.localToWorld(_mapTarget);
      _mapCamGoal.set(-0.34, 1.72, -0.44);
      this.root.localToWorld(_mapCamGoal);
      const mapFloor = physics.getSurfaceHeight(_mapCamGoal.x, _mapCamGoal.y, _mapCamGoal.z, world, baseBuilder) + 0.35;
      if (_mapCamGoal.y < mapFloor) _mapCamGoal.y = mapFloor;
      _camTarget.lerp(_mapTarget, mapBlend);
      _camDesired.lerp(_mapCamGoal, mapBlend);
    }

    camera.position.copy(_camDesired);
    camera.lookAt(_camTarget);
  }

  public addVelocityImpulse(vx: number, vz: number, vy = 0) {
    this.velocity.x = vx;
    this.velocity.z = vz;
    if (vy !== 0) this.velocity.y = Math.max(this.velocity.y, vy);
    this.dodgeTimer = Math.max(this.dodgeTimer, 0.24);
  }

  public update(
    dt: number,
    elapsed: number,
    input: PlayerMoveInput,
    stamina: number,
    world: Archipelago,
    baseBuilder: BaseBuilder,
    physics: PhysicsWorld,
    dynamicEntities: DynamicEntityCollider[],
    camera: THREE.PerspectiveCamera,
    skipCamera = false
  ): { staminaDrain: number; staminaRegen: number; hitUpdraft: boolean } {
    let staminaDrain = 0;
    let staminaRegen = 0;
    const hitUpdraft = false;

    const hasMoveCmd = Math.hypot(input.forward, input.strafe) > 0.1 || input.jumpPressed;
    if (this.posture !== 'stand' && hasMoveCmd && !skipCamera && !this.holdingMap && !this.sleepingInBed) {
      this.posture = 'stand';
    }

    const canMoveOnFoot = !this.sleepingInBed && (this.posture === 'stand' || this.mountedMode !== null);

    const weightDrainMult = this.isOverweight ? 2.25 : 1.0;
    const dodgeCost = Math.round(14 * weightDrainMult);
    if (canMoveOnFoot && input.dodgePressed && this.dodgeTimer <= 0 && stamina >= dodgeCost) {
      this.dodgeTimer = 0.28;
      staminaDrain += dodgeCost;
      const moveAngle = this.cameraYaw;
      const dodgeSpd = this.isOverweight ? 12.0 : 19.5;
      this.velocity.x = -Math.sin(moveAngle) * dodgeSpd;
      this.velocity.z = -Math.cos(moveAngle) * dodgeSpd;
      soundFX.playGliderOpen();
    }
    if (this.dodgeTimer > 0) this.dodgeTimer -= dt;

    _forward.set(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw));
    _right.set(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw));

    const rawMoveX = _forward.x * input.forward + _right.x * input.strafe;
    const rawMoveZ = _forward.z * input.forward + _right.z * input.strafe;
    const moveX = canMoveOnFoot ? rawMoveX : 0;
    const moveZ = canMoveOnFoot ? rawMoveZ : 0;
    const moveLen = Math.hypot(moveX, moveZ);

    const anyAim = this.isAimingSphere || this.isAimingWeapon;
    const isShieldActive = this.isGuarding || this.isFluffyShield;
    const isRiding = this.mountedMode !== null;
    const canSprint =
      input.sprint &&
      stamina > 2 &&
      moveLen > 0.1 &&
      !anyAim &&
      !isShieldActive &&
      canMoveOnFoot &&
      !this.isTired;
    const mountBoost = this.hasTurboSaddle ? 1.38 : 1.0;
    const sprintBoost = this.hasProGlider ? 1.25 : 1.0;
    const tiredMult = this.isTired && !isRiding ? 0.85 : 1.0;
    const overweightMult = this.isOverweight ? (isRiding ? 0.72 : 0.45) : 1.0;
    const speed =
      (this.mountedMode === 'flying'
        ? (canSprint ? this.mountSprintSpeed : this.mountRunSpeed) * mountBoost
        : this.mountedMode === 'aquatic'
        ? (canSprint ? this.mountSprintSpeed : this.mountRunSpeed) * mountBoost
        : this.mountedMode === 'ground'
        ? (canSprint ? this.mountSprintSpeed : this.mountRunSpeed) * mountBoost
        : this.isSwimming
        ? 11.8
        : isShieldActive
        ? 7.8
        : canSprint
        ? 22.4 * sprintBoost
        : anyAim
        ? 9.2
        : 14.2) *
      tiredMult *
      overweightMult;

    if (canSprint) {
      const sprintDrainMult = this.hasProGlider ? 0.48 : 1.0;
      const aquaticFreeOverWater = this.mountedMode === 'aquatic' && this.isSwimming;
      if (!aquaticFreeOverWater) {
        staminaDrain +=
          (isRiding ? 3.8 * this.mountStaminaDrainMult : 7.6) *
          sprintDrainMult *
          weightDrainMult *
          dt;
      }
    } else if (this.isOverweight && moveLen > 0.1 && canMoveOnFoot && !isRiding) {
      // Carrying an overfilled bag consumes extra stamina even while walking slowly
      staminaDrain += 2.8 * dt;
    }

    if (this.dodgeTimer <= 0) {
      const targetVx = moveLen > 0.05 ? (moveX / moveLen) * speed : 0;
      const targetVz = moveLen > 0.05 ? (moveZ / moveLen) * speed : 0;
      const accel = this.onGround || this.mountedMode === 'flying' ? 28 : 13;
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, targetVx, accel, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, targetVz, accel, dt);
    }

    if (this.throwAnimTimer > 0) this.throwAnimTimer = Math.max(0, this.throwAnimTimer - dt);
    if (this.throwHideTimer > 0) this.throwHideTimer = Math.max(0, this.throwHideTimer - dt);
    this.heldSphereGroup.visible =
      !this.sleepingInBed && this.hasHeldSpheres && this.throwHideTimer <= 0 && !this.isFluffyShield && !this.holdingMap;
    this.backpackGroup.visible = !this.sleepingInBed;
    const eqWepMesh = this.weaponMeshes[this.equippedWeaponId];
    if (eqWepMesh) {
      eqWepMesh.visible = !this.sleepingInBed;
    }

    // While mounted, aiming / shooting twists the RIDER's torso toward the crosshair instead of
    // spinning the whole mount, so you can run in one direction and fire (gun or pal powers) in another.
    const riderAimWanted =
      isRiding &&
      (anyAim || this.isHoldingSphereReady || this.throwAnimTimer > 0 || this.attackAnimTimer > 0);
    if (isRiding) {
      this.riderAimHold = riderAimWanted ? 1.1 : Math.max(0, this.riderAimHold - dt);
    } else {
      this.riderAimHold = 0;
    }

    if (isRiding && this.riderAimHold > 0 && !isShieldActive) {
      if (moveLen > 0.1) {
        const targetYaw = Math.atan2(moveX, moveZ);
        let diff = targetYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * (1 - Math.exp(-16 * dt));
      } else {
        // Standing still: slowly swing the mount round once the rider has twisted as far as is comfortable
        let aimDiff = this.cameraYaw + Math.PI - this.yaw;
        while (aimDiff > Math.PI) aimDiff -= Math.PI * 2;
        while (aimDiff < -Math.PI) aimDiff += Math.PI * 2;
        const comfy = 1.15;
        if (Math.abs(aimDiff) > comfy) {
          this.yaw += (aimDiff - Math.sign(aimDiff) * comfy) * (1 - Math.exp(-5 * dt));
        }
      }
    } else if (anyAim || isShieldActive || this.isHoldingSphereReady || this.throwAnimTimer > 0) {
      this.yaw = this.cameraYaw + Math.PI;
    } else if (moveLen > 0.1) {
      const targetYaw = Math.atan2(moveX, moveZ);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * (1 - Math.exp(-16 * dt));
    }

    if (this.mountedMode === 'flying') {
      const curGround = physics.getSurfaceHeight(
        this.position.x,
        this.position.y,
        this.position.z,
        world,
        baseBuilder,
        0.48
      );
      const maxFlightAlt = Math.max(98, curGround + 74);
      const hasFlightStamina = stamina > 1.2;

      if ((input.jumpHeld || input.jumpPressed) && hasFlightStamina && this.position.y < maxFlightAlt) {
        this.velocity.y = THREE.MathUtils.damp(this.velocity.y, 13.8, 10, dt);
        this.onGround = false;
        staminaDrain += 4.2 * weightDrainMult * dt;
      } else if (input.descendPressed) {
        this.velocity.y = THREE.MathUtils.damp(this.velocity.y, -15.5, 10, dt);
      } else if (!this.onGround) {
        if (!hasFlightStamina) {
          // Out of flight stamina: glide safely back toward the ground
          this.velocity.y = THREE.MathUtils.damp(this.velocity.y, -4.2, 8, dt);
        } else {
          this.velocity.y = THREE.MathUtils.damp(this.velocity.y, 0, 10, dt);
          staminaDrain += 0.9 * weightDrainMult * dt;
        }
      }
      // Smooth dynamic banking & climb pitch for thrilling soaring feel
      const targetBank = !this.onGround && moveLen > 0.1 ? -input.strafe * 0.34 : 0;
      const targetPitch = !this.onGround
        ? THREE.MathUtils.clamp(this.velocity.y * 0.028, -0.32, 0.32)
        : 0;
      this.mountBankAngle = THREE.MathUtils.damp(this.mountBankAngle, targetBank, 7.5, dt);
      this.mountClimbPitch = THREE.MathUtils.damp(this.mountClimbPitch, targetPitch, 7.5, dt);
      this.isGliding = !this.onGround;
    } else {
      this.mountBankAngle = THREE.MathUtils.damp(this.mountBankAngle, 0, 10, dt);
      this.mountClimbPitch = THREE.MathUtils.damp(this.mountClimbPitch, 0, 10, dt);
      this.isGliding = false;
      const wasOnGroundAtStart = this.onGround;
      let jumpedThisFrame = false;
      if (this.onGround || this.isSwimming) {
        this.airJumpsUsed = 0;
      }
      if (input.jumpPressed && canMoveOnFoot) {
        if (this.onGround || this.isSwimming) {
          this.velocity.y = isRiding ? this.mountJumpVel : 10.2;
          this.onGround = false;
          jumpedThisFrame = true;
          this.airJumpsUsed = 0;
        } else if (isRiding && this.airJumpsUsed < this.maxMountJumps - 1) {
          this.velocity.y = this.mountJumpVel * 0.94;
          jumpedThisFrame = true;
          this.airJumpsUsed++;
          soundFX.playGliderOpen();
        }
      }
      if (wasOnGroundAtStart && !jumpedThisFrame) {
        this.velocity.y = 0;
      } else {
        this.velocity.y -= 24 * dt;
        this.velocity.y = Math.max(-24, Math.min(18, this.velocity.y));
      }
    }

    if (this.sleepingInBed) {
      this.velocity.set(0, 0, 0);
      this.onGround = true;
      this.isSwimming = false;
    } else {
      if (!Number.isFinite(this.position.x) || !Number.isFinite(this.position.y) || !Number.isFinite(this.position.z)) {
        const safeFallbackY = world.getGroundHeight(-8, 52);
        this.position.set(-8, Number.isFinite(safeFallbackY) ? safeFallbackY + 0.5 : 3, 52);
        this.velocity.set(0, 0, 0);
      }

      const wasGroundedBeforeMove = this.onGround;
      const preGroundY = physics.getSurfaceHeight(
        this.position.x,
        this.position.y,
        this.position.z,
        world,
        baseBuilder,
        isRiding ? 0.48 : 0.38
      );
      const inBossCaveBandPre = Math.abs(this.position.z - 48000) < 520;
      const nearWaterExit =
        !inBossCaveBandPre && (this.isSwimming || (preGroundY < 0.75 && this.position.y < 0.85));

      const prevX = this.position.x;
      const prevZ = this.position.z;
      const totalDx = this.velocity.x * dt;
      const totalDz = this.velocity.z * dt;
      const totalDist = Math.hypot(totalDx, totalDz);
      const pRadius = isRiding ? this.mountCollisionRadius : 0.56;

      // Sub-step horizontal movement so fast mounts never tunnel across thin brick/wood walls
      const subSteps = Math.max(1, Math.min(6, Math.ceil(totalDist / 0.28)));
      const stepDx = totalDx / subSteps;
      const stepDz = totalDz / subSteps;
      let curStepX = this.position.x;
      let curStepZ = this.position.z;
      for (let s = 0; s < subSteps; s++) {
        const resolved = physics.resolveMovement(
          'player',
          curStepX,
          this.position.y,
          curStepZ,
          curStepX + stepDx,
          curStepZ + stepDz,
          pRadius,
          world,
          baseBuilder,
          dynamicEntities,
          nearWaterExit
        );
        curStepX = Number.isFinite(resolved.x) ? resolved.x : curStepX;
        curStepZ = Number.isFinite(resolved.z) ? resolved.z : curStepZ;
      }
      this.position.x = curStepX;
      this.position.z = curStepZ;

      // Smooth tangent wall-slide failsafe (NEVER shrinks radius or boosts Y through solid walls/buildings!)
      if (canMoveOnFoot && moveLen > 0.25 && this.mountedMode !== 'flying' && (wasGroundedBeforeMove || this.isSwimming)) {
        const movedHoriz = Math.hypot(this.position.x - prevX, this.position.z - prevZ);
        if (movedHoriz < Math.max(0.005, speed * dt * 0.16)) {
          this.stuckTimer += dt;
          if (this.stuckTimer > 0.18) {
            const dirX = moveX / moveLen;
            const dirZ = moveZ / moveLen;
            const nudgeSpeed = Math.max(5.5, speed * 0.58);
            const side = this.stuckSide;
            const escapeAngles = PlayerController.ESCAPE_ANGLES;
            let escaped = false;
            for (let ai = 0; ai < escapeAngles.length; ai++) {
              const fwdF = escapeAngles[ai][0];
              const sideF = escapeAngles[ai][1] * side;
              const tryX = this.position.x + (dirX * fwdF + -dirZ * sideF) * nudgeSpeed * dt;
              const tryZ = this.position.z + (dirZ * fwdF + dirX * sideF) * nudgeSpeed * dt;
              const unstick = physics.resolveMovement(
                'player',
                this.position.x,
                this.position.y,
                this.position.z,
                tryX,
                tryZ,
                pRadius * 0.96,
                world,
                baseBuilder,
                dynamicEntities,
                nearWaterExit
              );
              const unstickDist = Math.hypot(unstick.x - this.position.x, unstick.z - this.position.z);
              const unstickGround = physics.getSurfaceHeight(
                unstick.x,
                this.position.y,
                unstick.z,
                world,
                baseBuilder,
                0.35
              );
              if (unstickDist > 0.012 && unstickGround >= this.position.y - 1.5 && unstickGround <= this.position.y + 0.9) {
                this.position.x = unstick.x;
                this.position.z = unstick.z;
                if (unstickGround > this.position.y && unstickGround - this.position.y <= 0.65) {
                  this.position.y = unstickGround;
                }
                if (ai === 3) this.stuckSide *= -1;
                escaped = true;
                break;
              }
            }
            if (!escaped) {
              this.stuckSide *= -1;
            }
          }
        } else {
          this.stuckTimer = 0;
        }
      } else {
        this.stuckTimer = 0;
      }

      this.position.y += this.velocity.y * dt;

      let groundY = physics.getSurfaceHeight(
        this.position.x,
        this.position.y,
        this.position.z,
        world,
        baseBuilder,
        isRiding ? 0.48 : 0.38
      );
      if (!Number.isFinite(groundY)) {
        groundY = world.getGroundHeight(this.position.x, this.position.z);
      }
      if (!Number.isFinite(groundY)) groundY = 1.5;

      const inBossCaveBand = Math.abs(this.position.z - 48000) < 520;
      if (inBossCaveBand) {
        // Boss Cave / Cathedral Colosseum / Grand Grotto / Final Citadel arenas are DRY solid land at y = -240!
        // Never trigger ocean swimming or float up to waterSurface (-0.32).
        if ((this.isSwimming && this.position.y - groundY > 20) || (this.mountedMode !== 'flying' && this.position.y - groundY > 35)) {
          // Instant recovery if entering or loading from a state trapped high above the arena floor
          this.position.y = groundY;
          this.velocity.y = 0;
          this.onGround = true;
        }
        this.isSwimming = false;
        if (this.position.y < groundY - 0.1) {
          this.position.y = groundY;
          this.velocity.y = Math.max(0, this.velocity.y);
        }
        const caveDownhillStick =
          wasGroundedBeforeMove &&
          this.mountedMode !== 'flying' &&
          this.velocity.y <= 0.1 &&
          this.position.y > groundY &&
          this.position.y - groundY <= 0.92;
        if (
          (this.position.y <= groundY + 0.06 &&
            groundY - this.position.y <= 1.25 &&
            this.velocity.y <= 1.2) ||
          caveDownhillStick ||
          this.position.y <= groundY
        ) {
          this.position.y = groundY;
          this.velocity.y = 0;
          this.onGround = true;
        } else {
          this.onGround = false;
        }
      } else {
        // Hard abyss anti-fall-through recovery (outside underground Boss Caves)
        if (this.position.y < groundY - 0.1) {
          this.position.y = Math.max(groundY, -0.35);
          this.velocity.y = Math.max(0, this.velocity.y);
        }

        const waterSurface = -0.32;
        const downhillStick =
          wasGroundedBeforeMove &&
          this.mountedMode !== 'flying' &&
          this.velocity.y <= 0.1 &&
          this.position.y > groundY &&
          this.position.y - groundY <= 0.92 &&
          groundY >= -0.45;

        if (
          (this.position.y <= groundY + 0.06 &&
            groundY - this.position.y <= 1.25 &&
            this.velocity.y <= 1.2 &&
            groundY >= -0.45) ||
          downhillStick
        ) {
          this.position.y = groundY;
          this.velocity.y = 0;
          this.onGround = true;
          this.isSwimming = false;
        } else if (groundY < -0.45 && this.position.y <= waterSurface + 0.28) {
          // Smooth buoyant swimming; walking onto rising shore seamlessly lifts onto beach
          if (this.position.y < groundY) {
            this.position.y = groundY;
          } else {
            this.position.y = THREE.MathUtils.damp(this.position.y, Math.max(groundY, waterSurface), 14, dt);
          }
          this.velocity.y = Math.max(0, this.velocity.y);
          this.onGround = false;
          this.isSwimming = true;
        } else if (this.position.y <= groundY) {
          this.position.y = groundY;
          this.velocity.y = 0;
          this.onGround = true;
          this.isSwimming = groundY < -0.5;
        } else {
          this.onGround = false;
          this.isSwimming = false;
        }
      }
    }

    if ((this.onGround || this.isSwimming) && !canSprint) {
      staminaRegen = (this.posture === 'sleep' ? 50 : this.posture === 'sit' ? 42 : 34) * dt;
    }

    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    this.shieldAura.visible = isShieldActive;
    if (isShieldActive) this.shieldAura.rotation.y = elapsed * 2.2;

    this.isLegInjured = false;
    this.injuryBandageGroup.visible = false;
    this.headPivot.visible = this.cameraMode !== 'first_person' || skipCamera || this.mapRaiseBlend > 0.1;

    if (this.travelSlamTimer > 0) {
      this.travelSlamTimer = Math.max(0, this.travelSlamTimer - dt);
      const e = 1.35 - this.travelSlamTimer;
      this.slamBallGroup.visible = e < 0.72;
      this.slamBallGroup.scale.setScalar(1.0 + Math.sin(e * 12) * 0.25 + Math.min(1.5, e * 1.4));
      this.slamBallGroup.rotation.y = e * 10;
      const vanishFrac = e > 0.56 ? Math.max(0.02, 1 - (e - 0.56) / 0.42) : 1;
      this.bodyPivot.visible = e < 0.98;
      this.bodyPivot.scale.setScalar(vanishFrac);
      if (e >= 0.48) {
        const ringT = THREE.MathUtils.clamp((e - 0.48) / 0.85, 0, 1);
        this.slamRingMesh.visible = true;
        this.slamRingMesh.scale.setScalar(0.4 + ringT * 5.2);
        (this.slamRingMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.95 * (1 - ringT));
        this.slamBeamMesh.visible = true;
        this.slamBeamMesh.scale.set(1.6 - ringT * 0.9, 3.2, 1.6 - ringT * 0.9);
        (this.slamBeamMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.75 * (1 - ringT));
      } else {
        this.slamRingMesh.visible = false;
        this.slamBeamMesh.visible = false;
      }
    } else if (this.travelArriveTimer > 0) {
      this.travelArriveTimer = Math.max(0, this.travelArriveTimer - dt);
      const t = 1 - this.travelArriveTimer / 0.95;
      this.slamBallGroup.visible = false;
      this.bodyPivot.visible = true;
      this.bodyPivot.scale.setScalar(THREE.MathUtils.smoothstep(t, 0, 0.45) * 0.98 + 0.02);
      this.slamRingMesh.visible = true;
      this.slamRingMesh.scale.setScalar(0.5 + t * 4.5);
      (this.slamRingMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 * (1 - t));
      this.slamBeamMesh.visible = true;
      this.slamBeamMesh.scale.set(1.4 - t * 0.9, 3.0, 1.4 - t * 0.9);
      (this.slamBeamMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.65 * (1 - t));
    } else {
      this.slamBallGroup.visible = false;
      this.slamBallGroup.scale.setScalar(1);
      this.slamRingMesh.visible = false;
      this.slamBeamMesh.visible = false;
      this.bodyPivot.visible = true;
      this.bodyPivot.scale.setScalar(1);
    }

    // Smoothly blend Posture (sleep=0, sit=0.5, stand=1)
    const targetPosture =
      this.mountedMode !== null || this.posture === 'stand'
        ? 1
        : this.posture === 'sit'
        ? 0.5
        : 0;
    this.postureBlend = THREE.MathUtils.damp(this.postureBlend, targetPosture, 7, dt);
    this.watchRaiseBlend = THREE.MathUtils.damp(this.watchRaiseBlend, this.checkingWatch ? 1 : 0, 10, dt);
    this.mapRaiseBlend = THREE.MathUtils.damp(this.mapRaiseBlend, this.holdingMap ? 1 : 0, 8, dt);
    this.heldMapGroup.visible = this.mapRaiseBlend > 0.08;
    if (this.heldMapGroup.visible) {
      const rollFrac = THREE.MathUtils.smoothstep(this.mapRaiseBlend, 0.14, 0.96);
      this.mapRollPivot.scale.x = Math.max(0.05, rollFrac);
      const rodX = 0.035 + rollFrac * 0.245;
      this.leftMapRod.position.x = -rodX;
      this.rightMapRod.position.x = rodX;
      this.leftMapRod.rotation.y = -rollFrac * Math.PI * 3;
      this.rightMapRod.rotation.y = rollFrac * Math.PI * 3;
    }

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (!isRiding && this.onGround && horizSpeed > 1.0 && this.posture === 'stand') {
      const stepPeriod = canSprint ? 0.24 : 0.36;
      this.stepTimer += dt;
      if (this.stepTimer > stepPeriod) {
        this.stepTimer = 0;
        soundFX.playStep();
      }
    }

    // Leg Stride + Sit/Sleep Posture Kinematics
    const sitWeight = 1 - Math.abs(this.postureBlend - 0.5) * 2;
    const sleepWeight = Math.max(0, 1 - this.postureBlend * 2);
    const standWeight = Math.max(0, this.postureBlend * 2 - 1);

    const strideFreq = canSprint ? 13 : 9;
    const rawStride =
      !isRiding && this.onGround && horizSpeed > 0.45 ? Math.sin(elapsed * strideFreq) : 0;

    if (!isRiding) {
      this.mountSeatCur = PlayerController.DEFAULT_SEAT_Y;
      this.riderTwist = 0;
      this.bodyPivot.rotation.y = 0;
    }

    if (isRiding) {
      // Seat the rider ON the mount's back: hips rest at the measured saddle height (smoothly hops up on mount)
      this.mountSeatCur = THREE.MathUtils.damp(this.mountSeatCur, this.mountSeatY, 10, dt);
      const rootScale = this.root.scale.y || 1;
      const seatBodyY = (this.mountSeatCur + 0.2) / rootScale - PlayerController.HIP_LOCAL_Y;
      this.bodyPivot.position.set(0, seatBodyY, 0);
      this.leftLeg.rotation.set(-0.78, 0, 0.22);
      this.rightLeg.rotation.set(-0.78, 0, -0.22);
      this.leftShinGroup.rotation.x = 0.65;
      this.rightShinGroup.rotation.x = 0.65;
      // Torso twist toward the crosshair while shooting / casting from the saddle
      let twistGoal = 0;
      if (this.riderAimHold > 0) {
        let d = this.cameraYaw + Math.PI - this.yaw;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        twistGoal = THREE.MathUtils.clamp(d, -2.9, 2.9);
      }
      this.riderTwist = THREE.MathUtils.damp(this.riderTwist, twistGoal, 14, dt);
      this.bodyPivot.rotation.set(0.12, this.riderTwist, 0, 'YXZ');
    } else if (this.isSwimming) {
      // Active Swimming Pose: tilted horizontal, animated flutter-kicking legs & feet!
      const swimFreq = horizSpeed > 0.4 ? 10.5 : 4.5;
      const kick = Math.sin(elapsed * swimFreq);
      this.bodyPivot.position.set(0, -0.32 + Math.sin(elapsed * 3.2) * 0.04, 0);
      this.bodyPivot.rotation.set(0.82, 0, Math.sin(elapsed * swimFreq * 0.5) * 0.08);
      this.leftLeg.rotation.set(0.35 + kick * 0.55, 0, 0.12);
      this.rightLeg.rotation.set(0.35 - kick * 0.55, 0, -0.12);
      this.leftShinGroup.rotation.x = 0.3 + Math.max(0, -kick) * 0.48;
      this.rightShinGroup.rotation.x = 0.3 + Math.max(0, kick) * 0.48;
    } else {
      const sleepY = (this.sleepingInBed ? 0.14 : 0.16) + Math.sin(elapsed * 1.9) * 0.012;
      const sitY = -0.46;
      const standY = !isRiding && this.onGround && horizSpeed > 0.45 ? Math.abs(Math.sin(elapsed * strideFreq)) * 0.045 : 0;
      this.bodyPivot.position.y =
        sleepWeight * sleepY + sitWeight * sitY + standWeight * standY;
      // Rotate around feet pivot by -90 deg: feet move toward local +Z (+0.84) and head rests cleanly at -Z (-0.71) on the pillow
      this.bodyPivot.position.z = sleepWeight * 0.84;
      const dodgePitch = this.dodgeTimer > 0 ? (0.34 - this.dodgeTimer) * 18 : 0;
      this.bodyPivot.rotation.x = sleepWeight * (-Math.PI * 0.5) + dodgePitch;
      this.bodyPivot.rotation.z = 0;

      const leftSwing = rawStride * 0.78;
      const rightSwing = -rawStride * 0.78;
      this.leftLeg.rotation.x = sitWeight * -1.35 + sleepWeight * -0.04 + standWeight * leftSwing;
      this.rightLeg.rotation.x = sitWeight * -1.28 + sleepWeight * -0.08 + standWeight * rightSwing;
      this.leftLeg.rotation.z = sitWeight * 0.14;
      this.rightLeg.rotation.z = sitWeight * -0.14;

      const leftKneeBend = Math.max(0, -leftSwing) * 0.75;
      const rightKneeBend = Math.max(0, -rightSwing) * 0.75;
      this.leftShinGroup.rotation.x = sitWeight * 1.25 + sleepWeight * 0.06 + standWeight * leftKneeBend;
      this.rightShinGroup.rotation.x = sitWeight * 1.18 + sleepWeight * 0.10 + standWeight * rightKneeBend;
    }

    // Arm animation (Combat, Eat, Throw, Watch Check [L], Map Hold [M], Sit/Sleep, Walking)
    if (this.eatAnimTimer > 0) this.eatAnimTimer = Math.max(0, this.eatAnimTimer - dt);
    this.rightArm.rotation.z = 0;
    this.leftArm.rotation.z = 0;
    if (this.sleepingInBed || sleepWeight > 0.5) {
      this.attackAnimTimer = 0;
      this.throwAnimTimer = 0;
      this.slashArcMesh.visible = false;
      this.leftArm.rotation.x = 0.06;
      this.rightArm.rotation.x = 0.06;
      this.leftArm.rotation.z = -0.14;
      this.rightArm.rotation.z = 0.14;
      this.headPivot.rotation.x = 0;
      this.torchOffhandGroup.visible = false;
    } else {
    if (this.attackAnimTimer > 0) {
      this.attackAnimTimer -= dt;
      const total = this.isHeavySlamAnim ? 0.42 : 0.28;
      const p = THREE.MathUtils.clamp(1 - this.attackAnimTimer / total, 0, 1);
      if (this.isHeavySlamAnim) {
        this.rightArm.rotation.x = -2.4 + p * 3.1;
      } else if (this.attackComboStep === 1) {
        this.rightArm.rotation.x = -1.2;
        this.rightArm.rotation.z = -1.0 + p * 2.1;
      } else if (this.attackComboStep === 2) {
        this.rightArm.rotation.x = -1.3;
        this.rightArm.rotation.z = 1.1 - p * 2.2;
      } else {
        this.rightArm.rotation.x = -1.55 + Math.sin(p * Math.PI) * 0.6;
      }
      this.leftArm.rotation.x = 0.25;
      this.slashArcMesh.visible = false;
    } else {
      this.slashArcMesh.visible = false;
    }
    if (this.attackAnimTimer > 0) {
      // Attack pose kept above
    } else if (this.eatAnimTimer > 0) {
      const chew = Math.sin(this.eatAnimTimer * 22);
      this.rightArm.rotation.x = -1.85 + chew * 0.22;
      this.rightArm.rotation.z = 0.42;
      this.leftArm.rotation.x = -0.35;
      this.headPivot.rotation.x = 0.16 + chew * 0.08;
    } else if (this.throwAnimTimer > 0) {
      const p = 1 - this.throwAnimTimer / 0.34;
      this.leftArm.rotation.x = -2.1 + p * 2.45;
      this.leftArm.rotation.z = -0.18 + p * 0.25;
      this.rightArm.rotation.x = isRiding ? -0.75 : 0.15;
    } else if (this.isHoldingSphereReady) {
      this.leftArm.rotation.x = -2.05;
      this.leftArm.rotation.z = -0.22;
      this.rightArm.rotation.x = isRiding ? -0.75 : 0.2;
    } else if (this.chargeRatio > 0) {
      this.rightArm.rotation.x = -2.25 - this.chargeRatio * 0.45;
      this.leftArm.rotation.x = -0.7;
    } else if (this.isFluffyShield) {
      this.leftArm.rotation.x = -1.15;
      this.leftArm.rotation.z = -0.35;
      this.rightArm.rotation.x = -0.45;
      this.rightArm.rotation.z = 0.2;
    } else if (this.isGuarding) {
      this.rightArm.rotation.x = -1.1;
      this.rightArm.rotation.z = 0.75;
      this.leftArm.rotation.x = -1.0;
    } else if (anyAim || (isRiding && this.riderAimHold > 0 && WEAPONS[this.equippedWeaponId]?.isRanged)) {
      this.rightArm.rotation.x = -1.35;
      this.leftArm.rotation.x = -0.55;
    } else if (isRiding) {
      this.leftArm.rotation.x = -0.75;
      this.rightArm.rotation.x = -0.75;
    } else if (this.isSwimming) {
      const strokeFreq = horizSpeed > 0.4 ? 7.2 : 3.4;
      const armPhase = elapsed * strokeFreq;
      this.leftArm.rotation.x = -1.6 + Math.sin(armPhase) * 0.95;
      this.rightArm.rotation.x = -1.6 - Math.sin(armPhase) * 0.95;
      this.leftArm.rotation.z = -0.35 - Math.cos(armPhase) * 0.25;
      this.rightArm.rotation.z = 0.35 + Math.cos(armPhase) * 0.25;
      this.headPivot.rotation.x = -0.42;
    } else {
      const walkLeft = this.torchActive || this.hasHeldSpheres ? -0.38 - rawStride * 0.25 : -rawStride * 0.55;
      const walkRight = rawStride * 0.55;
      const sitArm = -0.52;
      const sleepArm = -0.25;
      const baseLeft = sleepWeight * sleepArm + sitWeight * sitArm + standWeight * walkLeft;
      const baseRight = sleepWeight * sleepArm + sitWeight * sitArm + standWeight * walkRight;

      if (this.travelSlamTimer > 0) {
        const e = 0.88 - this.travelSlamTimer;
        if (e < 0.24) {
          const p = e / 0.24;
          this.rightArm.rotation.x = THREE.MathUtils.lerp(-0.4, -2.65, p);
          this.rightArm.rotation.z = THREE.MathUtils.lerp(0, -0.25, p);
          this.leftArm.rotation.x = THREE.MathUtils.lerp(0, -0.8, p);
        } else {
          const p = Math.min(1, (e - 0.24) / 0.22);
          this.rightArm.rotation.x = THREE.MathUtils.lerp(-2.65, 0.55, p);
          this.rightArm.rotation.z = -0.15;
          this.leftArm.rotation.x = -0.5;
          this.bodyPivot.position.y = THREE.MathUtils.lerp(0, -0.36, p);
          this.bodyPivot.rotation.x = THREE.MathUtils.lerp(0, 0.42, p);
        }
        this.leftArm.rotation.z = 0;
      } else if (this.watchRaiseBlend > 0.01) {
        this.leftArm.rotation.x = THREE.MathUtils.lerp(baseLeft, -1.62, this.watchRaiseBlend);
        this.rightArm.rotation.x = baseRight;
        this.leftArm.rotation.z = THREE.MathUtils.lerp(0, 0.58, this.watchRaiseBlend);
        this.headPivot.rotation.x = THREE.MathUtils.lerp(0, 0.34, this.watchRaiseBlend);
      } else if (this.mapRaiseBlend > 0.01) {
        const rollFrac = THREE.MathUtils.smoothstep(this.mapRaiseBlend, 0.14, 0.96);
        const spreadAngle = THREE.MathUtils.lerp(-0.08, 0.34, rollFrac);
        this.leftArm.rotation.x = THREE.MathUtils.lerp(baseLeft, -1.08, this.mapRaiseBlend);
        this.rightArm.rotation.x = THREE.MathUtils.lerp(baseRight, -1.08, this.mapRaiseBlend);
        this.leftArm.rotation.z = THREE.MathUtils.lerp(0, -spreadAngle, this.mapRaiseBlend);
        this.rightArm.rotation.z = THREE.MathUtils.lerp(0, spreadAngle, this.mapRaiseBlend);
        this.headPivot.rotation.x = THREE.MathUtils.lerp(0, 0.24, this.mapRaiseBlend);
      } else {
        this.leftArm.rotation.x = baseLeft;
        this.rightArm.rotation.x = baseRight;
        this.headPivot.rotation.x = 0;
      }
    }
    }

    const torchLit = !this.sleepingInBed && (this.torchActive || this.equippedWeaponId === 'torch');
    this.torchOffhandGroup.visible =
      !this.sleepingInBed &&
      sleepWeight <= 0.5 &&
      this.torchActive &&
      this.equippedWeaponId !== 'torch' &&
      !this.isHoldingSphereReady &&
      !this.holdingMap;
    if (torchLit) {
      const flicker = 0.9 + Math.sin(elapsed * 19.3) * 0.07 + Math.cos(elapsed * 31.7) * 0.05;
      this.torchLight.intensity = 32.0 * flicker;
      this.torchLight.distance = 85;
      if (this.torchMainFlame) {
        this.torchMainFlame.scale.set(1, flicker * 1.12, 1);
      }
      if (this.torchOffhandFlame) {
        this.torchOffhandFlame.scale.set(1, flicker * 1.12, 1);
      }
    } else {
      this.torchLight.intensity = 0;
    }

    this.ponytailPivot.rotation.x = 0.35 + horizSpeed * 0.04 + Math.sin(elapsed * 5) * 0.08;
    this.aimingLine.visible = false;

    // 4 Camera Modes cycled via [C] + Close-Up Map Hold Zoom [M]
    const targetFov =
      this.mapRaiseBlend > 0.2
        ? 44
        : anyAim
        ? 46
        : this.cameraMode === 'first_person'
        ? 74
        : this.cameraMode === 'close_legs'
        ? 50
        : canSprint
        ? 70
        : 60;
    const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 9, dt);
    if (Math.abs(nextFov - camera.fov) > 0.02) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    if (!skipCamera) {
      this.applyCameraPosition(camera, world, baseBuilder, physics, dt, false);
    }

    return { staminaDrain, staminaRegen, hitUpdraft };
  }
}
