import * as THREE from 'three';
import { PAL_SPECIES, PalSpeciesId } from '../types/aether';
import {
  createPaltoonMaterial,
  getAnimeEyeTexture,
  getContactShadowTexture,
  PalExpression,
} from './Textures';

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
  rigKind?: 'slime' | 'eye' | 'sword' | 'fox' | 'monkey_rifle' | 'lamball' | 'fenglope' | 'penguin' | 'hedgehog' | 'sibelyx' | 'fuack';
  baseScale: number;
  level?: number;
  isAlpha: boolean;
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
      expr === 'idle' || expr === 'angry' || expr === 'tired' || expr === 'sad' || expr === 'hungry' || expr === 'sleeping';
    rig.mouthStates.happy.visible = expr === 'happy' || expr === 'eating' || expr === 'proud' || expr === 'charging';
    rig.mouthStates.dizzy.visible = expr === 'dizzy' || expr === 'ko' || expr === 'hurt';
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
  const matBlack = makeToon('#1e1b18');
  const matTan = makeToon('#d97706', '#f59e0b', 0.08);
  const matGold = makeToon('#eab308', '#facc15', 0.35);
  const matTeal = makeToon('#2dd4bf', '#38bdf8', 0.4);

  const torso = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.24, 0.3, 0.68, 12), matBlack);
  torso.position.set(0, 0.78, 0);

  // Golden-teal Egyptian collar
  const collar = addWithOutline(bodyPivot, new THREE.CylinderGeometry(0.28, 0.42, 0.2, 12), matGold);
  collar.position.set(0, 1.06, 0);
  const chestGem = addWithOutline(bodyPivot, new THREE.OctahedronGeometry(0.075, 0), matTeal);
  chestGem.position.set(0, 1.02, 0.32);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 1.04, 0);
  addWithOutline(leftArm, new THREE.CapsuleGeometry(0.07, 0.32, 5, 8), matBlack).position.y = -0.18;
  addWithOutline(leftArm, new THREE.CylinderGeometry(0.085, 0.085, 0.12, 8), matGold).position.y = -0.34;
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 1.04, 0);
  addWithOutline(rightArm, new THREE.CapsuleGeometry(0.07, 0.32, 5, 8), matBlack).position.y = -0.18;
  addWithOutline(rightArm, new THREE.CylinderGeometry(0.085, 0.085, 0.12, 8), matGold).position.y = -0.34;
  bodyPivot.add(rightArm);

  const legs = [-0.14, 0.14].map((lx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.46, 0);
    addWithOutline(leg, new THREE.CapsuleGeometry(0.075, 0.28, 5, 8), matBlack).position.y = -0.18;
    addWithOutline(leg, new THREE.SphereGeometry(0.08, 8, 6), matTan).position.set(0, -0.38, 0.05);
    bodyPivot.add(leg);
    return leg;
  });

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.56, -0.24);
  const tail = addWithOutline(tailPivot, new THREE.ConeGeometry(0.11, 0.52, 8), matBlack);
  tail.position.set(0, 0.12, -0.22);
  tail.rotation.x = -1.2;
  bodyPivot.add(tailPivot);

  headPivot.position.set(0, 1.32, 0.04);
  addWithOutline(headPivot, new THREE.SphereGeometry(0.24, 14, 12), matBlack);
  const snout = addWithOutline(headPivot, new THREE.ConeGeometry(0.11, 0.28, 10), matTan);
  snout.position.set(0, -0.04, 0.24);
  snout.rotation.x = Math.PI * 0.48;
  const foreheadGem = addWithOutline(headPivot, new THREE.OctahedronGeometry(0.055, 0), matGold);
  foreheadGem.position.set(0, 0.14, 0.22);

  [-1, 1].forEach((side) => {
    const ear = addWithOutline(headPivot, new THREE.ConeGeometry(0.095, 0.48, 8), matBlack);
    ear.position.set(side * 0.14, 0.36, -0.02);
    ear.rotation.z = side * -0.15;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.34, 6), matTeal);
    inner.position.set(side * 0.14, 0.35, 0.03);
    inner.rotation.z = side * -0.15;
    headPivot.add(inner);
  });

  const eyeMat = attachAnimeEyes(headPivot, 'anubis', isAlpha, 0.23, 0.095, 0.03, 0.21, 0.088);
  return { leftArm, rightArm, tailPivot, legs, eyeMat, currentExpr: 'idle' };
}

function buildGrizzbolt(bodyPivot: THREE.Group, headPivot: THREE.Group, isAlpha: boolean): Partial<PalVisualRig> {
  const matYellow = makeToon('#facc15', '#eab308', 0.18);
  const matWhite = makeToon('#f8fafc');
  const matBolt = makeToon('#1e293b', '#38bdf8', 0.15);

  const torso = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.56, 16, 14), matYellow);
  torso.position.set(0, 0.72, 0);
  torso.scale.set(1.06, 1.12, 0.96);

  const belly = addWithOutline(bodyPivot, new THREE.SphereGeometry(0.42, 12, 10), matWhite);
  belly.position.set(0, 0.66, 0.26);
  belly.scale.set(0.95, 1.05, 0.68);

  // Signature jagged lightning bolt stripe on chest
  const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.08), matBolt);
  bolt.position.set(0, 0.74, 0.52);
  bolt.rotation.z = -0.35;
  bodyPivot.add(bolt);

  const leftArm = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.13, 0.36, 5, 8), matYellow);
  leftArm.position.set(-0.62, 0.86, 0.08);
  leftArm.rotation.z = 0.55;
  const rightArm = addWithOutline(bodyPivot, new THREE.CapsuleGeometry(0.13, 0.36, 5, 8), matYellow);
  rightArm.position.set(0.62, 0.86, 0.08);
  rightArm.rotation.z = -0.55;

  const legs = [-0.26, 0.26].map((lx) => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.3, 0);
    addWithOutline(leg, new THREE.CapsuleGeometry(0.14, 0.22, 5, 8), matYellow).position.y = -0.14;
    bodyPivot.add(leg);
    return leg;
  });

  headPivot.position.set(0, 1.32, 0.06);
  addWithOutline(headPivot, new THREE.SphereGeometry(0.36, 14, 12), matYellow);
  [-1, 1].forEach((side) => {
    const ear = addWithOutline(headPivot, new THREE.ConeGeometry(0.1, 0.34, 8), matBolt);
    ear.position.set(side * 0.24, 0.38, 0);
    ear.rotation.z = side * -0.3;
  });
  const eyeMat = attachAnimeEyes(headPivot, 'grizzbolt', isAlpha, 0.34, 0.14, 0.05, 0.32, 0.11);
  return { leftArm, rightArm, legs, eyeMat, currentExpr: 'idle' };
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

export function createPalVisualRig(
  speciesId: PalSpeciesId,
  isAlpha = false,
  stars = 1,
  level = 1
): PalVisualRig {
  const spec = PAL_SPECIES[speciesId];
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const headPivot = new THREE.Group();
  bodyPivot.add(headPivot);
  root.add(bodyPivot);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.75),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
    })
  );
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
    case 'mammorest':
      built = buildMammorest(bodyPivot, headPivot, isAlpha);
      break;
    default:
      built = buildArchetypePal(bodyPivot, headPivot, speciesId, isAlpha);
      break;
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
  const baseScale = spec.scale * (isAlpha ? 1.65 : 1.0) * starBoost;
  root.scale.setScalar(baseScale);

  return {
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
  };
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
    isEating?: boolean;
    isChargingSkill?: boolean;
    activeSkillName?: string;
    level?: number;
    mood?: 'calm' | 'fierce' | 'playful' | 'proud' | 'sleepy';
    expression?: PalExpression;
  }
) {
  // Update level-gated skill tier visual form + active skill power flare
  const effectiveLv = options?.level ?? rig.level ?? 1;
  const unlockedTier =
    effectiveLv >= 50 ? 6 : effectiveLv >= 40 ? 5 : effectiveLv >= 30 ? 4 : effectiveLv >= 22 ? 3 : effectiveLv >= 15 ? 2 : effectiveLv >= 7 ? 1 : 0;
  const lowerActiveSk = (options?.activeSkillName ?? '').toLowerCase();
  const activeCastTier =
    lowerActiveSk.includes('geyser') || lowerActiveSk.includes('laser')
      ? 6
      : lowerActiveSk.includes('aqua burst')
      ? 5
      : lowerActiveSk.includes('bubble')
      ? 4
      : lowerActiveSk.includes('ice missile')
      ? 3
      : lowerActiveSk.includes('hydro jet')
      ? 2
      : lowerActiveSk.includes('power shot')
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
  const targetScale = rig.baseScale * (isPowerFormActive ? 1.12 : 1 + visibleTier * 0.02);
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
    const sleepStyle = options.mood ?? 'sleepy';
    if (sleepStyle === 'playful') {
      rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0, 0.2);
      rig.bodyPivot.rotation.z = Math.sin(time * 2.2) * 0.08 + 0.15;
      rig.bodyPivot.position.y = -0.15 + Math.sin(time * 2.0) * 0.03;
      rig.headPivot.rotation.x = 0.28 + Math.sin(time * 4.5) * 0.06;
      rig.headPivot.rotation.y = Math.sin(time * 3.1) * 0.14;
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
    const eatRate = eatMood === 'playful' ? 11 : eatMood === 'fierce' ? 14 : 6.5;
    rig.bodyPivot.rotation.x = 0.18 + Math.sin(time * eatRate) * 0.08;
    rig.bodyPivot.rotation.z = eatMood === 'playful' ? Math.sin(time * 5) * 0.1 : 0;
    rig.bodyPivot.position.y = Math.abs(Math.sin(time * eatRate)) * (eatMood === 'playful' ? 0.12 : 0.04);
    rig.headPivot.rotation.x = 0.42 + Math.sin(time * eatRate) * 0.26;
    rig.headPivot.rotation.y = Math.sin(time * (eatRate * 0.5)) * 0.16;
    if (rig.tailPivot) rig.tailPivot.rotation.y = Math.sin(time * 10) * 0.45;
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

  // Reset squash-and-stretch unless slime overrides it
  rig.bodyPivot.scale.set(1, 1, 1);

  if (rig.rigKind === 'slime') {
    const hopFreq = isMoving ? 10 : isAttacking ? 12 : 3.4;
    const wave = Math.sin(time * hopFreq);
    const hop = Math.max(0, wave);
    rig.bodyPivot.position.y = hop * (isMoving ? 0.34 : 0.14);
    const stretch = 1 + hop * 0.18 - (1 - hop) * 0.08;
    const inv = 1 / Math.sqrt(Math.max(0.65, stretch));
    rig.bodyPivot.scale.set(inv, stretch, inv);
    if (rig.auraRing) rig.auraRing.rotation.z = time * 1.1;
    return;
  }

  if (rig.rigKind === 'eye') {
    rig.bodyPivot.position.y = 0.18 + Math.sin(time * 3.2) * 0.14;
    rig.headPivot.rotation.y = Math.sin(time * 2.1) * 0.22;
    rig.headPivot.rotation.x = isAttacking ? 0.28 : Math.sin(time * 1.7) * 0.1;
    if (rig.tailPivot) rig.tailPivot.rotation.y = Math.sin(time * 7.5) * 0.25;
    if (rig.auraRing) rig.auraRing.rotation.z = time * 1.1;
    return;
  }

  if (rig.rigKind === 'sword') {
    rig.bodyPivot.position.y = 0.22 + Math.sin(time * 3.6) * 0.16;
    rig.headPivot.rotation.z = isAttacking ? Math.sin(time * 16) * 0.85 : Math.sin(time * 2.2) * 0.14;
    rig.headPivot.rotation.x = isAttacking ? 0.65 : isMoving ? 0.28 : 0.08;
    if (rig.auraRing) rig.auraRing.rotation.z = time * 1.6;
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

  if (rig.leftWing && rig.rightWing) {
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
      if (rig.speciesId === 'gorirat') {
        const slam = -1.35 + Math.abs(Math.sin(time * 14)) * 1.15;
        rig.leftArm.rotation.x = slam;
        rig.rightArm.rotation.x = slam;
      } else if (rig.rigKind === 'monkey_rifle') {
        const recoil = Math.sin(time * 28) * 0.14;
        rig.leftArm.rotation.x = -0.95 + recoil;
        rig.rightArm.rotation.x = -1.05 + recoil;
      } else {
        rig.leftArm.rotation.x = -0.8;
        rig.rightArm.rotation.x = -0.8;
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

  if (rig.tailPivot) {
    rig.tailPivot.rotation.y = Math.sin(time * (rig.rigKind === 'fox' ? 6.5 : 4.5)) * (rig.rigKind === 'fox' ? 0.38 : 0.25);
  }

  if (rig.auraRing) {
    rig.auraRing.rotation.z = time * 1.1;
  }
}
