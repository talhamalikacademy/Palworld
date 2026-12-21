import * as THREE from 'three';
import { PAL_SPECIES, PalSpeciesId } from '../types/aether';

let cachedToonGradient: THREE.DataTexture | null = null;
let cachedContactShadow: THREE.CanvasTexture | null = null;
let cachedWoodTex: THREE.CanvasTexture | null = null;
let cachedStoneTex: THREE.CanvasTexture | null = null;
let cachedCarvedTempleTex: THREE.CanvasTexture | null = null;
let cachedCarvedTempleBumpTex: THREE.CanvasTexture | null = null;
let cachedTerrainTex: THREE.CanvasTexture | null = null;
let cachedTerrainBumpTex: THREE.CanvasTexture | null = null;
let cachedBarkTex: THREE.CanvasTexture | null = null;
let cachedBarkBumpTex: THREE.CanvasTexture | null = null;
let cachedRockTex: THREE.CanvasTexture | null = null;
let cachedRockBumpTex: THREE.CanvasTexture | null = null;
let cachedGrassBladeTex: THREE.CanvasTexture | null = null;
const eyeCache = new Map<string, THREE.CanvasTexture>();

export function getToonGradientTexture(): THREE.DataTexture {
  if (cachedToonGradient) return cachedToonGradient;
  // Crisp 3-band anime cel shading ramp
  const bytes = new Uint8Array([92, 174, 255]);
  const tex = new THREE.DataTexture(bytes, 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonGradient = tex;
  return tex;
}

const paltoonMatCache = new Map<string, THREE.MeshStandardMaterial>();

/**
 * Grounded Real-World PBR Material with subtle Atmospheric Fresnel Rim via onBeforeCompile.
 */
export function createPaltoonMaterial(options: {
  color: string | number;
  emissive?: string | number;
  emissiveIntensity?: number;
  rimColor?: string | number;
  rimPower?: number;
  rimIntensity?: number;
}): THREE.MeshStandardMaterial {
  const rimPower = options.rimPower ?? 3.6;
  const rimIntensity = Math.min(0.22, (options.rimIntensity ?? 0.24) * 0.55);
  const emInt = options.emissiveIntensity ?? 0;
  const cacheKey = `${String(options.color)}|${String(options.emissive ?? '')}|${emInt.toFixed(2)}|${String(options.rimColor ?? '0xe2f1ff')}|${rimPower.toFixed(2)}|${rimIntensity.toFixed(2)}`;
  const cached = paltoonMatCache.get(cacheKey);
  if (cached) return cached;

  const mat = new THREE.MeshStandardMaterial({
    color: options.color,
    roughness: 0.58,
    metalness: 0.08,
    emissive: options.emissive ? new THREE.Color(options.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: emInt,
  });

  const rimCol = new THREE.Color(options.rimColor ?? 0xe2f1ff);

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rimCol };
    shader.uniforms.uRimPower = { value: rimPower };
    shader.uniforms.uRimIntensity = { value: rimIntensity };

    shader.fragmentShader =
      `uniform vec3 uRimColor;\nuniform float uRimPower;\nuniform float uRimIntensity;\n` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 palViewDir = normalize(vViewPosition);
        float palRim = pow(1.0 - max(dot(normalize(normal), palViewDir), 0.0), uRimPower);
        gl_FragColor.rgb += uRimColor * palRim * uRimIntensity;
        #include <dithering_fragment>
        `
      );
  };
  mat.customProgramCacheKey = () => 'palpbr_v1';
  mat.userData.sharedResource = true;
  paltoonMatCache.set(cacheKey, mat);
  return mat;
}

export function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactShadow) return cachedContactShadow;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(10, 18, 28, 0.58)');
  grad.addColorStop(0.55, 'rgba(10, 18, 28, 0.24)');
  grad.addColorStop(1, 'rgba(10, 18, 28, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedContactShadow = tex;
  return tex;
}

export type PalExpression =
  | 'idle'
  | 'happy'
  | 'angry'
  | 'sad'
  | 'hungry'
  | 'eating'
  | 'sleeping'
  | 'tired'
  | 'dizzy'
  | 'ko'
  | 'charging'
  | 'hurt'
  | 'proud';

export function getAnimeEyeTexture(
  speciesId: PalSpeciesId | 'explorer',
  isAlpha = false,
  anisotropy = 4,
  customHex?: string,
  expression: PalExpression = 'idle'
): THREE.CanvasTexture {
  const key = `${speciesId}_${isAlpha ? 'a' : 'n'}_${customHex ?? ''}_${expression}`;
  const hit = eyeCache.get(key);
  if (hit) return hit;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  if (expression === 'happy' || expression === 'eating') {
    ctx.beginPath();
    ctx.moveTo(86, 316);
    ctx.quadraticCurveTo(256, 126, 426, 316);
    ctx.lineWidth = 46;
    ctx.lineCap = 'round';
    ctx.strokeStyle = expression === 'eating' ? '#fde047' : '#fef08a';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(86, 316);
    ctx.quadraticCurveTo(256, 126, 426, 316);
    ctx.lineWidth = 24;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    if (expression === 'eating') {
      ctx.fillStyle = 'rgba(251, 113, 133, 0.65)';
      ctx.beginPath();
      ctx.ellipse(256, 396, 95, 36, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    eyeCache.set(key, tex);
    return tex;
  }

  if (expression === 'sleeping') {
    const darkFaced =
      speciesId === 'daedream' ||
      speciesId === 'nox' ||
      speciesId === 'depresso' ||
      speciesId === 'hoocrates' ||
      speciesId === 'gorirat' ||
      speciesId === 'anubis' ||
      speciesId === 'mau';
    ctx.beginPath();
    ctx.moveTo(84, 240);
    ctx.quadraticCurveTo(256, 368, 428, 240);
    ctx.lineWidth = 30;
    ctx.lineCap = 'round';
    ctx.strokeStyle = darkFaced ? '#f8fafc' : '#0f172a';
    ctx.stroke();

    // Subtle relaxed lashes
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(148, 294);
    ctx.lineTo(126, 338);
    ctx.moveTo(256, 312);
    ctx.lineTo(256, 360);
    ctx.moveTo(364, 294);
    ctx.lineTo(386, 338);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    eyeCache.set(key, tex);
    return tex;
  }

  if (expression === 'hurt') {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 48;
    ctx.strokeStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(116, 146);
    ctx.lineTo(376, 260);
    ctx.lineTo(116, 374);
    ctx.stroke();

    ctx.lineWidth = 20;
    ctx.strokeStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(116, 146);
    ctx.lineTo(376, 260);
    ctx.lineTo(116, 374);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    eyeCache.set(key, tex);
    return tex;
  }

  if (expression === 'dizzy') {
    ctx.beginPath();
    ctx.ellipse(256, 264, 198, 198, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.lineWidth = 24;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    ctx.beginPath();
    const turns = 2.75;
    const steps = 110;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * turns * Math.PI * 2;
      const r = (i / steps) * 145;
      const px = 256 + Math.cos(t) * r;
      const py = 264 + Math.sin(t) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.lineWidth = 28;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1e293b';
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    eyeCache.set(key, tex);
    return tex;
  }

  if (expression === 'ko') {
    ctx.lineCap = 'round';
    ctx.lineWidth = 52;
    ctx.strokeStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(114, 128);
    ctx.lineTo(398, 404);
    ctx.moveTo(398, 128);
    ctx.lineTo(114, 404);
    ctx.stroke();

    ctx.lineWidth = 22;
    ctx.strokeStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(114, 128);
    ctx.lineTo(398, 404);
    ctx.moveTo(398, 128);
    ctx.lineTo(114, 404);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    eyeCache.set(key, tex);
    return tex;
  }

  const palettes: Partial<
    Record<
      PalSpeciesId | 'explorer',
      { top: string; mid: string; bot: string; slit: boolean }
    >
  > = {
    kingpaca: { top: '#475569', mid: '#94a3b8', bot: '#f1f5f9', slit: false },
    kingpaca_cryst: { top: '#0369a1', mid: '#38bdf8', bot: '#e0f2fe', slit: false },
    eikthyrdeer: { top: '#7f1d1d', mid: '#dc2626', bot: '#fca5a5', slit: true },
    fenglope: { top: '#881337', mid: '#ef4444', bot: '#fda4af', slit: true },
    gorirat: { top: '#991b1b', mid: '#ef4444', bot: '#facc15', slit: true },
    lamball: { top: '#b45309', mid: '#facc15', bot: '#fef9c3', slit: false },
    foxparks: { top: '#9a3412', mid: '#f97316', bot: '#fed7aa', slit: true },
    tanzee: { top: '#0f172a', mid: '#0284c7', bot: '#7dd3fc', slit: false },
    tanzee_ignis: { top: '#7c2d12', mid: '#f97316', bot: '#fde047', slit: false },
    cattiva: { top: '#0369a1', mid: '#38bdf8', bot: '#bae6fd', slit: false },
    chikipi: { top: '#9a3412', mid: '#f97316', bot: '#fde047', slit: false },
    lifmunk: { top: '#991b1b', mid: '#ef4444', bot: '#fca5a5', slit: false },
    fuack: { top: '#0c4a6e', mid: '#0284c7', bot: '#7dd3fc', slit: false },
    fuack_ignis: { top: '#9a3412', mid: '#f97316', bot: '#fed7aa', slit: false },
    vixy: { top: '#14532d', mid: '#22c55e', bot: '#bbf7d0', slit: false },
    cremis: { top: '#92400e', mid: '#f59e0b', bot: '#fef3c7', slit: false },
    jolthog: { top: '#713f12', mid: '#facc15', bot: '#fef9c3', slit: false },
    jolthog_cryst: { top: '#0369a1', mid: '#22d3ee', bot: '#cffafe', slit: false },
    depresso: { top: '#312e81', mid: '#6366f1', bot: '#e2e8f0', slit: false },
    pengullet: { top: '#075985', mid: '#38bdf8', bot: '#e0f2fe', slit: false },
    pengullet_lux: { top: '#854d0e', mid: '#facc15', bot: '#fef08a', slit: false },
    penking: { top: '#92400e', mid: '#facc15', bot: '#fef08a', slit: true },
    penking_lux: { top: '#854d0e', mid: '#fde047', bot: '#ffffff', slit: true },
    hoocrates: { top: '#854d0e', mid: '#facc15', bot: '#fef08a', slit: true },
    daedream: { top: '#9f1239', mid: '#f43f5e', bot: '#fda4af', slit: true },
    nox: { top: '#881337', mid: '#f43f5e', bot: '#fecdd3', slit: true },
    mau: { top: '#115e59', mid: '#2dd4bf', bot: '#ccfbf1', slit: true },
    mau_cryst: { top: '#0369a1', mid: '#38bdf8', bot: '#e0f2fe', slit: true },
    rushoar: { top: '#7f1d1d', mid: '#ef4444', bot: '#fca5a5', slit: true },
    demon_eye: { top: '#0c4a6e', mid: '#0284c7', bot: '#7dd3fc', slit: false },
    eye_of_cthulhu: { top: '#164e63', mid: '#06b6d4', bot: '#a5f3fc', slit: true },
    sibelyx: { top: '#0e7490', mid: '#22d3ee', bot: '#cffafe', slit: true },
    sibelyx_primo: { top: '#0f766e', mid: '#2dd4bf', bot: '#ccfbf1', slit: true },
    lapure: { top: '#047857', mid: '#10b981', bot: '#6ee7b7', slit: false },
    anubis: { top: '#0369a1', mid: '#38bdf8', bot: '#e0f2fe', slit: true },
    grizzbolt: { top: '#334155', mid: '#f8fafc', bot: '#cbd5e1', slit: true },
    mossanda_lux: { top: '#0369a1', mid: '#38bdf8', bot: '#fef08a', slit: false },
    mammorest: { top: '#92400e', mid: '#f59e0b', bot: '#fde68a', slit: false },
    explorer: customHex
      ? { top: '#0f172a', mid: customHex, bot: '#e2e8f0', slit: false }
      : { top: '#1e293b', mid: '#2563eb', bot: '#93c5fd', slit: false },
  };

  const fallbackSpec = speciesId !== 'explorer' ? PAL_SPECIES[speciesId] : undefined;
  const p = isAlpha
    ? { top: '#7f1d1d', mid: '#ef4444', bot: '#fde047', slit: true }
    : palettes[speciesId] ?? {
        top: '#0f172a',
        mid: fallbackSpec?.eyeColor ?? '#38bdf8',
        bot: fallbackSpec?.accentColor ?? '#e2e8f0',
        slit:
          fallbackSpec?.element === 'Fire' ||
          fallbackSpec?.element === 'Dark' ||
          fallbackSpec?.element === 'Dragon',
      };

  // Sclera almond base
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(256, 266, 210, 200, 0, 0, Math.PI * 2);
  ctx.fillStyle = expression === 'charging' ? '#e0f2fe' : '#f8fafc';
  ctx.fill();
  ctx.clip();

  // Subtle sclera shadow under upper eyelid
  const scleraShade = ctx.createLinearGradient(0, 60, 0, 230);
  scleraShade.addColorStop(0, expression === 'tired' ? 'rgba(71, 85, 105, 0.72)' : 'rgba(148, 163, 184, 0.55)');
  scleraShade.addColorStop(1, 'rgba(248, 250, 252, 0)');
  ctx.fillStyle = scleraShade;
  ctx.fillRect(0, 0, size, size);

  // Iris gradient
  const irisGrad = ctx.createLinearGradient(256, 110, 256, 420);
  irisGrad.addColorStop(0, expression === 'charging' ? '#38bdf8' : p.top);
  irisGrad.addColorStop(0.5, expression === 'charging' ? '#bae6fd' : p.mid);
  irisGrad.addColorStop(1, p.bot);

  const irisY = expression === 'sad' || expression === 'hungry' ? 290 : 272;
  ctx.beginPath();
  ctx.ellipse(256, irisY, 134, expression === 'hungry' ? 162 : 152, 0, 0, Math.PI * 2);
  ctx.fillStyle = irisGrad;
  ctx.fill();

  ctx.lineWidth = 14;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  // Pupil
  ctx.beginPath();
  if (expression === 'charging') {
    ctx.ellipse(256, irisY, 44, 112, 0, 0, Math.PI * 2);
  } else if (p.slit || expression === 'angry') {
    ctx.ellipse(256, irisY + 2, expression === 'angry' ? 30 : 34, 98, 0, 0, Math.PI * 2);
  } else if (expression === 'hungry') {
    ctx.ellipse(256, irisY + 4, 72, 86, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(256, irisY + 4, 62, 76, 0, 0, Math.PI * 2);
  }
  ctx.fillStyle = expression === 'charging' ? '#0c4a6e' : '#090d16';
  ctx.fill();

  // Lower luminous crescent reflection
  ctx.beginPath();
  ctx.ellipse(256, irisY + 90, 78, 32, 0, 0, Math.PI * 2);
  ctx.fillStyle = expression === 'sad' || expression === 'hungry' ? 'rgba(186, 230, 253, 0.7)' : 'rgba(255, 255, 255, 0.34)';
  ctx.fill();

  // Primary glossy anime highlight (upper left)
  ctx.beginPath();
  ctx.ellipse(194, irisY - 70, expression === 'hungry' ? 54 : 44, expression === 'hungry' ? 42 : 34, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // Secondary micro highlight (lower right)
  ctx.beginPath();
  ctx.arc(320, irisY + 66, expression === 'sad' || expression === 'hungry' ? 28 : 20, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.fill();

  // Star gleam for proud or charging
  if (expression === 'charging' || expression === 'proud') {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(256, irisY - 38);
    ctx.lineTo(268, irisY - 12);
    ctx.lineTo(294, irisY);
    ctx.lineTo(268, irisY + 12);
    ctx.lineTo(256, irisY + 38);
    ctx.lineTo(244, irisY + 12);
    ctx.lineTo(218, irisY);
    ctx.lineTo(244, irisY - 12);
    ctx.closePath();
    ctx.fill();
  }

  // Tear puddle at bottom of eye for sad / hungry
  if (expression === 'sad' || expression === 'hungry') {
    ctx.fillStyle = 'rgba(224, 242, 254, 0.92)';
    ctx.beginPath();
    ctx.ellipse(256, 420, 145, 58, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (expression === 'angry' || expression === 'charging') {
    // Fierce lowered upper lid across brow
    ctx.fillStyle = expression === 'charging' ? '#0c4a6e' : '#291d18';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(size, 0);
    ctx.lineTo(size, 232);
    ctx.lineTo(0, 142);
    ctx.closePath();
    ctx.fill();
  } else if (expression === 'tired' || expression === 'proud') {
    // Heavy half-lidded top cover
    ctx.fillStyle = 'rgba(30, 41, 59, 0.45)';
    ctx.fillRect(0, 0, size, expression === 'tired' ? 236 : 196);
  }

  ctx.restore();

  // Bold upper anime lash line
  ctx.beginPath();
  if (expression === 'angry' || expression === 'charging') {
    ctx.moveTo(42, 152);
    ctx.lineTo(470, 238);
  } else if (expression === 'sad') {
    // Drooping sympathetic brow tilting down toward outer corner
    ctx.moveTo(52, 248);
    ctx.quadraticCurveTo(230, 198, 456, 134);
  } else if (expression === 'tired' || expression === 'proud') {
    ctx.moveTo(48, 224);
    ctx.quadraticCurveTo(256, 202, 464, 224);
  } else {
    ctx.moveTo(46, 232);
    ctx.bezierCurveTo(132, 86, 380, 86, 466, 232);
  }
  ctx.lineWidth = 34;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  // Subtle lower lid outline
  ctx.beginPath();
  ctx.moveTo(96, 396);
  ctx.bezierCurveTo(185, 456, 327, 456, 416, 396);
  ctx.lineWidth = expression === 'hungry' || expression === 'sad' ? 16 : 12;
  ctx.strokeStyle = expression === 'sad' ? '#38bdf8' : '#1e293b';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  eyeCache.set(key, tex);
  return tex;
}

export function getTerrainDetailTexture(anisotropy = 4): THREE.CanvasTexture {
  if (cachedTerrainTex) return cachedTerrainTex;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Organic soil-meadow neutral base multiplying cleanly with vertex colors
  ctx.fillStyle = '#d8dfd0';
  ctx.fillRect(0, 0, size, size);

  // Broad earthy loam & shaded moss patches so open terrain never looks like a flat carpet
  for (let i = 0; i < 160; i++) {
    const px = Math.abs((Math.sin(i * 23.17 + 0.9) * 29811.3) % 1) * size;
    const py = Math.abs((Math.cos(i * 51.43 + 2.1) * 17439.7) % 1) * size;
    const rx = 14 + (i % 9) * 4.5;
    const ry = 10 + ((i * 3) % 7) * 3.8;
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(112, 84, 52, 0.21)'
        : i % 3 === 1
        ? 'rgba(30, 58, 28, 0.19)'
        : 'rgba(196, 184, 142, 0.16)';
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, (i % 11) * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 7200; i++) {
    const x = Math.abs((Math.sin(i * 12.9898 + 1.3) * 43758.5453) % 1) * size;
    const y = Math.abs((Math.cos(i * 78.233 + 0.7) * 19341.123) % 1) * size;
    const r = 1.6 + (i % 6) * 0.9;
    const bright = i % 4 === 0;
    ctx.fillStyle = bright
      ? 'rgba(246, 240, 218, 0.16)'
      : i % 5 === 0
      ? 'rgba(84, 62, 38, 0.18)'
      : 'rgba(28, 46, 26, 0.17)';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.65, r * 0.85, (i % 7) * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // Natural micro grass litter, dry twigs & pebble grit
  for (let i = 0; i < 2800; i++) {
    const px = Math.abs((Math.sin(i * 41.7) * 9817.3) % 1) * size;
    const py = Math.abs((Math.cos(i * 19.3) * 6543.1) % 1) * size;
    ctx.strokeStyle =
      i % 3 === 0
        ? 'rgba(24, 40, 22, 0.20)'
        : i % 3 === 1
        ? 'rgba(128, 102, 68, 0.18)'
        : 'rgba(232, 236, 212, 0.16)';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + ((i % 5) - 2) * 2.4, py - 4.2 - (i % 3));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(34, 34);
  tex.anisotropy = anisotropy;
  cachedTerrainTex = tex;
  return tex;
}

export function getTerrainBumpTexture(anisotropy = 4): THREE.CanvasTexture {
  if (cachedTerrainBumpTex) return cachedTerrainBumpTex;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 8400; i++) {
    const x = Math.abs((Math.sin(i * 17.31) * 32419.1) % 1) * size;
    const y = Math.abs((Math.cos(i * 63.17) * 18973.7) % 1) * size;
    const r = 1.5 + (i % 7) * 1.15;
    const shade = 78 + (i % 104);
    ctx.fillStyle = `rgba(${shade},${shade},${shade},0.34)`;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.45, r * 0.9, (i % 5) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(34, 34);
  tex.anisotropy = anisotropy;
  cachedTerrainBumpTex = tex;
  return tex;
}

export function getBarkTexture(anisotropy = 4): THREE.CanvasTexture {
  if (cachedBarkTex) return cachedBarkTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4e3928';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 64; i++) {
    const x = Math.abs((Math.sin(i * 13.7) * 7193.1) % 1) * 256;
    const w = 3 + (i % 6);
    ctx.fillStyle = i % 3 === 0 ? '#372618' : i % 2 === 0 ? '#5c4430' : '#694f39';
    ctx.fillRect(x, 0, w, 256);
  }
  for (let i = 0; i < 380; i++) {
    const x = Math.abs((Math.sin(i * 29.1) * 5183.7) % 1) * 256;
    const y = Math.abs((Math.cos(i * 47.3) * 8431.9) % 1) * 256;
    ctx.fillStyle = i % 7 === 0 ? 'rgba(110, 128, 86, 0.28)' : 'rgba(22, 14, 8, 0.42)';
    ctx.fillRect(x, y, i % 7 === 0 ? 5 : 2, 12 + (i % 16));
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  cachedBarkTex = tex;
  return tex;
}

export function getBarkBumpTexture(anisotropy = 4): THREE.CanvasTexture {
  if (cachedBarkBumpTex) return cachedBarkBumpTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 90; i++) {
    const x = Math.abs((Math.sin(i * 19.3) * 6131.7) % 1) * 256;
    const shade = i % 2 === 0 ? 45 : 195;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},0.45)`;
    ctx.fillRect(x, 0, 2 + (i % 5), 256);
  }
  for (let i = 0; i < 240; i++) {
    const x = Math.abs((Math.sin(i * 31.7) * 4123.1) % 1) * 256;
    const y = Math.abs((Math.cos(i * 53.9) * 9311.3) % 1) * 256;
    ctx.fillStyle = 'rgba(20, 20, 20, 0.55)';
    ctx.fillRect(x, y, 2, 14 + (i % 12));
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  cachedBarkBumpTex = tex;
  return tex;
}

export function getRockAlbedoTexture(anisotropy = 4): THREE.CanvasTexture {
  if (cachedRockTex) return cachedRockTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  // Neutral bright-mid stone albedo so material.color tints rocks accurately instead of turning them pitch black!
  ctx.fillStyle = '#b9b5ae';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1800; i++) {
    const x = Math.abs((Math.sin(i * 11.7) * 19381.3) % 1) * size;
    const y = Math.abs((Math.cos(i * 37.9) * 24179.7) % 1) * size;
    const r = 2 + (i % 9);
    const v = 148 + (i % 66);
    const warm = (i % 7) * 2;
    ctx.fillStyle =
      i % 13 === 0
        ? 'rgba(112, 114, 120, 0.36)'
        : `rgba(${Math.min(242, v + warm)}, ${Math.min(240, v + 1)}, ${Math.max(115, v - 4)}, 0.42)`;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.3, r * 0.75, (i % 6) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 42; i++) {
    const y = Math.abs((Math.sin(i * 51.3) * 7319.1) % 1) * size;
    ctx.strokeStyle = 'rgba(78, 74, 70, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + ((i % 5) - 2) * 12);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  cachedRockTex = tex;
  return tex;
}

export function getRockBumpTexture(anisotropy = 4): THREE.CanvasTexture {
  if (cachedRockBumpTex) return cachedRockBumpTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = Math.abs((Math.sin(i * 15.1) * 12391.7) % 1) * size;
    const y = Math.abs((Math.cos(i * 43.3) * 31873.1) % 1) * size;
    const v = 50 + (i % 155);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 7), 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  cachedRockBumpTex = tex;
  return tex;
}

export function getGrassBladeTexture(): THREE.CanvasTexture {
  if (cachedGrassBladeTex) return cachedGrassBladeTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const blades = [
    { bx: 24, tx: 14, h: 96, w: 12 },
    { bx: 48, tx: 42, h: 116, w: 14 },
    { bx: 68, tx: 72, h: 122, w: 15 },
    { bx: 92, tx: 102, h: 102, w: 13 },
    { bx: 108, tx: 118, h: 80, w: 10 },
  ];

  for (const b of blades) {
    const grad = ctx.createLinearGradient(0, size, 0, size - b.h);
    grad.addColorStop(0, '#163e1c');
    grad.addColorStop(0.55, '#2e6a2c');
    grad.addColorStop(1, '#719c38');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(b.bx - b.w * 0.5, size);
    ctx.quadraticCurveTo(b.bx, size - b.h * 0.55, b.tx, size - b.h);
    ctx.quadraticCurveTo(b.bx + b.w * 0.45, size - b.h * 0.5, b.bx + b.w * 0.5, size);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedGrassBladeTex = tex;
  return tex;
}

export function getWoodPlankTexture(anisotropy = 4): THREE.CanvasTexture {
  if (cachedWoodTex) return cachedWoodTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#9a6b42';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 4; i++) {
    const y = i * 64;
    ctx.fillStyle = i % 2 === 0 ? '#a47449' : '#8e6039';
    ctx.fillRect(0, y + 2, 256, 60);
    ctx.fillStyle = '#5c3c21';
    ctx.fillRect(0, y, 256, 3);
    for (let g = 0; g < 16; g++) {
      ctx.fillStyle = 'rgba(65, 40, 20, 0.14)';
      ctx.fillRect((g * 37 + i * 29) % 256, y + 10 + (g % 5) * 9, 44, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  cachedWoodTex = tex;
  return tex;
}

export function getStoneRuinTexture(anisotropy = 4): THREE.CanvasTexture {
  if (cachedStoneTex) return cachedStoneTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7b848e';
  ctx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    const offset = row % 2 === 0 ? 0 : 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + offset;
      const shade = 112 + ((row * 17 + col * 31) & 23);
      ctx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 12})`;
      ctx.fillRect(x + 2, y + 2, 60, 60);
      if ((row + col) % 3 === 0) {
        ctx.fillStyle = 'rgba(74, 140, 74, 0.38)';
        ctx.fillRect(x + 8, y + 44, 28, 12);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  cachedStoneTex = tex;
  return tex;
}

/**
 * Ornate carved sandstone temple masonry with ashlar blocks, spiral scroll friezes,
 * and scalloped triangle molding inspired by the canyon temple ruins reference image.
 */
export function getCarvedTempleTexture(anisotropy = 4): THREE.CanvasTexture {
  if (cachedCarvedTempleTex) return cachedCarvedTempleTex;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base rosy-cream warm sandstone tone
  ctx.fillStyle = '#d4b59f';
  ctx.fillRect(0, 0, size, size);

  const drawAshlarBand = (startY: number, rows: number, blockH: number) => {
    for (let r = 0; r < rows; r++) {
      const y = startY + r * blockH;
      const offset = r % 2 === 0 ? 0 : 28;
      for (let c = -1; c < 10; c++) {
        const bw = 56 + ((r * 7 + c * 13) & 7);
        const x = c * 58 + offset;
        const hash = Math.sin(r * 41.7 + c * 19.3) * 43758.5453;
        const frac = hash - Math.floor(hash);
        const rCol = Math.round(202 + (frac - 0.5) * 28);
        const gCol = Math.round(168 + (frac - 0.5) * 24);
        const bCol = Math.round(150 + (frac - 0.5) * 22);
        ctx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
        ctx.fillRect(x + 2, y + 2, bw - 3, blockH - 3);

        // Top sunlit bevel & bottom cool mauve shadow edge
        ctx.fillStyle = 'rgba(255, 240, 224, 0.35)';
        ctx.fillRect(x + 2, y + 2, bw - 3, 2);
        ctx.fillStyle = 'rgba(92, 62, 72, 0.36)';
        ctx.fillRect(x + 2, y + blockH - 3, bw - 3, 2);

        // Mortar crevice
        ctx.strokeStyle = '#6c4d52';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, bw - 1, blockH - 1);
      }
    }
  };

  const drawCarvedFrieze = (y: number, h: number) => {
    // Recessed carved band
    ctx.fillStyle = '#c49d8a';
    ctx.fillRect(0, y, size, h);
    ctx.fillStyle = '#5c3f45';
    ctx.fillRect(0, y, size, 3);
    ctx.fillRect(0, y + h - 3, size, 3);

    // Repeating spiral/scroll wave relief across band
    ctx.strokeStyle = '#734f52';
    ctx.lineWidth = 3;
    const step = 32;
    for (let x = 0; x < size; x += step) {
      ctx.beginPath();
      ctx.arc(x + step * 0.36, y + h * 0.52, h * 0.24, 0, Math.PI * 1.75);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + step * 0.82, y + h * 0.46, h * 0.16, Math.PI, Math.PI * 2.7);
      ctx.stroke();
    }

    // Highlighted crest line above scrolls
    ctx.strokeStyle = 'rgba(255, 236, 218, 0.52)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, y + 5);
    ctx.lineTo(size, y + 5);
    ctx.stroke();

    // Lower scalloped arch/zigzag trim
    const trimY = y + h;
    ctx.fillStyle = '#bfa08c';
    ctx.fillRect(0, trimY, size, 16);
    ctx.strokeStyle = '#634348';
    ctx.lineWidth = 2.2;
    for (let x = 0; x < size; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, trimY);
      ctx.lineTo(x + 16, trimY + 13);
      ctx.lineTo(x + 32, trimY);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 16, trimY + 2, 7, 0, Math.PI);
      ctx.stroke();
    }
    ctx.fillStyle = '#5c3f45';
    ctx.fillRect(0, trimY + 15, size, 2);
  };

  drawAshlarBand(0, 3, 38);
  drawCarvedFrieze(114, 30);
  drawAshlarBand(161, 4, 36);
  drawCarvedFrieze(305, 30);
  drawAshlarBand(352, 4, 40);

  // Subtle weathered stone grain
  for (let i = 0; i < 650; i++) {
    const gx = (i * 97) % size;
    const gy = (i * 193) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,244,230,0.08)' : 'rgba(84,56,64,0.1)';
    ctx.fillRect(gx, gy, 3 + (i % 5), 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  cachedCarvedTempleTex = tex;
  return tex;
}

export function getCarvedTempleBumpTexture(): THREE.CanvasTexture {
  if (cachedCarvedTempleBumpTex) return cachedCarvedTempleBumpTex;
  const src = getCarvedTempleTexture().image as HTMLCanvasElement;
  const canvas = document.createElement('canvas');
  canvas.width = src.width;
  canvas.height = src.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = Math.round(d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11);
    d[i] = lum;
    d[i + 1] = lum;
    d[i + 2] = lum;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cachedCarvedTempleBumpTex = tex;
  return tex;
}
