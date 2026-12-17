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
  public isNight = false;
  public inBossCave = false;
  public timeOfDayLabel = 'Day';

  private readonly _sunDir = new THREE.Vector3();
  private readonly _cNightSun = new THREE.Color(0x284063);
  private readonly _cDaySun = new THREE.Color(0xf2e4cc);
  private readonly _cNightHemi = new THREE.Color(0x0c1420);
  private readonly _cDayHemi = new THREE.Color(0x96bab8);
  private readonly _nightZenith = new THREE.Color(0x010205);
  private readonly _nightHorizon = new THREE.Color(0x03060c);
  private readonly _duskHorizon = new THREE.Color(0xd96b27);
  private readonly _dayZenithCol = new THREE.Color();
  private readonly _dayHorizonCol = new THREE.Color();
  private readonly _targetZCol = new THREE.Color();
  private readonly _targetHCol = new THREE.Color();
  private readonly _targetCloud = new THREE.Color();
  private readonly _cDarkCloud = new THREE.Color(0x1f2937);
  private readonly _cWhite = new THREE.Color(0xcbd5e1);

  constructor(container: HTMLElement) {
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.applyQuality('high');

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const horizonHex = 0xaad8f5;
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
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.25, 4800);

    // Warm/cool balanced real-world daylight with earthy ground bounce
    this.hemiLight = new THREE.HemisphereLight(0xdbf0ff, 0x344a2d, 0.96);
    this.scene.add(this.hemiLight);

    const sunDir = new THREE.Vector3(0.55, 0.72, 0.42).normalize();
    this.sunLight = new THREE.DirectionalLight(0xfff5e4, 2.35);
    this.sunLight.position.copy(sunDir).multiplyScalar(140);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 250;
    const d = 54;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // 3rd Rim/Back Directional Light for crisp silhouette & PBR separation
    this.rimLight = new THREE.DirectionalLight(0xc7e6ff, 0.42);
    this.rimLight.position.set(-sunDir.x * 95, 52, -sunDir.z * 95);
    this.rimLight.castShadow = false;
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);

    // Custom GLSL Atmospheric Sky Dome
    this.skyUniforms = {
      uTime: { value: 0 },
      uZenithColor: { value: new THREE.Color(0x2874c9) },
      uHorizonColor: { value: new THREE.Color(horizonHex) },
      uSunDir: { value: sunDir.clone() },
      uCloudTint: { value: new THREE.Color(0xffffff) },
    };

    const skyGeo = new THREE.SphereGeometry(3800, 24, 16);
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
          float a = 0.55;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 3; i++) {
            v += a * noise(p);
            p = rot * p * 2.04;
            a *= 0.48;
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
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    if (q === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else if (q === 'medium') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = true;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.2));
      this.renderer.shadowMap.enabled = true;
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

    // Day (06:00 -> 21:00, 15 in-game hrs over 40 real min); Night (21:00 -> 06:00, 9 in-game hrs over 20 real min)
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
      this.timeOfDayLabel = 'Night';
    } else if (h >= 19.3) {
      this.timeOfDayLabel = 'Dusk';
    } else if (h < 7.2) {
      this.timeOfDayLabel = 'Dawn';
    } else {
      this.timeOfDayLabel = 'Day';
    }

    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.03) / 0.43, 0, 1);
    const twilight = THREE.MathUtils.clamp(1 - Math.abs(sunElev) * 3.8, 0, 1);

    // Keep directional shadow caster above the horizon (sun by day, faint moon by night)
    this._sunDir
      .set(sunHoriz * 0.65, Math.max(0.24, Math.abs(sunElev) * 0.8), 0.42)
      .normalize();
    this.skyUniforms.uSunDir.value.copy(this._sunDir);

    const sx = Math.round(playerPos.x * 0.5) * 2;
    const sy = Math.round(playerPos.y * 0.5) * 2;
    const sz = Math.round(playerPos.z * 0.5) * 2;
    this.sunLight.target.position.set(sx, sy, sz);
    this.sunLight.position
      .copy(this._sunDir)
      .multiplyScalar(120)
      .add(this.sunLight.target.position);

    this.rimLight.target.position.set(playerPos.x, playerPos.y, playerPos.z);
    this.rimLight.position.set(
      playerPos.x - this._sunDir.x * 110,
      playerPos.y + 48,
      playerPos.z - this._sunDir.z * 110
    );
    if (this.inBossCave) {
      this.skyMesh.visible = false;
      this.sunLight.intensity = 0.015;
      this.hemiLight.intensity = 0.02;
      this.rimLight.intensity = 0.015;
      this.scene.environmentIntensity = 0.025;
      this.skyUniforms.uZenithColor.value.setHex(0x010205);
      this.skyUniforms.uHorizonColor.value.setHex(0x020307);
      this.fog.color.setHex(0x020307);
      this.fog.density = 0.028;
      return;
    }
    this.skyMesh.visible = true;

    this.rimLight.intensity = THREE.MathUtils.lerp(0.008, 0.52, dayFactor);
    this.sunLight.intensity = THREE.MathUtils.lerp(0.014, 1.72, dayFactor);
    this.sunLight.color.lerpColors(this._cNightSun, this._cDaySun, dayFactor);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.015, 0.76, dayFactor);
    this.hemiLight.color.lerpColors(this._cNightHemi, this._cDayHemi, dayFactor);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.016, 0.7, dayFactor);

    // Bright, vibrant emerald sky palette by day; pitch-dark moonlit night requiring Torch [T]
    let dayZenith = 0x2672c8;
    let dayHorizon = 0xaad8f5;
    let targetFogDensity = this.isNight ? 0.0155 : 0.00072;

    if (biomeOrId === 'cinder' || biomeOrId === 'cinderpeak') {
      dayZenith = 0x262228;
      dayHorizon = 0x9c4c34;
      targetFogDensity = this.isNight ? 0.0165 : 0.0012;
    } else if (biomeOrId === 'frost' || biomeOrId === 'frostcrown') {
      dayZenith = 0x2b4a69;
      dayHorizon = 0x8aa8c4;
      targetFogDensity = this.isNight ? 0.015 : 0.0011;
    } else if (biomeOrId === 'zephyr' || biomeOrId === 'zephyr_coast' || biomeOrId === 'sky_spires') {
      dayZenith = 0x183c5c;
      dayHorizon = 0x5c8194;
      targetFogDensity = this.isNight ? 0.0155 : 0.0011;
    } else if (biomeOrId === 'desert' || biomeOrId === 'sunspire_desert') {
      dayZenith = 0x2c4b66;
      dayHorizon = 0xb5915b;
      targetFogDensity = this.isNight ? 0.015 : 0.0011;
    } else if (biomeOrId === 'jade' || biomeOrId === 'jade_bamboo') {
      dayZenith = 0x0f302c;
      dayHorizon = 0x3c695b;
      targetFogDensity = this.isNight ? 0.0165 : 0.0015;
    } else if (biomeOrId === 'twilight' || biomeOrId === 'twilight_marsh') {
      dayZenith = 0x1f1138;
      dayHorizon = 0x51386b;
      targetFogDensity = this.isNight ? 0.0175 : 0.0018;
    }

    this._dayZenithCol.setHex(dayZenith);
    this._dayHorizonCol.setHex(dayHorizon);
    this._targetZCol.lerpColors(this._nightZenith, this._dayZenithCol, dayFactor);
    this._targetHCol
      .lerpColors(this._nightHorizon, this._dayHorizonCol, dayFactor)
      .lerp(this._duskHorizon, twilight * 0.48);
    this._targetCloud.lerpColors(this._cDarkCloud, this._cWhite, dayFactor);

    const lerpRate = Math.min(1, dt * 1.8);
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
