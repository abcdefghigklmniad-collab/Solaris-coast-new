import * as THREE from 'three';
import { VehicleCatalogItem, VehicleKind } from './types';
import { VEHICLE_CATALOG } from './EconomyManager';
import { VehiclePhysicsState } from './VehiclePhysics';
import { groundHeightAt } from './WorldData';
import { AssetLoader } from './AssetLoader';

export interface VehicleEntity {
  id: string;
  name: string;
  mesh: THREE.Group;
  bodyTilt: THREE.Group;
  glbSlot: THREE.Group;
  proceduralParts: THREE.Group;
  wheels: THREE.Mesh[];
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  hoodPivot: THREE.Group;
  headlightMat: THREE.MeshStandardMaterial;
  brakeLightMat: THREE.MeshStandardMaterial;
  policeRedMat?: THREE.MeshStandardMaterial;
  policeBlueMat?: THREE.MeshStandardMaterial;
  paintMat: THREE.MeshPhysicalMaterial;
  physics: VehiclePhysicsState;
  headlightsOn: boolean;
  doorsOpen: boolean;
  hoodOpen: boolean;
  isPolice: boolean;
  isTraffic: boolean;
  usingGLB: boolean;
}

function buildVehicleMesh(
  kind: VehicleKind,
  colorHex: number,
  contactShadowTex: THREE.CanvasTexture
): {
  mesh: THREE.Group;
  bodyTilt: THREE.Group;
  glbSlot: THREE.Group;
  proceduralParts: THREE.Group;
  wheels: THREE.Mesh[];
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  hoodPivot: THREE.Group;
  headlightMat: THREE.MeshStandardMaterial;
  brakeLightMat: THREE.MeshStandardMaterial;
  policeRedMat?: THREE.MeshStandardMaterial;
  policeBlueMat?: THREE.MeshStandardMaterial;
  paintMat: THREE.MeshPhysicalMaterial;
} {
  const mesh = new THREE.Group();
  const bodyTilt = new THREE.Group();
  const glbSlot = new THREE.Group();
  const proceduralParts = new THREE.Group();
  bodyTilt.add(glbSlot);
  bodyTilt.add(proceduralParts);
  mesh.add(bodyTilt);

  const dims =
    kind === 'suv' || kind === 'pickup'
      ? { w: 2.08, h: 0.72, l: 4.55, cabH: 0.68, cabL: kind === 'pickup' ? 1.85 : 2.55, wheelR: 0.42 }
      : kind === 'buggy'
        ? { w: 1.92, h: 0.48, l: 3.65, cabH: 0.62, cabL: 1.45, wheelR: 0.45 }
        : { w: 1.96, h: 0.56, l: 4.35, cabH: 0.52, cabL: kind === 'coupe' ? 1.95 : 2.25, wheelR: 0.36 };

  // Soft contact shadow under chassis
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(dims.w + 1.25, dims.l + 1.25),
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, opacity: 0.58, depthWrite: false })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.06;
  mesh.add(shadowPlane);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.58,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.65, metalness: 0.35 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a2836,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.72,
    clearcoat: 1.0,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: 0.92, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc9cfd6, roughness: 0.22, metalness: 0.88 });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.88 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff5db,
    emissive: 0xffe4aa,
    emissiveIntensity: 0.25,
    roughness: 0.15,
  });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x7d1d1d,
    emissive: 0xff2c2c,
    emissiveIntensity: 0.15,
    roughness: 0.2,
  });

  // Lower chassis
  const chassisY = dims.wheelR + dims.h * 0.42;
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(dims.w, dims.h, dims.l), paintMat);
  chassis.position.y = chassisY;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  proceduralParts.add(chassis);

  // Dark splitter / lower skirt trim
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(dims.w + 0.06, 0.18, dims.l + 0.08), trimMat);
  skirt.position.y = dims.wheelR + 0.06;
  proceduralParts.add(skirt);

  // Hood pivot (front hinged)
  const hoodPivot = new THREE.Group();
  hoodPivot.position.set(0, chassisY + dims.h * 0.5, 0.35);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(dims.w - 0.18, 0.09, dims.l * 0.32), paintMat);
  hood.position.set(0, 0.04, dims.l * 0.16);
  hood.castShadow = true;
  hoodPivot.add(hood);
  proceduralParts.add(hoodPivot);

  // Cabin glass & roof
  const cabZ = kind === 'pickup' ? 0.35 : -0.2;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(dims.w * 0.84, dims.cabH, dims.cabL), glassMat);
  cab.position.set(0, chassisY + dims.h * 0.5 + dims.cabH * 0.48, cabZ);
  cab.castShadow = true;
  proceduralParts.add(cab);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(dims.w * 0.82, 0.1, dims.cabL * 0.82),
    kind === 'police' ? new THREE.MeshStandardMaterial({ color: 0xf4f5f6, roughness: 0.3 }) : paintMat
  );
  roof.position.set(0, chassisY + dims.h * 0.5 + dims.cabH, cabZ - 0.06);
  roof.castShadow = true;
  proceduralParts.add(roof);

  // Interior seats + dashboard
  const dash = new THREE.Mesh(new THREE.BoxGeometry(dims.w * 0.72, 0.25, 0.38), interiorMat);
  dash.position.set(0, chassisY + dims.h * 0.52, cabZ + dims.cabL * 0.32);
  proceduralParts.add(dash);
  for (const sx of [-0.36, 0.36]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.42), interiorMat);
    seat.position.set(sx, chassisY + dims.h * 0.55, cabZ - 0.12);
    proceduralParts.add(seat);
  }

  // Hingeable left/right doors
  const makeDoor = (side: number) => {
    const p = new THREE.Group();
    p.position.set(side * (dims.w * 0.5 + 0.01), chassisY, 0.55);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.08, dims.h * 0.86, 1.12), paintMat);
    panel.position.set(0, 0, -0.56);
    p.add(panel);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.14), trimMat);
    mirror.position.set(side * 0.11, dims.h * 0.38, -0.18);
    p.add(mirror);
    return p;
  };
  const leftDoorPivot = makeDoor(-1);
  const rightDoorPivot = makeDoor(1);
  proceduralParts.add(leftDoorPivot);
  proceduralParts.add(rightDoorPivot);

  // Headlights & Brake lights (mounted on bodyTilt so they remain visible as emissive markers)
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.1), headlightMat);
    hl.position.set(side * (dims.w * 0.34), chassisY + 0.06, dims.l * 0.49);
    bodyTilt.add(hl);
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.1), brakeLightMat);
    bl.position.set(side * (dims.w * 0.34), chassisY + 0.08, -dims.l * 0.49);
    bodyTilt.add(bl);
  }

  // Rear exhaust pipes
  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0xb0b8c0, roughness: 0.2, metalness: 0.92 });
  for (const side of [-1, 1]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.24, 8), exhaustMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(side * (dims.w * 0.28), dims.wheelR + 0.04, -dims.l * 0.5 - 0.06);
    proceduralParts.add(ex);
  }

  // Police lightbar glow
  let policeRedMat: THREE.MeshStandardMaterial | undefined;
  let policeBlueMat: THREE.MeshStandardMaterial | undefined;
  if (kind === 'police') {
    policeRedMat = new THREE.MeshStandardMaterial({ color: 0xff2b2b, emissive: 0xff1e1e, emissiveIntensity: 0.2 });
    policeBlueMat = new THREE.MeshStandardMaterial({ color: 0x2b7bff, emissive: 0x1e6bff, emissiveIntensity: 0.2 });
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.32), trimMat);
    barBase.position.set(0, chassisY + dims.h * 0.5 + dims.cabH + 0.12, cabZ);
    bodyTilt.add(barBase);
    const red = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.24), policeRedMat);
    red.position.set(-0.32, chassisY + dims.h * 0.5 + dims.cabH + 0.14, cabZ);
    bodyTilt.add(red);
    const blue = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.24), policeBlueMat);
    blue.position.set(0.32, chassisY + dims.h * 0.5 + dims.cabH + 0.14, cabZ);
    bodyTilt.add(blue);
  }

  // Procedural Wheels (hidden once GLB loads because GLBs have sculpted wheels & brake calipers)
  const wheels: THREE.Mesh[] = [];
  const wheelZFront = dims.l * 0.33;
  const wheelZRear = -dims.l * 0.33;
  const wheelX = dims.w * 0.5 - 0.06;
  const wGeo = new THREE.CylinderGeometry(dims.wheelR, dims.wheelR, 0.28, 14);
  wGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(dims.wheelR * 0.62, dims.wheelR * 0.62, 0.3, 10);
  rimGeo.rotateZ(Math.PI / 2);

  for (const [wx, wz] of [
    [-wheelX, wheelZFront],
    [wheelX, wheelZFront],
    [-wheelX, wheelZRear],
    [wheelX, wheelZRear],
  ]) {
    const w = new THREE.Mesh(wGeo, tireMat);
    w.position.set(wx, dims.wheelR, wz);
    w.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    w.add(rim);
    proceduralParts.add(w);
    wheels.push(w);
  }

  return {
    mesh,
    bodyTilt,
    glbSlot,
    proceduralParts,
    wheels,
    leftDoorPivot,
    rightDoorPivot,
    hoodPivot,
    headlightMat,
    brakeLightMat,
    policeRedMat,
    policeBlueMat,
    paintMat,
  };
}

export class VehicleManager {
  public readonly group = new THREE.Group();
  public vehicles: VehicleEntity[] = [];
  private contactShadowTex: THREE.CanvasTexture;
  private loader: AssetLoader | null = null;

  constructor(contactShadowTex: THREE.CanvasTexture) {
    this.contactShadowTex = contactShadowTex;
    this.spawnInitialFleet();
  }

  public async hydrateGLBModels(loader: AssetLoader): Promise<void> {
    this.loader = loader;
    const kinds: VehicleKind[] = ['coupe', 'suv', 'buggy', 'pickup', 'sedan', 'police', 'civic', 'van', 'muscle'];
    await Promise.all(
      kinds.map(async (kind) => {
        const tpl = await loader.loadVehicle(kind);
        if (!tpl) return;
        for (const v of this.vehicles) {
          if (v.physics.kind === kind && !v.usingGLB) {
            this.attachGLB(v, tpl.clone(true));
          }
        }
      })
    );
  }

  private attachGLB(v: VehicleEntity, model: THREE.Group): void {
    v.glbSlot.clear();
    v.glbSlot.add(model);
    v.proceduralParts.visible = false;
    v.usingGLB = true;
  }

  private spawnInitialFleet(): void {
    // Player starting Aston Martin DB11 (Solstice Coast GT) on the scenic Marina Promenade
    this.spawnFromCatalog(VEHICLE_CATALOG[0], -12, 92, 1.48);
    // BMW X7 SUV near Solstice Motors
    this.spawnFromCatalog(VEHICLE_CATALOG[1], 62, 54, -0.6);
    // Jeep Wrangler off-road rig at Hole in the Wall!
    this.spawnFromCatalog(VEHICLE_CATALOG[2], -12, 290, 0.2);
    // Toyota Hilux pickup near Harbor Docks
    this.spawnFromCatalog(VEHICLE_CATALOG[3], 172, 10, 1.55);
    // Audi A3 sedan downtown
    this.spawnFromCatalog(VEHICLE_CATALOG[4], -115, -24, 0.1);
    // 1991 Honda Civic EG6 along Marina West & Commercial strip
    const civic = VEHICLE_CATALOG.find((v) => v.kind === 'civic');
    if (civic) {
      this.spawnFromCatalog(civic, -64, 78, 1.57, 0xd9483b, 'marina_civic');
      this.spawnFromCatalog(civic, 28, -42, 0.04, 0xe5e0d4, 'dt_civic');
    }
    // Citroën H Van near Marina Pier & Industrial Harbor
    const van = VEHICLE_CATALOG.find((v) => v.kind === 'van');
    if (van) {
      this.spawnFromCatalog(van, -48, 104, 0.22, 0x626f7a, 'pier_van');
      this.spawnFromCatalog(van, 152, -40, 1.55, 0x73695e, 'harbor_van_1');
    }
    // Ford Mustang Shelby GT500 at Marina Boulevard & Downtown plaza
    const muscle = VEHICLE_CATALOG.find((v) => v.kind === 'muscle');
    if (muscle) {
      this.spawnFromCatalog(muscle, 24, 86, -1.52, 0x1b334f, 'marina_gt500');
      this.spawnFromCatalog(muscle, -148, -96, 1.57, 0x8f2d2a, 'dt_gt500');
    }

    this.spawnFromCatalog(VEHICLE_CATALOG[0], -190, -18, 1.57, 0x2c4b6e, 'sapphire_coupe');
    this.spawnFromCatalog(VEHICLE_CATALOG[2], -25, -238, 1.57, 0xc24936, 'ridge_runner_2');
    this.spawnFromCatalog(VEHICLE_CATALOG[3], -70, 326, -0.45, 0x5c6854, 'island_hilux');

    // Three patrolling Dodge Charger Police Interceptors
    this.spawnPolice(-40, -10, 1.57, 'police_1');
    this.spawnPolice(108, -95, -0.2, 'police_2');
    this.spawnPolice(12, 118, -1.52, 'police_3');
  }

  public spawnFromCatalog(
    item: VehicleCatalogItem,
    x: number,
    z: number,
    yaw: number,
    colorOverride?: number,
    customId?: string
  ): VehicleEntity {
    const built = buildVehicleMesh(item.kind, colorOverride ?? item.color, this.contactShadowTex);
    const y = groundHeightAt(x, z);
    built.mesh.position.set(x, y, z);
    built.mesh.rotation.y = yaw;
    this.group.add(built.mesh);

    const entity: VehicleEntity = {
      id: customId ?? `${item.id}_${this.vehicles.length}`,
      name: item.name,
      ...built,
      physics: {
        x,
        y,
        z,
        yaw,
        speed: 0,
        lateralVel: 0,
        steerAngle: 0,
        pitch: 0,
        roll: 0,
        wheelSpin: 0,
        isDrifting: false,
        health: 100,
        topSpeed: item.topSpeed,
        accel: item.accel,
        handling: item.handling,
        offroadGrip: item.offroadGrip,
        kind: item.kind,
      },
      headlightsOn: false,
      doorsOpen: false,
      hoodOpen: false,
      isPolice: false,
      isTraffic: false,
      usingGLB: false,
    };
    const cached = this.loader?.vehicleTemplates.get(item.kind);
    if (cached) {
      this.attachGLB(entity, cached.clone(true));
    }
    this.vehicles.push(entity);
    return entity;
  }

  private spawnPolice(x: number, z: number, yaw: number, id: string): VehicleEntity {
    const built = buildVehicleMesh('police', 0x16202e, this.contactShadowTex);
    const y = groundHeightAt(x, z);
    built.mesh.position.set(x, y, z);
    built.mesh.rotation.y = yaw;
    this.group.add(built.mesh);
    const entity: VehicleEntity = {
      id,
      name: 'SC Coastal Interceptor',
      ...built,
      physics: {
        x,
        y,
        z,
        yaw,
        speed: 0,
        lateralVel: 0,
        steerAngle: 0,
        pitch: 0,
        roll: 0,
        wheelSpin: 0,
        isDrifting: false,
        health: 100,
        topSpeed: 39,
        accel: 18,
        handling: 2.7,
        offroadGrip: 0.85,
        kind: 'police',
      },
      headlightsOn: false,
      doorsOpen: false,
      hoodOpen: false,
      isPolice: true,
      isTraffic: false,
      usingGLB: false,
    };
    const cached = this.loader?.vehicleTemplates.get('police');
    if (cached) {
      this.attachGLB(entity, cached.clone(true));
    }
    this.vehicles.push(entity);
    return entity;
  }

  public syncVisuals(dt: number, isNight: boolean, brakingId: string | null, time: number, wantedLevel: number): void {
    for (const v of this.vehicles) {
      const p = v.physics;
      v.mesh.position.set(p.x, p.y, p.z);
      v.mesh.rotation.y = p.yaw;
      v.bodyTilt.rotation.x = p.pitch;
      v.bodyTilt.rotation.z = p.roll;

      // Wheel rotation & front steer visual
      for (let i = 0; i < v.wheels.length; i++) {
        const w = v.wheels[i];
        w.rotation.x = p.wheelSpin;
        if (i < 2) w.rotation.y = p.steerAngle * 0.65;
      }

      // Doors & hood animated hinges
      const doorTarget = v.doorsOpen ? 0.92 : 0;
      const hoodTarget = v.hoodOpen ? -0.78 : 0;
      v.leftDoorPivot.rotation.y = THREE.MathUtils.damp(v.leftDoorPivot.rotation.y, -doorTarget, 8, dt);
      v.rightDoorPivot.rotation.y = THREE.MathUtils.damp(v.rightDoorPivot.rotation.y, doorTarget, 8, dt);
      v.hoodPivot.rotation.x = THREE.MathUtils.damp(v.hoodPivot.rotation.x, hoodTarget, 8, dt);

      // Headlights & brake lights
      const hl = v.headlightsOn || isNight || v.isPolice;
      v.headlightMat.emissiveIntensity = hl ? 2.1 : 0.12;
      v.brakeLightMat.emissiveIntensity = brakingId === v.id ? 2.6 : hl ? 0.48 : 0.08;

      // Police alternating lightbar during pursuit
      if (v.isPolice && v.policeRedMat && v.policeBlueMat) {
        if (wantedLevel > 0) {
          const flash = Math.sin(time * 16) > 0;
          v.policeRedMat.emissiveIntensity = flash ? 3.2 : 0.12;
          v.policeBlueMat.emissiveIntensity = flash ? 0.12 : 3.2;
        } else {
          v.policeRedMat.emissiveIntensity = 0.25;
          v.policeBlueMat.emissiveIntensity = 0.25;
        }
      }
    }
  }

  public getClosestVehicle(x: number, z: number, maxDist = 6.2): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.physics.x - x, v.physics.z - z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
  }
}
