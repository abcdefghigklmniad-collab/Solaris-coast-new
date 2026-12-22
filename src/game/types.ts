export type GamePhase = 'intro' | 'menu' | 'loading' | 'playing' | 'paused';

export type ProtagonistId = 'sam' | 'harper';

export type QualityPreset = 'high' | 'balanced' | 'performance';

export type WeatherType = 'clear' | 'cloudy' | 'rain' | 'heavy_rain';

export type VehicleKind = 'coupe' | 'suv' | 'pickup' | 'sedan' | 'buggy' | 'police' | 'civic' | 'van' | 'muscle';

export type DistrictId =
  | 'marina'
  | 'downtown'
  | 'residential'
  | 'commercial'
  | 'industrial'
  | 'hills'
  | 'beach'
  | 'hole_in_wall';

export interface OutfitConfig {
  id: string;
  name: string;
  price: number;
  protagonist: ProtagonistId | 'both';
  topColor: number;
  bottomColor: number;
  shoeColor: number;
  accentColor: number;
  hairStyle: 'short' | 'textured' | 'wavy' | 'tied';
  accessory: 'none' | 'sunglasses' | 'watch' | 'hat';
  description: string;
}

export interface VehicleCatalogItem {
  id: string;
  name: string;
  kind: VehicleKind;
  price: number;
  color: number;
  topSpeed: number;
  accel: number;
  handling: number;
  offroadGrip: number;
  description: string;
}

export interface ShopLocation {
  id: string;
  name: string;
  type: 'clothing' | 'vehicles' | 'store' | 'gas' | 'ferry';
  x: number;
  z: number;
  district: DistrictId;
  keeperName: string;
  description: string;
}

export interface MissionStep {
  id: string;
  label: string;
  x: number;
  z: number;
  radius: number;
  requireVehicle?: boolean;
  dialogueSender?: string;
  dialogueText?: string;
}

export interface MissionDef {
  id: string;
  title: string;
  kind: 'main' | 'side' | 'exploration';
  giver: string;
  reward: number;
  summary: string;
  steps: MissionStep[];
}

export interface PhoneMessage {
  id: string;
  from: string;
  text: string;
  time: string;
  unread: boolean;
}

export interface PhoneContact {
  id: string;
  name: string;
  role: string;
  portrait?: string;
  lastLine: string;
}

export interface CallDialogue {
  active: boolean;
  caller: string;
  role: string;
  portrait?: string;
  lines: string[];
  lineIndex: number;
}

export interface SaveState {
  version: number;
  protagonist: ProtagonistId;
  currency: number;
  health: number;
  stamina: number;
  position: { x: number; y: number; z: number; yaw: number };
  ownedOutfits: string[];
  equippedOutfit: Record<ProtagonistId, string>;
  ownedVehicles: string[];
  inventory: { medkits: number; repairKits: number; espresso: number };
  completedMissions: string[];
  activeMissionId: string | null;
  activeMissionStep: number;
  timeOfDay: number; // 0..24
  weather: WeatherType;
  settings: GameSettings;
}

export interface GameSettings {
  quality: QualityPreset;
  adaptiveRes: boolean;
  audioMuted: boolean;
  masterVolume: number;
  sensitivity: number;
  autoTimeCycle: boolean;
  showTouchControls: 'auto' | 'always' | 'off';
  cameraMode: 'chase' | 'far' | 'hood';
  invertY: boolean;
}

export interface MinimapEntity {
  x: number;
  z: number;
  type: 'npc' | 'police' | 'vehicle' | 'shop' | 'mission' | 'waypoint';
  color?: string;
  label?: string;
}

export interface HUDState {
  phase: GamePhase;
  protagonist: ProtagonistId;
  health: number;
  maxHealth: number;
  stamina: number;
  currency: number;
  wantedLevel: number; // 0..3
  wantedSuspicion: number; // 0..1
  policeSearching: boolean;
  wantedCooldown: number;
  districtName: string;
  timeOfDay: number;
  weather: WeatherType;
  inVehicle: boolean;
  vehicleName: string;
  vehicleKind: VehicleKind | null;
  speedKmh: number;
  vehicleHealth: number;
  headlightsOn: boolean;
  doorsOpen: boolean;
  hoodOpen: boolean;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  activeMission: {
    id: string;
    title: string;
    stepLabel: string;
    targetX: number;
    targetZ: number;
    distance: number;
    stepIndex: number;
    totalSteps: number;
  } | null;
  waypoint: { x: number; z: number; distance: number } | null;
  routePoints: Array<{ x: number; z: number }>;
  interactPrompt: {
    label: string;
    type: 'vehicle' | 'shop' | 'npc' | 'ferry' | 'mission';
    id?: string;
  } | null;
  toast: { text: string; tone: 'info' | 'success' | 'warning' } | null;
  fps: number;
  frameMs: number;
  renderScale: number;
  loadedChunks: number;
  totalChunks: number;
  minimapEntities: MinimapEntity[];
  callDialogue: CallDialogue | null;
  phoneUnread: number;
  combatHitFlash: number;
}

export interface MediaAssetManifest {
  keyArt: string;
  emblem: string;
  samPortrait: string;
  harperPortrait: string;
  holeInWallArt: string;
}

export const GENERATED_ASSETS: MediaAssetManifest = {
  keyArt: '/src/assets/images/solaris_loading_keyart_1797954791495.jpg',
  emblem: '/src/assets/images/ray_games_emblem_1797954792621.jpg',
  samPortrait: '/src/assets/images/sam_portrait_1797954793909.jpg',
  harperPortrait: '/src/assets/images/harper_portrait_1797954795202.jpg',
  holeInWallArt: '/src/assets/images/hole_in_wall_art_1797954795688.jpg',
};
