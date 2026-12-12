import * as THREE from 'three';
import {
  CameraAngleMode,
  PlayerAppearance,
  PlayerPosture,
  SPHERES,
  SphereTier,
  WeaponId,
} from '../types/aether';
import { createPaltoonMaterial, getAnimeEyeTexture, getContactShadowTexture } from './Textures';
import { Archipelago } from './Archipelago';
import { BaseBuilder } from './BaseBuilder';
import { DynamicEntityCollider, PhysicsWorld } from './PhysicsWorld';
import { soundFX } from '../audio/SoundFX';

const _camGoal = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _spineOrigin = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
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
  public readonly root = new THREE.Group();
  private bodyPivot = new THREE.Group();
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
  private sphereRingMat!: THREE.MeshBasicMaterial;
  private weaponMeshes: Record<WeaponId, THREE.Object3D>;
  private torchOffhandGroup = new THREE.Group();
  private torchMainFlame!: THREE.Mesh;
  private torchOffhandFlame!: THREE.Mesh;
  private torchLight: THREE.PointLight;
  public torchActive = false;
  private equippedWeaponId: WeaponId = 'club';
  private aimingLine: THREE.Line;
  private aimingPoints: THREE.Vector3[] = [];

  public position = new THREE.Vector3(-16, 2.2, 48);
  public velocity = new THREE.Vector3();
  public yaw = 0.25;
  public cameraYaw = 0.25;
  public cameraPitch = 0.24;
  public cameraDistance = 5.8;
  public cameraMode: CameraAngleMode = 'follow';
  public posture: PlayerPosture = 'stand';
  public isLegInjured = true;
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
  private stepTimer = 0;
  private postureBlend = 1; // 0 = sleep, 0.5 = sit, 1 = stand
  private watchRaiseBlend = 0;
  private mapRaiseBlend = 0;
  private smoothCamDist = 5.8;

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
    };

    this.torchLight = new THREE.PointLight(0xff9436, 0, 38, 1.3);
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

    // Survival Backpack + Rolled Bedroll + Two Wooden Hiking Staves (matching screenshots!)
    const pack = addPart(this.bodyPivot, new THREE.CapsuleGeometry(0.17, 0.28, 6, 12), matLeather);
    pack.scale.set(1.12, 1.0, 0.74);
    pack.position.set(0, 1.12, -0.245);

    const packFlap = addPart(this.bodyPivot, new THREE.BoxGeometry(0.32, 0.14, 0.2), matBootUpper);
    packFlap.position.set(0, 1.24, -0.25);

    const bedroll = addPart(this.bodyPivot, new THREE.CylinderGeometry(0.072, 0.072, 0.38, 12), matClothBedroll);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 1.39, -0.24);
    [-0.1, 0.1].forEach((bx) => {
      const strap = addPart(this.bodyPivot, new THREE.TorusGeometry(0.075, 0.012, 6, 14), matLeather);
      strap.rotation.y = Math.PI / 2;
      strap.position.set(bx, 1.39, -0.24);
    });

    // Twin protruding wooden hiking poles behind left/back pack
    [
      { x: -0.15, z: -0.29, rz: 0.1, h: 0.92 },
      { x: 0.06, z: -0.31, rz: -0.06, h: 0.98 },
    ].forEach((st) => {
      const staff = addPart(this.bodyPivot, new THREE.CylinderGeometry(0.028, 0.024, st.h, 8), matStaffWood);
      staff.position.set(st.x, 1.34, st.z);
      staff.rotation.z = st.rz;
      const grip = addPart(this.bodyPivot, new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8), matClothBedroll);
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
    const sphereBotMat = new THREE.MeshStandardMaterial({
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
      sphereBotMat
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
    this.bodyPivot.add(this.rightArm);

    // 3D Open Parchment Map Prop held in front when [M] is pressed
    const parchmentMat = new THREE.MeshStandardMaterial({
      color: 0xf3e5ab,
      roughness: 0.8,
      side: THREE.DoubleSide,
    });
    const mapSheet = addPart(this.heldMapGroup, new THREE.PlaneGeometry(0.56, 0.38), parchmentMat);
    const mapBorder = addPart(
      this.heldMapGroup,
      new THREE.BoxGeometry(0.46, 0.28, 0.006),
      this.toonMat('#0284c7')
    );
    mapBorder.position.z = 0.004;
    [-0.28, 0.28].forEach((rx) => {
      const roll = addPart(
        this.heldMapGroup,
        new THREE.CylinderGeometry(0.026, 0.026, 0.42, 10),
        matStaffWood
      );
      roll.position.x = rx;
    });
    mapSheet.position.z = 0;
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
      legGroup.add(shinGroup);
    };

    this.leftLeg.position.set(-0.12, 0.72, 0);
    buildLeg(this.leftLeg, this.leftShinGroup, -1);
    this.bodyPivot.add(this.leftLeg);

    this.rightLeg.position.set(0.12, 0.72, 0);
    buildLeg(this.rightLeg, this.rightShinGroup, 1);

    // Visible White Medical Bandage Wrap on Injured Right Leg (hidden once healed!)
    for (let w = 0; w < 3; w++) {
      const wrap = addPart(
        this.injuryBandageGroup,
        new THREE.CylinderGeometry(0.086, 0.086, 0.052, 12),
        matBandage
      );
      wrap.position.set(0, -0.19 - w * 0.058, 0);
      wrap.rotation.z = (w - 1) * 0.08;
    }
    const bloodSpot = addPart(
      this.injuryBandageGroup,
      new THREE.SphereGeometry(0.032, 8, 8),
      matBandageSpot
    );
    bloodSpot.scale.set(0.6, 1.1, 0.9);
    bloodSpot.position.set(0.074, -0.24, 0.03);
    this.rightLeg.add(this.injuryBandageGroup);
    this.bodyPivot.add(this.rightLeg);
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

  public setHeldSphereState(tier: SphereTier, hasSpheres: boolean, isPreparingThrow: boolean) {
    this.hasHeldSpheres = hasSpheres;
    this.isHoldingSphereReady = isPreparingThrow && hasSpheres;
    const color = SPHERES[tier].color;
    this.sphereTopMat.color.set(color);
    this.sphereTopMat.emissive.set(color);
    this.sphereTopMat.emissiveIntensity = this.isHoldingSphereReady ? 0.95 : 0.35;
    this.sphereRingMat.color.set(color);
    this.heldSphereGroup.visible =
      hasSpheres && this.throwHideTimer <= 0 && !this.isFluffyShield;
  }

  public triggerSphereThrowAnim() {
    this.throwAnimTimer = 0.34;
    this.throwHideTimer = 0.3;
    this.heldSphereGroup.visible = false;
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

  public getAimThrowOrigin(out: THREE.Vector3): THREE.Vector3 {
    out.set(this.position.x, this.position.y + 1.55, this.position.z);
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

    if (this.cameraMode === 'first_person') {
      const eyeHeight = this.posture === 'sleep' ? 0.56 : this.posture === 'sit' ? 1.05 : 1.62;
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

    let dist = anyAim ? 3.4 : this.cameraDistance;
    let rightShoulder = anyAim ? 0.96 : 0.58;
    let targetH = this.posture === 'sleep' ? 0.58 : this.posture === 'sit' ? 1.02 : 1.52;
    let orbitYaw = this.cameraYaw;
    let orbitPitch = this.cameraPitch;

    if (this.cameraMode === 'close_legs') {
      dist = 2.45;
      rightShoulder = 0.12;
      targetH = this.posture === 'sleep' ? 0.42 : 0.68;
      orbitPitch = THREE.MathUtils.clamp(this.cameraPitch, -0.08, 0.35);
    } else if (this.cameraMode === 'side') {
      dist = 3.5;
      rightShoulder = 0;
      targetH = this.posture === 'sleep' ? 0.5 : 1.04;
      orbitYaw = this.yaw + Math.PI * 0.5;
      orbitPitch = 0.16;
    }

    const oSinY = Math.sin(orbitYaw);
    const oCosY = Math.cos(orbitYaw);
    const oCosP = Math.cos(orbitPitch);
    const oSinP = Math.sin(orbitPitch);

    _spineOrigin.set(this.position.x, this.position.y + targetH, this.position.z);
    _camTarget.set(
      this.position.x + oCosY * rightShoulder,
      this.position.y + targetH,
      this.position.z - oSinY * rightShoulder
    );
    _camGoal.set(
      _camTarget.x + oSinY * oCosP * dist,
      _camTarget.y + oSinP * dist,
      _camTarget.z + oCosY * oCosP * dist
    );

    const maxSafeCam = physics.resolveCameraRig(_spineOrigin, _camTarget, _camGoal, world, baseBuilder);
    const maxSafeDist = _camTarget.distanceTo(maxSafeCam);
    if (instant || maxSafeDist <= this.smoothCamDist) {
      this.smoothCamDist = maxSafeDist;
    } else {
      this.smoothCamDist = THREE.MathUtils.damp(this.smoothCamDist, maxSafeDist, 10, dt);
    }

    const goalDist = _camTarget.distanceTo(_camGoal);
    const frac = goalDist > 0.001 ? THREE.MathUtils.clamp(this.smoothCamDist / goalDist, 0.02, 1) : 1;
    _camDesired.lerpVectors(_camTarget, _camGoal, frac);
    const finalCam = physics.resolveCameraRig(_spineOrigin, _camTarget, _camDesired, world, baseBuilder);
    camera.position.copy(finalCam);
    camera.lookAt(_camTarget);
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
    if (this.posture !== 'stand' && hasMoveCmd && !skipCamera && !this.holdingMap) {
      this.posture = 'stand';
    }

    const canMoveOnFoot = this.posture === 'stand' || this.mountedMode !== null;

    if (canMoveOnFoot && input.dodgePressed && this.dodgeTimer <= 0 && stamina >= 16 && !this.isLegInjured) {
      this.dodgeTimer = 0.34;
      staminaDrain += 16;
      const moveAngle = this.cameraYaw;
      this.velocity.x = -Math.sin(moveAngle) * 16;
      this.velocity.z = -Math.cos(moveAngle) * 16;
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
      !this.isLegInjured &&
      input.sprint &&
      stamina > 2 &&
      moveLen > 0.1 &&
      !anyAim &&
      !isShieldActive &&
      canMoveOnFoot;
    const mountBoost = this.hasTurboSaddle ? 1.35 : 1.0;
    const sprintBoost = this.hasProGlider ? 1.25 : 1.0;
    const speed =
      this.mountedMode === 'flying'
        ? (canSprint ? Math.max(19.5, this.mountSprintSpeed * 1.1) : Math.max(14.5, this.mountRunSpeed * 1.05)) * mountBoost
        : this.mountedMode === 'aquatic'
        ? (canSprint ? Math.max(18.0, this.mountSprintSpeed) : Math.max(13.8, this.mountRunSpeed)) * mountBoost
        : this.mountedMode === 'ground'
        ? (canSprint ? this.mountSprintSpeed : this.mountRunSpeed) * mountBoost
        : this.isSwimming
        ? 6.4
        : isShieldActive
        ? 4.2
        : this.isLegInjured
        ? input.sprint
          ? 6.1
          : 4.8
        : canSprint
        ? 12.8 * sprintBoost
        : anyAim
        ? 5.2
        : 8.4;

    if (canSprint) {
      const sprintDrainMult = this.hasProGlider ? 0.5 : 1.0;
      const aquaticFreeOverWater = this.mountedMode === 'aquatic' && this.isSwimming;
      if (!aquaticFreeOverWater) {
        staminaDrain += (isRiding ? 6 : 14) * sprintDrainMult * dt;
      }
    }

    if (this.dodgeTimer <= 0) {
      const targetVx = moveLen > 0.05 ? (moveX / moveLen) * speed : 0;
      const targetVz = moveLen > 0.05 ? (moveZ / moveLen) * speed : 0;
      const accel = this.onGround || this.mountedMode === 'flying' ? 14 : 6;
      this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, targetVx, Math.min(1, dt * accel));
      this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, targetVz, Math.min(1, dt * accel));
    }

    if (this.throwAnimTimer > 0) this.throwAnimTimer = Math.max(0, this.throwAnimTimer - dt);
    if (this.throwHideTimer > 0) this.throwHideTimer = Math.max(0, this.throwHideTimer - dt);
    this.heldSphereGroup.visible =
      this.hasHeldSpheres && this.throwHideTimer <= 0 && !this.isFluffyShield && !this.holdingMap;

    if (anyAim || isShieldActive || this.isHoldingSphereReady || this.throwAnimTimer > 0) {
      this.yaw = this.cameraYaw + Math.PI;
    } else if (moveLen > 0.1) {
      const targetYaw = Math.atan2(moveX, moveZ);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 12);
    }

    this.isGliding = this.mountedMode === 'flying' && !this.onGround;
    if (this.mountedMode === 'flying') {
      if (input.jumpHeld || input.jumpPressed) {
        this.velocity.y = THREE.MathUtils.lerp(this.velocity.y, 10.5, Math.min(1, dt * 8));
        this.onGround = false;
      } else if (input.descendPressed) {
        this.velocity.y = THREE.MathUtils.lerp(this.velocity.y, -11.0, Math.min(1, dt * 8));
      } else if (!this.onGround) {
        this.velocity.y = THREE.MathUtils.lerp(this.velocity.y, 0, Math.min(1, dt * 8));
      }
    } else {
      if (this.onGround || this.isSwimming) {
        this.airJumpsUsed = 0;
      }
      if (input.jumpPressed && canMoveOnFoot) {
        if (this.onGround || this.isSwimming) {
          this.velocity.y = isRiding ? this.mountJumpVel : this.isLegInjured ? 8.2 : 11.4;
          this.onGround = false;
          this.airJumpsUsed = 0;
        } else if (isRiding && this.airJumpsUsed < this.maxMountJumps - 1) {
          this.velocity.y = this.mountJumpVel * 0.96;
          this.airJumpsUsed++;
          soundFX.playGliderOpen();
        }
      }
      this.velocity.y -= 26 * dt;
    }

    const rawNextX = this.position.x + this.velocity.x * dt;
    const rawNextZ = this.position.z + this.velocity.z * dt;
    const resolved = physics.resolveMovement(
      'player',
      this.position.x,
      this.position.y,
      this.position.z,
      rawNextX,
      rawNextZ,
      isRiding ? 0.8 : 0.54,
      world,
      baseBuilder,
      dynamicEntities,
      this.isSwimming
    );
    this.position.x = resolved.x;
    this.position.z = resolved.z;
    this.position.y += this.velocity.y * dt;

    const groundY = physics.getSurfaceHeight(
      this.position.x,
      this.position.y,
      this.position.z,
      world,
      baseBuilder
    );
    const waterSurface = -0.35;

    if (this.position.y <= groundY) {
      this.position.y = groundY;
      this.velocity.y = 0;
      this.onGround = true;
      this.isSwimming = groundY < -0.5;
    } else if (groundY < -0.5 && this.position.y <= waterSurface) {
      this.position.y = waterSurface;
      this.velocity.y = Math.max(0, this.velocity.y);
      this.onGround = false;
      this.isSwimming = true;
    } else {
      this.onGround = false;
      this.isSwimming = false;
    }

    if ((this.onGround || this.isSwimming) && !canSprint) {
      staminaRegen = (this.posture === 'sleep' ? 36 : this.posture === 'sit' ? 30 : 22) * dt;
    }

    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    this.shieldAura.visible = isShieldActive;
    if (isShieldActive) this.shieldAura.rotation.y = elapsed * 2.2;

    this.injuryBandageGroup.visible = this.isLegInjured;
    this.headPivot.visible = this.cameraMode !== 'first_person' || skipCamera;

    // Smoothly blend Posture (sleep=0, sit=0.5, stand=1)
    const targetPosture =
      this.mountedMode !== null || this.posture === 'stand'
        ? 1
        : this.posture === 'sit'
        ? 0.5
        : 0;
    this.postureBlend = THREE.MathUtils.damp(this.postureBlend, targetPosture, 7, dt);
    this.watchRaiseBlend = THREE.MathUtils.damp(this.watchRaiseBlend, this.checkingWatch ? 1 : 0, 10, dt);
    this.mapRaiseBlend = THREE.MathUtils.damp(this.mapRaiseBlend, this.holdingMap ? 1 : 0, 10, dt);
    this.heldMapGroup.visible = this.mapRaiseBlend > 0.25;

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (!isRiding && this.onGround && horizSpeed > 1.0 && this.posture === 'stand') {
      const stepPeriod = this.isLegInjured ? 0.48 : canSprint ? 0.24 : 0.36;
      this.stepTimer += dt;
      if (this.stepTimer > stepPeriod) {
        this.stepTimer = 0;
        soundFX.playStep();
      }
    }

    // Leg & Limp Gait + Sit/Sleep Posture Kinematics
    const sitWeight = 1 - Math.abs(this.postureBlend - 0.5) * 2;
    const sleepWeight = Math.max(0, 1 - this.postureBlend * 2);
    const standWeight = Math.max(0, this.postureBlend * 2 - 1);

    const strideFreq = this.isLegInjured ? 6.4 : canSprint ? 13 : 9;
    const rawStride =
      !isRiding && this.onGround && horizSpeed > 0.45 ? Math.sin(elapsed * strideFreq) : 0;
    const limpDip =
      this.isLegInjured && !isRiding && horizSpeed > 0.45
        ? Math.max(0, -Math.sin(elapsed * strideFreq)) * 0.14
        : 0;

    if (isRiding) {
      this.bodyPivot.position.set(0, 0.55, 0);
      this.bodyPivot.rotation.set(0.12, 0, 0);
      this.leftLeg.rotation.set(-0.78, 0, 0.22);
      this.rightLeg.rotation.set(-0.78, 0, -0.22);
      this.leftShinGroup.rotation.x = 0.65;
      this.rightShinGroup.rotation.x = 0.65;
    } else {
      const sleepY = 0.22;
      const sitY = -0.46;
      const standY = -limpDip;
      this.bodyPivot.position.y =
        sleepWeight * sleepY + sitWeight * sitY + standWeight * standY;
      this.bodyPivot.position.z = sleepWeight * -0.45;
      const dodgePitch = this.dodgeTimer > 0 ? (0.34 - this.dodgeTimer) * 18 : 0;
      const limpTiltX = this.isLegInjured && horizSpeed > 0.45 ? 0.08 + limpDip * 0.6 : 0;
      const limpTiltZ =
        this.isLegInjured && horizSpeed > 0.45
          ? Math.sin(elapsed * strideFreq) * 0.09 + 0.06
          : 0;
      this.bodyPivot.rotation.x = sleepWeight * -Math.PI * 0.46 + dodgePitch + standWeight * limpTiltX;
      this.bodyPivot.rotation.z = standWeight * limpTiltZ;

      const leftSwing = rawStride * (this.isLegInjured ? 0.58 : 0.68);
      const rightSwing = -rawStride * (this.isLegInjured ? 0.28 : 0.68);
      this.leftLeg.rotation.x = sitWeight * -1.35 + sleepWeight * -0.18 + standWeight * leftSwing;
      this.rightLeg.rotation.x = sitWeight * -1.28 + sleepWeight * -0.42 + standWeight * rightSwing;
      this.leftLeg.rotation.z = sitWeight * 0.14;
      this.rightLeg.rotation.z = sitWeight * -0.14 + (this.isLegInjured ? -0.06 : 0);

      // Articulated Knee Bend (visible clearly during Sit, Sleep, and Injury Limp!)
      const leftKneeBend = Math.max(0, -leftSwing) * 0.65;
      const rightKneeBend = this.isLegInjured
        ? 0.24 + Math.max(0, rawStride) * 0.35
        : Math.max(0, -rightSwing) * 0.65;
      this.leftShinGroup.rotation.x = sitWeight * 1.25 + sleepWeight * 0.25 + standWeight * leftKneeBend;
      this.rightShinGroup.rotation.x = sitWeight * 1.18 + sleepWeight * 0.55 + standWeight * rightKneeBend;
    }

    // Arm animation (Combat, Throw, Watch Check [L], Map Hold [M], Sit/Sleep, Walking)
    this.rightArm.rotation.z = 0;
    this.leftArm.rotation.z = 0;
    if (this.attackAnimTimer > 0) {
      this.attackAnimTimer -= dt;
      const p = 1 - this.attackAnimTimer / (this.isHeavySlamAnim ? 0.42 : 0.28);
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
    } else if (anyAim) {
      this.rightArm.rotation.x = -1.35;
      this.leftArm.rotation.x = -0.55;
    } else if (isRiding) {
      this.leftArm.rotation.x = -0.75;
      this.rightArm.rotation.x = -0.75;
    } else {
      const walkLeft = this.torchActive || this.hasHeldSpheres ? -0.38 - rawStride * 0.25 : -rawStride * 0.55;
      const walkRight = rawStride * 0.55;
      const sitArm = -0.52;
      const sleepArm = -0.25;
      let baseLeft = sleepWeight * sleepArm + sitWeight * sitArm + standWeight * walkLeft;
      let baseRight = sleepWeight * sleepArm + sitWeight * sitArm + standWeight * walkRight;

      if (this.watchRaiseBlend > 0.01) {
        baseLeft = THREE.MathUtils.lerp(baseLeft, -1.62, this.watchRaiseBlend);
        this.leftArm.rotation.z = THREE.MathUtils.lerp(0, 0.58, this.watchRaiseBlend);
        this.headPivot.rotation.x = THREE.MathUtils.lerp(0, 0.34, this.watchRaiseBlend);
      } else if (this.mapRaiseBlend > 0.01) {
        baseLeft = THREE.MathUtils.lerp(baseLeft, -1.05, this.mapRaiseBlend);
        baseRight = THREE.MathUtils.lerp(baseRight, -1.05, this.mapRaiseBlend);
        this.leftArm.rotation.z = THREE.MathUtils.lerp(0, 0.28, this.mapRaiseBlend);
        this.rightArm.rotation.z = THREE.MathUtils.lerp(0, -0.28, this.mapRaiseBlend);
        this.headPivot.rotation.x = THREE.MathUtils.lerp(0, 0.22, this.mapRaiseBlend);
      } else {
        this.headPivot.rotation.x = 0;
      }

      this.leftArm.rotation.x = baseLeft;
      this.rightArm.rotation.x = baseRight;
    }

    const torchLit = this.torchActive || this.equippedWeaponId === 'torch';
    this.torchOffhandGroup.visible =
      this.torchActive && this.equippedWeaponId !== 'torch' && !this.isHoldingSphereReady && !this.holdingMap;
    if (torchLit) {
      const flicker = 0.88 + Math.sin(elapsed * 19.3) * 0.08 + Math.cos(elapsed * 31.7) * 0.06;
      this.torchLight.intensity = 9.2 * flicker;
      this.torchLight.distance = 38;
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

    // 4 Camera Modes cycled via [C]: follow -> close_legs -> first_person -> side
    const targetFov = anyAim ? 46 : this.cameraMode === 'first_person' ? 74 : this.cameraMode === 'close_legs' ? 50 : canSprint ? 70 : 60;
    const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
    if (Math.abs(nextFov - camera.fov) > 0.01) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    if (!skipCamera) {
      this.applyCameraPosition(camera, world, baseBuilder, physics, dt, false);
    }

    return { staminaDrain, staminaRegen, hitUpdraft };
  }
}
