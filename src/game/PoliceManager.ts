import { VehicleEntity } from './VehicleManager';
import { groundHeightAt, SEA_LEVEL } from './WorldData';

export class PoliceManager {
  public wantedLevel = 0; // 0..3
  public suspicion = 0; // 0..1
  public searching = false;
  public cooldownTimer = 0;
  private lastKnownX = 0;
  private lastKnownZ = 0;

  public reportIncident(amount: number, px: number, pz: number): void {
    this.suspicion = Math.min(1, this.suspicion + amount);
    this.lastKnownX = px;
    this.lastKnownZ = pz;
    if (this.suspicion >= 0.4 && this.wantedLevel < 1) {
      this.wantedLevel = 1;
    } else if (this.suspicion >= 0.72 && this.wantedLevel < 2) {
      this.wantedLevel = 2;
    } else if (this.suspicion >= 0.96 && this.wantedLevel < 3) {
      this.wantedLevel = 3;
    }
    if (this.wantedLevel > 0) {
      this.cooldownTimer = 14 + this.wantedLevel * 6;
      this.searching = false;
    }
  }

  public clearWanted(): void {
    this.wantedLevel = 0;
    this.suspicion = 0;
    this.searching = false;
    this.cooldownTimer = 0;
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    playerSpeed: number,
    policeVehicles: VehicleEntity[],
    activePlayerVehicleId: string | null
  ): { bustedPulse: boolean } {
    // High-speed reckless driving near a police unit raises awareness
    let seenByPolice = false;
    for (const pv of policeVehicles) {
      if (pv.id === activePlayerVehicleId) continue;
      const dx = playerX - pv.physics.x;
      const dz = playerZ - pv.physics.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 62) {
        if (playerSpeed > 26 && this.wantedLevel === 0) {
          this.reportIncident(0.28 * dt * 2.2, playerX, playerZ);
        }
        if (this.wantedLevel > 0) {
          seenByPolice = true;
          this.lastKnownX = playerX;
          this.lastKnownZ = playerZ;
        }
      }

      // Simple patrol or pursuit driving AI
      if (this.wantedLevel > 0 && dist < 210) {
        const tx = seenByPolice ? playerX : this.lastKnownX;
        const tz = seenByPolice ? playerZ : this.lastKnownZ;
        const targetYaw = Math.atan2(tx - pv.physics.x, tz - pv.physics.z);
        let diff = targetYaw - pv.physics.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        pv.physics.yaw += Math.max(-1.6, Math.min(1.6, diff * 2.5)) * dt;
        const chaseSpeed = dist > 10 ? 11 + this.wantedLevel * 4.2 : 2;
        pv.physics.speed += (chaseSpeed - pv.physics.speed) * Math.min(1, dt * 2.6);
      } else {
        // Gentle cruise patrol along coastal road loop
        const patrolTargetX = Math.sin(performance.now() * 0.00018 + (pv.id === 'police_2' ? 2.2 : 0)) * 120;
        const patrolTargetZ = pv.id === 'police_2' ? -95 : -10;
        const targetYaw = Math.atan2(patrolTargetX - pv.physics.x, patrolTargetZ - pv.physics.z);
        let diff = targetYaw - pv.physics.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        pv.physics.yaw += Math.max(-1.2, Math.min(1.2, diff * 1.4)) * dt;
        pv.physics.speed += (7.5 - pv.physics.speed) * Math.min(1, dt * 1.6);
      }

      const nx = pv.physics.x + Math.sin(pv.physics.yaw) * pv.physics.speed * dt;
      const nz = pv.physics.z + Math.cos(pv.physics.yaw) * pv.physics.speed * dt;
      const nh = groundHeightAt(nx, nz);
      if (nh > SEA_LEVEL + 0.25) {
        pv.physics.x = nx;
        pv.physics.z = nz;
        pv.physics.y = nh;
        pv.physics.wheelSpin += pv.physics.speed * dt * 2.0;
      } else {
        pv.physics.yaw += Math.PI * 0.45 * dt;
      }
    }

    if (this.wantedLevel > 0) {
      if (seenByPolice) {
        this.searching = false;
        this.cooldownTimer = 12 + this.wantedLevel * 5;
      } else {
        this.searching = true;
        this.cooldownTimer -= dt;
        if (this.cooldownTimer <= 0) {
          this.clearWanted();
        }
      }
    } else if (this.suspicion > 0) {
      this.suspicion = Math.max(0, this.suspicion - dt * 0.08);
    }

    return { bustedPulse: false };
  }
}
