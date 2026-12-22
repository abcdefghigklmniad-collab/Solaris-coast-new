import * as THREE from 'three';
import { SEA_LEVEL, ISLAND_CENTER } from './WorldData';

export class WaterManager {
  public readonly group = new THREE.Group();
  private nearMaterial: THREE.ShaderMaterial;
  private farMaterial: THREE.ShaderMaterial;
  private nearMesh: THREE.Mesh;
  private farMesh: THREE.Mesh;
  private uniforms: Record<string, THREE.IUniform>;

  constructor() {
    this.uniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.6, 0.35, 0.7).normalize() },
      uSunColor: { value: new THREE.Color(0xffd296) },
      uSkyColor: { value: new THREE.Color(0x5b95c4) },
      uHorizonColor: { value: new THREE.Color(0xe8c499) },
      uDeepColor: { value: new THREE.Color(0x0c3448) },
      uShallowColor: { value: new THREE.Color(0x1f828a) },
      uFoamColor: { value: new THREE.Color(0xf0f4f5) },
      uFogColor: { value: new THREE.Color(0xcebca4) },
      uFogDensity: { value: 0.0014 },
      uWeatherChop: { value: 1.0 },
      uIslandCenter: { value: new THREE.Vector2(ISLAND_CENTER.x, ISLAND_CENTER.z) },
    };

    const vertexShader = /* glsl */ `
      uniform float uTime;
      uniform float uWeatherChop;
      varying vec3 vWorldPos;
      varying vec3 vWaveNormal;
      varying float vWaveHeight;

      // Multi-frequency Gerstner-like wave sum for organic coastal swell
      vec2 waveSample(vec2 p, float t, float chop, out float h) {
        float w1 = sin(p.x * 0.048 + p.y * 0.064 + t * 1.15) * 0.42;
        float w2 = sin(p.x * -0.085 + p.y * 0.052 + t * 1.55) * 0.24;
        float w3 = sin(p.x * 0.14 - p.y * 0.11 + t * 2.15) * 0.13;
        float w4 = sin(p.x * 0.27 + p.y * 0.23 - t * 2.65) * 0.06;
        h = (w1 + w2 + w3 + w4) * chop;

        float dhx = (
          cos(p.x * 0.048 + p.y * 0.064 + t * 1.15) * 0.048 * 0.42 +
          cos(p.x * -0.085 + p.y * 0.052 + t * 1.55) * -0.085 * 0.24 +
          cos(p.x * 0.14 - p.y * 0.11 + t * 2.15) * 0.14 * 0.13 +
          cos(p.x * 0.27 + p.y * 0.23 - t * 2.65) * 0.27 * 0.06
        ) * chop;
        float dhz = (
          cos(p.x * 0.048 + p.y * 0.064 + t * 1.15) * 0.064 * 0.42 +
          cos(p.x * -0.085 + p.y * 0.052 + t * 1.55) * 0.052 * 0.24 +
          cos(p.x * 0.14 - p.y * 0.11 + t * 2.15) * -0.11 * 0.13 +
          cos(p.x * 0.27 + p.y * 0.23 - t * 2.65) * 0.23 * 0.06
        ) * chop;
        return vec2(dhx, dhz);
      }

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float h = 0.0;
        vec2 grad = waveSample(wp.xz, uTime, uWeatherChop, h);
        wp.y += h;
        vWorldPos = wp.xyz;
        vWaveHeight = h;
        vWaveNormal = normalize(vec3(-grad.x * 2.2, 1.0, -grad.y * 2.2));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `;

    const fragmentShader = /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFoamColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uWeatherChop;
      uniform vec2 uIslandCenter;
      varying vec3 vWorldPos;
      varying vec3 vWaveNormal;
      varying float vWaveHeight;

      // Fast procedural micro-normal ripple detail
      float ripple(vec2 p) {
        return sin(p.x * 0.65 + uTime * 1.9) * cos(p.y * 0.72 - uTime * 1.45) * 0.5
             + sin(p.x * 1.35 - p.y * 1.15 + uTime * 2.4) * 0.25;
      }

      void main() {
        vec2 xz = vWorldPos.xz;
        float distCam = length(cameraPosition - vWorldPos);

        // Distance-based wave ripple LOD (cheaper at far distance)
        vec3 N = normalize(vWaveNormal);
        if (distCam < 380.0) {
          float detailFade = 1.0 - smoothstep(140.0, 380.0, distCam);
          float r1 = ripple(xz * 0.42);
          float r2 = ripple(xz * 0.42 + vec2(0.35, 0.0));
          float r3 = ripple(xz * 0.42 + vec2(0.0, 0.35));
          vec3 micro = vec3((r1 - r2) * 0.28, 0.0, (r1 - r3) * 0.28) * detailFade * uWeatherChop;
          N = normalize(N + micro);
        }

        vec3 V = normalize(cameraPosition - vWorldPos);
        float NoV = max(dot(N, V), 0.02);
        // Schlick Fresnel reflection
        float fresnel = 0.04 + 0.96 * pow(1.0 - NoV, 4.2);

        // Coastal shallowness estimate (mainland shoreline + Hole in the Wall island shelf)
        float coastCurve = 124.0 + sin(xz.x * 0.0085) * 18.0 + cos(xz.x * 0.017) * 8.0;
        float mainDist = abs(xz.y - (coastCurve - 2.0));
        float onMainShelf = step(-380.0, xz.x) * step(xz.x, 380.0);
        float shoreMain = exp(-max(0.0, xz.y - (coastCurve - 12.0)) * 0.028) * onMainShelf;

        vec2 id = vec2((xz.x - uIslandCenter.x) * 0.82, (xz.y - uIslandCenter.y) * 1.05);
        float islandDist = length(id);
        float shoreIsland = smoothstep(138.0, 88.0, islandDist);

        float shallow = clamp(max(shoreMain * (1.0 - smoothstep(coastCurve + 95.0, coastCurve + 210.0, xz.y)), shoreIsland), 0.0, 1.0);

        // Base water depth coloring
        vec3 baseWater = mix(uDeepColor, uShallowColor, shallow * 0.85);
        // Subsurface sunlit turquoise crest glow
        float crest = smoothstep(0.12, 0.65, vWaveHeight);
        baseWater += vec3(0.03, 0.14, 0.13) * crest * (0.5 + 0.5 * max(dot(uSunDir, vec3(0.0, 1.0, 0.0)), 0.0));

        // Sky & horizon reflection
        vec3 R = reflect(-V, N);
        float skyGrad = clamp(R.y * 1.5, 0.0, 1.0);
        vec3 reflColor = mix(uHorizonColor, uSkyColor, smoothstep(0.0, 0.55, skyGrad));

        vec3 col = mix(baseWater, reflColor, clamp(fresnel * 0.9, 0.08, 0.92));

        // Sun specular glitter + broad sheen
        vec3 H = normalize(V + uSunDir);
        float specTight = pow(max(dot(N, H), 0.0), 180.0);
        float specBroad = pow(max(dot(N, H), 0.0), 24.0);
        float sunAbove = smoothstep(-0.08, 0.12, uSunDir.y);
        col += uSunColor * (specTight * 2.1 + specBroad * 0.24) * sunAbove;

        // Animated shoreline foam bands (mainland beach + Hole in the Wall)
        float surfWave = sin(xz.y * 0.22 - uTime * 2.0 + sin(xz.x * 0.07) * 2.4);
        float foamMain = smoothstep(26.0, 5.0, mainDist) * (0.42 + 0.58 * smoothstep(0.1, 0.9, surfWave)) * onMainShelf;
        float islandSurf = sin(islandDist * 0.28 - uTime * 1.85);
        float foamIsland = smoothstep(116.0, 92.0, islandDist) * smoothstep(66.0, 86.0, islandDist) * (0.45 + 0.55 * smoothstep(0.0, 0.9, islandSurf));
        // Subtle open-water whitecaps during higher chop
        float whitecap = smoothstep(0.46, 0.78, vWaveHeight) * clamp(uWeatherChop - 0.7, 0.0, 1.0) * 0.55;
        float foam = clamp(max(max(foamMain, foamIsland), whitecap), 0.0, 1.0);
        col = mix(col, uFoamColor, foam * 0.78);

        // Exponential atmospheric distance fog matching sky horizon
        float fogAmt = 1.0 - exp(-pow(distCam * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogAmt, 0.0, 1.0));

        float alpha = mix(0.84, 0.98, clamp(distCam / 140.0, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `;

    // High-density near ocean mesh centered on player bay + Hole in the Wall
    const nearGeo = new THREE.PlaneGeometry(1100, 1100, 112, 112);
    nearGeo.rotateX(-Math.PI / 2);
    this.nearMaterial = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
    });
    this.nearMesh = new THREE.Mesh(nearGeo, this.nearMaterial);
    this.nearMesh.position.set(0, SEA_LEVEL, 180);
    this.nearMesh.renderOrder = 2;
    this.group.add(this.nearMesh);

    // Low-density horizon ocean apron (LOD outer ring)
    const farGeo = new THREE.RingGeometry(520, 2600, 48, 4);
    farGeo.rotateX(-Math.PI / 2);
    this.farMaterial = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vWaveNormal;
        varying float vWaveHeight;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWaveNormal = vec3(0.0, 1.0, 0.0);
          vWaveHeight = 0.0;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader,
      transparent: false,
    });
    this.farMesh = new THREE.Mesh(farGeo, this.farMaterial);
    this.farMesh.position.set(0, SEA_LEVEL - 0.12, 180);
    this.group.add(this.farMesh);
  }

  public update(
    time: number,
    sunDir: THREE.Vector3,
    sunColor: THREE.Color,
    skyColor: THREE.Color,
    horizonColor: THREE.Color,
    fogColor: THREE.Color,
    fogDensity: number,
    weatherChop: number
  ): void {
    this.uniforms.uTime.value = time;
    (this.uniforms.uSunDir.value as THREE.Vector3).copy(sunDir);
    (this.uniforms.uSunColor.value as THREE.Color).copy(sunColor);
    (this.uniforms.uSkyColor.value as THREE.Color).copy(skyColor);
    (this.uniforms.uHorizonColor.value as THREE.Color).copy(horizonColor);
    (this.uniforms.uFogColor.value as THREE.Color).copy(fogColor);
    this.uniforms.uFogDensity.value = fogDensity;
    this.uniforms.uWeatherChop.value = weatherChop;
  }

  public dispose(): void {
    this.nearMesh.geometry.dispose();
    this.farMesh.geometry.dispose();
    this.nearMaterial.dispose();
    this.farMaterial.dispose();
  }
}
