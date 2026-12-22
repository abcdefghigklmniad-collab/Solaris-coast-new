import { QualityPreset } from './types';

export interface QualityProfile {
  maxPixelRatio: number;
  shadowMapSize: number;
  shadowEnabled: boolean;
  shadowDistance: number;
  streamRadiusChunks: number;
  rainParticleCount: number;
  npcNearDistance: number;
  fogDensityScale: number;
}

export const QUALITY_PROFILES: Record<QualityPreset, QualityProfile> = {
  high: {
    maxPixelRatio: 2.0,
    shadowMapSize: 2048,
    shadowEnabled: true,
    shadowDistance: 95,
    streamRadiusChunks: 5,
    rainParticleCount: 1600,
    npcNearDistance: 95,
    fogDensityScale: 0.9,
  },
  balanced: {
    maxPixelRatio: 1.5,
    shadowMapSize: 1024,
    shadowEnabled: true,
    shadowDistance: 68,
    streamRadiusChunks: 4,
    rainParticleCount: 950,
    npcNearDistance: 68,
    fogDensityScale: 1.0,
  },
  performance: {
    maxPixelRatio: 1.15,
    shadowMapSize: 512,
    shadowEnabled: true,
    shadowDistance: 46,
    streamRadiusChunks: 3,
    rainParticleCount: 480,
    npcNearDistance: 48,
    fogDensityScale: 1.12,
  },
};

export function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class PerformanceManager {
  public readonly isSoftwareGl: boolean;
  private preset: QualityPreset;
  private adaptiveEnabled = true;
  private renderScale = 1.0;
  private frameTimes: number[] = [];
  private accumTime = 0;
  private accumFrames = 0;
  public fps = 60;
  public avgFrameMs = 16.6;
  private lastScaleChange = 0;

  constructor(initialPreset: QualityPreset = 'balanced', isSoftwareGl = false) {
    this.isSoftwareGl = isSoftwareGl;
    this.preset = initialPreset;
    if (this.isSoftwareGl) {
      this.renderScale = 1.0;
    }
  }

  public getProfile(): QualityProfile {
    return QUALITY_PROFILES[this.preset];
  }

  public getPreset(): QualityPreset {
    return this.preset;
  }

  public setPreset(preset: QualityPreset): void {
    this.preset = preset;
    this.renderScale = 1.0;
  }

  public setAdaptive(enabled: boolean): void {
    this.adaptiveEnabled = enabled;
    if (!enabled) this.renderScale = 1.0;
  }

  public getRenderScale(): number {
    return this.isSoftwareGl ? 1.0 : this.renderScale;
  }

  public recordFrame(dtSeconds: number, nowMs: number): boolean {
    const ms = dtSeconds * 1000;
    this.frameTimes.push(ms);
    if (this.frameTimes.length > 45) this.frameTimes.shift();

    this.accumTime += dtSeconds;
    this.accumFrames += 1;
    if (this.accumTime >= 0.45) {
      this.fps = Math.round(this.accumFrames / this.accumTime);
      let sum = 0;
      for (let i = 0; i < this.frameTimes.length; i++) sum += this.frameTimes[i];
      this.avgFrameMs = sum / Math.max(1, this.frameTimes.length);
      this.accumTime = 0;
      this.accumFrames = 0;

      // Adaptive resolution only on real hardware GPUs, with hysteresis to prevent pulsing
      if (!this.isSoftwareGl && this.adaptiveEnabled && nowMs - this.lastScaleChange > 1800) {
        const prev = this.renderScale;
        if (this.avgFrameMs > 22.5 && this.renderScale > 0.65) {
          this.renderScale = Math.max(0.65, Number((this.renderScale - 0.08).toFixed(2)));
        } else if (this.avgFrameMs < 15.2 && this.renderScale < 1.0) {
          this.renderScale = Math.min(1.0, Number((this.renderScale + 0.06).toFixed(2)));
        }
        if (this.renderScale !== prev) {
          this.lastScaleChange = nowMs;
          return true;
        }
      }
    }
    return false;
  }
}
