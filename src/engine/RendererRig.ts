import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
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
  private pmremTex: THREE.Texture;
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
  public timeOfDayLabel = 'Day';

  private readonly _sunDir = new THREE.Vector3();
  private readonly _cNightSun = new THREE.Color(0x162447);
  private readonly _cDaySun = new THREE.Color(0xfff1d4);
  private readonly _cNightHemi = new THREE.Color(0x0c162e);
  private readonly _cDayHemi = new THREE.Color(0xbce0ff);
  private readonly _nightZenith = new THREE.Color(0x02040a);
  private readonly _nightHorizon = new THREE.Color(0x050b18);
  private readonly _duskHorizon = new THREE.Color(0xf29050);
  private readonly _dawnHorizon = new THREE.Color(0xffb580);
  private readonly _dayZenithCol = new THREE.Color();
  private readonly _dayHorizonCol = new THREE.Color();
  private readonly _targetZCol = new THREE.Color();
  private readonly _targetHCol = new THREE.Color();
  private readonly _targetCloud = new THREE.Color();
  private readonly _cDarkCloud = new THREE.Color(0x3a4f78);
  private readonly _cWhite = new THREE.Color(0xffffff);

  constructor(container: HTMLElement) {
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.applyQuality('medium');

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const horizonHex = 0xc6e9ff;
    this.fog = new THREE.FogExp2(horizonHex, 0.00024);
    this.scene.fog = this.fog;

    // Mandatory studio environment map for crisp metallic/crystal reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.pmremTex = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.pmremTex;
    roomEnv.dispose();
    pmrem.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.28, 2600);

    // Warm golden sunlit sky + soft cool mauve-olive ground bounce (matches reference art palette)
    this.hemiLight = new THREE.HemisphereLight(0xdaf0ff, 0x5d6150, 1.05);
    this.scene.add(this.hemiLight);

    const sunDir = new THREE.Vector3(0.55, 0.72, 0.42).normalize();
    this.sunLight = new THREE.DirectionalLight(0xfff2d8, 2.45);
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
      uZenithColor: { value: new THREE.Color(0x1f6fd4) },
      uHorizonColor: { value: new THREE.Color(horizonHex) },
      uSunDir: { value: sunDir.clone() },
      uCloudTint: { value: new THREE.Color(0xffffff) },
    };

    const skyGeo = new THREE.SphereGeometry(2000, 18, 12);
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

          // Layered realistic cumulus cloud deck above horizon
          if (dir.y > 0.015) {
            vec2 uv = dir.xz / (dir.y + 0.19);
            float cBase = fbm(uv * 0.95 + vec2(uTime * 0.006, uTime * 0.003));
            float cDetail = fbm(uv * 2.3 - vec2(uTime * 0.011, 0.0));
            float c = cBase * 0.72 + cDetail * 0.28;
            float cloudMask = smoothstep(0.49, 0.76, c) * smoothstep(0.015, 0.20, dir.y);
            vec3 cloudShadow = mix(uHorizonColor * 0.72, uCloudTint * 0.78, 0.5);
            vec3 cloudLit = uCloudTint + vec3(0.08, 0.06, 0.02) * pow(sunDot, 3.0);
            vec3 cloudCol = mix(cloudShadow, cloudLit, smoothstep(0.45, 0.75, c));
            sky = mix(sky, cloudCol, cloudMask * 0.68);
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
      this.renderer.setPixelRatio(0.85);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    if (q === 'low') {
      this.renderer.setPixelRatio(Math.min(1, this.adaptiveScale));
      this.renderer.shadowMap.enabled = false;
    } else if (q === 'medium') {
      this.renderer.setPixelRatio(Math.min(1.0, this.adaptiveScale));
      this.renderer.shadowMap.enabled = true;
      if (this.sunLight && this.sunLight.shadow.mapSize.x !== 512) {
        this.sunLight.shadow.mapSize.set(512, 512);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25) * this.adaptiveScale);
      this.renderer.shadowMap.enabled = true;
      if (this.sunLight && this.sunLight.shadow.mapSize.x !== 1024) {
        this.sunLight.shadow.mapSize.set(1024, 1024);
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
    if (avgFps < 38) {
      nextScale = Math.max(0.62, this.adaptiveScale - 0.14);
    } else if (avgFps < 52) {
      nextScale = Math.max(0.68, this.adaptiveScale - 0.08);
    } else if (avgFps > 57 && this.adaptiveScale < 1.0) {
      nextScale = Math.min(1.0, this.adaptiveScale + 0.04);
    }
    if (Math.abs(nextScale - this.adaptiveScale) >= 0.06) {
      this.adaptiveScale = nextScale;
      const baseDpr = this.quality === 'high' ? Math.min(window.devicePixelRatio || 1, 1.2) : 1.0;
      this.renderer.setPixelRatio(Math.max(0.65, baseDpr * this.adaptiveScale));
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
        // Bright, dramatic fire-lit circular rocky colosseum sky & lighting (never pitch-black!)
        this.skyMesh.visible = true;
        this.sunLight.intensity = 0.95;
        this.sunLight.color.setHex(0xffc98b);
        this.hemiLight.intensity = 1.05;
        this.hemiLight.color.setHex(0xffb878);
        this.rimLight.intensity = 0.85;
        this.scene.environmentIntensity = 0.72;
        this.skyUniforms.uZenithColor.value.setHex(0x1e0e33);
        this.skyUniforms.uHorizonColor.value.setHex(0x7c2d12);
        this.fog.color.setHex(0x2d1424);
        this.fog.density = 0.00085;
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

    // Pitch-dark atmospheric night (~90% darker than before so Torch/Campfire truly matter!)
    this.rimLight.intensity = THREE.MathUtils.lerp(0.03, 0.58, dayFactor);
    this.sunLight.intensity = THREE.MathUtils.lerp(0.045, 2.25, dayFactor);
    this.sunLight.color.lerpColors(this._cNightSun, this._cDaySun, dayFactor);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.055, 1.02, dayFactor);
    this.hemiLight.color.lerpColors(this._cNightHemi, this._cDayHemi, dayFactor);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.04, 0.82, dayFactor);

    // Vivid azure-blue sky with sunlit creamy horizon matching the 4 reference images
    let dayZenith = 0x1d6ed6;
    let dayHorizon = 0xbbe4fc;
    let targetFogDensity = this.isNight ? 0.0044 : 0.00038;

    if (biomeOrId === 'cinder' || biomeOrId === 'cinderpeak') {
      dayZenith = 0x3b2c36;
      dayHorizon = 0xd1744d;
      targetFogDensity = this.isNight ? 0.003 : 0.00065;
    } else if (biomeOrId === 'frost' || biomeOrId === 'frostcrown') {
      dayZenith = 0x2f6099;
      dayHorizon = 0xbde0f7;
      targetFogDensity = this.isNight ? 0.0026 : 0.00055;
    } else if (biomeOrId === 'zephyr' || biomeOrId === 'zephyr_coast' || biomeOrId === 'sky_spires') {
      dayZenith = 0x1d68c2;
      dayHorizon = 0xb2ddf5;
      targetFogDensity = this.isNight ? 0.0024 : 0.00045;
    } else if (biomeOrId === 'desert' || biomeOrId === 'sunspire_desert') {
      dayZenith = 0x2d6da8;
      dayHorizon = 0xebd1a4;
      targetFogDensity = this.isNight ? 0.0025 : 0.00052;
    } else if (biomeOrId === 'jade' || biomeOrId === 'jade_bamboo') {
      dayZenith = 0x195c78;
      dayHorizon = 0x9cd4cc;
      targetFogDensity = this.isNight ? 0.0028 : 0.00062;
    } else if (biomeOrId === 'twilight' || biomeOrId === 'twilight_marsh') {
      dayZenith = 0x2f2559;
      dayHorizon = 0x8d72b3;
      targetFogDensity = this.isNight ? 0.0032 : 0.00072;
    }

    this._dayZenithCol.setHex(dayZenith);
    this._dayHorizonCol.setHex(dayHorizon);
    this._targetZCol.lerpColors(this._nightZenith, this._dayZenithCol, dayFactor);
    this._targetHCol
      .lerpColors(this._nightHorizon, this._dayHorizonCol, dayFactor)
      .lerp(h >= 4.5 && h < 10 ? this._dawnHorizon : this._duskHorizon, twilight * 0.42);
    this._targetCloud.lerpColors(this._cDarkCloud, this._cWhite, dayFactor);

    const lerpRate = Math.min(1, Math.max(0.05, dt * 2.4));
    this.skyUniforms.uZenithColor.value.lerp(this._targetZCol, lerpRate);
    this.skyUniforms.uHorizonColor.value.lerp(this._targetHCol, lerpRate);
    this.skyUniforms.uCloudTint.value.lerp(this._targetCloud, lerpRate);
    this.fog.color.copy(this.skyUniforms.uHorizonColor.value);
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, targetFogDensity, lerpRate);
  }

  public resize(width: number, height: number) {
    if (width <= 0 || height <= 0) return;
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
    this.pmremTex.dispose();
    this.skyMesh.geometry.dispose();
    (this.skyMesh.material as THREE.Material).dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
