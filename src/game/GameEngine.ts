import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  GamePhase,
  GameSettings,
  HUDState,
  MinimapEntity,
  ProtagonistId,
  QualityPreset,
  SaveState,
  WeatherType,
} from './types';
import { createProceduralTextures, ProceduralTextureSet } from './ProceduralTextures';
import { PerformanceManager, detectSoftwareWebGL } from './PerformanceManager';
import { AudioManager } from './AudioManager';
import { SaveManager } from './SaveManager';
import { EconomyManager, OUTFIT_CATALOG, STORE_ITEMS, VEHICLE_CATALOG } from './EconomyManager';
import { WaterManager } from './WaterManager';
import { LightingManager } from './LightingManager';
import { WeatherManager } from './WeatherManager';
import { WorldStreamingManager } from './WorldStreamingManager';
import { CharacterManager } from './CharacterManager';
import { VehicleEntity, VehicleManager } from './VehicleManager';
import { stepVehiclePhysics } from './VehiclePhysics';
import { NPCManager } from './NPCManager';
import { PoliceManager } from './PoliceManager';
import { MissionManager } from './MissionManager';
import { PhoneManager } from './PhoneManager';
import { AssetLoader } from './AssetLoader';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import {
  DISTRICT_LABELS,
  ISLAND_CENTER,
  SEA_LEVEL,
  SHOPS,
  findRoadRoute,
  getDistrictAt,
  groundHeightAt,
} from './WorldData';

// Pre-allocated math helpers to keep the render loop GC-free
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _lookAt = new THREE.Vector3();

export interface InputControls {
  moveX: number; // -1..1 joystick / AD
  moveY: number; // -1..1 joystick / WS (forward positive)
  sprint: boolean;
  handbrake: boolean;
  steer: number; // -1..1
  throttle: number; // 0..1
  brake: number; // 0..1
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  public readonly perf: PerformanceManager;
  public readonly audio: AudioManager;
  public readonly saves: SaveManager;
  public readonly economy: EconomyManager;
  public readonly water: WaterManager;
  public readonly lighting: LightingManager;
  public readonly weather: WeatherManager;
  public readonly world: WorldStreamingManager;
  public readonly characters: CharacterManager;
  public readonly vehicles: VehicleManager;
  public readonly npcs: NPCManager;
  public readonly police: PoliceManager;
  public readonly missions: MissionManager;
  public readonly phone: PhoneManager;
  public readonly assets: AssetLoader;

  // Animated soaring coastal gulls
  private gulls: Array<{
    root: THREE.Group;
    mixer: THREE.AnimationMixer;
    centerX: number;
    centerZ: number;
    radius: number;
    altitude: number;
    speed: number;
    angle: number;
  }> = [];

  // Mission objective beacon in 3D space
  private missionBeacon: THREE.Group;
  private waypointBeacon: THREE.Group;

  // Loop & lifecycle
  private frameId = 0;
  private lastNow = performance.now();
  private elapsed = 0;
  private disposed = false;
  private onHUDUpdate: (state: HUDState) => void;
  private onShopOpen: (shopId: string) => void;
  private hudEmitAccum = 0;

  // Core game state
  public phase: GamePhase = 'intro';
  public saveState: SaveState;
  private playerX = -16;
  private playerY = 2.6;
  private playerZ = 96;
  private playerVelY = 0;
  private playerYaw = 0.25;
  private playerGrounded = true;
  private camYaw = 0.25;
  private camPitch = 0.24;
  private camShake = 0;
  private activeVehicle: VehicleEntity | null = null;
  private waypoint: { x: number; z: number } | null = null;
  private routePoints: Array<{ x: number; z: number }> = [];
  private routeTimer = 0;
  private toast: { text: string; tone: 'info' | 'success' | 'warning'; timer: number } | null = null;
  private combatHitFlash = 0;
  private hitstopTimer = 0;
  private minimapEntities: MinimapEntity[] = [];

  // Input state (separate held keys vs virtual touch)
  private heldKeys = new Set<string>();
  public touchInput: InputControls = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    handbrake: false,
    steer: 0,
    throttle: 0,
    brake: 0,
  };

  // Exhaust / dust particle pool (simple lightweight spheres)
  private dustPool: THREE.Mesh[] = [];
  private dustAges: number[] = [];
  private dustVels: THREE.Vector3[] = [];
  private dustIdx = 0;

  constructor(
    container: HTMLElement,
    onHUDUpdate: (state: HUDState) => void,
    onShopOpen: (shopId: string) => void
  ) {
    this.container = container;
    this.onHUDUpdate = onHUDUpdate;
    this.onShopOpen = onShopOpen;

    this.saves = new SaveManager();
    this.saveState = this.saves.load();
    this.economy = new EconomyManager();
    this.audio = new AudioManager();
    this.phone = new PhoneManager();
    this.police = new PoliceManager();
    this.missions = new MissionManager();

    // Hydrate mission state
    this.missions.completedIds = [...this.saveState.completedMissions];
    this.missions.activeMissionId = this.saveState.activeMissionId;
    this.missions.activeStepIndex = this.saveState.activeMissionStep;

    const isSoftwareGl = detectSoftwareWebGL();
    this.perf = new PerformanceManager(this.saveState.settings.quality, isSoftwareGl);
    const profile = this.perf.getProfile();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = !isSoftwareGl && profile.shadowEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyPixelRatio();
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    // Handle WebGL context loss gracefully
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();

    // Zero-dependency studio PMREM environment map for crisp metallic/glass/clearcoat reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.35, 2900);

    // Procedural PBR texture set
    this.textures = createProceduralTextures(this.renderer);

    // Dynamic lighting, sky dome, ocean, weather
    this.lighting = new LightingManager(
      this.scene,
      isSoftwareGl ? 512 : profile.shadowMapSize,
      !isSoftwareGl && profile.shadowEnabled
    );
    this.water = new WaterManager();
    this.scene.add(this.water.group);
    this.weather = new WeatherManager(1400);
    this.weather.setWeather(this.saveState.weather);
    this.scene.add(this.weather.group);

    // Streaming world (terrain, roads, Solaris Arch Bridge, Hole in the Wall island, buildings, instanced flora)
    this.world = new WorldStreamingManager(this.textures);
    this.scene.add(this.world.worldGroup);

    // Prewarm around starting Marina promenade so opening panorama is rich immediately
    this.playerX = this.saveState.position.x;
    this.playerZ = this.saveState.position.z;
    this.playerY = groundHeightAt(this.playerX, this.playerZ);
    this.playerYaw = this.saveState.position.yaw;
    this.camYaw = this.playerYaw;
    this.world.prewarmAround(this.playerX, this.playerZ, 4);
    this.world.prewarmAround(ISLAND_CENTER.x, ISLAND_CENTER.z, 2);

    // Characters (Sam & Harper)
    this.characters = new CharacterManager(this.textures.contactShadow);
    this.characters.setProtagonist(this.saveState.protagonist);
    this.characters.applyOutfit('sam', this.economy.getOutfitById(this.saveState.equippedOutfit.sam));
    this.characters.applyOutfit('harper', this.economy.getOutfitById(this.saveState.equippedOutfit.harper));
    this.scene.add(this.characters.group);

    // Vehicles & NPCs
    this.vehicles = new VehicleManager(this.textures.contactShadow);
    this.scene.add(this.vehicles.group);
    this.npcs = new NPCManager(this.textures.contactShadow);
    this.scene.add(this.npcs.group);

    // Non-blocking local GLB hydration (vehicles, protagonists, pedestrians, trees, buildings, props, PBR textures & gulls)
    this.assets = new AssetLoader();
    void this.vehicles.hydrateGLBModels(this.assets);
    void this.characters.hydrateGLBModels(this.assets);
    void this.npcs.hydrateGLBPedestrians(this.assets);
    void this.world.hydrateGLBTrees(this.assets);
    void this.world.hydrateRealPBRAndAssets(this.assets, this.renderer);
    void this.spawnCoastalGulls();

    // Selective cinematic bloom on hardware GPUs (sun glints, streetlights, headlights, police lightbar)
    if (!isSoftwareGl) {
      const rw = container.clientWidth || window.innerWidth;
      const rh = Math.max(1, container.clientHeight || window.innerHeight);
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(rw, rh), 0.24, 0.36, 0.92);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    // Objective & Waypoint 3D beacons
    this.missionBeacon = this.createBeacon(0xf59e0b);
    this.waypointBeacon = this.createBeacon(0x38bdf8);
    this.scene.add(this.missionBeacon);
    this.scene.add(this.waypointBeacon);

    // Pooled dust/smoke puffs for off-road driving & drifts
    const puffGeo = new THREE.SphereGeometry(0.42, 6, 6);
    const puffMat = new THREE.MeshBasicMaterial({ color: 0xcabca5, transparent: true, opacity: 0.42, depthWrite: false });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(puffGeo, puffMat.clone());
      m.visible = false;
      this.scene.add(m);
      this.dustPool.push(m);
      this.dustAges.push(0);
      this.dustVels.push(new THREE.Vector3());
    }

    // Audio defaults
    this.audio.setMuted(this.saveState.settings.audioMuted);
    this.audio.setVolume(this.saveState.settings.masterVolume);

    // Pre-compile shaders on hardware GPUs
    if (!isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastNow = performance.now();
    this.tick();
  }

  private async spawnCoastalGulls(): Promise<void> {
    const gullAsset = await this.assets.loadGull();
    if (this.disposed || !gullAsset) return;
    const clip = gullAsset.clips[0];
    const orbits = [
      { cx: -28, cz: 132, radius: 42, alt: 24, speed: 0.24, angle: 0.2 },
      { cx: -12, cz: 146, radius: 36, alt: 29, speed: -0.21, angle: 2.1 },
      { cx: 8, cz: 205, radius: 52, alt: 34, speed: 0.19, angle: 1.0 },
      { cx: -88, cz: 356, radius: 48, alt: 30, speed: 0.22, angle: 4.0 },
      { cx: -96, cz: 364, radius: 34, alt: 37, speed: -0.25, angle: 5.2 },
      { cx: 64, cz: 138, radius: 45, alt: 27, speed: 0.20, angle: 3.1 },
    ];
    for (const o of orbits) {
      const bird = skeletonClone(gullAsset.scene) as THREE.Group;
      bird.scale.setScalar(0.032);
      bird.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = false;
          obj.receiveShadow = false;
        }
      });
      const mixer = new THREE.AnimationMixer(bird);
      if (clip) {
        const action = mixer.clipAction(clip);
        action.time = Math.random() * clip.duration;
        action.play();
      }
      bird.position.set(o.cx + Math.cos(o.angle) * o.radius, o.alt, o.cz + Math.sin(o.angle) * o.radius);
      this.scene.add(bird);
      this.gulls.push({
        root: bird,
        mixer,
        centerX: o.cx,
        centerZ: o.cz,
        radius: o.radius,
        altitude: o.alt,
        speed: o.speed,
        angle: o.angle,
      });
    }
  }

  private createBeacon(colorHex: number): THREE.Group {
    const g = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.9, 26, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 13;
    g.add(beam);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.2, 28),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.32;
    g.add(ring);
    g.visible = false;
    return g;
  }

  private applyPixelRatio(): void {
    const profile = this.perf.getProfile();
    const base = this.perf.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, profile.maxPixelRatio);
    this.renderer.setPixelRatio(Math.max(0.75, base * this.perf.getRenderScale()));
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.applyPixelRatio();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    this.bloomPass?.resolution.set(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    const already = this.heldKeys.has(e.code);
    this.heldKeys.add(e.code);
    if (this.phase === 'playing' && !already) {
      if (e.code === 'KeyE' || e.code === 'KeyF') this.triggerInteract();
      if (e.code === 'Space' && !this.activeVehicle) this.triggerJump();
      if (e.code === 'KeyL' && this.activeVehicle) this.toggleHeadlights();
      if (e.code === 'KeyO' && this.activeVehicle) this.toggleDoors();
      if (e.code === 'KeyH' && this.activeVehicle) this.toggleHood();
      if (e.code === 'KeyJ') this.triggerAttack();
      if (e.code === 'KeyC') this.cycleCameraMode();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.heldKeys.clear();
    this.touchInput.moveX = 0;
    this.touchInput.moveY = 0;
    this.touchInput.steer = 0;
    this.touchInput.throttle = 0;
    this.touchInput.brake = 0;
    this.touchInput.sprint = false;
    this.touchInput.handbrake = false;
  };

  // --- PUBLIC ACTIONS FOR UI ---
  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase === 'playing') {
      this.audio.unlock();
      this.audio.playUiClick();
    }
    this.emitHUD();
  }

  public startNewGame(): void {
    this.audio.unlock();
    this.saves.clear();
    this.saveState = this.saves.load();
    this.activeVehicle = null;
    this.playerX = this.saveState.position.x;
    this.playerZ = this.saveState.position.z;
    this.playerY = groundHeightAt(this.playerX, this.playerZ);
    this.playerYaw = this.saveState.position.yaw;
    this.camYaw = this.playerYaw;
    this.characters.setProtagonist(this.saveState.protagonist);
    this.characters.applyOutfit('sam', this.economy.getOutfitById(this.saveState.equippedOutfit.sam));
    this.characters.applyOutfit('harper', this.economy.getOutfitById(this.saveState.equippedOutfit.harper));
    this.missions.activeMissionId = 'm1_marina_call';
    this.missions.activeStepIndex = 0;
    this.missions.completedIds = [];
    this.police.clearWanted();
    this.weather.setWeather('clear');
    this.phase = 'loading';
    this.emitHUD();
  }

  public rotateCamera(dx: number, dy: number): void {
    const sens = 0.0042 * this.saveState.settings.sensitivity;
    this.camYaw -= dx * sens;
    const inv = this.saveState.settings.invertY ? -1 : 1;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens * inv, -0.08, 0.72);
  }

  public triggerJump(): void {
    if (this.playerGrounded && !this.activeVehicle) {
      this.playerVelY = 7.4;
      this.playerGrounded = false;
      this.audio.playFootstep();
    }
  }

  public triggerAttack(): void {
    if (this.activeVehicle) return;
    this.characters.triggerAttack();
    this.audio.playAttackSwing();
    const scattered = this.npcs.scatterNear(this.playerX, this.playerZ, 8);
    if (scattered > 0) {
      this.police.reportIncident(0.26, this.playerX, this.playerZ);
      this.combatHitFlash = 0.28;
      this.camShake = 0.24;
      this.hitstopTimer = 0.04;
      this.showToast('Local disturbance reported nearby', 'warning');
    }
  }

  public triggerInteract(): void {
    this.audio.unlock();
    if (this.activeVehicle) {
      // Exit vehicle beside driver door
      const exitX = this.activeVehicle.physics.x - Math.cos(this.activeVehicle.physics.yaw) * 2.55;
      const exitZ = this.activeVehicle.physics.z + Math.sin(this.activeVehicle.physics.yaw) * 2.55;
      this.playerX = exitX;
      this.playerZ = exitZ;
      this.playerY = groundHeightAt(exitX, exitZ);
      this.activeVehicle.physics.speed *= 0.2;
      this.activeVehicle = null;
      this.audio.playDoor();
      this.emitHUD();
      return;
    }

    // Priority 1: Nearby Shop or Ferry
    for (const s of SHOPS) {
      const d = Math.hypot(this.playerX - s.x, this.playerZ - s.z);
      if (d < 10.5) {
        if (s.type === 'ferry') {
          this.takeFerryToIsland();
          return;
        }
        this.audio.playUiClick();
        this.onShopOpen(s.id);
        return;
      }
    }

    // Priority 2: Nearby Vehicle
    const veh = this.vehicles.getClosestVehicle(this.playerX, this.playerZ, 6.4);
    if (veh) {
      this.activeVehicle = veh;
      this.audio.playDoor();
      if (veh.isPolice) {
        this.police.reportIncident(0.5, veh.physics.x, veh.physics.z);
        this.showToast('Police unit hijacked — wanted level raised', 'warning');
      } else {
        this.showToast(`Entered ${veh.name}`, 'info');
      }
      this.emitHUD();
      return;
    }

    // Priority 3: Nearby NPC conversation
    const npc = this.npcs.findClosestInteractable(this.playerX, this.playerZ, 4.8);
    if (npc) {
      this.phone.addMessage(npc.name, npc.homeLine);
      this.audio.playPhoneRing();
      this.showToast(`${npc.name}: "${npc.homeLine}"`, 'info');
    }
  }

  public takeFerryToIsland(): void {
    const onIsland = this.playerZ > 220;
    const destX = onIsland ? -38 : -16;
    const destZ = onIsland ? 116 : 338;
    this.playerX = destX;
    this.playerZ = destZ;
    this.playerY = groundHeightAt(destX, destZ);
    this.world.prewarmAround(destX, destZ, 3);
    this.showToast(onIsland ? 'Arrived at Solaris Marina Pier' : 'Arrived at Hole in the Wall Pier', 'success');
    this.emitHUD();
  }

  public switchProtagonist(id: ProtagonistId): void {
    this.saveState.protagonist = id;
    this.characters.setProtagonist(id);
    this.audio.playUiClick();
    this.showToast(`Switched to ${id === 'sam' ? 'Sam Mercer' : 'Harper Vale'}`, 'info');
    this.saveProgress();
    this.emitHUD();
  }

  public equipOrBuyOutfit(outfitId: string): boolean {
    const o = OUTFIT_CATALOG.find((x) => x.id === outfitId);
    if (!o) return false;
    if (!this.saveState.ownedOutfits.includes(outfitId)) {
      if (this.saveState.currency < o.price) {
        this.showToast('Not enough credits', 'warning');
        return false;
      }
      this.saveState.currency -= o.price;
      this.saveState.ownedOutfits.push(outfitId);
    }
    const targetP: ProtagonistId = o.protagonist === 'both' ? this.saveState.protagonist : o.protagonist;
    this.saveState.equippedOutfit[targetP] = outfitId;
    this.characters.applyOutfit(targetP, o);
    this.audio.playUiClick();
    this.showToast(`Equipped ${o.name}`, 'success');
    this.saveProgress();
    this.emitHUD();
    return true;
  }

  public buyVehicle(catalogId: string): boolean {
    const item = VEHICLE_CATALOG.find((v) => v.id === catalogId);
    if (!item) return false;
    if (!this.saveState.ownedVehicles.includes(catalogId)) {
      if (this.saveState.currency < item.price) {
        this.showToast('Not enough credits', 'warning');
        return false;
      }
      this.saveState.currency -= item.price;
      this.saveState.ownedVehicles.push(catalogId);
    }
    // Deliver beside player
    const sx = this.playerX + Math.sin(this.playerYaw + 1.1) * 5.2;
    const sz = this.playerZ + Math.cos(this.playerYaw + 1.1) * 5.2;
    this.vehicles.spawnFromCatalog(item, sx, sz, this.playerYaw);
    this.audio.playMissionComplete();
    this.showToast(`${item.name} delivered nearby`, 'success');
    this.saveProgress();
    this.emitHUD();
    return true;
  }

  public buyStoreItem(itemId: string): boolean {
    const item = STORE_ITEMS.find((x) => x.id === itemId);
    if (!item) return false;
    if (this.saveState.currency < item.price) {
      this.showToast('Not enough credits', 'warning');
      return false;
    }
    this.saveState.currency -= item.price;
    if (itemId === 'medkit') {
      this.saveState.health = 100;
      this.showToast('Health restored to 100%', 'success');
    } else if (itemId === 'repair') {
      if (this.activeVehicle) this.activeVehicle.physics.health = 100;
      else if (this.vehicles.vehicles[0]) this.vehicles.vehicles[0].physics.health = 100;
      this.showToast('Vehicle repaired', 'success');
    } else if (itemId === 'espresso') {
      this.saveState.stamina = 100;
      this.showToast('Stamina refilled', 'success');
    }
    this.audio.playUiClick();
    this.saveProgress();
    this.emitHUD();
    return true;
  }

  public toggleHeadlights(): void {
    if (!this.activeVehicle) return;
    this.activeVehicle.headlightsOn = !this.activeVehicle.headlightsOn;
    this.audio.playUiClick();
  }

  public toggleDoors(): void {
    if (!this.activeVehicle) return;
    this.activeVehicle.doorsOpen = !this.activeVehicle.doorsOpen;
    this.audio.playDoor();
  }

  public toggleHood(): void {
    if (!this.activeVehicle) return;
    this.activeVehicle.hoodOpen = !this.activeVehicle.hoodOpen;
    this.audio.playDoor();
  }

  public cycleCameraMode(): void {
    const order: Array<'chase' | 'far' | 'hood'> = ['chase', 'far', 'hood'];
    const idx = order.indexOf(this.saveState.settings.cameraMode);
    this.saveState.settings.cameraMode = order[(idx + 1) % order.length];
    this.showToast(`Camera: ${this.saveState.settings.cameraMode}`, 'info');
  }

  public setWaypoint(x: number, z: number): void {
    this.waypoint = { x, z };
    this.routePoints = findRoadRoute(this.playerX, this.playerZ, x, z);
    this.audio.playUiClick();
    this.showToast('Waypoint route plotted', 'info');
    this.emitHUD();
  }

  public clearWaypoint(): void {
    this.waypoint = null;
    this.routePoints = [];
    this.emitHUD();
  }

  public teleportTo(x: number, z: number, label: string): void {
    if (this.activeVehicle) {
      this.activeVehicle.physics.x = x;
      this.activeVehicle.physics.z = z;
      this.activeVehicle.physics.y = groundHeightAt(x, z);
      this.activeVehicle.physics.speed = 0;
    }
    this.playerX = x;
    this.playerZ = z;
    this.playerY = groundHeightAt(x, z);
    this.world.prewarmAround(x, z, 3);
    this.showToast(`Fast traveled to ${label}`, 'info');
    this.emitHUD();
  }

  public setTimeOfDay(hour: number): void {
    this.saveState.timeOfDay = ((hour % 24) + 24) % 24;
    this.saveProgress();
    this.emitHUD();
  }

  public setWeather(w: WeatherType): void {
    this.saveState.weather = w;
    this.weather.setWeather(w);
    this.saveProgress();
    this.emitHUD();
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    this.saveState.settings = { ...this.saveState.settings, ...partial };
    if (partial.quality) {
      this.perf.setPreset(partial.quality as QualityPreset);
      const p = this.perf.getProfile();
      this.lighting.applyShadowQuality(
        this.perf.isSoftwareGl ? 512 : p.shadowMapSize,
        !this.perf.isSoftwareGl && p.shadowEnabled,
        p.shadowDistance
      );
      this.applyPixelRatio();
    }
    if (partial.adaptiveRes !== undefined) {
      this.perf.setAdaptive(partial.adaptiveRes);
      this.applyPixelRatio();
    }
    if (partial.audioMuted !== undefined) this.audio.setMuted(partial.audioMuted);
    if (partial.masterVolume !== undefined) this.audio.setVolume(partial.masterVolume);
    this.saveProgress();
    this.emitHUD();
  }

  public showToast(text: string, tone: 'info' | 'success' | 'warning' = 'info'): void {
    this.toast = { text, tone, timer: 3.4 };
  }

  public saveProgress(): void {
    this.saveState.position = { x: this.playerX, y: this.playerY, z: this.playerZ, yaw: this.playerYaw };
    this.saveState.completedMissions = [...this.missions.completedIds];
    this.saveState.activeMissionId = this.missions.activeMissionId;
    this.saveState.activeMissionStep = this.missions.activeStepIndex;
    this.saves.save(this.saveState);
  }

  private spawnDust(x: number, y: number, z: number): void {
    const m = this.dustPool[this.dustIdx];
    this.dustAges[this.dustIdx] = 0.65;
    this.dustVels[this.dustIdx].set((Math.random() - 0.5) * 1.4, 1.2 + Math.random() * 0.9, (Math.random() - 0.5) * 1.4);
    m.position.set(x, y + 0.3, z);
    m.scale.setScalar(0.5);
    m.visible = true;
    this.dustIdx = (this.dustIdx + 1) % this.dustPool.length;
  }

  private resolveBuildingCollision(x: number, z: number, radius: number): { x: number; z: number; hit: boolean } {
    let ox = x;
    let oz = z;
    let hit = false;
    const cols = this.world.colliders;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (Math.abs(ox - c.x) > c.halfW + radius + 0.5) continue;
      if (Math.abs(oz - c.z) > c.halfD + radius + 0.5) continue;
      const cx = THREE.MathUtils.clamp(ox, c.x - c.halfW, c.x + c.halfW);
      const cz = THREE.MathUtils.clamp(oz, c.z - c.halfD, c.z + c.halfD);
      const dx = ox - cx;
      const dz = oz - cz;
      const d = Math.hypot(dx, dz);
      if (d < radius) {
        hit = true;
        if (d > 0.001) {
          ox = cx + (dx / d) * radius;
          oz = cz + (dz / d) * radius;
        } else {
          ox = c.x + c.halfW + radius;
        }
      }
    }
    return { x: ox, z: oz, hit };
  }

  // Software-WebGL-safe frame pacing
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastNow) / 1000);
    this.lastNow = now;
    const dt = Math.min(rawDt, 0.05);

    if (this.perf.recordFrame(rawDt, now)) {
      this.applyPixelRatio();
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.renderer.render(this.scene, this.camera);
      this.scheduleNext();
      return;
    }

    this.elapsed += dt;
    this.combatHitFlash = Math.max(0, this.combatHitFlash - dt);
    this.camShake = Math.max(0, this.camShake - dt * 1.6);
    if (this.toast) {
      this.toast.timer -= dt;
      if (this.toast.timer <= 0) this.toast = null;
    }

    // Time of day progression
    if (this.saveState.settings.autoTimeCycle && this.phase === 'playing') {
      this.saveState.timeOfDay = (this.saveState.timeOfDay + dt * 0.032) % 24;
    }

    const profile = this.perf.getProfile();
    const focusX = this.activeVehicle ? this.activeVehicle.physics.x : this.playerX;
    const focusZ = this.activeVehicle ? this.activeVehicle.physics.z : this.playerZ;
    const focusY = this.activeVehicle ? this.activeVehicle.physics.y : this.playerY;

    // Gameplay simulation updates
    if (this.phase === 'playing') {
      if (this.activeVehicle) {
        const v = this.activeVehicle;
        const throttle = Math.max(this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0, this.touchInput.throttle);
        const brake = Math.max(this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0, this.touchInput.brake);
        let steer = this.touchInput.steer;
        if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) steer -= 1;
        if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) steer += 1;
        steer = THREE.MathUtils.clamp(steer, -1, 1);
        const handbrake = this.heldKeys.has('Space') || this.touchInput.handbrake;

        stepVehiclePhysics(v.physics, { throttle, brake, steer, handbrake }, dt, this.weather.roadWetness);
        const col = this.resolveBuildingCollision(v.physics.x, v.physics.z, 2.05);
        if (col.hit) {
          v.physics.x = col.x;
          v.physics.z = col.z;
          if (Math.abs(v.physics.speed) > 6) {
            this.audio.playCollision(Math.abs(v.physics.speed) / 30);
            this.camShake = Math.min(0.45, Math.abs(v.physics.speed) * 0.015);
            v.physics.health = Math.max(15, v.physics.health - Math.abs(v.physics.speed) * 0.28);
          }
          v.physics.speed *= -0.25;
        }
        this.playerX = v.physics.x;
        this.playerY = v.physics.y;
        this.playerZ = v.physics.z;
        this.playerYaw = v.physics.yaw;

        // Drift / off-road dust puffs
        if ((v.physics.isDrifting || v.physics.y > 4) && Math.abs(v.physics.speed) > 9 && Math.random() < 0.35) {
          const rx = v.physics.x - Math.sin(v.physics.yaw) * 2.1;
          const rz = v.physics.z - Math.cos(v.physics.yaw) * 2.1;
          this.spawnDust(rx, v.physics.y, rz);
        }

        // Smooth camera follow behind vehicle
        const mode = this.saveState.settings.cameraMode;
        const dist = mode === 'far' ? 12.2 : mode === 'hood' ? 1.15 : 8.6;
        const height = mode === 'far' ? 4.8 : mode === 'hood' ? 1.95 : 3.25;
        const targetYaw = v.physics.yaw;
        let yawDiff = targetYaw - this.camYaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        this.camYaw += yawDiff * Math.min(1, dt * 4.8);

        if (mode === 'hood') {
          _camDesired.set(
            v.physics.x + Math.sin(v.physics.yaw) * 0.3,
            v.physics.y + height,
            v.physics.z + Math.cos(v.physics.yaw) * 0.3
          );
          _lookAt.set(
            v.physics.x + Math.sin(v.physics.yaw) * 22,
            v.physics.y + 1.4,
            v.physics.z + Math.cos(v.physics.yaw) * 22
          );
        } else {
          _camDesired.set(
            v.physics.x - Math.sin(this.camYaw) * dist,
            v.physics.y + height + Math.sin(this.camPitch) * 2.5,
            v.physics.z - Math.cos(this.camYaw) * dist
          );
          _lookAt.set(v.physics.x, v.physics.y + 1.55, v.physics.z);
        }

        const speedFov = 62 + Math.min(14, Math.abs(v.physics.speed) * 0.36);
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, speedFov, 6, dt);
        this.camera.updateProjectionMatrix();
        this.audio.updateAmbience(
          dt,
          this.elapsed,
          Math.max(0, 125 - this.playerZ),
          this.weather.rainIntensity,
          true,
          Math.min(1, Math.abs(v.physics.speed) / v.physics.topSpeed),
          v.physics.isDrifting,
          0
        );
      } else {
        // On-foot movement relative to camera yaw
        let inX = this.touchInput.moveX;
        let inY = this.touchInput.moveY;
        if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) inX -= 1;
        if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) inX += 1;
        if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) inY += 1;
        if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) inY -= 1;
        const mag = Math.hypot(inX, inY);
        if (mag > 1) {
          inX /= mag;
          inY /= mag;
        }
        const sprinting = (this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') || this.touchInput.sprint) && this.saveState.stamina > 4;
        const moveSpeed = mag > 0.05 ? (sprinting ? 9.2 : 5.1) * mag : 0;
        if (sprinting && mag > 0.2) this.saveState.stamina = Math.max(0, this.saveState.stamina - dt * 14);
        else this.saveState.stamina = Math.min(100, this.saveState.stamina + dt * 10);

        if (mag > 0.05) {
          const sinC = Math.sin(this.camYaw);
          const cosC = Math.cos(this.camYaw);
          const wx = sinC * inY + cosC * inX;
          const wz = cosC * inY - sinC * inX;
          const nx = this.playerX + wx * moveSpeed * dt;
          const nz = this.playerZ + wz * moveSpeed * dt;
          const col = this.resolveBuildingCollision(nx, nz, 0.55);
          const nh = groundHeightAt(col.x, col.z);
          if (nh > SEA_LEVEL + 0.1) {
            this.playerX = col.x;
            this.playerZ = col.z;
          }
          const targetYaw = Math.atan2(wx, wz);
          let yd = targetYaw - this.playerYaw;
          while (yd > Math.PI) yd -= Math.PI * 2;
          while (yd < -Math.PI) yd += Math.PI * 2;
          this.playerYaw += yd * Math.min(1, dt * 10);
        }

        // Vertical jump / gravity grounded smoothly
        const groundY = groundHeightAt(this.playerX, this.playerZ);
        if (!this.playerGrounded || this.playerY > groundY + 0.08) {
          this.playerVelY -= 19.5 * dt;
          this.playerY += this.playerVelY * dt;
          if (this.playerY <= groundY) {
            this.playerY = groundY;
            this.playerVelY = 0;
            this.playerGrounded = true;
          }
        } else {
          this.playerY = groundY;
        }

        this.characters.group.position.set(this.playerX, this.playerY, this.playerZ);
        this.characters.group.rotation.y = this.playerYaw;
        this.characters.update(dt, moveSpeed, this.playerGrounded, false, this.elapsed);

        const cDist = 5.4;
        const cHeight = 2.4 + Math.sin(this.camPitch) * 2.8;
        _camDesired.set(
          this.playerX - Math.sin(this.camYaw) * cDist * Math.cos(this.camPitch * 0.65),
          Math.max(groundHeightAt(this.playerX, this.playerZ) + 0.9, this.playerY + cHeight),
          this.playerZ - Math.cos(this.camYaw) * cDist * Math.cos(this.camPitch * 0.65)
        );
        _lookAt.set(this.playerX, this.playerY + 1.48, this.playerZ);
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 60, 6, dt);
        this.camera.updateProjectionMatrix();

        this.audio.updateAmbience(
          dt,
          this.elapsed,
          Math.max(0, 125 - this.playerZ),
          this.weather.rainIntensity,
          false,
          0,
          false,
          moveSpeed
        );
      }

      // Smooth exponential camera damping + micro impact shake
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 9, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 9, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 9, dt);
      if (this.camShake > 0.01) {
        this.camera.position.x += (Math.random() - 0.5) * this.camShake;
        this.camera.position.y += (Math.random() - 0.5) * this.camShake * 0.7;
      }
      _camTarget.lerp(_lookAt, Math.min(1, dt * 12));
      this.camera.lookAt(_camTarget);

      // Update mission checkpoints
      const prog = this.missions.checkProgress(this.playerX, this.playerZ);
      if (prog.dialogue) {
        this.phone.addMessage(prog.dialogue.sender, prog.dialogue.text);
        this.audio.playPhoneRing();
      }
      if (prog.missionCompleted) {
        this.saveState.currency += prog.missionCompleted.reward;
        this.audio.playMissionComplete();
        this.showToast(`Completed ${prog.missionCompleted.title} · +$${prog.missionCompleted.reward.toLocaleString()}`, 'success');
        this.saveProgress();
      } else if (prog.stepCompleted) {
        this.showToast('Objective updated', 'info');
        this.saveProgress();
      }

      // Refresh A* road guidance route periodically
      this.routeTimer -= dt;
      if (this.routeTimer <= 0) {
        this.routeTimer = 0.85;
        const step = this.missions.getCurrentStep();
        const goal = this.waypoint ?? (step ? { x: step.x, z: step.z } : null);
        this.routePoints = goal ? findRoadRoute(this.playerX, this.playerZ, goal.x, goal.z) : [];
      }

      // Update Police AI
      const policeList = this.vehicles.vehicles.filter((v) => v.isPolice);
      this.police.update(
        dt,
        this.playerX,
        this.playerZ,
        this.activeVehicle ? Math.abs(this.activeVehicle.physics.speed) : 0,
        policeList,
        this.activeVehicle?.id ?? null
      );
    } else {
      // Atmospheric live-world camera pan over Solaris Marina, Arch Bridge & Hole in the Wall
      const panAngle = this.elapsed * 0.09;
      this.camera.position.set(
        Math.sin(panAngle) * 65 - 24,
        24 + Math.sin(this.elapsed * 0.25) * 2.5,
        148 + Math.cos(panAngle) * 26
      );
      _lookAt.set(0, 6, 82);
      this.camera.lookAt(_lookAt);
      this.characters.group.position.set(this.playerX, this.playerY, this.playerZ);
      this.characters.update(dt, 0, true, false, this.elapsed);
    }

    // Update dust particles
    for (let i = 0; i < this.dustPool.length; i++) {
      if (this.dustAges[i] > 0) {
        this.dustAges[i] -= dt;
        const m = this.dustPool[i];
        m.position.addScaledVector(this.dustVels[i], dt);
        m.scale.setScalar(1.2 - this.dustAges[i] * 0.8);
        (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, this.dustAges[i] * 0.55);
        if (this.dustAges[i] <= 0) m.visible = false;
      }
    }

    // Update Lighting, Sky, Weather, Water, Streaming Chunks, NPCs, Vehicles
    const lightSnap = this.lighting.update(
      this.saveState.timeOfDay,
      this.weather.getWeather(),
      this.elapsed,
      focusX,
      focusZ,
      profile.fogDensityScale,
      this.renderer,
      this.scene
    );
    this.weather.update(dt, focusX, focusY, focusZ, profile.rainParticleCount);
    this.water.update(
      this.elapsed,
      lightSnap.sunDir,
      lightSnap.sunColor,
      lightSnap.skyTopColor,
      lightSnap.horizonColor,
      lightSnap.fogColor,
      lightSnap.fogDensity,
      this.weather.waveChop
    );
    this.world.updateStreaming(
      focusX,
      focusZ,
      profile.streamRadiusChunks,
      this.weather.roadWetness,
      lightSnap.streetLightFactor,
      this.elapsed
    );
    this.npcs.update(dt, focusX, focusZ, profile.npcNearDistance);
    const brakingId =
      this.activeVehicle && (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') || this.touchInput.brake > 0.1)
        ? this.activeVehicle.id
        : null;
    this.vehicles.syncVisuals(dt, lightSnap.isNight, brakingId, this.elapsed, this.police.wantedLevel);

    // Update soaring coastal gulls
    for (let i = 0; i < this.gulls.length; i++) {
      const g = this.gulls[i];
      g.angle += g.speed * dt;
      const nx = g.centerX + Math.cos(g.angle) * g.radius;
      const nz = g.centerZ + Math.sin(g.angle) * g.radius;
      const dx = -Math.sin(g.angle) * g.radius * g.speed;
      const dz = Math.cos(g.angle) * g.radius * g.speed;
      g.root.position.set(nx, g.altitude + Math.sin(this.elapsed * 0.7 + i * 1.4) * 1.6, nz);
      g.root.rotation.y = Math.atan2(dx, dz);
      g.root.rotation.z = g.speed > 0 ? -0.18 : 0.18;
      g.mixer.update(dt);
    }

    // Objective & waypoint 3D markers
    const curStep = this.missions.getCurrentStep();
    if (curStep) {
      this.missionBeacon.visible = true;
      this.missionBeacon.position.set(curStep.x, groundHeightAt(curStep.x, curStep.z), curStep.z);
    } else {
      this.missionBeacon.visible = false;
    }
    if (this.waypoint) {
      this.waypointBeacon.visible = true;
      this.waypointBeacon.position.set(this.waypoint.x, groundHeightAt(this.waypoint.x, this.waypoint.z), this.waypoint.z);
    } else {
      this.waypointBeacon.visible = false;
    }

    const useBloom =
      this.composer !== null &&
      this.saveState.settings.quality !== 'performance' &&
      !this.perf.isSoftwareGl;
    if (useBloom && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    // Throttled HUD snapshot push (~12 Hz) so React never slows the 3D render loop
    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.085) {
      this.hudEmitAccum = 0;
      this.emitHUD();
    }

    this.scheduleNext();
  };

  private scheduleNext(): void {
    if (this.perf.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  }

  private emitHUD(): void {
    const activeMission = this.missions.getActiveMission();
    const curStep = this.missions.getCurrentStep();

    // Context-sensitive interaction prompt
    let interactPrompt: HUDState['interactPrompt'] = null;
    if (this.activeVehicle) {
      interactPrompt = { label: 'Exit Vehicle', type: 'vehicle' };
    } else {
      for (const s of SHOPS) {
        if (Math.hypot(this.playerX - s.x, this.playerZ - s.z) < 10.5) {
          interactPrompt = {
            label: s.type === 'ferry' ? (this.playerZ > 220 ? 'Board Ferry to Marina' : 'Board Ferry to Hole in the Wall') : `Enter ${s.name}`,
            type: s.type === 'ferry' ? 'ferry' : 'shop',
            id: s.id,
          };
          break;
        }
      }
      if (!interactPrompt) {
        const veh = this.vehicles.getClosestVehicle(this.playerX, this.playerZ, 6.4);
        if (veh) interactPrompt = { label: `Drive ${veh.name}`, type: 'vehicle', id: veh.id };
      }
      if (!interactPrompt) {
        const npc = this.npcs.findClosestInteractable(this.playerX, this.playerZ, 4.6);
        if (npc) interactPrompt = { label: `Talk to ${npc.name}`, type: 'npc', id: npc.id };
      }
    }

    // Minimap entity list (lightweight reused array)
    this.minimapEntities.length = 0;
    for (const s of SHOPS) {
      this.minimapEntities.push({ x: s.x, z: s.z, type: 'shop', label: s.name });
    }
    for (const v of this.vehicles.vehicles) {
      if (v.id === this.activeVehicle?.id) continue;
      this.minimapEntities.push({ x: v.physics.x, z: v.physics.z, type: v.isPolice ? 'police' : 'vehicle' });
    }
    if (curStep) {
      this.minimapEntities.push({ x: curStep.x, z: curStep.z, type: 'mission' });
    }
    if (this.waypoint) {
      this.minimapEntities.push({ x: this.waypoint.x, z: this.waypoint.z, type: 'waypoint' });
    }

    const district = getDistrictAt(this.playerX, this.playerZ);

    this.onHUDUpdate({
      phase: this.phase,
      protagonist: this.saveState.protagonist,
      health: Math.round(this.saveState.health),
      maxHealth: 100,
      stamina: Math.round(this.saveState.stamina),
      currency: this.saveState.currency,
      wantedLevel: this.police.wantedLevel,
      wantedSuspicion: this.police.suspicion,
      policeSearching: this.police.searching,
      wantedCooldown: Math.ceil(this.police.cooldownTimer),
      districtName: DISTRICT_LABELS[district],
      timeOfDay: this.saveState.timeOfDay,
      weather: this.weather.getWeather(),
      inVehicle: Boolean(this.activeVehicle),
      vehicleName: this.activeVehicle?.name ?? '',
      vehicleKind: this.activeVehicle?.physics.kind ?? null,
      speedKmh: this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.physics.speed) * 3.6) : 0,
      vehicleHealth: this.activeVehicle ? Math.round(this.activeVehicle.physics.health) : 100,
      headlightsOn: Boolean(this.activeVehicle?.headlightsOn),
      doorsOpen: Boolean(this.activeVehicle?.doorsOpen),
      hoodOpen: Boolean(this.activeVehicle?.hoodOpen),
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      activeMission:
        activeMission && curStep
          ? {
              id: activeMission.id,
              title: activeMission.title,
              stepLabel: curStep.label,
              targetX: curStep.x,
              targetZ: curStep.z,
              distance: Math.round(Math.hypot(curStep.x - this.playerX, curStep.z - this.playerZ)),
              stepIndex: this.missions.activeStepIndex,
              totalSteps: activeMission.steps.length,
            }
          : null,
      waypoint: this.waypoint
        ? {
            x: this.waypoint.x,
            z: this.waypoint.z,
            distance: Math.round(Math.hypot(this.waypoint.x - this.playerX, this.waypoint.z - this.playerZ)),
          }
        : null,
      routePoints: this.routePoints,
      interactPrompt,
      toast: this.toast ? { text: this.toast.text, tone: this.toast.tone } : null,
      fps: this.perf.fps,
      frameMs: Number(this.perf.avgFrameMs.toFixed(1)),
      renderScale: this.perf.getRenderScale(),
      loadedChunks: this.world.loadedChunkCount,
      totalChunks: this.world.totalChunkCount,
      minimapEntities: this.minimapEntities,
      callDialogue: this.phone.activeCall ? { ...this.phone.activeCall } : null,
      phoneUnread: this.phone.getUnreadCount(),
      combatHitFlash: this.combatHitFlash,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    for (const g of this.gulls) {
      g.mixer.stopAllAction();
      this.scene.remove(g.root);
    }
    this.gulls.length = 0;
    this.composer?.dispose();
    this.audio.dispose();
    this.water.dispose();
    this.lighting.dispose();
    this.weather.dispose();
    this.world.dispose();
    this.vehicles.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
