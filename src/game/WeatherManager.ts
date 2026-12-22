import * as THREE from 'three';
import { WeatherType } from './types';

export class WeatherManager {
  public readonly group = new THREE.Group();
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;
  private maxDrops: number;
  private currentWeather: WeatherType = 'clear';
  public rainIntensity = 0; // 0..1 smoothed
  public roadWetness = 0; // 0..1 smoothed (affects road reflectivity)
  public windStrength = 0.25;
  public waveChop = 0.92;

  constructor(maxDrops = 1200) {
    this.maxDrops = maxDrops;
    this.rainPositions = new Float32Array(maxDrops * 2 * 3);
    for (let i = 0; i < maxDrops; i++) {
      const rx = (Math.random() - 0.5) * 90;
      const ry = Math.random() * 44;
      const rz = (Math.random() - 0.5) * 90;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx - 0.12;
      this.rainPositions[idx + 4] = ry - 1.35;
      this.rainPositions[idx + 5] = rz - 0.08;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xcfe2f2,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.group.add(this.rainLines);
  }

  public setWeather(w: WeatherType): void {
    this.currentWeather = w;
  }

  public getWeather(): WeatherType {
    return this.currentWeather;
  }

  public update(dt: number, focusX: number, focusY: number, focusZ: number, activeDropsCap: number): void {
    const targetRain =
      this.currentWeather === 'heavy_rain'
        ? 1.0
        : this.currentWeather === 'rain'
          ? 0.58
          : 0;
    const targetWet =
      this.currentWeather === 'heavy_rain'
        ? 1.0
        : this.currentWeather === 'rain'
          ? 0.78
          : this.currentWeather === 'cloudy'
            ? 0.16
            : 0;
    const targetWind =
      this.currentWeather === 'heavy_rain'
        ? 0.95
        : this.currentWeather === 'rain'
          ? 0.62
          : this.currentWeather === 'cloudy'
            ? 0.42
            : 0.24;
    const targetChop =
      this.currentWeather === 'heavy_rain'
        ? 1.48
        : this.currentWeather === 'rain'
          ? 1.22
          : this.currentWeather === 'cloudy'
            ? 1.05
            : 0.92;

    this.rainIntensity = THREE.MathUtils.damp(this.rainIntensity, targetRain, 1.4, dt);
    this.roadWetness = THREE.MathUtils.damp(this.roadWetness, targetWet, 0.5, dt);
    this.windStrength = THREE.MathUtils.damp(this.windStrength, targetWind, 1.0, dt);
    this.waveChop = THREE.MathUtils.damp(this.waveChop, targetChop, 0.8, dt);

    const mat = this.rainLines.material as THREE.LineBasicMaterial;
    if (this.rainIntensity > 0.03) {
      this.rainLines.visible = true;
      mat.opacity = this.rainIntensity * 0.46;
      const drawDrops = Math.min(this.maxDrops, Math.floor(activeDropsCap * (0.45 + 0.55 * this.rainIntensity)));
      this.rainLines.geometry.setDrawRange(0, drawDrops * 2);

      const fallSpeed = 34 + this.rainIntensity * 16;
      const windX = -5.5 * this.windStrength;
      const arr = this.rainPositions;
      for (let i = 0; i < drawDrops; i++) {
        const idx = i * 6;
        let x = arr[idx] + windX * dt;
        let y = arr[idx + 1] - fallSpeed * dt;
        let z = arr[idx + 2];
        if (y < focusY - 4) {
          y = focusY + 34 + Math.random() * 14;
          x = focusX + (Math.random() - 0.5) * 90;
          z = focusZ + (Math.random() - 0.5) * 90;
        }
        arr[idx] = x;
        arr[idx + 1] = y;
        arr[idx + 2] = z;
        arr[idx + 3] = x + windX * 0.045;
        arr[idx + 4] = y - (1.1 + this.rainIntensity * 0.7);
        arr[idx + 5] = z;
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    } else {
      this.rainLines.visible = false;
      mat.opacity = 0;
    }
  }

  public dispose(): void {
    this.rainLines.geometry.dispose();
    (this.rainLines.material as THREE.Material).dispose();
  }
}
