import * as THREE from 'three';
import { WeatherType } from './types';

export interface LightingSnapshot {
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  skyTopColor: THREE.Color;
  horizonColor: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  isNight: boolean;
  streetLightFactor: number;
}

export class LightingManager {
  public readonly sunLight: THREE.DirectionalLight;
  public readonly fillLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly skyMesh: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private fog: THREE.FogExp2;
  private sunDir = new THREE.Vector3();
  private tmpColorA = new THREE.Color();
  private tmpColorB = new THREE.Color();
  private skyTop = new THREE.Color();
  private horizon = new THREE.Color();
  private fogColor = new THREE.Color();
  private sunColor = new THREE.Color();
  public isNight = false;
  public streetLightFactor = 0;

  constructor(scene: THREE.Scene, shadowMapSize: number, shadowEnabled: boolean) {
    this.sunLight = new THREE.DirectionalLight(0xffe1b8, 2.2);
    this.sunLight.position.set(-80, 75, 110);
    this.sunLight.castShadow = shadowEnabled;
    this.sunLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 280;
    const d = 72;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight(0x7ca7d6, 0.55);
    this.fillLight.position.set(70, 40, -60);
    scene.add(this.fillLight);

    this.hemiLight = new THREE.HemisphereLight(0x9bc4e8, 0x5c5345, 0.85);
    scene.add(this.hemiLight);

    this.fog = new THREE.FogExp2(0xd9c7ad, 0.0014);
    scene.fog = this.fog;

    // Procedural atmospheric scattering sky dome
    const skyGeo = new THREE.SphereGeometry(2400, 28, 18);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x2d6aa3) },
        uHorizonColor: { value: new THREE.Color(0xebcaa0) },
        uSunDir: { value: new THREE.Vector3(-0.6, 0.3, 0.7).normalize() },
        uSunColor: { value: new THREE.Color(0xffe1a8) },
        uNightFactor: { value: 0.0 },
        uCloudCover: { value: 0.25 },
        uTime: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uNightFactor;
        uniform float uCloudCover;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float vnoise(vec2 p) {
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
          return vnoise(p) * 0.55 + vnoise(p * 2.1 + 3.2) * 0.3 + vnoise(p * 4.3 - 1.7) * 0.15;
        }

        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 sky = mix(uHorizonColor, uTopColor, pow(h, 0.58));

          // Sun disc + warm atmospheric Mie halo
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          float halo = pow(sunDot, 12.0) * 0.35 + pow(sunDot, 80.0) * 0.55;
          float disc = smoothstep(0.9978, 0.9992, sunDot);
          float sunVis = smoothstep(-0.08, 0.08, uSunDir.y);
          sky += uSunColor * (halo + disc * 2.2) * sunVis;

          // Subtle coastal drifting clouds
          if (d.y > 0.02) {
            vec2 cuv = d.xz / (d.y + 0.18) * 1.45 + vec2(uTime * 0.008, uTime * 0.003);
            float n = fbm(cuv);
            float cloudMask = smoothstep(0.58 - uCloudCover * 0.32, 0.85 - uCloudCover * 0.25, n);
            cloudMask *= smoothstep(0.02, 0.18, d.y);
            vec3 cloudCol = mix(vec3(0.94, 0.94, 0.96), uSunColor * 1.15, clamp(pow(sunDot, 4.0) * 0.7 + (1.0 - sunVis) * 0.05, 0.0, 1.0));
            cloudCol = mix(cloudCol, vec3(0.18, 0.22, 0.3), uNightFactor * 0.82);
            sky = mix(sky, cloudCol, cloudMask * (0.45 + uCloudCover * 0.42));
          }

          // Subtle stars at night
          if (uNightFactor > 0.2 && d.y > 0.08) {
            float s = hash(floor(d.xz / (d.y + 0.01) * 180.0));
            if (s > 0.9945) {
              sky += vec3(0.85, 0.9, 1.0) * uNightFactor * smoothstep(0.08, 0.35, d.y) * 0.75;
            }
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    scene.add(this.skyMesh);
  }

  public applyShadowQuality(shadowMapSize: number, shadowEnabled: boolean, shadowDistance: number): void {
    this.sunLight.castShadow = shadowEnabled;
    if (this.sunLight.shadow.mapSize.x !== shadowMapSize) {
      this.sunLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    this.sunLight.shadow.camera.left = -shadowDistance;
    this.sunLight.shadow.camera.right = shadowDistance;
    this.sunLight.shadow.camera.top = shadowDistance;
    this.sunLight.shadow.camera.bottom = -shadowDistance;
    this.sunLight.shadow.camera.updateProjectionMatrix();
  }

  public update(
    timeOfDay: number,
    weather: WeatherType,
    elapsedTime: number,
    focusX: number,
    focusZ: number,
    fogDensityScale: number,
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene
  ): LightingSnapshot {
    // Sun arc: sunrise ~6, noon ~12, sunset ~18.5
    const angle = ((timeOfDay - 6) / 12) * Math.PI;
    const sunY = Math.sin(angle);
    const sunX = -Math.cos(angle) * 0.86;
    const sunZ = 0.52;
    this.sunDir.set(sunX, Math.max(-0.5, sunY), sunZ).normalize();

    const dayFactor = THREE.MathUtils.clamp((sunY + 0.14) / 0.45, 0, 1);
    const goldenFactor = Math.exp(-Math.pow((sunY - 0.16) / 0.24, 2));
    const nightFactor = 1 - dayFactor;
    this.isNight = dayFactor < 0.28;
    this.streetLightFactor = THREE.MathUtils.clamp((0.28 - sunY) / 0.35, 0, 1);

    const stormFactor = weather === 'heavy_rain' ? 0.85 : weather === 'rain' ? 0.58 : weather === 'cloudy' ? 0.35 : 0;

    // Sky colors blended across night / golden hour / crisp coastal midday
    this.tmpColorA.setHex(0x091322); // night top
    this.tmpColorB.setHex(0x2a6ba8); // day top
    this.skyTop.copy(this.tmpColorA).lerp(this.tmpColorB, dayFactor);
    this.tmpColorA.setHex(0x3a527a);
    this.skyTop.lerp(this.tmpColorA, goldenFactor * 0.38);

    this.tmpColorA.setHex(0x132033); // night horizon
    this.tmpColorB.setHex(0xc9dfed); // day horizon
    this.horizon.copy(this.tmpColorA).lerp(this.tmpColorB, dayFactor);
    this.tmpColorA.setHex(0xf2a76b); // golden hour sunset/sunrise
    this.horizon.lerp(this.tmpColorA, goldenFactor * 0.78);

    // Overcast storm desaturation
    if (stormFactor > 0) {
      this.tmpColorA.setHex(this.isNight ? 0x111722 : 0x5c6975);
      this.skyTop.lerp(this.tmpColorA, stormFactor * 0.78);
      this.tmpColorB.setHex(this.isNight ? 0x18212e : 0x828f99);
      this.horizon.lerp(this.tmpColorB, stormFactor * 0.82);
    }

    // Sun / moon directional color & intensity
    this.tmpColorA.setHex(0x88a8db); // moonlight
    this.tmpColorB.setHex(0xfff1dc); // daylight sun
    this.sunColor.copy(this.tmpColorA).lerp(this.tmpColorB, dayFactor);
    this.tmpColorA.setHex(0xffa45b); // golden tint
    this.sunColor.lerp(this.tmpColorA, goldenFactor * 0.65);

    this.sunLight.color.copy(this.sunColor);
    const activeLightY = sunY > 0.02 ? sunY : 0.38;
    const lx = sunY > 0.02 ? sunX : -sunX * 0.7;
    this.sunLight.position.set(focusX + lx * 115, activeLightY * 125, focusZ + sunZ * 100);
    this.sunLight.target.position.set(focusX, 0, focusZ);
    const sunBaseInt = 0.52 + dayFactor * 1.95 - goldenFactor * 0.15;
    this.sunLight.intensity = sunBaseInt * (1 - stormFactor * 0.55);

    this.hemiLight.color.copy(this.skyTop).lerp(new THREE.Color(0xffffff), 0.25);
    this.hemiLight.groundColor.setHex(this.isNight ? 0x181c24 : 0x625a4c);
    this.hemiLight.intensity = (0.38 + dayFactor * 0.58) * (1 + stormFactor * 0.12);

    this.fillLight.color.setHex(this.isNight ? 0x2b4266 : 0x89b3dc);
    this.fillLight.intensity = 0.25 + dayFactor * 0.35;

    // Horizon-matched atmospheric fog
    this.fogColor.copy(this.horizon);
    const fogDensity = (0.00105 + stormFactor * 0.0011 + nightFactor * 0.00035) * fogDensityScale;
    this.fog.color.copy(this.fogColor);
    this.fog.density = fogDensity;
    scene.background = this.fogColor;

    // Balanced exposure by time of day
    renderer.toneMappingExposure = THREE.MathUtils.lerp(1.02, 1.12, dayFactor) + goldenFactor * 0.06;

    // Sky uniforms
    this.skyMesh.position.set(focusX, 0, focusZ);
    this.skyMat.uniforms.uTopColor.value.copy(this.skyTop);
    this.skyMat.uniforms.uHorizonColor.value.copy(this.horizon);
    this.skyMat.uniforms.uSunDir.value.copy(this.sunDir);
    this.skyMat.uniforms.uSunColor.value.copy(this.sunColor);
    this.skyMat.uniforms.uNightFactor.value = nightFactor;
    this.skyMat.uniforms.uCloudCover.value = Math.max(0.18, stormFactor);
    this.skyMat.uniforms.uTime.value = elapsedTime;

    return {
      sunDir: this.sunDir,
      sunColor: this.sunColor,
      skyTopColor: this.skyTop,
      horizonColor: this.horizon,
      fogColor: this.fogColor,
      fogDensity,
      isNight: this.isNight,
      streetLightFactor: this.streetLightFactor,
    };
  }

  public dispose(): void {
    this.skyMesh.geometry.dispose();
    this.skyMat.dispose();
  }
}
