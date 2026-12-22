import { VehicleKind } from './types';
import { getRoadInfoAt, groundHeightAt, SEA_LEVEL } from './WorldData';

export interface VehiclePhysicsState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number; // forward velocity m/s
  lateralVel: number;
  steerAngle: number;
  pitch: number;
  roll: number;
  wheelSpin: number;
  isDrifting: boolean;
  health: number;
  topSpeed: number;
  accel: number;
  handling: number;
  offroadGrip: number;
  kind: VehicleKind;
}

export interface VehicleInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1..1 (left positive or negative handled consistently)
  handbrake: boolean;
}

export function stepVehiclePhysics(
  v: VehiclePhysicsState,
  input: VehicleInput,
  dt: number,
  roadWetness: number
): void {
  const road = getRoadInfoAt(v.x, v.z);
  const onAsphalt = road.surface === 'asphalt' || road.surface === 'bridge';
  const isOnRoad = road.dist < road.width * 0.55;
  const gripBase = isOnRoad && onAsphalt ? 1.0 - roadWetness * 0.16 : v.offroadGrip;

  // Engine drive & reverse braking
  const maxSpd = v.topSpeed * (isOnRoad && onAsphalt ? 1.0 : 0.78 + v.offroadGrip * 0.22);
  let targetAccel = 0;
  if (input.throttle > 0.01) {
    targetAccel = input.throttle * v.accel * (0.65 + 0.35 * gripBase);
  }
  if (input.brake > 0.01) {
    if (v.speed > 1.0) {
      targetAccel = -input.brake * 28;
    } else {
      targetAccel = -input.brake * v.accel * 0.55; // reverse
    }
  }

  v.speed += targetAccel * dt;

  // Rolling drag & aerodynamic drag
  const drag = input.handbrake ? 3.8 : 0.45 + Math.abs(v.speed) * 0.016;
  v.speed -= v.speed * Math.min(1, drag * dt);
  v.speed = Math.max(-14, Math.min(maxSpd, v.speed));

  // Steering curve softens slightly at high speed
  const speedRatio = Math.min(1, Math.abs(v.speed) / 28);
  const targetSteer = -input.steer * 0.58 * (1 - speedRatio * 0.35);
  v.steerAngle += (targetSteer - v.steerAngle) * Math.min(1, dt * 10);

  const dirSign = v.speed >= -0.2 ? 1 : -1;
  const turnSpeed =
    v.steerAngle *
    v.handling *
    Math.min(1, Math.abs(v.speed) / 4.2) *
    (input.handbrake ? 1.48 : 1.0) *
    dirSign;

  v.yaw += turnSpeed * dt;

  // Lateral slip for satisfying handbrake drift & wet coastal feel
  const driftFactor = input.handbrake ? 2.4 : 5.2 * gripBase;
  v.lateralVel += (turnSpeed * v.speed * 0.22 - v.lateralVel) * Math.min(1, dt * driftFactor);
  v.isDrifting = Math.abs(v.lateralVel) > 2.2 || (input.handbrake && Math.abs(v.speed) > 8);

  // Move in world XZ
  const fwdX = Math.sin(v.yaw);
  const fwdZ = Math.cos(v.yaw);
  const rightX = Math.cos(v.yaw);
  const rightZ = -Math.sin(v.yaw);

  const nextX = v.x + (fwdX * v.speed + rightX * v.lateralVel * 0.42) * dt;
  const nextZ = v.z + (fwdZ * v.speed + rightZ * v.lateralVel * 0.42) * dt;

  // Keep vehicle out of deep ocean water
  const nextH = groundHeightAt(nextX, nextZ);
  if (nextH > SEA_LEVEL + 0.15) {
    v.x = nextX;
    v.z = nextZ;
    v.y = nextH;
  } else {
    v.speed *= -0.25;
  }

  // Suspension pitch (squat/dive) & body roll (cornering weight transfer)
  const targetPitch = -targetAccel * 0.0038;
  const targetRoll = turnSpeed * Math.min(1, Math.abs(v.speed) / 14) * 0.065;
  v.pitch += (targetPitch - v.pitch) * Math.min(1, dt * 8);
  v.roll += (targetRoll - v.roll) * Math.min(1, dt * 8);
  v.wheelSpin += v.speed * dt * 2.2;
}
