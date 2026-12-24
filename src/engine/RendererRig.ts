import * as THREE from 'three';
import { QualityLevel } from '../types/aether';

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function formatWatchTime(hourFloat: number): string {
  const normalized = ((hourFloat % 24) + 24) % 24;
  let totalMinutes = Math.floor(normalized * 60) % 1440;
  if (totalMinutes < 0) totalMinutes += 1440;
  const h24 = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${period}`;
}

export class RendererRig {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly sunLight: THREE.DirectionalLight;
  public readonly rimLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly isSoftwareGl: boolean;
  public readonly skyMesh: THREE.Mesh;
  public readonly skyUniforms: {
    uTime: { value: number };
    uZenithColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uCloudTint: { value: THREE.Color };
  };
  private fog: THREE.FogExp2;
  private quality: QualityLevel = 'high';
  private adaptiveScale = 1.0;
  private fpsAccumTime = 0;
  private fpsAccumFrames = 0;
  private shadowTick = 0;
  public isNight = false;
  public inBossCave = false;
  public inCathedralColosseum = false;
  public inFinalCitadel = false;
  public isContextLost = false;
  public timeOfDayLabel = 'Day';
  private onContextLostBound?: (e: Event) => void;
  private onContextRestoredBound?: () => void;

  private readonly _sunDir = new THREE.Vector3();
  private readonly _cNightSun = new THREE.Color(0x28437a);
  private readonly _cDaySun = new THREE.Color(0xfff6e2);
  private readonly _cSunsetSun = new THREE.Color(0xff8a3d);
  private readonly _cNightHemi = new THREE.Color(0x0a1733);
  private readonly _cDayHemi = new THREE.Color(0xdcf1ff);
  private readonly _cSunsetHemi = new THREE.Color(0xffc99e);
  private readonly _cNightGround = new THREE.Color(0x040812);
  private readonly _cDayGround = new THREE.Color(0x7aa858);
  private readonly _cSunsetGround = new THREE.Color(0x4a334d);
  private readonly _nightZenith = new THREE.Color(0x020512);
  private readonly _nightHorizon = new THREE.Color(0x071024);
  private readonly _duskHorizon = new THREE.Color(0xff7f3f);
  private readonly _dawnHorizon = new THREE.Color(0xffa768);
  private readonly _sunsetZenith = new THREE.Color(0x3a2c6b);
  private readonly _dayZenithCol = new THREE.Color();
  private readonly _dayHorizonCol = new THREE.Color();
  private readonly _targetZCol = new THREE.Color();
  private readonly _targetHCol = new THREE.Color();
  private readonly _targetCloud = new THREE.Color();
  private readonly _targetSunCol = new THREE.Color();
  private readonly _targetHemiCol = new THREE.Color();
  private readonly _targetGroundCol = new THREE.Color();
  private readonly _cDarkCloud = new THREE.Color(0x1b2742);
  private readonly _cSunsetCloud = new THREE.Color(0xffb38a);
  private readonly _cWhite = new THREE.Color(0xffffff);

  constructor(container: HTMLElement) {
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = false;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.applyQuality(this.isSoftwareGl ? 'low' : 'medium');

    container.appendChild(this.renderer.domElement);

    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.isContextLost = true;
    };
    this.onContextRestoredBound = () => {
      this.isContextLost = false;
      this.applyQuality(this.quality);
      this.prewarmShaders();
      this.renderer.shadowMap.needsUpdate = true;
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound, false);

    this.scene = new THREE.Scene();
    const horizonHex = 0xc2ecff;
    this.fog = new THREE.FogExp2(horizonHex, 0.00022);
    this.scene.fog = this.fog;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.35, 1500);

    // Bright sunlit sky bounce + vivid golden key light (zero expensive PMREM cubemap sampling!)
    this.hemiLight = new THREE.HemisphereLight(0xeef8ff, 0x769658, 1.48);
    this.scene.add(this.hemiLight);

    const sunDir = new THREE.Vector3(0.55, 0.72, 0.42).normalize();
    this.sunLight = new THREE.DirectionalLight(0xfff7e2, 2.75);
    this.sunLight.position.copy(sunDir).multiplyScalar(140);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(512, 512);
    this.sunLight.shadow.camera.near = 8;
    this.sunLight.shadow.camera.far = 220;
    const d = 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // 3rd Cool Rim/Back Directional Light for crisp silhouette & sunlit canyon color separation
    this.rimLight = new THREE.DirectionalLight(0xd8e2ff, 0.56);
    this.rimLight.position.set(-sunDir.x * 95, 52, -sunDir.z * 95);
    this.rimLight.castShadow = false;
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);

    // Custom GLSL Atmospheric Sky Dome
    this.skyUniforms = {
      uTime: { value: 0 },
      uZenithColor: { value: new THREE.Color(0x1678f2) },
      uHorizonColor: { value: new THREE.Color(horizonHex) },
      uSunDir: { value: sunDir.clone() },
      uCloudTint: { value: new THREE.Color(0xffffff) },
    };

    const skyGeo = new THREE.SphereGeometry(1350, 14, 10);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uCloudTint;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.6;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 2; i++) {
            v += a * noise(p);
            p = rot * p * 2.08;
            a *= 0.45;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 sky = mix(uHorizonColor, uZenithColor, pow(h, 0.52));

          // Sun disc, atmospheric Mie halo & horizon warmth
          vec3 sunD = normalize(uSunDir);
          float sunDot = max(dot(dir, sunD), 0.0);
          sky += vec3(1.0, 0.88, 0.68) * pow(sunDot, 10.0) * 0.24;
          sky += vec3(1.0, 0.96, 0.86) * smoothstep(0.9968, 0.9994, sunDot) * 1.15;

          // Subtle night stars when zenith is dark
          float skyLum = dot(uZenithColor, vec3(0.3, 0.59, 0.11));
          if (skyLum < 0.22 && dir.y > 0.06) {
            vec2 starCell = floor(dir.xz / (dir.y + 0.35) * 190.0);
            float starVal = hash(starCell);
            float starFade = smoothstep(0.22, 0.06, skyLum) * smoothstep(0.06, 0.35, dir.y);
            float twinkle = 0.72 + 0.28 * sin(uTime * 2.5 + starVal * 40.0);
            sky += vec3(0.85, 0.92, 1.0) * smoothstep(0.9945, 0.999, starVal) * starFade * twinkle * 0.95;
          }

          // Fast single-octave cumulus cloud deck above horizon
          if (dir.y > 0.02) {
            vec2 uv = dir.xz / (dir.y + 0.22);
            float c = noise(uv * 1.15 + vec2(uTime * 0.005, uTime * 0.002));
            float cloudMask = smoothstep(0.56, 0.82, c) * smoothstep(0.02, 0.20, dir.y);
            vec3 cloudCol = mix(uHorizonColor * 0.88, uCloudTint, smoothstep(0.52, 0.80, c));
            sky = mix(sky, cloudCol, cloudMask * 0.56);
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });

    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.frustumCulled = false;
    this.scene.add(this.skyMesh);
  }

  public applyQuality(q: QualityLevel) {
    this.quality = q;
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(0.75);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    if (q === 'low') {
      this.renderer.setPixelRatio(Math.max(0.85, Math.min(1.0, this.adaptiveScale)));
      this.renderer.shadowMap.enabled = false;
    } else if (q === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25) * this.adaptiveScale);
      this.renderer.shadowMap.enabled = false;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5) * this.adaptiveScale);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.needsUpdate = true;
      if (this.sunLight && this.sunLight.shadow.mapSize.x !== 512) {
        this.sunLight.shadow.mapSize.set(512, 512);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    }
  }

  /**
   * Adaptive FPS governor: automatically lowers DPR slightly on slow PCs if FPS dips below ~38,
   * and gently restores crispness when FPS stays comfortably above 54.
   */
  public tickShadowThrottle() {
    if (!this.renderer.shadowMap.enabled) return;
    this.shadowTick++;
    if (this.shadowTick >= 24) {
      this.shadowTick = 0;
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  public recordFrameTime(rawDtSec: number) {
    if (this.isSoftwareGl || rawDtSec <= 0 || rawDtSec > 0.5) return;
    this.fpsAccumTime += rawDtSec;
    this.fpsAccumFrames++;
    if (this.fpsAccumTime < 1.0) return;
    const avgFps = this.fpsAccumFrames / this.fpsAccumTime;
    this.fpsAccumTime = 0;
    this.fpsAccumFrames = 0;

    // Auto-disable shadow maps if FPS drops under 48 for instant silky smoothness
    if (avgFps < 48 && this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.enabled = false;
    }

    let nextScale = this.adaptiveScale;
    if (avgFps < 34) {
      nextScale = Math.max(0.82, this.adaptiveScale - 0.1);
    } else if (avgFps < 46) {
      nextScale = Math.max(0.88, this.adaptiveScale - 0.05);
    } else if (avgFps > 55 && this.adaptiveScale < 1.0) {
      nextScale = Math.min(1.0, this.adaptiveScale + 0.05);
    }
    if (Math.abs(nextScale - this.adaptiveScale) >= 0.05) {
      this.adaptiveScale = nextScale;
      const baseDpr =
        this.quality === 'high'
          ? Math.min(window.devicePixelRatio || 1, 1.5)
          : this.quality === 'medium'
          ? Math.min(window.devicePixelRatio || 1, 1.25)
          : 1.0;
      this.renderer.setPixelRatio(Math.max(0.82, baseDpr * this.adaptiveScale));
    }
  }

  public prewarmShaders() {
    if (this.isSoftwareGl) return;
    try {
      this.renderer.compile(this.scene, this.camera);
    } catch {
      // Ignore WebGL compile edge cases on restricted contexts
    }
  }

  public getQuality(): QualityLevel {
    return this.quality;
  }

  public updateAtmosphere(
    playerPos: THREE.Vector3,
    biomeOrId: string,
    elapsed: number,
    dt: number,
    gameHourFloat = 15.5
  ) {
    this.skyUniforms.uTime.value = elapsed;
    this.skyMesh.position.copy(playerPos);

    // Day (06:00 -> 21:00, 15 in-game hrs over 15 real min); Night (21:00 -> 06:00, 9 in-game hrs over 5 real min exact!)
    const h = ((gameHourFloat % 24) + 24) % 24;
    let phaseAngle: number;
    if (h >= 6.0 && h < 21.0) {
      phaseAngle = ((h - 6.0) / 15.0) * Math.PI;
    } else {
      const nightProgress = h >= 21.0 ? (h - 21.0) / 9.0 : (h + 3.0) / 9.0;
      phaseAngle = Math.PI + nightProgress * Math.PI;
    }
    const sunElev = Math.sin(phaseAngle);
    const sunHoriz = Math.cos(phaseAngle);

    this.isNight = h >= 21.0 || h < 6.0;
    if (this.isNight) {
      this.timeOfDayLabel = h >= 5.0 && h < 6.0 ? 'Pre-Dawn' : 'Night';
    } else if (h >= 19.0) {
      this.timeOfDayLabel = 'Dusk';
    } else if (h < 7.8) {
      this.timeOfDayLabel = 'Dawn';
    } else {
      this.timeOfDayLabel = 'Day';
    }

    // Smooth dawn pre-warm between 04:45 and 06:15 so the sun always rises smoothly and never feels stuck dark
    const dawnWarm = h >= 4.75 && h < 6.5 ? THREE.MathUtils.smoothstep(h, 4.75, 6.2) : 0;
    const dayFactor = THREE.MathUtils.clamp(Math.max((sunElev + 0.12) / 0.48, dawnWarm * 0.65), 0, 1);
    const twilight = THREE.MathUtils.clamp(1 - Math.abs(sunElev) * 3.4, 0, 1);

    // Keep directional shadow caster above the horizon (sun by day, luminous moon by night)
    this._sunDir
      .set(sunHoriz * 0.65, Math.max(0.28, Math.abs(sunElev) * 0.82), 0.42)
      .normalize();
    this.skyUniforms.uSunDir.value.copy(this._sunDir);

    const sx = Math.round(playerPos.x * 0.5) * 2;
    const sy = Math.round(playerPos.y * 0.5) * 2;
    const sz = Math.round(playerPos.z * 0.5) * 2;
    this.sunLight.target.position.set(sx, sy, sz);
    this.sunLight.position
      .copy(this._sunDir)
      .multiplyScalar(115)
      .add(this.sunLight.target.position);

    this.rimLight.target.position.set(playerPos.x, playerPos.y, playerPos.z);
    this.rimLight.position.set(
      playerPos.x - this._sunDir.x * 105,
      playerPos.y + 46,
      playerPos.z - this._sunDir.z * 105
    );
    if (this.inBossCave) {
      if (this.inFinalCitadel) {
        // Dramatic cosmic neon-cyan & royal-indigo lighting for the 4-mile Final Citadel Hall (Image 6!)
        this.skyMesh.visible = true;
        this.sunLight.intensity = 1.05;
        this.sunLight.color.setHex(0xa5f3fc);
        this.hemiLight.intensity = 1.15;
        this.hemiLight.color.setHex(0x67e8f9);
        this.rimLight.intensity = 0.95;
        this.scene.environmentIntensity = 0.8;
        this.skyUniforms.uZenithColor.value.setHex(0x0b1120);
        this.skyUniforms.uHorizonColor.value.setHex(0x0c4a6e);
        this.fog.color.setHex(0x082f49);
        this.fog.density = 0.00042;
        return;
      }
      if (this.inCathedralColosseum) {
        // Crisp, dramatic fire-lit circular rocky colosseum sky & lighting (zero dark muddiness, fast rendering)
        this.skyMesh.visible = true;
        this.sunLight.intensity = 1.85;
        this.sunLight.color.setHex(0xffe1bc);
        this.hemiLight.intensity = 1.55;
        this.hemiLight.color.setHex(0xffd2a4);
        this.rimLight.intensity = 1.25;
        this.scene.environmentIntensity = 1.0;
        this.skyUniforms.uZenithColor.value.setHex(0x1f1147);
        this.skyUniforms.uHorizonColor.value.setHex(0xb84a22);
        this.fog.color.setHex(0x3a1c30);
        this.fog.density = 0.00032;
        return;
      }
      this.skyMesh.visible = false;
      this.sunLight.intensity = 0.0;
      this.hemiLight.intensity = 0.04;
      this.rimLight.intensity = 0.04;
      this.scene.environmentIntensity = 0.04;
      this.skyUniforms.uZenithColor.value.setHex(0x020308);
      this.skyUniforms.uHorizonColor.value.setHex(0x05060f);
      this.fog.color.setHex(0x05040b);
      this.fog.density = 0.011;
      return;
    }
    this.skyMesh.visible = true;

    // Distinct 3-phase realistic lighting: Dark Night -> Warm Amber Sunset/Dawn -> Bright High Full Sun
    const fullSunFactor = THREE.MathUtils.clamp((sunElev - 0.12) / 0.52, 0, 1);
    const sunsetFactor = THREE.MathUtils.clamp(twilight * (1 - fullSunFactor * 0.55), 0, 1);

    const targetSunInt =
      THREE.MathUtils.lerp(0.10, 3.15, dayFactor) *
      THREE.MathUtils.lerp(1.0, 0.56, sunsetFactor * (1 - fullSunFactor));
    const targetHemiInt = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.11, 1.52, dayFactor),
      0.72,
      sunsetFactor
    );
    const targetRimInt = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.04, 0.78, dayFactor),
      0.44,
      sunsetFactor
    );
    const targetExposure = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.80, 1.26, dayFactor),
      1.06,
      sunsetFactor
    );

    const lerpRate = Math.min(1, Math.max(0.05, dt * 2.4));

    this._targetSunCol
      .lerpColors(this._cNightSun, this._cDaySun, dayFactor)
      .lerp(this._cSunsetSun, sunsetFactor * 0.85);
    this._targetHemiCol
      .lerpColors(this._cNightHemi, this._cDayHemi, dayFactor)
      .lerp(this._cSunsetHemi, sunsetFactor * 0.72);
    this._targetGroundCol
      .lerpColors(this._cNightGround, this._cDayGround, dayFactor)
      .lerp(this._cSunsetGround, sunsetFactor * 0.78);

    this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, targetSunInt, lerpRate);
    this.sunLight.color.lerp(this._targetSunCol, lerpRate);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, targetHemiInt, lerpRate);
    this.hemiLight.color.lerp(this._targetHemiCol, lerpRate);
    this.hemiLight.groundColor.lerp(this._targetGroundCol, lerpRate);
    this.rimLight.intensity = THREE.MathUtils.lerp(this.rimLight.intensity, targetRimInt, lerpRate);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(
      this.renderer.toneMappingExposure,
      targetExposure,
      lerpRate
    );

    // Vivid azure-blue full-sun sky, rich golden-coral sunset, deep dark navy night
    let dayZenith = 0x1674f2;
    let dayHorizon = 0xbbe8ff;
    let targetFogDensity = this.isNight ? 0.0028 : sunsetFactor > 0.35 ? 0.00052 : 0.00018;

    if (biomeOrId === 'cinder' || biomeOrId === 'cinderpeak') {
      dayZenith = 0x3b2c36;
      dayHorizon = 0xd1744d;
      targetFogDensity = this.isNight ? 0.0026 : 0.0006;
    } else if (biomeOrId === 'frost' || biomeOrId === 'frostcrown') {
      dayZenith = 0x2f6099;
      dayHorizon = 0xbde0f7;
      targetFogDensity = this.isNight ? 0.0024 : 0.00048;
    } else if (biomeOrId === 'zephyr' || biomeOrId === 'zephyr_coast' || biomeOrId === 'sky_spires') {
      dayZenith = 0x1a6ed6;
      dayHorizon = 0xb2e3ff;
      targetFogDensity = this.isNight ? 0.0022 : 0.00038;
    } else if (biomeOrId === 'desert' || biomeOrId === 'sunspire_desert') {
      dayZenith = 0x2d6da8;
      dayHorizon = 0xebd1a4;
      targetFogDensity = this.isNight ? 0.0024 : 0.00048;
    } else if (biomeOrId === 'jade' || biomeOrId === 'jade_bamboo') {
      dayZenith = 0x195c78;
      dayHorizon = 0x9cd4cc;
      targetFogDensity = this.isNight ? 0.0026 : 0.00052;
    } else if (biomeOrId === 'twilight' || biomeOrId === 'twilight_marsh') {
      dayZenith = 0x2f2559;
      dayHorizon = 0x8d72b3;
      targetFogDensity = this.isNight ? 0.0030 : 0.00068;
    }

    this._dayZenithCol.setHex(dayZenith);
    this._dayHorizonCol.setHex(dayHorizon);
    this._targetZCol
      .lerpColors(this._nightZenith, this._dayZenithCol, dayFactor)
      .lerp(this._sunsetZenith, sunsetFactor * 0.58);
    this._targetHCol
      .lerpColors(this._nightHorizon, this._dayHorizonCol, dayFactor)
      .lerp(h >= 4.5 && h < 10 ? this._dawnHorizon : this._duskHorizon, sunsetFactor * 0.78);
    this._targetCloud
      .lerpColors(this._cDarkCloud, this._cWhite, dayFactor)
      .lerp(this._cSunsetCloud, sunsetFactor * 0.65);

    this.skyUniforms.uZenithColor.value.lerp(this._targetZCol, lerpRate);
    this.skyUniforms.uHorizonColor.value.lerp(this._targetHCol, lerpRate);
    this.skyUniforms.uCloudTint.value.lerp(this._targetCloud, lerpRate);
    this.fog.color.copy(this.skyUniforms.uHorizonColor.value);
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, targetFogDensity, lerpRate);
  }

  public resize(width: number, height: number) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  public scheduleSoftwareFrame(cb: () => void, assignId: (id: number) => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        assignId(window.setTimeout(poll, 5));
      } else {
        if (sync) gl.deleteSync(sync);
        assignId(window.setTimeout(cb, 28));
      }
    };
    assignId(window.setTimeout(poll, 5));
  }

  public dispose() {
    if (this.onContextLostBound) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound, false);
    }
    if (this.onContextRestoredBound) {
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound, false);
    }
    this.skyMesh.geometry.dispose();
    (this.skyMesh.material as THREE.Material).dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
