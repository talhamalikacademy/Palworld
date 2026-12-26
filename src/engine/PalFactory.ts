import * as THREE from 'three';
import { PAL_SPECIES, PalSpeciesId } from '../types/aether';
import {
  createPaltoonMaterial,
  getAnimeEyeTexture,
  getContactShadowTexture,
  PalExpression,
} from './Textures';
import { FusionStyleSpec, resolveFusionStyle } from '../data/fusionStyles';

export type { PalExpression };

export interface PalVisualRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  leftWing?: THREE.Object3D;
  rightWing?: THREE.Object3D;
  tailPivot?: THREE.Object3D;
  billLowerPivot?: THREE.Object3D;
  cryTears?: THREE.Object3D[];
  blushCheeks?: THREE.Object3D[];
  skillFormGroup?: THREE.Group;
  skillTierBadges?: { tier: number; group: THREE.Group }[];
  skillFormAura?: THREE.Mesh;
  legs: THREE.Object3D[];
  serpentSegments?: THREE.Object3D[];
  auraRing?: THREE.Mesh;
  stunHalo?: THREE.Mesh;
  eyeMat?: THREE.MeshBasicMaterial;
  mouthStates?: {
    idle: THREE.Object3D;
    happy: THREE.Object3D;
    dizzy: THREE.Object3D;
  };
  currentExpr?: PalExpression;
  speciesId: PalSpeciesId;
  rigKind?: 'slime' | 'eye' | 'sword' | 'fox' | 'monkey_rifle' | 'lamball' | 'fenglope' | 'penguin' | 'hedgehog' | 'sibelyx' | 'fuack' | 'sky_dragon' | 'daedream' | 'mossanda_lux';
  baseScale: number;
  level?: number;
  isAlpha: boolean;
  fusionColorHex?: string;
  fusionStyleId?: string;
  fusionStyleSpec?: FusionStyleSpec;
  fusionVisualGroup?: THREE.Group;
  fusionHalo?: THREE.Mesh;
  fusionHalo2?: THREE.Mesh;
  fusionGroundRune?: THREE.Mesh;
  fusionCrest?: THREE.Group;
  fusionOrbiters?: THREE.Object3D[];
  coldSuitGroup?: THREE.Group;
  freezeIceCage?: THREE.Group;
}

function addWithOutline(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  _outlineScale = 1.05
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeToon(hex: string, emissiveHex?: string, emissiveIntensity = 0): THREE.MeshStandardMaterial {
  return createPaltoonMaterial({
    color: hex,
    emissive: emissiveHex ?? hex,
    emissiveIntensity: emissiveHex ? Math.max(0.08, emissiveIntensity) : 0.015,
    rimColor: emissiveHex ?? '#e2f1ff',
    rimPower: 3.4,
    rimIntensity: 0.2,
  });
}

function attachAnimeEyes(
  headPivot: THREE.Object3D,
  speciesId: PalSpeciesId,
  isAlpha: boolean,
  radius: number,
  spreadX: number,
  yOffset: number,
  zOffset: number,
  eyeSize: number
): THREE.MeshBasicMaterial {
  const tex = getAnimeEyeTexture(speciesId, isAlpha);
  const eyeMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.15,
  });
  const eyeGeo = new THREE.PlaneGeometry(eyeSize, eyeSize * 1.08);

  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-spreadX, yOffset, zOffset + radius * 0.02);
  leftEye.rotation.y = -0.18;
  headPivot.add(leftEye);

  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(spreadX, yOffset, zOffset + radius * 0.02);
  rightEye.rotation.y = 0.18;
  headPivot.add(rightEye);
  return eyeMat;
}

export function setPalRigExpression(rig: PalVisualRig, expr: PalExpression) {
  if (rig.currentExpr === expr) return;
  rig.currentExpr = expr;
  if (rig.eyeMat) {
    rig.eyeMat.map = getAnimeEyeTexture(rig.speciesId, rig.isAlpha, 4, undefined, expr);
    rig.eyeMat.needsUpdate = true;
  }
  if (rig.mouthStates) {
    rig.mouthStates.idle.visible =
      expr === 'idle' || expr === 'tired' || expr === 'sad' || expr === 'hungry' || expr === 'sleeping';
    rig.mouthStates.happy.visible = expr === 'happy' || expr === 'eating' || expr === 'proud';
    rig.mouthStates.dizzy.visible = expr === 'dizzy' || expr === 'ko' || expr === 'hurt' || expr === 'angry' || expr === 'charging';
  }
  // Custom Grizzbolt multi-expression brow & electric spark controller!
  const gBrows = rig.headPivot.userData?.grizzBrows as [THREE.Object3D, THREE.Object3D] | undefined;
  if (gBrows) {
    const isAngry = expr === 'angry' || expr === 'charging';
    const isGrin = expr === 'happy' || expr === 'proud' || expr === 'idle';
    const isShock = expr === 'dizzy' || expr === 'hurt' || expr === 'ko';
    gBrows[0].rotation.z = isAngry ? -0.48 : isShock ? 0.32 : isGrin ? -0.18 : 0;
    gBrows[1].rotation.z = isAngry ? 0.48 : isShock ? -0.32 : isGrin ? 0.18 : 0;
    gBrows[0].position.y = isShock ? 0.22 : isAngry ? 0.13 : 0.17;
    gBrows[1].position.y = isShock ? 0.22 : isAngry ? 0.13 : 0.17;
  }
  const gSparks = rig.headPivot.userData?.grizzSparks as THREE.Object3D[] | undefined;
  if (gSparks) {
    const sparkOn = expr === 'angry' || expr === 'charging' || expr === 'proud';
    gSparks.forEach((sp) => {
      sp.visible = sparkOn;
    });
  }
  if (rig.cryTears) {
    const showTears = expr === 'sad' || expr === 'hungry' || expr === 'hurt';
    rig.cryTears.forEach((t) => {
      t.visible = showTears;
    });
  }
  if (rig.blushCheeks) {
    const showBlush = expr === 'happy' || expr === 'eating' || expr === 'proud';
    rig.blushCheeks.forEach((b) => {
      b.visible = showBlush;
    });
  }
  if (rig.billLowerPivot) {
    rig.billLowerPivot.rotation.x =
      expr === 'happy' || expr === 'eating' || expr === 'charging'
        ? 0.38
        : expr === 'angry' || expr === 'hurt'
        ? 0.22
        : 0.04;
  }
}

export function createStrangerVisualRig(): PalVisualRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const headPivot = new THREE.Group();
  bodyPivot.add(headPivot);
  root.add(bodyPivot);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  const matArmor = makeToon('#334155');
  const matCrimson = makeToon('#dc2626', '#ef4444', 0.22);
  const matVisor = makeToon('#f97316', '#f97316', 0.78);
  const matSteel = makeToon('#94a3b8');

  const torso = addWithOutline(bodyPivot, new THREE.BoxGeometry(0.62, 0.76, 0.36), matArmor);
  torso.position.set(0, 0.95, 0);
  const chestBand = addWithOutline(bodyPivot, new THREE.BoxGeometry(0.64, 0.16, 0.38), matCrimson);
  chestBand.position.set(0, 1.04, 0);

  const legGeo = new THREE.CapsuleGeometry(0.1, 0.42, 6, 8);
  const legL = addWithOutline(bodyPivot, legGeo, matArmor);
  legL.position.set(-0.17, 0.32, 0);
  const legR = addWithOutline(bodyPivot, legGeo, matArmor);
  legR.position.set(0.17, 0.32, 0);

  const armGeo = new THREE.CapsuleGeometry(0.085, 0.42, 6, 8);
  const armL = addWithOutline(bodyPivot, armGeo, matArmor);
  armL.position.set(-0.42, 0.98, 0.08);
  const armR = new THREE.Group();
  armR.position.set(0.42, 1.12, 0.08);
  addWithOutline(armR, armGeo, matArmor).position.y = -0.18;
  // Energy Rifle held by Stranger Guard
  const rifle = addWithOutline(armR, new THREE.BoxGeometry(0.1, 0.12, 0.75), matSteel);
  rifle.position.set(0, -0.26, 0.38);
  bodyPivot.add(armR);

  headPivot.position.set(0, 1.56, 0);
  addWithOutline(headPivot, new THREE.SphereGeometry(0.27, 16, 14), matArmor);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.14), matVisor);
  visor.position.set(0, 0.02, 0.22);
  headPivot.add(visor);

  const dangerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.78, 24),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  dangerRing.rotation.x = -Math.PI / 2;
  dangerRing.position.y = 0.05;
  root.add(dangerRing);

  return {
    root,
    bodyPivot,
    headPivot,
    leftArm: armL,
    rightArm: armR,
    legs: [legL, legR],
    auraRing: dangerRing,
    speciesId: 'kingpaca',
    baseScale: 1.05,
    isAlpha: false,
  };
}

function buildKingpacaVariant(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  isAlpha: boolean,
  isCryst = false
): Partial<PalVisualRig> {
  const matCream = makeToon(isCryst ? '#f0f9ff' : '#f3ebd8', isCryst ? '#e0f2fe' : '#fff8eb', 0.14);
  const matCreamWarm = makeToon(isCryst ? '#bae6fd' : '#e7dcc4', isCryst ? '#e0f2fe' : '#f3ebd8', 0.08);
  const matRed = makeToon(isCryst ? '#0284c7' : '#d9382e', isCryst ? '#38bdf8' : '#ef4444', isCryst ? 0.22 : 0.08);
  const matBlanket = makeToon(isCryst ? '#0369a1' : '#b91c1c', isCryst ? '#0ea5e9' : '#dc2626', 0.08);
  const matGold = makeToon(isCryst ? '#7dd3fc' : '#eab308', isCryst ? '#bae6fd' : '#facc15', 0.35);
  const matDark = makeToon('#1e293b');

  // Plump round red belly
  const belly = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.68, 22, 18), matRed, 1.04);
  belly.position.set(0, 0.64, -0.04);
  belly.scale.set(1.06, 0.94, 1.18);

  // Draped red & gold saddle blanket across back & flanks
  const blanketTrim = addWithOutline(
    bodyPivot,
    new THREE.SphereGeometry(0.7, 20, 14, 0, Math.PI * 2, 0.1, Math.PI * 0.43),
    matCream,
    1.03
  );
  blanketTrim.position.set(0, 0.68, -0.07);
  blanketTrim.scale.set(1.08, 0.96, 1.2);
  blanketTrim.rotation.x = -0.22;

  const blanketTop = addWithOutline(
    bodyPivot,
    new THREE.SphereGeometry(0.715, 20, 14, 0, Math.PI * 2, 0.08, Math.PI * 0.37),
    matBlanket,
    1.03
  );
  blanketTop.position.set(0, 0.695, -0.07);
  blanketTop.scale.set(1.075, 0.96, 1.19);
  blanketTop.rotation.x = -0.22;

  // Gold chevron trim & diamond studs on both sides of the saddle blanket
  [-1, 1].forEach((side) => {
    const goldArc = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.028, 8, 22, Math.PI * 0.72), matGold);
    goldArc.position.set(side * 0.24, 0.78, -0.1);
    goldArc.rotation.y = side * (Math.PI * 0.42);
    goldArc.rotation.x = 0.22;
    bodyPivot.add(goldArc);

    [0.05, -0.35].forEach((dz) => {
      const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), matGold);
      diamond.scale.set(0.55, 1.0, 0.9);
      diamond.position.set(side * 0.69, 0.69, dz);
      bodyPivot.add(diamond);
    });
  });

  // 7 fluffy cream wool collar puffs ringing the base of the neck
  const collarPuffs: [number, number, number, number][] = [
    [0, 1.04, 0.56, 0.23],
    [-0.28, 1.03, 0.46, 0.24],
    [0.28, 1.03, 0.46, 0.24],
    [-0.48, 1.01, 0.22, 0.24],
    [0.48, 1.01, 0.22, 0.24],
    [-0.32, 1.04, -0.06, 0.22],
    [0.32, 1.04, -0.06, 0.22],
  ];
  collarPuffs.forEach(([px, py, pz, r], idx) => {
    const puff = addWithOutline(
      bodyPivot,
      new THREE.SphereGeometry(r, 14, 12),
      idx % 2 === 0 ? matCream : matCreamWarm,
      1.03
    );
    puff.position.set(px, py, pz);
  });

  // 3-scalloped cream chest bib adorned with 3 golden sphere medallions
  const bibScallops: [number, number, number, number][] = [
    [-0.26, 0.72, 0.61, 0.21],
    [0, 0.62, 0.68, 0.24],
    [0.26, 0.72, 0.61, 0.21],
  ];
  bibScallops.forEach(([bx, by, bz, br]) => {
    const lobe = addWithOutline(bodyPivot, new THREE.SphereGeometry(br, 14, 12), matCream, 1.03);
    lobe.position.set(bx, by, bz);
    lobe.scale.set(1.0, 1.12, 0.62);

    const orb = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.082, 12, 10), matGold, 1.02);
    orb.position.set(bx * 1.06, by - 0.01, bz + 0.13);
  });

  // Fluffy cream cloud tail puff
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.9, -0.78);
  [
    [0, 0.06, 0, 0.21],
    [-0.12, 0.0, -0.08, 0.15],
    [0.12, 0.0, -0.08, 0.15],
  ].forEach(([tx, ty, tz, tr]) => {
    const tp = addWithOutline(tailPivot, new THREE.SphereGeometry(tr, 12, 10), matCream, 1.03);
    tp.position.set(tx, ty, tz);
  });
  bodyPivot.add(tailPivot);

  // Tall plush cream alpaca neck & head column
  headPivot.position.set(0, 1.24, 0.34);
  const neckCol = addWithOutline(headPivot, new THREE.CylinderGeometry(0.24, 0.34, 0.56, 16), matCream, 1.03);
  neckCol.position.set(0, -0.02, -0.02);
  const headDome = addWithOutline(headPivot, new THREE.SphereGeometry(0.245, 16, 14), matCream, 1.03);
  headDome.position.set(0, 0.2, 0.01);
  headDome.scale.set(1.02, 1.15, 0.98);

  // Neck wool ridges
  [-1, 1].forEach((side) => {
    const cheek = addWithOutline(headPivot, new THREE.SphereGeometry(0.14, 10, 8), matCreamWarm, 1.03);
    cheek.position.set(side * 0.18, -0.08, 0.04);
  });

  // Pointed alpaca ears with bright red inner faces
  [-1, 1].forEach((side) => {
    const ear = addWithOutline(headPivot, new THREE.ConeGeometry(0.082, 0.28, 10), matCream, 1.04);
    ear.position.set(side * 0.19, 0.44, -0.04);
    ear.rotation.z = side * -0.26;
    ear.rotation.x = 0.08;

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.19, 8), matRed);
    inner.position.set(side * 0.19, 0.435, 0.01);
    inner.rotation.z = side * -0.26;
    inner.rotation.x = 0.08;
    headPivot.add(inner);
  });

  // Iconic Gold 3-Pronged Trident Crown with arrow tips
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, 0.25, 0.17);
  const crownArc = addWithOutline(
    crownGroup,
    new THREE.TorusGeometry(0.145, 0.028, 8, 16, Math.PI),
    matGold,
    1.03
  );
  crownArc.rotation.z = Math.PI;
  crownArc.position.set(0, 0.13, 0);

  [
    { x: -0.145, h: 0.2, tipH: 0.11 },
    { x: 0, h: 0.29, tipH: 0.14 },
    { x: 0.145, h: 0.2, tipH: 0.11 },
  ].forEach((p) => {
    const shaft = addWithOutline(crownGroup, new THREE.CylinderGeometry(0.022, 0.028, p.h, 8), matGold, 1.02);
    shaft.position.set(p.x, 0.11 + p.h * 0.5, 0);
    const tip = addWithOutline(crownGroup, new THREE.ConeGeometry(0.048, p.tipH, 4), matGold, 1.02);
    tip.position.set(p.x, 0.11 + p.h + p.tipH * 0.45, 0);
    tip.rotation.y = Math.PI / 4;
  });
  headPivot.add(crownGroup);

  // Cute round silver-grey eyes peeking under the crown + grumpy tiny muzzle
  const eyeMat = attachAnimeEyes(headPivot, isCryst ? 'kingpaca_cryst' : 'kingpaca', isAlpha, 0.23, 0.085, 0.13, 0.215, 0.084);
  const muzzle = addWithOutline(headPivot, new THREE.SphereGeometry(0.078, 10, 8), matCreamWarm, 1.02);
  muzzle.position.set(0, 0.04, 0.22);
  muzzle.scale.set(1.15, 0.85, 0.72);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.022, 3), matDark);
  nose.rotation.x = Math.PI;
  nose.position.set(0, 0.055, 0.285);
  headPivot.add(nose);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  const idleMouth = new THREE.Group();
  [-1, 1].forEach((side) => {
    const frown = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.01, 0.01), lineMat);
    frown.position.set(side * 0.016, 0.015, 0.278);
    frown.rotation.z = side * -0.45;
    idleMouth.add(frown);
  });
  headPivot.add(idleMouth);

  // 4 short stubby legs with fluffy cream cuff puffs & red hooves
  const legPositions: [number, number][] = [
    [-0.46, 0.4],
    [0.46, 0.4],
    [-0.44, -0.36],
    [0.44, -0.36],
  ];
  const legs = legPositions.map(([lx, lz]) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.25, lz);
    [
      [0, 0.06, 0.04, 0.11],
      [-0.08, 0.05, -0.02, 0.095],
      [0.08, 0.05, -0.02, 0.095],
    ].forEach(([cx, cy, cz, cr]) => {
      const cuff = addWithOutline(leg, new THREE.SphereGeometry(cr, 10, 8), matCream, 1.03);
      cuff.position.set(cx, cy, cz);
    });
    const limb = addWithOutline(leg, new THREE.CylinderGeometry(0.082, 0.062, 0.18, 10), matCream, 1.03);
    limb.position.set(0, -0.08, 0.02);
    const hoof = addWithOutline(leg, new THREE.CylinderGeometry(0.062, 0.072, 0.068, 10), matRed, 1.03);
    hoof.position.set(0, -0.19, 0.03);
    bodyPivot.add(leg);
    return leg;
  });

  return {
    tailPivot,
    legs,
    eyeMat,
    mouthStates: {
      idle: idleMouth,
      happy: idleMouth,
      dizzy: idleMouth,
    },
    currentExpr: 'idle',
  };
}

function buildEikthyrdeer(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matCream = makeToon('#ede8d5', '#fffbeb', 0.12);
  const matCreamWarm = makeToon('#ded7bf', '#ede8d5', 0.06);
  const matPurple = makeToon('#6d28d9', '#7c3aed', 0.08);
  const matPurpleBright = makeToon('#8b5cf6', '#a78bfa', 0.1);
  const matPurpleDark = makeToon('#4c1d95', '#5b21b6', 0.04);
  const matCyan = makeToon('#22d3ee', '#38bdf8', 0.65);
  const matBlueTail = makeToon('#2563eb', '#0ea5e9', 0.25);
  const matHoof = makeToon('#18181b');

  // Lean athletic cream-white stag torso
  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.42, 18, 14), matCream, 1.04);
  torso.position.set(0, 0.86, 0.02);
  torso.scale.set(0.84, 0.92, 1.56);

  // Purple dorsal fur mantle across spine & flanks
  const mantle = addWithOutline(
    bodyPivot,
    new THREE.SphereGeometry(0.435, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.46),
    matPurple,
    1.03
  );
  mantle.position.set(0, 0.9, -0.02);
  mantle.scale.set(0.87, 0.9, 1.54);

  // Jagged purple flank fur spikes
  [-1, 1].forEach((side) => {
    [-0.35, -0.1, 0.15, 0.36].forEach((mz, idx) => {
      const tuft = addWithOutline(bodyPivot, new THREE.ConeGeometry(0.085, 0.22, 6), matPurple, 1.03);
      tuft.position.set(side * 0.34, 0.84 - (idx % 2) * 0.03, mz);
      tuft.rotation.z = side * 2.55;
      tuft.rotation.x = -0.25;
    });
  });

  // Tall proud cream neck + purple dorsal neck crest
  const neck = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.18, 0.28, 0.66, 14), matCream, 1.04);
  neck.position.set(0, 1.24, 0.48);
  neck.rotation.x = 0.24;

  const neckManeBack = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.14, 0.22, 0.62, 12), matPurple, 1.03);
  neckManeBack.position.set(0, 1.26, 0.36);
  neckManeBack.rotation.x = 0.22;

  // Layered fluffy cream-white cascading chest mane tufts (4 tiered V-rows)
  const chestRows: [number, number, number, number][] = [
    [0, 1.4, 0.62, 0.11],
    [-0.08, 1.32, 0.62, 0.12],
    [0.08, 1.32, 0.62, 0.12],
    [0, 1.22, 0.67, 0.135],
    [-0.13, 1.16, 0.61, 0.13],
    [0.13, 1.16, 0.61, 0.13],
    [0, 1.04, 0.69, 0.15],
    [-0.15, 0.98, 0.62, 0.135],
    [0.15, 0.98, 0.62, 0.135],
    [0, 0.86, 0.66, 0.145],
    [-0.11, 0.8, 0.6, 0.125],
    [0.11, 0.8, 0.6, 0.125],
    [0, 0.68, 0.58, 0.13],
  ];
  chestRows.forEach(([cx, cy, cz, cr], idx) => {
    const spike = addWithOutline(
      bodyPivot,
      new THREE.ConeGeometry(cr, cr * 2.25, 7),
      idx % 2 === 0 ? matCream : matCreamWarm,
      1.03
    );
    spike.position.set(cx, cy, cz);
    spike.rotation.x = 2.72;
    spike.rotation.z = -cx * 1.1;
  });

  // Flowing purple-to-cobalt-blue bushy tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.96, -0.62);
  const tailUpper = addWithOutline(tailPivot, new THREE.ConeGeometry(0.16, 0.45, 8), matPurple, 1.03);
  tailUpper.position.set(0, -0.1, -0.16);
  tailUpper.rotation.x = -2.35;

  const tailTipMid = addWithOutline(tailPivot, new THREE.ConeGeometry(0.14, 0.36, 8), matBlueTail, 1.03);
  tailTipMid.position.set(0, -0.34, -0.24);
  tailTipMid.rotation.x = -2.85;

  const tailTipGlow = addWithOutline(tailPivot, new THREE.ConeGeometry(0.085, 0.24, 7), matCyan, 1.02);
  tailTipGlow.position.set(0, -0.52, -0.26);
  tailTipGlow.rotation.x = Math.PI;
  bodyPivot.add(tailPivot);

  // 4 Slender cream legs with subtle fetlock cuffs & crisp black hooves
  const legCoords: [number, number][] = [
    [-0.22, 0.42],
    [0.22, 0.42],
    [-0.24, -0.44],
    [0.24, -0.44],
  ];
  const legs = legCoords.map(([lx, lz]) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.72, lz);
    const upper = addWithOutline(leg, new THREE.CylinderGeometry(0.095, 0.068, 0.34, 10), matCream, 1.03);
    upper.position.set(0, -0.15, 0);
    const lower = addWithOutline(leg, new THREE.CylinderGeometry(0.056, 0.044, 0.36, 10), matCream, 1.03);
    lower.position.set(0, -0.46, 0);
    const fetlock = addWithOutline(leg, new THREE.ConeGeometry(0.065, 0.1, 7), matCreamWarm, 1.02);
    fetlock.position.set(0, -0.58, -0.01);
    fetlock.rotation.x = Math.PI;
    const hoof = addWithOutline(leg, new THREE.CylinderGeometry(0.048, 0.058, 0.095, 8), matHoof, 1.03);
    hoof.position.set(0, -0.66, 0.01);
    bodyPivot.add(leg);
    return leg;
  });

  // Regal Deer Head with cyan V-brow crest, purple snout stripe, cyan nose & fierce crimson eyes
  headPivot.position.set(0, 1.58, 0.58);
  const skull = addWithOutline(headPivot, new THREE.SphereGeometry(0.18, 14, 12), matCream, 1.04);
  skull.position.set(0, 0.04, 0.04);
  skull.scale.set(0.95, 0.92, 1.18);

  const snout = addWithOutline(headPivot, new THREE.CylinderGeometry(0.068, 0.115, 0.28, 12), matCream, 1.03);
  snout.position.set(0, -0.03, 0.22);
  snout.rotation.x = Math.PI * 0.44;

  const snoutStripe = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.018, 0.24), matPurpleBright);
  snoutStripe.position.set(0, 0.025, 0.22);
  snoutStripe.rotation.x = 0.2;
  headPivot.add(snoutStripe);

  const cyanNose = addWithOutline(headPivot, new THREE.SphereGeometry(0.042, 8, 8), matCyan, 1.02);
  cyanNose.position.set(0, -0.045, 0.36);

  // Horizontal pointed deer ears (cream outside, dark charcoal inner face)
  [-1, 1].forEach((side) => {
    const ear = addWithOutline(headPivot, new THREE.ConeGeometry(0.072, 0.3, 8), matCream, 1.04);
    ear.position.set(side * 0.21, 0.12, -0.04);
    ear.rotation.z = side * -1.18;
    ear.rotation.y = side * -0.2;

    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.22, 6), matHoof);
    innerEar.position.set(side * 0.21, 0.11, -0.01);
    innerEar.rotation.z = side * -1.18;
    innerEar.rotation.y = side * -0.2;
    headPivot.add(innerEar);

    // Sharp V-shaped glowing cyan brow blade
    const brow = addWithOutline(headPivot, new THREE.BoxGeometry(0.16, 0.042, 0.08), matCyan, 1.02);
    brow.position.set(side * 0.085, 0.12, 0.15);
    brow.rotation.z = side * 0.34;
    brow.rotation.y = side * -0.3;
  });

  const eyeMat = attachAnimeEyes(headPivot, 'eikthyrdeer', isAlpha, 0.19, 0.098, 0.055, 0.155, 0.082);

  // Crown base + MASSIVE sprawling striped purple antlers tipped with glowing cyan blades
  const antlerBase = addWithOutline(headPivot, new THREE.SphereGeometry(0.14, 12, 10), matPurpleDark, 1.03);
  antlerBase.position.set(0, 0.2, 0.05);
  antlerBase.scale.set(1.25, 0.85, 1.05);

  const addFlameTip = (parent: THREE.Object3D, x: number, y: number, z: number, rx: number, rz: number, scale = 1) => {
    const tip = addWithOutline(parent, new THREE.ConeGeometry(0.055 * scale, 0.24 * scale, 6), matCyan, 1.02);
    tip.position.set(x, y, z);
    tip.rotation.set(rx, 0, rz);
  };

  [-1, 1].forEach((side) => {
    const antlerSide = new THREE.Group();
    antlerSide.position.set(side * 0.07, 0.22, 0.04);

    // Sweeping striped main antler beam (5 alternating dark-violet & violet-purple segments)
    const mainSegs: { x: number; y: number; z: number; r1: number; r2: number; h: number; rx: number; rz: number }[] = [
      { x: side * 0.08, y: 0.16, z: -0.04, r1: 0.078, r2: 0.068, h: 0.34, rx: -0.22, rz: side * -0.38 },
      { x: side * 0.24, y: 0.42, z: -0.1, r1: 0.068, r2: 0.058, h: 0.36, rx: -0.12, rz: side * -0.52 },
      { x: side * 0.44, y: 0.64, z: -0.1, r1: 0.058, r2: 0.048, h: 0.38, rx: 0.06, rz: side * -0.68 },
      { x: side * 0.68, y: 0.8, z: -0.04, r1: 0.048, r2: 0.036, h: 0.36, rx: 0.18, rz: side * -0.82 },
      { x: side * 0.9, y: 0.92, z: 0.04, r1: 0.036, r2: 0.022, h: 0.32, rx: 0.22, rz: side * -0.62 },
    ];
    mainSegs.forEach((s, i) => {
      const seg = addWithOutline(
        antlerSide,
        new THREE.CylinderGeometry(s.r2, s.r1, s.h, 8),
        i % 2 === 0 ? matPurpleDark : matPurpleBright,
        1.03
      );
      seg.position.set(s.x, s.y, s.z);
      seg.rotation.set(s.rx, 0, s.rz);
    });
    // Outer main cyan crystal tip
    addFlameTip(antlerSide, side * 1.06, 1.05, 0.08, 0.2, side * -0.58, 1.15);

    // Tall inner crown tine rising skyward with cyan tip
    const innerTine1 = addWithOutline(antlerSide, new THREE.CylinderGeometry(0.036, 0.052, 0.42, 8), matPurpleBright, 1.03);
    innerTine1.position.set(side * 0.2, 0.62, -0.04);
    innerTine1.rotation.set(0.12, 0, side * -0.18);
    const innerTine2 = addWithOutline(antlerSide, new THREE.CylinderGeometry(0.024, 0.036, 0.34, 8), matPurpleDark, 1.03);
    innerTine2.position.set(side * 0.26, 0.92, 0.02);
    innerTine2.rotation.set(0.22, 0, side * -0.14);
    addFlameTip(antlerSide, side * 0.29, 1.14, 0.06, 0.22, side * -0.1, 1.15);

    // Mid-beam upward fork + forward brow tine, each tipped in glowing cyan
    const midTine = addWithOutline(antlerSide, new THREE.CylinderGeometry(0.026, 0.044, 0.4, 8), matPurpleBright, 1.03);
    midTine.position.set(side * 0.56, 0.88, -0.08);
    midTine.rotation.set(-0.08, 0, side * -0.25);
    addFlameTip(antlerSide, side * 0.61, 1.11, -0.09, -0.1, side * -0.22, 1.0);

    const browTine = addWithOutline(antlerSide, new THREE.CylinderGeometry(0.02, 0.036, 0.28, 7), matPurpleBright, 1.03);
    browTine.position.set(side * 0.1, 0.36, 0.14);
    browTine.rotation.set(0.75, 0, side * -0.24);
    addFlameTip(antlerSide, side * 0.13, 0.48, 0.26, 0.8, side * -0.22, 0.78);

    const dropSpur = addWithOutline(antlerSide, new THREE.CylinderGeometry(0.018, 0.032, 0.26, 7), matPurpleDark, 1.03);
    dropSpur.position.set(side * 0.88, 0.68, -0.02);
    dropSpur.rotation.set(0, 0, side * -2.25);
    addFlameTip(antlerSide, side * 0.98, 0.58, -0.02, 0, side * -2.35, 0.8);

    headPivot.add(antlerSide);
  });

  return {
    tailPivot,
    legs,
    eyeMat,
    currentExpr: 'idle',
  };
}

function buildGorirat(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matFurDark = makeToon('#252a27', '#181c1a', 0.04);
  const matFurBlack = makeToon('#1a1f1c', '#111614', 0.03);
  const matWhite = makeToon('#eceff4', '#ffffff', 0.14);
  const matWhiteWarm = makeToon('#dfe4ea', '#eceff4', 0.08);
  const matEarRed = makeToon('#dc2626', '#ef4444', 0.15);
  const matDark = makeToon('#0f172a');

  // Hunched muscular torso
  const upperTorso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.42, 16, 14), matFurDark, 1.04);
  upperTorso.position.set(0, 0.9, 0.08);
  upperTorso.scale.set(1.06, 0.95, 0.96);

  const lowerWaist = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.32, 14, 12), matFurDark, 1.04);
  lowerWaist.position.set(0, 0.58, -0.06);
  lowerWaist.scale.set(0.92, 0.95, 1.05);

  // Spiky white chest fur tuft + white belly patch
  const chestCore = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.28, 12, 10), matWhite, 1.03);
  chestCore.position.set(0, 0.88, 0.34);
  chestCore.scale.set(1.04, 1.08, 0.62);

  [
    [0, 0.68, 0.38, 0.12, 0.28],
    [-0.12, 0.74, 0.36, 0.1, 0.24],
    [0.12, 0.74, 0.36, 0.1, 0.24],
    [0, 0.48, 0.26, 0.11, 0.26],
  ].forEach(([tx, ty, tz, r, h]) => {
    const spike = addWithOutline(bodyPivot, new THREE.ConeGeometry(r, h, 6), matWhite, 1.02);
    spike.position.set(tx, ty, tz);
    spike.rotation.x = 2.85;
  });

  // White hip/belly V-band
  const bellyPatch = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.24, 12, 10), matWhiteWarm, 1.03);
  bellyPatch.position.set(0, 0.56, 0.15);
  bellyPatch.scale.set(0.85, 0.95, 0.72);

  // Articulated Gorirat Head with Tall Spiky Hair Crown, Red-Yellow Eyes, White Snout & White-Tipped Red Ears
  headPivot.position.set(0, 1.15, 0.24);
  const skull = addWithOutline(headPivot, new THREE.SphereGeometry(0.27, 16, 14), matFurDark, 1.04);
  skull.position.set(0, 0.08, -0.02);
  skull.scale.set(1.05, 0.98, 1.04);

  // White snout & fierce frown + fangs
  const faceMask = addWithOutline(headPivot, new THREE.SphereGeometry(0.2, 14, 12), matWhite, 1.03);
  faceMask.position.set(0, 0.01, 0.15);
  faceMask.scale.set(1.08, 0.85, 0.82);

  const snout = addWithOutline(headPivot, new THREE.SphereGeometry(0.115, 12, 10), matWhiteWarm, 1.02);
  snout.position.set(0, -0.045, 0.27);
  snout.scale.set(1.15, 0.78, 0.86);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.026, 0.03), matDark);
  nose.position.set(0, -0.012, 0.365);
  headPivot.add(nose);

  [-1, 1].forEach((side) => {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.036, 4), matWhite);
    fang.position.set(side * 0.055, -0.095, 0.34);
    headPivot.add(fang);
  });

  // Heavy angry brow ridge casting over slanted glowing red-yellow eyes
  const brow = addWithOutline(headPivot, new THREE.BoxGeometry(0.36, 0.085, 0.16), matFurBlack, 1.02);
  brow.position.set(0, 0.115, 0.22);
  brow.rotation.x = 0.25;

  const eyeMat = attachAnimeEyes(headPivot, 'gorirat', isAlpha, 0.25, 0.105, 0.05, 0.26, 0.092);

  // Tall Dramatic Spiky Charcoal Hair Crown (center mega-spike + tiered side spikes)
  const hairSpikes: { pos: [number, number, number]; r: number; h: number; rx: number; rz: number }[] = [
    { pos: [0, 0.52, -0.06], r: 0.2, h: 0.68, rx: -0.22, rz: 0 },
    { pos: [-0.15, 0.44, -0.09], r: 0.155, h: 0.56, rx: -0.34, rz: 0.32 },
    { pos: [0.15, 0.44, -0.09], r: 0.155, h: 0.56, rx: -0.34, rz: -0.32 },
    { pos: [-0.25, 0.32, -0.1], r: 0.13, h: 0.44, rx: -0.45, rz: 0.62 },
    { pos: [0.25, 0.32, -0.1], r: 0.13, h: 0.44, rx: -0.45, rz: -0.62 },
    { pos: [0, 0.34, -0.24], r: 0.17, h: 0.5, rx: -0.78, rz: 0 },
    { pos: [-0.28, 0.14, 0.02], r: 0.11, h: 0.34, rx: 0.08, rz: 1.05 },
    { pos: [0.28, 0.14, 0.02], r: 0.11, h: 0.34, rx: 0.08, rz: -1.05 },
    { pos: [-0.22, -0.02, 0.05], r: 0.085, h: 0.26, rx: 0.15, rz: 1.45 },
    { pos: [0.22, -0.02, 0.05], r: 0.085, h: 0.26, rx: 0.15, rz: -1.45 },
  ];
  hairSpikes.forEach((sp, idx) => {
    const cone = addWithOutline(
      headPivot,
      new THREE.ConeGeometry(sp.r, sp.h, 8),
      idx === 0 ? matFurDark : matFurBlack,
      1.03
    );
    cone.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
    cone.rotation.set(sp.rx, 0, sp.rz);
  });

  // Large Pointed Primate Ears with White Tips & Red Insides
  [-1, 1].forEach((side) => {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.27, 0.16, 0.0);
    earGroup.rotation.z = side * -0.82;
    earGroup.rotation.y = side * -0.22;

    const outer = addWithOutline(earGroup, new THREE.ConeGeometry(0.115, 0.36, 8), matFurBlack, 1.03);
    outer.position.set(0, 0.16, 0);
    const tip = addWithOutline(earGroup, new THREE.ConeGeometry(0.058, 0.15, 7), matWhite, 1.02);
    tip.position.set(0, 0.29, 0);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.23, 7), matEarRed);
    inner.position.set(0, 0.14, 0.042);
    earGroup.add(inner);
    headPivot.add(earGroup);
  });

  // Long Muscular Arms with Black-and-White Striped Forearms, Jagged Fur Cuffs & Giant White Fists
  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.44, 0.96, 0.1);

    const upper = addWithOutline(arm, new THREE.CylinderGeometry(0.115, 0.13, 0.36, 10), matFurDark, 1.04);
    upper.position.set(side * 0.04, -0.15, 0.04);
    upper.rotation.z = side * -0.16;

    // Flared striped forearm sleeve
    const forearm = addWithOutline(arm, new THREE.CylinderGeometry(0.145, 0.195, 0.44, 12), matFurDark, 1.04);
    forearm.position.set(side * 0.08, -0.49, 0.14);
    forearm.rotation.x = -0.28;
    forearm.rotation.z = side * -0.06;

    // Two bold white ring bands around the forearm
    [-0.38, -0.54].forEach((ry, i) => {
      const band = addWithOutline(
        arm,
        new THREE.CylinderGeometry(0.158 + i * 0.018, 0.168 + i * 0.018, 0.075, 12),
        matWhite,
        1.02
      );
      band.position.set(side * 0.075, ry, 0.11 + i * 0.045);
      band.rotation.x = -0.28;
      band.rotation.z = side * -0.06;
    });

    // Jagged fur cuff spikes around wrist
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const cuff = addWithOutline(arm, new THREE.ConeGeometry(0.055, 0.14, 5), matFurBlack, 1.02);
      cuff.position.set(side * 0.09 + Math.cos(a) * 0.15, -0.69, 0.2 + Math.sin(a) * 0.15);
      cuff.rotation.x = Math.PI - 0.25;
      cuff.rotation.z = Math.cos(a) * 0.35;
    }

    // Giant clenched white primate fist
    const fist = addWithOutline(arm, new THREE.SphereGeometry(0.185, 12, 10), matWhite, 1.04);
    fist.position.set(side * 0.1, -0.82, 0.24);
    fist.scale.set(0.95, 1.02, 1.15);
    for (let f = 0; f < 4; f++) {
      const knuckle = addWithOutline(arm, new THREE.SphereGeometry(0.055, 8, 6), matWhiteWarm, 1.02);
      knuckle.position.set(side * (0.04 + f * 0.035), -0.9, 0.34 - f * 0.015);
    }

    bodyPivot.add(arm);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Athletic Black Legs with Jagged Ankle Cuffs & Flat White 4-Toed Primate Feet
  const legs = ([-1, 1] as const).map((side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.26, 0.48, -0.06);

    const thigh = addWithOutline(leg, new THREE.CylinderGeometry(0.13, 0.115, 0.28, 10), matFurDark, 1.04);
    thigh.position.set(0, -0.1, 0.04);
    thigh.rotation.x = -0.35;

    const shin = addWithOutline(leg, new THREE.CylinderGeometry(0.115, 0.14, 0.28, 10), matFurBlack, 1.04);
    shin.position.set(0, -0.31, 0.02);
    shin.rotation.x = 0.22;

    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const cuff = addWithOutline(leg, new THREE.ConeGeometry(0.048, 0.11, 5), matFurBlack, 1.02);
      cuff.position.set(Math.cos(a) * 0.11, -0.41, Math.sin(a) * 0.11);
      cuff.rotation.x = Math.PI;
    }

    const foot = addWithOutline(leg, new THREE.BoxGeometry(0.18, 0.08, 0.3), matWhite, 1.03);
    foot.position.set(0, -0.44, 0.1);
    for (let t = -1; t <= 1; t++) {
      const toe = addWithOutline(leg, new THREE.SphereGeometry(0.042, 8, 6), matWhite, 1.02);
      toe.position.set(t * 0.055, -0.45, 0.26);
    }

    bodyPivot.add(leg);
    return leg;
  });

  // Thick Curved White-Ringed Tail with Spiky Flared Tip
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.52, -0.32);

  const tailSegs: { x: number; y: number; z: number; rx: number; r1: number; r2: number; h: number; white?: boolean }[] = [
    { x: 0, y: 0.06, z: -0.14, rx: -1.15, r1: 0.1, r2: 0.105, h: 0.28 },
    { x: 0, y: 0.22, z: -0.34, rx: -0.78, r1: 0.105, r2: 0.11, h: 0.26, white: true },
    { x: 0, y: 0.44, z: -0.48, rx: -0.42, r1: 0.11, r2: 0.12, h: 0.26 },
    { x: 0, y: 0.68, z: -0.54, rx: -0.15, r1: 0.12, r2: 0.135, h: 0.24, white: true },
    { x: 0, y: 0.9, z: -0.56, rx: 0.05, r1: 0.135, r2: 0.155, h: 0.22 },
  ];
  tailSegs.forEach((s) => {
    const seg = addWithOutline(
      tailPivot,
      new THREE.CylinderGeometry(s.r2, s.r1, s.h, 10),
      s.white ? matWhite : matFurDark,
      1.03
    );
    seg.position.set(s.x, s.y, s.z);
    seg.rotation.x = s.rx;
  });

  // Flared 5-spike black tail crown
  [
    [0, 1.12, -0.56, 0, 0],
    [-0.12, 1.06, -0.56, 0, 0.65],
    [0.12, 1.06, -0.56, 0, -0.65],
    [0, 1.05, -0.44, 0.65, 0],
    [0, 1.05, -0.68, -0.65, 0],
  ].forEach(([tx, ty, tz, rx, rz]) => {
    const spike = addWithOutline(tailPivot, new THREE.ConeGeometry(0.08, 0.28, 6), matFurBlack, 1.03);
    spike.position.set(tx, ty, tz);
    spike.rotation.set(rx, 0, rz);
  });
  bodyPivot.add(tailPivot);

  return {
    leftArm,
    rightArm,
    tailPivot,
    legs,
    eyeMat,
    currentExpr: 'idle',
  };
}

function buildLamball(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matWool = makeToon('#f8fafc', '#ffffff', 0.1);
  const matWoolShade = makeToon('#e2e8f0', '#f8fafc', 0.04);
  const matSkin = makeToon('#5b5368', '#475569', 0.04);
  const matGold = makeToon('#eab308', '#facc15', 0.25);
  const matPink = makeToon('#fb7185', '#f472b6', 0.12);

  // Fluffy spherical wool body
  const mainWool = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.56, 16, 14), matWool);
  mainWool.position.set(0, 0.62, -0.02);
  mainWool.scale.set(1.06, 0.96, 1.04);

  const puffs: [number, number, number, number][] = [
    [-0.36, 0.72, 0.24, 0.24],
    [0.36, 0.72, 0.24, 0.24],
    [-0.38, 0.56, -0.22, 0.25],
    [0.38, 0.56, -0.22, 0.25],
    [0, 0.96, -0.1, 0.28],
    [-0.22, 0.92, 0.18, 0.22],
    [0.22, 0.92, 0.18, 0.22],
  ];
  puffs.forEach(([px, py, pz, r], i) => {
    const p = addWithOutline(bodyPivot, new THREE.SphereGeometry(r, 10, 8), i % 2 === 0 ? matWool : matWoolShade);
    p.position.set(px, py, pz);
  });

  // Two golden diamond bells on chest (from Image 2)
  const bell1 = addWithOutline(bodyPivot, new THREE.OctahedronGeometry(0.08, 0), matGold);
  bell1.scale.set(0.85, 1.15, 0.55);
  bell1.position.set(0, 0.68, 0.56);
  const bell2 = addWithOutline(bodyPivot, new THREE.OctahedronGeometry(0.055, 0), matGold);
  bell2.scale.set(0.85, 1.15, 0.55);
  bell2.position.set(0, 0.5, 0.54);

  // Stubby dark purple-grey arms
  const leftArm = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.09, 0.2, 5, 8), matSkin);
  leftArm.position.set(-0.56, 0.62, 0.12);
  leftArm.rotation.z = 0.65;
  const rightArm = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.09, 0.2, 5, 8), matSkin);
  rightArm.position.set(0.56, 0.62, 0.12);
  rightArm.rotation.z = -0.65;

  // Stubby legs
  const legs = [-0.26, 0.26].map((lx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.22, 0.04);
    const hoof = addWithOutline(leg, new THREE.CapsuleGeometry(0.095, 0.14, 5, 8), matSkin);
    hoof.position.set(0, -0.08, 0.04);
    hoof.rotation.x = Math.PI * 0.4;
    bodyPivot.add(leg);
    return leg;
  });

  // Fluffy tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.6, -0.58);
  addWithOutline(tailPivot, new THREE.SphereGeometry(0.16, 10, 8), matWool);
  bodyPivot.add(tailPivot);

  // Cute round face with golden horns, drooping ears, yellow eyes & pink mouth
  headPivot.position.set(0, 0.86, 0.42);
  const face = addWithOutline(headPivot, new THREE.SphereGeometry(0.24, 14, 12), matSkin);
  face.scale.set(1.06, 0.96, 0.86);

  // Woolly bangs above forehead
  [-0.14, 0, 0.14].forEach((bx, idx) => {
    const bang = addWithOutline(headPivot, new THREE.SphereGeometry(idx === 1 ? 0.13 : 0.11, 10, 8), matWool);
    bang.position.set(bx, 0.2, 0.08);
  });

  // Twin golden horns
  [-1, 1].forEach((side) => {
    const horn = addWithOutline(headPivot, new THREE.ConeGeometry(0.055, 0.18, 8), matGold);
    horn.position.set(side * 0.15, 0.28, 0.02);
    horn.rotation.z = side * -0.35;

    const ear = addWithOutline(headPivot, new THREE.CapsuleGeometry(0.065, 0.18, 5, 8), matSkin);
    ear.position.set(side * 0.29, 0.08, -0.02);
    ear.rotation.z = side * 1.15;
  });

  const eyeMat = attachAnimeEyes(headPivot, 'lamball', isAlpha, 0.23, 0.095, 0.04, 0.19, 0.086);

  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), matPink);
  mouth.scale.set(1.3, 0.65, 0.5);
  mouth.position.set(0, -0.065, 0.2);
  headPivot.add(mouth);

  return {
    leftArm,
    rightArm,
    tailPivot,
    legs,
    eyeMat,
    rigKind: 'lamball',
    currentExpr: 'idle',
  };
}

function buildFoxparksFamily(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  speciesId: PalSpeciesId,
  isAlpha: boolean
): Partial<PalVisualRig> {
  const spec = PAL_SPECIES[speciesId];
  const matMain = makeToon(spec.primaryColor, spec.element === 'Fire' ? '#ea580c' : undefined, spec.element === 'Fire' ? 0.14 : 0);
  const matChest = makeToon(spec.secondaryColor, '#fffbeb', 0.08);
  const matTip = makeToon(spec.accentColor, spec.element === 'Fire' ? '#facc15' : undefined, spec.element === 'Fire' ? 0.28 : 0.04);
  const matFlame = makeToon('#fde047', '#f97316', 0.72);
  const matDark = makeToon('#1e293b');

  // Sleek fox torso
  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.32, 16, 12), matMain);
  torso.position.set(0, 0.54, 0);
  torso.scale.set(0.86, 0.88, 1.38);

  // Cream chest puff
  const chest = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.24, 12, 10), matChest);
  chest.position.set(0, 0.56, 0.34);
  chest.scale.set(0.92, 1.05, 0.82);

  // 4 slender fox legs
  const legPos: [number, number][] = [
    [-0.17, 0.26],
    [0.17, 0.26],
    [-0.18, -0.26],
    [0.18, -0.26],
  ];
  const legs = legPos.map(([lx, lz]) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.42, lz);
    const limb = addWithOutline(leg, new THREE.CapsuleGeometry(0.065, 0.26, 5, 8), matMain);
    limb.position.y = -0.18;
    const paw = addWithOutline(leg, new THREE.SphereGeometry(0.072, 8, 6), matTip);
    paw.position.set(0, -0.35, 0.03);
    bodyPivot.add(leg);
    return leg;
  });

  // Huge signature fiery/fluffy tail (like Image 1!)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.62, -0.4);
  const tailBase = addWithOutline(tailPivot, new THREE.SphereGeometry(0.26, 12, 10), matMain);
  tailBase.position.set(0, 0.22, -0.24);
  tailBase.scale.set(0.95, 1.25, 1.15);

  const tailMid = addWithOutline(tailPivot, new THREE.SphereGeometry(0.31, 12, 10), speciesId === 'foxparks' ? matTip : matChest);
  tailMid.position.set(0, 0.5, -0.34);
  tailMid.scale.set(1.0, 1.1, 1.05);

  if (speciesId === 'foxparks' || speciesId === 'rooby') {
    const flame1 = addWithOutline(tailPivot, new THREE.ConeGeometry(0.24, 0.45, 8), matFlame);
    flame1.position.set(0, 0.78, -0.36);
    flame1.rotation.x = -0.22;
  }
  bodyPivot.add(tailPivot);

  // Fox head with cheek tufts, tall dark-tipped ears & snout
  headPivot.position.set(0, 0.92, 0.36);
  const skull = addWithOutline(headPivot, new THREE.SphereGeometry(0.24, 14, 12), matMain);
  skull.scale.set(1.06, 0.92, 1.08);

  const snout = addWithOutline(headPivot, new THREE.ConeGeometry(0.11, 0.24, 10), matMain);
  snout.position.set(0, -0.04, 0.22);
  snout.rotation.x = Math.PI * 0.48;

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), matDark);
  nose.position.set(0, -0.02, 0.33);
  headPivot.add(nose);

  [-1, 1].forEach((side) => {
    // Cheek fur spikes
    const cheek = addWithOutline(headPivot, new THREE.ConeGeometry(0.06, 0.18, 6), matTip);
    cheek.position.set(side * 0.22, -0.03, 0.04);
    cheek.rotation.z = side * -1.35;

    // Tall fox ears with cream inner + dark tip
    const ear = addWithOutline(headPivot, new THREE.ConeGeometry(0.095, 0.38, 8), matMain);
    ear.position.set(side * 0.16, 0.32, -0.02);
    ear.rotation.z = side * -0.28;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 6), matChest);
    inner.position.set(side * 0.16, 0.31, 0.03);
    inner.rotation.z = side * -0.28;
    headPivot.add(inner);
    const tip = addWithOutline(headPivot, new THREE.ConeGeometry(0.048, 0.14, 8), matTip);
    tip.position.set(side * 0.21, 0.47, -0.02);
    tip.rotation.z = side * -0.28;
  });

  const eyeMat = attachAnimeEyes(headPivot, speciesId, isAlpha, 0.22, 0.1, 0.04, 0.2, 0.088);

  return {
    tailPivot,
    legs,
    eyeMat,
    rigKind: 'fox',
    currentExpr: 'idle',
  };
}

function buildFenglope(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matIndigo = makeToon('#4c4f9c', '#6366f1', 0.12);
  const matCloud = makeToon('#e2e8f0', '#bae6fd', 0.22);
  const matCloudBlue = makeToon('#93c5fd', '#38bdf8', 0.28);
  const matGold = makeToon('#eab308', '#facc15', 0.35);

  // Graceful antelope body
  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.4, 16, 14), matIndigo);
  torso.position.set(0, 0.92, 0);
  torso.scale.set(0.8, 0.88, 1.62);

  // Flowing cloud mantle draping shoulders & back (from Image 8)
  const cloudBack = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.42, 14, 12), matCloud);
  cloudBack.position.set(0, 1.06, 0.14);
  cloudBack.scale.set(0.95, 0.58, 1.18);

  [-1, 1].forEach((side) => {
    const wisp = addWithOutline(bodyPivot, new THREE.ConeGeometry(0.12, 0.45, 7), matCloudBlue);
    wisp.position.set(side * 0.34, 1.02, -0.24);
    wisp.rotation.x = -1.25;
    wisp.rotation.z = side * -0.35;
  });

  // Proud arched neck
  const neck = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.14, 0.24, 0.66, 12), matIndigo);
  neck.position.set(0, 1.32, 0.5);
  neck.rotation.x = 0.26;

  // Flowing cloud tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.98, -0.64);
  const t1 = addWithOutline(tailPivot, new THREE.SphereGeometry(0.2, 10, 8), matCloud);
  t1.position.set(0, 0.04, -0.18);
  const t2 = addWithOutline(tailPivot, new THREE.ConeGeometry(0.16, 0.48, 8), matCloudBlue);
  t2.position.set(0, 0.18, -0.44);
  t2.rotation.x = -1.2;
  bodyPivot.add(tailPivot);

  // 4 slender legs with cloud ankle cuffs & golden hooves
  const legPos: [number, number][] = [
    [-0.21, 0.44],
    [0.21, 0.44],
    [-0.22, -0.46],
    [0.22, -0.46],
  ];
  const legs = legPos.map(([lx, lz]) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.76, lz);
    const upper = addWithOutline(leg, new THREE.CylinderGeometry(0.088, 0.058, 0.36, 10), matIndigo);
    upper.position.y = -0.16;
    const lower = addWithOutline(leg, new THREE.CylinderGeometry(0.052, 0.04, 0.36, 10), matIndigo);
    lower.position.y = -0.48;
    const cloudCuff = addWithOutline(leg, new THREE.SphereGeometry(0.09, 8, 6), matCloud);
    cloudCuff.position.set(0, -0.58, -0.02);
    const hoof = addWithOutline(leg, new THREE.ConeGeometry(0.055, 0.11, 8), matGold);
    hoof.position.set(0, -0.7, 0.01);
    hoof.rotation.x = Math.PI;
    bodyPivot.add(leg);
    return leg;
  });

  // Antelope head with swept cloud-mane streamers & golden inner ears
  headPivot.position.set(0, 1.66, 0.62);
  const skull = addWithOutline(headPivot, new THREE.SphereGeometry(0.17, 14, 12), matIndigo);
  skull.scale.set(0.9, 0.92, 1.2);
  const snout = addWithOutline(headPivot, new THREE.ConeGeometry(0.08, 0.24, 10), matIndigo);
  snout.position.set(0, -0.03, 0.22);
  snout.rotation.x = Math.PI * 0.46;

  // Flowing twin cloud head streamers
  [-1, 1].forEach((side) => {
    const ear = addWithOutline(headPivot, new THREE.ConeGeometry(0.065, 0.28, 8), matIndigo);
    ear.position.set(side * 0.16, 0.14, -0.04);
    ear.rotation.z = side * -0.95;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.2, 6), matGold);
    inner.position.set(side * 0.16, 0.13, -0.01);
    inner.rotation.z = side * -0.95;
    headPivot.add(inner);

    const maneStream = addWithOutline(headPivot, new THREE.ConeGeometry(0.11, 0.68, 8), side > 0 ? matCloud : matCloudBlue);
    maneStream.position.set(side * 0.08, 0.26, -0.32);
    maneStream.rotation.x = -1.35;
    maneStream.rotation.z = side * -0.2;
  });

  const eyeMat = attachAnimeEyes(headPivot, 'fenglope', isAlpha, 0.18, 0.09, 0.04, 0.15, 0.08);

  return {
    tailPivot,
    legs,
    eyeMat,
    rigKind: 'fenglope',
    currentExpr: 'idle',
  };
}

function buildTanzeeFamily(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  speciesId: PalSpeciesId,
  isAlpha: boolean
): Partial<PalVisualRig> {
  const spec = PAL_SPECIES[speciesId];
  const matFur = makeToon(spec.primaryColor);
  const matBelly = makeToon(spec.secondaryColor);
  const matCrest = makeToon(spec.accentColor, speciesId === 'tanzee_ignis' ? '#f97316' : undefined, speciesId === 'tanzee_ignis' ? 0.3 : 0.05);
  const matEarIn = makeToon('#facc15');
  const matWood = makeToon('#92400e');
  const matGun = makeToon('#1e293b', '#475569', 0.15);

  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.32, 14, 12), matFur);
  torso.position.set(0, 0.56, 0);
  torso.scale.set(0.95, 1.05, 0.88);

  const belly = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.24, 12, 10), matBelly);
  belly.position.set(0, 0.54, 0.16);
  belly.scale.set(0.85, 0.96, 0.65);

  // Arms + AK-47 Rifle held across chest (from Image 3!)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 0.68, 0.08);
  addWithOutline(leftArm, new THREE.CapsuleGeometry(0.075, 0.28, 5, 8), matFur).position.y = -0.14;
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 0.68, 0.08);
  addWithOutline(rightArm, new THREE.CapsuleGeometry(0.075, 0.28, 5, 8), matFur).position.y = -0.14;

  // AK-47 Assault Rifle attached to rightArm
  const rifle = new THREE.Group();
  rifle.position.set(-0.22, -0.22, 0.26);
  rifle.rotation.y = 0.22;
  const receiver = addWithOutline(rifle, new THREE.BoxGeometry(0.09, 0.12, 0.52), matGun);
  receiver.position.set(0, 0, 0);
  const stock = addWithOutline(rifle, new THREE.BoxGeometry(0.07, 0.11, 0.28), matWood);
  stock.position.set(0, -0.02, -0.36);
  stock.rotation.x = 0.12;
  const handguard = addWithOutline(rifle, new THREE.BoxGeometry(0.08, 0.09, 0.22), matWood);
  handguard.position.set(0, 0, 0.34);
  const barrel = addWithOutline(rifle, new THREE.CylinderGeometry(0.022, 0.024, 0.38, 8), matGun);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, 0.58);
  const drum = addWithOutline(rifle, new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12), matGun);
  drum.rotation.z = Math.PI / 2;
  drum.position.set(0, -0.12, 0.12);
  rightArm.add(rifle);
  bodyPivot.add(rightArm);

  const legs = [-0.15, 0.15].map((lx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.28, 0);
    const limb = addWithOutline(leg, new THREE.CapsuleGeometry(0.07, 0.18, 5, 8), matFur);
    limb.position.y = -0.1;
    const foot = addWithOutline(leg, new THREE.BoxGeometry(0.13, 0.06, 0.2), matBelly);
    foot.position.set(0, -0.23, 0.06);
    bodyPivot.add(leg);
    return leg;
  });

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.42, -0.28);
  const tailStem = addWithOutline(tailPivot, new THREE.CylinderGeometry(0.035, 0.045, 0.42, 8), matFur);
  tailStem.position.set(0, 0.18, -0.14);
  tailStem.rotation.x = -0.65;
  const tailLeaf = addWithOutline(tailPivot, new THREE.ConeGeometry(0.08, 0.2, 6), matCrest);
  tailLeaf.position.set(0, 0.38, -0.28);
  bodyPivot.add(tailPivot);

  // Cute big monkey head with teal leaf crest & yellow inner ears
  headPivot.position.set(0, 1.02, 0.04);
  const skull = addWithOutline(headPivot, new THREE.SphereGeometry(0.29, 14, 12), matFur);
  skull.scale.set(1.08, 0.96, 0.96);

  const muzzle = addWithOutline(headPivot, new THREE.SphereGeometry(0.19, 12, 10), matBelly);
  muzzle.position.set(0, -0.08, 0.16);
  muzzle.scale.set(1.12, 0.72, 0.75);

  [-1, 1].forEach((side) => {
    const ear = addWithOutline(headPivot, new THREE.SphereGeometry(0.14, 10, 8), matFur);
    ear.position.set(side * 0.34, 0.04, 0);
    ear.scale.set(0.85, 1.0, 0.42);
    const earIn = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), matEarIn);
    earIn.position.set(side * 0.34, 0.04, 0.03);
    earIn.scale.set(0.8, 0.95, 0.35);
    headPivot.add(earIn);
  });

  // Leaf/flame crown crest
  [-0.45, 0, 0.45].forEach((ang, idx) => {
    const leaf = addWithOutline(headPivot, new THREE.ConeGeometry(0.085, idx === 1 ? 0.28 : 0.22, 6), matCrest);
    leaf.position.set(Math.sin(ang) * 0.12, 0.32, 0.04);
    leaf.rotation.z = -ang;
  });

  const eyeMat = attachAnimeEyes(headPivot, speciesId, isAlpha, 0.26, 0.115, 0.04, 0.24, 0.115);

  return {
    leftArm,
    rightArm,
    tailPivot,
    legs,
    eyeMat,
    rigKind: 'monkey_rifle',
    currentExpr: 'idle',
  };
}

function buildSlime(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  speciesId: PalSpeciesId,
  isAlpha: boolean
): Partial<PalVisualRig> {
  const spec = PAL_SPECIES[speciesId];
  const isGumoss = speciesId === 'gumoss';
  const matBody = new THREE.MeshStandardMaterial({
    color: spec.primaryColor,
    emissive: spec.accentColor,
    emissiveIntensity: speciesId === 'illuminant_slime' || speciesId === 'rainbow_slime' ? 0.35 : 0.08,
    roughness: 0.2,
    metalness: 0.05,
    transparent: !isGumoss,
    opacity: isGumoss ? 1 : 0.86,
  });
  const matCore = makeToon(spec.secondaryColor, spec.accentColor, 0.25);

  const dome = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.52, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), matBody);
  dome.position.set(0, 0.08, 0);
  dome.scale.set(1.08, 0.95, 1.08);

  const base = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.54, 0.56, 0.14, 14), matBody);
  base.position.set(0, 0.08, 0);

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), matCore);
  core.position.set(0, 0.28, 0);
  bodyPivot.add(core);

  headPivot.position.set(0, 0.34, 0.38);
  const eyeMat = attachAnimeEyes(headPivot, speciesId, isAlpha, 0.2, 0.12, 0.02, 0.14, 0.095);

  if (isGumoss) {
    // Leaf cap & happy pink tongue
    const cap = addWithOutline(headPivot, new THREE.ConeGeometry(0.32, 0.28, 10), makeToon('#78350f'));
    cap.position.set(0, 0.34, -0.34);
    const leaf = addWithOutline(headPivot, new THREE.ConeGeometry(0.12, 0.32, 6), makeToon('#22c55e'));
    leaf.position.set(0.08, 0.52, -0.34);
    leaf.rotation.z = -0.45;
    const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), makeToon('#fb7185'));
    tongue.position.set(0, -0.1, 0.18);
    tongue.scale.set(1.1, 0.65, 1.2);
    headPivot.add(tongue);
  }

  return {
    legs: [],
    eyeMat,
    rigKind: 'slime',
    currentExpr: 'idle',
  };
}

function buildEyeEntity(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  speciesId: PalSpeciesId,
  isAlpha: boolean
): Partial<PalVisualRig> {
  const matSclera = makeToon('#f8fafc', '#ffffff', 0.12);
  const matTendril = makeToon('#b91c1c', '#ef4444', 0.28);

  headPivot.position.set(0, 1.05, 0);
  addWithOutline(headPivot, new THREE.SphereGeometry(0.42, 16, 14), matSclera);

  // Giant central iris eye facing forward
  const tex = getAnimeEyeTexture(speciesId, isAlpha);
  const eyeMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.15 });
  const iris = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), eyeMat);
  iris.position.set(0, 0, 0.43);
  headPivot.add(iris);

  // Trailing crimson optic tendrils
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.05, -0.35);
  [-0.18, 0, 0.18].forEach((tx, idx) => {
    const tendril = addWithOutline(tailPivot, new THREE.ConeGeometry(0.065, 0.58, 6), matTendril);
    tendril.position.set(tx, (idx - 1) * 0.1, -0.26);
    tendril.rotation.x = -Math.PI / 2;
  });
  bodyPivot.add(tailPivot);

  return {
    tailPivot,
    legs: [],
    eyeMat,
    rigKind: 'eye',
    currentExpr: 'idle',
  };
}

function buildEnchantedSword(bodyPivot: THREE.Group, headPivot: THREE.Group): Partial<PalVisualRig> {
  const matBlade = makeToon('#38bdf8', '#60a5fa', 0.45);
  const matGold = makeToon('#eab308', '#facc15', 0.35);
  const matGem = makeToon('#c084fc', '#a855f7', 0.65);

  headPivot.position.set(0, 1.15, 0);
  // Blade
  const blade = addWithOutline(headPivot, new THREE.BoxGeometry(0.18, 1.25, 0.05), matBlade);
  blade.position.y = 0.2;
  const tip = addWithOutline(headPivot, new THREE.ConeGeometry(0.13, 0.35, 4), matBlade);
  tip.position.y = 0.98;
  tip.rotation.y = Math.PI / 4;
  // Crossguard
  const guard = addWithOutline(headPivot, new THREE.BoxGeometry(0.68, 0.12, 0.12), matGold);
  guard.position.y = -0.42;
  const gem = addWithOutline(headPivot, new THREE.OctahedronGeometry(0.11, 0), matGem);
  gem.position.set(0, -0.42, 0.06);
  // Hilt & pommel
  const hilt = addWithOutline(headPivot, new THREE.CylinderGeometry(0.045, 0.045, 0.32, 8), matGold);
  hilt.position.y = -0.62;
  const pommel = addWithOutline(headPivot, new THREE.SphereGeometry(0.08, 8, 6), matGem);
  pommel.position.y = -0.8;

  return {
    legs: [],
    rigKind: 'sword',
    currentExpr: 'idle',
  };
}

function buildPenguinFamily(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  speciesId: PalSpeciesId,
  isAlpha: boolean
): Partial<PalVisualRig> {
  const spec = PAL_SPECIES[speciesId];
  const isKing = speciesId === 'penking' || speciesId === 'penking_lux';
  const matMain = makeToon(spec.primaryColor);
  const matBelly = makeToon(spec.secondaryColor);
  const matAccent = makeToon(spec.accentColor, '#facc15', 0.18);
  const matBeak = makeToon('#f59e0b');

  const body = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.4, 14, 12), matMain);
  body.position.set(0, 0.56, 0);
  body.scale.set(0.95, 1.18, 0.9);

  const belly = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.34, 12, 10), matBelly);
  belly.position.set(0, 0.52, 0.14);
  belly.scale.set(0.86, 1.08, 0.72);

  const leftArm = addWithOutline(bodyPivot, new THREE.BoxGeometry(0.1, 0.42, 0.18), matMain);
  leftArm.position.set(-0.42, 0.62, 0.04);
  leftArm.rotation.z = 0.35;
  const rightArm = addWithOutline(bodyPivot, new THREE.BoxGeometry(0.1, 0.42, 0.18), matMain);
  rightArm.position.set(0.42, 0.62, 0.04);
  rightArm.rotation.z = -0.35;

  const legs = [-0.16, 0.16].map((lx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.14, 0.05);
    const foot = addWithOutline(leg, new THREE.BoxGeometry(0.16, 0.06, 0.24), matBeak);
    foot.position.set(0, -0.08, 0.06);
    bodyPivot.add(leg);
    return leg;
  });

  headPivot.position.set(0, 1.04, 0.04);
  const head = addWithOutline(headPivot, new THREE.SphereGeometry(0.28, 14, 12), matMain);
  const beak = addWithOutline(headPivot, new THREE.ConeGeometry(0.08, 0.22, 8), matBeak);
  beak.position.set(0, -0.02, 0.28);
  beak.rotation.x = Math.PI * 0.52;

  if (isKing) {
    // Fluffy white beard & royal captain hat
    const beard = addWithOutline(headPivot, new THREE.SphereGeometry(0.22, 10, 8), matBelly);
    beard.position.set(0, -0.16, 0.16);
    beard.scale.set(1.2, 0.75, 0.75);
    const hat = addWithOutline(headPivot, new THREE.CylinderGeometry(0.28, 0.34, 0.22, 6), matAccent);
    hat.position.set(0, 0.3, 0);
  } else {
    const crest = addWithOutline(headPivot, new THREE.ConeGeometry(0.07, 0.18, 6), matAccent);
    crest.position.set(0, 0.3, 0.02);
  }

  const eyeMat = attachAnimeEyes(headPivot, speciesId, isAlpha, 0.25, 0.11, 0.05, 0.23, 0.095);

  if (!isKing) {
    // White face mask & red chest tuft like Pengullet in Image 8
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), matBelly);
    mask.position.set(0, 0.03, 0.09);
    mask.scale.set(1.06, 0.85, 0.65);
    headPivot.add(mask);
    const tuft = addWithOutline(bodyPivot, new THREE.ConeGeometry(0.08, 0.18, 6), makeToon('#ef4444'));
    tuft.position.set(0, 0.64, 0.36);
  }

  return {
    leftArm,
    rightArm,
    legs,
    eyeMat,
    rigKind: 'penguin',
    currentExpr: 'idle',
  };
}

function buildHedgehogFamily(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  speciesId: PalSpeciesId,
  isAlpha: boolean
): Partial<PalVisualRig> {
  const spec = PAL_SPECIES[speciesId];
  const matBody = makeToon(spec.primaryColor);
  const matDark = makeToon(spec.secondaryColor);
  const matSpike = makeToon(spec.accentColor, spec.accentColor, 0.45);

  const body = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.42, 14, 12), matBody);
  body.position.set(0, 0.46, 0);
  body.scale.set(1.0, 0.92, 1.15);

  // Radiating electric/crystal spikes on back
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI - Math.PI * 0.5;
    const row = i % 2 === 0 ? -0.05 : -0.25;
    const spike = addWithOutline(bodyPivot, new THREE.ConeGeometry(0.09, 0.34, 6), matSpike);
    spike.position.set(Math.sin(ang) * 0.36, 0.68 + Math.cos(ang) * 0.16, row);
    spike.rotation.z = -ang * 0.85;
    spike.rotation.x = -0.35;
  }

  const legs = [-0.18, 0.18].map((lx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.16, 0.05);
    addWithOutline(leg, new THREE.SphereGeometry(0.08, 8, 6), matDark).position.y = -0.06;
    bodyPivot.add(leg);
    return leg;
  });

  headPivot.position.set(0, 0.52, 0.34);
  const face = addWithOutline(headPivot, new THREE.SphereGeometry(0.24, 12, 10), matBody);
  face.scale.set(1.05, 0.92, 0.9);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), matDark);
  nose.position.set(0, -0.02, 0.24);
  headPivot.add(nose);

  const eyeMat = attachAnimeEyes(headPivot, speciesId, isAlpha, 0.22, 0.1, 0.04, 0.2, 0.095);

  return {
    legs,
    eyeMat,
    rigKind: 'hedgehog',
    currentExpr: 'idle',
  };
}

function buildArchetypePal(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  speciesId: PalSpeciesId,
  isAlpha: boolean
): Partial<PalVisualRig> {
  const spec = PAL_SPECIES[speciesId];
  const matMain = makeToon(spec.primaryColor);
  const matSec = makeToon(spec.secondaryColor);
  const matAcc = makeToon(spec.accentColor, spec.element === 'Fire' || spec.element === 'Electric' ? spec.accentColor : undefined, 0.2);

  if (spec.bodyArchetype === 'bird') {
    const body = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.36, 14, 12), matMain);
    body.position.set(0, 0.52, 0);
    body.scale.set(0.95, 1.05, 1.12);

    const leftWing = addWithOutline(bodyPivot, new THREE.BoxGeometry(0.42, 0.08, 0.24), matSec);
    leftWing.position.set(-0.46, 0.58, 0);
    const rightWing = addWithOutline(bodyPivot, new THREE.BoxGeometry(0.42, 0.08, 0.24), matSec);
    rightWing.position.set(0.46, 0.58, 0);

    const legs = [-0.14, 0.14].map((lx) => {
      const leg = new THREE.Group();
      leg.position.set(lx, 0.22, 0);
      addWithOutline(leg, new THREE.CylinderGeometry(0.04, 0.04, 0.22, 6), matAcc).position.y = -0.1;
      bodyPivot.add(leg);
      return leg;
    });

    headPivot.position.set(0, 0.88, 0.18);
    addWithOutline(headPivot, new THREE.SphereGeometry(0.24, 12, 10), matMain);
    const beak = addWithOutline(headPivot, new THREE.ConeGeometry(0.08, 0.2, 8), matAcc);
    beak.position.set(0, -0.03, 0.26);
    beak.rotation.x = Math.PI * 0.5;
    if (speciesId === 'chikipi') {
      const comb = addWithOutline(headPivot, new THREE.SphereGeometry(0.09, 8, 6), matAcc);
      comb.position.set(0, 0.26, 0.04);
    }
    const eyeMat = attachAnimeEyes(headPivot, speciesId, isAlpha, 0.22, 0.1, 0.05, 0.2, 0.092);
    return { leftWing, rightWing, legs, eyeMat, currentExpr: 'idle' };
  }

  if (spec.bodyArchetype === 'biped' || spec.bodyArchetype === 'sprite') {
    const body = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.34, 14, 12), matMain);
    body.position.set(0, 0.56, 0);
    body.scale.set(0.95, 1.1, 0.9);
    const belly = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.24, 10, 8), matSec);
    belly.position.set(0, 0.54, 0.16);

    const leftArm = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.07, 0.22, 5, 8), matMain);
    leftArm.position.set(-0.36, 0.64, 0.06);
    leftArm.rotation.z = 0.45;
    const rightArm = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.07, 0.22, 5, 8), matMain);
    rightArm.position.set(0.36, 0.64, 0.06);
    rightArm.rotation.z = -0.45;

    const legs = [-0.15, 0.15].map((lx) => {
      const leg = new THREE.Group();
      leg.position.set(lx, 0.26, 0);
      addWithOutline(leg, new THREE.CapsuleGeometry(0.07, 0.16, 5, 8), matMain).position.y = -0.1;
      bodyPivot.add(leg);
      return leg;
    });

    headPivot.position.set(0, 1.0, 0.04);
    addWithOutline(headPivot, new THREE.SphereGeometry(0.27, 14, 12), matMain);
    [-1, 1].forEach((side) => {
      const ear = addWithOutline(headPivot, new THREE.ConeGeometry(0.08, 0.26, 8), matAcc);
      ear.position.set(side * 0.2, 0.28, 0);
      ear.rotation.z = side * -0.3;
    });
    const eyeMat = attachAnimeEyes(headPivot, speciesId, isAlpha, 0.25, 0.1, 0.04, 0.23, 0.1);
    return { leftArm, rightArm, legs, eyeMat, currentExpr: 'idle' };
  }

  // Quadruped default with species-specific horns/tusks/snout/ears
  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.36, 14, 12), matMain);
  torso.position.set(0, 0.56, 0);
  torso.scale.set(0.92, 0.88, 1.32);

  const legPos: [number, number][] = [
    [-0.19, 0.26],
    [0.19, 0.26],
    [-0.2, -0.26],
    [0.2, -0.26],
  ];
  const legs = legPos.map(([lx, lz]) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.38, lz);
    addWithOutline(leg, new THREE.CapsuleGeometry(0.07, 0.22, 5, 8), matSec).position.y = -0.16;
    bodyPivot.add(leg);
    return leg;
  });

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.62, -0.44);
  addWithOutline(tailPivot, new THREE.ConeGeometry(0.11, 0.34, 8), matAcc).rotation.x = -1.1;
  bodyPivot.add(tailPivot);

  headPivot.position.set(0, 0.86, 0.38);
  addWithOutline(headPivot, new THREE.SphereGeometry(0.25, 14, 12), matMain);
  [-1, 1].forEach((side) => {
    const ear = addWithOutline(headPivot, new THREE.ConeGeometry(0.08, 0.24, 8), matSec);
    ear.position.set(side * 0.18, 0.24, 0);
    ear.rotation.z = side * -0.35;
    if (speciesId === 'rushoar') {
      const tusk = addWithOutline(headPivot, new THREE.ConeGeometry(0.04, 0.22, 6), matAcc);
      tusk.position.set(side * 0.12, -0.06, 0.24);
      tusk.rotation.x = 0.85;
    }
  });
  if (speciesId === 'teafant') {
    const trunk = addWithOutline(headPivot, new THREE.CylinderGeometry(0.05, 0.07, 0.28, 8), matMain);
    trunk.position.set(0, -0.02, 0.28);
    trunk.rotation.x = 0.9;
  }

  const eyeMat = attachAnimeEyes(headPivot, speciesId, isAlpha, 0.24, 0.1, 0.04, 0.21, 0.092);
  return { tailPivot, legs, eyeMat, currentExpr: 'idle' };
}

function buildSibelyxFamily(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  speciesId: PalSpeciesId,
  isAlpha: boolean
): Partial<PalVisualRig> {
  const isPrimo = speciesId === 'sibelyx_primo';
  const matPorcelain = makeToon('#f8fafc', '#ffffff', 0.12);
  const matTrim = makeToon(isPrimo ? '#ca8a04' : '#0284c7', isPrimo ? '#eab308' : '#38bdf8', 0.25);
  const matTrimBright = makeToon(isPrimo ? '#eab308' : '#38bdf8', isPrimo ? '#facc15' : '#7dd3fc', 0.35);

  // Hourglass lower gown tapering to a curled tip (from Images 1, 3, 4, 6)
  const lowerBody = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.36, 16, 14), matPorcelain);
  lowerBody.position.set(0, 0.68, 0);
  lowerBody.scale.set(0.95, 1.32, 0.95);

  // Gold/blue swirling belt rings around waist & skirt
  const waistRing = addWithOutline(bodyPivot, new THREE.TorusGeometry(0.22, 0.035, 8, 18), matTrim);
  waistRing.rotation.x = Math.PI / 2;
  waistRing.position.set(0, 0.98, 0);

  const skirtRing = addWithOutline(bodyPivot, new THREE.TorusGeometry(0.35, 0.028, 8, 20), matTrimBright);
  skirtRing.rotation.x = Math.PI / 2 + 0.22;
  skirtRing.position.set(0, 0.66, 0);

  // Curled tail tip at bottom
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.24, -0.04);
  const tipBulb = addWithOutline(tailPivot, new THREE.SphereGeometry(0.14, 10, 8), matPorcelain);
  tipBulb.position.set(0, -0.05, -0.1);
  const tipPoint = addWithOutline(tailPivot, new THREE.ConeGeometry(0.08, 0.22, 8), matPorcelain);
  tipPoint.position.set(0, -0.12, -0.2);
  tipPoint.rotation.x = -1.2;
  bodyPivot.add(tailPivot);

  // Fluffy porcelain neck collar
  const collar = addWithOutline(bodyPivot, new THREE.TorusGeometry(0.22, 0.09, 10, 18), matPorcelain);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.18, 0);

  // Wide flowing wing-sleeves with gold/blue stripes & scalloped edge dots
  const buildWingSleeve = (side: -1 | 1) => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.24, 1.08, 0);
    const sleeve = addWithOutline(wing, new THREE.BoxGeometry(0.76, 0.54, 0.06), matPorcelain);
    sleeve.position.set(side * 0.38, -0.1, 0);
    sleeve.rotation.z = side * -0.18;

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.07), matTrim);
    stripe.position.set(side * 0.34, -0.08, 0);
    stripe.rotation.z = side * -0.18;
    wing.add(stripe);

    [-0.2, 0, 0.2].forEach((dy) => {
      const dot = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.016, 6, 12), matTrimBright);
      dot.position.set(side * 0.72, dy - 0.12, 0.036);
      wing.add(dot);
    });
    bodyPivot.add(wing);
    return wing;
  };
  const leftWing = buildWingSleeve(-1);
  const rightWing = buildWingSleeve(1);

  // Head + wide-brimmed hat + twin tall ribbon-ear loops + cyan eyes
  headPivot.position.set(0, 1.38, 0);
  const head = addWithOutline(headPivot, new THREE.SphereGeometry(0.2, 14, 12), matPorcelain);
  head.scale.set(1.05, 0.92, 0.98);

  // Wide-brimmed floating hat
  const hatBrim = addWithOutline(headPivot, new THREE.CylinderGeometry(0.78, 0.82, 0.055, 22), matPorcelain);
  hatBrim.position.set(0, 0.22, 0);
  hatBrim.scale.set(1.18, 1.0, 0.96);

  const hatRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.025, 8, 24), matTrim);
  hatRing1.rotation.x = Math.PI / 2;
  hatRing1.position.set(0, 0.25, 0);
  headPivot.add(hatRing1);

  const hatRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.022, 8, 22), matTrimBright);
  hatRing2.rotation.x = Math.PI / 2;
  hatRing2.position.set(0, 0.255, 0);
  headPivot.add(hatRing2);

  const hatCrown = addWithOutline(headPivot, new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), matPorcelain);
  hatCrown.position.set(0, 0.23, 0);

  // Twin tall arched ribbon-ears atop the hat
  [-1, 1].forEach((side) => {
    const ear = addWithOutline(headPivot, new THREE.ConeGeometry(0.11, 0.44, 6), matPorcelain);
    ear.position.set(side * 0.22, 0.48, 0);
    ear.rotation.z = side * -0.45;
    const earTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), matTrimBright);
    earTip.position.set(side * 0.31, 0.62, 0);
    earTip.rotation.z = side * -0.45;
    headPivot.add(earTip);
  });

  const eyeMat = attachAnimeEyes(headPivot, speciesId, isAlpha, 0.2, 0.085, 0.02, 0.18, 0.085);

  return {
    leftWing,
    rightWing,
    tailPivot,
    legs: [],
    eyeMat,
    rigKind: 'sibelyx',
    currentExpr: 'idle',
  };
}

function buildAnubis(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matBlack = makeToon('#231f20');
  const matTan = makeToon('#e0b084', '#f59e0b', 0.06);
  const matGold = makeToon('#eab308', '#fde047', 0.38);
  const matTeal = makeToon('#38bdf8', '#22d3ee', 0.48);

  const torso = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.23, 0.28, 0.68, 12), matBlack);
  torso.position.set(0, 0.78, 0);

  // Golden waist belt & faulds
  const belt = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.28, 0.34, 0.16, 12), matGold);
  belt.position.set(0, 0.5, 0);
  const beltFront = addWithOutline(bodyPivot, new THREE.BoxGeometry(0.16, 0.22, 0.1), matGold);
  beltFront.position.set(0, 0.44, 0.26);

  // Wide Golden-Teal Egyptian Collar
  const collar = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.26, 0.48, 0.22, 12), matGold);
  collar.position.set(0, 1.08, 0.02);
  const collarTrim = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.46, 0.5, 0.06, 12), matTeal);
  collarTrim.position.set(0, 0.98, 0.02);
  const chestGem = addWithOutline(bodyPivot, new THREE.OctahedronGeometry(0.085, 0), matTeal);
  chestGem.position.set(0, 1.06, 0.36);

  // Flowing dark ear-cape / mantle behind shoulders
  const cape = addWithOutline(bodyPivot, new THREE.BoxGeometry(0.56, 0.62, 0.06), matBlack);
  cape.position.set(0, 1.02, -0.26);
  cape.rotation.x = 0.24;

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 1.04, 0);
  addWithOutline(leftArm, new THREE.CapsuleGeometry(0.07, 0.3, 5, 8), matBlack).position.y = -0.17;
  addWithOutline(leftArm, new THREE.CylinderGeometry(0.09, 0.085, 0.14, 8), matGold).position.y = -0.32;
  addWithOutline(leftArm, new THREE.SphereGeometry(0.075, 8, 6), matTan).position.set(0, -0.41, 0.02);
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 1.04, 0);
  addWithOutline(rightArm, new THREE.CapsuleGeometry(0.07, 0.3, 5, 8), matBlack).position.y = -0.17;
  addWithOutline(rightArm, new THREE.CylinderGeometry(0.09, 0.085, 0.14, 8), matGold).position.y = -0.32;
  addWithOutline(rightArm, new THREE.SphereGeometry(0.075, 8, 6), matTan).position.set(0, -0.41, 0.02);
  bodyPivot.add(rightArm);

  const legs = [-0.14, 0.14].map((lx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.46, 0);
    addWithOutline(leg, new THREE.CapsuleGeometry(0.075, 0.28, 5, 8), matBlack).position.y = -0.18;
    addWithOutline(leg, new THREE.CylinderGeometry(0.082, 0.085, 0.09, 8), matGold).position.y = -0.32;
    addWithOutline(leg, new THREE.SphereGeometry(0.08, 8, 6), matTan).position.set(0, -0.38, 0.05);
    bodyPivot.add(leg);
    return leg;
  });

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.54, -0.24);
  const tail = addWithOutline(tailPivot, new THREE.ConeGeometry(0.11, 0.56, 8), matBlack);
  tail.position.set(0, 0.12, -0.22);
  tail.rotation.x = -1.2;
  bodyPivot.add(tailPivot);

  headPivot.position.set(0, 1.34, 0.04);
  addWithOutline(headPivot, new THREE.SphereGeometry(0.24, 14, 12), matBlack);
  // Tan face mask & jackal muzzle with cyan nose tip
  const faceMask = addWithOutline(headPivot, new THREE.SphereGeometry(0.19, 12, 10), matTan);
  faceMask.position.set(0, -0.04, 0.09);
  faceMask.scale.set(0.95, 0.8, 0.85);
  const snout = addWithOutline(headPivot, new THREE.ConeGeometry(0.105, 0.28, 10), matTan);
  snout.position.set(0, -0.05, 0.25);
  snout.rotation.x = Math.PI * 0.48;
  const noseTip = addWithOutline(headPivot, new THREE.SphereGeometry(0.036, 8, 6), matTeal);
  noseTip.position.set(0, -0.045, 0.38);

  // Golden forehead orb
  const foreheadGem = addWithOutline(headPivot, new THREE.SphereGeometry(0.052, 10, 8), matGold);
  foreheadGem.position.set(0, 0.13, 0.22);

  [-1, 1].forEach((side) => {
    const ear = addWithOutline(headPivot, new THREE.ConeGeometry(0.1, 0.54, 8), matBlack);
    ear.position.set(side * 0.14, 0.39, -0.02);
    ear.rotation.z = side * -0.14;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.38, 6), matTeal);
    inner.position.set(side * 0.14, 0.38, 0.03);
    inner.rotation.z = side * -0.14;
    headPivot.add(inner);
  });

  const eyeMat = attachAnimeEyes(headPivot, 'anubis', isAlpha, 0.23, 0.095, 0.03, 0.21, 0.088);
  return { leftArm, rightArm, tailPivot, legs, eyeMat, currentExpr: 'idle' };
}

function buildGrizzbolt(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matYellow = makeToon('#facc15', '#eab308', 0.2);
  const matWhite = makeToon('#f8fafc');
  const matBlack = makeToon('#111827', '#0f172a', 0.12);
  const matPink = makeToon('#fb7185', '#f43f5e', 0.15);
  const matClaw = makeToon('#f1f5f9', '#cbd5e1', 0.08);
  const matSpark = makeToon('#38bdf8', '#fde047', 0.65);
  const matRoar = makeToon('#991b1b', '#ef4444', 0.25);

  // Chunky yellow furry bear torso (Image 2 silhouette)
  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.66, 18, 16), matYellow);
  torso.position.set(0, 0.78, 0);
  torso.scale.set(1.12, 1.18, 0.98);

  // White oval belly
  const belly = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.49, 14, 12), matWhite);
  belly.position.set(0, 0.7, 0.3);
  belly.scale.set(0.96, 1.12, 0.66);

  // Signature jagged black lightning bolt across the belly (3-piece zigzag)
  const boltTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.09), matBlack);
  boltTop.position.set(-0.08, 0.92, 0.6);
  boltTop.rotation.z = -0.45;
  const boltMid = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.09), matBlack);
  boltMid.position.set(0.02, 0.68, 0.63);
  boltMid.rotation.z = 0.52;
  const boltBot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.09), matBlack);
  boltBot.position.set(0.08, 0.44, 0.59);
  boltBot.rotation.z = -0.42;
  bodyPivot.add(boltTop, boltMid, boltBot);

  // Shoulder black lightning stripes
  [-1, 1].forEach((side) => {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.12), matBlack);
    stripe.position.set(side * 0.46, 1.24, 0.26);
    stripe.rotation.z = side * -0.42;
    bodyPivot.add(stripe);
  });

  // Muscular yellow upper arms + black forearms + 4 large sharp white claws each!
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.7, 1.02, 0.06);
    const upper = addWithOutline(arm, new THREE.CapsuleGeometry(0.17, 0.3, 6, 10), matYellow);
    upper.position.set(side * 0.06, -0.18, 0.04);
    upper.rotation.z = side * -0.35;
    const forearm = addWithOutline(arm, new THREE.CapsuleGeometry(0.18, 0.32, 6, 10), matBlack);
    forearm.position.set(side * 0.16, -0.48, 0.1);
    forearm.rotation.z = side * -0.22;
    for (let c = 0; c < 4; c++) {
      const claw = addWithOutline(arm, new THREE.ConeGeometry(0.045, 0.24, 6), matClaw);
      claw.position.set(side * 0.18 + (c - 1.5) * 0.065, -0.74, 0.14 + (c % 2) * 0.03);
      claw.rotation.x = Math.PI + 0.18;
    }
    bodyPivot.add(arm);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Sturdy yellow legs with 3 white claws each
  const legs = [-0.3, 0.3].map((lx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.34, 0);
    addWithOutline(leg, new THREE.CapsuleGeometry(0.17, 0.24, 6, 10), matYellow).position.y = -0.15;
    for (let tc = -1; tc <= 1; tc++) {
      const toeClaw = addWithOutline(leg, new THREE.ConeGeometry(0.036, 0.14, 5), matClaw);
      toeClaw.position.set(tc * 0.07, -0.3, 0.18);
      toeClaw.rotation.x = Math.PI * 0.5;
    }
    bodyPivot.add(leg);
    return leg;
  });

  // Expressive Head with cheek tufts, pointed black ears (pink inside), nose, brows, and 3 swappable mouths!
  headPivot.position.set(0, 1.48, 0.08);
  const skull = addWithOutline(headPivot, new THREE.SphereGeometry(0.42, 16, 14), matYellow);
  skull.scale.set(1.06, 0.96, 0.98);

  // Fluffy yellow cheek & crown fur tufts
  [-1, 1].forEach((side) => {
    const cheekTuft = addWithOutline(headPivot, new THREE.ConeGeometry(0.11, 0.24, 6), matYellow);
    cheekTuft.position.set(side * 0.42, -0.08, 0.08);
    cheekTuft.rotation.z = side * -1.25;
  });
  const crownTuft = addWithOutline(headPivot, new THREE.ConeGeometry(0.11, 0.26, 6), matYellow);
  crownTuft.position.set(0, 0.44, 0.02);

  // Pointed black ears with bright pink inner ear (matching Image 2!)
  [-1, 1].forEach((side) => {
    const ear = addWithOutline(headPivot, new THREE.ConeGeometry(0.12, 0.42, 8), matBlack);
    ear.position.set(side * 0.26, 0.44, -0.02);
    ear.rotation.z = side * -0.28;
    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 6), matPink);
    innerEar.position.set(side * 0.26, 0.42, 0.055);
    innerEar.rotation.z = side * -0.28;
    headPivot.add(innerEar);
  });

  // Small dark snout nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), matBlack);
  nose.scale.set(1.3, 0.8, 0.8);
  nose.position.set(0, 0.02, 0.41);
  headPivot.add(nose);

  // Expressive dark eyebrows (tilt dynamically for Grin vs Fierce Rage vs Surprised!)
  const leftBrow = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.042, 0.05), matBlack);
  leftBrow.position.set(-0.14, 0.17, 0.39);
  leftBrow.rotation.z = -0.18;
  const rightBrow = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.042, 0.05), matBlack);
  rightBrow.position.set(0.14, 0.17, 0.39);
  rightBrow.rotation.z = 0.18;
  headPivot.add(leftBrow, rightBrow);
  headPivot.userData.grizzBrows = [leftBrow, rightBrow];

  // Cheek electric sparks (visible when angry/charging!)
  const sparks: THREE.Object3D[] = [];
  [-1, 1].forEach((side) => {
    const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), matSpark);
    sp.position.set(side * 0.36, -0.02, 0.26);
    sp.visible = isAlpha;
    headPivot.add(sp);
    sparks.push(sp);
  });
  headPivot.userData.grizzSparks = sparks;

  // MOUTH 1 (idle): Signature wide cheeky white toothy grin (دانت نکالے - Image 2!)
  const grinMouth = new THREE.Group();
  const grinBar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.06), matWhite);
  grinBar.position.set(0, -0.1, 0.38);
  grinMouth.add(grinBar);
  for (let t = -2; t <= 2; t++) {
    const toothLine = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.07), matBlack);
    toothLine.position.set(t * 0.065, -0.1, 0.385);
    grinMouth.add(toothLine);
  }
  headPivot.add(grinMouth);

  // MOUTH 2 (happy): Extra-wide playful beaming grin with rosy laugh
  const happyMouth = new THREE.Group();
  const happyBar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.06), matWhite);
  happyBar.position.set(0, -0.09, 0.385);
  happyMouth.add(happyBar);
  for (let t = -2; t <= 2; t++) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.14, 0.07), matBlack);
    tl.position.set(t * 0.072, -0.09, 0.39);
    happyMouth.add(tl);
  }
  happyMouth.visible = false;
  headPivot.add(happyMouth);

  // MOUTH 3 (angry / charging / dizzy): Wide open roaring mouth with sharp upper & lower white fangs!
  const roarMouth = new THREE.Group();
  const roarCavity = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.08), matRoar);
  roarCavity.position.set(0, -0.12, 0.37);
  roarMouth.add(roarCavity);
  [-0.12, 0.12].forEach((fx) => {
    const upperFang = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 5), matWhite);
    upperFang.position.set(fx, -0.05, 0.41);
    upperFang.rotation.x = Math.PI;
    const lowerFang = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.08, 5), matWhite);
    lowerFang.position.set(fx * 0.8, -0.19, 0.41);
    roarMouth.add(upperFang, lowerFang);
  });
  roarMouth.visible = false;
  headPivot.add(roarMouth);

  const eyeMat = attachAnimeEyes(headPivot, 'grizzbolt', isAlpha, 0.39, 0.15, 0.08, 0.37, 0.11);
  return {
    leftArm,
    rightArm,
    legs,
    eyeMat,
    mouthStates: { idle: grinMouth, happy: happyMouth, dizzy: roarMouth },
    currentExpr: 'idle',
  };
}

function buildMossandaLux(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matGold = makeToon('#facc15', '#eab308', 0.18);
  const matCream = makeToon('#fef9c3');
  const matSlate = makeToon('#1e293b');
  const matVolt = makeToon('#38bdf8', '#0ea5e9', 0.55);

  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.6, 16, 14), matGold);
  torso.position.set(0, 0.78, 0);
  torso.scale.set(1.08, 1.08, 0.98);

  const belly = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.46, 14, 10), matCream);
  belly.position.set(0, 0.72, 0.28);
  belly.scale.set(0.92, 0.98, 0.65);

  // Dark bandolier & shoulder grenade launcher pods (Grenadier Panda)
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.075, 8, 16), matSlate);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.18, 0.02);
  bodyPivot.add(collar);

  [-0.52, 0.52].forEach((sx) => {
    const pod = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.14, 0.15, 0.34, 10), matSlate);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(sx, 1.24, 0.08);
    const podRim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 6, 12), matVolt);
    podRim.position.set(sx, 1.24, 0.25);
    bodyPivot.add(podRim);
  });

  const leftArm = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.15, 0.38, 5, 8), matSlate);
  leftArm.position.set(-0.68, 0.9, 0.08);
  leftArm.rotation.z = 0.45;
  const rightArm = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.15, 0.38, 5, 8), matSlate);
  rightArm.position.set(0.68, 0.9, 0.08);
  rightArm.rotation.z = -0.45;

  const legs = [-0.28, 0.28].map((lx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.34, 0);
    addWithOutline(leg, new THREE.CapsuleGeometry(0.16, 0.24, 5, 8), matSlate).position.y = -0.15;
    bodyPivot.add(leg);
    return leg;
  });

  headPivot.position.set(0, 1.44, 0.06);
  addWithOutline(headPivot, new THREE.SphereGeometry(0.4, 16, 12), matGold);
  const faceMask = addWithOutline(headPivot, new THREE.SphereGeometry(0.32, 12, 10), matCream);
  faceMask.position.set(0, -0.04, 0.16);
  faceMask.scale.set(0.95, 0.82, 0.65);

  // Round panda ears + jagged electric crown tufts
  [-1, 1].forEach((side) => {
    const ear = addWithOutline(headPivot, new THREE.SphereGeometry(0.14, 10, 8), matSlate);
    ear.position.set(side * 0.3, 0.33, -0.02);
    const sparkCheek = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), matVolt);
    sparkCheek.position.set(side * 0.27, -0.08, 0.27);
    headPivot.add(sparkCheek);

    const sideTuft = addWithOutline(headPivot, new THREE.ConeGeometry(0.08, 0.28, 6), matGold);
    sideTuft.position.set(side * 0.15, 0.43, 0.04);
    sideTuft.rotation.z = side * -0.38;
  });
  const mainTuft = addWithOutline(headPivot, new THREE.ConeGeometry(0.1, 0.36, 6), matGold);
  mainTuft.position.set(0, 0.48, 0.05);

  const eyeMat = attachAnimeEyes(headPivot, 'mossanda_lux', isAlpha, 0.38, 0.15, 0.04, 0.36, 0.11);
  return { leftArm, rightArm, legs, eyeMat, currentExpr: 'idle', rigKind: 'mossanda_lux' };
}

function buildMammorest(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matBrown = makeToon('#5c4d3c');
  const matMoss = makeToon('#22c55e', '#16a34a', 0.08);
  const matIvory = makeToon('#f8fafc');

  const body = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.74, 16, 14), matBrown);
  body.position.set(0, 0.92, 0);
  body.scale.set(1.05, 0.98, 1.28);

  // Giant grassy moss dome on back (Image 7)
  const mossDome = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.76, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), matMoss);
  mossDome.position.set(0, 1.02, -0.02);
  mossDome.scale.set(1.06, 0.96, 1.24);

  const legs = ([-0.42, 0.42] as const).flatMap((lx) =>
    ([-0.46, 0.46] as const).map((lz) => {
      const leg = new THREE.Group();
      leg.position.set(lx, 0.52, lz);
      addWithOutline(leg, new THREE.CylinderGeometry(0.18, 0.2, 0.52, 10), matBrown).position.y = -0.26;
      bodyPivot.add(leg);
      return leg;
    })
  );

  headPivot.position.set(0, 1.1, 0.82);
  addWithOutline(headPivot, new THREE.SphereGeometry(0.42, 14, 12), matBrown);
  const trunk = addWithOutline(headPivot, new THREE.CylinderGeometry(0.1, 0.14, 0.62, 10), matBrown);
  trunk.position.set(0, -0.24, 0.36);
  trunk.rotation.x = 0.5;
  [-1, 1].forEach((side) => {
    const tusk = addWithOutline(headPivot, new THREE.ConeGeometry(0.08, 0.54, 8), matIvory);
    tusk.position.set(side * 0.26, -0.14, 0.38);
    tusk.rotation.x = 1.1;
    tusk.rotation.z = side * -0.25;
  });

  const eyeMat = attachAnimeEyes(headPivot, 'mammorest', isAlpha, 0.38, 0.2, 0.08, 0.34, 0.11);
  return { legs, eyeMat, currentExpr: 'idle' };
}

function buildLapure(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matWhite = makeToon('#f8fafc', '#e0f2fe', 0.15);
  const matSky = makeToon('#38bdf8', '#0ea5e9', 0.35);
  const matGlow = makeToon('#2dd4bf', '#67e8f9', 0.65);

  const body = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.3, 14, 12), matWhite);
  body.position.set(0, 0.68, 0);
  body.scale.set(0.95, 1.15, 0.9);
  const chestOrb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), matGlow);
  chestOrb.position.set(0, 0.72, 0.27);
  bodyPivot.add(chestOrb);

  const leftArm = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.08, 0.24, 5, 8), matWhite);
  leftArm.position.set(-0.34, 0.78, 0.08);
  leftArm.rotation.z = 0.85;
  const rightArm = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.08, 0.24, 5, 8), matWhite);
  rightArm.position.set(0.34, 0.78, 0.08);
  rightArm.rotation.z = -0.85;

  headPivot.position.set(0, 1.12, 0);
  addWithOutline(headPivot, new THREE.SphereGeometry(0.28, 14, 12), matWhite);
  const foreOrb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), matGlow);
  foreOrb.position.set(0, 0.14, 0.24);
  headPivot.add(foreOrb);

  // Long sweeping blue-tipped ribbon ears (Image 4)
  [-1, 1].forEach((side) => {
    const ear = addWithOutline(headPivot, new THREE.CapsuleGeometry(0.09, 0.62, 6, 8), matSky);
    ear.position.set(side * 0.36, 0.14, -0.06);
    ear.rotation.z = side * 1.18;
  });

  const eyeMat = attachAnimeEyes(headPivot, 'lapure', isAlpha, 0.26, 0.11, 0.02, 0.24, 0.1);
  return { leftArm, rightArm, legs: [], eyeMat, rigKind: 'sibelyx', currentExpr: 'idle' };
}

function buildFuackFamily(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  speciesId: PalSpeciesId,
  isAlpha: boolean
): Partial<PalVisualRig> {
  const isIgnis = speciesId === 'fuack_ignis';
  const matCyan = makeToon(isIgnis ? '#ec4899' : '#2ea8e6', isIgnis ? '#f43f5e' : '#0ea5e9', 0.06);
  const matLightBlue = makeToon(isIgnis ? '#f472b6' : '#52bdf2');
  const matWhite = makeToon('#f8fafc');
  const matBill = makeToon('#f5b82e', '#fbbf24', 0.08);
  const matBillInner = makeToon('#d97706');
  const matTail = makeToon(isIgnis ? '#4c1d2e' : '#1b3540');

  // Chubby pear-shaped torso
  const body = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.32, 18, 16), matCyan);
  body.position.set(0, 0.44, 0);
  body.scale.set(0.92, 1.08, 0.88);

  // Large clean oval white belly
  const belly = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.24, 16, 14), matWhite);
  belly.position.set(0, 0.41, 0.14);
  belly.scale.set(0.86, 1.02, 0.68);

  // 6-puff snowy white cloud neck collar
  const collarCount = 6;
  for (let i = 0; i < collarCount; i++) {
    const ang = (i / collarCount) * Math.PI * 2 + Math.PI / 6;
    const puff = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.115, 12, 10), matWhite);
    puff.position.set(Math.sin(ang) * 0.23, 0.72, Math.cos(ang) * 0.21);
    puff.scale.set(1.05, 0.92, 0.95);
  }

  // Flipper arms (angled slightly outward, can tuck onto chest when crying/sad)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.27, 0.62, 0.04);
  const leftFlipper = addWithOutline(leftArmPivot, new THREE.CapsuleGeometry(0.068, 0.24, 6, 10), matCyan);
  leftFlipper.position.set(-0.08, -0.14, 0.02);
  leftFlipper.rotation.z = -0.42;
  bodyPivot.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.27, 0.62, 0.04);
  const rightFlipper = addWithOutline(rightArmPivot, new THREE.CapsuleGeometry(0.068, 0.24, 6, 10), matCyan);
  rightFlipper.position.set(0.08, -0.14, 0.02);
  rightFlipper.rotation.z = 0.42;
  bodyPivot.add(rightArmPivot);

  // Orange webbed 3-toe duck feet
  const legs = [-0.14, 0.14].map((lx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.13, 0.04);
    const pad = addWithOutline(leg, new THREE.SphereGeometry(0.095, 10, 8), matBill);
    pad.position.set(0, -0.07, 0.07);
    pad.scale.set(1.12, 0.34, 1.45);
    [-0.06, 0, 0.06].forEach((tx, tIdx) => {
      const toe = addWithOutline(leg, new THREE.ConeGeometry(0.032, 0.09, 6), matBill);
      toe.position.set(tx, -0.08, 0.19 - Math.abs(tIdx - 1) * 0.015);
      toe.rotation.x = Math.PI * 0.5;
    });
    bodyPivot.add(leg);
    return leg;
  });

  // Flat dark slate-teal platypus paddle tail extending backward
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.24, -0.22);
  const tailPaddle = addWithOutline(tailPivot, new THREE.SphereGeometry(0.24, 16, 12), matTail);
  tailPaddle.position.set(0, -0.02, -0.34);
  tailPaddle.scale.set(0.95, 0.24, 1.75);
  tailPivot.rotation.x = -0.14;
  bodyPivot.add(tailPivot);

  // Oversized round chibi head
  headPivot.position.set(0, 1.03, 0.03);
  const head = addWithOutline(headPivot, new THREE.SphereGeometry(0.34, 20, 18), matCyan);
  head.scale.set(1.04, 0.98, 1.0);

  // 3-spike top head crest (center tall spike + 2 angled side spikes)
  const centerCrest = addWithOutline(headPivot, new THREE.ConeGeometry(0.078, 0.24, 8), matLightBlue);
  centerCrest.position.set(0, 0.41, -0.01);
  centerCrest.rotation.x = -0.14;
  [-1, 1].forEach((side) => {
    const sideCrest = addWithOutline(headPivot, new THREE.ConeGeometry(0.056, 0.17, 7), matLightBlue);
    sideCrest.position.set(side * 0.08, 0.36, -0.04);
    sideCrest.rotation.z = side * -0.42;
    sideCrest.rotation.x = -0.18;
  });

  // Lateral cheek spikes
  [-1, 1].forEach((side) => {
    const cheekSpike = addWithOutline(headPivot, new THREE.ConeGeometry(0.046, 0.18, 7), matLightBlue);
    cheekSpike.position.set(side * 0.38, -0.07, 0.0);
    cheekSpike.rotation.z = side * -1.42;
  });

  // White-tipped feathered wing-ears
  [-1, 1].forEach((side) => {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.27, 0.23, -0.02);
    earGroup.rotation.z = side * -0.62;
    earGroup.rotation.y = side * -0.18;

    const earBase = addWithOutline(earGroup, new THREE.SphereGeometry(0.11, 12, 10), matCyan);
    earBase.position.set(0, 0.12, 0);
    earBase.scale.set(0.88, 1.45, 0.48);

    const earNotch = addWithOutline(earGroup, new THREE.ConeGeometry(0.068, 0.16, 7), matCyan);
    earNotch.position.set(side * 0.075, 0.06, 0);
    earNotch.rotation.z = side * -0.85;

    const earTip = addWithOutline(earGroup, new THREE.ConeGeometry(0.095, 0.16, 10), matWhite);
    earTip.position.set(0, 0.25, 0);
    earTip.scale.set(0.95, 1.0, 0.54);

    headPivot.add(earGroup);
  });

  // Articulated broad golden duck bill (Upper bill + hinged Lower jaw)
  const upperBill = addWithOutline(headPivot, new THREE.SphereGeometry(0.19, 16, 12), matBill);
  upperBill.position.set(0, -0.06, 0.34);
  upperBill.scale.set(1.06, 0.4, 1.28);

  const billLowerPivot = new THREE.Group();
  billLowerPivot.position.set(0, -0.1, 0.24);
  const lowerBill = addWithOutline(billLowerPivot, new THREE.SphereGeometry(0.155, 14, 10), matBillInner);
  lowerBill.position.set(0, -0.02, 0.1);
  lowerBill.scale.set(0.94, 0.34, 1.08);
  headPivot.add(billLowerPivot);

  // Expressive anime eyes positioned above upper bill
  const eyeMat = attachAnimeEyes(headPivot, speciesId, isAlpha, 0.32, 0.145, 0.08, 0.295, 0.128);

  // 3D Crystalline teardrops (shown on sad / hungry / hurt)
  const tearMat = new THREE.MeshBasicMaterial({ color: '#f0f9ff', transparent: true, opacity: 0.94 });
  const cryTears = [-1, 1].map((side) => {
    const tear = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), tearMat);
    tear.position.set(side * 0.19, -0.01, 0.31);
    tear.scale.set(0.85, 1.28, 0.55);
    tear.visible = false;
    headPivot.add(tear);
    return tear;
  });

  // 3D Rosy cheek blush ovals (shown on happy / eating / proud)
  const blushMat = new THREE.MeshBasicMaterial({ color: '#fb7185', transparent: true, opacity: 0.65 });
  const blushCheeks = [-1, 1].map((side) => {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), blushMat);
    blush.position.set(side * 0.23, -0.04, 0.27);
    blush.scale.set(1.25, 0.65, 0.45);
    blush.visible = false;
    headPivot.add(blush);
    return blush;
  });

  return {
    leftArm: leftArmPivot,
    rightArm: rightArmPivot,
    tailPivot,
    billLowerPivot,
    cryTears,
    blushCheeks,
    legs,
    eyeMat,
    rigKind: 'fuack',
    currentExpr: 'idle',
  };
}

function buildSkyDragon(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  isAlpha: boolean
): Partial<PalVisualRig> {
  const matSkyBlue = makeToon('#0284c7', '#38bdf8', 0.14);
  const matBelly = makeToon('#e0f2fe');
  const matGold = makeToon('#f59e0b', '#fbbf24', 0.25);
  const matWingMembrane = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 0.35,
    roughness: 0.3,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });

  // Aerodynamic wyrm torso & pearl underbelly
  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.42, 16, 14), matSkyBlue);
  torso.position.set(0, 1.05, 0);
  torso.scale.set(0.92, 0.78, 1.58);

  const belly = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.36, 14, 12), matBelly);
  belly.position.set(0, 0.94, 0.04);
  belly.scale.set(0.84, 0.62, 1.48);

  const chestGem = addWithOutline(bodyPivot, new THREE.OctahedronGeometry(0.14, 0), matGold);
  chestGem.position.set(0, 1.05, 0.62);

  // Sinuous neck leading to headPivot
  const neck = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.16, 0.24, 0.56, 12), matSkyBlue);
  neck.position.set(0, 1.38, 0.48);
  neck.rotation.x = 0.42;

  headPivot.position.set(0, 1.66, 0.68);
  const head = addWithOutline(headPivot, new THREE.SphereGeometry(0.28, 16, 14), matSkyBlue);
  head.scale.set(0.95, 0.86, 1.32);

  const snout = addWithOutline(headPivot, new THREE.ConeGeometry(0.16, 0.36, 10), matSkyBlue);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.03, 0.32);

  const billLowerPivot = new THREE.Group();
  billLowerPivot.position.set(0, -0.1, 0.16);
  const jaw = addWithOutline(billLowerPivot, new THREE.BoxGeometry(0.18, 0.07, 0.26), matBelly);
  jaw.position.set(0, 0, 0.1);
  headPivot.add(billLowerPivot);

  // Swept golden dragon horns & dorsal crest
  [-1, 1].forEach((side) => {
    const horn = addWithOutline(headPivot, new THREE.ConeGeometry(0.06, 0.44, 8), matGold);
    horn.position.set(side * 0.16, 0.24, -0.12);
    horn.rotation.x = -0.68;
    horn.rotation.z = side * -0.25;
  });
  const crest = addWithOutline(headPivot, new THREE.ConeGeometry(0.07, 0.28, 6), matGold);
  crest.position.set(0, 0.25, 0.02);
  crest.rotation.x = -0.3;

  const eyeMat = attachAnimeEyes(headPivot, 'sky_dragon', isAlpha, 0.28, 0.145, 0.04, 0.24, 0.115);

  // Broad feathered/membranous dragon wings
  const buildWing = (side: number): THREE.Group => {
    const wg = new THREE.Group();
    wg.position.set(side * 0.34, 1.18, 0.08);
    const spar = addWithOutline(wg, new THREE.CylinderGeometry(0.045, 0.06, 1.45, 8), matSkyBlue);
    spar.rotation.z = side * -Math.PI * 0.46;
    spar.position.set(side * 0.68, 0.12, -0.05);

    const tipClaw = addWithOutline(wg, new THREE.ConeGeometry(0.055, 0.2, 6), matGold);
    tipClaw.position.set(side * 1.38, 0.22, 0.02);
    tipClaw.rotation.z = side * -Math.PI * 0.42;

    const web = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.72), matWingMembrane);
    web.position.set(side * 0.7, 0.06, -0.28);
    web.rotation.x = -Math.PI * 0.38;
    web.rotation.y = side * -0.14;
    wg.add(web);

    const innerWeb = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.56), matWingMembrane);
    innerWeb.position.set(side * 0.36, 0.0, -0.32);
    innerWeb.rotation.x = -Math.PI * 0.4;
    wg.add(innerWeb);

    bodyPivot.add(wg);
    return wg;
  };
  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);

  // Flowing serpentine tail segments
  const serpentSegments: THREE.Object3D[] = [];
  for (let i = 0; i < 5; i++) {
    const segGroup = new THREE.Group();
    const r = Math.max(0.08, 0.24 - i * 0.036);
    const seg = addWithOutline(segGroup, new THREE.SphereGeometry(r, 10, 8), i === 4 ? matGold : matSkyBlue);
    seg.scale.set(0.95, 0.85, 1.35);
    segGroup.position.set(0, 0.92 - i * 0.04, -0.68 - i * 0.38);
    bodyPivot.add(segGroup);
    serpentSegments.push(segGroup);
  }

  // Tucked sky-talon legs
  const legs: THREE.Object3D[] = [];
  [-1, 1].forEach((side) => {
    const leg = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.08, 0.28, 6, 8), matSkyBlue);
    leg.position.set(side * 0.22, 0.54, -0.08);
    const claw = addWithOutline(leg, new THREE.ConeGeometry(0.08, 0.14, 6), matGold);
    claw.position.set(0, -0.2, 0.06);
    claw.rotation.x = Math.PI * 0.7;
    legs.push(leg);
  });

  return {
    leftWing,
    rightWing,
    billLowerPivot,
    serpentSegments,
    legs,
    eyeMat,
    rigKind: 'sky_dragon',
    currentExpr: 'idle',
  };
}

function buildDaedream(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matBody = makeToon('#252038', '#4c1d95', 0.24);
  const matTip = makeToon('#b7add6', '#d8b4fe', 0.28);
  const matCollar = makeToon('#0284c7', '#38bdf8', 0.85);
  const matHornBase = makeToon('#0369a1', '#0ea5e9', 0.65);
  const matHornTip = makeToon('#38bdf8', '#7dd3fc', 1.15);
  const matFang = makeToon('#f8fafc', '#ffffff', 0.3);
  const matDreamCloud = new THREE.MeshStandardMaterial({
    color: 0xd946ef,
    emissive: 0xec4899,
    emissiveIntensity: 0.92,
    roughness: 0.35,
    metalness: 0.05,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  // Zero-cost emissive dream halo mesh (replaces dynamic PointLight to avoid shader recompilations)
  const nightGlowMat = new THREE.MeshBasicMaterial({
    color: 0xe879f9,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const nightGlow = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), nightGlowMat);
  nightGlow.position.set(0, 0.85, 0.05);
  bodyPivot.add(nightGlow);

  // Chubby hovering dark-purple torso
  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.32, 16, 14), matBody, 1.03);
  torso.position.set(0, 0.7, 0);
  torso.scale.set(1.04, 1.08, 0.94);

  // Stubby dark-purple arms with lavender tips
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.28, 0.84, 0.06);
    const upper = addWithOutline(arm, new THREE.CapsuleGeometry(0.062, 0.14, 5, 8), matBody, 1.02);
    upper.position.set(side * 0.06, -0.05, 0.08);
    upper.rotation.z = side * 0.85;
    upper.rotation.x = -0.35;
    const paw = addWithOutline(arm, new THREE.ConeGeometry(0.058, 0.13, 8), matTip, 1.02);
    paw.position.set(side * 0.14, -0.1, 0.14);
    paw.rotation.z = side * -0.9;
    paw.rotation.x = 0.35;
    bodyPivot.add(arm);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Stubby floating legs with light lavender toe tips
  const legs = ([-1, 1] as const).map((side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.17, 0.44, 0.02);
    const thigh = addWithOutline(leg, new THREE.SphereGeometry(0.11, 10, 8), matBody, 1.02);
    thigh.scale.set(0.95, 1.1, 1.0);
    const foot = addWithOutline(leg, new THREE.ConeGeometry(0.062, 0.14, 8), matTip, 1.02);
    foot.position.set(0, -0.11, 0.07);
    foot.rotation.x = Math.PI * 0.68;
    bodyPivot.add(leg);
    return leg;
  });

  // Glowing cyan cloud-puff collar around neck (8 sculpted puffs)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const puff = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.125, 10, 8), matCollar, 1.02);
    puff.position.set(Math.sin(a) * 0.22, 0.99, Math.cos(a) * 0.21);
    puff.scale.set(1.12, 0.88, 1.05);
  }

  // Head with crimson slit anime eyes & single mischievous white fang
  headPivot.position.set(0, 1.21, 0.04);
  const head = addWithOutline(headPivot, new THREE.SphereGeometry(0.28, 16, 14), matBody, 1.03);
  head.scale.set(1.14, 0.92, 0.98);

  const eyeMat = attachAnimeEyes(headPivot, 'daedream', isAlpha, 0.27, 0.115, -0.02, 0.25, 0.115);

  const smirk = new THREE.Mesh(
    new THREE.TorusGeometry(0.065, 0.011, 6, 12, Math.PI * 0.72),
    makeToon('#0f172a')
  );
  smirk.position.set(0, -0.095, 0.255);
  smirk.rotation.x = 0.2;
  smirk.rotation.z = Math.PI * 1.14;
  headPivot.add(smirk);

  const fang = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.04, 4), matFang);
  fang.position.set(0.048, -0.12, 0.265);
  fang.rotation.x = Math.PI;
  headPivot.add(fang);

  // Twin bright cyan curved horns sprouting through dream-mane crown
  [-1, 1].forEach((side) => {
    const hornBase = addWithOutline(headPivot, new THREE.CylinderGeometry(0.036, 0.056, 0.1, 8), matHornBase, 1.02);
    hornBase.position.set(side * 0.12, 0.27, 0.04);
    hornBase.rotation.z = side * -0.16;
    const hornTip = addWithOutline(headPivot, new THREE.ConeGeometry(0.036, 0.12, 8), matHornTip, 1.02);
    hornTip.position.set(side * 0.135, 0.36, 0.04);
    hornTip.rotation.z = side * -0.18;
  });

  // Long drooping bunny-imp ears flaring sideways
  [-1, 1].forEach((side) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.26, 0.06, -0.02);
    ear.rotation.z = side * -0.14;
    ear.rotation.y = side * -0.12;
    const stem = addWithOutline(ear, new THREE.CapsuleGeometry(0.068, 0.34, 6, 10), matBody, 1.02);
    stem.position.set(side * 0.2, -0.02, 0.03);
    stem.rotation.z = side * Math.PI * 0.44;
    stem.rotation.y = side * 0.18;
    const bulb = addWithOutline(ear, new THREE.SphereGeometry(0.09, 10, 8), matBody, 1.02);
    bulb.position.set(side * 0.39, 0.02, 0.08);
    bulb.scale.set(1.18, 0.9, 0.95);
    headPivot.add(ear);
  });

  // Flowing translucent glowing pink dream-cloud hair cap & trailing cape
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), matDreamCloud);
  hairCap.position.set(0, 0.11, -0.04);
  hairCap.scale.set(1.24, 0.85, 1.24);
  headPivot.add(hairCap);

  const cloudCapeSpecs: [number, number, number, number, number][] = [
    [0, 1.32, -0.22, 0.36, 1.15],
    [-0.18, 1.18, -0.28, 0.28, 1.08],
    [0.18, 1.18, -0.28, 0.28, 1.08],
    [0, 0.96, -0.34, 0.38, 1.15],
    [-0.16, 0.72, -0.38, 0.31, 1.05],
    [0.16, 0.72, -0.38, 0.31, 1.05],
    [0, 0.46, -0.44, 0.34, 1.12],
    [0.06, 0.24, -0.58, 0.25, 1.2],
  ];
  cloudCapeSpecs.forEach(([x, y, z, r, sx]) => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), matDreamCloud);
    puff.position.set(x, y, z);
    puff.scale.set(sx, 0.95, 1.08);
    bodyPivot.add(puff);
  });

  const wispTip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 10), matDreamCloud);
  wispTip.position.set(-0.22, 0.14, -0.74);
  wispTip.rotation.x = -Math.PI * 0.52;
  wispTip.rotation.z = 0.45;
  bodyPivot.add(wispTip);

  return {
    leftArm,
    rightArm,
    legs,
    eyeMat,
    rigKind: 'daedream',
    currentExpr: 'idle',
  };
}

function buildDinossom(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matBody = makeToon('#84cc16', '#4d7c0f', 0.04);
  const matBelly = makeToon('#fef08a');
  const matPetal = makeToon('#f472b6', '#ec4899', 0.16);
  const matDark = makeToon('#14532d');

  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.62, 16, 14), matBody, 1.04);
  torso.position.set(0, 0.88, -0.06);
  torso.scale.set(0.96, 0.92, 1.24);

  const belly = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.46, 14, 12), matBelly);
  belly.position.set(0, 0.84, 0.16);
  belly.scale.set(0.88, 0.85, 0.98);

  const neck = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.18, 0.28, 0.72, 12), matBody);
  neck.position.set(0, 1.48, 0.32);
  neck.rotation.x = 0.22;

  // Blooming pink flower collar around neck
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const petal = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.16, 10, 8), matPetal);
    petal.position.set(Math.sin(a) * 0.28, 1.62, 0.36 + Math.cos(a) * 0.24);
    petal.scale.set(1.25, 0.48, 1.25);
  }

  headPivot.position.set(0, 1.88, 0.44);
  const head = addWithOutline(headPivot, new THREE.SphereGeometry(0.28, 14, 12), matBody);
  head.scale.set(0.95, 0.88, 1.18);
  const leafCrest = addWithOutline(headPivot, new THREE.ConeGeometry(0.12, 0.34, 6), matPetal);
  leafCrest.position.set(0, 0.3, -0.05);
  leafCrest.rotation.x = -0.3;
  const eyeMat = attachAnimeEyes(headPivot, 'dinossom', isAlpha, 0.27, 0.13, 0.02, 0.24, 0.11);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.74, -0.72);
  const tail = addWithOutline(tailPivot, new THREE.ConeGeometry(0.24, 0.92, 10), matDark);
  tail.rotation.x = -Math.PI * 0.46;
  tail.position.z = -0.42;
  bodyPivot.add(tailPivot);

  const legs: THREE.Object3D[] = [];
  [-1, 1].forEach((side) => {
    const leg = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.16, 0.46, 6, 8), matBody);
    leg.position.set(side * 0.32, 0.34, 0.04);
    legs.push(leg);
  });

  return { legs, tailPivot, eyeMat, currentExpr: 'idle' };
}

function buildRagnahawk(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matCrimson = makeToon('#dc2626', '#ef4444', 0.26);
  const matFlame = makeToon('#f97316', '#fb923c', 0.42);
  const matGold = makeToon('#fde047', '#facc15', 0.55);

  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.42, 14, 12), matCrimson);
  torso.position.set(0, 1.08, 0.02);
  torso.scale.set(0.92, 0.92, 1.38);

  const chest = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.32, 12, 10), matFlame);
  chest.position.set(0, 1.04, 0.24);

  headPivot.position.set(0, 1.46, 0.42);
  addWithOutline(headPivot, new THREE.SphereGeometry(0.24, 14, 12), matCrimson);
  const crest = addWithOutline(headPivot, new THREE.ConeGeometry(0.1, 0.38, 6), matGold);
  crest.position.set(0, 0.24, -0.1);
  crest.rotation.x = -0.55;
  const beak = addWithOutline(headPivot, new THREE.ConeGeometry(0.08, 0.24, 6), matGold);
  beak.rotation.x = Math.PI * 0.52;
  beak.position.set(0, -0.02, 0.28);
  const eyeMat = attachAnimeEyes(headPivot, 'ragnahawk', isAlpha, 0.24, 0.12, 0.04, 0.2, 0.1);

  const buildWing = (side: -1 | 1) => {
    const wg = new THREE.Group();
    wg.position.set(side * 0.34, 1.18, 0.06);
    const span = addWithOutline(wg, new THREE.BoxGeometry(1.38, 0.07, 0.56), matCrimson);
    span.position.set(side * 0.68, 0.06, -0.08);
    const tips = addWithOutline(wg, new THREE.BoxGeometry(0.65, 0.05, 0.44), matFlame);
    tips.position.set(side * 1.24, 0.14, -0.16);
    tips.rotation.z = side * 0.22;
    bodyPivot.add(wg);
    return wg;
  };
  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.02, -0.56);
  const tailFan = addWithOutline(tailPivot, new THREE.ConeGeometry(0.28, 0.72, 6), matFlame);
  tailFan.rotation.x = -Math.PI * 0.5;
  tailFan.scale.set(1.4, 1, 0.35);
  tailFan.position.z = -0.32;
  bodyPivot.add(tailPivot);

  const legs: THREE.Object3D[] = [];
  [-1, 1].forEach((side) => {
    const leg = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.07, 0.28, 6, 8), matGold);
    leg.position.set(side * 0.2, 0.6, -0.04);
    legs.push(leg);
  });

  return { leftWing, rightWing, tailPivot, legs, eyeMat, rigKind: 'sky_dragon', currentExpr: 'idle' };
}

function buildJormuntide(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matNavy = makeToon('#0f3d5e', '#1e40af', 0.18);
  const matAqua = makeToon('#38bdf8', '#22d3ee', 0.36);
  const matBelly = makeToon('#f8fafc');
  const matGold = makeToon('#facc15', '#eab308', 0.42);
  const matWhite = makeToon('#ffffff');

  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.46, 16, 14), matNavy);
  torso.position.set(0, 1.06, 0.08);
  torso.scale.set(0.98, 0.9, 1.56);

  // Cream/white segmented underbelly plates
  for (let b = 0; b < 3; b++) {
    const bellyPlate = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.32 - b * 0.03, 12, 10), matBelly);
    bellyPlate.position.set(0, 0.92 + b * 0.24, 0.32 + b * 0.1);
    bellyPlate.scale.set(0.95, 0.72, 0.65);
  }

  const neck = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.22, 0.3, 0.78, 12), matNavy);
  neck.position.set(0, 1.54, 0.44);
  neck.rotation.x = 0.28;

  headPivot.position.set(0, 1.92, 0.62);
  const head = addWithOutline(headPivot, new THREE.BoxGeometry(0.42, 0.34, 0.54), matNavy);
  head.position.set(0, 0.02, 0.06);
  const jaw = addWithOutline(headPivot, new THREE.BoxGeometry(0.32, 0.14, 0.44), matGold);
  jaw.position.set(0, -0.14, 0.1);

  // Golden forehead diamond crest & aquatic head fins
  const crest = addWithOutline(headPivot, new THREE.OctahedronGeometry(0.16, 0), matGold);
  crest.scale.set(0.7, 1.35, 0.45);
  crest.position.set(0, 0.22, 0.24);
  [-1, 1].forEach((side) => {
    const finHorn = addWithOutline(headPivot, new THREE.ConeGeometry(0.075, 0.56, 6), matAqua);
    finHorn.position.set(side * 0.17, 0.28, -0.08);
    finHorn.rotation.x = -0.62;
    finHorn.rotation.z = side * -0.22;

    // Long flowing white whiskers
    const whisker = addWithOutline(headPivot, new THREE.CylinderGeometry(0.022, 0.012, 0.85, 6), matWhite);
    whisker.position.set(side * 0.36, -0.02, 0.22);
    whisker.rotation.z = side * 1.12;
    whisker.rotation.y = side * -0.45;
  });
  const topFin = addWithOutline(headPivot, new THREE.ConeGeometry(0.08, 0.48, 6), matAqua);
  topFin.position.set(0, 0.36, -0.02);
  topFin.rotation.x = -0.35;

  const eyeMat = attachAnimeEyes(headPivot, 'jormuntide', isAlpha, 0.28, 0.15, 0.04, 0.26, 0.11);

  const buildFinWing = (side: -1 | 1) => {
    const wg = new THREE.Group();
    wg.position.set(side * 0.36, 1.22, 0.1);
    const wing = addWithOutline(wg, new THREE.BoxGeometry(1.36, 0.08, 0.64), matAqua);
    wing.position.set(side * 0.68, 0.08, -0.14);
    const edge = addWithOutline(wg, new THREE.BoxGeometry(1.38, 0.09, 0.16), matNavy);
    edge.position.set(side * 0.68, 0.09, 0.14);
    bodyPivot.add(wg);
    return wg;
  };
  const leftWing = buildFinWing(-1);
  const rightWing = buildFinWing(1);

  const serpentSegments: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const segGroup = new THREE.Group();
    const r = Math.max(0.09, 0.27 - i * 0.032);
    addWithOutline(segGroup, new THREE.SphereGeometry(r, 10, 8), i % 2 === 1 ? matBelly : matNavy);
    segGroup.position.set(0, 0.94 - i * 0.04, -0.68 - i * 0.38);
    bodyPivot.add(segGroup);
    serpentSegments.push(segGroup);
  }

  return {
    leftWing,
    rightWing,
    serpentSegments,
    legs: [],
    eyeMat,
    rigKind: 'sky_dragon',
    currentExpr: 'idle',
  };
}

function buildJormuntideIgnis(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matScale = makeToon('#991b1b', '#dc2626', 0.22);
  const matLava = makeToon('#f97316', '#fb923c', 0.52);
  const matBelly = makeToon('#fed7aa');
  const matHorn = makeToon('#fde047', '#f59e0b', 0.45);

  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.46, 16, 14), matScale);
  torso.position.set(0, 1.06, 0.08);
  torso.scale.set(0.98, 0.9, 1.56);

  const neck = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.22, 0.3, 0.76, 12), matScale);
  neck.position.set(0, 1.54, 0.44);
  neck.rotation.x = 0.28;

  headPivot.position.set(0, 1.92, 0.62);
  const head = addWithOutline(headPivot, new THREE.BoxGeometry(0.42, 0.34, 0.54), matScale);
  head.position.set(0, 0.02, 0.06);
  const jaw = addWithOutline(headPivot, new THREE.BoxGeometry(0.32, 0.14, 0.44), matBelly);
  jaw.position.set(0, -0.14, 0.1);
  [-1, 1].forEach((side) => {
    const horn = addWithOutline(headPivot, new THREE.ConeGeometry(0.07, 0.48, 8), matLava);
    horn.position.set(side * 0.17, 0.25, -0.1);
    horn.rotation.x = -0.65;
    horn.rotation.z = side * -0.24;
  });
  const crest = addWithOutline(headPivot, new THREE.ConeGeometry(0.08, 0.34, 6), matHorn);
  crest.position.set(0, 0.28, 0.04);
  const eyeMat = attachAnimeEyes(headPivot, 'jormuntide_ignis', isAlpha, 0.28, 0.15, 0.04, 0.26, 0.11);

  const buildFinWing = (side: -1 | 1) => {
    const wg = new THREE.Group();
    wg.position.set(side * 0.36, 1.22, 0.1);
    const wing = addWithOutline(wg, new THREE.BoxGeometry(1.36, 0.08, 0.64), matLava);
    wing.position.set(side * 0.68, 0.08, -0.14);
    bodyPivot.add(wg);
    return wg;
  };
  const leftWing = buildFinWing(-1);
  const rightWing = buildFinWing(1);

  const serpentSegments: THREE.Object3D[] = [];
  for (let i = 0; i < 5; i++) {
    const segGroup = new THREE.Group();
    const r = Math.max(0.09, 0.26 - i * 0.036);
    addWithOutline(segGroup, new THREE.SphereGeometry(r, 10, 8), i % 2 === 1 ? matLava : matScale);
    segGroup.position.set(0, 0.94 - i * 0.04, -0.68 - i * 0.4);
    bodyPivot.add(segGroup);
    serpentSegments.push(segGroup);
  }

  return {
    leftWing,
    rightWing,
    serpentSegments,
    legs: [],
    eyeMat,
    rigKind: 'sky_dragon',
    currentExpr: 'idle',
  };
}

function buildBlazamut(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matObsidian = makeToon('#292524');
  const matLava = makeToon('#f97316', '#ea580c', 0.65);
  const matGold = makeToon('#fde047', '#f59e0b', 0.5);

  const torso = addWithOutline(bodyPivot, new THREE.BoxGeometry(0.95, 0.92, 0.68), matObsidian);
  torso.position.set(0, 1.06, 0);
  const core = addWithOutline(bodyPivot, new THREE.OctahedronGeometry(0.28, 0), matLava);
  core.position.set(0, 1.12, 0.28);

  [-1, 1].forEach((side) => {
    const pauldron = addWithOutline(bodyPivot, new THREE.DodecahedronGeometry(0.32, 0), matObsidian);
    pauldron.position.set(side * 0.64, 1.44, 0.02);
    const flameSpike = addWithOutline(bodyPivot, new THREE.ConeGeometry(0.14, 0.48, 6), matLava);
    flameSpike.position.set(side * 0.66, 1.74, -0.06);
  });

  headPivot.position.set(0, 1.76, 0.14);
  addWithOutline(headPivot, new THREE.SphereGeometry(0.34, 14, 12), matObsidian);
  [-1, 1].forEach((side) => {
    const horn = addWithOutline(headPivot, new THREE.ConeGeometry(0.09, 0.46, 6), matGold);
    horn.position.set(side * 0.24, 0.28, 0);
    horn.rotation.z = side * -0.45;
  });
  const eyeMat = attachAnimeEyes(headPivot, 'blazamut', isAlpha, 0.34, 0.14, 0.02, 0.28, 0.11);

  const leftArm = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.18, 0.62, 6, 8), matObsidian);
  leftArm.position.set(-0.68, 0.92, 0.12);
  const rightArm = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.18, 0.62, 6, 8), matObsidian);
  rightArm.position.set(0.68, 0.92, 0.12);

  const legs: THREE.Object3D[] = [];
  [-1, 1].forEach((side) => {
    const leg = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.18, 0.48, 6, 8), matObsidian);
    leg.position.set(side * 0.3, 0.36, 0);
    legs.push(leg);
  });

  return { leftArm, rightArm, legs, eyeMat, currentExpr: 'idle' };
}

function buildSelyne(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matIndigo = makeToon('#1e1b4b', '#4338ca', 0.22);
  const matSilk = makeToon('#f8fafc', '#e0e7ff', 0.18);
  const matMoon = makeToon('#fde047', '#facc15', 0.68);

  // Floating Golden Crescent Moon Cradle beneath Selyne
  const moon = addWithOutline(bodyPivot, new THREE.TorusGeometry(0.76, 0.13, 10, 24, Math.PI * 1.15), matMoon);
  moon.position.set(0, 0.62, -0.06);
  moon.rotation.z = Math.PI * 0.92;

  const dress = addWithOutline(bodyPivot, new THREE.ConeGeometry(0.42, 0.94, 14), matIndigo);
  dress.position.set(0, 1.08, 0.04);

  const leftArm = addWithOutline(bodyPivot, new THREE.ConeGeometry(0.18, 0.58, 10), matSilk);
  leftArm.position.set(-0.36, 1.32, 0.06);
  leftArm.rotation.z = 0.6;
  const rightArm = addWithOutline(bodyPivot, new THREE.ConeGeometry(0.18, 0.58, 10), matSilk);
  rightArm.position.set(0.36, 1.32, 0.06);
  rightArm.rotation.z = -0.6;

  headPivot.position.set(0, 1.72, 0.06);
  addWithOutline(headPivot, new THREE.SphereGeometry(0.25, 16, 14), matSilk);
  const veil = addWithOutline(headPivot, new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), matIndigo);
  veil.position.set(0, 0.04, -0.02);
  const gem = addWithOutline(headPivot, new THREE.OctahedronGeometry(0.08, 0), matMoon);
  gem.position.set(0, 0.28, 0.1);
  const eyeMat = attachAnimeEyes(headPivot, 'selyne', isAlpha, 0.25, 0.1, 0.0, 0.22, 0.095);

  return { leftArm, rightArm, legs: [], eyeMat, rigKind: 'sibelyx', currentExpr: 'idle' };
}

function buildKnocklem(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matSteel = makeToon('#475569');
  const matSlate = makeToon('#64748b');
  const matCore = makeToon('#38bdf8', '#0ea5e9', 0.72);
  const matGold = makeToon('#facc15', '#eab308', 0.35);

  const torso = addWithOutline(bodyPivot, new THREE.BoxGeometry(0.92, 0.98, 0.66), matSteel);
  torso.position.set(0, 1.08, 0);
  const core = addWithOutline(bodyPivot, new THREE.OctahedronGeometry(0.22, 0), matCore);
  core.position.set(0, 1.08, 0.32);

  // Broad Shield-Shoulders
  [-1, 1].forEach((side) => {
    const shield = addWithOutline(bodyPivot, new THREE.BoxGeometry(0.26, 0.92, 0.56), matSlate);
    shield.position.set(side * 0.68, 1.18, 0.06);
    const trim = addWithOutline(bodyPivot, new THREE.BoxGeometry(0.28, 0.14, 0.58), matGold);
    trim.position.set(side * 0.68, 1.5, 0.06);
  });

  headPivot.position.set(0, 1.76, 0.08);
  const helm = addWithOutline(headPivot, new THREE.ConeGeometry(0.28, 0.46, 6), matSlate);
  helm.position.set(0, 0.12, 0);
  const visor = addWithOutline(headPivot, new THREE.BoxGeometry(0.32, 0.1, 0.16), matCore);
  visor.position.set(0, 0.02, 0.22);
  const eyeMat = attachAnimeEyes(headPivot, 'knocklem', isAlpha, 0.28, 0.11, 0.02, 0.24, 0.09);

  const leftArm = addWithOutline(bodyPivot, new THREE.BoxGeometry(0.24, 0.72, 0.26), matSteel);
  leftArm.position.set(-0.68, 0.72, 0.12);
  const rightArm = addWithOutline(bodyPivot, new THREE.BoxGeometry(0.24, 0.72, 0.26), matSteel);
  rightArm.position.set(0.68, 0.72, 0.12);

  const legs: THREE.Object3D[] = [];
  [-1, 1].forEach((side) => {
    const leg = addWithOutline(bodyPivot, new THREE.BoxGeometry(0.28, 0.58, 0.34), matSteel);
    leg.position.set(side * 0.28, 0.3, 0);
    legs.push(leg);
  });

  return { leftArm, rightArm, legs, eyeMat, currentExpr: 'idle' };
}

function buildShadowCat(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matCoat = makeToon('#222c2a', '#10b981', 0.04);
  const matGold = makeToon('#d4b468', '#fbbf24', 0.16);
  const matCutout = makeToon('#141b1a');

  // Sleek feline torso & chest
  const torso = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.24, 0.56, 8, 12), matCoat);
  torso.position.set(0, 0.72, -0.02);
  torso.rotation.x = Math.PI * 0.48;
  torso.scale.set(0.92, 1.0, 0.86);

  const chest = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.23, 12, 10), matCoat);
  chest.position.set(0, 0.82, 0.24);
  chest.scale.set(0.88, 1.04, 0.96);

  // Gold shoulder stripes
  [-1, 1].forEach((side) => {
    for (let s = 0; s < 3; s++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.045), matGold);
      stripe.position.set(side * 0.21, 0.8 - s * 0.02, 0.14 - s * 0.065);
      stripe.rotation.z = side * -0.18;
      stripe.rotation.x = 0.2;
      bodyPivot.add(stripe);
    }
  });

  // Neck + Pierced Gold Egyptian Collar
  const neck = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.11, 0.15, 0.28, 12), matCoat);
  neck.position.set(0, 1.02, 0.34);
  neck.rotation.x = 0.18;

  const collar = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.165, 0.185, 0.16, 14), matGold);
  collar.position.set(0, 0.99, 0.34);
  collar.rotation.x = 0.18;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const hole = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), matCutout);
    hole.position.set(Math.sin(a) * 0.175, 0.99, 0.34 + Math.cos(a) * 0.175);
    hole.scale.set(1, 1.25, 0.45);
    hole.rotation.y = a;
    bodyPivot.add(hole);
  }

  // Slender feline legs with gold ankle stripes
  const legPos: [number, number][] = [
    [-0.14, 0.28],
    [0.14, 0.28],
    [-0.15, -0.28],
    [0.15, -0.28],
  ];
  const legs = legPos.map(([lx, lz]) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.62, lz);
    const upper = addWithOutline(leg, new THREE.CylinderGeometry(0.068, 0.046, 0.34, 10), matCoat);
    upper.position.y = -0.16;
    const lower = addWithOutline(leg, new THREE.CylinderGeometry(0.044, 0.036, 0.32, 10), matCoat);
    lower.position.y = -0.44;
    [-0.39, -0.49].forEach((by) => {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.036, 10), matGold);
      band.position.y = by;
      leg.add(band);
    });
    const paw = addWithOutline(leg, new THREE.SphereGeometry(0.058, 8, 6), matCoat);
    paw.position.set(0, -0.59, 0.04);
    paw.scale.set(0.95, 0.55, 1.35);
    bodyPivot.add(leg);
    return leg;
  });

  // Tall Sistrum Gold-Loop Tail with Rattle Bead inside
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.74, -0.34);
  const stem1 = addWithOutline(tailPivot, new THREE.CylinderGeometry(0.042, 0.05, 0.34, 8), matCoat);
  stem1.position.set(0, 0.12, -0.14);
  stem1.rotation.x = -0.82;
  const stem2 = addWithOutline(tailPivot, new THREE.CylinderGeometry(0.038, 0.042, 0.34, 8), matCoat);
  stem2.position.set(0, 0.38, -0.3);
  stem2.rotation.x = -0.24;
  [0.2, 0.32].forEach((hy, idx) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.04, 8), matGold);
    ring.position.set(0, hy, -0.21 - idx * 0.06);
    ring.rotation.x = -0.45;
    tailPivot.add(ring);
  });
  const sistrumBase = addWithOutline(tailPivot, new THREE.BoxGeometry(0.14, 0.14, 0.08), matGold);
  sistrumBase.position.set(0, 0.58, -0.35);
  const sistrumLoop = addWithOutline(tailPivot, new THREE.TorusGeometry(0.14, 0.042, 8, 18), matGold);
  sistrumLoop.position.set(0, 0.78, -0.35);
  sistrumLoop.rotation.y = Math.PI * 0.5;
  sistrumLoop.scale.set(0.9, 1.35, 1.0);
  const rattleBead = addWithOutline(tailPivot, new THREE.SphereGeometry(0.048, 10, 8), matGold);
  rattleBead.position.set(0, 0.76, -0.35);
  bodyPivot.add(tailPivot);

  // Feline Head with Emerald Glowing Eyes, Gold Brow Marks, and Gold-Striped Ears
  headPivot.position.set(0, 1.24, 0.42);
  const skull = addWithOutline(headPivot, new THREE.SphereGeometry(0.23, 14, 12), matCoat);
  skull.scale.set(1.04, 0.92, 1.06);
  const muzzle = addWithOutline(headPivot, new THREE.SphereGeometry(0.11, 10, 8), matCoat);
  muzzle.position.set(0, -0.06, 0.17);
  muzzle.scale.set(1.05, 0.72, 1.0);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), matGold);
  nose.position.set(0, -0.02, 0.27);
  headPivot.add(nose);

  [-1, 1].forEach((side) => {
    const ear = addWithOutline(headPivot, new THREE.ConeGeometry(0.095, 0.28, 6), matCoat);
    ear.position.set(side * 0.16, 0.23, -0.02);
    ear.rotation.z = side * -0.26;
    ear.rotation.x = 0.12;
    [0.24, 0.3].forEach((ey) => {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, 0.026, 6), matGold);
      band.position.set(side * (0.16 + (ey - 0.22) * 0.26), ey, -0.01);
      band.rotation.z = side * -0.26;
      headPivot.add(band);
    });
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.022, 0.025), matGold);
    brow.position.set(side * 0.085, 0.09, 0.215);
    brow.rotation.z = side * 0.38;
    headPivot.add(brow);
  });

  const eyeMat = attachAnimeEyes(headPivot, 'shadow_cat', isAlpha, 0.23, 0.105, 0.01, 0.21, 0.11);

  return { tailPivot, legs, eyeMat, rigKind: 'fox', currentExpr: 'idle' };
}

function buildGloopie(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matMantle = makeToon('#4c3d75', '#8b5cf6', 0.18);
  const matSpot = makeToon('#b49be8', '#c4b5fd', 0.28);
  const matSkin = makeToon('#f8fafc', '#e2e8f0', 0.06);
  const matTip = makeToon('#8b5cf6', '#a855f7', 0.32);
  const matChoker = makeToon('#18181b');

  // Bulbous Polka-Dot Squid Mantle Skirt
  const skirt = addWithOutline(bodyPivot, new THREE.ConeGeometry(0.42, 0.64, 14), matMantle);
  skirt.position.set(0, 0.46, 0);
  skirt.scale.set(1.06, 1.0, 1.06);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const tentacle = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.095, 0.2, 5, 8), matMantle);
    tentacle.position.set(Math.sin(a) * 0.28, 0.2, Math.cos(a) * 0.28);
    tentacle.rotation.z = -Math.sin(a) * 0.38;
    tentacle.rotation.x = Math.cos(a) * 0.38;
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), matSpot);
    spot.position.set(Math.sin(a) * 0.33, 0.34, Math.cos(a) * 0.33);
    bodyPivot.add(spot);
  }

  // Black Choker Collar
  const choker = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.19, 0.22, 0.11, 12), matChoker);
  choker.position.set(0, 0.78, 0);

  // Short Purple-Tipped Tentacle Arms
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.26, 0.7, 0.04);
    const upper = addWithOutline(arm, new THREE.CapsuleGeometry(0.065, 0.18, 5, 8), matMantle);
    upper.position.set(side * 0.08, -0.06, 0.04);
    upper.rotation.z = side * 0.65;
    const tip = addWithOutline(arm, new THREE.SphereGeometry(0.072, 8, 6), matTip);
    tip.position.set(side * 0.16, -0.14, 0.06);
    bodyPivot.add(arm);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Cute White Squid-Sprite Head with Curled Lavender Bangs, Forehead Dots & Twin Horns
  headPivot.position.set(0, 1.04, 0.02);
  const skull = addWithOutline(headPivot, new THREE.SphereGeometry(0.28, 16, 14), matSkin);
  skull.scale.set(1.06, 0.94, 1.0);

  // Back mantle hood flare
  const hood = addWithOutline(headPivot, new THREE.SphereGeometry(0.3, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), matSkin);
  hood.position.set(0, 0.04, -0.02);
  hood.scale.set(1.08, 0.92, 1.04);

  [-1, 1].forEach((side) => {
    // Curled bangs draping cheeks with violet tips
    const curl = addWithOutline(headPivot, new THREE.CapsuleGeometry(0.065, 0.22, 5, 8), matSkin);
    curl.position.set(side * 0.24, -0.04, 0.08);
    curl.rotation.z = side * -0.18;
    const curlTip = addWithOutline(headPivot, new THREE.SphereGeometry(0.078, 8, 8), matTip);
    curlTip.position.set(side * 0.26, -0.18, 0.1);

    // Twin tapered violet horns
    const horn = addWithOutline(headPivot, new THREE.ConeGeometry(0.065, 0.28, 8), matTip);
    horn.position.set(side * 0.16, 0.27, 0.02);
    horn.rotation.z = side * -0.34;

    // Forehead indigo dots
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), matChoker);
    dot.position.set(side * 0.05, 0.13, 0.265);
    headPivot.add(dot);
  });

  const eyeMat = attachAnimeEyes(headPivot, 'gloopie', isAlpha, 0.27, 0.11, -0.01, 0.25, 0.115);

  return {
    leftArm,
    rightArm,
    legs: [],
    eyeMat,
    rigKind: 'daedream',
    currentExpr: 'idle',
  };
}

function buildVanwyrm(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matSlate = makeToon('#27272a', '#18181b', 0.14);
  const matCrimson = makeToon('#dc2626', '#ef4444', 0.34);
  const matEmber = makeToon('#f97316', '#fb923c', 0.45);
  const matIvory = makeToon('#f1f5f9');

  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.4, 14, 12), matSlate);
  torso.position.set(0, 1.12, 0.04);
  torso.scale.set(0.88, 0.86, 1.42);

  const chest = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.3, 12, 10), matCrimson);
  chest.position.set(0, 1.06, 0.28);

  const neck = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.14, 0.2, 0.42, 10), matSlate);
  neck.position.set(0, 1.38, 0.36);
  neck.rotation.x = 0.32;

  headPivot.position.set(0, 1.56, 0.48);
  const skull = addWithOutline(headPivot, new THREE.SphereGeometry(0.22, 14, 12), matSlate);
  skull.scale.set(0.92, 0.9, 1.16);
  const snout = addWithOutline(headPivot, new THREE.ConeGeometry(0.11, 0.3, 6), matSlate);
  snout.rotation.x = Math.PI * 0.5;
  snout.position.set(0, -0.02, 0.28);
  [-1, 1].forEach((side) => {
    const horn = addWithOutline(headPivot, new THREE.ConeGeometry(0.065, 0.36, 6), matIvory);
    horn.position.set(side * 0.14, 0.22, -0.1);
    horn.rotation.x = -0.55;
    horn.rotation.z = side * -0.22;
  });
  const eyeMat = attachAnimeEyes(headPivot, 'vanwyrm', isAlpha, 0.22, 0.12, 0.02, 0.18, 0.1);

  const buildWyvernWing = (side: -1 | 1) => {
    const wg = new THREE.Group();
    wg.position.set(side * 0.32, 1.22, 0.06);
    const frame = addWithOutline(wg, new THREE.BoxGeometry(1.42, 0.07, 0.16), matSlate);
    frame.position.set(side * 0.7, 0.08, 0.1);
    const membrane = addWithOutline(wg, new THREE.BoxGeometry(1.36, 0.04, 0.62), matCrimson);
    membrane.position.set(side * 0.68, 0.04, -0.16);
    const tip = addWithOutline(wg, new THREE.ConeGeometry(0.12, 0.56, 5), matEmber);
    tip.rotation.z = side * -Math.PI * 0.42;
    tip.position.set(side * 1.42, 0.12, -0.06);
    bodyPivot.add(wg);
    return wg;
  };
  const leftWing = buildWyvernWing(-1);
  const rightWing = buildWyvernWing(1);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.06, -0.54);
  const tailShaft = addWithOutline(tailPivot, new THREE.CylinderGeometry(0.06, 0.13, 0.85, 8), matSlate);
  tailShaft.rotation.x = Math.PI * 0.5;
  tailShaft.position.z = -0.38;
  const tailSpade = addWithOutline(tailPivot, new THREE.OctahedronGeometry(0.18, 0), matCrimson);
  tailSpade.scale.set(1.25, 0.3, 1.4);
  tailSpade.position.z = -0.82;
  bodyPivot.add(tailPivot);

  const legs: THREE.Object3D[] = [];
  [-1, 1].forEach((side) => {
    const leg = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.07, 0.3, 6, 8), matSlate);
    leg.position.set(side * 0.2, 0.62, -0.04);
    legs.push(leg);
  });

  return { leftWing, rightWing, tailPivot, legs, eyeMat, rigKind: 'sky_dragon', currentExpr: 'idle' };
}

function buildBeakon(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matGold = makeToon('#facc15', '#eab308', 0.42);
  const matNavy = makeToon('#1e293b', '#0f172a', 0.18);
  const matSky = makeToon('#38bdf8', '#22d3ee', 0.55);
  const matBeak = makeToon('#f59e0b');

  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.42, 14, 12), matGold);
  torso.position.set(0, 1.14, 0.04);
  torso.scale.set(0.94, 0.9, 1.38);

  const breast = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.32, 12, 10), matNavy);
  breast.position.set(0, 1.08, 0.26);
  breast.scale.set(0.92, 0.9, 0.72);

  headPivot.position.set(0, 1.54, 0.42);
  addWithOutline(headPivot, new THREE.SphereGeometry(0.24, 14, 12), matGold);
  [-1, 0, 1].forEach((slot) => {
    const boltCrest = addWithOutline(headPivot, new THREE.ConeGeometry(0.07, 0.44, 5), matSky);
    boltCrest.position.set(slot * 0.11, 0.26 - Math.abs(slot) * 0.04, -0.14);
    boltCrest.rotation.x = -0.58;
    boltCrest.rotation.z = slot * -0.26;
  });
  const beak = addWithOutline(headPivot, new THREE.ConeGeometry(0.085, 0.26, 6), matBeak);
  beak.rotation.x = Math.PI * 0.54;
  beak.position.set(0, -0.03, 0.28);
  const eyeMat = attachAnimeEyes(headPivot, 'beakon', isAlpha, 0.24, 0.12, 0.04, 0.2, 0.1);

  const buildStormWing = (side: -1 | 1) => {
    const wg = new THREE.Group();
    wg.position.set(side * 0.34, 1.22, 0.05);
    const span = addWithOutline(wg, new THREE.BoxGeometry(1.44, 0.075, 0.58), matGold);
    span.position.set(side * 0.72, 0.06, -0.06);
    const tips = addWithOutline(wg, new THREE.BoxGeometry(0.72, 0.055, 0.46), matNavy);
    tips.position.set(side * 1.28, 0.14, -0.15);
    tips.rotation.z = side * 0.22;
    const sparkEdge = addWithOutline(wg, new THREE.BoxGeometry(0.85, 0.04, 0.12), matSky);
    sparkEdge.position.set(side * 0.95, 0.09, 0.22);
    bodyPivot.add(wg);
    return wg;
  };
  const leftWing = buildStormWing(-1);
  const rightWing = buildStormWing(1);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.06, -0.56);
  [-1, 0, 1].forEach((slot) => {
    const feather = addWithOutline(tailPivot, new THREE.ConeGeometry(0.11, 0.76, 5), slot === 0 ? matSky : matNavy);
    feather.rotation.x = -Math.PI * 0.5;
    feather.rotation.y = slot * 0.28;
    feather.scale.set(1.2, 1, 0.32);
    feather.position.set(slot * 0.16, 0, -0.34);
  });
  bodyPivot.add(tailPivot);

  const legs: THREE.Object3D[] = [];
  [-1, 1].forEach((side) => {
    const leg = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.07, 0.3, 6, 8), matBeak);
    leg.position.set(side * 0.2, 0.62, -0.04);
    legs.push(leg);
  });

  return { leftWing, rightWing, tailPivot, legs, eyeMat, rigKind: 'sky_dragon', currentExpr: 'idle' };
}

function buildLifmunk(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matLime = makeToon('#65a30d', '#84cc16', 0.22);
  const matLeaf = makeToon('#16a34a', '#22c55e', 0.28);
  const matCream = makeToon('#fef3c7');

  const torso = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.24, 0.34, 8, 12), matCream);
  torso.position.set(0, 0.56, 0);

  const collar = addWithOutline(bodyPivot, new THREE.ConeGeometry(0.32, 0.24, 8), matLeaf);
  collar.position.set(0, 0.78, -0.02);
  collar.rotation.x = 0.15;

  headPivot.position.set(0, 1.08, 0.02);
  const skull = addWithOutline(headPivot, new THREE.SphereGeometry(0.34, 16, 14), matLime);
  skull.scale.set(1.04, 0.96, 1.0);

  // Iconic towering swept Leaf Crown on top of head (Screenshot 3!)
  const leafPlume = addWithOutline(headPivot, new THREE.ConeGeometry(0.26, 0.62, 10), matLeaf);
  leafPlume.position.set(0, 0.48, -0.02);
  leafPlume.rotation.x = -0.18;
  const leafTip = addWithOutline(headPivot, new THREE.ConeGeometry(0.11, 0.32, 8), matLime);
  leafTip.position.set(0, 0.78, -0.14);
  leafTip.rotation.x = -0.52;

  const eyeMat = attachAnimeEyes(headPivot, 'lifmunk', isAlpha, 0.34, 0.11, -0.02, 0.32, 0.12);

  const buildArm = (side: -1 | 1) => {
    const ag = new THREE.Group();
    ag.position.set(side * 0.22, 0.72, 0.04);
    const armMesh = addWithOutline(ag, new THREE.CapsuleGeometry(0.065, 0.22, 5, 8), matCream);
    armMesh.position.set(side * 0.08, -0.06, 0.04);
    armMesh.rotation.z = side * 0.55;
    bodyPivot.add(ag);
    return ag;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.46, -0.22);
  const squirrelTail = addWithOutline(tailPivot, new THREE.SphereGeometry(0.26, 12, 10), matLeaf);
  squirrelTail.scale.set(0.85, 1.45, 1.1);
  squirrelTail.position.set(0, 0.22, -0.28);
  squirrelTail.rotation.x = -0.35;
  bodyPivot.add(tailPivot);

  const legs: THREE.Object3D[] = [];
  [-1, 1].forEach((side) => {
    const leg = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.075, 0.2, 6, 8), matCream);
    leg.position.set(side * 0.13, 0.22, 0.02);
    legs.push(leg);
  });

  return { leftArm, rightArm, tailPivot, legs, eyeMat, rigKind: 'monkey_rifle', currentExpr: 'idle' };
}

function attachSkillEvolutionForm(
  bodyPivot: THREE.Group,
  headPivot: THREE.Group,
  root: THREE.Group,
  speciesId: PalSpeciesId
): {
  skillFormGroup: THREE.Group;
  skillTierBadges: { tier: number; group: THREE.Group }[];
  skillFormAura: THREE.Mesh;
} {
  const spec = PAL_SPECIES[speciesId];
  const elCol =
    spec.element === 'Water'
      ? '#38bdf8'
      : spec.element === 'Fire'
      ? '#f97316'
      : spec.element === 'Ice'
      ? '#67e8f9'
      : spec.element === 'Electric'
      ? '#facc15'
      : spec.element === 'Grass'
      ? '#4ade80'
      : '#c084fc';

  const skillFormGroup = new THREE.Group();
  bodyPivot.add(skillFormGroup);

  const skillTierBadges: { tier: number; group: THREE.Group }[] = [];

  // Tier 1 (Lv.7+ Power Shot unlocked): Floating focused Star-Crest Halo behind head
  const t1 = new THREE.Group();
  const haloMat = new THREE.MeshBasicMaterial({
    color: '#fef08a',
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 8, 24), haloMat);
  halo.position.set(0, 0.14, -0.22);
  t1.add(halo);
  headPivot.add(t1);
  t1.visible = false;
  skillTierBadges.push({ tier: 1, group: t1 });

  // Tier 2 (Lv.15+ Hydro Jet unlocked): Twin Hydro Stream Wing-Fins on flanks
  const t2 = new THREE.Group();
  const finMat = new THREE.MeshBasicMaterial({
    color: elCol,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  [-1, 1].forEach((side) => {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.56, 6), finMat);
    fin.position.set(side * 0.44, 0.62, -0.18);
    fin.rotation.x = -Math.PI * 0.35;
    fin.rotation.z = side * -0.52;
    t2.add(fin);
  });
  skillFormGroup.add(t2);
  t2.visible = false;
  skillTierBadges.push({ tier: 2, group: t2 });

  // Tier 3 (Lv.22+ Ice Missile unlocked): 3 Orbiting Ice Lances above shoulders
  const t3 = new THREE.Group();
  const lanceMat = new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.9 });
  [-1, 0, 1].forEach((slot) => {
    const lance = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), lanceMat);
    lance.scale.set(0.65, 2.2, 0.65);
    lance.position.set(slot * 0.36, 1.38 + (slot === 0 ? 0.16 : 0), -0.24);
    lance.rotation.x = 0.48;
    t3.add(lance);
  });
  skillFormGroup.add(t3);
  t3.visible = false;
  skillTierBadges.push({ tier: 3, group: t3 });

  // Tier 4 (Lv.30+ Bubble Blast unlocked): 4 Floating Prism Aqua Orbs around waist
  const t4 = new THREE.Group();
  const orbMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.78 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), orbMat);
    orb.position.set(Math.cos(a) * 0.62, 0.65, Math.sin(a) * 0.62);
    t4.add(orb);
  }
  skillFormGroup.add(t4);
  t4.visible = false;
  skillTierBadges.push({ tier: 4, group: t4 });

  // Tier 5 (Lv.40+ Aqua Burst unlocked): Tidal Surging Crown Ring
  const t5 = new THREE.Group();
  const tidalRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.036, 8, 28),
    new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.75 })
  );
  tidalRing.rotation.x = Math.PI / 2;
  tidalRing.position.set(0, 0.25, 0);
  t5.add(tidalRing);
  skillFormGroup.add(t5);
  t5.visible = false;
  skillTierBadges.push({ tier: 5, group: t5 });

  // Tier 6 (Lv.50+/70+ Hydro Laser / Geyser Gush unlocked): Ascended Radiance Crown & Twin Back Ribbons
  const t6 = new THREE.Group();
  const crownGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 0),
    new THREE.MeshBasicMaterial({ color: '#fde047' })
  );
  crownGem.position.set(0, 0.55, 0.02);
  t6.add(crownGem);
  headPivot.add(t6);
  t6.visible = false;
  skillTierBadges.push({ tier: 6, group: t6 });

  const skillFormAura = new THREE.Mesh(
    new THREE.RingGeometry(0.58, 0.96, 28),
    new THREE.MeshBasicMaterial({
      color: elCol,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  skillFormAura.rotation.x = -Math.PI / 2;
  skillFormAura.position.y = 0.08;
  root.add(skillFormAura);

  return { skillFormGroup, skillTierBadges, skillFormAura };
}

let SHARED_SHADOW_GEO: THREE.PlaneGeometry | null = null;
let SHARED_SHADOW_MAT: THREE.MeshBasicMaterial | null = null;

export function applyFusionTintToRig(
  rig: PalVisualRig,
  colorHex: string,
  fusionStyleId?: string
) {
  const fStyle = resolveFusionStyle(fusionStyleId, colorHex, rig.speciesId);
  const targetCol = new THREE.Color(colorHex);
  const accentCol = fStyle
    ? new THREE.Color(fStyle.accentHex)
    : targetCol.clone().offsetHSL(0.08, 0.08, 0.06);
  const skip = new Set<THREE.Object3D>();
  if (rig.auraRing) skip.add(rig.auraRing);
  if (rig.stunHalo) skip.add(rig.stunHalo);
  if (rig.skillFormAura) skip.add(rig.skillFormAura);
  if (rig.fusionVisualGroup) skip.add(rig.fusionVisualGroup);
  rig.cryTears?.forEach((o) => skip.add(o));
  rig.blushCheeks?.forEach((o) => skip.add(o));

  let meshIdx = 0;
  const visit = (obj: THREE.Object3D) => {
    if (skip.has(obj)) return;
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.material) {
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      // Preserve eye planes, flat shadows, additive halos, and outline meshes
      const geoType = mesh.geometry?.type;
      const isEyeOrShadow = geoType === 'PlaneGeometry' || geoType === 'RingGeometry' || mat === rig.eyeMat;
      const std = mat as THREE.MeshStandardMaterial;
      if (
        !isEyeOrShadow &&
        std.color &&
        mat.type !== 'MeshBasicMaterial' &&
        !mat.transparent &&
        std.side !== THREE.BackSide
      ) {
        const lum = std.color.r * 0.299 + std.color.g * 0.587 + std.color.b * 0.114;
        // Skip near-black pupils/claws and preserve slight contrast variation between body parts
        if (lum > 0.07) {
          const cloned = std.clone();
          const blendCol = meshIdx % 3 === 1 ? accentCol : targetCol;
          cloned.color.lerp(blendCol, lum > 0.85 ? 0.45 : 0.74);
          if (cloned.emissive && lum > 0.2) {
            cloned.emissive.lerp(meshIdx % 2 === 0 ? targetCol : accentCol, 0.3);
            cloned.emissiveIntensity = Math.max(cloned.emissiveIntensity ?? 0, 0.16);
          }
          mesh.material = cloned;
          meshIdx++;
        }
      }
    }
    for (const child of obj.children) visit(child);
  };
  visit(rig.bodyPivot);

  // Dispose and replace any prior fusion aura assembly so repeated fusions never leak GPU memory
  if (rig.fusionVisualGroup) {
    rig.fusionVisualGroup.traverse((child) => {
      const m = child as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
    rig.root.remove(rig.fusionVisualGroup);
    rig.fusionVisualGroup = undefined;
    rig.fusionHalo = undefined;
    rig.fusionHalo2 = undefined;
    rig.fusionGroundRune = undefined;
    rig.fusionCrest = undefined;
    rig.fusionOrbiters = undefined;
  }

  if (fStyle) {
    const fGroup = new THREE.Group();
    const haloMat = new THREE.MeshBasicMaterial({
      color: targetCol,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.048, 8, 28), haloMat);
    halo.position.y = 0.95;
    halo.rotation.set(fStyle.ringTiltX, 0, fStyle.ringTiltZ);
    fGroup.add(halo);

    // Secondary counter-spinning accent outer ring
    const halo2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.42, 0.026, 6, 24),
      new THREE.MeshBasicMaterial({
        color: accentCol,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo2.position.y = 0.95;
    halo2.rotation.set(-fStyle.ringTiltX * 0.7, 0.4, -fStyle.ringTiltZ);
    fGroup.add(halo2);

    // Ground energy rune ring under the fused beast
    const groundRune = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.38, 24),
      new THREE.MeshBasicMaterial({
        color: targetCol,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    groundRune.rotation.x = -Math.PI / 2;
    groundRune.position.y = 0.05;
    fGroup.add(groundRune);

    // Style-specific 3D crest/accessory so every fusion archetype has a distinct silhouette in the world
    const crest = new THREE.Group();
    const crestMat = new THREE.MeshBasicMaterial({
      color: accentCol,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const crestAltMat = new THREE.MeshBasicMaterial({
      color: targetCol,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    if (fStyle.crestKind === 'crown') {
      crest.position.y = 2.05;
      const spikeGeo = new THREE.ConeGeometry(0.09, 0.42, 4);
      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2;
        const sp = new THREE.Mesh(spikeGeo, s % 2 === 0 ? crestMat : crestAltMat);
        sp.position.set(Math.cos(a) * 0.44, 0.14, Math.sin(a) * 0.44);
        sp.rotation.z = -Math.cos(a) * 0.32;
        sp.rotation.x = Math.sin(a) * 0.32;
        crest.add(sp);
      }
    } else if (fStyle.crestKind === 'wings') {
      crest.position.set(0, 1.15, -0.55);
      const wingGeo = new THREE.BoxGeometry(0.88, 0.34, 0.06);
      const leftW = new THREE.Mesh(wingGeo, crestMat);
      leftW.name = 'fWingL';
      leftW.position.set(-0.78, 0.25, 0);
      leftW.rotation.z = 0.42;
      const rightW = new THREE.Mesh(wingGeo, crestMat);
      rightW.name = 'fWingR';
      rightW.position.set(0.78, 0.25, 0);
      rightW.rotation.z = -0.42;
      const tipGeo = new THREE.ConeGeometry(0.16, 0.55, 4);
      const leftTip = new THREE.Mesh(tipGeo, crestAltMat);
      leftTip.position.set(-0.46, 0.16, 0);
      leftTip.rotation.z = Math.PI * 0.42;
      leftW.add(leftTip);
      const rightTip = new THREE.Mesh(tipGeo, crestAltMat);
      rightTip.position.set(0.46, 0.16, 0);
      rightTip.rotation.z = -Math.PI * 0.42;
      rightW.add(rightTip);
      crest.add(leftW, rightW);
    } else if (fStyle.crestKind === 'plates') {
      crest.position.y = 1.02;
      const plateGeo = new THREE.OctahedronGeometry(0.22, 0);
      for (let p = 0; p < 4; p++) {
        const a = (p / 4) * Math.PI * 2;
        const pl = new THREE.Mesh(plateGeo, p % 2 === 0 ? crestMat : crestAltMat);
        pl.scale.set(0.5, 1.5, 1.0);
        pl.position.set(Math.cos(a) * 1.15, 0.1, Math.sin(a) * 1.15);
        pl.lookAt(0, 1.02, 0);
        crest.add(pl);
      }
    } else if (fStyle.crestKind === 'rings') {
      crest.position.y = 1.08;
      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.032, 6, 22), crestMat);
      innerRing.rotation.set(Math.PI * 0.35, 0.4, 0);
      const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.022, 6, 22), crestAltMat);
      outerRing.rotation.set(-Math.PI * 0.28, -0.5, 0.35);
      crest.add(innerRing, outerRing);
    } else {
      crest.position.y = 1.05;
      const boltGeo = new THREE.ConeGeometry(0.08, 0.38, 4);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const node = new THREE.Mesh(boltGeo, k % 2 === 0 ? crestMat : crestAltMat);
        node.position.set(Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05);
        node.rotation.z = -Math.cos(a) * 0.65;
        node.rotation.x = Math.sin(a) * 0.65;
        crest.add(node);
      }
    }
    fGroup.add(crest);

    const orbGeo =
      fStyle.orbShape === 'octa'
        ? new THREE.OctahedronGeometry(0.18, 0)
        : fStyle.orbShape === 'cone'
        ? new THREE.ConeGeometry(0.12, 0.38, 5)
        : fStyle.orbShape === 'box'
        ? new THREE.BoxGeometry(0.24, 0.3, 0.07)
        : fStyle.orbShape === 'torus'
        ? new THREE.TorusGeometry(0.15, 0.045, 6, 14)
        : new THREE.SphereGeometry(0.15, 8, 6);

    const orbMat = new THREE.MeshBasicMaterial({
      color: accentCol,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const orbAltMat = new THREE.MeshBasicMaterial({
      color: targetCol,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const orbiters: THREE.Object3D[] = [];
    for (let i = 0; i < fStyle.orbCount; i++) {
      const m = new THREE.Mesh(orbGeo, i % 2 === 0 ? orbMat : orbAltMat);
      m.userData.phase = (i / fStyle.orbCount) * Math.PI * 2;
      orbiters.push(m);
      fGroup.add(m);
    }

    rig.root.add(fGroup);
    rig.fusionVisualGroup = fGroup;
    rig.fusionHalo = halo;
    rig.fusionHalo2 = halo2;
    rig.fusionGroundRune = groundRune;
    rig.fusionCrest = crest;
    rig.fusionOrbiters = orbiters;
    rig.fusionStyleId = fStyle.id;
    rig.fusionStyleSpec = fStyle;
  }

  rig.fusionColorHex = colorHex;
}

function animateFusionVisuals(
  rig: PalVisualRig,
  time: number,
  movingSpeed: number,
  isMoving: boolean,
  isAttacking: boolean,
  pace: number,
  options?: { isDead?: boolean; isSleeping?: boolean; insideSleepPod?: boolean }
) {
  if (!rig.fusionVisualGroup) return;
  const fStyle =
    rig.fusionStyleSpec ?? resolveFusionStyle(rig.fusionStyleId, rig.fusionColorHex, rig.speciesId);
  if (!fStyle) return;
  if (!rig.fusionStyleSpec) rig.fusionStyleSpec = fStyle;

  if (rig.fusionHalo) {
    rig.fusionHalo.rotation.z = time * fStyle.orbitSpeed * 0.65;
    rig.fusionHalo.rotation.x = fStyle.ringTiltX + Math.sin(time * 1.8) * 0.18;
  }
  if (rig.fusionHalo2) {
    rig.fusionHalo2.rotation.z = -time * fStyle.orbitSpeed * 0.52;
    rig.fusionHalo2.rotation.y = time * 0.85;
  }
  if (rig.fusionGroundRune) {
    rig.fusionGroundRune.rotation.z = -time * 0.9;
    const runePulse = 0.94 + Math.sin(time * 2.8) * 0.08 + (isAttacking ? 0.16 : 0);
    rig.fusionGroundRune.scale.setScalar(runePulse);
  }
  if (rig.fusionCrest) {
    if (fStyle.crestKind === 'crown') {
      rig.fusionCrest.rotation.y = time * 1.25;
      rig.fusionCrest.position.y = 2.02 + Math.sin(time * 2.9) * 0.09;
    } else if (fStyle.crestKind === 'wings') {
      const flap = (isAttacking ? 0.52 : isMoving ? 0.34 : 0.16) * Math.sin(time * (isAttacking ? 9.5 : 4.2));
      const wl = rig.fusionCrest.children[0];
      const wr = rig.fusionCrest.children[1];
      if (wl) wl.rotation.z = 0.42 + flap;
      if (wr) wr.rotation.z = -0.42 - flap;
    } else if (fStyle.crestKind === 'plates') {
      rig.fusionCrest.rotation.y = -time * 1.45;
      rig.fusionCrest.position.y = 1.02 + Math.sin(time * 2.2) * 0.12;
    } else if (fStyle.crestKind === 'rings') {
      rig.fusionCrest.rotation.y = time * 1.3;
      rig.fusionCrest.rotation.x = Math.sin(time * 1.6) * 0.32;
    } else {
      rig.fusionCrest.rotation.y = time * (isAttacking ? 4.4 : 2.1);
      rig.fusionCrest.position.y = 1.05 + Math.sin(time * 3.8) * 0.08;
    }
  }
  if (rig.fusionOrbiters) {
    for (let i = 0; i < rig.fusionOrbiters.length; i++) {
      const orb = rig.fusionOrbiters[i];
      const ph = (orb.userData.phase as number) ?? 0;
      const a = time * fStyle.orbitSpeed + ph;
      const r = 1.25 + (fStyle.animStyle === 'pulse' ? Math.sin(time * 4 + ph) * 0.18 : 0);
      const yOff =
        fStyle.animStyle === 'wave'
          ? Math.sin(a * 2) * 0.36
          : fStyle.animStyle === 'sway'
          ? Math.cos(a) * 0.42
          : Math.sin(time * 3 + ph) * 0.18;
      orb.position.set(Math.cos(a) * r, 0.96 + yOff, Math.sin(a) * r);
      orb.rotation.y = a * 1.6;
      orb.rotation.x = fStyle.orbShape === 'cone' ? Math.PI * 0.5 : a * 0.9;
    }
  }
  if (!options?.isDead && !options?.isSleeping && !options?.insideSleepPod) {
    switch (fStyle.animStyle) {
      case 'hover':
        rig.bodyPivot.position.y += 0.14 + Math.sin(time * 2.8) * 0.1;
        break;
      case 'pulse':
        rig.bodyPivot.scale.multiplyScalar(1 + Math.sin(time * 4.2) * 0.03);
        break;
      case 'jitter':
        if (isAttacking || movingSpeed > 0.2) {
          rig.bodyPivot.position.x = Math.sin(time * 34) * 0.035;
        }
        break;
      case 'bounce':
        rig.bodyPivot.position.y += Math.abs(Math.sin(time * 3.8)) * 0.1;
        break;
      case 'lunge':
        if (isAttacking) rig.bodyPivot.rotation.x += 0.14;
        break;
      case 'sway':
        rig.bodyPivot.rotation.z += Math.sin(time * 2.1) * 0.06;
        break;
      case 'stomp':
        if (isMoving) rig.bodyPivot.position.y -= Math.abs(Math.sin(time * pace)) * 0.04;
        break;
      default:
        break;
    }
  }
}

/**
 * Custom 8-ft Mystic Flame Fox Sorceress boss rig (Pyrohex Sovereign — Lv.40)
 * Cream fur body, deep-violet ears/hair/tail, obsidian petal skirt, blazing magenta-pink flame crest, boots & tail plume.
 */
function buildPyrohex(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matCream = makeToon('#f5ede4');
  const matPurple = makeToon('#4c1d95', '#3b0764', 0.14);
  const matDarkPurple = makeToon('#180b29');
  const matHand = makeToon('#9333ea', '#7e22ce', 0.2);
  const matPinkFlame = new THREE.MeshBasicMaterial({ color: 0xff3bbd, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
  const matPinkCore = new THREE.MeshBasicMaterial({ color: 0xffb3ec, transparent: true, opacity: 0.95, side: THREE.DoubleSide });
  const matFlameBoot = makeToon('#ec4899', '#ff2ba6', 0.72);
  const eyeMat = new THREE.MeshBasicMaterial({ map: getAnimeEyeTexture('pyrohex', true) });

  // Torso & narrow flared waist
  const chest = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.24, 14, 12), matCream);
  chest.scale.set(0.95, 1.05, 0.85);
  chest.position.set(0, 1.02, 0);
  const waist = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.14, 0.26, 0.42, 12), matCream);
  waist.position.set(0, 0.8, 0);

  // Dark ruffled neck collar
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const tuft = addWithOutline(bodyPivot, new THREE.ConeGeometry(0.085, 0.2, 6), matDarkPurple);
    tuft.position.set(Math.sin(a) * 0.14, 1.15, Math.cos(a) * 0.12);
    tuft.rotation.z = -Math.sin(a) * 0.9;
    tuft.rotation.x = Math.cos(a) * 0.9 + Math.PI;
  }

  // Obsidian scalloped petal skirt
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const petal = addWithOutline(bodyPivot, new THREE.ConeGeometry(0.125, 0.44, 6), matDarkPurple);
    petal.position.set(Math.sin(a) * 0.24, 0.56, Math.cos(a) * 0.21);
    petal.rotation.z = Math.sin(a) * 0.62;
    petal.rotation.x = -Math.cos(a) * 0.62 + Math.PI;
  }

  // Slim dark legs & blazing pink spectral flame boots
  const legs = [-0.14, 0.14].map((lx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.64, 0);
    const thigh = addWithOutline(leg, new THREE.CylinderGeometry(0.085, 0.062, 0.36, 10), matDarkPurple);
    thigh.position.set(0, -0.16, 0.02);
    thigh.rotation.x = -0.14;
    const shin = addWithOutline(leg, new THREE.CylinderGeometry(0.062, 0.052, 0.32, 10), matDarkPurple);
    shin.position.set(0, -0.44, -0.02);
    shin.rotation.x = 0.16;
    const boot = addWithOutline(leg, new THREE.SphereGeometry(0.095, 10, 8), matFlameBoot);
    boot.scale.set(0.95, 0.72, 1.38);
    boot.position.set(0, -0.6, 0.06);
    for (let f = 0; f < 3; f++) {
      const tongue = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.26 + f * 0.05, 6), f === 1 ? matPinkCore : matPinkFlame);
      tongue.position.set((f - 1) * 0.055, -0.48, -0.02);
      tongue.rotation.z = (1 - f) * 0.28;
      leg.add(tongue);
    }
    bodyPivot.add(leg);
    return leg;
  });

  // Expressive arms with flared cream cuffs and violet clawed hands
  const makeArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.22, 1.1, 0);
    const upper = addWithOutline(arm, new THREE.CylinderGeometry(0.048, 0.042, 0.32, 8), matCream);
    upper.position.set(side * 0.12, -0.08, 0.04);
    upper.rotation.z = side * 0.9;
    const cuff = addWithOutline(arm, new THREE.SphereGeometry(0.14, 10, 8), matCream);
    cuff.scale.set(1.25, 0.95, 0.95);
    cuff.position.set(side * 0.26, -0.14, 0.09);
    const palm = addWithOutline(arm, new THREE.SphereGeometry(0.065, 8, 8), matHand);
    palm.position.set(side * 0.38, -0.1, 0.12);
    for (let c = -1; c <= 1; c++) {
      const claw = addWithOutline(arm, new THREE.ConeGeometry(0.016, 0.1, 5), matPinkCore);
      claw.position.set(side * 0.44, -0.08 + c * 0.032, 0.15);
      claw.rotation.z = -side * 1.2;
    }
    bodyPivot.add(arm);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Fox Sorceress Head
  headPivot.position.set(0, 1.38, 0.02);
  const head = addWithOutline(headPivot, new THREE.SphereGeometry(0.27, 16, 14), matCream);
  head.scale.set(1.08, 0.94, 0.95);
  // Wide cheek fluff tufts
  [-1, 1].forEach((s) => {
    [0, 1].forEach((ti) => {
      const fluff = addWithOutline(headPivot, new THREE.ConeGeometry(0.065, 0.2, 6), matCream);
      fluff.position.set(s * (0.28 + ti * 0.03), -0.04 - ti * 0.07, 0.02);
      fluff.rotation.z = -s * (1.28 + ti * 0.2);
    });
  });
  // Dark violet hair bangs & tall pointed ears
  const hairCap = addWithOutline(headPivot, new THREE.SphereGeometry(0.285, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), matPurple);
  hairCap.position.set(0, 0.03, -0.02);
  [-1, 1].forEach((s) => {
    const ear = addWithOutline(headPivot, new THREE.ConeGeometry(0.11, 0.34, 8), matPurple);
    ear.position.set(s * 0.18, 0.28, -0.03);
    ear.rotation.z = -s * 0.28;
    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.22, 6), matDarkPurple);
    innerEar.position.set(s * 0.18, 0.27, 0.03);
    innerEar.rotation.z = -s * 0.28;
    headPivot.add(innerEar);
  });
  // Luminous magenta eyes with sharp dark eyeliner & glowing outer iris halo
  const matEyeGlow = new THREE.MeshBasicMaterial({ color: 0xff4bd8, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  [-0.105, 0.105].forEach((ex, ei) => {
    const s = ei === 0 ? -1 : 1;
    const eyeHalo = new THREE.Mesh(new THREE.PlaneGeometry(0.155, 0.145), matEyeGlow);
    eyeHalo.position.set(ex, 0.0, 0.238);
    headPivot.add(eyeHalo);
    const eye = new THREE.Mesh(new THREE.PlaneGeometry(0.132, 0.13), eyeMat);
    eye.position.set(ex, 0.0, 0.246);
    headPivot.add(eye);
    const lash = addWithOutline(headPivot, new THREE.BoxGeometry(0.125, 0.02, 0.025), matDarkPurple);
    lash.position.set(ex, 0.068, 0.244);
    lash.rotation.z = -s * 0.24;
  });
  // Floating royal hex rune halo framing the sorceress boss shoulders
  const backHalo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.028, 8, 28), matPinkFlame);
  backHalo.position.set(0, 1.32, -0.34);
  bodyPivot.add(backHalo);
  // Blazing magenta-pink spectral flame crown crest
  for (let f = -1; f <= 1; f++) {
    const crest = new THREE.Mesh(
      new THREE.ConeGeometry(0.095 - Math.abs(f) * 0.02, 0.42 - Math.abs(f) * 0.07, 7),
      f === 0 ? matPinkCore : matPinkFlame
    );
    crest.position.set(f * 0.075, 0.29 - Math.abs(f) * 0.04, 0.08);
    crest.rotation.x = -0.35;
    crest.rotation.z = -f * 0.32;
    headPivot.add(crest);
  }
  // Sweeping violet side ponytail ending in blazing pink flame
  const ponyTail = addWithOutline(headPivot, new THREE.CylinderGeometry(0.12, 0.16, 0.56, 10), matPurple);
  ponyTail.position.set(-0.24, 0.02, -0.26);
  ponyTail.rotation.x = 0.72;
  ponyTail.rotation.z = -0.38;
  for (let p = 0; p < 3; p++) {
    const pFlame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38 + p * 0.08, 7), p === 1 ? matPinkCore : matPinkFlame);
    pFlame.position.set(-0.39 - p * 0.06, -0.22 - p * 0.05, -0.52);
    pFlame.rotation.x = -1.1;
    pFlame.rotation.z = 0.4;
    headPivot.add(pFlame);
  }

  // Colossal sweeping fox tail ending in blazing magenta-pink flame plume
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.72, -0.18);
  const tBase = addWithOutline(tailPivot, new THREE.CylinderGeometry(0.09, 0.22, 0.75, 10), matPurple);
  tBase.position.set(0, -0.05, -0.38);
  tBase.rotation.x = 1.48;
  const tMid = addWithOutline(tailPivot, new THREE.SphereGeometry(0.28, 12, 10), matPurple);
  tMid.scale.set(0.92, 0.95, 1.35);
  tMid.position.set(0, -0.02, -0.78);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const tFlame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.46 + (i % 2) * 0.12, 7), i % 2 === 0 ? matPinkFlame : matPinkCore);
    tFlame.position.set(Math.sin(a) * 0.14, Math.cos(a) * 0.14 + 0.05, -1.15);
    tFlame.rotation.x = -1.52;
    tFlame.rotation.z = a;
    tailPivot.add(tFlame);
  }
  bodyPivot.add(tailPivot);

  if (isAlpha) {
    const sigil = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.032, 8, 28),
      matPinkFlame
    );
    sigil.position.set(0, 1.18, -0.25);
    bodyPivot.add(sigil);
  }

  return {
    legs,
    leftArm,
    rightArm,
    tailPivot,
    eyeMat,
    rigKind: 'daedream',
    currentExpr: 'fierce' as PalExpression,
  };
}

/**
 * Custom 8-ft Cyan-Teal Cyber-Prism Dragon boss rig (Aetherjet Titan — Lv.60)
 * Sleek teal/pearl body, dark-navy helmet & swept orange-tipped horns, circular hip jet thrusters,
 * clawed forearms with red-orange bands, crescent tail fin, and 4 glowing hot-magenta/peach diamond energy wings!
 */
function buildAetherjet(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matTeal = makeToon('#5ea8b8', '#0e7490', 0.1);
  const matDarkTeal = makeToon('#295866');
  const matBelly = makeToon('#e6f4f8');
  const matNavy = makeToon('#1e1b3a', '#0f172a', 0.12);
  const matOrange = makeToon('#ef4444', '#f97316', 0.55);
  const matWhite = makeToon('#f8fafc');
  const matWingPink = new THREE.MeshBasicMaterial({ color: 0xff2bb5, transparent: true, opacity: 0.94, side: THREE.DoubleSide });
  const matWingEdge = new THREE.MeshBasicMaterial({ color: 0xffc7a2, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
  const eyeMat = new THREE.MeshBasicMaterial({ map: getAnimeEyeTexture('aetherjet', true) });

  // Sleek aerodynamic dragon torso
  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.46, 16, 14), matTeal);
  torso.scale.set(0.84, 0.78, 1.95);
  torso.position.set(0, 1.05, -0.05);
  const belly = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.42, 14, 12), matBelly);
  belly.scale.set(0.72, 0.56, 1.72);
  belly.position.set(0, 0.88, -0.02);

  // Curved dark-navy aero mantle cowl across back with 4 fiery orange nodes
  const mantle = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.46, 0.62, 0.95, 14, 1, true, -Math.PI * 0.55, Math.PI * 1.1), matNavy);
  mantle.rotation.z = Math.PI * 0.5;
  mantle.rotation.y = Math.PI * 0.5;
  mantle.position.set(0, 1.46, -0.05);
  [-0.36, 0.36].forEach((sx) => {
    [-0.18, 0.22].forEach((sz) => {
      const node = addWithOutline(bodyPivot, new THREE.OctahedronGeometry(0.095, 0), matOrange);
      node.position.set(sx, 1.48, sz);
    });
  });

  // Heavy clawed armored forearms with red-orange bands
  const makeForearm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.38, 0.96, 0.52);
    const upper = addWithOutline(arm, new THREE.CylinderGeometry(0.11, 0.14, 0.48, 10), matTeal);
    upper.position.set(side * 0.08, -0.14, 0.16);
    upper.rotation.x = 0.62;
    const gauntlet = addWithOutline(arm, new THREE.CylinderGeometry(0.15, 0.13, 0.42, 12), matDarkTeal);
    gauntlet.position.set(side * 0.1, -0.28, 0.42);
    gauntlet.rotation.x = 1.05;
    const band = addWithOutline(arm, new THREE.TorusGeometry(0.145, 0.032, 8, 16), matOrange);
    band.position.set(side * 0.1, -0.24, 0.36);
    band.rotation.x = Math.PI * 0.5 + 0.5;
    [-0.06, 0.06].forEach((cx) => {
      const claw = addWithOutline(arm, new THREE.ConeGeometry(0.048, 0.28, 6), matWhite);
      claw.position.set(side * 0.1 + cx, -0.36, 0.68);
      claw.rotation.x = 1.25;
    });
    bodyPivot.add(arm);
    return arm;
  };
  const leftArm = makeForearm(-1);
  const rightArm = makeForearm(1);

  // Hind legs with circular dark-navy jet-pod thrusters glowing fiery orange
  const legs = [-0.46, 0.46].map((lx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.88, -0.45);
    const hip = addWithOutline(leg, new THREE.CylinderGeometry(0.28, 0.28, 0.24, 16), matTeal);
    hip.rotation.z = Math.PI * 0.5;
    const pod = addWithOutline(leg, new THREE.CylinderGeometry(0.22, 0.22, 0.28, 14), matNavy);
    pod.rotation.z = Math.PI * 0.5;
    pod.position.set(Math.sign(lx) * 0.06, 0, 0);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.31, 12), matOrange);
    core.rotation.z = Math.PI * 0.5;
    core.position.set(Math.sign(lx) * 0.07, 0, 0);
    leg.add(core);
    const foot = addWithOutline(leg, new THREE.ConeGeometry(0.12, 0.42, 8), matDarkTeal);
    foot.position.set(0, -0.28, 0.14);
    foot.rotation.x = Math.PI * 0.72;
    const talon = addWithOutline(leg, new THREE.ConeGeometry(0.075, 0.24, 6), matWhite);
    talon.position.set(0, -0.42, 0.26);
    talon.rotation.x = 1.2;
    bodyPivot.add(leg);
    return leg;
  });

  // Glowing chest prism reactor core for unmistakable titan silhouette
  const chestCoreMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const chestCoreRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 8, 20), matOrange);
  chestCoreRing.position.set(0, 1.02, 0.82);
  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), chestCoreMat);
  chestCore.position.set(0, 1.02, 0.82);
  bodyPivot.add(chestCoreRing, chestCore);

  // Sculpted Dragon Head: armored cranium, sharp hinged jaw with glowing energy maw, visor brow ridges & fierce layered prism eyes!
  headPivot.position.set(0, 1.56, 0.96);
  const neck = addWithOutline(headPivot, new THREE.CylinderGeometry(0.2, 0.3, 0.78, 12), matTeal);
  neck.position.set(0, -0.2, -0.2);
  neck.rotation.x = 0.56;
  const neckPlate = addWithOutline(headPivot, new THREE.BoxGeometry(0.22, 0.44, 0.1), matNavy);
  neckPlate.position.set(0, -0.18, 0.04);
  neckPlate.rotation.x = 0.56;

  // Armored upper skull & sharp angular snout
  const skull = addWithOutline(headPivot, new THREE.SphereGeometry(0.28, 16, 14), matTeal);
  skull.scale.set(1.06, 0.86, 1.24);
  skull.position.set(0, 0.06, 0.02);

  const upperJaw = addWithOutline(headPivot, new THREE.ConeGeometry(0.21, 0.68, 8), matTeal);
  upperJaw.scale.set(1.05, 0.62, 1.18);
  upperJaw.rotation.x = Math.PI * 0.5;
  upperJaw.position.set(0, 0.04, 0.42);

  const lowerJaw = addWithOutline(headPivot, new THREE.BoxGeometry(0.22, 0.09, 0.46), matBelly);
  lowerJaw.position.set(0, -0.09, 0.32);
  lowerJaw.rotation.x = 0.16;

  const mawGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.045, 0.36),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  mawGlow.position.set(0, -0.035, 0.34);
  headPivot.add(mawGlow);

  // Dark-navy visor helmet + sharp forehead crest blade
  const helmet = addWithOutline(headPivot, new THREE.SphereGeometry(0.295, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), matNavy);
  helmet.scale.set(1.04, 0.9, 1.36);
  helmet.position.set(0, 0.11, 0.02);
  const crestFin = addWithOutline(headPivot, new THREE.ConeGeometry(0.065, 0.42, 6), matOrange);
  crestFin.position.set(0, 0.3, 0.16);
  crestFin.rotation.x = -0.78;
  const matEyeCrimson = new THREE.MeshBasicMaterial({ color: 0xff2b55 });
  const matEyeCyanRim = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });

  [-1, 1].forEach((s) => {
    // Fierce angled armored brow visor ridge
    const brow = addWithOutline(headPivot, new THREE.BoxGeometry(0.18, 0.048, 0.2), matNavy);
    brow.position.set(s * 0.17, 0.135, 0.24);
    brow.rotation.set(0.18, s * 0.48, -s * 0.28);

    // Layered luminous dragon eye (cyan outer glow + crisp anime eye + blazing crimson core!)
    const eyeGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.135), matEyeCyanRim);
    eyeGlow.position.set(s * 0.168, 0.055, 0.275);
    eyeGlow.rotation.y = s * 0.52;
    headPivot.add(eyeGlow);

    const eye = new THREE.Mesh(new THREE.PlaneGeometry(0.145, 0.115), eyeMat);
    eye.position.set(s * 0.174, 0.055, 0.283);
    eye.rotation.y = s * 0.52;
    headPivot.add(eye);

    const pupilDot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.065, 0.015), matEyeCrimson);
    pupilDot.position.set(s * 0.182, 0.055, 0.288);
    pupilDot.rotation.y = s * 0.52;
    headPivot.add(pupilDot);

    // Crisp side fangs framing the glowing jaw
    const fang = addWithOutline(headPivot, new THREE.ConeGeometry(0.028, 0.14, 5), matWhite);
    fang.position.set(s * 0.09, -0.04, 0.48);
    fang.rotation.x = Math.PI + 0.12;

    // Swept multi-segment navy horns with glowing plasma collar rings
    const horn = addWithOutline(headPivot, new THREE.ConeGeometry(0.075, 0.88, 8), matNavy);
    horn.position.set(s * 0.2, 0.36, -0.28);
    horn.rotation.x = -0.84;
    horn.rotation.z = -s * 0.25;
    const hBand = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.06, 0.18, 8), matOrange);
    hBand.position.set(s * 0.25, 0.54, -0.52);
    hBand.rotation.x = -0.84;
    hBand.rotation.z = -s * 0.25;
    const hRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 6, 14), chestCoreMat);
    hRing.position.set(s * 0.21, 0.39, -0.32);
    hRing.rotation.x = 0.72;
    headPivot.add(hBand, hRing);

    // Sleek glowing chin whiskers
    const whisker = addWithOutline(headPivot, new THREE.ConeGeometry(0.032, 0.38, 6), matTeal);
    whisker.position.set(s * 0.135, -0.15, 0.2);
    whisker.rotation.x = Math.PI + 0.22;
  });

  // 4 HUGE floating diamond crystal energy wings (glowing hot magenta core + warm peach rim!)
  const makeDiamondWingBlade = (w: number, h: number) => {
    const grp = new THREE.Group();
    const outerShape = new THREE.Shape();
    outerShape.moveTo(0, 0);
    outerShape.lineTo(w * 0.52, h * 0.42);
    outerShape.lineTo(0, h);
    outerShape.lineTo(-w * 0.48, h * 0.42);
    outerShape.closePath();
    const outerMesh = new THREE.Mesh(new THREE.ShapeGeometry(outerShape), matWingEdge);
    grp.add(outerMesh);

    const innerShape = new THREE.Shape();
    innerShape.moveTo(0, h * 0.08);
    innerShape.lineTo(w * 0.36, h * 0.42);
    innerShape.lineTo(0, h * 0.88);
    innerShape.lineTo(-w * 0.34, h * 0.42);
    innerShape.closePath();
    const innerMesh = new THREE.Mesh(new THREE.ShapeGeometry(innerShape), matWingPink);
    innerMesh.position.z = 0.015;
    grp.add(innerMesh);
    const innerBack = innerMesh.clone();
    innerBack.position.z = -0.015;
    grp.add(innerBack);
    return grp;
  };

  const makeWingPair = (side: number) => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.36, 1.56, -0.08);
    // Upper tall diamond wing blade
    const wHigh = makeDiamondWingBlade(0.68, 1.68);
    wHigh.position.set(side * 0.38, 0.18, -0.08);
    wHigh.rotation.z = -side * 0.58;
    wHigh.rotation.y = side * 0.35;
    wing.add(wHigh);
    // Lower sweeping diamond wing blade
    const wLow = makeDiamondWingBlade(0.56, 1.46);
    wLow.position.set(side * 0.46, -0.05, -0.34);
    wLow.rotation.z = -side * 1.12;
    wLow.rotation.y = side * 0.25;
    wing.add(wLow);
    bodyPivot.add(wing);
    return wing;
  };
  const leftWing = makeWingPair(-1);
  const rightWing = makeWingPair(1);

  // Segmented cyan-white tail ending in crescent blade fin
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.0, -0.92);
  const tail = addWithOutline(tailPivot, new THREE.ConeGeometry(0.24, 1.55, 10), matTeal);
  tail.rotation.x = -Math.PI * 0.5;
  tail.position.set(0, 0, -0.76);
  const ring1 = addWithOutline(tailPivot, new THREE.CylinderGeometry(0.155, 0.175, 0.12, 10), matWhite);
  ring1.rotation.x = Math.PI * 0.5;
  ring1.position.set(0, 0, -0.58);
  const ring2 = addWithOutline(tailPivot, new THREE.CylinderGeometry(0.085, 0.1, 0.12, 10), matWhite);
  ring2.rotation.x = Math.PI * 0.5;
  ring2.position.set(0, 0, -1.08);
  const finTop = addWithOutline(tailPivot, new THREE.ConeGeometry(0.12, 0.58, 6), matDarkTeal);
  finTop.position.set(0, 0.28, -1.42);
  finTop.rotation.x = -0.5;
  const finBot = addWithOutline(tailPivot, new THREE.ConeGeometry(0.12, 0.58, 6), matDarkTeal);
  finBot.position.set(0, -0.28, -1.42);
  finBot.rotation.x = Math.PI + 0.5;
  bodyPivot.add(tailPivot);

  if (isAlpha) {
    const aura = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.036, 8, 28),
      matWingPink
    );
    aura.rotation.x = Math.PI * 0.5;
    aura.position.set(0, 0.18, 0);
    bodyPivot.add(aura);
  }

  return {
    legs,
    leftArm,
    rightArm,
    leftWing,
    rightWing,
    tailPivot,
    eyeMat,
    rigKind: 'sky_dragon',
    currentExpr: 'fierce' as PalExpression,
  };
}

export function createPalVisualRig(
  speciesId: PalSpeciesId,
  isAlpha = false,
  stars = 1,
  level = 1,
  fusionColorHex?: string,
  fusionStyleId?: string
): PalVisualRig {
  const spec = PAL_SPECIES[speciesId];
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const headPivot = new THREE.Group();
  bodyPivot.add(headPivot);
  root.add(bodyPivot);

  if (!SHARED_SHADOW_GEO) {
    SHARED_SHADOW_GEO = new THREE.PlaneGeometry(1.75, 1.75);
    SHARED_SHADOW_GEO.userData.sharedGeo = true;
  }
  if (!SHARED_SHADOW_MAT) {
    SHARED_SHADOW_MAT = new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
    });
    SHARED_SHADOW_MAT.userData.sharedResource = true;
  }
  const shadowPlane = new THREE.Mesh(SHARED_SHADOW_GEO, SHARED_SHADOW_MAT);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  let built: Partial<PalVisualRig> = {};
  switch (speciesId) {
    case 'kingpaca':
      built = buildKingpacaVariant(bodyPivot, headPivot, isAlpha, false);
      break;
    case 'kingpaca_cryst':
      built = buildKingpacaVariant(bodyPivot, headPivot, isAlpha, true);
      break;
    case 'eikthyrdeer':
      built = buildEikthyrdeer(bodyPivot, headPivot, isAlpha);
      break;
    case 'fenglope':
      built = buildFenglope(bodyPivot, headPivot, isAlpha);
      break;
    case 'gorirat':
      built = buildGorirat(bodyPivot, headPivot, isAlpha);
      break;
    case 'lamball':
      built = buildLamball(bodyPivot, headPivot, isAlpha);
      break;
    case 'fuack':
    case 'fuack_ignis':
      built = buildFuackFamily(bodyPivot, headPivot, speciesId, isAlpha);
      break;
    case 'foxparks':
    case 'rooby':
    case 'vixy':
    case 'nox':
    case 'cremis':
      built = buildFoxparksFamily(bodyPivot, headPivot, speciesId, isAlpha);
      break;
    case 'tanzee':
    case 'tanzee_ignis':
      built = buildTanzeeFamily(bodyPivot, headPivot, speciesId, isAlpha);
      break;
    case 'red_slime':
    case 'blue_slime':
    case 'green_slime':
    case 'purple_slime':
    case 'illuminant_slime':
    case 'rainbow_slime':
    case 'gumoss':
      built = buildSlime(bodyPivot, headPivot, speciesId, isAlpha);
      break;
    case 'demon_eye':
    case 'eye_of_cthulhu':
      built = buildEyeEntity(bodyPivot, headPivot, speciesId, isAlpha);
      break;
    case 'enchanted_sword':
      built = buildEnchantedSword(bodyPivot, headPivot);
      break;
    case 'pengullet':
    case 'pengullet_lux':
    case 'penking':
    case 'penking_lux':
      built = buildPenguinFamily(bodyPivot, headPivot, speciesId, isAlpha);
      break;
    case 'jolthog':
    case 'jolthog_cryst':
      built = buildHedgehogFamily(bodyPivot, headPivot, speciesId, isAlpha);
      break;
    case 'sibelyx':
    case 'sibelyx_primo':
      built = buildSibelyxFamily(bodyPivot, headPivot, speciesId, isAlpha);
      break;
    case 'lapure':
      built = buildLapure(bodyPivot, headPivot, isAlpha);
      break;
    case 'anubis':
      built = buildAnubis(bodyPivot, headPivot, isAlpha);
      break;
    case 'grizzbolt':
      built = buildGrizzbolt(bodyPivot, headPivot, isAlpha);
      break;
    case 'mossanda_lux':
      built = buildMossandaLux(bodyPivot, headPivot, isAlpha);
      break;
    case 'mammorest':
      built = buildMammorest(bodyPivot, headPivot, isAlpha);
      break;
    case 'daedream':
      built = buildDaedream(bodyPivot, headPivot, isAlpha);
      break;
    case 'dinossom':
      built = buildDinossom(bodyPivot, headPivot, isAlpha);
      break;
    case 'ragnahawk':
      built = buildRagnahawk(bodyPivot, headPivot, isAlpha);
      break;
    case 'jormuntide':
    case 'azurobe':
      built = buildJormuntide(bodyPivot, headPivot, isAlpha);
      break;
    case 'jormuntide_ignis':
      built = buildJormuntideIgnis(bodyPivot, headPivot, isAlpha);
      break;
    case 'blazamut':
    case 'reptyro':
      built = buildBlazamut(bodyPivot, headPivot, isAlpha);
      break;
    case 'selyne':
    case 'lunaris':
      built = buildSelyne(bodyPivot, headPivot, isAlpha);
      break;
    case 'knocklem':
    case 'astegon':
      built = buildKnocklem(bodyPivot, headPivot, isAlpha);
      break;
    case 'shadow_cat':
    case 'direhowl':
    case 'kitsun':
      built = buildShadowCat(bodyPivot, headPivot, isAlpha);
      break;
    case 'sky_dragon':
    case 'jetragon':
      built = buildSkyDragon(bodyPivot, headPivot, isAlpha);
      break;
    case 'quivern':
      built = buildQuivernSnow(bodyPivot, headPivot, isAlpha);
      break;
    case 'frost_whale':
      built = buildFrostWhale(bodyPivot, headPivot, isAlpha);
      break;
    case 'frost_shadowbeak':
      built = buildFrostShadowbeak(bodyPivot, headPivot, isAlpha);
      break;
    case 'reindrix_frost':
      built = buildReindrixFrost(bodyPivot, headPivot, isAlpha);
      break;
    case 'cryolinx_frost':
      built = buildCryolinxFrost(bodyPivot, headPivot, isAlpha);
      break;
    case 'chillet_frost':
      built = buildChilletFrost(bodyPivot, headPivot, isAlpha);
      break;
    case 'pyrohex':
      built = buildPyrohex(bodyPivot, headPivot, isAlpha);
      break;
    case 'aetherjet':
      built = buildAetherjet(bodyPivot, headPivot, isAlpha);
      break;
    case 'gloopie':
      built = buildGloopie(bodyPivot, headPivot, isAlpha);
      break;
    case 'vanwyrm':
      built = buildVanwyrm(bodyPivot, headPivot, isAlpha);
      break;
    case 'beakon':
      built = buildBeakon(bodyPivot, headPivot, isAlpha);
      break;
    case 'lifmunk':
      built = buildLifmunk(bodyPivot, headPivot, isAlpha);
      break;
    default:
      built = buildArchetypePal(bodyPivot, headPivot, speciesId, isAlpha);
      break;
  }

  // Soft nocturnal glow aura mesh (zero PointLight shader recompiles!)
  if (spec.nocturnal || speciesId === 'shadow_cat' || speciesId === 'gloopie' || speciesId === 'daedream') {
    const glowHex =
      speciesId === 'shadow_cat'
        ? '#10b981'
        : speciesId === 'gloopie'
        ? '#a855f7'
        : spec.accentColor || '#c084fc';
    const nightHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.72, 20),
      new THREE.MeshBasicMaterial({
        color: glowHex,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    nightHalo.rotation.x = -Math.PI / 2;
    nightHalo.position.set(0, 0.12, 0);
    bodyPivot.add(nightHalo);
  }

  let auraRing: THREE.Mesh | undefined;
  if (isAlpha || stars >= 2) {
    const auraColor = isAlpha ? 0xef4444 : stars >= 4 ? 0xfacc15 : 0x38bdf8;
    auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.78, 0.96, 28),
      new THREE.MeshBasicMaterial({
        color: auraColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: isAlpha ? 0.65 : 0.45,
        depthWrite: false,
      })
    );
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.05;
    root.add(auraRing);
  }

  // Spinning Electric Stun Halo above head (hidden until stunned)
  const stunHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.04, 8, 20),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  stunHalo.rotation.x = Math.PI / 2;
  stunHalo.position.set(0, 0.56, 0);
  stunHalo.visible = false;
  headPivot.add(stunHalo);

  if (isAlpha) {
    const crown = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      makeToon('#fbbf24', '#ef4444', 0.6)
    );
    crown.position.set(
      0,
      speciesId === 'kingpaca' ? 0.94 : speciesId === 'eikthyrdeer' ? 1.48 : speciesId === 'gorirat' ? 0.92 : 0.56,
      0
    );
    headPivot.add(crown);
  }

  const evo = attachSkillEvolutionForm(bodyPivot, headPivot, root, speciesId);
  const starBoost = 1 + (stars - 1) * 0.09;
  const levelScale = 1 + Math.min(0.75, Math.max(0, level - 1) * 0.016);
  const baseScale = spec.scale * (isAlpha ? 1.65 : 1.0) * starBoost * levelScale;
  root.scale.setScalar(baseScale);

  // Visible Arctic Cold Suit Harness & Fur Scarf (shown for non-Ice Pals when Pal Cold Suit is crafted!)
  const coldSuitGroup = new THREE.Group();
  coldSuitGroup.visible = false;
  const parkaMat = makeToon('#dc2626');
  const furTrimMat = makeToon('#f8fafc');
  const claspMat = makeToon('#f59e0b', '#fbbf24', 0.55);
  const wrapBand = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.12, 8, 18), parkaMat);
  wrapBand.rotation.x = Math.PI * 0.5;
  wrapBand.position.set(0, 0.62, 0.08);
  const scarfTrim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.09, 8, 18), furTrimMat);
  scarfTrim.rotation.x = Math.PI * 0.48;
  scarfTrim.position.set(0, 0.92, 0.18);
  const cloakBack = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.72), parkaMat);
  cloakBack.position.set(0, 0.68, -0.06);
  const warmClasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), claspMat);
  warmClasp.position.set(0, 0.88, 0.58);
  coldSuitGroup.add(wrapBand, scarfTrim, cloakBack, warmClasp);
  bodyPivot.add(coldSuitGroup);

  // Translucent Faceted Ice Crystal Freeze Block Cage (visible whenever target is FROZEN!)
  const freezeIceCage = new THREE.Group();
  freezeIceCage.visible = false;
  const iceBlockMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.48,
    roughness: 0.08,
    metalness: 0.25,
    depthWrite: false,
  });
  const iceMain = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.95, 1.55), iceBlockMat);
  iceMain.position.set(0, 0.96, 0);
  const iceCrystalA = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 5), iceBlockMat);
  iceCrystalA.position.set(0.58, 1.65, 0.42);
  iceCrystalA.rotation.set(0.3, 0, -0.42);
  const iceCrystalB = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 5), iceBlockMat);
  iceCrystalB.position.set(-0.56, 1.58, -0.35);
  iceCrystalB.rotation.set(-0.25, 0, 0.4);
  const iceBaseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.32, 16),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false })
  );
  iceBaseRing.rotation.x = -Math.PI * 0.5;
  iceBaseRing.position.y = 0.08;
  freezeIceCage.add(iceMain, iceCrystalA, iceCrystalB, iceBaseRing);
  root.add(freezeIceCage);

  const builtRig: PalVisualRig = {
    root,
    bodyPivot,
    headPivot,
    leftArm: built.leftArm,
    rightArm: built.rightArm,
    leftWing: built.leftWing,
    rightWing: built.rightWing,
    tailPivot: built.tailPivot,
    billLowerPivot: built.billLowerPivot,
    cryTears: built.cryTears,
    blushCheeks: built.blushCheeks,
    skillFormGroup: evo.skillFormGroup,
    skillTierBadges: evo.skillTierBadges,
    skillFormAura: evo.skillFormAura,
    legs: built.legs || [],
    serpentSegments: built.serpentSegments,
    auraRing,
    stunHalo,
    eyeMat: built.eyeMat,
    mouthStates: built.mouthStates,
    currentExpr: built.currentExpr ?? 'idle',
    speciesId,
    rigKind: built.rigKind,
    baseScale,
    level,
    isAlpha,
    coldSuitGroup,
    freezeIceCage,
  };
  if (fusionColorHex) {
    applyFusionTintToRig(builtRig, fusionColorHex, fusionStyleId);
  }
  return builtRig;
}

export function setPalColdSuit(rig: PalVisualRig, active: boolean) {
  if (rig.coldSuitGroup) rig.coldSuitGroup.visible = active;
}

export function setPalFreezeCage(rig: PalVisualRig, frozen: boolean, time = 0) {
  if (!rig.freezeIceCage) return;
  rig.freezeIceCage.visible = frozen;
  if (frozen) {
    // Struggling tremor while trapped inside the solid ice block!
    rig.bodyPivot.rotation.z = Math.sin(time * 34) * 0.07;
    rig.freezeIceCage.rotation.y = Math.sin(time * 8) * 0.03;
  }
}

// =========================================================================
// 6 NEW UPLOADED IMAGE PROCEDURAL 3D SNOW BOSSES (Faithful Silhouettes!)
// =========================================================================

/** Image 1: Azure Leviathan (Cyan frost whale dragon with golden-brown crown & wing antlers) */
function buildFrostWhale(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matCyan = makeToon('#0d9488');
  const matBright = makeToon('#2dd4bf', '#14b8a6', 0.14);
  const matBelly = makeToon('#f0f9ff');
  const matBronze = makeToon('#78350f');
  const matGold = makeToon('#d97706', '#f59e0b', 0.25);
  const matGlow = makeToon('#e0f2fe', '#38bdf8', 0.85);

  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.95, 16, 14), matCyan);
  torso.scale.set(0.92, 0.72, 1.85);
  torso.position.set(0, 1.15, 0);
  const belly = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.84, 14, 12), matBelly);
  belly.scale.set(0.82, 0.45, 1.65);
  belly.position.set(0, 0.86, 0.05);

  // Head + glowing forehead crown gem
  headPivot.position.set(0, 1.25, 1.38);
  const head = addWithOutline(headPivot, new THREE.SphereGeometry(0.76, 14, 12), matCyan);
  head.scale.set(0.95, 0.68, 1.18);
  const snout = addWithOutline(headPivot, new THREE.SphereGeometry(0.58, 12, 10), matBelly);
  snout.scale.set(0.88, 0.32, 0.95);
  snout.position.set(0, -0.18, 0.32);
  const crown = addWithOutline(headPivot, new THREE.BoxGeometry(0.88, 0.18, 0.56), matBronze);
  crown.position.set(0, 0.42, 0.26);
  crown.rotation.x = 0.24;
  const gem = addWithOutline(headPivot, new THREE.OctahedronGeometry(0.18, 0), matGlow);
  gem.position.set(0, 0.58, 0.34);

  // Towering curved golden-brown side antler crests (Image 1 silhouette!)
  [-1, 1].forEach((side) => {
    const antler = addWithOutline(headPivot, new THREE.CylinderGeometry(0.06, 0.14, 2.25, 7), matBronze);
    antler.position.set(side * 0.72, 0.72, -0.25);
    antler.rotation.set(-0.55, 0, -side * 0.48);
    const prong = addWithOutline(headPivot, new THREE.ConeGeometry(0.08, 0.95, 6), matGold);
    prong.position.set(side * 1.15, 1.18, -0.55);
    prong.rotation.set(-0.4, 0, -side * 0.65);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 1.35), matGlow);
    stripe.position.set(side * 0.66, 0.15, -0.1);
    headPivot.add(stripe);
  });

  const eyeMat = attachAnimeEyes(headPivot, 'frost_whale', isAlpha, 0.55, 0.46, 0.08, 0.42, 0.26);

  // Giant wing-like sweeping flippers with glowing cyan markings
  const leftWing = new THREE.Group();
  leftWing.position.set(-0.78, 0.95, 0.28);
  const finL = addWithOutline(leftWing, new THREE.BoxGeometry(2.15, 0.14, 0.92), matBright);
  finL.position.set(-1.02, -0.12, -0.18);
  finL.rotation.set(0.12, 0.26, 0.18);
  const glowL = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.17, 0.12), matGlow);
  glowL.position.set(-0.98, -0.12, -0.12);
  leftWing.add(glowL);
  bodyPivot.add(leftWing);

  const rightWing = new THREE.Group();
  rightWing.position.set(0.78, 0.95, 0.28);
  const finR = addWithOutline(rightWing, new THREE.BoxGeometry(2.15, 0.14, 0.92), matBright);
  finR.position.set(1.02, -0.12, -0.18);
  finR.rotation.set(0.12, -0.26, -0.18);
  const glowR = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.17, 0.12), matGlow);
  glowR.position.set(0.98, -0.12, -0.12);
  rightWing.add(glowR);
  bodyPivot.add(rightWing);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.08, -1.62);
  const tailBody = addWithOutline(tailPivot, new THREE.ConeGeometry(0.42, 1.65, 10), matCyan);
  tailBody.rotation.x = -Math.PI * 0.5;
  tailBody.position.z = -0.82;
  const fluke = addWithOutline(tailPivot, new THREE.BoxGeometry(1.72, 0.12, 0.68), matBright);
  fluke.position.set(0, 0, -1.62);
  tailPivot.add(fluke);
  bodyPivot.add(tailPivot);

  return { leftWing, rightWing, tailPivot, eyeMat, legs: [], rigKind: 'sky_dragon' };
}

/** Image 3: Nightfrost Talon (Giant royal-blue griffin with glowing cyan tail halo ring) */
function buildFrostShadowbeak(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matIndigo = makeToon('#1e3a8a');
  const matDeep = makeToon('#0f172a');
  const matFeather = makeToon('#3b82f6', '#2563eb', 0.15);
  const matCyanGlow = makeToon('#67e8f9', '#22d3ee', 0.92);

  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.86, 14, 12), matIndigo);
  torso.scale.set(0.95, 1.15, 1.38);
  torso.position.set(0, 1.48, 0);
  const chestFluff = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.68, 12, 10), matFeather);
  chestFluff.scale.set(1.08, 0.72, 0.78);
  chestFluff.position.set(0, 1.68, 0.65);

  headPivot.position.set(0, 2.38, 0.78);
  const neck = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.28, 0.42, 0.95, 10), matIndigo);
  neck.position.set(0, 2.02, 0.56);
  neck.rotation.x = 0.28;
  const head = addWithOutline(headPivot, new THREE.SphereGeometry(0.46, 12, 10), matIndigo);
  head.scale.set(0.9, 0.92, 1.18);
  const beak = addWithOutline(headPivot, new THREE.ConeGeometry(0.18, 0.52, 6), matDeep);
  beak.rotation.x = Math.PI * 0.5;
  beak.position.set(0, -0.05, 0.58);
  const crest = addWithOutline(headPivot, new THREE.ConeGeometry(0.18, 0.65, 6), matCyanGlow);
  crest.position.set(0, 0.46, 0.02);
  crest.rotation.x = -0.35;
  const eyeMat = attachAnimeEyes(headPivot, 'frost_shadowbeak', isAlpha, 0.35, 0.28, 0.06, 0.25, 0.2);

  // Massive royal-blue feathered wings
  const buildWing = (side: -1 | 1) => {
    const wg = new THREE.Group();
    wg.position.set(side * 0.72, 1.92, 0.05);
    const upper = addWithOutline(wg, new THREE.BoxGeometry(2.35, 0.14, 1.15), matIndigo);
    upper.position.set(side * 1.15, 0.25, -0.15);
    upper.rotation.z = side * 0.24;
    const tip = addWithOutline(wg, new THREE.BoxGeometry(1.45, 0.11, 0.85), matFeather);
    tip.position.set(side * 2.45, 0.55, -0.25);
    tip.rotation.z = side * 0.38;
    bodyPivot.add(wg);
    return wg;
  };
  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);

  // Signature glowing cyan tail halo ring (Image 3!)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.18, -1.05);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.11, 10, 28), matCyanGlow);
  halo.position.set(0, 0.05, -0.22);
  tailPivot.add(halo);
  for (let i = -2; i <= 2; i++) {
    const feather = addWithOutline(tailPivot, new THREE.BoxGeometry(0.18, 0.08, 1.35), matDeep);
    feather.position.set(i * 0.24, -0.05, -0.78);
    feather.rotation.y = i * 0.14;
    tailPivot.add(feather);
  }
  bodyPivot.add(tailPivot);

  const legs: THREE.Object3D[] = [];
  [-0.4, 0.4].forEach((lx) => {
    const leg = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.14, 0.11, 0.92, 8), matDeep);
    leg.position.set(lx, 0.48, 0.1);
    legs.push(leg);
  });

  return { leftWing, rightWing, tailPivot, eyeMat, legs, rigKind: 'sky_dragon' };
}

/** Image 5: Quivern (Huge fluffy white & ice-blue winged snow dragon) */
function buildQuivernSnow(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matWhite = makeToon('#f8fafc');
  const matIceBlue = makeToon('#7dd3fc', '#38bdf8', 0.12);
  const matCloud = makeToon('#e0f2fe');

  const body = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.96, 16, 14), matWhite);
  body.scale.set(0.98, 1.18, 0.98);
  body.position.set(0, 1.12, 0);
  const belly = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.76, 14, 12), matCloud);
  belly.scale.set(0.86, 0.95, 0.56);
  belly.position.set(0, 1.02, 0.48);

  headPivot.position.set(0, 2.38, 0.24);
  const neck = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.32, 0.46, 0.65, 10), matWhite);
  neck.position.set(0, 2.02, 0.18);
  const collar = addWithOutline(bodyPivot, new THREE.TorusGeometry(0.56, 0.22, 8, 18), matCloud);
  collar.rotation.x = Math.PI * 0.5;
  collar.position.set(0, 1.88, 0.12);
  const head = addWithOutline(headPivot, new THREE.SphereGeometry(0.46, 14, 12), matWhite);
  const snout = addWithOutline(headPivot, new THREE.SphereGeometry(0.28, 12, 10), matCloud);
  snout.scale.set(1.0, 0.72, 1.18);
  snout.position.set(0, -0.08, 0.34);
  // Signature long fluffy pale-blue ears (Image 5!)
  [-1, 1].forEach((side) => {
    const ear = addWithOutline(headPivot, new THREE.SphereGeometry(0.22, 10, 10), matIceBlue);
    ear.scale.set(0.82, 2.15, 0.62);
    ear.position.set(side * 0.34, 0.68, -0.08);
    ear.rotation.z = -side * 0.28;
  });
  const eyeMat = attachAnimeEyes(headPivot, 'quivern', isAlpha, 0.38, 0.22, 0.08, 0.34, 0.2);

  // Giant sweeping angel-like white-to-ice-blue wings
  const buildWing = (side: -1 | 1) => {
    const wg = new THREE.Group();
    wg.position.set(side * 0.68, 1.65, -0.18);
    const panel = addWithOutline(wg, new THREE.BoxGeometry(2.55, 1.55, 0.18), matWhite);
    panel.position.set(side * 1.25, 0.22, -0.15);
    panel.rotation.z = side * 0.16;
    const edge = addWithOutline(wg, new THREE.BoxGeometry(2.45, 0.55, 0.2), matIceBlue);
    edge.position.set(side * 1.25, -0.45, -0.15);
    edge.rotation.z = side * 0.16;
    bodyPivot.add(wg);
    return wg;
  };
  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.72, -0.78);
  const tail = addWithOutline(tailPivot, new THREE.ConeGeometry(0.45, 1.85, 10), matWhite);
  tail.rotation.x = -Math.PI * 0.42;
  tail.position.z = -0.78;
  bodyPivot.add(tailPivot);

  const legs: THREE.Object3D[] = [];
  [-0.48, 0.48].forEach((lx) => {
    const leg = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.24, 0.2, 0.62, 10), matWhite);
    leg.position.set(lx, 0.32, 0.08);
    legs.push(leg);
  });
  return { leftWing, rightWing, tailPivot, eyeMat, legs, rigKind: 'sky_dragon' };
}

/** Image 6: Frost Deer / Reindrix (White snow stag with colossal glowing cyan crystal antlers & red eyes) */
function buildReindrixFrost(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matSnow = makeToon('#f0f9ff');
  const matIce = makeToon('#bae6fd');
  const matCrystal = makeToon('#22d3ee', '#06b6d4', 0.62);

  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.68, 14, 12), matSnow);
  torso.scale.set(0.78, 0.84, 1.48);
  torso.position.set(0, 1.18, 0);
  const chest = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.56, 12, 10), matIce);
  chest.position.set(0, 1.32, 0.62);

  const neck = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.22, 0.34, 0.92, 10), matSnow);
  neck.position.set(0, 1.82, 0.72);
  neck.rotation.x = 0.28;
  headPivot.position.set(0, 2.28, 0.92);
  const head = addWithOutline(headPivot, new THREE.SphereGeometry(0.36, 12, 10), matSnow);
  head.scale.set(0.86, 0.85, 1.24);
  const snout = addWithOutline(headPivot, new THREE.ConeGeometry(0.16, 0.42, 8), matSnow);
  snout.rotation.x = Math.PI * 0.5;
  snout.position.set(0, -0.06, 0.42);
  const nose = addWithOutline(headPivot, new THREE.SphereGeometry(0.08, 8, 8), matCrystal);
  nose.position.set(0, -0.05, 0.6);
  const eyeMat = attachAnimeEyes(headPivot, 'reindrix_frost', isAlpha, 0.28, 0.22, 0.06, 0.22, 0.16);

  // Towering branching crystalline cyan antlers (Image 6 silhouette!)
  const browCrystal = addWithOutline(headPivot, new THREE.ConeGeometry(0.16, 0.78, 5), matCrystal);
  browCrystal.position.set(0, 0.56, 0.12);
  browCrystal.rotation.x = 0.22;
  [-1, 1].forEach((side) => {
    const mainBeam = addWithOutline(headPivot, new THREE.CylinderGeometry(0.06, 0.12, 1.48, 6), matCrystal);
    mainBeam.position.set(side * 0.48, 0.82, -0.1);
    mainBeam.rotation.set(-0.22, 0, -side * 0.52);
    const branch1 = addWithOutline(headPivot, new THREE.ConeGeometry(0.07, 0.78, 5), matCrystal);
    branch1.position.set(side * 0.88, 1.15, -0.18);
    branch1.rotation.set(0.15, 0, -side * 0.35);
    const branch2 = addWithOutline(headPivot, new THREE.ConeGeometry(0.06, 0.62, 5), matCrystal);
    branch2.position.set(side * 0.64, 1.32, 0.05);
    branch2.rotation.set(0.35, 0, -side * 0.12);
  });

  const legs: THREE.Object3D[] = [];
  [
    [-0.36, 0.64],
    [0.36, 0.64],
    [-0.36, -0.68],
    [0.36, -0.68],
  ].forEach(([lx, lz]) => {
    const leg = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.11, 0.08, 1.05, 8), matSnow);
    leg.position.set(lx, 0.52, lz);
    const hoof = addWithOutline(leg, new THREE.CylinderGeometry(0.09, 0.1, 0.16, 8), matCrystal);
    hoof.position.y = -0.48;
    legs.push(leg);
  });

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.24, -0.96);
  const tail = addWithOutline(tailPivot, new THREE.ConeGeometry(0.16, 0.46, 8), matIce);
  tail.rotation.x = -0.95;
  bodyPivot.add(tailPivot);

  return { tailPivot, eyeMat, legs, rigKind: 'fenglope' };
}

/** Image 7: Cryolinx Beast (Grey/white armored snow lynx-dragon with cyan crystal horns & yellow eyes) */
function buildCryolinxFrost(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matSlate = makeToon('#4b5563');
  const matWhite = makeToon('#e5e7eb');
  const matCrystal = makeToon('#22d3ee', '#06b6d4', 0.58);

  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.86, 14, 12), matSlate);
  torso.scale.set(0.95, 0.88, 1.45);
  torso.position.set(0, 1.16, 0);
  const belly = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.7, 12, 10), matWhite);
  belly.scale.set(0.82, 0.55, 1.2);
  belly.position.set(0, 0.85, 0.12);
  // Glowing dorsal crystal spines down the back!
  for (let i = 0; i < 4; i++) {
    const spine = addWithOutline(bodyPivot, new THREE.ConeGeometry(0.14, 0.62 - i * 0.08, 5), matCrystal);
    spine.position.set(0, 1.88 - i * 0.06, 0.45 - i * 0.42);
    spine.rotation.x = -0.45;
  }

  headPivot.position.set(0, 1.62, 1.02);
  const head = addWithOutline(headPivot, new THREE.SphereGeometry(0.56, 14, 12), matSlate);
  head.scale.set(1.05, 0.86, 1.15);
  const jaw = addWithOutline(headPivot, new THREE.SphereGeometry(0.38, 10, 10), matWhite);
  jaw.scale.set(0.92, 0.46, 0.92);
  jaw.position.set(0, -0.22, 0.25);
  // Layered cyan crystal horns & cheek armor spikes (Image 7!)
  [-1, 1].forEach((side) => {
    const browHorn = addWithOutline(headPivot, new THREE.ConeGeometry(0.16, 1.05, 5), matCrystal);
    browHorn.position.set(side * 0.44, 0.58, -0.18);
    browHorn.rotation.set(-0.55, 0, -side * 0.35);
    const cheekSpike = addWithOutline(headPivot, new THREE.ConeGeometry(0.12, 0.72, 5), matCrystal);
    cheekSpike.position.set(side * 0.58, -0.04, 0.06);
    cheekSpike.rotation.set(0.1, 0, -side * 1.18);
  });
  const eyeMat = attachAnimeEyes(headPivot, 'cryolinx_frost', isAlpha, 0.42, 0.3, 0.04, 0.38, 0.22);

  const legs: THREE.Object3D[] = [];
  [
    [-0.52, 0.68],
    [0.52, 0.68],
    [-0.52, -0.68],
    [0.52, -0.68],
  ].forEach(([lx, lz]) => {
    const leg = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.22, 0.16, 0.92, 8), matWhite);
    leg.position.set(lx, 0.46, lz);
    const claw = addWithOutline(leg, new THREE.BoxGeometry(0.28, 0.14, 0.28), matCrystal);
    claw.position.set(0, -0.44, 0.1);
    legs.push(leg);
  });

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.24, -1.16);
  const tail = addWithOutline(tailPivot, new THREE.ConeGeometry(0.2, 1.38, 7), matSlate);
  tail.rotation.x = -1.15;
  tail.position.set(0, 0.28, -0.52);
  bodyPivot.add(tailPivot);

  return { tailPivot, eyeMat, legs, rigKind: 'fenglope' };
}

/** Image 8: Chillet (Cute light-blue & white snow ferret-dragon with zigzag dark-blue ears) */
function buildChilletFrost(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matSky = makeToon('#7dd3fc');
  const matCream = makeToon('#f8fafc');
  const matNavy = makeToon('#1e40af');

  const body = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.62, 14, 12), matSky);
  body.scale.set(0.84, 0.72, 1.72);
  body.position.set(0, 0.68, 0);
  const belly = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.52, 12, 10), matCream);
  belly.scale.set(0.76, 0.45, 1.56);
  belly.position.set(0, 0.48, 0.08);

  const neck = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.24, 0.34, 0.78, 12), matSky);
  neck.position.set(0, 1.05, 0.78);
  neck.rotation.x = 0.22;
  const chestCream = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.26, 10, 10), matCream);
  chestCream.scale.set(0.85, 1.45, 0.55);
  chestCream.position.set(0, 0.98, 0.98);

  headPivot.position.set(0, 1.48, 0.96);
  const head = addWithOutline(headPivot, new THREE.SphereGeometry(0.42, 14, 12), matSky);
  head.scale.set(1.02, 0.88, 1.05);
  const muzzle = addWithOutline(headPivot, new THREE.SphereGeometry(0.26, 10, 10), matCream);
  muzzle.scale.set(1.12, 0.62, 0.95);
  muzzle.position.set(0, -0.14, 0.28);
  // Signature dark-blue tipped zigzag ears + cheek tufts (Image 8!)
  [-1, 1].forEach((side) => {
    const ear = addWithOutline(headPivot, new THREE.SphereGeometry(0.18, 10, 10), matSky);
    ear.scale.set(0.75, 1.82, 0.45);
    ear.position.set(side * 0.32, 0.52, -0.05);
    ear.rotation.z = -side * 0.38;
    const earTip = addWithOutline(headPivot, new THREE.ConeGeometry(0.12, 0.32, 6), matNavy);
    earTip.position.set(side * 0.42, 0.78, -0.05);
    earTip.rotation.z = -side * 0.38;
    const cheek = addWithOutline(headPivot, new THREE.ConeGeometry(0.12, 0.28, 6), matCream);
    cheek.position.set(side * 0.42, -0.06, 0.08);
    cheek.rotation.z = -side * 1.15;
  });
  const eyeMat = attachAnimeEyes(headPivot, 'chillet_frost', isAlpha, 0.36, 0.24, 0.04, 0.3, 0.22);

  const legs: THREE.Object3D[] = [];
  [
    [-0.3, 0.58],
    [0.3, 0.58],
    [-0.3, -0.58],
    [0.3, -0.58],
  ].forEach(([lx, lz]) => {
    const leg = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.12, 0.11, 0.42, 8), matSky);
    leg.position.set(lx, 0.22, lz);
    legs.push(leg);
  });

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.66, -0.96);
  const tail = addWithOutline(tailPivot, new THREE.ConeGeometry(0.28, 1.45, 10), matSky);
  tail.rotation.x = -Math.PI * 0.45;
  tail.position.z = -0.68;
  bodyPivot.add(tailPivot);

  return { tailPivot, eyeMat, legs, rigKind: 'fenglope' };
}

export function animatePalRig(
  rig: PalVisualRig,
  movingSpeed: number,
  isAttacking: boolean,
  isWorking: boolean,
  time: number,
  options?: {
    isDead?: boolean;
    isStunned?: boolean;
    isDizzy?: boolean;
    isRolling?: boolean;
    rollAngle?: number;
    isShieldPose?: boolean;
    isFleeing?: boolean;
    isCritical?: boolean;
    isSleeping?: boolean;
    insideSleepPod?: boolean;
    isEating?: boolean;
    isCrafting?: boolean;
    isChargingSkill?: boolean;
    activeSkillName?: string;
    level?: number;
    mood?: 'calm' | 'fierce' | 'playful' | 'proud' | 'sleepy';
    expression?: PalExpression;
    /** 0..1 dramatic front-legs-up Earthquake Slam progress (rear up -> slam down). */
    slamProgress?: number;
    isFlying?: boolean;
    isPerched?: boolean;
    bankAngle?: number;
    climbPitch?: number;
  }
) {
  // Update level-gated skill tier visual form + active skill power flare
  const effectiveLv = options?.level ?? rig.level ?? 1;
  const unlockedTier =
    effectiveLv >= 50 ? 6 : effectiveLv >= 40 ? 5 : effectiveLv >= 30 ? 4 : effectiveLv >= 22 ? 3 : effectiveLv >= 15 ? 2 : effectiveLv >= 7 ? 1 : 0;
  const lowerActiveSk = (options?.activeSkillName ?? '').toLowerCase();
  const activeCastTier =
    lowerActiveSk.includes('geyser') || lowerActiveSk.includes('laser') || lowerActiveSk.includes('thunder rail')
      ? 6
      : lowerActiveSk.includes('aqua burst') || lowerActiveSk.includes('lightning bolt')
      ? 5
      : lowerActiveSk.includes('bubble') || lowerActiveSk.includes('lightning strike')
      ? 4
      : lowerActiveSk.includes('ice missile') || lowerActiveSk.includes('blast punch') || lowerActiveSk.includes('tri-lightning')
      ? 3
      : lowerActiveSk.includes('hydro jet') || lowerActiveSk.includes('lightning streak')
      ? 2
      : lowerActiveSk.includes('power shot') || lowerActiveSk.includes('shockwave')
      ? 1
      : 0;
  const visibleTier = Math.max(unlockedTier, activeCastTier);
  const isPowerFormActive = Boolean(options?.isChargingSkill || activeCastTier > 0);

  if (rig.skillTierBadges) {
    rig.skillTierBadges.forEach(({ tier, group }) => {
      group.visible = tier <= visibleTier;
      if (group.visible) {
        if (tier === 4 || tier === 5) {
          group.rotation.y = time * (isPowerFormActive ? 4.8 : 1.6);
        } else if (tier === 1 || tier === 6) {
          group.rotation.z = Math.sin(time * 2.5) * 0.25;
        }
      }
    });
  }
  if (rig.skillFormAura) {
    const auraMat = rig.skillFormAura.material as THREE.MeshBasicMaterial;
    if (isPowerFormActive || visibleTier >= 1) {
      rig.skillFormAura.visible = true;
      rig.skillFormAura.rotation.z = -time * (isPowerFormActive ? 4.4 : 1.4);
      auraMat.opacity = isPowerFormActive ? 0.72 + Math.sin(time * 12) * 0.16 : 0.18 + visibleTier * 0.04;
      const pulse = isPowerFormActive ? 1.18 + Math.sin(time * 10) * 0.08 : 1 + visibleTier * 0.03;
      rig.skillFormAura.scale.setScalar(pulse);
    } else {
      rig.skillFormAura.visible = false;
    }
  }
  const spawnLvScale = 1 + Math.min(0.75, Math.max(0, (rig.level ?? 1) - 1) * 0.016);
  const curLvScale = 1 + Math.min(0.75, Math.max(0, effectiveLv - 1) * 0.016);
  const targetScale = rig.baseScale * (curLvScale / spawnLvScale) * (isPowerFormActive ? 1.12 : 1 + visibleTier * 0.02);
  rig.root.scale.setScalar(THREE.MathUtils.lerp(rig.root.scale.x, targetScale, 0.18));

  if (options?.isDead) {
    setPalRigExpression(rig, 'ko');
    rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0, 0.25);
    rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, Math.PI * 0.48, 0.2);
    rig.bodyPivot.position.y = 0.2;
    if (rig.stunHalo) rig.stunHalo.visible = false;
    return;
  }

  if (options?.isRolling) {
    setPalRigExpression(rig, 'dizzy');
    rig.bodyPivot.rotation.x = options.rollAngle ?? time * 13;
    rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, 0, 0.25);
    rig.bodyPivot.position.y = 0.52;
    rig.headPivot.rotation.x = 0;
    rig.headPivot.rotation.y = 0;
    if (rig.leftArm && rig.rightArm) {
      rig.leftArm.rotation.x = 0.9;
      rig.rightArm.rotation.x = 0.9;
    }
    rig.legs.forEach((leg) => {
      leg.rotation.x = 1.1;
    });
    if (rig.stunHalo) rig.stunHalo.visible = false;
    return;
  }

  if (options?.isFleeing) {
    setPalRigExpression(rig, options.expression ?? 'sad');
    rig.bodyPivot.rotation.x = 0.18;
    rig.bodyPivot.rotation.z = Math.sin(time * 18) * 0.12;
    rig.bodyPivot.position.y = Math.abs(Math.sin(time * 16)) * 0.14;
    rig.headPivot.rotation.y = Math.sin(time * 14) * 0.22;
    rig.headPivot.rotation.x = -0.15;
    if (rig.leftArm && rig.rightArm) {
      rig.leftArm.rotation.x = -2.4 + Math.sin(time * 22) * 0.55;
      rig.rightArm.rotation.x = -2.4 - Math.sin(time * 22) * 0.55;
    }
    rig.legs.forEach((leg, i) => {
      const sign = i % 2 === 0 ? 1 : -1;
      leg.rotation.x = Math.sin(time * 18) * 0.75 * sign;
    });
    if (rig.stunHalo) rig.stunHalo.visible = false;
    return;
  }

  if (options?.isShieldPose) {
    setPalRigExpression(rig, 'angry');
    rig.bodyPivot.rotation.x = 0.14;
    rig.bodyPivot.rotation.z = 0;
    rig.bodyPivot.position.y = 0.08 + Math.sin(time * 5) * 0.025;
    rig.headPivot.rotation.x = -0.1;
    rig.headPivot.rotation.y = 0;
    if (rig.leftArm && rig.rightArm) {
      rig.leftArm.rotation.x = -0.95;
      rig.rightArm.rotation.x = -0.95;
    }
    if (rig.stunHalo) rig.stunHalo.visible = false;
    return;
  }

  if (options?.isSleeping) {
    setPalRigExpression(rig, options.expression ?? 'sleeping');
    if (options.insideSleepPod) {
      // Tucked sitting pose inside the white glass pod so head/ears never poke outside the dome
      rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0.14, 0.18);
      rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, 0.04, 0.18);
      rig.bodyPivot.position.y = THREE.MathUtils.lerp(
        rig.bodyPivot.position.y,
        -0.28 + Math.sin(time * 1.35) * 0.018,
        0.2
      );
      rig.headPivot.rotation.x = THREE.MathUtils.lerp(
        rig.headPivot.rotation.x,
        0.58 + Math.sin(time * 1.35) * 0.032,
        0.2
      );
      rig.headPivot.rotation.y = Math.sin(time * 0.55) * 0.04;
      if (rig.leftWing && rig.rightWing) {
        rig.leftWing.rotation.z = 0.08;
        rig.rightWing.rotation.z = -0.08;
      }
      if (rig.leftArm && rig.rightArm) {
        rig.leftArm.rotation.x = 0.25;
        rig.rightArm.rotation.x = 0.25;
      }
      if (rig.stunHalo) rig.stunHalo.visible = false;
      return;
    }
    const sleepStyle = options.mood ?? 'sleepy';
    if (sleepStyle === 'playful') {
      rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0, 0.2);
      rig.bodyPivot.rotation.z = Math.sin(time * 2.2) * 0.08 + 0.15;
      rig.bodyPivot.position.y = -0.15 + Math.sin(time * 2.0) * 0.03;
      rig.headPivot.rotation.x = 0.28 + Math.sin(time * 4.5) * 0.06;
      rig.headPivot.rotation.y = Math.sin(time * 3.1) * 0.14;
    } else if (rig.rigKind === 'daedream') {
      rig.bodyPivot.rotation.x = 0.08;
      rig.bodyPivot.rotation.z = Math.sin(time * 1.2) * 0.05;
      rig.bodyPivot.position.y = 0.18 + Math.sin(time * 1.6) * 0.07;
      rig.headPivot.rotation.x = 0.24 + Math.sin(time * 1.6) * 0.04;
      rig.headPivot.rotation.y = Math.sin(time * 0.7) * 0.06;
    } else if (sleepStyle === 'proud' && (rig.rigKind === 'sibelyx' || rig.rigKind === 'eye' || rig.rigKind === 'sword')) {
      rig.bodyPivot.rotation.x = 0;
      rig.bodyPivot.rotation.z = 0;
      rig.bodyPivot.position.y = 0.16 + Math.sin(time * 1.1) * 0.05;
      rig.headPivot.rotation.x = 0.22;
      rig.headPivot.rotation.y = 0;
    } else {
      rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0, 0.2);
      rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, 0.18, 0.15);
      rig.bodyPivot.position.y = -0.18 + Math.sin(time * 1.4) * 0.025;
      rig.headPivot.rotation.x = 0.35 + Math.sin(time * 1.4) * 0.04;
      rig.headPivot.rotation.y = Math.sin(time * 0.6) * 0.05;
    }
    if (rig.leftWing && rig.rightWing) {
      rig.leftWing.rotation.z = 0.15;
      rig.rightWing.rotation.z = -0.15;
    }
    if (rig.stunHalo) rig.stunHalo.visible = false;
    return;
  }

  if (options?.isEating) {
    setPalRigExpression(rig, 'eating');
    const eatMood = options.mood ?? 'calm';
    const eatRate = eatMood === 'playful' ? 11.5 : eatMood === 'fierce' ? 14 : 7.8;
    rig.bodyPivot.rotation.x = 0.2 + Math.sin(time * eatRate) * 0.09;
    rig.bodyPivot.rotation.z = eatMood === 'playful' ? Math.sin(time * 5.4) * 0.11 : Math.sin(time * 3.8) * 0.04;
    rig.bodyPivot.position.y = Math.abs(Math.sin(time * eatRate)) * (eatMood === 'playful' ? 0.13 : 0.05);
    rig.headPivot.rotation.x = 0.44 + Math.sin(time * eatRate) * 0.26;
    rig.headPivot.rotation.y = Math.sin(time * (eatRate * 0.5)) * 0.18;
    if (rig.billLowerPivot) {
      rig.billLowerPivot.rotation.x = 0.08 + Math.abs(Math.sin(time * eatRate * 1.45)) * 0.44;
    }
    if (rig.leftArm && rig.rightArm) {
      rig.leftArm.rotation.x = -0.88 + Math.sin(time * eatRate) * 0.26;
      rig.rightArm.rotation.x = -0.88 - Math.sin(time * eatRate) * 0.26;
    }
    if (rig.tailPivot) rig.tailPivot.rotation.y = Math.sin(time * 10) * 0.45;
    if (rig.stunHalo) rig.stunHalo.visible = false;
    return;
  }

  if (options?.isCrafting) {
    setPalRigExpression(rig, 'happy');
    rig.bodyPivot.rotation.x = 0.16 + Math.sin(time * 6.2) * 0.04;
    rig.bodyPivot.rotation.z = Math.sin(time * 4.5) * 0.04;
    rig.bodyPivot.position.y = Math.abs(Math.sin(time * 8.0)) * 0.045;
    rig.headPivot.rotation.x = 0.24 + Math.sin(time * 9.5) * 0.08;
    rig.headPivot.rotation.y = Math.sin(time * 3.6) * 0.1;
    if (rig.leftArm && rig.rightArm) {
      rig.leftArm.rotation.x = -1.12 + Math.sin(time * 13.5) * 0.42;
      rig.rightArm.rotation.x = -1.12 - Math.sin(time * 13.5) * 0.42;
      rig.leftArm.rotation.y = 0.24;
      rig.rightArm.rotation.y = -0.24;
    }
    if (rig.tailPivot) rig.tailPivot.rotation.y = Math.sin(time * 6.5) * 0.28;
    if (rig.stunHalo) rig.stunHalo.visible = false;
    return;
  }

  rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0, 0.25);
  rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, 0, 0.25);

  const isDizzyOrStunned = Boolean(options?.isStunned || options?.isDizzy);
  if (isDizzyOrStunned) {
    setPalRigExpression(rig, 'dizzy');
    if (rig.stunHalo) {
      rig.stunHalo.visible = true;
      rig.stunHalo.rotation.z = time * 6.5;
    }
    rig.headPivot.rotation.y = Math.sin(time * 11) * 0.35;
    rig.headPivot.rotation.x = Math.cos(time * 9) * 0.16;
    rig.bodyPivot.rotation.z = Math.sin(time * 6) * 0.18;
    rig.bodyPivot.position.y = 0;
    return;
  }

  if (rig.stunHalo) rig.stunHalo.visible = false;

  const targetExpr: PalExpression =
    options?.expression ??
    (options?.isChargingSkill
      ? 'charging'
      : isAttacking
      ? 'angry'
      : isWorking
      ? 'happy'
      : options?.mood === 'proud'
      ? 'proud'
      : 'idle');
  setPalRigExpression(rig, targetExpr);

  const isMoving = movingSpeed > 0.35;
  const pace = isMoving ? 9.5 : options?.isCritical ? 7.2 : 2.6;

  // Reset squash-and-stretch & jitter X drift every frame
  rig.bodyPivot.scale.set(1, 1, 1);
  rig.bodyPivot.position.x = 0;

  if (rig.rigKind === 'slime') {
    const hopFreq = isMoving ? 10 : isAttacking ? 12 : 3.4;
    const wave = Math.sin(time * hopFreq);
    const hop = Math.max(0, wave);
    rig.bodyPivot.position.y = hop * (isMoving ? 0.34 : 0.14);
    const stretch = 1 + hop * 0.18 - (1 - hop) * 0.08;
    const inv = 1 / Math.sqrt(Math.max(0.65, stretch));
    rig.bodyPivot.scale.set(inv, stretch, inv);
    if (rig.auraRing) rig.auraRing.rotation.z = time * 1.1;
    animateFusionVisuals(rig, time, movingSpeed, isMoving, isAttacking, pace, options);
    return;
  }

  if (rig.rigKind === 'eye') {
    rig.bodyPivot.position.y = 0.18 + Math.sin(time * 3.2) * 0.14;
    rig.headPivot.rotation.y = Math.sin(time * 2.1) * 0.22;
    rig.headPivot.rotation.x = isAttacking ? 0.28 : Math.sin(time * 1.7) * 0.1;
    if (rig.tailPivot) rig.tailPivot.rotation.y = Math.sin(time * 7.5) * 0.25;
    if (rig.auraRing) rig.auraRing.rotation.z = time * 1.1;
    animateFusionVisuals(rig, time, movingSpeed, isMoving, isAttacking, pace, options);
    return;
  }

  if (rig.rigKind === 'sword') {
    rig.bodyPivot.position.y = 0.22 + Math.sin(time * 3.6) * 0.16;
    rig.headPivot.rotation.z = isAttacking ? Math.sin(time * 16) * 0.85 : Math.sin(time * 2.2) * 0.14;
    rig.headPivot.rotation.x = isAttacking ? 0.65 : isMoving ? 0.28 : 0.08;
    if (rig.auraRing) rig.auraRing.rotation.z = time * 1.6;
    animateFusionVisuals(rig, time, movingSpeed, isMoving, isAttacking, pace, options);
    return;
  }

  if (rig.rigKind === 'daedream') {
    const hover = Math.sin(time * (isMoving ? 5.2 : 2.8));
    rig.bodyPivot.position.y = 0.34 + hover * 0.12;
    rig.bodyPivot.rotation.x = isMoving ? 0.18 : isAttacking ? -0.16 : Math.sin(time * 1.8) * 0.04;
    rig.headPivot.rotation.y = Math.sin(time * 1.8) * 0.14;
    rig.headPivot.rotation.x = isAttacking ? -0.18 : 0.04;
    if (rig.leftArm && rig.rightArm) {
      rig.leftArm.rotation.x = isAttacking ? -1.45 : -0.35 + Math.sin(time * 3.2) * 0.16;
      rig.rightArm.rotation.x = isAttacking ? -1.45 : -0.35 - Math.sin(time * 3.2) * 0.16;
    }
    rig.legs.forEach((leg, i) => {
      leg.rotation.x = 0.22 + Math.sin(time * 3.0 + i * Math.PI) * 0.12;
    });
    if (rig.auraRing) rig.auraRing.rotation.z = time * 1.5;
    animateFusionVisuals(rig, time, movingSpeed, isMoving, isAttacking, pace, options);
    return;
  }

  if (rig.rigKind === 'sibelyx') {
    const glide = Math.sin(time * (isMoving ? 4.2 : 2.1));
    rig.bodyPivot.position.y = 0.22 + glide * 0.12;
    rig.bodyPivot.rotation.x = isMoving ? 0.14 : isAttacking ? -0.12 : 0;
    rig.headPivot.rotation.y = Math.sin(time * 1.3) * 0.14;
    if (rig.leftWing && rig.rightWing) {
      const flap = isAttacking ? Math.sin(time * 11) * 0.48 : Math.sin(time * 2.6) * 0.22;
      rig.leftWing.rotation.z = 0.12 + flap;
      rig.rightWing.rotation.z = -0.12 - flap;
    }
    if (rig.tailPivot) rig.tailPivot.rotation.z = Math.sin(time * 2.5) * 0.15;
    if (rig.auraRing) rig.auraRing.rotation.z = time * 1.2;
    return;
  }

  const mood = options?.mood ?? 'calm';
  const moodHop = mood === 'playful' && !isMoving ? Math.abs(Math.sin(time * 4.5)) * 0.08 : 0;
  const hoverBoost = isPowerFormActive ? 0.16 + Math.sin(time * 7) * 0.05 : 0;
  const bob = isMoving
    ? Math.abs(Math.sin(time * pace)) * 0.1 + hoverBoost
    : Math.sin(time * pace) * (options?.isCritical ? 0.065 : 0.035) + moodHop + hoverBoost;
  rig.bodyPivot.position.y = bob;

  rig.headPivot.rotation.y =
    mood === 'playful'
      ? Math.sin(time * 2.8) * 0.2
      : mood === 'proud'
      ? Math.sin(time * 0.9) * 0.06
      : Math.sin(time * 1.4) * 0.09;
  rig.headPivot.rotation.z =
    targetExpr === 'sad' || targetExpr === 'hungry'
      ? 0.09
      : mood === 'playful'
      ? Math.sin(time * 2.1) * 0.12
      : 0;
  rig.headPivot.rotation.x =
    targetExpr === 'sad' || targetExpr === 'hungry'
      ? -0.16
      : isAttacking || options?.isChargingSkill
      ? rig.speciesId === 'eikthyrdeer' || rig.speciesId === 'fenglope'
        ? 0.52
        : mood === 'fierce'
        ? -0.35
        : -0.22
      : options?.isCritical
      ? 0.14
      : mood === 'proud'
      ? -0.08
      : Math.sin(time * 2.5) * 0.04;

  if (options?.isPerched) {
    // Perched & resting on a mountain rock ledge / cave mouth — wings tucked neatly, low calm breathing!
    rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, -0.14 + Math.sin(time * 1.9) * 0.025, 0.16);
    rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0.08, 0.15);
    rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, 0, 0.15);
    rig.headPivot.rotation.y = Math.sin(time * 0.95) * 0.24;
    rig.headPivot.rotation.x = 0.06 + Math.sin(time * 1.4) * 0.04;
    if (rig.leftWing && rig.rightWing) {
      const breathe = Math.sin(time * 1.9) * 0.04;
      rig.leftWing.rotation.z = THREE.MathUtils.lerp(rig.leftWing.rotation.z, -0.78 + breathe, 0.14);
      rig.rightWing.rotation.z = THREE.MathUtils.lerp(rig.rightWing.rotation.z, 0.78 - breathe, 0.14);
    }
    rig.legs.forEach((leg) => {
      leg.rotation.x = THREE.MathUtils.lerp(leg.rotation.x, 0.65, 0.16);
    });
    if (rig.tailPivot) rig.tailPivot.rotation.y = Math.sin(time * 1.6) * 0.12;
    return;
  }

  const bank = options?.bankAngle ?? 0;
  const climb = options?.climbPitch ?? 0;

  if (rig.rigKind === 'sky_dragon') {
    const airborne = Boolean(options?.isFlying || isMoving);
    const flapFreq = climb > 0.06 ? 10.8 : isMoving ? 7.6 : isAttacking ? 11.5 : 3.4;
    const flapAmp = climb > 0.06 ? 0.74 : airborne ? 0.56 : 0.26;
    const glide = Math.sin(time * (airborne ? 4.8 : 2.2));
    rig.bodyPivot.position.y = (options?.isFlying ? 0.36 : isMoving ? 0.42 : 0.08) + glide * (airborne ? 0.16 : 0.05);
    rig.bodyPivot.rotation.x = (options?.isFlying ? -climb : isMoving ? 0.1 : isAttacking ? -0.14 : 0);
    rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, bank, 0.18);
    rig.headPivot.rotation.y = Math.sin(time * 1.4) * 0.14 - bank * 0.45;
    if (rig.leftWing && rig.rightWing) {
      const flap = Math.sin(time * flapFreq) * flapAmp;
      rig.leftWing.rotation.z = 0.14 + flap;
      rig.rightWing.rotation.z = -0.14 - flap;
    }
    if (rig.serpentSegments) {
      rig.serpentSegments.forEach((seg, i) => {
        seg.position.x = Math.sin(time * 4.8 - i * 0.72) * (options?.isFlying ? 0.22 : 0.16) - bank * i * 0.08;
        seg.position.y = 0.92 - i * 0.04 + Math.sin(time * 3.8 - i * 0.6) * 0.1;
      });
    }
    if (rig.auraRing) rig.auraRing.rotation.z = time * 1.1;
    return;
  }

  if (options?.isFlying) {
    // Full aerial wingbeat + dynamic banking roll + climb/dive pitch
    const soaring = climb < -0.05 && movingSpeed > 8;
    const flapSpeed = climb > 0.06 ? 15.0 : soaring ? 3.8 : movingSpeed > 14 ? 12.2 : 8.5;
    const flapAmp = soaring ? 0.18 : climb > 0.06 ? 0.82 : 0.62;
    rig.bodyPivot.position.y = 0.24 + Math.sin(time * 3.6) * 0.14;
    rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, -climb + (soaring ? 0.12 : 0.04), 0.18);
    rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, bank, 0.18);
    rig.headPivot.rotation.y = Math.sin(time * 1.8) * 0.1 - bank * 0.4;
    rig.legs.forEach((leg) => {
      leg.rotation.x = THREE.MathUtils.lerp(leg.rotation.x, 0.95, 0.15);
    });
    if (rig.leftWing && rig.rightWing) {
      const flap = Math.sin(time * flapSpeed) * flapAmp;
      rig.leftWing.rotation.z = 0.12 + flap;
      rig.rightWing.rotation.z = -0.12 - flap;
    }
  } else if (rig.leftWing && rig.rightWing) {
    const flap = Math.sin(time * (isMoving ? 14 : 6)) * 0.55;
    rig.leftWing.rotation.z = flap;
    rig.rightWing.rotation.z = -flap;
  }

  if (rig.serpentSegments) {
    rig.serpentSegments.forEach((seg, i) => {
      seg.position.x = Math.sin(time * 5.2 - i * 0.8) * 0.14;
      seg.position.y = 0.45 + Math.sin(time * 3.5 - i * 0.65) * 0.1;
    });
  }

  if (rig.leftArm && rig.rightArm) {
    if (rig.rigKind === 'fuack' && (targetExpr === 'sad' || targetExpr === 'hungry' || targetExpr === 'hurt')) {
      // Crying belly-tuck flippers matching Screenshot 2
      rig.leftArm.rotation.x = -0.82;
      rig.rightArm.rotation.x = -0.82;
      rig.leftArm.rotation.y = 0.62;
      rig.rightArm.rotation.y = -0.62;
    } else if (rig.rigKind === 'fuack' && (targetExpr === 'happy' || targetExpr === 'eating' || isPowerFormActive)) {
      // Cheerful or Power Form spread flippers
      const bounce = Math.sin(time * 9) * 0.18;
      rig.leftArm.rotation.x = -1.15 + bounce;
      rig.rightArm.rotation.x = -1.15 - bounce;
      rig.leftArm.rotation.y = -0.25;
      rig.rightArm.rotation.y = 0.25;
    } else if (isWorking) {
      if (rig.speciesId === 'gorirat') {
        const smash = -1.1 + Math.sin(time * 12) * 0.72;
        rig.leftArm.rotation.x = smash;
        rig.rightArm.rotation.x = -1.1 - Math.sin(time * 12) * 0.72;
      } else {
        rig.leftArm.rotation.x = Math.sin(time * 10) * 0.45 - 0.4;
        rig.rightArm.rotation.x = -Math.sin(time * 10) * 0.45 - 0.4;
      }
    } else if (isAttacking) {
      if (rig.speciesId === 'mossanda_lux' || lowerActiveSk.includes('blast punch')) {
        // Right-arm haymaker windup + thunder punch thrust
        const windup = Math.sin(time * 14);
        rig.leftArm.rotation.x = -0.65;
        rig.rightArm.rotation.x = -1.78 + windup * 0.95;
        rig.rightArm.rotation.y = -0.25;
        rig.bodyPivot.rotation.y = windup * 0.24;
      } else if (rig.speciesId === 'gorirat') {
        const slam = -1.35 + Math.abs(Math.sin(time * 14)) * 1.15;
        rig.leftArm.rotation.x = slam;
        rig.rightArm.rotation.x = slam;
      } else if (rig.rigKind === 'monkey_rifle') {
        const recoil = Math.sin(time * 28) * 0.14;
        rig.leftArm.rotation.x = -0.95 + recoil;
        rig.rightArm.rotation.x = -1.05 + recoil;
      } else if (rig.speciesId === 'anubis' || rig.speciesId === 'grizzbolt') {
        const strike = -1.05 + Math.sin(time * 12) * 0.65;
        rig.leftArm.rotation.x = strike;
        rig.rightArm.rotation.x = -1.05 - Math.sin(time * 12) * 0.65;
      } else {
        const jab = Math.sin(time * 11) * 0.45;
        rig.leftArm.rotation.x = -0.85 + jab;
        rig.rightArm.rotation.x = -0.85 - jab;
      }
    } else {
      rig.leftArm.rotation.y = 0;
      rig.rightArm.rotation.y = 0;
      rig.leftArm.rotation.x = Math.sin(time * pace) * (isMoving ? 0.35 : 0.06);
      rig.rightArm.rotation.x = -Math.sin(time * pace) * (isMoving ? 0.35 : 0.06);
    }
  }

  if (rig.legs.length >= 2) {
    rig.legs.forEach((leg, i) => {
      const sign = i % 2 === 0 ? 1 : -1;
      leg.rotation.x = isMoving ? Math.sin(time * pace) * 0.48 * sign : 0;
    });
  }

  // Dramatic rear-up Front-Legs Earthquake Slam (Mammorest & heavy quadrupeds)
  if (typeof options?.slamProgress === 'number' && options.slamProgress > 0 && options.slamProgress < 1) {
    const p = options.slamProgress;
    if (p < 0.56) {
      // Phase 1: Rear up high onto hind legs, lifting BOTH front legs up dramatically!
      const rise = THREE.MathUtils.smoothstep(p, 0, 0.56);
      rig.bodyPivot.rotation.x = -0.58 * rise;
      rig.bodyPivot.position.y = Math.max(rig.bodyPivot.position.y, 0.55 * rise);
      rig.headPivot.rotation.x = 0.25 * rise;
      if (rig.legs.length >= 4) {
        // Front legs (indices 1 & 3 for builds ordered by lx then lz: -0.46 rear, +0.46 front)
        rig.legs[1].rotation.x = -1.35 * rise;
        rig.legs[3].rotation.x = -1.35 * rise;
        // Back legs braced firmly on the ground
        rig.legs[0].rotation.x = 0.42 * rise;
        rig.legs[2].rotation.x = 0.42 * rise;
      }
      if (rig.leftArm && rig.rightArm) {
        rig.leftArm.rotation.x = -2.2 * rise;
        rig.rightArm.rotation.x = -2.2 * rise;
      }
    } else if (p < 0.74) {
      // Phase 2: Thunderous SLAM down into the earth!
      const drop = (p - 0.56) / 0.18;
      rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(-0.58, 0.28, drop);
      rig.bodyPivot.position.y = THREE.MathUtils.lerp(0.55, -0.18, drop);
      rig.headPivot.rotation.x = THREE.MathUtils.lerp(0.25, -0.28, drop);
      if (rig.legs.length >= 4) {
        rig.legs[1].rotation.x = THREE.MathUtils.lerp(-1.35, 0.25, drop);
        rig.legs[3].rotation.x = THREE.MathUtils.lerp(-1.35, 0.25, drop);
        rig.legs[0].rotation.x = THREE.MathUtils.lerp(0.42, -0.12, drop);
        rig.legs[2].rotation.x = THREE.MathUtils.lerp(0.42, -0.12, drop);
      }
      if (rig.leftArm && rig.rightArm) {
        rig.leftArm.rotation.x = THREE.MathUtils.lerp(-2.2, 0.45, drop);
        rig.rightArm.rotation.x = THREE.MathUtils.lerp(-2.2, 0.45, drop);
      }
    } else {
      // Phase 3: Heavy recover bounce
      const rec = (p - 0.74) / 0.26;
      rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(0.28, 0, rec);
      rig.bodyPivot.position.y = THREE.MathUtils.lerp(-0.18, 0, rec);
      if (rig.legs.length >= 4) {
        rig.legs[1].rotation.x = THREE.MathUtils.lerp(0.25, 0, rec);
        rig.legs[3].rotation.x = THREE.MathUtils.lerp(0.25, 0, rec);
        rig.legs[0].rotation.x = THREE.MathUtils.lerp(-0.12, 0, rec);
        rig.legs[2].rotation.x = THREE.MathUtils.lerp(-0.12, 0, rec);
      }
    }
  }

  if (rig.tailPivot) {
    rig.tailPivot.rotation.y = Math.sin(time * (rig.rigKind === 'fox' ? 6.5 : 4.5)) * (rig.rigKind === 'fox' ? 0.38 : 0.25);
  }

  if (rig.auraRing) {
    rig.auraRing.rotation.z = time * 1.1;
  }

  // Unique per-Fusion aura halo, ground rune, 3D crest, orbiting shards & custom body energy animation
  animateFusionVisuals(rig, time, movingSpeed, isMoving, isAttacking, pace, options);
}

const _seatInv = new THREE.Matrix4();
const _seatRel = new THREE.Matrix4();
const _seatVec = new THREE.Vector3();

/**
 * Measures how high a rider's hips should sit above the ground so they rest ON TOP of this pal's back
 * (instead of sinking into its body). Samples the central slab of the body (ignoring horns, wings, tails,
 * auras, halos, eyes and the shadow blob) and returns the top surface height in world units.
 */
export function measurePalSaddleHeight(rig: PalVisualRig): number {
  rig.root.updateMatrixWorld(true);
  _seatInv.copy(rig.root.matrixWorld).invert();

  const skip = new Set<THREE.Object3D>();
  const addSkip = (o?: THREE.Object3D | null) => {
    if (o) skip.add(o);
  };
  addSkip(rig.skillFormGroup);
  addSkip(rig.skillFormAura);
  addSkip(rig.auraRing);
  addSkip(rig.stunHalo);
  addSkip(rig.fusionVisualGroup);
  rig.skillTierBadges?.forEach((b) => addSkip(b.group));
  rig.cryTears?.forEach((o) => addSkip(o));
  rig.blushCheeks?.forEach((o) => addSkip(o));

  const xs: number[] = [];
  const ys: number[] = [];
  const zs: number[] = [];

  const visit = (obj: THREE.Object3D) => {
    if (skip.has(obj)) return;
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry && !(mesh as unknown as THREE.InstancedMesh).isInstancedMesh) {
      const geo = mesh.geometry;
      const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material | undefined;
      const isPlane = geo.type === 'PlaneGeometry' || geo.type === 'RingGeometry' || geo.type === 'CircleGeometry';
      const isGhost = !mat || mat.transparent || (mat as THREE.MeshBasicMaterial).blending === THREE.AdditiveBlending;
      const isFlatBasic = (mat as THREE.Material | undefined)?.type === 'MeshBasicMaterial';
      const pos = geo.getAttribute('position');
      if (pos && !isPlane && !isGhost && !isFlatBasic) {
        _seatRel.multiplyMatrices(_seatInv, mesh.matrixWorld);
        const step = Math.max(1, Math.floor(pos.count / 400));
        for (let i = 0; i < pos.count; i += step) {
          _seatVec.fromBufferAttribute(pos, i).applyMatrix4(_seatRel);
          xs.push(_seatVec.x);
          ys.push(_seatVec.y);
          zs.push(_seatVec.z);
        }
      }
    }
    for (const child of obj.children) visit(child);
  };
  visit(rig.root);

  const rootScale = rig.root.scale.y || 1;
  if (ys.length < 8) return 1.2 * rootScale;

  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity,
    maxY = -Infinity;
  for (let i = 0; i < ys.length; i++) {
    if (xs[i] < minX) minX = xs[i];
    if (xs[i] > maxX) maxX = xs[i];
    if (zs[i] < minZ) minZ = zs[i];
    if (zs[i] > maxZ) maxZ = zs[i];
    if (ys[i] > maxY) maxY = ys[i];
  }
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const halfW = Math.max(0.05, (maxX - minX) / 2);
  const halfD = Math.max(0.05, (maxZ - minZ) / 2);

  const slab: number[] = [];
  for (let i = 0; i < ys.length; i++) {
    if (Math.abs(xs[i] - cx) <= halfW * 0.32 && Math.abs(zs[i] - cz) <= halfD * 0.3) slab.push(ys[i]);
  }
  let topLocal: number;
  if (slab.length >= 6) {
    slab.sort((a, b) => a - b);
    // 98th percentile = top surface of the dome/back so the rider never sinks inside giant rounded backs
    topLocal = slab[Math.min(slab.length - 1, Math.floor(slab.length * 0.98))];
  } else {
    topLocal = maxY * 0.85;
  }
  const extraDomeLift =
    rig.speciesId === 'mammorest'
      ? 0.36
      : rig.speciesId === 'kingpaca' || rig.speciesId === 'kingpaca_cryst'
      ? 0.22
      : rig.speciesId === 'mossanda_lux' || rig.speciesId === 'dinossom' || rig.speciesId === 'blazamut' || rig.speciesId === 'reptyro'
      ? 0.2
      : 0.1;
  return Math.max(0.75, (topLocal + extraDomeLift) * rootScale);
}
