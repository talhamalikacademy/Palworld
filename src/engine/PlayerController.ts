import * as THREE from 'three';
import { PlayerAppearance, SPHERES, SphereTier, WeaponId } from '../types/aether';
import { createPaltoonMaterial, getAnimeEyeTexture, getContactShadowTexture } from './Textures';
import { Archipelago } from './Archipelago';
import { BaseBuilder } from './BaseBuilder';
import { DynamicEntityCollider, PhysicsWorld } from './PhysicsWorld';
import { soundFX } from '../audio/SoundFX';

const _camGoal = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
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

  public position = new THREE.Vector3(-4, 5.2, 24);
  public velocity = new THREE.Vector3();
  public yaw = Math.PI;
  public cameraYaw = Math.PI;
  public cameraPitch = 0.24;
  public cameraDistance = 6.0;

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
  private cutsceneStandProgress = 1;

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
      rimIntensity: 0.16,
    });
  }

  private buildAvatar() {
    this.matSkin = this.toonMat('#fde2c4');
    this.matTunic = this.toonMat('#16a34a');
    const matTrim = this.toonMat('#f59e0b');
    const matPack = this.toonMat('#573b26');
    const matPants = this.toonMat('#1e293b');
    const matBoot = this.toonMat('#78350f');
    this.matHair = this.toonMat('#e11d48');

    const addPart = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 1.3),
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

    // Sculpted explorer tunic torso
    const torsoPts = [
      new THREE.Vector2(0.01, 0.62),
      new THREE.Vector2(0.28, 0.66),
      new THREE.Vector2(0.21, 0.92),
      new THREE.Vector2(0.24, 1.32),
      new THREE.Vector2(0.12, 1.44),
      new THREE.Vector2(0.01, 1.46),
    ];
    addPart(this.bodyPivot, new THREE.LatheGeometry(torsoPts, 16), this.matTunic);

    // Explorer Survival Backpack
    const pack = addPart(this.bodyPivot, new THREE.CapsuleGeometry(0.17, 0.24, 6, 12), matPack);
    pack.scale.set(1.1, 1.0, 0.72);
    pack.position.set(0, 1.12, -0.24);
    const bedroll = addPart(this.bodyPivot, new THREE.CylinderGeometry(0.075, 0.075, 0.36, 10), matTrim);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 1.36, -0.24);

    // Scarf Mantle + Diagonal Explorer Chest Strap & Waist Belt
    const scarf = addPart(this.bodyPivot, new THREE.TorusGeometry(0.19, 0.06, 8, 16), matTrim);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.38;

    const chestStrap = addPart(this.bodyPivot, new THREE.TorusGeometry(0.29, 0.032, 8, 18), matPack);
    chestStrap.position.set(0, 1.06, 0.01);
    chestStrap.rotation.x = 0.72;
    chestStrap.rotation.y = 0.28;

    const belt = addPart(this.bodyPivot, new THREE.CylinderGeometry(0.235, 0.245, 0.075, 14), matPack);
    belt.position.set(0, 0.86, 0);
    const buckle = addPart(this.bodyPivot, new THREE.BoxGeometry(0.08, 0.07, 0.05), matTrim);
    buckle.position.set(0, 0.86, 0.235);

    // Head + Anime Eyes + 4 Swappable Hair Styles
    this.headPivot.position.set(0, 1.62, 0);
    this.bodyPivot.add(this.headPivot);

    const headGeo = new THREE.SphereGeometry(0.21, 18, 16);
    headGeo.scale(0.95, 1.02, 0.95);
    addPart(this.headPivot, headGeo, this.matSkin);

    const hairGeo = new THREE.SphereGeometry(0.228, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.64);
    const hairCap = addPart(this.headPivot, hairGeo, this.matHair);
    hairCap.position.y = 0.02;
    hairCap.rotation.x = -0.18;

    // 1. Ponytail
    this.ponytailPivot.position.set(0, 0.12, -0.2);
    const ponyPts = [
      new THREE.Vector2(0.04, 0),
      new THREE.Vector2(0.13, -0.16),
      new THREE.Vector2(0.1, -0.34),
      new THREE.Vector2(0.02, -0.48),
    ];
    const pony = addPart(this.ponytailPivot, new THREE.LatheGeometry(ponyPts, 12), this.matHair);
    pony.rotation.x = 0.35;
    this.headPivot.add(this.ponytailPivot);

    // 2. Twin Tails
    [-1, 1].forEach((side) => {
      const tt = addPart(this.twinTailsGroup, new THREE.LatheGeometry(ponyPts, 10), this.matHair);
      tt.position.set(side * 0.22, 0.08, -0.06);
      tt.rotation.z = side * -0.28;
      tt.rotation.x = 0.2;
    });
    this.twinTailsGroup.visible = false;
    this.headPivot.add(this.twinTailsGroup);

    // 3. Short Bob
    const bobMesh = addPart(this.shortHairGroup, new THREE.SphereGeometry(0.235, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.72), this.matHair);
    bobMesh.position.set(0, 0.01, -0.03);
    this.shortHairGroup.visible = false;
    this.headPivot.add(this.shortHairGroup);

    // 4. Spiky Explorer Hair
    for (let s = 0; s < 5; s++) {
      const ang = (s - 2) * 0.45;
      const spike = addPart(this.spikyHairGroup, new THREE.ConeGeometry(0.08, 0.26, 7), this.matHair);
      spike.position.set(Math.sin(ang) * 0.17, 0.21, Math.cos(ang) * -0.14);
      spike.rotation.z = -ang * 0.85;
      spike.rotation.x = -0.35;
    }
    this.spikyHairGroup.visible = false;
    this.headPivot.add(this.spikyHairGroup);

    this.eyeMat = new THREE.MeshBasicMaterial({
      map: getAnimeEyeTexture('explorer'),
      transparent: true,
      alphaTest: 0.15,
    });
    const eyeGeo = new THREE.PlaneGeometry(0.085, 0.095);
    const browMat = this.toonMat('#1e293b');
    [-0.075, 0.075].forEach((ex) => {
      const eye = new THREE.Mesh(eyeGeo, this.eyeMat);
      eye.position.set(ex, 0.0, 0.198);
      eye.rotation.y = ex < 0 ? -0.15 : 0.15;
      this.headPivot.add(eye);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.016, 0.02), browMat);
      brow.position.set(ex, 0.068, 0.195);
      brow.rotation.z = ex < 0 ? 0.12 : -0.12;
      this.headPivot.add(brow);
    });

    // Sculpted nose, smile & layered front hair bangs
    const nose = addPart(this.headPivot, new THREE.ConeGeometry(0.018, 0.036, 6), this.matSkin);
    nose.position.set(0, -0.025, 0.205);
    nose.rotation.x = Math.PI * 0.4;
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.007, 6, 10, Math.PI), this.toonMat('#be123c'));
    mouth.position.set(0, -0.068, 0.19);
    mouth.rotation.z = Math.PI;
    this.headPivot.add(mouth);

    [-0.1, -0.035, 0.035, 0.1].forEach((bx, bi) => {
      const bang = addPart(this.headPivot, new THREE.ConeGeometry(0.045, 0.14, 6), this.matHair);
      bang.position.set(bx, 0.135, 0.175);
      bang.rotation.x = Math.PI - 0.25;
      bang.rotation.z = (bi - 1.5) * 0.18;
    });

    const armGeo = new THREE.CapsuleGeometry(0.06, 0.42, 6, 10);
    armGeo.translate(0, -0.22, 0);

    this.leftArm.position.set(-0.27, 1.32, 0);
    addPart(this.leftArm, armGeo, this.matSkin);
    this.shieldSocket.position.set(0, -0.34, 0.28);
    this.leftArm.add(this.shieldSocket);

    // Pal Ball visibly held in the player's throwing hand (screen-right side beside camera)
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
    const eqRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.15, 0.022, 8, 18),
      this.sphereRingMat
    );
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

    this.rightArm.position.set(0.27, 1.32, 0);
    addPart(this.rightArm, armGeo, this.matSkin);
    this.bodyPivot.add(this.rightArm);

    const legGeo = new THREE.CapsuleGeometry(0.075, 0.42, 6, 10);
    legGeo.translate(0, -0.24, 0);
    const bootGeo = new THREE.CapsuleGeometry(0.082, 0.18, 6, 10);
    bootGeo.translate(0, -0.52, 0.03);

    this.leftLeg.position.set(-0.11, 0.68, 0);
    addPart(this.leftLeg, legGeo, matPants);
    addPart(this.leftLeg, bootGeo, matBoot);
    this.bodyPivot.add(this.leftLeg);

    this.rightLeg.position.set(0.11, 0.68, 0);
    addPart(this.rightLeg, legGeo, matPants);
    addPart(this.rightLeg, bootGeo, matBoot);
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

    // Pal Assault Rifle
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
    this.weaponMeshes.club.visible = true;
  }

  public setProGlider(enabled: boolean) {
    this.hasProGlider = enabled;
  }

  public setTurboSaddle(enabled: boolean) {
    this.hasTurboSaddle = enabled;
  }

  public setEquippedWeapon(id: WeaponId) {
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
    this.throwHideTimer = 0.30;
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

  public setCutscenePose(hidden: boolean, standProgress = 1) {
    this.root.visible = !hidden;
    this.cutsceneStandProgress = THREE.MathUtils.clamp(standProgress, 0, 1);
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

    if (input.dodgePressed && this.dodgeTimer <= 0 && stamina >= 16) {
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

    const moveX = _forward.x * input.forward + _right.x * input.strafe;
    const moveZ = _forward.z * input.forward + _right.z * input.strafe;
    const moveLen = Math.hypot(moveX, moveZ);

    const anyAim = this.isAimingSphere || this.isAimingWeapon;
    const isShieldActive = this.isGuarding || this.isFluffyShield;
    const isRiding = this.mountedMode !== null;
    const canSprint = input.sprint && stamina > 2 && moveLen > 0.1 && !anyAim && !isShieldActive;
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
      this.hasHeldSpheres && this.throwHideTimer <= 0 && !this.isFluffyShield;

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
      if (input.jumpPressed) {
        if (this.onGround || this.isSwimming) {
          this.velocity.y = isRiding ? this.mountJumpVel : 11.4;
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
      isRiding ? 0.8 : 0.52,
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
      staminaRegen = 22 * dt;
    }

    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    this.shieldAura.visible = isShieldActive;
    if (isShieldActive) this.shieldAura.rotation.y = elapsed * 2.2;

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (!isRiding && this.onGround && horizSpeed > 1.2) {
      this.stepTimer += dt * (canSprint ? 1.5 : 1);
      if (this.stepTimer > 0.36) {
        this.stepTimer = 0;
        soundFX.playStep();
      }
    }

    // Seated mount pose vs wake-up stand transition vs walking stride
    const standOffset = (1 - this.cutsceneStandProgress) * -0.68;
    this.bodyPivot.position.y = (this.mountedMode !== null ? 0.55 : 0) + standOffset;
    const stride = !isRiding && this.onGround && horizSpeed > 0.5 ? Math.sin(elapsed * (canSprint ? 13 : 9)) : 0;
    this.leftLeg.rotation.x = isRiding ? -0.78 : stride * 0.65;
    this.rightLeg.rotation.x = isRiding ? -0.78 : -stride * 0.65;
    this.leftLeg.rotation.z = isRiding ? 0.22 : 0;
    this.rightLeg.rotation.z = isRiding ? -0.22 : 0;

    // Arm animation (3-hit combo, heavy charge, guard, Pal Ball hold/throw, aim, or mount reins)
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
      this.leftArm.rotation.x = this.torchActive || this.hasHeldSpheres ? -0.38 - stride * 0.25 : -stride * 0.55;
      this.rightArm.rotation.x = stride * 0.55;
    }

    const torchLit = this.torchActive || this.equippedWeaponId === 'torch';
    this.torchOffhandGroup.visible = this.torchActive && this.equippedWeaponId !== 'torch' && !this.isHoldingSphereReady;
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

    this.bodyPivot.rotation.x =
      this.dodgeTimer > 0 ? (0.34 - this.dodgeTimer) * 18 : isRiding ? 0.12 : 0;
    this.ponytailPivot.rotation.x = 0.35 + horizSpeed * 0.04 + Math.sin(elapsed * 5) * 0.08;

    // Never show sphere trajectory aiming line
    this.aimingLine.visible = false;

    // Spring-Arm Over-the-Shoulder Camera
    const targetFov = anyAim ? 46 : canSprint ? 72 : 60;
    const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
    if (Math.abs(nextFov - camera.fov) > 0.01) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    const dist = anyAim ? 3.4 : this.cameraDistance;
    const rightShoulder = anyAim ? 0.96 : 0.72;
    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);
    const cosP = Math.cos(this.cameraPitch);
    const sinP = Math.sin(this.cameraPitch);

    _camTarget.set(
      this.position.x + cosY * rightShoulder,
      this.position.y + 1.55,
      this.position.z - sinY * rightShoulder
    );

    _camGoal.set(
      _camTarget.x + sinY * cosP * dist,
      _camTarget.y + sinP * dist,
      _camTarget.z + cosY * cosP * dist
    );

    const resolvedCam = physics.resolveCameraPosition(_camTarget, _camGoal, world, baseBuilder);
    if (!skipCamera) {
      camera.position.lerp(resolvedCam, Math.min(1, dt * 18));
      camera.lookAt(_camTarget);
    }

    return { staminaDrain, staminaRegen, hitUpdraft };
  }
}
